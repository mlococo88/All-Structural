# Fix log — ASCE7-16 Load Generator.html

Governing basis used for fixes: ASCE/SEI 7-16 (with 780 CMR 10th Ed. where the tool already applies it).

Note on the code below: strings in the file use JavaScript `\uXXXX` escapes for subscripts and symbols, and the code blocks reproduce them exactly. Line numbers are approximate (after the fix).

## 2026-10-04 — PR: claude/fix-asce7 (PR #23: https://github.com/mlococo88/All-Structural/pull/23)

### F1. Seismic vertical distribution uses height above the base   [calc change] [more or less conservative, depends on the building; no change when base elevation = 0]
- **Where:** `solve()`, seismic section (≈ line 1009). Anchor text: `const sumWH=`
- **Problem:** C_vx used the level elevation `l.h` (grade datum), not the height above the base. With `S.baseElev ≠ 0` (basement or podium) the upper levels were under-distributed. Story heights and the overturning moment already subtracted `baseElev`; C_vx did not. The Excel export showed the same values.
- **Governing provision:** ASCE 7-16 Eq. 12.8-11 and 12.8-12 (h_i, h_x = height from the base to level i, x).
- **Before:**
  ```js
    const sumWH=lv.reduce((t,l)=>t+l.w*Math.pow(l.h,sq.k),0);
    sq.levels=lv.map(l=>{const whk=l.w*Math.pow(l.h,sq.k);
      const Cvx=sumWH>0?whk/sumWH:0; return {...l,whk,Cvx,Fx:Cvx*sq.Vbase};});
  ```
- **After:**
  ```js
    /* Eq. 12.8-12: h_x is the height above the base, not the level elevation on the grade datum */
    const sumWH=lv.reduce((t,l)=>t+l.w*Math.pow(Math.max(0,l.h-S.baseElev),sq.k),0);
    sq.levels=lv.map(l=>{const hx=Math.max(0,l.h-S.baseElev), whk=l.w*Math.pow(hx,sq.k);
      const Cvx=sumWH>0?whk/sumWH:0; return {...l,hx,whk,Cvx,Fx:Cvx*sq.Vbase};});
  ```
  Display: the Sec. 12.8.3 table column is now "hₓ above base (ft)" showing `L.hx`, and the worked C_vx equation uses `L0.hx`. The story-shear table's first numeric column is relabelled "Elevation (ft)" (it always showed the elevation). Excel export: column 2 is now `h_x above base` (`L.hx`), and the elevation moved to column 10; the base row shows h_x = 0 and the base elevation.
- **Check case:** base elev 10 ft; Roof at elev 46 ft, w = 600 k; L2 at elev 28 ft, w = 600 k; T ≤ 0.5 s so k = 1; V = 124.8 k.
  - Before: w·h = 600·46 = 27,600 and 600·28 = 16,800; C_vx = 0.6216 / 0.3784; F = 77.58 / 47.22 k; M₀ = 3,642.8 k-ft.
  - After: h_x = 36 and 18; w·h = 21,600 and 10,800; C_vx = 0.6667 / 0.3333; F = 83.20 / 41.60 k; M₀ = 83.2·36 + 41.6·18 = 3,744.0 k-ft.
- **How verified:** `solve()` extracted and run in node (before/after); page rendered in jsdom; Excel workbook built with ExcelJS 4.4.0 in node.
- **Other copies of this code:** none known.

### F2. Kzt: substitute 2H for Lh in K2 and K3 when H/Lh > 0.5; Sec. 26.8.1 applicability warning   [calc change] [more conservative]
- **Where:** `calcKzt()` (≈ line 405). Anchor text: `const LhEff=`
- **Problem:** for H/Lh > 0.5, K1 used H/Lh = 0.5, but K2 and K3 still used the (short) input Lh, so they decayed too fast (unconservative). The Sec. 26.8.1 conditions were not checked at all.
- **Governing provision:** ASCE 7-16 Fig. 26.8-1 note 2; Sec. 26.8.1 conditions (4) H/Lh ≥ 0.2 and (5) H ≥ 15 ft (Exp. C, D) / 60 ft (Exp. B).
- **Before:**
  ```js
  const K1r=T.K1[s.expCat], K1=K1r*Math.min(HLh,0.5);
  const mu=(s.topoX>=0)?T.mu_up:T.mu_dn;
  const K2=Math.max(0,1-Math.abs(s.topoX)/(mu*s.topoLh));
  const K3=Math.exp(-T.gamma*Math.max(z,0)/s.topoLh);
  return {kzt:Math.pow(1+K1*K2*K3,2),HLh,K1r,K1,K2,K3,mu,gamma:T.gamma,upwind:s.topoX>=0,capped:HLh>0.5,z:z};
  ```
- **After:**
  ```js
  const K1r=T.K1[s.expCat], K1=K1r*Math.min(HLh,0.5);
  /* Fig. 26.8-1 note 2: for H/Lh > 0.5, substitute 2H for Lh when evaluating K2 and K3 */
  const LhEff=(HLh>0.5)?2*s.topoH:s.topoLh;
  const mu=(s.topoX>=0)?T.mu_up:T.mu_dn;
  const K2=Math.max(0,1-Math.abs(s.topoX)/(mu*LhEff));
  const K3=Math.exp(-T.gamma*Math.max(z,0)/LhEff);
  /* Sec. 26.8.1 conditions (4) and (5), the two that can be checked from the inputs */
  const Hmin=(s.expCat==="B")?60:15;
  const notApplic=[];
  if(HLh<0.2) notApplic.push("H/L\u2095 = "+HLh.toFixed(3)+" is less than 0.2 (condition 4)");
  if(s.topoH<Hmin) notApplic.push("H = "+s.topoH+" ft is less than "+Hmin+" ft for Exposure "+s.expCat+" (condition 5)");
  return {kzt:Math.pow(1+K1*K2*K3,2),HLh,K1r,K1,K2,K3,mu,gamma:T.gamma,upwind:s.topoX>=0,capped:HLh>0.5,LhEff:LhEff,notApplic:notApplic,z:z};
  ```
  Display (`renderWindP`, Topographic Factor panel): the K2 and K3 worked equations print `kz.LhEff` instead of `S.topoLh`; the "capped" note now states the 2H substitution; a new note lists any failed Sec. 26.8.1 condition (warning only: K_zt is still applied, which is conservative), or reminds the engineer that conditions (1)–(3) must be confirmed. The status-register entry turns to "warn" when a condition fails.
- **Check case:** 2D escarpment, Exp. C, H = 50 ft, Lh = 60 ft, x = 25 ft upwind (μ = 1.5), γ = 2.5, z = h = 30 ft; H/Lh = 0.833 → K1 = 0.85·0.5 = 0.425.
  - Before: K2 = 1 − 25/(1.5·60) = 0.7222; K3 = e^(−2.5·30/60) = 0.2865; Kzt = (1 + 0.425·0.7222·0.2865)² = 1.1836; qh = 36.43 psf.
  - After: Lh,eff = 2H = 100 ft; K2 = 1 − 25/150 = 0.8333; K3 = e^(−0.75) = 0.4724; Kzt = (1 + 0.425·0.8333·0.4724)² = 1.3626; qh = 41.94 psf (+15%).
  - Applicability: 2D ridge, Exp. B, H = 10 ft, Lh = 100 ft → warnings "H/Lh = 0.100 < 0.2" and "H = 10 ft < 60 ft"; Kzt unchanged (1.1085).
- **How verified:** node run of `solve()` before/after; jsdom render.
- **Other copies of this code:** none known.

### F3. LRFD combination 3 with 0.5W   [calc change] [more conservative — new combination]
- **Where:** `solve()`, `R.combos` (≈ line 1033). Anchor text: `id:"LRFD-3W"`
- **Problem:** Sec. 2.3.1 combination 3 is 1.2D + 1.6(Lr or S or R) + (L or 0.5W). Only the "+ L" variant was generated, so 1.2D + 1.6S + 0.5W (which can govern roof members and lateral design under heavy snow) was never checked.
- **Governing provision:** ASCE 7-16 Sec. 2.3.1, combination 3.
- **Before:**
  ```js
    {id:"LRFD-3",txt:"1.2D + 1.6(L\u1d63 or S) + 1.0L",       D:1.2,L:1.0,S:1.6,W:0,  E:0,  useLr:true},
  ```
- **After:**
  ```js
    {id:"LRFD-3",txt:"1.2D + 1.6(L\u1d63 or S) + 1.0L",       D:1.2,L:1.0,S:1.6,W:0,  E:0,  useLr:true},
    {id:"LRFD-3W",txt:"1.2D + 1.6(L\u1d63 or S) + 0.5W",      D:1.2,L:0,  S:1.6,W:0.5,E:0,  useLr:true},
  ```
  The rest of the combination machinery (sub-cases per wind direction, roof surface, GCpi sign and snow case; the worked panels; the Excel table; the 780 CMR ⅔ × LRFD table) picks the new row up automatically. Rain load R is not generated anywhere in this tool, so the label keeps "(Lr or S)" like the other rows.
- **Check case:** tool defaults with custom hazard pg = 40 psf, V = 120 mph (D = 15 psf, Lr = 20 psf, balanced S = 28 psf).
  - Before: no LRFD-3W row.
  - After: LRFD-3W net roof p_u = 1.2·15 + 1.6·28 + 0.5·p_roof = 62.8 + 0.5·p_roof → range 45.30 to 61.60 psf (p_roof from −35.0 to −2.4 psf); lateral 0.5 × 141.99 = 71.00 kip. It does not govern this case (LRFD-3 gives 62.8 psf, LRFD-4/6 give the uplift and lateral).
- **How verified:** node run of `solve()`; jsdom render of the Combinations tab; Excel build.
- **Other copies of this code:** none known.

### F4. Ce, Surface Roughness D, Sheltered = 1.0   [calc change] [LESS conservative]
- **Where:** `CE_TAB` (≈ line 281). Anchor text: `const CE_TAB=`
- **Problem:** Roughness D sheltered was 1.2 (the Roughness B value). Table 7.3-1 gives 1.0.
- **Governing provision:** ASCE 7-16 Table 7.3-1.
- **Before:**
  ```js
  const CE_TAB={B:{full:0.9,partial:1.0,shelt:1.2},C:{full:0.9,partial:1.0,shelt:1.1},D:{full:0.8,partial:0.9,shelt:1.2}};
  ```
- **After:**
  ```js
  const CE_TAB={B:{full:0.9,partial:1.0,shelt:1.2},C:{full:0.9,partial:1.0,shelt:1.1},D:{full:0.8,partial:0.9,shelt:1.0}};
  ```
- **Check case:** pg = 40 psf, Is = 1.0, Ct = 1.0, Exp. D, Sheltered: before pf = 0.7·1.2·40 = 33.6 psf; after pf = 0.7·1.0·40 = 28.0 psf (−17%).
- **How verified:** node run of `solve()`; the Excel Ce table reads the same `CE_TAB`.
- **Other copies of this code:** none known.

### F5. Cs: lower limit applied last   [calc change] [more conservative where it applies]
- **Where:** `solve()` (≈ line 1001). Anchor text: `sq.Cs=Math.max(Math.min`
- **Problem:** the outer `min(…, CsBase)` let Cs fall below the Eq. 12.8-5 floor of 0.01 when S_DS·Ie/R < 0.01. The printout and the Excel formula already showed `max(min(CsBase, CsMax), CsMin)`, so the screen value disagreed with its own equation.
- **Governing provision:** ASCE 7-16 Sec. 12.8.1.1, Eq. 12.8-2, 12.8-3, 12.8-5.
- **Before:**
  ```js
    sq.Cs=Math.min(Math.max(sq.CsMin,Math.min(sq.CsBase,sq.CsMax)), sq.CsBase);
  ```
- **After:**
  ```js
    sq.Cs=Math.max(Math.min(sq.CsBase,sq.CsMax), sq.CsMin);
  ```
- **Check case:** Site B, Ss = 0.075, S1 = 0.03, steel SMF (R = 8), Ie = 1.0: Fa = 0.9, SDS = 0.045, CsBase = 0.0056, CsMax = 0.0068, CsMin = max(0.044·0.045, 0.01) = 0.01. Before Cs = 0.0056 (V = 6.75 k for W = 1,200 k); after Cs = 0.0100 (V = 12.0 k).
- **How verified:** node run; the Excel formula `MAX(MIN(Csb,Csx),Csn)` was already correct and is unchanged.
- **Other copies of this code:** none known.

### F6. Sec. 11.4.3 site-coefficient rules as opt-in options   [calc change, opt-in] [more conservative when used; default unchanged]
- **Where:** `solve()` (≈ line 957), anchor `sq.siteRule=null`; Seismic input panel, anchor `chk("siteDefaultD"`; `DEF` anchor `siteDefaultD:false, siteBnoVs:false`; Excel seismic section, anchor `FaRef=`.
- **Problem:** the "default Site Class D" minimum Fa ≥ 1.2 and the "Site Class B without measured vs → Fa = Fv = 1.0" rules were mentioned in a note only. Site B used 0.9/0.8 regardless.
- **Governing provision:** ASCE 7-16 Sec. 11.4.2 and 11.4.3.
- **Before:**
  ```js
      else { sq.Fa=fa.v; sq.Fv=fv.v; sq.faTrace=fa; sq.fvTrace=fv; }
  ```
