# Fix log — shared/moving-load.js (window.SharedMovingLoad)

Continuous-beam moving-load engine. Loaded by: `Moving Load Generator.html`, `apps/steel-bridge/index.html` (from 2026-10-29).
Tests: `node tests/engine/run.mjs moving-load` (parity with the original page code at b3dbddb).

## 2026-10-29 — PR: pilot-moving-load — created by moving the engine out of Moving Load Generator.html (refactor, no result change)
### Where
- `props(s,dk)`, `luDecomp(A,n)`, `luSolve(A,n,b)`: verbatim copies of the page functions (anchors `function props(s,dk){`, `function luDecomp(A,n){`).
- `analyze(m,opt)`: verbatim copy of the page's `function analyze(m){` body. Only edits (before → after):
  - `function analyze(m){` → `function analyze(m,opt){ opt=opt||{}; const P=opt.vehicles||(window.SharedVehicles?window.SharedVehicles.build().presets:{});`
  - `const Lb=$('aLb')?$('aLb').value:'span';` → `const Lb=opt.Lb!=null?opt.Lb:'span';`
  - `Math.max(1,num('aL',100))` → `Math.max(1,opt.aL!=null?opt.aL:100)`
  - `if(!$('refineChk')||$('refineChk').checked){` → `if(opt.refine!==false){`
- `deflection(R,opt)`: the page's `deflAnalyze()` body; `const R=RES,m=R.m,` → `const m=R.m,` and `const mode=$('dCase').value,DF=num('dDF',1),useIM=$('dIM').checked,` → `const mode=opt.mode,DF=opt.DF,useIM=opt.useIM,`.
- `absScan(R,analyzeFn)`: the page's `absScan(R)` body with `const analyze=analyzeFn||ENGINE_ANALYZE;` added at the top.
### Governing provision
- None changed (AASHTO LRFD 10th Ed. 3.6.1.2/3.6.1.3 HL-93 and the 90 % two-truck case, 3.6.1.4 fatigue, 3.6.2 IM; AASHTO Std. Spec. 17th Ed. 3.7, 3.8; AREMA impact — all as the page had them).
### Check case
- 2 spans 100/120 ft, one plate girder segment (16×1 / 54×0.5625 / 18×1.5 in, composite n 8, b 96, t 8, haunch 2 in), E 29000 ksi, HL-93 truck preset: max +M 2850.258 kip-ft, max −M −2673.561 kip-ft, max |V| 138.148 kips, max R 223.225 kips (per lane, with IM) — same before and after.
### How verified
- 35 cases, full output SHA-256 equal to the original inline functions; 4 cases compared live value by value. Bit-identical. See `fixlog/Moving Load Generator.md`.
### Other copies
- None.
### Open items
- SML-O1. Engine check (`check` HTML): theory values exist for 1–4 equal spans only (`th={1:…,4:…}[ns]`); with 5+ spans `th[0]` throws. Needed before any 5+ span use (PR 3 of the pilot addresses this without changing 1–4 span results, or asks).

