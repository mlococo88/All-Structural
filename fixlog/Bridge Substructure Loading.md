# Fix log — Bridge Substructure Loading.html

Governing basis used for fixes: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024)

## 2026-10-04 — PR: claude/fix-subloads (PR #20: https://github.com/mlococo88/All-Structural/pull/20)

### F1. Minimum support length: Zone 2 percentage 100% → 150%   [calc change] [more conservative]
- **Where:** function `supportLength` (≈ line 1945 at time of fix). Anchor text: `pct = Z === 1 ? (As < 0.05 ? 75 : 100)`
- **Problem:** Zone 2 used 100% of N. Table 4.7.4.4-1 requires 150% for Zones 2, 3 and 4. Zone 2 bridges were under-required by one third.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 4.7.4.4, Table 4.7.4.4-1 (Zone 1, As < 0.05: ≥ 75%; Zone 1, As ≥ 0.05: 100%; Zones 2, 3, 4: 150%).
- **Before:**
  ```js
  const Z = SM.site.zone, As = SM.site.As, pct = Z === 1 ? (As < 0.05 ? 75 : 100) : Z === 2 ? 100 : 150, D = MODEL.dist, out = [];
  ```
- **After:**
  ```js
  const Z = SM.site.zone, As = SM.site.As, pct = Z === 1 ? (As < 0.05 ? 75 : 100) : 150, D = MODEL.dist, out = [];
  ```
- **Check case:** abutment end of a 200 ft unit, average pier height H = 20 ft, skew 0°, Zone 2.
  N = (8 + 0.02·200 + 0.08·20)(1 + 0.000125·0²) = 13.60 in.
  Before: pct = 100, N_req = 13.60 in. After: pct = 150, N_req = 20.40 in.
  Zone 1 (As = 0.12) is unchanged at 100% (13.60 in); Zone 3 is unchanged at 150% (20.40 in).
- **How verified:** the actual `supportLength` function was extracted from the old and new files and run in node (`sl_test.js`) with stubbed `P`/`MODEL`. The numbers above are its output. `node --check` on the inline script.
- **Other copies of this code:** none. (`abutment_calculator.html` has its own support-length check; not touched here.)

### F2. Dynamic ice: F = min(Fb, Fc) only when w/t ≤ 6   [calc change] [more conservative]
- **Where:** function `iceCalc` (≈ line 1728). Anchor text: `Fb = al > 15 ? Cn * p * t * t : Infinity, F =`
- **Problem:** for noses inclined more than 15°, F was always taken as the lesser of Fc and Fb. Art. 3.9.2.2 allows the lesser value only when w/t ≤ 6.0; for w/t > 6.0, F = Fc. Wide piers with inclined noses were under-loaded.
- **Governing provision:** AASHTO LRFD 10th Ed., Art. 3.9.2.2 (Eqs. 3.9.2.2-1 to -5).
- **Before:**
  ```js
  const wd = up.we, Ca = Math.sqrt(5 * t / wd + 1), Fc = Ca * p * t * wd, Cn = al > 15 ? 0.5 / Math.tan(rad(al - 15)) : Infinity, Fb = al > 15 ? Cn * p * t * t : Infinity, F = al > 15 ? Math.min(Fb, Fc) : Fc;
  ```
- **After:**
  ```js
  const wd = up.we, Ca = Math.sqrt(5 * t / wd + 1), Fc = Ca * p * t * wd, Cn = al > 15 ? 0.5 / Math.tan(rad(al - 15)) : Infinity, Fb = al > 15 ? Cn * p * t * t : Infinity, F = al > 15 && wd / t <= 6 ? Math.min(Fb, Fc) : Fc;   // 3.9.2.2: lesser of Fc and Fb only for w/t <= 6; F = Fc for w/t > 6
  ```
  Display: a `w/t` row was added to the ice table in `iceHtml` (just above the "Dynamic ice force F" row), and the manual sentence "otherwise the lesser of F<sub>c</sub> and F<sub>b</sub> = C<sub>n</sub>pt²." now ends "… when w/t ≤ 6 (F = F<sub>c</sub> when w/t > 6)."
- **Check case:** t = 1.0 ft, p = 24 ksf, α = 45°.
  - w = 8 ft (w/t = 8): Ca = √(5·1/8 + 1) = 1.2748; Fc = 1.2748·24·1·8 = 244.75 kip; Cn = 0.5/tan 30° = 0.8660; Fb = 0.8660·24·1² = 20.78 kip. Before: F = 20.78 kip. After: F = 244.75 kip.
  - w = 5 ft (w/t = 5): Fc = 1.4142·24·1·5 = 169.71 kip, Fb = 20.78 kip. Before and after: F = 20.78 kip (unchanged).
- **How verified:** the actual `const wd = up.we, …` line was extracted from both files and run in node (`sl_test.js`). `node --check` on the inline script.
- **Other copies of this code:** none known.

### F3. At-rest earth pressure: EH load factors 1.35/0.90   [calc change] [less conservative for at-rest abutments with the default factors]
- **Where:** function `comboComps` (the live combination engine, ≈ line 2725). Anchor text: `const EH = ((P.units[k].earth || {}).method === 'atrest')`
- **Problem:** abutments set to "At rest, k₀" used the active EH factors 1.50/0.90. Table 3.4.1-2 gives 1.35/0.90 for at-rest earth pressure.
- **Governing provision:** AASHTO LRFD 10th Ed., Table 3.4.1-2 (EH: active 1.50/0.90; at-rest 1.35/0.90).
- **Before:**
  ```js
  const EH = [nz(br.ehMax) || 1.5, nz(br.ehMin) || 0.9], EV = [nz(br.evMax) || 1.35, nz(br.evMin) || 1.0], ES = [nz(br.esMax) || 1.5, nz(br.esMin) || 0.75];
  ```
- **After:**
  ```js
  const EH = ((P.units[k].earth || {}).method === 'atrest') ? [nz(br.ehAtMax) || 1.35, nz(br.ehAtMin) || 0.9] : [nz(br.ehMax) || 1.5, nz(br.ehMin) || 0.9] /* Table 3.4.1-2: EH at-rest 1.35/0.90, active 1.50/0.90 */, EV = [nz(br.evMax) || 1.35, nz(br.evMin) || 1.0], ES = [nz(br.esMax) || 1.5, nz(br.esMin) || 0.75];
  ```
  Supporting edits:
  - `defP` patch in `patchEarth`: added `ehAtMax: 1.35, ehAtMin: 0.90` after `ehMin: 0.90,`.
  - `paneBridge` patch: added inputs `fld('γ<sub>EH</sub> max, at rest', 'br.ehAtMax') + fld('γ<sub>EH</sub> min, at rest', 'br.ehAtMin')` after the `br.ehMin` field. The note now reads "(active EH; at-rest EH applies to abutments set to k₀)".
  - The earth-tab note `Load factors: EH …` shows the at-rest pair for an at-rest abutment.
  - The `basisExtra` "Backfill" row adds "(at rest x/y)" when any abutment uses k₀.
  - Saved data: the new `br.ehAtMax` / `br.ehAtMin` fields are optional. Old projects without them get 1.35/0.90 through the `|| 1.35` / `|| 0.9` fallback. No key or format change.
- **Check case:** one abutment unit, Strength I with LL off, unfactored DC = 150 kip, DW = 10, SH = 20, EH = 40 (all same sign).
  - Before (k₀): max = 1.25·150 + 1.50·10 + 20 + **1.50**·40 = 282.50; min = 0.90·150 + 0.65·10 + 20 + 0.90·40 = 197.50.
  - After (k₀): max = 187.5 + 15 + 20 + **1.35**·40 = 276.50; min = 197.50 (unchanged).
  - Rankine/Coulomb abutments: unchanged (282.50 / 197.50).
- **How verified:** `lfOf`, `comboComps` and `comboEval` were extracted from both files and run in node with stubbed loads (`sl_test.js`). `node --check` on the inline script.
- **Note:** the older `combine` wrapper in the "combinations" block of the earth section (`const pf = (v, gg, hi) => …`) still uses the active pair. That wrapper is superseded by the final `combine = function (k)` that calls `comboComps`, so it is not used. It was left unchanged, per the instruction not to refactor the `combine` monkey-patches.
- **Other copies of this code:** none.

### F4. Shrinkage load factor γSH option (0.5 with gross stiffness)   [calc change, opt-in] [no result change with the default]
- **Where:** function `comboComps` (≈ line 2733). Anchor text: `fix(p4.SH && sc(p4.SH,`
- **Problem:** SH was always combined at γ = 1.0. Table 3.4.1-3 gives γSH = 0.50 for substructures analysed with gross stiffness I_g, and 1.0 with I_effective. The tool's own column stiffness factor `br.Ifac` defaults to 1.0 (that is, gross I_g), but the analysis basis is the engineer's decision, so the default stays at 1.0 (old behaviour; conservative).
- **Governing provision:** AASHTO LRFD 10th Ed., Table 3.4.1-3 (substructures supporting non-segmental superstructures: CR, SH using I_g 0.50; using I_effective 1.00).
- **Before:**
  ```js
  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); fix(p4.SH, 'SH');
  ```
- **After:**
  ```js
  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); fix(p4.SH && sc(p4.SH, num(br.gSH) === 0.5 ? 0.5 : 1.0), 'SH');   // γSH, Table 3.4.1-3: 0.5 with I_g, 1.0 with I_eff
  ```
  New input in the Temperature section (after "Shrinkage + creep strain"):
  `fld('γ<sub>SH</sub> (Table 3.4.1-3)', 'br.gSH', '', 'sel', { options: [['1.0', '1.0 (substructure analysed with I_eff)'], ['0.5', '0.5 (substructure analysed with gross I_g)']] })`.
  The "Analysis options" basis row now prints `γSH = 1.00/0.50 (Table 3.4.1-3)`. The `br.gSH` field is optional; missing or blank = 1.0.
- **Check case:** same as F3 with k₀ and γSH = 0.5: max = 187.5 + 15 + 0.5·20 + 54 = 266.50 (was 276.50 with γSH = 1.0); min = 135 + 6.5 + 10 + 36 = 187.50 (was 197.50). With the default (blank / 1.0), the results are identical to before.
- **How verified:** node run of the extracted `comboComps` (`sl_test.js`).
- **Other copies of this code:** the superseded earlier `combine` versions (≈ lines 1761, 1961, 2093) add SH at 1.0. They are not used by the final engine and were left unchanged (no refactor of the monkey-patches).

## Open items (not changed)
- O1. **Service IV wind pair (0.75V with γWS = 1.00).** Line `const vLS = key => key === 'III' ? nz(P.br.V) : key === 'V' ? 80 : key === 'SI' ? 70 : 0.75 * nz(P.br.V);` and `c.gws = 1.0`. My understanding of the 8th Ed.+ framework (Table 3.8.1.1.2-1 Service IV = 0.75V; Table 3.4.1-1 Service IV γWS = 1.00) says this is consistent, so I did not change it. I could not open the 10th Ed. text from this environment. — Engineer to confirm against the 10th Ed. Table 3.8.1.1.2-1 and Table 3.4.1-1. The file's own PENDING item for this is left in place.
- O2. **γSH default.** The default stays at 1.0. Because `br.Ifac` defaults to 1.0 (gross I_g), Table 3.4.1-3 would give 0.5 for a default model. — Engineer to decide whether the default should follow `Ifac` (for example 0.5 when Ifac = 1.0).
- O3. **EE I EH factor (`gEHEQ`, default 1.0).** Table 3.4.1-1 lists γp for EH in EE I. Not changed (EOR judgment, review item 5).
- O4. The `combine` monkey-patch chain was not refactored (by instruction).

## 2026-10-04 — PR: claude/step1-group2 (PR #31: https://github.com/mlococo88/All-Structural/pull/31)

### F5. "← All tools" link + shared project info (HANDOFF.md §4.1)   [feature (no result change)]

- **Type:** feature (no result change). No formulas, factors, units, code references, storage keys or saved-data formats were changed.
- **What:** a small "← All tools" link to `tools.html` (`target="_top"`, hidden in print), and two buttons, **Use shared project info** and **Share project info**, in the Project tab. Share publishes `bridgeSuite.v1.projectMeta` (`_schema:"bridge-project-meta"`) with the tool's own fields, and `""` for fields it lacks. Use reads it with `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm dialog listing each field that will be overwritten (old → new), writes only this tool's fields, never blanks a field when the shared value is blank, and writes through the tool's normal path (sets the input and dispatches a bubbling `input` event, so the tool's own handler updates its state and autosaves).
- **Field mapping (shared `fields` key → this tool's input):**

| shared field | this tool |
|---|---|
| `projectName` | `#f_meta_name` |
| `bridgeId` | — (not in this tool; shared as `""`, ignored on Use) |
| `jobNo` | `#f_meta_num` |
| `client` | — (not in this tool; shared as `""`, ignored on Use) |
| `location` | — (not in this tool; shared as `""`, ignored on Use) |
| `preparedBy` | `#f_meta_by` |
| `checkedBy` | `#f_meta_chk` |
| `date` | `#f_meta_date` |

- **Governing provision:** none (not a calculation change). Spec: HANDOFF.md §4.1 (channel) and §5 (helper).
- **Check case:** Share with Project name "Route 9 over Mill Brook", Job no. "J-4471", Prepared by "M. Lococo", Checked by "A. Checker", Date "2026-10-04"; then Use in another tool → the mapped fields show those values after one confirm; unmapped fields are unchanged. Calculation results before/after: identical (no calculation code touched).

**Edit 1 — link.** Where: page `<header>` (after the `.brand` block; anchor `<div class="hdr-spacer"></div>` before `id="btn-open"`).
- Before:
```html
  </div>
  <div class="hdr-spacer"></div>
  <div class="hdr-group">
    <button type="button" class="btn" id="btn-open">Open</button>
```
- After:
```html
  </div>
  <a class="bx-all-tools" href="tools.html" target="_top" title="Open the list of all tools">&larr; All tools</a>
  <div class="hdr-spacer"></div>
  <div class="hdr-group">
    <button type="button" class="btn" id="btn-open">Open</button>
```

**Edit 2 — buttons.** Where: `paneProject()`; anchor `fld('Checked by', 'meta.chk', '', 'text'))`.
- Before:
```js
+ fld('Designed by', 'meta.by', '', 'text') + fld('Checked by', 'meta.chk', '', 'text'))
```
- After:
```js
+ fld('Designed by', 'meta.by', '', 'text') + fld('Checked by', 'meta.chk', '', 'text')
      + `<div class="fld full" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-sm" id="bx-pm-use" title="Fill these fields from the project info shared by another tool">Use shared project info</button><button type="button" class="btn btn-sm" id="bx-pm-share" title="Share these project fields with the other tools">Share project info</button></div>`)
```

**Edit 3 — CSS.** Where: end of the first `<style>` block in `<head>` (inserted just before its `</style>`).
- Before: `</style>`
- After:
```css
/* "All tools" link */
.bx-all-tools { font-size: .82rem; color: var(--muted); text-decoration: none; white-space: nowrap; }
.bx-all-tools:hover { color: var(--blue); text-decoration: underline; }
@media print { .bx-all-tools { display: none !important; } }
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
  var TOOL='Bridge Substructure Loading', FILE='Bridge Substructure Loading.html';
  var MAP={ projectName:'#f_meta_name', bridgeId:'', jobNo:'#f_meta_num', client:'', location:'', preparedBy:'#f_meta_by', checkedBy:'#f_meta_chk', date:'#f_meta_date' }; // shared field -> this tool's input ('' = this tool has no such field)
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

## 2026-10-04 — PR: claude/conn-reactions-subloads (PR #37: https://github.com/mlococo88/All-Structural/pull/37)

### F6. Pull superstructure reactions from PS-Beam / ST-Girder (HANDOFF.md §4.4, channel `superReactions`)   [feature: hand-off (no result change)]
- **Where:** new IIFE `patchRxHandoff()` in the main script, directly above `/* ---------- start ---------- */`. Anchor text: `(function patchRxHandoff() {`
- **Problem:** none (feature). Approved step 2 of the cross-tool work.
- **Governing provision:** n/a. No formula, factor, default or unit changed. The only change to results is through the reaction inputs the user confirms in the dialog.
- **What it does:**
  - Reactions tab: **Pull from PS-Beam / ST-Girder** and **Import hand-off (JSON)** buttons next to "Clear all", a "New data available: <producer>, <time>" marker (`BridgeXfer.isNew('superReactions','subloads')`) and a dot on the Reactions side tab. Nothing is applied on page load.
  - The dialog lists every valid payload (the channel key and the `.by.psbeam` / `.by.stgirder` / `.by.mct` copies) so the user can choose the producer; shows producer, file, time, project, girder line, basis and the producer's `notes`; and lets the user map each incoming support to a SubLoads support (or skip it), choose the bearing row (back / ahead) at an expansion joint, choose the girders (same position as the source [default], all, interior, exterior, the source beam number, or custom), and choose **Replace** (default) or **Add to** the existing values. It lists every cell it will change as "old → new" and needs **Apply**.
  - Validation: `_schema` and `schemaVersion ≤ 1` (BridgeXfer), `factored:false` required, `perGirder` not false, force unit kip (kN and lb converted explicitly; anything else refused), length ft (m converted), every DC1/DC2/DW a finite number, each support has girders. Negative (uplift) values are allowed but listed as a warning. Two source supports mapped to the same SubLoads row are refused.
  - Apply writes only the confirmed `P.rx.data[k][j]` cells (`dc1/dc2/dw`, or `dc1a/dc2a/dwa` for the ahead row at a joint), in kip, unfactored, then records a source record in the **new optional field `P.rxSrc`** (producer, producerFile, producedAt, project, girder, position, mode, via, adoptedAt, targets; last 20 kept) and calls `BridgeXfer.markAdopted('superReactions','subloads',producedAt)`. "Clear all" also clears `P.rxSrc` once every reaction is zero.
  - Source shown: a "Hand-off sources" note and a "from <producer>, <time>" tag on each support heading on the Reactions tab; a note on each unit's Dead load chapter; and a "From hand-off: …" line in the report's "Superstructure reactions" basis row.
- **Mapping:**

| Hand-off | SubLoads |
|---|---|
| `supports[i].id` ("Support n", "Abut 1/2", "Pier n", or a unit name) | support k: default "Support n" → unit n−1, "Abut 1" → first, "Abut 2" → last, "Pier n" → unit n; user can change or skip |
| first / last source support at a joint unit | default "ahead" / "back" bearing row (user choice) |
| `girders[label=L].DC1 / DC2 / DW` (kip) | `P.rx.data[k][j].dc1 / dc2 / dw` (or `…a` ahead row), for each chosen girder j |
| `girderLine.position` (or `girders[].position`) | default girder set: interior → G2…G(n−1); exterior → G1 and Gn |
| `producer`, `producedAt`, … | `P.rxSrc[]` (new optional field) |
| `liveLoad` | not used (SubLoads computes its own live load); shown only through `notes` |

- **Before:**
```js
/* ---------- start ---------- */
```
- **After:** this block inserted before that line:
```js
/* ---------- superstructure reactions hand-off (HANDOFF.md §4.4, channel superReactions) ----------
   Reactions tab: "Pull from PS-Beam / ST-Girder" (with a new-data marker) and "Import hand-off (JSON)".
   Nothing is applied on page load. The dialog shows the source and every cell it will overwrite, and
   the user maps the incoming girder line to SubLoads supports, bearing rows and girders. Only the
   confirmed P.rx.data cells change; the source is kept in the new optional field P.rxSrc and shown on
   the Reactions tab, the Dead load tab and the report. Values stay unfactored, in kip. */
(function patchRxHandoff() {
  const CH = 'superReactions', SCH = 'bridge-super-reactions', RID = 'subloads';
  const BY = ['psbeam', 'stgirder', 'mct'];
  const TOKIP = { kip: 1, kips: 1, k: 1, kn: 1 / 4.4482216152605, lb: 0.001, lbs: 0.001, lbf: 0.001 };   // force unit -> kip
  const TOFT = { ft: 1, feet: 1, m: 1 / 0.3048 };                                                          // length unit -> ft
  const LBL = { dc1: 'DC1', dc2: 'DC2', dw: 'DW' };
  const BX = () => window.BridgeXfer;
  const when = iso => { const d = new Date(iso); return isNaN(d) ? String(iso || '?') : d.toLocaleString(); };
  const r3 = v => Math.round(v * 1000) / 1000;
  let DLG = null;   // open dialog state

  /* every published payload on the channel: the latest, plus the per-producer copies */
  function candidates() {
    const out = [], seen = {}, errs = [];
    if (!BX()) return { list: out, errs: ['The hand-off helper is not available in this browser.'] };
    const add = (r, via) => { if (r.ok) { const p = r.payload, key = (p.producer || '') + '|' + (p.producedAt || ''); if (!seen[key]) { seen[key] = 1; out.push(p); } } else if (!r.empty) errs.push(`${via}: ${r.error}`); };
    add(BX().read(CH, SCH, 1), 'latest hand-off');
    BY.forEach(id => add(BX().read(`${CH}.by.${id}`, SCH, 1), `copy from ${id}`));
    out.sort((a, b) => String(b.producedAt || '').localeCompare(String(a.producedAt || '')));
    return { list: out, errs };
  }
  /* validate one payload and convert it to kip / ft; returns { err } or { sups, labels, warns } */
  function check(p) {
    const f = Number.isFinite;
    if (!p || p._schema !== SCH) return { err: `wrong data type (${(p && p._schema) || 'none'}), expected ${SCH}` };
    if (!(p.schemaVersion <= 1)) return { err: `newer format (v${p.schemaVersion}) than this tool supports (v1)` };
    if (p.factored !== false) return { err: p.factored === true ? 'the reactions are factored; SubLoads needs unfactored DC1, DC2 and DW' : 'the payload does not state that the reactions are unfactored (factored:false)' };
    if (p.perGirder === false) return { err: 'the reactions are not per girder' };
    const u = p.units || {}, kf = TOKIP[String(u.force || '').trim().toLowerCase()], lf = TOFT[String(u.length || 'ft').trim().toLowerCase()];
    if (!kf) return { err: `force unit "${u.force || 'not stated'}" is not one SubLoads converts (kip, kN, lb)` };
    if (!lf) return { err: `length unit "${u.length}" is not one SubLoads converts (ft, m)` };
    if (!Array.isArray(p.supports) || !p.supports.length) return { err: 'there are no supports in the hand-off' };
    const warns = [], labels = [], sups = [];
    if (kf !== 1) warns.push(`Forces converted from ${u.force} to kip (× ${kf.toFixed(6)}).`);
    for (let i = 0; i < p.supports.length; i++) {
      const s = p.supports[i] || {}, id = String(s.id == null ? `Support ${i + 1}` : s.id), x = s.x == null ? NaN : +s.x;
      if (s.x != null && !f(x)) return { err: `support ${id}: x is not a number` };
      if (!Array.isArray(s.girders) || !s.girders.length) return { err: `support ${id}: no girders` };
      const gs = [];
      for (const g of s.girders) {
        const lab = String((g && g.label) || 'girder'), v = {};
        for (const c of ['DC1', 'DC2', 'DW']) { const n = g ? g[c] : undefined; if (typeof n !== 'number' || !f(n)) return { err: `support ${id}, ${lab}: ${c} is not a valid number` }; v[c.toLowerCase()] = n * kf; }
        if (v.dc1 < 0 || v.dc2 < 0 || v.dw < 0) warns.push(`${id}, ${lab}: a negative (uplift) dead-load reaction is included.`);
        if (labels.indexOf(lab) < 0) labels.push(lab);
        gs.push({ label: lab, position: g.position || '', ...v });
      }
      sups.push({ id, x: f(x) ? x * lf : null, girders: gs });
    }
    return { sups, labels, warns };
  }
  /* default SubLoads support for a source support id; -1 = skip */
  function defTarget(id, i, n) {
    const s = String(id), nSup = P.units.length; let m;
    if ((m = /support\s*(\d+)/i.exec(s))) { const k = +m[1] - 1; return k >= 0 && k < nSup ? k : -1; }
    if ((m = /abut\w*\.?\s*(\d+)/i.exec(s))) return +m[1] === 1 ? 0 : nSup - 1;
    if ((m = /pier\s*(\d+)/i.exec(s))) { const k = +m[1]; return k > 0 && k < nSup - 1 ? k : -1; }
    const k = P.units.findIndex(u => u.name === s); return k >= 0 ? k : (i < nSup ? i : -1);
  }
  const isJoint = k => { const G = MODEL.G; return !!(G && G.sup && G.sup[k] && G.sup[k].joint); };
  const nb = () => ((P.rx.data || [])[0] || []).length;
  function presetGirders(preset, pos, idx) {
    const n = nb(), all = [...Array(n)].map((_, j) => j), ext = n > 1 ? [0, n - 1] : [0], int = all.filter(j => j > 0 && j < n - 1);
    if (preset === 'all') return all; if (preset === 'ext') return ext; if (preset === 'int') return int.length ? int : all;
    if (preset === 'one') return idx >= 1 && idx <= n ? [idx - 1] : [];
    return pos === 'exterior' ? ext : (int.length ? int : all);   // 'pos': girders of the same position
  }
  function gList(js) { return js.length ? js.map(j => `G${j + 1}`).join(', ') : 'none'; }

  /* ---------- dialog ---------- */
  function openDialog(list, via, errs) {
    const G = MODEL.G; if (!G || G.E.length || !(P.rx.data || []).length) { flash('Fix the bridge input errors on the Summary tab first.', 'fail'); return; }
    DLG = { list, via, errs: errs || [], pi: 0 }; pickSource(0);
    let m = $('#rxh-modal'); if (!m) { m = document.createElement('div'); m.className = 'modal'; m.id = 'rxh-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); }
    m.hidden = false; renderDialog();
  }
  function pickSource(pi) {
    const p = DLG.list[pi], c = check(p);
    DLG.pi = pi; DLG.p = p; DLG.c = c; DLG.gl = 0;
    if (c.err) return;
    const gl = p.girderLine || {}, g0 = c.sups[0].girders[0];
    DLG.pos = gl.position || g0.position || 'interior'; DLG.idx = +gl.beamIndex || 0;
    DLG.preset = 'pos'; DLG.gir = presetGirders('pos', DLG.pos, DLG.idx); DLG.mode = 'replace';
    DLG.map = c.sups.map((s, i) => { const k = defTarget(s.id, i, c.sups.length); return { k, side: i === 0 && c.sups.length > 1 ? 'ahead' : 'back' }; });
  }
  function plan() {   // the cells that will change: [{k, side, j, key, old, val}]
    const c = DLG.c, out = [], lab = c.labels[DLG.gl], dup = {};
    let err = '';
    c.sups.forEach((s, i) => { const t = DLG.map[i]; if (t.k < 0) return; const side = isJoint(t.k) ? t.side : 'back', tag = `${t.k}.${side}`;
      if (dup[tag]) err = `${s.id} and ${dup[tag]} both map to ${P.units[t.k].name}${isJoint(t.k) ? ` (${side} row)` : ''}. Map each to a different support or row, or skip one.`; dup[tag] = s.id;
      const g = s.girders.find(x => x.label === lab); if (!g) return;
      DLG.gir.forEach(j => ['dc1', 'dc2', 'dw'].forEach(c0 => { const key = side === 'ahead' ? c0 + 'a' : c0, row = P.rx.data[t.k][j], old = nz(row[key]);
        out.push({ k: t.k, side, j, key, c0, old, val: r3(DLG.mode === 'add' ? old + g[c0] : g[c0]), src: s.id }); })); });
    if (!err && !out.length) err = 'Nothing selected: map at least one support and pick at least one girder.';
    return { cells: out, err };
  }
  function renderDialog() {
    const m = $('#rxh-modal'), D = DLG, p = D.p, c = D.c;
    const srcSel = D.list.length > 1 ? `<h3>Source</h3>${D.list.map((q, i) => `<label style="display:flex;gap:6px;align-items:center;font-size:.9rem"><input type="radio" name="rxh-src" data-rxh="src" value="${i}"${i === D.pi ? ' checked' : ''}> ${esc(BX().describe(q))}${q.girderLine && q.girderLine.label ? `, girder ${esc(q.girderLine.label)}` : ''}</label>`).join('')}` : '';
    let h = `<div class="modal-box" style="width:min(760px,96vw)"><h2>Pull superstructure reactions</h2>${srcSel}`;
    h += `<table class="mini-t" style="margin-top:8px"><tbody><tr><td class="lbl">Producer</td><td>${esc(p.producer || '?')}${p.producerFile ? ` (${esc(p.producerFile)})` : ''}</td></tr><tr><td class="lbl">Produced</td><td>${esc(when(p.producedAt))}</td></tr><tr><td class="lbl">Project</td><td>${esc([p.project && p.project.name, p.project && p.project.bridgeId].filter(Boolean).join(', ') || '(not stated)')}</td></tr>`;
    if (!c.err) h += `<tr><td class="lbl">Girder line</td><td>${esc((p.girderLine && p.girderLine.label) || c.labels.join(', '))}${D.pos ? ` (${esc(D.pos)})` : ''}</td></tr><tr><td class="lbl">Basis</td><td>Unfactored, kip, per girder; IM ${p.imIncluded ? 'included' : 'not included'}, DF ${p.dfIncluded ? 'included' : 'not included'}</td></tr>`;
    h += `</tbody></table>`;
    if (Array.isArray(p.notes) && p.notes.length) h += `<h3>Notes from ${esc(p.producer || 'the producer')}</h3><ul style="margin:0 0 0 18px;font-size:.88rem;color:var(--text-dim)">${p.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
    if (D.errs.length) h += `<p style="color:var(--warn);margin-top:6px">Not usable: ${esc(D.errs.join('; '))}</p>`;
    if (c.err) { h += `<p style="color:var(--fail);margin-top:10px"><b>Refused:</b> ${esc(c.err)}. Nothing will be changed.</p><div class="modal-foot"><button type="button" class="btn" id="rxh-cancel">Close</button></div></div>`; m.innerHTML = h; return; }
    if (c.warns.length) h += `<p style="color:var(--warn);margin-top:6px">${c.warns.map(esc).join('<br>')}</p>`;
    if (c.labels.length > 1) h += `<h3>Source girder</h3><select data-rxh="gl">${c.labels.map((l, i) => `<option value="${i}"${i === D.gl ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const opt = (k, sel) => `<option value="-1"${sel < 0 ? ' selected' : ''}>(skip)</option>` + P.units.map((u, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(u.name)}</option>`).join('');
    h += `<h3>Supports</h3><table class="mini-t"><thead><tr><th>From</th><th>DC1</th><th>DC2</th><th>DW</th><th>To SubLoads support</th><th>Bearing row</th></tr></thead><tbody>`;
    const lab = c.labels[D.gl];
    c.sups.forEach((s, i) => { const g = s.girders.find(x => x.label === lab), t = D.map[i];
      h += `<tr><td class="lbl">${esc(s.id)}${s.x != null ? ` <small>(x = ${f2(s.x)} ft)</small>` : ''}</td>${g ? ['dc1', 'dc2', 'dw'].map(k => `<td style="text-align:right">${f2(g[k])}</td>`).join('') : '<td colspan="3">(no value for this girder)</td>'}<td><select data-rxh="k" data-i="${i}">${opt(i, t.k)}</select></td><td>${t.k >= 0 && isJoint(t.k) ? `<select data-rxh="side" data-i="${i}"><option value="back"${t.side === 'back' ? ' selected' : ''}>back (span behind)</option><option value="ahead"${t.side === 'ahead' ? ' selected' : ''}>ahead (span ahead)</option></select>` : '<span style="color:var(--muted)">single row</span>'}</td></tr>`; });
    h += `</tbody></table>`;
    const n = nb(), presets = [['pos', `Same position as the source (${D.pos === 'exterior' ? 'exterior: G1 and G' + n : 'interior: G2 to G' + (n - 1)})`], ['all', 'All girders'], ['int', 'Interior girders only'], ['ext', 'Exterior girders only (G1, G' + n + ')']].concat(D.idx >= 1 && D.idx <= n ? [['one', `Only G${D.idx} (the source beam number)`]] : []).concat([['custom', 'Custom (tick below)']]);
    h += `<h3>Girders</h3><select data-rxh="preset">${presets.map(([v, l]) => `<option value="${v}"${v === D.preset ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select><div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px">${[...Array(n)].map((_, j) => `<label style="display:flex;gap:4px;align-items:center;font-size:.9rem"><input type="checkbox" data-rxh="g" value="${j}"${D.gir.indexOf(j) >= 0 ? ' checked' : ''}> G${j + 1}</label>`).join('')}</div>`;
    h += `<h3>Existing values</h3><label style="display:flex;gap:6px;align-items:center;font-size:.9rem"><input type="radio" name="rxh-mode" data-rxh="mode" value="replace"${D.mode === 'replace' ? ' checked' : ''}> Replace them</label><label style="display:flex;gap:6px;align-items:center;font-size:.9rem"><input type="radio" name="rxh-mode" data-rxh="mode" value="add"${D.mode === 'add' ? ' checked' : ''}> Add to them (for example the other span's share at a continuous pier)</label>`;
    const pl = plan();
    h += `<h3>This will overwrite</h3>`;
    if (pl.err) h += `<p style="color:var(--fail)">${esc(pl.err)}</p>`;
    else { const grp = {}; pl.cells.forEach(x => { const t = `${P.units[x.k].name}${isJoint(x.k) ? ` (${x.side} row)` : ''}, G${x.j + 1}`; (grp[t] = grp[t] || []).push(`${LBL[x.c0]} ${f2(x.old)} → ${f2(x.val)}`); });
      const ks = Object.keys(grp); h += `<div style="max-height:180px;overflow:auto;font-family:var(--mono,monospace);font-size:.8rem;border:1px solid var(--line,#ccc);border-radius:6px;padding:6px 8px">${ks.map(t => `${esc(t)}: ${esc(grp[t].join(', '))}`).join('<br>')}</div><p style="font-size:.85rem">${pl.cells.length} values (kip, unfactored) in ${ks.length} girder rows. Every other reaction is kept.</p>`; }
    h += `<div class="modal-foot"><button type="button" class="btn" id="rxh-cancel">Cancel</button><button type="button" class="btn btn-primary" id="rxh-apply"${pl.err ? ' disabled' : ''}>Apply</button></div></div>`;
    m.innerHTML = h;
  }
  function closeDialog() { const m = $('#rxh-modal'); if (m) { m.hidden = true; m.innerHTML = ''; } DLG = null; }
  function applyDialog() {
    const D = DLG, pl = plan(); if (pl.err) { flash(pl.err, 'fail'); return false; }
    pl.cells.forEach(x => { P.rx.data[x.k][x.j][x.key] = x.val; });
    const tg = {}; pl.cells.forEach(x => { const t = `${x.k}.${x.side}`; (tg[t] = tg[t] || { k: x.k, support: P.units[x.k].name, row: isJoint(x.k) ? x.side : '', from: x.src, girders: [] }); if (tg[t].girders.indexOf(x.j + 1) < 0) tg[t].girders.push(x.j + 1); });
    const p = D.p, rec = { producer: p.producer || '', producerFile: p.producerFile || '', producedAt: p.producedAt || '', project: p.project || null,
      girder: D.c.labels[D.gl], position: D.pos, mode: D.mode, via: D.via, adoptedAt: new Date().toISOString(), targets: Object.values(tg) };
    P.rxSrc = (Array.isArray(P.rxSrc) ? P.rxSrc : []).concat([rec]).slice(-20);
    if (BX()) BX().markAdopted(CH, RID, p.producedAt || '');
    closeDialog(); buildSide(); recompute(); autosave();
    flash(`Reactions from ${rec.producer} applied: ${pl.cells.length} values.`);
    return true;
  }
  function pull() {
    const r = candidates();
    if (!r.list.length) { alert(r.errs.length ? `Cannot pull the reactions: ${r.errs.join('; ')}` : 'No superstructure reactions have been sent yet. In PS-Beam or ST-Girder click "Send reactions to Substructure Loading", then pull here.'); return; }
    openDialog(r.list, 'pull', r.errs);
  }
  function importFile(file) {
    if (!BX()) return;
    BX().importFile(file, SCH, 1, r => { if (r.error) { alert(`Cannot import ${file.name}: ${r.error}`); return; } openDialog([r.payload], 'file: ' + file.name, []); });
  }

  /* ---------- source records: text used by the Reactions tab, Dead load tab and report ---------- */
  function srcText(rec, k) {
    const t = (rec.targets || []).filter(x => k == null || x.k === k);
    const where = t.map(x => `${esc(x.support)}${x.row ? ` (${esc(x.row)} row)` : ''} G${(x.girders || []).join(', G')}`).join('; ');
    return `${esc(rec.producer)}${rec.producerFile ? ` (${esc(rec.producerFile)})` : ''}, produced ${esc(when(rec.producedAt))}, girder ${esc(rec.girder)}${rec.position ? ` (${esc(rec.position)})` : ''}, ${rec.mode === 'add' ? 'added to existing values' : 'replaced'}${where ? `: ${where}` : ''}`;
  }
  const recsFor = k => (Array.isArray(P.rxSrc) ? P.rxSrc : []).filter(r => (r.targets || []).some(x => x.k === k));
  const css = document.createElement('style'); css.textContent = `.itab.bx-new::after { content: ' \\2022'; color: var(--warn); } .rxh-new { color: var(--warn); font-size: .8rem; font-weight: 600; align-self: center; }`; document.head.appendChild(css);
  const pr = paneRx; paneRx = function () {
    let h = pr(); const isNew = BX() ? BX().isNew(CH, RID) : false; let latest = null;
    if (isNew) { const r = BX().read(CH, SCH, 1); if (r.ok) latest = r.payload; }
    const btns = `<button type="button" class="btn btn-sm" id="rx-pull" title="Pull the unfactored girder-line reactions sent by PS-Beam or ST-Girder (asks first)">Pull from PS-Beam / ST-Girder</button><button type="button" class="btn btn-sm" id="rx-hf-imp" title="Import a superReactions hand-off JSON file (asks first)">Import hand-off (JSON)</button><input type="file" id="rx-hf-in" accept=".json,application/json" hidden>${isNew ? `<span class="rxh-new">New data available${latest ? `: ${esc(latest.producer || '')}, ${esc(when(latest.producedAt))}` : ''}</span>` : ''}`;
    h = h.replace('id="rx-clear">Clear all</button>', 'id="rx-clear">Clear all</button>' + btns);
    const recs = Array.isArray(P.rxSrc) ? P.rxSrc : [];
    if (recs.length) h = h.replace(/(id="rx-hf-in"[^>]*>[\s\S]*?<\/div>)/, `$1<p class="note" style="padding:6px 0 0"><b>Hand-off sources</b> (values may have been edited since):<br>${recs.map(r => srcText(r)).join('<br>')}</p>`);
    let pos = 0; (P.units || []).forEach((u, k) => { const rs = recsFor(k), tag = `<div class="sec-h">${esc(u.name)}`; let i = h.indexOf(tag, pos);
      while (i >= 0 && !/[< ]/.test(h.charAt(i + tag.length))) i = h.indexOf(tag, i + 1);   // "Pier 1" must not match "Pier 10"
      if (i < 0) return; const e = h.indexOf('</div>', i); pos = e;
      if (!rs.length) return; const r = rs[rs.length - 1], ins = ` <small title="${esc(srcText(r, k).replace(/<[^>]+>/g, ''))}">from ${esc(r.producer)}, ${esc(when(r.producedAt))}</small>`; h = h.slice(0, e) + ins + h.slice(e); pos = e + ins.length; });
    return h;
  };
  const bs = buildSide; buildSide = function () { bs(); const t = document.querySelector('.itab[data-pane="rx"]'); if (t) { const n = BX() ? BX().isNew(CH, RID) : false; t.classList.toggle('bx-new', n); t.title = n ? 'New superstructure reactions are available to pull' : ''; } };
  const dh = dlHtml; dlHtml = function () { const h = dh(), rs = recsFor(P.ui.sel); if (!rs.length) return h;
    return h.replace('Superstructure loads at the bearings</h3>', `Superstructure loads at the bearings</h3><p class="note" style="padding:0 0 6px">Reactions hand-off: ${rs.map(r => srcText(r, P.ui.sel)).join('; ')}.</p>`); };
  const be = basisExtra; basisExtra = function () { const h = be(), recs = Array.isArray(P.rxSrc) ? P.rxSrc : []; if (!recs.length) return h;
    return h.replace(/(<td class="lbl">Superstructure reactions<\/td><td>[\s\S]*?)(<\/td><\/tr>)/, `$1<br>From hand-off: ${recs.map(r => srcText(r)).join('<br>')}$2`); };
  document.addEventListener('click', e => {
    const t = e.target.closest ? e.target.closest('button, input') : null; if (!t) return;
    if (t.id === 'rx-pull') pull();
    else if (t.id === 'rx-hf-imp') { const i = $('#rx-hf-in'); if (i) i.click(); }
    else if (t.id === 'rxh-cancel') closeDialog();
    else if (t.id === 'rxh-apply') applyDialog();
    else if (t.id === 'rx-clear') { setTimeout(() => { const any = (P.rx.data || []).some(r => r.some(x => Object.keys(x).some(c => nz(x[c]) !== 0))); if (!any && P.rxSrc) { delete P.rxSrc; buildSide(); autosave(); } }, 0); }
  });
  document.addEventListener('change', e => {
    const t = e.target; if (t.id === 'rx-hf-in' && t.files && t.files[0]) { importFile(t.files[0]); t.value = ''; return; }
    if (!DLG || !t.dataset || !t.dataset.rxh) return; const D = DLG, w = t.dataset.rxh;
    if (w === 'src') pickSource(+t.value);
    else if (w === 'gl') D.gl = +t.value;
    else if (w === 'k') D.map[+t.dataset.i].k = +t.value;
    else if (w === 'side') D.map[+t.dataset.i].side = t.value;
    else if (w === 'preset') { D.preset = t.value; if (t.value !== 'custom') D.gir = presetGirders(t.value, D.pos, D.idx); }
    else if (w === 'g') { const j = +t.value; D.gir = t.checked ? [...new Set(D.gir.concat([j]))].sort((a, b) => a - b) : D.gir.filter(x => x !== j); D.preset = 'custom'; }
    else if (w === 'mode') D.mode = t.value;
    renderDialog();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && DLG) closeDialog(); });
  window.addEventListener('storage', e => { if (e.key && e.key.indexOf('bridgeSuite.v1.' + CH) === 0 && P.ui.itab === 'rx') buildSide(); else if (e.key && e.key.indexOf('bridgeSuite.v1.' + CH) === 0) { const t = document.querySelector('.itab[data-pane="rx"]'); if (t) t.classList.toggle('bx-new', BX() ? BX().isNew(CH, RID) : false); } });
  window.SubLoadsRxHandoff = { candidates, check, openDialog, applyDialog, closeDialog, plan, pull, state: () => DLG, defTarget };   // used by tests; no effect on results
})();
```
- **Saved data:** `subloads_v1` and the project file format are unchanged; `rxSrc` is a new optional top-level field. Older files open unchanged (no `rxSrc`); `openProject()` and the start-up merge keep unknown top-level fields, so the field survives Save/Open and autosave (tested).
- **Check case:** PS-Beam default project → Abut. 1 and Pier 1, G2–G4: DC1 114.785, DC2 18.000, DW 15.000 kip (hand check in the PR: DC1 = (0.825590 + 1.087500)·120/2 = 114.785).
- **How verified:** `node --check` on every plain inline script (3). jsdom end-to-end run with a shared localStorage stub: real sender buttons in psbeam/stgirder, then this pull / import / apply code; 44 checks pass, including the refusals (wrong `_schema`, `schemaVersion` 2, corrupt file, corrupt stored payload, factored payload, non-numeric DC1, unknown force unit), the kN conversion, add mode, choosing between two producers, autosave and Save/Open. With no hand-off, every tab of every unit (64 renders) and the report basis rows are byte-identical to the old file (origin/main 6761b2f). `git diff` for this file is additions only.
- **Other copies:** none (receiver code is only in this tool). BridgeXfer v1 unchanged.
- **Open items:** the dialog's "Same position as the source" default applies one designed girder line to every girder of that position; the engineer decides whether that is appropriate (exterior girders usually carry different DC2/DW).

## 2026-10-05 — PR: claude/conn-subloads-abutment (PR #39: https://github.com/mlococo88/All-Structural/pull/39)

### F7. Send abutment loads to the abutment calculator (HANDOFF.md §4.5, channel `abutmentLoads`)   [feature: hand-off (no result change)]
- **Where:** main script, directly after the "Export abutments" click handler. Anchor text: `document.addEventListener('click', e => { if (e.target.id === 'btn-abx') exportAbutments(); });`
- **Problem:** none (feature). AUDIT S12 / D8: the `subloads-abutment-v1` export had no importer.
- **Governing provision:** n/a. No formula, factor, default or unit changed. `abutExportData()` and the "Export abutments" file are unchanged.
- **What it does:** two header buttons after "Export abutments": **Send to Abutment Calculator** (`BridgeXfer.publish('abutmentLoads', …)`) and **Export hand-off (JSON)** (`BridgeXfer.exportFile`). The payload is `abutExportData()` with its top-level fields kept and the envelope added: `_schema:"bridge-abutment-loads"`, `schemaVersion:1`, `producer:"Bridge Substructure Loading"`, `producerFile`, `project:{name, bridgeId}` (the export's `project` block moves to `meta`), `units` (the export's units plus `bearingPad:"in"`, `shearModulus:"ksi"`, `unitWeight:"kcf"`, `windSpeed:"mph"`, `temperature:"degF"`, `angle:"deg"`, `elevation:"ft"`), `factored:false`, `perGirder:true`, `imIncluded:true`, `dfIncluded:true`, `multiplePresenceIncluded:true`, `basis` and `notes` (the LL basis and the sign convention in words). Abutments that could not be exported are named in `notes`.
- **Before:**
```js
document.addEventListener('click', e => { if (e.target.id === 'btn-abx') exportAbutments(); });
```
- **After:** that line, followed by:
```js
/* ---------- abutment loads hand-off (HANDOFF.md §4.5, channel abutmentLoads) ----------
   "Send to Abutment Calculator" publishes the subloads-abutment-v1 export above (abutExportData, unchanged)
   wrapped in the BridgeXfer envelope; "Export hand-off (JSON)" writes the same payload to a file.
   The "Export abutments" file is unchanged. Nothing here changes a SubLoads result. */
function abutHandoffPayload() {
  const G = MODEL.G; if (!G || G.E.length) return { err: 'Fix the input errors on the Summary tab first.' };
  if (!P.units.some(u => u.type === 'abut')) return { err: 'This bridge has no abutment units to send.' };
  let j; try { j = abutExportData(); } catch (e) { return { err: 'The abutment export failed: ' + e.message }; }
  const good = j.abutments.filter(a => !a.error);
  if (!good.length) return { err: 'No abutment could be exported: ' + j.abutments.map(a => `${a.name}: ${a.error}`).join('; ') };
  const sp = window.BridgeXfer && BridgeXfer.sharedProject ? BridgeXfer.sharedProject() : null;
  const p = Object.assign({}, j, {
    _schema: 'bridge-abutment-loads', schemaVersion: 1, producer: 'Bridge Substructure Loading', producerFile: 'Bridge Substructure Loading.html',
    project: { name: P.meta.name || '', bridgeId: (sp && sp.bridgeId) || '' }, meta: j.project,
    units: Object.assign({}, j.units, { bearingPad: 'in', shearModulus: 'ksi', unitWeight: 'kcf', windSpeed: 'mph', temperature: 'degF', angle: 'deg', elevation: 'ft' }),
    factored: false, perGirder: true, imIncluded: true, dfIncluded: true, multiplePresenceIncluded: true,
    basis: { LL: 'LL+IM bearing reactions per girder from the SubLoads lane search (all loaded lanes, IM and multiple presence included); not per lane', horizontal: 'BR, TU, CR/SH, WS, WL, FR, EQ are this abutment\'s stiffness share, split equally among the girders', signs: 'P + down; Vx + toward the span (toward the toe); Vy + left looking ahead station; y + left looking ahead station' },
    notes: [
      'Unfactored loads in kip; lengths in ft unless the field name says otherwise.',
      'LL+IM values are total bearing reactions per girder with IM and multiple presence already included (not per lane).',
      'Vx is + toward the span (toward the toe); Vy and girder offsets y are + to the left looking ahead station; P is + downward.',
      'Horizontal forces are already this abutment\'s share (stiffness distribution in SubLoads), split equally among the girders.',
      'Earth pressure, soil and backfill properties are not sent: the abutment calculator computes them.'].concat(j.abutments.filter(a => a.error).map(a => `${a.name} was not exported: ${a.error}`)) });
  return { p, n: good.length };
}
(function patchAbxHandoff() {
  const g = document.querySelector('.hdr-group'), ax = document.getElementById('btn-abx');
  if (g && ax && !document.getElementById('btn-abx-send')) {
    const mk = (id, txt, tip) => { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn'; bt.id = id; bt.textContent = txt; bt.title = tip; return bt; };
    const s = mk('btn-abx-send', 'Send to Abutment Calculator', 'Send to other tools: publish the abutment loads (channel abutmentLoads) for "Pull from SubLoads" in the abutment design calculator');
    const x = mk('btn-abx-hf', 'Export hand-off (JSON)', 'Write the abutmentLoads hand-off to a file, for "Import hand-off (JSON)" in the abutment design calculator');
    g.insertBefore(x, ax.nextSibling); g.insertBefore(s, x);
  }
})();
document.addEventListener('click', e => {
  const id = e.target && e.target.id; if (id !== 'btn-abx-send' && id !== 'btn-abx-hf') return;
  if (!window.BridgeXfer) return flash('The hand-off helper is not available in this browser.', 'fail');
  const b = abutHandoffPayload(); if (b.err) return flash(b.err, 'fail');
  if (id === 'btn-abx-hf') { const r = BridgeXfer.exportFile('abutmentLoads', Object.assign({}, b.p, { producedAt: new Date().toISOString() })); return r.error ? flash(r.error, 'fail') : flash(`Exported the abutment loads hand-off (${b.n} abutment${b.n > 1 ? 's' : ''}).`); }
  const r = BridgeXfer.publish('abutmentLoads', b.p, 'Bridge Substructure Loading', 'Bridge Substructure Loading.html');
  if (r.error) return flash(r.error, 'fail');
  flash(`Sent ${b.n} abutment${b.n > 1 ? 's' : ''} to the abutment calculator. Open it and click "Pull from SubLoads".`);
});
```
- **Mapping:** see `fixlog/abutment_calculator.md` F12 (receiver side).
- **Check case:** default project (three spans 110/140/110 ft, 5 girders, skew 15°), Abut. 1, G1: DC1 43.6 + DC2 13.5 = 57.1 kip, DW 8.2 kip, LL+IM (concurrent) 65.95 kip; Σ over 5 girders: DC 295.7, DW 41.0, LL+IM 300.73 kip.
- **How verified:** `node --check` on every plain inline script (3). jsdom with a shared localStorage stub: "Send" writes `bridgeSuite.v1.abutmentLoads` and `.updatedAt` (= `producedAt`); "Export hand-off (JSON)" writes the same `abutments`; `abutExportData()` and the "Export abutments" file are identical to the old file (apart from the `exported` time stamp). See abutment_calculator F12 for the end-to-end run.
- **Other copies:** BridgeXfer v1 (unchanged) is in both tools. The mapping code is only in the receiver.
- **Open items:** see the PR (seismic connection force, wind per limit state, `calculatorInput.beams.mode:"positions"` vs the calculator's `"position"`).

## 2026-10-05 — PR: claude/conn-foundation-loads (PR #40: https://github.com/mlococo88/All-Structural/pull/40)

### F8. Send foundation loads (HANDOFF.md §4.6, channel `foundationLoads`)   [feature: hand-off (no result change)]
- **Where:** main script, a new IIFE just before the start-up block; anchor text `/* ---------- start ---------- */` (the new code ends immediately before it). The header button is added by the IIFE (inserted before `#btn-dxf`).
- **Problem:** none (feature).
- **Governing provision:** n/a. No formula, factor, default or unit changed. The code only calls `unitRes`, `comboComps` and `comboEval` (the functions behind the Combinations tab's concurrent design sets) and writes nothing into `P`.
- **What it does:** header **Send foundation loads** opens a dialog: unit, reference level (the unit's `Resultant` levels among top of footing / bottom of footing / base of wall / point of fixity; default bottom of footing), limit states (default all that apply to the unit), sign convention and a preview. **Send to other tools** publishes (`BridgeXfer.publish`, plus a copy at `bridgeSuite.v1.foundationLoads.by.subloads`); **Export hand-off (JSON)** writes the same payload to a file. For each limit state the cases are `comboEval(k, c, q, ±1)` for q = P, M_t, M_l at the chosen level (the concurrent set for each extreme); identical sets are merged.
- **Mapping:**

| Payload field | SubLoads (`Resultant, <level>`) |
|---|---|
| `P` (kip, + down) | Axial |
| `Vx` (normal to the bearing line, + ahead station) | V_l |
| `Vy` (along the bearing line, + left looking ahead station) | V_t |
| `Mx` (+ moves the resultant toward +y) | M_t (about the centre of the cap length; abutment: about the abutment centreline) |
| `My` (+ moves the resultant toward +x) | M_l (about CL bearing line for piers; about the footing centre at abutment footing levels) |
| `factored` | `true` for Strength I–V, Extreme Event I/II and the construction stage; `false` for Service I, IV |
| `element` | `{ type: abutment / bent (multi-column, pile) / pier (hammerhead, wall), label: unit name, unitIndex }` |
| `includes` | `footingWeight` and `soilOverFooting` true at the bottom of the footing only; `earthPressure` true for abutments |

- **Before / After** (exact). Before: `/* ---------- start ---------- */` preceded by the end of the superReactions receiver IIFE (`})();`). After — inserted between them:
```js
/* ---------- foundation loads hand-off (HANDOFF.md §4.6, channel foundationLoads) ----------
   "Send foundation loads" opens a dialog: pick the unit, the level (reference point) and the limit states.
   For each limit state the payload carries the concurrent sets of the Combinations tab (comboEval with a
   target sign: P max/min, M_t max/min, M_l max/min, duplicates merged) at the chosen resultant level.
   SubLoads M_t -> Mx, M_l -> My, V_l -> Vx, V_t -> Vy (sign convention below). "Send to other tools"
   publishes; "Export hand-off (JSON)" writes the same payload to a file. Reads results only; nothing
   here changes a SubLoads result. Uses BridgeXfer v1 (top of this file). */
(function () {
  const CH = 'foundationLoads', SCH = 'bridge-foundation-loads', SID = 'subloads';
  const LEVELS = { 'top of footing': 'topOfFooting', 'bottom of footing': 'bottomOfFooting', 'base of wall': 'baseOfWall', 'point of fixity': 'pointOfFixity' };
  const ELT = { abut: 'abutment', mcb: 'bent', pile: 'bent', ham: 'pier', wall: 'pier' };
  const r3 = v => Math.round((+v || 0) * 1000) / 1000, strip = s => String(s).replace(/<[^>]+>/g, '');
  const SIGN = 'P + = downward (compression on the foundation). Axes are local to the unit: x is horizontal and normal to the bearing line, + ahead station; y is horizontal along the bearing line, + to the left looking ahead station. Vx, Vy = horizontal force on the foundation, + toward +x, +y (SubLoads V_l = Vx, V_t = Vy). Mx = moment about the x axis, + when it moves the resultant toward +y (more compression on the +y side), so e_y = Mx/P (SubLoads M_t). My = moment about the y axis, + when it moves the resultant toward +x, so e_x = My/P (SubLoads M_l).';
  function levels(k) {
    const r = unitRes(k); if (r.err) return [];
    return r.UM.defs.map(d => d.grp === 'Resultant' && (d.label.match(/^Axial, (.+)$/) || [])[1]).filter(l => l && LEVELS[l]);
  }
  function idx(defs, lev) { const f = lab => defs.findIndex(d => d.grp === 'Resultant' && d.label === `${lab}, ${lev}`); return { P: f('Axial'), Mt: f('M<sub>t</sub>'), Ml: f('M<sub>l</sub>'), Vt: f('V<sub>t</sub>'), Vl: f('V<sub>l</sub>') }; }
  function combos(k) { return COMBOS.filter(c => { try { return !!comboComps(k, c); } catch (e) { return false; } }); }
  const isFact = c => /^Str|^EE/.test(c.id);
  const lsName = c => c.id === 'StrC' ? 'Strength I (construction stage)' : c.name;
  function defLevel(k) { const L = levels(k); return L.includes('bottom of footing') ? 'bottom of footing' : L[0] || ''; }
  /* build the payload for unit k at level lev for the limit-state ids in ids */
  function build(k, lev, ids) {
    const G = MODEL.G; if (!G || G.E.length) return { err: 'Fix the input errors on the Summary tab first.' };
    const u = P.units[k]; if (!u) return { err: 'Pick a unit.' };
    const r = unitRes(k); if (r.err) return { err: `${u.name}: ${r.err}` };
    if (!LEVELS[lev] || !levels(k).includes(lev)) return { err: `${u.name} has no resultant at "${lev}".` };
    const q = idx(r.UM.defs, lev); if (Object.values(q).some(i => i < 0)) return { err: `${u.name}: the resultant at "${lev}" is incomplete.` };
    const cs = combos(k).filter(c => ids.includes(c.id)); if (!cs.length) return { err: 'Pick at least one limit state.' };
    const cases = [];
    cs.forEach(c => {
      const mine = [];
      [['P', 'P'], ['Mt', 'Mx (M_t)'], ['Ml', 'My (M_l)']].forEach(([key, lab]) => [1, -1].forEach(s => {
        const e = comboEval(k, c, q[key], s); if (!e) return; const v = e.v;
        const vals = { P: r3(v[q.P]), Vx: r3(v[q.Vl]), Vy: r3(v[q.Vt]), Mx: r3(v[q.Mt]), My: r3(v[q.Ml]) };
        const tag = `${lab} ${s > 0 ? 'max' : 'min'}`, same = mine.find(m => ['P', 'Vx', 'Vy', 'Mx', 'My'].every(f => m[f] === vals[f]));
        if (same) { same.governs.push(tag); return; }
        mine.push(Object.assign({ limitState: lsName(c), factored: isFact(c) }, vals, { governs: [tag], combination: e.used.join(' + ') }));
      }));
      mine.forEach(m => { m.governs = m.governs.join(', '); m.name = `${lsName(c)} — ${m.governs}`; m.id = `${c.id}:${m.governs}`; cases.push(m); });
    });
    if (!cases.length) return { err: 'No combination could be evaluated for this unit.' };
    const abut = u.type === 'abut', bot = lev === 'bottom of footing';
    const point = abut ? 'footing centre (moments about the footing centre)' : 'unit centre on the bearing line (centre of the cap length; the footing centre when the footing is centred under the unit)';
    const sp = window.BridgeXfer && BridgeXfer.sharedProject ? BridgeXfer.sharedProject() : null;
    const p = {
      _schema: SCH, schemaVersion: 1, producer: 'Bridge Substructure Loading', producerFile: 'Bridge Substructure Loading.html',
      project: { name: P.meta.name || '', bridgeId: (sp && sp.bridgeId) || '' },
      units: { force: 'kip', moment: 'kip-ft', length: 'ft' },
      element: { type: ELT[u.type] || 'pier', label: u.name, unitIndex: k },
      location: `${lev}, ${point}`,
      reference: { level: LEVELS[lev], point: abut ? 'footingCentre' : 'unitCentre' },
      includes: { footingWeight: bot, soilOverFooting: bot, earthPressure: abut },
      axes: { x: 'horizontal, normal to the bearing line, + ahead station' + (abut ? (k === 0 ? ' (toward the span for this abutment)' : ' (away from the span, toward the backfill, for this abutment)') : ''), y: 'horizontal, along the bearing line, + to the left looking ahead station' },
      signConvention: SIGN,
      cases,
      notes: [
        `${u.name} (${ELT[u.type] || u.type}), ${lev}. One case per limit state and target: the concurrent set that maximises or minimises P, M_t or M_l (Combinations tab, "Concurrent design sets"); identical sets are merged and their targets listed in "governs".`,
        'Strength and Extreme Event cases are factored (factored:true). Service cases have load factors of 1.0 (factored:false).',
        'LL+IM is included where the limit state has live load (lane search, multiple presence; IM dropped for footings below ground per 3.6.2.1).',
        bot ? 'Bottom of footing: includes the footing self-weight and the soil over the footing (EV)' + (abut ? ', and the earth loads at the footing level (virtual back plane).' : '.') : 'Top of footing: excludes the footing self-weight and the soil over the footing' + (abut ? '; includes the earth loads on the stem.' : '.'),
        abut ? 'Abutment: Mx is about the abutment centreline; My is about the footing centre.' : 'Mx is about the centre of the cap length; My is about the bearing line (CL pier).',
        'Load factors are SubLoads\' (editable per limit state; AASHTO LRFD 10th Ed. Table 3.4.1-1 defaults). Each case gives every load the same factor and arrangement (a concurrent set).'] };
    return { p, n: cases.length, unit: u.name };
  }
  let DLG = null;
  function close() { const m = document.getElementById('fdx-modal'); if (m) m.remove(); DLG = null; }
  function render() {
    const d = DLG, k = d.k, L = levels(k), cs = combos(k);
    if (!L.includes(d.lev)) d.lev = defLevel(k);
    if (!d.ids) d.ids = cs.map(c => c.id);
    const b = build(k, d.lev, d.ids); d.b = b;
    let m = document.getElementById('fdx-modal'); if (!m) { m = document.createElement('div'); m.id = 'fdx-modal'; m.className = 'modal'; document.body.appendChild(m); }
    const prev = b.err ? `<p style="color:var(--fail)">${esc(b.err)}</p>` : `<div class="tscroll" style="max-height:38vh;overflow:auto"><table class="tbl"><thead><tr><th>Case</th><th>Factored</th><th class="right">P (kip)</th><th class="right">Vx</th><th class="right">Vy</th><th class="right">Mx (kip-ft)</th><th class="right">My</th></tr></thead><tbody>${b.p.cases.map(c => `<tr><td title="${esc(c.combination)}">${esc(c.name)}</td><td>${c.factored ? 'yes' : 'no'}</td><td class="val">${f1(c.P)}</td><td class="val">${f1(c.Vx)}</td><td class="val">${f1(c.Vy)}</td><td class="val">${f0(c.Mx)}</td><td class="val">${f0(c.My)}</td></tr>`).join('')}</tbody></table></div>`;
    m.innerHTML = `<div class="modal-box" role="dialog" aria-label="Send foundation loads" style="width:min(860px,96vw)"><h2>Send foundation loads</h2>
      <p>Combined loads at the bottom of a substructure unit, per limit state, for Pile Designer and Spread Footing (channel foundationLoads).</p>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin:8px 0"><label>Unit <select id="fdx-unit">${P.units.map((x, i) => `<option value="${i}"${i === k ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label>Reference level <select id="fdx-lev">${L.map(l => `<option value="${esc(l)}"${l === d.lev ? ' selected' : ''}>${esc(l)}</option>`).join('') || '<option value="">(none)</option>'}</select></label></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">${cs.map(c => `<label><input type="checkbox" data-fdx-ls="${c.id}"${d.ids.includes(c.id) ? ' checked' : ''}> ${esc(lsName(c))}</label>`).join('')}</div>
      <p class="note" style="margin-top:6px">${esc(SIGN)}</p>
      ${b.err ? '' : `<p class="note">${esc(b.p.location)}. ${esc(b.p.notes[3])}</p>`}
      ${prev}
      <div class="modal-foot"><button type="button" class="btn" id="fdx-cancel">Cancel</button><button type="button" class="btn" id="fdx-export"${b.err ? ' disabled' : ''}>Export hand-off (JSON)</button><button type="button" class="btn btn-primary" id="fdx-send"${b.err ? ' disabled' : ''}>Send to other tools</button></div></div>`;
    m.hidden = false;
  }
  function open() {
    const G = MODEL.G; if (!G || G.E.length) return flash('Fix the input errors on the Summary tab first.', 'fail');
    if (!window.BridgeXfer) return flash('The hand-off helper is not available in this browser.', 'fail');
    const k = Math.min(Math.max(P.ui.sel || 0, 0), P.units.length - 1);
    DLG = { k, lev: defLevel(k), ids: null }; render(); return DLG;
  }
  function send(how) {
    const b = DLG && DLG.b; if (!b || b.err) return;
    if (how === 'export') { const r = BridgeXfer.exportFile(CH, Object.assign({}, b.p, { producedAt: new Date().toISOString() })); if (r.error) return flash(r.error, 'fail'); close(); return flash(`Exported ${b.n} foundation load case${b.n > 1 ? 's' : ''} (${b.unit}).`); }
    const r = BridgeXfer.publish(CH, b.p, 'Bridge Substructure Loading', 'Bridge Substructure Loading.html');
    if (r.error) return flash(r.error, 'fail');
    try { localStorage.setItem('bridgeSuite.v1.' + CH + '.by.' + SID, JSON.stringify(r.payload)); } catch (e) { }
    close(); flash(`Sent ${b.n} foundation load case${b.n > 1 ? 's' : ''} (${b.unit}). Open Pile Designer or Spread Footing and pull them.`);
  }
  (function addButton() {
    const g = document.querySelector('.hdr-group'), dx = document.getElementById('btn-dxf');
    if (g && dx && !document.getElementById('btn-fdx')) { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn'; bt.id = 'btn-fdx'; bt.textContent = 'Send foundation loads'; bt.title = 'Send to other tools: factored and service loads at the bottom of a unit, per limit state (channel foundationLoads), for Pile Designer and Spread Footing; or export them as a hand-off JSON file'; g.insertBefore(bt, dx); }
  })();
  document.addEventListener('click', e => {
    const id = e.target && e.target.id;
    if (id === 'btn-fdx') open();
    else if (id === 'fdx-cancel') close();
    else if (id === 'fdx-send') send('send');
    else if (id === 'fdx-export') send('export');
  });
  document.addEventListener('change', e => {
    if (!DLG || !e.target) return; const t = e.target;
    if (t.id === 'fdx-unit') { DLG.k = +t.value; DLG.lev = defLevel(DLG.k); DLG.ids = null; render(); }
    else if (t.id === 'fdx-lev') { DLG.lev = t.value; render(); }
    else if (t.dataset && t.dataset.fdxLs) { const c = t.dataset.fdxLs; DLG.ids = t.checked ? DLG.ids.concat([c]) : DLG.ids.filter(x => x !== c); render(); }
  });
  window.SubLoadsFoundationHandoff = { build, levels, open, send, close, state: () => DLG };   // used by tests; no effect on results
})();
```
- **Check case:** default project, Pier 2 (hammerhead), top of footing, "Strength IV — P max, Mx (M_t) max, My (M_l) max":
  - P = 1.50 × (DC super 1094.100 + DC sub 329.121) + 1.50 × DW 145.700 = **2353.381 kip** (sent 2353.381).
  - My = TU + FR (rise) V_l × arm = 15.896 × 21.001 = **333.836 kip-ft** (sent 333.836); arm = bearing elevation 120.001 − top of footing 99.0 ft.
  - The "Strength I — P max" set equals the Combinations tab's concurrent set "Axial max" for the same location (P 2863.1, M_t 3449.7, M_l 333.8).
- **How verified:** `node --check` on every plain inline script of the four changed files (abutment 13, SubLoads 3, Pile Designer 4, Spread Footing 18 blocks; none is JSX — Pile Designer is pre-compiled `React.createElement`). End-to-end in jsdom with one shared localStorage stub (React UMD served locally): **79 of 79 assertions pass** — abutment default → Pile Designer; abutment pile branch → Pile Designer with the same pile layout; SubLoads Pier 2 top of footing → Spread Footing; SubLoads Pier 1 bottom of footing → Pile Designer (rotated axes); JSON export → import into both receivers; refusals (wrong `_schema`, `schemaVersion` 2 and 3, kN units, non-finite P, missing `factored`, corrupt JSON file, corrupt stored payload, nothing sent, service-only payload into the footing, integral-abutment mode). No-hand-off invariance against the pre-change files: abutment `computeAll()` (dashboard, every permutation table, Input ID); SubLoads `combine()` envelopes and `concurrentSets()` of every unit and `abutExportData()`; Spread Footing `computeAll()` + `computePhase2()` (by-type and Direct mode); Pile Designer `computeAll(DEFAULT_INPUTS)` and the rendered app text (identical apart from the two new buttons). The earlier e2e suites still pass on this branch: memberReactions (Steel Beam → BasePlate / Spread Footing, 56/56) and abutmentLoads (SubLoads → abutment, 57/57).
- **Other copies:** BridgeXfer v1 (unchanged). The sender code exists only here.
- **Open items:** individual footings of multi-column bents ("Footing i" groups have P and M but no shear) are not offered; service sets come from the same `comboEval` concurrency as the strength sets (the Combinations tab shows service as envelopes only).

## 2026-10-12 — PR: claude/sweep-subloads (PR #149: https://github.com/mlococo88/All-Structural/pull/149)

Open-item sweep of inventory section 19 (SUB-PEND, SUB-O1 to O4, SUB-F6, SUB-F8, SUB-USGS, SUB-XLSX). Basis: AASHTO LRFD 10th Ed. (2024). Article numbers marked "verify" were not checked against the printed 10th Ed. text.

### S1. SUB-PEND (seismic): R for pier foundations and pier bearings in Zones 2 to 4   [calc change] [more conservative; Zones 2 to 4 only; option to restore]
- **Where:**
  - `eqLoads` (≈ line 2039). Anchor text: `function eqLoads(G, k, SM`
  - new `eqCompR` and `eqFdnDef`, directly above `function phase5(k)`. Anchor text: `function eqCompR(k, zone)`
  - `phase5` (≈ line 2066). Anchor text: `const cr = eqCompR(k, SM.site.zone)`
- **Problem:** in Zones 2 to 4 every effect of a pier (columns, caps, bearings, footings) used the elastic force divided by the unit R of Table 3.10.7.1-1 (for example 5.0 for a multi-column bent). That R is too large for two kinds of output:
  - **Foundations.** Zone 2 uses R/2, not less than 1.0 (3.10.9.3). Zones 3 and 4 use R = 1.0, the modified design force of 3.10.9.4.2. 3.10.9.4.1 takes the lesser of that and the plastic hinging force of 3.10.9.4.3, which this tool does not compute, so R = 1.0 is the upper bound.
  - **Connections (bearings).** R = 0.8 (Table 3.10.7.1-2, through 3.10.7.1).

  Pier foundations and pier bearings were therefore unconservative by a factor of 2 (Zone 2 foundations) up to 6.25 (bearings of a multi-column bent). The in-file PENDING item ("Zone 2 uses elastic/R rather than the specific 3.10.9.3 provisions") recorded this.
- **Governing provision:** AASHTO LRFD 10th Ed.:
  - Art. 3.10.7.1, with Tables 3.10.7.1-1 and 3.10.7.1-2 (connections: superstructure to abutment 0.8; columns, piers or pile bents to cap beam or superstructure 0.8; columns or piers to foundations 0.8);
  - Art. 3.10.9.3 (Zone 2: foundations other than pile bents and retaining walls use R/2, not less than 1.0);
  - Art. 3.10.9.4.1 and 3.10.9.4.2 (Zones 3 and 4: modified design forces; R = 1.0 for foundations);
  - Art. 3.10.9.4.3 (plastic hinging forces, not computed).

  Verify all of these articles against the printed 10th Ed. text.
- **What changes:**
  - **Units affected:** only piers (not abutments, which already use R = 0.8 for the whole unit), only in Zones 2 to 4, and only when the new option `br.eqCompR` is blank or `'code'` (the default).
  - **Foundation effects** (`eqFdnDef`) use R_f = min(R, max(R/2, 1.0)) in Zone 2, or min(R, 1.0) in Zones 3 and 4. These effects are:
    - the "Footing i" groups;
    - every "…, bottom of footing" resultant;
    - the "…, top of footing" resultant of a multi-column bent, whose columns have their own groups.
  - **Bearings group** effects (row totals and the equal shares) use R_c = min(R, 0.8).
  - **Unit R kept:** columns, piles, pile bents ("including pile bents", 3.10.9.3), walls and caps. The top of footing of a hammerhead and the base of a wall pier also keep the unit R, because they are the column/wall base design forces. The "Send foundation loads" dialog shows a red note when Extreme Event I is sent at one of those levels.
  - **Scope:** only the EQ load vectors of `phase5` change, so the change flows to EE I in the envelopes, concurrent sets and the foundation hand-off. The "Design, long./trans." columns on the Seismic tab and the load diagrams still show the unit-R forces at the bearings, and the note says so.
- **Before:**
  ```js
  function eqLoads(G, k, SM) {   // design horizontal forces at the rows of unit k, bridge axes: zone 1 connection force, else elastic / R
  …
    return rows.map(r => { let L = Z === 1 ? (r.restrL ? r.cf * Nt(r) : 0) : r.FL / r.RL.R, T = Z === 1 ? (r.restrT ? r.cf * Nt(r) : 0) : r.FT / r.RT.R;
  ```
  and in `phase5`, after `const UMe = umEE(k, 'eq'), vL = …, vT = …; out.vL = vL; out.vT = vT;` nothing.
- **After:**
  ```js
  function eqLoads(G, k, SM, rf) {   // … ; rf (optional) maps the unit R to a component R (eqCompR)
  …
    return rows.map(r => { let L = Z === 1 ? (r.restrL ? r.cf * Nt(r) : 0) : r.FL / (rf ? rf(r.RL.R) : r.RL.R), T = Z === 1 ? (r.restrT ? r.cf * Nt(r) : 0) : r.FT / (rf ? rf(r.RT.R) : r.RT.R);
  ```
  ```js
  function eqCompR(k, zone) {
    const u = P.units[k]; if (!(zone >= 2) || !u || u.type === 'abut' || P.br.eqCompR === 'unit') return null;
    return { fdn: R => Math.min(R, zone === 2 ? Math.max(R / 2, 1) : 1), con: R => Math.min(R, 0.8) };
  }
  function eqFdnDef(u, d) { return /^Footing \d+$/.test(d.grp) || (d.grp === 'Resultant' && (/, bottom of footing$/.test(d.label) || (u.type === 'mcb' && /, top of footing$/.test(d.label)))); }
  ```
  ```js
      const cr = eqCompR(k, SM.site.zone); if (cr) {   // foundations and bearings with their own R (see eqCompR)
        const ev = rf => { const Lc = eqLoads(G, k, SM, rf), m = (fL, fT) => { const lc = { rows: S.rows.map(() => ({ Hn: 0, Ht: 0 })) }; Lc.forEach(q => { const FL = fL * q.dL, FT = fT * q.dT; lc.rows[q.ri].Hn += FL * S.c - FT * S.s; lc.rows[q.ri].Ht += FL * S.s + FT * S.c; }); return lc; }; return [UMe.evalCase(m(1, 0)), UMe.evalCase(m(0, 1))]; };
        const [fL, fT] = ev(cr.fdn), [cL, cT] = ev(cr.con), u = P.units[k];
        UMe.defs.forEach((d, q) => { if (eqFdnDef(u, d)) { vL[q] = fL[q]; vT[q] = fT[q]; } else if (d.grp === 'Bearings') { vL[q] = cL[q]; vT[q] = cT[q]; } });
        out.compR = { L: L.map(q => ({ ri: q.ri, fL: cr.fdn(q.RL.R), fT: cr.fdn(q.RT.R), cL: cr.con(q.RL.R), cT: cr.con(q.RT.R) })) }; }
  ```
- **Supporting edits (text and UI):**
  - Bridge tab, Seismic section, after `fld('γ<sub>EQ</sub> on live load', 'br.gEQ')`: the new select `fld('R for pier foundations and bearings, Zones 2 to 4', 'br.eqCompR', …)` with the options "By component (code)" (`code`, the default) and "Unit R for every effect" (`unit`). The title gives the provisions.
  - Seismic tab note (`eqHtml`): the text `Zone 2 connection forces follow 3.10.9.3.` / `Seismic Zones 3 and 4 also require capacity design …` is replaced by a sentence naming the R used for this unit's bearings and foundations, and a Zones 3/4 note that plastic hinging forces (which govern column shear) are not computed.
  - Manual "Design forces" bullet extended.
  - Report basis row "Analysis options": appends `; seismic R: pier foundations … , pier bearings 0.8 (Table 3.10.7.1-2)` (or `unit R for every effect`), only when the site is in Zone 2 to 4.
  - "Send foundation loads" dialog (`render`): the red note described above.
  - In-file PENDING list: the seismic item is reworded to the new state.
- **Saved data:** new optional field `P.br.eqCompR` (`'code'` | `'unit'`). It is not added to `defP`, so a default project saves exactly as before. Old files: a blank field means `'code'`, so **old Zone 2 to 4 projects now get the larger pier foundation and bearing forces**. Choose "Unit R for every effect" to reproduce the old numbers. No key, no hand-off key and no payload format changed. The `foundationLoads` values for EE I change, as intended.
- **Check case:** default example project (three spans 110/140/110 ft, skew 15°), site class D, PGA 0.15, S_s 0.35, S_1 0.10.
  - Site: F_v = 2.4, S_D1 = 0.240 → Zone 2.
  - Pier 1 (multi-column bent, operational class "other", R = 5.0): elastic F_L = 1086.34 kip, F_T = 655.25 kip.
  - Before: every effect uses L = 1086.34/5 = 217.27 kip and T = 655.25/5 = 131.05 kip. V_l at the bottom of footing, 100/30 case = 217.27·cos 15° + 0.3·131.05·sin 15° = 209.86 + 10.18 = **220.04 kip**.
  - After, foundations: R_f = max(5/2, 1) = 2.5 → L = 434.54, T = 262.10 → V_l,bottom of footing = **440.08 kip** (× 2.00). M_l,bottom of footing goes from 5,061 to 10,123 kip-ft.
  - After, bearings: R_c = 0.8 → L = 1357.93, T = 819.06 → H_n,row total = 1357.93·0.9659 + 0.3·819.06·0.2588 = **1375.26 kip** (was 220.04; × 6.25).
  - Pier 2 (hammerhead, single column, R = 3.0): foundations × 2.00 (R_f = 1.5); bearings × 3.75. The top of footing (the column base) is unchanged.
  - Zone 3 (PGA 0.30, S_s 0.70, S_1 0.20; S_D1 = 0.40): Pier 1 foundations × 5.00 (R_f = 1.0); Pier 2 foundations × 3.00; bearings × 6.25 / × 3.75.
  - Abutments, columns, piles, caps, and every non-EE limit state: unchanged. Zone 1 and no-ground-motion projects: unchanged.
- **How verified:** see "How verified (S1–S3)" below.
- **Other copies:** none.

### S2. SUB-O2: γSH 0.5 option no longer applied to steel pile bents; default stays 1.0   [calc change, only with the 0.5 option] [more conservative]
- **Where:** new function `gSHof(k)` directly above `function comboComps(k, c)`. Anchor text: `function gSHof(k)`. In `comboComps`, the anchor is `fix(p4.SH && sc(p4.SH,`.
- **Problem:** the γSH = 0.5 option was applied to every unit. Table 3.4.1-3 gives 0.5 (with I_g) only for substructures supporting non-segmental superstructures; "Steel Substructures" take 1.0. A steel H-pile bent therefore got half the code SH force when the option was chosen. Round piles are "pipe or concrete" in this tool, so they are treated as possibly steel.
- **Decision on the default (O2):** the default stays **1.0**. The AUDIT lists γSH among the "conservative-but-not-per-code items (each needs your sign-off)". 1.0 is conservative and is allowed with I_g. Setting 0.5 from `Ifac` automatically would lower results, so it is not done; it is listed under Needs engineer.
- **Governing provision:** AASHTO LRFD 10th Ed., Table 3.4.1-3 (CR, SH: substructures supporting non-segmental superstructures, using I_g 0.50, using I_effective 1.00; steel substructures 1.00).
- **Before:**
  ```js
  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); fix(p4.SH && sc(p4.SH, num(br.gSH) === 0.5 ? 0.5 : 1.0), 'SH');   // γSH, Table 3.4.1-3: 0.5 with I_g, 1.0 with I_eff
  ```
- **After:**
  ```js
  function gSHof(k) {   // γSH, Table 3.4.1-3: the 0.5 option (gross I_g) applies to concrete substructures; steel substructures take 1.0, so steel H-pile bents and round (pipe or concrete) pile bents stay at 1.0
    const u = P.units[k]; if (num(P.br.gSH) !== 0.5) return 1.0;
    return u && u.type === 'pile' && u.pile.shape !== 'square' ? 1.0 : 0.5;
  }
  …
  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); fix(p4.SH && sc(p4.SH, gSHof(k)), 'SH');   // γSH, Table 3.4.1-3: 0.5 with I_g, 1.0 with I_eff; steel substructures 1.0
  ```
- **Supporting edits:**
  - The option label changed from `'0.5 (substructure analysed with gross I_g)'` to `'0.5 (gross I_g; steel H-pile and round pile bents 1.0)'`.
  - The basis row now prints `γSH = 0.50 (1.00 for steel H-pile and round pile bents)` when the option is chosen.
  - New input check (in the checks list after `No ground motion entered: …`): a **warning** when γSH = 0.5 and `Ifac` < 1 ("γSH = 0.5 is for a substructure analysed with gross Ig …").
- **Check case:** default project, Pier 1 changed to a 7-pile steel H-pile bent; shrinkage + creep strain 0.0003; γSH option 0.5.
  - Unfactored SH at the bearing row: H_n = 6.834 kip.
  - Strength I H_n row total, max. Before: 13.915 + 0.5·6.834 = 17.332 kip. After: 13.915 + 1.0·6.834 = **20.749 kip**.
  - A square concrete pile bent, the multi-column bent and the hammerhead: unchanged (still 0.5). With the default (1.0): unchanged.
- **Other copies:** the superseded early `combine` versions (not used) still add SH at 1.0; not touched (O4).

### S3. SUB-F8: foundation hand-off limitations listed in the tool   [docs, no result change]
- **Where:** the final PENDING push in the open-items block. Anchor text: `['Owner requirements', 'RIDOT and CTDOT amendments are not yet selectable.']`
- **After:** one new item is added after it: `['Hand-offs', 'Send foundation loads offers the unit resultants only: the individual footings of multi-column bents ("Footing i", which have P and M but no shear) are not offered, and the Service cases use the same concurrent selection as the Strength cases.']`
- **Decision:** document (inventory default). Adding "Footing i" groups needs a shear per footing that the model does not split; do this on request.

### How verified (S1–S3)
- `node --check` on all three plain inline scripts. The tool has no JSX.
- Headless Chromium (Playwright, `/opt/pw-browsers/chromium`; three r128 / OrbitControls served locally), origin/main vs this branch. Sixteen scenarios: default; Zones 1, 2, 3 and 4; Zone 2 with the "unit R" option; Zone 2 with individual footings; Zone 2 with an H-pile Pier 1; SH strain with γSH 1.0 and 0.5 on H-pile, square-pile and round-pile bents; and γSH 0.5 with Ifac 0.5. For each unit the harness compared every `combine()` envelope, the EQ vectors, `concurrentSets()`, the foundation hand-off cases at every level, `abutExportData()`, `abutHandoffPayload()`, `JSON.stringify(P)`, the checks and `basisExtra()`. Every tab of every unit and the print report were also rendered as text in 5 scenarios.
  - Default, Zone 1, the "unit R" option, and γSH 1.0: every number is identical. The abutment exports and payloads are identical apart from the `exported` time stamp. The saved project is byte-identical.
  - Zones 2 to 4: only Pier 1 / Pier 2 Bearings, foundation resultants and Footing groups change, and only in EE I and the EQ vectors. The ratios are exactly 2.00 / 6.25 / 3.75 (Zone 2) and 5.00 / 3.00 / 6.25 / 3.75 (Zone 3), as in the check case. The H-pile Pier 1 changes only in Bearings (the piles keep R).
  - γSH 0.5: only the H-pile and round-pile Pier 1 change (SH at 1.0). The square pile bent and the other units are unchanged.
  - Text changes: only the Seismic-tab note, the Manual bullet, the open-items list, the basis row (Zone 2 to 4, or γSH 0.5) and the new warning.
- No console errors in either file. The option select was driven through the UI: changing it to "Unit R for every effect" restores the old values (Pier 1 bearing H_n 1375.26 → 220.04 kip).
- Screenshots of the Bridge tab Seismic section, the Seismic tab note and the foundation dialog note were checked.

### Closed / not changed in this sweep
- **SUB-PEND, item by item.** The source array has 23 entries. Later patches in the file already close, reword or drop most of them; the runtime list had 13 items before this PR.
  - **Already resolved in the file:**
    - soil over footings (EV), now carried;
    - the abutment reaction export (built; also the F7 hand-off);
    - pedestrian load (3.6.1.6), now with `plP`, and the export note was dropped;
    - concurrent sets, now built;
    - owner amendments (MassDOT built);
    - individual bearing shears, as equal shares;
    - pinned column base;
    - transverse loads through the deck as a beam (option);
    - wind by projected area (option);
    - per-unit friction μ;
    - static and vertical ice, as entered values;
    - Zone 1 connection force with γEQ·LL;
    - vehicle-collision direction (both offered);
    - DXF dimensions;
    - the 1.20 TU deformation column, which is reported on the Temperature tab.
  - **Decided earlier, kept as documented limitations:**
    - wind shielding and abutments not loaded by wind;
    - the 0.30 klf minimum on Strength III ("as decided");
    - thermal gradient not used (MassDOT 3.1.8.4);
    - scour entered;
    - soil over pier footings centred;
    - Service sets and cap sections as envelopes;
    - vessel amplification as a user factor.
  - **Seismic item:** partly fixed by S1, then reworded.
  - **Left as open items, needing the engineer or out of scope:** Strength II (permit vehicle), the load-factor defaults check, the remaining capacity design, vertical ground motion / multimode / Guide Spec / AASHTO-2023 data, the vessel Method II and barge-equation check, ice jams (3.9.4), MassDOT Guide-Spec seismic and the "High" SDC A provisions, and RIDOT/CTDOT.
- **SUB-O1 (Service IV wind 0.75V, γWS = 1.00):** not changed. My reading of the 8th Ed.+ framework is consistent with the code (Table 3.8.1.1.2-1 Service IV = 0.75V; Table 3.4.1-1 Service IV γWS = 1.00). It is still listed as a quick printed-text confirmation.
- **SUB-O3 (EE I γEH `gEHEQ` = 1.0):** not changed. Table 3.4.1-1 lists γp for EH in EE I, which would be 1.50/0.90 (Table 3.4.1-2) and more conservative. The abutment calculator uses the same 1.0 with "EOR confirm", and both tools should agree. Needs engineer.
- **SUB-O4 (`combine` monkey-patches):** closed, won't fix (code health only; refactoring risks results).
- **SUB-F6 (reaction pull, "same position as the source"):** not changed. The default applies one designed girder line to every girder of that position, and every overwritten cell is listed for confirmation. Needs engineer to confirm the default.
- **SUB-USGS:** not changed. The `aashto-2009` endpoints are tried in turn, and manual entry with a message is the fallback. The 2023 dataset waits for owner adoption (engineer).
- **SUB-XLSX:** not changed. SheetJS 0.18.5 is the last version on cdnjs. Note: it is used for the template download **and** for importing the user's own reaction workbook (the inventory said "export only"). The files are the engineer's own, so the risk stays low.

### Needs engineer (left as is)
1. **γSH default (O2).** Should γSH default to 0.5 when Ifac = 1.0 (gross I_g) for concrete units, per Table 3.4.1-3? Recommendation: yes for new projects only, if you accept the lower SH. The default stays at the conservative 1.0 until then.
2. **EE I EH factor (O3).** Use γp (1.50/0.90, Table 3.4.1-2) for the static EH in EE I instead of 1.0? Recommendation: γp per Table 3.4.1-1, changed in SubLoads and the abutment calculator together.
3. **Service IV wind (O1).** Confirm against the printed 10th Ed. Tables 3.8.1.1.2-1 and 3.4.1-1 that Service IV = 0.75V with γWS = 1.00. Recommendation: no change.
4. **Bearing R = 0.8 at piers (S1).** Confirm that you want the Table 3.10.7.1-2 connection R on the pier bearing forces (×6.25 for a multi-column bent with R = 5). The alternative is the plastic-hinging force of the columns (3.10.9.4.3), which the tool does not compute. Recommendation: keep 0.8.
5. **Reaction pull default (F6).** Keep "Same position as the source" as the default girder set? Recommendation: keep it; the dialog lists every cell.

### Remaining open items (recommendations)
- **Zones 3/4 column shear from plastic hinging.** Section 5 refers column shear to 3.10.9.4 (verify the 10th Ed. article). It would need column flexural overstrength, which needs reinforcement input. Recommendation: add a "column shear, R = 1.0" line for Zones 3/4 as an interim upper bound if Zones 3/4 work is expected.
- **Strength II** (owner permit vehicle), the vessel Method II, ice jams (3.9.4), vertical ground motion and multimode analysis, the Guide Specifications and the AASHTO-2023 hazard data: each needs an owner or engineer decision.
- **Foundation hand-off "Footing i" groups and service concurrency (F8):** add on request.

## 2026-10-12 — PR: claude/subloads-eeieh (PR #152: https://github.com/mlococo88/All-Structural/pull/152)

### S4. Extreme Event I static EH: γp max/min by default; fixed value kept as "agency policy" (SUB-O3)   [calc change] [MORE conservative for new projects and for files without the field]
- **Engineer's decision (2026-10-12):** use γp, and match `abutment_calculator` F25 (#147). This closes SUB-O3 and Needs-engineer item 2 of the claude/sweep-subloads entry.
- **Where:**
  - new `eqEHfixed()`, directly above `function gSHof(k)`;
  - `comboComps`, anchor `perm(ev('EH'), c.eq`;
  - new `migEHEQ(j)`, directly above `function openProject(j, file)`, and called in `openProject` and in the `start()` localStorage merge;
  - the earth-loads `defP` patch, anchor `hEQr: 0.6, gEHEQ: 1.0`;
  - the Bridge tab "Earth loads" section, anchor `fld('γ<sub>EH</sub> in Extreme Event I'`;
  - the SELECT rebuild regex in the `change` handler (adds `br\.ehEQmode$`);
  - the earth-tab note, anchor `plus wall and soil-block inertia (Extreme Event I,`;
  - the `basisExtra` "Backfill" row.
- **Problem:** EE I combined the static earth pressure EH with one fixed factor `br.gEHEQ` (default 1.0) for both max and min. Table 3.4.1-1 gives γp for EH in Extreme Event I, that is the Table 3.4.1-2 values: active 1.50 max / 0.90 min, at rest 1.35 / 0.90.
- **Governing provision:** AASHTO LRFD 10th Ed., Table 3.4.1-1 (Extreme Event I row, γp) and Table 3.4.1-2 (EH active 1.50/0.90, at rest 1.35/0.90).
- **Before:**
  ```js
  perm(ev('EH'), c.eq ? [nz(br.gEHEQ) || 1, nz(br.gEHEQ) || 1] : svc ? [1, 1] : EH, 'EH'); perm(ev('EV'), …
  ```
- **After:**
  ```js
  function eqEHfixed() { return P.br.ehEQmode === 'agency' ? (nz(P.br.gEHEQ) || 1) : null; }   // EE I γEH: null = γp max/min (Table 3.4.1-1 → 3.4.1-2); a number = the fixed "agency policy" value br.gEHEQ
  …
  perm(ev('EH'), c.eq && eqEHfixed() !== null ? [eqEHfixed(), eqEHfixed()] : svc ? [1, 1] : EH, 'EH'); perm(ev('EV'), …
  ```
  With γp, EE I uses the same `EH` pair as the Strength limit states (active or at rest by abutment; editable `br.ehMax/ehMin/ehAtMax/ehAtMin`). The permanent-load engine takes the max factor where EH increases the effect and the min factor where it reduces it.
- **Input:** "γEH in Extreme Event I" is now a select with two options:
  - "γp max/min (Table 3.4.1-1, -2)" (`br.ehEQmode = 'gp'`);
  - "Fixed value (agency policy)" (`'agency'`). The number field `br.gEHEQ` is shown only with this option.
- **Saved data (which rule applies to existing saves):**
  - The new optional field is `br.ehEQmode`. No key is renamed and no hand-off payload changes.
  - Every file saved since the earth-loads phase stores `br.gEHEQ`, because it has been in `defP` since then. That covers project files and the autosave. On Open or start-up, `migEHEQ` sets `ehEQmode = 'agency'` for these files, so they **keep their saved value (normally 1.00) and their results are unchanged**.
  - A file that has no `br.gEHEQ`, which means one saved before earth loads existed, gets `'gp'`.
  - New projects (`defP`) get `'gp'`.
  - Files saved by this version store `ehEQmode` and keep it.
  - This is the same rule as abutment_calculator F25.
- **Check case:** default example project, Abut. 1 (Rankine, active), no ground motion (EQ = 0). Extreme Event I.
  - Unfactored EH at the bottom of footing: V_l = 339.728 kip, M_l = 2264.854 kip-ft (both increase the effect at max).
  - V_l, bottom of footing, EE I. Before (γEH = 1.00): max = min = 1.00·339.728 = **339.728 kip**. After (γp): max = 1.50·339.728 = **509.592 kip**, min = 0.90·339.728 = **305.755 kip**.
  - M_l, bottom of footing, EE I = (other loads) + γEH·2264.854, with other loads = −1394.172 at max. Before: max = −1394.172 + 2264.854 = **870.682 kip-ft**. After: max = −1394.172 + 1.50·2264.854 = **2003.109 kip-ft**. The min goes from −182.001 to −182.001 − 0.10·2264.854 = **−408.486 kip-ft**.
  - Top of footing: V_l 245.454 → 368.180 / 220.908 kip; M_l 2252.309 → 2947.760 (max).
  - Abut. 2 mirrors this. Piers (no EH) and every non-EE limit state: unchanged.
  - "Fixed value (agency policy)" with 1.00 reproduces the old numbers exactly.
- **How verified:**
  - `node --check` on the three inline scripts.
  - Headless Chromium, origin/main (c378e4c) vs branch, 9 scenarios. Each compared every `combine()` envelope, the EQ vectors, the concurrent sets, the foundation hand-off cases, both abutment exports, the saved `P`, the checks and the basis rows.
    - Fresh project and fresh Zone 2: only abutment EE I resultants change (4 per abutment), as in the check case.
    - Fresh project with the agency option; an old save in localStorage (with and without Zone 2); and an old file opened with Open (Zone 2): every number is identical to main. The saved state differs only by the added `ehEQmode: 'agency'`.
    - An old file without `gEHEQ`, by Open and by localStorage: gets `'gp'`, and results equal the fresh-project case.
    - The abutment export is identical. The abutment hand-off differs only in its `exported` time stamp.
    - No console or page errors.
  - Screenshot of the Bridge tab with the select, and with the agency value field shown, checked.
- **Not changed:** the superseded early `combine` wrapper in the earth section (`const eh = c.eq ? [nz(br.gEHEQ) || 1, …`) is not used by the final engine and was left as is (O4).
- **Other copies:** `abutment_calculator.html` F25 has the same rule (separate code; no shared snippet).

## 2026-10-18 — PR: claude/subload-d11-report (PR #291: https://github.com/mlococo88/All-Structural/pull/291)

Line numbers are approximate; search for the anchor text.

### D11: calculation-sheet report in the Gusset Plate Rating / abutment calculator format (Tier 1, display only)
- **Engineer request:** AUDIT.md D11 (2026-10-14 / 2026-10-18).
- **What changes for the user:** the printout of **Print → Print** (the calculation package) changes as listed under "After". Ctrl+P without the Print button is unchanged (it prints a blank page, as on main; see Open items). On screen, only the "Worked in" lines are new (next entry). No new input, button or saved field.
- **Approach:** the package (`rptPrint`) already built its chapters from the tabs' own render functions (`summaryHtml`, `dlHtml`, … `comboHtml`, `concHtml`, `govSumHtml`), with the worked tables and equations. That is kept as it is; nothing is recomputed. The new `slReport()` runs right after `rptPrint` has built the package (before the print dialog opens) and completes it around the existing content.
- **Before (print):** a title line and a plain list of chapter names (no links, references or title block); chapters "n. Title" with unnumbered load sub-headings and cards; no result lines; no print header or footer (browser default margins).
- **After (print):**
  - **Cover:** "Bridge Substructure Loads: Calculation", the project name, spans and units, the codes (AASHTO LRFD 10th Ed. (2024), Section 3; plus MassDOT LRFD Bridge Manual Part I Ch. 3 (January 2025) when the owner is MassDOT), and a title block Project / Project No. / Calculated by / Date / Subject / Checked by / Checked date from `P.meta.name`, `num`, `by`, `date`, `chk`. The tool has no checked-date field, so it prints "—" (no field added).
  - **References** (`SL_REFS`): the AASHTO articles, tables and figures the tool cites (Section 3; Art. 4.7.4.3.2c, 4.7.4.4, 11.6.5), the MassDOT Manual sections (applied only for owner MassDOT), the USGS AASHTO-2009 service, and UF/FDOT 2010/68901 and the FHWA steel girder example ("edition: verify").
  - **Numbered contents with links:** chapters n and subsections n.k.
  - **Subsections n.k:** in each unit chapter, the load chapters (n.1 Dead load … n.12 Combinations); in Summary, Geometry and Force distribution, each card; in Governing design forces, each unit; in the Manual, each heading.
  - **Result lines** at the end of each unit chapter that prints its Combinations (`slResults`): one line per limit state, "P = max / min kip; M_t = max / min kip-ft; M_l = max / min kip-ft" at the unit's lowest resultant section (normally the bottom of footing), then a "Governing (Strength and Extreme Event)" line with the governing limit state of each extreme. The values are `combine(k)` (`C[id].max/min`, `C.env.max/min/gmx/gmn`) formatted with `fv`, exactly as the Load combinations table shows them. No PASS/FAIL: the tool makes no capacity checks. There are no lines when the Combinations tab itself shows no table (`needOK()`).
  - **Print header and footer** (`slPageCSS(true)` in `slReport`, cleared on `afterprint`): `@page` letter, margins 0.95 / 0.6 / 0.75 / 0.6 in. Top: "Project No / Description" (Description = project name), "Computed By / Checked By", "Date / Date" (checked date "—"). Bottom: "<project> (SubLoads: Bridge Substructure Loads)" and "Page X of Y".
  - Headings in the calculation-sheet style (Times; chapter titles underlined, upper case).
- **Fixed along the way (report display only):** the Concurrent design sets note says "Hover the limit state to see the loads and cases it uses." A tooltip does not print, so the report drops that sentence (screen unchanged).
- **Where (re-apply by hand):** one block inserted just before `/* ---------- start ---------- */`, from the anchor `D11 (2026-10-18): calculation-sheet report in the Gusset Plate Rating / abutment calculator format.` (with its `/* ====` line) to the end of `(function slCSS() {…})();`. It holds `SL_REFS`, `slPageCSS`, the D11 links (next entry), `slResults`, `slReport`, the wrapper `{ const rp = rptPrint; rptPrint = function () { rp(); try { slReport(); } catch (e) { console.warn('report layout', e); } }; }` and the CSS. Copy it from this version. No existing line was edited.
- **Provision:** none. No formula, factor, unit, code reference or result changed.
- **Saved data:** none. `subloads_v1`, the project JSON, `P.ui.rpt` and the `bridgeSuite.v1.*` hand-off payloads are unchanged; no new key.
- **Check case (default project, all chapters, all units):** 109 letter pages (main: 96). Contents: 1 Project and design basis; 2 Summary and input checks (2.1–2.4); 3 Governing design forces (3.1–3.4); 4 Geometry (4.1–4.6); 5 Force distribution (5.1); 6–9, one per unit (n.1–n.12). Abut. 1 result lines, e.g. "Strength I: P = 2,540.7 / 1,366.6 kip; M_t = 3,527 / -3,495 kip-ft; M_l = 4,148 / -1,248 kip-ft" and "Governing: P max 2,540.7 kip (Strength I), min 1,139.0 kip (Construction, Str. I); …". These equal the Combinations table (§6.12).

### D11 links: quoted values link to the card where they are worked (CLAUDE.md §6) (Tier 1, display only)
- **Helpers** (anchor `/* ---- D11 links (CLAUDE.md §6, 2026-10-18)`): `slTabName`, `slWk` ("Worked in: <value> → <Tab> · <card>"), `slIn` (an in-text link), `slAppend` (adds a line at the end of a card), `slGoto`, and one document click / Enter handler for `.sl-wk`. A click opens the tab, scrolls to the card and outlines it for 1.6 s.
- **Lines added** (render-function wrappers; the wrapped functions are not edited):
  1. `comboHtml`, end of "Load combinations: <unit>":
     - DC, DW → Dead load · Dead load effects;
     - EH, EV, ES, LS (abutments) or EV (piers with soil over the footing) → Earth loads;
     - LL + IM (plus PL with sidewalks over 2 ft) → Live load · Live load: <unit>;
     - BR, CE → Braking and centrifugal; WS, WL → Wind; TU, FR (plus SH) → Temperature;
     - WA, IC, EQ, CV, CT, only when the unit has them → Water and scour, Ice, Seismic, Vessel collision, Vehicle collision;
     - each of these goes to the tab's "Effects at <unit>" card.
  2. `dlHtml`, end of "Dead load effects": DC sub (self-weight by component) → Summary · Substructure self-weight.
  3. `brceHtml`, `tempHtml`, `eqHtml`: the in-text "(Force distribution tab)" becomes a link to Force distribution (text unchanged on screen).
  4. Report only: under each unit of Governing design forces, "Values (envelopes of the combination table): see §n.12".
- **In the report:** every link reads "<value>: see §n.k" (the in-text one: "Force distribution, §5.1") and is a PDF link. A target left out of the printout reads "… (not in this printout)".
- **Check case (default):**
  - "DC sub (self-weight by component): see §2.4"; "Force distribution, §5.1"; "Values …: see §6.12".
  - Abut. 1: "DC, DW: see §6.1 · EH, EV, ES, LS: see §6.2 · LL + IM: see §6.3 · BR, CE: see §6.4 · WS, WL: see §6.5 · TU, FR: see §6.6".
  - 117 internal links, none broken.
  - With water, ice and collision: Pier 1 "WA: see §7.7 · IC: see §7.8 · EQ: see §7.9 · CT: see §7.11"; Pier 2 "CV: see §8.10".

### How verified (both entries)
- `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: all scripts pass.
- `node tests/compare.mjs --tool page --file "Bridge Substructure Loading.html"`: page.text and page.storage identical, 0 console errors (three r128 and OrbitControls are in the kit).
- **Main vs branch, headless, six cases:**
  1. default;
  2. seismic (PGA 0.25, S_s 0.60, S_1 0.20, site D);
  3. water + ice and vehicle collision at Pier 1, water + barge collision at Pier 2, low seismic;
  4. MassDOT owner with a 6 ft sidewalk, γSH 0.5, at-rest Abut. 1, and title-block text with `"` and `\`;
  5. a chapter/unit subset;
  6. an input error (Fix).
  - In every case these are identical: `MODEL.C`, the force distribution, and per unit `unitRes`, `combine`, `concurrentSets`, `phase3`–`phase6` and `earthLoads`; the abutment hand-off payload (`abutHandoffPayload`, time stamp normalized); the foundation hand-off payload of every unit; localStorage.
  - Building the report changes none of them. The only change is the existing autosave of `P.ui.rpt`, the same on both sides.
  - The text of every tab of every unit differs only by the "Worked in" lines. 0 console errors.
- Every number printed in main's default package is also in the branch's (numeric-token counts of the two PDFs).
- **Headless Chromium PDF** (print media, `preferCSSPageSize`) of all six cases: no broken internal link, no leftover screen link, header and footer filled. Pages looked at:
  - the cover (default, and MassDOT with the quoted name); references and contents;
  - §1, §2.4, and §6.1 with its link;
  - §6.12 with its links and the result lines; the water case §7.12;
  - the subset contents.
- **In the app:** every link in the Combinations and Dead load tabs of Abut. 1 and Pier 1, and the Force distribution links of Braking and Temperature, were clicked (18 clicks). Each opens the right tab and card.
- **Other copies:** none (the report builder is specific to this tool).

### Open items (noticed, not changed)
- **Ctrl+P** without the Print button prints a blank page, on main and on this branch: the print CSS hides every tab panel unless the package (or the old `printReport`) marks one. Should Ctrl+P open the package dialog?
- **Concurrent design sets:** the loads and cases behind each row are only in a tooltip, so the printout does not show them (the sentence pointing to the tooltip is now dropped in print). Should they print as a column or a note?
- **Governing design forces** (§3) prints envelope values even when the Combinations tab shows "Fix the items marked Fix" (input error). Its links then point to a Combinations section without a table. Existing behaviour.
- "All units at the lowest section" can print "-0" for M_t of a symmetric unit (`f0` rounding of a tiny negative number). Cosmetic, existing.

### Needs engineer
- **Report length:** the default is 109 pages (was 96). The cover, references and contents add 3; the narrower print area adds the rest.
- **Description** in the print header is the project name (the tool has no description field). **Checked date** prints "—" (no field; none added).


## 2026-10-19 — PR: claude/stgirder-disconnect-others (STDISC: ST-Girder removed from the bridge suite on the other tools' side; engineer decision 2026-10-19; cross-tool PR with index.html, psbeam.html, lldf.html, Bridge Substructure Loading.html, tools.html, HANDOFF.md, AUDIT.md, CLAUDE.md §3; ST-Girder's side is claude/stgirder-disconnect; PR #310: https://github.com/mlococo88/All-Structural/pull/310)

### STDISC. Substructure Loading: ST-Girder no longer a reactions source   [no result change, Tier 0/1]
- **Engineer decision (2026-10-19):** ST-Girder (`stgirder.html`) is completely disconnected from every other bridge tool except GirderDetail (`Steel Bridge Beam Modules.html`): no MIDAS / MCT demands into ST-Girder, MCT's steel rating no longer uses ST-Girder's capacity (it falls back to MCT's own capacity inputs), ST-Girder removed from MCT's combined saved project, no ST-Girder links in the other tools; Substructure Loading reactions from GirderDetail are a later, separate change. CLAUDE.md §3 updated: the shared bootstrap block is now in index.html, lldf.html and psbeam.html only.
- **Changed in Bridge Substructure Loading.html (`patchRxHandoff`):** `BY = ['psbeam', 'mct']` (was with `'stgirder'`); new `isST(p)`; `candidates()` skips any payload from ST-Girder (the channel key or `superReactions.by.stgirder`) and returns them separately; `pull()` adds a short note when such a copy is stored ("A reactions hand-off from ST-Girder (sent …) is stored in this browser but is not offered. ST-Girder is no longer a source of superstructure reactions (engineer decision 2026-10-19: ST-Girder is connected to GirderDetail only)."); Import refuses a file sent by ST-Girder (nothing changed); the new-data marker (`newOK()`) ignores an ST-Girder payload; the Reactions tab shows "ST-Girder reactions in this browser are not offered" (with the note as tooltip) while an old copy is stored; the button reads "Pull from PS-Beam". Reactions already applied from ST-Girder stay in `P.rx.data` and their source records in `P.rxSrc` (saved data, unchanged).
- **Saved data:** none changed. **§4:** no formula, factor or result changed. Reactions from GirderDetail: separate, later PR (engineer decision 1).
- **How verified:** `node tests/check-syntax.mjs index.html psbeam.html lldf.html "Bridge Substructure Loading.html" tools.html` (all pass); `node tests/compare.mjs --tool page --file <each>` against main (bcbd913): psbeam, lldf, SubLoads and tools storage identical, page text differs only by the removed ST-Girder controls and the reworded ST-Girder mentions (psbeam: the "ST-Girder ↗" button; lldf: the "ST ↗" button and the self-weight notes; tools: the ST-Girder card), no console errors; index.html with a longer load timeout (scratch script): page text identical apart from the removed "🅢 Composite Steel Design App ↗" hand-off button, no console errors, the embedded-app bar lists only "PS-Beam →" / "LL & DL"; a saved ST-Girder capacity zone is replaced and the notice shown, a PS-Beam zone kept; lldf with an old ST-Girder `lldfGeom`: nothing offered; SubLoads with old ST-Girder copies: "Pull from PS-Beam" lists only PS-Beam, the short note is shown, no new-data marker for ST-Girder. ST-Girder's own checks: branch claude/stgirder-disconnect.
- **Diff (main → branch, `git diff -U0`; runs of more than 30 deleted lines and hunks that only delete are summarised by their first and last line):**
```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 4fe55e2..1be091f 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -3234 +3234,3 @@ async function rxImport(file) {
-   Reactions tab: "Pull from PS-Beam / ST-Girder" (with a new-data marker) and "Import hand-off (JSON)".
+   Reactions tab: "Pull from PS-Beam" (with a new-data marker) and "Import hand-off (JSON)". ST-Girder is
+   not a source since 2026-10-19 (engineer decision: it is connected to GirderDetail only; reactions from
+   GirderDetail are a later change): a payload from ST-Girder is not listed, adopted or imported.
@@ -3241 +3243,5 @@ async function rxImport(file) {
-  const BY = ['psbeam', 'stgirder', 'mct'];
+  const BY = ['psbeam', 'mct'];
+  const isST = p => !!p && (p.producer === 'ST-Girder' || p.producerFile === 'stgirder.html');
+  const ST_MSG = 'ST-Girder is no longer a source of superstructure reactions (engineer decision 2026-10-19: ST-Girder is connected to GirderDetail only).';
+  /* the latest payload on the channel is new for SubLoads, and not ST-Girder's */
+  const newOK = () => { if (!BX() || !BX().isNew(CH, RID)) return false; const r = BX().read(CH, SCH, 1); return !(r.ok && isST(r.payload)); };
@@ -3252,3 +3258,5 @@ async function rxImport(file) {
-    const out = [], seen = {}, errs = [];
-    if (!BX()) return { list: out, errs: ['The hand-off helper is not available in this browser.'] };
-    const add = (r, via) => { if (r.ok) { const p = r.payload, key = (p.producer || '') + '|' + (p.producedAt || ''); if (!seen[key]) { seen[key] = 1; out.push(p); } } else if (!r.empty) errs.push(`${via}: ${r.error}`); };
+    const out = [], seen = {}, errs = [], st = [];
+    if (!BX()) return { list: out, errs: ['The hand-off helper is not available in this browser.'], st };
+    const add = (r, via) => { if (r.ok) { const p = r.payload, key = (p.producer || '') + '|' + (p.producedAt || ''); if (seen[key]) return; seen[key] = 1;
+      if (isST(p)) { st.push(p); return; }   // ST-Girder: not offered (2026-10-19)
+      out.push(p); } else if (!r.empty) errs.push(`${via}: ${r.error}`); };
@@ -3256,0 +3265 @@ async function rxImport(file) {
+    add(BX().read(`${CH}.by.stgirder`, SCH, 1), 'old copy from ST-Girder');   // read only to say it is not offered
@@ -3258 +3267 @@ async function rxImport(file) {
-    return { list: out, errs };
+    return { list: out, errs, st };
@@ -3259,0 +3269,5 @@ async function rxImport(file) {
+  /* ST-Girder copies still stored in this browser (shown as a short note on the Reactions tab) */
+  const stOld = () => { if (!BX()) return []; const o = [], s = {};
+    [CH, `${CH}.by.stgirder`].forEach(k => { const r = BX().read(k, SCH, 1); if (r.ok && isST(r.payload) && !s[r.payload.producedAt]) { s[r.payload.producedAt] = 1; o.push(r.payload); } });
+    return o; };
+  const stNote = st => st.length ? `A reactions hand-off from ST-Girder (sent ${st.map(p => when(p.producedAt)).join(', ')}) is stored in this browser but is not offered. ${ST_MSG}` : '';
@@ -3378 +3392 @@ async function rxImport(file) {
-    if (!r.list.length) { alert(r.errs.length ? `Cannot pull the reactions: ${r.errs.join('; ')}` : 'No superstructure reactions have been sent yet. In PS-Beam or ST-Girder click "Send reactions to Substructure Loading", then pull here.'); return; }
+    if (!r.list.length) { alert((r.errs.length ? `Cannot pull the reactions: ${r.errs.join('; ')}` : 'No superstructure reactions have been sent yet. In PS-Beam click "Send reactions to Substructure Loading", then pull here.') + (r.st.length ? '\n\n' + stNote(r.st) : '')); return; }
@@ -3379,0 +3394 @@ async function rxImport(file) {
+    if (r.st.length) flash(stNote(r.st));
@@ -3383 +3398,3 @@ async function rxImport(file) {
-    BX().importFile(file, SCH, 1, r => { if (r.error) { alert(`Cannot import ${file.name}: ${r.error}`); return; } openDialog([r.payload], 'file: ' + file.name, []); });
+    BX().importFile(file, SCH, 1, r => { if (r.error) { alert(`Cannot import ${file.name}: ${r.error}`); return; }
+      if (isST(r.payload)) { alert(`Cannot import ${file.name}: it was sent by ST-Girder. ${ST_MSG} Nothing was changed.`); return; }
+      openDialog([r.payload], 'file: ' + file.name, []); });
@@ -3395 +3412 @@ async function rxImport(file) {
-    let h = pr(); const isNew = BX() ? BX().isNew(CH, RID) : false; let latest = null;
+    let h = pr(); const isNew = newOK(); let latest = null;
@@ -3397 +3414 @@ async function rxImport(file) {
-    const btns = `<button type="button" class="btn btn-sm" id="rx-pull" title="Pull the unfactored girder-line reactions sent by PS-Beam or ST-Girder (asks first)">Pull from PS-Beam / ST-Girder</button><button type="button" class="btn btn-sm" id="rx-hf-imp" title="Import a superReactions hand-off JSON file (asks first)">Import hand-off (JSON)</button><input type="file" id="rx-hf-in" accept=".json,application/json" hidden>${isNew ? `<span class="rxh-new">New data available${latest ? `: ${esc(latest.producer || '')}, ${esc(when(latest.producedAt))}` : ''}</span>` : ''}`;
+    const btns = `<button type="button" class="btn btn-sm" id="rx-pull" title="Pull the unfactored girder-line reactions sent by PS-Beam (asks first)">Pull from PS-Beam</button><button type="button" class="btn btn-sm" id="rx-hf-imp" title="Import a superReactions hand-off JSON file (asks first)">Import hand-off (JSON)</button><input type="file" id="rx-hf-in" accept=".json,application/json" hidden>${isNew ? `<span class="rxh-new">New data available${latest ? `: ${esc(latest.producer || '')}, ${esc(when(latest.producedAt))}` : ''}</span>` : ''}${stOld().length ? `<span class="rxh-new" title="${esc(stNote(stOld()))}">ST-Girder reactions in this browser are not offered</span>` : ''}`;
@@ -3407 +3424 @@ async function rxImport(file) {
-  const bs = buildSide; buildSide = function () { bs(); const t = document.querySelector('.itab[data-pane="rx"]'); if (t) { const n = BX() ? BX().isNew(CH, RID) : false; t.classList.toggle('bx-new', n); t.title = n ? 'New superstructure reactions are available to pull' : ''; } };
+  const bs = buildSide; buildSide = function () { bs(); const t = document.querySelector('.itab[data-pane="rx"]'); if (t) { const n = newOK(); t.classList.toggle('bx-new', n); t.title = n ? 'New superstructure reactions are available to pull' : ''; } };
diff --git a/tools.html b/tools.html
index e93548b..9f9a238 100644
--- a/tools.html
+++ b/tools.html
@@ -66 +66 @@ details.checks ul{margin:0;padding-left:20px}details.checks li{margin:3px 0}deta
-<a class="card" href="stgirder.html" target="_blank"><div class="name">ST-Girder</div><div class="desc">Steel plate girder design: flexure, shear, fatigue, stiffeners, studs, rating.</div><span class="tag">AASHTO LRFD Sec. 6</span></a>
+<a class="card" href="stgirder.html" target="_blank"><div class="name">ST-Girder</div><div class="desc">Steel plate girder design: flexure, shear, fatigue, stiffeners, studs, rating. Connected to GirderDetail only (demands from Steel Bridge Beam Modules); not linked to the MCT, PS-Girder, LL &amp; DL or Substructure tools.</div><span class="tag">AASHTO LRFD Sec. 6</span></a>
```

## 2026-10-19 — PR: claude/gd-superreactions (SRX: steel girder reactions for Bridge Substructure Loading from GirderDetail; engineer decision 2026-10-19; cross-tool PR with Steel Bridge Beam Modules.html, Bridge Substructure Loading.html, HANDOFF.md §4.4, AUDIT.md, tools.html, ENGINEER_CHECKS GD72; PR #311: https://github.com/mlococo88/All-Structural/pull/311)

### SRX. Reactions from GirderDetail (every girder, by number)   [RECEIVER CHANGE — PS-Beam and older payloads adopt exactly as before; §4 callout: steel reactions now from GirderDetail]
- **Engineer decision (2026-10-19):** steel girder reactions come from GirderDetail (Steel Bridge Beam Modules), replacing the ST-Girder source removed in STDISC.
- **Where (`patchRxHandoff`):** `BY` gains `'girderdetail'` (anchor `const BY = ['psbeam', 'mct', 'girderdetail'];`), so `superReactions.by.girderdetail` is listed with the others. New `ownSum` / `ownTxt` (optional `ownerRules`, validated: m, η max, η min finite and positive, else ignored). `pickSource`: `DLG.byN` when the payload has `allGirders` and G-numbered labels; then the girder preset is the new `'bynum'` (every SubLoads girder that has a source girder of the same number) and `plan()` takes, for each target girder Gj, the source girder labelled Gj (otherwise one source girder for every ticked girder, as before). Dialog: "Girder line … (every girder of the bridge)", an "Owner load rules" row (information only, not applied), a "Source girders" select (each girder to the same number / one source girder to the girders chosen below; a different girder count is warned), the source-girder select reads "Show the values of" in by-number mode. Source record `P.rxSrc[]`: optional `byNumber:true`, `ownerRules:{ owner, m, etaMax, etaMin, haunch0 }`, `girder` "G1, …, Gn, each to the girder with the same number"; `srcText` adds the owner rules when recorded. Button "Pull from PS-Beam / GirderDetail"; the "nothing sent yet" alert names GirderDetail. New: the Summary tab note under the substructure units table lists the recorded hand-off sources (wraps `summaryHtml`; also printed in the report's Summary chapter); nothing is added when no source is recorded.
- **Unchanged:** validation (`check`), unit conversion, support mapping (`defTarget`: "Abut. 1" → first unit, "Pier k" → unit k, "Abut. 2" → last unit), replace / add, ST-Girder refusal, the import path, the new-data marker, every load calculation. A payload without `allGirders` follows exactly the old path.
- **Saved data:** optional fields only (`P.rxSrc[].byNumber`, `P.rxSrc[].ownerRules`); old projects open unchanged; main reads the new records (unknown fields ignored).
- **§4 callout (steel reactions now from GirderDetail's continuous staged analysis instead of ST-Girder's copy):** no SubLoads formula or factor changes; the reactions adopted for a steel bridge change. Built-in GirderDetail project (owner MassDOT) into the SubLoads built-in bridge (same geometry, 110 / 140 / 110 ft, 5 girders at 9.5 ft), compared with what main before #309 did with the same bridge: ST-Girder at 71fbbaa fed with GirderDetail's G1 and G2 "Send to ST-Girder" payloads, its "Send reactions" for every span (the end shears of that span), pier shares added, G1 applied to G1/G5 and G2 to G2–G4 (position, the old default):

| Support, girder | Old (ST-Girder copy) DC1 / DC2 / DW | New (GirderDetail) DC1 / DC2 / DW |
|---|---|---|
| Abut. 1, G1 | 43.257 / 13.297 / 8.090 | 44.008 / 13.467 / 8.194 |
| Abut. 1, G2 | 51.592 / 9.771 / 8.093 | 52.639 / 9.896 / 8.197 |
| Abut. 1, G3 | 51.592 / 9.771 / 8.093 | 52.639 / 6.320 / 8.197 |
| Pier 1, G1 | 162.710 / 47.581 / 28.948 | 164.139 / 47.922 / 29.156 |
| Pier 1, G2 | 193.103 / 34.948 / 28.946 | 194.934 / 35.198 / 29.153 |
| Pier 1, G3 | 193.103 / 34.948 / 28.946 | 194.934 / 22.480 / 29.153 |

  Two reasons: (1) ST-Girder's copy was the element shear next to the support, without the load on the support node itself (half an element of uniform load and the end cross-frame point loads on the bearing line): e.g. G2 Abut. 1 DC1 51.592 + 2.094 klf × 0.5 ft = 52.639; Pier 1 DC2 17.412 + 17.536 = 34.948, + 0.251 = 35.198. (2) ST-Girder sent one interior girder (G2) for all interior girders; GirderDetail sends each girder, so G3 gets its own DC2 (MassDOT pile-cap distribution: 0.160 vs 0.251 klf). Governing results that change (SubLoads Summary "Governing design forces", Strength I; the others are unchanged):

| Unit, section | Old | New | Change |
|---|---|---|---|
| Abut. 1, bridge seat, P max (kip) | 960.6 | 963.6 | +0.31% |
| Abut. 1, bottom of footing, P max (kip) | 2541.8 | 2544.8 | +0.12% |
| Abut. 1, bottom of footing, M_l max / min (kip-ft) | 4149.8 / −1246.6 | 4153.6 / −1244.2 | +0.09% |
| Pier 1, bottom of footing, P max / min (kip) | 3506.6 / 1735.1 | 3504.5 / 1733.1 | −0.06% |
| Pier 2, bottom of footing, P max / min (kip) | 3358.0 / 1625.5 | 3355.9 / 1623.6 | −0.06% |
| Abut. 2, bridge seat, P max (kip) | 960.7 | 963.7 | +0.31% |
| Abut. 2, bottom of footing, M_l max / min (kip-ft) | 1441.5 / −4442.4 | 1439.1 / −4446.2 | −0.17% / +0.09% |

  At the piers the lower G3 DC2 (−12.5 kip per pier) outweighs the higher DC1 of every girder.
- **Hand check (built-in, G2 interior, Pier 1, DC2; staged model):** shear just left of the pier V_L = −17.536 kip, just right V_R = +17.412 kip (Structural analysis "Shears, unfactored", both sides of the pier), load on the pier node w·trib = 0.25053 klf × 1.0 ft = 0.251 kip: R = V_R − V_L + w·trib = 17.412 + 17.536 + 0.251 = **35.198 kip** = the sent value. Abut. 1: R = V + w·trib = 9.771 + 0.25053 × 0.5 = **9.896 kip**. Equilibrium: 2 × 9.896 + 2 × 35.198 = 90.19 kip = 0.25053 × 360 = 90.19 kip (check SA2).
- **Hand check (closed form, constant EI):** with the Structural analysis model set to "Constant EI" the same code gives DW (w = 0.2075 klf, every girder) 8.410 kip at the abutments and 28.940 kip at the piers. Three-moment equation, spans 110 / 140 / 110, symmetric: M₁(2(L₁ + L₂) + L₂) = −w(L₁³ + L₂³)/4 → M₁ = −w(1,331,000 + 2,744,000)/4/640 = −1591.8w; R₀ = wL₁/2 + M₁/L₁ = 55w − 14.471w = 40.529w = **8.410 kip**; R₁ = 180w − 40.529w = 139.471w = **28.940 kip**. The staged model (stiffer composite section over the piers) gives 8.194 / 29.156 kip, about 2.6% less at the abutments and 0.7% more at the piers.
- **How verified:** `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: all scripts pass. origin/main vs branch, headless, same seeded storage, Pull → default dialog → Apply: a real PS-Beam payload (PS-Beam's own button), a PS-Beam MIDAS-style payload (Support 2/3), an older two-girder payload on the `mct` copy, an old ST-Girder copy beside a PS-Beam payload, an ST-Girder payload on the channel key: dialog text, defaults, the cells written, `P.rx.data`, `P.rxSrc`, the Dead load tab and the report basis **identical**; the only differences are the button label and, after an adoption, the new source line on the Summary tab. ST-Girder refusal unchanged. `node tests/compare.mjs --tool page --file "Bridge Substructure Loading.html"` (see the PR). End to end with GirderDetail: Send → Pull → Apply, 60 / 60 values equal to the payload, the source on the Reactions tab, the Summary tab and the report basis, no console errors.
- **Other copies:** none (the receiver code exists only here). Sender: `fixlog/Steel Bridge Beam Modules.md` SRX.
- **Open items:** ENGINEER_CHECKS GD72 (utilities not carried; owner rules not applied; by-number default).

Diff (`Bridge Substructure Loading.html`, `git diff -U0`):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 1be091f..06e7a50 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -3234,3 +3234,5 @@ async function rxImport(file) {
-   Reactions tab: "Pull from PS-Beam" (with a new-data marker) and "Import hand-off (JSON)". ST-Girder is
-   not a source since 2026-10-19 (engineer decision: it is connected to GirderDetail only; reactions from
-   GirderDetail are a later change): a payload from ST-Girder is not listed, adopted or imported.
+   Reactions tab: "Pull from PS-Beam / GirderDetail" (with a new-data marker) and "Import hand-off (JSON)". ST-Girder is
+   not a source since 2026-10-19 (engineer decision: it is connected to GirderDetail only): a payload from ST-Girder is
+   not listed, adopted or imported. GirderDetail (Steel Bridge Beam Modules) sends every girder of the bridge
+   (optional field allGirders, SRX 2026-10-19): by default each source girder Gi goes to SubLoads girder Gi; its
+   optional ownerRules are shown and recorded for information, never applied (SubLoads uses its own load factors).
@@ -3243 +3245 @@ async function rxImport(file) {
-  const BY = ['psbeam', 'mct'];
+  const BY = ['psbeam', 'mct', 'girderdetail'];
@@ -3254,0 +3257,5 @@ async function rxImport(file) {
+  /* SRX (2026-10-19): optional ownerRules (GirderDetail): a short summary for display and the source record, or null when absent or not valid */
+  const ownSum = p => { const o = p && p.ownerRules; if (!o || typeof o !== 'object') return null; const m = o.llMultiplier && +o.llMultiplier.m, e = o.eta || {};
+    const pos = v => typeof v === 'number' && Number.isFinite(v) && v > 0; if (!pos(m) || !pos(+e.max) || !pos(+e.min)) return null;
+    return { owner: String(o.owner || ''), m, etaMax: +e.max, etaMin: +e.min, haunch0: o.haunchInProperties === false }; };
+  const ownTxt = o => `${o.owner || 'owner'}: design load multiplier m = ${o.m} on HL-93 LL+IM, load modifier η = ${o.etaMax} (max) / ${o.etaMin} (min factors)${o.haunch0 ? ', haunch 0 in composite section properties' : ''}`;
@@ -3316,0 +3324 @@ async function rxImport(file) {
+    if (preset === 'bynum') return all.filter(j => DLG && DLG.c && DLG.c.labels && DLG.c.labels.indexOf(`G${j + 1}`) >= 0);   // SRX: girders with a source of the same number
@@ -3334,0 +3343,3 @@ async function rxImport(file) {
+    // SRX (2026-10-19): a whole-bridge payload (allGirders, labels G1…Gn) goes by girder number by default
+    DLG.byN = !!p.allGirders && c.labels.length > 1 && c.labels.every(l => /^G\d+$/.test(l));
+    if (DLG.byN) { DLG.preset = 'bynum'; DLG.gir = presetGirders('bynum'); }
@@ -3342,3 +3353,4 @@ async function rxImport(file) {
-      const g = s.girders.find(x => x.label === lab); if (!g) return;
-      DLG.gir.forEach(j => ['dc1', 'dc2', 'dw'].forEach(c0 => { const key = side === 'ahead' ? c0 + 'a' : c0, row = P.rx.data[t.k][j], old = nz(row[key]);
-        out.push({ k: t.k, side, j, key, c0, old, val: r3(DLG.mode === 'add' ? old + g[c0] : g[c0]), src: s.id }); })); });
+      const g0 = s.girders.find(x => x.label === lab); if (!g0 && !DLG.byN) return;
+      DLG.gir.forEach(j => { const g = DLG.byN ? s.girders.find(x => x.label === `G${j + 1}`) : g0; if (!g) return;   // SRX: by number, Gi to Gi
+        ['dc1', 'dc2', 'dw'].forEach(c0 => { const key = side === 'ahead' ? c0 + 'a' : c0, row = P.rx.data[t.k][j], old = nz(row[key]);
+        out.push({ k: t.k, side, j, key, c0, old, val: r3(DLG.mode === 'add' ? old + g[c0] : g[c0]), src: s.id }); }); }); });
@@ -3353 +3365,2 @@ async function rxImport(file) {
-    if (!c.err) h += `<tr><td class="lbl">Girder line</td><td>${esc((p.girderLine && p.girderLine.label) || c.labels.join(', '))}${D.pos ? ` (${esc(D.pos)})` : ''}</td></tr><tr><td class="lbl">Basis</td><td>Unfactored, kip, per girder; IM ${p.imIncluded ? 'included' : 'not included'}, DF ${p.dfIncluded ? 'included' : 'not included'}</td></tr>`;
+    if (!c.err) h += `<tr><td class="lbl">Girder line</td><td>${esc((p.girderLine && p.girderLine.label) || c.labels.join(', '))}${p.allGirders && c.labels.length > 1 ? ' (every girder of the bridge)' : D.pos ? ` (${esc(D.pos)})` : ''}</td></tr><tr><td class="lbl">Basis</td><td>Unfactored, kip, per girder; IM ${p.imIncluded ? 'included' : 'not included'}, DF ${p.dfIncluded ? 'included' : 'not included'}</td></tr>`;
+    if (!c.err && ownSum(p)) h += `<tr><td class="lbl">Owner load rules</td><td>${esc(ownTxt(ownSum(p)))}. Information only: not in these unfactored reactions and not applied here; SubLoads applies its own load factors (Combinations tab).</td></tr>`;
@@ -3359 +3372,3 @@ async function rxImport(file) {
-    if (c.labels.length > 1) h += `<h3>Source girder</h3><select data-rxh="gl">${c.labels.map((l, i) => `<option value="${i}"${i === D.gl ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
+    if (p.allGirders && c.labels.length > 1 && c.labels.every(l => /^G\d+$/.test(l))) {   // SRX: whole-bridge payload
+      const n0 = nb(); h += `<h3>Source girders</h3><select data-rxh="byn"><option value="1"${D.byN ? ' selected' : ''}>Each girder to the girder with the same number (G1 → G1, G2 → G2, …)</option><option value="0"${D.byN ? '' : ' selected'}>One source girder to the girders chosen below</option></select>${c.labels.length !== n0 ? `<p style="color:var(--warn);margin-top:6px">${esc(p.producer || 'The producer')} sent ${c.labels.length} girders; this bridge has ${n0}. By number, girders without a source of the same number are not changed.</p>` : ''}`; }
+    if (c.labels.length > 1) h += `<h3>${D.byN ? 'Show the values of' : 'Source girder'}</h3><select data-rxh="gl">${c.labels.map((l, i) => `<option value="${i}"${i === D.gl ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
@@ -3366 +3381 @@ async function rxImport(file) {
-    const n = nb(), presets = [['pos', `Same position as the source (${D.pos === 'exterior' ? 'exterior: G1 and G' + n : 'interior: G2 to G' + (n - 1)})`], ['all', 'All girders'], ['int', 'Interior girders only'], ['ext', 'Exterior girders only (G1, G' + n + ')']].concat(D.idx >= 1 && D.idx <= n ? [['one', `Only G${D.idx} (the source beam number)`]] : []).concat([['custom', 'Custom (tick below)']]);
+    const n = nb(), presets = (D.byN ? [['bynum', 'Every girder with a source of the same number']] : []).concat([['pos', `Same position as the source (${D.pos === 'exterior' ? 'exterior: G1 and G' + n : 'interior: G2 to G' + (n - 1)})`], ['all', 'All girders'], ['int', 'Interior girders only'], ['ext', 'Exterior girders only (G1, G' + n + ')']].concat(D.idx >= 1 && D.idx <= n ? [['one', `Only G${D.idx} (the source beam number)`]] : []).concat([['custom', 'Custom (tick below)']]));
@@ -3383,0 +3399,2 @@ async function rxImport(file) {
+    if (D.byN) { rec.girder = `${D.c.labels.join(', ')}, each to the girder with the same number`; rec.position = ''; rec.byNumber = true; }   // SRX (optional fields)
+    const os = ownSum(p); if (os) rec.ownerRules = os;   // SRX: recorded for information only
@@ -3392 +3409 @@ async function rxImport(file) {
-    if (!r.list.length) { alert((r.errs.length ? `Cannot pull the reactions: ${r.errs.join('; ')}` : 'No superstructure reactions have been sent yet. In PS-Beam click "Send reactions to Substructure Loading", then pull here.') + (r.st.length ? '\n\n' + stNote(r.st) : '')); return; }
+    if (!r.list.length) { alert((r.errs.length ? `Cannot pull the reactions: ${r.errs.join('; ')}` : 'No superstructure reactions have been sent yet. In PS-Beam, or in GirderDetail (Steel Bridge Beam Modules, Structural analysis), click "Send reactions to Substructure Loading", then pull here.') + (r.st.length ? '\n\n' + stNote(r.st) : '')); return; }
@@ -3407 +3424 @@ async function rxImport(file) {
-    return `${esc(rec.producer)}${rec.producerFile ? ` (${esc(rec.producerFile)})` : ''}, produced ${esc(when(rec.producedAt))}, girder ${esc(rec.girder)}${rec.position ? ` (${esc(rec.position)})` : ''}, ${rec.mode === 'add' ? 'added to existing values' : 'replaced'}${where ? `: ${where}` : ''}`;
+    return `${esc(rec.producer)}${rec.producerFile ? ` (${esc(rec.producerFile)})` : ''}, produced ${esc(when(rec.producedAt))}, girder ${esc(rec.girder)}${rec.position ? ` (${esc(rec.position)})` : ''}, ${rec.mode === 'add' ? 'added to existing values' : 'replaced'}${where ? `: ${where}` : ''}${rec.ownerRules ? `; owner load rules ${esc(ownTxt(rec.ownerRules))} (information only, not applied here)` : ''}`;
@@ -3414 +3431 @@ async function rxImport(file) {
-    const btns = `<button type="button" class="btn btn-sm" id="rx-pull" title="Pull the unfactored girder-line reactions sent by PS-Beam (asks first)">Pull from PS-Beam</button><button type="button" class="btn btn-sm" id="rx-hf-imp" title="Import a superReactions hand-off JSON file (asks first)">Import hand-off (JSON)</button><input type="file" id="rx-hf-in" accept=".json,application/json" hidden>${isNew ? `<span class="rxh-new">New data available${latest ? `: ${esc(latest.producer || '')}, ${esc(when(latest.producedAt))}` : ''}</span>` : ''}${stOld().length ? `<span class="rxh-new" title="${esc(stNote(stOld()))}">ST-Girder reactions in this browser are not offered</span>` : ''}`;
+    const btns = `<button type="button" class="btn btn-sm" id="rx-pull" title="Pull the unfactored girder reactions sent by PS-Beam (one girder line) or GirderDetail (every girder) (asks first)">Pull from PS-Beam / GirderDetail</button><button type="button" class="btn btn-sm" id="rx-hf-imp" title="Import a superReactions hand-off JSON file (asks first)">Import hand-off (JSON)</button><input type="file" id="rx-hf-in" accept=".json,application/json" hidden>${isNew ? `<span class="rxh-new">New data available${latest ? `: ${esc(latest.producer || '')}, ${esc(when(latest.producedAt))}` : ''}</span>` : ''}${stOld().length ? `<span class="rxh-new" title="${esc(stNote(stOld()))}">ST-Girder reactions in this browser are not offered</span>` : ''}`;
@@ -3424,0 +3442,3 @@ async function rxImport(file) {
+  /* SRX (2026-10-19): the Summary tab (and the report's Summary chapter) names the hand-off sources under the units table; nothing when none is recorded */
+  const sh = summaryHtml; summaryHtml = function () { const h = sh(), recs = Array.isArray(P.rxSrc) ? P.rxSrc : []; if (!recs.length) return h;
+    return h.replace('DC and DW are the superstructure reactions summed over the girders (kip, unfactored).', `DC and DW are the superstructure reactions summed over the girders (kip, unfactored). Reactions hand-off (values may have been edited since; see the Reactions tab): ${recs.map(r => srcText(r)).join('; ')}.`); };
@@ -3441,0 +3462 @@ async function rxImport(file) {
+    else if (w === 'byn') { D.byN = t.value === '1'; D.preset = D.byN ? 'bynum' : 'pos'; D.gir = presetGirders(D.preset, D.pos, D.idx); }   // SRX
```

## 2026-10-19 — PR: claude/gd-superreactions-util (SRXU: MassDOT utilities carried from GirderDetail into Bridge Substructure Loading; engineer decision GD72a 2026-10-19; cross-tool PR with Steel Bridge Beam Modules.html, Bridge Substructure Loading.html, HANDOFF.md §4.4, AUDIT.md, ENGINEER_CHECKS GD72 closed; PR #312: https://github.com/mlococo88/All-Structural/pull/312)

### SRXU. MassDOT utilities from GirderDetail adopted as loads   [RESULT CHANGE for payloads with UT / UF — §4 callout; every other payload unchanged]
- **Engineer decision GD72a (2026-10-19):** UT as DW; UF as DC with 1.25 / 0 if representable, else as DC; shown as their own rows; if they cannot stay separate without a structural change, add them to DW / DC with a visible breakdown.
- **What was possible:** the combination code has DC (superstructure + substructure) and DW as its only permanent loads, with the factor pairs repeated in the Strength / Extreme / Service engines (several `pf(…, g, hi)` blocks and the combination patches). A separate UF load with 1.25 / 0 would be a structural change to every engine, so: the values are **stored and shown separately** (own keys, own table), and in the analysis UT is **added to DW** and UF **to DC2** (DC superstructure) at the bearings, with the breakdown stated on the Dead load tab and in the report. UF therefore takes the DC factors 1.25 max / **0.90 min** and Service 1.0 (GirderDetail: 1.25 / 0, Service 0 where it relieves): in minimum cases 0.90 UF is counted (less conservative there; 31.7 kip of P min at Pier 1 in the check case).
- **Where (`patchRxHandoff`):** `check()` reads optional `UT` / `UF` (finite, converted to kip) and returns `hasU`; `plan()` adds the cells `ut`, `uf` (`uta`, `ufa` on an ahead row; 0 where the source girder has none) only when `hasU`; the dialog shows UT / UF columns and a note; the source record gets `utilities:{ ut, uf }` and `srcText` states them. New block (anchor `/* ---------- SRXU (engineer decision 2026-10-19, GD72a)`): `utilTables` (table "MassDOT utilities from GirderDetail" under each support with the keys, editable inputs `rx.data.k.j.ut|uf|uta|ufa`, totals), a wrapper of `dlUnit` (UT added to `dw`, UF to `dc2`, then DC super and DW re-evaluated; returns the original result untouched when the support has no nonzero utility), a wrapper of `rxTotals` (Summary DC / DW include them), Dead load tab and report-basis breakdown text (`utTxt`), and a paste handler for the utilities table (the general one knows DC1, DC2, DW only).
- **Saved data:** new optional keys in `P.rx.data` rows (`ut`, `uf`, `uta`, `ufa`) and `P.rxSrc[].utilities`; additive. Old projects: unchanged. A project with them opened by main: the keys are ignored (the utilities are not carried there).
- **Check case (MassDOT util case, `tests/projects/gd/util.json`, owner MassDOT; GirderDetail payload pulled into the SubLoads built-in bridge with the defaults; before = main, which ignores the fields; after = this branch):**
  - Sent (kip, unfactored): G2 and G3 each UT 5.846 at each abutment and 21.154 at each pier, UF 4.872 / 17.628; G1, G4, G5 none. Sum check UT per girder: 2 × 5.85 + 2 × 21.15 = 54.0 = 0.150 klf × 360 ft; UF: 2 × 4.87 + 2 × 17.63 = 45.0 = 0.125 × 360. Both girders: UT 108.0, UF 90.0 kip (the source record).
  - Superstructure totals (sum of girders, Summary units table): Abut. 1 DC 299.0 → 308.7, DW 41.0 → 52.7; Pier 1 DC 1101.8 → 1137.1, DW 145.8 → 188.1 (Pier 1: UF 35.26, UT 42.31).
  - Governing results that change (Summary "Governing design forces"; Strength I unless noted):

| Unit, section, effect | Before | After |
|---|---|---|
| Abut. 1, bridge seat, P max (kip) | 963.6 | 993.3 |
| Abut. 1, bridge seat, M_t max / min (kip-ft) | 4173.9 / −4171.8 | 4320.1 / −4091.3 |
| Abut. 1, bottom of footing, P max (kip) | 2544.8 | 2574.5 |
| Abut. 1, bottom of footing, M_l max / min (kip-ft) | 4153.6 / −1244.2 | 4190.7 / −1223.7 |
| Pier 1, top of footing, P max / min (Str. III) (kip) | 2703.3 / 1149.3 | 2810.9 / 1208.5 |
| Pier 1, bottom of footing, P max / min (Str. III) (kip) | 3504.5 / 1733.1 | 3612.1 / 1792.3 |
| Pier 1, bottom of footing, M_t max / min (kip-ft) | 7429.5 / −7337.3 | 7958.3 / −7046.1 |
| Pier 1, bottom of footing, P Service I max (kip) | 2556.7 | 2634.3 |
| Pier 2, bottom of footing, P max / min (kip) | 3355.9 / 1623.6 | 3463.5 / 1682.8 |
| Abut. 2, bottom of footing, M_l max / min (kip-ft) | 1439.1 / −4446.2 | 1418.6 / −4483.3 |

  (Every resultant at the bridge seat, top and bottom of footing of every unit changes the same way; the full list is in the PR.) M_t grows because the utilities sit on G2 and G3, left of the bridge centerline.
  - **Hand check:** Abut. 1 bridge seat P max = previous + 1.50 × UT + 1.25 × UF = 963.6 + 1.50 × 11.69 + 1.25 × 9.74 = 963.6 + 17.54 + 12.18 = **993.3 kip** ✓. Pier 1 bottom of footing P max = 3504.5 + 1.50 × 42.31 + 1.25 × 35.26 = 3504.5 + 63.46 + 44.07 = **3612.0** (tool 3612.1, rounding) ✓. P min (Strength III, minimum factors) = 1733.1 + 0.65 × 42.31 + 0.90 × 35.26 = 1733.1 + 27.50 + 31.73 = **1792.3** ✓; with GirderDetail's 0 on UF it would be 1760.6 (the 31.7 kip counted in the minimum is the documented approximation). Service I = 2556.7 + 42.31 + 35.26 = **2634.3** ✓.
- **How verified:** `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: pass. origin/main (with SRX) vs branch, headless, Pull → defaults → Apply, then every text and value: real PS-Beam payload, PS-Beam MIDAS-style, older two-girder (`mct` copy), old ST-Girder copy beside PS-Beam, ST-Girder on the channel key, GirderDetail built-in (no utilities): **identical** in all six (dialog text, cells, `P.rx.data`, `P.rxSrc`, Summary, report basis, Dead load tab). `node tests/compare.mjs --tool page --file "Bridge Substructure Loading.html"`: identical. Util case: the before / after above (main vs branch, same payload); the utilities table, the Dead load breakdown and the report basis checked on screen (screenshots in the PR); 100 cells applied.
- **Other copies:** none. Sender: `fixlog/Steel Bridge Beam Modules.md` SRXU.
- **Open items:** none (GD72 closed). Noted: the Excel template / import (DC1, DC2, DW) does not include the utility columns.

Diff (`Bridge Substructure Loading.html`, `git diff -U0`):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 06e7a50..8a2a0af 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -3252 +3252 @@ async function rxImport(file) {
-  const LBL = { dc1: 'DC1', dc2: 'DC2', dw: 'DW' };
+  const LBL = { dc1: 'DC1', dc2: 'DC2', dw: 'DW', ut: 'UT', uf: 'UF' };
@@ -3292 +3292 @@ async function rxImport(file) {
-    const warns = [], labels = [], sups = [];
+    const warns = [], labels = [], sups = []; let hasU = false;
@@ -3302,0 +3303,2 @@ async function rxImport(file) {
+        for (const c of ['UT', 'UF']) { if (!g || g[c] == null) continue; const n = g[c];   // SRXU (2026-10-19): optional MassDOT utilities (GirderDetail)
+          if (typeof n !== 'number' || !f(n)) return { err: `support ${id}, ${lab}: ${c} is not a valid number` }; v[c.toLowerCase()] = n * kf; hasU = true; }
@@ -3308 +3310 @@ async function rxImport(file) {
-    return { sups, labels, warns };
+    return { sups, labels, warns, hasU };
@@ -3355,2 +3357,2 @@ async function rxImport(file) {
-        ['dc1', 'dc2', 'dw'].forEach(c0 => { const key = side === 'ahead' ? c0 + 'a' : c0, row = P.rx.data[t.k][j], old = nz(row[key]);
-        out.push({ k: t.k, side, j, key, c0, old, val: r3(DLG.mode === 'add' ? old + g[c0] : g[c0]), src: s.id }); }); }); });
+        (DLG.c.hasU ? ['dc1', 'dc2', 'dw', 'ut', 'uf'] : ['dc1', 'dc2', 'dw']).forEach(c0 => { const key = side === 'ahead' ? c0 + 'a' : c0, row = P.rx.data[t.k][j], old = nz(row[key]), gv = g[c0] || 0;   // SRXU: UT / UF (0 where the girder has none)
+        out.push({ k: t.k, side, j, key, c0, old, val: r3(DLG.mode === 'add' ? old + gv : gv), src: s.id }); }); }); });
@@ -3376 +3378,3 @@ async function rxImport(file) {
-    h += `<h3>Supports</h3><table class="mini-t"><thead><tr><th>From</th><th>DC1</th><th>DC2</th><th>DW</th><th>To SubLoads support</th><th>Bearing row</th></tr></thead><tbody>`;
+    const hu = !!c.hasU, uk = hu ? ['dc1', 'dc2', 'dw', 'ut', 'uf'] : ['dc1', 'dc2', 'dw'];   // SRXU
+    if (hu) h += `<p style="margin-top:6px"><b>MassDOT utilities from GirderDetail</b> are adopted as their own values (Reactions tab, under each support): UT (existing utilities) is carried as DW and UF (future utility allowance) as DC in the load cases; see the Dead load tab.</p>`;
+    h += `<h3>Supports</h3><table class="mini-t"><thead><tr><th>From</th><th>DC1</th><th>DC2</th><th>DW</th>${hu ? '<th>UT</th><th>UF</th>' : ''}<th>To SubLoads support</th><th>Bearing row</th></tr></thead><tbody>`;
@@ -3379 +3383 @@ async function rxImport(file) {
-      h += `<tr><td class="lbl">${esc(s.id)}${s.x != null ? ` <small>(x = ${f2(s.x)} ft)</small>` : ''}</td>${g ? ['dc1', 'dc2', 'dw'].map(k => `<td style="text-align:right">${f2(g[k])}</td>`).join('') : '<td colspan="3">(no value for this girder)</td>'}<td><select data-rxh="k" data-i="${i}">${opt(i, t.k)}</select></td><td>${t.k >= 0 && isJoint(t.k) ? `<select data-rxh="side" data-i="${i}"><option value="back"${t.side === 'back' ? ' selected' : ''}>back (span behind)</option><option value="ahead"${t.side === 'ahead' ? ' selected' : ''}>ahead (span ahead)</option></select>` : '<span style="color:var(--muted)">single row</span>'}</td></tr>`; });
+      h += `<tr><td class="lbl">${esc(s.id)}${s.x != null ? ` <small>(x = ${f2(s.x)} ft)</small>` : ''}</td>${g ? uk.map(k => `<td style="text-align:right">${f2(g[k] || 0)}</td>`).join('') : `<td colspan="${uk.length}">(no value for this girder)</td>`}<td><select data-rxh="k" data-i="${i}">${opt(i, t.k)}</select></td><td>${t.k >= 0 && isJoint(t.k) ? `<select data-rxh="side" data-i="${i}"><option value="back"${t.side === 'back' ? ' selected' : ''}>back (span behind)</option><option value="ahead"${t.side === 'ahead' ? ' selected' : ''}>ahead (span ahead)</option></select>` : '<span style="color:var(--muted)">single row</span>'}</td></tr>`; });
@@ -3400,0 +3405 @@ async function rxImport(file) {
+    if (D.c.hasU) rec.utilities = { ut: r3(pl.cells.filter(x => x.c0 === 'ut').reduce((a, x) => a + x.val, 0)), uf: r3(pl.cells.filter(x => x.c0 === 'uf').reduce((a, x) => a + x.val, 0)) };   // SRXU (optional)
@@ -3424 +3429 @@ async function rxImport(file) {
-    return `${esc(rec.producer)}${rec.producerFile ? ` (${esc(rec.producerFile)})` : ''}, produced ${esc(when(rec.producedAt))}, girder ${esc(rec.girder)}${rec.position ? ` (${esc(rec.position)})` : ''}, ${rec.mode === 'add' ? 'added to existing values' : 'replaced'}${where ? `: ${where}` : ''}${rec.ownerRules ? `; owner load rules ${esc(ownTxt(rec.ownerRules))} (information only, not applied here)` : ''}`;
+    return `${esc(rec.producer)}${rec.producerFile ? ` (${esc(rec.producerFile)})` : ''}, produced ${esc(when(rec.producedAt))}, girder ${esc(rec.girder)}${rec.position ? ` (${esc(rec.position)})` : ''}, ${rec.mode === 'add' ? 'added to existing values' : 'replaced'}${where ? `: ${where}` : ''}${rec.utilities ? `; MassDOT utilities from GirderDetail: UT ${f2(rec.utilities.ut)} kip (carried as DW), UF ${f2(rec.utilities.uf)} kip (carried as DC), as adopted` : ''}${rec.ownerRules ? `; owner load rules ${esc(ownTxt(rec.ownerRules))} (information only, not applied here)` : ''}`;
@@ -3439 +3444 @@ async function rxImport(file) {
-    return h;
+    return utilTables(h);
@@ -3440,0 +3446,34 @@ async function rxImport(file) {
+  /* ---------- SRXU (engineer decision 2026-10-19, GD72a): MassDOT utilities from GirderDetail ----------
+     Kept as their own values in P.rx.data rows (optional keys ut, uf; uta, ufa for the ahead row of an expansion joint) and shown as their own
+     table "MassDOT utilities from GirderDetail" under each support. In the analysis UT (existing utilities) is added to DW and UF (future utility
+     allowance) to DC (superstructure, with DC2): SubLoads has no separate permanent load type, so UF takes the DC factors (Strength 1.25 max /
+     0.90 min, Service 1.0) where GirderDetail uses 1.25 / 0 (Service 0 where it relieves). The Dead load tab and the report show the breakdown.
+     A support without these keys is computed exactly as before. */
+  const UK = ['ut', 'uf', 'uta', 'ufa'], hasUk = k => ((P.rx.data || [])[k] || []).some(r => r && UK.some(q => r[q] != null)), anyU = k => ((P.rx.data || [])[k] || []).some(r => r && UK.some(q => nz(r[q])));
+  function utilTables(h) { const G = MODEL.G; if (!G || G.E.length) return h; let pos = 0;
+    (P.units || []).forEach((u, k) => { const tag = `<div class="sec-h">${esc(u.name)}`; let i = h.indexOf(tag, pos);
+      while (i >= 0 && !/[< ]/.test(h.charAt(i + tag.length))) i = h.indexOf(tag, i + 1);
+      if (i < 0) return; const e = h.indexOf('</table>', i); if (e < 0) return; pos = e; if (!hasUk(k)) return;
+      const jt = !!(G.sup[k] && G.sup[k].joint), cols = jt ? [['ut', 'UT bk'], ['uf', 'UF bk'], ['uta', 'UT ah'], ['ufa', 'UF ah']] : [['ut', 'UT (as DW)'], ['uf', 'UF (as DC)']], row = P.rx.data[k];
+      const t = `</table><p class="note" style="padding:6px 0 2px"><b>MassDOT utilities from GirderDetail</b> (kip, unfactored; own values, not in the DC1, DC2, DW columns above). UT = existing utilities, carried as DW; UF = future utility allowance, carried as DC.</p><table class="mini-t"><thead><tr><th>Girder</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${row.map((r, j) => `<tr><td class="lbl">G${j + 1}</td>${cols.map(([c]) => `<td><input data-k="rx.data.${k}.${j}.${c}" data-kind="num" value="${esc(r && r[c] != null ? r[c] : 0)}"></td>`).join('')}</tr>`).join('')}<tr><td class="lbl">Total</td>${cols.map(([c]) => `<td style="text-align:right">${f1(row.reduce((a, r) => a + nz(r && r[c]), 0))}</td>`).join('')}</tr></tbody>`;
+      h = h.slice(0, e) + t + h.slice(e); pos = e + t.length; });
+    return h; }
+  // analysis: UT into DW, UF into DC2 (DC superstructure) at the bearings of every row; unchanged when the support has none
+  const dlu = dlUnit; dlUnit = function (G, UG, k, UM) { const r = dlu(G, UG, k, UM); if (!anyU(k)) return r;
+    const S = G.sup[k], d = (P.rx.data || [])[k] || [], nb = G.nb;
+    const L = key => S.rows.map((rw, ri) => { const a = new Float64Array(nb); for (let j = 0; j < nb; j++) { const c = d[j] || {}; a[j] = nz(ri === 1 ? c[key + 'a'] : c[key]); } return a; });
+    const add = (a, b) => a.map((rr, ri) => rr.map((v, j) => v + b[ri][j])), ut = L('ut'), uf = L('uf'), dc2 = add(r.dc2, uf), dw = add(r.dw, ut);
+    return { ...r, dc2, dw, ut, uf, DCs: UM.evalFn(add(r.dc1, dc2), false), DW: UM.evalFn(dw, false), has: true }; };
+  const rxt = rxTotals; rxTotals = function (G) { const t = rxt(G), d = P.rx.data || []; t.forEach((x, k) => (d[k] || []).forEach(r => { if (!r) return; const a = nz(r.uf) + nz(r.ufa), b = nz(r.ut) + nz(r.uta); if (a || b) { x.dc2 += a; x.dc += a; x.dw += b; } })); return t; };
+  const utTxt = k => { const d = (P.rx.data || [])[k] || [], sum = q => d.reduce((a, r) => a + nz(r && r[q]) + nz(r && r[q + 'a']), 0), by = q => d.map((r, j) => [j, nz(r && r[q]) + nz(r && r[q + 'a'])]).filter(x => x[1]).map(([j, v]) => `G${j + 1} ${f2(v)}`).join(', ');
+    return `MassDOT utilities from GirderDetail at ${esc(P.units[k].name)}: DW includes the existing utilities UT = ${f2(sum('ut'))} kip${by('ut') ? ` (${by('ut')})` : ''}; DC2 (DC superstructure) includes the future utility allowance UF = ${f2(sum('uf'))} kip${by('uf') ? ` (${by('uf')})` : ''}. UT takes the DW factors (Strength 1.50 / 0.65, as GirderDetail). UF takes the DC factors (Strength 1.25 max / 0.90 min, Service 1.0): GirderDetail uses 1.25 / 0 (Service 0 where it relieves), which SubLoads cannot represent without a separate load type, so where UF relieves (minimum cases) 0.90 UF is counted.`; };
+  { const dh0 = dlHtml; dlHtml = function () { const h = dh0(), k = P.ui.sel; if (!anyU(k)) return h;
+    return h.replace('Superstructure loads at the bearings</h3>', `Superstructure loads at the bearings</h3><p class="note" style="padding:0 0 6px">${utTxt(k)}</p>`); }; }
+  { const be0 = basisExtra; basisExtra = function () { const h = be0(), ks = (P.units || []).map((u, k) => k).filter(anyU); if (!ks.length) return h;
+    return h.replace(/(<td class="lbl">Superstructure reactions<\/td><td>[\s\S]*?)(<\/td><\/tr>)/, `$1<br>${ks.map(utTxt).join('<br>')}$2`); }; }
+  // paste into the utilities table: its own columns (the general paste handler knows DC1, DC2, DW only)
+  window.addEventListener('paste', e => { const t = e.target; if (!t || !t.dataset || !/^rx\.data\.\d+\.\d+\.(ut|uf|uta|ufa)$/.test(t.dataset.k || '')) return;
+    const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(txt.trim())) return;
+    e.preventDefault(); e.stopImmediatePropagation(); const [, , k, j0, c0] = t.dataset.k.split('.'), cols = ['ut', 'uf', 'uta', 'ufa'], ci = cols.indexOf(c0), row = P.rx.data[+k]; let n = 0;
+    txt.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '').forEach((l, a) => { const r = row[+j0 + a]; if (!r) return; l.split('\t').forEach((v, b) => { const c = cols[ci + b], x = num(v.replace(/,/g, '')); if (c && isFinite(x)) { r[c] = x; n++; } }); });
+    buildSide(); recompute(); autosave(); flash(`Pasted ${n} utility value${n === 1 ? '' : 's'} into ${esc(P.units[+k].name)}.`); }, true);
```

## 2026-10-19 — PR: claude/subloads-uf-loadtype (SRXF: the future utility allowance UF as its own permanent load, 1.25 / 0; engineer decision "merge, then fix UF min" after #312; PR #313: https://github.com/mlococo88/All-Structural/pull/313)

### SRXF. UF: own permanent load in the combinations   [RESULT CHANGE — §4 callout; projects without UF unchanged]
- **Engineer decision (2026-10-19, after #312):** give UF its own permanent load component: maximum factor where it adds, 0 where it relieves; Service 1.0 / 0; UT stays in DW (DW factors 1.50 / 0.65 already match GirderDetail).
- **Where the factors are applied:** one engine runs. `combine` is reassigned four times before the unified engine (`combine = function (k) {` after `function comboEval`, which replaces, not wraps, the earlier versions); the Combinations tab, the governing table (`govSumHtml`), the governing-effect lines, the DXF table, the concurrent sets (`concurrentSets` → `comboEval`) and the foundation / abutment hand-offs all go through `comboComps`. The earlier `combine` bodies (DC/DW `pf(…)` pairs) never run and are left as they are. Changed:
  - `comboComps` (anchor `if (D.UF) perm(D.UF, [L.dc[0], 0], 'UF')`): UF is a `perm` component with factors [the limit state's DC maximum (`lfOf(c).dc[0]`: Strength I, III, V and Extreme Event 1.25, Strength IV 1.50, Service I 1.0, follows a DC max override), 0]. The construction stage has no superstructure load, so no UF (as DC super).
  - `dlUnit` wrapper (SRXU block): `DC super` (`DCs`) is the original DC1 + DC2 without UF; new `D.UF` (only when a bearing has a nonzero UF). `dc2` / `dw` per bearing still include UF / UT (bearing table, seismic weight, abutment export: unfactored totals as before).
  - Dead load effects table: UF column and "DC + DW + UF" when the unit has UF; All units table: UF column when any unit has one. Combinations tab note: the UF factors. Breakdown note (Dead load tab, report basis): the 0.90 text replaced by the factors above.
- **Before (#312):** UF in DC super: Strength I 1.25 / **0.90**, Service I 1.0 / **1.0**, Strength IV 1.50 / 0.90. **After:** 1.25 / **0**, Service I 1.0 / **0**, Strength IV 1.50 / 0.
- **Governing provision:** MassDOT LRFD Bridge Manual Part I 3.5.5.2 (future utility allowance, not counted where it relieves), as GirderDetail's `utilities.future` (strMax 1.25, strMin 0, service 1.0, serviceRelieving 0); AASHTO LRFD 10th Ed. Tables 3.4.1-1, 3.4.1-2 for DC / DW.
- **Check case (util.json via GirderDetail into the SubLoads built-in bridge; before = main #312, after = this branch):** UF per pier 35.26 kip (G2 and G3 17.63 each; G2 at y = 9.84 ft, G3 at 0), per abutment 9.74 kip. Every maximum where UF adds is unchanged (e.g. Pier 1 bottom of footing P max 3612.1, Service I 2634.3; Abut. 1 seat P max 993.3). Changes, all where UF relieves:

| Unit, section, effect | Before (#312) | After |
|---|---|---|
| Pier 1, bottom of footing, P min (Strength III) | 1792.3 | **1760.6** |
| Pier 1, top of footing, P min (Strength III) | 1208.5 | 1176.8 |
| Pier 2, bottom of footing, P min (Strength III) | 1682.8 | 1651.1 |
| Pier 2, top of footing, P min (Strength III) | 1330.7 | 1299.0 |
| Pier 1, bottom of footing, M_t min (Strength I) | −7046.1 | −7202.1 |
| Pier 2, bottom of footing, M_t min | −6746.9 | −6902.9 |
| Abut. 1, bridge seat / bottom of footing, M_t min | −4091.3 / −3414.2 | −4134.4 / −3457.4 |
| Abut. 1, bottom of footing, M_l min | −1223.7 | −1234.7 |
| Abut. 2, bottom of footing, M_l max (Strength I) / Service I | 1418.6 / 557.5 | 1429.6 / 569.7 |
| Abut. 2, top of footing, M_l max (Strength V) / Service I | −1381.6 / −1298.2 | −1370.6 / −1286.0 |

  - **Hand check:** Pier 1 bottom of footing P min = (without utilities) 1733.1 + 0.65 × UT 42.31 + **0** × UF 35.26 = 1733.1 + 27.50 = **1760.6 kip** ✓ (before: + 0.90 × 35.26 = 31.73 → 1792.3). M_t min at Pier 1: UF moment about the bearing line center = 17.63 × 9.84 + 17.63 × 0 = 173.5 kip-ft; before 0.90 × 173.5 = 156.1 kip-ft relieved it, after 0: −7046.1 − 156.0 = **−7202.1** ✓.
- **How verified:** `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: pass. `node tests/compare.mjs --tool page --file "Bridge Substructure Loading.html"`: identical. origin/main vs branch, Pull → defaults → Apply: PS-Beam (real), PS-Beam MIDAS-style, older two-girder (`mct`), old ST-Girder copy, ST-Girder on the channel, GirderDetail built-in: identical (texts, cells, stored data). Every limit state's max / min array, the envelope and every concurrent set of every unit, numerically, main vs branch: identical for the built-in project and for the util payload with UF removed (UT only). Util payload: only the changes in the table above (every value compared).
- **Saved data:** none changed (UF already stored as `ut`/`uf` keys since SRXU).
- **Other copies:** none. GirderDetail unchanged.
- **Open items:** Strength IV takes UF at the DC maximum 1.50 (UF follows DC's γ_p; GirderDetail checks Strength I only, so its 1.25 does not say). Confirm, or fix UF's maximum at 1.25 in every Strength / Extreme limit state.

Diff (`Bridge Substructure Loading.html`, `git diff -U0`):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 8a2a0af..038486a 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -1468 +1468,2 @@ function dlHtml() {
-    ${respTable(r.UM.defs, [{ t: 'DC super' }, { t: 'DC sub' }, { t: 'DW' }, { t: 'DC + DW' }], (d, q) => [D.DCs[q], D.DCsub[q], D.DW[q], D.DCs[q] + D.DCsub[q] + D.DW[q]].map(v => `<td class="val">${fv(v, d.u)}</td>`).join(''))}
+    ${D.UF ? respTable(r.UM.defs, [{ t: 'DC super' }, { t: 'DC sub' }, { t: 'DW' }, { t: 'UF' }, { t: 'DC + DW + UF' }], (d, q) => [D.DCs[q], D.DCsub[q], D.DW[q], D.UF[q], D.DCs[q] + D.DCsub[q] + D.DW[q] + D.UF[q]].map(v => `<td class="val">${fv(v, d.u)}</td>`).join(''))   /* SRXF: future utility allowance, its own load */
+      : respTable(r.UM.defs, [{ t: 'DC super' }, { t: 'DC sub' }, { t: 'DW' }, { t: 'DC + DW' }], (d, q) => [D.DCs[q], D.DCsub[q], D.DW[q], D.DCs[q] + D.DCsub[q] + D.DW[q]].map(v => `<td class="val">${fv(v, d.u)}</td>`).join(''))}${D.UF ? '<p class="note" style="padding:6px 0 0">UF = future utility allowance (MassDOT utilities from GirderDetail), its own permanent load: DC super excludes it here; see the note above the bearing table.</p>' : ''}
@@ -1470,0 +1472 @@ function dlHtml() {
+  const anyUF = P.units.some((x, i) => { const rr = unitRes(i); return !rr.err && rr.DL && rr.DL.UF; });   // SRXF
@@ -1473,2 +1475,2 @@ function dlHtml() {
-    const Dl = rr.DL; return `<tr><td class="lbl">${esc(x.name)}</td><td>${lbl.charAt(0).toUpperCase() + lbl.slice(1)}</td><td class="val">${f1(Dl.DCs[qi])}</td><td class="val">${f1(Dl.DCsub[qi])}</td><td class="val">${f1(Dl.DW[qi])}</td><td class="val">${mt >= 0 ? f0(Dl.DCs[mt] + Dl.DCsub[mt] + Dl.DW[mt]) : '—'}</td></tr>`; }).join('');
-  h += `<div class="card"><div class="card-h"><h2>All units at the lowest section</h2><span class="sub">Unfactored axial (kip) and transverse moment of DC + DW (kip-ft)</span></div><div class="card-b tscroll"><table class="tbl"><thead><tr><th>Unit</th><th>Section</th><th class="right">DC super</th><th class="right">DC sub</th><th class="right">DW</th><th class="right">M<sub>t</sub>, DC + DW</th></tr></thead><tbody>${rowsAll}</tbody></table></div></div>`;
+    const Dl = rr.DL, uf = q => Dl.UF ? Dl.UF[q] : 0; return `<tr><td class="lbl">${esc(x.name)}</td><td>${lbl.charAt(0).toUpperCase() + lbl.slice(1)}</td><td class="val">${f1(Dl.DCs[qi])}</td><td class="val">${f1(Dl.DCsub[qi])}</td><td class="val">${f1(Dl.DW[qi])}</td>${anyUF ? `<td class="val">${f1(uf(qi))}</td>` : ''}<td class="val">${mt >= 0 ? f0(Dl.DCs[mt] + Dl.DCsub[mt] + Dl.DW[mt] + uf(mt)) : '—'}</td></tr>`; }).join('');
+  h += `<div class="card"><div class="card-h"><h2>All units at the lowest section</h2><span class="sub">Unfactored axial (kip) and transverse moment of DC + DW${anyUF ? ' + UF' : ''} (kip-ft)</span></div><div class="card-b tscroll"><table class="tbl"><thead><tr><th>Unit</th><th>Section</th><th class="right">DC super</th><th class="right">DC sub</th><th class="right">DW</th>${anyUF ? '<th class="right">UF</th>' : ''}<th class="right">M<sub>t</sub>, DC + DW${anyUF ? ' + UF' : ''}</th></tr></thead><tbody>${rowsAll}</tbody></table></div></div>`;
@@ -2917 +2919 @@ function comboComps(k, c) {
-  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); fix(p4.SH && sc(p4.SH, gSHof(k)), 'SH');   // γSH, Table 3.4.1-3: 0.5 with I_g, 1.0 with I_eff; steel substructures 1.0
+  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); if (D.UF) perm(D.UF, [L.dc[0], 0], 'UF'); fix(p4.SH && sc(p4.SH, gSHof(k)), 'SH');   // SRXF: future utility allowance (MassDOT), DC max factor where it adds, 0 where it relieves   // γSH, Table 3.4.1-3: 0.5 with I_g, 1.0 with I_eff; steel substructures 1.0
@@ -3448,3 +3450,3 @@ async function rxImport(file) {
-     table "MassDOT utilities from GirderDetail" under each support. In the analysis UT (existing utilities) is added to DW and UF (future utility
-     allowance) to DC (superstructure, with DC2): SubLoads has no separate permanent load type, so UF takes the DC factors (Strength 1.25 max /
-     0.90 min, Service 1.0) where GirderDetail uses 1.25 / 0 (Service 0 where it relieves). The Dead load tab and the report show the breakdown.
+     table "MassDOT utilities from GirderDetail" under each support. In the analysis UT (existing utilities) is added to DW; UF (future utility
+     allowance) is its own permanent load D.UF (SRXF, 2026-10-19), factored in comboComps with the limit state's DC maximum where it adds and 0
+     where it relieves (GirderDetail: 1.25 / 0, Service 1.0 / 0). The Dead load tab and the report show the breakdown.
@@ -3461,0 +3464,2 @@ async function rxImport(file) {
+  { const ch0 = comboHtml; comboHtml = function () { const h = ch0(), k = P.ui.sel; let D = null; try { D = unitRes(k).DL; } catch (e) { } if (!D || !D.UF) return h;   // SRXF
+      return h.replace('<p class="note" style="padding:8px 0 0">Load factors: ', '<p class="note" style="padding:8px 0 0">Load factors: UF (future utility allowance, MassDOT utilities from GirderDetail) in every limit state: the DC maximum factor where it adds, 0 where it relieves (MassDOT Part I 3.5.5.2, as GirderDetail); '); }; }
@@ -3465,2 +3469,3 @@ async function rxImport(file) {
-    const add = (a, b) => a.map((rr, ri) => rr.map((v, j) => v + b[ri][j])), ut = L('ut'), uf = L('uf'), dc2 = add(r.dc2, uf), dw = add(r.dw, ut);
-    return { ...r, dc2, dw, ut, uf, DCs: UM.evalFn(add(r.dc1, dc2), false), DW: UM.evalFn(dw, false), has: true }; };
+    const add = (a, b) => a.map((rr, ri) => rr.map((v, j) => v + b[ri][j])), ut = L('ut'), uf = L('uf'), dc2 = add(r.dc2, uf), dw = add(r.dw, ut), hasUF = uf.some(rr => rr.some(v => v));
+    // SRXF (engineer decision 2026-10-19): UF is its own permanent load (D.UF; factors in comboComps); DC super (r.DCs) excludes it. dc2 / dw keep the totals per bearing (tables, seismic weight, abutment export)
+    return { ...r, dc2, dw, ut, uf, ...(hasUF ? { UF: UM.evalFn(uf, false) } : {}), DW: UM.evalFn(dw, false), has: true }; };
@@ -3469 +3474 @@ async function rxImport(file) {
-    return `MassDOT utilities from GirderDetail at ${esc(P.units[k].name)}: DW includes the existing utilities UT = ${f2(sum('ut'))} kip${by('ut') ? ` (${by('ut')})` : ''}; DC2 (DC superstructure) includes the future utility allowance UF = ${f2(sum('uf'))} kip${by('uf') ? ` (${by('uf')})` : ''}. UT takes the DW factors (Strength 1.50 / 0.65, as GirderDetail). UF takes the DC factors (Strength 1.25 max / 0.90 min, Service 1.0): GirderDetail uses 1.25 / 0 (Service 0 where it relieves), which SubLoads cannot represent without a separate load type, so where UF relieves (minimum cases) 0.90 UF is counted.`; };
+    return `MassDOT utilities from GirderDetail at ${esc(P.units[k].name)}: DW includes the existing utilities UT = ${f2(sum('ut'))} kip${by('ut') ? ` (${by('ut')})` : ''}; the DC2 column of the bearing table below includes the future utility allowance UF = ${f2(sum('uf'))} kip${by('uf') ? ` (${by('uf')})` : ''}. UT takes the DW factors (Strength 1.50 / 0.65, as GirderDetail). In the load cases UF is its own permanent load (not in DC super): the limit state's DC maximum factor where it adds (Strength I 1.25, Service 1.0) and 0 where it relieves, as GirderDetail (MassDOT Part I 3.5.5.2); it is listed separately in the Dead load effects table.`; };
```

## 2026-10-19 — PR: claude/aashto10-substructure (AASHTO LRFD 10th Ed. renumbers and MassDOT edition note; wording only; PR #329: https://github.com/mlococo88/All-Structural/pull/329)

Basis: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024). Engineer decision 2026-10-19 ("follow the owner"): in MassDOT mode, state that the MassDOT manual is written to the AASHTO LRFD 9th Ed. and that the calculations follow the AASHTO LRFD 10th Ed. (2024). The seismic hazard method (3.10.2 to 3.10.4, site factors) is **not** changed here (engineer decision pending; separate PR).

### A10-1. Renumbered 10th Ed. tables and figures   [citation] [no result change]
Each number was looked up in the 10th Ed. text; the values the tool uses are the same as in the 10th Ed. tables.
- **Table 3.11.6.4-1 → Table 3.11.6.4.1-1** (h_eq for abutments perpendicular to traffic: 4.0 / 3.0 / 2.0 ft at H = 5 / 10 / ≥ 20 ft, the tool defaults `heq5: 4, heq10: 3, heq20: 2`). Table 3.11.6.4.1-2 is the retaining-wall table (walls parallel to traffic).
  - `earthHtml` fact, before: `<span>h<sub>eq</sub> (Table 3.11.6.4-1)</span>`; after: `<span>h<sub>eq</sub> (Table 3.11.6.4.1-1)</span>`.
  - Earth inputs note (anchor `balanced groundwater. h<sub>eq</sub> defaults are`), before: `h<sub>eq</sub> defaults are Table 3.11.6.4-1.</p>`; after: `h<sub>eq</sub> defaults are Table 3.11.6.4.1-1 (abutments; Table 3.11.6.4.1-2 is for walls parallel to traffic).</p>`.
- **Table 3.12.2.1.1-1 → Table 3.12.2.1-1** (Procedure A ranges; steel 0 to 120 °F moderate, −30 to 120 °F cold; concrete 10 to 80 °F, 0 to 80 °F; same as `TEMP_A`).
  - `TEMP_A` comment, before: `// Table 3.12.2.1.1-1, °F`; after: `// Table 3.12.2.1-1, °F`.
  - Temperature card subtitle (anchor `superstructure (Table 3.12.2.`), before: `(Table 3.12.2.1.1-1)`; after: `(Table 3.12.2.1-1)`.
  - Manual, Temperature item, before: `Procedure A uses the ranges of Table 3.12.2.1.1-1 by climate`; after: `… Table 3.12.2.1-1 by climate`.
- **Figures 3.12.2.2.1-1 to -4 → Figures 3.12.2.2-1 to -4** (T_MaxDesign / T_MinDesign contour maps).
  - Temperature card subtitle, before: `from Figures 3.12.2.2.1-1 to -4`; after: `from Figures 3.12.2.2-1 to -4`.
- References row (anchor `3.11.5, 3.11.6.4 (`), before: `3.11.6.4 (Table 3.11.6.4-1); 3.12.2 (Table 3.12.2.1.1-1);`; after: `3.11.6.4 (Tables 3.11.6.4.1-1, -2); 3.12.2 (Table 3.12.2.1-1, Figures 3.12.2.2-1 to -4);`.

### A10-2. MassDOT mode: manual written to the 9th Ed.; calculations 10th Ed.   [wording] [no result change]
- Manual, owner item, before: `<li><b>MassDOT</b> (Bridge Manual Part I, Chapter 3, January 2025):`; after: `<li><b>MassDOT</b> (Bridge Manual Part I, Chapter 3, January 2025; written to the AASHTO LRFD 9th Ed.; calculations per AASHTO LRFD 10th Ed. (2024)):`.
- Report design-basis row "Owner requirements" (anchor `rows.push(['Owner requirements'`), before: `'MassDOT LRFD Bridge Manual, Part I, Chapter 3 (January 2025): temperature,`; after: `'MassDOT LRFD Bridge Manual, Part I, Chapter 3 (January 2025; written to the AASHTO LRFD 9th Ed.; calculations per AASHTO LRFD 10th Ed. (2024)): temperature,`.
- References row `['MassDOT', …`, before: `(January 2025): 3.1.6,`; after: `(January 2025; written to the AASHTO LRFD 9th Ed.): 3.1.6,`.
- Report cover line (anchor `' · MassDOT LRFD Bridge Manual, Part I, Chapter 3 (January 2025`), before: `(January 2025)'`; after: `(January 2025; written to the AASHTO LRFD 9th Ed.)'`.
- DXF index sheet design basis, before: `' MassDOT Bridge Manual Part I, Chapter 3.'`; after: `' MassDOT Bridge Manual Part I, Chapter 3 (written to the AASHTO LRFD 9th Ed.).'`.

### Verification
- `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: all scripts pass.
- Headless Chromium, origin/main (12b90f7) vs branch, built-in project, four cases (owner AASHTO / MassDOT × temperature Procedure A / B): `MODEL.C` (every computed result) identical; every tab's text (except 3D) and the full printed report identical except the lines listed above; localStorage keys identical; no console errors.
- `node tests/compare.mjs --tool page --file "Bridge Substructure Loading.html"`: all sections identical.

### Open items (not changed)
- Seismic hazard (3.10.2 to 3.10.4, site factors, operational classes): pending engineer decision; separate PR.
- In MassDOT mode with Procedure B selected, the Temperature card subtitle reads "Procedure MassDOT 3.1.8, T_MaxDesign and T_MinDesign from Figures 3.12.2.2-1 to -4" (the figure text follows `T.proc !== 'A'`). Pre-existing display wording; the MassDOT ranges are what is used. Not changed.

## 2026-10-19 — PR: claude/aashto10-subloads-seismic (seismic ground motion per AASHTO LRFD 10th Ed. 3.10; engineer decision 2026-10-19, option (a); PR #339: https://github.com/mlococo88/All-Structural/pull/339)

Basis: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Art. 3.10.3.1 (Table 3.10.3.1-1), 3.10.4.1, 3.10.5, 3.10.6 (Table 3.10.6-1), 3.10.7.1 (Tables 3.10.7.1-1, -2), 3.10.9.1, 3.10.9.2, 11.6.5.2.1. Engineer decision 2026-10-19: the engineer enters the 22-period risk-targeted S_a table of the AASHTO-USGS database for the site; the AASHTO-2009 PGA / S_s / S_1 × F_pga / F_a / F_v method (Tables 3.10.3.2-1 to -3, three-point spectrum of 3.10.4.2) is removed. Neither article exists in the 10th Ed.

### EQ10-1. Ground motion from the entered S_a table   [calc change]
- **Where:** `eqSite()` (anchor `function eqSite() {`), constants above it (`SA_T`, `SC10`, `SC10_VSHI`, `SC10_VSLO`, `OPC`, `OPC_NAME`, `OPC_OLD`, `eqOpCat`), new `eqLnk`, new `parseSaTable`.
- **Before:**
  ```js
  const SF = {   // site factors, Tables 3.10.3.2-1 (F_pga, F_a) and -3 (F_v)
    a: { A: [0.8, 0.8, 0.8, 0.8, 0.8], B: [1, 1, 1, 1, 1], C: [1.2, 1.2, 1.1, 1.0, 1.0], D: [1.6, 1.4, 1.2, 1.1, 1.0], E: [2.5, 1.7, 1.2, 0.9, 0.9] },
    v: { A: [0.8, 0.8, 0.8, 0.8, 0.8], B: [1, 1, 1, 1, 1], C: [1.7, 1.6, 1.5, 1.4, 1.3], D: [2.4, 2.0, 1.8, 1.6, 1.5], E: [3.5, 3.2, 2.8, 2.4, 2.4] } };
  const sfAt = (tab, sc, x, xs) => { … };
  const R_TAB = { wall: [1.5, 1.5, 2.0], single: [1.5, 2.0, 3.0], multi: [1.5, 3.5, 5.0], pileC: [1.5, 2.0, 3.0], pileS: [1.5, 3.5, 5.0] };   // Table 3.10.7.1-1
  const OPI = { critical: 0, essential: 1, other: 2 };
  function eqSite() {
    const b = P.br, sc = b.siteClass || 'D', pga = num(b.pga), ss = num(b.ss), s1 = num(b.s1);
    const ok = isFinite(pga) && isFinite(ss) && isFinite(s1);
    const Fpga = isFinite(num(b.Fpga)) ? num(b.Fpga) : sfAt(SF.a, sc, pga, [0.1, 0.2, 0.3, 0.4, 0.5]);
    const Fa = isFinite(num(b.Fa)) ? num(b.Fa) : sfAt(SF.a, sc, ss, [0.25, 0.5, 0.75, 1.0, 1.25]);
    const Fv = isFinite(num(b.Fv)) ? num(b.Fv) : sfAt(SF.v, sc, s1, [0.1, 0.2, 0.3, 0.4, 0.5]);
    const As = Fpga * pga, SDS = Fa * ss, SD1 = Fv * s1, Ts = SD1 / SDS, T0 = 0.2 * Ts;
    const zone = !(SD1 >= 0) ? null : SD1 <= 0.15 ? 1 : SD1 <= 0.30 ? 2 : SD1 <= 0.50 ? 3 : 4;
    const Csm = T => !(T > 0) ? As : T < T0 ? As + (SDS - As) * T / T0 : T <= Ts ? SDS : SD1 / T;   // 3.10.4.2
    return { sc, pga, ss, s1, Fpga, Fa, Fv, As, SDS, SD1, Ts, T0, zone, Csm, ok: ok && isFinite(Fpga) && isFinite(Fa) && isFinite(Fv), op: b.opClass || 'other' };
  }
  ```
- **After** (R_TAB unchanged):
  ```js
  const SA_T = [0, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 7.5, 10];
  const SC10_VSHI = ['A', 'B', 'B/C', 'C'], SC10_VSLO = ['C/D', 'D', 'D/E', 'E'];
  const OPC = { critical: 0, recovery: 1, ordinary: 2 };
  const OPC_OLD = { critical: 'critical', essential: 'recovery', other: 'ordinary' };
  const eqOpCat = () => OPC[P.br.eqOpCat] != null ? P.br.eqOpCat : (OPC_OLD[P.br.opClass] || 'ordinary');
  function eqSite() {
    const b = P.br, sa = SA_T.map((T, i) => num((b.eqSa || [])[i])), sc = b.eqSiteClass || '', nOk = sa.filter(v => isFinite(v) && v >= 0).length;
    const legacy = ['pga', 'ss', 's1'].some(k => isFinite(num(b[k])));
    const vsAuto = b.eqVs !== 'gt' && b.eqVs !== 'le', vsHi = b.eqVs === 'gt' ? true : b.eqVs === 'le' ? false : SC10_VSHI.includes(sc) ? true : SC10_VSLO.includes(sc) ? false : null;
    const ok = nOk === 22 && !!sc && vsHi !== null, As = sa[0];
    const interp = T => { if (!(T > 0)) return { T: 0, i: 0, Sa: As }; if (!(T <= 10)) return { T, i: -1, Sa: NaN }; let i = 1; while (SA_T[i] < T) i++;
      const t0 = SA_T[i - 1], t1 = SA_T[i], s0 = sa[i - 1], s1 = sa[i]; return { T, i, t0, t1, s0, s1, Sa: T === t1 ? s1 : s0 + (s1 - s0) * (T - t0) / (t1 - t0) }; };
    const Csm = T => interp(T).Sa;
    const Tmax = vsHi ? 2 : 5, pts = SA_T.map((T, i) => ({ T, Sa: sa[i], TSa: T * sa[i] })).filter(p => p.T >= 1 && p.T <= Tmax);
    const pk = pts.reduce((a, p) => (p.TSa > a.TSa ? p : a), { T: NaN, TSa: -Infinity }), Sa1 = sa[SA_T.indexOf(1.0)];
    const SD1v = 0.9 * pk.TSa, SD1 = Math.max(SD1v, Sa1);
    const zone = !(SD1 >= 0) ? null : SD1 <= 0.15 ? 1 : SD1 <= 0.30 ? 2 : SD1 <= 0.50 ? 3 : 4;   // Table 3.10.6-1
    const kh0f = ['A', 'B', 'B/C'].includes(sc) ? 1.2 : 1.0, kh0 = kh0f * As;   // 11.6.5.2.1
    return { sc, sa, nOk, legacy, vsHi, vsAuto, Tmax, pts, pk, Sa1, SD1v, SD1, As, zone, kh0f, kh0, interp, Csm, ok, op: eqOpCat() };
  }
  ```
  (`SC10`, `OPC_NAME`, `eqLnk` and `parseSaTable`: copy from the file; anchors `const SC10 = [`, `const eqLnk =`, `function parseSaTable(txt)`.)
- **Provisions (10th Ed.):**
  - S_a at a period: the 22 listed values, linear between them; above 10 s site-specific (3.10.4.1).
  - A_s = S_a(T = 0) (3.10.4.1; notation list of Section 3).
  - S_D1 = max(0.90·max(T·S_a), S_a(1.0 s)), taking T·S_a at the listed periods from 1 to 2 s (v_s > 1,450 ft/s) or 1 to 5 s (v_s ≤ 1,450 ft/s) (3.10.6). The v_s range is an input: "From the site class" (A to C → > 1,450; C/D to E → ≤ 1,450, Table 3.10.3.1-1; F must be chosen) or entered.
  - Zone from S_D1, Table 3.10.6-1 (limits 0.15 / 0.30 / 0.50, unchanged).
  - The site class (Table 3.10.3.1-1, nine classes A to F) is a label: the database values already include it. It sets only k_h0 (EQ10-3) and the automatic v_s range.
- **`seismicModel`:** new line after the transverse period (anchor `CT = S0.Csm(TT), peT = CT * W / Ls;`): `if (TL > 10 || TT > 10) throw new Error(…)` (S_a beyond 10 s needs a site-specific analysis, 3.10.4.1).
- **Check case:** sample table (illustrative, not a real site), site class D:

  | T (s) | 0 | 0.01 | 0.02 | 0.03 | 0.05 | 0.075 | 0.1 | 0.15 | 0.2 | 0.25 | 0.3 | 0.4 | 0.5 | 0.75 | 1.0 | 1.5 | 2.0 | 3.0 | 4.0 | 5.0 | 7.5 | 10 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | S_a | 0.180 | 0.182 | 0.186 | 0.192 | 0.215 | 0.255 | 0.295 | 0.350 | 0.380 | 0.390 | 0.385 | 0.360 | 0.330 | 0.260 | 0.200 | 0.150 | 0.115 | 0.075 | 0.050 | 0.038 | 0.020 | 0.011 |

  - A_s = 0.180.
  - S_D1 (v_s ≤ 1,450 ft/s, 1 to 5 s): T·S_a = 0.200, 0.225, **0.230**, 0.225, 0.200, 0.190. 0.90 × 0.230 = 0.207 vs S_a(1.0) = 0.200, so S_D1 = 0.207 → Zone 2.
  - Built-in three-span example: T_L = 0.641 s → S_a = 0.330 + (0.260 − 0.330)(0.641 − 0.5)/(0.75 − 0.5) = 0.2905 (tool 0.29053). T_T = 0.242 s → 0.380 + (0.390 − 0.380)(0.242 − 0.2)/(0.25 − 0.2) = 0.3884 (tool 0.38838).
  - Before (old method, same bridge, PGA 0.15, S_s 0.30, S_1 0.08, class D):
    - F_pga = 1.5, F_a = 1.56, F_v = 2.4 → A_s = 0.225, S_DS = 0.468, S_D1 = 0.192 (Zone 2).
    - C_sm(0.641) = 0.192/0.641 = 0.2995; C_sm(0.242) = S_DS = 0.468.
  - Pier 1 elastic forces: long. 869.1 / trans. 576.4 kip before → 842.9 / 478.4 kip after (R = 3.5, so design 248.3 / 164.7 → 240.8 / 136.7 kip). Different inputs, so this shows the method, not a like-for-like comparison.

### EQ10-2. Operational categories critical / recovery / ordinary (3.10.5)   [rename; R unchanged]
- **Where:** `rOf`. Before: `const oi = OPI[P.br.opClass || 'other'];`. After: `const oi = OPC[eqOpCat()];`.
- Table 3.10.7.1-1 (10th Ed.) has the same R values under the new names (wall 1.5 / 1.5 / 2.0, single column 1.5 / 2.0 / 3.0, multiple column 1.5 / 3.5 / 5.0, pile bents 1.5 / 2.0 / 3.0 and 1.5 / 3.5 / 5.0), so `R_TAB` is unchanged. Table 3.10.7.1-2 is unchanged (0.8 superstructure to abutment).
- New input `br.eqOpCat` (select Ordinary / Recovery / Critical). Old `br.opClass` is kept in the file.

### EQ10-3. k_h0 = A_s, or 1.2·A_s for Site Class A, B or B/C (11.6.5.2.1)   [calc change on rock sites]
- **Where:** `earthLoads` (anchor `kh = S0.ok && !(isMass() && S0.zone === 1) ? nz(br.khR) *`).
- Before: `nz(br.khR) * S0.As`. After: `nz(br.khR) * S0.kh0`.
- `br.khR` is now the ratio k_h/k_h0. The value is unchanged (default 0.5, 11.6.5.2.2); the label changed from "Seismic k_h / A_s" to "Seismic k_h / k_h0".
- Check (sample table, A_s 0.180, k_h/k_h0 0.50):
  - Site class D: k_h = 0.50 × 0.180 = 0.090.
  - Site class B/C: k_h = 0.50 × 1.2 × 0.180 = 0.108 (tool 0.108).
  - Before (old method, PGA 0.15 class D): k_h = 0.5 × 0.225 = 0.1125.
- Unchanged and still using A_s: the Zone 1 connection force factor 0.15 / 0.25 (3.10.9.2), the single-span minimum A_s·N (3.10.9.1), the MassDOT "Low" SDC A rule (A_s < 0.05) and the support-length percentage of 4.7.4.4.

### EQ10-4. Input, migration of older files, display (§5, §6)   [UI / saved data]
- **Bridge tab, Seismic:**
  - inputs: site class (Table 3.10.3.1-1), v_s range for S_D1, latitude / longitude (record only);
  - a paste box with "Read pasted table" (`parseSaTable`) and "Clear table";
  - the 22-cell S_a table (`br.eqSa.0` to `.21`, typed values);
  - operational category, γ_EQ, R option;
  - a note with A_s, S_D1 and the zone, linked to the Seismic tab.
  - The parser accepts: period/value per line (tab, comma or spaces, header lines ignored, an index column allowed, a "PGA" line for T = 0), a period row with a value row, period/value pairs on one line, or the 22 values in period order. Anything else gives an error and changes nothing.
- **Removed:** the "Get from USGS" button and `usgsGet()` (the AASHTO-2009 web service), and the PGA / S_s / S_1 / F inputs.
- **Saved data:**
  - New `br.eqSa` (22 values), `br.eqSiteClass`, `br.eqVs`, `br.eqOpCat`.
  - Migration (wrapper on `migEHEQ`, anchor `const m0 = migEHEQ;`): a file with no `br.eqSa` gets a blank table, a blank site class, v_s "auto", and `eqOpCat` from `opClass` (essential → recovery, other → ordinary, critical → critical).
  - `pga`, `ss`, `s1`, `Fpga`, `Fa`, `Fv`, `siteClass`, `opClass`, `usgs`, `lat`, `lon` are kept as they are. Nothing is computed from them.
  - Such a file shows a notice on the Seismic tab and the Bridge tab, a warning in the Summary checks, and "not entered for the 10th Ed." in the report basis. Extreme Event I has no EQ until the table is entered.
- **Seismic tab (worked, §6):**
  - "Design response spectrum (3.10.4.1)": the 22 values, A_s, and the plot with the points.
  - "S_D1 and seismic zone (3.10.6)": T·S_a rows, the max, 0.90 × max, S_a(1 s), S_D1 = max(…), the Table 3.10.6-1 band → zone, the operational category, and k_h0 per 11.6.5.2.1.
  - "S_a at the computed periods (3.10.4.1)": T, the bracketing periods, the interpolation formula with values, and the result, for each segment and direction.
  - Links: Earth tab k_h0, report basis row and Bridge-tab note → the S_D1 card (`eqLnk`; "Seismic, §n.k" in the printed report).
- **Text:** report basis row, DXF index line (both copies), plan text, manual, references (3.10.2, 3.10.3.1, 3.10.4.1, 3.10.5, 3.10.6 …; 11.6.5.2.1; AASHTO-USGS database row replaces the USGS AASHTO-2009 row), in-tool open item.

### Verification
- `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: all scripts pass.
- **Headless Chromium, origin/main (a6570c0) vs branch:**
  - Built-in project with no seismic input: `MODEL.C`, every unit's EQ and Extreme Event I envelopes identical. Only the Seismic tab "no ground motion" text and the manual differ.
  - Main project with PGA 0.15 / S_s 0.30 / S_1 0.08 / D / essential, opened in the branch:
    - values kept (also after autosave), `eqOpCat` = recovery, not ok, no EQ;
    - notices shown on the Seismic tab, Bridge tab and Summary.
  - Sample table pasted through the UI (site class D):
    - A_s 0.180, S_D1 0.207, Zone 2;
    - C_sm at T_L / T_T equal to the hand interpolation (0.29053 / 0.38838);
    - k_h 0.090 (D) and 0.108 (B/C);
    - report shows the worked lines and "Zone 2 (Seismic, §6.9)".
  - Parser: 8 formats read correctly; a 3-number paste is refused. Typing a cell updates the table. No console errors.
- `compare.mjs --tool page`: `page.storage` differs only by the new `br.eq*` fields (blank table).

### Open items (not changed)
- **Abutment hand-off:** `subloads-abutment-v1` still sends `seismic.As` (now S_a(0) from the table). The abutment calculator applies its own k_h; it does not get the 1.2 factor for rock sites, and it still cites 3.10.4.2 (inventory).
- **MassDOT rules:** the MassDOT 3.4.4.x SDC A rules still map to Zone 1 / A_s < 0.05 as before; the MassDOT manual is written to the 9th Ed.
- **4.7.4.5 displacement amplification (S_DS = 0.90 × peak S_a):** not implemented, as before.

## 2026-10-20 — PR: claude/str4-subloads (STR4: Strength IV removed from the substructure combinations; engineer direction 2026-10-20 "accurate, not overly conservative"; same change as abutment_calculator #353 F44; PR #354: https://github.com/mlococo88/All-Structural/pull/354)

### STR4. Strength IV removed   [calc change] [less conservative only where Strength IV governed]
- **Provision:** AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Art. 3.4.1 (Strength IV: dead-load force effects in bridge superstructures) and C3.4.1 (not applicable to construction stages, substructures, earth-retaining systems or bearing design). Checked against the 10th Ed. text, p. 3-9. Every result of this tool is a substructure, bearing or foundation force, so Strength IV is removed everywhere.
- **Where:**
  - `COMBOS` (anchor `const COMBOS = [`): the entry `{ id: 'StrIV', name: 'Strength IV', dc: [1.50, 0.90], dw: [1.50, 0.65] }` is replaced by a comment.
  - TU factors by array position (anchor `Object.assign(COMBOS[0], { tu: 0.5 });`): Strength IV was index 2, so the positions move by one. Strength I, III, V keep 0.50; Service I, IV keep 1.00.
  - Extreme Event I insertion (anchor `COMBOS.splice(`): index 6 → 5, so EE I stays just before EE II (same order as before).
  - New `str4Old()` before `function lfOf(c)`: lists the numeric Strength IV overrides an older project has in `br.lf.StrIV`.
  - Bridge tab, "Load factors (Table 3.4.1-1)" note (anchor `Strength II (owner permit vehicle) is not included.`): says Strength IV is not included and why; if the project has saved Strength IV overrides, lists them as kept but not used.
  - Report basis, "Load factors" row (`basisExtra`, anchor `const ov = []; Object.entries(b.lf || {})`): Strength IV overrides are no longer listed as active overrides; the row says Strength IV is not used and lists any saved Strength IV overrides as kept, not used.
  - Plan text (anchor `combo: ['Strength I`): "Strength I to V" → "Strength I, III and V".
- **Before:** Strength IV (γDC 1.50 / 0.90, γDW 1.50 / 0.65, TU 0.50, no LL, no wind) entered the Strength / Extreme Event envelope, the concurrent design sets, the governing-forces table, the DXF tables and the foundation-loads hand-off. The future utility allowance UF (SRXF) took the limit state's DC maximum, i.e. 1.50 in Strength IV.
- **After:** no Strength IV anywhere. UF now takes 1.25 (Strength I, III, V, Extreme Event) or 1.0 (Service I) as its maximum; this closes SRXF's open item (UF at 1.50 in Strength IV) by removing the combination.
- **Saved data (§5):** no key or format change. An older project's `br.lf.StrIV` overrides are kept in the file (not moved to Strength I: a Strength IV DC factor is not a Strength I factor) and are shown on the Bridge tab and in the report basis as not used. Nothing else stored refers to Strength IV (the foundation-loads dialog selection is not saved).
- **Hand-off (HANDOFF.md §4.6, foundationLoads):** cases are built from `COMBOS`, so Strength IV cases are no longer sent. Format unchanged (schema 1). A payload already on the channel from an earlier version still carries them until the user sends again; Pile Designer and Spread Footing list whatever cases arrive.
- **Check case 1 (built-in project):** Strength IV governs no envelope value and no concurrent set: all 338 envelope values (169 effects, max and min), every other limit state's max / min and every concurrent set are identical (origin/main `2408b77` vs branch, headless Chromium). The foundation hand-off loses its Strength IV cases (32 over 4 units × 2 levels); every other case is identical.
- **Check case 2 (built-in project, every DC1 / DC2 / DW reaction × 6, DC/LL ≈ 12):** Pier 2, column axial at the base, unfactored DC (super + sub) = 6893.72 kip, DW = 874.20 kip, LL+IM max = 586.11 kip (BR, TU + FR, WA, EV = 0 at this section):
  - Before, Strength IV: 1.50 × 6893.72 + 1.50 × 874.20 = 10340.58 + 1311.30 = **11651.88 kip** (tool 11651.88), governing.
  - After, Strength I: 1.25 × 6893.72 + 1.50 × 874.20 + 1.75 × 586.11 = 8617.15 + 1311.30 + 1025.68 = **10954.14 kip** (tool 10954.14), governing (Strength V 10719.69, Strength III 9928.45).
  - 20 envelope values change in this case (all were Strength IV), e.g. Pier 1 bottom of footing P max 12338.29 → 11421.91, Pier 2 cap moment at column face min −51043.66 → −49702.11 kip-ft, Abut. 1 bottom of footing P max 4750.15 → 4696.36; 14 concurrent sets move from Strength IV to Strength I. All other values identical.
- **How verified:** `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: pass. `node tests/compare.mjs --tool page --file "Bridge Substructure Loading.html"`: page text and storage identical. Headless Chromium, origin/main vs branch, built-in and × 6 projects: every limit state's max / min array for every unit (Strength IV excluded) identical, the envelope differs only where Strength IV governed, concurrent sets ditto, hand-off cases identical except the dropped Strength IV cases. Combinations tab of each unit renders without Strength IV, no console errors. Older project with `br.lf.StrIV.dcMax = 1.6` and `br.lf.StrI.ll = 1.80`: opens, the Strength IV override is kept in storage and listed as not used on the Bridge tab and in the report basis; Strength I's override still applies.
- **Other copies:** abutment_calculator.html removed Strength IV in #353 (F44). No other copy of this code.
- **Open items:** none.

Diff (`Bridge Substructure Loading.html`, `git diff -U0` against origin/main `2408b77`):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 9d3d514..895aaeb 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -979 +979 @@ const PLAN = {
-  combo: ['Strength I to V, Extreme Event I and II, and Service I (Tables 3.4.1-1 and 3.4.1-2) with γ<sub>p</sub> maximum and minimum enveloped, γ<sub>EQ</sub>, and γ<sub>TU</sub>.', 'Factored forces at the bearings, top of cap, column top and base, and top and bottom of footing, with the governing combination for each force component.', 'Abutment bearing reactions exported as JSON for the earth-pressure app.'],
+  combo: ['Strength I, III and V, Extreme Event I and II, and Service I (Tables 3.4.1-1 and 3.4.1-2) with γ<sub>p</sub> maximum and minimum enveloped, γ<sub>EQ</sub>, and γ<sub>TU</sub>.', 'Factored forces at the bearings, top of cap, column top and base, and top and bottom of footing, with the governing combination for each force component.', 'Abutment bearing reactions exported as JSON for the earth-pressure app.'],
@@ -1670 +1670 @@ const COMBOS = [
-  { id: 'StrIV', name: 'Strength IV', dc: [1.50, 0.90], dw: [1.50, 0.65] },
+  // STR4 (2026-10-20): no Strength IV; per AASHTO LRFD 10th Ed. C3.4.1 it does not apply to substructures, earth-retaining systems or bearing design (old saves: br.lf.StrIV kept, unused)
@@ -1869 +1869 @@ function phase4(k) {
-Object.assign(COMBOS[0], { tu: 0.5 }); Object.assign(COMBOS[1], { tu: 0.5 }); Object.assign(COMBOS[2], { tu: 0.5 }); Object.assign(COMBOS[3], { tu: 0.5 }); Object.assign(COMBOS[4], { tu: 1.0 }); Object.assign(COMBOS[5], { tu: 1.0 });
+Object.assign(COMBOS[0], { tu: 0.5 }); Object.assign(COMBOS[1], { tu: 0.5 }); Object.assign(COMBOS[2], { tu: 0.5 }); Object.assign(COMBOS[3], { tu: 1.0 }); Object.assign(COMBOS[4], { tu: 1.0 });   // Strength I, III, V 0.50; Service I, IV 1.00
@@ -2118 +2118 @@ function supportLength(G, UG, SM) {   // 4.7.4.4
-COMBOS.splice(6, 0, { id: 'EEI', name: 'Extreme Event I', dc: [1.25, 0.90], dw: [1.50, 0.65], llEq: true, eq: true });
+COMBOS.splice(5, 0, { id: 'EEI', name: 'Extreme Event I', dc: [1.25, 0.90], dw: [1.50, 0.65], llEq: true, eq: true });
@@ -2948,0 +2949 @@ COMBOS.forEach(c => { if (c.ws && c.gws == null) c.gws = 1.0; });
+function str4Old() { const o = (P.br.lf || {}).StrIV || {}; return Object.entries(o).filter(([, v]) => String(v ?? '').trim() !== '' && isFinite(num(v))).map(([key, v]) => `${key} = ${v}`).join(', '); }   // STR4: Strength IV removed (C3.4.1); an older project's overrides stay in br.lf.StrIV, unused, and are listed
@@ -3027 +3028 @@ function concHtml(k) {
-      <p class="note">Blank uses the AASHTO value shown. Extreme Event I live load uses γ<sub>EQ</sub> (Seismic section); earth-load factors are under Earth loads. TU values are for force effects (0.50 Strength, 1.00 Service); movements are reported with 1.20 on the Temperature tab. Strength II (owner permit vehicle) is not included.</p>`; };
+      <p class="note">Blank uses the AASHTO value shown. Extreme Event I live load uses γ<sub>EQ</sub> (Seismic section); earth-load factors are under Earth loads. TU values are for force effects (0.50 Strength, 1.00 Service); movements are reported with 1.20 on the Temperature tab. Strength II (owner permit vehicle) is not included. Strength IV is not included: it does not apply to substructures (AASHTO LRFD 10th Ed. C3.4.1).${str4Old() ? ` <b>This project has saved Strength IV load factor overrides (${esc(str4Old())}): they are kept in the file but no longer used.</b>` : ''}</p>`; };
@@ -3154,2 +3155,2 @@ function basisExtra() { const b = P.br, G = MODEL.G, rows = [];
-  const ov = []; Object.entries(b.lf || {}).forEach(([id, o]) => Object.entries(o || {}).forEach(([key, v]) => { if (String(v ?? '').trim() !== '' && isFinite(num(v))) { const c = COMBOS.find(x => x.id === id); ov.push(`${c ? c.name : id} ${key} = ${v}`); } }));
-  rows.push(['Load factors', ov.length ? 'AASHTO Table 3.4.1-1 except: ' + ov.join('; ') : 'AASHTO Table 3.4.1-1 (no overrides)']);
+  const ov = []; Object.entries(b.lf || {}).forEach(([id, o]) => { if (id === 'StrIV') return; Object.entries(o || {}).forEach(([key, v]) => { if (String(v ?? '').trim() !== '' && isFinite(num(v))) { const c = COMBOS.find(x => x.id === id); ov.push(`${c ? c.name : id} ${key} = ${v}`); } }); });   // STR4: Strength IV overrides are reported apart (not used)
+  rows.push(['Load factors', (ov.length ? 'AASHTO Table 3.4.1-1 except: ' + ov.join('; ') : 'AASHTO Table 3.4.1-1 (no overrides)') + '. Strength IV is not used: it does not apply to substructures (AASHTO LRFD 10th Ed. C3.4.1)' + (str4Old() ? `; saved Strength IV overrides (${esc(str4Old())}) are kept in the file, not used` : '')]);
```

## 2026-10-20 — PR: claude/subloads-tu-cr (TUCR: γTU = 1.00 for force effects; γCR/γSH per the 10th Ed. Table 3.4.1-3; engineer direction 2026-10-20 "accurate, not overly conservative"; same change as abutment_calculator #351 F27/F28; PR #356: https://github.com/mlococo88/All-Structural/pull/356)

### TUCR-1. γTU = 1.00 for force effects in Strength I, III and V (was 0.50)   [calc change] [MORE conservative]
- **Provision:** AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Table 3.4.1-1 (TU column of Strength I, II, III, V and Service I to IV = γTU) with Table 3.4.1-6 (γTU = 1.20 for displacements, 1.00 for force effects). Read on the rendered 10th Ed. pages 3-16 and 3-18. The tool's 0.50 for Strength was the earlier-edition "smaller value for force effects".
- **Where:**
  - TU factors (anchor `Object.assign(COMBOS[0], { tu:`): Strength I, III, V 0.5 → 1.0. Service I and IV stay 1.0. Extreme Event I and II carry no TU (Table 3.4.1-1: "—"; unchanged). Construction (Str. I) has no TU (unchanged).
  - Temperature tab note (anchor `Load factors: TU`), Help text (anchor `γ<sub>TU</sub> is`), Bridge tab "Load factors (Table 3.4.1-1)" note (anchor `TU values are for force effects`), the factored-movement note now cites Table 3.4.1-6 for the 1.20 (was "Table 3.4.1-1").
  - References row: Table 3.4.1-6 added.
  - Open items: the "Verify Table 3.4.1-1 factors (Service IV wind, TU 0.50/1.20 usage) …" item and its runtime replacement "… Confirm the defaults against the 10th Edition text." are replaced by "Load factors are editable per limit state (defaults AASHTO LRFD 10th Ed. Table 3.4.1-1, with γTU = 1.00 for force effects per Table 3.4.1-6); Strength II (permit) is not included." The Temperature item no longer says the 1.20 is not used (the Temperature tab already shows the × 1.20 movement column).
- **Before:** `Object.assign(COMBOS[0], { tu: 0.5 }); Object.assign(COMBOS[1], { tu: 0.5 }); Object.assign(COMBOS[2], { tu: 0.5 }); Object.assign(COMBOS[3], { tu: 1.0 }); Object.assign(COMBOS[4], { tu: 1.0 });`
- **After:** `Object.assign(COMBOS[0], { tu: 1.0 }); Object.assign(COMBOS[1], { tu: 1.0 }); Object.assign(COMBOS[2], { tu: 1.0 }); Object.assign(COMBOS[3], { tu: 1.0 }); Object.assign(COMBOS[4], { tu: 1.0 });`
- **Check case (built-in project, steel superstructure, Procedure A cold: rise 60 °F, fall 90 °F, α = 6.5×10⁻⁶ /°F, point of no movement x₀ = 128.339 ft, skew 15°):**
  - Pier 1 bearing row (x = 110 ft, K = 8658.13 kip/ft): fall movement = 6.5×10⁻⁶ × 90 × (128.339 − 110) × 12 = 0.1287 in; force along CL = 8658.13 × 0.1287/12 = 92.89 kip; normal to the bearing line H_n = 92.89 × cos 15° = **89.72 kip** (rise: −59.82 kip). BR = ±27.898 kip at the row; DC, DW and LL give no H_n.
    - Strength I, H_n max: before 1.75 × 27.898 + 0.50 × 89.72 = 48.82 + 44.86 = **93.68 kip**; after 48.82 + 1.00 × 89.72 = **138.55 kip** (tool 93.68 → 138.55). Min: −48.82 − 0.50 × 59.82 = −78.73 → −48.82 − 59.82 = **−108.64 kip**.
    - Governing (Strength V) H_n: 118.14 / −103.19 → **163.01 / −133.10 kip**.
  - Abut. 1 bearing row (x = 0, K = 720 kip/ft): 6.5×10⁻⁶ × 90 × 128.339 × 720 = 54.06 kip, × cos 15° = **52.21 kip**; Strength III H_n max 35.41 → **61.52 kip** (+0.50 × 52.21 = 26.11).
  - Pier 1 column 1, M_l at the base (TU fall 568.29 kip-ft): governing Strength V 782.67 → **1066.82 kip-ft** (+0.50 × 568.29 = 284.15); V_l at the base (TU 29.91 kip = 89.72/3) 42.83 → **57.78 kip** (Strength III).
  - Pier 2 (hammerhead) bearing row H_n: 33.36 / −41.31 → **49.25 / −65.15 kip** (Strength III; TU +31.79 / −47.69).
  - Abut. 2 bearing row H_n: 40.72 / −56.43 → **72.14 / −103.56 kip** (Strength III; TU +62.83 / −94.25).
  - Service I and IV, Extreme Event I and II and Construction: every value identical (checked for all four units).
- **Saved data (§5):** no key renamed, no format change. New field `br.lfRev` (1). Migration in a `migEHEQ` wrapper (anchor `TUCR (2026-10-20): γTU for force effects`): a project without `br.lfRev` that has the old default 0.50 typed into a Strength I, III or V TU cell (`br.lf.<id>.tu`) gets the cell cleared, so it takes the new default 1.00; any other typed value (e.g. 0.75) is kept. What moved is listed once on the Summary tab (warn, "Load factors moved to the AASHTO LRFD 10th Ed. defaults …"); the migrated autosave is written at once on start-up (`openProject` already autosaves) so the note does not return. Blank cells (the normal case) need no migration: they take the new default.
- **Hand-offs:** the foundation-loads cases and the abutment export are built from the same combinations, so their Strength values carry γTU = 1.00. Payload format unchanged.

### TUCR-2. γCR / γSH = 1.0 (Table 3.4.1-3)   [no result change by default; option removed for new projects]
- **Provision:** AASHTO LRFD 10th Ed. Table 3.4.1-3 (p. 3-17): concrete substructures supporting non-segmental superstructures, CR and SH = 1.0 (steel substructures 1.0; segmental superstructures: γp for DC). The earlier-edition split 0.5 with gross I_g / 1.0 with I_eff is not in the 10th Ed.
- **Where:** Bridge tab, Temperature, select `br.gSH` (anchor `fld('γ<sub>SH</sub> (Table 3.4.1-3)'`): options were "1.0 (substructure analysed with I_eff)" and "0.5 (gross I_g; …)"; now "1.0 (non-segmental superstructure)" only, plus "0.5 (gross I_g; earlier-edition option, not in the 10th Ed.)" when the project already has 0.5. Summary check (anchor `This project uses γSH = 0.5`): warns whenever γSH = 0.5 (was only when also I_eff/I_g < 1). Comments of `gSHof` and the `SH` line in `comboComps`.
- **Results:** `br.gSH` was never set by default (blank → 1.0), so a project that did not pick 0.5 is unchanged. A project that picked 0.5 keeps it (user-edited value, §5) and shows the warning; `gSHof()` is unchanged. CR is part of the single entered "Shrinkage + creep strain" (SH), so γCR = γSH.
- **Check case:** built-in project (steel superstructure, SH = 0): no SH effect either way. Saved project with `br.gSH = '0.5'`: opens with 0.5 kept, the select shows the 0.5 option selected, the Summary tab shows the warning; selecting 1.0 removes the 0.5 option.

### TUCR-3. Table 3.4.1-1 reviewed (10th Ed., p. 3-16)   [no change]
- Same as the table: Strength I (LL 1.75), III (WS 1.00), V (LL 1.35, WS 1.00, WL 1.00), Service I (LL, WS, WL 1.00), Service IV (WS 1.00, no LL; wind speed 0.75 V of Strength III per Table 3.8.1.1.2-1, p. 3-46), FR 1.00, WA 1.00, EE I live load γEQ, EE II live load 0.50 with CT / CV / IC / check flood, γp 1.25/0.90 DC and 1.50/0.65 DW for Strength.
- TG (γTG) and SE (γSE, Table 3.4.1-5) and DR are not modelled by the tool (open-items list); no factor to check.
- **Found, not changed (engineer decision):** in the 10th Ed. Table 3.4.1-1 the permanent-load column (DC, DW, EH, EV, ES, EL, PS, CR, SH) reads **1.00** for Extreme Event I and Extreme Event II, not γp (C3.4.1, p. 3-10: γp > 1.0 in extreme events was dropped in 2015). The tool uses γp (DC 1.25/0.90, DW 1.50/0.65) in EE I and EE II, and γp for EH in EE I by default (engineer decision 2026-10-12, SUB-O3, made on the reading that the table lists γp). Changing this is less conservative and touches the abutment calculator too, so it is listed for the engineer.
- The EE II "1.00" live-load value is for the post-collision check with one column missing (no CT), which the tool does not run; the 0.50 used with CT is the table's minimum, as required where CT is applied.

### Verification
- `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: all scripts pass.
- Headless Chromium, origin/main vs branch, built-in project: every limit state's max/min for all 169 effects of the four units read with `combine(k)`; only Strength I, III and V change (774 values), by exactly 0.50 × the TU rise or fall effect where TU governs the extreme; Service I/IV, EE I/II and Construction identical. `node tests/compare.mjs --tool page`: no console errors; page text differs only by the Strength envelope values on the Summary tab; storage differs by `br.lfRev: 1`.
- Migration: a project saved by main with Strength I TU "0.5", Strength III TU 0.50, Strength V TU "0.75", Service I TU "1.0" and γSH 0.5, opened in the branch: Strength I and III cleared (→ 1.00), Strength V 0.75 and Service I 1.0 kept, γSH 0.5 kept; the Summary shows the one-time note and the γSH warning; Strength I H_n max at Pier 1 = 138.55 kip (1.00), Strength V = 140.58 kip (0.75, same as main). After a reload the note is gone and the values stay. A fresh project: `lfRev` 1, no note, γSH select has only 1.0.
- **Other copies:** abutment_calculator.html made the same factor change in #351 (F27/F28). No other copy of this code.

### Open items (not changed)
- EE I / EE II permanent-load factors (1.00 in the 10th Ed. table vs γp in the tool, see TUCR-3): engineer decision, together with the abutment calculator.
- A project that keeps the earlier-edition γSH = 0.5: kept and warned; the engineer may prefer to migrate it to 1.0.
- Segmental superstructures (Table 3.4.1-3: γp for DC on CR/SH) are not distinguished; the tool has steel / concrete superstructure only.

Diff (`Bridge Substructure Loading.html`, `git diff -U0` against origin/main `22c6278`):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 895aaeb..6d5bece 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -1869 +1869 @@ function phase4(k) {
-Object.assign(COMBOS[0], { tu: 0.5 }); Object.assign(COMBOS[1], { tu: 0.5 }); Object.assign(COMBOS[2], { tu: 0.5 }); Object.assign(COMBOS[3], { tu: 1.0 }); Object.assign(COMBOS[4], { tu: 1.0 });   // Strength I, III, V 0.50; Service I, IV 1.00
+Object.assign(COMBOS[0], { tu: 1.0 }); Object.assign(COMBOS[1], { tu: 1.0 }); Object.assign(COMBOS[2], { tu: 1.0 }); Object.assign(COMBOS[3], { tu: 1.0 }); Object.assign(COMBOS[4], { tu: 1.0 });   // TUCR (2026-10-20): γTU = 1.00 for force effects in Strength I, III, V and Service I, IV (AASHTO LRFD 10th Ed. Table 3.4.1-1 → Table 3.4.1-6; 1.20 is for displacements); was 0.50 for Strength
@@ -1906 +1906 @@ function tempHtml() {
-    <p class="note" style="padding:8px 0 0">Each continuous segment expands or contracts about its point of no movement, the stiffness-weighted center of the bearing rows (or the rigid support). Force at a row = K × movement along CL bridge, where K is the bearings and substructure in series (Force distribution tab). Movements are unfactored; the factored column uses γ<sub>TU</sub> = 1.20 for deformations (Table 3.4.1-1). Friction at sliding (steel) expansion bearings = μ N with μ = ${f2(nz(P.br.mu))} (or the unit's own μ where entered) and N the unfactored DC + DW at the row, opposing the movement; the restraining units take the balance by stiffness. ${nz(P.br.shStrain) ? `Shrinkage and creep shortening of ${nz(P.br.shStrain)} is applied the same way (γ = 1.0).` : ''} Load factors: TU 0.50 for Strength limit states and 1.00 for Service (Table 3.4.1-1, smaller value for force effects), FR 1.00.</p></div></div>`;
+    <p class="note" style="padding:8px 0 0">Each continuous segment expands or contracts about its point of no movement, the stiffness-weighted center of the bearing rows (or the rigid support). Force at a row = K × movement along CL bridge, where K is the bearings and substructure in series (Force distribution tab). Movements are unfactored; the factored column uses γ<sub>TU</sub> = 1.20 for displacements (Table 3.4.1-6). Friction at sliding (steel) expansion bearings = μ N with μ = ${f2(nz(P.br.mu))} (or the unit's own μ where entered) and N the unfactored DC + DW at the row, opposing the movement; the restraining units take the balance by stiffness. ${nz(P.br.shStrain) ? `Shrinkage and creep shortening of ${nz(P.br.shStrain)} is applied the same way (γ = 1.0).` : ''} Load factors: TU 1.00 for force effects in the Strength and Service limit states (Table 3.4.1-1 with Table 3.4.1-6), FR 1.00.</p></div></div>`;
@@ -1954 +1954 @@ function fillWater(u) { u.water = Object.assign({ on: 'no', wse: '', v: '', scou
-      + fld('Superstructure', 'br.supMat', '', 'sel', { options: [['steel', 'Steel'], ['concrete', 'Concrete']] }) + fld('Setting temperature', 'br.tSet', '°F') + fld('α (blank = by material)', 'br.alpha', '/°F') + fld('Friction μ, sliding bearings', 'br.mu') + fld('Shrinkage + creep strain', 'br.shStrain', 'in/in') + fld('γ<sub>SH</sub> (Table 3.4.1-3)', 'br.gSH', '', 'sel', { options: [['1.0', '1.0 (substructure analysed with I_eff)'], ['0.5', '0.5 (gross I_g; steel H-pile and round pile bents 1.0)']] }))
+      + fld('Superstructure', 'br.supMat', '', 'sel', { options: [['steel', 'Steel'], ['concrete', 'Concrete']] }) + fld('Setting temperature', 'br.tSet', '°F') + fld('α (blank = by material)', 'br.alpha', '/°F') + fld('Friction μ, sliding bearings', 'br.mu') + fld('Shrinkage + creep strain', 'br.shStrain', 'in/in') + fld('γ<sub>SH</sub> (Table 3.4.1-3)', 'br.gSH', '', 'sel', { options: [['1.0', '1.0 (non-segmental superstructure)']].concat(num(b.gSH) === 0.5 ? [['0.5', '0.5 (gross I_g; earlier-edition option, not in the 10th Ed.)']] : []) }))   // TUCR: the 10th Ed. Table 3.4.1-3 gives 1.0 for concrete substructures under a non-segmental superstructure; a saved 0.5 is kept and flagged
@@ -1965 +1965 @@ function fillWater(u) { u.water = Object.assign({ on: 'no', wse: '', v: '', scou
-    <li><b>Temperature (3.12.2).</b> Procedure A uses the ranges of Table 3.12.2.1-1 by climate and superstructure material; Procedure B uses T<sub>MaxDesign</sub> and T<sub>MinDesign</sub> from the maps. Rise and fall are measured from the setting temperature. Each continuous segment moves about its point of no movement, the stiffness-weighted center of its bearing rows, and each row takes K times its movement. Friction at sliding bearings is μN (unfactored DC + DW), balanced by the restraining units. γ<sub>TU</sub> is 0.50 for Strength and 1.00 for Service (the smaller value, for force effects); γ<sub>FR</sub> = 1.00.</li>
+    <li><b>Temperature (3.12.2).</b> Procedure A uses the ranges of Table 3.12.2.1-1 by climate and superstructure material; Procedure B uses T<sub>MaxDesign</sub> and T<sub>MinDesign</sub> from the maps. Rise and fall are measured from the setting temperature. Each continuous segment moves about its point of no movement, the stiffness-weighted center of its bearing rows, and each row takes K times its movement. Friction at sliding bearings is μN (unfactored DC + DW), balanced by the restraining units. γ<sub>TU</sub> is 1.00 for force effects in Strength and Service (Table 3.4.1-6; 1.20 applies to displacements); γ<sub>FR</sub> = 1.00.</li>
@@ -2343 +2343 @@ const PENDING = [
-  ['Combinations', 'Verify Table 3.4.1-1 factors (Service IV wind, TU 0.50/1.20 usage) against the 10th Edition; Strength II (permit) is not included.'],
+  ['Combinations', 'Strength II (permit) is not included.'],
@@ -2351 +2351 @@ const PENDING = [
-  ['Temperature', 'The thermal gradient (TG) and the 1.20 TU factor for deformations are not used; movements are reported unfactored.'],
+  ['Temperature', 'The thermal gradient (TG) is not included. Movements are reported unfactored and with γTU = 1.20 for displacements (Table 3.4.1-6) on the Temperature tab.'],
@@ -2949,0 +2950,8 @@ function str4Old() { const o = (P.br.lf || {}).StrIV || {}; return Object.entrie
+/* TUCR (2026-10-20): γTU for force effects is 1.00 in Strength I, III and V (AASHTO LRFD 10th Ed. Table 3.4.1-6; was 0.50). A project saved before this
+   (no br.lfRev) that typed the old default 0.50 into a Strength TU cell moves to the new default (cell cleared); any other typed value is kept.
+   LF_NOTICE lists what moved, shown once on the Summary tab; the migrated project is saved at once so the note does not return. */
+let LF_NOTICE = null;
+{ const dp = defP; defP = function () { const p = dp(); p.br.lfRev = 1; return p; };
+  const m0 = migEHEQ; migEHEQ = function (j) { m0(j); LF_NOTICE = null; if (!j || !j.br || j.br.lfRev !== undefined) return j; const moved = [];
+    ['StrI', 'StrIII', 'StrV'].forEach(id => { const o = (j.br.lf || {})[id]; if (o && String(o.tu ?? '').trim() !== '' && Math.abs(num(o.tu) - 0.5) < 1e-9) { o.tu = ''; moved.push(`${COMBOS.find(c => c.id === id).name} γTU 0.50 → 1.00`); } });
+    j.br.lfRev = 1; LF_NOTICE = moved.length ? moved.join('; ') : null; return j; }; }
@@ -2953 +2961 @@ function eqEHfixed() { return P.br.ehEQmode === 'agency' ? (nz(P.br.gEHEQ) || 1)
-function gSHof(k) {   // γSH, Table 3.4.1-3: the 0.5 option (gross I_g) applies to concrete substructures; steel substructures take 1.0, so steel H-pile bents and round (pipe or concrete) pile bents stay at 1.0
+function gSHof(k) {   // γSH, Table 3.4.1-3 (10th Ed.: 1.0; TUCR). A project saved with the earlier-edition 0.5 option (gross I_g) keeps it, flagged on the Summary tab; it applies to concrete substructures; steel substructures take 1.0, so steel H-pile bents and round (pipe or concrete) pile bents stay at 1.0
@@ -2969 +2977 @@ function comboComps(k, c) {
-  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); if (D.UF) perm(D.UF, [L.dc[0], 0], 'UF'); fix(p4.SH && sc(p4.SH, gSHof(k)), 'SH');   // SRXF: future utility allowance (MassDOT), DC max factor where it adds, 0 where it relieves   // γSH, Table 3.4.1-3: 0.5 with I_g, 1.0 with I_eff; steel substructures 1.0
+  perm(DC, L.dc, 'DC'); perm(D.DW, L.dw, 'DW'); if (D.UF) perm(D.UF, [L.dc[0], 0], 'UF'); fix(p4.SH && sc(p4.SH, gSHof(k)), 'SH');   // SRXF: future utility allowance (MassDOT), DC max factor where it adds, 0 where it relieves   // γSH, Table 3.4.1-3 (10th Ed.): 1.0; a saved earlier-edition 0.5 (gross I_g) is kept for concrete substructures; steel substructures 1.0
@@ -3028 +3036 @@ function concHtml(k) {
-      <p class="note">Blank uses the AASHTO value shown. Extreme Event I live load uses γ<sub>EQ</sub> (Seismic section); earth-load factors are under Earth loads. TU values are for force effects (0.50 Strength, 1.00 Service); movements are reported with 1.20 on the Temperature tab. Strength II (owner permit vehicle) is not included. Strength IV is not included: it does not apply to substructures (AASHTO LRFD 10th Ed. C3.4.1).${str4Old() ? ` <b>This project has saved Strength IV load factor overrides (${esc(str4Old())}): they are kept in the file but no longer used.</b>` : ''}</p>`; };
+      <p class="note">Blank uses the AASHTO value shown. Extreme Event I live load uses γ<sub>EQ</sub> (Seismic section); earth-load factors are under Earth loads. TU values are for force effects, 1.00 in Strength and Service (AASHTO LRFD 10th Ed. Table 3.4.1-6); movements are reported with 1.20 on the Temperature tab. Strength II (owner permit vehicle) is not included. Strength IV is not included: it does not apply to substructures (AASHTO LRFD 10th Ed. C3.4.1).${str4Old() ? ` <b>This project has saved Strength IV load factor overrides (${esc(str4Old())}): they are kept in the file but no longer used.</b>` : ''}</p>`; };
@@ -3030 +3038 @@ function concHtml(k) {
-  const j = PENDING.findIndex(p => /Verify Table 3\.4\.1-1 factors/.test(p[1])); if (j >= 0) PENDING.splice(j, 1, ['Combinations', 'Load factors are editable per limit state (defaults AASHTO Table 3.4.1-1 as implemented); Strength II (permit) is not included. Confirm the defaults against the 10th Edition text.']);
+  const j = PENDING.findIndex(p => /^Strength II \(permit\) is not included\.$/.test(p[1])); if (j >= 0) PENDING.splice(j, 1, ['Combinations', 'Load factors are editable per limit state (defaults AASHTO LRFD 10th Ed. Table 3.4.1-1, with γTU = 1.00 for force effects per Table 3.4.1-6); Strength II (permit) is not included.']);
@@ -3112 +3120,2 @@ exportDxf = exportDxfLayouts;
-    if (num(P.br.gSH) === 0.5 && (nz(P.br.Ifac) || 1) < 1) C.push(['warn', 'Temperature', `γSH = 0.5 is for a substructure analysed with gross Ig (Table 3.4.1-3), but Ieff/Ig = ${f2(nz(P.br.Ifac))} on the Bridge tab; use γSH = 1.0 with Ieff.`]);
+    if (num(P.br.gSH) === 0.5) C.push(['warn', 'Temperature', `This project uses γSH = 0.5 (gross Ig), an earlier-edition option. AASHTO LRFD 10th Ed. Table 3.4.1-3 gives γCR = γSH = 1.0 for concrete substructures supporting a non-segmental superstructure: select 1.0 on the Bridge tab (Temperature).${(nz(P.br.Ifac) || 1) < 1 ? ` Ieff/Ig is also ${f2(nz(P.br.Ifac))} on the Bridge tab.` : ''}`]);   // TUCR
+    if (LF_NOTICE) C.push(['warn', 'Combinations', `Load factors moved to the AASHTO LRFD 10th Ed. defaults when this project was opened: ${LF_NOTICE}. Values that differed from the old defaults are kept. This note shows once.`]);   // TUCR one-time notice
@@ -3698 +3707 @@ const SL_REFS = [
-  ['AASHTO LRFD', 'AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Section 3: 3.4.1 (Tables 3.4.1-1, 3.4.1-2, 3.4.1-3), 3.5, 3.6.1.1.1, 3.6.1.1.2, 3.6.1.3.1, 3.6.1.6, 3.6.2.1, 3.6.3, 3.6.4, 3.6.5'],
+  ['AASHTO LRFD', 'AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Section 3: 3.4.1 (Tables 3.4.1-1, 3.4.1-2, 3.4.1-3, 3.4.1-6), 3.5, 3.6.1.1.1, 3.6.1.1.2, 3.6.1.3.1, 3.6.1.6, 3.6.2.1, 3.6.3, 3.6.4, 3.6.5'],
@@ -3835 +3844 @@ function slReport() {
-  syncSupports(); buildTabs(); recompute(); buildSide(); showTab(P.ui.tab || 'summary');
+  syncSupports(); buildTabs(); recompute(); buildSide(); showTab(P.ui.tab || 'summary'); if (LF_NOTICE) autosave();   // TUCR: keep the migrated load factors so the one-time note does not return
```

## 2026-10-20 — PR: claude/aashto10-subloads-ee (EEP: permanent loads 1.00 in Extreme Event I and II; γSH 0.5 migrated to 1.0; engineer direction 2026-10-20 "accurate, not overly conservative"; supersedes SUB-O3 / S4; PR #358: https://github.com/mlococo88/All-Structural/pull/358)

### EEP-1. Extreme Event I and II: DC, DW, EH, EV, ES at 1.00 (was γp)   [calc change] [LESS conservative for the EE max, MORE for the EE min]
- **Provision:** AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Table 3.4.1-1 (p. 3-16): the permanent-load column (DC, DW, EH, EV, ES, EL, PS, CR, SH) reads 1.00 for Extreme Event I and Extreme Event II, not γp. C3.4.1 (p. 3-10) explains that γp > 1.0 in the extreme event limit states was dropped in 2015. No wall- or abutment-specific exception: Art. 11.5.6 sends abutments, piers and walls to Art. 3.4.1, Fig. C11.5.6-4 shows 1.00 DC / EV / P_AE for Extreme Event I, and Art. 11.5.8 / 10.5.5.3 set resistance factors only. Checked against the 10th Ed. text (rendered p. 11-13 for the figure).
- **Supersedes:** S4 / SUB-O3 (2026-10-12), which put γp max/min on static EH in Extreme Event I on the earlier reading that the table lists γp; TUCR-3's open item.
- **Where:**
  - `COMBOS.push({ id: 'EEII'` (after `/* ---------- combinations with Phase 4 loads ---------- */`): `dc: [1.25, 0.90], dw: [1.50, 0.65]` → `dc: [1.00, 1.00], dw: [1.00, 1.00]`.
  - `COMBOS.splice(5, 0, { id: 'EEI'` (after `/* ---------- Extreme Event I in the combinations ---------- */`): same change.
  - `comboComps(k, c)`, anchor `const svc = L.dc[0] === 1 && L.dc[1] === 1`: new `ee = !!(c.eq || c.ee2)`; EH, EV and ES take `[1, 1]` when `svc || ee` (before: only `svc`, so EE used the Strength γp of the Earth loads inputs). The EE I "agency policy" fixed γEH (`br.ehEQmode === 'agency'`) still overrides EH in EE I, as before.
  - `eqEHfixed()` comment; Earth loads pane select `br.ehEQmode`: the stored value `'gp'` is kept (no saved-data change) and now reads "1.00 (Table 3.4.1-1, 10th Ed.)" (was "γp max/min (Table 3.4.1-1, -2)"); its tooltip.
  - Text: Bridge tab "Load factors (Table 3.4.1-1)" note; Manual bullets "Extreme Event I." and "Extreme Event II."; Earth tab seismic note (`'γ<sub>EH</sub> = 1.00 (Table 3.4.1-1)'`); report basis "Backfill" row (`Extreme Event I and II EH, EV, ES 1.00 …`).
  - SH (`fix`) is already 1.0 × γSH in every combination; UF keeps `[L.dc[0], 0]`, i.e. 1.00 / 0 in EE.
- **Permutations:** with max = min = 1.00 the EE max and min of the permanent part coincide; the engine (`perm` components) needs no change, and the EE max / min now differ only by the transient loads (LL, BR, CE, FR, WA, EQ, CT, CV, IC).
- **Before / after code:** see the diff below.
- **Check case 1 (built-in project, Pier 1, Column 1, axial at the base):** DC = 472.56 kip (super + sub), DW = 54.87 kip, LL+IM 304.96 / −24.24 kip, BR ±2.67 kip (×0.50 = ±1.34), EV, FR, WA, EQ = 0 here.
  - EE I before: max 1.25 × 472.56 + 1.50 × 54.87 = 590.70 + 82.31 = **673.01**; min 0.90 × 472.56 + 0.65 × 54.87 = 425.30 + 35.67 = **460.97 kip** (tool 673.01 / 460.97).
  - EE I after: 472.56 + 54.87 = **527.43 kip** max and min (tool 527.43 / 527.43).
  - EE II before: 673.01 + 0.50 × 304.96 + 1.34 = **826.83**; min 460.97 − 0.50 × 24.24 − 1.34 = **447.51 kip**. After: 527.43 + 152.48 + 1.34 = **681.25**; 527.43 − 12.12 − 1.34 = **513.97 kip** (tool 681.25 / 513.97).
- **Check case 2 (built-in project, Abut. 1, V_l at the top of footing, static active EH only):** EH = 245.45 kip. EE I before 1.50 × 245.45 = **368.18** / 0.90 × 245.45 = **220.91 kip**; after **245.45 kip** (tool 368.18 / 220.91 → 245.45 / 245.45).
- **Results, built-in project:** only Extreme Event I and II change (Abut. 1: 24 values each, Pier 1: 80, Pier 2: 26, Abut. 2: 24). Strength I, III, V, Service I, IV, Construction and the Strength / Extreme Event envelope are identical (EE governs no envelope value in the built-in project). Page text identical; storage differs by `br.lfRev` 1 → 2.
- **Hand-offs:** the foundation-loads cases (HANDOFF.md §4.6) and the abutment export are built from the same combinations, so their Extreme Event values use 1.00. Payload format unchanged.

### EEP-2. Saved data: old EE defaults and γSH 0.5 migrated   [§5 migration]
- **Where:** new block after the TUCR migration (anchor `EEP (2026-10-20): permanent loads 1.00 in Extreme Event I and II`): wraps `defP` (`br.lfRev = 2`) and `migEHEQ`.
- **Rule:** a project with `br.lfRev` < 2 (every project saved before this PR): an EE I / EE II cell `br.lf.<EEI|EEII>.<dcMax|dcMin|dwMax|dwMin>` that holds the old γp default (1.25, 0.90, 1.50, 0.65) is cleared, so it takes the new default 1.00; any other typed value (e.g. 0.95) is kept. `br.gSH` = 0.5 (the earlier-edition γSH option kept with a warning by TUCR-2) becomes `'1.0'` (engineer decision 2026-10-20: accuracy). Everything moved is added to the existing one-time Summary note `LF_NOTICE` ("Load factors moved to the AASHTO LRFD 10th Ed. defaults …"); the migrated project is saved at once (existing start-up autosave), so the note does not return.
- **Check:** a project saved by main with `EEI {dcMax "1.25", dcMin "0.95", dwMax 1.5}`, `EEII {dwMin "0.65", ll "0.6"}`, `StrI {tu "0.5"}`, `gSH "0.5"`, no `lfRev`: opens with EEI dcMax / dwMax and EEII dwMin cleared, dcMin 0.95 and ll 0.6 kept, γSH 1.0, `lfRev` 2; note: "Strength I γTU 0.50 → 1.00; Extreme Event I dcMax 1.25 → 1.00; Extreme Event I dwMax 1.50 → 1.00; Extreme Event II dwMin 0.65 → 1.00; γSH (= γCR) 0.50 → 1.00 (Table 3.4.1-3)". The γSH warning is gone. Reopened: no note, values unchanged.

### Verification
- `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`: all scripts pass.
- Headless Chromium (tests/lib.mjs), origin/main `93ae697` vs branch: `combine(k)` of all four units, every limit state max / min and the envelope; components and `comboEval` of the two check cases; migration seed above and the reopen; `basisExtra()`, the Bridge pane and the Combinations tab text. `node tests/compare.mjs --tool page`: page text identical, storage differs by `lfRev`; no console errors.
- **Other copies:** abutment_calculator.html carries the same factors in its own code (separate PR). No shared snippet.

### Open items (not changed)
- The EE I "agency policy" fixed γEH remains available for an owner rule; with the 10th Ed. default 1.00 it is only needed for a different owner value.
- The earth-load `combine` wrapper (anchor `/* ---------- combinations ---------- */`, before the unified engine) is replaced by the unified `combine` and never runs; its own EV / ES selection was left as is (dead code, no result).

Diff (`Bridge Substructure Loading.html`, `git diff -U0` against origin/main `93ae697`):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 6d5bece..2e97549 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -1870 +1870 @@ Object.assign(COMBOS[0], { tu: 1.0 }); Object.assign(COMBOS[1], { tu: 1.0 }); Ob
-COMBOS.push({ id: 'EEII', name: 'Extreme Event II', dc: [1.25, 0.90], dw: [1.50, 0.65], ll: 0.5, ee2: true });
+COMBOS.push({ id: 'EEII', name: 'Extreme Event II', dc: [1.00, 1.00], dw: [1.00, 1.00], ll: 0.5, ee2: true });   // EEP (2026-10-20): permanent loads 1.00 in Extreme Event II (AASHTO LRFD 10th Ed. Table 3.4.1-1, C3.4.1); was γp 1.25/0.90, 1.50/0.65
@@ -1968 +1968 @@ function fillWater(u) { u.water = Object.assign({ on: 'no', wse: '', v: '', scou
-    <li><b>Extreme Event II.</b> γ<sub>p</sub>, 0.50 LL (with BR and CE), FR, and either the check flood or ice with the design flood, whichever governs each effect.</li></ul>
+    <li><b>Extreme Event II.</b> Permanent loads (DC, DW, EH, EV, ES, SH) 1.00 (AASHTO LRFD 10th Ed. Table 3.4.1-1, C3.4.1), 0.50 LL (with BR and CE), FR, and either the check flood or ice with the design flood, whichever governs each effect.</li></ul>
@@ -2118 +2118 @@ function supportLength(G, UG, SM) {   // 4.7.4.4
-COMBOS.splice(5, 0, { id: 'EEI', name: 'Extreme Event I', dc: [1.25, 0.90], dw: [1.50, 0.65], llEq: true, eq: true });
+COMBOS.splice(5, 0, { id: 'EEI', name: 'Extreme Event I', dc: [1.00, 1.00], dw: [1.00, 1.00], llEq: true, eq: true });   // EEP (2026-10-20): permanent loads 1.00 in Extreme Event I (AASHTO LRFD 10th Ed. Table 3.4.1-1, C3.4.1); was γp 1.25/0.90, 1.50/0.65
@@ -2229 +2229 @@ function eqZoneCard(S0) {
-    <li><b>Extreme Event I.</b> γ<sub>p</sub>, γ<sub>EQ</sub> × LL (with BR and CE), EQ 1.0, WA 1.0 at the design flood, and FR 1.0.</li>
+    <li><b>Extreme Event I.</b> Permanent loads (DC, DW, EH, EV, ES, SH) 1.00 (AASHTO LRFD 10th Ed. Table 3.4.1-1, C3.4.1), γ<sub>EQ</sub> × LL (with BR and CE), EQ 1.0, WA 1.0 at the design flood, and FR 1.0.</li>
@@ -2835 +2835 @@ function earthHtml() {
-      <p class="note" style="padding:8px 0 0">γ = ${f3(E.gam)} kcf, φ = ${f1(nz(e.phi))}°, β = ${f1(nz(e.beta))}°${e.method === 'coulomb' ? `, δ = ${f1(nz(e.delta))}°` : ''}. Active pressure k<sub>a</sub>γ with moist soil above the water table and buoyant below (balanced groundwater, no net hydrostatic thrust). The stem is loaded over the soil height on its back; the footing-level resultant uses the virtual back plane through the heel end with the soil over the heel (EV). Live load surcharge k<sub>a</sub>γh<sub>eq</sub> over the height; its vertical part over the heel counts only where it increases the effect. ${E.seis.KAE ? `Seismic: k<sub>h</sub> = ${f2(nz(P.br.khR))} × k<sub>h0</sub> = ${f2(nz(P.br.khR))} × ${f3(eqSite().kh0)} = ${f3(E.seis.kh)} (k<sub>h0</sub>: ${eqLnk('Seismic tab')}), k<sub>v</sub> = ${f2(E.seis.kv)}, θ = ${f2(E.seis.thDeg)}°, K<sub>AE</sub> = ${f3(E.seis.KAE)}, ΔP<sub>AE</sub> = ${f1(E.seis.dPAE)} kip at ${f2(E.seis.hr)}H, plus wall and soil-block inertia (Extreme Event I, static EH with ${eqEHfixed() !== null ? `γ<sub>EH</sub> = ${f2(eqEHfixed())} (agency policy)` : 'γ<sub>p</sub> max/min'}).` : 'No seismic earth increment (no ground motion, or M-O not applicable).'} Construction stage: fill ${f2(E.hfC)} ft above the footing, dry, no superstructure or approach slab, γ<sub>LS</sub> = ${f2(nz(e.gLLc))}.${E.asl ? ` Approach slab: ${f2(E.asl.wd)} ft wide × ${f2(E.asl.Ls)} ft long × ${f1(E.asl.t * 12)} in, ${f0(E.asl.pct * 100)}% of its weight = ${f1(E.asl.Wdc)} kip (DC) on the backwall ledge${E.asl.LL ? `; live load ${f1(E.asl.per)} kip per lane (simple-span end reaction, IM on truck or tandem) × ${E.asl.lanes} lane${E.asl.lanes > 1 ? 's' : ''} × MPF ${f2(E.asl.mpf)} = ${f1(E.asl.LL)} kip (LL)` : ''}.` : ''}</p>`; }
+      <p class="note" style="padding:8px 0 0">γ = ${f3(E.gam)} kcf, φ = ${f1(nz(e.phi))}°, β = ${f1(nz(e.beta))}°${e.method === 'coulomb' ? `, δ = ${f1(nz(e.delta))}°` : ''}. Active pressure k<sub>a</sub>γ with moist soil above the water table and buoyant below (balanced groundwater, no net hydrostatic thrust). The stem is loaded over the soil height on its back; the footing-level resultant uses the virtual back plane through the heel end with the soil over the heel (EV). Live load surcharge k<sub>a</sub>γh<sub>eq</sub> over the height; its vertical part over the heel counts only where it increases the effect. ${E.seis.KAE ? `Seismic: k<sub>h</sub> = ${f2(nz(P.br.khR))} × k<sub>h0</sub> = ${f2(nz(P.br.khR))} × ${f3(eqSite().kh0)} = ${f3(E.seis.kh)} (k<sub>h0</sub>: ${eqLnk('Seismic tab')}), k<sub>v</sub> = ${f2(E.seis.kv)}, θ = ${f2(E.seis.thDeg)}°, K<sub>AE</sub> = ${f3(E.seis.KAE)}, ΔP<sub>AE</sub> = ${f1(E.seis.dPAE)} kip at ${f2(E.seis.hr)}H, plus wall and soil-block inertia (Extreme Event I, static EH with ${eqEHfixed() !== null ? `γ<sub>EH</sub> = ${f2(eqEHfixed())} (agency policy)` : 'γ<sub>EH</sub> = 1.00 (Table 3.4.1-1)'}).` : 'No seismic earth increment (no ground motion, or M-O not applicable).'} Construction stage: fill ${f2(E.hfC)} ft above the footing, dry, no superstructure or approach slab, γ<sub>LS</sub> = ${f2(nz(e.gLLc))}.${E.asl ? ` Approach slab: ${f2(E.asl.wd)} ft wide × ${f2(E.asl.Ls)} ft long × ${f1(E.asl.t * 12)} in, ${f0(E.asl.pct * 100)}% of its weight = ${f1(E.asl.Wdc)} kip (DC) on the backwall ledge${E.asl.LL ? `; live load ${f1(E.asl.per)} kip per lane (simple-span end reaction, IM on truck or tandem) × ${E.asl.lanes} lane${E.asl.lanes > 1 ? 's' : ''} × MPF ${f2(E.asl.mpf)} = ${f1(E.asl.LL)} kip (LL)` : ''}.` : ''}</p>`; }
@@ -2859 +2859 @@ function earthHtml() {
-  const pb = paneBridge; paneBridge = function () { return pb() + sec('Earth loads', fld('Soil γ over pier footings', 'br.gSoil', 'kcf') + '<div></div>' + fld('γ<sub>EH</sub> max', 'br.ehMax') + fld('γ<sub>EH</sub> min', 'br.ehMin') + fld('γ<sub>EH</sub> max, at rest', 'br.ehAtMax') + fld('γ<sub>EH</sub> min, at rest', 'br.ehAtMin') + fld('γ<sub>EV</sub> max', 'br.evMax') + fld('γ<sub>EV</sub> min', 'br.evMin') + fld('γ<sub>ES</sub> max', 'br.esMax') + fld('γ<sub>ES</sub> min', 'br.esMin') + fld('Seismic k<sub>h</sub> / k<sub>h0</sub>', 'br.khR') + fld('k<sub>v</sub>', 'br.kv') + fld('ΔP<sub>AE</sub> height / H', 'br.hEQr') + fld('γ<sub>EH</sub> in Extreme Event I', 'br.ehEQmode', '', 'sel', { title: 'Static earth pressure EH in Extreme Event I. Table 3.4.1-1 gives γp, i.e. the Table 3.4.1-2 max/min (active 1.50/0.90, at rest 1.35/0.90). A fixed value (e.g. 1.0 with the full M-O thrust) only where the owner allows it.', options: [['gp', 'γp max/min (Table 3.4.1-1, -2)'], ['agency', 'Fixed value (agency policy)']] }) + (P.br.ehEQmode === 'agency' ? fld('γ<sub>EH</sub>, EE I (agency policy)', 'br.gEHEQ') : ''))
+  const pb = paneBridge; paneBridge = function () { return pb() + sec('Earth loads', fld('Soil γ over pier footings', 'br.gSoil', 'kcf') + '<div></div>' + fld('γ<sub>EH</sub> max', 'br.ehMax') + fld('γ<sub>EH</sub> min', 'br.ehMin') + fld('γ<sub>EH</sub> max, at rest', 'br.ehAtMax') + fld('γ<sub>EH</sub> min, at rest', 'br.ehAtMin') + fld('γ<sub>EV</sub> max', 'br.evMax') + fld('γ<sub>EV</sub> min', 'br.evMin') + fld('γ<sub>ES</sub> max', 'br.esMax') + fld('γ<sub>ES</sub> min', 'br.esMin') + fld('Seismic k<sub>h</sub> / k<sub>h0</sub>', 'br.khR') + fld('k<sub>v</sub>', 'br.kv') + fld('ΔP<sub>AE</sub> height / H', 'br.hEQr') + fld('γ<sub>EH</sub> in Extreme Event I', 'br.ehEQmode', '', 'sel', { title: 'Static earth pressure EH in Extreme Event I. AASHTO LRFD 10th Ed. Table 3.4.1-1 gives 1.00 for the permanent loads (DC, DW, EH, EV, ES) in Extreme Event I and II (C3.4.1). A different fixed value only where the owner requires it.', options: [['gp', '1.00 (Table 3.4.1-1, 10th Ed.)'], ['agency', 'Fixed value (agency policy)']] }) + (P.br.ehEQmode === 'agency' ? fld('γ<sub>EH</sub>, EE I (agency policy)', 'br.gEHEQ') : ''))
@@ -2957,0 +2958,9 @@ let LF_NOTICE = null;
+/* EEP (2026-10-20): permanent loads 1.00 in Extreme Event I and II (AASHTO LRFD 10th Ed. Table 3.4.1-1, C3.4.1; was γp). A project saved before this
+   (br.lfRev < 2) that typed an old γp default into an Extreme Event DC / DW cell (1.25, 0.90, 1.50, 0.65) moves to the new default (cell cleared);
+   any other typed value is kept. A saved γSH = 0.5 (earlier-edition option, not in the 10th Ed. Table 3.4.1-3; kept with a warning by TUCR) moves to 1.0.
+   Both are listed in the one-time LF_NOTICE. */
+{ const dp = defP; defP = function () { const p = dp(); p.br.lfRev = 2; return p; };
+  const m0 = migEHEQ; migEHEQ = function (j) { m0(j); if (!j || !j.br || !(num(j.br.lfRev) < 2)) return j; const moved = [], old = { dcMax: 1.25, dcMin: 0.90, dwMax: 1.50, dwMin: 0.65 };
+    ['EEI', 'EEII'].forEach(id => { const o = (j.br.lf || {})[id]; if (o) Object.entries(old).forEach(([key, v]) => { if (String(o[key] ?? '').trim() !== '' && Math.abs(num(o[key]) - v) < 1e-9) { o[key] = ''; moved.push(`${COMBOS.find(c => c.id === id).name} ${key} ${f2(v)} → 1.00`); } }); });
+    if (num(j.br.gSH) === 0.5) { j.br.gSH = '1.0'; moved.push('γSH (= γCR) 0.50 → 1.00 (Table 3.4.1-3)'); }
+    j.br.lfRev = 2; if (moved.length) LF_NOTICE = (LF_NOTICE ? LF_NOTICE + '; ' : '') + moved.join('; '); return j; }; }
@@ -2960 +2969 @@ function lfOf(c) { const o = ((P.br.lf || {})[c.id]) || {}, val = (key, d) => {
-function eqEHfixed() { return P.br.ehEQmode === 'agency' ? (nz(P.br.gEHEQ) || 1) : null; }   // EE I γEH: null = γp max/min (Table 3.4.1-1 → 3.4.1-2); a number = the fixed "agency policy" value br.gEHEQ
+function eqEHfixed() { return P.br.ehEQmode === 'agency' ? (nz(P.br.gEHEQ) || 1) : null; }   // EE I γEH: null = per Table 3.4.1-1 (stored mode 'gp'; 10th Ed.: 1.00, EEP); a number = the fixed "agency policy" value br.gEHEQ
@@ -2976 +2985 @@ function comboComps(k, c) {
-  const svc = L.dc[0] === 1 && L.dc[1] === 1, DC = Float64Array.from(D.DCs, (v, q) => v + D.DCsub[q]);
+  const svc = L.dc[0] === 1 && L.dc[1] === 1, ee = !!(c.eq || c.ee2), DC = Float64Array.from(D.DCs, (v, q) => v + D.DCsub[q]);   // EEP: ee = Extreme Event I or II, EH / EV / ES at 1.00 (Table 3.4.1-1)
@@ -2978 +2987 @@ function comboComps(k, c) {
-  perm(ev('EH'), c.eq && eqEHfixed() !== null ? [eqEHfixed(), eqEHfixed()] : svc ? [1, 1] : EH, 'EH'); perm(ev('EV'), svc ? [1, 1] : EV, 'EV'); perm(ev('ES'), svc ? [1, 1] : ES, 'ES'); perm(ev('ASdc'), L.dc, 'DC (approach slab)');
+  perm(ev('EH'), c.eq && eqEHfixed() !== null ? [eqEHfixed(), eqEHfixed()] : (svc || ee) ? [1, 1] : EH, 'EH'); perm(ev('EV'), (svc || ee) ? [1, 1] : EV, 'EV'); perm(ev('ES'), (svc || ee) ? [1, 1] : ES, 'ES'); perm(ev('ASdc'), L.dc, 'DC (approach slab)');
@@ -3036 +3045 @@ function concHtml(k) {
-      <p class="note">Blank uses the AASHTO value shown. Extreme Event I live load uses γ<sub>EQ</sub> (Seismic section); earth-load factors are under Earth loads. TU values are for force effects, 1.00 in Strength and Service (AASHTO LRFD 10th Ed. Table 3.4.1-6); movements are reported with 1.20 on the Temperature tab. Strength II (owner permit vehicle) is not included. Strength IV is not included: it does not apply to substructures (AASHTO LRFD 10th Ed. C3.4.1).${str4Old() ? ` <b>This project has saved Strength IV load factor overrides (${esc(str4Old())}): they are kept in the file but no longer used.</b>` : ''}</p>`; };
+      <p class="note">Blank uses the AASHTO value shown. Extreme Event I and II take the permanent loads (DC, DW, EH, EV, ES, SH) at 1.00 (AASHTO LRFD 10th Ed. Table 3.4.1-1, C3.4.1). Extreme Event I live load uses γ<sub>EQ</sub> (Seismic section); earth-load factors are under Earth loads. TU values are for force effects, 1.00 in Strength and Service (AASHTO LRFD 10th Ed. Table 3.4.1-6); movements are reported with 1.20 on the Temperature tab. Strength II (owner permit vehicle) is not included. Strength IV is not included: it does not apply to substructures (AASHTO LRFD 10th Ed. C3.4.1).${str4Old() ? ` <b>This project has saved Strength IV load factor overrides (${esc(str4Old())}): they are kept in the file but no longer used.</b>` : ''}</p>`; };
@@ -3163 +3172 @@ function basisExtra() { const b = P.br, G = MODEL.G, rows = [];
-  if (ab.length) rows.push(['Backfill', ab.join('; ') + `. Factors EH ${f2(nz(b.ehMax) || 1.5)}/${f2(nz(b.ehMin) || 0.9)}${P.units.some(u => u.type === 'abut' && u.earth && u.earth.method === 'atrest') ? ` (at rest ${f2(nz(b.ehAtMax) || 1.35)}/${f2(nz(b.ehAtMin) || 0.9)})` : ''}, EV ${f2(nz(b.evMax) || 1.35)}/${f2(nz(b.evMin) || 1)}, ES ${f2(nz(b.esMax) || 1.5)}/${f2(nz(b.esMin) || 0.75)}; Extreme Event I EH ${eqEHfixed() !== null ? `${f2(eqEHfixed())} (agency policy)` : 'γ<sub>p</sub> max/min (Table 3.4.1-1)'}`]);
+  if (ab.length) rows.push(['Backfill', ab.join('; ') + `. Factors EH ${f2(nz(b.ehMax) || 1.5)}/${f2(nz(b.ehMin) || 0.9)}${P.units.some(u => u.type === 'abut' && u.earth && u.earth.method === 'atrest') ? ` (at rest ${f2(nz(b.ehAtMax) || 1.35)}/${f2(nz(b.ehAtMin) || 0.9)})` : ''}, EV ${f2(nz(b.evMax) || 1.35)}/${f2(nz(b.evMin) || 1)}, ES ${f2(nz(b.esMax) || 1.5)}/${f2(nz(b.esMin) || 0.75)}; Extreme Event I and II EH, EV, ES 1.00 (AASHTO LRFD 10th Ed. Table 3.4.1-1)${eqEHfixed() !== null ? `, except Extreme Event I EH ${f2(eqEHfixed())} (agency policy)` : ''}`]);
```

## 2026-10-22 — PR: claude/sbd-1-embed (SBD1: GirderDetail renamed to Steel Bridge Design.html and ST-Girder embedded in it; engineer-approved cross-tool rename; PR #410: https://github.com/mlococo88/All-Structural/pull/410)

### SBD1-a. GirderDetail's file name in two texts   [text only]
- Comment above the Reactions pull code: before `GirderDetail (Steel Bridge Beam Modules) sends every girder`, after `GirderDetail (Steel Bridge Design, formerly Steel Bridge Beam Modules) sends every girder`.
- "Nothing sent yet" alert of Pull from PS-Beam / GirderDetail: before `In PS-Beam, or in GirderDetail (Steel Bridge Beam Modules, Structural analysis)`, after `In PS-Beam, or in GirderDetail (Steel Bridge Design, Structural analysis)`.

### SBD1-b. `isST`: ST-Girder payloads from Steel Bridge Design   [hand-off] [no result change]
- **Where:** Reactions pull code, anchor `const isST = p => !!p && (`.
- **Before:** `const isST = p => !!p && (p.producer === 'ST-Girder' || p.producerFile === 'stgirder.html');`
- **After:** (with a two-line comment above) `const isST = p => !!p && (p.producer === 'ST-Girder' || p.producerFile === 'stgirder.html' || /^ST-Girder\b/.test(String(p.producer || '')));`
- **Why:** ST-Girder now also runs inside `Steel Bridge Design.html` (its Design & Rating view). There its `producerFile` default is the host file, the same file name GirderDetail's own payloads carry, so an ST-Girder payload is recognised by its producer: `'ST-Girder'` or, if a payload ever falls back to ST-Girder's page title (`BridgeXfer.stamp` default), a producer that starts with "ST-Girder". The file name alone never refuses a payload. ST-Girder publishes nothing today (DISC, 2026-10-19), so no current payload is affected. GirderDetail's superReactions payloads (`producer:'GirderDetail'`, `producerFile:'Steel Bridge Design.html'`) are accepted as before.
- **Check case:** `isST({producer:'ST-Girder', producerFile:'Steel Bridge Design.html'})` → true (before: true); `isST({producer:'ST-Girder | AASHTO LRFD Steel Plate Girder Design', producerFile:'Steel Bridge Design.html'})` → true (before: false); `isST({producer:'GirderDetail', producerFile:'Steel Bridge Design.html'})` → false (before: false); `isST({producer:'X', producerFile:'stgirder.html'})` → true (before: true).
- **Other copies:** index.html `capFromST`, lldf.html `isST`.

## 2026-11-01 — PR: claude/rpt-subloads — Report output tab in the shared report viewer; KaTeX 0.16.9 added for it (SLRP; display only, no calculation change) (PR #553: https://github.com/mlococo88/All-Structural/pull/553)

Line numbers are approximate; search for the anchor text. Every code site is tagged `SLRP`.

### SLRP. "Report" output tab (shared/report.js, shared/steps.js, KaTeX 0.16.9)   [display only; new CDN library, engineer-approved]
- **Request (coordinator plan 2026-11-01; engineer decision of the same day):**
  - A Report output tab in the shared viewer, as Spread Footing (#518), Elastomeric (#531) and the Abutment.
  - KaTeX 0.16.9 is added to this tool for its Report tab. It is pinned from cdnjs with the same tags as `apps/steel-bridge/index.html`.
  - The calculation package (Print button) is kept.
- **Loads:** after the three.js tags:
  - `<link … KaTeX/0.16.9/katex.min.css>` and `<script … KaTeX/0.16.9/katex.min.js>`;
  - `<script src="shared/steps.js">` and `<script src="shared/report.js">` (classic scripts, relative path).
  - Without the CDN (offline), the built-in renderer of `shared/steps.js` sets the equations: the Report tab still works, and this was checked.
  - Without the `shared` folder, only the Report tab shows a message.
  - No other tab uses KaTeX.
- **New code** (one `<script>` block before "start"):
  - `slrModel()` builds the report model from `MODEL` and the tool's own functions: `phase3`, `combine`, `comboComps`, `unitRes`, `tempRange`, `eqSite`, `brLanes`, `lfOf`, `rxTotals`.
  - `slrComboStep()` works one factored effect of one limit state from that limit state's components (`comboComps`), with the same rules as `combine`:
    - for a permanent load, the maximum or minimum γ by the sign of the effect;
    - for LL + IM, γ_LL times the live-load maximum or minimum;
    - for an optional load, the extreme of its alternatives, or 0;
    - for an alternative load, the extreme of its alternatives.
  - `slrRender()` mounts the viewer.
  - `slrGoto()` handles the `[[tab:<tab>~<unit>|open]]` links, through `slGoto`.
  - `buildTabs`, `showTab` and `renderTab` are wrapped to add the tab, show it and keep it current.
  - A `beforeprint` listener prints the report.
- **Sections:**
  1. **Project and design basis.** The basis lines of the calculation package, and the load factor table (`lfOf` per limit state).
  2. **Bridge and substructure units.** Spans, girders, deck, design lanes; the units with the self-weight of each component; the superstructure DC / DW per unit.
  3. **Bridge-wide load parameters (worked):**
     - BR: Σ m, then the per-lane candidates and the total per continuous segment (Art. 3.6.4);
     - CE: C = 4/3 v²/(g R), when a curve is entered (Eq. 3.6.3-1);
     - wind on the superstructure for each wind limit state: K_z, P_z = 2.56×10⁻⁶ V² K_z G C_D, w_0 = P_z D (Art. 3.8.1.2);
     - the design temperature rise and fall.
  4. **One section per unit.** Every limit state is worked at the unit's resultant section (the section of the D11 results lines): P maximum and minimum, M_t maximum, M_l maximum, each as the sum of that limit state's loads. Then the limit-state table at the resultant, with every effect max and min.
  5. **Governing design forces.** The Strength / Extreme Event envelope at each resultant, with the governing limit state and a § link to its worked step.
  6. **Input checks and assumptions.**
  7. **References** (`SL_REFS`).
- **Values:**
  - Every step `value` is the tool's own value: `combine(k)[id].max / min[q]`, `p3.br`, `p3.ce.Cf`, `p3.ws[key].kz / Pz / w0`, `tempRange().rise / fall`.
  - The substituted terms of a combination are the components of `comboComps` at that section, to 2 decimals. In the tests they add up to the value within the rounding of the terms.
  - The unfactored loads at every section stay on their own tabs. Each unit section links to them: Dead load, Live load, Braking and centrifugal, Wind, Temperature, Water and scour, Ice, Seismic, Vessel collision, Vehicle collision.
- **Tab state:**
  - The Report tab is added after Manual by the `buildTabs` wrapper. It is not in `TABS`, so the package chapters and the DXF are unchanged.
  - It is shown on top of the saved tab (`SLR.on`, memory only). `P.ui.tab` never takes a new value, so the autosave, the project file and the hand-offs are unchanged.
  - Any other tab switches it off.
  - `recompute` (through `renderTab`) rebuilds the report while the tab is shown.
- **Print:**
  - The viewer's "Print report" button and Ctrl+P while the Report tab is shown print the report alone.
  - The printed report has a title block (Project / Project No. / Calculated by / Date / Checked by / Checked date "—": the tool has no checked-date field), contents, a running header and "Page X of Y".
  - The header Print button still prints the calculation package (D11), unchanged.
  - While the package is printing (`body.printing`), the Report listener stands aside.
- **Saved data:** nothing new. Collapsed sections are kept in memory only (`SLR.closed`).
- **How verified (headless Chromium; KaTeX 0.16.9 and three.js r128 served from tests/libs):**
  - **5 projects:**
    - default: three spans, two abutments, a multi-column bent and a hammerhead;
    - MassDOT owner with title-block data;
    - seismic (22 S_a values, site class C);
    - water and ice at Pier 1;
    - a curve (R = 1200 ft, 55 mph) with Pier 2 as a wall pier.
  - **Every report:**
    - 137 or 138 steps in 36 or 37 topics;
    - 0 unresolved or duplicate references, 0 KaTeX errors;
    - no NaN / undefined / Infinity on screen or in `SharedReport.text()`;
    - 0 console errors.
  - **Step values:**
    - **All** 120 combination steps per project equal `combine(k)` exactly (`===`), plus the bridge-wide steps (Σm, BR per lane and total, K_z, P_z, w_0 per limit state, C, ΔT): 137 or 138 values checked per project.
    - The substituted terms of every combination step add up to its value within the rounding of the terms (2 decimals).
  - `P` and every unit's `combine(k)` are unchanged by building the report. The Report tab is not saved in `P.ui.tab`. A report link opens the Combinations tab.
  - **Offline (KaTeX blocked):** the report renders with the built-in renderer. 0 KaTeX elements, same text, same values.
  - **origin/main vs the branch** on the 5 projects: identical.
    - Compared: `P`; `combine(k)` of every unit; the sidebar; the strip; the text of the 15 output tabs (Summary to Manual, the 3D view excepted); the calculation package text (`rptPrint`).
  - **Print:** Ctrl+P on the Report tab gives `body.rp-printing`, the report alone and the @page running header. The package's `sl-page` header is not applied. A 23-page PDF was checked.
  - **At 390 px** the Report tab is no wider than the Summary tab. Both are 831 px wide: the tool's two-panel layout does not stack, which is the existing layout and is not changed here (coordinator plan item 7).
  - `node tests/check-syntax.mjs "Bridge Substructure Loading.html"` passes. `shared/report.js` and `shared/steps.js` are unchanged.
- **Other copies:** none. `shared/README.md` lists the tool as a user of `steps.js` and `report.js`.
- **Open items:**
  - The unfactored loads of each unit (dead load at each bearing, live load arrangements, wind on each substructure component, temperature movements and forces, water, ice, seismic, collisions) are worked on their own tabs and linked from the report. They are not repeated as steps. Step writers for them can be added later from `phase3` to `phase6`.
  - Cap, column and footing sections other than the resultant are tabulated on the Combinations tab (with the concurrent sets), not in the report.

Diff (`Bridge Substructure Loading.html`, `git diff -U0` against origin/main):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index 6f6ab6e..b034f69 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -184,0 +185,5 @@ header { height: 54px; flex: none; display: flex; align-items: center; gap: 10px
+<!-- SLRP: KaTeX for the Report tab (engineer-approved 2026-11-01; same pinned tags as apps/steel-bridge/index.html), then the shared worked steps and report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css">
+<script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js"></script>
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -3850,0 +3856,154 @@ function slReport() {
+</script>
+<script>
+/* =====================================================================
+   SLRP (2026-11-01): Report output tab in the shared report viewer (shared/report.js: navigation tree,
+   numbered sections §n.m, collapse / expand, search, Print with a title block, running header and page
+   numbers). Worked steps are shared/steps.js steps (equation -> substituted values -> result), grouped by
+   topic with SharedSteps.group; KaTeX 0.16.9 sets them (engineer-approved for this Report tab, 2026-11-01),
+   the built-in renderer of shared/steps.js when the CDN is not reachable. Every value is a value the tool
+   has already computed (MODEL, unitRes, phase3, combine, comboComps, tempRange, eqSite); only the
+   substitution strings are formatted here. The bridge-wide load parameters are worked (lanes, braking,
+   centrifugal, wind pressure); each unit's factored effects at its resultant are worked load by load for
+   every limit state (the combination table's own components and factors), and the unfactored loads link
+   to the tab where they are worked. Nothing is saved: the Report tab is not stored in P.ui.tab (SLR.on,
+   memory only). The calculation package (Print button) is unchanged.
+   ===================================================================== */
+const SLR = { on: false, closed: new Set(), api: null, doc: null };
+const slrN = (x, d) => SharedSteps.n(+x, d == null ? 2 : d);
+const slrP = (x, d) => (+x < 0 ? '(' + slrN(x, d) + ')' : slrN(x, d));
+const slrPlain = s => String(s == null ? '' : s).replace(/<sub>(.*?)<\/sub>/g, '_$1').replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<br\s*\/?>/g, '; ').replace(/<[^>]+>/g, '')
+  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
+const slrTx = s => String(s == null ? '' : s).replace(/[\\{}$&#%_^~]/g, '');   // text placed inside \text{}
+const slrCell = (v, d) => ({ t: (typeof v === 'number' && isFinite(v)) ? slrN(v, d) : String(v == null || v === '' ? '—' : v), n: typeof v === 'number' });
+const SLR_AA = 'AASHTO LRFD 10th Ed. ';
+/* a link back to a tab of the tool (and unit): the text reads in print, the link itself shows on screen only */
+const slrTab = (tb, k) => slTabName(tb) + ' tab' + (k != null && P.units[k] ? ', ' + P.units[k].name : '') + ' [[tab:' + tb + (k != null ? '~' + k : '') + '|open]]';
+function slrTopics(scope, list, opt) {
+  const L = list.filter(t => t.w.steps.length), steps = [].concat(...L.map(t => t.w.steps));
+  const topics = L.map(t => { const g = SharedSteps.group(t.w.steps, [{ key: 'k', title: t.title, ref: t.ref, ids: () => true }], { strip: false })[0];
+    return { title: t.title, ref: t.ref || '', n: t.w.steps.length, cls: g.cls, chip: g.chip, res: g.res }; });
+  return Object.assign({ type: 'steps', scope, steps, topics }, opt || {});
+}
+const slrTopic = (list, key, title, ref) => { const w = SharedSteps.work(key); w.key = key; list.push({ title, ref, w }); return w; };
+/* the resultant effects of unit k (the lowest resultant section, as the D11 results lines): q indices of P, M_t, M_l, V_t, V_l */
+function slrResQ(defs) {
+  let qi = -1; defs.forEach((d, j) => { if (d.grp === 'Resultant' && /^Axial/.test(d.label)) qi = j; }); if (qi < 0) return null;
+  const loc = defs[qi].label.replace(/^Axial, /, ''), f = lab => defs.findIndex(d => d.grp === 'Resultant' && d.label === lab + ', ' + loc);
+  return { loc, q: [['P', 'P', qi], ['Mt', 'M_{t}', f('M<sub>t</sub>')], ['Ml', 'M_{l}', f('M<sub>l</sub>')], ['Vt', 'V_{t}', f('V<sub>t</sub>')], ['Vl', 'V_{l}', f('V<sub>l</sub>')]].filter(x => x[2] >= 0) };
+}
+/* one factored effect of a limit state, worked from the combination's own components (comboComps): sign s = +1 maximum, −1 minimum */
+function slrComboStep(w, k, c, q, s, sym, d, X, val) {
+  const terms = [], names = []; let sum = 0;
+  X.comps.forEach(cp => {
+    if (cp.t === 'perm') { const v = cp.v[q], g = (s > 0) === (v >= 0) ? cp.g[0] : cp.g[1]; if (!v) return; terms.push(slrN(g, 2) + '\\cdot ' + slrP(v, 2)); names.push('\\gamma\\,\\text{' + slrTx(cp.nm) + '}'); sum += g * v; }
+    else if (cp.t === 'fix') { const v = cp.v[q]; if (!v) return; terms.push(slrP(v, 2)); names.push('\\text{' + slrTx(cp.nm) + '}'); sum += v; }
+    else if (cp.t === 'll') { const v = X.LL ? (s > 0 ? X.LL.best[q].max.v : X.LL.best[q].min.v) : 0; if (!v) return; terms.push(slrN(cp.g, 2) + '\\cdot ' + slrP(v, 2)); names.push('\\gamma_{LL}(\\text{LL + IM})'); sum += cp.g * v; }
+    else { let x = cp.t === 'opt' ? 0 : (s > 0 ? -Infinity : Infinity); cp.alts.forEach(v => { x = s > 0 ? Math.max(x, v[q]) : Math.min(x, v[q]); }); if (!x || !isFinite(x)) return; terms.push(slrP(x, 2)); names.push('\\text{' + slrTx(cp.nm) + '}'); sum += x; }
+  });
+  w.add({ id: sym.replace(/[^A-Za-z]/g, '') + (s > 0 ? 'max' : 'min'),   // the topic's work prefix is c.id: key <scope>/<c.id>.<P|Mt|Ml><max|min>
+    label: c.name + ', ' + (s > 0 ? 'maximum' : 'minimum'), sym: /_\{[^}]*\}$/.test(sym) ? sym.replace(/\}$/, ',' + (s > 0 ? 'max' : 'min') + '}') : sym + '_{' + (s > 0 ? 'max' : 'min') + '}',   // M_{t} -> M_{t,max}
+    eq: names.length ? names.join(' + ') : '', sub: terms.length ? terms.join(' + ') : '0', value: val, unit: d.u, d: d.u === 'kip-ft' ? 0 : 1 });
+  return sum;
+}
+function slrModel() {
+  const G = MODEL.G, m = P.meta || {}, secs = [], bad = needOK();
+  /* ---------- 1. Project and design basis ---------- */
+  { const T0 = tempRange(), S0 = eqSite(), BL = G && !G.E.length ? brLanes(G) : null, rows = [['Project', m.name || '—'], ['Project number', m.num || '—'], ['Designed / checked', (m.by || '—') + ' / ' + (m.chk || '—') + ', ' + (m.date || '—')],
+      ['Specification', 'AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Section 3' + (isMass() ? '; MassDOT LRFD Bridge Manual, Part I, Chapter 3 (owner MassDOT)' : '')]];
+    if (BL) rows.push(['Live load', 'HL-93, IM ' + slrN(nz(P.br.IM), 0) + ' %, ' + G.NL + ' design lanes, braking ' + BL.n + ' lane(s) in one direction (' + BL.why + ')']);
+    rows.push(['Wind', 'V = ' + slrN(nz(P.br.V), 0) + ' mph (Strength III), exposure ' + (P.br.exp || 'C') + ', G = ' + slrN(nz(P.br.Gf) || 1) + ', C_D ' + slrN(nz(P.br.CDsup) || 1.3) + ' (superstructure) / ' + slrN(nz(P.br.CDsub) || 1.6) + ' (substructure)'],
+      ['Temperature', 'Procedure ' + T0.proc + ', ' + slrN(T0.tmin, 0) + ' to ' + slrN(T0.tmax, 0) + ' °F, setting ' + slrN(T0.ts, 0) + ' °F, α = ' + slrN(T0.a * 1e6, 1) + '×10⁻⁶/°F, μ = ' + slrN(nz(P.br.mu))],
+      ['Seismic', S0.ok ? 'AASHTO-USGS risk-targeted S_a (3.10.4.1), site class ' + S0.sc + ': A_s = ' + slrN(S0.As, 3) + ', S_D1 = ' + slrN(S0.SD1, 3) + ', zone ' + S0.zone : 'not entered for the 10th Ed.']);
+    const lf = COMBOS.map(c => { const L = lfOf(c); return [c.name, slrN(L.dc[0]) + ' / ' + slrN(L.dc[1]), slrN(L.dw[0]) + ' / ' + slrN(L.dw[1]), L.ll ? slrN(L.ll) : c.llEq ? 'γ_EQ' : '—', L.gws ? slrN(L.gws) : '—', L.wl ? slrN(L.wl) : '—', L.tu ? slrN(L.tu) : '—']; });
+    secs.push({ title: 'Project and design basis', subs: [{ title: 'Project and basis', items: [{ type: 'kv', rows }, { type: 'note', text: 'Units: kip, ft, kip-ft unless noted. Every value in this report is the value the tool computes on its tabs; each load is worked on its own tab (links below). Entered on the Project and Bridge input tabs.' }] },
+      { title: 'Load factors', items: [{ type: 'table', head: ['Limit state', 'DC max / min', 'DW max / min', 'LL', 'WS', 'WL', 'TU'], rows: lf }, { type: 'note', text: 'AASHTO LRFD 10th Ed. Tables 3.4.1-1, 3.4.1-2 and 3.4.1-6; a value entered on the Bridge tab replaces the default. Earth-load factors as on the Earth loads tab.' }] }] });
+  }
+  if (!G || G.E.length || bad) {
+    secs.push({ title: 'Input checks', subs: [{ title: 'Items to fix', items: (MODEL.C || []).filter(c => c[0] === 'fail').map(c => ({ type: 'note', warn: true, text: slrPlain(c[1] + ': ' + c[2]) })).concat([{ type: 'note', text: bad || 'Fix the input errors on the Summary tab.' }]) }] });
+    return slrDoc(secs);
+  }
+  /* ---------- 2. Bridge and substructure units ---------- */
+  { const rx = rxTotals(G);
+    secs.push({ title: 'Bridge and substructure units', subs: [
+      { title: 'Bridge', items: [{ type: 'kv', rows: [['Spans', G.spans.map(s => slrN(s, 1)).join(' + ') + ' ft (total ' + slrN(G.L, 1) + ' ft)'], ['Girders', G.nb + ' at ' + [...new Set(G.bays.map(b => slrN(b)))].join(', ') + ' ft'], ['Deck width / roadway between barriers', slrN(G.Wd) + ' / ' + slrN(G.rw) + ' ft'], ['Design lanes N_L (3.6.1.1.1)', String(G.NL)], ['Superstructure depth', slrN(G.dSup) + ' ft']] }] },
+      { title: 'Substructure units and self-weight', items: [{ type: 'table', head: ['Unit', 'Type', 'Component', 'Volume (ft³)', 'Weight (kip)'], rows: [].concat(...MODEL.UG.map((R, k) => R.comps.map((c, i) => [i ? '' : P.units[k].name, i ? '' : TYPE_NAME[P.units[k].type], c.name, c.steel ? 'steel' : slrCell(c.vol, 1), slrCell(c.wt, 2)]))) },
+        { type: 'table', caption: 'Superstructure reactions summed over the girders (unfactored)', head: ['Unit', 'DC (kip)', 'DW (kip)'], rows: P.units.map((u, k) => [u.name, rx[k].n ? slrCell(rx[k].dc, 1) : '—', rx[k].n ? slrCell(rx[k].dw, 1) : '—']) },
+        { type: 'note', text: 'Self-weight with w_c = ' + slrN(nz(P.br.wc), 3) + ' kcf, as on the ' + slrTab('summary') + '.' }] }] });
+  }
+  /* ---------- 3. Bridge-wide live, braking, centrifugal and wind parameters ---------- */
+  { const k0 = P.units.findIndex((u, k) => { const p = phase3(k); return p && !p.err; }), T = [];
+    if (k0 >= 0) { const p3 = phase3(k0), { BL, bm, brSeg } = p3.br;
+      let w = slrTopic(T, 'br', 'Braking force BR', SLR_AA + 'Art. 3.6.4');
+      w.add({ id: 'm', label: 'Lanes in one direction ' + BL.n + ' with multiple presence (the largest n·m)', sym: '\\sum m', eq: '\\max(n\\,m_{n})', sub: '', value: bm.f, unit: '', d: 2, ref: SLR_AA + 'Table 3.6.1.1.2-1' });
+      brSeg.forEach((s, i) => { w.add({ id: 'lane' + i, label: 'Segment ' + (i + 1) + ' (L = ' + slrN(s.Ls, 1) + ' ft): per lane, the greatest of 25 % of the truck (72 kip) or tandem (50 kip) axles and 5 % of truck or tandem + lane (0.64 klf)',
+          sym: 'BR_{lane}', eq: '\\max(0.25\\cdot 72,\\, 0.25\\cdot 50,\\, 0.05(72 + 0.64L),\\, 0.05(50 + 0.64L))', sub: '\\max(' + s.c.map(x => slrN(x[1], 2)).join(',\\,') + ')', value: s.lane, unit: 'kip', d: 2, note: 'governs: ' + s.g[0] });
+        w.add({ id: 'tot' + i, label: 'Segment ' + (i + 1) + ': braking force, applied 6 ft above the deck', sym: 'BR', eq: 'BR_{lane}\\sum m', sub: slrN(s.lane, 2) + '\\cdot ' + slrN(bm.f, 2), value: s.tot, unit: 'kip', d: 2 }); });
+      if (p3.ce) { const ce = p3.ce; w = slrTopic(T, 'ce', 'Centrifugal force CE', SLR_AA + 'Art. 3.6.3');
+        w.add({ id: 'Cf', label: 'Centrifugal factor (v = ' + slrN(ce.vs, 2) + ' ft/s, R = ' + slrN(ce.Rc, 0) + ' ft)', sym: 'C', eq: '\\frac{4}{3}\\frac{v^{2}}{g R}', sub: '\\frac{4}{3}\\frac{' + slrN(ce.vs, 2) + '^{2}}{32.2\\cdot ' + slrN(ce.Rc, 0) + '}', value: ce.Cf, unit: '', d: 4, ref: SLR_AA + 'Eq. 3.6.3-1' }); }
+      Object.keys(LS).forEach(key => { const W = p3.ws[key]; if (!W || !(W.V > 0)) return; w = slrTopic(T, 'ws' + key, 'Wind on the superstructure, ' + LS[key], SLR_AA + 'Art. 3.8.1.2');
+        w.add({ id: 'Kz', label: 'Pressure exposure and elevation coefficient at Z = ' + slrN(W.Z) + ' ft (exposure ' + (P.br.exp || 'C') + ')', sym: 'K_{z}', eq: '', sub: '', value: W.kz, unit: '', d: 3, ref: SLR_AA + 'Eqs. 3.8.1.2.1-2 to -4' });
+        w.add({ id: 'Pz', label: 'Design wind pressure (V = ' + slrN(W.V, 0) + ' mph)', sym: 'P_{z}', eq: '2.56\\times 10^{\\minus 6} V^{2} K_{z} G C_{D}', sub: '2.56\\times 10^{\\minus 6}\\cdot ' + slrN(W.V, 0) + '^{2}\\cdot ' + slrN(W.kz, 3) + '\\cdot ' + slrN(nz(P.br.Gf) || 1) + '\\cdot ' + slrN(nz(P.br.CDsup) || 1.3), value: W.Pz, unit: 'ksf', d: 4, ref: SLR_AA + 'Eq. 3.8.1.2.1-1' });
+        w.add({ id: 'w', label: 'Transverse load on the exposed depth D = ' + slrN(W.D) + ' ft (normal wind)', sym: 'w_{0}', eq: 'P_{z} D', sub: slrN(W.Pz, 4) + '\\cdot ' + slrN(W.D), value: W.w0, unit: 'klf', d: 3, note: key === 'III' && W.wT[0] > W.w0 ? 'Strength III at 0°: the 0.30 klf minimum governs (w = ' + slrN(W.wT[0], 3) + ' klf)' : '' }); }); }
+    const T0 = tempRange(), w2 = slrTopic(T, 'tu', 'Design temperature range', T0.proc === 'B' ? SLR_AA + 'Art. 3.12.2.2' : T0.proc === 'A' ? SLR_AA + 'Art. 3.12.2.1' : 'MassDOT LRFD Bridge Manual §3.1.8');
+    w2.add({ id: 'rise', label: 'Temperature rise from the setting temperature', sym: '\\Delta T_{rise}', eq: 'T_{max} \\minus T_{set}', sub: slrP(T0.tmax, 0) + ' \\minus ' + slrP(T0.ts, 0), value: T0.rise, unit: '°F', d: 0 });
+    w2.add({ id: 'fall', label: 'Temperature fall from the setting temperature', sym: '\\Delta T_{fall}', eq: 'T_{set} \\minus T_{min}', sub: slrN(T0.ts, 0) + ' \\minus ' + slrP(T0.tmin, 0), value: T0.fall, unit: '°F', d: 0 });
+    secs.push({ title: 'Bridge-wide load parameters', subs: [{ title: 'Braking, centrifugal, wind and temperature', items: [slrTopics('bw', T, { title: 'Worked steps' }), { type: 'note', text: 'The distribution of these forces to the units is on the ' + slrTab('dist') + '; the forces at each unit on the ' + slrTab('brce', P.ui.sel) + ', ' + slrTab('wind', P.ui.sel) + ' and ' + slrTab('temp', P.ui.sel) + '.' }] }] });
+  }
+  /* ---------- 4.. one section per unit: factored effects at the resultant, every limit state worked from its loads ---------- */
+  const gov = [];
+  P.units.forEach((u, k) => {
+    let r, C; try { r = unitRes(k); C = combine(k); } catch (e) { r = null; }
+    if (!r || r.err || !C) { secs.push({ title: u.name + ': ' + TYPE_NAME[u.type], subs: [{ title: 'Not computed', items: [{ type: 'note', warn: true, text: (r && r.err) || 'The combinations of this unit could not be computed; see the ' + slTabName('combo') + ' tab.' }] }] }); return; }
+    const defs = r.UM.defs, RQ = slrResQ(defs), subs = [];
+    if (!RQ) { secs.push({ title: u.name + ': ' + TYPE_NAME[u.type], subs: [{ title: 'Combinations', items: [{ type: 'note', text: 'No resultant section in this unit; see the ' + slrTab('combo', k) + '.' }] }] }); return; }
+    const scope = 'u' + k, T = [], CV = COMBOS.filter(c => C[c.id]);
+    CV.forEach(c => { const X = comboComps(k, c); if (!X) return; const w = slrTopic(T, c.id, c.name, SLR_AA + 'Table 3.4.1-1');
+      RQ.q.filter(x => x[0] === 'P' || x[0] === 'Mt' || x[0] === 'Ml').forEach(([nm, sym, q]) => { [1, -1].forEach(s => { if (nm !== 'P' && s < 0) return; slrComboStep(w, k, c, q, s, sym, defs[q], X, s > 0 ? C[c.id].max[q] : C[c.id].min[q]); }); }); });
+    subs.push({ title: 'Factored effects at the resultant, ' + slrPlain(RQ.loc), items: [{ type: 'note', text: 'Each limit state is the sum of its loads at the resultant section, with the factors of §1.2 (η = 1.0): a permanent load (DC, DW, EH, EV, ES) with the maximum or minimum γ_p that gives the extreme, LL + IM with γ_LL; BR, CE, LS, WS + WL, TU + FR, WA, IC, EQ, CV and CT are shown already factored (the governing case of each). Unfactored loads: ' + ['dl', 'll', 'brce', 'wind', 'temp', 'water', 'ice', 'eq', 'cv', 'ct'].map(t => slrTab(t, k)).join('; ') + '.' }, slrTopics(scope, T, { title: 'Worked steps' })] });
+    const env = RQ.q.map(([nm, sym, q]) => { const d = defs[q], dd = d.u === 'kip-ft' ? 0 : 1; gov.push([u.name, slrPlain(d.label), slrCell(C.env.max[q], dd), C.env.gmx[q] || '—', slrCell(C.env.min[q], dd), C.env.gmn[q] || '—', { t: '', key: CV.length && (nm === 'P' || nm === 'Mt' || nm === 'Ml') ? scope + '/' + (CV.find(c => c.name === C.env.gmx[q]) || CV[0]).id + '.' + sym.replace(/[^A-Za-z]/g, '') + 'max' : undefined }]);
+      return q; });
+    const lsRows = key => CV.map(c => [c.name, ...RQ.q.map(([nm, sym, q]) => slrCell(C[c.id][key][q], defs[q].u === 'kip-ft' ? 0 : 1))]), effH = RQ.q.map(([nm, sym, q]) => slrPlain(defs[q].label).replace(/, .*$/, '') + ' (' + defs[q].u + ')');
+    subs.push({ title: 'Limit-state table at the resultant', items: [{ type: 'table', wide: true, caption: 'Maximum effects at the resultant, ' + slrPlain(RQ.loc), head: ['Limit state', ...effH], rows: lsRows('max') },
+      { type: 'table', wide: true, caption: 'Minimum effects at the resultant, ' + slrPlain(RQ.loc), head: ['Limit state', ...effH], rows: lsRows('min') },
+      { type: 'note', text: 'Every section of the unit (cap, columns, footing) is tabulated on the ' + slrTab('combo', k) + ', with the concurrent design sets.' }] });
+    secs.push({ title: u.name + ': ' + TYPE_NAME[u.type], subs });
+  });
+  /* ---------- governing design forces ---------- */
+  secs.push({ title: 'Governing design forces', subs: [{ title: 'Strength and Extreme Event envelopes at each unit resultant', items: [{ type: 'table', wide: true, head: ['Unit', 'Effect', 'Max', 'Limit state', 'Min', 'Limit state', 'Worked in'], rows: gov.map(g => g[6].key ? g : g.slice(0, 6).concat(['—'])) }] }] });
+  /* ---------- checks, assumptions, references ---------- */
+  const C0 = MODEL.C || [], order = { fail: 0, warn: 1, info: 2, pass: 3 };
+  secs.push({ title: 'Input checks and assumptions', subs: [{ title: 'Input checks', items: C0.length ? C0.slice().sort((a, b) => order[a[0]] - order[b[0]]).map(c => ({ type: 'note', warn: c[0] === 'fail' || c[0] === 'warn', text: ({ fail: 'Fix', warn: 'Check', info: 'Note', pass: 'OK' }[c[0]]) + ' — ' + slrPlain(c[1]) + ': ' + slrPlain(c[2]) })) : [{ type: 'note', text: 'No input checks.' }] },
+    { title: 'Engineering assumptions', items: [{ type: 'note', text: slrPlain(m.notes || '—') }] }] });
+  return slrDoc(secs);
+}
+function slrDoc(secs) {
+  const m = P.meta || {};
+  secs.push({ title: 'References', subs: [{ title: 'Codes and references cited', items: [{ type: 'table', head: ['Reference', 'Provisions used'], rows: SL_REFS.map(([a, b]) => [a || '', slrPlain(b)]) }] }] });
+  return { title: 'Bridge Substructure Loads — Calculation Report', subtitle: m.name || 'Untitled', code: 'AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Section 3' + (isMass() ? ' · MassDOT LRFD Bridge Manual' : ''),
+    info: [['Project', m.name], ['Project No.', m.num], ['Calculated by', m.by], ['Date', m.date], ['Checked by', m.chk], ['Checked date', '']],
+    head: { left: 'Project No. ' + (m.num || '—') + ' — ' + String(m.name || '—').slice(0, 40), right: 'Computed: ' + (m.by || '—') + ' ' + (m.date || '') + ' · Checked: ' + (m.chk || '—'), foot: (m.name || 'Untitled') + ' (SubLoads: Bridge Substructure Loads)' },
+    sections: secs };
+}
+function slrRender() {
+  const T = document.getElementById('tab-report'); if (!T) return;
+  if (!window.SharedReport || !window.SharedSteps) { T.innerHTML = '<div class="card"><div class="card-b">The Report tab needs the shared folder (shared/steps.js, shared/report.js) next to this file.</div></div>'; SLR.api = null; SLR.doc = null; return; }
+  let M; try { M = slrModel(); } catch (e) { console.error(e); T.innerHTML = '<div class="card"><div class="card-b">Report error: ' + esc(e && e.message) + '</div></div>'; SLR.api = null; SLR.doc = null; return; }
+  SLR.api = SharedReport.mount(T, M, { closed: SLR.closed, onGoto: slrGoto }); SLR.doc = SLR.api.doc;
+}
+/* [[tab:<tab>~<unit>|…]] links of the report: the tool's tab, for that unit (slGoto) */
+function slrGoto(name) { const [t, k] = String(name).split('~'); slGoto(t, k == null ? '' : k, ''); }
+{ const bt = buildTabs; buildTabs = function () { bt();   // the Report tab after Manual (not in TABS: never stored in P.ui.tab)
+    $('#tab-bar').insertAdjacentHTML('beforeend', '<span class="tab-sep"></span><button type="button" class="tab-btn" data-tab="report">Report</button>');
+    if (!document.getElementById('tab-report')) { const d = document.createElement('div'); d.className = 'tab-panel'; d.id = 'tab-report'; $('#tab-panels').appendChild(d); } };
+  const st = showTab; showTab = function (id) { if (id === 'report') { SLR.on = true; document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === 'report')); document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-report')); slrRender(); return; }
+    SLR.on = false; st(id); };
+  const rt = renderTab; renderTab = function () { rt(); if (SLR.on) slrRender(); }; }
+/* Ctrl+P while the Report tab is shown prints the report alone (shared/report.js print layout and running header); the Print button still prints the calculation package */
+window.addEventListener('beforeprint', () => {
+  if (!SLR.on || !SLR.doc || document.body.classList.contains('rp-printing') || document.body.classList.contains('printing')) return;
+  let box = document.getElementById('rp-print'); if (!box) { box = document.createElement('div'); box.id = 'rp-print'; document.body.appendChild(box); }
+  box.innerHTML = '<div class="rp"><article class="rp-doc">' + SharedReport.html(SLR.doc, { lazy: false }) + '</article></div>';
+  document.body.classList.add('rp-printing');
+});
+</script>
+<script>
```

## 2026-11-01 — PR: claude/rpt-subloads-full — Report: each unit's unfactored loads, with their sources, and the substructure wind forces (SLRF; display only, no calculation change) (PR #581: https://github.com/mlococo88/All-Structural/pull/581)

### SLRF. Report tab: unfactored loads at each unit's resultant   [display only]
- **Engineer decision (2026-11-01):** every report is self-contained, with full worked steps.
- **Where:** `slrModel()`, the per-unit loop. A new block (anchor `SLRF (2026-11-01)`) sits before the limit-state topics. It adds two subsections to every unit:
  1. **"Unfactored loads at the resultant".** One topic per load. The resultant effects shown are P, M_t and M_l.
     - **Single-case loads**, with their source:
       - DC superstructure: the Reactions tab through the unit model;
       - DC substructure self-weight: the Summary tab, with w_c;
       - DW, and the MassDOT future-utility allowance (UF);
       - CE and SH;
       - the abutment earth loads EH, EV, ES, LS horizontal / vertical, approach-slab DC / LL and seismic earth.
     - **LL + IM:** the largest and smallest, with the number of lanes loaded, the multiple-presence factor m and the IM used (or "no IM").
     - **Loads with several cases:** the largest and smallest value and the case that gives it:
       - BR: ahead or back;
       - WS for each wind limit state: the 18 attack-angle cases;
       - WL;
       - TU: rise or fall;
       - FR;
       - WA, design and check flood;
       - IC: the 3.9.2.4 cases;
       - EQ: the eight 100/30 combinations;
       - CV and CT: impact point and direction.
  2. **"Wind on the substructure components"** (Strength III, normal wind). For each cap, column or wall: P_z at its height (Eq. 3.8.1.2.1-1), and the tool's component forces H_n and H_t with the front and end areas.
- **Values:**
  - Every value is an entry of the tool's own vectors at the resultant: `unitRes(k).DL / LL`, `phase3` (BR, CE, WS, WL, subPts), `phase4` (TU, FR, SH, WAd, WAc, IC), `phase5` (EQ), `phase6` (CV, CT), `earthLoads(k).vec`.
  - The largest and smallest are selections among those entries. Nothing is recomputed.
  - Each load names the tab where it is worked and links to it.
- **Saved data:** nothing new.
- **How verified (headless Chromium; KaTeX 0.16.9 and three.js r128 served locally):**
  - **5 projects:**
    - default;
    - MassDOT owner;
    - seismic (22 S_a, site class C);
    - water and ice at Pier 1;
    - curve with a wall pier.
  - **Each report:**
    - 437 to 467 steps in 96 to 102 topics;
    - 0 unresolved or duplicate references, 0 KaTeX errors;
    - no NaN / undefined / Infinity;
    - 0 console errors.
  - **Unfactored-load values:** 144 to 168 per project equal the source vector entries exactly (`===`), for P, M_t and M_l of every unit. The values checked are DC super / sub, DW, LL max / min, BR, CE, WS (Strength III) and WL max / min, TU, FR, IC, WA design and EQ max / min.
  - **Combinations and bridge-wide parameters:** all 120 combination steps still equal `combine(k)`, with the substituted terms adding up to each value. 281 to 305 values checked per project in all.
  - **Offline (KaTeX blocked):** the report renders with the built-in renderer.
  - `P` and the combinations are unchanged by building the report. The Report tab is not saved.
  - **Print:** Ctrl+P on the Report tab prints the report alone. A 46-page PDF was checked.
  - **origin/main vs the branch** on the 5 projects:
    - Identical: `P`, `combine(k)` of every unit, the sidebar, the strip, the text of the 15 output tabs and the calculation package text.
    - The only difference was in the console. The main copy was run from the scratchpad without the `shared` folder next to it, so it logged "file not found" for `shared/*.js`. That is test setup, not a difference in the tool.
  - `node tests/check-syntax.mjs "Bridge Substructure Loading.html"` passes.
- **Open item:** the loads are given at each unit's resultant section. The other sections (cap, columns, footing) are on the tabs, which the report links to.

Diff (`Bridge Substructure Loading.html`, `git diff -U0` against origin/main):

```diff
diff --git a/Bridge Substructure Loading.html b/Bridge Substructure Loading.html
index b034f69..a6aaa23 100644
--- a/Bridge Substructure Loading.html	
+++ b/Bridge Substructure Loading.html	
@@ -3958,0 +3959,44 @@ function slrModel() {
+    /* SLRF (2026-11-01): the unit's unfactored loads at the resultant, each with its source (tab, case): one topic per load; a load with
+       alternatives (directions, wind cases, floods, ice cases, 100/30 seismic, collision points) gives its largest and smallest value and the
+       case that gives it (the tool's own vectors: unitRes, phase3 to phase6, earthLoads; nothing is recomputed). */
+    { const LT = [], lsc = 'l' + k, p3 = phase3(k), p4 = phase4(k), p5 = phase5(k), p6 = phase6(k), D = r.DL, LLr = r.LL, qs = RQ.q.filter(x => x[0] === 'P' || x[0] === 'Mt' || x[0] === 'Ml');
+      let EL = null; try { EL = earthLoads(k); } catch (e) { EL = null; }
+      const fam = (key, title, ref, src, alts) => { alts = (alts || []).filter(a => a && a.v); if (!alts.length) return; const w = slrTopic(LT, key, title, ref);
+        qs.forEach(([nm, sym, q]) => { const d = defs[q], dd = d.u === 'kip-ft' ? 0 : 1, base = sym.replace(/_\{([^}]*)\}$/, '_{$1,' + key + '}').replace(/^P$/, 'P_{' + key + '}');
+          if (alts.length === 1) { w.add({ id: nm, label: slrPlain(d.label) + ' (' + src + (alts[0].nm ? '; ' + alts[0].nm : '') + ')', sym: base, eq: '', sub: '', value: alts[0].v[q], unit: d.u, d: dd }); return; }
+          let iA = 0, iB = 0; alts.forEach((a, i) => { if (a.v[q] > alts[iA].v[q]) iA = i; if (a.v[q] < alts[iB].v[q]) iB = i; });
+          w.add({ id: nm + 'max', label: slrPlain(d.label) + ', largest of ' + alts.length + ' cases: ' + alts[iA].nm, sym: base, eq: '', sub: '', value: alts[iA].v[q], unit: d.u, d: dd, note: src });
+          w.add({ id: nm + 'min', label: slrPlain(d.label) + ', smallest: ' + alts[iB].nm, sym: base, eq: '', sub: '', value: alts[iB].v[q], unit: d.u, d: dd }); }); };
+      if (D) { fam('DCsup', 'DC, superstructure', SLR_AA + 'Art. 3.5.1', 'girder DC1 + DC2 reactions of the Reactions tab through the unit model', [{ v: D.DCs }]);
+        fam('DCsub', 'DC, substructure self-weight', SLR_AA + 'Art. 3.5.1', 'self-weight by component, w_c = ' + slrN(nz(P.br.wc), 3) + ' kcf (Summary tab)', [{ v: D.DCsub }]);
+        fam('DW', 'DW, wearing surface and utilities', SLR_AA + 'Art. 3.5.1', 'girder DW reactions of the Reactions tab', [{ v: D.DW }]);
+        if (D.UF) fam('UF', 'Future utility allowance', 'MassDOT LRFD Bridge Manual', 'Dead load tab', [{ v: D.UF }]); }
+      if (LLr) { const w = slrTopic(LT, 'LL', 'LL + IM (HL-93, lanes stepped across the roadway, multiple presence)', SLR_AA + 'Art. 3.6.1');
+        qs.forEach(([nm, sym, q]) => { const d = defs[q], dd = d.u === 'kip-ft' ? 0 : 1, b = LLr.best[q], base = sym.replace(/_\{([^}]*)\}$/, '_{$1,LL}').replace(/^P$/, 'P_{LL}');
+          [['max', 'largest'], ['min', 'smallest']].forEach(([s, t]) => { const a = b[s]; w.add({ id: nm + s, label: slrPlain(d.label) + ', ' + t + ': ' + a.m + ' lane(s) loaded, m = ' + slrN(MPF(a.m || 1), 2) + (d.noIM ? ', no IM' : ', IM ' + slrN(nz(P.br.IM), 0) + ' %'), sym: base, eq: '', sub: '', value: a.v, unit: d.u, d: dd, note: 'influence lines on the line model of the spans; ' + LLr.pSteps + ' lane positions × ' + LLr.eSteps + ' load positions in each lane (Live load tab)' }); }); }); }
+      if (p3 && !p3.err) { fam('BR', 'Braking BR', SLR_AA + 'Art. 3.6.4', 'Braking and centrifugal tab; segment force × the unit share f_L of the Force distribution tab, 6 ft above the deck', p3.BR.map((v, i) => ({ v, nm: i ? 'toward back' : 'toward ahead' })));
+        if (p3.CE) fam('CE', 'Centrifugal CE', SLR_AA + 'Art. 3.6.3', 'C × truck reaction × multiple presence, 6 ft above the deck', [{ v: p3.CE }]);
+        const cn = windCases().map(caseName);
+        Object.keys(LS).forEach(key => { if (p3.WS[key]) fam('WS' + key, 'Wind on structure WS, ' + LS[key] + ' (V = ' + slrN(vLS(key), 0) + ' mph)', SLR_AA + 'Art. 3.8.1.2', 'Wind tab: superstructure pressure of §3 by attack angle (Table 3.8.1.2.3a-1) and the substructure components below', p3.WS[key].map((v, i) => ({ v, nm: cn[i] }))); });
+        fam('WL', 'Wind on live load WL', SLR_AA + 'Art. 3.8.1.3', 'Table 3.8.1.3-1, 6 ft above the deck', p3.WL.map((v, i) => ({ v, nm: cn[i] }))); }
+      if (p4 && !p4.err) { fam('TU', 'Uniform temperature TU', SLR_AA + 'Art. 3.12.2', 'Temperature tab: δ = α L ΔT from the point of fixity, bearing and pier stiffness', p4.TU.map((v, i) => ({ v, nm: i ? 'fall' : 'rise' })));
+        fam('FR', 'Friction at sliding bearings FR', SLR_AA + 'Art. 3.13', 'Temperature tab, μ = ' + slrN(nz(P.br.mu)), p4.FR.map((v, i) => ({ v, nm: i ? 'with the fall' : 'with the rise' })));
+        if (p4.SH) fam('SH', 'Shrinkage SH', SLR_AA + 'Art. 3.12.4', 'Temperature tab', [{ v: p4.SH }]);
+        const wet = P.units[k].type !== 'abut' && P.units[k].water && P.units[k].water.on === 'yes';
+        if (wet) { fam('WAd', 'Water load WA, design flood', SLR_AA + 'Art. 3.7.3', 'Water and scour tab: static, stream pressure p = C_D V²/1000, lateral C_L, debris', p4.WAd.map((v, i) => ({ v, nm: i ? 'flow from the other side' : 'flow as entered' })));
+          fam('WAc', 'Water load WA, check flood', SLR_AA + 'Art. 3.7.3', 'Water and scour tab, check-flood scour', p4.WAc.map((v, i) => ({ v, nm: i ? 'flow from the other side' : 'flow as entered' }))); }
+        if (p4.IC) fam('IC', 'Ice IC', SLR_AA + 'Art. 3.9.2', 'Ice tab: crushing / flexing, load cases of 3.9.2.4', p4.IC.map((v, i) => ({ v, nm: 'case ' + (i + 1) }))); }
+      if (p5 && !p5.err && p5.EQ) { const nm = []; [[1, 0.3], [0.3, 1]].forEach(([a, b]) => [1, -1].forEach(sL => [1, -1].forEach(sT => nm.push(slrN(a * 100, 0) + ' % longitudinal ' + (sL > 0 ? '+' : '−') + ', ' + slrN(b * 100, 0) + ' % transverse ' + (sT > 0 ? '+' : '−')))));
+        fam('EQ', 'Seismic EQ (100 / 30 combinations)', SLR_AA + 'Art. 3.10.8', 'Seismic tab: uniform load or single-mode spectral method, R-factors of 3.10.7' + (p5.massExempt ? '; ' + p5.massExempt : ''), p5.EQ.map((v, i) => ({ v, nm: nm[i] }))); }
+      if (p6 && !p6.err) { if (p6.CV) fam('CV', 'Vessel collision CV', SLR_AA + 'Art. 3.14', 'Vessel collision tab, P_s at mean high water', p6.CV.map((v, i) => ({ v, nm: p6.cvName[i] })));
+        if (p6.CT) fam('CT', 'Vehicle collision CT (600 kip, 5 ft above the ground)', SLR_AA + 'Art. 3.6.5', 'Vehicle collision tab', p6.CT.map((v, i) => ({ v, nm: p6.ctName[i] }))); }
+      if (EL && !EL.err && EL.vec) { const EN = { EH: 'Horizontal earth pressure EH', EV: 'Vertical earth load EV', ES: 'Earth surcharge ES', LSh: 'Live-load surcharge LS, horizontal', LSv: 'Live-load surcharge LS, vertical', ASdc: 'Approach slab DC', ASll: 'Live load on the approach slab', EQe: 'Seismic earth pressure and inertia' };
+        Object.keys(EN).forEach(cls => { if (EL.vec[cls]) fam('E' + cls, EN[cls], SLR_AA + 'Art. 3.11', 'Earth loads tab', [{ v: EL.vec[cls] }]); }); }
+      if (LT.length) subs.push({ title: 'Unfactored loads at the resultant, ' + slrPlain(RQ.loc), items: [{ type: 'note', text: 'Each load at the resultant section, unfactored, with its source. A load with several cases gives its largest and smallest value and the case. These are the loads the limit states below combine. Worked on: ' + ['dl', 'll', 'brce', 'wind', 'temp', 'water', 'ice', 'eq', 'cv', 'ct', 'earth'].map(t => slrTab(t, k)).join('; ') + '.' }, slrTopics(lsc, LT, { title: 'Unfactored loads' })] });
+      if (p3 && !p3.err && p3.subPts && p3.subPts.length) { const Wt = []; const w = slrTopic(Wt, 'sw', 'Wind on the substructure components, Strength III, normal wind', SLR_AA + 'Art. 3.8.1.2.4');
+        p3.subPts.forEach((pt, i) => { const cmp = pt.comp + (pt.i != null ? ' ' + (pt.i + 1) : '');
+          w.add({ id: 'Pz' + i, label: cmp + ': design pressure at z = ' + slrN(pt.z - nz(P.units[k].ground), 2) + ' ft above the ground', sym: 'P_{z}', eq: '2.56\\times 10^{\\minus 6} V^{2} K_{z} G C_{D}', sub: '', value: pt.Pz, unit: 'ksf', d: 4, ref: SLR_AA + 'Eq. 3.8.1.2.1-1' });
+          w.add({ id: 'Hn' + i, label: cmp + ': force normal to the unit line (front area A_f = ' + slrN(pt.Af, 1) + ' ft²)', sym: 'H_{n}', eq: '', sub: '', value: pt.Hn, unit: 'kip', d: 2 });
+          w.add({ id: 'Ht' + i, label: cmp + ': force along the unit line (end area A_e = ' + slrN(pt.Ae, 1) + ' ft²)', sym: 'H_{t}', eq: '', sub: '', value: pt.Ht, unit: 'kip', d: 2 }); });
+        subs.push({ title: 'Wind on the substructure components', items: [slrTopics('w' + k, Wt, { title: 'Worked steps' }), { type: 'note', text: 'Pressure P_z on each component, resolved on the unit skew into H_n and H_t (the projected-area option uses the projected area); as on the ' + slrTab('wind', k) + '.' }] }); }
+    }
```

## 2026-11-02 — PR: claude/phone-print-bsl — Phone / tablet: the header buttons wrap (PHN; display only, no calculation change)

Engineer-approved overnight job (2026-11-02): phone layout at 390 / 768 px and report print polish, one PR per tool. Code site tagged `PHN`.

### PHN-1. Header buttons wrap below 900 px   [display only]
- **Problem:** `.hdr-group { display: flex; gap: 6px; flex-wrap: nowrap; }` keeps the nine header buttons (Open … Print) on one row 821 px wide. The 900 px rule wraps the header itself but not this group, so the page scrolled sideways on every tab: 441 px at 390 px wide and 63 px at 768 px.
- **Where:** the `@media (max-width: 900px)` rule, anchor `header { height: auto; padding: 8px 10px; flex-wrap: wrap; }`.
- **Added (inside that rule):**
```css
.hdr-group { flex-wrap: wrap; min-width: 0; }
```
- The inputs already stack above the outputs below 900 px, the output tab bar scrolls inside itself, and tables fit. Above 900 px nothing changes.

### Checked, no change
- Report → Print report (46 pages) and the 🖨 Print dialog's document (all sections, 107 pages): the running header and page numbers are present, and nothing extends past the 7.5 in text width. The near-empty pages are section ends.

### Smoke test
- `tests/smoke/phone-layout.mjs` gains the key `bsl` (4 input panes + 18 output tabs). It fails on origin/main and passes on this branch.

### How verified (no computed result, saved key or hand-off changed)
- origin/main vs this branch, headless Chromium, file://, at 1280 px: the page text on load and on all 22 tabs, the whole-document `textContent` and localStorage after load are identical.
- Screenshots at 900 and 1280 px are pixel-identical on load and on every tab, except 9 px on the 3D tab (WebGL anti-aliasing).

## 2026-11-02 — PR: claude/list-input-bsl, PR #688: https://github.com/mlococo88/All-Structural/pull/688 — Bridge tab: span lengths and girder spacings are tables with one box per value (LIST)   [display only]
- **Why:** engineer decision 2026-11-02: no comma-separated inputs; short lists become tables (`shared/list-input.js`,
  `fixlog/shared-list-input.md`, #681). Phase 2, first tool.
- **Where (1):** script tags, anchor `<script src="shared/report.js"></script>`. **Added after it:** `<script src="shared/list-input.js"></script>`
- **Where (2):** `paneBridge()`, anchors `id="f_spans"` and `id="f_bays"`. **Before:**
```js
<div class="in"><input id="f_spans" data-list="br.spans" value="${esc(b.spans.join(', '))}"><span class="u">ft</span></div></div>`, { one: true })
    + `<p class="note">Separate spans with commas. Changing the number of spans adds or removes piers.</p>`
...
<div class="in"><input id="f_bays" data-list="br.bays" value="${esc(b.bays.join(', '))}"><span class="u">ft</span></div></div>`
```
  **After:**
```js
<input id="f_spans" data-list="br.spans" value="${esc(b.spans.join(', '))}"></div>`, { one: true })
    + `<p class="note">One span per row (Enter adds a row). Changing the number of spans adds or removes piers.</p>`
...
<input id="f_bays" data-list="br.bays" value="${esc(b.bays.join(', '))}"></div>`
```
  (the `.in` box and the "ft" unit are gone: the unit is in the column header "L (ft)" / "S (ft)").
- **Where (3):** `buildSide()`, after `sb.innerHTML = …`: `if (pane === 'bridge') listTables();` and the new function after it:
```js
function listTables() {
  [['f_spans', 'Span lengths', 'L'], ['f_bays', 'Girder spacings', 'S']].forEach(([id, label, sym]) => {
    const inp = document.getElementById(id); if (!inp || !window.SharedListInput) return;
    let was = inp.value;
    const ctl = SharedListInput.bindInput(inp, { label, events: ['input'], columns: [{ label: sym, unit: 'ft', min: 0, minExclusive: true, width: '6.5em' }] });
    ctl.el.addEventListener('focusout', () => setTimeout(() => {   // after the event: a redraw (Enter, ×) moves the focus within the table
      if (!ctl.el.isConnected || ctl.el.contains(document.activeElement)) return;
      if (inp.value !== was) { was = inp.value; inp.dispatchEvent(new Event('change', { bubbles: true })); } }, 0));
  });
}
```
- **Where (4):** CSS after `.fld.bad .in { border-color: var(--fail); }`: `.fld .sli input.sli-in { border: …; }` (the boxes keep the
  tool's field look) and `.fld.bad .sli { outline: 1px solid var(--fail); … }` (the old red box mark).
- **Behaviour:** the hidden `<input data-list>` stays the text the tool's own `input` / `change` handlers read, unchanged:
  every edit fires `input` (the red mark when a value is not > 0), and the commit (`change`: `setK` of the array, supports
  re-synced, piers added or removed, the pane rebuilt) happens when the focus leaves the table, as the old box committed on
  blur. Enter and × redraw inside the table and do not commit. A list that is not all positive numbers still shows the old
  message "Enter positive numbers separated by commas." and is not committed; the cell also shows "Must be > 0" / "Not a number".
- **Sa paste box (Seismic):** unchanged. The 22 S<sub>a</sub> boxes under "Read pasted table" already show what was read and can be
  edited, which is what the decision asks for, so nothing was added.
- **Saved data:** `P.br.spans` / `P.br.bays` stay arrays of numbers; no key or format changed. Round trip:
  `tests/engine/list-input.test.mjs` (arrays → the box text `join(', ')` → table rows → text → the tool's parser → the same arrays).
- **Check case:** default project, Bridge tab: spans 110 / 150 / 120 / 95 (a fourth span typed with Enter) and spacings 9 / 9.5 / 10
  (one row removed with ×) → `P.br.spans` = [110, 150, 120, 95], `P.br.bays` = [9, 9.5, 10], a fourth pier added — identical to
  typing "110, 150, 120, 95" and "9, 9.5, 10" into the old boxes on origin/main.
- **How verified:** `node tests/smoke/list-input.mjs --part bsl`: origin/main (old boxes) vs this branch (the tables), default
  project and the case above: `P`, `MODEL.C`, the stored autosave, the text of every output tab and of the Bridge pane (notes and
  the moved unit removed) identical; 0 console errors; 390 px no sideways scroll; screenshots at 1400 and 390 px looked at.
  `node tests/smoke/phone-layout.mjs --tool bsl` passes. `node tests/check-syntax.mjs` passes.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-02 — PR: [#691](https://github.com/mlococo88/All-Structural/pull/691) — PLIB: saved-project list in this browser and Undo / Redo   [display and storage only]
- **Before:** autosave (`subloads_v1`), header Open / Save (`.subloads.json` files). No list of projects in the browser, no undo.
- **Where:**
  - after the last `<script src="shared/…">` tag: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`, anchor `let _as = null; function autosave() {`: inside the timer, after the `setItem`, `if (window.SLPL) SLPL.h.record();`.
  - a new `<script>` after the start-up script (anchor `/* PLIB (2026-11-02): saved-project list in this browser and Undo / Redo`): new
    list key **`subloads_projects_v1`** (tool-prefixed, §5) `{ name: P }` (the same object as the Save file); the dialog's "Save the open
    project in this browser…" asks for a name (replacing a different saved project asks first); Open = `openProject()` (the Open-file path,
    `migEHEQ` included). History over `P` without `P.ui` (tabs, selected unit, 3D view are not steps); `set` = the `openProject()` merge with
    the current `P.ui`, then `syncSupports(); buildTabs(); buildSide(); showTab(); recompute(); autosave();`. Buttons Undo, Redo, Projects… at
    the right end of the bridge strip under the header (the header's 8 buttons already fill it at 1280 px; measured: the header still does not
    scroll, as on main).
- **Saved data:** the autosave key and the file format are unchanged. One new key, `subloads_projects_v1` (no old data: the tool had no list).
- **How verified:** `node tests/smoke/project-library.mjs --tool bsl`: ALL PASS (`MODEL`, every computed result, identical to origin/main on
  load, after an input change (Pier 1 pedestal height) and reopened on main's autosave; Undo / Redo / Ctrl+Z / Ctrl+Y exact; save, rename,
  duplicate, delete, open in the dialog; quota; 390 px; no new console errors); the dialog's Save button saves (headless check).
  `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** the superstructure reactions are already entered directly (Reactions tab, Excel import, superReactions hand-off);
  nothing added.

## 2026-11-03 — PR: claude/report-retire-bsl, PR #728: https://github.com/mlococo88/All-Structural/pull/728 (SLRX: the calculation package (Print → "Print the calculation package": `rptModal`, `rptPrint`, its D11 layout `slReport` / `slPageCSS`) retired after porting what the Report tab lacked; Print, Ctrl+P and the browser's Print print the Report from every tab; the saved chapter / unit choice `P.ui.rpt` kept as the Report's Include boxes; display only, no result change)

### SLRX-1. What the calculation package printed and the Report lacked, ported   [display] [no result change]
- **Engineer request (2026-11-03):** retire each tool's old print report by porting it in full into the Report tab (method of #685, #715, #718, #722, #724); keep the saved section-chooser selection.
- **Compared:** the package (`rptPrint()` + `slReport()`, `#print-area` in print media) on origin/main against the Report (`#rp-print`, print media) on the branch. Cases (scratch scripts):
  - full: the default bridge (3 spans, 4 units), every chapter chosen;
  - c2: project number / names / notes, owner MassDOT, AASHTO-USGS spectrum entered (site class C), Pier 1 in water (design and check floods) with ice; no saved choice;
  - c3: two spans, Pier 1 a wall pier, every chapter but Ice, Abut. 2 left out;
  - def: the default bridge, no saved choice.
- **Missing before:** 1437 / 542 / 137 of 2179 / 1011 / 316 distinct numbers (full / c3 / c2). The Report summarised each unit at its resultant; the package printed the tabs themselves:
  - the basis table;
  - Summary, Geometry (and the 3D snapshot), Force distribution;
  - per unit, every load tab with its load diagrams (Dead load, Earth loads, Live load with the influence line and pedestrian cards, Braking and centrifugal, Wind, Temperature, Water and scour, Ice, Seismic, Vessel and Vehicle collision, Combinations with the concurrent sets);
  - the governing-effect lines after each unit's Combinations;
  - the user manual (when chosen);
  - the cover lines (spans, units in the package, subject, specification line with the MassDOT manual, tool) and the front note on load factors.
- **Ported:**
  - `slPkgChapters()` (in place of `rptPrint`, anchor `SLRX (2026-11-03): the calculation package`): the same chapters from the same render functions (`F` map unchanged), in the same order, for the same choice; returns them instead of printing; `P.ui.sel` / `P.ui.tab` restored in `finally`.
  - `slxSel()` reads the choice from `P.ui.rpt` without writing it. A saved choice is read as the dialog printed it: a chapter missing from `sec` is off, except Governing design forces and Earth loads, which the dialog's wrapper turned on when missing; a missing unit is on. With no saved choice: every chapter but the user manual, every unit. That was the dialog's own default (see Open items).
  - `slxSet()` (Include box): writes `P.ui.rpt.sec[k]` / `P.ui.rpt.units[i]`, the dialog's field and format, creating it from `slxSel()` when absent, then `autosave()`.
  - Report script (anchor `SLRX (2026-11-03): the calculation package (Print → "Print the calculation package"`):
    - `slxAdd(M)`: the part "Calculation package" before References. Each chapter is a section and each unit's chapters one section "(tab chapters)". Each card is a subsection (`slxSubs`). Its content is walked by `slxWalk` into report items: tables (header rows, totals highlighted, long tables open on click and print in full), facts as Item / Value tables, check lines as notes, h3 / h4 as numbered topics, notes and list items, SVG drawings and images as figures.
    - "Worked in" links and in-text tab references become "see §n.k" to the ported card by the package's rule (`slxFixStr`), else the tab with an in-app link.
    - Each unit's governing-effect lines (`slResults`) as a table after its Combinations.
    - Governing design forces keeps the per-unit link to the Combinations.
    - The cover lines and front note go in "Calculation package" under Project and design basis.
  - Include boxes on the report bar (`slxControls` / `slxWire`): the dialog's chapters and units.
- **After:** in all cases every number of the package is in the Report except the package's section numbers. Figures: 34 / 18 / 48 (as the package for full and c3; c2 now carries every chapter). 0 unresolved references, 0 duplicate keys.

### SLRX-2. Package, dialog and its print layout removed; Print prints the Report from every tab   [display]
- **Removed:**
  - `rptModal()` and `rptPrint()` (their dialog, `#rpt-modal`, its change / click handlers and `.rpt-cols` CSS);
  - the package's print CSS (`#print-area`, `.rpt-h1` / `.rpt-h2` / `.rpt-toc`, the `patchReport` print CSS);
  - the `rptPrint` / `rptModal` wrappers and `splitWideTables()`;
  - `slReport()`, `slPageCSS()` and its `#print-area` styles;
  - the first-phase two-tab print (`printReport` body, `#print-head`, `.tab-panel.print` CSS) and the print rule that hid every tab panel.
- **Kept:** `RPT`, `PER_UNIT`, `SL_REFS`, `slTabName`, `slWk`, `slIn`, `slAppend`, `slGoto`, `slComboLinks`, `slResults`, `govSumHtml`, `v3Snapshot`, `basisExtra`.
- **Changed:**
  - Print (header, tooltip added) → `printReport()` → `slrPrintAny()`: shows the Report (`SLR.on`, not saved) and prints it.
  - An inline `beforeprint` script before `shared/steps.js` calls `slrPrintPrep()`, so Ctrl+P and the browser's Print from another tab print the Report.
  - `afterprint` brings back the tab of before.
  - Manual: the Print line now describes the Report.
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4).
- **Saved data:** no key or format change (`subloads_v1`, `subloads_projects_v1`); `P.ui.rpt` keeps its keys and meaning and is written only by an Include box. The dialog's checkboxes changed `P.ui.rpt` without saving it; an Include box now autosaves it (the same field). `P.ui` is outside Undo.
- **How verified:**
  - `node tests/check-syntax.mjs`: pass.
  - origin/main vs branch, def / c2 / c3:
    - `combine(k)` of every unit and the input checks identical;
    - the text of every tab for every unit identical, apart from the Manual's Print sentence;
    - localStorage identical on load, after visiting every tab and unit, and after showing and printing the Report;
    - no console errors.
  - Print routing from each of the 17 tabs and the Report, by `beforeprint` and by the Print button (36 paths per case): `#rp-print` holds the Report, `body.rp-printing` is set, and the tab of before comes back.
  - Include boxes:
    - a saved choice from the old dialog (`{govsum, earth, dl}`, Pier 1 off) shows those boxes;
    - ticking Wind writes only `P.ui.rpt.sec.wind`; ticking a unit writes `units[i]`.
  - `node tests/smoke/project-library.mjs --tool bsl`: ALL PASS.
  - `node tests/smoke/phone-layout.mjs --tool bsl`: all passed.
  - Report render with every chapter: about 0.6 s headless.
- **Other copies:** none.
- **Open items (for the engineer):**
  - On main, a project with no saved choice that opened the Print dialog got the wrapper's default (`sec` = Governing design forces and Earth loads only). Every other chapter was unticked and left out of the package, though the dialog's own default was every chapter but the manual. The Report uses that intended default (every chapter but the manual) when nothing is saved; a saved choice is read exactly as the dialog printed it.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'bridge-substructure-loading', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/bridge-substructure-loading/<name>.json`: the stored item is the export (`P`, the `.subloads.json` file), indent 1. **Download (fromFile):** `app === 'SubLoads'` (the openProject test); Open then goes through the dialog's existing `open`.
- **Saved data:** `subloads_projects_v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-subloads (PR #832: https://github.com/mlococo88/All-Structural/pull/832) (SLHD: compact header; Open / Save, hand-off and DXF buttons moved to the Project tab, Undo / Redo / Projects… up into the header; display only, no result change)
- **Engineer:** clean up the top of the page (button-only header here: 8 buttons, with Undo / Redo / Projects… on the bridge strip below it); the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id and the document-level click handlers are the same):
  - `.hdr-group`: before Open, Save, Export abutments, Send to Abutment Calculator, Export hand-off (JSON), Send foundation loads, Export DXF (the middle five added by the patchExport / patchAbxHandoff / foundation-loads blocks), Print; Undo / Redo / Projects… in a box at the right of the bridge strip (PLIB block). After: `<a id="hdrProj">` "Project: <name> · <no.>", the Undo / Redo / Projects… box, Print.
  - New last `<script>` block (anchor `(function slHdr() {`): builds `<div id="slPrjPane">` (a `sec('Project files and hand-offs', …)` card with groups Project file (`#btn-open`, `#btn-save`), To the abutment calculator (`#btn-abx`, `#btn-abx-send`, `#btn-abx-hf`), To Pile Designer and Spread Footing (`#btn-fdx`), Drawings (`#btn-dxf`); one-line hints) and moves the buttons into it; it sits after the Project card of the Project tab (after the `#bx-pm-use` section) and is parked in a hidden `#slPrjHold` while `buildSide()` rebuilds the sidebar (`buildSide` wrapped once more, as the earlier blocks do). The header line shows `P.meta.name · P.meta.num`, refreshed after every `buildSide()` and on `input` in those two fields; a click opens the Project tab (`P.ui.itab='project'`, as clicking the tab) and focuses Project name.
  - CSS (anchor `/* SLHD (2026-11-05)`): `#hdrProj`, `#slPrjPane` rules; below 900 px the project line takes the first row of the wrapped header.
- **Decisions (pending engineer review):** Undo / Redo / Projects… move from the bridge strip into the header (the strip box was only there because the header was full); Export DXF goes with the hand-offs (export, not a global action); Print stays in the header.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, Project tab, title typed "Route 6 Bridge", "P-1234", "2026-11-05", "MJL", "ABC"):
  - `MODEL`, every localStorage key (time stamps normalised) and the Report tab text: identical; every typed value in the Report.
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the shared fields; reload of the autosave identical;
  - header shows "Project: Route 6 Bridge · P-1234"; the link opens the Project tab with Project name focused (1920 and 390 px);
  - after switching tabs (sidebar rebuilt) the card is back in the Project tab with one of each button; Save and Export abutments download once each; Send foundation loads opens its dialog;
  - `phone-layout --tool bsl`, `project-library --tool bsl`, `github-sync-tools --tool bsl`, `check-syntax`: pass; no sideways scroll on any input tab at 390 / 768 px; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-06 — PR: claude/standard-save-bsl (PR #840: https://github.com/mlococo88/All-Structural/pull/840) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save roll-out after the Spread Footing pilot #837). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Header (`.hdr-group`):** before: `Project: <name · no.>` link · Undo · Redo · Projects… · Print. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · Undo · Redo · **Save (Ctrl+S)** · Saved projects… · Print. The link `#hdrProj` stays in the page with `hidden = true` (SLHD script; its updater unchanged).
- **Project tab:** new **"Save and open"** card (`#slSaveSec`), first in the tab (before the Project card): status line; Save · Save as… · Saved projects… · New; "File on this computer": **Import JSON** · **Export JSON** (the same buttons `#btn-open` / `#btn-save`, renamed from "Open" / "Save"; same handlers and file format; moved here from the "Project file" group of the SLHD "Project files and hand-offs" card, which is removed); the two hint lines. Parked in the SLHD hidden holder while the sidebar is rebuilt (as the hand-offs card).
- **Code:** the PLIB block (anchor `/* PLIB (2026-11-02): saved-project list in this browser`): the `libraryDialog` with its `prompt()` "Save the project in this browser as:" and the `Projects…` button replaced by `projectBar({ store: mapStore(localStorage,'subloads_projects_v1'), getState: P, snapshot / snapOf (see below), open: openProject(copy, name) (as before), newProject: P = defP() keeping P.ui.itab / P.ui.tab, displayName: P.meta.name, exportFile, importFile: #file-in, fileButtons: [#btn-open, #btn-save], header: the Undo / Redo row, card: true (mounted by SLHD), cloud: <unchanged GHS ctx.cloud> })`. `window.SLPL = { h, store, dlg, save, pb }` (`save(n)` = `store.save(n, P)` as before, then marks it open).
  - "Unsaved changes" text: `snap(v)` = `SharedProjects.canon(v without empty objects, ['ui'])`. Empty objects are left out because drawing the Bridge pane adds `br.lf.<combo> = {}` for every combination (not a change). A saved project is compared as `openProject` leaves it (`merged`: defaults + `migEHEQ` migrations); `merged` restores `LF_NOTICE` afterwards so the one-time load-factor note is not cleared by the comparison.
  - Click handler (anchor `else if (t.id === 'btn-open')`): before `$('#file-in').click();` after `{ if (window.SLPL && SLPL.pb) SLPL.pb.importJSON(); else $('#file-in').click(); }` (asks first on unsaved changes). `#file-in` change: after `openProject(j, f.name)` a SubLoads file clears the open name (`SLPL.pb.setCurrent(null)`): an imported file is not a saved project. `#btn-save` flash: "Project saved." → "Exported <file>.subloads.json." (same file and text).
  - Manual, "Files": the Open / Save sentence now describes Save, Save as…, Saved projects…, Export JSON and Import JSON.
- **Behaviour changes (asked for):** no `prompt()` on save; Save to the open name never asks; a new duplicate name at Save as is blocked ("Replace it"); Delete only in Saved projects… (asks about the GitHub copy); Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S. New "New" button (the default project; not in the tool before).
- **Saved data (§5):** `subloads_projects_v1` ({ name: P }) and `subloads_v1` unchanged (same text); `.subloads.json` file and GitHub file unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change (scratch script): results (`MODEL`) identical, localStorage keys identical (`subloads_v1` byte-identical), Export JSON text identical (11,648 chars), Report tab text identical (251,498 chars), no console errors beyond main. Probe: save → "saved"; input change → "unsaved changes"; Ctrl+S saves without a dialog; switching every input tab, output tab and unit leaves "saved"; Open from the dialog and a page reload both show the project as saved; an old save (no `br.lfRev`, γTU 0.50) opens as saved and keeps its LF_NOTICE; Import with unsaved changes asks first. `project-library.mjs --tool bsl` ALL PASS; `standard-save.mjs` 8 / 8; `github-sync.mjs` 13 / 13; `github-sync-tools.mjs --tool bsl`, `home-projects.mjs`, `home-sync.mjs`: ALL PASS; `phone-layout.mjs --tool bsl` (390, 768; 23 views) pass; engine `project-registry`, `github-sync`, `projects`: 32 / 32. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.
- **Decision (pending engineer review):** New keeps the open input and output tabs (the tool had no New / Reset before; `openProject` takes the tabs from the file, New has none).
## 2026-11-06 — PR: claude/hdrs-bsl (PR #896: https://github.com/mlococo88/All-Structural/pull/896) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header: box, chipBefore: bu, card: true,` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave: false, chipClick: () => { const t = document.querySelector('.itab[data-pane="project"]'); if (t) t.click(); const c = pb.el.card; if (c && c.isConnected) c.scrollIntoView({ block: 'nearest' }); }, chipHint: 'the Project tab (Save and open)',`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Undo · Redo · Save · Saved projects…; chip click = Saved projects… dialog. **After:** chip · Undo · Redo; chip click = the Project input tab (its tab button `.itab[data-pane="project"]` clicked; the "Save and open" card first in it, brought into view). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (1), page text (8641 chars), Export JSON (11648 chars identical) and the printed report text (print media, 271162 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "Bridge Substructure Loading.html"`; `node tests/smoke/project-library.mjs --tool bsl`; `node tests/smoke/github-sync-tools.mjs --tool bsl`; `node tests/smoke/home-projects.mjs --tool bsl`; `node tests/smoke/phone-layout.mjs --tool bsl`: pass.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/subloads-kz-strv (PR #1093: https://github.com/mlococo88/All-Structural/pull/1093) (KZG) — K_Z and G taken as 1.0 for Strength V and Service I wind, superstructure and substructure (review H1 + L6; §4 result change)
- **Why:** in-depth code review of 2026-11-07 (`reviews/substructure-loading.md`), findings H1 and L6.
- **Problem:** `windSuper` and `subWindPts` applied the pressure exposure and elevation coefficient K_z (Eqs. 3.8.1.2.1-2 to -4) and the entered gust effect factor G to every limit state. The code defines K_z and G that way for Strength III and Service IV only and takes both as 1.0 for the other combinations; the commentary says Strength V and Service I use constant wind speeds that do not depend on height or exposure. Exposure B (K_z = 0.709 for Z ≤ 33 ft): Strength V and Service I wind was 29 % low (**unconservative**). Exposure C/D with Z > 33 ft: K_z > 1 made it conservative. A G ≠ 1 also moved Strength V / Service I (L6).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 3.8.1.2.1 (definitions of K_Z and G under Eq. 3.8.1.2.1-1) and C3.8.1.2.1.
- **Where / code:**
  - New helper before `function subWindPts` (anchor `const wsKzG = key =>`):
    `const wsKzG = key => !key || key === 'III' || key === 'SIV';`
  - `subWindPts(G, UG, k, V, wL, wT)` → `subWindPts(G, UG, k, V, wL, wT, key)` (key omitted = Strength III, as the Wind tab table, the report and the 3D view call it).
    Before: `Gf = nz(P.br.Gf) || 1, … Pz = z => 2.56e-6 * V * V * Kz(z - g, ex) * Gf * cd;`
    After: `kg = wsKzG(key), Gf = kg ? nz(P.br.Gf) || 1 : 1, … Pz = z => 2.56e-6 * V * V * (kg ? Kz(z - g, ex) : 1) * Gf * cd;`
  - `windSuper(G, key)`, anchor `const kz = Kz(Z, b.exp || 'C'), Pz =`:
    Before: `const kz = Kz(Z, b.exp || 'C'), Pz = 2.56e-6 * V * V * kz * (nz(b.Gf) || 1) * (nz(b.CDsup) || 1.3), …; return { V, D, Z, kz, Pz, w0, …`
    After: `const kg = wsKzG(key), kz = kg ? Kz(Z, b.exp || 'C') : 1, gf = kg ? nz(b.Gf) || 1 : 1, Pz = 2.56e-6 * V * V * kz * gf * (nz(b.CDsup) || 1.3), …; return { V, D, Z, kz, gf, Pz, w0, …`
  - `phase3`: the per-limit-state call passes the key: `lc.pts = subWindPts(G, UG, k, W.V, …, c.sT * Math.cos(rad(c.a)), key);`
  - The abutment hand-off (`abutExportData`, `wsCases`) uses `windSuper`, so its Strength V / Service I wind cases follow.
- **Display (show the work, §6):** Wind tab table: new G column; K_z shows 1.000 and G 1.00 for Strength V and Service I; card subtitle "G = … (Strength III, Service IV)"; note "K_z and G apply to Strength III and Service IV only; … 1.0 (3.8.1.2.1)". Report §"Bridge-wide load parameters", Wind on the superstructure: Strength III / Service IV keep the K_z step (Eqs. 3.8.1.2.1-2 to -4); Strength V / Service I show "K_z = G = 1.0 (constant wind speed)", Art. 3.8.1.2.1, and the P_z substitution uses the G actually applied. Manual (wind) and Methods text say the same.
- **Check case (hand):** default bridge with exposure B, all skews 30° (the reviewer's variant), Pier 1, at the top of footing. Z = 21.81 ft (< 33 ft), K_z(B) = 0.70897, D = 9.583 ft, C_D = 1.3.
  - Strength V superstructure: before P_Z = 2.56e-6 × 80² × 0.70897 × 1.0 × 1.3 = 0.015100 ksf, w_0 = 0.1447 klf. After P_Z = 2.56e-6 × 80² × 1.0 × 1.0 × 1.3 = 0.021299 ksf, w_0 = 0.2041 klf.
  - Service I: before 0.011561 ksf, after 2.56e-6 × 70² × 1.3 = 0.016307 ksf.
  - Substructure (C_D 1.6), Strength V: before 0.018585 ksf, after 2.56e-6 × 80² × 1.6 = 0.026214 ksf.
  - Strength V at the top of footing: M_l 2815.9 → 2985.0 kip-ft (+6.0 %); V_t 98.6 → 106.9 kip (+8.4 %); V_l 150.0 → 159.7 kip; M_t 7972.8 → 8155.3 kip-ft. Service I M_l 2552.7 → 2682.2 kip-ft.
  - Default project (exposure C, K_z = 1.0014): Strength V / Service I wind 0.14 % lower (e.g. Pier 1 Str V M_l 3200.5 → 3199.7 kip-ft). Strength III and Service IV unchanged.
- **How verified:** headless main vs branch, every combination value of every unit (5,849 values) and the abutment hand-off payload, default project and the reviewer's variants (exposure B + 30° skew; + one-way traffic, CE, Zone 1 site): only Strength V and Service I values and the abutment payload's WS.V / WS.SI cases change. Hand-off receivers: SubLoads sent abutmentLoads and foundationLoads (Pier 1, top and bottom of footing, 37 cases); the abutment calculator, Spread Footing and Pile Designer pulled and applied them with no page errors; only the StrV / SerI cases differ from main. `check-syntax`, `phone-layout --tool bsl` (390 / 768), `engine/run.mjs handoffs` (10 / 10), `abutment-pile-group-parity` (14 / 14), `spread-footing-nobear`: pass. `project-library --tool bsl`: all library / undo checks pass; its three "results identical to main" checks fail by design (the WS.V / WS.SI results change). 0 console errors on all tabs.
- **Hand-offs changed (§7):** foundationLoads (Strength V, Service I cases) and abutmentLoads (WS.V, WS.SI) values; receivers abutment calculator, Pile Designer, Spread Footing re-run (no format change).
- **Saved data:** no key or format change (§5).
- **Other copies:** none. **Open items:** L3 (Z definition) is a separate item.

## 2026-11-07 — PR: claude/subloads-ct-height (PR #1104: https://github.com/mlococo88/All-Structural/pull/1104) (CTH) — vehicle collision force at 2.0 to 5.0 ft above the ground, the critical height for each effect (review H4; §4 result change)
- **Why:** in-depth code review of 2026-11-07, finding H4.
- **Problem:** `phase6` applied the 600 kip collision force only at `z = ground + 5`. The code places it anywhere from 2.0 to 5.0 ft above the ground, whichever produces the critical effect. Column base shear is largest at the lowest height, so the tool's column base shear was 21–26 % low (**unconservative**). Moments at the footing and the column base moments in the default pier still govern at 5.0 ft and do not change.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 3.6.5.1 (600 kip equivalent static force, 0 to 15° to the edge of pavement, 2.0 to 5.0 ft above the ground, whichever is critical).
- **Where / code:** `phase6(k)`, anchor `if (u.type !== 'abut' && u.ct.on === 'yes')`.
  - New constant before `function phase6`: `const CT_HTS = [2, 2.5, 3, 3.5, 4, 4.5, 5];`
  - Before: `out.ct = { prot, z, parts, angs, F: 600 }; if (!prot) { … parts.forEach(p => angs.forEach(d => { … evalCase({ pts: [{ z, ...h, … }] }) … out.ctName.push(`${p.nm}, ${d}°`); })); }`
  - After: `const hts = CT_HTS.map(h => ({ h, z: nz(u.ground) + h, parts: hitParts(G, UG, k, nz(u.ground) + h, u.ct.hit) })); out.ct = { prot, z, parts, angs, F: 600, hts }; if (!prot) { … out.ctH = []; hts.forEach(H => H.parts.forEach(p => angs.forEach(d => { … evalCase({ pts: [{ z: H.z, ...h, … }] }) … out.ctName.push(`${p.nm}, ${d}°, ${f1(H.h)} ft above the ground`); out.ctH.push(H.h); }))); }`
  - Every height × component × direction is a CT case; Extreme Event II already takes the extreme case per effect (the `combine` patch after `phase6` and `comboComps`), so each effect uses its critical height. `p6.ct.z` (5 ft) is kept for the 3D view's illustration (title now says it is one of the heights).
- **Display (§6):** Vehicle collision tab: subtitle "600 kip at 2.0 to 5.0 ft above the ground (El. … to …), whichever governs"; text says the heights are scanned every 0.5 ft; new table "Governing case of each effect" (each column / pile / wall and resultant shear and moment: the largest CT value with its struck component, direction and height). Manual, Methods, Units-pane note and report CT family label say 2.0 to 5.0 ft.
- **Check case:** default project, Pier 1 vehicle collision on (unprotected, all columns), 600 kip on Column 1 normal to the bearing line (0°). Columns fixed at both ends, top of footing El. 101.0, ground El. 104.5, cap soffit El. 114.59. Unit-model results (Column 1 / 2 / 3 base V_t, kip; Column 1 base M_t, kip-ft):
  - 2.0 ft: 499.4 / 52.2 / 48.4 (Σ = 600.0); M_t 1909.6
  - 3.5 ft: 449.2 / 78.4 / 72.4 (Σ = 600.0); M_t 2051.6
  - 5.0 ft: 395.7 / 106.4 / 97.9 (Σ = 600.0); M_t 2085.5
  - Hand check of the trend: a braced fixed-fixed column with load at a above its base has V_base = P b²(L + 2a)/L³ (b = L − a); with L = 13.59 ft it decreases from a = 5.5 ft (2 ft above ground) to a = 8.5 ft (5 ft above ground), so the lowest height governs base shear; the struck column takes more than that because the cap sways. Statics: the three column base shears sum to 600 kip at every height.
  - **Column 1 base V_t (CT, unfactored): 395.7 → 499.4 kip (+26 %); Extreme Event II max 389.0 → 492.6 kip, min −415.0 → −518.7 kip.** Column 2: 400.5 → 501.2 kip. Column base M_t, M_l and every resultant at the footing (top and bottom): unchanged (5.0 ft governs).
- **How verified:** headless main vs branch, every combination value of every unit: default project and reviewer variant (CT off) identical; with Pier 1 CT on, only 6 values change (EE II, V_t at the three column bases, max and min). Receivers (abutment calculator, Spread Footing, Pile Designer) pulled the SubLoads hand-offs with no page errors; the foundationLoads cases at the footing are unchanged (only column base shears move). `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl` (all pass), `engine/run.mjs handoffs` (10 / 10); 0 console errors on every tab.
- **Saved data:** no key or format change (§5).
- **Other copies:** none. **Open items:** the post-collision "single column missing" case (3.6.5.1) remains a suggestion.

## 2026-11-07 — PR: claude/subloads-zone1-fixed (PR #1112: https://github.com/mlococo88/All-Structural/pull/1112) (Z1F) — Zone 1 longitudinal connection force at a line of fixed bearings from the total permanent load of the segment (review H2; §4 result change)
- **Why:** in-depth code review of 2026-11-07, finding H2.
- **Problem:** in Seismic Zone 1, `eqLoads` gave every restrained bearing line `cf × (N + γEQ·N_LL)` with its own reaction. For each uninterrupted segment the code takes the tributary permanent load at the line of fixed bearings, for the longitudinal connection force, as the total permanent load of the segment. The fixed pier got about 40 % of the code force (**unconservative**).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 3.10.9.2 (0.15 / 0.25 × the vertical reaction from the tributary permanent load and the live load assumed during the earthquake; at the line of fixed bearings of an uninterrupted segment, the total permanent load of the segment) and C3.10.9.2.
- **Where / code:** `eqLoads(G, k, SM, rf)`, anchor `return rows.map(r => { let L = Z === 1 ? (r.restrL ? r.cf * Nt(r) : 0)`.
  - Before: `return rows.map(r => { let L = Z === 1 ? (r.restrL ? r.cf * Nt(r) : 0) : …; … return { ...r, dL: L, dT: T }; });`
  - After: `const fixL = r => ((G.sup[r.k].rows[r.ri] || {}).fx || {}).long === 'fix', segN = si => SM.rows.filter(x => x.si === si).reduce((a, x) => a + Nt(x), 0), nFix = …;`
    `return rows.map(r => { const fx1 = Z === 1 && fixL(r), NL = fx1 ? segN(r.si) : Nt(r); let L = Z === 1 ? (r.restrL ? r.cf * NL : 0) : …; … return { ...r, dL: L, dT: T, NL, segL: fx1, nFixSeg: fx1 ? nFix(r.si) : 0 }; });`
  - N_seg = Σ over the segment's bearing lines of (DC + DW + γEQ·LL), the same N each line used before. The γEQ live load is summed over the segment as well (conservative reading of "tributary live loads").
  - Unchanged: transverse forces (each line's own reaction), elastomeric expansion lines (their own reaction), Zones 2–4, the single-span minimum A_s·N (3.10.9.1).
- **Decision (pending engineer review):** with more than one line of fixed bearings in a segment, each fixed line is given the full segment force (conservative). Flagged as a warning on the Summary tab (`checks`, segment block, only in Zone 1) and in the Seismic tab note.
- **Display (§6):** Seismic tab, design-force table: new column "N for long. (kip)" in Zone 1 ("segment total" at fixed lines); the note states the 3.10.9.2 rule and the multiple-fixed-lines check. Methods and Manual text updated.
- **Check case:** the reviewer's variant (skew 30°, exposure B, one-way traffic, CE R = 1500 ft at 50 mph; Zone 1 site with the 22 S_a values, site class D, A_s = 0.08 ≥ 0.05 so cf = 0.25; γEQ = 0.5). One segment, Abut. 1 – Pier 1 (fixed) – Pier 2 – Abut. 2 (expansion, elastomeric).
  - N per line (DC + DW / LL): Abut. 1 336.7 / 300.7; Pier 1 1239.3 / 586.1; Pier 2 1239.8 / 586.1; Abut. 2 337.0 / 300.7 kip.
  - ΣN_DC+DW = 3152.8 kip; 0.5 × ΣLL = 0.5 × 1773.6 = 886.8 kip; N_seg = 4039.6 kip.
  - **Pier 1 longitudinal connection force: before 0.25 × (1239.3 + 0.5 × 586.1) = 383.1 kip; after 0.25 × 4039.6 = 1009.9 kip.** Transverse 383.1 kip unchanged; Pier 2 and abutments unchanged (383.2, 121.8 kip).
  - Pier 1, Extreme Event I: V_l at the top of footing max 412.0 → 954.8 kip; M_l top of footing 7820.5 → 18125.7 kip-ft; M_l bottom of footing 9468.3 → 21944.9 kip-ft.
- **How verified:** headless main vs branch, every combination value of every unit: default project (no site) identical; reviewer variant: only Pier 1 Extreme Event I values change (112 values). Variant with Pier 2 also fixed: both piers 1009.9 kip, Summary warning and Seismic tab note shown. Receivers: abutment calculator, Spread Footing and Pile Designer pulled SubLoads' hand-offs with no page errors; only the EEI foundation cases differ from main. `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl` (all pass), `engine/run.mjs handoffs` (10 / 10); 0 console errors on every tab.
- **Hand-offs changed (§7):** foundationLoads Extreme Event I cases of a unit with a fixed bearing line in Zone 1; abutmentLoads `eq` of a longitudinally fixed abutment in Zone 1.
- **Saved data:** no key or format change (§5).
- **Other copies:** `abutment_calculator.html` has its own seismic connection force (AUDIT row "Earth-retaining / abutment"); not changed here (one tool per PR).

## 2026-11-07 — PR: claude/subloads-dry-case (PR #1117: https://github.com/mlococo88/All-Structural/pull/1117) (DRY) — a no-water (dry / low-water) case alongside the design flood, with dry soil weight; each effect takes whichever governs (review H3; §4 result change)
- **Why:** in-depth code review of 2026-11-07, finding H3.
- **Problem:** with water on, every Strength, Service and Extreme Event I combination always included the design flood WA (alternative with no zero option: `alt(p4.WAd)`), with its buoyancy, and the soil over the footing was always taken buoyant below the design flood level (`earthPier`). Buoyancy and the lighter soil relieve axial compression, so the maximum footing / pile compression was too low (**unconservative**, −9.9 % in the check case). The code leaves the design water levels for each limit state to the Owner and requires the extreme force effect.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 3.7.1 (design water levels as specified or approved by the Owner) and Art. 3.4.1 (the extreme force effect; loads that reduce the effect left out where that governs).
- **Decision (pending engineer review):** the dry / low-water case is taken as **no water at all** (no stream pressure, no buoyancy, soil at its dry unit weight), and every combination takes the conservative envelope of the design flood and no water, per effect. A low water level between the two is bounded by these two cases for buoyancy and soil weight; its stream pressure is below the design-flood value. In Extreme Event II the vehicle collision is also checked with no water; the check flood, ice and vessel collision keep the water.
- **Where / code:**
  - `earthPier(k)` (anchor `items.push({ cls: 'EV', nm: 'Soil over the footing'`): each EV item also gets `Wdry` (γ_s, no buoyancy) when part of the soil is buoyant (`sub > 0`); the return adds `gEff` then. Unchanged when no soil is below the flood level.
  - `earthLoads(k)`: the loop that builds `vec` is now `put(it, cls, W)`; Before: `E.items.forEach(it => { const v = vec[it.cls] … it.W … })`. After: `E.items.forEach(it => { put(it, it.cls, it.W); if (it.Wdry != null && E.sub > 0) put(it, 'EVdry', it.Wdry); });` (same arithmetic).
  - New `waterPair(EVw, EVd, g, n)` before `function comboComps`: the EV vectors scaled by γEV,max and γEV,min, named "EV buoyant" / "EV dry".
  - `comboComps(k, c)`:
    - Before: `perm(ev('EV'), (svc || ee) ? [1, 1] : EV, 'EV');` … `else alt(p4.WAd, 'WA (design flood)');`
    - After (only for a pier with water on, `wet`): EV is not a separate `perm`; instead one `alt` "WA + EV: design flood or no water" over {WA_d,i + γ·EV_buoyant} ∪ {γ·EV_dry}, γ ∈ {γmax, γmin}. Extreme Event II: {each existing extreme-event candidate + γ·EV_buoyant} ∪ {CT_j + γ·EV_dry}. Units without water: unchanged code path.
    - Equivalence: for one water case, `alt` over {WA_i + γmax·EV, WA_i + γmin·EV} picks, at each effect, the same γ as `perm` (by the sign of EV) and the same WA as the old `alt`, in both the envelope and the concurrent (`comboEval(…, s)`) evaluation; the report's worked combination (`slrCombo…`) and the hand-off use the same components. Verified: the design-flood-only results are reproduced where the flood governs (e.g. P_min below).
- **Display (§6):** Earth loads tab (piers): the buoyant γ_eff worked out, EV buoyant and EV dry, and the rule. Water tab note: the no-water case and that each effect takes the governing case. Report: new unfactored family "Vertical earth load EV, dry soil (no-water case)"; the combination's "used" text names the case ("no water (dry / low water), 1.35 EV dry" or "design flood, flow as entered, 1.00 EV buoyant (EV min)").
- **Check case:** default project, Pier 1 with water: design flood WSE 110.0, 8 ft/s; check flood 112.0, 10 ft/s; no scour entry; angle 0. Strength I, axial at the bottom of footing.
  - Buoyancy (WA_d axial) = −171.15 kip. EV buoyant = 119.33 kip; EV dry = 0.120 kcf × the same soil volume = 248.60 kip.
  - Before: P_max = 3148.5 kip (design flood: −171.15 + 1.35 × 119.33 = −10.06 kip from water + EV).
  - After: P_max = max(design flood, no water) = 3148.5 + 171.15 + 1.35 × (248.60 − 119.33) = 3148.5 + 171.15 + 174.51 = **3494.2 kip** (the no-water case; equals the same bridge without water). P_min 1475.6 kip unchanged (design flood with EV min 1.00 governs).
  - Service I P_max 2248.0 → 2548.5 kip; Extreme Event I P_max 1753.5 → 2053.9 kip (γEQ = 0).
  - With Pier 1 vehicle collision on as well: Extreme Event II P_max 2000.8 → 2301.2 kip (CT with no water).
- **How verified:** headless main vs branch, every combination value of every unit: default project and the reviewer's variant (no water) identical; water variant: only Pier 1 values change (192 values; StrI, StrIII, StrV, SerI, SerIV, EEI), + EEII with CT on. Receivers: abutment calculator, Spread Footing and Pile Designer pulled SubLoads' hand-offs with no page errors (foundationLoads: 38 cases instead of 37 — one more distinct concurrent set). `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl` (ALL PASS: the default project's model is identical), `engine/run.mjs handoffs` (10 / 10); 0 console errors on every tab.
- **Hand-offs changed (§7):** foundationLoads cases of piers with water on (Strength, Service, Extreme Event I and II).
- **Saved data:** no key or format change (§5); nothing is saved for the new case.
- **Other copies:** none. **Open items:** an Owner-specified low-water level with its own stream pressure is not offered (the envelope above bounds it for buoyancy and soil weight).

## 2026-11-07 — PR: claude/subloads-seismic-skew (PR #1123: https://github.com/mlococo88/All-Structural/pull/1123) (GEQ, SMA, CSH, SKC) — γEQ default 0.5 for new projects; seismic analysis-method flags; Zones 3/4 column shear labelled with the R = 1 shear; skew correction of bearing LL at the obtuse corner (review M4, M2, M3, M1; §4 result changes for new projects)
- **Why:** in-depth code review of 2026-11-07, findings M1–M4.

### GEQ (M4). γEQ default 0.5 for new projects   [default change, §4]
- **Problem:** `br.gEQ` defaulted to 0 for the AASHTO owner, so a new project silently had no live load in Extreme Event I (axial and the Zone 1 connection N low).
- **Provision:** AASHTO LRFD 10th Ed. (2024) Art. 3.4.1 (γEQ project-specific) and C3.4.1 (0.5 reasonable for a wide range of ADTT). MassDOT Bridge Manual 3.4.3.3: γEQ = 0 (unchanged: `gEQv()` returns 0 for MassDOT).
- **Code:** Phase 5 `defP` override, anchor `opClass: 'other', gEQ:`. Before `gEQ: 0`, after `gEQ: 0.5`. Migration (new wrapper of `migEHEQ`, before the `eqSa` one): `if (j.br.gEQ === undefined) j.br.gEQ = 0;` — a save without the field keeps the old default; saves with a value keep it. Field tooltip (3.4.1, C3.4.1, MassDOT 0). Summary note (Seismic, `info`) when the AASHTO owner has γEQ = 0 and a site is entered.
- **Check case:** default project (new), Pier 1, Extreme Event I axial at the top of footing: before 1432.8 kip (γEQ = 0), after 1432.8 + 0.5 × 494.6 = **1680.1 kip**. An old save (no `gEQ`, no `skCorr`) opens with γEQ = 0: every combination value identical to main (5,849 values).

### SMA (M2). Summary flags for the seismic analysis method   [check added; no result change]
- **Provision:** AASHTO LRFD 10th Ed. Table 4.7.4.3.1-1 (minimum analysis by zone, regularity, operational category) and Table 4.7.4.3.1-2 (regular bridge: 2–6 spans; subtended angle ≤ 90°; span length ratio ≤ 3, 2, 2, 1.5, 1.5; bent/pier stiffness ratio —, 4, 4, 3, 2 for 2…6 spans).
- **Code:** new `seisMethod(G, UG, S0)` and a `checks` wrapper before `function supportLength`. Zone ≥ 2, multispan: regular / irregular (span ratio of adjacent spans; longitudinal pier stiffness 3EI/h³ of adjacent piers from `unitLongK`, abutments excluded; subtended angle L/R_c when a curve radius is entered), required method from Table 4.7.4.3.1-1; `pass` when SM/UL suffices (the app uses the uniform load method), else `warn` naming SM / MM / TH. Critical bridges in Zones 3/4: an extra `warn` (time-history / multimode, plastic hinging not computed).
- **Decision (pending engineer review):** the stiffness ratio uses the longitudinal pier stiffness only (the transverse stiffness of a bent needs the unit frame model, which the input checks do not run).
- **Check case:** default bridge, Zone 4 site (the S_a of the check variant ×2), Critical: "regular bridge, Critical, Zone 4: minimum TH … a time-history analysis is required" + the critical-bridge warning. Ordinary, Zone 1: no flag.

### CSH (M3). Zones 3/4 column shear labelled; R = 1 shear shown   [display only]
- **Provision:** AASHTO LRFD 10th Ed. Art. 3.10.9.4.2, 3.10.9.4.3 (plastic hinging forces; column shear).
- **Code:** `phase5`: in Zones 3/4 (piers) `out.EQ1` = the 100/30 cases with `eqLoads(G, k, SM, () => 1)` (R = 1). `eqHtml`: effects note "not capacity design" and a new card "Column shear in Zones 3 and 4: not capacity design" (design elastic/R and elastic R = 1, largest magnitude of the 100/30 cases, per column / pile / wall V). The combinations still use elastic/R (no result change).
- **Check case:** Zone 4 variant, Critical (R = 1.5 multi-column bent), Pier 1 Column 1 V_t base: elastic/R 339.2 kip, R = 1 508.8 kip (= 1.5 × 339.2).

### SKC (M1). Skew correction of the bearing live load at the obtuse corner   [§4 result change, new projects]
- **Problem:** the line model with lever-rule distribution ignored skew; the obtuse-corner girder reactions were low (≈ 5 % at 15°, 11 % at 30° on the default girders).
- **Provision:** AASHTO LRFD 10th Ed. Art. 4.6.2.2.3c, Table 4.6.2.2.3c-1, concrete deck on steel or concrete beams (cross-sections (a), (e), (k)): f = 1.0 + 0.20 (12.0 L t_s³ / K_g)^0.3 tan θ; range of applicability 0 ≤ θ ≤ 60°, 3.5 ≤ S ≤ 16.0 ft, 20 ≤ L ≤ 240 ft, N_b ≥ 4 (verified against the printed table). K_g = n(I + A e_g²), Eq. 4.6.2.2.1-1; E_c of the deck for n by Eq. 5.4.2.4-1 (K_1 = 1, w_c of the Summary tab).
- **Code:** `unitRes`: after `llUnit`, `out.LL.skew = skewCorrLL(G, k, out.UM, out.LL)`. New `skewInfo`, `skewKgEst`, `skewCorrLL`, `skewCardHtml`. For each bearing row of a skewed support, the **maximum** LL + IM of the bearing defs (`d.brg`, not `d.lat`) of the exterior and first interior girders on both sides (`[0, 1, nb−2, nb−1]`; all girders if N_b < 4) is multiplied by f (`best[q].max.v` and its own concurrent value `conc[q]`; the line-model value kept as `v0`). L = the longer adjacent span (a joint row: its own span). Minimum (uplift) values, reaction totals, cap, columns and foundations are unchanged (the correction redistributes girder shear). Outside the range: applied as computed, with a Summary warning and a note on the Live load tab.
- **Inputs:** Bridge tab, Live load: "Skew correction of bearing LL (4.6.2.2.3c)" (`br.skCorr`, new projects 'yes') and "Girder K_g" (`br.skKg`, blank = estimated from the steel girder shape d, b_f, t_f, t_w, haunch, t_s of the Bridge tab). Migration: a save without `skCorr` opens with `'no'` and `skOld = 1` → Summary warning "not applied (the project was saved before the correction existed)".
- **Decisions (pending engineer review):** (1) applied at both sides of every support line (the obtuse corner of one adjacent span is at each side of a pier; at an abutment this is conservative on the acute side); (2) exterior + first interior girders only (beams acting as a unit); (3) K_g estimated from the girder shape with n = E_s/E_c(Eq. 5.4.2.4-1) when not entered.
- **Display (§6):** Live load tab card "Skew correction at the obtuse corner" with the equation, substitution and K_g estimate; report LL topic step "f_skew" (Table 4.6.2.2.3c-1).
- **Check case:** default girders: d = 63, b_f = 16, t_f = 1.25, t_w = 0.5625, haunch 2, t_s = 8 in; I = 48,516 in⁴, A = 74.03 in², e_g = 31.5 + 2 + 4 = 37.5 in; E_c = 120,000 × 0.150² × 4^0.33 = 4,266 ksi, n = 6.80, K_g = 6.80 × (48,516 + 74.03 × 37.5²) = 1,037,464 in⁴. Pier 1, L = 140 ft: (12 × 140 × 512 / 1,037,464)^0.3 = 0.945.
  - θ = 15° (default): f = 1 + 0.20 × 0.945 × 0.268 = **1.051**. G1 bearing LL+IM 181.46 → 190.65 kip; G2 219.17 → 230.28 kip; G3 unchanged 208.87 kip. G1 Strength I max: 1.25(211) + 1.5(29.2) + 1.75 × 181.5 = 625.1 → 1.75 × 190.65 → **641.2 kip**.
  - θ = 30°: f = 1 + 0.20 × 0.945 × 0.577 = **1.109**; G1 181.46 → 201.26 kip.
- **How verified (all four):** headless main vs branch: default (new) project: changes only in Extreme Event I (γEQ) and in the max of bearings G1, G2, G4, G5 (each unit's Str I / Str V / Svc I / EE I / EE II and the abutment payload's `LL.envelopeMax`); old save (fields removed, opened by `openProject`): identical to main; Zone 4 / Critical variant: flags and the R = 1 card as above. Receivers: abutment calculator, Spread Footing, Pile Designer pulled SubLoads' hand-offs with no page errors (foundationLoads: the EEI cases change; 42 cases instead of 37 as the LL adds concurrent sets). `check-syntax`, `phone-layout --tool bsl` (pass), `engine/run.mjs handoffs` (10 / 10); `project-library --tool bsl`: library / undo checks pass; its "identical to main" checks fail by design (γEQ and skew on the default project; an old autosave differs only in the new Summary flags). 0 console errors on every tab.
- **Hand-offs changed (§7):** foundationLoads Extreme Event I (γEQ); abutmentLoads per-bearing `LL.envelopeMax` (skew), for new projects.
- **Saved data (§5):** new fields `br.skCorr`, `br.skKg`, `br.skOld`; old saves migrated as above (γEQ and the skew correction keep their old behaviour). No key renamed.

## 2026-11-07 — PR: claude/subloads-review-low (PR #1127: https://github.com/mlococo88/All-Structural/pull/1127) (VW4, L01, WZ, CIT, EC10, CHK) — review LOW items L1–L5, L7 (§4 result changes: E_c (L5) on every project; Z (L3) only where Z > 33 ft; L1 opt-in)
- **Why:** in-depth code review of 2026-11-07, LOW findings L1–L5 and L7 (L6 was fixed with H1, KZG).

### VW4 (L1). Service IV vertical wind: option 0.010 ksf; default kept 0.020 ksf
- **Provision:** AASHTO LRFD 10th Ed. Art. 3.8.2 (vertical wind 0.020 ksf with Strength III, 0.010 ksf with Service IV).
- **Code:** new `vwP(key)` before `const LS =`; both vertical-wind sites (`phase3`, abutment export `wsLc`): Before `Fup: 0.020 * G.Wd`, after `Fup: vwP(key) * G.Wd`. `vwP` = 0.010 only for Service IV with `br.vwSIV === 'code'`, else 0.020. Bridge tab field "Vertical wind, Service IV (3.8.2)": blank = 0.020 ksf (as before), `code` = 0.010 ksf.
- **Decision (pending engineer review):** the default stays 0.020 ksf (conservative; the code value is less conservative); the option is labelled.
- **Check case:** default project, Pier 1, Service IV axial at the top of footing, min: 1321.57 kip (default, unchanged) → 1377.20 kip with the option (uplift F = 0.010 × 41.5 ft deck instead of 0.020).

### L01 (L2). 0.30 klf Strength III minimum labelled as earlier edition / agency practice   [wording only]
- Wind tab note, report note, Manual, Methods, PENDING/decision lists: "a requirement of earlier editions kept as agency practice (not in the 10th Ed.; conservative)". The value and its use are unchanged.

### WZ (L3). Structure height Z per 3.8.1.2.1   [§4; no change while Z ≤ 33 ft]
- **Provision:** AASHTO LRFD 10th Ed. Art. 3.8.1.2.1: for superstructures, the average height of the top of the superstructure above the surrounding ground or water; for substructures not above the superstructure, the superstructure's height (unless the Owner approves otherwise); Z ≥ 33 ft in K_z.
- **Code:** new `wsZ(G)` = average over the supports of (deckZ + solid barrier − ground of the unit). `windSuper`: Before `const Z = Math.max(...G.sup.map((S, k) => S.deckZ + bar - D / 2 - nz(P.units[k].ground)));` (largest height of the exposed depth's centroid); after `const Z = wsZ(G);`. `subWindPts`: Before `Kz(z - g, ex)` (each component's own height); after `Kz(Zs, ex)` with `Zs = wsZ(G)`.
- **Decision (pending engineer review):** the average is taken over the support locations (the commentary also allows the largest value per span for valley crossings).
- **Check case:** default project: Z 21.81 → 21.17 ft, both < 33 ft → K_z unchanged, no wind result change. Variant with every deck elevation +30 ft: Z 51.81 → 51.18 ft; K_z(C) 1.1073 → 1.1043; Strength III P_Z (super) 0.062277 → 0.062110 ksf; substructure P_Z (C_D 1.6): cap 0.07332, columns 0.06932 → all 0.07644 ksf.

### CIT (L4). Citations   [wording only]
- "3.8.1.2.4" (sound barriers) → "3.8.1.2.3b" (wind on substructure) in 7 places (code comments, Wind tab, Bridge tab option, decisions list, references list, report topic). Manual, Combinations: "Strength I, III, IV, V" → "Strength I, III, V … (Strength IV does not apply to substructures, C3.4.1)".

### EC10 (L5). E_c by Eq. 5.4.2.4-1   [§4 result change, all projects]
- **Provision:** AASHTO LRFD 10th Ed. Eq. 5.4.2.4-1, E_c = 120,000 K_1 w_c^2.0 f′c^0.33 (ksi), K_1 = 1.0; w_c of plain normal-weight concrete from Table 3.5.1-1 (0.145 kcf for f′c ≤ 5.0 ksi; 0.140 + 0.001 f′c above).
- **Code:** new `wcEc(fc)` and `EcKsi(fc)` before `const Kz =`. The five sites `57 * Math.sqrt(nz(u.fc) * 1000) * 144` / `57 * Math.sqrt(nz(u.fc || 4) * 1000) * 144` / `57 * Math.sqrt((nz(P.br.deckFc) || 4) * 1000) * 144` (unit frame model `Ec`, `unitLongK`, `unitTransK`, deck beam in `distrib`, deck in `seismicModel`) → `EcKsi(nz(u.fc) || 4) * 144` / `EcKsi(nz(P.br.deckFc) || 4) * 144`. SKC's K_g estimate (`skewKgEst`) uses the same `EcKsi` (was w_c of the Summary tab, 0.150).
- **Decision (pending engineer review):** w_c for E_c is the Table 3.5.1-1 plain-concrete value, not the Summary tab's reinforced-concrete weight used for DC.
- **Display (§6):** Force distribution tab note: E_c = 120,000 K_1 w_c^2.0 f′c^0.33 with w_c and the value per f′c.
- **Check case:** f′c = 4 ksi: before E = 57,000√4000 psi = 3,605 ksi; after w_c = 0.145, E_c = 120,000 × 0.145² × 4^0.33 = 3,987 ksi (× 1.106). Default project, Pier 1: TU rise forces −36.04, −61.93, +32.91, +65.05 → −35.64, −63.22, +33.41, +65.45 kip; Strength I M_l at the top of footing 2632.6 → 2685.8 kip-ft (+2.0 %; TU and BR shares move with the pier stiffness); Strength III V_t 97.7 → 98.2 kip (transverse distribution). Seismic periods (check variant) T_L 0.642 → 0.616 s. SKC on the default: n 6.80 → 7.27, K_g 1,037,464 → 1,110,247 in⁴, f(15°) 1.0507 → 1.0496.

### CHK (L7). ENGINEER_CHECKS / tools.html
- ENGINEER_CHECKS B4 updated (EE I γEH = 1.00 per the 10th Ed. Table 3.4.1-1, EEP; was "γp 1.50/0.90"); section C SubLoads line: the γSH 0.5 and Service IV items removed; the 2026-11-07 review decisions listed. tools.html mirror updated the same way.
- **SUB-O1 closed:** Service IV = 0.75 × the Strength III speed (Table 3.8.1.1.2-1) with γWS = 1.00 (Table 3.4.1-1) confirmed against the printed 10th Ed. (review §2). No code change.

- **How verified:** headless main vs branch on the default, the check variant, the Zone 4 variant, the +30 ft variant and the Service IV option: every change traced to E_c (all projects), Z (only the +30 ft variant), the Service IV option (only with it set); 0 console errors on every tab. Receivers: abutment calculator, Spread Footing, Pile Designer pulled SubLoads' hand-offs with no page errors (foundationLoads values move with E_c). `check-syntax` (tool and tools.html), `phone-layout --tool bsl`, `engine/run.mjs handoffs` (10 / 10) pass; `project-library --tool bsl`: library / undo checks pass, the "identical to main" checks fail by design (E_c).
- **Hand-offs changed (§7):** foundationLoads and abutmentLoads values (E_c through the stiffness distribution); no format change.
- **Saved data (§5):** new optional field `br.vwSIV` (blank = previous behaviour). No key changed.

## 2026-11-08 — PR: nl-bsl-notes (PR #1173: https://github.com/mlococo88/All-Structural/pull/1173) (SLNL-1) — long notes on the output tabs and input panes as a bold lead and a list (display only, no result change)

### SLNL-1. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07, approved for all apps):** "There are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Part 1 of 2: the output tabs and the input panes. The Manual and the Report's own notes follow in SLNL-2.
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a bold one-line lead, then a list with bold lead words. Every sentence, number, citation and link is kept, in the same order; only lead words, list-start capitals and end punctuation are new. New lead words carry no digits.
- **New helper** (after `const esc =`), anchor `/* SLNL (2026-11-08, engineer`:
  ```js
  function slNL(lead, items, o) { o = o || {};
    const li = a => (a || []).filter(Boolean).map(x => '<li>' + (Array.isArray(x) ? (x[0] ? '<b class="slNLk">' + x[0] + '</b> ' : '') + (x[1] || '') + (x[2] && x[2].filter(Boolean).length ? '<ul class="slNLu">' + li(x[2]) + '</ul>' : '') : x) + '</li>').join(''), L = o.ol ? 'ol' : 'ul', t = li(items);
    return (o.act || []).filter(Boolean).map(a => '<div class="slNLa">' + a + '</div>').join('') + (lead ? '<div class="slNLl">' + lead + '</div>' : '') + (t ? '<' + L + ' class="slNLu">' + t + '</' + L + '>' : ''); }
  ```
  A note `<p class="note" …>A. B. C.</p>` becomes `<div class="note slNL" …>${slNL('Lead:', [['Lead words', 'a.'], ['Lead words', 'b.', [sub-items]], null, …])}</div>` (`null` items skipped: conditional facts; a third element gives a nested list). `o.act`: action lines on top, in the warning colour.
- **CSS** (after `.note.pad`), tool-scoped, no new colours (inherits the note colour; the action line uses `--warn`); the tool has no dark theme; print keeps a list item on one page:
  ```css
  .slNL .slNLl { font-weight: 600; color: var(--text); margin: 0 0 1px; }
  .slNL .slNLu { margin: 2px 0 3px; padding-left: 18px; }
  .slNL .slNLu > li { margin: 1px 0; max-width: none; overflow-wrap: anywhere; }
  .slNL .slNLu .slNLu { margin: 1px 0 2px; }
  .slNL .slNLk { font-weight: 600; }
  .slNL .slNLa { color: var(--warn); font-weight: 600; margin: 2px 0 4px; }
  @media print { .slNL .slNLu > li { break-inside: avoid; } }
  ```
- **Report:** no change to the Report code. The tab chapters of the Report are read from the tabs' HTML (`slxWalk`): the lead prints as a note line and each list item as a "• " line (nested items as their own "• " lines).
- **Sign convention:** `SIGNS` (the string) is unchanged; new `SIGNS_NL` (after `const SIGNS =`) is the same text as the lead "Signs:" and six items (Axial / Cap moment / Cap shear / M_t / M_l / Moments of resultants). The notes that showed `${SIGNS}` (Dead load, Live load, Braking, Wind, Water, Ice, Temperature, Seismic, Vessel and Vehicle collision, Earth loads, Combinations) now show `${SIGNS_NL}`; text that followed SIGNS in the same note is a list of its own after it.
- **Notes changed (function, anchor = the old opening text → new lead → item lead words):**
  1. `summaryHtml`, "Height is the column clear height" → Height / Self-weight / DC and DW (the SRX patch that appends "Reactions hand-off …" after "DC and DW are the superstructure reactions summed over the girders (kip, unfactored)." still matches).
  2. `paneRx`, "Unfactored DC1, DC2, and DW per girder" → lead (first sentence) → Live load / Paste (the Excel patch's `.replace('To paste from a spreadsheet, …first cell.'` still matches).
  3. Dead load tab: `${SIGNS} The bent is a 2D frame…` → Signs list + Bent.
  4. Live load tab: `${SIGNS} Lanes are stepped…` → Signs list + "Lane search:" → Lanes / Each lane / Loaded lanes / No IM.
  5. Live load tab, "Truck or tandem and lane parts" → "Per-lane reactions:" → Truck or tandem and lane parts / Two trucks / At an expansion joint.
  6. Live load tab (skew card), "Applied to the maximum bearing LL + IM" → "Where the skew correction applies:" → Applied to / Stiffness / Not applied to / Bearings rows.
  7. Bridge pane (Live load), "IM applies to the truck and tandem only" → "Live load options:" → IM / Pedestrian load / Skew correction (Table 4.6.2.2.3c-1) / K_g blank / Older projects.
  8. Braking tab, "Truck axles 72 kip" → "Braking force BR:" → Loads / Applied / IM; and `${SIGNS} H and V_t + toward the left…` → Signs list + Bearing forces. ("(Force distribution tab)" is still linked by the FD patch.)
  9. Wind tab, "Strength V uses 80 mph" → "Wind speeds, coefficients, and how the wind reaches the units:" → Speeds / K_z and G / Attack angles / Minimum / Z / To the units / Vertical wind; and `${SIGNS} Directions: …` → Signs list + Directions.
  10. Force distribution tab, "Elastomeric bearings: k_b = n G A / h_rt" → "Stiffness of each unit and how the forces are shared:" → Elastomeric bearings / Fixed bearings / Columns, piles, and walls / E (one sub-item per f′c) / Free units / Overturning couples.
  11. Combinations tab, "Load factors: Strength I: …" (2,000 characters) → "Load factors and how each effect is enveloped:" → Load factors (one sub-item per limit state) / Details per limit state (one sub-item per limit state) / Each effect is enveloped on its own / Values in a row / Collision loads; then the Signs list. **MassDOT UF patch** (`comboHtml` wrapper, anchor `// SRXF`): before `h.replace('<p class="note" style="padding:8px 0 0">Load factors: ', '… Load factors: UF (future utility allowance, …); ')`; after `h.replace('<li><b class="slNLk">Load factors:</b> <ul class="slNLu">', '<li><b class="slNLk">Load factors:</b> <ul class="slNLu"><li><b>UF</b> (future utility allowance, MassDOT utilities from GirderDetail) in every limit state: the DC maximum factor where it adds, 0 where it relieves (MassDOT Part I 3.5.5.2, as GirderDetail)</li>')` (the UF line is the first sub-item, where it was).
  12. Combinations tab (concurrent sets), "Every load keeps the same factor" → "Each row is a set that acts together:" → Same factors / (hover hint, still left out of the Report) / Live load.
  13. Temperature tab, "Each continuous segment expands or contracts" → "Temperature movement, bearing forces, and friction:" → Point of no movement / Force at a row / Movements / Friction / Shrinkage and creep (only when entered) / Load factors.
  14. Water tab, "Stream pressure acts from the water surface" → "Water loads WA and the floods:" → Stream pressure / Debris / Lateral pressure / Shielding / Buoyancy / Floods / No-water case / Scour. **Entered-C_D patch** (`waterHtml` wrapper, anchor `if (!w.cd || w.cd === 'auto') return h;`): the replaced text now starts at "acts from the water surface…" (before: "Stream pressure acts from…"; "Stream pressure" is now the bold lead word), both in the search and in the replacement.
  15. Ice tab, "Load cases of 3.9.2.4.1" → "Ice load cases:" → Load cases / Combination / Not included.
  16. Units pane (Water and ice), "Flow direction is along the bearing line" → Flow direction / Blank scour elevations / Ice.
  17. Units pane (Collision), "Vessel: Method I" → Vessel / Vehicle / Angles.
  18. Seismic tab, "W is the superstructure DC + DW" → "Seismic weight and model:" → W / Longitudinally / Transversely.
  19. Seismic tab, design-force note (Zone 1: "Seismic Zone 1: the design forces are the connection forces"; Zones 2–4: "Design forces are the elastic forces divided by R") → "Seismic design forces:" → Seismic Zone 1 / Longitudinally / Elastic forces / Directions, or Design forces / Connection and foundation R (or Unit R) / Plastic hinging forces (or Zone 2) / Directions. The Zone 1 "Check: segment n has m lines of fixed bearings … Confirm the share with the engineer of record." is now an action line on top (`o.act`).
  20. Seismic tab, "Entered on the Bridge tab. S_a between the listed periods" → lead "Entered on the Bridge tab." → Between periods / A_s; and `${SIGNS}${Zones 3 and 4 …}` → Signs list + Zones 3 and 4.
  21. Bridge pane (Seismic), "S_a values from the AASHTO-USGS Seismic Design Ground Motion Database" → lead (with the database link) → Entry / Result (or Incomplete) / Older input (only with AASHTO-2009 input) / γ_EQ.
  22. Earth loads tab (abutment), "γ = … kcf, φ = …°, β = …°. Active pressure" → "Backfill and earth pressures:" → Soil / Active pressure / Stem and footing / Live load surcharge / Seismic / Construction stage / Approach slab (only when on).
  23. Earth loads tab, "Load factors: EH …" → "Load factors:" → EH / EV / ES / LS / Service; then the Signs list.
  24. Bridge pane (Owner), MassDOT note "MassDOT: temperature ranges of 3.1.8.2" → "MassDOT amendments used here:" → Temperature / γ_EQ / Seismic / Scour / Surcharge / Set under each abutment.
  25. Bridge pane (Load factors), "Blank uses the AASHTO value shown." → that lead → Extreme Event I and II / Extreme Event I live load / TU / Strength II / Strength IV / Older overrides (only with saved Strength IV overrides).
- **Not changed:** the Manual and the Report's own notes (SLNL-2); "Worked in:" link lines; the earth-pressure drawing labels; the Earth loads "Soil … deep over the footing" worked line (one worked value with its parenthesised equation, 2 sentences); input-check lines (all under ~300 characters); hand-off payload text (`notes`, `basis`, `signConvention`, `SIGN`).
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none. **Hand-offs:** payloads byte-identical (abutmentLoads, the abutment export, foundationLoads for every unit), apart from the export time stamp.
- **Check case:** default project, Pier 1, Combinations tab: before one 2,082-character paragraph; after the lead "Load factors and how each effect is enveloped:", two lists of 8 limit states each ("Strength I: DC 1.25/0.90, DW 1.50/0.65, LL, BR, CE 1.75" … and the details), three bullets, then the six-item Signs list. Report: the same lines, each "• ".
- **How verified:** headless Chromium, origin/main vs the branch, 8 cases (default; MassDOT + water + ice + seismic Zone 1; all package chapters; two-span wall pier; MassDOT utilities + shrinkage + approach slab + Strength IV overrides + AASHTO-2009 input; Zone 3/4 + unit R + entered C_D + debris; Zone 1 + code Service IV vertical wind; Zone 1 with every bearing line fixed): every unit's `combine()` result, `MODEL`, the abutment hand-off and export, the foundationLoads payload of every unit identical; the digit sequence of every output tab (every unit), every input pane (every unit) and the printed Report text identical, and the Report's KaTeX source identical, in every case except the moved Zone 1 "Check:" line (case 8: identical once that line is set aside). 0 console errors, 0 unresolved / duplicate Report links. Screenshots at 1440 and 390 px. Tests: see the PR.
- **Decision (pending engineer review):** the Zone 1 "Check: … lines of fixed bearings" line moved from mid-note to the top of the note (action items first), so on that note the order of the digits changes.
- **Other copies:** none.

## 2026-11-08 — PR: nl-bsl-notes2 (PR #1179: https://github.com/mlococo88/All-Structural/pull/1179) (SLNL-2) — the Manual, the open-items log and the Report's own notes as a lead and a list (display only, no result change)

### SLNL-2. Manual and Report notes split into a lead line and a list   [display only] [no result change]
- **Request:** as SLNL-1 (#1173), part 2 of 2. Same rule and the same `slNL` helper and CSS. Every sentence, number, citation and link is kept, in the same order; new lead words carry no digits.
- **Manual (`manualHtml` and its phase wrappers):** the card body is now `<div class="card-b man slNL">` so the SLNL list styles apply. A long paragraph becomes `<div class="slNLl">first sentence</div><ul class="slNLu">…</ul>`; a long bullet keeps its bold lead and first sentence and gets a nested `<ul class="slNLu">` of `<li><b class="slNLk">lead words</b> text</li>`. The section heading (h3) stays the heading. Changed (anchor → item lead words):
  1. What this app does, "SubLoads computes the loads" → Stands alone / Phase tabs.
  2. Fixity checks, "The superstructure is split into continuous segments" → Restraint / More than one fixed unit.
  3. Drawings and DXF, "The plan, elevation, and unit drawings are built once" → DXF / Dimensions / Sheets.
  4. Files, "Save (Ctrl+S) keeps the project" → Save / Save as… / Saved projects… / Export JSON / Import JSON / Autosave (no lead line: the h3 "Files").
  5. Dead load (Phase 2), "Superstructure DC1, DC2, and DW act at the bearings" → Substructure self-weight / Soil over footings.
  6. Live load: Per lane → Influence lines / Vehicles / Interior supports / IM; Across the bridge → In each lane / Deck to girders; Search → Lanes combined / Shown; Bent → Bearing loads / Hammerheads, wall piers, and abutments.
  7. Phase 3: Braking (3.6.4) → Lanes / Applied; Wind (3.8) → Superstructure wind / Substructure wind / Wind on live load / Vertical wind; Distribution → Transverse forces / Couples / Bents.
  8. Phase 4: Temperature (3.12.2) → Rise and fall / Movement / Friction / Load factors; Water (3.7) → Buoyancy / Stream pressure / Debris / Floods; Ice (3.9.2) → Cases.
  9. Seismic: Ground motion → Site class / S_a / S_D1 / Zone / Earth pressure / Older projects; Analysis → Longitudinally / Transversely; Design forces → Zone 1 / Zones 2 to 4 / At piers / Directions / Not included.
  10. Collision: Vessel (3.14, Method I) → Ship / Barge / Or (enter the force) / Applied / Method II.
  11. Phase 7: Export DXF → File / Model space / Sheets / Load summary / Offline; Verification, "Checked against FHWA's" → FHWA example / Live load / Independent checks / Report.
  12. Abutment export, "Export abutments writes one JSON file" → Load cases / A calculatorInput block / Signs / Earth pressure.
  13. Earth loads: Abutments → Stem and footing / Surcharges / Extreme Event I / Construction / Same equations; Approach slab → Live load / Where.
  14. Pedestrian load, "Sidewalks are entered by width" → Pressure / To the girders / Lane search.
  15. Owner requirements: MassDOT → Temperature / γ_EQ / Seismic / Scour / Surcharge / Abutment inputs / Not used; Zone 1 connection force → Longitudinally / Single-span bridges; Bearings → Friction / Pinned column base.
  16. Reactions from Excel, "On the Reactions tab, Download Excel template" → Fill / Matching / Library.
- **Open items log:** the `PENDING` entry `['Seismic', 'Capacity design with plastic hinging forces (3.10.9.4.3) is not computed. …']` keeps its text (`p[1]`, read by `pendingMd` "Download the log" and by the `PENDING.findIndex` patches) byte-identical and gains a display-only third element `[lead, items]` (Foundations and bearings / Unit R / Column shear / Hammerhead and wall pier). `pendingHtml`: before `PENDING.forEach(([a, t]) => (g[a] = g[a] || []).push(t));`, after `PENDING.forEach(([a, t, nl]) => (g[a] = g[a] || []).push(nl ? slNL(nl[0], nl[1]) : t));`.
- **Report helper** (after `function slNL(`), anchor `/* SLNL (Report)`:
  ```js
  function slrNL(lead, items, o) { o = o || {}; const n = t => o.warn ? { type: 'note', warn: true, text: t } : { type: 'note', text: t };
    return [lead ? n(lead) : null, ...(items || []).filter(Boolean).map(x => n('• ' + (Array.isArray(x) ? x[0] + ' ' + x[1] : x)))].filter(Boolean); }
  ```
  `{ type: 'note', text: 'A. B. C.' }` → `...slrNL('A.', [['Lead:', 'b.'], ['Lead:', 'c.']])`. Changed (`slrModel`, `slxAdd`):
  1. §1.1 "Units: kip, ft, kip-ft unless noted." → Values / Input.
  2. Per unit, "Each load at the resultant section, unfactored, with its source." → Several cases / Used by / Worked on (links).
  3. Per unit, "Each limit state is the sum of its loads at the resultant section, with the factors of §1.2 (η = 1.0):" → Permanent loads / LL + IM / Shown already factored / Unfactored loads (links). The list "BR, CE, LS, WS + WL, TU + FR, WA, IC, EQ, CV and CT" now follows "(the governing case of each):" (same words; no digits in either).
  4. Calculation package cover line "n spans (…), m substructure units; units in the calculation package: … Chapters: …" → lead "n spans (…), m substructure units." → Units in the calculation package / Chapters.
- **Not changed:** short Manual items (Checks, Centrifugal force, Combinations, Extreme Event I and II, Support length, Vehicle, Scour, Wind on the substructure, Transverse superstructure loads, Ice / Vessel options, Load diagrams, 3D, Print, Workflow and Conventions items); the §1.2 load-factor note and the cover "Subject:" / "Load factors are those of Tables…" notes (under ~200 characters).
- **Formulas, factors, units, code references:** none changed. **Saved data:** none. **Hand-offs:** unchanged.
- **How verified:** the SLNL-1 harness (8 cases), origin/main (with SLNL-1) vs the branch: results, MODEL, every hand-off payload identical; the digit sequence of every tab (Manual included), every input pane and the printed Report identical; KaTeX source identical; 0 console errors. Screenshots at 1440 and 390 px. Tests: see the PR.
- **Decision (pending engineer review):** in the Manual the section heading (h3) or the item's existing bold lead serves as the bold lead; the first sentence stays as the item's opening line.
- **Decision (pending engineer review), Part B (left summary panel) not added to SubLoads:** the tool is a load generator with no capacity checks (no D/C, PASS/FAIL); its key results are per-unit force tables already summarised on the Combinations tab and in the Report's "Governing design forces"; and the left column is already the input sidebar (360 px), so a further 240–280 px column from 1200 px would leave the force tables about 600 px wide.
- **Other copies:** none.

## 2026-11-08 — PR: claude/sf-rename-bsl (PR #1238: https://github.com/mlococo88/All-Structural/pull/1238) (SFNM-B) — Spread Footing shown as "Shallow Foundation Design"   [display only]
- **Why:** Spread Footing's displayed name is now "Shallow Foundation Design" (engineer request 2026-11-08; #1236). Its file name and hand-off receiver are unchanged.
- **Before → after** (anchor = the "after" text):
  - Foundation-loads dialog: `<p>Combined loads … per limit state, for Pile Designer and Spread Footing (channel foundationLoads).</p>` → `… for Pile Designer and Shallow Foundation Design (channel foundationLoads).</p>`.
  - Flash after sending: `Open Pile Designer or Spread Footing and pull them.` → `Open Pile Designer or Shallow Foundation Design and pull them.`
  - `#btn-fdx` tooltip: `… for Pile Designer and Spread Footing; or export …` → `… for Pile Designer and Shallow Foundation Design; or export …`.
  - Project tab group heading: `G('To Pile Designer and Spread Footing', …` → `G('To Pile Designer and Shallow Foundation Design', …`.
- **Left unchanged:** the footing option "Spread footing or pile cap" (a foundation type, not the app); code comments. No payload text changed.
- **Formulas, factors, units, code references:** none (§4). **Saved data / hand-off format:** none (§5).
- **Check case:** Project tab → the group reads "To Pile Designer and Shallow Foundation Design". Results are unchanged.
- **How verified:** check-syntax; `node tests/engine/run.mjs handoffs` (10 / 10); page opened, 0 console errors.
- **Other copies:** none.

## 2026-11-09 — PR: claude/geomxfer-subloads (GXF-3) — Pull bridge geometry from the Steel Bridge app (superGeometry); project picker for the geometry and reactions pulls   [results change only when the user applies a pulled geometry; saved data: new optional fields]
- **Why:** engineer decisions 2026-11-09: new channel `superGeometry` (Steel Bridge app → Substructure Loading) with a side-by-side review;
  "All hand-offs should be per project" (Pull asks which project). Spec: HANDOFF.md §4.14, §5.1, §4.4 (per-project copies).
- **Where:**
  - `<script src="shared/handoff-store.js">` after `shared/github-sync.js` (anchor `GXF (2026-11-09): per-project hand-off copies`).
  - New IIFE `patchGeoHandoff` before the foundation-loads hand-off (anchor `(function patchGeoHandoff() {`): `window.SubLoadsPicker`
    (`open`, `newer`) and `window.SubLoadsGeoHandoff` (`pull`, `openGeo`, `plan`, `applyGeo`, `check`). Wrappers: `paneBridge` (buttons
    "Pull geometry from Steel Bridge Design", "Import hand-off (JSON)", the new-data marker and the source line, after the note "One span
    per row …"), `buildSide` (marker on the Bridge tab), `basisExtra` (report row "Bridge geometry").
  - Reactions module (`patchRxHandoff`): `pull()` (anchor `GXF (2026-11-09): first ask which project`) opens the picker with
    channel `superReactions`, producers `psbeam`, `mct`, `girderdetail`, `steelbridge`, the legacy keys it read before, ST-Girder copies
    skipped (as before), then `openDialog(list, via, errs, pid)` with that project's copies; `openDialog` takes the new 4th argument `pid`;
    `applyDialog` records `rec.pid` (optional) when a project was picked; `newOK` (the Reactions tab marker): per pulled project when the
    last record has a `pid`, else the channel marker as before. Without `shared/handoff-store.js` the pull works as before.
- **Mapping (on Apply only):** `P.br.spans` ← spans; `skews[k]` ← −skew (default "Convert": the app's + = right end ahead, SubLoads + = left
  end ahead; "As sent" keeps the sign); `joint[k]` ← "joint" for a pier with an expansion joint, else "cont"; `bays`, `ohL`, `ohR`; `barL`,
  `barR` ← the edges' traffic-face width; `barH` only when a height is sent (the app sends none: kept); `ts`, `haunch`; `d` ← the largest
  total depth (default) or the depth at a support, the deepest in a span, or an entered value; `bf`, `tf`, `tw` ← the largest. Then
  `syncSupports()` (unchanged): units kept by position, new piers copy the first pier's unit, removed piers are listed in the review.
  Not changed: elevations, bearing fixity, unit inputs, reactions (the review warns when they do not match the incoming spans / girders),
  `wc`, the wind and live-load settings.
- **"Also update the live-load distribution girder data" (off by default):** the skew correction of the bearing live load (Table
  4.6.2.2.3c-1) estimates K_g from `d`, `bf`, `tf`, `tw`, `haunch`, `ts` when `br.skKg` is blank (`skewKgEst`). Off: `br.skKg` = the K_g in
  use before the pull (exact value), so that correction does not change with the section. On: `br.skKg` is not touched.
- **Results (CLAUDE.md §4):** no formula, factor, unit or code reference changed. Opening a project computes exactly as before (nothing is
  applied on load; a project without `P.geoSrc` / `rxSrc[].pid` reads and computes as before). The inputs change only on Apply.
- **Worked example (default Steel Bridge app project → a new SubLoads project, renamed "New steel bridge"):**

  | Input (Bridge tab) | Before (SubLoads default) | After pull |
  |---|---|---|
  | Spans (ft) | 110, 140, 110 | 110, 140, 110 |
  | Skews (deg), 4 supports | 15, 15, 15, 15 | 0, 0, 0, 0 (−0 → 0) |
  | Superstructure at piers | Continuous, Continuous | Continuous, Continuous |
  | Girder spacings (ft) | 9.5 × 4 | 9.5 × 4 |
  | Overhangs L / R (ft) | 3.25 / 3.25 | 3.25 / 3.25 |
  | Barrier widths L / R (ft) | 1.5 / 1.5 | 1.5 / 1.5 (barrier face) |
  | Barrier height (in) | 42 | 42 (not sent: kept) |
  | Deck / haunch (in) | 8 / 2 | 8 / 2 |
  | Girder depth d (in) | 63.000 | 63.500 = 60 + 1.5 + 2 (pier region, the largest; supports 61.875 / 63.5 / 63.5 / 61.875) |
  | Flange width / thickness (in) | 16.000 / 1.250 | 18.000 / 2.000 (pier region bottom flange 18 × 2) |
  | Web thickness (in) | 0.5625 | 0.5625 |
  | Units | Abut. 1, Pier 1, Pier 2, Abut. 2 | the same (kept) |
  | br.skKg (in⁴) | blank (estimated) | the K_g estimated before the pull, kept (box off) |

  Depth to the bearing seat d_sup = (t_s + haunch + d)/12 = (8 + 2 + 63)/12 = 6.0833 ft before, (8 + 2 + 63.5)/12 = 6.1250 ft after,
  so every bearing seat is 0.0417 ft (0.5 in) lower; the skews 15° → 0 move the bearing lines square. These follow from the inputs
  (as if typed on the Bridge tab).
- **Saved data (CLAUDE.md §5):** new optional fields `P.geoSrc` and `P.rxSrc[].pid`; `br.skKg` may be filled by Apply (an existing input).
  No key or format changed. Keys read: the new per-project copies (§5.1), `bridgeSuite.v1.superGeometry`, `.by.steelbridge`; written:
  `bridgeSuite.v1.superGeometry.adopted.subloads`.
- **Decisions (pending engineer review):**
  1. Skew sign converted by default (the app's convention from `engine/framing.js` `xb = sup + (y_i − y_c)·tan θ`, y from G1 left to right;
     SubLoads `x = X + y·tan θ` with y + left). "As sent" offered in the dialog.
  2. Preselection by project name only (SubLoads has no Bridge ID).
  3. The "live-load distribution girder data" box is read as the K_g of SubLoads' skew correction (its only live-load use of the girder
     section); off pins the K_g in use.
  4. A pulled span count resizes the units and the reactions with SubLoads' existing rule (by position); the review lists removed units
     and warns about the reactions.
  5. The new-data marker reads this browser's copies only (no GitHub request on every redraw); the picker reads GitHub.
- **How verified:** `node tests/smoke/geometry-handoff.mjs` (send from the app, then in SubLoads with two projects and a no-project copy:
  marker, picker order and summaries, no preselection for another name, preselection by name, review rows, depth override, Apply,
  `P.br` and `P.geoSrc`, saved; the reactions pull's picker and `rxSrc.pid`; a 2-span project removes Pier 2 and warns about the
  reactions; 0 console errors); `node tests/smoke/phone-layout.mjs --tool bsl`; `node tests/smoke/project-library.mjs --tool bsl`;
  `node tests/check-syntax.mjs`; `node tests/engine/run.mjs`.
- **Other copies:** none (the BridgeXfer block is unchanged).

## 2026-11-10 — PR: asm-notes-bsl (PR #1309: https://github.com/mlococo88/All-Structural/pull/1309) (SLASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every "Decision (pending engineer review)" and every engineer's decision / definition in this log (#20 to #1265), and the bodies of the PRs it links, checked against the tool's notes and the code. The table is in the PR. Items already stated were left as they are. The Report's calculation package (§10 onward) reproduces the tab cards, so a note added to a tab card is also in the Report.
- **Where (anchor = the text before the change):**
  1. `paneProject` design-basis note. Before: `Loads follow Section 3. Owner amendments (MassDOT, RIDOT, CTDOT) will be selectable where they change a load, as each load tab is added.` After: `Loads follow Section 3. Owner amendments: MassDOT is selectable on the Bridge tab (Owner requirements) and changes the items listed in the Manual; RIDOT and CTDOT amendments are not included.` (**stale wording corrected**: the MassDOT option exists, `isMass()`.)
  2. Bridge tab, Seismic section, S_a note (`slNL('S<sub>a</sub> values from the AASHTO-USGS …'`), item γEQ. Before: `['γ<sub>EQ</sub>', 'is 0.0 unless the owner sets it (3.4.1).']` After: `['γ<sub>EQ</sub>', 'on live load is project-specific (3.4.1); C3.4.1 notes 0.5 as reasonable for a wide range of ADTT, and new projects start at 0.5 (a project saved before the field existed keeps 0). With MassDOT it is 0 whatever is entered (Bridge Manual 3.4.3.3).']` (**wrong wording corrected**: `defP` gives `gEQ: 0.5` since GEQ #1123; `migEHEQ` sets 0 when the field is missing; `gEQv()` returns 0 for MassDOT.)
  3. `skewCardHtml` (Live load tab card "Skew correction at the obtuse corner", Report §x.10 of each unit's tab chapters), after the item `['Applied to', …]`: + `['Girders:', 'the exterior and first interior girders only, as the girders are taken to be well connected and to act as a unit (4.6.2.2.3c);'], ['Both sides:', 'both edges of the bridge are corrected at every support line, since the obtuse corner of one of the adjacent spans is at each edge of a pier; at an abutment the girders at the acute corner are corrected as well (conservative);'], ['Minimum:', 'the bearing minimum (uplift) live load is not corrected (C4.6.2.2.3c: a separate uplift check may be warranted for large skews and short exterior spans);']` (SKC decisions 1, 2; `skewCorrLL`: `js = [0, 1, nb − 2, nb − 1]`, only `best[q].max` is scaled).
  4. `waterHtml` note (Water and scour tab, Report §x.23): item `No-water case:` + `, while the check flood, ice and vessel collision keep the water.` (was `… also checked with no water.`), and a new item `['Low water:', 'a water level between the design flood and no water is not entered separately: for buoyancy and soil weight it lies between these two cases, and its stream pressure is below the design-flood value (the design water levels are the Owner\'s, 3.7.1).']` (DRY decision; AASHTO LRFD 10th Ed. Art. 3.7.1, 3.4.1).
  5. Force distribution tab E_c note (Report §14.1). Before: `w<sub>c</sub> of plain normal-weight concrete from Table 3.5.1-1):` After: `w<sub>c</sub> of plain normal-weight concrete from Table 3.5.1-1, not the reinforced-concrete unit weight used for the dead load):` (EC10 decision; `wcEc`).
  6. `checks` wrapper of `seisMethod` (Summary input checks, Report §9.1 and §11.2; Zone 2 to 4, 2 or more spans): + `${M.kr != null ? ' The pier stiffness ratio uses the longitudinal pier stiffness (3EI/h³) only; the transverse stiffness of a bent is not part of this check.' : ''}` after `Use these seismic results as preliminary.'}` (SMA decision; Table 4.7.4.3.1-2).
  7. `slrModel` §1.2 Load factors note: + ` γ_EQ (live load in Extreme Event I) is project-specific (Art. 3.4.1; C3.4.1 notes 0.5 as reasonable for a wide range of ADTT): the Bridge tab value, or 0 with MassDOT (Bridge Manual 3.4.3.3).` after `Earth-load factors as on the Earth loads tab.`
  8. `pendingHtml` (Manual, open items log) lead. Before: `Items deferred during development, to be addressed after Phase 7.` After: `What this version does not cover or simplifies, by topic.` (the download, `pendingMd`, is unchanged).
  9. `PENDING`, Vessel collision item. Before: `The barge equations match the AASHTO form reproduced in UF/FDOT report 2010/68901; confirm they are unchanged in the 10th Edition.` After: `The barge equations are the AASHTO form reproduced in UF/FDOT report 2010/68901, with the barge width ratio R<sub>B</sub> = B<sub>B</sub>/35; the 10th Ed. (3.14.11, 3.14.12) gives the standard 35 ft hopper barge without R<sub>B</sub>, and the two agree for B<sub>B</sub> = 35 ft (the default).` (checked against the printed 10th Ed., Eqs. 3.14.11-1, -2 and 3.14.12-1.)
- **Formulas, factors, units, code references in calculations, saved data:** none changed (§4, §5).
- **Check case:** default project, Pier 1, Live load tab: the skew card lists Girders / Both sides / Minimum, f = 1.050 as before (θ = 15°, L = 140 ft, K_g = 1,110,247 in⁴). Bridge tab, Seismic: "γEQ on live load is project-specific (3.4.1) … new projects start at 0.5 …"; the field shows 0.5. Report §1.2: the γ_EQ sentence under the table.
- **How verified:** headless main (origin/main 68d4d1f) vs branch on three projects: default; Pier 1 with water (design flood 110.0 at 8 ft/s, check flood 112.0 at 10 ft/s) and vehicle collision, Pier 2 fixed longitudinally, Zone 1 S_a table (site class D); the same with S_a × 15 (Zone 4) and Critical. `unitRes` of every unit identical (JSON); every output tab of every unit, the four input panes, the Summary checks and `SharedReport.text` of the Report: digit sequences identical apart from the added text (article numbers 4.6.2.2.3c, C4.6.2.2.3c, 3.7.1, 3.4.1, C3.4.1, 3.4.3.3, 3.14.11, 3.14.12, 3.5.1-1 (moved), 3EI/h³, 0.5, 0, 35) and the removed "0.0" (γEQ note) and "7" (Phase 7). 0 console errors. `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl`, `geometry-handoff`: pass. Wrapping at 390 px: no sideways scroll.
- **Other copies:** none.
- **Open items (found, not changed; calculation / citation):** (1) the barge bow damage length is cited as Eq. 3.14.9-1 on the Vessel collision tab; in the 10th Ed. that is the ship bow damage length, and a_B is Eq. 3.14.12-1. (2) The barge force carries R_B = B_B/35, which the 10th Ed. does not have (no result difference at the default B_B = 35 ft). (3) Code comments still say "pending engineer review" (SKC comment before `skewInfo`) and "w_c of the Summary tab" (`skewKgEst`); comments only, not shown.

## 2026-11-10 — PR: fix/bsl-barge-vessel-collision (PR #1320: https://github.com/mlococo88/All-Structural/pull/1320) (BVC) — barge collision: a_B cited as Eq. 3.14.12-1; the barge width ratio R_B = B_B/35 removed from a_B and P_B (engineer's decision 2026-11-10, "Fix both"; §4 result change for B_B ≠ 35 ft)
- **Engineer (2026-11-10):** "Fix both": (1) the barge bow damage length was cited as Eq. 3.14.9-1, which in the 10th Ed. is the ship bow damage length; (2) the barge force carried R_B = B_B/35, which the 10th Ed. barge equations do not have. Open items (1) and (2) of SLASM (#1309).
- **Checked first (no width factor found in what the tool applies):** AASHTO LRFD 10th Ed. (2024) Art. 3.14.11 (standard hopper barge 35 ft × 195 ft; Eqs. 3.14.11-1, -2 in a_B only), Art. 3.14.12 (Eq. 3.14.12-1 in KE only), Art. 3.14.9 (Eq. 3.14.9-1 = ship bow damage length a_s), C3.14.11 (Meir-Dornberg basis; a deeper head log may be allowed for by increasing the force in proportion to the head-log height: a head-log, not a width, adjustment) and C3.14.12. Owner rules: MassDOT Bridge Manual (the only owner option in the tool): no vessel-collision provision. CTDOT BDM (0224) and BrSDM r1, 3.14.1: adds the Case A / Case B collision events, no change to the barge equations. RIDOT BDM (2026), 3.8: AASHTO LRFD 3.14 except as modified; refers to the AASHTO Guide Specifications for Vessel Collision for clearances, channel geometry and span layout (see Open items).
- **Where:** `vesselForce(u)`, anchor `const W = nz(c.W), V = nz(c.Vs), CH = nz(c.CH) || 1.05,`.
  - Before: `const W = nz(c.W), V = nz(c.Vs), CH = nz(c.CH) || 1.05, RB = nz(c.BB) / 35, KE = CH * W * V * V / 29.2, aB = (Math.sqrt(1 + KE / 5672) - 1) * 10.2 / RB, F = aB < 0.34 ? 4112 * aB * RB : (1349 + 110 * aB) * RB;`
    `return { F, KE, aB, RB, CH, how: `… a<sub>B</sub> = [(1 + KE/5672)<sup>1/2</sup> − 1](10.2/R<sub>B</sub>) = ${f3(aB)} ft (Eq. 3.14.9-1); R<sub>B</sub> = B<sub>B</sub>/35 = ${f3(RB)}; P<sub>B</sub> = ${aB < 0.34 ? '4112 a<sub>B</sub>R<sub>B</sub>' : '(1349 + 110a<sub>B</sub>)R<sub>B</sub>'} = ${f1(F)} kip (Eq. 3.14.11-${aB < 0.34 ? '1' : '2'})` };`
  - After: `const W = nz(c.W), V = nz(c.Vs), CH = nz(c.CH) || 1.05, KE = CH * W * V * V / 29.2, aB = (Math.sqrt(1 + KE / 5672) - 1) * 10.2, F = aB < 0.34 ? 4112 * aB : 1349 + 110 * aB;`
    `return { F, KE, aB, CH, how: `… a<sub>B</sub> = 10.2[(1 + KE/5672)<sup>1/2</sup> − 1] = 10.2[(1 + ${f0(KE)}/5672)<sup>1/2</sup> − 1] = ${f3(aB)} ft (Eq. 3.14.12-1); P<sub>B</sub> = ${aB < 0.34 ? `4112a<sub>B</sub> = 4112 × ${f3(aB)}` : `1349 + 110a<sub>B</sub> = 1349 + 110 × ${f3(aB)}`} = ${f1(F)} kip (Eq. 3.14.11-${aB < 0.34 ? '1, a<sub>B</sub> < 0.34 ft' : '2, a<sub>B</sub> ≥ 0.34 ft'})` };` (KE part unchanged; a code comment `// BVC (2026-11-10) …` above).
  - Other quantities that used R_B: **a_B** (divided by R_B) and **P_B** (both branches multiplied by R_B); both changed the same way. Nothing else reads `RB` or `u.cv.BB`.
- **Display (§6):**
  - `cvHtml` note (Vessel collision tab and the Report's Vessel collision section of each unit). Before: `The barge equations are those of 3.14.7 to 3.14.11; confirm them against your 10th Edition copy, or enter the design force directly.` After: `Barge: P<sub>B</sub> follows the 10th Ed. barge equations for the standard 35 ft hopper barge, KE (Eq. 3.14.7-1), a<sub>B</sub> (Eq. 3.14.12-1) and P<sub>B</sub> (Eqs. 3.14.11-1, -2), with no barge width ratio; for another barge, or a deeper head log (C3.14.11), enter the design force directly.`
  - Units pane (`paneUnits` wrapper): the input `fld('Barge width B<sub>B</sub>', `${p}.cv.BB`, 'ft')` removed; Collision note + `['Barge:', 'the 10th Ed. standard 35 ft hopper barge (3.14.11, 3.14.12), no width ratio; for another barge, enter the design force.']` after the `Vessel:` item.
  - Manual (Collision, Barge item): `a<sub>B</sub> = 10.2[(1 + KE/5672)<sup>1/2</sup> − 1] (Eq. 3.14.12-1), P<sub>B</sub> = 4112a<sub>B</sub> below a<sub>B</sub> = 0.34 ft and 1349 + 110a<sub>B</sub> above (Eqs. 3.14.11-1, -2): the 10th Ed. standard 35 ft hopper barge, no barge width ratio.` (was the R_B form).
  - `PENDING` Vessel collision item: `… The barge force is that of the 10th Ed. standard 35 ft hopper barge (3.14.11, 3.14.12), with no barge width ratio; a barge of another width, or with a deeper head log (C3.14.11), is entered as a design force.` (was the UF/FDOT 2010/68901 R_B wording).
  - `METHODS.cv`: `barge impact P<sub>B</sub> from the 10th Edition standard 35 ft hopper barge equations (3.14.11, 3.14.12; no barge width ratio),` (was `… (verified against the specification when coded),`).
  - `SL_REFS` (Report references): `3.14 (3.14.5, 3.14.7 to 3.14.11, 3.14.14.1)` → `3.14 (3.14.5, 3.14.7, 3.14.8, 3.14.11, 3.14.12, C3.14.11, 3.14.14.1)`; the "Other" row drops `UF/FDOT report 2010/68901 (form of the barge impact equations, as noted on the Vessel collision tab); `.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Eq. 3.14.7-1 (KE = C_H W V²/29.2), Eq. 3.14.12-1 (a_B = 10.2[(1 + KE/5672)^½ − 1]), Eqs. 3.14.11-1 (P_B = 4112 a_B, a_B < 0.34 ft) and 3.14.11-2 (P_B = 1349 + 110 a_B, a_B ≥ 0.34 ft).
- **Check case 1 (default barge, B_B = 35 ft: unchanged):** W = 1,700 tonnes, V = 6.0 ft/s, C_H = 1.05. KE = 1.05 × 1700 × 6.0²/29.2 = 64,260/29.2 = 2,200.68 kip-ft. (1 + 2200.68/5672)^½ = 1.387990^½ = 1.178130; a_B = 10.2 × 0.178130 = 1.8169 ft ≥ 0.34. P_B = 1349 + 110 × 1.8169 = 1,548.86 kip. Before: R_B = 35/35 = 1.000, a_B = 1.8169/1.000 = 1.8169 ft, P_B = (1349 + 199.86) × 1.000 = 1,548.86 kip. **Identical (bit for bit: × 1 and ÷ 1 are exact).**
- **Check case 2 (B_B = 50 ft):** KE = 2,200.68 kip-ft as above. Before: R_B = 50/35 = 1.4286; a_B = 1.8169/1.4286 = 1.2719 ft; P_B = (1349 + 110 × 1.2719) × 1.4286 = 1,488.90 × 1.4286 = **2,127.0 kip**. After: a_B = **1.8169 ft**; P_B = **1,548.9 kip** (−578.1 kip, −27 %). Applied to the pier: 100 % parallel to the channel 2,127.0 → 1,548.9 kip; 50 % normal 1,063.5 → 774.4 kip.
  Default project, Pier 1 (3-column bent), vessel collision on, barge, impact El. 108.0, channel along the bearing-line normal (0°), each column in turn; Extreme Event II (γ_CV = 1.0, 0.5 LL, design flood), before → after:
  - Resultant, bottom of footing: V_t ±2,130.8 → ±1,552.7 kip (Δ 578.1 = ΔP_B); V_l ±1,077.7 → ±788.6 kip (Δ 289.1 = 0.5 ΔP_B); M_t ±25,442.4 → ±19,082.8 kip-ft; M_l ±12,025.5 → ±8,845.7 kip-ft.
  - Resultant, top of footing: V_t ±2,130.8 → ±1,552.7; V_l ±1,077.7 → ±788.6 kip; M_t ±16,919.2 → ±12,872.2; M_l ±7,714.6 → ±5,691.1 kip-ft.
  - Column 1 base: V_t +1,585.8 / −1,611.9 → +1,152.9 / −1,179.0 kip; M_t +7,242.0 / −7,373.2 → +5,265.1 / −5,396.3 kip-ft; M_l ±7,534.6 → ±5,511.1 kip-ft; V_l ±1,068.2 → ±779.2 kip; axial 909.4 / 285.8 → 847.4 / 347.8 kip. Columns 2 and 3 likewise (Column 2 base V_t ±1,609.3 → ±1,173.4, M_t ±7,407.6 → ±5,405.5).
  - Cap: moment at G2 +1,801.4 / −1,319.2 → +1,422.4 / −940.2 kip-ft; at col. 1 right face +1,151.4 / −2,656.8 → +677.2 / −2,182.6 kip-ft; shears likewise.
  - Envelope (Combinations tab "governs"): EE II still governs every value above except the column axial minimum at Columns 1 and 3, which moves to Strength III (Column 1 top 266.2 → 318.2 kip, base 285.8 → 335.8 kip; Column 3 top 266.2 → 315.2 kip, base 285.8 → 332.9 kip).
  Smaller barge (B_B = 20 ft): before R_B = 0.571, a_B = 3.180 ft, P_B = 970.7 kip; after 1,548.9 kip (more conservative). In the a_B < 0.34 ft branch R_B cancelled (4112 × (a_B/R_B) × R_B), so there the change is round-off only (W = 200 t, V = 2 ft/s: KE = 28.767 kip-ft, a_B = 0.018083 → 0.025833 ft, P_B = 106.23 kip both).
- **What changes downstream (B_B ≠ 35 ft only):** the Vessel collision tab (P_B, a_B and the effects table of the unit); Extreme Event II of that unit on the Combinations tab and its envelope / "governs"; the Summary (governing values of the unit); the Report (Governing design forces, the unit's Vessel collision and Combinations sections, the worked factored effects at each unit's resultant, with the CV family); the load diagrams / 3D view title "Vessel collision, CV, … kip" and the DXF load sheet; the **foundationLoads hand-off** (Pile Designer, Shallow Foundation Design): that unit's Extreme Event II cases. Other units, other limit states and every other hand-off: unchanged. Ship and entered-force collisions: unchanged.
- **Saved data (§5):** no key or format change; `u.cv.BB` is kept in saved projects and autosave (the default 35 is still filled by `fillCol`) and is no longer used. **A saved project with a barge width other than 35 ft opens with a different barge force and Extreme Event II results** (wider barge: lower; narrower barge: higher). A saved B_B of 0 or blank, which gave an infinite / NaN force before, now gives the standard-barge force.
- **How verified:** headless origin/main (1296a50) vs branch, default project with Pier 1 barge collision at B_B = 35 and 50 ft: `combine(k)` and `comboComps(k, c)` of every unit and limit state, every tab's text of every unit and `SharedReport.text` of the Report. B_B = 35: all numbers identical; text differs only in the worked line, the basis note, the Manual and the references row. B_B = 50: only Pier 1 Extreme Event II (and its envelope) changes, as listed. `node tests/smoke/bsl-barge-collision.mjs` (new: the hand-check values, the worked line, the tab and Report notes, B_B kept, 0 console errors; fails on main); `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl`, `geometry-handoff`, `engine/run.mjs handoffs`: pass. 390 px Vessel collision tab: no sideways scroll.
- **Other copies:** none.
- **Decisions (pending engineer review):**
  1. The Barge width B_B input is removed from the Units pane (it no longer affects anything); the saved value is kept. A barge of another size is entered as a design force, as the notes say.
  2. The worked line now substitutes the values for a_B and P_B (§6: equation → values → result).
  3. The UF/FDOT 2010/68901 reference is dropped from the Report's reference list (it was cited only as the source of the R_B form).
- **Open items (found, not changed):**
  1. RIDOT BDM (2026) 2.2.1.5 / 2.4 and 3.8 refer to the AASHTO Guide Specifications and Commentary for Vessel Collision Design of Highway Bridges. The Guide Specifications' barge equations are, as far as known, the R_B = B_B/35 form that the tool used before; the Guide Specifications are not in the reference folder and were not checked. RIDOT is not an owner option in this tool (MassDOT only), so nothing is applied; if RIDOT is added, decide whether its vessel collision follows the Guide Specifications' R_B.
  2. For B_B > 35 ft the result is now lower than before (e.g. −27 % at 50 ft); a wide barge is not covered by the 10th Ed. standard hopper barge and should be entered as a design force.

## 2026-11-10 — PR: fix/bsl-barge-width-floor (PR #1328: https://github.com/mlococo88/All-Structural/pull/1328) (BVF) — barge force scaled by R_B = max(1.0, B_B/35): never reduced for a non-35 ft barge; Barge width input restored (engineer's decision 2026-11-10 after #1320; §4 result change for B_B > 35 ft)
- **Engineer (2026-11-10), after #1320:** "for non-35 ft barges, NEVER reduce the force." Restore the Barge width input. Use R_B = max(1.0, B_B/35) in the Guide Specifications form: a_B divided by R_B, and P_B from Eqs. 3.14.11-1 / -2 multiplied by R_B.
- **Where:** `vesselForce(u)`, anchor `const W = nz(c.W), V = nz(c.Vs), CH = nz(c.CH) || 1.05,`.
  - Before (#1320): `const W = nz(c.W), V = nz(c.Vs), CH = nz(c.CH) || 1.05, KE = CH * W * V * V / 29.2, aB = (Math.sqrt(1 + KE / 5672) - 1) * 10.2, F = aB < 0.34 ? 4112 * aB : 1349 + 110 * aB;`
  - After: `const W = nz(c.W), V = nz(c.Vs), CH = nz(c.CH) || 1.05, BB = nz(c.BB), RB = Math.max(1, BB / 35), KE = CH * W * V * V / 29.2, aB0 = (Math.sqrt(1 + KE / 5672) - 1) * 10.2, aB = aB0 / RB, F = aB < 0.34 ? 4112 * aB * RB : (1349 + 110 * aB) * RB;`
  - The returned object adds `aB0` and `RB`. The worked line `how` shows the steps a_B,35 (Eq. 3.14.12-1) → R_B = max(1.0, B_B/35) with values → a_B = a_B,35/R_B → P_B = (Eq. 3.14.11-1 or -2) × R_B with values.
  - A code comment `// BVF (2026-11-10, …)` replaces the BVC comment.
- **Clamp placement (decision asked for by the engineer):** the clamp is on R_B, not on the final P_B. This form never gives less than the 35 ft value, for every B_B ≥ 35, in both branches. With a = a_B,35 and R = R_B ≥ 1:
  - a ≥ 0.34 and a/R ≥ 0.34: P_B = 1349R + 110a ≥ 1349 + 110a. Dividing a_B by R_B is offset exactly by the × R_B on the 110a term, so dividing does not lower P_B.
  - a ≥ 0.34 but a/R < 0.34: P_B = 4112a. This is at least 1349 + 110a whenever a ≥ 1349/4002 = 0.337 ft, which always holds here.
  - a < 0.34: P_B = 4112a, the same as the 35 ft value.
  - A numeric scan (KE 0 to 200,000 kip-ft, B_B 35 to 200 ft) found min(P_B − P_B,35) = −5×10⁻¹³ kip, i.e. floating-point round-off. A clamp on the final P_B was therefore not needed.
- **Display (§6):**
  - **Units pane:** `fld('Barge width B<sub>B</sub>', `${p}.cv.BB`, 'ft')` is restored between "Impact speed V" and "C_H". It reads the saved `u.cv.BB`; a new unit gets the default 35 from `fillCol`, as before. The Collision note's `Barge:` item now reads: `the 10th Ed. standard 35 ft hopper barge (3.14.11, 3.14.12), scaled by B<sub>B</sub>/35 for a wider barge (Guide Specifications), never reduced for a narrower one.`
  - **`cvHtml` basis note** (Vessel collision tab, and the Report's Vessel collision section of each unit):
    - Before: `Barge: P<sub>B</sub> follows … (Eqs. 3.14.11-1, -2), with no barge width ratio; for another barge, or a deeper head log (C3.14.11), enter the design force directly.`
    - After: `Barge: P<sub>B</sub> follows the 10th Ed. barge equations for the standard 35 ft hopper barge, KE (Eq. 3.14.7-1), a<sub>B</sub> (Eq. 3.14.12-1) and P<sub>B</sub> (Eqs. 3.14.11-1, -2). For a wider barge it is scaled by the width ratio R<sub>B</sub> = B<sub>B</sub>/35 of the AASHTO Guide Specifications for Vessel Collision (a<sub>B</sub> divided by R<sub>B</sub>, P<sub>B</sub> multiplied by it); for a narrower barge R<sub>B</sub> is taken as 1.0, so the force is never below the 35 ft hopper barge value (engineer's decision, 2026-11-10). The Guide Specifications are not in the reference folder: the ratio is taken from their known form, as reproduced in UF/FDOT report 2010/68901. For a deeper head log (C3.14.11), enter the design force directly.`
  - **Manual, `PENDING` and `METHODS.cv`:** the same basis, in short form.
  - **`SL_REFS` "Other" row:** gains `AASHTO Guide Specifications and Commentary for Vessel Collision Design of Highway Bridges (barge width ratio R<sub>B</sub> = B<sub>B</sub>/35; not in the reference folder, form as reproduced in UF/FDOT report 2010/68901, as noted on the Vessel collision tab); `. This restores UF/FDOT 2010/68901, which was the cited source of the R_B form before #1320.
- **Governing provision:**
  - AASHTO LRFD 10th Ed. (2024) Eqs. 3.14.7-1, 3.14.12-1, 3.14.11-1 and 3.14.11-2 (standard 35 ft hopper barge).
  - The width ratio R_B = B_B/35 is from the AASHTO Guide Specifications and Commentary for Vessel Collision Design of Highway Bridges, in its known form as reproduced in UF/FDOT report 2010/68901. The Guide Specifications are not in the reference folder.
  - The 1.0 floor on R_B is the engineer's decision of 2026-11-10.
- **Check cases** (W = 1,700 t, V = 6.0 ft/s, C_H = 1.05; KE = 1.05 × 1700 × 36/29.2 = 2,200.68 kip-ft; a_B,35 = 10.2[(1 + 2200.68/5672)^½ − 1] = 10.2 × 0.178130 = 1.8169 ft):

  | B_B | R_B | a_B (ft) | P_B now | Main before #1320 | #1320 |
  |---|---|---|---|---|---|
  | 35 ft | 1.000 | 1.8169 | 1349 + 110 × 1.8169 = **1,548.9 kip** | 1,548.9 | 1,548.9 |
  | 50 ft | 1.4286 | 1.2719 | (1349 + 139.90) × 1.4286 = **2,127.0 kip** | 2,127.0 | 1,548.9 |
  | 20 ft | max(1.0, 0.571) = 1.000 | 1.8169 | **1,548.9 kip** (no reduction) | 970.7 | 1,548.9 |

  - Small energy (W = 200 t, V = 2 ft/s, B_B = 50 ft): KE = 28.767 kip-ft, a_B,35 = 0.025833 ft, a_B = 0.018083 ft < 0.34, P_B = 4112 × 0.018083 × 1.4286 = 106.23 kip (Eq. 3.14.11-1 × R_B). This is the same in all three versions.
  - **Governing force on Pier 1** (default project, impact El. 108.0, each column in turn), Extreme Event II at B_B = 50 ft, #1320 → now (the same as before #1320):
    - Resultant, bottom of footing: V_t ±1,552.7 → ±2,130.8 kip; V_l ±788.6 → ±1,077.7 kip; M_t ±19,082.8 → ±25,442.4 kip-ft; M_l ±8,845.7 → ±12,025.5 kip-ft.
    - Column 1 base: V_t +1,152.9 / −1,179.0 → +1,585.8 / −1,611.9 kip; M_t +5,265.1 / −5,396.3 → +7,242.0 / −7,373.2 kip-ft.
    - The column axial minimum at Columns 1 and 3 is governed by Extreme Event II again (285.8 kip at Column 1 base).
    - At B_B = 35 and 20 ft, nothing changes from #1320.
- **What changes downstream** (barge type with B_B > 35 ft only, compared with #1320): the same list as #1320, in reverse:
  - the Vessel collision tab;
  - that unit's Extreme Event II results and envelope;
  - the Summary;
  - the Report (Governing design forces, the unit's sections, the worked effects at the resultant);
  - the load diagrams, 3D view and DXF CV value;
  - that unit's Extreme Event II cases in the `foundationLoads` hand-off.

  Barges of 35 ft or narrower, ships and entered forces are unchanged from #1320.
- **Saved data (§5):** no key or format change. `u.cv.BB` is read again, so old projects keep their value. **Saved projects with a barge wider than 35 ft change results** from #1320: they return to the force they had before #1320. Saved projects with a barge narrower than 35 ft keep the #1320 result, i.e. the 35 ft value. Before #1320 they had a lower force. A blank or zero B_B gives R_B = 1.0 (the standard barge).
- **How verified:** headless comparison of three versions (main before #1320, 1296a50; origin/main with #1320, 4d95dd6; this branch) at B_B = 20, 35 and 50 ft. Compared: `combine(k)` and `comboComps(k, c)` for every unit and limit state, the text of every tab for every unit, and `SharedReport.text`.
  - At B_B = 35 and 20 ft, the branch's numbers equal #1320's.
  - At B_B = 50 ft, the branch's numbers equal those before #1320, and against #1320 only Pier 1 Extreme Event II and its envelope change.
  - The text differs only in the worked line, the basis note, the Manual and the references.

  Tests: `tests/smoke/bsl-barge-collision.mjs` is updated (the hand checks above, the worked line, the notes, the Units-pane input showing the saved B_B, the Report, 0 console errors). `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl`, `geometry-handoff` and `engine/run.mjs handoffs` pass. At 390 px the Vessel collision tab does not scroll sideways.
- **Other copies:** none.
- **Decisions (pending engineer review):**
  1. The clamp is on R_B, not on the final P_B (shown above to give P_B ≥ the 35 ft value in both branches).
  2. The worked line always shows R_B, even when R_B = 1.000.
- **Open items:** the Guide Specifications text is still unchecked (not in the reference folder). Their edition and the exact form of R_B (including whether the Guide Specifications apply R_B to a_B) should be confirmed against a copy.

## 2026-11-10 — PR: claude/handoffs-card-subloads (PR #1356: https://github.com/mlococo88/All-Structural/pull/1356) — Project tab "Hand-offs" card: every pull and send in one place, Receive / Send groups (HOC; engineer request 2026-11-10 "the push/pull should probably all be in the Project tab")   [display only; no computed value, payload, storage key or saved-data format change]
- **Where (all in `Bridge Substructure Loading.html`):**
  - `paneProject()`: the line `` + `<div class="fld full" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-sm" id="bx-pm-use" …>Use shared project info</button><button … id="bx-pm-share" …>Share project info</button></div>`) `` → `/* HOC … moved to the Project tab's Hand-offs card */)`. The buttons (same ids, same document-level handler, same confirm) are in the card.
  - Reactions hand-off IIFE (anchor `const pr = paneRx; paneRx = function () {`): `const btns = `<button … id="rx-pull" …` → `const btns = `<span class="note" data-ho-link …>Send/receive data: <a href="#" data-go-ho>Project tab → Hand-offs</a></span>``; the "Hand-off sources" regex `/(id="rx-hf-in"[^>]*>[\s\S]*?<\/div>)/` → `/(data-ho-link[\s\S]*?<\/div>)/`. The Reactions tab keeps "Hand-off sources" and the per-support "from …" tags. New `hoRow()` (the old `btns` HTML unchanged: `#rx-pull`, `#rx-hf-imp`, `#rx-hf-in`, the new-data and ST-Girder notices), with Status (`newOK()`) and Last received (`srcText` of the last `P.rxSrc`). The Reactions tab marker (`buildSide` wrapper toggling `bx-new` on `.itab[data-pane="rx"]`) is removed; the storage listener now calls `buildSide()`. Export: `window.SubLoadsRxHandoff` + `newOK, hoRow`.
  - Geometry hand-off IIFE (anchor `const pb = paneBridge; paneBridge = function () {`): the button row → the same link; `#geo-src` (the `P.geoSrc` record) stays on the Bridge tab. New `hoRow()` (`#geo-pull`, `#geo-hf-imp`, `#geo-hf-in`, `#geo-new`, unchanged), Status (`isNewGeo()`), Last received (`srcLine()`). Bridge tab marker removed as above; storage listener → `buildSide()`. Export: `window.SubLoadsGeoHandoff` + `hoRow`.
  - `slHdr` IIFE (anchor `/* SLHD (2026-11-05): header clean-up`): `sec('Project files and hand-offs', …)` → `<div id="slHo">` + `sec('Hand-offs', note + "Receive from other tools" (Use shared project info, `#slHoRecv` = the two hoRows) + "Send to other tools" (Share project info; Abutment loads: `btn-abx-send btn-abx-hf btn-abx`; Foundation loads: `btn-fdx`), { one: true })` + `sec('Project files', Drawings: btn-dxf)`. `showHo()` (called by `show()`) fills the receive rows, the "Last sent" lines (read only: `bridgeSuite.v1.abutmentLoads`, `bridgeSuite.v1.foundationLoads.by.subloads`, when their producer is this tool) and sets the new-data marker on the Project tab (`isNewGeo() || newOK()`). `show()` finds the Project card by `[data-k="meta.name"]` (was `#bx-pm-use`). A document click listener: `[data-go-ho]` opens the Project tab at the card (as the header link does: `P.ui.itab = 'project'; buildSide(); autosave();`), the card's `[data-go-itab]` links open the Bridge / Reactions tab, and a click on `btn-abx-send` / `fdx-send` refreshes "Last sent".
  - Comments at the two IIFE headers updated.
- **Other tool (cross-tool connection, CLAUDE.md §7):** `apps/steel-bridge/ui/handoffs.js` `subSend` alert: `In Bridge Substructure Loading: Bridge tab, "Pull geometry from Steel Bridge Design"; Reactions tab, "Pull from PS-Beam / GirderDetail". Each asks which project first.` → `In Bridge Substructure Loading: Project tab, Hand-offs card, "Pull geometry from Steel Bridge Design" and "Pull from PS-Beam / GirderDetail". Each asks which project first.` (also in fixlog/steel-bridge.md).
- **HANDOFF.md** §4.4, §4.5, §4.14: the new locations.
- **Provisions:** none. **Check case:** main vs branch probe (Steel Bridge app sends geometry + reactions for "New steel bridge"; SubLoads: Use shared project info → Pull geometry → Apply → Pull reactions → Apply → Share project info → Send to Abutment Calculator → Send foundation loads): all 19 localStorage keys byte-identical (ISO times normalised), including `subloads_v1` (P.geoSrc, P.rxSrc, P.br, P.rx), `superGeometry.adopted.subloads`, `superReactions.adopted.subloads`, `abutmentLoads`, `foundationLoads(.by.subloads)`, `projectMeta`; the confirm / alert texts, the project picker, both review dialogs and `#geo-src` text identical. (Visiting a tab can fill defaults, e.g. `br.lf`, before and after this change, so the branch run visits the Bridge and Reactions tabs as the main run does.)
- **Tests:** `tests/smoke/geometry-handoff.mjs` (receiver): the Pull buttons are clicked on the Project tab; the marker is checked on the Project tab; the Bridge tab's link is checked.
- **Saved data (§5):** none.
- **Decisions (pending engineer review):** (1) The new-data marker moves from the Bridge / Reactions tabs to the Project tab (where the Pull buttons now are). (2) The records of what was pulled stay where they were (Bridge tab `#geo-src`, Reactions tab "Hand-off sources" and per-support tags, Summary, Dead load, report) and are also shown as "Last received" in the card. (3) "Last sent" is read from the channel keys in this browser (no new record). (4) "Export abutments" (the file) stays with the abutment loads send; the DXF export moves to its own "Project files" card. (5) Foundation loads: the unit is still chosen in the send dialog (no selector in the card).
- **Other copies:** none.

## 2026-11-10 — PR: sl-layout (PR #1398: https://github.com/mlococo88/All-Structural/pull/1398) — layout and formatting fixes from the layout audit (SLLAY; display only)
- **Where (all in `Bridge Substructure Loading.html`):**
  - CSS `.tab-bar`: `overflow-x: auto; scrollbar-width: thin;` → `flex-wrap: wrap; gap: 0 2px;`. `.tab-panel { display: none; max-width: 1180px; }` → `.tab-panel { display: none; }`.
  - CSS, new rules after `.tbl tr.tot td`: `.tbl.cmb th { white-space: normal; }`, cell padding 6px, `.tbl.cmb tr > :first-child { white-space: nowrap; position: sticky; left: 0; z-index: 1; background: var(--surface); }`, `.tbl.cmb .nw { white-space: nowrap; }`, `.tscroll.cmb-w { container-type: inline-size; }`, `@container (max-width: 1399px) { .tbl.cmb .nw { display: block; } }`.
  - CSS, new rules after `.mini-t td.lbl`: `.mini-t.sup-t { table-layout: fixed; }` (+ th wrap, label ellipsis, select padding 2px 0).
  - CSS `@media (max-width: 900px)`: `.tab-btn { padding: 8px 8px 6px; }`. New `@media (max-width: 600px)` block: the header in two rows (`.hdr-spacer` hidden, `.hdr-group` 100 % wide, nowrap; `[data-sp="row"]` nowrap; `.spChip` shrinks, its `b` ellipsizes).
  - CSS: `.dwg.dwg-geo { max-width: 1120px; margin: 0 auto; }`.
  - `respTable()`: `<div class="tscroll"><table class="tbl">` → `<div class="tscroll${o.cls ? ' ' + o.cls + '-w' : ''}"><table class="tbl${o.cls ? ' ' + o.cls : ''}">`.
  - `comboHtml()`: cells `<td class="val" style="white-space:nowrap">${max} / ${min}</td>` → `<td class="val"><span class="nw">${max} /</span> <span class="nw">${min}</span></td>` (envelope cell the same, inside `<b>`), and the respTable option `{ cls: 'cmb' }`. The Governs cell is unchanged.
  - `paneBridge()`: `<table class="mini-t">` → `<table class="mini-t sup-t"><colgroup>` with widths 23 %/18 %/23 %/36 %. The label cell gets `title="<unit name>"`. Option values and text are unchanged.
  - Geometry hand-off IIFE (`const pb = paneBridge; paneBridge = function () { const h = pb();`): `margin:2px 0 8px` → `margin:2px 16px 8px`; `#geo-src` `padding:0 0 6px` → `padding:0 16px 6px`.
  - `windHtml()`: `<p style="max-width:80ch">${ANG.map(… `${a}°: ${f3(WLT[i])} / ${f3(WLL[i])}`).join('; ')} klf (transverse / longitudinal), 6 ft above the deck, with Strength V and Service I.</p>` → a `.tbl` (Attack angle | Transverse (klf) | Longitudinal (klf)), one row per angle, followed by the note "WL acts 6 ft above the deck, with Strength V and Service I."
  - `planDwg(G, UG)` → `planDwg(G, UG, o = {})` with `h = Math.max(G.L, G.Wd) * 0.011 * (o.ts || 1)`. In `longDwg`, `h = o.h || G.L * 0.012` → `h = o.h || G.L * 0.012 * (o.ts || 1)`. New `const GEO_TS = 1.5` before `geometryHtml()`, which calls `svgOf(planDwg(G, UG, { ts: GEO_TS }), { cls: 'dwg dwg-geo' })` and `svgOf(longDwg(G, UG, { ve, ts: GEO_TS }), { cls: 'dwg dwg-geo' })`. The DXF (`dxfOf` parts), the sheets (`sheetSet`) and the strip are unchanged (no `ts`).
  - Report (SLRP block): new `slrJoin` and `slrRich` after `slrPlain`. `slrRich` turns `X<sub>y</sub>` into `$X_{y}$` (and `<sup>` into `$^{…}$`), joined to the word before it. It replaces `slrPlain` for input-check notes, the §8.1 governing cells, the limit-state table heads and captions, and the references table; step labels keep `slrPlain`. `slxInline(e, mark)` → `slxInline(e, mark, rx)`: with `rx`, SUB/SUP become `$_{…}$` / `$^{…}$` and the result goes through `slrJoin`. `rx = true` for cells, notes, facts, check lines, "Worked in" lines, card subtitles and result lines; not for h2/h3 titles (the shared report prints topic titles with `esc`). `slxWalk` `flush()` applies `slrJoin(buf)`.
- **Problem:** layout audit findings:
  - 358 px blank at 1920 px;
  - output tabs off-screen in one sideways row;
  - Combinations labels wrapped 4–5 lines and the last columns were clipped;
  - Supports select truncated ("Continuou");
  - hand-off line flush to the sidebar edge;
  - WL was a loose paragraph;
  - 147 px phone header;
  - Report "M_t" instead of M<sub>t</sub>;
  - about 7 px Geometry labels.
- **Governing provision:** none (display only). **Check case:** main-vs-branch probe of every number in every output tab for every unit, plus `SharedReport.text` (13,397 numbers) and the rendered Report: identical, 0 differences, 0 console errors. Measured:
  - smallest Geometry label at 1440 px: plan 7.4 → 10.7 px, elevation 8.2 → 12.4 px;
  - Combinations Pier 1 at 1440 px: scrollWidth 1198 → 1002 (box 1002);
  - phone header: 147 → 75 px;
  - select width: 84 → 110 px.
- **Tests:** new `tests/smoke/bsl-layout.mjs`. In `tests/smoke/bsl-barge-collision.mjs`, the Report regex `\^1\/2` → `\^\(?1\/2\)?`: the plain text of the superscript now reads `^(1/2)`.
- **Saved data (§5):** none.
- **Decisions (pending engineer review):**
  1. The Combinations max / min pairs go on two lines when the table box is narrower than 1400 px, so the whole table is visible at 1440 px.
  2. The Geometry text scale is 1.5, and the plan and elevation are capped at 1120 px wide.
- **Open items:**
  - Report worked-step labels still read "M_t". `shared/report.js` prints step labels with `esc()`, so a shared-file change is needed.
  - Geometry labels at 390 px are still about 3–5 px (planned restyle).
- **Other copies:** none.

## 2026-11-10 — PR: fix/bsl-inputcheck (PR #1399: https://github.com/mlococo88/All-Structural/pull/1399) — input check: invalid inputs highlighted, results blocked (SLIC; engineer request 2026-11-10, the Steel Bridge rule of #1283)   [no computed value changes for valid inputs; invalid inputs now block the results]
- **Where (all in `Bridge Substructure Loading.html`):**
  - **New block** at the end of the first `<script>`, just before `</script>\n<script>\n/* ---------- start ---------- */`. It contains:
    - `let IC_LIST = {}`;
    - `const IC = (function () { … })()`: `RULES` (one row per numeric input: tab, path, label, unit, range, `when` mirroring the input pane), `collect()`, `test()`, `rangeText()`, `banner()`, `rangeItems()`;
    - `(function slicWire() { … })()`. It wraps these functions:
      - `markBad`: field marks, tab and unit counts, Derived box, totals, "Suggested" and the Hand-offs note;
      - `recompute`: calls the marks after;
      - `listTables`: keeps the invalid list text;
      - `renderTab`: the blocked view, Manual excepted;
      - `slrRender`: the blocked Report;
      - `renderStrip`: a 118 px placeholder;
      - `paneProject`: adds the "Input checks" note `#icRanges`;
      - `slxAdd`: adds the Report §1.4 "Input checks".
    - It also adds:
      - a window capture click listener that holds `btn-dxf`, `btn-print`, `btn-abx`, `btn-abx-send`, `btn-abx-hf`, `btn-fdx`, `fdx-send`, `fdx-export` and `v3-png`;
      - document listeners for the `[data-icgo]` / `[data-icranges]` links and the list `input` / `change` events;
      - `window.SubLoadsInputCheck`.
  - **`geo()`:**
    - before: `` E.push(`Support ${k + 1}: skew must be between −60° and 60°.`) ``
    - after: `` E.push(`${(P.units[k] && P.units[k].name) || `Support ${k + 1}`}: skew must be between −60° and 60°.`) ``
    - Text only. The range is unchanged.
  - **`listTables()`:** the column spec `{ label: sym, unit: 'ft', min: 0, minExclusive: true, width: '6.5em' }` gains `lenient: true`. The tool already read "12ft" as 12; the cell now warns instead of showing an error.
  - **HANDOFF.md** §4.5 and the SubLoads foundation loads sender: one sentence each on the held sends.
- **Ranges:** the table in the PR (also generated on the Project tab and in Report §1.4 from `RULES`).
- **Provisions:**
  - No formula, factor or reference is changed.
  - The C_H bound 1.05–1.25 follows AASHTO LRFD 10th Ed. 3.14.7, as in the existing field title.
- **Check case:**
  - Default project, Pier 1 Strength I max axial at the bottom of the footing: 3,494.163 kip before and after.
  - With cap width −4.5 ft, main showed 3,400.6 kip silently. The branch shows "Units › Pier 1 › Cap width (normal to line): must be greater than 0 ft (entered −4.5)" and no results.
  - Main-vs-branch probe (`tests/smoke/bsl-inputcheck.mjs`, `origin/main` by `git archive`):
    - 5 projects, 305 items (`combine`, `comboComps`, `MODEL.C`, the abutment payload, every output tab of every unit, the strip);
    - 0 differences;
    - the Report gains only §1.4 (7 lines).
- **Saved data (§5):** none changed. The invalid list text is held in memory only. Old projects with invalid values open, show the errors and keep the values.
- **Decisions (pending engineer review):**
  1. The ranges in the table.
  2. Blank is an error unless the label or note gives it a meaning; reaction cells: blank = 0.
  3. Cross checks: T_Min < T_Max; a speed is required with a curve radius; S_a all 22 or none; β < φ.
  4. A blank vessel impact elevation, lanes = 0, negative unit μ and DAF ≤ 0 become errors.
  5. Sends, DXF, Print and Export abutments are held (block, not warn); pulls work.
  6. Invalid list text is not saved.
  7. The Derived box, totals and suggested lanes are hidden while blocked.
- **`nz || default` reported (entered 0 legitimate, overwritten; not changed):**
  - `waterCase` scour El. 0 → ground;
  - `gSoil` 0 → 0.120;
  - earth-load γ 0 → the Table 3.4.1-2 values;
  - `gEHEQ` 0 → 1;
  - `plP` 0 → 0.075.
  - The others (`wc`, `fc`, `deckFc`, `Ifac`, `CDsup`/`CDsub`, `Gf`, `alpha`, `iceB`, `CH`, `gamma`, `hEQr`) are invalid at 0 and are now input errors.
- **Raised, not changed:**
  - `openProject` renders before `recompute()`. It throws when the new project has fewer supports and Summary is shown; Import then says "not a readable JSON file".
  - An abutment with Foundation "None" gives NaN SVG on the Earth loads tab and in the Report.
- **Tests:**
  - New: `tests/smoke/bsl-inputcheck.mjs`.
  - Passing: `check-syntax`, `phone-layout --tool bsl`, `project-library --tool bsl`, `bsl-barge-collision`, `bsl-layout`, `geometry-handoff`, `abutment-rx-table`, `engine/run.mjs handoffs`.
- **Other copies:** none.

## 2026-11-10 — PR: fix/bsl-open-none-foundation (PR #1400: https://github.com/mlococo88/All-Structural/pull/1400) — opening a project with fewer supports (OPN); abutment with Foundation "None" (ABNF)   [no change for any project without a no-footing abutment; §4 change for abutments with Foundation "None"]
- **OPN, the problem.** `openProject` drew the open tab (`showTab(P.ui.tab)`) before `recompute()`, so the tab was drawn from the old `MODEL` (old supports) with the new `P`. With fewer supports and the Summary tab showing, `summaryHtml` read `P.units[k].name` for a support that no longer exists and threw. Import JSON caught every error as "… is not a readable JSON file". Undo / Redo (`SharedProjects.history` `set`) and New project had the same order. The Saved projects dialog and the Cloud sync load (`shared/projects-ui.js` `loadIt`: `ctx.open(u.name)`) both call the `open` callback, which is `openProject`.
- **OPN, where / before / after:**
  - `openProject`, anchor `syncSupports(); V3.homed = false; buildTabs(); buildSide();`
    - before: `syncSupports(); V3.homed = false; buildTabs(); buildSide(); showTab(P.ui.tab); recompute(); autosave(); flash(`Opened ${file}.`);`
    - after: `if (!(P.ui.sel >= 0 && P.ui.sel < P.units.length)) P.ui.sel = 0;` then `syncSupports(); V3.homed = false; buildTabs(); buildSide(); recompute(); showTab(P.ui.tab); autosave(); flash(`Opened ${file}.`);`
  - history `set` (anchor `const h = SharedProjects.history(`): `… buildSide(); showTab(P.ui.tab); recompute(); autosave();` → `… buildSide(); recompute(); showTab(P.ui.tab); autosave();`
  - projectBar `newProject`: `… buildSide(); showTab(P.ui.tab || 'summary'); recompute(); autosave();` → `… buildSide(); recompute(); showTab(P.ui.tab || 'summary'); autosave();`
  - `#file-in` reader (anchor `t.id === 'file-in'`): `JSON.parse` and `openProject` are now in separate `try` blocks. A parse error still says "… is not a readable JSON file."; an error after a valid parse says "… could not be opened (<error name>: <message>)."
- **ABNF, the problem.** For an abutment with Foundation "None", `unitGeo` sets no `R.ftgBot` and the unit has no bottom-of-footing resultant. `earthAbut` still used `zb = R.ftgBot` (undefined) for the footing-level items, so their elevations were NaN. They never entered a combination (no bottom-of-footing index), but the Earth loads tab, its load diagram and the Report wrote NaN into the SVGs (default project with both abutments on "None": 160 console errors). `earthAbut` also took `t_f = nz(u.ftg.t)`, the hidden footing thickness, into the retained height H used for h_eq. The abutment hand-off (`abutExportData`) sent `bottomOfFooting: 0` (r3 of undefined), footingWidth and footingThickness from the hidden inputs.
- **ABNF, where / before / after:**
  - `earthAbut`, anchor `const tf = `:
    - before: `const tf = nz(u.ftg.t), zb = R.ftgBot, zt = …, H = tf + soilH, …` · `W = nz(u.ftg.W)` · `const it = [], add = o => it.push(o);`
    - after: `const noF = u.ftg.type === 'none';` · `const tf = noF ? 0 : nz(u.ftg.t), zb = noF ? nz(u.topFtg) : R.ftgBot, …` · `W = noF ? 0 : nz(u.ftg.W)` · `add = o => { if (!(noF && o.sec === 'bot')) it.push(o); }`
  - `earthHtml`: the H fact reads "Retained height H, base of the stem to grade (no footing)" and a note "No footing (Foundation "None"): …" is shown (also in the Report, which prints this tab).
  - `patchEarthDwg` `loadSets`: with no footing the "eh" diagram shows the stem-level items (`sec !== 'bot'`), with vertical loads at `nz(u.topFtg) + soilH`, titled "Earth loads on the stem and backwall (no footing): …".
  - `abutExportData`: after the `r.err` line, `if (u.ftg.type === 'none') { out.push({ name: u.name, error: 'Foundation "None": there is no footing to export (the abutment calculator designs an abutment on a footing).' }); return; }`
  - `HANDOFF.md` §4.5: one sentence.
- **Governing provision (ABNF):** AASHTO LRFD 10th Ed. 3.11.6.4 and Table 3.11.6.4.1-1 (h_eq by abutment height, interpolated). With no footing the abutment height is taken from the base of the stem (top-of-footing El.) to grade; the water table input is measured from the same elevation.
- **Check case (ABNF):** default project, Abut. 1 Foundation "None". soil height 125.0 − 108.0 = 17.0 ft; k_a = 0.30726; γ = 0.120 kcf; L = 46.070 ft; h_eq table 4 / 3 / 2 ft at H = 5 / 10 / 20 ft.
  - before: H = t_f + 17.0 = 3.0 + 17.0 = 20.0 ft → h_eq = 2.0 ft; LS on the stem = 0.30726 × 0.120 × 2.0 × 17.0 × 46.070 = 57.754 kip at El. 116.5.
  - after: H = 17.0 ft → h_eq = 3 + (2 − 3) × 7/10 = 2.3 ft; LS on the stem = 0.30726 × 0.120 × 2.3 × 17.0 × 46.070 = 66.417 kip (+8.663 kip). The construction-stage surcharge on the stem changes the same way (57.754 → 66.417 kip).
  - Strength I, top of footing: V_l max 524.632 → 539.792 kip (+1.75 × 8.663 = 15.160); M_l max 5,066.642 → 5,195.506 kip-ft (+1.75 × 8.663 × (116.5 − 108.0) = 128.864). Axial unchanged (1,395.540 / 529.845). Service I V_l max 361.293 → 369.956; EE I V_l max 275.399 → 279.731 (γ_EQ 0.5). More conservative.
  - The footing-level items (10 of them) are no longer listed; no combination used them.
- **How verified:** main-vs-branch probe (the 5 projects of `bsl-inputcheck.mjs` plus "abutment with footing, water table 4 ft, ES" and "both abutments None"): `combine`, `comboComps`, the abutment payload, `MODEL.C`, every output tab of every unit, the strip and the Report text: 6 projects identical (359 items); only the "None" project differs (combine/comps of the two abutments, their Earth loads / Combinations tabs, Summary, the abutment payload). Console errors on that project: main 160, branch 0.
- **Tests:** new `tests/smoke/bsl-open-nofooting.mjs` (both regressions, the hand check, 0 console errors; 11 failures against main). `tests/smoke/bsl-inputcheck.mjs`: the probe no longer requires the Report to gain the §1.4 lines (the reference has them since #1399). `tests/smoke/list-input.mjs` `bsl` re-baselined to 5d8eeba (`base` field; `tests/README.md`).
- **Not touched:** `list-input.mjs --part smd` (Shear and Moment Diagrams) fails on main against `BASE` 6c3b1bc (2 failures: result fields such as `tabR[1].V` 0.511 → 2.071, `tabR[1].t` "User" → "Tenth"); unrelated to SubLoads, left for that tool.
- **Saved data (§5):** none changed.
- **Decisions (pending engineer review):**
  1. Foundation "None" on an abutment is a valid computed state (the input offers it; `unitGeo` and the unit model already handle it: results stop at the top of footing). Not an input error.
  2. With no footing, H (for h_eq) and the water table are measured from the base of the stem (t_f = 0), not with the hidden footing thickness.
  3. An abutment with Foundation "None" is left out of the abutment hand-off and the "Export abutments" file with an error entry, rather than sent with footing fields of 0.
- **Other copies:** none.

## 2026-11-10 — PR: fix/bsl-scour-zero (PR #1401: https://github.com/mlococo88/All-Structural/pull/1401) — scour El. 0.0 is El. 0.0; only a blank scour El. means the ground line (SCZ; engineer decision 2026-11-10)   [§4: changes results only where a design or check scour El. of exactly 0.0 is entered]
- **Problem.** `waterCase` (stream pressure WA, both floods) took `zs = nz(scour) || nz(u.ground)`, so an entered scour El. of 0.0 was replaced by the ground line. `scourDrop` (the unit model's scoured ground for soil-fixed bents and shafts) uses `num()`, which treats 0.0 as a real elevation. For the same input, the stream pressure stopped at the ground while the frame was scoured to El. 0.0. Less conservative for the stream pressure.
- **Where / before / after:**
  - `waterCase`, anchor `const W = nz(fl === 'c' ? w.wseC : w.wse)`:
    - before: `zs = nz(fl === 'c' ? w.scourC : w.scour) || nz(u.ground)`
    - after: `zsIn = num(fl === 'c' ? w.scourC : w.scour), zs = isFinite(zsIn) ? zsIn : nz(u.ground)` (blank, i.e. non-finite `num()`, means the ground line)
  - The other readers of `w.scour` / `w.scourC` already use `num()`, so 0.0 is real there and they are unchanged. These are `scourDrop`, the `checks()` water messages (scour above ground, check-flood scour shallower), and the input check (`{ any: true, blank: true }`). The Water tab heading, the debris raft depth and the strip use `waterCase`'s `zs`.
  - §6 notes:
    - `waterHtml`: a new first list item, "Scour elevation: a blank scour elevation means the ground line (El. …); an entered 0.0 is El. 0.0, not blank (3.7.3 …)". It is a separate item so the C_D replace in the wrapper below still matches. The Report prints this tab, so it carries the note.
    - Units pane water note: "Blank scour elevations default to the ground line; an entered 0.0 is El. 0.0, not blank."
- **Governing provision:** AASHTO LRFD 10th Ed. 3.7.3 (stream pressure p = C_D V²/1000 over the wetted pier, down to the scoured bed; Table 3.7.3.1-1 for C_D).
- **Check case:** default project, Pier 1, with these inputs:
  - multi-column bent on a footing: ground El. 104.5, top of footing El. 101.0, bottom El. 97.0;
  - three round columns, D = 3.5 ft; footing 14 ft wide normal to the flow;
  - design flood WSE 110.0, V = 8 ft/s, design scour El. 0.0; flow along the line (C_L = 0);
  - check flood WSE 112.0, V = 10 ft/s, scour blank.
  - p, column = 0.7 × 8² / 1000 = 0.0448 ksf; p, footing = 1.4 × 8² / 1000 = 0.0896 ksf.
  - before: scour taken as El. 104.5. Wetted column = 110.0 − 104.5 = 5.5 ft → 0.0448 × 3.5 × 5.5 = 0.862 kip each; footing 0. Total 2.587 kip.
  - after: scour El. 0.0. Each column is wet from its bottom, El. 101.0: 9.0 ft → 1.411 kip. Footing 101.0 − 97.0 = 4.0 ft → 0.0896 × 14 × 4.0 = 5.018 kip. Total 9.251 kip.
  - Buoyancy is not affected (5.403 kip per column, 154.943 kip footing). The check flood (blank scour) is unchanged at El. 104.5.
  - Strength I V_t max at the bottom of footing: 40.461 → 47.125 kip (+1.0 × 6.664).
- **How verified:** main-vs-branch probe of 10 projects (`combine`, `comboComps`, the abutment payload, `MODEL.C`, every output tab of every unit, the strip, the Report text):
  - The 8 projects without a 0.0 scour have identical results. These are default, wall-water-barge (scour 92 / 91), pile-ham-ship-massdot, abut-earth-seismic, mcb-rect-indiv-joint-sidewalk, abut-footing-hw, abut-NONE, and a pier in water with both scours blank. Only the Water tab text gains the note line.
  - "Design scour 0.0" (the check case) changes `combine` / `comboComps` of Pier 1, its Water and Combinations tabs, and the Summary.
  - "Pile bent, check scour 0.0" changes `combine` / `comboComps` of the bent and its Water and Combinations tabs. The check-flood stream pressure goes down to El. 0.0 instead of 108.0, matching the frame, which `scourDrop` already scoured to El. 0.0.
- **Tests:** new `tests/smoke/bsl-scour-zero.mjs` with the hand-check values (blank, 0 and "0.0"), the notes and 0 console errors; it fails 3 checks on main.
- **Saved data (§5):** none changed (a saved 0 or "0.0" now reads as El. 0.0, the engineer's decision).
- **Other copies:** none.

## 2026-11-11 — PR: sl-drawings (PR #1402: https://github.com/mlococo88/All-Structural/pull/1402) — Drawings tab and Export DXF on shared/dxf.js; the Pyodide + ezdxf writer removed (SLDW; engineer request 2026-11-11)   [display and export only: no computed value changes]
- **Problem.** Export DXF ran an embedded Python writer (`SL_DXF_PY`) through Pyodide 0.26.4 and an unpinned `ezdxf` from the internet (about 10 MB on the first export). Offline or on a locked-down laptop it failed and fell back to an R12 writer (`exportSheets` / `dxfOf`) with dimensions drawn as lines and text. There was no drawing preview; the other developed apps have a Drawings tab on `shared/dxf.js`.
- **Where / before / after:**
  - `<head>`: after `<script src="shared/handoff-store.js">` added `<script src="shared/dxf.js"></script>`.
  - Removed: `dxfOf` (anchor `/* ---------- DXF (R12, inches, model space) ---------- */`, replaced by a one-line comment), the first `exportDxf` (now `function exportDxf() { return sldwDownload(); }`), `sheetFrame` and `exportSheets` (Phase 7, before `/* ---------- 3D: loads and lane layouts`), the line `exportDxf = exportSheets;` (its SLRX comment kept), and the whole block `DXF sheet set with paper space layouts, the GirderDetail way` (`SL_DXF_PY`, `SL_PY`, `dxfStr`, `slPy`, `slDxfSpec`, `exportDxfR12`, `exportDxfLayouts`, `exportDxf = exportDxfLayouts;`). Its last line (the removal of the PENDING item "DXF dimensions are drawn…") is kept in the new block.
  - Kept unchanged: `Dwg`, `svgOf`, `planDwg`, `unitDwg`, `longDwg`, `loadSets`, `loadDwg`, `llDwg`, `loadTableDwg`, `compose`, `SCALES`, `sheetSet` (the sheet content).
  - New `<script>` after the input-check (SLIC) script, before `/* ---------- start ---------- */`: `SLDW_PAPER`, `SLDW`, `sldwSrc`, `SLDW_AW` / `sldwTW` / `sldwFree` (label clearing), `sldwBuild(paper)`, `sldwPaper`, `sldwDownload`, `sldwGet`, `sldwRender`, and the wrappers of `buildTabs` (the "Drawings" button before Manual), `showTab` (the tab is not stored in `P.ui.tab`, as the Report) and `renderTab`.
  - `slrPrintPrep`: also returns false while `body.sdx-printing` (the sheets print alone, not the Report).
  - Manual: the "Drawings and DXF" list and the Phase 7 "Export DXF" item rewritten (the `<h3>Drawings and DXF</h3>` anchor that later patches use is unchanged).
- **Sheets (old → new), default project (4 units, 19 sheets, the same list and order):** 1 Index and design basis; 2 Plan; 3 Elevation; per unit (Abut. 1, Pier 1, Pier 2, Abut. 2) elevation, load diagrams, live load lane arrangements (sheets 4–15); factored load summary per unit (16–19). Same drawings, text and layer names (S-DECK, S-GIRD, S-BRG-FIX, S-BRG-EXP, S-SUBS, S-SUBS-HIDN, S-FTG, S-FTG-HIDN, S-GRND, S-CNTR, S-DIMS, S-TEXT, S-LL-LANE, S-LL-LOAD, S-BORD for border and title block), paper D 34 × 22 in at the same scale rule (smallest of `SCALES` that fits 32 × 17.4 in → now the usable area inside the new title block), text normalized as before (median 0.10 in plotted).
- **What changed in the DXF:** AutoCAD R12 (AC1009) from `shared/dxf.js` instead of AutoCAD 2018 from ezdxf. No paper space layouts or locked viewports: every sheet is in model space with its border (`SharedDxf.sheetBorder`, 0.25 in inset) and title block, side by side, as in the other apps; plot each at its scale. Dimensions are DIMENSION entities (as the ezdxf file; the R12 fallback had lines and text). Title block cells: project (name, number), sheet title (title, scale), designed / checked, date, specification (AASHTO LRFD 10th Ed.; MassDOT BM Part I), sheet N OF M, and the footer note (now also "schematic drawings generated from the inputs and results"). Index sheet text: the R12 version's temperature line ("Procedure A, … setting …") with the ezdxf version's MassDOT line; text 1.8 × the drawing text. Labels that overlap another text or are crossed by a line are moved to the nearest clear place (`sldwFree`; dimensions have their dimension line moved instead). The page-setup (DWG To PDF, monochrome.ctb) of the ezdxf layouts is gone.
- **New:** paper B (17 × 11 in) as a choice (per browser); on B, a sheet of several load diagrams or lane arrangements whose text would have to grow more than 1.25 × is split into numbered sheets ("(1 of 3)"). Preview (pan / zoom viewer), thumbnails, Download DXF, Print sheet / Print all sheets (11 × 17 landscape; paper D half size).
- **Governing provision:** none (display and export only).
- **Check case:** default project, Pier 1 elevation sheet: 1" = 4'-0", cap 44'-4" dimension, girder spacings 9'-10" as before; DXF validates (`SharedDxf.validate`), 19 sheets, 0 text overlaps, 0 lines through text.
- **How verified:** `tests/smoke/bsl-drawings.mjs` (new): 5 projects × papers D and B, 233 sheets: built, numbered, fit, valid, 0 text overlaps and 0 lines through text (title blocks included); the tab at 1440 and 390 px; Download DXF = Project → Export DXF, no network request; input-check banner and hold; main-vs-branch probe: `combine`, `comboComps`, the abutment payload, `MODEL.C`, every output tab of every unit, the strip and the Report text identical for the 5 projects (300 items); the Manual differs only in its drawings lines. `bsl-inputcheck`, `bsl-layout`, `bsl-barge-collision`, `bsl-open-nofooting`, `bsl-scour-zero`, `phone-layout --tool bsl`, `project-library --tool bsl`, `list-input --part bsl`, `check-syntax`: pass.
- **Tests changed:** `bsl-inputcheck.mjs` and `list-input.mjs` (bsl) no longer compare the Manual tab text (static; its drawings paragraphs changed), and `list-input` does not read the new Drawings tab.
- **Saved data (§5):** none changed. New per-browser keys `subloads_dwgSheet_v1` and `subloads_dwgPaper_v1` (sheet and paper shown; tool-prefixed, not in the project or autosave).
- **Decisions (pending engineer review):**
  1. Paper D (34 × 22, as before) stays the default; B (17 × 11) is added as in the Steel Bridge app, and B splits crowded multi-diagram sheets into numbered sheets rather than printing text below about 0.08 in.
  2. Paper space layouts (ezdxf) are not reproduced: the shared writer is R12 model space, the convention of every other app.
  3. Labels that collide are moved automatically (nearest clear place); where many identical labels share one point (e.g. a pile bent's piles with the same wind load), they spread out vertically.
  4. No "current sheet only" DXF (the other apps offer the whole set only).
- **Other copies:** none (`shared/dxf.js` is unchanged).

## 2026-11-11 — PR: sub-abut-length (PR #1403: https://github.com/mlococo88/All-Structural/pull/1403) — abutment length L_ab and footing length L_ftg inputs (SLAL; engineer request 2026-11-11)   [§4: changes results only where a length is entered; blank = as before]
- **Request.** "Add the abutment length input." The engineer confirmed (2026-11-11): "Both the footing and the stem wall": separate lengths for the stem wall (L_ab) and the footing (L_ftg).
- **Problem.** An abutment's length was fixed at the deck width along the skewed bearing line, `L = G.Wd / S.c` (W_deck = left overhang + Σ girder spacings + right overhang). It could not be entered.
- **Every use of the abutment length found (`R.capLen`, the `L` of `unitGeo`'s abutment branch):**
  - `unitGeo`: stem and backwall volumes (L_ab), footing volume (now L_ftg).
  - `earthAbut` (`L = R.capLen`): every earth item. That is EH on the virtual back plane and on the stem (horizontal and vertical), EV soil over the heel, LS horizontal and vertical, ES, the seismic ΔPAE (both planes) and `seis.PAE / dPAE`, and the construction-stage EH / EV / LS / ES. All stay on L_ab. The stem, backwall and footing inertia use the component weights (L_ab, L_ab and L_ftg); the soil-block inertia uses W_ev (L_ab). The approach slab uses its own width (`asW`, blank = deck width), not L.
  - `unitModel` (abutment branch): `L2 = R.capLen / 2` is declared but not used by the abutment evaluation, whose resultants are per unit. No change.
  - Drawings: plan (`planDwg`, stem, backwall, footing), unit elevation (`unitDwg`, stem and footing rectangles, "Stem" dimension), 3D (`v3Build` boxes and the camera target radius), and the earth load-diagram spread (`loadSets` wrapper, `span = R.capLen × 0.8`). The DXF sheets draw from `unitDwg` / `planDwg`.
  - Readouts: the Units pane Derived "Stem length" and the Summary table "Length along line".
  - Hand-off: `abutHandoffPayload` → `geometry.stemLengthAlongSkew` and `calculatorInput.geom.Lab` / `geom.Lftg` (both were `R.capLen`).
- **Where / before / after:**
  - `unitGeo`, anchor `const a = u.abut, Lauto = G.Wd / S.c`:
    - before: `const a = u.abut, L = G.Wd / S.c, …` and `if (u.ftg.type !== 'none') add('Footing', L * nz(u.ftg.W) * nz(u.ftg.t));`
    - after: `const a = u.abut, Lauto = G.Wd / S.c, L = num(a.L) > 0 ? num(a.L) : Lauto, Lf = num(a.Lftg) > 0 ? num(a.Lftg) : L, …`, with `R.abLauto`, `R.abLin`, `R.abLfIn`, `R.abLf`, and `if (u.ftg.type !== 'none') { R.ftgL = Lf; add('Footing', Lf * nz(u.ftg.W) * nz(u.ftg.t)); }`. `R.capLen = L` as before, so every reader of `R.capLen` (above) follows L_ab.
  - Drawings: in `planDwg` (anchor `// SLAL: footing L_ftg`), `unitDwg` (anchor `// SLAL: stem L_ab, footing L_ftg`, plus a "Footing" dimension when L_ftg ≠ L_ab, anchor `// SLAL: L_ftg ≠ L_ab`) and the 3D `v3Build` footing box (anchor `F2 = (R.ftgL || R.capLen) / 2`), the footing spans ±L_ftg/2 (was ±L/2).
  - `abutHandoffPayload`: `Lftg: r3(R.capLen)` → `Lftg: r3(R.ftgL || R.capLen)`. `Lab` and `stemLengthAlongSkew` stay `R.capLen` (= L_ab).
  - Inputs: in `paneUnits`, the Abutment section gets "Abutment length along the bearing line L_ab (blank = auto)" (`units.k.abut.L`, placeholder "auto 46.07"). The Foundation section (abutment, spread footing or pile cap) gets "Footing length L_ftg (blank = L_ab)" (`units.k.abut.Lftg`). `fld` gets an optional `o.ph` placeholder. The Derived block gets "Footing length".
  - New helpers `abLenInfo(k)` and `abLenNote(A)` (before `paneUnits`): the §6 note.
  - Input check (#1399 rules): `u.abut.L` `{ gt: 0, blank: true }` for abutments, and `u.abut.Lftg` `{ gt: 0, blank: true }` for abutments with a footing.
  - `checks` wrapper (anchor `// SLAL: exterior bearings' pedestals out to out`), two warnings:
    - an entered L_ab shorter than (s_max − s_min) + max(pad W / 12, 0.8 ft) / cos θ + 2 × 0.25 ft, the out-to-out of the exterior pedestals as drawn;
    - L_ab > L_ftg ("the stem is longer than its footing"), as for wall piers.
- **Units pane earth note (text only).** The note "Earth pressure is outside this app; the abutment carries its bearing reactions here, exported for the earth-pressure app." was stale. It now reads: "Earth loads (EH, LS, ES, EV over the heel, seismic earth, approach slab) are computed on the Earth loads tab, over the abutment length L_ab; the backfill inputs are below. The bearing reactions and geometry can also be sent to the abutment calculator." The approach slab note states that the slab uses its own width (blank = W_deck, square to the girders, not divided by cos θ), not L_ab; that is unchanged.
- **Tests that compare page text with main.** `bsl-inputcheck.mjs`, `bsl-drawings.mjs` and `list-input.mjs --part bsl` (bsl `read`) strip the new note and the two new input-check ranges before comparing. Every result, input and saved field is still compared.
- **§6 notes.** The Units pane, under the Abutment section (kept current while typing, from `derivedHtml`), and the Geometry tab card of each abutment both carry the worked line "L_ab,auto = W_deck / cos θ = 44.50 / cos 15.0° = 46.07 ft; L_ab = … (entered / auto), L_ftg = …", plus what each length is and which loads it governs. The Report prints the Geometry tab, so its geometry section carries the same note.
- **Governing provision:** no specification value changed. The lengths multiply the per-foot loads of AASHTO LRFD 10th Ed. 3.5.1 (DC), 3.11.5 (EH), 3.11.6.1 (ES), 3.11.6.4 (LS), 3.5.2 (EV) and 11.6.5 (seismic earth). The split follows the abutment calculator (`geom.Lab` / `geom.Lftg`): L_ab carries earth pressure, surcharge, soil over the heel and stem/backwall self-weight; L_ftg carries footing self-weight.
- **Check case:** default project, Abut. 1. Inputs: skew 15°, W_deck = 3.25 + 4 × 9.5 + 3.25 = 44.50 ft; stem t = 4 ft, H = 9.991 ft; backwall 1.5 ft × 7.009 ft; footing 14 ft × 3 ft; w_c = 0.150 kcf; Rankine k_a = 0.30726, γ = 0.120 kcf, H = 20 ft (17 ft of soil), h_eq = 2 ft, heel 6 ft. Before = auto, L = 44.50 / cos 15° = 46.070 ft; after = L_ab 50 ft (L_ftg blank = 50 ft).
  - DC, stem 4 × 9.991 × L × 0.150: 276.163 → 299.723 kip
  - DC, backwall 1.5 × 7.009 × L × 0.150: 72.656 → 78.854 kip
  - DC, footing 14 × 3 × L × 0.150: 290.240 → 315.000 kip (L_ftg = 40: 252.000)
  - EH, virtual plane ½ k_a γ H² = 7.3742 k/ft × L: 339.728 → 368.710 kip
  - EH, stem ½ k_a γ 17² = 5.3279 k/ft × L: 245.454 → 266.393 kip
  - LS, virtual plane k_a γ h_eq H = 1.47484 k/ft × L: 67.946 → 73.742 kip; LS, stem 1.25361 k/ft × L: 57.754 → 62.681 kip
  - EV, heel 0.120 × 17 × 6 = 12.24 k/ft × L: 563.894 → 612.000 kip; LS vertical over the heel 1.44 k/ft × L: 66.340 → 72.000 kip
  - Strength I, bottom of footing: P max 2,540.738 → 2,683.733 kip (Δ = 1.25 × 54.518 + 1.35 × 48.106 + 1.75 × 5.660 = 142.99). V_l max 683.879 → 737.496 kip (Δ = 1.50 × 28.982 + 1.75 × 5.796 = 53.62). M_l max 4,499.406 → 4,725.755 kip-ft. P min 1,366.599 → 1,463.771 kip.
  - L_ab 50 ft and L_ftg 40 ft: P max 2,683.733 − 1.25 × 63.000 = 2,604.983 kip; V_l and M_l as for L_ab = 50 (earth stays on L_ab).
- **How verified:** main-vs-branch probe of 6 projects with both lengths blank: default, wall-water-barge (skew −20°), pile-ham-ship-massdot (pile bent), abut-earth-seismic (approach slab with LL, Abut. 2 no footing), mcb-rect-indiv-joint-sidewalk, and skew30-endpile-aslab (30° skew, a pile bent at the end support, approach slab). Compared: `combine`, `comboComps` of every limit state, the abutment payload, `MODEL.C`, every output tab of every unit, the strip, and the Report text. Result: 0 numeric differences in all 6 projects and 0 console errors on either side. The only differences are display text: the new note on the Geometry tab and in the Report geometry section, and the two new ranges in Report §1.4 (input checks).
- **Tests:** new `tests/smoke/bsl-abut-length.mjs` covers the hand-check values (absent, blank, 50, 50/40), both warnings, the input-check messages, the hand-off lengths, the notes and 0 console errors.
- **Saved data (§5):** new optional fields `units[k].abut.L` and `units[k].abut.Lftg` (ft). Absent or blank = auto, so every existing project gives identical results. No key or format changed. The existing hidden `u.ftg.L` / `u.ftg.Lauto` of an abutment stay unused, as before.
- **Hand-off (HANDOFF.md §4.5):** the payload already carries `calculatorInput.geom.Lab` / `geom.Lftg` and `geometry.stemLengthAlongSkew`. They are now filled from L_ab and L_ftg; no field was added. The abutment calculator's receiver maps its `geom.Lftg` from `geometry.stemLengthAlongSkew` (= L_ab), not from `calculatorInput.geom.Lftg`, so an entered L_ftg does not reach it yet. That is left for the two-way abutment exchange task.
- **Engineer decision (2026-11-11):** separate inputs for the stem wall (L_ab) and the footing (L_ftg).
- **Decisions (pending engineer review):**
  1. L_ftg blank = L_ab (the abutment calculator's default, `S.geom.Lftg = S.geom.Lab`).
  2. Earth items (EH, LS, ES, EV over the heel, M-O, construction stage) stay on L_ab, as in the abutment calculator, even when L_ftg > L_ab. The footing's self-weight and inertia use L_ftg. The approach slab keeps its own width.
  3. The short-length warning compares an entered L_ab with the out-to-out of the exterior bearing pedestals along the line, as drawn: (s_max − s_min) + max(pad W, 0.8 ft) / cos θ + 0.5 ft. It is a warning, not an error, and only for an entered L_ab: the auto length is the deck width, and with blank inputs no new message appears. A warning is added when L_ab > L_ftg.
  4. L_ftg is on the Foundation section, next to the footing width and thickness, and only for a spread footing or pile cap. L_ab is on the Abutment section.
- **Other copies:** none.

## 2026-11-11 — PR: claude/abx-a (PR #1405: https://github.com/mlococo88/All-Structural/pull/1405) (ABX, PR A) — abutmentLoads: the abutment definition block and the per-project copy   [no calculation; storage: new key and optional field only]
- **Why:** engineer request 2026-11-11 (the abutment app and SubLoads "should talk with each other more"); HANDOFF.md §4.5.
- **Where:**
  - Head: `<script src="shared/abutment-def.js">` after `shared/handoff-store.js`.
  - New `abutDefOf(k)` before `(function patchAbxHandoff() {`: `SharedAbutmentDef.fromSubLoads` from the unit inputs and `MODEL.UG[k]` (L_ab = `R.capLen`, L_ftg = `abFtgL(R)`, `R.stemTop`, `R.bwTop`, `R.ftgBot`, the deck elevation, hb + hp, `fillEarth(u).earth`, the approach-slab width (entered, else the deck width), `eqSite().As`, `br.khR / kv / hEQr / wc`, the pad).
  - `abutHandoffPayload`: after `const good = …`: `good.forEach(a => { const d = abutDefOf(a.supportIndex); if (d) { a.definition = d; a.notes = …the earth note reworded… } });`. The payload note "Earth pressure, soil and backfill properties are not sent…" → "Earth pressure is not sent… Each abutment carries a definition block…". `abutExportData` (the "Export abutments" file) is not changed.
  - Send handler: after `BridgeXfer.publish('abutmentLoads', …)`: `SharedHandoffStore.send({ storage: localStorage, channel: 'abutmentLoads', producer: 'subloads', payload: r.payload, … })` (the copy `bridgeSuite.v1.abutmentLoads.by.subloads.<pid>`).
  - Hand-offs card, row "Abutment loads": the note names the definition and "kept per project".
- **Governing provision:** none (no calculation).
- **Check case:** default project: Send → keys `bridgeSuite.v1.abutmentLoads`, `.updatedAt`, `.by.subloads.~Example three-span continuous`; Abut. 1 definition: L_ab 46.0698 (auto), stem 4 × 9.9908, backwall 1.5 × 7.0092, footing 14 × 3 (toe 4, heel 6), D_f 7, seat 117.9908, h_brg 10.5 in, soil γ 0.120 φ 32 (soil height 17, auto).
- **How verified:** main-vs-branch probe of the default project: every unit's `combine()` envelopes, `abutExportData()` (timestamp blanked) and `P` identical. Tests: `abutment-subloads-exchange` (new), `bsl-inputcheck`, `bsl-abut-length`, `bsl-drawings`, `geometry-handoff`, `project-library --tool bsl`.
- **Other copies:** none.

## 2026-11-11 — PR: claude/abx-b (PR #1407: https://github.com/mlococo88/All-Structural/pull/1407) (ABX, PR B) — "Pull abutment from the Abutment Calculator" (new channel abutmentDef, receiver id subloads)   [§4: results change only when the user pulls; storage: new optional field P.units[k].abutSrc]
- **Why:** engineer request 2026-11-11 and decisions 2026-11-11 (ownership: the calculator owns the abutment itself, SubLoads the bridge; pulls tick the owner's groups and show current vs incoming); HANDOFF.md §4.15.
- **Where:**
  - New IIFE after `window.SubLoadsGeoHandoff = …` (anchor `(function patchAbutDefHandoff() {`): `open` (checks with `SharedAbutmentDef.checkPayload`; target unit), `plan` (`SharedAbutmentDef.toSubLoads(def, ctxOf(k))`, ctx = the unit's auto L_ab W_deck/cos θ, auto retained height, `R.stemTop`, `R.bwTop`, deck width, skew, span), `render` (`#abd-modal`: Into, groups with ticks and current vs incoming rows, notes, "Not applied (information)"), `apply` (ticked groups' items into `P.units[k]` or `P.br` for the bridge-wide group; a blank incoming value leaves a blank current value; `P.units[k].abutSrc`), `pull` (SubLoadsPicker), `importFile`, `isNew`, `hoRow`; `basisExtra` row "Abutment definition"; `paneUnits` note `#abd-src` before the Abutment section.
  - Groups and default ticks (`GRP`): geometry and lengths ✓, soil and backfill ✓, approach slab ✓, bearing pad ✗, top of footing El. ✗, bridge-wide (k_h ratio, k_v, ΔP_AE ratio, w_c; "applies to every unit") ✗.
  - `SubLoadsPicker` `renderPicker`: `HS().summary(o.channel, p)` → `(o.summary ? o.summary(p) : HS().summary(o.channel, p))` (a channel's own summary; the other pulls unchanged).
  - `slHdr` `showHo`: the Abutment row (`SubLoadsAbutHandoff.hoRow()`) after the reactions row; the Project-tab marker also from `SubLoadsAbutHandoff.isNew()`.
- **Governing provision:** none changed (input mapping). Relations used: SubLoads stem t ← the calculator's t_top; footing W = toe + t_bot + heel; top of footing = SubLoads bridge seat − h_stem (option); ground = top of footing − t_f + D_f (option); approach-slab share = 100·R_DC/(w_c·t·W·L).
- **Check case (§4, only when pulled):** battered stem t_top 4.5, t_bot 5.5 ft, L_ab 50 ft, into Abut. 2 (H = 9.991 ft): SubLoads stem = w_c·L_ab·H·t_top = 0.150 × 50 × 9.991 × 4.5 = 337.2 kip; the calculator's = 0.150 × 50 × 9.991 × 5.0 = 374.7 kip; difference 37.47 kip, stated in the dialog. Round trip (SubLoads default Abut. 1 → calculator default project → SubLoads, default ticks): no input changes (L_ab, L_ftg and the retained height stay blank = auto; stem 4, a_f 1.75, backwall 1.5, toe 4, W 14, t 3, soil and slab equal); only `abutSrc` is added; every unit's combinations identical.
- **Decisions (pending engineer review):** the default ticks above; battered stem sent as t_top with the weight note; SubLoads keeps its own elevations (mismatches listed; optional top-of-footing group); bridge-wide inputs unticked and labelled; slab share as the equivalent %; wingwalls listed only; auto values kept blank when equal within 0.005 ft; default target the unit that last pulled the project, else Abut. 1.
- **How verified:** main-vs-branch probe (default project: combinations, export, `P` identical); `abutment-subloads-exchange` B1–B4; `bsl-inputcheck`, `bsl-abut-length`, `bsl-drawings`, `project-library --tool bsl`.
- **Other copies:** none.
## 2026-11-11 — PR: subloads-ls-slab (PR #1406: https://github.com/mlococo88/All-Structural/pull/1406) — live-load surcharge removed with an approach slab under AASHTO 3.11.6.5 too (SLLS; engineer decision 2026-11-11)   [§4: changes results for AASHTO abutments with an approach slab]
- **Engineer decision (2026-11-11, confirmed):** "Approach slab should remove surcharge", aligned with the Abutment Calculator (`lsRed`, default on, `apLsRule`). The calculator's scope: final state h_eq = 0 on the wall, stem, backwall and over the heel; the construction stage keeps its LS; MassDOT/CTDOT automatic; AASHTO/RIDOT an option, default on.
- **Where:** `earthAbut` (anchor `noLS = lsSlabRem(e)`); new helpers `lsSlabRem(e)`, `lsSlabRef()` (before `fillEarth`); the Units pane approach-slab fields (`paneUnits` wrapper, anchor `Live-load surcharge LS with the slab`); the Earth loads tab note (anchor `'Approach slab and LS:'`); the Report unit section (`lsSub`, anchor `Live-load surcharge with the approach slab`); `basisExtra` Backfill row.
- **Before:**
  `const heq = heqOf(e, H), pLS = ka * gam * heq, noLS = isMass() && e.asOn === 'yes';`
- **After:**
  `const heq = heqOf(e, H), pLS = ka * gam * heq, noLS = lsSlabRem(e);` with
  `const lsSlabRem = e => !!e && e.asOn === 'yes' && (isMass() || e.lsRed !== 'no');`
  `earthAbut` also returns `lsRem` and `lsOff` (the LS values not applied, for the notes).
- **Removed:** the three final-state LS items (`LSh` on the virtual back plane, `LSh` on the stem and backwall, `LSv` over the heel). **Kept:** `LShc`, `LSvc` (construction stage, no slab yet).
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 3.11.6.5 (C3.11.6.5): the surcharge may be reduced where vehicles reach the abutment through a structural slab not supported on the backfill. MassDOT Part I 3.3.1.3 is unchanged.
- **Check case:** default project, Abut. 1, approach slab on with the default slab (20 ft × 12 in, 50 %, no LL). k_a = 0.30726, γ = 0.120 kcf, H = 20 ft (17 ft soil), h_eq = 2 ft, heel 6 ft, L = 46.070 ft; p_LS = 0.073742 ksf.
  - LS on the virtual plane: 67.946 kip at 10 ft (M = 679.456 kip-ft) → 0
  - LS on the stem: 57.754 kip → 0
  - LS vertical over the heel: 66.340 kip → 0
  - Strength I at the bottom of footing: P max 2624.176 → 2508.080; V_l max 683.879 → 564.975; M_l max 4439.331 → 3250.283
  - Service I at the bottom of footing: P 1921.165 → 1854.825; V_l 465.759 → 397.813; M_l 2415.203 → 1735.747
- **How verified:** main-vs-branch probe of every combination at every section of every unit. Cases: default, slab, slab + LL, slab under MassDOT, A_s 0.15, and A_s 0.15 + slab. Only the abutments with a slab under AASHTO change: Str I, Str V, Ser I, EE I and EE II, at the top-of-footing M_l and V_l and at the bottom-of-footing P, M_l and V_l. The construction stage, bridge seat, piers, no-slab cases and MassDOT are identical. With `lsRed: 'no'` the results are identical to main.
- **Tests:** new `tests/smoke/bsl-ls-slab.mjs`. `bsl-inputcheck.mjs`: the abut-earth-seismic project sets `lsRed: 'no'`, so it still compares every result with main. The new note text is stripped from both sides.
- **Saved data (§5):** new optional `units[k].earth.lsRed` ('yes' | 'no'); absent = removed. Saved AASHTO projects with an approach slab change on opening (intended, engineer's rule); choose "Kept" for the old results.
- **Hand-off:** no field carries the LS rule. The `approachSlab` block is unchanged, and no hand-off code was touched.
- **Decisions (pending engineer review):**
  1. The option is hidden under MassDOT (automatic removal).
  2. "Kept" means the full LS, with no partial reduction (as the calculator).
- **Other copies:** none (the Abutment Calculator has its own implementation).
- **Open item (not changed here, hand-off code being changed by the exchange work):** `shared/abutment-def.js` `fromSubLoads` sends `info.lsRed: null`. Its pull review row "LS with an approach slab" (anchor `'removed only under MassDOT rules'`) still describes SubLoads as removing LS only under MassDOT. Once this merges it should read "removed with the slab (3.11.6.5 option, default removed; MassDOT automatic)" and send `lsRed: lsSlabRem(earth)`.

## 2026-11-11 — PR: subloads-force-height (PR #1410: https://github.com/mlococo88/All-Structural/pull/1410) — abutment superstructure horizontal forces at the bridge seat (SLFH; engineer decision 2026-11-11)   [§4: abutment moments change]
- **Engineer decision (2026-11-11, confirmed):** "Height is at the seat", aligned with the Abutment Calculator (z_brg = zSeat = t_f + h_stem for BR, TU, CR/SH, WS, WL).
- **Seat:** `R.stemTop` (top of the stem under the pedestals), the existing "bridge seat" resultant level.
- **Where:**
  - `unitModel`: anchor `const zSeat = t === 'abut' ? R.stemTop : null, zH =`; `hLoads` uses `zH(lc, ri)`. The UM also returns `zSeat` and `zH`.
  - `superCase`: `seat: !!spec.seat`. `rowCase`: `seat: true`.
  - `phase3`: WS and WL calls pass `seat: true`.
  - `phase5`: the EQ `mk`, `m` and `m1` row cases carry `seat: true`.
  - `loadSets`: `rowsOf` uses `UM.zH`, and the WS / WL / EQ sets pass the flag.
  - New `abSeatInfo` / `abSeatNote` (before `patchReport`), wrapping `brceHtml`, `windHtml`, `tempHtml` and `eqHtml`. The Report unit section has a subsection (anchor `Height of the superstructure horizontal forces`).
- **Before:** `const hLoads = lc => { ... L.push({ z: zB[ri], Hn: ... }) ...`
- **After:** `const hLoads = lc => { ... L.push({ z: zH(lc, ri), Hn: ... }) ...` with `zH = (lc, ri) => lc.seat && zSeat != null ? zSeat : zB[ri]`
- **Moved (abutments):** TU, FR, SH, WS on the superstructure (horizontal), WL (horizontal), EQ superstructure inertia.
- **Not moved:** BR and CE (6 ft above the deck, couple at the bearings); the vertical couples of WS and WL; the wind on the substructure, water, ice, collision and earth; every pier.
- **Governing basis:** the load path through the bearings to the seat (the calculator's convention). The force magnitudes (AASHTO LRFD 10th Ed. 3.12.2, 3.13, 3.12.4/5, 3.8.1.2, 3.8.1.3, 3.10.9) are unchanged.
- **Check case:** default project, Abut. 1.
  - Bottom of footing El. 105.000; top of bearings El. 118.917 (arm 13.917 ft); seat El. 117.991 (arm 12.991 ft).
  - TU fall: 51.641 kip, M_l 718.671 → 670.856. TU rise: −34.427 kip, −479.114 → −447.237.
  - WS (Str III, 0°): −168.119 → −161.004. WL (0°): −19.810 → −18.492. BR: 28.243, unchanged.
  - Strength I M_l max at the bottom of footing: 4499.406 → 4451.591 (Δ 1.00 × 51.641 × 0.926 = 47.815). M_t max: 3621.220 → 3608.408. Service I M_l max: 2481.953 → 2430.150.
  - A_s 0.15: EE I M_l max 4328.052 → 4210.395.
- **How verified:** main-vs-branch probe (default, slab, slab + LL, slab MassDOT, A_s 0.15, A_s 0.15 + slab). Only the abutment M_l and M_t change (bridge seat, top and bottom of footing), in Str I/III/V, Ser I/IV, EE I and the envelope. P, V, bearings, EE II, construction, BR/CE, piers and the hand-off payload are identical.
- **Tests:** new `tests/smoke/bsl-force-height.mjs`. Hand-check values updated in `bsl-ls-slab.mjs` (Strength I M_l 4439.331 → 4391.516, 3250.283 → 3202.468, 4499.406 → 4451.591; Service I 2415.203 → 2363.400, 1735.747 → 1683.944) and `bsl-abut-length.mjs` (4499.406 → 4451.591, 4725.755 → 4677.940).
  - The main-comparison tests `bsl-inputcheck`, `bsl-drawings`, `project-library --tool bsl` and `list-input --part bsl` differ from the pre-merge main exactly in the two abutment units of each project (combine, comps, and the brce / wind / temp / eq / combo tabs of the first and last unit, plus the Summary). Every pier unit (multi-column, wall, pile bent, hammerhead) and the hand-off payload are identical. Against main after the merge they compare equal.
- **Saved data (§5):** none changed.
- **Decisions (pending engineer review):**
  1. Piers keep the top of the bearings. The code is shared, but the rule and the calculator's convention are for abutments, and a pier's bearing and pedestal height is a lever arm on its cap and columns.
  2. CE is not moved (6 ft above the deck, like BR).
  3. FR, SH and EQ inertia move with TU, WS and WL as bearing-delivered forces.
  4. The vertical couples stay referred to the top of the bearings.
- **Other copies:** none.

## 2026-11-11 — PR: subloads-pae-loc (PR #1411: https://github.com/mlococo88/All-Structural/pull/1411) — seismic earth pressure location option (a)–(d) for abutments (SLPL; engineer-approved 2026-11-11)   [§4 only when (b), (c) or (d) is chosen; default (a) = as before]
- **Request:** a "Seismic earth pressure location" choice with the Abutment Calculator's four options, in the same order and with the same values (`seismic.hEQmode`: 'sw', 'static', 'comb', 'nonyield'; `hAEr` for (c)). In SubLoads they are `P.br.hEQmode` and `P.br.hAEr` (Bridge tab, Earth loads section).
- **Where:**
  - `earthAbut`: the seismic block, anchor `const loc = paeLocOf(), zInc =`.
  - Helpers `PAE_LOC`, `paeLocOf`, `paeZc` and `paeLocTxt` (before `fillEarth`).
  - `paneBridge` wrapper (the field, the hAEr input and the note); input check row `br.hAEr`.
  - Earth loads tab note (anchor `'Seismic earth location:'`); Report (`paeSub`, anchor `Seismic earth pressure location`).
- **Before:**
  `add({ ... ΔPAE, virtual back plane ..., z: zb + hr * H });  add({ ... ΔPAE, stem and backwall ..., z: zt + hr * soilH });`
- **After:**
  `const qV = zInc(PAE, VP.Pa, H, VP.z), qS = zInc(PAEs, ST.Pa, soilH, ST.z);` then `z: zb + qV.zi` and `z: zt + qS.zi`. Here `zInc` returns `{ zi: hr·h }` for 'sw'. Otherwise it returns `zc = max(paeZc(loc)·h, z_s)` and `zi = (P_AE·zc − P_A·z_s) / (P_AE − P_A)`, with paeZc = 1/3 ('static'), hAEr or 0.5 ('comb'), or 0.5 ('nonyield').
- **Governing provision:** AASHTO LRFD 10th Ed. C11.6.5.3 (Seed and Whitman 0.6h past practice; combined resultant at h/3, not below the static resultant, or 0.4h to 0.5h) and C11.6.5.4 (h/2, nonyielding wall).
- **Check case:** default project, Abut. 1, A_s 0.15 (site class D). k_h 0.075, K_AE 0.3517, H 20 ft, L 46.070 ft; P_AE 388.819, P_A 339.728 at 6.667 ft, ΔP_AE 49.091 kip.
  - (a): z_Δ 12.000, M 589.093, EE I M_l max 4210.395 (unchanged)
  - (b): z_c 6.667, z_Δ 6.667, M 327.274, EE I 3948.576
  - (c) 0.5: z_c 10.000, z_Δ 33.068, M 1623.338, EE I 5244.639
  - (c) 0.45: z_c 9.000, z_Δ 25.148, EE I 4855.820
  - (d): as (c) 0.5
- **How verified:** main-vs-branch probe (default, slab, slab + LL, slab MassDOT, A_s 0.15, A_s 0.15 + slab): 0 differences.
- **Tests:**
  - New `tests/smoke/bsl-pae-loc.mjs`.
  - `bsl-inputcheck` / `bsl-drawings` strip the new note text and the input-check range on both sides.
  - `list-input --part bsl` re-baselined to origin/main f572c90. 5d8eeba → 8d82112 passed it at each merge. 8d82112 → f572c90 is SLFH #1410 only (§4: abutment moments, and its Report subsection). The new Bridge-pane field and its input-check range are stripped from the readout.
- **Saved data (§5):** new optional `P.br.hEQmode` and `P.br.hAEr`; absent = (a). Saved projects are unchanged.
- **Decisions (pending engineer review):**
  1. Bridge-wide, like `br.hEQr`.
  2. (a) keeps the entered `br.hEQr` (default 0.6).
  3. (d) changes the location only (the M-O magnitude with the project's k_h).
  4. The static-resultant floor applies to (b), (c) and (d), as in the calculator.
- **Open item (hand-off):** `shared/abutment-def.js` `fromSubLoads` sends `seismic.hEQmode: 'ratio'` (fixed), and the SubLoads receiver maps only `hEQr`. Mapping `P.br.hEQmode` / `hAEr` both ways (the values are already the calculator's) is a change to the shared hand-off file, left to the exchange work.
- **Other copies:** the Abutment Calculator has its own implementation (SEL, #1409).

## 2026-11-11 — PR: fix/abut-subloads-map (PR #1412: https://github.com/mlococo88/All-Structural/pull/1412) — abutment exchange: LS with the slab and the seismic earth pressure location mapped both ways (ABXM)   [no SubLoads result changes on load; a pull can now write earth.lsRed (Approach slab group, ticked by default) and P.br.hEQmode / hAEr (Bridge-wide group, unticked): §4 callout in the PR]
- Closes the open item of the SLPL entry above (hand-off `hEQmode` fixed to 'ratio').
- **Where / before → after:**
  - `abutDefOf(k)` (anchor `return SharedAbutmentDef.fromSubLoads({`): `br: { …, hEQr: nz(b.hEQr) || 0.6 }` → `br: { …, hEQr: nz(b.hEQr) || 0.6, hEQmode: paeLocOf(), hAEr: b.hAEr }`, plus `lsRem: e.asOn === 'yes' ? lsSlabRem(e) : null, lsRef: lsSlabRef() + …`.
  - `patchAbutDefHandoff` `ctxOf(k)`: + `mass: isMass(), lsRedNow: (u.earth || {}).lsRed`. `getU`: P.br.hEQmode absent reads as `paeLocOf()` ('sw') in the review.
  - Review rows show an item's note under its label. Labels: Approach slab group "… and whether the final-state live-load surcharge is removed with it";
    Bridge-wide group "seismic k_h ratio, k_v, seismic earth pressure location and its ratios, concrete w_c (applies to every unit)"; the
    `abutSrc.notes` text for the bridge-wide group likewise.
- **Governing provision / check case / decisions:** see `fixlog/shared-abutment-def.md`, same PR (SubLoads default Abut. 1: (a) → (c) 0.45:
  EE I M_l max 4210.395 → 4855.820; LS removed → kept: Strength I M_l max 3202.468 → 4391.516 kip-ft).
- **How verified:** tests/smoke/abutment-subloads-exchange.mjs (part C1: calculator (c) 0.45 + LS kept → P.br.hEQmode 'comb', hAEr 0.45, earth.lsRed 'no', z_c = 0.45H), and the SubLoads tests listed in the PR.

## 2026-11-11 — PR: sl-baseline (PR #1413: https://github.com/mlococo88/All-Structural/pull/1413) — results regression baseline (tests/bsl-compare.mjs, tests/baselines/bsl.json)   [test only: the tool file is unchanged]

- **Where:** `tests/bsl-compare.mjs` (new), `tests/baselines/bsl.json` (new), `tests/projects/bsl/*.json` (new: water_wall, pile_ham_massdot, abut_coulomb, rect_indiv, skew30), `tests/README.md`.
- **What:** six projects (the built-in default and five built from it) are opened with the tool's own `openProject`; every unit's load components per limit state (`comboComps`), combinations (`combine`), concurrent sets, the foundationLoads payload at every level, the abutmentLoads payload, the input checks, every output tab's value cells for every unit and the Report's values are hashed per section and compared with the baseline recorded on origin/main 470b5cb.
- **Run:** `node tests/bsl-compare.mjs --baseline tests/baselines/bsl.json` (regression); `node tests/bsl-compare.mjs --text` (main vs branch with the display text, for display-only PRs).
- **Check case:** the Strength I LL factor 1.75 changed to 1.7500001 in a copy: 16 sections of `default` differ (exit 1); the unchanged tool: all identical.
- **Re-record** only after a change on main that is meant to move a result: `node tests/bsl-compare.mjs --a origin/main --record-baseline tests/baselines/bsl.json`.
- **Decision (pending engineer review):** numbers only in the baseline (not prose), so display-only PRs do not re-record it.

## 2026-11-11 — PR: sl-layout-parity (PR #1414: https://github.com/mlococo88/All-Structural/pull/1414) — layout parity with the Abutment Calculator (SLGP) and twelve input tabs (SLIT, engineer request 2026-11-11)   [display only: no computed value, saved field or hand-off changes; two new per-browser UI keys]

- **Where:** markup `<aside id="slDashCol">` before `.side` and `<div id="slSplit">` before `main.main`; the `#itabs` buttons (anchor `SLIT (2026-11-11, engineer request): twelve input tabs`); CSS block `SLGP (2026-11-11, layout parity`; the script block `SLGP (2026-11-11): layout parity with the Abutment Calculator` at the end of the body (wraps buildTabs, buildSide, recompute, showTab, selectUnit, slrDoc).
- **Check summary column** (from 1200 px, hidden in print): input checks (SubLoadsInputCheck.collect), Summary checks (MODEL.C counts), and per unit the Strength / Extreme Event envelope at its lowest resultant level (`combine(k).env`, `fv()` format, governing limit state), each line a link to the tab that works it. Collapsed (42 px) when no choice is stored and the window is narrower than 1800 px, so the Combinations table still fits at 1440 px (bsl-layout); open (240 / 280 px) otherwise. Key `subloads_dashCollapsed_v1` ('1' / '0').
- **Numbering:** input tabs I-1 … I-12, their sections I-n.m in the order shown; output tabs "n · Name" (order and names unchanged).
- **Grab bar** (wider than 900 px; pattern of apps/steel-bridge/ui/splitter.js): `--side-w` on `.app` = r × (app width − summary column), clamped to input ≥ 300 px and output ≥ 480 px; key `subloads_splitRatio_v1`; no key = 360 px as before; arrows, Page Up / Down, Home / End, Enter or double-click resets.
- **Input ID:** djb2 / ×31 hash (the Abutment Calculator's) of P without `ui` and `meta.date`, keys sorted, empty load-factor cells and empty objects dropped; header and Report title block ("Input ID" row). Same project → same ID after a reload.
- **Twelve input tabs (SLIT):** Project (plus Owner and analysis options), Bridge (spans, supports, cross-section, sidewalks), Reactions, Units, Live load (live load, braking and centrifugal, curve), Wind, Temperature, Water and ice (per unit), Earth loads (bridge-wide factors, then each unit's backfill / approach slab), Seismic, Collision (per unit), Factors and analysis (force distribution, load-factor table). Implementation: the four panes are built as before (P.ui.itab set to that pane) and their sections moved by title (`SECT`); a section that mixes tabs (a unit's "More options") has its fields moved by path (`tabOfPath`). P.ui.itab keeps the old ids for the old four tabs, so saved projects need no migration. Error badges per tab from `tabOfPath`; an input-check link sets the error's tab (and unit) before the tool's own handler (capture listener). A unit button on a per-unit loading tab keeps that tab.
- **Before / After:** layout only; every result identical: `node tests/bsl-compare.mjs --baseline tests/baselines/bsl.json` ALL IDENTICAL; `--text` main vs branch: only `bsl.text.report` differs, by the one line "Input ID: …" per case.
- **Tests:** new `tests/smoke/bsl-gap-layout.mjs`; `bsl-inputcheck.mjs`, `bsl-drawings.mjs` and `list-input.mjs` (bsl) allow the Input ID line; `list-input.mjs` (bsl) reads the bridge-wide fields' values over every input tab instead of the Bridge pane's text.
- **Decisions (pending engineer review):** the column collapsed by default below 1800 px (the Combinations table must fit at 1440 px); the unit "More options" friction μ stays on Units, its vessel and ice fields go to Collision and Water and ice; "Owner and analysis options" on Project; the tab label "Water and ice" (the section's name) for "Water, ice and scour".

## 2026-11-11 — PR: sl-show-work (PR #1416: https://github.com/mlococo88/All-Structural/pull/1416) — show the work on the load tabs (SLWS, CLAUDE.md §6); the Report's step labels with subscripts   [display only: no computed value, saved field or hand-off change; shared/report.js unchanged]

- **Where:** the script block `SLWS (2026-11-11, CLAUDE.md §6 "show the work and link to it"` at the end of the body (wraps renderTab and slrRender).
- **What:** each load tab (Dead load, Earth loads, Live load, Braking and centrifugal, Wind, Temperature, Water and scour, Ice, Seismic, Vessel collision, Vehicle collision, Combinations) ends with a "Worked steps" card for the selected unit: the Report's own step objects read from `slrModel()` (built once per MODEL), grouped by topic (`SharedSteps.groupsHTML`, KaTeX): the combination of every limit state worked symbolically, with the values substituted and the result (Combinations); BR / CE / wind / temperature parameters (bridge-wide, scope `bw`); each unfactored load at the resultant with its source and case (scope `l<k>`); wind on the substructure components (`w<k>`). Each topic has "see §n.m" (`SharedReport.ref` on the built model; a click opens the Report and `SLR.api.jump`s to the step); a line at the top of the tab links to the card. The card is added to the tab's DOM after renderTab, not to the tab's HTML, so the Report's calculation package (slPkgChapters reads the render functions) is unchanged. No card while results are blocked.
- **Report labels:** after the viewer renders (and on lazy items via a MutationObserver, and for print in beforeprint) the text nodes of `.rp-d` (step labels), `.rp-tt` and `.rp-tsum` (topic titles and result lines) with `M_t`, `M_l`, `V_t`, `V_l`, `P_…`, `H_n` … are set as `M<sub>t</sub>`; `SharedReport.text` (plain text) keeps `M_t`, as the other tools'. shared/report.js not changed, so no other tool is affected.
- **Before / After:** every computed value identical: `bsl-compare --baseline` ALL IDENTICAL; `--text`: the Report text and storage identical; the load tabs' text gains the top line and the card only (main's tab text is contained unchanged).
- **Check case:** default project, Pier 1, Combinations card, Strength I: P_max = γ DC + γ DW + γ EV + γ_LL(LL + IM) = 1.25·1659.58 + 1.50·145.70 + 1.35·248.60 + 1.75·494.59 = 3494.2 kip (the Report §5.3 step; the Combinations table value 3,494.2).
- **Tests:** new `tests/smoke/bsl-show-work.mjs`; bsl-inputcheck, bsl-drawings, list-input (bsl) leave the card out of the compared tab text (and list-input reads the Report's subscripts as `_t`).
- **Decision (pending engineer review):** the worked steps sit in one card at the end of each tab (with a link at the top) rather than beside each table cell: the steps are the Report's, per limit state and load, and the tables keep their layout (§6 "preserve layout").

## 2026-11-11 — PR: sl-graphics (PR #1418: https://github.com/mlococo88/All-Structural/pull/1418) — tab graphics in the Steel Bridge option C style (SLGX) and tooltips on every input (SLTT)   [display only: no computed value, saved field, hand-off or DXF change]

- **Where:** `const LAY_VK = {` and `function svgOf(d, o = {})` (option `vk`, `wide`; local `LAY` = `window.LAY_BASE` or the vk palette; text halo `paint-order="stroke"`; the svg wrapped in `<div class="vk-dwg-box">`); `window.LAY_BASE = LAY;` before `class Dwg`; the svgOf calls of geometryHtml (plan, elevation `{ vk: true, wide: true }`, unit elevations), the Live load arrangement and diagramCard (`vk: true`); the plan legend colours #DC6B2F / #2563EB; `const GEO_TS = 1.6;` (was 1.5; Geometry tab on screen only); CSS block `SLGX (2026-11-11)`; script block `SLTT (2026-11-11` (wraps buildSide: tips()).
- **Before / After:** colours, text sizes on screen and titles only. `bsl-compare --baseline` and `--text` ALL IDENTICAL; the downloaded DXF identical to origin/main (tests/smoke/bsl-graphics.mjs).
- **Check case:** skew30 project, Geometry plan smallest label 9.94 px → 10.6 px at 1440 px; default project at 390 px: plan smallest label ≈ 4 px → 8.6 px, Pier 1 elevation 3.6 px → 10.3 px.
- **Not done:** the response spectrum and influence-line SVGs (custom drawings) keep their style.
- **Decisions (pending engineer review):** bearing colours of the palette (fixed orange, expansion blue) on screen; graphics scroll sideways in their box on a phone; LL arrangement and load diagrams keep their max heights at 1440 px (labels about 7 px, as before).

## 2026-11-11 — PR: sl-fdx-copies (PR #1419: https://github.com/mlococo88/All-Structural/pull/1419) — per-project copies of the foundationLoads send (SLFC; HANDOFF.md §5.1)   [no calculation; storage: new keys only]

- **Where:** the foundation loads hand-off IIFE, function `send(how)`, after the anchor `localStorage.setItem('bridgeSuite.v1.' + CH + '.by.' + SID, JSON.stringify(r.payload));`.
- **Before:** the send wrote the channel key and `bridgeSuite.v1.foundationLoads.by.subloads`. **After:** also `if (window.SharedHandoffStore) SharedHandoffStore.send({ storage: localStorage, channel: CH, producer: SID, payload: r.payload, fetch: (u, i) => window.fetch(u, i) }).catch(() => { });` → `bridgeSuite.v1.foundationLoads.by.subloads.<project id>` (and the Cloud sync upload), as abutmentLoads (#1405).
- **Check case:** default project named "Bridge A", Pier 1 sent: the three keys hold the same payload (element "Pier 1"); "Bridge B" / Pier 2 adds its own copy; "Bridge A" / Abut. 1 replaces A's copy (tests/smoke/bsl-fdx-copies.mjs).
- **Receivers:** Pile Designer and Spread Footing have no §5.1 picker (they do not load shared/handoff-store.js): unchanged, they read the channel key as before. Open item: their picker.

## 2026-11-11 — PR: fdx-perunit (PR #1424: https://github.com/mlococo88/All-Structural/pull/1424) — per-unit copies of the foundationLoads send (FPU)   [no calculation; storage: new keys only]

- **Where:** foundation loads hand-off IIFE, `send(how)`, anchor `// SLFC (2026-11-11): per-project copy` (replaced by `// FPU (2026-11-11): a copy per unit`).
- **Before:** `if (window.SharedHandoffStore) SharedHandoffStore.send({ storage: localStorage, channel: CH, producer: SID, payload: r.payload, fetch: (u, i) => window.fetch(u, i) }).catch(() => { });`
- **After:** `if (window.SharedHandoffStore) { const HS = window.SharedHandoffStore, o = { storage: localStorage, channel: CH, producer: SID, payload: r.payload, fetch: (u, i) => window.fetch(u, i) }; HS.send(Object.assign({ unit: HS.unitId('support-' + (r.payload.element.unitIndex + 1)) }, o)).catch(() => { }).then(() => HS.send(o)).catch(() => { }); }`
- **Check case:** "Bridge A": send Pier 1 then Abut. 1 → `.by.subloads.~Bridge A.support-2` = Pier 1's payload, `.support-1` = Abut. 1's, `.by.subloads.~Bridge A` = Abut. 1's (last); with Cloud sync the three files on GitHub (tests/smoke/bsl-fdx-copies.mjs). `bsl-compare --baseline` ALL IDENTICAL.
- **Decisions (Decided by the engineer, 2026-11-13 (US Eastern date): confirmed as built):** (1) SubLoads unit id = support number `support-<n>` (not the name); (2) the per-project copy `.by.subloads.<pid>` (last unit) is still written and uploaded after the unit copy, for backward compatibility; (3) the Abutment Calculator writes one copy per project, per unit (the SubLoads unit name `S.subloadsSrc.abutment`) when the project was pulled from a SubLoads abutment; (4) "older" is per project and unit; (5) the picker default is the unit last pulled into the open project, read from the existing saved source record (nothing new saved); (6) the upload queue's `pid` field holds the copy id (format unchanged).
- **Calculations:** none (§4 not engaged): a pull of any copy imports exactly the payload that unit's send produced; main-vs-branch probes identical (PR description).
- **Saved data (§5):** new prefixed keys only (`bridgeSuite.v1.foundationLoads.by.<producer>.<project id>.<unit id>`, and `.by.abutment.<project id>`); no existing key or format changed.
- **Other copies:** none.

## 2026-11-12 — PR: subloads-seis-default-b (PR #1436: https://github.com/mlococo88/All-Structural/pull/1436) — seismic earth pressure location: new projects on (b) combined P_AE at H/3 (SDB; engineer decision 2026-11-12)   [§4: results change for NEW projects with a ground motion entered only; saved files unchanged; no migration change]
- **Engineer decision (2026-11-12):** the default for NEW projects is option (b) "combined P_AE at H/3, not lower than the static resultant (C11.6.5.3)", not (a) Seed & Whitman, here and in the Abutment Calculator (PR #1435). The options, their order and their calculations are unchanged.
- **Decided by the engineer, 2026-11-13 (US Eastern date):** option (b), combined P_AE at H/3, is the default for NEW projects (not (a) Seed & Whitman); saved projects unchanged.
- **Where / before → after:**
  - New global `function newProjP() { const p = defP(); p.br.hEQmode = 'static'; return p; }` after `paeLocOf` / the SLPL comment (comment extended).
  - Start (anchor `(function start() {`): before `P = defP();` after `P = newProjP();` (the tool opened with no autosave).
  - Project bar `newProject` (anchor `newProject: () => { const v = P.ui; P =`): before `P = defP();` after `P = newProjP();`.
  - `defP()` NOT changed: it is also the merge base of every open path (`openProject`, autosave start, Undo / Redo, the saved-project comparison), so a file saved without `br.hEQmode` still opens on (a) ('sw', `paeLocOf`), exactly as before. `migEHEQ` not changed.
  - Notes (§6): Bridge pane location note, before `… (AASHTO LRFD 10th Ed. C11.6.5.3, C11.6.5.4). Worked on the Earth loads tab …` after `… C11.6.5.4). Option (b) is the default for new projects (engineer decision 2026-11-12); a project saved before the option existed keeps (a). Worked on …`; Report "Seismic earth pressure location" note: `… as in the Abutment Calculator; option (b) is the default for new projects (engineer decision 2026-11-12). Worked on the …`.
- **Exchange (`shared/abutment-def.js`, #1412): not changed.** `fromSubLoads` sends `paeLocOf()` (the stored option; absent 'sw'); a new project now sends 'static'. `fromCalc` likewise sends the calculator's stored mode.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 11.6.5.3 and C11.6.5.3 (combined P_AE at h/3, not lower than the static resultant; Seed & Whitman 0.6h as past practice).
- **Check case:** the default project has no ground motion (k_h = 0), so its results do not change; its stored `br.hEQmode` (undefined → 'static') and the hand-off definition (`seismic.hEQmode` 'sw' → 'static') do. Default project, Abut. 1, with A_s = 0.15 (site class D): k_h 0.075, K_AE 0.3517, H 20 ft, L 46.070 ft; P_AE 388.819, P_A 339.728 kip at 6.667 ft, ΔP_AE 49.091 kip.
  - Before ((a)): z_Δ = 0.6 × 20 = 12.000 ft, M_Δ = 49.091 × 12.000 = 589.093 kip-ft; EE I M_l max (bottom of footing) 4210.395 kip-ft.
  - After ((b)): z_c = max(20/3, 6.667) = 6.667 ft, z_Δ = (388.819 × 6.667 − 339.728 × 6.667)/49.091 = 6.667 ft, M_Δ = 327.274 kip-ft (−261.819); EE I M_l max 3948.576 kip-ft.
- **Baseline:** `tests/baselines/bsl.json`, case `default` only: `bsl.inputs` 11088c9f6c38 → d4ff310556b9 (`.br.hEQmode` undefined → "static") and `bsl.pay.abutmentLoads` 480cd495a3f4 → 9f49b49ae8a7 (`.abutments[0|1].definition.seismic.hEQmode` "sw" → "static"); every other section and case identical (main-vs-branch run lists exactly these).
- **How verified:** `bsl-compare` main vs branch: the default case differs only as above; the 5 project files (opened with `openProject`) identical. `tests/smoke/bsl-pae-loc.mjs`: new project (start and `newProjP`) on (b) with the hand values; defP without the field; files on each option and without the field reopen on their option; the default notes. `abutment-subloads-exchange.mjs` C1: the new SubLoads project is on (b) before the pull. `list-input --part bsl` (main vs branch) differs only in `br.hEQmode` (stored) and the hidden ΔP_AE height/H field (shown only for (a)).
- **Saved data (§5):** no key or format change; files without the field keep (a).
- **Other copies:** the Abutment Calculator (`defaultState().seismic.hEQmode`), PR #1435 (SDB).

## 2026-11-12 — PR: sl-graphics-2 (PR #1438: https://github.com/mlococo88/All-Structural/pull/1438) — the response spectrum and the influence line in the SLGX style, every tab-graphic label 10 px or more (SLGX2; engineer decision 2026-11-12)   [display only: no computed value, saved field, hand-off or DXF change]
- **Decided by the engineer, 2026-11-13 (US Eastern date):** all three graphics changes are done (response spectrum, influence lines, every tab-graphic label at least 10 px), as built here. The "pending engineer review" decisions below are not part of this confirmation and stay as listed.

- **Where:**
  - CSS block `/* SLGX2 (2026-11-12): the response spectrum and the reaction influence line in the same style` (after the SLGX print rule): `svg.vk-chart` (width 100 %, max 820 px; Barlow Semi Condensed; text halo), `.sl-spec-row` / `.sl-spec-fig`, phone `min-width: 680px` in the sideways-scrolling box, print `max-width: 7in`. SLGX phone rule: `.vk-dwg-box.vk-wide > svg.dwg { min-width: 760px; }` → `920px` (the Geometry plan / elevation, 8.6 → 10.4 px at 390 px).
  - `function specSvg(S0, marks)` rewritten (was 640 × 230, 11-unit text, red/green marks with `L 0.62 s` labels): 720 × 336 in a `.vk-dwg-box`, `svg.vk-chart.sl-spec`; navy curve `S0.Csm(T)` (unchanged), the 22 entered points, the S_D1 period range 1 to `S0.Tmax` s shaded; marked with labels: A_s = `S0.As`; S_a(1.0 s) = `S0.Sa1`; max T·S_a = `S0.pk.TSa` at `S0.pk.T`; title line `S_D1 = max(0.90 × S0.pk.TSa, S0.Sa1) = S0.SD1, Seismic Zone S0.zone (3.10.6)`; each segment's `long.: T_m = s.TL s, C_sm = s.CL` / `trans.: T_m = s.TT s, C_sm = s.CT` (the Uniform load method table's values, f3) with a dashed line to the axis; labels stacked apart with leaders.
  - `function eqSpecCard`: the flex row → `<div class="sl-spec-row">`, the chart in `<div class="sl-spec-fig">` (full width under the S_a table, was beside it at about 445 px) with the marks above and the note "Dots are the 22 entered S_a values; C_sm is linear between them. T_m and C_sm of each segment from the Uniform load method table below; S_D1 and the zone are worked on the seismic zone card" (link `eqLnk`, §6).
  - `function ilCard(k)`: the svg (760 × 170, 10-unit text, blue fill) → 760 × 276 `svg.vk-chart.sl-il` in a `.vk-dwg-box`: positive area blue, negative orange, navy line, 1.0 and 0 ticks, supports slate (selected blue, bold), names on a second row where they would overlap, `max` / `min` ordinate dots and labels, legend `positive area A ft` / `negative area B ft` (A, B as the note, now computed before the svg). The note text unchanged.
  - `function vkFit(make, hMax)` and `const VK_MINPX = 10.5;` new after `svgOf`: the text scale `ts` that gives the smallest label 10.5 px when the graphic is 860 px wide and at most hMax px high (up to 8 passes, ts ≤ 3).
  - `function unitDwg(G, UG, k, o = {})`, `function llDwg(G, UG, k, arr, o = {})`, `function loadDwg(k, set, o = {})`: text height `h × (o.ts || 1)`. Called with `{ ts }` only through vkFit in geometryHtml (unit elevations), llHtml (Governing arrangement) and diagramCard (load diagrams; max height 480 → 640 px). The DXF / Drawings calls (`unitDwg(G, UG, k)`, `loadDwg(k, s)`, `llDwg(G, UG, k, B[q][key])`) unchanged.
  - loadDwg with `o.ts` (screen and Report only): each force tagged with its number at the arrow (tags moved down where they would touch) and listed under the drawing (`1  at bearings: Ht 65.2 k, Hn 17.5 k back`), the legend note in three lines; without `o.ts` (DXF) the labels at the arrows exactly as before.
- **Before / After (default project with the bsl-drawings S_a set, 1400 px / 390 px, smallest label):** Live load arrangement 7.6 / 8.5 → 10.6 / 12.2 px; load diagrams 6.9 / 8.5 → ≥ 10.5 / 10.7 px; unit elevations 9.3 / 10.3 → 10.7 / 10.7 px; spectrum 7.6 / 5.4 → 14.8 / 12.3 px; influence line 10.0 / 4.1 → 14.0 / 11.6 px; Geometry plan at 390 px 8.6 → 10.4 px. Report figures in print ≥ 7.3 pt (PDF). Wind diagram of Pier 1: the overlapping force labels ("at bearings …" over "cap …" and "Top of cap") replaced by tags 1 to 5 and the list.
- **Check case (values shown, all read from the tab):** default project, S_a as tests/smoke/bsl-drawings.mjs, site class D, Pier 1: A_s = 0.180; S_a(1.0 s) = 0.140; max T·S_a = 0.140 at 1 s; S_D1 = max(0.90 × 0.140, 0.140) = 0.140, Zone 1; trans.: T_m = 0.230 s, C_sm = 0.364; long.: T_m = 0.615 s, C_sm = 0.228 (the Uniform load method table: same). Influence line Pier 1: max 1.000, min −0.118, positive area 147.9 ft, negative area −8.4 ft (the note: same).
- **How verified:** `bsl-compare --baseline tests/baselines/bsl.json` ALL IDENTICAL (6 cases); check-syntax; every bsl-* smoke test; new `tests/smoke/bsl-graphics2.mjs` (5 projects at 1400 and 390 px: every label ≥ 10 px and no overlapping labels in 64 to 69 tab graphics, no page scroll; the spectrum labels equal the tab's own values; the influence line's areas equal the note; Report figures ≥ 7.5 px in print; 0 console errors); `bsl-graphics.mjs` (DXF identical to origin/main); `project-library --tool bsl`. `bsl-drawings.mjs` / `bsl-inputcheck.mjs`: the tab text comparison with origin/main now leaves out svg text and the spectrum figure with its note, and the Report text leaves out the new note (display).
- **Not done / pending engineer review:** the AASHTO LRFD 10th Ed. ground motion has no S_DS, T_0 or T_S (3.10.4.1: the 22 AASHTO-USGS S_a values); the tool computes none, so none are marked. Text scale assumes the box 860 px wide: at desktop widths below about 1400 px some labels can be under 10 px. The S_a table on the Seismic tab now spans the card width (the chart below it).
- **Saved data (§5):** none changed. **Other copies:** none.

## 2026-11-15 — PR: PSBF (PR #1577: https://github.com/mlococo88/All-Structural/pull/1577) — the new PS Bridge app (apps/ps-bridge) as a sender of bridge geometry and of every girder line's reactions; a concrete girder section does not update the steel K_g estimate   [hand-off listing and one option only: no calculation, saved-field or format change]
- **Request:** PS Bridge batch F (F1, F2): the PS Bridge app sends `superGeometry` (HANDOFF.md §4.14) and `superReactions` with `allGirders` (§4.4) as the Steel Bridge app does; the receiver lists its copies (cross-tool connection, CLAUDE.md §7 exception; fixlog/ps-bridge.md batch F1/F2).
- **Where / Before / After:**
  - Reactions IIFE `patchRxHandoff`, `newOK` (anchor `return SubLoadsPicker.newer(CH, SCH, BY.concat(`) and `pull` (anchor `title: 'Pull superstructure reactions', producers: BY.concat(`): before `BY.concat(['steelbridge'])` after `BY.concat(['steelbridge', 'psbridge'])` (the PS Bridge app's per-project copies `superReactions.by.psbridge.<project id>` are listed; its `.by.psbeam` copy was already).
  - `hoRow` of the reactions (anchor `id="rx-pull" title="`): the tooltip names the PS Bridge app (one line or every girder line) and the Steel Bridge app. Button text unchanged.
  - Geometry IIFE `patchGeoHandoff` (anchor `const CH = 'superGeometry', SCH = 'bridge-super-geometry', PRODS =`): before `PRODS = ['steelbridge']` after `PRODS = ['steelbridge', 'psbridge']`; new `const concrete = p => !!(p && p.section && p.section.material && !/steel/i.test(String(p.section.material)));`.
  - `pull` (geometry): before `legacy: [{ key: NS + CH, via: 'latest hand-off' }, { key: NS + CH + '.by.steelbridge', via: 'copy from steelbridge', producer: 'steelbridge' }],` after `legacy: [{ key: NS + CH, via: 'latest hand-off' }].concat(PRODS.map(id => ({ key: NS + CH + '.by.' + id, via: 'copy from ' + id, producer: id }))),`; the empty message names the PS Bridge app.
  - `renderGeo`: the "Live-load distribution" block: when `concrete(p)` the box is disabled with the text "The girder section sent is prestressed concrete; SubLoads estimates K_g of the skew correction (Table 4.6.2.2.3c-1) from a steel girder shape, so the live-load girder data is not updated from it. …" and the K_g it keeps; otherwise the block exactly as before.
  - change handler (anchor `else if (w === 'lldf') GD.lldf =`): before `!!t.checked` after `!!t.checked && !concrete(GD.p)`; `applyGeo` (anchor `const D = GD; if (!D || !D.c.ok) return false;`): + `if (concrete(D.p)) D.lldf = false;` before `const pl = plan();`.
  - `hoRow` (geometry): "from the Steel Bridge app or the PS Bridge app (bridgeSuite.v1.superGeometry)"; the button title likewise; button text "Pull geometry from Steel Bridge Design" unchanged (the Steel Bridge app's alert names it).
- **Problem:** the PS Bridge app's geometry and per-project reaction copies would not be listed; a concrete section would have fed the steel-shape K_g estimate when the option was ticked.
- **Governing provision:** none changed. AASHTO LRFD 10th Ed. Table 4.6.2.2.3c-1 / Eq. 4.6.2.2.1-1 (K_g) only named in the note: with a concrete section the K_g in use is kept (as the option off), more correct than a steel-shape estimate.
- **Check case:** PS Bridge new project (BT-72, 120 ft, 5 girders) sent; SubLoads default project renamed "New prestressed bridge": Pull geometry → picker preselects it → review: option disabled, K_g kept 1,110,247 in⁴ (the estimate in use, pinned as with the option off) → Apply: spans [120], 5 girders, d 72, bf 42, tf 6, tw 6 in, units Abut. 1 / Abut. 2, `P.geoSrc.producer` "PS-Beam", `lldf` false. Pull reactions → dialog "each girder to the girder with the same number" → P.rx.data at both abutments: G1 105.785 / 7.200 / 11.700, G2…G4 114.785 / 7.200 / 11.700, G5 105.785 / 7.200 / 11.700 kip (DC1 / DC2 / DW), `byNumber` true.
- **How verified:** tests/smoke/ps-bridge-subloads.mjs (PS as the sender), tests/smoke/geometry-handoff.mjs (Steel → SubLoads, unchanged), tests/engine/psbridge-subloads.test.mjs (the reactions `check` and the geometry `check` / `concrete` cut from this file run on both apps' payloads), bsl-compare (see the PR).
- **Saved data (§5):** none changed (P.geoSrc / P.rxSrc as before). **Other copies:** none.

## 2026-11-23 — PR #1683: https://github.com/mlococo88/All-Structural/pull/1683 (claude/psb-subloads-items) (SRP) — the separate items of a PS Bridge reactions hand-off: utilities taken out of DC1 and carried on their own, the pedestrian reaction shown for information (cross-tool PR with the PS Bridge app; no load factor changed)
- **Request (engineer, 2026-11-23, approved):** the PS Bridge app sends its pedestrian reaction and utility reactions as separate optional items (HANDOFF.md §4.4 "Separate items"; fixlog/ps-bridge.md SRP). Show them where received reactions are listed and apply the load factors this tool already has for those load types; an old payload must load exactly as today; no double count; no load factor changed.
- **Where:** `Bridge Substructure Loading.html`, IIFE `patchRxHandoff` (and the utilities block after it).
  - `check(p)`: anchor `const warns = [], labels = [], sups = []; let hasU = false;` → `const warns = [], labels = [], sups = [], sep = {}, SEPK = ['PL', 'PLmin', 'UT', 'UF', 'UTc']; let hasU = false;`. After the `for (const c of ['UT', 'UF'])` loop (anchor `v[c.toLowerCase()] = n * kf; hasU = true; }`), added: read `g.separate` when present (an object; each of PL, PLmin, UT, UF, UTc a finite number × the force conversion, else the payload is refused; a girder with both top-level UT / UF and `separate` is refused): `if (o.UT != null || o.UF != null) { const d = (o.UT || 0) + (o.UF || 0); v.dc1all = v.dc1; v.dc1 = v.dc1 - d; if (o.UT != null) v.ut = o.UT; if (o.UF != null) v.uf = o.UF; hasU = true; sep.u = true; … }`, `if (o.UTc != null) { v.utc = o.UTc; sep.utc = true; }`, `if (o.PL != null || o.PLmin != null) { v.pl = o.PL || 0; v.plmin = o.PLmin || 0; sep.pl = true; }`. Return: `{ sups, labels, warns, hasU, ...(sep.u || sep.utc || sep.pl ? { sep } : {}) }` (before: `{ sups, labels, warns, hasU }`).
  - `renderDialog()`: anchor `if (hu) h += \`<p style="margin-top:6px"><b>MassDOT utilities from GirderDetail</b> are adopted`: that paragraph only when the utilities are not separate items; new block `#rxh-sep` explaining UT / UF (taken out of DC1, carried as their own values), UTc (inside DW, stays) and PL (information only, with this tool's own sidewalk state); table columns "UTc (in DW)" and "PL (info)" after UT / UF (`xk`).
  - `applyDialog()`: `if (D.c.sep) rec.separate = sepRec(D);` before `P.rxSrc = …`. New before `function pull()`: `plOwn()`, `plOwnTxt()`, `sepRec(D)`, `sepTxt(rec, k)`, and a wrapper of `checks(G, UG)` adding `['warn', 'Pedestrian load', …]` when a source record carries pedestrian reactions > 0 and no sidewalk wider than 2 ft is entered.
  - `srcText(rec, k)`: "utilities" instead of "MassDOT utilities from GirderDetail" for a record with `separate.fromDC1`, and `sepTxt(rec, k)` appended.
  - Utilities block: new `uSep(k)`, `uName(k)`; the table heading under each support and `utTxt(k)` use `uName(k)` ("Utilities from <producer> (separate items, taken out of its DC1)" for such a source, else "MassDOT utilities from GirderDetail" as before).
- **What is adopted and how it is factored (factors unchanged):** `dc1 = DC1 − UT − UF`, `ut = UT`, `uf = UF`, `dc2 = DC2`, `dw = DW` (UTc stays inside it). In the analysis `ut` is added to DW (the DW factors, Strength I 1.50 / 0.65) and `uf` is its own permanent load (the DC maximum factor where it adds, 0 where it relieves), exactly as for the Steel Bridge app's utilities (SRXU, SRXF, 2026-10-19). Before (and for a payload without the fields): `dc1 = DC1`, so the utilities took the DC factors (1.25 / 0.90). **The factored results change** for a PS hand-off with utilities (CLAUDE.md §4 callout in the PR; AASHTO LRFD 10th Ed. Tables 3.4.1-1, 3.4.1-2): Strength I max up (UT at 1.50 instead of 1.25), Strength I min down (UT at 0.65 instead of 0.90, UF at 0 instead of 0.90). PL: not adopted; this tool's own pedestrian load (sidewalk widths × 0.075 ksf on its influence lines) is unchanged.
- **Governing provision:** none changed. AASHTO LRFD 10th Ed. Table 3.4.1-2 (γ_p for DC and DW), Art. 3.6.1.6 (PL), as already applied; MassDOT LRFD Bridge Manual Part I 3.5.5.2 for the future utility allowance (as SRXF).
- **Check case (made-up bridge; PS Bridge new project, 5 BT-72 at 9 ft, 120 ft, a 6 ft sidewalk with 75 psf, UTN 0.10, UF 0.05, UT 0.06 klf, sent with every girder line):** payload G1 at Abut. 1: DC1 107.585, DC2 15.300, DW 11.070, `separate { PL 4.05, PLmin 0, UT 1.2, UF 0.6, UTc 0.72 }`. After Pull → Apply (each girder to the girder with the same number): `P.rx.data[0][0] = { dc1: 105.785, dc2: 15.3, dw: 11.07, ut: 1.2, uf: 0.6 }`; 105.785 + 1.2 + 0.6 = 107.585 = the DC1 sent; the support totals DC + DW = Σ (DC1 + DC2 + DW) of the payload. Strength I maximum on G1's bearing from these: before 1.25 (107.585 + 15.3) + 1.5 (11.07) = 170.21 kip; after 1.25 (105.785 + 15.3) + 1.5 (11.07 + 1.2) + 1.25 (0.6) = 170.51 kip (UT now at 1.50 instead of 1.25: + 0.25 × 1.2 = 0.30 kip). Strength I minimum: before 0.90 (107.585 + 15.3) + 0.65 (11.07) = 117.79 kip; after 0.90 (105.785 + 15.3) + 0.65 (11.07 + 1.2) + 0 (0.6) = 116.95 kip. `P.rxSrc` last record: `utilities { ut: 12, uf: 6 }`, `separate { fromDC1: true, utc: 7.2, pl: [Abut. 1 G1…G5 4.05, Abut. 2 …] }`. With no sidewalk in this tool: Check "Pedestrian load: … no pedestrian load is in this analysis"; with a 4 ft sidewalk entered: no Check.
- **Old payloads:** a payload without `separate` (every stored payload, every other sender, a PS project without these loads) gives the same `check()` result, dialog, adopted values and source record as before (tests below).
- **How verified:** `tests/engine/psbridge-subloads-sep.test.mjs` (this file's `check()` cut at its anchors: old payload, new payload, Steel's UT / UF form, both forms refused, bad number, kN); `tests/smoke/ps-bridge-subloads-sep.mjs` (7 checks, both pages); `tests/smoke/ps-bridge-subloads.mjs`, `gd-reactions-handoff.mjs`, `geometry-handoff.mjs` (unchanged paths); bsl smokes and `tests/bsl-compare.mjs` (see the PR). Results (PR #1683): check-syntax all pass; engine subset (psbridge tex handoff project paths report-review abutment-def list-input steel-hostale) 71 files, 652 passed, 0 failed; harness B 24 designs, 0 differences; bsl-compare ALL IDENTICAL; 62 smokes pass one at a time (33 ps-bridge, index-ps-ft-dt, 15 bsl-*, 13 other tools that load Substructure Loading); list-input.mjs fails against its 2026-11-06 baseline for tools not changed here, and its bsl / pbd / index parts are identical to origin/main (--a origin/main). Full engine suite not run (shared machine).
- **Saved data (§5):** `P.rx.data` rows: no new key (the existing optional `ut`, `uf`). `P.rxSrc[]` records: new optional field `separate`. No stored key or format changed; a saved project without it reads as before.
- **Decisions (pending engineer review):** (1) **PL is display only**: this tool has a pedestrian load type, but it computes it itself from its sidewalks (as its vehicular live load); it has no input for a received pedestrian reaction, so the received value is shown for comparison and not applied (applying both would count it twice), and a Check warns when none is in the analysis. If the engineer wants the received PL to replace this tool's own, that is an analysis change of its own. (2) UT and UF from the PS Bridge app use the keys and factors of the MassDOT utilities from GirderDetail, whatever the owner (the PS Bridge app offers both loads for every owner). (3) UTc is left inside DW (already at the DW factors), shown in the dialog and the source record only.
- **Other copies:** none.

## 2026-11-24 — BRG-HO PR 2: the Steel Bridge app's pedestrian item separate { PL, PLmin } beside its UT / UF is read (check(); cross-tool PR with apps/steel-bridge; no factored value changes)
- **Where:** `(function patchRxHandoff() {`, `function check(p) {`, anchor `if (g.UT != null || g.UF != null) return { err:`. Before: `if (g.UT != null || g.UF != null) return { err: … both UT / UF values outside DC1 and "separate" items inside DC1 … };` (any `separate` beside top-level UT / UF refused). After: `if ((g.UT != null || g.UF != null) && (sp.UT != null || sp.UF != null)) return { err: … };` (refused only when a utility is in both forms).
- **Effect:** a Steel Bridge app payload with a pedestrian load (UT / UF top-level, `separate { PL, PLmin }`) is read: DC1, DC2, DW, UT, UF exactly as before; PL shown only (dialog column "PL (info)", the source record), as for the PS Bridge app (SRP). The factored results of a Steel hand-off do not change (PL is not applied).
- **Governing provision:** none changed. **Check case:** the default steel bridge with a 6 ft sidewalk (PL 75 psf) and UT / UF rows: `check()` of the payload and of the same payload with the items removed give the same dc1, dc2, dw, ut, uf for every support and girder (tests/engine/steel-bearing.test.mjs); a girder with UT both top-level and in `separate`: refused as before.
- **Saved data:** none changed. **Other copies:** none.

## 2026-11-25 — PR: claude/ps-haunch-handoff (PR #1723: https://github.com/mlococo88/All-Structural/pull/1723) (HHO) — geometry pull: the haunch at the CL bearings when the sender gives it (cross-tool with the PS Bridge app; §4) — NOT MERGED, engineer review
### Request (engineer, 2026-11-25)
"The haunch that gets passed to other apps should get fixed to include the full thickness." The PS Bridge app now sends the optional `deck.haunchBrg` (t_h + Δ_deck, the haunch at the CL bearings) and `deck.haunchMid` beside `deck.haunch` (t_h, its minimum at midspan, unchanged).
### Where (patchGeoHandoff)
- New helper `haunchIn(p)` before the anchor `/* plan(): the new P.br values and the review rows`.
- `plan()`: anchor `ts: r4(p.deck.ts), haunch: r4(...)`; the review row `row('Deck thickness', …); …'Haunch'…`.
- `applyGeo()`: `P.geoSrc` gets the optional `haunchBrg: { v, min, mid }`.
- `srcLine()`: the haunch's source in the Bridge tab line and the report's "Bridge geometry" row. The block's header comment and the `br.haunch` field help.
### Before
```
ts: r4(p.deck.ts), haunch: r4(p.deck.haunch), d: r4(depthOf(D, p)), …
row('Deck thickness', L(b.ts), L(nu.ts), 'in'); row('Haunch', L(b.haunch), L(nu.haunch), 'in');
```
### After
```
const haunchIn = p => { const d = (p && p.deck) || {}, hb = d.haunchBrg, ok = typeof hb === 'number' && isFinite(hb) && hb >= 0;
  return ok ? { v: hb, brg: true, mid: …, min: num(d.haunch) } : { v: num(d.haunch), brg: false }; };
ts: r4(p.deck.ts), haunch: r4(haunchIn(p).v), d: r4(depthOf(D, p)), …
row(hi.brg ? `Haunch (at the CL bearings: deck.haunchBrg; sent t<sub>h</sub> … in is the minimum at midspan)` : 'Haunch', …)
```
### Effect (§4)
`br.haunch` feeds `d_sup = (t_s + haunch + d)/12`, so the bottom of girder, the bearing seats, the bridge seat, the cap and stem tops, the stem height (and through them the unit self-weight and the force arms), the drawings and the wind exposed depth all change. Check case (PS NEXT 24F 45 ft, t_h 2 in, Δ_deck 3.3458 in, on SubLoads' default project): br.haunch 2.0000 → 5.3458 in; d_sup 2.8333 → 3.1121 ft; Abut. 1 G1 seat 121.792 → 121.513 ft; Abut. 1 stem height 13.292 → 13.013 ft; Abut. 2 stem height 14.392 → 14.113 ft; wind exposed depth 6.3333 → 6.6121 ft; Strength III wind on the superstructure 0.3567 → 0.3724 klf. Older payloads and the Steel Bridge app (no haunchBrg): as before.
### Governing provision
Geometry. RIDOT BDM (April 2026) 5.6.1 (the haunch at the supports set from camber and dead-load deflection), 9.4.6; AASHTO LRFD 10th Ed. 3.8.1.2 (wind on the exposed depth).
### How verified
`tests/engine/psbridge-haunch-handoff.test.mjs` (the receiver's `haunchIn`, `check` and `dSup` cut from this file at their anchors); smokes `tests/smoke/ps-bridge-haunch-handoff.mjs`, `tests/smoke/ps-bridge-subloads.mjs`.
### Decided by the engineer 2026-11-26
The wind depth takes the bearing haunch: one haunch (the bearing haunch) for the seats and the wind (as built). One haunch for every support: the largest single value (as built). A sagging sender girder sends a bearing haunch thinner than t_h (`deck.haunchBrg` = max(t_h + Δ_deck, 0.5), fixlog/ps-bridge.md HHO-SAG); this tool takes it as any `deck.haunchBrg` ≥ 0 (no change here).

## 2026-12-01 — PR: claude/ps-unlink-links (PSLINK) — superstructure reactions hand-off: "Prestressed Bridge Design" in place of "PS-Beam"   [display only]
- **Why:** engineer, 2026-12-01: "The ps girder app is totally obsolete at this point so I don't want to further develop it and want to remove links to it." (the old single-file PS app, PS-Beam / PS-Girder, and ST-Girder). Display and navigation only; no key, saved-data format, payload, hand-off id or computed result changed (CLAUDE.md §4 and §5 do not apply).
- **Where:** the superReactions hand-off block (`hoRow`, `pull()`), anchors `Pull from PS-Beam / GirderDetail`, `In the Steel Bridge app (Send to Substructure Loading), PS-Beam`, `'No superstructure reactions have been sent yet. In PS-Beam`.
- **Before → After:** button `Pull from PS-Beam / GirderDetail` → `Pull from Prestressed Bridge Design / GirderDetail`; its title `sent by PS-Beam (one girder line; the PS Bridge app: one line or every girder line), GirderDetail` → `sent by Prestressed Bridge Design (one girder line or every girder line), GirderDetail`; the row note `from the Steel Bridge app, PS-Beam or GirderDetail` → `from the Steel Bridge app, Prestressed Bridge Design or GirderDetail`; the two "nothing sent yet" messages `PS-Beam` → `Prestressed Bridge Design`. The producer list (`BY = ['psbeam', 'mct', 'girderdetail']`, `steelbridge`, `psbridge`), the payload's `producer` "PS-Beam" and the keys are unchanged; the ST-Girder refusal texts (stored ST-Girder payloads are not offered) are kept, as they describe saved data.
- **Check case:** Project tab, Hand-offs card, with no reactions sent: the button reads "Pull from Prestressed Bridge Design / GirderDetail"; a pull of a payload from the new PS app is offered and applied as before.
- **How verified:** check-syntax; smokes ps-bridge-subloads, ps-bridge-subloads-sep, bsl-layout.

## 2026-12-08 — SLD16: drawing sheets, filled dimension arrowheads (LDRA) and dimension text to 1/16 in (DIM16)   [display / export only; no computed result changes]
- **Why:** engineer's request carried from the steel-bridge chat (2026-12-08, pending log): adopt Steel Bridge's drawing upgrades. This tool has no callout leaders (its labels sit at their items; the load diagrams' force arrows are already drawn), no repeated "n@s" dimensions and a 1.0 in paper-B title block already, so LDRO, the chain-sum part of DIM16 and SBTB do not apply.
- **Where / before → after:**
  1. `sldwBuild`, anchor `D = SharedDxf.drawing({ prefix: 'S-'`: before `SharedDxf.drawing({ prefix: 'S-' })` → after `SharedDxf.drawing({ prefix: 'S-', dimArrows: true })` (shared/dxf.js opt-in, fixlog/shared-dxf.md LDRA: every DIMENSION of the sheets with filled arrowheads 0.75 h long, 0.3 h each side, DIMSTYLE `SDA<k>`, in place of the 45° ticks).
  2. `sldwFree`, `geo`, anchor `else if (e.t === 'DIM') X.dimGeo(e).g.forEach(`: before `if (q.t === 'LINE') seg.push(q.pts); else if (String(q.s).trim()) txt.push(boxT(q));` → after `if (q.t === 'LINE') seg.push(q.pts); else if (q.t === 'SOLID') q.pts.forEach((p, k) => seg.push([p, q.pts[(k + 1) % q.pts.length]])); else if (q.t === 'TEXT' && String(q.s).trim()) txt.push(boxT(q));` (without it an arrowhead SOLID was read as a text "undefined" with no height, its NaN box hid the dimension's lines from the label placement, and lane labels ended under dimension lines: caught by tests/smoke/bsl-drawings.mjs).
  3. New `function ftin16(ft)` after `const ftin = ft =>` (a function declaration, so a test can switch it off with `window.ftin16 = ftin`): `if (!isFinite(ft)) return '—'; const a = Math.round(Math.abs(ft) * 192) / 16, s = ft < 0 && a > 0 ? '-' : ''; let f = Math.floor(a / 12 + 1e-9), r = a - f * 12; if (r >= 12 - 1e-9) { f++; r = 0; } const w = Math.floor(r + 1e-9); let n = Math.round((r - w) * 16), d = 16; while (n && n % 2 === 0) { n /= 2; d /= 2; } return \`${s}${f}'-${w}${n ? \` ${n}/${d}\` : ''}"\`;` (feet-inches to the nearest 1/16 in, always ft'-in like `ftin`; shared/dxf.js fmtFtIn16 is not used because it writes values under 12 in as inches and "46'-13/16"" without the 0). The dimension labels of `planDwg` (spans, total), `unitDwg` (cap / stem segments, column spacings, cap / stem / wall length, footing length) and `longDwg` (spans): `ftin(` → `ftin16(` in the `d.dim(…)` calls only (8 calls). Every other feet-inch text (tables, report, notes) keeps `ftin` (1/4 in).
  4. Drawings tab note "File:" and the Manual's Phase 7 paragraph: the dimensions' arrowheads and 1/16 in text stated.
- **Decisions (stated on the Drawings tab and in the Manual):** the arrowheads are on the DXF sheets (Drawings tab preview, print and file); the tab graphics on the input / output tabs keep their ticks (their own SVG renderer) but show the same 1/16 in text, as they draw the same entity lists. A dimension always reads in feet and inches, as before (`0'-9"`, `46'-0 13/16"`).
- **Governing provision:** none (drawing only).
- **Check case:** a dimension of 7.3 ft: before `7'-3.5"`, after `7'-3 5/8"` (87.6 in → 1401.6/16 → 1402/16 = 87.625 in = 7'-3 5/8"); 120 ft: `120'-0"` both; 0.75 ft: `0'-9"` both; built-in project Pier 1 cap 44.3385 ft: `44'-4"` → `44'-4 1/16"`; Abut. 1 stem: `46'-0.75"` → `46'-0 13/16"`. Default project, paper D, plan at 1" = 16'-0" (k = 192): text h = 0.10 in × 192 = 19.2 in model; each arrowhead 14.4 in long and 5.76 in each side (0.075 × 0.03 in plotted).
- **DXF output:** changes for this tool: each DIMENSION uses style `SDA…` with its block holding two SOLID arrowheads instead of two tick lines; dimension texts with fractions read in 1/16 in. No DXF baseline exists for this tool (tests/baselines has none); `tests/smoke/bsl-drawings.mjs` checks the sheets' validity, fit, and text clearances.
- **How verified:** check-syntax; `tests/smoke/bsl-drawings.mjs` (all sheets of five projects on paper D and B: valid DXF, no text overlaps, no line through a text; results, output tabs and Report identical to origin/main; the Manual differs only in its drawings text); `tests/bsl-compare.mjs --baseline tests/baselines/bsl.json`: all identical.
- **Tests changed deliberately:** `tests/smoke/bsl-graphics.mjs` "the Drawings tab and the DXF unchanged": while REF has no arrow dimension style, this tree's DXF is written with both changes switched off in the page (`SharedDxf.drawing` forced to `dimArrows: false`, `window.ftin16 = ftin`) and must equal REF byte for byte (it does), and this tree as it is must have the `SDA…` style and SOLID arrowheads (as Steel Bridge's steel-bridge-dxf-unchanged.mjs did for LDRA).
- **tests/smoke/list-input.mjs --part bsl (not edited, RLI precedent):** differs from its base only in display text: the dimension labels inside the tab graphics (`10'-4.25"` → `10'-4 1/4"`, `9'-3.75"` → `9'-3 13/16"`, `Cap 44'-4"` → `Cap 44'-4 1/16"`, `Stem 46'-0.75"` → `Stem 46'-0 13/16"`) and the Report bar's new "Save PDF" (SLPDF); no result, input or saved-data difference.
- **Saved data:** none (§5). **Other copies:** none.

## 2026-12-08 — SLSEL: Drawings tab, tick sheets to print or download only those (engineer's request, carried from Steel Bridge SBSEL)   [UI / export only; no computed result changes]
- **Why:** pending log note 2026-12-08 (steel-bridge chat): print or export any assortment of sheets: a box by each sheet, All / None, a range box ("5-10, 12"), "Print selected (n)", "Download DXF of selected (n)"; the selection kept across a redraw by sheet id.
- **Where / before → after** (the SLDW script only):
  1. `const SLDW = {`: before `{ on: false, B: null, cur: null, paper: null, kSheet: 'subloads_dwgSheet_v1', kPaper: 'subloads_dwgPaper_v1' }` → after the same plus `sel: new Set(), rng: ''` (the ticked sheet ids and the range text, in memory only).
  2. New, above `/* the Drawings tab (CLAUDE.md §6`: `sldwRange(t)` → `{ nums, bad }`, `sldwRuns(ns)` → "2, 5-7, 9", `sldwSubsetDXF(D, list)`: `const D2 = SharedDxf.drawing(); D2.E = [].concat(...list.map(s => D.E.slice(s.i0, s.i1))); D2.L = D.L; D2.lt = D.lt; D2.ds = D.ds; return D2.toDXF({ ltscale: 1 });` (as Steel Bridge's `subsetDXF`).
  3. `sldwRender`: the top bar gains `Print selected (n)` (`.sldw-psel`) and `Download DXF of selected (n)` (`.sldw-xsel`) after `Print all sheets`; the note gains a "Selected sheets:" line; the Sheets card gains a bar (`n of N sheets selected`, All `#sldwAll`, None `#sldwNone`, `Sheets [#sldwRng] Tick #sldwTick`, the two buttons, a message span `.sldw-msg`) and a box `<input type="checkbox" data-dsel="<sheet id>">` before each thumbnail's number.
  4. Thumbnail click / keys: before `if (e.target.closest('.sl-wk')) return;` → after `if (e.target.closest('.sl-wk, label, input')) return;` (a box does not preview the sheet).
  5. `prt(list)` prints nothing for an empty list; new handlers after `#sldwPrintAll` (anchor `/* SLSEL (2026-12-08): the ticked sheets`): `selList()` (the current set's ticked sheets in sheet order), `refreshSel()` (counts, boxes, buttons disabled at 0), the boxes, All, None, the range (Enter or Tick adds the numbers; tokens not read and numbers with no sheet reported), Print selected (`prt(selList())`), Download DXF of selected (validated; file `<project>_substructure_sheets_2_5-6.dxf`). Updated in place, no redraw.
  6. CSS: `.sldw-selbar`, `.sldw-rng`, `.sldw-ck`.
- **Decisions (stated on the tab, "Selected sheets:"):** the ticks are kept by sheet id while the page is open (also across a paper change; a sheet not in the current set, e.g. a paper-B part "loads1-2" on paper D, is kept but not counted, printed or written) and are not saved; the range adds to the ticks (None first to replace them); the subset DXF keeps each sheet's place in model space and its "n OF N" of the full set.
- **Governing provision:** none (UI / export only).
- **Check case:** default project, paper B (29 sheets): tick 2, 5, 6 → "3 of 29 sheets selected"; Print selected prints those three sheets in that order on 17 × 11 pages; Download DXF of selected → `Example_three-span_continuous_substructure_sheets_2_5-6.dxf`, valid, about 0.12 M characters against 1.1 M for the full file, holding the sheet numbers 2, 5 and 6 OF 29 only; the full file's text the same before and after.
- **How verified:** `tests/smoke/bsl-drawings-select.mjs` (new: the check case, the thumbnail click still previews, range "8-10, 12, x, 99", None / All, kept across paper D and back, P and storage unchanged, 0 console errors); `tests/smoke/bsl-drawings.mjs`, `bsl-layout.mjs`.
- **Saved data:** none (§5): no new key; `subloads_dwgSheet_v1`, `subloads_dwgPaper_v1` as before.
- **Other copies:** Steel Bridge `apps/steel-bridge/ui/drawings.js` (SBSEL) has its own; not shared.

## 2026-12-08 — SLPDF: "Save PDF" on the Report tab (bookmarked PDF of the calculation report, shared/report-pdf.js)   [display only; no computed result changes]
- **Why:** pending log note 2026-12-08 (steel-bridge chat, item 7): a bookmarked PDF of the calculation report, as Steel Bridge and PS Bridge write it (PDFX, fixlog/shared-report-pdf entries in those apps' logs).
- **Where / before → after:**
  1. Head, after `<script src="shared/report.js"></script>`: new `<script src="shared/report-pdf.js"></script>` (the shared file; its jsPDF 2.5.1, svg2pdf.js 2.2.3 and MathJax 3.2.2, pinned and approved 2026-11-30, are loaded from cdnjs / jsDelivr only on the first "Save PDF").
  2. `slrRender`, after `SLR.api = SharedReport.mount(T, M, { … }); SLR.doc = SLR.api.doc; slxWire(T);`: new `if (window.SharedReportPdf) window.SharedReportPdf.attach(T, M, { file: \`${fname()}-report\` });`.
  3. Manual, Phase 7 paragraph, after "its Include boxes choose the calculation package's chapters and units it holds.": a sentence on Save PDF.
- **Decision (UI, stated in the Manual):** Print report is kept (this tool's print path, Ctrl+P from any tab, is unchanged); "Save PDF" is added right after it, not in its place as in Steel / PS Bridge. The PDF is the report shown (its Include boxes apply). File name `<project>-report.pdf`.
- **Governing provision:** none (display only).
- **Check case:** built-in project, Report tab: Save PDF writes `Example_three-span_continuous-report.pdf`, 145 pages, 19 § sections / 168 subsections bookmarked, 248 equations set, every number of the report text in the PDF's text.
- **How verified:** `tests/smoke/bsl-report-pdf.mjs` (new; the check case: button after Print report, no library at start-up, outline = the § sections and subsections, each bookmark's page holds its title, internal links, text, 0 console errors). `tests/smoke/bsl-drawings.mjs` section 4 (Manual lines allowed to differ) now also allows "Save PDF" and the Print line it changes.
- **Saved data:** none (§5): no key. **Other copies:** none (shared file unchanged).

## 2026-12-08 — SLRD: displacement amplification R_d of 4.7.4.5 on the Seismic tab and in the Report (engineer decision 2026-12-08)   [§4 callout: a new computed, displayed value; no existing result changes]
- **Why:** pending log item "4.7.4.5 displacement amplification not implemented" and its overnight proposal (2026-12-08). Engineer decision 2026-12-08: build the proposal: show R_d and Δ = R_d Δ_e on the Seismic tab and in the Report; no force changes; the P-Δ limit stays out (it needs the column M_n).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 4.7.4.5 (P-Δ requirements): Δ = R_d Δ_e; R_d = (1 − 1/R)(1.25 T_S / T) + 1/R for T < 1.25 T_S; R_d = 1.0 for T ≥ 1.25 T_S. R from Table 3.10.7.1-1; T_S = S_D1 / S_DS.
- **§4 callout (new computed value; before → after):**
  - Before: not computed (no displacement output on the Seismic tab or in the Report).
  - After: per pier, per bearing row and direction: S_DS = 0.90 × max(S_a of the 22 entered values); T_S = S_D1 / S_DS; T* = 1.25 T_S; T = the segment's T_m (uniform load method, 4.7.4.3.2c); R = the unit R (Table 3.10.7.1-1, `rOf`, the R of the elastic forces table); R_d = (1 − 1/R) T*/T + 1/R if T < T*, else 1.0; Δ_e = |F_e| / k_p × 12 (in), F_e the elastic (R = 1) force at the row (`seismicModel` FL / FT), k_p the unit stiffness the seismic model uses (`unitLongK(G, UG, k, 'eq')` longitudinally, `unitTransK(G, UG, k)` transversely); Δ = R_d Δ_e; at an expansion-joint pier the two rows (two segments) are added.
  - Every existing result unchanged: no force, combination, design set, hand-off payload, input check or Report value; R_d multiplies displacements only and feeds nothing.
- **Check case (by hand):** T = 0.40 s, T_S = 0.60 s, R = 3.5, Δ_e = 1.20 in → T* = 1.25 × 0.60 = 0.75 s; T < T* → R_d = (1 − 1/3.5)(0.75/0.40) + 1/3.5 = 0.714286 × 1.875 + 0.285714 = **1.625**; Δ = 1.625 × 1.20 = **1.95 in**. T = 1.00 s ≥ 0.75 s → R_d = 1.0, Δ = 1.20 in. T = T* exactly → R_d = 1.0 (strict "<").
  - Project case (tests/projects/bsl/abut_coulomb.json, site class D table): max S_a = 0.350 (T = 0.01 s) → S_DS = 0.315; S_D1 = 0.120 → T_S = 0.381 s, T* = 0.476 s. Pier 2 (hammerhead, R = 3.0), transverse: T_m = 0.230 s < T* → R_d = (1 − 1/3)(0.476/0.230) + 1/3 = **1.713**; F_e = 500.7 kip, k_p = 50,768 kip/ft (3EI/h³, h = 16.34 ft) → Δ_e = 500.7 / 50,768 × 12 = **0.118 in**; Δ = 1.713 × 0.118 = **0.203 in**. Longitudinal: T_m = 0.615 s ≥ T* → R_d = 1.0; Δ = Δ_e = 43.7 / 20,981 × 12 = 0.025 in.
- **Where / what (Bridge Substructure Loading.html, Phase 5 script):**
  1. New, just above `function eqZoneCard(S0) {`: the comment block `/* SLRD (2026-12-08, …` and
     `function eqRd(T, TS, R) { const Tst = 1.25 * TS; if (!(T > 0) || !(TS > 0) || !(R > 0)) return { Tst, Rd: NaN, amp: false }; return T < Tst ? { Tst, Rd: (1 - 1 / R) * Tst / T + 1 / R, amp: true } : { Tst, Rd: 1, amp: false }; }`;
     `function eqAmp(SM, k)`: `saMax = Math.max(...S0.sa), SDS = 0.9 * saMax, TS = SDS > 0 ? S0.SD1 / SDS : NaN`; abutments return no rows; for each `SM.rows` row of unit k, `[['L', r.FL, sg.TL, r.RL.R, kL], ['T', r.FT, sg.TT, r.RT.R, kT]]` with `kL = unitLongK(G, UG, k, 'eq'), kT = unitTransK(G, UG, k)`, `Fe = Math.abs(F)`, `De = !(kp.k > 0) ? (Fe === 0 ? 0 : NaN) : isFinite(kp.k) ? Fe / kp.k * 12 : 0`, `D = (isFinite(Rd) ? Rd : 1) * De`;
     `function eqAmpCard(SM, k)`: the card "Displacement amplification (4.7.4.5)": S_DS, T_S (S_D1 linked to its card with `eqLnk`), T* worked; then per direction and row: the R_d line (symbolic → values → result, or "T ≥ T*: R_d = 1.000", or "T = 0 … not applicable") and the Δ_e / Δ line (with k_p's description); at a joint pier the sum line "both rows on the pier: Δ = ΣR_d Δ_e = …"; abutments: a sentence that 4.7.4.5 applies to columns and piers. The note (§6) states what is shown, T, T_S with the S_DS assumption, Δ_e (elastomeric bearing deformation not included; joint rows added), the P-Δ limit not checked (needs M_n), no force changes, and in Zone 1 that the displacements are for reference; links to the uniform load method card and the Force distribution tab.
  2. `eqHtml`, anchor `  const defs = unitRes(k).UM.defs;\n  h += mxNote + `: new line before it `h += eqAmpCard(SM, k);` (after the Minimum support length card, before "Effects at …").
  3. Manual, Seismic list, after `<li><b>Support length.</b> N of 4.7.4.4 …</li>`: a new item "Displacement amplification (4.7.4.5)".
  - The Report needs no code: its calculation package ports each unit's Seismic tab cards (`slxAdd`), so the card is a subsection of every unit's Seismic chapter (e.g. §17.30 for Pier 2 in abut_coulomb) with its steps, note and "see §" links.
- **Decisions (stated in the card's note and in the Manual):**
  - S_DS = 0.90 × the largest of the 22 entered S_a (the 10th Ed. multi-period spectrum gives no S_DS directly; the 0.90 factor as 3.10.6 uses for S_D1), as the approved proposal.
  - Δ_e is the column / pier top displacement F_e / k_p of the single-mode model (not the superstructure displacement): elastomeric bearing deformation is excluded, as P-Δ concerns the column.
  - Expansion-joint pier: each row takes its own segment's T and R_d; the rows' Δ are added (both segments' forces act on the pier together, as in `phase5`).
  - Abutments: not computed (4.7.4.5 is for columns and piers). Zone 1: shown for reference.
  - The P-Δ limit (Δ P_u ≤ 0.25 φ M_n) is not checked; Δ is not added to the hand-off payloads (not asked).
- **How verified (existing results unchanged):** `node tests/bsl-compare.mjs --baseline tests/baselines/bsl.json`: ALL IDENTICAL (6 cases, every section: inputs, checks, components, combinations, concurrent sets, foundation and abutment payloads, every tab's value cells, the Report values). The new lines are prose paragraphs (as the S_D1 card), so the baseline sections do not hold them; they are pinned by the new smoke test. `bsl-compare --text --a <main>`: only `bsl.text.eq` and `bsl.text.report` of abut_coulomb (the only case with an S_a table) differ: the tab text gains the card's lines (0 lines removed), the Report gains the card subsections and the later subsections of each unit's chapters move by one number (§15.33 → §15.34 …, with their "see §" references); no other line changes. The smoke also checks that `phase5` EQ vectors and the Extreme Event I combinations are identical before and after rendering the card.
- **Tests:** new `tests/smoke/bsl-disp-amp.mjs` (the hand check through `eqRd`; the abut_coulomb case S_DS, T_S, T*, Pier 2 R_d, Δ_e and Δ against the model's own T_m, F_e and k_p; forces unchanged; the tab and Report text; abutment message; the joint-pier sum in rect_indiv with the same S_a table; 0 console errors).
- **Tests changed deliberately:** `tests/smoke/bsl-drawings.mjs` and `tests/smoke/bsl-inputcheck.mjs` (section "results unchanged against REF"): the dump switches the new card off in the page (`window.eqAmpCard = () => ''`, a function declaration so a test can do this, as `ftin16` in SLD16), so every tab text and the Report are still compared with REF line for line; `bsl-drawings.mjs` also allows the Manual's new Seismic item "Displacement amplification (4.7.4.5)". With that, both report every result, output tab, the strip and the Report identical to main (300 items over 5 projects each).
- **tests/smoke/list-input.mjs --part bsl (not edited):** passes unchanged (default and custom: results, page text and saved data identical).
- **Saved data:** none (§5). **Other copies:** none.

## 2026-12-08 — SLPUB: verification against a published worked example (test only; pending item "Verification against published worked examples")   [test and notes only; no computed result changes]
- **What:** new smoke `tests/smoke/bsl-published.mjs` rebuilds the intermediate pier of FHWA-NHI-04-043 (prestressed girder design example, 2003, AASHTO LRFD 2nd Ed. + 2002 interims), Design Step 7.2.1 (pp. 7-38 to 7-50), in the tool (two 110 ft spans, skew 20°, six 72 in girders at 9'-8", roadway 52 ft, four 3.5 ft columns 18 ft high under a 4 × 4 ft cap 58.93 ft long, 12 × 12 × 3 ft footings, the pier the only longitudinal restraint) and pins the tool's values against the published ones through `phase3()`, `phase4()`, `superCase()`, `windSuper()` and `unitGeo()`. Numbers only, with the step and page; no text copied.
- **Where:** no tool code changed. `pending/Bridge Substructure Loading.md`: the verification note replaced by the comparison summary.
- **Governing provision:** AASHTO LRFD 10th Ed. Arts. 3.6.4 (BR), 3.6.1.1.2 (m), 3.8.1.2.1 / 3.8.1.2.3a (WS, Table 3.8.1.2.3a-1), 3.8.1.3 (WL, Table 3.8.1.3-1), 3.12.2 (TU). The example's wind is the 2nd Ed. base pressure (P_B 0.050 ksf at 100 mph); the test sets V so that P_z = 2.56×10⁻⁶ V² K_z G C_D = 0.050 ksf (V = 122.48 mph at Z = 16.79 ft, K_z(33 ft), C_D 1.3, G 1.0) to compare the rest of the chain.
- **Check case:** BR = 0.25 × 72 × (4 × 0.65) = 46.8 kip (pub 46.8; 5 % truck + lane 0.05(72 + 0.64 × 220) = 10.6, tandem + lane 9.54), arm 6 + 7.0 = 13.0 ft; WS transverse 0.050 × 10.5 × 220 × ½ = 57.8 kip at 0°, × 0.88 / 0.82 / 0.66 / 0.34 at 15° to 60°; longitudinal 0.050 × 0.38 × 10.5 × 220 = 43.9 kip at 60°; on the pier axes 57.75 cos 20° = 54.3, 57.75 sin 20° = 19.8 (0°), 43.89 cos 20° + 19.64 sin 20° = 48.0 (60°); WL 0.100 × 110 = 11.0 kip; TU at the pier 0; columns π 1.75² × 0.150 × 18 = 25.98 kip (pub 25.9 from 1.44 kip/ft), footings 64.8 kip.
- **How verified:** `node tests/smoke/bsl-published.mjs` (8 groups, 0 console errors).
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-08 — commit: subloads-siteclass (SLSC) — the abutment hand-off sends the site class and the owner in the definition block (additive, HANDOFF.md §4.5)   [no SubLoads result changes; the receiver's k_h0, see fixlog/abutment_calculator.md ABSC]
- **Request:** engineer decision 2026-12-08 (pending log note of 2026-12-03 from the abutment calculator chat, item (1)). Cross-tool PR with `abutment_calculator.html` (ABSC) and `shared/abutment-def.js`.
- **Where:** `abutDefOf(k)` (anchor `siteClass: String(S0.sc || ''), owner: String(b.owner || 'aashto')`): before, the `SharedAbutmentDef.fromSubLoads({ … lsRef: … })` call ended at `lsRef`; after, it also passes `siteClass: String(S0.sc || '')` (`eqSite().sc` = `P.br.eqSiteClass`) and `owner: String(b.owner || 'aashto')`. The payload note on the definition block lists "the site class and the owner".
- **Before / after:** the definition block gains `seismic.siteClass` and `owner` (format in the shared file's header). SubLoads' own results are unchanged (its k_h0 already used the site class, 11.6.5.2.1). "Export abutments" (`abutExportData`) unchanged.
- **Check case:** SubLoads example, site class B, owner AASHTO: `definition.seismic.siteClass = "B"`, `definition.owner = "AASHTO"`; owner MassDOT: `"MassDOT"`; `schemaVersion` 1.
- **Saved data (§5):** none (no SubLoads input or key changed; the hand-off is additive).
- **How verified:** `tests/smoke/abutment-subloads-siteclass.mjs` (part A, D), `tests/smoke/abutment-subloads-exchange.mjs`, `bsl-fdx-copies.mjs`, `bsl-inputcheck.mjs`.
- **Other copies:** none.

## 2026-12-13 — PR: claude/a1213-popout-b4 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/Bridge Substructure Loading.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>SubLoads: Bridge Substructure Loads</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `syncSupports(); buildTabs(); recompute(); buildSide(); showTab(P.ui.tab || 'summary'); if (LF_NOTICE) autosave();   // TUCR: keep the migrated load factors so t…` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if (window.SharedPopout) { SharedPopout.tabs({ bar: '#tab-bar', tab: '.tab-btn[data-tab]', label: b => (b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent : b.textContent) });
         SharedPopout.init({ tool: 'SubLoads', keys: [KEY], hide: '.app>.side,header .hdr-group', banner: { before: document.querySelector('.app') }, scroll: '#tab-panels,.main' }); }
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input side panel and the header buttons (.app > .side, header .hdr-group) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave subloads_v1 changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/bsl-popout.mjs`: an arrow after every output tab; the Summary window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-13 — SLFIL: section fills on the Drawings tab (pending item from the steel-bridge chat's drawing upgrades, item (4))   [display and export only; no computed result changes]
- **Request:** pending log note of 2026-12-08 from the steel-bridge chat (drawing upgrades carried to the other drawing apps), item (4) "Section fills (Settings toggle Off / Color / Hatch / Color + hatch)"; items (1)–(3), (5) and (7) were done or not needed before. The note is closed by this entry.
- **What is filled:** the concrete cut by a section. The unit elevation, load diagram and live load lane arrangement sheets are drawn looking ahead station at the bearing line, so the deck slab and the barriers are cut: their closed outlines (Dwg layers `DECK` and `BARR` of `unitDwg`) are filled. Not filled (as the other apps: plans and elevations are not filled): the index, the plan, the elevation along CL bridge, the substructure (seen in elevation beyond the cut), girders and bearings (symbols), the factored load summary tables.
- **Modes** (Drawings tab, new select "Section fills"): Off (outlines only: the sheets of before, entity for entity) / Color (#8f9aa5 at 50 %, default) / Hatch (the AR-CONC-like stipple of `shared/section-fill.js`, black and white) / Color + hatch (the grey at 30 % under the stipple). Per browser, key `subloads_dwgFill_v1`, written only when not Color (removed for Color); not in `P`, the autosave or the project file (§5: a new per-tool key, no existing key or format changed).
- **DXF:** opaque SOLIDs on `S-DECK-FILL` (ACI 8) and the stipple (CIRCLE dots, closed 3-vertex POLYLINEs) on `S-DECK-HATCH` (ACI 7), each written before its outline; all are `shared/dxf.js` background entities (`{ bg: true }`), drawn first in the preview and the printed sheets.
- **Where (anchors):**
  1. Head, after `<script src="shared/dxf.js"></script>`: new `<script src="shared/section-fill.js"></script>` (SLFIL). The shared file is loaded unchanged (its header's list of loaders is not edited in this one-tool PR).
  2. `const SLDW = {` … before `sel: new Set()`: added `kFill: 'subloads_dwgFill_v1', fill: null,`. After it, new `SLDW_FILLS`, `sldwFillMode()` (the key, default `'color'`) and `sldwFillPoly(D, O, m)` (the colour SOLID, a fan of triangles beyond 4 corners; then `SharedSectionFill.stipple(D, D.layer('DECK-HATCH', 7), O)`), with the SLFIL comment block.
  3. `sldwFree`, in `const geo = i => {`: new first line `if (e.bg) return { seg, txt, bb: null };` (a fill is no obstacle, so every label is placed as without fills).
  4. `sldwBuild`: after `const PA = SLDW_PAPER[paperId] …`: `const fillM = sldwFillMode(); let cut = false;`. In `put`, before: `else if (q.t === 'p') D.pline(l, q.pts.map(pt => [I(pt[0] + p.dx), I(pt[1] + p.dy)]), !!q.closed);` after: the same points in `pts`, and when `cut && q.closed && (q.L === 'DECK' || q.L === 'BARR')` first `D.k = kM; sldwFillPoly(D, pts…, fillM);`, then `D.pline(l, pts, !!q.closed);`. In `list.forEach`, after `let N = null, over = false;`: `cut = s.kind === 'unit' || s.kind === 'loads' || s.kind === 'll';`.
  5. `sldwGet`: the cache key gains `+ '|' + sldwFillMode()`.
  6. `sldwRender`: the select `<label>Section fills <select id="sldwFill">` before the Sheet select; its `change` handler (writes / removes the key, redraws); the note gains a "Section fills:" item and the "File:" item lists `S-DECK-FILL / S-DECK-HATCH`.
- **Governing provision:** none (drawing display and export).
- **Check case:** default project, paper D: Off gives the 19 sheets of main entity for entity; Color adds 108 SOLIDs on S-DECK-FILL (deck slab and two barriers on each of the 36 cut drawings), Hatch 4339 stipple entities on S-DECK-HATCH and no SOLID, Color + hatch both; every other entity identical to Off; the DXF valid in every mode.
- **How verified:** new `tests/smoke/bsl-drawings-fill.mjs` (Off against origin/main entity for entity, two projects, papers D and B; the three fill modes: only fill entities added, only on the cut sheets, inside the deck and barrier outlines, DXF valid; the tab at 1440 and 390 px: default Color, key written / removed, project unchanged, no sideways scroll, 0 console errors). `tests/smoke/bsl-drawings.mjs` and `bsl-drawings-select.mjs` pass unchanged. Previews checked by eye in each mode at 1440 and 390 px.
- **Test changed deliberately:** `tests/smoke/bsl-graphics.mjs` step "the Drawings tab and the DXF unchanged" compared this tree's default DXF with REF byte for byte; the default (Color) now adds the S-DECK-FILL fills on purpose, so the step compares with the fills Off (key `subloads_dwgFill_v1` = off, byte for byte equal to REF, as before) and pins that the default adds the S-DECK-FILL layer (absent from REF and from Off). Nothing else in the step is relaxed.
- **Saved data (§5):** new per-browser UI key `subloads_dwgFill_v1` only. **Other copies:** none (the stipple is the shared one).

## 2026-12-13 — SLDWIDX: Drawings tab, the sheet index beside the preview (Steel Bridge DWIDX)   [layout only; no computed result, drawing or stored data changes]
- **Request:** engineer, 2026-12-10 (Steel Bridge "and probably other apps"; pending log note from the steel-bridge chat): "in the drawings tab … move the sheet index to the left in a 1/3 screen width panel". The note is closed by this entry.
- **What:** the Sheets card (the index: thumbnails, ticks, the "worked in" links under each title, the selection bar) and the preview card side by side in a size container: grid `minmax(0,1fr) minmax(0,2fr)`, the index left, its thumbnail list scrolling in about the preview's height (`max-height: calc(62vh + 40px)`), the preview right. Where the panel is narrower than 900 px (`@container (max-width:899.98px)`) they stack as before: the preview first, then the Sheets card, the list not clipped. Picking a sheet keeps the index's scroll position (the tab is redrawn on a pick).
- **Where (anchors), `sldwRender`:**
  1. Template: before, `<div class="card"><div class="card-h"><h2>${cur.n}. ${esc(cur.title)}</h2>` … `</div></div></div>` (preview) followed by `<div class="card"><div class="card-h"><h2>Sheets</h2>` … `</div></div></div>`; after, `<div class="sldw-wrap"><div class="sldw-split">` + the Sheets card (class `card sldw-ix`, unchanged content) + the preview card (class `card sldw-pv`, unchanged content) + `</div></div>`.
  2. `const pick = id => {`: before, `SLDW.cur = id; sldwLs(SLDW.kSheet, id); sldwRender(); …`; after, the list's `scrollTop` read before `sldwRender()` and set again after it.
  3. The tab's style block (anchor `.sldw-ck input{margin:0}`): new rules `.sldw-wrap{container-type:inline-size}`, `.sldw-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:0 16px;align-items:start}`, `.sldw-split>.card{min-width:0}`, `.sldw-ix .sldw-grid{max-height:calc(62vh + 40px);overflow:auto;padding:2px}`, and the `@container (max-width:899.98px)` block (one column, `.sldw-pv{order:-1}`, the list unclipped).
  4. The SLDWIDX comment above `function sldwRender()`.
- **Governing provision:** none (layout).
- **Check case:** default project, 1440 × 900 px window: the Sheets card 324 px wide left of the 648 px preview card (1/3 : 2/3), tops aligned; the list shows 598 of its 4710 px and scrolls; a pick from the list scrolled to 900 px previews that sheet and the list stays at 900 px. 390 px: preview above the Sheets card, as before.
- **Test changed deliberately:** `tests/smoke/bsl-drawings.mjs` section 2 read the preview's heading as the second `.card-h h2` of the tab; the Sheets card now comes before the preview in the page, so it reads `#tab-drawings .sldw-pv .card-h h2` (the same heading).
- **How verified:** new `tests/smoke/bsl-drawings-index.mjs`; `tests/smoke/bsl-drawings-select.mjs` passes unchanged, `bsl-drawings.mjs` passes (with the selector above; its section 4, every result and the Report identical to origin/main, passed); screenshots at 1440 and 390 px checked (no overlapping text, no sideways scroll).
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-13 — SLFIL test fix: the REF side of the fill parity checks with the fills Off too   [tests only; no tool code changes]
- **Problem:** once SLFIL (#2047) was on main, `tests/smoke/bsl-graphics.mjs` ("the Drawings tab and the DXF unchanged") and `tests/smoke/bsl-drawings-fill.mjs` (section 1, "Off gives the sheets of origin/main") compared this tree with the fills Off against origin/main's default, which is now Color, so they failed on every later PR.
- **Fix:** both set `subloads_dwgFill_v1` = off on the REF page too (like for like). A REF before SLFIL ignores the key, so the checks still compare against the sheets of before. Nothing else in either check changed.
- **Where:** `bsl-graphics.mjs`, `const fill = (v, pg = p) => …` and `await fill('off', o0.p);` before `const a = await get(o0.p)`; `bsl-drawings-fill.mjs` section 1, `rp.evaluate(SHEETS, [q.j, paper, 'off'])` (was `null`).
- **How verified:** both smokes pass against origin/main 7914daa8 (which has SLFIL).

## 2026-12-22 — PCLN: pending-log clean-up   [docs only; no tool code, result or saved data changes]
- **Why:** notes closed on 2026-12-13 had come back into `pending/Bridge Substructure Loading.md` when a merge script kept both sides of the pending-log conflicts. Each was checked against the code and this log, and the ones that are done were deleted. Details that were only in the deleted notes are kept here.
- **Closed:** verification against published worked examples (X-4, engineer 2026-12-13; SLPUB), sheet index beside the preview (SLDWIDX, #2055), section fills and the rest of the drawing-upgrade note (SLD16, SLPDF 2026-12-08; SLFIL, #2047), output pop-out windows (OPOP, #2065), and the 2026-12-03 note from the abutment calculator chat.
- **Abutment note, last point decided:** the abutment does not import the FR vertical couple (P) and applies FR at the bridge seat. Engineer 2026-12-13: no FR vertical couple in the abutment, and the abutment's own FR / WS forces are not sent to this tool. Nothing to build.
- **SLPUB, explained differences and items not compared (from the deleted note):** column self-weight 25.98 vs 25.9 kip (the example rounds 1.44 kip/ft first). The example's 60° pier pair (48.0 / 33.4 kip) adds the component magnitudes, so it is the envelope of two wind directions in the app. Not compared: the cap weight (tapered ends in the example, prismatic in the app; the example's own 115.7 kip leaves the cap width out of the tapered term), wind on the substructure (the example does not resolve the skew) and the live load (the example's reactions come from its own program). The steel example's pier (FHWA-NHI-04-041 Design Step 8) stays a hand check (Manual, "Verification").

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `Bridge Substructure Loading.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     if (window.SharedPopout) { SharedPopout.tabs({ bar: '#tab-bar', tab: '.tab-btn[data-tab]', label: b => (b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent : b.textContent) });
     SharedPopout.init({ tool: 'SubLoads', keys: [KEY], hide: '.app>.side,header .hdr-group', banner: { before: document.querySelector('.app') }, scroll: '#tab-panels,.main' }); }
     ```
- **After:**
     ```
     if (window.SharedPopout) { SharedPopout.tabs({ bar: '#tab-bar', tab: '.tab-btn[data-tab]', label: b => (b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent : b.textContent),
     current: b => { const e = document.getElementById('tab-' + b.dataset.tab); return !!e && e.classList.contains('active'); } });   // OPOP3: the shown page, not the button: buildTabs() redraws the bar without the Drawings / Report mark
     SharedPopout.init({ tool: 'SubLoads', keys: [KEY], hide: 'body>header,.strip,#slDashCol,#slSplit,.app>.side', banner: { before: document.querySelector('.app') }, scroll: '#tab-panels,.main' }); }
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header, the bridge strip (.strip; the unit is chosen with the buttons in the tabs), the check summary column (#slDashCol) and its splitter. The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). `current` tells the shared file which tab is shown from its page, not from its button: buildTabs() redraws the bar without the mark of the Drawings and Report tabs (they are not in P.ui.tab). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/bsl-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-23 — SL3DHOST: the 3D view was empty when the page starts on the 3D tab, and after a project was opened   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Found:** checking the pop-out windows (OPOP3): the 3D window stayed at "Building the model…". The main window did the same after a reload with the 3D tab open, also when the tab was clicked again.
- **Problem:** `buildTabs()` writes the 3D tab's HTML anew; it runs a second time at start-up (and on Open and New project), after the model was put in the first view box (`#v3-host`). `v3Init()` returned at once (`V3.ok`), so the canvas stayed in the box that was no longer in the page.
- **Where:** `v3Init()` (anchor `const host = $('#v3-host')`) and the start-up line with the anchor `splitApply(); showId(); dash();`.
- **Before:**
     ```
     const host = $('#v3-host'); if (V3.ok) return true;
     const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); r.domElement.style.width = w + 'px'; r.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); };
     new ResizeObserver(size).observe(host); size();
     place(); buildTabs(); buildSide(); splitApply(); showId(); dash();
     ```
- **After:**
     ```
     const host = $('#v3-host');
     if (V3.ok) { if (V3.host !== host) { V3.ro.disconnect(); V3.host = host; $('#v3-msg').style.display = 'none'; host.appendChild(V3.r.domElement); V3.ro.observe(host); V3.size(); } return true; }   // SL3DHOST (2026-12-23): buildTabs() made a new, empty view box (start-up on the 3D tab, a project opened): the model moves into it
     const size = () => { const w = V3.host.clientWidth, h = V3.host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); r.domElement.style.width = w + 'px'; r.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); };
     V3.size = size; V3.ro = new ResizeObserver(size); V3.ro.observe(host); size();
     place(); buildTabs(); if (P.ui.tab === 'v3d') renderTab(); buildSide(); splitApply(); showId(); dash();   // SL3DHOST: buildTabs() emptied the 3D tab the page opened on
     ```
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/bsl-popout.mjs`: the 3D window, and the main window reloaded on the 3D tab, show the model (canvas in the view box, message hidden). Before: no canvas in either.
- **How verified:** the smoke above; a screenshot of the reloaded main window; the `bsl-*` smokes.
- **Other copies:** none.

## 2026-12-25 — PR: claude/drawing-sheet-arrows-1225 (SHNAV) — Drawings tab: previous / next sheet arrows on the preview   [display only; no result changes]
- **Why (engineer, 2026-12-25):** the Steel Bridge app's sheet arrows in every app with drawings.
- **Where:** `sldwRender`, `SharedDxf.viewer(T.querySelector('.sldw-box'), …)` and `pick`.
- **After:** the options gain `nav: { list: B.S, cur, go: id => pick(id, true) }`; `pick = id =>` → `pick = (id, stay) =>`, and `if (c) c.closest('.card').scrollIntoView(…)` → `if (c && !stay) …`: the arrows do not scroll the page, so ▼ stays under the pointer (the Sheet list and the index scroll to the drawing as before).
- **Behaviour:** ▲ previous and ▼ next sheet after +, − and Fit; a click shows the sheet as the Sheet list does. Details: `fixlog/shared-dxf.md` (SHNAV). No key, saved format, DXF or print output changes.
- **How verified:** `tests/smoke/drawings-nav.mjs --tool bsl`.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- The number boxes here are text boxes read with `parseFloat`: 3/4 was read as **3**, 1 3/4 as **1**. The boxes with `inputmode="decimal"` are covered by the script; the table cells by `<script>SharedFraction.fields({ also: 'input[data-kind="num"]' });</script>` on the next line.
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
