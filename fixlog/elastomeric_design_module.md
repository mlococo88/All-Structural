# Fix log — elastomeric_design_module.html

Governing basis used for fixes: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Section 14; MassDOT LRFD Bridge Manual Part I §3.5.7 (MassDOT values unchanged)

## 2026-10-04 — PR: claude/fix-elastomeric (PR #19: https://github.com/mlococo88/All-Structural/pull/19)

Check-case inputs (unless stated): default state — circular steel-reinforced pad D = 16 in, hri = 0.50 in, n = 6, cover 0.25 in, hs = 0.1196 in, G = 0.160 ksi, Fy = 36 ksi, P_DL = 80 kip, P_LL = 55 kip, θ_LL = 0.004, seat slope 0.010, other rotations 0, Δs = 0.35 in, tolerance 0.03 rad, limit 4.75.
Derived: A = 201.06 in², S = 16/(4·0.5) = 8.00, hrt = 6·0.5 + 2·0.25 = 3.50 in, σDL = 0.3979, σLL = 0.2735, σTL = 0.6714 ksi.
All "before/after" numbers below were produced by running `computeEDM` from the old and new files in node (scratch harness `edm_test.js`, which loads script sections A and C into a VM).

### F1. Method B: add static axial strain check γa,st ≤ 3.0   [calc change] [more conservative]
- **Where:** `computeEDM`, Method B dashboard block. Anchor: `add("gast","Static axial strain`
- **Problem:** γa,st was computed but never checked against 3.0.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.5.3.3 (γa,st ≤ 3.0, Eq. 14.7.5.3.3-1).
- **Before:** (no check)
- **After:**
  ```js
  add("gast","Static axial strain γa,st ≤ 3.0 [14.7.5.3.3]",ga_st/3.0,"γa,st ≤ 3.0");
  ```
  Design tab: an equation line `γa,st = … ≤ 3.0` and `checkLine("Static axial strain γa,st ≤ 3.0",st.ga_st/3.0,"[14.7.5.3.3]")` were added after the axial-strain block.
- **Check case:** default → γa,st = 1.0·0.3979/(0.160·8) = 0.311, D/C = 0.104 (new check). With P_DL = 200: γa,st = 0.777, D/C = 0.259.
- **How verified:** node run of `computeEDM` (new file); jsdom render of all tabs with no errors.
- **Other copies of this code:** none.

### F2. Method B: Da = 1.0 for circular bearings (1.4 rectangular)   [calc change] [LESS conservative for circular pads]
- **Where:** `computeEDM`. Anchor: `const Da=isCirc()?+cf.DaCirc:+cf.Da;`
- **Problem:** Da = 1.4 was used for all shapes. Circular axial strains were overstated by 40%.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.5.3.3 (Da = 1.4 rectangular, 1.0 circular).
- **Before:**
  ```js
  const Da=+cf.Da;
  ```
- **After:**
  ```js
  const Da=isCirc()?+cf.DaCirc:+cf.Da;
  ```
  New coefficient `coef.DaCirc: 1.0` in `defaultState()` (added by `migrate()` to old saved states) and a new input "Axial-strain coeff. Da (circ.)" in panel I-6. The existing input was relabelled "(rect.)". `coef.Da` keeps its key and meaning for rectangular pads.
- **Check case (default circular, together with F3 there is no change to strains):**
  - Before: γa,st = 1.4·0.3979/(0.16·8) = 0.435, γa,cy = 0.299, combined = (0.435 + 2.560 + 0.100) + 1.75(0.299 + 0.256) = 4.067, D/C 0.856.
  - After: γa,st = 0.311, γa,cy = 0.214, combined = (0.311 + 2.560 + 0.100) + 1.75(0.214 + 0.256) = 3.793, D/C 0.798.
- **How verified:** node run, before and after.
- **Other copies of this code:** none.

### F3. Method B: rotation — resultant for circular, transverse check about W for rectangular   [calc change] [more conservative]
- **Where:** `computeEDM`. Anchor: `const thSt=isCirc()?Math.hypot(thLongStatic,thTrans)`
- **Problem:** γr used only the longitudinal rotation. The transverse rotation θt fed only the displayed θs, so the displayed value did not match the value used.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.5.3.3 (γr = Dr(L/hri)²θ/n; for circular D replaces L, and rotation about any axis gives the same strain). Rectangular pads: rotation about the other axis uses W.
- **Before:**
  ```js
  const gr_st=Dr*Math.pow(Bdim/hri,2)*((thLongStatic+(+tg.rotTol))/n);
  const gr_cy=Dr*Math.pow(Bdim/hri,2)*(thLongCyclic/n);
  const gs_st=(+L.deltaS)/hrt, gs_cy=0;
  const combined=(ga_st+gr_st+gs_st)+1.75*(ga_cy+gr_cy+gs_cy);
  const limit=tg.exteriorCheck?5.0:(+tg.combLimit);
  R.strain={Da,ga_st,ga_cy,gr_st,gr_cy,gs_st,gs_cy,combined,limit};
  ```
- **After:**
  ```js
  const thSt=isCirc()?Math.hypot(thLongStatic,thTrans)+(+tg.rotTol):thLongStatic+(+tg.rotTol);
  const gr_st=Dr*Math.pow(Bdim/hri,2)*(thSt/n);
  const gr_cy=Dr*Math.pow(Bdim/hri,2)*(thLongCyclic/n);
  const gs_st=(+L.deltaS)/hrt, gs_cy=0;
  const combinedL=(ga_st+gr_st+gs_st)+1.75*(ga_cy+gr_cy+gs_cy);
  const grW_st=(!isCirc()&&!isPlain())?Dr*Math.pow(planW/hri,2)*(thTrans/n):0;
  const combinedW=(!isCirc()&&!isPlain())?(ga_st+grW_st+gs_st)+1.75*(ga_cy+gs_cy):0;
  const combined=Math.max(combinedL,combinedW);
  const limit=tg.exteriorCheck?5.0:(+tg.combLimit);
  R.strain={Da,ga_st,ga_cy,gr_st,gr_cy,gs_st,gs_cy,combined,limit,thSt,thCy:thLongCyclic,combinedL,grW_st,combinedW,gaStLimit:3.0};
  ```
  The design tab now shows θst and θcy as used, plus the transverse strain and combined line for rectangular pads.
- **Check cases:**
  - Circular, θt = 0.010: θst = √(0.010² + 0.010²) + 0.03 = 0.04414. γr,st = 0.375·(16/0.5)²·0.04414/6 = 2.825 (was 2.560). Combined = 4.058 (was 4.067 with Da = 1.4 and no θt; 3.793 with Da = 1.0 and no θt).
  - Rectangular 18 × 24, θt = 0.005, tolerance 0.005: longitudinal combined = 2.823 (unchanged). Transverse γr,st,W = 0.5·(24/0.5)²·0.005/6 = 0.960; combinedW = 0.158 + 0.960 + 0.100 + 1.75·0.108 = 1.407. Governing = 2.823.
- **How verified:** node run, before and after.
- **Other copies of this code:** none.

### F4. Method B: circular stability as a square with W = L = 0.8D   [calc change] [more conservative]
- **Where:** `computeEDM`, stability block. Anchor: `const aeq=0.8*(+g.D)`
- **Problem:** the code used an equal-area square (0.886D), which is less conservative than the code's 0.8D.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.5.3.4 (circular bearings checked as square bearings with W = L = 0.8D).
- **Before:**
  ```js
  let Lp=planL,Wp=planW; if(isCirc()){const aeq=0.886*(+g.D);Lp=aeq;Wp=aeq;}
  ```
- **After:**
  ```js
  let Lp=planL,Wp=planW; if(isCirc()){const aeq=0.8*(+g.D);Lp=aeq;Wp=aeq;}
  ```
- **Check case:** D = 12 in, hri = 0.5, n = 10 (hrt = 5.5 in, S = 6), P = 80 + 55 kip, tolerance 0.005.
  - Before: Lp = 10.632, A = 1.92(5.5/10.632)/√3 = 0.5734, B = 2.67/(8·1.25) = 0.2670, σ ≤ GS/(2A − B) = 0.96/0.8799 = 1.091 ksi; σTL = 1.194, so D/C = 1.094 (FAIL).
  - After: Lp = 9.6, A = 0.6351, σ ≤ 0.96/1.0032 = 0.957 ksi, D/C = 1.247 (FAIL).
  - Default pad: D/C goes from 0.175 to 0.206.
- **How verified:** node run, before and after.
- **Other copies of this code:** none.

### F5. Method A steel-reinforced compressive stress: σs ≤ 1.25·G·S and ≤ 1.25 ksi, with the least favourable G   [calc change] [LESS conservative when not fixed against shear; more conservative through G]
- **Where:** `computeEDM`, Method A block. Anchor: `const sigGS=(isPlain()?+cf.GSplainA:1.25)*GminA*Sf;`
- **Problem:** the code used 1.0·G·S (or 1.25·G·S if "fixed against shear") with a 1.25 ksi cap. This mixes the pre-2009 rule (1.0GS ≤ 1.0 ksi, +10% if shear is prevented) with the current rule. It also used G = 0.150 ksi (nominal), not the least favourable G.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.6.3.2 (steel-reinforced: σs ≤ 1.25GS and σs ≤ 1.25 ksi); Art. 14.7.6.2 (least favourable G of the durometer range; 60 durometer 0.130–0.200 ksi).
- **Before:**
  ```js
  const GmA=+cf.GmethodA;
  const sigGS=(tg.fixedShear?1.25:1.0)*GmA*Sf;
  ```
- **After:**
  ```js
  const GmA=+cf.GmethodA, GminA=+cf.GminA;
  const sigGS=(isPlain()?+cf.GSplainA:1.25)*GminA*Sf;
  ```
  New coefficient `coef.GminA: 0.130` with an input "Method-A G for stress limit (least favourable)". `coef.GmethodA` (0.150) is still used for the rotation (uplift) check.
- **Check cases:**
  - Default circular, Method A: before σ_GS = 1.0·0.150·8 = 1.200 ksi, limit min(1.200, 1.25) = 1.200, D/C = 0.6714/1.200 = 0.560. After: σ_GS = 1.25·0.130·8 = 1.300 ksi, limit min(1.300, 1.25) = 1.25, D/C = 0.537.
  - Rectangular 18 × 24 (S = 10.29): before 1.543 → capped at 1.25; after 1.671 → capped at 1.25 (D/C 0.250 both).
  - **Net effect:** the limit is 1.25/1.0 × 0.130/0.150 = 1.083 times the old non-fixed G·S limit (8% higher). The fixed-shear case is 13% lower than before. The 1.25 ksi cap is unchanged.
- **How verified:** node run, before and after.
- **Other copies of this code:** none.

### F6. Method A circular rotation coefficient 0.375 → 0.75; transverse check for rectangular   [calc change] [more conservative]
- **Where:** `computeEDM`, Method A block. Anchor: `const DrA=isCirc()?+cf.upliftCircA:Dr;`
- **Problem:** circular pads reused the Method B Dr = 0.375. Rectangular pads were not checked for transverse rotation about W.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.6.3.5 (rectangular σs ≥ 0.5GS(L/hri)²θs/n; circular σs ≥ 0.75GS(D/hri)²θs/n). I am confident of these from memory of the post-2009 text but could not open the 10th Ed. here — see O1.
- **Before:**
  ```js
  const upliftA=Dr*GmA*Sf*Math.pow(Bdim/hri,2)*(thTotal/n);
  R.methodA={GmA,sigGS,sigCap,upliftA};
  ```
- **After:**
  ```js
  const DrA=isCirc()?+cf.upliftCircA:Dr;   // 14.7.6.3.5: 0.5 rectangular (L), 0.75 circular (D)
  const upliftA=DrA*GmA*Sf*Math.pow(Bdim/hri,2)*(thTotal/n);
  const upliftAW=(!isCirc()&&!isPlain())?DrA*GmA*Sf*Math.pow(planW/hri,2)*(thTrans/n):0;   // rectangular: transverse rotation about W
  R.methodA={GmA,GminA,sigGS,sigCap,upliftA,upliftAW,DrA};
  ```
  - New coefficient `coef.upliftCircA: 0.75` with an input in I-6.
  - New dashboard/design check "Compression–rotation, transverse (uplift)" for rectangular pads.
- **Check cases:**
  - Default circular, Method A (θs = 0.044): before σmin = 0.375·0.150·8·32²·0.044/6 = 3.379 ksi, D/C 5.03. After σmin = 6.758 ksi, D/C 10.07. This fails both before and after, because of the MassDOT 0.03 tolerance.
  - Rectangular 18 × 24, θt = 0.005: transverse σmin = 0.5·0.150·10.286·48²·0.005/6 = 1.481 ksi, D/C 4.74 (new check).
- **How verified:** node run, before and after.
- **Other copies of this code:** none.

### F7. Plain pads: add the G·S compressive stress limit   [calc change] [more conservative]
- **Where:** `computeEDM` (plain dashboard) and `renderDesign` (plain panel). Anchor: `add("sigP","Compressive stress — plain [14.7.6.3.2]",sigTL/Math.min(sigGS,`
- **Problem:** only σs ≤ 0.80 ksi was checked. 14.7.6.3.2 also limits plain pads by a G·S term.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.6.3.2. The coefficient is entered as `coef.GSplainA`, default **1.00**. This is the FGP value, and the highest coefficient I believe the article uses. See O2: the PEP coefficient may be lower.
- **Before:**
  ```js
  add("sigP","Compressive stress — plain [14.7.6.3.2]",sigTL/(+cf.sigCapPlainA),"σs ≤ 0.80 ksi");
  ```
- **After:**
  ```js
  add("sigP","Compressive stress — plain [14.7.6.3.2]",sigTL/Math.min(sigGS,+cf.sigCapPlainA),"σs ≤ min("+fmt(+cf.GSplainA)+"GS, "+fmt(+cf.sigCapPlainA)+" ksi)");
  ```
  The plain-pad design panel shows the G·S line, and its `checkLine` uses `Math.min(R.methodA.sigGS,+S.coef.sigCapPlainA)`.
- **Check case:** plain pad L = 5 in, W = 20 in, t = 1 in, P_DL = P_LL = 15 kip. S = 100/(2·1·25) = 2.0; σs = 0.300 ksi.
  - Before: D/C = 0.300/0.80 = 0.375 (PASS).
  - After: limit = min(1.00·0.130·2.0, 0.80) = 0.260 ksi, D/C = 1.154 (FAIL).
- **How verified:** node run, before and after.
- **Other copies of this code:** none.

### F8. Cover layer ≤ 0.7·hri check; Hbu report   [calc change: new check / report] [more conservative]
- **Where:** `computeEDM` (`R.coverDC`, `R.Hbu`, dashboard items `cover`/`coverA`), and `renderDesign` with a new helper `hbuEq(R)`.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.5.1 / 14.7.6.1 (cover layers ≤ 70% of internal layers); Art. 14.6.3.1 (Hbu = G·A·Δu/hrt).
- **After:**
  ```js
  R.coverDC=isPlain()?null:(+g.cover)/(0.7*hri);
  R.Hbu=G*A*(+L.deltaS)/hrt;
  ```
- **Check case:** default: 0.25/(0.7·0.5) = D/C 0.714 (PASS). Hbu = 0.160·201.06·0.35/3.5 = 3.22 kip per bearing (report only; uses the input G).
- **How verified:** node run; jsdom render.
- **Other copies of this code:** none.

### F9. Stability label edge case (fixed against shear, A ≤ B < 2A)   [display] [no result change]
- **Where:** `computeEDM` dashboard (anchor `"A ≤ B (fixed)"`) and the `renderDesign` stability block (anchor `R.stab.denom<=0?`).
- **Problem:** with "fixed against shear" ticked and A − B ≤ 0 < 2A − B, the dashboard said "2A ≤ B, stable" and the design panel showed GS/(A − B) = ∞.
- **Before:**
  ```js
  else dash.push({id:"stab",name:"Stability [14.7.5.3.4] — 2A ≤ B, stable",dc:0,pass:true,ref:"2A ≤ B"});
  ```
- **After:**
  ```js
  else dash.push({id:"stab",name:"Stability [14.7.5.3.4] — "+(tg.fixedShear?"A ≤ B (fixed)":"2A ≤ B")+", stable",dc:0,pass:true,ref:tg.fixedShear?"A ≤ B":"2A ≤ B"});
  ```
- **Check case:** rectangular 20 × 30, hri 0.5, n 4, fixed: A = 0.1571, B = 0.1635. Before the label read "2A ≤ B, stable"; after it reads "A ≤ B (fixed), stable". The verdict (PASS) is unchanged.

### F10. Bug fixes   [bug fix] [no result change unless noted]
- **Dead thermal span input.** `renderRot`: `${inpRow("Span length","thermal.span","ft").replace('data-path','data-path data-rot')}` → `${inpRow("Span length","thermal.span","ft")}`. Verified in jsdom: the input now carries `data-path="thermal.span"` and updates `S.thermal.span`.
- **Focus loss on keystroke (thermal inputs).** The thermal equation moved into a new `thermEqHtml()` inside `<div id="thermEq">`. The `input` handler now updates only that block for `thermal.*` paths and does not call `recalc()`/`renderAll()`. Added line (anchor `if(p.indexOf("thermal.")===0)`):
  ```js
  if(p.indexOf("thermal.")===0){ if(!S.thermal)S.thermal={span:75,alpha:6.5e-6,dT:100,factor:1.2}; setPath(S,p,v); const te=document.getElementById("thermEq"); if(te){ te.innerHTML=thermEqHtml(); renderMathIn(te); } scheduleSave(); return; }
  ```
  Verified in jsdom: `document.activeElement` is still the span input after typing.
- **`tog.thermalFactor` wired.** The thermal reference calc now uses the I-5 toggle (fallback 1.2) instead of `S.thermal.factor`. Display only: Δs remains a user input. Check: span 100 ft, α 6.5e-6, ΔT 100 °F gives 0.468 in at ×1.2 and 0.390 in at ×1.0 (jsdom).
- **`tog.includeIM` removed from the UI.** Its intent (scale which load, by what, given that P_LL arrives from the abutment app with unknown IM content) is not defined, and the engine never read it. The checkbox line `<div class="chk-row"><input type="checkbox" data-path="tog.includeIM"…` was deleted. The state field is kept, so saved data is unchanged.
- **`VALID` table now produces warnings.** New block in `computeEDM` (anchor `// input ranges from the VALID table`). Values outside the hard range (including blank, which is stored as 0) give an "Input error" (class `err`). Values outside the typical range give an advisory. For plain pads, geometry is only checked for > 0. Zero total load is also an input error. `R.nInErr` is shown in the dashboard summary and the report summary. Check: hri blank → "1 input error(s) — results not valid".
- **`setProjects` try/catch.** `function setProjects(o){ try{ localStorage.setItem(PROJKEY,JSON.stringify(o)); return true; }catch(e){ alert(…); return false; } }`. Save Project shows "saved" only on success.
- **Abutment hand-off, receiving side (`applyHandoff`).**
  - Positive padL/padW from the abutment set `padType = "rectRein"` with L/W (unless the pad type is plain).
  - If W = (π/4)·L within 0.01 in, the pad is recognised as a circular pad this module sent back earlier, and it is restored as `circRein` with D = L.
  - Incoming thermal fields that are not finite and positive are ignored, so the abutment's `factor: NaN` no longer overwrites the state.
- **Abutment hand-off, return side (`sendPadBack`).** The PAD payload now also carries `A` (plan area; πD²/4 for circular) and `shape`. `D` was already sent. The abutment PR (`claude/fix-abutment`) consumes `D`/`A`.
- **How verified:** `node --check` on every inline script. jsdom smoke test (`jsd/edm_dom.js`): all five tabs render for circ/rect × Method A/B and plain; thermal input and focus; hand-off INIT (rect and circular-equivalent); PAD payload; print report. No runtime errors.

## 2026-10-04 — Engineer decisions applied

### F11. Plain-pad G·S coefficient stays at 1.00 (engineer's decision)   [decision record] [no result change]
- **Where:** `defaultState()`, anchor `GSplainA:1.00`; used in `computeEDM`, anchor `const sigGS=(isPlain()?+cf.GSplainA:1.25)*GminA*Sf;`
- **Problem:** O2 asked whether the plain-pad coefficient should be lower than 1.00 (e.g. ≈0.55 for PEP under older specifications).
- **Decision:** the engineer keeps c = 1.00. The default was verified to be 1.00 already on this branch, so no code change was made.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.7.6.3.2 (plain pad σs ≤ c·G·S, with cap `coef.sigCapPlainA` = 0.80 ksi); coefficient per engineer.
- **Before:**
  ```js
  coef:{ Da:1.4, DrRect:0.5, DrCirc:0.375, sigCapReinA:1.25, sigCapPlainA:0.80, GmethodA:0.150, DaCirc:1.0, GminA:0.130, GSplainA:1.00, upliftCircA:0.75 },
  ```
- **After:** unchanged (same line).
- **Check case:** unchanged from F7 — σ_GS = 1.00·G_min·S, limit = min(σ_GS, 0.80 ksi). No numbers change.
- **How verified:** `grep -n "GSplainA" elastomeric_design_module.html` — default `GSplainA:1.00` in `defaultState()`; the I-6 input still allows a project-specific override.
- **Other copies of this code:** none known.

## Open items (not changed)
- O1. **10th Ed. text not available in this environment.** F5 (1.25GS ≤ 1.25 ksi; no increase for "fixed against shear") and F6 (0.75 for circular) were made from my knowledge of the post-2009 AASHTO text, supported by DOT manual excerpts found by search. — Engineer to confirm both against the 10th Ed., Art. 14.7.6.3.2 and 14.7.6.3.5. The `fixedShear` toggle now affects only Method B stability.
- O3. **Plain-pad rotation check (14.7.6.3.5).** Not added; I am not confident of the 10th Ed. form for plain pads.
- O7. **MassDOT values kept (needs MassDOT confirmation):** construction rotation tolerance 0.03 rad (AASHTO 14.4.2.1: 0.005) and combined-strain limit 4.75 (AASHTO 5.0).
- O12. **Anchorage check basis (S2).** (a) Δu is taken as the input Δs (MassDOT ×1.2 movement), treated as the factored strength-limit shear deformation (γTU = 1.20) — verify; creep/shrinkage in Δs at their own strength factors would change it slightly. (b) Method B uses the specified G (no +15% tolerance); Method A / plain pads use the upper-bound durometer G (`coef.GmaxA`). (c) P_min defaults to the unfactored service P_DL; enter a lower P_min (e.g. 0.9·P_DL, or DC only without DW) if the owner requires it. — Engineer to confirm (a)–(c).

## Resolved items
- O4. Construction tolerance on the rectangular transverse rotation → **fixed in A2** (2026-10-12, `claude/edm-anchored`): AASHTO 0.005 now also added about W; MassDOT 0.03 stays applied once (coordinator decision).
- O13. Anchored / doweled pad toggle → **added in A1** (`tog.anchored`, default off).
- O5. Method A uplift G → **fixed in S1** (2026-10-12, `claude/sweep-edm`).
- O6. Method B G warning range → **fixed in S3**.
- O8. Anchorage / slip check → **fixed in S2**.
- O9. Rotation sign handling (absolute values added) → **closed, no change (S6)**: conservative by design.
- O10. postMessage source check → **fixed in S4**.
- O11. Self-test shape factor from the engine → **fixed in S5**.
- O2. **Plain-pad G·S coefficient (F7).** Default 1.00 (FGP). For plain elastomeric pads (PEP), the 10th Ed. coefficient may be lower (older specifications used GS/1.8 ≈ 0.55GS for plain pads). — Engineer to confirm the coefficient for MassDOT 1 × 5 plain pads and set `coef.GSplainA`.
  - **RESOLVED 2026-10-04 (F11):** engineer keeps the coefficient at 1.00. No code change; default already 1.00.

## 2026-10-04 — PR: claude/step1-group2 (PR #31: https://github.com/mlococo88/All-Structural/pull/31)

### F12. "← All tools" link + shared project info (HANDOFF.md §4.1)   [feature (no result change)]

- **Type:** feature (no result change). No formulas, factors, units, code references, storage keys or saved-data formats were changed.
- **What:** a small "← All tools" link to `tools.html` (`target="_top"`, hidden in print), and two buttons, **Use shared project info** and **Share project info**, in the "Project / Title Block" input panel. Share publishes `bridgeSuite.v1.projectMeta` (`_schema:"bridge-project-meta"`) with the tool's own fields, and `""` for fields it lacks. Use reads it with `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm dialog listing each field that will be overwritten (old → new), writes only this tool's fields, never blanks a field when the shared value is blank, and writes through the tool's normal path (sets the input and dispatches a bubbling `input` event, so the tool's own handler updates its state and autosaves).
- **Field mapping (shared `fields` key → this tool's input):**

| shared field | this tool |
|---|---|
| `projectName` | `#inputPanel [data-path="proj.name"]` |
| `bridgeId` | — (not in this tool; shared as `""`, ignored on Use) |
| `jobNo` | `#inputPanel [data-path="proj.num"]` |
| `client` | — (not in this tool; shared as `""`, ignored on Use) |
| `location` | — (not in this tool; shared as `""`, ignored on Use) |
| `preparedBy` | `#inputPanel [data-path="proj.calcBy"]` |
| `checkedBy` | `#inputPanel [data-path="proj.chkBy"]` |
| `date` | `#inputPanel [data-path="proj.date"]` |

- **Governing provision:** none (not a calculation change). Spec: HANDOFF.md §4.1 (channel) and §5 (helper).
- **Check case:** Share with Project name "Route 9 over Mill Brook", Job no. "J-4471", Prepared by "M. Lococo", Checked by "A. Checker", Date "2026-10-04"; then Use in another tool → the mapped fields show those values after one confirm; unmapped fields are unchanged. Calculation results before/after: identical (no calculation code touched).

**Edit 1 — link.** Where: `<header>`, above `.apptitle`.
- Before:
```html
<header>
  <div class="apptitle">Elastomeric Bearing Design Module</div>
```
- After:
```html
<header>
  <a class="bx-all-tools" href="tools.html" target="_top" title="Open the list of all tools">&larr; All tools</a>
  <div class="apptitle">Elastomeric Bearing Design Module</div>
```

**Edit 2 — buttons.** Where: `buildInputs()` → panel `in-proj` ("Project / Title Block"); anchor `${inpRow("Checked date","proj.chkDate","")}`.
- Before:
```js
    ${inpRow("Checked by","proj.chkBy","")}${inpRow("Checked date","proj.chkDate","")}`.replace(/type="number"/g,'type="text"'));
```
- After:
```js
    ${inpRow("Checked by","proj.chkBy","")}${inpRow("Checked date","proj.chkDate","")}`.replace(/type="number"/g,'type="text"')
    +`<div class="in-row bx-pm-row" style="gap:6px;flex-wrap:wrap"><button type="button" class="mini-btn" id="bx-pm-use" title="Fill this title block from the project info shared by another tool">Use shared project info</button><button type="button" class="mini-btn" id="bx-pm-share" title="Share this title block with the other tools">Share project info</button></div>`);
```

**Edit 3 — CSS.** Where: end of the first `<style>` block in `<head>` (inserted just before its `</style>`).
- Before: `</style>`
- After:
```css
/* "All tools" link */
.bx-all-tools{font-size:12px;color:#555;text-decoration:none;}
.bx-all-tools:hover{color:var(--navy);text-decoration:underline;}
@media print{.bx-all-tools,.bx-pm-row{display:none !important;}}
</style>
```

**Edit 4 — scripts.** Where: just before the first `</head>`.
- Before: `</head>`
- After:
```html
<script>
/* BridgeXfer v1 verbatim from HANDOFF.md §5 (not repeated here) */
</script>
<script>
/* Shared project info (HANDOFF.md §4.1, channel projectMeta): "Use shared project info" / "Share project info".
   Uses BridgeXfer v1 above. Writes only the fields this tool has, through the tool's normal input path. */
(function(){
  var TOOL='Elastomeric Bearing Design Module', FILE='elastomeric_design_module.html';
  var MAP={ projectName:'#inputPanel [data-path="proj.name"]', bridgeId:'', jobNo:'#inputPanel [data-path="proj.num"]', client:'', location:'', preparedBy:'#inputPanel [data-path="proj.calcBy"]', checkedBy:'#inputPanel [data-path="proj.chkBy"]', date:'#inputPanel [data-path="proj.date"]' }; // shared field -> this tool's input ('' = this tool has no such field)
  var LBL={ projectName:'Project name', bridgeId:'Bridge ID', jobNo:'Job / project no.', client:'Client', location:'Location', preparedBy:'Prepared by', checkedBy:'Checked by', date:'Date' };
  function el(k){ return MAP[k] ? document.querySelector(MAP[k]) : null; }
  function share(){
    var f={}; for(var k in LBL){ var e=el(k); f[k]=e ? String(e.value==null?'':e.value).trim() : ''; }
    var r=BridgeXfer.publish('projectMeta',{ _schema:'bridge-project-meta', project:{ name:f.projectName, bridgeId:f.bridgeId }, fields:f }, TOOL, FILE);
    alert(r.error ? 'Could not share project info: '+r.error : 'Project info shared. Other tools can load it with "Use shared project info".');
  }
  function use(){
    var r=BridgeXfer.read('projectMeta','bridge-project-meta',1);
    if(r.error){ alert(r.empty ? 'No shared project info yet. Click "Share project info" in a tool that has the project filled in.' : 'Cannot use shared project info: '+r.error); return; }
    var f=r.payload.fields||{}, todo=[], lines=[], skipped=[];
    for(var k in LBL){ var e=el(k); if(!e) continue;
      var v=f[k]==null ? '' : String(f[k]).trim(); if(!v) continue;
      if(e.type==='date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)){ skipped.push(LBL[k]+' "'+v+'" (not a YYYY-MM-DD date)'); continue; }
      if(v===e.value) continue;
      todo.push([k,v]); lines.push('  '+LBL[k]+': "'+(e.value||'')+'" -> "'+v+'"'); }
    var from='From: '+BridgeXfer.describe(r.payload);
    if(!todo.length){ alert('Shared project info has nothing new for this tool.\n\n'+from+(skipped.length?'\n\nNot used: '+skipped.join('; '):'')); return; }
    if(!confirm('Use shared project info?\n\n'+from+'\n\nThis will overwrite:\n'+lines.join('\n')+(skipped.length?'\n\nNot used: '+skipped.join('; '):'')+'\n\nBlank shared fields are left unchanged.')) return;
    todo.forEach(function(t){ var e=el(t[0]); if(!e) return; e.value=t[1]; e.dispatchEvent(new Event('input',{ bubbles:true })); });
  }
  document.addEventListener('click', function(ev){
    var b=ev.target && ev.target.closest ? ev.target.closest('#bx-pm-use,#bx-pm-share') : null; if(!b) return;
    if(b.id==='bx-pm-use') use(); else share();
  });
})();
</script>
</head>
```

- **How verified:**
  - `node --check` on every plain inline `<script>` of the old and new file: no failures in either (2 new scripts per file: helper + glue). The tool has no `text/babel` blocks.
  - jsdom load with CDN scripts not fetched: the same load errors as the original file (none new); `window.BridgeXfer` exists; the link has `href="tools.html" target="_top"`.
  - Share → Use run in jsdom between all six tools of this PR (30 pairs) with the localStorage entry copied across: every pair passed. The payload had `_schema:"bridge-project-meta"`, `schemaVersion:1`, all 8 `fields` keys, and `producedAt` equal to `bridgeSuite.v1.projectMeta.updatedAt`. Fields were written through the tool's own input handler and reached its saved state/autosave. A blank shared field never blanked a tool field; an empty channel and a wrong `_schema` gave a message and changed nothing.
  - Diff check: at most one line is removed, the line replaced at the button anchor where that anchor is inside a JS template string; everything else is additions. No calculation code, storage key or saved-data format was touched.
- **Other copies:** the BridgeXfer v1 helper is duplicated verbatim in every tool that uses it (CLAUDE.md §3; list in the PR). The glue block is the same in each tool of this PR except `TOOL`/`FILE` and the field map.
- **Open items:** none.

## 2026-10-09 — PR: claude/tabs-elastomeric (PR #59: https://github.com/mlococo88/All-Structural/pull/59)

### T1. Input panel split into tabs   [UI only — no calculation change]
- **Date / type:** 2026-10-09, UI only (no result change). Engineer's request of 2026-10-09: "Go through all the apps and make sure they are all formatted with the input panel having tabs rather than one long scrolling input panel." Same approach as `Steel Beam Design - AISC 15th.html` T1. The tab strip uses this tool's own look (the same tab style as the output `#tabbar`: panel-grey tabs, navy active tab, navy rule underneath).
- **How it works:** `buildInputs()` still builds all eight cards into `#inputPanel` exactly as before (same HTML string). Right after it sets `innerHTML`, the new `edmInputTabs()` **moves** the finished card nodes into one pane per tab. Nothing is rebuilt, so every `data-path`, `data-cid`, `data-rebuild`, id (`geomDeriv`, `rotDeriv`, `bx-pm-use`, `bx-pm-share`), the document-level event handlers and the values are unchanged. The pad-type and method logic still decides which inputs exist inside each card. No card is mode-dependent, so no tab is ever empty; a tab whose pane is empty would be hidden. A node not in the map stays in the tab of the card before it.
- **Tabs (in order) and the cards in each** (`data-cid` in brackets):

| Tab | Cards |
|---|---|
| Project | Project / Title Block (`in-proj`), incl. "Use shared project info" / "Share project info" |
| Pad | I-1 Bearing Type & Design Method (`in-type`), I-2 Pad Geometry (`in-geom`) |
| Materials | I-3 Materials (`in-mat`) |
| Loads | I-4 Loads & Movements (`in-loads`) |
| Code | I-5 MassDOT ↔ AASHTO Toggles (`in-tog`), I-6 Code Coefficients (`in-coef`) |
| Assumptions | I-7 Engineering Assumptions (`in-assum`) |

- **Error marker:** a red dot on a tab holding an input that this tool's own validation flags as an **input error** (the red `err` warnings from `computeEDM` — `Input error: <path> = …` names the input; total service load zero → `loads.Pdl`; Δs > 2.5 in → `loads.deltaS`; steel laminate < 0.1196 in → `geom.tSteel`), or a number field the browser cannot parse (`validity.badInput`). The amber advisory warnings (typical-range, approval notes) do not set the dot. Refreshed after every rebuild and every recalculation (`buildInputsDerived`).
- **Keyboard / accessibility:** `role="tablist"`, `role="tab"` with `aria-selected` and `aria-controls`, `role="tabpanel"` with `aria-labelledby`; roving `tabindex`; ←/→ (and ↑/↓), Home and End move between the visible tabs.
- **New storage key:** `edm_v1_inputTab` (localStorage, plain string: `project`, `pad`, `mat`, `loads`, `code` or `assum`), following the tool's `edm_v1_` prefix. Every read and write is in try/catch; an in-memory copy keeps the tab across rebuilds when storage is blocked. It is **not** stored in `S`, so the autosave (`edm_v1_autosave`), saved projects (`edm_v1_projects`), the JSON export/import, the Abutment postMessage hand-off and `bridgeSuite.v1.projectMeta` are unchanged. The output tab (`S.ui.tab`) and card collapse state (`S.ui.collapse`) are unchanged. No existing key or format changed.
- **Abutment hand-off:** unchanged. `applyHandoff()` calls `buildInputs()` as before; the remembered input tab stays selected (the hand-off does not focus an input). Nothing in the tool scrolls to or focuses an input programmatically, so no "go to input" path needed a tab switch.
- **Print:** unchanged. `@media print` hides `.layout` and `#inputPanel`; the report is built from the output tabs into `#report`. The input tabs never print.
- **Narrow screens:** the strip wraps (`flex-wrap`) and is sticky at the top of the input panel while the page scrolls. No horizontal page scroll at 400 px (document scroll width = 400).
- **Governing provision:** none (no engineering change).
- **Before / After** (file uses LF; each edited function is defined once):
  1. CSS. Anchor (unchanged): `.tabpane{display:none;}.tabpane.active{display:block;}`. Inserted right after it:
     ```css
     /* input panel tabs (edmInputTabs) — same look as the output #tabbar */
     #edmInTabs{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:3px;margin:-12px -14px 8px;padding:8px 14px 0;background:#fff;border-bottom:2px solid var(--navy);}
     #edmInTabs .edmInTab{display:inline-flex;align-items:center;font-family:inherit;font-size:13px;padding:6px 12px;border:1px solid var(--line);border-bottom:none;border-radius:5px 5px 0 0;background:var(--panel);color:#1a1a1a;cursor:pointer;}
     #edmInTabs .edmInTab:hover{background:var(--panel-h);}
     #edmInTabs .edmInTab[aria-selected="true"]{background:var(--navy);color:#fff;border-color:var(--navy);}
     #edmInTabs .edmInTab:focus-visible{outline:2px solid var(--navy-lt);outline-offset:1px;}
     .edmInDot{display:none;width:7px;height:7px;border-radius:50%;background:var(--bad);margin-left:6px;box-shadow:0 0 0 1.5px #fff;}
     .edmInTab.has-err .edmInDot{display:inline-block;}
     .edmInTab[hidden],.edmInPane[hidden]{display:none !important;}
     ```
     (Class names are deliberately not `.tab`: the document click handler treats any `.tab` as an output tab.)
  2. `buildInputs()`. Before:
     ```js
       document.getElementById("inputPanel").innerHTML=h;
       // derived readouts
     ```
     After:
     ```js
       document.getElementById("inputPanel").innerHTML=h;
       edmInputTabs();   // move the cards just built into the input tabs
       // derived readouts
     ```
  3. New block inserted right after the end of `buildInputs()` (before the `</script>` that closes SECTION B; anchor: the comment `/* ---------- input panel tabs (UI only) ----------`): constants `EDM_IN_TABS`, `EDM_IN_SEC`, `EDM_IN_KEY`, and functions `edmInTabGet`, `edmInTabSet`, `edmInputTabs`, `edmSetInTab`, `edmInTabKey`, `edmInputTabMarks` (about 85 lines; copy the block from the file, from that comment down to the `</script>`).
  4. `buildInputsDerived()`. Before (last line of the function):
     ```js
       const rd=document.getElementById("rotDeriv"); if(rd) rd.innerHTML=`Design rotation θ<sub>s</sub> = <b>${fmt(R.rot.thTotal,4)} rad</b> · σ<sub>TL</sub> = <b>${fmt(R.sigTL,3)} ksi</b>`;
     }
     ```
     After:
     ```js
       const rd=document.getElementById("rotDeriv"); if(rd) rd.innerHTML=`Design rotation θ<sub>s</sub> = <b>${fmt(R.rot.thTotal,4)} rad</b> · σ<sub>TL</sub> = <b>${fmt(R.sigTL,3)} ksi</b>`;
       edmInputTabMarks();   // refresh the input-tab error dots
     }
     ```