## 2026-10-29 — PR: pilot-sbd-engine — any number of spans; staticAnalysis (dead / uniform load) and camber added (functions added; Moving Load Generator results unchanged)
### Where
- `analyze`, engine-check block (anchor `const th={1:[0.125,0.5],2:[-0.125,0.375]`): before `…[ns], L1=m.spans[0];` → after `…[ns]||['n/a','n/a'], L1=m.spans[0];`. With 5+ spans the check text reads "theory: n/a" instead of throwing (closes SML-O1). 1–4 spans: unchanged text. GirderDetail allows any number of spans (`buildModel`: `b.spans.map(num)`, no upper limit), so the shared engine must too.
- New `staticAnalysis(spec)`: the same beam element, stiffness `E*I/144/l³`, segment rule (last segment = remainder, I at the element midpoint) and LU solver as `analyze`; consistent fixed-end forces for uniform loads (as the step solver's `solveOne`), point loads at nodes; outputs M, V just left / right, deflection (in, down +) at stations and support reactions. `simple:true` = independent simple spans.
- New `camber(stages,opt)`: deflection per stage (each a `staticAnalysis` spec with its own EI) and the sum.
### Governing provision
- None changed. Linear elastic beam theory; no load factor, IM or DF is applied inside `staticAnalysis`.
### Check case (tests/engine/static.test.mjs, E 29000 ksi, I 10000 in⁴)
- Simple 100 ft, w 1 klf: M = 1250 kip-ft, R = 50 kips, δ = 5wL⁴/(384EI) = 7.7586 in.
- 5 equal spans 100 ft, w 1 klf: M_B = −2/19 wL² = −1052.63 kip-ft, M_C = −3/38 wL² = −789.47 kip-ft, R_A = 15/38 wL = 39.474 kips.
- Results agree with the closed forms within 1e-7 relative (round-off of the unpivoted dense LU).
### How verified
- `node tests/engine/run.mjs`: 14 tests pass; the 35 Moving Load Generator cases still hash identically to the original page (no result change).
- Against GirderDetail's own engine (`sgBeam`/`sgLLRow`/`feIM`, taken from Steel Bridge Design.html into a vm; `tests/engine/girderdetail.test.mjs`), same spans and EI from the payloads gd_builtin_AASHTO_G1/G2/G3, gd_xsA_AASHTO_G2, gd_curb_AASHTO_G1 (3 spans 110/140/110, 9 plate zones):
  - moment influence lines at all GirderDetail nodes (359 sections × 361 load points): max |diff| 4e-8 ft (round-off; GirderDetail's penalty supports);
  - dead load with GirderDetail's nodal loads w·trib: max |ΔM| 5e-7 kip-ft, |ΔR| 3e-8 kips (round-off);
  - uniform DC1 (exact here, lumped in GirderDetail): max |ΔM| 0.14 kip-ft (0.006 %), pier M −2397.39 vs −2397.25 kip-ft (G2), |ΔR| ≤ 0.0013 kips; deflection max 0.0033 in of 1.60 in (0.21 %, GirderDetail integrates M·m/EI by the nodal rule);
  - HL-93 per lane with IM 33 %: +M within 0.10 kip-ft, −M within 0.23 kip-ft (0.01 %), V within 0.005 kips. Causes: lane load integrated over the linearly interpolated IL (shared) vs nodal trib lumping (GirderDetail); truck positions refined to 0.1 ft with 0.5 ft spacing steps (shared) vs the 1-ft grid and integer spacings (GirderDetail); mesh 1.5 ft vs 1 ft.
### Other copies
- None. GirderDetail keeps its own engine; nothing in Steel Bridge Design.html was changed.
### Open items
- SML-O2. `analyze` has no simple-span (non-continuous) mode; `staticAnalysis` has one. Needed before Steel Bridge's simple-span projects use the shared LL envelopes.
- SML-O3. GirderDetail's cracked-section zones, staged EI and cross-frame point loads are inputs the caller builds (EI per segment, point loads); the shared engine does not derive them.

## 2026-10-29 — PR: moving-load-simple-span — simple-span mode for the LL envelopes (`m.simple`; option added, existing results unchanged)
### Where
- `analyze(m,opt)`. New model flag `m.simple` (true = independent simple spans). Absent or false: every edited line takes its old branch, so the arithmetic is the same as before.
  - Before `// Global stiffness (v up, θ CCW), EI in kip-ft²`, added: `const hng=new Uint8Array(Math.max(0,nn-1)); if(m.simple&&ns>1)for(let q=1;q<ns;q++)hng[idxOf(sup[q])]=1;`. This marks the element that starts at each interior support.
  - Element matrix: before `const M=[[12,6*l,-12,6*l],…]`; after `const M=hng[e]?[[3,0,-3,3*l],[0,0,0,0],[-3,0,3,-3*l],[3*l,0,-3*l,3*l*l]]:[[12,6*l,-12,6*l],…]`. A hinged element is a pinned-fixed beam element: its start rotation is released by static condensation, so no moment crosses the support.
  - Moment influence line: before `v=ef.node<nn-1? -k*(6*l*v1+…+2*l*l*t2) : …`; after `v=ef.node<nn-1? (hng[e]?0:-k*(6*l*v1+…+2*l*l*t2)) : …`.
  - Shear influence line: before `v=k*(12*d[2*e]+6*l*d[2*e+1]-12*d[2*e+2]+6*l*d[2*e+3]);`; after `v=hng[e]?k*(3*d[2*e]-3*d[2*e+2]+3*l*d[2*e+3]):k*(12*d[2*e]+…);`.
  - Step solver `solveOne`: after the uniform-load FEF line, added the pinned-fixed fixed-end forces for hinged elements: `if(m.simple&&ns>1)for(…){if(!hng[e])continue;const L=el[e],m0=FEF[4*e+1];FEF[4*e]-=1.5*m0/L;FEF[4*e+2]+=1.5*m0/L;FEF[4*e+3]-=m0/2;FEF[4*e+1]=0;}`. Check: uniform w gives 3wL/8, 0, 5wL/8, −wL²/8. End-force recovery: added `if(hng[e]){f1[e]=k*(3*v1-3*v2+3*l*t2)+FEF[4*e];m1[e]=FEF[4*e+1];continue;}`.
  - Engine-check text: `const th=` → `let th=`, plus `if(m.simple&&ns>1)th=[0,0.5];`. With equal simple spans, M over the support is 0 and R_A is wL/2.
  - Warning (simple spans, 2+ spans only): explains that each span is independent, that an interior reaction is the left span plus the right span, and that the multi-vehicle case applies to those reactions only.
- Reactions keep the assembled-K row (the band `r-4…r+6` still holds every coupling). So an interior support reaction is the left-span reaction plus the right-span reaction.
- No other function changed. `deflection`, `absScan` and the impact, DF and lane code work from the influence lines and solver above. `absScan` passes `m` on, so `m.simple` carries through. `staticAnalysis` keeps its own `simple` option from #463.
### The 90 % two-truck case (LRFD 10th Ed. 3.6.1.3.1)
- The gate is unchanged: `sel:ef=>[ef.t==='R'&&ef.interior, ef.t==='M'&&ef.neg]`, with `ef.neg` = M whose influence-line total < 0.
- Simple spans: no M section has a negative influence line (the support moment is exactly 0), so the case never reaches moments. It still reaches the interior pier reactions (summed left and right). That follows the article text: "reaction at interior piers". End reactions, M and V are identical with the multi-vehicle case on or off (test).
### Governing provision
- No formula, factor or unit changed for existing callers. Simple-span mode uses linear elastic beam theory with a moment release. Loads: LRFD 10th Ed. 3.6.1.2 (HL-93), 3.6.1.3.1 (90 % two trucks), 3.6.1.4 (fatigue), and 3.6.2 (IM), as the engine already had them.
### Check case (tests/engine/simple-span.test.mjs; IM 1.33 on the truck, lane 0.64 klf without IM, per lane, DF 1)
- Midspan M = 1.33(18L − 280) + wL²/8. L 60: 1064.00 + 288 = 1352.00 kip-ft. L 110: 2261.00 + 968 = 3229.00 kip-ft. The engine gives the same values.
- End V = 1.33(72 − 672/L) + wL/2. L 60: 80.864 + 19.2 = 100.064 kips. L 110: 87.635 + 35.2 = 122.835 kips. The engine gives the same values.
- Absolute maximum M (truck + lane, middle axle at x*, L − 2x* = 446.88/(95.76 + 0.32L)):
  - L 60: x* 28.056 ft, 1359.238 kip-ft. Engine 1359.234 (0.1 ft scan grid).
  - L 110: x* 53.294 ft, 3232.466 kip-ft. Engine 3232.466.
- Two simple spans 60 + 110: pier M = 0.
  - Pier R with one truck: 1.33(32 + 32·96/110 + 8·46/60) + 0.64·85 = 142.261 kips.
  - Pier R with 90 % of two trucks (headway 50 ft): 0.9[1.33(60.800 + 27.055) + 54.4] = 154.122 kips. This governs. Before the change, simple spans were not available, so there is no "before" value.
### How verified
- `node tests/engine/run.mjs`: all tests pass. The 35 Moving Load Generator parity cases still hash identically to the original page, which shows no result change for existing callers.
- A 3-span simple girder (60/110/75) was compared with three 1-span runs, for HL-93 (two-truck case on) and for the fatigue truck:
  - M and V at every 1/20 point, end reactions, and step solver: equal within 1e-7 relative (1e-6 for the step solver).
  - Deflection envelope: within 0.2 %. The meshes differ (Lt/240 vs L/240) and the deflection influence line is cubic between nodes.
  - Each pier reaction is at least each adjacent span's own reaction.
- `simple:false` and absent give the same output. On one span, `simple:true` gives the same output as without it.
### Other copies
- None. Moving Load Generator.html gets no UI for this; its `readModel()` does not set `simple`.
### Open items
- SML-O2 closed (analyze has a simple-span mode).
- SML-O4 (closed 2026-10-29, engineer: keep it on; see the sbd2-analysis entry below). Engineer to confirm: in simple-span mode, should the 90 % two-truck case apply to the summed pier reaction (as implemented, per the 3.6.1.3.1 text), or should it be off for simple-span bridges in this office's practice? The pier reaction is the pier load per girder line, not one bearing. Each bearing's reaction equals the adjacent span's end reaction, which is the shear next to the support.

## 2026-10-29 — PR: sbd2-analysis — `m.negX` option (added; existing results unchanged); SML-O4 closed
### Where
- `analyze(m,opt)`, the multi-vehicle gate. Anchor `effs.forEach((ef,ei)=>{ef.neg=ef.t==='M'&&`.
  - Before: `effs.forEach((ef,ei)=>{ef.neg=ef.t==='M'&&DER[ei].end<-1e-9*Lt*Lt;});`
  - After: `effs.forEach((ef,ei)=>{ef.neg=ef.t==='M'&&(DER[ei].end<-1e-9*Lt*Lt||!!(m.negX&&m.negX.some(r=>ef.x>=r[0]-1e-6&&ef.x<=r[1]+1e-6)));});`
  - New optional model field `m.negX`: x ranges `[[x0,x1],…]` (ft). M sections in them also take the multi-vehicle case
    (90 % of two trucks + lane) for the minimum. Absent: `x||false` is `x`, so the gate and every result are as before.
  - Header comment: one paragraph on `m.negX`.
- Why: Steel Bridge's analysis (`apps/steel-bridge/engine/analysis.js`) mirrors GirderDetail's LL5 rule (2026-10-14): the
  two-truck region is the negative-moment influence-line region united with the negative permanent-load moment region
  around each pier. Without `negX` the shared engine gave up to 2.6 % less negative LL moment at the few nodes between the
  two region ends (e.g. gd_builtin_AASHTO_G2, x = 79 ft: −992.7 vs GirderDetail −1042.4 kip-ft). With it: 0.005 %.
- Loaded by now also `apps/steel-bridge/index.html` (engine `apps/steel-bridge/engine/analysis.js`).
### Governing provision
- No formula, factor or unit changed. AASHTO LRFD 10th Ed. 3.6.1.3.1 (90 % of two design trucks + 90 % lane for negative
  moment between points of contraflexure under a uniform load on all spans, and for interior pier reactions).
### Check case
- Existing callers (Moving Load Generator): `node tests/engine/run.mjs moving-load simple static`: the 35 parity cases
  still hash identically to the original page; all tests pass (no result change).
- `negX`: gd_builtin_AASHTO_G2, staged stiffness, HL-93 per lane, g_M 0.7034 (span 1): M_LL− at x = 79 ft −992.7 kip-ft
  (influence-line gate only) → −1042.34 kip-ft with `negX` = [[79, 142], [218, 281]] (the pier regions; payload −1042.385).
### How verified
- `tests/engine/analysis.test.mjs` (100 payloads and GirderDetail's own functions; see `fixlog/steel-bridge.md`).
### Other copies
- None.
### Open items
- SML-O4 closed. The engineer decided on 2026-10-29: in simple-span mode the 90 % two-truck case stays on for the summed
  pier reactions (as implemented in #464). Test: `tests/engine/analysis.test.mjs` "SML-O4" (two simple spans 60 + 110 ft:
  pier R = 154.122 kips per lane, the two-truck case governs; pier moment 0).

## 2026-10-29 — PR: sbd2-cleanup-decisions — `deflection()` option `opt.neglect` (added; existing results unchanged)
### Where
- `deflection(R,opt)`, anchor `secs.forEach((s,si)=>{const g=G[si];let v=0,vn=0,vp=0;`.
  - Before: `secs.forEach((s,si)=>{const g=G[si];let v=0;for(let a=0;a<J.length;a++){const j=J[a];v+=Pl[a]*(g[j]+(g[j+1]-g[j])*T[a]);}v*=im[si]*cc.aS;`
    and `const vd=DF*(v+uDn),vu=DF*(v+uUp),r=res[si];`
  - After: `secs.forEach((s,si)=>{const g=G[si];let v=0,vn=0,vp=0;for(let a=0;a<J.length;a++){const j=J[a],e=Pl[a]*(g[j]+(g[j+1]-g[j])*T[a]);v+=e;if(e<0)vn+=e;else vp+=e;}`
    `let vD,vU;if(opt.neglect){vD=vn*(im[si]*cc.aS);vU=vp*(im[si]*cc.aS);}else{v*=im[si]*cc.aS;vD=vU=v;}` and `const vd=DF*(vD+uDn),vu=DF*(vU+uUp),r=res[si];`
  - Header comment: `opt.neglect` documented. Without the option the arithmetic is the same operation for operation (`v*=im*aS`).
- Why: Steel Bridge (apps/steel-bridge, SB2-A4) applies GirderDetail's LL8 rule to the live load deflection: axles that do not add to the
  deflection sought are neglected (the downward value sums only the downward axle effects, the upward only the upward ones).
### Governing provision
- AASHTO LRFD 10th Ed. Art. 3.6.1.3.1 (axles that do not contribute to the extreme force effect under consideration shall be neglected),
  3.6.1.3.2. No formula, factor or unit changed for existing callers (Moving Load Generator does not pass the option).
### Check case
- Three spans 20 + 20 + 20 ft, HL-93 truck per lane with IM: largest downward deflection 0.00301 in (all axles) → 0.00305 in (`neglect: true`);
  22 of 61 sections larger, none smaller; one span 60 ft: identical (every ordinate downward). Option absent = `false`: identical output.
### How verified
- `node tests/engine/run.mjs moving-load`: the 35 recorded parity cases hash identically; new test "deflection opt.neglect".
### Other copies
- None.

## 2026-10-29 — PR: sb2-x1-pointload — staticAnalysis: a point load next to a mesh node is applied inside its element (SB2-X1; equilibrium fix; Moving Load Generator unchanged)
Loaded by: `Moving Load Generator.html` (does not call `staticAnalysis`; its results are unchanged) and `apps/steel-bridge/index.html`
(engine `apps/steel-bridge/engine/analysis.js`: dead-load stages, camber, cross-frame point loads).
### Problem
- `staticAnalysis` made every point load a mesh node. A load closer than ~0.01 ft to another node (a station, support, plate or load
  boundary) made a very short element. Its stiffness grows as 1/l³, so the dense LU solve, which has no pivoting, loses accuracy for the
  whole beam.
  - Steel Bridge, 28° skew built-in: a frame at 217.994 ft, 0.006 ft from the 218 ft station, made ΣR 0.75 lb short of 102.66 kip. The
    Analysis tab's DC1 equilibrium step read "not met".
  - Check beam (below), ΣR − ΣP: 6.6e-3 kips at 0.005 ft, 0.31 kips at 0.001 ft, −62 kips at 1e-4 ft.
### Where
- `staticAnalysis`, mesh (anchor `// Mesh: supports, stations, segment and load boundaries, point loads`).
  - Before: `… dist.forEach(d=>key.push(d[0],d[1])); pts.forEach(p=>key.push(p[0]));` and `const hmax=spec.hmax||Lt/240, x=[ks[0]];`
  - After: `const hmax=spec.hmax||Lt/240, tolP=0.05*hmax, inP=[];`
    `pts.forEach(p=>{const dm=Math.min(...key.map(v=>Math.abs(v-p[0])));if(dm>1e-6&&dm<tolP&&p[0]>0&&p[0]<Lt)inP.push(p);else key.push(p[0]);});`
    and `const x=[ks[0]];`
  - What this does: a point load more than 1e-6 ft but less than 0.05 h_max from an earlier key does not become a node. Every other point
    load is a key as before.
- Fixed-end forces (anchor `const F=new Float64Array(nd);`): each `inP` load adds its exact beam fixed-end forces to its element's `FEF`.
  - P at a from the element start, b = l − a: R1 = P b²(3a+b)/l³, M1 = P a b²/l², R2 = P a²(a+3b)/l³, M2 = −P a² b/l².
  - The nodal load is skipped for these loads: `pts.forEach(p=>{if(!inP.includes(p))F[2*idxOf(p[0])]-=p[1];});`
- Station output: `vL` / `mL` from the element to the left now subtract an `inP` load inside that element: `vL −= P`, `mL −= P(l − a)`.
### Engineer's decision (2026-10-29) and reasoning
- The load keeps its exact position. This is more accurate than snapping it to the node, which would move it up to 0.05 h_max.
- Fixed-end forces are exact for the beam element, so nodal displacements, M, V and R stay exact for the given EI, the same as for loads
  at nodes.
- The 0.05 h_max bound limits the stiffness ratio of neighbouring elements to about 8,000. At 0.1 ft (0.07 h_max, still meshed as a node)
  the check beam's ΣR error is 2e-7 kips. That is round-off.
### Governing provision
- None changed. This is statics and linear beam theory, with no AASHTO formula, factor or unit involved.
### Check case (`tests/engine/static.test.mjs`, "SB2-X1")
- Simple span 100 ft, EI = 29000 × 10000/144, w = 1 klf, P = 10 kips at 49.995 ft (0.005 ft from the 50 ft station):
  - R_A = 50 + 10(50.005)/100 = 55.0005, R_B = 54.9995, ΣR = 110
  - M(50) = 1250 + 10(49.995)(50)/100 = 1499.975 kip-ft
  - V(50) = 55.0005 − 50 − 10 = −4.9995 kips
  - The engine matches all of these to 1e-7 relative. That is the same round-off as w alone (1.6e-8).
- 110 + 140 + 110 ft, I 60000 / 120000 / 60000 in⁴, w = 1.2 klf, P = 1 kip at 222 − d ft:
  - ΣR − 433 before the fix: 6.6e-3 (d = 0.005 ft), 0.31 (0.001), −62 (1e-4) kips.
  - After: ≤ 2.1e-9 kips for every d.
  - M(222) tends continuously to the value with the load at the node (−16.285742 kip-ft).
### How verified
- `node tests/engine/run.mjs moving-load`: the 35 Moving Load Generator cases hash identically. `analyze` is untouched, and the page does
  not call `staticAnalysis`.
- `static`, `simple`, `analysis`, `crossframes`, `girderdetail`: all pass. GirderDetail parity of the dead-load and uniform analyses is
  unchanged in the printed maxima.
- Where no point load lies within (1e-6 ft, 0.05 h_max) of a key, the mesh, the loads and the code path are the same as before, so results
  are bit-identical.
- Steel Bridge default project, ΣR of DC1 steel + cross-frames, relative error before → after:
  - 0°: 5.6e-10 → 5.6e-10
  - 15°: unchanged
  - 28°: −7.3e-6 → −2.4e-9
  - 45°: −9.7e-8 → −1.2e-8
- `tests/engine/crossframes.test.mjs`: the ΣR tolerance is tightened from 1e-5 to 1e-7.
- One headless load of apps/steel-bridge/index.html, 28° skew, Analysis run: the equilibrium step shows no "not met", 0 console errors.
### Other copies
- None. Moving Load Generator uses `analyze`, which has its own mesh (influence lines, loads at nodes) and is not affected.
### Open items
- SB2-X1 closed (fixlog/steel-bridge.md).

## 2026-11-07 — PR: claude/ml-h1-axle-on-section (PR #1106: https://github.com/mlococo88/All-Structural/pull/1106) (H1: each axle placed exactly on each moment section; results can only rise; §4)
Loaded by: `Moving Load Generator.html` and `apps/steel-bridge/index.html` (engine `apps/steel-bridge/engine/analysis.js`,
`autodesign.js` call `SharedMovingLoad.analyze`).
### Problem (review 2026-11-07, finding H1; slightly unconservative)
- `analyze` swept the lead axle at `m.step` (default 1 ft) for each rear-axle spacing (`m.hStep`, default 2 ft), then refined
  spacing (0.5 ft) and position (0.1 ft) only around the coarse winner.
- At a moment section that is not on the 1 ft grid (e.g. x = 82.5 ft), no axle of the s = 14 ft truck can stand on the section,
  while the s = 14.5 ft truck can. s = 14.5 won the coarse sweep and s = 14 was never revisited. The +M envelope was low by up
  to about 0.8 %. Shear already had a forced "axle exactly at the cut" pass; moment did not.
### Where
- `analyze` → `sweep(cfg)`, right after the shear pass (anchor `// Shear: also place each axle exactly at the cut`).
- Before: nothing after the shear pass's `for(let a=0;a<nA;a++)refineAt(cfg,xc+dir*cfg.offs[a],dir,[[ei,dMax,dMin]]);}`.
- After (added, before the closing `}` of `sweep`):
  ```
  if(opt.axleOnM!==false)for(const dir of m.dirs)for(const [ei,dMax,dMin,,cutEl] of act){if(cutEl>=0||effs[ei].t!=='M')continue;const xs=effs[ei].x;
    for(let a=0;a<nA;a++)refineAt(cfg,xs+dir*cfg.offs[a],dir,[[ei,dMax,dMin]]);}
  ```
  For every swept configuration (each spacing, the secondary vehicle, each two-truck headway, and the spacing / headway
  refinements, which also go through `sweep`), each axle `a` is put exactly on each moment section (lead axle at
  x_section + dir·offset_a). The grid sweep and both refinements are kept. `refineAt` only replaces an envelope value that it
  exceeds, so no result can go down.
- `opt.axleOnM === false` leaves the new positions out (the engine before H1). Only the parity tests use it. Header comment updated.
### Governing provision
- AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.3.1: the truck (rear spacing 14–30 ft, Art. 3.6.1.2.2) is placed to produce the extreme
  force effect. No formula, factor or unit changed; the search now finds positions it could miss.
### Check case (per lane, with IM 1.33, HL-93 truck + lane, DF 1, LLF 1, step 1 ft, spacing step 2 ft)
| Spans | Section | Before | After | Grid at 0.25 / 0.5 ft (before H1) |
|---|---|---|---|---|
| 60/90/90/60 | span 2, 0.25L (x = 82.5 ft) +M | 878.68 (s = 14.5) | 884.35 (s = 14) | 884.35 |
| 110/130 | span 2, 0.15L (x = 129.5 ft) +M | 757.35 (s = 14.5) | 763.68 (s = 14) | 763.68 |
| 90/90 | span 1, 0.65L (x = 58.5 ft) +M | 1517.76 (s = 14.5) | 1524.25 (s = 14) | 1524.25 |
- Hand check of the first row: the governing truck after the fix has its middle 32 k axle on the section (x = 82.5), the 8 k
  front and the 32 k rear axles 14 ft either side (68.5 and 96.5 ft). The independent force-method solver of the review gives
  884.22; the 0.13 difference is the engine's linear interpolation of the influence line between mesh nodes (Lt/240), the same
  as for every other section.
- Spans whose twentieth points are on whole feet (100/100, 100/120, 80/100/80): every section bit-identical.
### How verified
- `node tests/engine/run.mjs moving-load`: the 35 recorded parity cases hash identically with `axleOnM:false` (nothing else in
  the engine changed); new test "H1": the three check cases above, the middle axle on the section, and for 100/100, 100/120,
  80/100/80, 60/90/90/60, 82.5/82.5 (HL-93), 95/95 (fatigue), 75/75 (E80) every maximum ≥ before and every minimum ≤ before,
  identical on the whole-foot spans.
- Headless page (origin/main vs branch, default project with spans 100/100, 100/120, 80/100/80, 60/90/90/60, 110/130): no
  section lower; 0 / 0 / 0 / 8 / 4 sections higher (worst +0.65 %, x = 217.5 ft of 60/90/90/60, the mirror of 82.5); the
  factored result cards unchanged; 0 console errors.
- Run time of the 35 cases: 92.9 s before, 94.7 s after (noise level).
- Steel Bridge (`apps/steel-bridge`, on hold, not changed): see the PR for its test results.
### Other copies
- None.
### Open items
- Reactions were checked (82.5/82.5 ft, support off the grid): unchanged, the position refinement already finds them, so no
  reaction pass was added.

## 2026-11-07 — PR: claude/ml-pedestrian-load (PR #1125: https://github.com/mlococo88/All-Structural/pull/1125) (M2: optional pedestrian load m.ped; absent = no change)
Loaded by: `Moving Load Generator.html` (new optional input, default off) and `apps/steel-bridge/index.html` (never sets `m.ped`:
results unchanged).
### Problem (review 2026-11-07, M2)
- No pedestrian load: LRFD 3.6.1.6 requires 0.075 ksf on sidewalks wider than 2 ft at the same time as the vehicles, and the single
  uniform-load slot is used by the lane load.
### Where / before → after (`analyze`)
- New block before `const res=effs.map(()=>({max:0,maxG:null,min:0,minG:null}));`:
  `PED = m.ped&&m.ped.w>0 ? {w, df (default 1), max, min, Ap, An, g} : null`; per effect `PED.max = w·A⁺·df`, `PED.min = w·A⁻·df`
  (A⁺, A⁻ = the positive / negative influence-line areas already used for the patterned lane), and the envelope terms
  `pedMax = PED.max / g⁺`, `pedMin = PED.min / g⁻` with g = `dfOf(ef, ±1)` (0 when g ≤ 0, with a warning).
- Before: `vMax=cfg.scale*(im*axMax+uf*uMax+laneMax[ei])` (and the same for vMin) in `sweep` and `refineAt`, and
  `vMax=imArr[ei]*(SL.w*D.lp+P1*hi)` in the Std. Spec. lane case. After: `+pedMax[ei]` / `+pedMin[ei]` added outside `cfg.scale`
  and outside impact in all three places.
- Return: `...(PED?{ped:PED}:{})`; a warning describes the load when it is on.
- Why /g: the page reports γ_LL · g · (per-lane value). With PL entered per girder line and its own DF_PL, the factored PL effect is
  γ_LL · w · A · DF_PL, independent of the vehicle DF.
### Governing provision
- AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.6 (0.075 ksf, simultaneous with the vehicular live load), Art. 3.6.2.1 (no IM on pedestrian
  loads); Table 3.4.1-1 (PL is part of LL, γ_LL).
### Decisions (pending engineer review)
- PL is patterned on the contributing parts of the influence line, like the lane load (it is a live load that may be partial).
- PL is not reduced by the 0.90 multi-vehicle factor (3.6.1.3.1 reduces the two trucks and the lane; PL kept in full, conservative).
- PL is added to every highway vehicle case except the fatigue truck (3.6.1.4 has no PL) and rail; not in step mode or deflection
  (3.6.1.3.2 deflection is the vehicular load).
### Check case (`tests/engine/moving-load.test.mjs`, "M2"; per lane, DF 1)
- 1 span 100 ft, HL-93, w_PL = 0.075 × 6 ft = 0.45 k/ft: midspan M = 2821.6 + 0.45 × 100²/8 = 2821.6 + 562.5 = 3384.1 kip-ft. Tool:
  before 2821.6 (no PL possible), after 3384.1. End reaction + 0.45 × 100/2 = +22.5 kips.
- Own DF: g = 0.8, DF_PL = 0.5: factored PL contribution γ_LL × 562.5 × 0.5 (per-lane value + 562.5 × 0.5 / 0.8 = +351.56).
- 2 × 100 ft, pier −M: PL on both spans −0.45 × 100²/8 = −562.5 (tool −562.46, mesh integration).
### How verified
- `node tests/engine/run.mjs moving-load`: the 35 parity cases hash identically (no `m.ped`); new test "M2" passes; `m.ped` absent
  or w = 0 gives identical `res`.
### Other copies
- None.

## 2026-11-08 — PR: claude/shared-ml-notes (PR #1241: https://github.com/mlococo88/All-Structural/pull/1241) — `warnNL`: a display-only list form of the pedestrian-load and Std. Spec. lane-loading warnings (MLNL-3; no result or string change)
### Where (`analyze`)
- `const warn=[]; let segSum=0;` → `const warn=[], warnNL=[]; let segSum=0;` plus the helper (anchor `/* MLNL-3 (2026-11-08): warnNL[k]`):
  ```js
  const nlWarn=(str,nl)=>{warn.push(str);warnNL[warn.length-1]=nl;};
  ```
- Std. Spec. lane loading, before:
  ```js
  if(m.stdLane)warn.push(`Std. Spec. lane loading (${m.stdLane.w} k/ft + ${m.stdLane.PM} k moment / ${m.stdLane.PV} k shear and reactions; a second ${m.stdLane.PM} k in one other span for negative moment) is checked as a separate case and enveloped with the vehicle, with impact. Where it governs, the case reads "Std. lane" and "@" is the concentrated-load position.`);
  ```
  after (the same string, built from the same three parts as its list form):
  ```js
  if(m.stdLane){const ld=`${m.stdLane.w} k/ft + ${m.stdLane.PM} k moment / ${m.stdLane.PV} k shear and reactions; a second ${m.stdLane.PM} k in one other span for negative moment`,
      cs='is checked as a separate case and enveloped with the vehicle, with impact.',gv='the case reads "Std. lane" and "@" is the concentrated-load position.';
    nlWarn(`Std. Spec. lane loading (${ld}) ${cs} Where it governs, ${gv}`,{lead:'Std. Spec. lane loading '+cs,items:[['Loads:',ld+'.'],['Where it governs:',gv]]});}
  ```
- Pedestrian load, before:
  ```js
  if(PED){warn.push(`Pedestrian load ${PED.w} k/ft on this girder line (DF ${PED.df}) is included with every vehicle case: patterned on the parts of the influence line that add, no impact, not reduced in the multi-vehicle case (LRFD 3.6.1.6, 3.6.2.1). Per-lane values include w·A·DF_PL / g so that the factored values carry γ_LL·w·A·DF_PL. Step mode and deflection do not include it.`);
  ```
  after:
  ```js
  if(PED){const ld=`Pedestrian load ${PED.w} k/ft on this girder line (DF ${PED.df}) is included with every vehicle case:`,ap='patterned on the parts of the influence line that add, no impact, not reduced in the multi-vehicle case (LRFD 3.6.1.6, 3.6.2.1).',
      pl='include w·A·DF_PL / g so that the factored values carry γ_LL·w·A·DF_PL.',ni='Step mode and deflection do not include it.';
    nlWarn(`${ld} ${ap} Per-lane values ${pl} ${ni}`,{lead:ld,items:[['Applied:',ap],['Per-lane values',pl],['Not included:',ni]]});
  ```
- Return: the returned object is unchanged (same enumerable keys); `warnNL` is added to it as a **non-enumerable** property, so result
  comparisons, `JSON.stringify` and hashes see the same object as before:
  ```js
  // before
  return {m,effs,res,rows,x,sup,Lt,IL,ends,dfOf,warn,check,supNodes,stepSolve,stepCase,varOK,imSpan,imR,effR,A,nf,fmap,nn,...(PED?{ped:PED}:{})};
  // after
  const out={m,effs,res,rows,x,sup,Lt,IL,ends,dfOf,warn,check,supNodes,stepSolve,stepCase,varOK,imSpan,imR,effR,A,nf,fmap,nn,...(PED?{ped:PED}:{})};
  Object.defineProperty(out,'warnNL',{value:warnNL,enumerable:false,writable:true,configurable:true});
  return out;
  ```
  (A first version returned it as a normal key; `tests/smoke/project-library.mjs --tool mlg` then reported the new key as a result difference.) `warnNL[k]` is `{ lead, items: [[lead words, text]…] }` for these two warnings
  and empty (undefined) for every other warning; a page may show it in place of `warn[k]`.
### Problem
- MLNL-2 open item (#1221): the two warnings are long (554 / 294 characters with a multi-span DF list; 508 / 300 at the HS20 default) and are built
  here, so Moving Load Generator could not split them. Their strings must stay as they are (other code tests them: the input-tab marks `MSG`,
  `tests/engine/moving-load.test.mjs` "M2" `/^Pedestrian load/`, the parity hashes).
### Governing provision
- None: display only. No formula, factor, unit, value, code reference or warning text changes.
### Check case
- Moving Load Generator, HS20 preset, pedestrian load on (0.45 k/ft, DF 1.00) and Std. Spec. lane loading on: `RES.warn` identical to main
  (`JSON.stringify` equal; 653 characters in all); `RES.warnNL` = [lane list, pedestrian list] at the same indices.
### How verified
- `node tests/engine/run.mjs moving-load`: the 35 parity cases still hash identically to the original functions (warnings included) and "M2" passes.
- Steel Bridge app (loads this file; not edited, and it reads neither `warn` nor `warnNL` of `analyze`): `node tests/engine/run.mjs` (analysis,
  loads, report, … all files) and `node tests/smoke/steel-bridge-report.mjs`: pass, unchanged.
- Moving Load Generator: see `fixlog/Moving Load Generator.md` (MLNL-3).
### Other copies
- None.

## 2026-11-08 — PR: claude/nl-ml (PR #1250: https://github.com/mlococo88/All-Structural/pull/1250) — `warnNL` for the two LRFD fatigue-truck warnings (MLNL-4; no result or string change)
### Where (`analyze`, the `if(m.short==='Fatigue'){…}` block, anchor `/* MLNL-4 (2026-11-08): the two fatigue-truck warnings`)
- Before:
  ```js
  if(fd&&!m.rail)warn.push(`LRFD fatigue truck: the fatigue DFs entered under Factors & Analysis are used for this vehicle (moment ${fd.M!=null?fd.M:'= highway span DFs'}, shear ${fd.V!=null?fd.V:'= highway span DFs'}, negative moment ${fd.N!=null?fd.N:fd.M!=null?fd.M:'= highway DF'}); they should be the ONE-LANE DF divided by 1.2 (LRFD 3.6.1.4.3b, C3.6.1.1.2). LLF = ${ll}: use γ = 1.75 (Fatigue I) or 0.80 (Fatigue II), Table 3.4.1-1.${fl?'':' The current LLF is not a fatigue load factor.'}`);
  else warn.push(`LRFD fatigue truck: the distribution factors and live load factor entered (LLF = ${ll}) are applied exactly as given. For fatigue use the ONE-LANE distribution factor divided by 1.2 to remove the multiple presence factor (LRFD 3.6.1.4.3b, C3.6.1.1.2), not the strength (multi-lane) DF, and γ = 1.75 (Fatigue I) or 0.80 (Fatigue II), Table 3.4.1-1.${fl?'':' The current LLF is not a fatigue load factor.'}${m.rail?'':' Enter the fatigue DFs under Factors & Analysis to apply them to this vehicle.'}`);}
  ```
- After (the same strings, built from the parts of their list forms, with the MLNL-3 helper `nlWarn`):
  ```js
  const gm='γ = 1.75 (Fatigue I) or 0.80 (Fatigue II), Table 3.4.1-1.',nf='The current LLF is not a fatigue load factor.';
  if(fd&&!m.rail){const ld='LRFD fatigue truck: the fatigue DFs entered under Factors & Analysis are used for this vehicle',
      dfs=`moment ${fd.M!=null?fd.M:'= highway span DFs'}, shear ${fd.V!=null?fd.V:'= highway span DFs'}, negative moment ${fd.N!=null?fd.N:fd.M!=null?fd.M:'= highway DF'}`,
      one='they should be the ONE-LANE DF divided by 1.2 (LRFD 3.6.1.4.3b, C3.6.1.1.2).',lf=`LLF = ${ll}: use ${gm}`;
    nlWarn(`${ld} (${dfs}); ${one} ${lf}${fl?'':' '+nf}`,{lead:ld+':',items:[['DFs used:',dfs+'.'],['One-lane DF:',one],['Load factor:',lf]].concat(fl?[]:[['Check:',nf]])});}
  else{const ld=`LRFD fatigue truck: the distribution factors and live load factor entered (LLF = ${ll}) are applied exactly as given.`,
      df='the ONE-LANE distribution factor divided by 1.2 to remove the multiple presence factor (LRFD 3.6.1.4.3b, C3.6.1.1.2), not the strength (multi-lane) DF',
      en='Enter the fatigue DFs under Factors & Analysis to apply them to this vehicle.';
    nlWarn(`${ld} For fatigue use ${df}, and ${gm}${fl?'':' '+nf}${m.rail?'':' '+en}`,{lead:ld,items:[['DF:','for fatigue use '+df+'.'],['Load factor:',gm]].concat(fl?[]:[['Check:',nf]],m.rail?[]:[['Fatigue DFs:',en]])});}}
  ```
  `R.warn` is unchanged; `R.warnNL[k]` (non-enumerable, MLNL-3) now also holds the list form of the fatigue warning. Items are left out (not `null`) when their condition is off, so pages can map over them.
### Problem
- MLNL-3 open item (#1241): the two fatigue-truck warnings were one paragraph each (e.g. 424 characters at the Fatigue preset default, LLF 1.75, no fatigue DFs; 467 with a non-fatigue LLF).
### Governing provision
- None: display only. No formula, factor, unit, value, code reference or warning text changes (LRFD 3.6.1.4.3b, C3.6.1.1.2, Table 3.4.1-1 quoted as before).
### Check case
- Fatigue preset, 2 spans 60/80, LLF 1.75, no fatigue DFs: `warn` = "LRFD fatigue truck: the distribution factors and live load factor entered (LLF = 1.75) are applied exactly as given. For fatigue use the ONE-LANE … Enter the fatigue DFs under Factors & Analysis to apply them to this vehicle." (424 characters, as on main); `warnNL` = lead "LRFD fatigue truck: … (LLF = 1.75) are applied exactly as given." with **DF:** "for fatigue use the ONE-LANE distribution factor divided by 1.2 … not the strength (multi-lane) DF.", **Load factor:** "γ = 1.75 (Fatigue I) or 0.80 (Fatigue II), Table 3.4.1-1.", **Fatigue DFs:** "Enter the fatigue DFs …". With fatigue DFs 0.5 / 0.6 / 0.55 and LLF 1.0: lead "LRFD fatigue truck: the fatigue DFs entered under Factors & Analysis are used for this vehicle:" with **DFs used:** "moment 0.5, shear 0.6, negative moment 0.55.", **One-lane DF:**, **Load factor:** "LLF = 1: use γ = 1.75 …", **Check:** "The current LLF is not a fatigue load factor."
### How verified
- Node, main vs branch `analyze` on 40 Fatigue models (LLF 1.75 / 0.80 / 1.0 / 1.35 × rail off / on × 5 fatigue-DF sets: none, all three, M only, all blank, V and N): `warn` byte-identical and the same enumerable keys in all 40; `warnNL` present for the fatigue warning in all 40.
- `node tests/engine/run.mjs moving-load`: the 35 parity cases hash identically (warnings included). Whole engine suite; `node tests/check-syntax.mjs`.
- **Consumers (CLAUDE.md §3; every tool that loads shared/moving-load.js):** Moving Load Generator (shows `warnNL` with `mlNL`, MLNL-3: see `fixlog/Moving Load Generator.md`, same PR; `tests/smoke/phone-layout.mjs --tool mlg`, `tests/smoke/project-library.mjs --tool mlg`) and apps/steel-bridge (not edited: on hold; it reads `warn` only; `tests/smoke/steel-bridge-report.mjs` run).
### Other copies
- None.

## 2026-11-26 — PR: claude/moving-load-speed (PR #1738: https://github.com/mlococo88/All-Structural/pull/1738) (MLSP) — vJump's node test worked once per axle position (speed only; no computed result changed)
- **Request (engineer, 2026-11-26, approved "Yes, merge once proven" for bit-identical speed changes only).**
- **Where:** `analyze()`, new `atNodes(xp, lo, N0, N1, a)` (anchor `// MLSP (2026-11-26, speed only;`), right after `vJump`; used in `sweep(cfg)` and `refineAt(cfg, p, dir, list)`.
- **Before:** in the inner loop over the active effects and the axles, every shear effect called `vJump(cutEl, cutL, f, xp, P)`, which returns null unless `!(Math.abs(xp - x[c]) > 1e-6)` for its cut node `c = cutL ? cutEl : cutEl + 1`:
  `if(cutEl>=0){const vj=vJump(cutEl,cutL,f,XP[a],cfg.loads[a]);if(vj){…;continue;}}`
- **After:** per axle position, `atNodes` writes the run of nodes `N0[a] … N1[a]` for which that condition holds (contiguous around xp: |xp − x[c]| is monotonic in c on each side of xp; found from the mesh interval `lo` of xp outward; NaN xp: every node, as vJump); vJump is called only for an effect whose cut node is in that run:
  `if(cutEl>=0){const c=cutL?cutEl:cutEl+1,vj=c>=N0[a]&&c<=N1[a]?vJump(cutEl,cutL,f,XP[a],cfg.loads[a]):null;if(vj){…;continue;}}` (the same in refineAt with `ef.cutL`, `pos[a]`, `Pa[a]`).
  vJump returns the same value as before where it is called, and null exactly where it is not, so every sum takes the same terms in the same order.
- **Problem:** speed only (vJump about 9 % of a steel Auto design run's self time in the profile).
- **Governing provision:** none (no formula, factor or result changed). §4 pure refactor.
- **Check case / How verified:** `node tests/engine/run.mjs moving-load` (the 35 recorded parity cases hash identically, rail, HS20, Std. lane and HL-93 cases among them); the steel hash script (62 cases of steel analyses, evaluations, Auto design runs and 15 moving-load runs with their influence lines): every hash byte-identical on origin/main and this branch. CPU of analyze on the built-in steel project's two models (HL-93, fatigue), best of 3: 7379 ms → 6969 ms (−5.6 %).
- **Consumers (CLAUDE.md §3; every tool that loads shared/moving-load.js):** Moving Load Generator (`tests/smoke/phone-layout.mjs --tool mlg`, `decimal-entry.mjs --tool mlg`, `project-library.mjs --tool mlg`: pass) and apps/steel-bridge (engine suite). No display change.
### Other copies
- None.

## 2026-11-27 — PR: claude/sb-ss-statics (PR #1741: https://github.com/mlococo88/All-Structural/pull/1741) (SSIL) — simple spans: influence lines by statics (opt-in m.ilStatics), envelopes reused for another stiffness (opt.reuse)   [§4: results move ≤ 7.5e-9 relative]
- **Request (engineer, 2026-11-26, "Yes, build it for review"; §4, not merged without the engineer's approval).**
- **Where:** `analyze(m, opt)`, anchor `// SSIL (2026-11-26, opt-in m.ilStatics with m.simple;` (influence lines) and `// SSIL: opt.reuse,` (after `const res=effs.map(…)`); `sweep()` (`cfgs.push(cfg);if(RU)return;`), `refineAt()` (`if(RU)return;`), the Std. lane block (`if(m.stdLane&&!RU)`).
- **Before (every model):** each influence ordinate by the stiffness solve: a unit load at node j (`b[fmap[2*j]] = -1`, `luSolve`), the effect from its element's end forces (`-k*(6*l*v1+4*l*l*t1-6*l*v2+2*l*l*t2)` for M, `k*(12*d[2*e]+6*l*d[2*e+1]-12*d[2*e+2]+6*l*d[2*e+3])` for V, `ΣK·d` for R; the hinged element at an interior support of simple spans released).
- **After (only `m.simple && m.ilStatics`; every other model as before, bit for bit):** load 1 at node j in span k, a = x[support k], b = x[support k+1], L = b − a:
  - R at a: (b − x_j)/L; R at b: (x_j − a)/L (an interior support: the sum of the two spans' parts); a load on a support: 1 there, 0 elsewhere;
  - M at section x_s in span k: (b − x_s)(x_j − a)/L for x_j ≤ x_s, (x_s − a)(b − x_j)/L for x_j ≥ x_s; a section on a support: 0;
  - V in element e of span k: −(x_j − a)/L for j ≤ e, (b − x_j)/L for j > e (the unit jump at the cut added in `ends` and the sweep, as before);
  - a load in another span: 0.
  `opt.reuse` (a result of the same model except `m.segs[].I`, so the same mesh, both with statics lines): its envelopes (`res`) are copied and the vehicle sweep, its refinement and the Std. lane case are skipped (they depend on the lines, the mesh and the loads only); the stiffness, LU factors (deflection) and everything else are the model's own.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 4.4 (acceptable methods of structural analysis: classical statics of a determinate simple span); loads unchanged, Arts. 3.6.1.2 (design truck, tandem, lane), 3.6.1.3 (application), 3.6.2.1 (IM).
- **Check case (hand):** simple span L = 120 ft, HL-93 per lane: M at x = 60 ft: ordinates ξ/2 (ξ ≤ 60): truck 32 kip at 60 ft (30.0), 32 kip at 74 ft (23.0), 8 kip at 46 ft (23.0): 32(30) + 32(23) + 8(23) = 1,880 k-ft × 1.33 = 2,500.4; lane 0.64 × 120²/8 = 1,152 → 3,652.4 k-ft. Before 3,652.3999986625, after 3,652.4000000000. V at x = 0⁺: 32(1.000) + 32(106/120) + 8(92/120) = 32 + 28.2667 + 6.1333 = 66.400 × 1.33 = 88.312; lane 0.64 × 120/2 = 38.4 → 126.712 kip. Before 126.7119999331, after 126.7120000000.
- **How verified:** see the steel-bridge SSIL entry (hash list and per-quantity differences); `node tests/engine/run.mjs simple-span` (2 new tests: the statics lines equal the stiffness lines to 1e-8 on 1 and 3 simple spans, this hand check to 1e-12, the flag ignored on continuous spans; opt.reuse gives a fresh run's envelopes, bit for bit, for another stiffness, and is not taken for other spans, without the flag or on continuous spans); `node tests/engine/run.mjs moving-load` (the 35 recorded parity cases: no case sets the flag, identical).
- **Consumers (CLAUDE.md §3):** Moving Load Generator does not set `m.ilStatics`: its results are unchanged (its simple spans keep the stiffness-solve lines); apps/steel-bridge sets it (steel-bridge SSIL).
### Other copies
- None.

## 2026-12-03 — branch sb-rating-defl (SBDL2) — deflection(): opt-in `byCase`, the two 3.6.1.3.2 cases kept apart   [no result change: opt-in, off by default]
- **Request (engineer, 2026-12-03):** Steel Bridge shows the LL deflection of both loading cases (truck with IM alone; 25 % truck with IM + lane), the governing one marked. `deflection()` returned only the governing value per section.
- **Where:** `deflection(R, opt)`, header comment (the `byCase` paragraph after `neglect`); anchor `const res=secs.map(` and the end of the per-section update `if(vu>r.up+1e-12){r.up=vu;r.upG={lab:cc.lab,p,dir};}`.
- **Before:** `const res=secs.map(()=>({dn:0,dnG:null,up:0,upG:null}));` … `if(vu>r.up+1e-12){r.up=vu;r.upG={lab:cc.lab,p,dir};}});`
- **After:** `const byC=!!opt.byCase&&mode==='lrfd';` `const res=secs.map(()=>byC?{dn:0,dnG:null,up:0,upG:null,byC:{T:{dn:0,dnG:null,tr:0,ln:0},L:{dn:0,dnG:null,tr:0,ln:0}}}:{dn:0,dnG:null,up:0,upG:null});` … `if(vu>r.up+1e-12){r.up=vu;r.upG={lab:cc.lab,p,dir};}` + `if(byC){const q=r.byC[cc.lane?'L':'T'];if(vd<q.dn-1e-12){q.dn=vd;q.dnG={lab:cc.lab,p,dir};q.tr=DF*vD;q.ln=DF*uDn;}}});` (T: the truck case, `cc.lane` false; L: 25 % truck + lane; tr / ln the truck and lane parts of that case's dn, dn = tr + ln). The governing dn, dnG, up, upG are computed exactly as before; byCase only records more.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 3.6.1.3.2 (deflection loading, the larger of the two cases), 2.5.2.6.2. No formula, factor or result changed (§4 pure addition).
- **Check case:** built-in Steel Bridge project, span 2 (140 ft), per lane at x = 180 ft: T 1.3950 in; L 0.3487 + 0.7833 = 1.1320 in; governing dn = −1.3950 (as before). Simple 250 ft span (D = 96 in): T 6.5292, L 1.6323 + 6.8737 = 8.5060 in: L governs.
- **How verified:** `tests/engine/moving-load.test.mjs` new test "deflection opt.byCase": on four span sets (with and without neglect) every field of the result without `byC` equals the result without byCase (JSON-identical), min(T.dn, L.dn) = dn, dn = tr + ln, T has no lane part, mode 'veh' adds nothing; the 35 recorded parity hashes unchanged (full moving-load file passes).
- **Consumers (CLAUDE.md §3; every tool that loads shared/moving-load.js):** apps/steel-bridge (sets byCase: fixlog/steel-bridge.md SBDL2; engine suite) and Moving Load Generator.html (does not set it: output unchanged; smokes below).
### Other copies
- None.

## 2026-12-13 — branch claude/c1213-mlg1 (MLG-1) — analyze(): shear effects keyed by element and side; the right-support row of a short span gets its own cut   [§4: support shears of spans ≤ L_total/12 change]
- **Decision:** engineer, 2026-12-13 (pending item MLG-1, reported by the MIDAS Beam add-in chat 2026-12-12).
- **Where:** `analyze(m, opt)`, "Output effects and table rows" (anchor `const elx=t===20?i-1:i`), the plate-transition block (anchor `let vi=vKey[i`) and the scanV pass (anchor `if(m.scanV)for(let e=0;e<nn-1;e++){`).
- **Problem:** `vKey` was keyed by element only. The mesh step is h = L_total/240, so in a span with L/20 ≤ h (L ≤ L_total/12) the 19/20 point's node starts the last element before the right support. The t = 20 row (cut at the element's right end, `cutL:false`) then found that element's key already taken by the t = 19 row (cut at its left end) and reused it, so the right-support row showed the shear just right of 0.95L. Unconservative where |V| grows toward the support (V_min). V_max at that row falls slightly. Spans longer than L_total/12 were not affected.
- **Before:**
  ```js
      const elx=t===20?i-1:i;
      let vi=vKey[elx];
      if(vi===undefined){vi=vKey[elx]=effs.length;effs.push({t:'V',el:elx,cutL:t!==20,x:x[i],spans:[k]});}
  ...
    let vi=vKey[i];if(vi===undefined){vi=vKey[i]=effs.length;effs.push({t:'V',el:i,cutL:true,x:x[i],spans:[k]});isNew=true;}
  ...
    if(m.scanV)for(let e=0;e<nn-1;e++){if(vKey[e]!==undefined)continue;
      vKey[e]=effs.length;effs.push({t:'V',el:e,cutL:true,x:x[e],spans:[spanAt((x[e]+x[e+1])/2)],scan:true});}}
  ```
- **After:** (with a 3-line MLG-1 comment above the first line)
  ```js
      const elx=t===20?i-1:i, vk=elx+(t===20?'R':'L');
      let vi=vKey[vk];
      if(vi===undefined){vi=vKey[vk]=effs.length;effs.push({t:'V',el:elx,cutL:t!==20,x:x[i],spans:[k]});}
  ...
    let vi=vKey[i+'L'];if(vi===undefined){vi=vKey[i+'L']=effs.length;effs.push({t:'V',el:i,cutL:true,x:x[i],spans:[k]});isNew=true;}
  ...
    if(m.scanV)for(let e=0;e<nn-1;e++){if(vKey[e+'L']!==undefined||vKey[e+'R']!==undefined)continue;   // MLG-1: either side taken = skip, as before
      vKey[e+'L']=effs.length;effs.push({t:'V',el:e,cutL:true,x:x[e],spans:[spanAt((x[e]+x[e+1])/2)],scan:true});}}
  ```
  The scanV pass skips an element whose cut is already taken on either side, exactly as before. A plate transition now reuses only a left-end cut: before, it could take a right-end (support) cut if it fell on the node one element before a support. With h = L_total/240, that position is unlikely and is not in any tested case.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 3.6.1.2–3.6.1.3 (HL-93), 4.6.2 (influence-line envelopes). The method, loads and factors are unchanged. Only the section the support row reads changes, from 0.95L⁺ to L⁻.
- **Hand check** (pinned, `tests/engine/mlg-short-span-shear.test.mjs`): 20 + 150 + 150 ft as **simple spans** (MLG "simple" on), HL-93, IM 1.33 on the axles, per lane, before DF and γ_LL. Span 1 right support:
  - After (V just left of B): tandem 25 kip on B and 25 kip at 16 ft: −(25 + 25 × 16/20)(1.33) − 0.64 × 20/2 = −59.85 − 6.40 = **−66.25 kip**.
  - Before (the row showed V just right of 19 ft): −(25 × 19/20 + 25 × 15/20)(1.33) − 0.64 × (19 × 19/20)/2 = −56.525 − 5.776 = **−62.30 kip** (6.3 % low).
- **Check case** (continuous, pinned): 20 + 150 + 150 ft continuous, page-default girder, HL-93 (truck governs), per lane with IM. Span 1 right support: V_min **−177.82 → −178.44 kip (+0.35 %)**, V_max 56.01 → 56.00. Every other row, moment and reaction is unchanged.
- **Other cases run (old vs new engine, every row):**
  - 150 + 150 + 20 ft, end support of span 3: V_min −83.78 → −87.93 kip (+4.95 %).
  - 10 + 60 + 60 + 60 ft, span 1 right support: V_min −109.79 → −111.91 (+1.93 %).
  - 20 + 150 + 150 ft, HL93-Tandem: −147.15 → −147.77 (+0.43 %); HS20: −132.56 → −133.38 (+0.61 %).
  - 100 + 120 ft: identical (the effects list is unchanged).
  - `tests/engine/moving-load.test.mjs` (canonical-JSON hashes of 28 cases, none with a span ≤ L_total/12): unchanged.
- **Consumers (CLAUDE.md §3; every tool that loads shared/moving-load.js):**
  - Moving Load Generator.html changes as above. Its screen and report now state the rule: fixlog/Moving Load Generator.md, MLG-1.
  - apps/steel-bridge: no change found. Its live-load, fatigue, finishing-machine and rating models add a mesh key at the midpoint of the station interval before each support (`preSup`, GirderDetail VLLr), so the 19/20 point and the support are never in one element. Checked with `analyzeGirder` old vs new on 20 + 150 + 150 (continuous and simple), 150 + 150 + 20 and 100 + 120: ll and fat VR/VL/M and the LL reactions are identical.
  - The PS Bridge and Timber engine tests load the file only for parity checks. PS Bridge and Timber do not load it in the page.
- **Saved data:** no key or format change.
### Other copies
- None.

## 2026-12-15 — MBE30 — optional largest headway of the multi-vehicle case (`m.mHmax`)   [new optional input; no result change when absent]
### Where
- `analyze(m,opt)`, Case 3 (multi-vehicle), anchor `const Hmax=`:
  - Before: `const Hmax=Math.min(Lt,2*Math.max(...m.spans));`
  - After: `const Hmax=m.mHmax>0?Math.max(m.mHmin,m.mHmax):Math.min(Lt,2*Math.max(...m.spans));`
- Refinement, anchor `if(h){const v=+(+h[1]+dd).toFixed(2);`:
  - Before: `if(v>=m.mHmin-1e-9)newH.add(v);`
  - After: `if(v>=m.mHmin-1e-9&&!(m.mHmax>0&&v>Math.max(m.mHmin,m.mHmax)+1e-9))newH.add(v);`
- Header: `m.mHmax` documented.
### Why
- Steel Bridge rates the lane-type legal load model with its two trucks exactly 30 ft apart (MBE 4th Ed. Fig. D6A-5; engineer 2026-12-15):
  it passes `mHmax = mHmin = 30` (fixlog/steel-bridge.md MBE30).
### Governing provision
- AASHTO MBE 4th Ed. Art. 6A.4.4.2.1a, Fig. D6A-5 (two 75 % Type 3-3 trucks, 30 ft apart, + 0.2 klf).
### Check case (`tests/engine/sb-mbe30.test.mjs`)
- Two 100 ft spans, constant EI, Legal-Lane preset, IM 0, DF 1, pier moment:
  - `mHmax` 30: −1216.21 kip-ft at H = 30 ft. Hand (influence line −a(L² − a²)/(4L²) at the engine's axle positions):
    trucks −966.27 + lane −0.2(100²)/8 = −250.00 → −1216.27 kip-ft.
  - absent (or 0): −1222.248 kip-ft at H = 36.5 ft, as before.
### How verified
- Absent `mHmax` (every caller but Steel Bridge's lane-type rating run) the code path is the old one: `moving-load` parity test and
  the MLG tests pass unchanged.
### Loaded by
- `Moving Load Generator.html` (does not set `mHmax`: unchanged), `apps/steel-bridge/index.html`.
