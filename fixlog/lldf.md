# Fix log — lldf.html

Governing basis used for fixes: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Art. 4.6.2.2 / 3.6.1.1.2 (the provisions touched here, Tables 4.6.2.2.2d-1, 4.6.2.2.2e-1, 4.6.2.2.3b-1, 4.6.2.2.3c-1, Art. 4.6.2.2.2d and C3.6.1.1.2, are unchanged in substance from the 9th Ed. that the tool was written against). MassDOT Bridge Manual §3.5.3 for the dead-load "two adjacent beams" option.

## 2026-10-04 — PR: claude/fix-lldf (PR #10: https://github.com/mlococo88/All-Structural/pull/10)

Check cases below were run in Node by extracting the engine (`/* ---------- formatting helpers` … end of `computeBridge`) from the old file (origin/main) and the new file and calling `computeBridge` with the same inputs. The full page was also loaded in jsdom (no console errors). Unless stated, the inputs are the fresh-page defaults: 1 span L = 120 ft, t_s = 8 in, 5 beams at 9.75 ft, overhangs 4.0 ft, railing face 1.5 ft from the deck edge (d_e = 2.5 ft), I = 260,730 in⁴, A = 789 in², e_g = 35.5 in, n = 1, no skew.

### F1. Exterior-girder fatigue DF ignored the rigid-section method   [calc change] [more conservative]
- **Where:** function `memberDF`, beam-slab (a/e/k) exterior branch (≈ line 1845). Anchor text: `const rig1=(rig.trials&&rig.trials.length)?rig.trials[0].g:0`
- **Problem:** fatigue DF for exterior a/e/k girders was the one-lane lever rule ÷ 1.2 only. Art. 4.6.2.2.2d says the exterior DF shall not be taken less than the rigid cross-section value; the one-lane rigid value (`rig.trials[0].g`, includes m = 1.2) was computed but not used for fatigue. Strength DFs already used `rig.g` (max over all lane counts), so only fatigue changes. The rigid check is also applied to shear in this tool (strength `shrExt2` uses `rig.g`), so the same max is applied to fatigue shear.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 4.6.2.2.2d (and Eq. C4.6.2.2.2d-1); C3.6.1.1.2 (fatigue = one-lane DF ÷ 1.2).
- **Before:**
  ```js
    const base=(momExt1>=momExt2?"lever (1 ln)":(rig.g>mE?"rigid":"e-factor"));
    return {j,label,type,S,de,side,bay,emp,lever1,eM,eV,mE,vE,rig,n3info,tooWide,lvUsed,
      r:{momExt1,momExt2,shrExt1,shrExt2},gM:Math.max(momExt1,momExt2),gV:Math.max(shrExt1,shrExt2),
      fatM:fat(momExt1),fatV:fat(shrExt1),
      method:tooWide?(base==="rigid"?"rigid (S>16)":"lever (S>16)"):base};
  ```
- **After:**
  ```js
    const base=(momExt1>=momExt2?"lever (1 ln)":(rig.g>mE?"rigid":"e-factor"));
    // Fatigue (one truck): the exterior DF may not be less than the rigid-section value
    // (4.6.2.2.2d), so the one-lane basis is the larger of lever rule and rigid method, n_L = 1.
    const rig1=(rig.trials&&rig.trials.length)?rig.trials[0].g:0, fat1=Math.max(l1,rig1);
    const fatOneM=fat1*skew.scfM, fatOneV=fat1*skew.scfV;
    return {j,label,type,S,de,side,bay,emp,lever1,eM,eV,mE,vE,rig,n3info,tooWide,lvUsed,
      r:{momExt1,momExt2,shrExt1,shrExt2},gM:Math.max(momExt1,momExt2),gV:Math.max(shrExt1,shrExt2),
      fatM:fat(fatOneM),fatV:fat(fatOneV),fatOneM,fatOneV,
      fatNote:(rig1>l1+1e-9)?`One-lane basis = rigid method with one lane loaded (${f3(rig1)}), which exceeds the one-lane lever rule (${f3(l1)}); the exterior DF may not be less than the rigid-section value (4.6.2.2.2d)`:"",
      method:tooWide?(base==="rigid"?"rigid (S>16)":"lever (S>16)"):base};
  ```
  And in `memberSteps` → `fatStep` (≈ line 2050), so the derivation shows the value actually used:
  ```js
  // before
    const oneM=(md.r&&(md.r.mom1!=null?md.r.mom1:md.r.momExt1)), oneV=(md.r&&(md.r.shr1!=null?md.r.shr1:md.r.shrExt1));
  // after
    const oneM=md.fatOneM!=null?md.fatOneM:(md.r&&(md.r.mom1!=null?md.r.mom1:md.r.momExt1)), oneV=md.fatOneV!=null?md.fatOneV:(md.r&&(md.r.shr1!=null?md.r.shr1:md.r.shrExt1));
  ```
- **Check case:** defaults but overhangs OL = OR = 0.5 ft (d_e = 0.5 − 1.5 = −1.0 ft). Girders at x = 0, 9.75, 19.5, 29.25, 39 ft; x_c = 19.5, X_ext = 19.5, Σx² = 2(19.5² + 9.75²) = 950.625 ft².
  - Lever, 1 lane: wheels 2 ft from the barrier face = 3.0 ft and 9.0 ft inboard of B1 → R = ½[(9.75−3)/9.75 + (9.75−9)/9.75] = 0.3846; ×1.2 = 0.4615.
  - Rigid, 1 lane: e = (X_ext + d_e) − 5 = 18.5 − 5 = 13.5 ft → R = 1/5 + 19.5×13.5/950.625 = 0.4769; ×1.2 = 0.5723.
  - **Before:** B1/B5 fatigue g_M = g_V = 0.4615/1.2 = **0.3846**. **After:** 0.5723/1.2 = **0.4769** (+24%). Strength g_M = g_V = 0.7077 (rigid, 2 lanes) unchanged.
  - Second case: 6 beams at 8 ft, OL = OR = 2 ft: B1 fatigue 0.4375 → 0.4435.
  - Fresh-page defaults: unchanged (0.7436; lever governs).
- **How verified:** Node run of old vs new engine (above); jsdom page load shows the new note in step 4.x "Fatigue limit state".
- **Other copies of this code:** none known.

### F2. d_e outside its range of applicability, or clamped, without a warning   [display] [no result change]
- **Where:** function `bridgeWarnings` (≈ line 1967). Anchor text: `d_e range of applicability (Tables 4.6.2.2.2d-1 / 4.6.2.2.3b-1)`
- **Problem:** `memberDF` clamps d_e (beam-slab `Math.max(de0,-1.0)`; adjacent box `Math.min(de0,2.0)`; spread box to [0, 4.5]; multicell to [−2.0, 5.0]) and does not check beam-slab d_e > 5.5 ft at all. No warning was shown. Clamping at the upper bound lowers e and is **unconservative**.
- **Governing provision:** AASHTO LRFD 10th Ed. Tables 4.6.2.2.2d-1 and 4.6.2.2.3b-1 (range of applicability columns).
- **Before:** (no code; the `bridgeWarnings` function ended with)
  ```js
  if(p.spans&&p.spans.length>1) warn(`Continuous structure: L = ${f1(p.L)} ft for the selected design region (${p.Ldesc||""}) per Table C4.6.2.2.1-2.`,"info");
  return w;
  ```
- **After:** (clamping behaviour itself is unchanged)
  ```js
  if(p.spans&&p.spans.length>1) warn(`Continuous structure: L = ${f1(p.L)} ft for the selected design region (${p.Ldesc||""}) per Table C4.6.2.2.1-2.`,"info");
  { /* d_e range of applicability (Tables 4.6.2.2.2d-1 / 4.6.2.2.3b-1). memberDF clamps d_e for some
       girder types; say so whenever d_e is outside the range, and say which way the clamp acts. */
    let lo=null,hi=null,clampLo=false,clampHi=false;
    if(BEAM_SLAB.has(p.type)){ lo=-1.0; hi=5.5; clampLo=true; }
    else if(BOX.has(p.type)){ hi=2.0; clampHi=true; }
    else if(p.type==="bc"){ lo=0.0; hi=4.5; clampLo=clampHi=true; }
    else if(p.type==="d"){ lo=-2.0; hi=5.0; clampLo=clampHi=true; }
    if(hi!=null) [["left",geo.deL],["right",geo.deR]].forEach(([nm,de])=>{
      const rng=lo==null?`d_e ≤ ${f1(hi)} ft`:`${f1(lo)} ≤ d_e ≤ ${f1(hi)} ft`;
      const head=`d_e = ${f2(de)} ft at the ${nm} exterior girder is outside the range ${rng} (Tables 4.6.2.2.2d-1 / 4.6.2.2.3b-1). `;
      if(lo!=null&&de<lo-1e-9) warn(head+(clampLo?`d_e = ${f1(lo)} ft is used in the e-factors (clamped up; this raises e).`:`The e-factor equations are extrapolated.`));
      else if(de>hi+1e-9) warn(head+(clampHi?`d_e = ${f1(hi)} ft is used in the e-factors (clamped DOWN; this LOWERS e and the exterior-girder DF, which is unconservative). Check the exterior girder by another method (e.g. lever rule / refined analysis).`:`The e-factor equations are extrapolated beyond their range; check the exterior girder by another method.`));
    });
  }
  ```
  (followed by the F3 block and `return w;`)
- **Check case:** defaults with OL = OR = 8 ft (d_e = 6.5 ft): before, no warning; after, two "warn" notes (left and right). DFs identical before/after (B1 1.3846 / 1.3846 / 1.1538 / 1.1538). Type b/c with OL = 8: warning "clamped DOWN … unconservative".
- **How verified:** Node run; jsdom page shows the notes in the Notes section.
- **Other copies of this code:** none known.

### F3. Skew θ > 60° silently capped   [display] [no result change]
- **Where:** function `bridgeWarnings` (≈ line 1981). Anchor text: `if(p.skew>60 && p.type!=="slab")`
- **Problem:** `skewFactors` uses `thU=Math.min(th,60)` for both moment and shear, without telling the user.
- **Governing provision:** AASHTO LRFD 10th Ed. Table 4.6.2.2.2e-1 (θ ≤ 60°; "if θ > 60° use θ = 60°" for c1), Table 4.6.2.2.3c-1 (0° ≤ θ ≤ 60°).
- **Before:** none (see F2 "Before").
- **After:**
  ```js
  if(p.skew>60 && p.type!=="slab")
    warn(`Skew θ = ${f0(p.skew)}° exceeds the 60° limit of Tables 4.6.2.2.2e-1 / 4.6.2.2.3c-1. θ = 60° is used for BOTH the moment reduction and the shear correction (capped). The table directs θ = 60° for the moment reduction; the shear correction is only defined up to 60°, so the obtuse-corner shear may be understated. Consider a refined analysis (4.6.3).`);
  return w;
  ```
- **Check case:** defaults with skew 65°: DFs identical before/after (B1 g_V 1.1558, B2 g_V 1.2110); after, the warning appears.
- **How verified:** Node + jsdom.
- **Other copies of this code:** none known.

### F4. Lever-rule scan could step over the peak (0.25 ft grid)   [calc change] [more conservative]
- **Where:** function `leverConfig` (≈ line 1752). Anchor text: `R(s) is piecewise linear in s`
- **Problem:** the truck train was only tested at 0.25-ft steps. Peaks occur with a wheel exactly over a girder line or at the end of travel (wheel 2 ft from the far barrier face); either can fall between grid points. The review thought exterior one-lane cases were exact, but the **far-side** (right) exterior girder's governing position is the end of travel, which is not on the grid unless the roadway width happens to fit it. Every miss is unconservative.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 3.6.1.3.1 (wheel 2 ft from the barrier face), C4.6.2.2.1 (lever rule). No change to the method, only the search.
- **Before:**
  ```js
    let best=null;
    for(let s=rw0+2; s<=rw1-2-trainLen+1e-9; s+=0.25){
      let R=0; for(const o of off) R+=0.5*leverContribution(pos,Nb,j,s+o);
      if(!best||R>best.R+1e-9) best={R,s};
    }
    if(!best) return null;
  ```
- **After:**
  ```js
    let best=null;
    for(let s=rw0+2; s<=rw1-2-trainLen+1e-9; s+=0.25){
      let R=0; for(const o of off) R+=0.5*leverContribution(pos,Nb,j,s+o);
      if(!best||R>best.R+1e-9) best={R,s};
    }
    /* R(s) is piecewise linear in s, with kinks only where a wheel crosses a girder line, so its
       maximum is at such a position or at an end of the travel range. Test those exactly too, so
       the 0.25-ft grid above cannot step over the peak. */
    { const sMin=rw0+2, sMax=rw1-2-trainLen, cand=[sMax];
      for(const u of pos) for(const o of off) cand.push(u-o);
      for(const s of cand){
        if(s<sMin-1e-9||s>sMax+1e-9) continue;
        let R=0; for(const o of off) R+=0.5*leverContribution(pos,Nb,j,s+o);
        if(!best||R>best.R+1e-9) best={R,s};
      } }
    if(!best) return null;
  ```
- **Check case:** defaults with OL = OR = 4.1 ft (symmetric bridge). Deck 47.2 ft, roadway edge rw1 = 45.7 ft, end of travel s = 45.7 − 2 − 6 = 37.7 ft; the grid stops at 37.5. B5 at x = 43.1 ft, B4 at 33.35 ft.
  - Before: wheels at 37.5 / 43.5 → R = ½[(37.5−33.35) + (43.5−33.35)]/9.75 = 0.7333; g = 0.8800 (fatigue 0.7333). B1 (left, exact) = 0.9046. Symmetric bridge gave unequal exterior DFs.
  - After: wheels at 37.7 / 43.7 → R = ½(4.35 + 10.35)/9.75 = 0.7538; g = **0.9046** (fatigue 0.7538) = B1. +2.8% on B5.
  - Fresh-page defaults: unchanged.
- **How verified:** Node run old vs new.
- **Other copies of this code:** none known.

### F5. S > 16 ft (and spread box S > 18 ft) lever fallback considered only 1 and 2 trucks   [calc change] [more conservative]
- **Where:** new helper `leverMulti` (after `leverAll`, ≈ line 1779) and its four call sites in `memberDF`. Anchor text: `function leverMulti(p,geo,j)`
- **Problem:** where the lever rule replaces the "2+ lanes" equation, only `leverConfig(…,2)` was used. With wide spacing a third truck (m = 0.85) can fit in two adjacent bays and govern. `leverAll` already tried N = 1..N_L but was used only for the figure.
- **Governing provision:** AASHTO LRFD 10th Ed. Tables 4.6.2.2.2b-1 / 4.6.2.2.3a-1 (lever rule for S out of range), Art. 3.6.1.1.2 (multiple presence 1.20 / 1.00 / 0.85 / 0.65).
- **Before:**
  ```js
  // beam-slab interior
          const lv1=leverConfig(p,geo,j,1), lv2=leverConfig(p,geo,j,2);
  // beam-slab exterior
        const lv2=leverConfig(p,geo,j,2); lvUsed={lv2,eq:{mE,vE}};
  // spread box interior
        if(tooWide){ const lv1=leverConfig(p,geo,j,1),lv2=leverConfig(p,geo,j,2); lvUsed={lv1,lv2};
  // spread box exterior
      if(tooWide){ lv2=leverConfig(p,geo,j,2); mE=lv2?lv2.df:0; vE=lv2?lv2.df:0; }
  ```
- **After:**
  ```js
  /* Governing lever-rule config with two or more trucks (every lane count N = 2..N_L, each with
     its own multiple-presence factor). Used where the lever rule replaces the "2+ lanes" equation. */
  function leverMulti(p,geo,j){
    return leverAll(p,geo,j).cfgs.filter(c=>c.N>=2).reduce((a,b)=>(!a||b.df>a.df)?b:a,null);
  }
  // beam-slab interior
          const lv1=leverConfig(p,geo,j,1), lv2=leverMulti(p,geo,j);   // lv2 = governing of N = 2..N_L trucks
  // beam-slab exterior
        const lv2=leverMulti(p,geo,j); lvUsed={lv2,eq:{mE,vE}};   // governing of N = 2..N_L trucks
  // spread box interior
        if(tooWide){ const lv1=leverConfig(p,geo,j,1),lv2=leverMulti(p,geo,j); lvUsed={lv1,lv2};
  // spread box exterior
      if(tooWide){ lv2=leverMulti(p,geo,j); mE=lv2?lv2.df:0; vE=lv2?lv2.df:0; }
  ```
  Display only, in `memberSteps` (S > 16 step), the truck count is now shown: `(lv2?`\\qquad g_{2+\\,ln}=${f3(lv2.df)}\\ (${lv2.N}\\text{ trucks})`:"")` (was `(lv2?`\\qquad g_{2+\\,ln}=${f3(lv2.df)}`:"")`).
- **Check case:** 5 beams at 17.5 ft, OL = OR = 3 ft, rails 1.5 ft (roadway 73 ft, N_L = 6). Interior B3 at x = 38 ft (neighbours 20.5 and 55.5).
  - 2 trucks: R = 1.4286, m = 1.00 → 1.4286 (old governing value).
  - 3 trucks, wheels 22, 28, 32, 38, 42, 48 ft: contributions 0.0857, 0.4286, 0.6571, 1.0, 0.7714, 0.4286 → R = ½ × 3.3714 = 1.6857; × 0.85 = **1.4329**.
  - Before: B2–B4 g_M = g_V = 1.4286. After: 1.4329 (+0.3%). Exterior B1/B5 unchanged (rigid governs, 1.0783).
  - 4 beams at 17 ft: unchanged (two trucks still govern).
- **How verified:** Node run old vs new, with every `leverConfig` N printed.
- **Other copies of this code:** none known.

### F6. "Two adjacent beams" DL option gave exactly P to the exterior beam for overhang loads   [calc change] [more conservative for the exterior beam; less conservative for the first interior beam]
- **Where:** dead-load module, function `distribute`, arrow `two` (≈ line 3815). Anchor text: `Overhang load: simple-span lever about the first interior beam`
- **Problem:** a load outside the exterior beam (e.g. a railing on the overhang) was given entirely to the exterior beam (P). Simple-span lever action gives P(1 + a/S) to the exterior beam and −P·a/S to the next beam.
- **Governing provision:** statics (simple-span / lever distribution); MassDOT Bridge Manual §3.5.3 offers this option. Only affects loads whose method is set to "Two adjacent beams" (not the default).
- **Before:**
  ```js
        if(xL<=ub[0]) r[0]=P; else if(xL>=ub[N-1]) r[N-1]=P;
  ```
- **After:**
  ```js
        // Overhang load: simple-span lever about the first interior beam — P(1+a/S) on the exterior
        // beam and −P·a/S on the next one (sums to P).
        if(xL<=ub[0]){ const S1=ub[1]-ub[0], a=ub[0]-xL; if(S1>0){ r[0]=P*(1+a/S1); r[1]=-P*a/S1; } else r[0]=P; }
        else if(xL>=ub[N-1]){ const S1=ub[N-1]-ub[N-2], a=xL-ub[N-1]; if(S1>0){ r[N-1]=P*(1+a/S1); r[N-2]=-P*a/S1; } else r[N-1]=P; }
  ```
  Text updated to match: the `mdDistAssume` sentence now reads "…<b>Two adjacent beams</b> (split by position to the beams either side; a load on an overhang is levered about the first interior beam: P(1+a/S) to the exterior beam and −P·a/S to the next)." and the "Distribution rules available to each load" step note now starts "<b>Two adjacent beams</b>, load on an overhang a beyond the exterior beam: R<sub>ext</sub> = P(1 + a/S), R<sub>next</sub> = −P·a/S (simple-span lever about the first interior beam, S = exterior bay). The <b>max[ ]</b> …".
- **Check case:** beams at 4, 13.75, 23.5, 33.25, 43 ft; P = 0.500 klf at x = 1.0 ft (a = 3.0 ft, S = 9.75 ft).
  - Before: B1 = 0.5000, B2 = 0.
  - After: B1 = 0.5 × (1 + 3/9.75) = **0.6538**, B2 = −0.5 × 3/9.75 = **−0.1538** (Σ = 0.500).
  - Right side, x = 45.5 (a = 2.5): B5 0.5000 → 0.6282, B4 0 → −0.1282.
  - Loads between beams and loads exactly on a beam: unchanged.
- **How verified:** the `two` arrow was extracted from both files and run in Node.
- **Other copies of this code:** none known.
- **Note:** the first interior beam now gets a negative (relief) share. The pile-cap method deliberately gives no uplift relief. See open item O6.

### F7. Blank or zero inputs gave NaN / Infinity with no message   [robustness] [no result change for valid inputs]
- **Where:** new function `inputErrors` (after `bridgeWarnings`, ≈ line 1988); guard at the top of `computeBridge`; new `showInputErrors` and a guard in `run()` (≈ line 2479). Anchor text: `function inputErrors(p){`
- **Problem:** blank fields read as 0. Span = 0 or t_s = 0 made every interior moment DF Infinity. A zero bay spacing divided by zero in the lever rule. Depth = 0 zeroed the spread-box DFs. None of this raised an error message, and the values were published to the suite.
- **Governing provision:** n/a
- **Before:**
  ```js
  function computeBridge(p){
    const geo=geometry(p);
  ...
  function run(){
    const p=readInputs();
    const R=computeBridge(p);
  ```
- **After:**
  ```js
  /* Inputs that make the equations divide by zero or go non-finite. Blank fields read as 0.
     computeBridge refuses to run with any of these, and run() lists them for the user. */
  function inputErrors(p){
    const e=[], bad=v=>!(isFinite(v)&&v>0);
    (p.spans||[]).forEach((L,i)=>{ if(bad(L)) e.push(`${p.spans.length>1?`Span ${i+1} length`:"Span length"} L is blank, zero or negative — enter a span length > 0 ft.`); });
    (p.spacings||[]).forEach((S,i)=>{ if(bad(S)) e.push(`Beam spacing Beam ${i+1} → Beam ${i+2} is blank, zero or negative — enter a spacing > 0 ft.`); });
    if(BEAM_SLAB.has(p.type)){
      if(bad(p.ts)) e.push("Slab thickness t_s is blank, zero or negative — enter t_s > 0 in.");
      if(bad(p.n*(p.I+p.A*p.eg*p.eg))) e.push("K_g = n(I + A·e_g²) is zero or negative — check n, I, A and e_g.");
    }
    if((p.type==="bc"||p.type==="d"||(BOX.has(p.type)&&p.skew>0))&&bad(p.depth)) e.push("Beam depth d is blank, zero or negative — enter d > 0 in.");
    if(BOX.has(p.type)){
      if(bad(p.boxB)) e.push("Box beam width b is blank, zero or negative.");
      if(bad(p.boxI)) e.push("Box beam I is blank, zero or negative.");
      if(bad(p.boxJ)) e.push("Box beam J is blank, zero or negative.");
    }
    return e;
  }

  function computeBridge(p){
    const inErr=inputErrors(p);
    if(inErr.length){ const er=new Error("Input error:\n"+inErr.join("\n")); er.inputErrors=inErr; throw er; }
    const geo=geometry(p);
  ...
  function showInputErrors(errs){
    $("summaryTable").innerHTML=`<tbody><tr><td style="color:var(--governs);font-weight:600;text-align:left;white-space:normal">Cannot compute the distribution factors — fix ${errs.length>1?"these inputs":"this input"}:<br>${errs.join("<br>")}</td></tr></tbody>`;
    $("steps").innerHTML=""; $("leverSection").style.display="none"; $("applSection").style.display="none";
    renderNotes(errs.map(m=>({msg:"Input error: "+m,level:"warn"})));
  }
  function run(){
    const p=readInputs();
    const inErr=inputErrors(p);
    if(inErr.length){ showInputErrors(inErr); return; }
    const R=computeBridge(p);
  ```
  Every other `computeBridge` caller already sits in a try/catch (`publishDF` shows "Compute failed — fix the inputs first", `govRegions`, `serialize`, `renderMD`), so with an input error nothing is published.
- **Check case:** t_s blank: before, B1–B5 g_M = Infinity; after, the results table says "Cannot compute … Slab thickness t_s is blank, zero or negative" and nothing is published. Span 0, bay 2 = 0, and type b/c with d = 0 behave the same way. Valid inputs: identical results.
- **How verified:** Node + jsdom (the cleared t_s field gave the message; `bridgeSuite.v1.lldf` stayed unwritten).
- **Other copies of this code:** none known.

### F8. Fresh-page default labelled AASHTO Type IV concrete properties as "Steel I-girder"   [display] [no DF change; DL self-weight reference value changes]
- **Where:** HTML `<select id="bridgeType">` and `<select id="beamShape">` (≈ lines 373, 420); `DEFAULTS` object (≈ line 2380; the object is not read anywhere, changed only for consistency). Anchor text: `<option value="k" selected>`
- **Problem:** a fresh page opened as type (a) "Concrete deck on steel beams" / "Steel I-beam", but the default I = 260,730 in⁴, A = 789 in², d = 54 in, n = 1 are AASHTO Type IV precast concrete properties. The a/e/k equations are identical, so the DFs were right for a Type IV girder, but the label was wrong and the DL module used the steel unit weight for the (reference-only) beam self-weight.
- **Governing provision:** n/a
- **Before:**
  ```html
            <option value="k">(k) Concrete deck on precast concrete I / bulb-tee beams</option>
  ...
                <option value="aashto-i">AASHTO I-beam</option>
  ```
  ```js
    inputs:{type:"a",beamShape:"steel-i",spans:[120], ...
  ```
- **After:**
  ```html
            <option value="k" selected>(k) Concrete deck on precast concrete I / bulb-tee beams</option>
  ...
                <option value="aashto-i" selected>AASHTO I-beam</option>
  ```
  ```js
    inputs:{type:"k",beamShape:"aashto-i",spans:[120], ...
  ```
- **Check case:** fresh page: all DFs unchanged (B1 0.892/0.892/0.744/0.744; B2–B4 0.723/0.935/0.408/0.625). Changed: (1) label type (k) / AASHTO I-beam; (2) the DL module's reference-only "beam self-weight" note changes from 789/144 × 0.490 = 2.685 klf (steel unit weight) to 789/144 × concrete unit weight (0.150 kcf → 0.822 klf). This value is excluded from DC1. It is published as `selfWt` in `bridgeSuite.v1.dlLoads`, but only so the MCT app can show it in a note ("DC1 excludes the girder self-weight (x klf)…"). No DC1/DC2/DW value changes; (3) a fresh page publishes `type:"k"` instead of `"a"` to `bridgeSuite.v1.lldf`. Saved projects and autosave carry their own type and are unaffected.
- **How verified:** jsdom fresh-page load (bridgeType = k, beamShape = aashto-i, same table values).
- **Other copies of this code:** none known.

## Open items (not changed)
- O1. **d_e clamping at the upper bound is unconservative.** Adjacent box (f/g) clamps d_e to ≤ 2.0 ft, spread box (b/c) to ≤ 4.5 ft and multicell (d) to ≤ 5.0 ft. All of these lower e. This PR keeps the clamp and adds a warning (F2). **Question for the engineer:** should the tool stop clamping at the upper bound (use the actual d_e, i.e. extrapolate, which is more conservative) or keep clamping with the warning? The lower-bound clamps (beam-slab −1.0, spread box 0, multicell −2.0) raise e and are conservative.
- O2. **N_b = 3 exterior interpretation** (`memberDF`, `mE=Math.min(mE, lv2.df)`; `vE = lv2.df`). The code takes the lesser of e·g_int,eq and the exterior lever rule. An alternative reading applies e to the reduced interior value (lesser of the interior equation and the interior lever rule). The results are usually close, and the rigid floor still applies. Needs the engineer's interpretation; not changed.
- O3. **Single K_g for positive and negative regions.** `govRegions` recomputes the DFs for each pier region with L = average of the adjacent spans, but reuses the same n, I, A, e_g. Some owners require K_g from the negative-region section. Needs a decision on whether to add a separate negative-region K_g input.
- O4. **CIP slab type publishes per-foot strip factors** in the same `gM`/`gV` fields of `bridgeSuite.v1.lldf` that hold per-girder factors for the other types. A consumer app could misread them. Changing the published format is a saved-data/handoff change (CLAUDE.md §5), so it was not touched. Needs a decision: a separate field or a flag (e.g. `perFootStrip:true`), plus checking how index/psbeam/stgirder read it.
- O5. **Modular ratio n for concrete library picks** is hard-set to 1 (`applySection`). AASHTO uses n = E_beam/E_deck, typically 1.1–1.3 when the girder f'c exceeds the deck f'c. The field stays editable. Not changed (it would change results).
- O6. **"Two adjacent beams" relief on the first interior beam.** F6 gives the interior beam −P·a/S, which is correct statics. The MassDOT pile-cap option deliberately takes no uplift relief. Should "two adjacent beams" also drop the negative share (sum > P, conservative for the interior beam)? Needs the engineer's preference / MassDOT confirmation.
- O7. **CIP slab strip width** uses the clear roadway, not the physical edge-to-edge width, and the slab skew factor (Eq. 4.6.2.3-3) is not applied. Both are conservative; noted only.
- O8. **N_b = 3 lever rule uses 1 and 2 trucks only** (not `leverMulti`). With N_b = 3 and S ≤ 16 ft a third truck rarely fits across two bays; left as is with O2.
- O9. **Edition label.** The page does not state the AASHTO edition. Not changed here (label-only change; out of scope for this PR).

## 2026-10-04 — PR: claude/step1-group1 (PR #28: https://github.com/mlococo88/All-Structural/pull/28)

Feature (no result change): "← All tools" link to `tools.html` (`target="_top"`, hidden in print) and the shared project info buttons. No formula, factor, unit, storage key or saved format changed. New storage written only on "Share project info": `bridgeSuite.v1.projectMeta` and `bridgeSuite.v1.projectMeta.updatedAt` (HANDOFF.md §2/§4.1). Link and buttons sit in the existing `noprint` header, so they do not print. The bridgeSuite bootstrap blocks are unchanged.

Field mapping: projectName ↔ Project (`mProject`), bridgeId ↔ Structure No. (`mStruct`), preparedBy ↔ Calc. by (`mBy`), checkedBy ↔ Checked (`mChk`), date ↔ Date (`mDate`). jobNo, client, location: not in this tool. Sheet is not mapped. Writes set the input value and dispatch `input`, which runs the existing autosave.

### S1. "← All tools" link in the toolbar title   [feature (no result change)]
- **Where:** `<header class="apphead noprint">` → `.toolbar .tt` (≈ line 321). Anchor text: `<div class="tt">`
- **Problem:** none (feature). Approved step 1 of the cross-tool work: "← All tools" link and shared project info (HANDOFF.md §4.1).
- **Governing provision:** n/a (no calculation, factor, unit or code reference touched).
- **Before:**
  ```html
      <div class="toolbar">
        <div class="tt">LL &amp; DL Distribution <span>AASHTO LRFD 4.6.2.2 · MassDOT §3.5.3</span></div>
        <div class="actions">
  ```
- **After:**
  ```html
      <div class="toolbar">
        <div class="tt"><a class="bx-alltools" href="tools.html" target="_top" title="Open the list of all tools" style="color:#9fb4c9;font-family:var(--body);font-weight:400;font-size:11.5px;text-decoration:none;margin-right:12px">&larr; All tools</a>LL &amp; DL Distribution <span>AASHTO LRFD 4.6.2.2 · MassDOT §3.5.3</span></div>
        <div class="actions">
  ```
- **Check case:** n/a, no computed value changes. Functional check: see How verified.
- **How verified:** `node --check` on every plain inline script and @babel/standalone transpile of the text/babel block; BridgeXfer copy compared byte-for-byte with HANDOFF.md §5; whole page loaded in jsdom (React/ReactDOM/Babel from npm, other CDN scripts blocked); Share → Use round trip between lldf, Moving Load Generator, psbeam, stgirder and index with one shared localStorage; `git diff` shows only additions apart from the one header line that received the link.
- **Other copies:** BridgeXfer v1 and the `BXProject` glue are also in index.html, lldf.html, psbeam.html, stgirder.html and Moving Load Generator.html (this PR).

### S2. "Use shared project info" / "Share project info" buttons   [feature (no result change)]
- **Where:** project bar, before Export JSON (≈ line 340). Anchor text: `id="projExport"`
- **Problem:** none (feature). Approved step 1 of the cross-tool work: "← All tools" link and shared project info (HANDOFF.md §4.1).
- **Governing provision:** n/a (no calculation, factor, unit or code reference touched).
- **Before:**
  ```html
        <div class="pb-group">
          <button class="btn sm" id="projExport" title="Download this calculation as a JSON file">Export JSON</button>
  ```
- **After:**
  ```html
        <div class="pb-group">
          <button class="btn sm" id="bxProjUse" title="Fill Project, Structure No., Calc. by, Checked and Date from the project info shared by another tool (asks first; never blanks a field)">Use shared project info</button>
          <button class="btn sm" id="bxProjShare" title="Share this calculation's project info with the other tools">Share project info</button>
          <button class="btn sm" id="projExport" title="Download this calculation as a JSON file">Export JSON</button>
  ```
- **Check case:** n/a, no computed value changes. Functional check: see How verified.
- **How verified:** `node --check` on every plain inline script and @babel/standalone transpile of the text/babel block; BridgeXfer copy compared byte-for-byte with HANDOFF.md §5; whole page loaded in jsdom (React/ReactDOM/Babel from npm, other CDN scripts blocked); Share → Use round trip between lldf, Moving Load Generator, psbeam, stgirder and index with one shared localStorage; `git diff` shows only additions apart from the one header line that received the link.
- **Other copies:** BridgeXfer v1 and the `BXProject` glue are also in index.html, lldf.html, psbeam.html, stgirder.html and Moving Load Generator.html (this PR).

### S3. BridgeXfer v1 + BXProject glue + title-block wiring   [feature (no result change)]
- **Where:** new `<script>` at the end of `<body>` (≈ line 4358). Anchor text: `BridgeLocks.drawer({app:'lldf'})`
- **Problem:** none (feature). Approved step 1 of the cross-tool work: "← All tools" link and shared project info (HANDOFF.md §4.1).
- **Governing provision:** n/a (no calculation, factor, unit or code reference touched).
- **Before:**
  ```html
  </script>
  </body>
  ```
- **After:**
  ```html
  </script>
  <script>
  /* BridgeXfer v1 verbatim from HANDOFF.md §5 (73 lines, not repeated here) */
  /* Shared project info (HANDOFF.md §4.1): glue for the "Use shared project info" and
     "Share project info" buttons. Uses BridgeXfer above. Duplicated per tool (CLAUDE.md §3).
     share(own): own = {sharedKey: value} for the fields this tool has; the rest are sent as ''.
     use(cur, apply): cur = {sharedKey: current value} for the fields this tool has. Shows what
     will be overwritten, then calls apply(upd) with only the non-empty shared values that differ. */
  (function(){
    if(window.BXProject) return;
    var KEYS=['projectName','bridgeId','jobNo','client','location','preparedBy','checkedBy','date'];
    var LABELS={projectName:'Project name',bridgeId:'Bridge ID',jobNo:'Job no.',client:'Client',location:'Location',
                preparedBy:'Prepared by',checkedBy:'Checked by',date:'Date'};
    function str(v){ return v==null?'':String(v); }
    function share(own){
      if(!window.BridgeXfer){ alert('Shared project info is not available in this browser.'); return null; }
      var f={}; KEYS.forEach(function(k){ f[k]=str(own&&own[k]); });
      var r=BridgeXfer.publish('projectMeta',{_schema:'bridge-project-meta',fields:f});
      if(r.error) alert('Could not share project info: '+r.error);
      else alert('Project info shared. Other tools can load it with "Use shared project info".');
      return r;
    }
    function use(cur, apply){
      if(!window.BridgeXfer){ alert('Shared project info is not available in this browser.'); return false; }
      var r=BridgeXfer.read('projectMeta','bridge-project-meta',1);
      if(r.error){ alert('No shared project info: '+r.error); return false; }
      var f=r.payload.fields||{}, upd={}, lines=[], n=0;
      Object.keys(cur||{}).forEach(function(k){
        var v=str(f[k]); if(!v.trim()) return;          // never blank a field from an empty shared value
        var c=str(cur[k]); if(v===c) return;
        upd[k]=v; n++;
        lines.push('  '+(LABELS[k]||k)+': "'+(c||'(blank)')+'" → "'+v+'"');
      });
      var src=BridgeXfer.describe(r.payload);
      if(!n){ alert('Shared project info ('+src+') already matches this tool. Nothing to change.'); return false; }
      if(!confirm('Use shared project info?\nFrom: '+src+'\n\nThis will overwrite:\n'+lines.join('\n'))) return false;
      apply(upd);
      return true;
    }
    window.BXProject={ KEYS:KEYS, share:share, use:use };
  })();
  /* Shared project info: lldf title block <-> HANDOFF.md §4.1 fields. */
  (function(){
    var MAP={projectName:'mProject',bridgeId:'mStruct',preparedBy:'mBy',checkedBy:'mChk',date:'mDate'};
    function el(id){ return document.getElementById(id); }
    function own(){ var o={}; Object.keys(MAP).forEach(function(k){ var e=el(MAP[k]); o[k]=e?e.value:''; }); return o; }
    var bu=el('bxProjUse'), bs=el('bxProjShare');
    if(bs) bs.onclick=function(){ if(window.BXProject) BXProject.share(own()); };
    if(bu) bu.onclick=function(){ if(!window.BXProject) return;
      BXProject.use(own(), function(upd){ Object.keys(upd).forEach(function(k){ var e=el(MAP[k]); if(!e) return;
        e.value=upd[k]; e.dispatchEvent(new Event('input',{bubbles:true})); }); }); };   // input event -> normal autosave
  })();
  </script>
  </body>
  ```
- **Check case:** n/a, no computed value changes. Functional check: see How verified.
- **How verified:** `node --check` on every plain inline script and @babel/standalone transpile of the text/babel block; BridgeXfer copy compared byte-for-byte with HANDOFF.md §5; whole page loaded in jsdom (React/ReactDOM/Babel from npm, other CDN scripts blocked); Share → Use round trip between lldf, Moving Load Generator, psbeam, stgirder and index with one shared localStorage; `git diff` shows only additions apart from the one header line that received the link.
- **Other copies:** BridgeXfer v1 and the `BXProject` glue are also in index.html, lldf.html, psbeam.html, stgirder.html and Moving Load Generator.html (this PR).

## 2026-10-04 — PR: claude/conn-lldf-movingload (PR #32: https://github.com/mlococo88/All-Structural/pull/32)

Feature: hand-off (no result change). Sender side of lldf → Moving Load Generator (channel `bridgeSuite.v1.lldf`, HANDOFF.md §4.3). No formula, factor, default, unit, storage key or saved format changed. The DF payload keeps every existing field with the same values; new fields are additive and the existing receivers (index, psbeam, stgirder) ignore them. Because of the no-op-republish check, the first send after this change rewrites the key once.

### H1. DF payload: per-span envelope, units and basis flags; build split from write; "Export DF hand-off (JSON)" button   [feature: hand-off (no result change)]
- **Where:** `publishDF` in the "Bridge Suite integration (v1)" script (≈ line 3168). Anchor text: `function publishDF(silent)`. Toolbar button after `id="sendDFBtn"` (≈ line 326). Load-handler anchor: `var b=$('sendDFBtn'); if(b) b.addEventListener`.
- **Problem:** none (feature). Moving Load Generator has a DF input per span, but lldf only published the envelope over all spans. lldf also had no file export for this channel.
- **Governing provision:** n/a. `governingBySpan[i]` uses the existing `govRegions` with the single region `s<i>`, the same computation that `governing` already runs over all spans together.
- **Before / After:** exact diff (`-` = before, `+` = after):
  ```diff
@@ -325,4 +325,5 @@ var st=document.createElement('style'); st.textContent=css;
         <button class="btn" id="mctBackBtn" title="Back to the MCT analysis app">↩ MCT</button>
         <button class="btn" id="sendDFBtn" title="Publish the computed distribution factors to shared storage so PS-Beam and ST-Girder can pull them">⇄ Send DFs to Design Apps</button>
+        <button class="btn" id="exportDFBtn" title="Download the DF hand-off (the same data as Send DFs) as a JSON file, for 'Import hand-off (JSON)' in another tool or a calc package">⇩ Export DF hand-off (JSON)</button>
         <button class="btn" id="sendDLBtn" title="Publish the selected design beam's distributed dead load (DC1 / DC2 / DW, and pedestrian LL if any) so the MCT Generator's Loads tab can import it as beam UDLs">⇄ Send DL to MCT Loads</button>
         <button class="btn" id="openPSBtn" title="Open the prestressed concrete design app (pull the DFs there with 'Pull from LL &amp; DL Distribution')">PS ↗</button>
@@ -3166,9 +3167,14 @@ function flash(msg,bad){ var el=$('saveStatus'); if(!el) return; el.textContent=
 /* ---------- OUT: publish the computed DFs ---------- */
 function publishDF(silent){
-  if(!lsOK()){ if(!silent) alert('Browser storage is unavailable — cannot publish. Use Export JSON instead.'); return false; }
+  if(!lsOK()){ if(!silent) alert('Browser storage is unavailable — cannot publish. Use "Export DF hand-off (JSON)" instead.'); return false; }
+  var payload=buildDFPayload(silent); if(!payload) return false;
+  return writeDF(payload,silent);
+}
+/* Builds the 'bridgeSuite.v1.lldf' payload (also used by "Export DF hand-off (JSON)"). */
+function buildDFPayload(silent){
   var p,R;
   try{ p=readInputs(); R=computeBridge(p); }
-  catch(e){ if(!silent) alert('Compute failed — fix the inputs first.\n\n'+(e&&e.message||e)); return false; }
-  if(!R||!R.members||!R.members.length){ if(!silent) alert('No results to send — recalculate first.'); return false; }
+  catch(e){ if(!silent) alert('Compute failed — fix the inputs first.\n\n'+(e&&e.message||e)); return null; }
+  if(!R||!R.members||!R.members.length){ if(!silent) alert('No results to send — recalculate first.'); return null; }
   var r=function(v,d){ return (v==null||!isFinite(v))?null:+(+v).toFixed(d==null?4:d); };
   var mem=R.members.map(function(m){ return {girder:m.label,type:m.type,S:r(m.S,3),
@@ -3213,4 +3219,6 @@ function publishDF(silent){
   var posGov=govRegions(spanRs.length?spanRs:['s0']);
   var negGov=pierRs.length?govRegions(pierRs):null;
+  // Same envelope for each span on its own (index i = span i+1), for receivers with per-span DF inputs.
+  var bySpan=spanRs.map(function(rg){ return govRegions([rg]); });
   var payload={_schema:'bridge-lldf-factors',schemaVersion:1,producer:'LL & DL Distribution',
     producedAt:new Date().toISOString(),
@@ -3223,7 +3231,13 @@ function publishDF(silent){
     governing:posGov,          // positive-moment / shear governing across all spans
     governingNeg:negGov,       // negative-moment governing across all interior supports; null if single-span
+    governingBySpan:bySpan,    // positive-region envelope per span (same shape as governing); added for Moving Load Generator
+    units:{spans:'ft',S:'ft',skew:'deg',laneWidth:'ft',df:'lanes per girder (dimensionless)'},
+    multiplePresenceIncluded:true, skewIncluded:true,   // gM/gV; fatM/fatV = one-lane ÷ 1.2 (no MPF), skew included
     designBeam:(window.BridgeBeam&&window.BridgeBeam.get())||null,   // the suite-wide selected beam
     beamRoster:(window.BridgeBeam&&window.BridgeBeam.roster())||null,// layout, classification, per-beam DL
-    note:'governing = positive-region DFs (span L); governingNeg = negative-region DFs at interior supports (L = ½ of adjacent spans). gM/gV include multiple presence + skew; fatM/fatV are single-lane fatigue DFs. governing.byBeam / governingNeg.byBeam give the same envelope per individual girder, keyed by the 1-based beam number, so an app with a design beam selected can use that beam directly.'};
+    note:'governing = positive-region DFs (span L); governingNeg = negative-region DFs at interior supports (L = ½ of adjacent spans). gM/gV include multiple presence + skew; fatM/fatV are single-lane fatigue DFs. governing.byBeam / governingNeg.byBeam give the same envelope per individual girder, keyed by the 1-based beam number, so an app with a design beam selected can use that beam directly. governingBySpan[i] is the positive-region envelope for span i+1 alone.'};
+  return payload;
+}
+function writeDF(payload,silent){
   try{
     // Skip a no-op republish so a locked consumer is not woken by an identical payload.
@@ -3585,4 +3599,8 @@ function mountLockToggle(btnId,ch){
 window.addEventListener('load',function(){
   var b=$('sendDFBtn'); if(b) b.addEventListener('click',function(){ publishDF(false); });
+  var xb=$('exportDFBtn'); if(xb) xb.addEventListener('click',function(){
+    var pl=buildDFPayload(false); if(!pl) return;
+    if(!window.BridgeXfer){ alert('Export is not available in this browser.'); return; }
+    var r=BridgeXfer.exportFile('lldf',pl); if(r&&r.error) alert(r.error); });
   var dlb=$('sendDLBtn'); if(dlb) dlb.addEventListener('click',function(){ publishDL(false); });
   var ps=$('openPSBtn'); if(ps) ps.addEventListener('click',function(){ bridgeNav('psbeam'); });
  ```
- **New payload fields:** `governingBySpan` (array, one entry per span, same shape as `governing`), `units` `{spans:"ft", S:"ft", skew:"deg", laneWidth:"ft", df:"lanes per girder (dimensionless)"}`, `multiplePresenceIncluded: true`, `skewIncluded: true`; `note` gains one sentence.
- **Check case:** 2 spans 100 + 120 ft, skew 20°, defaults otherwise: `governingBySpan[0].interior` = gM 0.7598, gV 0.9898, fatM 0.4352, fatV 0.6617; `governingBySpan[1].interior` = 0.7234, 0.9929, 0.4081, 0.6638; `governing.interior` = 0.7598, 0.9929, 0.4352, 0.6638 (the max of the two, unchanged from before). Hand check of span 1: see Moving Load Generator.md, same PR.
- **How verified:** `node --check` on every plain inline script of both files (no JSX in either). End-to-end in node/jsdom with one shared localStorage stub (64 checks, all pass): lldf.html loaded, set to 2 spans 100 + 120 ft, skew 20°, defaults otherwise (5 girders @ 9.75 ft, Kg = 1,255,067 in⁴), its real "Send DFs to Design Apps" button clicked; Moving Load Generator.html loaded on the same storage, real "Pull from LL & DL Distribution" → dialog → Apply. Inputs checked equal to the mapped values (interior: span 1 0.7598 / 0.9898, span 2 0.7234 / 0.9929, negative moment 0.7405); exterior and per-beam choices checked; spans only changed with the option ticked; rail DFs untouched; adopted marker written; `lldfSource` in the autosave and restored on reload; fatigue warning quotes g_fat 0.4352 / 0.6638 / 0.4208 and the analysis still uses the DF inputs; report has the source row. JSON export (lldf) → import (Moving Load) round trip. Refusals: wrong `_schema`, `schemaVersion` 2, corrupt JSON (storage and file), negative DF, DF as a string, non-finite span, `units.spans:"m"`. Hand check of span 1 interior: Table 4.6.2.2.2b-1, Kg/(12 L ts³) = 1,255,067 / (12 × 100 × 512) = 2.0428; g = 0.075 + (9.75/9.5)^0.6 (9.75/100)^0.2 (2.0428)^0.1 = 0.7598 (two lanes, governs over one lane 0.5222; skew 20° < 30° so no moment reduction); shear 0.2 + 9.75/12 − (9.75/35)² = 0.9349 × skew factor 1 + 0.20 (1/2.0428)^0.3 tan 20° = 1.0588 → 0.9898. Both match lldf and the values written into Moving Load. No result change: with no hand-off, Moving Load results (all 342 section/reaction extremes in the default, a 3-span and the fatigue configuration, plus the metric tiles and warnings) are byte-identical to the file before this change. lldf: the existing payload fields from the old and new files are identical (only timestamps differ).
- **Other copies:** none (lldf is the only sender on this channel).
- **Open items:** the payload still has `project` as a string and no `producerFile`, kept for the existing receivers; documented in HANDOFF.md §4.3.

## 2026-10-04 — PR: claude/conn-geometry-lldf (PR #35: https://github.com/mlococo88/All-Structural/pull/35)

Feature (no result change): lldf receives the `bridgeSuite.v1.lldfGeom` hand-off from **Bridge Geometry** (HANDOFF.md §4.2), in addition to MCT / PS-Beam / ST-Girder. The existing prefill banner is reused and extended. Hunks are listed in file order; the code is exact.

### H1. Geometry hand-off from Bridge Geometry: pull, import, validation, source record   [feature: hand-off (no result change)]
- **Where:**
  - Header `.projbar` → buttons. Anchor: `id="projExport"` (hunk 1).
  - `serialize()` → anchor: `out.figures=(state.refImgs||[])` (hunk 2).
  - `applyState()` → anchor: `renderRefImgs();` (hunk 3).
  - Bridge Suite integration IIFE: `geomToken()` + new helpers `projName`, `isBG`, `fmtWhen`, `escH`, `validateGeom`, `geomOverwriteList`, `renderGeomSource` (hunk 4). Anchor: `function geomToken(g)`.
  - `showBanner()` (hunks 5–6). Anchor: `Geometry received from`.
  - `applyGeom()` (hunks 7–8). Anchor: `function applyGeom(g,token,silent)`.
  - `checkGeom()` + new `_geomNewFlag`, `paintGeomPull`, `pullGeom`, `importGeomFile` (hunks 9–10). Anchor: `if(seen===token) return;`.
  - `load` handler wiring (hunk 11). Anchor: `autoPublish();\n  checkGeom();`.
- **Problem:** none (feature). Approved connection Bridge Geometry → lldf on channel `lldfGeom`.
- **What changes for the user:**
  - New buttons **"Pull from <producer>"** (shows ● when a payload is new and not adopted, via `BridgeXfer.isNew` when the sender stamps `.updatedAt`, else the banner's existing seen token) and **"Import hand-off (JSON)"**. Both only raise the banner.
  - The banner also shows the time, the project (string or `{name,bridgeId}`), a "Will overwrite" list (current → new for every field sent) and the sender's `notes`.
  - Every number is validated before use (spans, spacings > 0; Nb whole and = spacings + 1; 0 ≤ skew < 90; O_L/O_R ≥ 0; t_s, d > 0; d_e finite), and any unit other than ft/deg is refused. This check applies to all producers.
  - A Bridge Geometry payload overwrites **only** spans, spacings/N_b, skew, O_L, O_R: it is applied on top of `serialize(false)`, so section, appurtenance, beam class, load overrides and figures are kept. Other producers keep the old `applyState({inputs})` path unchanged.
  - Bridge Geometry payloads are never auto-applied, even when the geometry channel is locked, and the banner offers no Lock for them. MCT / PS-Beam / ST-Girder lock behaviour is unchanged.
  - On adoption: `state.geomSource = {producer, producerFile, producedAt, project, fields}` (**new optional field** in the saved JSON and autosave; older saves load with none), `BridgeXfer.markAdopted('lldfGeom','lldf',producedAt)`, and a "Layout geometry source" line under the title block (inside `#sheet`, so it prints).
- **Mapping (Bridge Geometry → lldf):**

| Bridge Geometry (source) | Payload field | lldf input | Units |
|---|---|---|---|
| Chord distance between consecutive supports: `supportChordT(sta[i+1]) − supportChordT(sta[i])`, support centerlines (default) or bearing lines (choice) | `inputs.spans[]` | Span lengths L₁…Lₙ (`state.spans`) | ft, rounded 0.001 |
| \|skew\| per support (degrees from the normal to the chord); largest (default), smallest or average (choice) | `inputs.skew` | Skew θ (`#skew`) | deg |
| Differences of the sorted girder offsets (global, or one span's override set, choice) | `inputs.spacings[]` | Girder spacing table (`state.spacings`) | ft, rounded 0.001 |
| Number of girders | `Nb` | N_b (= spacings + 1) | — |
| girder 1 offset − left deck edge | `inputs.OL` | Left overhang O_L (`#OL`) | ft |
| right deck edge − last girder offset | `inputs.OR` | Right overhang O_R (`#OR`) | ft |
| shared project info, else library entry name | `project{name,bridgeId}` | Project (`#mProject`) only if blank | — |
| (not sent) | `de:null` | lldf keeps its own curb/railing inputs; d_e unchanged in method | — |

- **Governing provision:** n/a. No formula, factor, default, unit or code reference changed. The fields filled are the existing inputs of Art. 4.6.2.2 (L, S, N_b, θ) and the overhangs.
- **Saved data:** no key or format changed. Added the optional `geomSource` field only. The hand-off keys used are `bridgeSuite.v1.lldfGeom`, `.lldfGeom.updatedAt`, `.lldfGeom.adopted.lldf` (HANDOFF.md §2) and the existing `.lldfGeom.seen`.

HUNK 1 (≈ line 341 of the old file)
- **Before:**
  ```html
          <button class="btn sm" id="bxProjUse" title="Fill Project, Structure No., Calc. by, Checked and Date from the project info shared by another tool (asks first; never blanks a field)">Use shared project info</button>
          <button class="btn sm" id="bxProjShare" title="Share this calculation's project info with the other tools">Share project info</button>
          <button class="btn sm" id="projExport" title="Download this calculation as a JSON file">Export JSON</button>
          <button class="btn sm" id="projImport" title="Load a calculation from a JSON file">Import JSON</button>
  ```
- **After:**
  ```html
          <button class="btn sm" id="bxProjUse" title="Fill Project, Structure No., Calc. by, Checked and Date from the project info shared by another tool (asks first; never blanks a field)">Use shared project info</button>
          <button class="btn sm" id="bxProjShare" title="Share this calculation's project info with the other tools">Share project info</button>
          <button class="btn sm" id="bxGeomPull" title="Review the girder layout another tool has sent (spans, spacing, skew, overhangs) and choose whether to apply it">Pull geometry</button>
          <button class="btn sm" id="bxGeomImport" title="Load a geometry hand-off file (bridge-lldf-geometry JSON) exported by Bridge Geometry or a design app">Import hand-off (JSON)</button>
          <input type="file" id="bxGeomFile" accept="application/json,.json" style="display:none" />
          <button class="btn sm" id="projExport" title="Download this calculation as a JSON file">Export JSON</button>
          <button class="btn sm" id="projImport" title="Load a calculation from a JSON file">Import JSON</button>
  ```

HUNK 2 (≈ line 2951 of the old file)
- **Before:**
  ```js
    // Section 3.9 reference images travel with the project, alongside the inputs but not part of them.
    out.figures=(state.refImgs||[]).map(f=>({name:f.name||"",cap:f.cap||"",ref:f.ref||"",w:f.w||0,h:f.h||0,src:f.src}));
    if(includeResults){
      try{
  ```
- **After:**
  ```js
    // Section 3.9 reference images travel with the project, alongside the inputs but not part of them.
    out.figures=(state.refImgs||[]).map(f=>({name:f.name||"",cap:f.cap||"",ref:f.ref||"",w:f.w||0,h:f.h||0,src:f.src}));
    // Where the layout geometry last came from (bridgeSuite.v1.lldfGeom hand-off). New optional field; absent in older saves.
    if(state.geomSource) out.geomSource=Object.assign({},state.geomSource);
    if(includeResults){
      try{
  ```

HUNK 3 (≈ line 2973 of the old file)
- **Before:**
  ```js
        : [];
      renderRefImgs();
      if(Array.isArray(inp.spacings)&&inp.spacings.length>=1) state.spacings=inp.spacings.map(Number);
      renderSpacingTable();
  ```
- **After:**
  ```js
        : [];
      renderRefImgs();
      // Optional source record of the last geometry hand-off adopted (HANDOFF.md §3.4). Older saves have none.
      const gs=obj&&obj.geomSource;
      state.geomSource=(gs&&typeof gs==="object")?{producer:String(gs.producer||""),producerFile:String(gs.producerFile||""),
        producedAt:String(gs.producedAt||""),project:String(gs.project||""),
        fields:Array.isArray(gs.fields)?gs.fields.map(String):[]}:null;
      if(Array.isArray(inp.spacings)&&inp.spacings.length>=1) state.spacings=inp.spacings.map(Number);
      renderSpacingTable();
  ```

HUNK 4 (≈ line 3297 of the old file)
- **Before:**
  ```js
  function hideBanner(){ if(bannerEl){ bannerEl.remove(); bannerEl=null; } }
  function geomToken(g){ return (g&&((g.producedAt||'')+'@'+(g.producer||'')))||''; }
  /* One line naming what moved, for the change log and the toast. Compares the
     incoming layout against what is on screen right now, not against the last
  ```
- **After:**
  ```js
  function hideBanner(){ if(bannerEl){ bannerEl.remove(); bannerEl=null; } }
  function geomToken(g){ return (g&&((g.producedAt||'')+'@'+(g.producer||'')))||''; }
  /* ---- hand-off helpers (HANDOFF.md §3, §4.2) ----
     `project` is a plain string from MCT / PS-Beam / ST-Girder and the envelope's
     {name, bridgeId} object from Bridge Geometry; accept both. */
  function projName(g){ var p=g&&g.project; if(!p) return '';
    if(typeof p==='string') return p;
    if(typeof p==='object') return [p.name||'',p.bridgeId?('Bridge '+p.bridgeId):''].filter(Boolean).join(' · ');
    return ''; }
  function isBG(g){ return !!g&&(g.producer==='Bridge Geometry'||g.producerFile==='Bridge Geometry.html'); }
  function fmtWhen(iso){ var d=new Date(iso); if(!iso||isNaN(d)) return '—';
    var z=function(n){ return (n<10?'0':'')+n; };
    return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes()); }
  function escH(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  /* Every number this receiver would use is checked before anything is applied (HANDOFF.md §3.2).
     Units: the channel is feet / degrees; a payload that states any other unit is refused. */
  function validateGeom(g){
    var e=[], i=(g&&g.inputs);
    if(!g||typeof g!=='object') return ['not a geometry hand-off'];
    if(!i||typeof i!=='object') return ['the hand-off has no inputs block'];
    var fin=function(v){ return typeof v==='number'&&isFinite(v); };
    if(g.units&&typeof g.units==='object'){
      ['spans','spacings','OL','OR','de'].forEach(function(k){ if(g.units[k]!=null&&g.units[k]!=='ft') e.push(k+' is in "'+g.units[k]+'"; only ft is accepted'); });
      if(g.units.skew!=null&&g.units.skew!=='deg') e.push('skew is in "'+g.units.skew+'"; only deg is accepted');
    }
    if(i.spans!=null){ if(!Array.isArray(i.spans)||!i.spans.length) e.push('spans must be a non-empty list');
      else i.spans.forEach(function(v,k){ if(!fin(v)||v<=0) e.push('span '+(k+1)+' = '+v+' (must be a number > 0 ft)'); }); }
    if(i.spacings!=null){ if(!Array.isArray(i.spacings)||!i.spacings.length) e.push('spacings must be a non-empty list');
      else i.spacings.forEach(function(v,k){ if(!fin(v)||v<=0) e.push('spacing '+(k+1)+' = '+v+' (must be a number > 0 ft)'); }); }
    if(g.Nb!=null&&(!fin(g.Nb)||g.Nb<2||Math.round(g.Nb)!==g.Nb)) e.push('Nb = '+g.Nb+' (must be a whole number ≥ 2)');
    if(g.Nb!=null&&Array.isArray(i.spacings)&&i.spacings.length&&g.Nb!==i.spacings.length+1) e.push('Nb = '+g.Nb+' does not match '+i.spacings.length+' spacings');
    if(i.skew!=null&&(!fin(i.skew)||i.skew<0||i.skew>=90)) e.push('skew = '+i.skew+' (must be 0 ≤ θ < 90 deg)');
    ['OL','OR'].forEach(function(k){ if(i[k]!=null&&(!fin(i[k])||i[k]<0)) e.push(k+' = '+i[k]+' (must be a number ≥ 0 ft)'); });
    ['ts','depth'].forEach(function(k){ if(i[k]!=null&&(!fin(i[k])||i[k]<=0)) e.push(k+' = '+i[k]+' (must be a number > 0)'); });
    if(g.de!=null&&!fin(g.de)) e.push('d_e = '+g.de+' (must be a number)');
    return e;
  }
  /* Exactly what a prefill will overwrite, current value -> incoming value, one line per field. */
  function geomOverwriteList(g){
    var i=(g&&g.inputs)||{}, out=[], f=function(v){ return (v==null||v==='')?'—':String(v); };
    if(Array.isArray(i.spans)) out.push('Spans: '+f((state.spans||[]).join(' / '))+' → '+i.spans.join(' / ')+' ft');
    if(Array.isArray(i.spacings)){
      out.push('Number of beams N_b: '+((state.spacings||[]).length+1)+' → '+(i.spacings.length+1));
      out.push('Girder spacings: '+f((state.spacings||[]).join(' / '))+' → '+i.spacings.join(' / ')+' ft');
    }
    [['skew','Skew θ','deg'],['OL','Left overhang O_L','ft'],['OR','Right overhang O_R','ft'],['ts','Slab thickness t_s','in'],['depth','Beam depth d','in']].forEach(function(r){
      if(i[r[0]]!=null&&$(r[0])) out.push(r[1]+': '+f($(r[0]).value)+' → '+i[r[0]]+' '+r[2]); });
    if(i.OL==null&&g.de!=null&&$('OL')) out.push('Left overhang O_L: '+f($('OL').value)+' → d_e '+g.de+' ft + rail face offset');
    return out;
  }
  /* The adopted source, on screen and in the printed calculation (HANDOFF.md §3.4). */
  function renderGeomSource(){
    var gs=state.geomSource, el=document.getElementById('geomSrcLine');
    if(!gs||!gs.producer){ if(el) el.style.display='none'; return; }
    if(!el){ var tb=document.querySelector('#sheet .titleblock'); if(!tb) return;
      el=document.createElement('div'); el.id='geomSrcLine';
      el.style.cssText='margin:6px 0 0;padding:4px 8px;border:1px solid #c7d1db;border-left:4px solid #1c4fc4;font:12px/1.5 system-ui,sans-serif;color:#16212e';
      tb.parentNode.insertBefore(el,tb.nextSibling); }
    el.style.display='';
    var LBL={spans:'spans',spacings:'girder spacing',skew:'skew',OL:'left overhang',OR:'right overhang',ts:'slab thickness',depth:'beam depth'};
    var fl=(Array.isArray(gs.fields)&&gs.fields.length)?gs.fields.map(function(k){ return LBL[k]||k; }).join(', '):'layout';
    el.innerHTML='<b>Layout geometry source:</b> '+escH(fl)
      +' prefilled from <b>'+escH(gs.producer)+'</b>, '+escH(fmtWhen(gs.producedAt))
      +(gs.project?' · project '+escH(gs.project):'')
      +' <span style="color:#46586b">(inputs may have been edited since)</span>';
  }
  /* One line naming what moved, for the change log and the toast. Compares the
     incoming layout against what is on screen right now, not against the last
  ```

HUNK 5 (≈ line 3326 of the old file)
- **Before:**
  ```js
    var spans=(g.inputs&&g.inputs.spans)||[];
    var txt=document.createElement('div'); txt.style.flex='1 1 320px';
    txt.innerHTML='<b>Geometry received from '+(g.producer||'a design app')+'</b>'
      +(g.project?' · '+g.project:'')+(g.memberLabel?' · '+g.memberLabel:'')
      +'<br><span style="font-size:12px;color:#46586b">'
      +(spans.length?spans.length+' span(s): '+spans.join(' / ')+' ft':'')
      +(g.inputs&&g.inputs.spacings?' · S = '+g.inputs.spacings[0]+' ft × '+((+g.Nb||g.inputs.spacings.length+1))+' beams':'')
      +(g.position?' · '+g.position+' girder':'')
      +' — prefill this calculator? Your current inputs will be overwritten.</span>';
    var yes=document.createElement('button'); yes.className='btn'; yes.textContent='Prefill from '+(g.producer||'design app');
    yes.style.cssText='background:#1c4fc4;color:#fff;border:1.5px solid #1c4fc4;padding:5px 12px;cursor:pointer;font-weight:600';
  ```
- **After:**
  ```js
    var spans=(g.inputs&&g.inputs.spans)||[];
    var txt=document.createElement('div'); txt.style.flex='1 1 320px';
    var pn=projName(g);
    txt.innerHTML='<b>Geometry received from '+escH(g.producer||'a design app')+'</b>'
      +' · '+escH(fmtWhen(g.producedAt))
      +(pn?' · '+escH(pn):'')+(g.memberLabel?' · '+escH(g.memberLabel):'')
      +'<br><span style="font-size:12px;color:#46586b">'
      +(spans.length?spans.length+' span(s): '+spans.join(' / ')+' ft':'')
      +(g.inputs&&g.inputs.spacings?' · S = '+g.inputs.spacings[0]+' ft × '+((+g.Nb||g.inputs.spacings.length+1))+' beams':'')
      +(g.position?' · '+g.position+' girder':'')
      +' — prefill this calculator? Your current inputs will be overwritten.</span>'
      // What exactly gets overwritten, and the producer's caveats (HANDOFF.md §2 notes, §3.1).
      +'<div style="font-size:12px;margin-top:4px"><b>Will overwrite:</b><ul style="margin:2px 0 0 18px;padding:0">'
      +geomOverwriteList(g).map(function(t){ return '<li>'+escH(t)+'</li>'; }).join('')+'</ul></div>'
      +((Array.isArray(g.notes)&&g.notes.length)?'<div style="font-size:12px;margin-top:4px"><b>Notes from '+escH(g.producer||'the sender')+':</b><ul style="margin:2px 0 0 18px;padding:0">'
        +g.notes.map(function(t){ return '<li>'+escH(t)+'</li>'; }).join('')+'</ul></div>':'');
    var yes=document.createElement('button'); yes.className='btn'; yes.textContent='Prefill from '+(g.producer||'design app');
    yes.style.cssText='background:#1c4fc4;color:#fff;border:1.5px solid #1c4fc4;padding:5px 12px;cursor:pointer;font-weight:600';
  ```

HUNK 6 (≈ line 3338 of the old file)
- **Before:**
  ```js
    no.style.cssText='background:#fff;border:1.5px solid #c7d1db;padding:5px 12px;cursor:pointer;color:#46586b';
    yes.onclick=function(){ applyGeom(g,token); };
    no.onclick=function(){ try{localStorage.setItem(K_GEOM_SEEN,token);}catch(e){} hideBanner(); };
    bannerEl.appendChild(txt); bannerEl.appendChild(yes);
    // Locking from the banner does both halves at once: MCT starts republishing
    // on every layout change, and this app stops asking.
    if(window.BridgeLocks&&BridgeLocks.ok()){
      var lk=document.createElement('button'); lk.className='btn'; lk.textContent='\ud83d\udd13 Lock';
      lk.title='Follow this model\u2019s layout automatically. Spans, girder count, spacing and skew will update here whenever they change in MCT, without asking again.';
  ```
- **After:**
  ```js
    no.style.cssText='background:#fff;border:1.5px solid #c7d1db;padding:5px 12px;cursor:pointer;color:#46586b';
    yes.onclick=function(){ applyGeom(g,token); };
    no.onclick=function(){ try{localStorage.setItem(K_GEOM_SEEN,token);}catch(e){} hideBanner(); paintGeomPull(); };
    bannerEl.appendChild(txt); bannerEl.appendChild(yes);
    // Locking from the banner does both halves at once: MCT starts republishing
    // on every layout change, and this app stops asking.
    // Bridge Geometry hand-offs are never auto-followed (HANDOFF.md §3.5), so no Lock for them.
    if(window.BridgeLocks&&BridgeLocks.ok()&&!isBG(g)){
      var lk=document.createElement('button'); lk.className='btn'; lk.textContent='\ud83d\udd13 Lock';
      lk.title='Follow this model\u2019s layout automatically. Spans, girder count, spacing and skew will update here whenever they change in MCT, without asking again.';
  ```

HUNK 7 (≈ line 3360 of the old file)
- **Before:**
  ```js
  function applyGeom(g,token,silent){
    try{
      var what=silent?geomDelta(g):'';
      var inp=Object.assign({},g.inputs||{});
  ```
- **After:**
  ```js
  function applyGeom(g,token,silent){
    try{
      var bad=validateGeom(g);
      if(bad.length){
        if(!silent) alert('Geometry from '+(g&&g.producer||'the sender')+' was refused — nothing was changed:\n\n• '+bad.join('\n• '));
        else flash('⚠ Geometry from '+(g&&g.producer||'the sender')+' refused: '+bad[0],true);
        return false; }
      var what=silent?geomDelta(g):'';
      var inp=Object.assign({},g.inputs||{});
  ```

HUNK 8 (≈ line 3372 of the old file)
- **Before:**
  ```js
      // A design app sends d_e (exterior web → rail face); LLDF works with overhang OL and rail rL.
      if(inp.OL==null&&g.de!=null){ var rL=+($('rL')&&$('rL').value)||0; inp.OL=+((+g.de)+rL).toFixed(2); }
      applyState({inputs:inp});
      if(g.project&&$('mProject')&&!$('mProject').value) $('mProject').value=g.project;
      try{localStorage.setItem(K_GEOM_SEEN,token);}catch(e){}
      hideBanner();
      if(silent){
  ```
- **After:**
  ```js
      // A design app sends d_e (exterior web → rail face); LLDF works with overhang OL and rail rL.
      if(inp.OL==null&&g.de!=null){ var rL=+($('rL')&&$('rL').value)||0; inp.OL=+((+g.de)+rL).toFixed(2); }
      if(isBG(g)){
        // Bridge Geometry: overwrite ONLY the layout fields it sent. Start from the full current
        // state so section, appurtenance, beam-class and figure inputs are left exactly as they are.
        var full=serialize(false); full.inputs=Object.assign(full.inputs||{},inp);
        applyState(full);
      } else {
        applyState({inputs:inp});
      }
      var pn=projName(g);
      if(pn&&$('mProject')&&!$('mProject').value) $('mProject').value=pn;
      try{localStorage.setItem(K_GEOM_SEEN,token);}catch(e){}
      // Record the source in the saved state (new optional field) and mark it adopted.
      state.geomSource={producer:String(g.producer||''),producerFile:String(g.producerFile||''),
        producedAt:String(g.producedAt||''),project:pn,
        fields:['spans','spacings','skew','OL','OR','ts','depth'].filter(function(k){ return inp[k]!=null; })};
      if(window.BridgeXfer) BridgeXfer.markAdopted('lldfGeom','lldf',g.producedAt||'');
      renderGeomSource(); paintGeomPull();
      if(typeof scheduleAutosave==='function') scheduleAutosave();
      hideBanner();
      if(silent){
  ```

HUNK 9 (≈ line 3507 of the old file)
- **Before:**
  ```js
    var seen=null; try{seen=localStorage.getItem(K_GEOM_SEEN);}catch(e){}
    if(seen===token) return;
    // Locked = standing consent. Adopt straight away and never raise the banner.
    // The version guard above still gets the last word: a payload this build
    // cannot read is reported, not silently swallowed.
    if(window.BridgeLocks&&BridgeLocks.ok()&&BridgeLocks.isLocked('geometry')){
      if(applyGeom(g,token,true)) return;
    }
  ```
- **After:**
  ```js
    var seen=null; try{seen=localStorage.getItem(K_GEOM_SEEN);}catch(e){}
    if(seen===token) return;
    var bad=validateGeom(g);
    if(bad.length){ flash('⚠ Geometry from '+(g.producer||'a design app')+' refused: '+bad[0],true); return; }
    // Locked = standing consent. Adopt straight away and never raise the banner.
    // The version guard above still gets the last word: a payload this build
    // cannot read is reported, not silently swallowed.
    // Bridge Geometry is never auto-applied, even when locked: it always asks (HANDOFF.md §3.5).
    if(!isBG(g)&&window.BridgeLocks&&BridgeLocks.ok()&&BridgeLocks.isLocked('geometry')){
      if(applyGeom(g,token,true)) return;
    }
  ```

HUNK 10 (≈ line 3516 of the old file)
- **Before:**
  ```js
  }

  /* ---------- wire up ---------- */
  // Navigate between suite apps: post to the parent MCT when embedded (stay in one window), else open/return.
  ```
- **After:**
  ```js
  }

  /* ---------- IN: explicit "Pull from <producer>" and "Import hand-off (JSON)" (HANDOFF.md §1, §3.1) ----------
     Both only RAISE the prefill banner above; nothing is applied until "Prefill" is clicked there. */
  function _geomNewFlag(g){
    if(!g) return false;
    var at=null, seen=null; try{ at=localStorage.getItem(K_GEOM+'.updatedAt'); seen=localStorage.getItem(K_GEOM_SEEN); }catch(e){}
    // Senders that use BridgeXfer stamp .updatedAt; the older senders (MCT / PS-Beam / ST-Girder) do not,
    // so fall back to the banner's own "seen" token when .updatedAt does not belong to this payload.
    if(window.BridgeXfer&&at&&at===g.producedAt) return BridgeXfer.isNew('lldfGeom','lldf');
    return seen!==geomToken(g);
  }
  function paintGeomPull(){
    var b=$('bxGeomPull'); if(!b) return;
    var g=_geomAvail();
    b.textContent=(g?'Pull from '+(g.producer||'design app'):'Pull geometry')+(_geomNewFlag(g)?' ●':'');
    b.title=g?('Geometry sent by '+(g.producer||'a design app')+' at '+fmtWhen(g.producedAt)+(_geomNewFlag(g)?' — new data available, not yet adopted here':' — already adopted or dismissed')+'. Click to review it before applying.')
             :'Nothing has been sent on the geometry channel yet. Use "Send to LL & DL" in Bridge Geometry (or a design app).';
    b.style.fontWeight=_geomNewFlag(g)?'700':'';
  }
  function pullGeom(){
    if(!window.BridgeXfer){ alert('Hand-off helper is not available in this browser.'); return; }
    var r=BridgeXfer.read('lldfGeom','bridge-lldf-geometry',GEOM_SUPPORTED_VERSION);
    if(r.error){ alert('Cannot pull geometry: '+r.error); return; }
    var bad=validateGeom(r.payload);
    if(bad.length){ alert('Geometry from '+(r.payload.producer||'the sender')+' was refused — nothing was changed:\n\n• '+bad.join('\n• ')); return; }
    showBanner(r.payload,geomToken(r.payload));
    if(bannerEl&&bannerEl.scrollIntoView) try{ bannerEl.scrollIntoView({block:'nearest'}); }catch(e){}
  }
  function importGeomFile(file){
    if(!file||!window.BridgeXfer) return;
    BridgeXfer.importFile(file,'bridge-lldf-geometry',GEOM_SUPPORTED_VERSION,function(r){
      if(r.error){ alert('Cannot import this hand-off: '+r.error); return; }
      var bad=validateGeom(r.payload);
      if(bad.length){ alert('Geometry in this file was refused — nothing was changed:\n\n• '+bad.join('\n• ')); return; }
      showBanner(r.payload,geomToken(r.payload));
    });
  }

  /* ---------- wire up ---------- */
  // Navigate between suite apps: post to the parent MCT when embedded (stay in one window), else open/return.
  ```

HUNK 11 (≈ line 3605 of the old file)
- **Before:**
  ```js
    }
    autoPublish();
    checkGeom();
    window.addEventListener('storage',function(e){ if(!e.key||e.key===K_GEOM) checkGeom(); });
    // Locking from any app has to pull the pending layout in immediately rather
    // than waiting for MCT's next publish.
  ```
- **After:**
  ```js
    }
    autoPublish();
    var gp=$('bxGeomPull'); if(gp) gp.addEventListener('click',pullGeom);
    var gi=$('bxGeomImport'), gf=$('bxGeomFile');
    if(gi&&gf){ gi.addEventListener('click',function(){ gf.value=''; gf.click(); });
      gf.addEventListener('change',function(){ importGeomFile(gf.files&&gf.files[0]); }); }
    // Show the recorded source after any recalculation (project load, import, prefill).
    if(typeof window.run==='function'){ var _run2=window.run;
      window.run=function(){ var r=_run2.apply(this,arguments); try{ renderGeomSource(); }catch(e){} return r; }; }
    renderGeomSource(); paintGeomPull();
    checkGeom();
    window.addEventListener('storage',function(e){ if(!e.key||e.key===K_GEOM) checkGeom(); });
    window.addEventListener('storage',function(e){ if(!e.key||e.key.indexOf(K_GEOM)===0) paintGeomPull(); });
    // Locking from any app has to pull the pending layout in immediately rather
    // than waiting for MCT's next publish.
  ```

- **Check case (Bridge Geometry Example 2, "3-Span Skewed Overpass"):** stations 11+00 / 12+50 / 14+00 / 15+50 on a tangent, skew 25° at all supports, girders −22.5 … +22.5 at 9 ft, deck edges ±26 ft. Sent: spans 150 / 150 / 150 ft, θ = 25°, spacings 9 × 5, N_b = 6, O_L = O_R = −22.5 − (−26) = 3.5 ft. After "Prefill", lldf (type k defaults) gives the interior g_M = 0.6438 and g_V = 0.959, and the exterior g_M = 0.800 and g_V = 0.868. Before (lldf defaults: L = 120, 5 @ 9.75, θ = 0) the values were interior 0.7234 / 0.9349 and exterior 0.8923 / 0.8923. The change is only in the inputs; the method is unchanged.
- **How verified:** `node --check` on every inline script. jsdom end-to-end test with one shared localStorage stub: Bridge Geometry's real send dialog → lldf's real banner → Prefill. The inputs equal the payload, every other serialized input is unchanged, `geomSource` is saved, adopted is marked, the dot clears and the source line is in `#sheet`. The JSON export → import path was also tested. Wrong `_schema`, `schemaVersion` 2/3, corrupt JSON, a negative span, a non-numeric skew and `units.spans:"m"` are all refused (file and storage paths) with the inputs unchanged. An old-style MCT payload (string project, no units) still prefills as before, and the lock still auto-applies it, while a Bridge Geometry payload under lock only raises the banner. **No-hand-off regression:** the original and new lldf.html, run with an empty store, give identical `computeBridge` members/geo/Kg and identical `serialize(true)` for 4 input sets.
- **Other copies:** BridgeXfer v1 (unchanged here) is in index.html, lldf.html, psbeam.html, stgirder.html, Moving Load Generator.html, Bridge Geometry.html.
- **Open items:**
  - O-H1. The existing prefill for MCT / PS-Beam / ST-Girder calls `applyState({inputs})`, which also clears reference figures, beam-class overrides, load overrides and user loads (the MassDOT module's `applyState` wrapper resets them when absent). Not changed for those producers; the Bridge Geometry path avoids it. Fix for all producers?
  - O-H2. Validation now refuses a negative skew or a non-positive t_s / depth from MCT / PS-Beam / ST-Girder too (they previously applied). Confirm this is wanted.

## 2026-10-04 — PR: claude/fix-lldf-prefill-dataloss (PR #36: https://github.com/mlococo88/All-Structural/pull/36)

### B1. Geometry prefill wiped figures, beam-class overrides, load overrides and user loads   [bug fix] [no result change for the geometry itself]
- **Where:** Bridge Suite integration IIFE, function `applyGeom(g,token,silent)` (≈ line 3475). Anchor text: `var full=serialize(false); full.inputs=Object.assign(full.inputs||{},inp);`
- **Problem:**
  - Prefilling from an MCT Generator, PS-Beam or ST-Girder `bridgeSuite.v1.lldfGeom` payload called `applyState({inputs:inp})` with only the layout fields. This happened both when the banner's "Prefill" was clicked and when a locked auto-follow applied the payload.
  - The base `applyState` resets the §3.9 reference images when `obj.figures` is absent. The MassDOT load-distribution module's `applyState` wrapper resets `state.beamClass`, `state.loadOverrides` and `state.userLoads` to empty when they are absent.
  - So each prefill silently discarded:
    - the engineer's reference figures;
    - beam-classification overrides;
    - edited auto-load positions/weights;
    - added user loads.

    Autosave then persisted the loss.
  - The Bridge Geometry path, added in claude/conn-geometry-lldf, already applied the payload on top of the full current state. This fix uses that same path for every producer.
  - The dead-load distribution could change after a prefill, because overrides and user loads were dropped. With the fix, only the geometry fields the payload carries change, which is what the banner promises.
- **Governing provision:** n/a. No formula, factor, default, unit or code reference changed.
- **Before:**
  ```js
      if(isBG(g)){
        // Bridge Geometry: overwrite ONLY the layout fields it sent. Start from the full current
        // state so section, appurtenance, beam-class and figure inputs are left exactly as they are.
        var full=serialize(false); full.inputs=Object.assign(full.inputs||{},inp);
        applyState(full);
      } else {
        applyState({inputs:inp});
      }
  ```
- **After:**
  ```js
      // Overwrite ONLY the layout fields the payload carries (every producer). Start from the full
      // current state so section, appurtenance, beam-class, load-override, user-load and figure
      // inputs are left exactly as they are -- applyState({inputs:inp}) alone used to reset those.
      var full=serialize(false); full.inputs=Object.assign(full.inputs||{},inp);
      applyState(full);
  ```
  (On a tree without the Bridge Geometry connection, the Before is the single line `applyState({inputs:inp});`; replace it with the two lines `var full=…; applyState(full);`.)
- **Check case:** lldf defaults, plus one reference image, beam-class override {1:"interior"}, load override {railL:{plf:0.5}}, one user load (DC2, x = 10 ft, 0.1 klf), Structure No. "B-77", I = 123,456 in⁴.
  - **MCT payload** (spans 80/100, 6 beams @ 8, θ 20):
    - Before the fix, the image, beam class, load override and user load were all lost.
    - After the fix, all four are kept. Spans 80/100, spacings 8 ×5 and θ 20 are applied as before, and nothing else changes (I, type and title block are kept; a blank Project is filled from the payload as before).
  - **PS-Beam payload** (span 110, 5 @ 9, t_s 8.5, d 63, θ 10, d_e 2.25): same result.
    - t_s and d are applied.
    - O_L = 2.25 ft, the same as before the fix (see open item O-B1).
- **How verified:**
  - `node --check` on all inline scripts.
  - jsdom test `dataloss.js` (scratch): 10 failures on the pre-fix file, all pass after.
  - The connection tests (e2e, legacy/lock, BG → lldf → Moving Load chain) still pass.
  - No-hand-off regression: identical `computeBridge` results and `serialize(true)` against origin/main for 4 input sets.
- **Other copies:** none (lldf-only code).
- **Open items:**
  - O-B1. `applyGeom` converts a sender's d_e to an overhang with `rL=+($('rL')&&$('rL').value)||0`, but lldf has no `#rL` element. So O_L = d_e, not d_e + the rail face offset (`faceL`/`railOffL`). This affects PS-Beam / ST-Girder prefills that send d_e. Not changed (it changes an input value) — fix to use `faceOffset("L")`?


## 2026-10-05 — PR: claude/fix-lldf-de-railface

### F-rail. d_e from PS-Beam / ST-Girder now includes the rail-face offset   [calc input change] [more conservative]
- **Where:** `applyGeom` in the Bridge Suite integration block (≈ line 3474). Anchor text: `if(inp.OL==null&&g.de!=null)`
- **Problem:** a design app sends d_e (exterior web → barrier face). LLDF stores the overhang OL and computes d_e = OL − rL, where rL = `faceOffset("L")` (the barrier-face offset from the deck edge). The conversion read rL from a `#rL` element that does not exist, so rL was always 0 and OL = d_e. LLDF therefore used d_e − rL, which is too small by the rail-face offset. The engineer approved the fix on 2026-10-05.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 4.6.2.2.1 (d_e definition) and Table 4.6.2.2.2d-1 (e = 0.77 + d_e/9.1).
- **Before:**
  ```js
  if(inp.OL==null&&g.de!=null){ var rL=+($('rL')&&$('rL').value)||0; inp.OL=+((+g.de)+rL).toFixed(2); }
  ```
- **After:**
  ```js
  if(inp.OL==null&&g.de!=null){ var rL=+faceOffset("L")||0; inp.OL=+((+g.de)+rL).toFixed(2); }
  ```
- **Check case:** PS-Beam payload with d_e = 2.25 ft, 5 girders @ 9 ft, L = 110 ft, t_s 8.5 in, skew 10°, depth 63 in. LLDF default rail face = 1.50 ft.
  - Before: OL = 2.25, d_e(LLDF) = 0.75. e_M = 0.77 + 0.75/9.1 = 0.852. Exterior gM = 0.744 (rigid governs), gV = 0.767, fatM = 0.528.
  - After: OL = 3.75, d_e(LLDF) = 2.25, matching the sent value. e_M = 0.77 + 2.25/9.1 = 1.017. Exterior gM = 0.833 (one-lane lever rule governs), gV = 0.859, fatM = 0.694.
- **How verified:** jsdom, with lldf's real prefill button on main vs the fixed file (`railface.js`, `railface2.js`). The earlier data-loss test still passes, except its old-mapping assertion for OL, which now correctly reads 3.75.
- **Other copies of this code:** none. The open item recorded in #36 is now resolved.

## 2026-10-12 — PR: claude/sweep-lldf (PR #160: https://github.com/mlococo88/All-Structural/pull/160)

Open-item sweep (inventory section 2). Engineer's instruction 2026-10-12: work through the open items using best judgement, and list what needs the engineer. Basis: AASHTO LRFD **10th Ed. (2024)**.

Changes:
- d_e upper-bound clamp removed (LLDF-O1, **calc**).
- n from f′c for concrete girders (LLDF-O5, **calc**).
- Separate moment / shear skew, and use of Bridge Geometry's `skewDetail` (follow-up to BG-OH2, **calc**).
- Signed skew accepted as |θ| (LLDF-OH2, **calc** for a negative entry).
- N_b = 3 lever rule over every truck count (LLDF-O8, **calc**, no change found).
- `perFootStrip` flag (LLDF-O4, sender half).
- Edition basis line (LLDF-O9).

The shared `bridgeSuite.v1.*` bootstrap blocks, BridgeXfer, BridgeLocks and BridgeProjects are **not** touched. Saved data: three new optional input fields (`skewV`, `fcGirder`, `fcDeck`). Older saves load with them blank and give the same results, except where O1, O8 or OH2 apply (see each check case).

### SW1. LLDF-O1: d_e no longer clamped at the upper bound of its range   [calc change] [MORE conservative]
- **Where:**
  - `memberDF(p,geo,Kg,skew,j)`, exterior branches of the box (f/g), spread box (b/c) and multicell (d) types. Anchors: `de=Math.min(de0,2.0)`, `de=Math.max(Math.min(de0,4.5),0)`, `de=Math.max(Math.min(de0,5.0),-2.0)`.
  - `bridgeWarnings`, d_e range block. Anchor: `else if(BOX.has(p.type)){ hi=2.0;`.
  - `memberSteps`, box d_e step. Anchor: `d_e=\\min\\!\\left(O-f,\\ 2.0\\right)`.
- **Problem:**
  - Above the range of applicability (adjacent box ≤ 2.0 ft, spread box ≤ 4.5 ft, multicell ≤ 5.0 ft), d_e was limited to the bound. That lowers e and the exterior DF, which is unconservative.
  - A warning existed (F2), but the lower value was still used.
  - The lower-bound clamps (spread box 0, multicell −2.0, beam-slab −1.0) raise e and are kept.
- **Default picked:** use the actual d_e (extrapolate) and keep the out-of-range warning. It now reads: "The e-factor equations are extrapolated with the actual d_e (not limited to X ft, which would lower e); check the exterior girder by another method." There is no option: neither choice is "in range", and the clamp is the unconservative one.
- **Governing provision:** AASHTO LRFD 10th Ed., with the ranges of applicability given in the same tables:
  - Table 4.6.2.2.2d-1 (e for moment): box f/g 1.125 + d_e/30 and 1.04 + d_e/25; spread box 0.97 + d_e/28.5.
  - Table 4.6.2.2.3b-1 (e for shear): box 1.25 + d_e/20 and 1 + ((d_e + b/12 − 2.0)/40)^0.5; spread box 0.8 + d_e/10; multicell 0.64 + d_e/12.5.
- **Before:**
  ```js
    const side=(j===0)?"L":"R", de0=(side==="L")?geo.deL:geo.deR, de=Math.min(de0,2.0);
  ...
    const side=(j===0)?"L":"R", de0=(side==="L")?geo.deL:geo.deR, de=Math.max(Math.min(de0,4.5),0);
  ...
    const side=(j===0)?"L":"R", de0=(side==="L")?geo.deL:geo.deR, de=Math.max(Math.min(de0,5.0),-2.0);
  ```
  ```js
    else if(BOX.has(p.type)){ hi=2.0; clampHi=true; }
    else if(p.type==="bc"){ lo=0.0; hi=4.5; clampLo=clampHi=true; }
    else if(p.type==="d"){ lo=-2.0; hi=5.0; clampLo=clampHi=true; }
  ```
- **After:**
  ```js
    // d_e above the 2.0 ft range limit is NOT clamped (the clamp lowered e: unconservative); the
    // e-equations are extrapolated and bridgeWarnings says so.
    const side=(j===0)?"L":"R", de0=(side==="L")?geo.deL:geo.deR, de=de0;
  ...
    // lower limit 0 kept (raises e); no upper clamp at 4.5 ft (extrapolated; the clamp lowered e)
    const side=(j===0)?"L":"R", de0=(side==="L")?geo.deL:geo.deR, de=Math.max(de0,0);
  ...
    // lower limit −2.0 kept (raises e); no upper clamp at 5.0 ft (extrapolated; the clamp lowered e)
    const side=(j===0)?"L":"R", de0=(side==="L")?geo.deL:geo.deR, de=Math.max(de0,-2.0);
  ```
  ```js
    else if(BOX.has(p.type)){ hi=2.0; }
    else if(p.type==="bc"){ lo=0.0; hi=4.5; clampLo=true; }
    else if(p.type==="d"){ lo=-2.0; hi=5.0; clampLo=true; }
  ```
  - The extrapolation message replaces `The e-factor equations are extrapolated beyond their range; check the exterior girder by another method.` The `clampHi` branch is now unused.
  - The box d_e calculation step changes from `d_e=min(O−f, 2.0)` ("d_e limited to 2.0 ft for box beams") to `d_e=O−f`, with the note: "Range of applicability d_e ≤ 2.0 ft; a larger d_e is used as is (the e-equations are extrapolated, which gives a larger e than limiting d_e to 2.0 ft)."
- **Check case 1 (type f, adjacent boxes):**
  - Inputs: L = 120 ft, b = 48 in, I = 110,499 in⁴, J = 200,000 in⁴, N_b = 8 @ 4 ft, O_L = 4.0 ft, rail face 1.5 ft (curb 18 in), so d_e = 2.50 ft; θ = 20°.
  - Common values: k = 2.5(8)^−0.2 = 1.6494. Interior g: M1 = 0.15585, M2 = 0.26583, V1 = 0.40769, V2 = 0.43117. f_θ,M = 1.05 − 0.25 tan 20° = 0.95901. f_θ,V = 1 + (12×120/(90×33))√tan 20° = 1.29251.
  - Before (d_e = 2.0):
    - e_M1 = 1.125 + 2.0/30 = 1.19167; e_M2 = 1.04 + 2.0/25 = 1.12000.
    - g_M = max(1.19167×0.15585, 1.12×0.26583) × 0.95901 = 0.29773 × 0.95901 = **0.2855**.
    - e_V1 = 1.35; e_V2 = 1 + √((2.0 + 4 − 2)/40) = 1.31623.
    - g_V = max(1.35×0.40769, 1.31623×0.43117) × 1.29251 = 0.56751 × 1.29251 = **0.7335**.
  - After (d_e = 2.5):
    - e_M2 = 1.14000, so g_M = 1.14 × 0.26583 × 0.95901 = **0.2906**.
    - e_V2 = 1 + √(4.5/40) = 1.33541, so g_V = 1.33541 × 0.43117 × 1.29251 = **0.7442**.
    - Fatigue: M 0.1484 → 0.1505; V 0.5928 → 0.6038.
- **Check case 2 (type b/c, spread box):**
  - Inputs: L = 100 ft, d = 48 in, S = 11 ft (4 beams), O_L = 7 ft, rail face 1.5 ft, so d_e = 5.50 ft. g_int,V2+ = (11/7.4)^0.8 (48/1200)^0.1 = 0.99526.
  - Before (d_e = 4.5): e_V = 0.80 + 4.5/10 = 1.25, giving 1.24407. That is below the one-lane lever rule 1.2545, so g_V = **1.2545**.
  - After (d_e = 5.5): e_V = 1.35, so g_V = 1.35 × 0.99526 = **1.3436**.
  - Moment is unchanged: e_M·g = 0.8246, below the lever rule 1.2545.
- **Check case 3 (type d, multicell):**
  - Inputs: L = 100 ft, d = 60 in, S = 12 ft, O_L = 7 ft, so d_e = 5.50 ft. g_int,V2+ = (12/7.3)^0.9 (60/1200)^0.1 = 1.15923.
  - Before: e_V = 0.64 + 5.0/12.5 = 1.04, giving 1.2056 (below the lever rule 1.25), so g_V = **1.25**.
  - After: e_V = 1.08, so g_V = **1.2520**.
- **d_e inside the range:** no change. Checked for types b/c, d, f and g.

### SW2. LLDF-O5: modular ratio n from the girder and deck f′c for concrete girders   [calc change] [MORE conservative]
- **Where:**
  - HTML `#sectRow`: the n row, and a new row `#fcGirder` / `#fcDeck`.
  - New helpers `fcInput` and `nFromFc` (before `readInputs`).
  - `readInputs`, `applySection`, `serialize`, `applyState`.
  - A new `input` listener after the `stdSection` listener.
  - `bridgeWarnings`, and the `memberSteps` K_g step (n shown with 2 decimals).
  - Anchors: `id="n" value=`, `function nFromFc(`, `const nc=nFromFc(fcInput("fcGirder"),fcInput("fcDeck"));`, `["fcGirder","fcDeck"].forEach(id=>$(id).addEventListener`, `Modular ratio n = `.
- **Problem:** picking a concrete library section set n = 1, and the fresh page had n = 1 for an AASHTO Type IV. AASHTO n = E_B/E_D. With a girder f′c above the deck f′c, n ≈ 1.1–1.3, which raises K_g and the moment DFs.
- **Default picked:**
  - Two new inputs, "Girder / deck f′c", with fresh-page values 8.0 / 4.0 ksi.
  - For a concrete girder (beam shape not "Steel I-beam"), a library pick or an f′c edit sets n = E_c,girder / E_c,deck, rounded to 0.01. n stays editable.
  - A design-app section lock (geometry or psSection) still wins: f′c edits do not change n then.
  - Steel picks keep n = 8 (unchanged).
  - If an f′c is blank, a library pick sets n = 1 as before, and an info note asks for f′c.
  - If both f′c are given and n differs from the computed value by more than 0.006, a warning says so (not while locked).
- **Governing provision:** AASHTO LRFD 10th Ed.:
  - Eq. 4.6.2.2.1-1 (K_g = n(I + A e_g²)) and Eq. 4.6.2.2.1-2 (n = E_B/E_D).
  - Eq. 5.4.2.4-1, E_c = 120,000 K₁ w_c^2.0 f′c^0.33. K₁ = 1, and it cancels in the ratio.
  - w_c for normal-weight concrete per Table 3.5.1-1: 0.145 kcf for f′c ≤ 5.0 ksi; 0.140 + 0.001 f′c for 5.0 < f′c ≤ 15.0 ksi (**verify** the table values against the printed 10th Ed.).
- **Before:**
  ```html
              <div class="frow"><label>Modular ratio <span class="sym">n</span></label><div class="fval"><input type="number" id="n" value="1" step="0.1"/><span class="u"></span></div></div>
  ```
  ```js
    else { $("I").value=s.I; $("A").value=s.A; if(s.yb!=null) $("eg").value=((s.d-s.yb)+ts/2).toFixed(2); $("n").value=1; }
  ```
- **After:**
  ```html
              <div class="frow"><label>Modular ratio <span class="sym">n</span></label><div class="fval"><input type="number" id="n" value="1.31" step="0.1" title="n = E_B / E_D (Eq. 4.6.2.2.1-2). For a concrete girder it is computed from the girder and deck f&prime;c below (Eq. 5.4.2.4-1); you can still type a value."/><span class="u"></span></div></div>
              <div class="frow"><label>Girder / deck <span class="sym">f&prime;<sub>c</sub></span> <span style="font-size:10.5px;color:var(--muted)">concrete girder: sets n</span></label><div class="fval"><input type="number" id="fcGirder" value="8.0" step="0.5" style="width:72px" title="(see file)"/><span class="u">ksi</span><input type="number" id="fcDeck" value="4.0" step="0.5" style="width:72px" title="Deck concrete f&prime;c."/><span class="u">ksi</span></div></div>
  ```
  ```js
  function fcInput(id){ const e=$(id); if(!e||e.value==="") return null; const v=+e.value; return (isFinite(v)&&v>0)?v:null; }
  function nFromFc(fcB,fcD){
    if(!(fcB>0&&fcD>0)) return null;
    const wc=f=>f<=5.0?0.145:0.140+0.001*f, Ec=f=>120000*Math.pow(wc(f),2)*Math.pow(f,0.33);
    return Math.round(Ec(fcB)/Ec(fcD)*100)/100;
  }
  ```
  ```js
    else { $("I").value=s.I; $("A").value=s.A; if(s.yb!=null) $("eg").value=((s.d-s.yb)+ts/2).toFixed(2);
      // n = E_girder/E_deck from the two f'c (was hard-set to 1, which understates K_g); 1 if f'c is blank.
      const nc=nFromFc(fcInput("fcGirder"),fcInput("fcDeck")); $("n").value=(nc!=null?nc:1); }
  ```
  - `readInputs` adds `fcGirder:fcInput("fcGirder"),fcDeck:fcInput("fcDeck")`.
  - `serialize` adds `inputs.fcGirder` / `inputs.fcDeck` only when they are not blank. `applyState` sets them blank when absent.
  - The K_g step and its "where" row show n with `f2` (was `f1`, which printed 1.31 as "1.3").
- **Check case (fresh page):**
  - Inputs: type k, AASHTO Type IV (I = 260,730 in⁴, A = 789 in², e_g = 35.5 in), L = 120 ft, t_s = 8 in, S = 9.75 ft, 5 beams.
  - E_c,girder = 120,000 × 0.148² × 8^0.33 = 5,220.6 ksi. E_c,deck = 120,000 × 0.145² × 4^0.33 = 3,986.5 ksi. n = 1.3096, rounded to **1.31**.
  - Before (n = 1):
    - K_g = 260,730 + 789 × 35.5² = **1,255,067 in⁴**.
    - (K_g/12Lt_s³)^0.1 = (1,255,067/737,280)^0.1 = 1.05464.
    - g_M,2+ = 0.075 + (9.75/9.5)^0.6 (9.75/120)^0.2 × 1.05464 = 0.075 + 1.015702 × 0.605309 × 1.05464 = **0.7234**.
    - Fatigue M = g_M,1/1.2 = 0.48974/1.2 = **0.4081**.
  - After (n = 1.31):
    - K_g = **1,644,138 in⁴**; the stiffness term = 1.08350.
    - g_M,2+ = **0.7411**; fatigue M = 0.50150/1.2 = **0.4179**.
  - Only the interior girders B2–B4 change. The exterior girders (lever rule 0.892) and all shear DFs (no K_g term without skew) are unchanged.
  - Library pick AASHTO IV with f′c 8/4: n 1 → 1.31. Other f′c pairs: 6/4 gives n = 1.16; 6/5 gives 1.08; 10/5 gives 1.35.
- **Saved data:** older saves and autosaves load with both f′c blank and **their own n**, so their results do not change. An info note then asks for f′c when n ≤ 1 on a concrete girder.

### SW3. Separate skew for shear θ_V; Bridge Geometry `skewDetail` used (follow-up to BG-OH2)   [calc change: new optional input] [MORE conservative for moment when used; shear uses the sender's largest |θ|]
- **Where:**
  - HTML: new row `#skewV` under "Skew angle θ".
  - Main script: `skewFactors`; `memberDF` (spread box `fV`, multicell `fVext`/`fVint`); `bridgeWarnings`; `inputErrors`; `memberSteps` (all shear skew steps); `readInputs` (`skewVInput`); `serialize`/`applyState`; `simpleIds`.
  - Integration block: new `geomSkews(g)`; `geomOverwriteList`, `geomDelta`, `applyGeom`, the `renderGeomSource` labels, `GEOM_DRIVEN_IDS`, `buildDFPayload`.
  - Anchors: `id="skewV"`, `function skewFactors(p,geo,Kg){`, `skew.tanV`, `Separate skews:`, `function geomSkews(g){`, `var gsk=geomSkews(g);`, `payload.skewShear`.
- **Problem:**
  - lldf takes one θ and uses it for both the moment reduction and the shear correction.
  - Bridge Geometry (fixlog "Bridge Geometry" 2026-10-12 W1) now sends the moment value by default. It sends both values in the optional top-level `skewDetail`: `moment` = smallest |θ| (0 if adjacent supports differ by more than 10°) and `shear` = largest |θ|. It asks for a second run for the other action.
- **After:**
  ```js
    const th=Math.abs(+p.skew||0), thV=(p.skewV!=null&&isFinite(p.skewV))?Math.abs(+p.skewV):th;
    if(th<=0&&thV<=0) return {active:false,scfM:1,scfV:1,c1:0,thU:0,th:0,thV:0,thVU:0,tanV:0,kind:"none"};
    const thU=Math.min(th,60), rad=thU*Math.PI/180, tan=Math.tan(rad);
    const thVU=Math.min(thV,60), tanV=Math.tan(thVU*Math.PI/180);
  ```
  - Every shear correction uses `tanV` instead of `tan`: box `Math.sqrt(Math.max(0,tanV))`, beam-slab `…*tanV`, spread box and multicell `skew.tanV`. The moment corrections are unchanged.
  - With θ_V blank, `thV = th`, and every result is identical to before.
  ```js
  function geomSkews(g){
    var i=(g&&g.inputs)||{}, sd=g&&g.skewDetail;
    var ok=function(v){ return typeof v==='number'&&isFinite(v)&&Math.abs(v)<90; };
    if(sd&&typeof sd==='object'&&ok(sd.moment)&&ok(sd.shear)){
      var m=+Math.abs(sd.moment).toFixed(3), v=+Math.abs(sd.shear).toFixed(3);
      return {skew:m, skewV:(Math.abs(v-m)>1e-9)?v:'', fromDetail:true};
    }
    if(i.skew!=null) return {skew:Math.abs(+i.skew), skewV:'', fromDetail:false};
    return null;
  }
  ```
  - `applyGeom`, after the d_e → O_L line: `delete inp.skewV; var gsk=geomSkews(g); if(gsk){ inp.skew=gsk.skew; inp.skewV=gsk.skewV; }`.
  - The banner lists "Skew θ (moment): a → b deg" and "Skew for shear θ_V: a → b deg / blank (= θ)".
- **Behaviour:**
  - A Bridge Geometry hand-off with a valid `skewDetail` sets θ = `skewDetail.moment` and θ_V = `skewDetail.shear` (blank when they are equal). This happens whichever single value the engineer chose to send in `inputs.skew`, so one run gives both.
  - A hand-off with a skew but no `skewDetail` (MCT, PS-Beam, ST-Girder, older Bridge Geometry) sets θ and clears θ_V. A stale θ_V can never survive a new layout.
  - An invalid `skewDetail` is ignored.
  - `skewDetail` is still not saved; only the resulting `skew`/`skewV` inputs are.
  - The DF hand-off adds `skewShear` (θ_V) only when θ_V is entered. `skew` stays the moment θ.
- **Governing provision:** AASHTO LRFD 10th Ed.:
  - Art. 4.6.2.2.2e and Table 4.6.2.2.2e-1: moment reduction, including the 10° adjacent-support rule (**verify** the wording against the printed 10th Ed.).
  - Art. 4.6.2.2.3c and Table 4.6.2.2.3c-1: shear correction at the obtuse corner.
- **Check case:**
  - Inputs: type k with n = 1, so the inputs match the old defaults: L = 120 ft, S = 9.75 ft, t_s = 8 in, K_g = 1,255,067 in⁴.
  - c₁ = 0.25 (1,255,067/737,280)^0.25 (9.75/120)^0.5 = 0.25 × 1.14225 × 0.28504 = 0.081398.
  - Shear factor at 40°: 1 + 0.20 × (737,280/1,255,067)^0.3 × tan 40° = 1 + 0.2 × 0.85251 × 0.83910 = 1.14307.
  - Single θ = 40° (before, the only option; the "shear" run):
    - f_θ,M = 1 − 0.081398 × 0.83910^1.5 = 0.93743.
    - Interior g_M = 0.72339 × 0.93743 = **0.6781**; g_V = 0.93487 × 1.14307 = **1.0686**.
  - θ = 30°, θ_V = 40° (after, from `skewDetail` moment 30 / shear 40):
    - f_θ,M = 1 − 0.081398 × 0.57735^1.5 = 0.96429.
    - Interior g_M = **0.6976**: +2.9 %, more conservative than the 40° moment. g_V = **1.0686**, the same as the 40° run.
    - Exterior g_M 0.8365 → 0.8604; g_V 1.020, unchanged.
  - Bridge Geometry demo (supports 0° / 15° / 0°): `skewDetail` moment 0, shear 15, so θ = 0 and θ_V = 15. No moment reduction; the shear factor is taken at 15°.

### SW4. LLDF-OH2: a signed (negative) skew is accepted and used as |θ|   [calc change for a negative entry] [shear MORE conservative; moment per the code]
- **Where:**
  - `validateGeom`. Anchor: `must be |θ| < 90 deg`.
  - `geomSkews` / `applyGeom` (SW3).
  - `readInputs`. Anchor: `skew:Math.abs(+$("skew").value)`.
  - `skewFactors` (`Math.abs`).
  - `serialize`. Anchor: `skew:+$("skew").value`.
- **Problem:**
  - A negative skew from MCT / PS-Beam / ST-Girder was refused by the hand-off validation added with the Bridge Geometry connection.
  - A negative skew typed by hand gave **no** skew correction at all (`th<=0` made the skew inactive), so the shear correction was silently lost.
  - The sign of θ does not enter Tables 4.6.2.2.2e-1 / 4.6.2.2.3c-1.
- **Before:**
  ```js
    if(i.skew!=null&&(!fin(i.skew)||i.skew<0||i.skew>=90)) e.push('skew = '+i.skew+' (must be 0 ≤ θ < 90 deg)');
  ```
  ```js
      ts:+$("ts").value,depth:+$("depth").value,skew:+$("skew").value,
  ```
- **After:**
  ```js
    // A negative (signed) skew is accepted and used as |θ|: the sign does not affect the DFs (LLDF-OH2).
    if(i.skew!=null&&(!fin(i.skew)||Math.abs(i.skew)>=90)) e.push('skew = '+i.skew+' (must be |θ| < 90 deg)');
  ```
  ```js
      ts:+$("ts").value,depth:+$("depth").value,skew:Math.abs(+$("skew").value),   // sign ignored (|θ|)
  ```
  - `serialize` writes the skew **as entered** (`skew:+$("skew").value`), so saved files keep the sign.
  - The DF hand-off `skew` is |θ|.
  - A non-positive t_s or depth is still refused (unchanged).
- **Check case:** type k, n = 1, θ = −40° entered.
  - Before: interior g_M 0.7234 / g_V 0.9349; exterior 0.8923 / 0.8923. No skew correction was applied.
  - After: identical to +40°: interior 0.6781 / 1.0686; exterior 0.8365 / 1.020.
  - An MCT payload with skew −20 was refused before ("must be 0 ≤ θ < 90 deg"). It now prefills θ = 20.

### SW5. LLDF-O8: N_b = 3 lever rule takes the governing of every multi-truck count   [calc change] [never less conservative; no change found]
- **Where:** `memberDF`, beam-slab interior and exterior N_b = 3 branches. Anchors: `} else if(n3){ // Nb=3`, `} else if(n3){ const lv2=`. `memberSteps` `n3Step` now shows the truck count.
- **Before:**
  ```js
          const lv1=leverConfig(p,geo,j,1), lv2=leverConfig(p,geo,j,2);
  ...
      } else if(n3){ const lv2=leverConfig(p,geo,j,2); n3info={lv2,eqM:mE};
  ```
- **After:**
  ```js
          // lv2 = governing of N = 2..N_L trucks (leverMulti), as for S > 16 ft (was 2 trucks only)
          const lv1=leverConfig(p,geo,j,1), lv2=leverMulti(p,geo,j);
  ...
      } else if(n3){ const lv2=leverMulti(p,geo,j); n3info={lv2,eqM:mE};   // governing of N = 2..N_L trucks
  ```
- **Governing provision:** AASHTO LRFD 10th Ed.:
  - Tables 4.6.2.2.2b-1 / 4.6.2.2.3a-1 / 4.6.2.2.2d-1 / 4.6.2.2.3b-1: for N_b = 3, moment is the lesser of the equation and the lever rule, and shear is by the lever rule.
  - Art. 3.6.1.1.2: multiple presence factors 1.00 / 0.85.
- **Check case:**
  - `leverMulti` returns the 2-truck configuration whenever only two lanes exist, so nothing changes there.
  - Grid tried: types k and a, 3 girders, S = 8–16 ft, O = 2–6 ft, L = 100 ft, including 3-lane roadways. **No result changed**: three trucks × 0.85 never beat two trucks × 1.00 on three girders.
  - Hand check (interior girder, S = 14 ft):
    - 2 trucks, wheels at −8 / −2 / +2 / +8 ft: R = ½(0.429 + 0.857 + 0.857 + 0.429) = 1.286, so g = 1.286.
    - 3 trucks centred, wheels at ±3 / ±7 / ±13 ft: R = 1.357, so g = 0.85 × 1.357 = 1.153, less than 1.286.

### SW6. LLDF-O4 (sender half): `perFootStrip:true` on the CIP slab DF hand-off   [hand-off: new optional field] [no result change]
- **Where:** `buildDFPayload`, before `return payload;`. Anchor: `payload.perFootStrip=true`.
- **After:**
  ```js
    if(p.skewV!=null) payload.skewShear=+p.skewV;
    if(p.type==='slab') payload.perFootStrip=true;
  ```
- For the slab type, `gM`/`gV`/`fatM`/`fatV` are per 1-ft strip; the flag says so.
- The flag is absent for every other type, so their payloads are byte-identical to before (checked).
- **Receivers are not changed** (other tools; see "Remaining open items").

### SW7. LLDF-O9: edition basis line   [docs] [no result change]
- **Where:** title block. Anchor: `<div class="sub">AASHTO LRFD Bridge Design Specifications`.
- **Before:** `AASHTO LRFD Bridge Design Specifications · MassDOT Bridge Manual Part I`
- **After:** `AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024) · MassDOT Bridge Manual Part I`. It is inside `#sheet`, so it prints.

### Closed without a code change
- **LLDF-O7 (CIP slab strip width on the clear roadway; no slab skew factor, Eq. 4.6.2.3-3):** both are conservative. A narrower W gives a smaller E and so a larger 12/E. The skew factor r ≤ 1.0 would only reduce the strip force. Kept as is by default, and noted on the record.
- **LLDF-H1 (DF payload `project` is a string; no `producerFile`):** kept for the existing receivers, and documented in HANDOFF.md §4.3. No change.
- **O-H1 (prefill wiped user data):** fixed by B1 (2026-10-04).
- **O-B1:** fixed by F-rail (2026-10-05).

### How verified
- `node --check` on all nine inline scripts.
- Headless Chromium (Playwright), origin/main vs branch, with the same harness (scratchpad `lldfsw/run.js`, `cmp.js`, `explore.js`, `handoff.js`, `fc.js`). The page needs no CDN (KaTeX is inlined). The only console error, on both, is the blocked Google Fonts request.
- Regression set: the fresh page, 17 saved-input sets and 4 library picks.
  - The sets cover types a, k, e, b/c, d, f, g and slab; 1 and 3 spans; N_b = 3; skews 0 / 35 / 40 / −40; d_e inside and outside the range.
  - Compared: all per-region member DFs (`computeBridge` for every span and pier region), `serialize(true)`, the `bridgeSuite.v1.lldf` payload, and the warnings.
  - Every difference is explained:
    - fresh-page n (SW2);
    - the −40° case (SW4);
    - f_de_hi (SW1);
    - the slab `perFootStrip` flag (SW6);
    - warning texts: the SW1 wording, and the SW2 n note on concrete girders with n = 1 and blank f′c.
  - Everything else is identical. This includes old saves loaded with n = 1 (their n and results are kept) and the serialized inputs (no new keys when the new fields are blank). Hand-off timestamps are excluded from the comparison.
- d_e grid (`explore.js`, 41 configurations): results change only where d_e is above the upper bound and the e-factor governs (SW1 check cases 2 and 3).
- Hand-off (`handoff.js`), through the real "Pull geometry" → banner → "Prefill" path:
  - Bridge Geometry with `skewDetail` 30/40: θ 30, θ_V 40. The banner lines are correct, and `geomSource.fields` includes `skewV`.
  - Equal skews: θ_V blank.
  - `skewDetail` 0/15 with 15 sent: θ 0, θ_V 15.
  - No `skewDetail`: θ as sent, and a stale θ_V is cleared.
  - MCT payload with skew −20: refused on main; θ = 20 on the branch.
  - No page errors.
- f′c / n behaviour (`fc.js`): library picks, f′c edits, a typed n (warning), blank f′c (n = 1 and the note), steel (n = 8, f′c ignored).
- Screenshots looked at (scratchpad `lldfsw/shots/`): the skew rows after a prefill, the banner, the section-property row (wide and 420 px), and the box skew steps with θ ≠ θ_V.

### Needs engineer
- **Q-L1 (LLDF-O5 defaults):**
  - Confirm the fresh-page f′c defaults (8.0 ksi girder / 4.0 ksi deck, n = 1.31), or give the office defaults.
  - Confirm that w_c per Table 3.5.1-1 (0.140 + 0.001 f′c above 5 ksi) is the intended basis. The alternative is one unit weight for both concretes, which gives n = (f′c,B/f′c,D)^0.33 = 1.257 for 8/4.
  - Recommendation: keep both.
- **Q-L2 (SW3):** a Bridge Geometry hand-off with `skewDetail` now fills both θ (moment) and θ_V (shear), whichever single value the sender's dialog chose. Recommendation: keep, since one run gives code-correct moment and shear DFs. Bridge Geometry's dialog notes still mention a second run; that text can be relaxed in a Bridge Geometry PR.
- **LLDF-O2 (N_b = 3 exterior):** keep `min(e·g_int,eq, lever)` (current), or apply e to the reduced interior value? Recommendation: keep the current reading (the rigid floor still applies).
- **LLDF-O3 (negative-region K_g):** add a separate negative-region K_g input? Recommendation: if the owner requires it, add an optional "K_g,neg" used only for the pier regions.
- **LLDF-O6 ("two adjacent beams" relief):** keep the −P·a/S relief on the first interior beam (statics), or drop it like the MassDOT pile-cap option? Recommendation: MassDOT to confirm; keep statics meanwhile.

### Remaining open items
- **LLDF-S10 (postMessage source check):**
  - The only `message` listener in lldf.html is the `whois` responder in `BridgeApps.announce`. It sits in the shared bootstrap block, which is also in index.html, psbeam.html and stgirder.html (see fixlog/index.md R2).
  - The listener only re-sends the app's own name and file.
  - Recommendation: add `if(e.source!==window.parent) return;` in all four files in one shared-snippet PR. Not changed here (shared block).
- **LLDF-O4 (receivers):** index.html, psbeam.html, stgirder.html and Moving Load Generator.html should refuse or label a DF payload with `perFootStrip:true` (per-foot strip factors) before using `gM`/`gV` as per-girder factors. Separate PRs per receiver.
- **HANDOFF.md (docs):** not edited here (tool file and fix log only).
  - §4.3: add the optional `skewShear` and `perFootStrip` fields to `bridge-lldf-factors`.
  - §4.2: note that lldf reads `skewDetail.moment` / `.shear`.

## 2026-10-12 — PR: claude/bootstrap-sync (shared `bridgeSuite.v1.*` bootstrap; PR #165: https://github.com/mlococo88/All-Structural/pull/165)

Cross-tool sync of the shared bootstrap blocks. The same change is in index.html, lldf.html, psbeam.html and stgirder.html (CLAUDE.md §3). No engineering formula, factor, unit or code reference changed; no computed value changes. Storage keys and saved formats are unchanged (the hand-off map keeps its key and entry format; it only loses old entries).

This closes **LLDF-S10** (sweep entry above).

### XS1. `whois` responder answers only the framing page, the opener, or an own frame (X-S10, LLDF-S10)   [robustness] [no result change]
- **Where:** `BridgeApps.announce()` in the "SHARED APP PATHS" block. Anchor: `d.source==='bridge-suite'&&d.whois`.
- **Before:**
  ```js
    try{ window.addEventListener('message',function(e){
      var d=e&&e.data; if(d&&d.source==='bridge-suite'&&d.whois) send();
    }); }catch(e){}
  ```
- **After:**
  ```js
    // Only the page framing this one, the window that opened it, or a frame
    // this window holds may ask (X-S10; same rule as the abutment / EDM links).
    var asker=function(src){
      if(!src) return false;
      try{
        if(window.parent!==window&&src===window.parent) return true;
        if(window.opener&&src===window.opener) return true;
        for(var i=0;i<window.frames.length;i++) if(window.frames[i]===src) return true;
      }catch(x){}
      return false;
    };
    try{ window.addEventListener('message',function(e){
      var d=e&&e.data; if(d&&d.source==='bridge-suite'&&d.whois&&asker(e.source)) send();
    }); }catch(e){}
  ```
- **Problem:** any window (e.g. a sibling frame) could make the app post its hello. Low risk; the reply only names the app. Same approach as abutment F10 / EDM S4.
- **Check:** host page framing lldf.html plus a sibling frame. Sibling sends `{source:'bridge-suite',whois:true}` to the lldf frame: main 1 hello reaches the host, branch 0. Host (parent) sends the same ping: 1 hello on both. The boot burst is unchanged.

### XS2. Hand-off map pruned on publish (X-S8)   [storage] [no result change]
- **Where:** `BridgeHandoff` block (index.html, psbeam.html, stgirder.html; lldf.html has no copy of this block). Anchors: `function prune(map,keep)`, `map=prune(map,[p.handoffId,localStorage.getItem(K_LATEST)]);`.
- **Before:** `publish()` added the entry to `bridgeSuite.v1.handoffs` and never removed any.
- **After:** new constants `var KEEP_N=20, KEEP_DAYS=30;` and
  ```js
  function prune(map,keep){
    var ids=Object.keys(map), cutoff=Date.now()-KEEP_DAYS*864e5, out={};
    ids.sort(function(a,b){ return String((map[b]||{}).producedAt||'').localeCompare(String((map[a]||{}).producedAt||'')); });
    ids.forEach(function(id,i){
      var t=Date.parse((map[id]||{}).producedAt||''), fresh=isNaN(t)||t>=cutoff;
      if(keep.indexOf(id)>=0||(i<KEEP_N&&fresh)) out[id]=map[id];
    });
    return out;
  }
  ```
  called in `publish()` right after `map[p.handoffId]=p;`. Rule: keep the newest 20 entries that are at most 30 days old; always keep the entry being published and the entry the `latestId` pointer named before this publish (the design apps read only the latest entry, so that is the one a receiver may not have pulled yet).
- **Check:** map seeded with 25 entries (m0–m14 aged 0–14 days, m15–m24 aged 55–64 days, `latestId`=m24) plus one entry with no date; publish `p/new`. Main: 27 entries kept. Branch: 17 (m0–m14, m24, new); `latestId` = `p__new` on both.

### XS3. Storage-full writes in the shared blocks are shown (X-S8)   [UI] [no result change]
- **Where:** "SHARED APP PATHS" block: new `isQuota()` / `storageWarn(what,e)` after `function now()`, exported as `BridgeApps.storageWarn`; called from `write()` (app paths), `BridgeProjects` `writeReg()` and `BridgeHandoff` `publish()` catch blocks. Anchor: `id='bridgeStorageWarn'`.
- **Before (examples):**
  ```js
  function write(o){ try{ localStorage.setItem(KEY,JSON.stringify(o)); return true; }catch(e){ return false; } }
  function writeReg(r){ try{localStorage.setItem(K_PROJ,JSON.stringify(r));return true;}catch(e){return false;} }
  ```
- **After:**
  ```js
  function write(o){ try{ localStorage.setItem(KEY,JSON.stringify(o)); return true; }catch(e){ storageWarn('the app-path record',e); return false; } }
  function writeReg(r){ try{localStorage.setItem(K_PROJ,JSON.stringify(r));return true;}
    catch(e){ try{ if(window.BridgeApps&&window.BridgeApps.storageWarn) window.BridgeApps.storageWarn('the shared project',e); }catch(x){} return false;} }
  ```
  and in `publish()`'s catch: `window.BridgeApps.storageWarn('the analysis hand-off',e)`. `storageWarn` acts only on a quota error (`QuotaExceededError`, `NS_ERROR_DOM_QUOTA_REACHED`, code 22 / 1014, or "quota" in the message), so a browser that blocks storage outright is not nagged. It shows one fixed red banner per page (id `bridgeStorageWarn`, dismissable), one line per item: "⚠ Browser storage is full: <item> was not saved. Export your work as JSON now, then delete old projects to free space." Return values are unchanged (`false` / `null` / `{ok:false}`).
- **Check:** index.html with `setItem` for `bridgeSuite.v1.projects` / `.handoffs` throwing `QuotaExceededError`: `publish()` → `ok:false`, `saveSlice()` → `null` on both; main shows nothing, branch shows the banner with both lines (screenshot `quota_banner_br.png`).

### XS4. Shared blocks byte-identical (AUDIT S3)
- The `BridgeApps` block was already the same in all four files (stgirder F1, 2026-10-04); AUDIT S3 is closed by that entry. The `BridgeHandoff` block differed in formatting and comments between index.html and psbeam/stgirder.html; it is now the index.html text (plus XS2/XS3) in all three. The file-header comments above each block are per-file and were not touched.
- **Proof:** extracted blocks compared after the change (md5): `BridgeApps` block identical in the four files; `BridgeProjects` block identical in the four; `BridgeHandoff` block identical in index/psbeam/stgirder; `BridgeLocks` block unchanged and identical.

### How verified
- `node --check` on every plain `<script>` that holds the shared blocks, all four files.
- Headless Chromium, main vs branch, same steps: index publishes the PS demands payload → psbeam shows "New analysis data available", "Load these demands" adopts it (adopted token `test__beam@2026-10-12T10:00:00.000Z`); index publishes the steel payload → stgirder banner and adoption; lldf boots and resolves `BridgeApps.path('psbeam')`. Same results and the same storage keys on both; key values differ only in timestamps. No page errors (only Babel's "deoptimised styling" notes).
- **Other copies:** index.html, lldf.html, psbeam.html, stgirder.html (all changed in this PR; lldf.html has no `BridgeHandoff` block, so XS2 and the hand-off call of XS3 are not in it).

## 2026-10-18 — PR: claude/lldf-d11-report (AUDIT.md D11, display only; PR #279: https://github.com/mlococo88/All-Structural/pull/279)

### D11: calculation-sheet report in the Gusset Plate Rating / ST-Girder format (Tier 1, display only)
- **Engineer request:** 2026-10-14; scope decided 2026-10-18 (AUDIT.md D11: full report for every design-check tool).
- **What existed:** the page is itself a calculation sheet (title block, sections 1.0–6.0), and Print / PDF printed it as it stands. Gaps against the format:
  - no cover, references, table of contents or n.k numbering;
  - section 4.0, section 4L and Figure 2 show **one girder only** (the selected one), so the printout worked one girder;
  - no result lines;
  - a fixed running header instead of the @page header and "Page X of Y" footer;
  - with "Live recalc" off, the printout could show results that do not match the inputs on screen (stale print).
- **Where (anchors; line numbers drift):**
  - **New script block** before `/* Floating cross-app sync drawer`, anchor `/* ===== D11 (2026-10-18): CALCULATION-SHEET REPORT + DERIVATION LINKS (display only) =====` (≈ line 4576).
    - It holds `LLDF_REFS`, `wk`, `window.lldfLinks`, `gotoStep` and its click handler, `staticClone`, `titleOf`, `replaceRef`, `pageCSS` / `applyPageCSS` (`window.lldfPageCSS`, `window.lldfApplyPageCSS`), `window.lldfBuildReport`, and the `beforeprint` / `afterprint` listeners.
    - To re-apply by hand, copy the whole `<script>` block.
  - **CSS** at the end of the main `<style>`:
    - anchor `/* D11 (2026-10-18): derivation links on the sheet (CLAUDE.md §6) */` (links, flash);
    - anchor `/* D11 calculation-sheet report` (report layout). In print, `body.lldf-rpt` hides `.sheet` and `.printhead` and shows `#lldfReport`.
  - **HTML:** after the sheet's closing `</div>`: `<div id="lldfReport" class="crdoc"></div>`.
  - **`run()`**, after `renderMembers(p,R);`:
    ```js
    if(typeof window.lldfLinks==="function") window.lldfLinks(p,R);   // D11: "Worked in" links (display only)
    ```
  - **MassDOT block, `buildDistSec()`:** one `<div class="wkLink">Worked in: …</div>` line between the `mdDistTable` wrapper and `<div id="mdDistAssume"`.
- **Before:** Print / PDF ran `window.print()` on the sheet (`@page{size:letter;margin:0.6in}`). The `.printhead` fixed header read "project · Str. · LLDF — AASHTO LRFD 4.6.2.2 · By … · date".
- **After (the printout):** Print / PDF (the button or the browser's Print) fires `beforeprint`, which builds `#lldfReport`. Only the report prints.
  - **Cover:**
    - tool title and project (the Project field, else "Untitled");
    - the selected cross-section type;
    - the sheet's code line: AASHTO LRFD 10th Ed. (2024) · MassDOT Bridge Manual Part I; LL Art. 4.6.2.2 · DL MassDOT §3.5.3;
    - the design region (multi-span only);
    - the title block: Project / Structure No. / Calculated by / Date / Checked by / Checked date;
    - the suite project name and the geometry hand-off source line, when present.
    - **No field was added.** The tool has no Checked-date field, so it reads "—". Its "Structure No." stands where the format has "Project No.". "Sheet" (`mSheet`) is not printed; the footer numbers the pages.
  - **References** (`LLDF_REFS`, only what the tool cites):
    - AASHTO LRFD 10th Ed. (2024): the Art. 4.6.2.2 tables and equations, Art. 4.6.2.3, Art. 4.6.3, Art. 3.6.1.1.1, C3.6.1.1.2, Art. 3.6.1.3.1, Table 3.5.1-1 and Eq. 5.4.2.4-1;
    - MassDOT LRFD Bridge Manual Part I §3.5.3 and §3.8, and Part II Dwg 10.1.5, marked "edition: verify" (the tool states none).
  - **Numbered table of contents** with links (sections and subsections).
  - **Sections:**
    1. Design Parameters (Given): the 1.0 card, with every input printed as its value. Its groups are 1.1 Cross-section type … 1.9 Derived quantities. Hidden rows are left out.
    2. Distribution Factors — Summary:
       - 2.1: the 2.0 table;
       - 2.2: governing results. For interior and exterior girders, moment and shear: the largest design factor and the girder where it governs.
    3. Bridge Geometry: Figure 1 of the sheet.
    4. Dead & Pedestrian Load Distribution:
       - the 3.6 card: method, loads table (as values), bar chart and per-beam table;
       - the 4D worked steps, one subsection each.
    5. Reference Images: only when the project has any.
    6. … One section **per girder**, "Live Load Distribution — Girder Bj (exterior/interior)". Each section holds:
       - every worked step of section 4.0 as a subsection n.k, made by the sheet's own `memberSteps` → `renderSteps`;
       - "Lever rule — truck configurations" for types a/e/k, b/c and d: the sheet's `drawLever` figure in the governing configuration and the `renderLever` table;
       - **Results — Girder Bj:** moment g_M (1 lane, 2 or more lanes, which governs, method), shear g_V (the same) and fatigue g_M,fat · g_V,fat, each with "see §n.k".
    7. Range of Applicability: the 5.0 table and one result line per row. PASS / FAIL follows the table's OK / OUT OF RANGE exactly. Only when the sheet shows the table (types a/e/k and f/g).
    8. Notes & Assumptions: the 6.0 notes and the sheet's disclaimer.
    - The numbers close up when a section is absent.
  - **Print:** `@page` letter with margin boxes.
    - They are written into `<style id="lldf-page">` on `beforeprint` and cleared on `afterprint`.
    - Top: "Structure No / Description", "Computed By / Checked By", "Date / Date" (the second date reads "—").
    - Bottom: "<project> (LL & DL Distribution)" and "Page X of Y".
    - If building the report fails, the sheet prints as before.
  - **In-text references renumbered:**
    - "Section 4L (below)" → "§n.k" of that girder's lever subsection;
    - "§3.6" (4D.6) → "§4.1";
    - "§4D Dead Load Distribution below" → "§4.3–4.9 below";
    - box exterior "select an interior girder to see their full derivation" → "their full derivation is in girder B2: see §6.2";
    - captions "Figure 1" / "Figure 2" → "Figure n.k";
    - lever note "as input below Figure 2" → "as entered in the app";
    - reference images "Figure 3.9-i" → "Figure 5-i".
- **Fixed along the way (display only):**
  - **One girder printed.** The printout now works every girder. The sheet still shows one at a time.
  - **Stale print.** `lldfBuildReport()` first calls `run()` (what Recalculate does), so the printout always matches the inputs.
    - With Live recalc on (the default) this changes nothing.
    - With it off and edits not yet recalculated, the sheet is recalculated before printing. As with Recalculate, a locked DF / DL channel then republishes if the values changed.
  - Each girder's lever figure is drawn in its governing configuration. Afterwards, `truckShown` (the Figure 2 truck picker; not saved) and the sheet are restored to the selected girder.
- **Provision:** none. No formula, factor, unit, code reference or result changed.
  - The report runs the sheet's own functions on the same inputs.
  - The "Results" lines are the members' own `gM`, `gV`, `fatM`, `fatV` and `r.*` values (`gM = max(1 lane, 2+ lanes)` in every family).
- **Saved data:** none. No key or format changed, and no key was added. The page CSS is a `<style>` element, not storage.
- **Check case (default project: Type IV on 5 beams @ 9.75 ft, L = 120 ft):**
  - **37 letter pages:** cover, references and contents (3 pages), then 11 sections:
    1. Design Parameters (1.1–1.9);
    2. Summary (2.1–2.2);
    3. Geometry;
    4. Dead & pedestrian loads (4.1–4.9);
    5. to 9. girders B1–B5 (B1 and B5: 18 subsections; B2–B4: 13);
    10. Range of applicability;
    11. Notes.
  - **§2.2:**
    - Interior girders: moment g_M = 0.741 (B2; empirical), see §6.9; shear g_V = 0.935, see §6.9.
    - Exterior girders: moment g_M = 0.892 (B1; lever (1 ln)), see §5.14; shear 0.892, see §5.14.
  - **§5 results:**
    - "B1 (exterior) — moment: g_M = 0.892 (1 lane 0.892, 2 or more lanes 0.851: 1 lane governs; lever (1 ln)) see §5.14";
    - fatigue 0.744 · 0.744, see §5.13.
    - These are the same values as the 2.0 table and the DF hand-off (`governing.exterior.gM = 0.8923`).
  - **§10:** S = 10 ft (3.5–16 ft), L = 120 ft, t_s = 8 in, N_b = 5 and K_g = 1,644,138 in⁴: all PASS.

### D11 links: quoted values link to where they are worked (CLAUDE.md §6) (Tier 1, display only)
- **Links added on the sheet** (small "Worked in:" lines, class `wkLink` / `a.wkA`):
  1. **2.0 summary table** (a `<caption>` under the table, rebuilt by `lldfLinks`): "Worked in: B1 · B2 · … → 4.0 Detailed Calculations · governing distribution factors of that girder".
  2. **1.0 derived block:** "Worked in: K_g · d_e left (B1) · d_e right (Bn) → 4.0 Detailed Calculations".
     - K_g only for types a/e/k.
     - d_e for types a/e/k and f/g, where 4.0 has a d_e step.
  3. **3.6 per-beam dead-load table:** "Worked in: per-beam DC1 / DC2 / DW / PL and totals (4D.7) · deck slab DC1 (4D.2) · each load (4D.6) → 4D Dead Load Distribution — Detailed Calculations".
- **Clicking a link:**
  - It selects that girder exactly as a click on its summary row does (`selectedMember`, `pushDesignBeam()`, `run()`). The suite design beam follows, as before.
  - It then scrolls the worked step into view and flashes it.
  - The K_g link keeps the current girder. The dead-load links do not change the girder.
  - Inputs and results are untouched.
- **In the report,** each link reads "see §n.k" of the subsection that holds the step:
  - "B1: see §5.14 · B2: see §6.9 …";
  - "K_g: see §5.3 · d_e left (B1): see §5.2 · d_e right (B5): see §9.2";
  - "per-beam …: see §4.9 · deck slab DC1: see §4.4 · each load: see §4.8".
  - A target missing from the printout would read "(not in this printout)". None of the 7 test cases has one.
- **Check case (default project):**
  - Clicking "B4" under the summary table selects girder B4: the member list, the header chip and the 4.0 heading ("Girder B4 · interior") all follow. "4.9 Governing distribution factors — girder B4" is in view and flashed.
  - "d_e right (B5)" selects B5 and opens 4.2.
  - "K_g" stays on B1 and opens 4.3.
  - The dead-load link opens 4D.7.

### Verification (whole PR)
- **Syntax:** `node tests/check-syntax.mjs lldf.html`: all scripts pass. There are no lldf-specific tests in `tests/`.
- **Page smoke test:** `node tests/compare.mjs --tool page --file lldf.html`.
  - `page.storage` is the same.
  - `page.text` differs only by the three new "Worked in" lines.
  - 0 console errors on both sides.
- **No computed result changed.** Headless Chromium (tests/lib.mjs `openPage`), origin/main vs this branch.
  - **7 cases,** set through `applyState`:
    1. default;
    2. steel (a), N_b = 3, skew 40°, title block filled;
    3. 3-span spread box (b/c) at support 1–2, θ = 20°, θ_V = 30°;
    4. adjacent box (f), 8 beams, sidewalk + railing, wearing surface, skew 15°;
    5. type k with S = 17 ft (lever substitution);
    6. CIP slab;
    7. multicell (d), skew 25°.
  - **Compared exactly:**
    - `readInputs()`, the whole `computeBridge()` result, `serialize(true)` and `MD.distribute()`;
    - every `bridgeSuite.v1.*` key after clicking "Send DFs" and "Send DL": the DF hand-off `bridgeSuite.v1.lldf`, `dlLoads`, `beamRoster`, `designBeam` and projects.
    - Time stamps and the location-dependent `appPaths` record were normalized.
  - **Result:** 0 differences in all 7 cases.
  - On the branch, building the report changed none of these values and left the sheet's text identical (restore check). 0 console errors.
- **Report PDF** (`page.emulateMedia({media:'print'})`, `page.pdf({preferCSSPageSize:true, printBackground:true})`):
  - Page counts: default 37; steel N_b = 3 29; 3-span b/c 36; box (f) 41; S = 17 ft 33; slab 23; multicell 32.
  - In all 7 cases:
    - every internal link resolves;
    - 0 KaTeX errors and no raw-TeX fallback;
    - no empty subsection;
    - no "(not in this printout)".
  - Pages inspected:
    - cover; references and contents; the 1.5–1.9 inputs;
    - summary with results; geometry; 4.1–4.2 and 4.9;
    - girder B1 steps, lever figure and results;
    - box exterior with the interior link; steel skew steps;
    - range-of-applicability results; notes.
- **Print events:** `beforeprint` builds the report and sets the page CSS; `afterprint` clears it (headless event test).
- **Narrow screens:** at 390 px the page width is the same as on main (the toolbar already overflows there).
- **Other copies:** none. The shared `bridgeSuite.v1.*` blocks are untouched.

### Open items (not changed; engineer to decide)
- **Behaviour change to confirm:**
  - Print / PDF now prints the calculation report, with every girder, instead of the screen sheet.
  - It recalculates first (see "Stale print").
- **Design region:** a multi-span calculation prints the selected region only. The report says so in §2 and on the cover. The DF hand-off envelopes all regions. Print one report per region, or all regions in one report?
- **Title block:** there is no Checked-date field and no Project No. field (Structure No. is used). Add optional tool-prefixed fields?
- **§6 gaps (quoted, worked nowhere):**
  - S_avg, deck width, clear roadway and N_L: the 1.9 derived block states the rule, not a substitution.
  - Several steps show only symbol → result, without substituted values: e.g. the beam-slab skew shear factor; the spread-box and multicell 2+ lane and shear equations; the box 2+ lane shear e; the slab E_2+.
  - Add the substitutions?
- **Display (raised only):** the 5.0 range table rounds the value to a whole number ("S = 10 ft" for S = 9.75 ft), while PASS / FAIL uses the unrounded value. A spacing of 16.4 ft would print "S = 16 ft … OUT OF RANGE / FAIL". Show 2 decimals?
- **Calculation (raised only, not changed):**
  - Type (d) exterior fatigue moment uses W_e/14 directly, without ÷ 1.20 (the tool's own note says "verify").
  - The rigid cross-section method is always included for a/e/k exterior girders. The step note says it is required only with cross-frames or diaphragms. This is conservative.


## 2026-10-19 — PR: claude/stgirder-disconnect-others (STDISC: ST-Girder removed from the bridge suite on the other tools' side; engineer decision 2026-10-19; cross-tool PR with index.html, psbeam.html, lldf.html, Bridge Substructure Loading.html, tools.html, HANDOFF.md, AUDIT.md, CLAUDE.md §3; ST-Girder's side is claude/stgirder-disconnect; PR #310: https://github.com/mlococo88/All-Structural/pull/310)

### STDISC. LL & DL Distribution: ST-Girder link and receiver removed   [no result change, Tier 0/1]
- **Engineer decision (2026-10-19):** ST-Girder (`stgirder.html`) is completely disconnected from every other bridge tool except GirderDetail (`Steel Bridge Beam Modules.html`): no MIDAS / MCT demands into ST-Girder, MCT's steel rating no longer uses ST-Girder's capacity (it falls back to MCT's own capacity inputs), ST-Girder removed from MCT's combined saved project, no ST-Girder links in the other tools; Substructure Loading reactions from GirderDetail are a later, separate change. CLAUDE.md §3 updated: the shared bootstrap block is now in index.html, lldf.html and psbeam.html only.
- **Shared bootstrap block (CLAUDE.md §3; changed identically in index.html, psbeam.html, lldf.html):** the `stgirder` entries are removed from `BridgeApps` `DEF` and `NAMES`, `BridgeLocks` `APPS` and `LOG_APPS`; the comments now say the block is byte-identical in the three files ("edit all three"), the project registry lists slices `{mct,psbeam,lldf}` (older projects may still hold a `stgirder` slice; nothing reads it), the app-path note drops "PS-Beam opens stgirder.html in a tab", the demands-channel note reads "MCT -> PS-Beam" and the `drives()` note "any app may publish capacity; MCT and PS-Beam for geometry". Nothing else in the block changed. Effects: `BridgeApps.register/set` no longer accept `stgirder` (only ST-Girder registered itself; its reduced record in stgirder.html still writes `appPaths.stgirder`, and every other app keeps that entry when it writes the object back, so GirderDetail's open-now still finds ST-Girder); `BridgeApps.all()` and the sync drawer no longer list ST-Girder; an old `syncLog.stgirder` shard is no longer merged into the change log. Verified byte-identical: `diff` of the BridgeBeam script and of the big block between the three files shows only each file's own `BridgeApps.boot('<app>')` line, as before.
- **Removed / changed in lldf.html:** the `ST ↗` button (`#openSTBtn`) and its listener; geometry receiver: new `isST(g)` (producer "ST-Girder" or producerFile stgirder.html); `_geomAvail()` returns null for it (the Pull button does not offer it), `checkGeom()` hides the banner and returns for it (never auto-applied under the geometry lock), and `validateGeom()` refuses it (Pull / Import of such a file say: "ST-Girder no longer sends geometry to LL & DL Distribution (it is connected to GirderDetail only, engineer decision 2026-10-19); use Bridge Geometry, the MCT Generator or PS-Beam"). Texts: the DF send button title and toast ("the MCT Generator and PS-Beam can pull them"; "use \"Pull from LL & DL Distribution\" in PS-Beam (or pull them in the MCT Generator)"), the integration and lock comments, and the printed / on-screen dead-load notes on the girder self-weight ("The design app (PS-Beam) applies the girder's own weight …", "→ PS-Beam", "PS-Beam generates it from the section").
- **Saved data:** none changed (lldf's own state and `bridgeSuite.v1.lldfGeom` are not modified; ST-Girder removes its own old `lldfGeom` copy when it is opened). **§4:** no formula, factor or result changed.
- **How verified:** `node tests/check-syntax.mjs index.html psbeam.html lldf.html "Bridge Substructure Loading.html" tools.html` (all pass); `node tests/compare.mjs --tool page --file <each>` against main (bcbd913): psbeam, lldf, SubLoads and tools storage identical, page text differs only by the removed ST-Girder controls and the reworded ST-Girder mentions (psbeam: the "ST-Girder ↗" button; lldf: the "ST ↗" button and the self-weight notes; tools: the ST-Girder card), no console errors; index.html with a longer load timeout (scratch script): page text identical apart from the removed "🅢 Composite Steel Design App ↗" hand-off button, no console errors, the embedded-app bar lists only "PS-Beam →" / "LL & DL"; a saved ST-Girder capacity zone is replaced and the notice shown, a PS-Beam zone kept; lldf with an old ST-Girder `lldfGeom`: nothing offered; SubLoads with old ST-Girder copies: "Pull from PS-Beam" lists only PS-Beam, the short note is shown, no new-data marker for ST-Girder. ST-Girder's own checks: branch claude/stgirder-disconnect.
- **Diff (main → branch, `git diff -U0`; runs of more than 30 deleted lines and hunks that only delete are summarised by their first and last line):**
```diff
diff --git a/lldf.html b/lldf.html
index 219cc2c..a3e337e 100644
--- a/lldf.html
+++ b/lldf.html
@@ -295,2 +295,3 @@
-     This block is byte-identical in index.html / psbeam.html / stgirder.html /
-     lldf.html — edit it in one place and copy it to the other three.
+     This block is byte-identical in index.html / psbeam.html / lldf.html — edit
+     it in one place and copy it to the other two. (ST-Girder, stgirder.html, left
+     the suite on 2026-10-19 and no longer carries it.)
@@ -373 +374 @@ var st=document.createElement('style'); st.textContent=css;
-        <button class="btn" id="sendDFBtn" title="Publish the computed distribution factors to shared storage so PS-Beam and ST-Girder can pull them">⇄ Send DFs to Design Apps</button>
+        <button class="btn" id="sendDFBtn" title="Publish the computed distribution factors to shared storage so the MCT Generator and PS-Beam can pull them">⇄ Send DFs to Design Apps</button>
-377 +377,0  [deleted 1 lines: first "<button class="btn" id="openSTBtn" title="Open the composite steel design app (pull the DFs there with 'Pull f" ... last "<button class="btn" id="openSTBtn" title="Open the composite steel design app (p"]
@@ -640 +640 @@ var st=document.createElement('style'); st.textContent=css;
-     four apps; each app owns a "slice". Same-origin localStorage; identical in
+     three apps; each app owns a "slice". Same-origin localStorage; identical in
@@ -642 +642,2 @@ var st=document.createElement('style'); st.textContent=css;
-     Keys: bridgeSuite.v1.projects  { id:{name,savedAt,slices:{mct,psbeam,stgirder,lldf},demands} }
+     Keys: bridgeSuite.v1.projects  { id:{name,savedAt,slices:{mct,psbeam,lldf},demands} }
+           (projects saved before 2026-10-19 may also hold a "stgirder" slice; no app reads it now)
@@ -706,3 +707,2 @@ var st=document.createElement('style'); st.textContent=css;
-   The four apps link to each other by bare file name: MCT embeds "psbeam.html"
-   in an iframe, PS-Beam opens "stgirder.html" in a tab, every app's back link
-   points at "index.html". That works only while each file is named exactly what
+   The three apps link to each other by bare file name: MCT embeds "psbeam.html"
+   in an iframe, every app's back link points at "index.html". That works only while each file is named exactly what
@@ -726,2 +726,3 @@ var st=document.createElement('style'); st.textContent=css;
-   This block is byte-identical in index.html / psbeam.html / stgirder.html /
-   lldf.html. Edit one, edit all four.
+   This block is byte-identical in index.html / psbeam.html / lldf.html. Edit
+   one, edit all three. (ST-Girder left the suite on 2026-10-19; stgirder.html
+   keeps only a reduced app-path record of its own, which GirderDetail reads.)
@@ -731,2 +732,2 @@ var st=document.createElement('style'); st.textContent=css;
-  var DEF={mct:'index.html', psbeam:'psbeam.html', stgirder:'stgirder.html', lldf:'lldf.html'};
-  var NAMES={mct:'MCT Generator', psbeam:'PS-Beam', stgirder:'ST-Girder', lldf:'LL & DL Distribution'};
+  var DEF={mct:'index.html', psbeam:'psbeam.html', lldf:'lldf.html'};
+  var NAMES={mct:'MCT Generator', psbeam:'PS-Beam', lldf:'LL & DL Distribution'};
@@ -901 +902 @@ try{ window.BridgeApps.boot('lldf'); }catch(e){}
-   Lock state is shared across all four apps — locking the distribution-factor
+   Lock state is shared across all three apps — locking the distribution-factor
@@ -912 +913 @@ try{ window.BridgeApps.boot('lldf'); }catch(e){}
-   This block is byte-identical in all four apps. Edit it in one place and
+   This block is byte-identical in all three apps. Edit it in one place and
@@ -953 +954,2 @@ try{ window.BridgeApps.boot('lldf'); }catch(e){}
-    /* The analysis hand-off, MCT -> the two design apps. `key` is the whole
+    /* The analysis hand-off, MCT -> PS-Beam (ST-Girder no longer reads it,
+       2026-10-19). `key` is the whole
@@ -965 +967 @@ try{ window.BridgeApps.boot('lldf'); }catch(e){}
-  var APPS={mct:'MCT', psbeam:'PS-Beam', stgirder:'ST-Girder', lldf:'LL & DL'};
+  var APPS={mct:'MCT', psbeam:'PS-Beam', lldf:'LL & DL'};
@@ -996 +998 @@ try{ window.BridgeApps.boot('lldf'); }catch(e){}
-     (PS-Beam and ST-Girder for capacity; MCT and both design apps for
+     (any app may publish capacity; MCT and PS-Beam for
@@ -1040 +1042 @@ try{ window.BridgeApps.boot('lldf'); }catch(e){}
-  var LOG_APPS=['mct','psbeam','stgirder','lldf'];
+  var LOG_APPS=['mct','psbeam','lldf'];
@@ -2762 +2764 @@ function renderMembers(p,R){
-// app, PS-Beam and ST-Girder all switch to the same beam. See BridgeBeam (in the head).
+// app and PS-Beam switch to the same beam. See BridgeBeam (in the head).
@@ -3298,2 +3300,3 @@ window.addEventListener("load",initApp);
-     Bridge Suite integration (v1) — two-way link with the MCT / PS-Beam /
-     ST-Girder apps via shared localStorage (same origin, same folder).
+     Bridge Suite integration (v1) — two-way link with the MCT / PS-Beam apps
+     via shared localStorage (same origin, same folder). ST-Girder is not linked
+     (connected to GirderDetail only since 2026-10-19).
@@ -3410 +3413 @@ function writeDF(payload,silent){
-    if(!silent) flash('✓ DFs published — use "Pull from LL & DL Distribution" in PS-Beam / ST-Girder.');
+    if(!silent) flash('✓ DFs published — use "Pull from LL & DL Distribution" in PS-Beam (or pull them in the MCT Generator).');
@@ -3470 +3473 @@ function geomToken(g){ return (g&&((g.producedAt||'')+'@'+(g.producer||'')))||''
-   `project` is a plain string from MCT / PS-Beam / ST-Girder and the envelope's
+   `project` is a plain string from MCT / PS-Beam and the envelope's
@@ -3476,0 +3480,2 @@ function isBG(g){ return !!g&&(g.producer==='Bridge Geometry'||g.producerFile===
+/* ST-Girder no longer sends geometry here (2026-10-19): an old payload from it is not offered or applied. */
+function isST(g){ return !!g&&(g.producer==='ST-Girder'||g.producerFile==='stgirder.html'); }
@@ -3485,0 +3491 @@ function validateGeom(g){
+  if(isST(g)) return ['ST-Girder no longer sends geometry to LL & DL Distribution (it is connected to GirderDetail only, engineer decision 2026-10-19); use Bridge Geometry, the MCT Generator or PS-Beam'];
@@ -3697 +3703 @@ function _geomAvail(){ try{ var r=localStorage.getItem(K_GEOM); if(!r) return nu
-  var g=JSON.parse(r); return (g&&g._schema==='bridge-lldf-geometry')?g:null; }catch(e){ return null; } }
+  var g=JSON.parse(r); return (g&&g._schema==='bridge-lldf-geometry'&&!isST(g))?g:null; }catch(e){ return null; } }
@@ -3794,0 +3801 @@ function checkGeom(){
+  if(isST(g)){ hideBanner(); return; }   // ST-Girder geometry is no longer used (2026-10-19)
@@ -3817 +3824 @@ function _geomNewFlag(g){
-  // Senders that use BridgeXfer stamp .updatedAt; the older senders (MCT / PS-Beam / ST-Girder) do not,
+  // Senders that use BridgeXfer stamp .updatedAt; the older senders (MCT / PS-Beam) do not,
@@ -3862 +3869 @@ function bridgeNav(app){
-   republishes automatically, and PS-Beam / ST-Girder / the MCT Generator adopt
+   republishes automatically, and PS-Beam / the MCT Generator adopt
@@ -3870 +3877 @@ function paintLinkBtns(){
-  [['sendDFBtn','lldf','DFs to Design Apps','Publish the computed distribution factors to shared storage so PS-Beam and ST-Girder can pull them'],
+  [['sendDFBtn','lldf','DFs to Design Apps','Publish the computed distribution factors to shared storage so the MCT Generator and PS-Beam can pull them'],
-3924 +3930,0  [deleted 1 lines: first "var st=$('openSTBtn'); if(st) st.addEventListener('click',function(){ bridgeNav('stgirder'); });" ... last "var st=$('openSTBtn'); if(st) st.addEventListener('click',function(){ bridgeNav("]
@@ -4174 +4180 @@ window.addEventListener('load',function(){
-    // PS-Beam / ST-Girder apply the girder's own weight directly from its section, so including it
+    // PS-Beam applies the girder's own weight directly from its section, so including it
@@ -4314 +4320 @@ window.addEventListener('load',function(){
-    $("mdDistAssume").innerHTML=`Each load in the table above is distributed by its chosen method — <b>Equal</b> (Σ/N to all beams), <b>MassDOT pile-cap</b> (A=1, no uplift relief → each beam ≥ P/N), or <b>Two adjacent beams</b> (split by position to the beams either side; a load on an overhang is levered about the first interior beam: P(1+a/S) to the exterior beam and −P·a/S to the next). <b>DC1 shown here = deck slab by tributary area only</b> (t<sub>s</sub>=${p.ts}″ × ${f3(concUW())} kcf) <i>plus</i> any DC1-category loads you add. <b>Beam self-weight is excluded</b> — the girder carries its own weight directly in PS-Beam / ST-Girder, so including it here would double-count on handoff (for reference, this section would add ${f3(D.selfWt)} klf per beam at A = ${f2(p.A||0)} in² × ${D.steel?'0.490':'0.150'} kcf). Diaphragms/haunch/soffit are not auto-included — add them as DC1 rows if required. Adjacent box/deck (§3.8.2) modifications are pending the rest of that manual page. Step-by-step arithmetic for every load is in <b>§4D Dead Load Distribution</b> below.`;
+    $("mdDistAssume").innerHTML=`Each load in the table above is distributed by its chosen method — <b>Equal</b> (Σ/N to all beams), <b>MassDOT pile-cap</b> (A=1, no uplift relief → each beam ≥ P/N), or <b>Two adjacent beams</b> (split by position to the beams either side; a load on an overhang is levered about the first interior beam: P(1+a/S) to the exterior beam and −P·a/S to the next). <b>DC1 shown here = deck slab by tributary area only</b> (t<sub>s</sub>=${p.ts}″ × ${f3(concUW())} kcf) <i>plus</i> any DC1-category loads you add. <b>Beam self-weight is excluded</b> — the girder carries its own weight directly in the design app (PS-Beam), so including it here would double-count on handoff (for reference, this section would add ${f3(D.selfWt)} klf per beam at A = ${f2(p.A||0)} in² × ${D.steel?'0.490':'0.150'} kcf). Diaphragms/haunch/soffit are not auto-included — add them as DC1 rows if required. Adjacent box/deck (§3.8.2) modifications are pending the rest of that manual page. Step-by-step arithmetic for every load is in <b>§4D Dead Load Distribution</b> below.`;
@@ -4376 +4382 @@ window.addEventListener('load',function(){
-      note:`<b>Beam self-weight is deliberately excluded from DC1.</b> PS-Beam and ST-Girder apply the girder's own weight directly from its section properties, so carrying it here would double-count it on handoff. For reference only, the current section (A = ${f2(p.A||0)} in², ${D.steel?"steel 0.490":("concrete "+f3(concUW()))} kcf) would weigh ${f3(D.selfWt)} klf per beam. Haunch, diaphragms and stay-in-place forms are also not auto-generated — add them as DC1 rows in the loads table if they govern.`});
+      note:`<b>Beam self-weight is deliberately excluded from DC1.</b> The design app (PS-Beam) applies the girder's own weight directly from its section properties, so carrying it here would double-count it on handoff. For reference only, the current section (A = ${f2(p.A||0)} in², ${D.steel?"steel 0.490":("concrete "+f3(concUW()))} kcf) would weigh ${f3(D.selfWt)} klf per beam. Haunch, diaphragms and stay-in-place forms are also not auto-generated — add them as DC1 rows in the loads table if they govern.`});
@@ -4438 +4444 @@ window.addEventListener('load',function(){
-    st.push({title:"Per-beam dead & pedestrian load summary",ref:"→ PS-Beam / ST-Girder",
+    st.push({title:"Per-beam dead & pedestrian load summary",ref:"→ PS-Beam",
@@ -4448 +4454 @@ window.addEventListener('load',function(){
-      note:`These are the per-foot loads to apply to each beam line. <b>Add the girder self-weight separately</b> — PS-Beam / ST-Girder generate it from the section, so it is shown greyed above for reference only. DC1 is applied to the non-composite section; DC2, DW and PL are applied to the composite (long-term) section.`});
+      note:`These are the per-foot loads to apply to each beam line. <b>Add the girder self-weight separately</b> — PS-Beam generates it from the section, so it is shown greyed above for reference only. DC1 is applied to the non-composite section; DC2, DW and PL are applied to the composite (long-term) section.`});
@@ -4457 +4463 @@ window.addEventListener('load',function(){
-     PS-Beam, ST-Girder — reads the roster and follows the selected beam.
+     PS-Beam — reads the roster and follows the selected beam.
```

## 2026-10-22 — PR: claude/sbd-1-embed (SBD1: GirderDetail renamed to Steel Bridge Design.html and ST-Girder embedded in it; engineer-approved cross-tool rename; PR #410: https://github.com/mlococo88/All-Structural/pull/410)

### SBD1-a. `isST`: ST-Girder payloads from Steel Bridge Design   [hand-off] [no result change]
- **Where:** `isST`, anchor `function isST(g){`.
- **Before:** `function isST(g){ return !!g&&(g.producer==='ST-Girder'||g.producerFile==='stgirder.html'); }`
- **After:** (with a two-line comment above) `function isST(g){ return !!g&&(g.producer==='ST-Girder'||g.producerFile==='stgirder.html'||/^ST-Girder\b/.test(String(g.producer||''))); }`
- **Why:** ST-Girder now also runs inside `Steel Bridge Design.html` (its Design & Rating view). There its `producerFile` default is the host file, the same file name GirderDetail's own payloads carry, so an ST-Girder payload is recognised by its producer: `'ST-Girder'` or, if a payload ever falls back to ST-Girder's page title (`BridgeXfer.stamp` default), a producer that starts with "ST-Girder". The file name alone never refuses a payload. ST-Girder publishes nothing today (DISC, 2026-10-19), so no current payload is affected.
- **Check case:** `isST({producer:'ST-Girder', producerFile:'Steel Bridge Design.html'})` → true (before: true); `isST({producer:'ST-Girder | AASHTO LRFD Steel Plate Girder Design', producerFile:'Steel Bridge Design.html'})` → true (before: false); `isST({producer:'GirderDetail', producerFile:'Steel Bridge Design.html'})` → false (before: false); `isST({producer:'X', producerFile:'stgirder.html'})` → true (before: true).
- **Other copies:** index.html `capFromST`, Bridge Substructure Loading.html `isST`.

### SBD1-b. Shared bootstrap block comment (byte-identical in index.html, psbeam.html, lldf.html)   [comment only]
- **Where:** the bootstrap block's header comment, anchor `This block is byte-identical in index.html / psbeam.html / lldf.html.`
- **Before:**
  ```
     one, edit all three. (ST-Girder left the suite on 2026-10-19; stgirder.html
     keeps only a reduced app-path record of its own, which GirderDetail reads.)
  ```
- **After:**
  ```
     one, edit all three. (ST-Girder left the suite on 2026-10-19; stgirder.html
     keeps only a reduced app-path record of its own. Since 2026-10-22 ST-Girder
     also runs inside Steel Bridge Design.html, GirderDetail's file, as its
     Design & Rating view; GirderDetail no longer reads that record.)
  ```
- **Other copies:** index.html, psbeam.html, lldf.html (same text; the block stays byte-identical). No code changed.

## 2026-10-22 — PR: claude/pbd-h-mct-removal (PBD-H: shared bootstrap blocks synced with index.html for the MCT change; Prestressed Bridge Design is the default path of app psbeam; cross-tool connection PR, CLAUDE.md §7 exception; no result change; PR #424: https://github.com/mlococo88/All-Structural/pull/424)

### PBD-H2. Shared bootstrap blocks: default path of app `psbeam` and comments (byte-identical in index.html, lldf.html, Prestressed Bridge Design.html)   [default file name; comments] [no result change]
- **Where:** the shared `appPaths` block, anchor `var DEF={mct:'index.html'`; the header comments of the beam-roster block (anchor `This block is byte-identical in index.html /`) and of the `appPaths` block (anchors `The three apps link to each other by bare file name` and `This block is byte-identical in index.html / Prestressed Bridge Design.html /`).
- **Before:** `var DEF={mct:'index.html', psbeam:'psbeam.html', lldf:'lldf.html'};`
- **After:** `var DEF={mct:'index.html', psbeam:'Prestressed Bridge Design.html', lldf:'lldf.html'};`
- **Comments, before → after:**
  - "byte-identical in index.html / psbeam.html / lldf.html" becomes "index.html / Prestressed Bridge Design.html (psbeam.html until 2026-10-22) / lldf.html".
  - "MCT embeds "psbeam.html" in an iframe" becomes "MCT frames "lldf.html" and opens "Prestressed Bridge Design.html" (app id psbeam; psbeam.html is its redirect page since 2026-10-22) in a new tab since 2026-10-22".
  - The ST-Girder notes say that stgirder.html was removed on 2026-10-22.
- **Why:** the default path is used only until a tool has recorded where it lives for the folder (`BridgeApps.register`). With the old default, a fresh folder reached the tool through the `psbeam.html` redirect page. App id `psbeam`, `NAMES.psbeam` ('PS-Beam'), every key and the record format are unchanged.
- **Check case:** in a folder where nothing has been recorded, `BridgeApps.path('psbeam')` returns `'Prestressed Bridge Design.html'` (before: `'psbeam.html'`, which redirected).
- **How verified:** the shared blocks were compared after the edit. The big `appPaths` block differs between the three files only in its `BridgeApps.boot('<app>')` line, as before. The beam-roster and BridgeXfer blocks are identical in all three, and the handoff blocks are identical in index.html and Prestressed Bridge Design.html. `node tests/check-syntax.mjs index.html lldf.html "Prestressed Bridge Design.html"`: all scripts pass.
- **Other copies:** index.html, lldf.html, Prestressed Bridge Design.html (same text; each is logged in its own fix log).


## 2026-10-29 — PR: shared-lldf (the calculation engine moved to shared/lldf.js; refactor, no result change; PR #477 (merged from branch lldf-shared): https://github.com/mlococo88/All-Structural/pull/477)
- **Where:** the inline engine script (anchor `/* ---------- formatting helpers ---------- */`).
  - Before: the functions `multiplePresence` … `memberDF` (anchor `function multiplePresence(nLanes){`, ~350 lines) and `inputErrors`,
    `computeBridge` (anchor `function computeBridge(p){`) were defined here.
  - After: they are in `shared/lldf.js` (window.SharedLLDF), loaded by `<script src="shared/lldf.js"></script>` just before this script.
    In their place: `const {multiplePresence,RANGES,BEAM_SLAB,BOX,BOXR,SPREADR,CELLR,FAMILY,designL,spreadDF,multicellDF,geometry,
    memberType,memberSpacing,girderU,skewFactors,boxDF,empiricalInterior,leverContribution,leverConfig,leverAll,leverMulti,rigidMethod,
    memberDF,inputErrors}=SharedLLDF;` so every other script of the page calls the same names. `bridgeWarnings` stays here unchanged
    (page text; reads `BridgeLocks` and `nFromFc`). `computeBridge(p)` is now
    `const R=SharedLLDF.computeBridge(p); return {geo:R.geo,Kg:R.Kg,skew:R.skew,members:R.members,warnings:bridgeWarnings(p,R.geo,R.Kg)};`
    (the same object and key order as before).
  - `truckGap(t)` read `state.truckGaps`; the shared `truckGap(p,t)` reads `p.truckGaps`, so `readInputs()` (anchor
    `Nb:state.spacings.length+1,spacings:state.spacings.slice(),`) adds `truckGaps:state.truckGaps` (the same array object, so the
    values read at call time are the ones the page used before). Not saved: `serialize()` picks its fields explicitly and is unchanged.
  - To re-apply by hand: copy shared/lldf.js next to lldf.html, add the script tag, replace the function block by the destructuring line,
    replace `computeBridge` as above, add `truckGaps` to `readInputs()`.
- **Problem:** the same engine is needed by the new Steel Bridge app (apps/steel-bridge), which must not copy it (docs/REBUILD_PLAN.md §3).
- **Governing provision:** none changed (AASHTO LRFD 10th Ed. (2024), Art. 4.6.2.2, 4.6.2.3, 3.6.1.1, as before).
- **Check case:** the defaults (type k, AASHTO IV, 5 girders at 9.75 ft, L 120 ft): every girder's g_M, g_V, fatigue factors, the
  lever-rule figure and the worked steps are the same before and after (below).
- **How verified:** `tests/engine/lldf-hash.mjs` (in `tests/engine/lldf.test.mjs`): the page's engine before the move (de72d9e) and after,
  1,592 input cases (defaults, every catalog preset, a grid over types a/e/k with N_b = 3, S > 16 ft, skews and shear skews, truck gaps,
  every girder type f, g, b/c, d, slab, continuous regions, input errors), 11,135 outputs including 92,802 KaTeX steps: identical SHA-256.
  Headless, the page before and after: defaults, steel N_b = 3 with 40° skew, S = 18 ft with 6 ft truck gaps, exterior girder selected —
  the summary table, steps and notes are the same text; 0 console errors; the same localStorage keys and values (`bridgeSuite.v1.*`
  hand-off keys and `lldf_*`; timestamps aside). The `bridgeSuite.v1.*` code is not touched.
- **Other copies:** shared/lldf.js is also loaded by apps/steel-bridge/index.html (fixlog/shared-lldf.md, fixlog/steel-bridge.md).
- **Open items:** LLDF-SH1. The steel-bridge app applies the 4.6.2.2.2e skew rule per span and per pier region from the support skews
  (engineer's decisions 2026-10-29). This page takes the moment θ as entered for the selected region, or Bridge Geometry's
  `skewDetail.moment` (bridge-wide: 0 when any adjacent supports differ by more than 10°). Per span maps onto this page as: for a span
  region enter 0 when that span's two support lines differ by more than 10°, else the smaller skew; for a pier region 0 when either
  adjacent span does. Not changed here; aligning Bridge Geometry's hand-off is a separate change.

## 2026-11-01 — PR: rpt-lldf (LLRP) — Report tab: the calculation report in the shared viewer (display only; no result change)
### Where
- Head: after `<script src="shared/lldf.js"></script>` two classic scripts `shared/steps.js`, `shared/report.js` (relative path:
  keep the shared folder next to the file). The page's inlined KaTeX 0.17.0 is used by SharedSteps (`window.katex`).
- Body: before `<div class="sheet" id="sheet">` the view tabs `<nav class="lldf-views noprint" id="lldfViews">` (Calculation sheet /
  Report) and the report host `<div class="lldf-rptview" id="lldfRptView">`. CSS after the anchor `/* LLRP (2026-11-01): Calculation
  sheet / Report view tabs`.
- `run()`: before → after
  - `if(inErr.length){ showInputErrors(inErr); return; }` → `if(inErr.length){ window.lldfLast=null; showInputErrors(inErr); if(window.lldfReportRefresh) window.lldfReportRefresh(); return; }`
  - after `const R=computeBridge(p);` added `window.lldfLast={p,R};`; after `drawLever(p,geo,md,la);` added
    `if(window.lldfReportRefresh) window.lldfReportRefresh();`. Nothing else in run() changes; the sheet is drawn as before.
- D11 print handler (`window.addEventListener("beforeprint",function(){ var ok=false; try{ ok=window.lldfBuildReport(); }`): first line
  added `if(typeof window.lldfRptWillPrint==="function"&&window.lldfRptWillPrint()){ document.body.classList.remove("lldf-rpt"); applyPageCSS(false); return; }`
  — Ctrl+P while the Report tab shows prints the new report; from the sheet the D11 report prints exactly as before.
- New script block anchor `/* ===== LLRP (2026-11-01): REPORT TAB (shared viewer) — display only =====` (before the sync-drawer
  script): `model()` builds the report model, `render()` mounts it (`SharedReport.mount`), `gotoSheet(name)` for the links back to
  the sheet, `setView()`, the print hook. `window.LLRP` = { view, doc, api, model, render, setView } (tests).
- `shared/lldf.js` (lldf.html's engine file): `SharedLLDF.steps.other(q, geo, sk, md, w)` added — the worked steps of types f, g, b/c,
  d and slab (the beam-slab types use the existing `SharedLLDF.steps.member`, the Steel Bridge app's writer). Logged in
  `fixlog/shared-lldf.md`.
### Report contents
1. Design parameters (inputs). 2. Summary table (g_M, g_V, fatigue per girder, each value a § link to its step) and the governing
   lines. 3. Geometry (deck, roadway, N_L, S_avg, d_e, Σx², design L for a continuous region), the cross-section figure, K_g and the
   skew factors (beam-slab). 4. One subsection per girder, steps grouped in topics (spacing and interior equations, lever rule,
   exterior e-factors, rigid cross-section, skew factors, factors by lanes loaded, governing factors, fatigue) and the lever-rule
   table of every truck configuration. 5. Dead and pedestrian loads (tributary widths, DC1 per beam, beam group x̄ and S, the
   largest pile-cap load worked, every load distributed, per-beam summary). 6. Range of applicability. 7. Notes (the sheet's
   warnings and basis). 8. References. Links back to the sheet's cards ([[tab:…]]); title block Project / Structure No. / Calculated
   by / Date / Checked by / Checked date (no input: "—"); running header and page numbers in print.
### Values
- Every step value is the page's own number: `window.lldfLast.R` (= `computeBridge(p)`, the object the sheet shows), its members'
  fields (memberDF), `R.skew`, `R.geo`; `MD.distribute(p, geo)` for dead loads (the function the 3.6 / 4D cards use); `leverAll`
  for the lever table (as 4L). `SharedLLDF.steps.member` evaluates memberDF again with the same inputs (the Steel Bridge writer);
  the test checks its values equal R's.
### Governing provision
- None changed (display only). AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.1.1, Table 3.6.1.1.2-1, Art. 4.6.2.2, 4.6.2.3, C3.6.1.1.2;
  MassDOT Bridge Manual Part I §3.5.3 — as the sheet cites them.
### Check case
- Type (a), 5 girders at 9.75 ft, L 140 ft, t_s 8.5 in, I 66,340 in⁴, A 63.5 in², e_g 49.4 in, n 8: K_g = 8(66,340 + 63.5 × 49.4²)
  = 8(66,340 + 154,962.9) = 1,770,423 in⁴ (§3.2, = R.Kg); every girder's g_M, g_V, fatigue in §4 = the sheet's 2.0 table.
### How verified
- Headless Chromium (scratchpad `rpt/rp_lldf.mjs`), 11 cases (defaults k; a; a with N_b = 3, θ 40°, θ_V 50°; k with S = 17 ft and
  35° skew; continuous pier region; f; g; b/c; b/c with S = 19 ft; d; slab): 0 unresolved / duplicate refs, 0 KaTeX errors (full
  report, every lazy item), no NaN / undefined, 18–76 step values per case equal to the app's (g_M, g_V, fatigue of every girder,
  rigid, e, interior equations, N_L, S_avg, d_e, w, K_g, r_M, r_V, L, tributary widths, DC1, x̄, S); computeBridge, the sheet's
  text and the D11 print report's text identical to main; results unchanged by building the report; no console errors; Ctrl+P on
  the Report tab prints the report alone, from the sheet the D11 report.
### Other copies
- None (the LLDF step writer is the one in shared/lldf.js).
### Open items
- LLRP-O1 (calc, not changed, CLAUDE.md §4/§9): the slab strip equation 4.6.2.3-2 uses the clear roadway width w for W (12W/N_L) and
  W_1 (min(w, 60 ft)); AASHTO defines W as the physical edge-to-edge width of the bridge. Engineer to confirm.
- LLRP-O2: the fatigue moment of a type (d) exterior web is W_e/14 × r_M without removing 1.2 (the engine's fatNote says "verify").

## 2026-11-01 — PR: lldf-slab-w (LLSW) — CIP slab strip width with W = edge-to-edge width (CALCULATION CHANGE; was LLRP-O1)
- Engine change in shared/lldf.js (memberDF slab branch): details, before / after, AASHTO LRFD 10th Ed. Art. 4.6.2.3 Eqs. 4.6.2.3-1/-2
  and the check case in `fixlog/shared-lldf.md` (LLSW).
- This file's own sheet steps (`memberSteps`, slab): before `${f0(Math.min(geo.roadway,30))}` and `V("W_1","min(w, 30)",…)`; after
  `${f0(Math.min(geo.Wdeck,30))}`, `V("W_1","min(W, 30), W = edge-to-edge width",…)`; the "Equivalent strip width — 2+ lanes" step now
  lists W_1 = min(W, 60), W and N_L and notes the change.
- Check: L = 35 ft, W = 28 ft, w = 25 ft, N_L = 2: g = 0.0948 before → 0.0930 after (fatigue 0.0633 → 0.0601). Only slab results change.

## 2026-11-01 — PR: lldf-d-fatigue (LLDF-D) — type (d) exterior web fatigue moment factor / 1.2 (CALCULATION CHANGE; was LLRP-O2)
- Engine change in shared/lldf.js (memberDF, type d exterior): before `fatM:gWe*skew.scfM`, after `fatM:fat(gWe*skew.scfM)` (÷ 1.2,
  AASHTO LRFD 10th Ed. Art. 3.6.1.4.3b); the "verify" fatNote removed. Details and check case in `fixlog/shared-lldf.md` (LLDF-D).
- This file: no code change; the sheet's fatigue step now shows g_M,fat = g_M,1/1.20 for the exterior webs (its formula branch).
- Check: W_e = 7.0 ft, θ = 30°: fatigue g_M 0.4528 → 0.3774.
- Browser check (type d, 6 webs at 8 ft, d = 72 in, L = 120 ft, θ = 30°): W_e = 8.00 ft, g = 8.00/14 = 0.5714,
  skew 1.05 − 0.25·tan30° = 0.9057, g_M = 0.5175 (unchanged); exterior fatigue g_M 0.5175 → 0.5175/1.20 = 0.4313 on B1 and B6.
  Everything else (results JSON, sheet, D11 print) is identical to main; the other 10 harness cases are identical.
- Hand-off: `governing.exterior.fatM` for type (d) changes the same way. Prestressed Bridge Design (`loads.fatM`) and index.html
  ("use LL & DL fatM") pick it up only when the user pulls the LLDF values again; their saved values are not changed.

## 2026-11-02 — PR: lldf-layout (LXL) — two-panel layout: inputs left, results right, each in tabs (UI only; no result change)
### Problem
- Engineer: "I want the input to be in the typical left-justified panel like most of the other apps. Then the output is on the
  right. Split the input and output into organized tabs." Before, the page was one long calculation sheet (inputs in card 1.0, the
  results below), and the header buttons wrapped into a tall bar at 1280 px.
### What changed (display only)
- Layout as Spread Footing, Base Plate and the Steel Bridge app: header bar (title, design-beam chip, actions; project bar below),
  then the input panel (left, `#inputPanel`, its own scroll and input tabs) and the output panel (right, `#outputPanel`, its own
  scroll and output tabs). Below 900 px the panels stack (inputs, a "Jump to the results" link, results) and the page scrolls.
- Input tabs: **Bridge** (Project title-block fields; cross-section type and Table 4.6.2.2.1-1 button; spans, design region, skew θ
  and θ_V; slab thickness and overhangs) · **Girders** (beam layout N_b / spacing and MassDOT beam types; standard section, depth,
  shape; K_g section properties or box properties) · **Roadway & lanes** (curbs / railings, sidewalks, a note on w and N_L with links)
  · **Dead loads** (deck appurtenances: method, wearing surface, unit weights, median, pedestrian LL; the "Loads on the bridge" table
  with + Add load) · **Options & images** (median joint, special sidewalk beam; 3.9 reference images).
- Output tabs: **Summary** (2.0 DF table per girder with the girder picker, derived quantities S_avg, d_e, w, N_L, K_g, 3.0
  cross-section figure) · **LL worked steps** (4.0, girder picker) · **Lever rule** (Figure 2 with truck / gap controls, 4L table;
  hidden for types without the lever rule) · **Dead load** (3.6 distribution, bars, per-beam table) · **DL worked steps** (4D) ·
  **Applicability & notes** (5.0, 6.0, basis and limitations) · **Report** (the LLRP shared-viewer report) · **Calc sheet** (the D11
  print report on screen, built when the tab opens; Rebuild button).
- The open input / output tab is remembered per browser: new UI keys `lldf_lxInTab_v1`, `lldf_lxOutTab_v1` (try/catch; nothing else
  stored). No saved-data key or format, project JSON or hand-off payload changes.
### Where (to re-apply by hand)
- Body: `<nav class="lldf-views" id="lldfViews">…</nav>`, `<div class="lldf-rptview" id="lldfRptView" style="display:none"></div>` and
  `<div class="sheet" id="sheet">` replaced by the jump link `#lxJumpOut`, the shell `<div class="lx-shell" id="sheet">` with
  `<aside class="lx-in noprint" id="inputPanel">` (tab bar `#lxInTabs`), `<main class="lx-out" id="outputPanel">` (tab bar
  `#lxOutTabs`, `#lldfRptView`), and the former sheet as `<div class="sheet lx-home" id="lxHome">` (hidden on screen); one more
  `</div>` closes the shell before `<!-- D11: the calculation report …`. The id `sheet` is now the shell, so `#sheet .titleblock`,
  `#sheet .disclaimer`, `#sheet .tb-id …` (D11, LLRP, geometry-source line) and the hand-off banner (`insertBefore(…, #sheet)`) work
  as before.
- CSS: the `.lldf-views` rules removed; `.lldf-rptview` margins 0; new block after `#lldfReport .disclaimer{margin-top:14pt}` anchored
  `/* ===== LXL (2026-11-01): two-panel screen layout`. Screen ≥ 900 px: `body{height:100vh;overflow:hidden;display:flex;
  flex-direction:column}`, the panels `position:relative;height:100%;overflow-y:auto` (KaTeX's absolutely positioned MathML spans stay
  inside the panels: the scroll trap fixed in Spread Footing PR #524), sticky tab bars. Print: the shell hides while the D11 report
  prints (`body.lldf-rpt .lx-shell{display:none}`).
- New script before `</body>` anchored `/* ===== LXL (2026-11-01): TWO-PANEL LAYOUT`: builds the tabs, cards and panes, and moves
  the sheet's cards into them by node (ids, values, listeners kept); each move leaves a comment marker `<!--lxl-->` in the sheet.
  `restore()` puts every card back at its marker; `window.lldfBuildReport` is wrapped: restore (the sheet off screen at its former
  940 px width, `body.lx-restored`), build the D11 report exactly as before, put the cards back, run() to redraw the figures at their
  tab's width. Cards created on the first run (3.6 `#mdDistSec` and its loads table, 4D `#mdDLSec`, `#geomSrcLine`) are placed when
  they appear, their markers after the geometry / steps card as the sheet had them. `run()` is wrapped last (in the last load
  handler): place new cards, sync the girder pickers, hide the Lever rule tab when 4L is hidden. A figure drawn while its tab was
  hidden is redrawn (run()) when the tab opens. In the two-panel layout a page scroll by script is reset to 0. `window.LXL` =
  { reveal, view, stick, showIn, showOut, restore, apply, cur }.
- LLRP (Report tab) script: `setView(v)` calls `LXL.view(v)` instead of hiding `#sheet` (the Report is an output tab), and does not
  `window.scrollTo(0,0)`; `gotoSheet(name)` opens the tab holding the card with `LXL.reveal(card,true)`; `SharedReport.mount(…,
  {stick: LXL.stick()})` (the report scrolls in the output panel below its tab bar).
- D11 script, `gotoStep(a)`: before `t.scrollIntoView({behavior:"smooth",block:"center"});` added
  `if(window.LXL) LXL.reveal(t,false);` (a Worked-in link opens the tab with the worked step).
### Governing provision
- None (UI only). No formula, factor, unit or code reference changed (CLAUDE.md §4).
### How verified
- Engine: `node tests/engine/lldf-hash.mjs` (1,592 cases, 11,135 outputs, 92,802 worked steps): identical hashes (the engine text
  is not touched).
- Browser, main vs this branch (scratchpad `shots-lldf-layout/par.mjs`, the LLRP harness extended), 11 cases (defaults k; a; a with
  N_b = 3, θ 40°, θ_V 50°; k S = 17 ft 35°; continuous pier region; f; g; b/c; b/c S = 19 ft; d; slab): computeBridge and readInputs
  JSON identical; the text and shown/hidden state of every result card (2.0 table, derived, 4.0 steps, 4L, figures and captions, 5.0,
  6.0, 3.6 tables, 4D, beam types, spacing) and every input value identical; the D11 print report identical in text **and HTML**
  (markers aside: figures drawn at the same width); the Report tab's checks (refs, KaTeX, NaN, step values = app values) pass;
  localStorage keys and values after load identical (timestamps aside); Send DFs / Send DL payloads (`bridgeSuite.v1.lldf`,
  `.dlLoads`, `.beamRoster`, `.designBeam`) identical; serialize() identical; 0 console errors. 144 checks, all pass.
- New smoke test `tests/smoke/lldf-layout.mjs`: layout (no input left on the hidden sheet, every result card in an output tab),
  D11 report built and cards back in their tabs, Calc sheet tab, Ctrl+P from Calc sheet (D11) and Report (report); at 1280×800,
  1366×768, 1920×1080 every tab: document no taller / wider than the window, wheel scrolls each panel down and back to 0; Worked-in,
  report and note links open the right tab with the document at 0; scrollIntoView / focus / window.scrollTo reset; touch swipes;
  390 px stacked with no horizontal scroll; inside index.html's frame (MCT → LL & DL Distribution) at 1280×800.
### Other copies
- None. The `bridgeSuite.v1` bootstrap snippet (shared with index.html and Prestressed Bridge Design.html) is not touched.
### Open items
- LXL-O1: the lever-rule truck gaps stay with Figure 2 on the Lever rule tab (they change only that figure's configuration; the
  Roadway tab links to them). Move them to the input panel if the engineer prefers.
- LXL-O2: skew corrections are worked inside each girder's LL worked steps (4.0), not in a tab of their own (splitting them out would
  change the step list the D11 and Report number from).

## 2026-11-02 — PR: lldf-merge-tabs (LXM) — Dead load tabs merged; the Calc sheet (D11 print report) retired, the Report is the one report (display only; no result change)
### Engineer requests (2026-11-02)
- 1) Merge the "Dead load" and "DL worked steps" output tabs into one "Dead load" tab: the 3.6 results first, the 4D worked steps
  below; "Worked in" links land there.
- 2) Keep the Report (shared viewer) as the single report, retire the Calc sheet tab, Print / PDF and Ctrl+P print the Report from
  every tab. Before retiring, prove the Report holds everything the Calc sheet had (as Prestressed #599 and Base Plate #580 did);
  port what is missing (values from the app's own results, figures included).
### What was missing from the Report and is ported (LLRP script, `model()`)
- Every input, input tab by input tab (the Calc sheet's section 1 printed the whole 1.0 card): new subsections 1.2–1.6 "Inputs —
  <tab> tab" built by `inputSubs()` from the input panel as it shows (each `.frow` label → value with units, checkboxes ☑ / ☐,
  selects as the option shown; the beam layout table, the MassDOT beam-type table, the loads-on-the-bridge table; the title-block
  fields; rows hidden for the type left out). Suite project name and the geometry hand-off source line (`#geomSrcLine`) as notes
  under 1.1.
- Figure 2 (lever rule) of every girder: drawn by the Lever rule tab's own `drawLever(p, geo, md, la)` with the governing truck
  configuration (truckShown "gov", as the Calc sheet did); the figure is put back on the selected girder after (`try … finally`,
  the same call run() makes).
- The dead-load card (3.6): the method text (`#mdDistNote`), the per-beam bar figure (`#fig-mddist`) and caption, the assumptions
  note (`#mdDistAssume`) — subsection 5.1 "Distribution method and the loads on the beams".
- The 4D tables: beam group x_i, c_i, c_i² (D.c, as `renderDLCalcs`); the distribution rules (equal / pile-cap / two adjacent beams)
  and the 4D notes (read from the 4D card); the worked load's table P/N_b, P·e·c_i/S, R_i after the no-uplift clip and Σ, and the
  Σ R_i note (the 4D card's own expressions: `pl.P/N`, `pl.P*pl.e*D.c[i]/D.S`, `pl.r`); the beam self-weight row (D.selfWt, Σ =
  D.selfWt·N) in the per-beam table.
- N_b = 3, exterior: the 2+-lane moment as the lesser of e·g_int,2 and the lever rule (md.n3info.eqM, md.n3info.lv2.df; the Report's
  steps showed only the lesser one).
- Box beams (f, g), exterior: the four factors before the skew factor, as the LL worked steps tab shows them
  (md.r.momExt1 / r_M, md.r.momExt2 / r_M, md.r.shrExt1 / r_V, md.r.shrExt2 / r_V; the Report's steps multiply e, g_int and r in one
  line).
- Spread boxes (b/c), exterior: the range of applicability of the e-factors, 0 ≤ d_e ≤ 4.5 ft, with d_e.
- Reference images (Options & images tab) as a "Reference images" section, when there are any.
- References: Eq. 4.6.2.2.1-2, Art. 4.6.2.3 Eqs. 4.6.2.3-1/-2, Art. 4.6.3, Table 3.5.1-1 and Eq. 5.4.2.4-1, MassDOT Fig. 3.5.3-1,
  §3.8.1.3, §3.8.2, Fig. 3.8.1-1, Part II Dwg 10.1.5 (the Calc sheet's reference list).
### Proof (11 browser cases: defaults k; a; a N_b = 3 θ 40° θ_V 50°; k S = 17 ft 35°; continuous pier region; f; g; b/c; b/c S = 19 ft; d; slab)
- Every number of the Calc sheet's text (origin/main `lldfBuildReport`, KaTeX read as its TeX source, section numbers and "see §"
  references set aside) looked up in the branch's Report (text and rendered HTML) at the Calc sheet's precision: 0 missing in 10
  cases; slab: 1, the "11" of the date in the note "LLSW (2026-11-01): W is the physical edge-to-edge width" (the Report says the
  same: "W = 28.00 ft, the physical edge-to-edge width"). Before the port: 156 missing (12–24 per case; the lists above).
- Figures: Calc sheet 2–8 per case, Report the same count in every case.
- Scratchpad harness `shots-lldf-merge/` (`dump2.mjs`, `nm2.py`).
### Removed (nothing else used it: index.html prints only its own pages; no test but the smoke test called it)
- D11 script: `staticClone`, `titleOf`, `replaceRef`, `pageCSS` / `applyPageCSS` (`window.lldfPageCSS`, `lldfApplyPageCSS`),
  `window.lldfBuildReport`, `window.LLDF_TOC`, its beforeprint / afterprint handlers, `LLDF_REFS`. Kept: `window.lldfLinks`,
  `gotoStep` and the click handler (the "Worked in" links on the result tabs).
- `<div id="lldfReport" class="crdoc">`, its CSS (`#lldfReport …`, `body.lldf-rpt …`, `.lx-calc …`, `.lx-calcbar`).
- LXL: the Calc sheet tab and its bar / host, `buildCalc`, the `lldfBuildReport` wrapper, the `#lldfReport` print moves.
### Where (to re-apply by hand)
- LXL script: `OUT_TABS` without `["dlsteps","DL worked steps"]` and `["calc","Calc sheet"]`; `var OUT_OLD={dlsteps:"dl",calc:"report"};`
  and `if(OUT_OLD[k]) k=OUT_OLD[k];` first in `showOut` (a tab remembered in `lldf_lxOutTab_v1` from before opens its successor;
  the key and its format are unchanged); `placeLazy`: `move(dls,O.dlsteps,stepsSec)` → `move(dls,O.dl,stepsSec)` (4D after 3.6
  in the Dead load tab; its marker in the sheet as before); the run() wrapper counts `busy` and calls `after()` once, outermost;
  `after()` ends with `window.lldfReportRefresh()`; `window.LXL.busy`.
- LLRP script: `window.lldfReportRefresh` returns while `LXL.busy()` (the Report is built after every card of the run is drawn —
  the dead-load card and the beam tables are drawn by wrappers after the inner run()); `GO.lever = "fig-lever"`; the D11 hand-off
  `lldfRptWillPrint` removed; new beforeprint handler (anchor `var backTo=null, inPrint=false;`): when the Report tab is not shown
  and there are results, open it (`LXL.showOut("report",false)`), dispatch beforeprint once more (shared/report.js's own handler,
  which sets the running header and page numbers, ran before with the report hidden; `inPrint` stops the repeat), and after
  printing show the tab of before. With input errors (no results) the page prints as shown.
- Helpers `hiddenIn`, `ctlText`, `tableOf`, `inputSubs` after `var TYPE_NAME=…` (anchor `/* LXM (2026-11-02): the Calc sheet`).
### Governing provision
- None changed (display only). No formula, factor, unit or code reference of a calculation changed (CLAUDE.md §4); the report's
  reference list gained the provisions the Calc sheet listed.
### How verified
- Engine: `node tests/engine/lldf-hash.mjs`: 1,592 cases, 11,135 outputs, 92,802 worked steps, hashes identical (0 differ);
  `node tests/engine/run.mjs lldf` 9 passed; `node tests/check-syntax.mjs` all pass.
- Browser, origin/main vs this branch (scratchpad `shots-lldf-merge/par2.mjs`, the LXL harness), 11 cases, 141 checks, all pass:
  computeBridge and readInputs JSON identical; the text and shown / hidden state of every result card and every input value
  identical, before and after the Report is built (Figure 2 put back on the selected girder); localStorage keys and values after
  load identical (timestamps aside); Send DFs / Send DL payloads (`bridgeSuite.v1.lldf`, `.dlLoads`, `.beamRoster`,
  `.designBeam`) identical; serialize() identical; the Report: 0 unresolved / duplicate refs, 0 KaTeX errors (full report), no
  NaN / undefined, 18–76 step values = app values; Ctrl+P on the Report, Summary and Dead load tabs prints the report with the
  running header and page numbers and returns to the tab; 0 console errors. Reference images and an input-error case checked
  separately.
- Smoke test `tests/smoke/lldf-layout.mjs` updated (tabs, Dead load tab order, print from every tab, remembered old tab values,
  DL Worked-in links land in the Dead load tab with the step in view): PASS, 313 checks. Screenshots 1280 / 390 in scratchpad
  `shots-lldf-merge/` and `shots-lldf-merge/smoke/`.
### Other copies
- None (the bootstrap snippet shared with index.html / Prestressed Bridge Design.html is not touched).

## 2026-11-02 — PR: [#700](https://github.com/mlococo88/All-Structural/pull/700) — PLIB: Undo / Redo   [display only]
- **Before:** autosave (`lldf_autosave_v1`, and the active suite project's LLDF slice), Export / Import JSON. Named projects are made, renamed
  and deleted in the MCT app (`index.html`, BridgeProjects registry), by design; this tool shows the active one. No undo.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`, after `status("Autosaved ✓");`: `if(window.LLPL) LLPL.h.record();` (the autosave is already debounced 350 ms).
  - before `/* -------------------- wiring -------------------- */`: `function lldfPlibInit()` (anchor `/* PLIB (2026-11-02): Undo / Redo`): history
    over `serialize(false)` without `savedAt`; `set` = `applyState()` (the Import path) then `autosave()`; buttons Undo, Redo before Export JSON.
  - `initApp()`: last statement `setTimeout(lldfPlibInit,0);` (after start-up, so restoring the session is not a step).
- **Saved data:** no key or format change; no new key. The suite project registry is unchanged (no list added here, as before).
- **How verified:** `node tests/smoke/project-library.mjs --tool lldf`: ALL PASS (`window.lldfLast`, every computed result, identical to
  origin/main on load, after an input change (skew +10°) and reopened on main's autosave; Undo / Redo / Ctrl+Z / Ctrl+Y exact; no new console
  errors). `node tests/smoke/lldf-layout.mjs --no-index`: PASS (309 checks), as origin/main (the run with the index.html frame timed out in this container on the branch; not re-run on main). `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** not applicable (the tool computes distribution factors; it does not design for demands).

## 2026-11-05 — PR: claude/header-lldf (PR #816: https://github.com/mlococo88/All-Structural/pull/816) (LDHD: compact header; project bar retired; title block, project file and hand-off buttons in a new Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the project / hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, handler and saved field is the same):
  - `header.apphead .actions`: before Design beam chip, Live recalc, ↩ MCT, Send DFs (+ padlock), Export DF hand-off, Send DL (+ padlock), PS ↗, Recalculate, Print / PDF. After: `#hdrProj` "Project: <project> · <structure no.>" (link), Design beam chip, Live recalc, ↩ MCT, `#saveStatus`, Recalculate, Undo, Redo, Print / PDF.
  - `.projbar` (second header row: MCT project label, Use / Share project info, Pull geometry, Import hand-off, Undo, Redo, Export / Import JSON, save status) removed; its nodes are in `<div class="noprint" id="lxProjHold">` at the top of `#lxHome` (hidden there by `.lx-home #lxProjHold{display:none}`), as `#lxProjFile` (`#projLabel` line, Export / Import JSON) and `#lxProjXfer` (groups: Project info; Girder layout; Distribution factors: Send DFs, Export DF hand-off, PS ↗; Dead load: Send DL), each with a one-line hint. `#saveStatus` moved into `.actions`.
  - LXL script: `IN_TABS` gets `["project","Project"]` first; the title block card (`.titleblock .tb-meta`) is now "Title block" on the Project tab (was "Project" on the Bridge tab; `projCard` unchanged, so the geometry-source line follows it), then "Project file" (`move($("lxProjFile"),c)`) and "Shared project info and hand-offs" (`move($("lxProjXfer"),c)`). A first open is still on Bridge (`showIn(lsGet(K_IN)||"bridge")`; `lldf_lxInTab_v1` unchanged). The padlocks are inserted next to their send buttons, so they move with them.
  - `lldfPlibInit()`: `const ref=$("projExport")` → `const ref=$("printBtn")` (Undo / Redo before Print / PDF).
  - LXL: new `hdrProj()` (anchor `function hdrProj(){`), called at the start of `after()` (every run) and on `input` in `#mProject` / `#mStruct`; `#hdrProj` click: `showIn("project",true)`, reveal the card, focus `#mProject`.
  - CSS (anchor `/* LDHD (2026-11-05)`): `#hdrProj`, the hidden holder, light buttons in the Project tab (`.btn:not(.xlink)`; the send buttons keep their xlink colours).
- **Report:** the Report's input echo follows the input tabs, so it gains "1.2 Inputs — Project tab" (TITLE BLOCK, the same six values that were under "1.2 Inputs — Bridge tab", PROJECT); the following input-echo sections renumber 1.3–1.7. Every other line of the Report is identical.
- **Decisions (pending engineer review):** ↩ MCT (navigation), the Design beam chip, Live recalc and Recalculate stay in the header; Send DFs / Send DL with their padlocks, Export DF hand-off and PS ↗ go to the Project tab. First open stays on Bridge.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Bridge", "P-1234", "MJL", "ABC", "2026-11-05", "2 of 9"):
  - `window.lldfLast` identical; every localStorage key identical apart from time stamps and the page folder (`savedAt`, `producedAt`, `setAt`, `appPaths.dir`); Report text identical apart from the input-echo headings above; every typed value in the Report;
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the fields; reload identical;
  - header shows "Project: Route 6 Bridge · P-1234"; the link opens the Project tab with Project focused;
  - `lldf-layout` (319 checks, incl. 390 px and inside index.html's frame), `project-library --tool lldf`, `check-syntax`: pass; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-06 — PR: claude/bss-shared-mct (PR #863: https://github.com/mlococo88/All-Structural/pull/863) (BSS) — the "Suite sync" pill is called "Hand-off locks"   [label only]
- **Where:** the duplicated Bridge Suite bootstrap (CLAUDE.md §3), `BridgeLocksUI` (`SuitePanel` title default, `mountPanel` title, `drawer` `paintFab` label and `setOpen` title): the four `'Suite sync'` → `'Hand-off locks'`.
- **Why:** engineer decision (2026-11-06): the hand-off lock panel must not read as cloud sync next to "Cloud sync (GitHub)".
- **Other copies:** `index.html`, `lldf.html`, `Prestressed Bridge Design.html` (same PR; the block stays identical in the three).
- **Formulas, factors, units, code references:** none. **Saved data:** none.

## 2026-11-06 — PR: claude/bss-lldf (PR #864: https://github.com/mlococo88/All-Structural/pull/864) (BSS) — the standard save: header chip · Undo · Redo · Save · Saved projects… · Print / PDF, "Save and open" card first in the Project tab, standard dialog over the Bridge Suite list (Save as, Rename, Delete), GitHub sync   [display and storage-access only; no key or format change; no computed result change]
- **Why:** engineer-approved standard save (2026-11-05) and the Bridge Suite decisions (2026-11-06).
- **Where / what:**
  - `<head>` scripts: after `shared/projects-ui.js`, `shared/github-sync.js` and `shared/bridge-suite-projects.js`; CSS "BSS (2026-11-06)" after `#hdrProj .hdrNone{…}` (chip on the dark header, card buttons).
  - Header: `#hdrProj` ("Project: <title-block name>", LDHD) gets `hidden` (the chip names the open project; the title block is in the Project tab), as Pile Designer #859.
  - `#lxProjFile`: the note "MCT project: <name> — managed in the MCT app; this calculator autosaves into it." and "Export / Import JSON: this calculation as a file." removed; Export JSON / Import JSON stay (moved into the card by projectBar).
  - LXL tab script: `c=card(P.project,"Save and open"); move($("lxProjFile"),c);` now comes first, before "Title block" (was `card(P.project,"Project file")` after it).
  - `lldfPlibInit()`: ends with `lldfStdInit(bu)`; new `function lldfStdInit(undoBtn)`: `SharedBridgeSuite.projectBar({ app: 'lldf', parts: () => ({ lldf: serialize(false) }) (what the autosave writes), cmp / cmpOf (canon without savedAt), open: id => { BP().setCurrent(id); syncActiveProject(true); }, changed: () => { _lastProjId = BP().current(); updateProjectLabel(); }, fileButtons: [#projExport, #projImport], header: .apphead .actions, chipBefore: Undo, headerBefore: #printBtn })`.
  - `#projImport` click: `LLPB.importJSON()` (asks first on unsaved changes, then the file chooser) instead of the file chooser at once.
- **Decision (pending engineer review):** LL & DL Distribution can now create suite projects: Save as with a new name makes a new project holding only its own part (`{ name, savedAt, slices: { lldf } }`, the shape the MCT app and Prestressed already make), and Rename / Duplicate / Delete act on the whole project through the standard dialog. Before, only the MCT app (and Prestressed's Save as) created projects. The autosave into the open project is unchanged.
- **Saved data (§5):** `bridgeSuite.v1.projects`, `bridgeSuite.v1.currentProjectId`, `lldf_autosave_v1`, the Export JSON format unchanged.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **Check case:** `tests/smoke/bridge-suite-compare.mjs --app lldf`: open project "Alpha" (an MCT part and demands); on load, after skew 0 → 12° (autosaved into Alpha), after a reload: `lldfLast` (every DF), every localStorage key (times and folder normalised), the Report text and the Export JSON file identical, origin/main vs branch.
- **How verified:** see the PR.
## 2026-11-06 — PR: claude/hdrs-suite (PR #916: https://github.com/mlococo88/All-Structural/pull/916) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** `lldfStdInit()`, the `SharedBridgeSuite.projectBar({...})` call, its last line `header:document.querySelector("header.apphead .actions"), chipBefore:undoBtn, headerBefore:$("printBtn") });`: before it ended the call; after it, a comment `/* HDRS … */` and this line (the call's `});` moved to it).
  Before: (the call ended on the line above). After:
  `chipClick:()=>{ const t=$("lxTab_in_project"); if(t) t.click(); const c=$("lxProjFile"); if(c) c.scrollIntoView({block:"nearest"}); }, chipHint:"the Project tab (Save and open)" });`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** … Recalculate · chip · Undo · Redo · Save · Saved projects… · Print / PDF; chip click = Saved projects… dialog. **After:** … Recalculate · chip · Undo · Redo · Print / PDF; chip click = the Project input tab (its tab button `#lxTab_in_project` clicked; the card `#lxProjFile`, first in it, brought into view). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another view open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S (nothing saved yet) → Save as; Ctrl+Shift+S → Save as.
- **How verified:** main vs branch: localStorage keys (the folder path in `bridgeSuite.v1.appPaths` normalised), page text, Export JSON and printed text identical on load (index.html, lldf.html, Prestressed Bridge Design.html); `tests/smoke/bridge-suite-compare.mjs --a <main worktree>`: all identical; `tests/smoke/bridge-suite-save.mjs`: all passed (updated, see the PR); `project-library.mjs --tool lldf / index`, `github-sync-tools.mjs --tool index`, `home-projects.mjs --tool index`, `tests/engine/run.mjs`, `check-syntax.mjs`: see the PR. Header at 1280 / 1400 / 1920 / 390 px; screenshots looked at.
- **Saved data:** no key or format changed (§5).
- **Other copies:** the same change in the other two Bridge Suite pages (index.html, lldf.html, Prestressed Bridge Design.html) and `shared/bridge-suite-projects.js` (one PR). **Open items:** none.

## 2026-11-08 — PR: claude/lldf-notes-split (PR #1231: https://github.com/mlococo88/All-Structural/pull/1231) (LLNL: long notes as a bold lead and a list — input, Lever rule, Dead load, Applicability & notes, warnings, Report; display only, no result change)

### LLNL. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07, approved for all apps):** "There are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Pattern of Spread Footing SFNL-1 (#1167).
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a one-line bold lead, then a list whose items start with bold lead words. Every sentence, number, citation and link is kept, in the same order (one exception: the "Input needed" line of the modular-ratio note, moved first as an action line; it has no digits). New lead words carry no digits, so the digit sequence of every tab and of the Report is unchanged.
- **New helper** (main script, after `const V=(s,d,v,u)=>`), anchor `/* LLNL (2026-11-08, engineer request`:
  ```js
  function llNL(lead,items,o){ o=o||{}; const L=o.ol?"ol":"ul", X=o.x||[];
    const li=(items||[]).map((x,i)=>x?'<li'+(X.indexOf(i)>=0?' class="llNLx"':'')+'>'+(Array.isArray(x)?'<b class="llNLk">'+x[0]+'</b> '+x[1]:x)+'</li>':'').join("");
    return (o.act||[]).filter(Boolean).map(a=>'<div class="llNLa">'+a+'</div>').join("")+(lead?'<div class="llNLl">'+lead+'</div>':"")+(li?'<'+L+' class="llNLu">'+li+'</'+L+'>':""); }
  ```
  A container that holds the result gets the class `llNL` as a marker (no style of its own; the static `.disclaimer` keeps its single class, which `tests/smoke/lldf-layout.mjs` checks). `o.x`: items shown on screen only (class `llNLx`, left out of the Report).
- **CSS** (after `.notes li.warn{…}`), no new colours (inherits the note colour; the action line uses `--governs`, as `.notes li.warn`), a list item kept on one printed page:
  ```css
  .llNLl{font-weight:700;margin:0 0 1px}
  ul.llNLu,ol.llNLu{margin:2px 0 3px;padding-left:18px}
  .llNLu>li{margin:1px 0}
  .llNLa{color:var(--governs);font-weight:600;font-style:normal;margin:2px 0 4px}
  @media print{.llNLu>li{break-inside:avoid}}
  ```
- **Report helper** (Report script, after `var plain=function(s){`), anchor `/* LLNL (2026-11-08): the Report notes of an element of the sheet`: `nlItems(h)` returns one Report note per part of an `llNL` note (action lines with `warn`, the lead, each item as "• lead words text", `llNLx` items skipped); any other element gives one note of its whole text, as before. Used by 5.1 (`dn`, `da`), 5.3 (`dlNote(...)` now returns the items) and 7.1 (the disclaimer).
- **Warnings** (`bridgeWarnings`): `warn(m,l)` → `warn(m,l,nl)`. `msg` is byte-identical (same template); `nl = [lead, items, act]` is the same text split for display, set with `Object.defineProperty(o,"nl",{value:nl})` (not enumerable), so `window.lldfLast`, the hand-off and the `tests/engine/lldf-hash.mjs` hashes do not see it. `renderNotes` draws `llNL(nl[0],nl[1],{act:nl[2]})` in an `li.llNL`; Report 7.1 prints the act lines (warn), the lead and "• " lines with the warning's `warn` flag.
- **Notes changed (anchor = the old opening text → new lead → item lead words).** Exact before / after: the PR diff.
  1. Roadway & lanes input tab, "Design lanes" card (`c=card(P.roadway,"Design lanes")`): "The clear roadway w runs between…" (`p.lx-note` → `div.lx-note.llNL`) → "Clear roadway w and design lanes N_L" → Clear roadway w / Design lanes / Worked in / Truck spacing (both links kept).
  2. Lever rule tab (`$("leverConfigs").innerHTML`): "Girder B2 (interior) — deck assumed hinged…" (`p.lvnote` → `div.lvnote.llNL`) → "Girder B2 (interior): lever rule" → Deck / Truck train / Shown / Governing lever value.
  3. Dead load 3.6, `#mdDistNote` (`renderDist`), both methods: "Method: MassDOT §3.5.3." → Wearing surface (DW) / Pile-cap analogy / Deck slab; "Method: typical AASHTO (all-equal)." → Equal shares / Deck slab.
  4. Dead load 3.6, `#mdDistAssume`: "Each load in the table above is distributed by its chosen method —" → lead "…by its chosen method:" → Equal / MassDOT pile-cap / Two adjacent beams / Deck slab / Beam self-weight / Not auto-included / Adjacent box/deck / Worked steps (screen only; the Report left this sentence out before too, by a regex now removed).
  5. 4D step "DC1 per beam" note: "Beam self-weight is deliberately excluded from DC1." (lead) → Why / For reference only / Also not auto-generated.
  6. 4D step "Distribution rules" note: "Two adjacent beams, load on an overhang…" → "How the rules above are applied:" → Two adjacent beams / No uplift relief / Wearing surface (DW) / Auto-generated rows.
  7. 4D step "Per-beam summary" note: "These are the per-foot loads to apply to each beam line." (lead) → Girder self-weight / Non-composite section / Composite (long-term) section.
  8. Applicability & notes 6.0, `.disclaimer` (static HTML; cloned to the tab and read by Report 7.1): "For preliminary design and educational use." (lead) → Method / Beam positions / Verification.
  9. Report 5.2 note "Beam self-weight is not included in DC1 (…)… Distribution method: … In the app: …" → three notes: lead "Beam self-weight and the distribution method:", then "• Beam self-weight: …", "• Distribution method: …", "• In the app: [[tab:dl|…]]".
  10. Warning `Type (f|g): adjacent precast box beams…` → Tables / Deck / Interior factors / Exterior girders.
  11. Warnings `d_e = … ft at the left|right exterior girder is outside the range …` (every branch) → Tables / Used / Action.
  12. Warning `Separate skews: …` → "Separate skews for moment and shear" → Moment / Shear / Where the support skews differ.
  13. Warning `Skew θ = …° exceeds the 60° limit…` → Used / Moment / Shear / Action.
  14. Warnings `Modular ratio n = …` (both): differs → Computed from / Entered n; concrete girder → action line "Input needed: enter the girder and deck f′c to compute n." first, then Why it matters.
- **Not changed:** short notes (under ~300 characters with one or two sentences: the other warnings, 4D.1/4D.3/4D.5/4D.6 step notes, the Report's fatigue lines); the Figure 1 caption (a legend); the Report 8.1 references table cell (a citation list, not a note); KaTeX blocks.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none; no key added (§5).
- **Check case:** default project, Dead load tab, 3.6: before one 934-character paragraph under the table; after the lead "Each load in the table above is distributed by its chosen method:" and eight bullets; "0.822 klf per beam at A = 789.00 in² × 0.150 kcf" and "t_s=8″ × 0.150 kcf" unchanged. Report 5.1: the same lead and seven "• " lines (the "Worked steps" link line left out, as before).
- **How verified:** tests: check-syntax, engine lldf / handoffs, lldf-hash (0 differ), project-library --tool lldf, lldf-layout (319 checks), bridge-suite-compare --app lldf. Headless Chromium, origin/main vs the branch, 16 cases (default; AASHTO method; sidewalks + median; median joint + special sidewalk beam; types a, e, b/c, d, f, g, slab; skew 65°; separate skews 20/35°; n ≠ E_c ratio; n = 1 without f′c; type g with skew 65°): `window.lldfLast` identical (JSON), every localStorage key identical (time stamps and folder normalised), the digit sequence of every input and output tab and of the expanded Report identical; 0 console errors.
- **Other copies:** none (the notes are lldf.html's own; the duplicated bridgeSuite.v1.* bootstrap/hand-off code is not touched).
- **Open items:** Part B (left summary panel): not added. **Decision (pending engineer review):** LL & DL Distribution has no check summary (its results are distribution factors, not D/C or PASS/FAIL checks), and it already uses a two-panel layout (inputs left, results right); a third column of factor chips would only repeat the Summary tab's table.

## 2026-11-10 — PR: asm-notes-lldf (PR #1323: https://github.com/mlococo88/All-Structural/pull/1323) (LLASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every decision, definition and open item of this log (#10 O1–O9, #160 SW1–SW7 / Q-L1 / Q-L2, #279 D11, #477 LLDF-SH1, LLSW, LLDF-D, LXL, LDHD, BSS, LLNL) and of `fixlog/shared-lldf.md`, and the PR bodies this log links to, checked against the notes and the code. The table (item → screen → Report → status) is in the PR.
- **Where (to re-apply by hand):**
  1. Main script, after `function llNL(…){ … }` (anchor `return (o.act||[]).filter(Boolean).map(a=>'<div class="llNLa">'`): new `const LLASM={skew,region,n,ll(p),rep}` (anchor `/* LLASM (2026-11-10, CLAUDE.md §6`). Each returns `[lead, items]` for `llNL`; `LLASM.rep(note)` gives the Report lines (lead, then "• lead words text"; `<sub>x</sub>` → `_x`). Text only; no value is read from it.
     - `skew()`: sign ignored (|θ|, saved as entered); θ moment, θ_V shear, blank = θ; one θ / θ_V for the region shown and every region in the DF hand-off, the per-span / pier 10° rule of Art. 4.6.2.2.2e not applied automatically (enter θ = 0); Bridge Geometry `skewDetail` → θ smallest |θ| (0 when adjacent supports differ by > 10°), θ_V largest; θ > 60° taken as 60°; slab: no skew factor (Eq. 4.6.2.3-3).
     - `region()`: L by Table C4.6.2.2.1-2; the same n, I, A, e_g (K_g), skew and layout in every region; results for the region selected, the DF hand-off envelopes the span and the pier regions.
     - `n()`: n = E_c,girder/E_c,deck (Eq. 5.4.2.4-1, K_1 = 1, w_c by Table 3.5.1-1), rounded to 0.01, set on a library pick or f′c edit; blank f′c → n = 1; steel pick n = 8; a typed n, a locked design-app n and an old save's n are kept.
     - `ll(p)`: per type: a/e/k rigid cross-section floor on every exterior girder (2+ lanes moment and shear, fatigue one lane) with or without cross-frames; d_e limits (−1.0 / 5.5, b/c 0 / 4.5, f/g 2.0, d −2.0 / 5.0 ft: lower limit applied, upper extrapolated); N_b = 3 rules (interior and exterior); d: W_e/14 × r_M; slab: W edge-to-edge, N_L clear roadway, no skew factor, per 1-ft strip (`perFootStrip`); lever rule 2+ lanes = governing of 2 … N_L trucks with m at the entered gaps (S > 16 ft, b/c > 18 ft, N_b = 3); fatigue one lane ÷ 1.2.
  2. HTML, 4.0 section: before `<div id="steps"></div>` added `<div id="llBasis" class="llNL lx-note" style="margin:6px 0 10px"></div>`. `run()`: after `renderNotes(warnings);` added `$("llBasis").innerHTML=llNL.apply(null,LLASM.ll(p));`. `showInputErrors`: `$("steps").innerHTML="";` + `$("llBasis").innerHTML="";`.
  3. LXL builder: after the "Spans & skew" card line, `c.appendChild(mk("div","lx-note llNL",llNL.apply(null,LLASM.skew())))` and the same with `LLASM.region()`; after `c=card(P.girders,null); move($("sectRow"),c); move($("boxRow"),c);`, `$("sectRow").appendChild(mk("div","lx-note llNL",llNL.apply(null,LLASM.n())))` (inside #sectRow: hidden with it for the box, slab, b/c and d types). `inputSubs()` skips `.lx-note`, so the Report's input listing is unchanged.
  4. Report `model()`: §1 after `var in1=[…]`: `in1.push.apply(in1,LLASM.rep(LLASM.skew()))` and, for more than one span, `LLASM.rep(LLASM.region())`; §3 sub "Longitudinal stiffness parameter K_g": `items:[one(…)].concat(LLASM.rep(LLASM.n()))`; §4 before `secs.push({title:"Live-load distribution factors"…`: `subs4.push({title:"Basis of the factors",items:LLASM.rep(LLASM.ll(p)).concat([{type:"note",text:"On the sheet: [[tab:steps|LL worked steps tab]]."}])})` (last subsection: no existing § number moves).
  5. `#mdDistAssume` (Dead load tab 3.6 and Report §5.1). Before: `["Adjacent box/deck:","(§3.8.2) modifications are pending the rest of that manual page."]`. After: `["Adjacent box/deck:","the further MassDOT §3.8.2 modifications are not applied: these loads are distributed by the methods above, with the beam classes of Fig. 3.8.1-1."]` (**wording corrected to what the code does**: `MD.distribute` has no §3.8.2 branch; `isAdjacent` only feeds `autoClassify`).
- **Not changed (raised in the PR):** the `memberSteps` rigid-step note "Required only for EXTERIOR beams of types a/e/k with cross-frames or diaphragms" (the AASHTO condition; the code applies the floor always; `memberSteps` is under the lldf-hash harness, and the Basis note states what the code does); §8 "edition: verify" on the MassDOT rows (code-reference label).
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5). `shared/lldf.js`, `bridgeWarnings`, `memberSteps` and the `bridgeSuite.v1.*` blocks untouched.
- **Check case:** default project (type k, 5 girders at 9.75 ft, L 120 ft): LL worked steps tab, above the steps: "Basis of the live-load distribution factors (AASHTO LRFD 10th Ed. Art. 4.6.2.2)" with Exterior girder, rigid cross-section / d_e / Lever rule / Fatigue; Report §4.6 "Basis of the factors" with the same lines; every factor as before (B1 g_M, g_V, fatigue unchanged).
- **How verified:** headless main (origin/main) vs branch, seven projects (default k; a N_b = 3 θ −40° θ_V 50°; k 3 spans pier 1 θ 35° S 17 ft; slab; d θ 30°; b/c S 19 ft; f): `lldfLast.R` identical; every input / output tab and `SharedReport.text` of the Report: digit sequences differ only by insertions (the note text; listed in the PR), the only removed line is the reworded item 5; 0 unresolved refs; 0 console errors. `node tests/check-syntax.mjs`; `node tests/engine/run.mjs lldf` (9 passed, incl. lldf-hash); smoke `project-library --tool lldf`, `lldf-layout`; 390 px: no horizontal scroll on the Bridge, Girders, LL worked steps and Report tabs.
- **Other copies:** none.
- **Open items:** none new.

## 2026-11-10 — PR: claude/massdot-edition-lldf (PR #1332: https://github.com/mlococo88/All-Structural/pull/1332) (LLMED / LLRIG) — MassDOT edition cited; rigid cross-section step note states what the tool does   [text only; no result, saved key or format change]
- **Engineer (2026-11-10):** (1) every MassDOT LRFD Bridge Manual citation marked "edition: verify" cites the Hundredth Anniversary Edition (reference copy: `structural_references/MassDOT Bridge Manual - Hundredth Edition.pdf`); (2) the rigid cross-section worked-step note says what the tool does: the rigid floor is applied to every exterior girder.
- **Where (to re-apply by hand):**
  1. Report `model()`, §8.1 references table (anchor `["MassDOT LRFD Bridge Manual`). Before:
     `["MassDOT LRFD Bridge Manual Part I","§3.5.3 (3.5.3.3–3.5.3.5, Fig. 3.5.3-1; dead-load distribution, pile-cap analogy), §3.8 (3.8.1.3, 3.8.2, Fig. 3.8.1-1; adjacent beam systems); edition: verify"],`
     `["MassDOT LRFD Bridge Manual Part II","Dwg 10.1.5 (deck beam sections); edition: verify"]`
     After:
     `["MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition, Part I","§3.5.3 (3.5.3.3–3.5.3.5, Fig. 3.5.3-1; dead-load distribution, pile-cap analogy), §3.8 (3.8.1.3, 3.8.2, Fig. 3.8.1-1; adjacent beam systems)"],`
     `["MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition, Part II","Dwg 10.1.5 (deck beam sections)"]`
  2. `memberSteps`, beam-slab branch, step "Exterior — rigid cross-section (rigid-body rotation) method" (anchor `"C4.6.2.2.2d-1","`). Before: `"Required only for EXTERIOR beams of types a/e/k with cross-frames or diaphragms; the exterior DF shall not be less than this. ★ = governing lane count."` After: `"Applied by this tool to every exterior girder, whether or not cross-frames or diaphragms are present (Art. 4.6.2.2.2d; conservative where there are none): the exterior DF is not less than this. ★ = governing lane count."` (matches the LLASM Basis note "Exterior girder, rigid cross-section", which already said so).
  3. `tests/engine/lldf-hash.mjs`: new `TEXT` list (old note → new note) applied to the "before" (pre-move, de72d9e) `memberSteps` outputs before hashing, so the harness compares every number and every other string bit for bit. Hash of the unchanged cases: af2f84d1… → 84e2c9fd… (the new note text is now in both sides); 0 differ; CHANGED cases and their 168 differing outputs as before.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 4.6.2.2.2d, Eq. C4.6.2.2.2d-1 (unchanged); MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition, Part I §3.5.3, §3.8 (sections checked present in the reference copy). Part II Dwg 10.1.5 is not in the reference copy (Part I only); cited with the same edition per the engineer's decision.
- **Formulas, factors, units, code references:** no formula, factor or unit changed. Code reference change: the MassDOT edition only (edition: verify → Hundredth Anniversary Edition). **Saved data:** none (§5).
- **Check case:** default project (type k, 5 girders at 9.75 ft, L 120 ft): Report §8.1 MassDOT rows read "MassDOT LRFD Bridge Manual, Hundredth Anniversary Edition, Part I / Part II"; LL worked steps, exterior girder, rigid cross-section step shows the new note; every value unchanged.
- **How verified:** check-syntax; engine lldf (9 passed; lldf-hash 1,592 cases, 92,802 worked steps, 0 differ); lldf-layout (328 checks); project-library --tool lldf (ALL PASS). Headless probe origin/main vs branch (page text on load, after the Report tab, and the whole body text without scripts): numeric token sequences identical (121 / 229 / 4,317 tokens); only the text above differs; 0 console errors; 390 px: no horizontal scroll (scrollWidth 390).
- **Other copies:** none. `shared/lldf.js` and the `bridgeSuite.v1.*` blocks untouched.
- **Open items:** none.

## 2026-11-10 — PR: claude/hoc-lldf (PR #1381: https://github.com/mlococo88/All-Structural/pull/1381) — Project tab: "Shared project info and hand-offs" becomes "Hand-offs" with Receive / Send groups, the last adopted geometry and the last sends (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change; the bridgeSuite.v1.* bootstrap block is not touched]
- **Where:** `#lxProjXfer` (moved into its Project-tab card by the LXL script): a note (nothing changes until you confirm); "Receive from other tools": Shared project info (`#bxProjUse`), Girder layout from Bridge Geometry or a design app (`#bxGeomPull`, `#bxGeomImport`, `#bxGeomFile`; new "Status / last received" `<span id="lxHoGeom">`); "Send to other tools": Shared project info (`#bxProjShare`), Distribution factors (`#sendDFBtn` with its padlock, `#exportDFBtn`, `#openPSBtn`; new "Last sent" `<span id="lxHoDF">`), Dead load (`#sendDLBtn` with its padlock; new `<span id="lxHoDL">`). Same nodes, ids and handlers; the controls were already on the Project tab, so no link is left elsewhere.
- LXL script: `c=card(P.project,"Shared project info and hand-offs")` → `c=card(P.project,"Hand-offs"); c.id="lxHoCard";`.
- New `function lxHoLines()` before `/* Auto-republish, debounced, …` (reads `state.geomSource`, `_geomAvail()` / `_geomNewFlag()`, and `bridgeSuite.v1.lldf` / `bridgeSuite.v1.dlLoads` when their producer is "LL & DL …", plus the lock state; read only); called at the end of `paintGeomPull()` and `paintLinkBtns()`.
- CSS after `#inputPanel .lx-grp>b{…}`: `#lxProjXfer .lx-grp`, `.lx-grp>b`, `.lx-hoFrom`, `.lx-hoGrp`.
- **Provisions:** none. **Check case:** main vs branch probe (seeded `projectMeta` and a Bridge Geometry `lldfGeom`; Use shared project info → Pull from Bridge Geometry → Prefill → Import hand-off (JSON) → Prefill → Send DFs → Export DF hand-off → Send DL → Lock DFs → Unlock → Share project info): the dialogs, the exported DF file, the geometry source line and all 16 localStorage keys byte-identical after every step (ISO times and the folder path in `appPaths` normalised), incl. `lldf`, `dlLoads`, `lldfGeom.adopted.lldf`, `lldfGeom.seen`, `locks`, `projectMeta`, `lldf_autosave_v1`.
- **Saved data (§5):** none. **Decisions (pending engineer review):** "Last sent" is read from the channel keys in this browser (no new record). **Other copies:** none (the bootstrap duplicated in index.html / Prestressed Bridge Design.html is unchanged).

## 2026-11-28 — PR: claude/ps-bootstrap-shared (BSB) — the Bridge Suite bootstrap / hand-off blocks moved to shared/bridge-suite-boot.js   [pure refactor: no key, format, behaviour or computed result changed]
- **Where:** the inline blocks "Bridge Suite — shared DESIGN BEAM channel (v1)" (in `<head>`, `window.BridgeBeam={…`), "Bridge Suite unified project registry (v1)" (BridgeProjects, BridgeApps, BridgeLocks, `try{ window.BridgeApps.boot('lldf'); }catch(e){}`), and `/* BridgeXfer v1 — cross-tool hand-off helper…` with BXProject (after the AASHTO tables script).
- **Before:** each block inline, byte-identical to index.html / Prestressed Bridge Design.html (the boot id aside). **After:** `<script src="shared/bridge-suite-boot.js"></script><script>SharedBridgeBoot.beam();</script>` in `<head>`, `<script>SharedBridgeBoot.registry('lldf');</script>`, and `<script>SharedBridgeBoot.xfer(); SharedBridgeBoot.project();</script>` followed by the page's own glue `/* Shared project info: lldf title block <-> HANDOFF.md §4.1 fields. */ …` (unchanged, now in its own `<script>` right after). The design-beam header note names the shared file.
- **Provisions / saved data:** none. **Check case / How verified:** fixlog/shared-bridge-suite-boot.md; `tests/smoke/bridge-suite-compare.mjs --app lldf` (main vs branch: results, every localStorage key, Report text, export), `bridge-suite-save`, `lldf-layout`.
- **Other copies:** index.html (same PR), Prestressed Bridge Design.html (frozen copy, until the switch-over).

## 2026-12-01 — PR: claude/lldf-nomct (LLNM) — disconnected from the MCT Generator; input locks removed; old PS-Beam / ST-Girder links and the section-properties pull removed   [feature removal (engineer's request); no computed result changed]
Engineer (2026-12-01): "I want to completely disconnect it from the other mct app (remove the lock input feature)"; Q1 answer: refuse geometry sent by the MCT; and "Remove link to PS beam, that app is obsolete, same with the stgirder app".
- **Removed (anchor → what):**
  - header `<button class="btn" id="mctBackBtn" …>↩ MCT</button>` and its listener `var back=$('mctBackBtn')…`; `function bridgeNav(app){…}` (postMessage `{embed}` to a framing MCT, or open index.html) and the `#openPSBtn` "PS ↗" button + listener (`bridgeNav('psbeam')`).
  - geometry prefill banner: the `🔓 Lock` button block (`// Locking from the banner does both halves at once` … `bannerEl.appendChild(lk);`); `checkGeom`: the locked auto-apply (`if(!isBG(g)&&window.BridgeLocks&&…isLocked('geometry')){ if(applyGeom(g,token,true)) return; }`); `applyGeom`: the silent (locked) branch with `BridgeLocks.log/toast` and `geomDelta` (now unused, removed).
  - the section block `/* ---- geometry lock reflected onto the section-property fields ----` … `function checkGeom(){`: `GEOM_DRIVEN_IDS`, `_geomLockOn`, `_sectAvail` (read `bridgeSuite.v1.psSection`), `_sectLockOn`, `_isBoxType`, `_applySectFrom` (wrote the psSection COMPOSITE `Ic` into I / box I), `_ensureGeomStrip`, `reflectGeom`, `reflectSection` ("🔒 Lock to PS-Beam" / "Following PS-Beam" strips, read-only `bl-driven` fields). Kept: `_geomAvail` (now also excludes MCT payloads).
  - `/* ---------- channel locks …` → `paintLinkBtns` (4-state lock painting), `autoPublish` (auto-send on every recalculation while `lldf` / `dlLoads` locked; it wrapped `window.run`), `mountLockToggle` (padlocks beside Send DFs / Send DL), and in the load handler `BLK.onChange(...)`, `BridgeLocks.onChange(checkGeom)`, the psSection storage listener and `reflectGeom()` calls (also in `toggleSectional`).
  - `<script>… BridgeLocks.drawer({app:'lldf'}) …</script>` (the floating "Hand-off locks" drawer).
  - calc-page lock checks (no result change: `window.BridgeLocks` is never consulted by the engine): `bridgeWarnings` `const locked=…` (the n vs f′c note was hidden while locked; now `if(nc!=null&&Math.abs(p.n-nc)>0.006)`); `applySection` early `return` while locked; f′c input handler `const locked=…` / `if(!locked&&nc!=null…)` → `if(nc!=null…)`.
- **Added:** `isMCT(g)` (`producer==='MCT Generator'` or starting "MCT") next to `isST`; `validateGeom` returns `[MCT_REFUSED]` for it; `_geomAvail` and `checkGeom` skip it; the Hand-offs card status line says why when the stored `lldfGeom` is the MCT's (`_geomFromMCT`). `prodName(g)` shows producer "PS-Beam" (still sent by apps/ps-bridge) as "Prestressed Bridge Design" in the banner, Pull button, status lines and the geometry-source line (the saved `geomSource.producer` is unchanged). `paintLinkBtns()` now only refreshes the status lines.
- **Migration (§5):** lock state was never in this tool's saved data (it is the suite key `bridgeSuite.v1.locks`, shared with the MCT). A project saved while locked opens with its own saved I / A / e_g / n etc. as plain editable values (before, an on psSection lock overwrote them from the latest psSection payload at every open). `lockNotice()` shows a one-time note when `bridgeSuite.v1.locks` has a geometry / psSection / lldf / dlLoads lock on (marker `lldf_lockRetiredNote_v1`, tool-prefixed). `bridgeSuite.v1.locks`, `syncLog.*`, `lockSnap.*`, `psSection`, `lldfGeom` are not written or deleted.
- **Text:** hand-off card notes / button titles / flashes name Steel Bridge Design, Prestressed Bridge Design and the Moving Load Generator instead of the MCT / PS-Beam ("⇄ Send DL to MCT Loads" → "⇄ Send DL to Design Apps"); the n note drops the lock clause; self-weight notes "design app (PS-Beam)" → "design app"; the ST-Girder refusal text names no app. Payload contents (`lldf`, `dlLoads`, `beamRoster` notes) unchanged.
- **Kept (used by other tools):** `bridgeSuite.v1.lldf` (+ Export), `dlLoads`, `designBeam` / `beamRoster`, `lldfGeom` from Bridge Geometry and Prestressed Bridge Design, `projectMeta`, the shared project list (this tool's Save / Saved projects), `appPaths` / the frame hello (index.html still frames lldf.html; that is an index.html change).
- **Provisions:** none (no formula, factor, unit or code reference changed). I1 of the 2026-12-01 audit (the composite I_c written into K_g by the psSection pull) is gone with the pull.
- **Check case:** defaults and 11 more states (types a, k skewed, N_b = 3, S = 17 ft, continuous pier region, f, b/c, d, slab, sidewalk + median + wearing surface + railings, AASHTO all-equal): every g_M / g_V / fatigue, K_g, skew factor, note text and per-beam DC1 / DC2 / DW / PL identical, origin/main vs branch (Chromium harness, SHA-256 of the results). Defaults: interior g_M = 0.6837... see the PR for the table.
- **How verified:** check-syntax; engine lldf (lldf-hash: 0 differ); tests/smoke/lldf-nomct.mjs (new: migration, no lock UI, no auto-send, psSection not applied, MCT geometry refused, Bridge Geometry applied on a click, sends on a click); lldf-layout; gated suite (affected).
- **Other copies:** none. shared/bridge-suite-boot.js unchanged (index.html still uses BridgeLocks).
- **Open items:** the PS app's "Send section properties to LL & DL" (`psSection`) now has no receiver (an apps/ps-bridge change); index.html still frames lldf.html and offers an lldf lock on its side.

## 2026-12-01 — PR: claude/lldf-kg (LLKG) — K_g basis: calculated from the section (concrete or steel: AISC W shape or plate girder), simplified (Table 4.6.2.2.1-3), or entered as before; e_g includes the haunch (I2)   [CALCULATION CHANGE, CLAUDE.md §4] (built on claude/lldf-nomct)
Engineer (2026-12-01): "the input for the longitudinal stiffness parameters are for prestressed girders only and not steel beam option"; "Fix I1 and I2"; "This app should have option for simplified or calculated Kg".
- **Governing provisions (AASHTO LRFD 10th Ed., 2024):** Art. 4.6.2.2.1, Eq. 4.6.2.2.1-1 K_g = n(I + A e_g²), Eq. 4.6.2.2.1-2 n = E_B/E_D; A and I of the noncomposite beam; e_g between the centers of gravity of the basic beam and the deck. Table 4.6.2.2.1-3 (simplified constants, with the Owner's concurrence; columns (a) 1.02 / 1.03 / 0.97, (e) 1.05 / 1.07 / 0.93, (k) 1.09 / 1.15 / 0.85). Eq. 5.4.2.4-1 E_c = 120,000 K1 w_c² f′c^0.33 (K1 = 1), Table 3.5.1-1 w_c; Art. 6.4.1 E_s = 29,000 ksi.
- **New inputs** (Bridge tab, Section Properties — K_g): `#kgMode` (calc / simple / entered), `#kgMat` (conc / steel), `#kgSteelSrc` (w / plate), `#kgW` (every W shape of shared/aisc-w.js, AISC Shapes Database v16.0; loaded by `<script src="shared/aisc-w.js">`), plate `#pgD #pgTw #pgBt #pgTt #pgBb #pgTb`, haunch `#th`, `#yb`; note `#kgNote`. Functions after `readInputs()`: `wcStd`, `EcOf`, `kgMode`, `kgFlags`, `steelSection`, `kgCalc`, `kgShow`, `kgSync`, `kgFillW`; `readInputs()` adds `...kgFlags()` (`kgSimple`, `kgSimpleType` in the simplified basis); `run()` calls `kgSync(); kgShow();` first.
- **Calculated:** concrete: e_g = (d − y_b) + t_h + t_s/2, n = nFromFc (unchanged function); steel: W shape (A, I_x, d, y_b = d/2) or plate girder (A = Σbh, y_b = ΣAy/A, I = Σ[bh³/12 + A(y − y_b)²]), n = 29,000/E_c,deck rounded to 0.01; A, I, d (steel), e_g and n are written into their fields (read-only).
- **I2 (library pick):** `applySection` anchor `if(s.fam==="steel")`: before `eg=(s.d/2+ts/2)` (steel), `eg=((s.d-s.yb)+ts/2)` (concrete); after `eg=(s.d/2+th+ts/2)` / `((s.d-s.yb)+th+ts/2)` with t_h from `#th`; a concrete pick also fills `#yb`; in the calculated basis a steel pick selects the AISC W shape.
- **I1:** the composite I_c came only from the psSection pull, removed in claude/lldf-nomct; the calculated basis uses the noncomposite section only.
- **Engine (shared/lldf.js, loaded by lldf.html and apps/steel-bridge):** `KG_SIMPLE_BY` and `kgSimpleOf(p)`; with the optional `p.kgSimpleType` the Table 4.6.2.2.1-3 column of that type is used, K_g is not required (`inputErrors`) and the beam-slab skew factors run without it. apps/steel-bridge never sets `kgSimpleType` (type (a) constants, as before): its results are unchanged (its tests in the gated run). The steps' simplified constants follow `simpleType` too.
- **Worked steps (§6):** `kgSteps()` before `memberSteps()` (LL worked steps: W shape / plate A, y_b, I; E_B, E_D, n; e_g; K_g) and the Report's K_g card (ids kg/A, kg/yb, kg/I, kg/EB, kg/ED, kg/n, kg/eg, kg/Kg, kg/kt); the calculated and simplified stiffness terms shown side by side.
- **Saved data (§5):** new optional `inputs.kg = {mode, mat, steelSrc, w, th, yb, plate{D,tw,bt,tt,bb,tb}}`. A project saved before has none: it opens in the 'entered' basis with its own I, A, e_g, n (results unchanged; proved below), t_h = 0. The fresh page opens in the calculated basis.
- **Check case 1 (steel, the engineer's example):** W36×150, t_s 8.5 in, t_h 2 in, 5 girders at 9 ft, L 100 ft, overhangs 3.5 ft, faces 1.5 ft, deck f′c 4 ksi.
  - E_D = 120,000(0.145)²(4.0)^0.33 = 3,986.5 ksi; n = 29,000/3,986.5 = 7.27; e_g = (35.9 − 17.95) + 2 + 4.25 = 24.20 in.
  - K_g = 7.27(9,040 + 44.3 × 24.20²) = 254,333 in⁴; (K_g/12Lt_s³)^0.1 = (254,333/736,950)^0.1 = 0.8991.
  - Interior g_M = 0.075 + (9/9.5)^0.6(9/100)^0.2(0.8991) = 0.6127, g_V 0.8839 (no K_g). Exterior 0.8000 / 0.8000 (lever rule governs, unchanged).
  - **Before** (library W36×150: A 44.2, e_g = d/2 + t_s/2 = 22.18 in, n = 8): K_g 246,196, interior g_M 0.6110. **After:** 0.6127 (+0.3%). At 45° skew: g_M 0.5761 → 0.5775, g_V 1.1295 → 1.1271.
  - Simplified (a): interior g_M 0.6850.
- **Check case 2 (I2, concrete):** AASHTO IV, 5 at 9 ft, L 100, t_s 8, t_h 2, n 1.31: e_g 33.27 → 35.27 in, K_g 1,485,630 → 1,627,314, interior g_M 0.7283 → 0.7343.
- **Fresh page:** before e_g 35.5 (typed), K_g 1,644,138, B2 g_M 0.7411; after (calculated: e_g = 54 − 24.73 + 2 + 4 = 35.27), K_g 1,627,314, g_M 0.7405.
- **How verified:** check-syntax; `node tests/engine/run.mjs lldf` (lldf-hash: 1,592 cases, 0 differ; new LLKG test with the hand numbers above); tests/smoke/lldf-kg.mjs (new, 9 checks); Chromium proof, claude/lldf-nomct vs this branch, 12 states saved without `inputs.kg`: all identical; gated run (affected, incl. the steel app's tests).
- **Decision (pending engineer review):** the default basis of a NEW project is "calculated"; old projects stay "entered". The steel app keeps its own simplified (a) choice ("Kg term: simplified (keep)").
- **Open items:** the Deck stiffness term substitution prints t_s with no decimal (8.5 shows as 9; display only, the value is right).

## 2026-12-01 — PR: claude/lldf-ridot6040 (LLR6) — dead-load method "RIDOT BDM 3.3.1 (60 / 40)"   [CALCULATION CHANGE (new option), CLAUDE.md §4] (built on claude/lldf-kg)
Engineer (2026-12-01): "One thing I know we need to add is a 60/40 distribution of dead loads, I know RIDOT requires this."
- **Governing provision:** RIDOT Bridge Design Manual (April 2026) 3.3.1: unless refined analysis is used, sidewalk, safety walk, barrier / railing superimposed dead loads 60 % to the fascia beams and 40 % evenly to the interior beams; a sidewalk over more than one beam: 60 % evenly to the beams carrying it, 40 % to the remaining interior beams; median barriers and other permanent appurtenances 60 % evenly to the beams carrying them, 40 % to the remaining beams; the wearing surface equally to all beams. 3.4.1.6: pedestrian load to the supporting beams by the lever rule (paraphrased).
- **Where:** `#mdMethod` gains `<option value="ridot">RIDOT BDM 3.3.1 (60 / 40)</option>`; MD module `DISTS` gains `r64:"RIDOT 60 / 40"`; `autoLoads`: `method` 'ridot' → `dcDist="r64"` for curbs, railings, sidewalk slabs and the median, the wearing surface 'equal', the pedestrian load 'two'; `push(…,fp)` carries the footprint `x0`/`x1`; `distribute`: new `r64(P,xL,L)` (anchor `const inR=(x,L)=>x>=L.x0-0.02&&x<=L.x1+0.02;`), a port of apps/steel-bridge/engine/loads.js `r64` (the same rule); `applyDist(P,x,d,L)`; `perLoad` records `car` / `rest`. Before: `const method=(a.method==="aashto")?"aashto":"massdot", dcDist=(method==="massdot")?"pilecap":"equal";` (no RIDOT option).
- **Worked steps (§6):** 4D "RIDOT 60 / 40 — <load>" per load (0.6P/n_carry, 0.4P/n_rest, each beam's share, Σ = P); Report "RIDOT 60 / 40 shares" (scope dl6, one step per load and beam); method notes and the rules step name it.
- **Saved data:** `mdMethod` already saved; the new value 'ridot' only. Old projects: unchanged (MassDOT / AASHTO paths untouched; the page's MassDOT result of the check case equals the steel app's).
- **Owner default:** this tool has no owner selector yet: RIDOT 60 / 40 is a selectable method (the owner selector, a later PR, will make it the RIDOT default).
- **Check case (tests/engine/lldf-ridot.test.mjs, tests/smoke/lldf-ridot.mjs):**
  - Bridge: 6 girders at 8 ft (x = 3 … 43 ft), W = 46 ft; left sidewalk 12 ft × 8 in, 1.2 klf (G1, G2 under it); left railing 0.05 klf; right curb 0.225 klf; right railing 0.50 klf; median 4 ft × 8 in, 0.40 klf (no girder under it: G3, G4 carry it); wearing surface 35 psf × 33 ft.
  - Sidewalk: G1, G2 0.6(1.2)/2 = 0.36; G3–G5 0.4(1.2)/3 = 0.16. Right railing: G6 0.30; G2–G5 0.05. Median: G3, G4 0.12; G1, G2, G5, G6 0.04. G1 total = 0.36 + 0.03 + 0.04 = 0.43 klf.
  - DC2 = 0.4300 / 0.4775 / 0.3575 / 0.3575 / 0.2775 / 0.4750 klf, DW = 0.1925 each, identical to the Steel Bridge app's `dead()` 'ridot' (and so Prestressed Bridge Design's, its verbatim copy).
  - Before (MassDOT pile-cap, the default): 0.7800 / 0.6263 / 0.4727 / 0.4530 / 0.5673 / 0.6817.
- **How verified:** check-syntax; engine lldf-ridot (new) and lldf; smoke lldf-ridot (new, 7 checks); gated run.
- **Other copies:** apps/steel-bridge/engine/loads.js `r64` and apps/ps-bridge/engine/bridge-dl.js (verbatim) — the same rule; a future move to shared/ (CLAUDE.md §3).
- **Open items:** user-added loads keep the rule picked in their row (default pile-cap); the pedestrian width is the whole sidewalk here (the steel app uses the walkable width clear of the curb face).

## 2026-12-01 — PR: claude/lldf-owner (LLOW) — bridge owner (DOT) rules; RIDOT FWS, SIP forms, 3.4.1.1.1 lane cases, 4.4.1 warnings; pedestrian walkable width; steel n from E_s/E_c   [CALCULATION CHANGE, CLAUDE.md §4] (built on claude/lldf-ridot6040)
Engineer (2026-12-01): "Maybe we need to add an owner selector"; picked every recommendation (owner selector, RIDOT items, items 20 and 21).
- **Owner selector** `#owner` (Bridge tab, its own card "Bridge owner (DOT) rules" above "Cross-section type", LXL script `c=card(P.bridge,"Bridge owner (DOT) rules")`): AASHTO (no owner rules) / RIDOT (RIDOT BDM) / MassDOT (MassDOT Bridge Manual Part I) / CTDOT (CTDOT BRSDM): the ids and labels of apps/steel-bridge (SBDOwners.LIST) and Prestressed Bridge Design. `OWNER_DEF`, `ownerNote()`, `onOwner()` (after `readInputs()`): picking an owner sets its defaults (`mdMethod` AASHTO aashto / MassDOT massdot / RIDOT ridot / CTDOT aashto, as apps/ps-bridge OWNER_METHOD; RIDOT `fwsPsf` 35; CTDOT `uwConc` and `uwWS` 0.155); opening a project never applies them. `readInputs()` adds `owner` and `...ridotLaneCase(e)`. Saved: `inputs.owner` (absent = AASHTO; the fresh page = MassDOT, its method as before).
- **RIDOT BDM (April 2026) 3.3.1 FWS:** new `#fwsPsf` (psf, DW, equally; MD footprints kind 'fws' over the roadway between the faces, load "Future wearing surface (q psf)"). Absent = 0.
- **RIDOT 3.3.1 SIP forms:** new `#sipPsf`, `#sipBf`: DC1 += q/1000 × Σ(S − b_f)/2 per beam (`distribute`, anchor `const sipQ=+a.sipPsf||0`), the steel app's formula; utilities: DC1 rows with the "Two adjacent beams" rule (as before). Absent = 0.
- **RIDOT 3.4.1.1.1 lane cases** (with owner RIDOT and a mountable sidewalk ≤ `#swMountH`, default 8 in, as the steel app's #1730 and the engineer's 2026-11-26 answers Q1, Q2): `ridotLaneCase(e)` gives case 1's faces (the barrier / curb, the sidewalk ignored); `computeBridge` works case 1 too and takes each girder's g_M, g_V, fatigue factors as the larger of the two cases (`m.case1` lists which; method "· RIDOT case 1"); `renderRidotCases` shows both cases' faces, roadway, N_L and factors under the summary. The pedestrian load stays in the DL tables (case 2): a conservative envelope. Q3 (pedestrian load as a lane for m in case 2's lever / rigid methods) is not applied: that lowers case 2's factors, so leaving it out is conservative. **RIDOT 3.4.1.6 future removal of sidewalks and barriers:** case 1 is the live load with the sidewalk removed; the dead load is kept with the sidewalk (the larger), so the envelope covers it (note in the PR).
- **RIDOT 3.4.1.1.2:** no ADTT reduction of m (this tool never applied one); no m added to the approximate equations (none added); fatigue = one-lane factor ÷ 1.2 (as before).
- **RIDOT 3.4.1.1.2, the pedestrian load as a loaded lane for m** (engineer, 2026-12-01: apply it as the steel app, #1730 Q3 "Count it as a lane"): in case 2 (with a mountable sidewalk, owner RIDOT), on the girders that take the pedestrian load (PL share > 0), the lever rule and the rigid cross-section take m for N + 1 lanes: `shared/lldf.js` option `p.pedLane` of #1730 (PEDM, now on main), set by `computeBridge` (anchor `let pedJ=null;`). This lowers case 2's factors where those methods govern. Check: the default bridge, a 6 ft × 8 in left sidewalk with the 18 in curb, 75 psf: B1 takes the PL; case 2 rigid, 2 lanes: R = 2/5 + 19.5(12.5 + 0.5)/950.625 = 0.6667; m 1.00 → 0.85: g_M,case2 0.6667 → 0.5667 (lever 1 lane 0.3538 → 0.2949); case 1 0.8923 still governs B1's design factor; fatigue 0.4564 unchanged.
- **RIDOT 4.4.1 warnings** (`bridgeWarnings`, owner RIDOT): skew ≥ 60° refined analysis required; > 40° recommended; any input outside the LLDF ranges → required; a note listing curved / flared girders, kicker beams etc.
- **Item 21, pedestrian width** (`autoLoads`, anchor `const bf=edgeFace(f.side,a)`): P = PL × (sidewalk width − the railing / barrier or curb face at the deck edge), at the middle of that walkable width (the Steel Bridge app's rule). Was PL × the whole sidewalk width at its middle.
- **Item 20, steel n in the entered basis** (`applySection`): a W-shape library pick sets n = 29,000/E_c,deck from the deck f′c (8 only with the deck f′c blank). Was n = 8.
- **Provisions:** RIDOT Bridge Design Manual (April 2026) 3.3.1, 3.4.1.1.1, 3.4.1.1.2, 3.4.1.6, 4.4.1; CTDOT BRSDM Release 1 Vol. 2 3.5.1 (unit weights); AASHTO LRFD 10th Ed. 3.6.1.6, Eq. 4.6.2.2.1-2, Eq. 5.4.2.4-1, Art. 6.4.1.
- **Check cases (tests/smoke/lldf-owner.mjs):**
  - RIDOT FWS on the default bridge: 35 psf × 44 ft / 5 = 0.3080 klf DW per beam (before 0).
  - Mountable 6 ft × 8 in left sidewalk with the 18 in curb: case 1 faces 1.5 / 1.5 ft (w = 44 ft) vs case 2 6.0 / 1.5 ft; B1 g_M = max(0.8923, 0.6667) = 0.8923 (before 0.6667); a 10 in sidewalk: one case.
  - SIP 15 psf, b_f 16 in: B2 DC1 0.9750 → 1.1012 klf (+0.015 × (9.75 − 1.333)).
  - Pedestrian load, 6 ft sidewalk with the 18 in curb, 75 psf: before P = 0.450 klf at 3.0 ft; after P = 75/1000 × 4.5 = 0.3375 klf at 3.75 ft.
  - W36×150 pick (entered basis), deck 4 ksi: n 8 → 7.27.
- **Saved data:** `inputs.owner`, `appurt.fwsPsf / swMountH / sipPsf / sipBf`: optional, absent = AASHTO / 0 / 8 / 0 / 0; a project saved before gives the same results except items 20 (only at a new W pick) and 21 (a project with a sidewalk and a pedestrian load: its PL changes as above).
- **How verified:** check-syntax; engine lldf; smokes lldf-owner (new, 11 checks), lldf-ridot, lldf-kg, lldf-nomct, lldf-layout; gated run.

## 2026-12-01 — PR: claude/lldf-massdot (LLMD) — MassDOT 3.5.3: superimposed DL by beam class (I4), haunch in DC1 (I5), exterior sidewalk beam Cases I and II with m for the pedestrian load (I6)   [CALCULATION CHANGE, CLAUDE.md §4] (built on claude/lldf-owner)
Engineer (2026-12-01): picked I4, I5, I6.
- **Governing provisions (MassDOT LRFD Bridge Manual Part I, Hundredth Anniversary Ed.; paraphrased):** 3.5.3.3 DC1 = the deck by tributary area, the haunch, SIP / utilities, soffit concrete at the exterior beams; 3.5.3.4 superimposed DL: the 1st interior roadway beam, the exterior safety-curb beam and the sidewalk beams by the pile-cap analogy, the other interior beams equally, the wearing surface equally; 3.5.3.5 pedestrian load: equally to the interior beams and the exterior safety-curb beams, by the pile cap to the sidewalk beams and the 1st interior roadway beam; 3.5.3.6 pile cap A = 1, no uplift relief; 3.5.3.7 the pedestrian load counts as one loaded lane for m with the lever rule / pile cap (PL + 1 lane 1.00, PL + 2 lanes 0.85, PL + 3 lanes 0.65, more 0.65); 3.5.3.11 exterior sidewalk beam: Case I the HL-93 load by the lever rule or pile cap only, with m, lanes from 2 ft off the sidewalk curb face; Case II one truck 2 ft from the barrier face as if no sidewalk, no IM, no pedestrian load, pile cap, m = 1.20, Strength II.
- **I4 (MD module `distribute`):** new rule `md353` ("MassDOT 3.5.3 (by beam class)", `DISTS`), the default of the MassDOT method's auto rows (`autoLoads`: `dcDist=(method==="massdot")?"md353":…`; was `"pilecap"`): per beam class `K.cls` (Fig. 3.5.3-1, overrides included): `interior` → P/N_b; `ext-curb` under PL → P/N_b; every other class → the pile-cap share. A row set to "MassDOT pile-cap" by hand keeps the plain pile cap.
- **I5:** DC1 += w_h = t_h/12 × b_f/12 × γ_c per beam (t_h the K_g haunch input, b_f the girder top width of the SIP row; anchor `const thIn=`). 0 when either is 0 (every project saved before). The overhang soffit concrete is not added (note).
- **I6 (`computeBridge`, owner MassDOT, a beam classed "Exterior Sidewalk Beam"):** Case I: g = max over the lever-rule configurations and the rigid / pile-cap trials of m(N + 1 if a pedestrian load is on that sidewalk) × R, times the skew factors, REPLACES that beam's g_M and g_V (method "MassDOT 3.5.3.11 Case I (…)"); Case II: g_II = 1.20(1/N_b + x_i e / Σx²) for each sidewalk beam, e = the truck resultant (barrier face + 5 ft) from the centroid; shown, not folded in (Strength II). `renderMdSw` shows every trial.
- **Check cases (tests/smoke/lldf-massdot.mjs):**
  - I4: 7 girders at 9 ft, overhangs 3.5 ft, 0.5 klf railings 0.75 ft from each edge: B3 DC2 0.2019 → 2 × 0.5/7 = 0.1429 klf (before: 0.5/7 + 0.5 × 29.75 × 9/2268 + 0.5/7 = 0.0714 + 0.0590 + 0.0714); B1 0.3199, B2 0.2609 unchanged (pile cap). (The audit's 0.261 for "B3" was B2's value.)
  - I5: t_h 2 in, b_f 16 in, 0.150 kcf: +0.03333 klf DC1 on every beam (before 0).
  - I6: default bridge (5 at 9.75 ft, overhangs 4 ft), 6 ft × 8 in left sidewalk with the 18 in curb, 75 psf: B1 g_M = the largest of m(N + 1) R over the lever and pile-cap trials (smoke: equal to an independent SharedLLDF computation); Case II g_II = 1.2(1/5 + x_1 e/Σx²).
- **Saved data:** none new (b_f is the SIP row's input); old MassDOT projects: their auto rows change rule (I4) — a §4 change; rows the user set by hand keep their rule.
- **Not the steel / PS apps:** their MassDOT method still uses the pile cap for every beam (conservative); a change there is their own PR.
- **LLMD, smoke pins of earlier PRs updated (the I4 / I5 changes they see):** tests/smoke/lldf-ridot.mjs, MassDOT method on its 6-girder bridge: G4 (an interior beam beyond the 1st interior) 0.4530 → 0.3958 klf = (1.2 + 0.05 + 0.225 + 0.5 + 0.4)/6 = 2.375/6 (P/N_b, 3.5.3.4(2)); the other girders unchanged (0.7800 / 0.6263 / 0.4727 / 0.5673 / 0.6817). tests/smoke/lldf-owner.mjs check 5: the girder top width b_f also adds the haunch: B2 DC1 0.9750 → 1.1346 = + 0.12625 (SIP) + 2/12 × 16/12 × 0.150 = 0.03333 (haunch, fresh-page t_h 2 in).

## 2026-12-01 — PR: claude/lldf-ctdot (LLCT) — CTDOT: E_c with w_c 0.145 kcf, butted boxes with different I take DL and PL by I_k/ΣI, uniform-spacing warning   [CALCULATION CHANGE, CLAUDE.md §4] (built on claude/lldf-massdot)
Engineer (2026-12-01): picked items 11–14.
- **Governing provisions (CTDOT Bridge and Roadway Structures Design Manual, Release 1, Vol. 2; paraphrased):** 5.4.2.4 for reinforced or prestressed normal-weight concrete the unit weight in the modulus is 0.145 kcf; 4.6.2.2.1aCT prestressed box members with different I in one superstructure: the dead loads applied after interconnection (deck, sidewalks, railings, parapets, overlays) and the pedestrian load go to each member in proportion to its I (Eq. 4.6.2.2.1aCT-1); 4.6.2.2.1 members parallel, alike and uniformly spaced, otherwise the LLDF equations are not used; 3.5.1 concrete +0.005 kcf, bituminous 0.155 kcf (owner defaults, set in LLOW).
- **E_c (item 13):** `nFromFc(fcB,fcD,ct)` and `wcStd` use 0.145 kcf for owner CTDOT (`ownerIs("CTDOT")`; the bridgeWarnings n note passes `p.owner`). Before: 0.140 + 0.001 f′c above 5 ksi. Check: girder 8 / deck 4 ksi: n = (0.148/0.145)²(8/4)^0.33 = 1.31 → (8/4)^0.33 = 1.26.
- **4.6.2.2.1aCT (item 11):** new `#ctBoxI` (Box-beam properties, "Each beam's I", comma separated; saved as optional `inputs.ctBoxI`); MD `ctWeights(p,N)` = I_k/ΣI when owner CTDOT, type f / g and one valid I per beam; then the deck slab total and every superimposed / pedestrian load are distributed by those weights (rule shown "CTDOT I_k/ΣI"), with a 4D step. Blank / other owners: as before. Check: 6 boxes, I = 170,000 × 5 and 340,000: the stiff box takes 340,000/1,190,000 = 0.2857 of each load.
- **4.6.2.2.1 warning (item 12):** owner CTDOT: non-uniform spacing → warning (LLDF equations not to be used); always an info note that the members are assumed parallel and alike.
- **Saved data:** `inputs.ctBoxI` optional; absent = as before.
- **How verified:** check-syntax; tests/smoke/lldf-ctdot.mjs (new); the other lldf smokes; gated run.

## 2026-12-01 — PR: claude/lldf-warn-display (LLWD) — skew shear range warnings (I7); t_s printed as entered; AISC v16 values of the library W shapes; no dead K_g link   [warnings and display; item 17 changes a library pick's A / d] (built on claude/lldf-ctdot)
- **I7 (`bridgeWarnings`):** (b/c) with a skew: S outside 6.0–11.5 ft of the Table 4.6.2.2.3c-1 shear correction → warning (extrapolated); (f/g) with a skew: d outside 17–60 in → warning. AASHTO LRFD 10th Ed. Table 4.6.2.2.3c-1 (ranges of applicability). No value changes. tests/engine/lldf-hash.mjs leaves those two notes out on both sides.
- **Display (`memberSteps`):** the stiffness-term substitution and the t_s variable print t_s as entered (`fT`; 8.5 was printed 9 by `f0`); the hash harness compares t_s there as the case's value.
- **Item 17 (`SECTIONS`):** W36x150 d 35.85 → 35.9, A 44.2 → 44.3; W36x194 d 36.49 → 36.5; W40x199 d 38.67 → 38.7; W44x230 d 42.91 → 42.9 (AISC Shapes Database v16.0, shared/aisc-w.js). Only a NEW library pick changes (saved projects keep their values). Check: W36x150, 8.5 in deck, t_h 0, n 8, 5 at 9 ft, L 100: e_g 22.175 → 22.20 in, K_g 246,196 → 246,982, interior g_M 0.6110 → 0.6111.
- **Item 19 (Report):** with the simplified basis and no section, the K_g link points at the simplified step and the applicability table has no K_g row.
- **How verified:** check-syntax; engine lldf (hash 0 differ with the two notes left out); tests/smoke/lldf-warn.mjs (new); gated run.

## 2026-12-03 — PR: ccr-ea52cd71-enu2a3 (LLTW, LLSOF, LLC2) — "two adjacent beams" relief ignored; overhang soffit concrete in DC1; MassDOT Case II in the report   [CALCULATION CHANGE, CLAUDE.md §4]
Engineer (2026-12-03): pending/lldf.md items. LLTW: the decision GD14 (steel chat, applies to both tools); LLSOF: "A, thickened overhang tapering to the beam", the taper ends at "B, edge of the top flange"; LLC2: Case II stays shown only, put it in the printed report.

**LLTW — "two adjacent beams", a load outside the exterior beam: the relief on the first interior beam ignored**
- **Governing provision:** lever rule (simple span about the first interior beam), the dead-load distribution rule "two adjacent beams" (MassDOT Bridge Manual Part I 3.5.3; RIDOT BDM 3.4.1.6 for the pedestrian load); engineer's decision 2026-12-03 (Steel Bridge fixlog GD14): the negative share is set to 0 (conservative).
- **Where:** MD module `distribute`, `const two=(P,xL)=>{`.
  - Before: `if(xL<=ub[0]){ const S1=ub[1]-ub[0], a=ub[0]-xL; if(S1>0){ r[0]=P*(1+a/S1); r[1]=-P*a/S1; } else r[0]=P; }` and `else if(xL>=ub[N-1]){ … if(S1>0){ r[N-1]=P*(1+a/S1); r[N-2]=-P*a/S1; } else r[N-1]=P; }`
  - After: `if(S1>0&&a>0){ r[0]=P*(1+a/S1); r[1]=0; r.relief={j:1,v:-P*a/S1,a,S:S1,ext:0}; } else r[0]=P;` and `if(S1>0&&a>0){ r[N-1]=P*(1+a/S1); r[N-2]=0; r.relief={j:N-2,v:-P*a/S1,a,S:S1,ext:N-1}; } else r[N-1]=P;` (the same as apps/steel-bridge/engine/loads.js `two`). `perLoad` keeps `relief` for the steps.
- **Who uses it:** a row with the rule "Two adjacent beams" (any method), and the RIDOT method's automatic pedestrian rows. A load between two beams or over a beam: unchanged.
- **In the tool (§6):** 3.6 note "Two adjacent beams" and the 4D rules note say the relief is ignored; new 4D step per such load ("Two adjacent beams, a load outside B…": R_ext = P(1 + a/S), R_next = max(0, −Pa/S) = 0); Report, section "Dead and pedestrian load distribution", sub-section "Two adjacent beams: loads outside an exterior beam" (steps dltw/…) and the rules note.
- **Check case (tests/smoke/lldf-soffit-two.mjs):** 5 beams at 8 ft, overhangs 3 ft (beams at 3, 11, 19, 27, 35 ft), added DC2 0.50 klf at x = 1.0 ft, "two adjacent beams": a = 2.0 ft, S = 8 ft. B1 0.50(1 + 2/8) = 0.625 klf (before and after); B2 **before −0.50 × 2/8 = −0.125 klf, after 0**; Σ 0.500 → 0.625 klf. Mirror at x = 37 ft: B5 0.625, B4 −0.125 → 0. A load at 7.0 ft: 0.25 / 0.25 (unchanged).

**LLSOF — overhang soffit concrete (DC1, exterior beam)**
- **Governing provision:** MassDOT LRFD Bridge Manual Part I (Hundredth Anniversary Ed.) 3.5.3.3: DC1 includes the soffit concrete at the exterior beams (paraphrased).
- **Inputs (Bridge tab, appurtenance card, after the stay-in-place row):** `#sofFL`, `#sofBL` (left: overall overhang depth at the fascia / at the edge of the top flange, in), `#sofFR`, `#sofBR` (right); default 0 = none. `readAppurt` adds `sofFL, sofBL, sofFR, sofBR`; `IDS` (wiring) and `applyState` restore them (absent = 0).
- **Where:** MD module `distribute`, before `const dc1=deckDC1.map(`. Before: `const dc1=deckDC1.map((v,i)=>v+sip[i]+haunch[i]);` After: per side with both depths > 0: `L=max(ov − b_f/2, 0)` (ov = deck edge to the exterior beam's centreline, b_f = the girder top width of the stay-in-place row), `d=max((t_f + t_b)/2 − t_s, 0)` in, `w=γ_c L d/12` klf added to `sof[j]` of that side's exterior beam; `const dc1=deckDC1.map((v,i)=>v+sip[i]+haunch[i]+sof[i]);`; returned `sof`, `sofSide`.
- **Decisions stated in the tool:** the taper ends at the edge of the exterior beam's top flange (engineer); only the concrete below the slab is added (the slab over the overhang is in the tributary deck DC1); a mean depth below t_s adds nothing; any owner (an input); b_f 0 = the taper runs to the beam centreline.
- **In the tool (§6):** 3.6 notes ("Deck slab", new "Overhang soffit"; the stale "Not auto-included: diaphragms/haunch/soffit" now "diaphragms"); 4D "DC1 — left/right overhang soffit concrete (exterior beam B…)" (L_taper, d, w worked); 4D deck-slab note; Report: steps sof.B…(.L, .d, .w) in "Deck slab (DC1) on the tributary widths" and a note.
- **Check case:** overhang 3.5 ft, t_s 8 in, b_f 0, t_fascia 8 in, t_flange 12 in, γ_c 0.150 kcf: L = 3.5 ft, d = (8 + 12)/2 − 8 = 2 in, w = 0.150 × 3.5 × 2/12 = **0.0875 klf** on B1 (before 0); other beams unchanged. With b_f 16 in: L = 3.5 − 16/24 = 2.8333 ft, w = 0.0708 klf.
- **Saved data (§5):** new optional keys in `inputs.appurt` (absent = 0); no key or format changed. A project saved before gives the same results (soffit 0). The roster's `dc1` to the design apps includes the soffit when entered.

**LLC2 — MassDOT 3.5.3.11 Case II in the printed report (display; no result changes)**
- **Where:** Report, section "Summary of distribution factors", new sub-section "MassDOT 3.5.3.11 Case II, sidewalk beams (Strength II)" (steps md2/…: e = x_truck − x̄, R = 1/N_b + x_i e/Σx², g_II = 1.20 R) with the note: Strength II, one truck, no lane load, no IM, no pedestrian load, pile cap, m = 1.20; shown only, not in g_M / g_V and not sent to the design apps; check the sidewalk beams for Strength II separately. The sheet's Case II note (`renderMdSw`) says the same.

- **How verified:** check-syntax; tests/smoke/lldf-soffit-two.mjs (new, 12 checks; on origin/main the LLTW checks fail with B2 −0.125, as expected); the other lldf smokes; engine tests of the affected files.
- **Other copies:** apps/steel-bridge/engine/loads.js `two` (already GD14) and apps/ps-bridge/engine/bridge-dl.js (verbatim copy of the steel app's dead loads). **Open items:** sending g_II to the Steel and PS apps (pending/lldf.md).

## 2026-12-03 — PR #1842: claude/lldf-defl-df (LLDEF) — live-load deflection distribution factor g_Δ (2.5.2.6.2), shown on the sheet and worked in the report   [new displayed factor; no existing result changes]
Engineer (2026-12-03): add a live load distribution factor for deflection, lanes over beams; impact (IM) is not part of the distribution factor.

**LLDEF — g_Δ = m N_L / N_b**
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 2.5.2.6.2, straight girder systems: for the maximum absolute deflection all design lanes are loaded and all supporting components deflect equally; the multiple presence factor of Art. 3.6.1.1.2 applies (Table 3.6.1.1.2-1); the live load is that of Art. 3.6.1.3.2 with IM (C2.5.2.6.2: for straight multibeam bridges the deflection distribution factor is the number of lanes divided by the number of beams). N_L per Art. 3.6.1.1.1. The same rule as the Steel Bridge app's `gDef` (apps/steel-bridge/engine/lldf.js: `geo.NL * MPF(geo.NL) / q.Nb`). No owner rule for this factor was found (MassDOT 3.5.6.1 and RIDOT BDM 2.4.2.6 set the deflection limits only), so AASHTO is used for every owner.
- **Where (lldf.html, presentation layer):** new `deflDF(p,R)` and `renderDefl(p,R)` just before `function run(){`; in `run()`, `R.defl=deflDF(p,R);` before `window.lldfLast={p,R};` and `renderDefl(p,R);` after `renderMdSw(p,R);`; in `model()` (Report), section "Summary of distribution factors": a kv row "Live-load deflection, every girder: g_Δ (Art. 2.5.2.6.2)" (link dfl/gD) and the sub-section "Live-load deflection distribution factor (Art. 2.5.2.6.2)" (steps dfl/NL, dfl/m, dfl/gD) with its note.
  - Code: `const g1=R.ridot&&R.ridot.geo1, NL=Math.max(R.geo.NL,g1?g1.NL:0), m=multiplePresence(NL); return {NL,m,Nb:p.Nb,g:m*NL/p.Nb,ridot:!!(g1&&g1.NL>R.geo.NL)};` (null for a slab bridge).
- **Decisions stated in the tool (§6):** IM is not part of g_Δ (engineer): it goes on the 3.6.1.3.2 deflection load (truck alone, or 25% truck with the lane load), on the truck; no pedestrian load and no skew factor in g_Δ; with the RIDOT two-case basis the larger N_L (case 1, the lanes over the whole roadway: all design lanes); not for a slab bridge (per 1-ft strip); display only.
- **Check case (tests/smoke/lldf-defl.mjs; also run in Node against shared/lldf.js `geometry`):** 5 beams at 8 ft, overhangs 3 ft, no railings: w = 38 ft, N_L = INT(38/12) = 3, m = 0.85, **g_Δ = 0.85 × 3 / 5 = 0.510**. 3 beams at 8 ft: w = 22 ft, two half-width lanes, m = 1.00, g_Δ = 2/3 = 0.667. 4 beams at 6 ft: w = 24 ft, N_L = 2, g_Δ = 0.500. 6 beams at 9 ft: w = 51 ft, N_L = 4, m = 0.65, g_Δ = 0.65 × 4 / 6 = 0.433. Before: not computed.
- **Unchanged:** g_M, g_V, the fatigue factors and every dead-load result (no engine code touched; tests/engine lldf.test.mjs and lldf-ridot.test.mjs pass, the hash harness included).
- **Saved data (§5):** none. No input, no storage key, and the `bridgeSuite.v1.lldf` hand-off payload is unchanged (the design apps can form g_Δ from its `designLanes` and `Nb`).
- **How verified:** check-syntax; the engine tests above; `deflDF` run in Node on the check cases; the browser smoke tests/smoke/lldf-defl.mjs (new) runs in CI (no headless browser could be downloaded in the authoring session).
- **Other copies:** apps/steel-bridge/engine/lldf.js computes the same g_Δ itself. **Open items:** the PS Bridge app's live-load deflection uses the moment factor DF_M (pending/ps-bridge.md note).

## 2026-12-04 — PR: lldf-interactive-xsec (LLDF-SAVG) — non-uniform girder spacing: the approximate equations use the average spacing S_avg; a flag only when a bay differs from S_avg by more than an editable limit (default 25 %)   [CALCULATION CHANGE: non-uniform spacing only]
Engineer (2026-12-03): "Can't we just use average spacing in that case? I mean, I don't think AASHTO requires a uniform spacing." Flag only large variations: "I think it's going to be 25%." The CTDOT uniform-spacing warning stays.

**LLDF-SAVG — S = S_avg = ΣS_i / (N_b − 1) in every S-based equation**
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 4.6.2.2.1 and its commentary C4.6.2.2.1 (where the spacing is not uniform the approximate methods may be used with a representative spacing; the parallel-beam, roughly-constant-stiffness limits of 4.6.2.2.1 still apply); Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1 (types a, e, k, i, j; b, c; d). The lever rule (4.6.2.2.2d / 3.6.1.3.1), the rigid cross-section (Eq. C4.6.2.2.2d-1), d_e and the exterior web width W_e of type (d) keep the actual beam positions. CTDOT BRSDM Vol. 2 4.6.2.2.1 (spacing should be uniform; otherwise a refined analysis) is unchanged and still warns.
- **Where:**
  - shared/lldf.js `memberSpacing(p,j)`: new first line `if(p.spacingBasis==="avg") return avgSpacing(p);` and new `function avgSpacing(p)` (exported); the S labels of `STEPS.member`, the (b, c) and (d) blocks say "average of all bays, S_avg" when the flag is set (fixlog/shared-lldf.md).
  - lldf.html `readInputs()`: adds `spacingBasis:"avg",spacingFlagPct:spVarLim()` (before: neither; every member used its own spacing).
  - lldf.html new `spacingVariation(p)` (before `bridgeWarnings`) and, at the top of `bridgeWarnings`, the warning "Beam spacing varies by up to X% from the average S_avg = … ft (bay k at … ft), more than the 25% limit. The approximate equations use S_avg (C4.6.2.2.1); with spacing this uneven, confirm the factors by the lever rule or a refined analysis." The beam-slab info note names S_avg.
  - lldf.html `memberSteps`: a worked step "Average girder (beam, web) spacing, S" = S_avg = ΣS_i / (N_b − 1) with the bays (C4.6.2.2.1), in place of the per-member spacing steps; the type (d) exterior W_e step shows the adjacent cell.
  - lldf.html input `#spVarLim` (default 25 %) and the note `#spAvgNote` under the beam layout (S_avg and the largest bay difference); `renderSpAvgNote` in `run()`.
  - Before (each member, shared/lldf.js): `if(j===0) return p.spacings[0]; if(j===p.Nb-1) return p.spacings[p.spacings.length-1]; return (p.spacings[j-1]+p.spacings[j])/2;` — after (lldf.html only): the same S_avg for every member.
- **Check case (tests/engine/lldf-savg.test.mjs; tests/smoke/lldf-savg.mjs):** type (k), N_b = 5, bays 8 / 10 / 12 / 8 ft, S_avg = 38 / 4 = **9.50 ft**, L = 120 ft, t_s = 8 in.
  - Entered K_g = 1(260,730 + 789 × 35.5²) = 1,255,067 in⁴: interior g_M (2+ lanes) = 0.075 + (9.5/9.5)^0.6 (9.5/120)^0.2 (1,255,067/(12 × 120 × 8³))^0.1 = 0.075 + 0.60215 × 1.05463 = **0.7101** for B2, B3, B4 (before 0.6832 / 0.7891 / 0.7367 at S = 9 / 11 / 10 ft); g_V = 0.2 + 9.5/12 − (9.5/35)² = **0.9180** (before 0.8839 / 1.0179 / 0.9517). Exteriors: B1 0.8250 (lever rule, one lane) and B5 0.8259 (rigid section) unchanged; B1's e × g_int baseline 0.7101 (before 0.6832 at S = 8). Fatigue g_M: 0.4017 for B2–B4.
  - On the page with the calculated K_g (1,627,314 in⁴, the type (k) defaults): B2 / B3 / B4 g_M 0.6992 / 0.8079 / 0.7541 → **0.7268**, g_V 0.8839 / 1.0179 / 0.9517 → **0.9180**; B1 0.8250, B5 0.8259 unchanged. The bay of 12 ft is 26.3 % above S_avg: flagged at the 25 % limit.
  - The widest bay's girder (B3) drops about 10 % here: that is what an average does, and why the flag is there. Type (d), same bays, depth 60 in, overhangs 3 ft: interior webs 0.7048 g_M / 0.9224 g_V; exterior W_e = min(3 + 8/2, 8) = 7 ft unchanged.
- **Old projects:** a project with uniform spacing gives the same results (S_avg = S; tested for every girder type, 3–6 beams, S 4–20 ft, with skew). A project with non-uniform spacing now gives the S_avg results above on the sheet, the Report and the DF hand-off (the members' S field now carries S_avg). Saved data (§5): one new optional input `spacingFlagPct`; absent (every older save) = 25 %.
- **Tests:** tests/engine/lldf-hash.mjs (the frozen-output harness) now ignores the new warning text (`/^Beam spacing varies by up to /`), which 27 of its grid cases show; every factor it hashes is unchanged. New: tests/engine/lldf-savg.test.mjs, tests/smoke/lldf-savg.mjs.
- **Other copies:** apps/steel-bridge (its own engine/lldf.js adapter) does not set the flag and keeps each member's spacing (note in pending/steel-bridge.md); PS Bridge has its own LLDF (note in pending/ps-bridge.md).

## 2026-12-04 — PR: lldf-interactive-xsec (LLXI) — interactive cross-section: trucks on the deck, a details window for each beam, factor bars, drag to edit the layout   [display and input only; no result changes]
Engineer (2026-12-03): "let's do all three … clicking on a beam and pulling up … another window with additional information", "drag beams or … railings … to a new position".
- **Where (lldf.html):** the LLXI block before "FIGURES" (`XS`, `xsReactions`, `xsTrucksSVG`, `xsBarsSVG`, `xsLayersSVG`, `xsMove`, `xsCommit`, `xsInit`, `xsRenderPop`); `drawCrossSection` draws the bars and the interactive layers (class `xs-ui`, left out of the Report's copy of the figure); the controls row `#xsCtl` and `#xsTruckOut` above and under Figure 1; the window `#xsPop`; `xsInit()` in `initApp()`; `window.MD` exports `footprints` and `heights`.
- **What it does:**
  - Trucks (1 to N_L, the 6-ft axle, wheels 2 ft from the barrier face, 4 ft between trucks, AASHTO 3.6.1.3.1) dragged across the deck: each beam's lever-rule reaction R and g = m R (Table 3.6.1.1.2-1), and the rigid-section R = N/N_b + x Σe / Σx² (Eq. C4.6.2.2.2d-1), live. They start at the selected beam's governing lever-rule position ("Worst position" puts them back). A what-if only: not in g_M / g_V.
  - A click on a beam selects it and opens its window: g_M, g_V, fatigue, g_Δ, the S used, the tributary width and its DC1 / DC2 / DW / PL shares (from the Dead load tab's distribution), and the trucks' R and g for that beam.
  - Bars under each girder: g_M, g_V and g_Δ, to one scale.
  - Drag beams, railings, curbs, sidewalks and added line loads: snapped to 0.25 ft, written back into the inputs (overhang and bays, railing load point, curb width, sidewalk width, load x), then everything recalculates. The inputs stay the record; nothing new is saved.
- **Check case (tests/smoke/lldf-xsec.mjs):** 5 beams at 8 ft, overhangs 3 ft: one truck at B2's lever-rule position, g = 0.7500 = leverConfig; two trucks 0.8750 = leverConfig; B3 dragged +0.6 ft → bays 8 / 8.5 / 7.5 / 8; B1 −0.3 ft → overhang 2.75, bay 8.25; left railing +0.6 ft → load point +0.50 ft; left curb +0.3 ft → width +3 in; a line load +1.1 ft → x + 1.0 ft.
- **Note:** the trucks can stand 4 ft apart (as the lever rule places them), while the app's rigid-section design value steps the lanes 12 ft apart (3.6.1.1.1). So the what-if rigid g of packed trucks can exceed the design rigid g (e.g. an exterior beam 0.892 against 0.851). Question for the engineer in pending/lldf.md.

## 2026-12-04 — Decision (LLXI-Q): the rigid-section design value keeps 12-ft design lanes   [decision only; no code or result change]
Engineer (2026-12-04): "Keep 12-ft lanes".
- **Question (pending/lldf.md, from LLXI):** the what-if trucks on the interactive cross-section can stand 4 ft apart, as the lever rule places them, while the rigid-section design value (shared/lldf.js `rigidMethod`) steps the lanes 12 ft apart; with packed trucks the what-if rigid g of an exterior beam can exceed the design value (e.g. 0.892 against 0.851).
- **Basis:** AASHTO LRFD 10th Ed. 3.6.1.1.1 (design lane width) and 3.6.1.3.1 (the wheel at least 2.0 ft from the edge of the design lane). With the lanes starting at the barrier or curb face, truck i's resultant can be no nearer the face than 5 + (i − 1)·w_lane ft, so `rigidMethod` already uses the most outward legal layout for Eq. C4.6.2.2.2d-1. Two trucks 4 ft apart must both be 2 ft from a shared lane line, which puts the face-side truck 4 ft off the face, so the packed what-if at the face (e.g. exterior 0.892 against 0.851) is tighter than the lanes allow.
- **Unchanged:** shared/lldf.js `rigidMethod`; apps/steel-bridge (SharedLLDF.rigidMethod); the lever rule and the what-if trucks still pack the train from 2 ft off the face (conservative).
- **Open items:** none.

## 2026-12-05 — PR: lldf-per-girder-spacing (LLDF-PG) — non-uniform girder spacing: back to each girder's own spacing in the S-based equations; the 25 % bay flag stays   [CALCULATION CHANGE: non-uniform spacing only; reverts the equation part of LLDF-SAVG]
Engineer (2026-12-05, note from the steel-bridge chat, pending/lldf.md): "revert LLDF-SAVG; spacing is per girder … Keep the 'bay differs from S_avg by more than 25 %' warning." Confirmed in this chat: "Yes per girder, average of the adjacent bay spacing".

**LLDF-PG — S per girder in every S-based equation (the SharedLLDF default, as the Steel Bridge app)**
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 4.6.2.2.1 (S = spacing of beams or webs) with Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1 (types a, e, k, i, j; b, c; d) and 4.6.2.2.2d (the exterior e-factor rides on the interior equation at the exterior bay). Lever rule, rigid section, d_e and W_e keep the actual beam positions, as before.
- **Where (lldf.html):** `readInputs()`: before `spacingBasis:"avg",spacingFlagPct:spVarLim(),`; after `spacingFlagPct:spVarLim(),` (no spacingBasis, so shared/lldf.js `memberSpacing(p,j)` returns `j===0 ? spacings[0] : j===Nb-1 ? spacings[last] : (spacings[j-1]+spacings[j])/2`). The S_avg branches in `memberSteps`, `bridgeWarnings` (info note) and the beam pop-up are kept but no longer reached; the worked steps show "Governing spacing, S" (interior) / "Adjacent bay spacing, S" (exterior) again.
- **Notes (CLAUDE.md §6):** `bridgeWarnings` spacing warning: "The approximate equations use S_avg (C4.6.2.2.1)" → "The approximate equations use each girder's own spacing (an interior girder the average of its two adjacent bays, an exterior girder its one adjacent bay; 4.6.2.2.1)", and its "Used:" line (also Report 7.1); `renderSpAvgNote` (#spAvgNote under the beam layout): "Equations use S_avg = … for every girder" → "Equations use each girder's own spacing (interior: average of its two adjacent bays; exterior: its adjacent bay). Average S_avg = … ft; largest bay difference …"; the #spVarLim tooltip and comment; the general "Beam positions" note; the beam pop-up's "Spacing in the equations S" now says "average of the two adjacent bays" / "the adjacent bay".
- **Unchanged:** the 25 % flag (`spacingVariation`, input #spVarLim, saved optional `spacingFlagPct`, absent = 25), the CTDOT uniform-spacing warning, the interactive cross-section (LLXI), shared/lldf.js (its `spacingBasis:"avg"` option and `avgSpacing` stay, now unused by any tool; tests/engine/lldf-savg.test.mjs still tests them).
- **Check case (tests/engine/lldf-savg.test.mjs "LLDF-PG check case"; tests/smoke/lldf-savg.mjs):** type (k), N_b = 5, bays 8 / 10 / 12 / 8 ft (S_avg = 9.50 ft), L = 120 ft, t_s = 8 in, K_g = 1(260,730 + 789 × 35.5²) = 1,255,067 in⁴, (K_g / 12 L t_s³)^0.1 = 1.702294^0.1 = 1.054638.
  - S per girder: B1 8, B2 9, B3 11, B4 10, B5 8 ft (before: 9.5 ft for all).
  - Interior g_M (2+ lanes) = 0.075 + (S/9.5)^0.6 (S/120)^0.2 × 1.054638: B2 0.075 + 0.968080 × 0.595679 × 1.054638 = **0.6832**; B3 0.075 + 1.091947 × 0.620072 × 1.054638 = **0.7891**; B4 0.075 + 1.031254 × 0.608364 × 1.054638 = **0.7367** (before 0.7101 each).
  - Interior g_V = 0.2 + S/12 − (S/35)²: **0.8839 / 1.0179 / 0.9517** (before 0.9180 each). Fatigue g_M 0.3886 / 0.4397 / 0.4145 (before 0.4017).
  - Exteriors: B1 0.8250 (lever rule, one lane) and B5 0.8259 (rigid section) govern, unchanged; B1's e × g_int baseline 0.075 + 0.902028 × 0.581811 × 1.054638 = 0.6285 at S = 8 (before 0.7101).
  - Bay 3 (12 ft) is 26.3 % above S_avg: still flagged at the 25 % limit.
- **Old projects:** uniform spacing: identical results (S_avg = S). Non-uniform spacing: the sheet, Report and DF hand-off to the Steel / PS apps go back to the per-girder factors they had before LLDF-SAVG (2026-12-03). No saved-data change (§5).
- **Tests:** tests/engine/lldf-savg.test.mjs (the page sets no spacingBasis; per-girder check case); tests/smoke/lldf-savg.mjs (S per girder, g_V by hand, warning and note text, per-girder worked step). tests/engine/lldf-hash.mjs unchanged (its cases set no spacingBasis).

## 2026-12-08 — LLPDF: "Save PDF" on the Report tab (bookmarked PDF of the calculation report, shared/report-pdf.js)   [display only; no computed result changes]
- **Why:** pending/lldf.md note 2026-12-08 (steel-bridge chat, drawing / report upgrades for every app): a bookmarked PDF of the calculation report, as Steel Bridge and PS Bridge write it (PDFX). Of the other upgrades in that note, none applies here: this tool has no DXF export, no drawing sheets or title block on a drawing, and its figures are on-screen SVG (LDRA, DIM16, LDRO, SFIL, SBTB, SBSEL are shared/dxf.js / drawing-set features).
- **Where / before → after:**
  1. Head, after `<script src="shared/report.js"></script>`: new `<script src="shared/report-pdf.js"></script>` (shared file, unchanged; its jsPDF 2.5.1, svg2pdf.js 2.2.3 and MathJax 3.2.2, pinned and approved 2026-11-30, load from cdnjs / jsDelivr only on the first "Save PDF").
  2. Report IIFE `render()`, after `LLRP.doc=LLRP.api.doc;`: new `if(window.SharedReportPdf) window.SharedReportPdf.attach(T,pdfSafe(M),{file:pdfName()});`.
  3. New after `render()`: `PDF_SUB` / `pdfSafe(o)` (a copy of the report model with ☑ ☐ ↳ ◀ written as `[x]` `[ ]` `-` `<`: the embedded PDF fonts, shared/report-pdf-fonts.js, have none of the four, which the PDF otherwise wrote as "?", e.g. every railing / curb checkbox of the Inputs section) and `pdfName()` (`<project or mProject or "bridge">` with non-word characters → `_`, as `projExport`, + `-report`); `LLRP.model=model; LLRP.render=render;` → `… LLRP.pdfName=pdfName;`.
- **Decisions (UI only, no engineering meaning):** Print report kept (Ctrl+P and Print / PDF unchanged); "Save PDF" added right after it, as in Bridge Substructure Loading (SLPDF). The Report tab on screen keeps ☑ / ☐ / ◀; only the PDF copy substitutes them.
- **Governing provision:** none (display only).
- **Check case:** default bridge (no project), Report tab, Save PDF: `bridge-report.pdf`, 24 pages, 8 § sections / 26 subsections bookmarked, 135 equations set (0 as text), 80 internal links, all 211 distinct numbers of the report text in the PDF text, 0 PDF warnings (1 before `pdfSafe`: "characters not in the embedded fonts (written as ?): ☑ ☐ ↳ ◀").
- **How verified:** `tests/smoke/lldf-report-pdf.mjs` (new, adapted from bsl-report-pdf.mjs: button after Print report, no library at start-up, outline = the § sections and subsections, each bookmark's page holds its title, internal links, every number, 0 PDF warnings, 0 console errors, no PDF localStorage key). The other lldf smokes pass unchanged.
- **Saved data:** none (§5): no key, no format change. **Other copies:** none.

## 2026-12-08 — LLVER: verification against published worked examples (test only)   [no calculation change; no computed result changes]
- **Why:** pending/lldf.md note (steel-bridge chat, all apps, 2026-12-08). The source PDFs are now on disk; the earlier web attempt could not open them.
- **Where:** new `tests/engine/lldf-published.test.mjs` (runs shared/lldf.js, the engine of lldf.html, in Node). No tool code changed.
- **Sources (numbers and citations only):** (1) FHWA LRFD Design Example for a Prestressed Concrete Girder Superstructure Bridge, Task Order DTFH61-02-T-63032 (AASHTO LRFD 2nd Ed. 1998 + interims to 2002), Design Step 5.1, pp. 5-1 to 5-9 (repeated with the same numbers in FHWA-NHI-15-058, 2015); (2) FHWA Steel Bridge Design Handbook Design Example 2A, FHWA-IF-12-052 Vol. 21 (Nov. 2012, 5th Ed. 2010), Sec. 5.2, pp. 15-25; (3) FHWA-NHI-15-058 (Aug. 2015, 7th Ed. 2014 + 2015 interims), steel girder example, Design Step 3.5, pp. 3-24 to 3-30.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Eq. 4.6.2.2.1-1, Tables 4.6.2.2.2b-1, 4.6.2.2.2d-1, 4.6.2.2.2e-1, 4.6.2.2.3a-1, 4.6.2.2.3b-1, 4.6.2.2.3c-1, Eq. C4.6.2.2.2d-1, Table 3.6.1.1.2-1, Art. 2.5.2.6.2; the equations used are the same in the examples' editions.
- **Check case (example 1, PS, type k):** 6 girders at 9'-8", L = 110 ft, t_s = 8 in, skew 20°, n = 1.225, I = 733,320 in⁴, A = 1,085 in², e_g = 39.62 in, d_e = 1.833 ft. K_g = 2,984,704 in⁴. Interior g_M = 0.796 (1 lane 0.542), g_V = 0.929 × 1.047 = 0.973 (1 lane 0.782), fatigue 0.452 / 0.652. Exterior: lever rule 0.672 × 1.2 = 0.806 (governs g_M), e_M = 0.97 → 0.772, e_V = 0.783 → 0.762, rigid section 0.572 / 0.776 / 0.764, g_V = 1.047 × 0.806 = 0.845, fatigue 0.672 / 0.704. App: all the same to 3 decimals (0.0015 where the example multiplied a rounded intermediate, e.g. app 0.8069 for 0.672 × 1.2).
- **Example 2 (steel 2A, type a):** 4 girders at 10 ft, L = 90 ft, K_g = 509,871 (positive) / 529,321 in⁴ (negative). Interior 0.508 / 0.734, 0.760 / 0.952; negative 0.510 / 0.737; exterior lever 0.840, e × g 0.503 / 0.727, rigid 0.732 / 0.860 (governs moment and shear), fatigue 0.700; deflection factor 0.500. All matched.
- **Example 3 (NHI steel, type a):** 5 girders at 9'-9", L = 120 ft, K_g = 819,068 in⁴, d_e = 1.75 ft, N_L = 3. Interior 0.472 / 0.696, 0.750 / 0.935; exterior lever 0.667 → 0.800, e 0.962 → 0.670, e 0.775 → 0.725, rigid 0.640 / 0.821 / 0.733. All matched; app design exterior value 0.821.
- **Differences (explained, none wrong in the app; no [CALC] item):** D1 the PS example's rigid check uses the 3 striped lanes; the app takes N_L = INT(52/12) = 4 (Art. 3.6.1.1.1); the 4-lane case (0.549) does not govern. D2 the app applies the shear skew factor to the 2+-lane rigid value (0.777 × 1.047 = 0.813); the example lists the rigid check unskewed; neither governs. D3 Example 2A writes the exterior shear e as 0.60 + d_e/9.1 = 0.820; Table 4.6.2.2.3b-1 has 0.60 + d_e/10 = 0.800 (the app); not governing. D4 rounding of e_M (0.97 vs 0.97147).
- **How verified:** `node tests/engine/run.mjs lldf-published` (6 tests pass); `node tests/check-syntax.mjs`.
- **Other copies:** none. **Saved data:** none. **Open items:** the PCI Bridge Design Manual examples (no copy on disk).

## 2026-12-10 — PR: claude/lldf-pcine-sdb (PCINE-SDB) — cross-section type "PCI Northeast solid / box deck beams, closure joints (equivalent strip, PCI sheet DB 06)"   [CALCULATION ADDITION: a new type; every existing type unchanged]
- **Why (engineer, 2026-12-10):** "Lets make sure the distribution factors are calculated based on guidance from pci. We should also update the lldf app as well to include this beam type, please once complete lets add this to the log of that app and make sure we provide it with all the detail and info it needs".
- **Source document:** PCI Northeast, "Northeast Deck Beam Guide Details", report PCINER-25-DB, 1st Ed. 2025, issue date 12/15/2025 (14 pages: cover, FAQ pp. ii–iv, sheets DB 01 to DB 10), from www.pci.org (PCINE technical resources, bridge: "2024_01_03 PCINE SDB_Issue Set.pdf"). Sheets used here: DB 06 (live-load distribution), DB 02 (typical cross-sections: 47.5 in beams with 13.5 in minimum 4 ksi joints at 5'-1", with 7 in minimum UHPC joints at 4'-6 1/2"), DB 09 (closure joints: conventional concrete W1 13.5 in min. to 18 in recommended max.; UHPC W2 7 in to 12 in), FAQ (design question 1: "Solid deck beams and box deck beams are detailed to emulate a solid slab bridge, therefore typical distribution factors do not apply. It is recommended that designers input dead loads and live load distribution factors. See Detail Sheet DB 06"; geometry question 2: maximum skew 45° recommended).
- **The method (DB 06, paraphrased):** the strip width E of AASHTO LRFD 10th Ed. Art. 4.6.2.3 (cross-section a, slab-type bridges), because deck beams properly connected with distribution reinforcement emulate a slab. Interior LLDF = (beam spacing)/E; fascia LLDF = X/E, X = the strip the fascia beam carries plus half the joint to the first interior beam, the strip located at the inside face of the barrier or curb; the same LLDF for moment and shear; with mixed beam or joint widths, each beam takes the larger of its two center-to-center spacings to the abutting beams. Spread box deck beams use Art. 4.6.2.2 (cross-section b): this tool's type (b/c), not this type.
- **Engine:** shared/lldf.js `sdbDF` / `stripE` and the steps writer `SharedLLDF.steps.sdb` (fixlog/shared-lldf.md PCINE-SDB has the code). Per beam (not per 1-ft strip): interior g = max(12S/E_1, 12S/E_2), S = max(S_left, S_right); fascia g = max(12X/E_1, 12X/E_2), X = o − r + S_1/2 ≥ 0; g_V = g_M; fatigue g_1/1.2; no skew factor.
- **Where in lldf.html / before → after** (search `PCINE-SDB` or `sdb`):
  1. `<select id="bridgeType">`: after `<option value="slab">Cast-in-place concrete slab (equivalent strip)</option>` new `<option value="sdb">PCI Northeast solid / box deck beams, closure joints (equivalent strip, PCI sheet DB 06)</option>`.
  2. `LLASM.ll(p)` (the "Basis of the live-load distribution factors" note, LL worked steps tab and Report §4): new branch `else if(t==="sdb"){ … }` after the slab branch with six items: Method (PCINER-25-DB DB 06, per beam), Interior beam (g = 12 S / E, the larger spacing), Fascia (exterior) beam (g = 12 X / E, X = o − r + S_1/2, joint CL at mid-bay, X ≥ 0), Strip width (E_1, E_2 and W, N_L; g = the larger), Shear (= moment, DB 06 quoted), Skew (no reduction; PCI's 45° recommendation). The title: `(t==="slab"?", 4.6.2.3":"")` → `(t==="slab"||t==="sdb"?", 4.6.2.3":"")+(t==="sdb"?"; PCI Northeast PCINER-25-DB sheet DB 06":"")`.
  3. `spacingVariation(p)`: `if(p.type==="slab"||BOX.has(p.type)||…) return null;` → `if(p.type==="slab"||p.type==="sdb"||BOX.has(p.type)||…) return null;` (DB 06 has its own rule for mixed spacings; no 25 % flag).
  4. `bridgeWarnings(p,geo,Kg)`: after `} else if(p.type==="slab") warn("Cast-in-place slab: …","info");` new `else if(p.type==="sdb"){ … }`: (a) info note "PCI Northeast solid / box deck beams (PCINER-25-DB sheet DB 06): …"; (b) info note on the dead load: the Dead load tab's deck slab row is t_s on the tributary width (enter the cast-in-place topping, 0 for none); the closure-joint concrete is not added automatically here (add it as DC1 line loads; Prestressed Bridge Design computes it for PCI Northeast beams); (c) a warning per side when X ≤ 0 ("the traffic face is at or beyond the centerline of the first closure joint … taken as 0"); (d) a warning when θ or θ_V > 45° ("exceeds the 45° PCI Northeast recommends for deck beams (PCINER-25-DB, FAQ: bridge geometry 2) … no skew factor is applied").
  5. `bridgeWarnings`: the four conditions `p.type!=="slab"` of the separate-skews note, the θ > 60° warning, the CTDOT 4.6.2.2.1 uniform-spacing rule and the RIDOT 4.4.1 refined-analysis rules → `p.type!=="slab"&&p.type!=="sdb"` (they concern the 4.6.2.2 equations and their skew factors, which this type does not use).
  6. `memberSteps(p,geo,Kg,skew,md)` (LL worked steps tab, 4.0 Detailed Calculations): before `// ================= SLAB (equivalent strip) =================` new block `if(p.type==="sdb"){ … fatStep(); govStep(); return S; }` with the steps "Equivalent strip width — one lane" (E_1, Eq. 4.6.2.3-1), "— 2+ lanes" (E_2 = min(84 + 1.44√(L_1W_1), 12W/N_L), Eq. 4.6.2.3-2), interior "Beam spacing used, S" (max of the two) or fascia "Fascia beam — width of the strip it carries, X" (o − r + S_1/2), "Distribution factor — one lane" (12w/E_1), "— 2+ lanes" (12w/E_2), "Moment and shear" (g_M = g_V = max), then the existing fatigue and governing steps.
  7. Report `LL_TOPICS`: new topic `{key:"sdbX",title:"Fascia beam: strip width carried, X (PCI DB 06)",…,ids:/^X$/}` before the `fac` topic; `fac` ids `/^g[MV][12]$/` → `/^(g[MV][12]|g[12])$/` (no other type writes ids g1 / g2, so their topics are unchanged).
  8. `SHAPE_DEFAULT`: `…,slab:"steel-i"}` → `…,slab:"steel-i",sdb:"deck-solid"}` (picking the type draws solid deck beams in Figure 1; the shape can still be changed).
- **Unchanged (checked):** the DF hand-off (`payload.perFootStrip` stays slab-only, so Steel / PS Bridge accept the per-beam factors; Steel Bridge warns that the type is not (a), as for any non-(a) type); the deflection factor g_Δ = m N_L / N_b (Art. 2.5.2.6.2, per beam); the dead-load distribution (MassDOT 3.5.3 / AASHTO) and every input. Saved projects: `inputs.type` takes the new value `sdb`; older projects never have it (§5: no key or format change).
- **Check case (tests/engine/lldf-sdb.test.mjs; tests/smoke/lldf-sdb.mjs drives the page):** 7 SDB48-15 beams at 5'-1" (47.5 in beams + 13.5 in conventional joints), L = 37.5 ft, O_L = O_R = 1.979 ft (deck edge = fascia beam's outer face), barriers 1.5 ft: W = 34.458 ft, N_L = 2; E_1 = 10 + 5√(37.5 × 30) = 177.705 in, E_2 = min(84 + 1.44√(37.5 × 34.458), 12 × 34.458/2) = min(135.764, 206.75) = 135.764 in. Interior B2–B6: S = 5.0833 ft, g_1 = 61/177.705 = 0.3433, g_2 = 61/135.764 = **0.4493** (g_M = g_V), fatigue 0.2861. Fascia B1, B7: X = 1.979 − 1.5 + 2.542 = 3.021 ft, g_1 = 0.2040, g_2 = **0.2670** (g_M = g_V), fatigue 0.1700. Skew 50°: the same factors, the 45° warning.
- **For comparison (not used):** the same beams as an AASHTO type (g) adjacent box with a solid-rectangle J gave g_M 0.2716 / g_V 0.4753 for an interior beam in Prestressed Bridge Design (#1986 check case): the PCI method's moment factor is about 65 % higher for this bridge; its shear factor about 5 % lower.
- **How verified:** `node tests/engine/run.mjs` (whole suite: a shared file changed, CLAUDE.md §3), `node tests/smoke/lldf-sdb.mjs` (16 checks) and the other `tests/smoke/lldf-*.mjs`, `tests/smoke/ps-bridge-lldflever.mjs`, `tests/smoke/ps-bridge-nextlldf.mjs`; `node tests/check-syntax.mjs`.
- **Open (pending/lldf.md):** the closure-joint concrete as an automatic DC1 row on the Dead load tab; PCI box deck beams (voided, DB 04) use the same method and can use this type now; the AASHTO edge-strip check of Art. 4.6.2.1.4b is not part of DB 06 and is not made.
- **Other copies:** the method is used by Prestressed Bridge Design for its PCI Northeast beams (its own PR, fixlog/ps-bridge.md).

## 2026-12-10 — PR: ccr-ea52cd71-enu2a3 (PCINE-SH) — type sdb: the PCI Northeast closure-joint concrete added to DC1 automatically (shared/pcine-deckbeams.js, as Prestressed Bridge Design)   [CALCULATION CHANGE, CLAUDE.md §4; only with a beam picked]
- **Why (engineer, 2026-12-10, pending item "Closure-joint dead load"):** "Yes, it should" (add the joint concrete automatically) and "we certainly want the live load and dead load app to ... mimic the pre-stress app"; the shared library (fixlog/shared-pcine-deckbeams.md).
- **Governing provision:** PCI Northeast PCINER-25-DB (1st Ed., issued 12/15/2025) sheet DB 09 (closure joint section: the full beam depth plus the two ¾ in shear-key recesses; recommended widths 13½–18 in conventional, 7–12 in UHPC), DB 02 (joint width = spacing − beam width), DB 03 (beam b, h); AASHTO LRFD 10th Ed. Art. 3.5.1.
- **Inputs (Dead load inputs, after the overhang soffit rows; shown for type sdb only, `pcjUI`):** `#pcjBeam` (— none — or one of the 16 DB 03 beams, from `SharedPcine.beams()`), `#pcjKind` (conventional / UHPC), `#pcjWc` (kcf, blank = γ_c for conventional, 0.155 for UHPC). `readAppurt` adds `pcjBeam, pcjKind, pcjWc`; `IDS` and `applyState` (absent = none / conventional / blank). `<script src="shared/pcine-deckbeams.js">` after shared/lldf.js.
- **Where:** MD module `distribute`, before `const dc1=deckDC1.map(`. Before: `const dc1=deckDC1.map((v,i)=>v+sip[i]+haunch[i]+sof[i]);` After: with `p.type==="sdb"` and a beam picked (N_b ≥ 2): `pcj = SharedPcine.jointLoads(bays, b, h, w_c)` (bays = the beam spacings from the layout), `const dc1=deckDC1.map((v,i)=>v+sip[i]+haunch[i]+sof[i]+(pcj?pcj.w[i]:0));`; returned `pcj`.
- **Expression:** each joint J = 12 S − b, A_j = J h + 2 t_k (h − a_t − a_b − t_k) (t_k 0.75, a_t 3.125, a_b 3.75 in); each beam w_cj = (A_left + A_right)/2/144 × w_c (a fascia beam half of one joint). The same as Prestressed Bridge Design (apps/ps-bridge/engine/pcine.js forInputs), from the same shared code.
- **In the tool (§6):** `bridgeWarnings` (type sdb): the dead-load note says whether the joints are added (beam, joint type) or how to have them added; a warning per joint outside the DB 09 width; 3.6 "Deck slab" note; 4D step "DC1 — PCI Northeast closure joints (beam, kind)" (J, A_j, the interior w worked, every beam's w in a table, the DB 09 widths); Report: topic "PCI Northeast closure joints (DC1)" (steps pcj.J…, pcj.A…, pcj.B…) and a note.
- **Check case (tests/smoke/lldf-pcj.mjs):** 7 SDB48-15 at 61/12 ft, conventional joints, γ_c 0.150 kcf: J = 13.50 in, A_j = 213.5625 in²; DC1 interior B2–B6 **+0.22246 klf** (213.5625/144 × 0.150), fascia B1, B7 **+0.11123 klf** (before: nothing added; the note said to add DC1 line loads). UHPC: 0.155 kcf by default (+0.22988 interior). Spacing 5.5 ft: J = 18.50 in > 18 in warns.
- **Saved data (§5):** new optional keys `inputs.appurt.pcjBeam / pcjKind / pcjWc`; absent = none: every project saved before (type sdb included) gives the same results. No key or format changed. The roster's `dc1` to the design apps includes the joints when a beam is picked.
- **How verified:** `node tests/check-syntax.mjs`; `tests/smoke/lldf-pcj.mjs` (new, 13 checks); `tests/smoke/lldf-sdb.mjs` and the other lldf smokes; `node tests/engine/run.mjs` (whole suite).
- **Other copies:** none (Prestressed Bridge Design uses the same shared file).

## 2026-12-13 — PR: claude/a1213-popout-b5 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/lldf.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>LL &amp; DL Distribution — AASHTO LRFD 4.6.2.2 · MassDOT §3.5.3</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `var o0=lsGet(K_OUT)||"summary"; showOut(o0,false);` added:
     ```
     /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave or the open Bridge Suite project changes. Display only. */
     if(window.SharedPopout){SharedPopout.tabs({bar:'#lxOutTabs',tab:'.lx-tab[data-k]',key:function(b){return b.dataset.k;}});
       SharedPopout.init({tool:'LL & DL Distribution',keys:['lldf_autosave_v1','bridgeSuite.v1.projects','bridgeSuite.v1.currentProjectId'],hide:'#inputPanel,header.apphead .actions,#lxJumpOut',banner:{before:document.getElementById('sheet')},scroll:'#outputPanel'});}
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel, the header actions and the jump link (#inputPanel, header .actions, #lxJumpOut) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave lldf_autosave_v1 or the Bridge Suite project list / open project (bridgeSuite.v1.projects, bridgeSuite.v1.currentProjectId) changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/lldf-popout.mjs`: an arrow after every output tab; the LL worked steps window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-21 — SHLL-A, SHLL-C — Skew coefficient c_1 with the girder's own S; one design lane takes the one-lane factors only [CALC]
- The calculation, provisions, before / after and check cases: fixlog/shared-lldf.md, same date and IDs.
- `lldf.html`: `memberSteps` uses `md.sk` (the girder's r_M; S shown when the bays are unequal); `govStep` says when N_L = 1 governs; the
  MassDOT Case I factors use `(m.sk||R.skew).scfM` (3.5.3.11, r_M only); Report: `rMs` to `SS.skew`, `c1|scfM` in the "Skew factors" topic;
  two notes in `LLASM.ll` (basis list, on screen and in the Report). Saved data: none.

## 2026-12-21 — SHLL-IJ — Box beams with I or J outside Table 4.6.2.2.3a-1: shear not less than the moment factor [CALC]
- The calculation, provision, before / after and check case: fixlog/shared-lldf.md, same ID.
- `lldf.html`: `memberSteps`: new `ijStep` before the fatigue step (interior and exterior box beams); the I and J range warnings say what is used;
  a note in `LLASM.ll` (on screen and in the Report). Saved data: none.

## 2026-12-22 — PCI-DBX — PCI Northeast deck beams: fascia X and the edge strip, engineer decisions (notes only)   [no computed result changes]
- **Why:** pending items from PCINE-SDB (2026-12-10), decided by the engineer 2026-12-22: (1) fascia X keeps DB 06's text definition, from the inside face of the barrier (X = o − r + S_1/2), not the figure's label (from the fascia beam's centerline); (2) the AASHTO 4.6.2.1.4b edge strip is not added: DB 06 governs.
- **Where:** `LLASM.ll`, branch `t==="sdb"` (on screen and in the Report).
  - Anchor `The joint's centerline is taken at mid-bay, exact for beams of equal width; X is not less than 0."]);`.
  - Before: the note ends `… X is not less than 0."]);`.
  - After: `… X is not less than 0. DB 06\u2019s figure labels X from the fascia beam\u2019s centerline; its text, which defines the strip from the inside face of the barrier, is followed (PCI-DBX, 2026-12-22)."]);`, then a new line `it.push(["Edge strip:","AASHTO Art. 4.6.2.1.4b (edge strip not more than half a strip width or 72 in) is not checked: DB 06 gives the fascia beam its own strip, X / E, and governs (PCI-DBX, 2026-12-22)."]);`.
- **Governing provision:** PCI Northeast PCINER-25-DB (1st Ed., 12/15/2025) sheet DB 06; AASHTO LRFD 10th Ed. Art. 4.6.2.1.4b (not applied).
- **Check case:** none needed (notes only). For example, 4-ft beams with the fascia beam's centerline 2 ft from the deck edge and a 1.5-ft barrier: X = 2.0 − 1.5 + 2.0 = 2.5 ft (the figure's reading would be 2.0 ft); unchanged.
- **How verified:** tests/check-syntax.mjs; smokes lldf-sdb, lldf-pcj.

## 2026-12-22 — CTBC — Spread boxes (b/c), skewed: the 6.0–11.5 ft range of the shear skew correction is checked at each girder's own S   [warning only; no computed result changes]
- **Why:** pending note from the ps-bridge chat (CTBC, 2026-12-17). The range warning already existed (LLWD, 2026-12-01), but it tested S_avg. Since SHLL-A (2026-12-21) each girder's shear skew correction c_V uses its own S (`memberSpacing`). With unequal bays, a girder could be outside 6.0–11.5 ft while S_avg was inside, and nothing was flagged.
- **Where:** `bridgeWarnings`, branch `p.type==="bc"`, anchor `CTBC (2026-12-22)`.
  - Before: `if(Math.max(p.skew||0,p.skewV||0)>0&&(geo.Savg<6.0||geo.Savg>11.5)) warn(\`Spacing S = ${f2(geo.Savg)} ft is outside the range 6.0 ≤ S ≤ 11.5 ft of the skew shear correction for spread boxes (Table 4.6.2.2.3c-1). The correction is extrapolated.\`, …)`.
  - After: for each girder j, `S = memberSpacing(p,j)`; those with S < 6.0 or S > 11.5 are listed: `Spacing S is outside the range 6.0 ≤ S ≤ 11.5 ft of the skew shear correction for spread boxes (Table 4.6.2.2.3c-1) at B2 (12.50 ft), B3 (12.50 ft). The correction is extrapolated.` On the average-spacing basis, `memberSpacing` returns S_avg for every girder, so the check is the same as before.
- **Governing provision:** AASHTO LRFD 10th Ed. Table 4.6.2.2.3c-1, types (b, c): 6.0 ≤ S ≤ 11.5 ft (engineer 2026-12-17: 11.5 ft, as PS Bridge `engine/applicability.js` 'Sv').
- **Check case:** type bc, skew 20°, d = 42 in, bays 9, 16, 9 ft. S_avg = 11.33 ft (inside the range). Own S: B1 9.0, B2 (9 + 16)/2 = 12.5, B3 12.5, B4 9.0. Before: no warning. After: B2 and B3 flagged. The factors are unchanged.
- **How verified:** `tests/smoke/lldf-warn.mjs` (new check, 8 of 8 pass); `tests/engine/lldf-hash.mjs` (0 results differ); the lldf engine tests (85 passed); smokes lldf-savg, lldf-xsec, lldf-massdot.

## 2026-12-22 — NXLL — NEXT F beams with a cast-in-place deck: a new cross-section type (live load per stem, dead load per stem)   [CALC: a new type; no existing result changes]
Engineer, 2026-12-22: "add the NEXT beam type to lldf"; decisions: NEXT F only (the shared per-stem method, as PS Bridge; NEXT D not offered),
dead loads per stem as PS Bridge (NX-O2).
- **Live load:** `SharedLLDF.memberDF` type `'next'` → `nextMember` (fixlog/shared-lldf.md NXLL: the provisions, the equations, the check case).
- **Inputs** (anchors `id="nextRow"`, `nextCC`): option `<option value="next">NEXT F beams with a cast-in-place deck (per stem, each stem type (k))</option>`
  after `sdb`; in `#sectRow` the row `nextRow` (shown for `next` only) with `nextCC` = the stem ℄ spacing of one beam, 2c, in (default 60); the
  section inputs I, A, y_b are the whole beam. `toggleSectional`: `sectRow` shown for `BEAM_SLAB.has(t)||t==="next"`. `SHAPE_DEFAULT.next="next"`.
  `kgShow`: with the simplified basis selected, a note that NEXT F uses n, I, A, e_g as entered; `kgSteps`: `mode=(p.type==="next"&&mode0==="simple")?"entered":mode0`.
  `readInputs`: `nextCC` (> 0, else 60). `serialize`: `if(p.type==="next") inputs.nextCC=p.nextCC;` (a new optional key; projects saved before are
  unchanged); `restore`: `nextCC` (default 60).
- **LL worked steps** (`memberSteps`, branch `if(p.type==="next"){`, before the PCI Northeast branch): K_g of the beam (`kgSteps`), stem S and N_st,
  stem K_g, interior stem g_M1/g_M2/g_V1/g_V2, exterior stem (d_e,st, lever rule, e with the −1.0 ft limit, rigid trials, governing), the beam sum,
  one lane, r_M / c_V with the stem's K_g and S, design factors, fatigue, governing.
- **Warnings** (`bridgeWarnings`, anchor `NXLL (2026-12-22): NEXT F per stem`): an info note on the method; the type (k) ranges on the stem values
  (S = S_b/2 3.5–16 ft, N_st = 2N_b ≥ 4, t_s, L, stem K_g); d_e,st = d_e − c below −1.0 ft (−1.0 used in e only) or above 5.5 ft; NEXT D not covered
  (MassDOT 3.5.4.3 type (i); RIDOT BDM 2.4.6.3 approval); owner RIDOT, skew > 15°: RIDOT BDM Table 5-1 recommends NEXT F to 15° (as PS Bridge NX-O3).
  MassDOT Case I (3.5.3.11) stays beam-slab only.
- **Basis notes** (`LLASM.ll`, branch `t==="next"`; on screen and in the Report): method, stems, exterior stem, skew, dead loads; the one-lane and
  fatigue items name NEXT F.
- **Dead loads per stem** (`distribute`, new `nxStemP`, `nxFoldCls`, `distNext`; anchor `NXLL (2026-12-22, engineer: dead loads of NEXT F`): the
  2N_b stems at each beam line ± c (stem bays 2c inside a beam, S_b − 2c between beams; deck edges O_L − c, O_R − c) run through `distribute` by
  the project's method and loads (`p.nxStem = c`; each beam's class override on both its stems); each beam = the sum of its two stems (DC1, DC2, DW,
  PL, every load's shares). Per stem: stay-in-place forms on the clear bays between beams only (S_b − b_f), the haunch half of b_f, the soffit
  overhang measured to the beam ℄ (`[["L",0,ub[0]+nxc],["R",N-1,Wd-ub[N-1]+nxc]]`). A beam's class: the exterior beam its outer stem's, an
  interior beam the first of its stems' classes other than interior, else interior (`classify` uses the same for the figure, the class table and
  the roster). For every other type `nxc = 0` and the expressions are as before.
- **Dead-load steps and Report:** the Dead load tab (4D) and Report §5 work the steps on the stems (labels B1a, B1b, …; `BL(i)`), then a step
  "NEXT F — each beam the sum of its two stems" (stem table and beam table); the per-beam summary is per beam. Report §3: the beam's K_g;
  §4: `nxRep(md,w)` writes the NEXT steps (topics nxi, nxe, nxb; the skew topic includes skM, skV).
- **Check case, live load:** as fixlog/shared-lldf.md NXLL: interior 0.9527 / 1.1925 / 0.6002, exterior 1.0763 / 1.1963 / 0.8001.
- **Check case, dead load** (same bridge, deck 42 ft, γ_c 0.150 kcf, the default barriers 0.225 klf each at 0.75 ft from the deck edges, MassDOT
  method): stems at 3.5, 8.5, …, 38.5 ft, x̄ = 21.0, Σc² = 1,050 ft². Deck DC1: tributary B1a 3.5 + 2.5 = 6.0 ft, B1b 2.5 + 2.5 = 5.0 ft, B1 = 11.0 ft → 11.0(8/12)(0.150)
  = 1.100 klf; B2 10.0 ft → 1.000 klf. DC2: stem B1a (exterior curb class, pile-cap) 0.225/8 + 0.225(20.25)(17.5)/1050 + 0.225/8 = 0.1322;
  stem B1b (1st interior, pile-cap) 0.05625 + 0.225(20.25)(12.5)/1050 = 0.1105; interior stems 2(0.225/8) = 0.0562. B1 = 0.1322 + 0.1105 =
  0.2427 klf; B2 = 0.1125 klf. (For comparison, the beams as stringers would give B1 0.2492, B2 0.1581 klf.) Before: no NEXT type (no result).
- **How verified:** `tests/smoke/lldf-next.mjs` (new, 20 checks: the hand case, the notes, the steps, no KaTeX errors, the dead-load fold and classes,
  the Report, save / restore with `nextCC`, the RIDOT note, no console errors); `tests/engine/lldf-next.test.mjs`; `tests/engine/lldf-hash.mjs`
  (0 results differ); the lldf smokes; the engine suite.
- **Open items:** none.

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `lldf.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({tool:'LL & DL Distribution',keys:['lldf_autosave_v1','bridgeSuite.v1.projects','bridgeSuite.v1.currentProjectId'],hide:'#inputPanel,header.apphead .actions,#lxJumpOut',banner:{before:document.getElementById('sheet')},scroll:'#outputPanel'});}
     ```
- **After:**
     ```
     SharedPopout.init({tool:'LL & DL Distribution',keys:['lldf_autosave_v1','bridgeSuite.v1.projects','bridgeSuite.v1.currentProjectId'],hide:'header.apphead,#inputPanel,#lxJumpOut',banner:{before:document.getElementById('sheet')},scroll:'#outputPanel'});}
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (header.apphead). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/lldf-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-24 — LLDSP — Display fixes from the detailed review; warning where t_s is weighed as deck on a type without one   [DISPLAY ONLY; no computed value, key or saved-data format changed]

**Request.** Engineer: "review in extreme detail, look for any errors, formatting issues, ui improvements"; then "yes, start both PRs, and go with the warning" (this is the first PR; the figures are the second).

**Fixes** (all in `lldf.html`; anchor in brackets)
1. Report 2.1, deflection factor printed "§?": the link key was `"dfl/gD"`, but `SharedSteps.work("dfl")` prefixes the step ids. After: `"dfl/dfl.gD"`.
2. **t_s on a type without a deck slab** (`noDeckTs`, `noDeckMsg`). Types (g) and sdb (PCI Northeast deck beams) keep the t_s entered, and `distribute` weighs it in DC1. Engineer 2026-12-24: keep t_s as entered, with a clear warning. Shown at the t_s input (`#tsWarn`), on the Dead load tab (`mdDistNote`), in the notes (`bridgeWarnings`) and in the Report.
3. NEXT F, worked step K_g of one stem: `tnum` (LaTeX separators) in a plain-text cell showed "1{,}627{,}314". After: `commas(Math.round(q.KgB))`.
4. NEXT F, Lever rule tab (`leverView`): it was hidden. It shows the exterior stem's one-lane lever rule from the member's own record (`md.nx.terms`, `R0`, `lever`), and states that an interior beam does not use it. Also in the Report.
5. NEXT F range table (`nextRangeRows`): S_b / 2, L, t_s, 2 N_b, K_g,beam / 2 against Table 4.6.2.2.2b-1, type (k): the values `bridgeWarnings` already checked.
6. Range table: the value was `Math.round(v)` (S = 9.75 ft shown as 10). After: up to 3 decimals. The K_g row is left out with the simplified K_g basis, as in the Report.
7. Lever rule tab, interior girder whose method is not the lever rule (`leverUsed`): "Largest", "For comparison only", with the design factors; before, "Governs".
8. Step 4D.4 and the chart caption named the automatic DC2 rule "MassDOT pile-cap"; the rule used is "MassDOT 3.5.3 (by beam class)" (`dcDist="md353"`). The four rules are set on two rows (the last was cut off).
9. Step 4D.2 and Report 5.2: DC1 worked with the width to 3 decimals and the result to 4 (8.875 × 8/12 × 0.150 = 0.8875 klf); before, "8.88 × … = 0.887".
10. Symbols: `subTxt` (sheet notes and captions) and `texSym` / `subU` (Report model) set K_g, N_b, t_s … as subscripts; the shared report files are not changed. Table headings and group headings are no longer upper-cased (g and m read as G and M). Whole numbers of 10,000 or more in Report steps have separators.
11. The largest factor on the Summary is blue, not red (red: warnings and failed checks). Report toolbar buttons styled. The six input tabs fit one row. The skew and span basis notes on the Bridge tab are in a closed "Basis" line; the Report prints them as before. Lever tab text: the gaps are entered above Figure 2. Figure captions keep their capitals ("AASHTO I-beam").

**Check case** (item 2). Type (g), t_s = 8 in, S = 9.75 ft, γ_c = 0.150 kcf: DC1 on an interior beam = 9.75 × 8/12 × 0.150 = 0.975 klf, before and after; the warning is new. With t_s = 0: DC1 = 0, no warning.

**Check case** (item 4). Default layout as NEXT F: d_e = 2.50 ft, c = 2.50 ft, d_e,st = 0, S_lev = 5.00 ft. Wheels 2 ft and 8 ft inside the traffic face, so 3 ft and −3 ft from the hinge (the second adds nothing): R = 0.5 × 3/5 = 0.300, g = 1.2 × 0.300 = 0.360, the value `nextDF` already used.

**Verified.** `tests/engine/lldf-hash.mjs`: 0 differ (the new warning left out on both sides); new smoke `tests/smoke/lldf-display.mjs` (22 checks); the other lldf smokes.

## 2026-12-24 — LLFIG — Figures redrawn: beams at their entered size, framing plan, influence line on the lever figure, clearer dead-load chart   [DISPLAY ONLY; no computed value, key or saved-data format changed]

**Request.** Engineer: "especially how we can improve the graphics"; then "yes, start both PRs" (the second of the two; LLDSP is the first).

**Changes** (`lldf.html`; each figure is now a function returning its SVG at a given width, so the Report draws its own copy at 660 px)
1. Figure 1 (`xsecSVG`, `drawBeam`, `iProfile`, `figBoxB`, `steelDims`). Before: every box and NEXT beam was drawn 94 % of the spacing wide, stems at ± 0.24 of that, I-beams as proportions of the depth. After: AASHTO Types I to VI and BT-54/63/72 outlines in inches (another depth: the nearest outline scaled to it), boxes at the b entered, NEXT stems at the stem spacing entered with the flanges meeting midway between beams, the W shape or plate girder of the K_g basis. Deck, spacings, beams and curbs at one scale. Added: haunch t_h, thickened overhang, clear roadway w and N_L, d_e on both sides. No slab is drawn for types (g) and sdb with t_s = 0. The box is as tall as its drawing (`figPut`). Text 10 to 12 px (was 7.5 to 9.5); very narrow bays smaller.
2. Figure 1b, new (`planSVG`): framing plan with spans, skew |θ|, girder lines, design lanes from the left face, and the span or pier region the factors are for. A pier region is shaded 15 % of each adjacent span: schematic, stated in the caption.
3. Figure 2 (`leverSVG`, `leverCap`): hinges at the interior supports, and the influence line of the girder's reaction with its ordinate under each wheel (`leverContribution`, the function `leverConfig` sums), then R = ½ Σ and g = m R. The Report no longer redraws the tab's own figure.
4. Dead-load chart (`MD.barsSVG`): round axis steps, only the loads present, values on the segments, DC2 and PL no longer two similar reds.
5. Sidewalk arrows point down; the sidewalk label is clear of the curb.

**Check case.** Default layout, B2, two trucks: wheels at ordinates 0.000, 0.590, 1.000, 0.385: R = ½ (0.590 + 1.000 + 0.385) = 0.987, g = 1.00 × 0.987 = 0.987, the lever value already shown. Outline of AASHTO Type IV: 20×8 + 6(20+8)/2 + 8×23 + 9(26+8)/2 + 26×8 = 160 + 84 + 184 + 153 + 208 = 789 in², the library A.

**Verified.** `tests/engine/lldf-hash.mjs`: 0 differ. New smoke `tests/smoke/lldf-figures.mjs` (24 checks: outline areas, 11 layouts without clipped or overlapping text, widths to scale, ½ Σ ordinates = R in 47 configurations, Report figures); every other smoke that loads `lldf.html`.

## 2026-12-24 — RLFNC — Railings and barriers drawn at their real size; a fence as its own load, standing on the railing it overlaps   [NEW DC2 LOAD, OFF BY DEFAULT; existing projects compute the same]

**Request.** Engineer: "make sure the railing is drawn like a real railing, I also want to be able to have a railing but also a fence, they could tack on each other if they overlap. The railing is typically a S3-MTL4 from MassDOT. The fence could be a snow fence or an electrification barrier on top of the railing or concrete barrier."

**Changes** (`lldf.html`; shapes and weights from `shared/railings.js`, now loaded here)
1. Inputs, Curbs / Railings / Fences: a railing type per side (S3-MTL4, CP-MTL3, CF-MTL5, CT-MTL2, other) and a fence (type, load point, weight). `MD.railStd`: picking a type, or the "Use these" button, fills the load point, weight and interior face. Ticking a railing fills nothing: the starting 1.5 ft and 0.050 klf stay, and the line under it shows MassDOT's values.
2. Picking a concrete barrier unticks that side's curb, because the barrier outline includes its curb (it would count twice).
3. Fence load (`MD.footprints`, `MD.autoLoads`, ids `fenceL`, `fenceR`): a DC2 line load, distributed as a railing by the same rule (MassDOT 3.5.3, RIDOT 60 / 40, or the rule picked for the row). It does not change f, d_e, N_L or the walking width.
4. Fence place (`MD.fenceAt`): blank = where the sheets put it on that railing. Over the top of the railing or barrier it is drawn standing on it (`MD.edgeParts`), else on the curb, sidewalk or deck; the Type I screen stands behind the S3-MTL4 posts. It can be dragged in Figure 1.
5. Figure 1 draws railings, barriers and fences to its own scale (before: a 26 px post with two lines). New Figure 1c: the two deck edges enlarged, with heights, load points and weights; also in the Report.
6. Worked weights: a 4D step and Report section "Railing and fence weights" (`MD.railSteps`); notes in the dead-load assumptions.
7. Sidewalk arrows start at the railing's inner face, as the pedestrian load already did.
8. The dead-load note left out of the Report as "on screen only" was the overhang soffit note; it is now the link to §4D, as intended.

**Saved data.** New optional fields in `inputs.appurt`: `railTypeL/R`, `fenceL/R`, `fenceXL/R`, `fencePlfL/R`, `fenceTypeL/R`. Absent: S3-MTL4 for the drawing only, no fence.

**Governing provisions.** MassDOT LRFD Bridge Manual Part II (April 2024) Ch. 12 and Dwg. 12.1.1 Note 10 (weights); Part I (January 2025) Table 3.1.7-1 (which screen goes with which railing) and 3.5.3 (shares); RIDOT Bridge Design Manual 3.3.1 (60 / 40).

**Decisions** (also notes in the tool). A concrete barrier takes the larger of its outline × γ_c and Note 10, with no hand rail. Barrier heights are above the wearing surface entered (3 in if none) or the sidewalk. The S3-MTL4 traffic face is not less than 16 1/2 in from the edge. Wind and snow on a fence are not considered.

**Check case.** Default layout, RIDOT 60 / 40, left CP-MTL3, no wearing surface entered: w = 457/144 × 0.150 = 0.4760 klf. Add the electrification barrier: 47 / 1000 = 0.047 klf. B1 takes 0.60 × 0.047 = 0.0282 klf, and the shares add up to 0.047. Before: no fence load. d_e, N_L and every live-load factor are the same with and without it.

**Verified.** `tests/engine/lldf-hash.mjs`: 0 differ. New smoke `tests/smoke/lldf-railing.mjs` (23 checks); the other lldf smokes.

## 2026-12-24 — SHLL-W — Continuous spans: which L each effect uses, in full, and the table number   [TEXT AND CODE REFERENCE; no computed value changes]

**Request.** Engineer, 2026-12-24: "yes, fix the report wording" (pending item SHLL (2): state also that positive moment inside a pier region keeps the span's L, from the shared rule).

**Changes** (`lldf.html`; the words are `SharedLLDF.USE_L`, `shared/lldf.js`)
1. Worked step "Design span length for this region" (`memberSteps`). Before: "Positive moment/shear regions use the span itself; negative-moment regions between points of contraflexure and interior reactions use the average of the adjacent spans." After: "Positive moment and shear use the span's own L, also inside a pier region. Negative moment near an interior support, between the points of contraflexure under a uniform load on all spans, and the reaction at that support use the average of the two adjacent spans. Negative moment elsewhere uses the span; the reaction at an end support, the end span."
2. Report, the design span length step (both the span and the pier region): the same text as its note. Before: the pier region had no note, the span region only its name.
3. Note "Continuous spans" (Bridge tab and Report): the same text, and "for positive moment near a pier, take the factor of the span region, not the pier region".
4. Code reference, six places (step, warning, note, two Report steps, the Report's reference list). Before: Table C4.6.2.2.1-2. After: Table C4.6.2.2.1-1, as the Steel Bridge and PS Bridge apps cite it.

**Governing provision.** AASHTO LRFD 10th Ed. (2024) Art. 4.6.2.2.1, Table C4.6.2.2.1-1 (L for the distribution factor equations).

**Check case.** Spans 110 / 140 / 110 ft. Region span 2: L = 140 ft. Region pier 1: L = (110 + 140)/2 = 125 ft. Both the same before and after.

**Pending log cleaned** (`pending/lldf.md`): removed SHLL (its last open part is this entry), the pop-out windows (built, `shared/popout.js`) and the published worked examples (closed by the engineer 2026-12-13; reopen when a source is added: the PCI Bridge Design Manual examples were not compared, no copy on disk).

**Verified.** `tests/engine/lldf-hash.mjs`: 0 differ, with the two old texts mapped to the new. New checks in `tests/engine/sb-pier-lldf.test.mjs` and `tests/smoke/lldf-display.mjs`.

## 2026-12-24 — PCIBX — PCI Northeast box deck beams (BDB) and spread box deck beams (SBDB)   [NEW SECTIONS AND DC1 LOAD, ONLY WITH A BEAM PICKED; existing projects compute the same, except the reference self-weight with a solid PCI beam picked]

**Request.** Engineer, 2026-12-24: "add the PCI box deck beams to lldf" (pending note PCINE-BOX of 2026-12-22, removed).

**Source.** PCI Northeast, "Northeast Deck Beam Guide Details", PCINER-25-DB, 1st Ed. (12/15/2025): sheets DB 01 (shapes), DB 04 (BDB), DB 05 (SBDB), DB 06 (live-load distribution), DB 09 (closure joints), through `shared/pcine-deckbeams.js` (not changed). Same treatment as Prestressed Bridge Design (fixlog/ps-bridge.md, PCINE-BOX).

**Changes** (`lldf.html`)
1. Beam list `pcjBeam` (`pcjOpts`, `pcjUI`): three groups. Type `sdb`: 16 solid (DB 03) and 28 box beams (DB 04). Type `bc`: 28 spread box beams (DB 05), and the two closure-joint rows now show for it. Only the beams of the current type are offered; a beam of the other type goes back to none. Picking a beam sets the beam depth d and the drawn shape (also for a solid beam), as a library pick does.
2. New functions beside `noDeckTs`: `pciBeamOf(type, name)` (the beam where that type takes it, else null; `fam` solid / box / spread, `dwg` its sheet), `pciPick(p)` (the one picked), `pciJointLim(bm, kind)` (the DB 09 joint widths, `JOINT` or `JOINT_SPREAD`).
3. `distribute`, closure joints (DC1). Before: `pcB=(p.type==="sdb"&&SPc&&a.pcjBeam)?SPc.beam(a.pcjBeam):null`, `const r=SPc.jointLoads(bs,pcB.w,pcB.h,wc)`. After: `pcB=pciBeamOf(p.type,a.pcjBeam)`, and for a spread box
   ```js
   const js=pcB.fam==="spread"?bs.map(S=>SPc.jointSpread(S,pcB.w)):null, r=js?{joints:js,w:ub.map((_,i)=>((i>0?js[i-1].A:0)+(i<N-1?js[i].A:0))/2/144*wc)}:SPc.jointLoads(bs,pcB.w,pcB.h,wc);
   ```
   BDB: J = 12 S − b, A_j = J h + 2 t_k (h − a_t − a_b − t_k), as the solid beams. SBDB: J = 12 S − (b − 1.5), A_j = 8.5 J.
4. `distribute`, beam self-weight shown for reference (not in DC1; also in the hand-off as `selfWt`, for reference). With any PCI Northeast beam picked, the solid ones included (engineer, 2026-12-24): A of the beam (sheets DB 03 to DB 05) × γ_c. Before: `selfWt=(p.A||0)/144*selfUW`, the A of the K_g section inputs, which these types do not show. After: `selfA=pcX?pcB.A:(p.A||0)`, `selfWt=selfA/144*selfUW`, `pcX=!!pcB`. **This is the one value that changes in an existing project** (one with a solid PCI Northeast beam picked).
5. Live-load factors: no equation changed. BDB: the DB 06 strip of type `sdb`, the same as for a solid beam at the same spacing. SBDB: type `bc` with d = the beam's depth.
6. Warnings: joint width outside DB 09 (`pciJointWarn`; spread boxes 13½ in or more, no maximum; UHPC 7 to 12 in); depth d not the box beam's own; t_s > 0 with an SBDB (`noDeckTs`), whose deck is its own flange.
7. Figure 1: the DB 01 outline with the chamfered void (the SBDB's recessed sides too) and the closure joints, for the solid beams as well. 4D step, Report (inputs, joint steps, notes, reference list), basis notes: the sheet and the joint formula of the beam picked. The AASHTO and RIDOT dead-load notes said "deck slab by tributary area only" while the joint concrete was added; they now name it.

**Saved data.** No new field: `inputs.appurt.pcjBeam` may now also hold a BDB or SBDB name.

**Assumptions** (also notes in the tool). BDB properties are those of an 8½ in top flange, as printed on DB 04; DB 01 dimensions 6½ in (a difference inside the guide); only the reference self-weight uses them. The neighbouring beam has the same width. The transverse reinforcement of the SBDB closure concrete, a cast-in-place deck (Art. 4.6.2.1), is not checked.

**Governing provisions.** AASHTO LRFD 10th Ed. Art. 4.6.2.3 through PCI sheet DB 06 (BDB); Tables 4.6.2.2.2b-1 and 4.6.2.2.3a-1, types (b)/(c) (SBDB); PCI sheet DB 09 (joints).

**Check cases** (γ_c 0.150 kcf, conventional joints, t_s 0; before = no beam could be picked: no joint concrete in DC1)
- 5 BDB48-30 at 5.25 ft, overhangs 3 ft, L 60 ft. W = 4(5.25) + 6 = 27 ft; E = 84 + 1.44 √(60 × 27) = 141.96 in; interior g_M = g_V = 12(5.25)/141.96 = 0.4438 (the same before). J = 63 − 47.5 = 15.5 in; A_j = 15.5(30) + 2(0.75)(30 − 3.125 − 3.75 − 0.75) = 498.56 in². DC1, interior beam: 0 → 498.56/144 × 0.150 = 0.5193 klf; fascia: 0 → 0.2597 klf.
- 5 SBDB48-30 at 7 ft, L 70 ft, d 30 in. Interior g_M = (7/6.3)^0.6 (7 × 30/(12 × 70²))^0.125 = 0.5267; g_V = (7/7.4)^0.8 (30/(12 × 70))^0.1 = 0.6855 (type (b/c) with d 30 in gave the same before). J = 84 − 46 = 38 in; A_j = 8.5(38) = 323 in². DC1, interior beam: 0 → 323/144 × 0.150 = 0.3365 klf; fascia: 0 → 0.1682 klf.
- Reference self-weight, SDB48-15 with the default K_g section (A = 789 in²): 789/144 × 0.150 = 0.822 klf before; 700/144 × 0.150 = 0.729 klf after. DC1 and the live-load factors: no change.

**Verified.** `tests/engine/lldf-hash.mjs`: 0 differ. New smoke `tests/smoke/lldf-pcibox.mjs` (26 checks, the cases above); `lldf-pcj.mjs` counts the solid beams of the longer list. The other lldf smokes and the lldf / PCI engine tests.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