- **Check case:** default state (circular, Method B): dashboard "All 6 checks PASS · governing D/C = 0.80" before and after. Set h_ri = 0 → before and after: "1 input error(s)"; after: red dot on the Pad tab only.
- **How verified:**
  - `node --check` on every inline script of the old and new file: all pass.
  - Headless Chromium (Playwright 1.56, KaTeX 0.16.11 and Plotly 2.35.2 served locally at the pinned versions), main vs branch, 11 scenarios: default; rectangular; plain; Method A; rectangular + Method A; all four toggles changed; edited inputs (P_DL, h_ri, D_r, G, project name); h_ri = 0; Δs = 3; P_DL = P_LL = 0; and the Abutment hand-off (an opener page that answers `EDM_READY` with an `INIT` payload incl. 3 girders, then receives the `PAD` message). Identical in every scenario: dashboard text, the text of all five output tabs, the print report text (timestamp masked), the full state `S`, all results (`LAST`), the autosave JSON, the save → load round trip, and the "Send Pad to Abutment" payload (download and postMessage). The list of input `data-path`s (with type and value), input-panel ids and `data-cid`s is identical, and every input is in exactly one pane.
  - Tab UI: keyboard (arrows wrap, Home/End), remembered tab after a pad-type rebuild and after reload, in-memory fallback with localStorage blocked, card collapse still works, "Use shared project info" fills the Project tab, error dots for h_ri = 0 (Pad), Δs > 2.5 and zero load (Loads), t_s < 0.1196 (Pad), unparsable f′c (Materials), cleared when fixed. No console errors.
  - Screenshots of every tab at 1400 px and 400 px inspected.
- **Other copies of this code:** none.
- **Open items:** none.

## 2026-10-12 — PR: claude/sweep-edm (open-item sweep; PR #139: https://github.com/mlococo88/All-Structural/pull/139)

Inventory items worked: EDM-O5, EDM-O8, EDM-O6, EDM-O10, EDM-O11 (fixed); EDM-O9 (closed, no change); EDM-O1, EDM-O3, EDM-O4, EDM-O7 (need the engineer; see "Needs engineer" at the end of this entry). Check-case inputs are the default state of the 2026-10-04 entry unless stated (circular D = 16, hri = 0.5, n = 6, cover 0.25, G = 0.160, P_DL = 80, P_LL = 55, θLL = 0.004, seat slope 0.010, Δs = 0.35, tolerance 0.03). Derived: A = 201.06 in², S = 8.00, hrt = 3.50 in, σTL = 0.6714 ksi, θs = 0.014 + 0.03 = 0.044 rad.

### S1. Method A uplift check uses the upper-bound G (EDM-O5)   [calc change] [MORE conservative]
- **Where:** `computeEDM`, Method A block. Anchor: `const GmA=+cf.GmaxA, GminA=+cf.GminA;`. Also `defaultState()` (`coef`), `migrate()`, `buildInputs()` panel I-6, `renderDesign()` Method A uplift note.
- **Problem:** the uplift (minimum-stress) check σs ≥ c·G·S(B/hri)²θs/n used G = 0.150 ksi (`coef.GmethodA`, mid-range). The demand grows with G, so the least favourable G is the upper bound of the durometer range (0.200 ksi at 60 durometer).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.7.6.2 (when the elastomer is specified by hardness, G is taken as the least favourable value of the range; Table 14.7.6.2-1: 60 durometer 0.130–0.200 ksi); check per Art. 14.7.6.3.5.
- **Before:**
  ```js
  const GmA=+cf.GmethodA, GminA=+cf.GminA;   // GminA: least favourable (lowest) G of the durometer range, used for the G·S stress limit [14.7.6.2]
  ```
  ```js
  coef:{ Da:1.4, DrRect:0.5, DrCirc:0.375, sigCapReinA:1.25, sigCapPlainA:0.80, GmethodA:0.150, DaCirc:1.0, GminA:0.130, GSplainA:1.00, upliftCircA:0.75 },
  ```
  ```js
      ${inpRow("Method-A shear modulus","coef.GmethodA","ksi",{title:"Used in the Method A rotation (uplift) check"})}
  ```
- **After:**
  ```js
  const GmA=+cf.GmaxA, GminA=+cf.GminA;   // least favourable G of the durometer range [14.7.6.2]: GminA (lowest) for the G·S stress limit, GmA = GmaxA (highest) for the uplift check
  ```
  ```js
  coef:{ Da:1.4, DrRect:0.5, DrCirc:0.375, sigCapReinA:1.25, sigCapPlainA:0.80, GmethodA:0.150, DaCirc:1.0, GminA:0.130, GSplainA:1.00, upliftCircA:0.75, GmaxA:0.200 },
  ```
  ```js
      ${inpRow("Method-A G for uplift &amp; anchorage (least favourable)","coef.GmaxA","ksi",{title:"Highest G of the specified durometer range (60 duro: 0.200 ksi) [14.7.6.2]; used in the Method A rotation (uplift) check and the Method A / plain-pad anchorage check"})}
  ```
  Migration, first lines of `migrate()` (anchor `// GmaxA (Method A uplift G, upper bound) is new`):
  ```js
  if(S.coef&&S.coef.GmaxA===undefined&&S.coef.GmethodA!==undefined&&+S.coef.GmethodA!==0.150) S.coef.GmaxA=+S.coef.GmethodA;
  ```
  The Method A uplift note in `renderDesign` now ends `G = ${fmt(ma.GmA,3)} ksi, the highest value of the durometer range (least favourable for this check) [14.7.6.2].`
- **Saved data:** new optional field `coef.GmaxA`. `coef.GmethodA` keeps its key and stored value but no longer feeds any check (its input row is replaced by the GmaxA row in the same place). Old files: if `GmethodA` is the old default 0.150, `GmaxA` gets the new default 0.200; if the engineer had edited `GmethodA` (e.g. 0.130 for a 50-durometer pad), that value is carried into `GmaxA`, so a deliberate entry is kept.
- **Default choice:** 0.200 ksi = upper bound of 60 durometer (the hardness the existing GminA = 0.130 already assumes). Code-required; editable in I-6.
- **Check cases** (σTL = 0.6714 ksi):
  - Default circular, Method A, tolerance 0.03: before σmin = 0.75·0.150·8·(16/0.5)²·0.044/6 = 0.9·1024·0.007333 = 6.758 ksi, D/C 10.07. After 0.75·0.200·8·1024·0.007333 = 9.011 ksi, D/C 13.42. FAIL both.
  - Same, tolerance 0.005 (θs = 0.019): before 2.918 ksi, D/C 4.35; after 3.891 ksi, D/C 5.80.
  - Rectangular 18 × 24 Method A, θt = 0.005 (S = 10.286, σTL = 0.3125): θs = √(0.014² + 0.005²) + 0.03 = 0.04487; long. before 0.5·0.150·10.286·36²·0.04487/6 = 7.476 ksi (D/C 23.92), after 9.968 ksi (D/C 31.90); transverse before 0.5·0.150·10.286·48²·0.005/6 = 1.481 ksi (D/C 4.74), after 1.975 ksi (D/C 6.32).
  - Every uplift result scales by 0.200/0.150 = 1.333.
- **How verified:** headless Chromium, main vs branch (see "Verification" below).
- **Other copies:** none.

### S2. Anchorage check H ≤ P_min/5 with a P_min input (EDM-O8)   [calc change: new check] [MORE conservative]
- **Where:** `computeEDM` (anchor `// anchorage [14.7.5.4 Method B / 14.7.6.4 Method A]`, dashboard items `anc` / `ancA` / `ancP`, warning anchor `if(isFinite(ancDC)&&ancDC>1.0001)`), new helper `ancEq(R)` right after `hbuEq`, called in all three `renderDesign` panels; new input in I-4; `VALID` entry `loads.Pmin`; `inputEcho()` row.
- **Problem:** no anchorage (slip) check. AASHTO requires the pad to be secured against horizontal movement when the shear force exceeds one-fifth of the minimum vertical force due to permanent loads.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.7.5.4 (Method B) and Art. 14.7.6.4 (Method A, incl. plain pads); shear force per Art. 14.6.3.1 (H = G·A·Δu/hrt); G per Art. 14.7.5.2 (Method B, specified G) / 14.7.6.2 (Method A, least favourable = upper bound for a force). Article numbers from memory: verify.
- **Before:** (no check)
- **After:**
  ```js
  // anchorage [14.7.5.4 Method B / 14.7.6.4 Method A]: secure the pad if the shear force H > P_min/5 (P_min = minimum vertical force due to permanent loads)
  // H = G·A·Δs/h_rt with Method B: specified G [14.7.5.2]; Method A and plain pads: upper-bound G of the durometer range (GmaxA) [14.7.6.2]
  const GAnc=(S.method==="B"&&!isPlain())?G:GmA;
  const PminIn=+L.Pmin, PminUsed=(PminIn>0)?PminIn:Pdl;
  const Hanc=GAnc*A*(+L.deltaS)/hrt;
  const ancDC=(PminUsed>0)?Hanc/(PminUsed/5):Infinity;
  R.anc={G:GAnc,H:Hanc,Pmin:PminUsed,PminFromDL:!(PminIn>0),dc:ancDC,ref:(S.method==="B"&&!isPlain())?"14.7.5.4":"14.7.6.4"};
  ```
  - Dashboard: `add("anc","Anchorage H ≤ P_min/5 [14.7.5.4]",ancDC,"H ≤ P_min/5");` (Method B, after `cover`); `add("ancA","Anchorage H ≤ P_min/5 [14.7.6.4]",ancDC,"H ≤ P_min/5");` (Method A, after `coverA`); `add("ancP", …same…)` (plain, after `stabP`).
  - Warning when D/C > 1: `if(isFinite(ancDC)&&ancDC>1.0001) warn("Anchorage: H = "+fmt(Hanc)+" kip > P_min/5 = "+fmt(PminUsed/5)+" kip — the pad must be secured against horizontal movement [AASHTO "+R.anc.ref+"].");`
  - Input (I-4, after P_LL): `${inpRow("Min. permanent load P<sub>min</sub> (0 = P<sub>DL</sub>)","loads.Pmin","kip",{title:"…"})}`; default `Pmin:0` in `defaultState().loads`; `"loads.Pmin":{hard:[0,2000],typ:[0,2000],msg:""}` in `VALID` (negative → input error).
  - `inputEcho()`: `["P_min (anchorage)",(+L.Pmin>0)?L.Pmin:"= P_DL","kip"]` after P_LL.
  - `ancEq(R)` shows H = G·A·Δs/hrt with values, H ≤ P_min/5, the G basis and the check line (copy the function from the file; anchor `function ancEq(R)`).
- **Saved data:** new optional field `loads.Pmin` (0 = use P_DL). Old files load with 0, i.e. P_min = P_DL. In the Girder Run, P_min = 0 uses each girder's own P_DL.
- **Default choice:** P_min = P_DL (unfactored permanent load, the plain reading of the article); the engineer can enter a lower value. See O12.
- **Hand-off:** the PAD payload format is unchanged; its `pass` / `govDC` now include this check.
- **Check cases:**
  - Default (circular, Method B): H = 0.160·201.06·0.35/3.50 = 3.217 kip; P_min/5 = 80/5 = 16.00 kip; D/C = 0.201 PASS. Dashboard before "All 6 checks PASS · governing D/C = 0.80", after "All 7 checks PASS · governing D/C = 0.80".
  - Default with P_min = 12 kip: 12/5 = 2.40 kip; D/C = 3.217/2.40 = 1.34 FAIL (warning shown).
  - Default, Method A: G = GmaxA = 0.200 → H = 4.021 kip, D/C = 0.251.
  - Plain MassDOT pad 5 × 20 × 1 in, P_DL = P_LL = 15 kip, Δs = 0.25 in (hrt = 1.0): H = 0.200·100·0.25/1.0 = 5.00 kip; P_min/5 = 3.00 kip; D/C = 1.67 FAIL (new; see O13).
  - Abutment hand-off test (P_DL 120, Δs 0.6, rect 20 × 26, G 0.15): D/C 0.557.
- **How verified:** headless Chromium (below); girder run: a girder with P_DL = 40 gives P_min = 40, D/C 0.402.
- **Other copies:** none.

### S3. Method B shear-modulus warning range 0.080–0.175 ksi (EDM-O6)   [bug fix: advisory text only] [no result change]
- **Where:** after the `VALID` table (new constant `VALID_G_METHOD_B`), and the `VALID` loop in `computeEDM`.
- **Before:**
  ```js
    const V=VALID[p], v=Number(getPath(S,p));
  ```
- **After:**
  ```js
  // Method B (steel-reinforced) shear modulus range [14.7.5.2]; replaces the mat.G typical range above when Method B is used
  const VALID_G_METHOD_B={hard:[0.05,0.30],typ:[0.080,0.175],msg:"Shear modulus outside the Method B range 0.080–0.175 ksi [14.7.5.2]."};
  ```
  ```js
    const V=(p==="mat.G"&&S.method==="B"&&!isPlain())?VALID_G_METHOD_B:VALID[p], v=Number(getPath(S,p));
  ```
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 14.7.5.2 (Method B: G between 0.080 and 0.175 ksi). Method A / plain keep the 0.130–0.200 advisory (60 durometer, Art. 14.7.6.2).
- **Check case:** Method B, G = 0.09: before advisory "outside 0.130–0.200", after none. Method B, G = 0.18: before none, after "outside the Method B range 0.080–0.175 ksi". Method A, G = 0.09: advisory unchanged. Hard range (input error) unchanged.

### S4. postMessage: accept INIT only from the opener / framing page (EDM-O10, X-S10)   [bug fix] [no result change]
- **Where:** "postMessage linkage" block. Anchor: `function fromAbutment(src)`.
- **Before:**
  ```js
  window.addEventListener("message",ev=>{ const d=ev.data; if(!d||d.app!=="abutment-edm")return;
    if(d.type==="INIT"){ …
  ```
- **After:**
  ```js
  function fromAbutment(src){   // accept messages only from the window that opened this page (the Abutment app), or from the page framing it
    if(!src) return false;
    try{ if(window.opener&&src===window.opener) return true; if(window.parent!==window&&src===window.parent) return true; }catch(e){}
    return false; }
  window.addEventListener("message",ev=>{ const d=ev.data; if(!d||d.app!=="abutment-edm")return;
    if(!fromAbutment(ev.source))return;
    if(d.type==="INIT"){ …
  ```
- **Protocol:** unchanged (same `app`, `type`, payload; EDM_READY / INIT / PAD). `abutment_calculator.html` is not touched; it opens this file with `window.open`, so it is `window.opener` here. Same approach as the abutment's F10 `fromEDM`.
- **Check case:** standalone page, `window.postMessage({app:"abutment-edm",type:"INIT",payload:{loads:{Pdl:999}}},"*")`: before P_DL 80 → 999; after it stays 80. Opener hand-off (test opener page answering EDM_READY with INIT incl. 3 girders): linked, inputs applied, PAD returned, as before.

### S5. Self-test shape factor computed by the engine (EDM-O11)   [test fix] [no result change]
- **Where:** `runSelfTest()`. Anchor: `// shape factor from the engine`.
- **Before:**
  ```js
    // shape factor sanity: rectangular 18×24, hri 0.406 → S = 18·24/(2·0.406·42)
    chk("Shape factor (18×24, hri .406)", 18*24/(2*0.406*42), 12.67, 0.05);
  ```
- **After:**
  ```js
    // shape factor from the engine: rectangular 18×24, hri 0.406 → S = 18·24/(2·0.406·42) = 12.67
    { const S0=S, W0=WARN; let Sf=NaN;
      try{ S=defaultState(); S.padType="rectRein"; S.geom.L=18; S.geom.W=24; S.geom.hri=0.406; Sf=computeEDM().S; }
      finally{ S=S0; WARN=W0; }
      chk("Shape factor (18×24, hri .406) [computeEDM]", Sf, 12.67, 0.05); }
  ```
- **Check case:** 432/(2·0.406·42) = 12.667 vs 12.67 → PASS (same as before). The user's state (`S`, `WARN`) is restored: pad type, method and hri unchanged after pressing Self-Test.

### S6. EDM-O9 closed: static rotation adds absolute values   [no change]
- `thLongStatic=Math.abs(θpg)+Math.abs(θDL)+Math.abs(θc)+Math.abs(seat)` is conservative (camber usually opposes DL). The inventory default is "leave". The engineer can enter a net value in one field and 0 in the other if relief is wanted. No code change.

### Verification (whole PR)
- `node --check` on all six inline scripts of the old and new file: all pass.
- Headless Chromium (Playwright, KaTeX 0.16.11 / Plotly 2.35.2 served locally at the pinned versions), main vs branch, 15 scenarios plus the Abutment opener hand-off: default; rect; plain; Method A (tolerance 0.03 and 0.005); rect Method A with θt; rect Method A tolerance 0.005; all toggles; P_min = 10 and 40; plain 5 × 20; Method B and A with G = 0.09; P_min = −5; zero load.
  - Every result difference comes from S1 (methodA.GmA, upliftA, upliftAW and their D/Cs ×1.333) or S2 (new `anc` result, the new dashboard item and check counts, the anchorage warning, the PAD `pass` / `govDC` where the new check governs). S3 changes only the advisory text listed.
  - Everything else is identical: the rest of `LAST`, the Geometry, Rotation and Girder Run tabs, and the state apart from the two new fields.
  - Old-format saved state: GmethodA 0.150 → GmaxA 0.200; GmethodA 0.18 → GmaxA 0.18. P_min = −5 → input error and a red dot on the Loads tab.
  - No console errors. Self-test PASS. No horizontal scroll at 400 px.
- Screenshots (Loads and Code input tabs, anchorage and uplift blocks, 400 px) inspected.

### Needs engineer (left unchanged)
- EDM-O1: confirm against the printed 10th Ed. Art. 14.7.6.3.2 (1.25GS ≤ 1.25 ksi, no "fixed" increase) and 14.7.6.3.5 (0.75 circular). Recommendation: keep as built.
- EDM-O3: plain-pad rotation check. What is the 10th Ed. 14.7.6.3.5 form for plain pads? Recommendation: if it is σs ≥ 0.5GS(L/hri)²θs/n with n = 1, add it as a dashboard check.
- EDM-O4: should the construction tolerance also be added to the rectangular transverse rotation (θt about W)? Recommendation: yes for the AASHTO 0.005 per axis; MassDOT §3.5.7.6 to confirm for 0.03.
- EDM-O7: MassDOT 0.03 rad tolerance and 4.75 combined-strain limit. Confirm with MassDOT. Recommendation: keep (conservative).
- O12 and O13 in "Open items" above (anchorage basis; anchored-pad toggle).

## 2026-10-12 — PR: claude/edm-anchored (follow-up to #139; PR #141: https://github.com/mlococo88/All-Structural/pull/141)

Coordinator request after #139: (1) O13, an anchored / doweled toggle; (2) O4, the AASHTO 0.005 tolerance on the rectangular transverse rotation (MassDOT 0.03 unchanged).
Check-case pad unless stated: rectangular 18 × 24, hri = 0.5, n = 6, cover 0.25, G = 0.160, P_DL = 80, P_LL = 55, θLL = 0.004, seat slope 0.010, Δs = 0.35. Derived: A = 432 in², S = 10.286, hrt = 3.50, σDL = 0.1852, σLL = 0.1273, σTL = 0.3125 ksi; γa,st = 1.4·0.1852/(0.16·10.286) = 0.158, γa,cy = 0.108, γs = 0.100.

### A1. Anchored / doweled toggle for the anchorage check (O13)   [behaviour option; default unchanged] [LESS conservative only when switched on]
- **Where:** `defaultState().tog` (anchor `anchored:false`), panel I-5 in `buildInputs()` (new checkbox after "Exterior-beam check"), `computeEDM` (`R.anc.anchored`, new `addAnc` helper replacing the three anchorage `add(...)` calls, the anchorage warning), `ancEq(R)`, `renderDashboard` / `buildReport` check counts and the report verdict column, `inputEcho()`.
- **Problem:** an anchored or doweled pad that exceeds P_min/5 still showed FAIL and "must be secured", and failed the PAD hand-off.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.7.5.4 / 14.7.6.4 (when H > P_min/5 the pad shall be secured against horizontal movement). Once secured, the anchorage must be designed for H (Art. 14.6.3.1); this tool does not design it.
- **Before:**
  ```js
      exteriorCheck:false    // exterior-beam check → uses 5.0 limit regardless
  ```
  ```js
    R.anc={G:GAnc,H:Hanc,Pmin:PminUsed,PminFromDL:!(PminIn>0),dc:ancDC,ref:(S.method==="B"&&!isPlain())?"14.7.5.4":"14.7.6.4"};
  ```
  ```js
    add("ancP","Anchorage H ≤ P_min/5 [14.7.6.4]",ancDC,"H ≤ P_min/5");
    add("anc","Anchorage H ≤ P_min/5 [14.7.5.4]",ancDC,"H ≤ P_min/5");
    add("ancA","Anchorage H ≤ P_min/5 [14.7.6.4]",ancDC,"H ≤ P_min/5");
  ```
  ```js
    if(isFinite(ancDC)&&ancDC>1.0001) warn(
  ```
  `renderDashboard` / `buildReport`: `R.dash.length` (3 places); report verdict `${d.pass?"PASS":"FAIL"}`; `ancEq` ends `+checkLine("Anchorage H ≤ P_min/5",a.dc,"["+a.ref+"]"); }`.
- **After:**
  ```js
      exteriorCheck:false,   // exterior-beam check → uses 5.0 limit regardless
      anchored:false         // pad anchored / doweled against horizontal movement → anchorage check is informational (design the anchorage for H)
  ```
  ```js
    R.anc={G:GAnc,H:Hanc,Pmin:PminUsed,PminFromDL:!(PminIn>0),dc:ancDC,ref:(S.method==="B"&&!isPlain())?"14.7.5.4":"14.7.6.4",anchored:!!tg.anchored};
  ```
  ```js
    // anchorage item: a D/C check, or (pad anchored / doweled) an informational item with no D/C and no pass/fail, so nFail / governing D/C exclude it
    const addAnc=id=>{ if(R.anc.anchored) dash.push({id,name:"Anchorage ["+R.anc.ref+"] — anchored/doweled: design the anchorage for H = "+fmt(Hanc)+" kip",dc:null,pass:null,ref:"info"});
      else add(id,"Anchorage H ≤ P_min/5 ["+R.anc.ref+"]",ancDC,"H ≤ P_min/5"); };
  ```
  The three calls become `addAnc("ancP");`, `addAnc("anc");`, `addAnc("ancA");` (same positions, same names as before when the toggle is off). Warning: `if(!R.anc.anchored&&isFinite(ancDC)&&ancDC>1.0001) warn(`.
  - Check counts: `R.dash.filter(d=>d.pass!==null).length` in place of `R.dash.length`. This is identical while there is no info item.
  - Report verdict: `${d.pass===null?"INFO":d.pass?"PASS":"FAIL"}`.
  - `ancEq`: when anchored, a grey "INFO" line "Pad anchored / doweled (panel I-5) — design the anchorage for H = … kip per bearing; H/(P_min/5) = … for reference (not a pass/fail check)" replaces the check line.
  - `inputEcho()`: new row `["Pad anchored / doweled", anchored ? "yes — anchorage force H = …" : "no", anchored ? "kip" : ""]`.
  - Checkbox (I-5): `<input type="checkbox" data-path="tog.anchored">` "Pad anchored / doweled against horizontal movement (anchorage check becomes "design the anchorage for H")".
- **Saved data:** new optional field `tog.anchored` (default false). Old files load with false and give the #139 results.
- **Effect when on:** the anchorage item has no D/C and no pass/fail. It is left out of `nFail`, the governing D/C, the check count, the D/C chart and the PAD `pass` / `govDC`. H is shown in the dashboard, the Design Checks tab, the report summary table and the input echo.
- **Check cases:**
  - Default circular pad, toggle on: H = 0.160·201.06·0.35/3.5 = 3.22 kip. Dashboard: before (off) "Anchorage H ≤ P_min/5 [14.7.5.4] (0.20) · All 7 checks PASS · governing D/C = 0.80"; on: "Anchorage [14.7.5.4] — anchored/doweled: design the anchorage for H = 3.22 kip · All 6 checks PASS · governing D/C = 0.80".
  - Default circular pad with P_min = 10 kip: off → D/C 1.61, "1 of 7 checks FAIL", PAD pass false / govDC 1.61; on → "All 6 checks PASS", PAD pass true / govDC 0.80, no "must be secured" warning; report row "… H = 3.22 kip — INFO".
  - Plain pad (default plain state), on: the 3.78 anchorage FAIL becomes info (H = 60.48 kip). Shear deformation (1.40) still fails: "1 of 3 checks FAIL · governing D/C = 1.40".
- **Other copies:** none.

### A2. AASHTO 0.005 construction tolerance added about W for the rectangular transverse checks (O4)   [calc change] [MORE conservative]
- **Where:** `computeEDM` (anchor `const tolW=`; `grW_st`; `upliftAW`), new helper `thTWtex(R)` before `hbuEq`, transverse lines and note in `renderDesign` (Method B rotational-strain block and Method A uplift block).
- **Problem:** with the AASHTO 0.005 rad tolerance selected, the tolerance was added only to the longitudinal rotation (about L). The rectangular transverse checks about W used θt alone.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.4.2.1 (the design rotation includes an allowance of 0.005 rad for uncertainties, taken about each axis — verify the "each axis" reading against the printed text); used in Art. 14.7.5.3.3 (γr, Method B) and Art. 14.7.6.3.5 (Method A uplift). The MassDOT 0.03 rad option is unchanged and still applied once, to the resultant/longitudinal rotation (MassDOT §3.5.7.6), as the coordinator asked.
- **Before:**
  ```js
    R.rot={thLongStatic,thLongCyclic,thTrans,thTotal,tol:+tg.rotTol};
  ```
  ```js
    // rectangular: transverse rotation θt about W (tolerance applied once, to the longitudinal rotation, per MassDOT §3.5.7.6)
    const grW_st=(!isCirc()&&!isPlain())?Dr*Math.pow(planW/hri,2)*(thTrans/n):0;
  ```
  ```js
    const upliftAW=(!isCirc()&&!isPlain())?DrA*GmA*Sf*Math.pow(planW/hri,2)*(thTrans/n):0;   // rectangular: transverse rotation about W
  ```
- **After:**
  ```js
    // rectangular transverse checks (θt about W): the AASHTO 0.005-rad tolerance is added about this axis too [14.4.2.1]; the MassDOT 0.03 is applied once, to the resultant [§3.5.7.6]
    const tolW=(Math.abs(+tg.rotTol-0.005)<1e-9)?0.005:0;
    const thTransW=thTrans+tolW;
    R.rot={thLongStatic,thLongCyclic,thTrans,thTotal,tol:+tg.rotTol,tolW,thTransW};
  ```
  ```js
    // rectangular: transverse rotation θt about W (+0.005 with the AASHTO tolerance; MassDOT 0.03 applied once, to the longitudinal rotation, per §3.5.7.6)
    const grW_st=(!isCirc()&&!isPlain())?Dr*Math.pow(planW/hri,2)*(thTransW/n):0;
  ```
  ```js
    const upliftAW=(!isCirc()&&!isPlain())?DrA*GmA*Sf*Math.pow(planW/hri,2)*(thTransW/n):0;   // rectangular: transverse rotation about W (+0.005 with the AASHTO tolerance)
  ```
  ```js
  function thTWtex(R){ const r=R.rot; return r.tolW>0?`\\theta_t = ${fmtT(r.thTrans,4)}+${fmtT(r.tolW,3)} = ${fmtT(r.thTransW,4)}`:`\\theta_t = ${fmtT(r.thTransW,4)}`; }   // transverse rotation used about W (incl. the AASHTO tolerance)
  ```
  - The Method B transverse γr line and the Method A transverse uplift line end with `, \\quad ${thTWtex(R)}`.
  - The rectangular note in the Method B block adds: "With the AASHTO 0.005-rad tolerance it is also added to θt [14.4.2.1]; the MassDOT 0.03 rad is applied once, to the longitudinal rotation [§3.5.7.6]."
- **Not affected:** circular pads (θst is already the resultant plus the tolerance once), the displayed design rotation θs, the Method B/A longitudinal checks, plain pads, and every case with the MassDOT 0.03 option.
- **Check cases** (rectangular pad above, AASHTO tolerance 0.005):
  - Method B, θt = 0.005: γr,st,W = 0.5·(24/0.5)²·θ/6 = 192·θ. Before θ = 0.005 → 0.960, combinedW = 0.158 + 0.960 + 0.100 + 1.75·0.108 = 1.407. After θ = 0.010 → 1.920, combinedW = 2.367. Longitudinal combined = 0.158 + 0.5·36²·0.015/6 (= 1.620) + 0.100 + 1.75(0.108 + 0.432) = 2.823 still governs → combined-strain D/C 0.59, unchanged.
  - Method B, θt = 0.020: before 192·0.020 = 3.840, combinedW = 4.287, D/C 4.287/4.75 = 0.90 PASS. After 192·0.025 = 4.800, combinedW = 5.247, D/C 1.10 FAIL (governs; PAD pass true → false).
  - Method B, θt = 0: before combinedW = 0.447; after γr,st,W = 0.960, combinedW = 1.407 (longitudinal still governs).
  - Method A, θt = 0.005: σs,min,W = 0.5·0.200·10.286·48²·θ/6 = 394.97·θ. Before 1.975 ksi (D/C 1.975/0.3125 = 6.32); after 3.950 ksi (D/C 12.64).
  - MassDOT 0.03, θt = 0.005: unchanged (Method A transverse 1.975 ksi, D/C 6.32).
- **Other copies:** none.

### Verification
- `node --check` on all six inline scripts of the old and new file: all pass.
- Headless Chromium, main (a794071) vs branch, KaTeX 0.16.11 / Plotly 2.35.2 served locally, 16 scenarios plus the Abutment opener hand-off. Scenarios: default; rect; plain; Method A; circular with tolerance 0.005; rect with θt = 0.005 at 0.03 and 0.005; rect with θt = 0 at 0.005; rect Method A with θt = 0.005 at 0.005 and 0.03; rect with θt = 0.02 at 0.005; anchored (default, with P_min = 10, plain, Method A); unanchored with P_min = 10.
  - Results change only in the A2 cases above (combinedW, upliftAW and their D/Cs, only with the 0.005 option on rectangular pads) and the A1 cases (anchorage item info, counts, PAD pass/govDC).
  - Every other `LAST` value is identical. The only additions are the new fields `rot.tolW`, `rot.thTransW` and `anc.anchored`. The state differs only by the new `tog.anchored`.
  - Text changes elsewhere are the new input-echo row and the new θt line in the rectangular design blocks. Circular, plain and MassDOT-0.03 results are unchanged.
  - No console errors.
- Screenshots (I-5 with the toggle, the anchored anchorage block, the Method B and Method A transverse lines) inspected: `scratchpad/followups/edm-anchored/`.

## 2026-10-18 — PR: claude/edm-d11-report (AASHTO LRFD 10th Ed. basis; PR #273: https://github.com/mlococo88/All-Structural/pull/273)

### D11: calculation-sheet report in the Gusset Plate Rating / ST-Girder format (Tier 1, display only)
- **Engineer request:** 2026-10-18 (AUDIT.md D11: full report for every design-check tool).
- **Functions / anchors:**
  - `buildReport()` is rewritten. It is preceded by the new `EDM_REFS`, `edmPageCSS()` and `edmApplyPageCSS()` (anchor `/* D11 (2026-10-18): calculation-sheet report`).
  - Print triggers (anchor `/* D11: the report is (re)built for the button and for Ctrl+P`): the Print / PDF Report button, plus new `beforeprint` / `afterprint` listeners.
  - `checkLine(name,dc,ref,key)`: while the report is being built (`EDM_RPT` true), it returns a calculation-sheet result line, `edmResLine()`. The D/C is the same value.
  - `inputEcho()`: the anchored row gets an "H" link to the anchorage block.
  - New helpers `reinfLines(R)`, `coverLine()`, `stabTEq(R,ref)` and `edmDashDC(R,id)`, before `hbuEq` (anchor `/* D11: worked lines shared by the Method B block`). `reinfLines` and `coverLine` hold the Method B block's existing TeX lines unchanged; that block now calls them.
  - CSS anchor `/* D11 calculation-sheet report`.
