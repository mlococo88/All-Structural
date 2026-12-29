# Fix log — Steel Beam Design - AISC 15th.html

Governing basis used for fixes: AISC 360-16 (as stated in the tool), Steel Construction Manual 15th Ed.

Note: the file uses CRLF line endings. Many functions are defined more than once and the **last
definition wins** (see O4). Every edit below was checked to be in the live (last) definition, or in a function defined only once.

## 2026-10-04 — PR: claude/fix-steel-beam (PR #3: https://github.com/mlococo88/All-Structural/pull/3)

### F1. E7 effective width of I-shape webs used c1/c2 = 0.22/1.49   [calc change] [more conservative]
- **Where:** function `compStrength` (≈ line 1708). Anchor: `if(cc.web.cls==='slender'){const r=beOf(p.hClear,p.tw,`. Also the explanatory text in the user manual (≈ line 3928, anchor `with c₁/c₂ = `) and the worked block's `vars` (≈ line 9576, anchor `['c_1,c_2',`).
- **Problem:** the web is a stiffened element (Table E7.1 case (a), c1 = 0.18, c2 = 1.31). The code used the case (c) values for "all other elements", which overstate b_e and A_e when the web is slender in compression and E7-2 governs. The flange values (0.22/1.49) and the HSS wall values (0.20/1.38) were already correct and were not changed.
- **Governing provision:** AISC 360-16 §E7.1, Eqs. E7-2/E7-3, Table E7.1 case (a).
- **Before:**
  ```js
  if(cc.web.cls==='slender'){const r=beOf(p.hClear,p.tw,cc.web.lam,cc.web.lr,0.22,1.49);
  ```
- **After:**
  ```js
  if(cc.web.cls==='slender'){const r=beOf(p.hClear,p.tw,cc.web.lam,cc.web.lr,0.18,1.31); /* Table E7.1 case (a): stiffened element (web) */
  ```
  Text: `0.22/1.49 for most elements and 0.20/1.38 for square and rectangular HSS walls;` → `0.18/1.31 for I-shape webs (Table E7.1 case (a)), 0.20/1.38 for square and rectangular HSS walls (case (b)), and 0.22/1.49 for all other elements such as flanges (case (c));`. Vars: `'0.22, 1.49 (0.20, 1.38 for HSS walls)'` → `'0.18, 1.31 for I-shape webs; 0.20, 1.38 for HSS walls; 0.22, 1.49 for flanges'`.
- **Check case:** W21X48, A992 (F_y = 50), L_cx = L_cy = L_cz = 10 ft. A_g = 14.1 in², h = 18.76 in, t_w = 0.350 in, h/t_w = 53.6, F_cr = 34.12 ksi.
  - λ_r = 1.49√(29000/50) = 35.88. Threshold λ_r√(F_y/F_cr) = 43.44 < 53.6, so the web is reduced.
  - Before (0.22/1.49): F_el = (1.49·35.88/53.6)²·50 = 49.75 ksi; b_e = 16.635 in; removed area 0.744 in²; A_e = 13.356 in²; φP_n = 0.9(34.12)(13.356) = 410.17 kip.
  - After (0.18/1.31): F_el = (1.31·35.88/53.6)²·50 = 38.46 ksi; √(F_el/F_cr) = 1.0617; b_e = 18.76(1 − 0.18·1.0617)(1.0617) = 16.110 in; removed area (18.76 − 16.110)(0.35) = 0.927 in²; A_e = 13.173 in²; **φP_n = 404.53 kip (−1.4 %)**.
  - W24X55, L_c = 10 ft: φP_n 391.43 → 387.33 kip. At L_c = 20 ft (F_cr = 12.0 ksi) the web is not reduced, so there is no change.
- **How verified:** node run of `compStrength` from the original and the edited script; hand check above. The built-in Validation examples give identical results before and after.
- **Other copies of this code:** none known.

### F2. Built-up I-shape flag now uses the k_c-based flange limits   [calc change] [more conservative]
- **Where:** functions `classifyFlex` (≈ line 1415) and `classifyComp` (≈ line 1436); worked display in the live `classFlexBlock` (≈ line 9489) and the label in the dead earlier copy (≈ line 3156). Anchors: `return{flange:mk(lamF,0.38*rt,1.0*rt,'10')` and `return{flange:mk(lamF,0.56*rt,'1')`.
- **Problem:** with "built-up" checked, the tool still used the rolled-shape limits λ_r = 1.0√(E/F_y) (flexure) and 0.56√(E/F_y) (compression), which are unconservative for welded sections with slender webs. The flag only switched off the §G2.1(a) shear rule. The λ_r values feed F3-1, F4-13 and F5 FLB and the E7 flange effective width.
- **Governing provision:** AISC 360-16 Table B4.1b case 11 (λ_r = 0.95√(k_cE/F_L)); Table B4.1a case 2 (λ_r = 0.64√(k_cE/F_y)); k_c = 4/√(h/t_w), 0.35 ≤ k_c ≤ 0.76 (Table B4.1 note [a]); F_L = 0.7F_y for doubly symmetric sections (S_xt/S_xc = 1, Eq. F4-6a). The tool only builds doubly symmetric I-shapes.
- **Before:**
  ```js
    const lamF=(p._kind==='I')?p.bf/(2*p.tf):p.bf/p.tf;
    return{flange:mk(lamF,0.38*rt,1.0*rt,'10'),web:mk(p.htw,3.76*rt,5.70*rt,'15')};
  ...
    const lamF=(p._kind==='I')?p.bf/(2*p.tf):p.bf/p.tf;
    return{flange:mk(lamF,0.56*rt,'1'),web:mk(p.htw,1.49*rt,'5')};
  ```
- **After:**
  ```js
    const lamF=(p._kind==='I')?p.bf/(2*p.tf):p.bf/p.tf;
    if(p._kind==='I'&&p._built){ /* built-up I: Table B4.1b case 11, lambda_r = 0.95 sqrt(kc E/FL); doubly symmetric, so FL = 0.7Fy (F4-6a) */
      const kc=Math.max(0.35,Math.min(0.76,4/SQ(p.htw))),FL=0.7*Fy;
      const fl=mk(lamF,0.38*rt,0.95*SQ(kc*E/FL),'11');fl.kc=kc;fl.FL=FL;
      return{flange:fl,web:mk(p.htw,3.76*rt,5.70*rt,'15')};
    }
    return{flange:mk(lamF,0.38*rt,1.0*rt,'10'),web:mk(p.htw,3.76*rt,5.70*rt,'15')};
  ...
    const lamF=(p._kind==='I')?p.bf/(2*p.tf):p.bf/p.tf;
    if(p._kind==='I'&&p._built){ /* built-up I: Table B4.1a case 2, lambda_r = 0.64 sqrt(kc E/Fy) */
      const kc=Math.max(0.35,Math.min(0.76,4/SQ(p.htw)));
      const fl=mk(lamF,0.64*SQ(kc*E/Fy),'2');fl.kc=kc;
      return{flange:fl,web:mk(p.htw,1.49*rt,'5')};
    }
    return{flange:mk(lamF,0.56*rt,'1'),web:mk(p.htw,1.49*rt,'5')};
  ```
  Display (live `classFlexBlock`): the flange λ_r expression is `c.flange.case==='11'?'0.95\\sqrt{k_cE/F_L}':'1.0\\sqrt{E/F_y}'`, and for case 11 an extra line shows k_c and F_L. In the dead copy, the label `'Flange (B4.1b case 10)'` → `'Flange (B4.1b case '+D.clsF.flange.case+')'`.
- **Check case:** W21X48, A992, flagged built-up, L_b = 0. b_f/2t_f = 9.465, h/t_w = 53.6, Z_x = 107, S_x = 93.0.
  - k_c = 4/√53.6 = 0.546.
  - Flexure λ_r: before 1.0√(29000/50) = 24.08; after 0.95√(0.546·29000/35) = 20.21. λ_p = 9.15.
  - F3-1: M_n = 5350 − (5350 − 3255)(9.465 − 9.152)/(λ_r − 9.152). Before 5306 kip-in, so **φM_n = 397.95 kip-ft**. After 5291 kip-in, so **φM_n = 396.80 kip-ft**.
  - Compression λ_r: before 0.56√580 = 13.49; after 0.64√(0.546·29000/50) = 11.39 (flange still nonslender).
  - W14X90 built-up (k_c capped at 0.76): flexure λ_r 24.08 → 23.84; φM_n 573.61 → 573.36 kip-ft.
  - Rolled shapes (flag off): unchanged.
- **How verified:** node run of `classifyFlex`, `classifyComp` and `flexFor`, before and after, plus the hand check above.
- **Other copies of this code:** none known.

### F3. Member mode: a blocked flexure check no longer drops out of the interaction   [bug fix] [more conservative]
- **Where:** `memberDesignAll` (≈ line 4433). Anchor: `const rx=C.flexGov.dcr`
- **Problem:** if the major-axis flexure route was blocked (dcr = ∞), the member-mode interaction used rx = 0, so the Interaction check could show PASS. Beam mode already carried ∞ into the interaction.
- **Before:**
  ```js
  const rx=C.flexGov.dcr===Infinity?0:C.flexGov.dcr,ry=C.dcrMy||0,rp=C.dcrP||0;
  ```
- **After:**
  ```js
  const rx=C.flexGov.dcr,ry=C.dcrMy||0,rp=C.dcrP||0;   /* a blocked flexure check (dcr = Infinity) makes the interaction FAIL, as in beam mode */
  ```
- **Check case:** member mode, C12X20.7 A36 with b_f doubled by override (noncompact flange, so the route is blocked), M_ux = 20 kip-ft, V_ux = 5 kip, L_b = 10 ft → before: Interaction H1-1b = 0.000, PASS; after: Interaction = ∞, shown as FAIL with DCR "—". The "One or more flexural routes are blocked" warning shows in both.
- **How verified:** node run of `memberDesignAll`.
- **Other copies of this code:** batch mode already reports BLOCKED. Beam mode already behaved this way.

### F4. Axial tension: clear warning that it is not checked; H3.3 stress sum uses |P_u|   [display + calc change] [more conservative]
- **Where:** `buildDesignChecks` (≈ line 1995, right after the Interaction check push; anchor `const tenC=`); `h33Check` (≈ line 5384, anchor `const fa=`).
- **Problem:** in beam and member modes a negative P_u (tension) was silently ignored. There is no D2 check and no H1.2 interaction. Batch mode already printed a note. Also, `h33Check` used the signed P_u, so a tension **reduced** the H3.3 normal stress f_n (unconservative).
- **Decision:** a D2 check needs net area and shear-lag data that the tool does not collect, so D2/H1.2 were **not** implemented (not clean). A warning is shown instead, per the task.
- **Governing provision:** AISC 360-16 Chapter D, §H1.2, §H3.3(a).
- **Before:**
  ```js
    const fa=(dem.Pu||0)/p.A;
  ```
  (no warning)
- **After:**
  ```js
    const fa=Math.abs(dem.Pu||0)/p.A;   /* magnitude: an axial tension stress adds to the bending stress on the tension side */
  ```
  and in `buildDesignChecks`:
  ```js
  const tenC=D.perCombo.filter(c=>c.man&&(+c.man.Pu||0)<0);
  if(tenC.length)D.warns.push('Axial TENSION (Pᵤ < 0) is entered for: '+tenC.map(c=>c.name).join(', ')+'. Tension is NOT checked: Chapter D (tensile yielding and rupture) and the §H1.2 interaction are not implemented, and the tension is left out of the H1-1 interaction. Check the member in tension and its connections separately.'+(D.perCombo.some(c=>c.h33)?' (The §H3.3 stress sum includes |Pᵤ|/A.)':''));
  ```
- **Check case:** W18X35 A992 (A = 10.3 in²), P_u = −50 kip, M_ux = 60 kip-ft, V_ux = 10 kip, open-section torsion "conc_pp", L = 20 ft, T = 2 kip-ft at midspan:
  - before: f_a = −4.85 ksi, f_n = 26.74 ksi, H3.3 dcr = 26.74/45 = 0.594, no warning;
  - after: f_a = +4.85 ksi, f_n = 36.45 ksi, H3.3 dcr = 0.810, and the tension warning is shown.
  - Hand check: 50/10.3 = 4.85; 26.74 + 2(4.85) = 36.45.
  - Batch mode passes P_u clamped to ≥ 0, so it is unchanged.
- **How verified:** node run of `h33Check` and `memberDesignAll`.
- **Other copies of this code:** batch mode (`batchCheckRow`) already had its own tension note; it was not changed.

### F5. H3.3 open-section torsion: warning when flexural buckling governs below yield   [display] [no result change]
- **Where:** `buildDesignChecks` (≈ line 1997, anchor `const h33B=`).
- **Problem:** `h33Check` compares f_n with φF_y and f_v with φ0.6F_y only. §H3.3(c) also requires the buckling limit state. Where LTB or local buckling gives φM_n/S_x < φF_y, the H3.3 check can pass while the member is buckling-critical.
- **Decision:** a full H3.3(c) implementation needs a design decision on how to combine warping normal stress with LTB, so it was **not** implemented. A warning is shown instead, with the governing combination and an indicative ratio (f_bx + σ_w)/(φM_n/S_x), which is labelled "not a code DCR". The DCRs are unchanged.
- **Governing provision:** AISC 360-16 §H3.3(c).
- **Before:** (no warning)
- **After:**
  ```js
  const h33B=D.perCombo.filter(c=>c.h33&&c.flexGov&&!c.flexGov.blocked&&c.flexGov.phiMn>0&&c.flexGov.phiMn*12/D.p.Sx<0.9*D.p.mat.Fy*(1-1e-9));
  if(h33B.length){ ... D.warns.push('§H3.3 open-section torsion: the normal-stress check compares fₙ with φFᵧ only; the buckling limit state of §H3.3(c) is NOT checked. ...'); }
  ```
  (see the file for the full message text)
- **Check case:** member mode, W18X35 A992, L_b = 20 ft, C_b = 1, M_ux = 60 kip-ft, torsion as in F4 → φM_n = 60/0.8667 = 69.2 kip-ft, φM_n/S_x = 69.2·12/57.6 = 14.42 ksi < φF_y = 45 ksi. The H3.3 check still shows dcr 0.70 to 0.81 (PASS), and the new warning shows f_bx + σ_w = 31.60 ksi, indicative ratio 2.19. **This case shows that the existing H3.3 check can pass a member that is far over its LTB capacity once warping stress is added.**
- **How verified:** node run of `memberDesignAll`.
- **Other copies of this code:** batch mode (`batchCheckRow` → `h33Check`) does not show this warning (see O2).

## 2026-10-04 — PR: claude/step1-group4 (PR #30: https://github.com/mlococo88/All-Structural/pull/30)
### S1. "← All tools" link and shared project info   [feature (no result change)]
- **Date / type:** 2026-10-04, feature (no result change).
- **Where:** CSS after `#projGrid input::placeholder{color:#8FA3BC}`, `#hdr` markup after `<div class="byline">by Mario Lococo</div>`, new `#projShare` row after `<div id="projGrid"></div>`, and two new `<script>` blocks before `</body>`.
- **Purpose:** link back to `tools.html` (`target="_top"`, hidden in print); "Use shared project info" / "Share project info" on the `bridgeSuite.v1.projectMeta` channel (`_schema:"bridge-project-meta"`, HANDOFF.md §4.1). Use reads with `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm listing every field that will be overwritten (old → new), writes only fields this tool has, never blanks a field when the shared value is empty, and skips a non-`YYYY-MM-DD` value for a date input.
- **Field mapping:** S.proj.name (`data-fkey="proj_name"`) → projectName; S.proj.by → preparedBy; S.proj.chk → checkedBy; S.proj.date → date. Not in this tool's inputs (sent as ""): bridgeId, jobNo, client, location. Subject, Task and Checked date are not mapped. (`S.proj.num` / `S.proj.client` are read by the report but have no input, so they are neither sent nor written.)
- **Governing provision:** none (no engineering change). Spec: HANDOFF.md §4.1 and §5.
- **Before / After** (exact; edits applied in this order, each anchor occurs once; line endings preserved):
  1.
     - Before:
  ```html
  #projGrid input::placeholder{color:#8FA3BC}
  ```
     - After:
  ```html
  #projGrid input::placeholder{color:#8FA3BC}
  #hdr .alltools{display:inline-block;margin-top:2px;font-family:var(--font-ui);font-size:8.5pt;color:#C7D4E4;text-decoration:none}
  #hdr .alltools:hover{color:#fff;text-decoration:underline}
  #projShare{display:flex;gap:6px;margin-top:5px}
  #projShare button{font-family:var(--font-ui);font-size:8pt;padding:2px 8px;border:1px solid #ffffff44;border-radius:3px;background:#ffffff14;color:#fff;cursor:pointer}
  #projShare button:hover{background:#ffffff2a}
  @media print{.alltools,#projShare{display:none!important}}
  ```
  2.
     - Before:
  ```html
          <div class="byline">by Mario Lococo</div>
  ```
     - After:
  ```html
          <div class="byline">by Mario Lococo</div>
          <a class="alltools" href="tools.html" target="_top">&larr; All tools</a>
  ```
  3.
     - Before:
  ```html
      <div id="projGrid"></div>
  ```
     - After:
  ```html
      <div id="projGrid"></div>
      <div id="projShare">
        <button type="button" onclick="bxUseProjectInfo()">Use shared project info</button>
        <button type="button" onclick="bxShareProjectInfo()">Share project info</button>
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
    var PRODUCER="Steel Beam Designer", FILE="Steel Beam Design - AISC 15th.html";
    var MAP={projectName:'[data-fkey="proj_name"]', preparedBy:'[data-fkey="proj_by"]', checkedBy:'[data-fkey="proj_chk"]', date:'[data-fkey="proj_date"]'};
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
- **Behaviour notes:** Use dispatches `input` on the `txtInput` fields, so the existing handler sets `S.proj[key]` and calls `schedule()` (recompute, `autosave()`, undo history). The header grows by one short button row.
- **Saved data:** no existing key or format changed. New keys are only the HANDOFF channel keys `bridgeSuite.v1.projectMeta` and `bridgeSuite.v1.projectMeta.updatedAt`, written on "Share project info".
- **Check case:** n/a, no computed result changes. Hand check: open the tool, type a project name, click "Share project info"; open another tool, click "Use shared project info", accept the confirm; the name appears and survives a reload.
- **How verified:** Every plain inline script syntax-checked (Node `vm.Script`, same parser as `node --check`); BridgeXfer block compared byte-for-byte with HANDOFF.md §5; page loaded in jsdom (CDN scripts not loaded) before and after the change with no new errors; Share → Use exercised between tools with jsdom localStorage (ASCE7-16 → ACI Rebar, Steel Beam → Shear and Moment, Concrete Beam Capacity shell against stub tab documents), including cancel, empty shared values (field kept), a non-ISO date on a date input (skipped), an empty channel and a wrong `_schema` (refused). `git diff` shows no removed lines other than the ones listed under Before. No calculation code was touched.
- **Other copies of this code:** none. BridgeXfer v1 is also in: ACI Rebar Development Length.html, ASCE7-16 Load Generator.html, Concrete Beam Capacity.html (shell), Steel Beam Design - AISC 15th.html, Shear and Moment Diagrams.html.

## 2026-10-04 — PR: claude/conn-asce7-steelbeam (PR #33: https://github.com/mlococo88/All-Structural/pull/33)
### C1. Building-load hand-off receiver: "Pull from ASCE 7-16" and "Import hand-off (JSON)"   [feature: hand-off (no result change)]
- **Date / type:** 2026-10-04, feature: hand-off (no result change).
- **Where:** header `#projShare` row (anchor `onclick="bxShareProjectInfo()">Share project info</button>`); `loadTable()` (anchor `tdN.innerHTML=(ld.nm||'')`); `buildDeriveTab()` first line (anchor `function buildDeriveTab(pg){`, defined once); `buildPrintReport()` after the title block (anchor `pr.appendChild(tb);` followed by `if(isMember())pr.appendChild(`); one new `<script>` block after the shared-project-info script, before `</body>`. File uses CRLF; the inserted lines use CRLF too. All edited functions are defined once (see O4).
- **Purpose:** reads channel `bridgeSuite.v1.buildingLoads` (`_schema:"bridge-building-loads"`, version ≤ 1). The dialog shows producer, time, project and the sender's notes; the user enters the tributary width TW (default = TW_L + TW_R of the Tributary Load Generator), picks the load types, the target case of each, the wind pressure (default roof uplift), all or selected spans, and "replace previously imported loads" (default) or "add". A live summary lists every load that will be removed and added and any new case; nothing changes until **Import** is clicked. Line load w (kip/ft) = p (psf) × TW (ft) / 1000. Imported loads are ordinary unfactored uniform loads tagged `ld.bx`; replace removes only tagged loads of the selected types. The source goes into the new optional field `S.bxSrc.buildingLoads` and is shown in the header, in the Load Derivation tab (with the conversion for every imported load) and at the top of the printed report. `BridgeXfer.markAdopted('buildingLoads','steelbeam',producedAt)` clears the "new data available" marker. Nothing runs on page load except refreshing that marker and the source line.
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

- **User choices (each logged in `S.bxSrc.buildingLoads`):** TW; spans; wind pressure (roofUplift default); target case per type; replace/add. Default ticks: a type is ticked only if it has a non-zero value, the target case is used by an active strength combination, and the Tributary Load Generator does not already apply a pressure to that case (so D is unticked in the default project, which already has 15 psf DL through the generator, and Lr is unticked because no combination uses LR).
- **Validation:** `_schema`, `schemaVersion ≤ 1`, corrupt JSON (BridgeXfer); `units.pressure` must be `psf` or `kPa` (× 20.885434), anything else refused; `factored:true` refused; D, L, Lr, S must be finite and ≥ 0; every W value finite; `W.wall` ≥ 0; SDS, SD1, Ie finite and ≥ 0; TW must be > 0 and ≤ 200 ft; at least one type and one span.
- **Governing provision:** none changed. No formula, factor or default changed; the only effect is adding loads the user confirms. Spec: HANDOFF.md §3, §4.7, §5.
- **Before / After** (exact; each anchor occurs once):
  1. Header buttons.
     - Before:
  ```html
      <button type="button" onclick="bxShareProjectInfo()">Share project info</button>
    </div>
  ```
     - After:
  ```html
      <button type="button" onclick="bxShareProjectInfo()">Share project info</button>
      <button type="button" onclick="bxPullBuildingLoads()" title="Import nominal area loads (psf) from the ASCE 7-16 Load Generator as line loads (HANDOFF.md, channel buildingLoads)">Pull from ASCE 7-16<span id="bxBldNew" style="display:none;color:#FDE68A;font-weight:700"> &#9679; new data available</span></button>
      <button type="button" onclick="document.getElementById('bxBldFile').click()">Import hand-off (JSON)</button><input type="file" id="bxBldFile" accept=".json,application/json" style="display:none" onchange="bxImportBuildingLoads(event)">
      <span id="bxBldSrc" style="font-family:var(--font-ui);font-size:8pt;color:#C7D4E4;align-self:center"></span>
    </div>
  ```
  2. `loadTable()` badge.
     - Before:
  ```js
    tdN.innerHTML=(ld.nm||'')+(locked?'<span class="genBadge">'+(ld.gen.src==='sw'?'auto SW':'trib')+'</span>':'');
  ```
     - After:
  ```js
    tdN.innerHTML=(ld.nm||'')+(locked?'<span class="genBadge">'+(ld.gen.src==='sw'?'auto SW':'trib')+'</span>':'')+(ld.bx?'<span class="genBadge" title="Imported building load (hand-off); see the Load Derivation tab">imported</span>':'');
  ```
  3. `buildDeriveTab()`.
     - Before:
  ```js
function buildDeriveTab(pg){
  if(!S.trib.on&&!S.trib.sw){
  ```
     - After:
  ```js
function buildDeriveTab(pg){
  if(typeof bxDeriveBuilding==='function')bxDeriveBuilding(pg);   /* imported building loads (HANDOFF.md §4.7) */
  if(!S.trib.on&&!S.trib.sw){
  ```
  4. `buildPrintReport()`.
     - Before:
  ```js
  tb.appendChild(tt);
  pr.appendChild(tb);
  if(isMember())pr.appendChild(
  ```
     - After:
  ```js
  tb.appendChild(tt);
  pr.appendChild(tb);
  if(typeof bxSourceLine==='function'&&bxSourceLine())pr.appendChild(el('div','note',bxSourceLine()));   /* hand-off source (HANDOFF.md §3.4) */
  if(isMember())pr.appendChild(
  ```
  5. New script, inserted between the shared-project-info `</script>` and `</body>` (BridgeXfer v1 is already in this file from Step 1 and is reused):
  ```html
<script>
/* Building-load hand-off receiver (HANDOFF.md §4.7, channel buildingLoads, sender: ASCE7-16 Load Generator.html).
   "Pull from ASCE 7-16" / "Import hand-off (JSON)". Nothing is applied on page load: the user opens the dialog,
   enters the tributary width and choices, reviews what will be removed and added, and clicks Import.
   Imported loads are ordinary unfactored uniform loads (positive down) tagged ld.bx = {ch:'buildingLoads', ...}
   so they can be found and replaced later. The source is kept in the new optional field S.bxSrc.buildingLoads. */
(function(){
  var CH='buildingLoads', SCHEMA='bridge-building-loads', MAXV=1, RID='steelbeam';
  var TYPES=['D','L','Lr','S','W'];
  var DEF_CASE={D:'DL',L:'LL',Lr:'LR',S:'SL',W:'WL'};
  var TYPE_LBL={D:'Dead',L:'Live (floor)',Lr:'Roof live',S:'Snow',W:'Wind'};
  var KPA_PSF=20.885434;   /* 1 kPa = 1000 N/m2 x 0.0208854 psf per N/m2 */
  var WIND={
    roofUplift:{lbl:'Roof uplift (most negative MWFRS roof pressure)', short:'roof uplift', abs:false},
    roofDown:{lbl:'Roof downward (most positive MWFRS roof pressure)', short:'roof down', abs:false},
    wall:{lbl:'Wall, governing magnitude (applied as + in the beam\u2019s load plane)', short:'wall', abs:true},
    wallPressure:{lbl:'Wall, windward pressure (as published, + toward the wall)', short:'wall pressure', abs:false},
    wallSuction:{lbl:'Wall, leeward/side suction (as published, \u2212 away from the wall)', short:'wall suction', abs:false}
  };
  function isNum(v){ return typeof v==='number' && isFinite(v); }
  function f2(v,d){ return isNum(v) ? (Math.round(v*Math.pow(10,d==null?2:d))/Math.pow(10,d==null?2:d)).toString() : '\u2014'; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function when(iso){ var d=new Date(iso); if(isNaN(d)) return String(iso||'?');
    function p(n){ return (n<10?'0':'')+n; }
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }

  /* ---- validate a payload and convert it to psf; returns {err:[], warn:[], psf:{D,L,Lr,S}, wind:{key:psf}, seis} ---- */
  function check(p){
    var out={err:[],warn:[],psf:{},wind:{},seis:null};
    var e=BridgeXfer.validate(p,SCHEMA,MAXV); if(e){ out.err.push(e); return out; }
    var u=(p.units&&p.units.pressure)||'', k=null;
    if(u==='psf') k=1; else if(u==='kPa') k=KPA_PSF;
    else { out.err.push('Unknown pressure unit "'+u+'". Only psf (or kPa, converted at 1 kPa = '+KPA_PSF+' psf) is accepted.'); return out; }
    if(k!==1) out.warn.push('Pressures converted from kPa to psf (\u00D7 '+KPA_PSF+').');
    if(p.factored===true){ out.err.push('The payload says its values are factored. This tool imports nominal (unfactored) loads only.'); return out; }
    var a=p.areaLoads;
    if(!a || typeof a!=='object'){ out.err.push('The payload has no areaLoads.'); return out; }
    ['D','L','Lr','S'].forEach(function(t){
      var v=a[t]; if(v===null || v===undefined){ out.psf[t]=null; return; }
      if(!isNum(v)){ out.err.push(t+' is not a finite number ('+JSON.stringify(v)+').'); return; }
      if(v<0){ out.err.push(t+' = '+v+' psf is negative; a gravity area load must be \u2265 0.'); return; }
      out.psf[t]=v*k;
    });
    var W=a.W;
    if(W!==null && W!==undefined){
      if(typeof W!=='object') out.err.push('W is not an object.');
      else Object.keys(WIND).forEach(function(key){
        var v=W[key]; if(v===null || v===undefined) return;
        if(!isNum(v)){ out.err.push('W.'+key+' is not a finite number ('+JSON.stringify(v)+').'); return; }
        if(key==='wall' && v<0){ out.err.push('W.wall is a magnitude and must be \u2265 0 (got '+v+').'); return; }
        out.wind[key]=v*k;
      });
      if(isNum(out.wind.roofUplift) && out.wind.roofUplift>0) out.warn.push('W.roofUplift is positive ('+f2(out.wind.roofUplift)+' psf): no MWFRS case gives net uplift.');
    }
    var s=p.seismic;
    if(s && typeof s==='object'){
      ['SDS','SD1','Ie'].forEach(function(key){ var v=s[key]; if(v!==null && v!==undefined && (!isNum(v) || v<0)) out.err.push('seismic.'+key+' is not a non-negative number.'); });
      out.seis=s;
    }
    var any=['D','L','Lr','S'].some(function(t){ return isNum(out.psf[t]); }) || Object.keys(out.wind).length>0;
    if(!out.err.length && !any) out.err.push('The payload contains no area load that can be imported.');
    return out;
  }

  function caseUsed(id){ return S.combos.some(function(c){ return c.on!==false && (c.f[id]||0)!==0; }); }
  function caseExists(id){ return S.cases.some(function(c){ return c.id===id; }); }
  function defaults(chk){
    var tw=(S.trib && (S.trib.twL+S.trib.twR)>0) ? S.trib.twL+S.trib.twR : 10;
    var o={tw:tw, spans:'all', mode:'replace', wind:null, types:{}};
    o.wind=isNum(chk.wind.roofUplift)?'roofUplift':(isNum(chk.wind.wall)?'wall':(Object.keys(chk.wind)[0]||null));
    TYPES.forEach(function(t){
      var v=(t==='W') ? (o.wind?chk.wind[o.wind]:null) : chk.psf[t];
      var cs=DEF_CASE[t];
      var dbl=S.trib && S.trib.on && (S.trib.p[cs]||0)!==0;
      o.types[t]={on: isNum(v) && v!==0 && !dbl && caseUsed(cs), lc:cs};
    });
    return o;
  }
  /* ---- the import plan: exactly what will be removed and added. Pure apart from reading S. ---- */
  function plan(p,chk,o){
    var r={err:[],warn:[],remove:[],add:[],newCases:[],rows:[]};
    var tw=+o.tw;
    if(!isNum(tw) || tw<=0) r.err.push('Enter a tributary width greater than 0 ft.');
    else if(tw>200) r.err.push('Tributary width '+tw+' ft is outside the accepted range (0 to 200 ft).');
    var nsp=S.geom.spans.length, spans=null;
    if(o.spans!=='all'){
      spans=(o.spans||[]).filter(function(i){ return i>=0 && i<nsp; });
      if(!spans.length) r.err.push('Select at least one span.');
    }
    var sel=TYPES.filter(function(t){ return o.types[t] && o.types[t].on; });
    if(!sel.length) r.err.push('Select at least one load type to import.');
    var seenCase={};
    sel.forEach(function(t){
      var psf=(t==='W') ? (o.wind?chk.wind[o.wind]:null) : chk.psf[t];
      if(!isNum(psf)){ r.err.push(t+': no value in the hand-off.'); return; }
      var wdef=(t==='W')?WIND[o.wind]:null;
      var pUse=(wdef && wdef.abs) ? Math.abs(psf) : psf;
      var lc=String(o.types[t].lc||DEF_CASE[t]).toUpperCase().replace(/\W/g,'').slice(0,4);
      if(!lc){ r.err.push(t+': no target load case.'); return; }
      if(!caseExists(lc) && r.newCases.indexOf(lc)<0) r.newCases.push(lc);
      if(seenCase[lc]) r.warn.push(seenCase[lc]+' and '+t+' are both imported into case '+lc+'.');
      seenCase[lc]=t;
      if(caseExists(lc) && !caseUsed(lc)) r.warn.push('No active strength combination includes case '+lc+'; the imported '+t+' load has no effect on strength until you add a factor for '+lc+'.');
      if(!caseExists(lc)) r.warn.push('Case '+lc+' will be created. No combination includes it yet: add its factors (e.g. ASCE 7-16 Sec. 2.3.1: 1.6(Lr or S or R) in combination 3, 0.5(Lr or S or R) in 2 and 4) or the load has no effect.');
      if(S.trib && S.trib.on && (S.trib.p[lc]||0)!==0) r.warn.push('The Tributary Load Generator already applies '+S.trib.p[lc]+' psf to case '+lc+'. The imported '+t+' load acts in addition to it.');
      if(t==='W' && (o.wind==='wall'||o.wind==='wallPressure'||o.wind==='wallSuction')) r.warn.push('Wall wind is applied in this beam\u2019s load plane (the tool\u2019s + direction). Use it only for a member spanning horizontally against the wall (e.g. a girt) and set the bracing to match.');
      var w=pUse*tw/1000;
      r.rows.push({type:t,psf:psf,pUse:pUse,lc:lc,tw:tw,klf:w,wind:(t==='W')?o.wind:null});
      var nm='ASCE7 '+t+((t==='W')?' '+WIND[o.wind].short:'');
      var tag={ch:CH,type:t,psf:pUse,tw:tw,producer:p.producer||'',producedAt:p.producedAt||''};
      if(t==='W') tag.wind=o.wind;
      if(spans===null) r.add.push({nm:nm,type:'uniform',lc:lc,allSpans:true,mag:w,off:false,bx:tag});
      else spans.forEach(function(i){ r.add.push({nm:nm+' Sp'+(i+1),type:'uniform',lc:lc,allSpans:false,si:i,mag:w,off:false,bx:tag}); });
    });
    if(o.mode==='replace') S.loads.forEach(function(ld){ if(ld.bx && ld.bx.ch===CH && sel.indexOf(ld.bx.type)>=0) r.remove.push(ld); });
    if(p.info && p.info.snow && p.info.snow.drift && sel.indexOf('S')>=0)
      r.warn.push('The sender reports a snow drift (peak '+f2(p.info.snow.drift.peak)+' psf at '+p.info.snow.drift.location+'). It is NOT imported; add it as a trapezoidal load if this beam lies in the drift.');
    if(S.mode && S.mode!=='beam') r.warn.push('The tool is in '+S.mode+' mode. Imported loads are used in Beam mode only.');
    return r;
  }
  function apply(p,chk,o,via){
    var r=plan(p,chk,o); if(r.err.length) return r;
    r.newCases.forEach(function(id){ S.cases.push({id:id,name:id}); });
    var rm=r.remove;
    S.loads=S.loads.filter(function(ld){ return rm.indexOf(ld)<0; });
    r.add.forEach(function(ld){ var x=JSON.parse(JSON.stringify(ld)); x.id=newLoadId(); S.loads.push(x); });
    if(!S.bxSrc || typeof S.bxSrc!=='object') S.bxSrc={};
    S.bxSrc.buildingLoads={producer:p.producer||'',producerFile:p.producerFile||'',producedAt:p.producedAt||'',
      project:p.project||{name:'',bridgeId:''},code:p.code||'',via:via||'pull',adoptedAt:new Date().toISOString(),
      tw:+o.tw,spans:(o.spans==='all')?'all':o.spans.slice(),mode:o.mode,wind:o.wind,
      rows:r.rows.map(function(x){ return {type:x.type,psf:x.pUse,lc:x.lc,klf:x.klf,wind:x.wind}; }),
      notes:(p.notes||[]).slice(0,20)};
    BridgeXfer.markAdopted(CH,RID,p.producedAt);
    r.ok=true;
    return r;
  }

  /* ---- dialog ---- */
  function openDialog(p,via){
    var chk=check(p);
    if(chk.err.length){ alert('Building loads hand-off refused:\n  '+chk.err.join('\n  ')); return null; }
    var o=defaults(chk);
    var old=document.getElementById('bxBldOverlay'); if(old) old.remove();
    var ov=el('div'); ov.id='bxBldOverlay';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,25,40,.45);z-index:60;display:flex;align-items:center;justify-content:center';
    var box=el('div');
    box.style.cssText='background:#fff;border-radius:8px;padding:14px 18px;width:720px;max-width:96vw;max-height:88vh;overflow:auto;font-family:var(--font-ui);font-size:9pt;box-shadow:0 12px 40px rgba(0,0,0,.3)';
    ov.appendChild(box);
    box.appendChild(el('div',null,'<b style="font-size:11pt">Import building loads from '+esc(p.producer||'?')+'</b>'));
    box.appendChild(el('div','note','<b>Source:</b> '+esc(p.producer||'?')+(p.producerFile?' ('+esc(p.producerFile)+')':'')+
      ' &middot; <b>sent</b> '+esc(when(p.producedAt))+' &middot; <b>project</b> '+esc((p.project&&p.project.name)||'\u2014')+
      ' &middot; '+esc(p.code||'')+' &middot; nominal (unfactored) area loads'+(via==='file'?' &middot; from a JSON file':'')));
    if(chk.warn.length) box.appendChild(el('div','warnBox',chk.warn.map(esc).join('<br>')));
    if(p.notes && p.notes.length){
      var nb=el('details'); nb.appendChild(el('summary','hint','Sender notes ('+p.notes.length+') \u2014 read before importing'));
      nb.appendChild(el('div','note',p.notes.map(function(n){ return '&bull; '+esc(n); }).join('<br>'))); nb.open=true; box.appendChild(nb);
    }
    if(chk.seis) box.appendChild(el('div','hint','Seismic (information only, not imported): S<sub>DS</sub> = '+f2(chk.seis.SDS,3)+' g, S<sub>D1</sub> = '+f2(chk.seis.SD1,3)+' g, SDC '+esc(chk.seis.SDC||'\u2014')+', I<sub>e</sub> = '+f2(chk.seis.Ie)+'.'));
    /* tributary width and spans */
    var g=el('div'); g.style.cssText='display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin:8px 0';
    var twl=el('label',null,'<b>Tributary width</b> TW = '); var twi=document.createElement('input'); twi.type='number'; twi.step='0.5'; twi.value=o.tw; twi.style.width='70px'; twi.id='bxBldTW';
    twl.appendChild(twi); twl.appendChild(document.createTextNode(' ft')); g.appendChild(twl);
    var sp=el('div'); sp.innerHTML='<b>Spans:</b> ';
    var ra=document.createElement('input'); ra.type='radio'; ra.name='bxBldSp'; ra.checked=true; ra.id='bxBldSpAll';
    var rs=document.createElement('input'); rs.type='radio'; rs.name='bxBldSp'; rs.id='bxBldSpSel';
    var la=el('label'); la.appendChild(ra); la.appendChild(document.createTextNode(' all (entire beam) '));
    var ls=el('label'); ls.appendChild(rs); ls.appendChild(document.createTextNode(' selected: '));
    sp.appendChild(la); sp.appendChild(ls);
    var spChk=S.geom.spans.map(function(s,i){ var c=document.createElement('input'); c.type='checkbox'; c.checked=true; c.dataset.si=i;
      var l=el('label'); l.appendChild(c); l.appendChild(document.createTextNode(' Sp'+(i+1)+' ('+f2(s.L)+' ft) ')); sp.appendChild(l); return c; });
    g.appendChild(sp); box.appendChild(g);
    box.appendChild(el('div','hint','Default TW is this beam\u2019s tributary width from the Tributary Load Generator (TW\u2097 + TW\u1D63). Line load w = p \u00D7 TW / 1000 (psf \u00D7 ft / 1000 = kip/ft).'));
    /* load-type table */
    var t=el('table','cfg'); t.style.margin='6px 0';
    t.innerHTML='<tr><th>Import</th><th>Type</th><th>p (psf)</th><th>Into case</th><th>Conversion w = p \u00D7 TW / 1000</th></tr>';
    var rowsUI={};
    TYPES.forEach(function(ty){
      var tr=el('tr');
      var cb=document.createElement('input'); cb.type='checkbox'; cb.checked=!!o.types[ty].on; cb.dataset.ty=ty;
      var td0=el('td'); td0.appendChild(cb); tr.appendChild(td0);
      var td1=el('td',null,'<b>'+ty+'</b> '+TYPE_LBL[ty]); tr.appendChild(td1);
      var td2=el('td'); tr.appendChild(td2);
      if(ty==='W'){
        var ws=document.createElement('select'); ws.id='bxBldWind';
        Object.keys(WIND).forEach(function(k){ if(!isNum(chk.wind[k])) return;
          var op=document.createElement('option'); op.value=k; op.textContent=WIND[k].lbl+': '+f2(chk.wind[k])+' psf'; ws.appendChild(op); });
        if(o.wind) ws.value=o.wind;
        if(!ws.options.length){ td2.textContent='not provided'; } else td2.appendChild(ws);
        rowsUI.windSel=ws;
      } else td2.textContent=isNum(chk.psf[ty]) ? f2(chk.psf[ty]) : 'not provided';
      var td3=el('td'); var cs=document.createElement('select'); cs.dataset.ty=ty;
      var ids=S.cases.map(function(c){ return c.id; }); if(ids.indexOf(DEF_CASE[ty])<0) ids.push(DEF_CASE[ty]);
      ids.forEach(function(id){ var op=document.createElement('option'); op.value=id; op.textContent=id+(caseExists(id)?'':' (new case)'); cs.appendChild(op); });
      cs.value=o.types[ty].lc; td3.appendChild(cs); tr.appendChild(td3);
      var td4=el('td'); tr.appendChild(td4);
      var avail=(ty==='W') ? (rowsUI.windSel && rowsUI.windSel.options.length>0) : isNum(chk.psf[ty]);
      if(!avail){ cb.checked=false; cb.disabled=true; cs.disabled=true; }
      rowsUI[ty]={cb:cb,cs:cs,conv:td4};
      t.appendChild(tr);
    });
    box.appendChild(t);
    /* mode */
    var md=el('div'); md.innerHTML='<b>Existing imported loads:</b> ';
    var mr=document.createElement('input'); mr.type='radio'; mr.name='bxBldMode'; mr.checked=true; mr.id='bxBldModeRep';
    var ma=document.createElement('input'); ma.type='radio'; ma.name='bxBldMode'; ma.id='bxBldModeAdd';
    var l1=el('label'); l1.appendChild(mr); l1.appendChild(document.createTextNode(' replace previously imported loads of the selected types '));
    var l2=el('label'); l2.appendChild(ma); l2.appendChild(document.createTextNode(' add (keep them)'));
    md.appendChild(l1); md.appendChild(l2); box.appendChild(md);
    box.appendChild(el('div','hint','Your own loads and the generated (trib / self-weight) loads are never removed. Only loads tagged as imported from this channel can be replaced.'));
    var sum=el('div'); sum.id='bxBldSummary'; box.appendChild(sum);
    var row=el('div','btnRow'); row.style.marginTop='10px';
    var go=el('button','btn primary','Import'); go.id='bxBldGo';
    var ca=el('button','btn','Cancel');
    row.appendChild(go); row.appendChild(ca); box.appendChild(row);

    function read(){
      o.tw=parseFloat(twi.value);
      o.spans=ra.checked ? 'all' : spChk.filter(function(c){ return c.checked; }).map(function(c){ return +c.dataset.si; });
      o.mode=mr.checked ? 'replace' : 'add';
      if(rowsUI.windSel && rowsUI.windSel.options.length) o.wind=rowsUI.windSel.value;
      TYPES.forEach(function(ty){ o.types[ty]={on:rowsUI[ty].cb.checked, lc:rowsUI[ty].cs.value}; });
      return o;
    }
    function refresh(){
      read();
      var r=plan(p,chk,o);
      TYPES.forEach(function(ty){
        var x=r.rows.filter(function(q){ return q.type===ty; })[0];
        var psf=(ty==='W') ? (o.wind?chk.wind[o.wind]:null) : chk.psf[ty];
        var pu=(ty==='W' && o.wind && WIND[o.wind].abs && isNum(psf)) ? Math.abs(psf) : psf;
        rowsUI[ty].conv.innerHTML=(isNum(pu) && isNum(o.tw)) ? (f2(pu)+' \u00D7 '+f2(o.tw)+' / 1000 = <b>'+f2(pu*o.tw/1000,4)+' kip/ft</b>'+(x?'':' <span class="hint">(not imported)</span>')) : '\u2014';
      });
      var h='';
      if(r.err.length) h+='<div class="errBox">'+r.err.map(esc).join('<br>')+'</div>';
      h+='<div class="note"><b>Will remove</b> ('+r.remove.length+'): '+(r.remove.length ? r.remove.map(function(ld){
          return esc(ld.nm)+' ['+esc(ld.lc)+', '+f2(ld.mag,4)+' kip/ft, '+(ld.allSpans?'all spans':'Sp'+((ld.si||0)+1))+']'; }).join('; ') : 'nothing')+
        '<br><b>Will add</b> ('+r.add.length+'): '+(r.add.length ? r.add.map(function(ld){
          return esc(ld.nm)+' ['+esc(ld.lc)+', '+f2(ld.mag,4)+' kip/ft, '+(ld.allSpans?'all spans':'Sp'+(ld.si+1))+']'; }).join('; ') : 'nothing')+
        (r.newCases.length ? '<br><b>New load cases:</b> '+r.newCases.map(esc).join(', ') : '')+
        '<br><b>Also recorded:</b> the source (producer and time) in this project, shown in the header, the Load Derivation tab and the printed report.</div>';
      if(r.warn.length) h+='<div class="warnBox">'+r.warn.map(esc).join('<br>')+'</div>';
      sum.innerHTML=h;
      go.disabled=!!r.err.length;
      return r;
    }
    box.addEventListener('input',refresh); box.addEventListener('change',refresh);
    ca.addEventListener('click',function(){ ov.remove(); });
    go.addEventListener('click',function(){
      var r=apply(p,chk,read(),via);
      if(r.err.length){ refresh(); return; }
      ov.remove();
      schedule(true);
      refreshBar();
      toast('Imported '+r.add.length+' load(s) from '+(p.producer||'hand-off'));
    });
    document.body.appendChild(ov);
    refresh();
    return {overlay:ov, opts:o, chk:chk, refresh:refresh};
  }

  /* ---- source line (header, Load Derivation tab, printed report) ---- */
  function sourceLine(){
    var s=S.bxSrc && S.bxSrc.buildingLoads; if(!s) return '';
    var n=S.loads.filter(function(ld){ return ld.bx && ld.bx.ch===CH; }).length;
    return 'Building loads from '+(s.producer||'?')+', '+when(s.producedAt)+((s.project&&s.project.name)?' ('+s.project.name+')':'')+
      (s.via==='file'?', via JSON file':'')+'; TW = '+f2(s.tw)+' ft'+(n?'':' \u2014 no imported loads remain in the load table');
  }
  function refreshBar(){
    var nd=document.getElementById('bxBldNew'); if(nd) nd.style.display=BridgeXfer.isNew(CH,RID)?'inline':'none';
    var sl=document.getElementById('bxBldSrc'); if(sl) sl.textContent=sourceLine();
  }
  window.bxPullBuildingLoads=function(){
    var r=BridgeXfer.read(CH,SCHEMA,MAXV);
    if(!r.ok){ alert('Pull from ASCE 7-16: '+r.error+(r.empty?'\n\nIn the ASCE 7-16 Load Generator, click "Send to other tools" first.':'')); return null; }
    return openDialog(r.payload,'pull');
  };
  window.bxImportBuildingLoads=function(ev){
    var f=ev && ev.target && ev.target.files && ev.target.files[0]; if(!f) return;
    BridgeXfer.importFile(f,SCHEMA,MAXV,function(r){
      if(!r.ok){ alert('Import hand-off: '+r.error); return; }
      openDialog(r.payload,'file');
    });
    ev.target.value='';
  };
  window.bxDeriveBuilding=function(pg){
    var s=S.bxSrc && S.bxSrc.buildingLoads;
    var lds=S.loads.filter(function(ld){ return ld.bx && ld.bx.ch===CH; });
    if(!s && !lds.length) return;
    mkSection('dvBxBld','Imported Building Loads (hand-off)',function(body){
      body.appendChild(el('div','note',esc(sourceLine())+'. Nominal (unfactored) ASCE 7-16 area loads converted to line loads with the tributary width entered at import: w = p\u00B7TW/1000. Load factors are applied by this tool\u2019s combinations.'));
      lds.forEach(function(ld){
        var b=ld.bx;
        body.appendChild(eqBlock({
          title:ld.nm+' \u2192 case '+ld.lc+(ld.allSpans?' (all spans)':' (span '+((ld.si||0)+1)+')')+(ld.off?' \u2014 switched off':''),
          lines:['w_{'+ld.lc+'} = \\frac{p\\,TW}{1000} = \\frac{'+f2(b.psf)+'\\times'+f2(b.tw)+'}{1000} = \\mathbf{'+f2(ld.mag,4)+'}\\ \\text{kip/ft}'],
          vars:[['p',f2(b.psf)+' psf',b.type+(b.wind?' ('+(WIND[b.wind]?WIND[b.wind].short:b.wind)+')':'')+', from '+(b.producer||'?')+', '+when(b.producedAt)],
                ['TW',f2(b.tw)+' ft','tributary width entered at import']]
        }));
      });
      if(s && s.notes && s.notes.length) body.appendChild(el('div','hint','Sender notes: '+s.notes.map(esc).join(' | ')));
    },pg);
  };
  window.bxSourceLine=sourceLine;
  window.bxBld={check:check,plan:plan,apply:apply,defaults:defaults,openDialog:openDialog,sourceLine:sourceLine,refreshBar:refreshBar};
  refreshBar();
  window.addEventListener('focus',refreshBar);
  window.addEventListener('storage',refreshBar);
  setInterval(refreshBar,2000);
})();
</script>
  ```
- **Saved data:** no existing key or format changed (`sbd_autosave_v1`, `sbd_projects_v1` keep their format). New optional fields: `S.bxSrc.buildingLoads` and `ld.bx` on imported loads; old projects without them load unchanged, and `mergeState` carries them through save/load/undo. New keys: only `bridgeSuite.v1.buildingLoads.adopted.steelbeam`.
- **Check case:** default ASCE7-16 project sent; Steel Beam default beam (one 20 ft simple span, W18X50), TW = 8 ft, S + W (roof uplift) + Lr → LR imported. S: 30 × 8 / 1000 = **0.240 kip/ft** → SL-only reaction = 0.240 × 20 / 2 = 2.40 kip (solver gives 2.400). W: −34.43 × 8 / 1000 = **−0.2754 kip/ft** (upward) → WL. Lr: 20 × 8 / 1000 = 0.160 kip/ft → new case LR (not in any combination until the user adds it).
- **How verified:** every plain inline script passes `node --check`. jsdom, shared localStorage stub: (1) no hand-off present → `AN` (V, M, reactions for every combination, service deflections, all DCRs) byte-identical to origin/main; (2) hand-off present but not pulled → identical again (no auto-apply), "new data available" shown; (3) Send (real ASCE7 code) → Pull → dialog defaults → Import: imported loads equal p × TW / 1000, user load and trib/self-weight loads kept, case LR created, `S.bxSrc` saved to `sbd_autosave_v1`, adoption marker written, indicator cleared, source shown in header, Load Derivation tab and printed report; (4) replace on span 2 only removes just the earlier imported S load, add keeps it, Cancel changes nothing, TW ≤ 0 or blank disables Import; (5) Export hand-off (JSON) → Import hand-off (JSON) in a fresh page applies the same values (`via:'file'`); (6) refused: wrong `_schema`, `schemaVersion:2`, corrupt stored JSON, non-numeric S, negative S, negative wall magnitude, unknown unit, `factored:true`, corrupt file, wrong-schema file; kPa converted (1 kPa → 20.885434 psf).
- **Other copies of this code:** none. BridgeXfer v1 (unchanged) is also in ASCE7-16 Load Generator.html and the other Step 1 tools.
- **Open items:** C&C (Ch. 30) pressures are not available from the sender and usually govern purlins/girts; snow drift and unbalanced snow are not imported (warning only); LR is not in the default combinations.

## 2026-10-05 — PR: claude/conn-steelbeam-reactions (PR #38: https://github.com/mlococo88/All-Structural/pull/38)
### C2. Member-reaction hand-off sender: "Send to other tools" and "Export hand-off (JSON)"   [feature: hand-off (no result change)]
- **Date / type:** 2026-10-05, feature: hand-off (no result change).
- **Where:** header `#projShare` row (anchor `onchange="bxImportBuildingLoads(event)">`, followed by `<span id="bxBldSrc"`); one new `<script>` block at the end of the file, just before `</body>` (anchor `Member-reaction hand-off sender`).
- **Purpose:** publishes channel `bridgeSuite.v1.memberReactions` (`_schema:"bridge-member-reactions"`, v1; HANDOFF.md §4.8) for BasePlateAnchorDesigner and Spread Footing. The dialog lets the user assign each load case to a load type and previews the reactions and notes before sending or exporting.
- **Mapping (what is sent):**

| HANDOFF field | Steel Beam source |
|---|---|
| `supports[].id`, `node`, `x`, `support` | node letter `NN[j]`, node index, `nodeXs()[j]` (ft), `S.geom.nodes[j].t`; free nodes are skipped |
| `supports[].byCase[c].V` | `solveFor({c:1}, Ix).R[j].v` (reaction on the beam, + up) = force of the beam on the support, + down |
| `supports[].byCase[c].M` | `−solveFor({c:1}, Ix).R[j].m` at fixed nodes (moment of the beam on the support, + CCW); 0 at pin/roller |
| `supports[].byLoadType[t]` | sum of `byCase` over the cases assigned to type t |
| `cases`, `caseMap` | `S.cases` with the type chosen in the dialog (default from id/name: DL→D, LL→L, LR→Lr, SL→S, WL→W, EL/EQ→E, else "other") |
| `member` | `S.section.label`, `S.section.grade`, span lengths |
| `project.name` | `S.proj.name` |

- **User choices:** the load type of each case (remembered in the new optional field `S.bxSend.memberReactions.caseType`). Cases with the same type are added (stated in `notes`); "other" cases go only to `byCase`.
- **Validation:** sends only in Beam mode with a solvable model (no blockers); every V and M must be finite.
- **Governing provision:** none changed. No formula, factor, unit or default changed; the sender only reads the existing solver (`computeAll()`, `solveFor()`).
- **Before / After** (exact; each anchor occurs once):
  1. Header buttons.
     - Before:
  ```html
      <button type="button" onclick="document.getElementById('bxBldFile').click()">Import hand-off (JSON)</button><input type="file" id="bxBldFile" accept=".json,application/json" style="display:none" onchange="bxImportBuildingLoads(event)">
      <span id="bxBldSrc" style="font-family:var(--font-ui);font-size:8pt;color:#C7D4E4;align-self:center"></span>
  ```
     - After:
  ```html
      <button type="button" onclick="document.getElementById('bxBldFile').click()">Import hand-off (JSON)</button><input type="file" id="bxBldFile" accept=".json,application/json" style="display:none" onchange="bxImportBuildingLoads(event)">
      <button type="button" onclick="bxSendMemberReactions('send')" title="Publish the unfactored support reactions by load type for the base plate and spread footing tools (HANDOFF.md, channel memberReactions)">Send to other tools</button>
      <button type="button" onclick="bxSendMemberReactions('export')" title="Save the same support-reaction hand-off as a JSON file">Export hand-off (JSON)</button>
      <span id="bxBldSrc" style="font-family:var(--font-ui);font-size:8pt;color:#C7D4E4;align-self:center"></span>
  ```
  2. New script, inserted just before `</body>` (Before: nothing). After:
  ```html
<script>
/* Member-reaction hand-off sender (HANDOFF.md §4.8, channel memberReactions; receivers: BasePlateAnchorDesigner.html,
   Spread Footing.html). "Send to other tools" / "Export hand-off (JSON)" open a small dialog where the user assigns each
   load case to a load type (D, L, Lr, S, W, E or "other"); the payload is then built from this tool's own stiffness
   solution of each load case ALONE (factor 1.0 on that case, 0 on every other case), i.e. unfactored reactions.
   Read-only with respect to the design: nothing here changes an input or a result. The case-to-type choice is kept
   in the new optional field S.bxSend.memberReactions. */
(function(){
  var CH='memberReactions', SCHEMA='bridge-member-reactions';
  var PRODUCER='Steel Beam Designer', FILE='Steel Beam Design - AISC 15th.html';
  var TYPES=['D','L','Lr','S','W','E'];
  var TYPE_LBL={D:'Dead',L:'Live',Lr:'Roof live',S:'Snow',W:'Wind',E:'Seismic'};
  function isNum(v){ return typeof v==='number' && isFinite(v); }
  function r6(v){ var r=Math.round(v*1e6)/1e6; return (r===0)?0:r; }   /* also turns -0 into 0 */
  function f2(v,d){ return isNum(v) ? v.toFixed(d==null?2:d) : '—'; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  /* default load type of a case, from its id or name; null = "other" (sent only per case) */
  function guessType(cs){
    var id=String(cs.id||'').toUpperCase(), nm=String(cs.name||'').toLowerCase();
    var BY_ID={D:'D',DL:'D',DEAD:'D',L:'L',LL:'L',LIVE:'L',LR:'Lr',RL:'Lr',ROOF:'Lr',S:'S',SL:'S',SNOW:'S',W:'W',WL:'W',WIND:'W',E:'E',EL:'E',EQ:'E'};
    if(BY_ID[id]) return BY_ID[id];
    if(/^dead/.test(nm)) return 'D';
    if(/^roof\s*live/.test(nm)) return 'Lr';
    if(/^live/.test(nm)) return 'L';
    if(/^snow/.test(nm)) return 'S';
    if(/^wind/.test(nm)) return 'W';
    if(/^(seismic|earthquake)/.test(nm)) return 'E';
    return null;
  }
  function savedMap(){ return (S.bxSend && S.bxSend.memberReactions && S.bxSend.memberReactions.caseType) || {}; }
  function defaultMap(){
    var sv=savedMap(), m={};
    S.cases.forEach(function(cs){ m[cs.id]=Object.prototype.hasOwnProperty.call(sv,cs.id) ? sv[cs.id] : guessType(cs); });
    return m;
  }
  /* ---- build the payload from the current model. caseType: {caseId: 'D'|...|null}. Returns {err:[], payload} ---- */
  function build(caseType){
    var out={err:[],warn:[],payload:null};
    if(S.mode && S.mode!=='beam'){ out.err.push('The tool is in '+S.mode+' mode. Support reactions exist only in Beam mode (a solved beam model).'); return out; }
    var an=computeAll();
    if(!an || (an.blockers && an.blockers.length)){ out.err.push('The beam model cannot be solved: '+((an&&an.blockers)||['no analysis']).join(' ')); return out; }
    var Iin4=an.sect ? an.sect.Ix : 1, nX=nodeXs();
    var sup=[];
    S.geom.nodes.forEach(function(nd,j){ if(nd.t!=='free') sup.push(j); });
    var perCase={};
    S.cases.forEach(function(cs){
      var fac={}; fac[cs.id]=1;
      perCase[cs.id]=solveFor(fac,Iin4).R;
    });
    var used={};
    TYPES.forEach(function(t){ used[t]=S.cases.filter(function(cs){ return caseType[cs.id]===t; }).map(function(cs){ return cs.id; }); });
    var supports=sup.map(function(j){
      var fixed=S.geom.nodes[j].t==='fixed';
      var s={ id:NN[j], node:j, x:r6(nX[j]), support:S.geom.nodes[j].t, byLoadType:{}, byCase:{}, factored:false };
      S.cases.forEach(function(cs){
        var R=perCase[cs.id][j];
        /* R.v = support reaction on the beam, + up; the beam pushes on the support with the same magnitude, so V (+ down on the support) = R.v.
           R.m = reaction couple on the beam, + CCW; the beam exerts -R.m on the support (+ CCW). */
        var V=r6(R.v), M=fixed ? r6(-R.m) : 0;
        if(!isNum(V) || !isNum(M)) out.err.push('Case '+cs.id+' gives a non-finite reaction at support '+NN[j]+'.');
        s.byCase[cs.id]={ V:V, M:M, type:caseType[cs.id]||null, name:cs.name||cs.id };
      });
      TYPES.forEach(function(t){
        if(!used[t].length) return;
        var V=0, M=0; used[t].forEach(function(id){ V+=s.byCase[id].V; M+=s.byCase[id].M; });
        s.byLoadType[t]={ V:r6(V), M:r6(M) };
      });
      return s;
    });
    if(!supports.length) out.err.push('The beam has no supports.');
    var notes=[
      'Unfactored support reactions from Steel Beam Designer’s stiffness analysis of each load case alone (factor 1.0 on that case, 0 on all others). Load factors are applied by the receiving tool.',
      'Sign convention: V + = downward force exerted by the beam on the support (compression into a column or pedestal below); uplift is negative. M (fixed supports only) = moment exerted by the beam on the support, + = counter-clockwise in the beam elevation (x from support '+NN[sup[0]||0]+' toward the last support, y up). Pin and roller supports carry no moment (M = 0).',
      'Beam: '+S.geom.spans.length+' span(s) '+S.geom.spans.map(function(sp){ return f2(sp.L)+' ft'; }).join(' + ')+'; supports '+S.geom.nodes.map(function(n,j){ return NN[j]+' '+n.t; }).join(', ')+'; section '+(S.section.label||'?')+' '+(S.section.grade||'')+'.',
      (S.trib && S.trib.sw) ? 'Self-weight of the beam is included in case DL.' : 'Self-weight of the beam is NOT included (switched off in this tool).',
      'Loads switched off in the load table are excluded. Live load acts on all spans at once (no pattern loading).'
    ];
    TYPES.forEach(function(t){ if(used[t].length>1) notes.push(t+' = sum of cases '+used[t].join(' + ')+'.'); });
    var other=S.cases.filter(function(cs){ return !caseType[cs.id]; }).map(function(cs){ return cs.id; });
    if(other.length) notes.push('Case(s) '+other.join(', ')+' are not assigned to a load type; they are sent only under byCase.');
    var caseMap={}; S.cases.forEach(function(cs){ caseMap[cs.id]=caseType[cs.id]||null; });
    out.payload={
      _schema:SCHEMA, schemaVersion:1, producer:PRODUCER, producerFile:FILE,
      project:{ name:(S.proj&&S.proj.name)||'', bridgeId:'' },
      units:{ force:'kip', moment:'kip-ft', length:'ft' },
      factored:false,
      signConvention:'V: + = downward force of the beam on the support (beam pushing down); uplift negative. M: moment exerted by the beam on a fixed support, + = counter-clockwise in the beam elevation (x along the beam from the first support, y up); 0 at pin/roller supports.',
      member:{ section:S.section.label||'', grade:S.section.grade||'', spans:S.geom.spans.map(function(sp){ return sp.L; }), totalLength:r6(totalL()) },
      cases:S.cases.map(function(cs){ return { id:cs.id, name:cs.name||cs.id, type:caseType[cs.id]||null }; }),
      caseMap:caseMap,
      supports:supports,
      notes:notes
    };
    return out;
  }

  function openDialog(action){
    var old=document.getElementById('bxMrOverlay'); if(old) old.remove();
    if(S.mode && S.mode!=='beam'){ alert('Send support reactions: the tool is in '+S.mode+' mode. Support reactions exist only in Beam mode.'); return null; }
    var map=defaultMap();
    var ov=el('div'); ov.id='bxMrOverlay';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,25,40,.45);z-index:60;display:flex;align-items:center;justify-content:center';
    var box=el('div');
    box.style.cssText='background:#fff;border-radius:8px;padding:14px 18px;width:760px;max-width:96vw;max-height:88vh;overflow:auto;font-family:var(--font-ui);font-size:9pt;box-shadow:0 12px 40px rgba(0,0,0,.3)';
    ov.appendChild(box);
    box.appendChild(el('div',null,'<b style="font-size:11pt">'+(action==='export'?'Export':'Send')+' support reactions (unfactored, by load type)</b>'));
    box.appendChild(el('div','note','For the Base Plate &amp; Anchor Designer and the Spread Footing tool. Each case is analysed alone with factor 1.0. '+
      '<b>V + = downward on the support</b> (beam pushing down); uplift is negative. <b>M</b> (fixed supports only) = moment of the beam on the support, + counter-clockwise in the beam elevation.'));
    var t=el('table','cfg'); t.style.margin='6px 0';
    var ct=el('div');
    var res=el('div');
    var sels={};
    function drawCases(){
      ct.innerHTML='';
      var tb=el('table','cfg'); tb.innerHTML='<tr><th>Load case</th><th>Send as load type</th></tr>';
      S.cases.forEach(function(cs){
        var tr=el('tr'); tr.appendChild(el('td',null,'<b>'+esc(cs.id)+'</b> '+esc(cs.name||'')));
        var td=el('td'), s=document.createElement('select'); s.dataset.cs=cs.id;
        TYPES.concat(['']).forEach(function(ty){ var o=document.createElement('option'); o.value=ty; o.textContent=ty?ty+' — '+TYPE_LBL[ty]:'other (per case only)'; s.appendChild(o); });
        s.value=map[cs.id]||''; td.appendChild(s); tr.appendChild(td); tb.appendChild(tr); sels[cs.id]=s;
      });
      ct.appendChild(tb);
    }
    drawCases(); box.appendChild(ct);
    box.appendChild(el('div','hint','Cases given the same type are added together (e.g. a superimposed dead case with DL). Give pattern live-load cases the type "other" so they are not added.'));
    box.appendChild(res);
    var row=el('div','btnRow'); row.style.marginTop='10px';
    var go=el('button','btn primary',action==='export'?'Export hand-off (JSON)':'Send to other tools'); go.id='bxMrGo';
    var alt=el('button','btn',action==='export'?'Also send to other tools':'Also export JSON');
    var ca=el('button','btn','Cancel');
    row.appendChild(go); row.appendChild(alt); row.appendChild(ca); box.appendChild(row);
    var cur=null;
    function read(){ Object.keys(sels).forEach(function(id){ map[id]=sels[id].value||null; }); return map; }
    function refresh(){
      cur=build(read());
      var h='';
      if(cur.err.length) h+='<div class="errBox">'+cur.err.map(esc).join('<br>')+'</div>';
      if(cur.payload){
        var p=cur.payload, tys=TYPES.filter(function(ty){ return p.supports.length && p.supports[0].byLoadType[ty]; });
        var hasM=p.supports.some(function(s){ return s.support==='fixed'; });
        h+='<table class="cfg" style="margin:6px 0"><tr><th>Support</th><th>x (ft)</th><th>Type</th>'+tys.map(function(ty){ return '<th>'+ty+' V (kip)'+(hasM?'<br>M (kip·ft)':'')+'</th>'; }).join('')+'</tr>'+
          p.supports.map(function(s){ return '<tr><td>'+esc(s.id)+'</td><td>'+f2(s.x)+'</td><td>'+esc(s.support)+'</td>'+tys.map(function(ty){
            var r=s.byLoadType[ty]; return '<td>'+f2(r.V,3)+(hasM?'<br>'+(s.support==='fixed'?f2(r.M,3):'—'):'')+'</td>'; }).join('')+'</tr>'; }).join('')+'</table>';
        h+='<div class="hint">'+p.notes.map(esc).join('<br>')+'</div>';
      }
      res.innerHTML=h;
      go.disabled=alt.disabled=!!cur.err.length;
    }
    function remember(){
      if(!S.bxSend || typeof S.bxSend!=='object') S.bxSend={};
      var m={}; S.cases.forEach(function(cs){ m[cs.id]=map[cs.id]||null; });
      S.bxSend.memberReactions={ caseType:m };
      if(typeof autosave==='function') autosave();
    }
    function doSend(){
      var r=BridgeXfer.publish(CH,cur.payload,PRODUCER,FILE);
      if(!r.ok){ alert('Send to other tools: '+r.error); return null; }
      cur.payload=r.payload; return r;
    }
    function doExport(){
      var p=cur.payload; if(!p.producedAt){ var st=JSON.parse(JSON.stringify(p)); st.producedAt=new Date().toISOString(); if(!st.notes) st.notes=[]; p=st; }
      return BridgeXfer.exportFile(CH,p);
    }
    box.addEventListener('change',refresh);
    ca.addEventListener('click',function(){ ov.remove(); });
    go.addEventListener('click',function(){
      refresh(); if(cur.err.length) return; remember();
      if(action==='export'){ doExport(); ov.remove(); toast('Reaction hand-off exported'); }
      else if(doSend()){ ov.remove(); toast('Support reactions sent ('+cur.payload.supports.length+' supports)'); }
    });
    alt.addEventListener('click',function(){
      refresh(); if(cur.err.length) return; remember();
      if(action==='export'){ if(doSend()) toast('Support reactions sent'); }
      else { doExport(); toast('Reaction hand-off exported'); }
    });
    document.body.appendChild(ov);
    refresh();
    return { overlay:ov, map:map, refresh:refresh, current:function(){ return cur; } };
  }
  window.bxSendMemberReactions=openDialog;
  window.bxMr={ build:build, defaultMap:defaultMap, guessType:guessType, openDialog:openDialog };
})();
</script>
  ```
- **Saved data:** no existing key or format changed. New optional field `S.bxSend.memberReactions` (carried by `mergeState`). New keys: only `bridgeSuite.v1.memberReactions` and `.updatedAt` (HANDOFF.md §2).
- **Check case (hand check):** default Steel Beam project: one 20 ft simple span (pin–pin), W18X50 (50 plf), tributary DL 15 psf and LL 40 psf on TW = 5 + 5 = 10 ft, self-weight on. w_D = 15 × 10 / 1000 + 50 / 1000 = 0.200 kip/ft → R_D = wL/2 = 0.200 × 20 / 2 = **2.000 kip** at A and B (sent V = 2.000, + down). w_L = 40 × 10 / 1000 = 0.400 kip/ft → R_L = **4.000 kip**. S and W = 0 (0 psf). Fixed–fixed variant: M_end = wL²/12 = 0.200 × 400 / 12 = 6.667 kip·ft; sent M_A = −6.667 (beam on support, CW), M_B = +6.667 (solver: 6.6667, the tool's 240-strip distributed-load integration). Wind −20 psf: V = −0.2 × 20 / 2 = **−2.000 kip** (uplift).
- **How verified:** every plain inline script of the three files passes `node --check` (no JSX in these files). jsdom end-to-end test with one shared localStorage stub (56 assertions, all pass): the default Steel Beam project is sent through the real dialog (`bxSendMemberReactions('send')` → Send), then pulled in BasePlateAnchorDesigner and Spread Footing through their real dialogs and Import buttons; inputs asserted equal to the mapped values; export (`Export hand-off (JSON)` blob) re-imported through `Import hand-off (JSON)` in both receivers; wrong `_schema`, `schemaVersion: 2` (pull and file), `factored: true`, unit `kN`, non-finite V, no supports, and corrupt JSON are all refused with no change. No-result-change check: with no hand-off present, original (origin/main) and modified files give byte-identical results on the default state (Steel Beam `computeAll()` for the default beam and a 2-span pin/pin/fixed beam with wind and snow, plus the rendered tab text; BasePlate `allChecks()`, `generateCombos()` and the print report; Spread Footing `computeAll()`, `computePhase2()` and the print header).
- **Other copies of this code:** none. BridgeXfer v1 (unchanged, from Step 1) is reused.
- **Open items:** reactions are for each case as loaded (live load on all spans, no pattern loading); the sender adds cases of the same type, so pattern cases must be marked "other".

## 2026-10-09 — PR: claude/steel-beam-input-tabs (PR #55: https://github.com/mlococo88/All-Structural/pull/55)
### T1. Input panel split into tabs   [UI only — no calculation change]
- **Date / type:** 2026-10-09, UI only (no result change). Requested by the engineer on 2026-10-08: "I want the input panel to be split up into different tabs. Similar to some of the more recent apps we've built." The pattern follows `Gusset Plate Rating.html` (tab strip at the top of the input sidebar, one pane per tab, collapsible cards inside), drawn in this tool's own style (the same button-tab look as the output `#tabBar`).
- **How it works:** `rebuildInputs()` still builds every input section into `#inputPanel` exactly as before. At its end, the new `sbdInputTabs(P)` **moves** the finished nodes into one pane per tab. Nothing is rebuilt, so every `data-fkey`, `data-secid`, event handler and bound value is unchanged, and the mode logic (`MSKIP`, `BEAM_HIDDEN`, `MEMBER_HIDDEN`, `BATCH_HIDDEN`, `extraInputSections`) still decides which sections exist. A tab whose pane is empty in the current mode is hidden. A section that is not in the map stays in the tab of the section before it.
- **Tabs (in order) and the sections in each** (`data-secid` in brackets):

| Tab | Beam mode | Member mode | Batch mode |
|---|---|---|---|
| Project | Mode selector, Engineering Assumptions (`inAssume`), Project Save / Load (`inProj`) | same | same |
| Batch | — (hidden) | — (hidden) | Batch Member Check (`inBatch`) |
| Geometry | Geometry & Supports (`inGeom`), Lateral Bracing & C_b (`inBrace2`), Compression Effective Lengths (`inComp`) | Lateral Bracing & C_b (`inBrace2`: member span, L_b, C_b), Compression Effective Lengths (`inComp`) | hidden |
| Section | Section & Material (`inSect`), Composite Action (`inComp2`), Web Stiffeners (`inStiff`) | same | hidden |
| Loads | Load Cases & Combinations (`inCombo`), Tributary Load Generator (`inTrib`), Applied Loads (`inLoads`), Manual Member Demands per Combination (`inMan`), Torsion (`inTor`) | Load Cases — Factored Demands (`inMember`), Beam Self-Weight (`inMemSW`), Torsion (`inTor`) | hidden |
| Checks | Concentrated Forces J10 (`inJ10`), Output Stations (`inOpts`) | Concentrated Forces J10 (`inJ10`), Deflection Check (`inMemDefl`) | hidden |

  (`inBrace` is always skipped by `MSKIP` in this file; it is mapped to Geometry in case it ever shows. `inDesign` exists only in a dead duplicate of `extraInputSections`, see O4; it is mapped to Checks.)
- **Error marker:** a red dot on a tab when one of its inputs needs attention: an `.errBox` inside one of its sections, a number field the browser cannot parse (`validity.badInput`), an analysis blocker that names one of its inputs (span length or mechanism → `inGeom`; member L_b → `inBrace2`; no load case → `inMember`; self-weight span → `inMemSW`; no batch members → `inBatch`), or a blocked composite check (`AN.comp.blocked` → `inComp2`). Refreshed after every rebuild and every recalculation.
- **Keyboard / accessibility:** `role="tablist"`, `role="tab"` with `aria-selected` and `aria-controls`, `role="tabpanel"` with `aria-labelledby`; roving `tabindex`; ←/→ (and ↑/↓), Home and End move between the visible tabs.
- **New storage key:** `sbd_inputTab_v1` (localStorage, plain string: `project`, `batch`, `geom`, `section`, `loads` or `checks`). It remembers the active input tab per browser. Every read and write is in try/catch, and an in-memory copy keeps the tab across rebuilds when storage is blocked. It is **not** stored in `S`, so the autosave (`sbd_autosave_v1`), saved projects (`sbd_projects_v1`), the project JSON export/import and the hand-offs are unchanged. No existing key or format changed.
- **Print:** unchanged. Print hides the whole `#app` (the print report is built separately in `#printReport`), so the input panel and its tab strip do not print, as before.
- **Narrow screens:** the tab strip wraps (`flex-wrap`); it is sticky at the top of the scrolling input panel. No horizontal page scroll at 400 px (document scroll width = 400).
- **Governing provision:** none (no engineering change).
- **Before / After** (exact; file uses CRLF, inserted lines use CRLF; every function edited is defined once in the file — `rebuildInputs`, `schedule`):
  1. CSS. Before (anchor, unchanged):
     ```css
     #inputPanel{flex:0 0 33%;max-width:460px;min-width:340px;overflow-y:auto;border-right:2px solid var(--line);background:var(--panel);padding:9px 10px 40px}
     ```
     After: the following lines inserted right after it (before `#outputPanel{`):
     ```css
     /* input panel tabs (sbdInputTabs) */
     #sbdInTabs{position:sticky;top:-9px;z-index:12;display:flex;flex-wrap:wrap;gap:2px;margin:-9px -10px 8px;padding:7px 10px 0;background:var(--panel);border-bottom:2px solid var(--accent)}
     #sbdInTabs .sbdInTab{display:inline-flex;align-items:center;font-family:var(--font-ui);font-size:9pt;padding:5px 10px;border:1px solid var(--line);border-bottom:none;background:var(--slate-100);color:#41546E;cursor:pointer;border-radius:5px 5px 0 0}
     #sbdInTabs .sbdInTab:hover{background:#EFF4FA}
     #sbdInTabs .sbdInTab[aria-selected="true"]{background:var(--accent);color:#fff;border-color:var(--accent);font-weight:600}
     #sbdInTabs .sbdInTab:focus-visible{outline:2px solid #BFD3F2;outline-offset:1px}
     .sbdInDot{display:none;width:7px;height:7px;border-radius:50%;background:var(--fail);margin-left:6px;box-shadow:0 0 0 1.5px #fff}
     .sbdInTab.has-err .sbdInDot{display:inline-block}
     .sbdInTab[hidden],.sbdInPane[hidden]{display:none!important}
     ```
  2. New functions inserted immediately before `function rebuildInputs(){` (anchor: the comment `/* ---------- input panel tabs (UI only) ----------`): constants `SBD_IN_TABS`, `SBD_IN_SEC`, `SBD_IN_BLOCK`, `SBD_IN_KEY`, and functions `sbdInTabGet`, `sbdInTabSet`, `sbdInputTabs`, `sbdSetInTab`, `sbdInTabKey`, `sbdInputTabMarks` (about 100 lines; copy the block from the file, from that comment down to the line before `function rebuildInputs(){`).
  3. End of `rebuildInputs()`. Before:
     ```js
       __secNum=numHold;
       restoreUI(st);
     }
     ```
     After:
     ```js
       __secNum=numHold;
       sbdInputTabs(P);   /* move the sections just built into the input tabs */
       restoreUI(st);
     }
     ```
  4. `schedule()`. Before:
     ```js
         renderTab();
         autosave();pushHist();
     ```
     After:
     ```js
         renderTab();
         sbdInputTabMarks();   /* refresh the input-tab error dots */
         autosave();pushHist();
     ```
- **Check case:** default project (W18X50, 20 ft simple span, trib 5 + 5 ft, DL 15 / LL 40 psf). Before and after: governing Flexure M_x DCR 0.116 (1.2DL + 1.6LL + 0.5SL, M_u = 44.00 kip-ft, φM_n = 378.75 kip-ft); Shear V_x DCR 0.046 (V_u = 8.80 kip, φV_n = 191.70 kip); Deflection L/240 DCR 0.093. Identical.
- **How verified** (Chromium 1194 headless via Playwright, the CDN libraries served from local copies of the same pinned versions):
  - `node --check` on all 5 inline scripts: pass.
  - 13 scenarios run in the original and the edited file: default; 2-span beam with point, uniform and trapezoidal loads, calculated C_b, stiffeners, J10 bearing lengths, open-section torsion and manual demands; composite with deck perpendicular, deck parallel (stud mode, haunch) and solid slab; member mode (self-weight, deflection, J10, tension case); member mode composite; member mode with a missing L_b (blocked); composite on an HSS (blocked); batch with 4 rows (one unknown shape, one composite); empty batch; HSS. For each: the full analysis object `AN` (JSON), the text of every output tab (16 in beam mode, 13 in member, 3 in batch; includes the Validation tab, i.e. every built-in example check), and the autosave JSON are **identical** before and after.
  - Input inventory (every `data-secid`, `data-fkey`, input/select/textarea/button in the panel): identical lists before and after in every scenario, and each element sits in exactly one tab pane (0 unplaced).
  - Save → Load round trip through the panel's own buttons: state identical; saved copy identical.
  - Hand-off: "Send to other tools" publishes the same `bridgeSuite.v1.memberReactions` payload (minus the timestamp) as before; all five hand-off functions present.
  - Interaction: active tab remembered across rebuilds (e.g. "+ Point"), page reload, and mode switches; keyboard navigation; a non-numeric span length puts a dot on Geometry and clears when fixed; with localStorage throwing, the tab still survives rebuilds; no console errors.
  - Screenshots of every tab in beam, member and batch modes at 1400 px and 400 px widths were checked.
- **Other copies of this code:** none.

### D1. Composite graphics show the slab, the metal deck in its real orientation, and the studs   [drawing only — no calculation change]
- **Date / type:** 2026-10-09, drawing only (no result change). Requested by the engineer on 2026-10-08: "When a composite beam is used, I want the graphics to show the slab as well, and the stay-in-place forms, if selected, should be shown in the correct orientation in the graphic."
- **What the tool already has (inputs used, none added):** composite on/off; deck orientation `S.composite.orient` (`perp` ribs perpendicular to the beam, `para` ribs parallel, `none` solid slab; input "Deck orientation"); rib height h_r (`hr`); average rib width w_r (`wr`); solid concrete above the deck (`tSolid`); haunch (`haunch`); rib fill counted in A_c (`ribFill`); studs: diameter (`dia`), studs per rib (`nRib`, perpendicular deck), length after welding (`studLen`), pitch (`pitch`). Rib spacing is **not** an input, and there is no actual slab-width input (only beam spacings and edge distances), so the drawings use the effective width b_eff and say so.
- **Graphics before:** (1) Beam Schematic (SVG elevation, Schematic tab): the bare beam only. (2) Composite Cross Section (Plotly, M_x tab, `compXsecFig`): slab, haunch and stress blocks, but the deck was a row of rectangles whose width was the counted fraction of rib concrete, with the same look for both orientations. (3) Bare steel cross sections (Schematic, Section, M_x, Compression tabs): unchanged, they show the steel properties.
- **Graphics after:**
  - **Composite Cross Section** (`compXsecFig`): ribs **parallel** to the beam: trapezoidal flutes cut by the section, one rib centred on the beam, deck sheet drawn as a line following the profile. Ribs **perpendicular**: the section is cut through a rib, so the rib concrete is full width, the deck sheet is the line at the bottom of the rib, and the deck high flute beyond the cut is dashed. Solid slab: plain slab. Headed studs drawn on the flange (studs per rib for perpendicular deck, else one; transverse spacing 4d, kept within the flange). The part of h_r counted in A_c is labelled (dotted line when 0 < fill < 1).
  - **New: Partial elevation along the beam** (`compElevFig`, about 4 ft, longitudinal section on the beam centre line, to scale): ribs **perpendicular**: trapezoidal rib profile along the beam with a stud in each rib; ribs **parallel**: cut along the rib over the beam, so the rib concrete is continuous, deck line at the rib bottom, high flute beyond dashed; solid slab: plain. Studs at the entered pitch (12 in, labelled illustrative, when none is entered). Dimensions: d, h_r, t, Y_con, rib spacing or stud pitch, w_r.
  - **New section on the Schematic tab: "Composite Slab and Deck"** (beam mode, composite on and not blocked): the composite cross section without stress blocks, PNA or a (`opts.geomOnly`) plus the partial elevation, and a one-line note of orientation, depths and b_eff.
  - **M_x tab, Composite Cross Section:** the partial elevation added under the existing section.
  - **Beam Schematic (SVG):** when composite is on, a slab band above the beam with the deck: perpendicular ribs drawn as small trapezoids at the illustrative spacing (a dashed line if the spacing is under 4 px), parallel ribs as a continuous band; label "Composite slab · deck ribs ⊥/∥ beam · slab and deck not to vertical scale". The load graphics are lifted 12 px so they sit on top of the slab band.
  - Each plot has a one-line note above it saying what the view shows for the entered orientation; the hint under the composite cross section now says the drawn width is b_eff and that the rib spacing is illustrative.
- **Drawing assumptions (stated on the drawings):** rib spacing p = max(6 in, 2w_r) rounded to 0.5 in, "illustrative"; each concrete rib is a trapezoid of average width w_r, w_r ± f/2 at top/bottom with f = min(0.8h_r, 0.9w_r, 0.9(p − w_r)); stud length = entered length, or h_r + 1.5 in (at least 4d, below the slab top) labelled "length illustrative"; stud head 1.6d wide, 0.375 in thick; the stud base is drawn at the top of the haunch, which is what the existing §I3.2c cover check assumes (cover = Y_con − haunch − L_s), see O9.
- **Governing provision:** none changed. The orientation shown follows AISC 360-16 §I3.2c (deck ribs perpendicular or parallel to the steel beam) as already implemented in the tool.
- **Before / After** (file uses CRLF, inserted lines use CRLF; every edited function is either defined once or the last (live) copy, see O4):
  1. New helpers inserted immediately before the banner `COMPOSITE CROSS SECTION  (Plotly, to scale)` (anchor `function deckDrawGeom(c){`): `deckDrawGeom`, `deckCentres`, `ribPoly`, `deckSheetPath`, `studShapes`, `studDrawLen`. Copy the block from the file.
  2. `compXsecFig` (defined once). Before:
     ```js
       /* --- deck ribs: draw the counted fraction solid, the rest as voids --- */
       if(hr>0){
         const wrIn=Math.max(1,c.wr||6);
         const pitch=wrIn*2;
         const n=Math.max(1,Math.round(beff/pitch));
         const fill=(c.orient==='perp')?(c.ribFill!=null?c.ribFill:0.5):
                    (c.orient==='para')?(c.ribFill!=null?c.ribFill:1.0):0;
         for(let i=0;i<n;i++){
           const x0=-beff/2+i*(beff/n),x1=x0+(beff/n)*Math.max(0.05,Math.min(1,fill));
           shapes.push({type:'rect',x0,x1,y0:ha,y1:ha+hr,fillcolor:CONC,opacity:.75,
             line:{color:CEDGE,width:0.8},layer:'below'});
         }
         shapes.push({type:'rect',x0:-beff/2,x1:beff/2,y0:ha,y1:ha+hr,fillcolor:'rgba(0,0,0,0)',
           line:{color:CEDGE,width:1.2,dash:'dot'}});
         anns.push({x:-beff/2,y:ha+hr/2,text:' deck ribs — '+fmt(100*fill,0)+'% counted',showarrow:false,
           xanchor:'left',font:{size:8.5,color:'#5A6B80'},bgcolor:'rgba(255,255,255,.8)'});
       }
     ```
     After: the block starting `/* --- metal deck, drawn in its real orientation (drawing only) ---` (parallel: `deckCentres` + `ribPoly` + `deckSheetPath`; perpendicular: full-width rib rectangle, deck line at `ha`, dashed line at `ha+hr`; label `A<sub>c</sub> counts …% of h<sub>r</sub> over b<sub>eff</sub>`). After the steel shape, new block `/* --- headed studs across the flange (drawing only) … */`. Also: `if(!opts.noStress){` → `if(!opts.noStress&&!opts.geomOnly){`; the PNA line and label wrapped in `if(!opts.geomOnly){ … }`; `dimV(Ycon-r.a,Ycon,…,'a = '…)` → `if(!opts.geomOnly)dimV(…'a = '…); else dimV(ha+hr,Ycon,…,'t = '…);`; the first hover item shows "Concrete slab, Y_con" when `geomOnly`. The fill fraction and every value read are the same expressions as before.
  3. New `compElevFig`, `deckViewNote` and `compElevBlock`, inserted before the **dead** first copy of `compXsecBlock` (anchor `function compElevFig(p,r,opts){`); each is defined once.
  4. Live (last) `compXsecBlock`: adds `body.appendChild(deckViewNote('x'));` before the plot. Hint before:
     ```js
     'Drawn to scale (equal x and y scales) from the resolved geometry. Red is the plastic compression block, blue the yielded tension zone, and the dash-dot line is the plastic neutral axis that produced Mₙ above. Deck ribs are drawn at the fraction of rib concrete counted in Aᶜ — the drawn rib pitch is indicative, not a deck profile.'
     ```
     After: "Drawn to scale … the drawn slab width is the effective width b_eff, not the full slab." + (unless `geomOnly`) the unchanged stress-block sentence + (if h_r > 0) "The metal deck is drawn in its entered orientation: … The drawn rib spacing is illustrative (not an input)." The dead first copy of `compXsecBlock` is not edited.
  5. `compositeFlexSections` (defined once), section `cpFig`: after `compXsecBlock(…)` add `compElevBlock(body,p,r,{id:'elevComp'});`.
  6. Live (last) `buildSchemTab`: new section `schComp` "Composite Slab and Deck" after `schXsec` (anchor `mkSection('schComp','Composite Slab and Deck'`), shown when `AN.comp&&!AN.comp.blocked&&AN.comp.ew`.
  7. `drawSchematic` (defined once): before `/* loads */`, new block `/* composite slab and deck above the beam … */` and `const nPreLoads=svg.childNodes.length;`; before `/* bracing annotation */`, the load nodes are moved into `<g transform="translate(0,-12)">` and the label is added, both only when composite is on.
- **Check case:** W21X50, A992, 30 ft simple span, trib 5 + 5 ft, composite with b_eff = 7.50 ft (90 in), h_r = 3 in, w_r = 6 in, t = 4.5 in, Y_con = 7.50 in, 60 % composite, studs ¾ in × 5 in, 2 per rib. Before and after: C = 441 kip, a = 1.44 in, PNA 0.450 in below the top of steel (M_x tab), identical. Drawing check: perpendicular ribs → full-width rib concrete in the cross section and a trapezoid every 12 in in the elevation (bottom width 4.8 in, top 7.2 in, average 6.0 in = w_r); parallel ribs → the same trapezoids across the cross section, one on the beam centre line (x = 0), and continuous rib concrete in the elevation.
- **How verified:** the same Chromium harness as T1, against the original file (main): `AN` (all results) and the autosave JSON identical in all 13 scenarios; save/load round trip and the reaction hand-off identical; output-tab text identical except the new notes and hints, the SVG titles of the slab band, and the section numbers after the new Schematic section (every decimal number in the M_x tab text is identical; the Schematic tab only gains the echoed slab depths and b_eff). `node --check` on all inline scripts. Screenshots of the Schematic tab (beam schematic, cross section, Composite Slab and Deck) and the M_x tab composite figures for non-composite, solid slab, deck perpendicular, deck parallel (with a 1 in haunch) and member-mode parallel deck were inspected: the orientations are as described above; the non-composite graphics are pixel-identical to before.
- **Other copies of this code:** none (the dead first `compXsecBlock` keeps its old hint; see O4).

## 2026-10-09 — PR: claude/steel-beam-composite-ac (PR #56: https://github.com/mlococo88/All-Structural/pull/56)
Engineer's decisions of 2026-10-09 on open items O8 (rib concrete in A_c) and O9 (stud cover with a haunch).

### A1. Rib concrete in A_c follows §I3.2c: ribs perpendicular → neglected; ribs parallel → b_eff·h_r·w_r/s_r (new input s_r)   [calc change] [more conservative]
- **Where:** `slabArea` (defined once; anchor `function slabArea(cfg,beff){`) and `compositeMn` (defined once; anchor `const sa=slabArea(cfg,beff);out.sa=sa;`). Display and records: `compositeInputs` (new input after "Average rib width"; anchor `'Deck rib spacing  s\u1D63'`), the relabelled `ribFill` input (anchor `'Rib concrete in the wet-slab weight'`), the Excel composite block (anchor `X.line('Rib concrete counted in Ac'`), the user manual paragraph (anchor `The rib concrete in A\u1D9C follows \u00A7I3.2c`), `BATCH_HELP.cOr`, and the drawings (`deckDrawGeom`, `compXsecFig` A_c label, `deckViewNote`, `compElevBlock` / live `compXsecBlock` hints, `drawSchematic` deck title).
- **Problem:** A_c = b_eff (t + f·h_r) used a rib fraction f taken from the `ribFill` input, with blank defaults of 0.50 for ribs perpendicular to the beam and 1.00 for ribs parallel.
  - For perpendicular ribs, §I3.2c says the concrete below the top of the deck is neglected in A_c.
  - For parallel ribs, f = 1.00 counted the whole b_eff × h_r rectangle, voids included, instead of only the rib concrete.
  - Both overstate A_c, and so C′ = 0.85f′_c A_c, whenever concrete crushing governs C.
- **Governing provision:** AISC 360-16 §I3.2c, Formed Steel Deck:
  - ribs perpendicular to the steel beam: the concrete below the top of the steel deck is neglected in the composite section properties and in A_c;
  - ribs parallel: the concrete below the top of the deck is included in A_c.
  - The engineer's decision fixes the parallel rib area as b_eff·h_r·(w_r/s_r).
  - The effect carries through Commentary Eqs. C-I3-6 and C-I3-10 (C, a, PNA, M_n) and the Manual Part 3 lower-bound I_LB (Q_F = ΣQ_n/F_y and Y2 = Y_con − a/2).
- **What the old `ribFill` input does now:** saved as `S.composite.ribFill` (number or null; input key `cpFill`; label was "Rib concrete included in A_c").
  - It was used in two places: A_c (`slabArea`), and the construction-stage wet-concrete weight (`constructionStage`, t_eq = t + f·h_r + haunch, both copies).
  - It is **removed from the A_c path**, because §I3.2c now fixes the rule.
  - It is **kept for the wet-slab weight**, which is a load, not A_c, and is unchanged. The input is relabelled "Rib concrete in the wet-slab weight" and its tooltip now says it no longer affects A_c.
  - The stored field and its format are unchanged.
- **New input:** "Deck rib spacing s_r" (in, centre to centre), saved as the optional field `S.composite.sr`.
  - It is shown when there is a deck. It is not given a default, so projects without it save and load exactly as before (CLAUDE.md §5: additive, no migration needed).
  - Blanking the input deletes the field.
  - Ribs parallel and s_r blank or invalid (s_r ≤ 0, w_r ≤ 0 or w_r > s_r): the rib concrete is **not counted** (conservative). A warning appears in the inputs, in the composite warnings on the M_x tab, and in batch rows.
  - Ribs perpendicular: s_r is used only for the drawings.
  - The drawings use s_r when entered and drop the "illustrative" label.
- **Batch mode:** the template has no rib width or spacing columns. PERP rows now count no rib concrete. PARA rows count none either, with a per-row warning. The `cOr` help text says so. No template columns were added.
- **Before:**
  ```js
  function slabArea(cfg,beff){
    const g=slabGeom(cfg);
    const tAbove=g.tSolid;
    const fill=(cfg.orient==='perp')?(cfg.ribFill!=null?cfg.ribFill:0.5):
               (cfg.orient==='para')?(cfg.ribFill!=null?cfg.ribFill:1.0):0;
    const hr=g.hr;
    return{tAbove,hr,fill,haunch:g.haunch,Ycon:g.Ycon,Ac:beff*(tAbove+hr*fill),
      note:hr>0?('slab above deck '+fmt(tAbove,2)+' in plus '+fmt(100*fill,0)+'% of the '+fmt(hr,2)+' in ribs'):'solid slab'};
  }
  ```
- **After:**
  ```js
  function slabArea(cfg,beff){
    const g=slabGeom(cfg);
    const tAbove=g.tSolid;
    const hr=g.hr;
    /* AISC 360-16 Sec. I3.2c: ... */
    let fill=0,warn=null,note='solid slab';
    if(hr>0&&cfg.orient==='para'){
      const wr=cfg.wr,sr=cfg.sr;
      if(sr>0&&wr>0&&wr<=sr){ fill=wr/sr; note='... w\u1D63/s\u1D63 = ... (\u00A7I3.2c, ribs parallel)'; }
      else{ warn='Deck ribs parallel to the beam: enter the deck rib spacing s\u1D63 ... NOT counted in A\u1D9C ...'; note='...'; }
    }else if(hr>0)note='slab above deck ... only \u2014 the concrete below the top of the deck is neglected (\u00A7I3.2c, ribs perpendicular)';
    const out={tAbove,hr,fill,haunch:g.haunch,Ycon:g.Ycon,Ac:beff*(tAbove+hr*fill),note};
    if(warn)out.warn=warn;
    if(cfg.orient==='para'&&fill>0)out.sr=cfg.sr;
    return out;
  }
  ```
  (full text in the file), and in `compositeMn`, after `const sa=slabArea(cfg,beff);out.sa=sa;`:
  ```js
    if(sa.warn)out.warns.push(sa.warn);
  ```
- **Worked check cases.** Common data: W36X150, A992 (A_s = 44.3 in², F_y = 50 ksi, d = 35.9 in, b_f = 12.0 in, I_x = 9040 in⁴); simple span 30 ft; beam spacing 8 ft each side; b_eff = 2·min(L/8 = 3.75, s/2 = 4.0) = 7.50 ft = 90.0 in; f′_c = 4 ksi; t = 4.5 in above a 3 in deck (h_r = 3.0 in, w_r = 6.0 in); haunch 0; Y_con = 7.50 in; 100 % composite (C = C_max); A_sF_y = 2215 kip. Default trib loads (5 + 5 ft, DL 15 / LL 40 psf); construction stage super DL 15 psf, LL 50 psf. M_u = 112.5 kip-ft.
  - **(a) Ribs perpendicular.**
    - Before (f = 0.50): A_c = 90(4.5 + 0.5·3) = 540 in²; C′ = 0.85·4·540 = 1836 kip < 2215, so C = 1836 kip.
      - a = 1836/(0.85·4·90) = 6.00 in (> t, so the block-into-ribs warning was shown).
      - C_s = (2215 − 1836)/2 = 189.5 kip; x = 189.5/(12.0·50) = 0.316 in; d₁ = 7.50 − 3.00 = 4.50 in; d₂ = 0.158 in; d₃ = 17.95 in.
      - M_n = 1836(4.50 + 0.158) + 2215(17.95 − 0.158) = 47 961 kip-in; **φM_n = 3597.1 kip-ft**; DCR = 112.5/3597.1 = 0.0313.
      - I_LB = 19 159 in⁴; composite LL deflection 0.0164 in, DCR 0.0164.
    - After (f = 0): A_c = 90·4.5 = 405 in²; C′ = 0.85·4·405 = 1377 kip = C.
      - a = 1377/306 = 4.50 in (= t, no warning).
      - C_s = (2215 − 1377)/2 = 419 kip; x = 419/600 = 0.698 in; d₁ = 7.50 − 2.25 = 5.25 in; d₂ = 0.349 in.
      - M_n = 1377(5.25 + 0.349) + 2215(17.95 − 0.349) = 46 696 kip-in; **φM_n = 3502.2 kip-ft (−2.6 %)**; DCR 0.0321.
      - Q_F = 27.54 in², Y_ENA = 26.84 in, **I_LB = 18 181 in⁴ (−5.1 %)**; LL deflection 0.0173 in; total composite deflection DCR 0.0557 → 0.0565.
    - Governing check unchanged (pre-composite flexure, DCR 0.167).
  - **(b) Ribs parallel, s_r = 12 in.**
    - Before (f = 1.00): A_c = 90·7.5 = 675 in²; C′ = 2295 kip > A_sF_y, so C = 2215 kip (PNA in the slab).
      - a = 7.24 in; d₁ = 7.50 − 3.62 = 3.88 in.
      - M_n = 2215(3.881) + 2215(17.95) = 48 355 kip-in; **φM_n = 3626.6 kip-ft**; I_LB = 19 596 in⁴; LL deflection 0.0160 in.
    - After: w_r/s_r = 6/12 = 0.50; A_c = 90(4.5 + 3·0.50) = 540 in²; C′ = 1836 kip = C.
      - The rest is identical to (a) before: a = 6.00 in (the block-into-ribs warning remains, see O11).
      - **φM_n = 3597.1 kip-ft (−0.8 %)**; **I_LB = 19 159 in⁴**; LL deflection 0.0164 in.
    - Governing check unchanged.
  - **(c) Ribs parallel, s_r blank.**
    - Before: as (b) before.
    - After: f = 0 with the warning "enter the deck rib spacing s_r …"; A_c = 405 in², the same as (a) after: **φM_n = 3502.2 kip-ft (−3.4 %)**, I_LB = 18 181 in⁴, LL deflection 0.0173 in.
  - **Q_n / ΣQ_n:** unchanged. §I8.2a stud strength does not depend on A_c. In stud mode only C_max moves, and C = min(ΣQ_n, C_max).
  - **Construction stage:** unchanged; it still uses the `ribFill` weight fraction. For example, (a) t_eq = 4.5 + 0.5·3 = 6.0 in and w_slab = 0.725 kip/ft before and after.
- **Validation tab:**
  - All 25 composite checks, all 30 design-example checks, all 17 analysis benchmarks and all 4 torsion checks still pass; the Validation tab text is identical.
  - One test **input** was corrected, and no published reference value was changed. Design Example I.2 (W24X76 girder, 50 % composite) has the deck ribs parallel to the girder. The test had modelled it as "perpendicular, f = 0.50", which reproduced the published A_c = 540 in² only because 0.50 equals w_r/s_r = 6/12.
  - Under the new rule that old modelling would give A_c = 90·4.5 = 405 in² and 0.85f′_cA_c = 1377 kip. Those would fail the published 540 in² and 1840 kip rows. C = 560 kip, a, x, M_n and φM_n are unaffected because C_max = A_sF_y = 1120 kip.
  - The test now models I.2 as ribs parallel with w_r = 6 in and s_r = 12 in. It gives A_c = 90(4.5) + 90(3)(6/12) = 540 in² and 1836 kip, matching the published values.
  - Examples I.1 and III.1 (perpendicular deck) are unaffected because steel yielding governs C_max. The new rule's A_c for I.1 (120 × 4.5 = 540 in², 1836 kip) is the published I.1 value; that row is not a test.
  - The ENERCALC EC-5 agreement case (perpendicular, f = 5/12) is unaffected because steel governs.
- **Results that change in existing saved projects (intended):** any composite project with a metal deck where 0.85f′_cA_c governed C_max, or would govern after the change.
  - **Ribs perpendicular:** A_c drops by b_eff·h_r·f (f was 0.50 by default, or the entered `ribFill`).
  - **Ribs parallel:** A_c drops to b_eff(t + h_r w_r/s_r). If s_r is not entered (every existing project), it drops to b_eff·t with a warning until s_r is entered.
  - Where steel yielding governs C_max, nothing changes except C′ itself.
  - Solid slabs and non-composite projects: no change.
- **How verified:** same Chromium harness as T1/D1. The 12 regression scenarios plus 4 worked cases (16) were compared against main (926aeaf).
  - Non-composite, solid-slab composite, member, batch-empty and HSS scenarios: `AN`, all output text and the autosave JSON are identical.
  - Deck scenarios: only C′, A_c, the rib fraction, the notes and the new warning change, plus C, a, PNA, M_n, I_LB and deflections where concrete governs.
  - The autosave JSON is identical in all 16 (s_r is stored only when entered).
  - Save/load round trip and the reaction hand-off are identical.
  - An old project with a parallel deck and no s_r, restored from `sbd_autosave_v1`, loads with A_c = 405 in² and the warning.
  - `node --check` on all inline scripts.
- **Other copies of this code:** none (`slabArea` and `compositeMn` are defined once). Both copies of `constructionStage` keep the weight fraction unchanged.

### A2. Stud projection and cover measured from the top of the flange (stud welded to the flange, through the haunch)   [calc change] [more conservative where a haunch is used]
- **Where:** `compositeDetailing` (defined once; anchor `/* the stud is welded to the top of the flange and passes through any haunch and the deck */`); drawings `studDrawLen` and the `studShapes(\u2026)` calls in `compXsecFig` and `compElevFig` (stud base y = 0 instead of y = haunch).
- **Problem:** the checks took the stud as starting at the top of the haunch.
  - Projection check: L_s ≥ h_r + 1½ in.
  - Cover: Y_con − haunch − L_s.
  - The engineer confirmed the studs are welded to the beam flange. With a haunch the projection above the deck was therefore overstated by the haunch depth (unconservative), and the cover was understated.
- **Governing provision:** AISC 360-16 §I3.2c: studs extend at least 1½ in above the top of the steel deck, with at least ½ in of concrete cover above them. §I8.1, L ≥ 4d_sa, is unchanged.
- **Before:**
  ```js
        add('Stud length above deck','\u2265 h\u1D63 + 1\u00BD in = '+fmt(g.hr+1.5,2)+' in',fmt(Ls,2)+' in',Ls>=g.hr+1.5-1e-9,'\u00A7I3.2c');
        ...
        const cov=g.Ycon-g.haunch-Ls;
        add('Cover above stud','\u2265 \u00BD in',fmt(cov,2)+' in',cov>=0.5-1e-9,'\u00A7I3.2c');
  ```
- **After:**
  ```js
        const proj=Ls-g.haunch-g.hr;
        add('Stud projection above the '+(g.hr>0?'deck':(g.haunch>0?'haunch':'flange')),'\u2265 1\u00BD in',
          'L \u2212 haunch \u2212 h\u1D63 = '+...+' = '+fmt(proj,2)+' in',proj>=1.5-1e-9,'\u00A7I3.2c');
        ...
        const cov=g.Ycon-Ls;
        add('Cover above stud','\u2265 \u00BD in','Y\u1D9C\u2092\u2099 \u2212 L = '+...+' = '+fmt(cov,2)+' in',cov>=0.5-1e-9,'\u00A7I3.2c');
  ```
- **Worked check case (d):** W21X50, ribs perpendicular, haunch 1.0 in, h_r = 3.0 in, t = 4.5 in, so Y_con = 8.50 in; stud ¾ in × 5.00 in.
  - Before: 5.00 ≥ 3.00 + 1.50 = 4.50, **OK**; cover = 8.50 − 1.00 − 5.00 = 2.50 in, OK.
  - After: projection = 5.00 − 1.00 − 3.00 = **1.00 in < 1.50, NG**; cover = 8.50 − 5.00 = **3.50 in**, OK.
  - Without a haunch the numbers are unchanged, only shown as expressions. Example (a)–(c): projection 5.00 − 0 − 3.00 = 2.00 in (before: 5.00 ≥ 4.50), cover 7.50 − 5.00 = 2.50 in (unchanged).
  - With no deck and no haunch, projection = L_s, as before.
  - The detailing table is a requirement list on the M_x tab, not a D/C check, so the governing check and the D/C values are unchanged.
  - In the same case A1 also changes C′ = 0.85·4·90·4.5 = 1377 kip (was 1836). C = ΣQ_n = 20 × 21.54 = 430.7 kip and φM_n are unchanged, because the studs govern.
- **How verified:** as A1; screenshots of the detailing table and drawings in `scratchpad/sbdac/`.
- **Other copies of this code:** none.

## 2026-10-09 — PR: claude/steel-beam-rib-block (PR #57: https://github.com/mlococo88/All-Structural/pull/57)
Engineer's decision of 2026-10-09 on open item O11: compute the concrete compression block through the actual rib concrete.

### R1. Compression block below the top of the deck uses the rib concrete only (ribs parallel, s_r entered)   [calc change] [more conservative]
- **Where:**
  - `compositeMn` (defined once; anchor `/* compression block */`, followed by `let a=C/(0.85*fc*beff),d1=sa.Ycon-a/2;`).
  - Display: the M_x tab "Compression block and plastic neutral axis" equation block (anchor `block continues in the rib concrete`); the d₁ description; the Excel composite block (anchor `if(cmp.ribBlock){`); and the stress-block drawing in `compXsecFig` (anchor `slab part full width, rib part on the drawn ribs only`).
- **Problem:**
  - When C needs a depth a = C/(0.85f′_c b_eff) greater than the solid slab t above the deck, the tool kept a full-width rectangle of depth a and d₁ = Y_con − a/2, and warned "verify by hand".
  - With ribs parallel to the beam, the concrete below the top of the deck is only the rib concrete. The real block is deeper, its centroid is lower, and d₁ (so M_n) was overstated.
  - This can happen only with ribs parallel and s_r entered. With ribs perpendicular, or parallel with s_r blank, A_c = b_eff·t, so a ≤ t always. For a solid slab, h_r = 0.
- **Governing provision:**
  - AISC 360-16 §I3.2a(1), plastic stress distribution: a uniform 0.85f′_c stress on the concrete in compression, Commentary Fig. C-I3.3 and Eq. C-I3-10.
  - §I3.2c(3) as decided in A1: rib concrete b_eff·h_r·w_r/s_r.
  - Manual Part 3 I_LB with Y2 = d₁, the tool's existing definition.
- **Model:**
  - Full width b_eff over the depth t, then the rib width b_rib = b_eff·w_r/s_r for a depth y into the ribs, from 0.85f′_c(b_eff·t + b_rib·y) = C.
  - a = t + y, and d₁ = Y_con − ȳ, where ȳ is the centroid of the two-part block below the slab top.
  - The average rib width w_r is used as a rectangle. The trapezoidal rib shape is not an input; this is stated on the M_x tab.
  - y ≤ h_r always, because C ≤ 0.85f′_c A_c.
  - Everything that uses d₁ follows: M_n (C-I3-10) and Y2 for I_LB, then the composite deflections. The PNA in the steel (x, d₂) does not depend on the concrete block and is unchanged. When C = A_sF_y the PNA is the bottom of the block, a = t + y.
  - The "verify by hand" warning is removed for this case. It stays in the code for any other a > t case, which cannot occur at present.
- **Before:**
  ```js
    const a=C/(0.85*fc*beff);
    out.a=a;
    if(a>sa.tAbove+1e-9)out.warns.push('The compression block a = '+fmt(a,2)+
      ' in extends below the top of the deck (solid slab depth '+fmt(sa.tAbove,2)+
      ' in). The rectangular-block assumption is no longer exact; verify by hand.');
    out.Ycon=sa.Ycon;
    out.d1=out.Ycon-a/2;
  ```
- **After:**
  ```js
    let a=C/(0.85*fc*beff),d1=sa.Ycon-a/2;
    if(a>sa.tAbove+1e-9&&sa.hr>0&&sa.fill>0){
      /* ribs parallel with s_r entered: ... */
      const t=sa.tAbove,bRib=beff*sa.fill,Areq=C/(0.85*fc),Atop=beff*t;
      const y=Math.min(sa.hr,(Areq-Atop)/bRib),Arib=bRib*y;
      const ybar=(Atop*t/2+Arib*(t+y/2))/(Atop+Arib);
      out.ribBlock={t,bRib,Areq,Atop,y,Arib,ybar,aRect:a};
      a=t+y;
      d1=sa.Ycon-ybar;
    }else if(a>sa.tAbove+1e-9)out.warns.push('The compression block a = '+fmt(a,2)+
      ' in extends below the top of the deck (solid slab depth '+fmt(sa.tAbove,2)+
      ' in). The rectangular-block assumption is no longer exact; verify by hand.');
    out.a=a;
    out.Ycon=sa.Ycon;
    out.d1=d1;
  ```
  (`sa.fill` > 0 only for ribs parallel with a valid s_r, see A1.)
- **Worked check cases.** Common data: W36X150 A992 (A_s = 44.3 in², d = 35.9 in, d₃ = 17.95 in, A_sF_y = 2215 kip); 30 ft simple span; b_eff = 90 in; f′_c = 4 ksi; h_r = 3 in, w_r = 6 in, s_r = 12 in, so b_rib = 90·6/12 = 45 in; M_u = 112.5 kip-ft.
  - **(b) t = 4.5 in, Y_con = 7.5 in, 100 % composite:** A_c = 90(4.5 + 3·0.5) = 540 in²; C = 0.85·4·540 = 1836 kip (< 2215, concrete governs).
    - Rectangle: a = 1836/306 = 6.00 in > t.
    - Required block area = 1836/3.4 = 540 in²; slab part 90·4.5 = 405 in²; y = (540 − 405)/45 = **3.00 in** (the full rib depth); a = 7.50 in.
    - ȳ = (405·2.25 + 135·6.00)/540 = **3.1875 in**.
    - d₁: before 7.50 − 3.00 = 4.50 in → after 7.50 − 3.19 = **4.31 in**.
    - C_s = (2215 − 1836)/2 = 189.5 kip; x = 0.316 in; d₂ = 0.158 in (unchanged).
    - M_n = 1836(4.3125 + 0.158) + 2215(17.95 − 0.158) = 47 617 kip-in (before 47 961).
    - **φM_n = 3597.1 → 3571.3 kip-ft (−0.7 %)**; DCR M_x 0.0313 → 0.0315.
    - Y_ENA 28.12 → 28.04 in; **I_LB = 19 159 → 18 991 in⁴**; composite LL deflection 0.0164 → 0.0165 in; total composite deflection DCR 0.0641 → 0.0642.
    - Governing unchanged: pre-composite flexure, DCR 0.191.
    - Warning "verify by hand" → removed.
  - **(e) Thinner slab, part-way into the ribs: t = 2.5 in, Y_con = 5.5 in, 80 % composite.**
    - A_c = 90(2.5 + 1.5) = 360 in²; C_max = min(1224, 2215) = 1224 kip; C = 0.8·1224 = 979.2 kip.
    - Rectangle: a = 979.2/306 = 3.20 in > t.
    - Required area = 979.2/3.4 = 288.0 in²; slab part 225.0 in²; y = 63.0/45 = **1.40 in**; a = 3.90 in.
    - ȳ = (225·1.25 + 63·(2.5 + 0.7))/288 = **1.677 in**.
    - d₁: before 5.5 − 1.60 = 3.90 in → after 5.5 − 1.677 = **3.823 in**.
    - PNA in the web, x = 2.665 in, d₂ = 0.586 in (unchanged).
    - M_n 42 854 → 42 779 kip-in; **φM_n = 3214.0 → 3208.4 kip-ft (−0.2 %)**; DCR 0.0350 → 0.0351.
    - **I_LB = 15 524 → 15 478 in⁴**; LL deflection 0.0202 → 0.0203 in.
    - Governing unchanged: pre-composite flexure, DCR 0.159.
    - The PNA-in-web warning stays; "verify by hand" is removed.
  - **(f) a ≤ t, unchanged:** W21X50 (A_sF_y = 735 kip), t = 4.5 in, ribs parallel s_r = 12. C = 735 kip (steel governs); a = 735/306 = 2.40 in ≤ 4.5; d₁ = 7.5 − 1.20 = 6.30 in; φM_n = 920.5 kip-ft; I_LB = 3034 in⁴. Identical before and after.
  - Ribs perpendicular, ribs parallel without s_r, and solid slab: identical (A1 cases (a), (c); compSolid).
- **Validation tab:** all 17 benchmarks, 30 design-example, 25 composite and 4 torsion checks pass; the Validation tab text is identical. Design Example I.2 (parallel deck): a = 1.83 in ≤ t, so it is not affected.
- **How verified:** Chromium harness, 18 scenarios against main (1792a13): the 12 regression scenarios, A1 cases (a)–(d), and new cases (e) and (f).
  - Results (`AN`), output text and autosave are identical in every scenario except (b) and (e), where only a, d₁, M_n, φM_n, Y_ENA, I_LB, the composite deflections, the removed warning and the new derivation lines change.
  - Save/load round trip and the reaction hand-off are identical.
  - `node --check` on all inline scripts.
  - The Excel export lines were syntax-checked only; ExcelJS loads from a CDN that is blocked in the test environment.
  - Screenshots in `scratchpad/sbdrib/`.
- **Saved projects whose results change (intended):** composite with ribs parallel, s_r entered, and the block deeper than t (concrete crushing governs, or partial composite with a thin slab). Only possible since A1 added s_r.
- **Other copies of this code:** none.

## 2026-10-10 — PR: claude/steel-evalvm-fixed-end (PR #82: https://github.com/mlococo88/All-Structural/pull/82)
Engineer's decision of 2026-10-10: fix the end-of-beam boundary bug in `evalVM` found during the Timber rebuild, and any other place where the same boundary problem appears. Both functions edited below are defined once (see O4).

### E1. `evalVM` at x = L returns the value just left of the right end (fixed-end moment and end shear)   [calc change] [more conservative]
- **Where:** `evalVM` (defined once; anchor `function evalVM(X,R,fac){`, ≈ line 1156). Three conditions changed: the node loop (anchor `S.geom.nodes.forEach((_,j)=>{if(nX[j]<=X+1e-9)`), the point load (anchor `if(gx<=X+1e-9){V-=P;M-=P*(X-gx);}`) and the concentrated couple (anchor `if(gx<=X+1e-9)M-=ld.mag*fk;`).
- **Problem:**
  - `evalVM` sums everything at or to the left of X. At X = L that included the right-end reaction force and reaction couple, so the free body was the whole beam: **M(L) = 0 and V(L) = 0** for any support at the right end.
  - Fixed right end: the fixed-end moment was missing at the last station. The diagrams snapped back to 0 at x = L. The negative-moment peak, the governing M_u in the last region, M_max in the C_b calculation, and the envelopes only saw the last grid station, about L/240 short of the support. That is unconservative by about V·Δx.
  - Any supported right end: the end shear was missing at the last station. V_u came from the last grid station, short by w·Δx, unless the left end governed.
  - x = 0 was checked and is correct. The left reaction is part of the left free body, so V(0) = R_A and M(0) = −M_A for a fixed left end. A point load at x = 0 is also included, as the value just right of 0.
- **Governing provision:** statics only (internal V and M from the free body to the left of the section). No code provision, factor or unit changes. Downstream checks use AISC 360-16 Ch. F (M_u, C_b Eq. F1-1) and Ch. G (V_u) unchanged.
- **Before:**
  ```js
  function evalVM(X,R,fac){
    const nX=nodeXs(),sp=S.geom.spans;
    let V=0,M=0;
    S.geom.nodes.forEach((_,j)=>{if(nX[j]<=X+1e-9){V+=R[j].v;M+=R[j].v*(X-nX[j])-R[j].m;}});
    ...
        if(gx<=X+1e-9){V-=P;M-=P*(X-gx);}
    ...
        if(gx<=X+1e-9)M-=ld.mag*fk;
  ```
- **After** (comment above the function extended with three lines saying so):
  ```js
  function evalVM(X,R,fac){
    const nX=nodeXs(),sp=S.geom.spans;
    const xEnd=nX[nX.length-1],atEnd=X>=xEnd-1e-9;
    const inc=gx=>atEnd?gx<xEnd-1e-9:gx<=X+1e-9;
    let V=0,M=0;
    S.geom.nodes.forEach((_,j)=>{if(inc(nX[j])){V+=R[j].v;M+=R[j].v*(X-nX[j])-R[j].m;}});
    ...
        if(inc(gx)){V-=P;M-=P*(X-gx);}
    ...
        if(inc(gx))M-=ld.mag*fk;
  ```
  The distributed-load branches are unchanged (they are continuous at L).
- **Check case 1 (the reported example), unfactored:** fixed – pin – fixed, spans 10 + 10 ft, w = 75 plf = 0.075 klf on both spans.
  - By symmetry the interior support does not rotate, so each span is fixed-fixed: M_end = −wL²/12 = −0.075·10²/12 = **−0.625 kip-ft (−625 ft-lb)**; R = 0.375, 0.750, 0.375 kip.
  - Statics at x = 20 ft, left free body: 0.375·20 − 0.625 + 0.750·10 − 0.075·20²/2 = 7.5 − 0.625 + 7.5 − 15.0 = −0.625 kip-ft.
  - Tool: M(20) **0 → −0.625005 kip-ft**; V(20) **0 → −0.375 kip**. (The 0.0008 % excess is the existing 240-strip integration of the fixed-end forces.)
  - Note: the original request quoted −2187.5 ft-lb for this example. That figure was a mistake in the request (confirmed 2026-10-10); the correct value is −wL²/12 = −625 ft-lb.
- **Check case 2 (design), W12X26 A992, pin – fixed, L = 20 ft, C_b calculated, L_b,bot = 20 ft:** loads DL 1.0 + 0.15 + 0.026 (self weight) klf, LL 0.40 klf. Combination 1.2D + 1.6L: w_u = 1.2·1.176 + 1.6·0.40 = 2.0512 klf.
  - M_u at the fixed end = w_uL²/8 = 2.0512·400/8 = **102.56 kip-ft**. Before: 100.43 kip-ft (at x = 19.917 ft, the last grid station). After: 102.56 kip-ft at x = 20.
  - V_u = 5w_uL/8 = 25.64 kip. Before 25.47 kip (x = 19.917); after **25.64 kip** (x = 20).
  - C_b (Eq. F1-1) for the bottom-flange region 15.04 – 20 ft: M_A = 21.395, M_B = 45.299, M_C = 72.354 kip-ft (unchanged).
    - Before: 12.5·100.43/(2.5·100.43 + 3·21.395 + 4·45.299 + 3·72.354) = 1255.39/713.52 = 1.7594.
    - After: 12.5·102.56/(256.40 + 64.19 + 181.19 + 217.06) = 1282.01/718.84 = **1.7834**.
  - φM_n (LTB, L_b = 20 ft): 97.58 → 98.91 kip-ft (higher C_b).
  - **Flexure DCR 1.0292 → 1.0369** (governing; already failing). Shear DCR 0.3026 → 0.3046. H1-1b 1.0292 → 1.0369.
- **Validation tab (built-in benchmarks):** all 17 analysis, 30 design-example, 25 composite and 4 torsion checks still pass, and the tab text is identical. No benchmark evaluates M or V at x = L of a fixed end ("Two equal spans, M_support" uses x = 20 ft, the interior support of a 40 ft beam). Only one stored value moves, below display precision:
  - Fixed-fixed UDL δ_mid = wL⁴/384EI: 0.041377414 → 0.041376954 ft (exact 0.041379310; error −0.0046 % → −0.0057 %, tolerance 1.5 %). This comes from the deflection integration, which now uses the true M at x = L in its last interval. The published comparison is unchanged.
  - All other 16 benchmark values are bit-identical.
- **Outputs that change:** only for beams with a support (or a point load or couple) at the right end:
  - V and M diagrams (screen and print) end at the true values instead of 0.
  - The "V max / V min / M min" peak table and the strength envelopes.
  - Governing M_u, M_max in the C_b calculation and the unbraced-segment (worst-window) moments for the region touching the right end.
  - V_u, the H3.3 open-section stresses, and the interaction ratios that use them.
  - The "V = 0" list on the Analysis tab: the spurious entry at x = L that came from V(L) ≈ 0 is gone.
  - Deflections of beams with a fixed right end (integration of M/EI in the last interval). Free-left / fixed-right cantilever, tip P = 10 kip, L = 10 ft, I = 100 in⁴: δ_tip 0.16510 → 0.16552 ft (exact PL³/3EI = 0.16552 ft; error −0.25 % → −0.0001 %). In the harness the free-left cantilever (xCantR) moved +0.26 % (deflection DCR 1.3904 → 1.3942); all other cases moved by less than 0.01 %.
  - The station table's last row: V_r at x = L now shows the end shear (same as V_l), not 0. At x = 0 the V_l column already shows the start shear.
  - Ties: on a symmetric beam the end shear at x = L now equals the one at x = 0 exactly. Where the last digit is larger, the reported location of V_u (or of a tied M_min) moves from x = 0 to x = L. The values are unchanged.
- **How verified:** see E2.
- **Other copies of this code:** none in this file. `Shear and Moment Diagrams.html` and the Timber tool have their own solvers. Not checked or changed here (one tool per PR).

### E2. Station just left of each interior support   [calc change] [more conservative]
- **Where:** `stationList` (defined once; anchor `nX.forEach(add);` followed by `const EPS=1e-6;`, ≈ line 1197).
- **Problem:** the station at an interior node gives the value just right of the node. The left-side shear at an interior support (and the left-side moment at a fixed interior node, where M jumps by the reaction couple) was only seen at the previous grid station, Δx = L_total/240 or less away. This was unconservative by w·Δx (or V·Δx for the moment). Point loads and couples already had stations at x ± 10⁻⁶ ft; supports did not.
- **Governing provision:** statics only, as E1.
- **Before:**
  ```js
    nX.forEach(add);
    const EPS=1e-6;
  ```
- **After:**
  ```js
    nX.forEach(add);
    const EPS=1e-6;
    /* just left of each interior node: ... */
    nX.slice(1,-1).forEach(x=>add(x-EPS));
  ```
- **Check case:** W12X26, pin – fixed – pin, spans 10 + 10 ft, DL 1.0 + 0.15 + 0.026 klf, LL 0.40 klf, plus a 5 kip DL point load at 4 ft in span 1. Combination 1.2D + 1.6L:
  - Left-side values at the interior fixed support (x = 10 ft): V = −16.228 kip, M = −35.720 kip-ft (M jumps at the node by the reaction couple).
  - Before: V_u = 16.057 kip and M_u = 35.121 kip-ft (x = 9.917/9.963 ft). After: **V_u = 16.228 kip, M_u = 35.720 kip-ft** at x = 10 ft (shown as 10.00; the station is at 9.999999 ft).
  - Flexure DCR 0.2518 → 0.2561; shear DCR 0.1907 → 0.1928.
  - Two equal spans with pinned supports: M is continuous, so only the V diagram changes (now a vertical jump). On a symmetric beam V_u is unchanged.
- **How verified (E1 + E2):**
  - Reproduced on main (281c438) in headless Chromium by calling `solveFor` and `evalVM` directly: M(20) = 0 for the reported example, and the same for fixed-fixed, pin-fixed and free-fixed beams.
  - Chromium harness, 27 scenarios, main against branch: the 12 regression scenarios from the earlier Steel Beam PRs, the 6 composite cases (A1/R1 a–f), and 9 new boundary cases. The new cases are fixed-pin-fixed (the reported example), fixed-fixed, pin-fixed, fixed-pin, free-fixed and fixed-free cantilevers, 2-span pinned, pin-fixed-pin with a point load, and a simple span with a point load over the right support.
    - Member mode (3 scenarios) and batch mode (2 scenarios): `AN`, every tab's text and autosave are identical.
    - Beam mode: the only differences are the ones listed in E1 and E2. For pinned right ends: V at the last station, the V_u location on ties, the spurious "V = 0 at x = L" entry, and V min on the Analysis tab (it now shows the exact end shear, e.g. −2.800 instead of −2.777 kip in the default project). φM_n, φV_n, and all flexure, deflection, J10 and composite results are identical when there is no fixed right end, no fixed interior node and no point load at the right end.
    - Save/load round trip, autosave, the input panel and the member-reaction hand-off payload are identical. No console errors.
  - Screenshots of the V and M diagrams, before and after, in `scratchpad/followups/steel-evalvm/`.
  - `node --check` on all 5 inline scripts.
- **Saved projects whose results change (intended):** beams with a fixed right end (M_u, C_b, V_u, envelopes, small deflection change), any supported right end where the right reaction governs V_u (V_u up by about w·L/240), and continuous beams where the left-side shear at an interior support governs, or with a fixed interior node.
- **Other copies of this code:** none.

### E3. Round HSS / pipe shear length L_v measured to the point of zero shear within the span   [calc change] [more conservative or equal]
Engineer's decision 2026-10-10 on O13 (closes O13). The rule for point loads was corrected the same day to the usual reading of §G5: a point load whose jump crosses V = 0 is the point of zero shear.
- **Where:**
  - New function `lvFor(cb,A)`, inserted just above the anchor `/* ---------- master design pass ---------- */`.
  - Its one caller is in `designAll` (defined once), in the shear branch for `p._kind==='P'`.
  - `shearMajor` is unchanged (live copy ≈ line 5223, see O4).
- **Problem:**
  - L_v was the distance from the V_u station to the nearest entry of the "V = 0" list (`cb.zV`).
  - That list contains every sign change between neighbouring stations, including the sign change across the shear jump at a support.
  - When V_u was at an interior support, the nearest "zero" was the jump at that same support:
    - on main, L_v came out as one grid step (≈ 0.08 ft for 2 × 20 ft), the least conservative value;
    - after E2, L_v could be exactly 0. `shearMajor` reads 0 as "none" (`LvIn||1e9`), so the derivation printed L_v = 83 333 300 ft.
- **Governing provision:** AISC 360-16 §G5, Eq. G5-2a: F_cr = 1.60E / (√(L_v/D)·(D/t)^5/4). L_v is the distance from the location of maximum shear to the location of zero shear. G5-2b and the 0.6F_y cap are unchanged.
- **Rule now used (`lvFor`):**
  1. Start at the max-|V| station. This is the same station as V_u (the first maximum, as `absPk` picks it).
  2. Search along the span in the direction of decreasing |V|.
  3. L_v is the distance to the first point of zero shear:
     - a zero of the continuous shear diagram (linear interpolation between stations), or
     - a point load whose jump crosses V = 0. The load point is then the zero, as for a midspan point load on a simple span.
  4. A point-load jump that does not cross zero is stepped over.
  5. A point-load jump within 10⁻⁴ ft of the start station is not counted.
  6. Support jumps never count as a zero. The search stops at the supports bounding the span, or at a beam end.
  7. **Fallback (conservative):** if no zero is found before the span end, L_v is the distance to that span end. A longer L_v gives a lower G5-2a.
  8. If |V| is level both ways, both directions are searched and the longer result is used.
  9. A non-positive result falls back to the span length. So L_v is never 0, and beam mode never passes the 10⁹ in default.
- **Before:**
  ```js
      let Lv=A.L;cb.zV.forEach(z=>{Lv=Math.min(Lv,Math.abs(z-cb.Vabs.x));});
      C.shearX=shearMajor(p,Lv*12,S.design.stiff);
  ```
- **After:**
  ```js
      const Lv=lvFor(cb,A);
      C.shearX=shearMajor(p,Lv*12,S.design.stiff);
  ```
  plus the new `lvFor` (≈ 50 lines; its header comment states the rule above).
- **When L_v changes F_cr.** F_cr = min(0.6F_y, max(G5-2a, G5-2b)), and only G5-2a depends on L_v. So L_v can change F_cr only when G5-2b < 0.6F_y.
  - In the tool's catalog that is only **HSS26.000X0.313**: D/t = 89.35 with A500 Gr. C (F_y = 46), and D/t = 83.07 with A1085 (F_y = 50).
  - Every other round HSS and pipe has G5-2b ≥ 0.6F_y, so F_cr = 0.6F_y whatever L_v is.
  - For HSS26.000X0.313 A500C, G5-2a drops below 0.6F_y = 27.6 ksi only when L_v > 81.2 ft. It reaches the G5-2b floor (26.78 ksi) at L_v = 86.2 ft.
- **Check case 1 (F_cr changes): HSS26.000X0.313 A500C, two spans 2 × 150 ft, pins, UDL (0.2 klf DL plus default project loads).**
  - 1.2D + 1.6L gives V_u = 109.03 kip at the interior support.
  - L_v: main **0.629 ft** (the support jump, interpolated within one grid step) → branch **93.75 ft**. Hand: the in-span zero is at 0.375·150 = 56.25 ft from the end support, so L_v = 0.625·150 = 93.75 ft.
  - Section: D = 26 in, D/t = 89.35, (D/t)^1.25 = 274.6, (D/t)^1.5 = 844.6, A = 23.5 in².
  - G5-2b = 0.78·29 000/844.6 = 26.78 ksi (both).
  - Main: G5-2a = 313.5 ksi, so F_cr = 0.6F_y = 27.60 ksi.
  - Branch: L_v = 1125 in, √(1125/26) = 6.578, so G5-2a = 46 400/(6.578·274.6) = 25.68 ksi, and F_cr = min(27.6, max(25.68, 26.78)) = **26.78 ksi**.
  - φV_n = 0.9·F_cr·A/2: **291.87 → 283.24 kip** (−3.0 %). Shear DCR 0.3736 → 0.3849.
- **Check case 2 (L_v changes, F_cr does not): Pipe8XS A53B, 2 × 20 ft, pins, UDL.**
  - 1.2D + 1.6L gives V_u = 25.90 kip just right of the interior support.
  - L_v: main **0.0839 ft** → branch **12.50 ft** (0.625·20).
  - Section: D/t = 18.55, (D/t)^1.25 = 38.48, (D/t)^1.5 = 79.9.
  - G5-2a: main 3528 ksi; branch √(150/8.625) = 4.170, so 46 400/(4.170·38.48) = **289.0 ksi**.
  - G5-2b = 283.2 ksi.
  - F_cr = min(0.6·35 = 21.0, …) = **21.0 ksi both**. φV_n = 112.46 kip both; DCR 0.2303 both.
  - HSS26.000X0.313 on the same 2 × 20 ft: L_v 0.0839 → 12.5 ft, G5-2a 858 → 70.3 ksi, F_cr 27.6 ksi both.
- **Check case 3 (point load, no change vs main): HSS26.000X0.313 A500C, simple span 100 ft, 20 kip DL at midspan.**
  - V_u = 58.15 kip.
  - L_v = **50 ft on main and on the branch**: the jump at the load crosses zero, so the load point is the zero.
  - G5-2a = 46 400/(√(600/26)·274.6) = 46 400/(4.804·274.6) = 35.17 ksi, so F_cr = 27.60 ksi and φV_n = 291.87 kip (both).
- **Other cases checked (Pipe8XS unless noted), L_v main → branch, F_cr unchanged in all:**
  - simple span UDL: 10 → 10 ft;
  - fixed-fixed: 10 → 10 ft;
  - pin-fixed: 12.42 (0.083 for two combinations) → 12.5 ft;
  - fixed-free cantilever with a tip load: 10 → 10 ft;
  - simple span with a point load at midspan: 10 → 10 ft;
  - simple span with a point load at L/4: 5 → 5 ft (1.4D), 6.98 → 6.98 ft (1.2D + 1.6L);
  - 3 spans 15 + 20 + 15 ft with a point load: 0.12 → 8.77 ft;
  - HSS26.000X0.313, 100 ft UDL: 50 → 50 ft.
  - So L_v changes only where main picked up a support jump.
- **Validation tab:** no benchmark uses §G5 (the design examples cover F2, F7, F8, G2, G4, H3 and E3). All 17 + 30 + 25 + 4 checks pass, and the tab text is identical to main.
- **How verified:**
  - The 27-scenario harness (as in E2) gives results identical to the E1 + E2 commit in every scenario, because none of them uses a round section. So main vs branch differs only as listed in E1 and E2.
  - The 12 round-section cases above were run on main, on E1 + E2, and on the final branch. The V_x tab text was checked for the "83 333 300 ft" value: it appears with E1 + E2 alone (3 cases), never on main or on the branch.
  - `node --check` on all inline scripts; no console errors.
- **Not changed:**
  - Member mode still uses the entered L_v, with its existing default of 10⁸ ft when blank (`S.member.Lv!=null?S.member.Lv:1e8`).
  - Batch mode uses L_x.
  - The "V = 0 (moment extrema / Lᵥ stations)" list on the Analysis tab still shows `zV`, which now feeds the C_b sampling only.
- **Saved projects whose results change:** round HSS or pipe in beam mode with V_u at an interior support, or at a fixed end next to a support jump. F_cr changes only for HSS26.000X0.313 when the in-span L_v exceeds about 81 ft (A500C) or about 82 ft (A1085).
- **Other copies of this code:** none.

## 2026-10-12 — PR: claude/sweep-steelbeam (PR #153: https://github.com/mlococo88/All-Structural/pull/153)
Open-item sweep (engineer 2026-10-12: "continue making updates and fixes until it's completed; use your best judgment"). Items from the open-item inventory, section 13: SBD-O1, O3, C1, O6, O2 fixed; O5, C2, O4, O7, O12 closed or left with a reason (see "Sweep decisions" below). Basis: AISC 360-16 and ASCE 7-16, as the tool states.

### SW1 (SBD-O1). §H3.3(c) buckling limit state is now checked for open-section torsion   [calc change] [more conservative]
- **Where:**
  - `h33Check` (defined once; anchor `const s=tor.crit;`), new functions `h33Buckling` and `h33Gov` right after it.
  - `buildDesignChecks` (defined once): new loop at the top (anchor `/* §H3.3(c) buckling stress for each combination`); the "Torsion (open section)" dashboard check (anchor `if(hGov){const hg=h33Gov(`); the F5 warning (anchor `const h33B=`) is replaced.
  - `batchCheckRow` torsion branch (anchor `const FcrF=(R.capX&&R.capX.phiMn>0)`).
  - Display: live `buildTorsTab` (the second definition) per-combination block (anchor `Buckling limit state, same normal stresses`); Excel export `xlChecks` (anchor `§H3.3(c) buckling limit state`); User Manual "Torsion on open sections" paragraph (anchor `Where a Chapter E or F buckling stress is below`).
- **Problem:** `h33Check` compared the total normal stress f_n with φF_y only. §H3.3(c) also requires the buckling limit state, with F_cr from Chapter E or F. F5 only warned. With L_b long enough for LTB to govern below yield, the H3.3 check passed members that are far over their buckling capacity once the warping stress is added (F5 check case: indicative ratio 2.19 while the tool showed 0.70 PASS).
- **Method (my judgment, see "Needs engineer" Q1):** each normal stress at the critical station is divided by the buckling stress that applies to it:
  f_a/(φF_cr,E) + (f_bx + f_by + σ_w)/(φF_cr,F) ≤ 1.0, φ = 0.90.
  - F_cr,F = M_n/S_x of the governing major-axis flexure check of that combination (LTB or local buckling; after the composite pass). Capped at F_y.
  - F_cr,E = P_n/A_g from Chapter E when P_u is compression (A_g, not A_e, so local buckling is in it). Tension does not buckle: F_y. Capped at F_y.
  - f_by and σ_w (lateral bending of the flanges) are put with F_cr,F. This is conservative.
  - When both buckling stresses equal F_y the ratio equals the yielding check (a), so the check is only reported when a buckling stress is below F_y. The H3.3 DCR is the largest of (a) yielding, (b) shear and (c) buckling.
  - I first tried a single F_cr = min(M_n/S_x, P_n/A_g) for the whole f_n. That divides the bending stress by the column buckling stress and gave a ratio of 6.08 for a W18X35 with P_u = 40 kip at L_c = 20 ft. I judged that unreasonably severe and used the per-stress form above.
- **Governing provision:** AISC 360-16 §H3.3(c) (F_n = F_cr, "buckling stress for the section as determined by Chapter E or F"), §F2.2 (LTB), §E3/E7; AISC Design Guide 9 §4.7 (verify the DG 9 section number) for the stress-summation approach.
- **Before:**
  ```js
    const s=tor.crit;
    const fn=fa+fbx+fby+Math.abs(s.sigW);
    const fv=fvx+fvy+Math.abs(s.tauT)+Math.abs(s.tauW);
    return{fa,fbx,fby,fvx,fvy,sigW:Math.abs(s.sigW),tauT:Math.abs(s.tauT),tauW:Math.abs(s.tauW),
      z:s.z,fn,fv,phiFy:phi*Fy,phiFv:phi*0.6*Fy,
      dcrN:fn/(phi*Fy),dcrV:fv/(phi*0.6*Fy),
      dcr:Math.max(fn/(phi*Fy),fv/(phi*0.6*Fy))};
  }
  ```
  and in `buildDesignChecks` the F5 warning block `const h33B=D.perCombo.filter(c=>c.h33&&c.flexGov&&!c.flexGov.blocked&&...` (see F5).
- **After:**
  ```js
    const s=tor.crit;
    /* kT scales the torsional stresses to this combination's torque (torque entered per load case); 1 = the torque as solved */
    const kT=(dem.kT!=null&&isFinite(dem.kT))?Math.abs(dem.kT):1;
    const sigW=kT*Math.abs(s.sigW),tauT=kT*Math.abs(s.tauT),tauW=kT*Math.abs(s.tauW);
    const fn=fa+fbx+fby+sigW;
    const fv=fvx+fvy+tauT+tauW;
    const out={fa,fbx,fby,fvx,fvy,sigW,tauT,tauW,kT,
      z:s.z,fn,fv,phiFy:phi*Fy,phiFv:phi*0.6*Fy,
      dcrN:fn/(phi*Fy),dcrV:fv/(phi*0.6*Fy),
      dcr:Math.max(fn/(phi*Fy),fv/(phi*0.6*Fy))};
    if(dem.FcrF!=null||dem.FcrE!=null)h33Buckling(out,dem.FcrF,dem.FcrE);
    return out;
  }
  /* §H3.3(c) limit state of buckling: the normal stresses are checked against the buckling stress F_cr of the
     section from Chapter E or F. Each normal stress is divided by the buckling stress that applies to it:
       f_a/(phi F_cr,E) + (f_bx + f_by + sigma_w)/(phi F_cr,F) <= 1.0
     F_cr,F = M_n/S_x of the governing major-axis flexure check for that combination (LTB or local buckling);
     F_cr,E = P_n/A_g when P_u is compression (tension does not buckle: F_y). Both are capped at F_y.
     Minor-axis bending and warping stress are put with F_cr,F (conservative). Where both equal F_y the ratio
     equals the yielding check (a), so the check is only reported when a buckling stress is below F_y. */
  function h33Buckling(h,FcrF,FcrE){
    const Fy=h.phiFy/0.90,ok=v=>v!=null&&isFinite(v);
    delete h.FcrF;delete h.FcrE;delete h.FcrFsrc;delete h.FcrEsrc;delete h.dcrB;
    h.dcr=Math.max(h.dcrN,h.dcrV);
    const fF=ok(FcrF)?Math.max(0,Math.min(Fy,FcrF)):Fy,fE=ok(FcrE)?Math.max(0,Math.min(Fy,FcrE)):Fy;
    if(!(Math.min(fF,fE)<Fy*(1-1e-9)))return h;
    h.FcrF=fF;h.FcrE=fE;h.FcrFsrc=ok(FcrF)&&FcrF<Fy;h.FcrEsrc=ok(FcrE)&&FcrE<Fy;
    h.dcrB=h.fa/(0.90*fE||1e-9)+(h.fbx+h.fby+h.sigW)/(0.90*fF||1e-9);
    h.dcr=Math.max(h.dcr,h.dcrB);
    return h;
  }
  /* governing §H3.3 stress for display: 'N' normal (yielding), 'V' shear, 'B' normal (buckling) */
  function h33Gov(h){
    if(h.dcrB!=null&&h.dcrB>=h.dcrN&&h.dcrB>=h.dcrV)return'B';
    return h.dcrN>=h.dcrV?'N':'V';
  }
  ```
  `buildDesignChecks`, top:
  ```js
  function buildDesignChecks(D,A){
    /* §H3.3(c) buckling stress for each combination, taken after the composite pass has set the region capacities */
    D.perCombo.forEach(c=>{
      if(!c.h33)return;
      const FcrF=(c.flexGov&&!c.flexGov.blocked&&c.flexGov.phiMn>0)?c.flexGov.phiMn*12/0.90/D.p.Sx:null;
      const FcrE=((+c.man.Pu||0)>0&&c.phiPn>0)?c.phiPn/0.90/D.p.A:null;
      h33Buckling(c.h33,FcrF,FcrE);
    });
  ```
  Batch (`batchCheckRow`), torsion branch, bare-steel φM_n at L_bx and C_b:
  ```js
            /* §H3.3(c) buckling stress: Mn/Sx at Lbx and Cb (bare steel), or Pn/Ag when Pu is compression */
            const FcrF=(R.capX&&R.capX.phiMn>0)?R.capX.phiMn/0.90/p.Sx:null;
            const FcrE=(Pu>0&&R.phiPn>0)?R.phiPn/0.90/p.A:null;
            R.h33=h33Check(p,tr,{Pu,Mux,Muy,Vux,Vuy,FcrF,FcrE});
            R.dcrT=R.h33.dcr;R.torMode='H3.3';
            if(R.h33.dcrB!=null)R.notes.push('\u00A7H3.3(c) buckling: f\u2090/(\u03C6F\u1D9C\u02B3,E) + (f\u1D47\u2093 + f\u1D47\u1D67 + \u03C3\u1D42)/(\u03C6F\u1D9C\u02B3,F) = '+fmt(R.h33.dcrB,3)+
              ' (F\u1D9C\u02B3,F = '+fmt(R.h33.FcrF,2)+' ksi, M\u2099/S\u2093 at L\u1D47\u2093 and C\u1D47 capped at F\u1D67; F\u1D9C\u02B3,E = '+fmt(R.h33.FcrE,2)+' ksi, P\u2099/A\u1D4D capped at F\u1D67); the torsion DCR is the largest of yielding, shear and buckling.');
  ```
  The F5 warning is replaced by a note that names the combinations where (c) applies and the method.
- **Check case (F5 case, member mode):** W18X35 A992 (S_x = 57.6 in³, A = 10.3 in²), L_b = 20 ft, C_b = 1, M_ux = 60 kip-ft, V_ux = 10 kip, open-section torsion `conc_pp`, L = 20 ft, T = 2 kip-ft at midspan.
  - φM_n = 69.23 kip-ft (LTB). F_cr,F = 69.23 × 12 / 0.90 / 57.6 = **16.03 ksi** < F_y. F_cr,E = F_y (no axial).
  - f_bx = 60 × 12 / 57.6 = 12.50 ksi; σ_w = 19.10 ksi (DG 9 solution); f_n = 31.60 ksi.
  - Before: H3.3 DCR = f_n/(0.9 F_y) = 31.60/45 = **0.702 PASS**.
  - After: (c) = 0 + 31.60/(0.90 × 16.03) = 31.60/14.43 = **2.191 FAIL**; H3.3 DCR = 2.191.
  - F4 case (same, P_u = −50 kip): f_a = 4.85 ksi, F_cr,E = F_y. (c) = 4.85/45 + 31.60/14.43 = 0.108 + 2.191 = **2.299** (before 0.810).
  - Braced beam (top flange continuously braced, default W18X35 beam with T = 2 kip-ft): M_n/S_x > F_y, so F_cr = F_y and nothing changes (only a note says (a) covers buckling).
  - Batch row "Hoist Beam (torsion)" of the template (W8X28, P_u = 1.555 kip, L = 9.33 ft): F_cr,F = F_y, F_cr,E = 35.26 ksi; torsion DCR 1.001 → 1.003.
- **MORE conservative.** Results change only where open-section torsion is enabled and LTB/local buckling or column buckling gives a buckling stress below F_y.
- **How verified:** see "Verification" at the end of this PR's entries.
- **Other copies of this code:** none (the earlier dead `buildTorsTab` copy at ≈ line 5188 does not display H3.3 and was not changed).

### SW2 (SBD-O3). Axial tension: §D2 tensile yielding and rupture, and the §H1.2 interaction   [calc change] [more conservative]
- **Where:**
  - New function `tensionStrength(p,An,U)` just above `/* ---------- H3 torsion (HSS only) ---------- */`.
  - `designAll` (anchor `}else if(man.Pu<0){`) and `memberDesignAll` (anchor `}else if((r.Pu||0)<0){`); interaction `rp=C.dcrP||C.dcrPt||0` in both.
  - `buildDesignChecks`: new "Tension" dashboard check (anchor `const ptGov=gv(`); the F4 tension warning is replaced (anchor `const tenC=D.perCombo.filter(c=>c.dcrPt!=null);`).
  - Inputs: `secCompLengths` (Compression Effective Lengths section) gets A_n and U fields (keys `dsnTenAn`, `dsnTenU`) and a hint.
  - Compression tab: `buildCompTab` is renamed `buildCompTabCore`; the new `buildCompTab` calls it and then `tensionSections` (Chapter D derivation and per-combination DCR). The "not evaluated" box says "No compressive P_u" when a tension is entered.
  - Interaction tab per-combination line uses |P_u| and φ_tP_n and is labelled "(tension, §H1.2)". Resistance-factor tables (screen `phiTable` and Excel section 5) list φ_t = 0.90/0.75 when a tension is entered. Excel `xlChecks` section 11 gets an "Axial tension (Chapter D)" block.
  - Batch: new optional template columns `Tension An (in2)` (`tAn`) and `Tension U` (`tU`) with help text; `batchCheckRow` (anchor `if(Pu0<0){   /* axial tension`); interaction `rp=R.dcrP||R.dcrPt||0`; `['Tension',R.dcrPt]` added to both governing lists (`batchCheckRow` and `batchExtras`); `applyRowToState` (batch row → Member Check) now carries the negative P_u and A_n/U. Batch scope texts (Batch tab, template Instructions sheet, batch Excel Scope sheet, batch print scope, User Manual) updated.
- **Problem:** a negative P_u (tension) was not checked at all (F4 only warned), and it was left out of the H1 interaction, which is unconservative for tension plus flexure.
- **Defaults (my judgment, see "Needs engineer" Q2):** A_n blank → A_g; U blank → 1.0 (no holes; every element connected, Table D3.1 case 1). When either is assumed the dashboard warning, the Compression tab and the Excel sheet say so. An entered A_n > A_g is limited to A_g, U > 1 to 1.0, with a note. Block shear (§J4.3) and the connection are not checked (stated). The optional C_b increase of §H1.2 is not taken (conservative).
- **Governing provision:** AISC 360-16 §D2 (Eqs. D2-1, D2-2, φ_t = 0.90 / 0.75), §D3 (Eq. D3-1, Table D3.1), §H1.2 (H1-1a/b with P_c = φ_tP_n).
- **Before:** (no check)
  ```js
    if(man.Pu>0){
      if(D.comp&&!D.comp.blocked){C.phiPn=D.comp.phiPn;C.dcrP=man.Pu/C.phiPn;}
      else C.compBlocked=(D.comp&&D.comp.blocked)||'no compression capacity';
    }
  ...
    const ry=C.dcrMy||0,rp=C.dcrP||0;
  ```
  batch: `if(Pu0<0)R.notes.push('Pᵤ = '+fmt(Pu0,3)+' is tension; taken as zero for the compression check. Tensile yielding and rupture (Chapter D) are not implemented in this tool.');` and `const rx=R.dcrMx||0,ry=R.dcrMy||0,rp=R.dcrP||0;`
- **After:**
  ```js
  /* ---------- axial tension, Chapter D ----------
     \u00A7D2: phi_t P_n = min(0.90 F_y A_g (D2-1), 0.75 F_u A_e (D2-2)), A_e = U A_n (D3-1).
     A_n and U are the end connection's (inputs S.design.ten.An / .U). Blank -> A_n = A_g and U = 1.0
     (no holes; every element connected, Table D3.1 case 1); the user is warned when either is assumed. */
  function tensionStrength(p,An,U){
    const Ag=p.A,Fy=p.mat.Fy,Fu=p.mat.Fu;
    const AnDef=!(An>0),UDef=!(U>0);
    const An2=AnDef?Ag:Math.min(An,Ag),U2=UDef?1:Math.min(U,1);
    const Ae=U2*An2,Pny=Fy*Ag,Pnr=Fu*Ae,phiY=0.90*Pny,phiR=0.75*Pnr;
    return{Ag,An:An2,U:U2,Ae,Fy,Fu,Pny,Pnr,phiY,phiR,phiPn:Math.min(phiY,phiR),rupture:phiR<phiY,
      AnDef,UDef,AnCapped:!AnDef&&An>Ag,UCapped:!UDef&&U>1};
  }
  ```
  `designAll`:
  ```js
      }else if(man.Pu<0){   /* axial tension: \u00A7D2, and \u00A7H1.2 through the same interaction equations */
        if(!D.ten)D.ten=tensionStrength(p,dsn.ten&&dsn.ten.An,dsn.ten&&dsn.ten.U);
        C.tens=D.ten;C.phiPt=D.ten.phiPn;C.dcrPt=Math.abs(man.Pu)/C.phiPt;
      }
  ```
  `memberDesignAll`:
  ```js
      }else if((r.Pu||0)<0){   /* axial tension: \u00A7D2 and \u00A7H1.2 */
        if(!D.ten)D.ten=tensionStrength(p,dsn.ten&&dsn.ten.An,dsn.ten&&dsn.ten.U);
        C.tens=D.ten;C.phiPt=D.ten.phiPn;C.dcrPt=Math.abs(r.Pu)/C.phiPt;
      }
  ```
  `buildDesignChecks`:
  ```js
    const ptGov=gv(c=>c.dcrPt!=null?{d:c.dcrPt,c}:null);
    if(ptGov)D.checks.push({label:'Tension',ref:ptGov.c.tens.rupture?'D2(b)':'D2(a)',dcr:ptGov.d,combo:ptGov.c.name,tab:'tabComp',
      dem:Math.abs(ptGov.c.man.Pu),cap:ptGov.c.phiPt,unit:'kip',capSym:'\u03C6\u209CP\u2099',
      detail:ptGov.c.tens.rupture?'rupture, A\u2091 = UA\u2099':'yielding, A\u1D4D'});
  ```
  ```js
    const tenC=D.perCombo.filter(c=>c.dcrPt!=null);
    if(tenC.length){const t=tenC[0].tens,dflt=[];
      if(t.AnDef)dflt.push('A\u2099 = A\u1D4D');if(t.UDef)dflt.push('U = 1.0');
      D.warns.push('Axial TENSION (P\u1D64 < 0) is entered for: '+tenC.map(c=>c.name).join(', ')+'. It is checked for tensile yielding and rupture (\u00A7D2) with A\u2099 = '+fmt(t.An,2)+' in\u00B2 and U = '+fmt(t.U,2)+
        (dflt.length?' \u2014 '+dflt.join(' and ')+' ASSUMED because the input is blank (no holes, every element connected); enter the net area and the shear-lag factor of the end connection (\u00A7D3, Table D3.1) under Compression Effective Lengths':'')+
        (t.AnCapped?'; the entered A\u2099 exceeds A\u1D4D and was limited to A\u1D4D':'')+(t.UCapped?'; the entered U exceeds 1.0 and was limited to 1.0':'')+
        '. Block shear (\u00A7J4.3) and the connection are not checked. The \u00A7H1.2 interaction uses P\u1D9C = \u03C6\u209CP\u2099 without the optional C\u1D47 increase (conservative).'+
        (D.perCombo.some(c=>c.h33)?' (The \u00A7H3.3 stress sum includes |P\u1D64|/A.)':''));}
    const bxImp=ty=>!D.member&&(S.loads||[]).some(ld=>!ld.off&&ld.bx&&ld.bx.ch==='buildingLoads'&&ld.bx.type===ty);
    if(bxImp('W'))D.warns.push('Wind imported from the ASCE 7-16 hand-off is the MWFRS pressure. If this member is a component (a purlin, a girt, or any member loaded directly by the cladding), use the components and cladding pressures of ASCE 7-16 Ch. 30, which are usually higher and are not in the hand-off.');
    if(bxImp('S'))D.warns.push('Snow imported from the ASCE 7-16 hand-off is the balanced roof snow only. Unbalanced snow and snow drifts (ASCE 7-16 Sec. 7.6 to 7.8) are not included; add them where this beam lies in an unbalanced or drift zone.');
    const h33B=D.perCombo.filter(c=>c.h33&&c.h33.dcrB!=null);
    if(h33B.length){const c=h33B.reduce((m,q)=>q.h33.dcrB>m.h33.dcrB?q:m,h33B[0]);
      D.warns.push('\u00A7H3.3(c) open-section torsion, buckling: a Chapter E/F buckling stress is below F\u1D67 for '+h33B.map(q=>q.name).join(', ')+', so the normal stresses at the critical station are also checked against buckling: f\u2090/(\u03C6F\u1D9C\u02B3,E) + (f\u1D47\u2093 + f\u1D47\u1D67 + \u03C3\u1D42)/(\u03C6F\u1D9C\u02B3,F) \u2264 1.0, with F\u1D9C\u02B3,F = M\u2099/S\u2093 of the governing major-axis flexure check and F\u1D9C\u02B3,E = P\u2099/A\u1D4D. Worst: '+c.name+', ratio = '+fmt(c.h33.dcrB,3)+'. This is a conservative reading of \u00A7H3.3(c); a DG 9 interaction may be used instead by hand.');}
  ```
  (The last lines of this block are SW3's warnings and the SW1 note.)
  `batchCheckRow`:
  ```js
    if(Pu0<0){   /* axial tension: \u00A7D2 and the \u00A7H1.2 interaction */
      R.ten=tensionStrength(p,num(row.tAn),num(row.tU));R.dcrPt=-Pu0/R.ten.phiPn;
      const dflt=[];if(R.ten.AnDef)dflt.push('A\u2099 = A\u1D4D');if(R.ten.UDef)dflt.push('U = 1.0');
      R.notes.push('P\u1D64 = '+fmt(Pu0,3)+' is tension (taken as zero for the compression check): \u00A7D2 \u03C6\u209CP\u2099 = '+fmt(R.ten.phiPn,2)+' kip ('+(R.ten.rupture?'rupture, A\u2091 = UA\u2099 = '+fmt(R.ten.Ae,2)+' in\u00B2':'yielding')+'), DCR = '+fmt(R.dcrPt,3)+
        (dflt.length?'; '+dflt.join(' and ')+' assumed (column blank)':'')+'. Block shear and the connection are not checked.');
    }
  ```
- **Check case (member mode):** W18X35 A992 (A_g = 10.3 in², F_y = 50, F_u = 65), L_b = 20 ft, C_b = 1. LC-1: P_u = −100 kip, M_ux = 30 kip-ft. LC-2: P_u = −300 kip, M_ux = 10, M_uy = 5 kip-ft.
  - A_n, U blank: φ_tP_n = min(0.90 × 50 × 10.3, 0.75 × 65 × 10.3) = min(463.5, 502.1) = **463.5 kip** (yielding).
    - LC-2: tension DCR 300/463.5 = **0.647**; P_r/P_c = 0.647 ≥ 0.2 → H1-1a = 0.647 + 8/9 (0.144 + 0.165) = **0.923**. Before: tension not checked, H1-1b = 0 + 0.144 + 0.165 = 0.310.
    - LC-1: 100/463.5 = 0.216 → H1-1a = 0.216 + 8/9 × 0.433 = **0.601** (before 0.433).
  - A_n = 6.5 in², U = 0.85: A_e = 5.525 in²; φ_tP_n = min(463.5, 0.75 × 65 × 5.525 = 269.3) = **269.3 kip** (rupture). LC-2: DCR 300/269.3 = **1.114 FAIL**; H1-1a = 1.114 + 8/9 × 0.309 = **1.389 FAIL**.
  - Beam mode, default beam (W18X50, A_g = 14.7 in²) with P_u = −40 kip entered on 1.2D + 1.6L: φ_tP_n = 661.5 kip, DCR 0.060; H1-1b = 0.060/2 + 0.116 = **0.146** (before 0.116).
  - HSS8X8X1/2 A500C (A = 13.5 in²), P_u = −60 kip: φ_tP_n = min(607.5, 0.75 × 62 × 13.5 = 627.8) = 607.5 kip; DCR 0.099; H1-1b 0.071 → 0.120.
  - Batch, W12X26 (A_g = 7.65 in²), P_u = −100 kip, M_ux = 30 kip-ft, L_bx = 10 ft, columns blank: φ_tP_n = 344.25 kip, DCR 0.290, H1-1a = 0.290 + 8/9 × 0.263 = **0.524** (before: Mₓ 0.263 governing). With Tension An = 6.5, U = 0.85 and P_u = −300 kip: DCR **1.114**, H1-1a **1.192 FAIL** (before PASS, 0.088).
- **MORE conservative.** Results change only where a negative P_u is entered.
- **Saved data:** new optional field `S.design.ten = {An, U}` (both null by default; `mergeState` fills it for old projects, which therefore load unchanged and give A_n = A_g, U = 1.0 when they contain a tension). New optional batch row fields `tAn`, `tU`. No storage key changed.
- **Other copies of this code:** none.

### SW3 (SBD-C1). Building-load import: Lr combinations, C&C and drift warnings   [calc change on import] [more conservative]
- **Where:**
  - New function `lrCombosFor(lc)` after `defaultCombos`.
  - "Preset: ASCE 7 LRFD basics" button (anchor `pres.addEventListener('click',()=>{S.combos=defaultCombos();`): also adds the Lr combinations when the project has a case `LR`.
  - Building-load receiver IIFE (`window.bxBld`): `defaults` (`lrCombos:true`; Lr ticked by default when non-zero), `plan` (anchor `var lrAdd=(t==='Lr'`), `apply` (anchor `r.lrCombos.forEach(function(c){ S.combos.push(c); });`), the dialog (a new warn box "Not in this hand-off: components and cladding …" and a checkbox `bxBldLrC` under the load table; `read()` reads it).
  - `buildDesignChecks`: two new warnings when imported loads are present (anchor `const bxImp=ty=>`).
- **Problem:** (1) An imported Lr created case LR with no factor in any combination, and the Lr row was unticked by default because the case was unused, so roof live load had no effect unless the user added combinations by hand. (2) The hand-off carries MWFRS wind and balanced snow only; C&C pressures (which usually govern purlins and girts) and drift/unbalanced snow were mentioned only in passing.
- **Decision:** on import, if no active combination includes the target case, add the ASCE 7-16 §2.3.1 combinations with Lr (option, ticked by default):
  1.2D + 1.6L + 0.5Lr; 1.2D + 1.6Lr + 1.0L; 1.2D + 1.6Lr + 0.5W (only if a WL case exists); 1.2D + 1.0W + 1.0L + 0.5Lr. L is taken at 1.0 (the 0.5L exception is not used, as in the tool's existing default set). The import summary lists the combinations before Import is pressed. Existing combinations are never changed.
- **Governing provision:** ASCE 7-16 §2.3.1, combinations 2, 3 and 4; Ch. 30 (C&C); §7.6–7.8 (unbalanced snow, drifts, projections).
- **Before:**
  ```js
      o.types[t]={on: isNum(v) && v!==0 && !dbl && caseUsed(cs), lc:cs};
  ...
      if(caseExists(lc) && !caseUsed(lc)) r.warn.push('No active strength combination includes case '+lc+'; ...');
      if(!caseExists(lc)) r.warn.push('Case '+lc+' will be created. No combination includes it yet: ...');
  ```
- **After:**
  ```js
  /* ASCE 7-16 \u00A72.3.1 strength combinations with roof live load Lr (case lc): combination 2 with 0.5Lr,
     combination 3 with 1.6Lr and (L or 0.5W), combination 4 with 0.5Lr. Factors are only given for cases that exist
     (lc itself always). L at 1.0 (the 0.5L exception of \u00A72.3.1 is not taken). Used by the building-load import and
     by the "ASCE 7 LRFD basics" preset when the project has an LR case. */
  function lrCombosFor(lc){
    const has=id=>id===lc||S.cases.some(c=>c.id===id);
    const mk=(id,f)=>{const g={};Object.keys(f).forEach(k=>{if(has(k))g[k]=f[k];});
      let id2=id,n=2;while(S.combos.some(c=>c.id===id2))id2=id+'_'+(n++);
      return{id:id2,f:g,on:true,stage:'final'};};
    const o=[],add=(id,f)=>{const c=mk(id,f);S.combos.push(c);o.push(c);};
    /* ids are made unique against S.combos as they are added; the caller decides whether to keep them */
    add('cLr2',{DL:1.2,LL:1.6,[lc]:0.5});
    add('cLr3',{DL:1.2,[lc]:1.6,LL:1.0});
    if(has('WL'))add('cLr3W',{DL:1.2,[lc]:1.6,WL:0.5});
    add('cLr4',{DL:1.2,WL:1.0,LL:1.0,[lc]:0.5});
    S.combos.splice(S.combos.length-o.length,o.length);
    return o;
  }
  ```
  ```js
        var lrAdd=(t==='Lr' && o.lrCombos && !caseUsed(lc));
        if(lrAdd){ r.lrCombos=lrCombosFor(lc);
          r.warn.push((caseExists(lc)?'':'Case '+lc+' will be created. ')+r.lrCombos.length+' ASCE 7-16 Sec. 2.3.1 strength combinations with '+lc+' will be added: '+r.lrCombos.map(function(c){ return Object.keys(c.f).map(function(k){ return fmtF(c.f[k])+k; }).join(' + '); }).join('; ')+'. Review them in Load Cases & Combinations.'); }
        else if(caseExists(lc) && !caseUsed(lc)) r.warn.push('No active strength combination includes case '+lc+'; the imported '+t+' load has no effect on strength until you add a factor for '+lc+'.');
        else if(!caseExists(lc)) r.warn.push('Case '+lc+' will be created. No combination includes it yet: add its factors (e.g. ASCE 7-16 Sec. 2.3.1: 1.6(Lr or S or R) in combination 3, 0.5(Lr or S or R) in 2 and 4) or the load has no effect.');
  ```
  `apply`: `r.lrCombos.forEach(function(c){ S.combos.push(c); });` after the new cases are pushed. Warnings in `buildDesignChecks`:
  ```js
    const bxImp=ty=>!D.member&&(S.loads||[]).some(ld=>!ld.off&&ld.bx&&ld.bx.ch==='buildingLoads'&&ld.bx.type===ty);
    if(bxImp('W'))D.warns.push('Wind imported from the ASCE 7-16 hand-off is the MWFRS pressure. If this member is a component (a purlin, a girt, or any member loaded directly by the cladding), use the components and cladding pressures of ASCE 7-16 Ch. 30, which are usually higher and are not in the hand-off.');
    if(bxImp('S'))D.warns.push('Snow imported from the ASCE 7-16 hand-off is the balanced roof snow only. Unbalanced snow and snow drifts (ASCE 7-16 Sec. 7.6 to 7.8) are not included; add them where this beam lies in an unbalanced or drift zone.');
  ```
- **Check case:** default project (W18X50, one 20 ft simple span, trib DL 15 psf and LL 40 psf on TW = 10 ft, self-weight 50 plf), hand-off with Lr = 20 psf only, imported with TW = 8 ft → w_Lr = 20 × 8/1000 = 0.160 klf. w_D = 0.200, w_L = 0.400 klf.
  - Before (Lr ticked by hand): case LR has no factor; governing 1.2D + 1.6L: w_u = 0.24 + 0.64 = 0.880 klf, M_u = 0.88 × 20²/8 = **44.0 kip-ft**, flexure DCR 44.0/378.75 = **0.1162**.
  - After: 1.2D + 1.6L + 0.5Lr: w_u = 0.88 + 0.08 = 0.960 klf, M_u = **48.0 kip-ft**, DCR **0.1267** (governs). 1.2D + 1.6Lr + 1.0L: 0.24 + 0.256 + 0.40 = 0.896 klf, 44.8 kip-ft. 1.2D + 1.6Lr + 0.5W: 24.8 kip-ft. 1.2D + 1.0W + 1.0L + 0.5Lr: 36.0 kip-ft (W = 0). The tool gives the same values.
- **MORE conservative** (roof live load now counted). No change to projects that do not import Lr, or whose LR case is already in a combination.
- **Saved data / hand-off:** no format change. The added combinations are ordinary entries of `S.combos`. The hand-off schema and the adoption key are unchanged.
- **Other copies of this code:** none.

### SW4 (SBD-O6). Open-section torque: option to enter it per load case   [calc change, option] [neutral; default unchanged]
- **Where:** live `openTorsionFor` (the second definition, ≈ line 9390) and new functions `torByCase`, `torScale` after it; `designAll` passes `kT:torScale(D.torOpen,cb.id)` to `h33Check` (SW1 snippet shows `kT`); `torsionInputs` (new "Torque entered as" select, key `torBasis`, and a per-case table, keys `torTc<case>`); torsion tab note (anchor `Torque entered per load case. Solved for the largest`) and per-combination T_u line; Excel torsion block.
- **Problem:** one torque was applied unchanged to every strength combination (1.4D, 0.9D + W, …). The input label did not say whether it is factored.
- **Decision:** new option `S.design.tor.basis`:
  - blank / `'factored'` (default, and every existing project): the entered T is a **factored** torque used in every combination, as before. The label now says "Factored torque T_u … used unchanged in every combination".
  - `'case'` (beam mode only): unfactored torques per load case `S.design.tor.Tc = {DL:…, LL:…}`; each combination uses T_u = Σγ_iT_i. The DG 9 solution is linear in T, so it is solved once for the largest |T_u| and each combination scales the torsional stresses by |T_u|/T_ref (`h33Check` `kT`). Member mode keeps the single factored torque (its cases are already factored).
  - I kept the old behaviour as the default so saved projects do not change; with the default the user must enter the governing factored torque, which is what the new label says.
- **Governing provision:** ASCE 7-16 §2.3.1 (load factors apply to the torque of each load type, as to every other load effect); AISC 360-16 §H3.3; DG 9.
- **Before:**
  ```js
    return torsionOpen(A.sect,{L,caseId:cfg.caseId,T:cfg.T||0,pos:cfg.pos});
  ```
- **After:**
  ```js
    const bc=torByCase(A,cfg);
    const r=torsionOpen(A.sect,{L,caseId:cfg.caseId,T:bc?bc.Tref:(cfg.T||0),pos:cfg.pos});
    if(bc&&r&&!r.blocked)r.byCase=bc;
    return r;
  }
  /* Torque entered per load case (beam mode, S.design.tor.basis = 'case'): each combination's factored torque is
     T_u = sum(gamma_i T_i) with its own load factors. The torsion solution is linear in T, so it is solved once for the
     largest |T_u| (Tref) and each combination scales the torsional stresses by |T_u|/Tref. Default basis (blank or
     'factored'): the entered T is a factored torque used unchanged in every combination, as before. */
  function torByCase(A,cfg){
    if(!cfg||cfg.basis!=='case'||isMember()||!A||!A.combos)return null;
    const Tc=cfg.Tc||{},Tu={};let Tref=0,refId=null;
    A.combos.forEach(cb=>{
      let t=0;S.cases.forEach(cs=>{t+=(cb.f[cs.id]||0)*(+Tc[cs.id]||0);});
      Tu[cb.id]=t;if(Math.abs(t)>Tref){Tref=Math.abs(t);refId=cb.id;}
    });
    return{Tu,Tref,refId,Tc};
  }
  function torScale(tor,id){
    const bc=tor&&tor.byCase;if(!bc)return 1;
    return bc.Tref>0?Math.abs(bc.Tu[id]||0)/bc.Tref:0;
  }
  ```
- **Check case:** W18X35 beam, 20 ft, L_b,top = 20 ft, `conc_pp` at midspan; per case T_DL = 1.0, T_LL = 1.5 kip-ft.
  - 1.2D + 1.6L + 0.5S: T_u = 1.2 + 2.4 = 3.6 kip-ft = T_ref, k = 1. Same H3.3 results as the factored option with T = 3.6 (DCR 3.006, σ_w = 34.38 ksi).
  - 1.4D: T_u = 1.4, k = 0.389, σ_w = 13.37 ksi; 0.9D + 1.0W: T_u = 0.9, k = 0.25, σ_w = 8.60 ksi.
  - With the factored option and T = 3.6 every combination uses σ_w = 34.38 ksi.
- **Neutral:** the default reproduces the old results exactly (checked: every regression scenario identical except for the SW1/SW2 changes and the label text).
- **Saved data:** new optional fields `S.design.tor.basis` and `S.design.tor.Tc`; absent in old projects → old behaviour.
- **Other copies of this code:** the dead first `openTorsionFor` (≈ line 5782) is overridden by the live one and was not changed (O4).

### SW5 (SBD-O2). Batch mode has the §H3.3(c) check   [resolved by SW1]
Batch rows with an open-section torsion case now run the same buckling check through `h33Check` (F_cr,F from the row's bare-steel φM_n at L_bx and C_b; F_cr,E from the row's φP_n when P_u > 0), with a row note when it applies. No separate warning needed.

### Sweep decisions (no code change)
- **SBD-O5 (calculated-C_b window clipped to the moment-sign region): kept.** Confirmed in `regionCheck` (anchor `const wLen=Math.min(regLen,LbFt);`): with calculated C_b the L_b window is taken inside each moment-sign region. The inventory rates this conservative as it stands, and the default C_b mode is "unity" (C_b = 1). Inventory default "leave"; no change.
- **SBD-C2 (reaction hand-off has no pattern loading): kept, documented.** The sender sends each case as loaded; the dialog and HANDOFF note already say pattern cases must be marked "other". No change.
- **SBD-O4 (duplicate function definitions): kept.** Every edit in this PR was made in the live (last) definition or in a function defined once; checked by name for `openTorsionFor`, `buildTorsTab`, `buildCompTab`, `designAll`, `memberDesignAll`, `buildDesignChecks`, `batchCheckRow`. A clean-up would be its own PR.
- **SBD-O7 (AUDIT.md storage-key inventory lacks `sbd_inputTab_v1`): not in this PR.** AUDIT.md is a repository document, not this tool; tracked as X-DOC1.
- **SBD-O12 (batch template has no w_r / s_r columns): kept.** Batch PARA rows count no rib concrete (conservative) and warn. Add the columns only if batch PARA rows are needed.

### Needs engineer
- **Q1 (SW1).** Is the per-stress §H3.3(c) form acceptable: f_a/(φF_cr,E) + (f_bx + f_by + σ_w)/(φF_cr,F) ≤ 1.0, F_cr,F = M_n/S_x, F_cr,E = P_n/A_g? Recommendation: keep it. It is conservative (f_by and σ_w are divided by the LTB stress). A DG 9 style interaction that puts σ_w with the minor-axis capacity would be less conservative.
- **Q2 (SW2).** Blank A_n and U default to A_g and 1.0 with a warning. Recommendation: keep (a blank cannot be "unknown" without blocking the check; the warning is shown on the dashboard, the Compression tab and in Excel). Alternative: block the tension check until A_n and U are entered.
- **Q3 (found in SW3, not changed).** The default combination set (`defaultCombos`) has 1.2D + 1.0L + 1.6S but not the other half of ASCE 7-16 combination 3, 1.2D + 1.6S + 0.5W. With downward roof wind and little live load, that combination can govern. Recommendation: add it to the preset (more conservative); it changes results of projects that reset to the preset, so I left it for your decision.

### Remaining open items
- None of the section-13 items remain open apart from Q1–Q3 (decisions) and O4/O7/O12 (left on purpose, above).

### Verification (SW1–SW5)
- `node --check` on all 5 inline scripts.
- Headless Chromium (Playwright), origin/main against the branch, 13 scenarios: default beam; 2-span pin–pin–fix beam with snow and wind; beam with open-section torsion (top flange braced at 20 ft, and continuously braced); beam with tension and with compression on 1.2D + 1.6L; member mode F4 and F5 cases; member with compression and torsion; member tension (A_n/U blank and entered); HSS member in tension with torsion; batch (the template's three examples plus a long-torsion row and two tension rows).
  - Every tab's text, the input panel, the dashboard checks and warnings were compared. All differences are the ones listed in SW1–SW4 (H3.3(c) DCRs and notes; the Tension check, Chapter D sections and H1.2 interaction values; "Applied factored torque" wording). Default beam, 2-span beam, braced-torsion beam, compression beam: all results identical; only the torsion wording differs.
  - Saved state: identical except the new optional `design.ten` = {An:null, U:null}. Old projects (main's state) load and give the same results apart from the intended changes. localStorage keys: only `sbd_autosave_v1` (plus the existing hand-off keys).
  - Member-reaction hand-off payload (`bxMr.build`) identical for the default and 2-span projects.
  - Building-load import (`bxBld.check/defaults/plan/apply`) with a payload Lr = 20, S = 30, W uplift: branch adds the four Lr combinations and shows both new warnings; main adds none.
  - Torque per case: the per-case result for 1.2D + 1.6L + 0.5S equals the factored option with T = 3.6 kip-ft (DCR 3.006 both).
  - Excel export (ExcelJS 4.4.0 served locally): calc workbooks for the F4 case, the tension case, the torque-per-case beam and the default beam, and the batch workbook, compared cell by cell. Default beam identical; the others differ only by the new rows and values above.
  - Validation tab text identical (all benchmarks pass). No console errors.
- Screenshots (looked at): import dialog, torque-per-case inputs and torsion tab, H3.3(c) block, Chapter D section and inputs, in `scratchpad/followups/sbdsw/`.

## 2026-10-12 — PR: claude/steelbeam-q3 (PR #154: https://github.com/mlococo88/All-Structural/pull/154)
Engineer's decision 2026-10-12 on Q3 of the sweep (closes O14).

### Q3. Default combination set gets 1.2D + 1.6S + 0.5W   [calc change] [more conservative]
- **Where:** `defaultCombos` (anchor `{id:'c2S', f:{DL:1.2,LL:1.0,SL:1.6}, on:true, stage:'final'},`), and the "Preset: ASCE 7 LRFD basics" button in `rebuildInputs` (anchor `pres.addEventListener('click',()=>{S.combos=defaultCombos();`).
- **Problem:** ASCE 7-16 §2.3.1 combination 3 is 1.2D + 1.6(Lr or S or R) + (L or 0.5W). The default set had only the "L" half for snow (1.2D + 1.0L + 1.6S). With downward roof wind and little live load, the "0.5W" half governs.
- **Governing provision:** ASCE 7-16 §2.3.1, combination 3.
- **Before:**
  ```js
    {id:'c2S', f:{DL:1.2,LL:1.0,SL:1.6}, on:true, stage:'final'},
    {id:'c2W', f:{DL:1.2,LL:1.0,SL:0.5,WL:1.0}, on:true, stage:'final'},
  ...
      pres.addEventListener('click',()=>{S.combos=defaultCombos();
        if(S.cases.some(c=>c.id==='LR'))lrCombosFor('LR').forEach(c=>S.combos.push(c));   /* roof live load, ASCE 7-16 \u00A72.3.1 */
  ```
- **After:**
  ```js
    {id:'c2S', f:{DL:1.2,LL:1.0,SL:1.6}, on:true, stage:'final'},
    {id:'c3SW',f:{DL:1.2,SL:1.6,WL:0.5}, on:true, stage:'final'},   /* ASCE 7-16 \u00A72.3.1 combination 3, (L or 0.5W) with 0.5W */
    {id:'c2W', f:{DL:1.2,LL:1.0,SL:0.5,WL:1.0}, on:true, stage:'final'},
  ...
      pres.addEventListener('click',()=>{S.combos=defaultCombos();
        if(!(S.cases.some(c=>c.id==='SL')&&S.cases.some(c=>c.id==='WL')))S.combos=S.combos.filter(c=>c.id!=='c3SW');   /* 1.2D + 1.6S + 0.5W only when both cases exist */
        if(S.cases.some(c=>c.id==='LR'))lrCombosFor('LR').forEach(c=>S.combos.push(c));   /* roof live load, ASCE 7-16 \u00A72.3.1 */
  ```
- **Saved projects:** not modified. `mergeState` replaces arrays wholesale, so a saved project keeps its own `combos` list; the new combination appears only in new projects and when the user presses the preset button (and only if cases SL and WL both exist).
- **Check case:** default W18X50, one 20 ft simple span, trib width 10 ft, self-weight on; DL 15 psf, LL 0, SL 30 psf, WL +20 psf (downward). w_D = 0.150 + 0.050 = 0.200, w_S = 0.300, w_W = 0.200 klf.
  - Before (new project or preset): governing 1.2D + 1.0L + 1.6S: w_u = 0.24 + 0 + 0.48 = 0.720 klf, M_u = 0.72 × 20²/8 = **36.0 kip-ft**, flexure DCR 36.0/378.75 = **0.0950**.
  - After: 1.2D + 1.6S + 0.5W: w_u = 0.24 + 0.48 + 0.10 = 0.820 klf, M_u = **41.0 kip-ft**, DCR **0.1083** (governs).
  - The same loads in a project saved before the change (five combinations): 36.0 kip-ft, unchanged.
  - Default project (LL 40, SL 0, WL 0): the new combination gives 12.0 kip-ft; governing result unchanged (44.0 kip-ft, 1.2D + 1.6L + 0.5S).
- **How verified:** `node --check` on all inline scripts. Headless Chromium, origin/main against the branch: new default project and new roof project (above), a saved project with the old five-combination list (every tab's text and saved state identical), and the preset button with SL/WL present (adds `c3SW`) and with WL removed (does not). Validation tab identical. No console errors.
- **Other copies of this code:** none.

## Open items (not changed)
- O1. **Resolved 2026-10-12 by SW1** (checked as f_a/(φF_cr,E) + (f_bx + f_by + σ_w)/(φF_cr,F) ≤ 1.0; method to confirm, Q1). **H3.3(c) buckling limit state** is not implemented, only warned (F5). Decide on the method (e.g. f_bx + σ_w ≤ φF_cr with F_cr = M_n/S_x from Chapter F, or a DG 9 interaction) before coding it as a check.
- O2. **Resolved 2026-10-12 by SW1/SW5** (batch runs the same check). **Batch mode** has no H3.3 buckling warning and keeps its existing tension note. Decide whether to add a matching batch note.
- O3. **Resolved 2026-10-12 by SW2** (A_n and U inputs, blank = A_g and 1.0; batch columns Tension An / Tension U). **Axial tension (Chapter D / §H1.2)** is not implemented; it needs gross and net area, shear lag U, and the H1.2 interaction. Decide whether to add inputs for A_n and U.
- O4. **Duplicate function definitions** (`TABS` ×4, `renderTab`, `buildSummaryTab`, `shearMajor`, `compositeFor`, `constructionStage`, `buildMxTab`, `buildServiceTab`, `memberDefl`, `openTorsionFor`, `regPlot`, `xsecBlock`, `classFlexBlock`, …). Only the last definition runs. **Not cleaned up**, per instruction. F2 also updated the label in the dead earlier `classFlexBlock` (≈ line 3136) so the two copies do not disagree.
- O5. **Kept 2026-10-12** (sweep decision, conservative as it stands). Calculated-C_b window clipped to the moment-sign region (lines ≈ 1817–1829). Not in scope; the default C_b = 1 is conservative.
- O6. **Resolved 2026-10-12 by SW4** (option: torque per load case, factored by each combination; default unchanged). The open-section torque is a single value applied to every strength combination (not scaled per combination). Not in scope.
- O7. **New localStorage key `sbd_inputTab_v1`** (T1, active input tab). The storage-key column of AUDIT.md still lists only `sbd_autosave_v1` and `sbd_projects_v1`; it was not edited in this PR (one tool per PR). Add the key to AUDIT.md in a later housekeeping PR.
- O8. **Resolved 2026-10-09 by A1** (engineer's decision: perpendicular → 0 %, parallel → w_r/s_r with a new s_r input). **Rib concrete counted in A_c (defaults 0.50 perpendicular, 1.00 parallel).** Found while drawing D1; **not changed** (calculation). `slabArea` uses A_c = b_eff (t + fill·h_r). With parallel ribs and fill 1.00 this is the full b_eff × h_r rectangle, including the voids between the ribs (about half of it for w_r = 6 in at a 12 in rib spacing). My reading of AISC 360-16 §I3.2c is that concrete below the top of the deck is neglected in A_c for ribs perpendicular to the beam, and included for ribs parallel to the beam, where it is the rib concrete, not the voids. If so, both defaults can overstate A_c, and so C = 0.85f′_c A_c, when concrete crushing governs (the manual says the input only changes the answer then). Please confirm the provision and decide on the defaults; a parallel default of w_r / rib spacing would need a rib-spacing input.
- O9. **Resolved 2026-10-09 by A2** (studs are welded to the flange). **Stud base and the §I3.2c cover check with a haunch.** The cover check takes cover = Y_con − haunch − L_s, i.e. the stud starts at the top of the haunch; D1 draws it that way. If studs are welded to the flange through the haunch, the cover is over-estimated by the haunch depth. Not changed; confirm which is intended.
- O10. **Resolved 2026-10-09 by A1** (s_r is now an input; drawings use it). **Rib spacing is not an input.** The D1 drawings use an illustrative spacing max(6 in, 2w_r), labelled as such. Add an input only if the drawings need to show the real deck profile.
- O11. **Resolved 2026-10-09 by R1** (block computed through the rib concrete). **Compression block in the ribs with parallel deck.** When a > t (C reaches into the ribs), the tool keeps a uniform-width block of depth a = C/(0.85f′_c b_eff) and d₁ = Y_con − a/2, and warns "verify by hand". With parallel ribs the true block under the slab is only the rib width, so its centroid is lower. In A1 case (b), the true centroid is 3.19 in below the slab top, not 3.00 in, so d₁ = 4.31 in rather than 4.50 in and M_n is about 0.7 % high. Pre-existing; not changed. Decide whether to compute the block through the ribs.
- O12. **Kept 2026-10-12** (sweep decision: add only if batch PARA rows need rib concrete). **Batch template has no rib width or rib spacing columns.** After A1, batch PERP rows count no rib concrete (§I3.2c) and PARA rows count none either, with a warning. Add `w_r` / `s_r` columns only if batch PARA rows need the rib concrete.
- O13. **Resolved 2026-10-10 by E3** (L_v measured to the point of zero shear within the span; support jumps excluded). **Round HSS / pipe shear length L_v at an interior support** (found while checking E2). The G5 L_v is the distance from the V_u station to the nearest entry in the "V = 0" list. That list includes the sign change across the shear jump at a support, so when V_u is at an interior support, L_v is about 0. Before E2 the jump crossing was interpolated a grid step away, giving L_v ≈ 0.08 ft and F_cr = 0.6F_y. With E2 it lands on the support, L_v can be exactly 0, and `shearMajor` treats 0 as "no zero-shear point" (`LvIn||1e9`): the derivation then shows L_v ≈ 83 000 000 ft and F_cr = max(G5-2b, ~0) ≤ 0.6F_y. For standard pipes and most round HSS (D/t below about 90) G5-2b still exceeds 0.6F_y, so V_n does not change (checked: Pipe8XS and Pipe12STD on 2 × 20 ft spans, F_cr = 21 ksi before and after). For very slender rounds it is lower, which is conservative. Both the old and the new L_v are artefacts. The intended L_v is the distance to the zero-shear point within the span (12.5 ft from the interior support of a 2 × 20 ft UDL beam). Decide whether to exclude support-jump crossings from the L_v search.
- O14. **Resolved 2026-10-12 by Q3** (added to the default set and the preset when S and W cases exist). **New 2026-10-12 (Q3 of the sweep).** `defaultCombos` has 1.2D + 1.0L + 1.6S but not 1.2D + 1.6S + 0.5W (the other half of ASCE 7-16 §2.3.1 combination 3). Not changed; engineer to decide.
- C1 open items (C&C, drift, Lr): **resolved 2026-10-12 by SW3** (Lr combinations added on import; C&C and drift warned in the dialog and on the dashboard). C2 (pattern loading in the reaction hand-off): kept, documented.

## 2026-10-18 — PR: claude/steelbeam-d11-report (PR #287: https://github.com/mlococo88/All-Structural/pull/287)

### D11: calculation-sheet report in the Gusset Plate Rating / ST-Girder format (Tier 1, display only)
- **Engineer request:** 2026-10-14 / 2026-10-18 (AUDIT.md D11). The tool already built its report from the tabs' own builders ("Stage 5", `buildPrintReport`), so this closes the gaps to the house format. The worked content of every section (symbolic → substituted → result) is the tab's own.
- **Where:** helper block before `async function buildPrintReport()`, anchor `/* D11 (2026-10-18): calculation-sheet report`. It holds `sbdEsc`, `sbdRefs`, `sbdPageCSS`, `sbdApplyPageCSS`, `sbdChkTab`, `sbdChkTarget`, `sbdLink`, `sbdWorkedIn`, `sbdGoto` (plus one document click listener), `sbdFmtDC`, `sbdReportDOM` and `sbdStaticPlots`, then `buildPrintReport` and a `beforeprint` / `afterprint` pair. To re-apply by hand, copy that block (down to the line `if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setupPrintUI)`) from this version. Print CSS: anchor `/* D11 calculation-sheet report (single beam / member report only` at the end of `PRINT_CSS`. Screen CSS: anchor `/* D11 links (CLAUDE.md section 6)` after `.hint{`.
- **Before** (`buildPrintReport`, main): a title box `.prTitle` (Project / Project no. (`f.num`) / Element (`f.elem`) / Designer / Client (`f.client`) / Checker / Date / Section) and a governing banner. Then one `.prSec` per ticked tab, with a running header `prRunHdr` and `h1` = tab name. The tab's cards were numbered 1, 2, 3 … per tab. There were no references, no contents and no result lines; `@page{margin:0.6in 0.55in}`; footer "name — `f.elem`".
  ```js
  mk2('Project',f.name,'Project no.',f.num);
  mk2('Element',f.elem,'Designer',f.by||'Mario Lococo');
  mk2('Client',f.client,'Checker',f.chk);
  ...
    sec.appendChild(prRunHdr(names[id]||id));
    sec.appendChild(el('h1',null,names[id]||id));
  ```
- **After:** `buildPrintReport` = `sbdReportDOM()` + the existing `rasterisePlots` + `markShortSections` + `sbdApplyPageCSS(true)`, then print as before:
  - **Cover** (own page): "Steel Beam Design" / "Steel Member Capacity Check", "AISC 360-16 (LRFD)", project, subject and a codes line. Title block: Project / **Project No.** / Computed by / Date / Checked by / **Checked date** / Subject / Task / Section. Then the hand-off source line, the member-mode banner and the governing banner (text unchanged).
  - **References** (`sbdRefs`, only what the tool cites):
    - AISC 360-16 (Table B4.1, Ch. D, E, F, G, H, I, §J10);
    - AISC Manual 15th Ed.;
    - `DBVER` (AISC Shapes Database v16.0);
    - AISC DG 9 when open-section torsion is on, and DG 3 when composite is on (both "edition: verify"; the tool states no edition);
    - ASCE/SEI 7-16 §2.3.1 (beam mode; "the user manual says to verify the edition");
    - IBC Table 1604.3 ("edition: verify");
    - the Validation benchmarks, when that section is printed.
  - **Numbered table of contents** with links (sections and subsections, two columns).
  - **Sections n** = the ticked tabs, in the existing order. **Subsections n.k** = the tab's cards (`.sec`); the tab's own card number is replaced by n.k. No content changed.
  - **Result lines** ("Results — n. <tab>") at the end of the section where the check is worked. There is one per `AN.design.checks` row: "<label>: D/C = x.xx (<ref>; <governing combination>; §n.k) PASS / FAIL / N/A".
    - D/C is the row's `dcr`, with 3 decimals where 2 would read 1.00.
    - PASS / FAIL uses the Summary rule (`dcr > 1.0001` fails). N/A rows print their reason.
    - The "Concentrated forces" row (HSS, N/A) goes to the Concentrated Forces section. The member-mode Deflection row (tab `tabSummary`) goes to Serviceability when that tab exists.
  - **Print:** `@page` letter, margins 0.95 / 0.6 / 0.7 / 0.6 in. Margin boxes come from `sbdPageCSS`, a `<style id="sbdPageCss">` that is filled only while printing:
    - top: "Project No: — / Description: <subject, else 'Steel beam <section>'>", "Computed By: <by, else Mario Lococo> / Checked By", "Date / Date (checked date)";
    - bottom: "<project> (Steel Beam Designer)" and "Page X of Y".

    This report no longer uses `prRunHdr`; the batch report still does.
- **No field added.** The tool has no project-number field. "Project No." prints `S.proj.num` if an older project carries one (the old report read the same key), else "—". Checked date uses the existing `S.proj.chkDate`. This is a decision for the engineer (below).
- **Print / Ctrl+P output changes (explicit):**
  - A cover page and a references + contents page are added.
  - Headings are numbered n / n.k, and result lines and "see §n.k" lines are added.
  - The running header is replaced by the margin boxes.
  - The title block labels are corrected (below).
  - Page counts: default project 36 → 40; 2-span 46 → 49; open-section torsion 43 → 48; composite 43 → 48; member mode 27 → 30; HSS 36 → 42.
  - **Ctrl+P / the browser's Print now prints the report.** It used to print a blank page (below).
  - The batch report (`printBatchRows`) is unchanged apart from the TeX fixes below.
- **Fixed along the way (display only):**
  1. **The title block read fields that do not exist.** `f.num`, `f.elem` and `f.client` always printed "—". `f.subject`, `f.task` and `f.chkDate` were never printed. The footer printed "name — " (`f.elem`). The report now prints the real fields (above).
  2. **Ctrl+P printed a blank page.** The print CSS hides `#app`, and `#printReport` existed only after the Print report button. `beforeprint` now builds the same report (`sbdReportDOM`) and draws the diagrams as static Plotly plots (`sbdStaticPlots`, no async image step); `afterprint` removes it. Batch mode keeps its own button.
  3. **Raw or red TeX in the tabs and the report.**
     - `\text{in^2}` was a KaTeX parse error and printed raw (r_ts², A_w in G2 / G4 / G6, A_e in E7). `\text{kip\cdot in}` printed "kip\cdotin" in red. Fixed in `texSafe` (anchor `function texSafe(src){`):
       ```js
       // before
       s=s.replace(/\\text\{([^{}]*)\}/g,(m,inner)=>{parts.push(inner);return '\u0001'+(parts.length-1)+'\u0001';});
       // after
       const TEX_SUP_INV={};Object.keys(TEX_SUP).forEach(k=>{TEX_SUP_INV[TEX_SUP[k]]=k;});
       function texTextFix(s){return s.replace(/\\cdot\s*/g,'\u00B7').replace(/\^\{?(\d+)\}?/g,(m,d)=>d.split('').map(c=>TEX_SUP_INV[c]).join(''));}
       ...
       s=s.replace(/\\text\{([^{}]*)\}/g,(m,inner)=>{parts.push(texTextFix(inner));return '\u0001'+(parts.length-1)+'\u0001';});
       ```
     - `subEq` printed "= =" when there is no substitution step (`0.7F_yS_x = 0.7(50)(88.90) == 3112`, λ limits, J10):
       ```js
       // before
       return sym+'='+expr+'='+subst+'=\\mathbf{'+val+'}'+(unit?('\\ \\text{'+unit+'}'):'');
       // after
       return sym+'='+expr+'='+(subst?subst+'=':'')+'\\mathbf{'+val+'}'+(unit?('\\ \\text{'+unit+'}'):'');
       ```
     - Plain-text variable lines that carried TeX:
       - `'29{,}000 ksi'` → `'29,000 ksi'` (Analysis, element stiffness);
       - `'\\sqrt{'+E+'/'+Fy+'}='+fmt(rt,3)` → `'\u221A('+E+'/'+Fy+') = '+fmt(rt,3)` (`classFlexBlock`);
       - `'Y_{con} \u2212 …'` → `'Ycon \u2212 …'` (`compositeFlexSections`);
       - `'\\text{ft}^3/\\text{in}^3'` → `'ft\u00B3/in\u00B3'` (`buildMemDeflSection`, same text);
       - eqBlock title `'Elastic neutral axis and I_LB'` → `'… I\u1D38\u1D2E'`.

     These also show on screen, because the tabs and the report use the same code.
- **Not changed:**
  - `computeAll`, `buildDesignChecks` and every check;
  - the print-section chooser and `S.print.secs`;
  - `rasterisePlots`, `printFig` and `markShortSections`;
  - the batch print path and the Excel export;
  - storage keys (`sbd_autosave_v1`, `sbd_projects_v1`, `sbd_inputTab_v1`), the saved / exported JSON and the `bridgeSuite.v1.*` hand-offs;
  - library tags.
- **Provision:** none. No formula, factor, unit, code reference used by a check, default or pass/fail logic changed.
- **Saved data:** no key or format change, and no field added. A "Worked in" click sets `S.ui.collapse[<card>] = false`, the same UI state that a click on the card header saves.
- **Check case** (default project: W18X50, 20 ft, 1.2D + 1.6L + 0.5S governing):
  - 40 pages. Sections: 1 Summary, 2 Schematic & Inputs, 3 Load Derivation, 4 Analysis Results, 5 Mₓ, 6 Mᵧ, 7 Vₓ, 8 Vᵧ, 9 Compression, 10 Torsion, 11 Concentrated Forces, 12 Interaction, 13 Serviceability, 14 Section Properties, 15 Validation.
  - Result lines:
    - "Flexure Mₓ: D/C = 0.12 (F2; 1.2DL + 1.6LL + 0.5SL; §5.5) PASS" (M_u = 44.0, φM_n = 378.75 kip·ft: 44.0/378.75 = 0.116);
    - "Shear Vₓ: D/C = 0.05 (G2.1(a); …; §7.3) PASS" (8.80/191.70);
    - "Interaction: D/C = 0.12 (H1-1b; …; §12.5) PASS";
    - "Deflection: D/C = 0.09 (L/240; 1.0DL + 1.0LL; §13.3) PASS" (0.093/1.000 in);
    - Mᵧ, Vᵧ, Compression, Torsion and J10 N/A, with their reasons.

    These are the same values as the Summary's Governing Results table.

### D11 links: quoted values link to the card where they are worked (CLAUDE.md §6) (Tier 1, display only)
- **Helpers** (D11 block):
  - `sbdWorkedIn(parent, [[tab, cardId, cardTitle, value], …])` adds "Worked in: <value> → <Tab> · <Card>". A link whose tab is not shown in the current mode is left out.
  - A click (`sbdGoto`) selects the tab, opens the card (`S.ui.collapse[card] = false`), scrolls the output panel to the card and flashes it. Only the panel scrolls, repeated once after the plots are drawn; the document stays locked.
  - In the report, `sbdReportDOM` rewrites each link to "<value>: see §n.k" (a PDF link). A target that is not printed reads "see the <Tab> tab (<card>; not in this printout)".
- **Lines added** (one `sbdWorkedIn` call each, marked `/* D11 links */`):
  1. Summary · Governing Results (`buildSummaryTab`, after the table): each check with a ratio → the card of its governing combination (`sbdChkTarget`: `mx_`, `vx_`, `my_`, `vy_`, `cp_` / `tn_`, `to_`, `it_`, `j1_`, `sv_<service id>`, `cpConstr`, `cpDefl`, `mdDefl`).
  2. Mₓ per combination (`buildMxTab`, after the governing DCR, beam mode): M_u → Analysis Results · Combination.
  3. Mₓ / Vₓ Self-Weight Contribution (member mode): ΔM / ΔV → Summary · Entered Demands & Self-Weight.
  4. Vₓ per combination (`buildVxTab`, beam mode): V_u → Analysis Results · Combination.
  5. Concentrated Forces per combination (`buildJ10Tab`, beam mode, when a support has a bearing length): support reactions → Analysis Results · Combination.
  6. Interaction per combination (`buildInterTab`, after "Component ratios"): P_c → Compression · Compressive Strength (or Axial Tension); M_rx/M_cx → Mₓ · Combination; M_cy → Mᵧ · Minor-Axis Flexural Strength. With Eq. H3-6, also V_r/V_c → Vₓ and T_r/T_c → Torsion.
  7. Torsion (open section) per combination, H3.3(c) block (`buildTorsTab`): F_cr,F (M_n) → Mₓ · Combination; F_cr,E (P_n) → Compression · Compressive Strength.
- **Batch report:** the same tab builders run there. `#printReport:not(.sbd-rpt) .wkLink{display:none}` keeps those lines out of it.
- **Check case** (default project, Summary): "Flexure Mₓ → Mₓ — Major Flexure · Combination 1.2DL + 1.6LL + 0.5SL" selects the Mₓ tab, opens card 5 of the tab and scrolls it under the tab bar. In the PDF the line reads "Flexure Mₓ: see §5.5 · Shear Vₓ: see §7.3 · Interaction: see §12.5 · Deflection: see §13.3".

### Verification (whole PR)
- `node tests/check-syntax.mjs "Steel Beam Design - AISC 15th.html"`: all scripts pass. There are no Steel Beam tests in `tests/`.
- `node tests/compare.mjs --tool page --file "Steel Beam Design - AISC 15th.html"`: page.storage is the same. page.text differs only by the added Summary "Worked in" line. Both sides have the same 3 console errors, the KaTeX 0.16.11 requests that the kit does not hold.
- Headless Chromium (Playwright), origin/main against the branch, with KaTeX 0.16.11 and plotly-basic 2.35.2 served locally (`npm pack`, outside the repo). Six projects:
  - the default project;
  - 2 × 20 ft continuous with L_b = 10 ft, manual P / M_uy / V_uy, a tension case and bearing lengths;
  - open-section torsion (DG 9, H3.3(c) active) with compression;
  - composite on;
  - member mode (two cases, J10, self-weight, deflection);
  - HSS8X8X1/2 with P, T and M_uy.

  Results:
  - `AN` (every computed value, functions dropped), the saved state and the localStorage keys are **identical** for all six.
  - Every tab's text is identical apart from the TeX fixes above and the added "Worked in" lines.
  - Report PDFs: every number of the main report is in the branch report (numeric-token count). The only "missing" tokens are the old per-tab card numbers 1–8 and "−0.0000" / "−0.1410", which were raw TeX and now print as math.
  - 0 KaTeX errors (main: 3–5 per project), no broken or duplicate anchors (112 internal links in the default report), and no console errors.
  - Batch report (two members): same page count; the token diff is the TeX fixes only.
  - Ctrl+P (beforeprint without the button): main prints 1 blank page; the branch prints 42 pages with the diagrams.
  - In-app links: a headless click test clicked every "Worked in" link of every tab in the six projects (161 clicks), with the target card collapsed first. Each click selected the tab, opened the card and put it under the tab bar, without scrolling the document.
- **Other copies:** none. The report helpers are specific to this tool.

### Open items (not changed; engineer to decide)
- **Project No.:** the tool has no project-number field (the header has Project, Subject and Task), so "Project No." prints "—". Should an optional `S.proj.num` field (absent until typed) be added, or should Task print there?
- **Interaction with composite action:** `C.inter` is formed before `applyCompositeToRegions`, so H1 uses the bare-steel flexure DCR. In the default composite project, Interaction is 0.116 while composite flexure is 0.054. This is conservative; please confirm it is intended.
- **Composite live-load deflection is 0.000** in the default composite project (live load from the tributary generator), while Service 1.0LL gives 0.062 in. The generator's live load does not seem to be counted as post-composite load; please check.
- **On-screen links of the Summary chips:** the HSS "Concentrated forces" N/A row carries `tab:'tabComp'`, and the member-mode Deflection row carries `tab:'tabSummary'`. Those chips open the Compression / Summary tab instead of Concentrated Forces / Serviceability. Not changed (outside the report); the report places their result lines correctly.
- **`1728 = ft³/in³`** (member deflection variable list): the factor's unit is in³/ft³. The text is kept as it was; only the TeX rendering is fixed.

## 2026-10-18 — PR: claude/steelbeam-comp-defl (PR #298: https://github.com/mlococo88/All-Structural/pull/298)

### CD1. Composite live-load deflection inherits the tributary generator's LL (engineer's option C, 2026-10-18)   [calc change] [more conservative]
- **Problem:** in the default composite project, "Composite live-load deflection" was **0.000 in**, while the 1.0LL service case gave 0.062 in. This was the D11 open item.
- **Root cause:**
  - The composite deflections come from `constructionStage(p,r)` (the last definition, anchor `out.dLL=dfl(out.wLL*(llp/100),I2);`). It is a simple-span model on its own pressure inputs: `w_LL = trib × LL / 1000`, on I_LB. It does not read the load list, so generator loads and manual loads alike are ignored.
  - A blank LL is meant to inherit the generator's LL pressure: `compInherit()` offers it, `inhVal()` uses it only when the field is null or '', and the User Manual says so.
  - But `constrCfg()` wrote the default `LL:0` into `S.composite.constr`. 0 counts as a typed value, so inheritance never happened. Meanwhile the panel box said "Live load = 40.00 psf (inherited)".
  - The same happened to `superDL:0`. The engineer chose to keep super DL entered (default 0), because the generator's DL may include the slab. Only the display claiming that super DL is inherited is corrected.
- **Governing provision:** AISC Design Guide 3 (edition: verify; the tool states none), with the composite live-load deflection on the lower-bound I_LB. The limit is the tool's composite live-load limit input, L/360 by default (`denLL`); the total limit is L/240 (`denTot`). The limits are not changed.
- **Where / before / after:**
  1. `constrCfg` (anchor `const d={shored:false,trib:null,deckPsf:2,consLL:25,superDL:0,`):
     ```js
     // before
     const d={shored:false,trib:null,deckPsf:2,consLL:25,superDL:0,LL:0,
     // after
     const d={shored:false,trib:null,deckPsf:2,consLL:25,superDL:0,LL:null,   /* LL blank -> inherits the tributary generator's LL (compInherit); superDL entered, default 0 */
     ```
  2. Composite panel, "Inherited from the rest of the model" box (anchor `const inh=compInherit(),keys=`). Super DL is listed only when its field is blank, which is the only case in which it really inherits:
     ```js
     // before
     const inh=compInherit(),keys=Object.keys(inh).filter(k=>inh[k]&&inh[k].v!=null);
     // after
     const sdl=constrCfg().superDL;   /* superimposed dead is entered (default 0); listed only when its field is blank and it really inherits */
     const inh=compInherit(),keys=Object.keys(inh).filter(k=>inh[k]&&inh[k].v!=null&&(k!=='superDL'||sdl==null||sdl===''));
     ```
  3. `constrInputs`, super DL field hint (anchor `inhHint('superDL',k.superDL,'psf',`):
     ```js
     // before
     inhHint('superDL',k.superDL,'psf','Ceiling, MEP, finishes — must exclude …'));
     // after
     inhHint('superDL',k.superDL,'psf',((k.superDL!=null&&k.superDL!=='')?'Entered (default 0 psf) — not taken from the tributary generator’s DL. ':'')+'Ceiling, MEP, finishes — must exclude …'));
     ```
  4. User Manual, "Inherited inputs" (anchor `the beam spacings come from the tributary widths, and the tributary width and the post-composite`):
     - before: "… the tributary width and the post-composite dead and live pressures come from the tributary generator."
     - after: "… the tributary width and the post-composite live pressure come from the tributary generator. The superimposed dead pressure is **entered** (default 0 psf): it is not taken from the generator's DL, which may include the slab, unless you clear the field."
- **Unchanged:**
  - The slab double-count note logic (`constrCfg().superDL==null`), which still appears if the super DL field is cleared.
  - `compInherit`, `inhVal`, `compEffCfg` and `constructionStage`.
  - The service-case split (`postLoads`, bare steel unless ticked).
  - Member and batch modes: no tributary generator there, so blank LL = 0, as before.
- **Saved data:** no key or format change and **no migration**. A project saved before this change has `composite.constr.LL = 0` stored (the old default was written into the state). It keeps 0, and its composite live-load deflection stays 0 until the user clears the Live load field (or types a value). New projects, and composite projects whose `constr` was never created, store `LL: null` and inherit.
- **Check case** (default project with composite on: W18X50, one 20 ft simple span, trib 5 + 5 ft, generator DL 15 psf / LL 40 psf; slab 4.5 in on 3 in deck, perpendicular ribs; LL used 100 %):
  - w_LL = 40 psf × 10 ft / 1000 = **0.400 klf**.
  - I_LB = **2387.94 in⁴** (unchanged); E = 29,000 ksi.
  - Δ_LL = 5 w L⁴ / (384 E I_LB) = 5(0.400)(1728)(20⁴) / (384 × 29,000 × 2387.94) = 552.96×10⁶ / 2.6592×10¹⁰ = **0.0208 in** (before **0.000**).
  - Limit L/360 = 240/360 = 0.667 in; DCR **0 → 0.031**, PASS.
  - Cross-check: service 1.0LL is 0.0621 in on the bare I_x = 800 in⁴, and 0.0621 × 800/2387.94 = 0.0208 in. The only difference is I_LB vs I_x.
  - Total = pre-composite net 0.1234 (w_D,pre 0.795 klf on I_x; no camber) + super DL 0 + LL 0.0208 = **0.144 in** (before 0.123); limit L/240 = 1.000 in; DCR **0.123 → 0.144**, PASS.
- **Changed outputs (default composite project; nothing else moved):**
  - `AN.constr`: wLL 0 → 0.4, dLL 0 → 0.0208, dcrLL 0 → 0.031, dTot 0.1234 → 0.1442, dcrTot 0.1234 → 0.1442.
  - `AN.design.checks` rows "Composite live-load deflection" and "Composite total deflection": dem and dcr as above, both PASS before and after.
  - Summary chips and table (DCR 0.00 → 0.03, 0.12 → 0.14).
  - Serviceability "Composite and Construction-Stage Deflections" rows Live load and Total.
  - Mₓ tab construction-load table "Live load, composite" 0.0000 → 0.4000 klf.
  - The panel box (Super DL line removed), the super DL tooltip, the Live load field (now blank, tooltip "blank → 40.00 psf …") and the User Manual paragraph.
- **How verified:**
  - `node tests/check-syntax.mjs "Steel Beam Design - AISC 15th.html"`: all scripts pass.
  - `node tests/compare.mjs --tool page --file "Steel Beam Design - AISC 15th.html"`: page.text and page.storage are the same. The default project is not composite, and the same 3 KaTeX 0.16.11 requests that the kit does not hold fail on both sides.
  - Headless Chromium, origin/main against the branch, with KaTeX 0.16.11 and plotly-basic 2.35.2 served locally, on the six D11 projects (default; 2-span; open-section torsion; composite; member mode; HSS). Compared: `AN`, the saved state, the localStorage keys and every tab's text.
    - Default, 2-span, open-section torsion, member and HSS are **identical**.
    - Composite differs only by the values listed above, plus `state.composite.constr.LL` 0 → null.
    - No console errors.
  - Saved project: main's composite state (`constr.LL = 0`) loaded from `sbd_autosave_v1` into the branch gives dLL = 0 and dTot = 0.1234, the same as main.
  - Screenshot of the Serviceability card looked at: Live load 2388 / 0.021 / 0.667 / 0.031 PASS; Total 0.144 / 1.000 / 0.144 PASS.
- **Other copies:** the dead first definitions of `constructionStage` / `compositeFor` (O4) do not read `constrCfg().LL` through inheritance and never run; not changed.
- **Open items:**
  - Field tooltips built by `inhHint` show raw `<b>` tags (label `title`). This is pre-existing and also affects the Tributary width tooltip; not changed.
  - The LL used for deflection defaults to 100 %; DG 3 often uses 50 %. Not changed.

## 2026-11-01 — PR: claude/rpt-steelbeam — Report output tab in the shared report viewer, every mode (beam, member check, composite, batch) (SBRP; display only, no calculation change) (PR #554: https://github.com/mlococo88/All-Structural/pull/554)

The file uses CRLF line endings; keep them. Every code site is tagged `SBRP`.

### SBRP. "Report" output tab (shared/report.js, shared/steps.js)   [display only]
- **Engineer request (2026-11-01, report rollout):** a Report output tab in the shared viewer (navigation tree, numbered sections, worked steps grouped by topic, "see §x.y" links, links back to the tabs, print with title block, running header and page numbers), for beam, member-check, composite and batch modes.
- **Loads:** `<script src="shared/steps.js">` and `<script src="shared/report.js">` after the CDN libraries (classic scripts, relative path). KaTeX 0.16.11 was already loaded; no library added.
- **How the report is made (deviation from the rollout's approach (a), recorded for the engineer):** this tool has 88 equation cards across four modes, built by many layered builder versions (three `renderTab`, four `TABS`, two `buildTabs`). Writing a second, parallel model of all of them would duplicate the tabs' logic. Instead `sbrModel()` builds each output tab of the current mode with its **own builder** into a detached holder (as the D11 print report `sbdReportDOM()` does) and reads it back:
  - each card (`.sec`) becomes a subsection n.m, in the tab's order;
  - each worked equation (`eqBlock`) becomes a worked step: label = card title, reference = its `[ref]` (AISC sections prefixed "AISC 360-16"), equation lines = the tab's own TeX (read from KaTeX's `annotation` source), result value = the tab's bold result `\mathbf{…}` read back from its last line (the number the tool formatted; never recomputed), D/C lines (`dcrLine`) carry their pass/fail; "where" variables become the step's note;
  - consecutive steps under one heading form a topic (`SharedSteps.group`); tables, notes, warnings, SVG drawings and "Worked in" links (→ in-report § links to the card's first step) follow in order; Plotly diagrams stay on the tabs (a note links there);
  - a first section "Summary of checks" is built from `AN.design.checks` (label, reference, governing combination, D/C via `sbdFmtDC`, status), each D/C linked to the card where it is worked (`sbdChkTarget`); a last section lists `sbdRefs()`.
- **Changed lines:** `buildTabs()` (the live, last definition) appends the Report tab button (`sbrTabButton(bar)`); `renderTab()` (the live, last definition) returns into `sbrRender(pg)` while the Report tab is shown; the D11 `beforeprint` listener returns when the Report tab prints itself. The Report tab is an in-memory flag (`SBRP.on`): `S.ui.tab` keeps the last result tab, so nothing new is saved (`sbd_autosave_v1` keeps its format and values); building the report restores `S.ui.tab` and `S.ui.collapse`.
- **Print:** Ctrl+P on the Report tab prints the report alone (title block Project / Project No. / Calculated by / Date / Checked by / Checked date, no owner cell; running header; Page X of Y). The D11 print dialog and Ctrl+P from any other tab print the D11 report as before.
- **Saved data:** none added; no key or format change.
- **Provision:** none. No formula, factor, unit, code reference or result changed.
- **How verified (headless Chromium, KaTeX 0.16.11 and Plotly 2.35.2 from npm pack):**
  - 4 modes: beam (default W18X50, tributary loads), beam with composite on, member check (two cases with M_ux, V_ux, P_u, M_uy), batch (3 rows: W18X50, W12X26 failing, W10X49 column). Report sections: beam 17, composite 17, member 13, batch 3; 68 / 76 / 36 / 0 worked steps in 43 / 48 / 23 / 0 topics; 0 unresolved or duplicate references, 0 KaTeX errors, no NaN / undefined in `SharedReport.text()`; build 0.8–1.2 s.
  - Spot values 33 / 38 / 26 / 3: every check D/C in the Summary of checks equals `sbdFmtDC(AN.design.checks[i].dcr)`; every numeric step result is the number shown on its tab; batch: each member's governing D/C (`runBatch().govDCR`) and status appear in the report.
  - Building the report leaves `S` and localStorage unchanged, and every other tab's text is the same before and after it.
  - Ctrl+P on the Report tab prints the report alone with the @page running header (beam default: 41 letter pages; no D11 `#printReport` built). 0 console errors.
  - `node tests/check-syntax.mjs "Steel Beam Design - AISC 15th.html"`: all scripts pass.
- **Other copies:** none. `shared/README.md` lists this tool as a user of `steps.js` and `report.js`.
- **Open items:**
  - Approach: the report reads the tabs back instead of writing steps from the result objects (see above). Step values are the tabs' formatted results (2–3 decimals as shown), not full precision. Engineer to confirm, or ask for a model-based report later.
  - Plotly diagrams (moment/shear/deflection, capacity curves) are not in the report; a note on each links to the tab.
  - Steps without a bold result on their last line (e.g. classification lines) carry no value in the right column; the equation lines still show the result.

Diff (`Steel Beam Design - AISC 15th.html`, `git diff -U0` against origin/main):

```diff
diff --git a/Steel Beam Design - AISC 15th.html b/Steel Beam Design - AISC 15th.html
index 80ab977..ab363e3 100644
--- a/Steel Beam Design - AISC 15th.html	
+++ b/Steel Beam Design - AISC 15th.html	
@@ -9,0 +10,3 @@
+<!-- SBRP: shared worked steps and the shared report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -4722,0 +4726 @@ window.addEventListener('beforeprint',()=>{
+  if(typeof sbrWillPrint==='function'&&sbrWillPrint())return;   /* SBRP: the Report tab prints itself (shared/report.js) */
@@ -7546,0 +7551 @@ function renderTab(){
+  if(SBRP.on){pg.id='page_tabReport';sbrRender(pg);return;}   /* SBRP: the Report tab */
@@ -9514,0 +9520 @@ function buildTabs(){
+  sbrTabButton(bar);   /* SBRP: the Report tab (not saved in S.ui.tab) */
@@ -9517,0 +9524,170 @@ function buildTabs(){
+/* =====================================================================
+   REPORT TAB (SBRP, 2026-11-01): the calculation report in the shared viewer (shared/report.js: navigation tree,
+   numbered sections §n.m, collapse / expand, search, Print with a title block, running header and page numbers).
+   The report is made from the result tabs themselves: each tab of the current mode (beam, member check, composite,
+   batch) is built by its own builder into a detached holder, as the D11 print report does (sbdReportDOM), and read
+   back: each card (.sec) becomes a subsection n.m; each worked equation (eqBlock) becomes a worked step whose
+   equation lines are the tab's own TeX (read from KaTeX's source annotation) and whose result value is the tab's
+   bold result (\mathbf{…}) read back from that line (the number the tool formatted, never recomputed); tables, notes,
+   SVG drawings and "Worked in" links follow in order. Consecutive steps under one heading form a topic
+   (SharedSteps.group). A Summary of checks table is built from AN.design.checks (the tool's own D/C values).
+   Plotly diagrams are left on the tabs (a note links there). Nothing is saved: the Report tab is not stored in
+   S.ui.tab (SBRP.on is in memory only) and the collapsed sections are kept in memory (SBRP.closed). Display only.
+   ===================================================================== */
+const SBRP={on:false,closed:new Set(),api:null,doc:null};
+/* KaTeX source of a rendered element ('' if none) */
+function sbrAnn(k){const a=k&&k.querySelector('annotation[encoding="application/x-tex"]');return a?a.textContent:'';}
+/* the tool's TeX made readable by shared/steps.js's small renderer (used in notes and table cells only) */
+function sbrLite(t){return String(t||'').replace(/\\[dt]frac/g,'\\frac').replace(/\\(mathbf|mathrm|boldsymbol|textbf|mathit)\{/g,'{').replace(/\\color\{[^}]*\}/g,'')
+  .replace(/\\checkmark/g,'\u2713').replace(/\\q?quad/g,'\\;').replace(/\\(displaystyle|scriptstyle|limits|!)/g,'').replace(/\\Rightarrow/g,'\u21D2').replace(/\\rightarrow|\\to\b/g,'\u2192')
+  .replace(/\\approx/g,'\u2248').replace(/\\infty/g,'\u221E').replace(/\\varepsilon/g,'\\epsilon').replace(/\\big[lr]?|\\Big[lr]?/g,'').replace(/\\ /g,' ').replace(/\$/g,'');}
+/* plain text of a node, KaTeX replaced by $notation$ for the report's rich text; ✓ ✗ kept */
+function sbrText(n){
+  const c=n.cloneNode(true);
+  c.querySelectorAll('.katex-display,.katex').forEach(k=>{if(!k.isConnected&&!c.contains(k))return;const t=sbrAnn(k);k.replaceWith(document.createTextNode(t?'$'+sbrLite(t)+'$':''));});
+  c.querySelectorAll('button,select,input,textarea,.svgTools,.noPrint').forEach(x=>x.remove());
+  return c.textContent.replace(/\s+/g,' ').trim();
+}
+/* "§F2.2" / "Eq. F2-1" / "Table B4.1b" -> "AISC 360-16 …"; others (ASCE, IBC, DG 9, statics) as written */
+function sbrRef(r){r=String(r||'').replace(/^\[|\]$/g,'').trim();return /^(\u00A7|Eqs?\.|Table [A-K]|Ch\.|Chapter|[A-K]\d)/.test(r)?'AISC 360-16 '+r:r;}
+/* the bold result of the last equation line: "=\mathbf{12.3}\ \text{kip}" -> {value, unit, d, eqLine without it} */
+function sbrResult(line){
+  const m=/=\s*\\mathbf\{([^{}]*)\}((?:\\\s*|\\,|\\;|\s)*\\text\{([^{}]*)\})?\s*$/.exec(line);
+  if(!m)return null;
+  const raw=m[1].replace(/\{,\}/g,'').replace(/,/g,'').trim(), v=parseFloat(raw);
+  if(!/^-?\d+(\.\d+)?$/.test(raw))return {value:m[1].replace(/\{,\}/g,','),unit:'',d:0,line:line.slice(0,m.index)};
+  return {value:v,unit:(m[3]||'').trim(),d:(raw.split('.')[1]||'').length,line:line.slice(0,m.index)};
+}
+/* one eqBlock -> one step */
+function sbrStep(eb,id){
+  const t=eb.querySelector('.eqTitle'),r=t&&t.querySelector('.eqRef');
+  const title=t?Array.from(t.childNodes).filter(x=>x!==r).map(x=>x.textContent).join('').trim():'';
+  const lines=Array.from(eb.querySelectorAll(':scope > .eqLine')).map(l=>sbrAnn(l)).filter(Boolean);
+  const vars=Array.from(eb.querySelectorAll(':scope > .varList > div, :scope > table.cr-where tr')).map(sbrText).filter(Boolean);
+  let value=null,unit='',d=2,ok;
+  const last=lines.length?lines[lines.length-1]:'';
+  const res=sbrResult(last);
+  if(res){value=res.value;unit=res.unit;d=res.d;lines[lines.length-1]=res.line;}
+  else{ /* a D/C line: "\text{DCR}=…=\mathbf{0.523}\ \le 1.0\ \checkmark" (dcrLine) */
+    const m=/\\text\{DCR\}[\s\S]*=\s*\\mathbf\{(-?\d+(?:\.\d+)?)\}/.exec(last);
+    if(m){value=parseFloat(m[1]);d=(m[1].split('.')[1]||'').length;ok=value<=1.0;}
+  }
+  const eq=lines.length>1?'\\begin{gathered}'+lines.join(' \\\\ ')+'\\end{gathered}':(lines[0]||'');
+  const s={id,label:title||'Worked equation',sym:'',eq,sub:'',value,unit:unit.replace(/\u00B2/g,'^{2}').replace(/\u00B3/g,'^{3}').replace(/\u2074/g,'^{4}').replace(/\u00B7/g,'-'),d,ref:r?sbrRef(r.textContent):'',note:vars.length?('where '+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t))).replace(/\u00A7(?=[A-Za-z])/g,'\u00A7\u2060'):''};   /* a code section "§G2.1" is not a step reference (shared/report.js reads "§<id>" in notes) */
+  if(ok!==undefined)s.ok=ok;
+  return s;
+}
+/* a built tab -> report subsections (one per card) */
+function sbrTab(tab,holder,links){
+  const subs=[],cardOf=new Map();
+  const items=()=>({list:[],run:null,head:''});
+  const flush=c=>{if(c.run&&c.run.steps.length){c.list.push({type:'steps',scope:c.scope,title:c.run.title,steps:c.run.steps,topics:null});}c.run=null;};
+  const walk=(node,c)=>{
+    Array.from(node.childNodes).forEach(ch=>{
+      if(ch.nodeType===3){const t=ch.textContent.trim();if(t){flush(c);c.list.push({type:'note',text:t});}return;}
+      if(ch.nodeType!==1)return;
+      const cl=ch.classList,tag=ch.tagName;
+      if(cl.contains('eqBlock')){if(!c.run)c.run={title:c.head||c.title,steps:[]};c.run.steps.push(sbrStep(ch,'s'+(++c.n)));return;}
+      if(tag==='BUTTON'||tag==='SELECT'||tag==='INPUT'||tag==='TEXTAREA'||tag==='SCRIPT'||tag==='STYLE'||cl.contains('btnRow')||cl.contains('fRow')||cl.contains('modeBar')||cl.contains('chip')||cl.contains('svgTools')||cl.contains('noPrint')||cl.contains('secHead'))return;
+      if(cl.contains('sec')){const h=ch.querySelector(':scope > .secHead .secTitle');flush(c);c.head=h?h.textContent.replace(/^\s*\d+\.\s*/,''):'';if(c.head)c.list.push({type:'note',text:'— '+c.head+' —'});walk(ch.querySelector(':scope > .secBody')||ch,c);flush(c);c.head='';return;}
+      if(cl.contains('plotHold')){flush(c);c.list.push({type:'note',text:'Diagram: shown on the [[tab:'+tab+'|'+(TABS().find(x=>x[0]===tab)||[0,tab])[1]+' tab]].'});return;}
+      if(tag==='TABLE'){flush(c);const rows=Array.from(ch.rows);if(!rows.length)return;
+        const hr=rows[0].querySelector('th')?rows.shift():null;
+        c.list.push({type:'table',head:hr?Array.from(hr.cells).map(sbrText):[],rows:rows.map(r=>Array.from(r.cells).map(td=>{const t=sbrText(td);return {t,n:/^[-−]?[\d.,]+$/.test(t),span:td.colSpan>1?td.colSpan:undefined};}))});return;}
+      if(tag==='svg'||tag==='SVG'){flush(c);c.list.push({type:'figure',svg:ch.outerHTML});return;}
+      if(cl.contains('wkLink')){flush(c);const as=Array.from(ch.querySelectorAll('a.wkA'));
+        c.list.push({type:'note',text:'Worked in: '+as.map(a=>{const L=links(a.dataset.tab,a.dataset.sec);return (a.dataset.txt?a.dataset.txt+' ':'')+(L?'[['+L+']]':'[[tab:'+a.dataset.tab+'|'+a.dataset.card+']]');}).join(' · ')});return;}
+      if(/^H[1-6]$/.test(tag)){flush(c);c.head=ch.textContent.trim();c.list.push({type:'note',text:'— '+c.head+' —'});return;}
+      if(cl.contains('note')||cl.contains('hint')||cl.contains('warnBox')||cl.contains('errBox')||cl.contains('okBox')||cl.contains('infoBox')||tag==='P'){
+        if(ch.querySelector('.eqBlock,table,svg,.sec')){walk(ch,c);return;}
+        const t=sbrText(ch);if(t){flush(c);c.list.push({type:'note',warn:cl.contains('warnBox')||cl.contains('errBox'),text:(cl.contains('errBox')?'Error: ':cl.contains('warnBox')?'Warning: ':cl.contains('okBox')?'OK: ':'')+t});}return;}
+      walk(ch,c);
+    });
+  };
+  let lead=null;
+  Array.from(holder.childNodes).forEach(ch=>{
+    if(ch.nodeType===1&&ch.classList.contains('sec')){
+      const h=ch.querySelector(':scope > .secHead .secTitle'),title=h?h.textContent.replace(/^\s*\d+\.\s*/,''):'Results',k=subs.length+1;
+      const c=Object.assign(items(),{scope:tab+'.'+k,title,n:0});
+      walk(ch.querySelector(':scope > .secBody')||ch,c);flush(c);
+      cardOf.set(ch.getAttribute('data-secid'),c);subs.push({title,c});
+    }else{
+      if(!lead){lead=Object.assign(items(),{scope:tab+'.0',title:'General',n:0});subs.unshift({title:'General',c:lead});}
+      const w=document.createElement('div');w.appendChild(ch.cloneNode(true));walk(w,lead);flush(lead);
+    }
+  });
+  return {subs,cardOf};
+}
+/* topics: each steps item is one topic (its heading), grouped by SharedSteps.group for its status and one-line result */
+function sbrTopics(it){
+  const g=SharedSteps.group(it.steps,[{key:'k',title:it.title,ids:()=>true}],{strip:false})[0];
+  it.topics=[{title:it.title,ref:'',n:it.steps.length,cls:g.cls,chip:g.chip,res:g.res}];it.title='Worked steps';return it;
+}
+function sbrModel(){
+  const f=S.proj||{},secs=[],names={};TABS().forEach(t=>names[t[0]]=t[1]);
+  const order=TABS().map(t=>t[0]).filter(id=>id!=='sep'&&id!=='tabManual');
+  const built={},cards={};
+  const saveTab=S.ui.tab,saveCol=JSON.stringify(S.ui.collapse||{});
+  try{
+    order.forEach(id=>{
+      const fn={tabSummary:buildSummaryTab,tabSchem:buildSchemTab,tabDerive:buildDeriveTab,tabAnalysis:buildAnalysisTab,tabMx:buildMxTab,tabMy:buildMyTab,
+        tabVx:buildVxTab,tabVy:buildVyTab,tabComp:buildCompTab,tabTors:buildTorsTab,tabJ10:buildJ10Tab,tabInter:buildInterTab,tabService:buildServiceTab,
+        tabSection:buildSectionTab,tabValid:buildValidTab,tabBatch:buildBatchTab}[id];
+      if(!fn)return;
+      const holder=document.createElement('div');resetSecNum();S.ui.tab=id;
+      if(AN&&AN.blockers&&AN.blockers.length&&id!=='tabValid'&&id!=='tabSchem'){holder.appendChild(el('div','errBox','<b>Output withheld \u2014 the model is not valid:</b><br>'+AN.blockers.map(x=>'\u2022 '+x).join('<br>')));}
+      else{try{fn(holder);}catch(e){holder.appendChild(el('div','errBox','Section failed to build: '+e.message));}}
+      built[id]=holder;
+    });
+  }finally{S.ui.tab=saveTab;S.ui.collapse=JSON.parse(saveCol);}
+  /* first step key of a card, for "Worked in" links and the summary table */
+  const firstKey={};
+  const conv={};
+  order.forEach(id=>{if(built[id])conv[id]=sbrTab(id,built[id],(tab,sec)=>firstKey[tab+'|'+sec]||null);});
+  order.forEach(id=>{const C=conv[id];if(!C)return;C.cardOf.forEach((c,sec)=>{const s=c.list.find(x=>x.type==='steps');if(s)firstKey[id+'|'+sec]=s.scope+'/'+s.steps[0].id;});});
+  /* second pass for the links now that every card's first step is known */
+  order.forEach(id=>{if(built[id])conv[id]=sbrTab(id,built[id],(tab,sec)=>firstKey[tab+'|'+sec]||null);});
+  /* summary of checks (the tool's own D/C values) */
+  const D=AN&&AN.design,chk=(D&&D.checks)||[];
+  if(chk.length){
+    const st=c=>c.na?{t:'N/A',cls:'na'}:(c.dcr>1.0001?{t:'FAIL',cls:'ng'}:{t:'PASS',cls:c.dcr>=0.9?'hi':'ok'});
+    secs.push({title:'Summary of checks',subs:[{title:'All checks with the governing '+(isMember()?'case':'combination'),items:[{type:'table',head:['Check','Reference','Governing','D/C','Status'],
+      rows:chk.map(c=>{const g=sbdChkTarget(c),k=g?firstKey[g[0]+'|'+g[1]]:null;return [c.label,sbrRef(c.ref||''),c.combo||'—',{t:c.na?'n/a':sbdFmtDC(c.dcr),n:true,key:k||undefined},st(c)];})},
+      {type:'note',text:'Each D/C links to the card where it is worked. On screen: [[tab:tabSummary|Summary tab]].'}]}]});
+  }
+  order.forEach(id=>{const C=conv[id];if(!C||!C.subs.length)return;
+    secs.push({title:names[id]||id,subs:C.subs.map(q=>({title:q.title,items:q.c.list.map(it=>it.type==='steps'?sbrTopics(it):it).concat([{type:'note',text:'On screen: [[tab:'+id+'|'+(names[id]||id)+' tab]].'}])}))});});
+  secs.push({title:'References',subs:[{title:'Codes and references cited',items:[{type:'table',head:['Reference','Provisions used'],rows:sbdRefs().map(r=>[r[0],r[1]])}]}]});
+  const today=new Date().toISOString().slice(0,10),sect=AN&&AN.sect?AN.sect.lbl+' — '+AN.sect.mat.name:'';
+  return {title:isBatch()?'Steel Beam Batch Check':(isMember()?'Steel Member Capacity Check':'Steel Beam Design'),subtitle:(f.name||'Untitled')+(f.subject?' — '+f.subject:'')+(sect&&!isBatch()?' — '+sect:''),code:'AISC 360-16 (LRFD) · AISC Steel Construction Manual, 15th Ed.',
+    info:[['Project',f.name],['Project No.',f.num],['Calculated by',f.by||'Mario Lococo'],['Date',f.date||today],['Checked by',f.chk],['Checked date',f.chkDate]],
+    head:{left:'Project No. '+(f.num||'—')+' — '+String(f.name||'—').slice(0,40),right:'Computed: '+(f.by||'Mario Lococo')+' '+(f.date||today)+' · Checked: '+(f.chk||'—')+' '+(f.chkDate||''),foot:(f.name||'Untitled')+' (Steel Beam Designer)'},
+    sections:secs};
+}
+function sbrRender(pg){
+  if(!window.SharedReport||!window.SharedSteps){pg.appendChild(el('div','errBox','shared/report.js or shared/steps.js is not loaded: keep the shared folder next to this file.'));SBRP.api=null;SBRP.doc=null;return;}
+  let M;try{M=sbrModel();}catch(e){pg.appendChild(el('div','errBox','Report error: '+sbdEsc(e&&e.message)));SBRP.api=null;SBRP.doc=null;return;}
+  const host=el('div','sbrHost');pg.appendChild(host);
+  const bar=$('tabBar');
+  SBRP.api=SharedReport.mount(host,M,{closed:SBRP.closed,onGoto:sbrGoto,stick:bar?bar.offsetHeight:0});SBRP.doc=SBRP.api.doc;
+}
+/* [[tab:…]] links of the report: the result tab (as its tab button) */
+function sbrGoto(name){if(!TABS().some(t=>t[0]===name))return;SBRP.on=false;S.ui.tab=name;autosave();buildTabs();}
+/* Ctrl+P while the Report tab is shown prints the report alone (shared/report.js print layout and running header) */
+function sbrPrinting(){return document.body.classList.contains('rp-printing');}
+function sbrWillPrint(){return sbrPrinting()||!!(SBRP.on&&SBRP.doc);}
+window.addEventListener('beforeprint',()=>{
+  if(!SBRP.on||!SBRP.doc||sbrPrinting())return;
+  let box=document.getElementById('rp-print');if(!box){box=document.createElement('div');box.id='rp-print';document.body.appendChild(box);}
+  box.innerHTML='<div class="rp"><article class="rp-doc">'+SharedReport.html(SBRP.doc,{lazy:false})+'</article></div>';
+  document.body.classList.add('rp-printing');
+});
+
+/* SBRP: the Report tab button, after the result tabs; any other tab button leaves the Report tab */
+function sbrTabButton(bar){
+  if(!bar.__sbr){bar.__sbr=true;bar.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.classList.contains('sbrTab'))SBRP.on=false;},true);}
+  const s=el('span');s.style.cssText='width:9px;flex:0 0 9px;align-self:stretch;border-left:1px solid var(--line);margin:2px 3px 0';bar.appendChild(s);
+  const b=el('button','sbrTab','');b.appendChild(el('span',null,'Report'));b.title='Calculation report (navigation tree, worked steps, print)';
+  if(SBRP.on){bar.querySelectorAll('button.active').forEach(x=>x.classList.remove('active'));b.classList.add('active');}
+  b.addEventListener('click',()=>{SBRP.on=true;buildTabs();});bar.appendChild(b);
+}
```

## 2026-11-01 — PR: claude/steelbeam-rpt-plots — the Plotly diagrams in the Report tab as figures (SBRP-2; display only)
- **Coordinator / engineer (2026-11-01):** every report self-contained: the diagrams must be in the report and print.
- **Where (tag `SBRP-2`):**
  - `sbrModel()`: after each tab is built, `sbrPlotFigs(holder)` records each diagram holder's figure by the rule of the D11 print report (`rasterisePlots`): shear `printFig('V', curCombo())`, moment `printFig('M', …)`, deflection `printFig('D', …)`, else the registered figure `PLOTREG[id]` (width 2.3 × height); each holder gets a content key (`data-sbrk`, FNV hash of the figure JSON).
  - `sbrTab()`: a holder whose image exists becomes a figure item: `<img class="prPlotImg sbrPlot">` (PNG data URL) with the caption "Diagram — <the figure's title>"; otherwise the note stays.
  - `sbrRender()`: after mounting, the diagrams not yet drawn are drawn with `Plotly.toImage(fig, {format:'png', width, height, scale:2})` (as `rasterisePlots`), then the tab is rebuilt with them (the output column keeps its scroll). Images are kept in memory by key (`SBRP.imgs`, cleared past 80), so a rebuild with unchanged inputs reuses them; a failed image is recorded as `null` (note stays, no retry loop). Without Plotly (offline) the notes stay.
  - The "On screen: … tab" notes are now one link (`[[tab:…|On screen: … tab]]`), so the printed report no longer shows "On screen: ." (the viewer hides tab links in print).
- **Saved data:** none (images in memory only). **Provision:** none.
- **How verified (headless Chromium, Plotly 2.35.2 and KaTeX 0.16.11 from npm pack):** beam / composite / member / batch: 16 / 21 / 7 / 1 diagrams, every one an image in the report (all loaded), 0 left as notes; Ctrl+P on the Report tab prints them (16 images in the print box, beam default 47 pages; PDF page with shear and moment diagrams looked at); the earlier checks still pass (0 unresolved references, 0 KaTeX errors, 33 / 38 / 26 / 3 spot values, `S`, storage and other tabs unchanged). `node tests/check-syntax.mjs` passes.

## 2026-11-02 — PR: claude/phone-print-steelbeam — Phone / tablet layout: one column below 900 px (PHN; display only, no calculation change)

Engineer-approved overnight job (2026-11-02): phone layout at 390 / 768 px and report print polish, one PR per tool. Every code site is tagged `PHN`.

### PHN-1. One-column layout below 900 px   [display only]
- **Problem:** the tool had no small-screen layout. `#app` is a fixed full-window box with `overflow:hidden`. Inside it the input panel (`min-width:340px`) sits beside the output panel, and the 7-column title grid has `minmax(105px,1fr)` columns.
  - At 390 px the output panel was squeezed to about 30 px and cut off: the output tabs, Summary onward, were off-screen and unreachable. The title fields were cut off too.
  - At 768 px the title grid was cut off at "Checked date".
  - Nothing widened the page; it was clipped. The page-width check therefore missed it, so `tests/smoke/phone-layout.mjs` now also checks that every tab button can be reached.
- **Where:** a new block at the end of the first `<style>`, just before `</style>`, anchor `::-webkit-scrollbar-thumb{background:#C4CDD8;border-radius:5px}`.
- **Added:**
```css
@media screen and (max-width:899px){
  html,body{height:auto;overflow:visible}
  #app{position:static;overflow:visible;display:block;max-width:none;box-shadow:none}
  #projGrid{grid-template-columns:repeat(2,minmax(0,1fr))}
  #main{display:block;overflow:visible}
  #inputPanel{max-width:none;min-width:0;overflow:visible;border-right:none;border-bottom:2px solid var(--line);padding-bottom:16px}
  #outputPanel{overflow:visible;padding:0 10px 40px}
  #inputPanel .secBody{overflow-x:auto}   /* a wide input table (load combinations) scrolls in its box instead of being cut off */
  #outputPanel .rp-fig img{max-width:100%!important;height:auto}   /* Report diagrams (inline max-width 4.6 in) fit the column */
}
```
- **Result below 900 px:** inputs (with their tab bar) sit above the outputs (with their tab bar); both tab bars already wrap. The page scrolls as one column and the panels do not scroll on their own, so the KaTeX page-scroll trap (#524) cannot occur.
- **Wide content:** the load-combination input tables, whose ✕ buttons were cut off by `.sec{overflow:hidden}`, now scroll in their box. The Report's diagram images (inline `max-width:4.60in`, 442 px at 390 px, clipped by the viewer's paint containment) now fit the column.
- **Unchanged:** screen only, so print is unchanged; at 900 px and up nothing changes.

### Checked, no change
- Report → Print report: 47 pages, with the running header and page numbers. Nothing extends past the 7.5 in text width. The near-empty pages (p10, p29, p33) are section ends: the last "On screen: … tab" note of a section.

### Smoke test
- `tests/smoke/phone-layout.mjs`: new key `sbeam` (6 input tabs + 17 output tabs). The test also checks now that every visible tab button lies inside the window, or inside a box that scrolls sideways. On origin/main it fails at 390 px (the output tabs are cut off); on this branch it passes, and every earlier tool key still passes.

### How verified (no computed result, saved key or hand-off changed)
- origin/main vs this branch, headless Chromium, file://, at 1280 px:
  - The page text on load and on all 23 tabs is identical.
  - The whole-document `textContent` (912,067 chars) is identical.
  - localStorage after load is identical.
- Screenshots at 900 and 1280 px are pixel-identical (0 differing pixels) on load and on all 23 tabs.

## 2026-11-02 — PR: [#677](https://github.com/mlococo88/All-Structural/pull/677) — PLIB: "Saved projects…" dialog (Open / Rename / Duplicate / Delete)   [display and storage only]
- **Before:** Project tab → Project Save / Load: Save (under Project name), drop-down + Load / Delete (`sbd_projects_v1`, `{ name: { t, d: S } }`),
  Export / Import JSON; Undo / Redo (Ctrl+Z / Ctrl+Y). No rename, no duplicate.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - before `/* ---- undo / redo ---- */`: `let SBPL=null; function sbPlibButton()` (anchor `/* PLIB (2026-11-02): "Saved projects…" dialog`):
    `mapStore(localStorage, LS_PROJ, { unpack: i => i.d, time: i => i.t, sort: 'saved' })`; dialog `open` = the Load code
    (`S=mergeState(defaultState(), d); fullRebuild();`); a rename of the open project (Project name = old name) sets Project name to the new
    name (Save stores under Project name); the inputs are rebuilt after every change so the drop-down follows.
  - `rebuildInputs()` → section `inProj`, anchor `rowA.appendChild(load);rowA.appendChild(del);`: after the `if(names.length){…}` block,
    `if(typeof sbPlibButton==='function'){const lb=sbPlibButton();if(lb)rowA.appendChild(lb);}   /* PLIB */`.
- The tool's own Undo / Redo is unchanged.
- **Saved data:** keys `sbd_projects_v1`, `sbd_autosave_v1` and their formats unchanged; no new key.
- **How verified:** `node tests/smoke/project-library.mjs --tool steelbeam`: ALL PASS (`AN` and `DZ`, every computed result, identical to
  origin/main on load, after an input change, reopened on main's storage and opened from the dialog; dialog byte-identical; quota; 390 px;
  no new console errors). `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** already entered directly (line, point and moment loads by load case, the combination table, and the buildingLoads
  hand-off). Nothing added.
- **Open item found (not changed, raised for the engineer):** on main, right after the page loads, typing a span length (Geometry, `spanL0`)
  or a load-combination factor (`cb0_DL` …) does not change the model: `S.geom.spans[0].L` stays 20 and the results do not update, until
  something rebuilds the input panel (any structural change, Undo, Load). Cause: `runBenchmarks()` (Validation tab, also built when the tabs
  are built) ends with `S=mergeState(defaultState(),JSON.parse(saved))`, a NEW state object, without rebuilding the inputs; the span and
  combination inputs hold the old `sp` / combination objects in their closures (inputs that write through `S.…` keep working).
  Reproduce: open the tool with empty storage, type 21 in span 1 L → the results still use 20 ft; then e.g. change the support type and
  type again → it works. Fix candidate: after the restore in `runBenchmarks()`, call `rebuildInputs()` (or restore into the same object).

## 2026-11-02 — PR: claude/list-input-sbeam, PR #683: https://github.com/mlococo88/All-Structural/pull/683 — Output Stations: Custom stations x is a table with one box per station (LIST)   [display only]
- **Why:** engineer decision 2026-11-02: no comma-separated inputs. Second user of `shared/list-input.js` (`fixlog/shared-list-input.md`, #681).
- **Where (1):** the script tags, anchor `<script src="shared/projects-ui.js"></script>`. **Added after it:** `<script src="shared/list-input.js"></script>`
- **Where (2):** `rebuildInputs()`, section `mkSection('inOpts','Output Stations',…`. **Before:**
```js
    const ux=txtInput(()=>S.disp.userX,v=>{S.disp.userX=v;},'userX');
    ux.placeholder='e.g. 5, 12.5, 31';
    fRow(body,'Custom stations x',ux,'ft');
```
  **After:**
```js
    /* one box per station (shared/list-input.js); S.disp.userX stays the saved text "5, 12.5, 31" */
    const ux=el('div','uxHost');
    fRow(body,'Custom stations x',ux,'');
    uxCtl=SharedListInput.mount(ux,{label:'Custom stations x',rows:SharedListInput.fromText(S.disp.userX),
      columns:[{label:'x',unit:'ft',min:0,max:()=>totalL(),rangeNote:'outside the beam, not used',lenient:true,placeholder:'5',width:'6em'}],
      cellAttrs:(inp,r)=>tagField(inp,'userX.'+r),
      onChange:rows=>{S.disp.userX=SharedListInput.toText(rows);schedule();}});
```
  (the unit "ft" moved from the row's unit cell to the column header "x (ft)").
- **Where (3):** before `function schedule(structural){`: `let uxCtl=null;`; inside `schedule()` after `if(structural)rebuildInputs();`:
  `else if(uxCtl)uxCtl.relabel();` (re-checks the stations against the beam length after a span change).
- **Saved data:** `S.disp.userX` stays a string in the same format (`"5, 12.5, 31"`, rows joined by ", "); a project saved before
  opens unchanged; the import of a Shear and Moment file (`d.userXs`) is unchanged. `userXList()` (the parser) is unchanged.
  Round trip: `tests/engine/list-input.test.mjs`.
- **Check case:** default beam (L = 20 ft), stations typed 5 ↵ 12.5 ↵ 31 → `S.disp.userX` = `"5, 12.5, 31"`, `userXList()` = [5, 12.5];
  the box 31 is marked "Must be ≤ 20 (outside the beam, not used)" (it was ignored silently before, and still is).
- **How verified:** `node tests/smoke/list-input.mjs --part sbeam`: origin/main (old box) vs this branch (typed into the table),
  default project and the case above: `AN`, `userXList()`, `S`, the text of every output tab and the input panel (the changed row
  removed) identical; saved text the same; 0 console errors; 390 px no sideways scroll; screenshots at 1400 and 390 px looked at.
  `node tests/smoke/phone-layout.mjs --tool sbeam` passes. Undo and reload restore the table. `node tests/check-syntax.mjs` passes.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-02 — PR: claude/sbd-span-binding, PR #703: https://github.com/mlococo88/All-Structural/pull/703 — typed span lengths and combination factors reach the model right after load (SBBX)   [input binding; no formula change]
- **Problem:** on main, right after the page loads (Summary tab, the default), typing a span length (Geometry, `spanL0`) or a
  load-combination factor (`cb0_DL` …) did not change the model: `S.geom.spans[0].L` stayed 20 ft and the results did not update.
  After something rebuilt the input panel (Undo, Load, a support change) one edit worked and the next was lost again.
  Inputs that write through `S.…` (e.g. `dsnLcx`, `trpLL`) were not affected.
- **Cause (confirmed headless, `runSensitivity` / `runBenchmarks` called on main and `S` compared by identity before / after):**
  three routines worked on the user's state and then put back a **new** object (`S=JSON.parse(…)` or
  `S=mergeState(defaultState(),JSON.parse(…))`) without rebuilding the input panel. The span and combination inputs hold the old span /
  combination objects in their closures, so their edits went to an object the model no longer read.
  1. `runSensitivity()` (Summary tab, "Sensitivity — What Moves the Answer"; runs on every Summary render whose state changed, so at
     load and after each edit). **This is the load-time cause.** The PLIB open item (#677) named only `runBenchmarks()`, which runs
     only when the Validation tab is shown.
  2. `runBenchmarks()` (Validation tab).
  3. `printBatchRows()` (batch mode, Build & print).
- **Fix:** each routine works on a copy and puts the user's own object back (`S=S0`), so the object the inputs hold is the model.
  - `runBenchmarks()`, anchor `function runBenchmarks(){`. **Before:**
```js
function runBenchmarks(){
  const saved=JSON.stringify(S);
  …
  S=mergeState(defaultState(),JSON.parse(saved));
  syncGenLoads();
```
    **After** (the scenarios already each start from their own `mergeState(defaultState(),JSON.parse(saved))` copy and never touch the
    user's object):
```js
function runBenchmarks(){
  const saved=JSON.stringify(S);
  const S0=S;   /* SBBX (2026-11-02): … */
  …
  S=S0;   /* SBBX: restore the same object … */
  syncGenLoads();
```
  - `runSensitivity()`, anchor `const params=sensParams();`. **Before:**
```js
  const baseInfo={dcr:base.dcr,label:base.label,combo:base.combo};
  const params=sensParams();
  …
  S=JSON.parse(key);computeAll();
```
    **After** (the probes now scale a copy, `JSON.parse(key)`, the same copy main ended with; `worstCheck()` for the base is still
    taken on the user's state before the swap):
```js
  const baseInfo={dcr:base.dcr,label:base.label,combo:base.combo};
  /* SBBX (2026-11-02): probe a copy … */
  const S0=S;S=JSON.parse(key);
  const params=sensParams();
  …
  S=S0;computeAll();
```
  - `printBatchRows()`, anchor `const saved=JSON.stringify(S);` followed by `const order=['tabSummary','tabMx',`. **Before:**
    `const saved=JSON.stringify(S);` … `}finally{ S=JSON.parse(saved); computeAll(); }`. **After:** `const saved=JSON.stringify(S);`
    then `const S0=S;S=JSON.parse(saved);` (rows are applied to the copy) … `}finally{ S=S0; computeAll(); }`.
- **Results:** for the same inputs, every computed value is identical to main; what changes is that a typed span or combination factor
  is now used (results update after typing, as they already did for the other inputs).
- **Check case:** empty storage, default project (W18X50, one 20 ft span). Type 21 in span 1 L → main: `S.geom.spans[0].L` = 20,
  `AN.L` = 20 (typed value lost); this branch: 21 / 21, governing flexure DCR on the Summary tab 0.116 × (21/20)² = 0.128. Then
  `cb0_DL` = 1.7 → main 1.4 (lost), branch 1.7; then span 23.5 → main 20, branch 23.5. Open Validation, type 25 → branch 25.
- **How verified (scratch scripts, headless):** branch typed vs main with the same values written into `S` and recomputed
  (`computeAll(); rebuildInputs(); buildTabs()`): `S`, `AN`, `DZ`, the sensitivity rows and the page text identical at load and after
  each of the four edits (governing strip excluded, see open items); branch vs main both written that way: all identical, strip
  included. Validation tab: 95 PASS, 0 FAIL on both. Batch mode (W18X50 / W12X26 rows), Build & print: report text and the state and
  results after printing identical to main. `node tests/check-syntax.mjs`, `node tests/smoke/project-library.mjs --tool steelbeam`,
  `node tests/smoke/phone-layout.mjs --tool sbeam`, `node tests/smoke/list-input.mjs --part sbeam`: pass; console errors as on main
  (3 blocked CDN resources in the harness).
- **Saved data:** none changed (no key, no format).
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Open items (not changed, raised for the engineer):**
  - The governing strip under the header ("Governing: … DCR …") is refreshed only when the tabs are rebuilt (`buildTabs` →
    `updateGovStrip`), not after a typed edit (`schedule()` calls `renderTab()` only). On main this already shows after any edit that
    worked (e.g. LL pressure ×2: strip stays 0.116, worst check 0.201). With this fix it also shows after a span edit (strip 0.116,
    tab 0.128) until a tab is clicked. Fix candidate: call `updateGovStrip()` in `schedule()` after `renderTab()`.
  - The restores are not in `finally` blocks in `runBenchmarks` / `runSensitivity` (as on main): if a benchmark threw part-way, the
    benchmark model would stay loaded. Not seen; raised only.

## 2026-11-02 — PR: claude/sbd-govstrip, PR #720: https://github.com/mlococo88/All-Structural/pull/720 — the Governing strip follows every recalculation (SBGS); the S restores in try / finally (SBBX-2)   [display and robustness; no result change]
- **Engineer decision (2026-11-02):** both open items of SBBX (#703) approved.
- **SBGS — Where:** `schedule()`, anchor `renderTab();` followed by `sbdInputTabMarks();`. **Before:** `renderTab();` then
  `sbdInputTabMarks();`. **After:** `renderTab();` `updateGovStrip();` `sbdInputTabMarks();`. **Problem:** the strip under the header
  ("Governing: … DCR …") was redrawn only by `buildTabs()` (tab click, Load, Undo), so after a typed edit it showed the old governing
  check (e.g. LL pressure ×2: strip 0.116, worst check 0.201). Now it is redrawn after each recalculation.
- **SBBX-2 — Where:**
  - `runBenchmarks()`: the scenarios (from `function scenario(` to the last `scenario(…)` call) are inside `try{ … }finally{ S=S0;
    syncGenLoads(); }` (anchor `/* SBBX-2 (2026-11-02): S comes back (finally) even if a scenario throws */`); `return out;` after it.
  - `runSensitivity()`: after `const S0=S;S=JSON.parse(key); const rows=[];`, the probing (`sensParams()` … `params.forEach(…)`) is inside
    `try{ … }finally{ S=S0;computeAll(); }`.
  - `printBatchRows()`: `const S0=S;S=JSON.parse(saved);` moved down to just before its existing `try{` (after `let firstDone=…`), so
    nothing can throw between the swap and the `finally` that puts `S0` back.
  - **Problem:** if a benchmark scenario or a sensitivity probe threw, `S` stayed the copy (the benchmark model or a probed copy) and the
    inputs no longer reached the model. Now the user's own object always comes back; the error is still reported as before.
- **Check case:** default project, LL pressure ×2 → strip on origin/main "DCR 0.116", this branch "DCR 0.201" (= `worstCheck()`).
  `evalVM` / `sensParams` patched to throw: `S` afterwards is the user's object on this branch (not on origin/main).
- **How verified (headless, scratch scripts):** origin/main with values written into `S` and recomputed vs this branch with the values
  typed (span 21, `cb0_DL` 1.7, span 23.5, Validation tab then span 25): `S`, `AN`, `DZ`, the sensitivity rows, the page text and now the
  Governing strip identical; both written into `S`: identical; Validation 95 PASS / 0 FAIL on both; batch Build & print (2 rows): report
  text and state after printing identical. `tests/smoke/project-library.mjs --tool steelbeam`, `phone-layout.mjs --tool sbeam`,
  `list-input.mjs --part sbeam`, `node tests/check-syntax.mjs`: pass.
- **Saved data:** none changed. **Formulas, factors, units, code references:** none changed (§4 does not apply).

## 2026-11-03 — PR: claude/report-retire-sbeam, PR #724: https://github.com/mlococo88/All-Structural/pull/724 (SBRX: the print report (header "Print report", its section dialog, `sbdReportDOM`, the Ctrl+P copy) retired after porting what the Report tab lacked; "Print report", Ctrl+P and the browser's Print print the Report from every tab; batch mode keeps its own batch print; display only, no result change)

### SBRX-1. What the print report printed and the Report lacked, ported   [display] [no result change]
- **Engineer request (2026-11-03):** retire each tool's old print report by porting it in full into the Report tab (method of #672 … #718). The input-binding fix this depends on (#703, #720) is on main.
- **Compared:** `sbdReportDOM()` with the diagrams rasterised (`#printReport`, print media) on origin/main against the Report (`#rp-print`, print media) on the branch, with KaTeX loaded and without it. Cases:
  - def: the default beam (W18X50, 20 ft);
  - span2: two spans 25 + 30 ft, W21X44, top flange braced at 8 ft;
  - mem: member check, W12X40, two cases with P, M_x, M_y and V (one tension case);
  - comp: composite beam, W16X26, 30 ft.
- **Missing before** (distinct numbers of the print report not in the Report): with KaTeX, only the print report's section numbers plus the "max err" values of the Summary's check tiles. Without KaTeX (offline), 55 / 66 / 52 / 65: every worked equation line of the Report was empty. Examples: λ_p / λ_r, M_p, r_ts, 0.7F_yS_x, Jc/(S_x h_o), L_p, L_r and F_cr (flexure); A_w, the C_v limits and V_n (major and minor shear); L_c/r, F_e, F_ez, F_y/F_e → F_cr and P_n (compression); the torsion constant a.
  - Cause: the Report read each step line only from KaTeX's source annotation. Offline, `tex()` leaves the TeX source as text, so there was no annotation to read.
- **Text missing before:**
  - the codes line ("Steel Beam Designer · by Mario Lococo");
  - the governing-result banner ("Governing: … DCR = … — all implemented checks pass / DESIGN FAILS");
  - the member-check-mode warning;
  - the hand-off source line;
  - the Subject, Task and Section of the title block;
  - the Summary's check tiles (#dash: label [reference], result, status; e.g. model stability, ΣR = ΣF max err, equilibrium);
  - the D/C result lines at the end of each section;
  - the front-matter paragraph and the footer line;
  - the References row "Validation" (it was read from `S.print.secs`, which the Report never set);
  - the user manual when chosen.
- **Ported (anchor `SBRX (2026-11-03): what the retired print report`, before `function sbrModel(){`):**
  - `sbrStep`: an equation line without a KaTeX annotation is read as its text (the TeX source). Without KaTeX, the lines are joined by " ; " and passed through `sbrLite` (the built-in renderer has no `gathered`).
  - `sbrTab`: `#dash` (the check tiles) becomes a table Check / Result / Status (PASS ok, FAIL ng, N/A na).
  - `sbrModel`:
    - only the sections chosen (`sbrSel()`: `S.print.secs` with `ensurePrintState`'s defaults, read without writing `S`), in the tabs' order;
    - the user manual (`tabManual`, every part via `manRender`) when chosen;
    - "Governing result" first in Summary of checks (`sbrxCover`: banner with the § link to the governing card, member-mode warning, source line);
    - "Results — <tab>" at the end of each section (`sbrxResults`: the print report's rule, by `sbdChkTab`, else the Summary): Check, D/C (§ link to the card), reference and governing combination, PASS / FAIL / N/A;
    - "About this report" in References (front note and footer);
    - title block: Subject, Task, Section; codes line with the tool and author.
  - `sbdRefs`: the Validation row follows `sbrSel().tabValid` (the same default as before, true).
  - Include boxes on the report bar (`sbrxControls` / `sbrxWire`): the dialog's labels; a change writes `S.print.secs` through `ensurePrintState()` and autosaves, as the dialog's checkboxes did. No new key or format.
- **After:** in all four cases, with and without KaTeX, every number of the print report is in the Report except:
  - the print report's section numbers;
  - "0.65" of a KaTeX-split "0.658";
  - the options of the diagram combination selector, which the print report printed as a list. The Report names the combination in the diagram heading.

### SBRX-2. Print report, dialog and Ctrl+P copy removed; Print prints the Report from every tab   [display]
- **Removed:** `openPrintDialog()`, `sbdReportDOM()`, `sbdStaticPlots()`, `buildPrintReport()`, `sbdPageCSS()`, `sbdApplyPageCSS()`, the D11 `beforeprint` / `afterprint` handlers.
- **Kept:**
  - for batch mode: `PRINT_CSS`, `setupPrintUI`, `rasterisePlots`, `markShortSections`, `printFig`, `ensurePrintState`;
  - for the Report: `sbdChkTab`, `sbdChkTarget`, `sbdLink`, `sbdWorkedIn`, `sbdGoto`, `sbdFmtDC`, `sbdRefs`.
- **Batch print kept:** `printBatchRows` re-solves each member (`applyRowToState` + `computeAll`, one separate analysis per row), so it stays as it is. Batch mode's header button opens the batch dialog as before.
- **Changed:**
  - header "Print report" (tooltip added): batch mode → `openBatchPrintDialog()` (as before); otherwise `sbrPrintAny()`. That shows the Report (`SBRP.on`, not saved), waits for the diagram images and calls `SBRP.api.print()`.
  - New `sbrPrintPrep()`, called from an inline `beforeprint` script before `shared/steps.js`: Ctrl+P / the browser's Print from another tab show and print the Report.
  - New `afterprint` handler: back to the tab of before.
  - User manual text for "Print report" updated.
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4).
- **Saved data:** no key or format change (`sbd_autosave_v1`, `sbd_projects_v1`; `S.print.secs` keeps its keys and defaults, written only by an Include box as by the dialog).
- **How verified:**
  - `node tests/check-syntax.mjs`: pass.
  - origin/main vs branch, the four cases, with KaTeX, after showing the Report and every tab:
    - `AN` (JSON) identical;
    - the text of every tab identical;
    - localStorage identical, and unchanged by showing and printing the Report;
    - no console errors.
  - Report: 0 unresolved references, 0 duplicate keys; diagram images 16 / 16 / 7 / 21, as the print report.
  - Print routing from every tab, by `beforeprint` and by the button (32 / 32 / 24 / 32 paths): `#rp-print` holds the Report with its images, `body.rp-printing` is set, and the tab of before comes back.
  - Include box: writes only `S.print`, and the section leaves the Report.
  - `node tests/smoke/project-library.mjs --tool steelbeam`: ALL PASS.
- **Other copies:** none.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'steel-beam-aisc', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/steel-beam-aisc/<name>.json`: `toFile` = `item.d` (`S`, the export), indent 1. **Download (fromFile):** any JSON object; stored as `{t: Date.now(), d: file}`; Open then goes through the dialog's existing `open`.
- **Saved data:** `sbd_projects_v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-sbeam (PR #820: https://github.com/mlococo88/All-Structural/pull/820) (SBHD: compact header; title block and hand-off buttons moved to the Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, `data-fkey`, `onclick` and saved field is the same):
  - `#hdr`: before title row (title, by-line, All tools; stage tag), then `#projGrid` (7 fields), then `#projShare` (Use / Share project info, Pull from ASCE 7-16, Import hand-off, Send to other tools, Export hand-off, `#bxBldSrc`), then Print report and Export Excel appended by `setupPrintUI()` / `setupExcelUI()`. After: title row with `<div id="hdrActs">` (`#hdrProj` "Project: <project> · <task>" link, Print report, Export Excel) and the stage tag.
  - `#inputPanel` starts with `<div id="prjPane" data-secid="prjPane">`: "Title block" (`#projGrid`, 2 columns) and "Shared project info and hand-offs" (`#projShare`, grouped: Project info; Loads from ASCE 7-16 Load Generator; Support reactions to other tools; one-line hints). The Project tab's other cards (Mode, Engineering Assumptions, Project Save / Load) follow as before.
  - `rebuildInputs()`: `const PJ=$('prjPane')` before `P.innerHTML=''`, re-appended first. `SBD_IN_SEC`: `prjPane:'project'`.
  - `setupPrintUI()` / `setupExcelUI()`: `const hdr=$('hdr')` → `const hdr=$('hdrActs')||$('hdr')`.
  - New `sbHdrProj()` (anchor `function sbHdrProj(){`): `S.proj.name · S.proj.task` or "(untitled: enter it in the Project tab)"; called at the end of `buildProjHeader()`, from `rebuildInputs()` and on `input` in `#projGrid`. `#hdrProj` click: `sbdSetInTab('project',true)`, focus Project (below 900 px the card is scrolled into view first).
  - CSS (anchor `/* SBHD (2026-11-05)`): the dark `#projShare` header button rules replaced by light ones; `#hdrActs`, `#hdrProj`, `#inputPanel #projGrid` rules.
- **Decisions (pending engineer review):** the project line shows Project · Task (the tool has no project-number field; Task is the job / task id on the sheet). Export Excel stays beside Print report as a deliverable.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Bridge", "Floor beam", "T-12", "MJL", "2026-11-05", "ABC", "2026-11-06"):
  - `{AN, DZ}`, every localStorage key and the Report tab text (`textContent`; title block): identical; every typed value in the Report. (The Report's `innerText` differed because the shorter header leaves a different part of the Report on screen, so a different set of its lazily laid-out sections is rendered; the content is identical.)
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the shared fields; reload identical;
  - header shows "Project: Route 6 Bridge · T-12"; the link opens the Project tab with Project focused;
  - `phone-layout --tool sbeam`, `project-library --tool steelbeam`, `check-syntax`: pass. `list-input --part sbeam`: the only new difference is the input panel's text (the moved title block); its Report-tab difference against its old reference (9a645e3~1) is the same on main; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-06 — PR: claude/standard-save-steel-beam (PR #851: https://github.com/mlococo88/All-Structural/pull/851) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save roll-out after the Spread Footing pilot #837). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Header (`#hdrActs`):** before: `Project: <project> · <task>` (read-only link to the Project tab) · Print report · Export Excel. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · **Save (Ctrl+S)** · Saved projects… · Print report · Export Excel. `#hdrProj` is hidden (`hidden`; its updater unchanged). The tool's own Undo / Redo (Ctrl+Z / Ctrl+Y) is unchanged.
- **Project tab:** a new first section **"Save and open"** in the static `#prjPane` (`#sbSaveCard`, survives `rebuildInputs()`): status line; Save · Save as… · Saved projects… · New; "File on this computer": Export JSON · Import JSON (were ⬇ Export JSON / ⬆ Import JSON in "Project Save / Load"); the two hint lines and the legacy-import hint. Removed from `rebuildInputs()`: the section `inProj` "Project Save / Load" (Save under Project, drop-down, Load, Delete, Saved projects…, the two file buttons, hint). The removed export / import code is kept verbatim as `sbExportJSON(name)` / `sbImportText(text)` (anchor `function sbExportJSON(`); the import file input is made once (`#sbImFile`).
- **Code (anchor `function sbStdSave()`, called in `init()` after `buildTabs()`):** `projectBar({ store: mapStore(localStorage,'sbd_projects_v1', unpack d), snapshot: canon(S without ui), snapOf: canon(mergeState(defaultState(), saved d) without ui) (as Load leaves it), both with section.builtUp as true / false, save(n): p[n] = { t: Date.now(), d: copy of S }; setProjects (the old Save's write), open: S = mergeState(defaultState(), d); fullRebuild() (as Load), newProject: S = defaultState(); fullRebuild(), displayName: S.proj.name, exportFile (Save as → File: sbExportJSON(name)), importFile: #sbImFile, header: #hdrActs (Print report / Export Excel are appended after it), card: #sbSaveCard, renamed: Project follows a rename of the open project (as before), cloud: <unchanged GHS ctx.cloud> })`. After a successful import `SBPL.pb.setCurrent(null)` (an imported file is not the open saved project). CSS: the card and the header chip in `var(--font-ui)`.
- **Behaviour changes (asked for):** Save saves to the open saved project (was: under the Project field, replacing silently); with none open it is Save as (name and where). A new duplicate name at Save as is blocked ("Replace it"); Delete only in Saved projects…; Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S (the tool had none).
- **Decision (pending engineer review):** the open project's name is kept in the page (found again by content after a reload) instead of being the title block's Project field, so a save never changes a printed field. New is new for this tool (the default inputs). The header's read-only Project / Task line is hidden (the chip names the open project; Project and Task stay in the Project tab and on the Report).
- **Open item (not changed, §4):** `sectionFor()` (anchor `function sectionFor(fam,label,gradeId){`) saves and restores `S.section` without `builtUp`, so opening the Validation, User Manual or Report tab leaves `S.section.builtUp` undefined. With a built-up section (`builtUp: true`) that would switch the section back to rolled for later results and saves. The standard save compares `builtUp` as true / false so a false → undefined change is not shown as "unsaved changes"; the restore itself is not fixed here (calculation code). Question for the engineer.
- **Saved data (§5):** `sbd_projects_v1` ({ name: { t, d } }), `sbd_autosave_v1` unchanged; Export JSON / GitHub file format unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change: `AN`, `DZ` identical (0 differences), `sbd_autosave_v1` byte-identical, Report tab text identical (75,478 chars), no console errors; Export JSON text identical (4,428 chars, default project). Probe: save → saved; change → unsaved; Ctrl+S saves with no dialog; every input tab, output tab (Validation, User Manual and Report included) and section toggle leaves "saved"; Open, reload: saved; New → the defaults, not saved. `project-library --tool steelbeam` ALL PASS; `github-sync-tools --tool steelbeam`, `standard-save` (8 / 8), `github-sync` (13 / 13), `home-projects`, `home-sync`: pass; `phone-layout --tool sbeam` (390, 768; 24 views) pass; engine `project-registry`, `github-sync`, `projects` pass; `check-syntax` pass. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.

## 2026-11-06 — PR: claude/steel-beam-builtup-tab (PR #861: https://github.com/mlococo88/All-Structural/pull/861) (SBSF) — a built-up section stays built-up after the Validation / Report tabs (`sectionFor()` put `S.section` back without `builtUp`)   [state restore; no formula change; results change only in the bug case]
- **Reported:** open item of STDS (#851). **Reproduced (headless Chromium, `file://` copy of origin/main c30c8cb):** welded I below, Built-up ticked → φVₙ 283.5 kip, φMₙ 672.75 kip·ft. Open **Validation** (or **Report**), back to Summary: `S.section.builtUp` = undefined, `AN.sect._built` = false, φVₙ 315.0, φMₙ 691.22, while the Built-up box still shows ticked. The **Report itself** (first visit) prints the rolled values ("treated as rolled", φᵥ 1.00, G2.1(a)); its text is identical to the report of the same section with Built-up unticked. Then the autosave, Save, Save as, Export JSON and every Undo step written after the visit have no `builtUp`, so a reload / Open / Import / Undo gives a rolled section (box unticked). **User Manual** does not call `sectionFor()` (no loss). A project saved before the visit opens correctly.
- **Cause:** `sectionFor(fam,label,gradeId)` (used by the Validation tab's design examples and self-tests, which the Report also builds) swaps in a temporary section and then rebuilt `S.section` from `family`, `label`, `grade`, `ovr` only, dropping `builtUp` (and the shape-list `filter`). `runBatch()` (batch mode) did the same with `builtUp` kept but `filter` dropped.
- **Where / before / after:**
  - `sectionFor()`, anchor `function sectionFor(fam,label,gradeId){`. **Before:**
```js
function sectionFor(fam,label,gradeId){
  const keep={f:S.section.family,l:S.section.label,g:S.section.grade,o:S.section.ovr};
  S.section={family:fam,label:label,grade:gradeId,ovr:{}};
  const p=resolveSection();
  S.section={family:keep.f,label:keep.l,grade:keep.g,ovr:keep.o};
  return p;
}
```
    **After** (the user's own object back, every field; also if `resolveSection()` throws):
```js
function sectionFor(fam,label,gradeId){
  const keep=S.section;   /* SBSF (2026-11-06): … */
  S.section={family:fam,label:label,grade:gradeId,ovr:{}};
  try{return resolveSection();}
  finally{S.section=keep;}   /* SBSF: … */
}
```
  - `runBatch()`, anchor `function runBatch(){`. **Before:** `const keep={f:S.section.family,l:S.section.label,g:S.section.grade,o:S.section.ovr,b:S.section.builtUp};` … `S.section={family:keep.f,label:keep.l,grade:keep.g,ovr:keep.o,builtUp:keep.b};`. **After:** `const keep=S.section;` … `S.section=keep;`.
  - The temporary section inside `sectionFor()` is unchanged (no `builtUp` → rolled), so the Validation examples, the self-tests and the batch rows compute exactly as before.
- **Notice for saves that already lost it (§5; no stored data changed):** new `SB_BU_NOTE` / `sbBuiltUpNote(d)` before `function lsGet(k)` (anchor `/* SBSF (2026-11-06): until this date a visit`). A project read from the autosave (`init()`), opened from Saved projects (`open:` in `sbStdSave()`, also the GitHub path) or imported (`sbImportText()`) whose `section` is an I-shape (`_kind` I: W, M, S, HP) with at least one property override and **no `builtUp` key** gets a toast and a one-line warning in Section & Material: saved without the built-up setting, opens as rolled; tick the box if it is a built-up girder. Such a project opens exactly as before (rolled); nothing is written. Every save the tool makes has `builtUp` (default `false`), so a missing key means a save made after a Validation / Report visit; whether it was built-up cannot be known, hence a notice and not a migration. Cleared by the Built-up checkbox, New, or opening / importing another project. Rolled shapes without overrides, HSS, channels and pipes never show it.
- **Comment only:** `sbStdSave()`'s comment on `C()` updated (the true / false comparison of `builtUp` is kept: older saves have no key).
- **§4 check case (no formula, factor or reference changed; results change only for a built-up section after a Validation / Report visit):** default project (one 20 ft simple span, top flange continuously braced, trib. 10 ft, DL 15 / LL 40 psf + self-weight; governing 1.2DL + 1.6LL + 0.5SL: Mᵤ = 45.50 kip·ft, Vᵤ = 9.10 kip). Section: W24X55 row, A572 Gr. 50 (Fy 50 ksi, E 29,000 ksi), Built-up ticked, overrides: d 24, b_f 12, t_f 0.5, t_w 0.4375, h 23 in, A 22.06 in², Iₓ 2101 in⁴, Sₓ 175.0 in³, Zₓ 198.9 in³, rₓ 9.758, I_y 144.2 in⁴, r_y 2.556 in, J 1.642 in⁴, C_w 19,900 in⁶, r_ts 3.111, h₀ 23.5 in (welded plates, no fillets).
  - Shear (AISC 360-16 §G1, §G2.1): h/t_w = 23/0.4375 = 52.57; A_w = d t_w = 10.50 in²; Vₙ = 0.6 F_y A_w C_v1 (Eq. G2-1). Rolled (G2.1(a): h/t_w ≤ 2.24√(E/F_y) = 53.95): C_v1 = 1.0, φ_v = 1.00 → **φVₙ = 315.0 kip**. Built-up (G2.1(b)(1), k_v = 5.34: h/t_w ≤ 1.10√(k_v E/F_y) = 61.22): C_v1 = 1.0, φ_v = 0.90 → **φVₙ = 283.5 kip**.
  - Flexure (§F3, compact web λ_w 52.57 ≤ 3.76√(E/F_y) = 90.55; noncompact flange λ_f = b_f/2t_f = 12.0 > λ_pf = 0.38√(E/F_y) = 9.152; no LTB, top flange braced): M_p = F_y Zₓ = 9945 kip·in, 0.7F_y Sₓ = 6125 kip·in, Mₙ = M_p − (M_p − 0.7F_y Sₓ)(λ − λ_pf)/(λ_rf − λ_pf) (Eq. F3-1). Rolled (Table B4.1b case 10): λ_rf = 1.0√(E/F_y) = 24.08 → Mₙ = 9216 kip·in, **φMₙ = 691.22 kip·ft**. Built-up (case 11): k_c = 4/√(h/t_w) = 0.5517, F_L = 0.7F_y = 35 ksi, λ_rf = 0.95√(k_c E/F_L) = 20.31 → Mₙ = 8970 kip·in, **φMₙ = 672.75 kip·ft**.
  - Before (main, after a Validation / Report visit): φMₙ 691.22 (DCR 0.066), φVₙ 315.0 (DCR 0.029), H1-1b 0.066, Report "treated as rolled", φ_v 1.00. After (this branch): φMₙ 672.75 (DCR 0.068), φVₙ 283.5 (DCR 0.032), H1-1b 0.068, Report "treated as built-up", φ_v 0.90 — the same as before the visit on both. Deflection (0.037) unchanged.
- **How verified (headless, scratch scripts and the new smoke test):** main vs branch, `AN`, `DZ`, Summary text, Report text, every localStorage key and the Export JSON text: identical for the default project, a rolled W with the same overrides (Built-up off), HSS10X6X3/16, a 2-span C15X33.9 and batch mode (3 rows), each after Validation / User Manual / Report visits, **except** that the stored and exported `section` now keeps `"builtUp": false` where main had dropped the key after the visit (identical with that key removed; the tool always wrote it before a visit). Built-up without a visit: `AN`, `DZ`, storage, Export JSON identical; the Report differs as above (main's equals the rolled report). New `tests/smoke/steel-beam-builtup.mjs` (11 checks; fails on main at "after Validation"); `check-syntax`, `project-library --tool steelbeam`, `standard-save`, `github-sync-tools --tool steelbeam`, `phone-layout --tool sbeam`: pass; `list-input --part sbeam`: the same 2 failures as on main (its reference commit predates the Report tab and STDS). 0 console errors. Notice screenshot at 1400 and 390 px looked at (no sideways scroll).
- **Saved data:** keys and format unchanged; no migration (see the notice). **Other copies:** none.
- **Resolves:** the STDS (#851) open item on `sectionFor()`.
## 2026-11-06 — PR: claude/hdrs-sbeam (PR #891: https://github.com/mlococo88/All-Structural/pull/891) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header:$('hdrActs'),card:$('sbSaveCard'),` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById("hdrProj"); if(a) a.click(); }, chipHint:"the Project tab (Save and open)",`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Save · Saved projects… · 🖶 Print report · 📗 Export Excel; chip click = Saved projects… dialog. **After:** chip · 🖶 Print report · 📗 Export Excel; chip click = the Project input tab (the "Save and open" card on screen), through the click handler of the hidden header link `#hdrProj` (reused). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (0), page text (11193 chars), Export JSON (4428 chars identical) and the printed report text (print media, 64796 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "Steel Beam Design - AISC 15th.html"`; `node tests/smoke/project-library.mjs --tool steelbeam`; `node tests/smoke/github-sync-tools.mjs --tool steelbeam`; `node tests/smoke/home-projects.mjs --tool steelbeam`; `node tests/smoke/phone-layout.mjs --tool sbeam`: pass.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.
## 2026-11-06 — PR: claude/hdrs-tests-sbeam (PR #912: https://github.com/mlococo88/All-Structural/pull/912) (HDRS-T) — tests only: `tests/smoke/steel-beam-builtup.mjs` after the header change (HDRS, #891)   [no tool change]
- **Why:** #891 took Save and Saved projects… out of the header; `steel-beam-builtup.mjs` opened saved projects through the header's Saved projects… (`[data-sp=hlib]`).
- **What:** `openP()` clicks the chip (Project tab) and then the card's Saved projects… (`#sbSaveCard [data-sp=lib]`). Nothing else changed.
- **How verified:** `node tests/smoke/steel-beam-builtup.mjs`: 11 checks passed. **Saved data / formulas:** none (test file only).

## 2026-11-07 — PR: claude/steelbeam-h1-j10-sum (PR #1006: https://github.com/mlococo88/All-Structural/pull/1006) — J10 demand at a point load is the total factored force at that location (H1; calculation change)

From the code-compliance review of 2026-11-07 (finding H1). Engineer-approved overnight job, merge-as-you-go.

### H1. Point loads at one location are one J10 location; R_u = Σ γ·P   [calculation change, more conservative]
- **Problem:** `designAll` made one J10 location per point-load entry. A load entry carries one load case, so a dead and a live point load at the same place were two locations, each checked with its own factored load only. In a combination the web sees their sum. Unconservative wherever two or more point loads share an x.
- **Governing provision:** AISC 360-16 §J10.2 (web local yielding) and §J10.3 (web local crippling): R_u is the required strength of the concentrated force at the location (Specification §B3.1 with the ASCE 7-16 §2.3.1 combination, so the factored sum of every load acting there).
- **Where (1):** `designAll`, block `/* J10 locations (I & C only) */`, anchor `locs.push({kind:'load',label:'point load '+(ld.nm||'')`.
- **Before:**
```js
    S.loads.forEach(ld=>{
      if(ld.off||ld.type!=='point')return;
      const si=Math.min(ld.si||0,S.geom.spans.length-1);
      locs.push({kind:'load',label:'point load '+(ld.nm||''),x:nX[si]+Math.max(0,Math.min(S.geom.spans[si].L,ld.pos||0)),load:ld,lb:dsn.lbPt});
    });
```
- **After:** point loads whose global x agree within 1e-6 ft (any load case; loads in the two spans at a shared node too) join one location; the label of a grouped location names every load and the x.
```js
    S.loads.forEach(ld=>{
      if(ld.off||ld.type!=='point')return;
      const si=Math.min(ld.si||0,S.geom.spans.length-1);
      const x=nX[si]+Math.max(0,Math.min(S.geom.spans[si].L,ld.pos||0));
      const g=locs.find(l=>l.kind==='load'&&Math.abs(l.x-x)<=1e-6);
      if(g){g.loads.push(ld);g.label='point loads '+g.loads.map(q=>q.nm||q.lc).join(' + ')+' (x = '+fmt(x,2)+' ft)';}
      else locs.push({kind:'load',label:'point load '+(ld.nm||''),x,load:ld,loads:[ld],lb:dsn.lbPt});
    });
```
- **Where (2):** `designAll`, block `/* J10 demands */`, anchor `let terms=null;` (was `const fk=cb.f[lo.load.lc]||0;`).
- **Before:**
```js
        else{const fk=cb.f[lo.load.lc]||0;const P=lo.load.mag*fk;dem=P>0?P:null;}
        const r={label:lo.label,x:lo.x,dem,lb:lo.lb,endDist:lo.endDist};
```
- **After:**
```js
        let terms=null;
        if(lo.kind==='load'){terms=lo.loads.map(q=>({nm:q.nm||'',lc:q.lc,f:cb.f[q.lc]||0,mag:q.mag||0})).filter(t=>t.f&&t.mag);
          const P=terms.reduce((s,t)=>s+t.f*t.mag,0);dem=P>0?P:null;}
        const r={label:lo.label,x:lo.x,dem,lb:lo.lb,endDist:lo.endDist};
        if(terms&&lo.loads.length>1)r.terms=terms;
```
  A location with one load gives exactly the old demand (one term, same product). A net upward sum still gives no demand (as before for one upward load).
- **Where (3), display (§6 show the work):** `buildJ10Tab`, per-combination section, after `body.appendChild(t);`, anchor `/* H1: worked demand where several point loads act at one location */`. For a grouped location the tab adds the line R_u at <location> = Σ γ·P = γ₁·P₁ (name, case) + … = R_u kip.
- **Check case (AISC Design Examples v16.0, Example J.7 geometry):** W24X55 A992, 20 ft simple span, no tributary load, P_D = 15 kip and P_L = 30 kip both at 8 ft, l_b = 7.5 in at the point load, combination 1.2D + 1.6L + 0.5S.
  - R_n WLY (J10-2, interior) = F_y t_w (5k + l_b) = 50 × 0.395 × (5 × 1.01 + 7.5) = 247.9 kip, φ = 1.00.
  - R_n WLC (J10-4) = 282.0 kip, φR_n = 0.75 × 282.0 = 211.5 kip.
  - **Before:** two locations; governing demand 1.6 × 30 = 48 kip; WLY DCR 48/247.9 = **0.194**, WLC DCR 48/211.5 = **0.227**.
  - **After:** one location; R_u = 1.2 × 15 + 1.6 × 30 = 66 kip (Example J.7 uses 66 kip); WLY DCR 66/247.9 = **0.266**, WLC DCR 66/211.5 = **0.312**.
- **How verified:** headless Chromium, `file://`, origin/main vs this branch on 11 scenarios (default, 2-span W16X26, J.7 two loads at one x, J.7 loads at different x, built-up, G.8B, W8X67 torsion, axial, cantilever, HSS, member mode) and the v16 engine cases: only the J.7 two-loads scenario moved (its point-load row, every combination; supports unchanged). Kit: check-syntax, steel-beam-builtup (11/11), project-library steelbeam, phone-layout sbeam, list-input sbeam: all pass; 0 console errors.
- **Saved data:** none changed (no key, no field; the grouping is computed).
- **Other copies:** batch mode and member mode take a user-entered R (unchanged).

## 2026-11-07 — PR: claude/steelbeam-h3-builtup-h (PR #1012: https://github.com/mlococo88/All-Structural/pull/1012) — Built-up I-shape: h = d − 2t_f and the minor-axis / torsion constants from the plates; warning for every property still the parent shape's (H3 part 1; calculation change)

From the code-compliance review of 2026-11-07 (finding H3). The plate-girder input mode (every property from the plates) is a separate PR.

### H3-1. Built-up: plate-derived defaults for properties not entered   [calculation change, more conservative in the check case]
- **Problem:** with **Built-up** ticked and the plate geometry entered as overrides, every property not entered kept the parent rolled shape's value, with no warning. The clear web height h stayed the rolled T-distance (backed out of the tabulated h/t_w), so h/t_w, the web class, k_c, C_v1, a_w, R_pg and R_pc used the wrong h. J, C_w, r_ts, r_y, I_y, h_o, S_y, Z_y also stayed the parent's, so LTB, E4 and minor-axis flexure were for another section.
- **Governing provision:** AISC 360-16 Table B4.1b (note on h: for built-up sections, the clear distance between flanges, h = d − 2t_f for welded plates); §G2.1(b); §F4, §F5; §F2.2 Eq. F2-7 and its User Note (C_w = I_y h_o²/4 for doubly symmetric I-shapes).
- **Where (1):** `resolveSection`, Tier 2 block, after anchor `if(src.hClear!=='ovr')p.hClear=hDb;`.
- **Before:**
```js
    if(src.hClear!=='ovr')p.hClear=hDb;
    p.htw=(p.hClear!=null&&p.tw)?p.hClear/p.tw:db.htw;
```
- **After:** (I-shapes with `S.section.builtUp`; any value the user entered is kept)
```js
    if(src.hClear!=='ovr')p.hClear=hDb;
    if(kind==='I'&&p._built&&p.d>0&&p.bf>0&&p.tf>0&&p.tw>0){
      const hw=p.d-2*p.tf,Apl=2*p.bf*p.tf+hw*p.tw,pl={};
      pl.hClear=hw;pl.ho=p.d-p.tf;
      pl.Iy=2*p.tf*Math.pow(p.bf,3)/12+hw*Math.pow(p.tw,3)/12;
      pl.Sy=pl.Iy/(p.bf/2);pl.Zy=p.bf*p.bf*p.tf/2+hw*p.tw*p.tw/4;
      pl.ry=Math.sqrt(pl.Iy/(src.A==='ovr'?p.A:Apl));
      pl.J=(2*p.bf*Math.pow(p.tf,3)+hw*Math.pow(p.tw,3))/3;
      pl.Cw=pl.Iy*pl.ho*pl.ho/4;
      ['hClear','ho','Iy','Sy','Zy','ry','J','Cw'].forEach(k=>{if(src[k]!=='ovr'){p[k]=pl[k];src[k]='plates';}});
      if(src.rts!=='ovr'&&p.Sx>0){p.rts=Math.sqrt(Math.sqrt(p.Iy*p.Cw)/p.Sx);src.rts='plates';}
    }
    p.htw=(p.hClear!=null&&p.tw)?p.hClear/p.tw:db.htw;
```
- **Where (2):** `sectionWarnings`, after the Z_x consistency check, anchor `/* H3: a built-up section whose plate geometry was entered`. When Built-up is ticked and any of d, b_f, t_f, t_w is entered, a warning lists every property still taken from the parent shape (A, I_x, S_x, Z_x, r_x, k_des, Q_f, Q_w, W_no, S_w1, Wt), with the plate value beside A, I_x, S_x, Z_x and r_x.
- **Where (3), display:** `buildSectionTab`: source column "built-up: from the plates", and a worked block (equation → values → result) for each property computed from the plates, anchor `/* H3: worked plate properties of a built-up I-shape`.
- **Check case:** base W24X55, Built-up ticked, A572 Gr. 50; entered d 30, b_f 10, t_f 0.75, t_w 0.3125, A 22.97, I_x 3480, S_x 232, Z_x 282.8; 20 ft simple span, default loads with LL 80 psf.
  - **Before:** h = 21.57 in (from W24X55), h/t_w = 69.0 (web compact, F2), C_v1 = 1.10√(5.34 × 29000/50)/69.0 = 0.887, **φV_n = 224.5 kip**; φM_n = 1060.5 kip-ft (F2); r_y 1.34, J 1.18, C_w 3870 (W24X55).
  - **After:** h = 30 − 2(0.75) = 28.5 in, h/t_w = 91.2 > λ_p 90.55 (web noncompact, F4); C_v1 = 1.10 × 55.65/91.2 = 0.671; **φV_n = 0.9 × 0.6 × 50 × (30 × 0.3125) × 0.671 = 169.9 kip**; φM_n = 1057.9 kip-ft (F4); I_y = 2(0.75)(10³)/12 + 28.5(0.3125³)/12 = 125.07 in⁴, r_y = √(125.07/22.97) = 2.334 in, J = (2 × 10 × 0.75³ + 28.5 × 0.3125³)/3 = 3.10 in⁴, h_o = 29.25 in, C_w = 125.07 × 29.25²/4 = 26 752 in⁶, r_ts = √(√(125.07 × 26 752)/232) = 2.808 in.
  - The warning lists r_x 9.11 (plates 12.63), k_des, Q_f, Q_w, W_no, S_w1 and Wt 55 lb/ft as parent values.
- **How verified:** headless Chromium, `file://`, origin/main vs branch, the 11 scenarios of H1 plus the v16 engine cases: only the built-up scenario moved (shear 224.5 → 169.9, flexure 1060.5 → 1057.9 F2 → F4, interaction). The v16 built-up cases (E.2, E.3, F.14, G.8A/B) enter h and their properties, so they are unchanged. Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam, list-input sbeam: pass; 0 console errors.
- **Saved data:** no key or field changed. A saved project with Built-up ticked now opens with the plate-derived h and constants for the properties it did not enter; its entered values are untouched.
- **Decision (pending engineer review):** no migration that keeps the old (parent-shape) values for saved built-up projects: the old values were the wrong section and unconservative in the check case. The properties listed in the warning (A, I_x, S_x, Z_x, r_x, k, Q, W_no, S_w1, Wt) are not replaced, only flagged, because the user may have entered the welded values on purpose elsewhere; the plate-girder input mode (next PR) computes all of them.
- **Open items:** singly symmetric built-up girders are not modelled (top and bottom flanges are the same plates here).

## 2026-11-07 — PR: claude/steelbeam-h3-plate-girder (PR #1017: https://github.com/mlococo88/All-Structural/pull/1017) — Plate-girder input: every built-up I-shape property computed from the plates (H3 part 2; new option, default off)

From the code-compliance review of 2026-11-07 (finding H3, the plate-girder builder). Follows H3 part 1 (#1012).

### H3-2. "Plate girder: every property from the plates"   [new option; no result change unless ticked]
- **Problem:** after H3-1, a built-up section still took A, I_x, S_x, Z_x, r_x, k, Q_f, Q_w, W_no, S_w1 and Wt from the parent rolled shape unless each was typed in (flagged by the H3-1 warning).
- **Governing provision:** section properties of three welded plates (doubly symmetric; welds neglected): AISC 360-16 Table B4.1b note on h; §F2.2 Eq. F2-7; §J10.2 (k for welded sections = flange face to weld toe); AISC Design Guide 9 (1997), torsional properties of a doubly symmetric I-shape: W_no = b_f h_o/4, S_w1 = t_f b_f² h_o/16.
- **Where (1):** `resolveSection`, inside the H3-1 block, anchor `/* H3-2 (2026-11-07): plate-girder input (S.section.plates)`. When `S.section.plates` is true (new field), every property not entered is computed:
```js
      if(S.section.plates){
        const Ixp=p.bf*(Math.pow(p.d,3)-Math.pow(hw,3))/12+p.tw*Math.pow(hw,3)/12,pg={A:Apl,Ix:Ixp,Sx:Ixp/(p.d/2),
          Zx:p.bf*p.tf*(p.d-p.tf)+p.tw*hw*hw/4,kdes:p.tf,
          Qf:(p.bf-p.tw)/2*p.tf*(p.d-p.tf)/2,Qw:p.bf*p.tf*(p.d-p.tf)/2+p.tw*hw*hw/8,
          Wno:p.bf*(p.d-p.tf)/4,Sw1:p.tf*p.bf*p.bf*(p.d-p.tf)/16,Wt:Apl*490/144};
        ['A','Ix','Sx','Zx','kdes','Qf','Qw','Wno','Sw1','Wt'].forEach(k=>{if(src[k]!=='ovr'){p[k]=pg[k];src[k]='plates';}});
        if(src.rx!=='ovr'){p.rx=Math.sqrt(p.Ix/p.A);src.rx='plates';}
      }
```
  (Q_f and Q_w follow the AISC shapes database definitions: Q_f at the flange over the web face, Q_w at mid-depth; checked on W8X67: 14.53 / 34.84 vs database 14.5 / 34.8.)
- **Where (2), UI:** Section & Material input, below Built-up (shown for I-shape families with Built-up ticked), anchor `/* H3-2: plate-girder input`. Override placeholders show the computed value for a property from the plates (anchor `/* H3: computed value shown for a built-up */`).
- **Where (3), display:** the Section Properties worked block (H3-1) also shows A, I_x, S_x, Z_x, r_x, k, Q_f, Q_w, W_no, S_w1, Wt.
- **Check case (AISC Design Examples v16.0, Example F.14):** Plate girder ticked, A572 Gr 50, d 66, b_f 14, t_f 2, t_w 0.5 (nothing else entered).
  - A = 2(14)(2) + 62(0.5) = 87.0 in²; I_x = 14(66³ − 62³)/12 + 0.5(62³)/12 = 67 293 in⁴ (F.14: 67 300); S_x = 2039 in³ (2040); Z_x = 14(2)(64) + 0.5(62²)/4 = 2272.5 in³ (2270); I_y = 915.3 in⁴ (915); J = 77.25 in⁴; h_o 64; r_ts 3.79 in; Wt 296 lb/ft.
  - φM_n (L_b 150 in, C_b 1.25, F4) = 7895.5 kip-ft (F.14: 7880, +0.2 %); φV_n (a = 298 in) = 439.9 kip (F.14: 440).
- **Decision (pending engineer review):** k defaults to t_f (no weld leg) in plate-girder mode; it lowers R_n in J10.2 and J10.3, so it is conservative; the user enters k = t_f + weld size to count the weld. Only doubly symmetric girders (equal flanges).
- **How verified:** origin/main vs branch, the 11 earlier scenarios and the v16 engine cases: identical (option off). A new plate-girder scenario (F.14 plates, 60 ft span) moves as expected (properties from the plates, self-weight 296 lb/ft). UI: the checkbox appears with Built-up, sets `section.plates`, worked lines shown. Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam, list-input sbeam: pass; 0 console errors.
- **Saved data:** new optional field `section.plates` in the saved state (absent = off, so every saved project opens as before). No key changed.

## 2026-11-07 — PR: claude/steelbeam-h2-h33-stations (PR #1023: https://github.com/mlococo88/All-Structural/pull/1023) — §H3.3 open-section torsion checked at every station, per element (flange tip, flange, web), with V(z) and M(z); web shear by VQ/It (H2; calculation change)

From the code-compliance review of 2026-11-07 (finding H2).

### H2. h33Check at every torsion station   [calculation change; more conservative in the check cases]
- **Problem:** `h33Check` took the torsional stresses at one station, `tor.crit`, picked by a torsion-only criterion (midspan for a midspan torque on fork supports, where θ′ = 0). The support, where the St-Venant shear and the flexural shear are both largest, was never checked. The web's flexural shear was the average V/(d t_w), not VQ_w/(I_x t_w), and the St-Venant shear G·max(t_f,t_w)·θ′ (the flange value) was added to it. The moment was the governing region's largest moment, not M at the station.
- **Governing provision:** AISC 360-16 §H3.3 (stresses combined at the same point; (a) yielding under normal stress φF_y, (b) shear yielding φ0.6F_y, (c) buckling); AISC Design Guide 9 (1997) Eqs. 4.1 (τ_t = Gtθ′), 4.3a (σ_w), 4.3b (τ_w), 4.5 (M/S), 4.6 (VQ/It). Example H.6 (v16) checks midspan and support separately.
- **Where (1):** `h33Check` replaced, anchor `/* ---- §H3.3 combination with the other member demands ----`.
- **Before (core):**
```js
  const fbx=(Math.abs(dem.Mux||0)*12)/p.Sx;
  const fvx=(Math.abs(dem.Vux||0))/(p.d*p.tw);
  const s=tor.crit;
  const sigW=kT*Math.abs(s.sigW),tauT=kT*Math.abs(s.tauT),tauW=kT*Math.abs(s.tauW);
  const fn=fa+fbx+fby+sigW;
  const fv=fvx+fvy+tauT+tauW;
```
- **After (core):** for every station z of `tor.st` (201 points), with {V, M} = `dem.vm(z)` (or the constant |V_ux|, |M_ux| when `vm` is absent):
```js
    const fbx=M*12/p.Sx,sigW=kT*Math.abs(s.sigW),fn=fa+fbx+fby+sigW;                       // flange tip, normal
    const fbF=V*Qf/(p.Ix*p.tf),tTf=kT*Math.abs(G*p.tf*th1),tW=kT*Math.abs(s.tauW),fvF=fbF+fvy+tTf+tW;  // flange, shear
    const fbW=V*Qw/(p.Ix*p.tw),tTw=kT*Math.abs(G*p.tw*th1),fvW=fbW+tTw;                    // web, shear
```
  and each is maximised over z: f_n (governing z_N), f_v = max(f_vf, f_vw) (governing z_V and element). DCR_N = f_n/(0.9F_y), DCR_V = f_v/(0.9·0.6F_y), unchanged; §H3.3(c) buckling (`h33Buckling`) uses the stresses of the governing normal station, unchanged. Q_f, Q_w from the section (database or plates); if missing, from the idealised plates.
- **Where (2):** `designAll`, per combination, anchor `/* H2: V(z), M(z) of this combination when the torsional span is the whole analysed beam`. `vm(z) = evalVM(z/12, cb.R, cb.f)` when the torsional span equals the analysed beam length (z = x); otherwise (an entered torsional span differing from the beam, e.g. one span of a continuous beam) the combination's |V|max and |M|max act at every station (conservative envelope). Member and batch modes pass the entered V_ux, M_ux (constant at every station, as before for M).
- **Where (3):** `buildDesignChecks`, the summary detail names the element and the governing z of the governing stress. Torsion tab: a note on the stations and Q values, the normal-stress block with its z and M(z), and a shear block with the flange and web lines each at its own z (anchor `/* H2: every station checked`). Old print-report note text updated.
- **Decision (pending engineer review):** where the torsional span is not the analysed beam, the largest |V| and |M| of the combination are combined with the torsional stresses at every station (envelope, conservative), as no mapping of torsion z to beam x is defined.
- **Check case 1 (review case):** W8X67 A992 (I_x 272, t_w 0.570, t_f 0.935, Q_w 34.8, Q_f 14.5), 30 ft simple span, fork supports (`conc_pp`), T_u = 10 kip-ft at midspan, 80 kip DL point loads at 1 ft and 29 ft, self-weight, combination 1.2D + 1.6L + 0.5S.
  - **Before:** station z = 180 in; f_n = 39.78 ksi, f_v = 20.39 ksi; **DCR 0.884 PASS**.
  - **After:** support z = 0, V = 97.21 kip, Gθ′ = 11.85 ksi/in: web f_v = 97.21 × 34.8/(272 × 0.570) + 11.85 × 0.570 = 21.82 + 6.75 = 28.57 ksi; 28.57/27.0 = **1.058 FAIL** (flange 16.63 ksi; normal 39.78 ksi at midspan, unchanged).
  - Combination 1.4D governs: **0.961 → 1.193** (web at the support, 32.21 ksi).
- **Check case 2 (AISC Design Examples v16.0, H.6):** W10X49 A992, 15 ft, P_u = 1.2(2.5) + 1.6(7.5) = 15 kip and T_u = 90 kip-in at midspan, fork supports, no self-weight.
  - **Before:** f_v = 3.49 ksi at midspan.
  - **After:** flange at the support = 0.630 + 10.07 + 0.56 = **11.26 ksi** (H.6: 11.4 ksi, chart-read θ′ = 0.28); web at the support 8.53 ksi; f_n = 40.89 ksi at midspan (H.6: 40.4, chart-read θ″), unchanged.
- **Check case 3 (member mode):** W8X67, M_ux 100 kip-ft, V_ux 60 kip, same torsion: f_v 13.14 → 20.22 ksi (web at the support).
- **How verified:** origin/main vs branch on the 13 earlier scenarios plus H.6 and a member-mode torsion case: only the torsion scenarios moved (torsion, plates, h6, memtor), in the §H3.3 shear values; f_n identical in every case; every other check identical; v16 engine cases identical. Torsion tab renders with 0 KaTeX errors. Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam, list-input sbeam: pass; 0 console errors.
- **Note:** for a section where the old average-shear value mixed with the flange St-Venant stress exceeded both new element sums at the same station, the new value can be lower; it is the DG 9 value per element.
- **Saved data:** none changed.

## 2026-11-07 — PR: claude/steelbeam-m1-stiffener-ist (PR #1028: https://github.com/mlococo88/All-Structural/pull/1028) — Transverse stiffener I_st per AISC 360-16 Eq. G2-13 (with I_st1 and ρ_w) (M1; calculation change, requirement display)

From the code-compliance review of 2026-11-07 (finding M1).

### M1. Minimum stiffener moment of inertia   [calculation change, more conservative]
- **Problem:** `stiffenerReq` gave I_st ≥ j b t_w³ (j = 2.5/(a/h)² − 2 ≥ 0.5) only, the AISC 360-10 form, presented as the §G2.3 requirement. AISC 360-16 §G2.3(e) requires I_st ≥ I_st2 + (I_st1 − I_st2)ρ_w, which is larger whenever V_r > V_c2. The value is a displayed requirement (no DCR uses it).
- **Governing provision:** AISC 360-16 §G2.3(e), Eqs. G2-13, G2-14, G2-15, with V_c1 (§G2.1), V_c2 (0.6F_y A_w C_v2, C_v2 per Eqs. G2-9 to G2-11), ρ_st, ρ_w and b_p as defined there.
- **Where (1):** `stiffenerReq`, anchor `/* M1 (2026-11-07): AISC 360-16 Sec. G2.3(e), Eq. G2-13`.
- **Before:**
```js
function stiffenerReq(p,stiff){
  ...
  return{j,b,ah,Ist:b*Math.pow(p.tw,3)*j,btLim:0.56*SQ(EKSI/p.mat.Fy)};
}
```
- **After:** `stiffenerReq(p,stiff,Vr,sh)` returns I_st2 (old value), I_st1 = h⁴ρ_st^1.3/40·(F_yw/E)^1.5, V_c1 = φV_n (the stiffened §G2.1 strength `sh`), V_c2 = φ·0.6F_y A_w C_v2 (`cv2Of` with the stiffened k_v), ρ_w = max(0, (V_r − V_c2)/(V_c1 − V_c2)), and I_st = I_st2 + (I_st1 − I_st2)ρ_w. Without a shear demand, I_st = max(I_st1, I_st2) (the User Note's conservative I_st1).
- **Where (2):** `stiffBlock`, anchor `const Vr=(D&&D.perCombo`: V_r = the largest |V_u| of the combinations (cases in member mode); the worked block shows G2-15, G2-14, V_c2, V_c1, ρ_w and G2-13 with values.
- **Decision (pending engineer review):** V_r is the largest V_u anywhere (one spacing is entered for the whole member, so every panel is taken at the worst shear: conservative). F_yst is taken equal to F_yw (ρ_st = 1.0), as the tool has no stiffener material input. ρ_w is not capped at 1.0 (a panel with V_r > V_c1 fails in shear anyway).
- **Check case (AISC Design Examples v16.0, G.8B end panel):** built-up d 36, b_f 16, t_f 1.5, t_w 5/16, h 33, A572 Gr 50, a = 42 in, V_r = 210 kip.
  - a/h = 1.273, k_v = 8.09; φV_c1 = 216.7 kip; C_v2 = 1.51 k_v E/((h/t_w)² F_y) = 0.635 (G2-11), φV_c2 = 0.9 × 0.6 × 50 × 11.25 × 0.635 = 192.9 kip; ρ_w = (210 − 192.9)/(216.7 − 192.9) = 0.719.
  - I_st2 = 0.5 × 33 × 0.3125³ = 0.504 in⁴; I_st1 = 33⁴/40 × (50/29000)^1.5 = 2.123 in⁴.
  - **Before:** I_st = **0.504 in⁴**. **After:** 0.504 + (2.123 − 0.504) × 0.719 = **1.667 in⁴**.
- **How verified:** engine call on G.8B (above); V_x tab renders the block with 0 KaTeX errors. origin/main vs branch on 15 scenarios + v16 engine cases: every check identical (no DCR uses I_st). Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam, list-input sbeam: pass; 0 console errors.
- **Saved data:** none changed.

## 2026-11-07 — PR: claude/steelbeam-m2-f13-proportions (PR #1039: https://github.com/mlococo88/All-Structural/pull/1039) — §F13.2 proportioning limits checked for built-up I-shapes and slender webs (M2; new check)

From the code-compliance review of 2026-11-07 (finding M2).

### M2. Proportioning limits (§F13.2)   [new check row; more conservative]
- **Problem:** the tool did not check the §F13.2 limits. A girder outside them (very slender web, too small a compression flange) was designed as if Chapters F and G applied. `flexMajorIC` caps a_w at 10 in R_pg without saying that a_w > 10 is outside the limits.
- **Governing provision:** AISC 360-16 §F13.2: for slender webs (h/t_w > λ_r = 5.70√(E/F_y), Table B4.1b case 15), (h/t_w)max = 12.0√(E/F_y) for a/h ≤ 1.5 (Eq. F13-3) and 0.40E/F_y for a/h > 1.5 (Eq. F13-4); unstiffened girders h/t_w ≤ 260; web area to compression flange area ≤ 10. Eq. F13-2 (I_yc/I_y) is for singly symmetric members, which the tool does not model.
- **Where (1):** new `f13Prop(p)`, anchor `/* M2 (2026-11-07): AISC 360-16 Sec. F13.2 proportioning limits`, just before `stiffenerReq`.
- **Where (2):** `buildDesignChecks`, anchor `/* M2: Sec. F13.2 proportioning limits (geometry only; no combination) */`: a check row "Proportioning limits [F13.2]", DCR = the largest ratio value/limit, tab Section Properties.
- **Where (3):** `buildSectionTab`, a section "Proportioning Limits (§F13.2)" before Resolved Properties, anchor `/* M2: Sec. F13.2 proportioning limits, worked */`: h/t_w and λ_r substituted, each limit with its value, limit, ratio and status.
- **Before:** no check. **After:** for built-up I-shapes (any web) and any I-shape with a slender web.
- **Decision (pending engineer review):** the 260 limit (unstiffened) and the a_w ≤ 10 limit are applied to every built-up I-shape, not only to slender webs (the paragraph that states them follows the slender-web limits; for a nonslender web they rarely govern). An unstiffened slender web is checked against Eq. F13-4 as well as 260 (no stiffeners, so a/h > 1.5).
- **Check case:** built-up (plate girder) h = 60 in, t_w = 3/16, b_f 16, t_f 1.5, unstiffened, F_y 50.
  - h/t_w = 60/0.1875 = 320 > λ_r = 5.70√(29000/50) = 137.3 → slender.
  - F13-4: 0.40 × 29000/50 = 232 → 320/232 = **1.379 FAIL**; 260 limit: 320/260 = 1.231 FAIL; a_w = 60 × 0.1875/(16 × 1.5) = 0.47 OK.
  - **Before:** no flag (the F5 / G2 results shown). **After:** Proportioning limits DCR **1.379 FAIL**.
  - Review built-up case (d 30, b_f 10, t_f 0.75, t_w 0.3125, unstiffened): h/t_w 91.2 ≤ 137.3 (not slender), 91.2/260 = 0.351 OK. G.8B (a = 42 in): a_w = 33 × 0.3125/(16 × 1.5) = 0.430, 0.043 OK.
- **How verified:** origin/main vs branch on 16 scenarios + v16 engine cases: the new row appears only for built-up sections (builtup, g8, plates, f13bad); every other check identical in all scenarios. Summary, Section Properties and Report show the row; 0 console errors. Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam, list-input sbeam: pass.
- **Saved data:** none changed.

## 2026-11-07 — PR: claude/steelbeam-m4-b1 (PR #1045: https://github.com/mlococo88/All-Structural/pull/1045) — Beam mode with axial compression: M_ux amplified by B1 (Appendix 8) in the §H1 interaction (M4; calculation change)

From the code-compliance review of 2026-11-07 (finding M4).

### M4. B1 amplification of the analysis moment   [calculation change, more conservative]
- **Problem:** in beam mode M_ux comes from the tool's first-order analysis and P_u is entered per combination. H1 used the first-order moment; the user cannot amplify the analysis moment, so P-δ was never included.
- **Governing provision:** AISC 360-16 §C1 (second-order effects) and Appendix 8: Eq. A-8-3 B1 = C_m/(1 − αP_r/P_e1) ≥ 1, α = 1.0 (LRFD); §8.2.1(b) C_m = 1.0 (transverse loading between supports, conservative); Eq. A-8-5 P_e1 = π²EI*/L_c1², EI* = EI for the effective length method.
- **Where (1):** `designAll`, per combination, block `/* interaction */`, anchor `/* M4 (2026-11-07): beam mode with axial compression`.
- **Before:**
```js
    const rx=C.flexGov?C.flexGov.dcr:0;
```
- **After:**
```js
    let rx=C.flexGov?C.flexGov.dcr:0;
    if(man.Pu>0&&C.phiPn>0&&D.Lcx>0&&p.Ix>0){
      const Pe1=Math.PI*Math.PI*EKSI*p.Ix/(D.Lcx*D.Lcx),Cm=1.0,den=1-1.0*man.Pu/Pe1;
      const B1=den>0?Math.max(1,Cm/den):Infinity;
      C.B1={B1,Pe1,Cm,Lc1:D.Lcx,Pr:man.Pu,rx0:rx,Ix:p.Ix};
      rx=rx*B1;
      if(!isFinite(B1))D.warns.push(/* P_u >= P_e1: unstable in the plane of bending */);
    }
```
  rx feeds H1-1a / H1-1b and H3-6 as before. The Mₓ flexure row is not amplified (with P_u > 0 the interaction, ≥ B1·rx, governs).
- **Where (2):** `buildInterTab`, per combination, anchor `/* M4: worked B1 */`: P_e1 and B1 worked with values; the M_rx/M_cx ratio is shown as B1 × the governing flexure DCR.
- **Decision (pending engineer review):** L_c1 = the compression effective length L_cx of Design Parameters (default the total beam length, × K_x): conservative where it exceeds the span. EI* = EI (effective length method, as the compression check uses K-factors). C_m = 1.0. B1 is applied to the analysis M_ux only: M_uy and member-mode moments are entered by the user and are taken as second-order already (as the User Manual says). Batch mode unchanged.
- **Check case:** default project, W18X50 A992, 20 ft simple span; P_u = 100 kip on 1.2D + 1.6L + 0.5S; φP_n = 156.96 kip (L_cx = L_cy = 20 ft); rx = 0.1162.
  - P_e1 = π² × 29000 × 800/240² = 3975 kip; B1 = 1.0/(1 − 100/3975) = 1.0258.
  - **Before:** H1-1a = 100/156.96 + 8/9 × 0.1162 = 0.637 + 0.1033 = **0.7403**.
  - **After:** 0.637 + 8/9 × (1.0258 × 0.1162) = **0.7430**.
- **How verified:** origin/main vs branch on 16 scenarios + v16 engine cases: only the axial scenario moved (its 1.2D + 1.6L interaction, 0.7403 → 0.7430). Interaction tab renders the B1 block, 0 KaTeX errors. Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam, list-input sbeam: pass; 0 console errors.
- **Saved data:** none changed.

## 2026-11-07 — PR: claude/steelbeam-m3-j10-more (PR #1056: https://github.com/mlococo88/All-Structural/pull/1056) — J10.4 web sidesway buckling, J10.1 flange local bending, and web local yielding for tensile forces (M3; new checks)

From the code-compliance review of 2026-11-07 (finding M3). Beam mode; member and batch modes unchanged.

### M3-1. §J10.4 web sidesway buckling at compressive point loads   [new check; more conservative]
- **Problem:** stated as "not checked". AISC 360-16 §J10.4 applies to compressive single forces where the loaded flange can move laterally relative to the tension flange; Example J.7 checks it.
- **Governing provision:** AISC 360-16 §J10.4: r = (h/t_w)/(L_b/b_f); (a) compression flange restrained against rotation, r ≤ 2.3: R_n = C_r t_w³ t_f/h² [1 + 0.4r³] (Eq. J10-6); (b) not restrained, r ≤ 1.7: R_n = C_r t_w³ t_f/h² [0.4r³] (Eq. J10-7); otherwise not applicable. C_r = 960 000 ksi when M_u < M_y at the load, 480 000 ksi otherwise; L_b = largest unbraced length along either flange at the load; φ = 0.85.
- **Where:** new `j10WSB(p,LbIn,Mu,mode)` after `j10WLC` (anchor `/* M3: Sec. J10.4 web sidesway buckling`); `designAll` J10 demands (anchor `/* M3: Sec. J10.4 web sidesway buckling, compressive point loads`), with M_u = `evalVM` at the load; `buildDesignChecks` row "Web sidesway buckling [J10.4]" (only when the beam has point loads); worked block and per-combination table in `j10More` (Concentrated Forces tab); new input "Flanges at point loads (J10.4)" in the Concentrated Forces input section.
- **New input (saved field `design.wsb`, absent = `env`):** `env` "not stated" = the lower of (a) and (b) where either applies (default); `rot` (a); `free` (b); `braced` (relative lateral movement restrained at the loads: not applicable).
- **Decision (pending engineer review):** the default `env` takes the lower available strength of (a) and (b) where either applies, since the tool does not know the restraint (conservative). Supports are not checked for J10.4: the flanges are taken as restrained there, as Chapter F already assumes torsional restraint at supports. L_b = max(top-flange L_b, bottom-flange L_b) of the Lateral Bracing input.
- **Check case (AISC Design Examples v16.0, J.7):** W24X55 A992, 20 ft, P_u = 66 kip at 8 ft (P_D 15 + P_L 30), top flange continuously braced (L_b = 20 ft, bottom flange).
  - r = 54.6/(240/7.01) = 1.595; M_u = 316.8 kip-ft (with self-weight 320.0) < M_y = 50 × 114/12 = 475 kip-ft → C_r = 960 000 ksi; C_r t_w³ t_f/h² = 960 000 × 0.395³ × 0.505/21.57² = 64.1 kip.
  - With `rot` (a), as J.7: R_n = 64.1 × (1 + 0.4 × 1.595³) = 168.4 kip, φR_n = **143.2 kip** (J.7: 142); DCR 66/143.2 = **0.461**.
  - With the default `env`: (b) governs, R_n = 64.1 × 0.4 × 1.595³ = 104.2 kip, φR_n = **88.6 kip**, DCR **0.745**.
  - **Before:** not checked (N/A text).

### M3-2. §J10.1 flange local bending for tensile forces   [new check]
- **Problem:** not checked. A tensile concentrated force (uplift reaction at a hold-down, upward point load) bends the flange locally.
- **Governing provision:** AISC 360-16 §J10.1: R_n = 6.25 F_yf t_f² (Eq. J10-1), φ = 0.90; R_n halved when the force is within 10t_f of the member end; the check is not needed when the loading length across the flange is < 0.15b_f.
- **Where:** new `j10FLB(p,endDistIn)` (anchor `/* M3 (2026-11-07): AISC 360-16 Sec. J10.1`); `designAll` J10 demands (anchor `/* M3: Sec. J10.1 flange local bending`); check row "Flange local bending [J10.1]" (only when a tensile force exists); table in `j10More`.
- **Decision (pending engineer review):** the 0.15b_f exemption is not taken (loading width unknown: conservative). A downward point load is taken as bearing on the top flange (compression); an upward load or uplift reaction as tensile.
- **Check case:** W18X50 A992 (t_f 0.570), 10 ft back span + 14 ft cantilever, default loads with LL 100 psf, l_b 4 in at supports; 1.2D + 1.6L + 0.5S: uplift at support A = 8.83 kip, at the end (0 < 10t_f) → R_n = 0.5 × 6.25 × 50 × 0.570² = 50.77 kip, φR_n = 45.69 kip, **DCR 0.193** (before: not checked).

### M3-3. §J10.2 web local yielding for tensile forces   [calculation change]
- **Problem:** WLY was skipped for uplift reactions and upward point loads (`dem=R>0?R:null`), although §J10.2 applies to tensile and compressive single forces.
- **Where:** `designAll` J10 demands, anchor `/* M3: web local yielding applies to tensile forces too`: WLY demand |F| (r.demY; r.tens marks tension); WLC stays compressive only. The WLY summary row and the J10 tables show |F| with "(tension)".
- **Check case (same uplift case):** support A, 8.83 kip tension: WLY φR_n = 114.1 kip, **DCR 0.077** (before: no WLY demand at A).

### How verified
- origin/main vs branch on 18 scenarios + v16 engine cases: new J10.4 rows in every scenario with point loads (j7, j7single, torsion, h6, j7rot), a new J10.1 row and tension WLY at support A in the uplift scenario; every other check and every existing J10.2/J10.3 value identical.
- Concentrated Forces tab renders the new section (0 KaTeX errors).
- Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam: pass.
- list-input sbeam: results and saved data identical; it reports page-text differences only (the new J10.4 input and the replaced "J10.4 is not checked" hint), which are intended.
- 0 console errors.
- **Saved data:** new optional field `design.wsb` (absent = `env`). No key changed. Old projects with point loads now show the J10.4 row (new check).

## 2026-11-07 — PR: claude/steelbeam-low-items (PR #1065: https://github.com/mlococo88/All-Structural/pull/1065) — Review LOW items L1–L7: Validation on v16 examples, minor-axis case 13, A500 note, C_b substitution, interpolated region boundaries, cantilever deflection 2ℓ, member-mode J10 distance (calculation changes: L2, L5, L6, L7)

From the code-compliance review of 2026-11-07 (LOW findings). One commit per item. L8 (the corrupt ASCE 7-16 reference PDF) is outside the repository: no change.

### L1. Validation tab on AISC Design Examples v16.0   [validation display only]
- **Where:** `runDesignExamples`, anchors `/* L1 (2026-11-07): values, grades and labels of AISC Design Examples v16.0` and `/* L1: further v16 anchors`; `buildValidTab` note and hint; the Report's Validation source line.
- **Before → after:**
  - F.2-2B: C15×33.9 A36, M_n 1740 → F_y 50, M_n 2300 kip-in (tool 2297.6).
  - F.7B: label HSS10×6×⁵⁄₁₆ → ³⁄₁₆; A500 Gr B, φM_n 57.0 → Gr C, M_n 66.3 kip-ft (tool 66.39).
  - H.5: Gr B, φV_n 61.4 / φM_n 353 / φT_n 251 → Gr C (H.5A, H.5C), 66.7 / 384 / 273 (tool 66.70 / 383.9 / 272.7).
  - G.8B k_v: a = 60 / 99 in (v14), 6.51 / 5.56 → a = 42 / 90 in, 8.09 / 5.67 (tool 8.11 / 5.68).
- **Added (v16):**
  - E.2: φP_n 500 (tool 498.0).
  - E.3: 318 (317.5).
  - E.9: 556 (555.6).
  - E.10: 151 (151.4).
  - F.14: φM_n 7880 kip-ft (7895.5) and φV_n 440 (439.9), through the plate-girder input.
  - G.8A: φV_n 176 (176.1).
  - G.8B end panel: φV_n 217 (216.7).
  - J.7: R_n WLY 248 (247.9), R_n WLC 282 (282.0), φR_n J10.4 142 (143.2).
  - Now 41 checks (was 30), all pass.
- The note now says v16.0. Cases where v16 uses a value that differs from 360-16 are left out: round A500 Gr C at 50 ksi (G.5, H.5B). The "not anchored" hint now lists F5, E4, J10.1 and the H1 composition only.

### L2. Minor-axis flexure of built-up I-shapes: Table B4.1b case 13   [calculation change, less conservative, code-required]
- **Problem:** `flexMinorIC` took the flange class from `classifyFlex`, which for built-up I-shapes is case 11 (λ_r = 0.95√(k_cE/F_L), the major-axis case). AISC 360-16 §F6.2 uses λ_pf, λ_rf of Table B4.1b, and case 13 covers flanges of all I-shaped sections and channels in flexure about the minor axis: λ_p = 0.38√(E/F_y), λ_r = 1.0√(E/F_y).
- **Where:** `flexMinorIC`, anchor `/* L2 (2026-11-07): minor-axis flexure of every I-shape and channel uses AISC 360-16 Table B4.1b case 13`.
- **Before:** `const Fy=p.mat.Fy,E=EKSI,cls=classifyFlex(p);`.
- **After:** the same call, copied, with the flange class replaced by case 13 limits (λ unchanged). Rolled shapes: case 10 has the same limits, so no value changes (only the case label 10 → 13).
- **Check case:** built-up (plate girder) d 30, b_f 16, t_f 0.5, t_w 0.3125, A572 Gr 50; λ = 16/(2 × 0.5) = 16.0.
  - **Before:** λ_r = 0.95√(0.415 × 29000/35) = 17.62 → M_n = 269.6 − (269.6 − 124.5)(16 − 9.15)/(17.62 − 9.15) = 152.3 kip-ft, **φM_ny = 137.0**.
  - **After:** λ_r = 1.0√(29000/50) = 24.08 → M_n = 269.6 − 145.1 × (6.85/14.93) = 203.0 kip-ft, **φM_ny = 182.7 kip-ft**.
- **Decision (pending engineer review):** the brief kept the conservative value unless the code permits otherwise. §F6.2 points to Table B4.1b, whose case 13 is the minor-axis case, so the code value is used.

### L3. A500 Gr C round: material edition note   [display only, no value changed]
- **Where:** Section & Material hint, anchor `/* L3 (2026-11-07): material edition note`.
- **Verified:** AISC 360-16 Commentary Table C-A3.1 (A500-13) gives F_y = 46 ksi for round Gr C. The v16.0 Design Examples (Manual 16th Ed., AISC 360-22) use 50 ksi. The ASTM A500-18 text itself is not among the references, so the change to 50 ksi could not be verified against A500-18.
- **Decision (pending engineer review):** 46 ksi kept (conservative); the hint states both values and their sources.

### L4. C_b worked step with the moments substituted   [display only]
- **Where:** the live per-combination M_x section (later override), anchor `/* L4 (2026-11-07): the moments substituted`. It now shows 12.5(M_max)/(2.5(M_max) + 3(M_A) + 4(M_B) + 3(M_C)) with values, plus the variables (§6), as the earlier dead copy did.
- **Check:** 2-span W16X26 (review case), worst window: 12.5(119.9)/(2.5(119.9) + 3(52.5) + 4(119.9) + 3(52.5)) = 1.370 (after L5).

### L5. Moment-region boundaries at the interpolated zero of M   [calculation change, slightly more conservative]
- **Problem:** `flexRegions` put the boundary between a positive and a negative region at the midpoint of their end stations. Near-zero stations were absorbed into one region, so the boundary could sit up to a station spacing off (18.85 ft instead of 18.75 ft).
- **Where:** `flexRegions`, anchor `/* extend adjacent regions to meet at the inflection point. L5 (2026-11-07)`. The search starts at the last station of the region whose |M| exceeds the tolerance, and finds the first sign change; the zero is linearly interpolated there. Fallback: the old midpoint.
- **Before:** `const mid=(regs[i].x2+regs[i+1].x1)/2;regs[i].x2=mid;regs[i+1].x1=mid;`
- **Check case (review 2.2):** W16X26, two 25 ft spans, w_u 1.535 klf, L_b,bot 25 ft, calculated C_b.
  - The negative region becomes 18.75–31.25 ft (was 18.85–31.35 ft); the exact inflection point is 0.75L = 18.75 ft.
  - C_b 1.382 → **1.370**; φM_n 39.13 → **38.77 kip-ft**; DCR 3.065 → **3.093**.
  - The cantilever scenario moves similarly: positive region 0–18.3 ft → 0–18.2 ft, DCR 0.1781 → 0.1782.

### L6. Cantilever deflection limit with ℓ = 2 × cantilever length   [calculation change, less conservative, code-required]
- **Verified:** IBC 2018 Table 1604.3, footnote **i** (the review called it note h): for cantilever members, l is taken as twice the length of the cantilever.
- **Where:**
  - new `cantSpanF(i)` before `stationList`, anchor `/* L6 (2026-11-07): IBC 2018 Table 1604.3 footnote i`: a span with a free end node;
  - the service deflection loop in the analysis (`res.svc`) and `applyCompositeDeflection`: `lim = (cant?2:1)*L/den`;
  - member-mode `memberDefl` (configs "cantilever, uniform" and "cantilever, tip point load"), with the worked line showing 2L;
  - Serviceability tab: a note per cantilever span.
- **Check case:** 20 ft back span + 6 ft cantilever (default loads, CbMode calc), 1.0D + 1.0L, L/240: Δ_tip = 0.0500 in.
  - **Before:** limit 6 × 12/240 = 0.300 in, ratio **0.167**.
  - **After:** 2 × 6 × 12/240 = 0.600 in, ratio **0.083**.
  - Uplift case (14 ft cantilever, L/360): 0.467 → 0.933 in, ratio 1.403 → 0.702.
- **Decision (pending engineer review):** the engineer's list asked for the IBC footnote. It is applied as written; it doubles the cantilever limit.

### L7. Member mode: J10 distance from the member end   [calculation change where used; new optional input]
- **Problem:** member mode had Location interior / end only. A force between d/2 and d from the end needs Eq. J10-3 for web local yielding (≤ d) but Eq. J10-4 for crippling (≥ d/2); the old "end" took J10-5 for crippling (conservative), and "interior" took J10-2 for yielding (unconservative).
- **Where:** member design, anchor `/* L7 (2026-11-07): an entered distance from the member end`; input "Distance from member end" (new field `member.j10.dist`, in; blank = as before), anchor `/* L7: optional distance from the member end */`.
- **Check case:** W14X48 A992 (d 13.8, k 1.19, t_w 0.34), l_b 4 in, R_u 40 kip, 10 in from the end (d/2 = 6.9 < 10 ≤ d).
  - **Before ("end"):** WLY J10-3 R_n = 118.6 kip; WLC J10-5b R_n = 104.2, DCR 40/(0.75 × 104.2) = **0.512**.
  - **After (10 in):** WLY J10-3 118.6 kip; WLC J10-4 R_n = 202.7, DCR **0.263**.
  - With "interior" before: WLY J10-2 (5k), unconservative; after: J10-3.

### How verified
- origin/main vs branch on 18 scenarios + the v16 engine cases. Only these moved:
  - twospan (L5): C_b, φM_n, DCR;
  - cant (L5 region boundary, L6 limit);
  - uplift (L6 limit).
- Every other check is identical. L2 and L7 were checked by direct engine calls (above); the Validation tab runs 41 checks, all passing.
- Mₓ tab: 0 KaTeX errors.
- Kit: check-syntax, steel-beam-builtup 11/11 and phone-layout sbeam pass.
- project-library steelbeam and list-input sbeam report only the case label of the minor-axis flange class (10 → 13, L2) and the intended page-text changes (Validation note, hints). Computed results and saved data are identical.
- 0 console errors.
- **Saved data:** new optional field `member.j10.dist` (absent = old behaviour). No key changed.

## 2026-11-07 — PR: claude/steelbeam-tfa-option (PR #1073: https://github.com/mlococo88/All-Structural/pull/1073) — Tension field action option per §G2.2, interior panels only (TFA; new option, default off)

From the code-compliance review of 2026-11-07 (SUGGESTION: G2.2 tension field action).

### TFA. Optional §G2.2 shear strength for interior web panels   [new option; no result change unless ticked]
- **Problem:** the tool used §G2.1 only (conservative). AISC 360-16 §G2.2 permits tension field action in interior web panels with a/h ≤ 3; Example G.8B panel 2 depends on it (G2.1 gives 181.5 kip, below V_u = 184 kip).
- **Governing provision:** AISC 360-16 §G2.2.
  - Eq. G2-6: V_n = 0.6F_yA_w when h/t_w ≤ 1.10√(k_vE/F_y).
  - Eq. G2-7 when 2A_w/(A_fc + A_ft) ≤ 2.5, h/b_fc ≤ 6.0 and h/b_ft ≤ 6.0: V_n = 0.6F_yA_w[C_v2 + (1 − C_v2)/(1.15√(1 + (a/h)²))].
  - Eq. G2-8 otherwise.
  - C_v2 per Eqs. G2-9 to G2-11. V_n may be taken as the larger of G2.1 and G2.2. G2.2 covers interior panels only.
- **Where:**
  - new `shearTFA(p,stiff,sh)` and `tfaBlock` before `stiffenerReq` (anchor `/* TFA (2026-11-07, option, default off)`);
  - `designAll`: `D.tfa`, and per combination the split into end and interior panels (anchor `/* TFA: end panels (within a of a support or a member end) keep G2.1`);
  - `buildDesignChecks` Shear Vₓ row: the governing panel's demand, strength and reference (anchor `/* TFA: the governing panel's demand and strength */`);
  - V_x tab: the worked G2.2 block and a per-combination "Shear by panel type" block;
  - input "Tension field action (§G2.2)" under Web Stiffeners (beam mode).
- **Behaviour with the option on (I-shapes with stiffeners, a/h ≤ 3):**
  - Stations within a of a support or a member end are end panels: §G2.1.
  - Other stations: φ × max(V_n,G2.1, V_n,G2.2).
  - DCR = the larger of the two panel DCRs.
- **Decision (pending engineer review):** off by default (the engineer chooses per project). End panels are taken as every panel within a of any support (interior supports of continuous beams included; conservative) or of a member end. One stiffener spacing applies to the whole member, as before. The §G2.3 stiffener requirement stays on the §G2.1 basis (smaller V_c1, larger ρ_w: conservative). Member and batch modes unchanged.
- **Check case (AISC Design Examples v16.0, G.8B panel 2):** built-up d 36, b_f 16, t_f 1.5, t_w 5/16, h 33, A572 Gr 50, a = 90 in.
  - a/h = 2.727, k_v = 5 + 5/2.727² = 5.672; h/t_w = 105.6 > 1.10√(5.672 × 29000/50) = 63.1; 1.37√(k_vE/F_y) = 78.6 < 105.6 → C_v2 = 1.51 × 5.672 × 29000/(105.6² × 50) = 0.4455 (G2-11).
  - 2A_w/(A_fc + A_ft) = 2 × 11.25/48 = 0.469 ≤ 2.5 and h/b_f = 2.06 ≤ 6 → G2-7: V_n = 0.6 × 50 × 11.25 × [0.4455 + 0.5545/(1.15 × √(1 + 2.727²))] = 206.4 kip.
  - **Before (G2.1 only):** φV_n = **181.5 kip**. **After (option on, interior panel):** φV_n = 0.9 × 206.4 = **185.7 kip** (G.8B: 185).
- **How verified:** engine call (above); origin/main vs branch on 18 scenarios + v16 engine cases: identical (option off). With the option on (60 ft built-up girder, a = 90 in, UDL) the end panel governs and the Shear Vₓ value is unchanged; only its detail (end panel, x) is added. V_x tab: 0 KaTeX errors. Kit: check-syntax, steel-beam-builtup 11/11, project-library steelbeam, phone-layout sbeam: pass. list-input sbeam: its differences are those already merged earlier today (minor-axis case label, J10.4 and Validation text); nothing from this change. 0 console errors.
- **Saved data:** new optional field `design.stiff.tfa` (absent = off). No key changed.

## 2026-11-07 — PR: fix/report-plaintext-tex (PR #1138: https://github.com/mlococo88/All-Structural/pull/1138) — the plain text this tool compares keeps its pre-TXP form (shared/steps.js TXP; no change on screen or in print)
### Where
- the worked-equation step notes ("where …", `$…$` as text). Anchor text: `legacy` next to the call below.
- Before: `'+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t))).replace(/\u00A7(?=[A-Za-z])/g,'\u00A7\u2060'):''};   /* a code section "§G2.1" is not a step reference (shared/report.js reads "§<id>" in notes) */`
- After: `'+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t,{legacy:true}))).replace(/\u00A7(?=[A-Za-z])/g,'\u00A7\u2060'):''};   /* a code section "§G2.1" is not a step reference (shared/report.js reads "§<id>" in notes)`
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

## 2026-11-08 — PR: nl-sbeam (PR #1207: https://github.com/mlococo88/All-Structural/pull/1207) (SBNL-1: long notes as a bold lead and a list — input panel, Summary warnings, Load Derivation, Analysis, Section Properties, Vᵧ / Compression / Torsion / Concentrated Forces / Interaction, member-mode Serviceability; display only, no result change)

### SBNL-1. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07/08):** "There are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Approved for all apps. Part 1 of 2 (the Mₓ / composite, Schematic composite drawings, Validation, Batch, Sensitivity and ASCE 7 hand-off notes follow in SBNL-2).
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a one-line bold lead, then a list with bold lead words; an action item ("Input needed: …", "Thicken the web …") is its own warning-style line at the top. Every sentence, number, citation and link is kept, in the same order; new lead words carry no digits, so the digit sequence of every tab and of the Report is unchanged.
- **New helper** (after `function el(`), anchor `/* SBNL (2026-11-08, engineer:`:
  ```js
  function sbNL(lead,items,o){o=o||{};const L=o.ol?'ol':'ul';
    const li=(items||[]).filter(Boolean).map(x=>'<li>'+(Array.isArray(x)?'<b class="sbNLk">'+x[0]+'</b> '+x[1]:x)+'</li>').join('');
    return (o.act||[]).filter(Boolean).map(a=>'<div class="sbNLa">'+a+'</div>').join('')+(lead?'<div class="sbNLl">'+lead+'</div>':'')+(li?'<'+L+' class="sbNLu">'+li+'</'+L+'>':'');}
  const SB_NLW=new Map();
  function sbWarnEl(n,cls){cls=cls||'warnBox';const f=SB_NLW.get(n);return f?el('div',cls+' sbNL',sbNL(f[0],f[1],f[2])):el('div',cls,n);}
  ```
  A note becomes `el('div','note sbNL',sbNL(lead,[[leadWords,text],…],{act:[…]}))` (`'hint sbNL'`, `'warnBox sbNL'`, `'errBox sbNL'`, `'okBox sbNL'` likewise). `null` items are skipped (conditional facts).
- **Warnings whose string is read elsewhere** (`AN.warns`, `AN.bracingNotes`, `D.warns`, `C.torsBlocked`: the Summary list, the Excel export, hashes): the string is **byte-identical**; its display form is stored beside it with `SB_NLW.set(<the same string>,[lead,items,opts])` and drawn by `sbWarnEl(n)` (falls back to the old `el('div','warnBox',n)` when there is none). Render sites changed: every `AN.warns.forEach(…el('div','warnBox',n)…)`, `AN.bracingNotes.forEach(…)`, `D.warns.forEach(…)` and `if(C.torsBlocked)body.appendChild(el('div','errBox','Torsion: '+C.torsBlocked))` → `sbWarnEl(…)`.
- **CSS** (after `.okBox{…}`), tool-scoped, colours inherited from the box; the action line uses the tool's warnBox colours; print keeps a list item on one page:
  ```css
  .sbNL .sbNLl{font-weight:700;margin:0 0 1px}
  .sbNL .sbNLu{margin:2px 0 3px;padding-left:18px}
  .sbNL .sbNLu>li{margin:1px 0}
  .sbNL .sbNLa{font-weight:700;color:#7C4A03;background:#FEF6E7;border:1px solid #F0C36D;border-radius:4px;padding:2px 6px;margin:1px 0 4px}
  .okBox.sbNL .sbNLu,.errBox.sbNL .sbNLu{font-weight:400}
  @media print{.sbNL .sbNLu>li{break-inside:avoid}}
  ```
- **Report** (`sbrTab` walker, before `if(cl.contains('note')||cl.contains('hint')||…`): an `.sbNL` element prints as one Report note per part — action line, lead, then each item as "• lead words text"; the box prefix ("Warning: ", "Error: ", "OK: ") goes on the first part; a part in a warnBox / errBox, or an action line, keeps `warn:true`.
  ```js
  if(cl.contains('sbNL')){flush(c);
    const pre=cl.contains('errBox')?'Error: ':cl.contains('warnBox')?'Warning: ':cl.contains('okBox')?'OK: ':'',w=cl.contains('warnBox')||cl.contains('errBox');let first=true;
    Array.from(ch.querySelectorAll('.sbNLa,.sbNLl,.sbNLu>li')).forEach(p=>{const t=sbrText(p);if(!t)return;c.list.push({type:'note',warn:w||p.classList.contains('sbNLa'),text:(first?pre:'')+(p.tagName==='LI'?'• ':'')+t});first=false;});return;}
  ```
- **Notes changed** (anchor = the old opening text → new lead → item lead words). Exact before / after: the PR diff.
  1. Input, Section & Material, property overrides: "Blank = database value" → "Property overrides:" → Blank / Slenderness ratios / Units.
  2. Input, Tributary Load Generator: "Generated loads appear locked…" (lead) → Derivation / Model / Continuity effects.
  3. Input, Applied Loads: "Signs: transverse loads positive DOWN" → "Load table conventions:" → Signs / Units / "All" (entire beam).
  4. Input, Manual Member Demands (`secManualDemands`): "The model is planar, so axial force…" → "Enter here what the planar model cannot generate:" → Why / Styling / Second-order effects.
  5. Input, Lateral Bracing (`secBracing`): "The engine picks the compression flange…" → "How bracing is applied:" → Compression flange / Inflection point / Calculated Cᵇ.
  6. Input, Web Stiffeners (`secStiffeners`): "kᵥ = 5 + 5/(a/h)²" → "How the spacing is used:" → kᵥ / Single spacing / Tension field action.
  7. Input, Torsion (`torsionInputs`): "Warping-free ("fork") supports…" → "End restraint against warping:" → Warping-free supports / Warping-fixed ends / The difference is large.
  8. Summary, member mode (`buildSummaryTab`): "Member check mode." → Scope / No structural model was solved.
  9. Summary, Entered Demands & Self-Weight: "Flexure and shear DCRs use Mᵤₓ + ΔMᵤₓ…" (lead) → Effect / If self-weight opposes.
  10. Load Derivation 1 (`buildDeriveTab`): "One-way tributary model:" → Deck / Line load / Deck continuity.
  11. Analysis Results diagrams (`buildAnalysisTab`): "Interactive: hover for values…" → "Interactive plots:" → Mouse / Legend / Grey dashed / Envelope band.
  12. Section Properties (`buildSectionTab`): §F13.2 errBox → lead "The section is outside the §F13.2 proportioning limits." + action line "Thicken the web, …" + Effect; built-up "properties computed from the plates" (`<br>` lines → one item per property); "h clear is the clear web depth…" → Value / To model a built-up plate girder; HSS "Flat widths use the AISC convention…" → "HSS wall and flat widths:" → Flat widths / A500.
  13. `sectionWarnings`, built-up stale properties (`AN.warns`, display form via `SB_NLW`): action line "Input needed: enter the properties listed below for the welded section." → lead "Built-up section: these properties were not entered and are still the values of the parent shape …:" → one item per property → Enter them / Computed from the plates where not entered.
  14. `naBox` (every "— not evaluated." box: Mᵧ, Vᵧ, Compression, Torsion, J10 (HSS, no bearing length)): lead "<what> — not evaluated." → Why / Dashboard.
  15. Compression (`buildCompTabCore`): channel errBox → lead + action line "Check the member in a program that covers §E4, or use an I-shape or HSS." + Why; "How AISC 360-16 handles slender compression elements." → Stress / Area / Q-factor method / Older calculations; okBox "Classified slender, but no area is removed." → Every element / Why / So; column curves "Each curve is φPₙ re-solved…" → "Reading the column curves:" → Curves / Dashed verticals / Diamonds / Star.
  16. Compression, cross section (`xsecBlock`, live copy): "Drawn to scale from the resolved dimensions…" (lead) → Plot / the caller's note.
  17. Compression, Axial Tension (`tensionSections`): "Design tensile strength φₜPₙ = …" (lead) → Not checked / Combined tension and flexure.
  18. `D.warns` (display form via `SB_NLW`): "Axial TENSION (Pᵤ < 0) is entered for: …" → action line "Input needed: …" (only when Aₙ or U is blank) → Checked / Assumed / Limited / Not checked / Interaction / Stress sum; "Wind imported from the ASCE 7-16 hand-off…" → If this member is a component / Those pressures; "§H3.3(c) open-section torsion, buckling: …" → Check / Stresses / Worst / Basis.
  19. `AN.bracingNotes` (display form via `SB_NLW`): "Negative moment exists … but no bottom-flange unbraced length is entered." → Default / Why.
  20. Torsion (`buildTorsTab`): "Open-section torsion is not evaluated." → action line "Input needed: enable Open-section torsion (DG 9) …" + Why; the two "Open sections are extremely inefficient in torsion." boxes → For scale / If torque is unavoidable, and Why / If this check governs; "Checked at all N torsion stations…" → "Stations and flexural shear:" → Stations / Flexural shear; "Stresses are combined conservatively…" → "How the stresses are combined:" → Combination / Stations / Stresses checked.
  21. Interaction / Torsion errBox (`'Torsion: '+C.torsBlocked`, display form via `SB_NLW`): "Torsion: torsion on an open section (I-shape or channel) is outside the scope of this tool." → Why / Instead.
  22. Concentrated Forces (`j10More`): "J10.4 is checked at the compressive point loads…" → Supports / Restraint / Lᵇ; "J10.1 is checked where the concentrated force is tensile…" → Strength / Not taken / Web local yielding.
  23. Interaction (`buildInterTab`): "Mᵣₓ/Mᶜₓ is taken as the governing major-axis flexural DCR…" → Why this is safe / HSS torsion; "The green boundary is Eq. H1-1a…" → "Reading the interaction diagram:" → Green boundary / Points / Horizontal axis / Eq. H3-6.
  24. Vₓ, stiffeners (`stiffBlock`): "The stiffeners do not change the shear strength here." → Why / kᵥ.
  25. Member-mode Serviceability (`buildMemDeflSection`): "Deflection — not evaluated." → action line "Input needed: enable the check in the Deflection Check section …" + Why / Dashboard; "This is a closed-form deflection…" → Load / Configuration.
- **Not changed (decisions, pending engineer review):**
  1. The User Manual's paragraphs (manual prose; a separate document-style tab) and its disclaimer.
  2. Short notes (under ~200 characters) whose "3 sentences" come from abbreviations ("Eq.", "Ch.", "App."), e.g. the Vₓ "Shear per G2.1(b) …" line, the F13.2 worked line, the A500 / Section Properties header line, the Torsion "No Tᵤ was entered" box.
  3. Notes in function copies that are no longer called (the last definition wins, see O4): left as they are.
  4. The Mₓ / composite, Schematic composite drawings, Validation, Batch, Sensitivity and ASCE 7 hand-off notes: SBNL-2.
- **Open item (not changed, §4/§9):** the Web Stiffeners hint keeps "Tension field action (§G2.2) is not used." although the TFA option (#1073) can now be ticked just above it; the wording should read "is not used unless the option above is ticked". Raised for the engineer; the text is kept as it was.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** default project, Interaction tab, card 2: before one 481-character paragraph; after the lead "Reading the interaction diagram:" and four bullets (Green boundary / Points / Horizontal axis / Eq. H3-6) with "P_r/P_c = 0.2", "Eq. H1-1a/b", "T_u > 0.2φT_n" unchanged. Report: the same lead and four "• " lines.
- **How verified:** headless Chromium, origin/main vs the branch, pinned libraries, 12 states (default, two-span calculated Cᵇ, cantilever, member mode with tension, member mode channel with torsion, composite, composite member, open-section torsion, HSS, built-up girder with stiffeners and TFA, point load without bearing length, batch): `AN` identical (deep JSON compare); the digit sequence of the input panel, every output tab and the Report identical in all 12 states; 0 KaTeX errors; 0 console errors. Validation 41/41. Screenshots at 1440 and 390 px. Tests: check-syntax; steel-beam-builtup 11/11; phone-layout sbeam; project-library steelbeam ALL PASS; list-input sbeam: only note text differs from its recorded baseline (plus the minor-axis flange case label 10 → 13 already reported since L2, #1065).
- **Other copies:** none.

## 2026-11-08 — PR: nl-sbeam-2 (PR #1212: https://github.com/mlococo88/All-Structural/pull/1212) (SBNL-2: long notes as a bold lead and a list — Mₓ / composite, Schematic composite drawings, composite inputs, construction stage, Validation, Batch, Sensitivity, ASCE 7 hand-off; display only, no result change)

### SBNL-2. Long notes split into a lead line and a list (part 2 of 2)   [display only] [no result change]
- **Request:** as SBNL-1 (#1207). Same rule, same helpers (`sbNL`, `SB_NLW` / `sbWarnEl`, the `.sbNL` CSS and the `sbrTab` Report branch from SBNL-1); nothing new in the helpers.
- **Notes changed** (anchor = the old opening text → new lead → item lead words). Exact before / after: the PR diff.
  1. Validation (`buildValidTab`): "Two independent test families run live…" (lead) → items "(1) closed-form mechanics benchmarks…" / "(2) AISC Design Examples…"; "Anchored by the v16.0 examples above…" → action line "REVIEW: hand-check the routes not independently anchored before relying on them in production." → "Coverage of the published anchors:" → Anchored by the v16.0 examples above / Still not independently anchored / These; "A second commercial AISC 360-16 implementation…" (lead) → one item per route; "These are agreement checks against another program…" (lead) → Caution / Role / Composite case; "No published worked example for open-section torsion is embedded" → action line "REVIEW: verify against DG 9 by hand before relying on the result in production." → Why / These.
  2. Batch Results (`buildBatchTab`): "Sorted worst first; …" → Colours / Hover / Dashed line; "→ Import loads that member…" → "Row buttons and units:" → → Import / The printer icon / Capacities; "Each row runs: …" → one item per check family; "Not checked in batch:" → one item per item not checked → Instead.
  3. Mₓ, composite (`buildMxTab`): okBox "Composite action is enabled." → Positive moment / Negative-moment regions and the construction stage / Lateral-torsional buckling; warnBox "Composite scope." → Checked here / Serviceability tab / Not checked / Shear.
  4. Mₓ, stud curve (`studCurveBlock`): "Every point is the §I3.2a plastic distribution…" (lead) → Stud count / At zero studs / If the beam is unbraced before the slab cures.
  5. Mₓ, capacity envelope (`capEnvBlock`): "The green step is the available φMₙ…" → "Reading the capacity envelope:" → Green step / Dotted grey lines / Blue trace.
  6. Mₓ, construction stage (`constructionStage`, live copy; `out.notes`, display form via `SB_NLW`, the note string read by the Excel export unchanged; render `cs.notes.forEach(…sbWarnEl(n,'note'))` in the live `buildConstrSections`): "The construction unbraced length defaults to the full span." → Not inherited / If the deck is attached as it is laid.
  7. Schematic, composite elevation (`compElevBlock`): "Drawn to scale (equal x and y scales); drawing only." → Entered values / Studs / Not entered.
  8. Schematic / Mₓ, composite cross section (`compXsecBlock`, live copy): "Drawn to scale … from the resolved geometry." → Slab width / Colours (not in geometry-only view) / Metal deck and Rib spacing (with a deck only).
  9. Input, Composite Action: okBox "Inherited from the rest of the model — …" (its "•" lines joined by `<br>` → a real list, one item per inherited value); hint "Which loads act after the concrete cures?" → Ticked loads / Everything else / Default.
  10. Summary, Sensitivity (`buildSensSection`): "Each input below is changed by ±10% on its own and the whole model is re-solved." → Engine / Held fixed; "±10% is a probe, not a code requirement." → Section properties / Where a row says the governing check changes.
  11. ASCE 7-16 hand-off import (`Not in this hand-off:` box): action line "Apply C&C, drift and unbalanced loads by hand where this beam needs them." → Components and cladding / Snow drift and unbalanced snow / Sent.
- **Not changed (decisions, pending engineer review):** as SBNL-1 (User Manual prose; short notes whose sentence count comes from abbreviations; uncalled function copies). Also the batch input hint "1. Download the template, 2. fill in one row per member, 3. upload it back." (already a numbered sequence, 156 characters), the Torsion "§H3.3 requires the torsional stresses to be added…" note (one sentence, one fact) and the Serviceability "The Total row adds the residual…" note (two sentences, 213 characters).
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** composite project (W16X26, 30 ft, tributary 4 + 4 ft), Mₓ tab, Moment Capacity vs Stud Count: before one 554-character paragraph; after the lead "Every point is the §I3.2a plastic distribution re-solved at that stud count — it is the capacity, not a sketch." and three bullets (Stud count / At zero studs / If the beam is unbraced …), "about 1% below φFᵧZₓ" unchanged.
- **How verified:** headless Chromium, origin/main vs the branch, the 12 states of SBNL-1: `AN` identical; the digit sequence of the input panel, every output tab and the full Report text (`SharedReport.text`) identical; 0 KaTeX errors, 0 console errors; Validation 41/41. Tests: check-syntax; steel-beam-builtup 11/11; phone-layout sbeam; project-library steelbeam ALL PASS; list-input sbeam: only note text differs from its recorded baseline (plus the minor-axis flange case label 10 → 13 already reported since L2, #1065).
- **Other copies:** none.

## 2026-11-08 — PR: nl-sbeam-b (PR #1223: https://github.com/mlococo88/All-Structural/pull/1223) (SBLP: the Summary checks as a left column from 1200 px, as Retaining Wall / Spread Footing / Light Pole / Shear and Moment Diagrams / Base Plate)   [display only; no result change]

### SBLP. Check summary column on the left at 1200 px and wider   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel to the tools that have summary / result cards, as in Retaining Wall (#959, #984), Spread Footing (#988), Light Pole (#991, #994/#997), Shear and Moment Diagrams (#1130) and Base Plate (BPLS #1199).
- **What changed (screen only):**
  - At **1200 px and wider** a new left column `#sbDashCol` (left of the input panel; **240 px** from 1200 to 1499 px, **280 px** from 1500 px) lists every check of the Summary tab: one compact chip per check (status dot, name, D/C to 2 decimals or "—", PASS / FAIL / N/A). Head: « button, "Checks", and "n FAIL" (red) or "max D/C" (green). Batch mode: one chip per member (governing DCR, status), as the Batch Results.
  - The input panel takes 33 % of the width left beside the column (`calc((100% − column) × .33)`, its 340–460 px limits unchanged); the output panel takes the rest.
  - **Click a chip** (or Enter / Space: chips are buttons): opens and scrolls to the card that works the value (`sbdChkTarget` → `sbdGoto`, the D11 "Worked in" targets; service deflection chips → the Service card `sv_<id>`), or the check's tab when no card is mapped (model stability, ΣR = ΣF, member-mode equilibrium, N/A checks). Batch chips open Batch Results.
  - « shrinks the column to a 42 px strip (vertical title and count); » opens it. With validation blockers the column says "No results: the model is not valid. See the message on the output tab."
  - The column follows every recalculation (`schedule`) and every tab rebuild (`buildTabs`).
  - **Below 1200 px nothing changes** (no column; tablet and phone layouts and order as before). The column is `noPrint` and hidden in print; the Summary tab, the Report and Print are unchanged.
- **Where:**
  - CSS: after `@media print{.govStrip{display:none!important}}`, the block starting `/* SBLP (2026-11-08, engineer: the left summary panel`.
  - HTML: first child of `<div id="main">`: `<aside id="sbDashCol" class="noPrint" aria-label="Check summary">` with `#sbDashHead` (`#sbDashTgl`, `#sbDashTtl`, `#sbDashCnt`) and `#sbDash`.
  - JS: new `sbSumChecks()` before the live `buildSummaryTab`: the check list that `buildSummaryTab` built inline, moved out unchanged (pure refactor) with three extra fields for the column only (`ch` = the design check, `dcr`, `sec` = the Service card); `buildSummaryTab` now calls it after the member-mode box. New before `updateGovStrip`: `const SBLP={key:'sbd_dashCollapsed_v1'}`, `sbDashColl(v,save)`, `sbDashRender()` and a start-up IIFE that reads the key and wires «. `sbDashRender();` after `updateGovStrip()` in `buildTabs` and before it in `schedule`.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). The column shows the Summary chips' values.
- **Saved data (§5):** no key or format changed. New per-browser UI key **`sbd_dashCollapsed_v1`** ('1' = shrunk, '0' = open), tool-prefixed, written only when « / » is clicked; not part of the project, the autosave or the export.
- **Decisions (pending engineer review):**
  1. Breakpoints and widths as SFLB / SMLS / BPLS.
  2. The Summary tab keeps its own chips and tables.
  3. Chips list what the Summary chips list, including Model stability, ΣR = ΣF and the per-span service deflection checks; reference and governing combination are in the tooltip.
  4. Phone and tablet (below 1200 px) unchanged, including the order (inputs first, then the output tabs).
- **Check case (default project, W18X50, 20 ft):** 15 chips: Model stability — PASS, ΣR = ΣF — PASS, Flexure Mₓ 0.12 PASS, Shear Vₓ 0.05 PASS, Flexure Mᵧ / Shear Vᵧ / Compression / Torsion N/A, Interaction 0.12 PASS, Web local yielding / crippling N/A, Deflection 0.09 PASS, δ span 1 — 1.0DL N/A, δ ≤ L/240 0.09 PASS, δ ≤ L/360 0.09 PASS; head "max 0.12" — the Summary chips' values. Clicking Flexure Mₓ opens the Mₓ tab at the card "Combination 1.2DL + 1.6LL + 0.5SL" (`mx_c216`) and flashes it.
- **How verified:** headless Chromium, origin/main vs the branch, the 12 states of SBNL-1:
  - `AN` identical (deep JSON) in all 12.
  - At 1150 px (no column): the digit sequence of the input panel, every output tab and the full Report text identical in all 12.
  - At 1440 px: every computed value and the full Report text identical; the only page-text differences are Plotly axis tick labels on the Summary / Mₓ diagrams (fewer ticks in the narrower output panel).
  - 0 KaTeX errors, 0 console errors.
- **Layout** (column / input / output widths, px): 1920: 280 / 403 / 817; 1440: 240 / 396 / 804; 1280: 240 / 343 / 697; 1024 and 390: no column, panels exactly as on main; no sideways scroll at any width.
- **Behaviour:**
  - Collapse writes `sbd_dashCollapsed_v1` = '1' and survives a reload.
  - Chip clicks: Shear Vₓ → `vx_c216`; δ ≤ L/240 → `sv_sDL`; Model stability → Schematic & Inputs tab.
  - Member mode: 10 chips; a member with no Lᵇ shows the blocker message.
  - Batch mode (2 members, 1 failing): 2 chips, head "1 FAIL".
  - A live edit (span 40 ft) updates the column.
- **Tests:** check-syntax; steel-beam-builtup 11/11; phone-layout sbeam; project-library steelbeam ALL PASS; list-input sbeam: only note text from SBNL-1 / SBNL-2 differs from its recorded baseline (plus the minor-axis flange case label 10 → 13 already reported since L2, #1065).
- **Other copies:** none.

## 2026-11-08 — PR: sbeam-tfa-hint (PR #1229: https://github.com/mlococo88/All-Structural/pull/1229) — TFAH: the Web Stiffeners hint and the Vₓ shear note follow the tension field action option (display only, no result change)

### TFAH. "Tension field action (§G2.2) is not used" no longer shown when the option is on   [display only] [no result change]
- **Problem:** since the TFA option (#1073, `design.stiff.tfa`, default off) the Web Stiffeners hint still said "Tension field action (§G2.2) is not used." whatever the option's state (open item recorded under SBNL-1). With the option on and applied, the Vₓ tab's G2.1 note also still said "Tension field action (§G2.2) is not used — conservative." just above the worked G2.2 block.
- **Report:** checked headless in 7 states (below): the Report does not carry either text (its only TFA text is "Stiffener Proportioning (§G2.3, no tension field action)", which stays true: §G2.3 is on the §G2.1 basis). No Report change.
- **Where 1:** `secStiffeners`, the hint under the option. Anchor `TFAH (2026-11-08): the hint follows the TFA option`.
  - Before: `else body.appendChild(el('div','hint sbNL',sbNL('How the spacing is used:',[…,['Tension field action','(§G2.2) is not used.']])));`
  - After: the same `sbNL(…)` call with `['Tension field action',tfaTxt]`, inside `else{ … }`, where
    ```
    const tq=AN&&AN.design?AN.design.tfa:null;
    const tfaTxt=isMember()?'(§G2.2) is not used.':
      !S.design.stiff.tfa?'(§G2.2) is not used — tick the option above to use §G2.2 for interior panels.':
      (pk&&pk._kind!=='I')?'(§G2.2) is ticked but applies to I-shapes only, so it is not used for this section.':
      (tq&&!tq.applies)?'(§G2.2) is ticked but not used: '+tq.note+'.':
      '(§G2.2) is used for interior panels (the larger of §G2.1 and §G2.2); panels within <i>a</i> of a support or member end keep §G2.1.';
    ```
  - The option's checkbox already rebuilds the inputs after the recalculation (`chkInput` → `schedule(true)`), so the hint follows a tick at once.
- **Where 2:** `buildVxTab`, "Major-Axis Shear Strength". Anchor `TFAH (2026-11-08): with the TFA option applied`.
  - Before: `shearBlock(body,p,D.shearX,'Shear per '+D.shearX.route);`
  - After:
    ```
    const shX=D.tfa&&D.tfa.applies?Object.assign({},D.shearX,{note:(D.shearX.note||'').replace('Tension field action (§G2.2) is not used — conservative.','Interior panels use tension field action (§G2.2, option on, below); end panels keep this strength.')}):D.shearX;
    shearBlock(body,p,shX,'Shear per '+D.shearX.route);
    ```
  - Display copy only: `D.shearX` (and `AN`) are not changed. With the option off, or ticked but not applicable (a/h > 3), the note is as before.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** built-up welded I (24 × 12 × 1/2 flanges, 7/16 web, A572 Gr. 50), stiffeners a = 30 in.
  - Option off: hint "Tension field action (§G2.2) is not used — tick the option above to use §G2.2 for interior panels."; Vₓ note unchanged.
  - Option on: hint "… is used for interior panels (the larger of §G2.1 and §G2.2); panels within a of a support or member end keep §G2.1."; Vₓ note "G2.1(b). Cᵥ1 per Eq. G2-3 with kᵥ = 7.94. Interior panels use tension field action (§G2.2, option on, below); end panels keep this strength. …".
  - Option on with a = 90 in: hint "… is ticked but not used: a/h = 3.91 > 3.0: §G2.2 does not apply."
  - Member mode: hint "Tension field action (§G2.2) is not used." (as before; the option is not offered there).
- **How verified:** headless Chromium, origin/main vs the branch, 7 states (default; rolled with stiffeners; built-up with stiffeners, option off; built-up option on; rolled option on; built-up option on with a/h > 3; member mode with the option set): `AN` identical (JSON compare); the digit sequence of every output tab and the Report identical in all 7 states (the only text differences are the hint and, with the option applied, the Vₓ note, whose digits are unchanged); the input panel differs only in the hint item; 0 KaTeX errors; 0 console errors. Tests: check-syntax; steel-beam-builtup 11/11; project-library steelbeam ALL PASS; phone-layout sbeam (390, 768) pass.
- **Open item closed:** SBNL-1 "the Web Stiffeners hint keeps 'Tension field action (§G2.2) is not used.'".
- **Other copies:** none.

## 2026-11-08 — PR: claude/sf-rename-sbd (PR #1239: https://github.com/mlococo88/All-Structural/pull/1239) (SFNM-S) — Spread Footing shown as "Shallow Foundation Design"   [display only]
- **Why:** Spread Footing's displayed name is now "Shallow Foundation Design" (engineer request 2026-11-08; #1236). Its file name and `memberReactions` receiver are unchanged.
- **Before → after** (anchor = the "after" text):
  - Project tab hint: `Unfactored reactions by load type for Base Plate and Spread Footing, or as a file.` → `… for Base Plate and Shallow Foundation Design, or as a file.`
  - "Send to other tools" tooltip: `… for the base plate and spread footing tools (HANDOFF.md, …` → `… for the base plate and shallow foundation design tools (HANDOFF.md, …`.
  - Send / Export reactions dialog note (`bxSendMemberReactions`): `For the Base Plate &amp; Anchor Designer and the Spread Footing tool.` → `… and the Shallow Foundation Design tool.`
- **Left unchanged:** code comments. No payload text changed.
- **Formulas, factors, units, code references:** none (§4). **Saved data / hand-off format:** none (§5).
- **Check case:** Project tab → the hint reads "… for Base Plate and Shallow Foundation Design, or as a file." Results are unchanged.
- **How verified:** check-syntax; `node tests/engine/run.mjs handoffs` (10 / 10); `steel-beam-builtup` (11 checks); page opened, 0 console errors.
- **Other copies:** none.

## 2026-11-10 — PR: asm-steelbeam (PR #1310: https://github.com/mlococo88/All-Structural/pull/1310) (SBASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every decision and engineer's decision / definition in this fixlog (F4, F5, A1, A2, R1, E1–E3, SW1–SW5, the sweep decisions and Q1–Q3, O1–O14, D11 open items, CD1, H1, H3-1, H3-2, H2, M1, M2, M4, M3-1–3, L1–L7, TFA, SBNL, SBLP, STDS, SBHD) checked against the tab notes and the code; PR #1065 body read (matches its entry). The table is in the PR. The Report is built from the result tabs (`sbrTab`), so a note added to a result-tab card appears in the matching Report section.
- **Where (all display strings; anchors are the text before the change):**
  1. `buildInterTab`, card "Interaction Basis" (`itBasis`), the `sbNL` list after `['HSS torsion:', …]`: + items "Second-order (P-δ)" (beam mode: governing flexure DCR × B₁, C_m = 1.0, EI* = EI, L_c1 = L_cx, AISC 360-16 §C1, App. 8; the Mₓ check is not amplified; M4), "Entered moments" (M_uy, and in member mode M_ux, taken as second-order), and, when `D.compActive`, "Composite action" (the ratio is the bare-steel governing flexure DCR, not the composite ratio; D11 open item).
  2. `buildVxTab`, round sections, note `Round sections: Vₙ depends on L_v …` → the same lead as an `sbNL` with items "L_v" (largest |V| to the first zero of shear in the span, a zero of the diagram or a point load whose jump crosses V = 0; §G5, Eq. G5-2a) and "Supports" (a reaction jump is not a zero; no zero → span end, conservative) (E3).
  3. `tfaBlock` hint: `of a support or member end are end panels` → `of any support (interior supports of a continuous beam included) or of a member end are end panels` (TFA).
  4. `stiffBlock`, card `vxStReq` first note: + (with a shear demand) `ρ_w is not capped at 1.0: a panel with V_r > V_c1 already fails the shear check.` (M1).
  5. `buildJ10Tab`, card `j1Cap`, after `j10Worked(body,p,w0);`: beam mode, `sbNL` "Concentrated forces (beam mode):" — point loads at one x are one location, R_u = Σγ·P (§J10.2, §J10.3; H1); downward point load / upward reaction compressive, upward point load / uplift tensile (M3-2, M3-3); end distance from the nearer beam end.
  6. `buildMxTab` (live), card `mxCap`, beam mode, after the note `Evaluated at the bracing entered for each flange …`: `sbNL` "Moment regions and C_b:" — regions split at the interpolated zero of M, compression flange by the sign of M with its own L_b (L5); inflection points not brace points; calculated C_b: window of L_b (at most the region) within the region, worst DCR kept, C_b = 1.0 at a free end (SBD-O5); unity mode: C_b = 1.0.
  7. `buildSectionTab`: card `sctF13` note + `The h/t_w ≤ 260 limit (unstiffened girders) and the a_w ≤ 10 limit are applied to every section checked here, slender web or not; an unstiffened slender web is checked against Eq. F13-4 (no stiffeners: a/h > 1.5) as well as 260.` (M2); the built-up list lead `(welds neglected;` → `(doubly symmetric, equal flanges; welds neglected;` (H3-2); the header note + (A500 Gr. C round only) `F_y = 46 ksi, the ASTM A500-13 value that AISC 360-16 references (Table C-A3.1); later A500 editions give 50 ksi.` (L3).
  8. `buildConstrSections` (live), card `cpDefl`, after the I_x / I_LB note: `sbNL` "Basis of the composite deflections:" — simple span Δ = 5wL⁴/(384EI); live load entered / inherited from the tributary generator's LL / none, w = tributary width × pressure, in full (100 %) or at the entered percentage; superimposed dead as entered (default 0 psf, not from the generator's DL) or inherited when blank (CD1).
  9. `buildAnalysisTab`, after `comboSelector(pg);`: hint `sbNL` "Strength combinations are those of the Load Combinations input." — preset (ASCE 7-16 §2.3.1): L at 1.0 as a companion load (0.5L exception not used), 1.2D + 1.6S + 0.5W only with cases SL and WL (Q3); Lr combinations added by an import or the preset with an LR case, L at 1.0 (SW3).
  10. User Manual, live `MANUAL.p0.blocks`, §0.2 (**wording corrected: it contradicted the code**): `The app performs no P-Δ/P-δ amplification.` → `The app performs no P-Δ amplification; in beam mode with axial compression the analysis M_ux is amplified for P-δ by B₁ (Appendix 8) in the §H1 interaction.` (M4); `No torsion on open sections. … is refused with a message` → `No open-section torsion without a stated case. … checked by AISC Design Guide 9 and §H3.3 only when a torsion case is entered …; otherwise it is reported N/A.` (SW1, H2); `No sidesway web buckling check (J10.4). It depends on …` → `No sidesway web buckling check (J10.4) in member mode. In beam mode it is checked at compressive point loads (Concentrated Forces tab).` (M3-1); `No tension checks (member is a beam/beam-column in compression by scope).` → `No block shear or connection checks. Axial tension (P_u < 0) is checked for §D2 yielding and rupture and in the §H1.2 interaction; block shear (§J4.3) and the end connection are not.` (SW2); `No composite action, moving/pattern …` → `No moving/pattern …` (A1, R1, CD1). The dead first `manPart('p0', …)` is overwritten and unchanged.
- **"Pending engineer review" in the app or Report:** none found (grep); nothing to reword.
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5).
- **Check case:** default project with composite on and P_u = 50 kip on 1.2D + 1.6L + 0.5S: Interaction tab, Interaction Basis lists "Second-order (P-δ)" and "Composite action"; Serviceability, composite deflections: "Live load: blank, so the LL pressure in the tributary generator; w = tributary width × pressure, used in full (100 %, the default)."; Report §Serviceability shows the same list. Every number unchanged (Δ_LL 0.021 in, DCR 0.031).
- **How verified:** headless Chromium (`tests/lib.mjs openPage`), origin/main (c34ddf0) vs branch, six projects (default; composite; 2 spans 20 + 6 ft cantilever, calculated C_b, L_b,top 10 ft, point loads D 5 + L 5 kip at 10 ft and W −3 kip at the tip, l_b 4 in, P_u 50 kip; round HSS A500 Gr C on 2 × 20 ft; plate girder d 66 / b_f 14 / t_f 2 / t_w 0.5 on 60 ft with stiffeners a = 90 in and TFA; member mode with composite): `AN` identical (JSON) in all six; every tab's text and the built Report: digit sequences identical apart from inserted digits only (listed in the PR); 0 console errors. `node tests/check-syntax.mjs`; smoke `steel-beam-builtup` (11), `phone-layout --tool sbeam` (24 views at 390 and 768), `project-library --tool steelbeam` (ALL PASS); `list-input --part sbeam` fails its 2 page-text hash checks on origin/main too (old reference). 390 px: no sideways scroll (scrollWidth 390); the new lists wrap.
- **Other copies:** none (edits are in the live definitions; dead copies of `buildMxTab`, `buildServiceTab`, `buildConstrSections` and the first manual p0 are not run).
- **Open items:** (1) D11: the H1 interaction uses the bare-steel flexure DCR when composite action is on (conservative); now stated, still not confirmed by the engineer. (2) Only the User Manual §0.2 bullets that contradicted recorded decisions were corrected; the rest of the manual was not re-audited.

## 2026-11-10 — PR: claude/sbeam-h1-composite (PR #1326: https://github.com/mlococo88/All-Structural/pull/1326) (SBH1C) — H1 interaction uses the composite flexure ratio when composite action is on   [calculation change, §4]
- **Engineer's decision (2026-11-10):** with composite action on, the Chapter H interaction uses the composite flexure ratio (DCR against the Chapter I φMₙ). Closes the D11 open item of SBASM (#1310).
- **Problem:** in beam and member mode `C.inter` was formed in the per-combination loop with `rx = C.flexGov.dcr` before `applyCompositeToRegions` ran; that pass changed the regions and `C.flexGov` but never re-formed `C.inter`, so H1 kept the bare-steel ratio. (Batch mode already used the composite ratio: `batchExtras` runs before its interaction.)
- **Code (re-apply by hand):**
  1. `applyCompositeToRegions`, after `C.flexGov=(C.regions||[]).reduce((m,r)=>r.dcr>(m?m.dcr:-1)?r:m,null);` add `if(C.inter)interComposite(C);   /* SBH1C (2026-11-10) */`.
  2. After the closing `}` of `applyCompositeToRegions` (after `D.compGov=g;`), add (with its comment block, anchor `/* SBH1C (2026-11-10, engineer's decision, closes the D11 open item)`):
     ```js
     function interComposite(C){
       const t=C.inter.terms,rp=t.P,ry=t.My,rx0=C.flexGov?C.flexGov.dcr:0;
       C.interSteel={eq:C.inter.eq,value:C.inter.value,Mx:t.Mx};
       let rx=rx0;
       if(C.B1){C.B1.rx0Steel=C.B1.rx0;C.B1.rx0=rx0;rx=rx0*C.B1.B1;}
       if(C.inter.eq==='H3-6')C.inter={eq:'H3-6',value:(rp+rx+ry)+Math.pow(t.V+t.T,2),terms:{P:rp,Mx:rx,My:ry,V:t.V,T:t.T}};
       else if(rp>=0.2)C.inter={eq:'H1-1a',value:rp+8/9*(rx+ry),terms:{P:rp,Mx:rx,My:ry}};
       else C.inter={eq:'H1-1b',value:rp/2+(rx+ry),terms:{P:rp,Mx:rx,My:ry}};
     }
     ```
  3. `buildInterTab`, card `itBasis`, item "Composite action:" — before: `the ratio is the bare-steel governing flexure DCR, not the composite ratio of the Mₓ tab (conservative where the composite strength is the larger).` → after: the governing flexure DCR of the Mₓ tab, against the composite φMₙ (Chapter I, §I3.2a) in positive-moment regions and the bare steel (Chapter F, §I3.2b) in negative-moment regions (slab in tension, not counted); member mode takes M_ux as positive; P_c stays noncomposite (Chapter D / E); basis AISC 360-16 Commentary I7 (collector beams), §I5(a)/(b) and §I2 address encased and filled members only. The Report shows the same card.
  4. `buildInterTab`, per-combination "Component ratios": `const cb=…` labels the governing region's basis (`, composite §I3.2a` / `, bare steel §I3.2b`) inside `\text{(governing flexure DCR…)}` when composite is on.
- **Before → after:** M_rx/M_cx = M_u/φMₙ(Ch. F) in every region → positive-moment regions M_u/φMₙ,composite (§I3.2a), negative-moment regions M_u/φMₙ bare steel (§I3.2b); × B₁ (M4) as before. P_c, equation choice and the other terms unchanged.
- **Governing provisions:** AISC 360-16 (15th Ed.) §H1.1 (Eq. H1-1a/b), §H3.2 (Eq. H3-6), §I3.2a, §I3.2b; Commentary §I7 "Interaction" (noncomposite axial strength with composite flexural strength); §I5 / §I2 checked: they cover encased and filled composite members only.
- **Check case:** default project (W18X50 A992, 20 ft, trib 5 + 5 ft, DL 15 / LL 40 psf + self weight), composite on (100 %, 4.5 in slab on 3 in deck, f′c 4 ksi), P_u = 50 kip on 1.2DL + 1.6LL + 0.5SL: M_u = 44.0 kip·ft; φP_n = 156.96 kip, P_r/P_c = 0.3185; P_e1 = 3975.3 kip, B₁ = 1.01274; bare φMₙ = 378.75 kip·ft; composite φMₙ = 0.9·735·(5.699 + 9.0)/12 = 810.26 kip·ft. Before: H1-1a = 0.3185 + 8/9·(1.01274·0.11617) = **0.423** (governing check). After: 0.3185 + 8/9·(1.01274·0.05430) = **0.367**; governing becomes Pre-composite flexure 0.376. Two spans 20 + 20 ft, P_u 80: negative moment (bare steel) governs, H1-1a 0.746 unchanged. Member mode (M_ux 150, P_u 60, M_uy 5): 1.195 FAIL → 0.618 PASS.
- **Downstream (composite on only):** Interaction tab ratios, values, summary table, governing line and envelope plot; Summary Interaction chip, check table, governing check / overall status, sensitivity panel; Report summary and §Interaction. Not changed: Mₓ, Composite, construction stage, deflection and every other check; batch mode; memberReactions hand-off; saved data (§5).
- **How verified:** headless Chromium, origin/main vs branch, 10 projects; the 6 non-composite ones (incl. HSS H3-6 path and composite data with composite off) identical in `AN` and in every tab's and the Report's text; the 4 composite ones differ only in the interaction values listed above. check-syntax; steel-beam-builtup (11); phone-layout --tool sbeam (390 / 768 px); project-library --tool steelbeam; new `tests/smoke/steel-beam-h1-composite.mjs` (fails on main, passes on the branch); 0 console errors.
- **Decisions (pending engineer review):** (1) Commentary I7 taken as the basis for any composite beam with axial force; (2) P_c stays the Chapter E strength with the entered L_c (no weak-axis bracing by the slab assumed); (3) B₁ keeps P_e1 with the bare-steel I_x (M4); (4) member mode uses the composite ratio, as M_ux is taken positive there.
- **Other copies:** none (`buildAxialTab`, which also prints the ratio, is a dead earlier layout).

## 2026-11-10 — PR: claude/handoffs-card-steel-beam (PR #1364: https://github.com/mlococo88/All-Structural/pull/1364) — Project tab: "Shared project info and hand-offs" becomes "Hand-offs" with Receive / Send groups, status and last received / sent (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** `Steel Beam Design - AISC 15th.html`, `#prjPane`, the section `<span class="secTitle">Shared project info and hand-offs</span>` (`#projShare`) → `Hand-offs`: a note; "Receive from other tools": Shared project info (`bxUseProjectInfo()`), Building loads from the ASCE 7-16 Load Generator (`bxPullBuildingLoads()` with `#bxBldNew`, Import hand-off (JSON), `#bxBldFile`; new `<span id="bxBldSt">`; `#bxBldSrc` as Last received, its old inline header colours `color:#C7D4E4` removed so it reads on the light card); "Send to other tools": Shared project info (`bxShareProjectInfo()`), Support reactions to Base Plate and Shallow Foundation Design (`bxSendMemberReactions('send')`, `('export')`; new `<span id="bxMrSent">`). Every button keeps its markup and handler.
- buildingLoads IIFE `refreshBar()`: `sl.textContent=sourceLine();` → `sourceLine()+'.'` or `'none.'`; plus the status ("new data available." = `BridgeXfer.isNew(CH,RID)`, the marker's test / "no new data since the last pull." / "nothing available (…)") and "Last sent" (read only: `bridgeSuite.v1.memberReactions` when its producer is "Steel Beam Designer"). New: `window.sbHoRefresh=refreshBar;` and a click listener on `#bxMrGo` (the send dialog's Send) that repaints after a send.
- CSS after `#prjPane .prjGrp>b{…}`: `#projShare .prjGrp`, `.prjGrp>b`, `.hoFrom`, `.hoGrp`.
- **Provisions:** none. **Check case:** main vs branch probe (ASCE 7-16 sends building loads; Steel Beam: Use shared project info → Pull from ASCE 7-16 → Import → Send to other tools → Send → Share project info): all localStorage keys byte-identical (ISO times and the generated load ids `u1_…` normalised), incl. `sbd_autosave_v1`, `buildingLoads.adopted.steelbeam`, `memberReactions`, `projectMeta`; confirm texts and the review dialog identical.
- **Saved data (§5):** none.
- **Decisions (pending engineer review):** "Last sent" is read from the channel key in this browser (no new record).
- **Other copies:** none.

## 2026-11-13 — PR: claude/sbeam-hss-a1 (PR #1468: https://github.com/mlococo88/All-Structural/pull/1468) (TLEN) — Member check mode: round HSS torsion (Eq. H3-2a) uses the member length L, not the shear length Lᵥ   [calculation change, §4]
- **Engineer's decision (2026-11-13):** improve the existing app for HSS; fix review item A1 (HSS review of 2026-11-13).
- **Problem:** `memberDesignAll` called `torsionHSS(p,(S.member.Lv!=null?S.member.Lv:0)*12)`. Eq. H3-2a needs L = the member length (§H3.1(a)); member mode passed the shear length Lᵥ, or **0 when Lᵥ was blank**. With L = 0, H3-2a is infinite, so F_cr = 0.6F_y for any length. **Unconservative** for long, thin round HSS where H3-2a governs. Beam mode (total length) and batch (`Lx`, blank → `Lbx`) were already right.
- **Code (re-apply by hand):**
  1. `torsionHSS`, round branch, after `out.Fcr=Math.min(0.6*Fy,Math.max(F1,F2c));out.clause='H3-2a/b';` add `out.L=Lin;out.F1=F1;out.F2c=F2c;` (display only; Tn, φTn unchanged).
  2. `memberDesignAll` — before: `D.tors=torsionHSS(p,(S.member.Lv!=null?S.member.Lv:0)*12);` → after (anchor `TLEN (2026-11-13): Eq. H3-2a takes L`):
     ```js
     {const sp=memberSpan(),has=sp.v>0;
      const torsL={v:has?sp.v:null,src:has?(sp.src==='entered'?'member span L':'unbraced length Lᵇ — no member span L entered'):'no member length entered — Eq. H3-2a not used',fallback:!(has&&sp.src==='entered')};
      D.tors=torsionHSS(p,(has?sp.v*12:Infinity));
      if(p._kind==='P')D.torsL=torsL;
      if(p._kind==='P'&&anyTu&&torsL.fallback)D.warns.push('Round HSS torsion: Eq. H3-2a needs the member length L (§H3.1(a)). '+ …);}
     ```
     L = the existing **Member span L** input (`S.member.L`, Lateral Bracing & Cᵇ section, whose hint already said it "feeds … torsion"), through the existing `memberSpan()`: blank → the unbraced length Lᵇ (with a warning, as for self-weight and deflection); no length at all (continuously braced, no span) → L = ∞, i.e. H3-2a dropped and F_cr = min(0.6F_y, H3-2b) (the lower bound; conservative), with a warning.
  3. `designAll` (beam mode), after `D.tors=torsionHSS(p,Ltot*12);` add `if(p._kind==='P')D.torsL={v:Ltot,src:'total member length'};` (display only).
  4. New `torsRoundWork(D,p)` before `/* ---------- J10 concentrated forces (I & C) ---------- */`: for a round HSS, the lines F_cr,a = 1.23E/(√(L/D)(D/t)^{5/4}) (H3-2a), F_cr,b = 0.60E/(D/t)^{3/2} (H3-2b), F_cr = min[0.6F_y, max(F_cr,a, F_cr,b)] with values, and the variable "L = … ft — <source> (§H3.1(a): L = member length)". Nothing for rectangular HSS.
  5. `buildTorsTab` (the live, second definition), card `toCap`: `lines:rw.lines.concat([…])`, `vars:rw.vars.concat([…])` with `const rw=torsRoundWork(D,p);`. The Report tab reads this card, so it shows the same lines.
  6. `xlChecks` (Excel export), after `X.line('Torsional constant','C',…,{kind:'in',ref:'Chz'});`: for a round HSS, rows "Member length for Eq. H3-2a (<source>)" L, "Critical stress, Eq. H3-2a" F_cr,a, "Critical stress, Eq. H3-2b" F_cr,b.
- **Before → after:** member mode, round HSS: F_cr = min[0.6F_y, max(1.23E/(√(L_v/D)(D/t)^{5/4}), 0.60E/(D/t)^{3/2})] with L_v = shear length or 0 → the same with **L = member span L** (blank → Lᵇ; none → ∞). φ_T = 0.90, Tn = F_cr·C unchanged.
- **Governing provision:** AISC 360-16 (15th Ed.) §H3.1(a), Eq. H3-2a and H3-2b (L = member length), Eq. H3-1.
- **Check case:** HSS20.000X0.250, A500 Gr. C round (F_y = 46 ksi), member check mode, member span L = 60 ft, Lᵥ blank, T_u = 100 kip·ft. D = 20.000 in, t = 0.233 in, D/t = 85.84, C = 141 in³.
  - H3-2a with L = 720 in: 1.23(29000)/(√(720/20) × 85.84^1.25) = 35,670/(6 × 261.3) = **22.75 ksi**.
  - H3-2b: 0.60(29000)/85.84^1.5 = 17,400/795.3 = **21.88 ksi**.
  - **Before:** L = 0 → H3-2a = ∞ → F_cr = 0.6(46) = 27.60 ksi; φTn = 0.9 × 27.60 × 141/12 = **291.9 kip·ft** (DCR 0.343).
  - **After:** F_cr = min(27.60, max(22.75, 21.88)) = 22.75 ksi; Tn = 22.75 × 141 = 3208 kip·in; φTn = 0.9 × 3208/12 = **240.6 kip·ft** (DCR 0.416). Before was 21% unconservative.
  - Span blank, Lᵇ = 60 ft: 240.6 (with the warning). Span 30 ft: H3-2a = 32.2 ksi > 27.6 → 291.9, unchanged. HSS10.750X0.500 at 60 ft: H3-2a = 86.0 ksi, H3-2b = 156.5 ksi, both > 27.6 → 153.4, unchanged. Continuously braced, no length: F_cr = min(27.6, 21.88) = 21.88 ksi, φTn = 231.4 kip·ft (warning).
- **Saved data (§5):** no new field or key; the existing `S.member.L` is read.
- **How verified:** headless Chromium, origin/main vs branch, 50 cases (member mode with 4 L / Lᵇ / Lᵥ combinations and beam mode × 10 sections): the 40 rectangular-HSS (A500 B/C, A1085) and W-shape cases are **identical** in the whole `AN` JSON (every key) and in the `textContent` of every result tab; the 10 round-HSS cases differ only in the torsion values, the new lines and the warning. Torsion tab, Report tab: 0 KaTeX errors; Excel rows checked in the workbook (see the open item on Excel export). check-syntax; engine `aisc-hss`; smoke steel-beam-builtup, steel-beam-h1-composite, phone-layout / decimal-entry `--tool sbeam`, project-library `--tool steelbeam` pass; list-input `--part sbeam` fails the same 2 checks on origin/main (baseline drift, not this change).
- **Other copies:** none. `buildAxialTab` (the dead earlier layout) and the first `buildTorsTab` (overridden by the second) are not changed.
- **Open items (not changed):**
  - Excel export throws for a round HSS in member mode on origin/main (`xlChecks`: `unresolved ref: 2*«bf»*«tf»`), so the new Excel rows are reached only once that is fixed.
  - The fallback to Lᵇ when no member span is entered (shared with self-weight and deflection) is unconservative for H3-2a when Lᵇ < the member length; the warning asks for L. Engineer to confirm, or block torsion without an entered span.

## 2026-11-13 — PR: claude/sbeam-hss-tests (PR #1470: https://github.com/mlococo88/All-Structural/pull/1470) (SBHT) — Node tests for the HSS path (review item A7)   [tests only; the tool is not changed]
- **What:** `tests/engine/sbeam-source.mjs` loads the tool's own engine functions from the page's inline scripts into a Node vm. It uses the method of `lp-source.mjs`, with three differences:
  - it takes the *last* declaration of a name, because the browser runs the last of the functions declared twice (`shearMajor`, `openTorsionFor`, `compositeFor`, …);
  - data constants such as `DB` are read while their brackets are open;
  - `design(code)` retries a name that `computeMember()` swallowed into `designError`.
- **New test file:** `tests/engine/sbeam-hss.test.mjs` with 6 tests, run by `node tests/engine/run.mjs sbeam-hss`. Each fixture states the hand calculation with its equation numbers (paraphrased).
- **References used:** each value is checked against the hand value to 1e-9, and against the spreadsheet or Design Example to its rounding.
  1. **HSS12X6X1/2 A500 Gr. B, L = 12 ft (spreadsheet example):**

     | Check | App | Reference |
     |---|---|---|
     | Lp / Lr (ft) | 17.11 / 477.5 | — |
     | φMnx (F7-1) | 198.03 | — |
     | φMny | 121.44 | — |
     | φVnx (G4) | 244.99 | spreadsheet 244.92, tol 0.1 (h from the rounded h/t) |
     | φVny | 106.38 | — |
     | φPn (E3) | 501.12 | — |
     | φTn (H3-3) | 122.13 | spreadsheet 122.11, tol 0.05 (C 58.99 vs 59.0) |
     | Member mode H1-1b | 0.02460 | — |
     | H3-6, T_u = 40 | 0.23846 | spreadsheet 0.23856, tol 2e-4 |
     | H1-1a | 1.2654 | — |
  2. **HSS12X12X1/4 Gr. B:** E7 Ae = 8.888 in², φPn = 346.2 kip; F7-3/F7-4 be = 9.023 in, Se = 36.27 in³ (rebuilt by hand), φMn = 125.1 kip·ft; G4 φVn = 130.8 kip.
  3. **HSS10X6X3/16 Gr. B:** F7-2 φMn = 57.01 kip·ft (**AISC Design Example F.7B**, v14.0, Fy 46: 57.0). At Gr. C, Mn = 66.39 (F.7B v16.0: 66.3). Minor axis F7-3 φMn = 31.69. E7 on the h-walls: φPn = 156.2 kip.
  4. **HSS10.750X0.500 A500 Gr. C round:** F8-1 φMn = 169.74; G5 φVn = 186.3 (0.6Fy cap); E3 φPn = 558.9; H3-2a/b 191.6/155.5 ksi, capped at 27.6, φTn = 153.39.
  5. **A1 (TLEN, #1468), HSS20.000X0.250 at 60 ft:**
     - H3-2a = 22.75 ksi governs and φTn = 240.6 kip·ft. With L = 0 it was 291.87.
     - Member mode gives the same result with span L entered, with Lᵥ set (no effect), and with the Lᵇ fallback (warning).
     - With no length it gives H3-2b, 231.4. At 30 ft the cap governs (291.87).
     - The member-mode check gives 291.87 on the pre-#1468 file, so it would have caught A1.
- **Provisions:** AISC 360-16 Table B4.1a/b, F7, F8, G4, G5, G2.1 (Cv2), E3, E7, H1.1, H3.1, H3.2; AISC Design Examples F.7B.
- **Saved data:** none. **Calculation change:** none.
- **Open item found (not changed):** round HSS D/t is recomputed as OD/tdes with the database's *rounded* OD. Example: HSS10.750X0.500 has OD 10.8, so D/t = 23.23 against the tabulated 23.1. This makes D/t about 0.5% high, which is slightly conservative for F8-2/3, G5 and H3-2. The test fixture records the value as is.
## 2026-11-13 — PR: claude/sbeam-hss-entry (PR #1473: https://github.com/mlococo88/All-Structural/pull/1473) (SBHSS) — HSS entry point: the tools page's "HSS Beam Design" card opens this tool with an HSS section for a new project   [navigation / start-up only; no calculation, saved key or format change]
- **Engineer's decision (2026-11-13):** no separate HSS app. Instead, a visible HSS starting point into this tool (HSS review, recommendation (e)).
- **Where:**
  1. **New functions** `sbSetFamily(v)`, `sbIsBlank()` and `sbHssEntry()`, with their comment block (anchor `SBHSS (2026-11-13, engineer: improve this tool for HSS`). They sit just before `if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();`.
  2. **`init()`:** after `sbStdSave();   /* STDS */` add `sbHssEntry();`.
  3. **Section & Material, "Shape family" select (pure refactor, same steps):**
     - before: `S.section.family=v;S.section.grade=famMeta(v).defMat;S.section.ovr={}; const list=shapesOf(v);if(!list.find(r=>r[0]===S.section.label))S.section.label=list[Math.min(8,list.length-1)][0]; rebuildInputs();`
     - after: `sbSetFamily(v); rebuildInputs();`. `sbSetFamily` holds those same three statements.
- **Behavior:** only when the address ends in `#hss` (the card's link). Without `#hss` nothing runs.
  - **A blank project on screen** means either no autosave, or an autosave equal to the default inputs after a calculation. Not compared: `S.ui`, the project date, and empty `design.man` entries. In that case `sbSetFamily('HSSR')` runs, then `fullRebuild()`. This is exactly what picking "HSS — Rect / Square" in the list does:
    - material: the family's default **A500 Gr. C (unchanged)**;
    - shape: the family's default pick (the 9th shape, HSS30X10X1/2);
    - nothing else changes.
  - **Any other project** is left as it is: S and the autosave are byte-identical. A small notice (fixed, top right) says the last project is open and unchanged, and offers three buttons:
    - **Start a new HSS beam:** the existing New path of the "Save and open" card (`SBPL.pb.newProject()`, with its unsaved-changes confirm). If that path went ahead, it then runs `sbSetFamily('HSSR')`;
    - **Save as…:** the card's `saveAs`, shown only when the project is not in the saved list. The New path does not ask for an untouched project that is not in the saved list, so the notice says so and offers Save as first;
    - **Keep this project:** closes the notice.
  - `#hss` is removed from the address with `history.replaceState`, in a try block.
- **Saved data (§5):** none. No new key, field or format, and the saved list is never written.
- **Other copies:** the tools page card is in `tools.html` (`fixlog/tools.md`, same PR).
- **How verified:** headless Chromium from file://, fresh profiles, 25 checks:
  - fresh profile + `#hss` → HSSR, A500C_R, autosave HSS, no notice, hash removed;
  - no hash → W18X50 as before;
  - default autosave → treated as blank;
  - an unsaved project → kept byte-identical, notice with Save as / Start / Keep. Keep: unchanged. Start: new HSS beam;
  - a saved project, edited on the page → Start asks once. Cancel keeps it; OK starts the HSS beam, and the saved list is unchanged;
  - the tools.html card link opens the tool with HSS.
  - check-syntax; phone-layout / decimal-entry `--tool sbeam`; project-library `--tool steelbeam`; steel-beam-builtup; steel-beam-h1-composite; home-projects. 0 console errors.
- **Open items:** none.

## 2026-11-13 — PR: claude/hss-lrfd-note (PR #1474: https://github.com/mlococo88/All-Structural/pull/1474) (SBLR) — "LRFD only" and the biaxial reading of Eq. H3-6 stated on the input tab and in the Report   [display only; no result, saved key or format change]
- **Engineer's decisions (2026-11-13):**
  - **HSS-4:** keep summing both axes in Eq. H3-6, and state it as an assumption on the input tab and in the Report.
  - **HSS-5:** LRFD only, stated clearly on the input tab and in the Report.
- **Where (anchors are the code before the change):**
  1. After `const SB_NLW=new Map();`, two new constants: `SB_LRFD_ONLY` (design method text) and `SB_H36_BIAX` (Eq. H3-6 biaxial reading). Their text:
     - LRFD: "Design method: LRFD only. Every strength is a design strength φRₙ with the resistance factors of AISC 360-16 (§B3.1), checked against factored (LRFD) demands. ASD (Rₙ/Ω, §B3.2) is not available: do not enter service-level (ASD) forces as demands."
     - H3-6: "Eq. H3-6 (§H3.2) has one flexure term Mᵣ/Mᶜ and one shear term Vᵣ/Vᶜ. With bending and shear about both axes the app sums both axes inside each group: Mᵣₓ/Mᶜₓ + Mᵣᵧ/Mᶜᵧ in the flexure group and Vᵣₓ/Vᶜₓ + Vᵣᵧ/Vᶜᵧ in the shear group (the shear sum is added to Tᵣ/Tᶜ before squaring). Each ratio is the largest of its combination, not taken at one common point (conservative)."
  2. `rebuildInputs`, card `inSect` (Section & Material). After the material hint, the one ending `give 50 ksi; 46 ksi is kept (conservative).':'')));`, add:
     ```js
     body.appendChild(el('div','hint sbNL',sbNL(SB_LRFD_ONLY,DBKIND[S.section.family]==='R'||DBKIND[S.section.family]==='P'?[['HSS torsion with biaxial loads (Eq. H3-6):',SB_H36_BIAX]]:null)));
     ```
  3. `buildInterTab`, card `itBasis`. After the item `['HSS torsion:','where Tᵤ > 0.2φTₙ on an HSS, Eq. H3-6 replaces H1 and brings the shear ratio in with it.'],`, add:
     ```js
     AN.sect&&(AN.sect._kind==='R'||AN.sect._kind==='P')?['HSS torsion with biaxial loads:',SB_H36_BIAX]:null,
     ```
     The Report's Interaction section is built from this card.
  4. `sbrxCover` (Report page 1, "Governing result"). Before `if(isMember())items.push({type:'note',warn:true,text:'MEMBER CHECK MODE…`, add:
     ```js
     items.push({type:'note',text:sbrText(el('div',null,SB_LRFD_ONLY))});
     ```
- **Governing provision:** AISC 360-16 §B3.1 (LRFD), §B3.2 (ASD, not provided), §H3.2 Eq. H3-6. The engine code is unchanged: `memberDesignAll` / `designAll` already use `vr=(C.dcrVx||0)+(C.dcrVy||0)` and `(rp+rx+ry)+Math.pow(vr+C.dcrT,2)`.
- **Check case:** HSS12X6X1/2 A500 Gr. B, member mode, L = Lᵇ = 12 ft, LC-1: Mᵤₓ 150, Mᵤᵧ 40 kip·ft, Vᵤₓ 60, Vᵤᵧ 20, Pᵤ 150 kip, Tᵤ 40 kip·ft.
  - H3-6 = (0.2993 + 0.7575 + 0.3294) + (0.2449 + 0.1880 + 0.3276)² = **1.964**, unchanged.
  - The statement now appears on the Section input tab, in Interaction Basis and in the Report.
- **How verified:**
  - Headless Chromium, origin/main against the branch, four cases: W default beam; the check case above; HSS10.750X0.500 beam; HSS8X8X1/2 A1085 beam.
  - `AN` JSON is identical in all four.
  - The input panel, every result tab and the built Report are identical once the inserted sentences are removed. 0 console errors.
  - Node `sbeam-hss` test 5 passes. check-syntax passes.
  - Smoke tests pass: builtup, h1-composite, phone-layout, decimal-entry, project-library, start-chooser. list-input `--part sbeam` fails the same 2 baseline checks as main.
- **Other copies:** none.
- **Open items:** none.

## 2026-11-13 — PR: claude/hss-default-grb (PR #1475: https://github.com/mlococo88/All-Structural/pull/1475) (SBGB) — new HSS default material A500 Gr. B; saved projects keep their grade   [default change; no formula change; new optional batch field]
- **Engineer's decision HSS-8 (2026-11-13):** the new HSS default material is A500 Gr. B (rect 46 ksi, round 42 ksi). Saved projects keep their grade.
- **Defaults before:** HSS rect `A500C_R` (Fy 50 / Fu 62), HSS round `A500C_P` (46 / 62). W and HP: A992. C, MC, M and S: A36. Pipe: A53B.
- **Where the default is used:** `sbSetFamily` (the Shape family list and the `#hss` entry, SBHSS #1473), and `pickGrade`/`defGradeFor` (a batch row with a blank or unknown grade).
- **Code (re-apply by hand):**
  1. `FAMS`:
     - before: `{id:'HSSR',name:'HSS — Rect / Square',defMat:'A500C_R'},` and `{id:'HSSP',name:'HSS — Round',       defMat:'A500C_P'},`
     - after: `defMat:'A500B_R'` and `defMat:'A500B_P'`, with a comment.
  2. `defGradeFor` / `pickGrade`. Before:
     ```js
     function defGradeFor(fam){
       const fm=FAMS.find(f=>f.id===fam);
       return fm?fm.defMat:(gradesForFam(fam)[0]||{}).id;
     }
     function pickGrade(fam,txt){ … return defGradeFor(fam)||(list.length?list[0].id:null);
     ```
     After:
     ```js
     const SB_HSS_DEF_OLD={HSSR:'A500C_R',HSSP:'A500C_P'};
     function defGradeFor(fam,legacy){
       if(legacy&&SB_HSS_DEF_OLD[fam])return SB_HSS_DEF_OLD[fam];
       const fm=FAMS.find(f=>f.id===fam);
       return fm?fm.defMat:(gradesForFam(fam)[0]||{}).id;
     }
     function pickGrade(fam,txt,legacy){ … return defGradeFor(fam,legacy)||(list.length?list[0].id:null);
     ```
  3. `batchCheckRow`: `const gid=pickGrade(fs.fam,row.grade);` → `const gid=pickGrade(fs.fam,row.grade,!(S.batch&&S.batch.hssDefB));`
  4. Batch import, after `S.batch.rows=rows;`, add `S.batch.hssDefB=true;`. This is a new optional field. Absent means the rows were imported before this change; nothing is written on load.
  5. `BATCH_HELP.grade`: `rect HSS A500 Gr. C, round HSS A500 Gr. C` → `rect HSS A500 Gr. B, round HSS A500 Gr. B`, plus the sentence "Rows imported before 2026-11-13 and saved with a project keep A500 Gr. C for HSS, the default when they were imported."
  6. The SBHSS comment block: `the family's default material, A500 Gr. C,` → `A500 Gr. B since SBGB,`.
- **Values:** the `MATS` rows `A500B_R` (46/58) and `A500B_P` (42/58) are unchanged. They agree with AISC 360-16 Commentary Table C-A3.1. Manual Table 2-4 is not in the references folder.
- **Check case:** pick HSS rect, then HSS12X6X1/2 (Zx 57.4). φMnx = 0.9·Fy·Zx/12 (F7-1): before 0.9(50)(57.4)/12 = 215.25 → after 0.9(46)(57.4)/12 = **198.03 kip·ft**. The `#hss` default, HSS30X10X1/2 on the 20 ft default beam: flexure DCR 0.0403 → 0.0435.
- **Saved data (§5), how proved:** headless Chromium, with the autosave seeded and loaded on origin/main and on the branch. Four saved projects:
  - Gr. C rect beam;
  - Gr. C round member with T;
  - A1085 member;
  - a batch with blank / "xyz" / "A500B" HSS grades plus W and Pipe rows.

  In all four, `AN` and every tab text are identical, and every `runBatch()` row is identical (blank HSS rows still A500C_R / A500C_P).
- **Tests:** Node `sbeam-hss` test 6. check-syntax. Smoke tests: builtup, h1-composite, phone-layout, decimal-entry, project-library, start-chooser. list-input `--part sbeam` fails the same 2 baseline checks as main.
- **Other copies:** none.
- **Open items (not changed):**
  - Batch grade matching. `pickGrade` strips `_` from the ids but not from the typed text, so "A500B_R", "A500C_R" and "A500B" are not recognized. They fall back to the family default without a warning; "A500 Gr. B" is recognized. Pre-existing.
  - `matOf` falls back to `MATS[0]` (A992) for an unknown saved grade id. Pre-existing and unchanged.

## 2026-11-13 — PR: claude/hss-a1085-props (PR #1476: https://github.com/mlococo88/All-Structural/pull/1476) (SBNT) — A1085: A, Z, S, I, r, J, C computed at the nominal wall   [calculation change, §4; A1085 only]
- **Engineer's decision HSS-3 (2026-11-13):** for A1085, recompute all section properties at the nominal t (HSS review item A2).
- **Problem:** A1085 set t_des = t_nom (§B4.2). A, Z, S, I, r, J and C stayed at the database values, which are computed with 0.93t_nom. Strengths that use these properties were about 6–7 % low (conservative), and E7 / F7-4 mixed the two bases.
- **Code (re-apply by hand):**
  1. `resolveSection`, right after
     ```js
     if((kind==='R'||kind==='P')&&mat.tRule==='nom'&&src.tdes!=='ovr')
       {p.tdes=p.tnom;src.tdes='rule';}
     ```
     add:
     ```js
     if(src.tdes==='rule'){
       const D=kind==='P'?hssLabelOD(db.lbl,p.OD,src.OD):null;
       const q=kind==='R'?hssPropsRect(p.B,p.Ht,p.tdes):hssPropsRound(D,p.tdes);
       (kind==='R'?['A','Ix','Zx','Sx','rx','Iy','Zy','Sy','ry','J','Cc']:['A','Ix','Zx','Sx','rx','J','Cc']).forEach(k=>{
         if(src[k]!=='ovr'){p[k]=q[k];src[k]='rule';}});
       p._a1085=q;
     }
     ```
  2. New functions `hssRR(b,h,r)`, `hssPropsRect(B,H,t)`, `hssPropsRound(D,t)` and `hssLabelOD(lbl,OD,srcOD)`, placed before `/* Consistency checks — idealized re-derivation vs resolved values (§8) */`. They use `Math.PI`.
     - `hssRR` returns A = bh − (4−π)r², the I and the half-section first moment Q of a rounded rectangle. It is built from a central b×(h−2r) rectangle, two (b−2r)×r strips and four quarter circles; each quarter circle has I_c = (π/16 − 4/(9π))r⁴ and its centroid at h/2 − r + 4r/(3π).
     - `hssPropsRect`: outer `hssRR(B,H,2t)` minus inner `hssRR(B−2t,H−2t,t)` (and the same with B and H swapped for the y-axis). Z = 2ΔQ, S = I/(H/2), r = √(I/A). J = 4A_p²t/p with A_p = (B−t)(H−t) − (4−π)(1.5t)² and p = 2(B−t) + 2(H−t) − 2(4−π)(1.5t). C = 2t(B−t)(H−t) − 4.5t³(4−π).
     - `hssPropsRound`: A = π(D²−Dᵢ²)/4, I = π(D⁴−Dᵢ⁴)/64, Z = (D³−Dᵢ³)/6, S = 2I/D, J = 2I, C = 4I/D.
     - `hssLabelOD`: D from the label, if it is within 0.06 in of the database OD; an entered OD wins.
  3. New `sbA1085Work(body,p)` (worked card) and, in `buildSectionTab` before `mkSection('sctTbl','Resolved Properties',…`, the line `if(p._a1085)mkSection('sctA1085','A1085 Section Properties at the Nominal Wall',body=>sbA1085Work(body,p),pg);`.
  4. Texts (each sentence is appended after the old text):
     - Section tab hint: `selecting A1085 switches to the nominal wall.` → `…, and A, Z, S, I, r, J and C are recomputed with it (card 'A1085 Section Properties at the Nominal Wall').`
     - Inputs table "Material" row, and two User Manual paragraphs: `… and its A, Z, S, I, r, J and C are recomputed at tₙₒₘ (SBNT)`.
- **Basis:**
  - AISC 360-16 §B4.2 (A1085: t = t_nom).
  - Outside corner radius 2t per AISC Manual Part 1. The v16 Design Examples I.x say "outside corner radii of two times the design wall thickness in accordance with AISC Manual Part 1"; Commentary §H3 uses midline radius 1.5t (Eq. C-H3-2).
  - Commentary Eq. C-H3-1 and C-H3-3.
  - W_t is used as tabulated: it is already on the nominal wall (48.85 lb/ft = 14.36 in² × 3.40 for HSS8X8X1/2).
- **Database check (t = tabulated t_des):**
  - 525 rectangular sizes: A, Zx, Zy, J and C within 1 unit of the 3rd significant figure; Ix, Iy, Sx, Sy, rx and ry within 1 % (max 0.93 %, small thick sizes, e.g. HSS8X2X1/2 Iy 4.159 exact against 4.19 tabulated).
  - 189 round sizes: within 1 % (max 0.93 %, C).
- **Check cases (before → after):**
  - **HSS8X8X1/2 A1085:**
    - Properties: A 13.5 → 14.356; Zx 37.5 → 39.735; Ix 125 → 131.44; Sx 31.2 → 32.86; rx 3.04 → 3.026; J 204 → 216.63; C 52.4 → 55.767.
    - Strengths: φMnx 140.63 → 149.01 kip·ft; φTn 117.90 → 125.48 kip·ft; φPn at L_c = 12 ft 515.6 → 547.4 kip.
    - Member-mode interaction (H3-6), LC-1 (Mux 100, Muy 20, Vux 30, Vuy 10, Pu 200, Tu 30): 1.4739 → 1.3888.
  - **HSS10.000X0.500 A1085:**
    - Properties: A 13.9 → 14.923; I 159 → 168.81; Z 42.3 → 45.167; S 31.7 → 33.762; J 317 → 337.62; C 63.5 → 67.52.
    - Strength: φMn 158.63 → 169.38 kip·ft.
  - Hand arithmetic is in PR #1476.
- **How verified:**
  - Headless Chromium, origin/main against the branch. Six non-A1085 cases (W, A500 B and C rect and round, beam and member, Pipe): `AN` identical; all tab and Report texts identical apart from the one appended Section-tab sentence.
  - Node `sbeam-hss` test 7; `aisc-hss` 7/7; check-syntax.
  - Smoke tests pass: builtup, h1-composite, phone-layout, decimal-entry, project-library, start-chooser. list-input `--part sbeam` fails the same 2 baseline checks as main.
- **Saved data:** no change of key or format.
- **Other copies:** `shared/aisc-hss.js` (Steel Canopy Designer) has no A1085 grade, so it is not affected.
- **Open items:**
  - The cross-section drawing still draws the A1085 wall at t_nom with the database corner geometry (display only).
  - `sectionWarnings` still compares A with an approximate wall-geometry area (1.5 % tolerance band, no warning now).

## 2026-11-13 — PR: claude/hss-tension-u (PR #1478: https://github.com/mlococo88/All-Structural/pull/1478) (SBTU) — optional shear-lag helper for HSS with a single concentric gusset (Table D3.1 cases 5/6) and the slotted net area   [new calculation, opt-in; new optional field `S.design.ten.hlp`]
- **Engineer's decision HSS-7 (2026-11-13):** add a Table D3.1 case 5/6 U helper and a slot A_n helper. Slot width default = gusset t + 1/8 in., editable. Typed U / A_n are still allowed and stay the default path.
- **Code (re-apply by hand):**
  1. New `sbTenHelper(p,ten)` and `sbTenFor(p,ten)`, with their comment block, before `/* ---------- H3 torsion (HSS only) ---------- */`.
     - `sbTenHelper` returns null unless `ten.hlp.on` and the family is HSSR / HSSP. It computes:
       - rect, case 6: H = the side in the gusset plane (`hlp.plane`, default 'H'), x̄ = (B² + 2BH)/(4(B + H)); l ≥ H → U = 1 − x̄/l.
       - round, case 5: D = `hssLabelOD`, x̄ = D/π; l ≥ 1.3D → U = 1; D ≤ l < 1.3D → U = 1 − x̄/l.
       - A_n = A_g − 2·t_des·w, with w blank → t_p + 0.125.
       - It collects errors: no t_p (and no w), no l, l below the case limit, A_n ≤ 0.
     - `sbTenFor`: no helper → `tensionStrength(p,An,U)` as before. Helper with errors → `t.blocked` (text), φPn = 0. Otherwise A_n = min(typed, helper) and U = min(typed, helper) when typed, else the helper's.
  2. `designAll` and `memberDesignAll`:
     - before: `if(!D.ten)D.ten=tensionStrength(p,dsn.ten&&dsn.ten.An,dsn.ten&&dsn.ten.U);` and `C.dcrPt=Math.abs(man.Pu)/C.phiPt;` (`r.Pu` in member mode);
     - after: `if(!D.ten)D.ten=sbTenFor(p,dsn.ten);` and `C.dcrPt=D.ten.blocked?Infinity:Math.abs(man.Pu)/C.phiPt;`.
  3. Checks list, Tension `detail`: `blocked — <reason>` when blocked; otherwise `(shear-lag helper, Table D3.1 case N)` is appended. The tension warning: when blocked, a new message with the reason replaces the standard one.
  4. `secEffLen` input (card "Compression Effective Lengths"), after the "Axial tension" hint, for HSSR / HSSP: the checkbox `tenHlpOn` and, when on, `tenHlpTp`, `tenHlpW`, `tenHlpL`, `tenHlpPl` (rect only), plus a hint.
  5. `tensionSections`, card `tnCap`: `if(t.hlp)sbTenHelperWork(body,t);` and, when blocked, an errBox with return. The rupture block's A_n / U vars name the source ("shear-lag helper (above)", "entered" or "blank").
  6. New `sbTenHelperWork(body,t)`: the eqBlock "Shear-lag factor and net area (helper …)" [Table D3.1 case N, §B4.3b] and the notes.
- **Governing provisions:** AISC 360-16 Table D3.1 cases 5 and 6; §B4.3b (slotted HSS welded to a gusset: A_n = A_g − thickness × total width removed); §D3 Eq. D3-1; §D2 Eq. D2-1, D2-2.
- **Check cases:**
  - **HSS8X6X1/2 Gr. B, case 6.** H = 8, B = 6, l = 10 in, gusset 1/2 in (w 0.625): x̄ = 2.357 in, U = 0.764, A_n = 11.6 − 2(0.465)(0.625) = 11.019 in², φPn = 0.75(58)(0.764)(11.019) = **366.3 kip**. Helper off: 480.2 kip (yielding, A_n = A_g, U = 1). Spreadsheet: 385.7 kip.
  - **HSS10.000X0.500 Gr. C round, case 5.** l = 12 in, gusset 3/4 in (w 0.875): x̄ = 3.183 in, U = 0.7347, A_n = 13.086 in², φPn = 0.75(62)(9.614) = **447.1 kip**. With l = 13 in, U = 1.0; with l = 9 in, blocked.
- **Decisions (pending engineer review):**
  1. When a typed A_n or U is also present, the smaller of the typed and helper values governs.
  2. Incomplete or out-of-range helper inputs make the tension check FAIL with the reason; there is no fallback to A_n = A_g, U = 1.
  3. The helper is offered for HSS rect / round only (not Pipe).
- **How verified:**
  - Headless Chromium, origin/main against the branch, 10 cases with the helper off or absent: `AN` identical; all texts identical apart from the new checkbox label.
  - Node `sbeam-hss` test 8; check-syntax; `aisc-hss`.
  - Smoke tests pass: builtup, h1-composite, phone-layout, decimal-entry, project-library, start-chooser. list-input `--part sbeam` fails the same 2 baseline checks as main.
- **Saved data (§5):** new optional field only (absent = off). No key or format changed.
- **Other copies:** none. The batch tension columns are unchanged.
- **Open items:** gusset plate, welds, block shear and the HSS wall at the slot end are not checked (stated on the card). Two-side-gusset case 6 is not offered.

## 2026-11-13 — PR: claude/sbeam-analysis-summary (PR #1479: https://github.com/mlococo88/All-Structural/pull/1479) (SBAS) — Analysis tab: summary of all load combinations, envelope station table   [display only]
- **Engineer's request (2026-11-13):** "the analysis results should have a summary table at the top of the tab showing all the results summarized. The tabulated results in section 8 is nice but it only shows one load case which may not be the governing one."
- **Problem:** the Analysis tab showed the peaks and reactions of each combination only inside that combination's own card, and Tabulated Results only for the selected combination.
- **Code (re-apply by hand):**
  1. CSS, after `table.tbl tr.gov td{background:#FEF6E7}`: the `SBAS` block (`.sbAsWrap` scrolls a wide table inside its card; `td.sbAsGov` highlight; `tr.sbAsEnv` Governing rows; `tr.sbAsCur` the selected combination; `a.sbAsSel`).
  2. `buildAnalysisTab`, before:
     ```js
     function buildAnalysisTab(pg){
       comboSelector(pg);
     ```
     after:
     ```js
     function buildAnalysisTab(pg){
       if(AN&&AN.combos&&AN.combos.length)mkSection('anSum','Summary of All Load Combinations',body=>sbAsSummary(body),pg);   /* SBAS (2026-11-13) */
       comboSelector(pg);
     ```
  3. `buildAnalysisTab`, the card `mkSection('anTable','Tabulated Results — '+c.name,…` (before: `body.appendChild(stationTable(c));` plus the Rows hint) becomes: a "Table shows" select (`data-fkey="anTblView"`: "Selected combination (…)" / "Envelope of all combinations", disabled with one combination); `SBAS.tbl==='env'` shows `sbAsEnvTable()` in a `.sbAsWrap` with its hint; otherwise `stationTable(c)` as before, the Rows hint extended by "This table is for one combination; choose "Envelope of all combinations" above, or see the Summary of All Load Combinations at the top of this tab." (more than one combination). Title: `'Tabulated Results — '+(envT?'Envelope of All Combinations':c.name)`.
  4. New, after `buildAnalysisTab`: `const SBAS={tbl:'combo'}` (in memory only), `sbAsWorkedId()` (combination id → the first combination with the same `sig`, where it is worked, §7.2), `sbAsPick(id)` (sets the `dispCombo` select and fires its change event: the combo selector's own path), `sbAsName`, `sbAsVal`, `sbAsSummary(body)`, `sbAsEnvTable()`.
     - Summary columns: V max, V min, M max (+), M min (−), each with "at x"; R at each non-free node; Mᴿ at a fixed node. Values `fmt(…,3)` of `cb.Vmax.v/.x`, `cb.Vmin`, `cb.Mmax`, `cb.Mmin`, `cb.R[j].v`, `cb.R[j].m`: the same numbers and format as the combination's card.
     - Governing per column: largest |value| (first combination on a tie; equal printed values all highlighted and all named). Rows "Governing (largest |value|)" and "Governing combination".
     - Deflection: not computed per strength combination, so not in the table; a note and a "Worked in" link to Serviceability · Deflection Curves.
     - Envelope rows: span tenth-points, supports, the V=0 stations of every combination, user stations; at each, every combination evaluated exactly as `stationTable` does (`evalVM(x∓1e-7, cb.R, cb.f)`), max and min of Vₗ, Vᵣ, M with the combination ("all" when every combination prints the same value).
  5. `sbrTab`, TABLE branch, the row map: before `const t=sbrText(td);return {t,n:…,span:…};` → after: also `key` from `td.querySelector('.sbrKey[data-tab][data-sec]')` through `links(…)` (a § link to that card's first step) and `cls:'hi'` for `td.sbAsGov`. No existing table has either, so no other Report table changes.
- **Links (§6):** on screen, each value → the worked card `anC_<id>` (sbdGoto: opens and scrolls); a combination name selects it. Report: the combination name and Governing combination cells carry "§x.y".
- **Governing provision:** none (display only; statics as already worked per combination).
- **Check case** (3-span: fixed A, 20 / 25 / 18 ft + 6 ft cantilever, roller B, C, D; point 12 kip LL at 10 ft in span 2, 5 kip DL at the tip; default trib loads; W18X50), combination 1.2DL + 1.6LL + 0.5SL: summary row V max 23.605 at 20.000, V min −17.595 at 45.000, M max 100.587 at 30.000, M min −91.464 at 20.000, R_A 4.140, Mᴿ_A −1.732, R_B 37.065, R_C 26.209, R_D 18.506; the same numbers as that combination's card (peaks table and reaction blocks). Before: these appeared only in the card. Governing row: V max 23.605, M max 100.587, M min −91.464 (all this combination).
- **How verified:** headless Chromium, origin/main against the branch, five beam projects (simple span; 3 spans + cantilever with point and negative wind loads; 2 spans fixed-pin-roller with partial load and user stations; point loads only; fixed cantilever): `AN` JSON identical; Summary, Schematic and Load Derivation texts identical; Analysis and Report differ only by the new card, the extended hint and the section numbers. Branch: every summary value equals AN and the worked card (1,573 comparisons), every envelope value equals the max / min of the combinations' own station values. Member and batch modes: `AN` and every tab text identical. New smoke test `steel-beam-analysis-summary` (9 checks).
- **Saved data (§5):** no key or format change. The Tabulated Results choice is in memory only; the new card's collapse state goes in the existing `S.ui.collapse` map under `anSum`, as every card.
- **Other copies:** none.
- **Open items:** the envelope table has in-app links only (no § refs in the Report, to keep it readable).

## 2026-11-13 — PR: claude/hss-chapter-k (PR #1480: https://github.com/mlococo88/All-Structural/pull/1480) (SBHK) — concentrated forces on HSS walls for beam-type loads: transverse plate across the face, bearing on a cap plate / seat at supports   [new checks, §4; new optional fields `S.design.hssK`, `S.member.hssK`]
- **Engineer's decision HSS-2 (2026-11-13):** add Chapter K checks for beam-type loads on HSS walls (HSS review gap A6).
- **Article numbering (AISC 360-16):**
  - Concentrated forces on HSS are §K2: §K2.2 round (Table K2.1 / K2.1A); §K2.3 rectangular, which sends the loads to the applicable limit states of Chapter J.
  - B_e is §K1.2a, Eq. K1-1.
  - How Chapter J applies to an HSS: Commentary J10 and K1.2.
  - The cap-plate dispersion model is Commentary K2.3 (axial load).
  - §K3 covers HSS-to-HSS.
- **Code (re-apply by hand):**
  1. New functions `hssKPrm`, `hssKCaps`, `hssKAt` and `hssKLocs`, with the SBHK comment block, plus `sbHssKCheck(D)`. All are placed before `/* ---------- J10 concentrated forces (I & C) ---------- */`.
  2. `designAll`:
     - before the `/* M3: J10.4 inputs …` comment: `if(p._fam==='HSSR'||p._fam==='HSSP')D.hssK=hssKLocs(p,Ltot);`;
     - in each combination, after the J10 demands: `if(D.hssK)C.hssK=D.hssK.map(lo=>{…})`. The force is the support reaction `cb.R[node].v` or the factored sum of the point loads at x (as J10); M_u comes from `evalVM(x)`; P_u is `man.Pu`.
  3. `memberDesignAll`:
     - before `rows.forEach(r=>{`: `if(p._fam==='HSSR'||p._fam==='HSSP')D.hssK=hssKLocs(p,0);`;
     - per row, after the J10 block: `C.hssK=[…hssKAt(p,lo.caps,+S.member.j10.R||0,r.Pu||0,Math.abs(r.Mux||0))]`.
  4. `buildDesignChecks`: `}else D.checks.push({label:'Concentrated forces',ref:'J10',na:true,` becomes `}else if(D.hssK)sbHssKCheck(D); else D.checks.push({label:'Concentrated forces',ref:'J10',na:true,`.
  5. `buildJ10Tab`: first line after `const D=dOrNull(pg),p=AN.sect;if(!D)return;` → `if(!(p._kind==='I'||p._kind==='C')&&D.hssK){sbHssKTab(pg,D,p);return;}`. New functions `sbHssKTab(pg,D,p)` and `sbHssKWork(body,p,lo)` (cards `hkCap`, `hkW<i>`, `hk_<combo>`).
  6. `secJ10` (input card `inJ10`): before the HSS pointer hint, add `if(pk&&(pk._kind==='R'||pk._kind==='P')&&(S.section.family==='HSSR'||S.section.family==='HSSP')){sbHssKInputs(body,pk);return;}`. New function `sbHssKInputs(body,pk)`. It writes the fields only on entry, so opening a project does not change it.
- **Equations (rect, t = design wall, k = 1.5t, ×2 walls):**

  | Limit state | Equation | φ |
  |---|---|---|
  | Plate local yielding | B_e = (10/(B/t))(F_y t/(F_yp t_p))B_p ≤ B_p (K1-1); R_n = F_yp t_p B_e | 0.90 |
  | Punching (B_p ≤ B − 2t) | R_n = 0.6F_y t(2l_b + 2B_e) | 0.95 |
  | Sidewall yielding | 2F_y t(5k + l_b) (J10-2); within H of the end, 2F_y t(2.5k + l_b) (J10-3) | 1.00 |
  | Sidewall crippling (compressive) | 2 × (J10-4 / J10-5a / J10-5b) with d = H − 3t, t_f = t_w = t; Q_f = min(1, 1.3 − 0.4U/β) (K3-14) | 0.75 |

  **Round:** R_n = F_y t²[5.5/(1 − 0.81B_p/D)]Q_f (K2-1a), φ 0.90; Q_f = 1 − 0.3U(1 + U) (K2-3); the Table K2.1A limits produce warnings.

  **U** = P_ro/(F_y A_g) + |M_ro|·12/(F_y S) (K2-4).
- **Check cases:**
  - **HSS8X8X1/2 Gr. C,** 20 ft, P = 5 D + 10 L at midspan, plate 7 × 1/2 (F_yp 36):
    - B_e = 5.255 in;
    - φR_n: plate 85.14, punching 152.55, sidewall yielding 185.42, crippling 383.40·Q_f;
    - 1.2D + 1.6L: R_u 22.0, M_u 112.93, U 0.8687, Q_f 0.9029 → governing plate yielding, DCR **0.258**.
  - **Supports,** bearing l_b = 4: J10-3 ×2 = 267.08; J10-5b ×2 = 671.21·Q_f.
  - **HSS10.000X0.500 Gr. C,** plate 6 in: 106.43·Q_f; U 0.9303, Q_f 0.4613 → φR_n 44.18, DCR **0.498**.
  - **Member mode,** R 30, M_ux 60: DCR 0.352.
- **Decisions (pending engineer review):**
  1. k = 1.5t.
  2. Plate yielding φ 0.90 (§J4.1/J4.4).
  3. Punching φ 0.95 (Comm. K1.2), checked whenever B_p ≤ B − 2t, with B_ep = B_e (K1-1).
  4. Sidewall limit states checked for every β, with l_b only.
  5. Q_f always with the loaded face in compression; tension P taken as 0.
  6. F_yp blank → 36 ksi; l_b blank → t_p.
  7. Rect bearing is taken across the full width (sidewalls only); round bearing uses K2-1a with B_p (default D).
  8. Missing input at a location carrying force → FAIL. Round outside Table K2.1A → value shown with a warning.
  9. Rect B_p < 0.85B: face yield line not checked; warning, not blocked.
- **Not covered (stated in the tool):**
  - rect face yield line for B_p < 0.85B (no 360-16 equation; §J10.10, Manual Part 9);
  - §J10.5 pair of forces;
  - longitudinal plates;
  - cap plate loaded axially;
  - HSS-to-HSS;
  - plate / welds;
  - Pipe;
  - batch.
- **How verified:**
  - Headless Chromium, origin/main against the branch, 13 cases. W and Pipe: `AN` and all texts identical. HSS without input: `AN` identical apart from the new `hssK` keys and the N/A detail of the Concentrated forces row.
  - Tab and Report: 0 KaTeX errors; 390 px: no sideways scroll; UI override and edit confirmed.
  - Node `sbeam-hss` test 9; check-syntax; `aisc-hss`.
  - Smoke tests pass: builtup, h1-composite, phone-layout, decimal-entry, project-library, start-chooser. list-input `--part sbeam` fails the same 2 baseline checks as main.
- **Other copies:** none.
- **Open items:** the batch keeps the HSS N/A note. Per-location inputs are keyed by support index and by point-load x (`P<x>`), so moving a load drops its own override and falls back to the group value.

## 2026-11-13 — PR: claude/hss-torsion-span (PR #1482: https://github.com/mlococo88/All-Structural/pull/1482) (TLS9) — member mode, round HSS torsion with no member span L: L = ∞ (lower bound), not L_b   [calculation change, §4]
- **Engineer's decision HSS-9 (2026-11-13):** in member check mode, a round HSS with no member span L entered uses the length-independent lower bound F_cr = min(0.6F_y, Eq. H3-2b), i.e. L = ∞, instead of falling back to L_b. A warning asks for the span. Other checks keep their L_b fallback. Closes the second open item of TLEN (#1468).
- **Code (re-apply by hand):** `memberDesignAll`, TLEN block (anchor `TLEN (2026-11-13): Eq. H3-2a takes L`).
  - Before:
    ```js
    {const sp=memberSpan(),has=sp.v>0;
     const torsL={v:has?sp.v:null,src:has?(sp.src==='entered'?'member span L':'unbraced length Lᵇ — no member span L entered'):'no member length entered — Eq. H3-2a not used',fallback:!(has&&sp.src==='entered')};
     D.tors=torsionHSS(p,(has?sp.v*12:Infinity));
     … D.warns.push('Round HSS torsion: Eq. H3-2a needs the member length L (§H3.1(a)). '+(has?'No member span L is entered, so Lᵇ = …':'No length is entered, so H3-2a is not used …'));}
    ```
  - After (anchor `TLS9 (2026-11-13, engineer HSS-9)`):
    ```js
    {const sp=memberSpan(),has=sp.v>0&&sp.src==='entered';
     const torsL={v:has?sp.v:null,src:has?'member span L':'no member span L entered — L = ∞, Eq. H3-2a not used (lower bound)',fallback:!has};
     D.tors=torsionHSS(p,(has?sp.v*12:Infinity));
     if(p._kind==='P')D.torsL=torsL;
     if(p._kind==='P'&&anyTu&&torsL.fallback)D.warns.push('Round HSS torsion: Eq. H3-2a needs the member length L (§H3.1(a)). '+
       'No member span L is entered, so L = ∞ is used: Fᶜʳ = min(0.6Fᵧ, H3-2b) = '+fmt(D.tors.Fcr,2)+' ksi, the length-independent lower bound (conservative). Enter the member span L in <b>Lateral Bracing &amp; Cᵇ</b> for the full value.');}
    ```
  - `torsRoundWork`: `'not entered'` → `'∞ (not entered)'`; `'F_{cr,a}\\ \\text{(H3-2a) not used: no member length}'` → `'F_{cr,a}\\ \\text{(H3-2a) not used: no member span }L\\ (L=\\infty)'`.
- **Governing provision:** AISC 360-16 §H3.1(a), Eq. H3-2a (L = member length) and Eq. H3-2b.
- **Check case:** HSS20.000X0.250 A500 Gr. C round (F_y 46), 60 ft member, span blank, L_b = 30 ft, T_u = 100 kip·ft. D/t = 85.84, C = 141.
  - **Before:** L = L_b = 360 in, H3-2a = 32.18 ksi, capped at 27.60 → φT_n = 0.9(27.60)(141)/12 = **291.9 kip·ft** (DCR 0.343).
  - **After:** L = ∞, F_cr = min(27.6, H3-2b = 21.88) = 21.88 → φT_n = 0.9(21.88)(141)/12 = **231.4 kip·ft** (DCR 0.432).
  - H3-6 interaction: 0.1174 → 0.1868.
  - With L_b = 60 ft and the span blank: 240.6 → 231.4. With the span 60 ft entered: 240.6, unchanged.
- **How verified:**
  - Headless Chromium, origin/main against the branch, 6 cases. W, rect HSS, the round span-entered case and the round beam are identical (`AN`, all texts). The round span-blank cases differ only in the torsion values, the torsion DCR, the interaction and the warning; self-weight and deflection are unchanged.
  - Node `sbeam-hss` test 4 updated; check-syntax; `aisc-hss`.
  - Smoke tests pass: builtup, h1-composite, analysis-summary, phone-layout, decimal-entry, project-library, start-chooser. list-input `--part sbeam` fails the same 2 baseline checks as main.
- **Saved data:** none changed.
- **Other copies:** none.
- **Open item (reported, not fixed):** the Excel export (`xlChecks`) throws for every HSS. Round HSS, beam and member mode: §10 minor shear writes `2*«bf»*«tf»`. Rect HSS: the F2 L_r formula uses `«rts»` / `«ho»`. Checked on origin/main; W-shapes export.

## 2026-11-13 — PR: claude/sbeam-xsec-dims (PR #1484: https://github.com/mlococo88/All-Structural/pull/1484) (SBXD) — cross-section drawings: dimensions, callouts and notes laid out outside the shape, no overlaps   [display only]
- **Engineer's request (2026-11-13):** "review the cross section graphics, there are some overlapping dimensions, specifically when using an HSS beam."
- **Graphics reviewed:** `xsecFig` (Schematic & Inputs `#xsecSchem`, Mₓ `#xsecMx`, Compression `#xsecCp`, Section Properties `#xsecSect`; the Report and print use the same figures as PNG at 2.3 × height), `compXsecFig` (`#xsecComp`, `#xsecCompSch`) and `compElevFig` (`#elevComp`, `#elevCompSch`). The tool has no DXF export of these drawings. Torsion, Validation and the input panel have no cross-section drawing; a built-up section is drawn by `xsecFig` as an I-shape.
- **Problems (before), at 1400 px and 390 px:**
  - rectangular HSS: the `t` callout (arrow to the right at mid-height) ran into the `H` dimension on the right and its text; the `H` line ran through the `t` text; `b = B − 3t` was written inside the tube over the top wall; for the wide-flat case `t` and `H` overlapped;
  - round HSS: the `t` callout ran past the plot edge (large D);
  - W / C: `d` (right) and the `t_w` callout overlapped; the `t_f` leader crossed the `d` label; `k` and `h` labels sat on the web (narrow flanges) and the `t_w` leader crossed `h`; "compression flange" was written over the flange; the channel's `t_f` ran off the plot;
  - composite section / elevation: the stud callout ran off the left edge and over `t`; `PNA` over `a`; the rib note over the deck lines; `h_r`, `t`, `Y_con` texts crossed by neighbouring dimension lines; the elevation title was cut off; `d` outside the plot;
  - all dimension texts 8.5–9 px.
- **Fix (display only, `AN` unchanged):** new helpers `sbxdW`, `sbxdWref`, `sbxdWrap`, `sbxdLayout`, `sbxdPlace` (before `xsecFig`).
  - Overall width below, depth on the left, HSS flat width `b = B − 3t` on top, with extension lines; thickness and detail callouts (`t`, `t_f`, `k`, `t_w`, `h`) in a column on the right with leaders, stacked so they never touch; composite labels (0.85f′c / C, PNA, F_y tension, rib note) as coloured note rows under the drawing; stud and `w_r` callouts above.
  - Dimensions on a side go in tiers (those whose text fits between the ends nearest the shape, shortest first). A text that does not fit is placed past an end with the dimension line carried to it, so that no extension line crosses a text.
  - Offsets are set in px and converted to inches at the smallest scale the figure can be drawn at: the tab width (`#tabPages`) or the Report's 2.3 × height, whichever is smaller, so the layout holds on a phone and in the Report.
  - Texts are 10 px (were 8.5–9). Long titles wrap at their ` · ` separators. Margins 14 px (were 26/28); the pads are inside the axis ranges.
  - Shapes drawn by the layout are named `sbxd`, the steel outline `steel` (for the test).
- **Code (re-apply by hand):** the full diff of the tool file:
```diff
diff --git a/Steel Beam Design - AISC 15th.html b/Steel Beam Design - AISC 15th.html
index ea4ace2..89f7db7 100644
--- a/Steel Beam Design - AISC 15th.html	
+++ b/Steel Beam Design - AISC 15th.html	
@@ -9213,4 +9213,168 @@ function xsecGeom(p){
 }
 function pathStr(pts){return 'M '+pts.map(q=>fmt(q[0],4)+','+fmt(q[1],4)).join(' L ')+' Z';}
+/* SBXD (2026-11-13): layout of the dimensions, callouts and notes of the cross-section drawings (display only).
+   Every text is placed outside the drawn geometry, on its own side: dimension strings in tiers offset outward
+   (shortest nearest the shape), thickness / detail callouts in a column with leaders, notes in rows under the
+   drawing. Offsets are set in screen pixels and converted to inches at the smallest scale the figure can be
+   shown at (the tab width on screen, 2.3 x the height in the Report), so nothing overlaps at any width. */
+const SBXD={fs:10,th:14,gap:9,pitch:24,col:'#64748B',tc:'#334155',ext:'#94A3B8'};
+function sbxdW(html,fs){   /* estimated text width, px */
+  const t=String(html).replace(/<br>/g,'\n').replace(/<[^>]+>/g,'').split('\n');
+  return Math.max.apply(null,t.map(x=>x.length))*(fs||SBXD.fs)*0.6+8;
+}
+function sbxdWref(h,ml,mr){   /* narrowest plot width the figure is drawn at, px */
+  const tp=document.getElementById('tabPages');
+  const w=(tp&&tp.clientWidth>0)?tp.clientWidth-32:Math.min(window.innerWidth||800,800)-60;
+  return Math.max(150,Math.min(w,2.3*h-8)-ml-mr);
+}
+function sbxdWrap(txt,maxW,fs){   /* break a title so that each line fits maxW px: at its ' · ' separators, else at spaces */
+  if(sbxdW(txt,fs)<=maxW)return txt;
+  const fill=(parts,sep)=>{const lines=[];let cur='';
+    parts.forEach(w=>{const c=cur?cur+sep+w:w;if(cur&&sbxdW(c,fs)>maxW){lines.push(cur);cur=w;}else cur=c;});
+    if(cur)lines.push(cur);return lines;};
+  let lines=fill(String(txt).split('  \u00B7  '),'  \u00B7  ');
+  if(lines.some(l=>sbxdW(l,fs)>maxW))lines=fill(String(txt).split(' '),' ');
+  return lines.join(' <br>');   /* the space keeps the words apart where the Report strips the tags */
+}
+/* o: {bb:{x0,x1,y0,y1} inches, h, mt, mb, ml, mr (px), title,
+       dims:[{side:'B'|'T'|'L'|'R', a, b, txt, e?, ea?, eb?, ext?}]   (a, b along the side; ea / eb: where the extension
+            lines start, across the side; ext:false: no extension lines)
+       calls:[{side:'R'|'L'|'T'|'B', x, y, txt, col?, arrow?}]       (x, y: the point the leader ends at)
+       notes:[{txt, col?}]}                                          (rows under the drawing, left-aligned)
+   returns {shapes, anns, xr, yr, mt, title} */
+function sbxdLayout(o){
+  const bb=o.bb,Wg=Math.max(bb.x1-bb.x0,1e-6),Hg=Math.max(bb.y1-bb.y0,1e-6);
+  let mt=o.mt,title=o.title||null,L=null;
+  for(let pass=0;pass<3;pass++){
+    const plotH=o.h-mt-o.mb,Wref=sbxdWref(o.h,o.ml,o.mr);
+    let s=Math.min(plotH/Hg,Wref/Wg);
+    for(let it=0;it<40;it++){
+      L=sbxdPlace(o,s,Wref);
+      const sN=Math.min((plotH-L.py)/Hg,(Wref-L.px)/Wg);
+      if(sN>=s*0.999)break;
+      s=Math.max(sN,s*0.6,1e-3);
+    }
+    if(!title)break;
+    const svgW=Math.min(Wref,(plotH)*(L.xr[1]-L.xr[0])/(L.yr[1]-L.yr[0]))+o.ml+o.mr;
+    const tw=sbxdWrap(o.title,svgW-12,11),n=tw.split('<br>').length;
+    const mt2=o.mt+(n-1)*14;
+    title=tw;
+    if(mt2===mt)break;
+    mt=mt2;
+  }
+  L.mt=mt;L.title=title;
+  return L;
+}
+function sbxdPlace(o,s,Wref){
+  const bb=o.bb,u=v=>v/s,th=SBXD.th,fs=SBXD.fs;
+  const shapes=[],anns=[];
+  const pad={L:0,R:0,T:0,B:0};   /* px used outward of each side of bb */
+  const over={L:0,R:0,T:0,B:0};  /* px of text running past bb along a side (adds to the neighbouring side) */
+  const ln=(x0,y0,x1,y1,c,w,d)=>shapes.push({type:'line',x0,x1,y0,y1,name:'sbxd',line:{color:c||SBXD.col,width:w||1,dash:d}});
+  const horiz=sd=>sd==='B'||sd==='T';
+  const edge=sd=>sd==='B'?bb.y0:sd==='T'?bb.y1:sd==='L'?bb.x0:bb.x1;
+  const sgn=sd=>(sd==='B'||sd==='L')?-1:1;
+  /* ---- dimension strings, in tiers ---- */
+  ['B','T','L','R'].forEach(sd=>{
+    const ds=(o.dims||[]).filter(d=>d.side===sd&&isFinite(d.a)&&isFinite(d.b)&&Math.abs(d.b-d.a)>1e-9)
+      .map(d=>({d,lo:Math.min(d.a,d.b),hi:Math.max(d.a,d.b),w:sbxdW(d.txt)}));
+    /* strings whose text fits between the ends first (shortest nearest the shape), then the others outermost */
+    const fits=q=>(q.hi-q.lo)*s>=q.w+8;
+    ds.sort((p,q)=>(fits(q)-fits(p))||((p.hi-p.lo)-(q.hi-q.lo)));
+    const tiers=[];
+    ds.forEach(q=>{
+      const mid=(q.lo+q.hi)/2,hw=u(q.w/2),gp=u(6);
+      /* text centre: between the ends if it fits, else just past an end (the dimension line is carried to it) */
+      /* (centred anyway when no other string on this side has an end under the centred text) */
+      const clear=!ds.some(r=>r!==q&&[r.lo,r.hi].some(v=>v>mid-hw-u(2)&&v<mid+hw+u(2)));
+      const cands=(fits(q)||clear)?[mid]:[q.hi+gp+hw,q.lo-gp-hw,mid];
+      let pick=null;
+      for(let k=0;k<=tiers.length&&!pick;k++){
+        for(const c of cands){
+          const t0=c-hw,t1=c+hw,e0=Math.min(q.lo,t0)-u(4),e1=Math.max(q.hi,t1)+u(4);
+          const T=tiers[k]||[];
+          if(T.some(r=>r.e0<e1&&e0<r.e1))continue;                                       /* same tier: no overlap */
+          if(tiers.slice(0,k).some(T2=>T2.some(r=>[q.lo,q.hi].some(v=>v>r.t0&&v<r.t1))))continue;   /* own extension lines vs nearer texts */
+          if(tiers.slice(k+1).some(T2=>T2.some(r=>[r.lo,r.hi].some(v=>v>t0&&v<t1))))continue;      /* farther extension lines vs own text */
+          pick={k,c,t0,t1,e0,e1};break;
+        }
+      }
+      if(!pick){const c=mid;pick={k:tiers.length,c,t0:c-hw,t1:c+hw,e0:Math.min(q.lo,c-hw)-u(4),e1:Math.max(q.hi,c+hw)+u(4)};}
+      if(!tiers[pick.k])tiers[pick.k]=[];
+      tiers[pick.k].push(Object.assign(q,pick));
+    });
+    const E=edge(sd),g=sgn(sd);
+    tiers.forEach((T,k)=>{
+      const off=SBXD.gap+k*SBXD.pitch,P=E+g*u(off);
+      T.forEach(q=>{
+        const d=q.d,tick=u(4),tc=P+g*u(3+th/2);
+        /* line from end to end, carried to text placed past an end */
+        const l0=Math.min(q.lo,q.t0+u(2)),l1=Math.max(q.hi,q.t1-u(2));
+        if(horiz(sd)){
+          ln(l0,P,l1,P);
+          [q.lo,q.hi].forEach(x=>ln(x,P-tick,x,P+tick));
+          if(d.ext!==false)[[q.lo,d.a<d.b?d.ea:d.eb],[q.hi,d.a<d.b?d.eb:d.ea]].forEach(([x,e])=>{
+            const e0=(e!=null?e:E)+g*u(2);ln(x,e0,x,P+g*u(3),SBXD.ext,0.8);});
+          anns.push({x:q.c,y:tc,text:d.txt,showarrow:false,xanchor:'center',yanchor:'middle',
+            font:{size:fs,color:d.col||SBXD.tc},bgcolor:'rgba(255,255,255,.85)'});
+          over.L=Math.max(over.L,(bb.x0-q.e0)*s);over.R=Math.max(over.R,(q.e1-bb.x1)*s);
+        }else{
+          ln(P,l0,P,l1);
+          [q.lo,q.hi].forEach(y=>ln(P-tick,y,P+tick,y));
+          if(d.ext!==false)[[q.lo,d.a<d.b?d.ea:d.eb],[q.hi,d.a<d.b?d.eb:d.ea]].forEach(([y,e])=>{
+            const e0=(e!=null?e:E)+g*u(2);ln(e0,y,P+g*u(3),y,SBXD.ext,0.8);});
+          anns.push({x:tc,y:q.c,text:d.txt,showarrow:false,textangle:-90,xanchor:'center',yanchor:'middle',
+            font:{size:fs,color:d.col||SBXD.tc},bgcolor:'rgba(255,255,255,.85)'});
+          over.B=Math.max(over.B,(bb.y0-q.e0)*s);over.T=Math.max(over.T,(q.e1-bb.y1)*s);
+        }
+      });
+    });
+    if(tiers.length)pad[sd]=SBXD.gap+(tiers.length-1)*SBXD.pitch+3+th;
+  });
+  /* ---- callouts: a column (R / L) or rows (T / B), with leaders ---- */
+  const arrow=(c,ax,ay)=>Object.assign({x:c.x,y:c.y,ax,ay,axref:'x',ayref:'y',text:c.txt,showarrow:true,arrowhead:2,arrowsize:0.8,
+    arrowwidth:1,arrowcolor:SBXD.col,xanchor:'center',yanchor:'middle',font:{size:fs,color:c.col||SBXD.tc},bgcolor:'rgba(255,255,255,.85)'});
+  const plain=(c,x,y)=>({x,y,text:c.txt,showarrow:false,xanchor:'center',yanchor:'middle',font:{size:fs,color:c.col||SBXD.tc},bgcolor:'rgba(255,255,255,.85)'});
+  ['R','L'].forEach(sd=>{
+    const cs=(o.calls||[]).filter(c=>c.side===sd).map(c=>Object.assign({},c,{w:sbxdW(c.txt)})).sort((p,q)=>q.y-p.y);
+    if(!cs.length)return;
+    const off=pad[sd]+(pad[sd]?10:16),sep=u(th+3),E=edge(sd),g=sgn(sd);
+    let prev=Infinity;
+    cs.forEach(c=>{c.yy=Math.min(c.y,prev-sep);prev=c.yy;});
+    /* centre the column on its targets where the stacking pushed it down */
+    const sh=cs.reduce((a,c)=>a+(c.y-c.yy),0)/cs.length;
+    cs.forEach(c=>{c.yy+=sh;});
+    let wmax=0;
+    cs.forEach(c=>{
+      const cx=E+g*u(off+c.w/2);wmax=Math.max(wmax,c.w);
+      anns.push(c.arrow===false?plain(c,cx,c.yy):arrow(c,cx,c.yy));
+      over.T=Math.max(over.T,(c.yy-bb.y1)*s+th/2+2);over.B=Math.max(over.B,(bb.y0-c.yy)*s+th/2+2);
+    });
+    pad[sd]=off+wmax;
+  });
+  ['T','B'].forEach(sd=>{
+    const cs=(o.calls||[]).filter(c=>c.side===sd);
+    const E=edge(sd),g=sgn(sd);
+    cs.forEach(c=>{
+      const w=sbxdW(c.txt),off=pad[sd]+(pad[sd]?8:(c.arrow===false?6:14));
+      const cy=E+g*u(off+th/2);
+      anns.push(c.arrow===false?plain(c,c.x,cy):arrow(c,c.x,cy));
+      over.L=Math.max(over.L,(bb.x0-c.x)*s+w/2+2);over.R=Math.max(over.R,(c.x-bb.x1)*s+w/2+2);
+      pad[sd]=off+th;
+    });
+  });
+  const P={L:Math.max(pad.L,over.L)+4,R:Math.max(pad.R,over.R)+4,T:Math.max(pad.T,over.T)+4,B:Math.max(pad.B,over.B)+4};
+  /* ---- notes: rows under everything, left-aligned at the left edge of the plot ---- */
+  (o.notes||[]).forEach(n=>{
+    const w=sbxdW(n.txt),need=w+2-((bb.x1-bb.x0)*s+P.L+P.R);
+    if(need>0)P.R+=need;
+    const y=bb.y0-u(P.B+3+th/2);
+    anns.push({x:bb.x0-u(P.L-2),y,text:n.txt,showarrow:false,xanchor:'left',yanchor:'middle',
+      font:{size:fs,color:n.col||SBXD.tc},bgcolor:'rgba(255,255,255,.85)'});
+    P.B+=3+th;
+  });
+  const xr=[bb.x0-u(P.L),bb.x1+u(P.R)],yr=[bb.y0-u(P.B),bb.y1+u(P.T)];
+  return{shapes,anns,xr,yr,px:P.L+P.R,py:P.T+P.B};
+}
 function xsecFig(p,opts){
   opts=opts||{};
@@ -9218,55 +9382,42 @@ function xsecFig(p,opts){
   const shapes=[],anns=[],data=[];
   const STEEL='#5B7290',EDGE='#16304F';
-  shapes.push({type:'path',path:g.paths.map(pathStr).join(' '),
+  shapes.push({type:'path',name:'steel',path:g.paths.map(pathStr).join(' '),
     fillcolor:STEEL,opacity:0.55,fillrule:'evenodd',
     line:{color:EDGE,width:1.6},layer:'below'});
-  const pad=Math.max(g.W,g.H)*0.26;
-  const xr=[-g.W/2-pad,g.W/2+pad],yr=[-g.H/2-pad*0.55,g.H/2+pad*0.55];
-  /* ---- dimension helper ---- */
-  const dimH=(x0,x1,y,txt)=>{
-    shapes.push({type:'line',x0,x1,y0:y,y1:y,line:{color:'#64748B',width:1}});
-    [x0,x1].forEach(x=>shapes.push({type:'line',x0:x,x1:x,y0:y-g.H*0.012,y1:y+g.H*0.012,line:{color:'#64748B',width:1}}));
-    anns.push({x:(x0+x1)/2,y,text:txt,showarrow:false,yshift:9,font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
-  };
-  const dimV=(y0,y1,x,txt)=>{
-    shapes.push({type:'line',x0:x,x1:x,y0,y1,line:{color:'#64748B',width:1}});
-    [y0,y1].forEach(y=>shapes.push({type:'line',x0:x-g.W*0.012,x1:x+g.W*0.012,y0:y,y1:y,line:{color:'#64748B',width:1}}));
-    anns.push({x,y:(y0+y1)/2,text:txt,showarrow:false,textangle:-90,xshift:-10,
-      font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
-  };
+  /* ---- dimensions and callouts (SBXD): overall width below, depth on the left, flat width on top,
+     thickness and detail callouts on the right with leaders; laid out by sbxdLayout ---- */
+  const dims=[],calls=[],notes=[];
   const hov=[];
   const addHov=(x,y,t)=>hov.push({x,y,t});
+  let bb;
   if(g.kind==='I'||g.kind==='C'){
     const d=p.d,bf=p.bf,tf=p.tf,tw=p.tw;
     const xL=(g.kind==='C')?-(g.xbar||0):-bf/2, xR=xL+bf;
-    dimH(xL,xR,-d/2-pad*0.42,'b<sub>f</sub> = '+fmt(bf,2)+'"');
-    dimV(-d/2,d/2,xR+pad*0.46,'d = '+fmt(d,2)+'"');
-    anns.push({x:xR+bf*0.02,y:d/2-tf/2,ax:34,ay:-22,text:'t<sub>f</sub> = '+fmt(tf,3)+'"',
-      showarrow:true,arrowhead:2,arrowsize:0.8,arrowcolor:'#64748B',font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
-    anns.push({x:(g.kind==='C'?(tw/2-(g.xbar||0)):0),y:0,ax:44,ay:0,text:'t<sub>w</sub> = '+fmt(tw,3)+'"',
-      showarrow:true,arrowhead:2,arrowsize:0.8,arrowcolor:'#64748B',font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
+    bb={x0:xL,x1:xR,y0:-d/2,y1:d/2};
+    dims.push({side:'B',a:xL,b:xR,txt:'b<sub>f</sub> = '+fmt(bf,2)+'"'});
+    dims.push({side:'L',a:-d/2,b:d/2,txt:'d = '+fmt(d,2)+'"'});
+    calls.push({side:'R',x:xR,y:d/2-tf/2,txt:'t<sub>f</sub> = '+fmt(tf,3)+'"'});
+    calls.push({side:'R',x:(g.kind==='C'?(tw-(g.xbar||0)):tw/2),y:0,txt:'t<sub>w</sub> = '+fmt(tw,3)+'"'});
     if(p.kdes>0){
       [1,-1].forEach(s=>shapes.push({type:'line',x0:xL,x1:xR,y0:s*(d/2-p.kdes),y1:s*(d/2-p.kdes),
         line:{color:'#B45309',width:1,dash:'dot'}}));
-      anns.push({x:xL+bf*0.06,y:d/2-p.kdes,text:'k = '+fmt(p.kdes,3)+'"',showarrow:false,
-        yshift:-8,xanchor:'left',font:{size:8.5,color:'#B45309'},bgcolor:'rgba(255,255,255,.85)'});
-      if(p.hClear)anns.push({x:xL+bf*0.06,y:0,text:'h = '+fmt(p.hClear,2)+'"',showarrow:false,
-        xanchor:'left',font:{size:8.5,color:'#B45309'},bgcolor:'rgba(255,255,255,.85)'});
+      calls.push({side:'R',x:xR,y:d/2-p.kdes,txt:'k = '+fmt(p.kdes,3)+'"',col:'#B45309'});
+      if(p.hClear)calls.push({side:'R',x:xR,y:-1e-9,txt:'h = '+fmt(p.hClear,2)+'"',col:'#B45309',arrow:false});
     }
     addHov(0,d/2-tf/2,'Top flange<br>b<sub>f</sub>/2t<sub>f</sub> = '+fmt(p.bf/(2*p.tf),2));
     addHov(0,0,'Web<br>h/t<sub>w</sub> = '+fmt(p.htw,2));
-    if(g.kind==='C')addHov(0,-d/2+tf/2,'x\u0304 = '+fmt(p.xbar,3)+'"  (centroid at x = 0)');
+    if(g.kind==='C')addHov(0,-d/2+tf/2,'x̄ = '+fmt(p.xbar,3)+'"  (centroid at x = 0)');
   }else if(g.kind==='R'){
-    dimH(-p.B/2,p.B/2,-p.Ht/2-pad*0.42,'B = '+fmt(p.B,2)+'"');
-    dimV(-p.Ht/2,p.Ht/2,p.B/2+pad*0.46,'H = '+fmt(p.Ht,2)+'"');
-    anns.push({x:p.B/2-p.tdes/2,y:0,ax:44,ay:0,text:'t = '+fmt(p.tdes,3)+'"',
-      showarrow:true,arrowhead:2,arrowsize:0.8,arrowcolor:'#64748B',font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
-    dimH(-p.bFlat/2,p.bFlat/2,p.Ht/2-p.tdes*1.9,'b = B \u2212 3t = '+fmt(p.bFlat,2)+'"');
+    bb={x0:-p.B/2,x1:p.B/2,y0:-p.Ht/2,y1:p.Ht/2};
+    dims.push({side:'B',a:-p.B/2,b:p.B/2,txt:'B = '+fmt(p.B,2)+'"'});
+    dims.push({side:'L',a:-p.Ht/2,b:p.Ht/2,txt:'H = '+fmt(p.Ht,2)+'"'});
+    calls.push({side:'R',x:p.B/2-p.tdes/2,y:0,txt:'t = '+fmt(p.tdes,3)+'"'});
+    dims.push({side:'T',a:-p.bFlat/2,b:p.bFlat/2,txt:'b = B − 3t = '+fmt(p.bFlat,2)+'"'});
     addHov(0,p.Ht/2-p.tdes/2,'Flange (major)<br>b/t = '+fmt(p.btdes,2));
     addHov(p.B/2-p.tdes/2,0,'Web (major)<br>h/t = '+fmt(p.htdes,2));
   }else{
-    dimH(-p.OD/2,p.OD/2,-p.OD/2-pad*0.42,'D = '+fmt(p.OD,3)+'"');
-    anns.push({x:p.OD/2-p.tdes/2,y:0,ax:46,ay:-14,text:'t = '+fmt(p.tdes,3)+'"',
-      showarrow:true,arrowhead:2,arrowsize:0.8,arrowcolor:'#64748B',font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
+    bb={x0:-p.OD/2,x1:p.OD/2,y0:-p.OD/2,y1:p.OD/2};
+    dims.push({side:'B',a:-p.OD/2,b:p.OD/2,ea:0,eb:0,txt:'D = '+fmt(p.OD,3)+'"'});
+    calls.push({side:'R',x:p.OD/2-p.tdes/2,y:0,txt:'t = '+fmt(p.tdes,3)+'"'});
     addHov(0,p.OD/2-p.tdes/2,'Wall<br>D/t = '+fmt(p.Dt,2));
   }
@@ -9277,6 +9428,5 @@ function xsecFig(p,opts){
     shapes.push({type:'rect',x0:xL,x1:xL+p.bf,y0:s*(p.d/2-p.tf),y1:s*p.d/2,
       fillcolor:'#B42318',opacity:0.30,line:{width:0}});
-    anns.push({x:xL+p.bf/2,y:s*(p.d/2-p.tf/2),text:'compression flange',showarrow:false,
-      font:{size:8.5,color:'#7A1710'},bgcolor:'rgba(255,255,255,.8)'});
+    calls.push({side:s>0?'T':'B',x:xL+p.bf/2,y:s*p.d/2,txt:'compression flange',col:'#7A1710',arrow:false});
   }
   /* ---- ineffective areas (E7 compression / F7 flexure) ---- */
@@ -9308,16 +9458,17 @@ function xsecFig(p,opts){
       line:{color:'#7A1710',width:0.8}});
   });
-  if(inef.length)anns.push({x:xr[0],y:yr[1],xanchor:'left',yanchor:'top',
-    text:'\u25a0 ineffective (removed from A<sub>e</sub>)',showarrow:false,
-    font:{size:8.5,color:'#7A1710'},bgcolor:'rgba(255,255,255,.85)'});
+  if(inef.length)notes.push({txt:'■ ineffective (removed from A<sub>e</sub>)',col:'#7A1710'});
   data.push({x:hov.map(h=>h.x),y:hov.map(h=>h.y),mode:'markers',
     marker:{size:14,color:'rgba(0,0,0,0)'},hoverinfo:'text',
     text:hov.map(h=>h.t),showlegend:false});
+  const height=opts.height||330;
+  const lay=sbxdLayout({bb,h:height,mt:opts.title?28:14,mb:14,ml:14,mr:14,title:opts.title,dims,calls,notes});
+  lay.shapes.forEach(x=>shapes.push(x));lay.anns.forEach(x=>anns.push(x));
   const layout={
-    title:opts.title?{text:opts.title,font:{size:11,family:'Arial'},x:0}:undefined,
-    margin:{l:26,r:26,t:opts.title?28:14,b:26},
-    height:opts.height||330,
-    xaxis:{range:xr,visible:false,fixedrange:false},
-    yaxis:{range:yr,visible:false,scaleanchor:'x',scaleratio:1},
+    title:lay.title?{text:lay.title,font:{size:11,family:'Arial'},x:0.01,xanchor:'left'}:undefined,
+    margin:{l:14,r:14,t:lay.mt,b:14},
+    height,
+    xaxis:{range:lay.xr,visible:false,fixedrange:false},
+    yaxis:{range:lay.yr,visible:false,scaleanchor:'x',scaleratio:1},
     shapes,annotations:anns,showlegend:false,
     paper_bgcolor:'#fff',plot_bgcolor:'#fff',hovermode:'closest'
@@ -9916,5 +10067,5 @@ function compXsecFig(p,r,opts){
   opts=opts||{};
   const c=compCfg(),g=slabGeom(c);
-  const shapes=[],anns=[],data=[];
+  const shapes=[],anns=[],data=[],notes=[],calls=[];   /* SBXD: notes under the drawing, callouts outside it */
   const beff=r.ew.beff, Ycon=g.Ycon, hr=g.hr, ha=g.haunch, ts=g.tSolid;
   const STEEL='#5B7290',EDGE='#16304F',CONC='#C9CFD6',CEDGE='#8A929B';
@@ -9941,7 +10092,6 @@ function compXsecFig(p,r,opts){
       shapes.push({type:'line',x0:-beff/2,x1:beff/2,y0:ha+hr,y1:ha+hr,line:{color:DECK,width:1,dash:'dash'}});
     }
-    anns.push({x:beff/2,y:ha+hr/2,text:(c.orient==='para'?(fill>0?('A<sub>c</sub> includes the rib concrete (w<sub>r</sub>/s<sub>r</sub> = '+fmt(fill,2)+') '):
-      'rib concrete not counted in A<sub>c</sub> \u2014 enter s<sub>r</sub> '):'rib concrete neglected in A<sub>c</sub> (\u00A7I3.2c) '),showarrow:false,
-      xanchor:'right',font:{size:8.5,color:'#5A6B80'},bgcolor:'rgba(255,255,255,.8)'});
+    notes.push({txt:(c.orient==='para'?(fill>0?('A<sub>c</sub> includes the rib concrete (w<sub>r</sub>/s<sub>r</sub> = '+fmt(fill,2)+')'):
+      'rib concrete not counted in A<sub>c</sub> \u2014 enter s<sub>r</sub>'):'rib concrete neglected in A<sub>c</sub> (\u00A7I3.2c)'),col:'#5A6B80'});
   }
   if(ha>0)shapes.push({type:'rect',x0:-p.bf/2*1.3,x1:p.bf/2*1.3,y0:0,y1:ha,
@@ -9950,5 +10100,5 @@ function compXsecFig(p,r,opts){
   const gm=xsecGeom(p);
   const sPath=gm.paths.map(pa=>'M '+pa.map(q=>fmt(q[0],4)+','+fmt(q[1]-p.d/2,4)).join(' L ')+' Z').join(' ');
-  shapes.push({type:'path',path:sPath,fillcolor:STEEL,opacity:.6,fillrule:'evenodd',
+  shapes.push({type:'path',name:'steel',path:sPath,fillcolor:STEEL,opacity:.6,fillrule:'evenodd',
     line:{color:EDGE,width:1.5}});
   /* --- headed studs across the flange (drawing only): studs per rib for perpendicular deck, else one --- */
@@ -9957,6 +10107,5 @@ function compXsecFig(p,r,opts){
     const sp=n>1?Math.min(4*c.dia,(p.bf-1.6*c.dia)/(n-1)):0;
     for(let i=0;i<n;i++)studShapes(shapes,(i-(n-1)/2)*sp,0,sd.Ls,c.dia);
-    anns.push({x:-(n-1)/2*sp-0.8*c.dia,y:sd.Ls,ax:-34,ay:-16,text:'stud \u00D8'+fmt(c.dia,3)+'" \u00D7 '+fmt(sd.Ls,2)+'"'+(sd.given?'':' (length illustrative)'),
-      showarrow:true,arrowhead:2,arrowsize:0.8,arrowcolor:'#64748B',xanchor:'right',font:{size:8.5,color:'#334155'},bgcolor:'rgba(255,255,255,.85)'});
+    calls.push({side:'T',x:-(n-1)/2*sp,y:sd.Ls,txt:'stud \u00D8'+fmt(c.dia,3)+'" \u00D7 '+fmt(sd.Ls,2)+'"'+(sd.given?'':' (length illustrative)')});
   }
   /* --- stress blocks --- */
@@ -9970,6 +10119,5 @@ function compXsecFig(p,r,opts){
     shapes.push({type:'rect',x0:-beff/2,x1:beff/2,y0:Ycon-r.a,y1:Ycon,
       fillcolor:COMP,opacity:.35,line:{color:COMP,width:1}});
-    anns.push({x:beff/2,y:Ycon-r.a/2,text:'0.85f\u2032c   C = '+fmt(r.C,0)+' kip ',showarrow:false,
-      xanchor:'right',font:{size:9,color:'#7A1710'},bgcolor:'rgba(255,255,255,.85)'});
+    notes.push({txt:'\u25a0 0.85f\u2032c   C = '+fmt(r.C,0)+' kip',col:'#7A1710'});
     if(r.x>0){
       shapes.push({type:'rect',x0:-p.bf/2,x1:p.bf/2,y0:-Math.min(r.x,p.tf),y1:0,
@@ -9984,6 +10132,5 @@ function compXsecFig(p,r,opts){
     if(r.x<p.tf)shapes.push({type:'rect',x0:-p.bf/2,x1:p.bf/2,y0:-p.tf,y1:-r.x,
       fillcolor:TENS,opacity:.35,line:{width:0}});
-    anns.push({x:p.bf/2,y:-p.d+p.tf/2,text:' F\u1D67 tension ',showarrow:false,xanchor:'left',
-      font:{size:8.5,color:'#123A8A'},bgcolor:'rgba(255,255,255,.85)'});
+    notes.push({txt:'\u25a0 F\u1D67 tension',col:'#123A8A'});
   }
   /* --- PNA --- */
@@ -9992,26 +10139,14 @@ function compXsecFig(p,r,opts){
   shapes.push({type:'line',x0:-beff/2,x1:beff/2,y0:yPNA,y1:yPNA,
     line:{color:'#B45309',width:2,dash:'dashdot'}});
-  anns.push({x:-beff/2,y:yPNA,text:'PNA'+(r.x>0?(' \u2014 '+fmt(r.x,3)+' in below top of steel'):' in the slab')+' ',
-    showarrow:false,xanchor:'left',yshift:9,font:{size:9,color:'#B45309'},bgcolor:'rgba(255,255,255,.9)'});
-  }
-  /* --- dimensions --- */
-  const padX=beff*0.09, padY=(Ycon+p.d)*0.30, pad=Math.min(padX,padY);
-  const dimH=(x0,x1,y,txt)=>{
-    shapes.push({type:'line',x0,x1,y0:y,y1:y,line:{color:'#64748B',width:1}});
-    [x0,x1].forEach(x=>shapes.push({type:'line',x0:x,x1:x,y0:y-pad*0.18,y1:y+pad*0.18,line:{color:'#64748B',width:1}}));
-    anns.push({x:(x0+x1)/2,y,text:txt,showarrow:false,yshift:10,font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.9)'});
-  };
-  const dimV=(y0,y1,x,txt)=>{
-    shapes.push({type:'line',x0:x,x1:x,y0,y1,line:{color:'#64748B',width:1}});
-    [y0,y1].forEach(y=>shapes.push({type:'line',x0:x-pad*0.18,x1:x+pad*0.18,y0:y,y1:y,line:{color:'#64748B',width:1}}));
-    anns.push({x,y:(y0+y1)/2,text:txt,showarrow:false,textangle:-90,xshift:-11,
-      font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.9)'});
-  };
-  dimH(-beff/2,beff/2,-p.d-padY*0.55,'b<sub>eff</sub> = '+fmt(beff,1)+'" = '+fmt(r.ew.beffFt,2)+' ft');
-  dimV(0,Ycon,beff/2+padX*0.80,'Y<sub>con</sub> = '+fmt(Ycon,2)+'"');
-  dimV(-p.d,0,-beff/2-padX*0.80,'d = '+fmt(p.d,2)+'"');
-  if(hr>0)dimV(ha,ha+hr,-beff/2-padX*0.32,'h<sub>r</sub> = '+fmt(hr,2)+'"');
-  if(!opts.geomOnly)dimV(Ycon-r.a,Ycon,-beff/2+padX*0.32,'a = '+fmt(r.a,2)+'"');
-  else dimV(ha+hr,Ycon,-beff/2+padX*0.32,'t = '+fmt(ts,2)+'"');
+  notes.push({txt:'\u2014 \u00B7 PNA'+(r.x>0?(' \u2014 '+fmt(r.x,3)+' in below top of steel'):' in the slab'),col:'#B45309'});
+  }
+  /* --- dimensions (SBXD): d, h_r and t on the left, Y_con and a on the right, b_eff below --- */
+  const dims=[];
+  dims.push({side:'B',a:-beff/2,b:beff/2,txt:'b<sub>eff</sub> = '+fmt(beff,1)+'" = '+fmt(r.ew.beffFt,2)+' ft'});
+  dims.push({side:'R',a:0,b:Ycon,txt:'Y<sub>con</sub> = '+fmt(Ycon,2)+'"'});
+  dims.push({side:'L',a:-p.d,b:0,ea:-p.bf/2,eb:-p.bf/2,txt:'d = '+fmt(p.d,2)+'"'});
+  if(hr>0)dims.push({side:'L',a:ha,b:ha+hr,txt:'h<sub>r</sub> = '+fmt(hr,2)+'"'});
+  if(!opts.geomOnly)dims.push({side:'R',a:Ycon-r.a,b:Ycon,txt:'a = '+fmt(r.a,2)+'"'});
+  else dims.push({side:'L',a:ha+hr,b:Ycon,txt:'t = '+fmt(ts,2)+'"'});
   const hov=[{x:0,y:Ycon-r.a/2,t:opts.geomOnly?('Concrete slab<br>Y<sub>con</sub> = '+fmt(Ycon,2)+' in'):('Compression block<br>a = '+fmt(r.a,3)+' in<br>C = '+fmt(r.C,1)+' kip')},
     {x:0,y:-p.d/2,t:p.lbl+'<br>A\u209b = '+fmt(p.A,2)+' in\u00B2<br>A\u209bF\u1D67 = '+fmt(r.Py,0)+' kip'},
@@ -10019,10 +10154,13 @@ function compXsecFig(p,r,opts){
   data.push({x:hov.map(h=>h.x),y:hov.map(h=>h.y),mode:'markers',
     marker:{size:16,color:'rgba(0,0,0,0)'},hoverinfo:'text',text:hov.map(h=>h.t),showlegend:false});
-  const xr=[-beff/2-padX*1.6,beff/2+padX*1.6],yr=[-p.d-padY*1.0,Ycon+padY*0.45];
+  const height=opts.height||400;
+  const lay=sbxdLayout({bb:{x0:-beff/2,x1:beff/2,y0:-p.d,y1:Ycon},h:height,mt:opts.title?28:14,mb:14,ml:14,mr:14,
+    title:opts.title,dims,calls,notes});
+  lay.shapes.forEach(x=>shapes.push(x));lay.anns.forEach(x=>anns.push(x));
   return{data,layout:{
-    title:opts.title?{text:opts.title,font:{size:11,family:'Arial'},x:0}:undefined,
-    margin:{l:28,r:28,t:opts.title?28:14,b:26},height:opts.height||400,
-    xaxis:{range:xr,visible:false},
-    yaxis:{range:yr,visible:false,scaleanchor:'x',scaleratio:1},
+    title:lay.title?{text:lay.title,font:{size:11,family:'Arial'},x:0.01,xanchor:'left'}:undefined,
+    margin:{l:14,r:14,t:lay.mt,b:14},height,
+    xaxis:{range:lay.xr,visible:false},
+    yaxis:{range:lay.yr,visible:false,scaleanchor:'x',scaleratio:1},
     shapes,annotations:anns,showlegend:false,
     paper_bgcolor:'#fff',plot_bgcolor:'#fff',hovermode:'closest'}};
@@ -10073,27 +10211,17 @@ function compElevFig(p,r,opts){
   /* break lines at the ends of the partial view */
   [x0,x1].forEach(x=>shapes.push({type:'line',x0:x,x1:x,y0:-p.d-1,y1:Ycon+1,line:{color:'#94A3B8',width:1,dash:'dashdot'}}));
-  const padX=Lw*0.07,padY=(Ycon+p.d)*0.28,pad=Math.min(padX,padY);
-  const dimH=(a,b,y,txt)=>{
-    shapes.push({type:'line',x0:a,x1:b,y0:y,y1:y,line:{color:'#64748B',width:1}});
-    [a,b].forEach(x=>shapes.push({type:'line',x0:x,x1:x,y0:y-pad*0.18,y1:y+pad*0.18,line:{color:'#64748B',width:1}}));
-    anns.push({x:(a+b)/2,y,text:txt,showarrow:false,yshift:-10,font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.9)'});
-  };
-  const dimV=(a,b,x,txt)=>{
-    shapes.push({type:'line',x0:x,x1:x,y0:a,y1:b,line:{color:'#64748B',width:1}});
-    [a,b].forEach(y=>shapes.push({type:'line',x0:x-pad*0.18,x1:x+pad*0.18,y0:y,y1:y,line:{color:'#64748B',width:1}}));
-    anns.push({x,y:(a+b)/2,text:txt,showarrow:false,textangle:-90,xshift:-11,font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.9)'});
-  };
-  dimV(0,Ycon,x1+padX*0.85,'Y<sub>con</sub> = '+fmt(Ycon,2)+'"');
-  dimV(ha+hr,Ycon,x1+padX*0.35,'t = '+fmt(ts,2)+'"');
-  if(hr>0)dimV(ha,ha+hr,x0-padX*0.35,'h<sub>r</sub> = '+fmt(hr,2)+'"');
-  dimV(-p.d,0,x0-padX*0.85,'d = '+fmt(p.d,2)+'"');
+  /* dimensions (SBXD): t and Y_con on the right, h_r and d on the left, the rib or stud spacing below */
+  const dims=[],calls=[];
+  dims.push({side:'R',a:0,b:Ycon,txt:'Y<sub>con</sub> = '+fmt(Ycon,2)+'"'});
+  dims.push({side:'R',a:ha+hr,b:Ycon,txt:'t = '+fmt(ts,2)+'"'});
+  if(hr>0)dims.push({side:'L',a:ha,b:ha+hr,txt:'h<sub>r</sub> = '+fmt(hr,2)+'"'});
+  dims.push({side:'L',a:-p.d,b:0,txt:'d = '+fmt(p.d,2)+'"'});
   if(hr>0&&c.orient==='perp'&&cs.length>1){
     const i0=Math.max(0,Math.floor(cs.length/2)-1);
-    dimH(cs[i0],cs[i0+1],-p.d-padY*0.45,(dg.pitchGiven?'s<sub>r</sub> = ':'rib spacing ')+fmt(dg.pitch,1)+'"'+(dg.pitchGiven?'':' (illustrative)'));
-    anns.push({x:cs[i0+1],y:ha+0.05*hr,ax:36,ay:34,text:'w<sub>r</sub> = '+fmt(c.wr,2)+'" (average)',showarrow:true,arrowhead:2,
-      arrowsize:0.8,arrowcolor:'#64748B',font:{size:9,color:'#334155'},bgcolor:'rgba(255,255,255,.9)'});
+    dims.push({side:'B',a:cs[i0],b:cs[i0+1],ext:false,txt:(dg.pitchGiven?'s<sub>r</sub> = ':'rib spacing ')+fmt(dg.pitch,1)+'"'+(dg.pitchGiven?'':' (illustrative)')});
+    calls.push({side:'T',x:cs[i0+1],y:ha+0.05*hr,txt:'w<sub>r</sub> = '+fmt(c.wr,2)+'" (average)'});
   }else if(studX.length>1){
     const i0=Math.max(0,Math.floor(studX.length/2)-1);
-    dimH(studX[i0],studX[i0+1],-p.d-padY*0.45,'stud pitch '+fmt(sPitch,1)+'"'+(pitchGiven?'':' (not entered \u2014 illustrative)'));
+    dims.push({side:'B',a:studX[i0],b:studX[i0+1],ext:false,txt:'stud pitch '+fmt(sPitch,1)+'"'+(pitchGiven?'':' (not entered \u2014 illustrative)')});
   }
   const hov=[{x:0,y:(ha+hr+Ycon)/2,t:'Solid slab '+fmt(ts,2)+' in above the deck'},{x:0,y:-p.d/2,t:p.lbl+' (elevation)'}];
@@ -10101,10 +10229,13 @@ function compElevFig(p,r,opts){
   data.push({x:hov.map(h=>h.x),y:hov.map(h=>h.y),mode:'markers',marker:{size:16,color:'rgba(0,0,0,0)'},
     hoverinfo:'text',text:hov.map(h=>h.t),showlegend:false});
-  const xr=[x0-padX*1.5,x1+padX*1.5],yr=[-p.d-padY*0.9,Ycon+padY*0.5];
+  const height=opts.height||320;
+  const lay=sbxdLayout({bb:{x0,x1,y0:-p.d-1,y1:Ycon+1},h:height,mt:opts.title?28:14,mb:14,ml:14,mr:14,
+    title:opts.title,dims,calls});
+  lay.shapes.forEach(x=>shapes.push(x));lay.anns.forEach(x=>anns.push(x));
   return{data,layout:{
-    title:opts.title?{text:opts.title,font:{size:11,family:'Arial'},x:0}:undefined,
-    margin:{l:28,r:28,t:opts.title?28:14,b:20},height:opts.height||320,
-    xaxis:{range:xr,visible:false},
-    yaxis:{range:yr,visible:false,scaleanchor:'x',scaleratio:1},
+    title:lay.title?{text:lay.title,font:{size:11,family:'Arial'},x:0.01,xanchor:'left'}:undefined,
+    margin:{l:14,r:14,t:lay.mt,b:14},height,
+    xaxis:{range:lay.xr,visible:false},
+    yaxis:{range:lay.yr,visible:false,scaleanchor:'x',scaleratio:1},
     shapes,annotations:anns,showlegend:false,
     paper_bgcolor:'#fff',plot_bgcolor:'#fff',hovermode:'closest'}};
```
- **Check case:** HSS8X8X1/2 (Section Properties tab, 1400 px). Before: "H = 8.00"" and "t = 0.465"" boxes overlap; "b = B − 3t = 6.61"" lies on the top wall. After: H on the left, B below, b above, t to the right of the tube with a leader to the mid-wall; no box overlaps. Values shown are unchanged (B 8.00, H 8.00, t 0.465, b 6.61).
- **Results unchanged, how proved:** headless Chromium, origin/main against the branch: `JSON.stringify(AN)` identical for HSS12X4X3/16, HSS20.000X0.250, W24X62, W24X62 composite, C10X15.3.
- **Tests:** new smoke test `tests/smoke/steel-beam-xsec-graphics.mjs`. It covers 16 sections (rectangular HSS square / tall / small / large / wide-flat override, round HSS small and large D/t, W8X10 to W44X335, C10X15.3, and three composite beams), on every tab with a cross-section drawing, at 1400 px and 390 px and as the Report draws it. It asserts:
  - no two text boxes overlap;
  - no dimension, extension, leader or geometry line runs through a text;
  - no text sits on the steel or inside the drawn geometry;
  - every text is inside the figure, and is at least 10 px.

  It fails on origin/main (345 problems for HSS8X8X1/2 and W24X62 alone) and passes on the branch. Also passing: check-syntax; `node tests/engine/run.mjs aisc-hss`; the smoke tests steel-beam-analysis-summary, builtup, h1-composite, phone-layout `--tool sbeam` and project-library `--tool steelbeam`.
- **Saved data:** no change.
- **Other copies:** none. The first `xsecBlock` definition (before `mnLbFig`) is overridden by the later one and was left as is.
- **Open items:**
  - On a phone, a wide composite section is drawn small, because all its dimension strings stay outside the slab.
  - A window resized after a tab is drawn keeps its layout until the next redraw.

## 2026-11-13 — PR: claude/sbeam-compression-flange (PR #1483: https://github.com/mlococo88/All-Structural/pull/1483) (SBCF) — Major Flexure: "Flange" column renamed "Compression flange", HSS walls named, sagging / hogging note   [display only]
- **Engineer's decision (2026-11-13):** rename the per-combination column 'Flange' to 'Compression flange'. W-shapes, channels and built-up show top / bottom; rectangular HSS show top wall / bottom wall. Add a note under each table: "Sagging moment: top in compression, uses L_b,top; hogging: bottom in compression, uses L_b,bot." In member-check mode, adapt it.
- **Where:** the active `buildMxTab` (the last definition in the file; the earlier `buildMxTab` and `buildFlexTab` copies are not called and are unchanged), and `capEnvFig`. The Minor Flexure tab and the Excel export have no flange column, so nothing changes there. The Report follows the tab, because it is built from it.
- **Code (re-apply by hand):**
  1. New helpers, placed just before the active `function buildMxTab(pg){`: `sbCfLbl(p,f)`, `sbCfNoun(p,f)`, `sbCfMember(p)`, `sbCfNote(p,D)`.
     - `sbCfLbl`: `'top'`/`'bottom'`, plus `' wall'` when `p._kind==='R'`.
     - `sbCfNoun`: `'top flange'`, or `'top wall'` for `R`.
     - `sbCfMember`: `'top or bottom'`, or `'top or bottom wall'` for `R`.
     - `sbCfNote`: in beam mode, the engineer's sentence (with `Lᵇ,top` / `Lᵇ,bot`). For round HSS (`P`) it adds "(Round HSS: no lateral-torsional buckling, §F8, so Lᵇ does not change φMₙ.)". In member mode: "Member check: one Lᵇ (entered) is used for whichever flange (wall) is in compression."
  2. `perComboSections(pg,'mx_',…)`, the columns.
     - Before: `const cols=[D.member?'Case':'Region (ft)','Flange','Lᵇ (ft)',`
     - After: `const cols=[D.member?'Case':'Region (ft)','Compression flange','Lᵇ (ft)',`
  3. Same table, the cell.
     - Before: `…(fmt(r.x1,1)+' – '+fmt(r.x2,1)),r.flange,`
     - After: `…(fmt(r.x1,1)+' – '+fmt(r.x2,1)),D.member?sbCfMember(p):sbCfLbl(p,r.flange),`
     - Member mode showed "compression" before.
  4. After that table's `body.appendChild(t);`, add: `body.appendChild(el('div','hint',sbCfNote(p,D)));`
  5. The governing `dcrLine` title.
     - Before: `g.flange+' flange, region '`
     - After: `sbCfNoun(p,g.flange)+', region '`
     - Same text for I-shapes, channels and round HSS; "top wall" for rectangular HSS.
  6. `capEnvFig`, the annotation.
     - Before: `(r.flange||'')+' flange'`
     - After: `'compression: '+sbCfNoun(A.sect,r.flange||'')`
     - e.g. "top flange<br>DCR 0.03" becomes "compression: top flange<br>DCR 0.03", and "compression: top wall" for rectangular HSS.
- **Values:** unchanged. `r.flange` is still set in `regionCheck` (`reg.sign>0?'top':'bottom'`) and still picks `effLbTop()` / `effLbBot()`. Round HSS keep top / bottom, as shown before.
- **Governing provision:** none changed. The statement matches the existing `regionCheck` (compression flange from the sign of M) and the Regions note of the Major-Axis Flexural Strength card.
- **Check case:** W18X50; spans 20 / 24 ft plus a 6 ft cantilever; pin / roller / roller / free; default trib loads plus 4 kip LL at the tip.
  - Per-combination table, before: `Flange` = top, bottom, top, bottom.
  - After: `Compression flange` = top, bottom, top, bottom, with the note under each table.
  - The same beam in HSS12X6X1/2: top wall, bottom wall, top wall, bottom wall. φMₙ is 198.0 / 196.7 kip·ft in both versions.
- **How verified:** headless Chromium, origin/main against the branch, seven projects: W, C15X33.9, HSS12X6X1/2, HSS10.000X0.500, W with calculated C_b and L_b,top 8 ft, member-check W, member-check HSS.
  - `AN` JSON identical in all seven.
  - Every tab text identical except Major Flexure.
  - The Report (`SharedReport.text`) differs only by the header, the values and the note.
  - New smoke test: `steel-beam-compression-flange` (5 checks).
- **Saved data (§5):** no change.
- **Other copies:** none.
- **Open items (not changed):** the flexure check detail string built in `designAll` ("…region a–b ft, top flange", shown on the Summary and in the Report summary) still says "flange" for rectangular HSS. It is part of `AN.design`, so it is left as it is.

## 2026-11-13 — PR: claude/sbeam-xlsx-hss (PR #1487: https://github.com/mlococo88/All-Structural/pull/1487) (SBXH) — Excel export works for rectangular and round HSS and pipe, with the HSS equations   [export only; no calculation, saved key or format change]
- **Problem:** `exportExcel` → `xlChecks` had only the W-shape steps. For any HSS, `XB.resolveF` threw "unresolved ref" and the export stopped ("Export failed"):
  - rectangular HSS at the F2-6 `Lr` formula (`«rts»`, `«ho»`);
  - round HSS and pipe at the minor-axis shear formula `2*«bf»*«tf»`.

  The minor-axis flexure step also wrote the F6-1 formula (`MIN(Fy·Zy, 1.6Fy·Sy)`), which does not apply to HSS. W-shapes exported fine.
- **Code (re-apply by hand)**, all in the Excel export:
  1. `exportExcel`, after `const mem=isMember();`: add
     ```js
     const hssX=p._kind==='R'||p._kind==='P',xv=(v,d)=>hssX?v:N2(v,d);
     ```
     The five self-weight input lines (`'Shape weight'`, `'Self-weight span'`, `'Moment denominator'`, `'Shear coefficient'`, `'Dead-load factor'`) change from `N2(x,d)` to `xv(x,d)`: full precision for HSS, unchanged for W. On the Fu line, add `ref:'Fu'`.
  2. `exportExcel`, section 4 (`Object.keys(p).filter(k=>PL[k]…`). Before the loop add the A1085 note `if(hssX&&p._a1085)X.note('ASTM A1085: design wall t = tₙₒₘ …')`. At the top of the loop body add:
     ```js
     if(hssX){X.line(PL[k][0],k,p[k],PL[k][1],p._src[k]==='ovr'?'user override':p._src[k]==='rule'?'A1085, t = tₙₒₘ':'',
       {kind:p._src[k]==='ovr'?'imp':'in',dp:(Math.abs(p[k])>=100?1:3),ref:['A','Ix','Zx','Sx','Zy','Sy','ry','rx','J','B','Ht','tdes','bFlat','hFlat','btdes','htdes','Cc','OD','Dt'].indexOf(k)>=0?k:null});return;}
     ```
     The W line after it is unchanged.
  3. New functions before `async function xlChecks` (anchor `SBXH (2026-11-13): the HSS steps of the Excel calc sheet`). Each formula is written with named cells (`«name»`):
     - `xlHssFlex(X,p,cap,ax,Fy,E,ref)`: F7 about x or y, or F8.
       - `Mp = «Fy»*«Z»/12` (F7-1 / F8-1).
       - F7-2: `MIN(Mp,Mp-(Mp-«Fy»*«S»/12)*(3.57*«λf»*SQRT(«Fy»/«E»)-4))`.
       - F7-4: `MIN(b,1.92*«tdes»*SQRT(«E»/«Fy»)*(1-0.38/«λf»*SQRT(«E»/«Fy»)))`. S_e is written as the app's value (`flb.d.Se`, marked "computed by app"). F7-3: `«Fy»*«Se»/12`.
       - F7-6: `MIN(Mp,Mp-(Mp-«Fy»*«S»/12)*(0.305*«λw»*SQRT(«Fy»/«E»)-0.738))`.
       - For x only: Lp F7-12 `0.13*«E»*«ry»*SQRT(«J»*«A»)/(«Fy»*«Zx»)/12`; Lr F7-13 `2*«E»*«ry»*SQRT(«J»*«A»)/(0.7*«Fy»*«Sx»)/12`; F7-10 `MIN(Mp,«Cb»*(Mp-(Mp-0.7*«Fy»*«Sx»/12)*(«Lb»-«Lp»)/(«Lr»-«Lp»)))`; F7-11 `MIN(Mp,2*«E»*«Cb»*SQRT(«J»*«A»)/(«Lb»*12/«ry»)/12)`.
       - F8-2: `(0.021*«E»/«Dt»+«Fy»)*«S»/12`. F8-4/F8-3: `0.33*«E»/«Dt»`, then `Fcr*«S»/12`.
       - M_n = `MIN(` the limit states that apply `)`, written as `ref`.
     - `xlHssShear(X,p,sh,ax,Fy,E)`:
       - G4: `h=«Ht»-3*«tdes»` (y axis: `«B»-3*«tdes»`); `Aw=2*h*«tdes»`; `λ=h/«tdes»`; `kv=5`; `Cv2=IF(λ<=1.1*SQRT(kv*E/Fy),1,IF(λ<=1.37*SQRT(kv*E/Fy),1.1*SQRT(kv*E/Fy)/λ,1.51*kv*E/(λ^2*Fy)))`; G4-1 `Vn=0.6*«Fy»*Aw*Cv2`.
       - G5: `Lv` (ft; the app's value, 10⁹ in. for the minor axis); G5-2a `1.6*«E»/(SQRT(Lv*12/«OD»)*«Dt»^1.25)`; G5-2b `0.78*«E»/«Dt»^1.5`; `Fcr=MIN(0.6*«Fy»,MAX(a,b))`; G5-1 `Vn=Fcr*«A»/2`.
       - Writes `VnX` / `VnY`.
     - `xlHssK(X,p,D,Fy,E)`: section 13, "Concentrated forces on the HSS walls" (SBHK).
       - For each location with a plate or bearing, rectangular HSS: `k=1.5*«tdes»`; K1-1 `Be=MIN(10/(«B»/«tdes»)*(«Fy»*«tdes»/(Fyp*tp))*Bp,Bp)`; plate yielding `0.9*Fyp*tp*Be`; punching `0.95*0.6*«Fy»*«tdes»*(2*lb+2*Be)`; sidewall yielding `2*«Fy»*«tdes»*(5|2.5*k+lb)`; `d=«Ht»-3*«tdes»`; crippling `0.75*(1.6|0.8)*«tdes»^2*(1+3*lb/d | 1+(4*lb/d-0.2))*SQRT(«E»*«Fy»)` at Q_f = 1.
       - Round HSS: `β=Bp/D`; K2-1a `0.9*«Fy»*«tdes»^2*5.5/(1-0.81*β)` at Q_f = 1, with the Table K2.1A notes.
       - Then a table per case or combination: R_u, U, limit state, Q_f, φR_n, DCR (the app's values).
  4. `xlChecks`:
     - **Section 6:** rect HSS also gets the rows `Flange (minor)` / `Web (minor)` (`cf.y`), plus equation lines for b, h, λp, λr (round: D/t).
     - **Section 7:**
       - before: `if(cap.blocked){…}else{ X.line('Plastic section modulus','Zx',N2(p.Zx,1),…`
       - after: `const hssF=p._kind==='R'||p._kind==='P',xv=(v,d)=>hssF?v:N2(v,d);` then `if(cap.blocked){…}else{ if(hssF)xlHssFlex(X,p,cap,'x',Fy,E,'MnX'); else{` + the W code unchanged + `}`
       - and `if(!hssF)X.line('Nominal flexural strength','Mn',…{ref:'MnX'})`.
     - **Section 8:** before: `if(sh.route==='G5'){ …values… }else{ …; if(I/C){…}else{ hFlat, Aw, Cv2 values } Vn G2-1 }`. After: `if(sh.route==='G5'||p._kind==='R'){xlHssShear(X,p,sh,'x',Fy,E); round beam mode note}else{ …I/C… Vn G2-1 }`. The old rect value rows are removed.
     - **Section 9:** `if(D.flexY&&!D.flexY.blocked&&hssF){xlHssFlex(…'y'…,'MnY'); governing; φbMn = 0.9*«MnY»}` (blocked → note). The W block now runs only for `!hssF`. The Muy table runs for both.
     - **Section 10:** the band clause is `§G4` / `§G5` for HSS. `else if(hssF){ xlHssShear(X,p,D.shearY,'y',Fy,E); φv; φvVn = «phiVY»*«VnY»; Vuy table }` comes before the W block, which is unchanged.
     - **Section 11:** `Fe` and `Ae` change to `xv(…)`. Tension: `if(tnC.length&&hssF){…}` writes the helper rows (case 6: H, B, `x̄=(B^2+2BH)/(4(B+H))`; case 5: D, `x̄=D/PI()`; l; `U=1-x̄/l` or 1.0; w; `An=«A»-2*«tdes»*w`), then A_n and U used with their source, then `0.9*«Fy»*«A»` and `0.75*«Fu»*U*An` (blocked: values and a BLOCKED note), then the table. The W branch follows as `else if(tnC.length)`, unchanged.
     - **Section 12** (HSS only reaches it):
       - before: `X.line('Torsional constant','C',N2(p.Cc,2)…)`, then the TLEN rows as values, then `X.line('Critical stress','Fcr',N2(D.tors.Fcr,2)…)`.
       - after: C at full precision.
       - Round: L (ref `LT`); H3-2a `1.23*«E»/(SQRT(«LT»*12/«OD»)*«Dt»^1.25)`; H3-2b `0.6*«E»/«Dt»^1.5`; `Fcr=MIN(0.6*«Fy»,MAX(a,b))`, or with no length `MIN(0.6*«Fy»,b)`.
       - Rect: `Fcr=IF(«htdes»<=2.45*SQRT(E/Fy),0.6*Fy,IF(«htdes»<=3.07*SQRT(E/Fy),0.6*Fy*2.45*SQRT(E/Fy)/«htdes»,0.458*PI()^2*E/«htdes»^2))`.
     - **Section 13:** before `if(D.j10){` add `if(!D.j10&&D.hssK)xlHssK(X,p,D,Fy,E);`.
     - **Section 15:** the deflection inputs `w, L, c, I, n` change to `xv(…)`.
  5. User Manual "Deliverables", Export Excel bullet: the last sentence now names the HSS formula steps.
- **Governing provisions** (as the app already applies them; the export only shows them): AISC 360-16 (15th Ed.) Table B4.1b; §F7 Eqs. F7-1 to F7-6, F7-10 to F7-13; §F8 Eqs. F8-1 to F8-4; §G4, Eqs. G2-9 to G2-11; §G5 Eqs. G5-1, G5-2a/b; §H3.1 Eqs. H3-1 to H3-5; §D2, §D3 Table D3.1 cases 5/6, §B4.3b; §E3, §E7; Chapter K / J as in SBHK. No equation, factor or unit of the engine changed.
- **Check case:** HSS12X6X1/2, A500 Gr. B (F_y 46), member mode, L_b = L_c = 12 ft, C_b = 1.
  - Before: "Export failed: unresolved ref … «rts» …".
  - After, sheet cells (formula [cached]):
    - Mp `=Fy*Zx/12` [220.03]
    - Lp `=0.13*E*ry*SQRT(J*A)/(Fy*Zx)/12` [17.11 ft] (spreadsheet 17.11)
    - Lr `=2*E*ry*SQRT(J*A)/(0.7*Fy*Sx)/12` [477.53 ft] (spreadsheet 477.5)
    - φbMn_x [198.03]
    - A_w `=2*h*t` [9.863]
    - φvV_nx [244.99]
    - φbMn_y [121.44]
    - φvV_ny [106.38]
    - φcP_n [501.12]
    - F_cr torsion H3-3 [27.6]
    - φT_n [122.13 k·ft]

    These are the values of tests/engine/sbeam-hss.test.mjs §1. By hand: φMn = 0.9(46)(57.4)/12 = 198.03; Lp = 0.13(29000)(2.44)√(227 × 15.3)/(46 × 57.4)/12 = 17.11 ft.
- **How verified:**
  - `tests/engine/sbeam-hss-xlsx.test.mjs` (new; runner `tests/engine/sbeam-xlsx-run.mjs`) exports 10 HSS cases with the page's own `exportExcel()` (ExcelJS 4.4.0 from tests/libs, fixed clock) and reads the file back. Cases: rect A500B, rect slender, rect noncompact, rect A1085, blocked helper / missing K input, rect beam, round beam, round member with blank span (L = ∞), round member with H3-2a governing, Pipe; member and beam mode.
  - Every numeric cell (2,193, of them 322 formulas) is mapped to the app's result object and must equal it to its shown decimals. An unmapped numeric cell fails.
  - Every formula is evaluated by an Excel formula evaluator in the test and must equal the app's value to 1e-9 relative.
  - Mutation runs (a changed coefficient or written value) fail it.
  - W-shape byte-identical: origin/main vs branch, fixed clock, 9 W/C cases (default beam, point loads + J10 + manual demands, tension, member with all demands + self-weight + deflection + J10, F2-3 LTB, built-up stiffened, channel, composite, open-section torsion): identical .xlsx bytes.
  - `tests/smoke/steel-beam-xlsx-hss.mjs` (new): the header button in Chromium, 5 HSS/Pipe cases + W, 7 checks. It fails on main (no download).
- **Saved data (§5):** none touched.
- **Other copies:** none (the batch Excel export `exportBatchExcel` is separate and unchanged).
- **Open items:**
  - Pipe: the embedded database has no torsional constant C for Pipe (`Cc` null), so φT_n = 0 and a Pipe with T_u always fails torsion. C = 2J/D would give the value. This needs the engineer's decision (calculation change, not made here).
  - ExcelJS stores no cached result for a formula whose result is 0 (e.g. that pipe T_n). Excel computes it on opening; existing behaviour for W too.

## 2026-11-13 — PR: claude/sbeam-batch-grade (PR #1488: https://github.com/mlococo88/All-Structural/pull/1488) (SBBG) — batch Grade column reads the grade ids and the usual spellings; an unrecognised grade blocks the row   [input validation; no formula, saved key or format change]
- **Problem:** `pickGrade` normalized the text by removing only spaces and hyphens, then compared it with the id (with `_` removed) or a part of the name. So the template's own drop-down ids for HSS (`A500B_R`, `A500C_R`, `A500B_P`, `A500C_P`) and spellings such as `A500B`, `A500 Gr B`, `A500-B`, `A572 Gr 50` were not read. Any such text **silently** took the family default. In a batch saved before SBGB (no `S.batch.hssDefB`) that default is A500 Gr. C, so a row marked `A500B_R` was checked with F_y = 50 instead of 46 (**unconservative**).
- **Code (re-apply by hand):**
  1. Before `function pickGrade` add:
     ```js
     function sbGradeKey(s){
       return String(s==null?'':s).toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^ASTM/,'').replace(/GRADE/g,'').replace(/GR/g,'');
     }
     function sbGradeKeys(m){
       return [m.id,m.id.replace(/_[RP]$/,''),m.name,m.name.replace(/\(.*\)/g,'')].map(sbGradeKey).filter(k=>k);
     }
     ```
  2. `pickGrade`, before (inside `if(g){…}`):
     ```js
         m=list.find(x=>x.name.toUpperCase().replace(/[\s\-]/g,'').indexOf(g)>=0);
         if(m)return m.id;
       }
       return defGradeFor(fam,legacy)||(list.length?list[0].id:null);
     ```
     after:
     ```js
         m=list.find(x=>x.name.toUpperCase().replace(/[\s\-]/g,'').indexOf(g)>=0);
         if(m)return m.id;
         const k=sbGradeKey(txt);   /* SBBG */
         m=k?list.find(x=>sbGradeKeys(x).indexOf(k)>=0):null;
         return m?m.id:null;
       }
       return defGradeFor(fam,legacy)||(list.length?list[0].id:null);
     ```
  3. After `pickGrade` add:
     ```js
     function sbGradeErr(fam,txt){
       const k=sbGradeKey(txt),other=k?MATS.find(x=>sbGradeKeys(x).indexOf(k)>=0):null,fm=famMeta(fam);
       return 'Grade “'+String(txt).trim()+'” '+(other?'('+other.name+') is not available for '+fm.name:'is not recognised')+
         ' — use one of: '+gradesForFam(fam).map(x=>x.id+' ('+x.name+')').join(', ')+'; blank = the family default. The row is not checked.';
     }
     ```
  4. `batchCheckRow`: before `if(!gid){R.blockers.push('No material grade available for family '+fs.fam+'.');return R;}` add:
     ```js
     if(!gid&&String(row.grade==null?'':row.grade).trim().replace(/[\s\-]/g,'')){R.blockers.push(sbGradeErr(fs.fam,row.grade));return R;}
     ```
  5. `BATCH_HELP.grade`: the sentence describing the ids, spellings and the blocked row goes before "Blank → family default …". The SBGB comment at `S.batch.hssDefB=true;` now says "a blank HSS grade".
- **Governing provision:** none (input reading). The grades and their F_y / F_u are unchanged (`MATS`).
- **Check case:** batch row `HSS8X6X1/2`, Grade `A500B_R`, P_u 10, M_ux 20, L_bx 8, in a batch saved before SBGB.
  - Before: grade A500C_R (F_y 50), silently.
  - After: A500B_R (F_y 46).
  - `A500 Gr B` → A500B_R; `A572 Gr 50` (W) → A572_50 (before: A992).
  - `A999` → BLOCKED, "Grade "A999" is not recognised — use one of: A500C_R (ASTM A500 Gr. C (rect)), A500B_R (…), A1085 (ASTM A1085); blank = the family default."
  - `A992` on an HSS → BLOCKED, "… (ASTM A992) is not available for HSS — Rect / Square …".
  - Blank → A500C_R in an old batch and A500B_R with `hssDefB`, as before.
- **How verified:**
  - Identity proof, origin/main vs the branch, `pickGrade` taken from each file: 980 texts (every id and name, every substring of them, case and spacing variants, spellings, junk) × 9 families × legacy/new. All 4,314 combinations that were blank or matched before give identical grades. Of the 13,326 that fell to the default before, 130 are now read and the rest block.
  - `runBatch()` with 65 rows of recognised grades and blanks, `hssDefB` absent and set: results JSON identical.
  - `tests/engine/sbeam-batch-grade.test.mjs` (new, 3 tests); `tests/engine/sbeam-hss.test.mjs` SBGB test updated (`'xyz'` now blocks).
  - check-syntax; `run.mjs sbeam aisc-hss` 33/33; the five Steel Beam smoke tests pass.
- **Saved data (§5):** no key or format change. A saved batch row whose grade text was not recognised now shows BLOCKED with the message instead of a silent default result. The row's data is kept, so the user retypes the grade.
- **Other copies:** none.
- **Open items:** a bare `A500` (no grade letter) is still read as before (the first A500 grade by name, i.e. Gr. C), to keep old results identical. Should it block as ambiguous? Engineer's decision.

## 2026-11-13 — PR: claude/sbeam-hss11-narrow-plate (PR #1491: https://github.com/mlococo88/All-Structural/pull/1491) (HSS-11) — rectangular HSS, transverse plate with Bₚ < 0.85B: not covered, the concentrated-force check is blocked (was a warning with the result shown)   [behaviour change next to §4; no formula, saved key or format change]
- **Engineer's decision HSS-11 (2026-11-13):** for a transverse plate on a rectangular HSS with Bₚ < 0.85B, HSS face plastification (yield line) usually governs. AISC 360-16 has no equation for it, and the 360-22 reference is not available. Such a location is now "not covered": an input error that blocks the concentrated-force check (FAIL in the check summary, the Concentrated Forces tab, the Report and the Excel export), as a missing input already does (#1480, decision 8). The message: widen the plate to Bₚ ≥ 0.85B, or check HSS face plastification by hand; the app does not cover narrow plates. This replaces #1480 decision 9 (warning, not blocked).
- **Unchanged:** Bₚ ≥ 0.85B (including Bₚ = 0.85B exactly and Bₚ > B); bearing on a cap plate / seat; round HSS (any Bₚ/D); W, C and Pipe. Batch mode does not run the HSS Chapter K check (no plate columns; #1480 "not covered: batch"), so it is unchanged.
- **Code (re-apply by hand):**
  1. `hssKPrm`, in the `if(type==='plate'){` branch, after `if(!o.tp)o.errs.push('plate thickness tₚ');if(!o.Bp)o.errs.push('plate width Bₚ');` add:
     ```js
     if(p._kind==='R'&&o.Bp&&o.Bp<0.85*p.B)o.nc={Bp:o.Bp,B:p.B,min:0.85*p.B,beta:o.Bp/p.B};
     ```
  2. New function after `hssKPrm` (before `/* the capacities that do not depend on Q_f, …`):
     ```js
     function hssKBlk(prm){
       if(!prm||prm.type==='none')return '';
       if(prm.errs.length)return 'input missing: '+prm.errs.join(', ');
       if(prm.nc)return 'not covered: plate width Bₚ = '+fmt(prm.nc.Bp,3)+' in < 0.85B = '+fmt(prm.nc.min,3)+' in — widen the plate to Bₚ ≥ 0.85B, or check HSS face plastification by hand (the app does not cover narrow plates)';
       return '';
     }
     ```
  3. `hssKCaps`: `if(prm.type==='none'||prm.errs.length)return out;` → `if(prm.type==='none'||hssKBlk(prm))return out;`. Delete `if(beta<0.85)out.ylNC=true;` (now unreachable).
  4. `sbHssKCheck`:
     - the warning `on.filter(l=>l.caps.ylNC).forEach(l=>D.warns.push('HSS wall at '+l.label+': Bₚ/B = '+…+' it is NOT checked here — verify it separately.'));` → `on.filter(l=>l.prm.nc).forEach(l=>D.warns.push('HSS wall at '+l.label+': transverse plate Bₚ = '+fmt(l.prm.nc.Bp,3)+' in < 0.85B = '+fmt(l.prm.nc.min,3)+' in (Bₚ/B = '+fmt(l.prm.nc.beta,3)+'). For a narrow plate, HSS face plastification (yield line) usually governs; AISC 360-16 gives no equation for it (§J10.10, AISC Manual Part 9) and this app does not cover narrow plates. Widen the plate to Bₚ ≥ 0.85B = '+fmt(l.prm.nc.min,3)+' in, or check HSS face plastification by hand. This location is reported as failing (not covered) until then.'));`
     - `if(lo&&lo.prm.type!=='none'&&lo.prm.errs.length&&r.dem>1e-9){if(!g||g.d<Infinity)g={d:Infinity,c,r,blocked:'input missing: '+lo.prm.errs.join(', ')};return;}` → `if(lo&&hssKBlk(lo.prm)&&r.dem>1e-9){if(!g||g.d<Infinity)g={d:Infinity,c,r,blocked:hssKBlk(lo.prm)};return;}`
     - in the check-row detail delete `+(lo&&lo.caps.ylNC?'; face yield line NOT checked (Bₚ < 0.85B)':'')`.
  5. `sbHssKTab`: the capacity-table cell `pr.errs.length?'<span class="dirty">enter '+pr.errs.join(', ')+'</span>':c.ls.map(` → `pr.errs.length?'<span class="dirty">enter '+pr.errs.join(', ')+'</span>':pr.nc?'<span class="dirty">'+hssKBlk(pr)+'</span>':c.ls.map(`; the worked sections `on.filter(l=>!l.prm.errs.length)` → `on.filter(l=>!hssKBlk(l.prm))`; the per-combination row `if(lo.prm.errs.length){… 'input missing: '+lo.prm.errs.join(', ') …}` → `if(hssKBlk(lo.prm)){… hssKBlk(lo.prm) …}`; the "Not covered (verify separately):" text for rect now says a plate narrower than 0.85B is blocked (FAIL), widen it or check it by hand.
  6. `sbHssKWork`: delete the `if(c.ylNC)body.appendChild(el('div','warnBox','<b>Not checked:</b> …'));` line (the location has no worked section now).
  7. `sbHssKInputs` hint: `'Not checked here: face yield lines for Bₚ < 0.85B, longitudinal plates, HSS-to-HSS. …'` → `(pk._kind==='R'?'A plate with Bₚ < 0.85B is not covered (…): the location is blocked — widen the plate to Bₚ ≥ 0.85B or check it by hand. ':'')+'Not checked here: longitudinal plates, HSS-to-HSS. …'`.
  8. `xlHssK` (Excel): after the `if(pr.errs.length){X.note('Input missing: …');return;}` line add `if(pr.nc){X.note('NOT COVERED: plate width Bp = '+S2(pr.nc.Bp,3)+' in < 0.85B = '+S2(pr.nc.min,3)+' in (Bp/B = '+S2(pr.nc.beta,3)+'). … Widen the plate to Bp ≥ 0.85B, or check HSS face plastification by hand. This location is reported as failing until then.');return;}`; delete the `if(c.ylNC)X.note('NOT CHECKED: …');` line; the combination-table row `if(lo.prm.errs.length){rows.push([… 'input missing: '+lo.prm.errs.join(', ') …])` → `if(hssKBlk(lo.prm)){rows.push([… hssKBlk(lo.prm) …])`; the closing note's "face yield-line flexure for Bp < 0.85B; " → "face plastification for Bp < 0.85B (blocked: widen the plate or check by hand); ".
- **Governing provision:** AISC 360-16 §K2.3 (rect HSS → Chapter J), §J10.10 and Commentary K1.2 (face plastification of a rect HSS under a transverse plate, β < 0.85: no Specification equation; AISC Manual Part 9 yield-line method). No formula, φ, unit or code reference changed.
- **Check cases** (HSS8X8X1/2 A500 Gr. C, F_y 50, t 0.465, 20 ft simple span, P = 5 D + 10 L at midspan, t_p = 1/2 in, F_yp 36):
  - **Bₚ = 4 in** (β = 0.500 < 0.85; 0.85B = 6.800 in), beam mode:
    - Before: B_e = 3.003 in; φR_n plate yielding 48.65, punching 92.85, sidewall yielding 185.42, crippling 383.40·Q_f kip; governing plate yielding, 1.2D + 1.6L, R_u 22.0 → DCR **0.452**, with the warning "face yield line NOT checked".
    - After: no capacities; check row **FAIL** (DCR ∞), "HSS wall, point loads P + PL (x = 10.00 ft) — not covered: plate width Bₚ = 4.000 in < 0.85B = 6.800 in — widen the plate to Bₚ ≥ 0.85B, or check HSS face plastification by hand (the app does not cover narrow plates)".
  - **Bₚ = 4 in, member mode,** R = 30, M_ux 60: before DCR 0.617 (30/48.65) with the warning; after **FAIL**, same message.
  - **Bₚ = 7 in** (β = 0.875), unchanged: B_e 5.255 in, φR_n plate yielding 85.14 kip, DCR **0.258** (1.2D + 1.6L, R_u 22.0).
- **How verified:**
  - Node, origin/main vs the branch, the app's `computeAll` / `computeMember` (whole `AN` JSON): 15 cases identical: W18X50 beam (J10 at supports / loads) and member, W with `hssK` fields set, Pipe8XS, round HSS10.000X0.500 beam (plate 6 + bearing; plate 2, outside Table K2.1A) and member (plate 4), rect HSS8X8X1/2 beam (plate 7 + bearing 4; plate 6.8 = 0.85B; plate 10 > B; no `hssK`; plate without Bₚ), member (plate 7; bearing 4), HSS12X6X1/2 member plate 5.1 = 0.85B. `batchCheckRow` for W18X50, HSS8X8X1/2 and HSS10.000X0.500 rows: identical. Only the two Bₚ = 4 in rect cases differ.
  - Headless Chromium, main vs branch: round and W cases identical (tab, Summary, Report, inputs); 7 in cases differ only in the static "Not covered" note line; 4 in cases show the block; 0 KaTeX errors, 0 console errors.
  - `tests/engine/sbeam-hss.test.mjs` SBHK test extended (beam and member block, Bₚ = 0.85B covered, narrow plate at a support, round narrow plate unchanged); `tests/engine/sbeam-hss-xlsx.test.mjs`: the member case with Bₚ = 5 on HSS12X6X1/2 now checks the NOT COVERED note and the FAIL row; new case Bₚ = 0.85B = 5.1 in (covered). `run.mjs sbeam aisc-hss`; check-syntax; smoke tests (see the PR).
- **Saved data (§5):** no key or format change. A saved project with a narrow plate on a rect HSS now opens with the concentrated-force check FAIL (not covered) and the message instead of a result with a warning; its inputs are kept.
- **Other copies:** none.
- **Open items:** none. If the 360-22 face-plastification provision becomes available, the engineer may decide to add it (a §4 change).

## 2026-12-08 — overnight pending-log run (SBVER) — AISC Design Examples (15th Ed. companion) pinned in an engine test   [tests only; no tool change]
- **Request:** pending note 2026-12-08 (steel-bridge chat, engineer's request for all apps): verify against published worked examples.
- **Test:** new `tests/engine/sbeam-published.test.mjs` (the page's own `sectionFor`, `flexFor`, `shearMajor` run in Node through `sbeam-source.mjs`).
  - Source: AISC Design Examples, companion to the Steel Construction Manual 15th Ed. (v15.0/v15.1, AISC 360-16), LRFD; https://www.aisc.org/globalassets/aisc/manual/v15.1-companion/v15.1_vol-1_design-examples.pdf. Cited, not copied. The PDF could not be opened from the session's network: inputs confirmed from search summaries, results re-derived by hand in the test comments.
  1. F.1-1A, W18X50 A992 continuously braced: φMn = 0.9 Fy Zx = 378.75 kip-ft (published 379). **Match.**
  2. F.1-2A/B, braced at third points (Lb = 11.67 ft, Cb = 1.01): Lp = 5.83 ft (Table 3-2: 5.83), Lr = 16.95 ft (Table 3-2: 16.9); F2-2 φMn = 305.4 kip-ft. With the example's rounded Lb = 11.7 ft and Table 3-2 Lp/Lr the same equation gives 304.7, so the difference is rounding only. With the exact Cb = 1.0135 (F1-1) the tool gives 306.5, against 306.66 in an independent hand check found by search (Cb 1.014). **Match within rounding.**
  3. F.1-3A/B, braced at midspan (Lb = 17.5 ft > Lr, Cb = 1.30): Fcr (F2-4) = 43.17 ksi (published 43.2), φMn = 287.8 kip-ft (published 288). **Match.**
  4. G.1A, W24X62 strong-axis shear: φv = 1.00, Cv1 = 1.0, φVn = 0.6(50)(23.7)(0.430) = 305.7 kips (published 306). **Match.**
- No difference found: no [CALC] item. The pending item stays open for further examples (composite beam I.1, HSS F.7/F.8, members in combined forces H.1) once the PDF can be read.
- **Formulas, factors, units, code references, saved data:** none changed.

## 2026-12-08 — verification against the local AISC Design Examples PDF (SBVER2) — F.1 numbers checked, F.2 and G.2 added   [tests only; no tool change]
- **Request:** engineer 2026-12-08 (verify all apps against the local reference PDFs); follows SBVER, whose published numbers came from search summaries.
- **Source:** AISC, "Design Examples", V16.0 Companion to the Steel Construction Manual, Vol. 1 (local licensed copy), LRFD. Numbers and citations only. The v16.0 examples use AISC 360-22; the equations involved (F1-1, F2-1 to F2-6, F2-8b, G1, G2-1 to G2-3) are the same in AISC 360-16, the tool's edition.
- **Test:** `tests/engine/sbeam-published.test.mjs` (header source changed to the v16.0 PDF; three tests added; the F.1-2 test now pins the published value).
  1. F.1-1A (page F-8): φMn = 379 kip-ft. **Confirmed** (tool 378.75).
  2. F.1-2B (pages F-10, F-11): published Lp 5.83 ft, Lr 16.9 ft, Lb 11.7 ft, Mn 4,060 kip-in = 338 kip-ft, **φMn 304 kip-ft** (the SBVER comment cited a non-AISC hand check of 306.66; the test now pins 304 ± 1.5). Tool 305.4 kip-ft (unrounded Lb 11.667 ft, Lp 69.94 in, Lr 203.35 in). With the published rounded Lb/Lp/Lr, F2-2 gives 4,062 kip-in (published 4,060): difference = rounding only. F.1-2A chart value ≈ 302 (Cb = 1 taken). **Match within rounding.**
  3. F.1-3B (pages F-14, F-15): Cb 1.30, Fcr 43.2 ksi, Mn 320 kip-ft, φMn 288 kip-ft. **Confirmed** (tool 43.17 ksi, 287.8 kip-ft).
  4. G.1A/B (pages G-3, G-4): W24X62, Aw 10.2 in², φvVn 306 kips. **Confirmed** (tool 305.7).
  5. New, F.2-1B (page F-18): C15X33.9 A992 continuously braced, Mp = 2,540 kip-in, published φMn 191 kip-ft; tool 190.5. **Match** (published rounds Mn to 212 kip-ft before × 0.9).
  6. New, F.2-2B (pages F-20, F-21): C15X33.9, Lb 5.00 ft, Cb 1.00; published Lp 3.18 ft, Lr 11.2 ft, Mn 2,300 kip-in, φMn 173 kip-ft; tool Lp 38.19 in = 3.18 ft, Lr 134.48 in = 11.21 ft, Mn 2,297.6 kip-in, φMn 172.3 kip-ft. **Match within rounding.**
  7. New, G.2B (pages G-5, G-6): C15X33.9 shear, Aw 6.00 in², Cv1 1.0, Vn 180 kips, φv 0.90 (channel, not G2.1(a)), φVn 162 kips. **Exact match.**
- No difference that points to a wrong result: no [CALC] item.
- **Formulas, factors, units, code references, saved data:** none changed.

## 2026-12-13 — PR: claude/a1213-popout-b2 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/Steel Beam Design - AISC 15th.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>Steel Beam Designer — AISC 360-16</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `sbHssEntry();   /* SBHSS (2026-11-13): opened from the tools page's "HSS Beam Design" card (#hss) */` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if(window.SharedPopout){SharedPopout.tabs({bar:'#tabBar',tab:'button[data-tab]'});
         SharedPopout.init({tool:'Steel Beam Designer',keys:[LS_AUTO],hide:'#inputPanel,#hdrActs,#stageTag',banner:{before:$('main')},scroll:'#outputPanel'});}
     ```
  3. Before:
     ```
         b.appendChild(el('span',null,label));
     ```
     After:
     ```
         b.appendChild(el('span',null,label));b.dataset.tab=id;   /* OPOP: the tab's key for its pop-out arrow */
     ```
  4. Before:
     ```
       const b=el('button','sbrTab','');b.appendChild(el('span',null,'Report'));b.title='Calculation report (navigation tree, worked steps, print)';
     ```
     After:
     ```
       const b=el('button','sbrTab','');b.dataset.tab='report';b.appendChild(el('span',null,'Report'));b.title='Calculation report (navigation tree, worked steps, print)';
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel, the header actions and the stage tag (#inputPanel, #hdrActs, #stageTag) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave sbd_autosave_v1 changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/steel-beam-popout.mjs`: an arrow after every output tab; the Analysis Results window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-13 — branch claude/c1213-sbm (SBM-2) — built-up I-shape C_w from the plates: flanges only   [§4, engineer decision 2026-12-13]
- **Where:** `resolveSection()`, the H3 built-up block (anchor `pl.Cw=`), its header comment (anchor `User Note; C_w of the flanges only`), and the worked line `Cw:` in `buildSectionTab` (the "Built-up section: properties computed from the plates" list, which also prints in the Report's Section properties section).
- **Problem:** the built-up block took C_w = I_y h_o²/4 with I_y = 2t_f b_f³/12 + h_w t_w³/12, which includes the web. The web lies on the shear centre and adds no warping. The thin-walled C_w of a doubly symmetric I is the flanges' value, the same one Section Property Calculator gives. The web term overstates C_w and, through r_ts (F2-7), the elastic and inelastic LTB strength (F2-2 to F2-4). The overstatement is ≤ 0.4 % in M_n for ordinary plate girders and up to about 10 % for a thick web with narrow flanges (pending note, 400 random sections). Unconservative before.
- **Before:** `pl.Cw=pl.Iy*pl.ho*pl.ho/4;` displayed as `C_w = I_y h_o²/4 = … in⁶`.
- **After:** `pl.Cw=p.tf*Math.pow(p.bf,3)*pl.ho*pl.ho/24;` (with an SBM-2 comment), displayed as `C_w = t_f b_f³ h_o²/24 (flanges only: the web lies on the shear centre and adds no warping; = I_y,flanges h_o²/4) = t_f·b_f³·h_o²/24 = … in⁶`. I_y, r_y, S_y and the r_ts formula (F2-7, √(√(I_y C_w)/S_x), I_y with the web) are unchanged.
- **Scope:** every built-up I-shape whose C_w is computed from the plates (Built-up ticked, with or without the plate-girder input), unless C_w is entered as an override. Rolled shapes keep the tabulated C_w. Singly symmetric plate input does not exist in this tool (one b_f and one t_f), so no singly symmetric expression was needed. For unequal flanges the thin-wall value would be t_f1 t_f2 b_f1³ b_f2³ h_o² / [12 (t_f1 b_f1³ + t_f2 b_f2³)] (the doubly symmetric case reduces to the formula above).
- **Governing provision:** AISC 360-16 Sec. F2.2, Eq. F2-7 and its User Note (C_w for doubly symmetric I-shapes); the flanges-only C_w is the thin-walled open-section value for a doubly symmetric I (I_y,flanges h_o²/4; the User Note form with the web excluded).
- **Check case** (pinned in `tests/engine/sbeam-cw-tfa.test.mjs`): built-up plates d = 24, b_f = 6, t_f = 0.5, t_w = 1.0 in, A992 (F_y 50), L_b = 15 ft, C_b = 1.0.
  - h_o = 23.5 in; I_y = 2(0.5)(6³)/12 + 23(1³)/12 = 18.000 + 1.917 = 19.917 in⁴; J = 8.167 in⁴; S_x = 153.535 in³; Jc/(S_x h_o) = 0.0022634.
  - C_w: before 19.917 × 23.5²/4 = **2,749.7 in⁶**; after 0.5 × 6³ × 23.5²/24 = 18.000 × 23.5²/4 = **2,485.1 in⁶** (−9.6 %).
  - r_ts = √(√(I_y C_w)/S_x): before 1.2346 in, after 1.2038 in. L_r: 156.2 → 152.3 in. L_b = 180 in > L_r, so the elastic range applies (F2-3, F2-4).
  - F_cr = π²E/(L_b/r_ts)² √(1 + 0.078 Jc/(S_x h_o) (L_b/r_ts)²). Before: L_b/r_ts = 145.80, F_cr = 13.465 × √4.7528 = 29.355 ksi. After: L_b/r_ts = 149.53, F_cr = 12.801 × √4.9470 = 28.473 ksi.
  - M_n = F_cr S_x: before 29.355 × 153.535/12 = **375.58 kip-ft** (φM_n 338.02); after 28.473 × 153.535/12 = **364.29 kip-ft** (φM_n 327.86), −3.0 %. At L_b = 20 ft: 268.41 → 260.86 kip-ft.
- **How verified:** `node tests/engine/run.mjs sbeam-cw-tfa` and the affected set (aisc-hss, aisc-w, project-registry, sbeam-batch-grade, sbeam-hss-xlsx, sbeam-hss, sbeam-published, steps-cmpl). The in-app Validation tab's 41 design-example checks (`runDesignExamples`, built-up E.2, E.3, F.14 included) give values identical to before and all pass. `tests/check-syntax.mjs` passes.
- **Saved data:** no key or format change. A saved built-up project computes the new C_w when loaded.
- **Other copies:** none. Section Property Calculator already gives the flanges-only value.

## 2026-12-13 — branch claude/c1213-sbm (SBM-3) — tension field option: interior panels take max(φ_v V_n,G2.1, 0.90 V_n,G2.2)   [§4, engineer decision 2026-12-13]
- **Where:** `shearTFA(p,stiff,sh)` (anchor `const VnUse=Math.max(Vn,sh.Vn);`), `designAll` TFA block (anchor `cI=D.tfa.phiVnInt`), the Shear Vₓ check row (anchor `ref:ti&&D.tfa.usesTFA?`), `tfaBlock` (the φV_n line and a new hint), and the stiffener-spacing hint (anchor `is used for interior panels (the larger`).
- **Problem:** the option took φV_n = 0.90 × max(V_n,G2.1, V_n,G2.2) for interior panels. For a rolled I-shape that meets G2.1(a), G1 gives G2.1 φ_v = 1.00. G2.2 is an optional method with φ_v = 0.90. Interior panels therefore came out 10 % below the end panels, and below G2.1(a) with no stiffeners at all. Conservative before.
- **Before:**
  ```js
  return{applies:true,…,VnTFA:Vn,eq,Vn:VnUse,phi:0.90,usesTFA:Vn>sh.Vn,a:stiff.a};
  …
  const cE=C.shearX.phi*C.shearX.Vn,cI=D.tfa.phi*D.tfa.Vn,dE=ve/cE,dI=xi!=null?vi/cI:0;
  ```
  displayed as `φV_n = 0.90 × max(V_n,G2.1, V_n,G2.2)`.
- **After:**
  ```js
  const phiG21=sh.phi*sh.Vn,phiG22=0.90*Vn,phiVnInt=Math.max(phiG21,phiG22);
  return{applies:true,…,VnTFA:Vn,eq,Vn:VnUse,phi:0.90,phiG21,phiG22,phiVnInt,usesTFA:phiG22>phiG21,a:stiff.a};
  …
  const cE=C.shearX.phi*C.shearX.Vn,cI=D.tfa.phiVnInt,dE=ve/cE,dI=xi!=null?vi/cI:0;
  ```
  - Displayed as `φV_n = max(φ_v V_n,G2.1, 0.90 V_n,G2.2) = max(φ_v × V_n,G2.1, 0.90 × V_n,G2.2) = max(…) = …`.
  - A new hint states the rule: "Each method takes its own resistance factor (§G1): φ_v of §G2.1 is … here (1.00 for a rolled I-shape meeting §G2.1(a), otherwise 0.90), §G2.2 uses 0.90; interior panels take the larger φV_n (SBM-3)."
  - The check row's reference is "G2.2 (…)" only when G2.2 governs, and its detail reads "G2.1 governs" otherwise.
  - The spacing hint reads "the larger φV_n: φ_v V_n by §G2.1 with its own φ_v, or 0.90 V_n by §G2.2".
- **Governing provision:** AISC 360-16 Sec. G1 (φ_v = 0.90 except G2.1(a)), G2.1(a) (rolled I, h/t_w ≤ 2.24√(E/F_y): φ_v = 1.00, C_v1 = 1.0), G2.2 (tension field action, Eqs. G2-6 to G2-8).
- **Check case** (pinned): W24X62, A992, a = 60 in, tension field action on.
  - Section: h/t_w = 50.1 ≤ 2.24√(E/F_y) = 53.9, so G2.1(a) applies: φ_v = 1.00, C_v1 = 1.0. V_n,G2.1 = 0.6 F_y A_w C_v1 = 0.6(50)(23.7 × 0.43)(1.0) = 305.73 kip.
  - G2.2: a/h = 60/21.54 = 2.785, k_v = 5.645, 1.10√(k_v E/F_y) = 62.9 ≥ 50.1, so G2-6 applies: V_n,G2.2 = 0.6 F_y A_w = 305.73 kip.
  - Interior panels: before 0.90 × max(305.73, 305.73) = **275.2 kip**; after max(1.00 × 305.73, 0.90 × 305.73) = max(305.73, 275.16) = **305.7 kip** (+11.1 %). End panels 305.7 kip (unchanged).
- **Unchanged:** every section whose G2.1 φ_v is 0.90 (built-up, or rolled not meeting G2.1(a)): max(0.90 V_n,G2.1, 0.90 V_n,G2.2) = 0.90 max(…), as before (pinned on the plate girder 2PL2×14 + PL½×62, a = 150 in). The TFA option off is unchanged.
- **How verified:** as SBM-2 above.
- **Saved data:** no key or format change.
- **Other copies:** none.

## 2026-12-13 — SBVER3 (SBM-1): checked against AISC Design Examples V16.0 F.7B, F.8B, H.1B and I.1   [test and pending log only; no computed result changes]
- **Source:** AISC Design Examples, V16.0 Companion, Vol. 1 (local PDF): F.7B (pp. F-34 to F-36), F.8B (pp. F-39 to F-41), H.1B (pp. H-4, H-5), I.1 (pp. I-4 to I-12), LRFD. Numbers only.
- **Where:** `tests/engine/sbeam-published.test.mjs`, four tests after the anchor `Added 2026-12-13 (SBM-1)`; functions `flexFor`, `compStrength`, `compositeMn`, `ilbCalc`, `studQn` (tool code unchanged).
- **Results (example → tool):** F.7B: L_p 210 → 210.1 in, L_r 5,580 → 5,579 in, LTB 1,020 → capped at M_p 900 kip-in, FLB M_n 796 → 796.6 kip-in, φM_n 59.7 → 59.75 kip-ft. F.8B: b_e 6.33 → 6.332 in; S_e 12.1 (the example removes the ineffective width from both flanges, its stated conservative shortcut) → 12.34 in³ (exact effective section, neutral axis shifted); φM_n 45.4 → 46.28 kip-ft = Manual Table 3-13 46.3 (Example F.8A); explained (method, +2.0 %). H.1B: φP_n 1,130 → 1,127.2 kips, φM_nx 642 → 642.2, φM_ny 311 → 311.2 kip-ft, H1-1a 0.929 → 0.9295. I.1: b_eff 10.0 ft, a 0.946 → 0.946 in, φM_n 769 → 769.7 kip-ft, I_LB 2,520 → 2,516.5 in⁴ (Y2 7.00), Q_n 17.2 / 14.6 → 17.23 / 14.65 kips.
- **Governing provision:** none changed; no [CALC] item. **Check case:** as above. **How verified:** `node tests/engine/run.mjs sbeam-published` (12 pass), `node tests/check-syntax.mjs`.
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-22 — PCLN: pending-log clean-up   [docs only; no tool code, result or saved data changes]
- **Why:** notes closed on 2026-12-13 had come back into `pending/Steel Beam Design - AISC 15th.md` when a merge script kept both sides of the pending-log conflicts. Each was checked against the code and this log, and the ones that are done were deleted. Details that were only in the deleted notes are kept here.
- **Closed:** verification against published worked examples (SBVER, SBVER2, SBVER3; closed with #2053), built-up C_w (SBM-2) and tension field option (SBM-3) (#2056), output pop-out windows (OPOP, #2061).
- **Not compared in SBVER3 (from the deleted note):** Example I.1's mixed stud layout (2 + 21 studs; the tool's stud mode takes one Q_n for all studs) and its deflection.

## 2026-12-22 — SBLX and SBPC: torsion of round HSS and pipe: batch rows never use L_bx as the member length; pipe gets its torsional constant C = 2J/D   [§4: SBLX lowers φT_n and φV_n of thin round HSS in batch rows with L_x blank; SBPC raises φT_n of pipe from 0]

### SBLX. Batch rows, round HSS and pipe with L_x blank: lower bound, not L_bx   [§4, more conservative]
- **Problem:** `batchCheckRow` took L_x = L_bx when L_x was blank and used it as L in Eq. H3-2a (torsion) and as L_v in Eq. G5-2a (shear). The unbraced length can be shorter than the member, so both critical stresses came out too high (unconservative). Member check mode was corrected on 2026-11-13 (TLS9, engineer HSS-9: only an entered span is used, otherwise L = ∞ with a warning; beam mode uses the total length). The batch tab was missed.
- **Where:** `batchCheckRow`, anchor `SBLX (2026-12-22)`; `BATCH_HELP` `Lx:`; the "Defaults for blank columns" hint.
  - **Before:** `let Lv=Lx;` … `const th=torsionHSS(p,Lx*12);`
  - **After:** `const LxE=num(row.Lx),LxNone=p._kind==='P'&&!(LxE>0); let Lv=LxNone?1e8:Lx;` … `const th=torsionHSS(p,LxNone?Infinity:Lx*12);` and a row warning naming H3-2a and G5-2a (with torsion on the row, or where the shear value is affected).
- **Governing provision:** AISC 360-16 Sec. H3.1(a) (L = length of the member; F_cr the larger of Eqs. H3-2a and H3-2b, at most 0.6F_y); Sec. G5 (L_v = distance from maximum to zero shear; Eqs. G5-2a, G5-2b).
- **Check case:** HSS20.000X0.250, A500 Gr. C (F_y 46), D/t = 20/0.233 = 85.84, C = 141 in³, L_bx = 10 ft, L_x blank, T_u = 100 kip-ft.
  - Before: L = 10 ft: H3-2a = 1.23(29000)/(√(120/20) × 85.84^1.25) = 55.7 ksi → capped at 27.6; φT_n = 0.9(27.6)(141)/12 = **291.9 kip-ft**, D/C 0.343.
  - After: H3-2b = 0.60(29000)/85.84^1.5 = 21.88 ksi; φT_n = 0.9(21.88)(141)/12 = **231.4 kip-ft**, D/C 0.432, with the warning. With L_x = 60 ft entered: 240.6 kip-ft (unchanged, as in member mode).
- **What changes:** with the shapes of the database, torsion of 23 shape / grade pairs with D/t above (0.60E/0.6F_y)^(2/3), about 70 to 78 (HSS12.750X0.188 to HSS28.000X0.375) and shear of HSS26.000X0.313 (A500 Gr. C and A1085). Every other round shape reaches 0.6F_y without a length; it gets the warning when torsion is on the row.

### SBPC. Pipe: C = 2J/D   [§4, φT_n raised from 0]
- **Problem:** the AISC database tabulates the HSS torsional constant C for HSS but not for pipe (`Cc` null). T_n = F_crC (Eq. H3-1) was therefore 0 for all 51 pipes and any T_u failed.
- **Where:** `resolveSection`, round branch, anchor `SBPC (2026-12-22)`: `if(!(p.Cc>0)&&src.Cc!=='ovr'&&p.J>0&&p.OD>0){p.Cc=2*p.J/p.OD;src.Cc='2J/D';}`. An entered C still wins. Shown (§6): the worked line C = J/(D/2) = 2J/D on the Torsion tab and in the Report (`torsRoundWork`), "computed: C = 2J/D" in Resolved Properties, and a live formula in the Excel sheet.
- **Governing provision:** AISC 360-16 Sec. B4.2 User Note (pipe to ASTM A53 Gr. B may be designed with the round HSS provisions); Sec. H3.1, Eq. H3-1. C is J over the outside radius, the first-yield value the AISC tables list for round HSS: over all round HSS in the database 2J/D differs from the tabulated C by at most 1.0 % (rounding). The H3.1 User Note's π(D − t)²t/2 is not used: it gives a higher C (48.6 in³ below).
- **Check case:** Pipe8XS, A53 Gr. B (F_y 35): D = 8.625, t_des = 0.465, J = 199 in⁴. C = 2(199)/8.625 = 46.14 in³ (HSS8.625X0.500, same wall: 46.2 tabulated). D/t = 18.5: H3-2b = 218 ksi → F_cr = 0.6(35) = 21 ksi. φT_n = 0.9(21)(46.14)/12: **0 → 72.7 kip-ft**.
- **How verified (both):** new `tests/engine/sbeam-pipe-torsion.test.mjs` (5 tests, hand values); `node tests/engine/run.mjs sbeam` (44 pass, the Excel export's formulas included). Main vs branch through `batchCheckRow` over every W, HP, C, HSS and pipe in the database (2,216 rows, with and without L_x): identical except round HSS with L_x blank (SBLX) and pipe torsion (SBPC).
- **Saved data (§5):** no key or format change. A saved batch with a thin round HSS and L_x blank can show a lower φT_n / φV_n; a saved project with a pipe in torsion now gets a real ratio.
- **Other copies:** none.
- **Closes:** the open items "Pipe: the embedded database has no torsional constant C" (2026-11-13) and "the fallback to L_b when no member span is entered … is unconservative for H3-2a" (2026-11-13; member mode closed by TLS9, batch here).

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `Steel Beam Design - AISC 15th.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({tool:'Steel Beam Designer',keys:[LS_AUTO],hide:'#inputPanel,#hdrActs,#stageTag',banner:{before:$('main')},scroll:'#outputPanel'});}
     ```
- **After:**
     ```
     SharedPopout.init({tool:'Steel Beam Designer',keys:[LS_AUTO],hide:'#hdr,#govStrip,#sbDashCol,#inputPanel,#stageTag',banner:{before:$('main')},scroll:'#outputPanel'});}
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (#hdr), the governing strip (#govStrip), the checks column (#sbDashCol). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/steel-beam-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-24 — PR #2205 — SBSCH, SBFMT, SBFIG: beam schematic, symbols and number format, charts and section figures   [DISPLAY ONLY; no computed value, key or saved-data format changed]

- **Request:** engineer 2026-12-24: deep review of the tool, "in particular, the graphical output … accurate to scale … more visually appealing, and accurate".
- **How "no computed value changed" was checked:** the tool before and after, run side by side on nine models (default; C10X15.3; S12X50; HSS12X4X3/16; round HSS20.000X0.250; composite W21X44; three spans with an overhang and patterned loads; cantilever with uplift and a clockwise couple; HSS with five close point loads). Everything the analysis and design hold (`AN`: combinations with every station, service cases, envelope, design, composite, construction stage, section: 9,195 to 10,764 numbers a model) is the same character for character, except for symbol letters inside label texts.
- **Long functions** (`drawSchematic`, `xsecGeom`, `xsecFig`, `capEnvFig`, `pmFig`) are replaced as a whole. To re-apply, copy them and the helpers from the file at the commit of this entry; the anchors below find them. The last definition of a function is the live one.

### SBSCH. Beam schematic
- **Where:** `drawSchematic()`, with new helpers `schSub`, `schDepth`; anchor `SBSCH (2026-12-24)`; the hint under it in the live `buildSchemTab`.
- **Problems (before):**
  1. A concentrated couple was always drawn clockwise. The analysis takes +M counter-clockwise (`evalVM`), so every positive couple was drawn backwards.
  2. The beam was an 8 px bar whatever the section, not to the scale of the spans; the figure was titled "to scale".
  3. A negative (upward) distributed load was drawn like a downward one. Distributed loads overlapped one another, had no arrows and no value or extent; close point-load labels overprinted.
- **After:** one scale for length and depth: beam depth, flanges, and with composite action the slab and deck. If the depth would be under 10 px or over 70 px it is drawn at that limit and the figure states the factor. One lane per distributed load, with arrows (up for a negative load), its value(s), unit, case and extent; loads coloured by case. Point loads and couples labelled with value, unit, case and "x ft from A"; the couple turns in its own sense. Supports, node letters, span and overall dimensions, continuous top-flange bracing. Labels move apart when they would collide.
- **Check case:** simple span 20 ft, M = +100 kip-ft at midspan: R_A = +M/L = +5.00 kip (up), R_B = −5.00 kip: the couple turns counter-clockwise. Before: drawn clockwise. After: counter-clockwise (SVG sweep flag 0); −20 kip-ft: clockwise.

### SBFMT. Symbols, numbers, stale texts
- **Problems (before):** Unicode has no subscript b, c, d, f, g, w, z, so the texts used raised letters (Mᶜ, Aᵍ, Lᵇ) or a *different* letter: tᵥ for t_w, bₓ and tₓ for b_f and t_f, Cᵥ for the warping constant C_w (C_v is the shear coefficient), Qᵥ, Qₓ, Sᵥ₁ for Q_w, Q_f, S_w1. Rounding noise printed as −1.8e−15. The header still read "Stage 1 … strength checks arrive in Stage 2". The worked line h_o = d − t_f showed an equation that is not true for the tabulated (rounded) h_o: 18.0 − 0.570 = 17.4.
- **Where and after:**
  - `fmt()`: first line `if(Math.abs(v)<1e-9)v=0;`. `f3z` in the V, M tables of the Analysis tab (a value that rounds to zero prints 0.000).
  - `TEX_SUB`: added `'\u02B7':'w','\u1DBB':'z'`. New `sbSubs`, run on `#app` by a MutationObserver, and in `sbrText` for the Report (`sbrNt`):
     ```js
     /* SBFMT (2026-12-24): symbols on screen and in the Report. Unicode has no subscript b, c, d, f, g, w or z, so those letters stood in the text
        as raised letters; sbSubs sets any symbol that has one of them, and plain-text "M_n", as a real subscript. Display only. */
     const SB_RAISED='\u1D9C\u1DA0\u1D47\u1D48\u1D49\u1D4D\u1D50\u1D52\u1D56\u1D57\u1D58\u1D5B\u1D2E\u1D38\u02B3\u02E1\u02E2\u02B0\u02B7\u1DBB';
     const SB_RUN=new RegExp('['+Object.keys(TEX_SUB).join('')+']*['+SB_RAISED+']['+Object.keys(TEX_SUB).join('')+']*(?:,(?:top|bot))?|(?<![A-Za-z0-9_])(\u03C6?[A-Za-z\u03B4\u03B5\u03BB])_([A-Za-z0-9]{1,5}(?:,[a-z]{2,4})?)(?![A-Za-z0-9_.])','g');
     function sbSubs(root){
       if(!root)return;
       const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
         const e=n.parentElement;SB_RUN.lastIndex=0;
         return e&&SB_RUN.test(n.nodeValue)&&!e.closest('script,style,textarea,option,select,svg,.katex,.js-plotly-plot,[contenteditable]')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
       const L=[];while(w.nextNode())L.push(w.currentNode);
       L.forEach(n=>{
         const t=n.nodeValue,f=document.createDocumentFragment();let i=0;
         t.replace(SB_RUN,(m,b,q,k)=>{
           f.appendChild(document.createTextNode(t.slice(i,k)+(b||'')));
           const u=document.createElement('sub');u.textContent=q||m.split('').map(c=>TEX_SUB[c]||c).join('');f.appendChild(u);i=k+m.length;return m;});
         f.appendChild(document.createTextNode(t.slice(i)));n.replaceWith(f);
       });
     }
     ```
  - The wrong letters above corrected in the label texts (search `\u02B7` = w, `\u1DA0` = f); C_v of §G2 is unchanged.
  - `stageTag`: "Analysis, strength (Ch. D–H, I, J10) and deflection · AISC Shapes Database v16.0". Other "Stage-2" texts reworded the same way.
  - h_o: when the tabulated value differs from d − t_f by more than 0.0005 in, the line reads "h_o = 17.400 in (as tabulated; d − t_f = 17.430 in)". The value used is still the tabulated one.
  - Analysis summary: the first column stays in view when the table is scrolled sideways.
- **Check case:** every tab walked: no raised b, c, d, f, g, w, z left in the text; Report: "L_b,top", "M_rx/M_cx" set as real subscripts.

### SBFIG. Charts and section figures
- **Where:** new `sbFigStyle` (text 10 px or more, legend in its own row, real subscripts), `sbNodeAnns`, `sbPeakAnns`, `sbPadRange`, `sbDeflAnn`, `sbDeflRange`, `xsFlange`; used in `drawDiagrams`, `drawDeflPlot`, `printFig`, `regPlot` figures.
     ```js
     function sbNodeAnns(){return nodeXs().map((x,j)=>({x,y:1,yref:'paper',yanchor:'bottom',yshift:1,text:'<b>'+NN[j]+'</b>',showarrow:false,font:{size:10,color:'#16304F'}}));}
     function sbPeakAnns(pk,u,L){   /* pk: [{x,v}] */
       const seen=[];
       return pk.filter(q=>q&&isFinite(q.v)&&Math.abs(q.v)>1e-6&&!seen.some(o=>Math.abs(o.v-q.v)<1e-6)&&seen.push(q)).map(q=>({x:q.x,y:q.v,
         text:fmt(q.v,Math.abs(q.v)<10?2:1)+' '+u+' at '+fmt(q.x,2)+' ft',showarrow:true,arrowhead:6,arrowsize:0.8,arrowwidth:1,arrowcolor:'#334155',
         ax:q.x>0.72*L?-46:46,ay:q.v>0?-14:14,xanchor:q.x>0.72*L?'right':'left',font:{size:10.5,color:'#16304F'},bgcolor:'rgba(255,255,255,.88)',borderpad:1}));
     }
     function sbPadRange(arrs){let lo=0,hi=0;arrs.forEach(a=>(a||[]).forEach(v=>{if(isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v);}}));const d=(hi-lo)||1;return[lo<0?lo-0.17*d:-0.04*d,hi>0?hi+0.17*d:0.04*d];}
     function plotHolder(parent,id,h){
       const d=el('div','plotHold');d.id=id;
       if(h)d.style.height=h+'px';
       parent.appendChild(d);return d;
     }
     function regPlot(id,fig,tries){
       PLOTREG[id]=fig;
       const n=tries||0;
       /* the holder is only in the document once mkSection has appended its
          section, and Plotly arrives from a deferred script — retry for both */
       const node=document.getElementById(id);
       if(typeof Plotly==='undefined'||!node){
         if(n>60)return;
         setTimeout(()=>regPlot(id,fig,n+1),typeof Plotly==='undefined'?300:30);
         return;
       }
       try{sbFigStyle(fig);Plotly.react(id,fig.data,fig.layout,fig.config||PLOTCFG);}catch(e){}
     }
     /* ---------------------------------------------------------------------
        CROSS SECTION
        opts: {overlay:'none'|'e7'|'f7', title, compFlange:'top'|'bottom'|null}
        --------------------------------------------------------------------- */
     /* inside face of a flange outstand o, from its tip to the web: [distance from the web face, depth below the outer face]. t: thickness at mid
        outstand (the average thickness AISC tabulates for tapered flanges), slope sl (2 on 12 for S and C shapes), fillet ending at depth k on the web */
     function xsFlange(o,t,k,sl){
       const at=u=>t+sl*(o/2-u),r0=(k||0)-at(0),r=Math.min(r0,o-1e-6),Q=[[o,Math.max(at(o),1e-3)]];
       if(!(r>1e-3))return Q.concat([[0,at(0)]]);
       for(let i=0;i<=6;i++){const a=i/6*Math.PI/2,c=r-r*Math.sin(a),e=r-r*Math.cos(a);Q.push([c,at(c)+e*(r0/r)]);}
       Q[Q.length-1]=[0,k];return Q;
     }
     ```
- **Section outline (`xsecGeom`):** was three rectangles. Now with the web-to-flange fillets (down to the design k), and for S, C and MC the inside flange faces at the 2 on 12 slope. Area enclosed by the outline / tabulated A over every shape: W 0.996–1.007 (289), S 1.004–1.031 (28; before, up to 1.064), C 1.003–1.027 (32), MC 0.996–1.017 (40), HP up to 1.024, M up to 1.050, HSS within 0.6 % (714). Centroidal axes drawn; h dimensioned; x̄ dimensioned for channels.
- **V, M and deflection diagrams:** node letters, filled areas, the peak values with their positions, the largest service deflection labelled.
- **Demand against strength (`capEnvFig`):** moments and DCR in two panels with one x axis (they shared one panel with two y axes), the 1.0 line in the DCR panel, region labels above the capacity steps.
- **φM_n against L_b (`mnLbBlock` call in the major-flexure tab):** with composite action on, the M_u line now takes only the regions that the bare steel carries. Before, the composite region's M_u was drawn against the bare-steel curve (W21X44: 474.6 kip-ft against φM_p 357.8, although the composite check passes). A chart line only: no check used it.
- **Report:** a figure narrower than 7 in was not limited to the page width, so the composite partial elevation lost its right side with the t and Y_con dimensions: `max-width:min(100%,…in)`.
- **Interaction (`pmFig`):** points at P = 0 are no longer cut by the axis; a combination name is printed only where it fits (all are on hover).
- **Governing provision (all three):** none (display only).
- **How verified:** new `tests/smoke/steel-beam-schematic.mjs` (scale, sense of couples, uplift arrows, no colliding text, outline areas of 1,141 shapes, no raised letters; it fails on the code before); `steel-beam-xsec-graphics`, `-analysis-summary`, `-builtup`, `-compression-flange` (expected texts now L_b), `-h1-composite`, `-popout`, `-xlsx-hss`; `node tests/engine/run.mjs sbeam` (44 pass); `node tests/check-syntax.mjs`.
- **Saved data (§5):** unchanged.
- **Other copies:** none.

## 2026-12-24 — PR #2205 (SBR12) — calculation fixes of the 2026-12-24 review, items 1 to 28 of the pending log [CALC]

Engineer's go-ahead 2026-12-24 ("fix all that needs to be fixed"). Codes: AISC 360-16 and its Commentary, AISC Design Guide 9, ASCE 7-16. Each item: what was wrong → what the tool does now, the provision, and a check case (before → after). The exact before/after code of every change is the diff at the end of this entry. All cases are worked independently in `tests/smoke/steel-beam-review-2026-12.mjs`, which fails on the code before in every item.

**Status REVIEW (SBRV, new).** `buildDesignChecks` → `sbReview(D,A)`. A condition the tool sees but cannot check is a line of the check list with the status REVIEW (Summary chips and table, left panel, header strip, Report, Excel): neither a pass nor a ratio. The Summary card "Items to Review" has a tick per line. The tick is saved in the new optional field `S.design.rv = {key: text of the line}`, so the line returns when its numbers change.

### Unsafe before, or could hide a failing check
1. **Composite: slab and deck weight not in the final combinations (SBSL).** REVIEW line while the Dead loads on the beam are smaller than slab + deck + beam + superimposed dead of the composite inputs; new option "Add the slab and deck weight to the Dead case" (`S.composite.constr.slabDL`, default off) makes the generated load `g_slab` in `syncGenLoads`, derived on the Load Derivation tab. §B2. W18X35, 40 ft, 10 ft spacing, DL 0.150 + beam 0.035, LL 0.400 klf: M_u = (1.2×0.185 + 1.6×0.400)(40²)/8 = 172.4; with 10(6/12)(0.145) + 0.020 = 0.745 klf added: 172.4 + 1.2(0.745)(200) = 351.2 kip-ft. D/C 0.284 → 0.578.
2. **Composite, shored: total deflection (SBSH).** `constructionStage`: + 5wL⁴/(384EI_LB) of slab, deck and beam, less the camber. Same beam, w = 0.780 klf: 0.869 in added, total 0.446 → 1.315 in, D/C 0.223 → 0.657. Creep and shrinkage not included (note).
3. **Composite without a beam spacing (SBSP).** Blank was read as "no limit" (b_eff = L/8 each side) and as tributary width 0. §I3.1a. `compositeFor` now returns an input error, shown as the failing line "Composite section" and in the header strip. W18X35, 40 ft: pre-composite D/C 0.307 PASS → blocked (9.76 with 10 ft entered).
4. **Compression: blank L_cy, L_cz (SBLC).** Were L_b of the top flange; now the longest span; in member check mode L_cx, L_cy, L_cz are the member span (before: L_b). §E3, §E4. W18X50, 30 ft, L_b 5 ft: F_e = π²(29,000)/(360/1.65)² = 6.01 ksi, φP_n = 0.9(0.877)(6.01)(14.7) = 69.8 kip (before 534.9).
5. **Free end with K = 1.0:** REVIEW line. Commentary Table C-A-7.1. W8X31, 15 ft, P_u 150: 0.652; with K = 2.1, 2.55.
6. **T_u of an open section without a torsion case, or beside one:** REVIEW line. §H3.3. Before: "all implemented checks pass".
7. **Torsion, one end fixed (SBTF).** The fixed end was always the left one. `torFixEnd`: from the supports, or stated in the new optional field `S.design.tor.fixEnd` ('L' / 'R'); `torsionOpen` solves the mirrored beam and mirrors the result back. W12X40, 20 ft, 1 kip-ft at 5 ft from the fixed end: σ_w 5.96 ksi for both hands (before 5.96 and 4.97; D/C 0.300 and 0.151).
8. **Negative entries (SBNG).** `memberDefl`, `batchCheckRow`: |Δ| against the limit; member mode J10: |R| for J10.2 and J10.3, and J10.1 for a pulling force. W18X50, 20 ft, 6 klf up: −1.397 PASS → 1.397 FAIL; W16X26, R = −90 kip, l_b 1 in at the end: no rows → WLY 2.51, WLC 3.03, FLB 5.38.
9. **J10 with one bearing length only:** REVIEW line that names the places without one.
10. **Pattern live load (SBPT).** `sbPatterns` in `computeAll`: for two spans or more all strength and deflection checks are run again with the live and roof live loads on alternate spans, and on the two spans next to each interior support plus alternate spans beyond. New check "Pattern live load", table on the Analysis tab. ASCE 7-16 §4.3.3. Three 30 ft spans, w_D 0.3, w_L 0.5 klf: support moment (0.1000×1.2×0.3 + 0.11667×1.6×0.5)(30²) = 116.4 kip-ft with spans 1, 2 loaded (104.4 with all). Not generated: partial loading within one span.
11. **Snow deflection rows (SBSV).** `svcOn`: a default-off row with a limit runs when its own load case carries load, unless the user has set its On box (new optional flag `c.set`). REVIEW line for a loaded case in no row with a limit. W14X22, 25 ft, DL 0.4, SL 1.0 klf: 0.514 → 1.828.
12. **M_ux < 0 with composite action, batch and member check mode (SBBN).** §I3.2b: bare steel strength. W18X50, 20 ft, M_ux = −150: 0.185 → 0.834. (Member check mode was not in the pending list; same cause.)
13. **Studs between a concentrated load and zero moment (SBPL).** §I8.2c. `compPointStuds`: studs spread evenly, C_P = C|x_P − x_0|/|x_max − x_0|, M_u(x_P) ≤ φM_n(C_P); the studs needed are printed. W18X35, 40 ft, 50 % composite (C = 257.5), w_u = 1.28 klf, 32 kip at 8 ft from each end: C_P = 103.0, M_u = 57.6×8 − 1.28×32 = 419.8 (425.2 with the beam weight) against 358.9: 1.18 FAIL; before not checked.
14. **Web compression buckling (SBWB).** §J10.5, `j10WCB`: R_n = 24t_w³√(EF_yw)/h, φ = 0.90, halved within d/2 of the end, where a point load stands over a support reaction; force = the smaller of the two. W21X44, 192 kip: R_n = 24(0.35)³√(29,000×50)/18.76 = 66.0 kip, D/C 192/59.4 = 3.23; before not checked. §J10.7: note.
15. **Continuous composite beams (SBCS).** Each positive-moment region uses b_eff of its own span (§I3.1a), table by span; the loads after the pour use I_t = 0.6I_LB + 0.4I_x (Commentary Eq. C-I3-5). 40 + 20 ft: φM_n of the 20 ft span 607.1 → 582.8 kip-ft (b_eff 10 → 5 ft).

### Other
16. **Member mode, H3.3 (SBSW):** self-weight ΔM, ΔV included: f_bx = 103(12)/88.9 = 13.90 ksi (before 13.50 with 100 kip-ft).
17. **`cant_conc`:** torque at the free end once. W12X40, 10 ft, 1 kip-ft: θ = T/(GJ)·(L − a·tanh(L/a)) = 0.06956 rad, σ_w 11.62 ksi (before 0.0928, 19.29).
18. **Square HSS (SBSQ):** no lateral-torsional buckling. §F7.4 User Note.
19. **Deflections (SBDI):** `deflCurve` integrates M/EI between all nodes, load points and load ends with 3-point Gauss quadrature (exact). 10 + 40 ft, couple of 50 kip-ft in span 2: span 1 0.00957 in = M_B L²/(9√3 EI) (before 0.00903). Uniform loads move in the 6th digit.
20. **F4 (SBAW):** a_w of Eq. F4-12 without the limit of 10. The pending log had it the wrong way round: the tool applied a limit that §F4 does not have (it belongs to R_pg, §F5.2). Reaches a result only beyond the F13.2 limit. a_w = 12: r_t = 2.5/√(12(1 + 12/6)) = 0.417 in (before 0.442).
21. **Edge beams (SBED):** `compInherit`, `compSide`: tributary width = half the spacing + the slab edge distance: 10/2 + 3 = 8 ft (before 5).
22., 25., 26. **Composite detailing (SBDT):** f′_c ≤ 6 ksi for lightweight concrete (§I1.3); studs up to 1 in in a solid slab, 3/4 in on deck (§I8.1, §I3.2c); minimum pitch 4d in ribs perpendicular to the beam, 6d otherwise (§I8.2d(d)); maximum pitch 8 × slab thickness without the haunch; new Summary check "Composite detailing": PASS without a ratio when all are met, else the largest ratio, FAIL.
23. **Wind or seismic with one sign only:** REVIEW line. ASCE 7-16 §2.3.1.
24. **Summary statement** of φM_n without the continuous top-flange bracing (L_b = longest span, C_b = 1.0). W18X35, 30 ft: 249.4 with, 39.2 kip-ft without.
27. **Citations:** F6.2(c), F8.2(c), §I8.2 for the stud length, §I3.2a(a) / (b) (were (1) / (2)), §I3.2d.1(a)/(b) with Eqs. C-I3-7/-6 the right way round, DG 9 Eq. 4.2a. Text only. New row "Pre-composite shear" (the ratio was worked on the tab, not listed).
28. **C_b (SBCB; replaces decision SBD-O5):** for a region shorter than L_b, `regionCheck` also takes C_b over segments of length L_b that contain it, between the supports, and keeps the lower C_b. Eq. F1-1 is written for the segment between brace points. Never higher than before. W18X50, 40 ft, 1.6(0.14 klf + 13.9 kip at 32.64 ft + 67.4 kip-ft at the end): M_max 107.6, M_A/M_B/M_C 47.5/72.6/75.4, C_b 1.449, D/C 0.945 → 1.058.

- **Assumptions stated in the tool:** in each card named above and in the user manual (pattern loading, C_b, compression lengths, composite chapter).
- **Speed:** the sensitivity table re-runs only the governing live-load pattern for each probe (`SB_PAT_ONLY`), and no longer recomputes after putting an input back; its rows are unchanged (three models compared). Three spans: 0.2 s per rebuild.
- **Header strip:** a check that cannot run for a missing input (D/C infinite) now makes the strip read FAIL; it named the largest finite ratio before.
- **Saved data (§5):** no key or format changed. New optional fields: `S.design.rv`, `S.design.tor.fixEnd`, `S.composite.constr.slabDL`, `svc[i].set`; old files open and get the defaults above.
- **What changes in saved projects:** D/C of compression with blank L_cy/L_cz, of calculated-C_b regions shorter than L_b, of beams with two spans or more and live load, of snow deflection, and of composite beams (items 1 to 3, 12, 13, 15, 21, 25).
- **How verified:** `tests/smoke/steel-beam-review-2026-12.mjs` (26 cases, 0 pass on the code before); all `steel-beam-*` smokes (`-h1-composite`: the member case now enters the 10 ft spacing, same values); `node tests/engine/run.mjs sbeam`; phone-layout, decimal-entry, project-library; nine models old against new: every difference is one of the items above.
- **`tests/smoke/list-input.mjs` (part sbeam):** compares with an older commit, so it reports these result changes. Set the part's `base` to the merge commit afterwards (as RLI17).
- **Not done:** partial loading within a span; elastic composite strength (§I3.2a(b)) stays blocked; transverse stud spacing.
- **Other copies:** none.

<details><summary>Exact code, before (−) and after (+)</summary>

````diff
@@ -130,2 +130,3 @@ body{font-family:var(--font-doc);font-size:10pt;color:var(--ink);background:#efe
   .sbdChip .vl b{display:block;font-size:8pt}
+  .sbdChip.warn{border-color:#F0C36D} .sbdChip.warn .dot{background:var(--warn)} .sbdChip.warn .vl b{color:var(--warn)}
   .sbdChip.pass .vl b{color:var(--pass)} .sbdChip.fail .vl b{color:var(--fail)} .sbdChip.na .vl b{color:#64748B}
@@ -963,2 +964,8 @@ function syncGenLoads(){
   }
+  /* SBSL (2026-12-24): option (S.composite.constr.slabDL, new optional field, default off): slab and deck weight as a Dead load */
+  if(S.composite&&S.composite.on&&S.composite.constr&&S.composite.constr.slabDL){
+    const q=compSlabW(compEffCfg()),w=q.wSlab+q.wDeck;
+    if(w>1e-9)S.loads.push({id:'g_slab',nm:'slab + deck',type:'uniform',lc:'DL',
+      allSpans:true,mag:w,off:offMap['slab|DL']||false,gen:{src:'slab',lc:'DL',w,q}});
+  }
 }
@@ -1600,5 +1607,16 @@ function userXList(){
 function deflCurve(R,fac,Iin4){
-  const L=totalL(),nX=nodeXs(),n=600;
-  const xs=[],Ms=[];
-  for(let i=0;i<=n;i++){const x=i/n*L;xs.push(x);Ms.push(evalVM(x,R,fac).M);}
+  /* SBDI (2026-12-24): M/EI is integrated piece by piece between a 600-part grid AND every node, point load, couple and load
+     end, with 3-point Gauss quadrature inside each piece (exact for the polynomial M of these loads). Before: the trapezoid rule on
+     the grid alone, which smeared the jump of M at a couple over one grid step (up to \u221214 % on multi-span beams with couples). */
+  const L=totalL(),nX=nodeXs(),sp0=S.geom.spans;
+  const cut=[];for(let i=0;i<=600;i++)cut.push(i/600*L);
+  nX.forEach(x=>cut.push(x));
+  S.loads.forEach(ld=>{   /* every load, also those switched off, so that two curves of one model have the same stations */
+    if(ld.allSpans&&ld.type==='uniform')return;
+    const si=Math.min(ld.si||0,sp0.length-1),x0=nX[si],q=v=>cut.push(x0+Math.max(0,Math.min(sp0[si].L,v||0)));
+    if(ld.type==='point'||ld.type==='moment')q(ld.pos);else if(ld.type==='trap'){q(ld.sx);q(ld.ex||sp0[si].L);}
+  });
+  cut.sort((a,b)=>a-b);
+  const xs=[];cut.forEach(x=>{if(!xs.length||x-xs[xs.length-1]>1e-7)xs.push(x);});
+  const n=xs.length-1;
   const EIat=x=>{
@@ -1608,13 +1626,13 @@ function deflCurve(R,fac,Iin4){
   const F1=new Array(n+1).fill(0),F2=new Array(n+1).fill(0);
+  const GP=[[0.5-Math.sqrt(0.15),5/18],[0.5,8/18],[0.5+Math.sqrt(0.15),5/18]];
   for(let i=1;i<=n;i++){
-    const dx=xs[i]-xs[i-1];
-    F1[i]=F1[i-1]+.5*(Ms[i-1]/EIat(xs[i-1]-1e-9)+Ms[i]/EIat(xs[i]-1e-9))*dx;
+    const dx=xs[i]-xs[i-1];let s1=0,s2=0;
+    GP.forEach(([u,w])=>{const x=xs[i-1]+u*dx,k=evalVM(x,R,fac).M/EIat(x);s1+=w*k;s2+=w*k*(1-u);});
+    F1[i]=F1[i-1]+s1*dx;F2[i]=F2[i-1]+F1[i-1]*dx+s2*dx*dx;
   }
-  for(let i=1;i<=n;i++){const dx=xs[i]-xs[i-1];F2[i]=F2[i-1]+.5*(F1[i-1]+F1[i])*dx;}
   const sup=S.geom.nodes.map((nd2,j)=>nd2.t!=='free'?j:-1).filter(j=>j>=0);
   if(sup.length<2&&!S.geom.nodes.some(n2=>n2.t==='fixed'))return null;
-  const F2at=x=>{
-    const t=x/L*n,i0=Math.max(0,Math.min(n-1,Math.floor(t))),fr=t-i0;
-    return F2[i0]+(F2[i0+1]-F2[i0])*fr;
-  };
+  const atX=(arr,x)=>{let lo=0,hi=n;while(hi-lo>1){const m=(lo+hi)>>1;if(xs[m]<=x)lo=m;else hi=m;}
+    const fr=(x-xs[lo])/((xs[hi]-xs[lo])||1);return arr[lo]+(arr[hi]-arr[lo])*Math.max(0,Math.min(1,fr));};
+  const F2at=x=>atX(F2,x);
   let C1,C2;
@@ -1627,4 +1645,3 @@ function deflCurve(R,fac,Iin4){
     const xa=nX[j];
-    const F1at=x=>{const t=x/L*n,i0=Math.max(0,Math.min(n-1,Math.floor(t))),fr=t-i0;return F1[i0]+(F1[i0+1]-F1[i0])*fr;};
-    C1=F1at(xa);C2=F2at(xa)-C1*xa;
+    C1=atX(F1,xa);C2=F2at(xa)-C1*xa;
   }
@@ -1637,2 +1654,50 @@ function deflCurve(R,fac,Iin4){
 let AN=null;
+/* SBPT (2026-12-24): pattern live load (ASCE 7-16 \u00A74.3.3). Beams of two spans or more with live load are solved and checked again
+   with the live load on alternate spans, and on the two spans next to each interior support plus alternate spans beyond. The dead,
+   snow and wind loads stay where they are. The largest D/C of these runs is one more check (\u201CPattern live load\u201D), worked in the
+   table of the Analysis tab; the other tabs keep showing the loads as entered (live load on every loaded span). */
+let SB_PAT=false,SB_PAT_ONLY=null;   /* SB_PAT_ONLY: the sets to run in place of all (sensitivity: the governing one) */
+function sbCaseIs(id,re,reName){const c=S.cases.find(x=>x.id===id);return re.test(id)||reName.test((c&&c.name)||'');}
+function sbLiveCase(id){return sbCaseIs(id,/^(LL|L|LR)$/i,/\blive\b/i);}
+function sbDeadCase(id){return sbCaseIs(id,/^(DL|D|SDL)$/i,/\bdead\b/i);}
+function sbPatSets(n){
+  const alt=o=>Array.from({length:n},(_,i)=>i).filter(i=>i%2===o),out=[alt(0),alt(1)];
+  for(let i=0;n>2&&i<n-1;i++){const s2=[i,i+1];for(let j=i-2;j>=0;j-=2)s2.push(j);for(let j=i+3;j<n;j+=2)s2.push(j);out.push(s2.sort((a,b)=>a-b));}
+  return out;
+}
+function sbPatterns(res){
+  const n=S.geom.spans.length;
+  if(SB_PAT||n<2||!res.design)return;
+  if(!S.loads.some(l=>!l.off&&sbLiveCase(l.lc)))return;
+  const keep=S.loads,skip=/^(Pre-composite|Composite (live|total|detailing)|Proportioning|Studs)/,base={},rows=[];
+  const take=D=>D.checks.filter(c=>!c.na&&c.dcr!=null&&isFinite(c.dcr)&&!skip.test(c.label));
+  take(res.design).forEach(c=>{base[c.label]=c;});
+  SB_PAT=true;
+  try{
+    (SB_PAT_ONLY||sbPatSets(n)).forEach(set=>{
+      const loads=[];let drop=0;
+      keep.forEach(l=>{
+        if(l.off||!sbLiveCase(l.lc)){loads.push(l);return;}
+        if(l.allSpans&&l.type==='uniform'){set.forEach(si=>loads.push(Object.assign({},l,{allSpans:false,si})));drop++;}
+        else if(set.includes(Math.min(l.si||0,n-1)))loads.push(l);else drop++;
+      });
+      if(!drop)return;
+      S.loads=loads;const r=computeAll();
+      if(r&&r.design)take(r.design).forEach(c=>rows.push({set,c}));
+    });
+  }finally{S.loads=keep;SB_PAT=false;DZ=res.design;}
+  const by={};rows.forEach(q=>{const k=q.c.label;if(!by[k]||q.c.dcr>by[k].c.dcr)by[k]=q;});
+  const list=Object.keys(by).map(k=>({label:k,base:base[k]||null,set:by[k].set,c:by[k].c}));
+  if(!list.length)return;
+  const up=list.filter(q=>!q.base||q.c.dcr>q.base.dcr+1e-6),pool=up.length?up:list;
+  const w=pool.reduce((m,q)=>q.c.dcr>m.c.dcr?q:m,pool[0]);
+  res.pattern={list,worst:w,sets:sbPatSets(n)};
+  res.design.checks.push({label:'Pattern live load',ref:'ASCE 7-16 \u00A74.3.3',dcr:w.c.dcr,combo:w.c.combo,dem:w.c.dem,cap:w.c.cap,unit:w.c.unit,capSym:w.c.capSym,
+    tab:'tabAnalysis',detail:w.label+', live load on '+sbSpansTxt(w.set)+(up.length?'':' (no check is above its value with the loads as entered)')});
+}
+function sbSpansTxt(set){return 'span'+(set.length>1?'s ':' ')+set.map(i=>i+1).join(', ');}
+/* SBSV (2026-12-24): a deflection row that is off by default is evaluated when its own load case (other than Dead and Live) carries
+   load and it has a limit, unless the user has set its On box (c.set). Before: the snow rows stayed off with snow on the beam. */
+function sbCaseLoaded(id){return S.loads.some(l=>!l.off&&l.lc===id&&(l.type==='trap'?(l.sm||l.em):l.mag));}
+function svcOn(c){return c.on!==false||(!c.set&&c.den>0&&Object.keys(c.f||{}).some(k=>c.f[k]&&!sbDeadCase(k)&&k!=='LL'&&sbCaseLoaded(k)));}
 function computeAll(){
@@ -1640,3 +1705,3 @@ function computeAll(){
   if(S.mode==='member')return computeMember();
-  syncGenLoads();
+  if(!SB_PAT)syncGenLoads();
   const sect=resolveSection();
@@ -1717,3 +1782,3 @@ function computeAll(){
   res.svc=[];
-  S.svc.filter(c=>c.on!==false).forEach(c=>{
+  S.svc.filter(svcOn).forEach(c=>{
     const sol=solveFor(c.f,Iin4);
@@ -1749,2 +1814,3 @@ function computeAll(){
   if(res.combos&&res.combos.length){try{designAll(res);}catch(e){res.designError=''+(e&&e.message?e.message:e);}}
+  sbPatterns(res);
   AN=res;return res;
@@ -1919,3 +1985,3 @@ function flexMajorIC(p,Lb,Cb){
     Rpc=Math.min(Mp/Myc,(Mp/Myc)-((Mp/Myc)-1)*((lamW-lpw)/(lrw-lpw)));
-    const aw=Math.min(10,(p.hClear*p.tw)/(p.bf*p.tf));
+    const aw=(p.hClear*p.tw)/(p.bf*p.tf);   /* SBAW (2026-12-24): Eq. F4-12 has no upper limit in \u00A7F4; the limit of 10 belongs to R_pg (\u00A7F5.2). A web area ratio above 10 is also flagged by \u00A7F13.2 */
     const rt2=p.bf/SQ(12*(1+aw/6));
@@ -1976,3 +2042,3 @@ function flexMinorIC(p){
   else if(f.cls==='slender'){const Fcr=0.69*E/(f.lam*f.lam);
-    out.ls.push({name:'Flange local buckling',clause:'F6.3 (F6-3/4)',Mn:Fcr*p.Sy,applies:true,note:'F_cr = 0.69E/\u03BB\u00B2 = '+fmt(Fcr,1)+' ksi'});}
+    out.ls.push({name:'Flange local buckling',clause:'F6.2(c) (F6-3/4)',Mn:Fcr*p.Sy,applies:true,note:'F_cr = 0.69E/\u03BB\u00B2 = '+fmt(Fcr,1)+' ksi'});}
   else out.ls.push({name:'Flange local buckling',clause:'F6.2',Mn:Infinity,applies:false,note:'compact flange \u2014 N/A'});
@@ -2013,3 +2079,5 @@ function flexRectHSS(p,axis,Lb,Cb){
   else push('Web local buckling','F7.3',Infinity,false,'compact web \u2014 N/A');
-  if(axis==='x'&&Lb>0){
+  /* SBSQ (2026-12-24): \u00A7F7.4 User Note: lateral-torsional buckling does not occur in square sections (nor about the minor axis) */
+  if(axis==='x'&&Lb>0&&p.Ht<=p.B*(1+1e-6))push('Lateral-torsional buckling','F7.4',Infinity,false,'square section \u2014 N/A (\u00A7F7.4 User Note)');
+  else if(axis==='x'&&Lb>0){
     const ry=p.ry,JA=SQ(p.J*p.A);
@@ -2038,3 +2106,3 @@ function flexRound(p){
     out.ls.push({name:'Yielding (reference)',clause:'F8-1',Mn:Mp,applies:false,note:''});
-    out.ls.push({name:'Local buckling',clause:'F8.3 (F8-3/4)',Mn:Fcr*p.Sx,applies:true,note:'slender wall, F_cr = '+fmt(Fcr,1)+' ksi'});
+    out.ls.push({name:'Local buckling',clause:'F8.2(c) (F8-3/4)',Mn:Fcr*p.Sx,applies:true,note:'slender wall, F_cr = '+fmt(Fcr,1)+' ksi'});
   }
@@ -2395,2 +2463,8 @@ function j10WLC(p,lbIn,endDistIn){
    phi = 0.90, halved within 10 t_f of the member end. The 0.15 b_f loading-width exemption is not taken (width unknown). */
+/* SBWB (2026-12-24): \u00A7J10.5 web compression buckling, a pair of compressive single forces at both flanges at one location:
+   R_n = 24 t_w^3 sqrt(E F_yw)/h Q_f (J10-8), Q_f = 1.0 (I-shapes and channels), phi = 0.90, halved within d/2 of the member end */
+function j10WCB(p,endDistIn){
+  const h=webH(p),half=endDistIn<p.d/2,Rn=24*Math.pow(p.tw,3)*SQ(EKSI*p.mat.Fy)/h*(half?0.5:1);
+  return{h,Rn,phi:0.90,half,clause:'J10-8'};
+}
 function j10FLB(p,endDistIn){
@@ -2504,4 +2578,19 @@ function regionCheck(cb,reg,A,p){
   }
+  /* SBCB (2026-12-24): a region shorter than L_b lies inside an unbraced segment that runs past the inflection point, which is not a
+     brace point; Eq. F1-1 is written for that whole segment. C_b is therefore also taken over segments of length L_b that contain
+     the region (between the supports on either side, or the beam end), and the lower C_b is used. Before: the region alone. */
+  if(regLen<LbFt-1e-6&&!worst.cap.blocked){
+    const sup=A.nX.filter((x,j)=>S.geom.nodes[j].t!=='free'),cuts=[reg.x1].concat(sup.filter(x=>x>reg.x1+1e-6&&x<reg.x2-1e-6),[reg.x2]);
+    let m=null;
+    for(let i=0;i<cuts.length-1;i++){
+      const p1=cuts[i],p2=cuts[i+1],a0=Math.max(0,...sup.filter(x=>x<=p1+1e-6)),b0=Math.min(A.L,...sup.filter(x=>x>=p2-1e-6)),w=Math.min(LbFt,b0-a0);
+      if(w<=p2-p1+1e-6)continue;
+      const lo=Math.max(a0,p2-w),hi=Math.max(lo,Math.min(p1,b0-w)),st=hi-lo>1e-6?16:0;
+      for(let k2=0;k2<=st;k2++){const a=lo+(st?(hi-lo)*k2/st:0),b=a+w,q=cbQuarter(cb,a,b,crit),Cb=touchesFreeEnd(a,b,A)?1:q.Cb;if(!m||Cb<m.Cb)m={a,b,q,Cb};}
+    }
+    if(m&&m.Cb<worst.Cb-1e-9){const cap=flexFor(p,'x',Lb,m.Cb),phiMn=cap.blocked?1e-9:cap.phiMn/12;
+      worst={a:m.a,b:m.b,q:Object.assign({},m.q,{Mreg:worst.q.Mmax}),Cb:m.Cb,cap,phiMn,dcr:worst.q.Mmax/phiMn,seg:true};}
+  }
   out.Cb=worst.Cb;out.win=worst;out.cap=worst.cap;
-  out.phiMn=worst.phiMn;out.Mu=worst.q.Mmax;out.dcr=worst.dcr;
+  out.phiMn=worst.phiMn;out.Mu=worst.q.Mreg!=null?worst.q.Mreg:worst.q.Mmax;out.dcr=worst.dcr;
   if(worst.cap.blocked)out.blocked=worst.cap.blocked;
@@ -2582,4 +2671,6 @@ function designAll(A){
   D.Lcx=(dsn.Lcx!=null?dsn.Lcx:Ltot)*(dsn.Kx||1)*12;
-  D.Lcy=(dsn.Lcy!=null?dsn.Lcy:(D.LbTop||longestSpan()))*(dsn.Ky||1)*12;
-  D.Lcz=(dsn.Lcz!=null?dsn.Lcz:(D.LbTop||longestSpan()))*(dsn.Kz||1)*12;
+  /* SBLC (2026-12-24): blank L_cy, L_cz = the longest span. The unbraced length of one flange (L_b,top) is not used: a brace on one
+     flange need not stop minor-axis buckling of the whole section or its twist (\u00A7E3, \u00A7E4). Before: L_b,top where one was entered. */
+  D.Lcy=(dsn.Lcy!=null?dsn.Lcy:longestSpan())*(dsn.Ky||1)*12;
+  D.Lcz=(dsn.Lcz!=null?dsn.Lcz:longestSpan())*(dsn.Kz||1)*12;
   D.comp=(D.Lcx>0&&D.Lcy>0)?compStrength(p,D.Lcx,D.Lcy,D.Lcz):null;
@@ -2611,2 +2702,6 @@ function designAll(A){
     D.j10={locs,lbSup:dsn.lbSup,lbPt:dsn.lbPt};
+    /* SBWB: point loads over a support (bearing lengths overlap, or within 1/2 in) form a pair with the reaction */
+    const near=Math.max(0.5,((+dsn.lbSup||0)+(+dsn.lbPt||0))/2)/12;
+    D.j10.pairs=[];locs.filter(l=>l.kind==='support').forEach(sp2=>{const q=locs.filter(l=>l.kind==='load'&&Math.abs(l.x-sp2.x)<=near+1e-9);
+      if(q.length)D.j10.pairs.push({label:sp2.label,node:sp2.node,loads:q.flatMap(l=>l.loads),w:j10WCB(p,sp2.endDist)});});
   }
@@ -2711,2 +2806,5 @@ function designAll(A){
     }
+    if(D.j10&&D.j10.pairs.length)C.wcb=D.j10.pairs.map(q=>{   /* SBWB */
+      const Rr=cb.R[q.node].v,P=q.loads.reduce((s2,l)=>s2+(cb.f[l.lc]||0)*(l.mag||0),0),dem=Math.min(Rr,P);
+      return dem>1e-9?{label:q.label,R:Rr,P,dem,w:q.w,dcr:dem/(q.w.phi*q.w.Rn)}:null;}).filter(Boolean);
     /* SBHK: the force at each HSS location, as J10 (support: reaction up = compressive; point loads: factored sum, down = compressive) */
@@ -2781,3 +2879,3 @@ function buildDesignChecks(D,A){
     detail:D.perCombo.some(c=>c.man.Tu)?'T\u1D64 entered but no torsional case defined \u2014 enable open-section torsion':'no T\u1D64 entered',
-    tab:'tabTors'});
+    tab:'tabTors',review:D.perCombo.some(c=>c.man.Tu),key:'tu'});
   const iGov=gv(c=>({d:c.inter.value,c}));
@@ -2834,2 +2932,5 @@ function buildDesignChecks(D,A){
       dem:bGov.r.demT,cap:bGov.r.flb.phi*bGov.r.flb.Rn,unit:'kip',capSym:'\u03C6R\u2099'});
+    const wGv=gv(c=>{let m=null;(c.wcb||[]).forEach(r=>{if(!m||r.dcr>m.d)m={d:r.dcr,c,r};});return m;});   /* SBWB */
+    if(wGv)D.checks.push({label:'Web compression buckling',ref:'J10.5',dcr:wGv.d,combo:wGv.c.name,detail:wGv.r.label+', point load over the support',tab:'tabJ10',
+      dem:wGv.r.dem,cap:wGv.r.w.phi*wGv.r.w.Rn,unit:'kip',capSym:'\u03C6R\u2099'});
   }else if(D.hssK)sbHssKCheck(D);   /* SBHK */
@@ -2847,2 +2948,13 @@ function buildDesignChecks(D,A){
   }
+  /* SBSP: composite action switched on with an input missing is a failing line, not a silent return to the bare steel section */
+  if(A&&A.comp&&A.comp.blocked)D.checks.push({label:'Composite section',ref:'Ch. I',fail:true,dcr:Infinity,combo:'input needed',detail:A.comp.blocked,tab:'tabMx'});
+  if(A&&A.comp&&!A.comp.blocked){
+    A.compPt=compPointStuds(A,D);const q=A.compPt;   /* SBPL */
+    if(q)D.checks.push({label:'Studs at concentrated loads',ref:'I8.2c',dcr:q.dcr,combo:q.name,dem:q.M,cap:q.phi,unit:'kip\u00B7ft',capSym:'\u03C6M\u2099',tab:'tabMx',
+      detail:q.nm+' at x = '+fmt(q.x,2)+' ft, studs spread evenly'});
+    const its=compositeDetailing(D.p,compEffCfg(),A.comp),ng=its.filter(i=>!i.ok),it=ng.reduce((m,i)=>!m||i.ratio>m.ratio?i:m,null);   /* SBDT */
+    /* all met: PASS without a ratio (a limit just met, as a 3 in rib, would read as D/C 1.000 and hide the governing strength check) */
+    D.checks.push(it?{label:'Composite detailing',ref:it.clause.replace(/\u00A7/g,''),dcr:it.ratio,combo:'\u2014',detail:it.item+': '+it.val+', limit '+it.req+(ng.length>1?' (and '+(ng.length-1)+' more)':''),tab:'tabMx'}:
+      {label:'Composite detailing',ref:'I1.3, I3.2c, I8',dcr:null,combo:'\u2014',detail:'all '+its.length+' requirements met',tab:'tabMx'});
+  }
   if(A&&A.comp&&!A.comp.blocked&&A.constr&&!A.constr.blocked){
@@ -2852,2 +2964,4 @@ function buildDesignChecks(D,A){
         dem:cs.Mu,cap:cs.phiMn,unit:'kip\u00B7ft',capSym:'\u03C6M\u2099',tab:'tabMx'});
+      D.checks.push({label:'Pre-composite shear',ref:cs.shRoute,dcr:cs.dcrV,combo:'1.2D+1.6L construction',
+        dem:cs.Vu,cap:cs.phiVn,unit:'kip',capSym:'\u03C6V\u2099',tab:'tabMx'});
       D.checks.push({label:'Pre-composite deflection',ref:'DG 3',dcr:cs.dcrPre,combo:'concrete + self wt',
@@ -2863,3 +2977,54 @@ function buildDesignChecks(D,A){
   if(blockedRegions)D.warns.push('One or more flexural routes are blocked \u2014 see the Flexure tab.');
-}
+  if(!SB_PAT)sbReview(D,A);
+}
+/* SBRV (2026-12-24): status REVIEW. A condition the tool sees but cannot check by itself is one line of the check list with the status
+   REVIEW: not a pass, not a ratio. The engineer ticks it on the Summary once it is dealt with; the tick is kept with the text of the
+   line (new optional field S.design.rv = {key: text}), so the line comes back when its numbers change. */
+function sbReview(D,A){
+  const add=(key,label,ref,detail,tab)=>D.checks.push({na:true,review:true,key,label,ref,detail,tab:tab||'tabSummary'});
+  const act=isMember()?[]:S.loads.filter(l=>!l.off&&(l.type==='trap'?(l.sm||l.em):l.mag)),dsn=S.design||{};
+  const cs=A&&A.constr&&!A.constr.blocked?A.constr:null;
+  if(cs&&!isMember()){
+    /* dead load on the beam against the slab, deck, self weight and superimposed dead of the composite inputs */
+    const sp=S.geom.spans,Lt=totalL();
+    const W=act.filter(l=>sbDeadCase(l.lc)).reduce((t,l)=>{
+      const L=l.allSpans&&l.type==='uniform'?Lt:(sp[Math.min(l.si||0,sp.length-1)]||{}).L||0;
+      return t+(l.type==='uniform'?l.mag*L:l.type==='trap'?((+l.sm||0)+(+l.em||0))/2*Math.max(0,((l.ex||L)-(l.sx||0))):l.type==='point'?l.mag:0);},0)/(Lt||1);
+    const need=cs.wDpre+cs.wSuper;
+    if(W<0.98*need)add('slabDL','Slab weight in the Dead loads','B2',
+      'the Dead loads on the beam average '+fmt(W,3)+' kip/ft; the slab, deck, beam and superimposed dead of the composite inputs weigh '+fmt(need,3)+' kip/ft. The final strength checks do not carry the difference: tick \u201CAdd the slab and deck weight to the Dead case\u201D (Composite section) or enter it as a Dead load','tabDerive');
+  }
+  if(cs&&isMember()){
+    const M0=1.2*cs.wDpre*cs.L*cs.L/8,Mx=Math.max(0,...S.member.rows.map(r=>+r.Mux||0));
+    if(Mx>0&&Mx<0.98*M0)add('slabDL','Slab weight in the entered moment','B2','the largest M\u1D64\u2093 entered is '+fmt(Mx,1)+' kip\u00B7ft; the slab, deck and beam alone give 1.2wL\u00B2/8 = '+fmt(M0,1)+' kip\u00B7ft on a simple span of '+fmt(cs.L,1)+' ft. Check that the entered moments include them','tabMx');
+  }
+  if(!isMember()){
+    const nd=S.geom.nodes,free=nd[0].t==='free'||nd[nd.length-1].t==='free';
+    const kx=(dsn.Kx||1)===1&&dsn.Lcx==null,ky=(dsn.Ky||1)===1&&dsn.Lcy==null;
+    if(free&&(kx||ky)&&D.perCombo.some(c=>(+c.man.Pu||0)>0))add('cantK','Effective length with a free end','E2, App. 7',
+      'the member has a free end and is in compression with '+[kx?'K\u2093 = 1.0':'',ky?'K\u1D67 = 1.0':''].filter(Boolean).join(' and ')+' and no effective length entered. A column fixed at one end and free at the other has K = 2.0 in theory and 2.1 recommended (Commentary Table C-A-7.1)','tabComp');
+    if(D.j10&&(D.j10.lbSup>0)!==(D.j10.lbPt>0)){
+      const kind=D.j10.lbSup>0?'load':'support',m=D.j10.locs.filter((l,i)=>l.kind===kind&&D.perCombo.some(c=>c.j10&&c.j10[i]&&c.j10[i].dem!=null));
+      if(m.length)add('j10lb','Bearing length missing','J10.2, J10.3','no bearing length is entered for the '+(kind==='load'?'point loads':'supports')+' ('+m.map(l=>l.label.replace(/^support /,'support ')).join('; ')+'): web local yielding and crippling are not checked there','tabJ10');
+    }
+    const rows=S.svc.filter(c=>svcOn(c)&&c.den>0),noRow=S.cases.filter(cs2=>!sbDeadCase(cs2.id)&&act.some(l=>l.lc===cs2.id)&&!rows.some(c=>c.f&&c.f[cs2.id]));
+    if(noRow.length)add('svcRow','Deflection under '+noRow.map(c=>c.id).join(', '),'L3','the beam carries '+noRow.map(c=>c.id+' ('+(c.name||c.id)+')').join(', ')+' load, and no service combination with a limit contains '+(noRow.length>1?'these cases':'this case')+'. Add one under Loads, Service combinations','tabService');
+    const one=S.cases.filter(cs2=>sbCaseIs(cs2.id,/^(WL|W|EL|E|EQ|EH)$/i,/\b(wind|seismic|earthquake)\b/i)&&act.some(l=>l.lc===cs2.id)).filter(cs2=>{
+      const f=S.combos.filter(c=>c.on!==false).map(c=>+((c.f||{})[cs2.id])||0).filter(v=>v);return f.length&&(f.every(v=>v>0)||f.every(v=>v<0));});
+    if(one.length)add('rev','Reversal of '+one.map(c=>c.id).join(', '),'ASCE 7-16 \u00A72.3.1','the combinations use '+one.map(c=>c.id).join(', ')+' with one sign only. Where the load can act the other way (uplift, suction), add the combinations with the opposite sign, for example 0.9DL \u2212 1.0WL','tabAnalysis');
+  }
+  if(D.torOpen&&!D.torOpen.blocked&&!(D.p._fam==='HSSR'||D.p._fam==='HSSP')&&D.perCombo.some(c=>c.man.Tu))add('tuCase','T\u1D64 of the combinations','H3.3',
+    'T\u1D64 is also entered in the table of other demands ('+D.perCombo.filter(c=>c.man.Tu).map(c=>c.name).join(', ')+'). An open section is checked for the torque of the torsion case only; that T\u1D64 is not added','tabTors');
+  /* ticked by the engineer */
+  const rv=dsn.rv||{};
+  D.checks.forEach(c=>{if(c.review&&c.key&&rv[c.key]===c.detail){c.review=false;c.reviewed=true;}});
+  /* the bracing that the flexure checks rest on (statement, not a check) */
+  D.info=[];
+  const cont=isMember()?!!S.member.cont:!!S.bracing.topCont,Lr=isMember()?(memberSpan().v||0):longestSpan();
+  if(cont&&Lr>0&&D.capTop&&!D.capTop.blocked){
+    const c0=flexFor(D.p,'x',Lr*12,1);
+    if(!c0.blocked&&c0.phiMn<D.capTop.phiMn*0.999)D.info.push('The '+(isMember()?'compression':'top')+' flange is taken as <b>continuously braced</b> (Lateral Bracing): lateral-torsional buckling does not reduce the strength '+(isMember()?'':'where M > 0 ')+'(L\u1D47 = 0, \u03C6M\u2099 = '+fmt(D.capTop.phiMn/12,1)+' kip\u00B7ft). Without that bracing, with L\u1D47 = '+fmt(Lr,1)+' ft and C\u1D47 = 1.0, \u03C6M\u2099 = <b>'+fmt(c0.phiMn/12,1)+' kip\u00B7ft</b>.');
+  }
+}
+function sbRvCount(){return((AN&&AN.design&&AN.design.checks)||[]).filter(c=>c.review).length;}
 /* =====================================================================
@@ -3213,3 +3378,3 @@ function comboTable(list,isSvc){
     const tr=el('tr');
-    const tdOn=el('td');tdOn.appendChild(chkInput(()=>c.on!==false,v=>{c.on=v;},(isSvc?'sv':'cb')+'on'+i));tr.appendChild(tdOn);
+    const tdOn=el('td');tdOn.appendChild(chkInput(()=>isSvc?svcOn(c):c.on!==false,v=>{c.on=v;if(isSvc)c.set=true;},(isSvc?'sv':'cb')+'on'+i));tr.appendChild(tdOn);
     S.cases.forEach(cs=>{
@@ -3244,3 +3409,3 @@ function loadTable(){
     const tdN=el('td');tdN.style.textAlign='left';
-    tdN.innerHTML=(ld.nm||'')+(locked?'<span class="genBadge">'+(ld.gen.src==='sw'?'auto SW':'trib')+'</span>':'')+(ld.bx?'<span class="genBadge" title="Imported building load (hand-off); see the Load Derivation tab">imported</span>':'');
+    tdN.innerHTML=(ld.nm||'')+(locked?'<span class="genBadge">'+(ld.gen.src==='sw'?'auto SW':ld.gen.src==='slab'?'slab':'trib')+'</span>':'')+(ld.bx?'<span class="genBadge" title="Imported building load (hand-off); see the Load Derivation tab">imported</span>':'');
     tr.appendChild(tdN);
@@ -3702,3 +3867,4 @@ function buildDeriveTab(pg){
   if(typeof bxDeriveBuilding==='function')bxDeriveBuilding(pg);   /* imported building loads (HANDOFF.md §4.7) */
-  if(!S.trib.on&&!S.trib.sw){
+  const slabL=S.loads.find(l=>l.gen&&l.gen.src==='slab');   /* SBSL */
+  if(!S.trib.on&&!S.trib.sw&&!slabL){
     pg.appendChild(el('div','note','The tributary generator and auto self-weight are both off; all loads are entered directly. Nothing to derive.'));
@@ -3734,2 +3900,10 @@ function buildDeriveTab(pg){
   },pg);
+  if(slabL)mkSection('dvSlab','Slab and Deck Weight \u2192 Dead Case',body=>{const q=slabL.gen.q,c=compCfg(),k=constrCfg();
+    body.appendChild(eqBlock({title:'Slab and deck weight on the tributary width',lines:[
+      'w_{slab}=\\tfrac{t_{eq}}{12}\\,\\tfrac{w_c}{1000}\\,b_{trib}=\\tfrac{'+fmt(q.tEq,3)+'}{12}\\times\\tfrac{'+fmt(c.wc||145,0)+'}{1000}\\times '+fmt(q.trib,2)+'='+fmt(q.wSlab,4)+'\\ \\text{kip/ft}',
+      'w_{deck}=\\tfrac{'+fmt(k.deckPsf||0,1)+'}{1000}\\times '+fmt(q.trib,2)+'='+fmt(q.wDeck,4)+'\\ \\text{kip/ft}',
+      'w_{slab}+w_{deck}=\\mathbf{'+fmt(slabL.mag,4)+'}\\ \\text{kip/ft}'],
+      vars:[['t_{eq}',fmt(q.tEq,3)+' in','slab above the deck + the counted part of the ribs + haunch'],['b_{trib}',fmt(q.trib,2)+' ft','construction tributary width']]}));
+    body.appendChild(el('div','note','Added to the Dead case because \u201CAdd the slab and deck weight to the Dead case\u201D is ticked. The tributary generator\u2019s DL pressure must not include the slab as well.'));
+  },pg);
   mkSection('dvFact','Factored Line Loads per Combination',body=>{
@@ -3831,2 +4005,11 @@ function buildAnalysisTab(pg){
   },pg);
+  if(AN.pattern)mkSection('anPat','Pattern Live Load',body=>{   /* SBPT */
+    const P=AN.pattern;
+    body.appendChild(el('div','note sbNL',sbNL('Partial live loading (ASCE 7-16 \u00A74.3.3).',[['Patterns:',P.sets.map(sbSpansTxt).join('; ')+'.'],['Moved:','the live and roof live loads only; dead, snow and wind loads stay on every span they are entered on.'],['Table:','the largest D/C of each check over the patterns; the other tabs work the loads as entered.'],['To see a pattern worked:','enter the live load per span and switch off the spans that are not listed.']])));
+    const t=el('table','tbl'),h=el('tr');['Check','D/C as entered','D/C with patterns','Live load on','Combination'].forEach(x=>h.appendChild(el('th',null,x)));t.appendChild(h);
+    P.list.forEach(q=>{const tr=el('tr');
+      [q.label,q.base?fmt(q.base.dcr,3):'\u2014',(q.c.dcr>1.0001?'<b style="color:var(--fail)">'+fmt(q.c.dcr,3)+'</b>':fmt(q.c.dcr,3)),sbSpansTxt(q.set),q.c.combo||'\u2014'].forEach((v,i)=>tr.appendChild(el('td',i===0||i>2?'lft':null,''+v)));
+      if(q===P.worst)tr.className='gov';t.appendChild(tr);});
+    body.appendChild(t);
+  },pg);
 }
@@ -4217,3 +4400,3 @@ function extraInputSections(P){
     body.appendChild(el('div','hint','Calculated mode slides a window of length L\u1D47 through each moment region, evaluates C\u1D47 from the quarter-point moments (Eq. F1-1), and keeps the worst-DCR window \u2014 valid for any real brace layout of that spacing.'));
-    body.appendChild(el('div','hint','<b>Compression effective lengths</b> (blank \u2192 defaults: L\u1D9C\u2093 = full length; L\u1D9C\u1D67, L\u1D9C\u1DBB = top-flange bracing / longest span):'));
+    body.appendChild(el('div','hint','<b>Compression effective lengths</b> (blank \u2192 defaults: L\u1D9C\u2093 = full length; L\u1D9C\u1D67, L\u1D9C\u1DBB = longest span):'));
     const g=el('div');g.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:2px 8px';
@@ -4513,3 +4696,3 @@ function buildFlexTab(pg){
           const q=g.win.q;
-          body.appendChild(eqBlock({title:'Worst window ['+fmt(g.win.a,2)+', '+fmt(g.win.b,2)+'] ft \u2014 C\u1D47',ref:'Eq. F1-1',
+          body.appendChild(eqBlock({title:(g.win.seg?'Unbraced segment that contains the region [':'Worst window [')+fmt(g.win.a,2)+', '+fmt(g.win.b,2)+'] ft \u2014 C\u1D47',ref:'Eq. F1-1',
             lines:['C_b=\\tfrac{12.5M_{max}}{2.5M_{max}+3M_A+4M_B+3M_C}=\\tfrac{12.5('+fmt(q.Mmax,1)+')}{2.5('+fmt(q.Mmax,1)+')+3('+fmt(q.MA,1)+')+4('+fmt(q.MB,1)+')+3('+fmt(q.MC,1)+')}=\\mathbf{'+fmt(g.Cb,2)+'}'],
@@ -4916,3 +5099,3 @@ manPart('p0','0. Read This First',[
 '<b>No composite action.</b> Bare-steel stiffness only. (Groundwork for staged/composite EI exists internally but is inactive.)',
-'<b>No moving/pattern load automation.</b> Live load is applied where you put it. For continuous beams, pattern (skip) loading governs positive moments and must currently be built by the user as separate cases/combinations \u2014 see \u00A70.3.',
+'<b>No moving loads.</b> Live load is applied where you put it. With two spans or more the strength and deflection checks are run again with the live load on alternate and on adjacent spans (Pattern live load, \u00A70.3).',
 '<b>No unbalanced snow, drift, partial or sliding snow generation</b> \u2014 pressures you enter are applied as given.',
@@ -4926,4 +5109,4 @@ manPart('p0','0. Read This First',[
 {p:'The load generator treats the deck as simply supported strips delivering p\u00D7TW to this beam. Where the deck is structurally continuous over this beam, the true delivered reaction can exceed p\u00D7TW (up to ~25% for two equal continuous deck spans). This is the near-universal office convention, but it is a modeling choice, disclosed here.'},
-{h3:'Pattern live load is the user\u2019s responsibility'},
-{p:'Uniform live load on all spans simultaneously under-predicts both peak positive span moments (alternate-span pattern governs) and peak support moments (adjacent-span pattern governs) in continuous beams. Create additional live cases (e.g. LL1, LL2 on alternating spans) and combinations if pattern effects matter for your configuration.'},
+{h3:'Pattern live load'},
+{p:'Uniform live load on all spans simultaneously under-predicts both peak positive span moments (alternate-span pattern governs) and peak support moments (adjacent-span pattern governs) in continuous beams. For two spans or more the tool therefore repeats every strength and deflection check with the live (and roof live) load on alternate spans, and on the two spans next to each interior support plus alternate spans beyond (ASCE 7-16 \u00A74.3.3). The largest D/C is the check \u201CPattern live load\u201D; the table is on the Analysis tab. The diagrams and the other tabs show the loads as entered. Partial loading within one span is not generated.'},
 {h3:'Deflection integration'},
@@ -5165,3 +5348,3 @@ MANUAL.p0.blocks=[
 '<b>No block shear or connection checks.</b> Axial tension (P\u1D64 < 0) is checked for \u00A7D2 yielding and rupture and in the \u00A7H1.2 interaction; block shear (\u00A7J4.3) and the end connection are not.',
-'<b>No moving/pattern load automation, unbalanced snow generation, support settlement, springs, haunches, vibration, ponding, fatigue, or fire checks.</b> Pattern live load on continuous beams remains the user\u2019s responsibility (\u00A70.3).',
+'<b>No moving loads, unbalanced or pattern snow generation, support settlement, springs, haunches, vibration, ponding, fatigue, or fire checks.</b> Pattern live load on continuous beams is run by the tool (\u00A70.3).',
 '<b>No noncompact/slender-element channels, slender-web HSS in flexure, or round sections beyond D/t = 0.45E/F\u1D67</b> \u2014 each raises an explicit block.'
@@ -5170,3 +5353,3 @@ MANUAL.p0.blocks=[
 {h3:'Bracing model'},
-{p:'Bracing is entered as unbraced lengths, not brace coordinates. The engine splits each combination\u2019s moment diagram into sign regions, assigns the compression flange (top for M > 0, bottom for M < 0), and applies the corresponding L\u1D47. Inflection points are never treated as brace points; the default bottom-flange L\u1D47 is the longest span (support-to-support). In calculated-C\u1D47 mode, a window of length L\u1D47 slides through each region and the worst-DCR window governs \u2014 valid for any physical brace layout at that spacing, and never less conservative than a stated brace layout would allow. Regions touching a free (cantilever) end force C\u1D47 = 1.'},
+{p:'Bracing is entered as unbraced lengths, not brace coordinates. The engine splits each combination\u2019s moment diagram into sign regions, assigns the compression flange (top for M > 0, bottom for M < 0), and applies the corresponding L\u1D47. Inflection points are never treated as brace points; the default bottom-flange L\u1D47 is the longest span (support-to-support). In calculated-C\u1D47 mode, a window of length L\u1D47 slides through each region and the worst-DCR window governs. A region shorter than L\u1D47 lies inside an unbraced segment that runs past the inflection point, so C\u1D47 is also taken over segments of length L\u1D47 that contain the region, between supports, and the lower C\u1D47 is used (Eq. F1-1 is written for the segment between brace points). Regions touching a free (cantilever) end force C\u1D47 = 1.'},
 {h3:'One-way tributary model'},
@@ -5174,3 +5357,3 @@ MANUAL.p0.blocks=[
 {h3:'Pattern live load'},
-{p:'Uniform live load on all spans under-predicts both peak positive moments (alternate-span pattern) and support moments (adjacent-span pattern) in continuous beams. Build additional live cases and combinations when pattern effects matter.'},
+{p:'Uniform live load on all spans under-predicts both peak positive moments (alternate-span pattern) and support moments (adjacent-span pattern) in continuous beams; the tool runs both (\u201CPattern live load\u201D, Analysis tab).'},
 {h3:'Euler-Bernoulli bending; deflection integration'},
@@ -5219,6 +5402,8 @@ manPart('pS','V-b. Strength Methodology',[
 {h:'Composite beams (Chapter I)'},
-{p:'Ticking <i>Composite beam (Ch. I)</i> designs the section compositely for <b>positive moment</b>. The effective slab width follows \u00A7I3.1a (least of L/8, half the beam spacing, and the distance to the slab edge, taken each side); the concrete area within that width counts the solid slab above the deck plus a stated fraction of the ribs (0.50 perpendicular, 1.00 parallel by default, both editable).'},
-{p:'The compressive force is the least of concrete crushing (0.85f\u2032\u1D9CA\u1D9C), steel yielding (A\u209bF\u1D67), and the horizontal shear transferred by the studs \u2014 entered either as a composite percentage or as a stud count with Q\u2099 computed from Eq. I8-1 with the R\u1D4D and R\u209a factors of \u00A7I8.2a. Flexural strength uses the plastic stress distribution of \u00A7I3.2a(1) (Commentary Eq. C-I3-10), with the plastic neutral axis located in the slab, the flange or the web as the force balance requires. The lower-bound moment of inertia I\u1D38\u1D2E for post-composite deflection follows Manual Part 3.'},
-{p:'\u00A7I3.2a(1) is available only where h/t\u02B7 \u2264 3.76\u221A(E/F\u1D67); a section that fails that limit is blocked rather than switched silently to the elastic distribution of \u00A7I3.2a(2), which is not implemented.'},
-{warn:'<b>Not checked in the composite module:</b> construction-stage strength and deflection on the bare steel section (unshored erection \u2014 switch composite off to check it), camber, stud detailing and spacing limits (\u00A7I8.2d), deck attachment (\u00A7I3.2c), negative-moment composite action with slab reinforcement (\u00A7I3.2b), concrete breakout, and ponding. Shear is always carried by the steel section alone and is checked on the V\u2093 tab.'},
+{p:'Ticking <i>Composite beam (Ch. I)</i> designs the section compositely for <b>positive moment</b>. The effective slab width follows \u00A7I3.1a (least of L/8, half the beam spacing, and the distance to the slab edge, taken each side); the concrete area within that width counts the solid slab above the deck plus a stated fraction of the ribs (0.50 perpendicular, 1.00 parallel by default, both editable). The beam spacing, or the distance to the slab edge, is required on each side: without it composite action is reported as a failing line. In a beam of several spans each positive-moment region uses b\u2091\u1DA0\u1DA0 of its own span, and the loads after the pour deflect I\u209C = 0.6I\u1D38\u1D2E + 0.4I\u2093 (Commentary Eq. C-I3-5).'},
+{p:'<b>Slab weight.</b> The construction stage computes the slab and deck weight; the strength combinations carry it only when it is in the Dead loads. Tick <i>Add the slab and deck weight to the Dead case</i>, or enter it. The Summary shows a REVIEW line while the Dead loads are smaller than the slab, deck, beam and superimposed dead of the composite inputs.'},
+{p:'<b>Studs at concentrated loads (\u00A7I8.2c).</b> With the studs spread evenly between zero and maximum moment, the share up to a point load must develop M\u1D64 at that load.'},
+{p:'The compressive force is the least of concrete crushing (0.85f\u2032\u1D9CA\u1D9C), steel yielding (A\u209bF\u1D67), and the horizontal shear transferred by the studs \u2014 entered either as a composite percentage or as a stud count with Q\u2099 computed from Eq. I8-1 with the R\u1D4D and R\u209a factors of \u00A7I8.2a. Flexural strength uses the plastic stress distribution of \u00A7I3.2a(a) (Commentary Eq. C-I3-10), with the plastic neutral axis located in the slab, the flange or the web as the force balance requires. The lower-bound moment of inertia I\u1D38\u1D2E for post-composite deflection follows Manual Part 3.'},
+{p:'\u00A7I3.2a(a) is available only where h/t\u02B7 \u2264 3.76\u221A(E/F\u1D67); a section that fails that limit is blocked rather than switched silently to the elastic distribution of \u00A7I3.2a(b), which is not implemented.'},
+{warn:'<b>Not checked in the composite module:</b> transverse stud spacing and edge distance (\u00A7I8.2d), deck attachment (\u00A7I3.2c), creep and shrinkage, negative-moment composite action with slab reinforcement (\u00A7I3.2b), concrete breakout, and ponding. Shear is always carried by the steel section alone and is checked on the V\u2093 tab.'},
 {h3:'Slab geometry'},
@@ -5234,3 +5419,3 @@ manPart('pS','V-b. Strength Methodology',[
 {p:'For <b>unshored</b> erection the bare steel section carries the wet concrete, and this frequently sizes the beam rather than the composite check. The stage loads are derived from the tributary width and the slab geometry (solid concrete plus the counted rib fraction plus haunch, at the stated unit weight), the deck weight and the beam self weight, with a construction live load defaulting to 25 psf per ASCE/SEI 37. The bare steel section is then checked for 1.2D + 1.6L flexure and shear at a stated construction unbraced length, and for deflection against the Design Guide 3 recommendation of the lesser of L/360 and 1 in, net of camber.'},
-{p:'A <b>simple span</b> is assumed for the construction-stage moments, shears and deflections, and this is stated in the output. The construction unbraced length defaults to the full span, which is conservative: attached deck normally braces the compression flange, and a shorter L\u1D47 must be stated deliberately rather than assumed. Ticking <i>shored</i> omits the pre-composite strength rows and says why, since the shores carry the wet concrete and the whole dead load then acts on the composite section.'},
+{p:'A <b>simple span</b> is assumed for the construction-stage moments, shears and deflections, and this is stated in the output. The construction unbraced length defaults to the full span, which is conservative: attached deck normally braces the compression flange, and a shorter L\u1D47 must be stated deliberately rather than assumed. Ticking <i>shored</i> omits the pre-composite strength rows and says why, since the shores carry the wet concrete and the whole dead load then acts on the composite section; the total deflection includes it on I\u1D38\u1D2E, less the camber.'},
 {p:'Loads applied after the concrete cures deflect on the lower-bound I\u1D38\u1D2E, not the bare I\u2093. The total-deflection row adds the residual pre-composite deflection net of camber, because that residual is locked into the finished floor; the composite rows are shown separately for limits intended to cover only post-pour loads.'},
@@ -5286,3 +5471,3 @@ MANUAL.p2.blocks.push(
 ['C\u1D47 basis','\u2014','1.0 (conservative default) or calculated worst-window per Eq. F1-1'],
-['L\u1D9C\u2093, L\u1D9C\u1D67, L\u1D9C\u1DBB / K\u2093, K\u1D67, K\u1DBB','ft / \u2014','Compression effective lengths; blanks default to full length (x) and top-flange bracing or longest span (y, z)'],
+['L\u1D9C\u2093, L\u1D9C\u1D67, L\u1D9C\u1DBB / K\u2093, K\u1D67, K\u1DBB','ft / \u2014','Compression effective lengths; blanks default to the full length (x) and the longest span (y, z), in member check mode to the member span; the bracing of one flange is not used'],
 ['l\u1D47 at supports / point loads','in','Bearing lengths for J10; blank \u2192 explicit N/A'],
@@ -5474,3 +5659,8 @@ function sbdChkTarget(ch){
   const pc=pfx=>C?[tab,pfx+C.id,(isMember()?'Case ':'Combination ')+C.name]:null;
-  if(L==='Pre-composite flexure')return['tabMx','cpConstr','Pre-Composite Strength \u2014 Bare Steel Section'];
+  if(L==='Pattern live load')return['tabAnalysis','anPat','Pattern Live Load'];
+  if(L==='Studs at concentrated loads')return['tabMx','cpPt','Studs at Concentrated Loads'];
+  if(L==='Composite detailing')return['tabMx','cpDet','Deck and Anchor Requirements'];
+  if(L==='Composite section')return null;
+  if(L==='Web compression buckling')return['tabJ10','j1More','Web Compression Buckling (\u00A7J10.5)'];
+  if(L==='Pre-composite flexure'||L==='Pre-composite shear')return['tabMx','cpConstr','Pre-Composite Strength \u2014 Bare Steel Section'];
   if(L==='Pre-composite deflection'||/^Composite .*deflection$/.test(L))return['tabService','cpDefl','Composite and Construction-Stage Deflections'];
@@ -5662,5 +5852,6 @@ function memberDesignAll(A){
   const dsn=S.design||{};
-  D.Lcx=(dsn.Lcx!=null?dsn.Lcx:Lb)*(dsn.Kx||1)*12;
-  D.Lcy=(dsn.Lcy!=null?dsn.Lcy:Lb)*(dsn.Ky||1)*12;
-  D.Lcz=(dsn.Lcz!=null?dsn.Lcz:Lb)*(dsn.Kz||1)*12;
+  const Lcd=memberSpan().v||Lb;   /* SBLC (2026-12-24): blank = the member span L (its fallback is L_b); before: L_b */
+  D.Lcx=(dsn.Lcx!=null?dsn.Lcx:Lcd)*(dsn.Kx||1)*12;
+  D.Lcy=(dsn.Lcy!=null?dsn.Lcy:Lcd)*(dsn.Ky||1)*12;
+  D.Lcz=(dsn.Lcz!=null?dsn.Lcz:Lcd)*(dsn.Kz||1)*12;
   if(anyPu&&!(D.Lcx>0&&D.Lcy>0))
@@ -5704,3 +5895,3 @@ function memberDesignAll(A){
     const cap=D.capTop;
-    const reg={x1:null,x2:null,tag:C.name,sign:1,flange:'compression',LbFt:Lb,mode:'unity',Cb,
+    const reg={x1:null,x2:null,tag:C.name,sign:(r.Mux||0)<0?-1:1,flange:'compression',LbFt:Lb,mode:'unity',Cb,
       Mu:Math.abs(r.Mux||0)+dM,cap,phiMn:cap.blocked?0:cap.phiMn/12,
@@ -5723,3 +5914,3 @@ function memberDesignAll(A){
     if(D.torOpen&&!D.torOpen.blocked)
-      C.h33=h33Check(p,D.torOpen,{Pu:r.Pu||0,Mux:r.Mux||0,Muy:r.Muy||0,Vux:r.Vux||0,Vuy:r.Vuy||0});
+      C.h33=h33Check(p,D.torOpen,{Pu:r.Pu||0,Mux:Math.abs(r.Mux||0)+dM,Muy:r.Muy||0,Vux:Math.abs(r.Vux||0)+dV,Vuy:r.Vuy||0});   /* SBSW (2026-12-24): with the self-weight additions, as the flexure and shear checks (before: without) */
     if(r.Tu&&D.tors){
@@ -5734,7 +5925,11 @@ function memberDesignAll(A){
     else C.inter={eq:'H1-1b',value:rp/2+(rx+ry),terms:{P:rp,Mx:rx,My:ry}};
-    if(D.j10&&S.member.j10.R>0){
-      const lo=D.j10.locs[0];
-      C.j10=[{label:lo.label,x:null,dem:S.member.j10.R,lb:lo.lb,endDist:lo.endDist,
+    /* SBNG (2026-12-24): a negative R_u is checked with its size for web local yielding and crippling, and as a tensile force for
+       flange local bending (\u00A7J10.1). Before: no \u00A7J10 check at all, without a message. */
+    const Rj=+S.member.j10.R||0;
+    if(D.j10&&Rj!==0){
+      const lo=D.j10.locs[0],Ra=Math.abs(Rj);
+      C.j10=[{label:lo.label,x:null,dem:Ra,lb:lo.lb,endDist:lo.endDist,
         wly:lo.wly,wlc:lo.wlc,
-        dcrWLY:S.member.j10.R/(lo.wly.phi*lo.wly.Rn),dcrWLC:S.member.j10.R/(lo.wlc.phi*lo.wlc.Rn)}];
+        dcrWLY:Ra/(lo.wly.phi*lo.wly.Rn),dcrWLC:Ra/(lo.wlc.phi*lo.wlc.Rn)}];
+      if(Rj<0){const flb=j10FLB(p,lo.endDist);Object.assign(C.j10[0],{demT:Ra,flb,dcrFLB:Ra/(flb.phi*flb.Rn)});}
     }
@@ -5750,3 +5945,3 @@ function memberDesignAll(A){
     D.checks.push({label:'Deflection',ref:'L/'+dfr2.den,dcr:dfr2.dcr,combo:'service',tab:'tabSummary',
-      dem:dfr2.d,cap:dfr2.lim,unit:'in',capSym:'\u03B4_allow',detail:dfr2.cfgLab});
+      dem:Math.abs(dfr2.d),cap:dfr2.lim,unit:'in',capSym:'\u03B4_allow',detail:dfr2.cfgLab});
   else D.checks.push({label:'Deflection',ref:'serviceability',na:true,
@@ -5790,4 +5985,4 @@ function sbSumChecks(){
   if(D)D.checks.forEach(ch=>checks.push({ch,dcr:ch.na?null:ch.dcr,label:ch.label,ref:ch.ref,
-    status:ch.na?'na':(ch.dcr>1.0001?'fail':'pass'),
-    detail:ch.na?(ch.detail||'N/A'):('DCR '+fmt(ch.dcr,2)+(ch.combo?(' \u2014 '+ch.combo):'')),tab:ch.tab}));
+    status:ch.review?'warn':ch.na?'na':(ch.dcr>1.0001?'fail':'pass'),
+    detail:ch.na?(ch.detail||'N/A'):ch.dcr==null?'OK':('DCR '+fmt(ch.dcr,2)+(ch.combo?(' \u2014 '+ch.combo):'')),tab:ch.tab}));
   if(isMember()){
@@ -5802,2 +5997,17 @@ function sbSumChecks(){
 }
+/* SBRV: the REVIEW lines with their tick */
+function sbReviewCard(pg,D){
+  const L=((D&&D.checks)||[]).filter(c=>c.review||c.reviewed);if(!L.length)return;
+  mkSection('sumRv','Items to Review',body=>{
+    const n=L.filter(c=>c.review).length;
+    body.appendChild(el('div','note',(n?'<b>'+n+' item'+(n>1?'s':'')+' to review.</b> ':'All items are ticked as reviewed. ')+'The tool sees these conditions but does not check them, so they are not in the pass message above. Tick an item once it is dealt with; it comes back when its values change.'));
+    const t=el('table','tbl'),h=el('tr');['Item','What to look at','Status','Reviewed'].forEach(x=>h.appendChild(el('th',null,x)));t.appendChild(h);
+    L.forEach(c=>{const tr=el('tr');
+      tr.appendChild(el('td','lft','<b>'+c.label+'</b> ['+c.ref+']'));tr.appendChild(el('td','lft',c.detail.charAt(0).toUpperCase()+c.detail.slice(1)+'.'));
+      tr.appendChild(el('td',null,c.review?'<b style="color:var(--warn)">REVIEW</b>':'Reviewed'));
+      const td=el('td');td.appendChild(chkInput(()=>!!c.reviewed,v=>{const r=S.design.rv=S.design.rv||{};if(v)r[c.key]=c.detail;else delete r[c.key];},'rv_'+c.key));
+      tr.appendChild(td);t.appendChild(tr);});
+    body.appendChild(t);
+  },pg);
+}
 function buildSummaryTab(pg){
@@ -5813,3 +6023,3 @@ function buildSummaryTab(pg){
     chip.appendChild(el('span',null,c.label+' ['+c.ref+']'));
-    chip.appendChild(el('span','ratio',c.status==='na'?'N/A':c.detail));
+    chip.appendChild(el('span','ratio',c.status==='na'?'N/A':c.status==='warn'?'REVIEW':c.detail));
     chip.title=c.detail;
@@ -5823,2 +6033,3 @@ function buildSummaryTab(pg){
     'All implemented checks pass for '+(AN.sect?AN.sect.lbl:'')+'. N/A chips state why they do not run \u2014 nothing is silently skipped.'));
+  sbReviewCard(pg,D);
   AN.bracingNotes.forEach(n=>pg.appendChild(sbWarnEl(n)));
@@ -5827,2 +6038,3 @@ function buildSummaryTab(pg){
   if(D)D.warns.forEach(n=>pg.appendChild(sbWarnEl(n)));
+  if(D)(D.info||[]).forEach(n=>pg.appendChild(el('div','note',n)));
   mkSection('sumGov','Governing Results',body=>{
@@ -5834,3 +6046,3 @@ function buildSummaryTab(pg){
       const tr=el('tr');
-      const st=ch.na?'N/A':(ch.dcr>1.0001?'<b style="color:var(--fail)">FAIL</b>':'<b style="color:var(--pass)">PASS</b>');
+      const st=ch.review?'<b style="color:var(--warn)">REVIEW</b>':ch.na?(ch.reviewed?'N/A (reviewed)':'N/A'):(ch.dcr>1.0001?'<b style="color:var(--fail)">FAIL</b>':'<b style="color:var(--pass)">PASS</b>');
       const dp=(ch.unit==='\u2014'||ch.unit==='in')?3:2;
@@ -5840,3 +6052,3 @@ function buildSummaryTab(pg){
       [ch.label+' ['+ch.ref+']',ch.combo||'\u2014',ch.detail||'\u2014',dem,cap,
-       (!ch.na&&ch.unit)?ch.unit:'\u2014',ch.na?'\u2014':fmt(ch.dcr,3),st]
+       (!ch.na&&ch.unit)?ch.unit:'\u2014',ch.na||ch.dcr==null?'\u2014':fmt(ch.dcr,3),st]
         .forEach((v,i)=>tr.appendChild(el('td',(i<3||i===4)?'lft':null,''+v)));
@@ -5893,3 +6105,4 @@ MANUAL.p1.blocks.splice(0,0,
 '<b>L\u1D65 (round HSS shear) and the J10 concentrated force + bearing length</b> become direct inputs, since there are no reactions or load points to read them from.',
-'<b>Compression requires L\u1D9C\u2093 and L\u1D9C\u1D67</b> in Design Parameters; entering P\u1D64 without them withholds the result and says so.',
+'<b>Compression lengths</b> L\u1D9C\u2093, L\u1D9C\u1D67, L\u1D9C\u1DBB left blank use the member span.',
+'<b>REVIEW</b> on the Summary (both modes) marks a condition the tool sees but does not check, such as a slab weight missing from the Dead loads, T\u1D64 without a torsion case, a free end with K = 1.0, or wind in one direction only. It is neither a pass nor a ratio. Tick it under Items to Review once it is dealt with; it returns when its values change.',
 '<b>Self-weight is available in both modes.</b> In beam analysis it is a generated uniform load from the shape weight (checkbox in the load generator, on by default). In member check mode there is no model, so enabling it asks for a span and a condition (simple span wL\u00B2/8, cantilever wL\u00B2/2, or custom k and c) plus the dead-load factor, derives \u0394M\u1D64\u2093 and \u0394V\u1D64\u2093 with the full substitution shown, adds them to every case, and both deliverables state whether self-weight was or was not included. The weight tracks the selected shape \u2014 change the section and the additions update.',
@@ -6019,3 +6232,3 @@ function buildMxTab(pg){
         const q=g.win.q;
-        body.appendChild(eqBlock({title:'Worst window ['+fmt(g.win.a,2)+', '+fmt(g.win.b,2)+'] ft \u2014 C\u1D47',ref:'Eq. F1-1',
+        body.appendChild(eqBlock({title:(g.win.seg?'Unbraced segment that contains the region [':'Worst window [')+fmt(g.win.a,2)+', '+fmt(g.win.b,2)+'] ft \u2014 C\u1D47',ref:'Eq. F1-1',
           lines:['C_b=\\tfrac{12.5M_{max}}{2.5M_{max}+3M_A+4M_B+3M_C}=\\tfrac{12.5('+fmt(q.Mmax,1)+')}{2.5('+fmt(q.Mmax,1)+')+3('+fmt(q.MA,1)+')+4('+fmt(q.MB,1)+')+3('+fmt(q.MC,1)+')}=\\mathbf{'+fmt(g.Cb,2)+'}'],
@@ -6399,3 +6612,4 @@ function buildJ10Tab(pg){
       ['Direction:','a downward point load or an upward support reaction is a compressive force on the web (web local yielding, web local crippling and, at point loads, \u00A7J10.4); an upward point load or an uplift reaction is a tensile force (web local yielding and \u00A7J10.1).'],
-      ['End distance:','measured from the nearer end of the beam.']])));
+      ['End distance:','measured from the nearer end of the beam.'],
+      ['Unframed ends (\u00A7J10.7):','not evaluated. An end that is not framed or otherwise held against rotation about the beam axis needs a pair of full-depth transverse stiffeners.']])));
     body.appendChild(el('div','hint',isMember()?'<b>Sidesway web buckling (J10.4) is not checked in member mode</b> \u2014 verify separately where the flanges are not restrained at the load.':
@@ -6430,9 +6644,17 @@ function buildJ10Tab(pg){
 function j10More(pg,D,p){
-  if(isMember()||!D.j10)return;
+  if(!D.j10)return;
   const anyPt=D.j10.locs.some(l=>l.kind==='load');
   const anyT=D.perCombo.some(C=>(C.j10||[]).some(r=>r.dcrFLB!=null));
-  if(!anyPt&&!anyT)return;
+  const wcbG=(D.j10.pairs||[]).length?D.perCombo.reduce((m,C)=>{(C.wcb||[]).forEach(r=>{if(!m||r.dcr>m.r.dcr)m={r,C};});return m;},null):null;   /* SBWB */
+  if(!anyPt&&!anyT&&!wcbG)return;
   const md={env:'not stated: the lower of J10.4(a) and (b) where either applies (conservative)',rot:'compression flange restrained against rotation, J10.4(a)',
     free:'compression flange not restrained against rotation, J10.4(b)',braced:'relative lateral movement of the flanges restrained at the point loads: J10.4 does not apply'}[S.design.wsb||'env']||'';
-  mkSection('j1More','Web Sidesway Buckling (\u00A7J10.4) and Flange Local Bending (\u00A7J10.1)',body=>{
+  mkSection('j1More','Web Sidesway Buckling (\u00A7J10.4), Web Compression Buckling (\u00A7J10.5) and Flange Local Bending (\u00A7J10.1)',body=>{
+    if(wcbG){const r=wcbG.r,w=r.w;
+      body.appendChild(el('div','note sbNL',sbNL('<b>J10.5</b> is checked where a downward point load stands over an upward support reaction: a pair of compressive forces, one on each flange.',[['Force:','the smaller of the two, R\u1D64 = min(reaction, point loads over the support).'],['End:','R\u2099 is halved within d/2 of the member end.'],['No bearing length','is needed for this check.']])));
+      body.appendChild(eqBlock({title:'Governing location: '+r.label+', combination '+wcbG.C.name,ref:'\u00A7J10.5',
+        lines:['R_n=\\tfrac{24t_w^3\\sqrt{EF_{yw}}}{h}'+(w.half?'\\times 0.5':'')+'=\\tfrac{24\\times '+fmt(p.tw,3)+'^3\\sqrt{'+EKSI+'\\times '+p.mat.Fy+'}}{'+fmt(w.h,3)+'}'+(w.half?'\\times 0.5':'')+'=\\mathbf{'+fmt(w.Rn,1)+'\\ \\text{kip}}\\ \\text{(Eq. J10-8)}',
+          '\\text{DCR}=\\tfrac{R_u}{\\phi R_n}=\\tfrac{\\min('+fmt(r.R,1)+',\\ '+fmt(r.P,1)+')}{0.90\\times '+fmt(w.Rn,1)+'}=\\mathbf{'+fmt(r.dcr,3)+'}'+(r.dcr>1?'\\ \\color{#B42318}{\\text{FAIL}}':'\\ \\checkmark')]}));
+      if(r.dcr>1)body.appendChild(el('div','errBox','J10.5 DCR > 1: provide a transverse stiffener, a pair of stiffeners or a doubler over the full depth of the web.'));
+    }
     if(anyPt){
@@ -6819,3 +7041,3 @@ function buildMemDeflSection(pg){
           '\\Delta_{allow}=\\tfrac{L}{'+r.den+'}=\\tfrac{'+fmt(r.L,2)+'\\times 12}{'+r.den+'}='+fmt(r.lim,4)+'\\ \\text{in}',
-          '\\text{DCR}=\\tfrac{\\Delta}{\\Delta_{allow}}=\\tfrac{'+fmt(r.d,4)+'}{'+fmt(r.lim,4)+'}=\\mathbf{'+fmt(r.dcr,3)+'}'+
+          '\\text{DCR}=\\tfrac{|\\Delta|}{\\Delta_{allow}}=\\tfrac{'+fmt(Math.abs(r.d),4)+'}{'+fmt(r.lim,4)+'}=\\mathbf{'+fmt(r.dcr,3)+'}'+
             (r.dcr>1?'\\ \\color{#B42318}{\\text{FAIL}}':'\\ \\checkmark')]}));
@@ -6874,2 +7096,6 @@ function torsionOpen(p,cfg){
   const conc=cs.load==='conc';
+  /* SBTF (2026-12-24): the ends of a case are [fixed end, other end]. cfg.fixEnd 'R' = the fixed end is the right one: the mirrored
+     beam is solved and the result mirrored back. A cantilever case has its torque at the free end only (it was applied at the entered
+     or middle point AND at the free end, twice in all). */
+  const mir=cfg.fixEnd==='R'&&cs.ends[0]!==cs.ends[1],tip=conc&&cs.ends[1]==='free';
   const T=conc?(cfg.T*12):0;                 /* kip·in */
@@ -6877,4 +7103,5 @@ function torsionOpen(p,cfg){
   /* node positions: 0, (load point), L */
-  const zc=conc?Math.min(Math.max(cfg.pos!=null?cfg.pos*12:L/2,1e-6),L-1e-6):null;
-  const nodes=conc?[0,zc,L]:[0,L];
+  const pos0=cfg.pos!=null?(mir?L-cfg.pos*12:cfg.pos*12):L/2;
+  const zc=conc?(tip?L:Math.min(Math.max(pos0,1e-6),L-1e-6)):null;
+  const nodes=conc&&!tip?[0,zc,L]:[0,L];
   const NS=nodes.length-1;                    /* segments */
@@ -6965,2 +7192,4 @@ function torsionOpen(p,cfg){
   }
+  if(mir){[th,th1,th2,th3].forEach(a2=>a2.reverse());th1.forEach((v,i)=>{th1[i]=-v;});th3.forEach((v,i)=>{th3[i]=-v;});}
+  out.fixEnd=cs.ends[0]!==cs.ends[1]?(mir?'R':'L'):null;
   /* --- DG9 stresses --- */
@@ -6971,3 +7200,3 @@ function torsionOpen(p,cfg){
     sigW:E*p.Wno*th2[i],                /* warping normal stress,            DG9 Eq. 4.3a */
-    tauW:-E*p.Sw1*th3[i]/p.tf           /* warping shear stress in flange,   DG9 Eq. 4.3b */
+    tauW:-E*p.Sw1*th3[i]/p.tf           /* warping shear stress in flange,   DG9 Eq. 4.2a */
   }));
@@ -6975,3 +7204,3 @@ function torsionOpen(p,cfg){
   out.a=a;out.L=L;out.zs=zs;out.th=th;out.th1=th1;out.th2=th2;out.th3=th3;out.st=st;
-  out.caseLab=cs.lab;out.conc=conc;out.T=conc?T:t0*L;out.zc=zc;out.tmax=tmax;
+  out.caseLab=cs.lab;out.conc=conc;out.T=conc?T:t0*L;out.zc=zc!=null&&mir?L-zc:zc;out.tmax=tmax;
   out.thMax=th.reduce((m,v)=>Math.abs(v)>Math.abs(m)?v:m,0);
@@ -6990,3 +7219,3 @@ function torsionOpen(p,cfg){
      flange tip, normal:  f_n  = |P_u|/A + |M(z)|/S_x + |M_uy|/S_y + |sigma_w(z)|                 (DG 9 Eq. 4.5, 4.3a)
-     flange, shear:       f_vf = |V(z)| Q_f/(I_x t_f) + |V_uy|/(2 b_f t_f) + G t_f |theta'(z)| + |tau_w(z)|   (DG 9 Eq. 4.6, 4.1, 4.3b)
+     flange, shear:       f_vf = |V(z)| Q_f/(I_x t_f) + |V_uy|/(2 b_f t_f) + G t_f |theta'(z)| + |tau_w(z)|   (DG 9 Eq. 4.6, 4.1, 4.2a)
      web, shear:          f_vw = |V(z)| Q_w/(I_x t_w) + G t_w |theta'(z)|                          (DG 9 Eq. 4.6, 4.1)
@@ -7106,2 +7335,12 @@ function torsionSelfTest(){
    ===================================================================== */
+/* SBTF: which end of a one-end-fixed torsion case is the fixed one. Stated (S.design.tor.fixEnd 'L' / 'R', new optional field), or from
+   the supports of the beam: the fixed support, or the end away from a free end; 'L' when the supports do not tell. */
+function torFixEnd(t){
+  if(t&&(t.fixEnd==='L'||t.fixEnd==='R'))return{v:t.fixEnd,src:'as stated'};
+  if(!isMember()){const nd=S.geom.nodes,a=(nd[0]||{}).t,b=(nd[nd.length-1]||{}).t;
+    if(b==='fixed'&&a!=='fixed')return{v:'R',src:'from the supports'};
+    if(a==='fixed'&&b!=='fixed')return{v:'L',src:'from the supports'};
+    if(a==='free'&&b!=='free')return{v:'R',src:'from the supports'};}
+  return{v:'L',src:'default: the supports do not tell'};
+}
 function torCfg(){
@@ -7154,2 +7393,5 @@ function torsionInputs(body){
     fRow(body,'Torque location from left end',numInput(()=>t.pos,v=>{t.pos=v;},1,'torPos'),'ft','blank \u2192 midspan');
+  {const e2=TOR_CASES[t.caseId].ends;if(e2[0]!==e2[1]){const fe=torFixEnd(t);
+    fRow(body,'Fixed end',selInput(['auto','L','R'],()=>t.fixEnd||'auto',v=>{if(v==='auto')delete t.fixEnd;else t.fixEnd=v;rebuildInputs();schedule(false);},
+      o=>o==='auto'?'From the supports':o==='L'?'Left end':'Right end',null,'torFix'),'','Used: the '+(fe.v==='R'?'right':'left')+' end ('+fe.src+')'+(e2[1]==='free'?'; the torque of a concentrated case acts at the free end':''));}}
   body.appendChild(el('div','hint sbNL',sbNL('End restraint against warping:',[['Warping-free ("fork") supports:','resist twist but let the flanges warp.'],['Warping-fixed ends:','prevent flange warping (e.g. a heavy end plate or a boxed-in end).'],['The difference is large','\u2014 compare the cases.']])));
@@ -7215,3 +7457,4 @@ function buildTorsTab(pg){
       'Torque entered per load case. Solved for the largest factored torque T\u1D64 = '+fmt(tor.T/12,2)+' kip\u00B7ft'+(tor.byCase.refId?' ('+((AN.combos.find(c=>c.id===tor.byCase.refId)||{}).name||'')+')':'')+' over '+fmt(tor.L/12,2)+' ft; each combination scales the torsional stresses by its own T\u1D64.':
-      'Applied factored torque '+fmt(tor.T/12,2)+' kip\u00B7ft over '+fmt(tor.L/12,2)+' ft, the same in every '+(isMember()?'case':'combination')+'.')));
+      'Applied factored torque '+fmt(tor.T/12,2)+' kip\u00B7ft over '+fmt(tor.L/12,2)+' ft, the same in every '+(isMember()?'case':'combination')+'.')+
+      (tor.fixEnd?'<br>Warping-fixed end: the <b>'+(tor.fixEnd==='R'?'right':'left')+'</b> end ('+torFixEnd(torCfg()).src+'); z is measured from the left end.':'')));
     body.appendChild(eqBlock({title:'Governing differential equation and torsional constant',ref:'DG 9 \u00A73',
@@ -7313,3 +7556,3 @@ function secBracing(P){
       o=>o==='unity'?'C\u1D47 = 1.0 (conservative)':'Calculated (worst window, Eq. F1-1)',null,'cbMode'),'');
-    body.appendChild(el('div','hint sbNL',sbNL('How bracing is applied:',[['Compression flange:','the engine picks it from the sign of M in each region.'],['Inflection point:','not a brace point.'],['Calculated C\u1D47:','slides a window of length L\u1D47 through each region and keeps the worst-DCR window.']])));
+    body.appendChild(el('div','hint sbNL',sbNL('How bracing is applied:',[['Compression flange:','the engine picks it from the sign of M in each region.'],['Inflection point:','not a brace point.'],['Calculated C\u1D47:','slides a window of length L\u1D47 through each region and keeps the worst-DCR window; for a region shorter than L\u1D47 also the segments of length L\u1D47 around it, lower C\u1D47 used.']])));
   },P,secOpts());
@@ -7380,4 +7623,4 @@ function secCompLengths(P){
     body.appendChild(el('div','hint',isMember()?
-      'Required whenever P\u1D64 is entered \u2014 there is no model to infer them from.':
-      'Blank \u2192 defaults: L\u2093 = full member length; L\u1D67 and L\u1DBB = top-flange bracing, or the longest span.'));
+      'Used when P\u1D64 is entered. Blank \u2192 the member span L (or L\u1D47 when no span is entered) for all three.':
+      'Blank \u2192 defaults: L\u2093 = full member length; L\u1D67 and L\u1DBB = the longest span. The bracing of one flange (L\u1D47) is not used as a column brace: it need not hold the other flange or stop the section from twisting (\u00A7E3, \u00A7E4). Enter a shorter length where the brace does both.'));
     const g=el('div');g.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:2px 8px';
@@ -7506,3 +7749,3 @@ function secJ10(P){
     if(isMember()){
-      fRow(body,'Concentrated force  R\u1D64',numInput(()=>S.member.j10.R,v=>{S.member.j10.R=v;},1,'memJR'),'kip');
+      fRow(body,'Concentrated force  R\u1D64',numInput(()=>S.member.j10.R,v=>{S.member.j10.R=v;},1,'memJR'),'kip','> 0 pushes on the web, < 0 pulls. A negative force is checked with its size for \u00A7J10.2 and \u00A7J10.3, and for \u00A7J10.1');
       fRow(body,'Bearing length  l\u1D47',numInput(()=>S.member.j10.lb,v=>{S.member.j10.lb=v;},0.5,'memJlb'),'in');
@@ -7799,6 +8042,6 @@ async function exportExcel(){
         ok?ch.unit:'\u2014',
-        ch.na?'\u2014':{v:N2(ch.dcr,3),dp:3,kind:ch.dcr>1?'bad':'ok'},
-        ch.na?'N/A':{v:ch.dcr>1?'FAIL':'OK',kind:ch.dcr>1?'bad':'ok'}];
+        ch.na||ch.dcr==null?'\u2014':{v:N2(ch.dcr,3),dp:3,kind:ch.dcr>1?'bad':'ok'},
+        ch.review?'REVIEW':ch.na?'N/A':{v:ch.dcr>1?'FAIL':'OK',kind:ch.dcr>1?'bad':'ok'}];
     }));
-  D.checks.filter(c=>c.na&&c.detail).forEach(c=>X.note('   N/A \u2014 '+c.label+': '+c.detail));
+  D.checks.filter(c=>c.na&&c.detail).forEach(c=>X.note('   '+(c.review?'REVIEW':'N/A')+' \u2014 '+c.label+': '+c.detail));
   X.gap();
@@ -8333,4 +8576,4 @@ async function xlChecks(X,p,D,mem,Fy,E){
     X.eq('Concrete crushing 0.85 f\u2032c Ac  vs  steel yielding As Fy \u2014 the lesser limits the horizontal shear');
-    X.line('Concrete crushing','0.85f\u2032cAc',{formula:'0.85*\u00ABfc\u00BB*\u00ABAc\u00BB',result:N2(cmp.Cconc,1)},'kip','Comm. C-I3-6','',{dp:1});
-    X.line('Steel yielding','AsFy',{formula:'\u00ABA\u00BB*\u00ABFy\u00BB',result:N2(cmp.Py,1)},'kip','Comm. C-I3-7','',{dp:1,ref:'Py'});
+    X.line('Concrete crushing','0.85f\u2032cAc',{formula:'0.85*\u00ABfc\u00BB*\u00ABAc\u00BB',result:N2(cmp.Cconc,1)},'kip','\u00A7I3.2d.1(a), Comm. C-I3-7','',{dp:1});
+    X.line('Steel yielding','AsFy',{formula:'\u00ABA\u00BB*\u00ABFy\u00BB',result:N2(cmp.Py,1)},'kip','\u00A7I3.2d.1(b), Comm. C-I3-6','',{dp:1,ref:'Py'});
     if(cmp.stud){
@@ -10071,3 +10314,3 @@ function compositeMn(p,cfg){
   if(p.htw>lim){out.blocked='h/t\u02B7 = '+fmt(p.htw,1)+' > 3.76\u221A(E/F\u1D67) = '+fmt(lim,1)+
-    ' \u2014 the plastic stress distribution of \u00A7I3.2a(1) does not apply; \u00A7I3.2a(2) (elastic distribution) is not implemented.';return out;}
+    ' \u2014 the plastic stress distribution of \u00A7I3.2a(a) does not apply; \u00A7I3.2a(b) (elastic distribution) is not implemented.';return out;}
   const ew=effWidth(cfg);out.ew=ew;
@@ -10156,17 +10399,22 @@ function ilbCalc(p,C,d1,Fy){
 /* ---- §I1.3, §I3.2c and §I8 deck and anchor requirements ---- */
+/* SBDT (2026-12-24): each row has its ratio (needed / provided, or provided / limit) for the Composite detailing check of the Summary.
+   Limits that \u00A7I3.2c sets for formed steel deck apply only with deck; \u00A7I8.1: 3/4 in studs, up to 1 in in a solid slab; \u00A7I8.2d(d): 4d in any
+   direction, and 6d along the beam unless the studs are in deck ribs perpendicular to the beam; \u00A7I8.2d(e): 8 x the slab thickness
+   (without the haunch); \u00A7I1.3(a): f'c up to 10 ksi, 6 ksi for lightweight concrete (w_c up to 115 lb/ft3). */
 function compositeDetailing(p,cfg,r){
   const g=slabGeom(cfg),out=[];
-  const add=(item,req,val,ok,clause)=>out.push({item,req,val,ok,clause});
-  const fc=cfg.fc||4;
-  add('Concrete strength','3 ksi \u2264 f\u2032\u1D9C \u2264 10 ksi',fmt(fc,2)+' ksi',fc>=3&&fc<=10,'\u00A7I1.3');
-  if(g.hr>0){
-    add('Deck rib height','h\u1D63 \u2264 3 in',fmt(g.hr,2)+' in',g.hr<=3.0,'\u00A7I3.2c');
-    add('Average rib width','w\u1D63 \u2265 2 in',fmt(cfg.wr||0,2)+' in',(cfg.wr||0)>=2.0,'\u00A7I3.2c');
+  const add=(item,req,val,ratio,clause)=>out.push({item,req,val,ratio,ok:ratio<=1+1e-6,clause});
+  const min=(lim,v)=>v>0?Math.min(99,lim/v):99,max=(lim,v)=>v/lim;
+  const fc=cfg.fc||4,lw=(cfg.wc||145)<=115,fmx=lw?6:10,deck=g.hr>0;
+  add('Concrete strength','3 ksi \u2264 f\u2032\u1D9C \u2264 '+fmx+' ksi'+(lw?' (lightweight)':''),fmt(fc,2)+' ksi',Math.max(min(3,fc),max(fmx,fc)),'\u00A7I1.3');
+  if(deck){
+    add('Deck rib height','h\u1D63 \u2264 3 in',fmt(g.hr,2)+' in',max(3,g.hr),'\u00A7I3.2c');
+    add('Average rib width','w\u1D63 \u2265 2 in',fmt(cfg.wr||0,2)+' in',min(2,cfg.wr||0),'\u00A7I3.2c');
+    add('Solid slab above deck','t \u2265 2 in',fmt(g.tSolid,2)+' in',min(2,g.tSolid),'\u00A7I3.2c');
   }
-  add('Solid slab above deck','t \u2265 2 in',fmt(g.tSolid,2)+' in',g.tSolid>=2.0,'\u00A7I3.2c');
   {
     const d=cfg.dia||0.75;
-    add('Stud diameter','d\u209b\u2090 \u2264 \u00BE in',fmt(d,3)+' in',d<=0.75+1e-9,'\u00A7I3.2c');
+    add('Stud diameter',deck?'d\u209b\u2090 \u2264 \u00BE in':'d\u209b\u2090 \u2264 1 in (solid slab)',fmt(d,3)+' in',max(deck?0.75:1,d),deck?'\u00A7I3.2c':'\u00A7I8.1');
     if(!cfg.overWeb)add('Stud diameter vs flange','d\u209b\u2090 \u2264 2.5t\u1DA0 = '+fmt(2.5*p.tf,3)+' in',fmt(d,3)+' in',
-      d<=2.5*p.tf+1e-9,'\u00A7I8.1 (not welded over the web)');
+      max(2.5*p.tf,d),'\u00A7I8.1 (not welded over the web)');
     const Ls=cfg.studLen;
@@ -10175,7 +10423,7 @@ function compositeDetailing(p,cfg,r){
       const proj=Ls-g.haunch-g.hr;
-      add('Stud projection above the '+(g.hr>0?'deck':(g.haunch>0?'haunch':'flange')),'\u2265 1\u00BD in',
-        'L \u2212 haunch \u2212 h\u1D63 = '+fmt(Ls,2)+' \u2212 '+fmt(g.haunch,2)+' \u2212 '+fmt(g.hr,2)+' = '+fmt(proj,2)+' in',proj>=1.5-1e-9,'\u00A7I3.2c');
-      add('Stud length','L \u2265 4d\u209B\u2090 = '+fmt(4*d,2)+' in',fmt(Ls,2)+' in',Ls>=4*d-1e-9,'\u00A7I8.1');
+      if(deck)add('Stud projection above the deck','\u2265 1\u00BD in',
+        'L \u2212 haunch \u2212 h\u1D63 = '+fmt(Ls,2)+' \u2212 '+fmt(g.haunch,2)+' \u2212 '+fmt(g.hr,2)+' = '+fmt(proj,2)+' in',min(1.5,proj),'\u00A7I3.2c');
+      add('Stud length','L \u2265 4d\u209B\u2090 = '+fmt(4*d,2)+' in',fmt(Ls,2)+' in',min(4*d,Ls),'\u00A7I8.2');
       const cov=g.Ycon-Ls;
-      add('Cover above stud','\u2265 \u00BD in','Y\u1D9C\u2092\u2099 \u2212 L = '+fmt(g.Ycon,2)+' \u2212 '+fmt(Ls,2)+' = '+fmt(cov,2)+' in',cov>=0.5-1e-9,'\u00A7I3.2c');
+      add('Cover above stud','\u2265 \u00BD in','Y\u1D9C\u2092\u2099 \u2212 L = '+fmt(g.Ycon,2)+' \u2212 '+fmt(Ls,2)+' = '+fmt(cov,2)+' in',min(0.5,cov),deck?'\u00A7I3.2c':'\u00A7I3.2c (deck rule, kept for a solid slab)');
     }
@@ -10183,5 +10431,6 @@ function compositeDetailing(p,cfg,r){
     if(s>0){
-      add('Stud spacing, minimum','\u2265 6d\u209b\u2090 = '+fmt(6*d,2)+' in',fmt(s,2)+' in',s>=6*d-1e-9,'\u00A7I8.2d');
-      const smax=Math.min(8*g.Ycon,36);
-      add('Stud spacing, maximum','\u2264 min(8\u00D7slab, 36 in) = '+fmt(smax,2)+' in',fmt(s,2)+' in',s<=smax+1e-9,'\u00A7I8.2d');
+      const nd=(cfg.orient==='perp'&&deck)?4:6;
+      add('Stud spacing, minimum','\u2265 '+nd+'d\u209b\u2090 = '+fmt(nd*d,2)+' in',fmt(s,2)+' in',min(nd*d,s),'\u00A7I8.2d(d)');
+      const smax=Math.min(8*(g.tSolid+g.hr),36);
+      add('Stud spacing, maximum','\u2264 min(8\u00D7slab, 36 in) = '+fmt(smax,2)+' in',fmt(s,2)+' in',max(smax,s),'\u00A7I8.2d(e)');
     }
@@ -10345,3 +10594,3 @@ function compositeInputs(body){
     }
-    fRow(body,'Stud length after welding',numInput(()=>c.studLen,v=>{c.studLen=v;},0.5,'cpLs'),'in','for the \u00A7I3.2c / \u00A7I8.1 detailing checks');
+    fRow(body,'Stud length after welding',numInput(()=>c.studLen,v=>{c.studLen=v;},0.5,'cpLs'),'in','for the \u00A7I3.2c / \u00A7I8.2 detailing checks');
     fRow(body,'Stud pitch along the beam',numInput(()=>c.pitch,v=>{c.pitch=v;},1,'cpPitch'),'in','for the \u00A7I8.2d spacing limits');
@@ -10696,2 +10945,4 @@ function constrInputs(body){
   fRow(body,'Metal deck weight',numInput(()=>k.deckPsf,v=>{k.deckPsf=v;},1,'ckDeck'),'psf');
+  if(!isMember())fRow(body,'Add the slab and deck weight to the Dead case',chkInput(()=>!!k.slabDL,v=>{k.slabDL=v;},'ckSlabDL'),'',
+    'On: the final strength and service combinations carry the slab and deck computed from the geometry above. Leave off only when they are already in the Dead loads you entered.');
   if(!k.shored){
@@ -10786,2 +11037,39 @@ function buildConstrSections(pg,p,r){
    ===================================================================== */
+/* SBCS (2026-12-24): \u00A7I3.1a is written with the span of the beam: a positive-moment region uses b_eff of its own span (the shorter one
+   when it crosses a support). Before: b_eff of the longest span in every span. A stated span L or b_eff is used as entered. */
+function compForRegion(A,r){
+  const base=A.comp,c=compCfg(),sp=S.geom.spans;
+  if(isMember()||sp.length<2||c.L>0||c.beffOvr>0||r.x1==null)return{cm:base,L:null};
+  const nX=A.nX||nodeXs();let L=Infinity,span=null;
+  sp.forEach((q,i)=>{if(Math.min(r.x2,nX[i+1])-Math.max(r.x1,nX[i])>1e-6&&q.L<L){L=q.L;span=i;}});
+  const cfg=compEffCfg();if(!isFinite(L)||L>=cfg.L-1e-9)return{cm:base,L:cfg.L,span};
+  if(!A.compBy)A.compBy={};
+  const k=L.toFixed(6);if(!A.compBy[k]){const m=compositeMn(A.sect,Object.assign({},cfg,{L}));A.compBy[k]=m.blocked?base:m;}
+  return{cm:A.compBy[k],L,span};
+}
+/* SBPL (2026-12-24): \u00A7I8.2c: between a concentrated load and the nearest point of zero moment the studs must develop the moment required at the
+   load. The studs are taken as spread evenly between zero and maximum moment (\u00A7I8.2d(a)), so the part up to the load transfers
+   C_P = C (x_P - x_0)/(x_max - x_0); \u03C6M_n is worked with that force. */
+function compPointStuds(A,D){
+  if(isMember()||!A.comp||A.comp.blocked)return null;
+  const p=A.sect,nX=A.nX||nodeXs(),sp=S.geom.spans,cfg0=compEffCfg();let g=null;
+  D.perCombo.forEach((C,ci)=>{const cb=A.combos[ci];if(!cb)return;
+    (C.regions||[]).forEach(r=>{
+      if(r.basis!=='composite'||r.xMu==null||!r.cm||!(r.cm.C>0))return;
+      const at={};S.loads.forEach(l=>{if(l.off||l.type!=='point')return;const F=(cb.f[l.lc]||0)*(l.mag||0);if(!F)return;
+        const si=Math.min(l.si||0,sp.length-1),x=nX[si]+Math.max(0,Math.min(sp[si].L,l.pos||0)),k=x.toFixed(6);at[k]=at[k]||{x,P:0,nm:[]};at[k].P+=F;at[k].nm.push(l.nm||l.lc);});
+      Object.keys(at).forEach(k=>{const q=at[k];
+        if(!(q.P>0)||q.x<=r.x1+1e-6||q.x>=r.x2-1e-6||Math.abs(q.x-r.xMu)<1e-4)return;
+        const x0=q.x<r.xMu?r.x1:r.x2,ratio=(q.x-x0)/(r.xMu-x0),M=Math.abs(evalVM(q.x,cb.R,cb.f).M);
+        const cfg=Object.assign({},cfg0,{mode:'pct'});if(r.compL)cfg.L=r.compL;
+        const at2=C2=>compositeMn(p,Object.assign({},cfg,{pct:100*C2/r.cm.Cmax})),CP=r.cm.C*ratio,m=at2(CP),phi=m.phiMn/12,dcr=M/(phi||1e-9);
+        if(!g||dcr>g.dcr)g={dcr,M,phi,CP,ratio,x:q.x,x0,xm:r.xMu,P:q.P,nm:q.nm.join(' + '),name:C.name,cm:r.cm,at2};
+      });
+    });
+  });
+  if(!g)return null;
+  const Qn=studQn(cfg0,p).Qn;let lo=0,hi=g.cm.Cmax;
+  if(g.at2(hi).phiMn/12>=g.M){for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(g.at2(mid).phiMn/12>=g.M)hi=mid;else lo=mid;}g.Creq=hi;g.Nreq=Math.ceil(hi/Qn-1e-6);}
+  g.Qn=Qn;g.Nhalf=g.cm.C/Qn;delete g.at2;return g;
+}
 function applyCompositeToRegions(A,D){
@@ -10799,3 +11087,5 @@ function applyCompositeToRegions(A,D){
         r.steelGov=r.cap&&r.cap.gov?r.cap.gov.name:null;
-        r.phiMn=phiC;
+        const cr=compForRegion(A,r),phiR=cr.cm.phiMn/12;   /* SBCS */
+        r.cm=cr.cm;if(cr.L){r.compL=cr.L;r.compSpan=cr.span;}
+        r.phiMn=phiR;
         r.LbFt=0;                  /* the cured slab braces the compression flange continuously */
@@ -10804,4 +11094,4 @@ function applyCompositeToRegions(A,D){
         r.cap={route:'I3.2a',blocked:null,ls:[],Lb:null,Cb:null,
-          gov:{name:'Composite plastic moment',clause:'\u00A7I3.2a(1)'}};
-        r.dcr=r.Mu/(phiC||1e-9);
+          gov:{name:'Composite plastic moment',clause:'\u00A7I3.2a(a)'}};
+        r.dcr=r.Mu/(phiR||1e-9);
       }else{anyNeg=true;r.basis='steel';}
@@ -10968,4 +11258,19 @@ function compositeFor(A){
   if(!(cfg.L>0))return{blocked:'No composite span is available. Enter L, or define the beam geometry (beam mode) or the unbraced length (member check mode).'};
+  /* SBSP (2026-12-24): \u00A7I3.1a needs, on each side, the distance to the next beam or to the slab edge; blank was read as \u201Cno limit\u201D (L/8) and as a construction tributary width of 0 */
+  const has=(a,b)=>a>0||b>0;
+  if(!(cfg.beffOvr>0)&&!(has(cfg.sLeft,cfg.edgeLeft)&&has(cfg.sRight,cfg.edgeRight)))
+    return{blocked:'Enter the beam spacing, or the distance to the slab edge, on '+(has(cfg.sLeft,cfg.edgeLeft)?'the right side':has(cfg.sRight,cfg.edgeRight)?'the left side':'each side')+' (Composite section). It limits the effective width (\u00A7I3.1a) and gives the width of wet concrete the beam carries.'};
+  if(!(compSlabW(cfg).trib>0))return{blocked:'Enter the construction tributary width, or the beam spacing (Composite section): without it the weight of the wet concrete is zero.'};
+  if(cfg.mode==='studs'&&!(cfg.nStuds>0))return{blocked:'Enter the number of studs each side of the maximum moment (Composite section, basis \u201CStud count\u201D).'};
   return compositeMn(A.sect,cfg);
 }
+function compSide(sp2,edge){return edge>0?+edge:(sp2>0?sp2/2:0);}
+/* weight of the wet slab and the deck on the construction tributary width, kip/ft (used by the construction stage and by the slab Dead load) */
+function compSlabW(cfg){
+  const k=cfg.constr,g=slabGeom(cfg),trib=(k.trib!=null&&k.trib>0)?k.trib:compSide(cfg.sLeft,cfg.edgeLeft)+compSide(cfg.sRight,cfg.edgeRight);
+  const fill=(cfg.orient==='perp')?(cfg.ribFill!=null?cfg.ribFill:0.5):
+             (cfg.orient==='para')?(cfg.ribFill!=null?cfg.ribFill:1.0):0;
+  const tEq=g.tSolid+fill*g.hr+g.haunch;
+  return{trib,tEq,wSlab:trib*(tEq/12)*(cfg.wc||145)/1000,wDeck:trib*(k.deckPsf||0)/1000};
+}
 function constructionStage(p,r){
@@ -10976,11 +11281,4 @@ function constructionStage(p,r){
   out.L=L;
-  const g=slabGeom(cfg);
-  const trib=(k.trib!=null&&k.trib>0)?k.trib:(((cfg.sLeft||0)+(cfg.sRight||0))/2);
-  out.trib=trib;
-  const fill=(cfg.orient==='perp')?(cfg.ribFill!=null?cfg.ribFill:0.5):
-             (cfg.orient==='para')?(cfg.ribFill!=null?cfg.ribFill:1.0):0;
-  const tEq=g.tSolid+fill*g.hr+g.haunch;
-  out.tEq=tEq;
-  out.wSlab=trib*(tEq/12)*(cfg.wc||145)/1000;
-  out.wDeck=trib*(k.deckPsf||0)/1000;
+  const q0=compSlabW(cfg),trib=q0.trib;
+  out.trib=trib;out.tEq=q0.tEq;out.wSlab=q0.wSlab;out.wDeck=q0.wDeck;
   out.wSelf=(p.Wt||0)/1000;
@@ -11019,3 +11317,5 @@ function constructionStage(p,r){
   out.dcrLL=out.limLL==null?null:out.dLL/out.limLL;
-  out.dTot=(out.shored?0:out.dPreNet)+out.dSuper+out.dLL;
+  /* SBSH (2026-12-24): shored: the slab, deck and self weight act on the composite section when the shores are struck (before: left out of the total) */
+  out.dDeadComp=out.shored?dfl(out.wDpre,I2):0;
+  out.dTot=(out.shored?out.dDeadComp-out.camber:out.dPreNet)+out.dSuper+out.dLL;
   const dnT=(k.denTot==null||k.denTot==='')?240:k.denTot;
@@ -11075,3 +11375,5 @@ function applyCompositeDeflection(A){
   if(!cp||cp.blocked||!(cp.ILB>0))return;
-  const Ibare=A.sect.Ix,Icomp=cp.ILB;
+  /* SBCS: a beam with negative-moment regions uses the weighted average of Commentary Eq. C-I3-5, I_t = 0.6 I_pos + 0.4 I_neg, with
+     I_pos = I_LB and I_neg = the bare steel I_x (before: I_LB over the full length) */
+  const Ibare=A.sect.Ix,cont=S.geom.spans.length>1||S.geom.nodes.some(q=>q.t==='fixed'),Icomp=cont?0.6*cp.ILB+0.4*Ibare:cp.ILB;
   let used=false;
@@ -11094,3 +11396,3 @@ function applyCompositeDeflection(A){
   });
-  A.compDefl=used?{Ibare,Icomp}:null;
+  A.compDefl=used?{Ibare,Icomp,ILB:cp.ILB,cont}:null;
 }
@@ -11301,4 +11603,4 @@ function sbrxCover(secs){
   if(isMember())items.push({type:'note',warn:true,text:'MEMBER CHECK MODE — section capacity only. Demands were entered directly; no structural model was solved. Equilibrium, reactions, moment distribution and deflection are not verified by this document.'});
-  const govAll=(AN&&AN.design&&AN.design.checks||[]).filter(c=>!c.na),worst=govAll.reduce((m,c)=>c.dcr>(m?m.dcr:-1)?c:m,null);
-  if(worst){const g=sbdChkTarget(worst);items.push({type:'note',warn:worst.dcr>1||undefined,text:'Governing: '+worst.label+' — DCR = '+fmt(worst.dcr,3)+(worst.combo?' ('+worst.combo+')':'')+(worst.dcr>1?' — DESIGN FAILS':' — all implemented checks pass')+(g&&SBRX.first&&SBRX.first[g[0]+'|'+g[1]]?' (worked in [['+SBRX.first[g[0]+'|'+g[1]]+']])':'')});}
+  const govAll=(AN&&AN.design&&AN.design.checks||[]).filter(c=>!c.na&&c.dcr!=null),worst=govAll.reduce((m,c)=>c.dcr>(m?m.dcr:-1)?c:m,null);
+  if(worst){const g=sbdChkTarget(worst);items.push({type:'note',warn:worst.dcr>1||undefined,text:'Governing: '+worst.label+' — DCR = '+fmt(worst.dcr,3)+(worst.combo?' ('+worst.combo+')':'')+(worst.dcr>1?' — DESIGN FAILS':' — all implemented checks pass')+(sbRvCount()?'; '+sbRvCount()+' item(s) to review':'')+(g&&SBRX.first&&SBRX.first[g[0]+'|'+g[1]]?' (worked in [['+SBRX.first[g[0]+'|'+g[1]]+']])':'')});}
   if(!items.length)return;
@@ -11314,3 +11616,3 @@ function sbrxResults(order,firstKey){
     const fail=!ch.na&&ch.dcr>1.0001,g=sbdChkTarget(ch),k=g?firstKey[g[0]+'|'+g[1]]:null;
-    ((out[s]=out[s]||{rows:[]}).rows).push([ch.label,{t:ch.na?'n/a':sbdFmtDC(ch.dcr),n:true,key:k||undefined},[ch.ref?sbrRef(ch.ref):'',ch.combo||'',ch.na?(ch.detail||''):''].filter(x=>x).join('; '),{t:ch.na?'N/A':(fail?'FAIL':'PASS'),cls:ch.na?'na':fail?'ng':'ok'}]);
+    ((out[s]=out[s]||{rows:[]}).rows).push([ch.label,{t:ch.na?'n/a':sbdFmtDC(ch.dcr),n:true,key:k||undefined},[ch.ref?sbrRef(ch.ref):'',ch.combo||'',ch.na?(ch.detail||''):''].filter(x=>x).join('; '),{t:ch.review?'REVIEW':ch.na?'N/A':(fail?'FAIL':'PASS'),cls:ch.review?'hi':ch.na?'na':fail?'ng':'ok'}]);
   });
@@ -11373,3 +11675,3 @@ function sbrModel(){
   if(chk.length){
-    const st=c=>c.na?{t:'N/A',cls:'na'}:(c.dcr>1.0001?{t:'FAIL',cls:'ng'}:{t:'PASS',cls:c.dcr>=0.9?'hi':'ok'});
+    const st=c=>c.review?{t:'REVIEW',cls:'hi'}:c.na?{t:'N/A',cls:'na'}:(c.dcr>1.0001?{t:'FAIL',cls:'ng'}:{t:'PASS',cls:c.dcr>=0.9?'hi':'ok'});
     secs.push({title:'Summary of checks',subs:[{title:'All checks with the governing '+(isMember()?'case':'combination'),items:[{type:'table',head:['Check','Reference','Governing','D/C','Status'],
@@ -11453,4 +11755,7 @@ function govSummary(){
   D.checks.forEach(ch=>{if(!ch.na&&ch.dcr!=null&&isFinite(ch.dcr)&&(!g||ch.dcr>g.dcr))g=ch;});
+  const inf=D.checks.find(ch=>!ch.na&&ch.dcr===Infinity);   /* a check that cannot run for a missing input fails: the strip says so (before: it named the largest finite ratio and could read PASS) */
+  if(inf)return{txt:inf.label+' \u00B7 not evaluated'+(inf.detail?': '+String(inf.detail).split('. ')[0]:''),cls:'fail',tab:inf.tab,dcr:Infinity};
   if(!g)return{txt:'No check produced a ratio',cls:'na',tab:'tabSummary'};
-  return{txt:'Governing: '+g.label+' \u00B7 DCR '+fmt(g.dcr,3)+(g.combo?(' \u00B7 '+g.combo):''),
+  const nRv=sbRvCount();   /* SBRV */
+  return{txt:'Governing: '+g.label+' \u00B7 DCR '+fmt(g.dcr,3)+(g.combo?(' \u00B7 '+g.combo):'')+(nRv?' \u00B7 '+nRv+' item'+(nRv===1?'':'s')+' to review':''),
     cls:g.dcr>1.0001?'fail':'pass',tab:g.tab,dcr:g.dcr};
@@ -11478,3 +11783,3 @@ function sbDashRender(){
       tip:(r.row&&r.row.desc?r.row.desc+' \u2014 ':'')+(r.status||''),go:()=>sbdGoto('tabBatch')}));
-    else items=sbSumChecks().map(c=>({nm:c.label,st:c.status,dcr:c.status==='na'?null:c.dcr,tip:c.label+' ['+c.ref+'] \u2014 '+(c.status==='na'?'N/A: ':'')+c.detail,
+    else items=sbSumChecks().map(c=>({nm:c.label,st:c.status,dcr:c.status==='na'||c.status==='warn'?null:c.dcr,tip:c.label+' ['+c.ref+'] \u2014 '+(c.status==='na'?'N/A: ':c.status==='warn'?'REVIEW: ':'')+c.detail,
       go:()=>{const t=c.ch?sbdChkTarget(c.ch):(c.sec?[c.tab,c.sec]:null);if(t)sbdGoto(t[0],t[1]);else sbdGoto(c.tab);}}));
@@ -11490,3 +11795,3 @@ function sbDashRender(){
     b.appendChild(el('span','nm'));b.lastChild.textContent=c.nm;
-    const vl=el('span','vl',c.dcr!=null&&isFinite(c.dcr)?fmt(c.dcr,2):'\u2014');vl.appendChild(el('b',null,c.st==='na'?'N/A':c.st==='fail'?'FAIL':'PASS'));
+    const vl=el('span','vl',c.dcr!=null&&isFinite(c.dcr)?fmt(c.dcr,2):'\u2014');vl.appendChild(el('b',null,c.st==='na'?'N/A':c.st==='warn'?'REVIEW':c.st==='fail'?'FAIL':'PASS'));
     b.appendChild(vl);
@@ -11497,3 +11802,4 @@ function sbDashRender(){
   cnt.className=nFail?'fail':'pass';
-  cnt.title='Maximum D/C = '+fmt(worst,2)+(nFail?'; '+nFail+' check'+(nFail===1?'':'s')+' fail':'; all checks pass');
+  const nRv=isBatch()?0:sbRvCount();   /* SBRV */
+  cnt.title='Maximum D/C = '+fmt(worst,2)+(nFail?'; '+nFail+' check'+(nFail===1?'':'s')+' fail':'; all checks pass')+(nRv?'; '+nRv+' item'+(nRv===1?'':'s')+' to review':'');
 }
@@ -11568,3 +11874,4 @@ function compInherit(){
     const sl=(c.sLeft!=null?c.sLeft:(out.sLeft?out.sLeft.v:0)),sr=(c.sRight!=null?c.sRight:(out.sRight?out.sRight.v:0));
-    if(sl||sr)out.trib={v:(sl+sr)/2,src:'half the beam spacing each side'};
+    const tw=compSide(sl,c.edgeLeft)+compSide(sr,c.edgeRight);   /* SBED (2026-12-24): the slab edge distance on an edge side (before: half the spacing only) */
+    if(tw>0)out.trib={v:tw,src:(c.edgeLeft>0||c.edgeRight>0)?'half the beam spacing, and the distance to the slab edge on the edge side':'half the beam spacing each side'};
   }
@@ -11591,4 +11898,5 @@ function memberDefl(p){
   const lim=den>0?(cant?2:1)*L*12/den:null;
+  /* SBNG (2026-12-24): the size of the deflection is compared with the limit, whatever the sign of the entered load */
   return{d,lim,den,c,I,pt,cant,cfgLab:cfg.lab,L,w:df.w,
-    dcr:lim!=null?d/lim:null,pass:lim!=null?d<=lim*1.0001:null};
+    dcr:lim!=null?Math.abs(d)/lim:null,pass:lim!=null?Math.abs(d)<=lim*1.0001:null};
 }
@@ -11600,3 +11908,3 @@ function openTorsionFor(A){
   const bc=torByCase(A,cfg);
-  const r=torsionOpen(A.sect,{L,caseId:cfg.caseId,T:bc?bc.Tref:(cfg.T||0),pos:cfg.pos});
+  const r=torsionOpen(A.sect,{L,caseId:cfg.caseId,T:bc?bc.Tref:(cfg.T||0),pos:cfg.pos,fixEnd:torFixEnd(cfg).v});
   if(bc&&r&&!r.blocked)r.byCase=bc;
@@ -11675,5 +11983,8 @@ function batchExtras(R){
         R.dcrMxSteel=R.dcrMx;R.phiMnSteel=R.phiMnx;
-        R.phiMnx=R.phiMnComp;R.dcrMx=R.dem.Mux/(R.phiMnComp||1e-9);
-        R.compPct=cm.pct;R.compBasis='Ch. I';
+        const neg=(num(row.Mux)||0)<0;   /* SBBN (2026-12-24): Mux < 0 puts the slab in tension: bare steel (\u00A7I3.2b). Before: the composite strength for either sign */
+        if(!neg){R.phiMnx=R.phiMnComp;R.dcrMx=R.dem.Mux/(R.phiMnComp||1e-9);R.compBasis='Ch. I';}
+        R.compPct=cm.pct;
         (cm.warns||[]).forEach(w=>R.warns.push('Composite: '+String(w).replace(/<[^>]+>/g,'')));
+        if(neg)R.notes.push('M\u1D64\u2093 is negative (slab in tension): checked against the bare steel section, \u03C6M\u2099 = '+fmt(R.phiMnSteel,1)+' kip\u00B7ft at Lbx and Cb (\u00A7I3.2b). The construction stage is NOT checked in batch.');
+        else
         R.notes.push('Positive-moment capacity is the composite section (\u00A7I3.2a): \u03C6M\u2099 = '+
@@ -11685,3 +11996,3 @@ function batchExtras(R){
   /* --- J10 --- */
-  const lb=num(row.lb),Rc=num(row.Rconc);
+  const lb=num(row.lb),Rc=num(row.Rconc)==null?null:Math.abs(num(row.Rconc));   /* SBNG: the size of the force */
   if(lb>0&&(p._kind==='I'||p._kind==='C')){
@@ -11701,3 +12012,3 @@ function batchExtras(R){
     const lim=den>0?R.Lx*12/den:null;
-    R.defl={w,I,d,den,lim,dcr:lim==null?null:d/lim};
+    R.defl={w,I,d,den,lim,dcr:lim==null?null:Math.abs(d)/lim};   /* SBNG */
     R.notes.push('Deflection uses a simple span of '+fmt(R.Lx,2)+' ft and I = '+fmt(I,0)+
@@ -11783,2 +12094,6 @@ function buildConstrSections(pg,p,r,which){
       }
+      else{
+        row('Slab, deck and self weight, composite (shores struck)',cs.ILB,cs.dDeadComp,null,null);
+        if(cs.camber)row('\u2026 less camber of '+fmt(cs.camber,2)+' in',cs.ILB,cs.dDeadComp-cs.camber,null,null);
+      }
       row('Superimposed dead, composite',cs.ILB,cs.dSuper,null,null);
@@ -11787,3 +12102,3 @@ function buildConstrSections(pg,p,r,which){
       body.appendChild(t);
-      body.appendChild(el('div','note','The <b>Total</b> row adds the residual pre-composite deflection (net of camber) to the composite superimposed-dead and live-load deflections, because that residual is locked into the finished floor. Cambering removes it.'));
+      body.appendChild(el('div','note','The <b>Total</b> row adds '+(cs.shored?'the deflection of the slab, deck and self weight on the composite section, which takes them when the shores are struck,':'the residual pre-composite deflection (net of camber)')+' to the composite superimposed-dead and live-load deflections'+(cs.shored?'. I\u1D38\u1D2E is a short-term stiffness: creep and shrinkage of the concrete under the sustained load are not included.':', because that residual is locked into the finished floor. Cambering removes it.')));
       cs.warns.forEach(w=>body.appendChild(el('div','warnBox',w)));
@@ -11824,2 +12139,10 @@ function compositeFlexSections(pg,p,r){
         ('b_{eff}='+fmt(r.ew.left.v,3)+'+'+fmt(r.ew.right.v,3)+'=\\mathbf{'+fmt(r.ew.beffFt,3)+'\\ \\text{ft}}='+fmt(r.ew.beff,1)+'\\ \\text{in}')]}));
+    if(!isMember()&&S.geom.spans.length>1){   /* SBCS */
+      const ow=c.L>0||c.beffOvr>0;
+      body.appendChild(el('div','note',ow?'The stated '+(c.L>0?'span L':'b\u2091\u1DA0\u1DA0')+' is used in every span.':'The equations here and below are for the longest span. Each positive-moment region is checked with b\u2091\u1DA0\u1DA0 of its own span (the shorter one when it crosses a support):'));
+      if(!ow){const t2=el('table','tbl'),h2=el('tr');['Span','L (ft)','b\u2091\u1DA0\u1DA0 (ft)','C (kip)','a (in)','\u03C6M\u2099 (kip\u00B7ft)'].forEach(x=>h2.appendChild(el('th',null,x)));t2.appendChild(h2);
+        S.geom.spans.forEach((q,i)=>{const m=q.L>=eff.L-1e-9?r:compositeMn(p,Object.assign({},eff,{L:q.L})),tr=el('tr');
+          [i+1,fmt(q.L,2)].concat(m.blocked?['\u2014','\u2014','\u2014',m.blocked]:[fmt(m.ew.beffFt,3),fmt(m.C,1),fmt(m.a,3),fmt(m.phiMn/12,1)]).forEach(v=>tr.appendChild(el('td',null,''+v)));t2.appendChild(tr);});
+        body.appendChild(t2);}
+    }
     body.appendChild(el('div','note','Y\u1D9C\u2092\u2099 = '+fmt(r.sa.tAbove,2)+' in solid + '+fmt(r.sa.hr,2)+
@@ -11831,3 +12154,3 @@ function compositeFlexSections(pg,p,r){
       vars:[['f\\,h_r',fmt(r.sa.fill*r.sa.hr,2)+' in','rib concrete counted \u2014 '+r.sa.note]]}));
-    body.appendChild(eqBlock({title:'Limits on the compressive force',ref:'Comm. Eqs. C-I3-6, C-I3-7',
+    body.appendChild(eqBlock({title:'Limits on the compressive force',ref:'\u00A7I3.2d.1(a), (b); Comm. Eqs. C-I3-7, C-I3-6',
       lines:['0.85f\\prime_cA_c=\\mathbf{'+fmt(r.Cconc,0)+'}\\ \\text{kip}\\quad\\text{(concrete crushing)}',
@@ -11849,3 +12172,3 @@ function compositeFlexSections(pg,p,r){
   mkSection('cpMn','Composite Flexural Strength \u2014 Plastic Stress Distribution',body=>{
-    body.appendChild(el('div','note','\u00A7I3.2a(1) applies because h/t\u02B7 = '+fmt(r.htw,1)+' \u2264 3.76\u221A(E/F\u1D67) = '+fmt(r.htwLim,1)+'.'));
+    body.appendChild(el('div','note','\u00A7I3.2a(a) applies because h/t\u02B7 = '+fmt(r.htw,1)+' \u2264 3.76\u221A(E/F\u1D67) = '+fmt(r.htwLim,1)+'.'));
     body.appendChild(eqBlock({title:'Compression block and plastic neutral axis',ref:'Comm. Fig. C-I3.3',
@@ -11872,2 +12195,13 @@ function compositeFlexSections(pg,p,r){
   },pg);
+  const q=AN.compPt;   /* SBPL */
+  if(q)mkSection('cpPt','Studs at Concentrated Loads',body=>{
+    body.appendChild(el('div','note sbNL',sbNL('\u00A7I8.2c: the studs between a concentrated load and the nearest point of zero moment must develop the moment required at the load.',[['Assumed:','the studs are spread evenly between the points of zero and maximum moment (\u00A7I8.2d(a)), so the length up to the load transfers its share of C.'],['If the row does not pass,','place more studs between the load and the point of zero moment (the number is given below), or increase the total.']])));
+    body.appendChild(eqBlock({title:q.nm+' at x = '+fmt(q.x,2)+' ft, combination '+q.name,ref:'\u00A7I8.2c',
+      lines:['C_P=C\\,\\tfrac{|x_P-x_0|}{|x_{max}-x_0|}='+fmt(q.cm.C,1)+'\\times\\tfrac{|'+fmt(q.x,2)+'-'+fmt(q.x0,2)+'|}{|'+fmt(q.xm,2)+'-'+fmt(q.x0,2)+'|}=\\mathbf{'+fmt(q.CP,1)+'\\ \\text{kip}}',
+        '\\phi M_n(C_P)=\\mathbf{'+fmt(q.phi,1)+'}\\ \\text{kip\u00B7ft};\\qquad \\text{DCR}=\\tfrac{M_u(x_P)}{\\phi M_n(C_P)}=\\tfrac{'+fmt(q.M,1)+'}{'+fmt(q.phi,1)+'}=\\mathbf{'+fmt(q.dcr,3)+'}'+(q.dcr>1?'\\ \\color{#B42318}{\\text{FAIL}}':'\\ \\checkmark')],
+      vars:[['x_0,\\ x_{max}','ft','points of zero and maximum moment'],['Q_n',fmt(q.Qn,2)+' kip/stud','Eq. I8-1'],
+        ['N',fmt(q.Nhalf,1)+' studs','C/Q\u2099, between zero and maximum moment']]}));
+    body.appendChild(el('div',q.Nreq==null?'errBox':'note',q.Nreq==null?'M\u1D64 at the load exceeds \u03C6M\u2099 at full composite action: more studs cannot carry it.':
+      'Needed between the load and the point of zero moment: C = '+fmt(q.Creq,1)+' kip, <b>'+q.Nreq+' stud'+(q.Nreq===1?'':'s')+'</b>; even spacing puts '+fmt(q.Nhalf*q.ratio,1)+' there.'));
+  },pg);
   mkSection('cpDet','Deck and Anchor Requirements',body=>{
@@ -11969,3 +12303,3 @@ function buildMxTab(pg){
         const q=g.win.q;
-        body.appendChild(eqBlock({title:'Worst window ['+fmt(g.win.a,2)+', '+fmt(g.win.b,2)+'] ft \u2014 C\u1D47',ref:'Eq. F1-1',
+        body.appendChild(eqBlock({title:(g.win.seg?'Unbraced segment that contains the region [':'Worst window [')+fmt(g.win.a,2)+', '+fmt(g.win.b,2)+'] ft \u2014 C\u1D47',ref:'Eq. F1-1',
           /* L4 (2026-11-07): the moments substituted (section 6, show the work) */
@@ -11978,3 +12312,3 @@ function buildMxTab(pg){
       if(g.basis==='composite')body.appendChild(el('div','note','\u03C6M\u2099 = '+fmt(g.phiMn,1)+
-        ' kip\u00B7ft is the composite plastic moment derived above. The bare steel section here would give '+
+        ' kip\u00B7ft is the composite plastic moment derived above'+(g.compSpan!=null&&g.cm&&g.cm!==AN.comp?' (span '+(g.compSpan+1)+', b\u2091\u1DA0\u1DA0 = '+fmt(g.cm.ew.beffFt,2)+' ft, table by span)':'')+'. The bare steel section here would give '+
         fmt(g.steelPhiMn,1)+' kip\u00B7ft'+(g.steelGov?(' governed by '+g.steelGov.toLowerCase()):'')+'.'));
@@ -11982,3 +12316,3 @@ function buildMxTab(pg){
   });
-  if(cmp&&!cmp.blocked)pg.appendChild(el('div','warnBox sbNL',sbNL('Composite scope.',[['Checked here:','effective width (\u00A7I3.1a), horizontal shear (\u00A7I3.2d), plastic flexural strength (\u00A7I3.2a(1)), stud strength (\u00A7I8.2a) and the deck/anchor requirements.'],['Serviceability tab:','deflection and I\u1D38\u1D2E.'],['Not checked:','camber, negative-moment composite action with slab reinforcement (\u00A7I3.2b), concrete breakout and ponding.'],['Shear:','carried entirely by the steel section \u2014 see the V\u2093 tab.']])));
+  if(cmp&&!cmp.blocked)pg.appendChild(el('div','warnBox sbNL',sbNL('Composite scope.',[['Checked here:','effective width (\u00A7I3.1a), horizontal shear (\u00A7I3.2d), plastic flexural strength (\u00A7I3.2a(a)), stud strength (\u00A7I8.2a), studs at concentrated loads (\u00A7I8.2c) and the deck/anchor requirements.'],['Serviceability tab:','deflection and I\u1D38\u1D2E.'],['Not checked:','transverse stud spacing, negative-moment composite action with slab reinforcement (\u00A7I3.2b), concrete breakout, creep and ponding.'],['Shear:','carried entirely by the steel section \u2014 see the V\u2093 tab.']])));
 }
@@ -11999,3 +12333,3 @@ function buildServiceTab(pg){
       pg.appendChild(el('div','okBox','<b>Composite stiffness in use.</b> Loads applied after the concrete cures deflect the composite section on I\u1D38\u1D2E = '+
-        fmt(AN.compDefl.Icomp,0)+' in\u2074; everything else on the bare steel I\u2093 = '+fmt(AN.compDefl.Ibare,0)+
+        fmt(AN.compDefl.ILB,0)+' in\u2074'+(AN.compDefl.cont?', averaged for the negative-moment regions of a continuous beam: I\u209C = 0.6I\u1D38\u1D2E + 0.4I\u2093 = 0.6('+fmt(AN.compDefl.ILB,0)+') + 0.4('+fmt(AN.compDefl.Ibare,0)+') = '+fmt(AN.compDefl.Icomp,0)+' in\u2074 (Commentary Eq. C-I3-5)':'')+'; everything else on the bare steel I\u2093 = '+fmt(AN.compDefl.Ibare,0)+
         ' in\u2074, and the two curves are summed.<br>Post-composite loads: <b>'+(post.length?post.join(', '):'none')+'</b>.'));
@@ -12582,3 +12916,3 @@ function runSensitivity(){
      closures hold its span / combination objects, so a replaced S left typed spans and factors unread */
-  const S0=S;S=JSON.parse(key);
+  const S0=S;S=JSON.parse(key);SB_PAT_ONLY=AN.pattern?[AN.pattern.worst.set]:[];   /* SBPT: each probe re-runs the governing live-load pattern only */
   const rows=[];
@@ -12596,3 +12930,3 @@ function runSensitivity(){
     }catch(e){}
-    try{pr.set(pr.v);computeAll();}catch(e){}
+    try{pr.set(pr.v);}catch(e){}
     return out;
@@ -12609,3 +12943,3 @@ function runSensitivity(){
   });
-  }finally{ S=S0;computeAll(); }
+  }finally{ S=S0;SB_PAT_ONLY=null;computeAll(); }
   rows.sort((a,b)=>b.span-a.span);
````

</details>

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- The list tables (`shared/list-input.js`) take fractions too, typed or pasted from Excel.
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