- **After:**
  ```js
      else { sq.Fa=fa.v; sq.Fv=fv.v; sq.faTrace=fa; sq.fvTrace=fv;
        sq.FaTab=fa.v; sq.FvTab=fv.v; sq.siteRule=null;
        /* Sec. 11.4.3 site coefficient rules, both opt-in (default off reproduces the tabulated values) */
        if(S.siteClass==="B" && S.siteBnoVs){ sq.Fa=1.0; sq.Fv=1.0;
          sq.siteRule="Site Class B without site-specific shear wave velocity measurement: Sec. 11.4.3 requires F\u2090 = F\u1d65 = 1.0 in place of the tabulated "+RN(fa.v,2)+" and "+RN(fv.v,2)+"."; }
        if(S.siteClass==="D" && S.siteDefaultD && fa.v<1.2){ sq.Fa=1.2;
          sq.siteRule="Site Class D used as the default site class (Sec. 11.4.2): Sec. 11.4.3 requires F\u2090 \u2265 1.2, so F\u2090 = 1.2 in place of the tabulated "+RN(fa.v,3)+"."; }
        else if(S.siteClass==="D" && S.siteDefaultD){
          sq.siteRule="Site Class D used as the default site class (Sec. 11.4.2): the tabulated F\u2090 = "+RN(fa.v,3)+" already satisfies the Sec. 11.4.3 minimum of 1.2."; }
      }
  ```
  New saved fields `siteDefaultD` and `siteBnoVs` (both default `false`, added to `DEF`; old projects load with the default through `restore()`'s merge). Two checkboxes appear under "Site class" only when D or B is selected (the site-class select now rebuilds the panel). The adjusted value is reported in the Site Coefficients panel. Excel: the tabulated Fa/Fv rows keep their table formulas; when a rule is on, new rows "site coefficient used" (`=MAX(1.2,Fa)` or `=1`) are added and S_MS / S_M1 reference them.
- **Check case:** (a) Site D, Ss = 1.2, S1 = 0.1, default-D box ticked: Fa table = 1.02 → Fa = 1.20; SDS = ⅔·1.2·1.2 = 0.960 (was 0.816). (b) Site B, Ss = 0.30, S1 = 0.07, "no measured vs" ticked: Fa, Fv = 0.9, 0.8 → 1.0, 1.0; SDS 0.180 → 0.200; SD1 0.0373 → 0.0467; Cs 0.0423 → 0.0529; V 50.80 → 63.51 k (W = 1,200 k, R = 3). With the boxes unticked the results are identical to before.
- **How verified:** node run; jsdom render; Excel build (formulas inspected: `=MAX(1.2,I371)`, `=1`).
- **Other copies of this code:** none known.

### F7. Sec. 11.4.8 Exception 2 for Site Class D with S1 ≥ 0.2   [calc change] [more conservative]
- **Where:** `solve()` (≈ line 990), anchor `sq.exc1148=(`; `renderSeis` (≈ line 2847), Excel Cs row (≈ line 5075).
- **Problem:** the tool warned that a site-specific analysis was required and then used the ordinary Eq. 12.8-3 cap, which the code does not permit without the exception adjustment.
- **Governing provision:** ASCE 7-16 Sec. 11.4.8 Exception 2 (Cs by Eq. 12.8-2 for T ≤ 1.5Ts; 1.5 × Eq. 12.8-3 for TL ≥ T > 1.5Ts; 1.5 × Eq. 12.8-4 for T > TL); Ts = SD1/SDS (Sec. 11.4.6).
- **Before:**
  ```js
      sq.CsMax=(sq.Tused<=sq.TL)? sq.SD1/(sq.Tused*(sq.R/sq.Ie)) : sq.SD1*sq.TL/(sq.Tused*sq.Tused*(sq.R/sq.Ie));
  ```
- **After:**
  ```js
      sq.CsMax=(sq.Tused<=sq.TL)? sq.SD1/(sq.Tused*(sq.R/sq.Ie)) : sq.SD1*sq.TL/(sq.Tused*sq.Tused*(sq.R/sq.Ie));
      /* Sec. 11.4.8 Exception 2: Site Class D with S1 >= 0.2 may use the mapped values without a
         site-specific analysis provided Cs is taken by Eq. 12.8-2 for T <= 1.5Ts and as 1.5 times
         Eq. 12.8-3 (TL >= T > 1.5Ts) or Eq. 12.8-4 (T > TL) above that. */
      sq.exc1148=(S.siteClass==="D" && site.S1>=0.2);
      if(sq.exc1148){
        sq.Ts=sq.SDS>0?sq.SD1/sq.SDS:0;
        sq.CsMaxTab=sq.CsMax;
        sq.CsMax=(sq.Tused<=1.5*sq.Ts)? Infinity : 1.5*sq.CsMaxTab;
  ```
  (followed by replacing the "unless the exception is satisfied" warning with a statement that Exception 2 is applied). Applied automatically, because without it the old result was not code-compliant. The screen shows Ts, 1.5Ts and which branch applies; the Excel `Cs` cell becomes `MAX(IF(T<=1.5*SD1/SDS,Csb,MIN(Csb,1.5*Csx)),Csn)` with `Csx` still the plain Eq. 12.8-3/12.8-4 value.
- **Check case:** Site D, Ss = 0.6, S1 = 0.25, R = 3, Ie = 1: Fa = 1.32, Fv = 2.10, SDS = 0.528, SD1 = 0.350, Ts = 0.663 s, 1.5Ts = 0.994 s.
  - hn = 120 ft, steel MRF (Ct = 0.028, x = 0.8), T = Ta = 1.290 s > 1.5Ts: before Cs = min(0.176, 0.0905) = 0.0905, V = 108.5 k; after Cs = 1.5·0.0905 = 0.1357, V = 162.8 k (W = 1,200 k).
  - hn = 36 ft, T = 0.294 s ≤ 1.5Ts: Cs = 0.176 before and after (Eq. 12.8-2 already governed).
- **How verified:** node run; jsdom render; Excel build (formula inspected, cached result 0.13569).
- **Other copies of this code:** none known.

### F8. Adjacent-structure drift: 6hd extent and the windward drift   [calc change] [more conservative]
- **Where:** `solve()` snow drift (≈ lines 650–690). Anchors: `o.hdLee772 = ` and `const wMult=`. Input panel: anchor `d.kind==="lower"||d.kind==="adjacent"`.
- **Problem:** the leeward drift width was 4hd although the code (and the tool's own comment) give "the smaller of 6hd and (6h − s)"; the windward drift on the lower roof was set to zero.
- **Governing provision:** ASCE 7-16 Sec. 7.7.2 (and Sec. 7.7.1 for the windward drift, 0.75 × Fig. 7.6-1 with lu = lower roof length).
- **Before:**
  ```js
      o.luLee=Math.max(d.luUpper,25); o.hdLee=figHd(o.luLee);
      o.hdWind=0; o.gov="leeward";
      /* Sec. 7.7.2: the drift height is the smaller of h_d and (6h - s)/6,
         and the horizontal extent the smaller of 6h_d and (6h - s) */
      o.sepOK = (d.sep < 20) && (d.sep < 6*o.hObs);
      o.hd672 = (6*o.hObs - d.sep)/6;
      o.hdRaw = o.sepOK ? Math.min(o.hdLee, Math.max(0,o.hd672)) : 0;
  ```
  ```js
      if(o.hdRaw <= o.hc){ o.hd=o.hdRaw; o.w=4*o.hd; o.capped=false; }
      else { o.hd=o.hc; o.w=Math.min(4*o.hdRaw*o.hdRaw/o.hc, 8*o.hc); o.capped=true; }
      if(d.kind==="adjacent") o.w=Math.min(o.w, o.extCap);
  ```
- **After:**
  ```js
      o.luLee=Math.max(d.luUpper,25); o.hdLee=figHd(o.luLee);
      /* Sec. 7.7.2: the leeward drift height is the smaller of h_d and (6h - s)/6,
         and its horizontal extent the smaller of 6h_d and (6h - s). Windward drifts
         follow Sec. 7.7.1 using the lower roof length, truncated at the edge of the lower roof. */
      o.sepOK = (d.sep < 20) && (d.sep < 6*o.hObs);
      o.hd672 = (6*o.hObs - d.sep)/6;
      o.hdLee772 = o.sepOK ? Math.min(o.hdLee, Math.max(0,o.hd672)) : 0;
      o.luWind=Math.max(d.luLower||0,25); o.hdWind=o.sepOK ? 0.75*figHd(o.luWind) : 0;
      o.hdRaw = Math.max(o.hdLee772, o.hdWind);
      o.gov = o.hdLee772>=o.hdWind ? "leeward" : "windward";
  ```
  ```js
      /* Sec. 7.7.2: a leeward drift on an adjacent lower structure extends 6h_d; all other drifts 4h_d */
      const wMult=(d.kind==="adjacent"&&o.gov==="leeward")?6:4;
      if(o.hdRaw <= o.hc){ o.hd=o.hdRaw; o.w=wMult*o.hd; o.capped=false; }
      else { o.hd=o.hc; o.w=Math.min(4*o.hdRaw*o.hdRaw/o.hc, 8*o.hc); o.capped=true; }
      if(d.kind==="adjacent"&&o.gov==="leeward") o.w=Math.min(o.w, o.extCap);
  ```
  The "Length of this lower roof (windward fetch)" input (`luLower`, which every drift row already stores) is now shown for adjacent drifts too. The worked derivation shows the leeward height, the windward height, the governing value and the 6hd width equation. The windward drift is applied only when the Sec. 7.7.2 separation test is met (same applicability as the leeward drift). The capped-drift width formula (4hd²/hc ≤ 8hc) is unchanged.
- **Check case:** pg = 40 psf (γ = 19.2 pcf, ps = 28 psf, hb = 1.458 ft), h = 10 ft, s = 5 ft (extent cap 6h − s = 55 ft).
  - Upper roof 100 ft, lower roof 60 ft: hd,lee = 3.807 ft, hd,wind = 0.75·figHd(60) = 2.232 ft → leeward governs. Width before 4·3.807 = 15.23 ft; after 6·3.807 = 22.84 ft. pd = 73.10 psf both.
  - Upper roof 30 ft, lower roof 200 ft: before hd = 2.053 ft, w = 8.21 ft, pd = 39.42 psf, peak 67.42 psf; after windward governs, hd = 0.75·(0.43·200^(1/3)·50^(1/4) − 1.5) = 3.890 ft, w = 15.56 ft, pd = 74.69 psf, peak 102.69 psf.
- **How verified:** node run of `solve()`; jsdom render of the Snow tab.
- **Other copies of this code:** none known.

### F9. hb and drift totals use ps, not the balanced design load with rain-on-snow or pm   [calc change] [mixed: drift peak can be LOWER; hc larger]
- **Where:** `solve()` (≈ line 634 and 686). Anchors: `sn.hb = sn.gamma>0 ? sn.ps/sn.gamma` and `o.pTotal = sn.ps + o.pd;`. Display: drift panel and governing-drift note. Excel: `hb` and `pmaxg` rows.
- **Problem:** `sn.balanced = max(ps + ros, pm)` was used for hb and for the drift peak. Rain-on-snow and pm are separate uniform load cases that are not used to determine, or combined with, drift. Using them raised hb (which can falsely trigger the hc/hb < 0.2 exemption, unconservative) and added up to 5 psf, or up to pm − ps, to the drift peak (conservative).
- **Governing provision:** ASCE 7-16 Sec. 7.7.1 (hb = ps/γ), Sec. 7.10 (rain-on-snow applies to the balanced case only), Sec. 7.3.4 (pm is a separate uniform case).
- **Before:**
  ```js
    sn.hb = sn.gamma>0 ? sn.balanced/sn.gamma : 0;                /* balanced snow depth */
  ```
  ```js
      o.pTotal = sn.balanced + o.pd;
    } else { o.hd=0; o.w=0; o.pd=0; o.pTotal=sn.balanced; }
  ```
  Excel: `{formula:A("psdes")+"/"+A("gam2"),result:sn.hb}` and `{formula:A("psdes")+"+"+A("pdg"),result:sn.driftGov.pTotal}`.
- **After:**
  ```js
    /* h_b is based on p_s alone: the rain-on-snow surcharge (Sec. 7.10) and the minimum load p_m (Sec. 7.3.4)
       are separate uniform cases and are not used in determining or combined with drift */
    sn.hb = sn.gamma>0 ? sn.ps/sn.gamma : 0;                      /* balanced snow depth */
  ```
  ```js
      o.pTotal = sn.ps + o.pd;
    } else { o.hd=0; o.w=0; o.pd=0; o.pTotal=sn.ps; }
  ```
  Excel: `A("ps")` replaces `A("psdes")` in both formulas. The balanced snow case itself (`sn.balanced`, used in the combinations) is unchanged.
- **Check case:** flat roof, pg = 15 psf, Exp. C fully exposed (Ce = 0.9), Ct = Is = 1, parapet 3 ft, lu = 100 ft. pf = ps = 9.45 psf, pm = 15 psf, ros = 5 psf, balanced = 15 psf, γ = 15.95 pcf, hd,raw = 0.75·(0.43·100^(1/3)·25^(1/4) − 1.5) = 2.222 ft.
  - Before: hb = 15/15.95 = 0.940 ft, hc = 2.060 ft < hd → capped: hd = 2.060 ft, w = 9.59 ft, pd = 32.85 psf, peak = 15 + 32.85 = 47.85 psf.
  - After: hb = 9.45/15.95 = 0.592 ft, hc = 2.408 ft ≥ hd → hd = 2.222 ft, w = 8.89 ft, pd = 35.44 psf, peak = 9.45 + 35.44 = 44.89 psf.
  - **The drift peak is 3.0 psf (6%) lower** in this case; the surcharge pd is higher and the uniform pm = 15 psf case is still carried separately in the combinations.
- **How verified:** node run; Excel build (formulas `=I188/I193`, `=I188+I200` with I188 = ps).
- **Other copies of this code:** none known.

### F10. Windward roof Cp between 45° and 60°   [calc change] [more conservative]
- **Where:** `solve()` MWFRS roof, wind normal to ridge (≈ line 741). Anchor: `const at60=`
- **Problem:** the 60° column of `CP_ROOF_NORM` is `null` (shown as 0.01θ) and `tblPick` drops nulls, so Cp held the 45° value up to 60° and then jumped. Fig. 27.3-1 allows interpolation to 0.01θ at 60°.
- **Governing provision:** ASCE 7-16 Fig. 27.3-1 (θ ≥ 60°: 0.01θ; note on interpolation between values of the same sign, 0.0 assumed where none of that sign is given).
- **Before:**
  ```js
        const wn=across(k=>Tn.ww[k].neg), wp=across(k=>Tn.ww[k].pos);
  ```
- **After:**
  ```js
        /* Fig. 27.3-1: at theta = 60 deg the windward coefficient is 0.01*theta = 0.6 (positive). Interpolation is
           between values of the same sign only, with 0.0 assumed where none is given (note 3), so the 60 deg
           column is 0.6 for the positive row and 0.0 for the negative row when interpolating 45 to 60 deg. */
        const at60=(arr,v)=>arr.map((x,j)=>Tn.theta[j]>=60?v:x);
        const wn=across(k=>at60(Tn.ww[k].neg,0.0)), wp=across(k=>at60(Tn.ww[k].pos,0.6));
  ```
  The displayed table and the θ ≥ 60° override (`if(g.theta>=60){…}`) are unchanged.
- **Check case:** gable, θ = 55°, h/L = 1.077 (≥ 1.0 row: 45° pos = 0.3). Before Cp,pos = 0.30; after 0.3 + (55 − 45)/15·(0.6 − 0.3) = 0.50. Negative stays 0.0.
- **How verified:** node run.
- **Other copies of this code:** none known.

### F11. Chapter 29 member "Hexagonal or octagonal": Kd = 1.00   [calc change] [more conservative]
- **Where:** `solve()` Chapter 29 elements (≈ line 865). Anchor: `startsWith("Hexagonal")?1.00`
- **Problem:** the combined Fig. 29.4-1 row used Kd = 0.95 (hexagonal). Table 26.6-1 gives octagonal = 1.00 (as the tool's own `KD_TAB` shows). The row cannot tell the two shapes apart, so the larger value is used; hexagonal members are now 5% conservative. Splitting the row would change the saved `section` label, so it was not done (see O7).
- **Governing provision:** ASCE 7-16 Table 26.6-1.
- **Before:**
  ```js
      const kd=e.type==="wall"?0.85:(e.section||"").startsWith("Round")?1.00:(e.section||"").startsWith("Hexagonal")?0.95:0.90;
  ```
- **After:**
  ```js
      /* Table 26.6-1: hexagonal 0.95, octagonal 1.00. The Fig. 29.4-1 row covers both shapes, so the
         octagonal (larger) value is used for it. */
      const kd=e.type==="wall"?0.85:(e.section||"").startsWith("Round")?1.00:(e.section||"").startsWith("Hexagonal")?1.00:0.90;
  ```
- **Check case:** member 0–30 ft, D = 12 in, h/D = 30 (Cf = 1.4), defaults otherwise: before Kd 0.95, q = 29.73 psf, F = 1,061.3 lb; after Kd 1.00, q = 31.29 psf, F = 1,117.2 lb (+5.3%).
- **How verified:** node run.
- **Other copies of this code:** none known.

### F12. Table 12.2-1 rows: building-frame labels, bearing-wall RC rows added, masonry SDC E height limit   [calc/data change] [label migration; masonry limit LESS conservative]
- **Where:** `SFRS` (≈ line 357) and new `SFRS_OLD` map (≈ line 367); `restore()` (≈ line 4262), anchor `SFRS_OLD[S.sfrs]`.
- **Problem:** the RC shear-wall rows carried building-frame values (B.4 R = 6, B.5 R = 5) without saying so; a user with bearing walls would overstate R by 20–25% (unconservative). The special reinforced masonry shear wall row (bearing wall A.7 values) had SDC E = 100 ft; Table 12.2-1 gives 160 ft.
- **Governing provision:** ASCE 7-16 Table 12.2-1, rows A.1, A.2, A.7, B.4, B.5.
- **Before:**
  ```js
   ["Special reinforced concrete shear wall",6.0,2.5,5.0,                       {B:"NL",C:"NL",D:160,E:160,F:100}],
   ["Ordinary reinforced concrete shear wall",5.0,2.5,4.5,                      {B:"NL",C:"NL",D:"NP",E:"NP",F:"NP"}],
   ["Special reinforced masonry shear wall",5.0,2.5,3.5,                        {B:"NL",C:"NL",D:160,E:100,F:100}],
  ```
- **After:**
  ```js
   ["Special reinforced concrete shear wall, building frame system (B.4)",6.0,2.5,5.0,{B:"NL",C:"NL",D:160,E:160,F:100}],
   ["Ordinary reinforced concrete shear wall, building frame system (B.5)",5.0,2.5,4.5,{B:"NL",C:"NL",D:"NP",E:"NP",F:"NP"}],
   ["Special reinforced concrete shear wall, bearing wall system (A.1)",5.0,2.5,5.0,{B:"NL",C:"NL",D:160,E:160,F:100}],
   ["Ordinary reinforced concrete shear wall, bearing wall system (A.2)",4.0,2.5,4.0,{B:"NL",C:"NP",D:"NP",E:"NP",F:"NP"}],
   ["Special reinforced masonry shear wall, bearing wall system (A.7)",5.0,2.5,3.5,{B:"NL",C:"NL",D:160,E:160,F:100}],
  ```
  and, after the `SFRS` array:
  ```js
  /* Labels used before the building-frame / bearing-wall rows were distinguished. Saved projects store the
     label, so restore() maps these to the row that carries the same R, Omega_0 and C_d as before. */
  const SFRS_OLD={"Special reinforced concrete shear wall":"Special reinforced concrete shear wall, building frame system (B.4)",
   "Ordinary reinforced concrete shear wall":"Ordinary reinforced concrete shear wall, building frame system (B.5)",
   "Special reinforced masonry shear wall":"Special reinforced masonry shear wall, bearing wall system (A.7)"};
  ```
  and in `restore()`:
  ```js
    if(S.sfrs && SFRS_OLD[S.sfrs]) S.sfrs=SFRS_OLD[S.sfrs];   /* labels renamed; same R, Omega_0, C_d */
  ```
- **Migration:** saved projects store the system *label* in `S.sfrs`. Without the map an old label would silently fall back to the last row (R = 3). The map keeps every old project on the row with the same R / Ω0 / Cd it had before, so no saved result changes. Verified in jsdom: restoring `sfrs:"Special reinforced masonry shear wall"` gives the A.7 row, R = 5.
- **Check case:** R/Ω0/Cd are unchanged for every existing row. Choosing the new A.1 row instead of B.4 changes R 6 → 5 (Cs up 20%). Masonry in SDC E: before a 120 ft building was flagged "exceeds the 100 ft limit"; after it is "permitted up to 160 ft". This is a screening message only (no load value changes) and is **less conservative**.
- **How verified:** node run; jsdom restore of an old label.
- **Other copies of this code:** none known.

### F13. ASD-9 display string   [display] [no result change]
- **Where:** `renderComb` ASD table (≈ line 3030). Anchor: `["ASD-9",`
- **Problem:** ASD-9 was shown with "0.75(Lr or S or R)". ASCE 7-16 Sec. 2.4.5 combination 9 is 1.0D + 0.525Ev + 0.525Eh + 0.75L + 0.75S (S only). Display only; the ASD combinations are listed, not worked.
- **Governing provision:** ASCE 7-16 Sec. 2.4.5, combination 9.
- **Before:**
  ```js
       ["ASD-8","D + 0.7E"],["ASD-9","D + 0.75L + 0.75(0.7E) + 0.75(L\u1d63 or S or R)"],
  ```
- **After:**
  ```js
       ["ASD-8","D + 0.7E"],["ASD-9","D + 0.75L + 0.75(0.7E) + 0.75S"],
  ```
- **Check case:** n/a (text).
- **How verified:** jsdom render.
- **Other copies of this code:** none known.

### F14. Autosave failure is shown; `doDelete` wrapped in try/catch   [robustness] [no result change]
- **Where:** `autosave()` and new `autosaveNotice()` (≈ line 4268), `doDelete()` (≈ line 4305).
- **Problem:** a quota or blocked-storage failure during autosave was swallowed silently (`catch(e){}`), so work could be lost without warning; `doDelete` called `localStorage.setItem` without try/catch.
- **Governing provision:** n/a.
- **Before:**
  ```js
    saveTimer=setTimeout(()=>{ try{ localStorage.setItem(LSA, JSON.stringify(snapshot())); }catch(e){} },350);
  ```
  ```js
    const p=projects(); delete p[n]; localStorage.setItem(LSK, JSON.stringify(p)); refreshProjects(); }
  ```
- **After:**
  ```js
    saveTimer=setTimeout(()=>{ try{ localStorage.setItem(LSA, JSON.stringify(snapshot())); autosaveNotice(false); }catch(e){ autosaveNotice(true); } },350);
  ```
  plus a new function `autosaveNotice(fail)` (inserted before `function projects()`) that shows a dismissible fixed banner, class `noprint`, id `asce7AutosaveWarn`, telling the user to Export JSON; it is removed on the next successful autosave.
  ```js
    const p=projects(); delete p[n];
    try{ localStorage.setItem(LSK, JSON.stringify(p)); }catch(e){ alert("Local storage is unavailable; the project could not be deleted."); return; }
    refreshProjects(); }
  ```
  Storage keys (`asce7bldg.projects`, `asce7bldg.autosave`) and formats are unchanged.
- **Check case:** n/a. jsdom: `autosaveNotice(true)` creates the banner.
- **How verified:** jsdom.
- **Other copies of this code:** none known.

## 2026-10-04 — PR: claude/step1-group4 (PR #30: https://github.com/mlococo88/All-Structural/pull/30)
### S1. "← All tools" link and shared project info   [feature (no result change)]
- **Date / type:** 2026-10-04, feature (no result change).
- **Where:** CSS after `#tbactions{...}`, `#appid` markup (anchor `<span id="appver"></span></div>`), new `#tbshare` column after `#tbactions` (anchor `onclick="doExcel()">Excel calculation</button>`), and two new `<script>` blocks before `</body>` (line ≈ 4448; the scripts that follow `</html>` are unchanged).
- **Purpose:** link back to `tools.html` (`target="_top"`, hidden in print); "Use shared project info" / "Share project info" on the `bridgeSuite.v1.projectMeta` channel (`_schema:"bridge-project-meta"`, HANDOFF.md §4.1). Use reads with `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm listing every field that will be overwritten (old → new), writes only fields this tool has, never blanks a field when the shared value is empty, and skips a non-`YYYY-MM-DD` value for a date input.
- **Field mapping:** tb_project → projectName; tb_job → jobNo; tb_by → preparedBy; tb_chk → checkedBy; tb_date → date. Not in this tool (sent as ""): bridgeId, client, location. Subject, Task and Chk. Date are not mapped.
- **Governing provision:** none (no engineering change). Spec: HANDOFF.md §4.1 and §5.
- **Before / After** (exact; edits applied in this order, each anchor occurs once; line endings preserved):
  1.
     - Before:
  ```html
  #tbactions{flex:0 0 auto;display:flex;flex-direction:column;gap:4px}
  ```
     - After:
  ```html
  #tbactions{flex:0 0 auto;display:flex;flex-direction:column;gap:4px}
  #tbshare{flex:0 0 auto;display:flex;flex-direction:column;gap:4px}
  #tbshare .btn{font-size:9pt;padding:2px 8px}
  #appid .alltools{display:inline-block;margin-top:3px;font-size:9pt;color:var(--navy);text-decoration:none}
  #appid .alltools:hover{text-decoration:underline}
  @media print{.alltools,#tbshare{display:none!important}}
  ```
  2.
     - Before:
  ```html
        <div class="code">Snow &middot; Wind &middot; Seismic &nbsp;|&nbsp; <span id="appver"></span></div>
      </div>
  ```
     - After:
  ```html
        <div class="code">Snow &middot; Wind &middot; Seismic &nbsp;|&nbsp; <span id="appver"></span></div>
        <a class="alltools" href="tools.html" target="_top">&larr; All tools</a>
      </div>
  ```
  3.
     - Before:
  ```html
        <button class="btn" id="xlbtn" onclick="doExcel()">Excel calculation</button>
      </div>
  ```
     - After:
  ```html
        <button class="btn" id="xlbtn" onclick="doExcel()">Excel calculation</button>
      </div>
      <div id="tbshare">
        <button class="btn" type="button" onclick="bxUseProjectInfo()">Use shared project info</button>
        <button class="btn" type="button" onclick="bxShareProjectInfo()">Share project info</button>
      </div>
  ```
  4. Final `</body>`.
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
     Reads and writes the title-block inputs only, through their normal input events. */
  (function(){
    var PRODUCER="ASCE 7-16 Building Load Generator", FILE="ASCE7-16 Load Generator.html";
    var MAP={projectName:'#tb_project', jobNo:'#tb_job', preparedBy:'#tb_by', checkedBy:'#tb_chk', date:'#tb_date'};
    var KEYS=['projectName','bridgeId','jobNo','client','location','preparedBy','checkedBy','date'];
    var LBL={projectName:'Project name',bridgeId:'Bridge ID',jobNo:'Job no.',client:'Client',location:'Location',
             preparedBy:'Prepared by',checkedBy:'Checked by',date:'Date'};
    function fld(k){ return MAP[k] ? document.querySelector(MAP[k]) : null; }
    window.bxShareProjectInfo=function(){
      var f={};
      KEYS.forEach(function(k){ var e=fld(k); f[k]=e ? String(e.value||'') : ''; });
      var r=BridgeXfer.publish('projectMeta',{_schema:'bridge-project-meta',fields:f},PRODUCER,FILE);
      alert(r.ok ? 'Project info shared. Other tools can load it with "Use shared project info".' : r.error);
    };
    window.bxUseProjectInfo=function(){
      var r=BridgeXfer.read('projectMeta','bridge-project-meta',1);
      if(!r.ok){ alert('Shared project info: '+r.error); return; }
      var f=r.payload.fields||{}, ch=[], skip=[];
      KEYS.forEach(function(k){
        var e=fld(k), v=(f[k]==null) ? '' : String(f[k]);
        if(!e || v==='') return;   /* field not in this tool, or shared value empty: never blank a field */
        if(e.type==='date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)){ skip.push(LBL[k]+' ("'+v+'" is not a YYYY-MM-DD date)'); return; }
        if(e.value!==v) ch.push({e:e,k:k,v:v});
      });
      var head='Shared project info from '+BridgeXfer.describe(r.payload);
      var sk=skip.length ? '\n\nSkipped: '+skip.join('; ') : '';
      if(!ch.length){ alert(head+'\n\nNothing to change: the matching fields already hold these values.'+sk); return; }
      if(!confirm(head+'\n\nThese fields will be overwritten:\n'+ch.map(function(c){
          return '  '+LBL[c.k]+': "'+c.e.value+'" → "'+c.v+'"'; }).join('\n')+sk+'\n\nContinue?')) return;
      ch.forEach(function(c){ c.e.value=c.v; c.e.dispatchEvent(new Event('input',{bubbles:true})); });
    };
  })();
  </script>
  </body>
  ```
- **Behaviour notes:** Use dispatches `input`, so the existing `oninput` handler updates `S.tb[k]` and calls `autosave()` (key and format unchanged).
- **Saved data:** no existing key or format changed. New keys are only the HANDOFF channel keys `bridgeSuite.v1.projectMeta` and `bridgeSuite.v1.projectMeta.updatedAt`, written on "Share project info".
- **Check case:** n/a, no computed result changes. Hand check: open the tool, type a project name, click "Share project info"; open another tool, click "Use shared project info", accept the confirm; the name appears and survives a reload.
- **How verified:** Every plain inline script syntax-checked (Node `vm.Script`, same parser as `node --check`); BridgeXfer block compared byte-for-byte with HANDOFF.md §5; page loaded in jsdom (CDN scripts not loaded) before and after the change with no new errors; Share → Use exercised between tools with jsdom localStorage (ASCE7-16 → ACI Rebar, Steel Beam → Shear and Moment, Concrete Beam Capacity shell against stub tab documents), including cancel, empty shared values (field kept), a non-ISO date on a date input (skipped), an empty channel and a wrong `_schema` (refused). `git diff` shows no removed lines other than the ones listed under Before. No calculation code was touched.
- **Other copies of this code:** none. BridgeXfer v1 is also in: ACI Rebar Development Length.html, ASCE7-16 Load Generator.html, Concrete Beam Capacity.html (shell), Steel Beam Design - AISC 15th.html, Shear and Moment Diagrams.html.

## 2026-10-04 — PR: claude/conn-asce7-steelbeam (PR #33: https://github.com/mlococo88/All-Structural/pull/33)
### C1. Building-load hand-off sender: "Send to other tools" and "Export hand-off (JSON)"   [feature: hand-off (no result change)]
- **Date / type:** 2026-10-04, feature: hand-off (no result change).
- **Where:** two buttons added at the end of `#tbactions` (anchor `onclick="doExcel()">Excel calculation</button>` inside `<div id="tbactions">`), and one new `<script>` block inserted right after the shared-project-info script, before `</body>` (anchor: the line `ch.forEach(function(c){ c.e.value=c.v; ...` followed by `};`, `})();`, `</script>`, `</body>`). The scripts after `</html>` are unchanged.
- **Purpose:** publishes channel `bridgeSuite.v1.buildingLoads` (`_schema:"bridge-building-loads"`, HANDOFF.md §4.7) with nominal area loads in psf and the seismic parameters, for Steel Beam Design. "Export hand-off (JSON)" stamps the same payload and downloads it; it does not publish. The builder only reads `S` and the existing `solve()` result `R`; it refuses to send while `R.err` is non-empty.
- **Mapping:**

| HANDOFF field | ASCE7-16 source (sender) | Steel Beam target (receiver) |
|---|---|---|
| `areaLoads.D` | `S.DLroof` (roof dead load input, psf, horizontal projection) | uniform load, case DL (default), w = D·TW/1000 |
| `areaLoads.L` | not computed → `null` | row disabled ("not provided") |
| `areaLoads.Lr` | `S.LrRoof` (roof live input, psf) | uniform load, case LR (created if missing), w = Lr·TW/1000 |
| `areaLoads.S` | `R.snow.balanced` (design balanced roof snow, psf) | uniform load, case SL, w = S·TW/1000 |
| `areaLoads.W.roofUplift` | most negative MWFRS roof pressure, all directions/zones/±GCpi (dashboard envelope) | uniform load, case WL, w = p·TW/1000 (negative = upward) — default wind choice |
| `areaLoads.W.roofDown` | most positive MWFRS roof pressure | same, if chosen |
| `areaLoads.W.wall` | larger of abs(windward wall at h) and abs(most negative leeward/side wall) | same, applied as + (beam load plane), if chosen |
| `areaLoads.W.wallPressure` / `wallSuction` | windward wall at h (max of ±GCpi) / most negative leeward or side wall | same, sign as published, if chosen |
| `areaLoads.R` | not computed → `null` | not imported |
| `seismic.SDS, SD1, SDC` | `R.seis.SDS`, `.SD1`, `.SDC` (`null` if no tabulated Fa/Fv) | shown in the dialog, not imported |
| `seismic.Ie` | `R.site.Ie` | shown, not imported |
| `info.snow` (unbalanced, drift) | `R.snow.unbal`, `R.snow.driftGov` | warning in the dialog only; not imported |

- **Governing provision:** none changed. Values are read from the existing calculation (ASCE 7-16 Sec. 7.3/7.4 snow, Ch. 27 Part 1 MWFRS wind, Sec. 11.4/11.6 seismic) exactly as the dashboard shows them. Spec: HANDOFF.md §4.7 (updated in the same PR) and §5.
- **Before / After** (exact; each anchor occurs once):
  1. Buttons.
     - Before:
  ```html
      <button class="btn" id="xlbtn" onclick="doExcel()">Excel calculation</button>
    </div>
  ```
     - After:
  ```html
      <button class="btn" id="xlbtn" onclick="doExcel()">Excel calculation</button>
      <button class="btn" type="button" onclick="bxSendBuildingLoads()" title="Publish the nominal area loads (psf) and seismic parameters for Steel Beam Design (HANDOFF.md, channel buildingLoads)">Send to other tools</button>
      <button class="btn" type="button" onclick="bxExportBuildingLoads()" title="Save the same hand-off as a JSON file">Export hand-off (JSON)</button>
    </div>
  ```
  2. New script, inserted between the shared-project-info `</script>` and `</body>` (BridgeXfer v1 is already in this file from Step 1 and is reused, not pasted again):
  ```html
<script>
/* Building-load hand-off (HANDOFF.md §4.7, channel buildingLoads): "Send to other tools" / "Export hand-off (JSON)".
   Reads the results already computed by solve() (R) and the inputs (S). Nothing here changes a calculation. */
(function(){
  var PRODUCER="ASCE 7-16 Building Load Generator", FILE="ASCE7-16 Load Generator.html";
  function r2(v){ return Math.round(v*100)/100; }
  function fin(v){ return (typeof v==="number" && isFinite(v)) ? v : null; }
  /* most negative and most positive of a list of {p, tag} */
  function env(list){
    var lo=null, hi=null;
    list.forEach(function(o){ if(fin(o.p)===null) return;
      if(!lo || o.p<lo.p) lo=o; if(!hi || o.p>hi.p) hi=o; });
    return { lo:lo, hi:hi };
  }
  window.bxBuildingLoadsPayload=function(){
    if(!R || (R.err && R.err.length) || !R.snow || !R.wind || !R.geom || !R.site)
      return { error:"The calculation is blocked or incomplete, so there is nothing to send. Clear the blocking errors first." };
    var g=R.geom, sn=R.snow, notes=[];
    /* ---- roof wind: the same envelope the dashboard shows (Wind Pressure Envelope by Direction) ---- */
    var roof=[], wallP=[], wallS=[];
    if(g.free){
      if(R.free){
        R.free.cases.forEach(function(f){
          roof.push({p:f.pW, tag:"free roof (Fig. 27.3-4/5) case "+f.name+", windward half"});
          roof.push({p:f.pL, tag:"free roof (Fig. 27.3-4/5) case "+f.name+", leeward half"}); });
        R.free.longCases.forEach(function(f){
          roof.push({p:f.p, tag:"free roof (Fig. 27.3-7) case "+f.name+", "+f.band+" from the windward edge"}); });
      }
    } else {
      R.cases.forEach(function(c){
        (c.roofRows||[]).forEach(function(r){
          roof.push({p:r.pPos, tag:"MWFRS roof, wind "+c.id+", "+r.label+", +GCpi"});
          roof.push({p:r.pNeg, tag:"MWFRS roof, wind "+c.id+", "+r.label+", −GCpi"});
          if(r.pMaxPos!==undefined){
            roof.push({p:r.pMaxPos, tag:"MWFRS roof, wind "+c.id+", "+r.label+" (alternate Cp = −0.18), +GCpi"});
            roof.push({p:r.pMaxNeg, tag:"MWFRS roof, wind "+c.id+", "+r.label+" (alternate Cp = −0.18), −GCpi"});
          }
        });
        var ww=c.wwTable[c.wwTable.length-1];
        wallP.push({p:ww.pPos, tag:"MWFRS windward wall at z = "+r2(ww.z)+" ft, wind "+c.id+", +GCpi"});
        wallP.push({p:ww.pNeg, tag:"MWFRS windward wall at z = "+r2(ww.z)+" ft, wind "+c.id+", −GCpi"});
        wallS.push({p:c.pLW.pPos, tag:"MWFRS leeward wall, wind "+c.id+", +GCpi"});
        wallS.push({p:c.pLW.pNeg, tag:"MWFRS leeward wall, wind "+c.id+", −GCpi"});
        wallS.push({p:c.pSide.pPos, tag:"MWFRS side wall, wind "+c.id+", +GCpi"});
        wallS.push({p:c.pSide.pNeg, tag:"MWFRS side wall, wind "+c.id+", −GCpi"});
      });
    }
    var re=env(roof), we=env(wallP), se=env(wallS);
    var W={ roofUplift:re.lo?re.lo.p:null, roofDown:re.hi?re.hi.p:null,
            wall:null, wallPressure:we.hi?we.hi.p:null, wallSuction:se.lo?se.lo.p:null,
            basis:{ roofUplift:re.lo?re.lo.tag:"", roofDown:re.hi?re.hi.tag:"",
                    wallPressure:we.hi?we.hi.tag:"", wallSuction:se.lo?se.lo.tag:"" } };
    if(W.wallPressure!==null || W.wallSuction!==null){
      var a=Math.abs(W.wallPressure||0), b=Math.abs(W.wallSuction||0);
      W.wall=Math.max(a,b); W.basis.wall=(a>=b)?W.basis.wallPressure:W.basis.wallSuction;
    }
    /* ---- snow: design balanced roof snow; unbalanced and drift are information only ---- */
    var info={ snow:{ pfDes:fin(sn.pfDes), ps:fin(sn.ps), balanced:fin(sn.balanced),
      unbalanced: sn.unbal && sn.unbal.applies ? { windward:fin(sn.unbal.windward), leewardUniform:fin(sn.unbal.leewardUniform),
        leewardPeak:fin(sn.unbal.leewardPeak), surchargeLength:fin(sn.unbal.surchargeLen) } : null,
      drift: sn.driftGov ? { location:String(sn.driftGov.label||("drift "+sn.driftGov.idx)), peak:fin(sn.driftGov.pTotal),
        surcharge:fin(sn.driftGov.pd), width:fin(sn.driftGov.w) } : null },
      roof:{ type:S.roofType, slopeDeg:fin(g.theta) }, qh:fin(R.wind.qh.q), G:R.wind.G, GCpi:R.enc&&R.enc.gcpi?R.enc.gcpi.p:null,
      enclosure:R.enc?R.enc.cls:"" };
    var q=R.seis||{}, hasSeis=(q.Fa!==null && q.Fa!==undefined);
    var payload={ _schema:"bridge-building-loads", schemaVersion:1, code:"ASCE 7-16",
      project:{ name:(document.getElementById("tb_project")||{}).value||"", bridgeId:"" },
      units:{ pressure:"psf", seismic:"SDS and SD1 in g; Ie dimensionless; SDC a letter", length:"ft", angle:"deg" },
      factored:false,
      signConvention:"Wind: positive acts toward (into) the surface, negative away from it (suction). On a roof, positive is downward and negative is uplift. D, Lr and S act downward on the horizontal projection of the roof.",
      areaLoads:{ D:fin(S.DLroof), L:null, Lr:fin(S.LrRoof), S:fin(sn.balanced), W:W, R:null },
      seismic:{ SDS:hasSeis?fin(q.SDS):null, SD1:hasSeis?fin(q.SD1):null, SDC:hasSeis?q.SDC:null, Ie:fin(R.site.Ie) },
      info:info,
      notes:notes };
    var p=BridgeXfer.sharedProject(); if(p && (p.name||p.bridgeId) && !payload.project.name) payload.project=p;
    notes.push("All values are nominal (unfactored) ASCE 7-16 area loads in psf. Apply the load factors and combinations of the receiving tool.");
    notes.push("D is the roof dead load entered in this tool (on the horizontal projection) and Lr the roof live load entered here; they are inputs, not computed. L (floor live) and R (rain) are not computed by this tool and are sent as null.");
    notes.push("S = "+r2(sn.balanced)+" psf is the design balanced roof snow load (Sec. 7.3/7.4, including the Sec. 7.3.4 minimum and the Sec. 7.10 rain-on-snow surcharge where they apply). Unbalanced snow"+
      (info.snow.unbalanced?" (windward "+r2(info.snow.unbalanced.windward)+" psf, leeward peak "+r2(info.snow.unbalanced.leewardPeak!==null?info.snow.unbalanced.leewardPeak:info.snow.unbalanced.leewardUniform)+" psf)":" (not required here)")+
      " and drift are NOT included in S.");
    if(info.snow.drift) notes.push("Information only, not included in S: governing drift at "+info.snow.drift.location+", peak "+r2(info.snow.drift.peak)+" psf (surcharge "+r2(info.snow.drift.surcharge)+" psf over "+r2(info.snow.drift.width)+" ft). Apply it separately where the member lies in the drift.");
    notes.push("Wind pressures are MWFRS pressures (Ch. 27 Part 1, directional procedure), q_h = "+r2(info.qh)+" psf, G = "+info.G+(info.GCpi!==null?", GCpi = ±"+info.GCpi:"")+". Components and cladding pressures (Ch. 30) are NOT computed by this tool and usually govern purlins, girts and roof or wall beams with small tributary areas; check them separately.");
    if(W.roofUplift!==null) notes.push("roofUplift = "+r2(W.roofUplift)+" psf: most negative roof pressure of all MWFRS cases and zones ("+W.basis.roofUplift+").");
    if(W.roofDown!==null) notes.push("roofDown = "+r2(W.roofDown)+" psf: most positive roof pressure of all MWFRS cases and zones ("+W.basis.roofDown+")"+(W.roofDown<=0?"; no case gives a net downward pressure, so this is the least uplift.":"."));
    if(W.wall!==null) notes.push("wall = "+r2(W.wall)+" psf: larger magnitude of the windward wall pressure at the mean roof height ("+r2(W.wallPressure)+" psf) and the most negative leeward or side wall pressure ("+r2(W.wallSuction)+" psf). Basis: "+W.basis.wall+".");
    else notes.push("No wall pressures: the building is modelled as an open canopy (free roof).");
    if(info.roof.slopeDeg>0.01) notes.push("Roof slope "+r2(info.roof.slopeDeg)+"°: wind pressures act normal to the roof surface; snow, D and Lr act on the horizontal projection.");
    if(!hasSeis) notes.push("SDS, SD1 and SDC are null: "+((q.ssReason||[]).join(" ")||"no tabulated site coefficient."));
    var blk=(R.xchecks||[]).filter(function(c){ return c.sev==="err"; }).map(function(c){ return c.name+": "+c.msg; })
      .concat((R.checks||[]).filter(function(c){ return c.state==="err"; }).map(function(c){ return c.name+": "+c.detail; }));
    if(blk.length) notes.push("The sender's status register shows Blocked items; resolve them before relying on these loads: "+blk.join(" | "));
    return { ok:true, payload:payload };
  };
  window.bxSendBuildingLoads=function(){
    var b=bxBuildingLoadsPayload(); if(!b.ok){ alert(b.error); return; }
    var r=BridgeXfer.publish("buildingLoads", b.payload, PRODUCER, FILE);
    if(!r.ok){ alert(r.error); return; }
    var a=r.payload.areaLoads;
    function f(v){ return v===null||v===undefined ? "n/a" : (typeof v==="number" ? String(r2(v)) : String(v)); }
    alert("Building loads sent (nominal, psf):\n  D = "+f(a.D)+", Lr = "+f(a.Lr)+", S = "+f(a.S)+
      "\n  W roof uplift = "+f(a.W.roofUplift)+", roof down = "+f(a.W.roofDown)+", wall = "+f(a.W.wall)+
      "\n  SDS = "+f(r.payload.seismic.SDS)+", SD1 = "+f(r.payload.seismic.SD1)+", SDC = "+f(r.payload.seismic.SDC)+", Ie = "+f(r.payload.seismic.Ie)+
      "\n\nOpen Steel Beam Design and click \"Pull from ASCE 7-16\".");
  };
  window.bxExportBuildingLoads=function(){
    var b=bxBuildingLoadsPayload(); if(!b.ok){ alert(b.error); return; }
    var p=b.payload;   /* stamped here, not published: the file export does not change what other tools see */
    p.producer=PRODUCER; p.producerFile=FILE; p.producedAt=new Date().toISOString();
    var e=BridgeXfer.exportFile("buildingLoads", p); if(!e.ok) alert(e.error);
  };
})();
</script>
  ```
- **Saved data:** no existing key or format changed (`asce7bldg.projects`, `asce7bldg.autosave` untouched). New keys are only the HANDOFF channel keys `bridgeSuite.v1.buildingLoads` and `bridgeSuite.v1.buildingLoads.updatedAt`, written on "Send to other tools".
- **Check case:** default project (Melrose MA, Risk II, 120 × 50 ft flat roof, h = 36 ft, Exp. C). Sent: D = 15, Lr = 20, S = 30 psf; W.roofUplift = −34.43 psf (wind +Y, zone 0 to h/2, +GCpi); roofDown = +0.85; wall = 27.05 (windward at h, −GCpi); wallSuction = −24.38; SDS = 0.3094 g, SD1 = 0.1104 g, SDC B, Ie = 1.0. Hand check of roofUplift: q_h = 0.00256·K_z·K_zt·K_d·K_e·V² = 0.00256 × 1.0209 × 1.0 × 0.85 × 1.0 × 119² = 31.45 psf; wind +Y: L = 50 ft, h/L = 36/50 = 0.72, Cp = −0.9 + (0.72 − 0.5)/0.5 × (−1.3 + 0.9) = −1.076 (Fig. 27.3-1, parallel, 0 to h/2); p = q_h·G·Cp − q_i·GCpi = 31.45 × 0.85 × (−1.076) − 31.45 × 0.18 = −28.77 − 5.66 = **−34.43 psf**.
- **How verified:** every plain inline script passes `node --check`; jsdom run of the real page: `solve()` output identical to origin/main (JSON of `R`); `bxBuildingLoadsPayload()` checked against `R` for the default project, a 6:12 gable with a lower-roof drift (unbalanced and drift sent under `info.snow` only), an open canopy (wall fields `null`), Site Class F (seismic `null`) and a blocked calculation (refused). End-to-end Send → Steel Beam Pull test, see the Steel Beam fix log C1.
- **Other copies of this code:** none. BridgeXfer v1 (unchanged) is also in: ACI Rebar Development Length.html, Concrete Beam Capacity.html, Steel Beam Design - AISC 15th.html, Shear and Moment Diagrams.html, and the other Step 1 tools.

## Open items (recorded 2026-10-04; status after the 2026-10-12 sweep: see "Earlier open items: status after this PR" below)
- O1. Unbalanced snow (Sec. 7.6.1) uses `W` with no lower bound on lu, while drifts use `max(lu, 25 ft)` (`figHd`). Fig. 7.6-1 / Sec. 7.6.1 text should be checked for whether a 20 ft minimum applies to the unbalanced hd. — Not changed: the edition text was not available to confirm. — Engineer to confirm the floor (if any) for the unbalanced drift and for `figHd`.
- O2. Hurricane-prone region test: `hurricaneProne = (S.jur==="MA") || (site.V>115)`. It treats all of Massachusetts as hurricane-prone and uses the risk-category wind speed rather than the Risk Category II speed. The Risk Category I exemption for glazing protection is also unverified. — Needs 780 CMR / ASCE 7-16 Sec. 26.2 / 26.12.3 confirmation for MA. — Engineer decision.
- O3. ASD display strings other than ASD-9: the 780 CMR "⅔ × LRFD" table string omits the L term (display only). Not changed.
- O4. Partially enclosed buildings: Ri (Sec. 26.13.1.1) not applied (conservative) and qi = qh (unconservative only if an opening is above h). Not in this task.
- O5. Blank inputs read as 0: topoLh = 0 gives K2 = 0 → Kzt = 1 silently; TL = 0 sends Cs to CsMin silently. Not in this task.
- O6. The tool has no rain load R; LRFD-3W is labelled "(Lr or S)" like the other rows.
- O7. Ch. 29 "Hexagonal or octagonal" is one Fig. 29.4-1 row, now Kd = 1.00. If hexagonal members are common, the row could be split into two (Kd 0.95 / 1.00) with a label migration. — Engineer to decide.
- O8. Adjacent-structure windward drift: applied only when the Sec. 7.7.2 separation test (s < 20 ft and s < 6h) is met, and not truncated at the lower-roof edge (conservative). Confirm this reading of Sec. 7.7.2.

## 2026-10-12 — PR: claude/sweep-asce7 (open-item sweep; PR #162: https://github.com/mlococo88/All-Structural/pull/162)

Engineer's instruction (2026-10-12): work through every open item, use best judgment, and list what needs the engineer. Basis: ASCE/SEI 7-16 (the edition this tool implements), with 780 CMR 10th Ed. where the tool already applies it. Provisions I could not confirm against the printed standard are marked **verify**. Line numbers are approximate (after the fix). New strings use `\uXXXX` escapes like the rest of the file.

### W1. Blank or zero inputs that silently change a result now block the calculation   [bug fix] [results change only for blank/zero inputs, which are now refused] (open item O5)
- **Where:** `solve()`, end of the function (≈ line 1306), anchor: the line `if(S.Lx<=0||S.Ly<=0||g.h<=0) R.err.push(`; `doExcel()` (≈ line 5427), anchor `function doExcel(){`.
- **Problem:** `num()` stores a blank number box as 0 (`i.value===""?0:parseFloat(i.value)`). With a topographic feature selected, L_h = 0 gave K₂ = 0 and K_zt = 1.0, and H = 0 gave K₁ = 0 and K_zt = 1.0, both with only a "condition not met" note. T_L = 0 made Eq. 12.8-4 return C_s,max = 0, so C_s fell to C_s,min (unconservative, silently). h_n = 0, W = 0, ρ = 0 and an override G = 0 likewise gave a period of zero, V = 0, E = 0 or zero wind with no warning. The Excel export ran even when the calculation was blocked.
- **Governing provision:** ASCE 7-16 Fig. 26.8-1 (H, L_h); Sec. 26.11 (G); Sec. 12.8.2.1 (h_n); Fig. 22-14 to 22-17 (T_L); Sec. 12.7.2 (W); Sec. 12.3.4 (ρ = 1.0 or 1.3).
- **Before:**
  ```js
  if(S.Lx<=0||S.Ly<=0||g.h<=0) R.err.push("Building plan dimensions and height must all be greater than zero.");
  if(g.h>60) R.warn.push(
  ```
  ```js
  function doExcel(){
    const btn=document.getElementById("xlbtn");
  ```
- **After:**
  ```js
  if(S.Lx<=0||S.Ly<=0||g.h<=0) R.err.push("Building plan dimensions and height must all be greater than zero.");
  /* A blank number box reads as 0 (num()). For these inputs a zero would silently change a result
     (K_zt to 1.0, C_s to its floor, V to 0, E or the wind to 0), so it blocks the calculation. */
  if(S.topoType!=="None" && !(S.topoH>0 && S.topoLh>0))
    R.err.push("Topography: the feature height H and the upwind distance Lₕ must both be greater than zero (Fig. 26.8-1). A blank entry reads as zero and would silently give Kᴢₜ = 1.0. Enter both values, or set the topographic feature to None.");
  if(S.Goverride && !(S.Gval>0))
    R.err.push("The gust-effect factor override G must be greater than zero (Sec. 26.11). Enter G, or clear the override.");
  if(sq.Fa!==null){
    if(!(S.hn>0)) R.err.push("Seismic: the structural height hₙ must be greater than zero (Sec. 12.8.2.1).");
    if(!(S.TL>0)) R.err.push("Seismic: the long-period transition period Tʟ must be greater than zero (Fig. 22-14 to 22-17). A blank entry reads as zero and would silently send Cₛ to its lower limit.");
    if(!(S.seisW>0)) R.err.push("Seismic: the effective seismic weight W must be greater than zero (Sec. 12.7.2).");
    if(!(S.rho>=1.0)) R.err.push("Seismic: the redundancy factor ρ must be at least 1.0 (Sec. 12.3.4 gives 1.0 or 1.3).");
  }
  if(g.h>60) R.warn.push(
  ```
  ```js
  function doExcel(){
    if(R && R.err && R.err.length){ alert("The calculation is blocked; resolve these first:\n\n"+R.err.join("\n")); return; }
    const btn=document.getElementById("xlbtn");
  ```
  The seismic checks apply only when the seismic calculation runs (`sq.Fa!==null`); with Site Class F (no tabulated coefficients) a blank T_L is not an error. A blocked calculation already shows "Blocking Errors" on the dashboard and "Calculation Blocked" on every other tab (existing `render()`), and the hand-off sender already refuses to send.
- **Check case:** default project (Melrose, Site D, steel not detailed for seismic, R = 3, W = 1,200 k), T_L box cleared.
  - Before: T_L = 0 < T → C_s,max = S_D1·T_L/(T²·R/I_e) = 0 → C_s = C_s,min = max(0.044 × 0.3094 × 1.0, 0.01) = 0.01361; V = 16.34 k (instead of C_s = 0.1031, V = 123.74 k).
  - After: "Seismic: the long-period transition period T_L must be greater than zero ..." blocking error; no results, no Excel, no hand-off.
  - Topography 2D escarpment, H = 50 ft, L_h cleared: before K_zt = 1.0 with the "H/L_h = 0.000 is less than 0.2" note; after a blocking error.
- **How verified:** jsdom, main vs branch, 24 states (`R` JSON, rendered text of every tab, `snapshot()` and the hand-off payload): the blank-input states differ only by the new `R.err` entry (and the refused hand-off); every other state is identical apart from the items below. `doExcel()` with T_L = 0 shows the alert and builds no workbook.
- **Other copies of this code:** none known.

### W2. Unbalanced snow: l_u = W not taken less than 25 ft in Fig. 7.6-1   [calc change] [**MORE conservative**, only where W < 25 ft] (open item O1)
- **Where:** `solve()`, Sec. 7.6.1 block (≈ line 630), anchor `ub.sqrtS=Math.sqrt(ub.S);`; `renderSnow` unbalanced panel (≈ lines 2269–2276), anchors `"Fig. 7.6-1 with lᵤ = W"` and `"h_d = 0.43\\,("+R2(ub.W)+")`; User Manual Part 6 text (≈ line 4055), anchor `and h<sub>d</sub> from Fig. 7.6-1 using l<sub>u</sub> = W.`; Excel `out("hd","Drift height"` (≈ line 5121).
- **Problem:** the unbalanced drift height used h_d from Fig. 7.6-1 with l_u = W and no lower bound, while every drift in this tool uses `figHd`, which takes l_u not less than 25 ft. For W < 25 ft (gable roofs up to 50 ft wide, not using the W ≤ 20 ft simply-supported exception) the unbalanced surcharge was smaller than the same roof's drift basis.
- **Decision:** the inventory asked the engineer to confirm whether ASCE 7-16 puts a floor on l_u for Sec. 7.6.1. Without the printed text I applied the tool's existing 25 ft drift floor, because it is the conservative choice and makes the tool consistent with itself. **Verify:** if ASCE 7-16 Sec. 7.6.1 / Fig. 7.6-1 has no minimum for the unbalanced case (or a 20 ft minimum), the floor can be removed (or set to 20) on the lines listed above; see "Needs engineer".
- **Governing provision:** ASCE 7-16 Sec. 7.6.1 (h_d from Fig. 7.6-1 with l_u = W) and Fig. 7.6-1 (h_d = 0.43·l_u^(1/3)·(p_g + 10)^(1/4) − 1.5); the 25 ft floor is the one this tool already applies under Sec. 7.7.1 / 7.8 (**verify** the edition text for both).
- **Before:**
  ```js
      ub.hd=Math.max(0,0.43*Math.pow(ub.W,1/3)*Math.pow(sn.pg+10,0.25)-1.5);
  ```
  ```js
            ["h<sub>d</sub>","Drift height",R2(ub.hd)+" ft","Fig. 7.6-1 with lᵤ = W"]]);
  ```
  ```js
      "h_d = 0.43\\,("+R2(ub.W)+")^{1/3}\\,("+R2(sn.pg)+"+10)^{1/4} - 1.5","h_d = "+R2(ub.hd)+"\\ \\text{ft}");
  ```
  ```
  `+K("\\gamma = 0.13 p_g + 14 \\le 30\\ \\mathrm{pcf}")+` and h<sub>d</sub> from Fig. 7.6-1 using l<sub>u</sub> = W.
  ```
  ```js
      {formula:"MAX(0,0.43*"+A("Wrun")+"^(1/3)*("+A("pg")+"+10)^0.25-1.5)",result:sn.unbal.hd},NF.f3,"Fig. 7.6-1");
  ```
- **After:**
  ```js
      /* Fig. 7.6-1 with l_u = W, taken as not less than 25 ft: the same l_u floor this tool applies to every
         drift (figHd below). Conservative where W < 25 ft; the ASCE 7-16 Sec. 7.6.1 / Fig. 7.6-1 floor is to be verified. */
      ub.luUsed=Math.max(ub.W,25);
      ub.hd=Math.max(0,0.43*Math.pow(ub.luUsed,1/3)*Math.pow(sn.pg+10,0.25)-1.5);
  ```
  ```js
            ["h<sub>d</sub>","Drift height",R2(ub.hd)+" ft","Fig. 7.6-1 with lᵤ = W, not less than 25 ft"]]);
  ```
  ```js
      "h_d = 0.43\\,("+R2(ub.luUsed)+")^{1/3}\\,("+R2(sn.pg)+"+10)^{1/4} - 1.5","h_d = "+R2(ub.hd)+"\\ \\text{ft}");
    if(ub.W<25) note(b,"W = "+R2(ub.W)+" ft is less than 25 ft, so lᵤ = 25 ft is used in Fig. 7.6-1, the same minimum fetch this tool applies to every drift calculation (conservative).","k");
  ```
  ```
  `+K("\\gamma = 0.13 p_g + 14 \\le 30\\ \\mathrm{pcf}")+` and h<sub>d</sub> from Fig. 7.6-1 using l<sub>u</sub> = W, not taken less than 25 ft (the same floor as the drifts; see 7.3 below).
  ```
  ```js
      {formula:"MAX(0,0.43*MAX("+A("Wrun")+",25)^(1/3)*("+A("pg")+"+10)^0.25-1.5)",result:sn.unbal.hd},NF.f3,"Fig. 7.6-1, l_u = W not less than 25 ft");
  ```
- **Check case:** Melrose defaults (p_g = 40 psf, p_s = 28.0 psf, γ = 0.13·40 + 14 = 19.2 pcf, D = 15 psf, L_r = 20 psf), gable 6:12 (S = 2, √S = 1.4142), 120 × 30 ft, ridge along X, so W = 15 ft.
  - Before: h_d = 0.43·15^(1/3)·50^(1/4) − 1.5 = 0.43 × 2.4662 × 2.6591 − 1.5 = 1.320 ft; p_sur = 1.320 × 19.2/1.4142 = 17.92 psf over 8 × 1.320 × 1.4142/3 = 4.98 ft; leeward peak 28.0 + 17.92 = **45.92 psf**. LRFD-3 net roof max 1.2·15 + 1.6·45.92 = 91.47 psf; governing gravity LRFD-3W 95.22 psf.
  - After: l_u = 25 ft; h_d = 0.43 × 2.9240 × 2.6591 − 1.5 = 1.843 ft; p_sur = 1.843 × 19.2/1.4142 = 25.03 psf over 6.95 ft; leeward peak **53.03 psf** (+15.5%). LRFD-3 102.84 psf; governing LRFD-3W 106.59 psf.
  - W = 22 ft, 4:12: leeward peak 46.89 → 48.43 psf. W ≥ 25 ft: unchanged. W ≤ 20 ft with the simply-supported exception: the load I_s·p_g is unchanged (only the displayed h_d changes).
- **Hand-off:** `info.snow.unbalanced` (information only; the receiver does not import it) carries the new leeward peak and surcharge length, and the matching note text changes; no other field changes.
- **How verified:** jsdom main vs branch (the gable cases above; hip W = 40 ft unchanged); Excel workbook built with ExcelJS 4.4.0 in node: cell formula `MAX(0,0.43*MAX(I66,25)^(1/3)*(I51+10)^0.25-1.5)`, cached 1.8434.
- **Other copies of this code:** none known.

### W3. Hurricane-prone test uses the Risk Category II speed   [calc change with no result change] [neutral] (open item O2, part)
- **Where:** `solve()` wind-borne debris block (≈ line 552), anchor `dbr.hurricaneProne =`; `renderEncl` debris table (≈ line 2131), anchor `[{v:"Hurricane-prone region`.
- **Problem:** `hurricaneProne = (S.jur==="MA") || (site.V>115)` treated all of Massachusetts as hurricane-prone and, for manual entry, used the Risk Category speed rather than the Risk Category II speed that Sec. 26.2 names. The screen said "Massachusetts is on the Atlantic coast".
- **Governing provision:** ASCE 7-16 Sec. 26.2, "Hurricane-prone regions" (Atlantic and Gulf of Mexico coasts where V for Risk Category II > 115 mph) and "Wind-borne debris regions"; Sec. 26.12.3.
- **Before:**
  ```js
  dbr.hurricaneProne = (S.jur==="MA") || (site.V>115);
  ```
  ```js
    [{v:"Hurricane-prone region"},{v:S.jur==="MA"?"Massachusetts is on the Atlantic coast":"V = "+R2(R.site.V)+" mph"},{v:YN(d.hurricaneProne)}],
    [{v:"Wind speed on the governing basis"},{v:"Risk Category "+d.Vbasis+" map value"},{v:R2(d.Vdbr)+" mph"}],
  ```
- **After:**
  ```js
  /* Sec. 26.2: hurricane-prone = Atlantic and Gulf coasts where the Risk Category II basic wind speed exceeds 115 mph.
     Massachusetts: the community's tabulated Risk Category II speed. Manual entry: only the speed entered (the
     Risk Category speed) is known, which is equal to or higher than the Risk Category II speed for RC II to IV. */
  const dbrTown = (S.jur==="MA") ? MA_TOWNS.find(r=>r[0]===S.town) : null;
  dbr.Vii = dbrTown ? dbrTown[4] : null;
  dbr.hurricaneProne = dbrTown ? (dbr.Vii>115) : (site.V>115);
  ```
  ```js
    [{v:"Hurricane-prone region: Atlantic coast, Risk Category II V > 115 mph"},{v:d.Vii!==null?"Risk Category II map value "+R2(d.Vii)+" > 115":"V = "+R2(R.site.V)+" mph as entered > 115"},{v:YN(d.hurricaneProne)}],
    [{v:"Wind speed on the governing basis"},{v:d.Vii!==null?"Risk Category "+d.Vbasis+" map value":"speed entered (Risk Category "+S.risk+")"},{v:R2(d.Vdbr)+" mph"}],
  ```
  plus, right after that table (anchor `  ]);` followed by `  if(d.inRegion){` in `renderEncl`):
  ```js
    if(d.Vii===null) note(b,"Manual hazard entry: only the wind speed entered for Risk Category "+S.risk+" is known, so it is used for both tests above. "+
      "For Risk Category III and IV it is higher than the Risk Category II (or III) speed the code calls for, so the tests err on the side of "+
      "placing the site in the region. Confirm that the site is on the Atlantic or Gulf of Mexico coast, or set the region by override.","k");
  ```
- **Why no result changes:** the debris region also needs V ≥ 130 mph (coastal) or ≥ 140 mph on the Risk Category II (III for RC IV) basis. Any Massachusetts community that reaches 130 mph on that basis has a Risk Category II speed above 115 mph, so the stricter hurricane-prone test never removes a site from the region. 113 of the 351 communities are now "not hurricane-prone"; none of them was in the region before.
- **Check case:** Nantucket (V_II = 137 mph), RC III, coastal: hurricane-prone Yes (137 > 115), coastal trigger Yes → in region; same as before. Adams (V_II = 111 mph): before Yes ("Massachusetts is on the Atlantic coast"), after No; debris region No before and after (111 < 130).
- **How verified:** jsdom, every Massachusetts community × Risk Category I–IV × coastal yes/no, plus manual entry V = 100–180 mph × RC × coastal (2,896 runs, 500 ft² of glazing on wall 1): debris region, glazing counted and enclosure class identical to main in every run.
- **Not changed (needs engineer):** whether 780 CMR 10th Ed. amends the hurricane-prone or wind-borne debris definitions for Massachusetts.
- **Other copies of this code:** none known.

### W4. 780 CMR "⅔ × LRFD" ASD strings show the L term   [display] [no result change] (open item O3)
- **Where:** `renderComb`, 780 CMR ASD table (≈ line 3079), anchor `{v:(2/3*c.D).toFixed(3)+"D + "`.
- **Problem:** the combination string omitted L, so ⅔ × LRFD-4 read "0.800D + 0.333(Lr or S) + 0.667W + 0.000E" although the combination carries 1.0L × ⅔ = 0.667L. The net roof values are unaffected (L acts on the floor below).
- **Governing provision:** 780 CMR 10th Ed. 1605.1 (⅔ of the ASCE 7-16 Sec. 2.3 combinations that include W or E).
- **Before:**
  ```js
        {v:(2/3*c.D).toFixed(3)+"D + "+(2/3*c.S).toFixed(3)+(c.useLr?"(Lᵣ or S)":"S")+" + "+(2/3*c.W).toFixed(3)+"W + "+(2/3*c.E).toFixed(3)+"E"},
  ```
- **After:**
  ```js
        {v:(2/3*c.D).toFixed(3)+"D + "+(2/3*c.L).toFixed(3)+"L + "+(2/3*c.S).toFixed(3)+(c.useLr?"(Lᵣ or S)":"S")+" + "+(2/3*c.W).toFixed(3)+"W + "+(2/3*c.E).toFixed(3)+"E"},
  ```
- **Check case:** default: LRFD-4a reads "0.800D + 0.667L + 0.333(Lr or S) + 0.667W + 0.000E"; LRFD-5a "0.800D + 0.667L + 0.133S + 0.000W + 0.667E"; LRFD-3Wa, 6a, 7a show "0.000L". Net roof columns unchanged.
- **How verified:** headless Chromium screenshot of the ASD panel; jsdom text diff.
- **Other copies of this code:** none.

### W5. Rain load R: stated on the Combinations tab   [display] [no result change] (open item O6)
- **Where:** `renderComb`, panel "Basis for the Combinations" (≈ line 2996), anchor: the note ending `"load L acts on the framing below and does not appear in the roof pressure.");`.
- **Problem:** the combinations read "(Lr or S)" while Sec. 2.3.1 reads "(Lr or S or R)"; the omission of R was stated only in the User Manual scope list.
- **Decision:** the combination labels are left as they are (they are also the Excel and worked-panel labels, and "(Lr or S or R)" would suggest R is included). A warning note is added instead.
- **Before:** (no note)
- **After** (inserted after that note):
  ```js
    note(b,"Rain load R (Ch. 8) is not computed by this tool. Sec. 2.3.1 combinations 2, 3 and 4 read (Lᵣ or S or R); the "+
      "(Lᵣ or S) term below omits R. Where rain on the roof can exceed Lᵣ and S (for example a roof that relies on "+
      "secondary drainage, or one prone to ponding), evaluate R by hand and substitute it.","w");
  ```
- **Governing provision:** ASCE 7-16 Sec. 2.3.1 combinations 2–4; Ch. 8.
- **Check case:** n/a (text).
- **How verified:** headless Chromium screenshot; jsdom text diff.
- **Other copies of this code:** none.

### Earlier open items: status after this PR
- **O1:** fixed conservatively (W2); the floor value needs the printed-text check (see "Needs engineer").
- **O2:** hurricane-prone test corrected (W3, no result change). The Risk Category I exemption is kept: my reading of Sec. 26.12.3.2 is that glazing protection is required for Risk Category II, III and IV buildings only (**verify**). The 780 CMR question is under "Needs engineer".
- **O3:** fixed (W4).
- **O4, q_i part closed, not an issue:** q_i = q_h for positive internal pressure in a partially enclosed building is permitted by ASCE 7-16 Sec. 27.3.1 ("for positive internal pressure evaluation, q_i may conservatively be evaluated at height h (q_i = q_h)"; **verify** wording), and the tool takes no opening heights, so q_z at the highest opening could not be computed anyway. **R_i** (Sec. 26.13.1.1) is still not applied; that is conservative (R_i ≤ 1.0). See "Remaining open items".
- **O5:** fixed (W1).
- **O6:** addressed by a note (W5); R itself is still not computed (outside the tool's scope, as the User Manual states).
- **O7 closed, kept as is:** the combined Fig. 29.4-1 "Hexagonal or octagonal" row keeps K_d = 1.00 (5% conservative for hexagonal members). Splitting the row would add a near-duplicate row to the Fig. 29.4-1 table and a saved-label migration for a 5% gain; not done. See "Remaining open items" if wanted.
- **O8:** not changed; needs engineer (below).

### Needs engineer
1. **O1, Sec. 7.6.1 l_u floor.** Does the printed ASCE 7-16 Sec. 7.6.1 / Fig. 7.6-1 give a minimum l_u (20 ft or 25 ft) for the unbalanced drift height, and is the 25 ft floor the tool uses for drifts (Sec. 7.7.1 / 7.8) right for 7-16? Recommendation: keep 25 ft for both unless the printed text says otherwise (conservative).
2. **O2, 780 CMR.** Does 780 CMR 10th Ed. amend the hurricane-prone or wind-borne debris region definitions (or the glazing-protection requirement) for Massachusetts? Recommendation: if not amended, keep the ASCE 7-16 Sec. 26.2 test as now implemented.
3. **O8, adjacent structures, Sec. 7.7.2.** For a windward drift on a lower roof next to a separate taller structure, does it apply only when s < 20 ft and s < 6h (the tool's reading), or for any separation, truncated at the lower-roof edge? Recommendation: keep the current reading (the full untruncated drift where s < 20 ft is conservative); if the engineer reads 7.7.2 as "any separation", add the windward drift for s ≥ 20 ft truncated at the edge (it reaches the lower roof only when 4h_d > s).

### Remaining open items
- **R_i (O4):** optional Sec. 26.13.1.1 reduction for partially enclosed buildings with a single unpartitioned volume: a checkbox (default off), V_i from the geometry, A_og from the opening schedule, GC_pi × R_i on screen and in Excel. Conservative as it stands; implement only if wanted.
- **Hexagonal members (O7):** if wanted, add a separate "Hexagonal" Fig. 29.4-1 row with K_d = 0.95 and keep "Hexagonal or octagonal" (K_d = 1.00) for old projects, so no saved label changes.
- **Observed, not changed:** the unbalanced surcharge length 8h_d√S/3 is not truncated at the eave (L_sur can exceed W on low slopes). This only overstates the displayed extent of a load that cannot exist past the eave (conservative, display).

## 2026-10-18 — PR: claude/asce7-d11-report — D11: slim calculation-sheet report and §6 links (Tier 1, display only; PR #294: https://github.com/mlococo88/All-Structural/pull/294)

- **Engineer request:** AUDIT.md D11 (2026-10-14); scope decided 2026-10-18: **slim report** for this tool (inputs → worked results, no D/C section). The existing report builder (`runPrint`) is refreshed to the calculation-sheet format, not rewritten: the sections are still built by the tabs' own renderers. CLAUDE.md §6 "show the work and link to it". Format from Section Property Calculator (#290) and Gusset Plate Rating.
- **Provision:** none. No formula, factor, unit, code reference or computed result changed. No storage key, saved format or hand-off payload changed (`asce7bldg.autosave`, `asce7bldg.projects`, `S.print` keys, `bridgeSuite.v1.buildingLoads` unchanged); no input field added (the title block already has Project, Job No., Computed by, Date, Checked by, Chk. Date).

### D11-1. Print report in the calculation-sheet format
- **What changes for the user:** the output of **Print / PDF** (header button and Project tab button, both existing; dialog unchanged except three fixed "always printed" labels and its hint). **Ctrl+P without the button is unchanged:** a blank page on main and on this branch (`#report` is empty until the button builds it; everything else is hidden in print).
- **Where:** Section J, `runPrint()` replaced by the block from `/* D11 (2026-10-18): slim calculation-sheet report` to the end of `runPrint()` (just above `Section K : INIT`): new `A7_TOOL`, `a7PageCSS(tb)`, `a7ApplyPageCSS(css)`, `A7_CH`, `a7Refs(body,sel)`, `a7InputEcho(h)`. Print CSS: the two lines `#rpt-hdr{position:fixed;…}` and `#report{padding-top:0.72in}` replaced by the `.cr-*` rules (anchor `/* D11 calculation sheet (2026-10-18)`). `openPrint()`: the two disabled labels "Title block and disclaimer footer" / "Status register and governing loads" became three ("Cover with title block, references, contents and disclaimer footer", "Inputs", "Results summary: …"). To re-apply by hand, copy that block, those CSS lines and labels.
- **Before:** a fixed title-block header repeated on every page (`#rpt-hdr`), then the dashboard (its panels numbered 1–5, clashing with the section numbers), then the selected sections 1…n (panels n.k), then the disclaimer. No cover, references, contents or page numbers.
- **After:**
  - **Cover:** title, project, subject, task, "Design loads: inputs and worked results", codes (ASCE/SEI 7-16; 780 CMR 10th Ed. when the jurisdiction is MA), author and version; title block Project / Project No. (`tb_job`) / Calculated by (`tb_by`) / Date (`tb_date`) / Checked by (`tb_chk`) / Checked date (`tb_chkdate`) / Subject / Task / Site / Risk Category ("—" when blank).
  - **References** (`a7Refs`): collected from the text of the printed sections (Sec., Eq., Table, Fig. and Ch. citations, grouped by ASCE 7-16 chapter; 780 CMR 10th Ed. numbers; KaTeX and SVG text excluded), so it lists only what the printout cites. Also "Hazard data" (source as entered) for manual entry, and IBC 2021 / the legacy workbook ("edition: verify") when the User Manual is printed.
  - **Numbered contents** with links; sections: **1 Inputs** (new, always printed: the entered values as entered, five tables: site/risk/hazard, exposure/topography, geometry and roof loads, openings/glazing/enclosure, snow/wind/seismic options) → Design Basis → Enclosure → Snow → Wind: Velocity Pressure → Walls → Roof → Components (if any) → Seismic → Combinations → Captured 3-D view (if any) → **Results Summary** (the dashboard: status register, cross-tab checks, governing design values, wind envelope, advisories; always printed, moved from the front) → User Manual. Subsections n.k = the tabs' numbered panels (as before); panels get report-only ids `rpt-n-k`.
  - **No D/C lines** (the tool has none; the status register reports method status only).
  - **Print header / footer** (`a7PageCSS`, `<style id="a7-page">` filled while the report exists, emptied with the report after printing): letter, margins 0.95/0.5/0.7/0.5 in; top "Project No / Description" (subject, else task), "Computed By / Checked By", "Date / Date" (checked date); bottom "<project> (ASCE 7-16 Building Load Generator)" and "Page X of Y".
- **Panel key attribute:** `panel()`: `p.id="pnl-"+key;` → `p.id="pnl-"+key; p.dataset.k=key;` (link target; some renderers overwrite the panel id with `s-*`).

### D11-2. §6 links ("Worked in"; "see §n.k" in the report)
- **Helpers** above `/* ---------------- Dashboard ----------------` (anchor `/* D11 links (CLAUDE.md §6, 2026-10-18): a value quoted`): `a7TabName`, `a7WorkedIn(host,items)`, `a7Goto(tab,key)` (opens the tab, opens the panel, scrolls to it and flashes it, as `goto` does). CSS `.wkLink` after `@keyframes fl`.
- **New lines** (one "Worked in:" line each, `/* D11 links */`): Dashboard, Governing Design Values (enclosure and GC<sub>pi</sub> → Enclosure · Classification and Internal Pressure, or Enclosure Classification for a free roof; h → Design Basis · Building Geometry; q<sub>h</sub> → Wind: Velocity Pressure · Velocity Pressure; p<sub>f,des</sub> → Snow · Minimum Roof Snow Load, or Flat Roof Snow Load when Sec. 7.3.4 does not apply; p<sub>s</sub> → Design Snow Summary; SDC, C<sub>s</sub>, V → Seismic panels); Dashboard, Wind Pressure Envelope (each direction's walls → Wind: Walls · Wind Direction, roof → Wind: Roof · Roof, Wind Direction; free roof → Monoslope Free Roof); Combinations, Basis (W → Walls · Minimum Design Wind Load; Q<sub>E</sub> → Base Shear; S balanced → Design Snow Summary; S unbalanced → Unbalanced Snow Load).
- **Report:** each link reads "see §n.k" with an internal link; a target left out of the printout reads "see the <Tab> tab, <panel> (not in this printout)".

### Check case (default project, title block Project "Test Building", Job 26-101)
- Report: 69 letter pages (main: 60; the cover, references and contents add 3, the Inputs section 1, the larger header margin the rest; the User Manual is the last 18). §1 Inputs (1.1–1.5), §2 Design Basis, §3 Enclosure, §4 Snow (4.1–4.7), §5 Velocity Pressure (5.1–5.4), §6 Walls, §7 Roof, §8 Seismic, §9 Combinations, §10 Results Summary (10.1–10.4), §11 User Manual.
- Hand check (§5.4, Eq. 26.10-1): K<sub>h</sub> = 2.01 (36/900)<sup>2/9.5</sup> = 1.0207 (§5.3), K<sub>zt</sub> = 1.0, K<sub>d</sub> = 0.85, K<sub>e</sub> = e<sup>0</sup> = 1.0000, V = 119 mph (Melrose, RC II): q<sub>h</sub> = 0.00256 × 1.0207 × 1.0 × 0.85 × 1.0 × 119² = 0.0022211 × 14,161 = **31.45 psf**; Results Summary §10.2 "q<sub>h</sub> 31.45 psf … q<sub>h</sub>: see §5.4". Same as origin/main.

### How verified (Tier 1)
- `node tests/check-syntax.mjs "ASCE7-16 Load Generator.html"`: 10 scripts pass. No other tests exist for this tool.
- `node tests/compare.mjs --tool page --file "ASCE7-16 Load Generator.html"`: page.storage same; page.text differs only by the new "Worked in" line of the Dashboard (KaTeX is not in the kit for this URL: blocked on both sides).
- Main vs branch, headless Chromium (Playwright via `tests/lib.mjs`, KaTeX 0.16.9 from `tests/libs`, Plotly 2.35.2 from its npm package outside the repo), 5 cases: default (MA Melrose, RC II, Exp C, flat, Site D); RC IV, Exp B, gable m = 0.5, Site C, Nantucket, openings + glazing, coastal; manual hazard entry, RC III, Exp D, hip m = 0.25 ridge Y, Site E, 2D ridge topography, z<sub>g</sub> = 900 ft, fully exposed; RC I, Exp B, monoslope free roof, Site B without v<sub>s</sub>, obstructed flow; monoslope m = 0.08, Boston, Site D default, C<sub>u</sub>T<sub>a</sub>, conservative tables. In every case `R` (JSON), the text of all 11 output tabs (less the "Worked in" lines), the saved snapshot and the `bridgeSuite.v1.buildingLoads` hand-off are identical to main; building the report leaves `R` unchanged; the header/footer style and the report are emptied after printing; 0 console errors.
- Report PDFs (print media, `preferCSSPageSize`): 69 / 73 / 81 / 55 / 69 pages; every internal link resolves (85 / 85 / 87 / 64 / 85); 0 KaTeX errors; pages looked at (cover, references and contents, Inputs, Velocity Pressure, Combinations, Results Summary).
- In the app: all 54 "Worked in" links (default, free roof, gable) open the right tab with the target panel open, in view and flashed.
- **Other copies:** none (tool-specific).

### Open items (noticed, not changed)
- **User Manual cites "tornado (Ch. 32)"** (Part 1, scope list): ASCE 7-16 has no Ch. 32; tornado loads are Ch. 32 of ASCE 7-22. The references table flags it ("verify"). Change the manual wording to "tornado (not in ASCE 7-16; Ch. 32 of ASCE 7-22)"? Text only, no result.
- **Duplicate panel key `o-rf0`** on the Wind: Roof tab ("Roof Procedure Selected" and "Roof, Wind Direction +X" share it, so their collapse state and DOM id are shared). Display only; the links target the later one. Rename the per-direction keys (`"o-rfd"+i`) if wanted (would reset saved collapse state of those panels only).
- **p<sub>f,des</sub> when Sec. 7.3.4 does not apply** (θ ≥ 15°): the solver sets p<sub>f,des</sub> = p<sub>f</sub> (`sn.pfDes=sn.minApplies?Math.max(sn.pf,sn.pmGov):sn.pf`), so the link points to Flat Roof Snow Load, where p<sub>f</sub> is worked; the Minimum Roof Snow Load panel only says the minimum does not apply. The 780 CMR tabulated minimum is then not applied either; confirm that is intended (no change made).
- **Report length:** default 69 pages (was 60); the User Manual appendix (ticked by default) is 18 of them.

## 2026-10-18 — D11 follow-ups (engineer's decisions)

Display/defaults only; no computed result changes (`R` identical to main for default, Gable 0.5 and Gable 0.25 cases, checked headless).

1. **User Manual, scope list (Section H):** removed the tornado mention. ASCE 7-16 has no Ch. 32 (tornado loads are Ch. 32 of ASCE 7-22).
   - Before: `<li><b>Floor live load L, rain load R, ice, flood, and tornado (Ch. 32).</b> Not addressed.`
   - After: `<li><b>Floor live load L, rain load R, ice and flood.</b> Not addressed.`
   - Also removed the now-unused `32:` entry from the chapter-title map used by `a7Refs`.
2. **Snow, Minimum Roof Snow Load panel (`o-sn2`):** behaviour is unchanged. The 780 CMR Table 1604.11 note 1 minimum still applies only when θ < 15°, like ASCE 7-16 Sec. 7.3.4 (engineer's decision). When θ ≥ 15° and the community has a tabulated minimum, the note now says so.
   - Before: `"…is 15° or steeper, so the Sec. 7.3.4 minimum does not apply."`
   - After: the same sentence, plus `"The 780 CMR Table 1604.11 note 1 minimum flat roof snow load (X psf) is treated the same way and is not applied at this slope (engineer's decision 2026-10-18)."`
   - Check: Melrose, Gable 0.5 (θ = 26.57°) shows the note with 30.00 psf; p_f,des = p_f, unchanged.
3. **Print dialog default (`printSel`):** the User Manual is now unticked by default.
   - Before: `S.print[s.k]=true;`
   - After: `S.print[s.k]=(s.k!=="man");`
   - Only applies when no print selection has been saved; saved choices are kept.


## 2026-11-01 — PR: claude/rpt-asce7 — Report output tab in the shared report viewer (A7RP; slim report by topic; display only, no calculation change) (PR #559: https://github.com/mlococo88/All-Structural/pull/559)

Line numbers are approximate; search for the anchor text. Every code site is tagged `A7RP`.

### A7RP. "Report" output tab (shared/report.js, shared/steps.js)   [display only]
- **Engineer request (2026-11-01, report rollout plan):** a slim report grouped by topic in the shared viewer: navigation tree, §n.m, search, collapse / expand, see-links, links to the tool's tabs, and print with a title block (no owner cell), running header and page numbers.
- **Coordinator decisions recorded:**
  - The D11 "Print / PDF" (`openPrint` / `runPrint`) is unchanged.
  - Step values are values of `R` (`R.snow`, `R.wind`, `R.enc`, `R.site`, `R.seis`, `R.geom`, `R.checks`). Only the substitution strings are formatted, with `R2` / `RN` as on the tabs.
  - Title block: Project, Project No. (Job No.), Calculated by, Date, Checked by, Checked date (Chk. Date). All are existing fields.
- **Saved data:**
  - The Report tab is kept out of the saved state. It is not added to `TABS`, and `S.tab` is not changed by it; `A7RP.on` is in memory only.
  - So `asce7bldg.autosave` / `asce7bldg.projects` and exported files are unchanged, and an older copy of the tool never meets an unknown tab.
  - Clicking any other tab, a Dashboard `goto()` link or an `a7Goto()` "Worked in" link leaves the Report.
- **Code:**
  - `<script src="shared/steps.js">` and `<script src="shared/report.js">` after KaTeX.
  - `buildTabs()`: the existing buttons also clear `A7RP.on`, and a "Report" button is appended.
  - `render()`: `if(A7RP.on){ renderReport(h); return; }`.
  - `goto()`, `a7Goto()`: `A7RP.on=false`.
  - A new block before Section K INIT (anchor `REPORT tab (A7RP, 2026-11-01)`):
    - `a7Model()`, `a7Topics()`, `renderReport(h)`;
    - a `beforeprint` listener. The print CSS hides `#outbody`, so the report goes into `#rp-print`. It does nothing while the D11 report (`#report`) is being printed.
- **Sections and topics:**
  1. Summary: governing design values with links to their steps; status register.
  2. Project and building.
  3. Snow:
     - [flat roof p_g, C_e, C_t, I_s, p_f];
     - [minimum and design p_m, p_f,des];
     - [sloped C_s, p_s].
  4. Wind:
     - [basic V, K_d, G, GC_pi];
     - [velocity pressure K_zt, K_h, K_e, q_h].
  5. Seismic:
     - [site coefficients S_s, S_1, F_a, F_v, S_MS, S_M1, S_DS, S_D1];
     - [SDC];
     - [period T_a, C_u T_a, T];
     - [C_s base / max / min, C_s, V].
  6. Notes: blocking errors, warnings and the scope statement.
  - Wall, roof and component pressures, the story distribution and the combinations stay on their tabs (linked).
- **How verified (headless Chromium, KaTeX 0.16.9 served locally):**
  - 5 projects: default; gable 30° with Risk IV, Exposure D and title fields; 2D ridge topography at 900 ft elevation with C_u T_a; low p_g gable with Site Class E and high S_s / S_1; Site Class E with S_s = 1.8.
  - 33 or 34 steps in 9 topics. 0 unresolved or duplicate references, 0 KaTeX errors, no raw TeX, no NaN.
  - 24 step values per project equal `R` exactly (snow, wind, seismic). The Dashboard shows the same q_h, p_s, V and C_s.
  - `R` and the saved snapshot are unchanged by opening the Report tab. 0 console errors.
  - Ctrl+P on the Report tab prints the report alone with the @page header. A report link opens the Seismic tab. Ctrl+P on another tab does not print the report.
  - origin/main vs the branch: the text of the 11 output tabs (3-D Model excluded), the input panel and the saved snapshot are identical.
  - `node tests/check-syntax.mjs` passes.
- **Open item:** at 390 px the page is 729 px wide because of the existing two-panel layout (input panel min-width 390 px) and title bar. Unchanged; the report itself fits its column.
- **Other copies:** none. `shared/README.md` lists the tool.

Diff (`ASCE7-16 Load Generator.html`, `git diff -U0` against origin/main):

```diff
diff --git a/ASCE7-16 Load Generator.html b/ASCE7-16 Load Generator.html
index cdf1ad0..01963af 100644
--- a/ASCE7-16 Load Generator.html	
+++ b/ASCE7-16 Load Generator.html	
@@ -288,0 +289,3 @@ svg.sch .ld{stroke:var(--bad);fill:var(--bad)}
+<!-- A7RP: shared worked steps and the shared report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -1926,2 +1929,4 @@ function buildTabs(){
-  TABS.forEach(([k,t])=>{const b=el("div","tab"+(S.tab===k?" on":""),esc(t));
-    b.onclick=()=>{S.tab=k;autosave();render();};h.appendChild(b);});
+  TABS.forEach(([k,t])=>{const b=el("div","tab"+(S.tab===k&&!A7RP.on?" on":""),esc(t));
+    b.onclick=()=>{S.tab=k;A7RP.on=false;autosave();render();};h.appendChild(b);});
+  { const b=el("div","tab"+(A7RP.on?" on":""),"Report");   /* A7RP: the Report tab (not in TABS, not saved) */
+    b.onclick=()=>{A7RP.on=true;render();document.getElementById("outbody").scrollTop=0;};h.appendChild(b); }
@@ -1932 +1937 @@ function goto(a){
-  S.tab=m[a]||"basis"; render();
+  S.tab=m[a]||"basis"; A7RP.on=false; render();   /* A7RP: a link opens its tab */
@@ -1947 +1952 @@ function a7Goto(tab,key){
-  S.tab=tab; S.open[key]=true; autosave(); render();
+  S.tab=tab; S.open[key]=true; A7RP.on=false; autosave(); render();   /* A7RP */
@@ -4318,0 +4324 @@ function render(){
+  if(A7RP.on){ renderReport(h); return; }   /* A7RP */
@@ -4650,0 +4657,118 @@ function runPrint(){
+/* ==================================================================
+   REPORT tab (A7RP, 2026-11-01): a slim calculation report in the shared viewer (shared/report.js: navigation tree,
+   numbered sections §n.m, collapse / expand, search, Print with a title block, running header and page numbers),
+   grouped by topic (SharedSteps.group): snow, wind velocity pressure, seismic base shear, with the status register and
+   the governing design values. Every value is a value of R (R.snow, R.wind, R.enc, R.site, R.seis), as the output tabs
+   show them; only the substitution strings are formatted (R2 / RN, as the tabs). The detailed wind wall, roof and
+   component pressures, the story distribution and the combinations stay on their tabs (linked). The Report tab is kept
+   out of the saved state (S.tab is not changed by it; A7RP.on is in memory only), so saved projects are unchanged.
+   The D11 "Print / PDF" is unchanged.
+   ================================================================== */
+const A7RP={on:false,closed:new Set(),api:null,doc:null};
+const a7S=o=>SharedSteps.step(o);
+function a7Topics(list){
+  const L=list.filter(t=>t.steps&&t.steps.length),steps=[].concat(...L.map(t=>t.steps));
+  const topics=L.map(t=>{const q=SharedSteps.group(t.steps,[{key:"k",title:t.title,ref:t.ref,ids:()=>true,res:t.res}],{strip:false})[0];return{title:t.title,ref:t.ref||"",n:t.steps.length,cls:q.cls,chip:q.chip,res:q.res};});
+  return {type:"steps",scope:"a7",steps,topics};
+}
+const a7Plain=s=>String(s==null?"":s).replace(/<sub>(.*?)<\/sub>/g,(m,a)=>"$_{"+a+"}$").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">");
+function a7Model(){
+  const tb={}; document.querySelectorAll("[data-tb]").forEach(i=>tb[i.id.slice(3)]=i.value);
+  const sn=R.snow,w=R.wind,g=R.geom,q=R.seis,st=R.site,e=R.enc,secs=[],A="ASCE 7-16 ";
+  /* ---------- snow ---------- */
+  const SN=[{title:"Flat roof snow load",ref:A+"Sec. 7.3",res:/pf$/,steps:[
+    a7S({id:"sn.pg",label:"Ground snow load ("+st.source+")",sym:"p_{g}",value:sn.pg,unit:"psf",d:2}),
+    a7S({id:"sn.Ce",label:"Exposure factor ("+sn.CeLabel+", "+CE_ROUGH[S.expCat]+")",sym:"C_{e}",value:sn.Ce,unit:"",d:2,ref:A+"Table 7.3-1"}),
+    a7S({id:"sn.Ct",label:"Thermal factor ("+S.thermal+")",sym:"C_{t}",value:sn.Ct,unit:"",d:2,ref:A+"Table 7.3-2"}),
+    a7S({id:"sn.Is",label:"Snow importance factor (Risk Category "+S.risk+")",sym:"I_{s}",value:sn.Is,unit:"",d:2,ref:A+"Table 1.5-2"}),
+    a7S({id:"sn.pf",label:"Flat roof snow load",sym:"p_{f}",eq:"0.7\\,C_{e}\\,C_{t}\\,I_{s}\\,p_{g}",sub:"0.7 \\times "+R2(sn.Ce)+" \\times "+R2(sn.Ct)+" \\times "+R2(sn.Is)+" \\times "+R2(sn.pg),value:sn.pf,unit:"psf",d:2,ref:A+"Eq. 7.3-1"})]}];
+  const mn=[];
+  if(sn.minApplies){
+    mn.push(a7S({id:"sn.pm",label:"Code minimum roof snow load"+(sn.pg<=20?" (p_g ≤ 20 psf)":" (p_g > 20 psf)"),sym:"p_{m}",eq:sn.pg<=20?"I_{s}\\,p_{g}":"20\\,I_{s}",sub:sn.pg<=20?R2(sn.Is)+" \\times "+R2(sn.pg):"20 \\times "+R2(sn.Is),value:sn.pmCode,unit:"psf",d:2,ref:A+"Sec. 7.3.4"}));
+    mn.push(a7S({id:"sn.pfDes",label:"Design flat roof snow load"+(sn.pmTab>0?" (with the 780 CMR Table 1604.11 note 1 minimum)":""),sym:"p_{f,des}",eq:"\\max(p_{f}, p_{m}, p_{f,min,tab})",sub:"\\max("+R2(sn.pf)+", "+R2(sn.pmCode)+", "+R2(sn.pmTab)+")",value:sn.pfDes,unit:"psf",d:2,note:sn.minGoverns?"The minimum governs: it is a separate uniform load case, not combined with drift, unbalanced or partial loading (Sec. 7.3.4).":""}));
+  } else mn.push(a7S({id:"sn.pfDes",label:"Design flat roof snow load (roof slope "+R2(g.theta)+"° ≥ 15°: the Sec. 7.3.4 minimum does not apply)",sym:"p_{f,des}",eq:"p_{f}",sub:"",value:sn.pfDes,unit:"psf",d:2}));
+  SN.push({title:"Minimum and design flat roof snow load",ref:A+"Sec. 7.3.4",res:/pfDes$/,steps:mn});
+  SN.push({title:"Sloped roof snow load",ref:A+"Sec. 7.4",res:/ps$/,steps:[
+    a7S({id:"sn.Cs",label:"Roof slope factor ("+sn.cs.branch+"; θ = "+R2(g.theta)+"°)",sym:"C_{s}",eq:g.theta<=sn.cs.lo?"":"1 - \\frac{\\theta - \\theta_{0}}{70 - \\theta_{0}}",sub:g.theta<=sn.cs.lo?"":"1 - \\frac{"+R2(g.theta)+" - "+R2(sn.cs.lo)+"}{70 - "+R2(sn.cs.lo)+"}",value:sn.cs.cs,unit:"",d:3,ref:A+"Fig. 7.4-1",note:g.theta<=sn.cs.lo?"θ ≤ "+R2(sn.cs.lo)+"°: C_s = 1.0.":""}),
+    a7S({id:"sn.ps",label:"Sloped roof (balanced) snow load",sym:"p_{s}",eq:"C_{s}\\,p_{f}",sub:RN(sn.cs.cs,3)+" \\times "+R2(sn.pf),value:sn.ps,unit:"psf",d:2,ref:A+"Eq. 7.4-1",note:sn.ros>0?"Rain-on-snow surcharge of "+R2(sn.ros)+" psf added to the balanced case only (Sec. 7.10).":""})]});
+  /* ---------- wind velocity pressure ---------- */
+  const kz=w.kzt;
+  const WP=[{title:"Basic parameters",ref:A+"Sec. 26.5, 26.6, 26.11",res:/\.V$/,steps:[
+    a7S({id:"wi.V",label:"Basic wind speed, Risk Category "+S.risk+" ("+st.source+")",sym:"V",value:w.V,unit:"mph",d:2,ref:A+"Sec. 26.5"}),
+    a7S({id:"wi.Kd",label:"Directionality factor, MWFRS",sym:"K_{d}",value:w.kdMWFRS,unit:"",d:2,ref:A+"Table 26.6-1"}),
+    a7S({id:"wi.G",label:"Gust-effect factor ("+(S.Goverride?"user override":"rigid structure")+")",sym:"G",value:w.G,unit:"",d:2,ref:A+"Sec. 26.11"}),
+    a7S({id:"wi.GCpi",label:"Internal pressure coefficient ("+e.cls+")",sym:"GC_{pi}",value:"±"+R2(e.gcpi.p),unit:"",d:2,ref:A+"Table 26.13-1"})]},
+   {title:"Velocity pressure at the mean roof height",ref:A+"Sec. 26.8–26.10",res:/qh$/,steps:[
+    a7S({id:"wi.Kzt",label:kz.none?"Topographic factor (no abrupt change in topography declared)":"Topographic factor at the mean roof height",sym:"K_{zt}",eq:kz.none?"":"(1 + K_{1} K_{2} K_{3})^{2}",sub:kz.none?"":"(1 + "+RN(kz.K1,4)+" \\cdot "+RN(kz.K2,4)+" \\cdot "+RN(kz.K3,4)+")^{2}",value:kz.kzt,unit:"",d:4,ref:kz.none?A+"Sec. 26.8.2":A+"Eq. 26.8-1"}),
+    a7S({id:"wi.Kh",label:"Velocity pressure exposure coefficient (Exposure "+S.expCat+(w.qh.kzInfo.floored?"; h < 15 ft: at 15 ft":"")+")",sym:"K_{h}",eq:"2.01\\left(\\frac{z}{z_{g}}\\right)^{2/\\alpha}",sub:"2.01\\left(\\frac{"+R2(w.qh.kzInfo.zEff)+"}{"+w.qh.kzInfo.zg.toFixed(0)+"}\\right)^{2/"+w.qh.kzInfo.a.toFixed(1)+"}",value:w.qh.kz,unit:"",d:4,ref:A+"Table 26.10-1 note 1"}),
+    a7S({id:"wi.Ke",label:"Ground elevation factor (site elevation "+R2(S.siteElev)+" ft)",sym:"K_{e}",eq:"e^{-0.0000362\\,z_{g}}",sub:"e^{-0.0000362 \\times "+R2(S.siteElev)+"}",value:w.ke,unit:"",d:4,ref:A+"Table 26.9-1 note 2"}),
+    a7S({id:"wi.qh",label:"Velocity pressure at the mean roof height h = "+R2(g.h)+" ft",sym:"q_{h}",eq:"0.00256\\,K_{h} K_{zt} K_{d} K_{e} V^{2}",sub:"0.00256 \\times "+RN(w.qh.kz,4)+" \\times "+RN(kz.kzt,4)+" \\times "+R2(w.kdMWFRS)+" \\times "+RN(w.ke,4)+" \\times "+R2(w.V)+"^{2}",value:w.qh.q,unit:"psf",d:2,ref:A+"Eq. 26.10-1"})]}];
+  /* ---------- seismic ---------- */
+  const SE=[];
+  SE.push({title:"Site coefficients and design spectral accelerations",ref:A+"Sec. 11.4",res:/SD1$/,steps:[
+    a7S({id:"se.Ss",label:"Mapped MCE_R short-period acceleration ("+st.source+")",sym:"S_{s}",value:st.Ss,unit:"g",d:3}),
+    a7S({id:"se.S1",label:"Mapped MCE_R 1-second acceleration",sym:"S_{1}",value:st.S1,unit:"g",d:3})].concat(q.Fa===null?[]:[
+    a7S({id:"se.Fa",label:"Short-period site coefficient (Site Class "+S.siteClass+")",sym:"F_{a}",value:q.Fa,unit:"",d:3,ref:A+"Table 11.4-1"}),
+    a7S({id:"se.Fv",label:"Long-period site coefficient (Site Class "+S.siteClass+")",sym:"F_{v}",value:q.Fv,unit:"",d:3,ref:A+"Table 11.4-2"}),
+    a7S({id:"se.SMS",label:"MCE_R spectral response acceleration, short periods",sym:"S_{MS}",eq:"F_{a}\\,S_{s}",sub:RN(q.Fa,3)+" \\times "+RN(st.Ss,3),value:q.SMS,unit:"g",d:4,ref:A+"Eq. 11.4-1"}),
+    a7S({id:"se.SM1",label:"MCE_R spectral response acceleration, 1 s",sym:"S_{M1}",eq:"F_{v}\\,S_{1}",sub:RN(q.Fv,3)+" \\times "+RN(st.S1,3),value:q.SM1,unit:"g",d:4,ref:A+"Eq. 11.4-2"}),
+    a7S({id:"se.SDS",label:"Design spectral response acceleration, short periods",sym:"S_{DS}",eq:"\\frac{2}{3} S_{MS}",sub:"\\frac{2}{3} \\times "+RN(q.SMS,4),value:q.SDS,unit:"g",d:4,ref:A+"Eq. 11.4-3"}),
+    a7S({id:"se.SD1",label:"Design spectral response acceleration, 1 s",sym:"S_{D1}",eq:"\\frac{2}{3} S_{M1}",sub:"\\frac{2}{3} \\times "+RN(q.SM1,4),value:q.SD1,unit:"g",d:4,ref:A+"Eq. 11.4-4"})])});
+  if(q.Fa!==null){
+    SE.push({title:"Seismic design category",ref:A+"Sec. 11.6",res:/SDC$/,steps:[a7S({id:"se.SDC",label:"Seismic design category: the more severe of Table 11.6-1 ("+q.sdcS+", from S_DS) and Table 11.6-2 ("+q.sdc1+", from S_D1)",sym:"SDC",value:q.SDC,unit:"",d:0,ref:A+"Tables 11.6-1, 11.6-2",note:q.sdcOverride||""})]});
+    SE.push({title:"Fundamental period",ref:A+"Sec. 12.8.2",res:/Tused$/,steps:[
+      a7S({id:"se.Ta",label:"Approximate fundamental period",sym:"T_{a}",eq:"C_{t}\\,h_{n}^{x}",sub:q.Ct+" \\times "+R2(q.hn)+"^{"+q.x+"}",value:q.Ta,unit:"s",d:4,ref:A+"Eq. 12.8-7"}),
+      a7S({id:"se.CuTa",label:"Upper limit on the calculated period",sym:"C_{u} T_{a}",eq:"",sub:RN(q.Cu,3)+" \\times "+RN(q.Ta,4),value:q.T,unit:"s",d:4,ref:A+"Sec. 12.8.2"}),
+      a7S({id:"se.Tused",label:"Period used for C_s ("+(S.useTa?"T_a: permitted and conservative":"C_u T_a: requires a substantiated analysis")+")",sym:"T",value:q.Tused,unit:"s",d:4})]});
+    const cs=[a7S({id:"se.CsB",label:"Base value (R = "+R2(q.R)+", I_e = "+R2(q.Ie)+"; "+S.sfrs+")",sym:"C_{s}",eq:"\\frac{S_{DS}}{R/I_{e}}",sub:"\\frac{"+RN(q.SDS,4)+"}{"+R2(q.R)+"/"+R2(q.Ie)+"}",value:q.CsBase,unit:"",d:4,ref:A+"Eq. 12.8-2"})];
+    if(isFinite(q.CsMax))cs.push(a7S({id:"se.CsMax",label:"Upper limit"+(q.exc1148?" (Sec. 11.4.8 Exception 2: × 1.5)":""),sym:"C_{s,max}",eq:q.Tused<=q.TL?"\\frac{S_{D1}}{T (R/I_{e})}":"\\frac{S_{D1} T_{L}}{T^{2} (R/I_{e})}",sub:q.Tused<=q.TL?"\\frac{"+RN(q.SD1,4)+"}{"+RN(q.Tused,4)+" ("+R2(q.R)+"/"+R2(q.Ie)+")}":"\\frac{"+RN(q.SD1,4)+" \\times "+R2(q.TL)+"}{"+RN(q.Tused,4)+"^{2} ("+R2(q.R)+"/"+R2(q.Ie)+")}",value:q.CsMax,unit:"",d:4,ref:A+(q.Tused<=q.TL?"Eq. 12.8-3":"Eq. 12.8-4")}));
+    cs.push(a7S({id:"se.CsMin",label:"Lower limit"+(q.CsMinS1!==null?" (with Eq. 12.8-6, S_1 ≥ 0.6 g: "+RN(q.CsMinS1,4)+")":""),sym:"C_{s,min}",eq:"\\max(0.044\\,S_{DS} I_{e}, 0.01)",sub:"\\max(0.044 \\times "+RN(q.SDS,4)+" \\times "+R2(q.Ie)+", 0.01)",value:q.CsMin,unit:"",d:4,ref:A+"Eq. 12.8-5"}),
+      a7S({id:"se.Cs",label:"Governing seismic response coefficient",sym:"C_{s}",eq:"\\min(C_{s,base}, C_{s,max}) \\ge C_{s,min}",sub:"",value:q.Cs,unit:"",d:4,ref:A+"Sec. 12.8.1.1"}),
+      a7S({id:"se.V",label:"Seismic base shear (effective seismic weight W = "+R2(q.Wt)+" kip)",sym:"V",eq:"C_{s}\\,W",sub:RN(q.Cs,4)+" \\times "+R2(q.Wt),value:q.Vbase,unit:"kip",d:2,ref:A+"Eq. 12.8-1"}));
+    SE.push({title:"Seismic response coefficient and base shear",ref:A+"Sec. 12.8.1",res:/\.V$/,steps:cs});
+  }
+  /* ---------- 1. Summary ---------- */
+  const ck={ok:"OK",warn:"Review",err:"Blocked",na:"N/A"}, cls={ok:"ok",warn:"hi",err:"ng",na:"na"};
+  const gv=[["Enclosure classification","—",e.cls,"Sec. 26.2",""],["Internal pressure coefficient","GC_pi","±"+R2(e.gcpi.p),"Table 26.13-1","a7/wi.GCpi"],["Mean roof height","h",R2(g.h)+" ft","Sec. 26.2",""],
+    ["Velocity pressure at h","q_h",R2(w.qh.q)+" psf","Eq. 26.10-1","a7/wi.qh"],["Design flat roof snow load","p_f,des",R2(sn.pfDes)+" psf","Sec. 7.3","a7/sn.pfDes"],["Design balanced snow load","p_s",R2(sn.balanced)+" psf","Sec. 7.4","a7/sn.ps"]];
+  if(q.Fa!==null)gv.push(["Seismic design category","SDC",q.SDC,"Sec. 11.6","a7/se.SDC"],["Seismic response coefficient","C_s",RN(q.Cs,4),"Sec. 12.8.1.1","a7/se.Cs"],["Seismic base shear","V",R2(q.Vbase)+" kip","Eq. 12.8-1","a7/se.V"]);
+  secs.push({title:"Summary",subs:[{title:"Governing design values",items:[{type:"table",head:["Quantity","Symbol","Value","Reference"],rows:gv.map(r=>[r[0],r[1],{t:r[2],n:true,key:r[4]||undefined},A+r[3]])},
+      {type:"note",text:"Each value links to the step where it is worked. Design loads only: this tool makes no member or connection check. The same values are on the Dashboard[[tab:dash| ↗]]."}]},
+    {title:"Status register",items:[{type:"table",head:["Check","Status","Basis"],rows:R.checks.map(c=>[c.name,{t:c.state==="warn"&&c.standing?"Standing":ck[c.state],cls:cls[c.state]},a7Plain(c.detail)])},
+      {type:"note",text:"OK = method applied cleanly; Review = conservative fallback or unverified assumption; Blocked = input outside the method; N/A = does not apply; Standing = an assumption the tool always makes."}]}]});
+  /* ---------- 2. Inputs ---------- */
+  secs.push({title:"Project and building",subs:[{title:"Project and site",items:[{type:"kv",rows:[["Project",tb.project||"—"],["Subject",tb.subject||"—"],["Task",tb.task||"—"],["Job No.",tb.job||"—"],
+      ["Computed by",(tb.by||"—")+(tb.date?", "+tb.date:"")],["Checked by",(tb.chk||"—")+(tb.chkdate?", "+tb.chkdate:"")],["Risk Category",String(S.risk)],["Exposure category",S.expCat],["Site class",S.siteClass],
+      ["Mean roof height h",R2(g.h)+" ft"],["Roof slope θ",R2(g.theta)+"°"],["Site data",st.source]]},{type:"note",text:"All inputs are listed on the input tabs and in the Print / PDF report; the building geometry is shown on the Design Basis[[tab:basis| ↗]] and 3-D Model[[tab:3d| ↗]] tabs."}]}]});
+  secs.push({title:"Snow",subs:[{title:"Roof snow loads",items:[a7Topics(SN),{type:"note",text:"Unbalanced, drift and rain-on-snow details: Snow[[tab:snow| ↗]] tab."}]}]});
+  secs.push({title:"Wind",subs:[{title:"Velocity pressure",items:[a7Topics(WP),{type:"note",text:"Velocity pressure by height and the wall, roof and component pressures are worked on the Wind: Velocity Pressure[[tab:windp| ↗]], Wind: Walls[[tab:walls| ↗]], Wind: Roof[[tab:roof| ↗]] and Wind: Components[[tab:elem| ↗]] tabs."}]}]});
+  secs.push({title:"Seismic",subs:[{title:"Equivalent lateral force",items:(q.Fa===null?[{type:"note",warn:true,text:"No site coefficient is tabulated for Site Class "+S.siteClass+" at these accelerations: a site response analysis is required (Sec. 11.4.8); the seismic results are not computed."}]:[]).concat([a7Topics(SE),{type:"note",text:"Vertical distribution, story shears and overturning: Seismic[[tab:seis| ↗]] tab. Load combinations: Combinations[[tab:comb| ↗]] tab."}])}]});
+  const notes=[];(R.err||[]).forEach(m=>notes.push({type:"note",warn:true,text:"Blocking: "+a7Plain(m)}));(R.warn||[]).forEach(m=>notes.push({type:"note",warn:true,text:a7Plain(typeof m==="string"?m:(m.msg||m.text||JSON.stringify(m)))}));
+  if(!notes.length)notes.push({type:"note",text:"No warnings."});
+  secs.push({title:"Notes",subs:[{title:"Warnings and assumptions",items:notes.concat([{type:"note",text:"This tool generates design loads only. Snow drift and sliding snow, partial loading, components and cladding beyond the tabulated elements, torsional wind cases and the seismic provisions beyond base shear and its vertical distribution are outside its scope (User Manual)."}])}]});
+  /* rich notation: q_h, GC_pi, p_f,des → $…$ */
+  const not=s=>String(s==null?"":s).replace(/([A-Za-z])_([A-Za-z0-9]+(?:,[A-Za-z]+)?)/g,(m,a,b)=>"$"+a+"_{"+b+"}$"),cell=c=>(c&&typeof c==="object")?Object.assign({},c,{t:not(c.t)}):not(c);
+  secs.forEach(s=>s.subs.forEach(qq=>qq.items.forEach(it=>{if(it.type==="note")it.text=not(it.text);else if(it.type==="kv")it.rows=it.rows.map(r=>[not(r[0]),not(r[1])]);
+    else if(it.type==="table"){it.head=it.head.map(cell);it.rows=it.rows.map(r=>r.map(cell));}else if(it.type==="steps")it.steps.forEach(x=>{x.label=x.label.replace(/_/g,"");x.note=String(x.note||"").replace(/_/g,"");});})));
+  const today=new Date().toISOString().slice(0,10);
+  return {title:"ASCE 7-16 Building Loads — Calculation Report",subtitle:(tb.project||"Untitled")+(tb.subject?" — "+tb.subject:""),code:"ASCE 7-16: snow (Ch. 7), wind (Ch. 26–30), seismic (Ch. 11–12) · "+APP_VERSION,
+    info:[["Project",tb.project],["Project No.",tb.job],["Calculated by",tb.by],["Date",tb.date||today],["Checked by",tb.chk],["Checked date",tb.chkdate]],
+    head:{left:"Project No. "+(tb.job||"—")+" — "+String(tb.subject||tb.project||"Building loads").slice(0,40),right:"Computed: "+(tb.by||"—")+" "+(tb.date||today)+" · Checked: "+(tb.chk||"—")+" "+(tb.chkdate||""),foot:(tb.project||"Untitled")+" (ASCE 7-16 Building Load Generator)"},
+    sections:secs};
+}
+function renderReport(h){
+  if(!window.SharedReport||!window.SharedSteps){note(h,"shared/report.js or shared/steps.js is not loaded: keep the shared folder next to this file.","e");A7RP.api=null;A7RP.doc=null;return;}
+  if(!R.enc||!R.geom||!R.wind||!R.snow||!R.seis){const b=panel(h,"o-rpb","1.","Report not available","");(R.err||[]).forEach(e=>note(b,esc(e),"e"));note(b,"The calculation did not complete; correct the blocking error and the report will be built.","e");A7RP.api=null;A7RP.doc=null;return;}
+  let Mo;try{Mo=a7Model();}catch(e){note(h,"Report error: "+esc(e&&e.message),"e");A7RP.api=null;A7RP.doc=null;console.error(e);return;}
+  const box=el("div","");h.appendChild(box);
+  A7RP.api=SharedReport.mount(box,Mo,{closed:A7RP.closed,onGoto:k=>{if(!TABS.some(t=>t[0]===k))return;A7RP.on=false;S.tab=k;autosave();render();document.getElementById("outbody").scrollTop=0;}});
+  A7RP.doc=A7RP.api.doc;
+}
+/* Ctrl+P while the Report tab is shown prints the report alone (the print CSS hides #outbody, so it goes into #rp-print); otherwise unchanged */
+window.addEventListener("beforeprint",()=>{
+  if(!A7RP.on||!A7RP.doc||document.body.classList.contains("rp-printing")||document.getElementById("report").innerHTML)return;
+  let box=document.getElementById("rp-print");if(!box){box=document.createElement("div");box.id="rp-print";document.body.appendChild(box);}
+  box.innerHTML='<div class="rp"><article class="rp-doc">'+SharedReport.html(A7RP.doc,{lazy:false})+"</article></div>";
+  document.body.classList.add("rp-printing");
+});
+
```

## 2026-11-02 — PR: claude/phone-print-asce7 — Phone / tablet layout (below 900 px) and a report print break (PHN; display only, no calculation change)

Engineer-approved overnight job (2026-11-02): phone layout at 390 / 768 px and report print polish, one PR per tool. Every code site is tagged `PHN`.

### PHN-1. One-column layout below 900 px   [display only]
- **Problem:** the tool had no small-screen layout. The page is a fixed 100 vh flex column. The title block is one row with eight title fields in a 4-column grid, and the input panel has `min-width:390px` beside the output panel. At 390 px the page scrolled sideways 339 px, the title fields were squeezed to a few pixels, and the output panel was off-screen. At 768 px the title fields overlapped each other and the output panel had about 370 px.
- **Where:** a new block at the end of the first `<style>`, just before `</style>`, anchor `/* PHN (2026-11-02): phone / tablet (below 900 px)`. It must come after the layout rules, which have the same specificity.
- **Added:**
```css
@media screen and (max-width:899px){
  body{height:auto;min-height:100vh;overflow:visible}
  #titlewrap{flex-wrap:wrap;gap:8px 14px;padding:8px 10px}
  #appid{flex:1 1 100%;border-right:none;padding-right:0}
  #tbfields{flex:1 1 100%;grid-template-columns:repeat(2,minmax(0,1fr))}
  #tbactions,#tbshare{flex:1 1 100%;flex-direction:row;flex-wrap:wrap}
  #main,#mainwrap,#inpanel,#outpanel{display:block}
  #inpanel{max-width:none;min-width:0;border-right:none;border-bottom:2px solid var(--navy)}
  #inbody{overflow:visible;padding-bottom:16px}
  #outbody{overflow:visible;padding:10px 10px 40px}
  .pnl>.bd{overflow-x:auto}   /* a wide table scrolls inside its panel */
}
@media screen and (max-width:520px){#tbfields{grid-template-columns:minmax(0,1fr)}}
```
- The input panel (with its tab bar) now sits above the output panel (with its tab bar). Both tab bars already wrap. The page scrolls as one column; the panels do not scroll by themselves, so the KaTeX page-scroll trap (Spread Footing #524) cannot occur. Wide tables (Enclosure 740 px, Wind: Walls 592 px, Seismic, Combinations) scroll inside their panel. At 900 px and up nothing changes (`screen` and `max-width:899px`). Print is unchanged.

### PHN-2. Report print: topic heading split (fixed in shared/report.js)
- Report → Print report: on page 7 the heading of topic "4. Seismic response coefficient and base shear" was split from its one-line result. Fixed in `shared/report.js` (`.rp-top{break-inside:avoid}` in print); see `fixlog/shared-report.md`.
- The "Print / PDF" calc sheet (all sections, 69 pages) was checked as well. Nothing is clipped at the page edge: the widest table, the Enclosure test matrix, fits within the 7.5 in text width. Nothing was changed.

### Smoke test
- `tests/smoke/phone-layout.mjs` gains the tool key `asce7` (every output tab including Report). It fails on origin/main at 390 px (339 px sideways scroll) and passes on this branch.

### How verified (no computed result, saved key or hand-off changed)
- origin/main vs this branch, headless Chromium, file://: the page text (`innerText`) at 1280 px on load and on all 13 output tabs, the whole-document `textContent` (425,382 chars) and localStorage after load are identical. Screenshots at 900 and 1280 px are pixel-identical (0 differing pixels) on load and on all 13 tabs.

## 2026-11-02 — PR: [#664](https://github.com/mlococo88/All-Structural/pull/664) — PLIB: saved-project list (Open / Rename / Duplicate / Delete) and Undo / Redo   [display and storage only]
- **Before:** Project tab → Project Files: Save (by name) / Load / Delete in `asce7bldg.projects`, Export / Import JSON, Reset. No rename, no
  duplicate, no undo.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`, anchor `saveTimer=setTimeout(()=>{ try{ localStorage.setItem(LSA`: before `},350);` added
    `if(window.A7PL) A7PL.h.record(); /* PLIB: one undo step per change */` (the step is taken with the debounced autosave, so typing a
    number is one step).
  - a new `<script>` after the INIT script (anchor `/* PLIB (2026-11-02): saved-project list and Undo / Redo`): on DOMContentLoaded it makes
    `SharedProjects.history` over `snapshot()` without the view fields `tab`, `itab`, `open`, `manPart` (changing a tab or folding a panel is
    not a step; Undo keeps the tab you are on), `set` = `restore()` of the snapshot with the current view fields; `mapStore(localStorage,
    LSK)` (the tool's own key and format `{ name: snapshot() }`); a "Saved projects (this browser)" dialog (`open` = `doLoad(name)`, the
    Save-as name follows a rename, the Project Files list is redrawn after every change); buttons Undo, Redo, Saved projects… in a row at the
    bottom of `#tbactions` (title bar). `window.A7PL = { h, store, dlg }`.
- **Saved data:** keys `asce7bldg.autosave` and `asce7bldg.projects` and their formats unchanged; no new key. Opening a saved project,
  Import JSON and Reset are one undo step each.
- **How verified:** `node tests/smoke/project-library.mjs --tool asce7`: ALL PASS. `R` (every computed result) and the output text are
  identical to origin/main on load and after an input change (Geometry L_x +7 ft); the branch opened on main's autosave and main's
  project list gives main's results and leaves the list byte-identical; main's saved project opens from the dialog with the same results;
  Undo / Redo / Ctrl+Z / Ctrl+Y return exactly the results before / after the change (an output-tab change between them is not a step);
  rename / duplicate / delete in the dialog (items byte-identical, other keys unchanged); a refused write shows the message and leaves
  storage byte-identical; 390 px dialog does not scroll sideways; no console errors beyond main's.
  `node tests/engine/run.mjs projects`: 8 passed. `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).

## 2026-11-03 — PR: claude/report-retire-asce, PR #722: https://github.com/mlococo88/All-Structural/pull/722 (A7RX: the Print / PDF report (D11 calc sheet) and its "Report Contents" dialog retired after porting everything the Report tab lacked; "Print / PDF", Ctrl+P and the browser's Print print the Report from every tab; display only, no result change)

### A7RX-1. Content of the Print / PDF report ported into the Report tab   [display] [no result change]
- **Engineer request (2026-11-03):** retire each tool's old print report by porting it in full into the Report tab (method of #623 … #702, abutment #715, Pile Designer #718): compare number by number, port what is missing (the tool's own values, no new formula), then remove the old report.
- **Compared:** `runPrint()` (`#report` in print media, the dialog's default selection) on origin/main against the Report (`#rp-print`, print media) on the branch. Cases:
  - def: the default project (Melrose MA, flat roof);
  - gab: manual hazard data, gable roof 6:12, Exposure B, 2D ridge, partially enclosed openings, two drift locations, two Chapter 29 elements, Site Class C, Risk Category III, three levels;
  - mono: monoslope free roof, obstructed flow, Site Class E, Boston, Risk Category IV;
  - man: default with the User Manual on, the roof per-case derivations and Chapter 29 off (a saved `S.print`).
  - A number counts as present when the Report shows the same value (or more digits that round to it).
- **Missing before:** 320 / 450 / 264 of 484 / 645 / 434 distinct numbers (def / gab / mono). The old report printed the output tabs themselves; the Report had only the snow, velocity-pressure and base-shear steps. Missing: the input echo, the Design Basis, the enclosure test matrix and per-wall tests, the snow tables (Tables 7.3-1 / 7.3-2), unbalanced, drift and rain-on-snow, K_z by height, the wall and roof C_p tables and per-case pressures with their figures, the free-roof cases, the Chapter 29 elements, the story distribution, the load combinations (worked and ASD), the dashboard (status register, cross-tab checks, governing values, wind envelope), the references list, the cover lines, the scope paragraph and the disclaimer.
- **Ported (anchor `A7RX (2026-11-03): what the retired Print / PDF report printed`, before `function a7Model(){`):**
  - `a7xHarvest()` (once per result and selection): the sections the print report printed, in its order (Inputs `a7InputEcho`, each selected `RSECS` section by its own renderer, Results Summary `renderDash`, optionally the User Manual, every part), rendered into a detached page. `plotBox` collects the Plotly figures while the harvest runs (`A7RX.cap`; the figure is not drawn).
  - `a7xSubs` / `a7xWalk`: each top-level panel → a subsection (title and reference of the panel, key `a7x.<panel key>`; for `o-rf0`, used twice on the Roof tab, the later panel takes the key, as on screen); an equation block (`eq()`) → worked steps, one per line (the tab's own TeX: symbols → values → result; a long trailing `\text{…}` remark goes to the step note); a table → a report table (`dtable` caption kept; highlighted cells `hi`, status badges `ok` / `hi` / `ng` / `na`; over 30 rows open on click on screen, print in full); a nested panel (per-wall tests, per-case derivations, worked combinations) → a topic heading over its items; notes, list items, captions → notes; inline SVG → figure; a figure's option select → the option shown.
  - `a7xImages()`: the Plotly figures as PNG (`Plotly.toImage` of the tab's own figure, 720 px wide at the tab's height, as the print report's page width), async; the Report is then redrawn (`a7xRemount`, scroll kept).
  - `a7xAdd(M)` (on `a7Model()`'s result in `renderReport`): the part "Calculation by section (the tabs' worked panels)" before Notes (one section per printed section, key `a7x-s-<k>`); "Worked in … → Tab · Panel" links → "see §n.k" to the ported panel (`a7xFixStr`, the print report's rule; a panel not in the report: its tab with an in-app link); the Report's existing tab links get "(§n)" to the ported section; Notes gain "About this report" (the print report's scope paragraph) and "Disclaimer" (its footer); the references list (`a7Refs`, the provisions the printed sections cite) as the Report's References; the cover lines (Subject, Task, Site, Risk Category; codes incl. 780 CMR for MA; tool, author, version).
  - The dialog's choices are the report bar's "Include:" boxes (`a7xControls` / `a7xWire`): the same field `S.print`, same keys and values. Read with the dialog's defaults when `S.print` does not exist yet (nothing is written); a box change writes `S.print` (through `printSel()`, as the dialog) and autosaves, as Generate did.
- **After:** in all four cases every number of the print report is in the Report except its section numbers ("4.4", …) and the Plotly axis ticks and labels (in the Report as the figure images). Text left out: the print report's section numbers, the chart text (in the images) and the options of the figure selects that are not shown (the Report prints the selected one).

### A7RX-2. Print / PDF report and dialog removed; Print prints the Report from every tab   [display]
- **Removed:** `openPrint()`, `pdAll()`, `runPrint()`, `a7PageCSS()`, `a7ApplyPageCSS()`, the dialog `#pdlg` (HTML and CSS), `#report` and the D11 calc-sheet print CSS (`#report`, `.rpt-pg`, `.cr-*`); `#outbody` is no longer hidden by the print CSS (a print without the shared files prints the page). Kept: `RSECS`, `printSel()`, `renderCap3D`, `A7_CH`, `a7Refs`, `a7InputEcho` (used by the Report).
- **Changed:**
  - "Print / PDF" (title bar) and "Print / PDF report" (Project → Deliverables): `a7PrintAny()`: the Report shown (`A7RP.on`, not saved), the figure images awaited, then `A7RP.api.print()`; without the shared files `window.print()`. Deliverables hint: "The report sections are chosen with the Include boxes on the Report tab."
  - New `a7PrintPrep()`: from another tab shows the Report for the print; an inline `<script>` before `shared/steps.js` calls it on `beforeprint`, so Ctrl+P / the browser's Print print the Report (registered before shared/report.js's listener, which sets the running header). The Report's own `beforeprint` handler no longer tests `#report`. New `afterprint` handler: the tab of before (`A7RP.on=false`, `S.tab` unchanged).
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4).
- **Saved data:** no key or format change (`asce7bldg.autosave`, `asce7bldg.projects`; `S.print` keeps its keys and values and is written only by an Include box, as by the dialog).
- **How verified:**
  - `node tests/check-syntax.mjs "ASCE7-16 Load Generator.html"`: pass.
  - origin/main vs branch, the four cases, after showing the Report and every output tab: `R` (JSON) identical; the text of the 11 output tabs identical (Design Basis read after its figure is drawn); localStorage identical, and unchanged by showing and printing the Report; no console errors.
  - Report: 0 unresolved references, 0 duplicate keys, no NaN / undefined from the port; with KaTeX loaded, 0 KaTeX errors; figure images 6 / 6 / 3 / 6 (the print report's 6 / 6 / 3 / 6).
  - Print routing, headless, from each of the 11 tabs, by `beforeprint` and by the button: `#rp-print` holds the Report (with the images on the button path), `body.rp-printing` and the running header are set, the tab of before comes back after `afterprint`.
  - Include box: writes only `S.print` (the autosave differs in that field alone) and the section leaves the Report.
  - `node tests/smoke/project-library.mjs --tool asce7`: ALL PASS. `node tests/smoke/phone-layout.mjs --tool asce7`: pass (1 console error, as on origin/main).
- **Other copies:** none.
- **Open item (not changed):** a drift location with an unknown `kind` prints "undefined" in the drift table's Provision column (seen with a hand-made test project; also on origin/main and on the Snow tab). The input list offers only valid kinds.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'asce7-load-generator', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/asce7-load-generator/<name>.json`: the stored item is the export (`snapshot()`), indent 2. **Download (fromFile):** any JSON object (as Import JSON); Open then goes through the dialog's existing `open`.
- **Saved data:** `asce7bldg.projects` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-asce7 (PR #822: https://github.com/mlococo88/All-Structural/pull/822) (A7HD: compact header; title block and hand-off buttons moved to the Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, `data-tb`, `onclick` and saved field is the same):
  - `#titlewrap`: before `#appid`, `#tbfields` (8 inputs `tb_project` … `tb_chkdate`), `#tbactions` (Print / PDF, Excel calculation, Send to other tools, Export hand-off (JSON); Undo / Redo / Saved projects… appended by the PLIB block), `#tbshare` (Use / Share project info). After: `#appid`, `<a id="hdrProj">` "Project: <project> · <job no.>", `#tbactions` (Print / PDF, Excel calculation, Undo / Redo / Saved projects…) in one row on the right.
  - `#inbody`: after `#inputs`, new `<div id="a7prjPane" hidden>` with two panels: "Title block" (`#tbfields`, 2 columns, hint) and "Shared project info and hand-offs" (`#tbshare`: Project info: Use / Share; Building loads to other tools: Send to other tools / Export hand-off (JSON); one-line hints).
  - `buildInputs()` (anchor `const PJ=document.getElementById("a7prjPane");`): before `host.innerHTML=""` the pane is moved out of `#inputs` and hidden (so the inputs stay in the page for `[data-tb]` reads); on the Project tab it is appended after the tab help and shown. `ITAB_HELP.proj` mentions the title block and hand-offs.
  - New `a7HdrProj()` (anchor `function a7HdrProj(){`, Section K): `tb_project · tb_job` or "(untitled: enter it in the Project tab)"; called from each title field's `oninput`, from `restore()` and on a fresh start. `#hdrProj` click: `S.itab="proj"`, `buildInputs()`, focus Project (below 900 px the input tabs are scrolled into view first).
  - CSS (anchor `/* A7HD (2026-11-05)`): `#hdrProj`, `#titlewrap #tbactions` (row), `#a7prjPane` rules; phone block: `#hdrProj`, `#tbactions` full width.
  - User Manual §2.2 step 1: "Fill the title block. These fields populate the header and the printed report" → "Fill the title block on the **Project** input tab. These fields populate the printed report".
- **Decisions (pending engineer review):** the project line shows Project · Job No. Excel calculation stays beside Print / PDF as a deliverable.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Garage", "MJL", "Roof loads", "2026-11-05", "T-12", "ABC", "J-4471", "2026-11-06"):
  - `{R, S}`, every localStorage key and the Report tab text: identical; every typed value in the Report.
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the shared fields; reload of the autosave identical;
  - header shows "Project: Route 6 Garage · J-4471"; the link opens the Project tab with Project focused (1920 and 390 px);
  - `phone-layout --tool asce7`, `project-library --tool asce7`, `github-sync-tools --tool asce7`, `check-syntax`: pass; no sideways scroll on any input tab at 390 / 768 px; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-05 — PR: claude/standard-save-asce7 (PR #838: https://github.com/mlococo88/All-Structural/pull/838) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save, roll-out after the Spread Footing pilot). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Header (`#tbactions`):** before: Print / PDF · Excel calculation · [Undo · Redo · Saved projects…] (PLIB row, appended), plus the read-only `Project: <title block>` link `#hdrProj`. After: [chip · Undo · Redo · **Save (Ctrl+S)** · Saved projects…] (the row now first) · Print / PDF · Excel calculation; `#hdrProj` kept in the page with `hidden` (`a7HdrProj` unchanged).
- **Project tab (`buildInputs`, anchor `/* ================= PROJECT ================= */`):** the "Project Files" panel (name box `#savename`, Save, Export JSON, Import JSON, Reset, the list `#projlist` with Load / Delete) removed; new panel `i-save` "Save and open" drawn first (before the title block), holding the projectBar card (built once, `pb.mount(panel)` on each redraw): Save · Save as… · Saved projects… · New; Export JSON · Import JSON; Reset (unchanged, third row); the two hint lines. The other panels are numbered from 1 as before ("Engineering Assumptions" 1., "Deliverables" 2.).
- **Code (anchor `/* STDS (2026-11-05): the standard save`, in the PLIB `DOMContentLoaded` block):** `projectBar({ store: mapStore(localStorage,'asce7bldg.projects'), getState: snapshot, omit: ['tab','itab','open','manPart'], open: doLoad, newProject: restore(DEF), exportFile: doExportJSON (or the same text under the Save as name), importFile: the hidden file input #impf (now created here, handler doImportJSON + clear the open name), cloud: <unchanged GHS ctx.cloud> })`. `doSave`, `doLoad`, `doDelete`, `refreshProjects` unchanged (no longer called from the page except doLoad / doReset / doExportJSON / doImportJSON). `window.A7PL = { h, store, dlg, pb }`.
- **Behaviour changes (asked for):** Save to the open name never asks (before: "already exists. Overwrite it?"); a new duplicate name at Save as is blocked with "Replace it"; Delete only in Saved projects… (asks about the GitHub copy); Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S.
- **Saved data (§5):** `asce7bldg.projects` ({ name: snapshot() }) and `asce7bldg.autosave` unchanged; GitHub file unchanged; no new key. The panel's open / closed state is kept in `S.open['i-save']` like every other panel (view field, as before).
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change: results identical, localStorage keys identical (`asce7bldg.autosave` byte-identical), Export JSON text (`JSON.stringify(snapshot(),null,2)`, 2,199 chars), report model `a7Model()` (17,744 chars) and results panel text identical; no console errors beyond main. `node tests/smoke/project-library.mjs --tool asce7` (save through the standard Save as on the branch): ALL PASS. `github-sync-tools.mjs --tool asce7`: ALL PASS. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.

## 2026-11-06 — PR: claude/reset-to-new-asce7 (PR #866: https://github.com/mlococo88/All-Structural/pull/866) (RSTN) — "Save and open" card: Reset removed (New does the same; display only, no result change)
- **Engineer:** remove Reset where New does the same (approved 2026-11-06).
- **Comparison (main):** Reset = `doReset()`: `confirm("Reset every input to the defaults? Unsaved work will be lost.")`, then `restore(JSON.parse(JSON.stringify(DEF)))`. New = projectBar `newProject`: asks only when there are unsaved changes (the standard question), then the same `restore(JSON.parse(JSON.stringify(DEF)))`, then no saved project is open (chip "not saved yet"). Same inputs, same autosave (`restore` writes it), same Undo step. Only differences: Reset always asked (its own wording) and left the open project's name in the chip (a following Save would have written the defaults over that saved project).
- **Where:**
  - `function doReset(){ if(!confirm("Reset every input to the defaults? Unsaved work will be lost.")) return;` + `  restore(JSON.parse(JSON.stringify(DEF))); }` removed (no other caller).
  - Anchor `/* STDS (2026-11-05): the standard save (shared/projects-ui.js projectBar)`: `const reset=SharedProjectsUI.button("Reset","Reset every input to the defaults (saved projects are kept)",{cls:"btn"}); reset.onclick=()=>doReset();` → the comment `/* RSTN (2026-11-06): the card's Reset button removed: … */`; in the `projectBar({...})` call `extras:[reset], header:row,` → `header:row,` (the card's third row is gone).
  - PLIB comment: "Opening a saved project, Import JSON and Reset are one step each" → "… and Reset (New since RSTN, 2026-11-06) are one step each".
- **Saved data (§5):** no key or format changed.
- **Formulas, factors, units, code references:** none.
- **Check case:** default project, one number input changed, then main Reset / main New / branch New: snapshot() and every localStorage key identical in all three (hash 27cd792117b3 / storage 1b4fb71c4455), chip "not saved yet", 0 console errors.
- **How verified:** `node tests/check-syntax.mjs "ASCE7-16 Load Generator.html"`: pass. `node tests/smoke/project-library.mjs --tool asce7`: ALL PASS. Main-vs-branch Reset/New script (above). No test or manual text named the Reset button.
- **Other copies:** none.
## 2026-11-06 — PR: claude/hdrs-asce7 (PR #885: https://github.com/mlococo88/All-Structural/pull/885) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project input tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project input tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the STDS block (anchor `/* STDS (2026-11-05): the standard save (shared/projects-ui.js projectBar) over asce7bldg.projects`), in the `SharedProjectsUI.projectBar({...})` call, right after the line `header:row, chipBefore:bu, card:true,` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById("hdrProj"); if(a) a.click(); }, chipHint:"the Project tab (title block; Save and open)",`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Undo · Redo · Save (Ctrl+S) · Saved projects… · Print / PDF · Excel calculation; chip click = Saved projects… dialog. **After:** chip · Undo · Redo · Print / PDF · Excel calculation; chip click = the Project input tab ("Save and open" card first, then the title block, Project field focused), through the click handler of the header link `#hdrProj` (A7HD: `S.itab="proj"; autosave(); buildInputs();`, focus `#tb_project`). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, Dashboard and Site tabs open: click the chip → Project input tab, the "Save and open" card on screen, no dialog; Ctrl+S on the Site tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key, page text, Export JSON (2199 chars) and the printed report text (print media, 88,688 chars) identical; 0 console errors; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/smoke/project-library.mjs --tool asce7`, `github-sync-tools.mjs --tool asce7`, `home-projects.mjs --tool asce7`, `home-sync.mjs --tool asce7`, `phone-layout.mjs --tool asce7`, `check-syntax.mjs`: pass. Tests: `project-library.mjs` gets `openSavedList(p)` (the header button, else the chip then the card's Saved projects…, else the projectBar's dialog), used by its own dialog step and by `github-sync-tools.mjs`, `home-projects.mjs`, `home-sync.mjs`.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/asce7-h1-roof-lateral — A7H1: MWFRS lateral force, roof term normal to the ridge and the end wall parallel to the ridge (review H1; §4; PR #1061: https://github.com/mlococo88/All-Structural/pull/1061)

Basis: ASCE/SEI 7-16 Fig. 27.3-1 and Sec. 27.1.5 (**verify (ASCE 7-16 PDF unreadable)**: the coefficients are the ones already in the tool; the 16 psf wall / 8 psf roof split of 27.1.5 is applied to the projected wall area, which here now includes the end wall above the eave). Code site tag `A7H1`.

### A7H1-1. Roof term, wind normal to the ridge (θ ≥ 10°)   [calc change] [more conservative, or unchanged]
- **Where:** `solve()`, the Sec. 27.1.5 block, `cases.forEach(c=>{ ... })`, anchor `c.Flw = Math.abs(w.qh.q*w.G*c.CpLW)*c.Awall;`.
- **Problem:** the roof term was `|q_h G C_p,max| A_roof`, one largest-magnitude roof coefficient on the projected roof area. On a gable or hip, windward-slope pressure and leeward-slope suction both push downwind, so the net horizontal coefficient is C_p,windward − C_p,leeward. Where the windward slope has a positive C_p (steep roofs) the old term dropped it (unconservative).
- **Before:**
  ```js
    c.Flw = Math.abs(w.qh.q*w.G*c.CpLW)*c.Awall;
    const cpr = c.roofRows ? Math.max(...c.roofRows.map(r=>Math.abs(r.Cp))) : 0;
    c.CpRoofUsed=cpr;
    c.Froof = c.Aroof>0 ? Math.abs(w.qh.q*w.G*cpr)*c.Aroof : 0;
  ```
- **After (summary; see the file at anchor `A7H1: wind normal to the ridge`):** for `c.roofMode==="normal"` with A_roof > 0,
  - Gable / Hip: `C_net = max(C_p,ww,pos − C_p,lw, C_p,ww,neg − C_p,lw, max|C_p|)`; `F_roof = q_h G C_net A_roof`.
  - Monoslope (one plane): wind from the low eave `max(C_p,ww,pos − C_p,L,wall, C_p,ww,neg − C_p,L,wall, |C_p,L,wall|, max|C_p|)` (roof windward, wall strip above the high eave leeward with the wall C_p(L/B)); wind from the high side (−Y for ridge X, −X for ridge Y) `max(0.8 − C_p,lw, max|C_p|)` (strip windward at 0.8, roof leeward).
  - All other cases (hip parallel to its ridge, θ < 10°) keep the old `max|C_p|` term.
  - `c.roofNet = {v, t, ...}` records the governing candidate; `c.CpRoofUsed = C_net`.
- **Decision (pending engineer review):** the old value `max|C_p|` is kept as a floor, so no direction's force goes down. Windward-slope suction (which pulls upwind) is not credited as relief. The monoslope windward strip uses 0.8 at q_h (not q_z integrated); see the review M8 note for hip ends (separate PR).

### A7H1-2. End wall above the eave, wind parallel to the ridge of a gable or monoslope   [calc change] [more conservative]
- **Where:** same block, anchor `A7H1 (2026-11-07): wind parallel to the ridge`, and the new helper `silhouetteProfile(axis)` (just before `function roofZplain`).
- **Problem:** the gable-end triangle (monoslope end wall above the eave) was treated as roof at `max|C_p|` (0.9) and counted at 8 psf in 27.1.5. It is a wall: windward 0.8 with q_z, leeward C_p(L/B) at q_h, and 16 psf in 27.1.5.
- **After:** `c.Atri` = silhouette above the eave; `c.FwwTri` = Σ over silhouette strips of ∫(h_e..z_top) 0.8 G q_z dz × strip width (cumulative trapezoid on 48 height steps); `c.Fww += c.FwwTri; c.Awall += c.Atri; c.Aroof = 0`. The leeward term then uses the larger A_wall, and `F_min = 16 A_wall + 8 A_roof` counts the triangle at 16 psf.
- **Before:** `c.Awall = B h_e`, `c.Aroof = A_sil − A_wall`, triangle in `F_roof` at `max|C_p|`.

### A7H1-3. Display, Excel, text
- Walls tab, Minimum Design Wind Load: worked derivation also for the direction with the largest design force (the W in the combinations) when it differs from the one where the minimum comes closest (`o-minw-w2`); new steps "Projected wall area, including the end wall above the eave", end-wall integral, "Net roof coefficient, wind normal to the ridge" (candidates substituted), and notes. Table caption and the "Interpretation applied" note, User Manual 1.3.6 rewritten to match.
- Excel, MWFRS wall section per direction: new rows `A_end` (when present), `C_roof` (value) and `F_roof = q_h·G·C_roof·A_roof` (live formula); free roof: `F_roof` as a value.
- Hand-off (`buildingLoads`, HANDOFF.md §4.7): unchanged; it carries pressures, not F (checked: payload identical main vs branch in all 9 cases).

### Check cases (main → branch)
- **Gable 12:12**, Melrose defaults, 120 × 50 ft, ridge X, h_e = 36, h = 48.5 ft, q_h = 33.49 psf, G = 0.85.
  - +Y (normal): C_p,ww = 0.306 / 0.000, C_p,lw = −0.600 → C_net = max(0.906, 0.600, 0.600) = 0.906 (was 0.600). F_roof = 33.49·0.85·0.906·3000 = 77,369 lbf (was 51,237). F = 81,890 + 61,485 + 77,369 = **220,743 lbf (was 194,612, +13.4 %)**.
  - +X (parallel): A_end = 625 ft². F_ww,end = ∫0.68 q_z w(z) dz = 13,946 lbf (hand: centroid z = 36 + 25/3 = 44.33 ft, q = 32.86 psf, 0.68·32.86·625 = 13,966). F_lw = 33.49·0.85·0.28·2425 = 19,328. F = 34,121 + 13,946 + 19,328 = **67,395 lbf (was 64,479)**. F_min = 16·2425 = **38,800 (was 33,800)**.
- **Hip 6:12**, same plan: +Y C_net = 0.105 + 0.600 = 0.705 (was 0.600); F 161,316 → 164,770 lbf. ±X unchanged (M8).
- **Monoslope 4:12**: ±X end wall A_end = 416.7 ft²: F 58,673 → 60,635, F_min 32,133 → 35,467; +Y (from the low eave) unchanged 182,775 (floor governs, 0.726); −Y (from the high side) C_net = 0.8 + 0.593 = 1.393: F 182,775 → 220,036 lbf.
- **Review variant B (Adams, gable 4:12, 100 × 60)**: ±X end wall 300 ft²: F 63,778 → 66,367, F_min 25,440 → 27,840; ±Y unchanged 120,614 (floor 0.569 governs; C_p,ww,pos − C_p,lw = 0.526).
- **Default (flat), seismic variant C, Chatham, Site E, Adams flat:** `R` identical (the new fields `Atri`, `FwwTri`, `roofNet` are set only where they apply). The display gains a second worked derivation (direction with the largest design force).

### How verified
- Headless Chromium, `solve()` on main and branch for 9 cases (default, gable 12:12, hip 6:12, monoslope 4:12, variant B, variant C, Chatham Site B, Site E manual, Adams flat): leaf diff of `R` and of the hand-off payload. Moved: only `cases[].{Awall, Aroof, Fww, Flw, Froof, Ftot, Fmin, scale, Fdes, pEquivWall, CpRoofUsed}` and the combination lateral force columns (`items[].F`, `lat`, `latMax`, `gov*.F/lat`) on the sloped cases; hand-off identical.
- Rendered text of every output tab and the Report for the 9 cases: 0 console errors, 0 KaTeX errors; differences only in the Minimum Design Wind Load panel and the Combinations lateral column.
- Excel workbook built for all 9 cases (`buildWorkbook` + `writeBuffer`, no error).
- `node tests/check-syntax.mjs` (95 files pass), `tests/smoke/project-library.mjs --tool asce7` (ALL PASS), `tests/smoke/phone-layout.mjs --tool asce7` (390 / 768 px pass), `tests/engine/run.mjs handoffs` (10 passed).
- **Other copies:** none.

## 2026-11-07 — PR: claude/asce7-h2-same-sign — A7H2: roof C_p interpolation only between values of the same sign (review H2; §4; PR #1066: https://github.com/mlococo88/All-Structural/pull/1066)

### A7H2-1. Same-sign interpolation of the windward roof C_p, wind normal to the ridge   [calc change] [more conservative]
- **Where:** `solve()`, Sec. E.6 roof block, anchor `const across=(pull`, and the call `const wn=across(k=>at60(Tn.ww[k].neg,0.0)`; `renderRoof` two-step interpolation table, anchor `"Windward, positive Cₚ"}].concat(c.hlTrace.wp.per`.
- **Problem:** the windward coefficient was interpolated on θ inside each h/L row and then linearly across h/L with no sign check. Fig. 27.3-1 (note) allows interpolation only between values of the same sign, with 0.0 assumed where no value of that sign is given. For 15° < θ < 20° with 0.25 < h/L < 0.5, and 20° < θ < 25° with 0.5 < h/L < 1.0, the "positive" windward value came out negative or too small (unconservative for downward wind and, since A7H1, for the lateral roof term).
- **Governing provision:** ASCE/SEI 7-16 Fig. 27.3-1, roof pressure coefficients, note on interpolation (**verify (ASCE 7-16 PDF unreadable)**; the existing code comment at `at60` already cites the same note for the 45°–60° step).
- **Before:**
  ```js
      const across=(pull)=>{
        const per=grp.map(k=>tblPick(Tn.theta,pull(k),g.theta,S.tblMode).v);
        const r=tblPick(keys,per,c.hL,S.tblMode);
        return {v:r.v, per:per, i0:r.i0, i1:r.i1, f:r.f};
      };
      ...
      const wn=across(k=>at60(Tn.ww[k].neg,0.0)), wp=across(k=>at60(Tn.ww[k].pos,0.6));
  ```
- **After:** a helper `sameSign(ks,vs,x,sign)` picks as before (`tblPick`, both the interpolate and the conservative mode). When the two bracketing values differ in sign, the one of the other sign (sign = +1 for the positive set, −1 for the negative set) is replaced by 0.0 and the pick is redone. Both steps (θ within a row, then across h/L) use it: `across(pull,sign)`, `wn=across(...,-1)`, `wp=across(...,+1)`. The trace gains `sub` (the per-row entries taken as 0.0; only when non-empty), and the Roof tab table shows "−0.056 → 0.000*" with a footnote.
- **Check case (review variant B):** Adams, gable 4:12 (θ = 18.43°), 100 × 60 ft, ridge X, h_e = 24 ft, h = 29 ft, wind ±Y, h/L = 0.483, q_h = 38.40 psf, GC_pi ±0.18.
  - θ step: h/L ≤ 0.25 row 0.0 → 0.2 gives 0.137; h/L = 0.5 row −0.18 → 0.0 gives −0.056.
  - Before: 0.137 + (−0.056 − 0.137)(0.932) = **−0.043**; p(−GC_pi) = 38.40·0.85·(−0.043) + 38.40·0.18 = **5.49 psf**.
  - After: signs differ → −0.056 taken as 0.0: 0.137·(1 − 0.932) = **+0.009**; p(−GC_pi) = **7.21 psf**; p(+GC_pi) −8.33 → −6.61 psf.
  - Hand-off `roofDown` 5.49 → 7.21 psf. Max net downward LRFD-3W (drift peak, local) 251.45 → 252.31 psf. A7H1 roof term C_net 0.569 (floor) → 0.009 + 0.569 = 0.578: F_roof 18,560 → 18,859 lbf, F(±Y) 120,614 → 120,913 lbf.
  - Negative windward set unchanged (−0.485).
- **How verified:** headless Chromium, main vs branch, 9 cases (default, gable 12:12, hip 6:12, monoslope 4:12, variant B, variant C, Chatham, Site E, Adams flat): leaf diff of `R` and the hand-off: only variant B moved (the values above, and the combinations that use them). Rendered text of all tabs and the Report: 0 console errors, 0 KaTeX errors. Excel built for all cases. `check-syntax`, `project-library --tool asce7`, `phone-layout --tool asce7`, `engine handoffs`.
- **Other copies:** none.

## 2026-11-07 — PR: claude/asce7-m1m2-ma-seismic — A7M1 + A7M2: 780 CMR 1613.1 (no SDC A in Massachusetts) and the 780 CMR amendments to Table 12.2-1 (review M1, M2; §4; PR #1069: https://github.com/mlococo88/All-Structural/pull/1069)

Basis: 780 CMR 10th Ed. (Massachusetts amendments to IBC 2021), Ch. 16: 1613.1 and the "ASCE 7, Table 12.2-1" limitations amendment with its Notes 1 and 2 (checked in the 10th Ed. PDF, pp. 95–97). The Table 12.2-1 row IDs used by the tool's rows (C.7, H) follow ASCE 7-16 numbering (**verify (ASCE 7-16 PDF unreadable)**).

### A7M1. Seismic Design Category A is assigned B in Massachusetts   [calc change: label, screen, hand-off] [more conservative]
- **Where:** `solve()`, Sec. E seismic block, after the line anchored `if(site.S1>=0.75){ sq.SDC=`; seismic tab panel `o-se2` after `if(q.sdcOverride) note(b,esc(q.sdcOverride),"w");`; report step `id:"se.SDC"`; Excel `out("SDC","Governing seismic design category"`.
- **Before:** `sq.SDC` = the more severe of Tables 11.6-1 / 11.6-2 (or E/F for S_1 ≥ 0.75), which can be "A".
- **After:**
  ```js
    if(S.jur==="MA" && sq.SDC==="A"){ sq.sdcASCE="A"; sq.SDC="B"; sq.sdcMA="780 CMR 1613.1 (Massachusetts amendment): ..."; }
  ```
  The seismic tab shows the note (ASCE gives A, B is used; V unchanged); the report step adds "780 CMR 1613.1"; the Excel SDC cell becomes `IF(<old formula>="A","B",<old formula>)` under MA.
- **Provision:** 780 CMR 1613.1 (10th Ed.): SDC A shall not be used in the Commonwealth; a structure that could satisfy SDC A is assigned SDC B.
- **Check case:** Chatham, Site B (S_s = 0.140, S_1 = 0.046, F_a = 0.9, F_v = 0.8 as coded): S_DS = ⅔·0.9·0.140 = 0.084 < 0.167 → A; S_D1 = ⅔·0.8·0.046 = 0.0245 < 0.067 → A. Before: SDC **A** (dashboard, seismic tab, hand-off `seismic.SDC = "A"`). After: SDC **B**, hand-off "B". C_s = 0.0278, V = 33.39 k unchanged (no SDC-dependent term in the ELF here).

### A7M2. 780 CMR amendments to Table 12.2-1 in the system screen   [check logic change] [more conservative]
- **Where:** new `SFRS_MA` table and `sfrsLimits(S)` after `const SFRS=[...]` (anchor `/* A7M2 (2026-11-07): 780 CMR 10th Ed.`); `solve()` screen anchor `/* Table 12.2-1 screening: is the system permitted`; seismic tab panel `o-se4` screening table (anchor `const SLE=sfrsLimits(S)`).
- **Before:**
  ```js
    const sf=SFRS.find(r=>r[0]===S.sfrs);
    const lim=sf&&sf[4]?sf[4][sq.SDC]:undefined;
  ```
- **After:** `const SL=sfrsLimits(S); const lim=SL?SL.lim[sq.SDC]:undefined;` where under MA the ASCE limits are overlaid with
  - C.7 Ordinary RC moment frame: B → **NP**;
  - H Steel systems not specifically detailed: B → **100 ft**, C → **65 ft**, and Note 2.
  The error messages name "Table 12.2-1 as amended by 780 CMR (Massachusetts, row …)". For H in SDC B or C under MA an advisory notice (`R.warn`) and a seismic-tab note state Note 2 (connections, including to foundations, for 2× the seismic forces with the stated caps; AISC 341 D1.4a columns; no K-bracing; V / inverted-V beam rules); the tool does not apply the factor 2. The screening table shows the ASCE row and the amended row (used).
- **Not covered (rows not offered by the tool):** A.3, A.4, A.9, A.10, A.11, A.13, A.14, A.17, B.6, B.7, B.18–B.20, B.24, E.3, F; Note 1 (A.17, B.24); the Table 12.14-1 amendments (the tool does not use 12.14). Note p wording change has no effect here.
- **Check cases:**
  - Methuen (S_s 0.372, S_1 0.078), Site D, system H, h_n = 70 ft: F_a = 1.502, S_DS = 0.373 → SDC C (S_D1 = 0.125 → B). Before: "permitted, no height limit". After: **error** "limits … to 65 ft in SDC C; h_n = 70.00 ft" (calculation blocked).
  - Melrose default with Ordinary RC moment frame, SDC B. Before: permitted. After: **error** NP (row C.7).
  - Default project (system H, SDC B, h_n = 36 ft): permitted up to 100 ft; Note 2 advisory added; every computed number identical.
  - The same Methuen numbers entered under "Other" jurisdiction: unchanged (NL).

### How verified
- Headless Chromium, main vs branch, 13 cases (the 9 earlier ones plus Methuen h_n 70, ORC frame, Other-jurisdiction h_n 70): leaf diff of `R` and the hand-off. Moved: `seis.SDC` (Chatham only, A → B; hand-off SDC), `seis.sysLimit`, new `seis.sdcASCE/sdcMA`, `R.warn` (Note 2), the two new errors. No load, pressure, C_s or V moved.
- Rendered text of every tab and the Report: 0 console errors, 0 KaTeX errors. Excel built for all cases.
- `check-syntax` (pass); `project-library --tool asce7`: against main its result comparison differs only by the Note 2 advisory (`R.warn`) and `seis.sysLimit` (NL → 100), as intended; with `--a HEAD` (same calculation both sides) ALL PASS, so the save / open / undo paths are unaffected; `phone-layout --tool asce7` pass; `engine handoffs` 10 passed.
- **Other copies:** none.

## 2026-11-07 — PR: claude/asce7-m3m4-elf-permitted — A7M3 + A7M4: ELF permission checks, Sec. 11.4.8 Exception 3 (Site E, S_1 ≥ 0.2) and Table 12.6-1 (review M3, M4; §4; PR #1074: https://github.com/mlococo88/All-Structural/pull/1074)

### A7M3 / A7M4. ELF procedure permitted?   [check logic change] [more conservative]
- **Where:** `solve()`, new block just before `/* manually entered hazard data */` (anchor `/* A7M3 + A7M4 (2026-11-07)`); seismic tab panel `o-se4` before `eq(b,"Base value"` (anchor `if(q.elf && (q.elf.siteE`); the "Not Included in the Seismic Module" note; User Manual 8.1; Excel seismic section (two `statusRow`s before the Sec. 11.6 note row); new input `S.irreg` (DEF, anchor `irreg:"none"`) on the Seismic input tab, "Weight and Period" panel.
- **Before:** no check. The seismic tab said Sec. 12.6 "must also be checked"; Site E with S_1 ≥ 0.2 gave only the Sec. 11.4.8 "Review" flag and a base shear.
- **After:** with T = max(T_used, C_u·T_a) and T_s = S_D1/S_DS:
  - **Sec. 11.4.8 Exception 3** (Site Class E, S_1 ≥ 0.2, no site-specific analysis): ELF permitted only if T ≤ T_s; otherwise a blocking check "ELF not permitted …".
  - **Table 12.6-1** (SDC D, E, F): ELF permitted if any of: Risk I/II and ≤ 2 levels; light-frame system; no irregularity and h_n ≤ 160 ft; no irregularity, h_n > 160 ft and T < 3.5T_s; only horizontal 2–5 / vertical 4, 5a, 5b irregularities and h_n ≤ 160 ft. Otherwise a blocking check. The seismic tab shows the T_s step, the condition table and the verdict; Excel shows the status rows.
  - Both use the existing cross-tab check mechanism (`xc("err",…)`, shown as "Blocked" on the dashboard and in the checks), like the Table 12.2-1 screen. They do not stop the rest of the calculation (`R.xBlocked` is not consumed anywhere), so wind and snow stay available; the seismic tab states that the base shear shown is not admissible.
  - `R.seis.elf` is set only when a check applies (SDC D–F or Site E with S_1 ≥ 0.2); otherwise `R` is unchanged.
- **Decisions (pending engineer review):** T for both checks is the larger of the period used and C_u·T_a (conservative). Irregularities are a user input (`none` / `limited` / `other`, default `none`: saved projects without the field read `none`, i.e. the assumption the tool made before, now stated); the tool does not evaluate Tables 12.3-1/12.3-2. "Two stories" is taken as the number of levels with weight in the story schedule.
- **Provisions:** ASCE/SEI 7-16 Sec. 11.4.8 Exception 3 and Sec. 11.4.6 (T_s); Table 12.6-1; Sec. 12.6 (**verify (ASCE 7-16 PDF unreadable)**; the three Sec. 11.4.8 exceptions as summarised in the IBC 2018→2021 changes PDF, slide "Site-Specific Hazard Analysis Requirements"). That slide groups Exception 2 under "Site Class D & E"; the tool applies Exception 2 to Site D only (unchanged) — open item for the engineer.
- **Check cases (main → branch):**
  - Manual S_s = 0.6, S_1 = 0.3, Site E, h_n = 200 ft, one level, Risk II (review M3 case): F_a = 1.54, F_v = 2.8: S_DS = ⅔·1.54·0.6 = 0.616, S_D1 = ⅔·2.8·0.3 = 0.560; T_s = 0.909 s; T_a = 0.02·200^0.75 = 1.064 s, C_u = 1.4, C_uT_a = 1.489 s. Before: V = 210.59 k, "Review" only. After: **blocking** "ELF not permitted: Site Class E …, T = 1.489 s > T_s = 0.909 s". (Table 12.6-1 is met: Risk II, one level.)
  - Same, h_n = 30 ft: T = 0.359 s ≤ 0.909 s → permitted; nothing moves except the new display.
  - Review variant C (S_s 1.2, S_1 0.5, Site D, Risk IV, SCBF, h_n 100 ft, 5 levels, SDC D): T_s = 0.600/0.816 = 0.735 s, T = max(0.632, 1.4·0.632 = 0.885) = 0.885 s; regular, h_n ≤ 160 ft → **permitted**; V = 1020 k unchanged.
  - Variant C with irregularity "other": **blocking** "ELF not permitted in SDC D (Table 12.6-1)".
  - Default, B, gable, hip, monoslope, Chatham, Methuen, ORC: `R` identical.
- **How verified:** headless Chromium main vs branch, 16 cases, leaf diff of `R` + hand-off (moved only as above; the hand-off gains a note line where a check fails); rendered text of every tab and the Report (0 console / KaTeX errors); Excel built in all cases; `check-syntax`, `project-library --tool asce7`, `phone-layout --tool asce7`, `engine handoffs`.
- **Saved data:** one new optional field `irreg` in the project / autosave JSON (`asce7bldg.*`); older saves open with `none`. No key or existing field changed.
- **Correction to the A7M1/M2 entry above:** its check case says the Table 12.2-1 error "blocks the calculation". It shows as a blocking check ("Blocked" on the dashboard); like every `xc("err",…)` check it does not stop the other results. Nothing was changed for this.

## 2026-11-07 — PR: claude/asce7-m5-snow-in-w — A7M5: 20 % of the design snow in the effective seismic weight where p_f > 30 psf (review M5; §4; PR #1076: https://github.com/mlococo88/All-Structural/pull/1076)

### A7M5. Snow in W, Sec. 12.7.2   [calc change] [more conservative]
- **Where:** `solve()` seismic block, anchor `sq.Wt=S.seisW;` (now preceded by the `A7M5` block) and the level list just after `const lv=S.levels.filter(l=>l.w>0)`; seismic tab panel `o-se5` (new first step); Excel seismic section, the `inp("Wt",…)` row; new input `S.snowInW` (DEF, Seismic input tab, "Weight and Period" panel).
- **Before:**
  ```js
    sq.Wt=S.seisW;
    sq.Vbase=sq.Cs*sq.Wt;
  ```
  W was the entered value only; nothing added snow where p_f > 30 psf.
- **After:** where `R.snow.pfDes > 30` and `S.snowInW` is false: `W_s = 0.2 × R.snow.balanced × plan area / 1000` (kip); `W = S.seisW + W_s`; W_s is also added to the highest level with weight (its `w`, with `wIn` / `wSnow` recorded), so C_vx and F_x include it. Worked step "Snow in the effective seismic weight" with a note; Excel rows W_in, p_s, A, `W_s = 0.2·p_s·A/1000`, `W = W_in + W_s` (live formulas). With the box ticked, a note states that the entered weights include it.
- **Decisions (pending engineer review):** trigger on the design flat roof snow p_f,des (with the 780 CMR Table 1604.11 minimum), amount on the balanced design snow (with the minimum and rain-on-snow where they apply) over the full plan area, all of it at the highest level; the default adds it (old saves have no `snowInW` and so get it added: the §4 change). A project whose W already includes snow should tick the new box.
- **Provision:** ASCE/SEI 7-16 Sec. 12.7.2, item 4 (**verify (ASCE 7-16 PDF unreadable)**).
- **Check cases (main → branch):**
  - Variant B (Adams, p_f = 45.44 psf, 100 × 60 ft, W = 1200 k, one level): W_s = 0.2·45.44·6000/1000 = 54.52 k; W = 1254.52 k; C_s = 0.0747; **V = 89.60 → 93.67 k**; M_base 2150.40 → 2248.11 k-ft.
  - Variant C (manual p_g 40, Risk IV: p_f = 0.7·1.2·40 = 33.6 psf): W_s = 0.2·33.6·6000/1000 = 40.32 k; W = 5040.32 k; **V = 0.204·5040.32 = 1028.23 k (was 1020.00)**; roof F_x 348.77 → 360.79 k.
  - Adams flat (p_f,des = 40 psf): W_s = 48 k; V = 71.68 → 74.55 k.
  - Default Melrose (p_f,des = 30.00, not > 30): unchanged; likewise gable/hip/monoslope Melrose, Chatham, Site E cases.
- **How verified:** headless Chromium, main vs branch, 16 cases: leaf diff of `R` + hand-off (moved: W, V, level forces, story shears and moments, the seismic lateral column of the combinations; hand-off unchanged); rendered text of every tab and the Report (0 console / KaTeX errors); Excel built in all cases; `check-syntax`, `project-library --tool asce7`, `phone-layout --tool asce7`, `engine handoffs`.
- **Saved data:** new optional field `snowInW` (default false); no key or existing field changed.

## 2026-11-07 — PR: claude/asce7-low-text — A7L1–L6: stale scope text, Fig. 26.8-1 caption, health-care debris basis, Site E message, slippery-surface conditions (review L1–L6; PR #1078: https://github.com/mlococo88/All-Structural/pull/1078)

### A7L1. Stale "drift not generated" statements   [text only]
- **Where / before → after:**
  - `renderSnow`, Design Snow Summary note, anchor `note(b,"Sliding snow (Sec. 7.9), "+` — before `"Drift against parapets, adjacent higher roofs and projections (Sec. 7.7, 7.8), sliding snow (Sec. 7.9), "+`; after `"Sliding snow (Sec. 7.9), "+`.
  - Excel "Assumptions and Limitations": `"Snow drift, sliding snow, partial loading and ponding are not addressed."` → `"Sliding snow, partial loading and ponding are not addressed (drifts at parapets, projections, lower and adjacent roofs are in the Snow section)."`
  - Report disclaimer (`{title:"Disclaimer"`): `Snow drift and sliding snow, partial loading, …` → `Sliding snow, partial loading, …`.
- The tool generates Sec. 7.7 / 7.8 drifts (parapet, projection, lower roof, adjacent structure); the old text said it did not.

### A7L2. Topographic multipliers caption   [citation]
- `renderWindP` panel `o-wp2`: `"Table 26.8-1 — topographic multipliers"` → `"Fig. 26.8-1 — topographic multipliers"`. In ASCE 7-16 the multipliers are part of Fig. 26.8-1 (**verify (ASCE 7-16 PDF unreadable)**). No value changed.

### A7L3. Table 12.2-1 A.2 ordinary RC shear wall (bearing wall), SDC C = NP   [no change]
- **Decision (pending engineer review):** kept NP in SDC C (conservative screen). The review reads ASCE 7-16 as NL in B and C; it could not be verified (ASCE 7-16 PDF unreadable). If the printed table gives NL for C, change `{B:"NL",C:"NP",…}` to `{B:"NL",C:"NL",…}` on the `SFRS` row `"Ordinary reinforced concrete shear wall, bearing wall system (A.2)"`.

### A7L4. Wind-borne debris: Risk Category III health care facilities   [check logic] [more conservative where ticked]
- **Where:** `solve()` E.3, anchor `dbr.Vbasis =`; input `chk("healthCare", …)` in the Glazing and Wind-Borne Debris panel (shown for Risk Category III); DEF `healthCare:false`.
- **Before:** `dbr.Vbasis = (S.risk==="IV") ? "III" : (S.risk==="I" ? "I" : "II");`
- **After:** `dbr.Vbasis = (S.risk==="IV" || (S.risk==="III" && S.healthCare)) ? "III" : (S.risk==="I" ? "I" : "II");`
- **Provision:** ASCE/SEI 7-16 Sec. 26.2 definition of wind-borne debris regions (**verify**); 2018 IBC Ch. 2 "Wind-borne debris region" (read: Risk Category III health care facilities and Risk Category IV use the Risk Category III map). The tool's own text already said so; the input was missing.
- **Check case:** Chatham, Risk Category III, within 1 mile of the coast. Unticked: V_dbr = 132 mph (RC II), coastal trigger yes, 140 mph trigger no. Ticked: V_dbr = 140 mph (RC III), both triggers yes. Region status unchanged here (already in by the coastal trigger).
- **Saved data:** new optional field `healthCare` (default false = previous behaviour).

### A7L5. Site E with 0.75 < S_s < 1.0   [message only]
- `solve()`, the `ssReason` "Table 11.4-1 or 11.4-2 marks this combination…" message gains, for Site E with 0.75 < S_s < 1.0: Supplement No. 3 tabulates F_a = 1.2 at S_s ≥ 1.0 for T_s, the SDC, interpolation and the Sec. 11.4.8 exceptions (IBC 2018→2021 changes PDF); the tool does not use it and stays blocked (conservative).
- Check: manual S_s = 0.85, S_1 = 0.1, Site E: still no coefficient; message extended.

### A7L6. Slippery-surface conditions   [text only]
- Snow input tab, after `chk("slippery","Unobstructed slippery surface (Fig. 7.4-1)")`: a hint states the Fig. 7.4-1 conditions (unobstructed slippery surface, examples; a membrane with embedded aggregate or mineral granules is not slippery; warm roof C_t ≤ 1.0 also needs R ≥ 30 ft²·h·°F/Btu unventilated or R ≥ 20 ventilated) — **verify (ASCE 7-16 PDF unreadable)**.

### Also
- Seismic input hint `"This tool does not check that the system is permitted …"` was stale since the Table 12.2-1 screen: now says the system is screened against Table 12.2-1 (with the 780 CMR amendments under MA), footnote exceptions not evaluated.

### How verified
- Headless Chromium main vs branch, 19 cases: `R` and hand-off identical except Chatham RC III health care (`dbr.Vbasis/Vdbr/trig140`, as above) and the Site E S_s = 0.85 message. Rendered text of every tab and the Report: only the strings above changed; 0 console / KaTeX errors. Excel built. `check-syntax`, `project-library --tool asce7` (ALL PASS), `phone-layout --tool asce7`, `engine handoffs`.

## 2026-11-07 — PR: claude/asce7-m8-hip-ends — A7M8: hip roof, wind parallel to the ridge: hip-end planes take the normal-to-ridge C_p (review M8; §4; PR #1083: https://github.com/mlococo88/All-Structural/pull/1083)

### A7M8. Hip-end planes   [calc change] [more conservative]
- **Where:** `solve()` E.6: new closure `normCp()` (anchor `/* A7M8 (2026-11-07): the Fig. 27.3-1 normal-to-ridge roof coefficients`) holding the existing normal-to-ridge lookup (moved, unchanged: `sameSign`, `across`, `at60`, `wn`, `wp`, `lw`); the normal branch now calls it (`const {wn,wp,lw,keys}=normCp();`). In the parallel branch, after the band rows (anchor `A7M8 (2026-11-07): hip roof, wind parallel to the ridge`), for `S.roofType==="Hip" && !c.normalToRidge && g.theta>=10`: `c.hipEnd={neg,pos,lw,trace}` and three rows appended to `c.roofRows` ("Windward hip end, negative C_p", "Windward hip end, positive C_p", "Leeward hip end", flagged `hip:true`). The A7H1 lateral block (anchor `(c.roofMode==="normal" || c.hipEnd)`) uses the hip-end coefficients for the net roof term. Roof tab: a hip-end coefficient table before "Design roof pressures"; Walls tab worked step titled for hip ends; the 2-D section diagram ignores the hip rows (`filter(r=>!r.hip)`).
- **Before:** for wind parallel to the ridge of a hip roof, every roof surface took the distance-band (all-suction) coefficients; no positive C_p acted on the hip ends; the lateral roof term used max|C_p| of the bands.
- **After:** the hip-end planes take the Fig. 27.3-1 normal-to-ridge values at θ and this direction's h/L (both windward values; A7H2 same-sign interpolation; θ ≥ 60° → 0.01θ). Their pressures enter the roof pressure table, the combinations (gravity and uplift) and the hand-off envelope; the lateral roof term becomes `max(C_ww,pos − C_lw, C_ww,neg − C_lw, max|C_p|)` like A7H1.
- **Decision (pending engineer review):** C27.3 / common practice reading (verify, ASCE 7-16 PDF unreadable); the side slopes keep the band values; the 3-D view still colours the whole roof by the bands for this direction (display only).
- **Check cases (main → branch):**
  - Hip 6:12, Melrose 120 × 50 ft, ridge X, +X: θ = 26.57°, h = 42.25 ft, h/L = 0.352. Positive windward: h/L ≤ 0.25 row 0.3, h/L = 0.5 row 0.2 → 0.3 − 0.1·(0.102/0.25) = 0.259; negative −0.200 / −0.269 → −0.228; leeward −0.600. New downward pressure p = 33.0·0.85·0.259 + q_i·0.18 → hand-off `roofDown` **8.76 → 13.02 psf** (basis now "+X, Windward hip end, positive C_p, −GCpi"); max LRFD net downward 107.23 → 109.35 psf. Lateral: C_net = max(0.859, 0.372, 0.900) = 0.900 (floor) → F unchanged 55,833 lbf.
  - Hip 12:12: +X h/L = 0.404, positive 0.400, leeward −0.600 → C_net = 1.000 (was 0.900): F_roof 16,012 → 17,791 lbf, F 64,479 → 66,258 lbf; `roofDown` 14.74 → 17.41 psf.
  - Hip 4:12 Adams (variant B plan): `roofDown` 5.29 → 7.83 psf; lateral unchanged (floor 0.900).
  - All gable, monoslope, flat and seismic cases: `R` identical (the refactor into `normCp` moved no value).
- **How verified:** headless Chromium main vs branch, 21 cases: leaf diff of `R` and hand-off (only the hip cases moved); rendered text of all tabs and the Report (0 console / KaTeX errors); Excel built; `check-syntax`, `project-library --tool asce7` (ALL PASS), `phone-layout --tool asce7`, `engine handoffs`.

## 2026-11-07 — PR: claude/asce7-m9-ch29 — A7M9: Ch. 29 round sections D√q_z, signs and walls Case B and Case C computed (review M9; §4; PR #1092: https://github.com/mlococo88/All-Structural/pull/1092)

Basis: ASCE/SEI 7-16 Fig. 29.3-1 (Cases A, B, C; Case C table and the (1.8 − s/h) reduction) and Fig. 29.4-1 (round sections, D√q_z) — **verify (ASCE 7-16 PDF unreadable)**. The Case C values are recalled from the figure (unchanged in substance since ASCE 7-05 Fig. 6-20); they must be checked against the printed 7-16 before relying on Case C.

### A7M9-1. Round members: D√q_z   [calc change] [more conservative]
- **Where:** `solve()` E.8, after `o.q=qAt(o.zRef,kd);` (anchor `A7M9: Fig. 29.4-1 round sections`); `renderElem` member branch, step after "Projected area".
- **Before:** the C_f row was whatever the user picked; D√q_z was never computed, so "moderately smooth / rough / very rough" could be used where D√q_z ≤ 2.5.
- **After:** for a "Round…" section, `o.Dsq = D·√q_z` (D ft, q_z psf at the reference height). If D√q_z ≤ 2.5 and the row picked is not the "D√q_z ≤ 2.5" row, `C_f = max(selected, ≤ 2.5 row)` with a message; if D√q_z > 2.5 and the ≤ 2.5 row was picked, it is kept (not smaller) with a message.
- **Decision (pending engineer review):** the larger of the two rows rather than the ≤ 2.5 row alone (the very rough row exceeds it at h/D 1 and 7).
- **Check case:** pipe D = 3 in (0.25 ft), 0–10 ft, moderately smooth, Melrose: q_z = 30.77 psf (K_d = 1.0), D√q_z = 0.25·√30.77 = 1.387 ≤ 2.5; h/D = 40 → h/D = 25 column: C_f 0.700 → **1.200**; F = 46 → **78 lbf**. A 48 in rough stack 0–60 ft: D√q_z = 23.9 > 2.5, unchanged.

### A7M9-2. Signs / walls Case B   [new output]
- **Where:** E.8 wall branch (`o.caseB={e:0.2*e.B}`; `o.caseB.MT=o.F*o.caseB.e` after F); `renderElem` replaces the "Case B … is not generated" note with the Case B step.
- **After:** Case B = the Case A force with its resultant 0.2B horizontally off the geometric center; the tool reports e = 0.2B and M_T = F·e. (The old note said "0.2B from the windward edge"; corrected to "off the geometric center", verify.)
- **Check case:** sign 40 × 10 ft, 10–20 ft above grade, Melrose: F = 16,063 lbf; e = 8.00 ft; M_T = 128,506 lbf·ft.

### A7M9-3. Signs / walls Case C, B/s ≥ 2   [new output] [more conservative]
- **Where:** new table `CF_CASEC` (anchor `/* A7M9 (2026-11-07): Fig. 29.3-1 Case C`, before the seismic tables); E.8 wall branch (anchor `A7M9: Case C for B/s >= 2`) and after F (region pressures, forces, total, resultant); `renderElem` Case C table and total step.
- **Before:** `"B/s ≥ 2 requires Fig. 29.3-1 Case C to be investigated as well; Case C is not generated."` (warning only).
- **After:** for 2 ≤ B/s ≤ 10: regions 0–s, s–2s, 2s–3s, 3s–10s (truncated at B), C_f interpolated on B/s (a region absent in the lower column takes the next defined column), × (1.8 − s/h) where s/h > 0.8; p_i = q_h·G·C_f,i, F_i = p_i·A_i, F_C = ΣF_i, x_R = ΣF_i·x_i/F_C. For B/s > 10 a warning says Case C must be done by hand (the B/s = 13 and ≥ 45 columns are not tabulated here).
- **Check case:** the 40 × 10 ft sign (B/s = 4, s/h = 0.5): q = 27.79 psf, G = 0.85. C_f 2.90 / 1.90 / 1.30 / 1.10 → p = 68.50 / 44.88 / 30.71 / 25.98 psf on 100 ft² each → F_C = **17,008 lbf** (Case A 16,063 lbf), x_R = 15.83 ft from the windward edge. A 150 × 10 ft billboard (B/s = 15): warning, Case C by hand.
- No Excel section exists for Ch. 29 elements; nothing was added there.

### How verified
- Headless Chromium main vs branch, 23 cases including 6 elements: `R` identical except the element fields above (`cf/p/F` for the small pipe only; new `caseB`, `caseC`, `Dsq`, messages); rendered text of all tabs and the Report (0 console / KaTeX errors); Excel built; `check-syntax`, `project-library --tool asce7` (ALL PASS), `phone-layout --tool asce7`, `engine handoffs`.

## 2026-11-07 — PR: claude/asce7-partial-snow — A7P1: Sec. 7.5 partial loading reported as a load pattern (review M6 backlog; PR #1100: https://github.com/mlococo88/All-Structural/pull/1100)

### A7P1. Partial loading   [new output] [no existing result changed]
- **Where:** `solve()` snow block after `sn.balanced=…` (anchor `A7P1 (2026-11-07): Sec. 7.5 partial loading`): `sn.partial={full:sn.ps, half:0.5*sn.ps, gableExempt:(Gable && θ ≥ 2.38°)}`; `renderSnow` new panel `o-snpl` "Partial Loading" before "Design Snow Summary"; Excel snow section rows `psPL`, `phPL = 0.5*psPL` and a note row (replacing the "partial loading … not generated" row).
- **Text updated (partial loading removed from the "not generated" lists):** Snow summary note, User Manual Part 1 exclusions list, Report disclaimer, Report Notes "Warnings and assumptions" (that string also still said "Snow drift and sliding snow" — corrected to "Sliding snow", completing A7L1), Excel "Assumptions and Limitations".
- **Provision:** ASCE/SEI 7-16 Sec. 7.5 and Fig. 7.5-1; the exemption for members spanning perpendicular to the ridge of gable roofs with θ ≥ 2.38° (1/2 on 12) — **verify (ASCE 7-16 PDF unreadable)**.
- **Decision (pending engineer review):** reported as a pattern (full p_s / 0.5 p_s, without the p_m minimum and without the rain-on-snow surcharge) for the member analysis; not carried into the combinations or the `buildingLoads` hand-off (HANDOFF §4.7 `S` stays the balanced load).
- **Check cases:** Melrose default: p_s = 28.00 psf, half 14.00 psf. Variant B (gable 4:12): p_s = 45.44, half 22.72 psf; gable exemption noted (θ = 18.43° ≥ 2.38°).
- **How verified:** headless Chromium main vs branch, 20 cases: `R` identical except the new `snow.partial`; hand-off identical; rendered text of all tabs and the Report: only the new panel, the text above and the Report section numbering after Snow (9.7 → 9.8 for Design Snow Summary); 0 console / KaTeX errors; Excel built. `check-syntax`; `project-library --tool asce7` against main differs only by `R.snow.partial` (intended), and with `--a HEAD` (same calculation) passes; `phone-layout --tool asce7`; `engine handoffs`.
## 2026-11-07 — PR: fix/report-plaintext-tex (PR #1138: https://github.com/mlococo88/All-Structural/pull/1138) — the plain text this tool compares keeps its pre-TXP form (shared/steps.js TXP; no change on screen or in print)
### Where
- `a7xInline` (plain text of a KaTeX node in the Report harvest). Anchor text: `legacy` next to the call below.
- Before: `{ const t=a7xTeX(n); s+=rich?"$"+a7xLite(t)+"$":SharedSteps.toText(a7xLite(t)); return; }`
- After: `{ const t=a7xTeX(n); s+=rich?"$"+a7xLite(t)+"$":SharedSteps.toText(a7xLite(t),{legacy:true}); return; }`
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

## 2026-11-08 — PR: nl-asce7 (PR #1206: https://github.com/mlococo88/All-Structural/pull/1206) — A7NL-1: long notes as a bold lead and a list, part 1 (display only, no result change)

### A7NL-1. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07/08):** "split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long" (all apps). Reference: Spread Footing SFNL (#1167).
- **Rule used:** a note is long if it is over about 300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a one-line bold lead, then a list with bold lead words. Action items ("Confirm …") go on their own line at the top, in the warning-note style, unless moving them would put a number ahead of earlier numbers. Every sentence, number, citation and link is kept, in the same order, so the digit sequence of the page and Report is unchanged.
- **Helpers** (after `function note(`), anchor `/* A7NL (2026-11-08, engineer`:
  ```js
  function a7NL(lead,items,o){ o=o||{}; const L=o.ol?"ol":"ul";
    const li=(items||[]).filter(Boolean).map(x=>"<li>"+(Array.isArray(x)?'<b class="a7NLk">'+x[0]+"</b> "+x[1]:x)+"</li>").join("");
    return (o.act||[]).filter(Boolean).map(a=>'<div class="a7NLa">'+a+"</div>").join("")+(lead?'<div class="a7NLl">'+lead+"</div>":"")+(li?"<"+L+' class="a7NLu">'+li+"</"+L+">":""); }
  function noteNL(host,lead,items,kind,o){ host.appendChild(el("div","note a7NL"+(kind?" "+kind:""),a7NL(lead,items,o))); }
  const A7WNL=new Map();   // R.warn string -> [lead, items, o]: display form of a long warning
  ```
  A note `note(b,"A. B. C.",k)` becomes `noteNL(b,"A.",[["Lead:","b."],["Lead:","c."]],k)`.
- **CSS** (after `.note b{…}`): `.a7NL .a7NLl` (bold lead), `.a7NL .a7NLl .a7NLn` (plain second half of a lead), `.a7NL .a7NLu` / `>li` (list), `.a7NL .a7NLa` (action line: `--warnbg`, left border #c69026, bold; inside `.note.w`/`.note.e` no own border), `.cap.a7NL .a7NLl` (not bold), and `@media print{.a7NL .a7NLu>li{break-inside:avoid}}`.
- **Report:**
  - `a7xWalk`: `if(n.classList.contains("a7NL")){ a7xNL(n,out); return; }` before the `.cap` branch. `a7xNL` pushes the action lines (warn), then the lead (a figure caption when it is a `.cap` right after a figure), then "• " + each item. Items inside `.note.w/.note.e/.warnbox` keep `warn`.
  - `a7rNL(lead,items,o)` turns the Report model's own notes into note items: the lead, then "• lead words text".
- **Warnings (`R.warn` strings byte-identical; Report Notes §"Warnings and assumptions" and Excel still read them):** `solve()` sets `A7WNL.set(msg,[lead,items,o])` right after the push, and `renderDash` Advisory Notices draws `noteNL` when the map has the string.
  1. Anchor `if(enc.degenerate){ R.warn.push("Every opening area is zero.`: action "Confirm the opening areas were meant to be zero." / lead / Classification.
  2. Anchor `780 CMR Table 12.2-1 Note 2 applies (system H).`: lead "… Note 2:" / Connections / Columns / K-braced frames / V and inverted-V braced frames / "This tool does not apply the factor of 2; carry it into the connection design." (kept last: moving it first would reorder the numbers).
- **Notes changed** (anchor = old opening text → new lead → item lead words):
  1. Dashboard Status Register: "This tool generates design loads, so there are no demand-to-capacity ratios." (+ plain "Each row reports whether the governing method:") → OK / Review / Blocked / N/A / Standing.
  2. `a7WorkedIn`: more than 3 links → lead "Worked in:" and one link per line (3 or fewer unchanged). Report: one "• value: see §n.k" line each.
  3. Enclosure "Every wall is tested in turn" → A_o / A_oi / A_gi / Basis.
  4. Enclosure "ASCE 7-16 defines Enclosed and Partially Open in terms of each other" → Reading adopted / Enclosed / Partially Open / Why stated.
  5. Enclosure "Sec. 26.2 places a site in a wind-borne debris region" → the two triggers / Wind speed used.
  6. Enclosure "Manual hazard entry:" → action "Confirm that the site is on the Atlantic or Gulf of Mexico coast, or set the region by override." / lead / Effect.
  7. Enclosure "Unprotected glazing in a wind-borne debris region." → Requirement / Applied here / Effect.
  8. Enclosure "User override." → Computed / Applied / Recorded.
  9. Enclosure "q_i is taken as q_h" → Permitted alternative / Applied here.
  10. Enclosure "Every opening area entered is zero." → action "Confirm the schedule was meant to be blank." / Classification.
  11. Design Basis Wall Schedule caption (moved from the `dtable` cap argument to its own `div.cap.a7NL`) → Eave wall / Gable end / Roof.
  12. Velocity Pressure "Sec. 26.11.1 permits G = 0.85" → Assumed / Low-rise.
  13. Velocity Pressure "Sec. 26.8.1 applicability." → action "Confirm the feature and decide." / Not met / Rule / Applied here; the other variant: "Conditions (1) to (3)" + the three conditions.
  14. Velocity Pressure "K_zt is not a single number for the building." → Why / Windward wall / Everything else / Chapter 29 elements / Table below.
  15. 3-D "Drag to orbit, scroll to zoom" → Colour / Windward wall / Every other surface.
  16. Snow input hint "Fig. 7.4-1 (verify): the slippery-surface curve needs" → Surface / Warm roof / Otherwise.
  17. Report "About this report" → Worked values / Links / Scope / Units; "Disclaimer" → Not a substitute / Scope / Outside its scope / Responsibility / Full statement.
- **Decisions (pending engineer review):** Short notes (under about 250 characters) with three brief sentences, figure captions under about 250 characters, and Status Register table cells stay as they are. Parts 2 and 3 cover Snow, Walls, Roof, Seismic, Combinations and the User Manual.
- **Formulas, factors, units, code references:** none changed. **Saved data / hand-offs:** none changed.
- **Check case:** default project (Melrose, flat roof). The Advisory Notices show the 780 CMR warning as a lead plus 5 items. The Report Notes list prints the same string as before.
- **How verified:**
  - Headless origin/main vs branch, 13 cases:
    - `R` is identical.
    - The digit sequence of every output tab, input tab, manual part and the Report (`SharedReport.text`, html) is identical.
    - 0 console errors.
  - Tests:
    - `check-syntax` passed.
    - `phone-layout --tool asce7` passed.
    - `project-library --tool asce7 --a HEAD` passed (against main only the reworded note text differs).
    - `engine handoffs` passed.
    - The Excel workbook builds.
- **Other copies:** none.

## 2026-11-08 — PR: nl-asce7-2 (PR #1213: https://github.com/mlococo88/All-Structural/pull/1213) — A7NL-2: long notes as a bold lead and a list, part 2 (display only, no result change)

### A7NL-2. Snow, Walls, Roof, Seismic and Combinations notes as a lead and a list   [display only] [no result change]
- **Request and rule:** as A7NL-1 (#1206), using the same helpers (`a7NL`, `noteNL`, `A7WNL`, `a7xNL`). Each `note(b,"A. B. C.",k)` becomes `noteNL(b,"A.",[["Lead:","b."],…],k[,{act:[…]}])`. Every sentence, number and citation is kept, in the same order.
- **`plotBox`**, anchor `if(caption) host.appendChild(el("div","cap"`:
  - Before: `el("div","cap",caption)`
  - After: `el("div","cap"+(/^<div class="a7NL/.test(caption)?" a7NL":""),caption)`. A figure caption built with `a7NL` gets the class. In the Report, its lead is the figure caption (`a7xNL`) and its items follow as notes.
- **Table captions** made with `a7NL` are no longer passed to `dtable` (which escapes them). They are appended after the table as `el("div","cap a7NL",a7NL(…))`: the Table 12.2-1 screening caption (`renderSeis`) and the hip-end planes caption (`renderRoof`).
- **`ssReason`** (Sec. 11.4.8 Exception 2, `solve()`, anchor `A7NL: display form of that string`): the string is unchanged. `A7WNL.set(string,[lead,items])` is added after it. `renderSeis`, anchor `if(q.siteSpecific) q.ssReason.forEach`, draws `noteNL` when the map has the string.
- **Notes changed** (anchor = old opening text → lead → item lead words; action lines first):
  1. Snow "No drift locations have been entered." → action "Enter each such location on the Snow input tab." / Requirement / Not a finding.
  2. Snow "Sec. 7.5: for continuous beam systems" → action "Apply the pattern in the member analysis." (was "…; apply it in the member analysis.") / Pattern / For a continuous beam / Not combined / Not carried / Exempt (gable, conditional) / Verify.
  3. Walls, free roof "The selected roof type is a monoslope free roof canopy" → No walls / Roof pressures.
  4. Walls, free roof "Sec. 27.1.5 sets a floor of 16 psf" → Open building / Lateral demand on the frame.
  5. Walls figure caption "Figure. Wall pressures in the … direction" → Windward diagram / Leeward diagram / Side walls / Opposite direction.
  6. Walls "Sec. 27.1.5 sets a floor on the MWFRS wind load" → Floor / Total force.
  7. Walls roof term note: monoslope from the high side unchanged (short). Monoslope low eave → No relief. Gable / hip → (hip) Projected roof area / Net coefficient / No relief.
  8. Walls "The minimum governs in at least one direction." → action "Scale the computed surface pressures … by n, or apply 16 psf … directly." / MWFRS only.
  9. Walls "Interpretation applied:" → Wind normal to the ridge / Wind parallel to the ridge / Otherwise / Internal pressure / Manual.
  10. Walls "Chapter 27 Part 1 requires four load cases" → Case 1 / Case 2 / Case 3 / Case 4 / This version / Exemption.
  11. Roof "Wind acts normal to the roof surface. Dead and snow act vertically" → Added directly / Normal pressure / Vertical effect / Horizontal component.
  12. Roof figure caption "Figure. Roof pressures in the … direction." → Normal to the surface / Colours / Scale / Windward slope or Bands (conditional).
  13. Roof "Wind normal to the ridge with θ = …" → Between row groups / First / Then / Permitted (or Row group).
  14. Roof "…, so the distance-band table applies." → h/L / Bands.
  15. Roof hip-end caption "The hip-end planes face along the ridge" → action "Decision pending engineer review (common practice and the Commentary, verify)." / Coefficients / Side slopes.
  16. Free roof "C_NW acts on the windward half" → At γ = 0° / At γ = 180° / Most common error.
  17. Free roof "Wind along the ridge is a separate required case" → Bands / Cases A and B / γ = 270°.
  18. Seismic Table 12.2-1 caption "NL = not limited, NP = not permitted." → Highlighted column / Screen only / Massachusetts.
  19. Seismic "780 CMR amendment to Table 12.2-1, Note 2 (system H)." → Connections / Columns / K-braced frames / V and inverted-V braced frame beams / Not applied.
  20. Seismic "Sec. 12.7.2: where the flat roof snow load exceeds 30 psf" → action "If the entered W already includes it, tick the box on the Seismic input tab." / Taken here.
  21. Seismic "Sec. 12.8.4.1 requires the story shear" → Stiffness / Torsion / Amplification / Not performed here.
  22. Seismic "Horizontal distribution and accidental torsion" → lead "Not performed:" / one item per excluded provision / Computed / Redundancy / ELF procedure.
  23. Seismic Sec. 11.4.8 Exception 2 (`ssReason`) → C_s / Limit.
  24. Combinations "Roof pressures below are net downward" → Lateral force / Floor live load L.
  25. Combinations "Rain load R (Ch. 8) is not computed" → Combinations / Where rain governs.
  26. Combinations "Scope decision." → Strength and ASD / Massachusetts / Allowable stress materials.
  27. Combinations "Massachusetts amendment. 780 CMR 1605.1 adds" → Not used / Used instead / Deleted.
- **Formulas, factors, units, code references:** none changed. **Saved data / hand-offs:** none changed.
- **Check case:** default project. The Seismic tab "Not Performed" note shows 9 items. The Report §"Not Included in the Seismic Module" prints the lead and 9 "•" lines, with the same numbers in the same order.
- **How verified:**
  - Headless origin/main vs branch, 13 cases:
    - `R` is identical.
    - The digit sequence of every output tab, input tab, manual part and the Report (`SharedReport.text`, html) is identical.
    - 0 console errors.
  - Tests:
    - `check-syntax` passed.
    - `project-library --tool asce7 --a HEAD` passed.
    - `phone-layout --tool asce7` passed.
    - `engine handoffs` passed.
    - The Excel workbook builds.
- **Other copies:** none.

## 2026-11-08 — PR: nl-asce7-3 (PR #1219: https://github.com/mlococo88/All-Structural/pull/1219) — A7NL-3: User Manual long paragraphs and key-point boxes as a lead and a list (display only, no result change)

### A7NL-3. User Manual: long paragraphs and callout boxes as a lead and a list   [display only] [no result change]
- **Request and rule:** as A7NL-1 (#1206) and A7NL-2 (#1213). This part covers the User Manual (`MANUAL`, static HTML in template literals).
- **What counts:** paragraphs and list items over about 480 characters, and the "Read This First" warnbox and key-point boxes over about 280 characters.
- **How each is converted:** each becomes static markup with the A7NL classes, so the Report (`a7xWalk` → `a7xNL`, when the User Manual is included) prints the lead and "•" items:
  - `<p>…</p>` → `<div class="a7NL"><div class="a7NLl">lead</div><ul class="a7NLu"><li><b class="a7NLk">Lead words</b> text</li>…</ul></div>`;
  - `<div class="keybox">` / `<div class="warnbox">` → the same with `class="keybox a7NL"` / `"warnbox a7NL"`;
  - the two long list items → `<li class="a7NL">`.
- **`K(…)` equations:** they stay in place, in the same order.
- **CSS** (after `.man ul,.man ol{…}`):
  - `.man div.a7NL,.man li.a7NL{font-size:10.5pt;line-height:1.45}`
  - `.man div.a7NL:not(.keybox):not(.warnbox){margin:4px 0 8px}`
  - `.man .a7NL .a7NLu{margin:2px 0 4px}`
- **Blocks changed** (anchor = old opening text → item lead words):
  - **Part 1:**
    1. warnbox "This app is an engineering aid" → action "Read this part in full before using any output on a project." / Scope / Responsibility.
    2. "Seismic beyond the story shears." → Produced / Not produced / Not checked / Not checked either / Computed.
    3. "Worked allowable stress combinations." → Massachusetts / Allowable stress materials / Deliberate.
    4. "Each wall's gross area is its true elevation area" → Eave wall / Gable end / Reference workbook / Not conservative / Wall schedule.
    5. "Inputs that live on different tabs" → one item per cross-check, Outcome, Story schedule checks.
    6. "The minimum is written as a force on projected areas" → Projected areas / Internal pressure / Wind normal to the ridge / Monoslope / Wind parallel to the ridge / Remaining cases / Where the minimum governs.
  - **Part 2:**
    7. "The 3-D Model tab draws the building" → View / Controls above the view / Checkboxes / Slider.
    8. keybox "Read the model as a check on the inputs." → Windward wall / Low-slope roof / Gable, unbalanced snow / Wrong shape.
  - **Part 4:**
    9. "Colour is a diverging scale" → Colour bar / Snow / Hover / Companion table.
    10. keybox "Wind pressure." → Direction / Internal pressure.
  - **Part 5:**
    11. keybox "The balance of the envelope includes the roof." → Walls only / Reference workbook.
    12. "This tool resolves it by treating criterion (2)" → Enclosed / Partially Open / General use / Stated.
    13. "Massachusetts is a hurricane-prone region" → Debris region / In practice.
    14. keybox "Where the site is in a debris region" → Curtain wall / Low building.
    15. "With every opening area zero, criterion 1 reads" → This tool / Non-strict coding / Reference workbook.
  - **Part 6:**
    16. keybox "Fig. 27.3-1 gives windward and leeward slope coefficients" → Every other case / Flat roof.
    17. "A free roof needs four wind directions" → Fig. 27.3-4 / Fig. 27.3-7 / Cases A and B.
    18. keybox "The along-ridge case is not a lesser version" → Long narrow canopy / Both ends.
    19. "Windward is 0.8 for all cases." → Leeward / Per direction / Reference workbook.
    20. "Sec. 7.6.1 applies between 2.38°" → Windward side / Leeward side / Parameters / Exception.
    21. keybox "Unbalanced snow is a separate required load case" → Not an alternative / Carried.
  - **Part 7:**
    22. keybox "If h_c/h_b < 0.2 no drift is required" → Short parapet / Everything else.
  - **Part 8:**
    23. "Sec. 12.8, the equivalent lateral force procedure" → Permitted? / Checked / Site Class E / Blocking.
    24. keybox "The SDC is the more severe" → Common shortcut / Printed / Separately.
    25. keybox "V_x is the total story shear." → Next step, not done here.
    26. keybox "Blocked means suppressed" → Withheld / Why.
- **Decisions (pending engineer review):**
  - Shorter manual paragraphs stay as prose, because the manual is reference reading organised by headings.
  - These blocks are also left as they are:
    - the Part 6.4 derivation paragraph "The three are nevertheless added directly…" (a step-by-step argument that reads as prose);
    - the 289-character key point "Wind pressure acts normal to the roof surface";
    - the Excel key point "Every derived cell carries a live formula" (it is closed by `</p>` instead of `</div>`; left untouched).
- **Formulas, factors, units, code references:** none changed. **Saved data / hand-offs:** none changed.
- **How verified:**
  - Headless origin/main vs branch, 13 cases:
    - `R` is identical.
    - The digit sequence of every output tab, input tab, every manual part and the Report is identical.
  - The Report with the User Manual included (`S.print.man = true`): its digit sequence is identical (7955 numbers).
  - Tests:
    - `check-syntax` passed.
    - `project-library --tool asce7 --a HEAD` passed.
    - `phone-layout --tool asce7` passed.
    - `engine handoffs` passed.
    - The Excel workbook builds.
    - 0 console errors.
- **Other copies:** none.

## 2026-11-08 — PR: asce7-leftpanel (PR #1225: https://github.com/mlococo88/All-Structural/pull/1225) — A7LS: key results as a left column from 1200 px (display only, no result change)

### A7LS. Key-results column on the left at 1200 px and wider   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel to the tools that have summary / result cards, as in Retaining Wall (#959, #984), Spread Footing (#988), Light Pole (#991, #994/#997), Shear and Moment (#1130) and Base Plate (#1199).
- **This tool:** it has no D/C ratios. The chips show the Dashboard's "Governing Design Values" and wind envelope, plus the status register count.
- **What changed (screen only):**
  - At **1200 px and wider** a new left column `#a7lsCol` sits left of the input panel: **240 px** from 1200 to 1499 px and **280 px** from 1500 px. The input panel's 33 % is taken of the width beside it (`calc((100% − column) × .33)`, still at least 390 px); the output panel takes the rest.
  - The head has «, "Key results" and the count: "n blocked" (red), "n review" (amber) or "OK" (green). The count covers the Status Register (Standing rows excluded), the Cross-Tab Consistency checks and the blocking errors.
  - Chips, each a button with a status dot, name, value and OK / REVIEW / BLOCKED:
    - Status register;
    - Enclosure (classification, ±GC_pi);
    - q_h;
    - Windward wall at h (largest over the directions; not shown for a free roof);
    - Roof, most negative (over the directions);
    - p_f,des;
    - p_s;
    - SDC, C_s, V (or "Seismic: not computed", BLOCKED, when no site coefficient is tabulated).
  - Values use the same expressions and rounding as the Dashboard (`R2`, `RN(Cs,4)`). The status comes from the Status Register rows (and cross-tab checks) whose anchor is the tab that works the value, as the input-tab dots do (`itabState`).
  - **Click a chip** (or Enter / Space): it opens the tab, expands and scrolls to the panel that works the value, and flashes it (`a7Goto`, the D11 "Worked in" targets). The Status register chip opens the Dashboard; "Seismic: not computed" opens the Seismic tab.
  - « shrinks the column to a 42 px strip (vertical title and count); » opens it again.
  - When the calculation is blocked, the column says "No results: the calculation is blocked. See the Dashboard."
  - **Below 1200 px nothing changes:** no column, and tablet and phone layouts and order are as before. The column is `noprint` and hidden in print. The Dashboard, the Report and Print / PDF are unchanged.
- **Where (`ASCE7-16 Load Generator.html`):**
  - CSS: after `@media screen and (max-width:520px){#tbfields…}`, the block starting `/* A7LS (2026-11-08, engineer: the left summary panel`.
  - HTML: `<aside id="a7lsCol" class="noprint" aria-label="Key results">` (`#a7lsHead` with `#a7lsTgl`, `#a7lsTtl`, `#a7lsCnt`; `#a7ls`) before `<div id="inpanel">`.
  - JS:
    - before `/* ---------------- Design Basis`: `A7LS`, `a7lsState(anchors)`, `a7lsRender()`, `a7lsColl(v,save)` and a DOMContentLoaded handler that reads the key and wires «;
    - `render()`: `a7lsRender();` as its first line.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Saved data (§5):** no key or format changed. New per-browser UI key **`asce7bldg.leftPanelCollapsed_v1`** ('1' = shrunk, '0' = open). It is tool-prefixed, written only when « / » is clicked, and is not part of the project, the autosave or the export.
- **Decisions (pending engineer review):**
  1. Breakpoints and widths as in the other tools.
  2. The chips show key results, not checks (the tool generates loads). The wind values are the extremes of the Dashboard's envelope table.
  3. The status per chip is taken from the status register of that chip's tab.
  4. Phone and tablet layouts are unchanged.
- **Check case (default project, Melrose flat roof):**
  - Chips: Status register 2 Review; Enclosure Enclosed, GC_pi ±0.18 REVIEW; q_h 31.45 psf OK; Windward wall at h 27.05 psf OK; Roof, most negative −34.43 psf OK; p_f,des 30.00 psf REVIEW; p_s 30.00 psf REVIEW; SDC B OK; C_s 0.1031 OK; V 123.74 kip OK.
  - These are the same values as the Dashboard. Clicking V opens Seismic at "Base Shear and Vertical Distribution".
- **How verified:**
  - Headless origin/main vs branch, 13 cases: `R`, every tab, input tab, manual part and the Report text are identical.
  - Layout at 1920 / 1440 / 1280 / 1024 / 390 px:
    - column 280 / 240 / 240 / none / none;
    - no sideways scroll;
    - at 1024 and 390 px the panels sit exactly as on main.
  - Collapse writes the key and survives a reload. 0 console errors.
  - Tests:
    - `check-syntax` passed.
    - `project-library --tool asce7 --a HEAD` passed.
    - `phone-layout --tool asce7` passed.
    - `engine handoffs` passed.
    - The Excel workbook builds.
- **Other copies:** none.

## 2026-11-08 — PR: asce7-keybox-close (PR #1230: https://github.com/mlococo88/All-Structural/pull/1230) — A7KB: the User Manual's Excel key-point box closes with `</div>` (markup only, no result change)

### A7KB. Part 2.4 key point "Every derived cell carries a live formula" closed by `</p>`   [display only] [no result change]
- **Problem:** recorded under A7NL-3 (#1219). The `<div class="keybox">` in User Manual Part 2.4 ended with `</p>`. The browser dropped the stray `</p>` (an empty `<p>` in the box) and left the box open, so the paragraph "Each formula is written together with the app's own computed result…", heading "2.5 Live calculation", its paragraph, heading "2.6 Panels, state and saving" and its paragraph were drawn inside the shaded key-point box.
- **Where:** `MANUAL`, part "2. Using the Program", section 2.4. Anchor text `Excel-2007-era functions are used throughout for compatibility.`
  - Before: `the same steps they would take by hand. Excel-2007-era functions are used throughout for compatibility.</p>`
  - After: `the same steps they would take by hand. Excel-2007-era functions are used throughout for compatibility.</div>`
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data / hand-offs:** none changed.
- **Check case:** User Manual, Part 2.
  - Before: 14 top-level blocks; the key-point box holds 3 paragraphs (1 empty) and 2 headings (2.5, 2.6).
  - After: 19 top-level blocks; the box holds its own text only; 2.5 and 2.6 are headings at the top level, as in every other part.
- **How verified:** headless Chromium, origin/main vs the branch.
  - A tag-balance check of every `MANUAL` part (div, p, ul, ol, li, table, tr, td, th, h3, h4, b, i): on main the only mismatch was this `</p>`, and part 2 ended with an open `div`. On the branch there is no mismatch in any of the 11 parts.
  - Rendered manual: the other 10 parts are unchanged (same blocks). Every part's text and digit sequence is identical.
  - `R` is identical, and the digit sequence of every output tab is identical (default state and after an input change).
  - The Report's text and digit sequence are identical with and without the User Manual. The Report's manual appendix (`a7xHarvest`, 11 parts) is identical item by item: the walk already flattened the open box, and the box text stays one note, followed by "Each formula…", "▸ 2.5 Live calculation" and "▸ 2.6 Panels, state and saving".
  - Tests: `check-syntax` passed; `project-library --tool asce7` ALL PASS; `phone-layout --tool asce7` (390, 768) passed; 0 console errors.
- **Other copies:** none. Open item from A7NL-3 closed.

## 2026-11-10 — PR: asm-notes-asce7 (PR #1315: https://github.com/mlococo88/All-Structural/pull/1315) (A7ASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10, #1284)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab and the matching Report section), saying what the code does and citing the provision, without "pending engineer review". Template: Steel Bridge SBASM (#1285).
- **Audit:** every "Decision (pending engineer review)", engineer's decision and open-item reading in this fixlog (F1–F14, O1–O8, W1–W5, D11 follow-ups, A7H1, A7H2, A7M1–M5, A7M8, A7M9, A7L1–L6, A7P1, A7HD, A7NL, A7LS, A7RP) and the PR bodies of #1061, #1074, #1076, #1083, #1100 checked against the tabs, the Report and the code. The table is in the PR. The Report's "Calculation by section" is read from the tabs' own panels (A7RX), so each tab note below is also in the matching Report section.
- **Where (anchor = the text before the change; each new line tagged `/* ASM */`):**
  1. `renderSnow`, drift worked derivation, before `if(!d.required){ note(sb,esc(d.reason),"k"); return; }`: for `d.kind==="adjacent"` a note: drift generated only where s < 20 ft and s < 6h (h = height difference), none otherwise; the windward drift (4h_d or the capped width) not truncated at the lower-roof edge (conservative). ASCE 7-16 Sec. 7.7.2. (O8; code `o.sepOK`, `o.w`.)
  2. `renderSnow`, unbalanced panel, after the `dtable(b,"Unbalanced load case"` caption: `if(ub.surchargeLen>ub.W)` note "L_sur is longer than W …: reported as computed and not truncated at the eave; the surcharge acts on the leeward slope only, up to the eave." (sweep "Observed, not changed".)
  3. `renderEncl`, debris lead note, after the item `"Wind speed used:"`: under MA an item "Massachusetts: the hurricane-prone test uses the community's tabulated Risk Category II speed; the ASCE 7-16 Sec. 26.2 definitions are applied as written, with no 780 CMR change to them." (W3, O2.)
  4. `renderEncl`, q_i note, after the item `"Applied here:"`: for a Partially Enclosed building, "Not applied: the ASCE 7-16 Sec. 26.13.1.1 reduction factor R_i …; GC_pi is used unreduced (R_i = 1.0, conservative)." (O4.)
  5. `renderElem`, the note ending `from Table 26.6-1 for this element type.`: for a "Hexagonal or octagonal" member + "The Fig. 29.4-1 row … covers both shapes; Table 26.6-1 gives 0.95 for hexagonal and 1.00 for octagonal, so 1.00 is used (conservative for a hexagonal member)." (F11, O7; code `kd` in E.8.)
  6. `renderWalls`, "Interpretation applied:" list, after the item `"of a gable or monoslope: the end wall above the eave is wall;"`: an item for a hip roof, wind parallel to the ridge (θ ≥ 10°): hip-end planes, the same windward − leeward net coefficient and floor. (A7M8; code `(c.roofMode==="normal" || c.hipEnd)`.)
  7. User Manual 1.3.6 (Sec. 27.1.5 list). Before: `… is not credited as relief (decision pending engineer review).</li>` and `<li><b class="a7NLk">Remaining cases</b> (a hip roof parallel to its ridge, &theta; &lt; 10&deg;):`. After: `… is not credited as relief (conservative).</li>`, a new item "Hip roof, wind parallel to the ridge (θ ≥ 10°): the hip-end planes take the normal-to-ridge coefficients of Fig. 27.3-1, and the roof term is formed in the same way, with the same floor.", then `Remaining cases</b> (&theta; &lt; 10&deg;):` (**stale wording corrected**: since A7M8 a hip roof parallel to its ridge with θ ≥ 10° uses the hip-end net term, not max|C_p|).
  8. `renderRoof`, hip-end caption. Before: `{act:["Decision pending engineer review (common practice and the Commentary, verify)."]}`. After: no action line; an item "Basis: ASCE 7-16 Commentary C27.3 and common practice. The 3-D model shades the whole roof with the distance-band values for this direction (display only)." (A7M8; `build3D` takes the band C_p.)
  9. `renderSeis`, after `eq(b,"Period used for the ELF permission checks"`: note "Basis of the ELF permission checks": T = max(T used, C_uT_a) (conservative); "two stories" = levels with weight (Table 12.6-1, only when its rows apply); a check not met is Blocked, wind and snow unaffected. (A7M3/M4; code `Tc`, `nSt`, `xc("err")`.)
  10. `renderSeis`, snow-in-W note, after the item `"Taken here"`: "Trigger: the design flat roof snow load p_f,des (Snow tab, with the 780 CMR Table 1604.11 minimum where it applies) exceeds 30 psf." (A7M5; code `pfT=snW.pfDes`.)
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5). The "verify (ASCE 7-16 PDF unreadable)" citation marks in the app are code-reference questions and are unchanged; code comments with "Decision pending engineer review" are not shown and are unchanged.
- **Check case:** default project with one adjacent-structure drift (h = 10 ft, s = 10 ft, l_u 100 / 60 ft): Snow tab, the drift's worked derivation starts with the Sec. 7.7.2 basis note; every number as before. Default with A_o,1 = 200 ft² (Partially Enclosed): Enclosure tab q_i note ends "Not applied: … R_i = 1.0, conservative".
- **How verified:** headless Chromium, origin/main (bb15117) vs branch, 12 cases (default; gable 6:12 W = 15 ft; gable 1:12 W = 15 ft; hip 6:12; monoslope 4:12; three adjacent drifts s = 10 / 30 / 5 ft; partially enclosed; hexagonal stack, round pipe and sign; manual S_s 1.2 / S_1 0.5 Risk IV SDC D; Site E S_1 0.3 h_n 200 ft; Adams; Nantucket RC III coastal glazed): `R` identical; for every output tab, input tab and the Report text, main's digit sequence is a subsequence of the branch's and the extra digits are only the new note text (7-16, 26.2, 780, 10 (θ ≥ 10°), 27.3, C27.3, 3-D, 7.7.2, 20, 6, 4, 26.13.1.1, 1.0, 29.4-1, 26.6-1, 0.95, 1.00, 3.5, 12.6-1, 1604.11, 30); no "pending engineer review" in any tab, input tab or Report; 0 console errors. `check-syntax`, `phone-layout --tool asce7`, `project-library --tool asce7`, `github-sync-tools --tool asce7`, `engine handoffs`: pass; new notes at 390 px wrap with no sideways scroll.
- **Other copies:** none.

## 2026-11-10 — PR: claude/handoffs-card-asce7 (PR #1367: https://github.com/mlococo88/All-Structural/pull/1367) — Project tab: "Shared project info and hand-offs" becomes "Hand-offs" with Receive / Send groups and the last send (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** `ASCE7-16 Load Generator.html`, Project tab panel `<span class="ttl">Shared project info and hand-offs</span>` (`#tbshare`) → `Hand-offs`: a note; "Receive from other tools": Shared project info (`bxUseProjectInfo()`); "Send to other tools": Shared project info (`bxShareProjectInfo()`), Building loads to Steel Beam Design (`bxSendBuildingLoads()`, `bxExportBuildingLoads()`; new `<span id="bxBldSent">`). Same buttons and handlers.
- `window.bxSendBuildingLoads`: after its alert, `hoSent();`. New `function hoSent()` (fills `#bxBldSent` from `bridgeSuite.v1.buildingLoads` when its producer is this tool; read only), called on load and on `storage`.
- CSS after `#a7prjPane .prjGrp .hint{…}`: `#tbshare .prjGrp`, `.prjGrp>b`, `.hoFrom`, `.hoGrp`.
- **Provisions:** none. **Check case:** main vs branch probe (Use shared project info → Send to other tools → Share project info): all localStorage keys byte-identical (ISO times normalised): `buildingLoads(.updatedAt)`, `projectMeta(.updatedAt)`, the saved state; the three dialog texts identical.
- **Saved data (§5):** none. **Decisions (pending engineer review):** "Last sent" is read from the channel key in this browser (no new record). **Other copies:** none.

## 2026-12-08 — overnight pending-log run (A7VER) — published worked examples pinned in a test   [tests only; no tool change]
- **Request:** pending note 2026-12-08 (steel-bridge chat, engineer's request for all apps): verify against published worked examples.
- **New test** `tests/engine/asce7-published.test.mjs`: runs the tool's first script block (data tables, helpers, `solve()`) and `DEF` from `ASCE7-16 Load Generator.html` in a vm (no copy), with a manual-entry site (`jur: "custom"`).
  1. ASCE Northeast Texas Branch, "ASCE 7-16" presentation (2021), https://branches.asce.org/northeasttexas/sites/branches.asce.org.northeasttexas/files/ASCE7-16_PPT_2021.pdf: V 130 mph, Exposure C, z 40 ft, Kz 1.04, Kzt 1, Kd 0.85 → qz 38.2 psf. Tool: Kz 1.0436 (Table 26.10-1 note formula, unrounded), qz 38.38 psf. **Match** to the rounding of the tabulated Kz (0.3 %).
  2. SkyCiv technical note, ASCE 7-10 snow example (https://skyciv.com/?p=16765): pg 30 psf, Ce = Ct = Is = 1.0 → pf 21 psf; leeward step drift with lu 37 ft → hd about 2.1 ft. Tool: pf 21.00, γ 17.9 pcf, hd 2.103 ft, pd 37.65 psf, w 8.41 ft. **Match.** Edition: ASCE 7-10 example; Eq. 7.3-1, Eq. 7.7-1 and the Fig. 7.6-1 relation are unchanged in ASCE 7-16.
  3. "Low Seismic" lateral-force example (Scribd document 513614213): Site Class D, Fa 1.6, Fv 2.4, SDS 0.233, SD1 0.133, Cs 0.078, V about 80 lb for W 1,027 lb. Ss 0.219, S1 0.083 and R/Ie 3.0 back-figured from those (not given in the summary). Tool: Fa 1.6, Fv 2.4, SDS 0.2336, SD1 0.1328, Cs 0.0779 (Eq. 12.8-2 governs), V 80.0 lb. **Match.**
- All three sources' values come from search-result summaries, re-derived by hand in the test header (the pages could not be opened from the session's network); cited and paraphrased, no text copied. No difference found: no [CALC] item. The pending item stays open for MWFRS pressures (Cp, G, GCpi combinations), C&C and the vertical distribution against a full published example (e.g. FEMA P-1051 or the ASCE wind/snow guides).
- **Formulas, factors, units, code references, saved data:** none changed.

## 2026-12-13 — PR: claude/a1213-popout-b3 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/ASCE7-16 Load Generator.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>ASCE 7-16 Building Load Generator</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. Before:
     ```
       TABS.forEach(([k,t])=>{const b=el("div","tab"+(S.tab===k&&!A7RP.on?" on":""),esc(t));
       { const b=el("div","tab"+(A7RP.on?" on":""),"Report");   /* A7RP: the Report tab (not in TABS, not saved) */
     ```
     After:
     ```
       TABS.forEach(([k,t])=>{const b=el("div","tab"+(S.tab===k&&!A7RP.on?" on":""),esc(t));b.dataset.tab=k;   /* OPOP: the key of its pop-out arrow */
       { const b=el("div","tab"+(A7RP.on?" on":""),"Report");b.dataset.tab="rpt";   /* A7RP: the Report tab (not in TABS, not saved) */
     ```
  3. After the line (anchor) `if(boot){ restore(boot); } else { a7HdrProj(); buildInputs(); recalc(); }` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if(window.SharedPopout){SharedPopout.tabs({bar:'#tabs',tab:'.tab[data-tab]'});
         SharedPopout.init({tool:'ASCE 7-16 Load Generator',keys:[LSA],hide:'#inpanel,#tbactions',banner:{before:document.getElementById('main')},scroll:'#outbody'});}
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel and the header actions (#inpanel, #tbactions) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave asce7bldg.autosave changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/asce7-popout.mjs`: an arrow after every output tab; the Snow window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `ASCE7-16 Load Generator.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({tool:'ASCE 7-16 Load Generator',keys:[LSA],hide:'#inpanel,#tbactions',banner:{before:document.getElementById('main')},scroll:'#outbody'});}
     ```
- **After:**
     ```
     SharedPopout.init({tool:'ASCE 7-16 Load Generator',keys:[LSA],hide:'#titlebar,#a7lsCol,#inpanel',banner:{before:document.getElementById('main')},scroll:'#outbody'});}
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (#titlebar), the key results column (#a7lsCol). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/asce7-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