- **Before** (the whole old builder):
  ```js
  document.getElementById("btnPrint").addEventListener("click",()=>{ buildReport(); window.print(); });
  ```
  ```js
  function buildReport(){ const R=LAST; const P=S.proj;
    let h=`<table class="tblock"><tr><td><span class="lbl">Project</span>${esc(P.name)||"—"}</td><td><span class="lbl">Project No.</span>${esc(P.num)||"—"}</td><td><span class="lbl">Calc by</span>${esc(P.calcBy)||"—"}</td><td><span class="lbl">Date</span>${esc(P.date)||"—"}</td></tr>
      <tr><td><span class="lbl">Subject</span>Elastomeric Bearing Design</td><td><span class="lbl">Method</span>${isPlain()?"A (plain)":S.method}</td><td><span class="lbl">Checked by</span>${esc(P.chkBy)||"—"}</td><td><span class="lbl">Checked</span>${esc(P.chkDate)||"—"}</td></tr></table>
      <h1>Elastomeric Bearing Design Calculation</h1>
      <div style="text-align:center;font-style:italic;font-size:10.5pt;">AASHTO LRFD 10th Ed. (2024) · MassDOT Bridge Manual §3.5.7 · Elastomeric Bearing Design Module v1.0, by Mario Lococo · ${new Date().toLocaleString()}</div>
      <h2>A — Design Summary</h2><p>${R.nInErr?"<b style='color:#c62828'>"+R.nInErr+" input error(s) — results not valid (see Warnings).</b> ":""}${R.nFail===0?"All "+R.dash.filter(d=>d.pass!==null).length+" checks PASS.":"<b style='color:#c62828'>"+R.nFail+" check(s) FAIL.</b>"}</p>
      <table class="tblock"><tr><td><b>Check</b></td><td><b>D/C</b></td><td><b>Result</b></td></tr>${R.dash.map(d=>`<tr><td>${d.name}</td><td>${d.dc!=null?fmt(d.dc):"—"}</td><td><b>${d.pass===null?"INFO":d.pass?"PASS":"FAIL"}</b></td></tr>`).join("")}</table>
      <h2>B — Input Echo</h2>${inputEcho()}`;
    for(const [id,name] of TABS){ if(id==="tab-gird"&&!(S.girders&&S.girders.length))continue;
      const src=document.getElementById(id); if(!src)continue; const cl=src.cloneNode(true);
      cl.querySelectorAll(".panel").forEach(p=>p.classList.remove("closed"));
      cl.querySelectorAll(".plotbox").forEach(pb=>pb.remove());
      h+=`<h2 class="pagebreak">${name}</h2>${cl.innerHTML}`; }
    const rp=document.getElementById("report"); rp.innerHTML=h; renderMathIn(rp); renderInlineMath(rp);
  }
  ```
  - The old report was a title block, "A — Design Summary", "B — Input Echo", then a copy of each tab's DOM under the tab name. It had no references, no table of contents, no section numbers of its own (only the tabs' "1.1" … "5.2" card numbers), no result lines in the report format, and no page header or footer.
  - **Broken, display only (fixed):**
    - Ctrl+P (the browser's own print) printed an empty report, or the one from the last button click with old values, because the report was built only by the button.
    - The thermal reference calculation printed live input boxes.
    - With background graphics on, the screen's grey page colour filled the end of the last printed page.
- **After:**
  - **Cover:** title, project, pad type and method, codes, tool and version, print time, and the title block (Project / Project No. / Calculated by / Date / Checked by / Checked date). These are the tool's existing `proj` fields. **No field was added.**
  - **References:**
    - AASHTO LRFD 10th Ed. (2024): Arts. 14.7.5.1, 14.7.5.2, 14.7.5.3.2–14.7.5.3.5 and 14.7.5.4; Arts. 14.7.6.1, 14.7.6.2, 14.7.6.3.2, 14.7.6.3.4–14.7.6.3.7 and 14.7.6.4; Art. 14.4.2.1; Art. 14.6.3.1; Table 6.6.1.2.5-3.
    - MassDOT LRFD Bridge Manual Part I §3.5.7 (§3.5.7.2 to §3.5.7.10; Figs 3.5.7-2 to 3.5.7-5). The tool states no MassDOT edition, so this reads "edition: verify".
    - Only articles the tool already cites are listed.
  - **Numbered table of contents** with links.
  - **Sections:**
    1. Design Summary: the dashboard table with a "Worked in" column.
    2. Input Data: the existing input echo.
    3. Geometry & Schematic.
    4. Design Checks: one subsection per worked block, each ending with its result line, then "Results — Design Checks", one line per dashboard check.
    5. Rotation & Movement: the nested Thermal Movement card is its own subsection.
    6. Girder Run: only when girders are loaded, as before.
    7. Warnings & Assumptions.
  - The tab content is built by the same render functions (`renderGeom`, `renderDesign`, `renderRot`, `renderGird`, `renderWarn`) from `LAST`. It no longer depends on which tab is open.
  - **Result line:** "<check>: D/C = x.xx (AASHTO <article>) PASS / FAIL / INFO", with "see §4.k" in the results block. These are the dashboard's own `R.dash` values.
  - **Print:** `@page` letter with margin boxes, set only while printing (`beforeprint` / button → `afterprint` clears it):
    - top: "Project No / Description", "Computed By / Checked By", "Date / Date";
    - bottom: "<project> (Elastomeric Bearing Design Module)" and "Page X of Y".
  - **Report-only worked blocks** for checks that have a result but no worked block in the tab. Each shows the comparison the check already makes, with the same values:
    - Method A: stability thickness (h_rt ≤ D/4, or ≤ min(L, W)/3) [14.7.6.3.6, as the tool's check cites]; steel reinforcement thickness (the Method B block's lines, ref 14.7.6.3.7, as the check cites); cover layer (ref 14.7.6.1).
    - Plain pad: stability thickness (h_rt ≤ min(L, W)/3; the tool cites no article for it).
    - Method B: "γs = … ≤ 0.50" and its result line in the shear-strain block (the dashboard's "Shear deformation [14.7.5.3.2]" check; the tab has no check line for it).
    - **The app's tabs are unchanged:** see Open items.
- **Provision:** none. No formula, factor, unit, reference or result changed.
- **Saved data:** none. No key or format changed. The report reads `S.proj` as before.
- **Check case (default project: circular pad, Method B):**
  - **11 letter pages:** cover, front matter, then 6 sections.
    - 1 Design Summary (1.1)
    - 2 Input Data (2.1)
    - 3 Geometry & Schematic (3.1)
    - 4 Design Checks (4.1 axial, 4.2 rotational, 4.3 shear strain from movement, 4.4 combined, 4.5 stability, 4.6 reinforcement, 4.7 cover, 4.8 anchorage, 4.9 H_bu)
    - 5 Rotation & Movement (5.1, 5.2)
    - 6 Warnings & Assumptions (6.1, 6.2)
  - **Result lines:**
    - Static axial strain: γa,st = 1.00·0.398/(0.160·8.00) = 0.311, D/C = 0.311/3.0 = 0.10, PASS.
    - Combined shear strain: 3.793/4.75 = 0.80, PASS.
    - Stability: 0.671/3.260 = 0.21, PASS.
    - Shear deformation: 0.350/(0.5·3.500) = 0.20, PASS.
    - Steel laminate: 0.0280/0.1196 = 0.23, PASS.
    - Cover: 0.250/0.350 = 0.71, PASS.
    - Anchorage: 3.22/16.00 = 0.20, PASS.
    - These are identical to the dashboard.
  - **Method A, rectangular, AASHTO tolerance, two girders:** 11 pages, 7 sections. "Compression–rotation (uplift): D/C = 14.12 (AASHTO 14.7.6.3.5) FAIL"; "Stability thickness: D/C = 0.58 (AASHTO 14.7.6.3.6) PASS", worked as 3.500 ≤ min(18.00, 24.00)/3 = 6.000 in.

### D11 links: quoted values link to where they are worked (CLAUDE.md §6) (Tier 1, display only)
- **New helpers** (anchor `/* ---- D11 links`, before `renderInlineMath`): `EDM_RPT`, `EDM_TABNAME`, `EDM_CARDS`, `EDM_DASH2CHK`, `edmLink`, `edmWorkedIn`, `edmGoto`, a click handler on `a.wkA`, `edmRefTxt` and `edmResLine`. CSS `.wkLink`, `a.wkA`, `.wkFlash`.
- `eqB(title,ref,lines,note,key)` and `checkLine(…,key)` take an optional key, written as `data-chk`, so a link can find a check block. Keys:
  - `sig`, `shear`, `gast`, `rot`, `gs`, `comb`, `stab`, `stabT`, `uplift`, `reinf`, `cover`, `anc`, `hbu`;
  - plus the card ids `o-geom`, `o-rot`, `o-therm`.
- **Links added:**
  1. **Input I-2, the derived A / S / h_rt line:** "Worked in: → Geometry & Schematic · Plan Geometry & Shape Factor".
  2. **Input I-4, the derived θs line:** "θs → Rotation & Movement · Design Rotation Build-up".
  3. **Design Checks, top of the Method B / Method A / plain-pad card:** links to the shape-factor card ("S, A, hrt") and to the rotation build-up ("rotations" for Method B, "θs" for Method A; not shown for plain pads).
  4. **Dashboard chips:** clicking opens Design Checks at that check's block (was: the tab only). A Method A check with no worked block in the tab (stability thickness, laminate, cover) opens its check line.
  5. **Report only:** the Design Summary "Worked in" column, the results block, and the input-echo anchorage "H".
- **Clicking a link** switches the tab, expands a collapsed card, scrolls to the block and flashes it.
  - Only `S.ui.tab` and `S.ui.collapse` change, which tab and card clicks already change.
  - Inputs, results and saved data are unchanged.
- **In the report**, each link reads "see §n.k". A target not in the printout would read "see the <tab> tab (…; not in this printout)".
- **Check case (default project):**
  - Report: "S, A, hrt: see §3.1 · rotations: see §5.1"; Summary "Combined shear strain … see §4.4".
  - App: chip "Combined shear strain" opens Design Checks and flashes the combined-strain block. The I-2 link opens Geometry & Schematic and flashes card 1.1.

### Verification (whole PR)
- `node tests/check-syntax.mjs elastomeric_design_module.html`: all scripts pass.
- **No computed result changed.** Headless Chromium, main (fc815f9) vs branch, KaTeX 0.16.11 and Plotly 2.35.2 served locally (npm pack). 10 scenarios:
  - default; rectangular; plain; Method A circular; Method A rectangular with the AASHTO tolerance and θt = 0.005; rectangular fixed / exterior with θt = 0.02; anchored with P_min = 10; P_min = 10; two girders; plain anchored.
  - `LAST`, every girder's `computeEDM`, the state `S` and the dashboard text are identical in all 10.
  - The rendered tab HTML (`renderGeom`, `renderDesign`, `renderRot`, `renderGird`, `renderWarn`, dashboard and derived readouts) is identical in 9 scenarios of the same kind (default, rectangular, plain, Method A circular and rectangular, rectangular fixed with θt = 0.02, anchored with P_min = 10, one girder, plain anchored), after removing the new `data-chk` / `title` attributes and the "Worked in" lines. This also checks the `reinfLines` / `coverLine` extraction.
- `node tests/compare.mjs --tool page --file elastomeric_design_module.html`:
  - `page.storage` same.
  - `page.text` differs only in the "autosaved h:mm:ss" time.
  - The console errors listed are the kit's blocked KaTeX CDN requests, identical on main.
- **Report PDF** (print media, `preferCSSPageSize`) for 4 cases: default (11 pages), Method A rectangular with girders (11), plain anchored (9), rectangular Method B fixed (11).
  - Every internal link (`#crp-…`) resolves, and every KaTeX block renders.
  - pdftotext shows the "see §" links.
  - Pages inspected: cover, references / TOC, summary, input echo, geometry, Design Checks with result lines, results block, rotation, girder run, last page, header and footer boxes.
- **Headless click test:** the I-2, I-4, design-card and chip links (including with the design card collapsed, and a Method A chip) open the right tab and flash the right block. No console errors.

### Open items (not changed; engineer to decide)
- **Show the report-only worked blocks in the app too?** These are the Method A stability thickness, laminate and cover blocks, the plain-pad stability thickness, and the Method B "γs ≤ 0.50" line with its check line. Showing them would mean dropping the `EDM_RPT` condition. They were kept report-only because the task kept the tab layout unchanged.
- **Some worked blocks show the symbolic form and the result but no substituted values:**
  - Method B rotational shear strain γr (and θst itself);
  - Method B stability A and B;
  - Method A uplift σs,min.
  - The variables σDL, σLL and σs = (P_DL + P_LL)/A are worked only for the plain pad. The Girder Run D/C per girder is not worked anywhere.
  - Adding these would be a display change in the app.
- **Plain-pad stability thickness cites no article** (Method A cites 14.7.6.3.6). The engineer should confirm the article.

## 2026-10-19 — PR: claude/aashto10-elastomeric (AASHTO LRFD 10th Ed. gap fixes; PR #328: https://github.com/mlococo88/All-Structural/pull/328)

Basis: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024). Owner: MassDOT LRFD Bridge Manual Part I §3.5.7, which is written to the AASHTO LRFD 9th Ed. (engineer decision 2026-10-19, "follow the owner"). The MassDOT manual §3.5.7 sets no cover-layer limit of its own (§3.5.7.8 and Fig. 3.5.7-5 only set how h_ri is computed and exclude tapered layers), so the AASHTO limit applies with both toggle settings; no MassDOT value was changed.

### E10-1. Cover layer limit: max(0.7·h_ri, 5/16 in.)   [calc change] [LESS conservative for h_ri < 0.446 in.]
- **Where:** `computeEDM`, anchor `// cover layer ≤`; dashboard items `cover` / `coverA`; `coverLine()`; the two `checkLine("Cover layer …")` calls in `renderDesign`.
- **Problem:** the tool limited the cover layer to 0.7·h_ri. AASHTO LRFD 10th Ed. Art. 14.7.5.1 (Method B) and Art. 14.7.6.1 (Method A) allow the greater of 0.7·h_ri and 5/16 in. For h_ri < (5/16)/0.7 = 0.446 in. the old limit was smaller than the 10th Ed. limit (old check more conservative); for h_ri ≥ 0.446 in. nothing changes.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.7.5.1 and 14.7.6.1 (both on the 10th Ed. list of changed articles).
- **Before:**
  ```js
  // cover layer ≤ 0.7 h_ri [14.7.5.1 / 14.7.6.1]; horizontal force H_bu = G A Δu / h_rt [14.6.3.1] (report only)
  R.coverDC=isPlain()?null:(+g.cover)/(0.7*hri);
  ```
  ```js
  add("cover","Cover layer ≤ 0.7 hri [14.7.5.1]",R.coverDC,"cover ≤ 0.7 hri");
  add("coverA","Cover layer ≤ 0.7 hri [14.7.6.1]",R.coverDC,"cover ≤ 0.7 hri");
  function coverLine(){ const g=S.geom; return `c = ${fmtT(g.cover,3)} \\le 0.7\\,h_{ri} = ${fmtT(0.7*g.hri,3)}\\ \\text{in}`; }
  ```
  and `checkLine("Cover layer ≤ 0.7 hri",R.coverDC,…)` (Method B and Method A blocks).
- **After:**
  ```js
  // cover layer ≤ max(0.7 h_ri, 5/16 in.) [14.7.5.1 / 14.7.6.1, 10th Ed.]; horizontal force H_bu = G A Δu / h_rt [14.6.3.1] (report only)
  R.coverMax=Math.max(0.7*hri,5/16);
  R.coverDC=isPlain()?null:(+g.cover)/R.coverMax;
  ```
  ```js
  add("cover","Cover layer ≤ max(0.7 hri, 5/16 in.) [14.7.5.1]",R.coverDC,"cover ≤ max(0.7 hri, 5/16 in.)");
  add("coverA","Cover layer ≤ max(0.7 hri, 5/16 in.) [14.7.6.1]",R.coverDC,"cover ≤ max(0.7 hri, 5/16 in.)");
  function coverLine(){ const g=S.geom; return `c = ${fmtT(g.cover,3)} \\le \\max(0.7\\,h_{ri},\\ 5/16) = \\max(0.7(${fmtT(g.hri,3)}),\\ 0.3125) = ${fmtT(Math.max(0.7*g.hri,5/16),3)}\\ \\text{in}`; }
  ```
  and `checkLine("Cover layer ≤ max(0.7 hri, 5/16 in.)",R.coverDC,…)` in both blocks. The worked block (Design Checks tab; report §4.7 for Method B, §4.6 for Method A) shows symbolic → substituted → result.
- **Check case:** default project with h_ri = 0.375 in., cover c = 0.25 in. (Method B, circular).
  - Before: limit = 0.7 × 0.375 = 0.2625 in.; D/C = 0.25 / 0.2625 = 0.952 (PASS).
  - After: limit = max(0.2625, 0.3125) = 0.3125 in.; D/C = 0.25 / 0.3125 = 0.800 (PASS). The tool shows "max(0.7(0.375), 0.3125) = 0.313 in" and D/C 0.80.
  - With c = 0.30 in.: before 0.30/0.2625 = 1.143 FAIL → after 0.30/0.3125 = 0.960 PASS (nFail 2 → 1).
  - Default h_ri = 0.50 in.: max(0.35, 0.3125) = 0.35 in.; D/C 0.714 before and after (no change).
- **Saved data:** unchanged (`R.coverMax` is computed, not saved).
- **Other copies:** none.

### E10-2. Method A / plain-pad anchorage citation 14.7.6.4 → 14.8.3.1 / C14.8.3.1   [citation] [no result change]
- **Where:** `computeEDM`, anchor `R.anc={G:GAnc` (the `ref` value) and the comment above it; the `defaultState().loads.Pmin` comment; the I-4 `loads.Pmin` tooltip; `EDM_REFS` (Method A row and the 14.4.2.1 row); the `edmRefTxt` regex.
- **Problem:** Art. 14.7.6.4 does not exist in the 10th Ed. The check H ≤ P_min/5 is the friction check with a coefficient of 0.2 under Art. 14.8.3.1 / C14.8.3.1 (anchorage; an elastomeric bearing may be left unanchored when friction is adequate).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024), Art. 14.8.3.1 and commentary C14.8.3.1.
- **Before:** `ref:(S.method==="B"&&!isPlain())?"14.7.5.4":"14.7.6.4"`; references "…14.7.6.3.7 (reinforcement), 14.7.6.4 (anchorage)"; `edmRefTxt`: `/^\[?\s*([\d.]+(?:-\d+)?)\s*\]?$/`.
- **After:** `ref:(S.method==="B"&&!isPlain())?"14.7.5.4":"C14.8.3.1"`; references "…14.7.6.3.7 (reinforcement)" and, in the third row, "Art. 14.8.3.1 / C14.8.3.1 (anchorage of Method A and plain pads, friction coefficient 0.2: H ≤ P_min/5)"; `edmRefTxt`: `/^\[?\s*(C?[\d.]+(?:-\d+)?)\s*\]?$/`, so the report result line reads "(AASHTO C14.8.3.1)".
- **Check case:** Method A, circular, P_min = 10 kip: H = 0.200 × 201.1 × 0.35 / 3.50 = 4.02 kip; D/C = 4.02 / (10/5) = 2.01 before and after. Only the label changes.

### E10-3. 14.7.6.3.2 plain-pad coefficient flag cleared   [wording] [no result change]
- Verified against the 10th Ed.: PEP σs ≤ 1.00·G·S (Eq. 14.7.6.3.2-1) and ≤ 0.80 ksi (Eq. 14.7.6.3.2-2); steel-reinforced σs ≤ 1.25·G·Si (Eq. 14.7.6.3.2-7) and ≤ 1.25 ksi (Eq. 14.7.6.3.2-8). The defaults (`GSplainA` 1.00, `sigCapPlainA` 0.80, 1.25, `sigCapReinA` 1.25) match.
- I-6 tooltip, before: `Plain-pad limit σs ≤ c·G·S [14.7.6.3.2] — EOR to confirm c against the 10th Ed. for the pad type (PEP/FGP)`; after: `Plain-pad (PEP) limit σs ≤ c·G·S [AASHTO LRFD 10th Ed. Eq. 14.7.6.3.2-1: c = 1.00, with σs ≤ 0.80 ksi, Eq. 14.7.6.3.2-2]`.
- Plain-pad worked-block note, before: `The G·S coefficient is editable in I-6; EOR to confirm it against the 10th Ed. for the pad type.`; after: `The G·S coefficient (1.00, Eq. 14.7.6.3.2-1, 10th Ed.) is editable in I-6.`

### E10-4. Edition label: MassDOT manual written to the 9th Ed.   [wording] [no result change]
- Header `.codeline`, report cover line and the `EDM_REFS` MassDOT row now read "MassDOT LRFD Bridge Manual, Part I §3.5.7 (written to the AASHTO LRFD 9th Ed.)" after "AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024)". The MassDOT row keeps "edition: verify" for the manual's own edition (not verified here).

### Verification
- `node tests/check-syntax.mjs elastomeric_design_module.html`: all scripts pass.
- Headless Chromium, origin/main (12b90f7) vs branch, KaTeX 0.16.11 and Plotly 2.35.2 served locally, 8 scenarios (default; h_ri 0.375; h_ri 0.375 with c 0.30; h_ri 0.375 Method A; rectangular Method A; plain; plain anchored; Method A with P_min 10). `LAST` is identical except `coverDC` (only where h_ri < 0.446 in.), the new `coverMax`, the cover dashboard labels, `anc.ref` and the anchorage warning text. Rendered worked line and report result lines checked (values above). No console errors.
- `node tests/compare.mjs --tool page --file elastomeric_design_module.html`: `page.storage` same; `page.text` differs only in the header line.

### Open items (engineer to decide; not changed)
- **Method B anchorage, Art. 14.7.5.4 (10th Ed.):** the 10th Ed. criterion is a strain test (restraint needed when θs/n ≥ 3·εa/Si, Eq. 14.7.5.4-1). The tool's Method B anchorage check is H ≤ P_min/5 (the C14.8.3.1 friction check) labelled 14.7.5.4. Implement Eq. 14.7.5.4-1 (in addition to, or instead of, the friction check), or keep the friction check and relabel it?
- **Minimum laminate thickness:** 10th Ed. 14.7.5.3.5 sets hs ≥ 0.0747 in.; the tool warns below the MassDOT 0.1196 in. in all cases (more conservative). No change.
- **Minimum edge cover ¼ in.** (14.7.5.1 / 14.7.6.1): not checked (the tool has no edge-cover input).

## 2026-10-19 — PR: claude/aashto10-elastomeric-2 (10th Ed. follow-up: 14.7.5.4 restraint, slip check, edge cover; engineer decisions on the #328 open items; PR #344: https://github.com/mlococo88/All-Structural/pull/344)

Basis: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024): Art. 14.7.5.4 (Eq. 14.7.5.4-1), Art. 14.7.5.3.3 (Eqs. 14.7.5.3.3-15 to -17), Art. 14.8.3.1 / C14.8.3.1, Art. 14.7.5.1 / 14.7.6.1 (edge cover).

### E10-5. Method B restraint check, Eq. 14.7.5.4-1   [calc change: new check] [MORE conservative]
- **Where:** `computeEDM`, after the anchorage block (anchor `// Method B restraint [14.7.5.4, Eq. 14.7.5.4-1]`); dashboard helper `addRes`, called after `addAnc("anc")` (Method B only); new warning `Restraint: θs/n = …`; new render helper `resEq(R)` called after `ancEq(R)` in the Method B panel; `EDM_CARDS.res`, `EDM_DASH2CHK.res`.
- **Problem:** the 10th Ed. Art. 14.7.5.4 test (a bearing without bonded external plates needs a restraint system when θs/n ≥ 3εa/Si) was not implemented. The tool used H ≤ P_min/5 labelled 14.7.5.4.
- **Symbols (verified against the 10th Ed.):**
  - θs = total static + cyclic maximum service design rotation (14.4.2.1), cyclic × 1.75.
  - εa = total static + cyclic average axial strain, cyclic × 1.75.
  - n = number of internal layers.
  - Si = shape factor of the internal layer.
  - εa from Eq. 14.7.5.3.3-15: εa = σs/(3·Ba·G·Si²), with Ba = 1.6 (Eqs. 14.7.5.3.3-16 rectangular, -17 circular).
  - σs = σDL + 1.75·σLL.
- **Before:** (no check).
- **After:**
  ```js
  if(S.method==="B"&&!isPlain()){ const Ba=1.6, sigS=sigDL+1.75*sigLL, epsA=sigS/(3*Ba*G*Sf*Sf), thSL=thSt+1.75*thLongCyclic, thSW=isCirc()?0:thTransW, thS=Math.max(thSL,thSW), lhs=thS/n, rhs=3*epsA/Sf;
    R.res={Ba,sigS,epsA,thSL,thSW,thS,lhs,rhs,dc:rhs>0?lhs/rhs:Infinity,anchored:!!tg.anchored}; } else R.res=null;
  ```
  - Dashboard: `add("res","Restraint θs/n < 3εa/Si [14.7.5.4]",R.res.dc,"θs/n < 3εa/Si")`, or an INFO item when "anchored / doweled" is ticked.
  - D/C = (θs/n)/(3εa/Si). It counts in nFail and in the governing D/C, and so also in the PAD hand-off `pass` / `govDC`.
- **Choices to confirm:**
  - θst is the tool's static rotation including the construction tolerance (circular: the resultant). Rectangular uses the larger of θs about L and the transverse θt about W (static only, with the AASHTO tolerance as in A2).
  - n is not increased by ½ for cover layers ≥ ½ hri, which is allowed but not required. Not increasing it is conservative.
  - A bearing with bonded external plates is outside 14.7.5.4 and is secured per 14.8.3.1; the engineer ticks "anchored / doweled".
- **Check case (default project):** circular D = 16 in, hri = 0.5 in, n = 6, Si = 8.00, G = 0.160 ksi, σDL = 0.3979 ksi, σLL = 0.2735 ksi; θst = 0.010 + 0.030 (MassDOT tolerance) = 0.040; θcy = 0.004.
  - σs = 0.3979 + 1.75(0.2735) = 0.8766 ksi.
  - εa = 0.8766/(3 × 1.6 × 0.160 × 8.00²) = 0.8766/49.152 = 0.01783.
  - θs = 0.040 + 1.75(0.004) = 0.047 rad, so θs/n = 0.00783.
  - 3εa/Si = 3(0.01783)/8.00 = 0.00669.
  - D/C = 1.171, so restraint is required (FAIL). The tool shows 1.17.
  - Same pad with the AASHTO 0.005 tolerance: θs = 0.015 + 0.007 = 0.022; θs/n = 0.00367; D/C = 0.548 (PASS).
  - Default project before → after: nFail 0 → 1, governing D/C 0.80 → 1.17.

### E10-6. Slip check H ≤ P_min/5 relabelled per 14.8.3.1 / C14.8.3.1, for all pad types   [citation] [no result change]
- **Where:** `computeEDM` (anchor `// anchorage, slip check`, `R.anc={…}`), `addAnc` item name, the anchorage warning, `ancEq(R)` title, note and check line; the I-4 P_min tooltip; the I-5 anchored label; `EDM_REFS`.
- The friction coefficient 0.2 of C14.8.3.1 applies to elastomeric bearings in general, not to one design method. So the check stays for Method B as well as Method A and plain pads; only its label changes. For Method B the G used in H is still the specified G, now chosen by `a.mB`.
- **Before:** `ref:(S.method==="B"&&!isPlain())?"14.7.5.4":"C14.8.3.1"`, name `"Anchorage H ≤ P_min/5 ["+R.anc.ref+"]"`.
- **After:** `ref:"C14.8.3.1",mB:(S.method==="B"&&!isPlain())`, name `"Slip (friction 0.2) H ≤ P_min/5 ["+R.anc.ref+"]"`. The block title is "Anchorage — slip check, friction coefficient 0.2 (…)" with reference "AASHTO 14.8.3.1 / C14.8.3.1".
- **Check:** default H = 0.160 × 201.1 × 0.35/3.50 = 3.22 kip; P_min/5 = 16.0 kip; D/C 0.20 before and after.

### E10-7. Edge cover of the steel laminates ≥ ¼ in. (14.7.5.1 / 14.7.6.1)   [new input + check] [MORE conservative only when the input is below ¼ in.]
- **Where:**
  - `defaultState().geom.edge = 0.25` (`migrate()` gives older saves 0.25);
  - `VALID["geom.edge"]`;
  - I-2 input "Edge cover of steel laminates" (steel-reinforced pads only);
  - `R.edge`; dashboard `addEdge("edge","14.7.5.1")` (Method B) and `addEdge("edgeA","14.7.6.1")` (Method A);
  - `edgeEq(R,ref)` after the cover-layer check line in both panels;
  - input echo row "Edge cover".
- **The check is pass / fail without a D/C (dc null).** It is a detailing minimum: a D/C of 0.25/c_e would show 1.00 at the usual ¼ in. detail and become the governing D/C of every default pad, which would be misleading. It counts in nFail when it fails.
- **Saved data:** new field `geom.edge`; older files get 0.25 (same as the MassDOT standard detail); nothing else changes.
- **Check:** c_e = 0.25 → PASS; c_e = 0.20 → FAIL (nFail +1) with the input advisory.

### Verification
- `node tests/check-syntax.mjs elastomeric_design_module.html`: all scripts pass.
- **Headless Chromium, origin/main (ee32a1c) vs branch, 9 scenarios** (default; rectangular; rectangular with AASHTO tolerance and θt 0.004; AASHTO tolerance; Method A; plain; anchored; edge 0.20; an older save without `geom.edge`):
  - Every other computed value in `LAST` is identical.
  - The dashboard changes only by the new `res` / `edge` items and the slip-check label.
  - Restraint numbers match the hand check above; worked block and report result lines checked.
  - No console errors.
- `compare.mjs --tool page`: storage differs only by `geom.edge: 0.25`; text by the new check lines.

### Open items (engineer)
- **Default MassDOT pad:** it now needs restraint by 14.7.5.4. The 0.03 rad construction tolerance makes θs large; with the AASHTO 0.005 tolerance it passes. Should MassDOT designs with the 0.03 tolerance be expected to be anchored, or should the check use another θs basis?
- **n:** increase by ½ per cover layer ≥ ½ hri (allowed by 14.7.5.4)?

## 2026-11-01 — PR: claude/rpt-elastomeric — Report output tab in the shared report viewer (EDRP; display only, no calculation change) (PR #531: https://github.com/mlococo88/All-Structural/pull/531)

Line numbers are approximate; search for the anchor text. Every code site is tagged `EDRP`.

