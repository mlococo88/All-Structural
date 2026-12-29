# Fix log — Concrete Beam Capacity.html

Governing basis used for fixes: ACI 318-19; AASHTO LRFD 10th Ed. (2024); ASD tab: AASHTO Standard Specifications 17th Ed. (2002) Art. 8.15 and MBE Art. 6B.6.2.3. MassDOT values kept as-is.

## 2026-10-04 — PR: claude/fix-concrete-capacity (PR #17: https://github.com/mlococo88/All-Structural/pull/17)

This file is a 3-tab shell. Each tab is a full app HTML-escaped inside an iframe srcdoc attribute: Beam Capacity (suite-frame-capacity, lines ≈53–4005), ASD Beam Calcs (suite-frame-asd, ≈4008–5040), Development & Splice (suite-frame-dev, ≈5043–6466). All edits were applied by scripted exact-string replacement restricted to the relevant srcdoc, with `&` → `&amp;` and `"` → `&quot;` escaping; each Before block occurs exactly once in its srcdoc. Line endings are CRLF and were preserved. Lines 5287/5289 (base64 images) untouched.

**Capacity tab**

### F1. Compression steel inside the stress block: displaced-concrete correction had the wrong sign   [calc change] [more conservative]
- **Where:** Capacity tab, function `flexure()` (≈ lines 569, 577) and the Flexure-tab derivation (`workFlexure`, ≈ lines 2181, 2199). Anchor: `if(L.d<a) f-=L.As*0.85*fc;`
- **Problem:** `fsOf()` returns a negative stress for compression, so the compression-bar force F is negative. Subtracting 0.85f'c·A's made the compression force larger in magnitude instead of smaller; the bar force was overstated by 2×0.85f'c·A's. Only matters when d' < a.
- **Governing provision:** ACI 318-19 §22.2 (strain compatibility; 22.2.2.4.1 stress block). Same mechanics for AASHTO LRFD 10th Ed. Art. 5.6.2.
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `flex-eq`:
- **Before:**
  ```js
      C.forEach(L=>{ let f=L.As*fsOf(L.d,c); if(L.d<a) f-=L.As*0.85*fc; net-=f; });
  ```
- **After:**
  ```js
      C.forEach(L=>{ let f=L.As*fsOf(L.d,c); if(L.d<a) f+=L.As*0.85*fc; net-=f; });  /* fs<0 in compression: displaced concrete REDUCES |F| */
  ```
  Edit `flex-mom`:
- **Before:**
  ```js
      if(L.side==='C' && L.d<a){ disp=L.As*0.85*fc; F-=disp; }
  ```
- **After:**
  ```js
      if(L.side==='C' && L.d<a){ disp=L.As*0.85*fc; F+=disp; }  /* F<0 (compression); +disp reduces its magnitude */
  ```
  Edit `rep-disp1`:
- **Before:**
  ```js
      lines:[`F = A_s f_s${gL.disp>0?" - A_s(0.85f'_c)":""} = ${fmt(gL.As)}(${fmt(gL.fs,1)})${gL.disp>0?" - "+fmt(gL.disp,2):""} = ${fmt(gL.F)}\\text{ kip}`,
  ```
- **After:**
  ```js
      lines:[`F = A_s f_s${gL.disp>0?" + A_s(0.85f'_c)":""} = ${fmt(gL.As)}(${fmt(gL.fs,1)})${gL.disp>0?" + "+fmt(gL.disp,2):""} = ${fmt(gL.F)}\\text{ kip}`,
  ```
  Edit `rep-disp2`:
- **Before:**
  ```js
          `F = A'_s f'_s - \\Delta C = ${fmt(L.As)}(${fmt(L.fs,1)}) - ${fmt(L.disp,2)} = ${fmt(L.F)}\\text{ kip}`],
  ```
- **After:**
  ```js
          `F = A'_s f'_s + \\Delta C = ${fmt(L.As)}(${fmt(L.fs,1)}) + ${fmt(L.disp,2)} = ${fmt(L.F)}\\text{ kip}\\quad(f'_s<0\\text{ in compression})`],
  ```
- **Check case:** ACI, rectangular b = 10, h = 24, As = 5.00 in² (5 #9) at d = 21, A's = 1.24 in² (4 #5) at d' = 2.5, f'c = 4, fy = 60 (β1 = 0.85). **Before:** c = 7.712, a = 6.555, Cc = 222.88, F's = 1.24(−58.80) − 4.216 = −77.12 kip, εt = 0.00517 → φ = 0.90 (tension-controlled), Mn = 448.06, φMn = 403.25 k-ft. **After:** c = 7.965, a = 6.770, Cc = 0.85·4·10·6.770 = 230.20, ε's = 0.003(7.965 − 2.5)/7.965 = 0.002058 → f's = 59.69 ksi, F's = 1.24(−59.69) + 4.216 = −69.80 kip; equilibrium 230.20 + 69.80 = 300.0 = 5.00·60 ✓; εt = 0.003(21 − 7.965)/7.965 = 0.00491 → transition φ = 0.8867 (with F2), Mn = **445.52**, φMn = **395.04 k-ft**. AASHTO same section: φ 0.90 → 0.8954, φMn 403.25 → 398.90.
- **How verified:** jsdom: Capacity srcdoc loaded without CDNs; `flexure()`/`phiFlex()` run on the original and edited file (values above); hand equilibrium check.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F2. ACI tension-controlled strain limit = εty + 0.003 (was 0.005)   [calc change] [more conservative (significant for Gr 80/100; tiny for Gr 60)]
- **Where:** function `phiFlex()` ACI branch (≈ line 614) and Flexure-tab "Section classification and φ" block. Anchor: `return {phi:0.65+0.25*(et-ety)/(0.005-ety)`
- **Problem:** ACI 318-19 Table 21.2.2 defines tension-controlled as εt ≥ εty + 0.003. The tool used the 318-14 value 0.005, giving φ = 0.90 too early for Gr 80/100. εty = fy/Es is used (as the tool already did for the compression-controlled limit).
- **Governing provision:** ACI 318-19 Table 21.2.2 and §21.2.2.1.
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `phi-aci`:
- **Before:**
  ```js
    if(et>=0.005) return {phi:0.90,cls:"Tension Controlled"};
    if(et<=ety)   return {phi:0.65,cls:"Compression Controlled"};
    return {phi:0.65+0.25*(et-ety)/(0.005-ety),cls:"Transition"};
  ```
- **After:**
  ```js
    const etl=ety+0.003;   /* ACI 318-19 Table 21.2.2: tension-controlled limit eps_ty + 0.003 (was 0.005) */
    if(et>=etl) return {phi:0.90,cls:"Tension Controlled"};
    if(et<=ety)   return {phi:0.65,cls:"Compression Controlled"};
    return {phi:0.65+0.25*(et-ety)/(etl-ety),cls:"Transition"};
  ```
  Edit `phi-disp`:
- **Before:**
  ```js
      lines:[`\\varepsilon_t = ${fmt(F.eps_t,5)} \\;\\Rightarrow\\; \\text{${r.pf.cls}}`,
        `\\phi = ${fmt(r.pf.phi,3)}`],
  ```
- **After:**
  ```js
      lines:[...(S.code==='ACI'?[`\\varepsilon_{tl} = \\varepsilon_{ty}+0.003 = ${fmt(fy/ES,5)}+0.003 = ${fmt(fy/ES+0.003,5)}`]:[]),
        `\\varepsilon_t = ${fmt(F.eps_t,5)} \\;\\Rightarrow\\; \\text{${r.pf.cls}}`,
        `\\phi = ${fmt(r.pf.phi,3)}`],
  ```
- **Check case:** Gr 80: b = 12, h = 24, 4 #9 (As = 4.00) at d = 21.44, f'c = 5: εt = 0.00520, εty = 80/29,000 = 0.002759, εtl = 0.005759 → before φ = 0.90, φMn = 439.17; after φ = 0.65 + 0.25(0.00520 − 0.002759)/0.003 = **0.8534**, φMn = **416.42 k-ft** (−5.2%). Gr 60: εty = 0.002069, εtl = 0.005069 (was 0.005). Example 5 #9 at d = 21.44, f'c = 4: εt = 0.00443 → φ 0.8517 → **0.8471**, φMn 378.16 → 376.10. Gr 60 sections with εt ≥ 0.005069 unchanged.
- **How verified:** jsdom runs of `flexure()`/`phiFlex()` before/after.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F3. AASHTO: "εt ≥ 0.004 (AASHTO 5.6.2.1)" check made advisory (removed from pass/fail)   [display / check scope] [LESS conservative (an AASHTO section can no longer FAIL on this)]
- **Where:** function `detailing()`, check `dEpsMin` (≈ line 944). Anchor: `add("dEpsMin","Minimum net tensile strain"`
- **Problem:** AASHTO LRFD has no minimum net tensile strain for nonprestressed members (the 0.004 limit was removed in 2005; ductility is handled through φ, 5.5.4.2). The tool cited a non-existent "AASHTO 5.6.2.1" requirement and could fail a section on it.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 5.5.4.2 (φ varies with εt); no εt minimum in Art. 5.6.2.1. ACI branch unchanged (318-19 §9.3.3.1, see open items).
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `det-eps`:
- **Before:**
  ```js
    add("dEpsMin","Minimum net tensile strain",code==='ACI'?"ACI 9.3.3.1":"AASHTO 5.6.2.1",
      F.eps_t,0.004,"\\ge","",F.eps_t>=0.004,
      [["\\varepsilon_t\\ge 0.004","\\varepsilon_t="+fmt(F.eps_t,5)+"\\ge 0.00400",
        "Limits the reinforcement ratio so the section fails in a ductile manner."]]);
  ```
- **After:**
  ```js
    /* ACI 9.3.3.1 beam minimum strain. AASHTO LRFD has no minimum net tensile strain for nonprestressed
       members (ductility is handled through phi, 5.5.4.2), so for AASHTO this is ADVISORY only (N/A in pass/fail). */
    add("dEpsMin","Minimum net tensile strain",code==='ACI'?"ACI 9.3.3.1":"Advisory (no AASHTO limit)",
      F.eps_t,0.004,"\\ge","",F.eps_t>=0.004,
      [["\\varepsilon_t\\ge 0.004","\\varepsilon_t="+fmt(F.eps_t,5)+(F.eps_t>=0.004?"\\ge":"<")+" 0.00400",
        "Limits the reinforcement ratio so the section fails in a ductile manner."]],
      code!=='ACI',
      code!=='ACI'?"Advisory only \u2014 AASHTO LRFD has no minimum net tensile strain for nonprestressed members; ductility is handled through \u03c6 (Art. 5.5.4.2). For reference \u03b5_t = "+fmt(F.eps_t,5)+(F.eps_t>=0.004?" \u2265 ":" < ")+"0.004.":"");
  ```
- **Check case:** AASHTO, section of F1: `dEpsMin` before: ref "AASHTO 5.6.2.1", na = false, counted in pass/fail; after: ref "Advisory (no AASHTO limit)", na = true, note shows εt = 0.00491 ≥ 0.004. A section with εt = 0.0035 under AASHTO: before → FAIL row in the detailing envelope; after → N/A (advisory text shows "< 0.004"). ACI: unchanged.
- **How verified:** jsdom: `computeAll()` row `det` inspected; Detailing tab renders the advisory text.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F4. AASHTO concrete modulus: Eq. 5.4.2.4-1 (120,000·K1·wc²·f'c^0.33)   [calc change] [slightly LESS conservative for AASHTO crack-control f_ss]
- **Where:** function `concreteE()` (≈ line 789). Anchor: `Ec:33000*Math.pow(wc,1.5)*Math.sqrt(fc)`
- **Problem:** The pre-8th-Edition expression 33,000·K1·wc^1.5·√f'c was used.
- **Governing provision:** AASHTO LRFD 10th Ed. Eq. 5.4.2.4-1, Ec = 120,000 K1 wc^2.0 f'c^0.33 (ksi, kcf), K1 = 1.0, wc = 0.145 kcf (fixed in the tool).
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `ec`:
- **Before:**
  ```js
      return {Ec:33000*Math.pow(wc,1.5)*Math.sqrt(fc), ref:"AASHTO 5.4.2.4",
              expr:`E_c = 33{,}000\\,K_1 w_c^{1.5}\\sqrt{f'_c} = 33{,}000(1.0)(${fmt(wc,3)})^{1.5}\\sqrt{${fmt(fc)}}`};
  ```
- **After:**
  ```js
      return {Ec:120000*1.0*Math.pow(wc,2.0)*Math.pow(fc,0.33), ref:"AASHTO Eq. 5.4.2.4-1",   /* K1 = 1.0 */
              expr:`E_c = 120{,}000\\,K_1 w_c^{2.0}f'^{\\,0.33}_c = 120{,}000(1.0)(${fmt(wc,3)})^{2.0}(${fmt(fc)})^{0.33}`};
  ```
- **Check case:** f'c = 4 ksi: before 33,000(0.145)^1.5(√4) = **3,644 ksi**; after 120,000(1.0)(0.145)²(4)^0.33 = 2,523 × 1.5801 = **3,987 ksi** (+9.4%). Default section (b = 12, h = 18, 3 #5 at d = 15.19), M_s = 40 k-ft: n 7.958 → 7.274, kd 3.651 → 3.528 in., I_cr 1,184 → 1,098 in⁴, f_ss 37.21 → **37.07 ksi**. Only the AASHTO service/crack-control path uses this (ACI path unchanged).
- **How verified:** jsdom: `concreteE()` and `serviceSteelStress(false,40)` before/after; hand calc.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F5. AASHTO shear: β uses 51/(39 + sxe) when Av < Av,min; |Mu| ≥ |Vu|·dv in εs; λ in Vc; φ = 0.80 for lightweight   [calc change] [more conservative (no/light stirrups, near supports, lightweight)]
- **Where:** function `shear()` AASHTO branch (≈ lines 630–645), Shear-tab derivation (`workShear`), detailing `dStirS`/`dAvMin` (≈ lines 977–1039), spacing chart (≈ line 3451). Anchor: `beta=4.8/(1+750*eps_s);`
- **Problem:** (a) β = 4.8/(1+750εs) was used even without minimum transverse reinforcement (Eq. 5.7.3.4.2-2 needs ×51/(39+sxe)); (b) |Mu| was not floored at |Vu|dv, under-estimating εs near supports; (c) λ was missing from Vc and Av,min; (d) φ was 0.90 even for lightweight concrete. All unconservative.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 5.7.3.4.2 (Eqs. 5.7.3.4.2-1, -2, -4, -7), Eq. 5.7.3.3-3 (Vc with λ), Eq. 5.7.2.5-1 (Av,min with λ), Art. 5.5.4.2 (φ shear 0.90 NW / 0.80 LW). Assumptions: sx = dv (no intermediate crack-control layers modelled); ag = 0 when f'c > 10 ksi (conservative); lightweight ⇔ λ < 1.
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `shear-aashto`:
- **Before:**
  ```js
    if(S.code==='AASHTO'){
      const phi=0.90;
      let beta=2.0,theta=45,eps_s=null;
      if(F.As>0 && (Mu>0||Vu>0)){
        eps_s=((Mu*12)/dv + Vu)/(ES*F.As);
        eps_s=Math.max(0,Math.min(0.006,eps_s));
        beta=4.8/(1+750*eps_s);
        theta=29+3500*eps_s;
      }
      const Vc=0.0316*beta*Math.sqrt(fc)*bw*dv;
      const Vs=S.stir.present? Av*fyt*dv/Math.tan(theta*Math.PI/180)/s : 0;
      const Vlim=0.25*fc*bw*dv;
      const Vn=Math.min(Vc+Vs,Vlim);
      return {phi,d,dv,Av,s,beta,theta,eps_s,Vc,Vs,Vlim,Vn,phiVn:phi*Vn,
              governed:(Vc+Vs)>Vlim,method:'AASHTO sectional'};
    }
  ```
- **After:**
  ```js
    if(S.code==='AASHTO'){
      const phi = lam<1 ? 0.80 : 0.90;   /* 5.5.4.2: shear 0.90 normal weight, 0.80 lightweight */
      let beta=2.0,theta=45,eps_s=null,beta0=2.0,sxeF=1.0,MuUse=Mu;
      /* Eq. 5.7.2.5-1: Av,min = 0.0316 lambda sqrt(f'c) bv s / fy */
      const avMinA = s>0 ? 0.0316*lam*Math.sqrt(fc)*bw*s/fyt : 0;
      const hasAvMin = S.stir.present && s>0 && Av>=avMinA-1e-12;
      /* Eq. 5.7.3.4.2-7 crack spacing parameter, used only without Av,min. sx taken as dv (no
         intermediate crack-control layers modelled); ag taken as 0 for f'c > 10 ksi (conservative). */
      const sx=dv, ag=(fc>10?0:(S.mat.dagg||0));
      const sxe=Math.max(12,Math.min(80,sx*1.38/(ag+0.63)));
      if(F.As>0 && (Mu>0||Vu>0)){
        MuUse=Math.max(Math.abs(Mu),Math.abs(Vu)*dv/12);   /* 5.7.3.4.2: |Mu| not less than |Vu|dv (k-ft) */
        eps_s=((MuUse*12)/dv + Math.abs(Vu))/(ES*F.As);
        eps_s=Math.max(0,Math.min(0.006,eps_s));
        beta0=4.8/(1+750*eps_s);
        sxeF=hasAvMin?1.0:51/(39+sxe);                    /* Eq. 5.7.3.4.2-1 (with Av,min) / -2 (without) */
        beta=beta0*sxeF;
        theta=29+3500*eps_s;
      }
      const Vc=0.0316*beta*lam*Math.sqrt(fc)*bw*dv;       /* Eq. 5.7.3.3-3 */
      const Vs=S.stir.present? Av*fyt*dv/Math.tan(theta*Math.PI/180)/s : 0;
      const Vlim=0.25*fc*bw*dv;
      const Vn=Math.min(Vc+Vs,Vlim);
      return {phi,d,dv,Av,s,beta,beta0,sxeF,sx,ag,sxe,hasAvMin,avMinA,MuUse,theta,eps_s,Vc,Vs,Vlim,Vn,phiVn:phi*Vn,
              governed:(Vc+Vs)>Vlim,method:'AASHTO sectional'};
    }
  ```
  Edit `rep-eps`:
- **Before:**
  ```js
          lines:[`\\varepsilon_s = \\dfrac{|M_u|/d_v + |V_u|}{E_s A_s}`,
            `|M_u| = ${fmt(Math.abs(r.Mu))}\\text{ k-ft}\\times 12\\;\\text{in/ft} = ${fmt(Math.abs(r.Mu)*12)}\\text{ k-in}`,
            `\\varepsilon_s = \\dfrac{\\dfrac{${fmt(Math.abs(r.Mu)*12)}\\text{ k-in}}{${fmt(sh.dv)}\\text{ in}} + ${fmt(Math.abs(r.Vu))}\\text{ kip}}{29000\\text{ ksi}\\;(${fmt(r.F.As)}\\text{ in}^2)} = ${fmt(sh.eps_s,6)}`],
  ```
- **After:**
  ```js
          lines:[`\\varepsilon_s = \\dfrac{|M_u|/d_v + |V_u|}{E_s A_s},\\qquad |M_u| \\ge |V_u|\\,d_v`,
            `|M_u| = \\max\\left(${fmt(Math.abs(r.Mu))},\\;\\dfrac{${fmt(Math.abs(r.Vu))}(${fmt(sh.dv)})}{12}\\right) = ${fmt(sh.MuUse)}\\text{ k-ft}\\times 12\\;\\text{in/ft} = ${fmt(sh.MuUse*12)}\\text{ k-in}`,
            `\\varepsilon_s = \\dfrac{\\dfrac{${fmt(sh.MuUse*12)}\\text{ k-in}}{${fmt(sh.dv)}\\text{ in}} + ${fmt(Math.abs(r.Vu))}\\text{ kip}}{29000\\text{ ksi}\\;(${fmt(r.F.As)}\\text{ in}^2)} = ${fmt(sh.eps_s,6)}`],
  ```
  Edit `rep-beta`:
- **Before:**
  ```js
          lines:[`\\beta = \\dfrac{4.8}{1+750\\varepsilon_s} = \\dfrac{4.8}{1+750(${fmt(sh.eps_s,6)})} = ${fmt(sh.beta,3)}`,
  ```
- **After:**
  ```js
          lines:[...(sh.hasAvMin
              ? [`\\beta = \\dfrac{4.8}{1+750\\varepsilon_s} = \\dfrac{4.8}{1+750(${fmt(sh.eps_s,6)})} = ${fmt(sh.beta,3)}\\quad(A_v \\ge A_{v,min})`]
              : [`A_v ${S.stir.present?"= "+fmt(sh.Av,3)+" < A_{v,min} = "+fmt(sh.avMinA,3)+"\\text{ in}^2":"= 0"}\\;\\Rightarrow\\;\\text{Eq. 5.7.3.4.2-2}`,
                 `s_{xe} = \\dfrac{1.38\\,s_x}{a_g+0.63} = \\dfrac{1.38(${fmt(sh.sx)})}{${fmt(sh.ag,2)}+0.63},\\;12 \\le s_{xe} \\le 80 \\;\\Rightarrow\\; ${fmt(sh.sxe)}\\text{ in}\\quad(s_x = d_v)`,
                 `\\beta = \\dfrac{4.8}{1+750\\varepsilon_s}\\cdot\\dfrac{51}{39+s_{xe}} = ${fmt(sh.beta0,3)}\\times\\dfrac{51}{39+${fmt(sh.sxe)}} = ${fmt(sh.beta,3)}`]),
  ```
  Edit `rep-vc`:
- **Before:**
  ```js
        lines:[`V_c = 0.0316\\,\\beta\\sqrt{f'_c}\\,b_v d_v`,
          `V_c = 0.0316(${fmt(sh.beta,3)})\\sqrt{${fmt(fc)}\\text{ ksi}}(${fmt(bw)}\\text{ in})(${fmt(sh.dv)}\\text{ in}) = ${fmt(sh.Vc)}\\text{ kip}`],
  ```
- **After:**
  ```js
        lines:[`V_c = 0.0316\\,\\beta\\lambda\\sqrt{f'_c}\\,b_v d_v`,
          `V_c = 0.0316(${fmt(sh.beta,3)})(${fmt(S.mat.lambda,2)})\\sqrt{${fmt(fc)}\\text{ ksi}}(${fmt(bw)}\\text{ in})(${fmt(sh.dv)}\\text{ in}) = ${fmt(sh.Vc)}\\text{ kip}`],
  ```
  Edit `det-vu`:
- **Before:**
  ```js
        const vu=(Vu||0)/(0.9*bw*sh.dv);
        const tight=vu>=0.125*fc;
  ```
- **After:**
  ```js
        const vu=(Vu||0)/(sh.phi*bw*sh.dv);
        const tight=vu>=0.125*fc;
  ```
  Edit `det-vu-disp`:
- **Before:**
  ```js
          `v_u=\\dfrac{${fmt(Vu||0)}}{0.9(${fmt(bw)})(${fmt(sh.dv)})}=${fmt(vu,3)}\\text{ ksi}
  ```
- **After:**
  ```js
          `v_u=\\dfrac{${fmt(Vu||0)}}{${fmt(sh.phi,2)}(${fmt(bw)})(${fmt(sh.dv)})}=${fmt(vu,3)}\\text{ ksi}
  ```
  Edit `det-avmin-a`:
- **Before:**
  ```js
        avMin=0.0316*Math.sqrt(fc)*bw/fyt;
        dv3=[["\\left(\\dfrac{A_v}{s}\\right)_{min}=0.0316\\sqrt{f'_c}\\dfrac{b_v}{f_y}",
          `0.0316\\sqrt{${fmt(fc)}}\\dfrac{${fmt(bw)}}{${fmt(fyt)}}=${fmt(avMin,4)}\\text{ in}^2/\\text{in}`,"f′c and fy in ksi."],
  ```
- **After:**
  ```js
        avMin=0.0316*S.mat.lambda*Math.sqrt(fc)*bw/fyt;   /* Eq. 5.7.2.5-1 with lambda */
        dv3=[["\\left(\\dfrac{A_v}{s}\\right)_{min}=0.0316\\lambda\\sqrt{f'_c}\\dfrac{b_v}{f_y}",
          `0.0316(${fmt(S.mat.lambda,2)})\\sqrt{${fmt(fc)}}\\dfrac{${fmt(bw)}}{${fmt(fyt)}}=${fmt(avMin,4)}\\text{ in}^2/\\text{in}`,"f′c and fy in ksi."],
  ```
  Edit `det-phiV`:
- **Before:**
  ```js
      const phiV   = code==='ACI' ? 0.75 : 0.9;
  ```
- **After:**
  ```js
      const phiV   = code==='ACI' ? 0.75 : sh.phi;
  ```
  Edit `det-avmin-b`:
- **Before:**
  ```js
        avMin0=0.0316*Math.sqrt(fc)*bw/fyt;
        avMinLine=["\\left(\\dfrac{A_v}{s}\\right)_{min}=0.0316\\sqrt{f'_c}\\dfrac{b_v}{f_y}",
          `0.0316\\sqrt{${fmt(fc)}}\\dfrac{${fmt(bw)}}{${fmt(fyt)}}=${fmt(avMin0,4)}\\text{ in}^2/\\text{in}`,"f′c and f_y in ksi."];
  ```
- **After:**
  ```js
        avMin0=0.0316*S.mat.lambda*Math.sqrt(fc)*bw/fyt;   /* Eq. 5.7.2.5-1 with lambda */
        avMinLine=["\\left(\\dfrac{A_v}{s}\\right)_{min}=0.0316\\lambda\\sqrt{f'_c}\\dfrac{b_v}{f_y}",
          `0.0316(${fmt(S.mat.lambda,2)})\\sqrt{${fmt(fc)}}\\dfrac{${fmt(bw)}}{${fmt(fyt)}}=${fmt(avMin0,4)}\\text{ in}^2/\\text{in}`,"f′c and f_y in ksi."];
  ```
  Edit `chart-phi`:
- **Before:**
  ```js
        const vu=Math.abs(gov.Vu)/(0.9*bw*sh.dv);
  ```
- **After:**
  ```js
        const vu=Math.abs(gov.Vu)/(sh.phi*bw*sh.dv);
  ```
- **Check case:** AASHTO, b = 12, h = 30, 4 #8 (As = 3.16) at d = 27.5 (27.0 with #4 stirrups) → dv = 25.18 in. (24.68 with stirrups), f'c = 4, ag = 1.0 in., Vu = 40 kip. **No stirrups, Mu = 150 k-ft:** εs = (150·12/25.18 + 40)/(29,000·3.16) = 0.001216; β0 = 4.8/(1+750·0.001216) = 2.510; sxe = 1.38·25.18/(1.0+0.63) = 21.32 in.; factor 51/(39+21.32) = 0.8455 → β = **2.122** (before 2.510); Vc = 0.0316·2.122·1.0·√4·12·25.18 = **40.52 kip** (before 47.92); φVn 43.13 → 36.47. **No stirrups, Mu = 0:** |Mu| floored to 40·25.18/12 = 83.9 k-ft → εs 0.00044 → 0.00087, β 3.616 → 2.453, Vc 69.05 → 46.83, φVn 62.14 → 42.15. **#4 2-leg @ 12 in. (Av = 0.40 ≥ Av,min = 0.0316·√4·12·12/60 = 0.152):** unchanged (β 2.494, φVn 109.60). **λ = 0.75, #4 @ 12:** φ 0.90 → 0.80, Vc 46.68 → 35.01, φVn 109.60 → **88.08 kip**; Av,min 0.152 → 0.114 in² (less conservative for the Av,min check, per Eq. 5.7.2.5-1).
- **How verified:** jsdom runs of `shear()` before/after for each case; Shear tab renders Eq. 5.7.3.4.2-2 and s_xe lines.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F6. ACI: √f'c ≤ 100 psi for Vc without Av,min (22.5.3.1) and for Tth/Tcr (22.7.2.1)   [calc change] [more conservative for Vc; for compatibility torsion the reduced design torque φTcr is lower]
- **Where:** `shear()` ACI `Vc_c` (≈ line 658), `torsion()` Tth/Tcr (≈ lines 686–687), Shear/Torsion tab derivations. Anchor: `const Vc_c=8*lam_s*lam*Math.cbrt`
- **Problem:** √f'c was not capped at 100 psi in the size-effect Vc (the no-Av,min case) or in Tth/Tcr. Matters only for f'c > 10 ksi. Vc with Av ≥ Av,min (row a) remains uncapped, as permitted by 22.5.3.2.
- **Governing provision:** ACI 318-19 §22.5.3.1 (and 22.5.3.2), §22.7.2.1.
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `vc-cap`:
- **Before:**
  ```js
    const Vc_c=8*lam_s*lam*Math.cbrt(Math.max(rho_w,1e-9))*rt*bw*d/1000;
  ```
- **After:**
  ```js
    const Vc_c=8*lam_s*lam*Math.cbrt(Math.max(rho_w,1e-9))*Math.min(rt,100)*bw*d/1000;  /* 22.5.3.1: sqrt(f'c) <= 100 psi without Av,min */
  ```
  Edit `tor-cap`:
- **Before:**
  ```js
    const Tth=1.0*lam*rt*(Acp*Acp/pcp)/1000;         /* k-in, 22.7.4.1 */
    const Tcr=4.0*lam*rt*(Acp*Acp/pcp)/1000;         /* k-in, 22.7.5.1 */
  ```
- **After:**
  ```js
    const rtT=Math.min(rt,100);                      /* 22.7.2.1: sqrt(f'c) <= 100 psi for Tth, Tcr */
    const Tth=1.0*lam*rtT*(Acp*Acp/pcp)/1000;        /* k-in, 22.7.4.1 */
    const Tcr=4.0*lam*rtT*(Acp*Acp/pcp)/1000;        /* k-in, 22.7.5.1 */
  ```
  Edit `rep-vcc`:
- **Before:**
  ```js
            `V_c = 8\\lambda_s\\lambda(\\rho_w)^{1/3}\\sqrt{f'_c}\\,b_w d = 8(${fmt(sh.lam_s,3)})(${fmt(S.mat.lambda,2)})(${fmt(sh.rho_w,5)})^{1/3}\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}
  ```
- **After:**
  ```js
            `V_c = 8\\lambda_s\\lambda(\\rho_w)^{1/3}\\sqrt{f'_c}\\,b_w d = 8(${fmt(sh.lam_s,3)})(${fmt(S.mat.lambda,2)})(${fmt(sh.rho_w,5)})^{1/3}${sqrtfc_psi(fc)>100?"(100\\text{ psi, max per 22.5.3.1})":"\\sqrt{"+fmt(fc*1000,0)+"\\text{ psi}}"}
  ```
  Edit `rep-tth`:
- **Before:**
  ```js
        `T_{th} = ${fmt(S.mat.lambda,2)}\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}\\left(
  ```
- **After:**
  ```js
        `T_{th} = ${fmt(S.mat.lambda,2)}${sqrtfc_psi(fc)>100?"(100\\text{ psi, max per 22.7.2.1})":"\\sqrt{"+fmt(fc*1000,0)+"\\text{ psi}}"}\\left(
  ```
- **Check case:** ACI, b = 12, h = 24, 3 #8 at d = 21.5, f'c = 12 ksi (√f'c = 109.5 psi), no stirrups, Vu = 20: Vc_c 37.73 → **34.44 kip** (×100/109.5), φVn 28.30 → 25.83. With Av ≥ Av,min: Vc = 55.21 kip unchanged. Torsion (Acp = 288 in², pcp = 72 in.): Tth 10.52 → **9.60 k-ft**, Tcr 42.07 → **38.40 k-ft**. f'c ≤ 10 ksi: unchanged.
- **How verified:** jsdom runs of `shear()`/`torsion()` before/after.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F7. ACI: fyt ≤ 60 ksi for shear and torsion design   [calc change] [more conservative when fyt > 60 ksi is entered]
- **Where:** new helper `fytDesign()` (after `sqrtfc_psi`), used in `shear()`, `torsion()`, `detailing()`, `computeAll()` (shared stirrup), `workShear()`, `workTorsion()`; new validation warning. Anchor: `function fytDesign()`
- **Problem:** A user entering fyt = 80 ksi got Vs, Tn and Av,min computed with 80 ksi.
- **Governing provision:** ACI 318-19 Table 20.2.2.4(a) (deformed bars, shear and torsion: 60 ksi). AASHTO path unchanged (see open items).
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `fyt-helper`:
- **Before:**
  ```js
  function sqrtfc_psi(fc){ return Math.sqrt(fc*1000); }
  ```
- **After:**
  ```js
  function sqrtfc_psi(fc){ return Math.sqrt(fc*1000); }
  /* ACI 318-19 Table 20.2.2.4(a): fyt used for shear and torsion design <= 60 ksi (deformed bars).
     AASHTO: input value used as entered. */
  function fytDesign(){ return S.code==='ACI' ? Math.min(S.mat.fyt,60) : S.mat.fyt; }
  ```
  Edit `shear-hdr`:
- **Before:**
  ```js
  function shear(F,Mu,Vu,sOv){
    const {bw,h}=S.sec, fc=S.mat.fc, fy=S.mat.fy, fyt=S.mat.fyt, lam=S.mat.lambda;
  ```
- **After:**
  ```js
  function shear(F,Mu,Vu,sOv){
    const {bw,h}=S.sec, fc=S.mat.fc, fy=S.mat.fy, fyt=fytDesign(), lam=S.mat.lambda;
  ```
  Edit `tor-hdr`:
- **Before:**
  ```js
    if(!S.tor.present || S.code!=='ACI') return null;
    const {bw,h}=S.sec, fc=S.mat.fc, fy=S.mat.fy, fyt=S.mat.fyt, lam=S.mat.lambda;
  ```
- **After:**
  ```js
    if(!S.tor.present || S.code!=='ACI') return null;
    const {bw,h}=S.sec, fc=S.mat.fc, fy=S.mat.fy, fyt=fytDesign(), lam=S.mat.lambda;
  ```
  Edit `det-hdr`:
- **Before:**
  ```js
    const {bw,h}=S.sec, fc=S.mat.fc, fy=S.mat.fy, fyt=S.mat.fyt, dagg=S.mat.dagg;
  ```
- **After:**
  ```js
    const {bw,h}=S.sec, fc=S.mat.fc, fy=S.mat.fy, fyt=fytDesign(), dagg=S.mat.dagg;
  ```
  Edit `share-fyt`:
- **Before:**
  ```js
        const Vs_left=av_left*S.mat.fyt*sh.d;
  ```
- **After:**
  ```js
        const Vs_left=av_left*fytDesign()*sh.d;
  ```
  Edit `val-fyt`:
- **Before:**
  ```js
    if(fy>75 && S.code==='AASHTO') W.push({code:"AASHTO 5.4.3.1",msg:`f_y = ${fmt(fy)} ksi exceeds the 75 ksi AASHTO limit for most applications.`});
  ```
- **After:**
  ```js
    if(fy>75 && S.code==='AASHTO') W.push({code:"AASHTO 5.4.3.1",msg:`f_y = ${fmt(fy)} ksi exceeds the 75 ksi AASHTO limit for most applications.`});
    if(S.mat.fyt>60 && S.code==='ACI') W.push({code:"ACI 20.2.2.4",msg:`f_yt = ${fmt(S.mat.fyt)} ksi exceeds 60 ksi. Shear and torsion are computed with f_yt = 60 ksi (ACI Table 20.2.2.4(a)).`});
  ```
  Edit `rep-sh-hdr`:
- **Before:**
  ```js
    const sh=r.sh, fc=S.mat.fc, bw=S.sec.bw, fyt=S.mat.fyt;
  ```
- **After:**
  ```js
    const sh=r.sh, fc=S.mat.fc, bw=S.sec.bw, fyt=fytDesign();
  ```
  Edit `rep-tor-hdr`:
- **Before:**
  ```js
    const fc=S.mat.fc, fy=S.mat.fy, fyt=S.mat.fyt, bw=S.sec.bw, h=S.sec.h, cc=S.cover.cc, ds=stirDia();
  ```
- **After:**
  ```js
    const fc=S.mat.fc, fy=S.mat.fy, fyt=fytDesign(), bw=S.sec.bw, h=S.sec.h, cc=S.cover.cc, ds=stirDia();
  ```
  Edit `rep-tor-fyt1`:
- **Before:**
  ```js
  (${fmt(S.mat.fyt)}\\text{ ksi})(${fmt(T.cot,3)})
  ```
- **After:**
  ```js
  (${fmt(fyt)}\\text{ ksi})(${fmt(T.cot,3)})
  ```
  Edit `rep-tor-fyt2`:
- **Before:**
  ```js
  (${fmt(S.mat.fyt)}\\text{ ksi})(${fmt(r.sh.d)}
  ```
- **After:**
  ```js
  (${fmt(fyt)}\\text{ ksi})(${fmt(r.sh.d)}
  ```
- **Check case:** ACI, b = 12, d = 21, f'c = 4, #4 2-leg @ 8 in. (Av = 0.40), fyt = 80: Vs = 0.40·80·21/8 = 84.0 → 0.40·60·21/8 = **63.0 kip**; φVn 86.91 → **71.16 kip**; (Av/s)min = max(0.75√4000·12/fyt, 50·12/fyt) 0.0075 → 0.0100 in²/in. Validation shows "f_yt = 80 ksi exceeds 60 ksi…". fyt ≤ 60: unchanged.
- **How verified:** jsdom runs before/after.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F8. Torsion: 25·bw/fyt (in.-lb) replaces the SI coefficient 0.175; label corrected; shown as information   [bug fix (units) / display] [no pass/fail change in practice]
- **Where:** `torsion()` `AtsFloor` (≈ line 719) and detailing check `dTorAts` (≈ line 1097). Anchor: `const AtsFloor=0.175*bw/(fyt*1000);`
- **Problem:** 0.175·bw/fyt is the SI form (MPa, mm); with fyt in psi it was ~143× too small, so the check could never fail. It was labelled "ACI 9.6.4.2". In 318-19 the 25bw/fyt term only appears inside 9.6.4.3(b) for Al,min (lesser of (a) and (b)); it is not a stand-alone minimum on At/s. The row is therefore shown for information (N/A in pass/fail) rather than turned into a new failure mode. (The tool's Al,min uses expression (a) only, which is conservative.)
- **Governing provision:** ACI 318-19 §9.6.4.3(b).
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `tor-ats`:
- **Before:**
  ```js
    const AtsFloor=0.175*bw/(fyt*1000);          /* ACI 9.6.4.2 floor on A_t/s */
  ```
- **After:**
  ```js
    const AtsFloor=25*bw/(fyt*1000);             /* 25 b_w/f_yt (f_yt in psi): term of ACI 9.6.4.3(b). Was the SI coefficient 0.175. */
  ```
  Edit `det-ats`:
- **Before:**
  ```js
      add("dTorAts","Minimum A_t/s for torsion","ACI 9.6.4.2",
        tor.At_s,tor.AtsFloor,"\\ge","in\u00b2/in",tor.AtsFloorOK,
        [["\\left(\\dfrac{A_t}{s}\\right)_{min}=\\dfrac{0.175\\,b_w}{f_{yt}}",
          `\\left(\\dfrac{A_t}{s}\\right)_{min}=\\dfrac{0.175(${fmt(bw)}\\text{ in})}{${fmt(fyt*1000,0)}\\text{ psi}}=${fmt(tor.AtsFloor,6)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`,
          "Floor on the transverse torsion steel used in Eq. 9.6.4.3."]]);
  ```
- **After:**
  ```js
      /* 25 b_w/f_yt (in.-lb units) appears in ACI 318-19 only inside 9.6.4.3(b) for A_l,min (lesser of (a), (b)).
         It is not a separate minimum on A_t/s, so it is shown for information (N/A in pass/fail). */
      add("dTorAts","A_t/s vs 25b_w/f_yt (information)","ACI 9.6.4.3(b)",
        tor.At_s,tor.AtsFloor,"\\ge","in\u00b2/in",tor.AtsFloorOK,
        [["\\dfrac{25\\,b_w}{f_{yt}}",
          `\\dfrac{25(${fmt(bw)}\\text{ in})}{${fmt(fyt*1000,0)}\\text{ psi}}=${fmt(tor.AtsFloor,6)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`,
          "Term of 9.6.4.3(b). The tool conservatively uses expression (a) for A_\u2113,min."]],
        true,
        "Information only (not a stand-alone requirement in ACI 318-19): A_t/s = "+fmt(tor.At_s,5)+(tor.AtsFloorOK?" \u2265 ":" < ")+"25b_w/f_yt = "+fmt(tor.AtsFloor,5)+" in\u00b2/in. The term enters 9.6.4.3(b) for A_\u2113,min; the tool conservatively uses expression (a).");
  ```
- **Check case:** bw = 12, fyt = 60 ksi: before 0.175·12/60,000 = 0.0000350 in²/in; after 25·12/60,000 = **0.00500 in²/in**. #4 single leg @ 8 in.: At/s = 0.025 ≥ 0.005 (info row says ≥). Before: always PASS; after: N/A (information).
- **How verified:** jsdom runs of `torsion()` before/after; Detailing tab renders the info text.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F9. AASHTO minimum reinforcement: γ3 selectable by bar specification (default 0.67)   [calc change (new input)] [no change at default 0.67; more conservative for A706 (0.75) / A615 Gr 75 (0.76)]
- **Where:** `defaultState()` (`mat.gamma3`), Materials input (AASHTO only), `allChecks()` (≈ line 1869), Serviceability tab (≈ line 2713). Anchor: `Math.min(0.67*1.6*g.svc.Mcr`
- **Problem:** γ3 was hardcoded at 0.67 (A615 Gr 60).
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 5.6.3.3 (γ3 = 0.67 A615 Gr 60; 0.75 A706 Gr 60; 0.76 A615 Gr 75).
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `state-gamma3`:
- **Before:**
  ```js
      mat:{fc:4,fy:60,fyt:60,dagg:1.0,lambda:1.0},
  ```
- **After:**
  ```js
      mat:{fc:4,fy:60,fyt:60,dagg:1.0,lambda:1.0,gamma3:0.67},
  ```
  Edit `in-gamma3`:
- **Before:**
  ```js
      fRow(b,"λ (lightweight)",numIn(()=>S.mat.lambda,v=>S.mat.lambda=v,"0.05","lam"),"");
  ```
- **After:**
  ```js
      fRow(b,"λ (lightweight)",numIn(()=>S.mat.lambda,v=>S.mat.lambda=v,"0.05","lam"),"");
      if(S.code==='AASHTO') fRow(b,"γ₃ (bar spec., 5.6.3.3)",selIn(["0.67","0.75","0.76"],()=>String(S.mat.gamma3),v=>S.mat.gamma3=+v,
        o=>o==="0.67"?"0.67 — A615 Gr 60":(o==="0.75"?"0.75 — A706 Gr 60":"0.76 — A615 Gr 75"),o=>o,"gamma3"),"");
  ```
  Edit `sum-gamma3`:
- **Before:**
  ```js
        const need=Math.min(0.67*1.6*g.svc.Mcr,Math.abs(g.Mu)>0?1.33*Math.abs(g.Mu):Infinity);
  ```
- **After:**
  ```js
        const need=Math.min((S.mat.gamma3||0.67)*1.6*g.svc.Mcr,Math.abs(g.Mu)>0?1.33*Math.abs(g.Mu):Infinity);
  ```
  Edit `svc-gamma3`:
- **Before:**
  ```js
        const g1=1.6, g3=0.67;   /* flexural cracking variability; A615 ratio (5.6.3.3) */
  ```
- **After:**
  ```js
        const g1=1.6, g3=(S.mat.gamma3||0.67);   /* flexural cracking variability; gamma3 by bar specification (5.6.3.3) */
  ```
  Edit `svc-gamma3-var`:
- **Before:**
  ```js
                ["\\gamma_3","Ratio of yield to ultimate (ASTM A615)","0.67",""],
  ```
- **After:**
  ```js
                ["\\gamma_3","Ratio of yield to ultimate (by bar specification)",fmt(g3,2),""],
  ```
- **Check case:** AASHTO, b = 12, h = 24, 2 #5, Mu = 100 k-ft: Mcr = 46.08 k-ft, φMn = 59.24. γ3 = 0.67: need = min(0.67·1.6·46.08, 1.33·100) = 49.40 → D/C **0.834** (before and after). γ3 = 0.75: need = 55.30 → D/C **0.933**. Older saved projects have no `gamma3`; `mergeState` fills the default 0.67.
- **How verified:** jsdom: `allChecks()` "Minimum reinforcement" D/C.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

### F10. ASD bridge: send d and As for both moment senses; ASD tab uses the one matching its own moment sense   [bug fix] [result change in the ASD tab when the governing LRFD combo's sense differs from the ASD tab's sense]
- **Where:** Capacity tab suite-bridge script `derive()` (≈ line 3979); ASD tab `compute()`, message handler and "From Beam Capacity" table. Anchor: `d_eff:   (F && isFinite(F.dCent))`
- **Problem:** The bridge sent d and As of the governing LRFD combination. If that combination was hogging, the ASD tab (positive moment by default) rated the section with the top steel and a depth measured from the bottom.
- **Governing provision:** n/a
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `bridge`:
- **Before:**
  ```js
          d_eff:   (F && isFinite(F.dCent)) ? +F.dCent.toFixed(2) : '',
          as:      (F && isFinite(F.As))    ? +F.As.toFixed(2)    : '',
  ```
- **After:**
  ```js
          d_eff:   (F && isFinite(F.dCent)) ? +F.dCent.toFixed(2) : '',
          as:      (F && isFinite(F.As))    ? +F.As.toFixed(2)    : '',
          /* both senses, so the ASD tab can use the one matching its own moment sense */
          d_pos:   (cc && cc.both && isFinite(cc.both.pos.F.dCent)) ? +cc.both.pos.F.dCent.toFixed(2) : '',
          as_pos:  (cc && cc.both && isFinite(cc.both.pos.F.As))    ? +cc.both.pos.F.As.toFixed(2)    : '',
          d_neg:   (cc && cc.both && isFinite(cc.both.neg.F.dCent)) ? +cc.both.neg.F.dCent.toFixed(2) : '',
          as_neg:  (cc && cc.both && isFinite(cc.both.neg.F.As))    ? +cc.both.neg.F.As.toFixed(2)    : '',
  ```
  Edit `bridge-recv`:
- **Before:**
  ```js
      const map={fc:'fc',fy:'fy',b_eff:'b_eff',h_f:'h_f',b_w:'b_w',h_total:'h_total',d_eff:'d_eff',as:'as'};
  ```
- **After:**
  ```js
      const map={fc:'fc',fy:'fy',b_eff:'b_eff',h_f:'h_f',b_w:'b_w',h_total:'h_total',d_eff:'d_eff',as:'as',
                 d_pos:'d_pos',as_pos:'as_pos',d_neg:'d_neg',as_neg:'as_neg'};
  ```
  Edit `compute-sense`:
- **Before:**
  ```js
    const d=Math.max(0.01,+I.d_eff||1), h=+I.h_total||0, As=Math.max(0,+I.as||0);
    const isPos = M.momentType==='pos';
  ```
- **After:**
  ```js
    const isPos = M.momentType==='pos';
    /* The Capacity tab sends d and A_s for BOTH senses (d_pos/as_pos, d_neg/as_neg); use the pair that
       matches this tab's moment sense. Fall back to the single d_eff/as (older state or no live values). */
    const dS=isPos?I.d_pos:I.d_neg, aS=isPos?I.as_pos:I.as_neg;
    const bySense=(typeof dS==='number' && isFinite(dS) && typeof aS==='number' && isFinite(aS));
    const d=Math.max(0.01,+(bySense?dS:I.d_eff)||1), h=+I.h_total||0, As=Math.max(0,+(bySense?aS:I.as)||0);
  ```
  Edit `echo-sense`:
- **Before:**
  ```js
        ["d","Effective depth",fmt(I.d_eff),"in"],
        ["A_s","Tension steel area",fmt(I.as),"in²"]
  ```
- **After:**
  ```js
        ["d","Effective depth"+(typeof I.d_pos==='number'?(S.mode.momentType==='pos'?" (+M)":" (−M)"):""),fmt(typeof I.d_pos==='number'?(S.mode.momentType==='pos'?I.d_pos:I.d_neg):I.d_eff),"in"],
        ["A_s","Tension steel area"+(typeof I.as_pos==='number'?(S.mode.momentType==='pos'?" (+M)":" (−M)"):""),fmt(typeof I.as_pos==='number'?(S.mode.momentType==='pos'?I.as_pos:I.as_neg):I.as),"in²"]
  ```
- **Check case:** Default section with 4 #8 bottom, 2 #5 top, one combination Mu = −60 k-ft: payload before {d_eff: 15.19, as: 0.62} (top steel) → ASD +M used d = 15.19, As = 0.62. After: payload adds {d_pos: 15.00, as_pos: 3.16, d_neg: 15.19, as_neg: 0.62}; ASD +M uses 15.00 / 3.16 and −M uses 15.19 / 0.62. Old payload without the new keys (or an older saved ASD state): falls back to d_eff/as as before. Example in the ASD tab (T-beam 90/7/14, f'c 3,000, Gr 40): −M with d_neg = 29.0, As_neg = 3.10 → M_inv 134.4 k-ft (before, it used the +M steel 8.00 → 216.2).
- **How verified:** jsdom: postMessage payload captured from the Capacity frame; ASD frame driven with MessageEvents.
- **Other copies of this code:** none known (the Beam Capacity app exists only in this file).

**ASD tab**

### F11. ASD tab: allowable stresses tied to f'c and fy (auto, per-field override)   [calc change] [LESS conservative for Gr 60 and for f'c > 3,000 psi; default results unchanged]
- **Where:** ASD tab: new `autoAllow()`, `applyAutoAllow()`, `allowTag()` (after `lsSet`), `defaultState().allow.ovr`, `mergeState()` migration, Allowable Stresses inputs, `compute()`, `refresh()`. Anchor: `function autoAllow(fc,fy)`
- **Problem:** Same engine and issue as the standalone `Concrete Beam ASD.html`: allowables stayed at 1200/20000/1900/28000 psi regardless of the f'c/fy inherited from the Capacity tab.
- **Governing provision:** AASHTO Standard Specifications 17th Ed. (2002) Art. 8.15.2.1.1, 8.15.2.2; MBE Art. 6B.6.2.3. Operating fc stays the input (MassDOT 1,900 psi).
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `helpers`:
- **Before:**
  ```js
  function lsSet(k,v){ try{localStorage.setItem(k,v);return true;}catch(e){return false;} }
  ```
- **After:**
  ```js
  function lsSet(k,v){ try{localStorage.setItem(k,v);return true;}catch(e){return false;} }
  /* Allowable stresses tied to f'c / fy (psi), auto unless the user overrides a field.
     Inventory fc = 0.40 f'c (AASHTO Std. Spec. 8.15.2.1.1). fs: inventory 20,000 psi Gr 40/50,
     24,000 psi Gr 60 (8.15.2.2); operating 28,000 psi Gr 40, 36,000 psi Gr 60 (MBE 6B.6.2.3).
     Other grades: no rule, value stays as entered. Operating fc is never auto (MassDOT value). */
  const AUTO_ALLOW=["fc_inv","fs_inv","fs_op"];
  function autoAllow(fc,fy){
    return {fc_inv: fc>0 ? +(0.40*fc).toFixed(1) : null,
            fs_inv: (fy===40000||fy===50000)?20000:(fy===60000?24000:null),
            fs_op:  fy===40000?28000:(fy===60000?36000:null)};
  }
  function applyAutoAllow(){
    const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0);
    if(!S.allow.ovr) S.allow.ovr={fc_inv:false,fs_inv:false,fs_op:false};
    AUTO_ALLOW.forEach(k=>{ if(!S.allow.ovr[k] && a[k]!==null) S.allow[k]=a[k]; });
    return a;
  }
  function allowTag(k){ const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0);
    return S.allow.ovr&&S.allow.ovr[k] ? " (override)" : (a[k]!==null ? " (auto)" : " (input, no grade rule)"); }
  ```
  Edit `default-allow`:
- **Before:**
  ```js
      allow:{fc_inv:1200, fs_inv:20000, fc_op:1900, fs_op:28000},
  ```
- **After:**
  ```js
      allow:{fc_inv:1200, fs_inv:20000, fc_op:1900, fs_op:28000, ovr:{fc_inv:false,fs_inv:false,fs_op:false}},
  ```
  Edit `merge`:
- **Before:**
  ```js
    ["proj","mode","allow","loads","inherit","ui"].forEach(k=>{ S[k]={...d[k],...(st[k]||{})}; });
    if(!S.ui.collapse) S.ui.collapse={};
  ```
- **After:**
  ```js
    ["proj","mode","allow","loads","inherit","ui"].forEach(k=>{ S[k]={...d[k],...(st[k]||{})}; });
    if(!S.ui.collapse) S.ui.collapse={};
    /* Older saves have no override flags: keep any saved allowable that differs from the f'c/fy-based
       value as an override, so saved data is not silently replaced. */
    const so=st.allow&&st.allow.ovr;
    if(so && typeof so==="object") S.allow.ovr={fc_inv:!!so.fc_inv,fs_inv:!!so.fs_inv,fs_op:!!so.fs_op};
    else { const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0); S.allow.ovr={};
      AUTO_ALLOW.forEach(k=>{ S.allow.ovr[k]=!!(st.allow && st.allow[k]!==undefined && a[k]!==null && +st.allow[k]!==a[k]); }); }
  ```
  Edit `allow-ui`:
- **Before:**
  ```js
      b.appendChild(el("div","note","AASHTO 8.15.2 service-level allowables. Defaults: f_c = 0.4 f'_c; "+
        "f_s per steel grade / rating level."));
      b.appendChild(el("div","grpMini","Inventory"));
      fRow(b,"Concrete, f_{c,inv}",numIn(()=>S.allow.fc_inv,v=>S.allow.fc_inv=v,"50","fcInv"),"psi");
      fRow(b,"Steel, f_{s,inv}",numIn(()=>S.allow.fs_inv,v=>S.allow.fs_inv=v,"500","fsInv"),"psi");
      b.appendChild(el("div","grpMini","Operating"));
      fRow(b,"Concrete, f_{c,op}",numIn(()=>S.allow.fc_op,v=>S.allow.fc_op=v,"50","fcOp"),"psi");
      fRow(b,"Steel, f_{s,op}",numIn(()=>S.allow.fs_op,v=>S.allow.fs_op=v,"500","fsOp"),"psi");
  ```
- **After:**
  ```js
      b.appendChild(el("div","note","AASHTO 8.15.2 service-level allowables, set automatically from f'_c and f_y (auto): "+
        "f_c,inv = 0.40 f'_c; f_s,inv = 20,000 psi (Gr 40/50) or 24,000 psi (Gr 60); f_s,op = 28,000 psi (Gr 40) or 36,000 psi (Gr 60, MBE 6B.6.2.3). "+
        "Typing a value overrides it. Operating f_c is always the entered value."));
      b.appendChild(el("div","grpMini","Inventory"));
      fRow(b,"Concrete, f_{c,inv}"+allowTag("fc_inv"),numIn(()=>S.allow.fc_inv,v=>{S.allow.fc_inv=v;S.allow.ovr.fc_inv=true;},"50","fcInv"),"psi");
      fRow(b,"Steel, f_{s,inv}"+allowTag("fs_inv"),numIn(()=>S.allow.fs_inv,v=>{S.allow.fs_inv=v;S.allow.ovr.fs_inv=true;},"500","fsInv"),"psi");
      b.appendChild(el("div","grpMini","Operating"));
      fRow(b,"Concrete, f_{c,op} (input)",numIn(()=>S.allow.fc_op,v=>S.allow.fc_op=v,"50","fcOp"),"psi");
      fRow(b,"Steel, f_{s,op}"+allowTag("fs_op"),numIn(()=>S.allow.fs_op,v=>{S.allow.fs_op=v;S.allow.ovr.fs_op=true;},"500","fsOp"),"psi");
      const rb=el("button",null,"↺ Recompute allowables from f′c / f_y"); rb.type="button";
      rb.style.cssText="font-size:11px;margin-top:6px;cursor:pointer";
      rb.addEventListener("click",()=>{ S.allow.ovr={fc_inv:false,fs_inv:false,fs_op:false}; refresh(); });
      b.appendChild(rb);
  ```
  Edit `compute`:
- **Before:**
  ```js
    const I=S.inherit, M=S.mode, A=S.allow, L=S.loads;
    const fc=Math.max(1,+I.fc||3000), fy=+I.fy||40000;
  ```
- **After:**
  ```js
    applyAutoAllow();
    const I=S.inherit, M=S.mode, A=S.allow, L=S.loads;
    const fc=Math.max(1,+I.fc||3000), fy=+I.fy||40000;
  ```
  Edit `refresh`:
- **Before:**
  ```js
  function refresh(){
    const st=captureUI();
  ```
- **After:**
  ```js
  function refresh(){
    applyAutoAllow();
    const st=captureUI();
  ```
- **Check case:** T-beam b_eff 90, hf 7, bw 14, d 28.5, As 8.00, M_DL 250, M_LL+I 400. Inherited f'c 3,000 / Gr 40: 1200/20000/1900/28000, M_inv 353.3, RF_inv 0.258 (unchanged). Inherited **f'c 4,000 / Gr 60:** before M_inv 354.7, M_op 496.6, RF_inv 0.262; after allowables 1600/24000/1900/36000 → M_inv **425.6**, M_op **638.4**, RF_inv **0.439**. Override: fs,inv typed 18000 stays 18000 when f'c changes. Saved state from before this change with inherit f'c 4,000/Gr 60 and allowables 1200/20000/28000 → kept as overrides (results identical to before; labels show "(override)"); saved state with the default allowables and f'c 3,000/Gr 40 → auto.
- **How verified:** jsdom: ASD frame loaded alone, Capacity payloads sent as MessageEvents, `CC` inspected; same numbers as the standalone ASD tool.
- **Other copies of this code:** `Concrete Beam ASD.html` (standalone, different code, same engine) — fixed separately in branch `claude/fix-concrete-asd`.

### F12. ASD tab: modular ratio n not less than 6   [calc change] [more conservative (only f'c > ≈ 8,560 psi)]
- **Where:** ASD tab `compute()` (≈ line 4584) and Analysis tab modular-ratio block. Anchor: `n=Math.max(1,Math.round(ES/Ec))`
- **Problem:** n had a floor of 1 instead of 6.
- **Governing provision:** AASHTO Standard Specifications 17th Ed. (2002) Art. 8.15.3.4.
- **Escaping:** this code sits inside `srcdoc="…"`, so in the file every `&` is written `&amp;` and every `"` is written `&quot;`. The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand. Line numbers are file lines (≈).
  Edit `n-floor`:
- **Before:**
  ```js
    const Ec=57000*Math.sqrt(fc), n=Math.max(1,Math.round(ES/Ec));
  ```
- **After:**
  ```js
    const Ec=57000*Math.sqrt(fc), n=Math.max(6,Math.round(ES/Ec));   /* Std. Spec. 8.15.3.4: nearest whole number, not less than 6 */
  ```
  Edit `n-disp`:
- **Before:**
  ```js
          "n = \\dfrac{E_s}{E_c} = \\dfrac{29{,}000{,}000}{"+grp(R.Ec)+"} = "+fmt(ES/R.Ec,2)+" \\Rightarrow "+R.n
  ```
- **After:**
  ```js
          "n = \\dfrac{E_s}{E_c} = \\dfrac{29{,}000{,}000}{"+grp(R.Ec)+"} = "+fmt(ES/R.Ec,2)+" \\Rightarrow "+R.n+(Math.round(ES/R.Ec)<6?"\\;(\\text{not less than 6, 8.15.3.4})":"")
  ```
- **Check case:** Inherited f'c 10,000 / Gr 40, same T-beam: n 5 → 6, M_inv 359.5 → 357.8 k-ft, RF_inv 0.274 → 0.269 (fc,inv now also auto 4,000 psi; steel governs).
- **How verified:** jsdom ASD frame runs.
- **Other copies of this code:** `Concrete Beam ASD.html` (standalone) — fixed separately in branch `claude/fix-concrete-asd`.

**Development & Splice tab** (mirror of the standalone ACI Rebar Development Length.html fixes)

Identical edits to branch claude/fix-rebar-dev (see fixlog/ACI Rebar Development Length.md). Suite line ≈ standalone line + 5048. After the edits, the un-escaped Dev srcdoc differs from the fixed standalone file only in the two pre-existing CSS hunks (layout and print).

### F13. AASHTO standard-hook lightweight factor: divide by λ instead of ×1.3   [calc change] [more conservative (lightweight only; normalweight unchanged)]
- **Where:** Dev tab srcdoc, function `calcHook` (≈ line 372 standalone) and `tabHookAASHTO` display (≈ line 895–906). Anchor: `const lw = inp.lightweight?1.3:1.0;`
- **Problem:** AASHTO hook lightweight factor was a fixed ×1.3 (the old pre-2017 lightweight factor). The current spec divides by the concrete density modification factor λ, as the tool already does for straight bars.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 5.10.8.2.4a (l_dh = l_hb × λrc·λcf / λ), λ per Art. 5.4.2.8. The tool's λ remains the fixed 0.75 checkbox (see open items).
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `hook-lw`:
- **Before:**
  ```
      const lw = inp.lightweight?1.3:1.0; // λ for lightweight hooks
  ```
- **After:**
  ```
      const lw = 1/f.lambda; // AASHTO 10th Ed. 5.10.8.2.4a: l_dh = l_hb·(λrc·λcf)/λ, λ per 5.4.2.8 (was fixed ×1.3)
  ```
  Edit `hook-tbl`:
- **Before:**
  ```
        ["\\lambda","Lightweight (1.3 if LW)",fmt(h.lw,1),"—"],
  ```
- **After:**
  ```
        ["\\lambda","Concrete density factor (divides; 0.75 if LW)",fmt(f.lambda,2),"—"],
  ```
  Edit `hook-note`:
- **Before:**
  ```
        <div class="vardef"><span class="s">λ = ${fmt(h.lw,1)}</span> — 1.3 for lightweight concrete, 1.0 normalweight.</div>`))
  ```
- **After:**
  ```
        <div class="vardef"><span class="s">λ = ${fmt(f.lambda,2)}</span> — Concrete density modification factor (§5.4.2.8). It <em>divides</em> the length, as for straight bars, so lightweight (0.75) lengthens it by 1/0.75 = 1.33; 1.0 normalweight.</div>`))
  ```
  Edit `hook-eq`:
- **Before:**
  ```
          "l_{dh} = l_{hb}\\,\\lambda_{cf}\\,\\lambda_{rc}\\,\\lambda"+(inp.useExcess?"\\,\\lambda_{er}":"")+" \\ge \\max(8d_b, 6\\text{ in})",
          `${fmt(h.lhb,2)}\\times ${fmt(h.cf,1)}\\times ${fmt(h.conf,1)}\\times ${fmt(h.lw,1)}${inp.useExcess?`\\times ${fmt(f.excess,3)}`:""}`,
  ```
- **After:**
  ```
          "l_{dh} = l_{hb}\\,\\dfrac{\\lambda_{cf}\\,\\lambda_{rc}"+(inp.useExcess?"\\,\\lambda_{er}":"")+"}{\\lambda} \\ge \\max(8d_b, 6\\text{ in})",
          `${fmt(h.lhb,2)}\\times\\dfrac{${fmt(h.cf,1)}\\times ${fmt(h.conf,1)}${inp.useExcess?`\\times ${fmt(f.excess,3)}`:""}}{${fmt(f.lambda,2)}}`,
  ```
- **Check case:** AASHTO, #8 (db = 1.000), fy = 60 ksi, f'c = 4 ksi, uncoated, unconfined, lightweight ticked (λ = 0.75): l_hb = 38.0·1.000·60/(60·√4) = 19.00 in. → before: 19.00 × 1.3 = **24.70 in.** → after: 19.00 / 0.75 = **25.33 in.** (+2.6%). #5: l_hb = 11.875 in. → before 15.44 in., after 15.83 in. Normalweight: 19.00 in. before and after.
- **How verified:** node: extracted `computeFactors`/`calcHook` from the file before and after and ran the case; jsdom render of the Hook tab (AASHTO, LW) shows 25.33 in.
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F14. ACI 25.4.2.2 check: Ktr ≥ 0.5db for fy ≥ 80 ksi bars spaced < 6 in. c-c   [robustness / new check] [no result change (new warning + dashboard row)]
- **Where:** Dev tab srcdoc, new function `ktrHSCheck` (≈ line 418), new optional input `barSpc` in panel D, `readInputs`, `validate`, `buildDashboard`, `applyState`. Anchor: `function ktrHSCheck(inp,f){`
- **Problem:** ACI 318-19 requires transverse reinforcement with Ktr ≥ 0.5db when fy ≥ 80,000 psi bars are spaced closer than 6 in. on center. The tool had no bar-spacing input and no check, only a generic "verify scope" notice.
- **Governing provision:** ACI 318-19 §25.4.2.2.
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `helpers`:
- **Before:**
  ```
  /* ---------- Splices ---------- */
  ```
- **After:**
  ```
  /* ---------- ACI 25.4.2.2: fy >= 80 ksi bars spaced < 6 in. c-c need Ktr >= 0.5db ---------- */
  function ktrHSCheck(inp,f){
    const relevant = !f.AASHTO && inp.fy>=80000;
    const known = inp.barSpc>0;
    const applies = relevant && known && inp.barSpc<6;
    const req = 0.5*f.db;
    return {relevant, known, applies, req, ok: !applies || f.Ktr>=req};
  }
  /* ---------- ACI 25.5.1.1: no lap splices for #14 / #18 bars (except compression to #11 and smaller, 25.5.5.3) ---------- */
  function lapProhibited(inp,f){ return !f.AASHTO && parseInt(inp.barSize)>=14; }
  
  /* ---------- Splices ---------- */
  ```
  Edit `read-barSpc`:
- **Before:**
  ```
      nBars:num('nBars'),               // number of bars developed along split plane
  ```
- **After:**
  ```
      nBars:num('nBars'),               // number of bars developed along split plane
      barSpc:num('barSpc'),             // c-c spacing of developed bars, in (ACI 25.4.2.2 check; optional, blank = unknown)
      psiRc:g('psiRc').value,           // ψr for compression development (ACI Table 25.4.9.3): "1.0" or "0.75"
  ```
  Edit `panel-barSpc`:
- **Before:**
  ```
      <div class="hint">Leave A<sub>tr</sub>=0 for no transverse steel (conservative). K<sub>tr</sub>=40A<sub>tr</sub>/(s·n).</div>`)}
  ```
- **After:**
  ```
      <div class="hint">Leave A<sub>tr</sub>=0 for no transverse steel (conservative). K<sub>tr</sub>=40A<sub>tr</sub>/(s·n).</div>
      <div class="field" style="margin-top:8px"><label>Developed bars c-c spacing <span class="unit">(in, optional)</span></label>
        <input id="barSpc" type="number" step="0.5" min="0" placeholder="for ACI 25.4.2.2 check (fy ≥ 80 ksi)"></div>`)}
  ```
  Edit `validate`:
- **Before:**
  ```
    if (inp.fy >= 80000) w.push(`f_y = ${fmt(inp.fy,0)} psi: high-strength reinforcement. Verify the member is within the scope of ${cite} for this grade.`);
  ```
- **After:**
  ```
    if (inp.fy >= 80000) w.push(`f_y = ${fmt(inp.fy,0)} psi: high-strength reinforcement. Verify the member is within the scope of ${cite} for this grade.`);
    if (!f.AASHTO && inp.fy >= 80000){
      const k = ktrHSCheck(inp,f);
      if (!k.known) w.push(`ACI 25.4.2.2: for f_y ≥ 80,000 psi bars spaced closer than 6 in. on center, K_tr ≥ 0.5d_b (${fmt(k.req,3)} in.) is required. Enter the developed-bar c-c spacing (panel D) to check this.`);
      else if (!k.ok) w.push(`ACI 25.4.2.2 NOT satisfied: f_y ≥ 80,000 psi bars at ${fmt(inp.barSpc,2)} in. on center (&lt; 6 in.) require K_tr ≥ 0.5d_b = ${fmt(k.req,3)} in.; provided K_tr = ${fmt(f.Ktr,3)} in. Add transverse reinforcement.`);
    }
    if (lapProhibited(inp,f)) w.push(`ACI 25.5.1.1: lap splices are not permitted for #${inp.barSize} bars. Use mechanical or welded splices. In compression, #14/#18 bars may be lap spliced only to #11 and smaller bars (25.5.5.3); the splice lengths shown for this bar size do not apply.`);
  ```
  Edit `dash-extra`:
- **Before:**
  ```
    if(inp.tensClass==="A"){
      checks.push({lbl:"Class A splice eligible", ok:e.eligible, val:e.known?(e.eligible?"yes":"no"):"unknown"});
    }
  ```
- **After:**
  ```
    if(inp.tensClass==="A"){
      checks.push({lbl:"Class A splice eligible", ok:e.eligible, val:e.known?(e.eligible?"yes":"no"):"unknown"});
    }
    const kHS = ktrHSCheck(inp,f);
    if(kHS.relevant){
      checks.push({lbl:"K_tr ≥ 0.5d_b (25.4.2.2)", ok:kHS.known && kHS.ok,
        val:!kHS.known?"spacing?":(kHS.applies?fmt(f.Ktr,2)+" / "+fmt(kHS.req,2):"s ≥ 6 in")});
    }
    if(lapProhibited(inp,f)){
      checks.push({lbl:"Lap splice permitted (25.5.1.1)", ok:false, val:"#"+inp.barSize+" N/P"});
    }
  ```
  Edit `apply`:
- **Before:**
  ```
    set('useExcess',inp.useExcess);set('asReq',inp.asReq);set('asProv',inp.asProv);set('pctSpliced',inp.pctSpliced);
  ```
- **After:**
  ```
    set('useExcess',inp.useExcess);set('asReq',inp.asReq);set('asProv',inp.asProv);set('pctSpliced',inp.pctSpliced);
    set('barSpc',inp.barSpc);set('psiRc',inp.psiRc);   // optional (added later); absent in older saved states
  ```
- **Check case:** ACI, #8, fy = 80,000 psi, f'c = 4,000 psi, cb = 1.5 in.: (a) spacing blank → notice "enter the developed-bar c-c spacing", dashboard `K_tr ≥ 0.5d_b` = CHK "spacing?"; (b) spacing 4 in., Atr = 0 → Ktr = 0 < 0.5·1.000 = 0.50 in. → notice "25.4.2.2 NOT satisfied", dashboard CHK 0.00 / 0.50; (c) spacing 4 in., Atr = 0.40, s = 6, n = 2 → Ktr = 40·0.40/(6·2) = 1.333 ≥ 0.50 → OK. l_d unchanged in all cases (72.73 in. with Ktr = 0; 43.64 in. with Ktr = 1.333).
- **How verified:** node (validate() warning counts before/after) and jsdom (dashboard text).
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F15. ACI 25.5.1.1: lap splices of #14/#18 flagged as not permitted   [robustness / new check] [no result change (warning; schedule shows N/P*)]
- **Where:** Dev tab srcdoc, new function `lapProhibited` (≈ line 426); `validate`; `tabTSplice`/`tabCSplice` banners; `tabBatch` cells and footnote; `buildDashboard`. Anchor: `function lapProhibited(inp,f)`
- **Problem:** The tool reported tension and compression lap-splice lengths for #14 and #18 bars, which ACI 318-19 does not permit (compression lap of #14/#18 to #11 and smaller only).
- **Governing provision:** ACI 318-19 §25.5.1.1 (exception §25.5.5.3; length §25.5.5.2). ACI mode only; AASHTO left unchanged (see open items).
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `validate`:
- **Before:**
  ```
    if (inp.fy >= 80000) w.push(`f_y = ${fmt(inp.fy,0)} psi: high-strength reinforcement. Verify the member is within the scope of ${cite} for this grade.`);
  ```
- **After:**
  ```
    if (inp.fy >= 80000) w.push(`f_y = ${fmt(inp.fy,0)} psi: high-strength reinforcement. Verify the member is within the scope of ${cite} for this grade.`);
    if (!f.AASHTO && inp.fy >= 80000){
      const k = ktrHSCheck(inp,f);
      if (!k.known) w.push(`ACI 25.4.2.2: for f_y ≥ 80,000 psi bars spaced closer than 6 in. on center, K_tr ≥ 0.5d_b (${fmt(k.req,3)} in.) is required. Enter the developed-bar c-c spacing (panel D) to check this.`);
      else if (!k.ok) w.push(`ACI 25.4.2.2 NOT satisfied: f_y ≥ 80,000 psi bars at ${fmt(inp.barSpc,2)} in. on center (&lt; 6 in.) require K_tr ≥ 0.5d_b = ${fmt(k.req,3)} in.; provided K_tr = ${fmt(f.Ktr,3)} in. Add transverse reinforcement.`);
    }
    if (lapProhibited(inp,f)) w.push(`ACI 25.5.1.1: lap splices are not permitted for #${inp.barSize} bars. Use mechanical or welded splices. In compression, #14/#18 bars may be lap spliced only to #11 and smaller bars (25.5.5.3); the splice lengths shown for this bar size do not apply.`);
  ```
  Edit `tsplice-banner`:
- **Before:**
  ```
    + classABlock(inp,f)
    + subsec("1. Base Development Length",ref, varTable([
  ```
- **After:**
  ```
    + (lapProhibited(inp,f)?`<div class="warnbox" style="border-left-color:var(--fail);background:var(--failbg)"><b style="color:var(--fail)">Lap splice NOT permitted (ACI 25.5.1.1).</b> #${inp.barSize} bars shall not be lap spliced in tension. Use a mechanical or welded splice. The length below is shown for reference only.</div>`:"")
    + classABlock(inp,f)
    + subsec("1. Base Development Length",ref, varTable([
  ```
  Edit `csplice-banner`:
- **Before:**
  ```
    + `<div class="narr">Compression lap splice length is a direct function of f_y and d_b. For f'c below 3,000 psi the
  ```
- **After:**
  ```
    + (lapProhibited(inp,f)?`<div class="warnbox" style="border-left-color:var(--fail);background:var(--failbg)"><b style="color:var(--fail)">Lap splice of #${inp.barSize} to #${inp.barSize} NOT permitted (ACI 25.5.1.1).</b> In compression, #14/#18 bars may be lap spliced only to #11 and smaller bars (25.5.5.3), with l_sc per 25.5.5.2 (larger of l_dc of the larger bar and l_sc of the smaller bar). The length below is shown for reference only.</div>`:"")
    + `<div class="narr">Compression lap splice length is a direct function of f_y and d_b. For f'c below 3,000 psi the
  ```
  Edit `sched-cells`:
- **Before:**
  ```
        <td class="num">${fmt(c.ldc,1)}</td><td class="num">${fmt(ts.lst,1)}</td>
        <td class="num">${fmt(cs.lsc,1)}</td></tr>`;
  ```
- **After:**
  ```
        <td class="num">${fmt(c.ldc,1)}</td><td class="num">${lapProhibited(bi,bf)?"N/P*":fmt(ts.lst,1)}</td>
        <td class="num">${lapProhibited(bi,bf)?"N/P*":fmt(cs.lsc,1)}</td></tr>`;
  ```
  Edit `sched-foot`:
- **Before:**
  ```
  "No excess-reinforcement reduction applied."}</div>`)
  ```
- **After:**
  ```
  "No excess-reinforcement reduction applied."}${f.AASHTO?"":" *N/P = lap splice not permitted for #14/#18 bars (ACI 25.5.1.1); in compression they may be lapped only to #11 and smaller bars (25.5.5.3)."}</div>`)
  ```
  Edit `dash-extra`:
- **Before:**
  ```
    if(inp.tensClass==="A"){
      checks.push({lbl:"Class A splice eligible", ok:e.eligible, val:e.known?(e.eligible?"yes":"no"):"unknown"});
    }
  ```
- **After:**
  ```
    if(inp.tensClass==="A"){
      checks.push({lbl:"Class A splice eligible", ok:e.eligible, val:e.known?(e.eligible?"yes":"no"):"unknown"});
    }
    const kHS = ktrHSCheck(inp,f);
    if(kHS.relevant){
      checks.push({lbl:"K_tr ≥ 0.5d_b (25.4.2.2)", ok:kHS.known && kHS.ok,
        val:!kHS.known?"spacing?":(kHS.applies?fmt(f.Ktr,2)+" / "+fmt(kHS.req,2):"s ≥ 6 in")});
    }
    if(lapProhibited(inp,f)){
      checks.push({lbl:"Lap splice permitted (25.5.1.1)", ok:false, val:"#"+inp.barSize+" N/P"});
    }
  ```
- **Check case:** ACI, #14, fy = 60 ksi, f'c = 4 ksi: lengths still computed (l_st = 176.75 in., l_sc = 50.79 in., unchanged) but: a validation notice cites 25.5.1.1; both splice tabs show a red "NOT permitted" banner; the schedule shows `N/P*` for #14 and #18 splice columns with a footnote; dashboard adds `Lap splice permitted (25.5.1.1)` = CHK. #11 and smaller: no change.
- **How verified:** node (warning count) and jsdom (schedule rows, banner, dashboard).
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F16. ACI compression development: add ψr (Table 25.4.9.3)   [calc change (new option)] [no result change at default ψr = 1.0; less conservative only when the user selects 0.75]
- **Where:** Dev tab srcdoc, new select `psiRc` in new collapsed panel E2; `readInputs`; `computeFactors` (`psiR_c`); `calcComp` ACI branch (≈ line 397); `tabComp` display; `applyState`. Anchor: `const a = (0.02*inp.fy`
- **Problem:** ACI 318-19 Eq. 25.4.9.2 includes ψr (0.75 for bars enclosed in spirals/ties/hoops per Table 25.4.9.3). The tool always used 1.0 (conservative).
- **Governing provision:** ACI 318-19 §25.4.9.2(a),(b) and Table 25.4.9.3.
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `read-barSpc`:
- **Before:**
  ```
      nBars:num('nBars'),               // number of bars developed along split plane
  ```
- **After:**
  ```
      nBars:num('nBars'),               // number of bars developed along split plane
      barSpc:num('barSpc'),             // c-c spacing of developed bars, in (ACI 25.4.2.2 check; optional, blank = unknown)
      psiRc:g('psiRc').value,           // ψr for compression development (ACI Table 25.4.9.3): "1.0" or "0.75"
  ```
  Edit `cf-psiRc`:
- **Before:**
  ```
    const psiC_h = Math.min(inp.fc/15000 + 0.6, 1.0);
  ```
- **After:**
  ```
    const psiC_h = Math.min(inp.fc/15000 + 0.6, 1.0);
    // ψr for compression development (ACI 318-19 25.4.9.2 / Table 25.4.9.3); 1.0 when not selected (old saved states)
    const psiR_c = AASHTO ? 1.0 : (parseFloat(inp.psiRc) || 1.0);
  ```
  Edit `cf-return`:
- **Before:**
  ```
            psiE_h,psiR,psiO,psiC_h,
  ```
- **After:**
  ```
            psiE_h,psiR,psiO,psiC_h,psiR_c,
  ```
  Edit `comp-aci`:
- **Before:**
  ```
      const a = (0.02*inp.fy)/(f.lambda*f.sqrtFc)*f.db;
      const b = 0.0003*inp.fy*f.db;
  ```
- **After:**
  ```
      const a = (0.02*inp.fy*f.psiR_c)/(f.lambda*f.sqrtFc)*f.db;   // ACI 25.4.9.2(a): fy·ψr/(50λ√f'c)·db
      const b = 0.0003*inp.fy*f.psiR_c*f.db;                        // ACI 25.4.9.2(b): 0.0003·fy·ψr·db
  ```
  Edit `panel-psiRc`:
- **Before:**
  ```
    ${panel("F","Splices",false,`
  ```
- **After:**
  ```
    ${panel("E2","Compression Development (&psi;<sub>r</sub>)",false,`
      <div class="field"><label>Confining Reinforcement (&psi;<sub>r</sub>, ACI Table 25.4.9.3)</label>
        <select id="psiRc">
          <option value="1.0" selected>Other (1.0)</option>
          <option value="0.75">Enclosed in spiral, circular tie (db≥1/4&quot;, pitch≤4&quot;), #4 ties or hoops @ ≤4&quot; c-c (0.75)</option>
        </select></div>
      <div class="hint">ACI only. AASHTO compression modifiers are not applied (conservative).</div>`)}
  
    ${panel("F","Splices",false,`
  ```
  Edit `comp-tbl`:
- **Before:**
  ```
    + subsec("1. Governing Expressions","§25.4.9.2", varTable([
        ["f_y","Yield strength",fmt(inp.fy,0),"psi"],
        ["\\lambda","Lightweight concrete",fmt(f.lambda,2),"—"],
  ```
- **After:**
  ```
    + subsec("1. Governing Expressions","§25.4.9.2", varTable([
        ["f_y","Yield strength",fmt(inp.fy,0),"psi"],
        ["\\psi_r","Confining reinforcement (Table 25.4.9.3)",fmt(f.psiR_c,2),"—"],
        ["\\lambda","Lightweight concrete",fmt(f.lambda,2),"—"],
  ```
  Edit `comp-eqa`:
- **Before:**
  ```
          "l_{dc,a} = \\dfrac{0.02\\,f_y}{\\lambda\\sqrt{f'_c}}\\,d_b",
          `\\dfrac{0.02\\times ${fmt(inp.fy,0)}}{${fmt(f.lambda,2)}\\times ${fmt(f.sqrtFc,1)}}\\times ${fmt(f.db,3)}`,
  ```
- **After:**
  ```
          "l_{dc,a} = \\dfrac{f_y\\,\\psi_r}{50\\,\\lambda\\sqrt{f'_c}}\\,d_b",
          `\\dfrac{${fmt(inp.fy,0)}\\times ${fmt(f.psiR_c,2)}}{50\\times ${fmt(f.lambda,2)}\\times ${fmt(f.sqrtFc,1)}}\\times ${fmt(f.db,3)}`,
  ```
  Edit `comp-eqb`:
- **Before:**
  ```
          "l_{dc,b} = 0.0003\\,f_y\\,d_b",
          `0.0003\\times ${fmt(inp.fy,0)}\\times ${fmt(f.db,3)}`,
  ```
- **After:**
  ```
          "l_{dc,b} = 0.0003\\,f_y\\,\\psi_r\\,d_b",
          `0.0003\\times ${fmt(inp.fy,0)}\\times ${fmt(f.psiR_c,2)}\\times ${fmt(f.db,3)}`,
  ```
  Edit `apply`:
- **Before:**
  ```
    set('useExcess',inp.useExcess);set('asReq',inp.asReq);set('asProv',inp.asProv);set('pctSpliced',inp.pctSpliced);
  ```
- **After:**
  ```
    set('useExcess',inp.useExcess);set('asReq',inp.asReq);set('asProv',inp.asProv);set('pctSpliced',inp.pctSpliced);
    set('barSpc',inp.barSpc);set('psiRc',inp.psiRc);   // optional (added later); absent in older saved states
  ```
- **Check case:** ACI, #8, fy = 60,000, f'c = 4,000 (√ = 63.25), λ = 1: ψr = 1.0 (default) → (a) 60,000·1.0/(50·63.25)·1.0 = 18.97 in., (b) 0.0003·60,000·1.0·1.0 = 18.00 → l_dc = **18.97 in.** before and after. ψr = 0.75 → (a) 14.23, (b) 13.50 → l_dc = **14.23 in.** #11 with ψr = 0.75: 26.75 → 20.07 in. AASHTO results unchanged (ψr applies to ACI only). Old saved states have no `psiRc`, so the select keeps its default 1.0.
- **How verified:** node before/after (default case identical; 0.75 case as above); jsdom compression tab shows 14.23 in.
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F17. ψo hook-location options: correct labels, remove duplicate 1.25 option   [display / bug fix] [no result change]
- **Where:** Dev tab srcdoc, `buildInputPanel`, select `hookLoc` (≈ line 535) and the ψo commentary in `tabHook`. Anchor: `<select id="hookLoc">`
- **Problem:** The 1.25 option read "Other, terminating inside column", which is backwards (terminating inside a column core with ≥ 2.5 in. side cover is the 1.0 case). Two options had `value="1.25"`, so a restored state always showed the first of them.
- **Governing provision:** ACI 318-19 Table 25.4.3.2 (ψo).
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `psiO-opts`:
- **Before:**
  ```
          <option value="1.0" selected>Confined / cover ≥2.5&quot; (1.0)</option>
          <option value="1.25">Other, terminating inside column (1.25)</option>
          <option value="1.25">Side cover &lt;2.5&quot; (1.25)</option>
  ```
- **After:**
  ```
          <option value="1.0" selected>Inside column/wall core w/ side cover ≥2.5&quot;, or side cover ≥6db (1.0)</option>
          <option value="1.25">Other, e.g. side cover &lt;2.5&quot; (1.25)</option>
  ```
  Edit `psiO-note`:
- **Before:**
  ```
  — Location. A hook near a free edge (side cover < 2.5 in) or terminating inside a column has less surrounding concrete to bear against, so it splits earlier and needs a 1.25 penalty. Well-covered hooks use 1.0.</div>
  ```
- **After:**
  ```
  — Location (Table 25.4.3.2, #11 and smaller). 1.0 where the hook terminates inside a column or structural-wall core with side cover normal to the plane of the hook ≥ 2.5 in., or where that side cover is ≥ 6d_b. All other cases (e.g. a hook near a free edge with side cover < 2.5 in.) have less concrete to bear against and use 1.25.</div>
  ```
- **Check case:** Saved value "1.0" → restores option 1 (1.0); saved "1.25" → restores option 2 (1.25) — previously restored the mislabelled option. Values unchanged, so l_dh is unchanged (ACI #8, fy 60, f'c 4, ψo = 1.25, ψr = 1.6: 29.90 in. before and after).
- **How verified:** jsdom: save/load round-trip with hookLoc = 1.25 restores selectedIndex 1.
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F18. Dashboard: always-true minimum-length checks shown as "min applied"   [display] [no result change]
- **Where:** Dev tab srcdoc, `buildDashboard` (≈ line 1106) and CSS `.check.info`. Anchor: `info:true, val:fmt(t.ld,1)`
- **Problem:** "Tension l_d ≥ 12 in", "Hook ≥ max(8db,6)", "l_dc ≥ 8" and the two splice ≥ 12 in. rows could never fail because the minimums are applied with Math.max. They looked like real checks.
- **Governing provision:** n/a
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `css-info`:
- **Before:**
  ```
  .check.fail{background:var(--failbg); border-color:#e6b6b6; color:var(--fail);}
  ```
- **After:**
  ```
  .check.fail{background:var(--failbg); border-color:#e6b6b6; color:var(--fail);}
  .check.info{background:#fff; border-color:var(--line2); color:var(--sub);}
  ```
  Edit `dash-rows`:
- **Before:**
  ```
      {lbl:"Tension l_d ≥ 12 in", ok:t.ld>=12, val:fmt(t.ld,1)+" in"},
      {lbl:"Hook l_dh ≥ max(8d_b,6)", ok:h.ldh>=Math.max(h.min1,6), val:fmt(h.ldh,1)+" in"},
      {lbl:"Comp. l_dc ≥ 8 in", ok:c.ldc>=8, val:fmt(c.ldc,1)+" in"},
      {lbl:"Tension splice ≥ 12 in", ok:ts.lst>=12, val:fmt(ts.lst,1)+" in"},
      {lbl:"Comp. splice ≥ 12 in", ok:cs.lsc>=12, val:fmt(cs.lsc,1)+" in"},
  ```
- **After:**
  ```
      // Display only: these minimums are applied with Math.max in the calcs, so they cannot fail.
      {lbl:"Tension l_d (12 in min applied)", info:true, val:fmt(t.ld,1)+" in"},
      {lbl:"Hook l_dh (8d_b / 6 in min applied)", info:true, val:fmt(h.ldh,1)+" in"},
      {lbl:"Comp. l_dc (8 in min applied)", info:true, val:fmt(c.ldc,1)+" in"},
      {lbl:"Tension splice (12 in min applied)", info:true, val:fmt(ts.lst,1)+" in"},
      {lbl:"Comp. splice (12 in min applied)", info:true, val:fmt(cs.lsc,1)+" in"},
  ```
  Edit `dash-render`:
- **Before:**
  ```
        <div class="check ${k.ok?"pass":"fail"}">
          <span class="lbl">${k.lbl}</span>
          <span class="st">${k.ok?"OK":"CHK"} <span class="val">${k.val}</span></span>
  ```
- **After:**
  ```
        <div class="check ${k.info?"info":(k.ok?"pass":"fail")}">
          <span class="lbl">${k.lbl}</span>
          <span class="st">${k.info?"":(k.ok?"OK":"CHK")} <span class="val">${k.val}</span></span>
  ```
- **Check case:** Default inputs: the five rows now read e.g. "Tension l_d (12 in min applied) 47.4 in" in a neutral tile with no OK/CHK.
- **How verified:** jsdom dashboard text.
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F19. localStorage.setItem wrapped in try/catch in saveProject/deleteProject   [robustness] [no result change]
- **Where:** Dev tab srcdoc, `saveProject`, `deleteProject` (≈ lines 1300–1325). Anchor: `localStorage.setItem(LS_PROJECTS,JSON.stringify(p));`
- **Problem:** setItem throws when storage is blocked or full; the exception escaped and the user got no message.
- **Governing provision:** n/a
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `save-try`:
- **Before:**
  ```
    p[name]=collectState();
    localStorage.setItem(LS_PROJECTS,JSON.stringify(p));
  ```
- **After:**
  ```
    p[name]=collectState();
    try{ localStorage.setItem(LS_PROJECTS,JSON.stringify(p)); }
    catch(e){ alert("Could not save: browser storage is blocked or full. Use Export JSON instead."); return; }
  ```
  Edit `del-try`:
- **Before:**
  ```
    localStorage.setItem(LS_PROJECTS,JSON.stringify(p)); refreshProjectList();
  ```
- **After:**
  ```
    try{ localStorage.setItem(LS_PROJECTS,JSON.stringify(p)); }
    catch(e){ alert("Could not delete: browser storage is blocked or full."); return; }
    refreshProjectList();
  ```
- **Check case:** Storage stubbed to throw: Save shows "Could not save … Use Export JSON instead."; Delete shows "Could not delete …". Keys and format unchanged.
- **How verified:** jsdom with a throwing localStorage stub.
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

### F20. Excess-reinforcement hint lists the code exclusions   [display] [no result change]
- **Where:** Dev tab srcdoc, panel D2 hint (≈ line 529). Anchor: `Reduces l_d by A<sub>s,req</sub>`
- **Problem:** The hint only said "Not permitted where full fy is required (seismic, etc.)". The tool cannot check location, so the user needs the full list.
- **Governing provision:** ACI 318-19 §25.4.10.2 (a)–(e); AASHTO LRFD 10th Ed. Art. 5.10.8.2.1c (λer).
- **Escaping:** in this file the code sits inside `srcdoc="…"`, so every `&` is written `&amp;` and every `"` is written `&quot;` (e.g. `&quot;1.25&quot;`, `&amp;lt;`). The Before/After text below is the un-escaped source; escape it the same way when re-applying by hand.
  Edit `excess-hint`:
- **Before:**
  ```
      <div class="hint">Reduces l_d by A<sub>s,req</sub>/A<sub>s,prov</sub>. Not permitted where full f<sub>y</sub> is required (seismic, etc.). Also drives Class A splice eligibility.</div>`)}
  ```
- **After:**
  ```
      <div class="hint">Reduces l_d by A<sub>s,req</sub>/A<sub>s,prov</sub>. The tool does not check where the bar is, so <b>do not tick this</b> if any of these apply &mdash; ACI 25.4.10.2: (a) at noncontinuous supports, (b) where anchorage or development for f<sub>y</sub> is required, (c) where bars are required to be continuous, (d) headed or mechanically anchored bars, (e) seismic-force-resisting systems in SDC D, E or F. AASHTO &lambda;<sub>er</sub> (5.10.8.2.1c): not where development for f<sub>y</sub> is specifically required or for seismic (5.11) detailing. Never applied to splices. Also drives Class A splice eligibility.</div>`)}
  ```
- **Check case:** Display only.
- **How verified:** jsdom render.
- **Other copies of this code:** `ACI Rebar Development Length.html` (standalone). The same edits, unescaped, are in branch `claude/fix-rebar-dev`.

## 2026-10-04 — Engineer decisions applied

### F21. Dev tab: its own autosave key `rcsuite.rebar_autosave_v1`, with one-time migration; projects key stays shared   [robustness / saved data] [no result change]
- **Where:** Dev tab srcdoc (`suite-frame-dev`), constants at the top of the main script (anchor `const LS_KEY = &quot;rcsuite.rebar_autosave_v1&quot;;` in the file, `const LS_KEY = "rcsuite.rebar_autosave_v1";` unescaped), and `init()` (anchor `// one-time migration: if this tab has no autosave of its own yet`). The `autosave()` function is unchanged; it writes to `LS_KEY`, which is now the new key.
- **Problem:** O2. The Dev tab and the standalone `ACI Rebar Development Length.html` shared the autosave key `rebar_aci_autosave_v1`. On Chromium `file://` they share one origin, so each tool's autosave overwrote the other's working state.
- **Decision (engineer):** give the embedded Dev tab its own autosave key. Keep `rebar_aci_projects_v1` shared, so saved projects remain visible in both tools.
- **Governing provision:** n/a (CLAUDE.md §5, saved data).
- **Before** (unescaped; in the file `"` is `&quot;`):
  ```js
  const LS_KEY = "rebar_aci_autosave_v1";
  const LS_PROJECTS = "rebar_aci_projects_v1";
  …
    // restore autosave
    let saved=null; try{saved=JSON.parse(localStorage.getItem(LS_KEY));}catch(e){}
  ```
- **After** (unescaped):
  ```js
  const LS_KEY = "rcsuite.rebar_autosave_v1";          // own autosave key for the suite's Dev tab (was shared with the standalone tool)
  const LS_KEY_OLD = "rebar_aci_autosave_v1";          // standalone ACI Rebar Development Length.html autosave; read once for migration, never written or deleted
  const LS_PROJECTS = "rebar_aci_projects_v1";
  …
    // one-time migration: if this tab has no autosave of its own yet, start from the old shared one (left in place)
    try{ if(localStorage.getItem(LS_KEY)===null){ const old=localStorage.getItem(LS_KEY_OLD); if(old!==null) localStorage.setItem(LS_KEY,old); } }catch(e){}
    // restore autosave
    let saved=null; try{saved=JSON.parse(localStorage.getItem(LS_KEY));}catch(e){}
  ```
  The added text has no `&` or `"`, so it needs no escaping inside the srcdoc. The two constant lines were escaped (`"` → `&quot;`). CRLF line endings were preserved.
- **Saved data / migration:** the old key `rebar_aci_autosave_v1` is read once and copied into the new key **only if the new key is absent**. The old key is never altered or deleted. The projects key `rebar_aci_projects_v1` is unchanged and shared.
- **Check case:**
  - Migration statement, run in node with a localStorage stub:
    - (A) only the old key `{"inp":{"barSize":"7"}}` → the new key is created with the same value; the old key is unchanged.
    - (B) both keys present (old #7, new #9) → nothing is copied; the new key stays #9.
    - (C) neither key → nothing is written.
    - (D) new key only → unchanged.
  - jsdom boot of the unescaped Dev srcdoc:
    - Old autosave #7 plus a project store → the tab opens with bar #7. After an edit to #5 and `autosave()`, the new key holds #5, while the old key still holds #7 and `rebar_aci_projects_v1` is untouched.
    - Both keys present (old #7, new #9) → the tab opens with #9.
- **How verified:** unescaped the Dev srcdoc and ran `node --check` on its inline script: OK. Ran the migration stub test and the jsdom boot test (scratch `w/cbc_mig.js`), with no page errors.
- **Other copies of this code:** the standalone `ACI Rebar Development Length.html` intentionally keeps the old key `rebar_aci_autosave_v1` (and the shared `rebar_aci_projects_v1`). It is not changed.

## 2026-10-04 — PR: claude/step1-group4 (PR #30: https://github.com/mlococo88/All-Structural/pull/30)
### S1. "← All tools" link and shared project info   [feature (no result change)]
- **Date / type:** 2026-10-04, feature (no result change).
- **Where:** Outer shell only: shell `<style>` (after `.suite-frame-wrap iframe{...}`), `#suite-nav` (after the "Development & Splice" tab button), and two new `<script>` blocks before the final `</body>`. **No srcdoc content was changed.**
- **Purpose:** link back to `tools.html` (`target="_top"`, hidden in print); "Use shared project info" / "Share project info" on the `bridgeSuite.v1.projectMeta` channel (`_schema:"bridge-project-meta"`, HANDOFF.md §4.1). Use reads with `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm listing every field that will be overwritten (old → new), writes only fields this tool has, never blanks a field when the shared value is empty, and skips a non-`YYYY-MM-DD` value for a date input.
- **Field mapping:** Beam Capacity and ASD tabs: `data-fkey="pg_Project"` → projectName; `pg_Project No.` → jobNo; `pg_Calculated By` → preparedBy; `pg_Checked By` → checkedBy; `pg_Date` (date input) → date. Development & Splice tab: projName, projNo, calcBy, chkBy, calcDate (date input), as in ACI Rebar Development Length.html. Not in this tool (sent as ""): bridgeId, client, location. Subject, Sheet and Checked Date are not mapped.
- **Governing provision:** none (no engineering change). Spec: HANDOFF.md §4.1 and §5.
- **Before / After** (exact; edits applied in this order, each anchor occurs once; line endings preserved):
  1.
     - Before:
  ```html
    .suite-frame-wrap iframe{width:100%;height:100%;border:0;display:block;background:#fff;}
  </style>
  ```
     - After:
  ```html
    .suite-frame-wrap iframe{width:100%;height:100%;border:0;display:block;background:#fff;}
    #suite-xfer{margin-left:auto;display:flex;align-items:center;gap:6px;padding-left:10px;}
    #suite-xfer .alltools{font-size:11.5px;color:#c7d4e4;text-decoration:none;white-space:nowrap;margin-right:4px;}
    #suite-xfer .alltools:hover{color:#fff;text-decoration:underline;}
    #suite-xfer button{font-size:11px;padding:3px 9px;border:1px solid rgba(255,255,255,.25);border-radius:4px;
      background:rgba(255,255,255,.06);color:#c7d4e4;cursor:pointer;white-space:nowrap;}
    #suite-xfer button:hover{background:rgba(255,255,255,.14);color:#fff;}
    @media print{#suite-xfer{display:none!important;}}
  </style>
  ```
  2.
     - Before:
  ```html
      <button class="suite-tab" id="suite-tab-dev" data-target="dev"><span class="dot"></span>Development &amp; Splice</button>
    </nav>
  ```
     - After:
  ```html
      <button class="suite-tab" id="suite-tab-dev" data-target="dev"><span class="dot"></span>Development &amp; Splice</button>
      <div id="suite-xfer">
        <a class="alltools" href="tools.html" target="_top">&larr; All tools</a>
        <button type="button" onclick="bxUseProjectInfo()" title="Fill the title blocks of all three tabs from the shared project info">Use shared project info</button>
        <button type="button" onclick="bxShareProjectInfo()" title="Share the title block of the active tab with the other tools">Share project info</button>
      </div>
    </nav>
  ```
  3. Final `</body>`.
     - Before:
  ```html
  </body>
  ```
     - After (the first `<script>` holds BridgeXfer v1 verbatim from HANDOFF.md §5, shown here as a placeholder comment):
  ```html
  <script>
  /* (BridgeXfer v1 verbatim from HANDOFF.md §5) */
  </script>
  <script>
  /* Shared project info (HANDOFF.md §4.1): "Use shared project info" / "Share project info".
     The title-block inputs live in the three embedded tabs (srcdoc iframes, which have this page's
     origin). The shell reads/writes those inputs directly through their normal input events; the
     embedded apps themselves are not modified. Share reads the active tab; Use writes every tab. */
  (function(){
    var PRODUCER='Concrete Beam Design Suite', FILE='Concrete Beam Capacity.html';
    var PG={projectName:'[data-fkey="pg_Project"]', jobNo:'[data-fkey="pg_Project No."]',
            preparedBy:'[data-fkey="pg_Calculated By"]', checkedBy:'[data-fkey="pg_Checked By"]', date:'[data-fkey="pg_Date"]'};
    var APPS=[
      {id:'capacity', name:'Beam Capacity',        frame:'suite-frame-capacity', map:PG},
      {id:'asd',      name:'ASD Beam Calcs',       frame:'suite-frame-asd',      map:PG},
      {id:'dev',      name:'Development & Splice', frame:'suite-frame-dev',
       map:{projectName:'#projName', jobNo:'#projNo', preparedBy:'#calcBy', checkedBy:'#chkBy', date:'#calcDate'}}];
    var KEYS=['projectName','bridgeId','jobNo','client','location','preparedBy','checkedBy','date'];
    var LBL={projectName:'Project name',bridgeId:'Bridge ID',jobNo:'Job no.',client:'Client',location:'Location',
             preparedBy:'Prepared by',checkedBy:'Checked by',date:'Date'};
    function doc(a){ try{ var fr=document.getElementById(a.frame); return fr ? fr.contentDocument : null; }catch(e){ return null; } }
    function fld(a,d,k){ try{ return (d && a.map[k]) ? d.querySelector(a.map[k]) : null; }catch(e){ return null; } }
    function active(){
      var t=document.querySelector('.suite-tab.active'), id=t ? t.getAttribute('data-target') : 'capacity';
      for(var i=0;i<APPS.length;i++) if(APPS[i].id===id) return APPS[i];
      return APPS[0];
    }
    window.bxShareProjectInfo=function(){
      var a=active(), d=doc(a);
      if(!d || !fld(a,d,'projectName')){ alert('Could not read the title block of the '+a.name+' tab. Wait for it to load, then try again.'); return; }
      var f={};
      KEYS.forEach(function(k){ var e=fld(a,d,k); f[k]=e ? String(e.value||'') : ''; });
      var r=BridgeXfer.publish('projectMeta',{_schema:'bridge-project-meta',fields:f},PRODUCER+' — '+a.name,FILE);
      alert(r.ok ? 'Project info from the '+a.name+' tab shared. Other tools can load it with "Use shared project info".' : r.error);
    };
    window.bxUseProjectInfo=function(){
      var r=BridgeXfer.read('projectMeta','bridge-project-meta',1);
      if(!r.ok){ alert('Shared project info: '+r.error); return; }
      var f=r.payload.fields||{}, ch=[], skip=[], lines=[];
      APPS.forEach(function(a){
        var d=doc(a); if(!d) return;
        KEYS.forEach(function(k){
          var e=fld(a,d,k), v=(f[k]==null) ? '' : String(f[k]);
          if(!e || v==='') return;   /* field not in this tab, or shared value empty: never blank a field */
          if(e.type==='date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)){ skip.push(a.name+' / '+LBL[k]+' ("'+v+'" is not a YYYY-MM-DD date)'); return; }
          if(e.value!==v){ ch.push({e:e,v:v}); lines.push('  '+a.name+' / '+LBL[k]+': "'+e.value+'" → "'+v+'"'); }
        });
      });
      var head='Shared project info from '+BridgeXfer.describe(r.payload);
      var sk=skip.length ? '\n\nSkipped: '+skip.join('; ') : '';
      if(!ch.length){ alert(head+'\n\nNothing to change: the matching fields already hold these values.'+sk); return; }
      if(!confirm(head+'\n\nThese fields will be overwritten:\n'+lines.join('\n')+sk+'\n\nContinue?')) return;
      ch.forEach(function(c){ c.e.value=c.v; c.e.dispatchEvent(new Event('input',{bubbles:true})); });
      /* let Beam Capacity re-send its project identity to the ASD tab over the existing bridge */
      try{ var cf=document.getElementById('suite-frame-capacity'); if(cf && cf.contentWindow) cf.contentWindow.postMessage({type:'requestShared'},'*'); }catch(e){}
    };
  })();
  </script>
  </body>
  ```
- **Behaviour notes:** **Design choice (logged as asked):** the buttons live in the shell, not inside the HTML-escaped srcdoc apps. srcdoc iframes have the shell's origin, so the shell reads and writes the tabs' title-block inputs directly and dispatches a bubbling `input` event, which runs each tab's own handler (`set(...)` + `autosave()` in Capacity/ASD; `render()` → autosave in Development & Splice). This avoids editing escaped code. **Share** reads the active tab. **Use** writes every tab that has the field (one confirm lists tab / field / old → new) and then posts the existing `{type:'requestShared'}` message to the Capacity tab, so the existing bridge re-sends the project identity to the ASD tab (the ASD tab inherits `proj` from Capacity). If a tab's document cannot be reached, it is skipped; Share then shows a message.
- **Saved data:** no existing key or format changed. New keys are only the HANDOFF channel keys `bridgeSuite.v1.projectMeta` and `bridgeSuite.v1.projectMeta.updatedAt`, written on "Share project info".
- **Check case:** n/a, no computed result changes. Hand check: open the tool, type a project name, click "Share project info"; open another tool, click "Use shared project info", accept the confirm; the name appears and survives a reload.
- **How verified:** Every plain inline script syntax-checked (Node `vm.Script`, same parser as `node --check`); BridgeXfer block compared byte-for-byte with HANDOFF.md §5; page loaded in jsdom (CDN scripts not loaded) before and after the change with no new errors; Share → Use exercised between tools with jsdom localStorage (ASCE7-16 → ACI Rebar, Steel Beam → Shear and Moment, Concrete Beam Capacity shell against stub tab documents), including cancel, empty shared values (field kept), a non-ISO date on a date input (skipped), an empty channel and a wrong `_schema` (refused). `git diff` shows no removed lines other than the ones listed under Before. No calculation code was touched.
- **Other copies of this code:** none (the embedded apps are untouched). BridgeXfer v1 is also in: ACI Rebar Development Length.html, ASCE7-16 Load Generator.html, Concrete Beam Capacity.html (shell), Steel Beam Design - AISC 15th.html, Shear and Moment Diagrams.html.

## 2026-10-09 — Input panel tabs (branch claude/tabs-concretebeamcapacity)
### T1. Input panels of all three sub-apps split into tabs   [UI only — no calculation change]
- **Date:** 2026-10-09. **Type:** UI only. No calculation change. Engineer's request (2026-10-09): "make sure they are all formatted with the input panel having tabs rather than one long scrolling input panel."
- **What:** each sub-app still builds its input sections exactly as before; a new function then **moves** the finished section nodes into one pane per tab (same approach as `Steel Beam Design - AISC 15th.html`). Nothing is rebuilt, so every id, `data-fkey`, handler and value is unchanged, and the sections keep their original document order and numbering. Capacity and ASD rebuild their input panel on every `refresh()`, so the move runs at the end of each `buildInput()`; the active tab is held in memory as well as in storage, so it survives the rebuild, and the existing `captureUI()`/`restoreUI()` keep the focus and caret while typing. The tab buttons carry a `data-fkey`, so `restoreUI()` also keeps keyboard focus on them. Sections that appear only in some modes keep doing so; a tab with no sections is hidden.

  **Beam Capacity** (`#suite-frame-capacity`; section numbers as shown for ACI, AASHTO renumbers them without gaps as before):

  | Tab | Sections |
  |---|---|
  | Section | 1. Section Geometry |
  | Materials & Cover | 2. Materials, 3. Cover & Exposure |
  | Reinforcement | 4. Reinforcement Layers, 5. Transverse Reinforcement |
  | Checks | 6. Torsion (ACI only; not built for AASHTO), 7. Crack Control |
  | Loads | 8. Load Combinations |
  | Assumptions | 9. Engineering Assumptions |

  **ASD Beam Calcs** (`#suite-frame-asd`). Tabs were added because the four cards are about 1,100 px tall in a 713 px panel at 1400×900 (the panel scrolls); with tabs each pane fits without scrolling.

  | Tab | Sections |
  |---|---|
  | Mode & Section | 1. Analysis Mode, 2. From Beam Capacity (moment sense selects which d and A_s are shown) |
  | Allowables | 3. Allowable Stresses |
  | Loads | 4. Applied Load Effects |

  **Development & Splice** (`#suite-frame-dev`): synced with `ACI Rebar Development Length.html` fix log T1 (PR #64). Same six tabs: Project (A) | Code & Material (B) | Tension (C, D, D2) | Hook & Comp. (E, E2) | Splices (F) | Assumptions & Save (G, H).

- **Tab strip:** sticky at the top of the scrolling input panel, wraps on narrow screens. Capacity and ASD strips reuse the look of each app's own output tab bar (`#tabBar`: slate buttons, rounded tops, active tab in the panel colour). ARIA `tablist`/`tab`/`tabpanel`; Left/Right/Up/Down (wrapping), Home, End.
- **Error marker (red dot):** Capacity: a `validate()` blocker that comes from an input (code "Geometry" → Section, except "Layer n depth d … falls outside the section" → Reinforcement; "Reinforcement" → Reinforcement; "Stirrups" → Reinforcement; "Loads" → Loads), or a number input the browser cannot parse. Warnings and notes set no dot. ASD: an `.errBox`/`.warnBox` inside a section (today only "No live values received yet" in From Beam Capacity), or an unparseable number input. Dev: as in the standalone (T1 there).
- **New storage keys (per browser; never in `S`, the autosave, saved projects or the JSON export):** `rcbeam_v2_inputTab_v1` (Capacity, prefix of `rcbeam_v2_auto` / `rcbeam_v2_projects`), `asd_v1_inputTab_v1` (ASD, prefix of `asd_v1_auto` / `asd_v1_projects`), `rebar_aci_inputTab_v1` (Dev; shared with the standalone ACI Rebar tool, as `rebar_aci_projects_v1` already is). All reads and writes are in try/catch with an in-memory fallback. No existing key or saved format changed.
- **Print:** unchanged. Capacity and ASD print `#printReport` (built from the outputs) and hide `#app` in print media; the Dev copy prints `#printroot` as before.
- **Escaping:** all code below sits inside `srcdoc="…"`. It is given un-escaped; when re-applying by hand write every `&` as `&amp;` and every `"` as `&quot;` (the blocks use single quotes, so in practice only `&&` → `&amp;&amp;` and the `&` in labels). `<` and `>` are left as-is, like the rest of the srcdoc. CRLF line endings kept. All changes are insertions; no existing line was changed or removed.
- **Where / Before / After — Beam Capacity** (restrict each search to the `suite-frame-capacity` srcdoc; each anchor occurs once there):
  1. CSS. Anchor (kept): `table.cbT button:hover{color:var(--red-600)}`. Insert after it:
  ```css
/* ---- input panel tabs (rcbInputTabs; UI only) ---- */
#rcbInTabs{position:sticky;top:-10px;z-index:12;display:flex;flex-wrap:wrap;gap:3px;margin:-10px -12px 6px;
  padding:7px 12px 0;background:var(--slate-100);border-bottom:1px solid var(--color-border)}
#rcbInTabs .rcbInTab{display:inline-flex;align-items:center;font-family:var(--font-ui);font-size:9pt;padding:5px 10px;
  cursor:pointer;border:1px solid var(--color-border);border-bottom:none;background:var(--slate-200);
  border-radius:5px 5px 0 0;color:#334155;position:relative;top:1px}
#rcbInTabs .rcbInTab:hover{background:#dde2e8}
#rcbInTabs .rcbInTab[aria-selected='true']{background:var(--color-bg);color:var(--ink);font-weight:600;
  border-bottom:1px solid var(--color-bg)}
#rcbInTabs .rcbInTab:focus-visible{outline:2px solid var(--blue-600);outline-offset:-2px}
.rcbInDot{display:none;width:7px;height:7px;border-radius:50%;background:var(--fail);margin-left:6px}
.rcbInTab.has-err .rcbInDot{display:inline-block}
.rcbInTab[hidden],.rcbInPane[hidden]{display:none!important}
  ```
  2. JS. Anchor (kept): the end of `mkSection()`: `  parent.appendChild(sec); return sec;` / `}`. Insert after it (before the `TITLE BLOCK (§13)` banner):
  ```js
/* =====================================================================
   INPUT PANEL TABS (UI only)
   buildInput() still builds every section into #inputPanel exactly as
   before; rcbInputTabs() then MOVES the finished section nodes into one
   pane per tab, in their original order. Nothing is rebuilt, so ids,
   data-fkey keys, handlers and values are untouched. The active tab is
   remembered per browser in localStorage key rcbeam_v2_inputTab_v1 (never
   in S, so the autosave, saved projects and the JSON export are unchanged).
   ===================================================================== */
const RCB_IN_TABS=[
  ['section','Section'],['materials','Materials & Cover'],['reinf','Reinforcement'],
  ['checks','Checks'],['loads','Loads'],['assume','Assumptions']];
const RCB_IN_SEC={inSection:'section',inMat:'materials',inCover:'materials',
  inRebar:'reinf',inStir:'reinf',inTor:'checks',inCrack:'checks',
  inLoads:'loads',inAssume:'assume'};
/* validate() blockers that come from an input, mapped to the section holding it */
const RCB_IN_BLOCK=[
  [b=>/^Layer \d+ depth/.test(b.msg),'inRebar'],
  [b=>b.code==='Geometry','inSection'],
  [b=>b.code==='Reinforcement','inRebar'],
  [b=>b.code==='Stirrups','inStir'],
  [b=>b.code==='Loads','inLoads']];
const RCB_IN_KEY='rcbeam_v2_inputTab_v1';
let rcbInTabCur=null;   /* in-memory copy, so the tab survives rebuilds even without storage */
function rcbInTabGet(){ if(rcbInTabCur) return rcbInTabCur; try{ return localStorage.getItem(RCB_IN_KEY)||''; }catch(e){ return ''; } }
function rcbInTabSet(t){ rcbInTabCur=t; try{ localStorage.setItem(RCB_IN_KEY,t); }catch(e){} }
function rcbInputTabs(P){
  const bar=el('div'); bar.id='rcbInTabs'; bar.setAttribute('role','tablist'); bar.setAttribute('aria-label','Input groups');
  const panes={};
  RCB_IN_TABS.forEach(([k,lab])=>{
    const b=tag(el('button','rcbInTab'),'rcbInTab_'+k); b.type='button'; b.id='rcbInTab_'+k; b.dataset.pane=k;
    b.setAttribute('role','tab'); b.setAttribute('aria-controls','rcbInPane_'+k);
    b.appendChild(el('span',null,lab));
    const dot=el('span','rcbInDot'); dot.setAttribute('aria-hidden','true'); b.appendChild(dot);
    b.addEventListener('click',()=>rcbSetInTab(k,true));
    b.addEventListener('keydown',rcbInTabKey);
    bar.appendChild(b);
    const pn=el('div','rcbInPane'); pn.id='rcbInPane_'+k; pn.setAttribute('role','tabpanel');
    pn.setAttribute('aria-labelledby','rcbInTab_'+k);
    panes[k]=pn;
  });
  /* move the built nodes; a node not in the map stays with the section before it */
  let cur='section';
  Array.from(P.childNodes).forEach(n=>{
    if(n.id&&RCB_IN_SEC[n.id]) cur=RCB_IN_SEC[n.id];
    panes[cur].appendChild(n);
  });
  P.appendChild(bar);
  RCB_IN_TABS.forEach(([k])=>{
    P.appendChild(panes[k]);
    document.getElementById('rcbInTab_'+k).hidden=!panes[k].childNodes.length;
  });
  let t=rcbInTabGet();
  if(!panes[t]||!panes[t].childNodes.length) t='section';
  rcbSetInTab(t,false);
  rcbInputTabMarks();
}
function rcbSetInTab(t,remember){
  RCB_IN_TABS.forEach(([k])=>{
    const b=document.getElementById('rcbInTab_'+k), pn=document.getElementById('rcbInPane_'+k); if(!b||!pn) return;
    const on=(k===t);
    b.setAttribute('aria-selected',on?'true':'false'); b.tabIndex=on?0:-1;
    pn.hidden=!on;
  });
  if(remember){ rcbInTabSet(t); const P=document.getElementById('inputPanel'); if(P) P.scrollTop=0; }
}
function rcbInTabKey(e){
  const vis=RCB_IN_TABS.map(([k])=>document.getElementById('rcbInTab_'+k)).filter(b=>b&&!b.hidden);
  const i=vis.indexOf(e.currentTarget); let j=-1;
  if(e.key==='ArrowRight'||e.key==='ArrowDown') j=(i+1)%vis.length;
  else if(e.key==='ArrowLeft'||e.key==='ArrowUp') j=(i-1+vis.length)%vis.length;
  else if(e.key==='Home') j=0;
  else if(e.key==='End') j=vis.length-1;
  if(j<0) return;
  e.preventDefault(); rcbSetInTab(vis[j].dataset.pane,true); vis[j].focus();
}
/* red dot on a tab holding an input named in a validate() blocker, or a
   number field the browser cannot parse (display only) */
function rcbInputTabMarks(){
  if(!document.getElementById('rcbInTabs')) return;
  const bad={};
  const mark=n=>{ const pn=n&&n.closest('.rcbInPane'); if(pn) bad[pn.id.replace('rcbInPane_','')]=1; };
  ((VALIDATION&&VALIDATION.blockers)||[]).forEach(b=>{
    const m=RCB_IN_BLOCK.find(r=>r[0](b)); if(m) mark(document.getElementById(m[1])); });
  document.querySelectorAll('#inputPanel .rcbInPane input').forEach(i=>{ if(i.validity&&i.validity.badInput) mark(i); });
  RCB_IN_TABS.forEach(([k])=>{
    const b=document.getElementById('rcbInTab_'+k); if(!b) return;
    b.classList.toggle('has-err',!!bad[k]);
    b.title=bad[k]?'An input on this tab needs attention':'';
  });
}
  ```
  3. `buildInput()`. Anchor (kept): the end of the last section: `    b.appendChild(ta);` / `  },P);`. Insert before the closing `}` of `buildInput()`:
  ```js
  rcbInputTabs(P);   /* move the sections just built into the input tabs (UI only) */
  ```
- **Where / Before / After — ASD Beam Calcs** (restrict each search to the `suite-frame-asd` srcdoc):
  1. CSS. Anchor (kept): `table.cbT button:hover{color:var(--red-600)}`. Insert after it:
  ```css
/* ---- input panel tabs (asdInputTabs; UI only) ---- */
#asdInTabs{position:sticky;top:-10px;z-index:12;display:flex;flex-wrap:wrap;gap:3px;margin:-10px -12px 6px;
  padding:7px 12px 0;background:var(--slate-100);border-bottom:1px solid var(--color-border)}
#asdInTabs .asdInTab{display:inline-flex;align-items:center;font-family:var(--font-ui);font-size:9pt;padding:5px 10px;
  cursor:pointer;border:1px solid var(--color-border);border-bottom:none;background:var(--slate-200);
  border-radius:5px 5px 0 0;color:#334155;position:relative;top:1px}
#asdInTabs .asdInTab:hover{background:#dde2e8}
#asdInTabs .asdInTab[aria-selected='true']{background:var(--color-bg);color:var(--ink);font-weight:600;
  border-bottom:1px solid var(--color-bg)}
#asdInTabs .asdInTab:focus-visible{outline:2px solid var(--blue-600);outline-offset:-2px}
.asdInDot{display:none;width:7px;height:7px;border-radius:50%;background:var(--fail);margin-left:6px}
.asdInTab.has-err .asdInDot{display:inline-block}
.asdInTab[hidden],.asdInPane[hidden]{display:none!important}
  ```
  2. JS. Anchor (kept): the end of `mkSection()`: `  parent.appendChild(sec); return sec;` / `}`. Insert after it (before the `INPUT PANEL` banner):
  ```js
/* =====================================================================
   INPUT PANEL TABS (UI only)
   buildInput() still builds every section into #inputPanel exactly as
   before; asdInputTabs() then MOVES the finished section nodes into one
   pane per tab, in their original order. Nothing is rebuilt, so ids,
   data-fkey keys, handlers and values are untouched. The active tab is
   remembered per browser in localStorage key asd_v1_inputTab_v1 (never
   in S, so the autosave, saved projects and the JSON export are unchanged).
   ===================================================================== */
const ASD_IN_TABS=[['section','Mode & Section'],['allow','Allowables'],['loads','Loads']];
const ASD_IN_SEC={inMode:'section',inInherit:'section',inAllow:'allow',inLoads:'loads'};
const ASD_IN_KEY='asd_v1_inputTab_v1';
let asdInTabCur=null;   /* in-memory copy, so the tab survives rebuilds even without storage */
function asdInTabGet(){ if(asdInTabCur) return asdInTabCur; try{ return localStorage.getItem(ASD_IN_KEY)||''; }catch(e){ return ''; } }
function asdInTabSet(t){ asdInTabCur=t; try{ localStorage.setItem(ASD_IN_KEY,t); }catch(e){} }
function asdInputTabs(P){
  const bar=el('div'); bar.id='asdInTabs'; bar.setAttribute('role','tablist'); bar.setAttribute('aria-label','Input groups');
  const panes={};
  ASD_IN_TABS.forEach(([k,lab])=>{
    const b=tagf(el('button','asdInTab'),'asdInTab_'+k); b.type='button'; b.id='asdInTab_'+k; b.dataset.pane=k;
    b.setAttribute('role','tab'); b.setAttribute('aria-controls','asdInPane_'+k);
    b.appendChild(el('span',null,lab));
    const dot=el('span','asdInDot'); dot.setAttribute('aria-hidden','true'); b.appendChild(dot);
    b.addEventListener('click',()=>asdSetInTab(k,true));
    b.addEventListener('keydown',asdInTabKey);
    bar.appendChild(b);
    const pn=el('div','asdInPane'); pn.id='asdInPane_'+k; pn.setAttribute('role','tabpanel');
    pn.setAttribute('aria-labelledby','asdInTab_'+k);
    panes[k]=pn;
  });
  /* move the built nodes; a node not in the map stays with the section before it */
  let cur='section';
  Array.from(P.childNodes).forEach(n=>{
    if(n.id&&ASD_IN_SEC[n.id]) cur=ASD_IN_SEC[n.id];
    panes[cur].appendChild(n);
  });
  P.appendChild(bar);
  ASD_IN_TABS.forEach(([k])=>{
    P.appendChild(panes[k]);
    document.getElementById('asdInTab_'+k).hidden=!panes[k].childNodes.length;
  });
  let t=asdInTabGet();
  if(!panes[t]||!panes[t].childNodes.length) t='section';
  asdSetInTab(t,false);
  asdInputTabMarks();
}
function asdSetInTab(t,remember){
  ASD_IN_TABS.forEach(([k])=>{
    const b=document.getElementById('asdInTab_'+k), pn=document.getElementById('asdInPane_'+k); if(!b||!pn) return;
    const on=(k===t);
    b.setAttribute('aria-selected',on?'true':'false'); b.tabIndex=on?0:-1;
    pn.hidden=!on;
  });
  if(remember){ asdInTabSet(t); const P=document.getElementById('inputPanel'); if(P) P.scrollTop=0; }
}
function asdInTabKey(e){
  const vis=ASD_IN_TABS.map(([k])=>document.getElementById('asdInTab_'+k)).filter(b=>b&&!b.hidden);
  const i=vis.indexOf(e.currentTarget); let j=-1;
  if(e.key==='ArrowRight'||e.key==='ArrowDown') j=(i+1)%vis.length;
  else if(e.key==='ArrowLeft'||e.key==='ArrowUp') j=(i-1+vis.length)%vis.length;
  else if(e.key==='Home') j=0;
  else if(e.key==='End') j=vis.length-1;
  if(j<0) return;
  e.preventDefault(); asdSetInTab(vis[j].dataset.pane,true); vis[j].focus();
}
/* red dot on a tab whose section shows an error/warning box (e.g. no live
   values received from Beam Capacity), or holding a number field the
   browser cannot parse (display only) */
function asdInputTabMarks(){
  if(!document.getElementById('asdInTabs')) return;
  const bad={};
  const mark=n=>{ const pn=n&&n.closest('.asdInPane'); if(pn) bad[pn.id.replace('asdInPane_','')]=1; };
  document.querySelectorAll('#inputPanel .asdInPane .errBox,#inputPanel .asdInPane .warnBox').forEach(mark);
  document.querySelectorAll('#inputPanel .asdInPane input').forEach(i=>{ if(i.validity&&i.validity.badInput) mark(i); });
  ASD_IN_TABS.forEach(([k])=>{
    const b=document.getElementById('asdInTab_'+k); if(!b) return;
    b.classList.toggle('has-err',!!bad[k]);
    b.title=bad[k]?'An input on this tab needs attention':'';
  });
}
  ```
  3. `buildInput()`. Anchor (kept): the end of section 4: `      "RF = (C − M_DL) / M_{LL+I}."));` / `  },P);`. Insert before the closing `}` of `buildInput()`:
  ```js
  asdInputTabs(P);   /* move the sections just built into the input tabs (UI only) */
  ```
- **Where / Before / After — Development & Splice** (restrict to the `suite-frame-dev` srcdoc): the four insertions of `fixlog/ACI Rebar Development Length.md` T1, copied verbatim from `ACI Rebar Development Length.html` and escaped:
  1. CSS block `/* ---- Input panel tabs (rebarInputTabs; UI only) ---- */` (13 lines) after `.panel.collapsed .panel-body{display:none;}`.
  2. JS block `INPUT PANEL TABS (UI only)` … end of `rebarInputTabMarks()` (104 lines) between the end of `togglePanel()` and the `VALIDATION` banner.
  3. `  rebarInputTabMarks(w);   // input tabs: red dot on a tab with an input that needs attention (display only)` after `  updateCodeHint(inp);` in `render()`.
  4. `  rebarInputTabs();   // move the input panels into the input tabs (before any state is applied)` after `  buildInputPanel();` in `init()`.
- **Problem:** UI request only (one long scrolling input panel). No result change.
- **Governing provision:** none. No formula, factor, unit, code reference or computed result changed.
- **Check case:** not applicable. Results are identical, see below.
- **How verified:**
  - Each srcdoc extracted and HTML-unescaped, then `node --check` on every inline script of the shell and of the three sub-apps, main and branch (7 blocks each, 0 failures). The un-escaped main → branch diff of each sub-app is insertions only (Capacity 106 lines, ASD 95, Dev 119).
  - Dev copy against the standalone: a line diff of `ACI Rebar Development Length.html` before → after PR #64 and of the un-escaped Dev srcdoc main → branch gives the same four insertions, at the same anchor lines, with identical text.
  - Headless Chromium (Playwright, Chromium 1194). Libraries served locally at the pinned versions (`npm pack`): KaTeX 0.16.11 and 0.16.9, Plotly 2.32.0 (`plotly.js-dist-min`, same build as cdn.plot.ly) and 2.27.0, three.js 0.160.0.
  - Main and branch compared in 30 states. Capacity (15): default, signed moments on all three combinations, AASHTO, T-beam, torsion off, crack control user f_s, crack control computed f_s, stirrups off, manual layer depth, b_w = 0 (blocked), stirrup s = 0 (blocked), layer d outside the section (blocked), changed materials/bars/cover with T_u, added layer and combination, title block + assumptions. ASD (8): default, negative moment, Inventory off, Operating off, allowable overrides, applied moments, M_LL+I = 0, no live values. Dev (7): default, AASHTO, ACI modifiers, confinement, excess reinforcement invalid, low f′c with c_b = 0, title block. In every state these were identical: the HTML of every output tab (Plotly data; Plotly random ids normalised), the status chip, the output tab bar, `VALIDATION`, the printed report (`#printReport` / `#printroot`, timestamp removed), `S` / `collectState()` (= Export JSON content), the autosave (`rcbeam_v2_auto`, `asd_v1_auto`, `rcsuite.rebar_autosave_v1`), the saved-project lists after Save, Save → Load and Import (`mergeState`) round trips, the state after a reload, all input values in panel order, the localStorage key list, and the `bridgeSuite.v1.projectMeta` payload from the shell's "Share project info" (`producedAt` removed). Cross-frame link: for every Capacity state, the `sharedInputs` messages Capacity posted, the ASD tab's `S.inherit` / `S.proj`, its status chip and its Summary output were identical.
  - Every input, select, textarea, button and section in each `#inputPanel` is present in both, in the same order (Capacity 61 / 55 AASHTO / 63 T-beam / 58 no stirrups; ASD 14; Dev 50), each in exactly one pane.
  - No console errors or page errors (main or branch).
  - Checked (scripted): clicks; arrows with wrap-around, Home, End and focus; tab remembered across reload; bogus stored value → first tab; localStorage throwing → tabs still work, results normal; typing in an input keeps its tab and focus across the rebuild; red dot on and off for b_w = 0, h_f ≥ h, stirrup s = 0, layer d = 30 in. (Capacity) and no live values (ASD); AASHTO hides the Torsion section and the Checks tab keeps Crack Control; a Capacity edit made in a tab still reaches the ASD tab; strip stays at the top when the panel scrolls; no horizontal scroll at 400 px in Capacity and ASD (the Dev sub-app scrolls 354 px sideways at 400 px in main as well; unchanged).
  - Screenshots of every tab of the three sub-apps at 1400 px and 400 px.
- **Other copies:** the Dev tab code is the shared snippet also in `ACI Rebar Development Length.html` (now identical, modulo srcdoc escaping). The Capacity and ASD tab code exists only here (the standalone `Concrete Beam ASD.html` has its own, different tab code, `cbasd_inputTab_v1`, fix log there).

## 2026-10-12 — PR: claude/sweep-cbc-rebar (PR #140: https://github.com/mlococo88/All-Structural/pull/140)

Open-item sweep of inventory section 10 (engineer 2026-10-12: "continue making updates and fixes until it's completed … use your best judgment"). Basis: ACI 318-19 and AASHTO LRFD 10th Ed. (2024). Article numbers marked "verify" were not checked against a printed copy. Because the Dev tab is the shared ACI Rebar app (CLAUDE.md §3), this PR also changes `ACI Rebar Development Length.html` and its log (coordinator decision under the engineer's delegation).

All edits were made on the un-escaped srcdoc of each sub-app by scripted exact-string replacement (each anchor found exactly once), then re-escaped (`&` → `&amp;`, `"` → `&quot;`) and put back; the escape round trip of the untouched text is exact. The shell relay (S10) was edited directly. CRLF kept.

**How verified (all entries):** `node --check` of every inline script of the shell and the three sub-apps (7 blocks, 0 failures). Headless Chromium 1194 (Playwright) with KaTeX 0.16.11 / 0.16.9, Plotly 2.32.0 / 2.27.0 and three.js 0.160.0 served locally, origin/main 20830eb vs branch, 42 scenarios: Capacity 21 (the 15 of the T1 comparison plus Gr 80, heavily reinforced 6#9, AASHTO f′c 12 / fy 90 / fyt 110, ACI fy 75 with torsion, wide stirrup spacing with torsion, no stirrups with V_u 9 / 7 / 4 kip), ASD 9 (T1 set plus f′c = 0 received), Dev 12 (T1 set plus #14 hook confined, AASHTO #18, λ = 0.85, AASHTO lightweight, capped factors). Compared: HTML of every output tab, status chip, VALIDATION, printed report, state / Export JSON, autosave, saved-project list, Save → Load and Import round trips (exact on both), reload, input values, localStorage keys, ASD inherited values and summary, Share-project-info payload. Every difference was traced to an item below (the aggregated list of changed fragments is in the PR verification notes); nothing else changed. No console or page errors on main or branch. Separate checks: the real `computeAll()` numbers quoted in the check cases (main vs branch), the ASD title-block follow rule, spoofed postMessages (S10), screenshots of the changed ASD and Dev views (looked at).

**Saved data (§5):** no key or format changed. New optional fields: ASD state `projFromCap` (object; absent = previous behaviour), Dev `inp.lwLambda` (see the Rebar log). New default title block (O17) affects new sessions only; saved states keep their own.

### W1. ACI 9.3.3.1 beam minimum net tensile strain: ε_t ≥ ε_ty + 0.003 (CBC-O1)   [calc change (check limit)] [MORE conservative]
- **Where:** `detailing`, check `dEpsMin`. Anchor: `const epsMinACI=fy/ES+0.003;`
- **Before:** `F.eps_t,0.004,"\\ge","",F.eps_t>=0.004,` (both codes; AASHTO is advisory)
- **After:** ACI: `need = fy/ES + 0.003`, `ok = F.eps_t >= fy/ES+0.003`, derivation `ε_t ≥ ε_ty + 0.003`. AASHTO advisory text and 0.004 unchanged.
- **Governing provision:** ACI 318-19 §9.3.3.1 (nonprestressed beams with Pu < 0.10f′cAg: ε_t ≥ ε_ty + 0.003; 318-14 had 0.004). Please confirm against your printed copy (it was open item O1).
- **Check case:** Gr 60: ε_ty = 60/29,000 = 0.002069 → limit **0.004 → 0.005069**. Gr 80: 0.002759 + 0.003 = 0.005759. Default section (ε_t = 0.01748): PASS before and after; the dashboard utilisation 0.004/0.01748 = 0.23 → 0.005069/0.01748 = 0.29. A Gr 60 beam with ε_t = 0.0045: PASS before, **FAIL** after.

### W2. AASHTO φ: tension-controlled strain limit interpolated for fy > 75 ksi (CBC-O4)   [calc change] [MORE conservative for fy > 75 ksi; no change for fy ≤ 75]
- **Where:** new `aashtoEtl(fy)` before `phiFlex`; `phiFlex` AASHTO branch; `workFlexure` Step 5 shows the ε_tl line when fy > 75; the AASHTO fy > 75 warning names ε_tl.
- **Before:**
  ```js
    if(et>=0.005) return {phi:0.90,cls:"Tension Controlled"};
    if(et<=ety)   return {phi:0.75,cls:"Compression Controlled"};
    return {phi:0.75+0.15*(et-ety)/(0.005-ety),cls:"Transition"};
  ```
- **After:**
  ```js
  function aashtoEtl(fy){ return fy<=75 ? 0.005 : Math.min(0.008,0.005+0.003*(fy-75)/25); }
  ...
    const etlA=aashtoEtl(fy);
    if(et>=etlA) return {phi:0.90,cls:"Tension Controlled"};
    if(et<=ety)   return {phi:0.75,cls:"Compression Controlled"};
    return {phi:0.75+0.15*(et-ety)/(etlA-ety),cls:"Transition"};
  ```
- **Governing provision:** AASHTO LRFD 10th Ed. 5.6.2.1 (ε_tl = 0.005 for fy ≤ 75 ksi, 0.008 for fy = 100 ksi, linear between — verify), 5.5.4.2 (φ transition). ε_cl kept at fy/Es (see Needs engineer 2).
- **Check case:** AASHTO, 12 × 18 in., f′c = 4 ksi, 4 #8 bottom, fy = 90 ksi, M_u = 150 k-ft: ε_t = 0.003514, ε_cl = 90/29,000 = 0.003103, ε_tl = 0.005 + 0.003·15/25 = 0.0068. Before φ = 0.75 + 0.15(0.003514 − 0.003103)/(0.005 − 0.003103) = **0.7824**, φM_n = 0.7824 × 286.37 = **224.07 k-ft**. After φ = 0.75 + 0.15(0.000410)/(0.003697) = **0.7666**, φM_n = **219.55 k-ft**.

### W3. AASHTO α1 reduced above 10 ksi (CBC-O8)   [calc change] [MORE conservative for AASHTO f′c > 10 ksi; no change otherwise, ACI never]
- **Where:** new `alpha1(fc)` after `beta1`; `flexure` (`Cc` and the displaced-concrete terms use `A1` instead of `0.85`); `A1` returned in `F`; Flexure tab texts show `fmt(F.A1,2)` (reads "0.85" whenever α1 = 0.85) and an α1 line in Step 4 when α1 ≠ 0.85.
- **Before:** `return 0.85*fc*(effTee?bf:bw)*a;` (and three more `0.85*fc`)
- **After:** `function alpha1(fc){ return (S.code==='AASHTO' && fc>10) ? Math.max(0.75,0.85-0.02*(fc-10)) : 0.85; }` and `return A1*fc*(effTee?bf:bw)*a;` etc.
- **Governing provision:** AASHTO LRFD 10th Ed. 5.6.2.2 (α1 = 0.85 for f′c ≤ 10 ksi, minus 0.02 per ksi above 10, ≥ 0.75). ACI 318-19 22.2.2.4.1 (0.85).
- **Check case:** AASHTO, 12 × 18 in., f′c = 12 ksi (β1 = 0.65), fy = 60, 5 #9 bottom + 3 #5 top: α1 = 0.85 − 0.02·2 = **0.81**. a: 2.313 → **2.406 in.**, c: 3.558 → 3.701 in., M_n 342.15 → **340.73 k-ft**, φM_n 307.94 → **306.65 k-ft** (φ = 0.90 both).

### W4. AASHTO transverse-reinforcement yield ≤ 100 ksi (CBC-O5)   [calc change] [MORE conservative only when fyt > 100 ksi is entered]
- **Where:** `fytDesign` (anchor `function fytDesign(){`), new validation warning.
- **Before:** `return S.code==='ACI' ? Math.min(S.mat.fyt,60) : S.mat.fyt;`
- **After:** `return S.code==='ACI' ? Math.min(S.mat.fyt,60) : Math.min(S.mat.fyt,100);`
- **Governing provision:** AASHTO LRFD 10th Ed. 5.4.3.1 / 5.7.2.8 (design yield of transverse reinforcement ≤ 100 ksi — verify; older editions used 75 ksi).
- **Check case:** default section, AASHTO, fyt = 110 ksi, V_u = 40 kip: V_s 127.23 → **115.66 kip** (× 100/110); φV_n 128.98 → **118.57 kip**; A_v,min/s 0.00689 → 0.00758 in.²/in. fyt ≤ 100: unchanged.

### W5. ACI torsion: longitudinal fy ≤ 60 ksi (CBC-O6)   [calc change] [MORE conservative when fy > 60 ksi and torsion is on]
- **Where:** `torsion` (anchor `const fyl=Math.min(fy,60);`), used in `Tn_l`, `Al_req`, `AlT1`, `AlT2`; returned as `fyl`; displays in `detailing` (dTorAl, dTorAlReq) and `workTorsion` use `fyl`; new validation warning "longitudinal torsion steel … computed with f_y = 60 ksi".
- **Before:** `const Tn_l=ph>0? 2*Ao*(Al/ph)*fy*tan : 0;` and `fy` in `Al_req`, `AlT1 = 5√f′c·Acp/fy`, `AlT2 = (At/s)·ph·fyt/fy`.
- **After:** the same with `fyl = Math.min(fy,60)`.
- **Governing provision:** ACI 318-19 Table 20.2.2.4(a) (torsion, longitudinal and transverse: fy, fyt ≤ 60,000 psi).
- **Check case:** default section, fy = 75 ksi, A_ℓ = 1.2 in.², T_u = 8 k-ft, V_u = 20 kip: T_n,ℓ = 2A_o·A_ℓ·fy/p_h·tanθ: 30.74 → **24.59 k-ft** (× 60/75); T_n = min(28.69, T_n,ℓ): 28.69 → **24.59 k-ft** (longitudinal now governs); φT_n 21.52 → **18.44 k-ft**; A_ℓ,req 0.416 → **0.521 in.²**. Flexure unchanged (still 75 ksi).

### W6. ACI A_ℓ,min: lesser of 9.6.4.3 (a) and (b) (CBC-O11)   [calc change] [LESS conservative when A_t/s < 25b_w/f_yt — §4 sign-off needed]
- **Where:** `torsion` (anchor `const AtsCredit=Math.max(At_s,AtsFloor);`), dTorAl / dTorAts texts, `workTorsion` A_ℓ,min block.
- **Before:** `const AlT2=At_s*ph*(fyt/fy); const Al_min=Math.max(0,AlT1-AlT2);` (expression (a) only)
- **After:** `const AtsCredit=Math.max(At_s,AtsFloor); const AlT2=AtsCredit*ph*(fyt/fyl); const Al_min=Math.max(0,AlT1-AlT2);` (lesser of (a) and (b) = the larger credit)
- **Governing provision:** ACI 318-19 §9.6.4.3 (A_ℓ,min = lesser of (a) 5√f′c·Acp/fy − (At/s)·ph·fyt/fy and (b) 5√f′c·Acp/fy − (25bw/fyt)·ph·fyt/fy).
- **Check case:** changes only when A_t/s < 25b_w/f_yt. Default section, no stirrups, torsion on: A_cp = 216 in.², p_h = 44 in., term 1 = 5·63.25·216/60,000 = 1.138 in.²; 25b_w/f_yt = 25·12/60,000 = 0.0050 in.²/in.; A_t/s = 0. Before A_ℓ,min = 1.138 − 0 = **1.138 in.²**; after 1.138 − 0.0050·44·1 = **0.918 in.²**. With the default #4 at 6 in. (A_t/s = 0.0333 > 0.0050): unchanged.

### W7. ACI A_v,min trigger without stirrups: V_u > φλ√f′c·b_w·d (CBC-O9)   [calc change (check trigger)] [LESS conservative — §4 sign-off needed]
- **Where:** `detailing`, no-stirrup branch (anchor `const trigV  = code==='ACI'`).
- **Before:** `const needAv = VuA > halfVc + 1e-9;` with `halfVc = 0.5·φ·V_c` (318-14 wording), V_c without A_v,min from Table 22.5.5.1(c).
- **After:** `const trigV = code==='ACI' ? phiV*S.mat.lambda*Math.min(rt,100)*bw*sh.d/1000 : halfVc;` `const needAv = VuA > trigV + 1e-9;` (AASHTO unchanged). √f′c limited to 100 psi (conservative).
- **Governing provision:** ACI 318-19 §9.6.3.1 (A_v,min where V_u > φλ√f′c·b_w·d, except Table 9.6.3.1 cases).
- **Check case:** default 12 × 18 in., f′c = 4,000 psi, 3 #5, no stirrups (d = 15.69 in.): new trigger 0.75·1.0·63.25·12·15.69/1000 = **8.93 kip**; old 0.5·0.75·V_c = 0.5·0.75·14.31 = **5.37 kip**. V_u = 7 kip: before "A_v,min required, none provided — FAIL"; after **not triggered** (N/A). V_u = 9 kip: FAIL before and after.

### W8. ASD tab: input errors instead of silent substitutes (CBC-O13a)   [bug fix] [no result change for valid inputs]
- **Where:** ASD sub-app: new `asdInputErrors()` before `compute`; `compute` returns `{errors}`; `updateStatusChip` ("Input error"); `buildOutput` (error box, no results); "From Beam Capacity" input section (error box → red tab dot).
- **Before:** `const fc=Math.max(1,+I.fc||3000), fy=+I.fy||40000;` … `d=Math.max(0.01,…||1)`, `b_w=Math.max(0.01,…)` silently replaced a blank / zero value.
- **After:** f′c ≤ 0, f_y ≤ 0, d ≤ 0 or the governing width ≤ 0 → "Input error — no results" with the list. The arithmetic for valid values is unchanged (port of the standalone ASD tool's F3).
- **Check case:** Capacity sends f′c = 0: before Inventory RF −0.56 computed with 3,000 psi; after "Input error — Concrete strength f′c must be greater than 0." Capacity with b_w = 0: before RF −0.62; after "Section width (b_w) must be greater than 0."

### W9. ASD tab title block follows Beam Capacity field by field until edited (CBC-O13b)   [bug fix / UI] [no result change]
- **Where:** ASD `message` listener. Anchor: `const last=(S.projFromCap && typeof S.projFromCap==='object')`.
- **Before:** `S.proj={...S.proj,...p.proj};` on every refresh (ASD edits overwritten).
- **After:** a field is updated when it is blank or still equals the value last received from Capacity (`S.projFromCap`, new optional state field); with no `projFromCap` (older saves, New) every field is taken, as before.
- **Check:** ASD Project edited to "ASD own", then Capacity Project "Cap name" and No. "123": ASD keeps "ASD own" and takes "123".

### W10. ASD tab scope note (CBC-O13c)   [display]
- Summary tab, after the verdict box: "Scope: singly reinforced flexure only (working stress, AASHTO Std. Spec. 8.15). Compression steel (8.15.3, 2n·A′s) is ignored and ASD shear (8.15.5) is not checked." (text of the standalone ASD F7).

### W11. Blank default project name and subject (CBC-O17 / X-C6)   [UI] [no result change]
- `defaultState()` of Capacity: `name:"MBTA — Mini-Highs"` → `""`, `subj:"Lower Ramp Beam Capacity"` → `""`; ASD: `name` → `""`. "M. Lococo" kept. New sessions only; saved states keep theirs.

### W12. postMessage source checks (CBC-S10, this tool's part of X-S10)   [robustness] [no result change]
- **Shell relay** (`window.addEventListener('message'` in the shell): `sharedInputs` accepted only from `#suite-frame-capacity`'s window, `requestShared` only from `#suite-frame-asd`'s. **Capacity bridge:** `requestShared` only from `window.parent`. **ASD:** `sharedInputs` only from `window.parent`. Target origin stays `'*'` (srcdoc frames from `file://` have an opaque origin).
- **Check:** a `sharedInputs` message with f′c = 1,234 posted by the top window, and one with 999 posted by the ASD frame to itself, are both ignored (ASD f′c stays 4,000); the normal Capacity → ASD link works in all 21 Capacity scenarios.

### Dev tab (CBC-O18)
The Rebar sweep R1–R7 (see `fixlog/ACI Rebar Development Length.md`, same date) is applied to the Dev tab identically.

### Items closed / not changed
- **CBC-O3** (Gr 60 ε_ty = 0.002 permission): not adopted; fy/Es is the general rule and slightly conservative. Listed under Needs engineer only as a preference.
- **CBC-O7** (AASHTO s_x = d_v, a_g = 0 above 10 ksi): kept (conservative). An s_x input can be added on request.
- **CBC-O10** (T-beam torsion web-only A_cp/p_cp): kept; disclosed in the Validation notes.
- **CBC-O15** (γ3 options): no other specification requested; kept.
- **CBC-O16** (two Plotly / two KaTeX versions): not changed; CLAUDE.md §2 needs a version-change OK, and the suite-wide choice is X-C3. See Needs engineer.

### Needs engineer
1. **W1, W2, W4 provisions** — confirm ACI 318-19 §9.3.3.1 (ε_ty + 0.003), AASHTO 10th Ed. 5.6.2.1 (ε_tl 0.005 → 0.008 between 75 and 100 ksi) and 5.4.3.1 / 5.7.2.8 (fyt ≤ 100 ksi).
2. **CBC-O4 (ε_cl)** — AASHTO 5.6.2.1 compression-controlled limit kept at fy/Es. If your 10th Ed. gives larger values for high-strength bars (commentary table), φ in the transition zone should use them. Recommendation: confirm fy/Es.
3. **W6 and W7 sign-off** — both follow the 318-19 text and are less conservative than before.
4. **CBC-O13d / ASD-O1** — operating f_c = 1,900 psi default (MassDOT value; MBE gives 0.60f′c). Recommendation: keep only if it is MassDOT policy.
5. **CBC-O12 / X-C1** — edition labels still read "AASHTO LRFD 9th". Recommendation: relabel to 10th after the printed-spec check.
6. **CBC-O16 / X-C3** — converge on one Plotly / KaTeX version? Recommendation: do it suite-wide under X-C3 with visual checks.
7. **CBC-O3** — use ε_ty = 0.002 for Gr 60 (ACI 21.2.2.1 permission)? Recommendation: no (keep fy/Es).

### Remaining open items
None from section 10 beyond the "Needs engineer" list.

## 2026-10-12 — PR: claude/cbc-asd-beff (PR #158: https://github.com/mlococo88/All-Structural/pull/158)

Follow-up to the standalone `Concrete Beam ASD.html` sweep (#143, its fix log F8–F10). The suite ASD tab has its own engine (`compute()` in the `#suite-frame-asd` srcdoc), so the same rule and notes are ported here. Edits were made on the un-escaped srcdoc by scripted exact-string replacement (each anchor found exactly once), re-escaped (`&` → `&amp;`, `"` → `&quot;`) and put back; CRLF kept. Only this file and this log changed.

### W13. ASD tab: b_eff ≤ b_w + 12h_f for the positive-moment T-beam (Std. Spec. 8.10.1.1), option on by default   [calc change] [MORE conservative; only when the received b_eff exceeds b_w + 12h_f in positive moment]
- **Where (ASD sub-app):** `defaultState()` (`mode.asd_beffLim:true`); `compute()` (anchor `let beffLim=null, beffEntered=null;`), result fields `beffLim`, `beffEntered`, `beffCapped`; "From Beam Capacity" input section (new checkbox "Limit b_eff to b_w + 12h_f (Std. Spec. 8.10.1.1)", data-fkey `asdBeffLim`, shown for a T-section only); Summary tab (note after the scope note, so it is also in the printed report).
- **Problem:** the received b_eff (Capacity's flange width b_f) was used as entered. An over-wide b_eff lowers kd and raises z and the concrete capacity: unconservative.
- **Before:**
  ```js
    const b_eff=+I.b_eff||0, h_f=+I.h_f||0, b_w=Math.max(0.01,+I.b_w||0);
    const isPos = M.momentType==='pos';
  ```
- **After:**
  ```js
    let b_eff=+I.b_eff||0;
    const h_f=+I.h_f||0, b_w=Math.max(0.01,+I.b_w||0);
    const isPos = M.momentType==='pos';
    let beffLim=null, beffEntered=null;
    if(I.shape==='tee' && isPos && +I.b_w>0){
      beffLim=b_w+12*Math.max(0,h_f);
      if(b_eff>beffLim){ beffEntered=b_eff; if(M.asd_beffLim!==false) b_eff=beffLim; }
    }
  ```
  The capped b_eff feeds ρ, the T-beam quadratic, the compression force, the Analysis/Input Echo tables and the section drawing. Negative moment and rectangular sections: unchanged. Note (amber when capped, red when the option is off): entered value, limit, and that the span/4, web-spacing (8.10.1.1) and one-sided-slab b_w + 6h_f (8.10.1.2) limits are not checked.
- **Governing provision:** AASHTO Standard Specifications for Highway Bridges, 17th Ed. (2002), Art. 8.10.1.1 (overhang each side ≤ 6 × slab thickness). Same reading and default as the standalone F8.
- **Saved data:** new optional field `S.mode.asd_beffLim` (boolean, tool-prefixed) in the ASD state (`asd_v1_auto`, projects, Export JSON). Older states have no field; `mergeState` fills the default (on), so an old state whose b_eff exceeds the limit now rates with the capped width and shows the note. No key change.
- **§4 callout — before:** `b_calc = b_eff` (as received). **After:** `b_calc = min(b_eff, b_w + 12h_f)` (positive-moment T-beam, option on). The standalone F8 check cases, reproduced in this tab (f′c = 3,000 psi, Gr 40, f_c,inv 1,200, f_s,inv 20,000, f_c,op 1,900, f_s,op 28,000, b_w = 14, d = 28.5, M_DL = 250, M_LL+I = 400, n = 9):
  - **Case 1** (h_f = 7, A_s = 8.00, b_eff = 120; limit 14 + 84 = **98 in.**): before b = 120, kd = 5.279, z = 26.740, M_inv = **356.5 k-ft** (steel), M_op **499.2**, RF **0.266 / 0.623**. After b = 98, kd = 5.778, z = 26.574, M_conc,inv 752.4, M_inv = **354.3 k-ft**, M_op **496.0**, RF **0.261 / 0.615**. Identical to the standalone. Option off: before values, red note.
  - **Case 2** (h_f = 3, A_s = 14.00, b_eff = 120; limit **50 in.**): before kd = 8.122, z = 26.876, M_inv **627.1** (steel), M_op 877.9, RF 0.943 / 1.570. After kd = 11.843, z = 25.894, M_conc,inv **458.9** (governs), M_op **726.6**, RF **0.522 / 1.191**. Identical to the standalone.
  - Default (b_eff 90 ≤ 98): unchanged, 353.3 / 494.7 k-ft, RF 0.258 / 0.612. b_eff = 98: unchanged. b_eff 120 in negative moment or rectangular: unchanged. h_f = 0: b_calc = b_w, results unchanged (T-beam with no flange).
- **How verified:** see "Verification" below.

### W14. ASD tab: notes for a steel allowable with no grade rule, and for f_c,op > 0.60f′c (ports of standalone F9, F10)   [display] [no result change]
- **Where:** Summary tab after the b_eff note (so in the printed report). Anchors: `has no automatic rule for`, `Confirm the owner's basis for this value`.
- **What:** for f_y with no automatic rule for f_s,inv (other than 40/50/60 ksi) or f_s,op (other than 40/60 ksi), and that field not overridden, a red note gives f_y and the value used and asks for a check against AASHTO MBE Table 6B.6.2.3-1 (verify table number). When f_c,op > 0.60f′c, an amber note gives both values and asks for the owner's basis (MBE 3rd Ed. 6B.6.2.3; the 1,900 psi MassDOT default is not changed). The suite tab had neither note.
- **Check case:** defaults (f′c 3,000, f_c,op 1,900): note "Operating f_c = 1,900 psi is greater than 0.60f′c = 1800.0 psi …"; f_y = 50,000: red note for f_s,op (28,000 psi kept from Gr 40). Results unchanged.

### Verification
- `node --check` of all inline scripts of the shell and the three sub-apps (7 blocks, 0 failures).
- Headless Chromium 1194, libraries served locally at the pinned versions, origin/main (ba1fd72) vs branch: the real `compute()` on the cases above (numbers quoted are from it), and the full suite comparison (Capacity, ASD and Dev scenarios of the previous sweep plus ASD b_eff 120, b_eff 120 option off, b_eff 120 negative moment, f_y 50,000). Differences only: the new Summary notes, the new checkbox in the ASD input panel, `mode.asd_beffLim` in the ASD state/autosave/export, and the capped results in the states where b_eff > b_w + 12h_f with the option on. Capacity and Dev outputs identical. Save → Load and Import round trips exact. No console errors.
- Screenshot of the ASD tab with the checkbox and notes looked at.

### Needs engineer
- Same as the standalone: confirm the editions (Std. Spec. 17th Ed., MBE 3rd Ed.), the MassDOT basis for f_c,op = 1,900 psi (E1) and the steel allowables for other grades (E2).

## Open items (not changed)
- **Status 2026-10-12 (claude/cbc-asd-beff):** suite ASD tab now applies b_eff ≤ b_w + 12h_f (W13, port of standalone ASD F8) and shows the stale-allowable and f_c,op > 0.60f′c notes (W14).
- **Status 2026-10-12 (claude/sweep-cbc-rebar):** O1 → W1; O4 → W2 (ε_tl; ε_cl question open); O5 → W4; O6 → W5; O8 → W3; O9 → W7; O11 → W6; O13 → W8, W9, W10 (operating f_c still open); O17 → W11; O18 → Rebar R1–R7; S10 → W12. O3, O7, O10, O15 closed (kept); O12, O16 and O13d remain under "Needs engineer" in that entry.
- O1. **ACI 318-19 §9.3.3.1 beam minimum strain** (`dEpsMin`, ACI branch) still checks εt ≥ 0.004. The review believes 318-19 changed this to εty + 0.003; I am not certain of the 318-19 wording, so per instructions the code is unchanged. — Please confirm against your copy of ACI 318-19 §9.3.3.1. If it reads εty + 0.003, change `0.004` to `S.mat.fy/ES+0.003` in that check (ACI only).
- O3. **ACI Gr 60 εty.** F2 uses εty = fy/Es (0.002069 for Gr 60, so εtl = 0.005069). ACI 318-19 §21.2.2.1 permits εty = 0.002 for Grade 60, which would keep εtl = 0.005 and slightly raise φ in the transition zone. — Prefer the 0.002 permission for Gr 60?
- O4. **AASHTO φ for fy > 75 ksi.** `phiFlex` AASHTO branch keeps εtl = 0.005 and εcl = fy/Es; AASHTO 10th Ed. 5.5.4.2 / 5.6.2.1 vary these for higher-strength bars (εtl up to 0.008 at 100 ksi). Not changed (edition detail not re-verified). The tool warns above 75 ksi.
- O5. **AASHTO transverse-reinforcement yield limit** (fyt) not applied; the 60 ksi cap (F7) is ACI only. — Confirm the 10th Ed. limit to apply (5.4.3.1 / 5.7.2.8).
- O6. **ACI torsion longitudinal steel fy ≤ 60 ksi** (Table 20.2.2.4(a) also limits the longitudinal torsion bars). Not applied (only fyt was in scope); `torsion()` and the Al checks still use S.mat.fy. — Apply?
- O7. **AASHTO sxe assumptions** (F5): sx = dv (no intermediate crack-control layers modelled) and ag = 0 for f'c > 10 ksi. Both conservative. — Confirm, or add an sx input.
- O8. **AASHTO α1** fixed at 0.85 (5.6.2.2 reduces it above 10 ksi). Not changed.
- O9. **ACI Av,min trigger** uses 0.5φVc (318-14 wording); 318-19 Table 9.6.3.1 uses φλ√f'c·bw·d. Conservative; not changed.
- O10. **T-beam torsion** uses web-only Acp/pcp: conservative for the threshold but lowers φTcr for compatibility torsion. Not changed.
- O11. **Al,min** uses expression (a) of 9.6.4.3 only (conservative vs "lesser of (a), (b)"). Not changed.
- O12. **Edition labels** still read "AASHTO LRFD 9th" (code selector, input echo, "9th-Edition γ factors" title). Not relabelled because the remaining AASHTO provisions were not all re-verified against the 10th Ed. — Confirm and relabel in a follow-up.
- O13. **ASD tab, other items not in scope:** silent fallbacks in `compute()` (f'c → 3,000, d → 1, etc.) are unchanged (fixed only in the standalone ASD tool); the ASD tab still takes the Capacity title block wholesale on each refresh; no visible scope note for compression steel / ASD shear; operating fc = 1,900 psi (MassDOT — needs confirmation, kept as the default).
- O14. **ASD tab older saved states**: where saved allowables differ from the f'c/fy-based values they are kept as overrides (label "(override)"); the user must click "Recompute allowables" to switch to the code values. Intentional (saved data not silently replaced).
- O15. **γ3 options** limited to 0.67 / 0.75 / 0.76. Other specifications (e.g. A1035) not offered. — Add?
- O16. **CDN / libraries:** three.js r160 `build/three.min.js` path may 404 (UMD build removed); two Plotly and two KaTeX versions load. Not changed (no library changes without approval).
- O17. **Default title block** "MBTA — Mini-Highs" / "M. Lococo" hardcoded in defaults. Not changed.
- O18. **Dev tab open items** are the same as `fixlog/ACI Rebar Development Length.md` O1–O10 (headed bars not implemented, AASHTO #14/#18 lap rule, fixed λ = 0.75, etc.).

## Resolved items
- O2. **Storage collision (shared rebar keys).** The Dev tab and the standalone `ACI Rebar Development Length.html` both use `rebar_aci_autosave_v1` / `rebar_aci_projects_v1`; on Chromium `file://` they share one origin, so autosaves overwrite each other and simultaneous project saves can race. Keys not changed (CLAUDE.md §5). — Decision needed: keep shared (projects visible in both, as now), or give the suite copy its own prefixed keys with a one-time migration that copies the existing data.
  - **RESOLVED 2026-10-04 (F21):** engineer accepted the recommendation. The Dev tab now has its own autosave key `rcsuite.rebar_autosave_v1`, with a one-time copy from `rebar_aci_autosave_v1` (the old key is left in place). `rebar_aci_projects_v1` stays shared.

## 2026-10-18 — PR: claude/cbc-d11-report — D11: calculation-sheet report and §6 derivation links (Tier 1, display only; PR #275: https://github.com/mlococo88/All-Structural/pull/275)
- **Engineer request:** AUDIT.md D11 (2026-10-14, scope decided 2026-10-18: full report for design-check tools) and the CLAUDE.md §6 "show the work and link to it" guideline.
- **Scope:** the Beam Capacity tab (`#suite-frame-capacity`) and the ASD Beam Calcs tab (`#suite-frame-asd`). The Development & Splice tab (`#suite-frame-dev`, the duplicated ACI rebar app, CLAUDE.md §3) and the suite shell are **byte-identical** to main.
- **Editing method:** as in the 2026-10-12 entries: each srcdoc was decoded (`&quot;` → `"`, `&amp;` → `&`), edited by exact-string replacement (each anchor found once), re-encoded (`&` → `&amp;`, `"` → `&quot;`) with CRLF kept, and put back. A decode → encode of the unedited file reproduces it byte for byte.

### D11-1. Beam Capacity tab: calculation-sheet report
- **Functions / anchors:** `buildReport()` is rewritten, preceded by the new `cbcCodeLabel()`, `cbcRefs()`, `cbcPageCSS()`, `cbcApplyPageCSS()`, `cbcResultRows()` and `cbcResultBlock()` (anchor `/* D11 (2026-10-18): calculation-sheet report`). `generateReport()` calls `cbcApplyPageCSS(true)` before `window.print()`; `init()` adds `beforeprint` (build the report if none is built; page CSS on) and `afterprint` (page CSS off). CSS anchor `/* D11 calculation-sheet report (Gusset Plate Rating / ST-Girder format) */`.
- **Before:** a centred title, a 9-field title-block grid, then "n. Tab" headings with each tab's output and the disclaimer. No references, no table of contents, no result lines, no page header/footer.
- **After:**
  - **Cover:** "Reinforced Concrete Beam Capacity", project name, subject, code ("ACI 318-19" or "AASHTO LRFD, 9th Edition", as before) and the same 9-field title block (Project, Project No., Subject, Calculated by, Date, Sheet, Checked by, Checked date, Code). No new fields: every field already existed.
  - **References:** built from the printed content: every equation-block reference (`.eqRef`) and every dashboard check reference (`allChecks().ref`), grouped as ACI 318-19 and AASHTO LRFD ("labelled 9th Edition in this tool; some provisions follow the 10th Ed. — edition: verify"). Only articles the printout actually cites are listed.
  - **Numbered table of contents** with links; **sections n** = the report tabs (Input Echo, Summary & Dashboard, Flexure, Shear, Torsion when ACI with torsion, Serviceability, Detailing, Validation — the Report Contents selection still applies); **subsections n.k** = each tab's cards, the card's own leading "k." replaced (Detailing cards).
  - **Result lines** ("<check>: D/C = x.xx (<ref>[; governing combination …]) PASS / FAIL / N/A") at the end of Flexure (per combination, `r.dcM`), Shear (per combination, `r.dcV_eff`), Torsion (per combination: `tor.dcr`, `tor.lhs/tor.rhs`, `comb_req/comb_prov`, the three `allChecks` expressions), Serviceability (`allChecks` tab `tabServ`: AASHTO minimum reinforcement) and Detailing (`allChecks` tab `tabDetail`, PASS/FAIL from `forceOK` = all combinations, as the dashboard). References are the dashboard's own. PASS rule = the dashboard's (D/C ≤ 1.0001, or `forceOK`). An unbounded D/C (infinite, or ≥ 10⁶ from a zero provided value) prints "≫1".
  - **Print:** `@page` letter with margin boxes, only while printing: top "Project No / Description (Subject, else Project)", "Computed By / Checked By", "Date / Date"; bottom "<project> (Concrete Beam Design Suite — Beam Capacity)" and "Page X of Y".
  - The deselected-combination stripping of the Report Contents dialog is unchanged.
- **Provision:** none. No formula, factor, unit or result changed.

### D11-2. ASD tab: calculation-sheet report
- **Functions / anchors:** `buildReport()` rewritten, preceded by `ASD_REFS`, `asdPageCSS()`, `asdApplyPageCSS()`, `asdResultBlock()` (anchor `/* D11 (2026-10-18): calculation-sheet report`); the `rptGo` handler calls `asdApplyPageCSS(true)`; `beforeprint` / `afterprint` as above; the same CSS block.
- **After:** cover ("Concrete Beam Load Rating — ASD", existing 9-field title block incl. Method); references (AASHTO Standard Specifications Art. 8.15, 8.15.2, 8.15.3, 8.15.3.4, 8.7.1, 8.10.1.1 / 8.10.1.2 — "edition: verify (the tool's code notes refer to the 17th Ed., 2002)"; AASHTO MBE Section 6B, 6B.6.2.3, Table 6B.6.2.3-1 — "edition: verify"); numbered TOC; sections n.k (Analysis card numbers "1."–"5." replaced); a result line per rating level shown, at the end of Analysis (or Summary when Analysis is not printed): "Inventory rating: RF = 0.26 (AASHTO MBE 6B (ASD); M_all = 353.33 k-ft, steel controlled) FAIL" — RF, not D/C, PASS when RF ≥ 1.00 (the Summary's `ratePill` rule); the same `@page` boxes with "(Concrete Beam Design Suite — ASD Beam Rating)".

### D11-3. §6 links ("Worked in: → Tab · Card"; "see §n.k" in the report)
- **New helpers:** Beam Capacity, after `mkSection` (anchor `/* ---- D11 links`): `cbcTabName`, `cbcComboCi` (an identical combination links to the one that holds the derivation), `cbcComboCard`, `cbcLink`, `cbcWorkedIn`, `cbcCheckCard`, `cbcGoto` and a click handler on `a.wkA`. ASD: `ASD_CARDS`, `asdTabName`, `asdLink`, `asdWorkedIn`, `asdGoto` and its click handler. CSS `.wkLink`, `a.wkA`, `.sec.wkFlash`.
- **Link-target fields (no value change):** `allChecks()` entries gain `ci` (the combination the envelope picked) and, for detailing, `id`; `detEnvelope()` entries gain `ci`. Before: `best={dcr:v.dcr,combo:r.name,na:false}` / `E.combo=r.name;`. After: `best={dcr:v.dcr,combo:r.name,na:false,ci:r.ci}` / `E.combo=r.name; E.ci=r.ci;` (plus `ci`, `id` in the pushed objects). Nothing reads them except the links.
- **Links added (Beam Capacity):**
  1. Summary, Design Check Summary: new "Worked in" column → the card of each check at its governing combination (Flexure/Shear/Torsion combination card, Serviceability "Cracking Moment and Minimum Reinforcement", the Detailing card).
  2. Summary, Section Capacities: φM_n, φV_n, φT_n (or φT_th), M_cr → their cards for the governing combination.
  3. Section Flexural Capacity — Positive & Negative (Summary and Flexure): each sense → the first combination of that sense on the Flexure tab (no link when no combination bends in that sense).
  4. Shear, "Transverse steel shared with torsion": (A_t/s)_req,T → Torsion, same combination.
  5. Serviceability (AASHTO) minimum reinforcement: φM_n → Flexure, governing combination.
  6. Detailing cards: Maximum stirrup spacing (V_c for ACI; φ, d_v for AASHTO) and Minimum shear reinforcement without stirrups (d for ACI; V_c for AASHTO) → Shear; Minimum net tensile strain (ε_t) → Flexure; torsion detailing (p_h, A_cp, A_t/s, A_o) → Torsion; each at the combination the check was evaluated for.
- **Links added (ASD):** Summary dashboard "Worked in" column (M_all → Analysis · Allowable Moment Capacity, RF → Analysis · Load Rating); Key Parameters (n, ρ → Elastic Section Properties; k, kd → Neutral Axis; j, z → Internal Lever Arm).
- **Clicking a link** switches the tab, expands the card (`S.ui.collapse[card]=false`, which a card click already sets), scrolls the output panel (only) to it and highlights it. Inputs, results and saved data are otherwise unchanged.
- **Report:** each link becomes "see §n.k" (with the quantity, e.g. "φM_n: see §3.3"); a card in a section not printed reads "see the <tab> tab (<card>; not in this printout)". The "Worked in:" prefix is dropped in print.

### D11-4. Display fixes found while reviewing the report (no result change)
1. Shear tab, shared-stirrup notes: the text showed a literal "φ". Before: `"...available for shear, and \\u03c6T_n in the "+` and `"for shear, so \\u03c6V_n falls to..."`. After: `φ` (renders φ).
2. Detailing, Maximum stirrup spacing (ACI), step title showed raw TeX "V_{s,req}=0.00\text{ kip }does not exceed the threshold." Before: `` `V_{s,req}=${fmt(VsReq)}\\text{ kip }${tight?"exceeds":"does not exceed"} the threshold.` `` After: `` `V_s,req = ${fmt(VsReq)} kip ${tight?"exceeds":"does not exceed"} the threshold.` ``
3. Shear, Table 22.5.5.1 row titles and the size-effect warning: "A_{v,min}" → "A_v,min" (plain text).
4. Validation, Mandatory Code Limits: an unbounded D/C printed "D/C = — exceeds 1.00". Before: `msg:"D/C = "+fmt(r.dcT)+" exceeds 1.00."` (also `r.dcM`, `r.dcV_eff`). After: `msg:"D/C = "+(isFinite(r.dcT)?fmt(r.dcT):"≫1 (no capacity)")+" exceeds 1.00."`.
5. ASD, Load Rating variable table: "Allowable capacity (=M_{all})" → "Allowable capacity (= M_all)".

### Check case (default project, Beam Capacity: ACI 318-19, 12 × 18 in., 3 #5 + 3 #5, #4 @ 6 in., combinations 1.2D + 1.6L (T_u = 13.5 k-ft), 1.2D + 1.0W + L, 0.9D + 1.0W; title block filled for the test)
- 8 sections: 1 Input Echo (4 subsections), 2 Summary & Dashboard (3), 3 Flexure (5), 4 Shear (4), 5 Torsion (4), 6 Serviceability (1), 7 Detailing (13), 8 Validation (3). 37 letter pages.
- Result lines: Flexure and Shear N/A for every combination (M_u = V_u = 0); Torsion, 1.2D + 1.6L: torsional capacity D/C ≫1 FAIL (A_ℓ = 0, so φT_n = 0), cross-sectional limit 0.82 PASS, combined V+T 0.63 PASS; Detailing: clear cover 1.00 PASS … maximum closed-stirrup spacing for torsion 1.14 FAIL, longitudinal torsion steel ≫1 FAIL, crack control 0.36 PASS — the dashboard's values.
- Links: dashboard torsion rows "see §5.2"; Section Capacities "φM_n: see §3.3 · φV_n: see §4.2 · φT_n: see §5.2 · M_cr: see §6.1".
- ACI with loads (M_u = 120 / −60 / 120 k-ft) : 40 pages, flexure 1.92 FAIL / 0.96 PASS / 1.92 FAIL; "Positive: see §3.3 · Negative: see §3.4". AASHTO T-beam (+250 / −80 k-ft): 7 sections (no Torsion), 24 pages. ASD tab with its built-in inputs (f′c 3,000 psi, b_eff 90, d 28.5, A_s 8.00, M_DL 250, M_LL+I 400): 3 sections, 7 pages, Inventory RF 0.26 FAIL, Operating RF 0.61 FAIL.

### Verification (Tier 1)
- `node tests/check-syntax.mjs "Concrete Beam Capacity.html"`: the shell's scripts pass; the four srcdoc scripts fail **identically on main** (the checker reads the HTML-entity-encoded srcdoc text). The decoded Beam Capacity and ASD apps pass `node tests/check-syntax.mjs` (all scripts).
- **No result change:** headless Chromium (tests/lib.mjs `openPage`, the suite's CDN libraries served from `npm pack` copies at the pinned versions), origin/main vs branch, 5 Beam Capacity cases (default; ACI with three combinations incl. an identical one and computed service stress; AASHTO T-beam ±M; ACI without stirrups; AASHTO f′c = 12 ksi, f_y = 90 ksi) and the ASD tab (positive and negative moment) in each: `computeAll()`, `allChecks()`, `detEnvelope()`, `VALIDATION`, the status chip and the ASD `compute()` are identical apart from the new `ci` / `id` fields and the detailing step title of D11-4 item 2 (a text string inside the result object). On-screen tab text differs only by the link text and the D11-4 fixes. No console errors.
- Report PDFs (print media, `preferCSSPageSize`) looked at: cover, references/TOC, Summary dashboard with links, a combination with its result block, Torsion and Detailing results, Validation, ASD Summary/Analysis/results, header and footer boxes. Every "see §" link and TOC entry resolves to an element in the report.
- Headless click test in the suite: dashboard Flexural capacity → Flexure tab, card `flexC0` expanded at the top of the output panel; Shear "(A_t/s)_req,T" → Torsion `torC0`; ASD "M_all" → Analysis `anCap`. The page itself does not scroll (header stays visible). No console errors.

### Other copies
- None changed. The Development & Splice tab (copy of `ACI Rebar Development Length.html`) is untouched; its own print report is not in the D11 format and is left for the rebar tool's D11 PR (then synced, CLAUDE.md §3).

### Open items
- **Flexure reference in AASHTO mode:** the dashboard (`allChecks`) cites "ACI 9.3.3 / 22.2" for flexural capacity in AASHTO mode as well, and the flexure steps cite ACI articles; the report repeats the tool's citations. Not changed (a code-reference change, CLAUDE.md §4).
- **AASHTO edition label** "9th Edition" vs provisions following the 10th Ed. (open item O12) — the references row says "edition: verify".
- **Unbounded D/C display on screen:** the dashboard and the status chip print the raw ratio when a detailing "provided" value is zero (e.g. 878431372549.02, "DCR 10000000000.00"); the report prints "≫1". Not changed on screen.
- The default title block no longer carries "MBTA — Mini-Highs" (blanked by W11); an empty project prints "Untitled" on the cover and in the footer.

## 2026-10-18 — PR: claude/cbc-rebar-sync — Development & Splice tab: D11 calculation-sheet report and §6 links, synced from the rebar tool (Tier 1, display only; PR #289: https://github.com/mlococo88/All-Structural/pull/289)
- **Engineer request:** AUDIT.md D11; CLAUDE.md §3 sync of the duplicated ACI rebar app. The change itself is recorded in `fixlog/ACI Rebar Development Length.md`, entry "2026-10-18 — PR: claude/rebar-d11-report" (D11 report, D11 links, the Ctrl+P and hook-title display fixes); this branch contains that commit.
- **Scope:** only the Development & Splice srcdoc (`#suite-frame-dev`). The suite shell and the Beam Capacity and ASD srcdocs are **byte-identical** to main (everything before and after the dev srcdoc compared byte for byte).
- **Editing method:** as in the 2026-10-12 and D11 entries: the srcdoc was decoded (`&quot;` → `"`, `&amp;` → `&`), edited by exact-string replacement (the same 9 replacements as the standalone tool, each anchor found once), re-encoded (`&` → `&amp;`, `"` → `&quot;`) with CRLF kept, and put back. A decode → encode of the unedited file reproduced it byte for byte before editing.
- **Intentional differences kept** (embedded vs standalone, unchanged): screen/print layout CSS for the frame (`.appwrap`, `html,body` heights, `.layout`), no "All tools" link, no "Use / Share shared project info" buttons and no BridgeXfer scripts (the shell has them), own autosave key `rcsuite.rebar_autosave_v1` with the one-time read of `rebar_aci_autosave_v1`. After the sync the decoded tab differs from the standalone file only by these and by one new line: `const REBAR_RPT_TOOL = "Concrete Beam Design Suite — Development & Splice";` (print footer "<project> (Concrete Beam Design Suite — Development & Splice)", as the other two tabs print "(Concrete Beam Design Suite — …)").
- **Cover:** the tab prints its own cover, references and contents. The shell has no print or cover of its own; each tab prints its own report (as Beam Capacity and ASD do since D11-1 / D11-2).
- **Provision:** none. No formula, factor, unit, code reference or result changed. **Saved data:** none (`rcsuite.rebar_autosave_v1`, `rebar_aci_projects_v1`, `rebar_aci_inputTab_v1` untouched).
- **Check case (default, in the suite):** 7 sections, 17 letter pages (decoded tab printed on its own), result lines l_d 47.43 / l_dh 23.92 / l_dc 18.97 / l_st 61.66 / l_sc 30.00 in., f′c PASS; links "l_d: see §2.3; l_dh: see §3.3; l_dc: see §4.1; l_st: see §5.2; l_sc: see §6.1".
- **Verification:** `node tests/check-syntax.mjs "Concrete Beam Capacity.html"`: the shell's scripts pass; the four srcdoc scripts fail identically on main (the checker reads entity-encoded text); the decoded Development & Splice app passes. In the suite (headless Chromium, the tab's libraries from npm pack copies), main vs branch for the 5 cases of the rebar entry: every computed value, every tab's text (without the "Worked in" lines), the dashboard and the autosave identical; report built inside the frame: 7 sections, every internal link resolves, 0 KaTeX errors; dashboard links switch the tab and show the card (5–7 per case); the shell page does not scroll. Report PDF of the decoded tab (default 17 pages, AASHTO case 16) looked at. Console messages identical to main (the other tabs' CDN libraries are not served in the test), except in the #14 / f′c 2,500 case, where building the report (done only on the branch side) adds the pre-existing KaTeX "×" warnings of the ×4/3 step.
- **Other copies:** `ACI Rebar Development Length.html` (same change, branch claude/rebar-d11-report).
- **Open items:** those of the rebar entry.

## 2026-10-19 — PR: claude/cbc-rebar-sync-compsplice — Development & Splice tab: Comp. Splice cites AASHTO 5.10.8.4.5a in AASHTO mode, m = 1.0 shown, synced from the rebar tool (code reference change, no result change; PR #323: https://github.com/mlococo88/All-Structural/pull/323)
- **Engineer decision 2026-10-19;** CLAUDE.md §3 sync. The change, the code-text comparison (the AASHTO expressions with m = 1.0 equal the psi expressions the tab uses), before/after and check case are in `fixlog/ACI Rebar Development Length.md`, entry "2026-10-19 — PR: claude/rebar-aashto-compsplice" (C1); this branch contains that commit.
- **Scope:** only the Development & Splice srcdoc (`#suite-frame-dev`): `calcCompSplice` comments, `tabCSplice` first line, new `tabCSpliceAASHTO`, `rebarRefs` AASHTO rows, `rebarResultRows` compression-splice ref. ACI mode unchanged. The shell and the Beam Capacity and ASD srcdocs are byte-identical to main.
- **Editing method:** as in the 2026-10-18 sync: decode (`&quot;`, `&amp;`), the same 5 exact-string replacements as the standalone tool (each anchor found once), re-encode with CRLF. The decode → encode of the unedited file reproduced it byte for byte first. The suite-specific differences of the tab (layout CSS, no All-tools link or share buttons, `rcsuite.rebar_autosave_v1`, `REBAR_RPT_TOOL`) are unchanged: the standalone-vs-embedded diff is the same as on main apart from line numbers.
- **Check case:** AASHTO #9, f_y 80 ksi, f′c 2.5 ksi: l_sc = 1.0×(0.9×80.0 − 24)×1.128×4/3 = 72.19 in., before and after.
- **Verification:** decoded tab passes `node tests/check-syntax.mjs` (the four srcdoc scripts of the whole file fail identically on main: entity-encoded text). In the suite, main vs branch, 6 cases: every computed value, the dashboard and the autosave identical; tab text differs only on Comp. Splice in the 3 AASHTO cases; report in the frame builds 7 sections, all links resolve, 0 KaTeX errors.
- **Other copies:** `ACI Rebar Development Length.html` (same change).

## 2026-10-19 — PR: claude/aashto10-cbc-rebar — Development & Splice tab: AASHTO mode to AASHTO LRFD 10th Ed. (2024) §5.10.8, synced from the rebar tool (calculation change; PR #337: https://github.com/mlococo88/All-Structural/pull/337)
- **Engineer request / CLAUDE.md §3 sync.** The change, before/after code, provisions and check cases are in `fixlog/ACI Rebar Development Length.md`, entry "2026-10-19 — PR: claude/aashto10-rebar" (E1–E5). This branch is based on that branch (not merged yet) and contains its commit.
- **What changes in this tab (AASHTO mode only; ACI mode unchanged):** tension ℓd per 5.10.8.2.1a (Eqs. 5.10.8.2.1a-1/-2), λrc per 5.10.8.2.1c (new input βt, default 0), hooks per 5.10.8.2.4/.4a/.4b (new input R, default the minimum standard bend), f′c up to 15 ksi (10 ksi lightweight), tension laps with the new ℓd, compression renumbered to 5.10.8.2.2a, label "AASHTO LRFD 10th Ed. (2024) §5.10.8".
- **Editing method:** as in the earlier syncs: the `#suite-frame-dev` srcdoc was decoded (`&quot;` → `"`, `&amp;` → `&`; decode → encode of the unedited file reproduced it byte for byte), the same 36 exact-string replacements as the standalone tool were applied (each anchor found once), re-encoded with CRLF kept, and put back; the decoded tab read back from the file equals the edited text byte for byte.
- **Copy proof:** the line diff standalone ↔ decoded tab (the intentional embedded differences: frame layout CSS, no All-tools link / share buttons / BridgeXfer, `rcsuite.rebar_autosave_v1` with the one-time read of `rebar_aci_autosave_v1`, `REBAR_RPT_TOOL`) is 137 lines on main (main standalone vs main tab) and the same 137 lines, identical in content, after the sync (branch standalone vs branch tab). So outside those intentional differences the tab is byte-identical to the standalone file of claude/aashto10-rebar.
- **Check case:** as the rebar entry, in the suite: #5 / #8, f′c 4 / 8 ksi, fy 60 ksi: ℓd 20.53 / 14.52 / 52.57 / 37.17 in., ℓdh 15.93 / 10.35 / 38.32 / 24.03 in., Class B lap 26.69 / 18.87 / 68.33 / 48.32 in. (before 18.75 / 13.26 / 48.00 / 33.94; 11.88 / 8.40 / 19.00 / 13.44; 24.38 / 17.24 / 62.40 / 44.12).
- **Saved data:** no key or format change; the two optional fields (`betaT`, `hookR`) default to 0 / blank when absent (checked with an older `rebar_aci_autosave_v1` read by the suite).
- **Verification:** decoded tab passes `node tests/check-syntax.mjs`. In the suite frame (headless Chromium, KaTeX / Plotly from npm pack; the other tabs' CDN libraries blocked), the 11 cases of the rebar entry: every computed value and hero value equal to the standalone branch file; the two ACI cases identical to main's suite (values, notices, dashboard, tab texts, report text); report builds 7 sections, every internal link resolves, 0 KaTeX errors.
- **Other copies:** `ACI Rebar Development Length.html` (PR claude/aashto10-rebar). Open items: see the rebar entry.

## 2026-10-19 — PR: claude/aashto10-cbc-capacity — Beam Capacity tab: shear φ for lightweight concrete per AASHTO LRFD 10th Ed. 5.5.4.2; AASHTO edition stated as 10th Ed. (2024) (calculation change; PR #340: https://github.com/mlococo88/All-Structural/pull/340)
- **Branch:** based on claude/aashto10-cbc-rebar (Development & Splice tab sync, not merged yet) so the two PRs on this file do not conflict; it contains those commits. This entry changes only the `#suite-frame-capacity` srcdoc.
- **Editing method:** as the earlier entries: decode (`&quot;`, `&amp;`; decode → encode of the unedited file reproduced it byte for byte), 6 exact-string replacements (each anchor found once), re-encode with CRLF kept; the decoded tab read back equals the edited text byte for byte.

### K1. Shear resistance factor, lightweight concrete   [calculation change (§4)]
- **Where:** `shear()`, AASHTO branch, anchor `const phi = 0.90;   /* AASHTO LRFD 10th Ed. 5.5.4.2`.
- **Before:** `const phi = lam<1 ? 0.80 : 0.90;   /* 5.5.4.2: shear 0.90 normal weight, 0.80 lightweight */`
- **After:** `const phi = 0.90;   /* AASHTO LRFD 10th Ed. 5.5.4.2: shear in reinforced concrete 0.90 for normal weight and lightweight concrete (was 0.80 when lambda < 1) */`
- **Provision:** AASHTO LRFD 10th Ed. (2024) Art. 5.5.4.2, φ for shear and torsion in reinforced concrete sections: 0.90 normal weight, 0.90 lightweight. Less conservative than before; affects only λ < 1 (φV_n, DCR, and the A_v,min trigger 0.5φV_c of 5.7.2.3, which uses `sh.phi`). ACI mode unchanged.
- **Check case (AASHTO, default section 12 × 18 in., f′c 4 ksi, fy = fyt 60 ksi, 3 #5 bottom, #4 stirrups 2 legs @ 6 in., λ = 0.85, one combination Mu = 40 k-ft, Vu = 30 kip, no torsion):** d = 15.19 in., d_v = 14.24 in.; ε_s = 0.002362 → β = 1.732, θ = 37.27°; V_c = 0.0316 × 1.732 × 0.85 × √4 × 12 × 14.24 = 15.90 kip; V_s = 0.40 × 60 × 14.24 × cot 37.27° / 6 = 74.87 kip; V_n = min(90.77, 0.25 × 4 × 12 × 14.24 = 170.9) = 90.77 kip. Before φ = 0.80: φV_n = 72.62 kip, DCR = 30/72.62 = 0.413. After φ = 0.90: φV_n = **81.69 kip**, DCR = **0.367**. A_v,min trigger 0.5φV_c: 6.36 → 7.16 kip (required either way). λ = 1.0 and ACI cases identical to main.

### K2. Edition labels (no result change)
- Code selector "AASHTO LRFD 9th" → "AASHTO LRFD 10th (2024)"; input echo "AASHTO LRFD 9th Ed." → "AASHTO LRFD 10th Ed. (2024)"; `cbcCodeLabel()` "AASHTO LRFD, 9th Edition" → "AASHTO LRFD, 10th Edition (2024)"; references row "(labelled 9th Edition in this tool; some provisions follow the 10th Ed. — edition: verify)" → ", 10th Ed. (2024)"; Serviceability card title "Factored cracking moment with the 9th-Edition γ factors" → "Factored cracking moment with the γ factors" (ref "AASHTO 5.6.3.3, Eq. 5.6.3.3-1").
- Basis: the 2026-10-19 inventory lists the tab's other AASHTO items as matching the 10th Ed. (Eq. 5.4.2.4-1, 5.4.2.6, 5.4.2.8, 5.4.3.1, 5.6.2.1, 5.6.2.2, 5.6.3.3, 5.6.7, 5.7.2.3, 5.7.2.5, 5.7.2.6, 5.7.2.8, 5.7.3, 5.7.3.3, 5.7.3.4.1, 5.7.3.4.2, 5.10.1, 5.10.3.1.1, 5.10.3.1.2). Re-checked against the 10th Ed. text here: 5.5.4.2 (K1) and 5.6.3.3 (γ1 = 1.6, γ3 values; see open item).
- **Verification:** decoded tab passes `node tests/check-syntax.mjs`. Headless, main vs branch, Beam Capacity frame: the check case above (only `phi` and `phiVn` differ, validation identical); AASHTO λ = 1.0, ACI λ = 0.85 and ACI λ = 1.0 identical. No page errors.

### Open items (not changed)
- **γ3 selector (5.6.3.3):** the options read "0.67 — A615 Gr 60", "0.75 — A706 Gr 60", "0.76 — A615 Gr 75". In the 10th Ed., A615 Gr 75 is 0.75 and 0.76 is A615 Gr 80 (A706 Gr 80 = 0.80 and A1035 Gr 100 = 0.67 are not offered). The 0.76 value is ≥ the Gr 75 value (conservative), but the label names the wrong grade. Relabel to "A615 Gr 80" and/or add options? Engineer decision.
- Pre-existing (inventory): the dashboard cites "ACI 9.3.3 / 22.2" for flexure in AASHTO mode.

## 2026-11-01 — PR: claude/rpt-cbc — one combined Report tab in the suite shell, a chapter per tab; Development & Splice tab synced with the rebar tool's Report tab (CBRP / RBRP; display only, no calculation change) (PR #544: https://github.com/mlococo88/All-Structural/pull/544)

The file uses CRLF line endings; keep them. Every code site is tagged `CBRP` (suite shell, Beam Capacity and ASD tabs) or `RBRP` (Development & Splice tab).

### Engineer decision (2026-11-01)
Concrete Beam Capacity: ONE combined Report tab, a chapter per sub-app. The coordinator's rollout rules apply (shared viewer `shared/report.js`, worked steps `shared/steps.js`, values are the tool's own numbers, D11 print reports kept, no new saved data).

### CBRP-1. Suite shell: "Report" suite tab
- **Head:** the `#suite-report` CSS (anchor `/* CBRP: the combined Report tab`), then KaTeX 0.16.11 (`katex.min.css`, `katex.min.js`, the same pinned version and URL the Beam Capacity tab already loads; no new library), `shared/steps.js`, `shared/report.js` (classic scripts, relative path).
- **Nav / stage:** `<button class="suite-tab" id="suite-tab-report" data-target="report">Report</button>` and `<div class="suite-frame-wrap" data-app="report"><div id="suite-report"></div></div>`; the existing `show()` switches to it like the other tabs.
- **Script** (anchor `/* CBRP (2026-11-01): the suite's combined Report tab`, before BridgeXfer): `model()` asks each tab for its chapter (`cbcRptModel()`, `asdRptModel()`, `rbrModel()`), prefixes every step scope and cross-reference (`cap:`, `asd:`, `dev:`; `[[tab:…]]` → `[[tab:<chapter>/<tab>]]`), groups the Beam Capacity / ASD steps by topic (`SharedSteps.group`), joins the references of all chapters in a last chapter, and mounts the viewer. `go()` follows a tab link: the suite tab, then that tab's own tab (button of its tab bar, or `rbrGoto` on Development & Splice). A `beforeprint` listener prints the report alone while the Report tab is shown. The report is rebuilt each time the tab is shown; the collapsed sections are kept in memory.
- **Title block / running header:** the Beam Capacity tab's project fields (Project, Project No., Calculated by, Date, Checked by, Checked date); no owner cell.
- **Chapters:** A. Beam Capacity — Inputs, Summary of checks (`allChecks()`, each D/C linked to its worked step), Flexure / Shear / Torsion (every load combination; an identical combination refers to the first), Serviceability, Detailing (`detEnvelope()`), Validation notices. B. ASD Beam Calcs — Inputs, Analysis and rating. C. Development & Splice — the rebar tool's report (`rbrModel()`). D. References.

### CBRP-2. Beam Capacity tab: `cbcRptModel()` (anchor `SUITE REPORT CHAPTER (CBRP, 2026-11-01)`, before `function refresh(){`)
- `cbcRptFlex`, `cbcRptShear`, `cbcRptTor` follow `workFlexure`, `workShear`, `workTorsion` equation by equation; serviceability follows `buildServTab` (incl. `fsDeriv` lines and the AASHTO 5.6.3.3 minimum-reinforcement check); detailing uses each check's own `deriv` lines and a provided-vs-required step.
- **Values:** every step value is the tool's own (`CC.combos[i].F`, `.pf`, `.phiMn`, `.dcM`, `.sh`, `.share`, `.tor`, `.svc`, `.det`; `allChecks`, `detEnvelope`, `serviceSteelStress`). Display-only quantities shown inline exactly as the tabs show them: ε_tl = f_y/E_s + 0.003 (ACI), the AASHTO M_cr factored and min(M_cr, 1.33 M_u) (both computed inline by `buildServTab` and `allChecks` too), combined stress / limit and (A_v/s)_req+2(A_t/s)_req over provided (the ratios `allChecks` uses).
- Steps are plain objects in the `shared/steps.js` format (this tab does not load shared scripts); references get the edition: "ACI 318-19 …", "AASHTO LRFD 10th Ed. …".

### CBRP-3. ASD Beam Calcs tab: `asdRptModel()` (anchor `SUITE REPORT CHAPTER (CBRP, 2026-11-01)`, before `function refresh(){`)
- Follows `buildAnalysisTab`: E_c, n, ρ, k / kd (rectangular or T-section), j / z, M_conc, M_steel, M_all per level, RF per level and RF ≥ 1.00; inputs tables as the Input Echo tab; the section drawing (`drawSection`); a rating table linked to the steps. Values from `CC` (`compute()` of the last refresh).

### RBRP (Development & Splice tab): synced from `ACI Rebar Development Length.html` (CLAUDE.md §3)
- The same edits as PR #536 (fixlog `ACI Rebar Development Length.md`, entry "claude/rpt-acirebar"): shared scripts, the tab's own Report tab button, `render()` / `switchTab()` / `beforeprint` changes, the RBRP block. **Editing method:** the `#suite-frame-dev` srcdoc was decoded (`&quot;` → `"`, `&amp;` → `&`; decode → encode of the unedited file reproduces it byte for byte), the same scripted exact-string replacements as the standalone tool applied (each anchor found once), re-encoded with CRLF kept. The intentional embedded differences (frame layout CSS, no All-tools link / share buttons / BridgeXfer, `rcsuite.rebar_autosave_v1`, `REBAR_RPT_TOOL`) are unchanged. The srcdoc base URL is the suite's, so `shared/` resolves next to the suite file.
- **Tools that contain this snippet:** `ACI Rebar Development Length.html` and `Concrete Beam Capacity.html` (Development & Splice tab).

### shared/report.js
- Optional `section.part` (chapter heading): see `fixlog/shared-report.md`, entry "claude/rpt-cbc". Additive; Steel Bridge / Spread Footing report tests pass.

### Saved data / provisions
- Nothing new is saved; no key or format change (`rcbeam_v2_*`, `asd_v1_*`, `rcsuite.rebar_autosave_v1`, `rebar_aci_*`). The ASD and Beam Capacity tabs' `S.ui.tab` are not touched by the report.
- **Provision:** none. No formula, factor, unit, code reference or result changed.

### Check case (Beam Capacity default section, ACI, 12 × 18 in., 3 #5 bottom / 3 #5 top, #4 stirrups @ 6 in., f′c 4 ksi, f_y 60 ksi; combination 1: M_u 85 kip-ft, V_u 30 kip, T_u 13.5 kip-ft, A_ℓ 1.2 in²)
- Report = tab values: torsion T_n,t = 2(86.06)(0.0333)(60.00) cot 45° / 12 = 28.69 kip-ft, T_n,ℓ = 2(86.06)(1.200)(60.00)/42.00 · tan 45° / 12 = 24.59 kip-ft, φT_n = 0.75 × 24.59 = 18.44 kip-ft, DCR = 13.50 / 18.44 = 0.732; cross-sectional limit 423.7 / 474.3 psi = 0.893.

### How verified (headless Chromium; KaTeX 0.16.9 / 0.16.11, Plotly 2.27.0 / 2.32.0, three 0.160.0 from npm pack)
- 3 cases set in the Beam Capacity tab (ACI default section with three combinations incl. a hogging one, torsion 13.5 kip-ft, A_ℓ 1.2 in², service stresses for ±M_s; AASHTO T-beam 4+2 #9 / 2 #6, f_y 80 ksi, two combinations; ACI without stirrups or torsion, one combination, project fields with quotes): 105–209 steps, 32–58 topics, 35–49 cross-references, 18 numbered sections in 4 chapters; 0 unresolved or duplicate references, 0 KaTeX errors, no NaN / undefined in `SharedReport.text()`; 21–39 spot values per case equal the tabs' values exactly (per combination φM_n, M_n, c, φ, ε_t, DCR, V_c, V_n, φV_n, shear DCR (shared with torsion when it applies), T_th, A_cp, T_n, torsion DCR, A_ℓ,min; M_cr, f_r; ASD k, z, n, M_all, RF; development ℓd, ℓdh, ℓst).
- Building the report leaves every tab's state (`S` of Beam Capacity and ASD, the Development & Splice inputs and `currentTab`) and localStorage unchanged.
- main vs branch, same 3 cases: the text of every tab of the three apps (Beam Capacity 9–10 tabs, ASD 4, Development & Splice 6 with dashboard), the Beam Capacity and ASD results (`CC`) and localStorage identical.
- Tab links open the suite tab and the tab's own tab (Beam Capacity · Shear; Development & Splice · Tension Splice); Ctrl+P on the Report tab prints the combined report alone with the running header and page numbers (default case: 36 letter pages); 1280 and 390 px: no horizontal page scroll. 0 console errors.
- `node tests/check-syntax.mjs "Concrete Beam Capacity.html"`: the shell scripts pass; the srcdoc scripts fail identically on main (the checker reads entity-encoded text); each decoded tab (capacity, ASD, development) passes.
- `node tests/engine/run.mjs report steps steps-groups report-wiring`: 14 passed (shared/report.js changed).

### Open items
- At 390 px the suite's top bar (existing) shows only the first tabs; the Development & Splice and Report buttons are off screen (as Development & Splice is on main). Not changed (390 px layout fixes are a separate task).
- The Development & Splice tab keeps its own Report tab (synced copy) besides the suite's combined one.
- Beam Capacity's flexure steps work the layer with the largest moment and give the other layers in the layer table, as the Flexure tab does.


## 2026-11-01 — PR: claude/retire-cbasd — the address #asd / #dev / #capacity opens that suite tab (CBAR; UI only)

- **Why:** "Concrete Beam ASD.html" is retired (engineer decision, 2026-11-01). It now redirects to this file's ASD tab, and the tool list links to it directly. This is a cross-tool change allowed in one PR (CLAUDE.md §7 exception).
- **Where:** the suite shell script, in `DOMContentLoaded`, after the `.suite-tab` click handlers (anchor `CBAR (2026-11-01)`).
- **Added:**
  ```js
  var h0=String(location.hash||'').replace(/^#/,''); if(h0==='asd'||h0==='dev'||h0==='capacity') show(h0);
  ```
  `show()` is the existing tab switch: the same as clicking the tab, including the request for the Beam Capacity values when the ASD tab opens.
- **Behaviour:** without a hash nothing changes (Beam Capacity opens). No calculation, no saved data, no key changed.
- **Verified:** headless Chromium. No hash → Beam Capacity; `#asd` → ASD Beam Calcs; `#dev` → Development & Splice; `#capacity` → Beam Capacity. The console shows only the "failed to load" messages of the CDN files the test blocks, the same as without a hash.

## 2026-11-01 — PR: claude/cbc-hide-dev-report — the Development & Splice tab's own Report tab button removed in the suite (CBRP-2; display only)
- **Coordinator / engineer (2026-11-01):** every report self-contained; inside the suite the combined Report tab (chapter C. Development & Splice, built by the same `rbrModel()`) covers the embedded rebar app, so its own Report tab is not shown. The standalone `ACI Rebar Development Length.html` keeps its Report tab.
- **Where:** `#suite-frame-dev` srcdoc, the tab bar: the line `<button class="tab" data-tab="report">Report</button>` (entity-encoded in the srcdoc) is replaced by the comment `<!-- CBRP-2 (2026-11-01): no Report tab button in this embedded copy; the suite's combined Report tab (chapter C) covers it -->`. The RBRP code stays in the embedded copy (the combined report calls its `rbrModel()`; `rbrGoto` / `switchTab` serve the combined report's links).
- **Intentional embedded difference (CLAUDE.md §3):** add this to the list of differences between the standalone tool and the embedded copy (frame layout CSS, no All-tools link / share buttons / BridgeXfer, `rcsuite.rebar_autosave_v1`, `REBAR_RPT_TOOL`). *(CBMR, 2026-11-12, PR #1431: "no Report tab button" is removed from this list again: the button is back. The standalone file is a redirect page since RBRT #804, so no copy is left to differ from.)* Tools that contain the rebar snippet: `ACI Rebar Development Length.html`, `Concrete Beam Capacity.html` (Development & Splice tab).
- **How verified:** headless Chromium, origin/main vs branch: the Development & Splice tab bar has no Report button on the branch (main: it had); the six result tabs' text, the combined Report tab's text (`SharedReport.text`), its tab links (Development & Splice · Tension Splice) and localStorage identical; 0 page errors.
- **Provision:** none. **Saved data:** none (the Report tab was never saved as `currentTab`).
- **Also fixed (combined report, display only; found while testing):** an identical load combination's note linked to `[[<chapter><first combination>/DCR]]`; when that combination's torsion is negligible its torsion work has no DCR step, so the default project had one unresolved link ("§?") in §5.3. The note now links to the first step of that combination's work (`fx…/Mu`, `sh…/d`, `tq…/Acp`). Anchor in the Beam Capacity srcdoc: `Same factored actions as Combination`. Check: default project, 0 unresolved references after (1 before).

## 2026-11-01 — PR: claude/rpt-onscreen-print — combined Report tab: no "On screen: ." in print (CBRP-3 / RBRP-2; display only)
- **Problem:** as in the rebar tool: the shared viewer hides tab links in print, so "On screen: [[tab:…|… tab]]." notes printed "On screen: .".
- **Fix:** every such note is one link whose text is the phrase: Beam Capacity chapter (`cbcRptModel`: Summary of checks note, the per-combination notes, the serviceability and detailing notes), ASD chapter (`asdRptModel` scope note), e.g. `'On screen: [[tab:tabDetail|Detailing tab]].'` → `'[[tab:tabDetail|On screen: Detailing tab]]'`; Development & Splice tab: the rebar tool's RBRP-2 edits (entry in `fixlog/ACI Rebar Development Length.md`, same PR). Applied by the same script to the decoded srcdocs (decode → regex → re-encode, CRLF kept).
- **§3:** tools that contain the rebar snippet: `ACI Rebar Development Length.html`, `Concrete Beam Capacity.html` (Development & Splice tab); the standalone ↔ embedded diff is unchanged apart from line numbers.
- **How verified:** printed combined report has no "On screen: ." fragments (main had them); combined-report checks (3 cases) and main-vs-branch tab texts, results and storage unchanged. **Provision:** none. **Saved data:** none.

## 2026-11-02 — PR: claude/phone-print-cbc — Phone / tablet: suite bar wraps, the three tabs go to one column; Report: "see see §" (PHN; display only, no calculation change)

Engineer-approved overnight job (2026-11-02): phone layout at 390 / 768 px and report print polish, one PR per tool. Every code site is tagged `PHN`.

### PHN-1. Suite bar wraps below 900 px   [display only]
- **Problem:** `#suite-nav` is a single 46 px row (`flex:0 0 46px; height:46px`). The page does not scroll, so the tabs that do not fit were cut off: at 390 px "ASD Beam Calcs", "Development & Splice", "Report", "All tools" and the share buttons; at 768 px "Report" and the share buttons. Those tabs could not be opened on a phone.
- **Where:** the suite page's own `<style>`, after `@media(max-width:1000px){#suite-report .rp-body{…}}`.
- **Added:**
```css
@media screen and (max-width:899px){#suite-nav{flex:0 0 auto;height:auto;flex-wrap:wrap;row-gap:0;padding:0 8px;} .suite-tab{padding:9px 12px;} #suite-brand{border-right:none;} #suite-xfer{margin-left:0;padding:4px 0 6px;flex-wrap:wrap;}}
```

### PHN-2. Beam Capacity and ASD Beam Calcs frames: one column below 900 px   [display only]
- **Problem:** both srcdoc frames have no small-screen layout. The input panel (`flex:0 0 33%`) stays beside the output panel, and the 6-column title grid has `minmax(120px,1fr)` columns. At 390 px the input panel was about 110 px wide, the output about 260 px, and the title grid was cut off. Nothing widened the page: it was clipped, with `html,body{overflow:hidden}`.
- **Where:** in each of the two frames (`suite-frame-capacity`, `suite-frame-asd`), before the `</style>` that follows `input.autoD{background:#F1F5F9;…;cursor:default;}`. The anchor occurs twice, once per frame, and both copies get the same block.
- **Added (in each frame):**
```css
@media screen and (max-width:899px){
  html,body{height:auto;overflow:visible}
  #app{height:auto}
  #projGrid{grid-template-columns:repeat(2,minmax(0,1fr))}
  #main{display:block}
  #inputPanel{max-width:none;overflow:visible;border-right:none;border-bottom:1px solid var(--color-border);padding-bottom:16px}
  #outputPanel{overflow:visible;padding:0 10px 40px}
}
```
- Inputs (with their tab bar) now sit above the outputs (with their tab bar); both bars already wrap. The frame's page scrolls; the panels do not scroll on their own, so the KaTeX page-scroll trap (#524) cannot occur.

### PHN-3. Development & Splice frame: the one column never grows past the window   [display only]
- **Problem:** below 980 px `.layout{grid-template-columns:1fr}` grew to the min-content width of the panels (738 px), so the frame scrolled sideways 364 px at 390 px on every one of its tabs. The Bar Schedule table (`table.vars` in `.subsec`) added another 24 px.
- **Where:** in `suite-frame-dev`, after `@media(max-width:980px){.layout{grid-template-columns:1fr; height:auto;}}`.
- **Added:**
```css
@media screen and (max-width:899px){.layout{grid-template-columns:minmax(0,1fr);} .tabcontent .subsec{overflow-x:auto;}}
```
- **Other copies:** this frame is the embedded copy of `ACI Rebar Development Length.html` (CLAUDE.md §3, known duplicate). The standalone file gets the same check in its own PR.

### PHN-4. Report: "see see §x" in print   [display only]
- **Problem:** the note "Same factored actions as Combination 2: see [[key]]" (Flexure, Shear and Torsion sections, combination 3) printed as "… see see §3.2". In print the shared viewer puts "see " in front of every § link in a note item, and the note already said "see".
- **Where:** the capacity frame's report builder, anchor `text:'Same factored actions as Combination '+(r.sameAs+1)+': see [['`.
- **Before:** `…+': see [['+pre+r.sameAs+…`
- **After:** `…+': [['+pre+r.sameAs+…`
- **Result:** print reads "… Combination 2: see §3.2." (once), and the screen reads "… Combination 2: §3.2" (a link). This is the only "see [[" in the file.

### Checked, no change
- Report → Print report: 35 pages, with the running header and page numbers. Nothing extends past the 7.5 in text width. The PDF text is unchanged apart from PHN-4.

### Smoke test
- `tests/smoke/phone-layout.mjs`: new key `cbc`. It now also counts a visible same-origin frame's sideways scroll as page scroll. It fails on origin/main (suite tabs cut off at 390 and 768 px) and passes on this branch.
- Checked once by hand at 390 and 768 px: every tab inside the three frames (capacity 15, ASD 7, dev 12). The frame never scrolls sideways on this branch. On origin/main the dev frame scrolled 364 px (Bar Schedule 43 px), and the capacity and ASD frames were clipped.

### How verified (no computed result, saved key or hand-off changed)
- origin/main vs this branch, headless Chromium, file://, at 1280 px:
  - The text of the suite and of the visible frame, on load and on the 4 suite tabs, is identical. localStorage after load is identical.
  - The whole-document `textContent` (suite and frames) differs only by PHN-4: the 3 report notes, plus the one source string.
- Screenshots at 900 and 1280 px are pixel-identical (0 differing pixels) on load and on all 4 suite tabs.

## 2026-11-02 — PR: claude/report-retire-aci, PR #685: https://github.com/mlococo88/All-Structural/pull/685 (RBRX-1 synced from ACI Rebar Development Length.html: the Development & Splice chapter of the combined Report gets the tabs' commentary and notes; display only, no result change)
- **What:** the `#suite-frame-dev` srcdoc's `rbrModel()` gets the same edits as `ACI Rebar Development Length.html` (fixlog `ACI Rebar Development Length.md`, entry "claude/report-retire-aci", RBRX-1): `rbComm` / `rbCommSub` (the tabs' `.narr` paragraphs and "Commentary — why & what" notes as report notes, a "Notes and commentary" subsection after each section's worked steps), the product shown before the 1.7 limit in steps `psiTE` / `rlcf`, the by-line and equation-convention note, the "Code checks: n of m pass" note and the Bar Schedule N/P / no-excess wording. The suite's combined Report (chapter C) shows them.
- **Editing method:** the srcdoc decoded (`&quot;` → `"`, `&amp;` → `&`; decode → encode of the unedited text reproduces it), the same scripted exact-string replacements as the standalone tool (each anchor found once), re-encoded. Only the `suite-frame-dev` srcdoc changed.
- **Not applied here (RBRX-2):** the embedded copy keeps its D11 print report for now. Retiring it with the suite's print routing (three frames and the combined Report) is the Concrete Beam Capacity report-retirement PR. Intentional embedded differences: frame layout CSS, no All-tools link / share buttons / BridgeXfer, `rcsuite.rebar_autosave_v1`, `REBAR_RPT_TOOL`, no Report tab button, and (until that PR) the D11 print report.
- **Tools that contain this snippet:** `ACI Rebar Development Length.html`, `Concrete Beam Capacity.html` (Development & Splice tab).
- **How verified:** origin/main vs branch, headless, default suite: the Development & Splice results (`computeFactors`, `calcTension`, `calcHook`, `calcComp`, `calcTensSplice`, `calcCompSplice`) and localStorage (`asd_v1_auto`, `rcbeam_v2_auto`, `rcsuite.rebar_autosave_v1`) identical; the combined Report text differs only in chapter C: 3 lines changed (project note, product limit, schedule note) and 58 added (the commentary, the code-check count); 0 unresolved references. `node tests/check-syntax.mjs "Concrete Beam Capacity.html"` and the decoded dev srcdoc: pass. `node tests/smoke/phone-layout.mjs --tool cbc`: pass.
- **Provision:** none. **Saved data:** none.

## 2026-11-02 — PR: claude/plib-rebar, PR #712: https://github.com/mlococo88/All-Structural/pull/712 — Development & Splice tab: "Saved projects…" dialog and Undo / Redo, synced from ACI Rebar Development Length.html (PLIB)   [display and storage only]
- **Where:** the embedded copy of the rebar app (`<iframe id="suite-frame-dev" srcdoc="…">`), same edits and anchors as the standalone tool:
  see `fixlog/ACI Rebar Development Length.md`, entry "claude/plib-rebar". Applied by script (decode the srcdoc → exact-string edits →
  re-encode with `&amp;` / `&quot;`; CRLF kept). In this copy the title bar has no "← All tools" link, so Undo and Redo are appended to it.
- **Saved data:** `rebar_aci_projects_v1` (shared with the standalone tool, unchanged) and this tab's autosave `rcsuite.rebar_autosave_v1`
  unchanged; no new key. The other two tabs (capacity, ASD) are not changed.
- **How verified:** headless: the frame's `readInputs()`, `computeFactors()` and dashboard text identical to origin/main on load and after
  f′c + 500 psi; Undo / Redo exact; the dialog lists and opens a project saved by the standalone tool. `node tests/smoke/phone-layout.mjs
  --tool cbc`: pass. `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).

## 2026-11-02 — PR: claude/plib-cbc, PR #714: https://github.com/mlococo88/All-Structural/pull/714 — PLIB: Undo / Redo on the Beam Capacity and ASD Beam Calcs tabs   [display only]
- **Before:** each tab's header: New, Save Project, Open (its own projects dialog; Beam Capacity's has Rename and Duplicate), Export /
  Import JSON, Print / PDF. No undo. (The Development & Splice tab got Undo / Redo with the rebar app in PR #712.)
- **Where** (both in the srcdoc of their frame, `#suite-frame-capacity` and `#suite-frame-asd`; edited by script: decode the srcdoc →
  exact-string edits → re-encode with `&amp;` / `&quot;`; the file's CRLF kept):
  - head: after the last library script (capacity: `three@0.160.0/build/three.min.js`; ASD: `katex@0.16.11/dist/katex.min.js`):
    `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`: **Before** `function autosave(){ lsSet(LS_AUTO,JSON.stringify(S)); }` (ASD: `lsSet(LS_AUTO, JSON.stringify(S))`)
    **After** the same plus `if(PLU) PLU.soon(); /* PLIB: one undo step per change (debounced) */` inside the braces (the step is
    recorded 400 ms after the last autosave).
  - before `function init(){`: `var PLU=null; function plibUndoInit(){…}` (anchor `/* PLIB (2026-11-02): Undo / Redo for the`): history
    over `S` without `S.ui` (output tab, collapsed cards, detail combination, print options: views) and, in ASD, without `S.projFromCap`
    (bookkeeping of the title block last received from Beam Capacity); `set` = `mergeState()` of the step with those fields as they are
    now, then `refresh()` (which autosaves; in Beam Capacity it also relays the shared inputs to ASD, as any change does). Buttons Undo,
    Redo after Open; Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z inside the tab.
  - `init()`: `plibUndoInit();` after its first `refresh();` (restoring the session is not a step).
  - opening a project starts a new history: capacity `loadProject()` and `doImport()`; ASD `projDialogGo()` and `doImport()`:
    `if(PLU) PLU.h.reset();` after their `refresh();`. New is a step (it can be undone).
  - ASD only, the live-bridge message listener (anchor `const p=d.data;`): `const plb=PLU?PLU.full():null;` before applying, and after
    its `refresh();` `if(PLU&&PLU.full()!==plb){ PLU.h.reset(); }`: a change relayed from Beam Capacity (section, materials, title
    block; CBC-O13b) is not an undo step but starts a new ASD history, so an undo in ASD never brings back values from before it (at
    start-up the first relay also changes the auto allowables, which would otherwise be a step that undoes nothing).
- **Saved data:** keys `rcbeam_v2_auto`, `rcbeam_v2_projects`, `asd_v1_auto`, `asd_v1_projects` and their formats unchanged; no new key.
- **How verified (headless, scratch scripts):** origin/main vs this branch, `S` (without `ui`) and `CC` of both tabs identical on load,
  after Beam Capacity b_w + 2 in, and after ASD M_DL + 50 / M_LL + 30; Beam Capacity: Undo → results before the change, Redo → after,
  an output-tab change not a step; ASD: two edits, Undo ×2 / Redo ×2 exact, Ctrl+Z one step; a Beam Capacity change relayed to ASD
  leaves ASD with no undo step; no new console errors. `node tests/smoke/phone-layout.mjs --tool cbc`: pass (console errors as on main).
  Header screenshot looked at. `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Open item (raised, not changed):** the ASD Beam Calcs tab's own projects dialog has no Rename / Duplicate (Beam Capacity's and the
  Development & Splice tab's have them).

## 2026-11-02 — PR: claude/cbc-asd-rename, PR #721: https://github.com/mlococo88/All-Structural/pull/721 — ASD Beam Calcs tab: Rename / Duplicate in its projects dialog (PLIB)   [display and storage only]
- **Engineer decision (2026-11-02):** add Rename / Duplicate to the ASD tab's projects dialog, as on the Beam Capacity tab (open item of #714).
- **Before:** the ASD tab's Open dialog (`renderProjDialog()`, frame `#suite-frame-asd`) listed the saved projects (`asd_v1_projects`,
  `{ name: { when, data } }`) with a × Delete button only.
- **Where** (in the srcdoc of `#suite-frame-asd`; edited by script: decode → exact-string edits → re-encode; CRLF kept):
  - after `let PRJMODE="open", PRJSEL=null;`: `asdPutProjects(p, what)`, `renameProject(oldNm, newNm)`, `duplicateProject(nm)` (anchor
    `/* PLIB (2026-11-02): Rename / Duplicate in this tab's projects dialog`), the Beam Capacity tab's functions of the same names adapted
    to this list: Rename moves the item unchanged and keeps its place (a name in use asks before overwriting); Duplicate copies it under
    "<name> (copy)" (or "(copy 2)" …) with `when` set to now (Beam Capacity stamps its copy's `__savedAt` the same way); a refused write
    (`lsSet` false: storage full or blocked) shows a message and changes nothing (the whole list is one write).
  - `renderProjDialog()`, anchor `const acts=el("div","prjActs");`: ✎ Rename and ⧉ Duplicate buttons before × Delete (the row's existing
    `.prjActs button` style), selecting the renamed / copied item after the change.
- **Saved data:** `asd_v1_projects` and its item format unchanged; no new key.
- **How verified (headless, scratch script, two seeded projects):** origin/main vs this branch, the ASD tab's `S` (without `ui`) and `CC`
  identical on load; Rename: item byte-identical under the new name, the other item unchanged; Duplicate: "Beam B (copy)" with the same
  `data`, original unchanged; rename onto an existing name asks, Cancel changes nothing; a refused write (setItem throws
  QuotaExceededError): message shown, storage byte-identical; the renamed project opens with its values. `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).

## 2026-11-03 — PR: claude/report-retire-cbc, PR #726: https://github.com/mlococo88/All-Structural/pull/726 (CBRX: the print reports of the Beam Capacity and ASD Beam Calcs tabs (D11, "Print / PDF" and their "Report Contents" dialogs) and the embedded Development & Splice copy's print report retired after porting what the combined Report tab lacked; "Print / PDF", "Print / PDF Report", Ctrl+P and the browser's Print print the suite's Report from every tab; display only, no result change)

### CBRX-1. What the print reports printed and the combined Report lacked, ported   [display] [no result change]
- **Engineer request (2026-11-03):** retire each tool's old print report by porting it in full into the Report tab (method of #685, #715, #718, #722, #724).
- **Compared:** the three print reports on origin/main (`buildReport()` of the Beam Capacity frame → `#printReport`, of the ASD frame → `#printReport`, of the Development & Splice frame → `#printroot`; print media, KaTeX annotations read as their TeX) against the suite's Report (`#rp-print`, print media) on the branch, with KaTeX loaded and without it. A number counts as present when the Report shows the same value, or more digits that round to it. Cases (scratch script, inputs set in each frame):
  - def: the default project of each tab;
  - c2: Beam Capacity with title block, A_ℓ = 1.2 in², service moments, three combinations (85 / −40 / 60 k-ft, torsion 13.5 / 0 / 5 k-ft), Validation and Combination 2 deselected in the saved report choice; ASD negative moment, inventory only, M_DL 180, M_LL 260 k-ft; Development & Splice AASHTO, #11, f′c 12 ksi, top bar, hook, excess reinforcement;
  - c3: Beam Capacity AASHTO tee (b_w 12, h 30, b_f 48, h_f 6 in), f_y 80 ksi, 4 #9 + 2 #6, two Strength combinations; ASD inventory and operating, M_DL 320, M_LL 500 k-ft.
- **Missing before the port** (Beam Capacity / ASD / Development & Splice, def): 20 / 1 / 1 distinct numbers; besides the print reports' section numbers:
  - Beam Capacity: the tabs' content the chapter does not repeat: the section schematic and stirrup elevation figures, the reinforcement and load-combination tables of the Input Echo, the Summary tab's all-combinations × limit-states table and section capacities, the per-combination flexure / shear / torsion tables and their worked lines (e.g. V_c = 23053 lb, V_s,max = 92212 lb, T_th = 49180 lb-in, T_cr = 196719 lb-in, φT_cr = 12.29 k-ft, T_n,t = 344.3 k-in, M_cr = 307.4 k-in), the "Results — <tab>" D/C lines, the cover and title-block lines (Subject, Sheet, code, tool / author), the front note (what the result lines mean, the omitted combinations) and the footer;
  - ASD: the Summary & Rating tab, the "Results — Load Rating" lines, the cover lines, the front note and the footer;
  - Development & Splice: its content was already in chapter C (#685, synced); only its own print path remained.
- **Ported:**
  - Beam Capacity frame (anchor `CBRX (2026-11-03): the D11 print report (buildReport -> #printReport`): `cbcRxSel()` (the saved choice, read without writing `S`, missing entries true as `normRptOpts`), `cbcRxSet()` (an Include box, "Select all", "Governing combinations only": the dialog's rules, written through `normRptOpts()` and `autosave()`), `cbcRxBoxes()`, `cbcRxHarvest()` (each chosen tab built by its own `buildOutput()` into a detached holder, every card open, a deselected combination's derivation replaced by the dialog's note, as `buildReport` did), `cbcRxResults(tab)` (the result lines of `cbcResultRows`, same PASS / FAIL rule, as a table), `cbcRxAbout()` (cover lines, front note, footer), `cbcRxFilter()` (sections of deselected tabs left out; a link into one goes to its tab "(not in this report)"; a link into an omitted combination goes to its note). `cbcRptModel()`: a deselected combination's subsection in Flexure / Shear / Torsion is the dialog's note (key `omit-<pre><ci>`), the sections are filtered by `cbcRxFilter`.
  - ASD frame (anchor `CBRX (2026-11-03): the D11 print report (buildReport -> #printReport, its &quot;Report Contents&quot; dialog, asdPageCSS)`): `asdRxSel`, `asdRxSet`, `asdRxBoxes`, `asdRxHarvest`, `asdRxResults` (the rating lines with Analysis, else with the Summary, as `buildReport`), `asdRxAbout`; `asdRptModel()` filters its sections by the choice.
  - Shell (anchor `CBRX (2026-11-03): the print reports of the Beam Capacity and ASD Beam Calcs tabs`): `rxRest(M)` reads each harvested tab in order (`rxWalk`) and adds to that tab's section ("As printed: tables, equations, notes and figures", under the tab's card titles, numbered) every table with a number the Report does not show yet (or, for a table that is not a variable list, a row of text it lacks), every equation line with such a number or a remark, every note with a sentence or number it lacks, and every figure it lacks; then "Results — <tab>"; the ASD Summary & Rating tab becomes a section of its own. References: "About the Beam Capacity chapter" / "About the ASD Beam Calcs chapter" (`rxAbout`). Title block: Subject and Sheet added. Without KaTeX an equation line is its TeX source (the Report's step note), and `rxLite` maps the few TeX commands the built-in renderer does not know (`\dfrac`, `\left( … \right)`, `\;` …) so offline lines read cleanly.
  - Include boxes on the Report bar (`rxControls` / `rxWire`): per chapter, the tabs and (Beam Capacity) the combinations with "Select all" / "Governing combinations only", the dialogs' labels. They write the frames' own field `S.ui.rptOpts` (same keys and defaults; no new key or format; no migration needed).
- **After the port:** in all three cases, with and without KaTeX, every number of the three print reports is in the Report except the print reports' section numbers, the "Generated <date time>" stamp, "63.2" of √f′c (the Report shows 63.25; √4000 = 63.246), and "120" of the TeX "120{,}000" (the Report shows 120,000).

### CBRX-2. Print reports and dialogs removed; Print prints the Report from every tab   [display]
- **Removed:**
  - Beam Capacity frame: `buildReport()`, `cbcResultBlock()`, `cbcPageCSS()`, `cbcApplyPageCSS()`, `openRptDialog()`, `closeRptDialog()`, `doPrint()`, `generateReport()`, `#printReport`, `#rptBg` / `#rptDlg` and their CSS and handlers, the D11 `beforeprint` / `afterprint` handlers.
  - ASD frame: the same set (`asdPageCSS`, `asdApplyPageCSS`, `asdResultBlock`, …).
  - Development & Splice frame (synced with ACI Rebar Development Length.html #685, RBRX): `buildReport()`, `rebarPageCSS()`, `rebarApplyPageCSS()`, `rebarResultBlock()`, `#printroot` and its print CSS, its `beforeprint` / `afterprint` handlers; the link-comment of `REBAR_CARDS` updated as in the standalone.
- **Kept:** `cbcRefs`, `cbcResultRows`, `reportTabList`, `defaultRptOpts`, `normRptOpts`, `ASD_REFS`, `REBAR_RPT_TOOL`, `rebarRefs`, `rebarResultRows`.
- **Changed:**
  - "Print / PDF" (Beam Capacity, ASD; tooltip added) → `cbcRxPrint()` / `asdRxPrint()`; "Print / PDF Report" (Development & Splice) → `printReport()`: the shell's `CBRP.printAny()` (shows the Report tab, renders it, `api.print()`); a frame opened alone prints itself.
  - Ctrl+P inside a frame: the same (`keydown`, prevented only when the shell is there).
  - Shell: an inline `beforeprint` script before `shared/steps.js` calls `CBRP.prep()` (from another tab: remembers it and shows the Report), so the browser's Print and Ctrl+P print the Report with its running header; an `afterprint` handler brings the tab of before back. Nothing is saved.
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4).
- **Saved data:** no key or format change (`rcbeam_v2_auto`, `asd_v1_auto`, the project lists, `rcsuite.rebar_autosave_v1`); `S.ui.rptOpts` keeps its keys and defaults, written only by an Include box, as by the dialogs.
- **How verified:**
  - `node tests/check-syntax.mjs "Concrete Beam Capacity.html"`: pass (the three srcdoc frames too).
  - origin/main vs branch, the three cases, with KaTeX: the Beam Capacity `CC`, the ASD `CC` and the Development & Splice results (JSON) identical; the text of every tab of the three frames identical; localStorage identical before and after showing and printing the Report and after visiting every tab; no console errors.
  - Report: 0 unresolved references, 0 duplicate keys.
  - Print routing from each of the four suite tabs, by `beforeprint`, by `CBRP.printAny`, by each frame's button and by Ctrl+P in each frame (14 paths per case): `#rp-print` holds the Report, `body.rp-printing` and the running header are set, the tab of before comes back.
  - Include boxes: each writes only `S.ui.rptOpts` of its frame; a deselected tab's section leaves the Report; a deselected combination's derivation becomes the note; "Governing combinations only" and "Select all" set the dialog's selections.
  - `node tests/smoke/phone-layout.mjs --tool cbc`: all passed.
- **Other copies:** the Development & Splice frame is the embedded copy of ACI Rebar Development Length.html; it now matches that file's RBRX (#685) apart from the suite's print path (the shell's Report).
- **Open items (for the engineer):** the Summary tab's check table shows the "Longitudinal torsion steel to develop T_u" D/C as a raw number (878431372549.02 in the default project, where A_ℓ = 0); the old print report's result lines wrote "≫1". Unchanged here (on-screen value); raise if a cap should be shown.

## 2026-11-03 — PR: claude/cbc-al-zero-dc, PR #730: https://github.com/mlococo88/All-Structural/pull/730 (CBAZ: a detailing D/C whose provided quantity is zero shown as "≫1 (A_ℓ = 0)" instead of a raw number such as 878431372549.02; display only, no result change)

- **Problem:** `detEnvelope()` computes the D/C of a "≥" detailing check as `need/Math.max(have,1e-12)`. With A_ℓ = 0 (the default project) the "Longitudinal torsion steel to develop T_u" D/C is 0.8784 in² / 1e-12 = 878431372549.02, and that raw number was shown in the Summary tab's check table and in the Report's "Summary of checks" table (878431372549.020) and as "≫1" in the Report's "Results — Detailing" lines. Open item of the CBRX entry (#726) above. Same for "Minimum longitudinal torsion reinforcement" when A_ℓ = 0 and A_ℓ,min > 0 (918419957660.62 with no stirrups).
- **Where (Beam Capacity frame, `suite-frame-capacity` srcdoc; inside the srcdoc `"` is `&quot;` and `&&` is `&amp;&amp;`):**
  - `allChecks()`, detailing push, anchor `forceOK:E.na?null:E.allOk,id:E.id,ci:E.ci`. Before: `forceOK:E.na?null:E.allOk,id:E.id,ci:E.ci});` After: `forceOK:E.na?null:E.allOk,id:E.id,ci:E.ci,` + new line `have0:!E.na&&!!E.entry&&E.entry.cmp==="\\ge"&&E.entry.need>0&&!(E.entry.have>1e-12)});` (a display flag: the governing entry's provided quantity is zero).
  - New, before `function heatColor`: `const CBAZ_SYM={dTorAlReq:"A_ℓ",dTorAl:"A_ℓ",dAvMin:"A_v"};` and `function cbcDcZero(c){ return c&&c.have0?"≫1 ("+(CBAZ_SYM[c.id]||"provided")+" = 0)":null; }` (non-breaking spaces so the cell wraps only after "≫1").
  - `buildSummaryTab()`: before `const td2=heatTD(c.na?null:c.dcr);` after `const td2=heatTD(c.na?null:c.dcr,(!c.na&&cbcDcZero(c))||undefined);` (the cell keeps its red colour from the D/C value).
  - `cbcRptModel()`, "Summary of checks": before `{t:c.na||c.dcr==null?'—':(isFinite(c.dcr)?fmt(c.dcr,3):'∞'),…}` after `{t:c.na||c.dcr==null?'—':(cbcDcZero(c)||(isFinite(c.dcr)?fmt(c.dcr,3):'∞')),…}`.
  - `cbcResultRows()` (tabServ / tabDetail rows): a 6th element `c.na?null:cbcDcZero(c)`; `cbcRxResults()`: `([lab,ref,dcr,cmb,fok,dtx])` and the D/C text `dtx||((!isFinite(dcr)||dcr>=1e6)?"≫1":fmt(dcr,2))`.
- **Governing provision:** none changed (ACI 318-19 22.7.6.1(b) and 9.6.4.3 as before). No formula, factor, unit, code reference, D/C value or PASS / FAIL changed (CLAUDE.md §4): `dcr` itself is untouched, only its text.
- **Check case (default project, A_ℓ = 0, T_u case 1.2D + 1.6L):** A_ℓ,req = 0.878 in², A_ℓ = 0 → D/C shown before 878431372549.02 (Summary tab), 878431372549.020 (Report summary), ≫1 (Report result lines); after "≫1 (A_ℓ = 0)" in all three; FAIL before and after. With A_ℓ = 1.2 in²: D/C 0.73 PASS before and after (unchanged: the flag is off).
- **How verified:** `node tests/check-syntax.mjs "Concrete Beam Capacity.html"` pass. origin/main vs branch, headless, default project: `CC` (JSON) identical, `allChecks()` identical apart from the new `have0` field (set on dTorAlReq only), the text of every Beam Capacity tab identical except the one Summary cell, the ASD frame text identical, status chip identical; the Report's model text (901 lines) differs only in the three D/C cells above. Case A_ℓ = 1.2 in²: `CC`, checks, Summary text and Report text identical. Case without stirrups: dTorAl and dTorAlReq show "≫1 (A_ℓ = 0)", PASS / FAIL as before. CRLF line endings kept.
- **Saved data:** none (the flag is computed, never saved).
- **Other copies:** none.
- **Open items:** none.

## 2026-11-05 — PR: claude/cbc-hook-excess, PR #782: https://github.com/mlococo88/All-Structural/pull/782 (CBH1: ACI standard hook ℓ_dh no longer reduced by A_s,req/A_s,prov; panel hint quotes the ACI 318-19 25.4.10.2 list; CALCULATION CHANGE, less conservative before)

- **Problem (audit C1):** in ACI mode `calcHook()` multiplied the standard hook length by the excess-reinforcement factor when "Apply excess-reinforcement reduction" was ticked. ACI 318-19 25.4.10.1 permits the A_s,req/A_s,prov reduction only for the lengths of 25.4.2.1(a), 25.4.6.1(a), 25.4.7.1(a) and 25.4.9.1(a); 25.4.3.1 (standard hooks) is not listed, and 25.4.10.2(d) does not permit the reduction for hooked, headed or mechanically anchored bars (printed pp. 487–488; R25.4.10.2 gives the reason: hook and head anchorage is a breakout mechanism). The tool's ℓ_dh was unconservative by the factor (2× at 0.5). The panel hint quoted the 318-14 list: (d) omitted "hooked", (e) read SDC D, E or F (318-19: C, D, E or F), (f) piles to pile caps was missing.
- **Copies changed (CLAUDE.md §3):** the Development & Splice frame of `Concrete Beam Capacity.html` (`#suite-frame-dev` srcdoc; decoded with `srcdoc.py`, edited, re-encoded, exact round trip checked, CRLF kept) and `ACI Rebar Development Length.html`, with the same script (exact-string edits, each found once).
- **Where / before / after:**
  - `calcHook()`, ACI branch, anchor `const ldh_calc = (inp.fy*f.psiE_h`. Before: `const ldh_calc = (inp.fy*f.psiE_h*f.psiR*f.psiO*f.psiC_h*f.excess)/(55*f.lambda*f.sqrtFc)*Math.pow(f.db,1.5);` After: `const ldh_calc = (inp.fy*f.psiE_h*f.psiR*f.psiO*f.psiC_h)/(55*f.lambda*f.sqrtFc)*Math.pow(f.db,1.5);` plus a trailing comment citing 25.4.10.1 / 25.4.10.2(d).
  - Hook tab (ACI), anchor `+ subsec("2. Hook Development Length","Eq. 25.4.3.1",`: the line before it, `  + excessBlock(inp,f)`, becomes `  + (inp.useExcess?subsec("Excess Reinforcement Factor","§25.4.10.2(d)",note(…"Not applied to the hook" …)):"")`. The Eq. 25.4.3.1 block drops `+(inp.useExcess?"\\cdot\\tfrac{A_{s,req}}{A_{s,prov}}":"")` from the equation and `${inp.useExcess?`\\times ${fmt(f.excess,3)}`:""}` from the substitution.
  - Report `rbrHook()`, ACI branch: `.concat(exS)` on the "Modification factors" steps becomes `.concat(inp.useExcess?[{type:'note',text:'Excess reinforcement factor not applied to the hook: …25.4.10.2(d)…'}]:[])`; step `ldhcalc` drops the `A_{s,req}/A_{s,prov}` term from `eq` and `× factor` from `sub`. The AASHTO branch (and its `exS`) is unchanged.
  - Panel D2 hint, anchor `<div class="hint">Reduces l_d by`: now names which ACI lengths are reduced (straight bars in tension and bars in compression; ℓ_dh never) and lists ACI 318-19 25.4.10.2 (a)–(f) as a paraphrase: (d) hooked, headed or mechanically anchored bars, (e) SDC C, D, E or F, (f) piles and concrete-filled pipe piles to pile caps in SDC C–F. The AASHTO sentence is unchanged.
  - Bar Schedule note (tab and Report) and the Report's code-reference row: "applied to development lengths but not splices" gains " or hooks (ACI 25.4.10.2(d))" in ACI mode only; "25.4.10.1 (excess reinforcement)" becomes "25.4.10.1, 25.4.10.2(d) (excess reinforcement; not for hooks)".
- **AASHTO branch checked, unchanged:** AASHTO LRFD 10th Ed. (2024) 5.10.8.2.4a computes ℓ_dh = ℓ_d + R + d_b/2 with ℓ_d of 5.10.8.2.1 and the hook force F_h entered in Eqs. 5.10.8.2.1a-1 and -2. Eq. 5.10.8.2.1a-2 carries λ_er on f_y, and λ_er (Eq. 5.10.8.2.1c-4) has no exclusion for hooks (pp. 5-189 to 5-194). So λ_er stays in the AASHTO hook, as the code says.
- **Governing provision:** ACI 318-19 25.4.10.1, 25.4.10.2(d), Eq. 25.4.3.1; AASHTO LRFD 10th Ed. 5.10.8.2.4a, Eq. 5.10.8.2.1a-2, 5.10.8.2.1c (unchanged).
- **Check case (ACI, #8, f′c 4,000 psi, f_y 60,000 psi, ψ_e 1.0, ψ_r 1.6, ψ_o 1.0, normalweight, excess option on, A_s,req 0.50 / A_s,prov 1.00 in²):** ψ_c = min(4000/15000 + 0.6, 1.0) = 0.867; ℓ_dh,calc = 60,000 × 1.0 × 1.6 × 1.0 × 0.867 / (55 × 1.0 × 63.25) × 1.0^1.5 = 83,200 / 3,478.7 = 23.92 in. Before: × 0.5 = 11.96 in. After: 23.92 in (max with 8d_b = 8.0 in and 6 in). Bar Schedule hook column with the same inputs, before → after: #4 6.0 → 8.5, #5 6.0 → 11.8, #6 7.8 → 15.5, #7 9.8 → 19.6, #8 12.0 → 23.9, #9 14.3 → 28.7, #10 17.1 → 34.2, #11 20.0 → 40.0, #14 32.9 → 65.9, #18 50.7 → 101.4 in. With the option off nothing changes.
- **How verified:** headless (Playwright Chromium, `file://`, tests/libs), origin/main vs branch, both `Concrete Beam Capacity.html` (every frame: Beam Capacity `computeAll()`, `allChecks()`, `cbcRptModel()`, ASD `compute()`, `asdRptModel()`, Dev `rbrModel()` and calc* results, the text of every tab, and the suite Report text) and `ACI Rebar Development Length.html`:
  - default project: identical in both files;
  - ACI #8 with the option on at 0.5: only the hook ℓ_dh and its text, the Bar Schedule hook column, the notes above and the hook schematic label differ; ℓ_d, ℓ_dc, ℓ_st, ℓ_sc unchanged;
  - AASHTO #8 with the option on at 0.5: identical (ℓ_dh = 8.99 in before and after).
  - `node tests/check-syntax.mjs` (all files, srcdoc frames included): pass. `node tests/smoke/phone-layout.mjs --tool cbc,aci`: pass. `node tests/smoke/project-library.mjs --tool rebar`: ALL PASS. 0 console errors.
- **Saved data:** none changed (no key or format; `useExcess`, `asReq`, `asProv` are read as before).
- **Other copies:** `ACI Rebar Development Length.html` and the Development & Splice frame of `Concrete Beam Capacity.html` (both changed here). Spread Footing already excludes hooks (SFDH/SFEX).
- **Open items:** none from this change. (Audit C4, the 12 in floor in the tension splice base, is conservative and was not changed.)
## 2026-11-05 — PR: claude/cbc-look, PR #783: https://github.com/mlococo88/All-Structural/pull/783 (CBTH-1: suite look for the Beam Capacity and ASD Beam Calcs tabs and the suite bar, as Light Pole / apps/steel-bridge; display only, no result change)

### CBTH-1. One header, compact project bar, tab stripe, small card titles, fixed-width inputs   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 1 of the concrete beam suite update, appearance):** make the suite look like the Light Pole and Steel Bridge apps (not Spread Footing; no orange). Audit item 14.
- **Where:** the `suite-frame-capacity` and `suite-frame-asd` srcdoc pages (decoded with `srcdoc.py get`, edited, re-encoded with `put`; exact round trip), first `<style>` block: a new CBTH block inserted just before the anchor `/* PHN (2026-11-02): phone / tablet`, and a CBTH phone block after the PHN media block (anchor `#outputPanel{overflow:visible;padding:0 10px 40px}` + `}`). The ASD copy is identical except `#asdInTabs .asdInTab` for `#rcbInTabs .rcbInTab`. No JS, no markup, no id or text changed.
- **Inserted (Beam Capacity copy):**
  ```css
/* CBTH (2026-11-05): suite look as Light Pole / apps/steel-bridge (display only). One header under the suite bar: title,
   byline and status chip on one line with the buttons; the title block as a compact project bar (label beside its box);
   card titles 8.5 pt upper-case; selected tabs with a 3 px blue top stripe; input boxes a fixed width with the unit on
   the same line; header buttons translucent on navy (no white primary); table heads slate #EEF2F6. */
#hdr{padding:6px 14px 7px}
#hdr .titleRow{align-items:center;gap:6px 12px}
#hdr .titleRow>div:first-child{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 12px;min-width:0}
#hdr h1{font-size:14pt;line-height:1.25}
#hdr .byline{margin-top:0}
#statusChip{font-size:9pt;padding:2px 11px;border-radius:12px;margin-right:auto}
#hdrBtns button{font-size:9.5pt;padding:4px 11px;border-color:rgba(255,255,255,.35);background:rgba(255,255,255,.08)}
#hdrBtns button:hover{background:rgba(255,255,255,.18)}
#hdrBtns button.pri{background:rgba(255,255,255,.08);color:#fff;font-weight:600}
#hdrBtns button.pri:hover{background:rgba(255,255,255,.18)}
#projGrid{display:flex;flex-wrap:wrap;align-items:center;gap:5px 12px;margin-top:6px}
#projGrid label{flex-direction:row;align-items:center;gap:6px;font-size:9.5pt}
#projGrid label span{font-weight:600;font-size:8pt;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
#projGrid input,#projGrid select{width:104px;padding:2px 6px;border-color:rgba(255,255,255,.35)}
#projGrid input[data-fkey='pg_Project'],#projGrid input[data-fkey='pg_Subject']{width:160px}
#projGrid input[data-fkey='pg_Sheet']{width:64px}
#projGrid input[type=date]{width:124px}
#projGrid select{width:180px}
#projGrid input[readonly]{width:140px}
#tabBar button.active{color:var(--navy-800);box-shadow:inset 0 3px 0 var(--blue-600)}
#@@InTabs .@@InTab[aria-selected='true']{color:var(--navy-800);box-shadow:inset 0 3px 0 var(--blue-600)}
h2.secTitle{font-size:inherit;font-weight:inherit;letter-spacing:inherit;line-height:1.4}
.fRow{flex-wrap:nowrap;gap:8px;margin:0;padding:3px 0;border-bottom:1px solid #EEF0F3}
.fRow:last-child{border-bottom:0}
.fRow label{flex:1 1 auto;min-width:0}
.fRow input,.fRow select,.fRow textarea{flex:0 1 auto;min-width:0}
.fRow input[type=number]{width:92px;text-align:right;font-variant-numeric:tabular-nums}
.fRow select{width:auto;max-width:60%}
.fRow .unit{min-width:34px}
.fRow>input:last-child,.fRow>select:last-child{margin-right:42px}
.fRow.chk{border-bottom:0}
.fRow.chk input{margin-right:0}
table.vt th,table.rt th,table.dt th,table.lyrT th,table.cbT th{background:#EEF2F6}
  ```
- **Inserted after the PHN media block (both copies):**
  ```css
/* CBTH (2026-11-05): phone / tablet: the title block keeps two columns with the label above its box */
@media screen and (max-width:899px){
  #projGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  #projGrid label{flex-direction:column;align-items:stretch;gap:1px}
  #projGrid input,#projGrid select,#projGrid input[data-fkey]{width:auto;max-width:none}
  #projGrid input[type=date],#projGrid input[readonly]{width:auto}
  #statusChip{margin-right:0}
}
  ```
- **Suite shell** (`#suite-nav`, the outer bar), so the suite bar and the tab's header read as one navy header:
  - Before: `background:var(--navy-900);... padding:0 12px;gap:2px;box-shadow:0 2px 6px rgba(0,0,0,.25);position:relative;z-index:10;}`
  - After: `background:var(--navy-800);... padding:0 12px;gap:2px;position:relative;z-index:10; border-bottom:1px solid rgba(255,255,255,.12);}`
- **Effect:** header ≈ 70 px instead of ≈ 140 px at 1920 (title, byline, status chip and buttons on one line; the nine title-block fields on one line at 1920, two at 1280); selected input and output tabs carry the 3 px blue top stripe; card titles 8.5 pt upper-case (were 12 pt bold) in the input and output panels; number boxes 92 px right-aligned with the unit beside them (the unit no longer wraps under the box at 390 px); "Print / PDF" is a header button like the others (was white). Phone (below 900 px): title block two columns, label above the box, as before.
- **Not changed:** every input, id, label text, default, handler, computed result, saved key / format (`rcbeam_v2_auto`, `rcbeam_v2_projects`, the ASD keys), the Report tab and print. The Development & Splice tab is re-themed in a later PR (CBTH-2).
- **How verified:** headless dump (scratchpad `look/dump.mjs`) of the visible text and every input value of every input and output tab of the three suite tabs, the Report tab and the standalone ACI Rebar tool, origin/main vs the branch: ALL IDENTICAL (55 views; main against itself also identical); 0 console errors. `node tests/check-syntax.mjs`: all pass. `node tests/smoke/phone-layout.mjs --tool cbc,aci`: all passed (no sideways scroll at 390 / 768). `node tests/smoke/project-library.mjs --tool rebar`: ALL PASS. Screenshots at 1920, 1280 and 390 px before / after beside Light Pole.
- **Other copies:** none (the CSS of the two frames is kept in step by this entry).
- **Open items:** at 390 px the ASD Summary table and the Beam Capacity Summary table are wider than the frame (their Worked in / Status columns scroll inside the table box) — as before, not changed.

## 2026-11-05 — PR: claude/cbc-aashto-fyt, PR #784: https://github.com/mlococo88/All-Structural/pull/784 (CBFY: AASHTO design yield of transverse reinforcement per 5.7.2.7, 100 ksi only for a 5.4.3.3 element under flexural shear without torsion, else 60 / 75 ksi; three stale "(verify)" markers removed; CALCULATION CHANGE in AASHTO mode, less conservative before)

- **Problem (audit C2):** in AASHTO mode `fytDesign()` returned min(f_yt, 100 ksi) for every shear calculation, citing "5.4.3.1 / 5.7.2.8 (verify)". AASHTO LRFD 10th Ed. (2024) 5.7.2.7 (p. 5-67) allows the specified yield strength up to 100 ksi only for elements and connections of 5.4.3.3 under flexural shear without torsion. For all other elements the design yield is f_yt where f_yt ≤ 60 ksi. Above 60 ksi it is the stress at a strain of 0.0035, but not more than 75 ksi. With f_yt = 100 ksi the tool used 100 ksi where the code allows at most 75 ksi, so V_s was 33 % high. ACI mode is unchanged: min(f_yt, 60), Table 20.2.2.4(a).
- **Where (Beam Capacity frame, `#suite-frame-capacity` srcdoc; decoded with `srcdoc.py`, exact-string edits, re-encoded, round trip checked, CRLF kept; inside the srcdoc `"` is `&quot;` and `&&` is `&amp;&amp;`):**
  - `fytDesign()`, anchor `function fytDesign(){`.
    - Before: `function fytDesign(){ return S.code==='ACI' ? Math.min(S.mat.fyt,60) : Math.min(S.mat.fyt,100); }`. The comment above it cited `5.4.3.1 / 5.7.2.8 (verify)`.
    - After: `function fytLimAASHTO(){ return S.mat.fyt100 ? 100 : (S.mat.fyt<=60 ? 60 : Math.min(29000*0.0035,75)); }` and `function fytDesign(){ return S.code==='ACI' ? Math.min(S.mat.fyt,60) : Math.min(S.mat.fyt,fytLimAASHTO()); }`. The comment now paraphrases 5.7.2.7. E_s × 0.0035 = 101.5 ksi, so above 60 ksi the limit is 75 ksi for the elastic-plastic bar the tool assumes.
  - `defaultState()`: `mat:{…,gamma3:0.67}` becomes `mat:{…,gamma3:0.67,fyt100:false}`.
  - Materials input (AASHTO only), after the f_yt row: a checkbox `fyt100`, "Element of 5.4.3.3, flexural shear without torsion: f_yt up to 100 ksi (5.7.2.7; otherwise 60 ksi, or 75 ksi above 60)". AASHTO mode does not evaluate torsion (the torsion module is ACI only), so the user states both conditions with this one box.
  - `validate()`: the warning `if(S.mat.fyt>100 && S.code==='AASHTO') … "AASHTO 5.7.2.8" … (AASHTO 5.4.3.1 / 5.7.2.8)` becomes `if(S.code==='AASHTO' && S.mat.fyt>fytDesign()) W.push({code:"AASHTO 5.7.2.7", …})`. It names the value used, and says when the box is not ticked.
  - Shear tab, AASHTO V_s block (`workShear`): a first line works f_y = min(f_yt, limit) (5.7.2.7). Report `cbcRptShear` AASHTO: a new step `fytd` (same working, ref AASHTO LRFD 10th Ed. 5.7.2.7) before `Vs`.
  - Input Echo and Report "Section and materials" tables (AASHTO only): a row "f_yt up to 100 ksi (5.4.3.3, no torsion; 5.7.2.7)" with yes / no.
  - C3, text only: `phiFlex()` comment "AASHTO LRFD 10th Ed. 5.6.2.1 (verify)" becomes "… 5.6.2.1". Development & Splice frame: the comment "AASHTO LRFD 5.10.8.4.5a (edition: verify)" becomes "AASHTO LRFD 10th Ed. 5.10.8.4.5a", and the Report reference row "5.10.2.1 (hook geometry; …; edition: verify)." loses "; edition: verify". All three were confirmed in the audit against the 10th Ed. text: 5.6.2.1 ε_tl 0.005 / 0.008; 5.10.2.1 Standard Hooks p. 5-176; 5.10.8.4.5a as implemented.
- **Effects of f_yt,design:** V_s (Eq. 5.7.3.3-4), A_v,min (Eq. 5.7.2.5-1, which has f_y in the denominator, so it rises), the A_v ≥ A_v,min test that chooses Eq. 5.7.3.4.2-1 or -2 for β, and the shear-torsion sharing line, as before through `fytDesign()`.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) 5.7.2.7 (p. 5-67) and 5.4.3.3 (p. 5-24). Before, the tool cited 5.4.3.1 / 5.7.2.8, which do not set this limit.
- **Check case (AASHTO; default section 12 × 18 in, 3 #5 / 3 #5, #4 two-leg stirrups at 6 in, f′c 4 ksi, f_y 60 ksi, f_yt 100 ksi; one combination M_u 120 k-ft, V_u 60 kip, T_u 5 k-ft (torsion present, box not ticked)):**
  - d_v = 14.24 in, θ = 49.9°, β = 0.876, V_c = 9.46 kip (unchanged).
  - Before: f_y = min(100, 100) = 100 ksi; V_s = 0.40 × 100 × 14.24 × cot 49.9° / 6 = 79.93 kip; V_n = 89.39; φV_n = 0.90 × 89.39 = 80.45 kip; D/C 60/80.45 = 0.746; A_v,min = 0.0316 × 1.0 × √4 × 12 × 1 / 100 = 0.0076 in²/in (D/C 0.114).
  - After: f_y = min(100, 75) = 75 ksi; V_s = 0.40 × 75 × 14.24 × 0.842 / 6 = 59.95 kip; V_n = 69.41; φV_n = 62.47 kip; D/C 0.961 (still PASS); A_v,min = 0.0101 in²/in (D/C 0.152).
  - With the box ticked (T_u 0): 100 ksi, results as before.
  - f_yt 70 ksi: min(70, 75) = 70, no change. f_yt 60: no change.
- **How verified:** headless (Playwright Chromium, `file://`, tests/libs), origin/main (after #783) vs branch.
  - What was read:
    - Beam Capacity frame: `computeAll()`, `allChecks()`, `cbcRptModel()`, every tab's text;
    - ASD frame: `compute()`, `asdRptModel()`, tab text;
    - Dev frame: `rbrModel()` and calc results, tab text;
    - suite Report text;
    - also `ACI Rebar Development Length.html`.
  - Default project (ACI): only the Dev Report reference row loses "; edition: verify" (both files); every computed value identical.
  - AASHTO f_yt 100 with torsion: the values above; nothing else moved.
  - AASHTO f_yt 100 ticked, f_yt 70, f_yt 60, and ACI f_yt 100: `computeAll()` and `allChecks()` identical; only the new f_y working line, step and echo row added.
  - Checkbox toggled in the page: φV_n 62.47 → 80.45 kip.
  - Tests:
    - `node tests/check-syntax.mjs` (all): pass.
    - `node tests/smoke/phone-layout.mjs --tool cbc,aci`: pass.
    - `node tests/smoke/project-library.mjs --tool rebar`: ALL PASS.
    - 0 console errors.
  - Screenshot of the Materials card looked at.
- **Saved data:** keys unchanged (`rcbeam_v2_auto`, `rcbeam_v2_projects`). The state gains the optional field `mat.fyt100` (default false, filled by `mergeState`). No migration that keeps the old 100 ksi was added on purpose. A saved AASHTO project with f_yt > 75 ksi now opens at 75 ksi and shows the 5.7.2.7 warning. The old value was the unconservative result this change corrects, and the user can tick the box where the element qualifies. Older copies of the tool ignore the field.
- **Other copies:** `fytDesign()` exists only in the Beam Capacity frame (the ASD frame has no transverse steel). The C3 edits in the Development & Splice frame are mirrored in `ACI Rebar Development Length.html` (CLAUDE.md §3).
- **Open items:** none.

## 2026-11-05 — PR: claude/cbc-asreq-note, PR #786: https://github.com/mlococo88/All-Structural/pull/786 (CBAR: A_s,req note in the Development & Splice frame; C5: the Report's Summary of checks prints "≫1" like the Summary tab instead of "∞"; display only, no result change)

- **Development & Splice frame (`#suite-frame-dev` srcdoc):** the same A_s,req hint as `ACI Rebar Development Length.html`. See the CBAR entry in `fixlog/ACI Rebar Development Length.md` (anchor `Also drives Class A splice eligibility.</div>`; ACI 318-19 9.6.1.1, R9.6.1.1 p. 135, R25.4.10.2 p. 488).
- **C5, Beam Capacity frame (`#suite-frame-capacity` srcdoc), `cbcRptModel()`, "Summary of checks":**
  - Before: `(cbcDcZero(c)||(isFinite(c.dcr)?fmt(c.dcr,3):'∞'))`.
  - After: `(cbcDcZero(c)||(isFinite(c.dcr)?fmt(c.dcr,3):'≫1'))`.
  - The Summary tab's `heatTD()` already shows an unbounded D/C (zero capacity) as "≫1", so the two now read the same.
  - Check case: default project, "Torsional capacity", A_ℓ = 0 gives T_n = 0. Report before: "∞ §5.1 … FAIL". After: "≫1 §5.1 … FAIL". Summary tab "≫1" before and after.
- **Governing provision:** none changed. ACI 318-19 22.7.6.1 as before. No D/C value or PASS / FAIL changed (`dcr` is untouched, only its text).
- **How verified:**
  - Headless (Playwright Chromium, `file://`, tests/libs), origin/main vs branch. Compared: every frame's results (`computeAll()`, `allChecks()`, `cbcRptModel()`, `compute()`, `asdRptModel()`, `rbrModel()`, calc results), every tab's text, and the suite Report text.
  - Default project: only the one Report D/C cell differs ("∞" → "≫1").
  - ACI excess case and AASHTO f_yt 100 case: the same one cell, or identical.
  - Tests: `node tests/check-syntax.mjs` pass; `node tests/smoke/phone-layout.mjs --tool cbc,aci` pass. CRLF kept.
- **Saved data:** none.
- **Other copies:** the A_s,req hint is also in `ACI Rebar Development Length.html` (same PR). The C5 text exists only here.
- **Open items:** none.
## 2026-11-05 — PR: claude/cbc-dev-look, PR #785: https://github.com/mlococo88/All-Structural/pull/785 (CBTH-2: Development & Splice re-themed to the suite look (Light Pole / apps/steel-bridge / the Beam Capacity tab): navy header, slate tabs with a blue stripe, card heads, one-row inputs; display only, no result change)

### CBTH-2. Beige / maroon serif theme replaced by the suite theme   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 1 of the concrete beam suite update, appearance):** make the concrete beam suite look like the Light Pole and Steel Bridge apps, no orange. Audit item 14 (this tab was still the legacy beige `--panel #f7f6f2`, maroon `--accent #8a1f1f`, Times everywhere, upper-case letter-spaced tabs).
- **Where:** the `suite-frame-dev` srcdoc page (Development & Splice tab; decoded with `srcdoc.py get`, re-encoded with `put`, exact round trip). A CBTH-2 block appended at the end of the first `<style>` block (just before its `</style>`). The same block, byte for byte, is in `ACI Rebar Development Length.html`. Plus two highlight colours in JS strings (display only):
  - `renderBatch` bar-schedule row of the current bar, anchor `return `<tr style="${cur?'background:#f0e6e6;font-weight:bold;':''}">``: `#f0e6e6` → `#EEF4FB`;
  - the active bar-schedule row, anchor `if(active){active.style.background="#f0e6e6";}`: `#f0e6e6` → `#EEF4FB` (the suite's governing-row wash, as Light Pole `--accent-wash`).
- **Inserted CSS:**
  ```css
/* CBTH-2 (2026-11-05): suite look as Light Pole / apps/steel-bridge and the suite's Beam Capacity tab (display only; the same
   block in ACI Rebar Development Length.html and the Development & Splice tab of Concrete Beam Capacity.html). Navy / slate / blue
   tokens instead of beige and maroon; system sans for controls, tabs, card heads and labels, Times kept for the calculation text;
   a navy header; tabs with a white selected tab and a 3 px blue top stripe; panels as cards with 8.5 pt upper-case heads;
   each input on one row (label left, box right, the unit in the label); buttons as the suite's. */
:root{
  --navy-900:#16304F; --navy-800:#1E3A5F; --blue-600:#2563EB;
  --slate-50:#F8FAFC; --slate-100:#F1F3F5; --slate-200:#E4E7EB; --slate-300:#CBD5E1; --slate-400:#94A3B8; --slate-900:#0F172A;
  --font-ui:-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  --font-doc:"Times New Roman",Times,serif;
  --ink:var(--slate-900); --sub:#475569; --line:var(--slate-200); --line2:#EEF0F3;
  --paper:#ffffff; --panel:var(--slate-100); --accent:var(--navy-800); --accent2:var(--blue-600);
  --pass:#047857; --passbg:#ECFDF5; --fail:#B91C1C; --failbg:#FEF2F2; --warn:#B45309; --warnbg:#FFFBEB;
}
body{background:var(--slate-100);}
input,select,textarea,button{font-family:var(--font-ui);}
/* header */
.titlebar{display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 12px; margin:-16px -16px 12px; padding:7px 16px 8px;
  background:var(--navy-800); color:#fff; border-bottom:3px solid var(--navy-900); font-family:var(--font-ui);}
/* the navy band runs the full window width also where the page is narrower than the window (standalone, max-width 1500 px) */
.titlebar{box-shadow:0 0 0 100vmax var(--navy-800); clip-path:inset(0 -100vmax);}
@media print{.titlebar{box-shadow:none; clip-path:none;}}
.titlebar .apptitle{font-size:14pt; font-weight:600; letter-spacing:.4px; color:#fff;}
.titlebar .byline{font-size:9pt; color:#C7D4E4; margin:0;}
.titlebar .alltools{order:-1; flex:0 0 100%; margin:0; font-size:11px; color:#C7D4E4;}
.titlebar .alltools:hover{color:#fff;}
.titlebar button:first-of-type{margin-left:auto!important;}
.titlebar .btn,.titlebar .btn.small{align-self:center; font-size:9.5pt; padding:4px 11px; border:1px solid rgba(255,255,255,.35);
  background:rgba(255,255,255,.08); color:#fff; font-weight:400;}
.titlebar .btn:hover{background:rgba(255,255,255,.18); color:#fff;}
/* panels and cards */
.card{border-color:var(--line); border-radius:6px;}
.inputpanel{background:var(--slate-50); font-family:var(--font-ui); font-size:9.5pt;}
.panel{margin:10px; border:1px solid var(--line); border-radius:6px; background:#fff; overflow:hidden;}
.panel:last-child{border-bottom:1px solid var(--line);}
.panel-head{padding:6px 10px; background:var(--slate-100); border-bottom:1px solid var(--line); font-family:var(--font-ui);
  font-size:8.5pt; font-weight:600; letter-spacing:.05em; color:#334155;}
.panel.collapsed .panel-head{border-bottom:0;}
.panel-head:hover{background:#E8ECF1;}
.panel-head .tw{font-size:9px; color:#64748B;}
.panel-head .pnum{color:var(--navy-800); font-weight:700;}
.panel-body{padding:8px 10px;}
/* input tabs and output tabs */
#rebarInTabs,.tabs{gap:3px; padding:7px 12px 0; background:var(--slate-100); border-bottom:1px solid var(--line);}
#rebarInTabs .rebarInTab,.tab{font-family:var(--font-ui); font-size:9pt; font-weight:400; text-transform:none; letter-spacing:0;
  padding:5px 11px; color:#334155; background:var(--slate-200); border:1px solid var(--line); border-bottom:none;
  border-radius:5px 5px 0 0; margin-bottom:-1px;}
#rebarInTabs .rebarInTab:hover,.tab:hover{background:#DDE2E8; color:var(--ink);}
#rebarInTabs .rebarInTab[aria-selected='true'],.tab.active{background:#fff; color:var(--navy-800); font-weight:600;
  border-color:var(--line); border-bottom:1px solid #fff; box-shadow:inset 0 3px 0 var(--blue-600);}
#rebarInTabs .rebarInTab[aria-selected='true']{background:var(--slate-50); border-bottom-color:var(--slate-50);}
#rebarInTabs .rebarInTab:focus-visible,.tab:focus-visible{outline:2px solid var(--blue-600); outline-offset:-2px;}
/* input rows: label left, box right */
.titleblock,.row2,.row3{display:block;}
.field{display:grid; grid-template-columns:minmax(38%,1fr) minmax(0,auto); align-items:center; gap:2px 10px; margin:0; padding:4px 0;
  border-bottom:1px solid var(--line2);}
.field>label{grid-column:1;}
.field label{margin:0; font-size:9.5pt; font-weight:400; text-transform:none; letter-spacing:0; color:var(--ink);}
.field .unit{color:#64748B;}
.field>input,.field>select,.field>.chk{grid-column:2; justify-self:end; margin:0;}
.field>.hint,.field>textarea{grid-column:1/-1;}
.field input,.field select,.field textarea{width:auto; padding:3px 6px; border:1px solid var(--slate-300); border-radius:4px;
  font-size:9.5pt; background:#fff; color:var(--ink);}
.field input[type=number]{width:92px; text-align:right; font-variant-numeric:tabular-nums;}
.field input[type=text],.field input[type=date]{width:150px;}
.field input[type=number][placeholder]{width:230px; text-align:left;}
.field select{max-width:100%; min-width:0;}
.field textarea{width:100%;}
.field input:focus,.field select:focus,.field textarea:focus{outline:none; border-color:var(--blue-600);
  box-shadow:0 0 0 2px rgba(37,99,235,.25);}
.chk label{font-size:9.5pt;}
.hint{font-size:8.5pt; color:#64748B; line-height:1.45;}
.inwarn{border-color:var(--fail)!important; background:#FEF2F2!important;}
.btnrow{margin:6px 0;}
/* buttons */
.btn{font-family:var(--font-ui); font-size:9pt; font-weight:400; text-transform:none; letter-spacing:0; padding:4px 10px;
  border:1px solid var(--slate-300); border-radius:4px; background:#fff; color:var(--ink);}
.btn:hover{background:var(--slate-100); color:var(--ink);}
.btn.small{font-size:9pt; padding:3px 9px;}
.btn.primary{background:var(--navy-800); border-color:var(--navy-800); color:#fff; font-weight:600;}
.btn.primary:hover{background:var(--navy-900); color:#fff;}
/* summary dashboard */
.dash{background:var(--slate-50); border-bottom:1px solid var(--line); padding:10px 14px;}
.dash h3{font-family:var(--font-ui); font-size:8.5pt; font-weight:600; letter-spacing:.05em; color:#334155;}
.check{font-family:var(--font-ui); font-size:9pt; border-radius:4px;}
.check.pass{border-color:#A7F3D0;}
.check.fail{border-color:#FCA5A5;}
.check.info{border-color:var(--line);}
.check .st{font-size:8pt; letter-spacing:.06em;}
/* output text */
.result-hero{border-bottom:2px solid var(--line);}
.result-hero .rt{font-family:var(--font-ui); font-size:11pt; font-weight:600; letter-spacing:.05em; color:#334155;}
.result-hero .rs{font-family:var(--font-ui); font-size:8.5pt; color:#64748B;}
.result-hero .rv{color:var(--navy-800);}
.result-hero .rvl{font-family:var(--font-ui); font-size:8pt; color:#64748B;}
.narr{background:var(--slate-50); border-color:var(--line); border-radius:4px; color:#334155;}
.note{border-color:var(--line); border-left-color:var(--blue-600); border-radius:4px; background:#F8FAFC;}
.note > summary{font-family:var(--font-ui); font-size:8.5pt; font-weight:600; letter-spacing:.05em;}
.note > summary:hover{background:#EFF6FF;}
.subsec > .sh{font-family:var(--font-ui); font-size:8.5pt; font-weight:600; letter-spacing:.05em; color:#334155;
  border-bottom-color:var(--line);}
.subsec > .sh .ref{font-size:8pt; color:#64748B;}
table.vars th,table.vars td{border-color:var(--line);}
table.vars th{background:#EEF2F6; font-family:var(--font-ui); font-size:8pt; letter-spacing:.04em; color:#475569;}
.eq{background:var(--slate-50); border-color:var(--line); border-radius:4px;}
.eq .eqt{font-family:var(--font-ui); font-size:8.5pt; font-weight:600; letter-spacing:.05em; color:#334155;}
.eq .eqt .ref{color:var(--blue-600);}
.chartctl{font-family:var(--font-ui);}
.schematic{border-color:var(--line);}
.wkLink{font-family:var(--font-ui); font-size:8.5pt; color:#64748B;}
.warnbox{border-radius:0 4px 4px 0; color:#78350F;}
  ```
- **What it does:** the old tokens (`--ink`, `--sub`, `--line`, `--line2`, `--panel`, `--accent`, `--accent2`, `--pass` …) are redefined to the navy / slate / blue palette, so the inline `var(--accent)` etc. in the generated HTML follow (the governing value, symbols in the commentary). The title bar is a navy header ("← All tools" above the title in the standalone, title + byline, Undo / Redo right). Input and output tabs: slate, selected white with the 3 px blue top stripe, sentence case (the label text is unchanged; the upper case was CSS). Panels A–H are cards with 8.5 pt upper-case heads, letter in navy. Each input is one row: label left (with its unit, as before), box right (number 92 px, right-aligned), hint under the row; the title-block, f_y / bar-size, A_tr / s / n and A_s rows are no longer two or three to a line. Buttons as the suite's (white with a slate border; Print / PDF Report navy; header buttons translucent on navy). Summary dashboard, equation boxes, variable tables, notes and section heads in the slate palette with sans-serif heads; the calculation text stays Times.
- **Not changed:** every input, id, label text, default, handler, computed result, saved key / format (`rebar_aci_autosave_v1`, `rebar_aci_projects_v1`, `rcsuite.rebar_autosave_v1`, `rebar_aci_inputTab_v1`), the Report (shared/report.js) and print, the drawings and charts (bar colours, schematic).
- **How verified:** headless dump (scratchpad `look/dump.mjs`) of the visible text (CSS upper case ignored) and every input value of every input and output tab of the standalone tool (incl. its Report tab), the suite's three tabs and the suite Report, origin/main vs the branch: ALL IDENTICAL (55 views), 0 console errors. `node tests/check-syntax.mjs`: all pass. `node tests/smoke/phone-layout.mjs --tool cbc,aci`: all passed (no sideways scroll at 390 / 768). `node tests/smoke/project-library.mjs --tool rebar`: ALL PASS. Screenshots at 1920 and 390 px before / after (every input tab at 1600) beside Light Pole.
- **Other copies:** `ACI Rebar Development Length.html` (same block and the same two colour edits, in this PR; CLAUDE.md §3).
- **Open items:** the `.check` value text in the summary dashboard stays upper case (`47.4 IN`), as before.

## 2026-11-05 — PR: claude/cbc-shell-look, PR #787: https://github.com/mlococo88/All-Structural/pull/787 (CBTH-3: suite shell aligned: Report background and buttons, one tab colour, slimmer phone bar; display only, no result change)

### CBTH-3. Suite shell (outer page) aligned with the suite look   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 1 of the concrete beam suite update, appearance):** align the outer suite bar / frame switcher with the Light Pole / Steel Bridge look, as CBTH-1 and CBTH-2 did for the three tabs. CBTH-1 already made the suite bar navy-800 without its shadow.
- **Where:** the shell's `<style>` block (outside the srcdoc pages), `Concrete Beam Capacity.html`. CSS only.
- **Before / after:**
  - `#suite-tab-asd.active .dot{background:#34d399;…}`, `#suite-tab-dev.active .dot{background:#fbbf24;…}`, `#suite-tab-report.active .dot{background:#f472b6;…}` → `background:#60a5fa` for all three, as `#suite-tab-capacity` (the amber and pink dots read as orange / off-palette next to the navy; one blue accent for the selected tab, as its underline).
  - `#suite-report{…background:#efede8;…}` → `background:#F1F3F5` (slate-100; the beige was the old theme).
  - `#suite-report .rp-bar button{font-size:9pt;padding:3px 10px;}` → the same plus `font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif; border:1px solid #CBD5E1; border-radius:4px; background:#fff; color:#0F172A; cursor:pointer;` and `#suite-report .rp-bar button:hover{background:#F1F3F5;}` (the suite's ordinary button, as the Development & Splice tab after CBTH-2).
  - New, after the PHN phone rule: `@media screen and (max-width:899px){.suite-tab{padding:8px 9px;font-size:12px;gap:6px;} #suite-brand{padding-right:6px;margin-right:0;gap:7px;} #suite-xfer{padding:2px 0 6px;}}`: at 390 px the suite bar takes three rows instead of four (brand + Beam Capacity, the other three tabs, All tools + share buttons).
- **Not changed:** the tab labels, ids, handlers, hand-off buttons, Report content and print (print hides the bar as before), saved data.
- **How verified:** headless dump (visible text and input values of every tab of the three suite tabs, the Report tab and the standalone ACI Rebar tool), origin/main vs branch: ALL IDENTICAL (55 views), 0 console errors. `node tests/check-syntax.mjs`: all pass. `node tests/smoke/phone-layout.mjs --tool cbc`: all passed (390 / 768). Screenshots of the Report tab at 1920 and 390 px before / after.
- **Other copies:** none.
- **Open items:** none.

## 2026-11-05 — PR: claude/cbc-dash, PR #788: https://github.com/mlococo88/All-Structural/pull/788 (CBDC: check summary panel in the Beam Capacity tab, as Spread Footing / Light Pole; display only, no result change)

### CBDC. Check summary panel: one line per check; a left column on screens 1500 px and wider   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 2 of the concrete beam suite update):** the left-column check summary panel of Spread Footing (SFDC #737, SFDF #740) and Light Pole (LPDC #747), in the Beam Capacity frame (`<iframe id="suite-frame-capacity" srcdoc=…>`). The Summary tab, the Report and printing are kept as they are.
- **Where (inside the Beam Capacity srcdoc page):**
  - Markup: in `<div id="main">`, before `<div id="inputPanel"></div>`, added `<aside id="cbcDashCol" aria-label="Check summary"></aside>`. In `<div id="outputWrap">`, before `<div id="tabBar"></div>`, added:
    ```html
    <div id="cbcDashBox"><!-- CBDC: check summary (moved into #cbcDashCol on screens 1500 px and wider) -->
      <div id="cbcDashHead"><button type="button" id="cbcDashTgl" aria-controls="cbcDash"></button><h2 id="cbcDashTtl">Check summary</h2><span id="cbcDashCnt"></span></div>
      <div id="cbcDash"></div>
    </div>
    ```
  - `refresh()`: before `buildTabs();` / `autosave();`, after `buildTabs();` / `cbcDashRender();   /* CBDC: … */` / `autosave();`.
  - CSS: at the end of the page's `<style>` (anchor `/* CBDC (2026-11-05): check summary panel`), all under `@media screen` / `@media print{#cbcDashCol,#cbcDashBox{display:none!important}}`.
  - JS: new block just before `function refresh(){` (anchor `const CBDC={key:'cbc_dashCollapsed_v1'`): `CBDC_COND`, `cbcDashDC`, `cbcDashItems`, `cbcDashGo`, `cbcDashRender`, `cbcDashPlace`, `cbcDashColl` and a start-up IIFE. The full code is below.
- **What the lines are (no new calculation):** one line per row of the Summary tab's "Design Check Summary" table, from `allChecks()` in the same order.
  - Status: as the Summary's Status column (N/A; `forceOK` for the detailing checks; else FAIL when the D/C is not finite or > 1.0001).
  - Short value: the D/C as the Summary prints it (`fmt` 2 decimals, "≫1", and the CBAZ "≫1 (A_ℓ = 0)").
  - Where a check FAILS on a condition (the detailing checks `dCover`, `dSpace`, `dLayer`, `dAsMin`, `dEpsMin`, `dStirS`, `dAvMin`, `dTorS`, `dTorAl`, `dTorAlReq`, `dTorAts`, `dTorAlDist`, `dCrack`, and the torsion cross-sectional limit), the short value is the condition (e.g. "s > s_max (torsion)", "A_s < A_s,min", "ε_t < ε_ty + 0.003", "c_c < c_c,req", "section too small"), and the D/C moves to the expanded text, with "(the ratio is within its limit; the status comes from the condition)" when it is ≤ 1. Capacity checks (flexure, shear, torsion, combined V+T, AASHTO minimum reinforcement) keep the D/C.
  - Expanded text: provided vs limit / required from the governing entry of `detEnvelope()` (detailing), or the D/C and governing combination; the N/A reason (`naWhy`, as the Summary's "Checks reported as N/A" box); the reference and "→ Tab · Card".
  - ▸ expands a line; FAIL lines start expanded; the state is kept by name for the session only. A click on the line opens the card where the check is worked (`cbcGoto(tab, cbcCheckCard(c).card)`, the D11 "Worked in" target); on a phone the card is also scrolled into view.
  - Header count: "n NG" (FAIL lines) or "no NG". With input blockers: "Input invalid: output withheld …" and the count "input invalid".
- **Layout:** ≥ 1500 px (frame width): `cbcDashPlace()` (on load and on a `matchMedia('screen and (min-width:1500px)')` change) moves `#cbcDashBox` into `#cbcDashCol` (292 px with padding; the panel height; scrolls on its own; sticky header); the input panel is 33 % of the width left after the column. « collapses the column to a 42 px strip (title written vertically, count). < 1500 px: the box sits above the output tabs as a grid of one-line chips (`minmax(min(250px,100%),1fr)`, at most 42vh tall, scrolls inside), with "▾ Hide checks" / "▸ Show checks". On a phone it is above the output tabs, after the inputs, as before for the output.
- **Saved data:** new per-browser UI key `cbc_dashCollapsed_v1` ('1' = collapsed, '0' or absent = open). Not in `S`, the autosave (`rcbeam_v2_auto`), the saved projects or the JSON export. No existing key or format changed.
- **Report and printing:** unchanged (the panel is outside `#tabPages`/`#pageBody`, which the Report reads; hidden in print).
- **Check case:** default project (ACI 318-19): Summary "3 checks not satisfied"; panel "3 NG": "Torsional capacity D/C ≫1 FAIL", "Maximum closed-stirrup spacing for torsion  s > s_max (torsion)  FAIL" (expanded: "6.00 in provided, limit ≤ 5.25 in; governing combination: 1.2D + 1.6L", "D/C 1.14"), "Longitudinal torsion steel to develop T_u  A_ℓ < A_ℓ,req  FAIL" (expanded: "0.00 in² provided, required ≥ 0.88 in²", "D/C ≫1 (A_ℓ = 0)"); "Clear cover D/C 1.00 PASS". A click on the stirrup-spacing line opens Detailing · card 7. AASHTO, default section, one combination M_u 60, V_u 20: "1 NG", "Clear cover  c_c < c_c,req  FAIL" (2.00 in provided, required ≥ 2.50 in; D/C 1.25).
- **How verified:** headless Chromium, origin/main vs branch (the panel hidden while reading the tab text): `computeAll()`, `allChecks()`, `cbcRptModel()`, the text of every tab of the three frames, the standalone ACI Rebar tool and the suite's Report tab identical in 5 cases (default, AASHTO f_yt 100 / 60, ACI with torsion, excess reinforcement); 0 console errors. `node tests/check-syntax.mjs`; `node tests/smoke/phone-layout.mjs --tool cbc,aci` (390, 768); `node tests/smoke/project-library.mjs` ALL PASS. Screenshots before / after at 1920 and 390 px, 1366 px and collapsed, looked at; no sideways scroll.
- **Other copies:** none (the Spread Footing / Light Pole code is the model, not shared).
- **Open items:**
  - At 1500 px and wider the input and output panels are narrower than before by the column (292 px; 42 px collapsed); the input tabs wrap to two rows at 1920 px.
  - Seen, not changed: a failing detailing card's "Comparison" line prints "provided ≤ required  6.000 ≤ 5.250 in" (the relation as required, not as found) for the default project's torsion stirrup spacing; the card's own result line ("s ≤ s_max: 6.00 in > 5.25 in", FAIL) is right.

#### Code added (re-apply by hand)
CSS, at the end of the `<style>` block:
```css
/* CBDC (2026-11-05): check summary panel, as Spread Footing / Light Pole (SFDC #737, SFDF #740, LPDC #747). One line per check,
   collapsible; on screens >= 1500 px a 280 px left column that scrolls on its own; below that a compact grid above the output
   tabs. Screen only; the Summary tab, the Report and printing are unchanged. */
#cbcDashCol{display:none}
@media print{#cbcDashCol,#cbcDashBox{display:none!important}}
@media screen{
  #cbcDashBox{flex:0 0 auto;font-family:var(--font-ui);padding:5px 14px 0;background:var(--slate-50);border-bottom:1px solid var(--color-border);
    max-height:42vh;overflow-y:auto}
  #cbcDashHead{display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap}
  #cbcDashTtl{margin:2px 0;font-size:9pt;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--navy-800)}
  #cbcDashTgl{margin:0;padding:1px 7px;font:8.5pt var(--font-ui);border:1px solid #CBD5E1;background:var(--slate-100);border-radius:4px;cursor:pointer;color:#334155}
  #cbcDashCnt{display:inline-flex;gap:4px;flex-wrap:wrap}
  #cbcDashCnt span{font-size:8pt;font-weight:700;padding:1px 5px;border:1px solid;border-radius:3px;white-space:nowrap}
  #cbcDashCnt .cbdCf{color:#991B1B;background:#FEF2F2;border-color:var(--fail)}
  #cbcDashCnt .cbdCp{color:#065F46;background:#ECFDF5;border-color:var(--pass)}
  #cbcDashCnt .cbdCn{color:#475569;background:var(--slate-100);border-color:#CBD5E1}
  body.cbcDashColl #cbcDash{display:none}
  #cbcDash{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:3px 6px;margin:4px 0 7px;align-items:start}
  .cbdCh{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;column-gap:5px;padding:2px 5px 2px 2px;min-width:0;
    border:1px solid var(--color-border);border-left:4px solid var(--slate-400);border-radius:3px;background:#fff;font-size:8.5pt;line-height:1.35;cursor:pointer}
  .cbdCh:hover{background:var(--slate-50)} .cbdCh:focus-visible{outline:2px solid var(--blue-600);outline-offset:-1px}
  .cbdCh.pass{border-left-color:var(--pass)} .cbdCh.fail{border-left-color:var(--fail);background:#FEF2F2}
  .cbdCh .cbdX{grid-row:1;grid-column:1;margin:0;padding:0 3px;border:none;background:transparent;font-size:9px;color:#334155;line-height:1.2;cursor:pointer}
  .cbdCh .cbdN{grid-row:1;grid-column:2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cbdCh .cbdR{grid-row:1;grid-column:3;white-space:nowrap;color:#334155;font-variant-numeric:tabular-nums}
  .cbdCh .cbdS{grid-row:1;grid-column:4;font-size:7.5pt;font-weight:700;white-space:nowrap}
  .cbdCh.pass .cbdS{color:var(--pass)} .cbdCh.fail .cbdS{color:var(--fail)} .cbdCh.na .cbdS{color:#64748b}
  .cbdCh .cbdV,.cbdCh .cbdDC,.cbdCh .cbdRef{grid-column:1/-1;display:none;padding-left:16px;overflow-wrap:anywhere}
  .cbdCh .cbdDC,.cbdCh .cbdRef{color:#475569;font-size:8pt} .cbdCh .cbdRef{font-style:italic}
  .cbdCh.cbdOpen .cbdV,.cbdCh.cbdOpen .cbdDC,.cbdCh.cbdOpen .cbdRef{display:block}
  .cbdCh.cbdOpen .cbdN{white-space:normal}
  .cbdMsg{grid-column:1/-1;font-size:8.5pt;padding:5px 8px;border:1px solid var(--color-border);border-left:4px solid var(--fail);background:#FEF2F2;color:#7F1D1D;border-radius:3px}
}
@media screen and (min-width:1500px){
  body.cbcDashWide #cbcDashCol{display:block;flex:0 0 292px;width:292px;overflow-y:auto;overflow-x:hidden;position:relative;
    padding:0 6px 24px;border-right:1px solid var(--color-border);background:var(--slate-50);overscroll-behavior:contain;font-family:var(--font-ui)}
  body.cbcDashWide #cbcDashBox{padding:0;border-bottom:0;max-height:none;overflow:visible;background:transparent}
  body.cbcDashWide #inputPanel{flex-basis:calc((100% - 292px)*.33);max-width:calc((100% - 292px)*.33)}
  body.cbcDashWide #cbcDash{grid-template-columns:minmax(0,1fr)}
  body.cbcDashWide #cbcDashHead{position:sticky;top:0;z-index:3;background:var(--slate-50);padding:5px 0 4px}
  body.cbcDashWide.cbcDashColl #cbcDashCol{flex-basis:42px;width:42px;padding:0}
  body.cbcDashWide.cbcDashColl #inputPanel{flex-basis:calc((100% - 42px)*.33);max-width:calc((100% - 42px)*.33)}
  body.cbcDashWide.cbcDashColl #cbcDashHead{flex-direction:column;align-items:center}
  body.cbcDashWide.cbcDashColl #cbcDashTtl{writing-mode:vertical-rl;transform:rotate(180deg);margin:4px 0;white-space:nowrap}
  body.cbcDashWide.cbcDashColl #cbcDashCnt{flex-direction:column;align-items:center}
  body.cbcDashWide.cbcDashColl #cbcDashCnt span{font-size:7.5pt;padding:1px 2px;white-space:normal;text-align:center;width:36px}
  body.cbcDashWide #cbcDashCol::-webkit-scrollbar{width:7px}
  body.cbcDashWide #cbcDashCol::-webkit-scrollbar-thumb{background:#c2ccd6;border-radius:4px}
}
```
JS, before `function refresh(){`:
```js
/* CBDC (2026-11-05, engineer): check summary panel, as Spread Footing / Light Pole (SFDC #737, SFDF #740, LPDC #747). One line
   per check of the Summary tab (allChecks(), the same rows, D/C, status and count): expand button, name, a short value, status.
   The short value is the Summary's D/C; for a check whose status is a condition (detailing limits, the torsion cross-section
   limit) that is not satisfied, the condition instead, and the D/C moves to the expanded text. NG lines start expanded. A line
   click opens the card where the check is worked (cbcGoto, the D11 links). No new calculation.
   On screens >= 1500 px the box is moved into the left column #cbcDashCol; below that it sits above the output tabs.
   Collapse state: per-browser UI key cbc_dashCollapsed_v1 ('1' = collapsed, '0' or absent = open); not in S, the autosave,
   the saved projects or the JSON export. */
const CBDC={key:'cbc_dashCollapsed_v1',mq:window.matchMedia?window.matchMedia('screen and (min-width:1500px)'):null,open:new Map(),coll:false};
CBDC.coll=lsGet(CBDC.key)==='1';
const CBDC_ST={pass:'PASS',fail:'FAIL',na:'N/A'};
/* the condition a detailing check (or the torsion cross-section limit) states when it is not satisfied */
const CBDC_COND={dCover:'c_c < c_c,req',dSpace:'s_clear < s_min',dLayer:'layer gap < 1 in',dAsMin:'A_s < A_s,min',
  dEpsMin:'ε_t < ε_ty + 0.003',dStirS:'s > s_max',dAvMin:'A_v/s < (A_v/s)_min',dTorS:'s > s_max (torsion)',
  dTorAl:'A_ℓ < A_ℓ,min',dTorAlReq:'A_ℓ < A_ℓ,req',dTorAts:'A_t/s < 25b_w/f_yt',dTorAlDist:'spacing > 12 in',dCrack:'s > s_max (crack)'};
function cbcDashDC(c){   /* the D/C as the Summary tab prints it (heatTD, CBAZ) */
  if(c.na||c.dcr==null) return '';
  const z=cbcDcZero(c); if(z) return 'D/C '+z;
  return 'D/C '+(isFinite(c.dcr)?fmt(c.dcr):'≫1');
}
function cbcDashItems(){
  if(!CC) return null;
  const env=detEnvelope(), byId={}; env.forEach(E=>{ byId[E.id]=E; });
  return allChecks().map(c=>{
    /* status exactly as the Summary tab's Status column */
    const st=c.na?'na':((c.forceOK!==undefined&&c.forceOK!==null)?(c.forceOK?'pass':'fail'):((!isFinite(c.dcr)||c.dcr>1.0001)?'fail':'pass'));
    const E=c.id?byId[c.id]:null, en=E&&E.entry;
    let cond='';
    if(st==='fail'){
      if(c.id&&CBDC_COND[c.id]) cond=(c.id==='dAvMin'&&c.have0)?'no stirrups':CBDC_COND[c.id];
      else if(c.label==='Torsion cross-sectional limit') cond='section too small';
    }
    let text='';
    if(c.na) text=E?('N/A: '+(E.naWhy||'')):'N/A: no load combination has this action.';
    else if(en&&!en.na&&en.cmp){
      const dec=en.unit==='in²/in'?4:(en.unit===''?5:2), u=en.unit?' '+en.unit:'';
      text=fmt(en.have,dec)+u+(en.cmp==='\\le'?' provided, limit ≤ ':' provided, required ≥ ')+fmt(en.need,dec)+u+'; governing combination: '+c.combo;
    } else text=(cbcDashDC(c)||'D/C —')+'; governing combination: '+c.combo;
    const card=cbcCheckCard(c), tn=cbcTabName(c.tab);
    return {name:c.label,st,dc:cbcDashDC(c),cond,within:c.dcr!=null&&isFinite(c.dcr)&&c.dcr<=1.0001,text,ref:c.ref,tab:c.tab,card:card?card.card:null,
      where:tn?('→ '+tn+(card?' · '+card.name:'')):''};
  });
}
function cbcDashGo(it){
  cbcGoto(it.tab,it.card);
  /* phone / tablet: the output panel does not scroll on its own there, so bring the card into view */
  setTimeout(()=>{ const op=document.getElementById('outputPanel'), e=it.card&&document.querySelector('#tabPages #'+it.card);
    if(e&&op&&op.scrollHeight<=op.clientHeight+1) e.scrollIntoView({behavior:'smooth',block:'start'}); },90);
}
function cbcDashRender(){
  const box=document.getElementById('cbcDash'), cnt=document.getElementById('cbcDashCnt'); if(!box) return;
  box.innerHTML='';
  const blocked=!!(VALIDATION&&VALIDATION.blockers&&VALIDATION.blockers.length);
  let items=null; if(!blocked){ try{ items=cbcDashItems(); }catch(e){ items=null; } }
  if(blocked||!items){
    box.innerHTML='<div class="cbdMsg">'+(blocked?'Input invalid: output withheld. See the message in the output panel.':'No results yet.')+'</div>';
    if(cnt) cnt.innerHTML=blocked?'<span class="cbdCf">input invalid</span>':'';
    return;
  }
  let nF=0;
  items.forEach(it=>{
    if(it.st==='fail') nF++;
    const short=it.cond||it.dc, dcLine=it.cond&&it.dc?it.dc:'';
    const c=el('div','cbdCh '+it.st); c.tabIndex=0; c.setAttribute('role','button');
    const x=el('button','cbdX'); x.type='button'; x.title='Show the result and the reference'; c.appendChild(x);
    c.appendChild(el('span','cbdN',it.name)); c.appendChild(el('span','cbdR',short)); c.appendChild(el('span','cbdS',CBDC_ST[it.st]));
    c.appendChild(el('div','cbdV',it.text));
    if(dcLine) c.appendChild(el('div','cbdDC',dcLine+(it.within?' (the ratio is within its limit; the status comes from the condition)':'')));
    c.appendChild(el('div','cbdRef',(it.ref||'')+(it.ref&&it.where?' · ':'')+it.where));
    c.title=it.name+': '+it.text+(dcLine?'\n'+dcLine:'')+(it.ref?'\nReference: '+it.ref:'')+(it.where?'\nClick: '+it.where:'');
    const setOpen=o=>{ c.classList.toggle('cbdOpen',o); x.setAttribute('aria-expanded',o?'true':'false'); x.textContent=o?'▾':'▸'; };
    setOpen(CBDC.open.has(it.name)?CBDC.open.get(it.name):it.st==='fail');
    x.addEventListener('click',ev=>{ ev.preventDefault(); ev.stopPropagation(); const o=!c.classList.contains('cbdOpen'); CBDC.open.set(it.name,o); setOpen(o); });
    c.addEventListener('click',()=>cbcDashGo(it));
    c.addEventListener('keydown',ev=>{ if((ev.key==='Enter'||ev.key===' ')&&ev.target===c){ ev.preventDefault(); cbcDashGo(it); } });
    box.appendChild(c);
  });
  if(cnt) cnt.innerHTML=nF?'<span class="cbdCf">'+nF+' NG</span>':(items.length?'<span class="cbdCp">no NG</span>':'<span class="cbdCn">no checks</span>');
}
function cbcDashPlace(){
  const box=document.getElementById('cbcDashBox'), col=document.getElementById('cbcDashCol'), ow=document.getElementById('outputWrap'), bar=document.getElementById('tabBar');
  if(!box||!col||!ow) return;
  const wide=!!(CBDC.mq&&CBDC.mq.matches);
  document.body.classList.toggle('cbcDashWide',wide);
  if(wide){ if(box.parentNode!==col) col.appendChild(box); }
  else if(box.parentNode!==ow) ow.insertBefore(box,bar||ow.firstChild);
  cbcDashColl(CBDC.coll,false);
}
function cbcDashColl(v,save){
  CBDC.coll=!!v; document.body.classList.toggle('cbcDashColl',CBDC.coll);
  const t=document.getElementById('cbcDashTgl'), wide=document.body.classList.contains('cbcDashWide');
  if(t){ t.setAttribute('aria-expanded',CBDC.coll?'false':'true');
    t.innerHTML=wide?(CBDC.coll?'&raquo;':'&laquo;'):(CBDC.coll?'&#9656; Show checks':'&#9662; Hide checks');
    t.title=(CBDC.coll?'Show':'Hide')+' the check list (remembered in this browser)'; }
  if(save) lsSet(CBDC.key,CBDC.coll?'1':'0');
}
(function(){
  const t=document.getElementById('cbcDashTgl'); if(t) t.addEventListener('click',()=>cbcDashColl(!CBDC.coll,true));
  if(CBDC.mq){ if(CBDC.mq.addEventListener) CBDC.mq.addEventListener('change',cbcDashPlace); else if(CBDC.mq.addListener) CBDC.mq.addListener(cbcDashPlace); }
  cbcDashPlace();
})();
```

## 2026-11-05 — PR: claude/cbc-dash-asd, PR #789: https://github.com/mlococo88/All-Structural/pull/789 (ASDC: check summary panel in the ASD Beam Calcs tab, as the Beam Capacity tab (CBDC #788); display only, no result change)

### ASDC. Check summary panel in the ASD frame   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 2, PR 2 of 3):** the check summary panel of CBDC (#788) in the ASD Beam Calcs frame (`<iframe id="suite-frame-asd" srcdoc=…>`). The Summary tab, the Report and printing are unchanged.
- **Where (inside the ASD srcdoc page):**
  - Markup: as CBDC with the prefix `asd`: `<aside id="asdDashCol" aria-label="Check summary"></aside>` before `<div id="inputPanel"></div>`; `<div id="asdDashBox">` (header `#asdDashHead`: `#asdDashTgl`, `<h2 id="asdDashTtl">Check summary</h2>`, `#asdDashCnt`; list `#asdDash`) before `<div id="tabBar"></div>`.
  - `refresh()`: after `buildTabs();` added `asdDashRender();   /* ASDC: … */`.
  - CSS: at the end of the first `<style>` block, after the CBTH phone rule (anchor `/* ASDC (2026-11-05): check summary panel`). It is the CBDC CSS with `cbcDash` → `asdDash` and `cbd` → `asdd`, plus REVIEW styles (`.asddCh.warn`, `.asddCh.warn .asddS`, `#asdDashCnt .asddCw`).
  - JS: new block just before `function refresh(){` (anchor `const ASDC={key:'asd_dashCollapsed_v1'`), code below.
- **What the lines are (no new calculation):**
  - One line per rating level that the Summary tab shows (Inventory / Operating, `S.mode`). The short value is "RF x.xx" (`CC.rf_inv`, `CC.rf_op`). Status PASS when RF ≥ 1.00, FAIL below, N/A when RF is not a number (ratePill).
  - The expanded text gives M_all, the control, RF and the reference "AASHTO MBE 6B (ASD); Std. Spec. 8.15". A click opens Analysis · Load Rating (`asdGoto`).
  - One REVIEW line per Summary-tab notice, using the same test:
    - b_eff over the Std. Spec. 8.10.1.1 limit (`CC.beffEntered!==null`; short "b_eff > b_w + 12h_f");
    - a steel allowable with no grade rule (`autoAllow(...)[k]===null`, not overridden; "no rule for f_y");
    - operating f_c > 0.60f′c ("f_c,op > 0.60f′c", MBE 6B.6.2.3).
    A click opens the Summary tab, where the notice is.
  - FAIL and REVIEW lines start expanded. The header shows "n NG", "n REVIEW" or "no NG". With `CC.errors` the panel reads "Input error: no results …" and the count "input error".
- **Layout, collapse:** as CBDC. The left column is used at ≥ 1500 px; below that the box sits above the output tabs. The collapse state is kept in the new per-browser key **`asd_dashCollapsed_v1`** ('1' = collapsed). It is not in `S`, the autosave, the projects or the export. No existing key or format changed.
- **Check case:** default suite project, so the ASD tab inherits from Beam Capacity: Positive, M_DL / M_LL+I as default. The Summary reads "2 levels below 1.0" and the panel "2 NG": "Inventory rating RF −0.56 FAIL" (M_all = 25.92 k-ft, steel controlled) and "Operating rating RF −0.53 FAIL" (38.88 k-ft). With operating f_c = 2,600 psi and f_y = 55,000 psi the panel reads "2 NG 3 REVIEW": f_s,inv no rule, f_s,op no rule, f_c,op 2,600 > 0.60f′c = 2400.0. These match the Summary tab's three notices.
- **How verified:**
  - Headless comparison, origin/main vs branch, with the panels hidden while the tab text is read. Compared: computed results, `asdRptModel()`, the text of every tab of the three frames, the standalone ACI Rebar tool and the Report tab. Result: identical in 5 cases, with 0 console errors.
  - `node tests/check-syntax.mjs`, `tests/smoke/phone-layout.mjs --tool cbc,aci` and `tests/smoke/project-library.mjs` pass.
  - Screenshots before and after at 1920 and 390 px, plus 1366 px with the REVIEW lines, looked at. There is no sideways scroll.
- **Other copies:** none.
- **Open items:** none.

#### Code added (re-apply by hand)
CSS:
```css
/* ASDC (2026-11-05): check summary panel, as the Beam Capacity tab (CBDC #788) and Spread Footing / Light Pole. One line per check,
   collapsible; on screens >= 1500 px a 280 px left column that scrolls on its own; below that a compact grid above the output
   tabs. Screen only; the Summary tab, the Report and printing are unchanged. */
#asdDashCol{display:none}
@media print{#asdDashCol,#asdDashBox{display:none!important}}
@media screen{
  #asdDashBox{flex:0 0 auto;font-family:var(--font-ui);padding:5px 14px 0;background:var(--slate-50);border-bottom:1px solid var(--color-border);
    max-height:42vh;overflow-y:auto}
  #asdDashHead{display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap}
  #asdDashTtl{margin:2px 0;font-size:9pt;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--navy-800)}
  #asdDashTgl{margin:0;padding:1px 7px;font:8.5pt var(--font-ui);border:1px solid #CBD5E1;background:var(--slate-100);border-radius:4px;cursor:pointer;color:#334155}
  #asdDashCnt{display:inline-flex;gap:4px;flex-wrap:wrap}
  #asdDashCnt span{font-size:8pt;font-weight:700;padding:1px 5px;border:1px solid;border-radius:3px;white-space:nowrap}
  #asdDashCnt .asddCf{color:#991B1B;background:#FEF2F2;border-color:var(--fail)}
  #asdDashCnt .asddCw{color:#92400E;background:#FFFBEB;border-color:var(--warn)}
  #asdDashCnt .asddCp{color:#065F46;background:#ECFDF5;border-color:var(--pass)}
  #asdDashCnt .asddCn{color:#475569;background:var(--slate-100);border-color:#CBD5E1}
  body.asdDashColl #asdDash{display:none}
  #asdDash{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:3px 6px;margin:4px 0 7px;align-items:start}
  .asddCh{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;column-gap:5px;padding:2px 5px 2px 2px;min-width:0;
    border:1px solid var(--color-border);border-left:4px solid var(--slate-400);border-radius:3px;background:#fff;font-size:8.5pt;line-height:1.35;cursor:pointer}
  .asddCh:hover{background:var(--slate-50)} .asddCh:focus-visible{outline:2px solid var(--blue-600);outline-offset:-1px}
  .asddCh.pass{border-left-color:var(--pass)} .asddCh.fail{border-left-color:var(--fail);background:#FEF2F2} .asddCh.warn{border-left-color:var(--warn);background:#FFFBEB}
  .asddCh .asddX{grid-row:1;grid-column:1;margin:0;padding:0 3px;border:none;background:transparent;font-size:9px;color:#334155;line-height:1.2;cursor:pointer}
  .asddCh .asddN{grid-row:1;grid-column:2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .asddCh .asddR{grid-row:1;grid-column:3;white-space:nowrap;color:#334155;font-variant-numeric:tabular-nums}
  .asddCh .asddS{grid-row:1;grid-column:4;font-size:7.5pt;font-weight:700;white-space:nowrap}
  .asddCh.pass .asddS{color:var(--pass)} .asddCh.fail .asddS{color:var(--fail)} .asddCh.warn .asddS{color:var(--warn)} .asddCh.na .asddS{color:#64748b}
  .asddCh .asddV,.asddCh .asddDC,.asddCh .asddRef{grid-column:1/-1;display:none;padding-left:16px;overflow-wrap:anywhere}
  .asddCh .asddDC,.asddCh .asddRef{color:#475569;font-size:8pt} .asddCh .asddRef{font-style:italic}
  .asddCh.asddOpen .asddV,.asddCh.asddOpen .asddDC,.asddCh.asddOpen .asddRef{display:block}
  .asddCh.asddOpen .asddN{white-space:normal}
  .asddMsg{grid-column:1/-1;font-size:8.5pt;padding:5px 8px;border:1px solid var(--color-border);border-left:4px solid var(--fail);background:#FEF2F2;color:#7F1D1D;border-radius:3px}
}
@media screen and (min-width:1500px){
  body.asdDashWide #asdDashCol{display:block;flex:0 0 292px;width:292px;overflow-y:auto;overflow-x:hidden;position:relative;
    padding:0 6px 24px;border-right:1px solid var(--color-border);background:var(--slate-50);overscroll-behavior:contain;font-family:var(--font-ui)}
  body.asdDashWide #asdDashBox{padding:0;border-bottom:0;max-height:none;overflow:visible;background:transparent}
  body.asdDashWide #inputPanel{flex-basis:calc((100% - 292px)*.33);max-width:calc((100% - 292px)*.33)}
  body.asdDashWide #asdDash{grid-template-columns:minmax(0,1fr)}
  body.asdDashWide #asdDashHead{position:sticky;top:0;z-index:3;background:var(--slate-50);padding:5px 0 4px}
  body.asdDashWide.asdDashColl #asdDashCol{flex-basis:42px;width:42px;padding:0}
  body.asdDashWide.asdDashColl #inputPanel{flex-basis:calc((100% - 42px)*.33);max-width:calc((100% - 42px)*.33)}
  body.asdDashWide.asdDashColl #asdDashHead{flex-direction:column;align-items:center}
  body.asdDashWide.asdDashColl #asdDashTtl{writing-mode:vertical-rl;transform:rotate(180deg);margin:4px 0;white-space:nowrap}
  body.asdDashWide.asdDashColl #asdDashCnt{flex-direction:column;align-items:center}
  body.asdDashWide.asdDashColl #asdDashCnt span{font-size:7.5pt;padding:1px 2px;white-space:normal;text-align:center;width:36px}
  body.asdDashWide #asdDashCol::-webkit-scrollbar{width:7px}
  body.asdDashWide #asdDashCol::-webkit-scrollbar-thumb{background:#c2ccd6;border-radius:4px}
}
```
JS, before `function refresh(){`:
```js
/* ASDC (2026-11-05, engineer): check summary panel, as the Beam Capacity tab (CBDC #788) and Spread Footing / Light Pole
   (SFDC #737, SFDF #740, LPDC #747). One line per rating level of the Summary tab's "Load Rating Summary" (RF, PASS when
   RF >= 1.00 as ratePill; N/A when RF is not a number) and one REVIEW line per Summary notice (b_eff over the 8.10.1.1 limit;
   a steel allowable with no grade rule; operating f_c above 0.60f'c), from the same tests the Summary tab makes: no new
   calculation. The short value is the RF, or the condition for a REVIEW line. A line click opens the card where it is worked
   (asdGoto, the D11 links) or the Summary tab for a notice.
   On screens >= 1500 px the box is moved into the left column #asdDashCol; below that it sits above the output tabs.
   Collapse state: per-browser UI key asd_dashCollapsed_v1 ('1' = collapsed, '0' or absent = open); not in S, the autosave,
   the saved projects or the JSON export. */
const ASDC={key:'asd_dashCollapsed_v1',mq:window.matchMedia?window.matchMedia('screen and (min-width:1500px)'):null,open:new Map(),coll:false};
ASDC.coll=lsGet(ASDC.key)==='1';
const ASDC_ST={pass:'PASS',fail:'FAIL',warn:'REVIEW',na:'N/A'};
function asdDashItems(){
  const R=CC; if(!R||R.errors) return null;
  const out=[];
  const lvl=(name,M,ctrl,rf,mp,ma)=>{
    const na=(rf==null||!isFinite(rf));
    out.push({name:name+' rating',st:na?'na':(rf>=1.0?'pass':'fail'),short:na?'':'RF '+fmt(rf),
      text:'M_all = '+fmt(M)+' k-ft ('+String(ctrl).toLowerCase()+' controlled); RF = (M_all − M_DL)/M_LL+I = '+(na?'n/a (M_LL+I = 0)':fmt(rf)),
      ref:'AASHTO MBE 6B (ASD); Std. Spec. 8.15',tab:'tabAnalysis',card:'anRF'});
  };
  if(S.mode.inv) lvl('Inventory',R.M_inv,R.ctrl_inv,R.rf_inv);
  if(S.mode.op) lvl('Operating',R.M_op,R.ctrl_op,R.rf_op);
  /* the Summary tab's notices (buildSummaryTab), same tests */
  if(R.beffEntered!==null) out.push({name:'Effective flange width',st:'warn',short:'b_eff > b_w + 12h_f',
    text:'Entered b_eff = '+fmt(R.beffEntered)+' in > b_w + 12h_f = '+fmt(R.beffLim)+' in; '+(R.beffCapped?'b_eff = '+fmt(R.beffLim)+' in is used.':'the limit is switched off: the entered width is used.'),
    ref:'AASHTO Std. Spec. 8.10.1.1',tab:'tabSummary',card:null});
  const aa=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0);
  [['fs_inv','f_s,inv'],['fs_op','f_s,op']].forEach(([k,lb])=>{
    if(!(S.allow.ovr&&S.allow.ovr[k])&&aa[k]===null) out.push({name:'Allowable '+lb,st:'warn',short:'no rule for f_y',
      text:'f_y = '+grp(R.fy)+' psi has no automatic rule for '+lb+': the value used ('+grp(R.A[k])+' psi) is the field’s current entry; check it against Table 6B.6.2.3-1.',
      ref:'AASHTO MBE Table 6B.6.2.3-1',tab:'tabSummary',card:null});
  });
  if(R.A.fc_op>0.60*R.fc+1e-9) out.push({name:'Operating f_c',st:'warn',short:'f_c,op > 0.60f′c',
    text:'Operating f_c = '+grp(R.A.fc_op)+' psi > 0.60f′c = '+fmt(0.60*R.fc,1)+' psi; confirm the owner’s basis for this value.',
    ref:'AASHTO MBE 6B.6.2.3',tab:'tabSummary',card:null});
  out.forEach(it=>{ const tn=asdTabName(it.tab); it.where=tn?'→ '+tn+(it.card?' · '+ASD_CARDS[it.card]:''):''; });
  return out;
}
function asdDashGo(it){
  asdGoto(it.tab,it.card);
  /* phone / tablet: the output panel does not scroll on its own there, so bring the card into view */
  setTimeout(()=>{ const op=document.getElementById('outputPanel'), e=it.card?document.querySelector('#tabPages #'+it.card):document.getElementById('tabBar');
    if(e&&op&&op.scrollHeight<=op.clientHeight+1) e.scrollIntoView({behavior:'smooth',block:'start'}); },90);
}
function asdDashRender(){
  const box=document.getElementById('asdDash'), cnt=document.getElementById('asdDashCnt'); if(!box) return;
  box.innerHTML='';
  let items=null; try{ items=asdDashItems(); }catch(e){ items=null; }
  if(!items){
    const er=!!(CC&&CC.errors);
    box.innerHTML='<div class="asddMsg">'+(er?'Input error: no results. Correct the value in the Beam Capacity tab.':'No results yet.')+'</div>';
    if(cnt) cnt.innerHTML=er?'<span class="asddCf">input error</span>':'';
    return;
  }
  const n={fail:0,warn:0};
  items.forEach(it=>{
    if(n[it.st]!=null) n[it.st]++;
    const c=el('div','asddCh '+it.st); c.tabIndex=0; c.setAttribute('role','button');
    const x=el('button','asddX'); x.type='button'; x.title='Show the result and the reference'; c.appendChild(x);
    c.appendChild(el('span','asddN',it.name)); c.appendChild(el('span','asddR',it.short)); c.appendChild(el('span','asddS',ASDC_ST[it.st]));
    c.appendChild(el('div','asddV',it.text));
    c.appendChild(el('div','asddRef',(it.ref||'')+(it.ref&&it.where?' · ':'')+it.where));
    c.title=it.name+': '+it.text+(it.ref?'\nReference: '+it.ref:'')+(it.where?'\nClick: '+it.where:'');
    const setOpen=o=>{ c.classList.toggle('asddOpen',o); x.setAttribute('aria-expanded',o?'true':'false'); x.textContent=o?'▾':'▸'; };
    setOpen(ASDC.open.has(it.name)?ASDC.open.get(it.name):(it.st==='fail'||it.st==='warn'));
    x.addEventListener('click',ev=>{ ev.preventDefault(); ev.stopPropagation(); const o=!c.classList.contains('asddOpen'); ASDC.open.set(it.name,o); setOpen(o); });
    c.addEventListener('click',()=>asdDashGo(it));
    c.addEventListener('keydown',ev=>{ if((ev.key==='Enter'||ev.key===' ')&&ev.target===c){ ev.preventDefault(); asdDashGo(it); } });
    box.appendChild(c);
  });
  if(!items.length) box.innerHTML='<div class="asddMsg">No rating level selected.</div>';
  if(cnt) cnt.innerHTML=(n.fail?'<span class="asddCf">'+n.fail+' NG</span>':'')+(n.warn?'<span class="asddCw">'+n.warn+' REVIEW</span>':'')
    +(items.length&&!n.fail&&!n.warn?'<span class="asddCp">no NG</span>':'');
}
function asdDashPlace(){
  const box=document.getElementById('asdDashBox'), col=document.getElementById('asdDashCol'), ow=document.getElementById('outputWrap'), bar=document.getElementById('tabBar');
  if(!box||!col||!ow) return;
  const wide=!!(ASDC.mq&&ASDC.mq.matches);
  document.body.classList.toggle('asdDashWide',wide);
  if(wide){ if(box.parentNode!==col) col.appendChild(box); }
  else if(box.parentNode!==ow) ow.insertBefore(box,bar||ow.firstChild);
  asdDashColl(ASDC.coll,false);
}
function asdDashColl(v,save){
  ASDC.coll=!!v; document.body.classList.toggle('asdDashColl',ASDC.coll);
  const t=document.getElementById('asdDashTgl'), wide=document.body.classList.contains('asdDashWide');
  if(t){ t.setAttribute('aria-expanded',ASDC.coll?'false':'true');
    t.innerHTML=wide?(ASDC.coll?'&raquo;':'&laquo;'):(ASDC.coll?'&#9656; Show checks':'&#9662; Hide checks');
    t.title=(ASDC.coll?'Show':'Hide')+' the check list (remembered in this browser)'; }
  if(save) lsSet(ASDC.key,ASDC.coll?'1':'0');
}
(function(){
  const t=document.getElementById('asdDashTgl'); if(t) t.addEventListener('click',()=>asdDashColl(!ASDC.coll,true));
  if(ASDC.mq){ if(ASDC.mq.addEventListener) ASDC.mq.addEventListener('change',asdDashPlace); else if(ASDC.mq.addListener) ASDC.mq.addListener(asdDashPlace); }
  asdDashPlace();
})();
```

## 2026-11-05 — PR: claude/cbc-asreq-from-beam, PR #790: https://github.com/mlococo88/All-Structural/pull/790 (CBAR-1: "From Beam Capacity" button for A_s,req / A_s,prov in the Development & Splice excess-reinforcement inputs; display / workflow only, no result change)

### CBAR-1. Development & Splice: A_s,req and A_s,prov filled from Beam Capacity   [workflow] [no result change]
- **Engineer request (2026-11-05, approved):** a "From Beam Capacity" button in the Development & Splice frame's excess-reinforcement inputs (panel D2) that fills A_s,req = max(flexural A_s required, A_s,min of ACI 318-19 9.6.1 or the AASHTO equivalent), A_s,prov = the provided tension steel and the bar size, from the Beam Capacity frame's current results; the values stay editable; a note says where they came from (values, flexure or minimum governing) and links to the worked steps (CLAUDE.md §6). The PR #786 note stays.
- **Mechanism (reused, no new storage key):** the suite's existing Beam Capacity → shell → ASD message (`type:'sharedInputs'`, `source:'beamCapacity'`, emitted after every Beam Capacity `refresh()` and on `requestShared`) carries a new field `data.asReq`; the shell now also forwards it to the Development & Splice frame and accepts `requestShared` from that frame. The ASD tab copies only the fields it knows (`map` in its listener), so it ignores `asReq`. A new message `type:'cbcGoto'` (Development & Splice → shell → Beam Capacity) opens a Beam Capacity card for the note's "Worked in" links. Both stay inside this file, so HANDOFF.md (cross-tool data) is not changed.
- **Values (no new provision; computed from results Beam Capacity already has, `asReqOut` in its suite-bridge script):** the flexure-governing combination (`govFlexIndex`) and its sense of bending; A_s,prov = `F.As` (its tension steel); A_s,flex = A_s,prov · |M_u| / φM_n (= A_s,prov × the flexure DCR shown on the Flexure tab: steel in proportion to the moment; φM_n grows less than in proportion to A_s at constant d, so for a section whose φ does not drop as A_s falls this is slightly more than the exact A_s needed, i.e. a larger ratio and less reduction); A_s,min = ACI: the 9.6.1.2 value of the Detailing check `dAsMin` of that combination; AASHTO: A_s,prov · min(M_cr, 1.33 M_u) / φM_n with M_cr = γ_3(γ_1 f_r)S_c, γ_1 = 1.6, as the Serviceability tab's 5.6.3.3 check (AASHTO LRFD 10th Ed.); A_s,req = max(A_s,flex, A_s,min). Filled values: A_s,req rounded up and A_s,prov rounded down to 0.01 in²; the bar size when all tension bars of that sense are one size. "Apply excess-reinforcement reduction" is not ticked by the button. With blockers, no combinations, no tension steel or φM_n = 0 nothing is changed and the note says why.
- **Shell, `Concrete Beam Capacity.html` (outside the srcdoc pages), message listener, before:**
```js
    if(d.type==='requestShared' && e.source!==src('suite-frame-asd')) return;
    if(d.type==='sharedInputs'){
      lastShared=d;
      var w=cw(asdF); if(w) w.postMessage(d,'*');
    } else if(d.type==='requestShared'){
      if(lastShared){ var w=cw(asdF); if(w) w.postMessage(lastShared,'*'); }
      var c=cw(capF); if(c) c.postMessage({type:'requestShared'},'*');
    }
```
  **after:**
```js
    if(d.type==='requestShared' && e.source!==src('suite-frame-asd') && e.source!==src('suite-frame-dev')) return;
    if(d.type==='cbcGoto' && e.source!==src('suite-frame-dev')) return;
    if(d.type==='sharedInputs'){
      lastShared=d;
      var w=cw(asdF); if(w) w.postMessage(d,'*');
      var v=cw(devF); if(v) v.postMessage(d,'*');
    } else if(d.type==='requestShared'){
      if(lastShared && e.source){ try{ e.source.postMessage(lastShared,'*'); }catch(err){} }
      var c=cw(capF); if(c) c.postMessage({type:'requestShared'},'*');
    } else if(d.type==='cbcGoto'){
      show('capacity');
      var c2=cw(capF); if(c2) c2.postMessage({type:'cbcGoto',tab:String(d.tab||''),card:String(d.card||'')},'*');
    }
```
  (a `requestShared` from the ASD frame is answered to the ASD frame as before.)
- **Beam Capacity frame (`suite-frame-capacity` srcdoc), "Suite bridge" script:** in `derive()` after `shape:   typ,` added `asReq:   asReqOut(cc),`; before `function emit(){` added:
```js
  /* CBAR-1 (2026-11-05): A_s,req and A_s,prov for the excess-reinforcement inputs of the Development & Splice tab, from the
     current results (no new provision, nothing here changes a Beam Capacity result). Flexure-governing combination
     (govFlexIndex) and its sense of bending:
       A_s,prov = F.As (tension steel of that sense);
       A_s,flex = A_s,prov x |M_u| / phi M_n (= A_s,prov x the flexure DCR; proportional to the moment, an upper bound for a
                  section whose phi does not drop as A_s falls, since phi M_n grows less than in proportion to A_s);
       A_s,min  = ACI: the 9.6.1.2 value of the Detailing check dAsMin of that combination;
                  AASHTO: A_s,prov x min(M_cr, 1.33 M_u) / phi M_n (5.6.3.3, M_cr with gamma_1 = 1.6 and gamma_3, as the
                  Serviceability tab), i.e. the steel giving M_r = min(M_cr, 1.33 M_u) on the same proportional basis;
       A_s,req  = max(A_s,flex, A_s,min). */
  function asReqOut(cc){
    try{
      var B=(typeof VALIDATION!=='undefined'&&VALIDATION&&VALIDATION.blockers)||[];
      if(B.length) return {ok:false, why:'Beam Capacity has '+B.length+' blocker'+(B.length>1?'s':'')+' ('+B.map(function(x){return x.code;}).join(', ')+') and no results.'};
      if(!cc||!cc.combos||!cc.combos.length) return {ok:false, why:'Beam Capacity has no load combinations.'};
      var r=cc.combos[cc.govFlexIndex]; if(!r) return {ok:false, why:'Beam Capacity has no flexure results.'};
      var F=r.F;
      if(!(F.As>0)||!(r.phiMn>0)||!isFinite(r.phiMn)) return {ok:false, why:'Beam Capacity has no tension steel or no flexural capacity (\u03c6M_n) in the governing sense.'};
      var Mu=Math.abs(r.Mu), asFlex=F.As*Mu/r.phiMn, mn;
      if(S.code==='ACI'){
        var e=(r.det||[]).find(function(x){return x.id==='dAsMin';});
        mn={code:'ACI', ref:'ACI 318-19 9.6.1.2', as:e?e.need:0};
      } else {
        var g3=S.mat.gamma3||0.67, McrF=g3*1.6*r.svc.Mcr, need=Math.min(McrF, Mu>0?1.33*Mu:Infinity);
        mn={code:'AASHTO', ref:'AASHTO LRFD 10th Ed. 5.6.3.3', McrF:McrF, Mu133:1.33*Mu, need:need, as:F.As*need/r.phiMn};
      }
      var asReq=Math.max(asFlex, mn.as), T=(F.T||[]);
      var sizes=T.map(function(L){return String(L.size);}).filter(function(v,i,a){return a.indexOf(v)===i;});
      var fc=(typeof cbcComboCard==='function')?cbcComboCard('flexC',r.ci):null;
      return {ok:true, code:S.code, ci:r.ci, combo:r.name, sense:r.neg?'neg':'pos', Mu:Mu, phiMn:r.phiMn, dcM:r.dcM,
              asProv:F.As, asFlex:asFlex, asMin:mn.as, min:mn, asReq:asReq, gov:(asFlex>=mn.as?'flexure':'minimum'),
              bars:T.map(function(L){return L.n+' #'+L.size;}).join(' + '), bar:sizes.length===1?sizes[0]:null,
              fc:S.mat.fc, fy:S.mat.fy,
              links:{flex:fc?{tab:'tabFlex', card:fc.card, name:fc.name}:null,
                     min:S.code==='ACI'?{tab:'tabDetail', card:'detdAsMin', name:'Minimum flexural reinforcement'}
                                       :{tab:'tabServ', card:'svcMain', name:'Cracking Moment and Minimum Reinforcement'}}};
    }catch(err){ return {ok:false, why:'Beam Capacity results are not available.'}; }
  }
```
  and in its message listener, after `if(e.data && e.data.type==='requestShared') emit();`:
```js
    if(e.data && e.data.type==='cbcGoto' && typeof cbcGoto==='function') cbcGoto(String(e.data.tab||''), String(e.data.card||''));
```
### Development & Splice frame / standalone (identical in both copies)
- **Where:** panel D2 "Excess Reinforcement" (`buildInputPanel`, anchor `<input id="asProv"`), the new block before `function init(){` (anchor `CBAR-1 (2026-11-05): "From Beam Capacity"`), `init()` (anchor `rbPlibInit();`), and `rbrModel()`'s excess-reinforcement steps (anchor `id:'asReq',label:'Area of steel required by analysis (input)'`) with the helper after `const rbS=o=>SharedSteps.step(o);`.
- **Before (D2, after the A_s provided field):**
```html
      <div class="field"><label>A<sub>s</sub> provided <span class="unit">(in²)</span></label><input id="asProv" type="number" value="1.00" step="0.01" min="0"></div>
    </div>
```
- **After:** the same, followed by
```html
    <div class="btnrow" id="asFromCapRow" style="display:none;margin-top:6px;"><button type="button" class="btn small" id="asFromCap" title="Fill A_s,req, A_s,prov and the bar size from the Beam Capacity tab's current results (you can still edit them)">From Beam Capacity</button></div>
    <div class="hint" id="asFromCapNote" style="display:none;margin-top:6px"></div>
```
  The two existing hints (the 25.4.10.2 list and the PR #786 "A_s,req for a beam" note) follow unchanged.
- **New block (before `function init(){`):**
```js
/* ---- CBAR-1 (2026-11-05): "From Beam Capacity" for the excess-reinforcement inputs (display / workflow only; no result change).
   In the Concrete Beam suite the shell relays Beam Capacity's shared inputs (type 'sharedInputs', source 'beamCapacity', the
   same message the ASD tab uses) to this frame; data.asReq holds A_s,req = max(A_s,flex, A_s,min), A_s,prov and the governing
   one, worked there. The button appears only after such a message arrives from the parent page, so it never shows in the
   standalone ACI Rebar Development Length.html (no Beam Capacity there). Clicking fills A_s,req (rounded up to 0.01 in²),
   A_s,prov (rounded down to 0.01 in²) and the bar size (when all tension bars are one size); the values stay editable. The
   note under the button says where they came from and links to the Beam Capacity cards where they are worked. Nothing is
   stored: the note is for this session, and the filled values are saved as ordinary inputs. ---- */
const RBCAP={last:null, fill:null, msg:''};
function rbCapUp2(x){ return Math.ceil(x*100-1e-6)/100; }
function rbCapDn2(x){ return Math.floor(x*100+1e-6)/100; }
function rbCapLink(l,txt){
  if(!l) return '';
  const tn={tabFlex:'Flexure',tabDetail:'Detailing',tabServ:'Serviceability'}[l.tab]||l.tab;
  return `<a class="wkA rbCapA" href="#" data-cbtab="${escHTML(l.tab)}" data-cbcard="${escHTML(l.card)}" title="Opens the Beam Capacity tab at this card">${escHTML(txt)} → Beam Capacity · ${escHTML(tn)} · ${escHTML(l.name)}</a>`;
}
function rbCapNote(){
  const n=document.getElementById('asFromCapNote'); if(!n) return;
  const F=RBCAP.fill;
  if(!F){ n.style.display=RBCAP.msg?'':'none'; n.innerHTML=RBCAP.msg; return; }
  const d=F.d, aci=d.code==='ACI', sub=s=>s.replace(/A_s,(\w+)/g,'A<sub>s,$1</sub>').replace(/M_(u|n|cr)\b/g,'M<sub>$1</sub>');
  const sense=d.sense==='neg'?'negative moment, top bars':'positive moment, bottom bars';
  const minTxt=aci
    ? `A_s,min = ${fmt(d.asMin,3)} in² (${d.min.ref})`
    : `A_s,min = A_s,prov·min(M_cr, 1.33M_u)/φM_n = ${fmt(d.asProv,2)} × min(${fmt(d.min.McrF,1)}, ${d.Mu>0?fmt(d.min.Mu133,1):'n/a'})/${fmt(d.phiMn,1)} = ${fmt(d.asMin,3)} in² (${d.min.ref})`;
  const g=document.getElementById('asReq'), p=document.getElementById('asProv');
  const edited=!g||!p||Math.abs(parseFloat(g.value)-F.asReq)>1e-9||Math.abs(parseFloat(p.value)-F.asProv)>1e-9;
  const L=RBCAP.last, stale=L&&L.ok&&(rbCapUp2(L.asReq)!==F.asReq||rbCapDn2(L.asProv)!==F.asProv);
  n.style.display='';
  n.innerHTML=sub(`<b>From Beam Capacity</b> (${escHTML(d.code==='ACI'?'ACI 318-19':'AASHTO LRFD')}, flexure-governing combination ${d.ci+1} "${escHTML(d.combo)}", ${sense}${d.bars?' '+escHTML(d.bars):''}): `
    +`A_s,req = max(A_s,flex, A_s,min) = max(${fmt(d.asFlex,3)}, ${fmt(d.asMin,3)}) = ${fmt(d.asReq,3)} in², <b>${d.gov==='flexure'?'flexure governs':'the minimum governs'}</b>; `
    +`A_s,flex = A_s,prov·|M_u|/φM_n = ${fmt(d.asProv,2)} × ${fmt(d.Mu,1)}/${fmt(d.phiMn,1)} = ${fmt(d.asFlex,3)} in² (in proportion to the moment; slightly more than the exact value); ${minTxt}; `
    +`A_s,prov = ${fmt(d.asProv,2)} in². Filled: A_s,req = ${fmt(F.asReq,2)} (rounded up), A_s,prov = ${fmt(F.asProv,2)} in² (rounded down), ratio ${fmt(F.asReq/F.asProv,3)}`
    +(F.barTxt?`; ${escHTML(F.barTxt)}`:'')+'.'
    +(F.matTxt?` <b>Check:</b> ${escHTML(F.matTxt)}`:'')
    +(document.getElementById('useExcess')&&!document.getElementById('useExcess').checked?' The reduction applies only when "Apply excess-reinforcement reduction" is ticked.':'')
    +(edited?' <b>Edited since:</b> the A_s values above are now your own.':'')
    +(stale?' <b>Beam Capacity has changed since:</b> click the button again to refresh.':'')
    +`<div class="wkLink">Worked in: ${rbCapLink(d.links&&d.links.flex,'φM_n, |M_u|')}; ${rbCapLink(d.links&&d.links.min,'A_s,min')}</div>`);
}
function rbCapFill(){
  RBCAP.msg='';
  const d=RBCAP.last;
  try{ if(window.parent!==window) window.parent.postMessage({type:'requestShared'},'*'); }catch(e){}
  if(!d){ RBCAP.fill=null; RBCAP.msg='Beam Capacity has not sent its results yet. Open the Beam Capacity tab once, then try again. Nothing was changed.'; rbCapNote(); return; }
  if(!d.ok){ RBCAP.fill=null; RBCAP.msg='Nothing was changed: '+escHTML(d.why||'Beam Capacity has no results.'); rbCapNote(); return; }
  const g=document.getElementById('asReq'), p=document.getElementById('asProv'), bs=document.getElementById('barSize');
  const F={d, asReq:rbCapUp2(d.asReq), asProv:rbCapDn2(d.asProv), barTxt:'', matTxt:''};
  g.value=F.asReq.toFixed(2); p.value=F.asProv.toFixed(2);
  if(d.bar && bs && [...bs.options].some(o=>o.value===d.bar)){
    if(bs.value!==d.bar){ F.barTxt='bar size set to #'+d.bar+' (was #'+bs.value+')'; bs.value=d.bar; } else F.barTxt='bar size #'+d.bar+' (unchanged)';
  } else if(!d.bar) F.barTxt='bar size not changed (the tension bars are of more than one size)';
  const inp=readInputs(), mm=[];
  if(isFinite(d.fc)&&Math.abs(inp.fc-d.fc*1000)>0.5) mm.push("f′c "+fmt(inp.fc,0)+" psi here, "+fmt(d.fc*1000,0)+" psi in Beam Capacity");
  if(isFinite(d.fy)&&Math.abs(inp.fy-d.fy*1000)>0.5) mm.push("f_y "+fmt(inp.fy,0)+" psi here, "+fmt(d.fy*1000,0)+" psi in Beam Capacity");
  if(mm.length) F.matTxt=mm.join('; ')+' (not changed).';
  RBCAP.fill=F;
  g.dispatchEvent(new Event('change',{bubbles:true}));   // one recalculation, autosave and undo step, as typing
  rbCapNote();
}
function rbCapInit(){
  const b=document.getElementById('asFromCap'); if(b) b.addEventListener('click',rbCapFill);
  const ip=document.getElementById('inputPanel');
  if(ip){ ip.addEventListener('input',rbCapNote); ip.addEventListener('change',rbCapNote); }
  document.addEventListener('click',e=>{
    const a=e.target&&e.target.closest?e.target.closest('a.rbCapA'):null; if(!a) return;
    e.preventDefault();
    try{ window.parent.postMessage({type:'cbcGoto',tab:a.getAttribute('data-cbtab'),card:a.getAttribute('data-cbcard')},'*'); }catch(err){}
  });
  window.addEventListener('message',e=>{
    if(!e||window.parent===window||e.source!==window.parent) return;   // only the suite shell
    const m=e.data; if(!m||m.type!=='sharedInputs'||m.source!=='beamCapacity'||!m.data) return;
    RBCAP.last=(m.data.asReq&&typeof m.data.asReq==='object')?m.data.asReq:{ok:false,why:'Beam Capacity did not send A_s values.'};
    const r=document.getElementById('asFromCapRow'); if(r) r.style.display='';
    rbCapNote();
  });
  try{ if(window.parent!==window) window.parent.postMessage({type:'requestShared'},'*'); }catch(e){}
}
```
- **`init()`:** after `rbPlibInit();   // PLIB: …` added `rbCapInit();    // CBAR-1: "From Beam Capacity" (suite only)`.
- **Report (`rbrModel`), before:**
```js
    rbS({id:'asReq',label:'Area of steel required by analysis (input)',sym:'A_{s,req}',value:inp.asReq,unit:'in^{2}'}),
    rbS({id:'asProv',label:'Area of steel provided (input)',sym:'A_{s,prov}',value:inp.asProv,unit:'in^{2}'}),
```
  **after:**
```js
    rbS(Object.assign({id:'asReq',label:'Area of steel required by analysis (input)',sym:'A_{s,req}',value:inp.asReq,unit:'in^{2}'},rbCapRpt(inp,'req'))),
    rbS(Object.assign({id:'asProv',label:'Area of steel provided (input)',sym:'A_{s,prov}',value:inp.asProv,unit:'in^{2}'},rbCapRpt(inp,'prov'))),
```
  with, after `const rbS=o=>SharedSteps.step(o);`:
```js
/* CBAR-1: Report note on A_s,req / A_s,prov while they still hold the values filled "From Beam Capacity" ({} otherwise) */
function rbCapRpt(inp,k){
  const F=(typeof RBCAP!=='undefined')?RBCAP.fill:null;
  if(!F||Math.abs(inp.asReq-F.asReq)>1e-9||Math.abs(inp.asProv-F.asProv)>1e-9) return {};
  const d=F.d, cb='Beam Capacity chapter, '+(d.links&&d.links.flex?'Flexure, '+d.links.flex.name:'Flexure');
  if(k==='prov') return {note:'from Beam Capacity: tension steel '+(d.bars||'')+' of combination '+(d.ci+1)+' = '+fmt(d.asProv,3)+' in² rounded down; see '+cb};
  return {note:'from Beam Capacity: max(A_s,flex '+fmt(d.asFlex,3)+', A_s,min '+fmt(d.asMin,3)+') = '+fmt(d.asReq,3)+' in² rounded up, '
    +(d.gov==='flexure'?'flexure governs':'minimum governs')+' (A_s,flex = A_s,prov·|M_u|/φM_n; A_s,min per '+d.min.ref+'); see '+cb
    +(d.gov==='flexure'?'':(d.code==='ACI'?' and Detailing, Minimum flexural reinforcement':' and Serviceability, Minimum flexural reinforcement'))};
}
```
- **Problem:** A_s,req / A_s,prov had to be copied by hand from the Beam Capacity tab (A_s,min from the Detailing card, A_s from the layers).
- **Governing provision:** none changed. ACI 318-19 25.4.10 / AASHTO LRFD 10th Ed. 5.10.8.2.1c (the excess factor, unchanged), ACI 318-19 9.6.1.2 and AASHTO LRFD 10th Ed. 5.6.3.3 (A_s,min, values as Beam Capacity already computes them).
- **Check case (default projects, ACI 318-19):** Beam Capacity default: b_w = 12 in, h = 18 in, cover 2.0 in, #4 stirrups, 3 #5 bottom, f′c = 4000 psi, f_y = 60 ksi, all M_u = 0 (φM_n = 62.6 k-ft). d = 18 − 2.0 − 0.5 − 0.625/2 = 15.1875 in; A_s,min = max(3√4000/60000 × 12 × 15.1875, 200/60000 × 12 × 15.1875) = max(0.576, 0.608) = 0.608 in²; A_s,flex = 0.93 × 0/62.6 = 0; A_s,req = 0.608 → **0.61 in²** (minimum governs); A_s,prov = 3 × 0.31 = **0.93 in²**; ratio 0.61/0.93 = **0.656**; bar #8 → #5. With "Apply excess-reinforcement reduction" ticked the tool's factor is 0.6559 (= 0.61/0.93), computed as before. AASHTO, M_u = 40 k-ft on combination 1: φM_n = 62.59 k-ft, M_cr = 0.67 × 1.6 × 25.92 = 27.79 k-ft, 1.33 M_u = 53.2 k-ft; A_s,flex = 0.93 × 40/62.59 = 0.594, A_s,min = 0.93 × 27.79/62.59 = 0.413 → A_s,req = 0.594 → 0.60 in² (flexure governs), ratio 0.645. Beam Capacity with no combinations (blocker "Loads"): nothing changed, note "Nothing was changed: Beam Capacity has 1 blocker (Loads) and no results."
- **How verified:** headless dump of the visible text and every input value of every input and output tab of the suite's three frames, the suite Report and the standalone ACI Rebar tool, origin/main vs branch (55 views): identical except the "From Beam Capacity" button on the Development & Splice Tension input tab; 0 console errors. Headless click test: the values above, the note, "Edited since" after typing, "Beam Capacity has changed since" after a Beam Capacity change, the AASHTO case, the no-result case, a "Worked in" link opening Beam Capacity · Detailing, and the Report step notes. `node tests/check-syntax.mjs`: all pass. `node tests/smoke/phone-layout.mjs --tool cbc,aci`: all passed. `node tests/smoke/project-library.mjs`: ALL PASS. Screenshots at 1600 and 390 px.
- **Saved data:** no key or format changed. The filled values are saved as ordinary inputs; the source note is not stored (session only).
- **Other copies:** `ACI Rebar Development Length.html` (the same Development & Splice code; the button never shows there: it appears only after a `sharedInputs` message from a parent page, and the standalone has none; listed in its fixlog as an intentional difference). CLAUDE.md §3.
- **Open items:** (1) A_s,flex is taken in proportion to the moment (A_s,prov · M_u/φM_n), slightly more than the exact steel needed; an exact inverse solve of φM_n(A_s) = M_u was not added (it would be a new calculation): engineer to say if wanted. (2) The Report notes name the Beam Capacity chapter, tab and card, not a § number.

## 2026-11-05 — PR: claude/cbc-dash-dev, PR #791: https://github.com/mlococo88/All-Structural/pull/791 (RBDC: check summary panel in the Development & Splice tab and in ACI Rebar Development Length.html, kept in step; display only, no result change)

### RBDC. Check summary panel replaces the dashboard box on screen   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 2, PR 3 of 3):** the check summary panel of CBDC (#788) and ASDC (#789) in the Development & Splice frame (`<iframe id="suite-frame-dev" srcdoc=…>` of `Concrete Beam Capacity.html`) and in the standalone `ACI Rebar Development Length.html`, kept in step (CLAUDE.md §3).
  - This tool has no Summary tab. Its summary is the "Summary Dashboard — Code Checks" box (`#dashboard`, `buildDashboard`). The panel lists those same checks and takes that box's place on screen. `#dashboard` is still written; it is hidden by the screen CSS.
- **Where (both copies; the same text unless noted):**
  - Markup:
    - `<aside id="rbrDashCol" aria-label="Check summary"></aside>` as the first child of `<div class="layout no-print">`.
    - In `<div class="card outputpanel">`, before `<div class="tabs" id="tabs">`, `<div id="rbrDashBox">`. Its header `#rbrDashHead` holds `#rbrDashTgl`, `<h2 id="rbrDashTtl">Check summary</h2>` and `#rbrDashCnt`; the list is `#rbrDash`.
  - `buildDashboard(inp,f)`: before, the function ended with `document.getElementById('dashboard').innerHTML = html;`. After, that line is followed by `rbrDashRender(checks,f);   // RBDC: …`.
  - CSS: at the end of the first `<style>` block, after `.warnbox{border-radius:0 4px 4px 0; color:#78350F;}` (anchor `/* RBDC (2026-11-05): check summary panel`). It includes `@media screen{#dashboard{display:none!important}}`.
    - Standalone only: inside the 1500 px rule, `.appwrap{max-width:1792px}` (1500 + 292). At 1792 px and wider, the input and output panels keep their old widths. The suite copy is full width already.
  - JS: a new block just before `function render(){` (anchor `const RBDC={key:'rebar_dashCollapsed_v1'`). The code is below.
- **What the lines are (no new calculation):** one line per entry of `buildDashboard`'s `checks`, in its order, with its label and value.
  - **Status:**
    - INFO for the lengths and the limits applied in the calculation (`info:true`);
    - PASS / FAIL from `ok`;
    - REVIEW where the old box said CHK with the value "verify", "unknown" or "spacing?". These are the Report's CHK rows (`rebarResultRows`): Class A with A_s,req not entered, K_tr spacing not entered, #3 transverse at f′c > 10 ksi, f_y > 75 ksi.
    - The old box showed every non-OK check as "CHK". The lap-splice "N/P", f′c out of range, Class A not eligible and K_tr < 0.5d_b now read FAIL, as in the Report.
  - **Short value:** the box's value. For FAIL / REVIEW it is the condition instead: "not permitted", "out of range", "not eligible", "A_s,req not entered", "K_tr < 0.5d_b", "spacing not entered" or "verify".
  - **Expanded line:** the label with its value, then the reference and "→ Tab · Card". The references are those of `rebarResultRows` and of the worked steps: ACI 318-19 25.4.2.4 for (c_b+K_tr)/d_b ≤ 2.5 and ψ_tψ_e ≤ 1.7; AASHTO 5.10.8.2.1b for λ_rlλ_cf ≤ 1.7; 5.10.8.2.1c for λ_rc.
  - **Click:** opens the card (`rebarGoto`). The f′c line, which has no card, opens the Tension tab.
  - **Header count:** "n NG", "n REVIEW" or "no NG".
- **Layout:** at ≥ 1500 px, `.layout` becomes `292px minmax(340px,1fr) 2fr` and the column scrolls on its own (« collapses it to 42 px). Below 1500 px the box sits above the output tabs, at most 42vh tall, with ▾ Hide checks / ▸ Show checks. On a phone it is above the output tabs.
- **Saved data:** one new per-browser UI key, `rebar_dashCollapsed_v1` ('1' = collapsed). The standalone tool and the suite's Development & Splice tab share it. It is not in either autosave (`rebar_aci_autosave_v1`, `rcsuite.rebar_autosave_v1`), the saved projects or the export. No existing key or format changed.
- **Report and printing:** unchanged. The panel and the hidden box are in `.layout.no-print`. The Report uses `rebarResultRows` and `rbrModel`, not `#dashboard`.
- **Check case:**
  - Default project: "no NG". It shows 5 INFO lengths (l_d 47.4 in, l_dh 23.9 in, l_dc 19.0 in, l_st 61.7 in, l_sc 30.0 in), "(c_b+K_tr)/d_b 1.50 INFO", "f′c within code range 4000 psi PASS" and "ψ_t·ψ_e 1.00 INFO". These match the old box.
  - Standalone, AASHTO, #14, f′c 12,000 psi, Class A: "1 NG 2 REVIEW". The lines are "Lap splice permitted (5.10.8.4.2a) not permitted FAIL", "Class A splice eligible A_s,req not entered REVIEW" and "#3 transverse @ 12 in (f′c > 10 ksi) verify REVIEW". The old box showed CHK for all three.
  - A click on the Class A line opens Tension Splice · Class A Eligibility Check.
- **How verified:**
  - Headless Chromium, origin/main (after #790) vs branch. The panel and `#dashboard` were hidden while the tab text was read.
  - Compared: the dev calculations (`readInputs`, `computeFactors`, `calcTension` … `calcCompSplice`, `rbrModel()`), every tab's text in both copies, the other two suite frames and the suite Report. All identical in 5 cases (default, AASHTO f_yt 100, ACI with torsion, excess reinforcement ACI and AASHTO), with 0 console errors.
  - `node tests/check-syntax.mjs`, `tests/smoke/phone-layout.mjs --tool cbc,aci` and `tests/smoke/project-library.mjs` pass.
  - Screenshots before and after at 1920 and 390 px, for both copies, looked at.
- **Other copies:** `Concrete Beam Capacity.html` (suite-frame-dev) and `ACI Rebar Development Length.html`. The same JS and CSS are in both, except the standalone's `.appwrap` width rule.
- **Open items:** the old box's heading named the code ("(ACI 318-19)" / "(AASHTO LRFD §5.10.8)"). The panel does not; the code is shown in Code & Material and on every worked card.

#### Code added (re-apply by hand)
CSS, end of the first `<style>` block (standalone: also `.appwrap{max-width:1792px}` as the first rule inside `@media screen and (min-width:1500px){`):
```css
/* RBDC (2026-11-05): check summary panel, as the Beam Capacity and ASD tabs of Concrete Beam Capacity.html (CBDC #788, ASDC #789)
   and Spread Footing / Light Pole. One line per check of the summary dashboard, collapsible; on screens >= 1500 px a 280 px left
   column that scrolls on its own; below that a compact grid above the output tabs. It replaces the dashboard box on screen
   (#dashboard is still written by buildDashboard, hidden). Screen only; the Report and printing are unchanged. */
#rbrDashCol{display:none}
@media print{#rbrDashCol,#rbrDashBox{display:none!important}}
@media screen{
  #dashboard{display:none!important}
  #rbrDashBox{flex:0 0 auto;font-family:var(--font-ui);padding:5px 14px 0;background:var(--slate-50);border-bottom:1px solid var(--line);
    max-height:42vh;overflow-y:auto}
  #rbrDashHead{display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap}
  #rbrDashTtl{margin:2px 0;font-family:var(--font-ui);font-size:9pt;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--navy-800)}
  #rbrDashTgl{margin:0;padding:1px 7px;font:8.5pt var(--font-ui);border:1px solid #CBD5E1;background:var(--slate-100);border-radius:4px;cursor:pointer;color:#334155}
  #rbrDashCnt{display:inline-flex;gap:4px;flex-wrap:wrap}
  #rbrDashCnt span{font-size:8pt;font-weight:700;padding:1px 5px;border:1px solid;border-radius:3px;white-space:nowrap}
  #rbrDashCnt .rbrdCf{color:#991B1B;background:#FEF2F2;border-color:var(--fail)}
  #rbrDashCnt .rbrdCw{color:#92400E;background:#FFFBEB;border-color:var(--warn)}
  #rbrDashCnt .rbrdCp{color:#065F46;background:#ECFDF5;border-color:var(--pass)}
  #rbrDashCnt .rbrdCn{color:#475569;background:var(--slate-100);border-color:#CBD5E1}
  body.rbrDashColl #rbrDash{display:none}
  #rbrDash{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:3px 6px;margin:4px 0 7px;align-items:start}
  #rbrDash .rbrdCh{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;column-gap:5px;padding:2px 5px 2px 2px;min-width:0;
    border:1px solid var(--line);border-left:4px solid var(--slate-400);border-radius:3px;background:#fff;font-size:8.5pt;line-height:1.35;cursor:pointer}
  #rbrDash .rbrdCh:hover{background:var(--slate-50)} #rbrDash .rbrdCh:focus-visible{outline:2px solid var(--blue-600);outline-offset:-1px}
  #rbrDash .rbrdCh.pass{border-left-color:var(--pass)} #rbrDash .rbrdCh.fail{border-left-color:var(--fail);background:#FEF2F2} #rbrDash .rbrdCh.warn{border-left-color:var(--warn);background:#FFFBEB}
  #rbrDash .rbrdCh .rbrdX{grid-row:1;grid-column:1;margin:0;padding:0 3px;border:none;background:transparent;font-size:9px;color:#334155;line-height:1.2;cursor:pointer}
  #rbrDash .rbrdCh .rbrdN{grid-row:1;grid-column:2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rbrDash .rbrdCh .rbrdR{grid-row:1;grid-column:3;white-space:nowrap;color:#334155;font-variant-numeric:tabular-nums}
  #rbrDash .rbrdCh .rbrdS{grid-row:1;grid-column:4;font-size:7.5pt;font-weight:700;white-space:nowrap}
  #rbrDash .rbrdCh.pass .rbrdS{color:var(--pass)} #rbrDash .rbrdCh.fail .rbrdS{color:var(--fail)} #rbrDash .rbrdCh.warn .rbrdS{color:var(--warn)} #rbrDash .rbrdCh.na .rbrdS{color:#64748b}
  #rbrDash .rbrdCh .rbrdV,#rbrDash .rbrdCh .rbrdDC,#rbrDash .rbrdCh .rbrdRef{grid-column:1/-1;display:none;padding-left:16px;overflow-wrap:anywhere}
  #rbrDash .rbrdCh .rbrdDC,#rbrDash .rbrdCh .rbrdRef{color:#475569;font-size:8pt} #rbrDash .rbrdCh .rbrdRef{font-style:italic}
  #rbrDash .rbrdCh.rbrdOpen .rbrdV,#rbrDash .rbrdCh.rbrdOpen .rbrdDC,#rbrDash .rbrdCh.rbrdOpen .rbrdRef{display:block}
  #rbrDash .rbrdCh.rbrdOpen .rbrdN{white-space:normal}
  .rbrdMsg{grid-column:1/-1;font-size:8.5pt;padding:5px 8px;border:1px solid var(--line);border-left:4px solid var(--fail);background:#FEF2F2;color:#7F1D1D;border-radius:3px}
}
@media screen and (min-width:1500px){
  body.rbrDashWide .layout{grid-template-columns:292px minmax(340px,1fr) 2fr}
  body.rbrDashWide #rbrDashCol{display:block;height:100%;overflow-y:auto;overflow-x:hidden;position:relative;
    padding:0 6px 24px;border:1px solid var(--line);border-radius:3px;background:var(--slate-50);overscroll-behavior:contain;font-family:var(--font-ui)}
  body.rbrDashWide #rbrDashBox{padding:0;border-bottom:0;max-height:none;overflow:visible;background:transparent}
  body.rbrDashWide #rbrDash{grid-template-columns:minmax(0,1fr)}
  body.rbrDashWide #rbrDashHead{position:sticky;top:0;z-index:3;background:var(--slate-50);padding:5px 0 4px}
  body.rbrDashWide.rbrDashColl .layout{grid-template-columns:42px minmax(340px,1fr) 2fr}
  body.rbrDashWide.rbrDashColl #rbrDashCol{padding:0}
  body.rbrDashWide.rbrDashColl #rbrDashHead{flex-direction:column;align-items:center}
  body.rbrDashWide.rbrDashColl #rbrDashTtl{writing-mode:vertical-rl;transform:rotate(180deg);margin:4px 0;white-space:nowrap}
  body.rbrDashWide.rbrDashColl #rbrDashCnt{flex-direction:column;align-items:center}
  body.rbrDashWide.rbrDashColl #rbrDashCnt span{font-size:7.5pt;padding:1px 2px;white-space:normal;text-align:center;width:36px}
  body.rbrDashWide #rbrDashCol::-webkit-scrollbar{width:7px}
  body.rbrDashWide #rbrDashCol::-webkit-scrollbar-thumb{background:#c2ccd6;border-radius:4px}
}
```
JS, before `function render(){`:
```js
/* RBDC (2026-11-05, engineer): check summary panel, as the Beam Capacity and ASD tabs of Concrete Beam Capacity.html (CBDC #788,
   ASDC #789) and Spread Footing / Light Pole. One line per check of the summary dashboard (buildDashboard's `checks`, the same
   values and states): expand button, name, a short value, status. Status: INFO for a length or a limit applied in the
   calculation; PASS / FAIL for a code check; REVIEW where the dashboard says "verify", "unknown" or "spacing?" (the Report's CHK).
   The short value is the dashboard's value; for a FAIL / REVIEW line, the condition. FAIL and REVIEW lines start expanded. A line
   click opens the card where it is worked (rebarGoto, the D11 links). No new calculation. The panel replaces the dashboard box
   on screen (#dashboard is still written, hidden).
   On screens >= 1500 px the box is moved into the left column #rbrDashCol; below that it sits above the output tabs.
   Collapse state: per-browser UI key rebar_dashCollapsed_v1 ('1' = collapsed, '0' or absent = open), shared by the standalone
   tool and the Development & Splice tab of Concrete Beam Capacity.html; not in the autosave, the saved projects or the export.
   The standalone tool and the Development & Splice tab carry this same block (CLAUDE.md §3). */
const RBDC={key:'rebar_dashCollapsed_v1',mq:window.matchMedia?window.matchMedia('screen and (min-width:1500px)'):null,open:new Map(),coll:false};
try{ RBDC.coll=localStorage.getItem(RBDC.key)==='1'; }catch(e){}
const RBDC_ST={pass:'PASS',fail:'FAIL',warn:'REVIEW',na:'INFO'};
/* name, card (REBAR_CARDS), reference and failing condition of each dashboard check, by the start of its label */
function rbrDashMeta(lbl,f,val){
  const A=f.AASHTO;
  const M=[
    ['Tension l_d',{card:'tLd',ref:A?'AASHTO 5.10.8.2.1a, Eq. 5.10.8.2.1a-1':'ACI 318-19 Eq. 25.4.2.4a, 25.4.2.1'}],
    ['Hook l_dh',{card:'hLdh',ref:A?'AASHTO 5.10.8.2.4a, Eq. 5.10.8.2.4a-1':'ACI 318-19 Eq. 25.4.3.1'}],
    ['Comp. l_dc',{card:'cLdc',ref:A?'AASHTO 5.10.8.2.2a':'ACI 318-19 25.4.9.2'}],
    ['Tension splice',{card:'tsLen',ref:A?'AASHTO 5.10.8.4.3a':'ACI 318-19 25.5.2'}],
    ['Comp. splice',{card:'csLen',ref:A?'AASHTO 5.10.8.4.5a':'ACI 318-19 25.5.5.1'}],
    ['λ_rc',{card:'tConfA',ref:'AASHTO 5.10.8.2.1c'}],
    ['(c_b+K_tr)/d_b',{card:'tConf',ref:'ACI 318-19 25.4.2.4'}],
    ["f'c within code range",{card:null,tab:'tension',ref:A?'AASHTO 5.10.8.2.1, C5.10.8.2.4':'ACI 318-19 25.4.1.4',cond:'out of range'}],
    ['λ_rl·λ_cf',{card:'tLd',ref:'AASHTO 5.10.8.2.1b'}],
    ['ψ_t·ψ_e',{card:'tLd',ref:'ACI 318-19 25.4.2.4'}],
    ['Class A splice eligible',{card:'tsClassA',ref:A?'AASHTO 5.10.8.4.3a':'ACI 318-19 25.5.2.1',cond:val==='unknown'?'A_s,req not entered':'not eligible'}],
    ['K_tr ≥ 0.5d_b',{card:'tConf',ref:'ACI 318-19 25.4.2.2',cond:val==='spacing?'?'spacing not entered':'K_tr < 0.5d_b'}],
    ['Lap splice permitted',{card:'tsLen',ref:lapRef(f),cond:'not permitted'}],
    ['#3 transverse',{card:'tLd',ref:'AASHTO 5.10.8.2.1, 5.10.8.4.3, 5.10.8.2.4b',cond:'verify'}],
    ['Transverse reinf.',{card:'tLd',ref:'AASHTO 5.10.8.2.1, 5.10.8.4, 5.10.8.2.4',cond:'verify'}]];
  const m=M.find(x=>lbl.indexOf(x[0])===0);
  return m?m[1]:{card:null,tab:'tension',ref:''};
}
function rbrDashGo(it){
  if(it.card) rebarGoto(it.card);
  else if(it.tab){ switchTab(it.tab); const tc=document.getElementById('tabcontent'); if(tc) tc.scrollTop=0; }
}
function rbrDashRender(checks,f){
  const box=document.getElementById('rbrDash'), cnt=document.getElementById('rbrDashCnt'); if(!box) return;
  box.innerHTML='';
  const n={fail:0,warn:0};
  const tmp=document.createElement('div');
  const txt=h=>{ tmp.innerHTML=String(h); return tmp.textContent; };
  (checks||[]).forEach(k=>{
    const val=txt(k.val), name=txt(k.lbl), m=rbrDashMeta(k.lbl,f,val);
    const st=k.info?'na':(k.ok?'pass':((val==='verify'||val==='unknown'||val==='spacing?')?'warn':'fail'));
    if(n[st]!=null) n[st]++;
    const short=(st==='fail'||st==='warn')&&m.cond?m.cond:val;
    const wh=m.card&&REBAR_CARDS[m.card]?'→ '+rebarCardTxt(m.card):(m.tab?'→ '+rebarTabName(m.tab):'');
    const c=document.createElement('div'); c.className='rbrdCh '+st; c.tabIndex=0; c.setAttribute('role','button');
    const add=(tag,cls,t)=>{ const e=document.createElement(tag); e.className=cls; e.textContent=t; c.appendChild(e); return e; };
    const x=add('button','rbrdX',''); x.type='button'; x.title='Show the value and the reference';
    add('span','rbrdN',name); add('span','rbrdR',short); add('span','rbrdS',RBDC_ST[st]);
    add('div','rbrdV',name+': '+val+(k.info?' (information)':''));
    add('div','rbrdRef',(m.ref||'')+(m.ref&&wh?' · ':'')+wh);
    c.title=name+': '+val+(m.ref?'\nReference: '+m.ref:'')+(wh?'\nClick: '+wh:'');
    const setOpen=o=>{ c.classList.toggle('rbrdOpen',o); x.setAttribute('aria-expanded',o?'true':'false'); x.textContent=o?'▾':'▸'; };
    setOpen(RBDC.open.has(name)?RBDC.open.get(name):(st==='fail'||st==='warn'));
    x.addEventListener('click',ev=>{ ev.preventDefault(); ev.stopPropagation(); const o=!c.classList.contains('rbrdOpen'); RBDC.open.set(name,o); setOpen(o); });
    const go=()=>rbrDashGo({card:m.card,tab:m.tab});
    c.addEventListener('click',go);
    c.addEventListener('keydown',ev=>{ if((ev.key==='Enter'||ev.key===' ')&&ev.target===c){ ev.preventDefault(); go(); } });
    box.appendChild(c);
  });
  if(cnt) cnt.innerHTML=(n.fail?'<span class="rbrdCf">'+n.fail+' NG</span>':'')+(n.warn?'<span class="rbrdCw">'+n.warn+' REVIEW</span>':'')
    +(!n.fail&&!n.warn?'<span class="rbrdCp">no NG</span>':'');
}
function rbrDashPlace(){
  const box=document.getElementById('rbrDashBox'), col=document.getElementById('rbrDashCol'), op=document.querySelector('.outputpanel'), tabs=document.getElementById('tabs');
  if(!box||!col||!op) return;
  const wide=!!(RBDC.mq&&RBDC.mq.matches);
  document.body.classList.toggle('rbrDashWide',wide);
  if(wide){ if(box.parentNode!==col) col.appendChild(box); }
  else if(box.parentNode!==op) op.insertBefore(box,tabs||op.firstChild);
  rbrDashColl(RBDC.coll,false);
}
function rbrDashColl(v,save){
  RBDC.coll=!!v; document.body.classList.toggle('rbrDashColl',RBDC.coll);
  const t=document.getElementById('rbrDashTgl'), wide=document.body.classList.contains('rbrDashWide');
  if(t){ t.setAttribute('aria-expanded',RBDC.coll?'false':'true');
    t.innerHTML=wide?(RBDC.coll?'&raquo;':'&laquo;'):(RBDC.coll?'&#9656; Show checks':'&#9662; Hide checks');
    t.title=(RBDC.coll?'Show':'Hide')+' the check list (remembered in this browser)'; }
  if(save){ try{ localStorage.setItem(RBDC.key,RBDC.coll?'1':'0'); }catch(e){} }
}
(function(){
  const t=document.getElementById('rbrDashTgl'); if(t) t.addEventListener('click',()=>rbrDashColl(!RBDC.coll,true));
  if(RBDC.mq){ if(RBDC.mq.addEventListener) RBDC.mq.addEventListener('change',rbrDashPlace); else if(RBDC.mq.addListener) RBDC.mq.addListener(rbrDashPlace); }
  rbrDashPlace();
})();
```

## 2026-11-05 — PR: claude/cbc-p2-display, PR #792: https://github.com/mlococo88/All-Structural/pull/792 (CBRL: a failing Detailing "Comparison" line prints the relation the values satisfy; RBDT: the Development & Splice check summary title names the code; display only, no result change)

### CBRL. Detailing "Comparison" line and Report step: the actual relation   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 2 follow-up; seen in CBDC #788):** on a failing Detailing card the "Comparison" line printed the required relation with the numbers, e.g. "provided ≤ required / 6.000 ≤ 5.250 in" for the default project's torsion stirrup spacing. It should print the relation the numbers satisfy ("6.000 > 5.250 in"), the same way on every Detailing card and in the Report.
- **Where (Beam Capacity srcdoc page, `<iframe id="suite-frame-capacity" srcdoc=…>`):**
  - New helper `cbcDetRel(d)` just before `function detailing(F,sh,neg,govMu,Vu,tor){` (anchor `/* CBRL (2026-11-05, engineer)`):
    ```js
    function cbcDetRel(d){
      if(d.ok) return d.cmp;
      if(d.cmp==="\\le"&&d.have>d.need) return "\\gt";
      if(d.cmp==="\\ge"&&d.have<d.need) return "\\lt";
      return d.cmp;
    }
    ```
  - `buildDetailTab`, the "Comparison" `eqBlock`, second line. Before: ``…(d.unit===""?5:3))} ${d.cmp} ${fmt(d.need…``. After: ``…(d.unit===""?5:3))} ${cbcDetRel(d)} ${fmt(d.need…``. The first line ("provided ≤ required" / "provided ≥ required") still states the requirement.
  - `cbcRptModel`, section 7 Detailing, the worked step `d.id+'.cmp'`. Before: `sub:fmt(d.have,dp)+' '+d.cmp+' '+fmt(d.need,dp),`. After: `sub:fmt(d.have,dp)+' '+cbcDetRel(d)+' '+fmt(d.need,dp),`.
- **Logic:** a passing check prints the required relation as before (unchanged text). A failing check prints `\gt` (for a ≤ limit) or `\lt` (for a ≥ minimum) when the numbers violate it. If a check fails while its two numbers satisfy the relation (none known today), the required relation is kept. `\gt` / `\lt` are in the `shared/steps.js` TeX subset and in KaTeX. Status, D/C and every result are untouched (`d.ok` still decides).
- **Check case:** default project (ACI): card 7 "Maximum closed-stirrup spacing for torsion": before "6.000 ≤ 5.250 in", after "6.000 > 5.250 in" (s = 6 in, s_max = min(p_h/8, 12) = min(42/8, 12) = 5.25 in, FAIL). Card 9 "Longitudinal torsion steel to develop T_u": before "0.000 ≥ 0.878 in²", after "0.000 < 0.878 in²". Passing cards (e.g. card 8 "0.000 ≥ 0.000 in²") unchanged. AASHTO, f_yt 100, M_u 120 / V_u 60 / T_u 5: "Clear cover" before "2.000 ≥ 2.500", after "2.000 < 2.500 in".
- **How verified:** headless Chromium, origin/main vs branch, 5 cases (default, AASHTO f_yt 100, ACI with torsion, excess reinforcement ACI / AASHTO): `computeAll()`, `allChecks()` identical; `cbcRptModel()` differs only in the `.cmp` steps' `sub` of failing checks; tab text differs only on the Detailing tab lines above. Screenshot of card 7 looked at.

### RBDT. Development & Splice check summary title names the code   [display only]
- **Engineer request:** the panel title (RBDC #791, "Check summary") names the code, following the code mode, as the old dashboard heading did (RBDC open item).
- **Where (Development & Splice srcdoc page and `ACI Rebar Development Length.html`, the same text):** `rbrDashRender(checks,f)`, after `box.innerHTML='';`, added:
  ```js
  /* RBDT (2026-11-05): the panel title names the code of the calculation, as the old dashboard heading did */
  const tt=document.getElementById('rbrDashTtl'); if(tt) tt.textContent='Checks — '+(f&&f.AASHTO?'AASHTO LRFD 10th Ed. §5.10.8':'ACI 318-19');
  ```
- **Check case:** default (ACI) "CHECKS — ACI 318-19" (upper case by the existing CSS); Code = AASHTO: "CHECKS — AASHTO LRFD 10TH ED. §5.10.8". The markup's initial text "Check summary" is replaced at the first render.
- **How verified:** as CBRL; the only text differences in both copies are the title. Screenshots at 1600 px (column) and 1100 px (above the tabs) looked at.
- **Other copies:** `ACI Rebar Development Length.html` (same edit, logged there).
- **Tests:** `node tests/check-syntax.mjs`, `node tests/smoke/phone-layout.mjs --tool cbc,aci`, `node tests/smoke/project-library.mjs` pass.

## 2026-11-05 — PR: claude/cbc-report-order, PR #793: https://github.com/mlococo88/All-Structural/pull/793 (CBRO: the suite Report in the design order, a suite-wide "Summary of results" first, section numbers independent of the Include boxes; display only, no result change)

### CBRO. Report order and Summary of results   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 4 of the concrete beam suite update):** the Spread Footing Report structure (SFRO #778, SFRF #779) in the suite Report: a suite-wide "Summary of results" first, covering the checks of all three chapters with links; each chapter in design order; numbering that does not move with the Include boxes.
- **Where:** the suite shell only (no srcdoc frame changed). New block before `  function model(){` (anchor `/* ---------- CBRO (2026-11-05`): `CBRO_ORD`, `CBRO_TTL`, `cbroOrder(M)`, `CBRO_ST`, `cbroSum()`, `cbroKeys(M)`. In `model()`:
  - Before: `    rxRest(M);   /* CBRX: what the retired print reports printed and the chapters lack */` / `    return M;`
  - After: the same, with `    cbroOrder(M);   /* CBRO: design order, the suite's Summary of results first, numbering independent of the Include boxes */` between them.
  `cbroOrder` runs after `rxRest`, so the "As printed" copies are made exactly as before; it only moves sections and adds the Summary and the one-line sections. `shared/report.js` renumbers every section and regenerates every "see §x.y" from the keys.
- **Summary of results (§1):** one subsection per chapter, one line per line of that tab's check summary panel, with the panel's name, short value (D/C, RF, length, or the condition not met), status and reference:
  - Beam Capacity: `cbcDashItems()` (CBDC #788), zipped with `allChecks()` for the combination; the Detail column is the panel's expanded text (provided vs limit, governing combination, the D/C where the status comes from a condition). With an input blocker the panel's message ("Input invalid: output withheld …") replaces the table.
  - ASD Beam Calcs: `asdDashItems()` (ASDC #789): the rating levels and the REVIEW notices.
  - Development & Splice: the lines of `#rbrDash` as shown (RBDC #791; read from the panel because its checks are local to `buildDashboard`; the standalone ACI Rebar tool is untouched), `rbrDashMeta()` for the card.
  - The last column links to the step where the check is worked: Beam Capacity `fx<i>/DCR`, `sh<i>/DCRs` or `sh<i>/DCR`, `tq<i>/size|combVT|DCR`, `sv/minr`, `dt/<id>.cmp` (the keys the chapter's own Summary of checks uses); ASD `an/inv.RF` / `an/op.RF`; Development & Splice the length step (`td/ld`, `hk/ldh`, `cd/ldc`, `ts/lst`, `cs/lsc`, `ts/clsA`, `td/ktrHS`) or the limit's step (`td/cbKtr`, `td/psiTE`, `td/rlcf`). `cbroKeys` takes the first key found in the report; else an omitted combination's note (`omit-<scope>`); else the tab's section (key `cbro:<chapter>:<tab>`).
  - A count line per chapter ("n NG", "REVIEW") and one for the suite, as the panels' header counts.
- **New order (default project):**

  | Main | Branch |
  |---|---|
  | A. 1 Inputs · 2 Summary of checks · 3 Flexure · 4 Shear · 5 Torsion · 6 Serviceability · 7 Detailing · 8 Validation notices | 1 Summary of results · A. 2 Inputs · 3 Validation notices · 4 Flexure · 5 Shear · 6 Torsion · 7 Serviceability · 8 Detailing · 9 Summary of checks |
  | B. 9 Inputs · 10 Summary & Rating · 11 Analysis and rating | B. 10 Inputs · 11 Analysis and rating · 12 Summary & Rating |
  | C. 12 Project and inputs (12.3 Summary of results) · 13–17 the five lengths · 18 Bar development schedule | C. 13 Project and inputs · 14–18 the five lengths · 19 Bar development schedule · 20 Summary of results (20.1 "Development and splice lengths and code checks", the former 12.3) |
  | D. 19 References | D. 21 References |

- **Numbering independent of the Include boxes:** a Beam Capacity or ASD tab whose Include box is off keeps its section, with one line: "Not included in this report: the Include box “…” on the report bar is off. On screen: … tab" (link). A tab that is on but adds nothing (no validation notices; an ASD Summary & Rating with nothing new) keeps a one-line section too. Before, those sections were left out and every later number moved. Torsion is a section only when the project has torsion (ACI), as before (an input, not an Include box).
- **Decisions (pending engineer review):**
  - The chapters' own summaries (Beam Capacity "Summary of checks", ASD "Summary & Rating", Development & Splice "Summary of results") are kept, at the end of their chapter, after the checks they summarize. They hold the per-combination tables and the 3-decimal D/C; the suite Summary at the front follows the panels. Moving them to the front of each chapter, or dropping them, is a one-line change in `CBRO_ORD`.
  - "Validation notices" (method choices, mandatory limits, disclosed conservatism) moved next to the inputs as the basis of the calculation, as Spread Footing's "Assumptions and warnings".
  - The Summary has no chapter letter: it is front matter for the three chapters.
  - Condition texts are the panels' own ("s > s_max (torsion)", "A_ℓ < A_ℓ,req"), not re-typeset.
- **Renamed:** Development & Splice "Summary of results" subsection → section "Summary of results" with the subsection "Development and splice lengths and code checks". Nothing removed.
- **Table-copy corruption (rowspan / colspan, as SFIE #781):** none of the shell or the three frames uses `rowspan` / `colspan` (searched), so the copier `rxWalk` cannot drop a merged cell. Nothing to fix.
- **How verified (headless Chromium, origin/main 3a00e90 vs the branch; KaTeX 0.16.9, Plotly 2.27, three r128 from tests/libs):**
  - 5 cases: default; c2 (title block with quotes, A_ℓ 1.2 in², three combinations, Validation and Combination 2 deselected; ASD negative moment; Development & Splice AASHTO #11, f′c 12 ksi, hook, excess reinforcement); c3 (AASHTO tee, f_y 80 ksi; ASD inventory and operating); off (Input Echo, Validation, Flexure, Summary & Dashboard and Combination 1 off; ASD Summary & Rating and Analysis off); bad (b_w blank, input blocker).
  - Beam Capacity `CC`, ASD `CC` and the Development & Splice results (JSON): identical. localStorage identical before the Report, and unchanged by showing and printing it.
  - Report text (screen `SharedReport.text` and the print box): every line of main is present in the branch apart from § / section numbers and the renamed subsection title. Added: the Summary of results and the one-line sections.
  - 0 unresolved references, 0 duplicate keys, 0 console errors in every case.
  - Printed PDF of the default project (42 Letter pages, main 41) looked at: contents, the Summary on page 3 with "see §x.y" in the last column.
  - `node tests/check-syntax.mjs "Concrete Beam Capacity.html"`, `node tests/engine/run.mjs report steps steps-groups report-wiring` (14 passed), `node tests/smoke/phone-layout.mjs --tool cbc` (all passed).
- **Saved data:** none read or written by the new code; no key or format change.
- **Governing provision:** none changed (no formula, factor, unit or code reference).
- **Other copies:** none (shell code). The Development & Splice frame and "ACI Rebar Development Length.html" are unchanged.
- **Open item (seen, not changed):** with an input blocker (b_w blank) the Beam Capacity panel says "Input invalid: output withheld" while the Beam Capacity chapter still prints the last results (as on main). The Summary follows the panel.

#### Code added (re-apply by hand)
```js
  /* ---------- CBRO (2026-11-05, Phase 4 of the concrete beam suite update): the Report in the design order, with a suite-wide
     "Summary of results" first (the Spread Footing Report's order, SFRO #778 / SFRF #779). Display only: sections are moved and
     the check lines are read from the tabs' own check summary panels; nothing is computed here.
     Order: 1 Summary of results · A. Beam Capacity: Inputs, Validation notices (the basis), Flexure, Shear, Torsion,
     Serviceability, Detailing, Summary of checks · B. ASD Beam Calcs: Inputs, Analysis and rating, Summary & Rating ·
     C. Development & Splice: Project and inputs, the five lengths, Bar development schedule, Summary of results · D. References.
     A section whose Include box is off (or that has nothing to show for this project) stays as a one-line section, so the
     section numbers do not move with the Include boxes. Every section of a tab gets the key cbro:<chapter>:<tab>. ---------- */
  var CBRO_ORD={cap:['tabInputEcho','tabValid','tabFlex','tabShear','tabTor','tabServ','tabDetail','tabSummary'],asd:['tabInputEcho','tabAnalysis','tabSummary']};
  var CBRO_TTL={cap:{tabInputEcho:'Inputs',tabValid:'Validation notices',tabFlex:'Flexure',tabShear:'Shear',tabTor:'Torsion',tabServ:'Serviceability',tabDetail:'Detailing',tabSummary:'Summary of checks'},
    asd:{tabInputEcho:'Inputs',tabAnalysis:'Analysis and rating',tabSummary:'Summary & Rating'}};
  function cbroOrder(M){
    var G={cap:[],asd:[],dev:[],ref:[]}, part={};
    M.sections.forEach(function(s){ var g=G[s._ch]?s._ch:'ref'; if(s.part&&!part[g]) part[g]=s.part; G[g].push(s); });
    ['cap','asd'].forEach(function(id){
      var g=G[id]; if(!g.some(function(s){ return s._tab; })) return;   /* a chapter that could not be built: as it is */
      var c=RXCH.filter(function(q){ return q.id===id; })[0], b=rxFn(c,'Boxes'), sl=rxFn(c,'Sel'), B=null, Sl=null;
      try{ B=b?b():null; Sl=sl?sl():null; }catch(e){}
      var lab={}; ((B&&B.tabs)||[]).forEach(function(t){ lab[t[0]]=t[1]; });
      var res=[];
      CBRO_ORD[id].forEach(function(t){
        var hit=g.filter(function(s){ return s._tab===t; });
        if(hit.length){ res=res.concat(hit); return; }
        if(!lab[t]) return;   /* not a tab of this project (e.g. Torsion when torsion is off) */
        var off=!!(Sl&&Sl.tabs&&Sl.tabs[t]===false), link='[[tab:'+id+'/'+t+'|On screen: '+lab[t]+' tab]]';
        res.push({title:CBRO_TTL[id][t],_ch:id,_tab:t,_stub:true,subs:[],
          note:off?'Not included in this report: the Include box “'+lab[t]+'” on the report bar is off. '+link
            :(t==='tabValid'?'No validation notices for this project. ':'The '+lab[t]+' tab adds nothing to the other sections of this chapter for this project. ')+link});
      });
      g.forEach(function(s){ if(res.indexOf(s)<0) res.push(s); });
      G[id]=res;
    });
    /* Development & Splice: its Summary of results (a subsection of "Project and inputs") becomes the last section of the chapter */
    var pi=G.dev.filter(function(s){ return s.title==='Project and inputs'; })[0], k=-1;
    if(pi) pi.subs.forEach(function(q,i){ if(k<0&&q.title==='Summary of results') k=i; });
    if(k>=0){ var q=pi.subs.splice(k,1)[0]; q.title='Development and splice lengths and code checks'; G.dev.push({title:'Summary of results',_ch:'dev',_tab:'sum',subs:[q]}); }
    var DT={'Project and inputs':'inputs','Tension development':'tension','Standard hook':'hook','Compression development':'compression','Tension lap splice':'tsplice','Compression lap splice':'csplice','Bar development schedule':'batch'};
    G.dev.forEach(function(s){ if(!s._tab&&DT[s.title]) s._tab=DT[s.title]; });
    ['cap','asd','dev','ref'].forEach(function(g){ G[g].forEach(function(s,i){ s.part=i===0?part[g]:undefined; if(s._tab&&g!=='ref') s.key='cbro:'+g+':'+s._tab; }); });
    M.sections=[cbroSum()].concat(G.cap,G.asd,G.dev,G.ref);
    cbroKeys(M);
  }
  /* the suite-wide Summary of results: one line per check of each tab's check summary panel (Beam Capacity CBDC #788
     cbcDashItems, ASD Beam Calcs ASDC #789 asdDashItems, Development & Splice RBDC #791 #rbrDash lines), the same name, short
     value (the D/C, the RF, the length, or the condition not met), status and reference; the last column links to the step
     where the check is worked (resolved in cbroKeys, else the tab's section). */
  var CBRO_ST={pass:['PASS','ok'],fail:['FAIL','ng'],na:['N/A','na'],warn:['REVIEW','hi'],info:['INFO','na']};
  function cbroSum(){
    var subs=[], tot=[];
    var head=['Check','Result','Status','Detail','Reference (worked in)'];
    var row=function(name,short,st,detail,ref,keys){ var x=CBRO_ST[st]||CBRO_ST.na;
      return [name,{t:short||'—',n:/^[−\-\d.,\s]*$|^(D\/C|RF) /.test(short||'')||undefined},{t:x[0],cls:x[1]},detail||'',{t:ref||'—',_k:keys}]; };
    var count=function(rows){ var f=0,w=0; rows.forEach(function(r){ if(r[2].t==='FAIL') f++; if(r[2].t==='REVIEW') w++; });
      return (f?f+' NG':'no NG')+(w?', '+w+' REVIEW':''); };
    var add=function(title,rows,msg,note){
      if(msg){ subs.push({title:title,items:[{type:'note',warn:true,text:msg}]}); tot.push(title+': '+msg.replace(/\.$/,'')); return; }
      var cn=count(rows); tot.push(title+': '+(rows.length?cn:'no checks'));
      subs.push({title:title,items:[{type:'note',text:rows.length?'Check summary: '+cn+' ('+rows.length+' lines).':'No checks.'}].concat(rows.length?[{type:'table',head:head,rows:rows}]:[]).concat(note?[{type:'note',text:note}]:[])});
    };
    /* A. Beam Capacity */
    (function(){ var w=win('capacity'), its=null, K=null, msg=null, rows=[];
      try{ var m=w.document.querySelector('#cbcDash .cbdMsg'); if(m) msg=m.textContent; else { its=w.cbcDashItems(); K=w.allChecks(); } }catch(e){ msg=null; its=null; }
      if(!msg&&!its) msg='No results: the Beam Capacity tab has not finished loading, or its inputs need correcting.';
      if(!msg) its.forEach(function(it,i){ var c=K[i]||{}, ks=[];
        if(!c.na&&c.ci!=null){ var ci=c.ci;
          if(c.tab==='tabFlex') ks=['fx'+ci+'/DCR'];
          else if(c.tab==='tabShear') ks=['sh'+ci+'/DCRs','sh'+ci+'/DCR'];
          else if(c.tab==='tabTor') ks=[/cross/i.test(c.label)?'tq'+ci+'/size':(/Combined/.test(c.label)?'tq'+ci+'/combVT':'tq'+ci+'/DCR')];
          else if(c.tab==='tabServ') ks=['sv/minr'];
          else if(c.tab==='tabDetail') ks=['dt/'+c.id+'.cmp']; }
        ks=ks.map(function(k){ return 'cap:'+k; });
        ks=ks.concat(ks.length?['cap:omit-'+ks[0].slice(4).split('/')[0]]:[],c.tab?['cbro:cap:'+c.tab]:[]);
        var det=it.text+(it.cond&&it.dc?'; '+it.dc+(it.within?' (the ratio is within its limit; the status comes from the condition)':''):'');
        rows.push(row(it.name,it.cond||it.dc,it.st,det,it.ref,ks)); });
      add('Beam Capacity',rows,msg?msg.replace('the output panel','the Beam Capacity tab’s output panel'):null,msg?null:'Result: the D/C, or, where a limit or condition is not met, that condition (its D/C is under Detail). Every load combination is enveloped; the tables by combination are in the Beam Capacity chapter ([[cbro:cap:tabSummary]]).');
    })();
    /* B. ASD Beam Calcs */
    (function(){ var w=win('asd'), its=null, rows=[], msg=null;
      try{ its=w.asdDashItems(); }catch(e){ its=null; }
      if(!its) msg='No results: the ASD Beam Calcs tab has not finished loading, or its inputs need correcting.';
      else its.forEach(function(it){ var ks=[];
        if(it.card==='anRF') ks=[/^Inventory/.test(it.name)?'asd:an/inv.RF':'asd:an/op.RF'];
        ks.push('cbro:asd:'+(it.tab||'tabAnalysis'));
        rows.push(row(it.name,it.short,it.st,it.text,it.ref,ks)); });
      add('ASD Beam Calcs',rows,msg,msg?null:'Result: the rating factor RF (PASS when RF ≥ 1.00), or the condition of a REVIEW notice.');
    })();
    /* C. Development & Splice: the lines of its check summary panel as shown (the dashboard's checks; RBDC) */
    (function(){ var w=win('dev'), rows=[], msg=null, f=null, CK={tLd:'td/ld',hLdh:'hk/ldh',cLdc:'cd/ldc',tsLen:'ts/lst',tsClassA:'ts/clsA',tConf:'td/ktrHS',csLen:'cs/lsc'};
      var CT={tLd:'tension',tConf:'tension',tConfA:'tension',hLdh:'hook',cLdc:'compression',tsLen:'tsplice',tsClassA:'tsplice',csLen:'csplice'};   /* card -> tab (REBAR_CARDS) */
      var NK=[['(c_b+K_tr)/d_b',['td/cbKtr']],['ψ_t·ψ_e',['td/psiTE']],['λ_rl·λ_cf',['td/rlcf']],['λ_rc',['td/lrc','td/ldcalc']],['K_tr ≥ 0.5d_b',['td/ktrHS','td/Ktr']]];   /* the step that works a limit line */
      try{ f=w.computeFactors(w.readInputs());
        [].slice.call(w.document.querySelectorAll('#rbrDash .rbrdCh')).forEach(function(c){
          var q=function(s){ var e=c.querySelector(s); return e?e.textContent:''; };
          var name=q('.rbrdN'), short=q('.rbrdR'), S=q('.rbrdS'), V=q('.rbrdV'), val=V.indexOf(name+': ')===0?V.slice(name.length+2).replace(/ \(information\)$/,''):V;
          var st={PASS:'pass',FAIL:'fail',REVIEW:'warn',INFO:'info'}[S]||'na', m=w.rbrDashMeta(name,f,val)||{}, ks=[];
          NK.forEach(function(x){ if(name.indexOf(x[0])===0) ks=ks.concat(x[1]); });
          if(m.card&&CK[m.card]) ks.push(CK[m.card]);
          ks=ks.map(function(k){ return 'dev:'+k; }).concat(['cbro:dev:'+(CT[m.card]||m.tab||'sum')]);
          rows.push(row(name,short,st,short!==val?val:'',m.ref,ks)); });
      }catch(e){ rows=[]; }
      if(!rows.length) msg='No results: the Development & Splice tab has not finished loading.';
      add('Development & Splice',rows,msg,msg?null:'INFO: a required length, or a code limit applied in the calculation (not a check). Lengths are required lengths: compare them with the lengths detailed.');
    })();
    return {title:'Summary of results',key:'cbro:sum',note:tot.join(' · ')+'.',subs:subs,_ch:'sum'};
  }
  /* each summary line links to the first of its keys found in the report (the step, else an omitted combination's note,
     else the tab's section); a line with none keeps its reference as plain text */
  function cbroKeys(M){
    var D=null; try{ D=SharedReport.build(M); }catch(e){ return; }
    M.sections[0].subs.forEach(function(q){ (q.items||[]).forEach(function(it){ if(it.type!=='table') return;
      it.rows.forEach(function(r){ var c=r[4]; if(!c||!c._k) return; var h=c._k.filter(function(k){ return D.index.has(k); })[0]; delete c._k; if(h) c.key=h; }); }); });
  }
```

   CBOV (2026-11-05): the figures of the overview at the start of the suite's Report (the shell's cbovSection): the
   cross-section of the Input Echo / Visuals tabs (svgSection, the governing sense of bending) and the stirrup elevation
   (svgElevation), each with a scale bar added below it (one scale across and up: CBOV.sec / CBOV.elev, recorded by those
   functions), and a snapshot of the Visuals tab's 3-D view (cbc3DScene, the same scene) rendered once more off screen at
   the view's start camera with every layer on. Display only; nothing is saved (the snapshot is cached in memory until
   the inputs change). The Include box is S.ui.rptOpts.ov (cbcRxSel / cbcRxSet; absent = on).
   ===================================================================== */
/* a scale bar under an svg string drawn at sc px per in, viewBox 0 0 W H: the box grows by 34 px */
function cbcOvBar(svg,d){
  if(!svg||!d||!(d.sc>0)) return svg;
  const want=d.W*0.22/d.sc, L=[1,2,3,4,6,12,18,24,36,48,60,96,120].filter(x=>x<=want).pop()||1, w=L*d.sc, x0=12, y=d.H+14;
  const lab=L%12===0?(L/12)+' ft ('+L+' in)':L+' in';
  let b='<g font-family="Arial,Helvetica,sans-serif" font-size="9" fill="#0F172A">';
  b+='<rect x="'+x0+'" y="'+y+'" width="'+(w/2)+'" height="5" fill="#0F172A"/><rect x="'+(x0+w/2)+'" y="'+y+'" width="'+(w/2)+'" height="5" fill="#fff" stroke="#0F172A" stroke-width="0.8"/>';
  b+='<rect x="'+x0+'" y="'+y+'" width="'+w+'" height="5" fill="none" stroke="#0F172A" stroke-width="0.8"/>';
  b+='<text x="'+x0+'" y="'+(y+15)+'">0</text><text x="'+(x0+w)+'" y="'+(y+15)+'" text-anchor="middle">'+lab+'</text>';
  b+='<text x="'+(x0+w+28)+'" y="'+(y+6)+'">scale bar: the drawing is to scale, the same scale across and up</text></g>';
  return svg.replace('viewBox="0 0 '+d.W+' '+d.H+'"','viewBox="0 0 '+d.W+' '+(d.H+34)+'"').replace(/<\/svg>\s*$/,b+'</svg>');
}
function cbcOvSnap3D(neg){
  if(!window.THREE) return {note:'three.js could not be loaded from its CDN, so the 3-D view is not included.'};
  const key=JSON.stringify([S.sec,S.layers,S.stir,S.cover,S.layerClear,neg]);
  if(CBOV.snapKey===key&&CBOV.snap) return CBOV.snap;
  let out, R=null;
  try{
    const cv=document.createElement('canvas'), W=1000, H=600;
    R=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true});
    R.setSize(W,H,false); R.setClearColor(0xffffff);
    const {scene,Lb}=cbc3DScene(neg,0.45,{}), h=S.sec.h;
    const cam=new THREE.PerspectiveCamera(40,W/H,1,4000), r=Math.max(Lb,h)*1.15, t=0.7, p=0.35;   /* the 3-D view's start angles (VIS3D defaults), closer than its start distance (1.7) so the beam fills the image */
    cam.position.set(r*Math.cos(p)*Math.sin(t), r*Math.sin(p), r*Math.cos(p)*Math.cos(t)); cam.lookAt(0,0,0);
    R.render(scene,cam);
    const url=cv.toDataURL('image/png');
    out=(url.length>6000)?{url,W,H,Lb}:{note:'the 3-D view rendered blank (WebGL not available in this browser), so it is not included.'};
  }catch(e){ out={note:'WebGL is not available in this browser, so the 3-D view is not included.'}; }
  finally{ try{ if(R){ R.dispose(); if(R.forceContextLoss) R.forceContextLoss(); } }catch(e){} }
  CBOV.snap=out; CBOV.snapKey=key; return out;
}
function cbcOvFigs(){
  if(!CC||!CC.combos||!CC.combos.length) return null;
  if(VALIDATION&&VALIDATION.blockers&&VALIDATION.blockers.length) return {blocked:true};   /* as the check summary panel: no drawing from invalid input */
  const neg=CC.govRow?CC.govRow.neg:false, P=S.sec;
  CBOV.sec=null; CBOV.elev=null;
  const sec=cbcOvBar(svgSection(neg),CBOV.sec), e=svgElevation(), elev=e?cbcOvBar(e,CBOV.elev):null;
  return {neg,tee:P.type==='tee',bw:P.bw,h:P.h,bf:P.bf,hf:P.hf,sec,elev,stir:!!S.stir.present,s:S.stir.s,snap:cbcOvSnap3D(neg),
    gov:CC.govRow?'Combination '+(CC.govRow.ci+1)+' ('+CC.govRow.name+')':''};
}
```
#### Code added — shell
```js
  /* ---------- CBOV (2026-11-05): "Overview of the beam", the Report's section 2, after the Summary of results (as Spread
     Footing SFOV #780): the cross-section with its reinforcement and dimensions, the stirrup elevation (each to scale, with a
     scale bar) and a snapshot of the Visuals tab's 3-D view, from the Beam Capacity tab (cbcOvFigs). Include box "Overview
     figures" on the report bar (the tab's S.ui.rptOpts.ov, default on); off, the section stays as one line, so the numbers
     after it do not move. Display only. ---------- */
  var CBOV_N=0;
  function cbovUniq(svg){   /* the copies get their own ids (marker / gradient references resolve inside the copy, also in print) */
    var n=++CBOV_N, ids=[]; String(svg).replace(/\sid="([^"]+)"/g,function(m,id){ ids.push(id); return m; });
    ids.forEach(function(id){ var e=id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      svg=svg.replace(new RegExp('id="'+e+'"','g'),'id="'+id+'-ov'+n+'"').replace(new RegExp('url\\(#'+e+'\\)','g'),'url(#'+id+'-ov'+n+')').replace(new RegExp('href="#'+e+'"','g'),'href="#'+id+'-ov'+n+'"'); });
    return svg;
  }
  function cbovSection(){
    var S0={title:'Overview of the beam',key:'cbov',_ch:'ov',subs:[]}, c=RXCH[0], sl=rxFn(c,'Sel'), on=true, w=win('capacity'), F=null;
    try{ on=!sl||sl().ov!==false; }catch(e){}
    if(!on){ S0.note='Not included in this report: the Include box “Overview figures” on the report bar is off.'; return S0; }
    try{ F=w&&typeof w.cbcOvFigs==='function'?w.cbcOvFigs():null; }catch(e){ F=null; }
    if(!F){ S0.note='No overview: the Beam Capacity tab has no results (it has not finished loading, or its inputs need correcting).'; return S0; }
    if(F.blocked){ S0.note='No overview: input invalid on the Beam Capacity tab (see its output panel), so the beam is not drawn.'; return S0; }
    var f2=function(x){ return (Math.round(x*100)/100).toFixed(2); };
    var dims='$b_{w}$ × h = '+f2(F.bw)+' × '+f2(F.h)+' in'+(F.tee?', $b_{f}$ × $h_{f}$ = '+f2(F.bf)+' × '+f2(F.hf)+' in (T-beam)':'');
    var sense=F.neg?'negative moment, top face in tension':'positive moment, bottom face in tension';
    S0.note='The beam as entered on the Beam Capacity tab, for orientation; the checks are worked in the chapters below.';
    S0.subs.push({title:'Cross-section',items:[{type:'figure',svg:cbovUniq(F.sec).replace('<svg ','<svg style="max-width:420px" '),caption:'Cross-section, '+dims+': reinforcement as entered, to scale (scale bar), for the governing sense of bending ('+sense+(F.gov?'; '+F.gov:'')+'). Dimensions in inches; d of each layer from the extreme compression fibre. Inputs: [[cbro:cap:tabInputEcho]]. [[tab:cap/tabInputEcho|On screen: Input Echo tab]]'}]});
    S0.subs.push({title:'Elevation',items:F.elev?[{type:'figure',svg:cbovUniq(F.elev),caption:'Elevation of a short run of the beam: closed stirrups at s = '+f2(F.s)+' in, to scale (scale bar); the green band is the permitted spacing range (s_max; Detailing: [[cbro:cap:tabDetail]]). [[tab:cap/tabInputEcho|On screen: Input Echo tab]]'}]
      :[{type:'note',text:'No elevation: '+(F.stir?'no results.':'the section has no stirrups (transverse reinforcement), so there is no stirrup layout to draw.')}]});
    var P=F.snap||{};
    S0.subs.push({title:'3-D view',items:P.url?[{type:'figure',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+P.W+' '+P.H+'"><image href="'+P.url+'" x="0" y="0" width="'+P.W+'" height="'+P.H+'"/></svg>',
        caption:'3-D view of the Visuals tab at its start angles (closer in): every layer on (concrete 45 % opaque, tension bars red, compression bars blue, stirrups grey). The length shown ('+Math.round(P.Lb)+' in) is illustrative: the tool checks a cross-section, not a span. [[tab:cap/tabVisuals|On screen: Visuals tab]]'}]
      :[{type:'note',text:'3-D view not included: '+(P.note||'it could not be rendered.')+' The cross-section above shows the same reinforcement to scale.'}]});
    return S0;
  }
```
=======
## 2026-11-05 — PR: claude/cbc-p3-inputs, PR #794: https://github.com/mlococo88/All-Structural/pull/794 (Phase 3 input layout: CBIE / ASIE required inputs marked, "Input error: no results" instead of NaN; RBCM inputs by code mode in Development & Splice; RBIE required inputs in Development & Splice; §6 links on the Visuals captions and the ASD "From Beam Capacity" table)   [behaviour change: when results are shown; no formula change]

Engineer request (2026-11-05, Phase 3 of the concrete beam suite update, display / workflow only). The edits to the Development & Splice frame are the same as in `ACI Rebar Development Length.html` (CLAUDE.md §3) and are logged in full in `fixlog/ACI Rebar Development Length.md` (RBCM, RBIE). Results are unchanged whenever the inputs are valid.

### CBIE. Beam Capacity frame: required inputs   [behaviour change: when results are shown]
- **Problem:** a blank number box is stored as 0 (`numIn`: `set(isNaN(v)?0:v)`). For f′c, f_y, f_yt and λ this was not a blocker. The tab showed results built on 0. Default section, M_u 60 / V_u 20:
  - f′c = 0: D/C = ∞ for shear and torsion, "9 NG";
  - f_y = 0: φM_n = 0;
  - f_yt = 0: combined V+T D/C = ∞;
  - λ = 0: V_c = 0.
  
  The browser console also reported NaN SVG coordinates. A blank b_w was a blocker, but the box was not marked, and the warning "h/b_w = — is unusually slender" was shown beside the blocker.
- **Where (Beam Capacity srcdoc page):**
  - `validate()`, after `if(bw<=0||h<=0) B.push({code:"Geometry",msg:"Beam width and depth must be positive."});`, four new blockers with code "Materials":
    ```js
    if(!(fc>0)) B.push({code:"Materials",msg:"Concrete strength f′c must be greater than 0."});
    if(!(fy>0)) B.push({code:"Materials",msg:"Yield strength f_y must be greater than 0."});
    if(!(S.mat.fyt>0)) B.push({code:"Materials",msg:"Transverse yield strength f_yt must be greater than 0."});
    if(!(S.mat.lambda>0)) B.push({code:"Materials",msg:"λ must be greater than 0 (1.0 for normal-weight concrete)."});
    ```
  - `validate()`: changed `if(h/bw>6) W.push({code:"Proportion",` to `if(bw>0&&h>0&&h/bw>6) W.push({code:"Proportion",`. This changes only the warning list while a geometry blocker stands.
  - `RCB_IN_BLOCK`: added `[b=>b.code==='Materials','inMat']`, so the Materials & Cover input tab gets the red dot.
  - `buildInput()`: before `rcbInputTabs(P);`, added `cbcInputMarks(P);`. New functions `cbcInputErrs()` and `cbcInputMarks(P)` follow `buildInput()` (anchor `/* CBIE (2026-11-05, engineer)`).
    - They check, field by field, the input blockers of `validate()`: b_w, h, b_f and h_f (T-beam), f′c, f_y, f_yt, λ, stirrup spacing s (stirrups present) and each layer depth d.
    - A failing box gets class `cbcInErr` and `aria-invalid`. Its reason goes in a `div.cbcInErrMsg` under the row (under the layer table for a layer depth).
    - `validate()` still decides whether results are withheld.
  - CSS, end of the first `<style>`: `#inputPanel input.cbcInErr{…}`, `.cbcInErrMsg{…}`, and `@media print{.cbcInErrMsg{display:none}}`.
  - `cbcDashRender()` (CBDC check summary panel), while blocked:
    - before: "Input invalid: output withheld. See the message in the output panel." with the count "input invalid";
    - after: "Input error: no results. <the blocker messages> Correct the marked inputs." with the count "input error".
  - Torsion input card note: "T_u is entered per load combination below." is now "… on the Loads tab." The combinations are on another input tab.
- **Check case:** default project, f′c = 0. Before: results shown with D/C = ∞, "9 NG". After: status "INPUT INVALID", output "Output withheld — Materials — Concrete strength f′c must be greater than 0.", panel "Input error: no results. …", f′c box outlined with "f′c must be greater than 0." under it, red dot on Materials & Cover. f_y, f_yt, λ = 0: the same, each with its own message. b_w = 0: the box is now marked "Web width b_w must be greater than 0." and the slender warning is gone. Valid inputs: no change.

### ASIE. ASD Beam Calcs frame: allowables required; §6 link back to Beam Capacity   [behaviour change: when results are shown]
- **Problem:** a blank allowable stress (f_c,inv, f_s,inv, f_c,op, f_s,op) was stored as 0. That gave M = 0 and a negative rating factor with no error. The "From Beam Capacity" table (d, A_s) did not link to the place where those values are worked (audit item 9).
- **Where (ASD srcdoc page):**
  - `asdInputErrors()` is renamed `asdInheritErrors()`, with the body unchanged (the inherited f′c, f_y, d and b checks).
  - New `asdAllowErrs()` checks the levels shown (`S.mode.inv`, `S.mode.op`): each allowable must be > 0.
  - New `asdInputMarks(b)`.
  - The new `asdInputErrors()` is `asdInheritErrors().concat(asdAllowErrs().map(x=>x[1]))`, so `compute()` returns `{errors}` for both kinds.
  - The "From Beam Capacity" card's error box now uses `asdInheritErrors()`. The Allowable Stresses card calls `asdInputMarks(b)` after the Recompute button: red outline plus `.asdInErrMsg`.
  - `asdInputTabMarks()` also marks `.asdInErrMsg`.
  - Messages:
    - output error box: "Correct the value in the Beam Capacity tab." or, for an allowable, "Correct the marked input on the Allowables tab.";
    - status chip tooltip: "No results: an input is blank or zero.";
    - check summary panel: "Input error: no results. <messages> …".
  - §6 link: in the suite (`window.parent!==window`), under the table there is a line "Worked in: d, A_s → Beam Capacity · Flexure · Section Flexural Capacity — Positive & Negative (f′c, f_y, b, h: Beam Capacity inputs)". A click posts `{type:'cbcGoto',tab:'tabFlex',card:'flexBoth'}` to the shell.
- **Shell:** the message filter `if(d.type==='cbcGoto' && e.source!==src('suite-frame-dev')) return;` also accepts the ASD frame: `… && e.source!==src('suite-frame-asd')) return;`. The shell then shows the Beam Capacity tab and relays the message as for the Development & Splice links (CBAR-1). The card `flexBoth` tabulates d and A_s for both senses.
- **Check case:** default project with f_s,op typed as 0. Before: RF_op from M_op = 0 (negative), no error. After: "Input error — no results. Operating steel allowable f_s,op must be greater than 0." in the output and the panel, the box marked, a red dot on Allowables, and the Report "Input error, no results: …". A click on the link opens Beam Capacity · Flexure with that card (checked headless: active suite tab "capacity", `S.ui.tab` "tabFlex").

### CBIE §6 links on the Visuals tab   [display only]
`cbcWorkedIn` lines added under the captions:
- Cross-section schematic: "d, A_s → Flexure · Combination k".
- Strain diagram: "c, ε_t, f_s → Flexure · Combination k". k is the combination chosen in the Visuals selector (`S.ui.detailCombo`).
- Stirrup elevation: "s_max → Detailing · Maximum stirrup spacing", or "… · Maximum closed-stirrup spacing for torsion" when `govSmaxInfo()` names torsion.
- D/C chart: "D/C → Summary · All Combinations × Limit States".

### Input placement review (all three frames)   [Decision (pending engineer review)]
- Reviewed each input tab at 1600 and 390 px. Units stay on their line in every frame. In Development & Splice the two wide optional boxes (bar c-c spacing, bend radius R) are 150 px on screens up to 600 px wide (RBIE CSS), so their label and unit no longer clip.
- Decision (pending engineer review): no input was moved between tabs.
  - Beam Capacity: Section / Materials & Cover / Reinforcement / Checks (torsion with A_ℓ, crack control) / Loads / Assumptions.
  - ASD: Mode & Section / Allowables / Loads.
  - Development & Splice: the development options sit together. Tension holds the factors, confinement and excess reinforcement; Hook & Comp. holds the hook and compression factors; Splices holds the splices.
  - Only two cross-references were corrected: the torsion note now points to the Loads tab, and the Splices hint now names "Excess Reinforcement panel (D2, Tension tab)".
- Decision (pending engineer review): the Beam Capacity Design Code stays in the header project grid, as in the ASD frame, rather than moving to an input tab. It governs every tab.
- Decision (pending engineer review): λ is blocked only at ≤ 0. A value above 1.0 or below 0.75 is still accepted as before. Should the code range (ACI Table 19.2.4.2, AASHTO 5.4.2.8) be a blocker?

### Saved data, verification
- **Saved data:** no key or format changed. The hidden inputs keep their values and are saved as before.
- **How verified:**
  - Headless Chromium, origin/main (after #793) vs branch, 5 cases (default, AASHTO f_yt 100, ACI with torsion, excess reinforcement ACI and AASHTO), for the suite and the standalone ACI Rebar tool:
    - `computeAll()`, `allChecks()`, `cbcRptModel()`, `asdRptModel()`, the Dev calculations and `rbrModel()` are identical;
    - the tab text differs only by the new "Worked in" lines;
    - 0 console errors.
  - The invalid cases above were probed headless. A suite Report with blocked inputs shows "No results" and no NaN.
  - `node tests/check-syntax.mjs`, `node tests/smoke/phone-layout.mjs --tool cbc,aci` and `node tests/smoke/project-library.mjs` pass.
  - Screenshots looked at: Dev Tension and Hook & Comp. tabs in ACI and AASHTO at 1600 and 390 px; the error states in all three frames; the Visuals captions; the ASD link.

## 2026-11-05 — PR: claude/cbc-report-overview, PR #795: https://github.com/mlococo88/All-Structural/pull/795 (CBOV: "Overview of the beam" at the start of the suite Report — cross-section, stirrup elevation, 3-D snapshot; Include box "Overview figures"; display only, no result change)

### CBOV. Overview figures   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 4 part 2):** an overview at the start of the Report, as Spread Footing SFOV #780. It shows the beam cross-section with reinforcement and dimensions, an elevation, and a 3-D snapshot of the existing 3-D view (with a fallback note when WebGL or three.js is not available). Include box "Overview figures", default on, saved like the other report options.
- **Placement:** §2 "Overview of the beam" (key `cbov`), after §1 Summary of results (CBRO #793) and before chapter A.
  - 2.1 Cross-section: the Input Echo / Visuals tab's `svgSection` for the governing sense of bending (`CC.govRow.neg`), with a scale bar.
  - 2.2 Elevation: `svgElevation` (stirrups at s, s_max band), with a scale bar. A section without stirrups gets a note instead.
  - 2.3 3-D view: a PNG snapshot. If three.js or WebGL is not available, a note replaces it.
- **Beam Capacity frame (`#suite-frame-capacity` srcdoc; decoded and re-encoded with CRLF kept):**
  - `svgSection`, before its `return s;`: `CBOV.sec={W,H,sc};` (the drawing scale in px/in). `svgElevation` the same with `CBOV.elev`. The drawings are unchanged.
  - `var CBOV=…` after `let VIS3D=…`.
  - `build3D`: the scene construction (lights, concrete, bars, stirrups) moved unchanged into the new `cbc3DScene(neg,opacity,mats)`. The only difference: the layer materials go to `mats` (`build3D` passes `VIS3D.layerMats`). `build3D` keeps its renderer, camera, controls and loop.
    - Before: `const scene=new THREE.Scene(); scene.add(…lights); const cam=…; if(VIS3D.r==null)…; /* groups */ … scene.add(gConc,gTen,gComp,gStir);`
    - After: `const cam=…; if(VIS3D.r==null)…; VIS3D.layerMats={}; const {scene,gConc,gTen,gComp,gStir,mConc}=cbc3DScene(neg,VIS3D.opacity,VIS3D.layerMats);`
  - `cbcRxSel`: `r.ov=!(o&&o.ov===false);`. `cbcRxSet`: kind `"ov"` sets `o.ov`, and "Select all" sets `o.ov=true`.
  - New `cbcOvBar`, `cbcOvSnap3D`, `cbcOvFigs` (before `function cbcRxHarvest(){`; code below).
    - With an input blocker, `cbcOvFigs` returns `{blocked:true}` and nothing is drawn, as the check panel.
    - The 3-D snapshot: a second WebGLRenderer (1000 × 600, `preserveDrawingBuffer`), the same scene, the view's start angles (θ 0.7, φ 0.35) at 1.15 × max(L, h) instead of 1.7 so the beam fills the image, every layer on, concrete 45 % opaque. The renderer is disposed after the render. The snapshot is cached until the section, bars, stirrups or cover change. A blank image (data URL under 6000 characters) or an exception gives the note.
- **Shell:** new `cbovUniq` (each copy's ids and `url(#…)` references get a suffix) and `cbovSection()`, before the Summary block. `cbroOrder`: `M.sections=[cbroSum(),cbovSection()].concat(…)`. `rxControls`: "Report: ☑ Overview figures" first on the report bar (`data-cbrx="cap|ov|"`).
- **Scale bars:** 1, 2, 3, 4, 6, 12 … in, about 22 % of the drawing width. Both drawings use one scale across and up (`svgSection`: `sc=min(…)` for both axes; `svgElevation` likewise). Default: section 6 in, elevation 1 ft. Checked on the PDF: the 6 in bar is half of the b_w = 12 in face.
- **Saved data:** new optional field `S.ui.rptOpts.ov` (boolean) of the Beam Capacity tab. It is written only by the Include box (and "Select all"), through `normRptOpts()` / `autosave()` like the other boxes, so it is kept in `rcbeam_v2_auto`, the saved projects and the JSON export. A save without the field reads as on (`o.ov===false` is the only "off"), so no migration is needed. No key or existing field changed.
- **Numbering:** with the box off, §2 stays as one line ("Not included in this report: …"), so §3 onward do not move.
- **How verified (headless Chromium, origin/main 77eb777 vs branch):**
  - Cases default, c2, c3, Include boxes off (with Overview off), input blocker, no stirrups / no torsion. In every case:
    - Beam Capacity `CC`, ASD `CC` and Development & Splice results identical;
    - localStorage identical and unchanged by the Report;
    - every line of main's Report text (screen and print) present;
    - added lines: the overview only;
    - 0 unresolved references, 0 console errors.
  - three.js blocked: the note replaces the 3-D figure, and the other figures remain.
  - Visuals tab: text identical to main; the 3-D canvas renders (884 × 380), with 2 layer materials for the highlight.
  - Include box: unticked → §2 one line, `rptOpts.ov=false` in `rcbeam_v2_auto`; after a reload the box stays off.
  - Printed PDF of the default project looked at (44 pages, main 42): p. 5 cross-section and elevation with scale bars, p. 6 the 3-D snapshot.
  - `check-syntax`, `run.mjs report steps steps-groups report-wiring` (14 passed), `phone-layout --tool cbc`, `project-library` pass.
- **Governing provision:** none. **Other copies:** none.

#### Code added — Beam Capacity frame
```js
/* CBOV (2026-11-05): the 3-D scene of the Visuals tab (concrete, longitudinal bars at their positions, closed stirrups at s),
   moved out of build3D unchanged so the Report's overview can render the same scene once more off screen (cbcOvSnap3D).
   mats: an object that receives each layer's material by layer index (build3D: VIS3D.layerMats, for the linked highlight). */
function cbc3DScene(neg,opacity,mats){
  const {bw,h,bf,hf,type}=S.sec, tee=type==='tee';
  const Lb=Math.max(4*h,48);                           /* illustrative length */
  const scene=new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff,0.75));
  const dl=new THREE.DirectionalLight(0xffffff,0.7); dl.position.set(60,120,90); scene.add(dl);
  /* groups */
  const gConc=new THREE.Group(),gTen=new THREE.Group(),gComp=new THREE.Group(),gStir=new THREE.Group();
  const mConc=new THREE.MeshLambertMaterial({color:0xcfcabb,transparent:true,opacity:opacity});
  const mStir=new THREE.MeshLambertMaterial({color:0x64748b});
  /* concrete: y measured up; section top at +h/2 */
  if(tee){
    const web=new THREE.Mesh(new THREE.BoxGeometry(bw,h-hf,Lb),mConc);
    web.position.y=-hf/2; gConc.add(web);
    const fl=new THREE.Mesh(new THREE.BoxGeometry(bf,hf,Lb),mConc);
    fl.position.y=(h-hf)/2; gConc.add(fl);
  } else gConc.add(new THREE.Mesh(new THREE.BoxGeometry(bw,h,Lb),mConc));
  /* longitudinal bars at physical positions */
  const G=layerGeom(neg);
  G.forEach(L=>{
    const geo=new THREE.CylinderGeometry(L.db/2,L.db/2,Lb,12);
    const mat=new THREE.MeshLambertMaterial({color:L.side==='T'?0xb91c1c:0x1d4ed8});
    mats[String(L.i)]=mat;
    barXs(L.n,L.db).forEach(x=>{
      const m=new THREE.Mesh(geo,mat);
      m.rotation.x=Math.PI/2;
      m.position.set(x,h/2-L.yTop,0);
      (L.side==='T'?gTen:gComp).add(m);
    });
  });
  /* stirrups: four thin box segments forming the closed hoop, at spacing s */
  if(S.stir.present){
    const cc=S.cover.cc, ds=stirDia();
    const sx=bw-2*cc-ds, sy=h-2*cc-ds, t=ds;
    const nS=Math.max(1,Math.floor(Lb/S.stir.s));
    for(let i=0;i<=nS;i++){
      const z=-Lb/2+ (Lb-(nS)*S.stir.s)/2 + i*S.stir.s;
      if(z>Lb/2) break;
      const hoop=new THREE.Group();
      const seg=(w,hh,px,py)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,hh,t),mStir);
        m.position.set(px,py,z); hoop.add(m); };
      seg(sx+t,t,0, sy/2); seg(sx+t,t,0,-sy/2);
      seg(t,sy+t,-sx/2,0); seg(t,sy+t, sx/2,0);
      gStir.add(hoop);
    }
  }
  scene.add(gConc,gTen,gComp,gStir);
  return {scene,gConc,gTen,gComp,gStir,mConc,Lb};
}
```
```js
/* ==============================================================
## 2026-11-05 — PR: claude/cbc-lambda-excess, PR #796: https://github.com/mlococo88/All-Structural/pull/796 (CBLM / RBLM: λ outside the code range is an input error; RBXS: A_s,req, A_s,prov and "From Beam Capacity" hidden while the excess box is unticked)   [behaviour change: when results are shown; no formula change]

Engineer request (2026-11-05, follow-up to the open questions of #794). The Development & Splice edits are the same as in `ACI Rebar Development Length.html` and are logged there in full (RBLM, RBXS).

### CBLM. Beam Capacity: λ within the code range   [behaviour change: when results are shown]   Decision (pending engineer review)
- **Ranges checked in the PDFs:**
  - ACI 318-19 19.2.4.1 (printed p. 357), Tables 19.2.4.1(a)/(b): λ from 0.75 to 1.0; 19.2.4.3: 1.0 for normalweight concrete.
  - AASHTO LRFD 10th Ed. 5.4.2.8 (p. 5-23): Eq. 5.4.2.8-1 (from f_ct) gives λ ≤ 1.0 with no lower bound; Eq. 5.4.2.8-2 (from w_c) gives 0.75 ≤ λ ≤ 1.0; λ = 1.0 for normal weight concrete.
  - Note: the coordinator's brief cited "Table 19.2.4.2"; 318-19 has Tables 19.2.4.1(a) and (b).
- **Where (Beam Capacity srcdoc page):**
  - `validate()`. Before: `if(!(S.mat.lambda>0)) B.push({code:"Materials",msg:"λ must be greater than 0 (1.0 for normal-weight concrete)."});` After: `if(!cbcLamOk()) B.push({code:"Materials",msg:cbcLamMsg()});`, with a CBLM comment.
  - `cbcInputErrs()`. Before: `if(!(M.lambda>0)) E.push(['lam','…']);` After: `if(!cbcLamOk()) E.push(['lam',cbcLamMsg()]);`.
  - New, before `function cbcInputMarks(P){`:
    ```js
    function cbcLamOk(){ const l=S.mat.lambda; return S.code==='ACI'?(l>=0.75&&l<=1.0):(l>0&&l<=1.0); }
    function cbcLamMsg(){ … }   // ACI: "between 0.75 and 1.0 (ACI 318-19 19.2.4.1, Tables 19.2.4.1(a)/(b); …)"; AASHTO: "greater than 0 and not more than 1.0 (AASHTO LRFD 10th Ed. 5.4.2.8; …)"
    ```
- **Check case:**

  | Code | λ | Before | After |
  |---|---|---|---|
  | ACI | 0.70 | results with λ = 0.70 | input error |
  | ACI | 1.10 | results with λ = 1.10 (unconservative) | input error |
  | ACI | 0.75, 0.85, 1.0 | results | unchanged |
  | AASHTO | 1.05 | results | input error |
  | AASHTO | 0 | input error | input error |
  | AASHTO | 0.6 (Eq. 5.4.2.8-1) | results | unchanged |
- **Decision (pending engineer review):** in AASHTO mode λ below 0.75 is accepted in Beam Capacity, where λ enters directly, because Eq. 5.4.2.8-1 permits it. Development & Splice still errors below 0.75 (see RBLM).

### RBLM / RBXS (Development & Splice frame)   Decision (pending engineer review)
See `fixlog/ACI Rebar Development Length.md`. The same edits are in `<iframe id="suite-frame-dev">`.

### Verification
- Headless Chromium, origin/main (after #794) vs branch, 5 cases (default, AASHTO f_yt 100, ACI with torsion, excess reinforcement ACI and AASHTO), suite and standalone: IDENTICAL (calculations, Report models, all tab text), 0 console errors.
- The cases above were probed headless.
- `check-syntax`, `phone-layout --tool cbc,aci` and `project-library` pass.
- Screenshots looked at: Tension input tab with the excess box on and off; the λ error state.

### Open item (raised, not changed)
- The Development & Splice λ hint cites "ACI Table 19.2.4.2" (should be 19.2.4.1(a)/(b)). It also says "AASHTO 5.4.2.8 … 0.75 ≤ λ ≤ 1.0", which is Eq. 5.4.2.8-2 only.
- ACI 318-19 19.2.4.1 says "except as required in Table 25.4.2.5", and that table's λ for development may be narrower than 0.75–1.0. Not checked here.
- Both are code-reference questions for the engineer (§4).

## 2026-11-05 — PR: claude/cbc-lambda-cite, PR #797: https://github.com/mlococo88/All-Structural/pull/797 (RBLC: λ citation corrected to ACI 318-19 19.2.4.1, Tables 19.2.4.1(a)/(b), and AASHTO 5.4.2.8 Eqs. -1 / -2 stated separately; Table 25.4.2.5 checked; text only, no result change)   [code reference (§4); no result change]

Applies to `ACI Rebar Development Length.html` and the Development & Splice frame (`suite-frame-dev`) of `Concrete Beam Capacity.html`, with the same five edits in each. No other "19.2.4.2" appears in `Concrete Beam Capacity.html`: the Beam Capacity and ASD frames and the shell have none.

### RBLC. λ citation   [text only]
- **Provision, checked in the PDF:** ACI 318-19 has no Table 19.2.4.2. Section 19.2.4.1 (printed p. 357) gives λ by Table 19.2.4.1(a) (from w_c) or Table 19.2.4.1(b) (from the aggregates), both 0.75 to 1.0. AASHTO LRFD 10th Ed. 5.4.2.8 (p. 5-23):
  - Eq. 5.4.2.8-1, λ = 4.7f_ct/√f′c ≤ 1.0 where f_ct is specified (no lower bound);
  - Eq. 5.4.2.8-2, 0.75 ≤ λ = 7.5w_c ≤ 1.0.
- **Before → after (anchor text):**
  1. `readInputs()` comment: `(ACI Table 19.2.4.2 / AASHTO 5.4.2.8); 0.75-1.0` → `(ACI 318-19 19.2.4.1, Tables 19.2.4.1(a)/(b) / AASHTO 5.4.2.8); 0.75-1.0`.
  2. `computeFactors()` comment: `limited to 0.75-1.0 (ACI 318-19 Table 19.2.4.2 / 19.2.4.1;` → `limited to 0.75-1.0 (ACI 318-19 19.2.4.1, Tables 19.2.4.1(a)/(b);`.
  3. λ input hint.
     - Before: `ACI Table 19.2.4.2: all-lightweight 0.75, sand-lightweight 0.85 (or 19.2.4.1 from w<sub>c</sub>). AASHTO 5.4.2.8: 4.7f<sub>ct</sub>/&radic;f'<sub>c</sub> or 7.5w<sub>c</sub>, 0.75 &le; &lambda; &le; 1.0.`
     - After: `ACI 318-19 19.2.4.1: Table 19.2.4.1(a) from the equilibrium density w<sub>c</sub>, or Table 19.2.4.1(b) from the aggregates (all-lightweight 0.75, sand-lightweight 0.85); 0.75 &le; &lambda; &le; 1.0. AASHTO 5.4.2.8: Eq. 5.4.2.8-1 &lambda; = 4.7f<sub>ct</sub>/&radic;f'<sub>c</sub> &le; 1.0 where f<sub>ct</sub> is specified, else Eq. 5.4.2.8-2 0.75 &le; &lambda; = 7.5w<sub>c</sub> &le; 1.0. This tool accepts 0.75 to 1.0.`
  4. `rebarRefs()` ACI row: `(inp.lightweight?"Table 19.2.4.2 (λ); ":"")` → `(inp.lightweight?"19.2.4.1, Tables 19.2.4.1(a)/(b) (λ); ":"")`.
  5. Report step `lam`: `ref:inp.lightweight?'ACI 318-19 Table 19.2.4.2':''` → `ref:inp.lightweight?'ACI 318-19 19.2.4.1, Tables 19.2.4.1(a)/(b)':''`.
- **Check case:** ACI, #8, lightweight, λ = 0.85:
  - l_d = 55.80 in before and after;
  - the Report reference changes from "ACI 318-19 Table 19.2.4.2" to "ACI 318-19 19.2.4.1, Tables 19.2.4.1(a)/(b)".
- **How verified:**
  - Headless Chromium, origin/main (after #796) vs branch: default and AASHTO excess cases IDENTICAL in the suite and the standalone tool.
  - The lightweight case above gives the same l_d, with only the reference text and the hint changed.
  - `check-syntax`, `phone-layout --tool cbc,aci` and `project-library` pass.

### Table 25.4.2.5 checked (open item for the engineer; calculation NOT changed)
- **ACI 318-19 tables (checked in the PDF):** each gives λ = 0.75 for lightweight concrete and 1.0 for normalweight concrete, with no intermediate value.
  - Table 25.4.2.5, straight bars in tension (printed p. 474, PDF p. 476);
  - Table 25.4.3.2, hooked bars (printed p. 475);
  - Table 25.4.9.3, compression (printed p. 487).
- **How this relates to 19.2.4:** 19.2.4.1 opens with "Except as required in Table 25.4.2.5". R25.4.2.5 says the development λ is the same for all types of lightweight concrete.
- **This differs from what the tool does.** In ACI mode the Development frame applies the entered λ from 0.75 to 1.0 to l_d, l_dh and l_dc (`computeFactors`: `lambda = inp.lightweight ? clamp(lwLambda, 0.75, 1.0) : 1.0`). Any λ above 0.75 for lightweight concrete gives a shorter, unconservative length.
- **Example:** #8, f′c 4000 psi, f_y 60 ksi, c_b 1.5 in, ψ = 1.0, λ = 0.85.
  - Tool: l_d = 47.43/0.85 = 55.80 in.
  - Table 25.4.2.5: l_d = 47.43/0.75 = 63.24 in.
  - The tool's length is about 12 % short.
- **AASHTO mode:** 5.10.8.2.1a uses λ of 5.4.2.8, so it is not affected by this ACI table.
- **Not changed (calculation, §4):** the engineer is to decide whether the ACI branch should force λ = 0.75 for lightweight concrete in development lengths.
## 2026-11-05 — PR: claude/cbc-report-figs, PR #798: https://github.com/mlococo88/All-Structural/pull/798 (CBRF: figures and tables found only on a tab moved into the section that works the check; the rest of the "As printed" tab copies moved to an appendix; display only, no result change)

### CBRF. Figures back in their sections, tab copies in an appendix   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 4 part 3; as Spread Footing SFRF #779):** inside each chapter, each figure and each table that appears nowhere else goes in the section that works its check. The "x.4 As printed" copies go to an appendix. Reference-only material goes to the appendix.
- **Where (suite shell only):**
  - `rxRest`: the copy's subsection is tagged.
    - Before: `if(items.length) sec.subs.push({title:'As printed: tables, equations, notes and figures',items:items});`
    - After: the same object with `_rx:{ch:c.id,tab:h.id,label:h.label}`.
  - `rxWalk` `push`: each item records its tab card (`it._card=card`).
  - `model()`: `cbrfMove(M);` after `cbroOrder(M);`.
  - New `CBRF_SUB` and `cbrfMove` (anchor `/* ---------- CBRF (2026-11-05`; code below).
- **Rule:**
  - Every figure of a copy moves, with the note that follows it on the same card (its caption line on the tab).
  - A copied table moves when one of its cells (or the caption) has a number, or a text of more than 15 normalized characters, that the Report outside the tab copies lacks. The comparison uses the same number roundings as `rxRest`. Tables are taken in report order, and a moved table's text counts as shown, so a second copy of the same table stays in the appendix.
  - **Targets:**
    - a "Combination k — …" card → that combination's subsection;
    - Input Echo "Section Schematic" (both figures) and "Reinforcement" → Inputs · Reinforcement; "Load Combinations" → Inputs · Load combinations;
    - Detailing "Detailing Checks" → Detailing checks (envelope);
    - otherwise → a new subsection "Figures and tables from the <tab> tab", before "Results — <tab>".
  - A moved item gets the heading "<card or figure caption> (<tab> tab)", and a figure caption gets " (<tab> tab)".
  - What is left of each copy (notes, equation lines, tables whose values the Report already shows) goes to "Appendix: the tabs as printed": part "Appendices", after the References, one subsection per tab (key `cbrf:ap:<chapter>:<tab>`). Card headings there are renumbered.
  - The section gets a pointer note ("The <tab> tab's other notes, equation lines and tables, as printed: see §x.y"), and each appendix subsection points back to its section.
- **Default project, what moved:**
  - Inputs · Reinforcement: the two Input Echo figures (section schematic, stirrup elevation) with their caption lines.
  - Flexure: "Section Flexural Capacity — Positive & Negative".
  - Shear: Combination 1's card table into 6.1, and "Shear Results — All Combinations".
  - Torsion: "Torsional Results — All Combinations".
  - Summary of checks: the Design Check Summary table (with its "Worked in" column) and "Section Capacities".
  - Kept in the appendix as duplicates of worked sections: Input Echo Reinforcement and Load Combinations; the Flexure layer tables per combination; Flexural Results — All Combinations; the Detailing Checks table; All Combinations × Limit States; the second "Section Flexural Capacity" copy; ASD inputs; Load Rating Summary; Key Parameters. Plus every note and equation line of the copies.
- **Reference-only material:** the copies' notes and equation lines (appendix). The chapters' "About the … chapter" notes were already in References.
- **Decisions (pending engineer review):**
  - The copies' notes and equation lines stay in the appendix rather than being dropped, as Spread Footing.
  - The Development & Splice chapter has no tab copy, so it is unchanged.
  - The elevation keeps the tab's card name ("Section Schematic (to scale) (2)") with its caption line "Stirrup elevation; …".
- **Renamed:** the 11 "As printed: tables, equations, notes and figures" subsections (gone; their content is in the sections and the appendix). The moved headings and captions gain " (<tab> tab)", and their card number is dropped. Nothing removed.
- **Numbering:** the appendix comes last, so the section numbers before it do not depend on what a copy holds. The Include boxes keep the CBRO one-line sections.
- **How verified (headless Chromium, origin/main 2137868 vs branch):**
  - 6 cases: default, c2, c3, Include boxes off, input blocker, no stirrups.
  - Results (`CC` ×2, Development & Splice) and localStorage identical.
  - Report text (screen and print): every line of main is present apart from section / topic numbers, the removed "As printed" subsection titles and the renamed headings / captions (listed above).
  - 0 unresolved references, 0 duplicate keys, 0 console errors.
  - Printed PDF of the default project looked at (47 pages, main 44): the figures on pp. 9–10 in 3.2, the appendix from p. 41.
  - `check-syntax`, `run.mjs report steps steps-groups report-wiring` (14 passed), `phone-layout --tool cbc` pass.
- **Saved data:** none. **Governing provision:** none. **Other copies:** none.

#### Code added (re-apply by hand)
```js
  /* ---------- CBRF (2026-11-05, Phase 4 part 3; as Spread Footing SFRF #779): each tab copy ("As printed: tables, equations,
     notes and figures", rxRest) is split. Its figures, and its tables that hold a value or a text found nowhere else in the
     Report, go into the section that works the check (a combination's card into that combination's subsection; the Input
     Echo's into Reinforcement / Load combinations; the Detailing table into the envelope; the rest into "Figures and tables
     from the <tab> tab" before the Results lines). What is left of the copy (its notes, equation lines and the tables whose
     values the Report already shows) goes to "Appendix: the tabs as printed" after the References, one subsection per tab,
     and the section gets a pointer to it. Display only: items are moved, never changed or dropped. ---------- */
  var CBRF_SUB={cap:{tabInputEcho:[[/^Section Schematic/,'Reinforcement'],[/^Reinforcement/,'Reinforcement'],[/^Load Combinations/,'Load combinations']],tabDetail:[[/^Detailing Checks/,'Detailing checks (envelope)']]}};
  function cbrfMove(M){
    var rx=[]; M.sections.forEach(function(s){ (s.subs||[]).forEach(function(q){ if(q._rx) rx.push({s:s,q:q}); }); });
    if(!rx.length) return;
    var txt=''; try{ txt=SharedReport.text(SharedReport.build({title:M.title,sections:M.sections.map(function(s){ return {title:s.title,note:s.note,subs:(s.subs||[]).filter(function(q){ return !q._rx; })}; })})); }catch(e){ return; }
    var have=new Set(), all=rxNrm(txt);
    var addNum=function(x){ have.add(x); var v=parseFloat(x), d=(x.split('.')[1]||'').length; for(var k=0;k<d;k++) have.add(String(parseFloat(v.toFixed(k)))); };
    rxNums(txt).forEach(addNum);
    var ct=function(c){ return c&&typeof c==='object'?String(c.t==null?'':c.t):String(c==null?'':c); };
    var cells=function(it){ var o=[]; (it.head||[]).forEach(function(c){ o.push(ct(c)); }); (it.rows||[]).forEach(function(r){ (Array.isArray(r)?r:r.cells).forEach(function(c){ o.push(ct(c)); }); }); if(it.caption) o.push(ct(it.caption)); return o; };
    var unique=function(it){ return cells(it).some(function(t){ if(rxNums(t).some(function(n){ return !have.has(n); })) return true; var x=rxNrm(t); return x.length>15&&all.indexOf(x)<0; }); };
    var seen=function(it){ cells(it).forEach(function(t){ rxNums(t).forEach(addNum); all+=rxNrm(t); }); };
    var ap=[];
    rx.forEach(function(R){
      var s=R.s, q=R.q, X=q._rx, lab=X.label, keep=[], tabT=' ('+lab+' tab)', extra=null;
      var target=function(card){
        var m=/^Combination (\d+)\b/.exec(card||''); if(m){ var t=s.subs.filter(function(u){ return u.title.indexOf('Combination '+m[1]+' (')===0; })[0]; if(t) return t; }
        var L=(CBRF_SUB[X.ch]||{})[X.tab]||[]; for(var i=0;i<L.length;i++){ if(L[i][0].test(card||'')){ var nm=L[i][1], u=s.subs.filter(function(v){ return v.title===nm; })[0]; if(u) return u; } }
        if(!extra){ extra={title:'Figures and tables from the '+lab+' tab',items:[]}; var k=-1; s.subs.forEach(function(u,i){ if(k<0&&/^Results — /.test(u.title)) k=i; }); s.subs.splice(k<0?s.subs.length:k,0,extra); }
        return extra;
      };
      var prevFig=null;
      q.items.forEach(function(it){
        if(it.type==='note'&&prevFig&&(it._card||'')===(prevFig._card||'')&&!it.topic){   /* the figure's own caption line on the tab moves with it */
          var cn={}; for(var kk in it) cn[kk]=it[kk]; delete cn._card; prevFig.into.items.push(cn); prevFig=null; return; }
        prevFig=null;
        var mv=it.type==='figure'||(it.type==='table'&&unique(it));
        if(!mv){ keep.push(it); return; }
        if(it.type==='table') seen(it);
        var o={}; for(var k in it) o[k]=it[k]; delete o._card;
        var card=it._card||'';
        if(it.type==='figure') o.caption=(o.caption||card||'Figure')+tabT;
        o.topic={title:(it.type==='figure'?(it.caption||card||'Figure'):(card||'Table'))+tabT};
        var into=target(card); into.items.push(o);
        if(it.type==='figure') prevFig={_card:it._card,into:into};
      });
      s.subs.splice(s.subs.indexOf(q),1);
      if(!keep.length) return;
      /* the copy's topic headings again: the first item left of each card carries it, numbered in the appendix's order */
      var n=0, last=null; keep.forEach(function(it){ var c=it._card||''; delete it.topic; if(c!==last){ last=c; if(c) it.topic={title:c,no:++n}; } delete it._card; });
      var key='cbrf:ap:'+X.ch+':'+X.tab;
      ap.push({title:lab+' tab ('+({cap:'Beam Capacity',asd:'ASD Beam Calcs'}[X.ch]||X.ch)+')',key:key,items:[{type:'note',text:'As printed on the tab: its notes, equation lines and the tables whose values are worked in [['+(s.key||key)+']]. The figures and tables found only on the tab are in that section.'}].concat(keep)});
      s.note=(s.note?s.note+' ':'')+'The '+lab+' tab’s other notes, equation lines and tables, as printed: [['+key+']].';
    });
    rx.forEach(function(R){ if(R.q.items) R.q.items.forEach(function(it){ delete it._card; }); });
    if(ap.length) M.sections.push({part:'Appendices',title:'Appendix: the tabs as printed',key:'cbrf:ap',note:'Text and tables of the Beam Capacity and ASD Beam Calcs tabs as they print, kept for completeness. Every value here is worked, or shown, in the chapter section named at the start of each subsection; figures and tables found only on a tab are in that section.',subs:ap});
  }
```

## 2026-11-05 — PR: claude/cbc-aci-lambda-dev, PR #799: https://github.com/mlococo88/All-Structural/pull/799 (CBLA: ACI development lengths use λ = 0.75 for lightweight concrete per Tables 25.4.2.5 / 25.4.3.2 / 25.4.9.3; CALCULATION CHANGE, ACI mode, lightweight only; less conservative before)

Engineer approval: 2026-11-05, after the Table 25.4.2.5 check (RBLC, #797). This applies to `ACI Rebar Development Length.html` and to the Development & Splice frame (`suite-frame-dev`) of `Concrete Beam Capacity.html`, with the same edits in each.

Not affected:
- the Beam Capacity frame's λ (shear, torsion, 19.2.4);
- AASHTO mode (entered λ, 5.4.2.8);
- normalweight concrete (λ = 1.0).

### CBLA. λ in ACI development lengths   [CALCULATION CHANGE]
- **Governing provision (checked in the PDF):** ACI 318-19 sets λ = 0.75 for lightweight concrete and 1.0 for normalweight, with no intermediate value, in three tables:
  - Table 25.4.2.5, straight bars in tension (printed p. 474);
  - Table 25.4.3.2, hooked bars (printed p. 475);
  - Table 25.4.9.3, compression (printed p. 487).
- **Why 19.2.4.1 does not apply here:** 19.2.4.1 (p. 357) opens with "Except as required in Table 25.4.2.5", and R25.4.2.5 says the development λ is the same for all lightweight concrete.
- **Where:** `computeFactors()`, anchor `const lambda = inp.lightweight ?`.
  - Before:
    ```js
    const lambda = inp.lightweight ? (isFinite(lamIn) ? Math.min(1.0, Math.max(0.75, lamIn)) : 0.75) : 1.0;
    const lambdaAdj = inp.lightweight && !(isFinite(lamIn) && lamIn>=0.75 && lamIn<=1.0);
    ```
  - After (with a CBLA comment):
    ```js
    const lamA = inp.code==="AASHTO";
    const lambda = inp.lightweight ? (lamA ? (isFinite(lamIn) ? Math.min(1.0, Math.max(0.75, lamIn)) : 0.75) : 0.75) : 1.0;
    const lambdaAdj = lamA && inp.lightweight && !(isFinite(lamIn) && lamIn>=0.75 && lamIn<=1.0);
    ```
  - `f.lambda` feeds the ACI l_d (Eq. 25.4.2.4a), l_dh (25.4.3.1(a)) and l_dc (25.4.9.2(a)). Through them it also feeds the tension lap splice (1.0 or 1.3 × l_d), the bar schedule and the chart. The compression splice has no λ.
  - The λ input error RBLM, and the validate() warning on λ outside 0.75–1.0, now apply in AASHTO mode only, because ACI no longer reads the box.
- **Input box (decision, recorded as Decision (pending engineer review)):** the λ box stays and keeps its saved value. In ACI mode it is disabled (greyed).
  - Under it, an ACI-only hint (`rbAciOnly`) says: "ACI mode: development lengths use λ = 0.75 for lightweight concrete (ACI 318-19 Tables 25.4.2.5, 25.4.3.2 and 25.4.9.3), whatever is entered here; this box is used in AASHTO mode."
  - Code: `updateCodeHint()` sets `lw.disabled=(inp.code!=="AASHTO")`, and the CSS adds `.field input:disabled{…}`.
  - Reason: in this frame the entered λ is used only for development, so in ACI mode it has no effect.
- **Steps say so:**
  - ACI tension, hook and compression variable tables: λ row "Lightweight concrete: 0.75 per ACI Table 25.4.2.5 / 25.4.3.2 / 25.4.9.3 (entered λ not used)", or "Normalweight concrete (Table …)".
  - Tension commentary: added "ACI 318-19 Table 25.4.2.5 gives 0.75 for every lightweight concrete, so the λ entered in Code & Material is not used here (it is used in AASHTO mode)."
  - Report step `lam`: label "Lightweight concrete factor (0.75 for lightweight concrete in every ACI development length, whatever λ is entered)" or "(normalweight)". Its reference is "ACI 318-19 Tables 25.4.2.5, 25.4.3.2, 25.4.9.3".
  - Report references, ACI row: "Tables 25.4.2.5, 25.4.3.2 and 25.4.9.3 (λ for development)", in place of "19.2.4.1, Tables 19.2.4.1(a)/(b) (λ)".
- **Check case:** ACI, #8 bar, f′c 4000 psi, f_y 60 ksi, c_b 1.5 in, K_tr 0, all ψ = 1.0, lightweight with λ entered 0.85.

  | Quantity | Before (λ = 0.85) | After (λ = 0.75) | Hand check |
  |---|---|---|---|
  | l_d | 55.80 in | 63.25 in | 3/40 · 60000/(0.75·63.25) · 1/1.5 · 1.0 = 63.25 (normalweight 47.43; 47.43/0.75 = 63.24 with rounded inputs) |
  | l_dh | 28.14 in | 31.89 in | 60000·1.0·1.6·1.0·0.8667/(55·0.75·63.25) = 31.89 |
  | l_dc | 22.32 in | 25.30 in | max(0.02·60000/(0.75·63.25), 0.0003·60000) = max(25.30, 18.0) = 25.30 |
  | l_st (Class B) | 72.55 in | 82.22 in | 1.3 × 63.25 = 82.22 |
  | l_sc | 30.0 in | 30.0 in | no λ |

  With λ entered as 0.75 the results were the same before and after. AASHTO with λ 0.85: l_d 72.75, l_dh 51.50, l_dc 18.90 in before and after (unchanged).
- **Conservatism:** for any lightweight λ above 0.75 the tool was less conservative before. Lengths now grow by up to λ_entered/0.75, which is +13.3 % at 0.85.
- **How verified:**
  - Headless Chromium, origin/main (after #797) vs branch, in the suite and the standalone tool.
  - Default (normalweight) and ACI torsion cases: every numeric result identical. The only differences are the step labels, the Report λ reference, and one commentary sentence.
  - AASHTO excess case: identical.
  - The lightweight table above was computed in the page.
  - `check-syntax`, `phone-layout --tool cbc,aci` and `project-library` pass.
  - Screenshot of Code & Material looked at: λ box disabled, with the ACI hint.
- **Saved data:** no key or format change; the entered λ is still saved.
- **Other copies:** standalone tool and suite Dev frame (same edits).

## 2026-11-05 — PR: claude/cbc-report-inputerr, PR #800: https://github.com/mlococo88/All-Structural/pull/800 (CBIR: a chapter whose tab has an input error prints "Input error: no results" with the errors instead of its last results; Summary and Overview consistent; display only, no result change)

### CBIR. Input error in the suite Report   [display only] [no result change]
- **Problem (open item of CBRO #793, raised by the coordinator):** with an input blocker on the Beam Capacity tab (e.g. b_w blank), the tab, its check panel and the Summary of results said "Input error: no results", but the Beam Capacity chapter printed the last results computed before the error, together with the "As printed" tab copies and the Results lines. This is a correctness risk in a printed calculation. The ASD and Development & Splice chapters already printed a one-line "Input error, no results" section (#794), but in their own wording, and the Summary of results said "has not finished loading" for Development & Splice.
- **Fix:** for each of the three frames, when its input errors are not empty, the shell replaces that chapter's sections with one section, "Input error: no results". It has a note (the chapter has no results; nothing of the tab is printed until the inputs are corrected; a link to the tab) and the subsection "Input errors", one line per error. The key is `cbir:<chapter>`.
  - Errors come from the same tests the tabs use:
    - Beam Capacity: `VALIDATION.blockers`, through the new frame function `cbcRxErrors()`;
    - ASD: `CC.errors`, through the new `asdRxErrors()`;
    - Development & Splice: `rbInputErrors(readInputs(), computeFactors(…))`. That frame is unchanged, and so is the ACI Rebar copy.
  - `rxRest` copies no tab and adds no Results lines for that chapter.
  - The Summary of results says, for that chapter, "Input error: no results. <errors> Correct the marked inputs on the <tab> tab (see §x)".
  - The Overview says "No overview: input error on the Beam Capacity tab, no results, so the beam is not drawn (the errors: see §x)".
  - With a Beam Capacity error and a valid ASD tab, the ASD chapter's first section gets a note: its inherited values are the last ones Beam Capacity sent before the error. `derive()` sends nothing while blocked, so the ASD tab keeps its last values, on screen as well.
- **Where:**
  - Shell, new block `/* ---------- CBIR (2026-11-05` before the CBRF block: `cbirErrors`, `CBIR_TAB`, `cbirMsg`, `cbirSection` (code below).
  - `model()`:
    - `ERR={}`;
    - after the chapter is built, `var ie=cbirErrors(c.id); if(ie.length){ ERR[c.id]=ie; m={code:m.code,proj:m.proj,refs:m.refs,sections:[cbirSection(c,ie)]}; }`;
    - the section push carries `key:s._cbir`;
    - `M._err=ERR` before `rxRest`, plus the ASD note line.
  - `rxRest`: `if(M._err&&M._err[c.id]) return;` after the `Harvest` lookup.
  - `cbroSum(ERR)`: each chapter's message comes from `ERR` first.
  - `cbovSection`: the blocked note.
  - Beam Capacity frame: `function cbcRxErrors(){ return ((VALIDATION&&VALIDATION.blockers)||[]).map(b=>String(b.msg).replace(/<[^>]+>/g,'')); }`, before `function cbcRxBoxes(){`.
  - ASD frame: `function asdRxErrors(){ return (CC&&CC.errors?CC.errors:[]).map(e=>String(e).replace(/<[^>]+>/g,'')); }`, before `function asdRxBoxes(){`.
- **Check case:** default project, b_w blank.
  - Before: Report §3–§10, Beam Capacity results such as "Torsional capacity ≫1 FAIL", and the Results — Flexure lines.
  - After: §3 "Input error: no results" with "Beam width and depth must be positive."; the printed Report is 21 pages. The Summary says the same and links to §3.
- **How verified (headless Chromium, origin/main f913680 vs branch):**
  - Valid inputs: the Report text (screen and print box) is byte-identical to main in 5 cases (default, c2, c3, Include boxes off, no stirrups). Results and localStorage are identical.
  - Input errors in 4 cases (Beam Capacity b_w blank; ASD f_c,inv −5; Development & Splice f′c blank; Beam Capacity and Development & Splice together):
    - results identical to main;
    - the erroring chapter prints only its "Input error: no results" section;
    - no "Results — Flexure" lines from a blocked Beam Capacity chapter;
    - 0 unresolved references, 0 console errors.
  - Printed PDF of the b_w-blank case looked at.
  - `check-syntax`, `run.mjs report steps steps-groups report-wiring`, `phone-layout --tool cbc` pass.
- **Decisions (pending engineer review):** the ASD inheritance note above. The References table still lists the erroring chapter's references.
- **Saved data:** none. **Governing provision:** none. **Other copies:** none (the Development & Splice frame and the ACI Rebar tool are untouched).

#### Code added (re-apply by hand)
```js
  /* ---------- CBIR (2026-11-05, Phase 4 follow-up): a chapter whose tab has an input error (the tab's check summary panel and
     output say "Input error: no results": Beam Capacity VALIDATION.blockers, ASD CC.errors, Development & Splice rbInputErrors)
     prints "Input error: no results" with the list of errors in place of its worked sections, so the Report never prints the
     last results computed before the error. The Summary of results and the Overview say the same. Valid inputs: unchanged. ---------- */
  function cbirErrors(id){
    try{
      if(id==='cap'){ var f=rxFn(RXCH[0],'Errors'); return f?f():[]; }
      if(id==='asd'){ var g=rxFn(RXCH[1],'Errors'); return g?g():[]; }
      if(id==='dev'){ var w=win('dev'); if(!w||typeof w.rbInputErrors!=='function') return []; var inp=w.readInputs(); return w.rbInputErrors(inp,w.computeFactors(inp)).map(function(e){ return String(e[1]); }); }
    }catch(e){}
    return [];
  }
  var CBIR_TAB={cap:'Beam Capacity',asd:'ASD Beam Calcs',dev:'Development & Splice'};
  function cbirMsg(E,id){ return 'Input error: no results. '+E.join(' ')+' Correct the marked inputs on the '+CBIR_TAB[id]+' tab ([[cbir:'+id+']]).'; }
  function cbirSection(c,E){   /* the chapter's one section; text in the chapter's own form (model() prefixes keys and tab links) */
    return {title:'Input error: no results',_cbir:'cbir:'+c.id,
      note:'The '+c.name+' tab has an input error, so this chapter has no results: no value of this tab is printed until the inputs are corrected. [[tab:|On screen: '+c.name+' tab]]',
      subs:[{title:'Input errors',items:E.map(function(t){ return {type:'note',warn:true,text:t}; })}]};
  }
```

## 2026-11-05 — PR: claude/cbc-asd-stale, PR #801: https://github.com/mlococo88/All-Structural/pull/801 (CBST: the ASD Beam Calcs tab says on screen when its "From Beam Capacity" values are stale because Beam Capacity has an input error; REVIEW line in its check panel; display only, no result change)

### CBST. Stale inherited values on the ASD tab   [display only] [no result change]
- **Problem (coordinator, after CBIR #800):** while Beam Capacity has an input error, its `derive()` returns null and nothing is sent. The ASD tab then keeps the last inherited values and shows its results with no warning on screen. The Report already said so (CBIR).
- **Fix:**
  - On the ASD tab's "From Beam Capacity" card: a warning box reading "Values inherited from Beam Capacity are the last ones sent before its input error; correct Beam Capacity first. (Beam Capacity: <errors>)", with a link "→ Beam Capacity tab".
  - In the ASD check summary panel: a REVIEW line "Inherited from Beam Capacity — Beam Capacity input error"; a click opens the Beam Capacity tab.
  - ASD's own results are not blanked or changed.
  - The Report's Summary of results gets the same REVIEW line, because it reads `asdDashItems`.
- **Where:**
  - **ASD frame** (`#suite-frame-asd` srcdoc, decoded and re-encoded with CRLF kept):
    - New block before `function asdDashGo(it){`: `var ASDCE=[]`, `asdSetCapErrors(E)` (sets the list; calls `refresh()` only when it changed), `asdCapGo()` (posts `{type:'cbcGoto',tab:'',card:''}` to the shell).
    - `asdDashGo`: `if(it.cap){ asdCapGo(); return; }`.
    - `asdDashItems`: after the `where` loop, `if((ASDCE||[]).length) out.push({name:'Inherited from Beam Capacity',st:'warn',short:'Beam Capacity input error',cap:true,…})`.
    - `mkSection("inInherit"…)`: the warning box before `const IE=asdInheritErrors();`. `ASDCE` is not in `S`, so nothing is saved.
  - **Shell:**
    - `capStatus()` (Beam Capacity `cbcRxErrors()` → ASD `asdSetCapErrors()`; same origin) is called in `show('asd')` and at the start of the Report's `model()`.
    - It is exposed as `window.CBST_capStatus`.
- **Check case:** default project, b_w blank on Beam Capacity, then the ASD tab.
  - The panel reads "2 NG, 1 REVIEW" and shows the warning box with "Beam width and depth must be positive."; the link opens Beam Capacity.
  - ASD `CC` is identical to main.
  - After b_w = 12 is restored and ASD is shown again, the notice is gone and the panel reads "2 NG".
- **How verified (headless Chromium, origin/main afe45fa vs branch):**
  - Valid inputs:
    - the ASD tab's text and check panel are identical to main;
    - the Report text and ASD `CC` are identical to main;
    - localStorage is identical to main.
  - The error case and recovery above, with 0 console errors and a screenshot looked at.
  - `check-syntax`, `run.mjs report steps steps-groups report-wiring` (14 passed) and `phone-layout --tool cbc` pass.
- **Saved data:** none. **Governing provision:** none. **Other copies:** none (the standalone "Concrete Beam ASD.html" is a redirect; the frame alone gets no message and shows no notice).
## 2026-11-05 — PR: claude/cbc-scale-bars, PR #802: https://github.com/mlococo88/All-Structural/pull/802 (CBSB: every geometric drawing of the suite to scale with a scale bar, measured; display only, no result change)

### CBSB. Scale bars and to-scale drawings   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 5 graphics, PR A):** every geometric drawing in the three frames gets a scale bar or a "to scale" note; re-measure in headless Chromium (as Spread Footing SFTS #776) and fix any drawing that is not to scale.
- **Measured (headless Chromium, 1600 px window; rendered px per in across ÷ up, 1.00 = to scale).** Default project and a deep / narrow case (Beam Capacity b_w 10 × h 48 in, stirrups at 12 in; ASD b 10, h 48, d 45 in; Development & Splice #11, c_b 3 in).

  | Drawing | main (default / deep) | branch (default / deep) | scale bar ÷ drawing |
  |---|---|---|---|
  | Beam Capacity, Input Echo "Section Schematic": cross-section (`svgSection`) | 18.68 px/in, 1.00 / 7.00 px/in, 1.00 | unchanged | 1.00 / 1.00 (6 in / 1 ft) |
  | Beam Capacity, Input Echo: stirrup elevation (`svgElevation`; stirrup pitch ÷ s vs h) | 8.63, 1.00 / 3.91, 1.00 | unchanged | 1.00 / 1.00 (1 ft) |
  | Beam Capacity, Visuals: cross-section and elevation | as Input Echo | unchanged | 1.00 / 1.00 |
  | Beam Capacity, Visuals: 3-D view | perspective (no scale); length illustrative | note says the section is modelled to scale, the view is a perspective without a scale bar | — |
  | Beam Capacity, Visuals: strain diagram, D/C chart, capacity curves (Plotly) | charts, not geometry | unchanged | — |
  | ASD, Section tab (`drawSection`; kd and d also measured on the drawing) | 25.49, 1.00 / 16.05, 1.00; kd 3.764 = 3.764, d 15.19 = 15.19 in | unchanged | 1.00 / 1.00 (6 in) |
  | Development & Splice, "Bar in section" (`schematicSVG`; c_b to bar centre vs d_b) | 1.05 / 0.95 (bar at db·14 px, cover at c_b·20 px, c_b dimensioned to the bar's edge) | 1.00 / 1.00 | 1.00 / 1.00 (3 in) |
  | Development & Splice, hook (`hookSchematic`; l_dh vs the 12 d_b tail) | 2.39 / 3.55 (lead max(8 d_b, 90 px), bend 3 d_b) | 1.00 / 1.00 | 1.00 / 1.00 (18 in / 2 ft) |
  | Report: every figure with a scale bar (overview, Input Echo copies, ASD, both Dev figures), rendered box ÷ viewBox | — | 7 figures, 1.00 each | — |

- **What changed:**
  - Beam Capacity frame (`#suite-frame-capacity` srcdoc, CRLF kept):
    - Input Echo `ieSchematic` and Visuals `visSec` / `visElev`: the drawings go through the existing CBOV scale-bar helper `cbcOvBar` (#795), which the Report overview already used. The drawing functions are unchanged.
      - Before: `f.innerHTML=svgSection(CC.govRow?CC.govRow.neg:false);` / `f2.innerHTML=e;` / `f.innerHTML=svgSection(rSel.neg);` / `f.innerHTML=e;`
      - After: `f.innerHTML=cbcOvBar(svgSection(CC.govRow?CC.govRow.neg:false),CBOV.sec);` / `f2.innerHTML=cbcOvBar(e,CBOV.elev);` / `f.innerHTML=cbcOvBar(svgSection(rSel.neg),CBOV.sec);` / `f.innerHTML=cbcOvBar(e,CBOV.elev);` (each with `/* CBSB: scale bar */`).
    - `cbcOvBar`: its `<g>` gets `class="cbc-sbar" data-in="<bar length, in>"` (used by the to-scale check). Before: `let b='<g font-family="Arial,Helvetica,sans-serif" font-size="9" fill="#0F172A">';`
    - `build3D` note. Before: `"Drag to rotate, scroll to zoom. The length shown ("+fmt(Lb,0)+" in) is illustrative; the tool checks a cross-section, not a span."` After: `"Drag to rotate, scroll to zoom. The cross-section (concrete, bars, cover, stirrups at s) is modelled to scale; the view is a perspective, so it has no scale bar (the dimensioned, to-scale section and elevation are above). The length shown ("+fmt(Lb,0)+" in) is illustrative; the tool checks a cross-section, not a span."`
  - ASD frame (`#suite-frame-asd`), `drawSection`:
    - Before: `const hTot=Math.max(R.h,R.d+2);` After: `const hTot=(R.h>R.d)?R.h:R.d+2;` The section is drawn to its real h. Before, a section whose steel centroid is within 2 in of the face (h < d + 2) was drawn d + 2 tall. The d + 2 fallback is kept for h not given (h ≤ d), with the note "h not given: drawn to d + 2 in". The default project (h 18, d 15.19) draws the same.
    - viewBox height `H+90` → `H+110`; the scale bar `asdScaleBar(scale,pad,pad+H+22,w_eff+140,…)` before `</svg>`. New `asdScaleBar(sc,x0,y,W,extra)` after `drawSection` (bar of 1, 2, 3, 4, 6, 12 … in, at most 40 % of the drawing width; the line "to scale, the same scale across and up").
  - Development & Splice frame and `ACI Rebar Development Length.html` (the same edits in both, CLAUDE.md §3): see the entry of the same date in `fixlog/ACI Rebar Development Length.md` (CBSB): `schematicSVG` and `hookSchematic` rewritten to scale, new `rbrScaleBar`, Report captions "to scale".
- **Decisions (pending engineer review):**
  - The 3-D view gets a note, not a scale bar: it is a perspective, so no single scale applies.
  - The Development & Splice drawings were schematics. They are now drawn to scale, because the hook in particular (l_dh, bend, 12 d_b tail) reads differently at true proportions. The bar-in-section drawing now dimensions c_b to the bar centre, as c_b is defined (ACI 318-19 25.4.2.4; AASHTO 5.10.8.2.1c). Before, it dimensioned c_b to the bar's edge.
  - The hook drawing uses the minimum bend diameter of ACI 318-19 Table 25.3.1 / AASHTO Table 5.10.2.3-1 (6, 8, 10 d_b), or the entered R in AASHTO mode. The drawing is a picture of the calculated l_dh: no length is computed from it.
  - The ASD drawing shows A_s as a line at d, as before: the ASD tab has no bar sizes, only A_s.
  - Pre-existing, not changed: in the deep case the "d(C2)" label of `svgSection` overlaps the "extreme compression fibre" tag (labels only).
- **How verified (headless Chromium):**
  - Results and tab text: origin/main afe45fa vs the branch, cases default, aa100, aci100, excess (Concrete Beam Capacity) and the standalone ACI Rebar tool. `CC` ×2 and the Development & Splice results are identical. Text differences are only the scale-bar labels, the 3-D note, the two Dev drawing titles and the Dev "tail ≈ 12d_b" label ("tail 12d_b"). In the Report models, only the figure SVG strings changed.
  - Scale: the table above. The script is `ph5/measure.mjs` in the session scratchpad: rendered bounding boxes of the outline, stirrups, dimension lines and the scale bar.
  - Report printed (Letter): 48 pages (main 47). Looked at the overview, the Input Echo copies (p. 9–10), the ASD section (p. 28) and the hook (p. 35).
  - Screenshots looked at: the Input Echo section and elevation, the Visuals section, elevation and 3-D, the ASD section, both Dev drawings, for default and deep.
  - `check-syntax` (all), `phone-layout --tool cbc,aci`, `project-library --tool rebar` and `run.mjs report steps steps-groups report-wiring` (14 passed) pass.
- **Saved data:** none. **Governing provision:** none changed (drawings only). **Other copies:** `ACI Rebar Development Length.html` (Dev drawings, same edit).


## 2026-11-05 — PR: claude/retire-aci-rebar, PR #804: https://github.com/mlococo88/All-Structural/pull/804 (RBRT: the standalone "ACI Rebar Development Length.html" is retired and opens this suite's Development & Splice tab; the tab takes over the old page's last session once; storage only, no result change)

- **Engineer decision (2026-11-05):** retire the standalone rebar calculator; its file is now a redirect page to `Concrete%20Beam%20Capacity.html#dev` (see `fixlog/ACI Rebar Development Length.md`, RBRT). The `#dev` deep link already existed (CBAR, 2026-11-01); unchanged.
- **Where:** Development & Splice tab srcdoc (`suite-frame-dev`), main script: new functions before `function init(){` (anchor, unescaped: `/* RBRT (2026-11-05): the standalone "ACI Rebar Development Length.html" is retired`; in the file the quotes are `&quot;` and every `&` is `&amp;`), and `init()` (anchor `// one-time migration: if this tab has no autosave of its own yet`).
- **Before** (`init()`, unescaped):
```js
  // one-time migration: if this tab has no autosave of its own yet, start from the old shared one (left in place)
  try{ if(localStorage.getItem(LS_KEY)===null){ const old=localStorage.getItem(LS_KEY_OLD); if(old!==null) localStorage.setItem(LS_KEY,old); } }catch(e){}
```
- **After** (`init()`, unescaped):
```js
  // one-time migration: if this tab has no autosave of its own yet, start from the old shared one (left in place)
  // RBRT (2026-11-05): with the standalone tool retired, also its later work, once, and a notice (rbOldAutosave, above)
  rbOldAutosave();
```
  and, inserted before `function init(){` (unescaped; encode `&` → `&amp;` and `"` → `&quot;`, CRLF, when pasting into the srcdoc):
```js
/* RBRT (2026-11-05): the standalone "ACI Rebar Development Length.html" is retired (it now opens this tab). Its last session
   (LS_KEY_OLD, never written or deleted here) is taken over ONCE (marker LS_KEY_MIG): as this tab's autosave when the tab has none
   yet (as before, F21), or else, when its inputs differ from this tab's and from every saved project, as a new saved project
   (the inputs shown are not changed). A notice above the inputs says what was done, until OK. Storage only; no result change. */
const LS_KEY_MIG = "rcsuite.rebar_oldAutosaveMigrated_v1";   // {at, did:'autosave'|'project'|'none', name, seen}
function rbInpIn(a,b){ return !!(a&&b&&typeof a==='object'&&typeof b==='object')&&Object.keys(a).every(k=>String(a[k])===String(b[k])); }
function rbOldAutosave(){
  let old=null, cur=null, mig=null;
  try{ old=localStorage.getItem(LS_KEY_OLD); cur=localStorage.getItem(LS_KEY); mig=localStorage.getItem(LS_KEY_MIG); }catch(e){ return; }
  if(old===null) return;
  if(mig!==null){ if(cur===null){ try{ localStorage.setItem(LS_KEY,old); }catch(e){} } rbOldAutosaveNote(mig); return; }   // as before (F21)
  const at=new Date().toISOString(); let m={at, did:'none', seen:true}, o=null;
  try{ o=JSON.parse(old); }catch(e){}
  if(cur===null){ try{ localStorage.setItem(LS_KEY,old); }catch(e){ return; } m={at, did:'autosave', seen:false}; }
  else if(o&&o.inp&&typeof o.inp==='object'){
    let c=null; try{ c=JSON.parse(cur); }catch(e){}
    const p=getProjects();
    if(!rbInpIn(o.inp,c&&c.inp)&&!Object.keys(p).some(k=>rbInpIn(o.inp,p[k]&&p[k].inp))){
      const base='Recovered from the standalone tool ('+at.slice(0,10)+')'; let nm=base, i=2; while(p[nm]) nm=base+' '+(i++);
      p[nm]=o; try{ localStorage.setItem(LS_PROJECTS,JSON.stringify(p)); }catch(e){ return; }
      m={at, did:'project', name:nm, seen:false};
    }
  }
  try{ localStorage.setItem(LS_KEY_MIG,JSON.stringify(m)); }catch(e){}
  rbOldAutosaveNote(JSON.stringify(m));
}
function rbOldAutosaveNote(s){
  let m=null; try{ m=JSON.parse(s); }catch(e){}
  if(!m||m.seen||(m.did!=='autosave'&&m.did!=='project')) return;
  const P=document.getElementById('inputPanel'); if(!P||document.getElementById('rbOldNote')) return;
  const d=document.createElement('div'); d.className='warnbox'; d.id='rbOldNote'; d.setAttribute('role','status'); d.style.margin='0 0 8px';
  d.innerHTML='<b>Standalone calculator retired.</b> "ACI Rebar Development Length.html" now opens this tab. '+
    (m.did==='autosave'?'The inputs last used there were opened here.'
      :'The inputs last used there differ from this tab\'s, so they were kept as the saved project <b>'+escHTML(m.name)+'</b> (input tab "Assumptions &amp; Save", Saved Project); the inputs shown were not changed.')+
    ' Projects saved there are listed here as before. <button type="button" class="btn small" style="margin-left:6px">OK</button>';
  d.querySelector('button').addEventListener('click',()=>{ m.seen=true; try{ localStorage.setItem(LS_KEY_MIG,JSON.stringify(m)); }catch(e){} d.remove(); });
  P.insertBefore(d,P.firstChild);
}
```
- **Problem:** since F21 (2026-10-04) the tab has its own autosave and copied the old page's autosave only when it had none. A user who opened the suite once and then kept working in the standalone page would, after the retirement, no longer see that later work (it stays in `rebar_aci_autosave_v1`, which only the retired page wrote). Saved projects were never affected (`rebar_aci_projects_v1` is shared).
- **Behaviour now (once per browser storage, marker `rcsuite.rebar_oldAutosaveMigrated_v1` = `{at, did, name, seen}`):**
  - no old autosave: nothing (no marker written);
  - the tab has no autosave: the old one is copied (as F21 did) and opened; notice "The inputs last used there were opened here.";
  - the tab has an autosave and the old session's inputs (every old field, compared as text) match it or a saved project: nothing added, no notice;
  - otherwise: the old session is added to the project list as "Recovered from the standalone tool (YYYY-MM-DD)" (a number is added if the name exists); the inputs shown and the tab's autosave are not changed; notice names the project.
  - The notice (a warning box above the input tabs) stays until OK; `rebar_aci_autosave_v1` is never written or deleted; nothing else is changed. If storage refuses the write, nothing is marked and the next load tries again.
- **Governing provision:** none. No formula, factor, unit, code reference or result changed (storage at start-up only).
- **Check case:** old page (f9ec0f9): AASHTO, #9, f'c 5,000, c_b 2.5, top bar, epoxy saved as "Pier 3 laps"; then f'c 6,000, #7 (last session). (A) suite never opened: the tab opens on the last session, results identical to the old page, notice; "Pier 3 laps" listed and identical. (B) suite autosave = defaults: "Recovered from the standalone tool (2026-11-05)" added, equal byte for byte to `rebar_aci_autosave_v1`, opens with the old page's results; inputs shown unchanged; reopened: no second copy, notice gone after OK. (C) suite autosave = the old session: nothing added, no notice.
- **How verified:** `node tests/check-syntax.mjs` (all files) pass. `node tests/smoke/rebar-redirect.mjs` ALL PASS. `node tests/smoke/project-library.mjs --tool rebar` (now run inside this tab, main vs branch) ALL PASS: results identical on load, after an input change, on main's autosave and on main's saved project. `node tests/smoke/phone-layout.mjs --tool aci,cbc` pass (aci = this tab's 12 tab buttons at 390 / 768 px). `node tests/compare.mjs --tool page --file "Concrete Beam Capacity.html"`: page text and storage identical.
- **Other copies:** none (the standalone page was the other copy; it is retired in this PR).
- **Open items:** none.
## 2026-11-05 — PR: claude/cbc-value-labels, PR #805: https://github.com/mlococo88/All-Structural/pull/805 (CBVL: strain, stress and force diagram with value labels beside the Beam Capacity section; elastic stress diagram on the ASD Section tab; both in the Report; display only, no result change)

### CBVL. Value labels on the graphics   [display only] [no result change]
- **Engineer request (2026-11-05, Phase 5 graphics, PR B):**
  - Beside the Beam Capacity section, for the selected or governing combination, a strain and stress (force) diagram. It shows c, ε_cu = 0.003, ε_t, the strain at each layer, f_s per layer (yield noted), the C_c / C_s / T resultants and their lever arm, M_n and φ, all from the tool's own flexure results.
  - On the ASD frame, the elastic stress diagram (kd, f_c, f_s).
  - Labels legible, signs clear, links to the worked steps (§6), and the Report copies them.
- **Beam Capacity frame (`#suite-frame-capacity` srcdoc, CRLF kept):**
  - New `cbcForceRes(r)`, `cbcLn`, `cbcForceRows(r)`, `cbcArrowHead`, `cbcArrow` and `cbcForceSVG(r)`, before `/* ---------- Plotly strain diagram ---------- */`. The code is below.
  - Visuals tab, `buildVisualsTab`: a new card `visForce`, "Strain, Stress and Forces at Nominal Strength", between the cross-section (`visSec`) and the Plotly strain diagram. It is for the combination of the tab's existing selector (`S.ui.detailCombo`; the governing combination by default). It holds the diagram (bars hover-linked as the section), a caption, the table "Quantity / Expression / Values / Result" (`cbcForceRows`), and "Worked in: … → Flexure · Combination k".
  - `cbcRptFlex(r)`: for the combination that governs flexure (`CC.govFlexIndex`, else `CC.govIndex`), the Report's flexure subsection adds the figure, the table "Values on the diagram, worked" and a note. The note links c, a, C_c, ε_t, φ, M_n and φM_n to their steps (`[[fx<ci>/c]]` …).
    - Before: `return [tbl,{type:'topics',title:'Worked steps',list:T}];`
    - After: `… .concat(sfd);`
  - **Values (no new calculation):**
    - c, a, ȳ, β₁, α₁, C_c, ε_t, d_t, and per layer d, ε_s, f_s, F, arm and M come from `flexure()` (`r.F`). φ and the class come from `r.pf`, and φM_n from `r.phiMn`.
    - The resultants are sums of the layer values:
      - T = ΣF over the layers with F > 0;
      - C_s = ΣF over the layers with F < 0;
      - lever arms about the concrete resultant: z_T = ΣM·12 / T and z_Cs = ΣM·12 / C_s, each over the same layers.
    - So (T z_T + C_s z_Cs)/12 = ΣM = M_n exactly, and T + C_s = C_c (the solver's equilibrium).
  - **Signs:** as the Flexure tab, + tension and − compression. C_c is labelled "−C_c". Arrows point right (→) for tension and left (←) for compression.
  - **Drawing:**
    - The section is to scale and drawn in its physical orientation (−M: compression at the bottom). The stress block is shaded to depth a, in flange and web pieces.
    - The strain profile runs from ε_cu at the compression fibre, through the N.A. (shared dashed line), with a marker and label at each layer. The extreme tension layer is marked "= ε_t".
    - The stress block α₁f′c is drawn over a. The force arrows are to a force scale. The lever-arm dimension z_T runs from C_c. z_Cs is shown when it is longer than 6 px.
    - A results line: T, C_s, C_c, M_n, ε_t → class, φ, φM_n.
    - Overlapping labels are moved apart (15–17 px).
    - Arrowheads are polygons, not `<marker>` ids. The Report's print copy duplicates the page, so an id reference resolves to the hidden screen copy and the heads did not print (found in the first PDF).
- **ASD frame (`#suite-frame-asd`):**
  - New `asdStressState(R)`, `cbcArrowHeadA` and `asdStressSVG(R)` after `drawSection`'s scale-bar helper. The code is below.
  - Section tab, `buildFigureTab`: a new card `figStress`, "Elastic Stress Diagram at the Allowable Moment". It holds the diagram, a caption, an eqBlock (f_c, f_s, C, T worked with values) and "Worked in" links to cards 2 (kd), 3 (z) and 4 (M_conc, M_steel, M_all).
  - `asdRptModel`: a topic "Elastic stresses at the allowable moment (inventory)" with steps `sd.fc`, `sd.fs`, `sd.C` and `sd.T`. It comes after the rating-factor topics, so their numbers do not move. The figure follows "Transformed section and stress block", and its caption links `[[an/sd.fc]]`.
  - **Values:**
    - The diagram is at the allowable moment M_all of the inventory level (operating when inventory is off). There, the controlling material is at its allowable stress.
    - The other stress comes from the same capacity equations. They are linear in the stress (M_conc = C_ff f_c z/12000, M_steel = A_s f_s z/12000), so f_c = f_c,all·M_all/M_conc and f_s = f_s,all·M_all/M_steel.
    - kd, z, C_ff, A_s, n and the moments are `compute()`'s.
    - The steel stress is drawn as f_s/n on the tension side, so both stresses lie on one straight line through the N.A. (a visual check of the transformed-section kd).
- **Decisions (pending engineer review):**
  - The force diagram is on the Visuals tab, in the card after the cross-section. That tab already has the combination selector. The other Beam Capacity tabs are unchanged. In the Report it appears once, for the combination that governs flexure, rather than for every combination.
  - The ASD stress diagram is drawn at M_all, the rating capacity. The tool computes no stress under the applied M_DL + M_LL+I (it rates by allowable moments), so no service-stress diagram is drawn.
  - z_T and z_Cs are force-weighted lever arms of the layer arms the solver uses (about the compression-block centroid ȳ, as M_n = ΣF(d − ȳ)/12).
  - Pre-existing, not changed: the ASD `drawSection` hatching uses `<pattern>` / `<clipPath>` ids and does not print in the Report (same cause as above). This is noted for a later fix.
- **Check case (default project, Combination 1 "1.2D + 1.6L", governing):**
  - c = 2.23 in, a = 0.850 × 2.23 = 1.89 in, ȳ = 0.95 in.
  - T1: d 15.19, ε_s = 0.003(15.19 − 2.23)/2.23 = 0.01748, f_s = 60.0 ksi (yield), F = 0.93 × 60.0 = 55.80 kip.
  - C2: d 2.81, ε_s = 0.00079 (tension: the N.A. is above it), f_s = 23.0 ksi, F = 21.36 kip.
  - T = 55.80 + 21.36 = 77.16 kip = C_c = 0.85 × 4 × 12 × 1.89 = 77.16 kip.
  - z_T = (55.80 × 14.24 + 21.36 × 1.87)/77.16 = 10.82 in.
  - M_n = 77.16 × 10.82/12 = 69.55 kip-ft (Flexure tab 66.22 + 3.32 = 69.55). φ = 0.900, φM_n = 62.59 kip-ft.
  - ASD default (inventory): kd 3.76, z 13.94 in, M_conc 41.96, M_steel 25.92 → M_all 25.92 kip-ft (steel controls). f_s = 24,000 psi (= allowable), f_c = 1,600 × 25.92/41.96 = 988 psi. C = 22.58 × 988/1000 = 22.32 kip = T = 0.93 × 24,000/1000 = 22.32 kip. f_s/n = 3,000 psi; 988/3.76 = 263 ≈ 3,000/11.43 = 262 psi/in (straight line).
- **How verified (headless Chromium, origin/main f9ec0f9 vs the branch):**
  - Cases default, aa100, aci100 and excess (suite) and the standalone ACI Rebar tool (identical).
  - `computeAll`, `allChecks` (Beam Capacity), `compute` (ASD) and the Development & Splice results are identical.
  - Text differences are additions only: the Visuals card, the ASD Section card and the Report additions. No line of main's Report text is missing.
  - The Report models differ only by the added items.
  - Screenshots looked at: the Visuals card for default, a two-combination case with −M selected, a T-beam (48 × 30 in) and a deep beam with three layers (one in compression); the ASD card.
  - The Report printed (49 pages) and looked at: p. 12 (Beam Capacity diagram and table, arrowheads printed) and p. 30 (ASD).
  - `check-syntax` (all), `phone-layout --tool cbc,aci` and `run.mjs report steps steps-groups report-wiring` pass.
- **Saved data:** none (the card uses the existing `S.ui.detailCombo` and collapse state). **Governing provision:** none changed. **Other copies:** none.

#### Code added (re-apply by hand) — Beam Capacity frame
```js
/* ---------- CBVL (2026-11-05, Phase 5 graphics): strain, stress and force diagram beside the cross-section ----------
   For one load combination r (CC.combos[i]): the section, the strain profile and the stresses / forces at nominal strength,
   with value labels. Every value is the flexure solver's own (r.F = flexure(): c, a, ȳ, C_c, per layer ε_s, f_s, F, arm, M;
   r.pf: φ and the class; r.phiMn). The resultants are sums of those layer values: T = ΣF of the layers in tension, C_s = ΣF
   of the layers in compression (F < 0), and their lever arms about the compression-block centroid z = ΣM·12/ΣF, so
   (T·z_T + C_s·z_Cs)/12 = ΣM = M_n exactly. Signs as the Flexure tab: + tension, − compression. Display only. */
function cbcForceRes(r){
  const F=r.F, ten=F.detail.filter(L=>L.F>0), cmp=F.detail.filter(L=>L.F<0);
  const sum=(A,k)=>A.reduce((s,L)=>s+L[k],0);
  const T=sum(ten,'F'), Cs=sum(cmp,'F'), MT=sum(ten,'M'), MCs=sum(cmp,'M');
  return {ten,cmp,T,Cs,MT,MCs,zT:T>0?MT*12/T:null,zCs:Cs<0?MCs*12/Cs:null};
}
const cbcLn=L=>L.side+(L.i+1);
/* rows: [quantity, expression, values substituted, result] — the worked lines of the diagram's labels */
function cbcForceRows(r){
  const F=r.F, R=cbcForceRes(r), rows=[];
  rows.push(['Neutral-axis depth c','axial equilibrium (Flexure, Step 4)','',fmt(F.c)+' in']);
  rows.push(['Stress-block depth a','β₁c',fmt(F.B1,3)+' × '+fmt(F.c),fmt(F.a)+' in']);
  rows.push(['Concrete strain ε_cu','extreme compression fibre','','0.003']);
  F.detail.forEach(L=>{
    rows.push(['Layer '+cbcLn(L)+' (d = '+fmt(L.d)+' in): ε_s','0.003(d − c)/c','0.003('+fmt(L.d)+' − '+fmt(F.c)+')/'+fmt(F.c),fmt(L.eps,5)]);
    rows.push(['Layer '+cbcLn(L)+': f_s','ε_s E_s, limited to ±f_y','min(|'+fmt(L.eps,5)+'| × 29000, '+fmt(S.mat.fy)+')',fmt(L.fs,1)+' ksi'+(L.yielded?' (yielded)':'')]);
    rows.push(['Layer '+cbcLn(L)+': F','A_s f_s'+(L.disp>0?' + A_sα₁f′c':''),fmt(L.As)+' × '+fmt(L.fs,1)+(L.disp>0?' + '+fmt(L.disp,2):''),fmt(L.F)+' kip']);
  });
  rows.push(['ε_t (extreme tension layer, d_t = '+fmt(F.dt)+' in)','0.003(d_t − c)/c','0.003('+fmt(F.dt)+' − '+fmt(F.c)+')/'+fmt(F.c),fmt(F.eps_t,5)]);
  rows.push(['Concrete compression C_c','α₁f′c × compression area (depth a)',fmt(F.A1,2)+' × '+fmt(S.mat.fc)+' × A(a = '+fmt(F.a)+')',fmt(F.Cc)+' kip (compression), at ȳ = '+fmt(F.ybar)+' in']);
  rows.push(['Steel tension T','ΣF, layers in tension',R.ten.length?R.ten.map(L=>fmt(L.F)).join(' + '):'none',fmt(R.T)+' kip']);
  if(R.cmp.length) rows.push(['Steel compression C_s','ΣF, layers in compression',R.cmp.map(L=>'('+fmt(L.F)+')').join(' + '),fmt(R.Cs)+' kip']);
  rows.push(['Equilibrium','C_c = T + C_s',fmt(R.T)+(R.cmp.length?' + ('+fmt(R.Cs)+')':''),fmt(R.T+R.Cs)+' kip (C_c = '+fmt(F.Cc)+')']);
  if(R.zT!=null) rows.push(['Lever arm of T about C_c','z_T = ΣF(d − ȳ)/T',R.ten.map(L=>fmt(L.F)+'('+fmt(L.arm)+')').join(' + ')+' / '+fmt(R.T),fmt(R.zT)+' in']);
  if(R.zCs!=null) rows.push(['Lever arm of C_s about C_c','z_Cs = ΣF(d − ȳ)/C_s',R.cmp.map(L=>'('+fmt(L.F)+')('+fmt(L.arm)+')').join(' + ')+' / ('+fmt(R.Cs)+')',fmt(R.zCs)+' in']);
  rows.push(['Nominal moment M_n','(T z_T'+(R.cmp.length?' + C_s z_Cs':'')+')/12','('+fmt(R.T)+' × '+fmt(R.zT)+(R.cmp.length?' + ('+fmt(R.Cs)+') × '+fmt(R.zCs):'')+')/12',fmt(F.Mn)+' kip-ft']);
  rows.push(['Strength reduction factor φ','by ε_t ('+r.pf.cls.toLowerCase()+')','ε_t = '+fmt(F.eps_t,5),fmt(r.pf.phi,3)]);
  rows.push(['Design strength φM_n','φM_n',fmt(r.pf.phi,3)+' × '+fmt(F.Mn),fmt(r.phiMn)+' kip-ft']);
  return rows;
}
/* arrowheads drawn as polygons, not <marker> ids: the Report's print copy duplicates the page, and an id reference would resolve
   to the hidden screen copy (the heads would not print) */
function cbcArrowHead(x1,y1,x2,y2,col,sz){ const a=Math.atan2(y2-y1,x2-x1), L=sz||8, w=L*0.45;
  const p=(d,o)=>[x2-L*Math.cos(a)+o*Math.sin(a), y2-L*Math.sin(a)-o*Math.cos(a)];
  const A=p(L,w), B=p(L,-w); return `<polygon points="${x2},${y2} ${A[0]},${A[1]} ${B[0]},${B[1]}" fill="${col}"/>`; }
function cbcArrow(x1,y1,x2,y2,col,sw,both){ return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}"/>`+cbcArrowHead(x1,y1,x2,y2,col,6+2*sw)+(both?cbcArrowHead(x2,y2,x1,y1,col,6+2*sw):''); }
function cbcForceSVG(r){
  const F=r.F, neg=r.neg, R=cbcForceRes(r), {bw,h,bf,hf,type}=S.sec, tee=type==='tee', secW=tee?bf:bw;
  const MT=58, sc=Math.min(250/h,200/secW), H=Math.round(MT+h*sc+(neg?84:70)), xA=28;
  const xB=Math.max(320,xA+secW*sc+190), xC=xB+270, W=xC+340;   /* panels: section | strain (zero line xB) | stress and force (face line xC) */
  const Yp=y=>MT+y*sc, Y=t=>Yp(neg?h-t:t);                 /* Yp: physical depth from the top; Y: depth t from the compression fibre */
  const X=x=>xA+(secW/2+x)*sc;
  const T=(x,y,s,o)=>`<text x="${x}" y="${y}"${o||''}>${s}</text>`;
  let s=`<svg class="dwg cbvl" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="max-width:${W}px" font-family="Arial,Helvetica,sans-serif" font-size="13.5" fill="#0F172A">`;
  /* --- A: section (physical orientation, to scale) with the stress block and the bars --- */
  const out=tee?`M${X(-bf/2)},${Yp(0)} L${X(bf/2)},${Yp(0)} L${X(bf/2)},${Yp(hf)} L${X(bw/2)},${Yp(hf)} L${X(bw/2)},${Yp(h)} L${X(-bw/2)},${Yp(h)} L${X(-bw/2)},${Yp(hf)} L${X(-bf/2)},${Yp(hf)} Z`
    :`M${X(-bw/2)},${Yp(0)} L${X(bw/2)},${Yp(0)} L${X(bw/2)},${Yp(h)} L${X(-bw/2)},${Yp(h)} Z`;
  s+=`<path d="${out}" fill="#eceae4" stroke="#0F172A" stroke-width="1.3"/>`;
  const ya=Math.min(Y(0),Y(Math.min(F.a,h))), yb=Math.max(Y(0),Y(Math.min(F.a,h)));
  /* stress block: the part of the section between the compression face and depth a (flange and web pieces; no clip-path id) */
  const yb1=Math.min(neg?h-F.a:0,h), yb2=neg?h:Math.min(F.a,h);
  [[0,tee?hf:h,secW],[tee?hf:h,h,bw]].forEach(q=>{ const y1=Math.max(yb1,q[0]), y2=Math.min(yb2,q[1]); if(y2>y1+1e-9) s+=`<rect x="${X(-q[2]/2)}" y="${Yp(y1)}" width="${q[2]*sc}" height="${(y2-y1)*sc}" fill="#93c5fd" opacity="0.6"/>`; });
  F.detail.forEach(L=>{ const rr=Math.max(2.4,L.db/2*sc);
    barXs(L.n,L.db).forEach(x=>{ s+=`<circle data-layer="${L.i}" cx="${X(x)}" cy="${Yp(L.yTop)}" r="${rr}" fill="${L.F>0?'#DC2626':'#fff'}" stroke="${L.F>0?'#991B1B':'#2563EB'}" stroke-width="1.4"/>`; }); });
  s+=T(xA,MT-30,'Section, '+(neg?'\u2212M':'+M'),' font-weight="bold"');
  s+=T(xA,MT-16,'shaded: stress block, depth a',' font-size="12" fill="#334155"');
  /* neutral axis across the panels */
  if(F.c<=h) s+=`<line x1="${xA}" y1="${Y(F.c)}" x2="${xC+34}" y2="${Y(F.c)}" stroke="#B45309" stroke-width="1" stroke-dasharray="6,4"/>`+T(xA-3,Y(F.c)+4,'N.A.',' text-anchor="end" font-size="10" fill="#B45309"');
  /* --- B: strain --- */
  const epsF=EPS_CU*(h-F.c)/F.c, eMax=Math.max(EPS_CU,Math.abs(epsF),...F.detail.map(L=>Math.abs(L.eps))), es=80/eMax;
  const xs=e=>xB+e*es;   /* tension (+) to the right, compression (−) to the left */
  s+=T(xB-70,MT-30,'Strain (+ tension, − compression)',' font-weight="bold"');
  s+=`<line x1="${xB}" y1="${Y(0)}" x2="${xB}" y2="${Y(h)}" stroke="#94A3B8" stroke-width="1"/>`;
  const yc=F.c<=h?Y(F.c):Y(h);
  s+=`<polygon points="${xB},${Y(0)} ${xs(-EPS_CU)},${Y(0)} ${xB},${yc}" fill="#bfdbfe" stroke="none"/>`;
  if(F.c<h) s+=`<polygon points="${xB},${yc} ${xs(epsF)},${Y(h)} ${xB},${Y(h)}" fill="#fecaca" stroke="none"/>`;
  s+=`<line x1="${xs(-EPS_CU)}" y1="${Y(0)}" x2="${xs(epsF)}" y2="${Y(h)}" stroke="#1E3A5F" stroke-width="2"/>`;
  s+=T(xs(-EPS_CU)-4,Y(0)+(neg?14:-5),'ε_cu = 0.003',' text-anchor="end"');
  /* c dimension, compression fibre to N.A. */
  const xc=xB-125;
  if(F.c<=h){ s+=cbcArrow(xc,Y(0),xc,Y(F.c),'#334155',1,true);
    s+=`<line x1="${xc-4}" y1="${Y(0)}" x2="${xB}" y2="${Y(0)}" stroke="#94A3B8" stroke-width="0.6"/>`;
    s+=T(xc-5,(Y(0)+Y(F.c))/2+3,'c = '+fmt(F.c)+'"',' text-anchor="end" font-weight="bold"'); }
  /* layer labels, moved apart where they would overlap */
  const spread=(A,g)=>{ const o=A.slice().sort((p,q)=>p.y-q.y); for(let k=1;k<o.length;k++) if(o[k].y<o[k-1].y+g) o[k].y=o[k-1].y+g; return o; };
  spread(F.detail.map(L=>({L,y:Y(L.d)+3,y0:Y(L.d)})),17).forEach(o=>{ const L=o.L;
    s+=`<circle cx="${xs(L.eps)}" cy="${o.y0}" r="3.2" fill="${L.eps>0?'#DC2626':'#2563EB'}" stroke="#0F172A" stroke-width="0.6"/>`;
    const isT=L.d===F.dt&&L.side==='T';
    s+=T(xB+96,o.y,cbcLn(L)+': ε_s = '+(L.eps>0?'+':'')+fmt(L.eps,5)+(isT?' = ε_t':''),isT?' font-weight="bold"':''); });
  /* --- C: stresses and forces --- */
  const xF=xC+42, fMax=Math.max(F.Cc,...F.detail.map(L=>Math.abs(L.F)),1e-9), fl=v=>Math.max(8,70*Math.abs(v)/fMax);
  s+=T(xC-6,MT-30,'Stress f_s (ksi) and force F (kip)',' font-weight="bold"');
  s+=`<line x1="${xC}" y1="${Y(0)}" x2="${xC}" y2="${Y(h)}" stroke="#94A3B8" stroke-width="1"/>`;
  s+=`<rect x="${xC}" y="${ya}" width="30" height="${yb-ya}" fill="#93c5fd" stroke="#2563EB" stroke-width="0.8"/>`;
  s+=T(xC,MT-16,'α₁f′c = '+fmt(F.A1*S.mat.fc,2)+' ksi over a = '+fmt(F.a)+'"',' font-size="12"');
  const arrow=(y,v,col)=>{ const L=fl(v); return v>0?cbcArrow(xF,y,xF+L,y,col,2):cbcArrow(xF+L,y,xF,y,col,2); };
  const items=[{y0:Y(F.ybar),v:-F.Cc,col:'#1d4ed8',lab:'C_c = \u2212'+fmt(F.Cc)+' k at ȳ = '+fmt(F.ybar)+'"'}]
    .concat(F.detail.map(L=>({y0:Y(L.d),v:L.F,col:L.F>0?'#DC2626':'#2563EB',
      lab:cbcLn(L)+': '+(L.fs>0?'+':'')+fmt(L.fs,1)+' ksi'+(L.yielded?' (yield)':'')+', '+(L.F>0?'+':'')+fmt(L.F)+' k'})));
  items.forEach(o=>{ s+=arrow(o.y0,o.v,o.col); });
  spread(items.map(o=>Object.assign({},o,{y:o.y0+4})),17).forEach(o=>{ s+=T(xF+78,o.y,o.lab,' font-size="13"'); });
  /* lever arms of T and C_s about C_c */
  const arm=(x,z,lab)=>{ if(z==null) return ''; const y1=Y(F.ybar), y2=Y(F.ybar+z);
    return cbcArrow(x,y1,x,y2,'#7C3AED',1,true)
      +`<line x1="${x-3}" y1="${y2}" x2="${xC}" y2="${y2}" stroke="#C4B5FD" stroke-width="0.6"/>`+T(x-4,(y1+y2)/2+3,lab,' text-anchor="end" fill="#7C3AED" font-size="13"'); };
  s+=arm(xC-12,R.zT,'z_T = '+fmt(R.zT)+'"');
  if(R.zCs!=null&&Math.abs(R.zCs)*sc>6) s+=arm(xC-62,R.zCs,'z_Cs = '+fmt(R.zCs)+'"');
  /* results line */
  const yR=MT+h*sc+(neg?44:30);
  s+=T(xA,yR,'T = '+fmt(R.T)+' kip'+(R.cmp.length?',  C_s = '+fmt(R.Cs)+' kip':'')+',  C_c = '+fmt(F.Cc)+' kip;  M_n = (T z_T'+(R.cmp.length?' + C_s z_Cs':'')+')/12 = '+fmt(F.Mn)+' kip-ft',' font-size="14" font-weight="bold"');
  s+=T(xA,yR+20,'ε_t = '+fmt(F.eps_t,5)+' → '+r.pf.cls.toLowerCase()+', φ = '+fmt(r.pf.phi,3)+';  φM_n = '+fmt(r.phiMn)+' kip-ft  ('+r.name+')',' font-size="14" font-weight="bold"');
  s+='</svg>';
  return s;
}
```

#### Code added — ASD frame
```js
/* CBVL (2026-11-05, Phase 5 graphics): the elastic (working-stress) stress diagram, from compute()'s own results. It is drawn at
   the allowable moment M_all of the inventory level (operating when inventory is off), where the controlling material is at its
   allowable stress. The other material's stress at M_all follows from the same capacity equations, which are linear in the
   stress (M_conc = C f_c z/12000, M_steel = A_s f_s z/12000): f_c = f_c,all·M_all/M_conc, f_s = f_s,all·M_all/M_steel. kd, z,
   C (= C_ff) and A_s are compute()'s. Display only: no rating value changes. */
function asdStressState(R){
  const inv=S.mode.inv!==false||!S.mode.op, lv=inv?'Inventory':'Operating', id=inv?'inv':'op';
  const fcA=inv?R.A.fc_inv:R.A.fc_op, fsA=inv?R.A.fs_inv:R.A.fs_op, Mc=inv?R.M_conc_inv:R.M_conc_op, Ms=inv?R.M_steel_inv:R.M_steel_op;
  const Mg=inv?R.M_inv:R.M_op, ctrl=inv?R.ctrl_inv:R.ctrl_op;
  const fc=Mc>0?fcA*Mg/Mc:NaN, fs=Ms>0?fsA*Mg/Ms:NaN;
  return {lv,id,fcA,fsA,Mc,Ms,Mg,ctrl,fc,fs,C:R.Cff*fc,T:R.As*fs};
}
/* arrowhead as a polygon (no <marker> id: the Report's print copy would resolve it to the hidden screen copy) */
function cbcArrowHeadA(x1,y1,x2,y2,col,L){ const a=Math.atan2(y2-y1,x2-x1), w=L*0.45, px=x2-L*Math.cos(a), py=y2-L*Math.sin(a);
  return '<polygon points="'+x2+','+y2+' '+(px+w*Math.sin(a))+','+(py-w*Math.cos(a))+' '+(px-w*Math.sin(a))+','+(py+w*Math.cos(a))+'" fill="'+col+'"/>'; }
function asdStressSVG(R){
  const P=asdStressState(R), hD=(R.h>R.d)?R.h:R.d+2, bD=R.shape==='rect'?R.b_w:R.b_eff;
  if(!(isFinite(P.fc)&&isFinite(P.fs)&&P.fc>0&&P.fs>0&&R.kd>0)) return '';
  const W=640, MT=50, sc=Math.min(240/hD,120/bD), H=Math.round(MT+hD*sc+68), x0=30;
  const Y=y=>MT+y*sc, oh=(bD-R.b_w)/2;
  const tx=(x,y,s,o)=>'<text x="'+x+'" y="'+y+'"'+(o||'')+'>'+s+'</text>';
  let s='<svg class="dwg asdsd" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" style="max-width:'+W+'px" font-family="Arial,Helvetica,sans-serif" font-size="10" fill="#0F172A">';
  /* section, to scale */
  const path=R.shape==='rect'?'M'+x0+','+Y(0)+' h'+(bD*sc)+' v'+(hD*sc)+' h'+(-bD*sc)+' Z'
    :'M'+x0+','+Y(0)+' h'+(bD*sc)+' v'+(R.h_f*sc)+' h'+(-oh*sc)+' v'+((hD-R.h_f)*sc)+' h'+(-R.b_w*sc)+' v'+(-(hD-R.h_f)*sc)+' h'+(-oh*sc)+' Z';
  s+='<path d="'+path+'" fill="#eceae4" stroke="#16304F" stroke-width="1.4"/>';
  /* compression zone: flange and web pieces down to kd (no clip-path id, so it prints from the Report's copy) */
  const hfl=R.shape==='rect'?hD:Math.min(R.h_f,hD);
  s+='<rect x="'+x0+'" y="'+Y(0)+'" width="'+(bD*sc)+'" height="'+(Math.min(R.kd,hfl)*sc)+'" fill="#93c5fd" opacity="0.55"/>';
  if(R.kd>hfl) s+='<rect x="'+(x0+oh*sc)+'" y="'+Y(hfl)+'" width="'+(R.b_w*sc)+'" height="'+((R.kd-hfl)*sc)+'" fill="#93c5fd" opacity="0.55"/>';
  s+='<line x1="'+(x0+(R.shape==='rect'?0:oh*sc))+'" y1="'+Y(R.d)+'" x2="'+(x0+(R.shape==='rect'?bD:oh+R.b_w)*sc)+'" y2="'+Y(R.d)+'" stroke="#DC2626" stroke-width="4" stroke-dasharray="1,5" stroke-linecap="round"/>';
  s+=tx(x0,MT-28,'Section (to scale)',' font-weight="bold"');
  /* neutral axis */
  s+='<line x1="'+(x0-6)+'" y1="'+Y(R.kd)+'" x2="'+(W-120)+'" y2="'+Y(R.kd)+'" stroke="#2563EB" stroke-dasharray="6,4" stroke-width="1"/>'+tx(W-116,Y(R.kd)+3,'N.A.',' fill="#2563EB"');
  /* stress diagram: compression (concrete) to the right, tension (steel, drawn as f_s/n) to the left, one straight line through N.A. */
  const xS=330, fMax=Math.max(P.fc,P.fs/R.n,1e-9), k=90/fMax, xT=xS-P.fs/R.n*k;
  s+=tx(xS-90,MT-28,'Elastic stresses at M_all ('+P.lv.toLowerCase()+'): \u2190 tension | compression \u2192',' font-weight="bold"');
  s+='<line x1="'+xS+'" y1="'+Y(0)+'" x2="'+xS+'" y2="'+Y(hD)+'" stroke="#94A3B8"/>';
  s+='<polygon points="'+xS+','+Y(0)+' '+(xS+P.fc*k)+','+Y(0)+' '+xS+','+Y(R.kd)+'" fill="#bfdbfe" stroke="#2563EB" stroke-width="1"/>';
  s+='<line x1="'+xS+'" y1="'+Y(R.d)+'" x2="'+xT+'" y2="'+Y(R.d)+'" stroke="#DC2626" stroke-width="2.5"/>'+cbcArrowHeadA(xS,Y(R.d),xT,Y(R.d),'#DC2626',11);
  s+='<line x1="'+(xS+P.fc*k)+'" y1="'+Y(0)+'" x2="'+xT+'" y2="'+Y(R.d)+'" stroke="#64748B" stroke-width="0.8" stroke-dasharray="3,3"/>';
  s+=tx(xS+P.fc*k+6,Y(0)+4,'f_c = '+grp(P.fc)+' psi'+(P.ctrl==='Concrete'?' (= allowable)':''),' font-weight="bold"');
  s+=tx(xT,Y(R.d)+18,'f_s = '+grp(P.fs)+' psi'+(P.ctrl==='Steel'?' (= allowable)':'')+'; drawn as f_s/n = '+grp(P.fs/R.n)+' psi (n = '+R.n+')',' font-weight="bold"');
  /* kd and z, right of the diagram */
  const xk=xS+230;
  s+='<line x1="'+(xS+P.fc*k+4)+'" y1="'+Y(0)+'" x2="'+(xk+4)+'" y2="'+Y(0)+'" stroke="#C4B5FD" stroke-width="0.6"/>';
  s+='<line x1="'+xk+'" y1="'+Y(0)+'" x2="'+xk+'" y2="'+Y(R.kd)+'" stroke="#334155"/>'+cbcArrowHeadA(xk,Y(R.kd),xk,Y(0),'#334155',8)+cbcArrowHeadA(xk,Y(0),xk,Y(R.kd),'#334155',8)+tx(xk+5,(Y(0)+Y(R.kd))/2+4,'kd = '+fmt(R.kd)+'"');
  const yC=Y(R.d-R.z), xz=xS+160;
  s+='<line x1="'+xz+'" y1="'+yC+'" x2="'+xz+'" y2="'+Y(R.d)+'" stroke="#7C3AED"/>'+cbcArrowHeadA(xz,Y(R.d),xz,yC,'#7C3AED',8)+cbcArrowHeadA(xz,yC,xz,Y(R.d),'#7C3AED',8)+tx(xz+5,(yC+Y(R.d))/2+4,'z = '+fmt(R.z)+'" (C to T)',' fill="#7C3AED"');
  s+='<line x1="'+xS+'" y1="'+yC+'" x2="'+(xz+4)+'" y2="'+yC+'" stroke="#C4B5FD" stroke-width="0.6"/><line x1="'+xS+'" y1="'+Y(R.d)+'" x2="'+(xz+4)+'" y2="'+Y(R.d)+'" stroke="#C4B5FD" stroke-width="0.6"/>';
  const yR=Y(hD)+34;
  s+=tx(x0,yR,'C = C_ff f_c = '+fmt(P.C/1000)+' kip,  T = A_s f_s = '+fmt(P.T/1000)+' kip;  M_all = '+fmt(P.Mg)+' kip-ft ('+P.ctrl.toLowerCase()+' controls)',' font-size="10.5" font-weight="bold"');
  s+=tx(x0,yR+15,'Section to scale; stresses to their own scale. The steel stress is drawn as f_s/n, so both stresses lie on one straight line through N.A.',' font-size="9" fill="#334155"');
  return s+'</svg>';
}
```

## 2026-11-05 — PR: claude/cbc-drawings, PR #806: https://github.com/mlococo88/All-Structural/pull/806 (CBDW: Drawings tab in the Beam Capacity tab — DXF and 11 × 17 drawing sheets: cross section, typical elevation, notes and schedule; display and export only, no result change)

### CBDW. Drawing sheets   [display and export only] [no result change]
- **Engineer request (2026-11-05, Phase 5 graphics, PR C):** a Drawings tab as Spread Footing / Light Pole, using `shared/dxf.js` (viewer, sheetSVG, printSheets, PRINT_NOTE, sheetBorder 0.25 in inset), with sheets on 11 × 17 at a standard scale:
  1. the beam cross section at 1"=1'-0" or 1-1/2"=1'-0", with dimensions, cover, a bar callout per layer, the stirrup size and spacing, and a section-properties note;
  2. the beam elevation with the stirrup layout, or a typical elevation with spacing zones;
  3. a notes / schedule sheet: materials, code, cover, and the Development & Splice lengths.
  - Hooks drawn correctly; title block from the project fields; Download DXF, Print sheet and Print all sheets.
  - `SharedDxf.validate` passes, and `dxf-print-sheets` checks the sheets.
- **Where the tab lives — decision (pending engineer review):** in the **Beam Capacity** tab (frame `#suite-frame-capacity`), after Visuals.
  - That frame holds everything a sheet draws: section, layers (`layerGeom`, `barXs`), cover, stirrups (`stirDia`), materials, code, project fields and results (`CC`).
  - It reads the Development & Splice lengths from the sibling frame's own functions (`readInputs`, `computeFactors`, `calcTension`, `calcHook`, `calcComp`, `calcTensSplice`, `calcCompSplice`, `rbInputErrors`), so no value is computed twice.
  - The ASD tab has no bar layout (A_s only), and Development & Splice has no section.
- **Changes in the Beam Capacity frame** (srcdoc; decoded and re-encoded with CRLF kept):
  - `<script src="shared/dxf.js"></script>` after `shared/projects-ui.js`.
  - `TABS()`: `["tabVisuals","Visuals"],["tabDrawings","Drawings"],["tabValid","Validation"]` (was `["tabVisuals","Visuals"],["tabValid","Validation"]`).
  - `buildOutput`: `case "tabDrawings": buildDrawingsTab(pg); break;`.
  - New block CBDW before `PERSISTENCE (§10)`: `CBDW_SC`, `CBDW`, `cbdwScName`, `cbdwIn`, `cbdwReq`, `cbdwStirHook`, `cbdwDev`, `cbdwBuild`, `cbdwEsc`, `buildDrawingsTab`. The code is below.
- **Shell:** `<script src="shared/dxf.js"></script>` after `shared/report.js`.
  - The frame prints through the shell's copy (`parent.SharedDxf.printSheets`), so the sheets print as the page, one 17 × 11 page each, and not inside the iframe.
  - Ctrl+P / Print still print the Report (checked).
- **Sheets** (model space, full size in inches, side by side; title block from `S.proj`: Project, Project No., Calculated By, Date, Checked By, Checked Date, Scale, Sheet title, Subject, "Concrete Beam Design Suite", n OF N):
  1. **BEAM CROSS SECTION**, 1 1/2" = 1'-0" if it fits, else 1", 3/4", 1/2" = 1'-0".
     - Shows the concrete (rectangle or T), the bars at true diameter and their `layerGeom` positions (positive-moment orientation, as entered), and the closed stirrup drawn as a bar of true diameter.
     - The stirrup's corners are bent to the minimum inside diameter (4 d_b #3–#5, 6 d_b #6–#8). It has two 135° hooks at the top-left corner with a 6 d_b extension, not less than 3 in in ACI mode (ACI 318-19 25.3.2 / Table 25.3.2; AASHTO 10th 5.10.2.1(c), Table 5.10.2.3-1).
     - Interior legs (3 or 4 legs) are drawn straight and noted "interior legs: detailer".
     - Dimensions: b_w, h (b_f, h_f), clear cover in both directions.
     - A callout per layer ("3-#5 BOTTOM", "… TOP", "… LAYER 2") and the stirrup callout (size, spacing, legs, hook, bend).
     - Section-properties table: b_w × h, A_g, I_g (`servicecalc`), A_s bottom / top, bar centre depths, cover provided / required, and φM_n positive / negative (`CC.both`).
  2. **TYPICAL BEAM ELEVATION**, 1" = 1'-0" if it fits, else 3/4", 1/2", 1/4" = 1'-0".
     - The tool has no span, so it shows a typical length max(4h, 10s) with break lines at both ends, the bars continuous and the stirrups at s.
     - Chain dimension n@s and h. One spacing zone, labelled with s_max and its source (`govSmaxInfo`), with "s > s_max: see Detailing tab" when it fails.
     - A note that no span, supports or cutoffs are modelled.
  3. **NOTES AND SCHEDULE**, 3" = 1'-0" if it fits, else 1 1/2", 1", 3/4" = 1'-0" (the scale of the hook detail).
     - General notes: code, f′c, λ, aggregate, f_y, f_yt (and the design f_yt), cover, hooks, and that lengths and cutoffs are not determined.
     - Bar schedule: one row per layer, plus the stirrup with its hook and A_v.
     - Development & splice lengths from the Development & Splice tab: bar, code, f′c / f_y, ℓ_d, ℓ_dh, ℓ_dc, tension lap splice (class) or "not permitted", and compression lap splice, with references. Each length is **rounded up to 1/8 in, with the tab's value beside it**. A flag shows when that bar size is not a size of this section.
     - The 90° standard hook of that bar drawn to scale: ℓ_dh to the outside face of the bend, a bend of 6 / 8 / 10 d_b (or the entered R in AASHTO mode) and the 12 d_b tail (ACI Table 25.3.1 / AASHTO 5.10.2.1, Table 5.10.2.3-1). This is the same geometry as the Dev tab's hook drawing (CBSB #802).
     - Without the suite (frame opened alone) or with a Dev input error, the sheet says so instead.
- **Text:** the DXF is R12 (ASCII). ≥, ≤, φ, ², ⁴, ℓ, λ and ′ are written out (>=, PHI, ^2, L, LAMBDA, '). ° and Ø stay, because `SharedDxf.str` makes them %%d / %%c.
- **Saved data:** the chosen sheet is stored per browser in the new key `rcbeam_dwgSheet_v1` (tool prefix). It is not in the project, the autosave or the export. `S.ui.tab` may now be "tabDrawings"; older saves are unaffected. No key or format changed.
- **Decisions (pending engineer review):**
  - The tab lives in the Beam Capacity frame (above).
  - The elevation is typical, not a span (the tool has no span, supports or cutoffs). It has one spacing zone, the entered s.
  - Development / splice lengths are rounded up, never down, on the sheet.
  - Hook positions: both 135° stirrup hooks at the top-left corner. Interior legs are left to the detailer.
  - The section is drawn in the positive-moment orientation (bottom face = the "tension" layers).
- **Tests:** `tests/smoke/dxf-print-sheets.mjs` gains a `cbc` entry and a frame option (`fr`). The buttons, `known` and `n` are evaluated in the frame, while the print box and the PDFs are in the top page. The other tools are unchanged (sf, spc re-run).
- **How verified (headless Chromium):**
  - `dxf-print-sheets --tool cbc`:
    - Print sheet gives 1 page, 1224 × 792 pt, with the outer border at 18 pt.
    - b_w × h = 12 × 18 in at 1 1/2" = 1'-0" measured 108.00 × 162.00 pt (expected 108 × 162).
    - Print all gives 3 pages of 17 × 11. The box and style are removed. Ctrl+P prints the Report (49 letter pages, no sheet). 0 console errors.
  - `SharedDxf.validate`: ok (POLYLINE, CIRCLE, LINE, ARC, TEXT, DIMENSION; 11 layers) for default, a 48 × 30 T-beam, a 10 × 48 deep beam (3 layers) and a 24 × 36 beam with 4-leg #5 stirrups. Scales: 1 1/2", 1 1/2", 1" and 1 1/2" for the section, and 3" for notes.
  - Sheets and printed PDFs looked at.
  - Results: origin/main vs the branch, cases default, aa100, aci100 and excess. `computeAll`, `allChecks`, ASD and Dev are identical. The text differences are only the new Drawings tab and the tab bar.
  - `check-syntax` (all), `phone-layout --tool cbc` and `run.mjs report steps steps-groups report-wiring` pass.
- **Governing provision:** none changed (drawing geometry only, cited above). **Other copies:** none.

#### Code added — Beam Capacity frame (re-apply by hand)
```js
/* =====================================================================
   DRAWINGS tab (CBDW, 2026-11-05, Phase 5 graphics): drawing sheets, 11 x 17 (B-size) at a standard plot scale
   As Spread Footing (SFDW), Light Pole (LPDW) and Section Property Calculator (SPDW): one DXF R12 file (shared/dxf.js:
   SharedDxf.drawing -> toDXF), each sheet a 17 x 11 in sheet at its plot scale inside its border (SharedDxf.sheetBorder, 0.25 in
   inside the paper edge) and title block, side by side in model space, full size in inches; previewed from the same entities
   (SharedDxf.sheetSVG, SharedDxf.viewer) and printed one 11 x 17 landscape page per sheet at its plot scale
   (SharedDxf.printSheets; in the suite through the shell's copy, so the page prints as the shell, not inside this frame).
     1. BEAM CROSS SECTION: the section as entered, 1 1/2" = 1'-0" or 1" = 1'-0" (the larger that fits; then 3/4", 1/2"),
        dimensions, clear cover, a callout per layer (n-#size), the closed stirrup with its 135-degree hooks, a section-properties note.
     2. TYPICAL BEAM ELEVATION: the tool checks a section, not a span, so a typical length with the entered stirrup spacing
        (one spacing zone), break lines at both ends.
     3. NOTES AND SCHEDULE: materials, code, cover, bar schedule, and the development / splice lengths of the Development &
        Splice tab (read from that tab's own functions in the suite), with its 90-degree standard hook drawn to scale.
   Display and export only: geometry from layerGeom / barXs / stirDia (as svgSection), values from CC and the Development &
   Splice tab's results; nothing is computed for design. Hook and bend geometry (drawing only): stirrup 135-degree hooks with a
   6 d_b extension (ACI: not less than 3 in) and the minimum inside bend diameter 4 d_b (#3-#5) / 6 d_b (#6-#8) (ACI 318-19
   25.3.2, Table 25.3.2; AASHTO 10th 5.10.2.1(c), Table 5.10.2.3-1); 90-degree hooks of longitudinal bars 12 d_b with 6 / 8 / 10 d_b
   (ACI Table 25.3.1; AASHTO 5.10.2.1, Table 5.10.2.3-1).
   Saved: the chosen sheet, per browser, key rcbeam_dwgSheet_v1 (not in the project, the autosave or the export).
   ===================================================================== */
const CBDW_SC=[[8,'1 1/2" = 1\'-0"'],[12,'1" = 1\'-0"'],[16,'3/4" = 1\'-0"'],[24,'1/2" = 1\'-0"'],[4,'3" = 1\'-0"'],[48,'1/4" = 1\'-0"']];
const CBDW={W:17,H:11,m:0.375,tbH:1.0,key:'rcbeam_dwgSheet_v1',cur:null,B:null};
const cbdwScName=k=>(CBDW_SC.find(q=>q[0]===k)||[0,'1:'+k])[1];
const cbdwIn=v=>SharedDxf.fmtIn(v);
/* a required length on the sheet: rounded UP to 1/8 in (never shorter than the tab's value), with the tab's value beside it */
const cbdwReq=v=>isFinite(v)?SharedDxf.fmtIn(Math.ceil(v*8-1e-9)/8)+' ('+fmt(v,2)+')':'-';
/* the stirrup / tie hook and bend (drawing only; see the header) */
function cbdwStirHook(sz){ const ds=REBAR[sz].d, n=parseInt(sz,10), Di=(n<=5?4:6)*ds, ext=S.code==='ACI'?Math.max(6*ds,3):6*ds;
  return {ds,Di,ext,rc:Di/2+ds/2,ref:S.code==='ACI'?'ACI 318-19 25.3.2, TABLE 25.3.2':'AASHTO LRFD 10TH ED. 5.10.2.1(c), TABLE 5.10.2.3-1'}; }
/* the Development & Splice tab's results (suite: the sibling frame; null when not there or it has an input error) */
function cbdwDev(){
  try{ const P=window.parent; if(!P||P===window) return null;
    const fr=P.document.getElementById('suite-frame-dev'), W=fr&&fr.contentWindow; if(!W||!W.readInputs||!W.computeFactors) return null;
    const inp=W.readInputs(), f=W.computeFactors(inp);
    if(W.rbInputErrors&&W.rbInputErrors(inp,f).length) return {err:true};
    const t=W.calcTension(inp,f);
    return {inp,f,t,h:W.calcHook(inp,f),c:W.calcComp(inp,f),ts:W.calcTensSplice(inp,f,t),cs:W.calcCompSplice(inp,f),
      lapNo:W.lapProhibited?W.lapProhibited(inp,f):false};
  }catch(e){ return null; }
}
function cbdwBuild(){
  if(!window.SharedDxf) throw new Error('shared/dxf.js is not loaded');
  if(!CC||VALIDATION.blockers.length) throw new Error('no results (input error)');
  const D=SharedDxf.drawing({prefix:'CB-',fmt:cbdwIn}), SH=[], p=S.proj||{};
  /* DXF R12 text is ASCII (SharedDxf.str writes other characters as \U+XXXX, which the preview shows as typed): the symbols used
     here are written out (degree and diameter stay: SharedDxf.str makes them %%d / %%c) */
  const AS=s=>String(s==null?'':s).replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/φ/g,'PHI ').replace(/²/g,'^2').replace(/⁴/g,'^4').replace(/ℓ/g,'L').replace(/λ/g,'LAMBDA').replace(/′/g,"'").replace(/[–—]/g,'-').replace(/·/g,'x').replace(/&amp;/g,'&');
  const T0=D.text, D0=D.dim; D.text=(l,x,y,hh,s,j,rot)=>T0(l,x,y,hh,AS(s),j,rot); D.dim=(l,p1,p2,b,ang,txt)=>D0(l,p1,p2,b,ang,txt==null?txt:AS(txt));
  const L={conc:D.layer('CONC',7),bar:D.layer('REBAR',1),stir:D.layer('STIRRUP',30),dim:D.layer('DIMS',3),txt:D.layer('TEXT',7),
    ldr:D.layer('LEADER',3),tbl:D.layer('TABLE',7),tb:D.layer('TBLK',7),br:D.layer('BRDR',7),brk:D.layer('BREAK',8),hid:D.layer('HIDDEN',8,'HIDDEN')};
  const AW=CBDW.W-2*CBDW.m-0.5, AH=CBDW.H-2*CBDW.m-CBDW.tbH-0.6;
  let ox=0;
  function sheet(id,title,content,ks,src){
    const i0=D.mark(); let k=null, over=false, ret=null;
    for(const kk of ks){ D.E.length=i0; D.k=kk; D.h=0.1*kk; ret=content(kk)||null; const b=D.bbox(i0);
      if(!isFinite(b[0])||((b[2]-b[0])/kk<=AW&&(b[3]-b[1])/kk<=AH)){ k=kk; break; } }
    if(k===null){ k=ks[ks.length-1]; over=true; }
    const P=k, b=D.bbox(i0), W=CBDW.W*P, H=CBDW.H*P, m=CBDW.m*P, tb=CBDW.tbH*P;
    const cx=ox+W/2, cy=m+tb+0.3*P+(AH*P)/2;
    if(isFinite(b[0])) D.move(i0,cx-(b[0]+b[2])/2,cy-(b[1]+b[3])/2);
    D.k=P; D.h=0.1*P;
    SharedDxf.sheetBorder(D,L.br,ox,W,H,P); D.rect(L.br,ox+m,m,ox+W-m,H-m);
    const x0=ox+m, y0=m, w=(CBDW.W-2*CBDW.m)*P, r=tb/2, sc=(ret&&ret.scale)||cbdwScName(k);
    D.rect(L.tb,x0,y0,x0+w,y0+tb); D.line(L.tb,x0,y0+r,x0+w,y0+r);
    const row1=[['PROJECT',p.name,4.25],['PROJECT NO.',p.num,2],['CALCULATED BY',p.by,2],['DATE',p.date,1.75],['CHECKED BY',p.chk,2],['CHECKED DATE',p.chkDate,1.75],['SCALE',sc,2.5]];
    const row2=[['SHEET TITLE',title,6.25],['SUBJECT',p.subj,3],['DRAWN BY','CONCRETE BEAM DESIGN SUITE',4],['SHEET','?',3]];
    let sheetEnt=null;
    [[row1,y0+r],[row2,y0]].forEach(([row,yb])=>{ let x=x0; row.forEach(([lab,val,cw],ci)=>{
      D.text(L.tb,x+0.05*P,yb+r-0.11*P,0.065*P,lab,0);
      const mx=Math.floor((cw-0.12)/(0.13*0.9)); D.text(L.tb,x+0.05*P,yb+0.1*P,0.13*P,String(val==null||val===''?'—':val).toUpperCase().slice(0,mx),0);
      if(lab==='SHEET') sheetEnt=D.E[D.E.length-1];
      x+=cw*P; if(ci<row.length-1) D.line(L.tb,x,yb,x,yb+r); }); });
    const sh={id,title,k,i0,i1:D.mark(),ox,W,H,over,sheetEnt,src,scale:sc,known:ret&&ret.known}; SH.push(sh); ox+=W+1*P; return sh;
  }
  function table(x0,y0,head,rows,hh,right){
    const rh=hh*2, cw=head.map((hd,c)=>Math.max(String(hd).length,...rows.map(r=>String(r[c]==null?'':r[c]).length))*hh*0.82+1.9*hh);
    const tot=cw.reduce((a,b)=>a+b,0); let y=y0;
    const line=yy=>D.line(L.tbl,x0,yy,x0+tot,yy);
    line(y); [head,...rows].forEach((r,ri)=>{ let x=x0; r.forEach((v,c)=>{ const rt=right&&right.includes(c)&&ri>0; D.text(L.tbl,rt?x+cw[c]-0.8*hh:x+0.8*hh,y-rh+0.6*hh,hh,String(v==null?'':v),rt?2:0); x+=cw[c]; });
      y-=rh; line(y); if(ri===0) line(y+0.12*hh); });
    let x=x0; [0,...cw].forEach(w=>{ x+=w; D.line(L.tbl,x,y0,x,y); });
    return {w:tot,h:y0-y};
  }
  /* a bar of diameter t drawn to scale along a centre-line path of lines and arcs: both faces (offset +-t/2) */
  function barPath(l,segs,t){ segs.forEach(sg=>{
    if(sg.a){ [sg.r-t/2,sg.r+t/2].forEach(rr=>{ if(rr>1e-6) D.arc(l,sg.c[0],sg.c[1],rr,sg.a0,sg.a1); }); return; }
    const dx=sg.x2-sg.x1, dy=sg.y2-sg.y1, Ls=Math.hypot(dx,dy)||1, nx=-dy/Ls*t/2, ny=dx/Ls*t/2;
    D.line(l,sg.x1+nx,sg.y1+ny,sg.x2+nx,sg.y2+ny); D.line(l,sg.x1-nx,sg.y1-ny,sg.x2-nx,sg.y2-ny); }); }
  const pt=(c,r,a)=>[c[0]+r*Math.cos(a*Math.PI/180),c[1]+r*Math.sin(a*Math.PI/180)];
  const {bw,h,bf,hf,type}=S.sec, tee=type==='tee', cc=S.cover.cc, G=layerGeom(false);
  const hk=S.stir.present?cbdwStirHook(S.stir.size):null;
  const faceOf=Lr=>Lr.face==='compression'?'TOP':'BOTTOM';
  const layerName=(Lr,j)=>{ const same=G.filter(q=>q.face===Lr.face), k=same.indexOf(Lr); return faceOf(Lr)+(same.length>1?' LAYER '+(k+1):''); };
  const svc=servicecalc(CC.govRow.F,false), B2=CC.both||bothSenses();
  const AsF=f=>G.filter(q=>q.face===f).reduce((s,q)=>s+q.As,0);

  /* ---------- 1. BEAM CROSS SECTION ---------- */
  sheet('sec','BEAM CROSS SECTION',P=>{
    const th=0.09*P, i0=D.mark();
    /* concrete: y up from the bottom; x from the centre line */
    if(tee) D.pline(L.conc,[[-bw/2,0],[bw/2,0],[bw/2,h-hf],[bf/2,h-hf],[bf/2,h],[-bf/2,h],[-bf/2,h-hf],[-bw/2,h-hf]],true);
    else D.rect(L.conc,-bw/2,0,bw/2,h);
    /* longitudinal bars, true size, at their positions (layerGeom, positive-moment convention: physical) */
    G.forEach(Lr=>{ barXs(Lr.n,Lr.db).forEach(x=>D.circle(L.bar,x,h-Lr.yTop,Lr.db/2)); });
    /* closed stirrup: centre line at the cover, corners bent to the minimum inside diameter, 135-degree hooks at the top-left corner */
    if(hk){ const xL=-bw/2+cc+hk.ds/2, xR=bw/2-cc-hk.ds/2, yB=cc+hk.ds/2, yT=h-cc-hk.ds/2, rc=hk.rc;
      const cTL=[xL+rc,yT-rc], cTR=[xR-rc,yT-rc], cBR=[xR-rc,yB+rc], cBL=[xL+rc,yB+rc];
      const a45=pt(cTL,rc,45), a225=pt(cTL,rc,225), u=Math.SQRT1_2;
      const segs=[
        {x1:a45[0]+hk.ext*u,y1:a45[1]-hk.ext*u,x2:a45[0],y2:a45[1]},            /* hook 1 extension (end of the left leg's hook) */
        {a:1,c:cTL,r:rc,a0:45,a1:180},                                            /* hook 1 bend 135 degrees (90 + 45) */
        {x1:xL,y1:yT-rc,x2:xL,y2:yB+rc},{a:1,c:cBL,r:rc,a0:180,a1:270},
        {x1:xL+rc,y1:yB,x2:xR-rc,y2:yB},{a:1,c:cBR,r:rc,a0:270,a1:360},
        {x1:xR,y1:yB+rc,x2:xR,y2:yT-rc},{a:1,c:cTR,r:rc,a0:0,a1:90},
        {x1:xR-rc,y1:yT,x2:xL+rc,y2:yT},
        {a:1,c:cTL,r:rc,a0:90,a1:225},                                            /* hook 2 bend 135 degrees */
        {x1:a225[0],y1:a225[1],x2:a225[0]+hk.ext*u,y2:a225[1]-hk.ext*u}];        /* hook 2 extension */
      barPath(L.stir,segs,hk.ds);
      /* interior legs (3 or 4 legs): straight legs between the faces; their hooks are by the detailer (noted) */
      for(let j=1;j<=S.stir.legs-2;j++){ const x=xL+(xR-xL)*j/(S.stir.legs-1); barPath(L.stir,[{x1:x,y1:yB,x2:x,y2:yT}],hk.ds); }
      /* stirrup callout, leader to the right leg */
      const tx=(tee?bf:bw)/2+1.6*P, ty=h*0.62;
      D.line(L.ldr,xR+hk.ds/2,ty-0.03*P,tx-0.05*P,ty+0.05*P);
      ['#'+S.stir.size+' CLOSED STIRRUP @ '+cbdwIn(S.stir.s)+' O.C., '+S.stir.legs+' LEGS'+(S.stir.legs>2?' (INTERIOR LEGS: DETAILER)':''),
       '135° HOOKS, '+cbdwIn(hk.ext)+' EXT. ('+(S.code==='ACI'?'6d_b, ≥ 3"':'6d_b')+'), BEND Ø '+cbdwIn(hk.Di)+' ('+(parseInt(S.stir.size,10)<=5?4:6)+'d_b)',
       hk.ref].forEach((s,j)=>D.text(L.txt,tx,ty-j*0.16*P,th,s,0));
    }
    /* bar callouts per layer: left of the section, leader to the first bar */
    const xl=-(tee?bf:bw)/2-1.2*P;
    G.slice().sort((a,b)=>a.yTop-b.yTop).forEach((Lr,j,A)=>{ const y=h-Lr.yTop, xs=barXs(Lr.n,Lr.db), yy=y+(j-(A.length-1)/2)*0.0;
      D.text(L.txt,xl,yy-0.04*P,th,Lr.n+'-#'+Lr.size+' '+layerName(Lr),2); D.line(L.ldr,xl+0.05*P,yy,xs[0]-Lr.db/2,y); D.circle(L.ldr,xs[0],y,0.02*P); });
    /* dimensions: b_w, h, b_f / h_f, clear cover to the stirrup (or to the bars without stirrups), d per layer from the top */
    D.dimH(L.dim,-bw/2,bw/2,-0.5*P,0);
    D.dimV(L.dim,0,h,(tee?bf:bw)/2+0.5*P,(tee?bf:bw)/2);
    if(tee){ D.dimH(L.dim,-bf/2,bf/2,h+0.45*P,h); D.dimV(L.dim,h-hf,h,-bf/2-0.45*P,-bf/2); }
    D.dimH(L.dim,-bw/2,-bw/2+cc,-0.95*P,0,'<> CLR');
    D.dimV(L.dim,0,cc,bw/2+(tee?(bf-bw)/2:0)+1.0*P,bw/2,'<> CLR');
    const sb=D.bbox(i0);
    D.text(L.txt,(sb[0]+sb[2])/2,sb[1]-0.4*P,0.16*P,'SECTION A-A',1);
    D.text(L.txt,(sb[0]+sb[2])/2,sb[1]-0.62*P,0.09*P,'SCALE '+cbdwScName(P)+';  POSITIVE-MOMENT ORIENTATION (TENSION FACE BOTTOM), AS ENTERED',1);
    /* section properties note, to the right */
    const nx=sb[0]; let ny=sb[1]-1.0*P;
    D.text(L.txt,nx,ny,0.13*P,'SECTION PROPERTIES',0); ny-=0.28*P;
    const rows=[['b_w × h',cbdwIn(bw)+' × '+cbdwIn(h)],...(tee?[['b_f × h_f',cbdwIn(bf)+' × '+cbdwIn(hf)]]:[]),
      ['A_g',fmt(tee?bf*hf+bw*(h-hf):bw*h,1)+' in²'],['I_g (gross, bars neglected)',fmt(svc.Ig,0)+' in⁴'],
      ['A_s bottom / top',fmt(AsF('tension'),2)+' / '+fmt(AsF('compression'),2)+' in²'],
      ...G.map(Lr=>['TOP OF SECTION TO '+Lr.n+'-#'+Lr.size+' '+layerName(Lr)+' (BAR CENTRE)',cbdwIn(Lr.yTop)]),
      ['CLEAR COVER (PROVIDED / REQUIRED)',cbdwIn(cc)+' / '+cbdwIn(S.cover.req)],
      ['φM_n POSITIVE / NEGATIVE',fmt(B2.pos.phiMn,1)+' / '+fmt(B2.neg.phiMn,1)+' kip-ft']];
    const t=table(nx,ny,['ITEM','VALUE'],rows,0.085*P);
    D.text(L.txt,nx,ny-t.h-0.2*P,0.07*P,'VALUES FROM THE BEAM CAPACITY TAB (INPUT ECHO, SERVICEABILITY, SUMMARY "SECTION CAPACITIES").',0);
    return {known:{w:bw/P,h:h/P,what:'concrete b_w × h = '+bw+' × '+h+' in'}};
  },[8,12,16,24],['tabInputEcho','Input Echo']);

  /* ---------- 2. TYPICAL BEAM ELEVATION ---------- */
  sheet('elev','TYPICAL BEAM ELEVATION',P=>{
    const th=0.09*P, sSp=S.stir.present?S.stir.s:null, info=govSmaxInfo();
    const Lel=Math.max(4*h,sSp?10*sSp:4*h), nS=sSp?Math.floor((Lel-sSp)/sSp)+1:0, x0s=sSp?(Lel-(nS-1)*sSp)/2:0;
    /* concrete with break lines at both ends (the length is not a span) */
    const zig=x=>[[x,0],[x,h*0.42],[x-0.12*P,h*0.47],[x+0.12*P,h*0.53],[x,h*0.58],[x,h]];
    D.line(L.conc,0,0,Lel,0); D.line(L.conc,0,h,Lel,h); if(tee) D.line(L.hid,0,h-hf,Lel,h-hf,D.ltype('HIDDEN'));
    D.pline(L.brk,zig(0),false); D.pline(L.brk,zig(Lel),false);
    G.forEach(Lr=>{ const y=h-Lr.yTop; D.line(L.bar,0.2*P,y-Lr.db/2,Lel-0.2*P,y-Lr.db/2); D.line(L.bar,0.2*P,y+Lr.db/2,Lel-0.2*P,y+Lr.db/2); });
    if(sSp){ const ds=hk.ds, xs=[];
      for(let i=0;i<nS;i++){ const x=x0s+i*sSp; xs.push(x); D.line(L.stir,x-ds/2,cc,x-ds/2,h-cc); D.line(L.stir,x+ds/2,cc,x+ds/2,h-cc); }
      D.chainH(L.dim,xs,h+0.45*P,h);
      D.dimH(L.dim,0,Lel,-0.95*P,0,'<> SHOWN (TYPICAL LENGTH, NOT A SPAN)');
      const zt='ZONE 1 (THE ONLY ZONE): #'+S.stir.size+' CLOSED STIRRUPS @ '+cbdwIn(sSp)+' O.C.'+(info?';  s_max = '+cbdwIn(info.smax)+' ('+String(info.src).toUpperCase()+')'+(sSp>info.smax+1e-9?' — s > s_max: SEE DETAILING TAB':''):'');
      D.text(L.txt,0,h+1.0*P,th,zt,0);
    } else D.text(L.txt,0,h+0.6*P,th,'NO STIRRUPS SPECIFIED',0);
    D.dimV(L.dim,0,h,-0.5*P,0);
    G.forEach((Lr,j)=>{ const y=h-Lr.yTop; D.text(L.txt,Lel+0.35*P,y-0.04*P,th,Lr.n+'-#'+Lr.size+' '+layerName(Lr)+' (CONT.)',0); D.line(L.ldr,Lel+0.3*P,y,Lel-0.2*P,y); });
    const sb=D.bbox();
    D.text(L.txt,Lel/2,-1.5*P,0.16*P,'TYPICAL BEAM ELEVATION',1);
    D.text(L.txt,Lel/2,-1.72*P,0.09*P,'SCALE '+cbdwScName(P)+';  THE TOOL CHECKS ONE CROSS SECTION: NO SPAN, SUPPORTS OR BAR CUTOFFS ARE MODELLED (SECTION A-A, SHEET 1)',1);
    return {known:{w:Lel/P,what:'length shown '+cbdwIn(Lel)}};
  },[12,16,24,48],['tabDetail','Detailing']);

  /* ---------- 3. NOTES AND SCHEDULE ---------- */
  const DV=cbdwDev();
  sheet('notes','NOTES AND SCHEDULE',P=>{
    const th=0.09*P, ACI=S.code==='ACI', notes=[
      'DESIGN CODE: '+(ACI?'ACI 318-19':'AASHTO LRFD BRIDGE DESIGN SPECIFICATIONS, 10TH ED. (2024)')+' (STRENGTH DESIGN, ONE CROSS SECTION).',
      "CONCRETE: f'c = "+fmt(S.mat.fc,2)+' KSI ('+Math.round(S.mat.fc*1000)+' PSI), λ = '+fmt(S.mat.lambda,2)+', MAX. AGGREGATE '+cbdwIn(S.mat.dagg)+'.',
      'LONGITUDINAL REINFORCEMENT: f_y = '+fmt(S.mat.fy,0)+' KSI.',
      'TRANSVERSE REINFORCEMENT: f_yt = '+fmt(S.mat.fyt,0)+' KSI (DESIGN VALUE USED: '+fmt(fytDesign(),0)+' KSI).',
      'CLEAR COVER: '+cbdwIn(cc)+' TO THE STIRRUPS (REQUIRED '+cbdwIn(S.cover.req)+', '+String(S.cover.exposure||'').toUpperCase()+').',
      'STANDARD HOOKS AND BENDS: '+(ACI?'ACI 318-19 25.3':'AASHTO 5.10.2')+'. STIRRUP HOOKS 135°, 6d_b'+(ACI?' (≥ 3")':'')+' EXTENSION.',
      'BAR LENGTHS, CUTOFFS AND SPLICE LOCATIONS ARE NOT DETERMINED BY THIS TOOL (ONE CROSS SECTION).'];
    D.text(L.txt,0,0.35*P,0.15*P,'GENERAL NOTES',0);
    notes.forEach((s,j)=>D.text(L.txt,0,-(0.05+0.2*j)*P,th,(j+1)+'. '+s,0));
    let y=-(0.3+0.2*notes.length)*P;
    D.text(L.txt,0,y,0.15*P,'BAR SCHEDULE (ONE CROSS SECTION)',0); y-=0.15*P;
    const rows=G.map((Lr,j)=>['L'+(j+1),'#'+Lr.size,String(Lr.n),layerName(Lr),'STRAIGHT (LENGTH BY SPAN)',fmt(Lr.As,2)]);
    if(hk) rows.push(['S1','#'+S.stir.size,S.stir.legs+' LEGS','CLOSED STIRRUP @ '+cbdwIn(S.stir.s),'135° HOOKS '+cbdwIn(hk.ext)+', BEND Ø '+cbdwIn(hk.Di),fmt(S.stir.legs*REBAR[S.stir.size].a,2)+' (A_v)']);
    const t1=table(0,y,['MARK','SIZE','NO.','LOCATION','SHAPE','A_s (IN²)'],rows,th,[5]); y-=t1.h+0.45*P;
    D.text(L.txt,0,y,0.15*P,'DEVELOPMENT AND SPLICE LENGTHS (DEVELOPMENT & SPLICE TAB)',0); y-=0.15*P;
    let hook=null;
    if(!DV) D.text(L.txt,0,y-0.15*P,th,'NOT AVAILABLE HERE: OPEN THE SUITE (CONCRETE BEAM CAPACITY.HTML) AND THE DEVELOPMENT & SPLICE TAB.',0);
    else if(DV.err) D.text(L.txt,0,y-0.15*P,th,'NOT SHOWN: THE DEVELOPMENT & SPLICE TAB HAS AN INPUT ERROR.',0);
    else { const i=DV.inp, f=DV.f, A=f.AASHTO, sz=String(i.barSize), inLay=G.some(q=>String(q.size)===sz);
      const r2=[['BAR','#'+sz+(inLay?'':' (NOT A SIZE OF THIS SECTION)'),'—'],['CODE',A?'AASHTO LRFD 10TH ED. 5.10.8':'ACI 318-19 25.4, 25.5','—'],
        ["f'c / f_y",fmt(i.fc,0)+' / '+fmt(i.fy,0)+' PSI','—'],
        ['TENSION DEVELOPMENT ℓ_d',cbdwReq(DV.t.ld),A?'5.10.8.2.1a':'25.4.2'],
        ['STANDARD HOOK ℓ_dh (90°)',cbdwReq(DV.h.ldh),A?'5.10.8.2.4a':'25.4.3'],
        ['COMPRESSION DEVELOPMENT ℓ_dc',cbdwReq(DV.c.ldc),A?'5.10.8.2.2a':'25.4.9'],
        ['TENSION LAP SPLICE, CLASS '+String(i.tensClass||'B'),DV.lapNo?'NOT PERMITTED':cbdwReq(DV.ts.lst),A?'5.10.8.4.3a':'25.5.2'],
        ['COMPRESSION LAP SPLICE',cbdwReq(DV.cs.lsc),A?'5.10.8.4.5a':'25.5.5']];
      const t2=table(0,y,['ITEM','VALUE','REFERENCE'],r2,th,[1]); y-=t2.h;
      D.text(L.txt,0,y-0.2*P,0.07*P,'LENGTHS ROUNDED UP TO 1/8" (THE TAB\'S VALUE IN BRACKETS), FOR THAT TAB\'S BAR AND INPUTS (c_b, K_tr, FACTORS): CHECK THEY MATCH THIS SECTION.',0);
      /* the 90-degree standard hook of that bar, to scale, right of the tables */
      const db=f.db, nb=parseInt(sz,10), Dm=(nb<=8?6:(nb<=11?8:10))*db, Rc=(A&&DV.h.R>0)?DV.h.R:Dm/2+db/2, ldh=DV.h.ldh, tail=12*db;
      const hx=Math.max(t1.w,t2.w)+2.2*P, hy=-0.3*P, yo=hy-ldh, yc=yo+db/2;
      barPath(L.bar,[{x1:hx,y1:hy,x2:hx,y2:yc+Rc},{a:1,c:[hx+Rc,yc+Rc],r:Rc,a0:180,a1:270},{x1:hx+Rc,y1:yc,x2:hx+Rc+tail,y2:yc}],db);
      D.line(L.dim,hx-0.6*P,hy,hx+0.6*P,hy,D.ltype('DASHED')); D.text(L.txt,hx+0.65*P,hy-0.04*P,th,'CRITICAL SECTION',0);
      D.dimV(L.dim,yo,hy,hx-0.7*P,hx-db/2,'ℓ_dh = '+cbdwReq(ldh));
      D.dimH(L.dim,hx+Rc,hx+Rc+tail,yo-0.45*P,yo,'12d_b = <>');
      D.text(L.txt,hx+Rc+tail+0.15*P,yc-0.04*P,th,'BEND Ø '+cbdwIn(A&&DV.h.Rentered?2*Rc-db:Dm)+(A&&DV.h.Rentered?' (ENTERED R)':' ('+(nb<=8?6:(nb<=11?8:10))+'d_b)'),0);
      D.text(L.txt,hx,yo-1.1*P,0.12*P,'STANDARD 90° HOOK, #'+sz,0);
      D.text(L.txt,hx,yo-1.3*P,0.075*P,'SCALE '+cbdwScName(P)+';  ℓ_dh TO THE OUTSIDE FACE OF THE BEND; '+(A?'AASHTO 5.10.2.1, TABLE 5.10.2.3-1':'ACI 318-19 TABLE 25.3.1'),0);
      hook={w:tail/P};
    }
    return {known:hook?{w:hook.w,what:'hook tail 12 d_b'}:null};
  },[4,8,12,16],['tabDetail','Detailing']);
  SH.forEach((s,j)=>{ s.sheetEnt.s=SharedDxf.str((j+1)+' OF '+SH.length); });
  return {D,S:SH,dev:DV};
}
function cbdwEsc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function buildDrawingsTab(pg){
  const T=el('div'); pg.appendChild(T);
  if(!window.SharedDxf){ T.appendChild(el('div','errBox','shared/dxf.js is not loaded: keep the shared folder next to this file.')); return; }
  let B; try{ B=cbdwBuild(); }catch(e){ T.appendChild(el('div','errBox','The drawings could not be drawn: '+(e&&e.message))); return; }
  CBDW.B=B;
  let want=CBDW.cur; if(!want){ try{ want=localStorage.getItem(CBDW.key)||''; }catch(e){ want=''; } }
  const cur=B.S.find(s=>s.id===want)||B.S[0]; CBDW.cur=cur.id;
  const PD=(()=>{ try{ const P=window.parent; return P&&P!==window&&P.SharedDxf&&P.SharedDxf.printSheets?P.SharedDxf:SharedDxf; }catch(e){ return SharedDxf; } })();
  T.innerHTML='<div class="btnRow"><label style="font-size:9pt">Sheet <select id="cbdwSheet">'+B.S.map((s,j)=>'<option value="'+s.id+'"'+(s===cur?' selected':'')+'>'+(j+1)+'. '+cbdwEsc(s.title)+'</option>').join('')+'</select></label> '+
    '<button type="button" class="b" id="cbdwDxf">Download DXF ('+B.S.length+' sheets)</button> '+
    '<button type="button" class="b" id="cbdwPrint1" title="Print the sheet shown: one 11 x 17 in landscape page at its plot scale">Print sheet</button> '+
    '<button type="button" class="b" id="cbdwPrintAll" title="Print every sheet: one 11 x 17 in landscape page per sheet, each at its plot scale">Print all sheets ('+B.S.length+')</button></div>'+
    '<div class="note">'+cbdwEsc(SharedDxf.PRINT_NOTE)+'</div>'+
    '<div class="note">One DXF file (AutoCAD R12, model space, full size in inches): each sheet is a B-size sheet (17 × 11 in) at its plot scale inside its border and title block, side by side. Layers CB-CONC, CB-REBAR, CB-STIRRUP, CB-DIMS, CB-TEXT, CB-LEADER, CB-TABLE, CB-TBLK, CB-BRDR, CB-BREAK, CB-HIDDEN. Title block: the project fields in the header (Project, Project No., Subject, Calculated By, Date, Checked By, Checked Date).'+
    (B.dev?'':' The development and splice lengths come from the Development &amp; Splice tab of the suite: not available when this tab is opened on its own.')+'</div>'+
    '<div class="note"><b>'+(B.S.indexOf(cur)+1)+'. '+cbdwEsc(cur.title)+'</b> · scale '+cbdwEsc(cur.scale)+(cur.over?' · <span style="color:var(--red-600)">does not fit the sheet even at the smallest scale</span>':'')+'</div>'+
    '<div class="cbdwBox"></div><div class="note">Wheel: zoom about the cursor · drag: pan · pinch · double-click: fit · + / − / Fit buttons.</div>'+
    '<table class="rt"><tr><th>No.</th><th>Sheet</th><th>Scale</th><th>Worked in</th></tr>'+B.S.map((s,j)=>'<tr data-cbdw="'+s.id+'" style="cursor:pointer'+(s===cur?';background:#eff6ff':'')+'"><td>'+(j+1)+'</td><td>'+cbdwEsc(s.title)+'</td><td>'+cbdwEsc(s.scale)+'</td><td><a href="#" data-cbdwgo="'+s.src[0]+'">'+cbdwEsc(s.src[1])+' tab</a></td></tr>').join('')+'</table>';
  cbcWorkedIn(T,[{tab:"tabInputEcho",c:{card:"ieSchematic",name:"Section Schematic (to scale)"},txt:"section, bars, cover"},{tab:"tabDetail",c:{card:"detdStirS",name:"Maximum stirrup spacing"},txt:"s, s_max"}]);
  SharedDxf.viewer(T.querySelector('.cbdwBox'),SharedDxf.sheetSVG(B.D,cur),{height:'62vh'});
  const pick=id=>{ CBDW.cur=id; try{ localStorage.setItem(CBDW.key,id); }catch(e){} refresh(); };
  T.querySelector('#cbdwSheet').addEventListener('change',e=>pick(e.target.value));
  T.querySelectorAll('tr[data-cbdw]').forEach(tr=>tr.addEventListener('click',e=>{ if(e.target.closest('a')) return; pick(tr.dataset.cbdw); }));
  T.querySelectorAll('a[data-cbdwgo]').forEach(a=>a.addEventListener('click',e=>{ e.preventDefault(); S.ui.tab=a.dataset.cbdwgo; autosave(); refresh(); }));
  T.querySelector('#cbdwDxf').addEventListener('click',()=>{ const txt=B.D.toDXF({ltscale:1}), chk=SharedDxf.validate(txt);
    if(!chk.ok){ alert('The DXF file failed its structure check:\n'+chk.errors.slice(0,8).join('\n')); return; }
    SharedDxf.download(txt,String(S.proj.num||S.proj.name||'concrete_beam').replace(/[^\w.-]+/g,'_')+'_drawings.dxf'); });
  const prt=list=>PD.printSheets(list.map(s=>({svg:SharedDxf.sheetSVG(B.D,s),title:s.title})),{paper:[CBDW.W,CBDW.H]});
  T.querySelector('#cbdwPrint1').addEventListener('click',()=>prt([cur]));
  T.querySelector('#cbdwPrintAll').addEventListener('click',()=>prt(B.S));
}
```

## 2026-11-05 — PR: claude/cbc-print-ids, PR #807: https://github.com/mlococo88/All-Structural/pull/807 (CBPI: Report figures print their markers, hatching and clip paths; the compression-fibre tag of the cross-section no longer overlaps a d label or b_w; display only, no result change)

### CBPI-1. SVG ids in the printed Report   [display only]
- **Problem:** at print, the Report is rendered a second time into the print box `#rp-print`, while the Report tab's own copy stays in the page, hidden.
  - A figure's `url(#id)` (marker, pattern, clip path) resolves to the first element with that id in the document. That is the hidden copy's element, which does not paint.
  - In the printed PDF this lost the dimension arrowheads of the overview cross-section and elevation (§2.1 / §2.2) and of the Input Echo copies, and the hatching (pattern `cp`, clip `cc`) of the ASD "Transformed section and stress block".
  - Found by a headless check: in the print state, every `url(#…)` / `href="#…"` inside an SVG of `#rp-print` must resolve to an element of the same figure inside `#rp-print`. Main had 10 failing references in 5 figures; the branch has 0 of 26.
- **Fix (suite shell, after the `beforeprint` listener that fills `#rp-print`; anchor `/* CBPI (2026-11-05): the print box is a second rendering`):**
  - A new `beforeprint` listener, `uniqSvgIds(box)`.
  - Each top-level SVG of the print box gets its own ids: every id defined in it gets the suffix `-pr<n>`, and the references in that SVG (`fill`, `stroke`, `clip-path`, `mask`, `filter`, `marker-*`, `style`, `href`) follow.
  - It runs after the box is filled, whether by this shell (Ctrl+P on the Report tab) or by `SharedReport.print` (Print / PDF). The Report tab's own copy and the frames are not touched.
  - Code:
```js
  var PI_N=0;
  function uniqSvgIds(root){
    var A=['fill','stroke','clip-path','mask','filter','marker-start','marker-mid','marker-end','style','href','xlink:href'];
    Array.prototype.forEach.call(root.querySelectorAll('svg'),function(svg){ if(svg.parentNode&&svg.parentNode.closest&&svg.parentNode.closest('svg')) return;
      var defs=svg.querySelectorAll('[id]'); if(!defs.length) return; var sfx='-pr'+(++PI_N), map={};
      Array.prototype.forEach.call(defs,function(e){ map[e.id]=e.id+sfx; e.id=map[e.id]; });
      Array.prototype.forEach.call(svg.querySelectorAll('*'),function(e){ A.forEach(function(a){ var v=e.getAttribute(a); if(!v||v.indexOf('#')<0) return;
        var w=v.replace(/url\((["']?)#([^"')\s]+)\1\)/g,function(m,q,id){ return map[id]?'url('+q+'#'+map[id]+q+')':m; });
        if((a==='href'||a==='xlink:href')&&w.charAt(0)==='#'&&map[w.slice(1)]) w='#'+map[w.slice(1)];
        if(w!==v) e.setAttribute(a,w); }); }); });
  }
  window.addEventListener('beforeprint',function(){
    var box=document.getElementById('rp-print'); if(!box||!document.body.classList.contains('rp-printing')||box.getAttribute('data-cbpi')===box.innerHTML.length+'') return;
    try{ uniqSvgIds(box); box.setAttribute('data-cbpi',box.innerHTML.length+''); }catch(e){}
  });
```
- **Other tools checked with the same probe (findings only; not changed here):**
  - Spread Footing: its own per-copy ids (SFCB `sfxUniq` / `sfxUniqDom`) work; markers, gradients and clip paths resolve inside each printed figure.
    - One different finding: the Report tab plan ("Plan: footing, pedestals, load points …", `planSVG`) uses `marker-start/-end="url(#a1)"` on the B dimension, but no marker `a1` is defined anywhere. The B dimension has no arrowheads on screen or in print.
    - This is a missing definition, not the print-copy pattern, so it is left for a Spread Footing PR.
  - Light Pole and Sign Post: its printed Report figures use no `url(#…)` references (0 found); nothing to fix.

### CBPI-2. Compression-fibre tag of the cross-section   [display only]
- **Problem:** in `svgSection` (Input Echo, Visuals and the Report copies), the tag "extreme compression fibre … ε = 0.003" was centred on the section.
  - On a deep or narrow section, the rotated layer-depth label of a short dimension (e.g. "d(C2)=2.81"") reaches above the top face and ran into it.
  - In negative bending, the tag (at Y(h) + 30) also sat on the "b_w = …" label (at Y(h) + 27).
- **Fix (`svgSection`, anchor `/* compression-fibre tag`):**
  - Before: `` s+=`<text x="${X(0)}" y="${compAtTop?Y(0)-6:Y(h)+30}" … text-anchor="middle" …` ``.
  - After: `` s+=`<text x="${X(-(tee?bf:bw)/2)}" y="${compAtTop?Y(0)-6:Y(h)+38}" … text-anchor="start" …` ``.
  - The tag starts at the section's left face: the layer-depth labels are all left of that face. At the bottom it sits 8 px lower, below the b_w label.
- **Checked:** bounding boxes of the tag against every other text of the drawing, for 7 cases (default, −M, 10 × 48, 10 × 48 with −M, 8 × 60 with 4 layers, a 48 × 30 T-beam, and the T-beam with −M).
  - Main: overlaps in 5 cases (d(C2); d(C3) and d(C4); b_w in the three −M cases).
  - Branch: 0 overlaps. The tag is inside the drawing in every case.
- **Saved data:** none. **Governing provision:** none. **Other copies:** none.
- **How verified:**
  - Results vs origin/main (cases default, aa100, aci100 and excess): `CC` ×2 and the Dev results are identical. The tab text is unchanged.
  - Report printed (49 pages) and looked at:
    - p. 6: overview section and elevation with arrowheads;
    - p. 29: ASD section hatched.
  - `check-syntax`, `phone-layout --tool cbc`, `dxf-print-sheets --tool cbc` and `run.mjs report steps steps-groups report-wiring` pass.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** the Development & Splice frame (the escaped srcdoc page that holds the rebar calculator): after its `<script src=&quot;shared/projects-ui.js&quot;></script>`, new `<script src=&quot;shared/github-sync.js&quot;></script>`; in `rbPlibInit`, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'aci-rebar-development', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/aci-rebar-development/<name>.json`: the stored item is the export (`collectState()`), indent 2. **Download (fromFile):** an object with `inp`; Open then goes through the dialog's existing `open`.
- **Saved data:** `rebar_aci_projects_v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-cbc (PR #812: https://github.com/mlococo88/All-Structural/pull/812) (CBHD: compact headers; title blocks, project file and shared-project-info buttons moved to each tab's Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the project / hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (the frames are `srcdoc`; edited decoded and re-encoded with CRLF kept; nodes moved, not copied; every id, `data-fkey`, handler and saved field is the same):
  - **Suite page** `#suite-xfer`: the two buttons `onclick="bxUseProjectInfo()"` / `onclick="bxShareProjectInfo()"` removed (anchor `HDR (2026-11-05): "Use shared project info"`); the functions are unchanged and are now called from each tab's Project tab. The bar keeps "← All tools".
  - **Beam Capacity** and **ASD Beam Calcs** frames (same change in both):
    - `#hdrBtns`: before New, Save Project, Open, (Undo, Redo), Export JSON, Import JSON, Print / PDF, `#fileIn`; then `<div id="projGrid">` under the title row. After: `#hdrProj` "Project: <name> · <number>" (link), Undo, Redo, Print / PDF.
    - `#inputPanel` now starts with `<div id="prjPane">` (three cards: "Title block" with `#projGrid` (8 fields + Design Code (Capacity) / Design Method (ASD)); "Project file" with `#btnNew`, `#btnSave`, `#btnLoad`, `#btnExport`, `#btnImport`, `#fileIn`; "Shared project info" with `#btnUseProjInfo` / `#btnShareProjInfo` → `parent.bxUseProjectInfo()` / `parent.bxShareProjectInfo()`; the card is hidden when the frame has no suite parent).
    - `buildInput()`: `const PJ=document.getElementById("prjPane")` taken before `P.innerHTML=""` and re-appended first (so it survives every rebuild; `buildProjGrid()` still refills `#projGrid` first).
    - `RCB_IN_TABS` / `ASD_IN_TABS`: `['project','Project']` added first; `RCB_IN_SEC` / `ASD_IN_SEC`: `prjPane:'project'`. A browser with no remembered tab still opens on Section / Mode & Section (`rcbeam_v2_inputTab_v1`, `asd_v1_inputTab_v1` unchanged).
    - `plibUndoInit()`: `const ref=document.getElementById('btnLoad'); … insertAdjacentElement('afterend',…)` → `const ref=document.getElementById('btnPrint'); … insertAdjacentElement('beforebegin',bu) / ('beforebegin',br)` (Undo / Redo in the header, before Print).
    - New `hdrProjShow()` (anchor `function hdrProjShow(){`): `S.proj.name · S.proj.num` or "(untitled: enter it in the Project tab)"; called from `buildInput()` and on `input` in `#projGrid`. `#hdrProj` click: Project tab, focus Project (below 900 px it first scrolls the card to just under the sticky input tab bar).
    - CSS (anchor `/* HDR (2026-11-05)`): `#hdrProj`; `#inputPanel #projGrid` two columns with the label above, dark labels and borders; `#prjPane` buttons and non-clickable card heads.
  - **Development & Splice** frame (already had a Project tab, "A Title Block"):
    - `.titlebar`: new `#hdrProj` link after the by-line (pushes Undo / Redo right; CSS `.titlebar #hdrProj~button{margin-left:8px!important}`).
    - Panel A: new `#prjShareRow` (Use shared project info / Share project info → the suite page's functions) and a one-line hint.
    - `autosave()` also calls `hdrProjShow()` (`#projName` · `#projNo`), which also runs on `input` in those two fields; one delegated click handler for the link and the two buttons.
- **Decisions (pending engineer review):**
  - Design Code (Beam Capacity, `pg_code`) moved with the title block to the Project tab (it was in the header grid). It still sets `S.code`; Section stays the tab shown on first open.
  - Development & Splice keeps its "H Project Management" panel (Save / Load / Export / Import / Print) on "Assumptions & Save": moving it would also need the wording of the retired standalone page's redirect notice (another file) changed.
  - Undo / Redo stay global actions in each header; the suite bar keeps only the tabs and "← All tools".
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch; typed into Beam Capacity: Project "Route 6 Bridge", Project No. "P-1234", Subject, Calculated By, Date, Sheet, Checked By, Checked Date; ASD: the same with Project "ASD Project"; Development & Splice: "Dev Project", "D-77", by / checked / dates):
  - Beam Capacity `CC`, ASD `CC`, Development & Splice factors / lengths, the suite Report text (`SharedReport.text(CBRP.doc)`, all three title blocks), every localStorage key, the Beam Capacity DXF (`cbdwBuild().D.toDXF()`, title block) and `bridgeSuite.v1.projectMeta` after Share: identical; after reload on that storage: identical;
  - each header shows its project line; each link focuses the tab's Project field; Use shared project info (from the Beam Capacity Project tab) fills all three tabs;
  - `phone-layout --tool cbc,aci`, `project-library --tool rebar`, `rebar-redirect`, `check-syntax`: pass; 0 console errors;
  - before / after screenshots at 1920 and 390 px of each tab and of each Project tab looked at.
- **Saved data:** no change (no key, field or format touched).

## 2026-11-06 — PR: claude/standard-save-dev (PR #841: https://github.com/mlococo88/All-Structural/pull/841) (STDS) — Development & Splice tab: the standard save: header chip + Save + Saved projects… + Print, "Save and open" first in the Project tab (moved from "Assumptions & Save"), Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save; Development & Splice: move its save controls from "Assumptions & Save" to the Project tab). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js). All edits are inside the `srcdoc` of `<iframe id="suite-frame-dev">` (HTML-escaped `&quot;` / `&amp;`; file CRLF kept). The only copy: the standalone tool is a redirect page since RBRT (#804).
- **Header (`.titlebar` in the frame):** before: `Project: <name · no.>` link · Undo · Redo. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · Undo · Redo · **Save (Ctrl+S)** · Saved projects… · **Print** (the "Print / PDF Report" button `#rbPrintBtn`, moved up from panel H; same `printReport()` handler). `#hdrProj` kept with `hidden` (its updater `hdrProjShow` unchanged).
- **Input tabs:** panel H "Project Management" (input tab "Assumptions & Save") → **"Save and open"**, first in the Project tab (`REBAR_IN_PANEL.H: 'notes'` → `'project'`; moved before panel A by `rbPlibInit`); the tab "Assumptions & Save" is now "Assumptions" (panel G only). Card: status line; Save · Save as… · Saved projects… · New; "File on this computer": Export JSON · Import JSON (the same buttons, `onclick="exportJSON()"` / import through `RBPL.pb.importJSON()`, which asks first on unsaved changes, then `#importFile` as before); the two hint lines. Removed: Saved Project drop-down `#projSelect`, Save As name box `#saveName`, Save / Load / Delete buttons (the functions `saveProject` / `loadProject` / `deleteProject` / `refreshProjectList` are kept, unused or no-ops without the drop-down). Delete is in Saved projects… only.
- **collectState (anchor `document.querySelectorAll('.panel').forEach(p=>panels[`):** added `if('H' in panels){ const h=panels.H; delete panels.H; panels.H=h; }` so the `panels` key order stays A … G, H as saved before (panel H is now first on screen). Saved text unchanged.
- **Code:** the PLIB block (anchor `function rbPlibInit(){`): `libraryDialog` + Saved projects… button → `projectBar({ store: mapStore(localStorage,'rebar_aci_projects_v1'), omit: ['currentTab','chartMode','panels'] (views), save: store.save(n, collectState()) (the item saveProject wrote), open: applyState + render + new undo history (the Load path), newProject: applyState({ inp: RB_DEF }) (default inputs captured in init before the autosave is applied: `RB_DEF=collectState().inp;`), exportFile (Save as → File: the Export JSON text), importFile: #importFile, fileButtons, header: .titlebar, card: #rbSaveCard, cloud: <unchanged GHS ctx.cloud> })`. `RBPL` gains `pb`; `RBPL.dlg` = the standard dialog. Import clears the open name (`RBPL.pb.setCurrent(null)`). RBRT notice text: `(input tab "Assumptions & Save", Saved Project)` → `(Project tab, Saved projects…)`.
- **Behaviour changes (asked for):** Save no longer asks "Overwrite existing project" nor alerts "Saved"; Save to the open name never asks; a new duplicate name at Save as is blocked ("Replace it"); Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S while the Development & Splice frame has the focus. New "New" button (default inputs; not in the tool before).
- **Saved data (§5):** `rebar_aci_projects_v1` ({ name: collectState() }), `rcsuite.rebar_autosave_v1`, the RBRT keys and the Export JSON format unchanged; GitHub file unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch (#dev) after the same input change: results (inputs, `computeFactors`, check summary) identical; localStorage keys identical (`rcsuite.rebar_autosave_v1`, `rcbeam_v2_auto`, `asd_v1_auto` byte-identical); Export JSON text identical (851 chars); output tab text identical (5,760 chars); suite Report text identical (13,866 chars); no console errors beyond main. Probe: save → saved; change → unsaved; Ctrl+S saves without a dialog; every output tab, input tab and panel toggle leaves "saved"; Open from the dialog → saved; New → default inputs, not saved; panes: Project = H, A; Assumptions = G. `project-library --tool rebar` ALL PASS (save through the standard Save as on the branch); `rebar-redirect.mjs` ALL PASS (now lists / opens projects through Saved projects…); `github-sync-tools --tool rebar`, `standard-save` (8 / 8), `github-sync` (13 / 13), `home-projects`, `home-sync`: pass; `phone-layout --tool aci` and `--tool cbc` (390, 768): pass; engine `project-registry`, `github-sync`, `projects` 32 / 32; `check-syntax` (all): pass. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.
- **Decision (pending engineer review):** a project saved before the optional inputs existed (no `barSpc`, `psiRc`, `lwLambda`, `betaT`, `hookR`) shows "unsaved changes" right after it is opened (Open fills those with their defaults); Save writes them. Left so a later change to one of those inputs is never hidden.
- **Decision (pending engineer review):** Ctrl+S works while the Development & Splice frame has the focus (the suite page around it has no save of its own yet).

## 2026-11-06 — PR: claude/cbc-stds-capacity (PR #854: https://github.com/mlococo88/All-Structural/pull/854) (STDS) — Beam Capacity tab: the standard save: header chip + Save + Saved projects…, "Save and open" first in the Project input tab, Save as, Ctrl+S; GitHub sync of its list   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 / 2026-11-06 (standard save roll-out; Concrete Beam Capacity keeps its three lists; the Beam Capacity and ASD tabs move from their own Open / Save dialog to the standard dialog and bar, with GitHub sync and a home-page entry). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js). All tool edits are inside the `srcdoc` of `<iframe id="suite-frame-capacity">` (HTML-escaped `&quot;` / `&amp;`; file CRLF kept).
- **Script tags (frame head):** after `<script src="shared/projects-ui.js"></script>` added `<script src="shared/github-sync.js"></script>` (sync stays off until set up; with it off no request is made and no key is written).
- **Header (`#hdrBtns` in the frame):** before: `Project: <name · no.>` link · Undo · Redo · Print / PDF. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · Undo · Redo · **Save (Ctrl+S)** · **Saved projects…** · Print / PDF. `#hdrProj` kept with `hidden` (its updater `hdrProjShow` unchanged). CSS added after `#prjPane .prjBtns button:hover{…}`: the card buttons styled as `.prjBtns` buttons, `#hdrBtns button.spChip{flex:0 0 auto;max-width:100%;white-space:nowrap}`, `body dialog.spLib{font-family:var(--font-ui)}`.
- **Project input tab:** the card "Project file" (`#prjFileSec`: New · Save Project · Open · Export JSON · Import JSON + a note) → **"Save and open"**, now first (before "Title block"). Its body `#cbcSaveCard` holds the standard card: status line; Save · Save as… · Saved projects… · New; "File on this computer": Export JSON · Import JSON (the same `#btnExport` / `#btnImport` buttons and handlers; Import asks first on unsaved changes); the two hint lines. Removed: `#btnNew`, `#btnSave`, `#btnLoad` and their listeners in `init()` (anchor `/* STDS (2026-11-06): New / Save Project / Open are the standard save controls now`). The old dialog `#prjBg` / `openProjDialog` / `saveAs` / `loadProject` / `renameProject` / `duplicateProject` / `deleteProject` are kept (no longer opened; `loadProject` is the Open path).
- **Code:** new `cbcStdsInit()` (anchor `function cbcStdsInit(){`, called at the end of `init()` after `plibUndoInit()`): `projectBar({ store: SharedProjects.mapStore(localStorage, 'rcbeam_v2_projects', { time: i => i.__savedAt, sort: 'saved' }), omit: ['ui','__savedAt'], save: n => { rec = copy of S; rec.__savedAt = now ISO; store.save(n, rec); if the title-block project name is empty, set it to n, autosave, refresh } (exactly what saveAs + projDialogGo did), snapOf (an empty project name in the saved record compares as the saved name while that is the name on screen), open: loadProject, newProject: S = defaultState(); autosave(); refresh() (the old New, still an undo step), displayName: S.proj.name, exportFile (Save as → File: the Export JSON text), importFile: #fileIn, header: #hdrBtns, card: #cbcSaveCard, cloud: { tool: 'concrete-beam-capacity', label: 'Concrete Beam Capacity', space: 2, fromFile: needs sec and mat } })`. `doImport` clears the open name (`CBPB.setCurrent(null)`).
- **Behaviour changes (asked for):** Save to the open name never asks; a new duplicate name at Save as is blocked ("Replace it"); Open / New / Import ask first only on unsaved changes (the old New always asked "Discard the current calculation…"); Ctrl+S / Ctrl+Shift+S while the Beam Capacity frame has the focus; Rename / Duplicate / Delete in Saved projects…; row Export.
- **Saved data (§5):** `rcbeam_v2_projects` ({ name: a copy of S + `__savedAt` }), `rcbeam_v2_auto` and the Export JSON format unchanged. GitHub file `projects/concrete-beam-capacity/<name>.json` = the stored record (JSON, indent 2). New keys only with sync set up: the shared engine's bookkeeping `bridgeSuite.v1.githubSync.tool.concrete-beam-capacity`.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch (`#capacity`, same input change, then each side's own Save of "Cmp A"): results (`CC`, `allChecks()`, check summary text) identical after the change and after Save; localStorage keys identical (`asd_v1_auto`, `rcbeam_v2_auto`, `rcbeam_v2_projects`, `rcsuite.rebar_autosave_v1`, time stamps aside); Export JSON text identical (1,428 chars); suite Report text identical (87,965 chars); output and input panel text identical (Save card and header removed); no console errors beyond main. Probe: save → saved; change → unsaved; Ctrl+S saves without a dialog; output tabs and card toggles leave "saved"; Open from the dialog asks on unsaved changes; reload finds the open project by content; New → not saved. `project-library --tool cbc` (new entry) and `--tool rebar`, `github-sync-tools --tool cbc,rebar`, `home-projects`, `home-sync`, `standard-save`, `github-sync`, `rebar-redirect`, `phone-layout --tool cbc`, `dxf-print-sheets --tool cbc`, engine `project-registry github-sync projects`, `check-syntax`: pass. Sync off: Save + dialog → no request, no sync key. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.
- **Decision (pending engineer review):** the dialog's filter searches the project name only (the old Open dialog also searched the subject, engineer, section size and bars, and showed them under each name).
- **Decision (pending engineer review):** Duplicate copies the saved record unchanged, so the copy keeps the original's "Last saved" time (the old ⧉ gave the copy the time of the copy).
- **Decision (pending engineer review):** a project saved before newer inputs existed shows "unsaved changes" right after it is opened (Open fills them with their defaults); Save writes them (as in the Development & Splice tab, #841).

## 2026-11-06 — PR: claude/cbc-stds-asd (PR #856: https://github.com/mlococo88/All-Structural/pull/856) (STDS) — ASD tab: the standard save: header chip + Save + Saved projects…, "Save and open" first in the Project input tab, Save as, Ctrl+S; GitHub sync of its list   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 / 2026-11-06 (standard save roll-out; three lists kept; same change as the Beam Capacity tab, PR #854). All tool edits are inside the `srcdoc` of `<iframe id="suite-frame-asd">` (HTML-escaped; file CRLF kept).
- **Script tags (frame head):** `<script src="shared/github-sync.js"></script>` added after `shared/projects-ui.js` (sync off until set up).
- **Header (`#hdrBtns`):** chip · Undo · Redo · **Save (Ctrl+S)** · **Saved projects…** · Print / PDF; `#hdrProj` kept with `hidden`. CSS after `#prjPane .prjBtns button:hover{…}`: card buttons as `.prjBtns` buttons, `#hdrBtns button.spChip{flex:0 0 auto;max-width:100%;white-space:nowrap}`, `body dialog.spLib{font-family:var(--font-ui)}`.
- **Project input tab:** "Project file" (New · Save Project · Open · Export JSON · Import JSON + note) → **"Save and open"**, first (before "Title block"); body `#asdSaveCard` holds the standard card with the same `#btnExport` / `#btnImport`. Removed `#btnNew`, `#btnSave`, `#btnLoad` and their listeners (anchor `/* STDS (2026-11-06): New / Save Project / Open are the standard save controls now (asdStdsInit) */`). `doSave`, `doLoad`, `renderProjDialog`, `projDialogGo`, `renameProject`, `duplicateProject` and `#prjBg` kept (no longer opened).
- **Code:** new `asdStdsInit()` (anchor `function asdStdsInit(){`, called at the end of `init()` after `plibUndoInit()`): `projectBar({ store: mapStore(localStorage, 'asd_v1_projects', { pack: s => ({ when: now ISO, data: copy of s }), unpack: i => i.data, time: i => i.when }), omit: ['ui'], save: store.save(n, S) and, if the title-block project name is empty, set it to n (as doSave did; its "Saved" alert is gone), snapOf (empty saved project name compares as the saved name while that is on screen), open: mergeState(item.data), autosave, refresh, new undo history (projDialogGo's path), newProject: the old New (defaultState keeping S.inherit; an undo step), exportFile (Save as → File: the Export JSON text), importFile: #fileIn, header: #hdrBtns, card: #asdSaveCard, cloud: { tool: 'concrete-beam-asd', label: 'Concrete Beam ASD Rating', space: 2, toFile: i => i.data (the Export JSON of the saved inputs), fromFile: needs loads and allow; the file is stored through pack as { when: now, data: file } } })`. `doImport` clears the open name (`ASPB.setCurrent(null)`).
- **Behaviour changes (asked for):** Save to the open name never asks (the old Save Project always prompted for a name and silently overwrote an existing one); a new duplicate name at Save as is blocked ("Replace it"); Open / New / Import ask first only on unsaved changes; Ctrl+S / Ctrl+Shift+S while the ASD frame has the focus; Rename / Duplicate / Delete / Export in Saved projects….
- **Saved data (§5):** `asd_v1_projects` ({ name: { when, data } }), `asd_v1_auto` and the Export JSON format unchanged. GitHub file `projects/concrete-beam-asd/<name>.json` = `item.data` (indent 2). New key only with sync set up: `bridgeSuite.v1.githubSync.tool.concrete-beam-asd`.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch (`#asd`, same input change `mLl` + 10, then each side's own Save of "Cmp A"): results (`CC`, check summary text) identical after the change and after Save; localStorage keys identical (`asd_v1_auto`, `asd_v1_projects`, `rcbeam_v2_auto`, `rcsuite.rebar_autosave_v1`; time stamps aside); Export JSON text identical (1,031 chars); suite Report text identical (87,893 chars); output / input panel text identical; no console errors beyond main. Probe: save → saved; change → unsaved; Ctrl+S saves with no dialog; output tabs and card toggles leave "saved"; Open asks on unsaved changes; reload finds the project by content; New → not saved. Sync off: no request, no sync key. `project-library --tool asd` (new entry), `--tool cbc`, `--tool rebar`, `github-sync-tools --tool asd,cbc,rebar`, `home-projects`, `home-sync`, `standard-save`, `github-sync`, `phone-layout --tool cbc`, engine `project-registry github-sync projects`, `check-syntax`: pass. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.
- **Decision (pending engineer review):** Duplicate copies the item unchanged (the copy keeps the original's `when`; the old ⧉ stamped the copy with now). The dialog filter searches names only (the old list showed the subject under each name).
- **Decision (pending engineer review):** the GitHub file is the saved inputs (`data`, the Export JSON format), not the `{ when, data }` wrapper, so a file from GitHub opens with Import JSON too; a file brought into this browser from GitHub gets `when` = the time it arrived.
## 2026-11-06 — PR: claude/hdrs-cbc (PR #915: https://github.com/mlococo88/All-Structural/pull/915) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the tab's Project input tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the tab's Project input tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** inside each tab's `srcdoc` page (decode / encode with the suite's srcdoc helper: `&quot;` and `&amp;`), in the `SharedProjectsUI.projectBar({...})` call, right after the line: Beam Capacity (`#suite-frame-capacity`) `header:hb, chipBefore:bu||pr, headerBefore:pr, card:document.getElementById('cbcSaveCard'),`; ASD (`#suite-frame-asd`) `header:hb, chipBefore:bu||pr, headerBefore:pr, card:document.getElementById('asdSaveCard'),`; Development & Splice (`#suite-frame-dev`) `header:tb, chipBefore:bu, headerBefore:pr, card:document.getElementById('rbSaveCard'),` (in each, a comment `/* HDRS (2026-11-06, …) */` and the same one line; CRLF kept).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById('hdrProj'); if(a) a.click(); }, chipHint:'the Project tab (Save and open)',`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** each tab: chip · Undo · Redo · Save (Ctrl+S) · Saved projects… · Print / PDF (Development & Splice: … · Print); chip click = Saved projects… dialog. **After:** each tab: chip · Undo · Redo · Print / PDF (Development & Splice: Print); chip click = that tab's Project input tab (the "Save and open" card first), through the click handler of the tab's hidden header link `#hdrProj` (reused: Beam Capacity `rcbSetInTab('project',true)`, ASD the same, Development & Splice its delegated handler). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** each tab (#capacity, #asd, #dev), another input tab open: click the chip → that tab's Project input tab, the card on screen, no dialog; Ctrl+S in the tab (nothing saved yet) → Save as; Ctrl+Shift+S → Save as.
- **How verified:** main vs branch per tab (#capacity / #asd / #dev, read in the frame): every localStorage key (3), page text (10,629 / 3,329 / 12,377 chars), Export JSON (1,423 / 1,026 / 851 chars) and the printed text (print media, 5,436 / 2,050 / 6,664 chars) identical (clock times normalised); 0 console errors; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "Concrete Beam Capacity.html"` (the three srcdoc pages decoded and checked), `project-library.mjs --tool cbc`, `--tool asd`, `--tool rebar`, `github-sync-tools.mjs --tool cbc,asd,rebar`, `home-projects.mjs --tool cbc,asd,rebar`, `rebar-redirect.mjs`, `phone-layout.mjs --tool cbc,aci`: pass. Line endings: 9 CRLF lines added, no other line changed (CRLF count main 10,675 → branch 10,684; LF-only lines 4 → 4).
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/cbc-aci-comp-lap-fy, PR #969: https://github.com/mlococo88/All-Structural/pull/969 (CBH2: ACI compression lap splice for f_y > 80,000 psi is the longer of (0.0009f_y − 24)d_b and l_st, per 25.5.5.1(c); CALCULATION CHANGE, Development & Splice tab, ACI mode, f_y > 80 ksi only; less conservative before)

Frame: Development & Splice (`suite-frame-dev`, srcdoc of `Concrete Beam Capacity.html`; decoded/encoded with a byte-exact srcdoc helper, CRLF kept). Found in the in-depth review of 2026-11-07 (item H2).

### CBH2. Compression lap splice, f_y > 80,000 psi   [CALCULATION CHANGE]
- **Governing provision (checked in the rendered PDF, printed p. 492):** ACI 318-19 25.5.5.1. (a) f_y ≤ 60,000 psi and (b) 60,000 < f_y ≤ 80,000 psi are as coded. (c) f_y > 80,000 psi: l_sc is the longer of (0.0009f_y − 24)d_b and l_st calculated per 25.5.2.1. The one-third increase for f′c < 3000 psi follows the three cases. The 2022 errata were not found to change 25.5.5.1. AASHTO 5.10.8.4.5a (10th Ed.) has no such case and is unchanged.
- **Where:** `calcCompSplice()`, anchor `function calcCompSplice(inp,f){`, ACI branch.
  - Before:
    ```js
    function calcCompSplice(inp,f){
      let lsc_calc;
      ...
      } else {
        if(inp.fy<=60000) lsc_calc = 0.0005*inp.fy*f.db;
        else lsc_calc = (0.0009*inp.fy-24)*f.db;
        if(inp.fc<3000) lsc_calc *= (4/3);
      }
      const lsc = Math.max(lsc_calc, 12);
      return {lsc_calc, lsc, lowFc: inp.fc<3000};
    ```
  - After:
    ```js
    function calcCompSplice(inp,f){
      let lsc_calc, hiFy = null;
      ...
      } else {
        if(inp.fy<=60000) lsc_calc = 0.0005*inp.fy*f.db;
        else lsc_calc = (0.0009*inp.fy-24)*f.db;
        // CBH2: ... (comment)
        if(inp.fy>80000){
          const e = classAEligible(inp,f);
          const cls = (inp.tensClass==="A" && e.known && e.eligible) ? "A" : "B";
          const inpC = Object.assign({},inp,{tensClass:cls});
          const ts = calcTensSplice(inpC,f,calcTension(inp,f));
          hiFy = {term:lsc_calc, lst:ts.lst, ldBase:ts.ldBase, factor:ts.factor, cls, gov: ts.lst>lsc_calc?"lst":"term"};
          lsc_calc = Math.max(lsc_calc, ts.lst);
        }
        if(inp.fc<3000) lsc_calc *= (4/3);
      }
      const lsc = Math.max(lsc_calc, 12);
      return {lsc_calc, lsc, lowFc: inp.fc<3000, hiFy};
    ```
  - l_st is the tool's own `calcTensSplice` value: factor (1.0 Class A, 1.3 Class B) × l_d without the excess-reinforcement factor, 12 in minimum.
  - Everything that shows l_sc follows: the Comp. Splice tab, the Checks panel row, the Bar Schedule (each bar size), the Report steps and table, and the Summary row.
- **Decisions (pending engineer review):**
  1. Class of l_st: Class B (1.3 l_d) unless Class A is selected in Splices and shown eligible (A_s,prov ≥ 2A_s,req entered and ≤ 50 % spliced). With Class A selected but not shown eligible, Class B is used (conservative).
  2. f′c < 3000 psi: the one-third increase is applied to the longer of the two terms (the increase is written after (a)–(c) and applies to l_sc). This is the conservative reading.
- **Display:**
  - Comp. Splice tab (ACI): a commentary line for f_y > 80,000 psi ("This applies to your input" when it does); the first equation block ends at (0.0009f_y − 24)d_b = value; a new block "f_y > 80,000 psi: longer of the above and l_st (Class …)", §25.5.5.1(c), §25.5.2.1, worked as max[term, max(factor × l_d, 12) = l_st], with a "Worked in: l_d … → Tension Splice · Base Development Length" link.
  - Report (`rbrCSplice`): for f_y > 80,000 psi the step l_sc,calc is replaced by three steps: `lscterm` (the expression), `lscst` (l_st with the class, note "see §ldBase", which links to the Tension lap splice section) and `lsccalc` (the longer, ×4/3 when f′c < 3000 psi). The cs steps topic got `see:'ts'` so the note resolves to the tension splice's step.
- **Check case:** ACI, #8 bar (d_b 1.000 in), f′c 4000 psi, f_y 100,000 psi, c_b + K_tr limited ratio 1.5, ψ_t = ψ_e = ψ_s = 1.0, ψ_g = 1.3 (Grade 100), normalweight, Class B selected.

  | Quantity | Before | After | Hand check |
  |---|---|---|---|
  | (0.0009f_y − 24)d_b | 66.00 in | 66.00 in | (90 − 24) × 1.000 = 66.0 |
  | l_d (splice base) | — | 102.77 in | 3/40 × 100000/(1.0 × 63.25) × 1.3/1.5 × 1.000 = 102.77 |
  | l_st (Class B) | — | 133.61 in | 1.3 × 102.77 = 133.61 |
  | **l_sc** | **66.00 in** | **133.61 in** | max(66.0, 133.61) |

  Other cases (in the page):
  - Class A selected without A_s,req/A_s,prov entered: 133.61 in (Class B used).
  - Class A selected and eligible (A_s,req 0.5, A_s,prov 1.0 in², 50 % spliced): 102.77 in.
  - f′c 2500 psi, Class B: before 66.0 × 4/3 = 88.0 in; after l_d 130.0, l_st 169.0, l_sc 169.0 × 4/3 = 225.3 in.
  - #6, f′c 6000, f_y 100 ksi: term 49.5 in governs over l_st 49.09 in, so l_sc unchanged at 49.5 in.
  - f_y 80,000 psi (case (b)) and every f_y ≤ 80 ksi: unchanged. AASHTO mode: unchanged.
- **Conservatism:** before, ACI f_y > 80 ksi laps could be short by up to half (66.0 vs 133.6 in in the check case).
- **How verified:**
  - Headless Chromium, origin/main vs branch, review probe cases (Beam Capacity: default, aciD, aasT, aasMinNeg, aciFy100, aciDeep, aa100; Dev: aciDefault, aasLWcomp, aasNWcomp, aasFy100, aciFy80): identical. Moved: only the ACI f_y 100 ksi Dev cases above.
  - Full dump of all frames and the Report (default project), main vs branch: values identical; differences are only the new commentary line and the topic's `see` key.
  - The Report step list for the check case was dumped from `rbrModel()`.
  - `check-syntax` (all), `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass; 0 console errors. Screenshot of the Comp. Splice tab looked at.
- **Saved data:** no key or format change.
- **Other copies:** none (the standalone rebar page is a redirect since RBRT).
- **Open items:** in cases (a)/(b) with f′c < 3000 psi the tool applies ×4/3 before the 12 in floor (max(4/3·calc, 12)), not after; not changed here (raise with the engineer).

## 2026-11-07 — PR: claude/cbc-aashto-ldc-lambda, PR #972: https://github.com/mlococo88/All-Structural/pull/972 (CBH3: AASHTO compression development length divided by λ per Eq. 5.10.8.2.2a-1; CALCULATION CHANGE, Development & Splice tab, AASHTO mode, lightweight concrete only; less conservative before)

Frame: Development & Splice (`suite-frame-dev`). Found in the in-depth review of 2026-11-07 (item H3); it was listed in the tool as an open item.

### CBH3. λ in the AASHTO compression development length   [CALCULATION CHANGE]
- **Governing provision (checked in the rendered PDF, p. 5-192):** AASHTO LRFD 10th Ed. (2024) Eq. 5.10.8.2.2a-1: the modified compression development length is l_db times λ_er times λ_rc, divided by λ (the concrete density modification factor of 5.4.2.8); l_db from Eqs. 5.10.8.2.2a-2/-3; not less than 8.0 in.
- **Where:** `calcComp()`, anchor `const ldc_calc = base*f.excess`, AASHTO branch.
  - Before: `const ldc_calc = base*f.excess;   // excess reinf factor applies` (comment: "The tool applies λer only (λrc = 1.0, λ not applied; open item).")
  - After: `const ldc_calc = base*f.excess/f.lambda;   // excess reinf factor λer applies; divided by λ` (comment updated, CBH3).
  - `f.lambda` in AASHTO mode is the entered λ (0.75–1.0) for lightweight concrete and 1.0 for normalweight (`computeFactors`, unchanged). λ_rc stays 1.0 (no reduction for spirals or hoops taken, conservative, unchanged).
  - The ACI branch is unchanged (λ is already inside 25.4.9.2(a)).
- **Display:**
  - `tabCompAASHTO`: the narrative now says λ_er and λ are applied; a λ row was added to the variable table; the "Governing length" block reads l_dc = max[max(l_dc,a, l_dc,b) (× A_s,req/A_s,prov) / λ, 8 in] when λ ≠ 1 (unchanged form for λ = 1).
  - Report (`rbrComp`): AASHTO "Governing expressions" gets a step `lam` (note "see §lam"); the step `ldccalc` shows "/ λ" in AASHTO mode.
  - Removed the AASHTO validation notice that said λ was not applied to compression development (anchor "divides the compression development length by λ; this tool does not apply"), and the Hook & Comp. hint now says λ divides the compression development length.
- **Check case:** AASHTO, #8 (d_b 1.000 in), f_y 60 ksi, f′c 4.0 ksi, lightweight, λ = 0.75, no excess factor.

  | Quantity | Before | After | Hand check |
  |---|---|---|---|
  | l_dc,a = 0.63 d_b f_y/√f′c | 18.90 in | 18.90 in | 0.63 × 1.000 × 60/2.000 |
  | l_dc,b = 0.3 d_b f_y | 18.00 in | 18.00 in | |
  | **l_dc** | **18.90 in** | **25.20 in** | 18.90/0.75 |

  Also: λ 0.85 with A_s,req/A_s,prov = 0.8: 15.12 → 17.79 in (18.90 × 0.8/0.85). Normalweight (λ = 1.0) and all ACI cases unchanged.
- **Conservatism:** before, lightweight AASHTO compression development lengths were short by the factor λ (up to 25 %).
- **How verified:** headless main vs branch with the review probe cases (all Beam Capacity cases and every Dev case except the two lightweight AASHTO ones identical); full dumps of the default project (identical) and the AASHTO excess case (values identical, only the new λ step/row and narrative); screenshot of the Compression l_dc tab looked at; `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no key or format change.
- **Open items:** none.

## 2026-11-07 — PR: claude/cbc-aci-asmin-fy80, PR #975: https://github.com/mlococo88/All-Structural/pull/975 (CBH4: ACI A_s,min with f_y limited to 80,000 psi per 9.6.1.2; CALCULATION CHANGE, Beam Capacity tab, ACI mode, f_y > 80 ksi only; less conservative before)

Frame: Beam Capacity (`suite-frame-capacity`). Found in the in-depth review of 2026-11-07 (item H4).

### CBH4. A_s,min, f_y limit   [CALCULATION CHANGE]
- **Governing provision (checked in the rendered PDF, printed p. 135):** ACI 318-19 9.6.1.2: A_s,min is the larger of (a) 3√f′c/f_y · b_w d and (b) 200/f_y · b_w d, with f_y limited to a maximum of 80,000 psi. No 2022 erratum on 9.6.1.2.
- **Where:** `detailing()`, anchor `/* minimum flexural steel */`, check `dAsMin`.
  - Before:
    ```js
    const t1=3*rt/(fy*1000)*bw*F.dCent, t2=200/(fy*1000)*bw*F.dCent;
    ```
    and the substituted line printed `${fmt(fy*1000,0)}` in both denominators, with an empty note.
  - After:
    ```js
    /* CBH4 (2026-11-07): ACI 318-19 9.6.1.2 limits f_y to 80,000 psi in (a) and (b) */
    const fyA=Math.min(fy,80);
    const t1=3*rt/(fyA*1000)*bw*F.dCent, t2=200/(fyA*1000)*bw*F.dCent;
    ```
    and the substituted line prints `${fmt(fyA*1000,0)}`, with the note "f_y = … psi is limited to 80,000 psi here (9.6.1.2)." when f_y > 80 ksi.
  - Follows: the Detailing card, the Summary row, the Report step, and the A_s,req passed to the Development & Splice tab by "From Beam Capacity" (CBAR-1 uses the dAsMin value), which can only grow.
- **Check case `aciFy100`:** ACI, 12 × 24 in, f′c 4 ksi, f_y 100 ksi, 2 #6 (A_s 0.88 in²), d = 21.125 in.
  - (a) 3√4000/80,000 · 12 · 21.125 = 0.601 in²; (b) 200/80,000 · 12 · 21.125 = 0.634 in² (governs).
  - **A_s,min: before 0.507 in² (200/100,000 · 12 · 21.125) → after 0.634 in²**; D/C 0.576 → 0.720 (still passes).
  - Same with 2 #5 (A_s 0.62 in², d 21.19 in): before 0.509 in², PASS (D/C 0.82) → after 0.636 in², **FAIL** (D/C 1.03).
  - f_y ≤ 80 ksi (e.g. the same section at f_y 80 ksi) and AASHTO mode: unchanged.
- **Conservatism:** before, A_s,min was low by the factor 80/f_y for f_y > 80 ksi (20 % at 100 ksi).
- **How verified:** headless main vs branch, review probe cases: only `aciFy100` and `aciFy100n5` moved (values above), all others (default, aciD, aasT, aasMinNeg, aciDeep, aa100, aciFy80, every Dev case) identical; full dump of the default project identical; `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no key or format change.
- **Open items:** none (the flange-in-tension b_w of 9.6.1.2 is M4, a separate change).

## 2026-11-07 — PR: claude/cbc-aci-asmin-flange, PR #979: https://github.com/mlococo88/All-Structural/pull/979 (CBM4: ACI A_s,min of a T-section with the flange in tension uses b_w = min(b_f, 2b_w) for a statically determinate beam, per 9.6.1.2; new input "Beam (for A_s,min, flange in tension)", default statically determinate; CALCULATION CHANGE, Beam Capacity tab, ACI, T-section in negative bending only; less conservative before)

Frame: Beam Capacity (`suite-frame-capacity`). Found in the in-depth review of 2026-11-07 (item M4).

### CBM4. A_s,min with the flange in tension   [CALCULATION CHANGE]
- **Governing provision (checked in the rendered PDF, printed p. 135):** ACI 318-19 9.6.1.2: for a statically determinate beam with a flange in tension, b_w in (a) and (b) is the smaller of b_f and 2b_w (R9.6.1.2 explains why: cantilevers and other determinate beams cannot redistribute moment). No 2022 erratum.
- **Where:** `detailing()`, anchor `/* minimum flexural steel */`, check `dAsMin` (after CBH4).
  - Before: `const t1=3*rt/(fyA*1000)*bw*F.dCent, t2=200/(fyA*1000)*bw*F.dCent;` with `(${fmt(bw)})` in the substituted line.
  - After:
    ```js
    const flgT=(S.sec.type==='tee' && neg), detm=(S.sec.asminSupport!=='indeterminate');
    const bwA=(flgT && detm) ? Math.min(S.sec.bf,2*bw) : bw;
    const t1=3*rt/(fyA*1000)*bwA*F.dCent, t2=200/(fyA*1000)*bwA*F.dCent;
    ```
    with `(${fmt(bwA)})` in the substituted line, and its note says which b_w is used ("Flange in tension, statically determinate beam: b_w = min(b_f, 2b_w) = min(…) = … in (9.6.1.2)." or "… marked statically indeterminate (continuous): b_w = … in").
  - The tool places the flange at the top, so "flange in tension" is a T-section under negative M_u (`neg`), as the crack-control check already assumes (`flangeTension`).
- **New input (Section Geometry, T-beam, ACI mode only):** "Beam (for A_s,min, flange in tension)": "Statically determinate (cantilever, simple span)" / "Statically indeterminate (continuous)", saved as `S.sec.asminSupport` ("determinate" / "indeterminate"), with a hint. Listed in the Inputs table on screen and in the Report inputs.
- **Decision (pending engineer review):** the default is **statically determinate** (the conservative choice): the reduced b_w is applied whenever the flange is in tension unless the user marks the beam continuous. Saved projects have no such field; `mergeState` fills the default, so a saved ACI T-section in negative bending now gets the larger A_s,min. No migration keeps the old behaviour, because the old result was unconservative for determinate beams; a continuous beam is restored by choosing "indeterminate". Rectangular sections, positive bending and AASHTO mode are unaffected.
- **Check case `aciTeeCant`:** ACI, T-section b_w 12, h 30, b_f 48, h_f 6 in, f′c 4 ksi, f_y 60 ksi; top 4 #6 (1.76 in², d 27.125 in), bottom 3 #7; S1 M_u = −150 k-ft.
  - b_w = min(48, 2·12) = 24 in.
  - (a) 3√4000/60,000 · 24 · 27.125 = 2.059 in²; (b) 200/60,000 · 24 · 27.125 = 2.170 in² (governs).
  - **A_s,min: before 1.085 in² (b_w 12), PASS (D/C 0.62) → after 2.170 in², FAIL (D/C 1.23).**
  - Same section marked indeterminate (`aciTeeCont`): 1.085 in², PASS (unchanged). Positive combination S2: 1.083 in², unchanged. AASHTO (`aasTeeNeg`): unchanged.
- **How verified:** headless main vs branch with the review probe cases plus the three tee cases: only `aciTeeCant` moved; all other cases identical. Full dump of the default project identical. Screenshot of the Section Geometry input and the Detailing card looked at. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar` (save round trip with the new field), `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** one new field `sec.asminSupport` (additive; old saves read with the default, see the decision). No key change.
- **Open items:** none.

## 2026-11-07 — PR: claude/cbc-aashto-min-every-combo, PR #985: https://github.com/mlococo88/All-Structural/pull/985 (CBM1: AASHTO 5.6.3.3 minimum reinforcement checked for every combination, each in its own sense of bending, and enveloped; CALCULATION CHANGE (pass/fail logic), Beam Capacity tab, AASHTO mode; less conservative before)

Frame: Beam Capacity (`suite-frame-capacity`) and the suite shell's Report summary. Found in the in-depth review of 2026-11-07 (item M1).

### CBM1. 5.6.3.3 for every combination   [CALCULATION CHANGE: check logic]
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) 5.6.3.3: at any section of a flexural component the factored resistance M_r is at least the lesser of M_cr (Eq. 5.6.3.3-1, γ_3(γ_1 f_r)S_c, γ_1 = 1.6, γ_3 by bar specification) and 1.33 M_u for the strength combinations. The requirement applies in each sense of bending (top steel under negative moment as well). Formula unchanged; only which combinations are checked changes.
- **Before:** `allChecks()`, anchor `/* serviceability: min reinforcement */`:
  ```js
  if(S.code==='AASHTO'){
    const need=Math.min((S.mat.gamma3||0.67)*1.6*g.svc.Mcr,Math.abs(g.Mu)>0?1.33*Math.abs(g.Mu):Infinity);
    out.push({label:"Minimum reinforcement","ref":"AASHTO 5.6.3.3",
      dcr:g.phiMn>0?need/g.phiMn:null,combo:g.name,na:false,tab:"tabServ",ci:g.ci});
  }
  ```
  with `g=CC.govRow` (the overall governing combination only).
- **After:**
  - New `cbcMin5633(svc,Mu,phiMn)` (before `function computeAll(){`): returns {g1, g3, McrF = g3·g1·M_cr, M133 = 1.33|M_u| (Infinity when M_u = 0, as before), need = min(McrF, M133), dcr = need/φM_n (Infinity when φM_n = 0), ok}.
  - `computeAll()` row: `const mr=(S.code==='AASHTO')?cbcMin5633(svc,c.Mu,phiMn):null;`, returned as `mr` in AASHTO mode only (`...(mr?{mr}:{})`, so ACI rows are unchanged) (svc = `servicecalc(F,neg)`, so M_cr uses y_t to the tension face of that combination's sense).
  - `allChecks()`: `env("Minimum reinforcement","AASHTO 5.6.3.3",r=>r.mr?{dcr:r.mr.dcr,na:false}:{na:true},"tabServ");` (the largest ratio over every combination).
  - Edge: φM_n = 0 now gives D/C ∞ (FAIL) instead of a null ratio.
- **Display:**
  - Serviceability tab: new card "Minimum Reinforcement — Every Combination" (`svcMinAll`, AASHTO only): a table (combination, sense, y_t, M_cr (γ), 1.33|M_u|, required, φM_n, D/C, status) and, per combination, the worked lines M_cr = γ_3(γ_1 f_r) I_g/y_t, min(M_cr, 1.33M_u), φM_n vs required with D/C, and a "Worked in: φM_n → Flexure · Combination i" link. The existing card stays (governing combination) and its PASS/FAIL line now names that combination and points to the new card.
  - `cbcCheckCard`: the Summary's Minimum reinforcement row links to `svcMinAll` in AASHTO mode.
  - Report: new subsection "Minimum reinforcement, every combination (AASHTO 5.6.3.3)" (scope `svm`, steps `McrF<ci>`, `need<ci>`, `minr<ci>`) with a note linking each combination's φM_n ([[fx<ci>/phiMn]]). The chapter Summary key and the suite shell's Report summary key (`Concrete Beam Capacity.html` shell, anchor `else if(c.tab==='tabServ') ks=`) now point to `svm/minr<ci>` of the governing combination (shell falls back to `sv/minr`).
- **Check case `aasMinNeg45`:** AASHTO, 14 × 30 in, f′c 5 ksi, f_y 60 ksi, γ_3 0.67; bottom 4 #9, top 2 #4; S1 M_u +450, S2 M_u −45 k-ft.
  - f_r = 0.24√5 = 0.537 ksi; I_g = 31,500 in⁴; y_t = 15 in; M_cr = 0.537 · 31,500/15/12 = 93.9 k-ft; γ_3γ_1M_cr = 0.67 · 1.6 · 93.9 = 100.7 k-ft.
  - S2: min(100.7, 1.33 · 45 = 59.85) = 59.85 k-ft; φM_n⁻ = 58.27 k-ft → D/C 1.027 **FAIL**.
  - **Summary: before 0.219 PASS (S1 only) → after 1.03 FAIL (S2).** Same section with S2 = −40 k-ft: 0.219 → 0.913 (S2), PASS.
- **How verified:** headless main vs branch, review probe cases: only `aasMinNeg` and `aasMinNeg45` moved (values above); default, aciD, aasT, aciFy100, aciDeep, aa100, the tee cases and every Dev case identical. Full dumps: default project identical; `aa100` values identical, only the new card/subsection and link targets differ. Screenshot of the Serviceability tab looked at; Report summary link checked (§7.2). `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no key or format change.
- **Open items:** CBAR-1 (A_s,req passed to Development & Splice) still takes the 5.6.3.3 minimum of the flexure-governing combination; unchanged.

## 2026-11-07 — PR: claude/cbc-aashto-torsion-threshold, PR #987: https://github.com/mlococo88/All-Structural/pull/987 (CBH1a: AASHTO mode checks the 5.7.2.1 torsion threshold for every combination; above it the combination FAILs "torsion must be considered" (AASHTO torsion design not implemented); T_u column shown in AASHTO mode; CALCULATION CHANGE (new check), Beam Capacity tab, AASHTO mode; less conservative before)

Frame: Beam Capacity (`suite-frame-capacity`) and the suite shell's Report summary. Found in the in-depth review of 2026-11-07 (item H1, first part: the quick blocker). The full AASHTO 5.7.3.6 torsion design is NOT in this change (see Open items).

### CBH1a. AASHTO torsion threshold   [CALCULATION CHANGE: new FAIL check]
- **Problem:** in AASHTO mode `torsion()` returns null, the T_u column was hidden, and any T_u (entered earlier or in a saved project) was ignored without a FAIL: only a Validation note said the torsion module is ACI-only.
- **Governing provisions (10th Ed. text checked):** AASHTO LRFD 10th Ed. (2024) 5.7.2.1: torsion is investigated where T_u > 0.25φT_cr (Eq. 5.7.2.1-3); solid sections T_cr = 0.126Kλ√f′c A_cp²/p_c (Eq. 5.7.2.1-4), K from Eq. 5.7.2.1-6 (1.0 without prestress); f′c not over 10 ksi for torsion; φ = 0.90 for torsion in reinforced concrete (5.5.4.2).
- **Where / what (all new, anchors `CBH1`):**
  - `cbcTorA(Tu_kft)` (before `function computeAll(){`): A_cp = b_w h, p_c = 2(b_w + h), T_cr, threshold 0.25φT_cr (kip-in), D/C = T_u/threshold, `consider` when T_u exceeds it.
  - `computeAll()` row: `torA` (AASHTO mode only).
  - `allChecks()` (after the shear row): `env("Torsion threshold, T_u ≤ 0.25φT_cr (above: torsion must be considered; not designed by this tool)","AASHTO 5.7.2.1", …,"tabShear")` with id `torA`; N/A where T_u = 0. A ratio above 1 is FAIL.
  - Shear tab: new first card "Torsion Threshold (AASHTO 5.7.2.1)" (`shTorA`): A_cp, p_c, T_cr, 0.25φT_cr worked, then each combination's comparison and, where exceeded, a FAIL box saying torsion must be considered and that the shear, longitudinal-steel and flexure results ignore it. `cbcCheckCard` links the Summary row there.
  - Loads input: the T_u column is shown in AASHTO mode (before: ACI with torsion ticked only).
  - Validation: the Scope note ("torsion module … hidden while AASHTO is selected") is replaced by a note on the threshold check; a warning lists the combinations above the threshold.
  - Report: new section "Torsion threshold (AASHTO 5.7.2.1)" (scope `tth`: steps Acp, pc, Tcr, thr, Tu<ci>); the chapter Summary and the suite shell's Report summary (anchor `else if(c.id==='torA') ks=`) link to `tth/Tu<ci>`.
- **Decisions (pending engineer review):**
  1. A_cp and p_c from the web b_w × h, flange ignored (as the ACI module): smaller T_cr, so the threshold is lower (conservative).
  2. The threshold is checked whatever the ACI "Check torsion" tick (which is hidden in AASHTO mode): any T_u entered counts. Saved AASHTO projects that carry a T_u from ACI use (e.g. the 13.5 k-ft of the default project's first combination) now show it and may FAIL; the user zeroes it if it does not apply.
  3. Compatibility torsion (5.7.2.1 allows T_u to be reduced to φT_cr with redistribution) is not taken into account here: the reduced value is still above 0.25φT_cr, so the result is the same.
- **Check cases:**
  - `aa100` (AASHTO 12 × 18 in, f′c 4 ksi, T_u 5 k-ft): A_cp 216 in², p_c 60 in, T_cr = 0.126 · 1 · 1 · 2 · 216²/60 = 195.9 k-in, 0.25 · 0.90 · 195.9 = 44.1 k-in = 3.67 k-ft; T_u 60 k-in → **D/C 1.36 FAIL (before: no torsion row, no FAIL).**
  - `aasT` (12 × 36 in tee, f′c 12 ksi → 10 ksi for torsion, T_u 25 k-ft): A_cp 432 in², p_c 96 in, T_cr = 0.126√10 · 432²/96 = 774.6 k-in; threshold 174.3 k-in (14.52 k-ft); T_u 300 k-in → **D/C 1.72 FAIL.** (The review's 848 k-in used f′c 12 ksi; 5.7.2.1 limits it to 10 ksi.)
  - Combinations with T_u = 0: N/A. ACI mode: unchanged (no `torA` field, no new row).
- **How verified:** headless main vs branch, review probe cases: ACI cases and every Dev case identical; every AASHTO case gains only the threshold row (N/A where T_u = 0), the new note and, for aa100 and aasT, the warning; no other value moved. Screenshot of the Shear tab (aasT) looked at. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no key or format change (T_u was already saved per combination).
- **Open items:** full AASHTO torsion design (5.7.3.4.2 V_eff in ε_s, 5.7.3.6.1/-.2 transverse, 5.7.3.6.3 longitudinal, Summary interaction) is not implemented yet; until then a combination above the threshold stays FAIL.

## 2026-11-07 — PR: claude/cbc-aashto-long-reinf, PR #992: https://github.com/mlococo88/All-Structural/pull/992 (CBM2: AASHTO 5.7.3.5 longitudinal reinforcement for moment and shear checked for every combination; CALCULATION CHANGE (new check), Beam Capacity tab, AASHTO mode; less conservative before)

Frame: Beam Capacity (`suite-frame-capacity`) and the suite shell's Report summary. Found in the in-depth review of 2026-11-07 (item M2).

### CBM2. 5.7.3.5 longitudinal reinforcement   [CALCULATION CHANGE: new check]
- **Governing provision (10th Ed. text checked):** AASHTO LRFD 10th Ed. (2024) 5.7.3.5, Eq. 5.7.3.5-1: the tensile capacity of the longitudinal reinforcement on the flexural tension side is at least |M_u|/(d_v φ_f) + 0.5N_u/φ_c + (|V_u/φ_v − V_p| − 0.5V_s) cot θ, with V_s (Eq. 5.7.3.3-4) not greater than V_u/φ_v; φ from 5.5.4.2; θ from 5.7.3.4. With torsion, 5.7.3.6.3 amends it.
- **Where / what (all new, anchors `CBM2`):**
  - `cbcLonA(F,sh,pf,Mu,Vu)` (before `function computeAll(){`): demand = |M_u|·12/(d_v φ_f) + max(0, |V_u|/φ_v − 0.5 min(V_s, |V_u|/φ_v)) cot θ (kip); capacity A_s f_y (A_s = tension steel of the combination's sense, `F.As`; f_y as in flexure); D/C = demand/capacity. No prestress (A_ps, V_p = 0) and N_u = 0 (the tool has no axial input). φ_f = the combination's flexural φ, φ_v, d_v, θ and V_s from `shear()`.
  - `computeAll()` row: `lonA` (AASHTO only).
  - `allChecks()`: `env("Longitudinal reinforcement for moment and shear","AASHTO 5.7.3.5", …,"tabShear")`, id `lonA`; N/A where M_u = V_u = 0.
  - Shear tab: new card "Longitudinal Reinforcement (AASHTO 5.7.3.5)" (`shLonA`) with the worked lines per combination and links to that combination's Shear (d_v, θ, V_s) and Flexure (φ_f) cards; `cbcCheckCard` links the Summary row there.
  - Report: new section "Longitudinal reinforcement (AASHTO 5.7.3.5)" (scope `lon`, steps Vs/dem/cap/dc per combination); chapter Summary key and suite shell Report summary (anchor `else if(c.id==='lonA') ks=`) → `lon/dc<ci>`; Report filter maps the section to the Shear tab.
- **Decisions (pending engineer review):**
  1. All tension steel of the sense is taken as fully developed at the section (the tool has no location or anchorage input; 5.7.3.5 says lack of full development shall be accounted for). Stated in the card and the Report.
  2. The end-support form (Eq. 5.7.3.5-2) is not separate: with M_u = 0, Eq. 5.7.3.5-1 gives the same shear term.
  3. Torsion (5.7.3.6.3) is not included; combinations above the 5.7.2.1 threshold already FAIL (CBH1a).
- **Check case `aasT`:** AASHTO tee 12 × 36 in, f′c 12 ksi, f_y 80 ksi, 6 #10 (7.62 in²), #4 @ 10 in, M_u 900 k-ft, V_u 120 kip.
  - d_v 31.18 in, θ 36.39°, V_s 101.54 kip, φ_f 0.90, φ_v 0.90.
  - V_s = min(101.54, 120/0.9 = 133.33) = 101.54 kip.
  - 10,800/(31.18 · 0.90) + (133.33 − 50.77) cot 36.39° = 384.9 + 112.0 = 496.9 kip.
  - A_s f_y = 7.62 · 80 = 609.6 kip → **D/C 0.815 PASS (before: no check).**
  - Other moved cases (new row only): `aasMinNeg` 1.13 FAIL (S2, top 2 #4); `aasMinNeg45` 1.22 FAIL; `aa100` 2.57 FAIL (its flexure D/C is already 1.92); `aasTeeNeg` 0.88 PASS. ACI: unchanged (no new field or row).
- **How verified:** headless main vs branch, review probe cases: ACI and Dev cases identical; AASHTO cases gain only the new row (values above). Screenshot of the Shear tab card (aasT) looked at; Report section §8 and summary link checked. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no key or format change.
- **Open items:** torsion in the longitudinal demand (5.7.3.6.3) with the full AASHTO torsion design.

## 2026-11-07 — PR: claude/cbc-skin-reinf, PR #1001: https://github.com/mlococo88/All-Structural/pull/1001 (CBM3: skin reinforcement checked where required — ACI 318-19 9.7.2.3 (h > 36 in) and AASHTO 5.6.7 (d_ℓ > 36 in); new input "Skin bars (each side face)", blank = none entered → FAIL where required; CALCULATION CHANGE (new checks), Beam Capacity tab; less conservative before)

Frame: Beam Capacity (`suite-frame-capacity`). Found in the in-depth review of 2026-11-07 (item M3).

### CBM3. Skin reinforcement   [CALCULATION CHANGE: new checks]
- **Governing provisions:**
  - ACI 318-19 9.7.2.3 (rendered PDF, printed p. 139; no 2022 erratum): where h exceeds 36 in, longitudinal skin reinforcement is distributed on both side faces for a distance h/2 from the tension face, with spacing not more than s of 24.3.2, c_c being the clear cover from the skin reinforcement to the side face. Table 24.3.2 / 24.3.2.1: s = min(15(40,000/f_s) − 2.5c_c, 12(40,000/f_s)), f_s may be 2/3 f_y.
  - AASHTO LRFD 10th Ed. (2024) 5.6.7 (text checked): where d_ℓ of nonprestressed members exceeds 3.0 ft, skin reinforcement on both side faces over d_ℓ/2 nearest the flexural tension reinforcement, A_sk ≥ 0.012(d_ℓ − 30) in²/ft of height on each face (Eq. 5.6.7-3); total per face need not exceed one-fourth of the required flexural tensile reinforcement; spacing not more than d_ℓ/6 or 12.0 in.
- **New input** (Transverse Reinforcement section): "Skin bars (each side face)": None / bar size, and "Skin bar spacing" (in), saved as `S.skin = {size, s}` (default `{size:"", s:0}`; `mergeState` now merges `skin` like the other groups). Shown in the Input Echo and the Report inputs note.
- **Where:** `detailing()`, new block before `/* maximum steel via net tensile strain */` (anchor `CBM3`); rows are added only where skin bars are required, so other projects are unchanged.
  - ACI, h > 36 in: `dSkin` "Skin reinforcement spacing (h > 36 in)": s_skin ≤ s_max with f_s = 2/3 f_y and c_c = cover + stirrup diameter; no bars entered → FAIL (provided "—").
  - AASHTO, d_ℓ > 36 in (d_ℓ = d of the outermost tension layer of the combination's sense): `dSkinA` A_sk = A_b·12/s ≥ min(0.012(d_ℓ − 30), (A_s/4)/(d_ℓ/24)); `dSkinS` s ≤ min(d_ℓ/6, 12 in); no bars entered → both FAIL.
  - `CBDC_COND` gets the conditions of the three new ids.
- **Decisions (pending engineer review):**
  1. ACI f_s = 2/3 f_y for the skin spacing (24.3.2.1 default), whatever crack-control basis is selected.
  2. ACI c_c to the side face = clear cover + stirrup diameter (skin bars inside the stirrup).
  3. AASHTO one-fourth cap computed with A_s provided (A_s required is not known to the tool): a larger cap, so the requirement is not reduced below what the code allows (conservative).
  4. Blank skin input = "not provided" → FAIL where required (the brief's rule).
- **Check cases:**
  - `aciDeep` (ACI 16 × 48 in, 4 #10, cover 2 in, #4 stirrups, f_y 60 ksi): f_s 40,000 psi, c_c 2.5 in, s_max = min(15 − 6.25, 12) = 8.75 in. **Before: no row (all PASS). After: no skin bars → FAIL;** with #4 @ 10 in → 10/8.75 = 1.14 FAIL; #4 @ 8 in → PASS.
  - `aasDeep` (same section, AASHTO): d_ℓ = 48 − 2 − 0.5 − 0.635 = 44.87 in; A_sk,req = 0.012(14.87) = 0.178 in²/ft (cap (5.08/4)/(44.87/24) = 0.679); s_max = min(7.48, 12) = 7.48 in. No bars → both FAIL; #4 @ 8 in → A_sk 0.30 in²/ft PASS (0.59), spacing 8/7.48 = 1.07 FAIL.
  - Sections with h ≤ 36 in (ACI) or d_ℓ ≤ 36 in (AASHTO): unchanged (no row).
- **How verified:** headless main vs branch, review probe cases: only aciDeep (and the new deep cases) moved; all other Beam Capacity and Dev cases identical. Screenshot of the Detailing tab (aasDeep) looked at. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar` (save round trip with the new field), `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** one new additive field `skin` (old saves read with the default "none"; no key change).
- **Open items:** the skin bars are not drawn in the section figure or the DXF sheets.

## 2026-11-07 — PR: claude/cbc-low-items, PR #1005: https://github.com/mlococo88/All-Structural/pull/1005 (CBL: review LOW items — L1 AASHTO γ_3 list per 5.6.3.3, L2 AASHTO-mode citations and ACI-only notes, L3 9.7.6.2.2 disclosure (reading kept), L4 h ≤ 10 in A_v,min exemption only where V_u ≤ φV_c, L6 AASHTO cover preset labels, L7 AASHTO w_c per Table 3.5.1-1; CALCULATION CHANGES in L4 (ACI, more conservative) and L7 (AASHTO f′c > 5 ksi, computed f_ss); L1 adds a γ_3 value)

Frame: Beam Capacity (`suite-frame-capacity`). Found in the in-depth review of 2026-11-07 (items L1–L7). L5 (C4, l_st from l_d after its 12 in floor) is left as is (conservative), as the brief says.

### CBL1. γ_3 by bar specification   [value set / labels]
- **Provision (10th Ed. text checked):** AASHTO LRFD 10th Ed. (2024) 5.6.3.3, γ_3: 0.67 A615 Gr 60; 0.75 A615 Gr 75; 0.76 A615 Gr 80; 0.75 A706 Gr 60; 0.80 A706 Gr 80; 0.67 A1035 Gr 100.
- **Before:** select `["0.67","0.75","0.76"]` labelled "0.67 — A615 Gr 60", "0.75 — A706 Gr 60", "0.76 — A615 Gr 75" (the 0.76 label was wrong: Gr 75 is 0.75, Gr 80 is 0.76; A706 Gr 80 = 0.80 was missing, so a user with A706 Gr 80 had to pick a lower, unconservative value).
- **After:** `G3_SPECS` (six rows above) and `cbcG3Key()` (anchor `CBL1`); the select lists the six rows; `S.mat.gamma3` still holds the number (saved format unchanged) and the new additive `S.mat.g3spec` remembers the row where two rows share a value. Old saves: 0.67 → "A615 Gr 60", 0.75 → "A615 Gr 75", 0.76 → "A615 Gr 80" (same numbers, no result change).
- **Check:** picking "0.80 — A706 Gr 80" in `aasMinNeg45` gives γ_3γ_1M_cr = 0.80 · 1.6 · 93.9 = 120.2 k-ft (the 1.33M_u term still governs S2).

### CBL2. AASHTO-mode citations   [wording]
- `allChecks()`: "Flexural capacity" cites "AASHTO 5.6.3.2 / 5.5.4.2" in AASHTO mode (before: "ACI 9.3.3 / 22.2" in both).
- `validate()`: the "Method" note (A_oh, p_h to the stirrup centreline, an ACI torsion item) and the "ACI 9.6.1.3" note are shown in ACI mode only (before: also in AASHTO mode).

### CBL3. ACI 9.7.6.2.2 reading   [disclosure only; no result change]
- The tool keeps triggering the d/4 limit from V_s required (V_u/φ − V_c). **Decision (pending engineer review):** kept as common practice; it avoids a spacing limit that depends on the spacing chosen. The Validation note now says so and states that under the literal reading (V_s provided) the limit applies wherever V_s,provided > 4√f′c b_w d, which can be tighter (for the default project: V_s,prov 60.75 > 46.10 kip, so s_max would be d/4 = 3.80 in).

### CBL4. Table 9.6.3.1 exemption for h ≤ 10 in   [CALCULATION CHANGE, ACI, more conservative]
- **Provision (rendered PDF, printed p. 136):** ACI 318-19 9.6.3.1: A_v,min where V_u > φλ√f′c b_w d, except the cases of Table 9.6.3.1 (h ≤ 10 in among them); for these cases A_v,min is still required where V_u > φV_c.
- **Before:** `} else if(smallH){` → "Exempt" (N/A) whenever h ≤ 10 in.
- **After:** `} else if(smallH && VuA<=sh.phi*sh.Vc+1e-9){` (exempt text now states V_u ≤ φV_c); otherwise the FAIL row, with a first line explaining that the exemption does not apply because V_u > φV_c.
- **Check:** ACI 12 × 10 in, 3 #5, f′c 4 ksi, no stirrups, d ≈ 7.69 in: V_c = 2√4000 · 12 · 7.69/1000 = 11.67 kip, φV_c = 8.75 kip. V_u = 6 kip → exempt (unchanged). **V_u = 9 kip → before "Exempt" (N/A), after A_v,min required: FAIL** (the shear-capacity row already failed: φV_n = φV_c < V_u).

### CBL6. AASHTO cover presets   [labels; one added preset]
- **Provision:** AASHTO LRFD 10th Ed. Table 5.10.1-1 lists "exposure to deicing salts" (2.5 in) and "exterior other than above" (2.0 in) as separate rows.
- **Before:** `{v:'exposed',label:'Exposed to weather / deicing',c:2.5}`. **After:** `{v:'exposed',label:'Exposure to deicing salts',c:2.5}` and a new `{v:'exterior',label:'Exterior, other than above',c:2.0}`. Saved projects keep 'exposed' = 2.5 in (no result change); the default AASHTO preset is still 'exposed'.

### CBL7. AASHTO E_c unit weight   [CALCULATION CHANGE, AASHTO, f′c > 5 ksi, computed f_ss only]
- **Provisions (text checked):** AASHTO LRFD 10th Ed. Eq. 5.4.2.4-1, E_c = 120,000K_1w_c^2.0f′c^0.33, w_c per Table 3.5.1-1 or C5.4.2.4; Table 3.5.1-1: normal weight 0.145 kcf for f′c ≤ 5.0 ksi, 0.140 + 0.001f′c for 5.0 < f′c ≤ 15.0 ksi.
- **Before:** `const fc=S.mat.fc, wc=0.145;` in `concreteE()`. **After:** `const wc=fc<=5?0.145:0.140+0.001*fc;` and the worked expression names w_c and Table 3.5.1-1. Used only for the cracked-section service stress f_ss (crack control with "computed" f_s) in AASHTO mode.
- **Check `aasT`** (f′c 12 ksi): w_c = 0.152 kcf; E_c = 120,000 · 0.152² · 12^0.33 = 6,297 ksi (before 5,730 ksi); n = 4.61 (before 5.06). Crack-control s_max 10.51 → 10.57 in (D/C 0.272 → 0.271). Lightweight concrete (λ < 1): the normal-weight table value is used as before (open item).
- **How verified (all LOW items):** headless main vs branch, review probe cases: ACI cases differ only in the 9.7.6.2.2 note text, except the new `aciShallowHi` (exempt → FAIL); AASHTO cases differ in the flexure citation and the removed ACI-only notes, and `aasT` in the crack s_max above; all Dev cases identical. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** additive field `mat.g3spec`; new cover preset key 'exterior'; no key change.
- **Open items:** L5 left (conservative); lightweight w_c for E_c.

## 2026-11-07 — PR: claude/cbc-aashto-torsion, PR #1032: https://github.com/mlococo88/All-Structural/pull/1032 (CBH1b: AASHTO torsion design of a solid section for every combination above the 5.7.2.1 threshold — V_eff in ε_s (5.7.3.4.2), T_n (5.7.3.6.2), combined shear + torsion transverse steel (5.7.3.6.1), section limit, longitudinal steel with torsion (5.7.3.6.3); the threshold row no longer FAILs; CALCULATION CHANGE, Beam Capacity tab, AASHTO mode, T_u > 0.25φT_cr only)

Frame: Beam Capacity (`suite-frame-capacity`) and the suite shell's Report summary. Found in the in-depth review of 2026-11-07 (item H1, second part; the first part was CBH1a, PR #987).

### CBH1b. AASHTO torsion design   [CALCULATION CHANGE]
- **Problem:** after CBH1a a combination with T_u > 0.25φT_cr was reported FAIL ("torsion must be considered; not designed by this tool"); its shear (ε_s, β, θ), its transverse steel and its longitudinal steel ignored T_u.
- **Governing provisions (AASHTO LRFD 10th Ed. (2024), text layer and rendered pp. 5-74, 5-80, 5-81 checked):**
  - 5.7.2.1: torsion considered where T_u > 0.25φT_cr; f′c not over 10.0 ksi for torsion or torsion and shear; T_r = φT_n (Eq. 5.7.2.1-2), φ = 0.90 (5.5.4.2).
  - 5.7.3.4.2: where torsion must be considered, V_u in Eq. 5.7.3.4.2-4 (ε_s) is replaced by V_eff; solid sections Eq. 5.7.3.4.2-5, V_eff = √(V_u² + (0.9p_hT_u/2A_o)²).
  - 5.7.3.6.1: transverse reinforcement not less than the sum of that for shear (5.7.3.3) and for the concurrent torsion (5.7.2.1, 5.7.3.6.2).
  - 5.7.3.6.2: T_n = 2A_oA_tf_y cotθ/s (Eq. 5.7.3.6.2-1, λ_duct = 1); A_t = one leg of the closed stirrup; C5.7.3.6.2: for solid sections A_o may be taken as the area enclosed by the centreline of a wall of thickness b_e = A_cp/p_c.
  - 5.7.3.6.3: Eq. 5.7.3.6.3-1 (solid sections) replaces Eq. 5.7.3.5-1: the shear term becomes cotθ·√((|V_u/φ| − 0.5V_s)² + (0.45p_hT_u/(2A_oφ))²); a bar in each corner of the stirrups.
  - 5.7.2.3: transverse reinforcement is required where torsion must be considered; 5.7.2.7: f_y up to 100 ksi only for flexural shear without torsion (else ≤ 60 ksi, or the 0.0035-strain stress ≤ 75 ksi).
- **Where / what (anchors `CBH1b`):**
  - `shear(F,Mu,Vu,sOv,tq)`: new optional `tq = {Veff, fcMax:10, fyt}` (AASHTO branch): V_eff replaces |V_u| in ε_s and in the |M_u| ≥ |V_u|d_v floor, f′c ≤ 10 ksi in V_c, V_n,max and A_v,min (Eq. 5.7.2.5-1 for the β choice), f_y of the stirrups = `fytTorA()`. Returns `fcUse`, `fytUse`, `Veff`. Before: `fc=S.mat.fc, fyt=fytDesign()` and `|Vu|` in ε_s. Without `tq` nothing changes; `a_g` is still taken 0 on the specified f′c > 10 ksi.
  - New `fytTorA()`, `cbcTorGeoA()` (x_1, y_1, p_h, A_cp, p_c, b_e, A_o), `cbcVeffA()`, `cbcTorDesA()` (T_n, φT_n, (A_v/s)_V, (A_t/s)_T, combined ratio, section limit) before `computeAll()`.
  - `cbcLonA(F,sh,pf,Mu,Vu,tD)`: with `tD` the shear term is cotθ·√(vTerm² + tT²), tT = 0.45p_hT_u/(2A_oφ).
  - `computeAll()`: above the threshold `sh` is computed with `tq`, `torD` is added to the row, `dcT = max(T_u/φT_n, combined, section)`, and `share` (the torsion steel reserved first, V_s on the rest with d_v cotθ, V_n ≤ V_n,max) gives the shear D/C, as in ACI mode.
  - `detailing(...,tor,torD)`: AASHTO s_max (5.7.2.6) with v_u from V_eff and f′c ≤ 10 ksi; without stirrups, transverse reinforcement is required where torsion must be considered (5.7.2.3).
  - `allChecks()`: the threshold row (`torA`, FAIL above 1) is replaced by "Torsional resistance, T_u ≤ φT_n" (`torAT`), "Combined shear and torsion transverse reinforcement" (`torAC`), "Section limit with torsion" (`torAS`), N/A where T_u ≤ 0.25φT_cr; the 5.7.3.5 row reads "(and torsion)", 5.7.3.5 / 5.7.3.6.3 where a combination has torsion.
  - Shear tab: the Torsion Threshold card shows a warning box with a link instead of the FAIL box; new card per combination "Torsion Design, Combination n (AASHTO 5.7.3.6)" (`shTorD<ci>`, `workTorA()`); the combination's shear card shows V_eff in ε_s, the torsion f_y and f′c ≤ 10 ksi, and the transverse steel shared with torsion; the Longitudinal Reinforcement card works Eq. 5.7.3.6.3-1 for those combinations.
  - Report: section "Torsion (AASHTO 5.7.2.1, 5.7.3.6)" (threshold steps, now information, plus scope `tad`: ph/be/Ao/Veff/Tn/dcT/avV/atT/dcC/dcS per combination); shear steps show V_eff; longitudinal steps add `tT`; T_u column in the load combination table in AASHTO mode; Summary keys `tad/dcT|dcC|dcS<ci>` in the chapter and in the suite shell (anchor `c.id==='torAT'`).
  - Validation: note and warning reworded (designed, not FAIL); warning when the 100 ksi f_yt tick is overridden by torsion.
- **Decisions (pending engineer review):**
  1. A_o from C5.7.3.6.2 (b_e = A_cp/p_c, web b_w × h, flange ignored as for T_cr); p_h to the stirrup centreline.
  2. V_eff is also used in the |M_u| ≥ |V_u|d_v floor of Eq. 5.7.3.4.2-4 (its "where" list) and in v_u for the 5.7.2.6 spacing tier (5.7.3.6.2 refers to modified v and V_u): larger demand, not less conservative.
  3. Section limit: AASHTO has no separate combined limit for solid sections; Eq. 5.7.3.3-2 is applied with V_eff ≥ V_u: V_eff ≤ φ0.25f′c b_v d_v.
  4. T_u is used as entered: the compatibility-torsion reduction to φT_cr (5.7.2.1) and the reduction of longitudinal torsion steel in the flexural compression zone (C5.7.3.6.3) are not applied.
  5. The stirrups are taken as closed; the corner bars of 5.7.3.6.3 are not checked (stated on screen).
- **Check cases (hand, all intermediate values as in the tool):**
  - `aasT` (AASHTO tee, web 12 × 36 in, f′c 12 → 10 ksi, f_y 80, f_yt 60 ksi, cover 2.0 in, #4 2-leg @ 10 in, 6 #10 (7.62 in²), M_u 900 k-ft, V_u 120 kip, T_u 25 k-ft = 300 k-in):
    x_1 = 12 − 4 − 0.5 = 7.50, y_1 = 31.50, p_h = 78.0 in; b_e = 432/96 = 4.50 in; A_o = 7.5 · 31.5 = 236.25 in²;
    V_eff = √(120² + (0.9 · 78 · 300/472.5)²) = √(120² + 44.57²) = 128.01 kip;
    ε_s = (10,800/31.177 + 128.01)/(29,000 · 7.62) = 0.002147 (before 0.002111); θ = 36.51° (36.39°); β = 1.839; V_c = 0.0316 · 1.839 · √10 · 12 · 31.18 = 68.75 kip (before 76.11 with f′c 12); V_s = 0.4 · 60 · 31.18 · cot 36.51°/10 = 101.07 kip;
    T_n = 2 · 236.25 · 0.20 · 60 · 1.3507/10 = 765.9 k-in, φT_n = 689.3, **T_u/φT_n = 0.435**;
    (A_v/s)_V = (133.33 − 68.75)/(60 · 31.18 · 1.3507) = 0.02556, (A_t/s)_T = 300/(0.9 · 2 · 236.25 · 60 · 1.3507) = 0.00870; 0.02556 + 2 · 0.00870 = 0.04297 > 0.40/10 = 0.04000 → **combined 1.074 FAIL**;
    shear after the torsion steel: (0.04 − 0.01741) · 60 · 31.18 · 1.3507 = 57.08 kip, φV_n = 0.9(68.75 + 57.08) = 113.25 kip → **1.060 FAIL** (before 0.751);
    section limit 128.01/(0.9 · 0.25 · 10 · 12 · 31.18 = 841.8) = **0.152**;
    longitudinal: 10,800/(0.9 · 31.18) + 1.3507 √(82.80² + 24.76²) = 384.9 + 116.7 = 501.6 kip vs A_s f_y 609.6 → **0.823** (before 0.815, no torsion).
    **Before: threshold row 1.72 FAIL. After: no threshold FAIL; torsion design FAILs on the transverse steel (1.07).**
  - `aasRT` (new, AASHTO rectangle 14 × 30 in, f′c 5, f_y = f_yt 60 ksi, cover 1.5 in, 4 #9 bottom (4.00 in²) + 2 #6 top, #4 2-leg @ 6 in; S1 M_u 300, V_u 60, T_u 20 k-ft; S2 −50, 20, 0):
    T_cr = 0.126√5 · 420²/88 = 564.8 k-in, threshold 127.1 k-in < 240 → torsion considered;
    p_h = 2(10.5 + 26.5) = 74.0 in, b_e = 4.773 in, A_o = 9.227 · 25.227 = 232.78 in²; V_eff = √(60² + 34.33²) = 69.13 kip;
    ε_s = 0.001804, θ = 35.32°, β = 2.040, V_c = 51.82, V_s = 145.01 kip;
    T_n = 2 · 232.78 · 0.20 · 60 · 1.4116/6 = 1,314.3 k-in → **0.203**; (A_v/s)_V 0.00682 + 2 · 0.00676 = 0.02035 vs 0.06667 → **0.305**; shear after torsion φV_n 150.67 → **0.398**; section **0.171**; longitudinal 155.75 + 1.4116√(33.33² + 19.07²) = 209.96 kip vs 240.0 → **0.875**.
    **Before: threshold 1.89 FAIL. After: all PASS.**
  - `aa100` (AASHTO default 12 × 18 in, f′c 4, f_yt 100 → 75 ksi, 3 #5, #4 @ 6 in, M_u 120, V_u 60, T_u 5 k-ft): A_o = 8.4 · 14.4 = 120.96 in², p_h 42.0 in, V_eff 60.73 kip, ε_s 0.006 (cap), θ 50°, V_c 9.43, V_s 59.75 kip; T_u/φT_n = 60/(0.9 · 507.5) = **0.131**; combined (0.06386 + 2 · 0.00438)/0.06667 = **1.089 FAIL**; shear after torsion **1.087 FAIL** (before 0.961); section **0.395**; longitudinal 2.572 (before 2.567; flexure is already 1.92 FAIL). Before: threshold 1.36 FAIL.
  - `aasTnoV` (new, aasRT without stirrups, M_u 100, V_u 10, T_u 15 k-ft): before threshold 1.42 FAIL; after T_n = 0 → torsional resistance and combined steel FAIL (≫1), and the 5.7.2.3 minimum transverse steel row now FAILs (required because torsion must be considered).
  - Combinations with T_u ≤ 0.25φT_cr and all ACI cases: unchanged.
- **How verified:** headless main vs branch, review probe cases (+ aasRT, aasTnoV): every ACI and Dev case identical; AASHTO cases without torsion differ only in the reworded notes, the new N/A Summary rows and the additive `fcUse`/`fytUse` fields of `sh`; aa100, aasT, aasRT, aasTnoV move as above. Worked steps compared with an independent hand script (all values above agree to the digits shown). Report model dumped (sections 7 and 8); screenshot of the Shear tab (aasT) looked at. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no key or format change.
- **Open items:** hollow sections (Eqs. 5.7.2.1-5, 5.7.3.4.2-6, 5.7.3.6.3-2) are outside the tool's section types; compatibility-torsion reduction (decision 4).

## 2026-11-07 — PR: claude/cbc-aci-lap-fc-order, PR #1042: https://github.com/mlococo88/All-Structural/pull/1042 (CBH2b: ACI compression lap splice — the one-third increase for f′c < 3000 psi applied after the 12 in minimum, per 25.5.5.1; CALCULATION CHANGE, Development & Splice tab, ACI mode, f′c < 3000 psi with small bars only; less conservative before)

Frame: Development & Splice (`suite-frame-dev`; byte-exact srcdoc helper, CRLF kept). Follow-up to CBH2 (#969), open item from the 2026-11-07 review.

### CBH2b. Order of the ×4/3 and the 12 in floor   [CALCULATION CHANGE]
- **Governing provision (ACI 318-19 25.5.5.1, rendered PDF printed p. 492):** (a)–(c) give l_sc as the longer of the expression (or l_st for f_y > 80,000 psi) and 12 in; then, for f′c < 3000 psi, the length of lap is increased by one-third. The increase therefore applies to the length after the 12 in minimum.
- **Where:** `calcCompSplice()`, ACI branch (anchor `CBH2b`).
  - Before: `if(inp.fc<3000) lsc_calc *= (4/3);` then `const lsc = Math.max(lsc_calc, 12);`
  - After: `const lsc0 = Math.max(lsc_calc, 12);` and `lsc = inp.fc<3000 ? lsc0*(4/3) : lsc0` (returns `lsc0`; `lsc_calc` is now the expression without the ×4/3). The Comp. Splice tab and the Report show "l_sc = 4/3·max(l_sc,calc, 12 in)" when f′c < 3000 psi; the commentary lists the 12 in minimum before the one-third increase.
- **Check cases (ACI):**
  - #4, f_y 40,000 psi, f′c 2500 psi: 0.0005 · 40,000 · 0.5 = 10.0 in. **Before: max(10.0 · 4/3, 12) = 13.33 in. After: 4/3 · max(10.0, 12) = 16.00 in.**
  - #3, f_y 60,000, f′c 2500: 11.25 in. **Before 15.00 in; after 4/3 · 12 = 16.00 in.**
  - #8, f_y 60,000, f′c 2500: 30.0 in → 40.0 in before and after (expression above 12 in: no change). f′c ≥ 3000 psi: no change. f_y 100 ksi, f′c low (`aciFy100lowfc`): l_sc unchanged (169 · 4/3).
- **AASHTO (unchanged):** 5.10.8.4.5a puts m = 1.33 for f′c < 3.0 ksi inside Eqs. 5.10.8.4.5a-1/-2 and the 12.0 in minimum outside, so the AASHTO order (factor, then floor) is as coded. Open item: the tool uses 4/3 = 1.333 where the 10th Ed. lists m = 1.33 (0.3 % conservative).
- **How verified:** headless main vs branch, all Dev probe cases: only the f′c < 3000 psi ACI cases with expression < 12 in move (above); all Beam Capacity cases identical; screenshot of the Comp. Splice tab (#4 case) looked at. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no change.

## 2026-11-07 — PR: claude/cbc-lw-unit-weight, PR #1048: https://github.com/mlococo88/All-Structural/pull/1048 (CBL7b: AASHTO E_c for the computed f_ss uses an entered unit weight w_c, or 0.110 kcf for lightweight concrete (λ < 1) when none is entered; new optional input "Unit weight w_c"; CALCULATION CHANGE, Beam Capacity tab, AASHTO mode, lightweight concrete or an entered w_c, computed f_ss only; less conservative before for lightweight concrete)

Frame: Beam Capacity (`suite-frame-capacity`). Open item of CBL7 (#1005), review item L7.

### CBL7b. Lightweight / entered unit weight in E_c   [CALCULATION CHANGE]
- **Provisions (10th Ed. text checked):** AASHTO LRFD 10th Ed. Eq. 5.4.2.4-1, E_c = 120,000K_1w_c^2.0f′c^0.33, w_c from Table 3.5.1-1 or C5.4.2.4; Table 3.5.1-1 (Ch. 3): lightweight concrete 0.110 to 0.135 kcf, normal weight 0.145 kcf (f′c ≤ 5.0 ksi) or 0.140 + 0.001f′c (5.0 < f′c ≤ 15.0 ksi); 5.4.2.8 (Eq. 5.4.2.8-2) relates λ to w_c for lightweight concrete.
- **Before:** `const wc=fc<=5?0.145:0.140+0.001*fc;` in `concreteE()` at any λ (lightweight concrete got the normal weight E_c: E_c too high, n too low, f_ss too low, so the crack-control spacing too large).
- **After (`concreteE()`, anchor `CBL7b`):** `wc = S.mat.wc>0 ? S.mat.wc : (S.mat.lambda<1 ? 0.110 : table value)`; the worked E_c line says which (entered / lightweight low end / Table 3.5.1-1). New input under Materials (AASHTO mode), "Unit weight w_c (for E_c; blank = Table 3.5.1-1)" (`S.mat.wc`, kcf, default 0 = not entered), shown in the Report inputs table; a Validation warning when λ < 1, f_ss is computed and no w_c is entered. ACI mode is unchanged (E_c = 57,000√f′c).
- **Decision (pending engineer review):** lightweight without an entered w_c → 0.110 kcf, the low end of the Table 3.5.1-1 range: the smallest E_c and largest n, hence the larger computed f_ss and the smaller spacing limit (checked: aasTlw s_max 10.39 → 10.02 in).
- **Check case `aasTlw`** (aasT with f′c 6 ksi, λ 0.85, M_s 500 k-ft, f_ss computed):
  - Before: w_c = 0.140 + 0.006 = 0.146 kcf, E_c = 120,000 · 0.146² · 6^0.33 = 4,620 ksi, n = 6.28; crack-control s_max 10.39 in (D/C 0.276).
  - After: w_c = 0.110 kcf, E_c = 120,000 · 0.110² · 6^0.33 = 2,623 ksi, n = 11.06; **s_max 10.02 in (D/C 0.286).**
  - With w_c = 0.125 kcf entered (`aasTlwWc`): E_c = 3,387 ksi; s_max 10.20 in (D/C 0.281). Normal weight with w_c = 0.150 entered (`aasTwc`, f′c 12): E_c 6,130 ksi (Table 0.152 → 6,297); s_max 10.57 → 10.55 in.
  - Normal weight without an entry, and ACI mode: unchanged.
- **How verified:** headless main vs branch, all probe cases: only the three cases above move (crack-control row); all other Beam Capacity and Dev cases identical. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar` (save round trip with the new field), `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** additive field `mat.wc` (old saves read 0 = not entered: normal weight saves unchanged; lightweight AASHTO saves with computed f_ss move as above).
- **Open items:** ACI mode E_c for lightweight concrete (ACI 318-19 19.2.2.1(a), w_c^1.5·33√f′c) is not changed; the Development & Splice frame's AASHTO n_s for λ_rc still uses the normal weight E_c (higher E_c, smaller k_tr credit: conservative, as its comment states).

## 2026-11-07 — PR: claude/cbc-asmin-handoff, PR #1055: https://github.com/mlococo88/All-Structural/pull/1055 (CBM1h: the A_s,min passed to Development & Splice ("From Beam Capacity", CBAR-1) is taken from the enveloped minimum-reinforcement check — the largest requirement among the combinations in the same sense of bending as the flexure-governing combination; CALCULATION CHANGE (hand-off value), AASHTO mode with a zero-moment combination; ACI unchanged in practice)

Frames: Beam Capacity (`suite-frame-capacity`, the shared-inputs block) and Development & Splice (`suite-frame-dev`, the "From Beam Capacity" note). Open item of CBM1 (#985), review item M1.

### CBM1h. A_s,min of the hand-off   [CALCULATION CHANGE: hand-off value]
- **Provisions:** AASHTO LRFD 10th Ed. 5.6.3.3 (checked per combination and enveloped since CBM1); ACI 318-19 9.6.1.2 (with CBH4 / CBM4).
- **Before (`asReqOut()`, anchor `CBAR-1`):** A_s,min from the flexure-governing combination (`govFlexIndex`) only: ACI its `dAsMin` need; AASHTO A_s,prov·min(γ3γ1M_cr, 1.33|M_u|)/φM_n of that combination.
- **After (anchor `CBM1h`):** among the combinations with the same sense of bending as the flexure-governing one (the same tension bars, A_s,prov), the one with the largest requirement: ACI the largest `dAsMin` need; AASHTO the largest `mr.need` (CBM1), A_s,min = A_s,prov·need/φM_n. The result names that combination (`min.ci`, `min.combo`); the Dev note adds "(combination k …: the largest minimum in this sense, as the enveloped check)" when it differs from the flexure-governing one; the AASHTO "Worked in" link goes to the Serviceability card "Minimum Reinforcement — Every Combination" (before: the governing-combination card).
- **Decision (pending engineer review):** combinations in the other sense of bending are not used (their A_s,min concerns the other face's bars). As in the enveloped Summary check, a combination with M_u = 0 counts as positive bending and takes the M_cr term alone (the convention of CBM1).
- **Check case `aasPos2`** (AASHTO 14 × 30 in, f′c 5 ksi, 2 #5 bottom (0.62 in²), γ3 0.67; S1 M_u 60, S2 5, S3 0 k-ft): f_r = 0.24√5 = 0.537 ksi, M_cr = 0.537 · 31,500/15/12 = 93.92 k-ft, γ3γ1M_cr = 0.67 · 1.6 · 93.92 = 100.68 k-ft; φM_n = 78.44 k-ft.
  - Before (S1 only): min(100.68, 1.33 · 60 = 79.8) = 79.8 → A_s,min = 0.62 · 79.8/78.44 = **0.631 in²**, A_s,req = 0.631 in².
  - After (S3, M_u = 0, the largest in the positive sense, as the Summary row): 100.68 → A_s,min = 0.62 · 100.68/78.44 = **0.796 in²**, A_s,req = 0.796 in²; filled into Development & Splice as A_s,req 0.80 in² (rounded up; before 0.64) with A_s,prov 0.62 in², so the excess factor is 1.0 both ways for this section (A_s,req > A_s,prov).
  - All review probe cases (ACI and AASHTO): the hand-off is unchanged (the flexure-governing combination already had the largest requirement in its sense).
- **How verified:** headless main vs branch, the hand-off object (`RBCAP.last` in the Dev frame) for all probe cases + aasPos2 and aasMinNegTop: only aasPos2 moves. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no change.

## 2026-11-07 — PR: claude/cbc-skin-draw, PR #1059: https://github.com/mlococo88/All-Structural/pull/1059 (CBM3d: skin bars drawn in the section figure and on the DXF / drawing sheets — section, elevation, bar schedule; display and export only, no result change)

Frame: Beam Capacity (`suite-frame-capacity`). Open item of CBM3 (#1001), review item M3.

### CBM3d. Skin bars in the drawings   [display / export only]
- **Where (anchors `CBM3d`):** new `cbcSkinBars(neg)` (before `svgSection`): positions of the entered skin bars (`S.skin`): both side faces, inside the stirrup, x = ±(b_w/2 − c_c − d_s − d_b/2); the first bar at s from the outermost tension layer toward the compression face, then every s, within the zone of the code (ACI 318-19 9.7.2.3: h/2 from the tension face; AASHTO LRFD 10th Ed. 5.6.7: d_ℓ/2 nearest the flexural tension reinforcement, d_ℓ = d of the outermost tension layer). Nothing when no skin bars are entered.
  - `svgSection(neg)`: teal dots at those positions (screen section, Visuals, Report overview), in the drawn sense.
  - `cbdwBuild()`: sheet 1 (section) — true-size circles on CB-REBAR, leader and callout "#n SKIN BARS @ s O.C., EACH SIDE FACE (k PER FACE)" with the zone rule; sheet 2 (elevation) — the skin bars as continuous lines with a callout; sheet 3 (schedule) — row "SK". The DXF uses the governing combination's sense (top face for a negative governing moment).
- **Decision (pending engineer review):** the bars are drawn only over the code zone, starting one spacing from the outermost tension layer (the checks of CBM3 test the spacing, not the positions).
- **Check:** `aasDeepSkin` (AASHTO 16 × 48 in, cover 2 in, #4 stirrups, 4 #10, skin #4 @ 8 in): d_ℓ = 44.865 in, zone d_ℓ/2 = 22.43 in → bars at 8 and 16 in above the tension layer (y from the top 36.87 and 28.87 in), x = ±(8 − 2 − 0.5 − 0.25) = ±5.25 in: 2 per face. `aciDeepSkin` (ACI, skin #4 @ 10 in): zone h/2 − (h − d) = 24 − 3.135 = 20.87 in → 10 and 20 in: 2 per face. DXF structure check passes; screenshots of the Visuals section and the DXF sheet 1 preview looked at.
- **How verified:** headless main vs branch, all probe cases: every computed result identical. `check-syntax`, `phone-layout --tool cbc`, `project-library --tool cbc/asd/rebar`, `rebar-redirect`, `dxf-print-sheets --tool cbc` pass, 0 console errors.
- **Saved data:** no change.

## 2026-11-07 — PR: fix/report-plaintext-tex (PR #1138: https://github.com/mlococo88/All-Structural/pull/1138) — the plain text this tool compares keeps its pre-TXP form (shared/steps.js TXP; no change on screen or in print)
### Where
- `rxRest` and the CBRF move (which tab content is added to the combined Report). Anchor text: `legacy` next to the call below.
- Before: `var txt=''; try{ txt=SharedReport.text(SharedReport.build(M)); }catch(e){ return; }`
- After: `var txt=''; try{ txt=SharedReport.text(SharedReport.build(M),{legacy:true}); }catch(e){ return; }`
- Before: `var txt=''; try{ txt=SharedReport.text(SharedReport.build({title:M.title,sections:M.sections.map(function(s){ return {title:s.title,note:s.note,subs:(s.subs||[]).filter(function(q){ return !q`
-   (end of that call): `filter(function(q){ return !q._rx; })}; })})); }catch(e){ return; }`
- After: `var txt=''; try{ txt=SharedReport.text(SharedReport.build({title:M.title,sections:M.sections.map(function(s){ return {title:s.title,note:s.note,subs:(s.subs||[]).filter(function(q){ return !q`
-   (end of that call): `filter(function(q){ return !q._rx; })}; })}),{legacy:true}); }catch(e){ return; }`
### Problem
- shared/steps.js `toText` (and so `SharedReport.text`) now writes TeX outside the notation subset as readable text (TXP, `fixlog/shared-steps.md`).
  This tool uses that plain text internally (to decide what to copy into its Report); `{ legacy: true }` keeps that text exactly as
  before, so the Report stays as it was (without it, the default project's Report lost the copied "1. Elastic Section Properties"
  equation line, because "\dfrac{3}{8}" is now "3/8" in the text and its numbers no longer counted as new).
### Governing provision
- None (display only; no computed value changes).
### Check case
- Default project, origin/main vs this branch, headless: the Report's rendered text (`.rp-doc` textContent) and the page text are identical.
### How verified
- `node tests/check-syntax.mjs`; `node tests/engine/run.mjs`; the headless comparison listed in the PR.

## 2026-11-08 — PR: nl-cbc-a (PR #1214: https://github.com/mlococo88/All-Structural/pull/1214) (CBNL-1: long notes of the Beam Capacity tab as a bold lead and a list — input panel, Summary, Flexure, Shear, Torsion, Serviceability, Detailing, Visuals, Drawings, Validation, and the Report; display only, no result change)

Frames: Beam Capacity (`suite-frame-capacity`) and the suite shell's Report (`rxWalk`). The ASD Beam Calcs and Development & Splice frames are CBNL-2 (next PR).

### CBNL-1. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07/08):** "There are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Approved for all tools. Pattern of Spread Footing SFNL (#1167).
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a one-line bold lead, then a list with bold lead words; action items ("Input needed: …", "Decision (pending engineer review): …") go first on their own line in the warning style. Every sentence, number, citation and link is kept, in the same order (except the two action lines moved to the top, below); only lead words, list-start capitals and end punctuation are new. New lead words carry no digits.
- **New helpers** (capacity frame, after `function el(`), anchor `/* CBNL (2026-11-08, engineer: long notes split up`:
  ```js
  function cbNLh(lead,items,o){o=o||{};const L=o.ol?"ol":"ul",ac=o.ac==null?"warnBox":o.ac;
    const li=(items||[]).filter(Boolean).map(x=>"<li>"+(Array.isArray(x)?"<b class=\"cbNLk\">"+x[0]+"</b> "+x[1]:x)+"</li>").join("");
    return (o.act||[]).filter(Boolean).map(a=>"<div class=\""+(ac?ac+" ":"")+"cbNLa\">"+a+"</div>").join("")+(lead?"<div class=\"cbNLl\">"+lead+"</div>":"")+(li?"<"+L+" class=\"cbNLu\">"+li+"</"+L+">":"");}
  function cbNL(cls,lead,items,o){const e=el("div",(cls?cls+" ":"")+"cbNL"); e.innerHTML=cbNLh(lead,items,o); return e;}
  function cbrNL(lead,items,o){o=o||{};
    return [...(o.act||[]).filter(Boolean).map(a=>({type:'note',warn:true,text:a})),lead?{type:'note',text:lead}:null,
      ...(items||[]).filter(Boolean).map(x=>({type:'note',text:'• '+(Array.isArray(x)?x[0]+' '+x[1]:x)}))].filter(Boolean);}
  ```
  A note `el("div","note","A. B. C.")` becomes `cbNL("note","A.",[["Lead:","b."],["Lead:","c."]])`; a Report note `{type:'note',text:'A. B.'}` becomes `...cbrNL('A.',[['Lead:','b.']])`.
- **CSS** (after `.figCap{…}`), tool-scoped, no new colours (the box's own colours), a list item kept on one printed page:
  ```css
  .cbNL .cbNLl{font-weight:600;margin:0 0 1px}
  .cbNL .cbNLu{margin:2px 0 3px;padding-left:18px}
  .cbNL .cbNLu>li{margin:1px 0}
  .cbNL .cbNLa{font-style:normal;margin:2px 0 4px;padding:4px 8px}
  .cbNL .cbNLa:not(.warnBox){padding:0;font-weight:600}
  .figCap.cbNL{text-align:left}
  @media print{.cbNL .cbNLu>li{break-inside:avoid}}
  ```
- **Report (shell, `rxWalk`, before `var kids=[].slice.call(e.children), leaf=`), anchor `/* CBNL (2026-11-08): a note built as a lead line and a list`:** a `.cbNL` element is kept or skipped as one note with the same test as before (`T.fresh(t)||T.newNum(t)`, `t` = the joined text of its parts), then copied as one Report line per part (lead; "• lead words text" per item; an action line `.cbNLa` as a warning line):
  ```js
  if(e.matches('.cbNL')){ var P=[].slice.call(e.querySelectorAll('.cbNLa,.cbNLl,.cbNLu>li')), tA=P.map(txt).filter(Boolean).join(' ');
    if(tA.length>=12&&(T.fresh(tA)||T.newNum(tA))){ P.forEach(function(p){ var x=txt(p); if(x) push({type:'note',warn:p.matches('.cbNLa')||undefined,text:(p.tagName==='LI'?'• ':'')+x}); }); T.seen(tA); }
    return; }
  ```
- **Display-only fields (strings read elsewhere unchanged):**
  - `validate()` notes ACI 9.7.6.2.2 and AASHTO 5.7.2.1 keep `msg` byte-identical and gain `nl:{lead,items,act}`, attached right after the push by `cbNLx(N[N.length-1],"nl",{…})` as a non-enumerable property (`function cbNLx(o,k,v){ if(v) Object.defineProperty(o,k,{value:v,enumerable:false}); return o; }`), so it is in no JSON, save or result snapshot; the Validation tab draws `cbNLh("<b>"+code+"</b> — "+nl.lead,nl.items,{act:nl.act})` and the Report's Validation notices use `cbrNL` from `nl` (other notices as before).
  - Detailing checks: `add(…,naWhy,naL)` (new optional 12th argument, attached with `cbNLx` as a non-enumerable property: `out.push(cbNLx({…},"naL",naL))`) for "Longitudinal torsion bar distribution" (A_ℓ entered as an area) and "Minimum shear reinforcement" (Table 9.6.3.1 exemption). `naWhy` is unchanged (Summary N/A list, dashboard chips, Report Summary); the Detailing tab's "Not applicable." box and the Report's 9.x "Not applicable" lines show `naL` when present.
- **Notes changed (anchor = the old opening text → new lead → item lead words):**
  1. Input, Reinforcement: "Each layer’s d is computed automatically" → "Layer depth d and face names:" → Depth d / Set d / Face convention / Negative M_u.
  2. Input, Torsion (`alWarn`): "These are reference figures." → Torsion steel / Placement / Flexural tension side; "The outermost perimeter layers are … in apart vertically … intermediate bars at mid-depth are required." is now the action line at the top (was the last sentence).
  3. Input, Crack control: "Enter the unfactored (service) moment" → "Service moment for crack control:" → Enter / fₛ / Worked in / Positive moment / Negative moment / No service moment entered yet.
  4. Input, Materials (AASHTO): "w_c enters E_c (Eq. 5.4.2.4-1)…" → Blank / If known.
  5. Summary: "Checks reported as N/A" ("• " lines with `<br>`) → a real list, one item per check (name — reason).
  6. Summary, All Combinations × Limit States: "Each row is one load combination; each column a limit state." → Why this table / Shading.
  7. Summary and Flexure, Section Flexural Capacity: "Both senses are reported…" → Positive (sagging) / Negative (hogging) / One face reinforced.
  8. Summary: "No tension reinforcement for … moment." → Why / Reported value.
  9. Flexure: "The combination that governs FLEXURE … is highlighted." → Kept open / Overall / Worked.
  10. Shear (Step 4): warning "The stirrup cannot resist shear and torsion independently." → V_s above / φT_n / Combined.
  11. Shear, AASHTO Torsion Design: "Decision (pending engineer review): AASHTO gives no separate cross-section limit…" → the decision as the action line, then "Torsion with shear, other limits:" → f′c / Longitudinal reinforcement / Corner bars.
  12. Shear, AASHTO Longitudinal Reinforcement: "Shear adds tension in the longitudinal reinforcement…" → A_s / V_s / With torsion.
  13. Torsion: "A_{ℓ,req} is the area that develops Tᵤ…" → "Longitudinal torsion steel, two requirements:" → A_{ℓ,req} / A_{ℓ,min} of 9.6.4.3 / Both / Input panel.
  14. Torsion: warning "φT_n above assumes the entire stirrup leg…" → Shear tab / Read together.
  15. Torsion: error "No longitudinal torsion reinforcement is provided (A_ℓ = 0)." → action line "Input needed: enter the longitudinal steel provided specifically for torsion, …" → Why.
  16. Serviceability, Service-Load Steel Stress: "ACI 24.3.2.1 allows f_s…" → "Service-load steel stress:" → ACI 24.3.2.1 / AASHTO 5.6.7 / Below / Used in.
  17. Detailing: "Most detailing limits depend on the section…" → "How the detailing checks are enveloped:" → Most limits / Crack control / Every combination / N/A.
  18. Detailing, N/A boxes (`naL`): "Not applicable." → Why / Confirm by inspection (torsion bar distribution); Exempt / Table 9.6.3.1 / Any depth / Confirm (shear exemption); Every combination.
  19. Visuals, section: "Drawn to scale for the sense of …" → Colours / Clear cover / Layer depths d; torsion legend "Purple dashed line is the closed-stirrup centreline…" → "Torsion in the figure:" → Purple dashed line / Purple rings / Illustrative.
  20. Visuals, forces: "Combination … (select above)." → Scales / Signs / Arrows / Values.
  21. Visuals, Design Assist: "Each curve is the design capacity…" → Star / Dashed red line / Use.
  22. Visuals, 3D: "Drag to rotate, scroll to zoom." → Scale / Length.
  23. Drawings: "One DXF file (AutoCAD R12, model space, full size in inches):" → Sheets / Layers / Title block / Development and splice lengths. (`SharedDxf.PRINT_NOTE`, a shared file, is not changed.)
  24. Validation: "N mandatory code limit(s) … not satisfied." → Mandatory / Result.
  25. Validation, Method Choices: ACI 9.7.6.2.2 (the "Decision (pending engineer review, 2026-11-07)" sentence now the action line at the top; Why / Both values) and AASHTO 5.7.2.1 (Threshold / Above it / T_u / Stirrups), through `nl`.
  26. Report, 3.2 Reinforcement: "Transverse: … Skin bars … Clear spacing …" → "Other reinforcement:" → Transverse (or "No transverse reinforcement specified.") / Torsion / Skin bars / Clear spacing between layers.
  27. Report, About the Beam Capacity chapter: "Equations are shown symbolically…" → "How this chapter is laid out:" → Equations / Results / Units / Combinations (or Omitted).
- **Not changed:** equation lines (TeX remarks such as "The numerator is negative …" belong to the worked step); figure captions of the Report (one string each, e.g. the overview "Cross-section, bw × h …"); the dashboard chips' expanded "N/A: …" line; `naWhy`, `msg` and every other string read by the Report lists, the dashboard or the hand-offs; notes under ~300 characters with one or two facts.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** default project (ACI, torsion on), Validation tab, Method Choices, ACI 9.7.6.2.2: before one 718-character paragraph; after the action line "Decision (pending engineer review, 2026-11-07): this V_s-required reading is kept …", the lead "ACI 9.7.6.2.2 — The tighter d/4 spacing limit is triggered from V_s REQUIRED (V_u/φ − V_c) …" and the items Why / Both values. Report §4.1 Notices: the same three parts as Report lines.
- **How verified:** headless Chromium, origin/main vs the branch, 31 cases (14 Beam Capacity projects: default, aciD, aasT, aasMinNeg, aciFy100, aciDeep, aciTeeCant, aasTeeNeg, aasDeepSkin, aciShallowLo, aasRT, aasTnoV, aasTlw, aciShallowHi; 2 ASD; 15 Development & Splice): `validate()`, `computeAll()`, `allChecks()` (without the new display fields `nl`, `naL`), the ASD and Dev results identical; the digit sequence of every Beam Capacity tab, every ASD and Dev tab and the combined Report text identical in all 31 cases once the two moved action lines are masked (those two lines occur 47 times, identically, in both versions). 0 console errors. Screenshots at 1440 and 390 px. Tests: see the PR.
- **Other copies:** none.

## 2026-11-08 — PR: nl-cbc-b (PR #1222: https://github.com/mlococo88/All-Structural/pull/1222) (CBNL-2: long notes of the Development & Splice and ASD Beam Calcs tabs as a bold lead and a list — input hints, narratives, commentary, Bar Schedule, Report; display only, no result change)

Frames: Development & Splice (`suite-frame-dev`) and ASD Beam Calcs (`suite-frame-asd`). Follows CBNL-1 (#1214, the Beam Capacity frame and the shell's `rxWalk`, which also copies the ASD tab's `.cbNL` notes).

### CBNL-2. Long notes split into a lead line and a list   [display only] [no result change]
- **Request and rule:** as CBNL-1. Every sentence, number, citation and link is kept in the same order. New lead words carry no digits. Where a lead word is old text (for example "1.5" or "ACI 318-19 Table 25.4.2.5:"), it is at its old place.
- **Development & Splice frame:**
  - CSS (after `.note .note-body .vardef .s{…}`), anchor `/* RBNL (2026-11-08`:
    ```css
    .rbNL .rbNLl{font-weight:600; margin:0 0 1px;}
    .rbNL .rbNLu{margin:2px 0 3px; padding-left:18px;}
    .rbNL .rbNLu>li{margin:1px 0;}
    .rbNL .rbNLa{margin:2px 0 5px; padding:5px 9px;}
    .note .note-body .rbNLp{margin:0 0 7px;}
    .note .note-body .rbNLp:last-child{margin-bottom:0;}
    @media print{.rbNL .rbNLu>li{break-inside:avoid;}}
    ```
  - Markup, written in the tab templates themselves: `<div class="… rbNL">[<div class="warnbox rbNLa">action</div>]<div class="rbNLl">lead</div><ul class="rbNLu"><li><b class="rbNLk">Lead words:</b> text</li>…</ul></div>`. A `<p>` of a commentary note becomes `<div class="rbNL rbNLp">`, and a `.vardef` becomes `<div class="vardef rbNL">`, with the symbol (`<span class="s">ψ_t = …</span> — Name.`) as its lead.
  - Report (`rbComm`, which reads the `.narr` and commentary notes into "Notes and commentary"), anchor `/* RBNL (2026-11-08): a block built as a lead line and a list`. An `.rbNL` block gives one Report line per part: the action line, the lead, then "• lead words text" per item. A list inside an action line stays in that line as "• (a) … • (b) …". Before: one line per block.
  - New `rbrNL(lead,items)` (before `function rbCommSub(`), used by `rbrModel` for two Report-only notes.
  - Notes changed (anchor = the old opening text → new lead → item lead words):
    1. Input, λ hint: "Used only when Lightweight is ticked." → ACI 318-19 19.2.4.1 / AASHTO 5.4.2.8 / Accepted.
    2. Input, excess reinforcement hint. Action line first: "The tool does not check where the bar is, so do not tick this if any of these apply — ACI 318-19 25.4.10.2:", with (a)–(f) as a list, then the AASHTO λ_er sentence. Then the lead "Reduces l_d by A_s,req/A_s,prov (…)" → Splices / Class A. The lead has no digits, so the digit order is unchanged.
    3. Input, "A_s,req for a beam:" → Minimum governs / Why.
    4. Input, AASHTO hook ties: → Do not tick.
    5. Input, AASHTO bend radius: "AASHTO 5.10.8.2.4a." → Blank / Smallest R / Galvanized bars.
    6. Excess reinforcement block: "When more steel is provided…" → Reduction / AASHTO (AASHTO only); "Important limits:" → Not permitted / Never longer.
    7. Tension (ACI): narrative "The general equation is used…" → Why / Bond / Splitting; ψ_t → Why / Top bar / Other bars; ψ_e → Why / 1.5; ψ_s → Smaller bars / Larger bars; ψ_g → Why / Values; λ → Why / Normalweight / ACI 318-19 Table 25.4.2.5; "This term is what separates…" → It rewards confinement / Denominator.
    8. Tension (AASHTO): narrative → "Tension development, AASHTO:" → Basic length / Factors / Full development; "The squared bracket…" → Squared / F_h; "λ_rc rewards cover…" → No transverse steel / k_tr / β_t / Bounds.
    9. Hook (ACI): narrative "Hooks transfer force…" → ACI 318-19 / Measured; ψ_r → Why / Values / Effect; ψ_o → 1.0 / All other cases; ψ_c → Why / Values; "Why d_b^{1.5} instead of d_b?" → Bearing / Exponent; "Not applied to the hook." → ACI 318-19 25.4.10.1 / Hooked bars / So; "The straight development length rarely fits…" → Measured / Floors.
    10. Hook (AASHTO): narrative "The 10th Edition develops a hooked bar…" → Hook force / l_dh / Applies to; "R is measured from the center of the bend…" → Tighter bend / Efficiency factor.
    11. Compression: ACI "A bar in compression doesn't try to split…" → Shorter / Dropped terms; AASHTO narrative "AASHTO compression development takes the larger…" → As in ACI / λ_er and λ / λ_rc.
    12. Tension splice: "Class B (1.3 l_d) — The default." → When / Safe.
    13. Bar Schedule: narrative "Every length below is computed…" → Highlighted / Values / Use; hint "All lengths in inches." → Tension splice / Excess reinforcement / *N/P; "This schedule is the single most-used output for detailing." → Look-up / Consistent.
    14. Report: the project note "… Development & Splice, by Mario Lococo." → Equations / Units / Values; 20.1 "All lengths in inches, rounded to 0.1 in., …" → Excess reinforcement / *N/P, then the "On screen: Bar Schedule tab" link as its own line.
- **ASD Beam Calcs frame:** helpers `cbNL(cls,lead,items)` and `cbrNL(lead,items)` (after `function el(`) and the CBNL-1 CSS, without the action-line rules. Notes:
  1. Input, Allowable Stresses: "AASHTO 8.15.2 service-level allowables, set automatically from f'_c and f_y (auto):" → f_c,inv / f_s,inv / f_s,op / Override / Operating f_c.
  2. Summary & Rating, Scope: "Scope: singly reinforced flexure only (…)." → Compression steel / Shear.
  3. Report, Analysis and rating: the Scope note → Compression steel / Shear / Pass / Operating f_c (when above 0.60f′c).
  4. Report, About the ASD chapter: "Equations are shown symbolically…" → "How this chapter is laid out:" → Equations / Inputs / Pass / Units.
- **Not changed:** the c_b, A_tr, s/n, K_tr, λ_rl, λ_cf, hook ψ_e, Class A and other definitions and notes of one or two sentences under ~300 characters; the References table; title-block lines.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** Development & Splice, AASHTO, #8, f′c 4000 psi, lightweight λ 0.85, excess 0.8/1.0 (`aasLW085ex`), Tension tab. The 436-character narrative becomes the lead "Tension development, AASHTO:" and three items, with "λ_er·f_y", "F_h = 0", "fourth root of f'c", "12 in. minimum" and "§5.10.8.1.1" unchanged. Report §15.2 shows the same four lines.
- **How verified:** headless Chromium, CBNL-1 (origin/main) vs the branch, the same 31 cases as CBNL-1. Every result (Beam Capacity, ASD, Development & Splice) is identical. The digit sequence of every tab's text (the 2 ASD and 15 Dev cases changed wording) and of the combined Report text is identical in all 31 cases. 0 console errors. Screenshots at 1440 and 390 px. Tests: see the PR.
- **Other copies:** none. The standalone rebar calculator is a redirect page (RBRT), so the Development & Splice tab is the only copy.

## 2026-11-08 — PR: nl-cbc-c (PR #1226: https://github.com/mlococo88/All-Structural/pull/1226) (CBLB: the check summary panel (CBDC) as a left column from 1200 px, was 1500 px; 240 px wide from 1200 to 1499 px; display only, no result change)

Frame: Beam Capacity (`suite-frame-capacity`).

### CBLB. The check summary is on the left at common laptop widths   [display only]
- **Request (engineer, 2026-11-07/08):** the left summary panel in every tool with summary cards, the way it was done in Retaining Wall (RWLB #984), Spread Footing (SFLB #988), Light Pole (LPLB #991) and Shear and Moment Diagrams (SMLS #1130): a left column from 1200 px, 240 px up to 1499 px, a « collapse button with a per-tool key, a click opens the card that works the value, nothing changes below 1200 px. The Beam Capacity tab already had this panel (CBDC, 2026-11-05: one chip per check, name, D/C or condition, PASS / FAIL / N/A; click → `cbcGoto` to the card; « with key `cbc_dashCollapsed_v1`), but only from 1500 px. Below that it sat as a compact grid above the output tabs. Only the breakpoint and the width change here.
- **Where:**
  - CSS: `@media screen and (min-width:1500px){` (the CBDC block, anchor `body.cbcDashWide #cbcDashCol{display:block;flex:0 0 292px`) → `@media screen and (min-width:1200px){`, with the comment `/* CBLB (2026-11-08 … */` above it. After that block, added:
    ```css
    @media screen and (min-width:1200px) and (max-width:1499.98px){   /* CBLB: 240 px column from 1200 to 1499 px */
      body.cbcDashWide #cbcDashCol{flex-basis:240px;width:240px}
      body.cbcDashWide #inputPanel{flex-basis:calc((100% - 240px)*.33);max-width:calc((100% - 240px)*.33)}
    }
    ```
    The collapsed rules (42 px strip) are more specific (`body.cbcDashWide.cbcDashColl …`), so they still win.
  - JS: `const CBDC={key:'cbc_dashCollapsed_v1',mq:window.matchMedia?window.matchMedia('screen and (min-width:1500px)')` → `'screen and (min-width:1200px)'` (comment `/* CBLB: was 1500px */`). Comments on `#cbcDashCol`, `#cbcDashBox` and above `const CBDC` follow.
- **Decision (pending engineer review):** from 1500 px the column stays **292 px** as before, the width Retaining Wall and Light Pole kept there. The brief's 280 px (Spread Footing's width) would change the layout that already exists at that width; one rule changes it if wanted.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data (§5):** no key or format changed (`cbc_dashCollapsed_v1` as before).
- **Check case / how verified:** headless, origin/main vs the branch, default project, frame widths 1920 / 1440 / 1280 / 1200 / 1024 / 390 px:

  | Width | Column, main | Column, branch | Input panel, branch | Output panel, branch |
  |---|---|---|---|---|
  | 1920 | 292 | 292 | 537 | 1091 |
  | 1440 | none (grid above the tabs) | 240 | 396 | 804 |
  | 1280 | none | 240 | 343 | 697 |
  | 1200 | none | 240 | 317 | 643 |
  | 1024 | none | none | same as main | same as main |
  | 390 | none | none | same as main | same as main |

  All widths are px. No sideways scroll, 17 chips, 0 console errors. At 1280 px, a click on the FAIL chip "Torsional capacity" opens the Torsion tab at "Combination 1 — 1.2D + 1.6L"; « gives the 42 px strip and `cbc_dashCollapsed_v1` = '1'. Page text and storage are identical (`compare.mjs --tool page`). Screenshots looked at. Tests: see the PR.
- **Other copies:** none.

## 2026-11-10 — PR: asm-notes-cbc (PR #1307: https://github.com/mlococo88/All-Structural/pull/1307) (CBASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every "Decision (pending engineer review)" and engineer's decision / definition in this fixlog, checked against the notes and the code. The table (32 items: 15 with a note added, of which item 2 is also corrected; item 1 corrected; 12 already present; 4 not applicable) is in the PR. No code-vs-decision mismatch found.
- **Where (all inside the `srcdoc` of the frames, decoded, edited, re-encoded, CRLF kept; anchor = the text before the change):**
  1. Beam Capacity frame, `validate()`, ACI 9.7.6.2.2 notice (anchor `code:"ACI 9.7.6.2.2"`). `msg` and the `act` line: `Decision (pending engineer review, 2026-11-07): this V_s-required reading is kept as common practice (it avoids` → `This tool uses the V_s-required reading, as common practice (it avoids`. The `act:[…]` line becomes the third list item `["Reading used:","this tool uses the V_s-required reading, …"]` (no action line).
  2. New `cbcTorABasis()` before `/* CBH1b (2026-11-07): worked AASHTO torsion design of one combination`: four items, "Shear flow path:" (A_o per C5.7.3.6.2, b_e = A_cp/p_c of the web b_w × h, flange ignored; p_h to the stirrup centreline), "V_eff:" (also in the |M_u| ≥ |V_u|d_v floor of Eq. 5.7.3.4.2-4 and in v_u of the 5.7.2.6 tier), "Section limit:" (no separate combined limit for a solid section; Eq. 5.7.3.3-2 applied to V_eff), "T_u:" (used as entered: no compatibility reduction to φT_cr, 5.7.2.1, and no C5.7.3.6.3 compression-zone reduction of the longitudinal torsion steel).
     - `workTorA()`: `cbNL("note","Torsion with shear, other limits:",[["f′c:",…` → `cbNL("note","Torsion with shear, basis and other limits:",[...cbcTorABasis(),["f′c:",…`; its `{act:["Decision (pending engineer review): AASHTO gives no separate cross-section limit …"]}` removed (now the "Section limit:" item).
     - `cbcRptModel()`, step `dcS`: label `Section limit with torsion (Eq. 5.7.3.3-2 applied with V_eff; decision pending engineer review)` → `Section limit with torsion (Eq. 5.7.3.3-2 applied with V_eff)`; after the torsion-design note (anchor `a longitudinal bar is needed in each corner of the closed stirrup (5.7.3.6.3). [[tab:tabShear|On screen: Shear tab]]'}`) `,...cbrNL('Basis of the torsion design:',cbcTorABasis())`.
  3. Loads input, after the note `A negative M_u is hogging (tension at the top face).`: AASHTO only, `AASHTO: every T_u entered is checked against the 5.7.2.1 threshold 0.25φT_cr (Shear tab) and, above it, is used as entered in the torsion design (no compatibility-torsion reduction).` Report, threshold note: `Above the threshold …` → `Every T_u entered is checked; A_cp and p_c are those of the web, b_w × h (any flange ignored: smaller T_cr, conservative). Above the threshold …`.
  4. Longitudinal Reinforcement card (`shLonA`): new item `["End support:","the end-support form (Eq. 5.7.3.5-2) is not checked separately: with M_u = 0, Eq. 5.7.3.5-1 gives the same shear term."]`; the Report note gets the same sentence before `[[tab:tabShear|…`.
  5. `detailing()`, `dSkin` derivation, third element of the f_s / c_c line: `c_c: clear cover from the skin bar …` → `f_s = 2/3 f_y (24.3.2.1) whatever f_s basis is chosen for crack control; c_c: clear cover from the skin bar …` (tab and Report).
  6. Skin input note: + ` The section figures and drawing sheets show the bars over that zone only, the first one spacing from the outermost tension layer.`; Report inputs `Skin bars:` item: + ` (drawn over the zone of 9.7.2.3 / 5.6.7 only, the first one spacing from the outermost tension layer)`.
  7. `dAsMin` derivation: `Flange in tension, statically determinate beam: b_w = min(b_f, 2b_w)` → `Flange in tension, statically determinate beam (the default unless the beam is marked continuous): b_w = …`; Section input note: `Choose “indeterminate” only for a continuous beam.` → `Statically determinate is the default (the larger A_s,min), also for a project saved before this input; choose “indeterminate” only for a continuous beam.`
  8. New `cbcLamBasis()` before `function cbcLamMsg(){` (ACI: accepted 0.75 to 1.0, 19.2.4.1, Tables 19.2.4.1(a)/(b); AASHTO: above 0 up to 1.0, Eq. 5.4.2.8-1 has no lower bound so below 0.75 is accepted, Eq. 5.4.2.8-2 gives 0.75–1.0, the Development & Splice tab accepts 0.75–1.0). Shown under the λ input (`fRow(b,"λ (lightweight)"…`) and as a note after the Report "Section and materials" table.
  9. `buildDrawingsTab()` list: new items "Cross section:" (positive-moment orientation, the bottom face holds the "Tension" layers; skin bars next to the tension face of the governing combination) and "Stirrup:" (both 135° hooks at the top-left corner; interior legs straight, left to the detailer).
  10. ASD frame, card `figStress` caption: + ` The tool rates by allowable moments and computes no stress under the applied M_DL + M_LL+I, so no service-stress diagram is drawn.`; `asdRptModel()` figure caption: + `. No service-stress diagram: …`.
  11. Development & Splice frame, `rbCapNote()`: before `A_s,prov = ${fmt(d.asProv,2)} in². Filled:` the sentence `A_s,min is the largest minimum among the combinations in the same sense of bending (the other sense concerns the other face's bars; a combination with M_u = 0 counts as positive bending), as the enveloped check;`. `rbCapRpt()`: `A_s,min per '+d.min.ref+'` + `, the largest among the combinations in the same sense of bending, M_u = 0 counted as positive`.
  12. `rbrComp()`, step `ldccalc` label (AASHTO): `, divided by λ` → `, divided by λ; λ_rc taken as 1.0 (the reduction for spirals or hoops of 5.10.8.2.2b is not applied: conservative)`.
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5). Code comments that still say "pending engineer review" (`concreteE`, the 5.7.2.6 tier, the CBH1b header) are not shown and are unchanged.
- **Check case:** AASHTO tee web 12 × 36 in, f′c 12 ksi, 6 #10, #4 @ 10 in, M_u 900 k-ft, V_u 120 kip, T_u 25 k-ft: Shear tab, Torsion Design card, "Torsion with shear, basis and other limits:" lists Shear flow path / V_eff / Section limit / T_u / f′c / Longitudinal reinforcement / Corner bars; section limit D/C 0.147 as before; Report Torsion section ends with "Basis of the torsion design:" and the same four items. Default project, Validation tab: the 9.7.6.2.2 notice has "Reading used: this tool uses the V_s-required reading …", no action line.
- **How verified:** main (36102e6) vs branch, headless (`tests/lib.mjs openPage`), 4 Beam Capacity cases plus a Development & Splice AASHTO lightweight case: results identical; the digit sequences of the input panel, every output tab, the ASD tabs, the Development & Splice frame and the Report text identical except the inserted note digits (listed in the PR) and the removed date 2026-11-07; 0 console errors. `node tests/check-syntax.mjs`; `phone-layout --tool cbc`; `project-library --tool cbc/asd/rebar`; `rebar-redirect`; `dxf-print-sheets --tool cbc`; `tests/engine/run.mjs report steps steps-groups report-wiring` (42 passed).
- **Other copies:** none (the standalone rebar page is a redirect since RBRT).

## 2026-11-10 — PR: asm-notes-rebar (PR #1317: https://github.com/mlococo88/All-Structural/pull/1317) (RBASM) — Development & Splice tab: the ACI Rebar Development Length decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Why:** the standalone rebar page is a redirect since RBRT (#804); the decisions recorded in `fixlog/ACI Rebar Development Length.md` (#15, #30, #140, #288, #322, #334, #536, PHN) now live in the Development & Splice frame (`suite-frame-dev` srcdoc). CBASM (#1307) audited this fixlog only, so that fixlog was audited here (table in the PR; summary in that fixlog, same date).
- **Where (inside the `suite-frame-dev` srcdoc, decoded `&quot;` → `"`, `&amp;` → `&`, edited, re-encoded; CRLF kept):**
  1. `tabTensionAASHTO()`, card "3. Confinement Factor", note list. Anchor `<li><b class="rbNLk">Bounds:</b> the result is bounded between 0.3 and 1.0.</li></ul></div>`)`. Before: list ends with "Bounds". After: + `<li><b class="rbNLk">E_c and n_s:</b> E_c is taken from Eq. 5.4.2.4-1 with K_1 = 1.0 and the normal weight w_c of Table 3.5.1-1, also for lightweight concrete; there it overestimates E_c, so n_s and the k_tr credit are smaller (conservative).</li>` (Report: Tension development, Notes and commentary, through `rbCommSub`).
  2. `tabCompAASHTO()`, lead list. Anchor `<li><b class="rbNLk">λ_rc:</b> λ_rc = 1.0 (no reduction for spirals or hoops, §5.10.8.2.2b).</li></ul></div>``. After: + `<li><b class="rbNLk">f'c:</b> √f'c is taken with f'c not more than 10 ksi, a limit of this tool (§5.10.8.2.2a states none); a higher f'c gives no further reduction (conservative).</li>` (Report: Compression development, Notes and commentary).
  3. `validate()`, AASHTO #14/#18 hook notice. Before: `… the hook length shown for #${inp.barSize} is outside their scope.`` After: `… outside their scope (computed with the same equations, with no increase applied).`` (tab notices and Report Validation notices).
  4. `buildInputPanel()`, panel H "Save and open", after `<button class="btn primary" id="rbPrintBtn" …>Print / PDF Report</button>`: + `<div class="hint" style="margin-top:6px">A project saved before an input existed opens with that input's default: compression &psi;<sub>r</sub> = 1.0, no bar spacing, &lambda; = 0.75, &beta;<sub>t</sub> = 0 and R blank (minimum standard bend).</div>` (the values used are in the Report's Design inputs table).
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5). Basis cited (paraphrased): AASHTO LRFD 10th Ed. (2024) Eq. 5.4.2.4-1, Table 3.5.1-1, 5.10.8.2.2a, 5.10.8.2.4.
- **Check case:** AASHTO, #14, f_y 80 ksi, f′c 12 ksi, lightweight λ 0.85, β_t −0.3, A_tr 0.4 / s 6 / n 2: Tension tab, Confinement Factor commentary ends with "E_c and n_s: …"; Compression tab lists "f'c: √f'c is taken with f'c not more than 10 ksi …"; the hook notice ends "(computed with the same equations, with no increase applied)". Every length as before.
- **How verified:** origin/main (62ffbf6) vs branch, headless (`tests/lib.mjs openPage`), 6 Development & Splice cases (ACI default; ACI #14 f_y 80 lightweight, hook confined, K_tr, spacing 4, ψr 0.75, excess, Class A; AASHTO default; AASHTO #14 f′c 12 ksi lightweight β_t −0.3; AASHTO #18 f_y 80 f′c 2,500 R 5 excess; AASHTO #4 f_y 40 R 6 excess): `computeFactors`, every calc function for all 11 bars identical; tab, input panel, validation and `rbrModel()` digits identical apart from the note digits listed in the PR; 0 console errors; no sideways scroll at 390 px.
- **Other copies:** none (the standalone page is a redirect).

## 2026-11-10 — PR: claude/cbc-compression-lap-133 (PR #1322: https://github.com/mlococo88/All-Structural/pull/1322) (CBCL) — Development & Splice tab, AASHTO compression lap splice: m = 1.33 for f′c < 3.0 ksi (was ×4/3); #14/#18 same-size compression lap N/P cites 5.10.8.4.5a   [calculation change, AASHTO f′c < 3.0 ksi only; citation change; no saved key or format change]
- **Engineer decisions (2026-11-10):** (1) the #14/#18 compression lap N/P banner and the bar-schedule footnote cite 5.10.8.4.5a (#14/#18 may be lap spliced in compression only to #11 and smaller bars), not 5.10.8.4.2a (which in the 10th Ed. applies to tension); the N/P flag is unchanged. (2) the f′c < 3.0 ksi factor on the AASHTO compression lap is 1.33 (the value of m listed in 5.10.8.4.5a), not 4/3.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 5.10.8.4.5a, Eqs. 5.10.8.4.5a-1 / -2 (m = 1.33 where f′c < 3.0 ksi; last paragraph: #14 and #18 to #11 and smaller in compression); Art. 5.10.8.4.2a (no lap splices for bars larger than #11 in tension). Both checked in the 10th Ed. PDF.
- **Where (inside the `suite-frame-dev` srcdoc; decoded `&quot;` → `"`, `&amp;` → `&`, edited, re-encoded; CRLF kept):**
  1. `calcCompSplice()`, AASHTO branch. Before: `if(inp.fc<3000) lsc_calc *= (4/3);` After: `if(inp.fc<3000) lsc_calc *= 1.33;   // CBCL (2026-11-10): m = 1.33, AASHTO LRFD 10th Ed. 5.10.8.4.5a (before: 4/3)`. Comment above: `// x4/3 where f'c < 3.0 ksi; >= 12 in. m = 1.0 (…)` → `// m = 1.33 where f'c < 3.0 ksi (engineer decision 2026-11-10, CBCL: …), else // m = 1.0 (…); >= 12 in.`. Return (AASHTO): `return {lsc_calc, lsc, lowFc: inp.fc<3000, hiFy};` → `return {lsc_calc, lsc, lowFc: inp.fc<3000, hiFy, m: inp.fc<3000 ? 1.33 : 1.0};` (display only). The ACI branch (×4/3 after the 12 in. floor, ACI 318-19 25.5.5.1) is untouched.
  2. `tabCSpliceAASHTO()`:
     - banner `Lap splice NOT permitted (${lapRef(f)}).</b> Lap splices shall not be used for bars larger than No. 11.` → `Lap splice of #${inp.barSize} to #${inp.barSize} NOT permitted (AASHTO 5.10.8.4.5a).</b> In compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap of #${inp.barSize} bars is not permitted.`;
     - narrative `the length is increased by one-third (§5.10.8.4.5a)` → `, m = 1.33 (§5.10.8.4.5a)`;
     - varTable m row `"1.0"` → `fmt(s.m,s.lowFc?2:1)`, with the label "Modification factor (1.33: f'c < 3.0 ksi)" when f′c < 3.0 ksi;
     - note `m = 1.0` line gains "Used where f'c is 3.0 ksi or more.";
     - `f'c < 3.0 ksi — The length is increased by one-third (×4/3).` → `— m = 1.33, which lengthens the splice by 33 %.`;
     - new line `Basis — §5.10.8.4.5a lists m = 1.33 where f'c is less than 3.0 ksi; the tool uses that value as written (not 4/3). The smaller m allowed for ties or spirals is not taken, also not together with the 1.33.`;
     - eqBlock substitution `0.5\\times 1.0\\times …` → `0.5\\times ${fmt(s.m,s.lowFc?2:1)}\\times …` (same for f_y > 60), result prefix `\\times\\tfrac{4}{3}\\ (f'_c<3.0\\ \\text{ksi})\\quad ` → `m = 1.33\\ (f'_c<3.0\\ \\text{ksi})\\quad `.
  3. `tabBatch()` footnote `*N/P:` (AASHTO) `lap splices not used for bars larger than No. 11 (AASHTO 5.10.8.4.2a).` → `in tension, lap splices are not used for bars larger than No. 11 (AASHTO 5.10.8.4.2a); in compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap is not permitted (AASHTO 5.10.8.4.5a).` Same text in `rbrModel()` (Report bar schedule, anchor `['*N/P:',A?`).
  4. `rebarResultRows()`: `if(np && !all) rows.push(lapRow());` (csplice) → `rows.push(A?Object.assign(lapRow(),{ref:"AASHTO 5.10.8.4.5a"}):lapRow())`; compression row `(incl. ×4/3 for f′c < 3,000 psi)` → in AASHTO `(incl. m = 1.33 for f′c < 3.0 ksi)`.
  5. `rbrCSplice()` (Report), AASHTO: the m step shows value `s.m` (1.33, d:2, ref 5.10.8.4.5a) when f′c < 3.0 ksi; `l_sc,calc` step drops `\\cdot \\frac{4}{3}` / `\\times \\frac{4}{3}` and substitutes m (`0.5\\times 1.33\\times …`); `lapOK` ref `AASHTO LRFD 10th Ed. 5.10.8.4.2a` → `AASHTO LRFD 10th Ed. 5.10.8.4.5a (#14 and #18 lap spliced in compression only to #11 and smaller)`.
- **Check case:** AASHTO, #8 (d_b 1.000 in.), f_y 60 ksi, f′c 2.5 ksi: before 0.5 × 60 × 1.000 = 30.00 × 4/3 = 40.00 in.; after 0.5 × 1.33 × 60 × 1.000 = **39.90 in.** (≥ 12 in.). f_y 80 ksi: (0.9 × 80 − 24) × 1.000 = 48.00; before × 4/3 = 64.00 in., after × 1.33 = **63.84 in.** f′c 3.0 ksi: 30.00 in. before and after. ACI #8, 2,500 psi: 40.00 in. before and after. Less conservative by 0.25 % where the 12 in. minimum does not govern.
- **How verified:** origin/main vs branch, headless (`tests/lib.mjs openPage`), 550 cases (ACI/AASHTO × f′c 2,500 / 2,999 / 3,000 / 4,000 / 6,000 × f_y 40 / 60 / 75 / 80 / 100 ksi × 11 bars): ACI identical everywhere; AASHTO f′c ≥ 3.0 ksi calculations identical, text differs only as listed (no numeric token changed); AASHTO f′c < 3.0 ksi `calcCompSplice` changes in 88 cases, each by exactly 1.33 / (4/3) (f_y 75 ksi is not a selector option: invalid input in both). 0 console errors. New `tests/smoke/rebar-comp-lap.mjs` ALL PASS (1400 / 390 px); check-syntax, phone-layout `--tool cbc`, project-library `--tool rebar` / `--tool cbc`, rebar-redirect pass.
- **Decisions (pending engineer review):** 1.33 is shown as the value of m (as the article lists it), not as m = 1.0 × 1.33; the bar-schedule footnote cites both articles (tension 5.10.8.4.2a, compression 5.10.8.4.5a) because it covers both splice columns.
- **Other copies:** none (the standalone "ACI Rebar Development Length.html" is a redirect since RBRT, #804).
- **Open items:** in AASHTO mode with #14/#18, these still cite 5.10.8.4.2a in general terms: the validation notice (`validate()`, "lap splices shall not be used for bars larger than No. 11 … the splice lengths shown for this bar size do not apply"), the dashboard check "Lap splice permitted (5.10.8.4.2a)", the dashboard link map `['Lap splice permitted',{card:'tsLen',ref:lapRef(f)…`, and the all-tabs summary `lapRow()`. Also the unreachable AASHTO banner inside `tabCSplice()`. Not changed (outside the decision); engineer to decide.

## 2026-11-10 — PR: claude/cbc-lap-cite-asd-ed (PR #1336: https://github.com/mlococo88/All-Structural/pull/1336) (CBLC) — Development & Splice tab: AASHTO #14/#18 lap-splice citations split by tension / compression (closes the CBCL open items); ASD tab: basis cites the Standard Specifications 17th Edition (2002)   [citation / text only; no result, saved key or format change]
- **Engineer decisions (2026-11-10):** (1) in AASHTO mode with #14/#18 bars, the remaining general citations of 5.10.8.4.2a get the CBCL (#1322) fix; where a statement covers both cases it cites 5.10.8.4.2a for tension and 5.10.8.4.5a for compression. The N/P flags do not change. (2) the ASD basis line cites AASHTO Standard Specifications for Highway Bridges, 17th Edition (2002), instead of "Edition: verify".
- **Governing provisions:** AASHTO LRFD 10th Ed. (2024) Art. 5.10.8.4.2a (no lap splices in tension for bars larger than No. 11) and Art. 5.10.8.4.5a (in compression, #14 and #18 may be lap spliced only to #11 and smaller bars). AASHTO Standard Specifications for Highway Bridges, 17th Ed. (2002), Art. 8.15, 8.7.1, 8.10.1.1 / 8.10.1.2 (articles as before; only the edition is now named).
- **Where (inside the `srcdoc` of the frames; decoded `&quot;` → `"`, `&amp;` → `&`, edited, re-encoded; CRLF kept):**
  1. `suite-frame-dev`, `validate()`, AASHTO branch of `if (lapProhibited(inp,f)) w.push(f.AASHTO` (the validation notice above the tabs). Before: `` `AASHTO 5.10.8.4.2a: lap splices shall not be used for bars larger than No. 11 (#${inp.barSize} here). Use mechanical connections or welded splices; the splice lengths shown for this bar size do not apply.` `` After: `` `AASHTO 5.10.8.4.2a (tension): bars larger than No. 11 (#${inp.barSize} here) are not lap spliced in tension. AASHTO 5.10.8.4.5a (compression): #14 and #18 bars may be lap spliced in compression only to #11 and smaller bars, so a same-size lap is not permitted. Use mechanical connections or welded splices; the splice lengths shown for this bar size do not apply.` `` (also in the Report's validation notices).
  2. Dashboard checks (anchor `if(lapProhibited(inp,f)){ checks.push({lbl:"Lap splice permitted ("`). Before: `(f.AASHTO?"5.10.8.4.2a":"25.5.1.1")` After: `(f.AASHTO?"5.10.8.4.2a tension, 5.10.8.4.5a compression":"25.5.1.1")`. Label shown: "Lap splice permitted (5.10.8.4.2a tension, 5.10.8.4.5a compression)".
  3. `rbrDashMeta()` link entry. Before: `['Lap splice permitted',{card:'tsLen',ref:lapRef(f),cond:'not permitted'}],` After: `['Lap splice permitted',{card:'tsLen',ref:A?'AASHTO 5.10.8.4.2a (tension), 5.10.8.4.5a (compression)':lapRef(f),cond:'not permitted'}],   /* CBLC: AASHTO cites both */` (link target unchanged: the Tension Splice card).
  4. `rebarResultRows()`, `lapRow`. Before: `…(the length is for reference only)`,ref:lapRef(f),st:"FAIL"});` After: `…(the length is for reference only)`,ref:all&&A?"AASHTO 5.10.8.4.2a (tension), 5.10.8.4.5a (compression)":lapRef(f),st:"FAIL"});   /* CBLC: one row covers both splices in the all-tabs summary */`. The all-tabs summary (Report results table, `rebarResultRows(inp,f,null)`) has one N/P row for both splices; the per-tab rows keep 5.10.8.4.2a (Tension Splice) and 5.10.8.4.5a (Comp. Splice, CBCL).
  5. `tabCSplice()`, AASHTO branch of the N/P banner: **unreachable** (the function returns `tabCSpliceAASHTO()` first when `f.AASHTO`); made consistent rather than left, so a future reuse cannot bring back the old citation. Before: `<b …>Lap splice NOT permitted (${lapRef(f)}).</b> Lap splices shall not be used for bars larger than No. 11. Use a mechanical connection or welded splice. The length below is shown for reference only.</div>` After: the CBCL banner of `tabCSpliceAASHTO()`, `<b …>Lap splice of #${inp.barSize} to #${inp.barSize} NOT permitted (AASHTO 5.10.8.4.5a).</b> In compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap of #${inp.barSize} bars is not permitted. Use a mechanical connection or welded splice. The length below is shown for reference only.</div>`.
  6. `suite-frame-asd`, `ASD_REFS` (shown in the Report's references through `asdRptModel()`). Before: `"AASHTO Standard Specifications for Highway Bridges — Art. 8.15 (…), 8.10.1.1 / 8.10.1.2 (effective flange width). Edition: verify (the tool’s code notes refer to the 17th Ed., 2002)."` After: `"AASHTO Standard Specifications for Highway Bridges, 17th Edition (2002) — Art. 8.15 (…), 8.10.1.1 / 8.10.1.2 (effective flange width)."` The MBE line ("Edition: verify.") is outside the decision and unchanged.
- **Unchanged:** `lapProhibited()`, every N/P flag and FAIL state, `lapRef()` (still 5.10.8.4.2a, used by the Tension Splice banner and the Report tension step, both tension-only), the ACI texts.
- **Formulas, factors, units, saved data:** none changed (§4: citation text only; §5: no key or format).
- **Check case:** AASHTO, #14, f_y 60 ksi, f′c 4 ksi, Comp. Splice tab: l_sc = 0.5 × 1.0 × 60 × 1.693 = 50.79 in. before and after; the validation notice reads "AASHTO 5.10.8.4.2a (tension): … AASHTO 5.10.8.4.5a (compression): …"; dashboard "Lap splice permitted (5.10.8.4.2a tension, 5.10.8.4.5a compression)  #14 N/P" (FAIL, as before); Report results table, row "Lap splice permitted": ref "AASHTO 5.10.8.4.2a (tension), 5.10.8.4.5a (compression)" (before "AASHTO 5.10.8.4.2a"). ASD tab, Report references: "AASHTO Standard Specifications for Highway Bridges, 17th Edition (2002) — Art. 8.15 …"; every rating value as before.
- **How verified:** origin/main vs branch, headless (`tests/lib.mjs openPage`), Development & Splice frame, 32 cases (ACI / AASHTO × #8 / #11 / #14 / #18 × f′c 2,500 / 4,000 psi × f_y 60 / 80 ksi), each of the six tabs: `computeFactors` and every calc function identical; `rbrModel()`, `rebarResultRows()` (all-tabs and per-tab) and the rendered frame text (scripts excluded) become identical to main once the new texts above are mapped back to the old ones (only AASHTO #14 / #18 cases change); ASD frame `compute()` identical, `asdRptModel()` differs only in `refs`. 0 console errors. `tests/smoke/rebar-comp-lap.mjs` extended (validation notice, dashboard label and link, all-tabs and per-tab rows, ASD basis): ALL PASS at 1400 / 390 px; check-syntax, phone-layout `--tool cbc`, project-library `--tool cbc` / `rebar` / `asd`, rebar-redirect pass.
- **Decisions (pending engineer review):** the dashboard check's link still opens the Tension Splice card (one link per check); the dead `tabCSplice()` AASHTO banner was made consistent rather than removed (no deletion of code, minimal diff).
- **Other copies:** none (the standalone rebar and ASD pages are redirects).

## 2026-11-10 — PR: claude/mbe4-cbc (PR #1341: https://github.com/mlococo88/All-Structural/pull/1341) — ASD tab: AASHTO MBE cited as the 4th Edition (2026); allowable-stress article numbers corrected   [text only; no result, saved key or format change]
- **Engineer (2026-11-10):** the tools follow the AASHTO Manual for Bridge Evaluation, 4th Edition (2026) (reference copy: `structural_references/MBE 4th Edition - 2026 - part 1.pdf`). Every MBE citation in the tool was checked against it.
- **Where (to re-apply by hand), ASD frame (escaped `srcdoc` block, `&quot;` in the file):**
  - `function autoAllow` header comment: `36,000 psi Gr 60 (MBE 6B.6.2.3).` → `36,000 psi Gr 60 (MBE Table 6B.5.2.3-1).`
  - ASD inputs note (anchor `f_s,op = 28,000 psi (Gr 40) or 36,000 psi`): `(Gr 60, MBE 6B.6.2.3)` → `(Gr 60, MBE Table 6B.5.2.3-1)`.
  - Summary error box, no grade rule (anchor `may be left from an earlier f<sub>y</sub>`): `AASHTO MBE Table 6B.6.2.3-1` → `AASHTO MBE Table 6B.5.2.3-1`.
  - Summary warning, operating f_c (anchor `/* operating f_c above 0.60 f'c`): comment and text `MBE 6B.6.2.3` → `MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1`.
  - `ASD_REFS`, row "AASHTO MBE": `Manual for Bridge Evaluation — Section 6 Part B (allowable stress rating): rating factor RF = (C − M_DL)/M_LL+I; 6B.6.2.3 and Table 6B.6.2.3-1 (allowable stresses). Edition: verify.` → `Manual for Bridge Evaluation, 4th Edition (2026) — Section 6 Part B (allowable stress rating): rating factor RF = (C − M_DL)/M_LL+I (Eq. 6B.4.1-1 with A1 = A2 = 1.0, 6B.4.2); Table 6B.5.2.3-1 (reinforcing steel) and 6B.5.2.4.1, Table 6B.5.2.4.1-1 (concrete in bending) (allowable stresses).`
  - `asdRptModel` operating f_c step (anchor `psi (AASHTO MBE 6B.6.2.3): confirm the owner`) and the ASD checks list (`ref:'AASHTO MBE Table 6B.6.2.3-1'`, `check it against Table 6B.6.2.3-1.`, `ref:'AASHTO MBE 6B.6.2.3'`): same renumbering.
- **Why:** in the 4th Ed. Art. 6B.6.2.3 is "Lane Loads"; the reinforcing-steel allowables are Table 6B.5.2.3-1 (p. 6-173) and the concrete bending allowables Art. 6B.5.2.4.1, Table 6B.5.2.4.1-1 (p. 6-174). Rating equation Eq. 6B.4.1-1 (p. 6-149), A1 = A2 = 1.0 for allowable stress Art. 6B.4.2 (p. 6-150).
- **Values checked against the 4th Ed. (no change):** f_s,inv 20,000 psi (Gr 40/50), 24,000 psi (Gr 60); f_s,op 28,000 psi (Gr 40), 36,000 psi (Gr 60): Table 6B.5.2.3-1 gives the same. f_c,inv = 0.40 f′c (Std. Spec. 8.15.2.1.1) agrees with the inventory column of Table 6B.5.2.4.1-1 at the band floors.
- **Formulas, factors, units:** none changed; code-reference change only (article/table numbers and edition). **Saved data:** none (§5).
- **Check case:** default ASD project (f′c 4,000 psi, f_y 60,000 psi, A_s 0.93 in², d 15.19 in, M_DL 250, M_LL+I 400 kip-ft): z = 13.935 in; M_steel,op = 0.93 × 36,000 × 13.935 / 12,000 = 38.88 kip-ft (governs); RF_op = (38.88 − 250)/400 = −0.528; RF_inv = (25.92 − 250)/400 = −0.560; same before and after.
- **How verified:** headless probe origin/main (df4acbc) vs branch (`tests/lib.mjs openPage`, `#asd`): `compute()` JSON identical; page text of the suite, the Beam Capacity and Development & Splice frames identical; ASD frame text and `asdRptModel()` differ only in the citation strings above; 0 console errors. `node tests/check-syntax.mjs`; `project-library --tool asd` ALL PASS; `phone-layout --tool cbc --w 390` passed.
- **Open items (for the engineer, not changed):** (1) the operating f_c warning fires above 0.60 f′c; 4th Ed. Table 6B.5.2.4.1-1 lists 1,900 psi operating for f′c 3,000–3,900 psi (0.633 f′c at 3,000 psi), so the default 1,900 psi warns at f′c = 3,000 psi although it is the tabulated MBE value; the warning text also calls 1,900 psi "a MassDOT value". Advisory text only; no rating factor depends on it. (2) Gr 50 steel has no automatic f_s,op; Table 6B.5.2.3-1 gives 32,500 psi operating, 20,000 psi inventory (the tool already uses 20,000 inventory for Gr 50).
- **Other copies:** none.

## 2026-11-10 — PR: claude/cbc-asd-mbe4-allow (PR #1352: https://github.com/mlococo88/All-Structural/pull/1352) (MBE4A) — ASD tab: operating f_c and every reinforcing-steel row automatic from AASHTO MBE 4th Ed. (2026) Tables 6B.5.2.4.1-1 and 6B.5.2.3-1   [calculation change; saved format: additive flag ovr.fc_op with migration]
- **Engineer (2026-11-10):** approved calculation change; standing rule: load rating follows the AASHTO MBE 4th Ed. (2026). It closes the open items of #1341 (MBE 4th Ed. value differences, items 4 and 5).
- **Governing provisions:** MBE 4th Ed. (2026) Art. 6B.5.2.3, Table 6B.5.2.3-1 (p. 6-173, reinforcing steel by grade / yield); Art. 6B.5.2.4.1, Table 6B.5.2.4.1-1 (p. 6-174, concrete in bending, operating column). Inventory f_c stays 0.40 f′c (Std. Spec. 17th Ed. 8.15.2.1.1, permitted by MBE 6B.5.2.4).
- **Values, before → after:**
  - f_c,op: entered (default 1,900 psi; warned above 0.60 f′c as "a MassDOT value") → automatic: f′c 2,000–2,400 → 1,200; 2,500–2,900 → 1,500; 3,000–3,900 → 1,900; 4,000–4,900 → 2,400; ≥ 5,000 → 3,000 psi. Between rows: the lower row. Below 2,000 psi: no rule, the entry stays (REVIEW notice).
  - f_s (inv / op), by f_y: 33,000: none → 18,000 / 25,000; 36,000: none → 20,000 / 27,000; 40,000: 20,000 / 28,000 (unchanged); 50,000: 20,000 / none → 20,000 / 32,500; 60,000: 24,000 / 36,000 (unchanged).
  - Notices: the "> 0.60 f′c" Summary warning, check-summary line and Report note → a REVIEW when an entered f_c,op exceeds the table value, or when f′c has no table row.
- **Check case:** rectangular b = 14 in, d = 28.5 in, A_s = 4.00 in², f′c = 3,000 psi, M_DL = 100, M_LL+I = 60 kip-ft. E_c = 3,122,019 psi, n = 9, ρ = 0.010025, k = 0.3440, kd = 9.805 in, j = 0.8853, z = 25.232 in, C = ½ b kd = 68.64 in².
  - Gr 40 (before = after): inv M_steel 168.21 → RF 1.137; op M_steel 235.49 → RF 2.258.
  - Gr 50: f_s,op 28,000 → 32,500 psi; op M_steel = 4.00 × 32,500 × 25.232 / 12,000 = 235.49 → **273.34** kip-ft (M_conc 274.21); RF_op 2.258 → **2.889**. Inventory unchanged (RF 1.137).
  - Gr 60 (before = after): inv M_conc 173.18 → RF 1.220; op M_conc 274.21 → RF 2.903.
  - f_c,op = 1,900 psi before and after at f′c 3,000 (the table value; the warning no longer shows). At f′c 4,000: 1,900 → 2,400 psi.
- **Saved data (§5):** no key renamed. `S.allow.ovr` gains `fc_op`. Migration in `mergeState`: a save without `ovr.fc_op` (made before MBE4A) keeps as entered (override) any value that had no automatic rule then (`autoAllowPre`: f_c,op always; f_s for f_y other than 40,000 / 60,000) when it differs from the new table value. Saves without flags: the existing rule (differs from automatic → override). Old autosaves and saved projects reopen with identical numbers.
- **Where (inside the `srcdoc` of `suite-frame-asd`; decoded `&quot;` → `"`, `&amp;` → `&`, edited, re-encoded; CRLF kept). Each Before occurs once:**
  Edit 1.
  - Before:
    ```js
    /* Allowable stresses tied to f'c / fy (psi), auto unless the user overrides a field.
       Inventory fc = 0.40 f'c (AASHTO Std. Spec. 8.15.2.1.1). fs: inventory 20,000 psi Gr 40/50,
       24,000 psi Gr 60 (8.15.2.2); operating 28,000 psi Gr 40, 36,000 psi Gr 60 (MBE Table 6B.5.2.3-1).
       Other grades: no rule, value stays as entered. Operating fc is never auto (MassDOT value). */
    const AUTO_ALLOW=["fc_inv","fs_inv","fs_op"];
    function autoAllow(fc,fy){
      return {fc_inv: fc>0 ? +(0.40*fc).toFixed(1) : null,
              fs_inv: (fy===40000||fy===50000)?20000:(fy===60000?24000:null),
              fs_op:  fy===40000?28000:(fy===60000?36000:null)};
    }
    ```
  - After:
    ```js
    /* Allowable stresses tied to f'c / fy (psi), auto unless the user overrides a field.
       Inventory fc = 0.40 f'c (AASHTO Std. Spec. 8.15.2.1.1, permitted by MBE 4th Ed. 6B.5.2.4).
       MBE4A (2026-11-10, engineer: AASHTO MBE 4th Ed. (2026)):
       fs (inventory, operating) from MBE Table 6B.5.2.3-1 (p. 6-173), by the table's yield column:
         fy 33,000 (structural or unknown grade, before 1954) 18,000 / 25,000; fy 36,000 (structural grade) 20,000 / 27,000;
         fy 40,000 (Gr 40 billet, intermediate or unknown grade, after 1954) 20,000 / 28,000; fy 50,000 (Gr 50 rail or hard)
         20,000 / 32,500; fy 60,000 (Gr 60) 24,000 / 36,000. Other fy: no rule, value stays as entered.
       Operating fc from MBE Table 6B.5.2.4.1-1 (p. 6-174), operating column, by the f'c row: 2,000-2,400 -> 1,200;
         2,500-2,900 -> 1,500; 3,000-3,900 -> 1,900; 4,000-4,900 -> 2,400; 5,000 or more -> 3,000. An f'c between two rows
         (e.g. 2,450 or 3,950) takes the lower row; below 2,000 psi: no rule, value stays as entered. */
    const AUTO_ALLOW=["fc_inv","fs_inv","fs_op","fc_op"];
    const ASD_FS_TBL={33000:[18000,25000],36000:[20000,27000],40000:[20000,28000],50000:[20000,32500],60000:[24000,36000]};
    function asdFcOpTbl(fc){ return fc>=5000?3000:fc>=4000?2400:fc>=3000?1900:fc>=2500?1500:fc>=2000?1200:null; }
    function autoAllow(fc,fy){
      const t=ASD_FS_TBL[fy]||null;
      return {fc_inv: fc>0 ? +(0.40*fc).toFixed(1) : null,
              fs_inv: t?t[0]:null,
              fs_op:  t?t[1]:null,
              fc_op:  asdFcOpTbl(fc)};
    }
    /* the rules before MBE4A (fs_op Gr 40 / 60 only, no f_c,op rule), used only to migrate saves made before it */
    function autoAllowPre(fc,fy){
      return {fc_inv: fc>0 ? +(0.40*fc).toFixed(1) : null,
              fs_inv: (fy===40000||fy===50000)?20000:(fy===60000?24000:null),
              fs_op:  fy===40000?28000:(fy===60000?36000:null), fc_op:null};
    }
    ```
  Edit 2.
  - Before:
    ```js
      if(!S.allow.ovr) S.allow.ovr={fc_inv:false,fs_inv:false,fs_op:false};
    ```
  - After:
    ```js
      if(!S.allow.ovr) S.allow.ovr={fc_inv:false,fs_inv:false,fs_op:false,fc_op:false};
    ```
  Edit 3.
  - Before:
    ```js
        allow:{fc_inv:1200, fs_inv:20000, fc_op:1900, fs_op:28000, ovr:{fc_inv:false,fs_inv:false,fs_op:false}},
    ```
  - After:
    ```js
        allow:{fc_inv:1200, fs_inv:20000, fc_op:1900, fs_op:28000, ovr:{fc_inv:false,fs_inv:false,fs_op:false,fc_op:false}},
    ```
  Edit 4.
  - Before:
    ```js
      const so=st.allow&&st.allow.ovr;
      if(so && typeof so==="object") S.allow.ovr={fc_inv:!!so.fc_inv,fs_inv:!!so.fs_inv,fs_op:!!so.fs_op};
      else { const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0); S.allow.ovr={};
        AUTO_ALLOW.forEach(k=>{ S.allow.ovr[k]=!!(st.allow && st.allow[k]!==undefined && a[k]!==null && +st.allow[k]!==a[k]); }); }
    ```
  - After:
    ```js
      const so=st.allow&&st.allow.ovr;
      if(so && typeof so==="object"){ S.allow.ovr={fc_inv:!!so.fc_inv,fs_inv:!!so.fs_inv,fs_op:!!so.fs_op,fc_op:!!so.fc_op};
        /* MBE4A: a save made before MBE4A has no fc_op flag. A value it kept as an input (no rule then: f_c,op always; f_s for
           fy other than 40,000 / 60,000 psi) that differs from the new table value is kept as entered (an override). */
        if(so.fc_op===undefined){ const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0), p=autoAllowPre(+S.inherit.fc||0,+S.inherit.fy||0);
          AUTO_ALLOW.forEach(k=>{ if(!S.allow.ovr[k] && p[k]===null && a[k]!==null && st.allow[k]!==undefined && +st.allow[k]!==a[k]) S.allow.ovr[k]=true; }); } }
      else { const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0); S.allow.ovr={};
        AUTO_ALLOW.forEach(k=>{ S.allow.ovr[k]=!!(st.allow && st.allow[k]!==undefined && a[k]!==null && +st.allow[k]!==a[k]); }); }
    ```
  Edit 5.
  - Before:
    ```js
        b.appendChild(cbNL("note","AASHTO 8.15.2 service-level allowables, set automatically from f'_c and f_y (auto):",[["f_c,inv:","f_c,inv = 0.40 f'_c."],
          ["f_s,inv:","f_s,inv = 20,000 psi (Gr 40/50) or 24,000 psi (Gr 60)."],["f_s,op:","f_s,op = 28,000 psi (Gr 40) or 36,000 psi (Gr 60, MBE Table 6B.5.2.3-1)."],
          ["Override:","typing a value overrides it."],["Operating f_c:","always the entered value."]]));   /* CBNL */
    ```
  - After:
    ```js
        b.appendChild(cbNL("note","Service-level allowables, set automatically from f'_c and f_y (auto); AASHTO MBE 4th Ed. (2026) 6B.5.2:",[["f_c,inv:","f_c,inv = 0.40 f'_c (Std. Spec. 8.15.2.1.1, which MBE 6B.5.2.4 permits)."],
          ["f_c,op:","from the operating column of MBE Table 6B.5.2.4.1-1 (p. 6-174) for the f'_c row: 1,200 / 1,500 / 1,900 / 2,400 / 3,000 psi for f'_c 2,000–2,400 / 2,500–2,900 / 3,000–3,900 / 4,000–4,900 / 5,000 psi or more. An f'_c between two rows takes the lower row; below 2,000 psi there is no row."],
          ["f_s,inv / f_s,op:","from MBE Table 6B.5.2.3-1 (p. 6-173) by the yield stress: f_y 33,000 psi 18,000 / 25,000; 36,000 psi 20,000 / 27,000; 40,000 psi (Gr 40) 20,000 / 28,000; 50,000 psi (Gr 50) 20,000 / 32,500; 60,000 psi (Gr 60) 24,000 / 36,000 psi. Other f_y: no table row, the value is entered."],
          ["Override:","typing a value overrides it; a value entered in a saved project stays as entered."]]));   /* CBNL; MBE4A */
    ```
  Edit 6.
  - Before:
    ```js
        fRow(b,"Concrete, f_{c,op} (input)",numIn(()=>S.allow.fc_op,v=>S.allow.fc_op=v,"50","fcOp"),"psi");
    ```
  - After:
    ```js
        fRow(b,"Concrete, f_{c,op}"+allowTag("fc_op"),numIn(()=>S.allow.fc_op,v=>{S.allow.fc_op=v;S.allow.ovr.fc_op=true;},"50","fcOp"),"psi");   /* MBE4A: auto from Table 6B.5.2.4.1-1 */
    ```
  Edit 7.
  - Before:
    ```js
        rb.addEventListener("click",()=>{ S.allow.ovr={fc_inv:false,fs_inv:false,fs_op:false}; refresh(); });
    ```
  - After:
    ```js
        rb.addEventListener("click",()=>{ S.allow.ovr={fc_inv:false,fs_inv:false,fs_op:false,fc_op:false}; refresh(); });
    ```
  Edit 8.
  - Before:
    ```js
      [["fs_inv","f<sub>s,inv</sub>"],["fs_op","f<sub>s,op</sub>"]].forEach(([k,lb])=>{
        if(!(S.allow.ovr&&S.allow.ovr[k]) && aa[k]===null){
          const wn=el("div","errBox");
          wn.innerHTML="f<sub>y</sub> = "+grp(R.fy)+" psi has no automatic rule for "+lb+": the value used ("+grp(R.A[k])+
            " psi) is the field's current entry and may be left from an earlier f<sub>y</sub>. Check it against AASHTO MBE Table 6B.5.2.3-1.";
          pg.appendChild(wn);
        }
      });
      /* operating f_c above 0.60 f'c (MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1) */
      if(R.A.fc_op>0.60*R.fc+1e-9){
        const on=el("div","warnBox");
        on.innerHTML="Operating f<sub>c</sub> = "+grp(R.A.fc_op)+" psi is greater than 0.60f&prime;<sub>c</sub> = "+fmt(0.60*R.fc,1)+
          " psi (AASHTO MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1). Confirm the owner's basis for this value (the 1,900 psi default is a MassDOT value).";
        pg.appendChild(on);
      }
    ```
  - After:
    ```js
      [["fs_inv","f<sub>s,inv</sub>"],["fs_op","f<sub>s,op</sub>"]].forEach(([k,lb])=>{
        if(!(S.allow.ovr&&S.allow.ovr[k]) && aa[k]===null){
          const wn=el("div","errBox");
          wn.innerHTML="f<sub>y</sub> = "+grp(R.fy)+" psi has no automatic rule for "+lb+": the value used ("+grp(R.A[k])+
            " psi) is the field's current entry and may be left from an earlier f<sub>y</sub>. Check it against AASHTO MBE Table 6B.5.2.3-1.";
          pg.appendChild(wn);
        }
      });
      /* MBE4A: operating f_c against MBE 4th Ed. Table 6B.5.2.4.1-1 (was: a warning above 0.60 f'c) */
      if(!(S.allow.ovr&&S.allow.ovr.fc_op) && aa.fc_op===null){
        const wn=el("div","errBox");
        wn.innerHTML="f&prime;<sub>c</sub> = "+grp(R.fc)+" psi is below the first row (2,000 psi) of AASHTO MBE Table 6B.5.2.4.1-1, so f<sub>c,op</sub> has no automatic value: the value used ("+
          grp(R.A.fc_op)+" psi) is the field's current entry and may be left from an earlier f&prime;<sub>c</sub>. Confirm the owner's basis for it.";
        pg.appendChild(wn);
      } else if(aa.fc_op!==null && R.A.fc_op>aa.fc_op+1e-9){
        const on=el("div","warnBox");
        on.innerHTML="Operating f<sub>c</sub> = "+grp(R.A.fc_op)+" psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 operating value for f&prime;<sub>c</sub> = "+
          grp(R.fc)+" psi, "+grp(aa.fc_op)+" psi. The entered value is used; confirm the owner's basis for it.";
        pg.appendChild(on);
      }
    ```
  Edit 9.
  - Before:
    ```js
          R.A.fc_op>0.60*R.fc+1e-9?['Operating $f_{c}$:','operating $f_{c}$ = '+grp(R.A.fc_op)+' psi is greater than 0.60$f^{\\prime}_{c}$ = '+fmt(0.60*R.fc,1)+' psi (AASHTO MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1): confirm the owner\'s basis.']:null])])}]});
    ```
  - After:
    ```js
          asdFcOpNote(R)])])}]});
    ```
  Edit 10.
  - Before:
    ```js
          ['Dead load moment $M_{DL}$',{t:F(R.L.m_dl),n:true},'kip-ft'],['Live load moment $M_{LL+I}$',{t:F(R.L.m_ll),n:true},'kip-ft']]}]}]});
    ```
  - After:
    ```js
          ['Dead load moment $M_{DL}$',{t:F(R.L.m_dl),n:true},'kip-ft'],['Live load moment $M_{LL+I}$',{t:F(R.L.m_ll),n:true},'kip-ft']]},
          ...cbrNL('Allowable stresses: AASHTO MBE 4th Ed. (2026) 6B.5.2, set automatically from $f^{\\prime}_{c}$ and $f_{y}$ unless entered. [[tab:tabInputEcho|On screen: Input Echo tab; the rules are on the Allowables input card]]',asdAllowBasis(R))]}]});   /* MBE4A */
    ```
  Edit 11.
  - Before:
    ```js
    function asdRptModel(){
    ```
  - After:
    ```js
    /* MBE4A (2026-11-10): the allowable-stress basis of each value, for the Report (the Allowables card states the same rules) */
    function asdAllowBasis(R){
      const a=autoAllow(R.fc,R.fy), o=(S.allow&&S.allow.ovr)||{}, src=k=>o[k]?'entered (override)':(a[k]!==null?'automatic':'entered (no table row)');
      return [['$f_{c}$ (inventory):','0.40$f^{\\prime}_{c}$ (Std. Spec. 8.15.2.1.1, permitted by MBE 6B.5.2.4); '+grp(R.A.fc_inv)+' psi, '+src('fc_inv')+'.'],
        ['$f_{c}$ (operating):','MBE Table 6B.5.2.4.1-1 (p. 6-174), operating column, row of $f^{\\prime}_{c}$ = '+grp(R.fc)+' psi'+(a.fc_op!==null?' ('+grp(a.fc_op)+' psi; between two rows the lower row is used)':' (none: below 2,000 psi)')+'; '+grp(R.A.fc_op)+' psi, '+src('fc_op')+'.'],
        ['$f_{s}$ (inventory, operating):','MBE Table 6B.5.2.3-1 (p. 6-173), row of $f_{y}$ = '+grp(R.fy)+' psi'+(a.fs_op!==null?' ('+grp(a.fs_inv)+' / '+grp(a.fs_op)+' psi)':' (none)')+'; '+grp(R.A.fs_inv)+' psi, '+src('fs_inv')+' / '+grp(R.A.fs_op)+' psi, '+src('fs_op')+'.']];
    }
    function asdFcOpNote(R){ const a=autoAllow(R.fc,R.fy);
      if(a.fc_op===null) return ['Operating $f_{c}$:','$f^{\\prime}_{c}$ = '+grp(R.fc)+' psi is below the first row of AASHTO MBE Table 6B.5.2.4.1-1: operating $f_{c}$ = '+grp(R.A.fc_op)+' psi is the entered value; confirm the owner\'s basis.'];
      return R.A.fc_op>a.fc_op+1e-9?['Operating $f_{c}$:','operating $f_{c}$ = '+grp(R.A.fc_op)+' psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 value '+grp(a.fc_op)+' psi for $f^{\\prime}_{c}$ = '+grp(R.fc)+' psi: confirm the owner\'s basis.']:null; }
    function asdRptModel(){
    ```
  Edit 12.
  - Before:
    ```js
      if(R.A.fc_op>0.60*R.fc+1e-9) out.push({name:'Operating f_c',st:'warn',short:'f_c,op > 0.60f′c',
        text:'Operating f_c = '+grp(R.A.fc_op)+' psi > 0.60f′c = '+fmt(0.60*R.fc,1)+' psi; confirm the owner’s basis for this value.',
        ref:'AASHTO MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
    ```
  - After:
    ```js
      /* MBE4A: operating f_c against Table 6B.5.2.4.1-1 (was: above 0.60f'c) */
      if(!(S.allow.ovr&&S.allow.ovr.fc_op)&&aa.fc_op===null) out.push({name:'Allowable f_c,op',st:'warn',short:'no row for f′c',
        text:'f′c = '+grp(R.fc)+' psi is below the first row of Table 6B.5.2.4.1-1: the value used ('+grp(R.A.fc_op)+' psi) is the field’s current entry; confirm the owner’s basis.',
        ref:'AASHTO MBE Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
      else if(aa.fc_op!==null&&R.A.fc_op>aa.fc_op+1e-9) out.push({name:'Operating f_c',st:'warn',short:'f_c,op > Table value',
        text:'Operating f_c = '+grp(R.A.fc_op)+' psi (entered) > MBE Table 6B.5.2.4.1-1 value '+grp(aa.fc_op)+' psi for f′c = '+grp(R.fc)+' psi; confirm the owner’s basis for this value.',
        ref:'AASHTO MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
    ```
  Edit 13.
  - Before:
    ```js
       a steel allowable with no grade rule; operating f_c above 0.60f'c), from the same tests
    ```
  - After:
    ```js
       a steel allowable with no grade rule; operating f_c with no table row or above the Table 6B.5.2.4.1-1 value, MBE4A), from the same tests
    ```
- **How verified:** probe origin/main vs branch (headless, `tests/lib.mjs openPage`), driven through the Beam Capacity frame, 120 cases (ACI / AASHTO × f′c 1.8–6.0 ksi × f_y 33, 36, 40, 50, 60, 80 ksi): Beam Capacity and Development & Splice frame text identical in every case; ASD `compute()` changes only as listed above (f_c,op outside 3,000–3,900 psi; f_y 33,000 / 36,000 / 50,000 steel). 0 console errors. New `tests/smoke/cbc-asd-mbe4.mjs` ALL PASS (1400 / 390 px); check-syntax; phone-layout `--tool cbc`; project-library `--tool cbc` pass; project-library `--tool asd` reports only the intended differences (default project f′c 4,000: f_c,op 1,900 → 2,400 and M_conc,op; the new `ovr.fc_op` flag on reopened old data, values identical).
- **Decisions (pending engineer review):** (1) an f′c between two rows takes the lower row; (2) steel rows are matched by the table's yield column; (3) an entered f_c,op is flagged only when above the table value; (4) values with no rule in old saves are kept as entered when they differ from the table (an untouched default cannot be told from an entry); (5) f_c,inv stays 0.40 f′c and n stays per Std. Spec. 8.15.3.4 (the table's inventory and n columns are not adopted; at f′c 3,500 psi 0.40 f′c = 1,400 psi vs 1,200 psi in the table).
- **Other copies:** none (the standalone ASD page is a redirect).

## 2026-11-10 — PR: claude/cbc-asd-mbe4-fcinv (PR #1363: https://github.com/mlococo88/All-Structural/pull/1363) (MBE4B) — ASD tab: inventory f_c automatic from AASHTO MBE 4th Ed. (2026) Table 6B.5.2.4.1-1; n basis stated   [calculation change; no saved key or format change]
- **Engineer decision (2026-11-10):** f_c,inv comes from MBE 4th Ed. Table 6B.5.2.4.1-1 (inventory column, p. 6-174), in the same way as f_c,op (MBE4A, #1352).
- **Governing provisions:** MBE 4th Ed. (2026) Art. 6B.5.2.4.1, Table 6B.5.2.4.1-1 (p. 6-174). Previous basis: AASHTO Std. Spec. 17th Ed. (2002) 8.15.2.1.1 (0.40 f′c).
- **Values, before → after:**
  - f_c,inv was 0.40 f′c. It is now automatic from the inventory column for the f′c row: 2,000–2,400 → 800; 2,500–2,900 → 1,000; 3,000–3,900 → 1,200; 4,000–4,900 → 1,600; ≥ 5,000 → 2,000 psi.
  - Between two rows, the lower row is used.
  - Below 2,000 psi there is no row: the entered value stays, with a REVIEW notice. On a fresh project this is 1,200 psi (the default or the last value), where it was 0.40 f′c before.
  - A typed value is an override and stays as entered. It gets a REVIEW notice when it is above the table value.
- **Modular ratio n: unchanged.**
  - n = E_s/E_c, nearest whole number, not less than 6 (Std. Spec. 8.15.3.4).
  - MBE 6B.5.2.4 permits concrete unit stresses by the Std. Spec. Art. 8.15 method. 6B.5.2.4.1 says only that n "may be varied according to" the table's n column (15 / 12 / 10 / 8 / 6).
  - This is now stated in the tab note and the Report.
- **Check case:** b = 14 in, d = 28.5 in, A_s = 4.00 in², M_DL = 100, M_LL+I = 60 kip-ft.
  - **f′c 3,000 psi:** n = 9, z = 25.232 in, C = 68.64 in². f_c,inv = 0.40 × 3,000 = 1,200 psi before; the table gives 1,200 after. Every result is unchanged:
    - Gr 40 inventory: RF 1.137 (steel, 168.21).
    - Gr 50 inventory: RF 1.137 (steel, 168.21).
    - Gr 60 inventory: RF 1.220 (concrete, 173.18).
  - **f′c 3,500 psi:**
    - E_c = 57,000√3,500 = 3,372,165 psi; n = 29,000,000 / 3,372,165 = 8.60 → 9, so k, z and C are as at 3,000.
    - f_c,inv goes from 0.40 × 3,500 = 1,400 to **1,200** psi.
    - M_conc,inv goes from 68.64 × 1,400 × 25.232 / 12,000 = 202.05 to 68.64 × 1,200 × 25.232 / 12,000 = **173.18** kip-ft.
    - Gr 40 and Gr 50: steel governs (168.21) and inventory RF stays 1.137.
    - Gr 60: M_steel = 201.85. Inventory M_all goes from 201.85 (steel) to **173.18 (concrete)**, so RF goes from (201.85 − 100)/60 = 1.697 to (173.18 − 100)/60 = **1.220**.
    - Operating results are unchanged.
- **Saved data (§5):** no key and no format change.
  - A saved f_c,inv flagged automatic (`ovr.fc_inv` false) was the 0.40 f′c rule, so it follows the table. A saved override stays.
  - Saves without flags: each value is now compared with the rule of its time (`autoAllowPre`, 0.40 f′c), where one existed. So a saved 0.40 f′c value is automatic, and any other value is kept as entered.
- **Where (inside the `srcdoc` of `suite-frame-asd`; decoded `&quot;` → `"`, `&amp;` → `&`, edited, re-encoded; CRLF kept; each Before occurs once):**
  Edit 1.
  - Before:
    ```js
       Inventory fc = 0.40 f'c (AASHTO Std. Spec. 8.15.2.1.1, permitted by MBE 4th Ed. 6B.5.2.4).
       MBE4A (2026-11-10, engineer: AASHTO MBE 4th Ed. (2026)):
    ```
  - After:
    ```js
       MBE4B (2026-11-10, engineer): inventory fc from MBE Table 6B.5.2.4.1-1 (p. 6-174), inventory column, by the f'c row
         (same rows as the operating column below): 800 / 1,000 / 1,200 / 1,600 / 2,000 psi (was 0.40 f'c, Std. Spec. 8.15.2.1.1).
       MBE4A (2026-11-10, engineer: AASHTO MBE 4th Ed. (2026)):
    ```
  Edit 2.
  - Before:
    ```js
    function asdFcOpTbl(fc){ return fc>=5000?3000:fc>=4000?2400:fc>=3000?1900:fc>=2500?1500:fc>=2000?1200:null; }
    function autoAllow(fc,fy){
      const t=ASD_FS_TBL[fy]||null;
      return {fc_inv: fc>0 ? +(0.40*fc).toFixed(1) : null,
    ```
  - After:
    ```js
    function asdFcOpTbl(fc){ return fc>=5000?3000:fc>=4000?2400:fc>=3000?1900:fc>=2500?1500:fc>=2000?1200:null; }
    function asdFcInvTbl(fc){ return fc>=5000?2000:fc>=4000?1600:fc>=3000?1200:fc>=2500?1000:fc>=2000?800:null; }   /* MBE4B */
    function autoAllow(fc,fy){
      const t=ASD_FS_TBL[fy]||null;
      return {fc_inv: asdFcInvTbl(fc),
    ```
  Edit 3.
  - Before:
    ```js
    /* the rules before MBE4A (fs_op Gr 40 / 60 only, no f_c,op rule), used only to migrate saves made before it */
    ```
  - After:
    ```js
    /* the rules before MBE4A (f_c,inv 0.40 f'c; fs_op Gr 40 / 60 only, no f_c,op rule), used only to migrate saves made before it */
    ```
  Edit 4.
  - Before:
    ```js
      else { const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0); S.allow.ovr={};
        AUTO_ALLOW.forEach(k=>{ S.allow.ovr[k]=!!(st.allow && st.allow[k]!==undefined && a[k]!==null && +st.allow[k]!==a[k]); }); }
    ```
  - After:
    ```js
      else { const a=autoAllow(+S.inherit.fc||0,+S.inherit.fy||0), p=autoAllowPre(+S.inherit.fc||0,+S.inherit.fy||0); S.allow.ovr={};
        /* MBE4B: these saves predate the flags, so a value is compared with the rule of its time (autoAllowPre) where there was one */
        AUTO_ALLOW.forEach(k=>{ const r=p[k]!==null?p[k]:a[k]; S.allow.ovr[k]=!!(st.allow && st.allow[k]!==undefined && r!==null && +st.allow[k]!==r); }); }
    ```
  Edit 5.
  - Before:
    ```js
        b.appendChild(cbNL("note","Service-level allowables, set automatically from f'_c and f_y (auto); AASHTO MBE 4th Ed. (2026) 6B.5.2:",[["f_c,inv:","f_c,inv = 0.40 f'_c (Std. Spec. 8.15.2.1.1, which MBE 6B.5.2.4 permits)."],
          ["f_c,op:","from the operating column of MBE Table 6B.5.2.4.1-1 (p. 6-174) for the f'_c row: 1,200 / 1,500 / 1,900 / 2,400 / 3,000 psi for f'_c 2,000–2,400 / 2,500–2,900 / 3,000–3,900 / 4,000–4,900 / 5,000 psi or more. An f'_c between two rows takes the lower row; below 2,000 psi there is no row."],
    ```
  - After:
    ```js
        b.appendChild(cbNL("note","Service-level allowables, set automatically from f'_c and f_y (auto); AASHTO MBE 4th Ed. (2026) 6B.5.2:",[["f_c,inv / f_c,op:","from the inventory and operating columns of MBE Table 6B.5.2.4.1-1 (p. 6-174) for the f'_c row: 800 / 1,200 psi for f'_c 2,000–2,400; 1,000 / 1,500 for 2,500–2,900; 1,200 / 1,900 for 3,000–3,900; 1,600 / 2,400 for 4,000–4,900; 2,000 / 3,000 for 5,000 psi or more. An f'_c between two rows takes the lower row; below 2,000 psi there is no row."],
          ["n:","n = E_s/E_c, nearest whole number, not less than 6 (Std. Spec. 8.15.3.4; MBE 6B.5.2.4 permits the Art. 8.15 method). The n column of Table 6B.5.2.4.1-1, which the MBE says may be used instead, is not used."],
    ```
  Edit 6.
  - Before:
    ```js
      /* MBE4A: operating f_c against MBE 4th Ed. Table 6B.5.2.4.1-1 (was: a warning above 0.60 f'c) */
      if(!(S.allow.ovr&&S.allow.ovr.fc_op) && aa.fc_op===null){
        const wn=el("div","errBox");
        wn.innerHTML="f&prime;<sub>c</sub> = "+grp(R.fc)+" psi is below the first row (2,000 psi) of AASHTO MBE Table 6B.5.2.4.1-1, so f<sub>c,op</sub> has no automatic value: the value used ("+
          grp(R.A.fc_op)+" psi) is the field's current entry and may be left from an earlier f&prime;<sub>c</sub>. Confirm the owner's basis for it.";
        pg.appendChild(wn);
      } else if(aa.fc_op!==null && R.A.fc_op>aa.fc_op+1e-9){
        const on=el("div","warnBox");
        on.innerHTML="Operating f<sub>c</sub> = "+grp(R.A.fc_op)+" psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 operating value for f&prime;<sub>c</sub> = "+
          grp(R.fc)+" psi, "+grp(aa.fc_op)+" psi. The entered value is used; confirm the owner's basis for it.";
        pg.appendChild(on);
      }
    ```
  - After:
    ```js
      /* MBE4A / MBE4B: inventory and operating f_c against MBE 4th Ed. Table 6B.5.2.4.1-1 (was: a warning above 0.60 f'c) */
      [["fc_inv","f<sub>c,inv</sub>","Inventory","inventory"],["fc_op","f<sub>c,op</sub>","Operating","operating"]].forEach(([k,lb,Lv,lv])=>{
      if(!(S.allow.ovr&&S.allow.ovr[k]) && aa[k]===null){
        const wn=el("div","errBox");
        wn.innerHTML="f&prime;<sub>c</sub> = "+grp(R.fc)+" psi is below the first row (2,000 psi) of AASHTO MBE Table 6B.5.2.4.1-1, so "+lb+" has no automatic value: the value used ("+
          grp(R.A[k])+" psi) is the field's current entry and may be left from an earlier f&prime;<sub>c</sub>. Confirm the owner's basis for it.";
        pg.appendChild(wn);
      } else if(aa[k]!==null && R.A[k]>aa[k]+1e-9){
        const on=el("div","warnBox");
        on.innerHTML=Lv+" f<sub>c</sub> = "+grp(R.A[k])+" psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 "+lv+" value for f&prime;<sub>c</sub> = "+
          grp(R.fc)+" psi, "+grp(aa[k])+" psi. The entered value is used; confirm the owner's basis for it.";
        pg.appendChild(on);
      }
      });
    ```
  Edit 7.
  - Before:
    ```js
      return [['$f_{c}$ (inventory):','0.40$f^{\\prime}_{c}$ (Std. Spec. 8.15.2.1.1, permitted by MBE 6B.5.2.4); '+grp(R.A.fc_inv)+' psi, '+src('fc_inv')+'.'],
    ```
  - After:
    ```js
      return [['$f_{c}$ (inventory):','MBE Table 6B.5.2.4.1-1 (p. 6-174), inventory column, row of $f^{\\prime}_{c}$ = '+grp(R.fc)+' psi'+(a.fc_inv!==null?' ('+grp(a.fc_inv)+' psi; between two rows the lower row is used)':' (none: below 2,000 psi)')+'; '+grp(R.A.fc_inv)+' psi, '+src('fc_inv')+'.'],
    ```
  Edit 8.
  - Before:
    ```js
        ['$f_{s}$ (inventory, operating):','MBE Table 6B.5.2.3-1 (p. 6-173), row of $f_{y}$ = '+grp(R.fy)+' psi'+(a.fs_op!==null?' ('+grp(a.fs_inv)+' / '+grp(a.fs_op)+' psi)':' (none)')+'; '+grp(R.A.fs_inv)+' psi, '+src('fs_inv')+' / '+grp(R.A.fs_op)+' psi, '+src('fs_op')+'.']];
    }
    ```
  - After:
    ```js
        ['$f_{s}$ (inventory, operating):','MBE Table 6B.5.2.3-1 (p. 6-173), row of $f_{y}$ = '+grp(R.fy)+' psi'+(a.fs_op!==null?' ('+grp(a.fs_inv)+' / '+grp(a.fs_op)+' psi)':' (none)')+'; '+grp(R.A.fs_inv)+' psi, '+src('fs_inv')+' / '+grp(R.A.fs_op)+' psi, '+src('fs_op')+'.'],
        ['Modular ratio n:','$E_{s}/E_{c}$, nearest whole number, not less than 6 (Std. Spec. 8.15.3.4; MBE 6B.5.2.4 permits the Art. 8.15 method); the n column of Table 6B.5.2.4.1-1, which the MBE says may be used instead, is not used.']];   /* MBE4B */
    }
    ```
  Edit 9.
  - Before:
    ```js
    function asdFcOpNote(R){ const a=autoAllow(R.fc,R.fy);
      if(a.fc_op===null) return ['Operating $f_{c}$:','$f^{\\prime}_{c}$ = '+grp(R.fc)+' psi is below the first row of AASHTO MBE Table 6B.5.2.4.1-1: operating $f_{c}$ = '+grp(R.A.fc_op)+' psi is the entered value; confirm the owner\'s basis.'];
      return R.A.fc_op>a.fc_op+1e-9?['Operating $f_{c}$:','operating $f_{c}$ = '+grp(R.A.fc_op)+' psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 value '+grp(a.fc_op)+' psi for $f^{\\prime}_{c}$ = '+grp(R.fc)+' psi: confirm the owner\'s basis.']:null; }
    ```
  - After:
    ```js
    function asdFcOpNote(R,k){ const a=autoAllow(R.fc,R.fy); k=k||'fc_op'; const Lv=k==='fc_inv'?'Inventory':'Operating', lv=Lv.toLowerCase();   /* MBE4B: both levels */
      if(a[k]===null) return [Lv+' $f_{c}$:','$f^{\\prime}_{c}$ = '+grp(R.fc)+' psi is below the first row of AASHTO MBE Table 6B.5.2.4.1-1: '+lv+' $f_{c}$ = '+grp(R.A[k])+' psi is the entered value; confirm the owner\'s basis.'];
      return R.A[k]>a[k]+1e-9?[Lv+' $f_{c}$:',lv+' $f_{c}$ = '+grp(R.A[k])+' psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 value '+grp(a[k])+' psi for $f^{\\prime}_{c}$ = '+grp(R.fc)+' psi: confirm the owner\'s basis.']:null; }
    ```
  Edit 10.
  - Before:
    ```js
          asdFcOpNote(R)])])}]});
    ```
  - After:
    ```js
          asdFcOpNote(R,'fc_inv'),asdFcOpNote(R)])])}]});
    ```
  Edit 11.
  - Before:
    ```js
      /* MBE4A: operating f_c against Table 6B.5.2.4.1-1 (was: above 0.60f'c) */
      if(!(S.allow.ovr&&S.allow.ovr.fc_op)&&aa.fc_op===null) out.push({name:'Allowable f_c,op',st:'warn',short:'no row for f′c',
        text:'f′c = '+grp(R.fc)+' psi is below the first row of Table 6B.5.2.4.1-1: the value used ('+grp(R.A.fc_op)+' psi) is the field’s current entry; confirm the owner’s basis.',
        ref:'AASHTO MBE Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
      else if(aa.fc_op!==null&&R.A.fc_op>aa.fc_op+1e-9) out.push({name:'Operating f_c',st:'warn',short:'f_c,op > Table value',
        text:'Operating f_c = '+grp(R.A.fc_op)+' psi (entered) > MBE Table 6B.5.2.4.1-1 value '+grp(aa.fc_op)+' psi for f′c = '+grp(R.fc)+' psi; confirm the owner’s basis for this value.',
        ref:'AASHTO MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
    ```
  - After:
    ```js
      /* MBE4A / MBE4B: inventory and operating f_c against Table 6B.5.2.4.1-1 (was: operating above 0.60f'c) */
      [['fc_inv','f_c,inv','Inventory'],['fc_op','f_c,op','Operating']].forEach(([k,lb,Lv])=>{
      if(!(S.allow.ovr&&S.allow.ovr[k])&&aa[k]===null) out.push({name:'Allowable '+lb,st:'warn',short:'no row for f′c',
        text:'f′c = '+grp(R.fc)+' psi is below the first row of Table 6B.5.2.4.1-1: the value used ('+grp(R.A[k])+' psi) is the field’s current entry; confirm the owner’s basis.',
        ref:'AASHTO MBE Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
      else if(aa[k]!==null&&R.A[k]>aa[k]+1e-9) out.push({name:Lv+' f_c',st:'warn',short:lb+' > Table value',
        text:Lv+' f_c = '+grp(R.A[k])+' psi (entered) > MBE Table 6B.5.2.4.1-1 value '+grp(aa[k])+' psi for f′c = '+grp(R.fc)+' psi; confirm the owner’s basis for this value.',
        ref:'AASHTO MBE 6B.5.2.4.1, Table 6B.5.2.4.1-1',tab:'tabSummary',card:null});
      });
    ```
  Edit 12.
  - Before:
    ```js
       a steel allowable with no grade rule; operating f_c with no table row or above the Table 6B.5.2.4.1-1 value, MBE4A), from the same tests
    ```
  - After:
    ```js
       a steel allowable with no grade rule; inventory / operating f_c with no table row or above the Table 6B.5.2.4.1-1 value, MBE4A/B), from the same tests
    ```
- **How verified:**
  - Probe origin/main vs branch, headless (`tests/lib.mjs openPage`), driven through the Beam Capacity frame: 88 cases, ACI / AASHTO × f′c 1.8, 2.0, 2.45, 2.5, 3.0, 3.5, 3.95, 4.0, 4.5, 5.0, 6.0 ksi × f_y 33, 40, 50, 60 ksi.
  - Development & Splice frame: text identical in every case.
  - Beam Capacity frame: same content in every case. The only text differences are the check-summary panel's order and open/closed state, which also differ between two runs of the same branch.
  - ASD changes only in f_c,inv and M_conc,inv where the table differs from 0.40 f′c:

    | f′c (ksi) | f_c,inv before → after (psi) |
    |---|---|
    | 1.8 (no row) | 720 → 1,200 (entry kept) |
    | 2.45 | 980 → 800 |
    | 3.5 | 1,400 → 1,200 |
    | 3.95 | 1,580 → 1,200 |
    | 4.5 | 1,800 → 1,600 |
    | 6.0 | 2,400 → 2,000 |

  - Inventory M_all and RF change only where concrete governs. In the probe that is Gr 60 at 1.8 ksi (RF −0.570 → −0.561, concrete → steel) and at 2.45 ksi (−0.561 → −0.568, steel → concrete).
  - f′c 2.0, 2.5, 3.0, 4.0 and 5.0 ksi are identical (0.40 f′c equals the row value).
  - 0 console errors.
  - Tests: `tests/smoke/cbc-asd-mbe4.mjs` extended (rows, the 3,500 psi hand check, no row, override, 4 migration cases, notes): ALL PASS at 1400 / 390 px. check-syntax, phone-layout `--tool cbc`, project-library `--tool asd` and `--tool cbc`: pass.
- **Decisions (pending engineer review):**
  1. n stays per Std. Spec. 8.15.3.4, because 6B.5.2.4 permits the Art. 8.15 method and the table's n is optional ("may be varied"). If the table n were adopted, n at f′c 3,000 would go from 9 to 10. That would give k = 0.3586 and z = 25.093 in, and the Gr 40 inventory RF would go from 1.137 to 1.121.
  2. Below 2,000 psi the entered value stays (as the decision says). On a new project this is 1,200 psi, against 0.40 f′c before (720 at 1,800). The REVIEW notice flags it.
- **Other copies:** none.

## 2026-11-10 — PR: claude/cbc-asd-lowfc (PR #1365: https://github.com/mlococo88/All-Structural/pull/1365) (MBE4C) — ASD tab: f′c below 2,000 psi (no row in MBE Table 6B.5.2.4.1-1): automatic f_c,inv = 0.40 f′c and f_c,op = 0.60 f′c   [calculation change, f′c < 2,000 psi only; no saved key or format change]
- **Engineer (2026-11-10, follow-up on #1363, decision 2):** below f′c = 2,000 psi a new project took a leftover entry (1,200 / 1,900 psi). That was less conservative than intended.
- **Governing provisions:** AASHTO Std. Spec. 17th Ed. (2002) 8.15.2.1.1 (0.40 f′c); AASHTO MBE 4th Ed. (2026) Table 6B.5.2.4.1-1 (p. 6-174), whose lowest row is 2,000–2,400 psi: 800 / 1,200 psi.
- **Values, before → after (f′c < 2,000 psi only):**
  - f_c,inv: the field's entry (default 1,200) → **0.40 f′c**.
  - f_c,op: the field's entry (default 1,900) → **0.60 f′c**.
  - Both are now automatic. The REVIEW notice stays and now states the rule used. A typed override stays as entered and is named in the notice.
- **Why 0.60 f′c for operating:** the two candidate rules give the same value. The lowest row scaled by f′c/2,000 is 1,200 × f′c/2,000 = 0.60 f′c, and likewise 800 × f′c/2,000 = 0.40 f′c for inventory. Below 2,000 psi, 0.60 f′c is under 1,200 psi, so a cap at the lowest row is never reached. It is also at or below the pre-#1352 default of 1,900 psi.
- **Check case:** b = 14 in, d = 28.5 in, A_s = 4.00 in², M_DL = 100, M_LL+I = 60 kip-ft, f′c = 1,800 psi.
  - E_c = 57,000√1,800 = 2,418,305 psi; n = 29,000,000 / 2,418,305 = 11.99 → 12.
  - ρn = 0.12030; k = 0.3847; kd = 10.965 in; z = 24.845 in; C = ½ × 14 × 10.965 = 76.76 in².
  - **Before:** f_c,inv 1,200, f_c,op 1,900 psi.
    - Gr 40: inv M_all 165.63 (steel), RF 1.094; op 231.89 (steel), RF 2.198.
    - Gr 60: inv 190.70 (concrete), RF 1.512; op 298.14 (steel), RF 3.302.
  - **After:** f_c,inv = 0.40 × 1,800 = 720 psi; f_c,op = 0.60 × 1,800 = 1,080 psi.
    - M_conc,inv = 76.76 × 720 × 24.845 / 12,000 = 114.42 kip-ft, RF (114.42 − 100)/60 = **0.240**.
    - M_conc,op = 76.76 × 1,080 × 24.845 / 12,000 = 171.63 kip-ft, RF **1.194**.
    - Concrete governs for Gr 40, 50 and 60.
- **Saved data (§5):** no key and no format change; handled as in #1352.
  - A typed value (override) stays.
  - Values flagged automatic follow the rule.
  - Saves made before #1352 keep an f_c,op that differs from the rule as entered.
- **Where (inside the `srcdoc` of `suite-frame-asd`; decoded, edited, re-encoded; CRLF kept; each Before occurs once):**
  Edit 1.
  - Before:
    ```js
    function autoAllow(fc,fy){
      const t=ASD_FS_TBL[fy]||null;
      return {fc_inv: asdFcInvTbl(fc),
              fs_inv: t?t[0]:null,
              fs_op:  t?t[1]:null,
              fc_op:  asdFcOpTbl(fc)};
    }
    ```
  - After:
    ```js
    /* MBE4C (2026-11-10, engineer): below the first row of Table 6B.5.2.4.1-1 (f'c < 2,000 psi) the automatic values are
       f_c,inv = 0.40 f'c (Std. Spec. 8.15.2.1.1) and f_c,op = 0.60 f'c (the lowest row, 800 / 1,200 psi at 2,000 psi, scaled by
       f'c/2,000, which is the same 0.40 / 0.60 f'c); a REVIEW notice stays. Before: no rule, the field's entry (default 1,200 / 1,900). */
    function asdBelowTbl(fc){ return fc>0 && fc<2000; }
    function autoAllow(fc,fy){
      const t=ASD_FS_TBL[fy]||null, lo=asdBelowTbl(fc);
      return {fc_inv: lo ? +(0.40*fc).toFixed(1) : asdFcInvTbl(fc),
              fs_inv: t?t[0]:null,
              fs_op:  t?t[1]:null,
              fc_op:  lo ? +(0.60*fc).toFixed(1) : asdFcOpTbl(fc)};
    }
    ```
  Edit 2.
  - Before:
    ```js
          ["n:","n = E_s/E_c
    ```
  - After:
    ```js
          ["f'_c below 2,000 psi:","no table row: f_c,inv = 0.40 f'_c (Std. Spec. 8.15.2.1.1) and f_c,op = 0.60 f'_c (the lowest row scaled by f'_c/2,000), automatic, with a REVIEW notice."],
          ["n:","n = E_s/E_c
    ```
  Edit 3.
  - Before:
    ```js
      [["fc_inv","f<sub>c,inv</sub>","Inventory","inventory"],["fc_op","f<sub>c,op</sub>","Operating","operating"]].forEach(([k,lb,Lv,lv])=>{
      if(!(S.allow.ovr&&S.allow.ovr[k]) && aa[k]===null){
        const wn=el("div","errBox");
        wn.innerHTML="f&prime;<sub>c</sub> = "+grp(R.fc)+" psi is below the first row (2,000 psi) of AASHTO MBE Table 6B.5.2.4.1-1, so "+lb+" has no automatic value: the value used ("+
          grp(R.A[k])+" psi) is the field's current entry and may be left from an earlier f&prime;<sub>c</sub>. Confirm the owner's basis for it.";
        pg.appendChild(wn);
      } else if(aa[k]!==null && R.A[k]>aa[k]+1e-9){
        const on=el("div","warnBox");
        on.innerHTML=Lv+" f<sub>c</sub> = "+grp(R.A[k])+" psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 "+lv+" value for f&prime;<sub>c</sub> = "+
          grp(R.fc)+" psi, "+grp(aa[k])+" psi. The entered value is used; confirm the owner's basis for it.";
        pg.appendChild(on);
      }
      });
    ```
  - After:
    ```js
      [["fc_inv","f<sub>c,inv</sub>","Inventory","inventory","0.40"],["fc_op","f<sub>c,op</sub>","Operating","operating","0.60"]].forEach(([k,lb,Lv,lv,cf])=>{
      const ov=!!(S.allow.ovr&&S.allow.ovr[k]);
      if(asdBelowTbl(R.fc)){   /* MBE4C: below the table, 0.40 / 0.60 f'c */
        const wn=el("div","errBox");
        wn.innerHTML="f&prime;<sub>c</sub> = "+grp(R.fc)+" psi is below the first row (2,000 psi) of AASHTO MBE Table 6B.5.2.4.1-1: "+lb+" = "+cf+"f&prime;<sub>c</sub> = "+grp(aa[k])+
          " psi is used automatically"+(k==="fc_inv"?" (Std. Spec. 8.15.2.1.1)":" (the lowest row, 1,200 psi at 2,000 psi, scaled by f&prime;<sub>c</sub>/2,000)")+
          (ov?"; the entered value "+grp(R.A[k])+" psi is used instead":"")+". Confirm the owner's basis for it.";
        pg.appendChild(wn);
      } else if(aa[k]!==null && R.A[k]>aa[k]+1e-9){
        const on=el("div","warnBox");
        on.innerHTML=Lv+" f<sub>c</sub> = "+grp(R.A[k])+" psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 "+lv+" value for f&prime;<sub>c</sub> = "+
          grp(R.fc)+" psi, "+grp(aa[k])+" psi. The entered value is used; confirm the owner's basis for it.";
        pg.appendChild(on);
      }
      });
    ```
  Edit 4.
  - Before:
    ```js
    +(a.fc_inv!==null?' ('+grp(a.fc_inv)+' psi; between two rows the lower row is used)':' (none: below 2,000 psi)')+
    ```
  - After:
    ```js
    +(asdBelowTbl(R.fc)?' (none: below 2,000 psi; 0.40$f^{\\prime}_{c}$ = '+grp(a.fc_inv)+' psi, Std. Spec. 8.15.2.1.1)':' ('+grp(a.fc_inv)+' psi; between two rows the lower row is used)')+
    ```
  Edit 5.
  - Before:
    ```js
    +(a.fc_op!==null?' ('+grp(a.fc_op)+' psi; between two rows the lower row is used)':' (none: below 2,000 psi)')+
    ```
  - After:
    ```js
    +(asdBelowTbl(R.fc)?' (none: below 2,000 psi; 0.60$f^{\\prime}_{c}$ = '+grp(a.fc_op)+' psi, the lowest row scaled by $f^{\\prime}_{c}$/2,000)':' ('+grp(a.fc_op)+' psi; between two rows the lower row is used)')+
    ```
  Edit 6.
  - Before:
    ```js
      if(a[k]===null) return [Lv+' $f_{c}$:','$f^{\\prime}_{c}$ = '+grp(R.fc)+' psi is below the first row of AASHTO MBE Table 6B.5.2.4.1-1: '+lv+' $f_{c}$ = '+grp(R.A[k])+' psi is the entered value; confirm the owner\'s basis.'];
    ```
  - After:
    ```js
      if(asdBelowTbl(R.fc)) return [Lv+' $f_{c}$:','$f^{\\prime}_{c}$ = '+grp(R.fc)+' psi is below the first row of AASHTO MBE Table 6B.5.2.4.1-1: '+lv+' $f_{c}$ = '+(k==='fc_inv'?'0.40':'0.60')+'$f^{\\prime}_{c}$ = '+grp(a[k])+' psi is used automatically'+((S.allow.ovr||{})[k]?' (the entered '+grp(R.A[k])+' psi is used instead)':'')+'; confirm the owner\'s basis.'];   /* MBE4C */
    ```
  Edit 7.
  - Before:
    ```js
      if(!(S.allow.ovr&&S.allow.ovr[k])&&aa[k]===null) out.push({name:'Allowable '+lb,st:'warn',short:'no row for f′c',
        text:'f′c = '+grp(R.fc)+' psi is below the first row of Table 6B.5.2.4.1-1: the value used ('+grp(R.A[k])+' psi) is the field’s current entry; confirm the owner’s basis.',
    ```
  - After:
    ```js
      if(asdBelowTbl(R.fc)) out.push({name:'Allowable '+lb,st:'warn',short:'no row for f′c',   /* MBE4C */
        text:'f′c = '+grp(R.fc)+' psi is below the first row of Table 6B.5.2.4.1-1: '+lb+' = '+(k==='fc_inv'?'0.40':'0.60')+'f′c = '+grp(aa[k])+' psi (automatic)'+((S.allow.ovr&&S.allow.ovr[k])?'; the entered '+grp(R.A[k])+' psi is used':'')+'; confirm the owner’s basis.',
    ```
- **How verified:**
  - Probe origin/main vs branch, headless, driven through the Beam Capacity frame: 88 cases, ACI / AASHTO × f′c 1.0, 1.5, 1.8, 1.99, 2.0, 2.45, 3.0, 3.5, 4.0, 5.0, 6.0 ksi × f_y 33, 40, 50, 60 ksi.
  - Only f′c < 2,000 psi changes. f_c,inv / f_c,op go from 1,200 / 1,900 psi to:
    - 1.0 ksi: 400 / 600
    - 1.5 ksi: 600 / 900
    - 1.8 ksi: 720 / 1,080
    - 1.99 ksi: 796 / 1,194
  - With those, M_conc and, where concrete then governs, M_all and RF.
  - f′c ≥ 2,000 psi: identical. Beam Capacity and Development & Splice frames: identical (Beam Capacity apart from the check-summary panel's order and open state).
  - 0 console errors.
  - Tests: `tests/smoke/cbc-asd-mbe4.mjs` extended (1,800 psi hand check at Gr 40 / 60, rows 1,000 / 1,500 / 1,990 psi, overrides): ALL PASS at 1400 / 390 px. check-syntax, phone-layout `--tool cbc`, project-library `--tool asd` / `--tool cbc`: pass.
- **Other copies:** none.

## 2026-11-10 — PR: claude/hoc-cbc (PR #1386: https://github.com/mlococo88/All-Structural/pull/1386) — each tab's "Shared project info" section becomes "Hand-offs" with Receive / Send groups (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** Beam Capacity and ASD Beam Calcs frames (srcdoc), Project input tab: `<div class=&quot;sec&quot; id=&quot;prjShareSec&quot;>` heading `Shared project info` → `Hand-offs`: a note (nothing changes until you confirm; Share sends only this tab's title block), "Receive from other tools": Shared project info (`#btnUseProjInfo`), "Send to other tools": Shared project info (`#btnShareProjInfo`); the old note "Copy the title block from or to the other tools (all three tabs of this suite are filled)." is replaced by the group labels. Development & Splice frame, `panel("A",…)` Project section: `<div class=&quot;btnrow&quot; id=&quot;prjShareRow&quot;>` + `#prjShareHint` → `<div id=&quot;prjShareRow&quot;>` with the title "Hand-offs", the note in `#prjShareHint` and the same two groups. Same buttons, ids and handlers (each frame's click wiring and the shell's `bxUseProjectInfo` / `bxShareProjectInfo` are unchanged); inline styles only, no CSS change. Line endings kept (CRLF).
- **Decision (pending engineer review): one card per tab, not one in the shell.** The shell has no Project area (its bar holds the four tab buttons and All tools), and HDR (2026-11-05) moved these buttons from the shell bar into each tab's Project input tab on purpose. "Share project info" sends the title block of the tab you are in; a single shell button would have to say which tab it shares. So each tab keeps its own card; "Use shared project info" still fills all three tabs at once.
- **Provisions:** none. **Check case:** main vs branch probe (seeded `projectMeta`; Use shared project info and Share project info clicked in each of the three tabs, the tab made active first): every dialog text, the title-block values of all three tabs and all localStorage keys byte-identical after every step (times normalised): `projectMeta(.updatedAt)`, `rcbeam_v2_auto`, `rcsuite.rebar_autosave_v1` and the ASD autosave.
- **Saved data (§5):** none. **Other copies:** the Development & Splice frame is the ACI rebar app embedded here, but the stand-alone `ACI Rebar Development Length.html` has no shared-project-info row, so there is no copy to keep in step.

## 2026-11-11 — PR: fix/cb-decimal-entry (PR #1428: https://github.com/mlococo88/All-Structural/pull/1428) — number fields keep a decimal point, a minus sign and every digit while typing (DECE; engineer report 2026-11-11: "I can't enter a decimal point (i.e. 9.6), it just results in 96")   [input behaviour only; no formula, computed value, storage key or saved-data format change]
- **Problem:** in the Beam Capacity and ASD Beam Calcs frames every keystroke in a number field runs `refresh()`, which rebuilds the whole input panel (`buildInput`) and then refocuses the rebuilt field by its `data-fkey` (`restoreUI`). The rebuilt field is filled from the committed number (`i.value=get()`), so the text being typed was replaced by that number after each key: "9." → 9 → "9", then "6" → "96"; "-" → 0 → "0", then "1.5" → "01.5" = 1.5 (sign lost); ".5" → "05" = 5; in a clamped or rounded field the clamp was applied mid-typing (Legs "12": "1" → 2 → "22"). Both keyboard "." keys (main and number pad) were affected, on file:// and http, in every number field of the two frames (25 fields at default, 2 more in a T-section, the manual layer depth `ld<i>`, and the 6 ASD fields). Present since the tool was first uploaded (2026-10-03, `c58cb6d`; the same `numIn` + `restoreUI` code); not a recent regression (decimal-entry run on 58204ba, 30cfeb0, a7eaea9, e4c8c05, 96f58e3: all fail). The Development & Splice frame (ACI rebar app) does not rebuild its fields and was not affected (tested: passes).
- **Where:** both frames (srcdoc), `captureUI` / `restoreUI` / `numIn` (anchor `function numIn(get,set,step,key){`, two copies: Beam Capacity uses `tag(`, ASD uses `tagf(`), and in Beam Capacity `buildInput` the layer-depth input (anchor `const di=tag(el(&quot;input&quot;),&quot;ld&quot;+i);`).
- **Fix:** the field being typed in is kept and put back in place of its rebuilt copy. It takes the copy's attributes and get/set, so it uses the new closures. The committed value is the same `parseFloat` of the same text as before. When the field is left, it shows the committed value if that differs from the text left in it (`cbNumBlur`).
  - Before (captureUI end, both frames):
    ```js
        se:(a&amp;&amp;a.selectionEnd!=null)?a.selectionEnd:null};
    }
    ```
  - After: `se:…, live:cbLiveIn(a)};` followed by the new functions `cbLiveIn(a)` (the focused number field whose own `input` event, `window.event`, triggered this refresh), `cbKeepLive(a,e)` (copy e's attributes except value, readOnly, disabled and `__nb` onto a; `e.replaceWith(a)`), `cbNumBlur(i)` (on blur, after a tick: if the field is still in the page and not focused, and its text is empty or bad input or parses differently from `__nb.get()`, set it to the committed value), as in the PR diff.
  - Before (restoreUI): `const e=document.querySelector('[data-fkey=&quot;'+st.key+'&quot;]');`  After: `const e=cbKeepLive(st.live,document.querySelector('[data-fkey=&quot;'+st.key+'&quot;]'));   /* DECE */`
  - Before (numIn): `i.addEventListener(&quot;input&quot;,()=>{ const v=parseFloat(i.value); set(isNaN(v)?0:v); refresh(); });`
  - After: `i.__nb={get,set};` then `i.addEventListener(&quot;input&quot;,()=>{ const v=parseFloat(i.value); i.__nb.set(isNaN(v)?0:v); refresh(); });` and `i.addEventListener(&quot;blur&quot;,()=>cbNumBlur(i));`
  - Before (ld): `di.addEventListener(&quot;input&quot;,()=>{ if(di.readOnly) return; const v=parseFloat(di.value); if(!isNaN(v)){L.dMan=v;refresh();} });`
  - After: `di.__nb={get:()=>L.dMan!=null?L.dMan:G[i].d,set:v=>{L.dMan=v;}};` and the same listener with `di.__nb.set(v)` in place of `L.dMan=v`.
- **Decision (Decided by the engineer, 2026-11-13 (US Eastern date): confirmed, typed text kept while the field has focus, stored on leaving the field):** a field whose set rounds, clamps or is overridden by a preset now shows the typed text while it has the focus. It shows the committed value when it is left. Examples: Bars "9.6" shows 10 on leaving; Clear spacing "0.75" shows 1 (1 in minimum); Required cover is set by the exposure preset. The results use the committed value at every keystroke, as before. Before, the committed value replaced the text after every key, which broke multi-digit entry ("12" legs became 22).
- **Decision (Decided by the engineer, 2026-11-13 (US Eastern date): confirmed, an incomplete entry is stored as 0):** what is committed for a partial entry is unchanged: "-", "" or "1e" still commit 0 in `numIn` fields while typing, and are ignored in the layer depth. The field then shows the committed value when it is left ("-" → "0").
- **Provisions:** none. **Check case:** M_u typed key by key "9.6" (main and number-pad "."), "-12.25", ".5": field text as typed, `S.combos[0].Mu` and `computeAll().combos[0].Mu` = 9.6 / −12.25 / 0.5 (before: 96 / 12.25 / 5). Legs "12" → 12 (before 22). f′c "4.5" over http → 4.5 ksi (before 45).
- **How verified:** probe origin/main vs branch (computeAll() of the Beam Capacity frame, the ASD frame's compute() and inherited values, and the `rcbeam_v2_auto` text without `ui`). Three cases: default; project A (M_u 250, V_u 35, b_w 14, h 30, f′c 5, s 8 typed key by key; combo 2 M_u −120.75 / V_u 42.5, f_y 60, c_c 1.75 set directly); project B (T-section AASHTO, b_f 48.5, h_f 7.25, T_u 12.4, d_man 27.375, layer clear 1.5 set; M_u 180, f′c 6, T_u 12 typed). All three byte-identical. Values typed without "." or "-" give the same results on both sides; values with "." or "-" are the bug. New `tests/smoke/decimal-entry.mjs` (default: cbc, cbc2, cbasd, cbdev): every visible number field of the three frames takes "9.6", "0.75", "-1.5" and "9.6" with the number-pad "." (sent as key ".", code NumpadDecimal, keyCode 110), plus the behaviour checks above. All pass on the branch; on main 25 + 6 fields fail. check-syntax, phone-layout `--tool cbc,aci`, project-library `--tool cbc` / `asd` / `rebar`, cbc-asd-mbe4, rebar-comp-lap, dxf-print-sheets, home-projects: pass. 0 console errors.
- **Saved data (§5):** none. **Other copies:** the stand-alone `Concrete Beam ASD.html` is a redirect page. The Development & Splice frame has no `numIn`.

## 2026-11-12 — PR: claude/cbc-module-reports (PR #1431: https://github.com/mlococo88/All-Structural/pull/1431) (CBMR) — one Report tab per suite tab; the suite's combined Report tab retired   [display only; no formula, value, code reference, storage key or saved-data format change]

The file uses CRLF line endings; keep them. Every code site is tagged `CBMR`.

**Editing method:** each srcdoc was edited by exact-string replacements on its encoded text. Each anchor was decoded (`&quot;`, `&amp;`), then each old and new string was re-encoded with `&` → `&amp;` and `"` → `&quot;`. Each anchor was found once in its frame's region. CRLF was kept. Do not use a decode → re-encode round trip of a whole srcdoc: six `&#39;` / `&gt;` entities would not survive it.

### Engineer request (2026-11-12)
One report per module. Remove the top-bar Report tab. Each module gets its own Report tab in its own tab bar, as the old standalone rebar tool had.

### CBMR-1. Shell (outer page)
- **Removed:**
  - the `#suite-report` CSS block (anchor was `/* CBRP: the combined Report tab (shared viewer) */`; it is now a one-line comment);
  - `<button class="suite-tab" id="suite-tab-report" …>Report</button>`;
  - `<div class="suite-frame-wrap" data-app="report"><div id="suite-report"></div></div>`;
  - the CBRX inline `beforeprint` script that called `CBRP.prep()`;
  - the whole CBRP script (anchor was `/* CBRP (2026-11-01): the suite's combined Report tab`). Its functions moved into the frames (CBMR-2 to CBMR-4).
- **Kept:** KaTeX 0.16.11 (css + js), `shared/steps.js`, `shared/report.js` and `shared/dxf.js`. The head comment now says they serve the print hand-off. The `#asd` / `#dev` / `#capacity` hash code, `show()` and the CBST `capStatus` are unchanged. `window.CBST_capStatus` is now unused and harmless.
- **Added** (anchor `/* CBMR (2026-11-12, engineer request: one report per tab)`, where the CBRP script was): the print hand-off `window.CBMRP`.
  - `frameDoc()` returns the active frame's `suiteReportDoc()`.
  - `printDoc(doc, inBefore)` calls `SharedReport.print(doc)`, then CBPI `uniqSvgIds` on `#rp-print`. From `beforeprint` it first stubs `window.print` for one second, so the 50 ms `window.print()` of `SharedReport.print` does not start a second print.
  - `CBMRP.print(doc)` is called by the frames.
  - A `beforeprint` listener prints the shown tab's report. It does nothing while `rp-printing` or `sdx-printing` is set.
  - A Ctrl+P `keydown` listener prints the shown tab's report.
- **Why the suite page prints:** a page printed from inside an iframe is cut to the frame.

### CBMR-2. Beam Capacity frame (`#suite-frame-capacity`)
- **Head:** after `<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>` add `<script src="shared/steps.js"></script>` and `<script src="shared/report.js"></script>`. These are classic scripts with relative paths. The srcdoc base URL is the suite's, so they resolve next to the suite file; checked under `file://` and http.
- **CSS:** after `@media print{#cbcDashCol,#cbcDashBox{display:none!important}}` add the `#pageBody.cbmr` rules: viewer font, bar buttons, figure height and `.cbmrErr`. A container query (max-width 819 px) puts the contents list above the report.
- **`buildTabs()`:**
  - Before:
    ```js
      tabs.forEach(([id,label])=>{
        const b=el("button",null,label);
        if(id===S.ui.tab) b.classList.add("active");
        b.addEventListener("click",()=>{ S.ui.tab=id; autosave(); refresh(); });
        bar.appendChild(b);
      });
      const pg=el("div"); pg.id="pageBody"; pages.appendChild(pg);
      buildOutput(pg);
    ```
  - After:
    - `CBMR.on` is switched off when `S.ui.tab` changed to another existing tab (a link or the status chip), and `CBMR.tab=S.ui.tab`.
    - The active class goes on a tab button only when `!CBMR.on`.
    - A tab button click sets `CBMR.on=false` first.
    - A "Report" button (`#cbmrTab`) is added last. Its click sets `CBMR.on=true; CBMR.tab=S.ui.tab; refresh();` and scrolls the output panel to the top.
    - `buildOutput(pg)` runs as before: the tab shown before is built first, for `CC` and for the `.eqRef` references that `cbcRefs` reads.
    - Then `if(CBMR.on){ cancel VIS3D.raf; mrMount(pg); }`.
- **`cbcGoto()`:** `CBMR.on=false;` before `S.ui.tab=tab;`. The status chip handler gets `CBMR.on=false;` as well.
- **`cbcRxPrint()`:** Before: `try{ … P.CBRP.printAny() … }catch(e){} window.print();` plus the frame `keydown` that called `P.CBRP.printAny`. After: `function cbcRxPrint(){ mrPrint(); }`; Ctrl+P is the CBMR `keydown` handler.
- **Text:**
  - `cbcRxAbout`: "How this chapter is laid out:" → "How this report is laid out:".
  - `#btnPrint` title: "…the suite's calculation report (the Report tab), from any tab" → "…this tab's calculation report (its Report tab), from any of its tabs".
- **Before `function refresh(){`:** the CBMR block (anchor `CBMR (2026-11-12, engineer request: one report per tab of the suite)`), then `CBMR_CFG` and `cbmOvSection`. The block ports these shell functions to one module:

  | Shell (CBRP) | Frame (CBMR) |
  |---|---|
  | `rxLite`, `rxLiteIt`, `tx`, `cell` | `mrLite`, `mrLiteIt`, `mrTx`, `mrCell`, without the chapter prefix |
  | `topics` | `mrTopics` |
  | `item` | `mrItem` |
  | `rxRest` | `mrRest`: one tab; no copies while the tab has an input error |
  | `rxWalk` | `mrWalk`: verbatim |
  | `rxControls`, `rxWire` | `mrControls`, `mrWire`: they re-mount the viewer |
  | `cbroOrder` | `mrOrder` |
  | `cbroSum` | `mrSum`, with `CBMR_CFG.sum` |
  | `cbroKeys` | `mrKeys` |
  | `cbirMsg`, `cbirSection` | `mrErrMsg`, `mrErrSection` |
  | `cbrfMove` | `mrMove` |
  | `model` | `mrModel` |
  | `go` | `mrGo` |
  | `render` | `mrMount` |
  | `printAny` | `mrPrint`, via `CBMRP.print` in the suite, else `SharedReport.print` |
  | `uniqSvgIds` | `mrUniqSvgIds`: a frame opened alone |
  | `cbovSection` | `cbmOvSection` |

  `suiteReportDoc()` is also added (the shown report's document, or a fresh build). The viewer's Print report click is captured and sent to `mrPrint`.
- **Keys without the chapter prefix:**
  - step scopes and `[[key]]` are unchanged;
  - `[[tab:<tabId>|…]]`;
  - `cbro:<tab>`, `cbro:sum`, `cbov`, `cbir`, `cbrf:ap:<tab>`, `omit-<scope>`.
- **Model:**
  - `M.title` is "Beam Capacity — Calculation Report".
  - The title block and running header come from this tab's `S.proj`: Project, Project No., Subject, Calculated by, Date, Sheet, Checked by, Checked date.
  - The footer is "<project> (Concrete Beam Design Suite — Beam Capacity)".
  - References: a table with the columns Reference and Provisions used, plus "About this report" (`cbcRxAbout`).
  - No chapter parts. "Appendices" is kept for the appendix.

### CBMR-3. ASD Beam Calcs frame (`#suite-frame-asd`)
- The same as CBMR-2:
  - head: the shared scripts only. KaTeX 0.16.11 was already loaded with the same URLs, so no new library.
  - CSS after `@media print{#asdDashCol,#asdDashBox{display:none!important}}`;
  - `buildTabs`, `asdGoto`, the status chip, `asdRxPrint` → `mrPrint`;
  - the CBMR block, byte-identical to the Beam Capacity copy;
  - `CBMR_CFG` (anchor `CBMR: what the report of the ASD Beam Calcs tab takes`).
- Its "Summary of results" comes from `asdDashItems`.
- `CBMR_CFG.note` replaces the cross-chapter CBIR note. While `ASDCE` (the Beam Capacity input errors, CBST) is not empty, the first section says "Note: the Beam Capacity tab has an input error (…). The values this report inherits from it are the last ones it sent before the error; …".
- **Text:**
  - `asdRptModel`: "Received from the Beam Capacity tab (its chapter of this report)." → "Received from the Beam Capacity tab (worked in its own Report tab)."
  - `asdRxAbout`: "How this chapter…" → "How this report…".
  - the `#btnPrint` title, as in CBMR-2.

### CBMR-4. Development & Splice frame (`#suite-frame-dev`)
- **Tab bar:** Before: `<!-- CBRP-2 (2026-11-01): no Report tab button in this embedded copy; … -->`. After: `<button class="tab" data-tab="report">Report</button>` with a CBMR comment. The RBRP code (`switchTab`, `render`, `rbrRender`, `beforeprint`) was already there. The Report tab is still not stored as `currentTab`.
- **Before `function rbrRender(){`:** `rbrSuite(M)`. It is the dev part of the shell's CBRO / CBIR:
  - Summary of results first: the `#rbrDash` lines, each linked to its step (same `CK` / `CT` / `NK` maps);
  - the sections get the keys `cbro:<tab>`;
  - the "Summary of results" subsection of "Project and inputs" becomes the last section before References, titled "Development and splice lengths and code checks";
  - with `rbInputErrors`: "Input error: no results" with the errors, and the References;
  - title "Development & Splice — Calculation Report".
- **`rbrRender`:** `M=rbrModel()` → `M=rbrSuite(rbrModel())`. `rbrModel()` itself is unchanged (the tests read it).
- **Print:** `printReport()` was `P.CBRP.printAny()`, else `RBRP.api.print()` on the Report tab, else `window.print()`. It is now `suiteReportDoc()` → `P.CBMRP.print(d)` in the suite, else `SharedReport.print(d)`; the report prints from any tab. Ctrl+P `keydown` calls `printReport()`. The viewer's Print report click is captured in `rbrRender` (`T.__cbmrPrint`).
- **§3 list:** "no Report tab button" is removed from the intentional embedded differences (entry claude/cbc-hide-dev-report above, annotated). The standalone `ACI Rebar Development Length.html` has been a redirect page since RBRT #804, so it needed no change.

### Tests
- `tests/smoke/dxf-print-sheets.mjs`, cbc entry: `reportOpen` clicks the Beam Capacity frame's `#cbmrTab`, not `#suite-tab-report`. The report pattern is now `/Beam Capacity — Calculation Report/`. `reportOpen` receives the frame.

### Decisions (Decided by the engineer, 2026-11-13 (US Eastern date): confirmed as built)
- **The Report tab is not persisted as the active tab** (`S.ui.tab` / `currentTab` keep the tab shown before; `CBMR.on` / `RBRP.on` are in memory). Saving "report" would make an older copy of the file, or a reopened project, open on a tab it does not know. Beam Capacity and ASD fall back to Summary; in Development & Splice `render()` would show nothing.
- **Print from any of a tab's result tabs prints that tab's report,** as the combined Report printed from every tab (CBRX).
- **Each report is self-contained.** The CBRX tab copy now tests what is new against its own report, so the ASD report keeps the Input Echo table "Inherited from Beam Capacity", which the combined report omitted because chapter A showed those numbers.
- **"Chapter" wording changed where it no longer holds:**
  - "chapters below" → "sections below"
  - "in the Beam Capacity chapter" → "in the Summary of checks section"
  - "How this chapter is laid out" → "How this report is laid out"
  - "(its chapter of this report)" → "(worked in its own Report tab)"
  - "About the X chapter" → "About this report"
  - "Codes and articles cited, by chapter" → "Codes and articles cited"
  - "… of this chapter for this project" → "… of this report …"
  - the appendix note
- **The two copies of the CBMR block** (Beam Capacity and ASD frames) are known duplicated code within this file. Keep them in step.

### Saved data / provisions
- No key or format change: `rcbeam_v2_*`, `asd_v1_*`, `rcsuite.rebar_autosave_v1` and `rebar_aci_*`. `S.ui.rptOpts` is written by the Include boxes as before.
- **Provision:** none. No formula, factor, unit, code reference or value changed.

### Check case
Default project, Beam Capacity (ACI 318-19, 12 × 18 in, 3 #5 / 3 #5, #4 @ 6 in, T_u 13.5 kip-ft): the Report tab's "Summary of results" reads "Beam Capacity: 3 NG.", the same 17 check lines as the combined report's Beam Capacity subsection. Printed: 33 letter pages, header "Project No. — — Untitled / Computed: M. Lococo <date> · Checked: —", "Page n of 33".

### How verified
Headless Chromium, `file://`. Scratch probe: origin/main vs branch, 5 cases (def; c1 / c2 / c3 as PR #544; err: b_w 0 and M_LL 0).
- The text of every tab of the three frames, the Beam Capacity and ASD `CC`, the Development & Splice results, the check panel and localStorage before and after showing the reports: identical.
- Each module report vs its chapter of the old combined report (`SharedReport.text`, § numbers normalised): common lines in the same order. Only these lines differ:
  - the title, the title block and the code line;
  - the summary note naming the other chapters;
  - the wording listed above;
  - the ASD inherited table.
- 0 unresolved references, 0 KaTeX errors, no NaN / undefined (also Development & Splice in AASHTO mode and with an input error).
- **Print:** for each module, 5 paths each gave one top-page print of that module's report with the running header, and `#rp-print` was emptied after `afterprint`. The paths: Print / PDF, Ctrl+P in the frame on a result tab and on the Report tab, the viewer's Print report, and Ctrl+P on the suite page. The browser's Print (`page.pdf`) gave 33 / 10 / 12 letter pages, each with "Page 1 of N". A frame opened alone printed itself (33 pages).
- **Report tab links** open the module's own tab (Beam Capacity · Input Echo; ASD · Input Echo; Development & Splice · Tension) and turn the Report off.
- `shared/` resolves under http too.
- 1400 / 768 / 390 px: no sideways scroll; the 3 suite tabs are visible.
- 0 console errors.
- Tests:
  - `node tests/check-syntax.mjs "Concrete Beam Capacity.html"`: all pass, with each srcdoc decoded.
  - `node tests/engine/run.mjs report steps steps-groups report-wiring`: 42 passed.
  - Smoke tests, all pass:
    - `decimal-entry.mjs` (cbc, cbc2, cbasd, cbdev)
    - `phone-layout.mjs --tool cbc`
    - `dxf-print-sheets.mjs --tool cbc`
    - `cbc-asd-mbe4.mjs`
    - `rebar-comp-lap.mjs`
    - `rebar-redirect.mjs`
    - `project-library.mjs --tool cbc / asd / rebar`

### Open items
- Decimal entry with the Beam Capacity Report tab open: 0 keystrokes lost. While the sweep types transient values, the section figure logs "`<rect>` attribute width: A negative value". The Input Echo tab shows the same errors on its own (unchanged code, 20 errors); the report draws the figure three times. Not changed.
- Typing with the Report tab open rebuilds the report on each refresh (about 190 ms in the default project), as the Development & Splice Report tab already did.

## 2026-11-13 — PR: claude/cb-loads-display (PR #1492: https://github.com/mlococo88/All-Structural/pull/1492) (CBTU, CBDA, CBVC) — Beam Capacity tab: a hidden T_u no longer affects the identical-combination and tie logic; detailing checks that do not depend on the factored actions name "All combinations (positive / negative moment)"; the V_c row (a) note reworded   [display only; no formula, computed value, storage key or saved-data format change]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc (`#suite-frame-capacity`): when re-applying, escape `&` as `&amp;` and `"` as `&quot;` (the Before / After text below is un-escaped). Every site is tagged CBTU, CBDA or CBVC. First of the PRs for the engineer's decision to add service load cases (2026-11-13); the service-load builder follows in its own PR.

### CBTU. Hidden T_u (torsion off) ignored by the identical-combination check, the torsion tie-break and the all-zero warning
- **Problem:** the default project's first row "1.2D + 1.6L" carries T_u = 13.5 kip-ft. With "Check torsion" off (ACI) the T_u column is hidden and T_u has no effect on any check (`torsion()` returns null; `cbcTorA` runs in AASHTO mode only), but it was still part of the identical-combination key, so two rows with the same M_u and V_u were worked twice and not flagged identical. It also broke the tie of `govTorIndex` (not shown when torsion is off) and suppressed the "All factored actions are zero" warning.
- **Where:** new `cbcTuUsed()` before `function computeAll(){`; in `computeAll` (anchor `/* §7.2 identical-result detection`); in `validate` (anchor `const allZero=`).
- **Added:** `function cbcTuUsed(){ return (S.tor.present&&S.code==='ACI')||S.code==='AASHTO'; }`
- **Before:**
  ```js
    const seen={};
    rows.forEach(r=>{
      const key=[r.Mu.toFixed(6),r.Vu.toFixed(6),r.Tu.toFixed(6)].join("|");
  ...
    const govTorIndex   = pick(r=>r.dcT,     r=>r.Tu);
  ...
    const allZero=S.combos.every(c=>!c.Mu&&!c.Vu&&!c.Tu);
  ```
- **After:**
  ```js
    const seen={}, tuUsed=cbcTuUsed();
    rows.forEach(r=>{
      const key=[r.Mu.toFixed(6),r.Vu.toFixed(6),(tuUsed?r.Tu:0).toFixed(6)].join("|");
  ...
    const govTorIndex   = pick(r=>r.dcT,     r=>tuUsed?r.Tu:0);   /* CBTU: a hidden T_u does not break the tie */
  ...
    const allZero=S.combos.every(c=>!c.Mu&&!c.Vu&&!(cbcTuUsed()&&c.Tu));   /* CBTU: a hidden T_u is not a demand */
  ```
- **Provision:** none (display / identification logic). **Check case:** ACI, torsion off, combinations 1.2D + 1.6L (M_u 180, V_u 30, T_u 13.5 hidden), X (180, 30, 0), Neg (−90, 20, 0): before, X was worked in full; after, X reads "identical to 1.2D + 1.6L" (sameAs 0). Every D/C, φM_n, φV_n and PASS / FAIL unchanged.

### CBDA. Detailing "Governing combination": "All combinations (positive moment)" / "(negative moment)" where the check does not depend on the actions
- **Problem:** `detEnvelope()` named the first combination on a tie, so a check that depends only on the section and the sense of bending (cover, bar spacing, A_s,min, ε_t, crack control) showed e.g. "1.2D + 1.6L" as governing, as if that combination's actions mattered.
- **Where:** `detEnvelope()` (anchor `E.allOk=(E.na?true:E.allOk)&&d.ok; E.na=false;`), the Detailing tab card note (anchor `x.innerHTML="<b>Evaluated for "+E.combo+"</b>`), the Report's worked detailing titles (anchor `return {title:d.name+' ('+E.combo+')'`).
- **Fix:** each evaluation is recorded (`E.ev.push({ci,neg,na,have,need,ok})`). After the loop: where every combination in the sense of bending of the governing entry has the check, none is N/A, and all give the same provided, required and status (relative tolerance 1e-9), `E.combo` becomes "All combinations (positive moment)" or "All combinations (negative moment)", or "All combinations" when the other sense also has it for every combination with the same values. `E.comboName` keeps the name; `E.ci` (link target), D/C, PASS / FAIL and the derivation are unchanged. With one combination the name is kept. A check whose values differ between combinations of that sense keeps the combination's name. The Detailing card note reads "<label>: the same result for each (this check does not depend on the factored actions)." and the Report title "<check> — <label>". The Summary, the Detailing table, the check panel and the Report read `E.combo`, so they all show the label.
- **Before / After (detEnvelope, end):**
  ```js
    return order.map(id=>map[id]);
  ```
  ```js
    const eqv=(a,b)=>a===b||(isFinite(a)&&isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)));
    const same=(a,b)=>a.ok===b.ok&&eqv(a.have,b.have)&&eqv(a.need,b.need);
    order.forEach(id=>{ const E=map[id]; E.comboName=E.combo; E.allC=false;
      if(E.na||!E.ev||CC.combos.length<2) return;
      const g=E.ev.find(x=>x.ci===E.ci); if(!g) return;
      const nIn=neg=>CC.combos.filter(r=>!!r.neg===neg).length;
      const sense=E.ev.filter(x=>x.neg===g.neg), other=E.ev.filter(x=>x.neg!==g.neg);
      if(sense.length!==nIn(g.neg)||sense.some(x=>x.na)||!sense.every(x=>same(x,g))) return;
      E.allC=true;
      E.combo=(other.length&&other.length===nIn(!g.neg)&&other.every(x=>!x.na&&same(x,g)))?"All combinations":"All combinations ("+(g.neg?"negative":"positive")+" moment)";
    });
    return order.map(id=>map[id]);
  ```
- **Provision:** none. **Check case:** combinations A (M_u 250, V_u 35), B (−120.75, 42.5), C = A, ACI, torsion on: Clear cover "A" → "All combinations"; Bar clear spacing "A" → "All combinations (positive moment)"; Minimum flexural reinforcement "B" → "All combinations (negative moment)"; Crack control "B" → "All combinations (negative moment)"; torsion detailing (differs by T_u) keeps "A".

### CBVC. Shear tab, ACI: the V_c note (engineer, 2026-11-13: wording only, no V_c method change)
- **Problem:** the note "The simplified expression of 22.5.5.1 is used. The detailed method of Table 22.5.5.1, which credits the reinforcement ratio and axial load, would generally give a larger V_c; it is not applied here, so the result is conservative." was inaccurate: with no axial load, row (b) exceeds row (a) only when 8λ(ρ_w)^(1/3) > 2λ, i.e. ρ_w > 1/64 ≈ 0.0156. Both rows are permitted when A_v ≥ A_v,min, so using row (a) is code-compliant either way. The note also showed when row (c) (A_v < A_v,min) was used.
- **Where:** `workShear` (anchor was the old note); `cbcRptShear`, the row (a) `Vc` step.
- **After (Shear tab):** shown only when `sh.stirAdequate` (row (a) used): lead "Row (a) of Table 22.5.5.1 is used (A_v ≥ A_v,min)." with "Row (b): ACI also permits row (b) when A_v ≥ A_v,min; it adds ρ_w and N_u. This tool uses row (a), which the code permits." and "When (b) is larger: with no axial load (this tool has no N_u input), row (b) gives the larger V_c only when ρ_w > 1/64 ≈ 0.0156 (1.56%), or with axial compression. Here ρ_w = A_s/(b_w d) = <value> (above / not above 0.0156)."
- **Report:** the row (a) `Vc` step gets the same statement as its note (it had no note before).
- **Provision:** ACI 318-19 Table 22.5.5.1 rows (a), (b), (c) (paraphrased). **Check case:** default project (12 × 18 in, 3 #5, d = 15.19 in): ρ_w = 0.93/(12 × 15.19) = 0.00510, "not above 0.0156"; no-stirrup project (row (c)): no note. V_c unchanged.

### Decision (pending engineer review)
- "All combinations" (no sense) is shown where both senses give the same provided / required / status for every combination (e.g. clear cover); the request named only the "(positive moment)" / "(negative moment)" forms.
- A demand-dependent check (e.g. A_v,min, the d/2 or d/4 spacing tier) is also labelled "All combinations (…)" when every combination of that sense happens to give the same values; the label states the fact that the result is the same for each, not that the check never depends on the actions.

### How verified
Headless Chromium, `file://`, scratch probe origin/main vs branch, 7 projects seeded as the autosave (fresh, the old default project, ACI torsion on with a duplicate row, ACI torsion off with a hidden T_u, AASHTO T-section with T_u, ACI no stirrups / negative moment only, ACI computed f_s with service moments): `computeAll()` identical apart from `sameAs` (changed only in the hidden-T_u project, as intended) and the invisible `govTorIndex` tie (no-stirrup project, torsion off); `VALIDATION`, the hand-off message to the ASD and Development & Splice frames and the autosave text identical; tab text and Report differ only in the governing-combination labels, the identical-combination notes and the V_c note. 0 console errors. Tests: listed in the PR.

## 2026-11-13 — PR: claude/cb-loads-service (PR #1494: https://github.com/mlococo88/All-Structural/pull/1494) (CBSL) — Beam Capacity tab: service load cases D, L, L_r, S, R, W, E; the tool builds the ACI 318-19 Table 5.3.1 combinations (Eqs. (5.3.1a)–(5.3.1g), 5.3.3 option), each worked on a new Load Combinations tab and in the Report; factored mode unchanged   [NEW CALCULATION FUNCTIONALITY (load factors); saved format: additive fields `loadMode`, `svc` with migration; no new storage key]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`). When re-applying, escape `&` as `&amp;` and `"` as `&quot;` (the text below is un-escaped). Every site is tagged CBSL. This is PR 2 of 2 of the engineer's decision (2026-11-13) to add service load cases. PR 1 was #1492 (CBTU, CBDA, CBVC).

### Engineer decision (2026-11-13)
- The Loads input takes either:
  - "Service load cases (the tool builds the combinations)", or
  - "Factored actions typed per combination" (the existing mode, unchanged).
- Service mode takes the load cases D, L, L_r, S, R, W, E. Each case has M, V and T at the section, signed. A "reverses" toggle for W and for E builds both signs.
- The tool builds ACI 318-19 5.3.1, Table 5.3.1, expanding each "or" into its own row.
- The 5.3.3 option (0.5 on L) is a checkbox, default off.
- Each combination is worked on screen and in the Report, with links.

### Provisions (ACI 318-19, checked in structural_references ACI-318-19-2019.pdf, PDF pages 64–65; the 2022 errata have no Chapter 5 item)
| Eq. | Combination (Table 5.3.1) |
|---|---|
| (5.3.1a) | U = 1.4D |
| (5.3.1b) | U = 1.2D + 1.6L + 0.5(L_r or S or R) |
| (5.3.1c) | U = 1.2D + 1.6(L_r or S or R) + (1.0L or 0.5W) |
| (5.3.1d) | U = 1.2D + 1.0W + 1.0L + 0.5(L_r or S or R) |
| (5.3.1e) | U = 1.2D + 1.0E + 1.0L + 0.2S |
| (5.3.1f) | U = 0.9D + 1.0W |
| (5.3.1g) | U = 0.9D + 1.0E |

- **5.3.3 (paraphrased):** the factor on L in (5.3.1c), (5.3.1d) and (5.3.1e) may be 0.5, except for garages, areas of public assembly, and areas where L exceeds 100 psf.
- **5.3.2 (paraphrased):** the effect of one or more loads not acting at the same time is to be investigated. The tool addresses it only through the 0.9D equations and the W / E reversal (see Open items).

### CBSL-1. The builder (new block, inserted before the STATE banner that precedes `function defaultState(){`)
- **Where:** a new block before the `STATE` banner (anchor `CBSL (2026-11-13, engineer decision): SERVICE LOAD CASES`).
- **Added:**
  ```js
  const CBC_LD_KEYS=["D","L","Lr","S","R","W","E"];
  function cbcBuildCombos(svc){
    const C=(svc&&svc.cases)||{}, rev=(svc&&svc.rev)||{}, fL=(svc&&svc.l05)?0.5:1.0;
    const val=(k,a)=>{ const c=C[k]||{}; const v=+c[a]; return isFinite(v)?v:0; };
    const zero=k=>!val(k,"M")&&!val(k,"V")&&!val(k,"T");
    const lab={D:"D",L:"L",Lr:"Lr",S:"S",R:"R",W:"W",E:"E"};
    const ff=f=>f.toFixed(1);
    const nameOf=terms=>terms.map((t,i)=>(i===0?(t.s<0?"−":""):(t.s<0?" − ":" + "))+ff(t.f)+lab[t.k]).join("");
    const X3=["Lr","S","R"], T=[];
    const tpl=(eq,list)=>list.forEach(terms=>T.push({eq,terms}));
    tpl("5.3.1a",[[["D",1.4]]]);
    tpl("5.3.1b",X3.map(x=>[["D",1.2],["L",1.6],[x,0.5]]));
    tpl("5.3.1c",[].concat(...X3.map(x=>[[["D",1.2],[x,1.6],["L",fL]],[["D",1.2],[x,1.6],["W",0.5]]])));
    tpl("5.3.1d",X3.map(x=>[["D",1.2],["W",1.0],["L",fL],[x,0.5]]));
    tpl("5.3.1e",[[["D",1.2],["E",1.0],["L",fL],["S",0.2]]]);
    tpl("5.3.1f",[[["D",0.9],["W",1.0]]]);
    tpl("5.3.1g",[[["D",0.9],["E",1.0]]]);
    const rows=[], sig={};
    T.forEach(t=>{
      const revK=t.terms.map(x=>x[0]).find(k=>(k==="W"||k==="E")&&rev[k]);
      (revK?[1,-1]:[1]).forEach(sg=>{
        const terms=t.terms.map(([k,f])=>({k,f,s:(k===revK?sg:1)}));
        const key=t.eq+"|"+terms.filter(x=>!zero(x.k)).map(x=>x.k+":"+x.f+":"+x.s).join(",");
        const name=nameOf(terms);
        if(sig[key]){ sig[key].merged.push(name); return; }
        const sum=a=>terms.reduce((s,x)=>s+x.f*x.s*val(x.k,a),0);
        const r={eq:t.eq,terms,Mu:sum("M"),Vu:sum("V"),Tu:sum("T"),name,merged:[]};
        sig[key]=r; rows.push(r);
      });
    });
    return rows;
  }
  ```
- **Helpers (same block):**
  - `cbcSvcDefault()`: blank cases, `rev:{W:true,E:true}`, `l05:false`.
  - `cbcSvcNorm(x)`: numbers; a missing case is 0; `rev` true unless saved false; `l05` boolean.
  - `CBC_LEGACY_COMBOS`: the three old default rows.
  - `cbcSvcOn()` = `S.loadMode==='service'&&S.code==='ACI'`.
  - `cbcCombos()`: `cbcBuildCombos(S.svc)` mapped to `{name,Mu,Vu,Tu,gen}` in service mode, else `S.combos`.
  - `CBC_LD_SYM`, `CBC_LD_NAME`.
  - `cbcLdTex(g,a)`: the TeX of U, and for a = M, V or T the symbolic, substituted and result forms.
- **Rows left out (the only skipping):** a row is dropped only where an earlier row of the same equation has the same terms (load, factor, sign) once the terms of all-zero load cases are dropped. The kept row lists the dropped names in `merged`. Examples:
  - L_r = S = R = 0 leaves one row of (5.3.1b);
  - W = 0 leaves one of ±W.

  Rows of different equations are never dropped. Equal actions are flagged by the existing identical-combination check (`sameAs`) and worked once on the result tabs.

### CBSL-2. State and migration (§5)
- **`defaultState()`:**
  - Before:
    ```js
        combos:[
          {name:"1.2D + 1.6L",   Mu:0,   Vu:0,   Tu:13.5},
          {name:"1.2D + 1.0W + L",Mu:0,  Vu:0,   Tu:0},
          {name:"0.9D + 1.0W",   Mu:0,   Vu:0,   Tu:0}
        ],
    ```
  - After:
    ```js
        loadMode:"service",
        svc:cbcSvcDefault(),
        combos:[{name:"Combo 1",Mu:0,Vu:0,Tu:0}],
    ```
- **`mergeState()`** (opening the autosave, a saved project, an Export JSON import, Undo):
  - Before:
    ```js
      if(!Array.isArray(S.combos)||!S.combos.length) S.combos=d.combos;
    ```
  - After:
    ```js
      const legacy=!(st.loadMode==='service'||st.loadMode==='factored');
      S.loadMode=(st.loadMode==='service')?'service':'factored';
      S.svc=cbcSvcNorm(st.svc);
      if(!Array.isArray(st.combos)||!st.combos.length) S.combos=legacy?CBC_LEGACY_COMBOS.map(c=>({...c})):d.combos;
    ```
  - A save without `loadMode` therefore opens in factored mode with its rows, and with the old default rows if it had none, exactly as before.
- **Keys:** no new storage key (`rcbeam_v2_auto`, `rcbeam_v2_projects` unchanged). The new fields `loadMode` and `svc` are additive inside the existing project object and Export JSON. An older copy of the tool ignores them and uses `combos`.

### CBSL-3. Use of the combinations
- `computeAll`: `const combos=cbcCombos().map((c,i)=>({...c,ci:i}));` (was `S.combos`). The rows carry `gen` in service mode.
- `validate`:
  - `CO=cbcCombos()` replaces `S.combos` in the "at least one", all-zero, AASHTO torsion and crack-control lines.
  - The all-zero message names the service cases in service mode.
  - A note "ACI 5.3.1" states how the combinations are built and the 5.3.3 choice (service mode only).
- `cbcCombos()` also replaces `S.combos` in the Input Echo table, the Report Include boxes and options (`cbcRxSel`, `defaultRptOpts`, `normRptOpts`, `cbcRxBoxes`, `cbcRxHarvest`, `cbcRxAbout`). In factored mode it is `S.combos`, so those are unchanged.
- The hand-off to the ASD and Development & Splice frames reads `CC`, so it needs no change. In service mode it carries the built combinations' governing values.

### CBSL-4. Input panel (Loads, `mkSection("inLoads"…)`)
- In ACI mode, a "Loads" select (`data-fkey="ldMode"`) offers the two modes.
- In AASHTO mode with `loadMode` service, a note says that the typed factored actions are used and the cases are kept.
- In service mode, `buildSvcLoads(b)` shows:
  - the signs / W and E / blank notes;
  - the case table: M, V, and T where T_u is used (`cbcTuUsed`); keys `svM<k>`, `svV<k>`, `svT<k>`;
  - the W and E reversal boxes (`svRevW`, `svRevE`);
  - the 5.3.3 box (`svL05`) with its paraphrased condition, "Off (default): 1.0 (conservative)";
  - the built combinations, each name a link (`a.wkA`, `data-tab="tabLoads"`, `data-card="ldC<i>"`).
- Factored mode shows the table as before.

### CBSL-5. Load Combinations tab (`tabLoads`, service mode only, after Input Echo)
- **`TABS()`:** `if(cbcSvcOn()) t.splice(2,0,["tabLoads","Load Combinations"]);`. **`buildOutput`:** `case "tabLoads": buildLoadsTab(pg); break;`.
- **Cards:**
  - `ldCases`: the cases, and the rules (`cbcLdRules()`: alternatives, reversal, L factor, rows left out, signs, not included).
  - `ldAll`: the table, each name linking to its card, with "same actions as n" and "governs overall".
  - one card `ldC<i>` per combination: `eqBlock` with U symbolic, then M_u, V_u (and T_u) as symbolic → substituted → result. It also gives the variables, the "Stands for" / "Reversed" / 5.3.3 / identical notes, and "Worked in" links to the Flexure, Shear and Torsion cards.
- **Back links:** the Flexure, Shear and Torsion combination cards start with `cbcLdLink(b,r)`, which reads "Worked in: M_u, V_u → Load Combinations · Combination n (Eq. …)" in service mode.

### CBSL-6. Report (`cbcRptModel`)
- **Inputs:** in service mode, a "Service load cases" table, and the "Load combinations" table with an Eq. column. Each M_u, V_u, T_u links to its step (`ld<ci>/Mu`, `/Vu`, `/Tu`). Factored mode keeps the old table line unchanged.
- **New section "Load combinations"** (service mode), after Inputs (mapped to `tabInputEcho` in the `cbcRxFilter` table, so it follows Inputs and shares its Include box):
  - "How the combinations are built";
  - per combination a topic "U = …" (ACI 318-19 5.3.1, Eq. (…)) with the M_u, V_u (T_u) steps, and the notes.
- **Flexure / Shear / Torsion:** each combination's subsection starts with "Factored actions from the service load cases (ACI 318-19 Table 5.3.1): [[ld<ci>/Mu]]" (service mode).

### Hand check (the PR's check case; Node test `tests/engine/cbc-loads.test.mjs`)
Inputs: D: M = 5 kip-ft, V = 2 kip; L: M = 3, V = 1.2; W: M = ±2, V = ±0.8 (reverses); L_r = S = R = E = 0; 5.3.3 off.

| # | Eq. | Combination | M_u (kip-ft) | V_u (kip) |
|---|---|---|---|---|
| 1 | a | 1.4D | 1.4(5) = 7.00 | 1.4(2) = 2.80 |
| 2 | b | 1.2D + 1.6L + 0.5Lr (stands for 0.5S, 0.5R) | 6 + 4.8 = 10.80 | 2.4 + 1.92 = 4.32 |
| 3 | c | 1.2D + 1.6Lr + 1.0L | 6 + 3 = 9.00 | 2.4 + 1.2 = 3.60 |
| 4 | c | 1.2D + 1.6Lr + 0.5W | 6 + 1 = 7.00 | 2.4 + 0.4 = 2.80 |
| 5 | c | 1.2D + 1.6Lr − 0.5W | 6 − 1 = 5.00 | 2.4 − 0.4 = 2.00 |
| 6 | d | 1.2D + 1.0W + 1.0L + 0.5Lr | 6 + 2 + 3 = 11.00 | 2.4 + 0.8 + 1.2 = 4.40 |
| 7 | d | 1.2D − 1.0W + 1.0L + 0.5Lr | 6 − 2 + 3 = 7.00 | 2.4 − 0.8 + 1.2 = 2.80 |
| 8 | e | 1.2D + 1.0E + 1.0L + 0.2S (E = 0: ±E one row) | 9.00 | 3.60 |
| 9 | f | 0.9D + 1.0W | 4.5 + 2 = 6.50 | 1.8 + 0.8 = 2.60 |
| 10 | f | 0.9D − 1.0W | 4.5 − 2 = 2.50 | 1.8 − 0.8 = 1.00 |
| 11 | g | 0.9D + 1.0E | 4.50 | 1.80 |

- **Governing:** (5.3.1d) with +W, M_u = 11.00 kip-ft, V_u = 4.40 kip.
- **Identical actions:** rows 4 and 7 equal row 1, and row 8 equals row 3; each is worked once.
- **With 5.3.3 on:** (c), (d) and (e) use 0.5L: row 3 = 6 + 1.5 = 7.50, row 6 = 6 + 2 + 1.5 = 9.50, governing (5.3.1b) 10.80.
- **Before:** none. The tool took only typed factored actions.

### Decisions (pending engineer review)
- **New projects** start in service mode with blank cases. The three named zero rows ("1.2D + 1.6L" with a T_u of 13.5, "1.2D + 1.0W + L", "0.9D + 1.0W") are removed for new projects only. One blank row "Combo 1" is kept for factored mode. Older saves without combinations still get the old rows.
- **W and E reverse by default** (both signs built: conservative).
- **5.3.3 is off by default** (1.0 on L, conservative).
- **Row skipping is within one equation only.** Identical rows of different equations are kept and flagged identical.
- **ACI mode only.** Service mode does not build AASHTO LRFD Table 3.4.1-1 combinations. In AASHTO mode the typed factored actions are used, and the cases are kept.
- **Load cases built:** only D, L, L_r, S, R, W, E. Other loads of 5.3 (fluid, earth pressure, self-straining, flood, ice) are not built; the note says to use factored mode for them.
- **Signs:** M, V and T are combined with their signs; the checks then use |V_u| and |T_u|, as before. A reversed W or E flips M, V and T together.
- **T column:** the T inputs are shown only where T_u is used (ACI with torsion checked). A T kept while the column is hidden is still summed but, as in factored mode (CBTU), has no effect on any check.

### How verified
- **Node:** `tests/engine/cbc-loads.test.mjs` (5 tests): the hand check; 25 rows when every case is non-zero (a 1, b 3, c 9, d 6, e 2, f 2, g 2; 16 without reversal); 5.3.3 only in (c)–(e); sign handling; blank input.
- **Factored mode equal to main (§5):** scratch probe, origin/main vs branch, headless Chromium, `file://`.
  - Eight saved projects, each opened both from the autosave and through Import (doImport):
    - the old default project;
    - ACI torsion on with a duplicate row;
    - ACI torsion off with a hidden T_u;
    - an AASHTO T-section with T_u;
    - ACI no stirrups, negative moment;
    - ACI computed f_s;
    - AASHTO without torsion;
    - an old save with no combinations.
  - Compared: `computeAll()`, `VALIDATION`, `detEnvelope`, `allChecks`, the hand-off message, the Report model, and every tab's text. All identical.
  - The autosave text is identical apart from the two added fields (`loadMode: "factored"`, `svc` blank).
- **Smoke tests:**
  - new `tests/smoke/cbc-loads.mjs`, 1400 and 390 px;
  - `decimal-entry.mjs`, which now also types the service D moment and checks 1.4D;
  - the suite's other tests, as listed in the PR.

## 2026-11-13 — PR: claude/cbc-shear-size-limit (PR #1495: https://github.com/mlococo88/All-Structural/pull/1495) (CBSZ) — Beam Capacity tab, ACI mode: explicit "Section size limit (ACI 22.5.1.2)" check, V_u ≤ φ(V_c + 8√f′c·b_w·d), per combination; the 22.5.5.1.1 upper limit V_c ≤ 5λ√f′c·b_w·d applied and worked   [NEW CHECK (can FAIL only where shear already fails); V_c limit applied but never governing; every existing result identical; no saved key or format change]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`). When re-applying, escape `&` as `&amp;` and `"` as `&quot;`; the text below is un-escaped. Every site is tagged CBSZ.

### Engineer decisions
- **CB-2:** an explicit section size check per combination. It must use the same V_c and φ as the shear check and appear in the check summary, the All Combinations × Limit States table and the Report. The fail message says to enlarge b_w or d or raise f′c, and that stirrups will not help. The existing V_s cap stays unchanged.
- **CB-3:** apply and show the 22.5.5.1.1 upper limit on V_c, with the same √f′c as the row of Table 22.5.5.1 in use.

### Provisions (ACI 318-19, read in structural_references ACI-318-19-2019.pdf, PDF pages 404–407; paraphrased)
- **22.5.1.2 (Eq. 22.5.1.2):** the cross-section is to be sized so that V_u ≤ φ(V_c + 8√f′c·b_w·d).
- **22.5.5.1.1:** V_c is not to be taken greater than 5λ√f′c·b_w·d.
- **22.5.3.1:** √f′c ≤ 100 psi for V_c. Row (c) uses that cap; row (a) with A_v ≥ A_v,min does not (22.5.3.2).

### CBSZ-1. V_c limit (`shear()`, ACI branch)
- **Before:**
  ```js
    const Vc=stirAdequate? Vc_a : Vc_c;
  ```
- **After:**
  ```js
    const Vc_row=stirAdequate? Vc_a : Vc_c;
    const rtVc=stirAdequate? rt : Math.min(rt,100);
    const VcMax=5*lam*rtVc*bw*d/1000;
    const Vc=Math.min(Vc_row,VcMax);
  ```
  The return object adds `Vc_row`, `VcMax` and `rtVc`.
- **Why it never governs:**
  - row (a): 2λ√f′c < 5λ√f′c;
  - row (c): 8λ_s λ(ρ_w)^(1/3) > 5λ only when ρ_w > (5/8)^3 ≈ 0.244, since λ_s ≤ 1.

  So V_c is unchanged.
- **Shown:**
  - Shear tab: `cbcVcMaxWork(b,sh)` after the row's block. Lines: V_c,max = 5λ√f′c b_w d → values → result; V_c = min(V_c, V_c,max).
  - Report: steps `VcMax`, `VcUse` after the row's `Vc` step.

### CBSZ-2. Section size limit
- **`computeAll`** (after `const dcV=`):
  ```js
    const szA=(S.code==='ACI')?(()=>{ const lim=sh.phi*(sh.Vc+sh.VsMax);
      return {lim,dcr:lim>0?Math.abs(c.Vu)/lim:(Math.abs(c.Vu)>0?Infinity:0)}; })():null;
  ```
  - `sh.VsMax = 8√f′c·b_w·d` is the existing V_s cap, unchanged. The row gets `szA`.
  - `worst = Math.max(dcM,dcV_eff,dcT,detWorst,szA?szA.dcr:0)`.
- **Why it can fail only where shear fails:** φV_n = φ(V_c + min(V_s, V_s,max)) ≤ φ(V_c + 8√f′c b_w d). Also φV_n,avail ≤ φV_n. So szA.dcr ≤ dcV ≤ dcV_eff, and `worst` is unchanged.
- **`allChecks`** (ACI): after "Shear capacity", the check "Section size limit (ACI 22.5.1.2)", id `szA`, tab `tabShear`. It is N/A where V_u = 0.
- **`cbcDashItems`:** a failing `szA` shows "section too small (stirrups will not help)".
- **Summary tab, All Combinations × Limit States:** ACI column "D/C Size limit" after "D/C Shear".
- **`cbcResultRows('tabShear')`:** one "Section size limit — Combination n" row per combination.
- **Shear tab:** `cbcSzWork(b,r,sh)` at the end of the ACI steps, titled "Section size limit (ACI 22.5.1.2)". It shows:
  - the equation, then 8√f′c b_w d, the limit and the DCR, each as symbolic → values → result;
  - PASS, or FAIL with "the section is too small for this shear: enlarge b_w or d, or raise f′c. More stirrups will not help";
  - a note on why it cannot fail alone.
- **Report:**
  - topic "Section size limit" in each ACI shear subsection, with steps `sz8`, `szLim` and `szDC` (with its fail note);
  - Summary of checks / Summary of results keys `sh<ci>/szDC`, via `cbcComboCi`.
- **AASHTO mode (not changed; report only):**
  - The 5.7.3.3 limit V_n ≤ 0.25f′c b_v d_v (Eq. 5.7.3.3-2) is applied as the cap in V_n = min(V_c + V_s, V_n,max). It is worked on the Shear tab as "Crushing limit on the web" and in the Report step `Vlim`. It is not a separate check row.
  - With torsion above the 5.7.2.1 threshold, "Section limit with torsion" (5.7.3.4.2) is already an explicit row.

### Hand check
b_w = 12 in, d = 20 in, f′c = 4 ksi, λ = 1.0, #4 two-leg stirrups at 8 in (A_v ≥ A_v,min, so row (a)).

| Step | Expression | Result |
|---|---|---|
| √f′c | √4000 | 63.246 psi |
| V_c, row (a) | 2(1.0)(63.246)(12)(20)/1000 | 30.36 kip |
| V_c,max | 5(1.0)(63.246)(240)/1000 | 75.89 kip; V_c = min(30.36, 75.89) = 30.36 |
| 8√f′c b_w d | 8(63.246)(240)/1000 | 121.43 kip |
| Limit | 0.75(30.36 + 121.43) | 113.84 kip |
| V_u = 50 kip | D/C = 50/113.84 | 0.439, PASS (shear D/C 0.738) |
| V_u = 120 kip | D/C = 120/113.84 | 1.054, FAIL (shear D/C 1.771, also FAIL) |

Before: no section size check. The V_s cap of 22.5.1.2 was already applied, and still is.

### How verified
- **Scratch probe**, origin/main (#1494) vs branch, headless Chromium, `file://`. Twelve projects, among them:
  - the new default and the old default;
  - ACI torsion on;
  - ACI hidden T_u;
  - the AASHTO T-section;
  - no stirrups (row (c));
  - computed f_s;
  - an old save without combinations;
  - AASHTO without torsion;
  - a case where the V_s cap governs (b_w 10, h 16, #5 four legs at 3 in, V_u 100 and 45: section D/C = shear D/C 1.891 and 0.851);
  - row (c) with f′c 12 ksi (√f′c capped at 100 psi in V_c, V_c,max 164.62 > V_c 44.26);
  - the hand check.
- **What matched:** `computeAll()` without the new fields (`szA`, `Vc_row`, `VcMax`, `rtVc`), `worst`, `VALIDATION`, the hand-off message and the autosave were identical in all 12. `allChecks` was identical once the new row was removed.
- **Tests:**
  - New `tests/smoke/cbc-shear-limit.mjs`, 1400 and 390 px, 0 console errors.
  - The suite's other tests are listed in the PR.

## 2026-11-13 — PR: claude/cbc-stirrup-leg-width (PR #1497: https://github.com/mlococo88/All-Structural/pull/1497) (CBLW) — Beam Capacity tab, ACI mode: new detailing check "Stirrup leg spacing across the width" (ACI 318-19 Table 9.7.6.2.2)   [NEW CHECK; every existing result identical; a row's detailing D/C, worst D/C and status change only where the new check fails; no saved key or format change]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`). When re-applying, escape `&` as `&amp;` and `"` as `&quot;`; the text below is un-escaped. Every site is tagged CBLW.

### Engineer decision CB-4 (2026-11-13)
Check the maximum spacing of the stirrup legs across the width:
- min(d, 24 in);
- min(d/2, 12 in) where the tighter condition applies.

Use exactly the tight / standard switch of the along-length check: V_s required = V_u/φ − V_c, which the engineer confirmed keeping.

### Provision (ACI 318-19 Table 9.7.6.2.2, nonprestressed beam, "Across width" column; read in structural_references ACI-318-19-2019.pdf, PDF page 149; paraphrased)

| Required V_s | Maximum spacing across the width |
|---|---|
| ≤ 4√f′c b_w d | the lesser of d and 24 in |
| > 4√f′c b_w d | the lesser of d/2 and 12 in |

### Leg spacing
The input gives the stirrup bar size and the number of legs, not leg positions. The legs are taken as equally spaced between the centrelines of the two outer legs, which sit at the clear cover plus half the stirrup bar from each side face:

s_w = (b_w − 2c_c − d_s)/(n − 1)

### Where
In `detailing()`, in the stirrup block:
- **Before** (anchor):
  ```js
      let sMax,ref,dv2;
  ...
        const tight=VsReq>thr;
  ...
      add("dStirS","Maximum stirrup spacing",ref,s,sMax,"\\le","in",s<=sMax+1e-6,dv2);
  ```
- **After:** `let sMax,ref,dv2,legT=null;`, then `legT={tight,VsReq,thr};` after `const tight=VsReq>thr;`. After the `dStirS` add:
  ```js
      if(code==='ACI'&&legT){
        const n=Math.max(2,Math.round(+S.stir.legs||2)), sw=(bw-2*cc-ds)/(n-1), swMax=legT.tight?Math.min(d/2,12):Math.min(d,24);
        add("dStirLeg","Stirrup leg spacing across the width","ACI 9.7.6.2.2",sw,swMax,"\\le","in",sw<=swMax+1e-6,[ …three worked lines: s_w, the switch, s_w,max… ]);
      }
  ```
- **Without stirrups** (after the N/A `dStirS`): `if(code==='ACI') add("dStirLeg",…,true,[],true,"No stirrups are specified, so there are no legs to space.");`
- **Detailing card link** (`DL` map): `dStirLeg:["tabShear","shC","V_c, d"]`.
- **Check panel condition** (`CBDC_COND`): `dStirLeg:'leg spacing > s_max'`.
- **Unchanged generic code:** the check summary, Summary tab, All Combinations × Limit States (Detailing column), Detailing tab and Report pick the row up through `detEnvelope` / `allChecks`, as for the other detailing checks.

### AASHTO mode
Not added. AASHTO LRFD 10th Ed. 5.7.2.6 gives only the spacing along the member (Eqs. 5.7.2.6-1 and -2). It also has a segmental box-girder torsion limit, and no across-width limit. I read the article text in `AASHTO LRFD 10th Edition (Chapter 5-6).pdf`.

### Hand check
Inputs: b_w = 36 in, d = 20 in, c_c = 1.5 in, #4 stirrups (d_s = 0.5 in), V_u = 60 kip, so V_s,req ≤ 4√f′c b_w d.

| Case | s_w | Limit | Result |
|---|---|---|---|
| 2 legs | (36 − 3 − 0.5)/1 = 32.50 in | min(20, 24) = 20 in | FAIL |
| 3 legs | 32.5/2 = 16.25 in | 20 in | PASS |
| #5 three legs at 4 in, V_u 250 kip (V_s,req > 4√f′c b_w d) | (36 − 3 − 0.625)/2 = 16.19 in | min(d/2, 12) = 10 in | FAIL |

Before, this check did not exist.

### How verified
- **Scratch probe:** origin/main (#1495) vs branch, 15 projects, including the 12 of CBSZ and the three hand-check cases.
  - `computeAll()` with the new `dStirLeg` entries removed is identical.
  - `VALIDATION`, the hand-off message and the autosave are identical.
  - `worst` / `detWorst` are identical except in the two cases where the new check fails (2 legs; tight switch).
  - AASHTO projects have no row; no-stirrup projects show N/A.
- **Tests:** new `tests/smoke/cbc-leg-width.mjs`, 1400 and 390 px, 0 console errors. The suite's other tests are listed in the PR.

### Decision (pending engineer review)
The legs are taken as equally spaced between the outer legs, because the input has no leg positions. A layout with unequal leg spacing needs a by-hand check.

## 2026-11-13 — PR: claude/cbc-tex-thinspace (PR #1498: https://github.com/mlococo88/All-Structural/pull/1498) (CBTS) — TeX thin space restored in the CBSZ and CBLW worked lines (a stray ";" was shown)   [display only; no computed value, key or format change]

- **Problem:** in five source lines added by CBSZ (#1495) and CBLW (#1497), the TeX thin space was written in the JS string with one backslash instead of two. JS reads a backslash before ";" as just ";", so KaTeX showed a literal ";". Example: "V_c = min(V_c, ;V_c,max)" and "V_s,req … − V_c ;≤ ;4√f′c b_w d". Values and results were not affected.
- **Where:**
  - `cbcVcMaxWork` (anchor `V_c = \\min(V_c,`);
  - `cbcRptShear`, step `VcUse`;
  - `detailing()`, the `dStirLeg` derivation lines (anchor `V_{s,req}=\\dfrac{V_u}{\\phi}-V_c`).
- **Before / After:** each `\;` in those lines becomes `\\;`, 10 occurrences. Un-escaped source, for example:
  - before: `` `V_c = \\min(V_c,\;V_{c,max}) = …` ``
  - after: `` `V_c = \\min(V_c,\\;V_{c,max}) = …` ``
- **How found / verified:** a scan of the file for a single backslash before ";". Only these 10 occurrences turned up, plus 2 in comments, which were left. The KaTeX annotation of the Shear card then reads `\min(V_c,\;V_{c,max})` (one backslash, as KaTeX receives it). `check-syntax`, `cbc-shear-limit` and `cbc-leg-width` pass. **Provision:** none.

## 2026-11-13 — PR: claude/cbc-oneway-slab (PR #1499: https://github.com/mlococo88/All-Structural/pull/1499) (CBSB) — Beam Capacity tab, ACI mode: "Member type" Beam / One-way slab; the slab is a 12 in strip with bars entered as size and spacing; slab checks of ACI 318-19 Chapter 7 (A_s,min 7.6.1.1, bar spacing 7.7.2.3, shrinkage and temperature 24.4.3, A_v,min 7.6.3.1, ε_t 7.3.3.1, no skin)   [NEW FUNCTIONALITY (slab mode); beams identical; saved format: additive memberType / slab / layer s with migration (absent = beam); no new storage key]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`). When re-applying, escape `&` as `&amp;` and `"` as `&quot;`; the text below is un-escaped. Every site is tagged CBSB. This is PR 1 of 2 of engineer decision CB-6. PR 2 adds the minimum thickness (Tables 7.3.1.1 / 9.3.1.1).

### Provisions (ACI 318-19, read in structural_references ACI-318-19-2019.pdf; paraphrased)
| Article | PDF page | Requirement |
|---|---|---|
| 7.6.1.1 | 94 | A_s,min = 0.0018A_g. This edition has no f_y adjustment. |
| 7.6.3.1 | 95 | A_v,min where V_u > φV_c. 7.6.3.3: amount per 9.6.3.4. |
| 7.7.2.3 | 97 | Maximum spacing of the deformed longitudinal reinforcement: the lesser of 3h and 18 in. |
| 7.7.5.1 | 99 | Shear reinforcement, if any, detailed per 9.7.6.2. |
| 7.7.6.1 / 7.7.6.2.1 | 99 | Shrinkage and temperature reinforcement perpendicular to the flexural reinforcement, spacing ≤ the lesser of 5h and 18 in. |
| 24.4.3.2 / 24.4.3.3 | 464 | ρ (gross area) ≥ 0.0018; spacing ≤ the lesser of 5h and 18 in. |
| 7.3.3.1 | 92 | Slabs tension-controlled (Table 21.2.2), i.e. the same ε_t ≥ ε_ty + 0.003 limit as 9.3.3.1. |

### Changes
- **Helpers** (before `function fytDesign(){`):
  - `cbcSlab()` = `S.memberType==='slab'&&S.code==='ACI'`;
  - `cbcBarTxt(L,sep)`: "#5 @ 12.00 in" for a slab layer, else "n#size", "n #size" or "n-#size", as before.
- **State:**
  - `defaultState()` adds `memberType:"beam"` and `slab:{stSize:"",stS:0}`.
  - `mergeState()` keeps a layer's `s` only where it was saved (`...(+L.s>0?{s:+L.s}:{})`), so a beam's layer objects are byte-identical.
  - Migration: `S.memberType=(st.memberType==='slab')?'slab':'beam'`, and `S.slab` is read.
  - For a slab, `bw=12`, `type='rect'`, and each layer gets `n=12/s`.
- **`layerGeom`:** returns `s:L.s` (undefined for beams, so nothing is added to JSON).
- **Input — Section Geometry** (ACI), a "Member type" select:
  - Choosing **One-way slab** sets b = 12 in, the section rectangular and the stirrups off. Each layer becomes bars at s = 12/n, rounded to 1/4 in.
  - In slab mode the panel shows "Strip width, b (per 1 ft strip)" = 12 (read-only), "Slab thickness, h", and a note.
  - Choosing **Beam** sets n = round(n) and removes s.
- **Input — Reinforcement Layers:** in slab mode the first column is "Spacing s (in)" (`data-fkey="lsp<i>"`), and n = 12/s.
- **Input — new section "Shrinkage & Temperature (slab)"** (`inSlabST`, in the Reinforcement input tab): bar size and spacing.
- **Validation:** a blocker when a slab layer has s ≤ 0.
- **`detailing()`:**
  - `dSpace`: clear spacing s − d_b for a slab.
  - New `dSlabS`: the widest layer's s ≤ min(3h, 18).
  - New `dStA`: ρ = A_s,st/(12h) ≥ 0.0018.
  - New `dStS`: s_st ≤ min(5h, 18). With no S&T bars entered, both FAIL.
  - `dAsMin`: for a slab, 0.0018(12)h, "Minimum flexural reinforcement (slab)", ACI 7.6.1.1, against the A_s of the face in tension.
  - `dEpsMin`: ref ACI 7.3.3.1 for a slab.
  - `dSkin`: N/A for a slab with h > 36 in.
  - No-stirrup minimum shear: for a slab, the trigger is φV_c (ACI 7.6.3.1), and the h ≤ 10 in exemption of Table 9.6.3.1 is not used.
  - Crack control: for a slab, s is the spacing entered, and the "only one bar" N/A branch is skipped.
- **Display:**
  - `barXs`: for a slab, bars at s, centred in the strip (drawings).
  - Bar text through `cbcBarTxt` in the Input Echo, the Flexure layer table, the section / elevation / bar schedule drawings, the Report reinforcement and service tables, and the hand-off `bars` text.
  - The Report Inputs table gets a "Member type" row for slabs only.
  - The A_s,min reference in the hand-off (`asReqOut`) is "ACI 318-19 7.6.1.1" for a slab.

### Hand check (slab)
h = 9 in, d = 6.25 in (set), #5 @ 12 in, f′c = 4 ksi, f_y = 60 ksi.

- **Flexure:**
  - A_s = 0.31 in²/ft;
  - a = 0.31(60)/(0.85 × 4 × 12) = 0.456 in;
  - φM_n = 0.9(0.31)(60)(6.25 − 0.228)/12 = 8.40 kip-ft/ft.
- **A_s,min** = 0.0018(12)(9) = 0.194 in², PASS.
- **Bar spacing:** s = 12 ≤ min(27, 18) = 18 in, PASS.
- **V_c**, no stirrups, row (c):
  - λ_s = √(2/1.625) = 1.109, which is capped at 1.0;
  - ρ_w = 0.31/75 = 0.00413;
  - V_c = 8(1)(0.00413)^(1/3)(63.25)(12)(6.25)/1000 = 6.09 kip;
  - φV_c = 4.57 kip.
- **A_v,min (7.6.3.1):** at V_u 3 kip it is N/A. At V_u 5 kip it is required, and with none provided it FAILs.
- **S&T, #4 @ 12:** ρ = 0.20/108 = 0.00185 ≥ 0.0018, PASS; s = 12 ≤ min(45, 18) = 18, PASS.
- **Crack control** (default f_s = 40 ksi, c_c = 2.0 in): s_max = min(15 − 2.5(2.0), 12) = 10 in < 12 in, FAIL.

### Decisions (pending engineer review)
- **A_s,min for a slab** is compared with the A_s of the face in tension for each combination, not the total of both faces. This is conservative.
- **Switching to slab** turns the stirrups off (they can be ticked back) and converts n bars to s = 12/n. Switching back to beam rounds n.
- **Per-foot results** keep the units kip-ft and kip. The notes say "per 1 ft strip".
- **The member type is ACI mode only.** In AASHTO mode a slab is analysed as a 12 in beam with no slab checks, because `cbcSlab()` is false.

### How verified
- **Beams unchanged.** Scratch probe of origin/main (#1498) vs branch, 15 projects (those of CBLW). These are identical:
  - `computeAll()`, `VALIDATION`, `detEnvelope`, `allChecks`, the hand-off message, the Report model and every tab's text;
  - the autosave, apart from the added `memberType:"beam"` and `slab`.

  The input panel differs only by the Member type select (ACI).
- **Tests:** new `tests/smoke/cbc-slab.mjs`, 1400 and 390 px, 0 console errors. The suite's other tests are listed in the PR.

## 2026-11-13 — PR: claude/cbc-min-thickness (PR #1502: https://github.com/mlococo88/All-Structural/pull/1502) (CBMH) — Beam Capacity tab, ACI mode: minimum depth / thickness check, ACI 318-19 Table 9.3.1.1 (beams) and Table 7.3.1.1 (one-way slabs), with the f_y and lightweight modifiers; new inputs span and support condition   [NEW CHECK; every existing result identical; saved format: additive `minh` with migration (absent = not checked); no new storage key]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc. When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. Every site is tagged CBMH. This is PR 2 of 2 of engineer decision CB-6.

### Provisions (ACI 318-19, read in structural_references ACI-318-19-2019.pdf, PDF pages 131 (Table 9.3.1.1, 9.3.1.1.1, 9.3.1.1.2) and 92 (Table 7.3.1.1, 7.3.1.1.1, 7.3.1.1.2); paraphrased)

| Support condition | Beam h_min | Slab h_min |
|---|---|---|
| Simply supported | ℓ/16 | ℓ/20 |
| One end continuous | ℓ/18.5 | ℓ/24 |
| Both ends continuous | ℓ/21 | ℓ/28 |
| Cantilever | ℓ/8 | ℓ/10 |

- **f_y modifier:** where f_y ≠ 60,000 psi, multiply by (0.4 + f_y/100,000).
- **Lightweight modifier:** for lightweight concrete with w_c of 90 to 115 pcf, multiply by the greater of 1.65 − 0.005w_c and 1.09.
- **Scope:** the tables apply to members not supporting, and not attached to, partitions or other construction likely to be damaged by large deflections (9.3.1.1, 7.3.1).

### Changes
- **State:** `defaultState()` adds `minh:{span:0,sup:"simple",wc:0}`. `mergeState()` reads `minh`; absent means span 0, i.e. not checked.
- **Input:** new "Minimum Thickness" section (ACI, Checks input tab, `inMinH`):
  - span ℓ (ft; blank = not checked);
  - support condition;
  - w_c (pcf), shown only for lightweight concrete (λ < 1);
  - a note stating the assumption and the table.
- **`detailing()`**, after `dEpsMin`: `dMinH` ("Minimum beam depth" / "Minimum slab thickness").
  - h_min = (ℓ × 12/k) × f_y factor × lightweight factor, against h.
  - Worked lines: ℓ/k, the modifiers, and h ≥ h_min with the assumption.
  - With no span it is N/A: "Not checked: the span is not entered".
- **`validate()`:** an ACI note gives the min-thickness status and the partitions assumption.
- **No other changes needed:** the check summary, Summary, All Combinations × Limit States (Detailing), Detailing tab and Report pick the row up as the other detailing checks do.

### Hand checks
| Member | Span and support | Calculation | h_min | h | Result |
|---|---|---|---|---|---|
| Slab | 12 ft, simply supported | 144/20 | 7.20 in | 9 in | PASS |
| Slab | 12 ft, simply supported | 144/20 | 7.20 in | 7 in | FAIL |
| Beam | 20 ft, both ends continuous | 240/21 | 11.43 in | 18 in | PASS |
| Beam, f_y 80 ksi | 20 ft, both ends continuous | 11.43 × (0.4 + 0.8) | 13.71 in | — | — |
| Beam | 10 ft cantilever | 120/8 | 15.00 in | — | — |
| Beam, lightweight (λ 0.85), w_c not entered (90 pcf) | 10 ft cantilever | 15.00 × max(1.65 − 0.45, 1.09) = 15.00 × 1.20 | 18.00 in | — | — |
| Beam, lightweight, w_c 110 pcf | 10 ft cantilever | 15.00 × 1.10 | 16.50 in | — | — |

Before: no minimum-thickness check.

### Decisions (pending engineer review)
- **Lightweight concrete without an entered w_c** is taken as w_c = 90 pcf, the end of the 90–115 range that gives the larger factor (1.20). An entered w_c outside 90–115 is taken within that range; above 115 pcf this gives 1.09, which is conservative because the code gives no modifier there.
- **No span entered:** the check reads N/A "not checked" in the check summary, and a Validation note says so. It is not a PASS.
- **The partitions condition** is stated as an assumption on the input, the card and in Validation. Deflections are not calculated.
- **ACI mode only.**

### How verified
- **Probe:** origin/main (#1499) vs branch, 15 projects. These are identical in every project once the new `dMinH` row (N/A, not checked) and its Validation note are removed:
  - `computeAll()`, `VALIDATION`, `allChecks`, `detEnvelope`;
  - the hand-off message;
  - the autosave, apart from the added `minh`.
- **Tests:** new `tests/smoke/cbc-min-thickness.mjs`, 1400 and 390 px, 0 console errors. The suite's other tests are listed in the PR.

## 2026-11-13 — PR: claude/cbc-loads-omit (PR #1505: https://github.com/mlococo88/All-Structural/pull/1505) (CBOM) — Beam Capacity tab, service load cases: ACI 318-19 5.3.2, rows with a variable load left out where that increases |M_u| or |V_u|   [CALCULATION CHANGE (service mode only: more combinations); factored mode and saved factored projects identical; no saved key or format change]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`). When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. Every site is tagged CBOM.

### Engineer decision CB-7 (2026-11-13)
The service-load builder also generates rows with each variable load (L, L_r / S / R, W, E) left out, but only where leaving it out increases |M_u| or |V_u|.
- M and V are checked separately; a row may be generated for either.
- D is always present with its factor.
- Each such row is worked and labelled.
- Duplicates are flagged identical.
- Full-load rows are unchanged.

### Provision
ACI 318-19 5.3.2 (read in structural_references ACI-318-19-2019.pdf, PDF page 65; paraphrased): the effect of one or more loads not acting at the same time is to be investigated.

### Where
In `cbcBuildCombos`, after `sig[key]=r; rows.push(r);` in the row loop:
- **Before:** nothing.
- **After:**
  ```js
        terms.forEach(x=>{
          if(x.k==="D"||zero(x.k)) return;
          const t2=terms.filter(y=>y!==x), s2=a=>t2.reduce((s,y)=>s+y.f*y.s*val(y.k,a),0), M2=s2("M"), V2=s2("V");
          const why=[]; if(Math.abs(M2)>Math.abs(r.Mu)+1e-9) why.push("M"); if(Math.abs(V2)>Math.abs(r.Vu)+1e-9) why.push("V");
          if(!why.length) return;
          const k2=t.eq+"|"+t2.filter(y=>!zero(y.k)).map(y=>y.k+":"+y.f+":"+y.s).join(","), nm=name+", "+lab[x.k]+" omitted";
          if(sig[k2]){ sig[k2].merged.push(nm); return; }
          const o={eq:t.eq,terms:t2,Mu:M2,Vu:V2,Tu:s2("T"),name:nm,merged:[],omit:x.k,why,of:name,full:{Mu:r.Mu,Vu:r.Vu}};
          sig[k2]=o; rows.push(o);
        });
  ```
- **Behaviour:**
  - One load is left out at a time.
  - The new row follows its full row.
  - The same within-equation skipping rule applies: a row with the same loads, factors and signs as an earlier row of the same equation is merged into it ("Stands for").
  - Equal actions across equations are flagged by `sameAs`.
- **Load Combinations tab** (combination card) and **Report** (combination subsection): a note "Omitted (5.3.2): <load> is left out of <full row> …; leaving it out increases |M_u| from a to b (and |V_u| …)".
- **`cbcLdRules()`:** the "Loads left out (5.3.2)" item replaces the earlier statement that 5.3.2 was covered only by the 0.9D equations and the reversal.

### Hand check (mixed signs; Node test and smoke test)
D: M = 5; L: M = −3; W: M = ±2 (reverses); other cases 0; V = 0.

| Full row (M_u) | Omitted row added (M_u) |
|---|---|
| (a) 1.4D = 7.0 | — |
| (b) 1.2D + 1.6L + 0.5Lr = 6 − 4.8 = 1.2 | L omitted: 6.0 |
| (c) 1.2D + 1.6Lr + 1.0L = 3.0 | L omitted: 6.0 |
| (c) 1.2D + 1.6Lr + 0.5W = 7.0 | none (6.0 < 7.0) |
| (c) 1.2D + 1.6Lr − 0.5W = 5.0 | W omitted: 6.0, the same loads as "(c) +1.0L, L omitted", so merged ("Stands for") |
| (d) 1.2D + 1.0W + 1.0L + 0.5Lr = 5.0 | L omitted: 8.0; W omitted (3.0) not added |
| (d) 1.2D − 1.0W + 1.0L + 0.5Lr = 1.0 | W omitted: 3.0; L omitted: 4.0 |
| (e) 1.2D + 1.0E + 1.0L + 0.2S = 3.0 | L omitted: 6.0 |
| (f) 0.9D + 1.0W = 6.5 | none |
| (f) 0.9D − 1.0W = 2.5 | W omitted: 4.5 |
| (g) 0.9D + 1.0E = 4.5 | — |

- 18 rows in all.
- **Governing |M_u|:** before 7.0 (1.4D, tied with (c) +0.5W). After 8.0: "(5.3.1d) 1.2D + 1.0W + 1.0L + 0.5Lr, L omitted" = 1.2D + 1.0W + 0.5Lr = 6 + 2 = 8.0.
- **V checked on its own:** D M 5 V 4, L M 3 V −2. In (5.3.1b), L omitted gives M 6.0 < 10.8 but V 4.8 > 1.6, so the row is added for V only (`why: ["V"]`).
- **Earlier PR's hand check** (D 5/2, L 3/1.2, W ±2/±0.8): three rows are added:
  - (c) −0.5W, W omitted, 6.0 / 2.4;
  - (d) −W, W omitted, 9.0 / 3.6;
  - (f) −W, W omitted, 4.5 / 1.8.

  The governing combination is unchanged: (5.3.1d) +W, 11.00 kip-ft / 4.40 kip.

### Decisions (pending engineer review)
- **One load is left out at a time.** Rows with two relieving loads left out together are not generated. For example, in (5.3.1d) −W with L negative, leaving out both W and L would give 6.0, more than either single omission (3.0, 4.0). That case is lower than the governing 8.0 here, but it is not covered in general.
- **T_u is not used** to decide whether an omitted row is added, as asked: M and V only.
- **Service projects saved since #1494 get the new rows when opened.** This is a result change in service mode only.

### How verified
- **Scratch probe**, origin/main (#1503) vs branch, 9 projects:
  - factored ACI and AASHTO projects, including one with service cases stored but factored mode selected;
  - an AASHTO project with loadMode service;
  - a slab;
  - an old save without combinations;
  - a same-sign service project.

  `computeAll()`, `VALIDATION`, `allChecks`, the hand-off message, the autosave, the Report and every tab are identical, except in the same-sign service project. There the rows are identical (no omitted row is generated) and only the rules note differs.
- **Tests:** `tests/engine/cbc-loads.test.mjs` (7 tests, 2 new) and `tests/smoke/cbc-loads.mjs` (updated rows; new mixed-sign block). The suite's other tests are listed in the PR.

## 2026-11-13 — PR: claude/cbc-omit-subsets (PR #1507: https://github.com/mlococo88/All-Structural/pull/1507) (CBSS) — Beam Capacity tab, service load cases: ACI 318-19 5.3.2 omitted rows for every subset of the variable loads (engineer decision CB-8)   [CALCULATION CHANGE (service mode only: more combinations); factored mode identical; no saved key or format change]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc. When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. The sites are tagged CBSS.

- **Engineer decision (CB-8, answering the CBOM open item):** leave out ALL subsets of the variable loads of a row (any set of L, L_r/S/R, W, E; at most 15 subsets per row). Keep only rows that increase |M_u| or |V_u| over the full row, de-duplicate, and label them e.g. "…, L and W omitted".
- **Provision:** ACI 318-19 5.3.2 (PDF page 65; paraphrased): the effect of one or more loads not acting at the same time is to be investigated.
- **Where:** `cbcBuildCombos`, the CBOM block after `sig[key]=r; rows.push(r);`.
  - Before (CBOM): `terms.forEach(x=>{ if(x.k==="D"||zero(x.k)) return; const t2=terms.filter(y=>y!==x), … })`, one load at a time.
  - After:
    ```js
          const vars=terms.filter(x=>x.k!=="D"&&!zero(x.k)), subs=[];
          for(let m=1;m<(1<<vars.length);m++) subs.push(vars.filter((x,i)=>m&(1<<i)));
          subs.sort((p,q)=>p.length-q.length);
          subs.forEach(om=>{
            const t2=terms.filter(y=>om.indexOf(y)<0), s2=…, M2=s2("M"), V2=s2("V");
            …same increase test (|M| or |V|, each on its own)…
            const ls=om.map(x=>lab[x.k]), oTx=ls.length<3?ls.join(" and "):ls.slice(0,-1).join(", ")+" and "+ls[ls.length-1];
            …key as before; nm=name+", "+oTx+" omitted"; merged where the key exists…
            const o={…,omit:oTx,omitK:om.map(x=>x.k),…};
          });
    ```
  - The notes read "L and W are left out of …".
  - The rules note: "every set of the variable loads of a row … is left out in turn (up to 15 sets per row)".
- **Hand check, the CBOM mixed-sign case** (D M 5, L M −3, W M ±2):
  - New row "(5.3.1d) 1.2D + 1.0W + 1.0L + 0.5Lr, W and L omitted" = 1.2D + 0.5Lr = 6.0 > 5.0.
  - "(5.3.1d) −W, W and L omitted" (also 6.0) has the same loads, so it is merged into that row ("Stands for").
  - 19 rows. The governing row stays 8.0 ("(5.3.1d) +W, L omitted").
- **Hand check, a two-load omission governs:** D M 5, W M 4 (reverses), L M −3, L_r = S = R M −2.
  - (5.3.1d) +W with L_r: 6 + 4 − 3 − 1 = 6.0.
  - L omitted: 9.0. L_r omitted: 7.0. **L and L_r omitted: 10.0, which governs.** Its S and R variants are merged into it.
  - Before (single omissions only), the governing value was 9.0.
- **Earlier hand check** (D 5/2, L 3/1.2, W ±2/±0.8): unchanged (14 rows, governing 11.00 / 4.40).
- **How verified:**
  - **Probe**, origin/main vs branch, 9 projects: factored ACI and AASHTO, an AASHTO project with service mode stored, the V_s cap case with service cases stored, a slab, an old save without combinations, and a same-sign service project.
    - Identical: `computeAll()`, `VALIDATION`, `allChecks`, the hand-off message, the autosave, the Report and every tab.
    - Exception: the same-sign service project. Its rows (names, M_u, V_u) are identical; only the new `omitK` field and the rules note differ.
  - **Tests:** `tests/engine/cbc-loads.test.mjs` (8 tests; 1 new, 1 updated) and `tests/smoke/cbc-loads.mjs` (19 rows in the mixed-sign block).

## 2026-11-13 — PR: claude/cbc-we-strength (PR #1508: https://github.com/mlococo88/All-Structural/pull/1508) (CBWE) — service load cases: W and E labelled strength-level (ASCE 7), with notes   [display only; no computed value, key or format change]

- **Engineer decision (CB-9):** W and E are strength-level (ASCE 7) effects. Label the inputs "strength-level (ASCE 7)", and add a note on the tab and in the Report: the factor 1.0 applies directly, and service-level values must be converted before entry. No calculation change.
- **Where** (Beam Capacity srcdoc; escape as usual):
  - `CBC_LD_NAME`: before `W:"Wind (strength level)",E:"Earthquake (strength level)"`; after `W:"Wind, strength-level (ASCE 7)",E:"Earthquake, strength-level (ASCE 7)"`. These are the labels of the input case table, the Load Combinations tab table and the Report table.
  - `buildSvcLoads` note, item "W and E:". Before: "the strength-level wind and earthquake effects, as given (Table 5.3.1 applies a load factor of 1.0 to each)." After: "strength-level (ASCE 7) wind and earthquake effects: Table 5.3.1 applies a load factor of 1.0 to each directly. Service-level (allowable stress) values must be converted to strength level before entry."
  - `cbcLdRules()` (Load Combinations tab card and Report section), a new first-after-reversal item "W and E: strength-level (ASCE 7) effects, as entered; the load factor 1.0 of Table 5.3.1 applies to them directly. Service-level values must be converted to strength level before entry."
- **Provision:** none changed (ACI 318-19 Table 5.3.1 uses 1.0W and 1.0E).
- **How verified:** probe of origin/main vs branch on 9 projects.
  - Factored and AASHTO projects: identical in every output.
  - Service project: `computeAll()` identical; only the labels and the note text differ on the Load Combinations tab and in the Report.
  - `check-syntax` and `cbc-loads` pass.

## 2026-11-13 — PR: claude/cbc-aashto-size-limit (PR #1509: https://github.com/mlococo88/All-Structural/pull/1509) (CBSA, CBLX) — AASHTO mode: explicit check "Section size limit (AASHTO 5.7.3.3)", V_u ≤ φ(0.25f′c b_v d_v + V_p); note that 5.7.2.6 has no across-width leg spacing limit   [NEW CHECK (can FAIL only where shear fails); shear results identical; no saved key or format change]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc; escape as usual. The sites are tagged CBSA and CBLX.

- **Engineer decisions:**
  - **CB-10:** in AASHTO mode, an explicit check row V_u ≤ φ·0.25f′c·b_v·d_v (+ φV_p where applicable), with its own D/C, worked, in the summary, the all-combinations table and the Report. The failure message says to enlarge the section; stirrups will not help.
  - **CB-11:** an AASHTO note that 5.7.2.6 has no across-width leg spacing limit.
- **Provision:** AASHTO LRFD 10th Ed. 5.7.3.3 (read in `AASHTO LRFD 10th Edition (Chapter 5-6).pdf`; paraphrased). V_n is the lesser of V_c + V_s + V_p and 0.25f′c b_v d_v + V_p (Eq. 5.7.3.3-2). This tool designs nonprestressed members, so V_p = 0.
- **Where:**
  - **`computeAll`, `szA`.** Before: ACI only. After: AASHTO adds `{lim:sh.phi*sh.Vlim, aashto:true, dcr:|V_u|/lim}`. `sh.Vlim` (= 0.25f′c b_v d_v, with the f′c the shear check uses) is unchanged.
  - **`allChecks`.** Before: `if(S.code==='ACI'){ …22.5.1.2… }`. After: an `else` adds "Section size limit (AASHTO 5.7.3.3)", ref "AASHTO Eq. 5.7.3.3-2", id `szA`.
  - **Summary matrix.** The "D/C Size limit" column now shows in both codes; the `S.code==='ACI'` condition is removed from the header and the cell.
  - **`cbcResultRows`.** The ref follows the code.
  - **Shear tab.** New `cbcSzWorkA(b,r,sh)` at the end of the AASHTO steps: V_u ≤ φ(0.25f′c b_v d_v + V_p), the values, the limit, the DCR, PASS / FAIL. The failure text: "the section is too small for this shear: enlarge b_v or d_v, or raise f′c. More transverse reinforcement will not help".
  - **Report.** `cbcRptShear`, AASHTO branch, gets a "Section size limit" topic with steps `szLim` and `szDC`. The keys `sh<ci>/szDC` were already mapped for `szA`.
  - **`validate`, CBLX.** In AASHTO mode, the note "AASHTO 5.7.2.6 has no across-width leg spacing limit; ACI Table 9.7.6.2.2 is not applied."
- **Why the check can FAIL only where shear fails:** φV_n = φ min(V_c + V_s, V_n,max) ≤ φV_n,max. So the size D/C ≤ the shear D/C, and the row's worst D/C is unchanged.
- **Hand check:** AASHTO, b_v = 10 in, f′c = 4 ksi, d_v = 15.19 in (tool), #5 four legs at 3 in.
  - 0.25(4)(10)(15.19) = 151.88 kip. Limit = 0.9(151.88) = 136.69 kip.
  - V_u 160: D/C 1.171, FAIL. Here V_n,max governs V_n, so the shear D/C is also 1.171.
  - V_u 40: D/C 0.293.
  - b_v 12, d_v 18.26 in: limit 0.9(0.25)(4)(12)(18.26) = 197.18 kip.
- **How verified:**
  - **Probe** of origin/main vs branch, 9 projects (3 AASHTO). `computeAll()` without the AASHTO `szA`, `VALIDATION` without the new note, `allChecks` without the new row, the hand-off message and the autosave are identical in all of them.
  - **Tests:** `tests/smoke/cbc-shear-limit.mjs` now checks the AASHTO row, column, card, Report and note (before, it asserted that no row existed). Also passing: `check-syntax`, `decimal-entry --tool cbc,cbc2`, `phone-layout --tool cbc`, `project-library --tool cbc` and `cbc-leg-width`.

## 2026-11-13 — PR: claude/cbc-slab-width (PR #1511: https://github.com/mlococo88/All-Structural/pull/1511) (CBSW) — Beam Capacity tab, ACI mode, one-way slab: width basis "Per 1 ft strip (b = 12 in)" (default, as before) or "Actual width b"   [NEW OPTION (slab mode); same equations with b in place of 12 in; strip slabs and beams compute identically; saved format: additive `slab.bMode` / `slab.b` with migration (absent = 12 in strip); no new storage key]

The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`). When re-applying, escape `&` as `&amp;` and `"` as `&quot;` (and `>` stays `&gt;` where the line already has it); the text below is un-escaped. Every site is tagged CBSW. Engineer request (2026-11-13): "For the concrete beam, when slab is selected, I want an option to enter the actual width, not just a 12 in strip."

### What the option does
- **Strip (default):** unchanged. b = 12 in (read-only), each layer n = 12/s bars (fractional), every action and result per 1 ft.
- **Actual width b:** the section is b wide (`S.sec.bw = S.slab.b`, rectangular). Bars are still entered as size and spacing. Each layer has **n = floor(b/s)** bars, so A_s = n·A_bar. Every action entered (M_u, V_u, T_u, service cases, crack-control service moments) and every result is for the full width b. Shear uses b_w = b.
- **Width-dependent results** (follow b through the existing equations): A_s; a, c, φM_n (C_c = 0.85f′c·b·a); V_c (b_w = b; ρ_w = A_s/(b d) is the same as the strip's when b/s is whole); A_s,min = 0.0018·b·h (7.6.1.1); the A_v,min trigger φV_c (7.6.3.1).
- **Not width-dependent** (unchanged): bar spacing ≤ min(3h, 18 in) (7.7.2.3); crack control s (24.3.2, the spacing entered); clear spacing s − d_b (25.2.1); shrinkage and temperature ρ = A_bar/(s_st h) and s_st ≤ min(5h, 18 in) (24.4.3.2, 24.4.3.3). The S&T bars run across the width, so their ratio is per ft of length along the span whatever b is. Also unchanged: minimum thickness (Table 7.3.1.1) and ε_t (7.3.3.1).

### Changes
- **Helpers** (after `function cbcSlab(){`, anchor `CBSW (2026-11-13, engineer request): one-way slab width basis`):
  - `cbcSlabAct()` = `cbcSlab()&&!!S.slab&&S.slab.bMode==='actual'`.
  - `cbcSlabN(s)`: actual → `Math.floor(b/s+1e-9)` (0 when b ≤ 0); strip → `12/s`.
  - `cbcSlabSync()`: slab only. `S.sec.bw = actual ? (S.slab.b ?? 12) : 12`, `S.sec.type='rect'`, and every layer with s > 0 gets `L.n = cbcSlabN(L.s)`.
  - `cbcSlabPer()`: "for b = 48.00 in (actual width)" or "per 1 ft strip (b = 12 in)".
- **`cbcBarTxt`.**
  - Before: `if(cbcSlab()&&L&&L.s>0) return "#"+L.size+" @ "+fmt(L.s)+…`
  - After: `if(cbcSlab()&&L&&L.s>0) return (cbcSlabAct()?L.n+(sep||"#"):"#")+L.size+" @ "+fmt(L.s)+…`
  - Actual width gives "4 #5 @ 12.00 in" (hand-off), "4-#5 @ 12"" (drawings). The strip text is unchanged.
- **`mergeState()` (§5 migration).**
  - Before:
    ```
    S.slab={stSize:String((st.slab&&st.slab.stSize)||""),stS:+(st.slab&&st.slab.stS)||0};
    if(S.memberType==='slab'){ S.sec.bw=12; S.sec.type='rect'; S.layers.forEach(L=>{ if(!(L.s>0)) L.s=Math.round(12/L.n*4)/4||12; L.n=12/L.s; }); }
    ```
  - After:
    ```
    S.slab={stSize:String((st.slab&&st.slab.stSize)||""),stS:+(st.slab&&st.slab.stS)||0,
      ...(st.slab&&st.slab.bMode==='actual'?{bMode:'actual'}:{}),...(st.slab&&st.slab.b!=null&&st.slab.b!==''&&isFinite(+st.slab.b)?{b:+st.slab.b}:{})};
    if(S.memberType==='slab'){ S.layers.forEach(L=>{ if(!(L.s>0)) L.s=Math.round(12/L.n*4)/4||12; }); cbcSlabSync(); }
    ```
  - `bMode` and `b` are written only once the option has been used. A project saved before (or a strip slab, or a beam) has neither, so it opens as the 12 in strip and its autosave stays byte-identical. `defaultState()` is unchanged.
- **Input, Section Geometry (slab):**
  - The member type option reads "One-way slab" (was "One-way slab (per 1 ft strip)").
  - New select "Slab width basis" (`data-fkey="slabBMode"`): "Per 1 ft strip (b = 12 in)" / "Actual width b". Choosing actual sets `S.slab.bMode='actual'` (b = 12 in the first time). Choosing strip deletes `bMode` (`slab.b` is kept for a later switch back). Both call `cbcSlabSync()`.
  - Actual: "Slab width, b (actual)" (`data-fkey="bw"`, in, editable) sets `S.slab.b` then `cbcSlabSync()`. Strip: the read-only 12 in row as before.
  - Actual: its own note (n = floor(b/s), every result for the full width, b_w = b, what is not width-dependent). Strip: the note as before.
  - Beam → slab also calls `cbcSlabSync()` after the existing 12/n conversion.
- **Input, Reinforcement Layers:** the spacing setter, before `L.n=v>0?12/v:0`, after `L.n=cbcSlabN(v)`.
- **Input, Load Combinations** (factored and service): a slab note "One-way slab: enter the actions per 1 ft strip (b = 12 in)." or "… for b = 48.00 in (actual width) (the whole width b, not per foot)."
- **Input, Crack control:** the service moment labels get ", for b" (actual width only).
- **`validate()`:**
  - Blocker (actual width) when a layer's s > b: "Slab width b = … in is less than a layer's bar spacing s: no bar would be counted (n = floor(b/s) = 0). Enter b at least s."
  - Note (actual width): n = floor(b/s) per layer, worked ("layer 1: floor(48.00/12.00) = 4").
- **`detailing()`, `dAsMin` (slab).**
  - Before: `const Ag=12*h, AsS=0.0018*Ag;` with the line `0.0018(12)(h)= … in² per ft`.
  - After: `const sAc=cbcSlabAct(), Ag=(sAc?bw:12)*h, AsS=0.0018*Ag;`. Actual width: `A_s,min=0.0018A_g=0.0018 b h`, `0.0018(48.00)(9.00)=0.778 in² for b=48.00 in`, "A_g of the actual width b = 48.00 in". Strip: as before.
- **`dStA` note** (actual width only): "… per ft of length along the span (these bars run across the width, so the ratio does not depend on b = … in)". The value is unchanged.
- **Flexure worked line `C_c`**, on screen (`workFlexure`) and in the Report (`cbcRptFlex`, step `Cc`). For a slab (either basis), b is substituted.
  - On screen, before: `C_c = 0.85 f'_c b a = 18.60 kip`. After: `C_c = 0.85 f'_c b a = 0.85(4.00)(12.00)(0.46) = 18.60 kip`.
  - Report sub, before: `0.85(4.00)\,b\,(0.46)`. After: `0.85(4.00)(12.00)(0.46)`.
  - Beams are unchanged.
- **`barXs(n,db,s)`:**
  - A third argument s, the slab spacing; all five callers pass `L.s` / `Lr.s`.
  - Slab: `sp = s>0 ? s : 12/n`. With the actual width, exactly n bars are drawn, centred at s. The strip is as before, since s = 12/n there.
- **Bars columns** (Input Echo, Report Reinforcement table, Drawings bar schedule): actual width "4 @ 12.00 in"; strip "@ 12.00 in" as before.
- **Width basis stated:**
  - check summary panel, first line (class `cbdBasis`): "One-way slab: results per 1 ft strip (b = 12 in)." / "… for b = 48.00 in (actual width).";
  - Report Inputs "Member type" row (actual: "One-way slab, actual width b = 48.00 in: A_s, actions and results for the full width b; bars per layer n = floor(b/s)");
  - Report "Summary of results" note, which starts "One-way slab: every result …".
- **Hand-off** (`derive()`, unchanged code): `b_w = S.sec.bw` and `as`/`as_pos`/`as_neg` = A_s of the same section. The ASD tab gets b_w 48 in with A_s 1.24 in² (actual) or 12 in with 0.31 in² (strip): always the same width. Development & Splice reads `asReq` (A_s,req/A_s,prov is a ratio, width-free) and `bars` ("4 #5 @ 12.00 in").

### Hand check (the CBSB slab: h 9 in, d 6.25 in (set), #5 @ 12 in, f′c 4 ksi, f_y 60 ksi)

| | Strip, b = 12 in (before = after) | Actual, b = 48 in (new) |
|---|---|---|
| n | 12/12 = 1 | floor(48/12) = 4 |
| A_s | 0.31 in² | 4(0.31) = 1.24 in² |
| a = A_s f_y/(0.85 f′c b) | 18.6/40.8 = 0.4559 in | 74.4/163.2 = 0.4559 in |
| C_c = 0.85 f′c b a | 0.85(4)(12)(0.4559) = 18.60 kip | 0.85(4)(48)(0.4559) = 74.40 kip |
| φM_n = 0.9 A_s f_y (d − a/2)/12 | 0.9(0.31)(60)(6.0221)/12 = 8.401 kip-ft | 0.9(1.24)(60)(6.0221)/12 = 33.603 kip-ft = 4 × 8.401 |
| ρ_w = A_s/(b d) | 0.31/75 = 0.004133 | 1.24/300 = 0.004133 |
| V_c = 8λ_s λ ρ_w^(1/3) √f′c b d | 6.09 kip | 24.36 kip (= 4×) |
| φV_c | 4.57 kip | 18.27 kip |
| A_s,min = 0.0018 b h | 0.194 in² | 0.0018(48)(9) = 0.778 in² |
| s ≤ min(3h, 18) | 12 ≤ 18 | 12 ≤ 18 (same) |
| S&T #4 @ 12: ρ = 0.20/(12 × 9) | 0.00185 | 0.00185 (same) |
| Crack control s_max (f_s 40, c_c 2) | 10 < 12, FAIL | the same |

b = 50 in, same bars: n = floor(50/12) = floor(4.17) = 4, A_s = 1.24 in², a = 74.4/(0.85 × 4 × 50) = 0.4376 in, φM_n = 0.9(1.24)(60)(6.25 − 0.2188)/12 = 33.654 kip-ft. b = 10 in < s: an input error.

### Decisions (pending engineer review)
- **Bars counted in the actual width: n = floor(b/s)**, rounded down, so a part bar at the edges is not counted. This is conservative for φM_n, φV_c (smaller ρ_w) and the A_s,min check. It matches a layout with the end bars at least s/2 from each edge. An exact multiple (48/12) gives the same A_s as A_bar·b/s. An alternative, if the engineer prefers it: n = b/s, unrounded (A_s = A_bar·b/s).
- **b < s** is an input error (no bar counted), not a single bar.
- **Shrinkage and temperature** keeps its own basis: per ft of length along the span, independent of b.
- **The width basis is ACI mode only**, like the member type. In AASHTO mode a slab saved with an actual width is analysed as a beam b wide with n = floor(b/s) bars (`cbcSlab()` false), as the strip slab is analysed as a 12 in beam there.
- **Display changes for existing strip slabs** (results identical): the member type option text, the check summary basis line, the Loads note, the Summary of results note and the C_c line with b substituted.

### How verified
- **Probe:** origin/main vs branch, 10 projects (default beam; factored beam; T-beam in negative bending with torsion; AASHTO beam; service-load beam with min thickness; strip slabs: the #1499 hand check, two layers with S&T and min thickness, service loads with calculated f_s, a slab without saved s; a slab in AASHTO mode).
  - Identical in every project: the autosave (byte for byte), `computeAll()`, `VALIDATION`, `detEnvelope()`, `allChecks()`, the hand-off message, and every output tab's text except Flexure.
  - The differences are display only, in slab projects: the C_c line with b, the basis lines in the check summary and the Report, and the input panel text. In beam projects only the member type option text differs.
- **Tests:** `tests/smoke/cbc-slab.mjs` extended (actual width b = 48 and 50, b < s, hand-off to ASD and Development & Splice, labels, Report, save and reopen, back to the strip), 1400 and 390 px, 0 console errors. The suite's other tests are listed in the PR.


## 2026-11-13 — PR: claude/cb-input-widths (PR #1515: https://github.com/mlococo88/All-Structural/pull/1515) (CBIF) — Beam Capacity and Development & Splice tabs: no input select cut off (layer table Size / Face, long selects)   [display only; no computed value, saved key or format change]

Engineer report (screenshot, laptop about 1500 px wide): in Beam Capacity, Reinforcement, "4. Reinforcement layers", the Size select showed only "#" and the Face select "Te". Every site is tagged CBIF. The file uses CRLF line endings; keep them. Beam Capacity code is in the `#suite-frame-capacity` srcdoc and Development & Splice code in the `#suite-frame-dev` srcdoc: when re-applying, escape `"` as `&quot;` and `&` as `&amp;` (the text below is un-escaped).

### What was cut off (origin/main, measured by tests/smoke/cbc-input-fit.mjs)
| Field | 1400 px | 1500 px | 1920 px | 390 px |
|---|---|---|---|---|
| Layer table Size (`ls0`, `ls1`), "#11" needs 17 px of text | 3–4 px | 4–5 px | 13 px | 4–5 px |
| Layer table Face (`lf0`, `lf1`), "Comp" needs 34 px | 10–11 px | 11–12 px | 23–24 px | 10–11 px |
| Exposure (`expo`), "Exposed to earth/weather (#6+)" 192 px | 167 | 177 | fits | 172 |
| Torsion type (`tkind`), "Equilibrium (cannot redistribute)" 192 px | 167 | 177 | fits | 172 |
| Loads (`ldMode`), "Service load cases (the tool builds the combinations)" 317 px | 167 | 177 | 260 | 172 |
| Development & Splice ψo (`hookLoc`), 411 px of text | 208 | 165 | 252 | 151 |
| Development & Splice ψe (`epoxy`), "Uncoated / black bar (1.0)" 154 px | fits | fits | fits | 151 |

ASD Beam Calcs: nothing cut off. No number or text input was cut off.

Cause: in the layer table every control has `width:100%`, so the table's automatic layout gave the two selects almost nothing and the spacing / bars and d columns the rest. In a `.fRow`, a select could shrink (`flex:0 1 auto; max-width:60%`) when its label was long.

### Changes
- **Layer table CSS** (Beam Capacity, after `table.lyrT td.x{width:22px;text-align:center}`):
  - Before: none.
  - After: `table.lyrT td:nth-child(2) input,table.lyrT td:nth-child(6) input{min-width:46px}`, `table.lyrT td:nth-child(3) select{min-width:50px}`, `table.lyrT td:nth-child(4) select{min-width:68px}`. The spacing / bars and d columns take what is left (they were oversized). The face labels stay "Tens" / "Comp".
- **`.fRow` selects** (Beam Capacity, after `.fRow.chk input{margin-right:0}`, anchor `CBIF (2026-11-13, engineer: selects cut off): a select keeps its natural width`):
  - Before: `.fRow select{width:auto;max-width:60%}`, `.fRow input,.fRow select,.fRow textarea{flex:0 1 auto;min-width:0}`, `.fRow>select:last-child{margin-right:42px}`.
  - After (added, later in the sheet): `.fRow:has(>select){flex-wrap:wrap;row-gap:0}`, `.fRow:has(>select)>label{flex:1 1 0;min-width:calc(40% - 50px)}`, `.fRow>select{flex:0 0 auto;max-width:100%;margin-left:auto}`, `.fRow>select:last-child{margin-right:0}`, `.fRow:has(>select:last-child)::after{content:"";flex:0 0 34px;height:0}`.
  - Effect: a select up to 60% of the row stays beside its label with its right edge where it was (the 34 px spacer + 8 px gap = the old 42 px margin). A wider select goes under its label, right-aligned, up to the full row.
- **Loads option label** (`ldMode`, anchor `o=>o==="service"?"Service load cases`): before "Service load cases (the tool builds the combinations)", after "Service load cases (combinations built)". The value `service` is unchanged.
- **Development & Splice ψo** (`hookLoc`, anchor `<select id="hookLoc"`):
  - The field gets class `rbSelWide` (the select spans the row under its label).
  - The 1.0 option text, before: `Inside column/wall core w/ side cover ≥2.5", or side cover ≥6db (1.0)`; after: `In core, side cover ≥2.5" or ≥6db (1.0)`. The full wording is in the select's `title`: `1.0: anchored inside a column or wall core with side cover ≥2.5", or side cover ≥6d_b (ACI 318-19 Table 25.4.3.2). 1.25: other.`. The value `1.0` and ψo are unchanged.
- **Development & Splice CSS** (after `.field select{max-width:100%; min-width:0;}`): `.field.rbSelWide>select{grid-column:1/-1; justify-self:stretch;}`; at 600 px and below, a field with a select puts the select under its label at full width (`.field:has(>select){grid-template-columns:minmax(0,1fr)}`), as the title block does on a phone (CBTH).

### Check case
No computed value changes. Layer table at 1500 px, slab, T1 #11 / C2 #10: before "#" and "Te" / "Cc"; after "#11 Tens" and "#10 Comp" in full. The engineer's slab (#5 @ 4 in, Set d 6.25 in): A_s = 0.93 in²/ft, φM_n = 23.29 kip-ft/ft, before and after.

### How verified
- **New test** `tests/smoke/cbc-input-fit.mjs`: at 1400, 1500, 1920 and 390 px, in Beam Capacity (beam and slab, every input tab and every output tab), ASD Beam Calcs and Development & Splice (every input tab), each visible select / number / text input is measured. The text of its selected option or value, in its own font, must fit the content box (less the native arrow of a select), and scrollWidth must not exceed clientWidth. Before: 12 failures (the fields above). After: all pass.
- **Results identical:** origin/main vs branch, 8 projects (default; beam; T-beam in negative bending with torsion; AASHTO beam; strip slab without S&T; strip slab with S&T and top bars; actual-width slab; the engineer's slab). The autosave, `CC`, `VALIDATION`, `allChecks()`, every output tab's text, the Report text, the ASD state and the Development & Splice hand-off are all identical.
- Screenshots: layer table and input tabs before and after, at 1400, 1500, 1920 and 390 px.

## 2026-11-13 — PR: claude/cb-nocap-chip (PR #1517: https://github.com/mlococo88/All-Structural/pull/1517) (CBBS) — Beam Capacity header chip: "NO CAPACITY" only for a strength check with no capacity; a layer with no valid bar size is an input error naming the layer   [display / validation only; no computed value, PASS / FAIL, saved key or format change]

Engineer report (screenshot): a one-way slab, layer T1 at s = 4 in, Set d 6.25 in. The Size select read "#", the header chip read "NO CAPACITY ✗", and the check list showed "(provided = 0) FAIL" and "D/C ≫1 FAIL". Every site is tagged CBBS. The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`); escape `"` as `&quot;` and `&` as `&amp;` when re-applying (the text below is un-escaped).

### Root cause (reproduced)
- **The bar size was not lost.** The model keeps the layer's size, #5 in the reproduction (`S.layers[0].size === '5'`, select value "5"). The select was only too narrow to show "#5" (fixed in CBIF, #1515). Neither the beam → slab switch (CBSB, 12/n → s) nor the width basis (CBSW) touches the size, and `mergeState` opens a blank saved size as #5 (unchanged).
- **Why the chip said NO CAPACITY:** no shrinkage and temperature bars were entered (section 5 "None entered", spacing 0). The S&T spacing check then has provided s = ∞ (`dStS`, have = `Infinity`), so its D/C is ∞. `updateStatusChip()` called any infinite D/C "NO CAPACITY", although the flexural capacity was there: A_s = 0.93 in²/ft, φM_n = 23.29 kip-ft/ft.
- The S&T ratio check (`dStA`, provided 0) and the S&T spacing check FAIL. That is the CBSB engineer decision ("Blank = none entered: the check FAILs") and is unchanged.
- **"No tension reinforcement for negative moment"** on the Section Flexure card is correct: the slab has a bottom layer only.
- **Related, found in testing:** a check with provided = 0 (D/C = need/1e-12, shown "≫1 (provided = 0)" since CBAZ) put its huge finite D/C into the chip, e.g. "DCR 172800000000.00 ✗" (a slab with no top bars under a negative M_u).
- **Separate robustness bug:** a layer size that is not a bar (only from an edited or imported file, e.g. `"99"`) threw in `layerGeom` (`REBAR[L.size].d` of undefined). The page stopped with a console error.

### Changes
- **`updateStatusChip()`** (anchor `let worst=0, anyFail=false, unbounded=false;`):
  - Before:
    ```
    checks.forEach(c=>{ if(c.na) return; …
      if(c.dcr!=null&&!isFinite(c.dcr)){ unbounded=true; anyFail=true; }
      else if(isFinite(c.dcr)&&c.dcr>worst) worst=c.dcr; });
    …
    chip.textContent=unbounded?"NO CAPACITY ✗":("DCR "+fmt(worst)+(anyFail?" ✗":" ✓"));
    chip.title=(anyFail?"At least one check is not satisfied":"All checks satisfied")+" — click for the Summary dashboard.";
    ```
  - After:
    ```
    const detInf=[];
    checks.forEach(c=>{ if(c.na) return; …
      if(c.have0){ detInf.push(c.label); anyFail=true; return; }
      if(c.dcr!=null&&!isFinite(c.dcr)){ if(c.tab==="tabDetail") detInf.push(c.label); else unbounded=true; anyFail=true; }
      else if(isFinite(c.dcr)&&c.dcr>worst) worst=c.dcr; });
    …
    chip.textContent=unbounded?"NO CAPACITY ✗":(detInf.length?"DCR ≫1 ✗":("DCR "+fmt(worst)+(anyFail?" ✗":" ✓")));
    chip.title=(…)+(detInf.length?" (provided = 0 or not entered: "+detInf.join("; ")+")":"")+" — click for the Summary dashboard.";
    ```
  - "NO CAPACITY" is kept for an unbounded strength D/C (flexure, shear, torsion; e.g. torsion with no stirrups) and for an infinite combination worst.
- **`layerGeom()`** (anchor `const db=REBAR[L.size].d, As=L.n*REBAR[L.size].a;`): after, `const Rb=REBAR[L.size]||{d:0,a:0}, db=Rb.d, As=L.n*Rb.a;`. A valid size gives identical values.
- **New `cbcBarSizeErrs()`** (before `function cbcLamOk(){`): for each layer whose `REBAR[L.size]` is undefined, `['ls'+i,'Layer '+side+(i+1)+': choose a bar size (Reinforcement, 4. Reinforcement layers).']` (side T / C as in the layer table).
  - It is pushed as a `validate()` blocker (code "Reinforcement", after "At least one reinforcement layer is required.").
  - It is pushed into `cbcInputErrs()`, which outlines the layer's Size select and puts the message under the table.
- **`validate()` A_ℓ warning** (anchor `const flexTot=S.layers.reduce(`): `REBAR[L.size]?REBAR[L.size].a:0` (no throw).
- **CSS:** `#inputPanel input.cbcInErr` → `#inputPanel input.cbcInErr,#inputPanel select.cbcInErr`.

### Check case (the engineer's slab: h 8 in, #5 @ 4 in, d 6.25 in set, f′c 4 ksi, f_y 60 ksi, actions 0, no S&T)
- A_s = (12/4)(0.31) = 0.93 in²/ft; a = 0.93(60)/(0.85 × 4 × 12) = 1.368 in; φM_n = 0.9(0.93)(60)(6.25 − 0.684)/12 = 23.29 kip-ft/ft. Before = after.
- S&T ratio 0 < 0.0018 FAIL and spacing ∞ > 18 in FAIL. Before = after.
- Chip, before: "NO CAPACITY ✗". After: "DCR ≫1 ✗", tooltip "(provided = 0 or not entered: Shrinkage and temperature reinforcement ratio; Shrinkage and temperature bar spacing)".
- With S&T #4 @ 12 entered: "DCR 1.00 ✓" (before = after).
- Same slab with M_u = −3 kip-ft: A_s,min FAILs with A_s = 0. Chip, before "DCR 172800000000.00 ✗", after "DCR ≫1 ✗".
- Beam 14 × 24 with torsion (T_u 15 kip-ft) and no stirrups: "NO CAPACITY ✗", before = after.
- Imported size "99": before, a page error (no output). After, "INPUT INVALID" and "Layer T1: choose a bar size …"; choosing #6 gives A_s = 1.32 in²/ft.

### How verified
- **New test** `tests/smoke/cbc-bar-size.mjs` (the cases above, at 1400 and 390 px, 0 console errors).
- **Identity probe:** origin/main vs branch, 8 projects. The autosave, `CC`, `VALIDATION`, `allChecks()`, every output tab's text, the Report text and the hand-offs are identical. Only the chip text changes: "NO CAPACITY ✗" → "DCR ≫1 ✗" in the two slabs without S&T bars.

### Open items
- A blank saved layer size opens as #5 (`mergeState`, `String(L.size||'5')`, unchanged: saved data). Making it an input error instead would change how such a file opens: engineer decision.
- `S.stir.size` (and other single sizes) not in the bar table would still throw. This is only possible from a hand-edited file and is not changed here.

## 2026-11-13 — PR: claude/cb-slab-st-drawings (PR #1519: https://github.com/mlococo88/All-Structural/pull/1519) (CBTS) — Beam Capacity, one-way slab: the shrinkage and temperature bars drawn on the sketches, the 3-D view, the Report overview and the drawing sheets / DXF   [display / drawings only; no computed value, saved key or format change; beams and slabs without T&S bars draw byte-identically]

Engineer: "The transverse bars are not shown on the sketches and plans either." Every site is tagged CBTS. The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`); escape `"` as `&quot;` and `&` as `&amp;` when re-applying (the text below is un-escaped).

### Placement (decision, stated on the drawings)
- The T&S bars (Reinforcement input 5: `S.slab.stSize` at `S.slab.stS`, perpendicular to the flexural bars, ACI 318-19 7.6.4.1, 7.7.6.1) are drawn directly **inside the outermost bottom (positive-moment tension face) flexural layer, resting on it**: bar centre at `yTop(main) − d_b,main/2 − d_b,T&S/2` from the top.
- If the slab has no bottom layer, they are drawn **under the outermost top layer** (`yTop + d_b,main/2 + d_b,T&S/2`).
- They run across the width between the clear covers (x = ±(b/2 − c_c)). This follows the usual practice of the main bars outermost.
- `layerGeom()` (d = cover + stirrup + d_b/2 from the face) is **not changed**, so d and every result are unchanged.

### Changes
- **New `cbcStBars()`** (before `function svgSection(neg){`). It returns `{size, db, s, yTop, up, ref, x0, x1, txt:'#4 @ 12.00 in T&S (transverse)', where}`, or `null` when not a slab (ACI one-way slab mode) or when none are entered. Every drawing change below runs only when it is not null.
- **`svgSection()`** (Input Echo schematic, Visuals, Report overview, Flexure tab): after the bars and before the skin bars, a line across the width at the T&S bar's y (stroke `#0E7490`, width d_b to scale), labelled "#4 @ 12.00 in T&S (transverse)" above it (or below it, under top bars).
- **New `svgSlabStElev()`** and **`svgElevation()`**:
  - A slab with T&S bars and no stirrups (before: no elevation, "No stirrups are specified …") gets an elevation along the span. It shows the flexural layers as lines and the T&S bars as circles at s_st, with h and s_st dimensioned and a label.
  - A slab with stirrups: the T&S circles are added to the stirrup elevation.
- **Captions:**
  - Input Echo: "Slab elevation along the span: shrinkage and temperature bars (transverse) at their spacing, inside the main bars." (beams: as before).
  - Visuals: "One-way slab elevation along the span: #4 @ 12.00 in T&S (transverse), resting on the bottom bars (inside them) (placement for the drawing; the flexural bars stay outermost, so d is unchanged). Checked on the Detailing tab (ACI 24.4.3.2, 24.4.3.3)."
- **Report overview** (`cbcOvFigs`, `cbmOvSection`): `F.st` is added. A slab with T&S bars and no stirrups gets the elevation figure with a slab caption (before: the note "no stirrups … no stirrup layout to draw").
- **3-D view** (`cbc3DScene`): T&S bars as cylinders across the width at s_st along the length, inside the main bars, in the transverse group.
- **Drawing sheets / DXF** (`cbdwBuild`):
  - Sheet 1, section: the T&S bar along the cut, true size (`barPath`, layer REBAR), with the callout "#4 @ 12" T&S (TRANSVERSE), ON THE BOTTOM BARS" / "ACI 318-19 7.6.4.1, 24.4.3; PLACED INSIDE THE MAIN BARS (d UNCHANGED)".
  - Sheet 2, elevation: the T&S bars cut (circles) at s_st, the callout "… (CUT)", and the first spacing dimensioned "<> T&S".
  - Sheet 3, bar schedule: row `TS | #4 | @ 12" | SHRINKAGE & TEMPERATURE (TRANSVERSE), ON THE BOTTOM BARS | STRAIGHT (LENGTH BY WIDTH) | 0.20 /FT`.
  - The app has no plan view.

### Check case (slab h 9 in, #5 @ 12 in bottom, c_c 0.75 in, no stirrups, T&S #4 @ 12 in)
- Main bar: yTop = 9 − 0.75 − 0.625/2 = 7.9375 in, so d = 7.9375 in. With and without T&S entered: the same d, A_s 0.31 in²/ft and φM_n.
- T&S centre: 7.9375 − 0.3125 − 0.25 = 7.375 in from the top (1.625 in above the bottom), across x = ±(6 − 0.75) = ±5.25 in.
- Bar schedule A_s: 0.20 × 12/12 = 0.20 in²/ft.

### How verified
- **New test** `tests/smoke/cbc-slab-st-drawings.mjs` (1400 and 390 px, 0 console errors). It checks the position, d unchanged, every sketch, the 3-D count, the DXF texts and schedule row, the top-bars-only case and the Report.
- **Byte-identical drawings:** origin/main vs branch with the drawings compared, for 6 projects without T&S bars (default; beam; T-beam -M with torsion; AASHTO beam; strip slab without T&S; the engineer's slab #5 @ 4 in). The SVG section and elevation, the innerHTML of every output tab, the DXF text (`SharedDxf.write`), the sheet SVGs, the Report text, `CC` and the autosave were all compared.
- `dxf-print-sheets --tool cbc`.
- Beam-mode audit: the stirrups are drawn on the section sketch, the stirrup elevation, the 3-D view, the DXF section and elevation, and the bar schedule (no gap).

### Open items
- Skin bars (CBM3d) are not in the 3-D view or the SVG elevation (they are in the section sketch and the DXF section and elevation). Not changed.
- The ASD Beam Calcs Section figure is a transformed-section / stress-block figure from the total A_s (no bar detailing), so T&S bars are not drawn there.

## 2026-11-13 — PR: claude/cb-blank-size (PR #1520: https://github.com/mlococo88/All-Structural/pull/1520) (CBBZ) — Beam Capacity: a blank bar size in a saved or imported file is an input error (no silent #5); stirrup, skin and S&T sizes that are not bars are input errors (engineer decision CB-15)   [validation only; no computed value, saved key or format change; only files with a blank or unknown size open differently]

Engineer decision CB-15, which follows CBBS (#1517). Every site is tagged CBBZ. The file uses CRLF line endings; keep them. All code is in the Beam Capacity srcdoc (`#suite-frame-capacity`); escape `"` as `&quot;` and `&` as `&amp;` when re-applying (the text below is un-escaped).

### Bar-size selects and their blank / unknown handling (origin/main)
| Select (data-fkey) | Blank in a saved file | Unknown size (e.g. "99") |
|---|---|---|
| Layer Size (`ls<i>`) | **silently #5** (`mergeState`: `String(L.size||'5')`); also a layer saved with no size | input error (CBBS) |
| Stirrup bar size (`ss`), stirrups present | **page error** (`stirDia`: `REBAR[''].d`) | **page error** |
| Shrinkage and temperature (`stSz`) | "None entered" (the select's own choice; the S&T checks FAIL, CBSB decision) | **silently "none"** (`stOn` false) |
| Skin bars (`skz`) | "None" (the select's own choice) | **silently "none"** |

The only select whose blank defaulted silently was the layer Size. A blank S&T or skin size is an explicit choice and is unchanged.

### Changes
- **`mergeState()` layers.**
  - Before: `size:String(L.size||'5')`.
  - After: `size:(L.size==null||String(L.size).trim()==='')?'':String(L.size)`.
  - All other layer data is kept as before. The select then shows blank (no option selected), and the autosave keeps `""`.
- **`stirDia()`.**
  - Before: `S.stir.present ? REBAR[S.stir.size].d : 0`.
  - After: `S.stir.present ? (REBAR[S.stir.size]?REBAR[S.stir.size].d:0) : 0`.
  - No throw before validation. A valid size gives the same value.
- **`cbcBarSizeErrs()`** returns `[data-fkey, message, validate() code]` and adds:
  - `['ss','Stirrups: choose a bar size (Reinforcement, Transverse reinforcement).','Stirrups']` when stirrups are present and the size is not a bar;
  - `['skz','Skin bars: choose a bar size or None (Reinforcement, Transverse reinforcement).','Stirrups']` when a skin size is entered and is not a bar;
  - `['stSz','Shrinkage and temperature bars: choose a bar size or None entered (Reinforcement, Shrinkage & Temperature).','Reinforcement']` when in one-way slab mode an S&T size is entered and is not a bar.
- **Callers.** `validate()`: `cbcBarSizeErrs().forEach(([k,msg,code])=>B.push({code,msg}))`. `cbcInputErrs()`: `E.push(...cbcBarSizeErrs().map(e=>[e[0],e[1]]))`. The select is outlined with the message under it, and results are withheld ("INPUT INVALID").

### Check case
- **Saved slab, layer `{n:3, s:4, size:"", face:"tension", dMan:6.25}`** (or with no `size`):
  - Before: it opened as #5 (A_s 0.93 in²/ft, φM_n 23.29 kip-ft/ft) with no message.
  - After: the data is kept (n 3, s 4, d 6.25, size ""). "INPUT INVALID" and "Layer T1: choose a bar size (Reinforcement, 4. Reinforcement layers).", with the Size select blank and outlined. Choosing #5 gives A_s = 3 × 0.31 = 0.93 in²/ft.
- **Beam with stirrups present, size "" or "99":**
  - Before: page error "Cannot read properties of undefined (reading 'd')".
  - After: "Stirrups: choose a bar size …". Choosing #4 gives results.
- **Skin size "99" / S&T size "99":**
  - Before: taken as none (the S&T checks FAIL as "none entered"; no skin bars).
  - After: the input error naming the field. Choosing #4 gives results.

### How verified
- **`tests/smoke/cbc-bar-size.mjs` extended** (the cases above, 1400 and 390 px). On origin/main the new cases FAIL: blank opens as #5; stirrup "" gives a page error.
- **Identity probe:** origin/main vs branch, 10 projects without a blank or unknown size (default; beam; T-beam with torsion; AASHTO; skin bars; no stirrups; strip slab without and with S&T; actual-width slab; a layer size saved as the number 8). The autosave, `CC`, `VALIDATION`, `allChecks()`, the input panel HTML, every output tab's text, the Report, the DXF and the hand-offs are all identical.

### Open items
- The Development & Splice tab's Bar Size (`barSize`): a saved project with `barSize:""` gives a page error ("reading 'd'"). It is not a silent default. Not changed here (same file, different app): make it an input error if the engineer wants.

## 2026-11-13 — PR: claude/cb-dev-blank-size (PR #1522: https://github.com/mlococo88/All-Structural/pull/1522) (RBBZ) — Development & Splice tab: a saved or imported project whose Bar Size is blank or not a bar is an input error (was a page error) (engineer decision CB-15, as CBBZ)   [validation only; no computed value, saved key or format change; only projects with a blank or unknown Bar Size open differently]

Every site is tagged RBBZ. The file uses CRLF line endings; keep them. The code is in the Development & Splice srcdoc (`#suite-frame-dev`); escape `"` as `&quot;` and `&` as `&amp;` when re-applying (the text below is un-escaped). A pointer is in `fixlog/ACI Rebar Development Length.md`.

### Problem
`applyState()` sets the Bar Size select to the saved `inp.barSize`. A blank `""` or an unknown value (e.g. `"99"`) leaves the select with no option, `readInputs()` reads `""`, and `computeFactors()` threw at `BAR[inp.barSize].d` ("Cannot read properties of undefined (reading 'd')"). The tab then stopped with no output. A project saved without `barSize` keeps the default #8 (unchanged).

### Changes
- **`computeFactors()`**:
  - Before: `const bar = BAR[inp.barSize];`
  - After: `const bar = BAR[inp.barSize]||{d:NaN,a:NaN};`
  - It no longer throws. A valid size gives identical values.
- **`rbInputErrors()`**, first check:
  - Code: `if(!BAR[inp.barSize]){ E.push(['barSize',"Bar size: choose a bar size (Code & Material, B. Design Code & Material)."]); return E; }`
  - The other required-input checks need d_b, so they wait for a valid size.
  - As for every RBIE error: the select is outlined with the message under it; the output tab, the check summary panel, the Report and Beam Capacity's Drawings ("THE DEVELOPMENT & SPLICE TAB HAS AN INPUT ERROR") show no results.
- **The unknown value is kept:**
  - `applyState()`, after `set('barSize',inp.barSize)`: `e.dataset.rbRaw` = the saved value when the select could not take it, else `''`.
  - `readInputs()`: `barSize:g('barSize').value||g('barSize').dataset.rbRaw||''`.
  - So the autosave keeps `"99"`, as it keeps `""`. Choosing a size replaces it.
- **CSS:** `.field input.rbInErr` → `.field input.rbInErr,.field select.rbInErr`.

### Check case
- **Saved `{inp:{projName:"Dev", barSize:"", fc:4000, fy:60000}}`:**
  - Before: page error, no output.
  - After: the select is blank and outlined; "Bar size: choose a bar size …"; "Input error: no results"; the autosave keeps `barSize:""`, `projName`, `f′c`. Choosing #8 gives the tension l_d.
- **The same with `barSize:"99"`:** the same result, and the autosave keeps `"99"`.

### How verified
- **`tests/smoke/cbc-bar-size.mjs` extended** (both cases, 1400 and 390 px, 0 console errors; Beam Capacity's `cbdwDev()` reads the tab as an input error, no throw).
- **Identity probe:** origin/main vs branch, 6 Development & Splice projects (default; ACI #8 top bar with A_tr; AASHTO #6 epoxy, Hook tab; #14 tension splice; excess reinforcement with Class A; a project saved without `barSize`). The autosave, `readInputs()`, `computeFactors()`, `rbInputErrors()`, the check summary panel, the text of every output tab and Beam Capacity's `cbdwDev()` are all identical.

## 2026-11-18 — PR: claude/cbc-line-loads (PR #1637: https://github.com/mlococo88/All-Structural/pull/1637) (CBLL) — Beam Capacity tab, service mode: line loads per load case (w, or q × tributary width), simple span or cantilever, added to the M and V entered per case   [NEW COMPUTATION PATH (service mode, ACI); no existing formula, factor or combination changed; saved format: additive `svc.ll` (absent = no line loads, results unchanged); no new storage key]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc. When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. The sites are tagged CBLL.

### Engineer request (2026-11-18) and decisions
- **Request:** enter linear loads per load case, as a line load w (klf) or as a pressure q (psf) × tributary width b (ft), w = q·b/1000, in addition to the M and V entered per case. Supports: **simple span and cantilever** (engineer decision).
- **Engineer decisions:** self-weight of the member as D (A_g·γ_c, γ_c default 150 pcf) is a tick box, **off by default**; V is taken at the **support face by default**, with the option "at d from the support face".
- **Decisions (pending engineer review):**
  - **Span:** a separate "Span for the line loads, L" in the Loads card, not the Minimum Thickness span (that span has four support conditions and its own basis, Table 9.3.1.1; linking the two would make one input change two checks). Where the Minimum Thickness span is entered and differs, a note shows it ("not linked").
  - **One L for M and V:** M = wL²/8 and V = wL/2 use the same L. Entering the span to the support centrelines is conservative for both (V = wL/2 is then more than the face value).
  - **d for "V at d":** the d of the shear check (centroid of the tension steel, `flexure(neg).dCent || 0.9h`): +M (bottom steel) for a simple span, −M (top steel) for a cantilever. Where d is not less than L/2 (simple) or L (cantilever), V is taken at the support face (warning).
  - **Signs:** +w is downward; the simple-span M is + (sagging), the cantilever M is − (hogging); V is taken positive for +w. A negative w (uplift) gives the opposite signs.
  - **"V at d" note:** cites ACI 318-19 9.4.3.2 (support reaction in compression in the end region, loads at or near the top, no concentrated load within d of the face) as conditions to confirm; the tool does not check them.
  - **A_g for self-weight:** b_w·h (rectangle, slab strip or slab width b) or b_f·h_f + b_w(h − h_f) (T-beam), as the gross area used elsewhere in the tool.

### Where (new code, Beam Capacity srcdoc)
- **After `cbcSvcNorm`** (anchor `CBLL (2026-11-18, engineer request): LINE LOADS per service load case`): `cbcLlNorm(x)`, `cbcLineLoads(ll,sec)`, `cbcSvcTotal(svc,X)`, `cbcLlSec()`, `cbcLlX()` (memoised on the inputs), `cbcSvcEff()`. The computation (verbatim):
  ```js
  let xV=0, dFall=false;
  if(o.vAt==="d"){ if(dIn/12<xMax) xV=dIn/12; else dFall=true; }
  const swW=o.sw?o.gc*Ag/144/1000:0, cases={}; let any=o.sw;
  CBC_LD_KEYS.forEach(k=>{
    const rows=o.rows.map((r,i)=>Object.assign({},r,{i,wk:r.mode==="q"?r.q*r.b/1000:r.w})).filter(r=>r.k===k);
    const sw=(k==="D"&&o.sw)?swW:0, w=rows.reduce((s,r)=>s+r.wk,0)+sw, has=rows.length>0||(k==="D"&&o.sw);
    if(rows.length) any=true;
    cases[k]={rows,sw,w,has,M:cant?-w*L*L/2:w*L*L/8,V:cant?w*(L-xV):w*(L/2-xV)};
  });
  ```
  with `L = o.L>0 ? o.L : 0`, `xMax = cant ? L : L/2`. `cbcSvcTotal` returns `svc` itself when there is no line load, else each case `{M: entered M + line M, V: entered V + line V, T: entered T}`.
- **`cbcSvcDefault()`** — before: `return {cases:c,rev:{W:true,E:true},l05:false}; }` after: `return {cases:c,rev:{W:true,E:true},l05:false,ll:cbcLlNorm(null)}; }`.
- **`cbcSvcNorm(x)`** — before: `d.l05=!!x.l05; return d; }` after: `d.l05=!!x.l05; d.ll=cbcLlNorm(x.ll); return d; }`.
- **`cbcCombos()`** — before: `cbcBuildCombos(S.svc)` after: `cbcBuildCombos(cbcSvcEff())`. `cbcBuildCombos` itself is unchanged.
- **`cbcLdTex(g,a)`** — before: `fmt((S.svc.cases[t.k]||{})[a]||0)` after: `fmt((cbcSvcEff().cases[t.k]||{})[a]||0)` (the substituted values are the case totals).
- **`buildSvcLoads(b)`** — before: `const G=cbcBuildCombos(SV);` after: `cbcLlInputs(b);` then `const G=cbcBuildCombos(cbcSvcEff());`. New `cbcLlInputs(b)`: heading "Line loads (optional)", span L (`llL`), Support (`llSup`), V taken at (`llVat`), the rows (case `llK<i>`, label `llN<i>`, w / q × b `llM<i>`, `llW<i>` or `llQ<i>`/`llB<i>`, ×), "+ Add line load", self-weight tick box (`llSw`) and γ_c (`llGc`), then the line-load w, M, V per case with the location note and a link to the Line Loads card.
- **`buildLoadsTab(pg)`** — before: `const SV=S.svc, tuShow=cbcTuUsed(), G=CC.combos;` after: `const SV=cbcSvcEff(), tuShow=cbcTuUsed(), G=CC.combos, LX=cbcLlX();`. With line loads: a note and link under the cases table, and the new card `ldLine` "Line Loads — Simple Span / Cantilever, Service Actions per Case" (`cbcLlWork`, `cbcLlTex`): span and d, location and sign notes, then per case w per row (q·b/1000 or entered), self-weight, Σw, M_line, V_line, M = M_entered + M_line, V = V_entered + V_line.
- **`validate()`** — before `if(allZero) W.push(...)`: a warning where line loads are entered and L ≤ 0; a warning where d is not less than L/2 (L); a note stating where M and V are taken (`cbcLlWhere`).
- **Report (`cbcRptModel`)** — Inputs: the service load cases table shows the case totals, each M / V linked to its worked step (`ll/M<k>`, `ll/V<k>`), and a "Line loads" subsection (span, support, V location, self-weight, the rows). Load combinations section: "Line loads — simple span / cantilever, L = … ft" with the location note and the worked steps (scope `ll`), then "The combinations below use these case totals: D [[ll/MD]], [[ll/VD]]; …".

### Saved data (§5)
- **Additive field only:** `svc.ll = {L, sup, vAt, sw, gc, rows:[{k, lab, mode, w, q, b}]}` in the autosave `rcbeam_v2_auto`, saved projects and Export JSON. No key renamed or added.
- **Migration:** a save without `svc.ll` (every save before this PR) reads as no line loads (`cbcLlNorm(undefined)`: L 0, simple, face, self-weight off, γ_c 150, no rows), and `cbcSvcTotal` then returns the cases as entered, so the combinations are computed from the same object as before.

### Check cases (Node test `tests/engine/cbc-lineloads.test.mjs`; smoke `tests/smoke/cbc-lineloads.mjs`)
- **1. Simple span (engineer's case), V at the support face.** L = 20 ft. D: q = 100 psf × 10 ft → w = 100(10)/1000 = 1.000 klf, plus w = 0.200 klf → w_D = 1.200 klf. L: 50 psf × 10 ft → w_L = 0.500 klf.
  - M_D = 1.2(20)²/8 = 60.00 k-ft; V_D = 1.2(20/2) = 12.00 kip; M_L = 0.5(400)/8 = 25.00 k-ft; V_L = 0.5(10) = 5.00 kip.
  - (5.3.1b) 1.2D + 1.6L + 0.5Lr: M_u = 1.2(60) + 1.6(25) = 72 + 40 = **112.00 k-ft**; V_u = 1.2(12) + 1.6(5) = 14.4 + 8.0 = **22.40 kip**. (5.3.1a) 1.4D: 84.00 / 16.80.
  - Before (no line-load path): the cases had to be entered as M_D 60, V_D 12, M_L 25, V_L 5 by hand; the combinations from those are the same numbers.
- **2. The same, V at d = 18 in = 1.5 ft:** V_D = 1.2(10 − 1.5) = 10.20 kip, V_L = 0.5(8.5) = 4.25 kip; V_u = 12.24 + 6.80 = 19.04 kip; M unchanged.
- **3. Cantilever L = 8 ft, D w = 1.5 klf, L 40 psf × 12.5 ft = 0.5 klf:** M_D = −1.5(64)/2 = −48.00 k-ft, V_D = 1.5(8) = 12.00 kip; M_L = −16.00, V_L = 4.00. 1.2D + 1.6L: M_u = −57.6 − 25.6 = **−83.20 k-ft (hogging)**, V_u = 14.4 + 6.4 = **20.80 kip**. At d = 15 in = 1.25 ft: V_D = 1.5(6.75) = 10.125, V_L = 3.375, V_u = 12.15 + 5.40 = 17.55 kip.
- **4. Self-weight**, 12 × 18 in, γ_c 150 pcf: w_sw = 150(216)/144/1000 = 0.225 klf; 20 ft simple span: M = 11.25 k-ft, V = 2.25 kip (110 pcf: 0.165 klf).
- **Entered + line:** D entered M 5, V 2, T 3 with check case 1 → M_D 65, V_D 14, T_D 3.

### How verified
- **Identity probe, origin/main vs branch, 7 projects** (a new project; an older factored save; AASHTO with service cases stored; a same-sign service project with torsion and 5.3.3; the CBOM mixed-sign service project; a one-way slab in service mode; a T-beam in factored mode): `computeAll()`, `VALIDATION`, the Report text, the text of every output tab, the input panel and the autosave (less the new `svc.ll`) are identical; 0 console errors.
- **Tests:** `node tests/engine/run.mjs cbc-` (15 passed: 7 new in `cbc-lineloads.test.mjs`, 8 in `cbc-loads.test.mjs` unchanged); `tests/smoke/cbc-lineloads.mjs` (new, 1400 and 390 px); every `tests/smoke/cbc-*.mjs` (asd-mbe4, bar-size, input-fit, leg-width, lineloads, loads, min-thickness, shear-limit, slab, slab-st-drawings) and `tests/smoke/decimal-entry.mjs`, all pass; `node tests/check-syntax.mjs`, all pass.

### Other copies
- None. The ACI rebar development-length app embedded in this file (Development & Splice tab) is not touched.

### Open items
- The decisions above, pending engineer review.
- Point loads, partial-length loads, continuous spans and propped cantilevers are not built: enter their M and V by hand in the case table (they add to the line-load values).

## 2026-11-18 — PR: claude/cbc-beam-diagrams (PR #1639: https://github.com/mlococo88/All-Structural/pull/1639) (CBBD) — Load Combinations tab: "Beam Analysis" card for the line loads (beam sketch, V and M diagrams per case and for the governing combinations), and Report Figure LL-1   [DISPLAY ONLY: no formula, factor, combination or result changed; no saved-data change; no new storage key]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc. When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. The sites are tagged CBBD.

### Engineer request (2026-11-18)
A "Beam analysis" output card for the line loads (shown when line loads are entered), after the Line Loads card and in the Report: a beam sketch (span L, pin / roller or fixed / free end, the line loads per case as load bands with their w in klf, the sections checked, the "V at d" location); V and M diagrams along the span per load case and for the governing factored combinations (factored diagram = Σ γ_i × case diagram); M and V entered per case (not from line loads) shown as point values at the check section only, labelled "entered — no diagram"; max values labelled; the V at d point marked with its value; +M sagging. The numbers on the diagrams equal the worked values.

### Decisions (pending engineer review)
- **"Governing" combinations:** the combination with the largest |M_u| (for the M diagram) and the one with the largest |V_u| (for the V diagram), first of equals, from the existing combination results (`CC.combos`). This is the load-effect envelope, not the D/C-governing combination of the result tabs (with unequal +M / −M capacities those can differ). Any case or combination can be selected on the card.
- **Ordinates:** x from the support face (simple span: the left support; cantilever: the fixed support, free end at x = L). Simple span V(x) = w(L/2 − x), M(x) = w·x(L − x)/2; cantilever V(x) = w(L − x), M(x) = −w(L − x)²/2 (statics, uniform w). V positive for downward w at x = 0, as the tool's V; +M sagging, plotted up.
- **The face shear when V is taken at d:** the diagram labels V at x = 0 (the maximum) as well as V at d; it is not used by any check, so the card's values table works it: (Σγ w) L/2 for a combination, wL/2 for a case.
- **Selector** (case / combination): in memory only (`CBBD_SEL`), not saved; the Report always shows the governing view.
- **Figure size:** a 360-unit-wide layout below a 600 px frame width (readable at 390 px), 560 otherwise; the Report uses the wide layout. Arrowheads are polygons (no ids), so the print copy is unaffected.

### Where (Beam Capacity srcdoc)
- **New block before `/* ---------------- FLEXURE tab ---------------- */`** (anchor `CBBD (2026-11-18, engineer request): BEAM ANALYSIS of the line loads`): `cbcLlOrd`, `cbcLlDiag`, `CBBD_SEL`, `cbcBdGov`, `cbcBdOpts`, `cbcBdView`, `cbcBdRows` (the values table: quantity, expression, values, result), `CBBD_COL`, `cbcBeamSVG(X,v,narrow)`, `cbcBdCard(b,X)`, `cbcBdRpt(LX)`. The ordinates (verbatim):
  ```js
  function cbcLlOrd(X,w,x){ const L=X.Lc; return X.cant?{V:w*(L-x),M:-w*(L-x)*(L-x)/2}:{V:w*(L/2-x),M:w*x*(L-x)/2}; }
  function cbcLlDiag(X,terms,ent){
    const L=X.Lc, xM=X.cant?0:L/2, xs=[], n=48;
    for(let i=0;i<=n;i++) xs.push(L*i/n);
    if(X.xV>0&&xs.indexOf(X.xV)<0) xs.push(X.xV);
    xs.sort((a,b)=>a-b);
    const T=terms.filter(t=>X.cases[t.k]&&X.cases[t.k].has);
    const at=x=>{ let V=0,M=0; T.forEach(t=>{ const o=cbcLlOrd(X,X.cases[t.k].w,x); V+=t.f*t.s*o.V; M+=t.f*t.s*o.M; }); return {x,V,M}; };
    const sumE=a=>terms.reduce((s,t)=>s+t.f*t.s*(+(((ent||{})[t.k])||{})[a]||0),0);
    const Mc=at(xM).M, V0=at(0).V, VL=at(L).V, Vd=at(X.xV).V, eM=sumE("M"), eV=sumE("V");
    return {L,cant:X.cant,xM,xV:X.xV,terms,T,pts:xs.map(at),Mc,V0,VL,Vd,eM,eV,M:Mc+eM,V:Vd+eV};
  }
  ```
  `terms` are a combination's `gen.terms` ({k, f, s}) or `[{k, f:1, s:1}]` for a case; `ent` = `S.svc.cases` (the M, V entered).
- **`buildLoadsTab(pg)`** — after the line `if(LX.any) mkSection("ldLine",…,b=>cbcLlWork(b,LX),pg);   /* CBLL */` add `if(LX.any) mkSection("ldBeam","Beam Analysis — Line Loads, V and M Diagrams",b=>cbcBdCard(b,LX),pg);   /* CBBD */`. The card: a selector (governing / each case with line loads / each combination), the figure (Figure LL-1), its caption notes, the values table, and "Worked in" links to the Line Loads card and the combination cards. With L = 0: a note, no diagram.
- **Report (`cbcRptModel`, Load combinations section, subsection "Line loads — …")** — before: `… [[tab:tabLoads|On screen: Load Combinations tab, Line Loads]]'}])}); } }` after: `… [[tab:tabLoads|On screen: Load Combinations tab, Line Loads]]'}]).concat(cbcBdRpt(LX))}); } }   /* CBBD: Figure LL-1 */`. Items added: the figure (caption "Figure LL-1: Beam analysis, line loads — …", with "see §" links to each case's worked line-load M and V, `ll/Ml<k>`, `ll/Vl<k>`), the table "Values on Figure LL-1, worked", and a note linking the factored totals (`ld<ci>/Mu`, `ld<ci>/Vu`) and the on-screen card. The Load Combinations tab is not one of the tabs the Report copies (`reportTabList`), so the card is not copied twice.

### Check cases (Node test `tests/engine/cbc-lineloads.test.mjs`, 4 new tests; smoke `tests/smoke/cbc-lineloads.mjs`, extended)
- **1. 20 ft simple span** (CBLL check case 1): 1.2D + 1.6L, w_u = 1.2(1.200) + 1.6(0.500) = 2.240 klf. M_u(L/2) = 1.2(60.00) + 1.6(25.00) = **112.00 k-ft** (= 2.24(20)²/8); V_u(0) = 1.2(12.00) + 1.6(5.00) = **22.40 kip**; V_u(L) = −22.40; M(5 ft) = 2.24(5)(15)/2 = 84.00. Case D: M = 1.2(20)²/8 = 60.00, V = 1.2(10) = 12.00.
- **2. The same with V at d = 18 in = 1.5 ft:** V_u(d) = 1.2(10.20) + 1.6(4.25) = **19.04 kip** = the combination V_u; the face value 22.40 is labelled and worked as (Σγ w) L/2 = [1.2(1.200) + 1.6(0.500)](10.00).
- **3. 8 ft cantilever** (CBLL check case 3): M_u(0) = 1.2(−48.00) + 1.6(−16.00) = **−83.20 k-ft**; V_u(0) = 1.2(12.00) + 1.6(4.00) = **20.80 kip**; 0 at the free end; with V at d = 15 in: 17.55 kip.
- **Entered + line:** D entered M 5, V 2 with check case 1: M_u = 112.00 (line, diagram) + 1.2(5.00) = 6.00 (entered — no diagram) = 118.00 = the combination M_u; checked for every row of Table 5.3.1, including reversed W and 5.3.2 omitted rows.
- Before / after: every computed result unchanged (display only).

### How verified
- **Identity probe, origin/main vs branch, 10 projects** (a new project; an older factored save; AASHTO with service cases stored; service with torsion and 5.3.3; the CBOM mixed-sign service project; a one-way slab in service mode; a T-beam in factored mode; the CBLL check cases 1, 2 (V at d, with entered D) and 3 (cantilever with self-weight)): `CC`, `VALIDATION`, the input panel, the text of every output tab (less the new card), the autosave and the Report text are identical; the Report text differs only by the added Figure LL-1 block (projects with line loads). 0 console errors.
- **Tests:** `node tests/engine/run.mjs cbc-` (19 passed, 4 new); every `tests/smoke/cbc-*.mjs` and `tests/smoke/decimal-entry.mjs`, all pass (cbc-lineloads extended: the card, the selector, the cantilever V-at-d marker, the Report figure and its § links, an older save without the card); `node tests/check-syntax.mjs`, all pass. Screenshots at 1400 and 390 px.

### Other copies
- None. The ACI rebar development-length app embedded in this file is not touched.

### Open items
- The decisions above, pending engineer review.

## 2026-11-18 — PR: claude/cbc-slab-trib (PR #1640: https://github.com/mlococo88/All-Structural/pull/1640) (CBST2) — line loads on a one-way slab: a pressure row q uses the slab design width as its tributary width automatically, with an override   [COMPUTATION CHANGE (slab, service mode, pressure rows with b not entered); beams unchanged; saved format unchanged (b = 0 = not entered); no new storage key]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc. When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. The sites are tagged CBST2.

### Engineer request (2026-11-18)
When the member is a one-way slab (12 in strip, or the actual width b), a pressure row q (psf) uses the slab design width as its tributary width: b_trib = 12/12 = 1.00 ft, or b/12 ft. The tributary-width box is filled and greyed, showing "= slab width (x.xx ft)", with an "override" to type a different value (rare; flagged "entered"). Beams keep the manual tributary width. The worked step shows w = q·b/1000 with b = the slab width. Saved data: the override is stored only when used; an older saved slab row with an entered b keeps that value, marked "entered".

### Rule and decisions
- **Rule:** on a slab (`cbcSlab()`: ACI mode, member type slab), a pressure row whose saved b is not entered (b ≤ 0, the default of a new row) uses b_trib = S.sec.bw/12 ft (the slab design width: 12 in strip or the actual width b, as the CBLL self-weight A_g uses). A row with b > 0 uses its b ("entered"). "override" stores b = the slab width (then editable); "use slab width" stores b = 0.
- **Decision (pending engineer review):** an older slab row saved with b = 0 (q entered, b left blank) gave w = q·0/1000 = 0 before this PR; it now takes the slab width (w = q·b_slab/1000, larger, more conservative). Older slab rows with b > 0 keep their b exactly. CBLL was merged the same day (#1637), so saves with a blank b on a slab are unlikely.

### §4 callout
- **Before:** slab or beam, w = q·b/1000 with b as entered (b blank = 0 → w = 0).
- **After:** beam: unchanged. Slab, b not entered: w = q·(b_slab/12)/1000. Slab, b entered: unchanged (flagged "entered").
- **Basis:** statics, the load on the design width of the one-way slab (ACI 318-19 Ch. 7: the slab is designed as a strip of width b; the actions are per that width, as entered elsewhere in slab mode, `cbcSlabPer()`).
- **Check case:** slab, 12 in strip, q = 100 psf (D), L = 20 ft simple span. b_trib = 12/12 = 1.00 ft; w_D = 100(1.00)/1000 = **0.100 klf** (per ft strip); M_D = 0.100(20)²/8 = **5.00 k-ft**; V_D = 0.100(10) = **1.00 kip**. Before: w_D = 0, M_D = 0, V_D = 0. Actual width b = 48 in: b_trib = 4.00 ft, w = 0.400 klf. Entered b = 3 ft with q = 50 psf: w = 0.150 klf before and after.

### Where (Beam Capacity srcdoc)
- **`cbcLineLoads(ll,sec)`** — after `const o=cbcLlNorm(ll), cant=…, xMax=cant?L:L/2;` add `const slabB=+(sec&&sec.slabB)||0;`. Before: `const rows=o.rows.map((r,i)=>Object.assign({},r,{i,wk:r.mode==="q"?r.q*r.b/1000:r.w})).filter(r=>r.k===k);` after:
  ```js
  const rows=o.rows.map((r,i)=>{ const bAuto=r.mode==="q"&&slabB>0&&!(r.b>0), bU=bAuto?slabB/12:r.b;
    return Object.assign({},r,{i,bAuto,bU,wk:r.mode==="q"?r.q*bU/1000:r.w}); }).filter(r=>r.k===k);
  ```
  and the return adds `slabB`: `return Object.assign(o,{cant,Lc:L,dIn,Ag,xV,dFall,swW,cases,any,slabB}); }`.
- **`cbcLlSec()`** — before: `return {d,Ag}; }` after: `return {d,Ag,slabB:cbcSlab()?(+bw||0):0}; }`.
- **New** before `/* the service cases the combinations use …`: `cbcLlRow(X,i)` (row i as computed) and `cbcLlBTxt(X,r)` ("1.00 ft (= slab width)" / "3.00 ft (entered)" on a slab; "10.00 ft" on a beam).
- **`cbcLlInputs(b)`** — the q row: on a slab with b not entered, a disabled box (class `llBAuto`) showing the slab width, "ft = slab width (x.xx ft)" and an "override" button (`r.b = slab width`); with b entered, the b box, "ft (entered)" and a "use slab width" button (`r.b = 0`). Beams: unchanged. The "One-way slab:" note states the rule.
- **`cbcLlTex`** — the q-row step substitutes `r.bU` (", slab width" in the unit where automatic). **`cbcLlWork`** vars: `"q = … psf × b = "+cbcLlBTxt(X,r)`.
- **Report** — Inputs, Line loads table: the Input column `q = … psf × b = `+`cbcLlBTxt` and w from the computed row (`cbcLlRow`); the worked step label adds "(b_trib = the slab width, x.xx ft)" or "(b_trib entered)" on a slab, and substitutes `r.bU`.

### Saved data (§5)
- No format change: rows keep `{k, lab, mode, w, q, b}`; b = 0 means "not entered" (slab: the slab width is used and nothing is stored); b > 0 is an entered (override) value. Older saves read unchanged; see the decision above for an older slab row with b = 0.

### How verified
- **Identity probe, origin/main vs branch, 12 projects:** the 10 of CBBD (beams, factored, AASHTO, slab without line loads, the CBLL cases) are identical in `CC`, `VALIDATION`, every tab's text, the input panel, the autosave and the Report text. A slab with an entered b: identical results; the tab and Report text add "(entered)". A slab with b blank: results change as the check case (intended); autosave identical (b stays 0).
- **Tests:** `node tests/engine/run.mjs cbc-` (20 passed, 1 new); `tests/smoke/cbc-lineloads.mjs` extended (slab at 1400 and 390 px: greyed box, 0.100 klf, override and "use slab width", the older entered row kept and flagged, the worked step on the tab and in the Report); every `tests/smoke/cbc-*.mjs` and `decimal-entry.mjs` pass; `node tests/check-syntax.mjs` passes.

### Other copies
- None. The embedded ACI rebar development-length app is not touched.

### Open items
- The decision above (older slab row with b blank), pending engineer review.

## 2026-11-18 — PR: claude/cbc-deflection (PR #1641: https://github.com/mlococo88/All-Structural/pull/1641) (CBDF) — Beam Capacity tab, ACI mode: deflection check, ACI 318-19 24.2, from the line loads (simple span / cantilever): I_e per Table 24.2.3.5 at each load level, immediate and long-term deflection, limits of Table 24.2.2   [NEW CHECK (ACI, service mode with line loads); every existing result identical; saved format: additive `defl` (absent = the defaults); no new storage key]

The file uses CRLF line endings; keep them. The code is in the Beam Capacity srcdoc. When re-applying, escape `&` as `&amp;` and `"` as `&quot;`. Every site is tagged CBDF.

### Engineer decision (2026-11-18)
Add an ACI 318-19 deflection check (ACI mode only; AASHTO keeps "not evaluated") using the CBLL line-load model (span L, simple span or cantilever, w per case): I_g (T-beam aware), M_cr, I_cr (cracked transformed, singly / doubly reinforced, T-beam with the NA in the web), E_c, at midspan (+M, simple span) or the support (−M, cantilever); I_e per Table 24.2.3.5 for D, D + L and the sustained load; immediate Δ for D and D + L each with its own I_e, Δ_L = Δ_(D+L) − Δ_D; long-term λ_Δ = ξ/(1 + 50ρ′); limits of Table 24.2.2 with a member-type selector. Only where line loads and a span are defined; otherwise "not calculated — enter line loads and span". The minimum-thickness check is unchanged.

### Provisions (ACI 318-19, read in structural_references ACI-318-19-2019.pdf, PDF pages 457–460 (printed 455–458); paraphrased)
- **24.2.2, Table 24.2.2:** flat roofs not supporting / attached to nonstructural elements likely to be damaged: immediate deflection due to the largest of L_r, S and R ≤ ℓ/180; floors, same condition: immediate deflection due to L ≤ ℓ/360; roofs or floors supporting or attached to nonstructural elements: the part of the total deflection after attachment (time-dependent deflection of all sustained loads + immediate deflection of any additional live load) ≤ ℓ/480 (likely to be damaged) or ℓ/240 (not likely). Footnote [2]: the time-dependent part may be reduced by the deflection before attachment, from data on similar members.
- **24.2.3.4:** E_c by 19.2.2. **24.2.3.5:** M_cr = f_r I_g / y_t (Eq. 24.2.3.5); Table 24.2.3.5: I_e = I_g where M_a ≤ (2/3)M_cr (a); I_e = I_cr / [1 − ((2/3)M_cr/M_a)²(1 − I_cr/I_g)] where M_a > (2/3)M_cr (b). (The decision note cites "Eq. 24.2.3.5a"; in the 2019 edition the expression is Table 24.2.3.5(b) and Eq. 24.2.3.5 is M_cr. The tool cites the 2019 numbering.)
- **24.2.3.7:** prismatic members: I_e at midspan for simple spans, at the support for cantilevers.
- **24.2.4.1.1:** additional time-dependent deflection = λ_Δ × immediate deflection of the sustained load, λ_Δ = ξ/(1 + 50ρ′) (Eq. 24.2.4.1.1); **24.2.4.1.2:** ρ′ at midspan (simple) or the support (cantilever); **Table 24.2.4.1.3:** ξ = 1.0 (3 months), 1.2 (6), 1.4 (12), 2.0 (60 or more).
- **19.2.2.1:** E_c = w_c^1.5·33√f′c (a), 57,000√f′c for normalweight (b). **19.2.3.1:** f_r = 7.5λ√f′c.

### §4 callout (new calculation; no existing formula changed)
- **Before:** no deflection calculation ("Deflection … not evaluated").
- **After (ACI, service mode, line loads with L > 0):** w_live = w_L + max(w_Lr, w_S, w_R); w_sus = w_D + α·w_live (α = sustained % / 100); for w in {w_D, w_D + w_live, w_sus}: M_a = |w|ℓ²/8 (simple) or |w|ℓ²/2 (cantilever), I_e by Table 24.2.3.5, Δ = 5(w/12)(12ℓ)⁴/(384E_cI_e) or (w/12)(12ℓ)⁴/(8E_cI_e) (in); Δ_live = Δ_(D+L) − Δ_D; λ_Δ = ξ/(1 + 50ρ′), ρ′ = A′_s/(b d); Δ_after = λ_Δ·Δ_sus + Δ_live. Checks: |Δ_live| ≤ ℓ/180 (roof) or ℓ/360 (floor), every member type; |Δ_after| ≤ ℓ/480 or ℓ/240 for the "supporting or attached" types. ℓ = 12L in.
- **Section properties:** `servicecalc(null,neg)` (f_r, I_g, y_t, M_cr, as the Serviceability tab), `serviceSteelStress(neg,1,E)` (kd, I_cr, as crack control), E_c from `cbcDeflE()`.
- **Hand check 1 (engineer's case):** 20 ft simple span, 12 × 24 in, f′c 4 ksi, 3 #8 bottom (c_c 1.5, #4 stirrups, d = 21.5 in), w_D 1.2, w_L 0.5 klf, floor attached to elements not likely to be damaged, 0 % sustained, 5 years.
  - E_c = 57,000√4000 = 3,605 ksi; n = 8.044; f_r = 474.3 psi; I_g = 12(24)³/12 = 13,824 in⁴; y_t = 12 in; M_cr = 0.4743(13,824)/12/12 = 45.54 k-ft; (2/3)M_cr = 30.36.
  - kd from 6kd² + 19.065kd − 19.065(21.5) = 0: kd = 6.828 in; I_cr = 12(6.828)³/3 + 19.065(14.672)² = 5,377 in⁴.
  - D: M_a = 1.2(20)²/8 = 60.00 k-ft; I_e = 5,377/[1 − (30.36/60)²(1 − 5,377/13,824)] = 6,375 in⁴; Δ_D = 5(0.1)(240)⁴/(384 · 3,605 · 6,375) = 0.188 in.
  - D + L: M_a = 85.00 k-ft; I_e = 5,832 in⁴; Δ_D+L = 0.291 in; Δ_L = 0.103 in ≤ 240/360 = 0.667 in, ratio **0.155**.
  - λ_Δ = 2.0/(1 + 0) = 2.000; Δ_sus = Δ_D = 0.188; Δ_after = 2.000(0.188) + 0.103 = 0.479 in ≤ 240/240 = 1.000 in, ratio **0.479** (ℓ/480 = 0.500 in: ratio 0.958).
- **Hand check 2 (cantilever, doubly reinforced):** L = 8 ft, 12 × 20 in, top 3 #7 (d = 17.5625 in), bottom 2 #5 (d′ = 2.3125 in), w_D 1.0, w_L 0.6 klf, floor, likely damaged. I_g = 8,000; M_cr = 31.62 k-ft; kd = 5.251 in; I_cr = 12(5.251)³/3 + 7.044(0.62)(2.938)² + 8.044(1.80)(12.312)² = 2,812 in⁴. D: M_a = 32.00, I_e = 3,913, Δ_D = 0.0627 in; D + L: M_a = 51.20, I_e = 3,159, Δ_D+L = 0.1243 in; Δ_L = 0.0616 ≤ 96/360 = 0.267 (0.231). ρ′ = 0.62/(12 × 17.5625) = 0.00294; λ_Δ = 2.0/1.147 = 1.744; Δ_after = 1.744(0.0627) + 0.0616 = 0.171 ≤ 96/480 = 0.200 in (0.855).
- **Hand check 3 (T-beam, NA in the web):** 24 ft simple span, b_f 48, h_f 4, b_w 12, h 24 in, 4 #9 (d = 21.436 in), w_D 1.5, w_L 1.0 klf, floor, likely damaged. ȳ_b = 15.333 in; I_g = 23,616 in⁴; M_cr = 60.88 k-ft; kd = 4.774 in (> h_f); I_cr = 48(4.774)³/3 − 36(0.774)³/3 + 32.18(16.662)² = 10,669 in⁴. Δ_D = 0.269 (I_e 11,564), Δ_D+L = 0.472 (I_e 10,974), Δ_L = 0.203 ≤ 0.800 (0.254); Δ_after = 2(0.269) + 0.203 = 0.740 > 288/480 = 0.600 in: ratio 1.234, **FAIL**.
- Before: none of these was calculated.

### Decisions (pending engineer review)
- **Live-type load** = w_L + the largest of w_Lr, w_S, w_R for every member type (conservative; equals Table 24.2.2's L for floors and max(L_r, S, R) for roofs when only those are entered). W and E line loads are not used (24.2: gravity loads); a note says so.
- **Sustained load** = D + α × the live-type load (α the input %, default 0 %); its immediate deflection uses its own I_e (M_a at w_sus).
- **After attachment** = λ_Δ·Δ_sus + Δ_live: the whole live-load deflection; the immediate D deflection taken as before attachment; no footnote-[2] reduction of the time-dependent part.
- **Immediate live-load check also applied** to the "supporting or attached" member types (ℓ/360 floor, ℓ/180 roof), in addition to ℓ/480 or ℓ/240 (conservative).
- **Default member type:** floor supporting or attached to elements likely to be damaged (ℓ/360 and ℓ/480, the most stringent). Default duration 5 years or more (ξ = 2.0); ξ is one of the four Table 24.2.4.1.3 rows (no interpolation).
- **ℓ for a cantilever** = the cantilever length L (stated on the card).
- **ρ′ = A′_s/(b d)** with b = the compression-face width (b_f for a T-beam at +M: smaller ρ′, larger λ_Δ; b_w otherwise), A′_s = the bars on the compression face, d to the tension-steel centroid.
- **Lightweight concrete (λ < 1):** E_c = w_c^1.5·33√f′c with w_c the unit weight entered under Minimum Thickness, else 90 pcf (lowest E_c). Normalweight: 57,000√f′c (as crack control). Crack control's E_c is unchanged.
- **M entered by hand per case** (not a line load) is not included in the deflection (no load shape); a warning (Validation, card, inputs) says so.
- **Status:** forceOK = ratio ≤ 1 (+1e-9); the deflection rows enter the Summary verdict and status chip, not the combination "worst" or the governing combination.

### Where (Beam Capacity srcdoc)
- **After `servicecalc`** (anchor `CBDF (2026-11-18, engineer decision): DEFLECTION, ACI 318-19 24.2`): `CBDF_MEM`, `CBDF_MEMK`, `CBDF_XI`, `cbcDeflNorm`, `cbcDeflCalc` (pure), `cbcDeflE`, `cbcDeflSec`, `CBDF_C`, `cbcDeflX` (memoised), `cbcDeflBuild`, `cbcDeflChecks`. The computation (verbatim):
  ```js
  const lev=wv=>{ const Ma=Math.abs(wv)*L*L*kM, cr=Ma>Mcr23, q=cr?Mcr23/Ma:0,
      Ie=cr?Math.min(p.Ig,p.Icr/(1-q*q*(1-p.Icr/p.Ig))):p.Ig;
    return {w:wv,Ma,cr,q,Ie,D:kD*(wv/12)*Math.pow(li,4)/(p.Ec*Ie)}; };
  const D=lev(wD), DL=lev(wD+wLv), SU=lev(wD+al*wLv);
  const dL=DL.D-D.D, rhoP=(p.b>0&&p.d>0)?(+p.Asp||0)/(p.b*p.d):0, xi=CBDF_XI[o.dur], lam=xi/(1+50*rhoP);
  const dLT=lam*SU.D, dA=dLT+dL;
  ```
  with `kM = cant ? 0.5 : 0.125`, `kD = cant ? 1/8 : 5/384`, `li = 12L`, `Mcr = fr·Ig/yt/12`, `Mcr23 = 2/3·Mcr`, `wLv = w.L + max(w.Lr, w.S, w.R)`.
- **`serviceSteelStress`** — before: `function serviceSteelStress(neg,Ms){` … `const E=concreteE(), n=ES/E.Ec;` after: `function serviceSteelStress(neg,Ms,Eov){` … `const E=Eov||concreteE(), n=ES/E.Ec;` (every existing call passes no Eov: unchanged).
- **`defaultState()`** — adds `defl:{mem:"floorDmg",sus:0,dur:60},` after `minh`. **`mergeState()`** — after the `S.minh=` line: `S.defl=cbcDeflNorm(st.defl);`.
- **`buildSvcLoads(b)`** — after `cbcLlInputs(b);` add `cbcDeflInputs(b);` (heading "Deflection (ACI 318-19 24.2)", member `dfMem` (short labels, e.g. “Floor, damageable: ℓ/480”, with the full Table 24.2.2 wording in a note below; tests/smoke/cbc-input-fit.mjs), sustained % `dfSus`, duration `dfDur`, the result lines and a link to the card).
- **`allChecks()`** — before `return out;`: `if(S.code==='ACI') cbcDeflChecks().forEach(c=>out.push(c));` (rows `deflI`, `deflA`, tab tabServ, `rkey` df/…; N/A row `defl` with `naWhy` where not calculated).
- **`cbcCheckCard`** — `if(c.id&&/^defl/.test(c.id)) return {card:"svcDefl",…}`. **`buildSummaryTab`** — the N/A list adds the deflection N/A row. **`cbcDashItems`** — N/A text uses `c.naWhy`. **Report keyOf** and **CBMR `sum`** — `c.rkey` links the D/C to `df/deflI`, `df/deflA`.
- **`buildServTab`** — ACI: the note reads "Crack-width control is not evaluated by this tool. Deflection: see the Deflection card below (ACI 318-19 24.2)." (AASHTO unchanged), then the card `svcDefl` (`cbcDfCard`). **Report** — Serviceability: the same note change (ACI) and the subsection from `cbcDfRpt()` (steps scope `df`, the checks table, Figure DF-1, § links to the line-load steps `ll/w<k>`).
- **`cbcBdCard`** — after `draw();` add `cbcDfBd(b);` (Figure DF-1, the deflected shape, with a link to the Deflection card).
- **`validate()`** — a warning where M is entered by hand for D, L, Lr, S or R while the deflection is calculated; a note where W / E line loads are entered; the Scope note in ACI mode reads "Development length, bar cut-offs, fatigue and strut-and-tie are not evaluated. Deflection (ACI 318-19 24.2): <calculated … / not calculated — …>." (AASHTO unchanged); the CBMH note and the Minimum Thickness input note no longer say the tool does not calculate deflections.
- **New block before `/* ---------------- FLEXURE tab ---------------- */`**: `cbcDfLevTex`, `cbcDfBasis`, `cbcDfCard`, `cbcDfSVG`, `cbcDfBd`, `cbcDeflInputs`, `cbcDfRpt`.

### Saved data (§5)
- Additive `defl = {mem, sus, dur}` in `rcbeam_v2_auto`, saved projects and Export JSON. No key renamed or added. A save without `defl` reads as the defaults (`cbcDeflNorm(undefined)`); no other field is read differently.

### How verified
- **Identity probe, origin/main vs branch, 9 projects** (new project; older factored save; AASHTO with service cases; an older service save; service with torsion and 5.3.3; one-way slab in service mode; T-beam factored; the CBLL check case with V at d and an entered D; a cantilever with self-weight): `CC` (computeAll), the autosave less `defl`, every `allChecks` row other than the deflection rows, and the input panel less the deflection block are identical. VALIDATION and the tab texts differ only by the reworded Scope / minimum-thickness notes, the new warning (entered M with line loads) and, on projects with line loads, the deflection rows in the Summary count. 0 console errors.
- **Tests:** `node tests/engine/run.mjs` (new `tests/engine/cbc-deflection.test.mjs`: 8 tests, the three hand checks worked independently plus sustained / duration, uncracked, roof live, defaults, lightweight E_c); `tests/smoke/cbc-lineloads.mjs` extended (1400 and 390 px); every `tests/smoke/cbc-*.mjs` and `tests/smoke/decimal-entry.mjs`; `node tests/check-syntax.mjs`.

### Other copies
- None. The ACI rebar development-length app embedded in this file is not touched.

### Open items
- The decisions above, pending engineer review.
- Continuous spans (24.2.3.6 average I_e), point loads, two-way slabs and prestressed members are not covered; camber and ponding are not checked.

## 2026-12-08 — overnight run, branch worktree (CBDA, CBPDF) — Beam Capacity tab > Drawings: filled arrowheads, dimensions to 1/16 in, section fill, sheet selection; Report tabs: "Save PDF" (bookmarked PDF)   [DRAWING / EXPORT / REPORT OUTPUT ONLY; no computed value, Report content, saved key or saved-data format changed]
- **Request:** pending/Concrete Beam Capacity.md, notes of 2026-12-08 from the steel-bridge chat (drawing upgrades (1)–(7); sheet selection). The DXF file of every project changes (below); this tool has no DXF baseline.
- **Where / before / after** (`Concrete Beam Capacity.html`, Beam Capacity frame, section "DRAWINGS tab (CBDW …)"; shared/dxf.js and shared/report-pdf.js not changed, only their opt-in flags / API used):
  1. `const CBDW={W:17,H:11,m:0.375,tbH:1.0,key:'rcbeam_dwgSheet_v1',cur:null,B:null};` → `…,B:null,fillKey:'rcbeam_dwgFill_v1',fill:null,sel:new Set(),rng:''};`. After `const cbdwIn=v=>SharedDxf.fmtIn(v);` new: `CBDW_FILLS`, `cbdwFillMode()`, `cbdwStipple(D,l,x0,y0,x1,y1)` (Spread Footing `sfdwStipple`, adapted from `apps/steel-bridge/engine/drawings.js` `function stipple(D, l, P)`), `cbdwFillRect(D,x0,y0,x1,y1)`, `cbdwArrow(D,l,tip,from)` (Steel Bridge LDRA: 0.75 h long, 0.3 h each side, opaque SOLID), `cbdwLeader(D,l,x1,y1,x2,y2)` (the line plus the arrowhead at (x1, y1)).
  2. `cbdwBuild`: `SharedDxf.drawing({prefix:'CB-',fmt:cbdwIn})` → `SharedDxf.drawing({prefix:'CB-',fmt:SharedDxf.fmtFtIn16,close:true,dimArrows:true})`: every dimension with filled arrowheads (DIMSTYLE SDA<k>, LDRA); measured values in feet-inches to 1/16 in, under 12 in as inches (DIM16: 18" → 1'-6", 72" → 6'-0"); a chained run that does not add up reads `n@d = sum` with the note `(TOTAL …: SPACING EXACT …)` (only the stirrup chain of the elevation is a chain). Dimension texts written explicitly (`'ℓ_dh = '+cbdwReq(ldh)`, `'<> CLR'`, `'<> SHOWN …'`) keep their wording; `ℓ_dh` keeps its stated value (rounded up to 1/8 in, the tab's value in brackets). Callout, note and table texts (`cbdwIn`, 1/8 in) are unchanged.
  3. Leaders, each `D.line(L.ldr,…)` → `cbdwLeader(D,L.ldr,<part end>,<text end>)` (arrowhead at the part): section skin-bar, T&S and stirrup callouts; the layer callouts `D.line(L.ldr,xl+0.05*P,yy,xs[0]-Lr.db/2,y); D.circle(L.ldr,xs[0],y,0.02*P);` → `cbdwLeader(D,L.ldr,xs[0]-Lr.db/2,y,xl+0.05*P,yy);` (the arrowhead at the bar's face replaces the dot at its centre); elevation layer, skin-bar and T&S callouts.
  4. LDRO: on a T-beam the top bars' callout leader crossed the flange-depth dimension text (left side). `D.dimV(L.dim,h-hf,h,-bf/2-0.45*P,-bf/2);` → `D.dimV(L.dim,h-hf,h,bf/2+1.0*P,bf/2);` (right side, 0.5 in plotted outside the h dimension, above the cover dimension). No other leader crosses a text in the five smoke projects.
  5. Section fill (SFIL), first in the BEAM CROSS SECTION view (anchor `/* concrete: y up from the bottom; x from the centre line */`): `if(tee){ cbdwFillRect(D,-bw/2,0,bw/2,h-hf); cbdwFillRect(D,-bf/2,h-hf,bf/2,h); } else cbdwFillRect(D,-bw/2,0,bw/2,h);`. Color: `D.solid(D.layer('CONC-FILL',8),P,{bg:true,color:'#8f9aa5',opacity:0.5,poly:P})`; Hatch: stipple on CB-CONC-HATCH (ACI 7); Color + hatch: colour at 0.3 under the stipple; Off: nothing (every other entity identical in every mode).
  6. `buildDrawingsTab`: bar buttons `#cbdwPrintSel` "Print selected (n)", `#cbdwDxfSel` "Download DXF of selected (n)", select `#cbdwFill` "Section fills"; a selection row (`#cbdwSelN`, All, None, range box `#cbdwRng` + Tick, `#cbdwRngMsg`); the sheet index gains a first column of boxes (`input[data-cbdwsel]`, header box `#cbdwSelHead`); a row click ignores `a, label, input`; the DXF handler became `dxf(list)` (null: `B.D.toDXF({ltscale:1})` as before; else a `SharedDxf.drawing()` holding the ticked sheets' entity ranges with the set's layers, linetypes and dimension styles, as Steel Bridge SBSEL), file `<name>_drawings_sheets_1_3.dxf`; new `cbdwParseRange`, `cbdwRuns` (Spread Footing's). DXF note list: "Layers:" names CB-CONC-FILL / CB-CONC-HATCH; new "Dimensions:", "Section fills:", "Selection:".
  7. CBPDF (shared/report-pdf.js, as Steel / PS Bridge PDFX and Base Plate BPPDF): in each of the three frames (Beam Capacity, ASD Beam Calcs, Development & Splice) `<script src="shared/report-pdf.js"></script>` after `shared/report.js`; after the report is mounted, `if(window.SharedReportPdf) SharedReportPdf.attach(pg,M,{file:…+'-report'});` (`mrMount`, twice: Beam Capacity and ASD, kept in step) and `SharedReportPdf.attach(T,M,{file:…})` (`rbrRender`). "Save PDF" after Print report; the libraries load on first use. File names: `<project name>-report.pdf`, or `Beam_Capacity-report.pdf`, `ASD_Beam_Calcs-report.pdf`, `development_splice-report.pdf`.
- **SBTB:** nothing to do: this tool's 11 × 17 title block is already 1.0 in tall (`CBDW.tbH`), less than Steel Bridge's 1.3 in.
- **Decisions (stated on the Drawings tab):** fill default Color, as Steel Bridge, PS Bridge and Spread Footing; the fill mode is a per-browser setting (key `rcbeam_dwgFill_v1`, prefixed per CLAUDE.md §5, written only when not Color), not a project field, so no saved-data format changes; only the cross section (the one cut) is filled, not the elevation or the hook detail; the layer callouts' dot at the first bar replaced by the arrowhead at the bar's face; sizes, spacings and lengths in callouts, notes and tables stay to 1/8 in (so a 7.3 in stirrup spacing reads @ 7 1/4" in the callout and 7 5/16" with the exact 7.300 IN in the dimension note); the sheet ticks are kept by sheet id in memory (across redraws), not saved; the range adds to the ticked sheets.
- **Governing provision:** none (drawing / export / report output only).
- **Check case (DIM16):** 16 × 42 in beam, #4 stirrups at s = 7.3 in, 22 spaces drawn: before `22@7 1/4"` (1/8 in); after `22@7 5/16" = 13'-4 7/8"` (7.3 → 7 5/16" = 7.3125 in; × 22 = 160.875 in = 13'-4 7/8") with `(TOTAL 13'-4 5/8": SPACING EXACT 7.300 IN)` (22 × 7.3 = 160.6 in → 13'-4 5/8"). Default 12 × 18 in beam at 6 in: `11@6"`, no note; 12 in → `1'-0"`, 18 in → `1'-6"`.
- **How verified:** new `tests/smoke/cbc-drawing-marks.mjs` (5 projects: arrowheads on every dimension and leader, DIM16 check case, no leader crossing a text and no text overlap on any sheet, fills in every mode and behind the outline, Off identical except the fills, DXF valid, CC identical in every mode, the selection UI, 0 console errors); new `tests/smoke/cbc-report-pdf.mjs` (the three Report tabs: Save PDF writes a PDF whose outline = the § sections and subsections, each bookmark on its page; ASD's one known warning: ⇒ not in the embedded fonts, a shared/report-pdf-fonts.js limitation); `tests/smoke/dxf-print-sheets.mjs` (the to-scale rectangle reader now takes every stroked path: pdftocairo writes the filled cross section and its outline as one filled and stroked path); `tests/smoke/cbc-slab-st-drawings.mjs`, the other `cbc-*` smokes; `node tests/check-syntax.mjs`. Entity lists before / after compared on the five projects (probe): only the arrowheads, the fill entities, the dimension texts (feet-inches, sums), the removed leader dots and the moved h_f dimension differ; the leader lines are the same segments drawn from the part end (every sheet keeps its scale and place).
- **Other copies:** `mrMount` is in the Beam Capacity and ASD frames (both changed). Spread Footing has the same drawing helpers (`sfdw*`), not shared.
- **Open items:** none from this change (two display issues found while checking it are fixed in the next entry, CBDA2).

## 2026-12-08 — overnight run, branch worktree (CBDA2) — Drawings tab, NOTES AND SCHEDULE sheet: a one-way slab's sheet fits; notes without stirrups do not name stirrups   [DRAWING ONLY; no computed value, Report content or saved-data format changed]
- **Problem (found while checking CBDA):** (a) on a one-way slab with T&S bars the sheet said "does not fit the sheet even at the smallest scale": the T&S row of the bar schedule ("SHRINKAGE & TEMPERATURE (TRANSVERSE), ON THE BOTTOM BARS") widens the table, and the 90° hook detail to its right with its one-line scale / reference note ran past the border (about 16.7 in of content in the 15.75 in drawing width, at every scale, since the texts scale with the sheet); (b) with no stirrups (a slab) general note 5 read "CLEAR COVER: 3/4" TO THE STIRRUPS" and note 6 "STIRRUP HOOKS 135°, 6d_b … EXTENSION".
- **Where / before / after** (`cbdwBuild`, sheet `'notes'`):
  1. `const th=0.09*P, ACI=S.code==='ACI', notes=[` → `const c0=D.mark(), th=0.09*P, ACI=S.code==='ACI', notes=[`.
  2. Note 5: `' TO THE STIRRUPS (REQUIRED '` → `(hk?' TO THE STIRRUPS':' TO THE BARS')+' (REQUIRED '` (with no stirrups the clear cover is to the bars: layerGeom takes no stirrup diameter). Note 6: `'. STIRRUP HOOKS 135°, 6d_b'+(ACI?' (≥ 3")':'')+' EXTENSION.'` → `'.'+(hk?' STIRRUP HOOKS 135°, 6d_b'+(ACI?' (≥ 3")':'')+' EXTENSION.':'')`.
  3. After the hook's last line `D.text(L.txt,hx,yo-1.3*P,0.075*P,'SCALE '+…+(A?'AASHTO 5.10.2.1, TABLE 5.10.2.3-1':'ACI 318-19 TABLE 25.3.1'),0);`: if the content from `c0` is wider than the drawing area (`D.bbox(c0)` width > `AW*P`), that line is removed and written as two: `'SCALE … ;  ℓ_dh TO THE OUTSIDE FACE OF THE BEND;'` at `yo-1.3*P` and the reference at `yo-1.45*P`.
- **Check case:** slab 12 × 9 in, #5 @ 12 in bottom, T&S #4 @ 12 in, no stirrups: before sheet 3 at 3/4" = 1'-0" flagged "does not fit"; after at 1 1/2" = 1'-0", fits, the reference on its own line; notes "5. CLEAR COVER: 3/4" TO THE BARS (REQUIRED 1 1/2", INTERIOR)." and "6. STANDARD HOOKS AND BENDS: ACI 318-19 25.3." Beams (the four other smoke projects): every entity of every sheet identical to CBDA (entity lists compared).
- **Governing provision:** none (drawing text and layout only).
- **How verified:** `tests/smoke/cbc-drawing-marks.mjs` (every sheet of the five projects fits; the slab and beam note texts); `tests/smoke/cbc-slab-st-drawings.mjs`.
- **Other copies:** none.


## 2026-12-08 — PR: claude/rebar-dev-fixes (PR #1939: https://github.com/mlococo88/All-Structural/pull/1939) (RBDX) — Development & Splice tab: AASHTO hooks of #14 and #18 bars, ℓdh doubled   [CALCULATION CHANGE, AASHTO mode, #14/#18 hooks only, more conservative]
- **Request (engineer, 2026-12-08):** pending/ACI Rebar Development Length.md items (a) γ3 label, (b) #14/#18 hooks, (c) λ in compression development. Only (b) changes code; (a) and (c) were already done (below).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 5.10.8.2.4 is limited to #11 and smaller bars; the commentary on p. 5-195 (C5.10.8.2.4 column, after C5.10.8.2.4b) gives, following ACI 318-19, a conservative estimate for #14/#18 by doubling ℓdh of Eq. 5.10.8.2.4a-1, whatever confinement and cover; it also notes (CRSI) that bars larger than #14 of Grade 75 or higher should not be bent. ACI 318-19 §25.4.3.1/Table 25.4.3.2: no separate doubling; #14/#18 take ψr = 1.6 and ψo = 1.25 (the 1.0 rows are for No. 11 and smaller), product 2.0, already applied by `psiRForced`/`psiOForced`, so ACI mode is unchanged.
- **Where / before / after** (Development & Splice srcdoc `#suite-frame-dev`; the file holds it escaped, `"` as `&quot;` and `&` as `&amp;`; shown unescaped):
  1. `calcHook()`, AASHTO branch, anchor `const ldh_eq = ld + R + f.db/2;`. Before: `const ldh_calc = ldh_eq*conf;` and `return {…,ties,conf,lam_rc_h,…`. After: comment `// RBDX (2026-12-08, engineer): …`, `const big = f.bigHook ? 2.0 : 1.0;`, `const ldh_calc = ldh_eq*conf*big;`, `return {…,ties,conf,big,lam_rc_h,…`. (#14/#18 already have `conf = 1.0`: `ties = inp.hookConfined && !f.bigHook`.)
  2. Validation notice, anchor `if (f.bigHook) w.push(`. Before: `` `AASHTO 5.10.8.2.4: standard hook provisions apply to #11 and smaller bars; the hook length shown for #${inp.barSize} is outside their scope (computed with the same equations, with no increase applied).` `` After: `` `AASHTO 5.10.8.2.4: standard hook provisions apply to #11 and smaller bars. For #${inp.barSize}, l_dh of Eq. 5.10.8.2.4a-1 is doubled as a conservative estimate (commentary C5.10.8.2.4, p. 5-195, after ACI 318-19), whatever confinement and cover are provided.${(f.barNum>14&&f.fy_ksi>=75)?' The same commentary (CRSI guidance, worker safety): bars larger than #14 of Grade 75 or higher should not be bent.':''}` ``
  3. `tabHookAASHTO()` narrative, after `<b class="rbNLk">Applies to:</b> standard hooks (§5.10.2.1) of #11 bars and smaller, f'c up to 15 ksi (normal weight).</li>` new `<li><b class="rbNLk">#14 and #18:</b> outside that scope; l_dh of Eq. 5.10.8.2.4a-1 is doubled (commentary C5.10.8.2.4, after ACI 318-19), whatever confinement and cover are provided.</li>`.
  4. `tabHookAASHTO()` section "4. Hook Development Length": before the eqBlock `"Hooked bar development length"` new `+ (h.big>1?note(`<p><b>#${inp.barSize}:</b> the hook provisions of §5.10.8.2.4 are validated for #11 and smaller bars only. … (no 0.8 tie factor).</p>`):"")`; the eqBlock reference gains `+(h.big>1?", C5.10.8.2.4 (#14/#18 doubled)":"")`, the symbolic line `+(h.big>1?"2.0\\,":"")` after the 0.8 term, the substituted line `${h.big>1?"2.0\\times":""}` after the 0.8 term.
  5. `rbrHook()` (Report), step `id:'ldhcalc'`: label `+(h.big>1?' (#'+inp.barSize+': doubled, a conservative estimate outside the #11-and-smaller scope of 5.10.8.2.4)':'')`; `eq` and `sub` gain `(h.big>1?'2.0\\, ':'')` / `(h.big>1?'2.0\\times ':'')` after the 0.8 term; `ref` gains `+(h.big>1?'; C5.10.8.2.4 (p. 5-195), after ACI 318-19':'')`.
  6. Bar Schedule footnote, tab (`tabBatch`, after the `*N/P:` item): new `${f.AASHTO?`<li><b class="rbNLk">Hook #14/#18:</b> l_dh of Eq. 5.10.8.2.4a-1 doubled (AASHTO C5.10.8.2.4, after ACI 318-19; 5.10.8.2.4 covers #11 and smaller).</li>`:""}`; Report (`rbrNL('All lengths in inches, …'`): the list `[[…],['*N/P:',…]]` → `[[…],['*N/P:',…]].concat(A?[['Hook #14/#18:','l_dh of Eq. 5.10.8.2.4a-1 doubled (AASHTO LRFD 10th Ed. C5.10.8.2.4, after ACI 318-19; 5.10.8.2.4 covers #11 and smaller).']]:[])`.
- **Problem:** in AASHTO mode a #14/#18 hook was given the #11-and-smaller ℓdh with only a warning, shorter than the commentary's estimate (unconservative).
- **Check case:** #14 (d_b = 1.693 in, A_b = 2.25 in²), f_y = 60 ksi, f′c = 4.0 ksi, normal weight, uncoated, λ_rl = λ_rc = 1.0, R blank: R = 5.5·1.693 = 9.3115 in; v = 0.85 − 4/20 = 0.65; F_h = 1.693·9.3115·0.65·4.0 = 40.99 kip (18.22 ksi); ℓdb = 0.17·1.693·[(60 − 18.22)/(1.97·4^0.25)]² = 64.74 in; ℓd + R + d_b/2 = 74.89 in. **Before ℓdh = 74.89 in; after max(2.0·74.89, 13.54, 6) = 149.79 in.** #18, same inputs: 99.87 → 199.73 in. Unchanged: AASHTO #11 66.07 in; ACI #14 65.86 in, #18 101.38 in.
- **How verified:** before values read from the unchanged file in Chromium (`calcHook` for #11/#14/#18, both codes, confined on/off); new `tests/smoke/rebar-big-hook.mjs` (values above, every display, CRSI note only for #18 with f_y ≥ 75 ksi, 1400 and 390 px, 0 console errors, no sideways scroll); `tests/smoke/rebar-comp-lap.mjs`; `node tests/check-syntax.mjs`.
- **Saved data:** none touched (the hook result object gains `big`, not saved).
- **(a) γ3, no change:** the γ3 select is in the Beam Capacity frame (`G3_SPECS`, CBL1, #1005): 0.67 A615 Gr 60, 0.75 A615 Gr 75, 0.76 A615 Gr 80, 0.75 A706 Gr 60, 0.80 A706 Gr 80, 0.67 A1035 Gr 100, re-checked today against AASHTO LRFD 10th Ed. Art. 5.6.3.3. A saved `S.mat.gamma3` = 0.76 opens as "0.76 — A615 Gr 80" and keeps 0.76 (`cbcG3Key()`). The rebar calculator has no γ3.
- **(c) λ in compression development, no change:** AASHTO Eq. 5.10.8.2.2a-1 divides by λ: applied since CBH3 (#972). ACI 318-19 §25.4.9.2 has λ in expression (a) only (λ from Table 25.4.9.3): applied that way (`calcComp`, ACI branch). No "λ not applied" notice exists. Check: AASHTO #8, f_y 60 ksi, f′c 4 ksi, λ = 0.75: max(18.9, 18.0)/0.75 = 25.2 in, before and after.
- **Other copies:** `ACI Rebar Development Length.html` is a redirect page (RBRT); pointer entry in its fix log.
- **Open items:** none.

## 2026-12-13 — CBC-1: rebar-redirect smoke waits for the offer, not a fixed 800 ms   [tests only; no tool change]
- **Request:** pending note (2026-12-09, PS Bridge Revit chat): `tests/smoke/rebar-redirect.mjs` flaked in CI (run 48301726209): in the "separate storage" case `document.getElementById('offer')` was read after a fixed 800 ms wait, before the redirect page had shown the offer.
- **Where:** `tests/smoke/rebar-redirect.mjs`, the "separate storage (Firefox / Safari case …)" block, anchor `const R = await openPage(RED, { vw: 390, vh: 844, ls: oldLS });`.
- **Before:** `{ const R = await openPage(RED, { vw: 390, vh: 844, ls: oldLS }); await R.p.waitForTimeout(800);`
- **After:** `{ const R = await openPage(RED, { vw: 390, vh: 844, ls: oldLS });` then `await R.p.waitForSelector('#offer:not([hidden])', { state: 'visible', timeout: 15000 }).catch(() => {});` (if the page forwards instead, the existing "offer shown" check fails as before).
- **Check case:** `node tests/smoke/rebar-redirect.mjs`: ALL PASS (offer shown with the two rows "Last session …" and "Saved project: Pier 3 laps"; cases A–C unchanged).
- **Governing provision / formulas / units / saved data:** none changed (test only; `ACI Rebar Development Length.html` and `Concrete Beam Capacity.html` unchanged). **Other copies:** none.

## 2026-12-13 — X-5: the AASHTO hook ℓ_dh now comes from shared/aashto-hook.js   [refactor: no result changes]
- **What:** in the Rebar Development frame (`suite-frame-dev`), `calcHook(inp,f)`, AASHTO branch: the inline ℓ_dh code moved verbatim to `shared/aashto-hook.js` (`SharedAashtoHook.ldh`, fixlog/shared-aashto-hook.md); the branch now calls it with the frame's inputs and factors. The frame loads `<script src="shared/aashto-hook.js">` after `shared/github-sync.js`. The ACI branch is unchanged.
- **Before** (anchor `function calcHook(inp,f){`, AASHTO branch): `const Dmin = f.barNum<=8 ? 6 : (f.barNum<=11 ? 8 : 10); … const ldh=Math.max(ldh_calc,min1,min2); return {Dmin,Rmin,Rentered,R,…,ldh,gov: …};`
- **After:** `return SharedAashtoHook.ldh({db:f.db, Ab:f.Ab, barNum:f.barNum, fc:f.fcA, fc4:f.fc4, fy:f.fy_ksi, excess:f.excess, lambda:f.lambda, lamRl:f.lam_rl, coated:parseFloat(inp.hookEpoxy)>1, lamRc:f.lam_rc, lamRcRaw:f.lam_rc_raw, lamRc0:f.lam_rc0, lamRc0Raw:f.lam_rc0_raw, confined:inp.hookConfined, R:inp.hookR});`
- **Governing provision:** unchanged (AASHTO LRFD 10th Ed. 5.10.8.2.4a; C5.10.8.2.4 for #14 / #18). **Check case:** #8, f'c 4, f_y 60: ℓ_dh = 55.479 in, before and after.
- **How verified:** `tests/engine/shared-aashto-hook.test.mjs`, the old and new frame code over 5,376 AASHTO input sets, every returned field identical; smokes rebar-big-hook, rebar-comp-lap, rebar-redirect, cbc-drawing-marks, cbc-bar-size.
- **Saved data (§5):** none. **Other copies:** the abutment calculator has its own simpler hook ℓ_dh (stem dowels, ABCHK; keeper bars, AB-4); it is not changed.

## 2026-12-24 — PR #2205 (review of the graphics, units and layout: CBSEC, CBASV, ASBAR, RBFIG, CBSYM, CBNLD; display only)

Engineer's request: deep review of the suite, in particular the graphics (accurate, to scale, clearer) and the formatting of inputs and outputs. **No computed result changes.** Old and new page compared: every number of `CC` and `allChecks()`, every number printed in the Report, the ASD results in both senses and the development and splice results (27 sets, six sections in ACI and AASHTO, about 20,000 values): identical. Calculation findings of the same review are in `pending/Concrete Beam Capacity.md`, for the engineer's decision. The frames are escaped `srcdoc` text (`&` as `&amp;`, `"` as `&quot;`); the code below is unescaped.

### CBSEC. Beam Capacity: section, elevation, force diagram and 3-D view   [display only]
- **`svgSection(neg)`** (whole function replaced): one scale; the bars at their true diameter; the stirrup as one bent bar with its bend radius and 135° hooks (`cbdwStirHook`, as the drawing sheets), the interior legs evenly spaced (their places are not an input: stated in the figure's note); a callout per layer ("T1: 4-#8, A_s = 3.16 in²"), for the stirrups, skin bars, T&S bars and A_ℓ; h, d of every layer, b_w, b_f and h_f dimensioned; the extreme compression fibre marked. Before: stirrup without bends or hooks, layers named only by letters, texts over each other. A one-way slab strip is drawn with dashed sides.
- **`barXs(n,db,s)`**, slab strip. Before `m=cbcSlabAct()?Math.round(n):Math.max(1,Math.floor((x1-x0)/sp+1e-9)+1)` (x0, x1 inside a side cover that a strip does not have); after `m=cbcSlabAct()?Math.round(n):Math.max(1,Math.round(bw/sp))`. **Check case:** b = 12 in, #5 @ 4 in: A_s = 0.31(12/4) = 0.93 in², i.e. 3 bars; drawn 2 before, 3 now (sketches, 3-D view, drawing sheet). `cbcStBars()`: x0, x1 = ∓b_w/2 for a strip (it stopped at a side cover).
- **`svgElevation()`**: break lines at both ends, the underside of a T-beam's flange, bars on the compression side as solid blue lines (were dashed, which reads as hidden).
- **`govSmaxInfo(row)`**: with a row, that combination's limit; without one (the elevations and the drawing sheet) the smallest limit of all the combinations (`CC.combos.map(govSmaxInfo)`, minimum `smax`). Before: the limit of the overall governing combination only. **Check case:** b_w 14, h 28, c_c 2, #4 stirrups, U1 (M 320, V 62, T 9) and U2 (M −70, V 62, T 0), U2 governing overall: green band to 12.56 in (ACI 9.7.6.2.2) before, to p_h/8 = 2(9.5 + 23.5)/8 = 8.25 in (ACI 9.7.6.3.3) now. The Detailing and Torsion checks already used both limits.
- **`cbcForceSVG`**: section up to 300 px wide (200), text over lines with a white edge, room for the lever arms, forces in kip ("k" before), a shallow c dimensioned with outside arrows.
- **`plotStrain`, `plotDCR`**: subscripts, labels off the points; the D/C chart has the ratio on each bar (up to 8 combinations) and no "Torsion" legend entry when no combination has torsion.
- **`cbc3DScene`**: stirrups as round bent bars with hooks (`THREE.TubeGeometry` along the section drawing's line) and interior legs; were four square bars. `build3D`: start distance 1.15 (was 1.7) times the larger of length and h, device pixel ratio up to 2.
- **Drawing sheet 1**: `[4,8,12,16,24]` (was `[8,12,16,24]`): 3" = 1'-0" when the section fits.

### CBASV. Capacity curves (Visuals)   [display only]
- **`plotAssistM`**: varies the outermost layer in tension under the combination with the largest flexure D/C; `outerTensionIndex(neg)` (was `outerTensionIndex()`, always the bottom layer). **Check case:** the T-beam above with M_u = −90 governing: the curve was flat at 116 kip-ft whatever the number of (bottom) bars; now top layer T3, 116 with 2 and 370 with 8 #6 bars. Up to 1.5 times the current number of bars (was 8).
- **`plotAssistV`**: the permitted range ends at `govSmaxInfo(row)` of the combination with the largest shear D/C. Before: a second rule, d/2 or d/4 by the V_s **provided** at each spacing, no torsion limit; ACI 318-19 Table 9.7.6.2.2 goes by the **required** V_s, as the Detailing check does.
     ```js
     function plotAssistV(divId){
       const host=document.getElementById(divId); if(!host) return;
       if(!window.Plotly){ host.innerHTML=""; return; }   /* note already shown by plotAssistM */
       if(!S.stir.present){ host.innerHTML='<div class="infoBox">Stirrups are switched off, so a spacing curve does not apply.</div>'; return; }
       const gov=cbcAsRow("dcV","Vu")||CC.govRow, info=govSmaxInfo(gov), sm=info?info.smax:Infinity;
       const A={x:[],y:[]}, N={x:[],y:[]}, top=Math.max(24,Math.ceil(S.stir.s*1.15));
       const at=sp=>shear(gov.F,Math.abs(gov.Mu),Math.abs(gov.Vu),sp).phiVn;
       for(let sp=1;sp<=top+1e-9;sp+=0.25){ const T=sp<=sm+1e-9?A:N; T.x.push(sp); T.y.push(at(sp)); }
       if(isFinite(sm)&&sm>1&&sm<top){ A.x.push(sm); A.y.push(at(sm)); N.x.unshift(sm); N.y.unshift(at(sm)); }
       const cur=shear(gov.F,Math.abs(gov.Mu),Math.abs(gov.Vu));
       const traces=[
         {x:A.x,y:A.y,mode:"lines",name:"permitted spacing",line:{color:"#1E3A5F",width:2.5},
          hovertemplate:"s = %{x:.2f} in<br>\u03c6V<sub>n</sub> = %{y:.1f} kip<extra></extra>"}];
       if(N.x.length) traces.push({x:N.x,y:N.y,mode:"lines",name:"exceeds s<sub>max</sub>",line:{color:"#DC2626",width:2,dash:"dot"},
          hovertemplate:"s = %{x:.2f} in (NOT permitted)<br>\u03c6V<sub>n</sub> = %{y:.1f} kip<extra></extra>"});
       traces.push({x:[S.stir.s],y:[cur.phiVn],mode:"markers",name:"current design",marker:CBAS_STAR,
          hovertemplate:"current: s = "+fmt(S.stir.s)+" in<br>\u03c6V<sub>n</sub> = "+fmt(cur.phiVn)+" kip<extra></extra>"});
       const Vu=Math.abs(gov.Vu), D=Vu>1e-9?cbcDemLine(Vu,"|V<sub>u</sub>| = "+fmt(Vu)+" kip ("+gov.name+")",true):null, shapes=D?[D.s]:[], annos=D?[D.a]:[];
       if(isFinite(sm)&&sm<top){ shapes.push({type:"line",yref:"paper",y0:0,y1:1,x0:sm,x1:sm,line:{color:"#166534",width:1.4}},{type:"rect",yref:"paper",y0:0,y1:1,x0:sm,x1:top,fillcolor:"#FEE2E2",opacity:0.45,line:{width:0},layer:"below"});
         annos.push({x:sm,yref:"paper",y:1,yanchor:"top",xanchor:sm>0.55*top?"right":"left",text:" s<sub>max</sub> = "+fmt(sm)+" in, "+info.src+" ",showarrow:false,font:{size:11,color:"#166534"}}); }
       Plotly.newPlot(host,traces,CBAS_L("\u03c6V<sub>n</sub> and the stirrup spacing ("+S.stir.legs+"-leg #"+S.stir.size+")","stirrup spacing, s (in)","\u03c6V<sub>n</sub> (kip)",
         {xaxis:{range:[0,top]},top:{shapes,annotations:annos}}),{displayModeBar:false,responsive:true});
     }
     ```

### CBNLD. Status chip with no loads   [display only]
- **`updateStatusChip`**: when no check fails and every factored M_u, V_u and T_u is zero the chip reads "NO LOADS" (tooltip: the detailing checks pass, largest ratio). Before: "DCR 1.00 ✓", from the clear-cover ratio, which reads as a passing design.

### ASBAR. ASD Beam Calcs: both section figures   [display only]
- **`asdSecSVG`, `asdDim`** (new), **`drawSection`**, **`asdStressSVG`** (replaced): drawn the way up the beam is built. Before, under negative moment, a T-beam was drawn with the compression block across the **flange**, though the calculation (correctly) uses the web, b_w, with the bottom in compression. **Check case:** b_w 14, b_eff 60, h 28, negative: kd = 4.55 in, now at the bottom, 14 in wide.
- The bars are those of Beam Capacity at their depth and size: the message `sharedInputs` (`derive()` in the Beam Capacity frame) also carries `bars_pos`, `bars_neg` ([{n,size,db,d}]) and `side` (cover + stirrup), kept in `ASDBARS` in memory only: not saved, not used in a calculation, drawn only when their area agrees with A_s. Without them, a line at d as before.

### RBFIG. Development & Splice: hook, bar and chart   [display only]
- `hookSchematic`, `schematicSVG`: the concrete shown from the critical section / one concrete surface at the left, one typeface and bar colour with the other tabs. `drawChart`, `chartLayout`: the current design marked and labelled; the legend read "#" with no number; axes from 0; subscripts.
- The c_b row read "Lesser of cover and half clear spacing"; now "Lesser of the distance from the bar centre to the nearest concrete surface and half the centre-to-centre bar spacing" (ACI 318-19 25.4.2.4; the value and its use are unchanged). The empty "Calc Date" row of the title block is hidden (its field and saved value are kept).

### CBSYM. Symbols and units   [display only]
- New `shared/symbols.js` (fixlog/shared-symbols.md) loaded by the three frames: "M_u" typed as text is shown with a real subscript on the pages, in the SVG figures and in the Reports (`mrModel()` of Beam Capacity and ASD ends with `return window.SharedSymbols?SharedSymbols.model(M):M;`). Several hundred raw underscores before (360 in one Report).
- `text-transform:uppercase` removed from the card titles and table headings that hold symbols or units (they showed "M_U (K-FT)", "Ψ" for ψ, "D_b (IN)").
- "k-ft", "k-in" → "kip-ft", "kip-in" on every page: the Reports already used kip-ft.

- **How verified:** new `tests/smoke/cbc-figures.mjs` (measures the drawings against the inputs, the charts against the checks, every page for symbols and units; fails on the code before); all `cbc-*` and `rebar-*` smokes, `dxf-print-sheets`, `phone-layout` (cbc, aci), `decimal-entry`, `project-library`, `home-projects`; engine `cbc-*`, `shared-aashto-hook`; `check-syntax`. Expected texts changed in `cbc-lineloads` (kip-ft; b_(trib)), `cbc-bar-size` (chip NO LOADS), `cbc-slab-st-drawings` (T&S bar through the strip, ±6 in).
- **Saved data (§5):** unchanged.
- **Other copies:** none (`Spread Footing.html` and `Light Pole and Sign Post.html` have their own section figures).

## 2026-12-24 — PR #2205 (CALCULATION FIXES of the 2026-12-24 review: CBOL, CBTF, CBSP, CBLY, CBEC, CBC1, CBRC, CBOT, CBCT, CBFW, CBTB, CBTH, CBLE, CBFY, CBAR, ASRF, DSE, DSR, DSH, DSB)   [CALCULATION CHANGES]

Items 1 to 26 of the "Questions for the engineer" of `pending/Concrete Beam Capacity.md`; the engineer approved the recommendation of each. Each provision was read in the code text (ACI 318-19; AASHTO LRFD 10th Ed.; MBE 4th Ed.) before the change. The three frames are escaped `srcdoc` text (`&` as `&amp;`, `"` as `&quot;`); the code below is unescaped. The exact before / after code of every edit is at the end of this entry, by frame and function (tags in the comments). Units: kip, in, ksi, kip-ft. "Before → after" are values of the tool.

**Decisions reversed or closed:** CBTF reverses **CBC-O10** (T-beam torsion with the web alone, kept 2026-10 as conservative) for T_cr and A_ℓ,min; the threshold torsion keeps the web alone. CBEC closes **CBC-O4** (AASHTO ε_cl for high-strength bars). DSH corrects the ψ_o wording of edit F5 (2026-10-04).

### Label under a select box (Beam Capacity inputs; display only)
- **Where:** CSS of the Beam Capacity frame. **Before:** `.fRow:has(>select){flex-wrap:wrap;row-gap:0}`. **After:** `row-gap:4px`. A select box on its own line covered the subscript of the label above it ("A_s,min").

### CBOL. (1) Shear with torsion: only the two outer legs of the stirrup count   [more conservative with more than 2 legs]
- **Where:** `torsion()` (`nOut`, `Av_s`, `comb`, `comb_prov`), `cbcTorDesA()` (AASHTO), `computeAll()` (`share.av_prov`), `detailing()` (`dAvMin`), `cbcOuterTx()` (new, the note), Shear and Torsion tabs, Report.
- **Problem:** every leg was credited for A_v + 2A_t. The interior legs do not resist torsion. `(A_v + 2A_t)/s` provided was also A_v/s of all legs plus 2A_t/s, i.e. the outer legs twice (used by the minimum of 9.6.4.2 only).
- **Provision:** ACI 318-19 R9.5.4.3, R9.6.4.2 (with more than two legs only the legs next to the sides of the beam are considered); 22.7.6.1; 9.6.4.2. AASHTO 5.7.3.6.1 adds the shear and torsion steel but does not say which legs: the same two legs are used (conservative). Where torsion may be neglected all legs count for shear, as before.
- **Check case:** b_w 20, h 30, 6-#9, #4 closed, 4 legs at 6 in, V_u 110, T_u 70, A_ℓ 3. Needed (A_v + 2A_t)/s = 0.1041 in²/in. Provided 4(0.20)/6 = 0.1333 (D/C 0.781 PASS) → 2(0.20)/6 = 0.0667 (D/C **1.562 FAIL**), the same as a 2-leg stirrup; shear on the steel left after torsion D/C 0.757 → **1.704**.

### CBTF. (2) T-beam: A_cp and p_cp with the overhanging flange for T_cr and A_ℓ,min   [more conservative for T-beams]
- **Where:** `cbcTorFlg()` (new), `torsion()` (`Tcr`, `AlT1`), `cbcTorFlgBlock()`, `cbcTorFlgTx()`, Report topic, Validation note.
- **Before:** `Tcr=4.0*lam*rtT*(Acp*Acp/pcp)/1000`, `AlT1=5*rt*Acp/(fyl*1000)` with A_cp = b_w h. **After:** the same with `TF.Acp`, `TF.pcp`: overhang each side b_o = min(h − h_f, 4h_f, overhang entered), A_cp = b_w h + n b_o h_f, p_cp = 2(b_w + h) + 2n b_o; neglected where A_cp²/p_cp is smaller with it.
- **Provision:** ACI 318-19 9.2.4.4(a), (b); 22.7.5.1; 22.7.3.2 (a compatibility torsion may be reduced to φT_cr: too small a T_cr is unsafe); 9.6.4.3. T_th keeps the web alone (smaller, so torsion is considered earlier).
- **Check case:** b_w 14, h 28, b_f 60, h_f 6, f′c 4, #4 at 6, compatibility, T_u 40: b_o = min(22, 24, 23) = 22; A_cp = 392 + 2(22)(6) = 656 in²; p_cp = 84 + 4(22) = 172 in; T_cr = 4√4000(656²/172)/12,000 = 52.75; φT_cr = **28.92 → 39.56** kip-ft. A_ℓ,min = 5√4000(656)/60,000 − 0.0333(66) = 3.457 − 2.200 = **0 → 1.257 in²** (web alone: 2.066 − 2.200 < 0).

### CBSP. (3) Clear spacing of every layer of both faces   [more conservative]
- **Where:** `detailing()`, `dSpace` (now "Bar clear spacing (every layer)"; the worst layer is worked, the others listed). Before: the outermost tension layer only.
- **Provision:** ACI 318-19 25.2.1; AASHTO 5.10.3.1.1 (bars of a horizontal layer). The bars of a layer are taken evenly spread between the stirrup legs of the web.
- **Check case:** b_w 12, cover 2, #4 stirrups, 2-#8 outside and 6-#8 inside: outer (12 − 4 − 1 − 2)/1 = 5.00 in PASS → inner (12 − 4 − 1 − 6)/5 = **0.20 in < 1.333 in FAIL**.

### CBLY. (4) AASHTO clear distance between layers   [more conservative for bars over 1 in, AASHTO]
- **Where:** `detailing()`, `dLayer`. Before 1.0 in, cited 5.10.3.1.2, tension face only. After max(1.0 in, d_b), 5.10.3.1.3, either face. ACI (25.2.2) stays at 1 in.
- **Check case:** 4-#11 + 4-#11, 1.00 in between layers: required 1.00 PASS → **1.41 in FAIL**.

### CBEC. (5) AASHTO compression-controlled strain limit   [more conservative above 60 ksi; ≤ 60 ksi a hair less]
- **Where:** `aashtoEcl(fy)` (new), `phiFlex()` AASHTO branch, `cbcEclTex()` (Flexure Step 5, Report). Before f_y/E_s for every grade.
- **Provision:** AASHTO LRFD 10th Ed. 5.6.2.1: f_y/E_s but not over 0.002 for f_y ≤ 60 ksi; 0.004 at 100 ksi; linear between.
- **Check case:** f_y 80: ε_cl = f_y/E_s = 0.00276 → 0.002 + 0.002(20)/40 = **0.00300**; at ε_t = 0.003 φ 0.763 → 0.750. Grade 60: 0.00207 → **0.00200**: at ε_t = 0.0035 φ = 0.75 + 0.15(0.0035 − 0.002)/0.003 = 0.823 → 0.825.

### CBC1. (6) Crack control with one tension bar   [new check, was N/A; ACI]
- **Where:** `detailing()`, `dCrack` (`one`). **Provision:** ACI 318-19 24.3.3 (the width of the extreme tension face may not exceed the spacing limit of Table 24.3.2). AASHTO 5.6.7 has no such rule: N/A as before.
- **Check case:** b_w 16, 1-#11, cover 2, #4: f_s = 40: min(15 − 2.5(2.5), 12) = 8.75 in; 16 in > 8.75 in: N/A → **FAIL**.

### CBRC. (7) One list of checks per load combination   [no new formula; the combination status can change from PASS to FAIL]
- **Where:** `cbcRowChecks(r)` (new) → `r.chk`; `computeAll()` (`dcT`, `worst`), `allChecks()`, Summary matrix (torsion in both codes; AASHTO "Long. steel" and "Min. steel" columns), Validation tab (every failing `r.chk` and the deflection), Torsion table (three D/C columns), D/C chart, Report rows.
- **Before:** `worst=Math.max(dcM,dcV_eff,dcT,detWorst,szA?szA.dcr:0)` with ACI `dcT` = the torsional strength alone. Left out: ACI 22.7.7.1 and V + T, AASHTO 5.7.3.5 and 5.6.3.3. The header chip had them. **After:** the largest of all.
- **Check case:** the CBOL case: combination worst 0.833 → **1.704**.

### CBOT. (8) Loads left out (ACI 5.3.2): also for T_u and for the other sign of M_u   [adds rows]
- **Where:** `cbcBuildCombos(svc,opt)`, `cbcOmitWhy()` (new), rules text. A row with loads left out is made where |M_u|, |V_u| **or |T_u|** (when torsion is used) grows, and one more where it gives the largest positive or negative M_u of the whole table.
- **Provision:** ACI 318-19 5.3.2 (the effect of loads not acting at the same time is investigated).
- **Check cases:** T: D 50, L_r −30: 1.2D + 1.6L + 0.5L_r: T_u 45 → row "L_r omitted" **60**. M: D −20, L +20, L_r = S = R = −40: largest positive M_u was −12 (no positive moment at all) → **+8** (1.2(−20) + 1.6(20), L_r omitted).

### CBCT. (9) Lateral support of the compression bars   [new checks `dCompS`, `dCompB`]
- **Where:** `detailing()`. Applies where the compression bars are needed: φM_n without them < |M_u|, or (ACI) ε_t meets 9.3.3.1 only with them. Slabs: N/A with a note. Not checked, stated: which bars a corner holds (9.7.6.4.4).
- **Provision:** ACI 318-19 9.7.6.4.1 to .4: #3 for bars to #10, #4 above; s ≤ min(16d_b, 48d_s, least dimension). AASHTO 5.10.5 → 5.10.4.3: same sizes, s ≤ min(least dimension, 12 in).
- **Check case:** b_w 12, h 24, 8-#9 in two layers, 2-#6 top, #3 at 13 in, M_u 480: s_max = min(12, 18, 12) = 12 in: not checked → **13 > 12 FAIL**; #3 for #6: OK. AASHTO with #11 top bars: 0.375 < 0.500 in **FAIL**.

### CBFW. (10) Effective flange width   [new checks `dFlgW`, `dFlgT`, ACI]
- **Where:** `detailing()`, Section Geometry inputs (flange condition, s_w, ℓ_n), `cbcFlgIn()`. b_f is still used as entered; the check fails where it is over the limit. s_w or ℓ_n blank: that term is not checked, and the check says so.
- **Provision:** ACI 318-19 Table 6.3.2.1 (each side the least of 8h_f, s_w/2, ℓ_n/8; one side 6h_f, s_w/2, ℓ_n/12); 6.3.2.2 (isolated: h_f ≥ 0.5b_w, b_f ≤ 4b_w). AASHTO 4.6.2.6: a note only.
- **Check case:** b_w 14, h_f 6, b_f 60, s_w 46, ℓ_n 20 ft: 14 + 2 min(48, 23, 30) = **60 in** OK; one side 14 + min(36, 23, 20) = **34 in** FAIL; isolated 4(14) = 56 in FAIL, h_f 6 < 7 FAIL.

### CBTB. (11) Diameter of the longitudinal torsion bars   [new check `dTorDb`]
- **Where:** `detailing()`, input "Size of the A_ℓ bars". **Provision:** ACI 318-19 9.7.5.2 (was cited as 9.7.6.3.4): d_b ≥ max(0.042s, 3/8 in). Size not entered: N/A with the minimum stated.
- **Check case:** s 10: 0.420 in; #3 = 0.375: **FAIL**.

### CBTH. (12) Minimum depth where the deflection check passes   [less conservative, as the table allows]
- **Where:** `cbcMinHDefl()` (new), `detailing()` `dMinH`. **Provision:** ACI 318-19 9.3.1.1 with 9.3.2.1 (7.3.1.1 with 7.3.2.1 for slabs): the table applies unless the calculated deflection limits are satisfied. Used only where the deflection check is for the same span and support condition, leaves out no moment typed by hand, and passes; otherwise the row says why not.
- **Check case:** 12 × 18, 4-#9, simple span 28 ft: h_min = 28(12)/16 = 21 in. w_D = w_L = 0.15 klf: deflection D/C 0.207 and 0.558: FAIL → **N/A (not required, 9.3.2.1)**. w_D = w_L = 0.5 klf (2.37), or M_D = 5 kip-ft typed: still **FAIL**.

### CBLE. (13) Crack control, lightweight concrete: E_c   [ACI, λ < 1, "calculated f_s" only; f_s larger]
- **Where:** `serviceSteelStress()`. Before E_c = 57,000√f′c. After `cbcDeflE()`: w_c^1.5·33√f′c, w_c of Minimum Thickness or 90 pcf (the low end of the range) when not entered, as the deflection check. **Provision:** ACI 318-19 19.2.2.1(a); (b) is for normalweight concrete.
- **Check case:** f′c 4, w_c 90: 3,605 → 90^1.5(33)√4000 = **1,782 ksi**, n 8.04 → 16.27.

### CBFY. (14) f_y above 100 ksi is an input error   [was a warning]
- **Where:** `validate()`. ACI 318-19 Table 20.2.2.4(a); AASHTO 5.4.3.1. The ACI warning above 80 ksi now says what the table says (100 ksi, except moment frames resisting earthquake effects). **Check case:** f_y 101: results shown → **INPUT INVALID**.

### CBAR and citations. (15)   [text only]
- 22.5.10.5.3 → **22.5.8.5.3** (V_s, 3 places); 9.7.6.3.4 → **9.7.5.2**; AASHTO mode cited ACI 22.2, 20.2.2.1 and 21.2.2.1 in the flexure steps → AASHTO **5.6.2.1, 5.6.2.2, 5.6.3.2.5** (`cbcFxRef`), and ACI 24.3.4 in the crack control → **5.6.7**.

### ASRF. (16, 17, 18, 19) ASD Beam Calcs: no rating without a live load moment   [status only; every RF with M_LL+I > 0 unchanged]
- **Where:** `compute()` (`rf_inv`, `rf_op`), `asdLv()`, `asdNoLL()`, `asdLvs()`, `asdRptSt()` (new), chip, Summary, Analysis tab, check panel, Report; `defaultState()`.
- **Before:** M_LL+I = 0 gave RF = ∞: "RF — ✓", "Section rates adequately", even with M_DL 400 against M_all 25.9 kip-ft. **After:** "NOT RATED"; M_DL above M_all: **FAIL** ("M_DL > M_all") with or without a live load. A negative M_LL+I is not rated (it gave a negative or reversed RF). New pages start with blank moments (were 250 and 400: RF −0.56 before anything was entered); saved files keep theirs.
- Notes added (tab, input card, Report): sign of the moments in the negative sense; M_LL+I includes impact and distribution (MBE 4th Ed. 6B.6.4, 6B.6.3); Eq. 6B.4.1-1.
- **Pinned (19):** the T-beam of MBE Example A2B: M 254.5 / 353.4 kip-ft, RF **0.92 / 1.55** (n = 9, stem included); by hand with n = 10 and the stem neglected 253.5 / 352.1, 0.91 / 1.54.

### DSE. (20) Development & Splice: the coating factor 1.2 against c_b   [REVIEW line; ℓ_d still uses the factor selected]
- **Where:** `coatCheck()`, `coatBlock()`, `rbCoat()` (new), `validate()`, `buildDashboard()`. **Provision:** ACI 318-19 Table 25.4.2.5, AASHTO 5.10.8.2.1b: 1.5 where the cover is less than 3d_b or the clear spacing less than 6d_b. c_b is measured to the bar centre, so both limits are c_b ≥ 3.5d_b.
- **Check case:** #8, c_b 1.5 < 3.5 in, "1.2": no message → **REVIEW**, ℓ_d **56.9 → 71.2 in** stated (AASHTO 63.1 → 78.8 in).

### DSR. (21) Bar Schedule: factors of each size   [changes rows of the other sizes]
- **Where:** `schedRows()`, `schedNotes()` (new), `tabBatch()`, Report. With 1.2 selected, another size with c_b < 3.5d_b takes 1.5 (mark ¹); the selected size keeps the values of its tabs (mark ²). Class A is for the selected bar's A_s only: the other sizes take Class B, and the class is printed. A note says which inputs (c_b, A_tr, s, n) are common to every row.
- **Check case:** c_b 1.5, "1.2": #9 72.4 → **90.5 in**. Class A, uncoated: #9 60.4 (A) → **78.5 in (B)**.

### DSH. (22, 23, 25) Hook factors and ties: text   [no value changes]
- ψ_o = 1.0: a **column** core with side cover ≥ 2.5 in, or side cover ≥ 6d_b (Table 25.4.3.2); "or structural-wall core" removed. #8 in a wall core with less than 6d_b: 23.9 (1.0) → 29.9 in (1.25), to be selected by the user. ψ_r = 1.0: A_th ≥ 0.4A_hs or s ≥ 6d_b, #11 and smaller, now stated at the box. 25.4.3.4 (ties at a discontinuous end, ≤ 3d_b, the first within 2d_b) stated on the tab, at the input and in the Report; not checked.

### DSB. (24) ACI tension lap splices: the 12 in minimum of ℓ_d is not multiplied   [less conservative for short bars]
- **Where:** `calcTensSplice()` (`ldBase`), Tension Splice tab, Report. **Provision:** ACI 318-19 25.5.2.1: Class B the greater of 1.3ℓ_d and 12 in, with ℓ_d of 25.4.2.1(a) (without the 12 in of (b)). AASHTO 5.10.8.4.3a unchanged.
- **Check case:** #3, f′c 4, f_y 60, c_b 1.5: ℓ_d by (a) = 8.54 in: 1.3(12) = 15.6 → max(11.10, 12) = **12.0 in**. #8: 1.3(47.43) = 61.7 in, unchanged.

### Citations of Development & Splice. (26)   [text only]
- Compression laps of different bar sizes 25.5.5.2 → **25.5.5.4**; cap 1.7 on ψ_tψ_e 25.4.2.4 → **Table 25.4.2.5, footnote**; λ_rc: the expression is Eq. 5.10.8.2.1c-**2**, its limits c-**1** (were the other way round).

- **Saved data (§5):** no key or format changed. New optional fields: `sec.bfSide` ("both"), `sec.bfSw`, `sec.bfLn` (0), `tor.AlSize` (""); a file without them opens with these defaults, i.e. "not entered" (tested). An old file can show corrected results.
- **How verified:** new `tests/smoke/cbc-review-2026-12.mjs`: the check cases above; run against the code before, 30 of its 35 checks fail; the other five are the unchanged values. Every number of `CC` and `allChecks()` old against new for six sections in both codes: the only differences are those of this entry; ASD ratings with a live load and the development lengths of three input sets are the same. All `cbc-*` and `rebar-*` smokes, `dxf-print-sheets`, `phone-layout` (cbc, aci), `decimal-entry`; engine `cbc-*`, `shared-aashto-hook`; `check-syntax`. Expected value changed: `tests/engine/cbc-deflection.test.mjs`, crack-control E_c of lightweight concrete (CBLE). `project-library`: its "identical to main" comparisons differ by design for Beam Capacity and ASD; the rest passes, and Development & Splice is identical.
- **Other copies:** none. `Spread Footing.html`, `Light Pole and Sign Post.html`, `Retaining Wall Designer.html` and `BasePlateAnchorDesigner.html` have their own development-length code (Table 25.4.2.5), not compared here.

**Exact before / after code** (`@@ -line,count +line,count @@ function`; line numbers of the unescaped frame)

**Beam Capacity frame (`suite-frame-capacity`)**

````diff
@@ -651,3 +651,3 @@ CBC_LD_KEYS
 const CBC_LD_KEYS=["D","L","Lr","S","R","W","E"];
-function cbcBuildCombos(svc){
+function cbcBuildCombos(svc,opt){
   const C=(svc&&svc.cases)||{}, rev=(svc&&svc.rev)||{}, fL=(svc&&svc.l05)?0.5:1.0;
@@ -667,3 +667,3 @@ cbcBuildCombos
   tpl("5.3.1g",[[["D",0.9],["E",1.0]]]);
-  const rows=[], sig={};
+  const rows=[], sig={}, opp=[], tuOn=!!(opt&&opt.tu);   /* CBOT: opt.tu = T_u is used by the checks */
   T.forEach(t=>{
@@ -680,3 +680,3 @@ cbcBuildCombos
          Every non-empty subset of the row's variable loads (not D; non-zero cases; at most 4, so at most 15 subsets) is left out; the
-         row is added where that increases |M_u| or |V_u| over the full row (each checked on its own), right after its full row, smaller
+         row is added where that increases |M_u| or |V_u| (or |T_u|, CBOT) over the full row (each checked on its own), right after its full row, smaller
          subsets first, named "<full row>, <loads> omitted" (e.g. "…, L and W omitted"). Same skipping rule as above. */
@@ -686,9 +686,13 @@ cbcBuildCombos
       subs.forEach(om=>{
-        const t2=terms.filter(y=>om.indexOf(y)<0), s2=a=>t2.reduce((s,y)=>s+y.f*y.s*val(y.k,a),0), M2=s2("M"), V2=s2("V");
+        const t2=terms.filter(y=>om.indexOf(y)<0), s2=a=>t2.reduce((s,y)=>s+y.f*y.s*val(y.k,a),0), M2=s2("M"), V2=s2("V"), T2=s2("T");
         const why=[]; if(Math.abs(M2)>Math.abs(r.Mu)+1e-9) why.push("M"); if(Math.abs(V2)>Math.abs(r.Vu)+1e-9) why.push("V");
-        if(!why.length) return;
-        const ls=om.map(x=>lab[x.k]), oTx=ls.length<3?ls.join(" and "):ls.slice(0,-1).join(", ")+" and "+ls[ls.length-1];
+        /* CBOT (2026-12-24, engineer decision): also where |T_u| grows (only where T_u is used), and, over the whole table, the row
+           with the largest moment of each sign where no row above reaches it (opp, added below): the other face is then in tension. */
+        if(tuOn&&Math.abs(T2)>Math.abs(r.Tu)+1e-9) why.push("T");
+        const mk=w=>{ const ls=om.map(x=>lab[x.k]), oTx=ls.length<3?ls.join(" and "):ls.slice(0,-1).join(", ")+" and "+ls[ls.length-1]; return {ls,oTx,why:w}; };
+        if(!why.length){ if(M2*r.Mu<-1e-9) opp.push({r,om,t2,M2,V2,T2,mk}); return; }
+        const {oTx}=mk(why);
         const k2=t.eq+"|"+t2.filter(y=>!zero(y.k)).map(y=>y.k+":"+y.f+":"+y.s).join(","), nm=name+", "+oTx+" omitted";
         if(sig[k2]){ sig[k2].merged.push(nm); return; }
-        const o={eq:t.eq,terms:t2,Mu:M2,Vu:V2,Tu:s2("T"),name:nm,merged:[],omit:oTx,omitK:om.map(x=>x.k),why,of:name,full:{Mu:r.Mu,Vu:r.Vu}};
+        const o={eq:t.eq,terms:t2,Mu:M2,Vu:V2,Tu:T2,name:nm,merged:[],omit:oTx,omitK:om.map(x=>x.k),why,of:name,full:{Mu:r.Mu,Vu:r.Vu,Tu:r.Tu}};
         sig[k2]=o; rows.push(o);
@@ -697,2 +701,8 @@ cbcBuildCombos
   });
+  [1,-1].forEach(s=>{   /* CBOT: the largest +M_u and the largest −M_u */
+    const top=rows.reduce((a,x)=>Math.max(a,s*x.Mu),0), b=opp.reduce((a,x)=>s*x.M2>(a?s*a.M2:0)+1e-9?x:a,null);
+    if(!b||s*b.M2<=top+1e-9) return;
+    const {oTx}=b.mk(["S"]), o={eq:b.r.eq,terms:b.t2,Mu:b.M2,Vu:b.V2,Tu:b.T2,name:b.r.name+", "+oTx+" omitted",merged:[],omit:oTx,omitK:b.om.map(x=>x.k),why:["S"],of:b.r.name,full:{Mu:b.r.Mu,Vu:b.r.Vu,Tu:b.r.Tu}};
+    let i=rows.indexOf(b.r)+1; while(i<rows.length&&rows[i].of===b.r.name&&rows[i].eq===b.r.eq) i++;
+    rows.splice(i,0,o); });
   return rows;
@@ -758,3 +768,3 @@ cbcSvcOn
 /* the combinations the checks use: built from the load cases (service mode) or as typed (factored mode, unchanged) */
-function cbcCombos(){ return cbcSvcOn()?cbcBuildCombos(cbcSvcEff()).map(r=>({name:r.name,Mu:r.Mu,Vu:r.Vu,Tu:r.Tu,gen:r})):S.combos; }
+function cbcCombos(){ return cbcSvcOn()?cbcBuildCombos(cbcSvcEff(),{tu:cbcTuUsed()}).map(r=>({name:r.name,Mu:r.Mu,Vu:r.Vu,Tu:r.Tu,gen:r})):S.combos; }
 const CBC_LD_SYM={D:"D",L:"L",Lr:"L_r",S:"S",R:"R",W:"W",E:"E"};
@@ -769,2 +779,6 @@ cbcLdTex
 }
+/* CBOT: why a row with loads left out is there, as text (Load Combinations tab and Report) */
+function cbcOmitWhy(g){ const q={M:"Mu",V:"Vu",T:"Tu"}, up=g.why.filter(a=>q[a]);
+  return (up.length?"leaving it out increases "+up.map(a=>"|"+a+"_u| from "+fmt(Math.abs(g.full[q[a]]))+" to "+fmt(Math.abs(g[q[a]]))).join(" and "):"")+
+    (g.why.indexOf("S")>=0?"leaving it out changes the sense of bending, M_u from "+fmt(g.full.Mu)+" to "+fmt(g.Mu)+" kip-ft: the largest "+(g.Mu<0?"negative":"positive")+" moment of all rows":""); }
 function cbcEqLetter(eq){ return eq.slice(-1); }
@@ -784,3 +798,3 @@ defaultState
     defl:{mem:"floorDmg",sus:0,dur:60},   /* CBDF: deflection, member type (Table 24.2.2), sustained part of the live load (%), duration (months) */
-    sec:{type:"rect",bw:12,h:18,bf:36,hf:6,asminSupport:"determinate"},   /* asminSupport: CBM4, ACI 9.6.1.2 flange in tension */
+    sec:{type:"rect",bw:12,h:18,bf:36,hf:6,asminSupport:"determinate",bfSide:"both",bfSw:0,bfLn:0},   /* bfSide, bfSw (in), bfLn (ft): CBFW, 0 = not entered */   /* asminSupport: CBM4, ACI 9.6.1.2 flange in tension */
     mat:{fc:4,fy:60,fyt:60,dagg:1.0,lambda:1.0,gamma3:0.67,fyt100:false,wc:0},   /* wc: CBL7b, AASHTO unit weight (kcf), 0 = not entered */
@@ -792,3 +806,3 @@ defaultState
     skin:{size:"",s:0},   /* CBM3: skin bars on each side face ("" = none entered) */
-    tor:{present:true,Al:0,theta:45,kind:"equilibrium"},
+    tor:{present:true,Al:0,theta:45,kind:"equilibrium",AlSize:""},   /* AlSize: CBTB, "" = not entered */
     crack:{check:true,fsBasis:"code",fs:40,gammaE:1.0,MsPos:0,MsNeg:0},
@@ -944,2 +958,12 @@ aashtoEtl
 function aashtoEtl(fy){ return fy<=75 ? 0.005 : Math.min(0.008,0.005+0.003*(fy-75)/25); }
+/* CBEC (2026-12-24, engineer decision; closes CBC-O4): AASHTO LRFD 10th Ed. 5.6.2.1, compression-controlled strain limit:
+   f_y/E_s but not over 0.002 for f_y <= 60 ksi, 0.004 at 100 ksi, linear between (was f_y/E_s for every grade). */
+function aashtoEcl(fy){ return fy<=60 ? Math.min(fy/ES,0.002) : Math.min(0.004,0.002+0.002*(fy-60)/40); }
+/* CBAR (2026-12-24): the AASHTO article of the strain-compatibility steps, which cited ACI in both codes (display only) */
+const CBFX={"ACI 22.2.1.2":"AASHTO 5.6.2.1","ACI 20.2.2.1":"AASHTO 5.6.3.2.5","ACI 22.2.2.4.3":"AASHTO 5.6.2.2","ACI 22.2.1.1":"AASHTO 5.6.2.1","ACI 21.2.2.1":"AASHTO 5.6.2.1"};
+function cbcFxRef(r){ return S.code==='AASHTO'&&CBFX[r]||r; }
+/* the limit as worked on the Flexure tab */
+function cbcEclTex(fy){ const v=fmt(aashtoEcl(fy),5);
+  return fy<=60?`\\varepsilon_{cl} = \\min(f_y/E_s,\\;0.002) = \\min(${fmt(fy/ES,5)},\\;0.002) = ${v}\\quad\\text{(5.6.2.1)}`
+    :`\\varepsilon_{cl} = 0.002+0.002\\dfrac{f_y-60}{40} = 0.002+0.002\\dfrac{${fmt(fy)}-60}{40} = ${v}\\quad\\text{(5.6.2.1; 0.004 at 100 ksi)}`; }
 function phiFlex(et,fy,code){
@@ -948,7 +972,7 @@ phiFlex
     /* AASHTO LRFD 10th Ed. 5.6.2.1: tension-controlled limit 0.005 for fy <= 75 ksi, 0.008 at fy = 100 ksi,
-       linear between (was 0.005 for every grade). Compression-controlled limit fy/Es (unchanged). */
-    const etlA=aashtoEtl(fy);
+       linear between (was 0.005 for every grade). Compression-controlled limit aashtoEcl (CBEC). */
+    const etlA=aashtoEtl(fy), eclA=aashtoEcl(fy);
     if(et>=etlA) return {phi:0.90,cls:"Tension Controlled"};
-    if(et<=ety)   return {phi:0.75,cls:"Compression Controlled"};
-    return {phi:0.75+0.15*(et-ety)/(etlA-ety),cls:"Transition"};
+    if(et<=eclA)  return {phi:0.75,cls:"Compression Controlled"};
+    return {phi:0.75+0.15*(et-eclA)/(etlA-eclA),cls:"Transition"};
   }
@@ -1050,3 +1074,4 @@ torsion
   const Tth=1.0*lam*rtT*(Acp*Acp/pcp)/1000;        /* kip-in, 22.7.4.1 */
-  const Tcr=4.0*lam*rtT*(Acp*Acp/pcp)/1000;        /* kip-in, 22.7.5.1 */
+  const TF=cbcTorFlg();                            /* CBTF: A_cp, p_cp with the overhanging flange (9.2.4.4) */
+  const Tcr=4.0*lam*rtT*(TF.Acp*TF.Acp/TF.pcp)/1000;   /* kip-in, 22.7.5.1; CBTF: was the web alone */
   /* ACI 22.7.3: where torsion arises from compatibility in an indeterminate
@@ -1073,4 +1098,9 @@ torsion
   /* minimums */
-  const Av_s=S.stir.present?(S.stir.legs*REBAR[S.stir.size].a)/s:0;
-  const comb=Av_s+2*At_s;
+  /* CBOL (2026-12-24, engineer decision): ACI 318-19 R9.5.4.3 and R9.6.4.2: with more than two legs only the legs next to the
+     sides of the beam count in (A_v + 2A_t)/s; the interior legs do not resist torsion. nOut = the legs counted. The stirrup
+     provided serves both A_v and 2A_t, so (A_v + 2A_t)/s provided is the area of those legs over s, once (comb was A_v/s of all
+     legs plus 2A_t/s, the outer legs twice). */
+  const nOut=Math.min(2,S.stir.legs);
+  const Av_s=S.stir.present?(nOut*REBAR[S.stir.size].a)/s:0;
+  const comb=Av_s;
   const combMin=Math.max(0.75*rt*bw/(fyt*1000),50*bw/(fyt*1000));
@@ -1082,3 +1112,3 @@ torsion
   /* 9.6.4.3: A_l,min = lesser of (a) [A_t/s] and (b) [25b_w/f_yt], i.e. the larger of the two credits */
-  const AlT1=5*rt*Acp/(fyl*1000);
+  const AlT1=5*rt*TF.Acp/(fyl*1000);           /* CBTF: A_cp by 9.2.4.4 (flange included; larger A_l,min); was the web alone */
   const AtsCredit=Math.max(At_s,AtsFloor);
@@ -1101,3 +1131,3 @@ torsion
   const comb_req = Av_s_req + 2*At_s_req;
-  const comb_prov = Av_s;                                        /* legs*a/s */
+  const comb_prov = Av_s;                                        /* CBOL: the outer legs, nOut*a/s */
   const combVT_OK = negligible || comb_req <= comb_prov + 1e-9;
@@ -1108,3 +1138,3 @@ torsion
     vV,vT,lhs,rhs,sizeOK:lhs<=rhs,
-    Av_s,comb,combMin,combMinOK:comb>=combMin-1e-9,
+    Av_s,nOut,TF,comb,combMin,combMinOK:comb>=combMin-1e-9,
     Al_min,AlMinOK:Al>=Al_min-1e-9,
@@ -1114,2 +1144,16 @@ torsion
     dbMin:Math.max(0.042*s,0.375)};
+}
+
+/* CBTF (2026-12-24, engineer decision; reverses CBC-O10 for T_cr): ACI 318-19 9.2.4.4, a beam cast with a slab: A_cp and p_cp of
+   the torsional design include an overhanging flange on each side equal to the larger projection of the beam above or below the
+   slab, not over 4h_f; (b) neglected where A_cp²/p_cp comes out smaller than without it. The flange is at the top of this
+   section, so the projection below it is h − h_f. Taken here not over the overhang entered, (b_f − b_w)/2. Used for T_cr (the
+   compatibility reduction of T_u, 22.7.3.2) and the A_cp of A_l,min (9.6.4.3), where the web alone is unconservative; the
+   threshold T_th keeps the web alone (smaller, conservative). */
+function cbcTorFlg(){
+  const {bw,h,bf,hf,type}=S.sec, A0=bw*h, p0=2*(bw+h);
+  if(type!=='tee'||!(bf>bw)||!(hf>0)) return {tee:false,use:false,bo:0,Acp:A0,pcp:p0};
+  const ns=(S.code==='ACI'&&S.sec.bfSide==="one")?1:2;   /* CBFW: slab on one side */
+  const proj=h-hf, lim=4*hf, ent=(bf-bw)/ns, bo=Math.min(proj,lim,ent), A=A0+ns*bo*hf, pc=p0+2*ns*bo, use=A*A/pc>=A0*A0/p0;
+  return {tee:true,use,ns,proj,lim,ent,bo,AcpF:A,pcpF:pc,r0:A0*A0/p0,rF:A*A/pc,Acp:use?A:A0,pcp:use?pc:p0};
 }
@@ -1172,3 +1216,3 @@ serviceSteelStress
   if(!(Ms>0)) return null;
-  const E=Eov||concreteE(), n=ES/E.Ec;
+  const E=Eov||(S.code==='ACI'?cbcDeflE():concreteE()), n=ES/E.Ec;   /* CBLE (2026-12-24, engineer decision): ACI, lightweight: E_c = w_c^1.5·33√f'c (19.2.2.1(a)) as the deflection check (was 57,000√f'c); normalweight unchanged */
   const G=layerGeom(neg);
@@ -1209,3 +1253,3 @@ fsDeriv
    ["n = \\dfrac{E_s}{E_c}",`n = \\dfrac{29{,}000}{${fmt(SS.Ec,0)}} = ${fmt(SS.n,2)}`,
-    "Modular ratio used to transform the reinforcement into equivalent concrete."],
+    "Modular ratio used to transform the reinforcement into equivalent concrete."+(S.code==='ACI'&&S.mat.lambda<1?" Lightweight concrete: w_c = "+fmt(S.minh.wc>0?S.minh.wc:90,0)+" pcf"+(S.minh.wc>0?" as entered under Minimum Thickness.":", the low end of the range (none entered under Minimum Thickness): the lowest E_c and the larger f_s."):"")],
    ["\\sum A_{tr}\\,\\bar y = 0\\;\\text{about the neutral axis}",
@@ -1357,2 +1401,16 @@ cbcDetRel
 }
+function cbcFlgIn(){ const o={both:"Slab on both sides",one:"Slab on one side (L-beam)",iso:"Isolated T-beam"}, s=S.sec.bfSide||"both";   /* CBFW: the inputs of the effective width check */
+  return [["Flange (effective width, 6.3.2)",o[s]||o.both,""]].concat(s==="iso"?[]:[["Clear distance to the next web, s_w",S.sec.bfSw>0?fmt(S.sec.bfSw):"not entered",S.sec.bfSw>0?"in":""],["Clear span, ℓ_n",S.sec.bfLn>0?fmt(S.sec.bfLn):"not entered",S.sec.bfLn>0?"ft":""]]); }
+/* CBTH (2026-12-24, engineer decision): ACI 318-19 9.3.1.1 / 7.3.1.1: the table of minimum depths applies unless the calculated
+   deflection limits of 9.3.2 / 7.3.2 are satisfied. The Deflection check stands in for it only where it is for the same span and
+   support, leaves out no moment entered by hand, and passes. */
+function cbcMinHDefl(){
+  const R=cbcDeflX(), slb=cbcSlab(), a=slb?"7.3.2.1":"9.3.2.1"; if(!R.on) return {use:false,tx:"The deflection check that could stand in for the table ("+a+") is not calculated: line loads and span are needed (Loads, service mode)."};
+  const sp=+S.minh.span||0, sup=S.minh.sup, why=[];
+  if(Math.abs(R.X.Lc-sp)>0.01*sp) why.push("its span ("+fmt(R.X.Lc)+" ft) is not the span entered here ("+fmt(sp)+" ft)");
+  if(sup!==(R.cant?"cant":"simple")) why.push("it is for a "+(R.cant?"cantilever":"simple span")+", not the support condition entered here");
+  if(R.ent.length) why.push("the moment entered by hand for case "+R.ent.join(", ")+" is not in it");
+  if(!R.chk.every(c=>c.ok)) why.push("it is not satisfied");
+  const dc=R.chk.map(c=>(c.id==="deflI"?"immediate ":"after attachment ")+fmt(c.dcr)).join(", ");
+  return {use:!why.length,dc,tx:"The deflection check (Serviceability tab; D/C "+dc+") does not stand in for the table ("+a+"): "+why.join("; ")+"."}; }
 function detailing(F,sh,neg,govMu,Vu,tor,torD){
@@ -1370,2 +1428,20 @@ detailing

+  /* CBFW (2026-12-24, engineer decision): ACI 318-19 6.3.2.1, effective overhang of a T-beam flange beyond the web: flange both sides,
+     each the least of 8h_f, s_w/2, ℓ_n/8; flange one side, the least of 6h_f, s_w/2, ℓ_n/12; isolated T (6.3.2.2): h_f ≥ 0.5b_w,
+     b_f ≤ 4b_w. s_w (clear distance to the adjacent web) and ℓ_n (clear span) are optional inputs; the terms left blank are named. */
+  if(code==='ACI'&&S.sec.type==='tee'){
+    const side=S.sec.bfSide||"both", bf=S.sec.bf, hf=S.sec.hf, sw=+S.sec.bfSw||0, ln=+S.sec.bfLn||0;
+    if(side==="iso"){
+      add("dFlgW","Effective flange width","ACI 6.3.2.2",bf,4*bw,"\\le","in",bf<=4*bw+1e-6,[["b_f\\le 4b_w",`${fmt(bf)}\\text{ in}\\;${bf<=4*bw+1e-6?"\\le":">"}\\;4(${fmt(bw)})=${fmt(4*bw)}\\text{ in}`,"Isolated T-beam."]]);
+      add("dFlgT","Flange thickness, isolated T-beam","ACI 6.3.2.2",hf,0.5*bw,"\\ge","in",hf>=0.5*bw-1e-6,[["h_f\\ge 0.5b_w",`${fmt(hf)}\\text{ in}\\;${hf>=0.5*bw-1e-6?"\\ge":"<"}\\;0.5(${fmt(bw)})=${fmt(0.5*bw)}\\text{ in}`,"Isolated T-beam."]]);
+    } else {
+      const one=side==="one", kh=one?6:8, kl=one?12:8, t=[[kh*hf,kh+"h_f",`${kh}(${fmt(hf)})`]];
+      if(sw>0) t.push([sw/2,"s_w/2",`${fmt(sw)}/2`]); if(ln>0) t.push([ln*12/kl,"\\ell_n/"+kl,`${fmt(ln)}(12)/${kl}`]);
+      const ov=Math.min(...t.map(x=>x[0])), lim=bw+(one?1:2)*ov, miss=[sw>0?"":"s_w (clear distance to the adjacent web)",ln>0?"":"ℓ_n (clear span)"].filter(Boolean);
+      add("dFlgW","Effective flange width","ACI 6.3.2.1",bf,lim,"\\le","in",bf<=lim+1e-6,
+        [["\\text{overhang}\\le\\min("+t.map(x=>x[1]).join(",\\;")+")","\\min("+t.map(x=>x[2]).join(",\\;")+`)=${fmt(ov)}\\text{ in}`,"Table 6.3.2.1, flange on "+(one?"one side":"each side")+" of the web."+(miss.length?" Not checked, not entered (Section Geometry): "+miss.join(" and ")+"; the limit can be smaller.":"")],
+         [`b_{f,max}=b_w+${one?"":"2"}(\\text{overhang})`,`${fmt(bw)}+${one?"":"2"}(${fmt(ov)})=${fmt(lim)}\\text{ in}\\;${bf<=lim+1e-6?"\\ge":"<"}\\;b_f=${fmt(bf)}\\text{ in}`,""]]);
+    }
+  }
+
   /* outer-layer bar clear spacing */
@@ -1373,20 +1449,27 @@ detailing
   const outer=T.length?T.reduce((a,b)=>a.d>b.d?a:b):null;
-  if(outer && (outer.n>1||cbcSlab())){
-    const slS=cbcSlab()&&outer.s>0;   /* CBSB: slab, clear spacing = s − d_b */
-    const sClear=slS?outer.s-outer.db:(bw-2*cc-2*ds-outer.n*outer.db)/(outer.n-1);
-    const sMin = code==='ACI' ? Math.max(1.0,outer.db,(4/3)*dagg)
-                              : Math.max(1.5*outer.db,1.5*dagg,1.5);
+  /* CBSP (2026-12-24, engineer decision): every layer of both faces (was the outermost tension layer only). ACI 318-19 25.2.1 and
+     AASHTO 5.10.3.1.1 are written for the bars of any horizontal layer. The bars of a beam layer are taken evenly spread between the
+     stirrup legs of the web, as the section figure draws them. The row shows the layer with the largest required / provided. */
+  const spR=F.detail.filter(L=>L.n>1||(cbcSlab()&&L.s>0)).map(L=>{
+    const slS=cbcSlab()&&L.s>0;   /* CBSB: slab, clear spacing = s − d_b */
+    const sClear=slS?L.s-L.db:(bw-2*cc-2*ds-L.n*L.db)/(L.n-1);
+    const t=code==='ACI'?[1.0,L.db,(4/3)*dagg]:[1.5*L.db,1.5*dagg,1.5], sMin=Math.max(...t);
+    return {L,slS,sClear,sMin,t,ok:sClear>=sMin-1e-6,r:sClear>1e-12?sMin/sClear:1e9-sClear,nm:"layer "+(L.i+1)+", "+(L.face==="tension"?"bottom":"top")+" face"}; });
+  if(spR.length){
+    const w=spR.reduce((a,x)=>x.r>a.r?x:a), oL=w.L, sMin=w.sMin;
     const govTerm = code==='ACI'
-      ? (Math.abs(sMin-1.0)<1e-9?"1 in controls":(Math.abs(sMin-outer.db)<1e-9?"d_b controls":"4/3·d_{agg} controls"))
-      : (Math.abs(sMin-1.5*outer.db)<1e-9?"1.5d_b controls":(Math.abs(sMin-1.5*dagg)<1e-9?"1.5d_{agg} controls":"1.5 in controls"));
-    add("dSpace","Bar clear spacing (outer layer)",code==='ACI'?"ACI 25.2.1":"AASHTO 5.10.3.1.1",
-      sClear,sMin,"\\ge","in",sClear>=sMin-1e-6,
-      [slS?["s_{clear}=s-d_b",`${fmt(outer.s)}-${fmt(outer.db,3)}=${fmt(sClear)}\\text{ in}`,`#${outer.size} at ${fmt(outer.s)} in (one-way slab).`]:["s_{clear}=\\dfrac{b_w-2c_c-2d_s-n\\,d_b}{n-1}",
-        `\\dfrac{${fmt(bw)}-2(${fmt(cc)})-2(${fmt(ds,3)})-${outer.n}(${fmt(outer.db,3)})}{${outer.n}-1}=${fmt(sClear)}\\text{ in}`,
-        `${outer.n} bars of #${outer.size} across the web.`],
+      ? (Math.abs(sMin-1.0)<1e-9?"1 in controls":(Math.abs(sMin-oL.db)<1e-9?"d_b controls":"4/3·d_{agg} controls"))
+      : (Math.abs(sMin-1.5*oL.db)<1e-9?"1.5d_b controls":(Math.abs(sMin-1.5*dagg)<1e-9?"1.5d_{agg} controls":"1.5 in controls"));
+    add("dSpace",spR.length>1?"Bar clear spacing (every layer)":"Bar clear spacing",code==='ACI'?"ACI 25.2.1":"AASHTO 5.10.3.1.1",
+      w.sClear,sMin,"\\ge","in",w.ok,
+      [w.slS?["s_{clear}=s-d_b",`${fmt(oL.s)}-${fmt(oL.db,3)}=${fmt(w.sClear)}\\text{ in}`,`#${oL.size} at ${fmt(oL.s)} in (one-way slab), ${w.nm}.`]:["s_{clear}=\\dfrac{b_w-2c_c-2d_s-n\\,d_b}{n-1}",
+        `\\dfrac{${fmt(bw)}-2(${fmt(cc)})-2(${fmt(ds,3)})-${oL.n}(${fmt(oL.db,3)})}{${oL.n}-1}=${fmt(w.sClear)}\\text{ in}`,
+        `${oL.n} bars of #${oL.size} across the web, evenly spread between the stirrup legs (${w.nm}${spR.length>1?": the layer with the largest required / provided":""}).`],
        code==='ACI'
         ? ["s_{min}=\\max\\left(1\\text{ in},\\;d_b,\\;\\tfrac{4}{3}d_{agg}\\right)",
-           `\\max\\left(1.00,\\;${fmt(outer.db,3)},\\;${fmt((4/3)*dagg,3)}\\right)=${fmt(sMin,3)}\\text{ in}`,govTerm]
+           `\\max\\left(1.00,\\;${fmt(oL.db,3)},\\;${fmt((4/3)*dagg,3)}\\right)=${fmt(sMin,3)}\\text{ in}`,govTerm]
         : ["s_{min}=\\max\\left(1.5d_b,\\;1.5d_{agg},\\;1.5\\text{ in}\\right)",
-           `\\max\\left(${fmt(1.5*outer.db,3)},\\;${fmt(1.5*dagg,3)},\\;1.50\\right)=${fmt(sMin,3)}\\text{ in}`,govTerm]]);
+           `\\max\\left(${fmt(1.5*oL.db,3)},\\;${fmt(1.5*dagg,3)},\\;1.50\\right)=${fmt(sMin,3)}\\text{ in}`,govTerm],
+       ...(spR.length>1?spR.filter(x=>x!==w).map(x=>[`s_{clear}=${fmt(x.sClear)}\\text{ in}\\;${x.ok?"\\ge":"<"}\\;s_{min}=${fmt(x.sMin,3)}\\text{ in}`,"",
+          "The other layers, the same way: "+x.nm+", "+cbcBarTxt(x.L,"-#")+"."]):[])]);
   }
@@ -1394,8 +1477,10 @@ detailing
   /* layer clear spacing when >1 tension layer */
-  if(T.length>1){
-    add("dLayer","Clear distance between layers",code==='ACI'?"ACI 25.2.2":"AASHTO 5.10.3.1.2",
-      S.layerClear,1.0,"\\ge","in",S.layerClear>=1.0-1e-6,
-      [["s_{layer}\\ge 1\\text{ in}",`${fmt(S.layerClear)}\\text{ in}\\ge 1.00\\text{ in}`,
-        `${T.length} tension layers are present.`]]);
-  }
+  /* CBLY (2026-12-24, engineer decision): AASHTO 5.10.3.1.3 (was cited as 5.10.3.1.2): not less than the larger of 1.0 in and d_b
+     (was 1.0 in). ACI 25.2.2: 1 in. Either face with two or more layers (was the tension face of the combination). */
+  { const by=f=>F.detail.filter(L=>L.face===f), two=[by('tension'),by('compression')].filter(x=>x.length>1), A=code!=='ACI';
+    if(two.length){ const dbL=Math.max(...two.map(x=>Math.max(...x.map(L=>L.db)))), sL=A?Math.max(1.0,dbL):1.0, okL=S.layerClear>=sL-1e-6;
+      add("dLayer","Clear distance between layers",A?"AASHTO 5.10.3.1.3":"ACI 25.2.2",S.layerClear,sL,"\\ge","in",okL,
+        [...(A?[["s_{layer,min}=\\max(1.0\\text{ in},\\;d_b)",`\\max(1.00,\\;${fmt(dbL,3)})=${fmt(sL,3)}\\text{ in}`,"d_b of the largest bar in the layers."]]:[]),
+         [A?"s_{layer}\\ge s_{layer,min}":"s_{layer}\\ge 1\\text{ in}",`${fmt(S.layerClear)}\\text{ in}\\;${okL?"\\ge":"<"}\\;${fmt(sL,A?3:2)}\\text{ in}`,
+          two.map(x=>x.length+" layers at the "+(x[0].face==="tension"?"bottom":"top")+" face").join("; ")+". The clear spacing between layers entered (Reinforcement Layers) is compared; a depth typed with Set d is not."]]); } }

@@ -1520,3 +1605,7 @@ detailing
       L.push(["h \\ge h_{min}",`${fmt(h)}\\text{ in}\\ ${h>=hmin-1e-9?"\\ge":"<"}\\ ${fmt(hmin)}\\text{ in}`,"Assumes the member does not support, and is not attached to, partitions or other construction likely to be damaged by large deflections; otherwise deflections must be calculated ("+(slb?"7.3.2":"9.3.2")+")."]);
-      add("dMinH",nm,ref,h,hmin,"\\ge","in",h>=hmin-1e-9,L);
+      const okH=h>=hmin-1e-9, D=okH?null:cbcMinHDefl();   /* CBTH */
+      if(D&&!D.use) L.push(["\\text{deflection check in place of the table: no}","",D.tx]);
+      if(D&&D.use) add("dMinH",nm,ref,h,hmin,"\\ge","in",true,[],true,
+        "h = "+fmt(h)+" in is less than h_min = "+fmt(hmin)+" in of the table, which need not be met here: the deflections calculated for this span and support satisfy 24.2.2 ("+(slb?"7.3.1.1, 7.3.2.1":"9.3.1.1, 9.3.2.1")+"; Serviceability tab, Deflection: D/C "+D.dc+").");
+      else add("dMinH",nm,ref,h,hmin,"\\ge","in",okH,L);
     }
@@ -1583,3 +1672,3 @@ detailing

-    const av=Av/s;
+    const tvA=code==='ACI'&&tor&&!tor.negligible, av=tvA?tor.comb:Av/s;   /* CBOL: 9.6.4.2 where torsion must be considered: (A_v + 2A_t)/s of the outer legs against the same minimum */
     let avMin,dv3;
@@ -1591,3 +1680,5 @@ detailing
         a1>=a2?"0.75√f′c term governs":"50·b_w/f_yt term governs"],
-       ["\\dfrac{A_v}{s}=\\dfrac{"+fmt(Av)+"}{"+fmt(s)+"}="+fmt(av,4)+"\\text{ in}^2/\\text{in}","",
+       tvA?["\\dfrac{A_v+2A_t}{s}=\\dfrac{"+fmt(av*s)+"}{"+fmt(s)+"}="+fmt(av,4)+"\\text{ in}^2/\\text{in}","",
+        "Torsion must be considered in this combination: the minimum of 9.6.4.2 (the same value) on the legs next to the sides of the beam, "+tor.nOut+" of the "+S.stir.legs+" legs of #"+S.stir.size+" at "+fmt(s)+" in."]
+       :["\\dfrac{A_v}{s}=\\dfrac{"+fmt(Av)+"}{"+fmt(s)+"}="+fmt(av,4)+"\\text{ in}^2/\\text{in}","",
         `${S.stir.legs}-leg #${S.stir.size} at ${fmt(s)} in.`]];
@@ -1599,3 +1690,3 @@ detailing
     }
-    add("dAvMin","Minimum shear reinforcement",code==='ACI'?"ACI 9.6.3.4":"AASHTO 5.7.2.5",
+    add("dAvMin","Minimum shear reinforcement",code==='ACI'?(tvA?"ACI 9.6.4.2":"ACI 9.6.3.4"):"AASHTO 5.7.2.5",
       av,avMin,"\\ge","in²/in",av>=avMin-1e-9,dv3);
@@ -1677,2 +1768,28 @@ detailing
   }
+  /* CBCT (2026-12-24, engineer decision): lateral support of the compression bars the strength relies on. ACI 318-19 9.7.6.4: stirrups or
+     ties where longitudinal compression reinforcement is required, #3 for bars up to #10 and #4 for #11 and larger (9.7.6.4.2), at
+     s ≤ min(16d_b, 48d_s, least beam dimension) (9.7.6.4.3). AASHTO 5.10.5 (5.10.4.3): the same sizes, s ≤ min(least dimension, 12 in).
+     Required = φM_n without the bars of the compression face is less than |M_u|. Which bars a corner supports (9.7.6.4.4) needs the
+     tie layout, which is not an input: stated, not checked. */
+  if(F.T.length&&F.C.some(L=>L.As>0)){
+    const ACI=code==='ACI', nmS="Lateral support of compression bars: stirrup spacing", rf=ACI?"ACI 9.7.6.4.1, 9.7.6.4.3":"AASHTO 5.10.5, 5.10.4.3";
+    const F0=flexure(neg,S.layers.filter((L,i)=>F.C.every(x=>x.i!==i))), pM0=phiFlex(F0.eps_t,fy,code).phi*F0.Mn, e93=ACI?fy/ES+0.003:0,
+      needM=govMu>pM0*(1+1e-9), needE=ACI&&!needM&&govMu>1e-9&&F0.eps_t<e93&&F.eps_t>=e93, need=needM||needE;   /* needE: ε_t meets 9.3.3.1 only because of the compression bars */
+    if(!need||cbcSlab()) add("dCompS",nmS,rf,0,0,"\\le","in",true,[],true,
+      need?"The compression bars are counted in φM_n and are needed ("+fmt(pM0)+" kip-ft without them), but the tie rules of 9.7.6.4 are for beams and this member is a one-way slab. Do not rely on these bars unless they are laterally supported."
+      :"The compression bars are not needed in this combination: φM_n without them = "+fmt(pM0)+" kip-ft ≥ |M_u| = "+fmt(govMu)+" kip-ft"+(ACI?", and ε_t without them = "+fmt(F0.eps_t,5)+(F0.eps_t>=e93?" ≥ ε_ty + 0.003 = "+fmt(e93,5)+" (9.3.3.1)":""):"")+".");
+    else {
+      const bC=F.C.reduce((a,x)=>x.db<a.db?x:a), bX=F.C.reduce((a,x)=>x.db>a.db?x:a), on=S.stir.present&&S.stir.s>0, least=Math.min(bw,h);
+      const sM=ACI?Math.min(16*bC.db,48*ds,least):Math.min(least,12), big=bX.db>1.3, dN=big?0.5:0.375, noT="No stirrups are entered: the compression bars counted in φM_n are not laterally supported.";
+      add("dCompS",nmS,rf,on?S.stir.s:Infinity,on?sM:(ACI?Math.min(16*bC.db,least):sM),"\\le","in",on&&S.stir.s<=sM+1e-6,
+        [needE?["\\varepsilon_t < \\varepsilon_{ty}+0.003\\text{ without the compression bars}",`${fmt(F0.eps_t,5)} < ${fmt(e93,5)}`,"The compression bars are needed to meet the strain limit of 9.3.3.1, so they must be enclosed by stirrups or ties (9.7.6.4.1)."]
+         :["|M_u| > \\phi M_n\\text{ without the compression bars}",`${fmt(govMu)}\\text{ kip-ft} > ${fmt(pM0)}\\text{ kip-ft}`,"The compression bars are required for strength, so they must be enclosed by stirrups or ties ("+(ACI?"9.7.6.4.1":"5.10.5")+")."],
+         ACI?["s_{max}=\\min(16d_b,\\;48d_s,\\;\\text{least beam dimension})",on?`\\min(16(${fmt(bC.db,3)}),\\;48(${fmt(ds,3)}),\\;${fmt(least)})=${fmt(sM)}\\text{ in}`:`\\min(16(${fmt(bC.db,3)}),\\;${fmt(least)})=${fmt(Math.min(16*bC.db,least))}\\text{ in}`,"Smallest compression bar #"+bC.size+(on?", stirrup #"+S.stir.size+".":".")]
+          :["s_{max}=\\min(\\text{least dimension},\\;12\\text{ in})",`\\min(${fmt(least)},\\;12)=${fmt(sM)}\\text{ in}`,"Bars not bundled."],
+         ["s\\le s_{max}",on?`${fmt(S.stir.s)}\\text{ in}\\;${S.stir.s<=sM+1e-6?"\\le":">"}\\;${fmt(sM)}\\text{ in}`:"\\text{no stirrups}",(on?"":noT+" ")+
+          (ACI?"Not checked (the layout of the ties is not an input): every corner bar and every other bar held by the corner of a stirrup or tie, and no bar more than 6 in clear from a bar so held (9.7.6.4.4).":"Not checked: the arrangement of the ties around the bars.")]]);
+      if(on) add("dCompB","Lateral support of compression bars: stirrup size",ACI?"ACI 9.7.6.4.2":"AASHTO 5.10.5, 5.10.4.3",ds,dN,"\\ge","in",ds>=dN-1e-9,
+        [["d_s\\ge "+(big?"0.500":"0.375")+"\\text{ in}",`\\#${S.stir.size}:\\;${fmt(ds,3)}\\text{ in}\\;${ds>=dN-1e-9?"\\ge":"<"}\\;${fmt(dN,3)}\\text{ in}`,"Largest compression bar #"+bX.size+": at least "+(big?"#4 (bars #11 and larger).":"#3 (bars up to #10).")]]);
+    }
+  }
   /* ---- torsion detailing (ACI 9.7.6.3) — mandatory limits, listed as checks ---- */
@@ -1689,4 +1806,4 @@ detailing
       [["A_{\\ell,min}=\\dfrac{5\\sqrt{f'_c}A_{cp}}{f_y}-\\max\\left(\\dfrac{A_t}{s},\\dfrac{25b_w}{f_{yt}}\\right)p_h\\dfrac{f_{yt}}{f_y}",
-        `\\text{term 1}=\\dfrac{5\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}(${fmt(tor.Acp)}\\text{ in}^2)}{${fmt(tor.fyl*1000,0)}\\text{ psi}}=${fmt(tor.AlT1,3)}\\text{ in}^2`,
-        "First term: the gross demand for longitudinal torsion steel."],
+        `\\text{term 1}=\\dfrac{5\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}(${fmt(tor.TF.Acp)}\\text{ in}^2)}{${fmt(tor.fyl*1000,0)}\\text{ psi}}=${fmt(tor.AlT1,3)}\\text{ in}^2`,
+        "First term: the gross demand for longitudinal torsion steel."+(tor.TF.use?" A_cp includes the overhanging flange (9.2.4.4), worked on the Torsion tab.":"")],
        ["\\text{term 2}=\\max\\left(\\dfrac{A_t}{s},\\dfrac{25b_w}{f_{yt}}\\right)p_h\\dfrac{f_{yt}}{f_y}",
@@ -1714,2 +1831,9 @@ detailing
       "Information only (not a stand-alone requirement in ACI 318-19): A_t/s = "+fmt(tor.At_s,5)+(tor.AtsFloorOK?" \u2265 ":" < ")+"25b_w/f_yt = "+fmt(tor.AtsFloor,5)+" in\u00b2/in. The term enters 9.6.4.3(b) for A_\u2113,min, which uses the lesser of (a) and (b).");
+    /* CBTB (2026-12-24, engineer decision): ACI 318-19 9.7.5.2, longitudinal torsion bars d_b ≥ max(0.042s, 3/8 in); the size is an input */
+    { const z=S.tor.AlSize&&REBAR[S.tor.AlSize]?String(S.tor.AlSize):"", dz=z?REBAR[z].d:0, k=BAR_SIZES.find(q=>REBAR[q].d>=tor.dbMin-1e-9);
+      if(z) add("dTorDb","Longitudinal torsion bar diameter","ACI 9.7.5.2",dz,tor.dbMin,"\\ge","in",dz>=tor.dbMin-1e-9,
+        [["d_{b,min}=\\max(0.042s,\\;0.375\\text{ in})",`\\max(0.042(${fmt(tor.s)}),\\;0.375)=${fmt(tor.dbMin,3)}\\text{ in}`,""],
+         ["d_b\\ge d_{b,min}",`\\#${z}:\\;${fmt(dz,3)}\\text{ in}\\;${dz>=tor.dbMin-1e-9?"\\ge":"<"}\\;${fmt(tor.dbMin,3)}\\text{ in}`,"Size entered under Torsion."]]);
+      else add("dTorDb","Longitudinal torsion bar diameter","ACI 9.7.5.2",0,tor.dbMin,"\\ge","in",true,[],true,
+        "The size of the longitudinal torsion bars is not entered (Torsion input): it must be at least max(0.042s, 3/8 in) = "+fmt(tor.dbMin,3)+" in"+(k?", #"+k:"")+"."); }
     add("dTorAlDist","Longitudinal torsion bar distribution","ACI 9.7.5.1",
@@ -1736,5 +1860,5 @@ detailing
         "every combination that bends the reinforced face into tension.");
-    } else if(outer.n<2&&!(cbcSlab()&&outer.s>0)){
+    } else if(outer.n<2&&!(cbcSlab()&&outer.s>0)&&code!=='ACI'){
       add("dCrack","Crack control — tension-face bar spacing",
-        code==='ACI'?"ACI 24.3.2":"AASHTO 5.6.7",0,0,"\\le","in",true,[],true,
+        "AASHTO 5.6.7",0,0,"\\le","in",true,[],true,
         "Only one bar in the layer closest to the "+faceTxt+"; a centre-to-centre spacing limit "+
@@ -1748,4 +1872,6 @@ detailing
       const slC=cbcSlab()&&outer.s>0;   /* CBSB: slab, the spacing entered */
-      const sAct=slC?outer.s:(bDist-2*(cc+ds)-outer.db)/(outer.n-1);
-      const sActDeriv=slC?["s",`s = ${fmt(outer.s)}\\text{ in}`,"Bar spacing entered for the slab layer closest to the "+faceTxt+" (#"+outer.size+")."]:["s = \\dfrac{b-2(c_c+d_s)-d_b}{n-1}",
+      const one=outer.n<2&&!slC;   /* CBC1 (2026-12-24, engineer decision): ACI 318-19 24.3.3, one bar: the width of the tension face (was N/A) */
+      const sAct=slC?outer.s:one?bDist:(bDist-2*(cc+ds)-outer.db)/(outer.n-1);
+      const sActDeriv=one?["b \\le s_{max}",`b = ${fmt(bDist)}\\text{ in}`,
+        "Only one bar, #"+outer.size+", closest to the "+faceTxt+": the width of that face, "+(flangeTension?"b_f":"b_w")+" = "+fmt(bDist)+" in, may not be larger than the spacing limit (24.3.3)."]:slC?["s",`s = ${fmt(outer.s)}\\text{ in}`,"Bar spacing entered for the slab layer closest to the "+faceTxt+" (#"+outer.size+")."]:["s = \\dfrac{b-2(c_c+d_s)-d_b}{n-1}",
         `s = \\dfrac{${fmt(bDist)}-2(${fmt(cc)}+${fmt(ds,3)})-${fmt(outer.db,3)}}{${outer.n}-1} = ${fmt(sAct)}\\text{ in}`,
@@ -1753,3 +1879,3 @@ detailing
         `distributed across b = ${fmt(bDist)} in (`+
-        (flangeTension?"the flange is in tension, so the bars are spread over the effective flange width — ACI 24.3.4 additionally limits that width to the span/10, which this tool cannot verify":"the web width")+
+        (flangeTension?"the flange is in tension, so the bars are spread over the effective flange width — "+(code==='ACI'?"ACI 24.3.4":"AASHTO 5.6.7")+" additionally limits that width to the span/10, which this tool cannot verify":"the web width")+
         ")."];
@@ -1776,3 +1902,3 @@ detailing
         const sMaxC=Math.min(c1,c2);
-        add("dCrack","Crack control — tension-face bar spacing","ACI Table 24.3.2",
+        add("dCrack",one?"Crack control — width of the tension face (one bar)":"Crack control — tension-face bar spacing",one?"ACI 24.3.3, Table 24.3.2":"ACI Table 24.3.2",
           sAct,sMaxC,"\\le","in",sAct<=sMaxC+1e-9,
@@ -1876,3 +2002,5 @@ cbcLonA
    - 5.7.3.6.1: transverse steel not less than that for shear (5.7.3.3) plus that for the concurrent torsion:
-     (A_v/s)_V = max(0, |V_u|/phi - V_c)/(f_y d_v cot(theta)), (A_t/s)_T = T_u/(phi 2A_o f_y cot(theta)), (A_v/s)_V + 2(A_t/s)_T <= A_v/s.
+     (A_v/s)_V = max(0, |V_u|/phi - V_c)/(f_y d_v cot(theta)), (A_t/s)_T = T_u/(phi 2A_o f_y cot(theta)), (A_v/s)_V + 2(A_t/s)_T <= A_v/s
+     with A_v the two outer legs of the stirrup (CBOL, 2026-12-24; conservative: AASHTO does not say which legs count, and the
+     torsional shear flow is in the outer wall).
    - Section limit: Eq. 5.7.3.3-2 applied with V_eff (Decision, pending engineer review: AASHTO gives no separate combined limit for
@@ -1894,7 +2022,27 @@ cbcTorDesA
   const Av_s_req=(fyt>0&&dv>0)?VsReq/(fyt*dv*cot):Infinity, At_s_req=(fyt>0&&g.Ao>0)?Tu/(phi*2*g.Ao*fyt*cot):Infinity;
-  const comb_req=Av_s_req+2*At_s_req, comb_prov=(S.stir.present&&s>0)?sh.Av/s:0;
+  const nOut=Math.min(2,S.stir.legs);   /* CBOL: the two outer legs only (was every leg) */
+  const comb_req=Av_s_req+2*At_s_req, comb_prov=(S.stir.present&&s>0)?nOut*At/s:0;
   const dcComb=comb_prov>0?comb_req/comb_prov:(comb_req>0?Infinity:0);
   const VlimR=sh.phi*sh.Vlim, dcSec=VlimR>0?ve.Veff/VlimR:Infinity;
-  return {...g,phi,Tu,tv:ve.tv,Veff:ve.Veff,V,fyt,fc,th,cot,dv,s,At,At_s,Tn,phiTn,dcT,VsReq,Av_s_req,At_s_req,comb_req,comb_prov,dcComb,
+  return {...g,phi,Tu,tv:ve.tv,Veff:ve.Veff,V,fyt,fc,th,cot,dv,s,At,At_s,Tn,phiTn,dcT,VsReq,Av_s_req,At_s_req,comb_req,comb_prov,nOut,dcComb,
           Vlim:sh.Vlim,VlimR,dcSec,fyt100:!!S.mat.fyt100&&S.mat.fyt>fyt};
+}
+/* CBRC (2026-12-24, engineer decision): the strength, section-limit, torsion and reinforcement checks of ONE load combination, one list
+   for the combination's "worst" and status, the Summary (allChecks: the envelope, and the matrix), the Validation tab, the check
+   panel and the Report. A check that does not apply to the combination is not in it. The detailing checks are r.det; the
+   deflection (service loads) is cbcDeflChecks(). */
+function cbcRowChecks(r){
+  const A=S.code==='AASHTO', out=[], hM=Math.abs(r.Mu)>1e-9, hV=Math.abs(r.Vu)>1e-9, T=(r.tor&&!r.tor.negligible)?r.tor:null, D=r.torD;
+  const add=(id,name,ref,dcr,why)=>out.push({id,name,ref,dcr,ok:dcr<=1.0001,why:why||""});
+  if(hM) add("flex","Flexural strength",A?"AASHTO 5.6.3.2":"ACI 9.3.3 / 22.2",r.dcM);
+  if(hV) add("shear","Shear strength"+(r.share?" (after torsion demand)":""),A?"AASHTO 5.7.3":"ACI 22.5",r.dcV_eff);
+  if(hV&&r.szA) add("szA","Section size limit",A?"AASHTO Eq. 5.7.3.3-2":"ACI 22.5.1.2",r.szA.dcr,"the section is too small for this shear");
+  if(T){ add("torN","Torsional strength","ACI 22.7.6.1",T.dcr);
+    add("torX","Torsion cross-sectional limit","ACI 22.7.7.1",T.lhs/T.rhs,"the combined shear and torsional stress is over the limit; the section is too small");
+    add("torVT","Combined V + T stirrup","ACI 22.7.6.1",T.comb_prov>0?T.comb_req/T.comb_prov:Infinity,"the stirrup cannot serve the shear and torsion acting together"); }
+  if(D){ add("torAT","Torsional resistance","AASHTO 5.7.3.6.2",D.dcT); add("torAC","Combined shear and torsion transverse reinforcement","AASHTO 5.7.3.6.1",D.dcComb);
+    add("torAS","Section limit with torsion","AASHTO 5.7.3.3 / 5.7.3.4.2",D.dcSec,"the section is too small"); }
+  if(r.lonA&&(hM||hV)) add("lonA","Longitudinal reinforcement for moment and shear"+(D?" and torsion":""),D?"AASHTO 5.7.3.6.3":"AASHTO 5.7.3.5",r.lonA.dcr);
+  if(r.mr) add("minR","Minimum reinforcement","AASHTO 5.6.3.3",r.mr.dcr);
+  return out;
 }
@@ -1932,3 +2080,4 @@ computeAll
       :(S.code==='AASHTO'&&sh.Vlim>0)?(()=>{ const lim=sh.phi*sh.Vlim; return {lim,aashto:true,dcr:Math.abs(c.Vu)/lim}; })():null;
-    const dcT=tor?(tor.negligible?0:tor.dcr):(torD?Math.max(torD.dcT,torD.dcSec,torD.dcComb):0);   /* CBH1b */
+    /* CBRC: the largest of the torsion checks of the combination (ACI: was the strength alone, without 22.7.7.1 and V + T) */
+    const dcT=tor?(tor.negligible?0:Math.max(tor.dcr,tor.lhs/tor.rhs,tor.comb_prov>0?tor.comb_req/tor.comb_prov:Infinity)):(torD?Math.max(torD.dcT,torD.dcSec,torD.dcComb):0);   /* CBH1b */
     const det=detailing(F,sh,neg,Math.abs(c.Mu),Math.abs(c.Vu),tor,torD);
@@ -1941,3 +2090,3 @@ computeAll
       const At_s_req=tor.At_s_req;                      /* in^2/in, one leg */
-      const av_prov=sh.Av/sh.s;                         /* in^2/in, all legs */
+      const av_prov=tor.comb_prov;                      /* in^2/in, CBOL: the outer legs (was every leg), as the combined check */
       const av_left=Math.max(0,av_prov-2*At_s_req);     /* remains for shear */
@@ -1948,3 +2097,3 @@ computeAll
       const phiVn_left=sh.phi*Vn_left;
-      share={At_s_req,av_prov,av_left,Vs_left,Vn_left,phiVn_left,
+      share={At_s_req,av_prov,nOut:tor.nOut,av_left,Vs_left,Vn_left,phiVn_left,
              dcV_shared:phiVn_left>0?Math.abs(c.Vu)/phiVn_left:(Math.abs(c.Vu)>0?Infinity:0),
@@ -1953,5 +2102,5 @@ computeAll
       /* CBH1b: AASHTO 5.7.3.6.1, the torsion steel reserved first; V_s on the rest with d_v cot(theta) (Eq. 5.7.3.3-4) */
-      const At_s_req=torD.At_s_req, av_prov=sh.Av/sh.s, av_left=Math.max(0,av_prov-2*At_s_req);
+      const At_s_req=torD.At_s_req, av_prov=torD.comb_prov, av_left=Math.max(0,av_prov-2*At_s_req);   /* CBOL: outer legs */
       const Vs_left=av_left*torD.fyt*sh.dv*torD.cot, Vn_left=Math.min(sh.Vc+Vs_left,sh.Vlim), phiVn_left=sh.phi*Vn_left;
-      share={At_s_req,av_prov,av_left,Vs_left,Vn_left,phiVn_left,aashto:true,
+      share={At_s_req,av_prov,nOut:torD.nOut,av_left,Vs_left,Vn_left,phiVn_left,aashto:true,
              dcV_shared:phiVn_left>0?Math.abs(c.Vu)/phiVn_left:(Math.abs(c.Vu)>0?Infinity:0),
@@ -1972,5 +2121,7 @@ computeAll
     });
-    const worst=Math.max(dcM,dcV_eff,dcT,detWorst,szA?szA.dcr:0);   /* CBSZ: szA.dcr ≤ dcV ≤ dcV_eff, so worst is unchanged */
-    return {...c,neg,F,pf,phiMn,sh,tor,svc,...(szA?{szA}:{}),...(lonA?{lonA}:{}),...(torA?{torA}:{}),...(torD?{torD}:{}),...(mr?{mr}:{}),dcM,dcV,dcT,det,share,dcV_eff,
-            detWorst,detFails,worst};
+    const row={...c,neg,F,pf,phiMn,sh,tor,svc,...(szA?{szA}:{}),...(lonA?{lonA}:{}),...(torA?{torA}:{}),...(torD?{torD}:{}),...(mr?{mr}:{}),dcM,dcV,dcT,det,share,dcV_eff,
+            detWorst,detFails};
+    row.chk=cbcRowChecks(row);
+    row.worst=Math.max(detWorst,0,...row.chk.map(x=>x.dcr));   /* CBRC: every check of the combination (was without 22.7.7.1, V + T, 5.7.3.5 and 5.6.3.3) */
+    return row;
   });
@@ -2022,2 +2173,4 @@ validate
   if(!(fy>0)) B.push({code:"Materials",msg:"Yield strength f_y must be greater than 0."});
+  /* CBFY (2026-12-24, engineer decision): was a warning. ACI 318-19 Table 20.2.2.4(a): f_y ≤ 100,000 psi; AASHTO LRFD 10th Ed. 5.4.3.1: up to 100 ksi */
+  if(fy>100+1e-9) B.push({code:S.code==='ACI'?"ACI 20.2.2.4":"AASHTO 5.4.3.1",msg:"f_y = "+fmt(fy)+" ksi is above 100 ksi, the largest yield strength the code permits for design ("+(S.code==='ACI'?"ACI 318-19 Table 20.2.2.4(a)":"AASHTO LRFD 10th Ed. 5.4.3.1")+")."});
   if(!(S.mat.fyt>0)) B.push({code:"Materials",msg:"Transverse yield strength f_yt must be greater than 0."});
@@ -2051,3 +2204,3 @@ validate
   if(fc>15) W.push({code:"Materials",msg:`f′c = ${fmt(fc)} ksi is outside the normal-strength range of this tool.`});
-  if(fy>80 && S.code==='ACI') W.push({code:"ACI 20.2.2.4",msg:`f_y = ${fmt(fy)} ksi exceeds 80 ksi; ACI limits f_y for most flexural applications. Confirm the grade is permitted.`});
+  if(fy>80 && S.code==='ACI') W.push({code:"ACI 20.2.2.4",msg:`f_y = ${fmt(fy)} ksi exceeds 80 ksi. ACI 318-19 Table 20.2.2.4(a) permits up to 100 ksi for flexure, but not above 80 ksi for special, intermediate or ordinary moment frames resisting earthquake effects. Confirm the use; the lap splices and development lengths of such bars need K_tr ≥ 0.5d_b (9.7.1.4).`});
   if(fy>75 && S.code==='AASHTO') W.push({code:"AASHTO 5.4.3.1",msg:`f_y = ${fmt(fy)} ksi exceeds the 75 ksi AASHTO limit for most applications. \u03c6 uses the tension-controlled strain limit \u03b5_tl = ${fmt(aashtoEtl(fy),4)} interpolated per 5.6.2.1 (0.005 at 75 ksi, 0.008 at 100 ksi).`});
@@ -2097,4 +2250,6 @@ validate
   if(S.code==='ACI') N.push({code:"Method",msg:"Torsional section properties A_oh and p_h are taken to the centreline of the outermost closed stirrup. This is slightly conservative relative to the common (b−2c)(h−2c) approximation."});
-  if(S.sec.type==='tee')
-    N.push({code:"ACI 22.7.6.1",msg:"The flange contribution permitted for A_cp and p_cp is not taken; the web-only value is used. This is conservative."});
+  if(S.sec.type==='tee'&&S.code==='AASHTO') N.push({code:"AASHTO 4.6.2.6",msg:"The flange width b_f is used as entered: the effective width of 4.6.2.6 (in general the tributary width of the deck) is not checked."});   /* CBFW */
+  if(S.sec.type==='tee'&&S.code==='ACI') N.push({code:"ACI 6.3.2",msg:"The flange width b_f is used as entered and checked against 6.3.2 (Detailing). "+(S.sec.bfSide==="iso"?"Isolated T-beam (6.3.2.2).":"The terms of Table 6.3.2.1 with s_w and ℓ_n are checked only where these are entered: s_w "+(S.sec.bfSw>0?"= "+fmt(S.sec.bfSw)+" in":"not entered")+", ℓ_n "+(S.sec.bfLn>0?"= "+fmt(S.sec.bfLn)+" ft":"not entered")+".")});
+  if(S.stir.present&&S.stir.legs>2&&cbcTuUsed()) N.push({code:S.code==='ACI'?"ACI R9.5.4.3":"AASHTO 5.7.3.6.1",msg:cbcOuterTx()});   /* CBOL */
+  if(S.sec.type==='tee'&&S.tor.present&&S.code==='ACI') N.push({code:"ACI 9.2.4.4",msg:cbcTorFlgTx()});   /* CBTF: was "flange not taken, conservative", not so for T_cr */
   if(S.code==='AASHTO' && S.crack.check && S.crack.fsBasis==='calc' && S.mat.lambda<1 && !(S.mat.wc>0))   /* CBL7b */
@@ -2122,3 +2277,3 @@ validate
   if(cbcSlabAct()) N.push({code:"Slab width",msg:"One-way slab, actual width b = "+fmt(S.sec.bw)+" in: each layer has n = floor(b/s) bars ("+S.layers.map((L,i)=>"layer "+(i+1)+": floor("+fmt(S.sec.bw)+"/"+fmt(L.s)+") = "+L.n).join("; ")+"; rounded down, a part bar is not counted). The actions entered and every result are for the full width b."});   /* CBSW */
-  if(S.code==='ACI') N.push({code:cbcSlab()?"ACI 7.3.1":"ACI 9.3.1",msg:"Minimum "+(cbcSlab()?"thickness (Table 7.3.1.1)":"depth (Table 9.3.1.1)")+": "+((S.minh&&S.minh.span>0)?"checked for a span of "+fmt(S.minh.span)+" ft":"not checked (span not entered)")+". The table applies to members not supporting or attached to partitions or other construction likely to be damaged by large deflections (assumed); otherwise deflections must be calculated: the Deflection check (ACI 318-19 24.2, Serviceability tab) does so from the line loads (service mode)."});   /* CBMH; CBDF: text */
+  if(S.code==='ACI') N.push({code:cbcSlab()?"ACI 7.3.1":"ACI 9.3.1",msg:"Minimum "+(cbcSlab()?"thickness (Table 7.3.1.1)":"depth (Table 9.3.1.1)")+": "+((S.minh&&S.minh.span>0)?"checked for a span of "+fmt(S.minh.span)+" ft":"not checked (span not entered)")+". The table applies to members not supporting or attached to partitions or other construction likely to be damaged by large deflections (assumed); otherwise deflections must be calculated: the Deflection check (ACI 318-19 24.2, Serviceability tab) does so from the line loads (service mode). Where that check is for the same span and support, leaves out no moment entered by hand and is satisfied, the table is not enforced ("+(cbcSlab()?"7.3.1.1, 7.3.2.1":"9.3.1.1, 9.3.2.1")+")."});   /* CBMH; CBDF: text */
   const DF=cbcDeflX();   /* CBDF */
@@ -2434,2 +2589,11 @@ buildInput
       fRow(b,"Flange thickness, h_f",numIn(()=>S.sec.hf,v=>S.sec.hf=v,"0.5","hf"),"in");
+      if(S.code==='ACI'){   /* CBFW: ACI 318-19 6.3.2 */
+        const iso=S.sec.bfSide==="iso";
+        fRow(b,"Flange (effective width, 6.3.2)",selIn(["both","one","iso"],()=>S.sec.bfSide||"both",v=>{S.sec.bfSide=v;},
+          o=>({both:"Slab on both sides",one:"Slab on one side (L-beam)",iso:"Isolated T-beam"})[o],o=>o,"bfSide"),"");
+        if(!iso){ fRow(b,"Clear distance to the next web, s_w",numIn(()=>S.sec.bfSw>0?S.sec.bfSw:"",v=>{S.sec.bfSw=Math.max(0,v);},"1","bfSw"),"in");
+          fRow(b,"Clear span, ℓ_n",numIn(()=>S.sec.bfLn>0?S.sec.bfLn:"",v=>{S.sec.bfLn=Math.max(0,v);},"0.5","bfLn"),"ft"); }
+        b.appendChild(el("div","note",iso?"Isolated T-beam (6.3.2.2): b_f ≤ 4b_w and h_f ≥ 0.5b_w are checked (Detailing)."
+          :"b_f is used as entered and checked against Table 6.3.2.1 (Detailing). Blank s_w or ℓ_n: that term is not checked, only "+(S.sec.bfSide==="one"?"6":"8")+"h_f."+(S.sec.bfSide==="one"?" The section is drawn with the flange centred on the web; the strength in this plane is the same.":"")));
+      } else b.appendChild(el("div","note","b_f is used as entered: the effective width of AASHTO 4.6.2.6 (in general the tributary width of the deck) is not checked."));
       if(S.code==='ACI'){   /* CBM4: ACI 318-19 9.6.1.2, b_w of A_s,min with the flange in tension */
@@ -2548,2 +2712,3 @@ buildInput
         fRow(b,"Longitudinal torsion steel, A_ℓ",numIn(()=>S.tor.Al,v=>S.tor.Al=v,"0.01","tal"),"in²");
+        fRow(b,"Size of the A_ℓ bars",selIn([""].concat(BAR_SIZES),()=>S.tor.AlSize||"",v=>{S.tor.AlSize=v;},o=>o?"#"+o:"Not entered",o=>o,"talSz"),"");   /* CBTB */
         buildAlGuidance(b);
@@ -2978,3 +3143,3 @@ detEnvelope
                                 :(d.need>0?d.have/d.need:0);
-      if(E.na||dcr>E.dcr){ E.dcr=dcr; E.entry=d; E.combo=r.name; E.ci=r.ci; }   /* ci: D11 link target only */
+      if(E.na||dcr>E.dcr){ E.dcr=dcr; E.entry=d; E.name=d.name; E.ref=d.ref; E.combo=r.name; E.ci=r.ci; }   /* ci: D11 link target only */
       E.allOk=(E.na?true:E.allOk)&&d.ok; E.na=false;
@@ -3006,5 +3171,5 @@ allChecks
   const out=[];
-  const env=(label,ref,pick,tab)=>{
+  const env=(label,ref,cid,tab)=>{   /* CBRC: cid = the check's id in the combination's list (r.chk) */
     let best={dcr:-1,combo:"\u2014",na:true};
-    CC.combos.forEach(r=>{ const v=pick(r); if(!v||v.na)return;
+    CC.combos.forEach(r=>{ const v=r.chk.find(x=>x.id===cid); if(!v)return;
       if(v.dcr>best.dcr) best={dcr:v.dcr,combo:r.name,na:false,ci:r.ci}; });
@@ -3012,11 +3177,11 @@ allChecks
   };
-  env("Flexural capacity",S.code==='ACI'?"ACI 9.3.3 / 22.2":"AASHTO 5.6.3.2 / 5.5.4.2",r=>({dcr:r.dcM,na:Math.abs(r.Mu)<1e-9}),"tabFlex");
+  env("Flexural capacity",S.code==='ACI'?"ACI 9.3.3 / 22.2":"AASHTO 5.6.3.2 / 5.5.4.2","flex","tabFlex");
   env("Shear capacity"+(CC.combos.some(r=>r.share)?" (after torsion demand)":""),
     S.code==='ACI'?"ACI 22.5":"AASHTO 5.7.3",
-    r=>({dcr:r.dcV_eff,na:Math.abs(r.Vu)<1e-9}),"tabShear");
+    "shear","tabShear");
   if(S.code==='ACI'){   /* CBSZ: ACI 318-19 22.5.1.2 section size limit */
-    env("Section size limit (ACI 22.5.1.2)","ACI 22.5.1.2",r=>r.szA?{dcr:r.szA.dcr,na:Math.abs(r.Vu)<1e-9}:{na:true},"tabShear");
+    env("Section size limit (ACI 22.5.1.2)","ACI 22.5.1.2","szA","tabShear");
     out[out.length-1].id="szA";
   } else {   /* CBSA: AASHTO 5.7.3.3, Eq. 5.7.3.3-2 */
-    env("Section size limit (AASHTO 5.7.3.3)","AASHTO Eq. 5.7.3.3-2",r=>r.szA?{dcr:r.szA.dcr,na:Math.abs(r.Vu)<1e-9}:{na:true},"tabShear");
+    env("Section size limit (AASHTO 5.7.3.3)","AASHTO Eq. 5.7.3.3-2","szA","tabShear");
     out[out.length-1].id="szA";
@@ -3025,8 +3190,7 @@ allChecks
        before: the threshold row FAILed it ("not designed by this tool"). N/A where T_u <= 0.25 phi T_cr (torsion neglected). */
-    const tdr=k=>r=>r.torD?{dcr:r.torD[k],na:false}:{na:true};
-    env("Torsional resistance, T_u \u2264 \u03c6T_n (where T_u > 0.25\u03c6T_cr)","AASHTO 5.7.2.1 / 5.7.3.6.2",tdr("dcT"),"tabShear");
+    env("Torsional resistance, T_u \u2264 \u03c6T_n (where T_u > 0.25\u03c6T_cr)","AASHTO 5.7.2.1 / 5.7.3.6.2","torAT","tabShear");
     out[out.length-1].id="torAT";
-    env("Combined shear and torsion transverse reinforcement","AASHTO 5.7.3.6.1",tdr("dcComb"),"tabShear");
+    env("Combined shear and torsion transverse reinforcement","AASHTO 5.7.3.6.1","torAC","tabShear");
     out[out.length-1].id="torAC";
-    env("Section limit with torsion, V_eff \u2264 \u03c6(0.25f\u2032c b_v d_v)","AASHTO 5.7.3.3 / 5.7.3.4.2",tdr("dcSec"),"tabShear");
+    env("Section limit with torsion, V_eff \u2264 \u03c6(0.25f\u2032c b_v d_v)","AASHTO 5.7.3.3 / 5.7.3.4.2","torAS","tabShear");
     out[out.length-1].id="torAS";
@@ -3034,3 +3198,3 @@ allChecks
     env("Longitudinal reinforcement for moment and shear"+(CC.combos.some(r=>r.torD)?" (and torsion)":""),CC.combos.some(r=>r.torD)?"AASHTO 5.7.3.5 / 5.7.3.6.3":"AASHTO 5.7.3.5",
-      r=>(r.lonA&&(Math.abs(r.Mu)>1e-9||Math.abs(r.Vu)>1e-9))?{dcr:r.lonA.dcr,na:false}:{na:true},"tabShear");
+      "lonA","tabShear");
     out[out.length-1].id="lonA";
@@ -3038,12 +3202,5 @@ allChecks
   if(S.tor.present&&S.code==='ACI'){
-    env("Torsional capacity","ACI 22.7.6.1",r=>{
-      if(!r.tor) return {na:true};
-      if(r.tor.negligible) return {na:true};
-      return {dcr:r.tor.dcr,na:false}; },"tabTor");
-    env("Torsion cross-sectional limit","ACI 22.7.7.1",r=>{
-      if(!r.tor||r.tor.negligible) return {na:true};
-      return {dcr:r.tor.lhs/r.tor.rhs,na:false}; },"tabTor");
-    env("Combined V+T stirrup adequacy","ACI 22.7.6.1",r=>{
-      if(!r.tor||r.tor.negligible) return {na:true};
-      return {dcr:r.tor.comb_prov>0?r.tor.comb_req/r.tor.comb_prov:Infinity,na:false}; },"tabTor");
+    env("Torsional capacity","ACI 22.7.6.1","torN","tabTor");
+    env("Torsion cross-sectional limit","ACI 22.7.7.1","torX","tabTor");
+    env("Combined V+T stirrup adequacy","ACI 22.7.6.1","torVT","tabTor");
   }
@@ -3055,3 +3212,3 @@ allChecks
          combination CC.govRow only, so a negative-moment combination was never checked) */
-      env("Minimum reinforcement","AASHTO 5.6.3.3",r=>r.mr?{dcr:r.mr.dcr,na:false}:{na:true},"tabServ");
+      env("Minimum reinforcement","AASHTO 5.6.3.3","minR","tabServ");
     }
@@ -3156,3 +3313,4 @@ buildSummaryTab
   h.appendChild(el("span",null,"Design Check Summary"));
-  h.appendChild(el("span",null,nFail===0?"All checks satisfied":(nFail+" check"+(nFail>1?"s":"")+" not satisfied")));
+  const noLd=!CC.combos.some(r=>Math.abs(r.Mu)>1e-9||Math.abs(r.Vu)>1e-9||(cbcTuUsed()&&Math.abs(r.Tu||0)>1e-9));   /* CBRC: as the status chip (CBNLD) */
+  h.appendChild(el("span",null,nFail===0?(noLd?"No factored loads entered: the strength checks have no demand":"All checks satisfied"):(nFail+" check"+(nFail>1?"s":"")+" not satisfied")));
   d.appendChild(h);
@@ -3191,6 +3349,6 @@ buildSummaryTab
     const t=el("table","rt");
-    const hasT=S.tor.present&&S.code==='ACI';
+    const hasT=cbcTuUsed(), isA=S.code==='AASHTO', cd=(r,id)=>{ const x=r.chk.find(q=>q.id===id); return x?x.dcr:null; };   /* CBRC */
     let head="<tr><th>Combination</th><th>M_u<br>(kip-ft)</th><th>V_u<br>(kip)</th>"+
       (hasT?"<th>T_u<br>(kip-ft)</th>":"")+
-      "<th>D/C<br>Flexure</th><th>D/C<br>Shear</th><th>D/C<br>Size limit</th>"+(hasT?"<th>D/C<br>Torsion</th>":"")+   /* CBSZ; CBSA: both codes */
+      "<th>D/C<br>Flexure</th><th>D/C<br>Shear</th><th>D/C<br>Size limit</th>"+(hasT?"<th>D/C<br>Torsion</th>":"")+(isA?"<th>D/C<br>Long. steel</th><th>D/C<br>Min. steel</th>":"")+   /* CBSZ; CBSA: both codes; CBRC: AASHTO 5.7.3.5, 5.6.3.3 */
       "<th>D/C<br>Detailing</th><th>Worst</th><th>Status</th></tr>";
@@ -3207,3 +3365,4 @@ buildSummaryTab
       tr.appendChild(heatTD((Math.abs(r.Vu)<1e-9||!r.szA)?null:r.szA.dcr));   /* CBSZ: 22.5.1.2; CBSA: AASHTO 5.7.3.3 */
-      if(hasT) tr.appendChild(heatTD((!r.tor||r.tor.negligible)?null:r.dcT));
+      if(hasT) tr.appendChild(heatTD(((!r.tor||r.tor.negligible)&&!r.torD)?null:r.dcT));   /* the largest of the torsion checks */
+      if(isA){ tr.appendChild(heatTD(cd(r,"lonA"))); tr.appendChild(heatTD(cd(r,"minR"))); }
       const dtd=heatTD(r.detWorst>0?r.detWorst:null);
@@ -3304,3 +3463,3 @@ cbcLdRules
       ["W and E:","strength-level (ASCE 7) effects, as entered; the load factor 1.0 of Table 5.3.1 applies to them directly. Service-level values must be converted to strength level before entry."],   /* CBWE (CB-9) */
-      ["Loads left out (5.3.2):","the effect of loads not acting at the same time is investigated: every set of the variable loads of a row (L, L_r, S, R, W, E; D is always present) is left out in turn (up to 15 sets per row), and the row is added where that increases |M_u| or |V_u| (each checked on its own). It follows its full row, named “…, L omitted” or “…, L and W omitted”."],
+      ["Loads left out (5.3.2):","the effect of loads not acting at the same time is investigated: every set of the variable loads of a row (L, L_r, S, R, W, E; D is always present) is left out in turn (up to 15 sets per row), and the row is added where that increases |M_u| or |V_u|"+(cbcTuUsed()?" or |T_u|":"")+" (each checked on its own), or where it gives the largest positive or negative M_u of the whole table (the other face is then in tension). It follows its full row, named “…, L omitted” or “…, L and W omitted”."],
       ["Not included:","other loads of 5.3 (fluid, lateral earth pressure, self-straining effects, flood, ice and others) are not built; enter such cases in factored mode."]];
@@ -3344,3 +3503,3 @@ buildLoadsTab
       if(g.merged.length) notes.push(["Stands for:",g.merged.join("; ")+" (the alternative load cases are zero, so these rows are the same)."]);
-      if(g.omit) notes.push(["Omitted (5.3.2):",g.omit+(g.omitK&&g.omitK.length>1?" are":" is")+" left out of "+g.of+": it may not act with the others, and leaving it out increases "+g.why.map(a=>"|"+a+"_u| from "+fmt(Math.abs(a==="M"?g.full.Mu:g.full.Vu))+" to "+fmt(Math.abs(a==="M"?g.Mu:g.Vu))).join(" and ")+"."]);   /* CBOM */
+      if(g.omit) notes.push(["Omitted (5.3.2):",g.omit+(g.omitK&&g.omitK.length>1?" are":" is")+" left out of "+g.of+": it may not act with the others, and "+cbcOmitWhy(g)+"."]);   /* CBOM */
       if(g.terms.some(t=>t.s<0)) notes.push(["Reversed:",g.terms.filter(t=>t.s<0).map(t=>t.k).join(", ")+" with its sign reversed (−1 × the entered M, V, T)."]);
@@ -3820,3 +3979,3 @@ workFlexure
     title:"Strain at the layer, from the linear strain profile",
-    ref:"ACI 22.2.1.2",
+    ref:cbcFxRef("ACI 22.2.1.2"),
     lines:[`\\varepsilon_s = \\varepsilon_{cu}\\dfrac{d-c}{c}`,
@@ -3829,3 +3988,3 @@ workFlexure
     title:"Stress in the layer, limited to yield",
-    ref:"ACI 20.2.2.1",
+    ref:cbcFxRef("ACI 20.2.2.1"),
     lines:[`f_s = \\min\\left(|\\varepsilon_s| E_s,\\; f_y\\right)\\cdot\\mathrm{sign}(\\varepsilon_s)`,
@@ -3870,3 +4029,3 @@ workFlexure
     title:"Equivalent rectangular stress-block factor",
-    ref:"ACI 22.2.2.4.3",
+    ref:cbcFxRef("ACI 22.2.2.4.3"),
     lines:[`\\beta_1 = ${fc<=4?"0.85":"0.85-0.05(f'_c-4)"} = ${fmt(F.B1,3)}`,
@@ -3877,3 +4036,3 @@ workFlexure
     title:"Axial equilibrium solved for the neutral-axis depth",
-    ref:"ACI 22.2.1.1",
+    ref:cbcFxRef("ACI 22.2.1.1"),
     lines:[`\\sum F = 0:\\quad C_c + \\sum F_{s,comp} - \\sum F_{s,tens} = 0`,
@@ -3890,3 +4049,3 @@ workFlexure
     title:"Net tensile strain in the extreme tension layer",
-    ref:"ACI 21.2.2.1",
+    ref:cbcFxRef("ACI 21.2.2.1"),
     lines:[`\\varepsilon_t = \\varepsilon_{cu}\\dfrac{d_t-c}{c} = 0.003\\dfrac{${fmt(F.dt)}-${fmt(F.c)}}{${fmt(F.c)}} = ${fmt(F.eps_t,5)}`],
@@ -3899,2 +4058,3 @@ workFlexure
     lines:[...(S.code==='ACI'?[`\\varepsilon_{tl} = \\varepsilon_{ty}+0.003 = ${fmt(fy/ES,5)}+0.003 = ${fmt(fy/ES+0.003,5)}`]:[]),
+      ...(S.code==='AASHTO'?[cbcEclTex(fy)]:[]),   /* CBEC */
       ...(S.code==='AASHTO'&&fy>75?[`\\varepsilon_{tl} = 0.005+0.003\\dfrac{f_y-75}{25} = ${fmt(aashtoEtl(fy),5)}\\quad\\text{(5.6.2.1; 0.008 at 100 ksi)}`]:[]),
@@ -3927,2 +4087,7 @@ workFlexure

+/* CBOL: which stirrup legs count for shear with torsion (Torsion tab, Shear tab, Report) */
+function cbcOuterTx(){ const n=S.stir.legs, A=S.code==='AASHTO'; if(!(S.stir.present&&n>2)) return "";
+  return "The stirrup has "+n+" legs. Only the two outer legs, next to the sides of the beam, are counted for shear and torsion acting together; the "+(n-2)+" interior leg"+(n>3?"s are":" is")+" not ("+
+    (A?"AASHTO 5.7.3.6.1 adds the two demands on the side where they act together and does not say which legs count; the torsional shear flow is in the outer wall, so the interior legs are left out: conservative"
+      :"ACI 318-19 R9.5.4.3, R9.6.4.2: interior legs do not resist torsion")+"). All legs count for shear where torsion may be neglected."; }
 /* CBASM (2026-11-10): the basis of the AASHTO torsion design, as stated on the Torsion Design card and in the Report (CLAUDE.md §6) */
@@ -3955,3 +4120,4 @@ workTorA
       `\\left(\\dfrac{A_v}{s}\\right)_{V} + 2\\left(\\dfrac{A_t}{s}\\right)_{T} = ${fmt(t.Av_s_req,5)} + 2(${fmt(t.At_s_req,5)}) = ${fmt(t.comb_req,5)} \\;${ok(t.dcComb)?"\\le":">"}\\; \\dfrac{A_v}{s} = ${fmt(t.comb_prov,5)}\\qquad D/C = ${dc(t.dcComb)}`],
-    vars:[["A_v","All legs of the closed stirrup",fmt(sh.Av,3),"in\u00b2"]]}));
+    vars:[["A_v",S.stir.legs>2?"The two outer legs of the closed stirrup":"All legs of the closed stirrup",fmt(t.nOut*t.At,3),"in\u00b2"]]}));   /* CBOL */
+  if(cbcOuterTx()) b.appendChild(el("div","note",cbcOuterTx()));
   b.appendChild(eqBlock({title:"Section limit with torsion",ref:"AASHTO Eq. 5.7.3.3-2 with V_eff",
@@ -4189,3 +4355,3 @@ workShear
       b.appendChild(eqBlock({
-        title:"Shear strength provided by the stirrups",ref:"ACI Eq. 22.5.10.5.3",
+        title:"Shear strength provided by the stirrups",ref:"ACI Eq. 22.5.8.5.3",
         lines:[`V_s = \\dfrac{A_v f_{yt} d}{s}`,
@@ -4224,6 +4390,6 @@ workShear
       ref:SH.aashto?"AASHTO 5.7.3.6.1":"ACI 22.7.6.1 / 9.5.4.3",
-      lines:[`\\left(\\dfrac{A_v}{s}\\right)_{prov} = \\dfrac{${fmt(sh.Av)}\\text{ in}^2}{${fmt(sh.s)}\\text{ in}} = ${fmt(SH.av_prov,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`,
+      lines:[`\\left(\\dfrac{A_v}{s}\\right)_{prov} = \\dfrac{${fmt(SH.av_prov*sh.s)}\\text{ in}^2}{${fmt(sh.s)}\\text{ in}} = ${fmt(SH.av_prov,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}${S.stir.legs>2?"\\quad\\text{(the 2 outer legs of "+S.stir.legs+")}":""}`,
         `\\left(\\dfrac{A_t}{s}\\right)_{req,T} = ${fmt(SH.At_s_req,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}\\quad\\text{(per leg, from the ${SH.aashto?"Torsion Design card":"Torsion tab"})}`,
         `\\left(\\dfrac{A_v}{s}\\right)_{avail} = \\left(\\dfrac{A_v}{s}\\right)_{prov} - 2\\left(\\dfrac{A_t}{s}\\right)_{req,T} = ${fmt(SH.av_prov,5)} - 2(${fmt(SH.At_s_req,5)}) = ${fmt(SH.av_left,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`],
-      vars:[["(A_v/s)_{prov}","Total transverse steel provided",fmt(SH.av_prov,5),"in\u00b2/in"],
+      vars:[["(A_v/s)_{prov}",S.stir.legs>2?"Transverse steel provided, the two outer legs":"Total transverse steel provided",fmt(SH.av_prov,5),"in\u00b2/in"],
             ["(A_t/s)_{req,T}","Reserved for torsion, one leg",fmt(SH.At_s_req,5),"in\u00b2/in"],
@@ -4231,2 +4397,3 @@ workShear
     }));
+    if(cbcOuterTx()) b.appendChild(el("div","note",cbcOuterTx()));   /* CBOL */
     b.appendChild(eqBlock({
@@ -4274,3 +4441,3 @@ buildTorTab
     t.innerHTML="<tr><th>Combination</th><th>T_u (kip-ft)</th><th>\u03c6T_th (kip-ft)</th>"+
-      "<th>\u03c6T_n (kip-ft)</th><th>Governed by</th><th>D/C</th><th>Status</th></tr>";
+      "<th>\u03c6T_n (kip-ft)</th><th>Governed by</th><th>D/C<br>Strength</th><th>D/C<br>Section (22.7.7.1)</th><th>D/C<br>V + T stirrup</th><th>Status</th></tr>";   /* CBRC: the status is that of the three */
     CC.combos.forEach(r=>{
@@ -4284,4 +4451,5 @@ buildTorTab
         ?(isFinite(r.tor.dcr)?fmt(r.tor.dcr):"\u226b1"):"\u2014"));
+      ["torX","torVT"].forEach(id=>{ const x=r.chk.find(q=>q.id===id); tr.appendChild(el("td",null,x?(isFinite(x.dcr)?fmt(x.dcr):"\u226b1"):"\u2014")); });
       const td=el("td");
-      td.innerHTML=(!r.tor||r.tor.negligible)?'<span class="pill na">Negligible</span>':statusPill(r.tor.dcr);
+      td.innerHTML=(!r.tor||r.tor.negligible)?'<span class="pill na">Negligible</span>':statusPill(r.dcT);
       tr.appendChild(td); t.appendChild(tr);
@@ -4302,2 +4470,14 @@ buildTorTab
 }
+/* CBTF (2026-12-24): the T-beam section for the cracking torsion, worked (Torsion tab); the Report has the same steps */
+function cbcTorFlgBlock(b,F){
+  const {bw,h,bf,hf}=S.sec;
+  b.appendChild(eqBlock({title:"T-beam: A_cp and p_cp with the overhanging flange (for T_cr and A_\u2113,min)",ref:"ACI 9.2.4.4",
+    lines:[`b_o = \\min\\left(h-h_f,\\;4h_f,\\;${F.ns===1?"b_f-b_w":"\\dfrac{b_f-b_w}{2}"}\\right) = \\min(${fmt(F.proj)},\\;${fmt(F.lim)},\\;${fmt(F.ent)}) = ${fmt(F.bo)}\\text{ in ${F.ns===1?"(slab on one side)":"each side"}}`,
+      `A_{cp,f} = b_w h+${F.ns===1?"":"2"}b_oh_f = ${fmt(bw)}(${fmt(h)})+${F.ns===1?"":"2"}(${fmt(F.bo)})(${fmt(hf)}) = ${fmt(F.AcpF)}\\text{ in}^2`,
+      `p_{cp,f} = 2(b_w+h)+${2*F.ns}b_o = 2(${fmt(bw)}+${fmt(h)})+${2*F.ns}(${fmt(F.bo)}) = ${fmt(F.pcpF)}\\text{ in}`,
+      `\\dfrac{A_{cp,f}^2}{p_{cp,f}} = ${fmt(F.rF,1)}\\;${F.use?"\\ge":"<"}\\;\\dfrac{(b_wh)^2}{2(b_w+h)} = ${fmt(F.r0,1)}\\text{ in}^3\\;\\Rightarrow\\;\\text{flange ${F.use?"included":"neglected"}}`],
+    vars:[["b_o",F.ns===1?"Overhang counted, one side of the web":"Overhang counted on each side of the web",fmt(F.bo),"in"]]}));
+  b.appendChild(el("div","note",cbcTorFlgTx()));
+}
+function cbcTorFlgTx(){ return "T-beam (ACI 318-19 9.2.4.4): the overhang counted on each side is the projection of the web below the flange, h − h_f, not over 4h_f and not over the overhang entered; it is neglected where A_cp²/p_cp comes out smaller with it. It is included in T_cr (the reduction of a compatibility torsion to φT_cr, 22.7.3.2) and in A_cp of A_ℓ,min (9.6.4.3). The threshold torsion T_th uses the web alone, b_w × h (smaller: conservative), and A_oh is that of the stirrup in the web. If the slab cast with the beam is wider than b_f, the overhang may be more than counted here."; }
 function workTorsion(b,r){
@@ -4335,2 +4515,3 @@ workTorsion
   }));
+  if(T.TF.tee) cbcTorFlgBlock(b,T.TF);   /* CBTF */
   if(T.compat){
@@ -4355,3 +4536,4 @@ workTorsion
     title:"Cracking torsion",ref:"ACI 22.7.5.1",
-    lines:[`T_{cr} = 4\\lambda\\sqrt{f'_c}\\left(\\dfrac{A_{cp}^2}{p_{cp}}\\right) = ${fmt(T.Tcr*12*1000,0)}\\text{ lb-in}`,
+    lines:[`T_{cr} = 4\\lambda\\sqrt{f'_c}\\left(\\dfrac{A_{cp}^2}{p_{cp}}\\right)`,
+      `T_{cr} = 4(${fmt(S.mat.lambda,2)})${sqrtfc_psi(fc)>100?"(100\\text{ psi, max per 22.7.2.1})":"\\sqrt{"+fmt(fc*1000,0)+"\\text{ psi}}"}\\left(\\dfrac{(${fmt(T.TF.Acp)}\\text{ in}^2)^2}{${fmt(T.TF.pcp)}\\text{ in}}\\right) = ${fmt(T.Tcr*12*1000,0)}\\text{ lb-in}${T.TF.use?"\\quad\\text{(flange included, 9.2.4.4)}":""}`,
       `T_{cr} = \\dfrac{${fmt(T.Tcr*12*1000,0)}\\text{ lb-in}}{1000\\;\\text{lb/kip}\\times 12\\;\\text{in/ft}} = ${fmt(T.Tcr)}\\text{ kip-ft}`,
@@ -4438,5 +4620,5 @@ workTorsion
     title:"Minimum combined transverse reinforcement",ref:"ACI 9.6.4.2",
-    lines:[`\\dfrac{A_v+2A_t}{s} = ${fmt(T.Av_s,4)}+2(${fmt(T.At_s,4)}) = ${fmt(T.comb,4)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`,
+    lines:[`\\left(\\dfrac{A_v+2A_t}{s}\\right)_{prov} = \\dfrac{${T.nOut}(${fmt(T.At)})}{${fmt(T.s)}} = ${fmt(T.comb,4)}\\;\\tfrac{\\text{in}^2}{\\text{in}}\\;${T.combMinOK?"\\ge":"<"}\\;\\left(\\dfrac{A_v+2A_t}{s}\\right)_{min}`,
       `\\left(\\dfrac{A_v+2A_t}{s}\\right)_{min} = \\max\\left(\\dfrac{0.75\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}(${fmt(bw)}\\text{ in})}{${fmt(fyt*1000,0)}\\text{ psi}},\\;\\dfrac{50(${fmt(bw)}\\text{ in})}{${fmt(fyt*1000,0)}\\text{ psi}}\\right) = ${fmt(T.combMin,4)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`],
-    vars:[["A_v/s","Shear steel provided",fmt(T.Av_s,4),"in\u00b2/in"]]
+    vars:[["(A_v+2A_t)/s","Provided: the legs next to the sides of the beam, once (the same stirrup serves both)",fmt(T.comb,4),"in\u00b2/in"]]
   }));
@@ -4450,4 +4632,5 @@ workTorsion
       ...((Math.abs(r.Vu)/0.75 - T.Vc_k)<0?[`\\text{The numerator is negative (}${fmt(Math.abs(r.Vu)/0.75-T.Vc_k)}\\text{ kip): the concrete alone carries the shear, so no stirrup area is required for shear and the value is taken as zero.}`]:[]),
-      `${fmt(T.Av_s_req,5)} + 2(${fmt(T.At_s_req,5)}) = ${fmt(T.comb_req,5)} \\;${T.combVT_OK?"\\le":">"}\\; ${fmt(T.comb_prov,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}`],
-    vars:[["(A_v/s)_{prov}","Total transverse steel provided per inch",fmt(T.comb_prov,5),"in\u00b2/in"],
+      `\\left(\\dfrac{A_v}{s}\\right)_{prov} = \\dfrac{${T.nOut}(${fmt(T.At)})}{${fmt(T.s)}} = ${fmt(T.comb_prov,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}${S.stir.legs>2?"\\quad\\text{(the 2 outer legs of "+S.stir.legs+")}":""}`,
+      `${fmt(T.Av_s_req,5)} + 2(${fmt(T.At_s_req,5)}) = ${fmt(T.comb_req,5)} \\;${T.combVT_OK?"\\le":">"}\\; ${fmt(T.comb_prov,5)}\\;\\tfrac{\\text{in}^2}{\\text{in}}\\qquad D/C = ${T.comb_prov>0?fmt(T.comb_req/T.comb_prov,3):"\\infty"}`],
+    vars:[["(A_v/s)_{prov}",S.stir.legs>2?"Transverse steel provided per inch, the two outer legs":"Total transverse steel provided per inch",fmt(T.comb_prov,5),"in\u00b2/in"],
           ["V_c","Concrete shear contribution (from the shear module)",fmt(T.Vc_k),"kip"],
@@ -4455,2 +4638,3 @@ workTorsion
   }));
+  if(cbcOuterTx()) b.appendChild(el("div","note",cbcOuterTx()));   /* CBOL */
   const cvt=el("div",T.combVT_OK?"okBox":"errBox");
@@ -4463,3 +4647,3 @@ workTorsion
     lines:[`A_{\\ell,min} = \\dfrac{5\\sqrt{f'_c}A_{cp}}{f_y} - \\max\\left(\\dfrac{A_t}{s},\\dfrac{25b_w}{f_{yt}}\\right)p_h\\dfrac{f_{yt}}{f_y}\\quad\\text{(lesser of (a), (b))}`,
-      `A_{\\ell,min} = \\dfrac{5\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}(${fmt(T.Acp)}\\text{ in}^2)}{${fmt(T.fyl*1000,0)}\\text{ psi}} - \\max\\left(${fmt(T.At_s,4)},\\;${fmt(T.AtsFloor,4)}\\right)\\tfrac{\\text{in}^2}{\\text{in}}(${fmt(T.ph)}\\text{ in})\\dfrac{${fmt(fyt)}}{${fmt(T.fyl)}} = ${fmt(T.Al_min,3)}\\text{ in}^2`,
+      `A_{\\ell,min} = \\dfrac{5\\sqrt{${fmt(fc*1000,0)}\\text{ psi}}(${fmt(T.TF.Acp)}\\text{ in}^2)}{${fmt(T.fyl*1000,0)}\\text{ psi}} - \\max\\left(${fmt(T.At_s,4)},\\;${fmt(T.AtsFloor,4)}\\right)\\tfrac{\\text{in}^2}{\\text{in}}(${fmt(T.ph)}\\text{ in})\\dfrac{${fmt(fyt)}}{${fmt(T.fyl)}} = ${fmt(T.Al_min,3)}\\text{ in}^2`,
       `A_\\ell = ${fmt(T.Al,3)}\\text{ in}^2 \\;${T.AlMinOK?"\\ge":"<"}\\; ${fmt(T.Al_min,3)}\\text{ in}^2`],
@@ -4474,3 +4658,3 @@ workTorsion
   b.appendChild(eqBlock({
-    title:"Minimum longitudinal bar diameter",ref:"ACI 9.7.6.3.4",
+    title:"Minimum longitudinal bar diameter",ref:"ACI 9.7.5.2",
     lines:[`d_{b,min} = \\max(0.042s,\\;\\#3) = \\max(0.042(${fmt(T.s)}),\\;0.375) = ${fmt(T.dbMin,3)}\\text{ in}`],
@@ -4694,18 +4878,9 @@ buildValidTab
               " (combination "+r.name+")."}); }); });
-      CC.combos.forEach(r=>{
-        if(Math.abs(r.Mu)>1e-9&&r.dcM>1.0001)
-          failed.push({code:"ACI 9.3 / 22.2",name:"Flexural strength \u2014 "+r.name,
-            msg:"D/C = "+(isFinite(r.dcM)?fmt(r.dcM):"\u226b1 (no capacity)")+" exceeds 1.00."});   /* D11: was "D/C = \u2014" when unbounded */
-        if(Math.abs(r.Vu)>1e-9&&r.dcV_eff>1.0001)
-          failed.push({code:S.code==='ACI'?"ACI 22.5":"AASHTO 5.7.3",name:"Shear strength \u2014 "+r.name,
-            msg:"D/C = "+(isFinite(r.dcV_eff)?fmt(r.dcV_eff):"\u226b1 (no capacity)")+" exceeds 1.00."});   /* D11: was "D/C = \u2014" when unbounded */
-        if(r.tor&&!r.tor.negligible){
-          if(r.dcT>1.0001) failed.push({code:"ACI 22.7.6.1",name:"Torsional strength \u2014 "+r.name,
-            msg:"D/C = "+(isFinite(r.dcT)?fmt(r.dcT):"\u226b1 (no capacity)")+" exceeds 1.00."});   /* D11: was "D/C = \u2014" when unbounded */
-          if(!r.tor.sizeOK) failed.push({code:"ACI 22.7.7.1",name:"Cross-sectional limit \u2014 "+r.name,
-            msg:"Combined shear and torsional stress exceeds the limit; the section is too small."});
-          if(!r.tor.combVT_OK) failed.push({code:"ACI 22.7.6.1",name:"Combined V+T stirrup \u2014 "+r.name,
-            msg:"The stirrup cannot serve the shear and torsion acting together."});
-        }
-      });
+      /* CBRC: the checks of every combination from its own list (was flexure, shear and the ACI torsion checks only, with ACI articles
+         in AASHTO mode), then the deflection check. An unbounded D/C reads "\u226b1 (no capacity)" (D11). */
+      CC.combos.forEach(r=>r.chk.forEach(x=>{ if(x.ok) return;
+        failed.push({code:x.ref,name:x.name+" \u2014 "+r.name,
+          msg:"D/C = "+(isFinite(x.dcr)?fmt(x.dcr):"\u226b1 (no capacity)")+" exceeds 1.00"+(x.why?": "+x.why:"")+"."}); }));
+      if(S.code==='ACI') cbcDeflChecks().forEach(c=>{ if(c.na||c.dcr==null||(c.forceOK!==false&&c.dcr<=1.0001)) return;
+        failed.push({code:c.ref,name:c.label,msg:"D/C = "+fmt(c.dcr)+" exceeds 1.00 (service loads)."}); });
     }
@@ -4755,2 +4930,3 @@ buildInputEchoTab
       row("Flange thickness, h_f",fmt(S.sec.hf),"in");
+      if(S.code==='ACI') cbcFlgIn().forEach(x=>row(x[0],x[1],x[2]));   /* CBFW */
       if(S.code==='ACI') row("Beam (A_s,min, flange in tension, 9.6.1.2)",S.sec.asminSupport==='indeterminate'?"statically indeterminate":"statically determinate",""); }
@@ -4792,3 +4968,3 @@ buildInputEchoTab
         " torsion, \u03b8 = "+fmt(S.tor.theta,0)+"\u00b0, longitudinal torsion steel A_\u2113 = "+
-        fmt(S.tor.Al)+" in\u00b2 (entered separately from the flexural layers above)."));
+        fmt(S.tor.Al)+" in\u00b2"+(S.tor.AlSize?", #"+S.tor.AlSize+" bars":"")+" (entered separately from the flexural layers above)."));
     }
@@ -5135,5 +5311,5 @@ plotDCR
     tr("Flexure",CC.combos.map(r=>Math.abs(r.Mu)<1e-9?null:r.dcM),"#1E3A5F"),
-    tr("Shear",CC.combos.map(r=>Math.abs(r.Vu)<1e-9?null:r.dcV),"#2563EB")];
-  if(S.tor.present&&S.code==='ACI'&&CC.combos.some(r=>r.tor&&!r.tor.negligible))
-    data.push(tr("Torsion",CC.combos.map(r=>(!r.tor||r.tor.negligible)?null:r.tor.dcr),"#B45309"));
+    tr("Shear",CC.combos.map(r=>Math.abs(r.Vu)<1e-9?null:r.dcV_eff),"#2563EB")];   /* CBRC: as the matrix (was the shear D/C before the torsion demand, and the torsional strength alone) */
+  const tq=r=>(r.tor&&!r.tor.negligible)||r.torD;
+  if(CC.combos.some(tq)) data.push(tr("Torsion",CC.combos.map(r=>tq(r)?r.dcT:null),"#B45309"));
   Plotly.newPlot(host,data,{
@@ -6195,4 +6371,4 @@ cbcResultRows
     const T=chk.filter(x=>x.tab==="tabTor");
-    const pk=[r=>r.tor.dcr, r=>r.tor.lhs/r.tor.rhs, r=>r.tor.comb_prov>0?r.tor.comb_req/r.tor.comb_prov:Infinity];   /* as allChecks */
-    CC.combos.forEach(r=>T.forEach((c,i)=>rows.push([c.label+" — "+nm(r),c.ref,(!r.tor||r.tor.negligible)?null:pk[i](r)])));
+    const pk=["torN","torX","torVT"];   /* CBRC: the combination's own list, in allChecks order */
+    CC.combos.forEach(r=>T.forEach((c,i)=>{ const x=r.chk.find(q=>q.id===pk[i]); rows.push([c.label+" — "+nm(r),c.ref,x?x.dcr:null]); }));
   }
@@ -6382,3 +6558,3 @@ cS
 /* "ACI 22.5 / 9.5.4.3" -> "ACI 318-19 22.5 / 9.5.4.3"; "AASHTO Eq. 5.7.3.3-3" -> "AASHTO LRFD 10th Ed. Eq. 5.7.3.3-3" */
-const cRef=r=>String(r||'').replace(/^ACI (?!318)/,'ACI 318-19 ').replace(/^AASHTO (?!LRFD|MBE)/,'AASHTO LRFD 10th Ed. ');
+const cRef=r=>String(cbcFxRef(r||'')).replace(/^ACI (?!318)/,'ACI 318-19 ').replace(/^AASHTO (?!LRFD|MBE)/,'AASHTO LRFD 10th Ed. ');
 const cU=s=>String(s==null?'':s).replace(/\u00b2/g,'^{2}').replace(/\u00b3/g,'^{3}').replace(/\u2074/g,'^{4}');
@@ -6404,3 +6580,4 @@ cbcRptFlex
   if(ACI) ph.push(cS({id:'etl',label:'Tension-controlled strain limit',sym:'\\varepsilon_{tl}',eq:'\\varepsilon_{ty}+0.003',sub:fmt(fy/ES,5)+'+0.003',value:fy/ES+0.003,d:5,ref:cRef('ACI Table 21.2.2')}));
-  else if(fy>75) ph.push(cS({id:'etl',label:'Tension-controlled strain limit (0.008 at 100 ksi)',sym:'\\varepsilon_{tl}',eq:'0.005+0.003\\dfrac{f_y-75}{25}',sub:'0.005+0.003\\dfrac{'+fmt(fy)+'-75}{25}',value:aashtoEtl(fy),d:5,ref:'AASHTO LRFD 10th Ed. 5.6.2.1'}));
+  else ph.push(cS({id:'ecl',label:fy<=60?'Compression-controlled strain limit':'Compression-controlled strain limit (0.004 at 100 ksi)',sym:'\\varepsilon_{cl}',eq:fy<=60?'\\min(f_y/E_s,\\;0.002)':'0.002+0.002\\dfrac{f_y-60}{40}',sub:fy<=60?'\\min('+fmt(fy/ES,5)+',\\;0.002)':'0.002+0.002\\dfrac{'+fmt(fy)+'-60}{40}',value:aashtoEcl(fy),d:5,ref:'AASHTO LRFD 10th Ed. 5.6.2.1'}));   /* CBEC */
+  if(!ACI&&fy>75) ph.push(cS({id:'etl',label:'Tension-controlled strain limit (0.008 at 100 ksi)',sym:'\\varepsilon_{tl}',eq:'0.005+0.003\\dfrac{f_y-75}{25}',sub:'0.005+0.003\\dfrac{'+fmt(fy)+'-75}{25}',value:aashtoEtl(fy),d:5,ref:'AASHTO LRFD 10th Ed. 5.6.2.1'}));
   ph.push(cS({id:'cls',label:'Section classification',sym:'',value:r.pf.cls}),
@@ -6465,4 +6642,4 @@ cbcRptShear
     T.push({title:'Concrete contribution',ref:cRef('ACI 22.5.5.1'),steps:cs});
-    if(S.stir.present) T.push({title:'Transverse reinforcement contribution',ref:cRef('ACI 22.5.10.5.3, 22.5.1.2'),steps:[
-      cS({id:'Vs',label:'Shear strength provided by the stirrups',sym:'V_{s}',eq:'\\dfrac{A_v f_{yt} d}{s}',sub:'\\dfrac{('+fmt(sh.Av)+')('+fmt(fyt)+')('+fmt(sh.d)+')}{'+fmt(sh.s)+'}',value:sh.Vs,unit:'kip',ref:cRef('ACI Eq. 22.5.10.5.3')}),
+    if(S.stir.present) T.push({title:'Transverse reinforcement contribution',ref:cRef('ACI 22.5.8.5.3, 22.5.1.2'),steps:[
+      cS({id:'Vs',label:'Shear strength provided by the stirrups',sym:'V_{s}',eq:'\\dfrac{A_v f_{yt} d}{s}',sub:'\\dfrac{('+fmt(sh.Av)+')('+fmt(fyt)+')('+fmt(sh.d)+')}{'+fmt(sh.s)+'}',value:sh.Vs,unit:'kip',ref:cRef('ACI Eq. 22.5.8.5.3')}),
       cS({id:'VsMax',label:'Upper limit on the stirrup contribution',sym:'V_{s,max}',eq:"8\\sqrt{f'_c}\\,b_w d",sub:'8\\sqrt{'+fmt(fc*1000,0)+'}('+fmt(bw)+')('+fmt(sh.d)+')/1000',value:sh.VsMax,unit:'kip',ref:cRef('ACI 22.5.1.2')}),
@@ -6479,3 +6656,3 @@ cbcRptShear
     T.push({title:'Transverse steel shared with torsion',ref:SH.aashto?'AASHTO LRFD 10th Ed. 5.7.3.6.1':cRef('ACI 22.7.6.1 / 9.5.4.3'),steps:[
-      cS({id:'avprov',label:'Total transverse steel provided',sym:'(A_v/s)_{prov}',eq:'',sub:'\\dfrac{'+fmt(sh.Av)+'}{'+fmt(sh.s)+'}',value:SH.av_prov,unit:'in^{2}/in',d:5}),
+      cS({id:'avprov',label:S.stir.legs>2?'Transverse steel provided, the two outer legs':'Total transverse steel provided',sym:'(A_v/s)_{prov}',eq:'',sub:'\\dfrac{'+fmt(SH.av_prov*sh.s)+'}{'+fmt(sh.s)+'}',value:SH.av_prov,unit:'in^{2}/in',d:5,note:cbcOuterTx()}),
       cS({id:'atreq',label:'Reserved for torsion, one leg (from the torsion steps)',sym:'(A_t/s)_{req,T}',value:SH.At_s_req,unit:'in^{2}/in',d:5}),
@@ -6510,4 +6687,10 @@ cbcRptTor
   T.push({title:'Threshold torsion',ref:cRef('ACI 22.7.4.1'),steps:th});
+  if(Q.TF.tee){ const F=Q.TF, hf=S.sec.hf;   /* CBTF: ACI 318-19 9.2.4.4 */
+    T.splice(1,0,{title:'T-beam: A_cp and p_cp with the overhanging flange (for T_cr and A_ℓ,min)',ref:cRef('ACI 9.2.4.4'),steps:[
+      cS({id:'bo',label:F.ns===1?'Overhang counted, slab on one side of the web':'Overhang counted on each side of the web',sym:'b_{o}',eq:'\\min\\left(h-h_f,\\;4h_f,\\;'+(F.ns===1?'b_f-b_w':'\\dfrac{b_f-b_w}{2}')+'\\right)',sub:'\\min('+fmt(F.proj)+',\\;'+fmt(F.lim)+',\\;'+fmt(F.ent)+')',value:F.bo,unit:'in'}),
+      cS({id:'AcpF',label:'Area with the flange',sym:'A_{cp,f}',eq:'b_w h+'+(F.ns===1?'':'2')+'b_oh_f',sub:fmt(bw)+'('+fmt(h)+')+'+(F.ns===1?'':'2')+'('+fmt(F.bo)+')('+fmt(hf)+')',value:F.AcpF,unit:'in^{2}'}),
+      cS({id:'pcpF',label:'Perimeter with the flange',sym:'p_{cp,f}',eq:'2(b_w+h)+'+(2*F.ns)+'b_o',sub:'2('+fmt(bw)+'+'+fmt(h)+')+'+(2*F.ns)+'('+fmt(F.bo)+')',value:F.pcpF,unit:'in'}),
+      cS({id:'flgT',label:F.use?'Not less than the web alone: the flange is included':'Less than the web alone: the flange is neglected',sym:'A_{cp,f}^2/p_{cp,f}',eq:F.use?'\\ge (b_wh)^2/[2(b_w+h)]':'\\lt (b_wh)^2/[2(b_w+h)]',sub:fmt(F.rF,1)+(F.use?' \\ge ':' \\lt ')+fmt(F.r0,1),value:F.rF,unit:'in^{3}',d:1,note:cbcTorFlgTx()})]}); }
   if(Q.negligible) return [{type:'topics',title:'Worked steps',list:T}];
-  T.push({title:'Cracking torsion',ref:cRef('ACI 22.7.5.1'),steps:[cS({id:'Tcr',label:'Cracking torsion',sym:'T_{cr}',eq:"4\\lambda\\sqrt{f'_c}\\left(\\dfrac{A_{cp}^2}{p_{cp}}\\right)",sub:'4('+fmt(S.mat.lambda,2)+')('+rt+')\\left(\\dfrac{'+fmt(Q.Acp)+'^2}{'+fmt(Q.pcp)+'}\\right)/12000',value:Q.Tcr,unit:'kip-ft'})]});
+  T.push({title:'Cracking torsion',ref:cRef('ACI 22.7.5.1'),steps:[cS({id:'Tcr',label:'Cracking torsion',sym:'T_{cr}',eq:"4\\lambda\\sqrt{f'_c}\\left(\\dfrac{A_{cp}^2}{p_{cp}}\\right)",sub:'4('+fmt(S.mat.lambda,2)+')('+rt+')\\left(\\dfrac{'+fmt(Q.TF.Acp)+'^2}{'+fmt(Q.TF.pcp)+'}\\right)/12000',value:Q.Tcr,unit:'kip-ft',note:Q.TF.use?'A_cp and p_cp with the overhanging flange (9.2.4.4)':''})]});
   T.push({title:'Provided torsional reinforcement',ref:cRef('ACI 22.7.6.1(b)'),steps:[
@@ -6528,3 +6711,3 @@ cbcRptTor
     cS({id:'size',label:'Cross-sectional limit: combined stress / limit',sym:'\\dfrac{v}{v_{lim}}',eq:'',sub:'\\dfrac{'+fmt(Q.lhs,1)+'}{'+fmt(Q.rhs,1)+'}',value:Q.lhs/Q.rhs,d:3,ok:Q.sizeOK})]});
-  const mn=[cS({id:'comb',label:'Combined transverse reinforcement provided',sym:'\\dfrac{A_v+2A_t}{s}',eq:'',sub:fmt(Q.Av_s,4)+'+2('+fmt(Q.At_s,4)+')',value:Q.comb,unit:'in^{2}/in',d:4,ref:cRef('ACI 9.6.4.2')}),
+  const mn=[cS({id:'comb',label:'Combined transverse reinforcement provided (the legs next to the sides of the beam, once)',sym:'\\dfrac{A_v+2A_t}{s}',eq:'',sub:'\\dfrac{'+Q.nOut+'('+fmt(Q.At)+')}{'+fmt(Q.s)+'}',value:Q.comb,unit:'in^{2}/in',d:4,ref:cRef('ACI 9.6.4.2')}),
     cS({id:'combMin',label:'Minimum combined transverse reinforcement',sym:'\\left(\\dfrac{A_v+2A_t}{s}\\right)_{min}',eq:"\\max\\left(\\dfrac{0.75\\sqrt{f'_c}b_w}{f_{yt}},\\;\\dfrac{50 b_w}{f_{yt}}\\right)",sub:'\\max\\left(\\dfrac{0.75\\sqrt{'+fmt(fc*1000,0)+'}('+fmt(bw)+')}{'+fmt(fyt*1000,0)+'},\\;\\dfrac{50('+fmt(bw)+')}{'+fmt(fyt*1000,0)+'}\\right)',value:Q.combMin,unit:'in^{2}/in',d:4,ok:Q.combMinOK,ref:cRef('ACI 9.6.4.2')}),
@@ -6532,4 +6715,4 @@ cbcRptTor
     cS({id:'Avsreq',label:'Shear transverse steel required',sym:'(A_v/s)_{req}',eq:'\\max\\left(\\dfrac{V_u/\\phi - V_c}{f_{yt}\\,d},\\;0\\right)',sub:'\\max\\left(\\dfrac{'+fmt(Math.abs(r.Vu))+'/0.75 - '+fmt(Q.Vc_k)+'}{('+fmt(fyt)+')('+fmt(r.sh.d)+')},\\;0\\right)',value:Q.Av_s_req,unit:'in^{2}/in',d:5}),
-    cS({id:'combVT',label:'Stirrup adequate for shear and torsion acting together',sym:'(A_v/s)_{req} + 2(A_t/s)_{req}',eq:'\\le (A_v/s)_{prov}',sub:fmt(Q.Av_s_req,5)+' + 2('+fmt(Q.At_s_req,5)+') = '+fmt(Q.comb_req,5)+(Q.combVT_OK?' \\le ':' \\gt ')+fmt(Q.comb_prov,5),value:Q.comb_prov>0?Q.comb_req/Q.comb_prov:Infinity,d:3,ok:Q.combVT_OK,ref:cRef('ACI 22.7.6.1 / 9.5.4.3')}),
-    cS({id:'Almin',label:'Minimum longitudinal torsion reinforcement',sym:'A_{\\ell,min}',eq:"\\dfrac{5\\sqrt{f'_c}A_{cp}}{f_y} - \\max\\left(\\dfrac{A_t}{s},\\dfrac{25b_w}{f_{yt}}\\right)p_h\\dfrac{f_{yt}}{f_y}",sub:'\\dfrac{5\\sqrt{'+fmt(fc*1000,0)+'}('+fmt(Q.Acp)+')}{'+fmt(Q.fyl*1000,0)+'} - \\max\\left('+fmt(Q.At_s,4)+',\\;'+fmt(Q.AtsFloor,4)+'\\right)('+fmt(Q.ph)+')\\dfrac{'+fmt(fyt)+'}{'+fmt(Q.fyl)+'}',value:Q.Al_min,unit:'in^{2}',d:3,ref:cRef('ACI 9.6.4.3')}),
+    cS({id:'combVT',label:'Stirrup adequate for shear and torsion acting together',sym:'(A_v/s)_{req} + 2(A_t/s)_{req}',eq:'\\le (A_v/s)_{prov}',sub:fmt(Q.Av_s_req,5)+' + 2('+fmt(Q.At_s_req,5)+') = '+fmt(Q.comb_req,5)+(Q.combVT_OK?' \\le ':' \\gt ')+fmt(Q.comb_prov,5),value:Q.comb_prov>0?Q.comb_req/Q.comb_prov:Infinity,d:3,ok:Q.combVT_OK,ref:cRef('ACI 22.7.6.1 / 9.5.4.3'),note:cbcOuterTx()}),
+    cS({id:'Almin',label:'Minimum longitudinal torsion reinforcement',sym:'A_{\\ell,min}',eq:"\\dfrac{5\\sqrt{f'_c}A_{cp}}{f_y} - \\max\\left(\\dfrac{A_t}{s},\\dfrac{25b_w}{f_{yt}}\\right)p_h\\dfrac{f_{yt}}{f_y}",sub:'\\dfrac{5\\sqrt{'+fmt(fc*1000,0)+'}('+fmt(Q.TF.Acp)+')}{'+fmt(Q.fyl*1000,0)+'} - \\max\\left('+fmt(Q.At_s,4)+',\\;'+fmt(Q.AtsFloor,4)+'\\right)('+fmt(Q.ph)+')\\dfrac{'+fmt(fyt)+'}{'+fmt(Q.fyl)+'}',value:Q.Al_min,unit:'in^{2}',d:3,ref:cRef('ACI 9.6.4.3')}),
     cS({id:'AlminOK',label:'Longitudinal torsion steel at least the minimum',sym:'A_{\\ell}',eq:'\\ge A_{\\ell,min}',sub:fmt(Q.Al,3)+(Q.AlMinOK?' \\ge ':' \\lt ')+fmt(Q.Al_min,3),value:Q.Al,unit:'in^{2}',d:3,ok:Q.AlMinOK}),
@@ -6537,4 +6720,4 @@ cbcRptTor
     cS({id:'sOK',label:'Stirrup spacing',sym:'s',eq:'\\le s_{max}',sub:fmt(Q.s)+(Q.spacingOK?' \\le ':' \\gt ')+fmt(Q.sMax),value:Q.s,unit:'in',ok:Q.spacingOK}),
-    cS({id:'dbMin',label:'Minimum longitudinal bar diameter',sym:'d_{b,min}',eq:'\\max(0.042s,\\;0.375)',sub:'\\max(0.042('+fmt(Q.s)+'),\\;0.375)',value:Q.dbMin,unit:'in',d:3,ref:cRef('ACI 9.7.6.3.4')})];
-  T.push({title:'Minimum reinforcement and detailing',ref:cRef('ACI 9.6.4, 9.7.6.3, 22.7.6.1'),steps:mn});
+    cS({id:'dbMin',label:'Minimum longitudinal bar diameter',sym:'d_{b,min}',eq:'\\max(0.042s,\\;0.375)',sub:'\\max(0.042('+fmt(Q.s)+'),\\;0.375)',value:Q.dbMin,unit:'in',d:3,ref:cRef('ACI 9.7.5.2')})];
+  T.push({title:'Minimum reinforcement and detailing',ref:cRef('ACI 9.6.4, 9.7.5, 9.7.6.3, 22.7.6.1'),steps:mn});
   return [{type:'topics',title:'Worked steps',list:T}];
@@ -6551,3 +6734,3 @@ cbcRptModel
       ['Design code',codeName,''],...(cbcSlab()?[['Member type',cbcSlabAct()?'One-way slab, actual width b = '+fmt(S.sec.bw)+' in: A_s, actions and results for the full width b; bars per layer n = floor(b/s) (ACI 318-19 Chapter 7)':'One-way slab: a 12 in strip; A_s, actions and results per 1 ft width (ACI 318-19 Chapter 7)','']]:[]),['Section type',S.sec.type==='tee'?'T-beam':'Rectangular',''],['Web width $b_{w}$',{t:fmt(S.sec.bw),n:true},'in'],['Overall depth h',{t:fmt(S.sec.h),n:true},'in'],
-      ...(S.sec.type==='tee'?[['Flange width $b_{f}$',{t:fmt(S.sec.bf),n:true},'in'],['Flange thickness $h_{f}$',{t:fmt(S.sec.hf),n:true},'in']].concat(S.code==='ACI'?[['Beam for $A_{s,min}$, flange in tension (9.6.1.2)',S.sec.asminSupport==='indeterminate'?'statically indeterminate':'statically determinate','']]:[]):[]),
+      ...(S.sec.type==='tee'?[['Flange width $b_{f}$',{t:fmt(S.sec.bf),n:true},'in'],['Flange thickness $h_{f}$',{t:fmt(S.sec.hf),n:true},'in']].concat(S.code==='ACI'?cbcFlgIn():[],S.code==='ACI'?[['Beam for $A_{s,min}$, flange in tension (9.6.1.2)',S.sec.asminSupport==='indeterminate'?'statically indeterminate':'statically determinate','']]:[]):[]),
       ["$f^{\\prime}_{c}$",{t:fmt(S.mat.fc),n:true},'ksi'],['$f_{y}$',{t:fmt(S.mat.fy),n:true},'ksi'],['$f_{yt}$',{t:fmt(S.mat.fyt),n:true},'ksi'],...(S.code==='AASHTO'?[['$f_{yt}$ up to 100 ksi (5.4.3.3, no torsion; 5.7.2.7)',S.mat.fyt100?'yes':'no','']]:[]),['$\\lambda$',{t:fmt(S.mat.lambda,2),n:true},''],...(S.code==='AASHTO'?[['Unit weight $w_{c}$ for $E_{c}$',S.mat.wc>0?{t:fmt(S.mat.wc,3),n:true}:(S.mat.lambda<1?'0.110 (lightweight, not entered)':'Table 3.5.1-1'),'kcf']]:[]),
@@ -6555,3 +6738,3 @@ cbcRptModel
     subs.push({title:'Reinforcement',items:[{type:'table',head:['Layer','Bars','Size','$A_{s}$ (in²)','Face','d (in)','Source'],rows:G.map((L,i)=>[L.side+(i+1),cbcSlab()&&L.s>0?(cbcSlabAct()?L.n+' ':'')+'@ '+fmt(L.s)+' in':String(L.n),'#'+L.size,{t:fmt(L.As),n:true},L.face==='tension'?'Tension':'Compression',{t:fmt(L.d),n:true},L.manual?'manual override':'auto-stacked'])},
-      ...cbrNL('Other reinforcement:',[S.stir.present?['Transverse:',S.stir.legs+'-leg #'+S.stir.size+' closed stirrup at '+fmt(S.stir.s)+' in. ($A_{v}$ = '+fmt(S.stir.legs*REBAR[S.stir.size].a)+' in²).']:'No transverse reinforcement specified.',S.tor.present&&ACI?['Torsion:',(S.tor.kind==='compatibility'?'compatibility':'equilibrium')+' torsion, θ = '+fmt(S.tor.theta,0)+'°, $A_{\\ell}$ = '+fmt(S.tor.Al)+' in².']:null,S.skin&&S.skin.size&&S.skin.s>0?['Skin bars:','#'+S.skin.size+' at '+fmt(S.skin.s)+' in on each side face (drawn over the zone of 9.7.2.3 / 5.6.7 only, the first one spacing from the outermost tension layer).']:['Skin bars:','none entered.'],['Clear spacing between layers:',fmt(S.layerClear)+' in.']])]});   /* CBM3: skin bars; CBNL: as a list */
+      ...cbrNL('Other reinforcement:',[S.stir.present?['Transverse:',S.stir.legs+'-leg #'+S.stir.size+' closed stirrup at '+fmt(S.stir.s)+' in. ($A_{v}$ = '+fmt(S.stir.legs*REBAR[S.stir.size].a)+' in²).']:'No transverse reinforcement specified.',S.tor.present&&ACI?['Torsion:',(S.tor.kind==='compatibility'?'compatibility':'equilibrium')+' torsion, θ = '+fmt(S.tor.theta,0)+'°, $A_{\\ell}$ = '+fmt(S.tor.Al)+' in²'+(S.tor.AlSize?', #'+S.tor.AlSize+' bars':'')+'.']:null,S.skin&&S.skin.size&&S.skin.s>0?['Skin bars:','#'+S.skin.size+' at '+fmt(S.skin.s)+' in on each side face (drawn over the zone of 9.7.2.3 / 5.6.7 only, the first one spacing from the outermost tension layer).']:['Skin bars:','none entered.'],['Clear spacing between layers:',fmt(S.layerClear)+' in.']])]});   /* CBM3: skin bars; CBNL: as a list */
     const hasT=(S.tor.present&&ACI)||!ACI;   /* CBH1b: T_u shown in AASHTO mode (as the Loads input) */
@@ -6599,3 +6782,3 @@ cbcRptModel
       if(g.merged.length) nt.push({type:'note',text:'Stands for: '+g.merged.join('; ')+' (the alternative load cases are zero).'});
-      if(g.omit) nt.push({type:'note',text:'Omitted (ACI 318-19 5.3.2): '+g.omit+(g.omitK&&g.omitK.length>1?' are':' is')+' left out of '+g.of+'; leaving it out increases '+g.why.map(a=>'|'+a+'_u| from '+fmt(Math.abs(a==='M'?g.full.Mu:g.full.Vu))+' to '+fmt(Math.abs(a==='M'?g.Mu:g.Vu))).join(' and ')+'.'});   /* CBOM */
+      if(g.omit) nt.push({type:'note',text:'Omitted (ACI 318-19 5.3.2): '+g.omit+(g.omitK&&g.omitK.length>1?' are':' is')+' left out of '+g.of+'; '+cbcOmitWhy(g)+'.'});   /* CBOM */
       if(g.terms.some(t=>t.s<0)) nt.push({type:'note',text:'Reversed: '+g.terms.filter(t=>t.s<0).map(t=>t.k).join(', ')+' (−1 × the entered M, V, T).'});
@@ -6650,3 +6833,3 @@ cbcRptModel
         cS({id:'atT'+k,label:'Transverse steel for the concurrent torsion, one leg',sym:'(A_t/s)_{T}',eq:'\\dfrac{T_u}{\\phi\\,2A_of_y\\cot\\theta}',sub:'\\dfrac{'+fmt(t.Tu,1)+'}{'+fmt(t.phi,2)+'(2)('+fmt(t.Ao,1)+')('+fmt(t.fyt)+')\\cot '+fmt(t.th,2)+'^\\circ}',value:t.At_s_req,unit:'in^{2}/in',d:5}),
-        cS({id:'dcC'+k,label:'Combined transverse reinforcement: required / provided (A_v/s = '+fmt(t.comb_prov,5)+')',sym:'\\dfrac{(A_v/s)_V+2(A_t/s)_T}{A_v/s}',eq:'\\le 1',sub:'\\dfrac{'+fmt(t.Av_s_req,5)+'+2('+fmt(t.At_s_req,5)+')}{'+fmt(t.comb_prov,5)+'}',value:t.dcComb,d:3,ok:t.dcComb<=1.0001,ref:'AASHTO LRFD 10th Ed. 5.7.3.6.1'}),
+        cS({id:'dcC'+k,label:'Combined transverse reinforcement: required / provided (A_v/s = '+fmt(t.comb_prov,5)+(S.stir.legs>2?', the two outer legs':'')+')',sym:'\\dfrac{(A_v/s)_V+2(A_t/s)_T}{A_v/s}',eq:'\\le 1',sub:'\\dfrac{'+fmt(t.Av_s_req,5)+'+2('+fmt(t.At_s_req,5)+')}{'+fmt(t.comb_prov,5)+'}',value:t.dcComb,d:3,ok:t.dcComb<=1.0001,ref:'AASHTO LRFD 10th Ed. 5.7.3.6.1',note:cbcOuterTx()}),
         cS({id:'dcS'+k,label:'Section limit with torsion (Eq. 5.7.3.3-2 applied with V_eff)',sym:'V_{eff}/\\phi(0.25f\'_cb_vd_v)',eq:'\\le 1',sub:'\\dfrac{'+fmt(t.Veff)+'}{'+fmt(sh.phi,2)+'(0.25)('+fmt(t.fc)+')('+fmt(t.bw)+')('+fmt(t.dv)+')}',value:t.dcSec,d:3,ok:t.dcSec<=1.0001})]}); });
@@ -6740,3 +6923,3 @@ CBDC_ST
 /* the condition a detailing check (or the torsion cross-section limit) states when it is not satisfied */
-const CBDC_COND={dCover:'c_c < c_c,req',dSpace:'s_clear < s_min',dLayer:'layer gap < 1 in',dAsMin:'A_s < A_s,min',
+const CBDC_COND={dCover:'c_c < c_c,req',dSpace:'s_clear < s_min',dLayer:'layer gap < s_min',dCompS:'s > s_max (compr. bars)',dCompB:'stirrup too small',dFlgW:'b_f > b_f,max',dFlgT:'h_f < 0.5b_w',dTorDb:'d_b < d_b,min',dAsMin:'A_s < A_s,min',
   dEpsMin:'ε_t < ε_ty + 0.003',dStirS:'s > s_max',dStirLeg:'leg spacing > s_max',dAvMin:'A_v/s < (A_v/s)_min',dTorS:'s > s_max (torsion)',
````

**ASD Beam Calcs frame (`suite-frame-asd`)**

````diff
@@ -607,3 +607,3 @@ defaultState
     allow:{fc_inv:1200, fs_inv:20000, fc_op:1900, fs_op:28000, ovr:{fc_inv:false,fs_inv:false,fs_op:false,fc_op:false}},
-    loads:{m_dl:250, m_ll:400},
+    loads:{m_dl:0, m_ll:0},   /* ASRF: a new page starts with no moments (was 250 / 400); saved files keep theirs */
     inherit:{fc:3000, fy:40000, b_eff:90, h_f:7.0, b_w:14, h_total:32, d_eff:28.5, as:8.00, shape:"tee", src:false},
@@ -943,6 +943,5 @@ buildInput
   mkSection("inLoads",NT("Applied Load Effects"),b=>{
-    fRow(b,"Dead load moment, M_{DL}",numIn(()=>S.loads.m_dl,v=>S.loads.m_dl=v,"10","mDl"),"kip-ft");
-    fRow(b,"Live load moment, M_{LL+I}",numIn(()=>S.loads.m_ll,v=>S.loads.m_ll=v,"10","mLl"),"kip-ft");
-    b.appendChild(el("div","note","Unfactored service moments at the section. The rating factor is "+
-      "RF = (C − M_DL) / M_{LL+I}."));
+    fRow(b,"Dead load moment, M_{DL}",numIn(()=>S.loads.m_dl||"",v=>S.loads.m_dl=v,"10","mDl"),"kip-ft");   /* ASRF: 0 shows blank */
+    fRow(b,"Live load moment, M_{LL+I}",numIn(()=>S.loads.m_ll||"",v=>S.loads.m_ll=v,"10","mLl"),"kip-ft");
+    b.appendChild(cbNL("note",ASD_LDTX[0],ASD_LDTX[1]));   /* ASRF */
   },P);
@@ -958,2 +957,15 @@ buildInput
    which gave a zero capacity and a negative rating factor; the results are now withheld ("Input error: no results"). */
+/* ASRF (2026-12-24, engineer decision): the moments and when a level is rated. A rating factor needs M_LL+I > 0 (MBE Eq. 6B.4.1-1
+   divides by it); without it there is no rating ("not rated", was "RF — ✓", "Section rates adequately"). M_DL alone above M_all is a
+   FAIL with or without a live load. rf = NaN where not rated. st: 'pass' | 'fail' | 'na'. */
+const ASD_LDTX=["Unfactored service moments at the section. RF = (C − M_DL) / M_LL+I, with C = M_all (MBE Eq. 6B.4.1-1, A_1 = A_2 = 1.0 for allowable stress).",[
+  ["Sign:","enter the moments of the moment sense chosen as positive numbers, also for the negative sense (tension at the top). A dead load moment of the opposite sense is negative: it adds to the margin."],
+  ["M_LL+I:","includes the impact and the live load distribution to this beam (MBE 4th Ed. 6B.6.4 and 6B.6.3): the tool applies neither."],
+  ["Not entered:","without M_LL+I there is no rating; a dead load moment above M_all fails by itself."]]];
+function asdLv(R,k){ const op=k==='op', M=op?R.M_op:R.M_inv, rf=op?R.rf_op:R.rf_inv, dl=R.L.m_dl>M+1e-9;
+  if(R.L.m_ll>0) return {rf,M,st:rf>=1?'pass':'fail',short:'RF '+fmt(rf),tx:dl?'M_DL = '+fmt(R.L.m_dl)+' kip-ft alone exceeds M_all = '+fmt(M)+' kip-ft':''};
+  return dl?{rf:NaN,M,st:'fail',short:'M_DL > M_all',tx:'M_DL = '+fmt(R.L.m_dl)+' kip-ft alone exceeds M_all = '+fmt(M)+' kip-ft (D/C '+(M>0?fmt(R.L.m_dl/M):'≫1')+'); no rating factor: '+asdNoLL(R)}
+    :{rf:NaN,M,st:'na',short:'not rated',tx:'not rated: '+asdNoLL(R)}; }
+function asdNoLL(R){ return R.L.m_ll<0?'M_LL+I is negative; enter it as a positive number':'M_LL+I is not entered'; }
+function asdLvs(R){ return [].concat(S.mode.inv?[['Inventory',asdLv(R,'inv')]]:[],S.mode.op?[['Operating',asdLv(R,'op')]]:[]); }
 function asdAllowErrs(){
@@ -1035,4 +1047,4 @@ compute
   const M_conc_op =(Cff*A.fc_op *z)/12000, M_steel_op =(As*A.fs_op *z)/12000, M_op =Math.min(M_conc_op ,M_steel_op );
-  const rf_inv=L.m_ll!==0?(M_inv-L.m_dl)/L.m_ll:Infinity;
-  const rf_op =L.m_ll!==0?(M_op -L.m_dl)/L.m_ll:Infinity;
+  const rf_inv=L.m_ll>0?(M_inv-L.m_dl)/L.m_ll:NaN;   /* ASRF: no rating without a live load moment (was Infinity, read as rating) */
+  const rf_op =L.m_ll>0?(M_op -L.m_dl)/L.m_ll:NaN;
   const ctrl_inv=M_conc_inv<M_steel_inv?'Concrete':'Steel';
@@ -1051,6 +1063,4 @@ TABS

-function ratePill(rf){
-  if(rf==null||!isFinite(rf)) return '<span class="pill na">N/A</span>';
-  return rf>=1.0? '<span class="pill pass">OK ('+fmt(rf)+')</span>'
-                : '<span class="pill fail">RF '+fmt(rf)+'</span>';
+function ratePill(L){   /* ASRF: L = asdLv() */
+  return L.st==='na'?'<span class="pill na">Not rated</span>':L.st==='pass'?'<span class="pill pass">OK ('+fmt(L.rf)+')</span>':'<span class="pill fail">'+(isFinite(L.rf)?'RF '+fmt(L.rf):'M_DL &gt; M_all')+'</span>';
 }
@@ -1083,8 +1093,11 @@ updateStatusChip
   if(CC.errors){ chip.className="blk"; chip.textContent="Input error"; chip.title="No results: an input is blank or zero."; return; }
-  const rfs=[]; if(S.mode.inv) rfs.push(CC.rf_inv); if(S.mode.op) rfs.push(CC.rf_op);
-  if(!rfs.length){ chip.className="blk"; chip.textContent="—"; return; }
-  const gov=Math.min.apply(null,rfs);
+  const lv=asdLvs(CC).map(x=>x[1]);   /* ASRF */
+  if(!lv.length){ chip.className="blk"; chip.textContent="—"; return; }
+  const bad=lv.find(x=>x.st==='fail'&&!isFinite(x.rf));
+  if(bad){ chip.className="ng"; chip.textContent="M_DL > M_all ✗"; chip.title=bad.tx+" — click for the Summary dashboard."; return; }
+  if(lv.some(x=>x.st==='na')){ chip.className="blk"; chip.textContent="NOT RATED"; chip.title="No rating: "+asdNoLL(CC)+" (Loads input) — click for the Summary dashboard."; return; }
+  const gov=Math.min.apply(null,lv.map(x=>x.rf));
   const ok=gov>=1.0;
   chip.className=ok?"ok":"ng";
-  chip.textContent=(isFinite(gov)?("RF "+fmt(gov)):"RF —")+(ok?" ✓":" ✗");
+  chip.textContent="RF "+fmt(gov)+(ok?" ✓":" ✗");
   chip.title=(ok?"Governing rating factor ≥ 1.0":"Governing rating factor < 1.0")+" — click for the Summary dashboard.";
@@ -1111,4 +1124,4 @@ buildSummaryTab
   const showInv=S.mode.inv, showOp=S.mode.op;
-  const govRF=Math.min.apply(null,[showInv?R.rf_inv:Infinity, showOp?R.rf_op:Infinity]);
-  const nFail=(showInv&&R.rf_inv<1?1:0)+(showOp&&R.rf_op<1?1:0);
+  const LV=asdLvs(R), nFail=LV.filter(x=>x[1].st==='fail').length, nNa=LV.filter(x=>x[1].st==='na').length;   /* ASRF */
+  const govRF=Math.min.apply(null,LV.map(x=>x[1].rf).filter(isFinite).concat(Infinity));

@@ -1117,3 +1130,3 @@ buildSummaryTab
   hd.appendChild(el("span",null,"Load Rating Summary — "+(R.isTee?"T-beam action":"Rectangular action")));
-  hd.appendChild(el("span",null,nFail===0?"All selected levels rate ≥ 1.0":(nFail+" level"+(nFail>1?"s":"")+" below 1.0")));
+  hd.appendChild(el("span",null,nFail?(nFail+" level"+(nFail>1?"s":"")+(isFinite(govRF)?" below 1.0":" not satisfied")):(nNa||!LV.length?"Not rated":"All selected levels rate ≥ 1.0")));
   d.appendChild(hd);
@@ -1122,4 +1135,5 @@ buildSummaryTab
     "<th>Controlled by</th><th style='text-align:right'>Rating factor</th><th>Status</th><th>Worked in</th></tr>";
-  const addRow=(lbl,M,ctrl,rf,show)=>{
+  const addRow=(lbl,M,ctrl,k,show)=>{
     if(!show) return;
+    const lv=asdLv(R,k), rf=lv.rf;
     const tr=el("tr");
@@ -1129,3 +1143,3 @@ buildSummaryTab
     const c2=el("td","n",isFinite(rf)?fmt(rf):"—"); if(rf<1){c2.style.color="#991B1B";c2.style.fontWeight="bold";} tr.appendChild(c2);
-    const st=el("td"); st.innerHTML=ratePill(rf); tr.appendChild(st);
+    const st=el("td"); st.innerHTML=ratePill(lv); if(lv.tx) st.title=lv.tx; tr.appendChild(st);
     const wk=el("td"); const wd=asdWorkedIn(wk,[{card:"anCap",txt:"M_all"},{card:"anRF",txt:"RF"}]); if(wd) wd.style.margin="0"; tr.appendChild(wk);   /* D11 link */
@@ -1133,8 +1147,11 @@ buildSummaryTab
   };
-  addRow("Inventory",R.M_inv,R.ctrl_inv,R.rf_inv,showInv);
-  addRow("Operating",R.M_op,R.ctrl_op,R.rf_op,showOp);
+  addRow("Inventory",R.M_inv,R.ctrl_inv,"inv",showInv);
+  addRow("Operating",R.M_op,R.ctrl_op,"op",showOp);
   d.appendChild(t); pg.appendChild(d);

-  const box=el("div", govRF>=1?"okBox":"errBox");
-  box.innerHTML = govRF>=1
+  const dlF=LV.filter(x=>x[1].st==='fail'&&!isFinite(x[1].rf));   /* ASRF */
+  const box=el("div", dlF.length?"errBox":!isFinite(govRF)?"infoBox":govRF>=1?"okBox":"errBox");
+  box.innerHTML = dlF.length ? "<b>Section is deficient under dead load alone.</b> "+dlF.map(x=>x[0]+": "+x[1].tx).join(". ").replace(/>/g,"&gt;")+"."
+    : !isFinite(govRF) ? "<b>Not rated.</b> "+asdNoLL(R)+": enter the live load moment with impact and distribution (Loads input). The dead load moment is within M_all."
+    : govRF>=1
     ? "<b>Section rates adequately.</b> The governing rating factor is <b>"+fmt(govRF)+"</b> ≥ 1.0."
@@ -1320,3 +1337,3 @@ buildAnalysisTab
     title:lvl+" rating factor", ref:"AASHTO MBE 6B (ASD)",
-    lines:["RF = \\dfrac{C - M_{DL}}{M_{LL+I}} = \\dfrac{"+F(Mg)+" - "+F(R.L.m_dl)+"}{"+F(R.L.m_ll)+"} = "+(isFinite(rf)?F(rf):"\\infty")],
+    lines:["RF = \\dfrac{C - M_{DL}}{M_{LL+I}} = \\dfrac{"+F(Mg)+" - "+F(R.L.m_dl)+"}{"+F(R.L.m_ll)+"} = "+F(rf)],
     vars:[["C","Allowable capacity (= M_all)",F(Mg),"kip-ft"],
@@ -1324,7 +1341,10 @@ buildAnalysisTab
           ["M_{LL+I}","Live load moment",F(R.L.m_ll),"kip-ft"],
-          ["RF","Rating factor",isFinite(rf)?F(rf):"∞",""]]
+          ["RF","Rating factor",F(rf),""]]
   });
+  const rfPut=(b,lvl,k,Mg,rf)=>{ const L=asdLv(R,k); if(isFinite(rf)) b.appendChild(rfBlock(lvl,Mg,rf));   /* ASRF */
+    if(L.tx) b.appendChild(el("div",L.st==='fail'?"errBox":"infoBox",lvl+": "+L.tx+".")); };
   mkSection("anRF","5. Load Rating",b=>{
-    if(S.mode.inv) b.appendChild(rfBlock("Inventory",R.M_inv,R.rf_inv));
-    if(S.mode.op)  b.appendChild(rfBlock("Operating",R.M_op ,R.rf_op ));
+    if(S.mode.inv) rfPut(b,"Inventory","inv",R.M_inv,R.rf_inv);
+    if(S.mode.op)  rfPut(b,"Operating","op",R.M_op ,R.rf_op );
+    b.appendChild(cbNL("note",ASD_LDTX[0],ASD_LDTX[1]));
   },pg);
@@ -1499,7 +1519,7 @@ asdRxResults
   if(tabId!==resTab||!R||R.errors) return null;
-  const rows=[]; if(S.mode.inv) rows.push(["Inventory rating",R.rf_inv,R.M_inv,R.ctrl_inv]);
-  if(S.mode.op) rows.push(["Operating rating",R.rf_op,R.M_op,R.ctrl_op]);
+  const rows=[]; if(S.mode.inv) rows.push(["Inventory rating",asdLv(R,'inv'),R.M_inv,R.ctrl_inv]);
+  if(S.mode.op) rows.push(["Operating rating",asdLv(R,'op'),R.M_op,R.ctrl_op]);
   if(!rows.length) return null;
-  return {type:'table',head:['Rating level','RF','Reference; M_all, control','Result'],rows:rows.map(([lab,rf,M,ctrl])=>{ const na=(rf==null||!isFinite(rf)), ok=!na&&rf>=1.0;
-    return [lab,{t:na?"n/a":fmt(rf),n:true},"AASHTO MBE 6B (ASD); M_all = "+fmt(M)+" kip-ft, "+String(ctrl).toLowerCase()+" controlled",{t:na?"N/A":(ok?"PASS":"FAIL"),cls:na?"na":(ok?"ok":"ng")}]; })};
+  return {type:'table',head:['Rating level','RF','Reference; M_all, control','Result'],rows:rows.map(([lab,L,M,ctrl])=>{ const rf=L.rf, na=L.st==='na', ok=L.st==='pass';   /* ASRF */
+    return [lab,{t:isFinite(rf)?fmt(rf):"n/a",n:true},"AASHTO MBE 6B (ASD); M_all = "+fmt(M)+" kip-ft, "+String(ctrl).toLowerCase()+" controlled"+(L.tx?"; "+L.tx:""),{t:na?"NOT RATED":(ok?"PASS":"FAIL"),cls:na?"na":(ok?"ok":"ng")}]; })};
 }
@@ -1622,2 +1642,3 @@ asdFcOpNote
   return R.A[k]>a[k]+1e-9?[Lv+' $f_{c}$:',lv+' $f_{c}$ = '+grp(R.A[k])+' psi (entered) is greater than the AASHTO MBE 4th Ed. Table 6B.5.2.4.1-1 value '+grp(a[k])+' psi for $f^{\\prime}_{c}$ = '+grp(R.fc)+' psi: confirm the owner\'s basis.']:null; }
+function asdRptSt(L){ return {t:L.st==='pass'?'PASS':L.st==='fail'?'FAIL':'NOT RATED',cls:L.st==='pass'?'ok':L.st==='fail'?'ng':'na'}; }   /* ASRF */
 function asdRptModel(){
@@ -1635,3 +1656,3 @@ asdRptModel
       ['Dead load moment $M_{DL}$',{t:F(R.L.m_dl),n:true},'kip-ft'],['Live load moment $M_{LL+I}$',{t:F(R.L.m_ll),n:true},'kip-ft']]},
-      ...cbrNL('Allowable stresses: AASHTO MBE 4th Ed. (2026) 6B.5.2, set automatically from $f^{\\prime}_{c}$ and $f_{y}$ unless entered. [[tab:tabInputEcho|On screen: Input Echo tab; the rules are on the Allowables input card]]',asdAllowBasis(R))]}]});   /* MBE4A */
+      ...cbrNL('Allowable stresses: AASHTO MBE 4th Ed. (2026) 6B.5.2, set automatically from $f^{\\prime}_{c}$ and $f_{y}$ unless entered. [[tab:tabInputEcho|On screen: Input Echo tab; the rules are on the Allowables input card]]',asdAllowBasis(R)),...cbrNL('Applied moments: '+ASD_LDTX[0],ASD_LDTX[1])]}]});   /* MBE4A; ASRF */
   const T=[];
@@ -1657,5 +1678,6 @@ asdRptModel
     aS({id:id+'.M',label:lv+' allowable moment ('+ctrl.toLowerCase()+' controlled)',sym:'M_{all}',eq:'\\min(M_{conc},\\,M_{steel})',sub:'\\min('+F(Mc)+',\\,'+F(Ms)+')',value:Mg,unit:'kip-ft'})]});
-  const rf=(lv,id,Mg,v)=>({title:lv+' rating factor',ref:'AASHTO MBE 6B (ASD)',steps:[
-    aS({id:id+'.RF',label:lv+' rating factor',sym:'RF',eq:'\\dfrac{C - M_{DL}}{M_{LL+I}}',sub:'\\dfrac{'+F(Mg)+' - '+F(R.L.m_dl)+'}{'+F(R.L.m_ll)+'}',value:isFinite(v)?v:'∞ (no live load)',d:2,note:'C = M_all: see §'+id+'.M'}),
-    aS({id:id+'.ok',label:lv+' rating: RF ≥ 1.00',sym:'',value:!isFinite(v)?'n/a':(v>=1?'yes':'no'),...(isFinite(v)?{ok:v>=1}:{})})]});
+  const rf=(lv,id,Mg,v)=>!isFinite(v)?{title:lv+' rating factor',ref:'AASHTO MBE 6B (ASD)',steps:[   /* ASRF */
+    aS({id:id+'.ok',label:lv+': '+asdLv(R,id).tx,sym:'',value:asdLv(R,id).st==='fail'?'no':'not rated',...(asdLv(R,id).st==='fail'?{ok:false}:{})})]}:({title:lv+' rating factor',ref:'AASHTO MBE 6B (ASD)',steps:[
+    aS({id:id+'.RF',label:lv+' rating factor',sym:'RF',eq:'\\dfrac{C - M_{DL}}{M_{LL+I}}',sub:'\\dfrac{'+F(Mg)+' - '+F(R.L.m_dl)+'}{'+F(R.L.m_ll)+'}',value:v,d:2,note:'C = M_all: see §'+id+'.M'}),
+    aS({id:id+'.ok',label:lv+' rating: RF ≥ 1.00',sym:'',value:v>=1?'yes':'no',ok:v>=1})]});
   if(S.mode.inv) T.push(cap('Inventory','inv',R.A.fc_inv,R.A.fs_inv,R.M_conc_inv,R.M_steel_inv,R.M_inv,R.ctrl_inv));
@@ -1675,4 +1697,4 @@ asdRptModel
     {type:'table',caption:'Load rating summary',head:['Rating level','$M_{all}$ (kip-ft)','Controlled by','RF','Status'],rows:[].concat(
-      S.mode.inv?[['Inventory',{t:F(R.M_inv),n:true,key:'an/inv.M'},R.ctrl_inv,{t:isFinite(R.rf_inv)?F(R.rf_inv):'—',n:true,key:'an/inv.RF'},isFinite(R.rf_inv)?{t:R.rf_inv>=1?'PASS':'FAIL',cls:R.rf_inv>=1?'ok':'ng'}:{t:'N/A',cls:'na'}]]:[],
-      S.mode.op?[['Operating',{t:F(R.M_op),n:true,key:'an/op.M'},R.ctrl_op,{t:isFinite(R.rf_op)?F(R.rf_op):'—',n:true,key:'an/op.RF'},isFinite(R.rf_op)?{t:R.rf_op>=1?'PASS':'FAIL',cls:R.rf_op>=1?'ok':'ng'}:{t:'N/A',cls:'na'}]]:[])},
+      S.mode.inv?[['Inventory',{t:F(R.M_inv),n:true,key:'an/inv.M'},R.ctrl_inv,{t:isFinite(R.rf_inv)?F(R.rf_inv):'—',n:true,key:'an/inv.'+(isFinite(R.rf_inv)?'RF':'ok')},asdRptSt(asdLv(R,'inv'))]]:[],
+      S.mode.op?[['Operating',{t:F(R.M_op),n:true,key:'an/op.M'},R.ctrl_op,{t:isFinite(R.rf_op)?F(R.rf_op):'—',n:true,key:'an/op.'+(isFinite(R.rf_op)?'RF':'ok')},asdRptSt(asdLv(R,'op'))]]:[])},
     ...cbrNL('Scope: singly reinforced flexure only (working stress, AASHTO Std. Spec. 8.15).',[['Compression steel','(8.15.3) is ignored.'],['Shear:','ASD shear (8.15.5) is not checked.'],['Pass:','a rating level passes when RF ≥ 1.00. [[tab:tabAnalysis|On screen: Analysis tab]]'],   /* CBNL */
@@ -1699,10 +1721,9 @@ asdDashItems
   const out=[];
-  const lvl=(name,M,ctrl,rf,mp,ma)=>{
-    const na=(rf==null||!isFinite(rf));
-    out.push({name:name+' rating',st:na?'na':(rf>=1.0?'pass':'fail'),short:na?'':'RF '+fmt(rf),
-      text:'M_all = '+fmt(M)+' kip-ft ('+String(ctrl).toLowerCase()+' controlled); RF = (M_all − M_DL)/M_LL+I = '+(na?'n/a (M_LL+I = 0)':fmt(rf)),
+  const lvl=(name,M,ctrl,k)=>{ const L=asdLv(R,k);   /* ASRF */
+    out.push({name:name+' rating',st:L.st,short:L.short,
+      text:'M_all = '+fmt(M)+' kip-ft ('+String(ctrl).toLowerCase()+' controlled); '+(isFinite(L.rf)?'RF = (M_all − M_DL)/M_LL+I = '+fmt(L.rf)+(L.tx?'; '+L.tx:''):L.tx),
       ref:'AASHTO MBE 6B (ASD); Std. Spec. 8.15',tab:'tabAnalysis',card:'anRF'});
   };
-  if(S.mode.inv) lvl('Inventory',R.M_inv,R.ctrl_inv,R.rf_inv);
-  if(S.mode.op) lvl('Operating',R.M_op,R.ctrl_op,R.rf_op);
+  if(S.mode.inv) lvl('Inventory',R.M_inv,R.ctrl_inv,'inv');
+  if(S.mode.op) lvl('Operating',R.M_op,R.ctrl_op,'op');
   /* the Summary tab's notices (buildSummaryTab), same tests */
````

**Development & Splice frame (`suite-frame-dev`)**

````diff
@@ -692,2 +692,7 @@ ktrHSCheck
    AASHTO LRFD 10th Ed. 5.10.8.4.2a: lap splices in tension not used for bars larger than No. 11 ---------- */
+/* DSE (2026-12-24, engineer decision): the coating factor chosen against c_b. ACI 318-19 Table 25.4.2.5 and AASHTO 5.10.8.2.1b: 1.5 where the
+   cover is less than 3d_b or the clear spacing less than 6d_b, else 1.2. c_b is measured to the bar centre: the cover is at least
+   c_b - d_b/2 and the clear spacing at least 2c_b - d_b, so both limits are met when c_b >= 3.5d_b and one is not when c_b < 3.5d_b. */
+function coatCheck(inp,f){ const on=f.psiE>1&&f.psiE<1.5, lim=3.5*f.db, ok=!on||inp.cb>=lim-1e-9;
+  const i5=Object.assign({},inp,{epoxy:"1.5"}); return {on,lim,ok,ld15:on&&!ok?calcTension(i5,computeFactors(i5)).ld:null}; }
 function lapProhibited(inp,f){ return parseInt(inp.barSize)>=14; }
@@ -701,3 +706,5 @@ calcTensSplice
   const fNoExcess = computeFactors(inpNoExcess);
-  const ldBase = calcTension(inpNoExcess,fNoExcess).ld;
+  /* DSB (2026-12-24, engineer decision): ACI 318-19 25.5.2.1 takes l_d of 25.4.2.1(a), without the 12 in minimum of 25.4.2.1(b): Class A
+     the greater of 1.0 l_d and 12 in, Class B the greater of 1.3 l_d and 12 in (before: 1.3 x max(l_d, 12)). AASHTO 5.10.8.4.3a unchanged. */
+  const tNo = calcTension(inpNoExcess,fNoExcess), ldBase = f.AASHTO ? tNo.ld : tNo.ld_calc;
   const lst_calc = factor*ldBase;
@@ -840,7 +847,8 @@ buildInputPanel
     <div class="field rbAciOnly rbSelWide"><label>Location (&psi;<sub>o</sub>)</label>
-      <select id="hookLoc" title="1.0: anchored inside a column or wall core with side cover ≥2.5&quot;, or side cover ≥6d_b (ACI 318-19 Table 25.4.3.2). 1.25: other.">
-        <option value="1.0" selected>In core, side cover ≥2.5&quot; or ≥6db (1.0)</option>
-        <option value="1.25">Other, e.g. side cover &lt;2.5&quot; (1.25)</option>
+      <select id="hookLoc" title="1.0 (#11 and smaller): the hook ends inside a column core with side cover normal to the plane of the hook ≥2.5&quot;, or side cover ≥6d_b anywhere (ACI 318-19 Table 25.4.3.2; a wall core is not named). 1.25: other.">
+        <option value="1.0" selected>Column core, or side cover ≥6db (1.0)</option>
+        <option value="1.25">Other: wall, side cover &lt;6db (1.25)</option>
       </select></div>
-    <div class="chk"><input id="hookConfined" type="checkbox"><label for="hookConfined">Confining reinf. present &rarr; &psi;<sub>r</sub>=1.0 (else 1.6)</label></div>
+    <div class="chk"><input id="hookConfined" type="checkbox"><label for="hookConfined">Hook confined &rarr; &psi;<sub>r</sub>=1.0 (else 1.6)</label></div>
+    <div class="hint rbNL rbAciOnly"><div class="rbNLl">ACI: tick only for #11 and smaller bars where one of these is met (Table 25.4.3.2); the tool does not check it:</div><ul class="rbNLu"><li>ties or stirrups around the hook of total area A<sub>th</sub> &ge; 0.4A<sub>hs</sub> (A<sub>hs</sub> = area of the hooked bars developed there), placed as in 25.4.3.3, or</li><li>hooked bars at s &ge; 6d<sub>b</sub> on center.</li><li><b class="rbNLk">Location 1.0:</b> &ldquo;column core&rdquo; also needs side cover &ge; 2.5 in. normal to the plane of the hook.</li><li><b class="rbNLk">At a discontinuous end</b> with side cover and top or bottom cover both under 2.5 in., ties are required around the hook along l<sub>dh</sub>, perpendicular to it, at &le; 3d<sub>b</sub>, the first within 2d<sub>b</sub> of the outside of the bend (25.4.3.4); not checked.</li></ul></div>
     <div class="hint rbNL"><div class="rbNLl">AASHTO: ticked = hook ties per 5.10.8.2.4b (#11 and smaller) &rarr; k<sub>tr</sub> = 0 and l<sub>dh</sub> &times; 0.8.</div><ul class="rbNLu"><li><b class="rbNLk">Do not tick:</b> at a discontinuous end with side and top/bottom cover both under 2.5 in. (ties required there, no reduction).</li></ul></div>
@@ -1028,3 +1036,3 @@ validate
     if (f.sqrtFc_raw > 100) w.push(`√f'c capped: using 100 psi^0.5 instead of ${fmt(f.sqrtFc_raw,1)} (ACI 25.4.1.4).`);
-    if (f.psiTEcapped) w.push(`ψ_t·ψ_e = ${fmt(inp.topBar?1.3:1.0,1)}×${fmt(f.psiE,1)} exceeds the product limit of 1.7; capped (ACI 25.4.2.4).`);
+    if (f.psiTEcapped) w.push(`ψ_t·ψ_e = ${fmt(inp.topBar?1.3:1.0,1)}×${fmt(f.psiE,1)} exceeds the product limit of 1.7; capped (ACI Table 25.4.2.5, footnote).`);
     if (f.cbKtrCapped) w.push(`(c_b+K_tr)/d_b = ${fmt(f.cbKtr_raw,2)} exceeds 2.5; limited to 2.5 (ACI 25.4.2.4).`);
@@ -1045,2 +1053,4 @@ validate
   if (inp.cb <= 0) w.push("c_b (cover / half-spacing) should be greater than 0.");
+  { const q=coatCheck(inp,f);   /* DSE */
+    if(!q.ok) w.push(`${f.AASHTO?"AASHTO 5.10.8.2.1b":"ACI Table 25.4.2.5"}: the coating factor 1.2 is selected, but c_b = ${fmt(inp.cb,2)} in. is less than 3.5d_b = ${fmt(q.lim,2)} in., so the cover is below 3d_b or the clear spacing below 6d_b: the factor is 1.5, and l_d = ${fmt(q.ld15,1)} in. instead of ${fmt(calcTension(inp,f).ld,1)} in.`); }
   if (inp.cb > 4) w.push(`c_b = ${fmt(inp.cb,2)}" is unusually large; confirm cover/spacing input.`);
@@ -1137,2 +1147,7 @@ classABlock
    ===================================================================== */
+function coatBlock(inp,f){ const q=coatCheck(inp,f); if(!q.on) return "";   /* DSE */
+  return eqBlock("Coating factor 1.2: cover ≥ 3d_b and clear spacing ≥ 6d_b",f.AASHTO?"§5.10.8.2.1b":"Table 25.4.2.5",
+    "c_b \\ge 3.5\\,d_b",`${fmt(inp.cb,2)}\\text{ in}\\;${q.ok?"\\ge":"<"}\\;3.5\\times ${fmt(f.db,3)} = ${fmt(q.lim,2)}\\text{ in}`,
+    q.ok?"\\text{1.2 applies}":`\\text{1.5 applies: }l_d = ${fmt(q.ld15,2)}\\text{ in}`)
+    +note(`<p>c_b is measured to the bar centre, so cover = c_b − d_b/2 ≥ 3d_b and clear spacing = 2c_b − d_b ≥ 6d_b are both c_b ≥ 3.5d_b.${q.ok?"":" <b>Select 1.5: the lengths below use the 1.2 selected.</b>"}</p>`); }
 function tabTension(inp,f,forPrint){
@@ -1159,3 +1174,4 @@ tabTension
       <p><b>The 1.7 cap:</b> ψ_t and ψ_e both reduce bond in overlapping ways (a coated top bar). Testing showed multiplying them in full double-counts the penalty, so the code limits their product to 1.7.</p>`)
-    + eqBlock("Product limit on ψ_t·ψ_e","§25.4.2.4",
+    + coatBlock(inp,f)
+    + eqBlock("Product limit on ψ_t·ψ_e","Table 25.4.2.5, footnote",
         "\\psi_t \\cdot \\psi_e \\le 1.7",
@@ -1259,2 +1275,3 @@ tabTensionAASHTO
       <div class="vardef"><span class="s">λ_cf = ${fmt(f.lam_cf,1)}</span> — Coating: 1.5 for epoxy or zinc-and-epoxy dual-coated bars with tight cover/spacing, 1.2 otherwise, 1.0 uncoated or galvanized. The product λ_rl·λ_cf need not exceed 1.7.</div>`)
+    + coatBlock(inp,f)
     + eqBlock("Product limit λ_rl·λ_cf","§5.10.8.2.1b",
@@ -1298,4 +1315,4 @@ tabHook
       <div class="vardef"><span class="s">ψ_e = ${fmt(f.psiE_h,1)}</span> — Epoxy coating reduces the bond along the straight lead-in portion of the hook. 1.2 if coated, 1.0 if uncoated.</div>
-      <div class="vardef rbNL"><div class="rbNLl"><span class="s">ψ_r = ${fmt(f.psiR,1)}</span> — Confining reinforcement.</div><ul class="rbNLu"><li><b class="rbNLk">Why:</b> ties or stirrups wrapped around the hook resist the outward bursting force where the bend bears on the concrete.</li><li><b class="rbNLk">Values:</b> if that confinement is present per code, ψ_r = 1.0; without it, the length must grow by 60% (ψ_r = 1.6).</li><li><b class="rbNLk">Effect:</b> this is often the single biggest driver of hook length.</li></ul></div>
-      <div class="vardef rbNL"><div class="rbNLl"><span class="s">ψ_o = ${fmt(f.psiO,2)}</span> — Location (Table 25.4.3.2, #11 and smaller).</div><ul class="rbNLu"><li><b class="rbNLk">1.0</b> where the hook terminates inside a column or structural-wall core with side cover normal to the plane of the hook ≥ 2.5 in., or where that side cover is ≥ 6d_b.</li><li><b class="rbNLk">All other cases</b> (e.g. a hook near a free edge with side cover &lt; 2.5 in.) have less concrete to bear against and use 1.25.</li></ul></div>
+      <div class="vardef rbNL"><div class="rbNLl"><span class="s">ψ_r = ${fmt(f.psiR,1)}</span> — Confining reinforcement.</div><ul class="rbNLu"><li><b class="rbNLk">Why:</b> ties or stirrups wrapped around the hook resist the outward bursting force where the bend bears on the concrete.</li><li><b class="rbNLk">1.0</b> (#11 and smaller) where the ties or stirrups confining the hooks have A_th ≥ 0.4A_hs (placed as in §25.4.3.3), or where the hooked bars are at s ≥ 6d_b on center (Table 25.4.3.2). The tool takes the box as ticked and does not check either.</li><li><b class="rbNLk">1.6</b> in all other cases.</li><li><b class="rbNLk">Effect:</b> this is often the single biggest driver of hook length.</li></ul></div>
+      <div class="vardef rbNL"><div class="rbNLl"><span class="s">ψ_o = ${fmt(f.psiO,2)}</span> — Location (Table 25.4.3.2, #11 and smaller).</div><ul class="rbNLu"><li><b class="rbNLk">1.0</b> where the hook terminates inside a column core with side cover normal to the plane of the hook ≥ 2.5 in., or, in any member, where that side cover is ≥ 6d_b.</li><li><b class="rbNLk">All other cases</b> (e.g. a hook in a wall, or near a free edge, with side cover &lt; 6d_b) have less concrete to bear against and use 1.25.</li></ul></div>
       <div class="vardef rbNL"><div class="rbNLl"><span class="s">ψ_c = ${fmt(f.psiC_h,3)}</span> — Concrete strength (new in ACI 318-19).</div><ul class="rbNLu"><li><b class="rbNLk">Why:</b> stronger concrete bears harder against the hook, allowing a shorter length.</li><li><b class="rbNLk">Values:</b> below 6,000 psi it gives a credit &lt; 1.0; it caps at 1.0.</li></ul></div>
@@ -1317,3 +1334,4 @@ tabHook
         `\\max(${fmt(h.ldh_calc,2)},\\ ${fmt(h.min1,2)},\\ 6)`,
-        `\\boxed{l_{dh} = ${fmt(h.ldh,2)}\\ \\text{in}}`));
+        `\\boxed{l_{dh} = ${fmt(h.ldh,2)}\\ \\text{in}}`)
+    + note(`<p><b>Discontinuous ends (§25.4.3.4, not checked by the tool):</b> where the side cover and the top or bottom cover to the hook are both under 2.5 in., the hook must be enclosed along l_dh by ties or stirrups perpendicular to it at ≤ 3d_b = ${fmt(3*f.db,2)} in., the first one around the bent part within 2d_b = ${fmt(2*f.db,2)} in. of the outside of the bend. This is not needed at a slab end confined by the slab on both sides (R25.4.3.4).</p>`));   /* DSH */
 }
@@ -1523,3 +1541,3 @@ tabTSplice
   + subsec("1. Base Development Length",ref, varTable([
-      ["l_d","Tension development length (splice base, without excess-reinf reduction)",fmt(s.ldBase,2),"in"],
+      ["l_d",f.AASHTO?"Tension development length (splice base, without excess-reinf reduction)":"Tension development length of §25.4.2.1(a) (splice base: without the 12 in minimum and the excess-reinf reduction)",fmt(s.ldBase,2),"in"],
       ["\\text{class}","Splice class",s.cls,"—"],
@@ -1534,4 +1552,4 @@ tabTSplice
     + eqBlock("Lap splice length",ref,
-        "l_{st} = \\text{factor}\\times l_d \\ge 12\\ \\text{in}",
-        `${fmt(s.factor,1)}\\times ${fmt(s.ldBase,2)}`,
+        "l_{st} = \\max(\\text{factor}\\times l_d,\\ 12\\ \\text{in})",
+        `\\max(${fmt(s.factor,1)}\\times ${fmt(s.ldBase,2)},\\ 12)`,
         `\\boxed{l_{st} = ${fmt(s.lst,2)}\\ \\text{in}}`));
@@ -1549,3 +1567,3 @@ tabCSplice
       ? `<div class="warnbox" style="border-left-color:var(--fail);background:var(--failbg)"><b style="color:var(--fail)">Lap splice of #${inp.barSize} to #${inp.barSize} NOT permitted (AASHTO 5.10.8.4.5a).</b> In compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap of #${inp.barSize} bars is not permitted. Use a mechanical connection or welded splice. The length below is shown for reference only.</div>`
-      : `<div class="warnbox" style="border-left-color:var(--fail);background:var(--failbg)"><b style="color:var(--fail)">Lap splice of #${inp.barSize} to #${inp.barSize} NOT permitted (ACI 25.5.1.1).</b> In compression, #14/#18 bars may be lap spliced only to #11 and smaller bars (25.5.5.3), with l_sc per 25.5.5.2 (larger of l_dc of the larger bar and l_sc of the smaller bar). The length below is shown for reference only.</div>`):"")
+      : `<div class="warnbox" style="border-left-color:var(--fail);background:var(--failbg)"><b style="color:var(--fail)">Lap splice of #${inp.barSize} to #${inp.barSize} NOT permitted (ACI 25.5.1.1).</b> In compression, #14/#18 bars may be lap spliced only to #11 and smaller bars (25.5.5.3), with l_sc per 25.5.5.4 (larger of l_dc of the larger bar and l_sc of the smaller bar). The length below is shown for reference only.</div>`):"")
   + `<div class="narr">Compression lap splice length is a direct function of f_y and d_b. For f'c below 3,000 psi the
@@ -1622,18 +1640,30 @@ tabCSpliceAASHTO
    ===================================================================== */
+/* DSR (2026-12-24, engineer decision): the bar schedule, one place for the tab and the Report. The coating factor and the splice class are
+   those of each size, not of the selected bar: with 1.2 selected, a size with c_b < 3.5d_b takes 1.5 (coatCheck; mark 1) and the selected
+   size keeps the 1.2 of its tabs (mark 2: see its REVIEW line); Class A, shown for the A_s of the selected bar, is taken for that bar only,
+   the other sizes take Class B. c_b, A_tr, s, n and the excess ratio are those entered. */
+function schedRows(inp){
+  return BAR_ORDER.map(b=>{
+    const cur=b===inp.barSize, bi=Object.assign({},inp,{barSize:b}, cur?{}:{tensClass:"B"}), q=coatCheck(bi,computeFactors(bi)), up=!cur&&!q.ok;
+    if(up) bi.epoxy="1.5";
+    const bf=computeFactors(bi), t=calcTension(bi,bf), ts=calcTensSplice(bi,bf,t);
+    return {b,cur,ld:t.ld,ldh:calcHook(bi,bf).ldh,ldc:calcComp(bi,bf).ldc,lst:ts.lst,cls:ts.cls,lsc:calcCompSplice(bi,bf).lsc,np:lapProhibited(bi,bf),mk:up?1:(q.ok?0:2)}; });
+}
+function schedNotes(inp,f){ const R=schedRows(inp), A=f.AASHTO, rf=A?"AASHTO 5.10.8.2.1b":"ACI Table 25.4.2.5", n=[];
+  if(R.some(r=>r.mk===1)) n.push(["¹ Coating factor 1.5:","1.2 is selected, but for these sizes c_b = "+fmt(inp.cb,2)+" in. is less than 3.5d_b ("+rf+")."]);
+  if(R.some(r=>r.mk===2)) n.push(["² Selected bar:","computed with the 1.2 selected, but c_b is less than 3.5d_b, so 1.5 applies: see the Coating factor check."]);
+  if(inp.tensClass==="A") n.push(["Splice class:","Class A is for the selected bar only (its A_s,prov ≥ 2A_s,req and at most 50% spliced); the other sizes take Class B."]);
+  n.push(["Same for every size:","c_b, A_tr, s and n are those entered. c_b is measured to the bar centre: with the same clear cover it is larger for a larger bar and smaller for a smaller one; check the cover for the size used."]);
+  return n; }
 function tabBatch(inp,f){
   const codeName = f.AASHTO?"AASHTO LRFD §5.10.8":"ACI 318-19 §25.4";
-  const rows = BAR_ORDER.map(b=>{
-    const bi = Object.assign({},inp,{barSize:b});
-    const bf = computeFactors(bi);
-    const t=calcTension(bi,bf), h=calcHook(bi,bf), c=calcComp(bi,bf),
-          ts=calcTensSplice(bi,bf,t), cs=calcCompSplice(bi,bf);
-    const cur = b===inp.barSize;
-    return `<tr style="${cur?'background:#EEF4FB;font-weight:bold;':''}">
-      <td class="sym">#${b}</td><td class="num">${fmt(BAR[b].d,3)}</td>
-      <td class="num">${fmt(t.ld,1)}</td><td class="num">${fmt(h.ldh,1)}</td>
-      <td class="num">${fmt(c.ldc,1)}</td><td class="num">${lapProhibited(bi,bf)?"N/P*":fmt(ts.lst,1)}</td>
-      <td class="num">${lapProhibited(bi,bf)?"N/P*":fmt(cs.lsc,1)}</td></tr>`;
+  const clsA=inp.tensClass==="A", rows = schedRows(inp).map(r=>{ const mk=["","¹","²"][r.mk];   /* DSR */
+    return `<tr style="${r.cur?'background:#EEF4FB;font-weight:bold;':''}">
+      <td class="sym">#${r.b}</td><td class="num">${fmt(BAR[r.b].d,3)}</td>
+      <td class="num">${fmt(r.ld,1)}${mk}</td><td class="num">${fmt(r.ldh,1)}</td>
+      <td class="num">${fmt(r.ldc,1)}</td><td class="num">${r.np?"N/P*":fmt(r.lst,1)+mk+(clsA?" ("+r.cls+")":"")}</td>
+      <td class="num">${r.np?"N/P*":fmt(r.lsc,1)}</td></tr>`;
   }).join("");
   return hero("Bar Development Schedule",codeName+" — all bar sizes",`#${inp.barSize}`,"current selection")
-  + `<div class="narr rbNL"><div class="rbNLl">Every length below is computed with your current f'<sub>c</sub> = ${fmt(inp.fc,0)} psi, f<sub>y</sub> = ${fmt(inp.fy,0)} psi, and the modification factors set in the input panel — recomputed for each bar size.</div><ul class="rbNLu"><li><b class="rbNLk">Highlighted:</b> the row matching your selected bar.</li><li><b class="rbNLk">Values:</b> inches, rounded to 0.1 in.</li><li><b class="rbNLk">Use:</b> as a quick-reference schedule; the individual tabs show the full derivation.</li></ul></div>`
+  + `<div class="narr rbNL"><div class="rbNLl">Every length below is computed with your current f'<sub>c</sub> = ${fmt(inp.fc,0)} psi, f<sub>y</sub> = ${fmt(inp.fy,0)} psi, and the modification factors set in the input panel — recomputed for each bar size (notes under the table).</div><ul class="rbNLu"><li><b class="rbNLk">Highlighted:</b> the row matching your selected bar.</li><li><b class="rbNLk">Values:</b> inches, rounded to 0.1 in.</li><li><b class="rbNLk">Use:</b> as a quick-reference schedule; the individual tabs show the full derivation.</li></ul></div>`
   + subsec("Development &amp; Splice Lengths — All Bar Sizes",codeName,
@@ -1643,3 +1673,3 @@ tabBatch
           <th>Tension l_d</th><th>Hook l_dh</th><th>Comp. l_dc</th>
-          <th>Tens. splice (${inp.tensClass})</th><th>Comp. splice</th>
+          <th>Tens. splice${clsA?" (class)":" (B)"}</th><th>Comp. splice</th>
         </tr></thead>
@@ -1647,3 +1677,3 @@ tabBatch
       </table>
-      <div class="hint rbNL" style="margin-top:8px"><div class="rbNLl">All lengths in inches.</div><ul class="rbNLu"><li><b class="rbNLk">Tension splice:</b> uses Class ${inp.tensClass}.</li><li><b class="rbNLk">Excess reinforcement:</b> ${inp.useExcess?`reduction (×${fmt(f.excess,3)}) applied to development lengths but not splices${f.AASHTO?"":" or hooks (ACI 25.4.10.2(d))"}, per code.`:"no excess-reinforcement reduction applied."}</li><li><b class="rbNLk">*N/P:</b> ${f.AASHTO?"in tension, lap splices are not used for bars larger than No. 11 (AASHTO 5.10.8.4.2a); in compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap is not permitted (AASHTO 5.10.8.4.5a).":"lap splice not permitted for #14/#18 bars (ACI 25.5.1.1); in compression they may be lapped only to #11 and smaller bars (25.5.5.3)."}</li>${f.AASHTO?`<li><b class="rbNLk">Hook #14/#18:</b> l_dh of Eq. 5.10.8.2.4a-1 doubled (AASHTO C5.10.8.2.4, after ACI 318-19; 5.10.8.2.4 covers #11 and smaller).</li>`:""}</ul></div>`)
+      <div class="hint rbNL" style="margin-top:8px"><div class="rbNLl">All lengths in inches.</div><ul class="rbNLu">${schedNotes(inp,f).map(x=>`<li><b class="rbNLk">${x[0]}</b> ${x[1]}</li>`).join("")}<li><b class="rbNLk">Excess reinforcement:</b> ${inp.useExcess?`reduction (×${fmt(f.excess,3)}) applied to development lengths but not splices${f.AASHTO?"":" or hooks (ACI 25.4.10.2(d))"}, per code.`:"no excess-reinforcement reduction applied."}</li><li><b class="rbNLk">*N/P:</b> ${f.AASHTO?"in tension, lap splices are not used for bars larger than No. 11 (AASHTO 5.10.8.4.2a); in compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap is not permitted (AASHTO 5.10.8.4.5a).":"lap splice not permitted for #14/#18 bars (ACI 25.5.1.1); in compression they may be lapped only to #11 and smaller bars (25.5.5.3)."}</li>${f.AASHTO?`<li><b class="rbNLk">Hook #14/#18:</b> l_dh of Eq. 5.10.8.2.4a-1 doubled (AASHTO C5.10.8.2.4, after ACI 318-19; 5.10.8.2.4 covers #11 and smaller).</li>`:""}</ul></div>`)
   + rebarWorkedIn(rebarLenCards(),"","Selected bar (#"+inp.barSize+") worked in: ")
@@ -1724,2 +1754,3 @@ buildDashboard
   }
+  { const q=coatCheck(inp,f); if(q.on) checks.push({lbl:"Coating factor 1.2: c_b ≥ 3.5d_b", ok:q.ok, val:q.ok?fmt(inp.cb,2)+" / "+fmt(q.lim,2)+" in":"verify"}); }   /* DSE */
   if(lapProhibited(inp,f)){
@@ -1808,3 +1839,4 @@ rbrDashMeta
     ['λ_rl·λ_cf',{card:'tLd',ref:'AASHTO 5.10.8.2.1b'}],
-    ['ψ_t·ψ_e',{card:'tLd',ref:'ACI 318-19 25.4.2.4'}],
+    ['ψ_t·ψ_e',{card:'tLd',ref:'ACI 318-19 Table 25.4.2.5, footnote'}],
+    ['Coating factor 1.2',{card:'tLd',ref:A?'AASHTO 5.10.8.2.1b':'ACI 318-19 Table 25.4.2.5',cond:'c_b < 3.5d_b: use 1.5'}],   /* DSE */
     ['Class A splice eligible',{card:'tsClassA',ref:A?'AASHTO 5.10.8.4.3a':'ACI 318-19 25.5.2.1',cond:val==='unknown'?'A_s,req not entered':'not eligible'}],
@@ -2198,3 +2230,3 @@ rebarRefs
   return [
-    ["ACI 318-19","Building Code Requirements for Structural Concrete (ACI 318-19): "+(inp.lightweight?"Tables 25.4.2.5, 25.4.3.2 and 25.4.9.3 (λ for development); ":"")+"25.3.1 (hook geometry); 25.4.1.4 (√f′<sub>c</sub> ≤ 100 psi); 25.4.2.1 (12 in. minimum); "+(inp.fy>=80000?"25.4.2.2 (K<sub>tr</sub> ≥ 0.5d<sub>b</sub>, f<sub>y</sub> ≥ 80,000 psi); ":"")+"25.4.2.4, Eqs. 25.4.2.4a and 25.4.2.4b, Table 25.4.2.5 (tension); 25.4.3.1 and Table 25.4.3.2 (standard hooks); 25.4.9.1, 25.4.9.2, Table 25.4.9.3 (compression); "+(inp.useExcess?"25.4.10.1, 25.4.10.2(d) (excess reinforcement; not for hooks); ":"")+"25.5.1.1 (no lap splices of No. 14 and No. 18 bars); 25.5.2, 25.5.2.1 (tension lap splices, Class A / B); 25.5.5.1, 25.5.5.3 (compression lap splices)."],
+    ["ACI 318-19","Building Code Requirements for Structural Concrete (ACI 318-19): "+(inp.lightweight?"Tables 25.4.2.5, 25.4.3.2 and 25.4.9.3 (λ for development); ":"")+"25.3.1 (hook geometry); 25.4.1.4 (√f′<sub>c</sub> ≤ 100 psi); 25.4.2.1 (12 in. minimum); "+(inp.fy>=80000?"25.4.2.2 (K<sub>tr</sub> ≥ 0.5d<sub>b</sub>, f<sub>y</sub> ≥ 80,000 psi); ":"")+"25.4.2.4, Eqs. 25.4.2.4a and 25.4.2.4b, Table 25.4.2.5 (tension); 25.4.3.1 and Table 25.4.3.2 (standard hooks); 25.4.9.1, 25.4.9.2, Table 25.4.9.3 (compression); "+(inp.useExcess?"25.4.10.1, 25.4.10.2(d) (excess reinforcement; not for hooks); ":"")+"25.5.1.1 (no lap splices of No. 14 and No. 18 bars); 25.5.2, 25.5.2.1 (tension lap splices, Class A / B); 25.5.5.1 to 25.5.5.4 (compression lap splices)."],
     ["AASHTO LRFD","5.10.2.1 (hook geometry; cited with ACI 25.3.1 on the hook schematic)."]];
@@ -2300,3 +2332,3 @@ rbrTension
   if(!f.AASHTO){
-    T.push({title:'Modification factors',ref:'ACI 318-19 Table 25.4.2.5, 25.4.2.4',steps:[
+    T.push({title:'Modification factors',ref:'ACI 318-19 Table 25.4.2.5',steps:[
       rbS({id:'psiT',label:'Casting position factor ('+(inp.topBar?'top bar: more than 12 in. of fresh concrete below':'not a top bar')+')',sym:'\\psi_{t}',value:f.psiT,unit:'',d:1}),
@@ -2306,3 +2338,3 @@ rbrTension
       rbS({id:'lam',label:inp.lightweight?'Lightweight concrete factor (0.75 for lightweight concrete in every ACI development length, whatever λ is entered)':'Lightweight concrete factor (normalweight)',sym:'\\lambda',value:f.lambda,unit:'',d:2,ref:'ACI 318-19 Tables 25.4.2.5, 25.4.3.2, 25.4.9.3'}),
-      rbS({id:'psiTE',label:'Product limit on ψ_t·ψ_e',sym:'\\psi_{t}\\psi_{e}',eq:'\\min(\\psi_{t}\\psi_{e},\\, 1.7)',sub:'\\min('+rbN(f.psiT,1)+'\\times '+rbN(f.psiE,1)+',\\, 1.7) = \\min('+rbN(f.psiT*f.psiE)+',\\, 1.7)',value:f.psiTEcap,unit:'',d:2,ref:'ACI 318-19 25.4.2.4'})]});
+      rbS({id:'psiTE',label:'Product limit on ψ_t·ψ_e',sym:'\\psi_{t}\\psi_{e}',eq:'\\min(\\psi_{t}\\psi_{e},\\, 1.7)',sub:'\\min('+rbN(f.psiT,1)+'\\times '+rbN(f.psiE,1)+',\\, 1.7) = \\min('+rbN(f.psiT*f.psiE)+',\\, 1.7)',value:f.psiTEcap,unit:'',d:2,ref:'ACI 318-19 Table 25.4.2.5, footnote'})].concat(rbCoat(inp,f))});
     const kH=ktrHSCheck(inp,f), cs=[
@@ -2343,3 +2375,3 @@ rbrTension
       rbS({id:'lcf',label:'Coating factor (as selected)',sym:'\\lambda_{cf}',value:f.lam_cf,unit:'',d:1}),
-      rbS({id:'rlcf',label:'Product limit on λ_rl·λ_cf',sym:'\\lambda_{rl}\\lambda_{cf}',eq:'\\min(\\lambda_{rl}\\lambda_{cf},\\, 1.7)',sub:'\\min('+rbN(f.lam_rl,1)+'\\times '+rbN(f.lam_cf,1)+',\\, 1.7) = \\min('+rbN(f.lam_rl*f.lam_cf)+',\\, 1.7)',value:f.lam_rlcf_cap,unit:'',d:2})]});
+      rbS({id:'rlcf',label:'Product limit on λ_rl·λ_cf',sym:'\\lambda_{rl}\\lambda_{cf}',eq:'\\min(\\lambda_{rl}\\lambda_{cf},\\, 1.7)',sub:'\\min('+rbN(f.lam_rl,1)+'\\times '+rbN(f.lam_cf,1)+',\\, 1.7) = \\min('+rbN(f.lam_rl*f.lam_cf)+',\\, 1.7)',value:f.lam_rlcf_cap,unit:'',d:2})].concat(rbCoat(inp,f))});
     T.push({title:'Confinement factor',ref:'AASHTO LRFD 10th Ed. 5.10.8.2.1c',steps:rbAashtoRc(inp,f,f.ktr_a,f.lam_rc_raw,f.lam_rc,false)});
@@ -2351,2 +2383,5 @@ rbrTension
 }
+/* DSE: the coating factor chosen against c_b (coatCheck) */
+function rbCoat(inp,f){ const q=coatCheck(inp,f); return q.on?[rbS({id:'coat',label:'Coating factor 1.2 needs cover ≥ 3 d_b and clear spacing ≥ 6 d_b; with c_b measured to the bar centre both are c_b ≥ 3.5 d_b',sym:'c_{b}',eq:'\\ge 3.5 d_{b}',
+  sub:rbN(inp.cb)+(q.ok?' \\ge ':' \\lt ')+'3.5\\times '+rbN(f.db,3)+' = '+rbN(q.lim),value:inp.cb,unit:'in',ok:q.ok,ref:f.AASHTO?'AASHTO LRFD 10th Ed. 5.10.8.2.1b':'ACI 318-19 Table 25.4.2.5',note:q.ok?'':'the factor is 1.5: l_d = '+rbN(q.ld15)+' in.; the lengths of this report use the 1.2 selected'})]:[]; }
 /* λrc of AASHTO 5.10.8.2.1c (aashtoRcBlock): E_c, n_s, k_tr, λ_rc; tie=true: the hook's k_tr = 0 (5.10.8.2.4b), E_c and n_s from §2 */
@@ -2364,4 +2399,4 @@ rbAashtoRc
    rbS({id:'rcraw',label:'Confinement factor before its limits',sym:'\\lambda_{rc,raw}',eq:'\\frac{d_{b} c_{b}}{(c_{b}(1 \\minus \\beta_{t}) + 1.67\\, n_{s} k_{tr})^{2}}',
-    sub:inp.cb>0?'\\frac{'+rbN(f.db,3)+'\\times '+rbN(inp.cb,3)+'}{('+rbN(inp.cb,3)+'\\times (1 \\minus '+rbP(f.betaT,2)+') + 1.67\\times '+rbN(f.nsA,3)+'\\times '+rbN(k,4)+')^{2}}':'',value:raw,unit:'',d:4,ref:'AASHTO LRFD 10th Ed. Eq. 5.10.8.2.1c-1',note:(inp.cb>0?'':'c_b ≤ 0: no confinement credit (1.0). ')+(tie?'c_b: see §cb; β_t: see §bt; n_s: see §ns':'')}),
-   rbS({id:'rc',label:'Confinement factor (0.3 ≤ λ_rc ≤ 1.0)',sym:'\\lambda_{rc}',eq:'\\min(\\max(\\lambda_{rc,raw},\\, 0.3),\\, 1.0)',sub:'\\min(\\max('+rbN(raw,4)+',\\, 0.3),\\, 1.0)',value:val,unit:'',d:4,ref:'AASHTO LRFD 10th Ed. Eq. 5.10.8.2.1c-2'}));
+    sub:inp.cb>0?'\\frac{'+rbN(f.db,3)+'\\times '+rbN(inp.cb,3)+'}{('+rbN(inp.cb,3)+'\\times (1 \\minus '+rbP(f.betaT,2)+') + 1.67\\times '+rbN(f.nsA,3)+'\\times '+rbN(k,4)+')^{2}}':'',value:raw,unit:'',d:4,ref:'AASHTO LRFD 10th Ed. Eq. 5.10.8.2.1c-2',note:(inp.cb>0?'':'c_b ≤ 0: no confinement credit (1.0). ')+(tie?'c_b: see §cb; β_t: see §bt; n_s: see §ns':'')}),
+   rbS({id:'rc',label:'Confinement factor (0.3 ≤ λ_rc ≤ 1.0)',sym:'\\lambda_{rc}',eq:'\\min(\\max(\\lambda_{rc,raw},\\, 0.3),\\, 1.0)',sub:'\\min(\\max('+rbN(raw,4)+',\\, 0.3),\\, 1.0)',value:val,unit:'',d:4,ref:'AASHTO LRFD 10th Ed. Eq. 5.10.8.2.1c-1'}));
   return L;
@@ -2377,4 +2412,4 @@ rbrHook
       rbS({id:'psiE',label:'Epoxy coating factor (as selected)',sym:'\\psi_{e}',value:f.psiE_h,unit:'',d:1}),
-      rbS({id:'psiR',label:'Confining reinforcement factor ('+(inp.hookConfined?'confined':'not confined')+(f.psiRForced?'; #14/#18 take 1.6':'')+')',sym:'\\psi_{r}',value:f.psiR,unit:'',d:1}),
-      rbS({id:'psiO',label:'Location factor (as selected'+(f.psiOForced?'; #14/#18 take 1.25':'')+')',sym:'\\psi_{o}',value:f.psiO,unit:'',d:2}),
+      rbS({id:'psiR',label:'Confining reinforcement factor ('+(inp.hookConfined?'entered as confined: A_th ≥ 0.4 A_hs or s ≥ 6 d_b, not checked':'not confined')+(f.psiRForced?'; #14/#18 take 1.6':'')+')',sym:'\\psi_{r}',value:f.psiR,unit:'',d:1}),
+      rbS({id:'psiO',label:'Location factor (as selected; 1.0: column core with side cover ≥ 2.5 in., or side cover ≥ 6 d_b'+(f.psiOForced?'; #14/#18 take 1.25':'')+')',sym:'\\psi_{o}',value:f.psiO,unit:'',d:2}),
       rbS({id:'psiC',label:'Concrete strength factor',sym:'\\psi_{c}',eq:'\\min(\\frac{'+RB_FC+'}{15{,}000} + 0.6,\\, 1.0)',sub:'\\min(\\frac{'+rbG(inp.fc,0)+'}{15{,}000} + 0.6,\\, 1.0)',value:f.psiC_h,unit:'',d:3}),
@@ -2386,3 +2421,4 @@ rbrHook
       rbS({id:'min1',label:'Minimum 8 d_b',sym:'8 d_{b}',eq:'',sub:'8\\times '+rbN(f.db,3),value:h.min1,unit:'in'}),
-      rbS({id:'ldh',label:'Standard hook development length (minimum 8 d_b and 6 in.)',sym:'l_{dh}',eq:'\\max(l_{dh,calc},\\, 8 d_{b},\\, 6\\, \\text{in.})',sub:'\\max('+rbN(h.ldh_calc)+',\\, '+rbN(h.min1)+',\\, 6)',value:h.ldh,unit:'in',ref:'ACI 318-19 25.4.3.1',note:gov})]});
+      rbS({id:'ldh',label:'Standard hook development length (minimum 8 d_b and 6 in.)',sym:'l_{dh}',eq:'\\max(l_{dh,calc},\\, 8 d_{b},\\, 6\\, \\text{in.})',sub:'\\max('+rbN(h.ldh_calc)+',\\, '+rbN(h.min1)+',\\, 6)',value:h.ldh,unit:'in',ref:'ACI 318-19 25.4.3.1',note:gov}),
+      {type:'note',text:'Discontinuous end with side cover and top or bottom cover both under 2.5 in.: ties or stirrups perpendicular to l_dh at not more than 3 d_b = '+rbN(3*f.db)+' in. along l_dh, the first within 2 d_b of the outside of the bend, are required (ACI 318-19 25.4.3.4); not checked by the tool.'}]});   /* DSH */
   } else {
@@ -2472,4 +2508,6 @@ rbrTSplice
       rbS({id:'ldcalc0',label:'l_d without the excess reinforcement factor',sym:'l_{d,calc}',eq:'l_{db}\\, \\lambda_{rl}\\lambda_{cf}\\, \\lambda_{rc}',sub:rbN(t0.ldb)+'\\times '+rbN(f0.lam_rlcf_cap)+'\\times '+rbN(f0.lam_rc,4),value:t0.ld_calc,unit:'in',ref:'AASHTO LRFD 10th Ed. Eq. 5.10.8.2.1a-1'}));
-    L.push(rbS({id:'ldBase',label:'Splice base development length (12 in. minimum; no excess reinforcement reduction for splices)',sym:'l_{d}',eq:'\\max(l_{d,calc},\\, 12\\, \\text{in.})',sub:'\\max('+rbN(t0.ld_calc)+',\\, 12)',value:s.ldBase,unit:'in'}));
-  } else L.push(rbS({id:'ldBase',label:'Tension development length (splice base, without excess reinforcement reduction)',sym:'l_{d}',value:s.ldBase,unit:'in',note:'see §ld'}));
+    if(!A) L.push(rbS({id:'ldBase',label:'Splice base development length of 25.4.2.1(a) (no 12 in. minimum, no excess reinforcement reduction)',sym:'l_{d}',value:s.ldBase,unit:'in',ref:'ACI 318-19 25.5.2.1',note:'see §ldcalc0'}));   /* DSB */
+    else L.push(rbS({id:'ldBase',label:'Splice base development length (12 in. minimum; no excess reinforcement reduction for splices)',sym:'l_{d}',eq:'\\max(l_{d,calc},\\, 12\\, \\text{in.})',sub:'\\max('+rbN(t0.ld_calc)+',\\, 12)',value:s.ldBase,unit:'in'}));
+  } else if(!A) L.push(rbS({id:'ldBase',label:'Splice base: tension development length of 25.4.2.1(a), without its 12 in. minimum',sym:'l_{d}',value:s.ldBase,unit:'in',ref:'ACI 318-19 25.5.2.1',note:'see §ldcalc'}));   /* DSB */
+  else L.push(rbS({id:'ldBase',label:'Tension development length (splice base, without excess reinforcement reduction)',sym:'l_{d}',value:s.ldBase,unit:'in',note:'see §ld'}));
   L.push(rbS({id:'factor',label:'Splice class factor (Class '+s.cls+': A 1.0, B 1.3)',sym:'\\text{factor}',value:s.factor,unit:'',d:1}),
@@ -2503,3 +2541,3 @@ rbrCSplice
   else L.push(rbS({id:'lsc',label:'Compression lap splice length (12 in. minimum)',sym:'l_{sc}',eq:'\\max(l_{sc,calc},\\, 12\\, \\text{in.})',sub:'\\max('+rbN(s.lsc_calc)+',\\, 12)',value:s.lsc,unit:'in',ref:A?'AASHTO LRFD 10th Ed. 5.10.8.4.5a':'ACI 318-19 25.5.5.1'}));
-  if(lapProhibited(inp,f)) L.push(rbS({id:'lapOK',label:'Lap splice of #'+inp.barSize+' to #'+inp.barSize+' permitted',sym:'',value:'no: use a mechanical or welded splice (the length above is for reference only)',unit:'',ok:false,ref:A?'AASHTO LRFD 10th Ed. 5.10.8.4.5a (#14 and #18 lap spliced in compression only to #11 and smaller)':'ACI 318-19 25.5.1.1, 25.5.5.3'}));
+  if(lapProhibited(inp,f)) L.push(rbS({id:'lapOK',label:'Lap splice of #'+inp.barSize+' to #'+inp.barSize+' permitted',sym:'',value:'no: use a mechanical or welded splice (the length above is for reference only)',unit:'',ok:false,ref:A?'AASHTO LRFD 10th Ed. 5.10.8.4.5a (#14 and #18 lap spliced in compression only to #11 and smaller)':'ACI 318-19 25.5.1.1, 25.5.5.2, 25.5.5.3'}));
   return [{title:'Splice length',ref:A?'AASHTO LRFD 10th Ed. 5.10.8.4.5a':'ACI 318-19 25.5.5.1',steps:L}];
@@ -2581,13 +2619,11 @@ rbrModel
   {
-    const rows=BAR_ORDER.map(b=>{
-      const bi=Object.assign({},inp,{barSize:b}), bf=computeFactors(bi);
-      const t=calcTension(bi,bf), h=calcHook(bi,bf), c=calcComp(bi,bf), ts=calcTensSplice(bi,bf,t), cs=calcCompSplice(bi,bf), np=lapProhibited(bi,bf);
-      const n1=v=>({t:rbN(v,1),n:true});
-      return {cells:['#'+b,{t:rbN(BAR[b].d,3),n:true},n1(t.ld),n1(h.ldh),n1(c.ldc),np?{t:'N/P*',n:true}:n1(ts.lst),np?{t:'N/P*',n:true}:n1(cs.lsc)],cls:b===inp.barSize?'gov':''};
+    const clsA=inp.tensClass==='A', rows=schedRows(inp).map(r=>{   /* DSR */
+      const n1=(v,s)=>({t:rbN(v,1)+(s||''),n:true}), mk=['','¹','²'][r.mk], NP={t:'N/P*',n:true};
+      return {cells:['#'+r.b,{t:rbN(BAR[r.b].d,3),n:true},n1(r.ld,mk),n1(r.ldh),n1(r.ldc),r.np?NP:n1(r.lst,mk+(clsA?' ('+r.cls+')':'')),r.np?NP:n1(r.lsc)],cls:r.cur?'gov':''};
     });
     secs.push({title:'Bar development schedule',subs:[{title:'Development and splice lengths, all bar sizes',items:[
-      {type:'table',head:['Bar','$d_{b}$ (in.)','Tension $l_{d}$','Hook $l_{dh}$','Comp. $l_{dc}$','Tens. splice ('+inp.tensClass+')','Comp. splice'],rows,wide:true},
+      {type:'table',head:['Bar','$d_{b}$ (in.)','Tension $l_{d}$','Hook $l_{dh}$','Comp. $l_{dc}$',clsA?'Tens. splice (class)':'Tens. splice (B)','Comp. splice'],rows,wide:true},
       ...rbrNL('All lengths in inches, rounded to 0.1 in., computed with the inputs above for each bar size (bold: the selected #'+inp.barSize+'; its lengths are worked in [[td/ld]], [[hk/ldh]], [[cd/ldc]], [[ts/lst]], [[cs/lsc]]).',   /* RBNL */
-        [['Excess reinforcement:',inp.useExcess?'reduction (×'+rbN(f.excess,3)+') applied to development lengths, not to splices'+(A?'':' or hooks (ACI 318-19 25.4.10.2(d))')+'.':'no excess reinforcement reduction applied.'],
-         ['*N/P:',A?'in tension, lap splices are not used for bars larger than No. 11 (AASHTO 5.10.8.4.2a); in compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap is not permitted (AASHTO 5.10.8.4.5a).':'lap splice not permitted for #14/#18 bars (ACI 318-19 25.5.1.1); in compression they may be lapped only to #11 and smaller bars (25.5.5.3).']].concat(A?[['Hook #14/#18:','l_dh of Eq. 5.10.8.2.4a-1 doubled (AASHTO LRFD 10th Ed. C5.10.8.2.4, after ACI 318-19; 5.10.8.2.4 covers #11 and smaller).']]:[])),
+        schedNotes(inp,f).concat([['Excess reinforcement:',inp.useExcess?'reduction (×'+rbN(f.excess,3)+') applied to development lengths, not to splices'+(A?'':' or hooks (ACI 318-19 25.4.10.2(d))')+'.':'no excess reinforcement reduction applied.'],
+         ['*N/P:',A?'in tension, lap splices are not used for bars larger than No. 11 (AASHTO 5.10.8.4.2a); in compression, #14 and #18 bars may be lap spliced only to #11 and smaller bars, so a same-size lap is not permitted (AASHTO 5.10.8.4.5a).':'lap splice not permitted for #14/#18 bars (ACI 318-19 25.5.1.1); in compression they may be lapped only to #11 and smaller bars (25.5.5.3).']].concat(A?[['Hook #14/#18:','l_dh of Eq. 5.10.8.2.4a-1 doubled (AASHTO LRFD 10th Ed. C5.10.8.2.4, after ACI 318-19; 5.10.8.2.4 covers #11 and smaller).']]:[]))),
       {type:'note',text:tabLink('batch','On screen: Bar Schedule tab')}]}].concat(rbCommSub(tabBatch(inp,f)))});
@@ -2629,3 +2665,3 @@ rbrSuite
     const CT={tLd:'tension',tConf:'tension',tConfA:'tension',hLdh:'hook',cLdc:'compression',tsLen:'tsplice',tsClassA:'tsplice',csLen:'csplice'};   /* card -> tab (REBAR_CARDS) */
-    const NK=[['(c_b+K_tr)/d_b',['td/cbKtr']],['ψ_t·ψ_e',['td/psiTE']],['λ_rl·λ_cf',['td/rlcf']],['λ_rc',['td/lrc','td/ldcalc']],['K_tr ≥ 0.5d_b',['td/ktrHS','td/Ktr']]];   /* the step that works a limit line */
+    const NK=[['(c_b+K_tr)/d_b',['td/cbKtr']],['Coating factor 1.2',['td/coat']],['ψ_t·ψ_e',['td/psiTE']],['λ_rl·λ_cf',['td/rlcf']],['λ_rc',['td/lrc','td/ldcalc']],['K_tr ≥ 0.5d_b',['td/ktrHS','td/Ktr']]];   /* the step that works a limit line */
     try{ [].slice.call(document.querySelectorAll('#rbrDash .rbrdCh')).forEach(c=>{
````

## 2026-12-25 — PR: claude/drawing-sheet-arrows-1225 (SHNAV) — Drawings tab: previous / next sheet arrows on the preview   [display only; no result changes]
- **Why (engineer, 2026-12-25):** the Steel Bridge app's sheet arrows in every app with drawings.
- **Where:** `SharedDxf.viewer(T.querySelector('.cbdwBox'), …)` in the Drawings tab.
- **After:** the options gain `nav:{list:B.S,cur,go:id=>pick(id)}`.
- **Behaviour:** ▲ previous and ▼ next sheet after +, − and Fit; a click shows the sheet as the Sheet list does. Details: `fixlog/shared-dxf.md` (SHNAV). No key, saved format, DXF or print output changes.
- **How verified:** `tests/smoke/drawings-nav.mjs --tool cbc`.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- Also in the three embedded tabs (Beam Capacity, ASD, Development & Splice): the same line, with `&quot;`, before each `shared/steps.js`.
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