### EDRP. "Report" output tab (shared/report.js, shared/steps.js)   [display only]
- **Request (coordinator plan 2026-11-01, after Spread Footing PR #518):** a Report output tab in the shared viewer used by the Steel Bridge app and Spread Footing: navigation tree down to the topics, numbered sections §n.m, worked steps (equation → substituted values → result, CLAUDE.md §6), steps grouped by topic with `SharedSteps.group`, "see §x.y" links, links back to the tool's tabs, and print to PDF with a title block (no owner cell), running header and "Page X of Y".
- **Loads:** `<script src="shared/steps.js">` and `<script src="shared/report.js">` (classic scripts, relative path) after the CDN libraries. The tool now needs the `shared` folder next to it (it is in the repository). Without it only the Report tab shows a message; every other tab is unaffected. KaTeX 0.16.11 (already loaded by the tool) sets the equations; without it the built-in renderer of `shared/steps.js` does.
- **New code** (one `<script>` block before "postMessage linkage with the Abutment app"):
  - `edrModel()` builds the report model from `LAST` (computeEDM), its dashboard `LAST.dash`, `thermalMovement()` (the same call as the Thermal Movement card) and `edmGirdRun()`.
  - `edrTopics()` groups each list of steps into topics; `edrRender()` mounts the viewer (`SharedReport.mount`); `edrGoto()` handles the `[[tab:…]]` links (tab and card, through `edmGoto`); `edrShow()` shows the tab; `edrWillPrint()` and a `beforeprint` listener print it.
- **Sections:** 1 Design summary (every dashboard check, its D/C and a § link to the step that works it); 2 Project and inputs (title block data, geometry and materials, loads and movements, toggles and coefficients, pad schematic); 3 Geometry and service stresses (A, S, h_rt, σ_DL, σ_LL, σ_s); 4 Rotation and movement (rotation build-up, θ_t,W for rectangular pads, thermal movement reference); 5 Design checks, one subsection per group (Method B: shear strains; stability; steel laminates and covers; anchorage, restraint and H_bu. Method A: stress and shear deformation; uplift; stability; laminates and covers; anchorage and H_bu. Plain: stress and shear deformation; stability; anchorage), one topic per check ending with its D/C step; 6 Girder run (only with a girder set, as the tab); 7 Warnings and assumptions; 8 References (`EDM_REFS`).
- **Values:** every step `value` is the tool's own value (`LAST.A`, `LAST.S`, `LAST.strain.*`, `LAST.stab.*`, `LAST.reinf.*`, `LAST.anc.*`, `LAST.res.*`, `LAST.methodA.*`, …). Every D/C step value is the dashboard's `d.dc` and its OK/NG is the dashboard's `d.pass`. Two displayed quantities are the same arithmetic the tab shows: the friction resistance P_min/5 (`ancEq`) and the stability-thickness limit D/4 or min(L, W)/3 (`stabTEq`). Code references are those of the tabs, with the edition the tool states (AASHTO LRFD 10th Ed.; MassDOT LRFD Bridge Manual §3.5.7).
- **Refactor (no result change):** the girder run of the Girder Run tab moved unchanged out of `renderGird` into `edmGirdRun()`; `renderGird` and the report both call it.
- **Tab state:** the Report tab is shown on top of the saved tab (`EDR.on`, memory only); `S.ui.tab` never takes a new value, so the autosave, saved projects, JSON export and the Abutment hand-off are unchanged. `edmGoto`, the tab bar and the dashboard items switch it off.
- **Print:** the viewer's "Print report" button, the toolbar "Print / PDF Report" button while the Report tab is shown, and Ctrl+P while it is shown print the new report alone (title block Project / Project No. / Calculated by / Date / Checked by / Checked date, contents, running header, page numbers). From any other tab, Ctrl+P and "Print / PDF Report" print the D11 report exactly as before (`edrWillPrint()` makes the D11 `beforeprint` handler stand aside only on the Report tab).
- **CSS:** below 1000 px the viewer's single column is `minmax(0,1fr)` (`#tab-rpt .rp-body`), so the page does not scroll sideways at 390 px (before: 832 px wide); a wide equation scrolls inside its step.
- **Saved data:** nothing new. The viewer's collapsed sections are kept in memory only (`EDR.closed`).
- **How verified (headless Chromium, pinned KaTeX 0.16.11 and Plotly 2.35.2 served locally):**
  - 10 projects (default circular Method B, rectangular B, rectangular B with the AASHTO tolerance and limit and P_min, circular A, rectangular A, plain pad, anchored + fixed + failing, rectangular failing with stability limit, girder set with title-block data, thermal inputs with a negative rotation). Each report has 20 to 47 steps in 9 to 16 topics, 0 unresolved or duplicate references, 0 KaTeX errors, no NaN / undefined / Infinity in `SharedReport.text()` or on screen, 0 console errors.
  - 16 to 40 spot values per project equal the app's values exactly (`===`), including every dashboard D/C through the summary table's link.
  - `LAST` and `S` are unchanged by building the report; the Report tab is not saved in `S.ui.tab`; a report link opens the Design Checks tab.
  - origin/main vs the branch on the 10 projects: `LAST`, `S`, dashboard, input panel, the text of the five result tabs, the D11 report text and the self-test are identical.
  - Ctrl+P on the Report tab gives `body.rp-printing`, the report alone and the @page running header, and no D11 report (PDF checked, 12 pages on the rectangular project). From the Design Checks tab Ctrl+P builds the D11 report as before.
  - `node tests/check-syntax.mjs elastomeric_design_module.html` passes.
- **Other copies:** none. `shared/README.md` lists the tool as a user of `steps.js` and `report.js`.
- **Open items (shared viewer, not changed here):** in a narrow window a long equation that wraps onto a second line can overlap the line above, and the top of a tall fraction in the equation column can be clipped on screen (`.rp-step .rp-m{overflow-x:auto}`); print is not affected. Same in every tool that uses `shared/report.js`.

Diff (`elastomeric_design_module.html`, `git diff -U0` against origin/main):

```diff
diff --git a/elastomeric_design_module.html b/elastomeric_design_module.html
index 13f0165..656e0f1 100644
--- a/elastomeric_design_module.html
+++ b/elastomeric_design_module.html
@@ -9,0 +10,3 @@
+<!-- EDRP: shared worked steps and the shared report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -149 +152,3 @@ textarea{width:100%;min-height:90px;font-family:inherit;font-size:13px;border:1p
-@media print{html{background:#fff;}}   /* the screen's grey page colour filled the end of the last printed page */
+@media print{html{background:#fff;}}
+/* EDRP: Report tab below 1000 px: the viewer's single column may shrink below its widest equation (the equation scrolls inside its step), so the page does not scroll sideways */
+@media (max-width:1000px){#tab-rpt .rp-body{grid-template-columns:minmax(0,1fr);}}   /* the screen's grey page colour filled the end of the last printed page */
@@ -757,0 +763 @@ function edmGoto(tab,card){
+  EDR.on=false;   /* EDRP */
@@ -774 +780 @@ function renderInlineMath(root){ (root||document).querySelectorAll(".ktxi").forE
-const TABS=[["tab-in","Geometry & Schematic"],["tab-des","Design Checks"],["tab-rot","Rotation & Movement"],["tab-gird","Girder Run"],["tab-warn","Warnings & Assumptions"]];
+const TABS=[["tab-in","Geometry & Schematic"],["tab-des","Design Checks"],["tab-rot","Rotation & Movement"],["tab-gird","Girder Run"],["tab-warn","Warnings & Assumptions"],["tab-rpt","Report"]];   // tab-rpt: EDRP Report tab (shown by edrShow, never stored in S.ui.tab)
@@ -786,0 +793 @@ function renderAll(){
+  h+=`<div class="tabpane" id="tab-rpt"></div>`;   /* EDRP */
@@ -791,0 +799 @@ function renderAll(){
+  edrShow();   /* EDRP: the Report tab, when it is the one shown */
@@ -951 +959 @@ function renderGird(R){
-  const run=gs.map((gd,i)=>{ const r=computeEDM(Object.assign({__tag:gd.tag||("G"+(i+1))},S.loads,gd)); return {tag:gd.tag||("G"+(i+1)),gov:Math.max(...r.dash.map(d=>d.dc||0)),fail:r.nFail}; });
+  const run=edmGirdRun();
@@ -958,0 +967,4 @@ function renderGird(R){
+/* EDRP: the girder run (one computeEDM per girder), moved out of renderGird unchanged so the Report tab shows the same values */
+function edmGirdRun(){ const gs=S.girders||[];
+  const run=gs.map((gd,i)=>{ const r=computeEDM(Object.assign({__tag:gd.tag||("G"+(i+1))},S.loads,gd)); return {tag:gd.tag||("G"+(i+1)),gov:Math.max(...r.dash.map(d=>d.dc||0)),fail:r.nFail}; });
+  return run; }
@@ -1033,2 +1045,2 @@ document.addEventListener("click",ev=>{ const head=ev.target.closest(".p-head");
-  const tab=ev.target.closest(".tab"); if(tab){ S.ui.tab=tab.dataset.tab; renderAll(); scheduleSave(); return; }
-  const di=ev.target.closest(".dash-item"); if(di&&di.dataset.goto){ if(di.dataset.chk){ edmGoto(di.dataset.goto,di.dataset.chk); return; } S.ui.tab=di.dataset.goto; renderAll(); } });
+  const tab=ev.target.closest(".tab"); if(tab){ if(tab.dataset.tab==="tab-rpt"){ EDR.on=true; renderAll(); return; } EDR.on=false; S.ui.tab=tab.dataset.tab; renderAll(); scheduleSave(); return; }
+  const di=ev.target.closest(".dash-item"); if(di&&di.dataset.goto){ if(di.dataset.chk){ edmGoto(di.dataset.goto,di.dataset.chk); return; } EDR.on=false; S.ui.tab=di.dataset.goto; renderAll(); } });
@@ -1037,2 +1049,4 @@ document.addEventListener("click",ev=>{ const head=ev.target.closest(".p-head");
-document.getElementById("btnPrint").addEventListener("click",()=>{ buildReport(); edmApplyPageCSS(true); window.print(); });
-window.addEventListener("beforeprint",()=>{ buildReport(); edmApplyPageCSS(true); });
+document.getElementById("btnPrint").addEventListener("click",()=>{ if(EDR.on&&EDR.api){ EDR.api.print(); return; }   /* EDRP: on the Report tab the button prints that report */
+  buildReport(); edmApplyPageCSS(true); window.print(); });
+window.addEventListener("beforeprint",()=>{ if(typeof edrWillPrint==="function"&&edrWillPrint())return;   /* EDRP: the Report tab prints itself (shared/report.js) */
+  buildReport(); edmApplyPageCSS(true); });
@@ -1166,0 +1181,252 @@ function buildReport(){ const R=LAST; if(!R)return; const P=S.proj;
+</script>
+<script>
+/* ================= Report tab (EDRP, 2026-11-01) =================
+   The calculation report in the shared viewer (shared/report.js: navigation tree, numbered sections §n.m, collapse /
+   expand, search, Print with a title block, running header and page numbers). Worked steps are shared/steps.js steps
+   (equation -> substituted values -> result), grouped by topic with SharedSteps.group. Every value shown is a value the
+   tool has already computed (LAST = computeEDM(), its dashboard D/C values, thermalMovement() and the girder run of the
+   Girder Run tab); only the substitution strings are formatted here. Nothing is saved: the Report tab is not stored in
+   S.ui.tab (EDR.on, memory only) and the report is rebuilt from LAST whenever the tab is shown or the inputs change. */
+const EDR={on:false,closed:new Set(),api:null,doc:null};
+const edrN=(x,d)=>SharedSteps.n(+x,d==null?2:d);
+const edrA=x=>edrN(Math.abs(+x),4);
+const EDR_AA="AASHTO LRFD 10th Ed. ", EDR_MD="MassDOT LRFD Bridge Manual ";
+const edrCell=(v,d)=>({t:(typeof v==="number"&&isFinite(v))?edrN(v,d):String(v==null||v===""?"—":v),n:typeof v==="number"});
+/* a steps item whose steps are grouped in topics (one topic per list entry, in order) */
+function edrTopics(scope,list,opt){
+  const L=list.filter(t=>t.w.steps.length), steps=[].concat(...L.map(t=>t.w.steps));
+  const topics=L.map(t=>{ const g=SharedSteps.group(t.w.steps,[{key:"k",title:t.title,ref:t.ref,ids:()=>true}],{strip:false})[0];
+    return {title:t.title,ref:t.ref||"",n:t.w.steps.length,cls:g.cls,chip:g.chip,res:g.res}; });
+  return Object.assign({type:"steps",scope,steps,topics},opt||{});
+}
+function edrModel(){
+  const R=LAST, P=S.proj||{}, g=S.geom, m=S.mat, L=S.loads, tg=S.tog, cf=S.coef, st=R.strain, circ=isCirc(), plain=isPlain();
+  const DS=id=>R.dash.find(x=>x.id===id)||{}, KEY={}, secs=[];
+  const kind=S.padType==="circRein"?"circular steel-reinforced":S.padType==="rectRein"?"rectangular steel-reinforced":"plain";
+  const meth=plain?"A (plain)":S.method;
+  const B=circ?"D":"L";
+  /* a D/C step of dashboard item id (value and pass = the dashboard's) */
+  const dcStep=(w,id,label,eq,sub,ref)=>{ const d=DS(id); KEY[id]="chk/"+w.key+".dc";
+    w.add({id:"dc",label,sym:"D/C",eq,sub,value:d.dc,unit:"",d:3,ok:d.pass!==false,ref}); };
+  let SUB="";   /* the subsection §n.k of the topics that follow (design checks) */
+  const topic=(list,key,title,ref)=>{ const w=SharedSteps.work(key); w.key=key; list.push({title,ref,w,sub:SUB}); return w; };
+  /* ---------- 1. Design summary ---------- */
+  const nChk=R.dash.filter(d=>d.pass!==null).length, gov=Math.max(...R.dash.map(d=>d.dc||0));
+  const sumIdx=secs.length; secs.push(null);   // filled at the end, when the step keys of §4 are known
+  /* ---------- 2. Project and inputs ---------- */
+  {
+    const subs=[];
+    subs.push({title:"Project",items:[{type:"kv",rows:[["Project",P.name||"—"],["Project number",P.num||"—"],["Calculated by",(P.calcBy||"—")+(P.date?", "+P.date:"")],["Checked by",(P.chkBy||"—")+(P.chkDate?", "+P.chkDate:"")],
+      ["Bearing",kind.charAt(0).toUpperCase()+kind.slice(1)+" pad, Method "+meth],["Codes","AASHTO LRFD 10th Ed. (2024) Art. 14.7.5 / 14.7.6; MassDOT LRFD Bridge Manual Part I §3.5.7 (see §7)"],
+      ["Link",document.getElementById("linkStatus")?document.getElementById("linkStatus").textContent:"Standalone"]]},
+      {type:"note",text:"Units: kip, in, ksi, rad unless noted; loads are service loads per bearing. Every value in this report is the value the tool computes on its tabs: Geometry & Schematic [[tab:in:o-geom|open]], Design Checks [[tab:des|open]], Rotation & Movement [[tab:rot:o-rot|open]], Girder Run [[tab:gird|open]], Warnings & Assumptions [[tab:warn|open]]."}]});
+    const gr=circ?[["Diameter D",edrCell(+g.D),"in"]]:[["Length L (longitudinal)",edrCell(+g.L),"in"],["Width W (transverse)",edrCell(+g.W),"in"]];
+    gr.push(["Internal layer thickness h_ri",edrCell(+g.hri,3),"in"]);
+    if(!plain) gr.push(["Number of internal layers n",edrCell(R.n,0),"–"],["Cover layer thickness c",edrCell(+g.cover,3),"in"],["Steel laminate thickness h_s",edrCell(+g.tSteel,4),"in"],["Edge cover of the steel laminates c_e",edrCell(+g.edge,3),"in"]);
+    gr.push(["Shear modulus G",edrCell(+m.G,3),"ksi"]); if(!plain) gr.push(["Laminate yield F_y",edrCell(+m.Fy,1),"ksi"]); gr.push(["Seat concrete f′c",edrCell(+m.fc,1),"ksi"]);
+    subs.push({title:"Pad geometry and materials",items:[{type:"table",head:["Quantity","Value","Unit"],rows:gr}]});
+    subs.push({title:"Loads and movements (service, per bearing)",items:[{type:"table",head:["Quantity","Value","Unit"],rows:[
+      ["Dead-load reaction P_DL",edrCell(+L.Pdl),"kip"],["Live-load reaction P_LL",edrCell(+L.Pll),"kip"],["Minimum permanent load P_min (anchorage)",(+L.Pmin>0)?edrCell(+L.Pmin):"= P_DL","kip"],
+      ["Profile-grade rotation θ_pg",edrCell(+L.thetaProfile,4),"rad"],["Dead-load rotation θ_DL",edrCell(+L.thetaDL,4),"rad"],["Live-load rotation θ_LL",edrCell(+L.thetaLL,4),"rad"],
+      ["Camber rotation θ_c",edrCell(+L.thetaCamber,4),"rad"],["Beam-seat slope",edrCell(+L.seatSlope,4),"rad"],["Transverse rotation θ_t",edrCell(+L.thetaTrans,4),"rad"],["Design shear movement Δ_s",edrCell(+L.deltaS,3),"in"]]}]});
+    subs.push({title:"MassDOT / AASHTO toggles and code coefficients",items:[{type:"table",head:["Setting","Value"],rows:[
+      ["Combined shear-strain limit",tg.exteriorCheck?"5.0 (exterior-beam check)":edrN(+tg.combLimit)],["Construction rotation tolerance",edrN(+tg.rotTol,3)+" rad"],["Thermal movement factor",edrN(+tg.thermalFactor,1)],
+      ["Bearing fixed against shear translation",tg.fixedShear?"yes":"no"],["Exterior-beam check",tg.exteriorCheck?"yes":"no"],["Pad anchored / doweled",tg.anchored?"yes":"no"]]},
+      {type:"table",head:["Coefficient","Value"],rows:[["D_a rectangular / circular",edrN(+cf.Da)+" / "+edrN(+cf.DaCirc)],["D_r rectangular / circular",edrN(+cf.DrRect,3)+" / "+edrN(+cf.DrCirc,3)],
+       ["Method A stress cap, reinforced / plain (ksi)",edrN(+cf.sigCapReinA)+" / "+edrN(+cf.sigCapPlainA)],["Method A G, highest / lowest of the durometer range (ksi)",edrN(+cf.GmaxA,3)+" / "+edrN(+cf.GminA,3)],
+       ["Method A G·S coefficient, plain pad",edrN(+cf.GSplainA)],["Method A rotation coefficient, circular",edrN(+cf.upliftCircA)],["ΔF_TH, Category A (ksi)",edrN(DFTH_A,1)]]},
+      {type:"note",text:"Set on the input tabs (panels I-1 to I-6)."}]});
+    const sv=document.getElementById("padSvg"), svg=sv&&sv.querySelector("svg")?sv.querySelector("svg").outerHTML:"";
+    if(svg) subs.push({title:"Pad schematic",items:[{type:"figure",svg,caption:"Elastomer layers (amber) with steel laminates (grey); dimensions to scale (Geometry & Schematic tab [[tab:in:o-geom|open]])."}]});
+    secs.push({title:"Project and inputs",subs});
+  }
+  /* ---------- 3. Geometry and service stresses ---------- */
+  {
+    const T=[];
+    let w=topic(T,"pl","Plan area and shape factor",EDR_AA+"Art. 14.7.5.1");
+    if(circ){ w.add({id:"A",label:"Plan area",sym:"A",eq:"\\frac{\\pi}{4}D^{2}",sub:"\\frac{\\pi}{4}\\cdot "+edrN(+g.D)+"^{2}",value:R.A,unit:"in^{2}",d:1});
+      w.add({id:"S",label:"Shape factor, circular",sym:"S",eq:"\\frac{D}{4\\,h_{ri}}",sub:"\\frac{"+edrN(+g.D)+"}{4\\cdot "+edrN(+g.hri,3)+"}",value:R.S,unit:"",d:2,ref:EDR_AA+"Art. 14.7.5.1"}); }
+    else { w.add({id:"A",label:"Plan area",sym:"A",eq:"L\\,W",sub:edrN(+g.L)+"\\cdot "+edrN(+g.W),value:R.A,unit:"in^{2}",d:1});
+      w.add({id:"S",label:"Shape factor, rectangular",sym:"S",eq:"\\frac{L\\,W}{2\\,h_{ri}(L + W)}",sub:"\\frac{"+edrN(+g.L)+"\\cdot "+edrN(+g.W)+"}{2\\cdot "+edrN(+g.hri,3)+"("+edrN(+g.L)+" + "+edrN(+g.W)+")}",value:R.S,unit:"",d:2,ref:EDR_AA+"Art. 14.7.5.1"}); }
+    w=topic(T,"ht","Total elastomer thickness",plain?"single layer":EDR_MD+"Fig. 3.5.7-5");
+    if(plain) w.add({id:"hrt",label:"Total elastomer thickness (one layer)",sym:"h_{rt}",eq:"h_{ri}",sub:edrN(+g.hri,3),value:R.hrt,unit:"in",d:3});
+    else w.add({id:"hrt",label:"Total elastomer thickness (for shear)",sym:"h_{rt}",eq:"n\\,h_{ri} + 2c",sub:R.n+"\\cdot "+edrN(+g.hri,3)+" + 2\\cdot "+edrN(+g.cover,3),value:R.hrt,unit:"in",d:3});
+    w=topic(T,"sg","Service compressive stresses","");
+    w.add({id:"DL",label:"Dead-load stress",sym:"\\sigma_{DL}",eq:"\\frac{P_{DL}}{A}",sub:"\\frac{"+edrN(R.Pdl)+"}{"+edrN(R.A,1)+"}",value:R.sigDL,unit:"ksi",d:3});
+    w.add({id:"LL",label:"Live-load stress",sym:"\\sigma_{LL}",eq:"\\frac{P_{LL}}{A}",sub:"\\frac{"+edrN(R.Pll)+"}{"+edrN(R.A,1)+"}",value:R.sigLL,unit:"ksi",d:3});
+    w.add({id:"TL",label:"Total service stress",sym:"\\sigma_{s}",eq:"\\frac{P_{DL} + P_{LL}}{A}",sub:"\\frac{"+edrN(R.Pdl)+" + "+edrN(R.Pll)+"}{"+edrN(R.A,1)+"}",value:R.sigTL,unit:"ksi",d:3});
+    secs.push({title:"Geometry and service stresses",subs:[{title:"Shape factor, thickness and stresses",items:[edrTopics("geo",T,{title:"Worked steps"}),
+      {type:"note",text:"As on the Geometry & Schematic tab, card Plan Geometry & Shape Factor [[tab:in:o-geom|open]]."}]}]});
+  }
+  /* ---------- 4. Rotation and movement ---------- */
+  {
+    const T=[], r=R.rot;
+    let w=topic(T,"th","Design rotation build-up",EDR_MD+"§3.5.7.6");
+    w.add({id:"st",label:"Longitudinal static rotation (profile grade, dead load, camber, seat slope)",sym:"\\theta_{long,st}",eq:"|\\theta_{pg}| + |\\theta_{DL}| + |\\theta_{c}| + |\\theta_{seat}|",sub:edrA(L.thetaProfile)+" + "+edrA(L.thetaDL)+" + "+edrA(L.thetaCamber)+" + "+edrA(L.seatSlope),value:r.thLongStatic,unit:"rad",d:4});
+    w.add({id:"cy",label:"Longitudinal cyclic rotation (live load)",sym:"\\theta_{long,cy}",eq:"|\\theta_{LL}|",sub:edrA(L.thetaLL),value:r.thLongCyclic,unit:"rad",d:4});
+    w.add({id:"tr",label:"Transverse rotation",sym:"\\theta_{t}",eq:"|\\theta_{trans}|",sub:edrA(L.thetaTrans),value:r.thTrans,unit:"rad",d:4});
+    w.add({id:"s",label:"Resultant design rotation (vector sum + construction tolerance)",sym:"\\theta_{s}",eq:"\\sqrt{(\\theta_{long,st} + \\theta_{long,cy})^{2} + \\theta_{t}^{2}} + \\theta_{tol}",sub:"\\sqrt{("+edrN(r.thLongStatic,4)+" + "+edrN(r.thLongCyclic,4)+")^{2} + "+edrN(r.thTrans,4)+"^{2}} + "+edrN(r.tol,3),value:r.thTotal,unit:"rad",d:4,ref:EDR_MD+"§3.5.7.6",
+      note:"the "+edrN(r.tol,3)+"-rad tolerance is added to the resultant, not to each direction"});
+    if(!circ&&!plain) w.add({id:"tW",label:"Transverse rotation used about W",sym:"\\theta_{t,W}",eq:"\\theta_{t} + \\theta_{tol,W}",sub:edrN(r.thTrans,4)+" + "+edrN(r.tolW,3),value:r.thTransW,unit:"rad",d:4,ref:EDR_AA+"Art. 14.4.2.1",
+      note:"θ_tol,W = 0.005 rad with the AASHTO tolerance, 0 with the MassDOT 0.03 rad (applied once, to the resultant)"});
+    const th=S.thermal||{span:75,alpha:6.5e-6,dT:100}, f=isFinite(+tg.thermalFactor)&&+tg.thermalFactor>0?+tg.thermalFactor:1.2;
+    w=topic(T,"tm","One-way thermal movement (reference)",EDR_MD+"§3.5.7.6, Fig. 3.5.7-2");
+    w.add({id:"D",label:"One-way thermal movement, half span (midspan neutral)",sym:"\\Delta",eq:"f\\cdot 0.5\\,\\alpha\\,(12 L_{span})\\,\\Delta T",sub:edrN(f,2)+"\\cdot 0.5\\cdot "+edrN(+th.alpha,7)+"\\cdot (12\\cdot "+edrN(+th.span)+")\\cdot "+edrN(+th.dT,0),value:thermalMovement(+th.span,+th.alpha,+th.dT,f),unit:"in",d:3,
+      note:"reference calculation; the design shear movement Δ_s = "+edrN(+L.deltaS,3)+" in is the input of panel I-4"});
+    secs.push({title:"Rotation and movement",subs:[{title:"Design rotation and thermal movement",items:[edrTopics("rot",T,{title:"Worked steps"}),{type:"note",text:"As on the Rotation & Movement tab [[tab:rot:o-rot|open]]."}]}]});
+  }
+  /* ---------- 5. Design checks ---------- */
+  {
+    const T=[], a=R.anc, ma=R.methodA;
+    const geo="Uses A [[geo/pl.A]], S [[geo/pl.S]], h_rt [[geo/ht.hrt]] and σ_s [[geo/sg.TL]]"+(plain?"":", θ_s [[rot/th.s]]")+(!circ&&!plain?", θ_t,W [[rot/th.tW]]":"")+".";
+    const stabT=(w,id,ref)=>{ const lim=circ&&!plain?(+g.D)/4:Math.min(R.planL,R.planW)/3;
+      w.add({id:"lim",label:"Stability thickness limit",sym:"h_{rt,max}",eq:circ&&!plain?"\\frac{D}{4}":"\\frac{\\min(L,\\,W)}{3}",sub:circ&&!plain?"\\frac{"+edrN(+g.D)+"}{4}":"\\frac{\\min("+edrN(R.planL)+",\\,"+edrN(R.planW)+")}{3}",value:lim,unit:"in",d:3,ref});
+      dcStep(w,id,"Stability thickness","\\frac{h_{rt}}{h_{rt,max}}","\\frac{"+edrN(R.hrt,3)+"}{"+edrN(lim,3)+"}",ref); };
+    const reinf=(w,id,ref)=>{
+      w.add({id:"svc",label:"Laminate thickness, service",sym:"h_{s,svc}",eq:"\\frac{3\\,h_{ri}\\,\\sigma_{s}}{F_{y}}",sub:"\\frac{3\\cdot "+edrN(+g.hri,3)+"\\cdot "+edrN(R.sigTL,3)+"}{"+edrN(+m.Fy)+"}",value:R.reinf.hsService,unit:"in",d:4,ref});
+      w.add({id:"fat",label:"Laminate thickness, fatigue (Category A)",sym:"h_{s,fat}",eq:"\\frac{2.0\\,h_{ri}\\,\\sigma_{L}}{\\Delta F_{TH}}",sub:"\\frac{2.0\\cdot "+edrN(+g.hri,3)+"\\cdot "+edrN(R.sigLL,3)+"}{"+edrN(DFTH_A,1)+"}",value:R.reinf.hsFatigue,unit:"in",d:4,ref:EDR_AA+"Table 6.6.1.2.5-3 (ΔF_TH)"});
+      w.add({id:"req",label:"Required laminate thickness",sym:"h_{s,req}",eq:"\\max(h_{s,svc},\\,h_{s,fat})",sub:"\\max("+edrN(R.reinf.hsService,4)+",\\,"+edrN(R.reinf.hsFatigue,4)+")",value:R.reinf.hsReq,unit:"in",d:4});
+      dcStep(w,id,"Steel laminate thickness","\\frac{h_{s,req}}{h_{s,prov}}","\\frac{"+edrN(R.reinf.hsReq,4)+"}{"+edrN(R.reinf.tProvided,4)+"}",ref); };
+    const cover=(w,id,ref)=>{
+      w.add({id:"max",label:"Largest cover layer",sym:"c_{max}",eq:"\\max(0.7\\,h_{ri},\\,5/16)",sub:"\\max(0.7\\cdot "+edrN(+g.hri,3)+",\\,0.3125)",value:R.coverMax,unit:"in",d:3,ref});
+      dcStep(w,id,"Cover layer","\\frac{c}{c_{max}}","\\frac{"+edrN(+g.cover,3)+"}{"+edrN(R.coverMax,3)+"}",ref); };
+    const edge=(w,id,ref)=>{ KEY[id]="chk/"+w.key+".ce";
+      w.add({id:"ce",label:"Edge cover of the steel laminates (plan cover, input I-2), at least 0.25 in",sym:"c_{e}",eq:"",sub:"",value:R.edge.ce,unit:"in",d:3,ok:R.edge.pass,ref,note:"minimum 0.25 in"}); };
+    const anc=(w,id)=>{
+      w.add({id:"H",label:"Shear force on the pad",sym:"H",eq:"\\frac{G\\,A\\,\\Delta_{s}}{h_{rt}}",sub:"\\frac{"+edrN(a.G,3)+"\\cdot "+edrN(R.A,1)+"\\cdot "+edrN(+L.deltaS,3)+"}{"+edrN(R.hrt,3)+"}",value:a.H,unit:"kip",d:2,ref:EDR_AA+"Art. 14.8.3.1",
+        note:a.mB?"G = specified shear modulus (Method B), Art. 14.7.5.2":"G = highest value of the durometer range (least favourable for the shear force), Art. 14.7.6.2"});
+      w.add({id:"Pf",label:"Friction resistance, coefficient 0.2"+(a.PminFromDL?" (P_min taken as P_DL)":""),sym:"0.2\\,P_{min}",eq:"\\frac{P_{min}}{5}",sub:"\\frac{"+edrN(a.Pmin,1)+"}{5}",value:a.Pmin/5,unit:"kip",d:2,ref:EDR_AA+"Art. C14.8.3.1"});
+      if(a.anchored){ KEY[id]="chk/"+w.key+".info"; w.add({id:"info",label:"Pad anchored / doweled (panel I-5): design the anchorage for H; H / (P_min/5) = "+edrN(a.dc)+" for reference",sym:"",eq:"",sub:"",value:"anchorage designed for H",unit:"",ref:EDR_AA+"Art. "+a.ref}); }
+      else dcStep(w,id,"Slip: H ≤ P_min/5","\\frac{H}{P_{min}/5}","\\frac{"+edrN(a.H,2)+"}{"+edrN(a.Pmin/5,2)+"}",EDR_AA+"Art. "+a.ref); };
+    const hbu=()=>{ const w=topic(T,"hbu","Horizontal force for substructure design (report only)",EDR_AA+"Art. 14.6.3.1");
+      w.add({id:"H",label:"Horizontal force per bearing (input G, Δ_u = Δ_s)",sym:"H_{bu}",eq:"\\frac{G\\,A\\,\\Delta_{u}}{h_{rt}}",sub:"\\frac{"+edrN(+m.G,3)+"\\cdot "+edrN(R.A,1)+"\\cdot "+edrN(+L.deltaS,3)+"}{"+edrN(R.hrt,3)+"}",value:R.Hbu,unit:"kip",d:2,ref:EDR_AA+"Art. 14.6.3.1"}); };
+    let w, intro;
+    if(plain){
+      intro="Plain pad, Method A [14.7.6.3].";
+      SUB="Compressive stress and shear deformation"; w=topic(T,"sig","Compressive stress",EDR_AA+"Art. 14.7.6.3.2");
+      w.add({id:"GS",label:"Stress limit from G·S (G = lowest of the durometer range)",sym:"\\sigma_{GS}",eq:"c\\,G\\,S",sub:edrN(+cf.GSplainA)+"\\cdot "+edrN(ma.GminA,3)+"\\cdot "+edrN(R.S),value:ma.sigGS,unit:"ksi",d:3,ref:EDR_AA+"Eq. 14.7.6.3.2-1"});
+      w.add({id:"cap",label:"Stress cap, plain pad",sym:"\\sigma_{cap}",eq:"",sub:"",value:+cf.sigCapPlainA,unit:"ksi",d:2});
+      dcStep(w,"sigP","Compressive stress","\\frac{\\sigma_{s}}{\\min(\\sigma_{GS},\\,\\sigma_{cap})}","\\frac{"+edrN(R.sigTL,3)+"}{\\min("+edrN(ma.sigGS,3)+",\\,"+edrN(+cf.sigCapPlainA)+")}",EDR_AA+"Art. 14.7.6.3.2");
+      w=topic(T,"shear","Shear deformation",EDR_AA+"Art. 14.7.6.3.4");
+      dcStep(w,"shearP","Shear deformation: h_rt ≥ 2Δ_s","\\frac{2\\,\\Delta_{s}}{h_{rt}}","\\frac{2\\cdot "+edrN(+L.deltaS,3)+"}{"+edrN(R.hrt,3)+"}",EDR_AA+"Art. 14.7.6.3.4");
+      SUB="Stability"; w=topic(T,"stabT","Stability thickness",""); stabT(w,"stabP","");
+      SUB="Anchorage"; w=topic(T,"anc","Anchorage: slip check, friction coefficient 0.2",EDR_AA+"Art. 14.8.3.1 / C14.8.3.1"); anc(w,"ancP");
+    } else if(S.method==="B"){
+      intro="Method B, combined shear strain [14.7.5.3].";
+      SUB="Shear strains"; w=topic(T,"gast","Axial shear strain",EDR_AA+"Eq. 14.7.5.3.3-3");
+      w.add({id:"st",label:"Axial shear strain, static (D_a = "+edrN(st.Da)+(circ?", circular":", rectangular")+")",sym:"\\gamma_{a,st}",eq:"\\frac{D_{a}\\,\\sigma_{DL}}{G\\,S}",sub:"\\frac{"+edrN(st.Da)+"\\cdot "+edrN(R.sigDL,3)+"}{"+edrN(+m.G,3)+"\\cdot "+edrN(R.S)+"}",value:st.ga_st,unit:"",d:3,ref:EDR_AA+"Eq. 14.7.5.3.3-3"});
+      w.add({id:"cy",label:"Axial shear strain, cyclic",sym:"\\gamma_{a,cy}",eq:"\\frac{D_{a}\\,\\sigma_{LL}}{G\\,S}",sub:"\\frac{"+edrN(st.Da)+"\\cdot "+edrN(R.sigLL,3)+"}{"+edrN(+m.G,3)+"\\cdot "+edrN(R.S)+"}",value:st.ga_cy,unit:"",d:3});
+      dcStep(w,"gast","Static axial strain: γ_a,st ≤ 3.0","\\frac{\\gamma_{a,st}}{3.0}","\\frac{"+edrN(st.ga_st,3)+"}{3.0}",EDR_AA+"Art. 14.7.5.3.3");
+      w=topic(T,"rot","Rotational shear strain",EDR_AA+"Eq. 14.7.5.3.3-6");
+      w.add({id:"th",label:circ?"Static rotation (resultant of longitudinal and transverse + tolerance)":"Static longitudinal rotation (+ tolerance)",sym:"\\theta_{st}",eq:circ?"\\sqrt{\\theta_{long,st}^{2} + \\theta_{t}^{2}} + \\theta_{tol}":"\\theta_{long,st} + \\theta_{tol}",
+        sub:circ?"\\sqrt{"+edrN(R.rot.thLongStatic,4)+"^{2} + "+edrN(R.rot.thTrans,4)+"^{2}} + "+edrN(R.rot.tol,3):edrN(R.rot.thLongStatic,4)+" + "+edrN(R.rot.tol,3),value:st.thSt,unit:"rad",d:4});
+      w.add({id:"st",label:"Rotational shear strain, static",sym:"\\gamma_{r,st}",eq:"D_{r}\\left(\\frac{"+B+"}{h_{ri}}\\right)^{2}\\frac{\\theta_{st}}{n}",sub:edrN(R.DrUsed,3)+"\\left(\\frac{"+edrN(R.Bdim)+"}{"+edrN(+g.hri,3)+"}\\right)^{2}\\frac{"+edrN(st.thSt,4)+"}{"+R.n+"}",value:st.gr_st,unit:"",d:3,ref:EDR_AA+"Eq. 14.7.5.3.3-6"});
+      w.add({id:"cy",label:"Rotational shear strain, cyclic",sym:"\\gamma_{r,cy}",eq:"D_{r}\\left(\\frac{"+B+"}{h_{ri}}\\right)^{2}\\frac{\\theta_{cy}}{n}",sub:edrN(R.DrUsed,3)+"\\left(\\frac{"+edrN(R.Bdim)+"}{"+edrN(+g.hri,3)+"}\\right)^{2}\\frac{"+edrN(st.thCy,4)+"}{"+R.n+"}",value:st.gr_cy,unit:"",d:3});
+      if(!circ) w.add({id:"W",label:"Rotational shear strain, transverse rotation about W",sym:"\\gamma_{r,st,W}",eq:"D_{r}\\left(\\frac{W}{h_{ri}}\\right)^{2}\\frac{\\theta_{t,W}}{n}",sub:edrN(R.DrUsed,3)+"\\left(\\frac{"+edrN(R.planW)+"}{"+edrN(+g.hri,3)+"}\\right)^{2}\\frac{"+edrN(R.rot.thTransW,4)+"}{"+R.n+"}",value:st.grW_st,unit:"",d:3});
+      w=topic(T,"gs","Shear strain from movement",EDR_AA+"Art. 14.7.5.3.2");
+      w.add({id:"st",label:"Shear strain from the design shear movement",sym:"\\gamma_{s}",eq:"\\frac{\\Delta_{s}}{h_{rt}}",sub:"\\frac{"+edrN(+L.deltaS,3)+"}{"+edrN(R.hrt,3)+"}",value:st.gs_st,unit:"",d:3});
+      dcStep(w,"shearB","Shear deformation: γ_s ≤ 0.50","\\frac{\\Delta_{s}}{0.5\\,h_{rt}}","\\frac{"+edrN(+L.deltaS,3)+"}{0.5\\cdot "+edrN(R.hrt,3)+"}",EDR_AA+"Art. 14.7.5.3.2");
+      w=topic(T,"comb","Combined static + cyclic shear strain",EDR_AA+"Eq. 14.7.5.3.3-1 / "+EDR_MD+"§3.5.7.6");
+      w.add({id:"L",label:circ?"Combined shear strain":"Combined shear strain, longitudinal",sym:"\\gamma_{comb}",eq:"(\\gamma_{a,st} + \\gamma_{r,st} + \\gamma_{s,st}) + 1.75(\\gamma_{a,cy} + \\gamma_{r,cy} + \\gamma_{s,cy})",
+        sub:"("+edrN(st.ga_st,3)+" + "+edrN(st.gr_st,3)+" + "+edrN(st.gs_st,3)+") + 1.75("+edrN(st.ga_cy,3)+" + "+edrN(st.gr_cy,3)+" + "+edrN(st.gs_cy,3)+")",value:st.combinedL,unit:"",d:3,ref:EDR_AA+"Eq. 14.7.5.3.3-1"});
+      if(!circ){ w.add({id:"W",label:"Combined shear strain, transverse",sym:"\\gamma_{comb,W}",eq:"(\\gamma_{a,st} + \\gamma_{r,st,W} + \\gamma_{s,st}) + 1.75(\\gamma_{a,cy} + 0 + \\gamma_{s,cy})",
+        sub:"("+edrN(st.ga_st,3)+" + "+edrN(st.grW_st,3)+" + "+edrN(st.gs_st,3)+") + 1.75("+edrN(st.ga_cy,3)+" + 0 + "+edrN(st.gs_cy,3)+")",value:st.combinedW,unit:"",d:3});
+        w.add({id:"g",label:"Governing combined shear strain",sym:"\\gamma_{comb}",eq:"\\max(\\gamma_{comb,L},\\,\\gamma_{comb,W})",sub:"\\max("+edrN(st.combinedL,3)+",\\,"+edrN(st.combinedW,3)+")",value:st.combined,unit:"",d:3}); }
+      dcStep(w,"comb","Combined shear strain (limit "+edrN(st.limit)+(tg.exteriorCheck?", exterior check":", MassDOT first interior 4.75 / AASHTO 5.0")+")","\\frac{\\gamma_{comb}}{"+edrN(st.limit)+"}","\\frac{"+edrN(st.combined,3)+"}{"+edrN(st.limit)+"}",EDR_AA+"Art. 14.7.5.3.3");
+      SUB="Stability"; w=topic(T,"stab","Stability",EDR_AA+"Art. 14.7.5.3.4");
+      const sb=R.stab;
+      w.add({id:"A",label:"Stability coefficient A"+(circ?" (square with W = L = 0.8D)":""),sym:"A",eq:"\\frac{1.92\\,h_{rt}/L}{\\sqrt{1 + 2L/W}}",sub:"\\frac{1.92\\cdot "+edrN(R.hrt,3)+"/"+edrN(sb.Lp)+"}{\\sqrt{1 + 2\\cdot "+edrN(sb.Lp)+"/"+edrN(sb.Wp)+"}}",value:sb.Ac,unit:"",d:4,ref:EDR_AA+"Art. 14.7.5.3.4"});
+      w.add({id:"B",label:"Stability coefficient B",sym:"B",eq:"\\frac{2.67}{(S + 2)(1 + L/(4W))}",sub:"\\frac{2.67}{("+edrN(R.S)+" + 2)(1 + "+edrN(sb.Lp)+"/(4\\cdot "+edrN(sb.Wp)+"))}",value:sb.Bc,unit:"",d:4});
+      if(sb.stable||sb.denom<=0){ KEY.stab="chk/stab.ok";
+        w.add({id:"ok",label:sb.stable?"2A ≤ B: stable, no stress limit":"Fixed against shear translation, A ≤ B: stable, no stress limit",sym:sb.stable?"2A":"A",eq:"",sub:"",value:sb.stable?edrN(2*sb.Ac,4)+" ≤ "+edrN(sb.Bc,4):edrN(sb.Ac,4)+" ≤ "+edrN(sb.Bc,4),unit:"",ok:DS("stab").pass!==false,ref:EDR_AA+"Art. 14.7.5.3.4"}); }
+      else { const dn=tg.fixedShear?"A \\minus B":"2A \\minus B";
+        w.add({id:"lim",label:"Stress limit for stability",sym:"\\sigma_{lim}",eq:"\\frac{G\\,S}{"+dn+"}",sub:"\\frac{"+edrN(+m.G,3)+"\\cdot "+edrN(R.S)+"}{"+edrN(sb.denom,4)+"}",value:sb.sigLim,unit:"ksi",d:3});
+        dcStep(w,"stab","Stability","\\frac{\\sigma_{s}}{\\sigma_{lim}}","\\frac{"+edrN(R.sigTL,3)+"}{"+edrN(sb.sigLim,3)+"}",EDR_AA+"Art. 14.7.5.3.4"); }
+      SUB="Steel laminates and covers"; w=topic(T,"reinf","Steel reinforcement thickness",EDR_AA+"Art. 14.7.5.3.5"); reinf(w,"reinf",EDR_AA+"Art. 14.7.5.3.5");
+      w=topic(T,"cover","Cover layer",EDR_AA+"Art. 14.7.5.1"); cover(w,"cover",EDR_AA+"Art. 14.7.5.1");
+      w=topic(T,"edge","Edge cover of the steel laminates",EDR_AA+"Art. 14.7.5.1"); edge(w,"edge",EDR_AA+"Art. 14.7.5.1");
+      SUB="Anchorage, restraint and horizontal force"; w=topic(T,"anc","Anchorage: slip check, friction coefficient 0.2",EDR_AA+"Art. 14.8.3.1 / C14.8.3.1"); anc(w,"anc");
+      if(R.res){ const r=R.res; w=topic(T,"res","Restraint of a bearing without bonded external plates",EDR_AA+"Eq. 14.7.5.4-1");
+        w.add({id:"sig",label:"Stress, static + 1.75 × cyclic",sym:"\\sigma_{s}",eq:"\\sigma_{DL} + 1.75\\,\\sigma_{LL}",sub:edrN(R.sigDL,4)+" + 1.75\\cdot "+edrN(R.sigLL,4),value:r.sigS,unit:"ksi",d:4});
+        w.add({id:"eps",label:"Axial strain (B_a = 1.6)",sym:"\\epsilon_{a}",eq:"\\frac{\\sigma_{s}}{3\\,B_{a}\\,G\\,S_{i}^{2}}",sub:"\\frac{"+edrN(r.sigS,4)+"}{3\\cdot "+edrN(r.Ba,1)+"\\cdot "+edrN(+m.G,3)+"\\cdot "+edrN(R.S,3)+"^{2}}",value:r.epsA,unit:"",d:5,ref:EDR_AA+"Eqs. 14.7.5.3.3-15 to -17"});
+        w.add({id:"thL",label:"Rotation, static + 1.75 × cyclic",sym:"\\theta_{s,L}",eq:"\\theta_{st} + 1.75\\,\\theta_{cy}",sub:edrN(st.thSt,4)+" + 1.75\\cdot "+edrN(st.thCy,4),value:r.thSL,unit:"rad",d:4});
+        if(!circ) w.add({id:"th",label:"Governing rotation (larger of θ_s,L and θ_t,W)",sym:"\\theta_{s}",eq:"\\max(\\theta_{s,L},\\,\\theta_{t,W})",sub:"\\max("+edrN(r.thSL,4)+",\\,"+edrN(r.thSW,4)+")",value:r.thS,unit:"rad",d:4});
+        w.add({id:"lhs",label:"Rotation per internal layer",sym:"\\frac{\\theta_{s}}{n}",eq:"",sub:"\\frac{"+edrN(r.thS,4)+"}{"+R.n+"}",value:r.lhs,unit:"",d:5});
+        w.add({id:"rhs",label:"Restraint threshold",sym:"\\frac{3\\,\\epsilon_{a}}{S_{i}}",eq:"",sub:"\\frac{3\\cdot "+edrN(r.epsA,5)+"}{"+edrN(R.S,3)+"}",value:r.rhs,unit:"",d:5});
+        if(r.anchored){ KEY.res="chk/res.info"; w.add({id:"info",label:"Pad anchored / doweled (panel I-5): restraint provided; ratio "+edrN(r.dc)+" for reference",sym:"",eq:"",sub:"",value:"restraint provided",unit:"",ref:EDR_AA+"Art. 14.7.5.4"}); }
+        else dcStep(w,"res","Restraint: a restraint system is required when θ_s/n ≥ 3ε_a/S_i","\\frac{\\theta_{s}/n}{3\\,\\epsilon_{a}/S_{i}}","\\frac{"+edrN(r.lhs,5)+"}{"+edrN(r.rhs,5)+"}",EDR_AA+"Art. 14.7.5.4"); }
+      hbu();
+    } else {
+      intro="Method A, stress and rotation [14.7.6].";
+      SUB="Compressive stress and shear deformation"; w=topic(T,"sig","Compressive stress",EDR_AA+"Art. 14.7.6.3.2");
+      w.add({id:"GS",label:"Stress limit from G·S (G = lowest of the durometer range)",sym:"\\sigma_{GS}",eq:"1.25\\,G\\,S",sub:"1.25\\cdot "+edrN(ma.GminA,3)+"\\cdot "+edrN(R.S),value:ma.sigGS,unit:"ksi",d:3,ref:EDR_AA+"Art. 14.7.6.3.2"});
+      w.add({id:"cap",label:"Stress cap, steel-reinforced",sym:"\\sigma_{cap}",eq:"",sub:"",value:ma.sigCap,unit:"ksi",d:2});
+      dcStep(w,"sigA","Compressive stress","\\frac{\\sigma_{s}}{\\min(\\sigma_{GS},\\,\\sigma_{cap})}","\\frac{"+edrN(R.sigTL,3)+"}{\\min("+edrN(ma.sigGS,3)+",\\,"+edrN(ma.sigCap)+")}",EDR_AA+"Art. 14.7.6.3.2");
+      w=topic(T,"shear","Shear deformation",EDR_AA+"Art. 14.7.6.3.4");
+      dcStep(w,"shearA","Shear deformation: h_rt ≥ 2Δ_s","\\frac{2\\,\\Delta_{s}}{h_{rt}}","\\frac{2\\cdot "+edrN(+L.deltaS,3)+"}{"+edrN(R.hrt,3)+"}",EDR_AA+"Art. 14.7.6.3.4");
+      SUB="Compression and rotation (uplift)"; w=topic(T,"uplift","Combined compression and rotation (uplift)",EDR_AA+"Art. 14.7.6.3.5");
+      w.add({id:"L",label:"Least stress to avoid uplift (G = "+edrN(ma.GmA,3)+" ksi, highest of the durometer range)",sym:"\\sigma_{up}",eq:edrN(ma.DrA,3)+"\\,G\\,S\\left(\\frac{"+B+"}{h_{ri}}\\right)^{2}\\frac{\\theta_{s}}{n}",sub:edrN(ma.DrA,3)+"\\cdot "+edrN(ma.GmA,3)+"\\cdot "+edrN(R.S)+"\\left(\\frac{"+edrN(R.Bdim)+"}{"+edrN(+g.hri,3)+"}\\right)^{2}\\frac{"+edrN(R.rot.thTotal,4)+"}{"+R.n+"}",value:ma.upliftA,unit:"ksi",d:3,ref:EDR_AA+"Art. 14.7.6.3.5"});
+      dcStep(w,"rotA","Compression–rotation (uplift)","\\frac{\\sigma_{up}}{\\sigma_{s}}","\\frac{"+edrN(ma.upliftA,3)+"}{"+edrN(R.sigTL,3)+"}",EDR_AA+"Art. 14.7.6.3.5");
+      if(!circ){ w=topic(T,"upliftW","Combined compression and rotation, transverse (uplift)",EDR_AA+"Art. 14.7.6.3.5");
+        w.add({id:"W",label:"Least stress to avoid uplift, transverse rotation about W",sym:"\\sigma_{up,W}",eq:edrN(ma.DrA,3)+"\\,G\\,S\\left(\\frac{W}{h_{ri}}\\right)^{2}\\frac{\\theta_{t,W}}{n}",sub:edrN(ma.DrA,3)+"\\cdot "+edrN(ma.GmA,3)+"\\cdot "+edrN(R.S)+"\\left(\\frac{"+edrN(R.planW)+"}{"+edrN(+g.hri,3)+"}\\right)^{2}\\frac{"+edrN(R.rot.thTransW,4)+"}{"+R.n+"}",value:ma.upliftAW,unit:"ksi",d:3});
+        dcStep(w,"rotAW","Compression–rotation, transverse (uplift)","\\frac{\\sigma_{up,W}}{\\sigma_{s}}","\\frac{"+edrN(ma.upliftAW,3)+"}{"+edrN(R.sigTL,3)+"}",EDR_AA+"Art. 14.7.6.3.5"); }
+      SUB="Stability"; w=topic(T,"stabT","Stability thickness",EDR_AA+"Art. 14.7.6.3.6"); stabT(w,"stabA",EDR_AA+"Art. 14.7.6.3.6");
+      SUB="Steel laminates and covers"; w=topic(T,"reinf","Steel reinforcement thickness",EDR_AA+"Art. 14.7.6.3.7"); reinf(w,"reinfA",EDR_AA+"Art. 14.7.6.3.7");
+      w=topic(T,"cover","Cover layer",EDR_AA+"Art. 14.7.6.1"); cover(w,"coverA",EDR_AA+"Art. 14.7.6.1");
+      w=topic(T,"edge","Edge cover of the steel laminates",EDR_AA+"Art. 14.7.6.1"); edge(w,"edgeA",EDR_AA+"Art. 14.7.6.1");
+      SUB="Anchorage and horizontal force"; w=topic(T,"anc","Anchorage: slip check, friction coefficient 0.2",EDR_AA+"Art. 14.8.3.1 / C14.8.3.1"); anc(w,"ancA");
+      hbu();
+    }
+    const subs=[]; T.forEach(t=>{ let q=subs[subs.length-1]; if(!q||q.title!==t.sub){ q={title:t.sub,T:[]}; subs.push(q); } q.T.push(t); });
+    secs.push({title:"Design checks",note:intro+" "+geo+" Each check ends with its demand / capacity ratio as on the Design Checks tab [[tab:des|open]].",
+      subs:subs.map(q=>({title:q.title,items:[edrTopics("chk",q.T,{title:"Worked steps"})]}))});
+  }
+  /* ---------- 6. Girder run (only when a girder set is loaded, as on the tab) ---------- */
+  if(S.girders&&S.girders.length){
+    const run=edmGirdRun(), govAll=Math.max(...run.map(r=>r.gov));
+    secs.push({title:"Girder run",subs:[{title:"One pad checked against every girder",items:[{type:"table",head:["Girder","Governing D/C","Result"],rows:run.map(r=>({cells:[r.tag,edrCell(r.gov),r.fail?r.fail+" FAIL":"PASS"],cls:r.gov===govAll?"gov":""}))},
+      {type:"note",text:"Governing across all girders: D/C = "+edrN(govAll)+" (Girder Run tab [[tab:gird|open]]). Each girder is run through the same design engine with its own loads."}]}]});
+  }
+  /* ---------- 7. Warnings and assumptions ---------- */
+  secs.push({title:"Warnings and assumptions",subs:[{title:"Validation warnings and applicability",items:(R.warn&&R.warn.length?R.warn.map(x=>({type:"note",warn:true,text:String(x.msg).replace(/<sub>(.*?)<\/sub>/g,"_$1").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"')})):[{type:"note",text:"No warnings: inputs within the range of applicability."}])},
+    {title:"Engineering assumptions",items:[{type:"note",text:S.assumptions||"—"}]}]});
+  /* ---------- 8. References ---------- */
+  secs.push({title:"References",subs:[{title:"Codes and references cited",items:[{type:"table",head:["Reference","Provisions used"],rows:EDM_REFS.map(([a2,b2])=>[a2||"",b2])}]}]});
+  /* ---------- 1. Design summary (now that every check's step key is known) ---------- */
+  secs[sumIdx]={title:"Design summary",subs:[{title:"Summary of checks",items:[
+    {type:"note",text:kind.charAt(0).toUpperCase()+kind.slice(1)+" pad, Method "+meth+". "+(R.nInErr?R.nInErr+" input error(s): results not valid (see §6). ":"")+(R.nFail===0?"All "+nChk+" checks PASS.":R.nFail+" of "+nChk+" checks FAIL.")+" Governing D/C = "+edrN(gov)+"."},
+    {type:"table",head:["Check","D/C","Result","Worked in"],rows:R.dash.map(d=>({cells:[d.name,d.dc!=null?{t:edrN(d.dc),n:true,cls:d.pass===false?"ng":d.dc>=0.9?"hi":"ok"}:"—",d.pass===null?"INFO":d.pass?"PASS":"FAIL",KEY[d.id]?{t:"",key:KEY[d.id]}:"—"],cls:d.pass===false?"gov":""}))},
+    {type:"note",text:"The same checks as the dashboard and the Design Checks tab [[tab:des|open]]."}]}]};
+  const wi=secs.findIndex(s=>s&&s.title==="Warnings and assumptions")+1; secs[sumIdx].subs[0].items[0].text=secs[sumIdx].subs[0].items[0].text.replace("(see §6)","(see §"+wi+")");
+  return {title:"Elastomeric Bearing Design — Calculation Report",subtitle:P.name||"Untitled",code:"AASHTO LRFD 10th Ed. (2024) Art. 14.7 · MassDOT LRFD Bridge Manual Part I §3.5.7",
+    info:[["Project",P.name],["Project No.",P.num],["Calculated by",P.calcBy],["Date",P.date],["Checked by",P.chkBy],["Checked date",P.chkDate]],
+    head:{left:"Project No. "+(P.num||"—")+" — "+String(P.name||"—").slice(0,40),right:"Computed: "+(P.calcBy||"—")+" "+(P.date||"")+" · Checked: "+(P.chkBy||"—")+" "+(P.chkDate||""),foot:(P.name||"Untitled")+" (Elastomeric Bearing Design Module)"},
+    sections:secs};
+}
+function edrRender(){
+  const T=document.getElementById("tab-rpt"); if(!T)return;
+  if(!window.SharedReport||!window.SharedSteps){ T.innerHTML='<div class="warn-item err">The Report tab needs the shared folder (shared/steps.js, shared/report.js) next to this file.</div>'; EDR.api=null; EDR.doc=null; return; }
+  if(!LAST){ T.innerHTML=""; EDR.api=null; EDR.doc=null; return; }
+  let M; try{ M=edrModel(); }catch(e){ T.innerHTML='<div class="warn-item err">Report error: '+esc(e&&e.message)+'</div>'; EDR.api=null; EDR.doc=null; return; }
+  EDR.api=SharedReport.mount(T,M,{closed:EDR.closed,onGoto:edrGoto}); EDR.doc=EDR.api.doc;
+}
+/* [[tab:name|text]] links of the report: "des", "in:o-geom" (tab-<name>, then the card or check block) */
+function edrGoto(name){ const [t,c]=String(name).split(":"); EDR.on=false; edmGoto("tab-"+t,c||null); if(!c) window.scrollTo(0,(document.getElementById("tabbar").getBoundingClientRect().top+window.scrollY-10)); }
+/* the Report tab is shown on top of the saved tab (S.ui.tab is not changed, so nothing new is saved) */
+function edrShow(){
+  if(!EDR.on)return;
+  document.querySelectorAll("#tabbar .tab").forEach(t=>t.classList.toggle("active",t.dataset.tab==="tab-rpt"));
+  document.querySelectorAll("#tabs .tabpane").forEach(p=>p.classList.toggle("active",p.id==="tab-rpt"));
+  edrRender();
+}
+/* Ctrl+P while the Report tab is shown prints the report alone (shared/report.js print layout and running header) */
+function edrPrinting(){ return document.body.classList.contains("rp-printing"); }
+function edrWillPrint(){ return edrPrinting()||!!(EDR.on&&EDR.doc); }
+window.addEventListener("beforeprint",()=>{
+  if(!EDR.on||!EDR.doc||edrPrinting())return;
+  let box=document.getElementById("rp-print"); if(!box){ box=document.createElement("div"); box.id="rp-print"; document.body.appendChild(box); }
+  box.innerHTML='<div class="rp"><article class="rp-doc">'+SharedReport.html(EDR.doc,{lazy:false})+'</article></div>';
+  document.body.classList.add("rp-printing");
+});
+</script>
+<script>
```

## 2026-11-02 — PR: claude/edm-report-consolidate, PR #676: https://github.com/mlococo88/All-Structural/pull/676 (EDRX: the "Print / PDF Report" calculation sheet (D11, #report) retired after porting what the Report tab lacked; Print prints the Report from every tab; display only, no result change)

### EDRX-1. Content of the D11 print report ported into the Report tab   [display] [no result change]
- **Engineer request (2026-11-02):** retire the old print reports where the Report tab is complete, the same method as lldf #623 and Light Pole #625. Compare every number and section of the old report against the Report on the tool's test cases, and port what is missing (the tool's own values, no recomputation). Then remove the old report and print the Report from every tab.
- **Compared:** the D11 report (`buildReport()` → `#report`, print media) on origin/main against the Report tab (`edrModel()`, Print report → `#rp-print`) on the branch. Three cases: circular steel-reinforced (the default example), rectangular steel-reinforced with the pad anchored / doweled, and a plain pad.
  - A number counts as present when the Report shows the same value, either with the same digits or with more digits that round to it.
  - Before the port, every computed number was already in the Report. The gaps were notes, two input-echo groups (plain pad) and one citation.
- **Ported (the old report's own text, as notes on the matching steps of `edrModel()`):**
  - Rotational shear strain, step `θ_st`: the circular / rectangular rotation note ("Circular: rotation about any axis gives the same strain." / "Rectangular: longitudinal rotation about L … applied once, to the longitudinal rotation [§3.5.7.6].").
  - Restraint (Eq. 14.7.5.4-1), step `θ_s/n`: "n = number of internal layers (not increased for the cover layers); θ_st includes the construction tolerance …; a bearing with bonded external plates is secured per 14.8.3.1: tick "anchored / doweled" in I-5."
  - Anchorage, step `0.2 P_min`: "friction coefficient 0.2 between elastomer and clean concrete or steel (C14.8.3.1); Δ_s taken as the factored shear deformation; P_min = minimum vertical force due to permanent loads", plus "(taken as P_DL; enter P_min in I-4 if lower)" when P_min is blank.
  - Horizontal force H_bu: "Use the upper-bound G of the durometer range for the substructure force if G is specified by hardness."
  - One-way thermal movement: "Use this as Δ_s, adding creep / shrinkage".
  - Plain pad, inputs table (§1): the old input echo listed n, the cover, the steel laminate, the edge cover and F_y for every pad type. They are now listed for a plain pad too, marked "(input; not used for a plain pad)".
  - Plain pad, Compressive stress topic reference: "AASHTO LRFD 10th Ed. Art. 14.7.6.3.2" → "AASHTO LRFD 10th Ed. Art. 14.7.6.3.2 / MassDOT LRFD Bridge Manual §3.5.7.9". This is the citation the Design Checks tab and the old report give; only the citation text changed, not a value.
  - Report cover code line: "(written to the AASHTO LRFD 9th Ed.)" added after "MassDOT LRFD Bridge Manual Part I §3.5.7", as the old cover had it.
- **Not ported (the same information is already in the Report):**
  - the old report's section numbers, contents, time stamp and "Equations are shown symbolically …" line;
  - input-echo labels the Report words differently ("Design method B" = Summary "Method B");
  - "Da = 1.0 for circular and 1.4 for rectangular" (the Report's coefficient table and the D_a step);
  - "θ_long includes profile grade, DL, camber, 1% seat slope and LL" (the Report's θ_long,st step lists them);
  - the circular-as-square note (the Report's stability step label "square with W = L = 0.8D" and value).
  - Figures: the pad schematic is in both.
- **After the port:** in all three cases, no number of the old report is missing from the Report, apart from its section numbers and time stamp.

### EDRX-2. Old print report removed; Print prints the Report from every tab   [display]
- **Removed:**
  - `<div id="report"></div>`;
  - the CSS from `/* print report */` / `#report{display:none;}` through `#report .tblock{font-size:10pt;}` (the old `@media print` page layout and every `#report …` D11 rule), replaced by a one-line EDRX comment;
  - `#report a.wkA{…} #report .wkLink{…}`;
  - JS `inputEcho()`, `edmPageCSS()`, `edmApplyPageCSS(on)`, `buildReport()`;
  - the old `beforeprint` handler (it built `#report`) and the `afterprint` handler (it cleared the @page style).
- **Kept:**
  - `EDM_REFS` (the Report's references).
  - `EDM_RPT`, `edmResLine` and `edmRefTxt`: the tab renderers still test `EDM_RPT`, which now always stays false, so the tabs render exactly as before.
  - The two `closest("#report")` guards in click handlers: harmless, the element is gone.
- **Changed:**
  - `#btnPrint` handler. Before: `if(EDR.on&&EDR.api){ EDR.api.print(); return; } buildReport(); edmApplyPageCSS(true); window.print();`. After: `edrPrintAny()`.
  - New `edrPrintAny()`, before the Report's `beforeprint` handler. From another tab it sets `EDR_BACK`, then `EDR.on=true; renderAll()`. Then `EDR.api.print()` (shared/report.js), or `window.print()` with no results.
  - The Report's `beforeprint` handler (Ctrl+P / the browser's Print). Before, it returned unless the Report tab was shown. After: `if(edrPrinting())return; if(!EDR.on&&LAST){ EDR_BACK=true; EDR.on=true; renderAll(); } if(!EDR.on||!EDR.doc)return;`, then fills `#rp-print` as before.
  - New `afterprint` handler: `if(EDR_BACK){ EDR_BACK=false; EDR.on=false; renderAll(); }`. The tab of before comes back.
  - The Report tab is never saved (`EDR.on` only; `S.ui.tab` is unchanged), so there is no remembered tab to redirect.
- **Governing provision:** no formula, factor, unit or computed value changed (CLAUDE.md §4). The one citation addition (plain pad, MassDOT §3.5.7.9) repeats the tab's own citation.
- **How verified:**
  - `node tests/check-syntax.mjs elastomeric_design_module.html`: pass.
  - Results and storage, origin/main vs branch, three cases: `S` and `LAST` (computeEDM) identical. localStorage identical (one key). Page text identical apart from the autosave time. Console errors identical (blocked CDN fonts in the test kit).
  - Print routing, headless, from each of the six tabs (Geometry & Schematic, Design Checks, Rotation & Movement, Girder Run, Warnings & Assumptions, Report):
    - via `beforeprint` and via the "Print / PDF Report" button, `body.rp-printing` is set and `#rp-print` holds the Report (13,472 characters);
    - after `afterprint`, the tab of before is shown again;
    - 0 console errors beyond the blocked CDN.
    - This tool has no Ctrl+P key handler: the browser's own Ctrl+P raises `beforeprint`, the path tested.
- **Other copies:** none. The abutment app opens this page by link; it calls none of the removed functions (checked with grep).

## 2026-11-02 — PR: [#678](https://github.com/mlococo88/All-Structural/pull/678) — PLIB: Rename / Duplicate in the Projects dialog, and Undo / Redo   [display and storage only]
- **Before:** Save Project (prompt), Projects… (the tool's own dialog: name, date, Load, Delete; `edm_v1_projects`, `{ name: { state, ts } }`),
  Export / Import JSON, Reset. No rename, no duplicate, no undo.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `scheduleSave()`, anchor `function scheduleSave(){`: first statement `if(window.EDPL) EDPL.soon();   /* PLIB: one undo step per change (debounced) */`.
  - `renderProjList()`: each row gains `Rename` and `Duplicate` buttons (`data-a="ren"` / `"dup"`, between Load and Delete); the click
    handler calls the new `edmPlibAct(a, n)` (anchor `/* PLIB (2026-11-02): Rename / Duplicate in the Projects dialog`), which uses
    `SharedProjects.mapStore(localStorage, PROJKEY)`: the stored item moves / is copied unchanged, a name in use asks before replacing, a
    refused write shows its message, and the list is redrawn. The dialog itself is unchanged otherwise.
  - after `document.addEventListener("DOMContentLoaded",init);`: a second listener (anchor `/* PLIB (2026-11-02): Undo / Redo`): history over
    `S` without `S.ui`; `set` = the Import path (`S=Object.assign(defaultState(), step); migrate(); buildInputs(); recalc();`) with the
    current `S.ui`; buttons ↶ Undo and ↷ Redo before Export JSON.
- **Saved data:** keys `edm_v1_projects`, `edm_v1_autosave` and their formats unchanged; no new key. The Abutment hand-off is unchanged.
- **How verified:** `node tests/smoke/project-library.mjs --tool edm`: ALL PASS (`LAST`, every computed result, identical to origin/main on
  load, after an input change, reopened on main's storage and loaded from the dialog; Undo / Redo / Ctrl+Z / Ctrl+Y exact; rename /
  duplicate / delete byte-identical; quota message; no new console errors). `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** the service loads, rotations and movements are entered directly (or filled by the Abutment hand-off and still
  editable). Nothing added.

## 2026-11-05 — PR: claude/ghsync-edm (PR #817: https://github.com/mlococo88/All-Structural/pull/817) (GHS2: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** extend GitHub sync (`shared/github-sync.js`; setup `docs/github-sync-setup.md`; shared hooks for own dialogs in PR #815) to the tools with their own project dialogs.
- **Where:**
  - After `<script src="shared/projects-ui.js"></script>`: new `<script src="shared/github-sync.js"></script>` (anchor `GHS2 (2026-11-05): copy of the saved projects`).
  - `btnManageProj` click: after `showModal()`, new `if(EDM_GH) EDM_GH.shown(EDM_GH_UI).catch(()=>{});`.
  - `renderProjList()`: `<span class="pname">${esc(n)}</span>` → `<span class="pname">${esc(n)}${EDM_GH?" "+EDM_GH.statusCell(n):""}</span>`; at its end, new `if(EDM_GH){ EDM_GH.bind(el); EDM_GH.decorate(edmGhHost(),EDM_GH_UI,{rows:false}); }` (sync bar, first-sync offer, "On GitHub only" rows in a new `div#projGh[data-sp=gh-host]` above the list).
  - Delete in the dialog: after `renderProjList();`, new `if(EDM_GH) EDM_GH.deleted(n);` (asks "Also delete … from GitHub?"). `edmPlibAct` Rename: new `if(r.ok&&a==="ren"&&EDM_GH) EDM_GH.renamed(n,r.name);`.
  - New after `edmPlibAct`: `const EDM_GH = SharedGitHubSync.attach({ store: SharedProjects.mapStore(localStorage, PROJKEY), … cloud: { tool: "elastomeric-bearing", … } })`, `edmGhHost()`, `EDM_GH_UI` (anchor `GHS2 (2026-11-05): GitHub sync of the saved projects`).
- **File on GitHub:** `projects/elastomeric-bearing/<name>.json` = `toFile: i => i.state`, indent 2: the same text as Export JSON (`JSON.stringify(S,null,2)`, no time stamp). **Download (fromFile):** refused unless it has `proj` and `geom` and no `_schema` / `schema` / `app` tag; then read as Import JSON reads it (`Object.assign(defaultState(), file)`), stored as `{ state, ts: Date.now() }`. **Open** from GitHub: the dialog's Load statements (`S = state; migrate(); buildInputs(); recalc();`).
- **Saved data:** `edm_v1_projects` and `edm_v1_autosave` unchanged. New keys only while sync is set up: `bridgeSuite.v1.githubSync`, `bridgeSuite.v1.githubSync.tool.elastomeric-bearing`. With sync off nothing is written and no request is made.
- **How verified:** `node tests/check-syntax.mjs elastomeric_design_module.html`: pass. `node tests/smoke/project-library.mjs --tool edm` (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs --tool edm`: ALL PASS (Save → file; update with sha; "synced" in the row; GitHub-only copy opened → results identical to the saved project; settings button; first-sync offer; Delete asks; sync off: no request, no key; no console errors). origin/main vs branch (sync off): Export JSON text and file name identical; `edm_v1_projects` and `edm_v1_autosave` identical (save times normalised); 0 requests.
- **Formulas, factors, units, code references:** none.
- **Other copies:** none.

## 2026-11-05 — PR: claude/header-edm (PR #829: https://github.com/mlococo88/All-Structural/pull/829) (EDHD: compact toolbar; project-file, Reset, Self-Test and Send Pad buttons moved to the Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page (the title block is already in the Project tab here; the toolbar had 10 buttons); the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, listener and saved field is the same):
  - `.toolbar`: before Save Project, Projects…, Undo / Redo (PLIB, inserted before Export JSON), Export JSON, Import JSON (`#importFile`), Reset, Self-Test, ↩ Send Pad to Abutment, spacer, `#linkStatus`, `#saveStatus`, Print / PDF Report. After: `<a id="hdrProj">` "Project: <name> · <no.>", Projects…, Undo / Redo, spacer, `#linkStatus`, `#saveStatus`, Print / PDF Report.
  - New `<div id="edmPrjHold" hidden>` after the toolbar holding `<div class="panel" id="edmPrjPane" data-cid="edm-prj">` "Project file, checks and hand-off": Project file (`#btnSaveProj`, `#btnExport`, `#btnImport`, `#importFile`, `#btnReset`); Self-test (`#btnSelfTest`); Pad to the Abutment app (`#btnSendBack`); one-line hints. The button rows carry class `toolbar` (inline padding/border/background reset) so the buttons keep their toolbar style.
  - `buildInputs()` (anchor `/* EDHD: keep it out of the rebuild */`): parks `#edmPrjPane` in `#edmPrjHold` before `innerHTML=h`; `edmHdrProj()` after `edmInputTabs()`. `edmInputTabs()` (anchor `/* EDHD: after the title block */`): inserts it after the `in-proj` card; `EDM_IN_SEC` gets `"edm-prj":"project"`.
  - PLIB block: `const ref=document.getElementById("btnExport")` (insert before) → `document.getElementById("btnManageProj")` (`ref.after(bu,br)`).
  - New `edmHdrProj()` (anchor `function edmHdrProj(){`): `S.proj.name · S.proj.num` or "(untitled: enter it in the Project tab)"; called after every `buildInputs()` and on `input` in `proj.name` / `proj.num`. `#hdrProj` click: `edmSetInTab("project",true)`, scroll up to the input tabs if below them, focus Project name.
  - CSS (anchor `/* EDHD (2026-11-05)`): `#hdrProj`, `#edmPrjPane` rules.
- **Decisions (pending engineer review):** the project line shows Project name · Project no.; Save Project, Export / Import JSON and Reset go with the project file; Self-Test and Send Pad to Abutment get their own groups in the same card; Projects…, Undo / Redo and Print stay in the toolbar. The tool still opens on the Project tab when nothing is remembered (unchanged: it is the first tab).
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Bridge", "P-1234", "MJL", "2026-11-05", "ABC", "2026-11-06"):
  - `LAST`, every localStorage key (autosave `ts` normalised) and the Report tab text: identical; every typed value in the Report.
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the shared fields; reload of the autosave identical;
  - header shows "Project: Route 6 Bridge · P-1234"; the link opens the Project tab with Project name focused (1920 and 390 px);
  - pad type changed (input panel rebuilt): the card stays after the title block, one `#btnSaveProj` on the page; Export JSON downloads once;
  - `project-library --tool edm`, `github-sync-tools --tool edm` (the Projects dialog's GitHub sync), `check-syntax`: pass; no sideways scroll on any input tab at 390 / 768 px; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-06 — PR: claude/edm-stds (PR #858: https://github.com/mlococo88/All-Structural/pull/858) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" first in the Project input tab, Save as, Ctrl+S; the own "Saved Projects" dialog retired   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 / 2026-11-06 (standard save roll-out: the tool moves from its own Projects dialog, sync added in #817, to the standard dialog and bar). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Toolbar:** before: `Project: <name · no.>` link · Projects… · ↶ Undo · ↷ Redo · (spacer) · link status · autosave status · Print / PDF Report. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · ↶ Undo · ↷ Redo · **Save (Ctrl+S)** · **Saved projects…** · (spacer) · link status · autosave status · Print / PDF Report. `#btnManageProj` removed; Undo / Redo now go after `#hdrProj` (kept, `hidden`; updater `edmHdrProj` unchanged). CSS added after `@media(max-width:900px){#hdrProj{…}}`.
- **Project input tab:** new first panel **"Save and open"** (`#edmSavePane`, `data-cid="edm-save"`, parked in `#edmPrjHold` and placed first by `edmInputTabs`, mapped in `EDM_IN_SEC`); its body `#edmSaveCard` holds the standard card: status line; Save · Save as… · Saved projects… · New; "File on this computer": Export JSON · Import JSON (same buttons and handlers); third row Reset (same button and confirm). The "Project file" group of `#edmPrjPane` (Save Project · Export JSON · Import JSON · Reset) is gone (its buttons moved as above); that panel is now "Checks and hand-off" (Self-test, Pad to the Abutment app; unchanged), still after the title block.
- **Code:**
  - Save Project listener (anchor was `document.getElementById("btnSaveProj").addEventListener("click",()=>{ const n=prompt("Project name:"`) → `function edmSaveNamed(n)` (same body without the prompt: `all[n] = { state: clone(S), ts: Date.now() }`, status "saved …"; returns true / false). Projects… listener removed. `#dlgProj`, `renderProjList`, `edmPlibAct` kept, unused.
  - GHS2 `const EDM_GH=(()=>{ … })();` → `const EDM_GH=null;` (the sync moved, unchanged, into the projectBar's `cloud`: folder `elastomeric-bearing`, toFile `i=>i.state`, fromFile = the same check and `Object.assign(defaultState(), file)`, stored through the store's pack as `{ state, ts }`; one engine).
  - New `edmStdsInit(bu)` (anchor `function edmStdsInit(bu){`, called at the end of the PLIB DOMContentLoaded handler): `projectBar({ store: mapStore(localStorage, 'edm_v1_projects', { pack, unpack: i => i.state, time: i => i.ts, sort: 'saved' }), omit: ['ui'], save: edmSaveNamed, open: the old Load (S = state, migrate, buildInputs, recalc), newProject: the Reset path without its confirm, exportFile (Save as → File: the Export JSON text and file name), importFile: #importFile, fileButtons, extras: [Reset], header: the toolbar, chipBefore: Undo, headerBefore: .spacer, card: #edmSaveCard, cloud })`. Import clears the open name (`EDPB.setCurrent(null)`).
- **Behaviour changes (asked for):** Save saves to the open project with no prompt (the old Save Project always asked for a name and overwrote silently); a new duplicate name at Save as is blocked ("Replace it"); Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S; dialog row Export.
- **Saved data (§5):** `edm_v1_projects` ({ name: { state, ts } }), `edm_v1_autosave`, Export JSON format and file name, GitHub folder, file text and bookkeeping key unchanged.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch (same input change `geom.hri` + 0.05, then each side's own Save of "Cmp A"): `LAST` identical after the change and after Save; `edm_v1_autosave`, `edm_v1_projects` identical (time stamps aside); Export JSON text identical (1,673 chars); Report tab text identical (21,306 chars); output panel text identical; no console errors beyond main. Probe: save → saved; change → unsaved; Ctrl+S without a dialog; tabs / panel toggles leave "saved"; Open asks on unsaved changes; reload finds the project by content; New → not saved. `project-library --tool edm` and `github-sync-tools --tool edm` (now the standard dialog), sync off (no request, no sync key), `home-projects`, `home-sync`, `standard-save`, `github-sync`, engine `project-registry github-sync projects`, `check-syntax`: pass. 390 px: page 390 / 390, dialog 372 / 372; screenshots looked at.
- **Decision (pending engineer review):** New (the card) is Reset without its own confirm (asks only on unsaved changes); Reset stays in the third row, unchanged.

## 2026-11-06 — PR: claude/reset-to-new-edm (PR #868: https://github.com/mlococo88/All-Structural/pull/868) (RSTN) — "Save and open" card: Reset removed (New does the same; display only, no result change)
- **Engineer:** remove Reset where New does the same (approved 2026-11-06).
- **Comparison (main):** Reset (`#btnReset` handler): `confirm("Reset all inputs to defaults?")`, then `S=defaultState(); migrate(); buildInputs(); recalc();`. New = projectBar `newProject:()=>{ S=defaultState(); migrate(); buildInputs(); recalc(); }` in `edmStdsInit` (the same line, no confirm of its own: projectBar asks only on unsaved changes), then no saved project is open. Same inputs, results and autosave. Only differences: Reset always asked and left the open project's name in the chip (a following Save would have written the defaults over that saved project).
- **Where:**
  - Card `#edmSaveCard`: `<button id="btnReset" title="Reset all inputs to defaults">Reset</button>` removed (the `</div></div></div>` after it now follows `#importFile`).
  - Handler `document.getElementById("btnReset").addEventListener("click",()=>{ if(!confirm("Reset all inputs to defaults?"))return; S=defaultState(); migrate(); buildInputs(); recalc(); });` → the comment `/* RSTN (2026-11-06): the card's Reset button and its handler removed: … */`.
  - `edmStdsInit`: `fileButtons:[$("btnExport"),$("btnImport")], extras:[$("btnReset")],` → `fileButtons:[$("btnExport"),$("btnImport")],`. STDS and PLIB comments note the removal ("Reset (New since RSTN, 2026-11-06)").
- **Saved data (§5):** no key or format changed.
- **Formulas, factors, units, code references:** none.
- **Check case:** example bearing with the project name and the first geometry value changed, then main Reset / main New / branch New: `S` and every localStorage key identical in all three (state hash c0910aa4f315, storage e11477f53c40); page text after New main vs branch differs only by the "Reset" button (and the autosave clock); 0 console errors.
- **How verified:** `node tests/check-syntax.mjs elastomeric_design_module.html`: pass. `node tests/smoke/project-library.mjs --tool edm`: ALL PASS. Main-vs-branch Reset/New script (above). Screenshot of the card (1400 px) looked at. No test clicked Reset.
- **Other copies:** none.
## 2026-11-06 — PR: claude/hdrs-edm (PR #895: https://github.com/mlococo88/All-Structural/pull/895) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header:tb, chipBefore:bu, headerBefore:tb.querySelector(".spacer"), card:$("edmSaveCard"),` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById("hdrProj"); if(a) a.click(); }, chipHint:"the Project tab (Save and open)",`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · ↶ Undo · ↷ Redo · Save · Saved projects… · Standalone · autosaved time · Print / PDF Report; chip click = Saved projects… dialog. **After:** chip · ↶ Undo · ↷ Redo · Standalone · autosaved time · Print / PDF Report; chip click = the Project input tab (the "Save and open" card on screen), through the click handler of the hidden header link `#hdrProj` (reused). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (1), page text (9158 chars), Export JSON (1672 chars identical) and the printed report text (print media, 16826 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "elastomeric_design_module.html"`; `node tests/smoke/project-library.mjs --tool edm`; `node tests/smoke/github-sync-tools.mjs --tool edm`; `node tests/smoke/home-projects.mjs --tool edm`: pass.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/edm-h1-g-range (PR #1077: https://github.com/mlococo88/All-Structural/pull/1077) (H1, review 2026-11-07) — Method B design G = least favourable of the specified G ±15 %   [calc change] [MORE conservative]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.7.5.2 (G within the M 251 acceptance of ±15 %; design takes the least favourable value of the range); MassDOT LRFD Bridge Manual Part I §3.5.7.4 (specified 0.160 ksi, design range 0.136 to 0.184 ksi); Art. 14.6.3.1 (H_bu); Art. 14.7.5.4 / Eq. 14.7.5.3.3-15 (restraint); C14.8.3.1 (slip). Closes O12(b) ("Method B uses the specified G").

### H1. G_min / G_max in Method B
- **Problem:** Method B used the specified G = 0.160 ksi in every check. The least favourable end of the ±15 % range is required (14.7.5.2), and MassDOT §3.5.7.4 states the range 0.136 / 0.184 ksi. Unconservative for the strains and stability (a lower G gives larger strains and a lower buckling stress) and for the shear force, slip and restraint (a higher G gives a larger H and a smaller εa).
- **Where (anchor texts):**
  - `defaultState().coef`: new `GvarB:0.15` (migrate() gives older saves 0.15: their Method B results change on open, as intended).
  - `VALID["coef.GvarB"]` (hard 0–0.5, typical 0.15; checked for Method B only); I-6 input "Method-B G tolerance ±"; I-3 G tooltip.
  - `computeEDM`, after `const Pdl=+L.Pdl,Pll=+L.Pll,G=+m.G;`:
    `const mB=(S.method==="B"&&!isPlain()), Gv=mB?Math.max(0,+cf.GvarB||0):0, Gmin=G*(1-Gv), Gmax=G*(1+Gv); R.Grange={G,Gv,Gmin,Gmax,mB};`
  - `const ga_st=Da*sigDL/(G*Sf), ga_cy=Da*sigLL/(G*Sf);` → `(Gmin*Sf)` both.
  - `const sigLim=(denom>0)?G*Sf/denom:Infinity;` → `Gmin*Sf/denom`.
  - `R.Hbu=G*A*(+L.deltaS)/hrt;` → `R.Hbu=(mB?Gmax:GmA)*A*(+L.deltaS)/hrt;`
  - `const GAnc=(S.method==="B"&&!isPlain())?G:GmA;` → `const GAnc=mB?Gmax:GmA;`
  - restraint: `epsA=sigS/(3*Ba*G*Sf*Sf)` → `epsA=sigS/(3*Ba*Gmax*Sf*Sf)`; `R.res` carries `G:Gmax`.
  - Worked blocks (Design Checks tab): new "Design shear modulus range" block (`gRangeEq`, card `grange`); the variables table shows G, G_min, G_max; the axial strain, stability (now with substituted values), restraint and H_bu blocks show G_min / G_max; slip note.
  - Report tab (`edrModel`): new topic "Design shear modulus range (Method B)" in §3 (`geo/gr.min`, `geo/gr.max`); γa, σ_lim, εa, H_bu steps use G_min / G_max; tolerance in the coefficient table.
- **Method A and plain pads (same finding, least favourable G):** `R.Hbu` now uses the highest G of the durometer range (`coef.GmaxA`, 0.200), as the slip check already did; before it used the input G. Default pad under Method A: H_bu 3.22 → 4.02 kip. No pass/fail check uses H_bu.
- **Hand-off (PAD message to the abutment, HANDOFF.md §4.13):** `G` is now the G of the shear force (`R.anc.G`: Method B G_max; Method A / plain GmaxA) — before `+S.mat.G`. New additive fields `Gspec`, `Gmin`, `Gmax`, `H`, `Hbu`. The abutment reads only `G` (unchanged receiver): its pad shear force F = G·A·Δ/h_rt now uses G_max.
  - Round trip: the abutment sends its G back in INIT. New `edmIsOwnG(g)`: a G equal (±0.0005) to the G this module sends for its current inputs is its own value coming back and does not replace the specified G (`applyHandoff`: `if(p.bearing.G)S.mat.G=+p.bearing.G;` → `if(p.bearing.G&&!edmIsOwnG(+p.bearing.G))S.mat.G=+p.bearing.G;`). Without it a 0.184 would become the new specified G. This also keeps 0.160 when a MassDOT abutment (owner default 0.184 = G_max) opens the module.
- **Check case (default project: circular D = 16, h_ri 0.5, n 6, S 8.00, σDL 0.3979, σLL 0.2735 ksi, G 0.160 → G_min 0.136, G_max 0.184):**
  - γa,st = 1.0·0.3979/(0.136·8) = 0.3657 (was 0.3108); γa,cy = 0.2514 (0.2137). Combined = (0.3657 + 2.560 + 0.100) + 1.75(0.2514 + 0.256) = 3.914 → D/C 3.914/4.75 = **0.824** (was 3.793 → 0.799).
  - Stability: A = 0.3031, B = 0.2136, 2A − B = 0.3926; σ_lim = 0.136·8/0.3926 = 2.771 ksi → 0.6714/2.771 = **0.242** (was 3.260 → 0.206).
  - Slip: H = 0.184·201.06·0.35/3.5 = **3.70 kip** (3.22); /(80/5 = 16) = **0.231** (0.201). H_bu = 3.70 kip (3.22).
  - Restraint: εa = 0.8766/(3·1.6·0.184·64) = 0.01551; 3εa/S = 0.00582; θs/n = 0.047/6 = 0.00783 → **1.347** FAIL (1.171 FAIL).
  - γa,st ≤ 3.0: 0.3657/3 = 0.122 (0.104).
  - Rectangular 20 × 10 (L > W), n 10, P 100 + 50, AASHTO tolerance: stability 0.188 → 0.221 (H2, the next PR, adds the L/W interchange).
- **How verified:** `node tests/check-syntax.mjs elastomeric_design_module.html` pass. Headless main-vs-branch probe (13 scenarios: default, Method A, plain 5×20×1, rect 20×10, rect 14×24 θt, rect 18×24 AASHTO, Method A D20, Method A rect, anchored, h_s 0.06, AASHTO tolerance, input error, girder run): only the values above move (Method B strains, σ_lim, H, H_bu, εa and their D/C; Method A / plain only H_bu and PAD.G); saved state differs only by `coef.GvarB: 0.15`; Report tab and all tabs render; 0 console errors. Abutment → module → abutment round trip in one browser (abutment default G 0.130): main returns 0.130; branch returns 0.1495 (= 1.15·0.130) to the abutment, and re-opening the module keeps the specified 0.130. `tests/smoke/project-library.mjs --tool edm`: every storage / dialog check passes; its 4 "results identical to main" checks differ by the intended values only. `tests/compare.mjs --tool page`: text and the autosave differ by the new block and `GvarB`.
- **Decisions (pending engineer review):**
  - Method A / plain H_bu and PAD.G use the highest G of the durometer range (GmaxA), as the slip check (least favourable for a force).
  - The abutment's G in INIT is still taken as the specified G unless it equals the module's own sent G (echo); an abutment G that is neither (e.g. 0.184 with a specified G other than 0.160) becomes the specified G as before.
- **Other copies:** none. `abutment_calculator.html` unchanged (it reads `G` only).

## 2026-11-07 — PR: claude/edm-h2-stab-lw (PR #1079: https://github.com/mlococo88/All-Structural/pull/1079) (H2, review 2026-11-07) — Method B stability also with L and W interchanged   [calc change] [MORE conservative]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.7.5.3.4 (Eqs. 14.7.5.3.4-1 to -5): for a rectangular bearing with L greater than W, stability is investigated with L and W interchanged in Eqs. 14.7.5.3.4-2 and -3.

- **Problem:** the check used L (longitudinal) and W (transverse) as entered only. For L > W the interchanged orientation gives a much larger A and a much lower stress limit. Unconservative (review: 4.6 × the D/C).
- **Where:** `computeEDM`, anchor `// stability (14.7.5.3.4)`.
  - Before:
    ```js
    let Lp=planL,Wp=planW; if(isCirc()){const aeq=0.8*(+g.D);Lp=aeq;Wp=aeq;}
    const Ac=1.92*(hrt/Lp)/Math.sqrt(1+2*Lp/Wp);
    const Bc=2.67/((Sf+2.0)*(1+Lp/(4*Wp)));
    const stable=(2*Ac<=Bc);
    const denom=tg.fixedShear?(Ac-Bc):(2*Ac-Bc);
    const sigLim=(denom>0)?Gmin*Sf/denom:Infinity;   // H1: G_min
    R.stab={Ac,Bc,stable,sigLim,denom,Lp,Wp};
    ```
  - After: `stabOf(Lp,Wp)` returns the same object for one orientation. Circular: `stabOf(0.8D,0.8D)` (unchanged). Rectangular: `s1=stabOf(L,W)`, `s2=stabOf(W,L)`; the one with the lower `sigLim` governs (`swapped` = s2 governs; ties keep s1); `R.stab` = the governing one plus `swapped` and `alt` (the other). The dashboard item, D/C and pass/fail read `R.stab` as before.
  - Both orientations are taken for every rectangular pad (for L < W the interchanged case is less critical and does not govern), so the result is never below the provision's.
  - Worked steps: the Design Checks block now shows the symbolic A, B, the other orientation with its values, then the governing one substituted (`stabAltLines`); the Report tab adds A′, B′, σ_lim′ of the other orientation and labels the governing one.
- **Check case:** rectangular L = 20, W = 10 in, h_ri 0.5, n 10, cover 0.25 → h_rt 5.5 in, S = 200/(2·0.5·30) = 6.667; P 100 + 50 → σ_s = 0.750 ksi; G_min = 0.136 ksi (H1); AASHTO tolerance, deck free (2A − B).
  - As entered: A = 1.92(5.5/20)/√(1 + 2·20/10) = 0.2361; B = 2.67/((6.667 + 2)(1 + 20/40)) = 0.2054; σ_lim = 0.136·6.667/0.2669 = 3.397 ksi → D/C 0.221 (the value before this PR).
  - Interchanged: A = 1.92(5.5/10)/√(1 + 2·10/20) = 0.7467; B = 2.67/((8.667)(1 + 10/80)) = 0.2738; 2A − B = 1.2196; σ_lim = 0.9067/1.2196 = 0.743 ksi → **D/C 1.009 FAIL** (governs).
  - Same pad entered as L = 10, W = 20: 1.009 before and after (unchanged).
  - Same pad, deck fixed (A − B): 0.025 → 0.391.
  - Circular pads (default project): unchanged (0.242).
- **How verified:** `node tests/check-syntax.mjs elastomeric_design_module.html` pass; headless main-vs-branch probe, 15 scenarios: only the rectangular L > W stability values move (rect 20×10: stab 0.221 → 1.009, nFail 0 → 1, PAD pass/govDC; rect 20×10 fixed: 0.025 → 0.391); every other value identical; Report tab renders; 0 console errors. Screenshot of the worked block checked.
- **Saved data:** none changed.
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/edm-h3-stab-total (PR #1081: https://github.com/mlococo88/All-Structural/pull/1081) (H3, review 2026-11-07) — Method A stability uses the total pad thickness   [calc change] [MORE conservative]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.7.6.3.6: the total thickness of the pad shall not exceed the least of L/3, W/3 or D/4. FHWA LRFD Steel Bridge Design Example, Design Step 6 (Method A): total height = covers + internal layers + steel laminates.

- **Problem:** the check compared h_rt (elastomer only) with the limit; the steel laminates were left out. Unconservative.
- **Where:**
  - `computeEDM`, after `R.edge=…`: new `R.stabT={hTot,lim,dc}` with `hTot = isPlain() ? hrt : hrt + (n+1)·tSteel`, `lim = circular ? D/4 : min(L,W)/3`.
  - Dashboard: `add("stabA","Stability thickness [14.7.6.3.6]",hrt/(isCirc()?(+g.D)/4:Math.min(planL,planW)/3),isCirc()?"hrt ≤ D/4":"hrt ≤ L/3, W/3");` → `add("stabA","Stability thickness [14.7.6.3.6]",R.stabT.dc,isCirc()?"h_total ≤ D/4":"h_total ≤ L/3, W/3");`
  - Method A and plain panels: the check line uses `R.stabT.dc` and the worked block `stabTEq` is now shown on the Design Checks tab (before: only in the retired print report, so §6 "show the work" was open for this check). `stabTEq` shows h_total = h_rt + (n + 1)h_s substituted.
  - Report tab `stabT`: new step h_total; D/C = h_total/h_max.
  - Plain pads: value unchanged (t = h_rt), the dashboard item `stabP` untouched.
- **Check case (default pad under Method A: D 16, h_ri 0.5, n 6, covers 0.25, h_s 0.1196):** h_total = 3.500 + 7 × 0.1196 = 4.337 in; D/4 = 4.000 in → D/C **1.084 FAIL** (was 3.500/4.000 = 0.875 PASS).
  - Method A D 20, h_ri 0.375, n 4: (2.000 + 5 × 0.1196)/5.000 = 0.520 (was 0.400).
  - Method A rect 14 × 24 (default layers): 4.337/(14/3) = 0.929 (was 0.750).
- **How verified:** `node tests/check-syntax.mjs elastomeric_design_module.html` pass; headless main-vs-branch probe (15 scenarios): only Method A stabA moves (default 0.875 → 1.084 FAIL, nFail 1 → 2); Method B and plain identical; 0 console errors.
- **Decision (pending engineer review):** "total thickness" read as covers + internal layers + all n + 1 steel laminates (the plain text and the FHWA example both include the steel). An internal load plate and the cover above it (MassDOT §3.5.7.6: not part of the bearing) are not modelled. Before, the check used h_rt.
- **Saved data:** none changed. **Other copies:** none.

## 2026-11-07 — PR: claude/edm-m1-m4-m5 (PR #1085: https://github.com/mlococo88/All-Structural/pull/1085) (M1, M4, M5, review 2026-11-07) — Method A applicability S²/n, no-liftoff check informational; MassDOT resultant rotation for rectangular pads; minimum laminate a pass/fail check   [calc change]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.7.6.1 and C14.7.6.1 (Method A for steel-reinforced bearings with S_i²/n < 22; commentary 20 for n ≥ 3, 16 circular or nearly square), C14.7.6.3.5a (no-liftoff provisions removed from Method A), Art. 14.7.5.3.5 (h_s ≥ 0.0747 in); MassDOT Bridge Manual Part I §3.5.7.3 (2009 interims removed the Method A lift-off check), §3.5.7.5 (11 ga = 0.1196 in), §3.5.7.6 (design rotation = vector sum, 0.03 rad applied to the resultant).

### M5. Minimum steel laminate thickness   [MORE conservative]
- **Before:** `if(+g.tSteel<0.1196 && !isPlain()) warn("Steel laminate < 0.1196 in (11 ga) — below the MassDOT minimum [§3.5.7.5].","err");` — a warning only: the dashboard and the PAD hand-off stayed PASS.
- **After:** new toggle `tog.hsMin` (I-5 select, 0.1196 MassDOT default | 0.0747 AASHTO; older saves get 0.1196 via migrate). `R.reinf` gains `hsMin, hsGov, dc, minPass, minRatio`; new dashboard items `hsmin` (Method B) / `hsminA` (Method A): pass/fail, no D/C (counts in nFail, so the PAD `pass` follows). Worked lines in `reinfLines` (h_s,min and h_s,prov ≥ h_s,min) and `hsMinLine`; Report tab step `prov`. The warning now names the selected minimum.
- **Decision (pending engineer review):** the minimum is a pass/fail item without a D/C (as the edge cover, E10-7): h_s,min/h_s would read 1.00 for every 11 ga pad and become every design's governing D/C. The strength D/C stays h_s,req/h_s. The ratio is shown in the item name when it fails.
- **Check case:** default pad with h_s = 0.06 in: strength 0.0280/0.06 = 0.47 PASS (unchanged); minimum: 0.06 < 0.1196 → **FAIL** (ratio 1.99); with the AASHTO minimum 0.0747 → FAIL (ratio 1.25). Before: all PASS. Default h_s = 0.1196: PASS, nothing else moves.

### M1. Method A applicability and the obsolete no-liftoff check
- **Before:** `add("rotA","Compression–rotation (uplift) [14.7.6.3.5]",upliftA/sigTL,…)` and `rotAW` were pass/fail (default Method A D/C 13.42 FAIL); no S²/n check.
- **After:**
  - New `R.appA={S2n,lim,sq,dc,why}` (Method A steel-reinforced): limit 16 circular or nearly square (max/min ≤ 1.1), 20 for n ≥ 3, else 22; dashboard `appA` "Method A applicability S²/n < lim [14.7.6.1]" (pass when S²/n < lim); worked block `appAEq`; Report topic `appA`.
  - `rotA` / `rotAW` are informational (dc null, pass null), named with σ_up/σ_s for reference; the worked block is kept, titled "pre-2009 no-liftoff, informational", with an INFO line citing C14.7.6.3.5a, C14.7.6.1 and MassDOT §3.5.7.3.
  - New warning when Method A has θt > 0 (14.7.6.1: primary rotation about the axis perpendicular to the beam centreline).
  - Method A steel-laminate and cover-layer blocks are now worked on the tab (they were report-only).
- **Decisions (pending engineer review):** the commentary limits (16 / 20) are used rather than the 22 of the article (more conservative); "nearly square" = L/W within 1.1; the no-liftoff check is kept as information rather than removed (removing it is the 10th Ed. position; keeping a pass/fail would be more conservative than the code).
- **Check cases:**
  - Default pad, Method A: S²/n = 64/6 = 10.67 < 16 → 0.667 PASS; uplift 13.42 FAIL → INFO. nFail 2 → 1 (the H3 stability FAIL remains).
  - D 20, h_ri 0.375, n 4: S = 13.33, S²/n = 44.4 ≥ 16 → **2.78 FAIL** (Method A not applicable); before only the uplift failed (145.6).
  - Rect 14 × 24, n 2: S²/n = 39.1 ≥ 22 → 1.78 FAIL.

### M4. Rectangular pads with the MassDOT 0.03 rad: resultant rotation   [MORE conservative]
- **Before:** `const thSt=isCirc()?Math.hypot(thLongStatic,thTrans)+(+tg.rotTol):thLongStatic+(+tg.rotTol);`
- **After:** `const resL=isCirc()||(!isPlain()&&Math.abs(+tg.rotTol-0.03)<1e-9); R.rot.resL=resL&&!isCirc(); const thSt=resL?Math.hypot(thLongStatic,thTrans)+(+tg.rotTol):thLongStatic+(+tg.rotTol);` The separate transverse check about W is kept. The restraint θs (built on θst) follows. Notes on the tab and in the Report updated.
- **Check case:** rect 14 × 24, h_ri 0.5, n 6, θ_long,st = 0.010, θt = 0.012, MassDOT: θst = √(0.010² + 0.012²) + 0.03 = 0.04562 (was 0.040); γr,st = 0.5(14/0.5)²(0.04562/6) = 2.981 (2.613); combined (G_min, H1) 3.781 → 4.149, D/C 0.796 → **0.873**; restraint 3.04 → 3.40 (FAIL both). (The review's 0.777 → 0.854 used the specified G, before H1.) AASHTO tolerance: unchanged.

### Verification
- `node tests/check-syntax.mjs elastomeric_design_module.html` pass. Headless main-vs-branch probe (18 scenarios): only the items above move; saved state differs only by `tog.hsMin`; Report tab renders; 0 console errors. Screenshot of the Method A panel checked.
- **Saved data:** additive `tog.hsMin` (0.1196 for old saves). **Other copies:** none.

## 2026-11-07 — PR: claude/edm-m3-deflection (PR #1089: https://github.com/mlococo88/All-Structural/pull/1089) (M3, review 2026-11-07) — compressive deflection: Method A check 0.09 h_ri; Method B δ_L, δ_d, δ_lt reported (checked against entered limits)   [new check]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.7.5.3.6 (Eqs. 14.7.5.3.6-1 to -3; C14.7.5.3.6, Eq. C14.7.5.3.6-1), Art. 14.7.6.3.3 / C14.7.6.3.3 (Method A: LL + initial DL deflection of an internal layer or PEP ≤ 0.09 h_ri; PEP ≈ 3 × the steel-reinforced value), Table 14.7.6.2-1 (a_cr 0.25 / 0.35 / 0.45). No owner limit found in MassDOT Part I §3.5.7 or CTDOT BDM §9.2.1.

- **Before:** no compressive deflection anywhere.
- **Where / after:**
  - `defaultState`: `tog.dLLmax:0, tog.dLTmax:0` (Method B limits, in; 0 = report only), `coef.acr:0.35` (60 durometer ≈ 0.160 ksi). Inputs in I-5 / I-6. Older saves get these values through migrate() (no result change for Method B).
  - `computeEDM`, after `R.edge=…`: `R.defl={Gd,f,k,eL,eD,eTL,hEl,dL,dD,acr,dLT,dcA,dLLmax,dLTmax}` with k = 4.8·G·S², G = G_min (Method B, H1) or GminA (Method A / plain), f = 3 for a plain pad (PEP), ε = f·σ/k, h_el = n·h_ri (plain: t), δ_L = ε_L·h_el, δ_d = ε_d·h_el, δ_lt = δ_d + a_cr·δ_d, dcA = ε_(DL+LL)/0.09.
  - Dashboard: `deflA` (Method A) and `deflP` (plain): D/C pass/fail. Method B: `deflL` / `deflLT` when a limit is entered, else the INFO item `deflI` with the three values.
  - Worked block `deflEq(R)` (card `defl`) in all three panels; Report tab topic "Compressive deflection".
- **Check cases:**
  - Default Method B (G_min 0.136, S 8): k = 4.8·0.136·64 = 41.78 ksi; ε_L = 0.2735/41.78 = 0.00655, δ_L = 0.00655·3.0 = **0.0196 in**; ε_d = 0.00952, δ_d = **0.0286 in**; δ_lt = 0.0286·1.35 = **0.0386 in**. INFO (no limit). With limits 0.125 / 0.03 in: 0.157 PASS / 1.286 FAIL.
  - Default Method A (G 0.130): k = 39.94; ε = 0.6714/39.94 = 0.0168 → D/C 0.187 PASS.
  - Plain 5 × 20 × 1, P 15 + 15 (S 2.0, σ 0.300 ksi): ε = 3·0.300/(4.8·0.130·4) = 0.361 → D/C **4.01 FAIL** (the stress check already fails, 1.154).
- **Decisions (pending engineer review):** layer strain by the linear Eq. C14.7.5.3.6-1 (Figure C14.7.6.3.3-1 may give less at low S — it decides the plain-pad result); cover layers not counted in δ; Method B limits default to 0 (report only) because no owner value was found; a_cr default 0.35.
- **How verified:** check-syntax pass; headless main-vs-branch probe (19 scenarios): only the new items are added (Method B default: one INFO item; Method A: deflA; plain: deflP FAIL, nFail +1); every other value identical; 0 console errors; worked block screenshot checked.
- **Saved data:** additive `tog.dLLmax`, `tog.dLTmax`, `coef.acr`. **Other copies:** none.

## 2026-11-07 — PR: claude/edm-m2-hydrostatic (PR #1090: https://github.com/mlococo88/All-Structural/pull/1090) (M2, review 2026-11-07) — bonded external plates toggle and hydrostatic tension check   [new check, off by default]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.7.5.3.3, Eqs. 14.7.5.3.3-11 to -17 and C14.7.5.3.3 (bearings with external steel plates bonded top and bottom: peak hydrostatic stress ≤ 2.25G; satisfied automatically for α > 1/3). Practice: CTDOT BDM §9.2.1 (top vulcanized to a steel plate on steel beams; bottom plate vulcanized and anchored when H exceeds 20 % of P_min).

- **Before:** no hydrostatic check; the "anchored / doweled" toggle only turned the slip and restraint items into INFO.
- **After:**
  - `defaultState().tog.bonded=false` (older saves off through migrate()); I-5 checkbox "External steel plates bonded (vulcanized) to the top and bottom of the pad".
  - `computeEDM`, after `R.res=…`: when Method B (steel-reinforced) and `tog.bonded`: α = εa·n/(Si·θs); Cα = (4/3)[(α² + 1/3)^1.5 − α(1 − α²)]; σhyd = 3·G·Si³·(θs/n)·Cα; limit 2.25G; `R.hyd={al,auto,Ca,sh,lim,G,dc}` (auto = α > 1/3 → D/C 0). εa and θs are those of the restraint test (static + 1.75 × cyclic; rectangular: the larger of the rotations about L and W). G = G_max: the ratio σhyd/(2.25G) depends on G only through α, and a larger G gives a smaller εa, α and a larger Cα.
  - Dashboard item `hyd` (pass/fail D/C); worked block `hydEq` after the restraint block; Report tab topic "Hydrostatic tension".
- **Check cases (bonded ticked):**
  - Default pad: εa = 0.01551 (G_max 0.184), θs = 0.047, n 6, S 8 → α = 0.01551·6/(8·0.047) = 0.2475; Cα = (4/3)[(0.06126 + 0.3333)^1.5 − 0.2475(0.9387)] = (4/3)(0.2479 − 0.2323) = 0.0207; σhyd = 3·0.184·512·(0.047/6)·0.0207 = 0.0459 ksi ≤ 2.25·0.184 = 0.414 → **D/C 0.111 PASS**. (The review's 0.013 used the specified G and α 0.285, before H1.)
  - Light load P 20 + 10 kip, same pad: α = 0.0527, Cα = 0.190, σhyd = 0.420 ksi → **D/C 1.015 FAIL**.
  - Toggle off (default and every older save): no change.
- **Decisions (pending engineer review):** the restraint test (14.7.5.4, for bearings *without* bonded plates) is left as it is when "bonded" is ticked (conservative; the engineer may tick "anchored / doweled" for the 14.8.3.1 anchorage); the construction case of C14.7.5.3.3 (light load, camber rotation, cyclic 0) is not modelled.
- **How verified:** check-syntax pass; headless main-vs-branch probe (22 scenarios): only the 3 bonded scenarios gain the `hyd` item, values as above; everything else identical; 0 console errors.
- **Saved data:** additive `tog.bonded`. **Other copies:** none.

## 2026-11-07 — PR: claude/edm-low-calc (PR #1095: https://github.com/mlococo88/All-Structural/pull/1095) (L2, L3, L4, L8, L11, review 2026-11-07) — LOW items with a result or hand-off effect   [calc change]

Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.4.2.1 (L2), C14.8.3.1 (L3), 14.7.5.3.3 / C14.7.5.3.2 (L4), 14.7.5.2 and Table 14.7.5.2-1, C14.6.3.1 (L11); MassDOT §3.5.7.6 (L2).

### L2. Transverse tolerance for any non-MassDOT value   [MORE conservative for non-standard tolerances]
- Before: `const tolW=(Math.abs(+tg.rotTol-0.005)<1e-9)?0.005:0;` (a tolerance other than exactly 0.005 was dropped from the checks about W).
- After: `const tolW=(Math.abs(+tg.rotTol-0.03)<1e-9)?0:Math.max(0,+tg.rotTol||0);` (only the MassDOT 0.03, applied once to the resultant, is left out about W).
- Check: rect 14 × 24, θt 0.004, tolerance 0.010 (an imported value): θt,W 0.004 → 0.014; γr,st,W = 0.5(24/0.5)²(0.014/6) = 2.688 (0.768); transverse combined 1.479 → 3.399, governing D/C 0.521 → **0.716**. Selections 0.005 and 0.03: unchanged.

### L3. P_min in the Girder Run; DC-only note   [MORE conservative]
- Before: a P_min entered in I-4 was used for every girder of the run.
- After (`edmGirdRun`): `o.Pmin = Pmin·(P_DL,girder / P_DL)` when P_min > 0 and the girder has its own P_DL. The I-4 tooltip says to enter the DC reaction only (no DW) where they differ.
- **Decision (pending engineer review):** P_min still defaults to P_DL when blank (the tool has no DC / DW split); the note asks for DC only. Check: P_min 60 with P_DL 80; girder G1 P_DL 60 → P_min 45, slip D/C 3.70/9.0 = 0.411 (was 3.70/12 = 0.308).

### L4. Cyclic shear deformation input   [new input, default 0 = no change]
- Before: `const gs_st=(+L.deltaS)/hrt, gs_cy=0;`. After: `gs_cy=Math.max(0,+L.deltaScy||0)/hrt;` with the new I-4 input `loads.deltaScy` (0 default; migrate gives older saves 0). Worked lines on the tab and in the Report; warning when γs,cy > 0.10 (C14.7.5.3.2).
- Check: default pad, Δs,cy = 0.20 in: γs,cy = 0.2/3.5 = 0.0571; combined 3.914 + 1.75·0.0571 = 4.014 → D/C 0.824 → **0.845**.

### L8. No PAD hand-off with input errors
- Before: `pass:R.nFail===0`, sent regardless of input errors. After: `sendPadBack` refuses (alert, status "pad not sent (input errors)") while `R.nInErr` > 0, and `pass:R.nFail===0&&!R.nInErr`.

### L11. Low-temperature zone and design option   [new inputs, default = no change]
- New I-5 selects `tog.ltZone` ("" not set | A–E) and `tog.ltOption` (std ×1 | slide ×2 | noslide ×4, 14.7.5.2). `R.lowT={mult,zone,grade}` (minimum grade from Table 14.7.5.2-1: row 1, or row 2 with special force provisions). `R.Hbu` × mult; the H_bu block shows the zone, grade and multiplier.
- PAD: `G` unchanged (the abutment refuses G > 0.30 ksi), new `Gmult`; `Hbu` includes the multiplier. The abutment does not apply `Gmult` (open item, cross-tool): a warning and an alert on send say to multiply its pad forces. The slip check H is not multiplied (decision pending engineer review).
- Check: default pad, zone C, no slider: H_bu = 4 × 3.70 = **14.80 kip**, minimum grade 2. Default (not set, ×1): unchanged.

### Verification
- check-syntax pass; headless main-vs-branch probe (26 scenarios): only the cases above move (rect tolerance 0.010, Δs,cy 0.20, zone C ×4, Girder Run with P_min, input error → no PAD); saved state gains `loads.deltaScy`, `tog.ltZone`, `tog.ltOption`; 0 console errors. Abutment ↔ module round trip unchanged (abutment receives 0.1495 from 0.130).
- **Saved data:** additive fields with the old behaviour as default. HANDOFF.md §4.13 updated (`Gmult`, L8).

## 2026-11-07 — PR: claude/edm-low-notes (PR #1097: https://github.com/mlococo88/All-Structural/pull/1097) (L1, L5, L6, L7, L9, L10, review 2026-11-07) — notes, labels and warnings   [no computed value changes]

- **L1 (tapered plate):** new warning in `computeEDM` when θ_pg + θ_DL + θ_c > 0.010 rad: a tapered (beveled) sole or internal load plate is required [AASHTO LRFD 10th Ed. 14.8.2; MassDOT §3.5.7.6, §3.5.7.8]. Check: θ_pg 0.008 + θ_DL 0.004 = 0.012 → warning; default pad (0) → none.
- **L5 (thermal reference calculation):** the note on the Rotation & Movement tab and in the Report says the half span is for a floating bridge with zero movement at midspan (MassDOT §3.1.8.3), that a layout with a fixed bearing needs the distance from the point of zero movement, and that transverse movement (MassDOT Figs 3.5.7-2 to -4) is not included.
- **L6 (large bearing):** new warning for steel-reinforced pads with total thickness (h_rt + (n + 1)h_s, as H3) over 8 in or plan area over 1000 in²: specify the more rigorous testing [MassDOT §3.5.7.3; C14.7.5.2; AASHTO M 251]. Check: D 40, n 14 → 9.29 in, 1257 in² → warning.
- **L7:** the σ_DL < 0.20 ksi warning now reads "Practice guidance (not an AASHTO or MassDOT limit) …". Before: "Dead-load stress σ_DL = … < 0.20 ksi — risk of bearing walking/creep; increase DL or reduce pad area."
- **L9:** "Seat concrete f′c" is labelled "(not used by any check)" in I-3 and in the Report input table (the 5.6.5 bearing check is not part of this module).
- **L10:** `tog.fixedShear` comment corrected (it affects only the Method B stability equation; the old comment said Method A stress); the label reads "Bridge deck fixed against horizontal translation (Method B stability, Eq. 14.7.5.3.4-5)" with a tooltip paraphrasing C14.7.5.3.4 (a bearing restrained elsewhere on the bridge counts as fixed). Same wording in the Report settings table.
- **How verified:** check-syntax pass; headless main-vs-branch probe (27 scenarios): every computed value and dashboard item identical; only the warning texts above change; 0 console errors. `tests/smoke/project-library.mjs --tool edm`: ALL PASS. `tests/compare.mjs --tool page`: text only.
- **Saved data:** none changed. **§4:** no formula, factor or result change (labels and warnings only).

## 2026-11-07 — PR: claude/abut-pad-gmult (PR #1113: https://github.com/mlococo88/All-Structural/pull/1113) (EGM, closes the L11 open item of #1095: the Abutment app applies `Gmult`)   [warning / alert text only; no computed value changes in this tool]

- **Problem:** the L11 warning and the alert on "↩ Send Pad to Abutment" said the Abutment app does not apply `Gmult`. The abutment now multiplies its TU and CR·SH pad forces by `PAD.Gmult` (see `fixlog/abutment_calculator.md`, same PR; AASHTO LRFD 10th Ed. Art. 14.7.5.2, Table 14.7.5.2-1).
- **computeEDM** (applicability warnings), before:
  `if(ltMult>1) warn("Low-temperature design option (14.7.5.2): H<sub>bu</sub> = "+ltMult+" × the 14.6.3.1 force. The pad sent to the Abutment app carries this factor as Gmult; the Abutment app does not apply it — multiply its pad shear forces by "+ltMult+".");   // L11`
  After: removed (a comment line `// L11: the "Abutment app does not apply Gmult" warning removed 2026-11-07 (EGM) …` in its place). The H_bu block still shows the multiplier (lowTNote, hbuEq).
- **sendPadBack**, before: `if(R.lowT.mult>1) alert("Low-temperature design option (14.7.5.2): the substructure shear force is "+…+" × the 14.6.3.1 force … multiply its TU and CR·SH pad forces by "+R.lowT.mult+".");` After: removed. The PAD payload (`Gmult:R.lowT.mult`) is unchanged; the L8/L11 comment above `sendPadBack` updated.
- **Check case:** default pad, low-temperature option "no slider" (×4): before, one warning about the Abutment app and an alert on send; after, neither; H_bu unchanged (sent pad: G = 0.1495 ksi, h_rt = 3.50 in; H_bu = 6.83 kip ×1, 13.65 kip ×2, 27.31 kip ×4); the abutment receives Gmult = 4 and its H_TU becomes 4 × 23.49 = 93.96 kip.
- **How verified:** check-syntax; project-library edm ALL PASS; headless round trip (×1, ×2, ×4): no warning naming the Abutment app, no dialogs, 0 console errors.
- **Saved data:** none changed.

## 2026-11-08 — PR: nl-edm-a (PR #1203: https://github.com/mlococo88/All-Structural/pull/1203) (EDNL: long notes as a bold lead and a list; display only, no result change)

### EDNL-1. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07/08):** "there are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Approved for all apps.
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes action lines ("Decision (pending engineer review): …", in the tool's warning style `warn-item`) first, then a one-line bold lead, then a list with bold lead words. Every sentence, number, citation and link is kept, in the same order; new lead words carry no digits, so the digit sequence of every tab is unchanged.
- **New helper** (before `function varsTbl(rows){`), anchor `/* EDNL (2026-11-08, engineer`:
  ```js
  function edmNL(lead,items,o){ o=o||{}; const L=o.ol?"ol":"ul";
    const li=(items||[]).filter(Boolean).map(x=>"<li>"+(Array.isArray(x)?"<b>"+x[0]+"</b> "+x[1]:x)+"</li>").join("");
    return `<div class="edmNL">${(o.act||[]).filter(Boolean).map(a=>`<div class="warn-item edmNLa">${a}</div>`).join("")}${lead?`<div class="edmNLl">${lead}</div>`:""}${li?`<${L} class="edmNLu">${li}</${L}>`:""}</div>`; }
  ```
  An item is a string or `[leadWords, text]`; `null` items are skipped (conditional facts).
- **CSS** (after `.eqb .eqnote{…}`), tool-scoped, no new colours (inherits the note colours; the action line uses the existing `.warn-item`):
  ```css
  .edmNL .edmNLl{font-weight:bold;margin:0 0 1px}
  .edmNL .edmNLu{margin:2px 0 3px;padding-left:18px}
  .edmNL .edmNLu>li{margin:1px 0}
  .edmNL .edmNLa{margin:2px 0 4px}
  @media print{.edmNL .edmNLu>li{break-inside:avoid}}
  ```
- **Notes changed** (function, anchor = the old opening text → new lead → item lead words). Exact before / after: the PR diff.
  1. `thermEqHtml` (3.2 Thermal Movement): "Half-span (midspan-neutral, standard bridge) with the ×f thermal movement factor (panel I-5)." stays the lead → Design movement / Input / Floating bridge / Fixed bearing elsewhere / Transverse movement / Not done here ("this reference calculation does neither of the last two (L5)"; was "does neither (L5)").
  2. `deflEq`, Method B: "Eqs. 14.7.5.3.6-1 to -3 …" → lead "How the deflection is found and checked:" → Equations / Shear modulus / Check / Deflection / Creep ratio.
  3. `deflEq`, Method A and plain pad: "Instantaneous LL plus initial DL deflection …" → action line "Decision (pending engineer review): the linear equation is used." (moved first) → lead "How the deflection is found and checked:" → Limit / Layer strain / Shear modulus / Deflection / Creep ratio.
  4. `resEq`: "A restraint system is required when θs/n ≥ 3εa/Si." stays the lead → εa / σs and θs / θst / Rectangular (rectangular pads only, was a "; rectangular: …" clause) / n / Bonded external plates.
  5. `ancEq`: "H ≤ 0.2 Pmin = Pmin/5" lead → Friction coefficient / Shear modulus / Δs / Pmin.
  6. `hbuEq` with `lowTNote`: `lowTNote(R)` now returns two list items (was one string; used only by `hbuEq`) → lead "Inputs of Hbu:" → Low-temperature zone (…) / Design option of 14.7.5.2 / Shear modulus / Movement / Hand-off.
  7. `gRangeEq`: "G = the specified shear modulus (panel I-3); …" → lead "Each check takes the least favourable value of G." → G / tG / Gmin / Gmax.
  8. `appAEq`: action line "Decision (pending engineer review): the commentary values are used." (moved first) → lead "Method A applies to steel-reinforced bearings with Si²/n < 22 [14.7.6.1]." → Commentary / Limit used / When this fails.
  9. `hydEq`: "εa and θs as in the restraint test above (…)." stays the lead → Construction case / Input.
  10. Method A no-liftoff INFO line (`renderDesign`, `infoLine("Compression–rotation, pre-2009 no-liftoff: …`): action line "Decision (pending engineer review): kept as information." (moved first) → lead "Compression–rotation, pre-2009 no-liftoff: σup/σs = … for reference — not a pass/fail check." → Why.
  11. Girder Run, no girder set (`renderGird`): "No girder set loaded." lead → To load girders / Meanwhile.
- **Not changed:** the warnings list (no warning over ~250 characters or with 3 sentences in 15 scenarios; `msg` is also the Report §6 list); Engineering Assumptions (the engineer's saved, editable text `S.assumptions`, already numbered); the Report's worked-step remarks (`note` of a `SharedSteps` step is a one-line remark rendered by `shared/report.js`; splitting it needs a shared-file change, decision pending engineer review); the PAD hand-off to the Abutment app (HANDOFF.md §4.13), no text of it is built from these notes.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** default pad, Method A, Design Checks tab, block "Compressive deflection": before one 400-character paragraph ending "Decision (pending engineer review): the linear equation is used. δ = Σ ε·hri … (panel I-6)."; after the decision line in the warning style, the lead "How the deflection is found and checked:" and five bullets; "≤ 0.09 hri [14.7.6.3.3]", "Eq. C14.7.5.3.6-1", "Table 14.7.6.2-1 (panel I-6)" unchanged; ε_DL+LL = 0.0168 ≤ 0.09 unchanged.
- **How verified:** headless Chromium, origin/main vs the branch, 15 scenarios (default, Method A, plain, rectangular, Method A rectangular, anchored, thin laminate, input error, low-temperature ×2 and ×4, bonded plates, Pmin, deflection limits, thermal inputs, high demand): `LAST` identical (deep compare), warning `msg` identical, digit sequence of every tab (Geometry, Design Checks, Rotation & Movement, Girder Run, Warnings, Report) and the dashboard identical; 0 console errors, 0 KaTeX errors. Abutment ↔ module round trip (×1, ×2, ×4, old PAD) identical. 390 px: no horizontal page scroll. Tests: see the PR.

## 2026-11-08 — PR: nl-edm-b (PR #1208: https://github.com/mlococo88/All-Structural/pull/1208) — Design summary as a left column of check chips from 1200 px (EDSC; display only, no result change)

### EDSC. Left summary column   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel as in Retaining Wall (#959, #984), Spread Footing (#988), Light Pole (#991, #994/#997), Shear and Moment Diagrams (#1130) and Stone Arch (#1198): compact check chips, a « collapse with a per-tool key, a chip click opens the worked check, shown from 1200 px, nothing changes below.
- **Markup:** new `<aside id="edmSumCol">` as the first child of `.layout`, before `#inputPanel`. Anchor: `<!-- EDSC (2026-11-08)`.
- **CSS** (before `/* tabs */`), anchor `/* EDSC (2026-11-08`:
  - `#edmSumCol{display:none}`.
  - From 1200 px the column is shown, 280 px wide (240 px from 1200 to 1499.98 px), sticky at the top, with its own scroll. `#inputPanel` / `#outputPanel` keep their 34 % / 66 % split of the remaining width.
  - Collapsed (`body.edmSumColl`): a 42 px strip with the « / » button and the FAIL count.
  - Hidden in print. Below 1200 px nothing changes: the panel split of 900 to 1199 px and the phone order stay the same.
- **Chips** (`edmSumCol(R)`, called in `renderAll()` after `renderDashboard(R)`):
  - an "Input errors" chip first when `R.nInErr` > 0 (FAIL), which opens Warnings & Assumptions 5.1;
  - one chip per dashboard item `R.dash`, in its order:
    - a short name (`EDSC_NAME` by item id, else the dashboard name without its bracketed reference);
    - the value: "D/C x.xx" (the dashboard's `fmt(dc)`), the criterion (`ref`) for a pass/fail item without a D/C, or, for an INFO item, the value text of the dashboard name;
    - PASS / FAIL / INFO, as the dashboard;
  - "H_bu to the Abutment app": `fmt(R.Hbu)` kip per bearing, no status, steel-reinforced pads only; it opens the Horizontal force block.
  - Head: "n FAIL" or "all PASS"; sub-line "n of N checks FAIL / All N checks PASS · governing D/C = …", the same counts and the same governing D/C as the dashboard summary line.
  - A chip calls `edmGoto(tab, card)`, the dashboard's own jump: the tab opens and the block scrolls into view and flashes.
- **Saved data (§5):** none changed. New per-browser UI key `edm_v1_sumColCollapsed` ('1' = strip), tool-prefixed. Only the « / » button writes it. It is not in `S`, the autosave, saved projects, JSON export or the PAD hand-off.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **Decisions (pending engineer review):**
  1. The column sits left of the input panel, as in Shear and Moment Diagrams and Stone Arch; the inputs and the output keep their columns.
  2. H_bu is added as a value chip because it is the key result sent to the Abutment app.
  3. The Design Summary above the tabs stays as it is.
- **Check case (default project, circular Method B):**
  - 10 check chips plus INFO "Compressive deflection | δ_L = 0.020, δ_d = 0.029, δ_lt = 0.039 in" and "H_bu to the Abutment app | 3.70 kip per bearing";
  - "Restraint | D/C 1.35 | FAIL"; head "1 FAIL"; sub-line "1 of 10 checks FAIL · governing D/C = 1.35";
  - the dashboard shows the same values.
- **How verified:** headless Chromium at 1920 / 1440 / 1280 / 1024 / 390 px:
  - column 280 / 240 / 240 px, not shown at 1024 and 390 (input and output panel boxes identical to main there);
  - no sideways scroll;
  - the Restraint chip opens Design Checks at the restraint block;
  - « gives a 42 px strip, writes '1' and survives a reload;
  - 0 console errors.
  - origin/main against the branch, 15 scenarios: `LAST`, warning `msg` and the textContent of every tab, Report included, are identical. innerText of the Report differs only through `content-visibility:auto` sub-sections that are off screen at the narrower width.
  - Abutment ↔ module round trip identical.
- **Other copies:** none.

## 2026-11-08 — PR: claude/shared-step-notes (PR #1240: https://github.com/mlococo88/All-Structural/pull/1240) (EDNL-3: three Report step remarks as a bold lead and a list; display only, no result change)

### EDNL-3. Report worked-step remarks as list notes   [display only] [no result change]
- **Request:** EDNL-1 "Not changed" (the Report's worked-step remarks needed a shared-file change). `shared/steps.js` / `shared/report.js` now accept a
  list note `{ lead, items }` (same PR; `fixlog/shared-steps.md`, `fixlog/shared-report.md`). Converted: notes over ~300 characters or with 3+ distinct facts.
- **Where:** `edrModel()`; each `note:"…"` becomes `note:{lead,items}` (anchor comment `/* EDNL-3 (2026-11-08)`):
  1. Topic "One-way thermal movement (reference)", step `tm.D` (327 characters at the default). Before:
     `note:"reference calculation; the design shear movement Δ_s = "+edrN(+L.deltaS,3)+" in is the input of panel I-4. Use this as Δ_s, adding creep / shrinkage. Half span = floating bridge with zero movement at midspan (MassDOT §3.1.8.3); for a fixed bearing elsewhere use the distance from the point of zero movement; transverse movement is not included"`
     After: `note:{lead:"reference calculation; the design shear movement Δ_s = "+edrN(+L.deltaS,3)+" in is the input of panel I-4.",items:[["Design value:","Use this as Δ_s, adding creep / shrinkage."],["Span length:","Half span = floating bridge with zero movement at midspan (MassDOT §3.1.8.3); for a fixed bearing elsewhere use the distance from the point of zero movement."],["Transverse:","transverse movement is not included."]]}`
  2. Anchorage, step `anc.Pf` ("Friction resistance, coefficient 0.2", 227 characters, 3 facts). Before:
     `note:"friction coefficient 0.2 between elastomer and clean concrete or steel (C14.8.3.1); Δ_s taken as the factored shear deformation; P_min = minimum vertical force due to permanent loads"+(a.PminFromDL?" (taken as P_DL; enter P_min in I-4 if lower)":"")`
     After: `note:{lead:"Friction check terms:",items:[["Friction:","friction coefficient 0.2 between elastomer and clean concrete or steel (C14.8.3.1)."],["Shear deformation:","Δ_s taken as the factored shear deformation."],["P_min:","P_min = minimum vertical force due to permanent loads"+(a.PminFromDL?" (taken as P_DL; enter P_min in I-4 if lower)":"")+"."]]}`
  3. Rotation, step `res.lhs` ("Rotation per internal layer", 226 characters, 3 facts). Before:
     `note:"n = number of internal layers (not increased for the cover layers); θ_st includes the construction tolerance (rotation build-up). A bearing with bonded external plates is secured per 14.8.3.1: tick “anchored / doweled” in I-5."`
     After: `note:{lead:"Terms and scope:",items:[["n:","n = number of internal layers (not increased for the cover layers)."],["θ_st:","θ_st includes the construction tolerance (rotation build-up)."],["Bonded external plates:","A bearing with bonded external plates is secured per 14.8.3.1: tick “anchored / doweled” in I-5."]]}`
- **Decision (pending engineer review):** "Use this as Δ_s …" and "enter P_min in I-4 if lower" / "tick “anchored / doweled” in I-5" stay in their place in the list
  (not moved to a warning-style action line): they are guidance tied to the item they follow, and keeping them in place keeps the order of facts.
- **Words:** every word, number and citation kept in order; a closing "." added to items that ended a clause; new lead words carry no digits.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none; the PAD hand-off is not built from these notes.
- **Check case:** default pad: Δ = 0.351 in, Δ_s = 0.350 in, 0.2 P_min and θ_s/n unchanged; the three notes show a bold lead and 3 bullets each (screenshots `notes/shared/edm-*`).
- **How verified:** origin/main vs branch, default project, Report tab: every step's innerHTML identical except the three notes; `.rp-doc` digit sequence identical;
  0 console / KaTeX errors. Tests: `tests/smoke/phone-layout.mjs`, `tests/smoke/project-library.mjs --tool edm` (see the PR).
- **Other copies:** none.

## 2026-11-10 — PR: asm-notes-elasto (PR #1313: https://github.com/mlococo88/All-Structural/pull/1313) (EDASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every "Decision (pending engineer review)", engineer / coordinator decision and "choice to confirm" in this fix log (F11, O4/A2, O7, O12, E10-1 to E10-7, H1, H3, M1–M5, L2–L11, EDNL, EDSC, STDS, EDHD) and the PR bodies of #19, #139, #141, #273, #328, #344, #531, #676, #1077–#1113, #1203, #1208, #1240, checked against the tab notes, the Report and `computeEDM`. Table in the PR. UI-only items (tab order, summary column, save controls, list-note layout) need no note.
- **Where (anchor = text before the change; tab and Report):**
  1. `appAEq` (Method A applicability, Design Checks tab). Before: `…["When this fails:","design by Method B."]],{act:["Decision (pending engineer review): the commentary values are used."]}),"appA")`. After: the action line removed; item `["Basis:","the commentary values are used, lower (more conservative) than the 22 of the article; a rectangular pad counts as nearly square when its longer side is at most 1.1 times its shorter side."]` before "When this fails". Report `edrModel` topic `appA`: dcStep label `…; decision pending engineer review)` → `…; the commentary values are used)`; step `s2n` gets `note:"the commentary values of C14.7.6.1 are used (more conservative than the 22 of Art. 14.7.6.1); a rectangular pad counts as nearly square when its longer side is at most 1.1 times its shorter side; when this fails, design by Method B"` (M1 decisions).
  2. `renderDesign`, Method A no-liftoff INFO line (`infoLine(edmNL("Compression–rotation, pre-2009 no-liftoff: …`). Before: `{act:["Decision (pending engineer review): kept as information."]}`. After: no action line; item `["Basis:","kept as information for reference; it does not count as a failed check and does not enter the governing D/C."]` (M1; the Report already says "informational … information only").
  3. `deflEq`. Before (Method A / plain): `["Layer strain:","by Eq. C14.7.5.3.6-1 (linear approximation; Figure C14.7.6.3.3-1 may give less at low S)."]…{act:["Decision (pending engineer review): the linear equation is used."]}`. After: `["Layer strain:","by the linear Eq. C14.7.5.3.6-1 at every shape factor (Figure C14.7.6.3.3-1 is not used; it may give less at low S, which can decide a plain pad)."]`, no action line. Tail item (all methods) `a<sub>cr</sub> from Table 14.7.6.2-1 (panel I-6).` → `(panel I-6; default 0.35, 60 durometer).` Report `defl()` step `dLT` note `cover layers not counted; linear strain estimate (Eq. C14.7.5.3.6-1)` → `… (Eq. C14.7.5.3.6-1) at every shape factor; a_cr default 0.35 (60 durometer)` + (Method B) `; Method B: reported, and checked only against the limits entered in I-5 (none in the owner manuals)` (M3 decisions).
  4. Cover layer (E10-1, owner basis of #328): new `const EDM_COVER_NOTE="The AASHTO limit applies with either toggle setting: MassDOT §3.5.7 sets no cover-layer limit of its own."` before `function coverLine(){`; the two `eqB("Cover layer",…,[coverLine()],"","cover")` → `…,EDM_COVER_NOTE,"cover")`. Report `cover()` step `max`: + the same note.
  5. Edge cover (E10-7): `edgeEq` note + ` A pass/fail detailing minimum without a D/C, so it does not enter the governing D/C.`; Report `edge()` note `minimum 0.25 in` → `minimum 0.25 in; a pass/fail detailing minimum without a D/C, so it does not enter the governing D/C`.
  6. Minimum laminate (M5): new `const EDM_HSMIN_NOTE="The D/C of this check is h<sub>s,req</sub>/h<sub>s,prov</sub>. The minimum h<sub>s,min</sub> (panel I-5) is a pass/fail check without a D/C, so it does not enter the governing D/C."` before `/* M5: pass/fail line`; both `eqB("Steel reinforcement thickness",…,reinfLines(R),"","reinf")` → `…,EDM_HSMIN_NOTE,"reinf")`. Report `reinf()` step `prov` note `"minimum "+…+" in"` + `; pass/fail without a D/C (the D/C above is h_s,req/h_s,prov), so it does not enter the governing D/C`.
  7. Tolerance about W (A2, L2) — **wording corrected to what the code does** (`tolW` = any tolerance other than the MassDOT 0.03, since L2): Method B rotational strain note (tab) and Report step `rot.th` note. Before: `With the AASHTO 0.005-rad tolerance it is also added to θ<sub>t</sub> [14.4.2.1].` After: `The construction tolerance (0.005 rad AASHTO, or any value other than the MassDOT 0.03 rad) is also added to θ<sub>t</sub> [14.4.2.1].` Report step `th.tW` note. Before: `θ_tol,W = 0.005 rad with the AASHTO tolerance, 0 with the MassDOT 0.03 rad (applied once, to the resultant)`. After: `θ_tol,W = the construction tolerance (0.005 rad with the AASHTO setting, or any value other than 0.03 rad); 0 with the MassDOT 0.03 rad (applied once, to the resultant)`.
  8. Bonded plates (M2): `hydEq` list + `["Restraint test:","still made with this box ticked, although Art. 14.7.5.4 is for bearings without bonded plates (conservative); tick “anchored / doweled” in I-5 for the anchorage of Art. 14.8.3.1."]`. Report topic `hyd` step `al`: new list note `Scope:` — Construction case (C14.7.5.3.3, not modelled) / Restraint test (as the tab).
  9. Girder Run (L3): `renderGird` note + ` Each girder is run with its own loads; a P<sub>min</sub> entered in I-4 is scaled to each girder by its P<sub>DL</sub>, and with P<sub>min</sub> blank each girder uses its own P<sub>DL</sub>.`; Report §Girder run note, same sentence after `… with its own loads`.
  10. P_min = P_DL (O12(c), L3): `ancEq` item P_min and Report step `anc.Pf`. Before: `(taken as P<sub>DL</sub>; enter P<sub>min</sub> in I-4 if lower)` / `(taken as P_DL; enter P_min in I-4 if lower)`. After: `(taken as P_DL, which may include DW: the tool has no DC / DW split; enter the DC reaction as P_min in I-4 if lower)`.
  11. Low-temperature factor not on the slip H (L11): `ancEq` list, when `R.lowT.mult > 1`: + `["Low-temperature option:","H here is the 14.6.3.1 force; the × m factor of 14.7.5.2 applies to H<sub>bu</sub> only, not to the slip check."]`; Report step `anc.H` note + `; H is the 14.6.3.1 force: the × m low-temperature factor of Art. 14.7.5.2 applies to H_bu only, not to the slip check` (same condition).
  12. I-6 tooltip of `coef.GmaxA` — **incomplete wording corrected** (H1: GmaxA is also the Method A / plain H_bu and PAD.G): `used in the Method A rotation (uplift) check and the Method A / plain-pad anchorage check` → `used in the Method A rotation (uplift) check, the Method A / plain-pad anchorage (slip) check and H_bu, and sent to the Abutment app as G`.
  13. "Checks and hand-off" card, "Pad to the Abutment app" hint (H1, L8): + `It sends the G of the shear force (Method B G<sub>max</sub>; Method A and plain pads the highest G of the durometer range) with H<sub>bu</sub>, and is not sent while an input error stands. When the Abutment app opens this module again with that same G, the specified G (panel I-3) is not changed.` (`sendPadBack`, `edmIsOwnG`; hand-offs are not in the Report.)
- **Not changed:** code comments with "Decision (pending engineer review)" (`computeEDM`, not shown); the References row "edition: verify" (MassDOT manual edition; changing it is a code-reference change, left for the engineer); the I-6 card title "(editable — EOR confirms)" and its note (a standing responsibility statement, not a pending decision); the plain-pad stability thickness reference (tab 14.7.6.3.6, dashboard / Report none; #273 open item 3).
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5).
- **Check case:** default pad, Method A, Design Checks tab, Method A applicability: S²/n = 64/6 = 10.67 < 16 → D/C 0.667 PASS, unchanged; the list shows "Basis: the commentary values are used, lower (more conservative) than the 22 of the article; … at most 1.1 times …" and no "pending" line. Bonded plates ticked: hydrostatic D/C 0.111, unchanged; the list adds "Restraint test: still made …".
- **How verified:** origin/main (74d821b) vs branch, headless (`tests/lib.mjs openPage`), 12 scenarios (default; Method A; Method A rect 14 × 24 with θt 0.004 and tolerance 0.010; rect 20 × 10 Method B with tolerance 0.010; plain 5 × 20 × 1; bonded; low temperature ×4; Method A ×2; girder set with P_min 60; anchored; deflection limits; thin laminate / edge 0.20): `LAST` identical (JSON); the digit sequences of the dashboard, summary column, every tab and the built Report identical except inserted note digits (3.5.7; I-5; 22, 1.1; 0.35, 60; 0.03; 14.7.5.4, 14.8.3.1, 14.7.5.3.3, 0; 14.6.3.1, 14.7.5.2 and the × 2 / × 4 factor; I-4; I-3); 0 console errors; no "pending" / "Decision" text in any tab or the Report; 390 px: no sideways scroll on the Design Checks tab and the Report. `node tests/check-syntax.mjs`: pass. `tests/smoke/project-library.mjs --tool edm`: ALL PASS.
- **Other copies:** none.

## 2026-11-10 — PR: elastomeric-cite (PR #1327: https://github.com/mlococo88/All-Structural/pull/1327) — plain-pad stability thickness cites AASHTO 14.7.6.3.6 on the dashboard and in the Report; MassDOT edition left "verify"   [§4 code-reference text only; no result, saved key or format change]

Engineer's decision 2026-11-10.
- **Where and before / after (`elastomeric_design_module.html`):**
  1. `computeEDM()`, plain-pad dashboard row: `add("stabP","Stability thickness",hrt/(Math.min(planL,planW)/3),"hrt ≤ L/3, W/3");` → `add("stabP","Stability thickness [14.7.6.3.6]",hrt/(Math.min(planL,planW)/3),"hrt ≤ L/3, W/3");`
  2. Report builder, plain-pad branch (anchor `intro="Plain pad, Method A [14.7.6.3].";`): `SUB="Stability"; w=topic(T,"stabT","Stability thickness",""); stabT(w,"stabP","");` → `SUB="Stability"; w=topic(T,"stabT","Stability thickness",EDR_AA+"Art. 14.7.6.3.6"); stabT(w,"stabP",EDR_AA+"Art. 14.7.6.3.6");`
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 14.7.6.3.6 (Method A stability). This is the same citation as the Design Checks tab (`stabTEq(R,"AASHTO 14.7.6.3.6")`) and the Method A branch.
- **Check case:** default project, pad type Plain: t = 0.500 in, h_max = min(18, 24)/3 = 6.000 in, D/C = 0.083, PASS. Unchanged.
- **How verified:**
  - Headless main vs branch (Plain; circular Method A; rectangular Method B). Plain: `LAST` differs only in `dash[2].name`, and the text differs only in the dashboard row and the two Report references. Method A and B: identical. 0 console errors.
  - `check-syntax` and `project-library --tool edm` pass. 390 px: no sideways scroll.
- **MassDOT edition (References row "edition: verify"): not changed.** `structural_references/MassDOT Bridge Manual - Hundredth Edition.pdf` is Bridge Manual – Part I, Hundredth Anniversary Edition (1920–2020), written to AASHTO LRFD 9th Ed. (§3.1.1.1). It has no revision date on any page. It cites the 2023 MassDOT Standard Specifications, so it is a revision later than 2020. Its PDF was created 2024-06. A cover markup says to check the 2025 revisions. The revision is ambiguous, so "verify" stays. **Decision (pending engineer review):** which revision to cite.
- **Saved data:** none changed. **Other copies:** none.

## 2026-11-10 — PR: claude/massdot-edition-edm (PR #1333: https://github.com/mlococo88/All-Structural/pull/1333) (EDMED) — MassDOT Bridge Manual cited as the Hundredth Anniversary Edition   [text only; no result, saved key or format change]
- **Engineer (2026-11-10):** every MassDOT LRFD Bridge Manual citation marked "edition: verify" cites the Hundredth Anniversary Edition (reference copy: `structural_references/MassDOT Bridge Manual - Hundredth Edition.pdf`).
- **Where (to re-apply by hand):** `const EDM_REFS=[` (Report references table), last row (anchor `["MassDOT LRFD Bridge Manual`).
  Before: `["MassDOT LRFD Bridge Manual (written to the AASHTO LRFD 9th Ed.)","Part I §3.5.7, elastomeric bearings (§3.5.7.2 to §3.5.7.10; Figs 3.5.7-2 to 3.5.7-5); edition: verify"]`
  After: `["MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition (written to the AASHTO LRFD 9th Ed.)","Part I §3.5.7, elastomeric bearings (§3.5.7.2 to §3.5.7.10; Figs 3.5.7-2 to 3.5.7-5)"]`
- **Governing provision:** MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition, Part I §3.5.7 (§3.5.7.2 to §3.5.7.10 and Figs 3.5.7-2 to 3.5.7-5 checked present in the reference copy).
- **Formulas, factors, units:** none changed; code-reference change is the MassDOT edition only. **Saved data:** none (§5).
- **Check case:** default project, Report tab, References: the MassDOT row reads "MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition (written to the AASHTO LRFD 9th Ed.)" with no "edition: verify"; every value unchanged.
- **How verified:** check-syntax; project-library --tool edm (ALL PASS). Headless probe origin/main vs branch (page text on load, after the Report tab, whole body text without scripts; autosave clock masked): numeric token sequences identical (96 / 222 / 1,467); only the reference row differs; 0 console errors; 390 px: no horizontal scroll.
- **Other copies:** none. **Open items:** none.

## 2026-11-10 — PR: claude/hoc-edm (PR #1394: https://github.com/mlococo88/All-Structural/pull/1394) — Project tab "Hand-offs" panel; Use / Share project info (title block) and Send Pad to Abutment (Checks and hand-off) moved there (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** in `#edmPrjHold`, new panel before `#edmPrjPane`: `<div class="panel" id="edmHoPane"><div class="p-head">Hand-offs</div>` (no `data-cid`, so its open / closed state is not saved): a note (nothing changes until you confirm); "Receive from other tools": Shared project info (`#bx-pm-use`), Bearing loads from the Abutment app (automatic when the Abutment app opens the module; new status `<span id="edmHoLink">`, a copy of the header's `#linkStatus`); "Send to other tools": Shared project info (`#bx-pm-share`), Pad to the Abutment app (the group with `#btnSendBack` and its hint, moved from `#edmPrjPane`). Same ids; the delegated `#bx-pm-use,#bx-pm-share` handler and `btnSendBack` → `sendPadBack` are unchanged.
- `#edmPrjPane` head "Checks and hand-off" → "Checks" (Self-test only).
- `buildInputs()`, "Project / Title Block" panel: the row `<div class="in-row bx-pm-row" …><button … id="bx-pm-use" …><button … id="bx-pm-share" …></div>` → the same row with `Send/receive data: <a href="#" data-go-ho="1">Project tab → Hand-offs</a> (Use shared project info, Share project info).`
- Park list (`["edmSavePane","edmPrjPane"]`) → `["edmSavePane","edmHoPane","edmPrjPane"]`; after the EDHD placement line, `edmHoPane` is inserted before `edmPrjPane` in the Project tab. After `btnSendBack.addEventListener(…)`: a MutationObserver copies `#linkStatus` into `#edmHoLink` (read only), and a delegated `[data-go-ho]` click opens the Project tab (`#edmInTab_project`) and scrolls to the panel. CSS after `#edmPrjPane .prjRow{…}`: `#edmHoPane .p-head`, `.prjGrp`, `.prjHint`, `.prjRow`, `.hoFrom`, `.hoGrp`.
- **Provisions:** none. **Check case:** main vs branch probe (seeded `projectMeta`; Use shared project info → Send Pad to Abutment (standalone: the PAD JSON file) → Share project info): the dialogs, the title block, the exported PAD file, the status texts and all localStorage keys byte-identical (times normalised).
- **Saved data (§5):** none. **Decisions (pending engineer review):** the Abutment loads arrive by postMessage with no button, so the Receive row shows the link status only. **Other copies:** none. HANDOFF.md §4.13: the Send Pad button's location.

## 2026-11-24 — PR: claude/bearing-handoff-ps (BRG-HO) — receives the bearingLoads hand-off from the bridge apps (HANDOFF.md §4.17)   [no formula, factor or check changed]
- **Request:** engineer-approved task (2026-11-24): bearing loads from Prestressed Bridge Design and Steel Bridge Design into this module; show what was received and where from; the user picks the bearing line; Apply fills editable inputs; nothing auto-applies; every received value worked with its source.
- **Where (to re-apply by hand):**
  1. `<head>`, after `<script src="shared/github-sync.js">`: `<script src="shared/handoff-store.js">`, `<script src="shared/handoff-stale.js">`, `<script src="shared/bearing-loads.js">`.
  2. `#edmHoPane`, before the group `<b>Bearing loads</b> <span class="hoFrom">from the Abutment app</span>`: a new group `#edmBrgGrp` (buttons `#edmBrgPull` "Pull bearing loads", `#edmBrgImport` "Import hand-off (JSON)", file input `#edmBrgFile`, marker `#edmBrgNew`, `#edmBrgLast`, `#edmBrgStaleHo`).
  3. `#outputPanel`: `<div id="edmBrgBar"></div>` before `#dashboard`.
  4. `buildInputs()`, panel I-4: `${edmBrgInNote()}` after the "Auto-filled from the Abutment app" note.
  5. `EDM_CARDS`: `"o-brg":["tab-gird","Bearing loads received"]` first. `renderAll()`: tab-gird pane `${edmBrgPanel()}${renderGird(R)}`; `edmBrgStale();` after `edmSumCol(R);`.
  6. `edrModel()`, section 2: `{ const bs=edmBrgReport(); if(bs) subs.push(bs); }` before the "MassDOT / AASHTO toggles" subsection.
  7. New `<script>` block before `/* ---- postMessage linkage with the Abutment app ---- */` (anchor `const EDM_BRG={ RX:"edm"`): the list / picker / dialog (`edmBrgPull`, `edmBrgImport`, `edmBrgDlg`, `edmBrgDlgDraw`, `edmBrgApply`), the stale check (`edmBrgState`, `edmBrgStale`, `edmBrgMatch`), the worked display (`edmBrgInNote`, `edmBrgParts`, `edmBrgPanel`, `edmBrgReport`).
- **Apply (values per bearing, γ = 1.0):** `S.loads.Pdl = (DC1 + DC2 + DW)/n`; `S.loads.Pll = (LL [or LL+IM] [+ PL])/n` when sent; `S.loads.Pmin = (DC1 + DC2 − UT − UF)/n` when > 0; `S.girders` = every girder of the line `{ tag, Pdl, Pll, Pmin }` (option, ticked); `S.thermal.span` = the unit length (option, unticked). θ, Δs, Δs,cy, the pad and the code settings are never changed. computeEDM, every check, factor and reference: unchanged.
- **Governing provision:** none changed. The module's own basis is kept: LL without IM by default (`tog.includeIM` false; MassDOT §3.5.7), P_min the permanent DC load (C14.8.3.1, as the I-4 hint).
- **Check case:** the SRP bridge (fixlog/ps-bridge.md BRG-HO), Abut. 1, G2, n = 1, without IM, PL added: P_DL = 116.585 + 15.300 + 11.070 = 142.955; P_LL = 92.630 + 4.050 = 96.680; P_min = 116.585 + 15.300 − 1.200 − 0.600 = 130.085 kip; Girder Run G1 / G5: 133.955 / 85.561 / 121.085. Before: the inputs as entered (default 80 / 55 / 0).
- **Saved data (§5):** new optional project field `S.brgSrc` (the source record, saved with the project, Export JSON and Cloud sync as part of S); key `bridgeSuite.v1.bearingLoads.adopted.edm`. No existing key or format changed; a project without `S.brgSrc` behaves exactly as before (no panel, no banner, no note). The Girder Run entries written carry `Pmin` per girder (an existing optional field of the run).
- **How verified:** `tests/smoke/ps-bridge-bearing.mjs` (sender and receiver, 0 console errors), `tests/engine/psbridge-bearing.test.mjs` (the shared checks and plan), check-syntax, project-library --tool edm.
- **Decisions (pending engineer review):** BRG-D6: LL without IM by default (the module's basis), with IM as an option. BRG-D7: PL added to P_LL by default (a live load; conservative). BRG-D8: default design girder = the largest P_DL + P_LL of the line (MassDOT designs the first interior and checks the exterior; the Girder Run checks every girder). BRG-D9: n = 1 bearing per girder end by default (box / NEXT beams with two bearings: enter 2; with 1 the slip check uses the larger P_min, so enter the real n). BRG-D10: P_min ≤ 0 is not filled (0 means "use P_DL" here) and is flagged. BRG-D11: the thermal reference span is not changed by default (it does not feed the design).
- **Other copies:** none. **Open items:** the module has no uplift (net reaction) check, so LL min / PLmin are shown only; no sender provides end rotations.

## 2026-11-24 — PR: claude/bearing-handoff-steel (BRG-HO PR 2) — Steel Bridge Design as a bearingLoads sender; LL+IM selected when no LL without IM is sent   [no formula, factor or check changed]
- **Where:** `edmBrgDlg` (anchor `const B=S.brgSrc; EDMB.imUser=false;`), `edmBrgDlgDraw` (anchor `BRG-HO PR 2 (2026-11-24): a sender without the live load without IM`), its Live load select (a warn-item after it when `EDMB.imAuto`), `edmBrgDlgChange` (`im` sets `EDMB.imUser`).
- **Before:** the Live load choice was always the module's basis (`tog.includeIM`, without IM); a Steel Bridge payload (LL+IM only) then filled no P_LL. **After:** when no girder of the line has `LL.max` and some have `LL.maxIM`, LL+IM is selected and the dialog says so, until the user chooses.
- **Check case:** default steel bridge with the sidewalk and utilities (fixlog/steel-bridge.md BRG-HO PR 2), Pier 1, G2: P_LL = 215.258 + 20.060 = 235.318 kip (LL+IM + PL); P_DL 328.225, P_min 273.966 kip.
- **Decision (pending engineer review): BRG-D14.** LL+IM (larger, conservative) when the sender has no LL without IM. **Saved data:** none new (`S.brgSrc.opts.im` records the choice as before). **Other copies:** none.

## 2026-12-01 — PR: claude/edm-owner (EDOW) — bridge owner selector (RIDOT / MassDOT / CTDOT / AASHTO): owner defaults with their sources, owner rules, θ_tol shown in every θ step   [calc change: owner defaults and rules; old projects unchanged]
- **Request:** engineer 2026-12-01 ("Yes owner selector"). Basis: AASHTO LRFD 10th Ed. (2024) Art. 14.4.2.1 (θ_s = service rotation + 0.005 rad allowance for uncertainties unless an approved QC plan justifies less), Eq. 14.7.5.3.3-1 (5.0), Art. 14.7.5.3.5 (h_s ≥ 0.0747 in); RIDOT BDM (April 2026) §14.2.2, §14.4.2, §14.4.4, §14.5.2; MassDOT LRFD Bridge Manual Part I §3.5.7.2 to §3.5.7.6; CTDOT BRSDM (2024) Vol. 2 §14.7.5, §14.7.5.2, §14.7.6.1, §14.8.3.1.
- **Where (to re-apply by hand):**
  1. After `function warn(msg,cls)`: `EDM_OWNER_NEW` (new-project owner; "MassDOT" pending the engineer's choice, RIDOT proposed), `EDM_OWNERS` (per owner: manual, and `d` = { path: [default, source] }), `EDM_OWN_LAB`, `edmOwn`, `edmOwnDef`, `edmSameV`, `edmOwnSrc(p)` (source text), `edmSrcNote(p)` (`<div class="in-src" data-src>`), `edmOwnSrcUpd()`, `edmSetOwner(o)` (applies the owner's defaults; values that differ from the previous owner's default — edited or as saved — are listed in a confirm and replaced only on OK), `edmNewState()`.
     Owner defaults: RIDOT method A (§14.5.2), θ_tol 0.005 (§14.2.2), 5.0 and 0.0747 (AASHTO, BDM silent); MassDOT method B (§3.5.7.2), θ_tol 0.03 (§3.5.7.3 item 2, §3.5.7.6), 4.75 (§3.5.7.6), 0.1196 (§3.5.7.5), G 0.160, G_A 0.130 / 0.200 (§3.5.7.4, 60 durometer, Table 14.7.6.2-1); CTDOT method A (V2 §14.7.5 / §14.7.6.1), θ_tol 0.005, 5.0, 0.0747 (AASHTO, BRSDM silent); AASHTO θ_tol 0.005 (14.4.2.1), 5.0, 0.0747 (method not set).
  2. `migrate()`: `if(S.owner===undefined) S.owner="";` (a project saved before the selector: "as saved", no value changed). `defaultState()` unchanged (no owner key). New projects: `init()` (no autosave) and `newProject` use `edmNewState()`.
  3. `buildInputs()`: panel I-1 "Bridge Owner, Bearing Type & Design Method" with `<select id="edmOwner">` ("As saved" offered only while no owner is set), owner note, neutral method labels "Method B [14.7.5]" / "Method A [14.7.6]" (were "MassDOT preferred" / "needs approval"), pad-type and plain-pad notes MassDOT-only (or as saved), RIDOT plain-pad note; panel I-4 Rotations: new number input "Allowance for uncertainties θ_tol" (`tog.rotTol`; was the I-5 select 0.03 / 0.005) with its source; panel I-5 renamed "Owner Rules & Code Options"; source notes under method, combined limit, h_s,min, G, G_A low / high. CSS `.in-src`. `document` change handler for `#edmOwner` → `edmSetOwner`. `renderAll()` calls `edmOwnSrcUpd()`.
  4. `computeEDM()`: before `R.dash=dash`: RIDOT steel-reinforced: dashboard item `layers` "Layers n = … ≤ 10 [RIDOT BDM §14.4.2]" (pass/fail, no D/C). Warnings: the MassDOT ones (large-bearing testing §3.5.7.3, Δs > 2.5 in PTFE §3.5.7.10, rectangular approval §3.5.7.9, Method A approval §3.5.7.2) now only for owner MassDOT or "as saved"; RIDOT: Method B needs approval (§14.5.2, a warning, not a check), vulcanize / prevent walking (§14.5.2), plain pad ≥ 50 kip, steel-reinforced > 300 kip, rectangular: round only on curved or skew > 30° (§14.4.2), drawing table incl. θ_s (§14.4.4); CTDOT: Method B (Method A preferred), virgin neoprene / unattached to the substructure.
  5. Worked steps: new `thStTex(R)` and `thTotTex(R)` (θ_st and θ_s with components and θ_tol substituted); used in the Method B rotational shear strain block (with γ_r,st and γ_r,cy substituted; was values only), the restraint block, the hydrostatic block, and the Method A pre-2009 uplift block (was "= 19.685 ksi" only). Rotation card (`o-rot`): θ_tol line with its source, title / ref MassDOT only for MassDOT or as saved. Report: θ_s step in the uplift topic; inputs row "Allowance for uncertainties θ_tol" with source and "Bridge owner"; subsection "Bridge owner and owner-driven values" (value, used, source); the toggles subsection renamed "Owner rules / AASHTO toggles and code coefficients".
- **Check case (made up), circular D 13, h_ri 0.375, n 4, covers 0.25, θ_LL 0.0154, seat slope 0.005 (other rotations 0), P_DL 80, P_LL 55:**
  - θ_s = √((0.005 + 0.0154)² + 0²) + θ_tol: as saved / MassDOT 0.0204 + 0.03 = **0.0504**; RIDOT 0.0204 + 0.005 = **0.0254** rad.
  - Method B: θ_st = 0.005 + θ_tol = 0.035 → 0.010; γ_r,st = 0.375(13/0.375)²(θ_st/4) = 3.943 → 1.127; γ_r,cy 1.735 (unchanged); combined 8.281 / 4.75 = **1.743** → 5.465 / 5.0 = **1.093**; restraint θ_s/n 0.01549 → 0.00924 vs 3ε_a/S_i 0.00693: **2.235 → 1.333**; RIDOT warning (Method B needs approval).
  - Method A (RIDOT default): pre-2009 uplift (information only) σ_up = 0.75(0.200)(8.667)(13/0.375)²(θ_s/4) = 19.685 → **9.921** ksi; no Method A check uses θ_s; h_s,min 0.1196 → 0.0747; layers 4 ≤ 10 PASS.
- **Old projects unchanged:** `computeEDM()` result JSON SHA-256 identical to origin/main in 43 of 43 made-up cases with no owner field (the default project; circular / rectangular / plain × Method A / B × 7 geometries); `tests/smoke/project-library.mjs --tool edm` ALL PASS (main vs branch results identical on load, after an input change, autosave and saved projects).
- **Tests:** new `tests/smoke/edm-owner.mjs`. `tests/smoke/decimal-entry.mjs --tool elasto` fails the same way on origin/main (negative `<rect>` width in the old schematic while "-1.5" is typed; fixed in EDSC).
- **Saved data (§5):** new optional field `S.owner` in the project state (autosave `edm_v1_autosave`, saved projects `edm_v1_projects`, Export JSON, cloud copies): absent = "" = as saved. No key renamed; no value of an old project changed.
- **Open items (to the engineer):** the new-project owner (EDM_OWNER_NEW, RIDOT proposed); RIDOT "maximum of 10 layers" counted as interior layers n; the MassDOT resultant-rotation rule for rectangular pads still keys on θ_tol = 0.03 (as before), not on the owner; thermal factor 1.2, include-IM, cover / laminate validation hints and the "MassDOT Fig 3.5.7-x" citations not owner-driven.
- **Engineer answers 2026-12-01 (same PR, EDOW):**
  1. New projects: owner **AASHTO** (`EDM_OWNER_NEW="AASHTO"`; θ_tol 0.005, limit 5.0, h_s,min 0.0747; method and G as before). Old projects stay "as saved". The built-in new project therefore changes: θ_s = 0.044 → 0.019 rad (default rotations) and the checks that use it.
  2.–4. As built: RIDOT 10 layers = interior layers; the ½-per-cover n increase in Method A S²/n only; the C14.7.6.1 n ≥ 3 test on the increased n.
  5. The rectangular "θ_tol once to the resultant" rule follows the owner. `computeEDM()`, anchor `const tolW=`: before `const tolW=(Math.abs(+tg.rotTol-0.03)<1e-9)?0:…` and `const resL=isCirc()||(!isPlain()&&Math.abs(+tg.rotTol-0.03)<1e-9)`; after `const ownRot=S.owner||"", resOnce=ownRot==="MassDOT"||(ownRot===""&&Math.abs(+tg.rotTol-0.03)<1e-9); const tolW=resOnce?0:…; const resL=isCirc()||(!isPlain()&&resOnce)`. As-saved projects (owner "") keep the old key on their saved θ_tol = 0.03, so their results do not change. Texts: the Method B note, the rotation card note and the Report notes say "MassDOT" (not "0.03 rad").
     Check case (made up): rectangular 14 × 22, h_ri 0.375, n 5, covers 0.25, θ_LL 0.0154, seat slope 0.005, θ_t 0.004, Method B, limit 5.0. RIDOT or AASHTO with θ_tol = 0.03 entered: before (keyed on 0.03) θ_st about L = √(0.005² + 0.004²) + 0.03 = 0.0364, θ_t,W = 0.004, γ_r,st,L = 0.5(14/0.375)²(0.0364/5) = 5.074, γ_r,W = 1.377, combined 9.494 / 5.0 = **1.899**, restraint **9.677**; after (per axis) θ_st = 0.005 + 0.03 = 0.035, θ_t,W = 0.004 + 0.03 = 0.034, γ_r,L = 4.878, γ_r,W = 0.5(22/0.375)²(0.034/5) = 11.702, combined max(9.298, 12.366) / 5.0 = **2.473**, restraint **9.462**. MassDOT with θ_tol 0.005 edited: before per axis 1.163 / 5.644; after resultant θ_st = 0.0064 + 0.005 = 0.0114, 1.202 / 5.858. RIDOT 0.005 and MassDOT 0.03: unchanged (1.163 and 1.899).
  6. MassDOT hints owner-aware (MassDOT or as saved: as before; other owners AASHTO wording): `VALID_AASHTO` (cover, laminate ≥ 0.0747 in [14.7.5.3.5], G 0.130–0.200 [14.7.6.2], Δs) used in the validation loop when `!ownMd`; the h_rt block and Report topic `ht` cite "MassDOT Fig 3.5.7-5" for MassDOT only, else "AASHTO 14.7.5.3.2 (h_rt)". `EDM_COVER_NOTE` ("MassDOT §3.5.7 sets no cover-layer limit of its own") → `EDM_COVER_NOTE_F()`: MassDOT / as saved: the AASHTO limit is the check; MassDOT Part II drawings (e.g. Dwg. 14.1.3, note 6): cover ≥ 0.25 in and not thicker than 70 % of an internal layer, internal layers ≥ 0.375 in, a note, not checked; other owners: "The AASHTO limit is the check [14.7.5.1 / 14.7.6.1]."
  - Tests: `tests/smoke/edm-owner.mjs` 7 checks (adds the rectangular rule and the owner-aware hints; new project AASHTO). `tests/smoke/project-library.mjs`: the edm entry starts A (main) and B (branch) on the same old-format saved project (`seed`, autosave without an owner field), because a new project's defaults now differ by design; ALL PASS. Old projects: 43/43 hashes identical to main.
## 2026-12-01 — PR: claude/edm-method-a-s2n22 (EDM-S2N) — Method A applicability: pass/fail S_i²/n < 22 (Art. 14.7.6.1); the C14.7.6.1 values 16 / 20 an advisory warning; n + ½ per qualifying cover layer in this check   [calc change]
- **Request:** engineer decision 2026-12-01 ("Don't make it a hard limit"): the check is the specification limit 22; the commentary values become an advisory; n of this check takes the ½-per-exterior-layer increase of Art. 14.7.6.1. Supersedes the M1 decision (2026-11-07, PR #1085) that used 16 / 20 as the pass/fail.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 14.7.6.1 (Method A covers steel-reinforced bearings with S_i²/n < 22; n = interior layers, increased by ½ for each exterior layer at least half as thick as an interior layer) and C14.7.6.1 (consider 20 when n ≥ 3, 16 for circular or nearly square pads).
- **Where (to re-apply by hand):**
  1. `computeEDM()`, anchor `// M1 (2026-11-07): Method A applies to steel-reinforced bearings with S_i²/n < 22`.
     Before:
     ```
     if(S.method==="A"&&!isPlain()){ const S2n=Sf*Sf/n, sq=!isCirc()&&Math.max(planL,planW)/Math.min(planL,planW)<=1.1, lim=(isCirc()||sq)?16:(n>=3?20:22);
       R.appA={S2n,lim,sq,dc:S2n/lim,why:isCirc()?"circular":sq?"nearly square (L/W ≤ 1.1)":n>=3?"rectangular, n ≥ 3":"rectangular, n < 3"}; } else R.appA=null;
     ```
     After:
     ```
     if(S.method==="A"&&!isPlain()){ const cv=+g.cover, half=hri/2, cq=(cv>0&&cv>=half-1e-9), nA=n+(cq?1:0), S2n=Sf*Sf/nA, lim=22,
         sq=!isCirc()&&Math.max(planL,planW)/Math.min(planL,planW)<=1.1, adv=(isCirc()||sq)?16:(nA>=3?20:22), advOn=adv<lim&&S2n>=adv;
       R.appA={S2n,lim,sq,dc:S2n/lim,nInt:n,nA,cover:cv,half,cq,adv,advOn,advR:S2n/adv,
         why:isCirc()?"circular":sq?"nearly square (L/W ≤ 1.1)":nA>=3?"rectangular, n ≥ 3":"rectangular, n < 3"}; } else R.appA=null;
     ```
     (the app has one cover thickness `geom.cover` for the top and bottom covers, so both qualify or neither: n + 1 or n + 0.)
  2. `computeEDM()`, before `if(S.method==="A"&&!isPlain()&&thTrans>0) warn(`: new `if(R.appA&&R.appA.advOn) warn("Advisory, C14.7.6.1 commentary guidance (not a pass/fail check): S<sub>i</sub>²/n = … ≥ 16|20, … ratio …. The check is the specification limit S<sub>i</sub>²/n &lt; 22 [Art. 14.7.6.1]: satisfied|not satisfied, design by Method B (D/C …).")` (class "", an advisory: not in `R.dash`, `nFail` or the governing D/C).
  3. The dashboard item `appA` is unchanged code (`"Method A applicability S²/n < "+fmt(ap.lim,0)+…`); it now reads "< 22".
  4. `appAEq(R)` (Design Checks worked block): three lines, c_top = c_bot vs h_ri/2; n = n_int + ½ N_cov; S_i²/n = S²/n vs 22; the list: pass/fail = 22, "n:" (n_int, the covers against h_ri/2, the n used, used in this check only), "Commentary (advisory):" (20 / 16 and the nearly-square rule; not in the verdict or the governing D/C), "When this fails: design by Method B"; after the PASS/FAIL line an ADVISORY line (amber) when S²/n ≥ the commentary value, else an INFO line "… no advisory" (none when the commentary value is 22).
  5. `edrModel()` Report topic `appA` (anchor `SUB="Method A applicability"`): steps n_int, h_ri/2 (with the cover against it), n, S_i²/n, the D/C step "S_i²/n < 22 (Art. 14.7.6.1)", and a step "Commentary value, advisory" (S²/n over 16 or 20, no pass/fail chip) when the commentary value is below 22.
- **Check cases (made up):**
  - Circular D = 13 in, h_ri = 0.375 in, 4 interior layers, covers 0.25 in (≥ 0.1875): S = 13/(4 × 0.375) = 8.667, S² = 75.11. Before: n = 4, 18.78 / 16 = **1.174 FAIL**. After: n = 4 + ½ + ½ = 5, 15.02 / 22 = **0.683 PASS**; 15.02 < 16: no advisory.
  - Rectangular 14 × 22 in, h_ri = 0.375 in, 5 interior layers, covers 0.25 in: S = 308 / (2 × 0.375 × 36) = 11.407, S² = 130.13. Before: n = 5, 26.03 / 20 = **1.301 FAIL**. After: n = 6, 21.69 / 22 = **0.986 PASS**; 21.69 ≥ 20: advisory, ratio 1.084.
  - Same circular pad, covers 0.15 in (< 0.1875): n = 4, 18.78 / 22 = 0.854 PASS; advisory ≥ 16, ratio 1.174.
  - Default pad with Method A (D 16, h_ri 0.5, n 6, c 0.25): before 10.67 / 16 = 0.667 PASS; after n = 7, 9.14 / 22 = 0.416 PASS, no advisory.
- **Every other result unchanged:** headless probe, origin/main vs branch, 43 cases (the default project; circular / rectangular / plain × Method A / B × 7 made-up geometries): `computeEDM()` result JSON without `appA`, the `appA` dashboard item, `nFail` and the advisory warning: SHA-256 identical in 43 of 43. n of every other check (Method B γ_r and restraint θ_s/n, hydrostatic α, the pre-2009 informational uplift, h_rt, deflection, stability h_total) is unchanged.
- **Every step worked (engineer request, §6, same PR):** `appAEq(R)` now lists, each symbolic → substituted → result with its article: S_i (circular D/(4h_ri), rectangular LW/(2h_ri(L+W)) [14.7.5.1], e.g. 13.00/(4(0.375)) = 8.667); S_i² = 8.667² = 75.11; n_int; the top and the bottom cover against h_ri/2 with "qualifies / does not qualify"; n = 4 + 0.5 + 0.5 = 5.0 [14.7.6.1]; S_i²/n = 75.11/5.0 = 15.02 < 22 and the ratio 15.02/22 = 0.683 ⇒ PASS [14.7.6.1]; the commentary value chosen (circular ⇒ 16; rectangular: max(L,W)/min(L,W) with its numbers against 1.1 ⇒ 16, or n ≥ 3 ⇒ 20, else none) and its ratio, "advisory only" [C14.7.6.1]. Report topic `appA`: steps S, S2, nint, half, ct, cb, n, s2n, dc, advSel, adv. Plain pads: no S_i²/n check (said in the note). The dashboard item and the Report summary row already link to this block / topic (EDM_DASH2CHK, KEY.appA). No value changed.
- **Tests:** new `tests/smoke/edm-method-a-s2n.mjs` (the three check cases above, and each worked step present and substituted: dashboard, warning, worked block, Report model, 0 KaTeX / console errors). No existing test pinned the 16 / 20 limits.
- **Saved data (§5):** none (no key or format changed; `R.appA` is computed, not saved).
- **Other copies:** none. **Open items (to the engineer):** (a) the same ½ increase of n is defined for Method B's rotation strain (Art. 14.7.5.3.3) and restraint test (Art. 14.7.5.4) — not applied there (conservative; "may"); (b) the n ≥ 3 test of C14.7.6.1 uses the increased n (a pad with 2 interior layers and qualifying covers gets the 20 advisory); (c) with bonded external plates the covers are bonded on both faces and may not count as exterior layers — the toggle is Method B only, not considered here; (d) MassDOT Bridge Manual Part II elastomeric bearing drawing notes (e.g. Dwg 14.1.3, note 6) set the cover ≥ 0.25 in and not thicker than 70 % of an internal layer, with internal layers ≥ 0.375 in, while `EDM_COVER_NOTE` says MassDOT sets no cover limit; not changed.

## 2026-12-01 — PR: claude/edm-schematic (EDSC) — Geometry & Schematic tab: the pad schematic redrawn (section with covers, interior layers, n + 1 inset laminates, dimension strings; plan view; scale stated)   [display only; no formula, factor or check changed]
- **Request:** engineer 2026-12-01: the schematic "doesn't look right" (stripes instead of 2 covers + n layers + n + 1 laminates, laminates not inset by the edge cover, no h_ri / cover / h_s dimensions, captioned "to scale" while the vertical scale (18 px/in at most) differed from the horizontal).
- **Where (to re-apply by hand):**
  1. `drawSchematic()` (anchor `/* ---- SVG pad schematic ---- */`) replaced whole, with the new `const EDSC={}` and `edmSchemCap()` above it. Before: full-width rectangles stacked cover, (h_s, h_ri) × n, h_s, cover with `scX=(W-2*m)/plan`, `scY=Math.min(18,150/Math.max(totH,0.5))`; dims total and D/L only. After: one elastomer rectangle (vertical sides, full width, total height) with n + 1 laminate rectangles `data-edsc="lam"` inset by `geom.edge` at the horizontal scale on both sides; dimension strings c (top and bottom), h_s and h_ri (first laminate and first interior layer), c_e (laminate inset), total height (plain: t), D or L; a plan view to scale (circle with the dashed laminate edge, or L × W rectangle with the section line). Scales: `sx = 250/plan`; `sy = sx` unless the thinnest layer would be < 5 px (then `sy = 5/thinnest`) or the section < 36 px; capped at 230 px high. When `sy ≠ sx` the title and the caption say "vertical scale exaggerated ×k (not to scale)".
  2. `renderGeom()`: the figcap text `Elastomer layers (amber) with steel laminates (grey); dimensions to scale. Live schematic.` → `Live schematic (dimensions in inches).`, replaced by `edmSchemCap()` when drawn.
  3. `edrModel()`, Report figure caption `"Elastomer layers (amber) with steel laminates (grey); dimensions to scale (Geometry & Schematic tab …)"` → `edmSchemCap()+" (Geometry & Schematic tab [[tab:in:o-geom|open]])."`.
- **Check case (made up):** circular D 13, h_ri 0.375, 4 interior layers, covers 0.25, h_s 0.125, edge cover 0.25: total 4(0.375) + 2(0.25) + 5(0.125) = 2.625 in; 5 laminates each 0.25 in inside the pad edges; sx = 19.23 px/in, sy = 40 px/in (h_s 0.125 → 5 px), ×2.08 labelled. Rectangular 14 × 22, 5 layers: 6 laminates; plain 9 × 14: one layer t = 0.500.
- **How verified:** new `tests/smoke/edm-schematic.mjs` (laminate count n + 1, inset both sides = c_e·sx, layer positions, dimension texts, caption, Report figure, fits a 390 px page, 0 console errors). `computeEDM()` result JSON SHA-256 identical to origin/main in 43 of 43 made-up cases. Screenshots before / after (scratchpad, not in the repo).
- **Invalid input:** a plan dimension, layer, laminate or total that is not positive, or an edge cover of half the plan dimension or more (e.g. while a value is typed): no drawing, a note "Schematic: enter positive pad dimensions …" (before: negative `<rect>` widths logged console errors, seen by `tests/smoke/decimal-entry.mjs --tool elasto` on origin/main; now all passed).
- **Saved data (§5):** none. **Other copies:** none.
- **Open items:** the tab cites MassDOT figures (not changed here; an owner selector is proposed separately): the h_rt block "MassDOT Fig 3.5.7-5" (renderGeom, and Report topic `ht` "Fig. 3.5.7-5"); the cover input hint "Cover layer usually 0.25 in [MassDOT Fig 3.5.7-5]".


## 2026-12-01 — PR: claude/edm-nb (EDNB; stacked on claude/edm-owner, #1797) — n of the Method B equations: + ½ per cover layer ≥ h_ri/2 (Arts. 14.7.5.3.3, 14.7.5.4)   [calc change]
- **Request:** engineer decision 2026-12-01 ("Yes apply where it should be"). AASHTO LRFD 10th Ed. (2024) defines n as the interior layers, which "may be increased by one-half" for each exterior layer whose thickness is **equal to or greater than** one-half an interior layer in Art. 14.7.5.3.3 (Method B rotation shear strain Eq. 14.7.5.3.3-6 and the hydrostatic Eqs. 14.7.5.3.3-11 to -15), Art. 14.7.5.4 (restraint, Eq. 14.7.5.4-1) and Art. 14.7.6.1 (Method A S²/n, #1794); the where-list of Art. 14.7.6.3.6 repeats the definition with "**more than** one-half", but no Method A check in this app uses that n (the stability limit is on the total thickness; the laminate count and h_rt are physical counts), so nothing changes there. Exterior layers are bonded on one face only: with external plates bonded top and bottom (`tog.bonded`) the covers are bonded on both faces and nothing is added.
- **Where (to re-apply by hand):**
  1. `computeEDM()`, before `const gr_st=`: `const cvB=+g.cover, cqB=(S.method==="B"&&!isPlain()&&!tg.bonded&&cvB>0&&cvB>=hri/2-1e-9), nB=n+(cqB?1:0);` and `R.nB` (non-enumerable, display only). Before / after: `gr_st=Dr*(Bdim/hri)²*(thSt/n)` → `/nB`; `gr_cy` `/n` → `/nB`; `grW_st` `(thTransW/n)` → `/nB`; restraint `lhs=thS/n` → `thS/nB`; hydrostatic `al=r.epsA*n/(Sf*r.thS)` → `*nB`, `sh=…*(r.thS/n)*Ca` → `/nB`. Unchanged: h_rt, stability, deflection, laminate count, the pre-2009 informational uplift (older-edition form: n = n_int, with a note on screen and in the Report).
  2. Worked (§6): new `nBEq(R)` block "n for the Method B equations" on the Method B panel (n_int; top and bottom cover vs h_ri/2, qualifies / does not qualify / bonded; n = 4 + 0.5 + 0.5 = 5.0); `nBt(R)` in the γ_r, restraint and hydrostatic substitutions; Report topic `rot` steps `nint`, `cov`, `n`, and n in the γ_r, θ_s/n, α and σ_hyd steps; the restraint note on n rewritten.
- **Check cases (made up), owner AASHTO (θ_tol 0.005, limit 5.0), h_ri 0.375, 4 interior layers, covers 0.25 (≥ 0.1875: n 4 → 5), θ_LL 0.0154, seat slope 0.005, P_DL 80, P_LL 55, Method B:**
  - Circular D 13 (S = 8.667): γ_r,st = 0.375(34.667)²(0.0100/n) = 1.127 → **0.901**; γ_r,cy = 1.735 → **1.388**; combined 5.465 / 5.0 = **1.093 → 0.926**; restraint θ_s/n = 0.03695/n = 0.00924 → 0.00739 vs 3ε_a/S_i = 0.00693: **1.333 → 1.067**. γ_a, stability, shear, laminate unchanged (0.171, 0.195, 0.350).
  - Rectangular 14 × 22 (S = 11.407): γ_r,st 1.742 → 1.394; γ_r,cy 2.683 → 2.146; γ_r,W 2.151 → 1.721; combined 7.129 / 5.0 = **1.426 → 1.168**; restraint 0.00924 → 0.00739 vs 0.00131: **7.055 → 5.644**.
- **Unchanged:** Method A and plain pads: `computeEDM()` result JSON identical to claude/edm-owner in 28 of 28 made-up cases (circular / rectangular Method A, plain Method A / B, 7 geometries); Method B with covers < h_ri/2 identical (2 cases); every other Method B case differs only through n.
- **Tests:** new `tests/smoke/edm-method-b-n.mjs`; `tests/smoke/edm-owner.mjs` expected γ_r values for n = 5 / 6 (were n = 4 / 5); `tests/smoke/project-library.mjs` edm seed project set to Method A (its results do not change; Method B results now change by design). **Saved data:** none.
- **Open item:** with bonded external plates, whether the covers (bonded on both faces) should count as interior layers; here they add nothing (conservative).

## 2026-12-02 — PR: claude/edm-assembly (EDSP / EDAB / EDAS / EDRH; merged straight to main) — sole plate, bevel and weld checks; anchor bolt load summary; bearing assembly elevation; rotation helper pop-up; retitled "Bearing Assembly Design Module"   [calc change, options off by default]
- **Request:** engineer 2026-12-02 (voice): "add the sole plate check and … a graphic showing an elevation view of the whole bearing assembly with the beveled sole plate … do the weld check"; anchor bolts "I don't think we need to do any of the concrete checks … maybe we just summarize what the loads are"; "a helper to help calculate the rotations … a new pop-up window … those results get populated back into the main app"; the live load option and "all of these should allow for overrides". Auto design held off.
- **Unchanged with the options off (every existing project):** jsdom probe, origin/main (14332aa7) vs branch, 10 cases (default; owner MassDOT / RIDOT / CTDOT / AASHTO; Method A; plain; circular; MassDOT with θ_pg 0.02, θ_DL 0.003, θ_c 0.005; RIDOT Method A θ_pg 0.012): hash of `computeEDM()` rot, dash, warn, σ_s, n, H_bu identical in 10 of 10; hash of the whole `edrModel()` JSON identical in 10 of 10 once the title text is masked. New state `sole.on`, `anch.on` false and every `rh.*Mode` "none" by default and in older saves (`migrate()` adds "sole", "anch", "rh").
- **Where (to re-apply by hand):**
  1. `defaultState()`: `sole:{…}`, `anch:{…}`, `rh:{…}` (comments give each field); `migrate()` key list `+ "sole","anch","rh"`. New constants `EDM_SOLE_OWN` (owner minimum thickness), `EDM_SOLE_GR` (M270 Gr 36 / 50 / 50W F_y, F_u).
  2. `computeEDM()`: `thLongStaticAll` (the old sum); with `sole.on` the bevel object `R.rot.bev` (non-enumerable): β_req = Σ|components ticked|, β = β_req (auto), 0 (flat, or MassDOT auto with β_req < 0.010, §3.5.7.6) or entered; θ_long,st = Σ|components not ticked| + |β_req − β| (else the old sum, unchanged). The L1 warning (permanent inclination > 0.010) is not raised when β > 0. Dashboard items soleBev, soleT, solePl, soleM, soleV, weld, weldD (sole.on) and anch (info, anch.on) from the new `edmSoleH()`, `edmSole()`, `edmAnch()`.
  3. Inputs: panels I-8 "Sole Plate, Bevel & Weld" and I-9 "Anchor Bolt Loads" on a new "Assembly" input tab; I-4 gets the "Rotation helper…" button and the note `#rhNote`.
  4. Output: Design Checks 2.2 `renderSole()` and 2.3 `renderAnch()` (worked: symbolic → substituted → result with article); Rotation tab `bevEq()` and `edmRhEq()`; Geometry tab 1.2 "Bearing Assembly Elevation" (`edmAsmSvg()`, `drawAsm()`, caption `edmAsmCap()`; bevel slope exaggerated and stated); Assumptions panel 5.2 lists the tool's assumptions for the options in use (`edmAsmAssum()`).
  5. Report (`edrModel()`): §2 input tables (I-8, I-9) and the elevation figure; §4 the static rotation after the bevel (θ_perm, β_req, β, θ_long,st) and the rotation helper topic (computed, override, later I-4 edit); §5 subsection "Sole plate, weld and anchor bolts" (`edmAsmReport()`; summary table links); §7 the tool assumptions; References `edmAsmRefs()`; code line adds "14.8" when on.
  6. Retitle: `<title>`, `.apptitle`, the header comment, the Report title and footer, the project-bar and cloud labels → "Bearing Assembly Design Module" / "Bearing Assembly Design". **Unchanged on purpose:** the file name, the storage keys `edm_v1_*`, the hand-off ids, the cloud tool id `elastomeric-bearing`, the hand-off producer name `TOOL` ('Elastomeric Bearing Design Module', read by other apps). Not changed here (shared / other files): the `tools.html` card and `shared/project-registry.js` label still read "Elastomeric Bearing Design".
- **Provisions:** AASHTO LRFD 10th Ed. 14.8.1, 14.8.2 / C14.8.2, 14.8.3.1, 14.8.3.2; 6.5.4.2; 6.7.3 (0.3125 in); 6.12.2.2.7 (M_n = F_y Z, Z = t²/4); 6.13.3.2.4 (0.6φ_e2F_EXX·0.707w; φ_vu0.58F_u w), Table 6.13.3.4-1, 6.13.3.4, 6.13.3.5; 6.13.5.3; 3.10.9.2 (not in the reference copy here: the 0.15 / 0.25 basis follows the repository's substructure loading app, flagged verify). MassDOT Bridge Manual (Hundredth Anniversary Ed.) Part I §3.5.7.6, §3.5.7.7, §3.5.7.11, §3.4.1.1, §3.5.6.2, §3.5.6.3, Figs. 3.5.7-2 to 3.5.7-4; Part II Dwgs 14.1.1 to 14.1.4 (1½ in at the centreline, ¾ in at the thin end; 5/16 in fillets both sides). RIDOT BDM (April 2026) §14.4.4 and CTDOT BDM (2024) / BRSDM Vol. 2 §14.8.3.1: no sole plate minimum found, AASHTO 6.7.3 used (verify).
- **Check case (made up; `tests/smoke/edm-assembly.mjs`):** default circular pad D 16, P_DL 80, P_LL 55, MassDOT, θ_pg 0.02, θ_DL 0.003, θ_c 0.005, θ_LL 0.004, seat 0.01, b_f 12, t_CL 1.5: β_req = 0.028, θ_long,st 0.038 → 0.010 (seat only); t_thin = 1.5 − 0.028·18/2 = 1.248; P_u = 196.25, σ_u = 0.976 ksi, a = 2, t = 1.276: M_u 1.952 vs φM_n 20.352 (D/C 0.096), V_u 1.952 vs 37.004; welds 2·17.5·7.4235 = 259.8 kip vs H_u 3.70 (D/C 0.014); anchors Zone 1 0.15·80 = 12 kip → 6 kip per bolt. Helper: L 100 ft, E 29000: elevations 100 / 102 → θ_pg 0.0200; w 1.2 kip/ft, I 30000 → θ_DL 0.00828 (override 0.0042 used); camber 1.25 in → 3.2·1.25/1200 = 0.00333; M 1000 kip-ft, I_c 60000, k 3 → 0.00276.
- **How verified:** no browser could be installed in this workspace (Playwright downloads are disabled), so the smokes were run through a jsdom stand-in of `openPage`: `edm-assembly.mjs` 5 of 5 groups pass; `edm-method-b-n.mjs` and `edm-schematic.mjs` pass; `edm-method-a-s2n.mjs` and `edm-owner.mjs` stop at the same jsdom-only assertion on origin/main and on the branch (cross-realm array equality, stored owner), so they could not be judged here. `tests/check-syntax.mjs`: all scripts pass. The elevation SVG parses as XML (one value per attribute). Re-run the Playwright smokes where Chromium is available.
- **Saved data (§5):** new keys `sole`, `anch`, `rh` added by `migrate()` with the options off; nothing renamed.
- **Open items (to the engineer):** (a) CTDOT and RIDOT minimum sole plate thickness — answered 2026-12-02: ¾ in (entry below); (b) whether the seat slope belongs in the bevel (default off); (c) the load factor on H_bu for the welds (γ_H default 1.0) and DW at 1.5; (d) a bolt-steel check (6.13.2) — not added; (e) the 3.10.9.2 text and γ_EQ (default 0); the abutment app's MassDOT 0.10(DC+DW) note; (f) RIDOT / CTDOT bolted or vulcanized top plate versus welding (CTDOT discourages field welding); (g) rotations are added as magnitudes, while MassDOT Figs. 3.5.7-2 to 3.5.7-4 subtract the camber (conservative here).

## 2026-12-02 — sole plate minimum thickness ¾ in (EDSP-a; merged straight to main)   [calc change, sole plate option only]
- **Request:** engineer 2026-12-02, answering open item (a): "We should use 3/4 in min". AASHTO 14.8.2 (tapered plates) gives no thickness, so the value is the engineer's decision; AASHTO 6.7.3 (0.3125 in) stays the floor.
- **Where:** `EDM_SOLE_OWN`: RIDOT, CTDOT and AASHTO `end` 0 → 0.75 (thin end; a flat plate is all thin end), sources reworded, "verify" dropped; MassDOT unchanged (1½ in at the centreline, ¾ in at the thin end, Part II Dwg 14.1.3). `edmSole()`: an entered thin-end minimum (`sole.tMinEnd` > 0) now replaces the default instead of only raising it, never below 0.3125 in; `tmin.ref` reads "engineer's ¾ in minimum", "MassDOT Part II Dwg 14.1.3" or "entered minimum; 6.7.3". Input label, worked-step note ("override, used"), Report step and the RIDOT / CTDOT reference rows reworded.
- **Unchanged:** every result with the sole plate option off (the option is new today, so no saved project uses it); MassDOT with no entered minimum.
- **Tests:** `tests/smoke/edm-assembly.mjs` adds the minimum by owner, an entered 0.5 in (used) and 0.25 in (floored at 0.3125); jsdom stand-in 6 of 6 groups; CTDOT with an entered minimum renders with no KaTeX errors; `check-syntax` passes.


## 2026-12-03 — PR: claude/edm-select-fix (EDSEL) — every dropdown changed nothing since EDSP (2026-12-02)   [bug fix; no formula changes]
- **Problem:** found by CI on main (`tests/smoke/edm-owner.mjs` line 56, logged in pending since 2026-12-02 without a cause). In the `change` handler of the select inputs, commit e4f7764 (EDSP, sole plate / anchor bolts) lengthened the `strPaths` list and the line's own declaration of `v` ended up inside the trailing comment, so `setPath(S, p, v)` had no `v`: no select (design method, pad type, sole plate grades, bevel, sole plate height source, anchor bolt seismic mode, and every numeric select) changed the project. The page showed the new choice while every result kept the old one: e.g. Method B chosen, results still Method A.
- **Where:** the second `document.addEventListener("change", …)` of the events block, anchor `const strPaths=["padType","method","sole.grade"`.
- **Before:** `  const strPaths=["padType","method","sole.grade","sole.fgrade","sole.bevMode","sole.hSrc","anch.eqMode"];   // EDSP: string selects const v=(raw!==""&&!isNaN(num)&&!strPaths.includes(p))?num:raw;`
- **After:** the same `strPaths` line ending at `// EDSP: string selects`, then `  const v=(raw!==""&&!isNaN(num)&&!strPaths.includes(p))?num:raw;` on its own line (the expression of the version before EDSP, e4f7764~1: `const v=(raw!==""&&!isNaN(num)&&!strPaths.includes(p))?num:raw;`).
- **Governing provision:** none (input handling). No formula, factor or reference changes; each select again sets what it shows.
- **Check case:** owner RIDOT, steel-reinforced pad, choose Method B: before, S.method stayed "A" (no RIDOT Method A warning, Method A results); after, S.method = "B", the warning "RIDOT: Method A is required …" and γ_r,st = 0.375 (13/0.375)² 0.01 / 5 worked with θ_st = 0.005 + 0.005 (edm-owner.mjs step 3).
- **How verified:** smokes edm-owner (7, failed before at line 56), edm-assembly, edm-method-a-s2n, edm-method-b-n, edm-schematic, decimal-entry, project-library, ps-bridge-bearing, steel-bridge-bearing; engine psbridge-switchover; `node tests/check-syntax.mjs`.
- **Saved data:** unchanged. A project saved since 2026-12-02 keeps the values it had (the selects did not change them).

## 2026-12-08 — EDPDF: Report tab "Save PDF" — the calculation report as a bookmarked PDF (shared/report-pdf.js, as Steel and PS Bridge PDFX, Base Plate BPPDF, Section Property SPPDF; note from the steel-bridge chat, 2026-12-08)   [display only; no computed result changes]
- **Where (`elastomeric_design_module.html`):**
  1. Script tags: after `<script src="shared/report.js"></script>` added `<script src="shared/report-pdf.js"></script>` (jsPDF 2.5.1, svg2pdf.js 2.2.3, MathJax 3.2.2 and the fonts are loaded by that file on the first click only, pinned there; libraries approved for the report PDF 2026-11-30; no new library).
  2. `edrRender()`, after `EDR.api=SharedReport.mount(T,M,{closed:EDR.closed,onGoto:edrGoto}); EDR.doc=EDR.api.doc;`: `if(window.SharedReportPdf) SharedReportPdf.attach(T,M,{file:(String((S.proj&&S.proj.name)||"").trim()||"bearing_assembly")+"-report"});` — a "Save PDF" button in the report bar after Print report.
  3. The EDRP header comment notes it.
- **Judgment call:** Print report (report bar and toolbar "Print / PDF Report") and Ctrl+P are kept, as Base Plate and Section Property (nothing removed). No note in the tool (output format only, no engineering meaning).
- **What it writes:** the Report tab's model (same § numbering): cover, Contents with page numbers, bookmarks of the § sections and subsections, "see §" links, the worked steps set by MathJax.
- **Not applicable (same note, drawing items LDRA, DIM16, LDRO, SFIL, SBTB, SBSEL):** this tool has no DXF export, no drawing sheets and no title block; its two figures (pad schematic, assembly elevation) are on-screen SVG with tick-mark dimensions of input values, so the `shared/dxf.js` options do not apply. Nothing changed.
- **Governing provision:** none (output format).
- **Check case (default project "Example Bearing"):** Save PDF → `Example Bearing-report.pdf`, 12 pages, 144 equations (all set by MathJax), outline 7 sections / 17 subsections, PageMode UseOutlines; with Method B and the sole plate and anchor bolt options on: 16 pages, 217 equations, 21 subsections. No font warning in either.
- **How verified:** `node tests/smoke/edm-report-pdf.mjs` and `--all` (new: the button after Print report, no library loaded before use, the download, the outline = the § sections in order with every subsection, each bookmark's page holds its title, no font warning, no console errors).
- **Saved data (§5):** none (no key; report-pdf.js writes none). **Other copies:** none.

## 2026-12-08 — EDPUB: verification against published worked examples (test only; pending item "Verification against published worked examples")   [test and notes only; no computed result changes]
- **What:** new smoke `tests/smoke/edm-published.mjs` runs `computeEDM()` (through `recalc()`) on two published examples and pins the intermediate and final values: FHWA-NHI-15-058 (2015, AASHTO LRFD 7th Ed.) Steel Design Example, Design Step 6 (Method A, 14 × 15 in pad, 8 × 0.375 in layers, P_DL 78.4 / P_LL 110.4 kip) and Prestressed Design Example, Design Step 6.1 (Method B, 7.5 × 24 in pad, 2 × 0.5 in layers, P_DL 160.6 / P_LL 129.9 kip). Numbers only, with the step and page; no text copied.
- **Where:** no tool code changed. `pending/elastomeric_design_module.md`: the verification note replaced by the comparison summary, one **[CALC]** note (cover layers left out of the compressive deflection sum, Eq. 14.7.5.3.6-1) and one note for awareness (θ_tol about W on a wide rectangular pad).
- **Governing provision:** AASHTO LRFD 10th Ed. Arts. 14.7.5.1, 14.7.5.3.3, 14.7.5.3.4, 14.7.5.3.5, 14.7.5.3.6, 14.7.6.1, 14.7.6.3.2 to 14.7.6.3.7, 3.10.9.2 (the examples: 7th Ed., same equations except the cover limit, 0.7 h_ri → max(0.7 h_ri, 5/16 in)).
- **Check case (A):** S = 14·15/(2·0.375·29) = 9.655 (pub 9.66); n = 8 + ½ + ½ = 9, S²/n = 10.36 (10.4); σ_s = 188.8/210 = 0.899 ksi ≤ 1.25·0.095·9.655 = 1.147 (pub 1.14); h_total = 3.50 + 9·0.1196 = 4.5764 ≤ 4.67 in; h_s = 3·0.375·0.899/50 = 0.0202, 2·0.375·0.526/24 = 0.0164 in; H_EQ = 0.15·78.4 = 11.76 kip (11.8). Differences explained: δ_L 0.0371 (app, Eq. C14.7.5.3.6-1, interior layers) vs 0.086 in (chart, with covers).
- **Check case (B):** S = 7.5·24/(2·0.5·31.5) = 5.714; γ_a,st = 1.4·0.8922/(0.150·5.714) = 1.457 (pub 1.45); γ_a,cy = 1.179 (1.18); γ_r,st = 0.5·15²·0.005/2 = 0.2813 (0.281); γ_r,cy = 0.0531; combined about L = 3.894 (3.89); A 0.301, B 0.321, A − B < 0 stable; h_s 0.0672 / 0.0301 in; total height 1.86 in. Difference explained: θ_tol about W (EDOW) gives γ_r = 2.88 and 6.40 > 5.0 (app FAIL; the example checks L only).
- **How verified:** `node tests/smoke/edm-published.mjs` (5 groups, 0 console errors).
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-08 — EDCOV: compressive deflection sums every elastomer layer, the two cover layers included (pending [CALC] note of the EDPUB verification run; engineer decision 2026-12-08)   [§4: computed δ_L, δ_d, δ_lt change for steel-reinforced pads]
- **Problem:** `computeEDM` summed ε·h_ri over the n internal layers only (anchor `hEl=isPlain()?hri:n*hri`). Eqs. 14.7.5.3.6-1 / -2 sum ε_i·h_ri over every elastomer layer, so the two cover layers were left out and δ_L, δ_d, δ_lt were low (unconservative, about +7 % in the check case). The Method A 0.09 limit (14.7.6.3.3) is per internal layer and is unchanged.
- **Where:** `computeEDM`, compressive deflection block, anchor `hEl=isPlain()?hri:n*hri`; worked lines `deflEq` (Design Checks tab) and the report topic `defl` in `edrModel` (anchor `w.add({id:"dL",label:"Instantaneous LL deflection"`).
- **Before:**
  `    const dL=eL*hEl, dD=eD*hEl, dLT=dD+acr*dD;`
  `    R.defl={Gd,f,k,eL,eD,eTL,hEl,dL,dD,acr,dLT,dcA:eTL/0.09,dLLmax:Math.max(0,+tg.dLLmax||0),dLTmax:Math.max(0,+tg.dLTmax||0)}; }`
- **After:**
  `    const c=isPlain()?0:Math.max(0,+g.cover||0), nC=c>0?2:0, Sc=c>0?(isCirc()?(+g.D)/(4*c):planL*planW/(2*c*(planL+planW))):0,   // EDCOV: cover layers`
  `      kc=c>0?4.8*Gd*Sc*Sc:0, eLc=c>0?sigLL/kc:0, eDc=c>0?sigDL/kc:0;`
  `    const dL=eL*hEl+nC*eLc*c, dD=eD*hEl+nC*eDc*c, dLT=dD+acr*dD;`
  `    R.defl={Gd,f,k,eL,eD,eTL,hEl,c,nC,Sc,kc,eLc,eDc,dL,dD,acr,dLT,dcA:eTL/0.09,dLLmax:Math.max(0,+tg.dLLmax||0),dLTmax:Math.max(0,+tg.dLTmax||0)}; }`
  Each cover layer has its own shape factor S_c (Eq. 14.7.5.1-1 with h = c; circular D/(4c)) and strain ε_c = σ/(4.8 G S_c²) (Eq. C14.7.5.3.6-1, same G as the internal layers). Plain pads (one layer, PEP × 3) are unchanged; a cover of 0 adds nothing.
- **Display:** `deflEq` adds the line S_c = LW/(2c(L+W)) = … , 4.8 G S_c² = … , ε_L,c, ε_d,c, and δ_L / δ_d as ε n h_ri + 2 ε_c c with values; the note "cover layers not counted" now reads "every elastomer layer … the n internal layers plus the two cover layers". The report topic adds steps Sc, kc, eLc, eDc and the two-term δ_L / δ_d (plain pad: the old one-term steps).
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 14.7.5.3.6, Eqs. 14.7.5.3.6-1 / -2 (sum over the ith elastomer layer); Art. 14.7.5.1, Eq. 14.7.5.1-1 (shape factor of a layer); Eq. C14.7.5.3.6-1 (layer strain).
- **Check case (FHWA-NHI-15-058 steel example, Design Step 6; `tests/smoke/edm-published.mjs` [A]):** 14 × 15 pad, 8 × 0.375 in layers, covers 0.25 in, G 0.095 ksi, σ_L 0.526, σ_d 0.373 ksi, a_cr 0.25. S = 210/(2·0.375·29) = 9.655, 4.8·0.095·9.655² = 42.51 ksi, ε_L = 0.01237, ε_d = 0.00877. S_c = 210/(2·0.25·29) = 14.48, 4.8·0.095·14.48² = 95.65 ksi, ε_L,c = 0.00550, ε_d,c = 0.00390.
  Before: δ_L = 0.01237·3.00 = 0.0371 in; δ_d = 0.0263; δ_lt = 0.0329 in.
  After: δ_L = 0.0371 + 2·0.00550·0.25 = 0.0398 in; δ_d = 0.0263 + 2·0.00390·0.25 = 0.0283 in; δ_lt = 1.25·0.0283 = 0.0354 in. ε(DL+LL) per internal layer 0.0211 ≤ 0.09 unchanged. (The example sums the same layers with chart strains: 0.086 / 0.052 in.)
- **How verified:** `node tests/smoke/edm-published.mjs` (pins S_c, n_C = 2, δ_L by hand and 0.0398 / 0.0283 / 0.0354); smokes edm-assembly, edm-schematic, edm-method-b-n, edm-method-a-s2n, edm-owner, edm-report-pdf, ps-bridge-bearing, steel-bridge-bearing, decimal-entry, project-library; a browser check of the Design Checks and Report tabs for rectangular A / B, circular A and plain pads (0 KaTeX errors, plain pad unchanged); `node tests/check-syntax.mjs`.
- **Saved data (§5):** none. **Other copies:** none. Pending log: the [CALC] note closed.

## 2026-12-13 — PR: claude/a1213-popout-b4 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/elastomeric_design_module.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>Bearing Assembly Design Module (EDM)</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `migrate(); buildInputs(); recalc();` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if(window.SharedPopout){SharedPopout.tabs({bar:'#tabbar',tab:'.tab[data-tab]'});
         SharedPopout.init({tool:'Bearing Assembly Design Module',keys:[AUTOSAVE],hide:'#inputPanel,.wrap>.toolbar',banner:{before:document.querySelector('.layout')}});}
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel and the toolbar (#inputPanel, .wrap > .toolbar) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave edm_v1_autosave changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/elastomeric-popout.mjs`: an arrow after every output tab; the Design Checks window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-13 — EL-1: owner AASHTO / CTDOT: the 0.005 rad allowance about W only when a transverse design rotation is entered (engineer decision 2026-12-13, pending note of EDPUB)   [§4: γ_r about W, combined strain about W, Method B restraint θ_s about W and the Method A uplift about W change for rectangular pads with θ_t = 0]
- **Problem:** since EDOW (2026-12-01), every owner except MassDOT added θ_tol about the W axis of a rectangular pad, also when no transverse rotation was entered, so a wide pad (FHWA-NHI-15-058 prestressed example, Design Step 6.1, 7.5 × 24 in) failed the combined strain about W (6.40 > 5.0) where the published example passes it about L (3.89).
- **Rule (engineer):** AASHTO LRFD 10th Ed. Art. 14.4.2.1 adds the 0.005 rad allowance for uncertainties to the service rotation and names no axis. The allowance is always added about L, and about W only when a non-zero transverse design rotation θ_t is entered. Applied to owner **AASHTO** and to owner **CTDOT** (its θ_tol default is AASHTO Art. 14.4.2.1, the CTDOT BRSDM being silent, so the same rule is meant). **Unchanged:** RIDOT (BDM §14.2.2 requires the 0.005 rad allowance in the maximum service rotation "regardless" of a smaller justified value, and names no axis: kept about both axes, the conservative reading, as before); MassDOT (θ_tol 0.03 added once, to the resultant, §3.5.7.6: θ_tol,W = 0 as before); projects saved before the owner selector ("as saved"): unchanged.
- **Where:** `computeEDM`, anchor `const tolW=resOnce?0:`.
- **Before:**
  `  const tolW=resOnce?0:Math.max(0,+tg.rotTol||0);`
- **After:**
  `  const wTransOnly=(ownRot==="AASHTO"||ownRot==="CTDOT");`
  `  const tolW=resOnce?0:(wTransOnly&&!(thTrans>0))?0:Math.max(0,+tg.rotTol||0);`
  plus `R.rot.wTransOnly` (non-enumerable, display only). θ_t,W = θ_t + θ_tol,W then feeds γ_r,st,W, the combined strain about W, the Method B restraint check (θ_s about W) and the Method A uplift about W, as before.
- **Display (§6):** new `edmTolWNote(R,html)` states the rule with the entered θ_t in the Design Checks rotation note (anchor `"rot")}` of the combined-strain block) and in the report's combined-strain note (anchor `edmTolWNote(R,false)`); the report step "Transverse rotation used about W" note names the rule. RIDOT's note says BDM §14.2.2 keeps it about both axes.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 14.4.2.1 (allowance for uncertainties); Art. 14.7.5.3.3 (Eqs. 14.7.5.3.3-1, -10 to -12, γ_r about each axis); RIDOT BDM (April 2026) §14.2.2; MassDOT Part I §3.5.7.6.
- **Check case (FHWA-NHI-15-058 prestressed example, Design Step 6.1, owner AASHTO, ±15 % G tolerance set to 0; `tests/smoke/edm-published.mjs` [B]):** L 7.5 × W 24 in, 2 × 0.5 in layers (n = 2, bonded covers), G 0.150, σ_st 0.892, σ_cy 0.722 ksi, θ_st = 0 + 0.005, θ_cy 0.000944, θ_t = 0. γ_a,st = 1.4535, γ_a,cy = 1.1813, γ_r,st,L = 0.281, γ_r,cy = 0.0531, combined L = 3.89.
  Before: θ_t,W = 0 + 0.005 = 0.005; γ_r,st,W = 0.5·(24/0.5)²·0.005/2 = 2.88; combined W = 1.4535 + 2.88 + 1.75·1.1813 = 6.40 > 5.0 → **FAIL** (W governs).
  After: θ_t,W = 0 (θ_t = 0); γ_r,st,W = 0; combined W = 1.4535 + 1.75·1.1813 = 3.52; governing combined = 3.89 (L) ≤ 5.0 → **OK**, as the example.
  Same pad with θ_t = 0.001 rad entered: θ_t,W = 0.001 + 0.005 = 0.006; γ_r,st,W = 0.5·48²·0.006/2 = 3.456; combined W = 1.4535 + 3.456 + 2.067 = 6.98 > 5.0 (FAIL; unchanged from before).
- **How verified:** `node tests/smoke/edm-published.mjs` (pins θ_tol,W = 0, γ_r,W = 0, combined W 3.52 by hand, PASS; and the θ_t = 0.001 run); smokes edm-owner, edm-method-b-n, edm-method-a-s2n, edm-assembly, edm-report-pdf, edm-schematic, steel-bridge-bearing, ps-bridge-bearing; `node tests/check-syntax.mjs`. Circular, plain and MassDOT pads: unchanged (tolW not used, or 0 as before).
- **Saved data (§5):** none (no key or format change; `wTransOnly` is not enumerable, so the rotation JSON is unchanged). **Other copies:** none.

## 2026-12-22 — PCLN: pending-log clean-up   [docs only; no tool code, result or saved data changes]
- **Why:** notes closed on 2026-12-13 had come back into `pending/elastomeric_design_module.md` when a merge script kept both sides of the pending-log conflicts. Each was checked against the code and this log, and the ones that are done were deleted. Details that were only in the deleted notes are kept here.
- **Closed:** verification against published worked examples (X-4, engineer 2026-12-13; EDPUB), the 0.005 rad about W question (EL-1, #2059), output pop-out windows (OPOP, #2065).
- **EDPUB, details from the deleted note:** (A) δ_L 0.040 in (app, linear Eq. C14.7.5.3.6-1, covers included since EDCOV) vs 0.086 in from the example's design chart: both methods are allowed and diverge for S > 6; cover limit 0.3125 in (10th Ed.) vs 0.26 in (7th Ed.). (B) the app's ±15 % G tolerance was set to 0 to compare (default: γ_a,st 1.71 vs 1.45); since EL-1 the pad passes about L (3.89) as published. Not compared: the 2003 prestressed example's pre-2009 Method B (superseded by (B)).

## 2026-12-22 — EDEQ: seismic connection force of the anchor bolt summary: 3.10.9.2 checked, and the note no longer calls it valid in either direction   [text only; no computed result changes]
- **Checked against AASHTO LRFD 10th Ed. (2024) Art. 3.10.9.2 (pp. 3-77, 3-78):** k = 0.15 where A_s < 0.05 and 0.25 at every other Zone 1 site, times the vertical reaction from the tributary permanent load and the live load assumed during the earthquake. The code is right; "verify" is removed from the citation (`edmAnch`, report step `He`, references).
- **Problem found:** the note said the force applies "in either horizontal direction". It doesn't. The article takes this bearing's permanent reaction for the **transverse** restraint. **Longitudinally**, the line of fixed bearings carries the total permanent load of the uninterrupted superstructure segment. The computed H_EQ is therefore too low for a longitudinal check at a fixed line (unconservative if read that way).
- **Where / after:** the "Extreme event" note of the anchor bolt card, the "Anchor bolts" item of the report assumptions, the hint of A_s and the two choices of "Extreme event horizontal force" now say so: the Zone 1 choice is the transverse force; the longitudinal force at fixed bearings is entered as H_EQ = k × the segment's permanent load ÷ the bearings of the fixed line.
- **Example (hand):** simple span, 5 girders, P_DL 78.4 kip at each bearing, A_s 0.04 (k 0.15). Transverse per bearing: 0.15 × 78.4 = 11.76 kip (what the tool computes). Longitudinal per fixed bearing: 0.15 × (2 × 5 × 78.4) / 5 = 23.52 kip, twice as much.
- **Not built (for the engineer):** an optional input for the segment's permanent load, so the tool computes the longitudinal force too. Bridge Substructure Loading already does this (Z1F).
- **How verified:** `node tests/check-syntax.mjs`; `git diff` shows strings only. **Saved data (§5):** none. **Other copies:** none.

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `elastomeric_design_module.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({tool:'Bearing Assembly Design Module',keys:[AUTOSAVE],hide:'#inputPanel,.wrap>.toolbar',banner:{before:document.querySelector('.layout')}});}
     ```
- **After:**
     ```
     SharedPopout.init({tool:'Bearing Assembly Design Module',keys:[AUTOSAVE],hide:'.wrap>header,.wrap>.toolbar,#edmSumCol,#dashboard,#inputPanel',css:'html.spPop .layout>#outputPanel{width:100%!important}',banner:{before:document.querySelector('.layout')}});}
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header, the design summary column (#edmSumCol) and card (#dashboard). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The output panel takes the whole width (`css`; it was 53 % of a 1200 px window). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/elastomeric-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
