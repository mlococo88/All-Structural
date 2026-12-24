# Fix log — shared/lldf.js (window.SharedLLDF)

AASHTO LRFD live-load distribution factors (Art. 4.6.2.2, 4.6.2.3), the engine of `lldf.html`. Loaded by: `lldf.html`,
`apps/steel-bridge/index.html` (through the adapter `apps/steel-bridge/engine/lldf.js`).
Tests: `node tests/engine/run.mjs lldf` (hash harness against lldf.html before the move, hand checks), `node tests/engine/lldf-hash.mjs`.

## 2026-10-29 — PR: shared-lldf — created by moving the engine out of lldf.html (refactor, no result change for lldf.html)
### Where
- Moved from `lldf.html` (the inline engine script, anchor `/* ---------- formatting helpers ---------- */`), line for line:
  `multiplePresence`, `RANGES`, `BEAM_SLAB`, `BOX`, `BOXR`, `SPREADR`, `CELLR`, `FAMILY`, `designL`, `spreadDF`, `multicellDF`,
  `geometry`, `memberType`, `memberSpacing`, `girderU`, `skewFactors`, `boxDF`, `empiricalInterior`, `leverContribution`, `truckGap`,
  `leverConfig`, `leverAll`, `leverMulti`, `rigidMethod`, `memberDF`, `inputErrors`, `computeBridge`. Private copies of the page's
  `f1`, `f3` (designL's TeX, memberDF's fatNote). One IIFE, one namespace `window.SharedLLDF`, no DOM.
- The only edits (before → after):
  - `function truckGap(t){ return Math.max(4,(state.truckGaps&&+state.truckGaps[t])||4); }` →
    `function truckGap(p,t){ return Math.max(4,(p.truckGaps&&+p.truckGaps[t])||4); }`; in `leverConfig`
    `gaps.push(truckGap(t))` → `gaps.push(truckGap(p,t))`. lldf.html's `readInputs()` now passes `truckGaps: state.truckGaps`
    (the same array, read at call time as before).
  - `computeBridge`: `return {geo,Kg,skew,members,warnings:bridgeWarnings(p,geo,Kg)};` → `return {geo,Kg,skew,members};`. The
    warnings are page text that read the page's lock state (`BridgeLocks`) and `nFromFc`; `bridgeWarnings` stays in lldf.html and
    the page's `computeBridge` adds them (same object, same key order).
  - Option (apps/steel-bridge): `p.kgSimple` = the simplified K_g terms of Table 4.6.2.2.1-3, type (a) (`KG_SIMPLE = {m: 1.02, c1:
    1.03, v: 0.97}`), in `empiricalInterior(Kg,L,ts,S,simple)` (`kterm`) and `skewFactors` (the K_g terms of c_1 and of the shear
    correction); `memberDF` passes `p.kgSimple`. lldf.html never sets it: `undefined` takes the old branch.
  - Read-only output: `rigidMethod` also returns `ecc` (the lane eccentricities it already computed), for the steel-bridge worked steps.
  - New `momentSkewNoReduction(thA, thB)` = `Math.abs(thA − thB) > 10 + 1e-9`: Art. 4.6.2.2.2e, per span (engineer's decision
    2026-10-29): a span whose two support lines differ by more than 10° gets no moment skew reduction. Used by apps/steel-bridge; not
    called by lldf.html. The one place to change if the rule changes (e.g. to the whole bridge).
  - New `momentSkewNoReductionPier(thPrev, thPier, thNext)`: a pier (negative-moment) region at a support line loses the moment skew
    reduction if either adjacent span's two support lines differ by more than 10° (engineer's decision 2026-10-29); a missing
    neighbour (end support) counts as no span on that side. Used by apps/steel-bridge; not called by lldf.html.
### Governing provision
- None changed. AASHTO LRFD 10th Ed. (2024): Art. 3.6.1.1.1, Table 3.6.1.1.2-1, Art. 4.6.2.2 (Tables 4.6.2.2.1-1 … 4.6.2.2.3c-1,
  Eq. 4.6.2.2.1-1, Eq. C4.6.2.2.2d-1), Art. 4.6.2.3, C3.6.1.1.2 — as lldf.html has them.
### Check case
- lldf.html defaults (type k, AASHTO IV, 5 girders at 9.75 ft, L 120 ft, t_s 8 in, I 260,730 in⁴, A 789 in², e_g 35.5 in, n 1):
  every girder's g_M, g_V, fatigue factors, the lever-rule trials and the KaTeX steps hash the same before and after.
- Steel girder (type a), xsA-like exterior girder (d_e = −2.25 ft, X_ext 19 ft, Σx² 902.5 ft²): rigid one lane
  1.2(1/5 + 19 × 11.75/902.5) = 0.536842; lever one lane 0.331579; fatigue max(…)/1.2 = 0.447368 — same before and after (lldf.html
  already had the floor).
### How verified
- `tests/engine/lldf-hash.mjs` (also run by `tests/engine/lldf.test.mjs`): the page's engine at de72d9e (before the move) and
  shared/lldf.js + the page's remaining code, both in Node vm, on 1,592 cases: lldf.html's defaults, every catalog preset (SECTIONS),
  FHWA-like steel and PSC examples, a grid over types a/e/k (N_b 3–7, S 4–20 ft incl. > 16 ft and unequal bays, overhangs and faces
  giving d_e from −3 to 4.5 ft, skews 0–65° with separate shear skews, truck gaps 4–8 ft, K_g from 2e4 to 9e5 in⁴), roadways around
  the 20–24 ft rule (N_L 1–6), continuous spans (designL regions), types f, g, b/c, d and slab with skews and d_e out of range, the
  n-from-f′c warning and input errors. Outputs hashed (SHA-256 of JSON, exact for numbers): computeBridge (geometry, K_g, skew, every
  member, warnings), leverAll and leverMulti per girder, rigidMethod per side, memberSteps (92,802 KaTeX steps), designL: 11,135
  outputs, all identical (hash a0a3dad5…). `ecc` is left out of the hash (added output). A mutation (truckGap ignoring the gaps) is
  detected.
- One headless load of lldf.html: 0 console errors, the same summary table and steps as before (see fixlog/lldf.md).
### Other copies
- None. GirderDetail ("Steel Bridge Design.html") keeps its own LLDF code (dfMember …), which since #472 follows the same rules.
### Open items
- SLLDF-O1. `bridgeWarnings` stays in lldf.html (page text, lock state). If another tool needs the same warnings, move it with an
  option for the lock state.

## 2026-11-01 — PR: shared-lldf-steps (LLST) — the LLDF worked-step writer moved from the Steel Bridge app into shared/lldf.js (refactor, no result or step change)
### Where
- `shared/lldf.js`: new block `/* ---------- worked steps (SharedLLDF.steps) ---------- */` before `window.SharedLLDF={…}`, exported as
  `SharedLLDF.steps = { ED, geometry, skew, emp, lever, rigid, member, withC }` (one namespace per file kept: a sub-object).
- Moved from `apps/steel-bridge/engine/lldf.js`, line for line: `geometrySteps` → `steps.geometry`, `skewSteps` → `steps.skew`,
  `empSteps` → `steps.emp`, `leverSteps` → `steps.lever`, `rigidSteps` → `steps.rigid`, `member` → `steps.member`, `memberSteps`,
  `extSteps`, `finalSteps` (private), `withC` → `steps.withC`.
- The only edits (before → after):
  - `function geometrySteps(p, geo) { const w = St().work('df.geo'); … return w.steps; }` → `function geometry(w, p, geo) { … }`
    (the caller passes the collector; the adapter keeps `geometrySteps(p, geo)` = `{ const w = St().work('df.geo');
    SS().geometry(w, p, geo); return w.steps; }`).
  - `skewSteps`: `${SIMPLE.c1}`, `${SIMPLE.v}` → `${KG_SIMPLE.c1}`, `${KG_SIMPLE.v}` (the same constants 1.03, 0.97).
  - `function member(p, geo, Kg, sk, j, w) { const q = lp(p), md = SL().memberDF(q, …), … label = 'G' + (j + 1), … n3b = p.Nb === 3 …
    empSteps(w, e, S, p.L, p.ts, Kg, p.simple) … extSteps(w, o, sk, p.Nb)` →
    `function member(q, geo, Kg, sk, j, w, opt) { const md = memberDF(q, …), … label = ((opt && opt.prefix) || 'G') + (j + 1), …
    n3b = q.Nb === 3 … emp(w, e, S, q.L, q.ts, Kg, q.kgSimple) … extSteps(w, o, sk, q.Nb)`. The adapter's `lp(p)` sets
    `L: p.L, ts: p.ts, Nb: p.Nb, kgSimple: !!p.simple`: the same values (`simple` is only tested for truth).
  - `SL().memberDF`, `SL().girderU`, `SL().leverContribution` → the file's own `memberDF`, `girderU`, `leverContribution`.
- `apps/steel-bridge/engine/lldf.js`: the moved bodies replaced by one-line calls (`SS = () => window.SharedLLDF.steps`):
  `geometrySteps`, `skewSteps`, `withC`, `member(p, …) { return SS().member(lp(p), geo, Kg, sk, j, w); }`. Region steps (e_g, K_g,
  K_g,avg, K_g used, g_Δ, the exterior policy step) stay in the adapter (they use the app's plate sections). `window.SBDLldf` keeps
  every export.
### Why
- Coordinator decision 2026-11-01 (Report tab rollout): lldf.html's new Report tab and the Steel Bridge app write the LLDF steps
  with ONE copy of the writer.
### Governing provision
- None changed. AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.1.1, Table 3.6.1.1.2-1, Art. 4.6.2.2 (Tables 4.6.2.2.2b-1 … 4.6.2.2.3c-1,
  Eq. 4.6.2.2.1-1, Eq. C4.6.2.2.2d-1), Art. 3.6.1.4.3b, C3.6.1.1.2 — the refs in the step strings are unchanged.
### Check case
- Steel Bridge `tests/projects/sbd2-loads/xsA_AASHTO.json`, Span 1, G1 (exterior): `df.s0.G1.fatM` = 0.4474 (g_fat,M =
  max(0.3316, 0.5368)(r_M)/1.2), `df.s0.G1.gM`, `df.s0.G1.gV`, every substitution string — identical before and after (see below).
### How verified
- Step dump (scratchpad `rpt/sbdump.mjs`): `SBDLoads.compute` (the loads module, which calls `SBDLldf.compute`: every region,
  girder and worked step) on all 20 `tests/projects/sbd2-loads/*.json` fixtures × 12 geometry variants (as is, N_b = 3, S = 18 ft,
  N_b = 3 with S = 17 ft, skews 45° / 65° / mixed 10–50° / signed ±32–40°, overhangs 7 / 1 ft, unequal bays, N_b = 7) × 8 options
  (K_g max / avg / simple, shear skew exterior only, exterior-not-less-than-interior on / off, truck gap 6 ft) = 1,920 cases,
  2,227,456 steps: the SHA-256 of every case's full output (values and step strings) is identical before and after
  (whole-dump hash 293fb98c…).
- `node tests/engine/run.mjs lldf loads report steps tex` (7 files, 33 passed) and `static paths girderdetail` (3 files, 16 passed).
### Other copies
- None. lldf.html's own in-app steps (`memberSteps`, KaTeX strings) are separate and unchanged; its Report tab (next PR) uses
  `SharedLLDF.steps`.

## 2026-11-01 — PR: rpt-lldf (LLRP) — SharedLLDF.steps.other: worked steps of types f, g, b/c, d and slab (new, display only)
### Where
- `shared/lldf.js`, inside the `STEPS` block: new `skewOther`, `otherFinal`, `other(q, geo, sk, md, w)`; exported
  `SharedLLDF.steps.other`. Anchor `/* ---- other cross-section types (added 2026-11-01`.
- Used by lldf.html's Report tab only (the Steel Bridge app does not call it). Every value written is a field of the engine's own
  results (`memberDF` → md.bx, md.sp, md.mc, md.r, md.eM1 …; `skewFactors` → sk.scfM, sk.scfV; md.fV); nothing is computed again.
### Governing provision
- None changed. AASHTO LRFD 10th Ed. (2024) Tables 4.6.2.2.2b-1, 4.6.2.2.2d-1, 4.6.2.2.2e-1, 4.6.2.2.3a-1, 4.6.2.2.3b-1,
  4.6.2.2.3c-1; Eqs. 4.6.2.3-1, 4.6.2.3-2; Art. 3.6.1.4.3b, C3.6.1.1.2 (as the engine and lldf.html's sheet cite them).
### How verified
- No change to any existing output: the Steel Bridge step dump (LLST, 1,920 cases) hashes the same (293fb98c…);
  `node tests/engine/run.mjs lldf loads report steps tex` pass. lldf.html headless checks (fixlog/lldf.md LLRP): every step value of
  types f, g, b/c (incl. S > 18 ft), d and slab equals the app's, 0 KaTeX errors.

## 2026-11-01 — PR: lldf-slab-w (LLSW) — CIP slab equivalent strip: W = physical edge-to-edge width (CALCULATION CHANGE, engineer's decision; was LLRP-O1)
### Where
- `shared/lldf.js`, `memberDF`, the cast-in-place slab branch, anchor `// cast-in-place slab: equivalent strip`.
- Before:
  `const L1=Math.min(p.L,60), W1s=Math.min(geo.roadway,30), W1m=Math.min(geo.roadway,60);`
  `const Es=10+5*Math.sqrt(L1*W1s), Em=Math.min(84+1.44*Math.sqrt(L1*W1m),12*geo.roadway/Math.max(1,geo.NL));`
- After:
  `const L1=Math.min(p.L,60), W1s=Math.min(geo.Wdeck,30), W1m=Math.min(geo.Wdeck,60);`
  `const Es=10+5*Math.sqrt(L1*W1s), Em=Math.min(84+1.44*Math.sqrt(L1*W1m),12*geo.Wdeck/Math.max(1,geo.NL));`
- `SharedLLDF.steps.other` (slab steps): W_1 and the 12W/N_L cap from `geo.Wdeck`; labels and note say W = edge-to-edge width.
- `lldf.html` `memberSteps` (slab): the substituted W_1 is min(W, 30) with W = `geo.Wdeck`; the two-lane step lists W_1, W, N_L.
### Problem
- The strip widths used the clear roadway width (between the railing faces) for W and W_1. Art. 4.6.2.3 defines W as the physical
  edge-to-edge width of the bridge and W_1 as the modified edge-to-edge width (the lesser of the actual width and 30 ft for one lane,
  60 ft for multiple lanes); N_L stays per Art. 3.6.1.1.1 (clear roadway). A wider W gives wider strips and SMALLER distribution
  factors (less conservative than before; it is the code's definition).
### Governing provision
- AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Art. 4.6.2.3, Eqs. 4.6.2.3-1 and 4.6.2.3-2 (and Art. 3.6.1.1.1 for N_L).
### Check case
- L = 35 ft, three lines at 10 ft, overhangs 4 ft, faces 1.5 ft: W = 28 ft, w = 25 ft, N_L = 2, L_1 = 35 ft.
  - Before (W → w = 25): E_1 = 10 + 5√(35 × 25) = 157.902 in, g_1 = 12/157.902 = 0.07600; E_2 = 84 + 1.44√(35 × 25) = 126.596 in
    (≤ 12 × 25/2 = 150), g_2 = 0.09479; g = 0.0948; fatigue 0.0633.
  - After (W = 28): E_1 = 10 + 5√(35 × 28) = 10 + 5(31.305) = 166.525 in, g_1 = 0.07206; E_2 = 84 + 1.44(31.305) = 129.079 in
    (≤ 12 × 28/2 = 168), g_2 = 0.09297; g = 0.0930 (−1.9 %); fatigue 0.07206/1.2 = 0.0601.
  - Test: `tests/engine/lldf.test.mjs` "LLSW".
### Which outputs change (every consumer of shared/lldf.js)
- Only cross-section type "slab" results. The hash harness (1,592 cases vs lldf.html before the move): the 48 slab cases are the
  only ones that differ (CHANGED = /^slab /, 72 outputs: R and the slab steps); every other output hashes identically.
- `apps/steel-bridge` (type a only): unchanged — the 1,920-case LLDF step dump hashes the same (293fb98c…); `node tests/engine/run.mjs
  lldf loads report` pass.
- `lldf.html`: slab results and steps change (sheet, D11 print, Report tab, the DF hand-off "Send DFs" for a slab bridge); every other
  type identical (headless main vs branch).
- `Prestressed Bridge Design.html`, `index.html`: do not load shared/lldf.js; they receive lldf.html's DFs only through the hand-off,
  so only a slab-bridge hand-off would carry the new values.

## 2026-11-01 — PR: lldf-d-fatigue (LLDF-D) — type (d) exterior web: fatigue moment factor without the 1.2 multiple presence factor (CALCULATION CHANGE, engineer's decision; was LLRP-O2)
### Where
- `shared/lldf.js`, `memberDF`, CIP multicell box (d), exterior web return. Before:
  `fatM:gWe*skew.scfM,fatV:fat(shrExt1),fatNote:"We/14 used directly for fatigue moment (verify)",method:"We/14 + e-factor"};`
  After: `fatM:fat(gWe*skew.scfM),fatV:fat(shrExt1),method:"We/14 + e-factor"};` (`fat(x) = x/1.2`; the "verify" note removed).
- `SharedLLDF.steps.other`: the special fatigue step "W_e/14 used directly" removed; the exterior web uses the common step
  g_fat,M = g_M,1/1.2 (lldf.html's sheet fatigue step shows the same formula automatically).
### Problem
- The fatigue moment factor of a type (d) exterior web kept the multiple presence factor 1.2 embedded in the one-lane value W_e/14,
  unlike every other factor (interior webs, other types). Art. 3.6.1.4.3b: when the approximate distribution factors are used for
  fatigue, the 1.2 is removed. The new value is 1/1.2 = 0.833 of the old (less conservative; code-consistent).
### Governing provision
- AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Art. 3.6.1.4.3b (and C3.6.1.1.2); Table 4.6.2.2.2d-1 (W_e/14).
### Check case
- 6 webs at 8 ft, overhangs 3 ft, L = 120 ft: W_e = min(3 + 8/2, 8) = 7.0 ft, g = W_e/14 = 0.5000.
  - No skew: fatigue before 0.5000, after 0.5000/1.2 = 0.4167 (test "LLDF-D").
  - Skew 30°: r_M = 1.05 − 0.25 tan 30° = 0.9057; fatigue before 0.5 × 0.9057 = 0.4528, after 0.4528/1.2 = 0.3774. Interior webs
    unchanged (0.2720).
### Which outputs change (every consumer of shared/lldf.js)
- Only the fatigue moment factor of the two exterior webs of a type (d) bridge (and its step). Hash harness: the 48 type (d) cases
  are the only additional ones that differ (CHANGED = /^slab /, /^d sk/; every other output hashes the same).
- `apps/steel-bridge` (type a): unchanged — 1,920-case step dump 293fb98c…; `node tests/engine/run.mjs lldf loads report` pass.
- `lldf.html`: type (d) exterior fatigue g_M on the sheet, D11 print, Report tab and the DF hand-off; other types identical.
- `Prestressed Bridge Design.html`, `index.html`: no shared/lldf.js; only a type (d) hand-off would carry the new value.

## 2026-11-26 — PR: claude/sb-ridot-curb (PR #1730) (PEDM) — option p.pedLane: the pedestrian load counted as a loaded lane for the multiple presence factor (CALCULATION CHANGE for apps/steel-bridge only, engineer's answer 2026-11-26 Q3; lldf.html unchanged)
- **Why:** the engineer's answer to #1730 Q3: in the RIDOT two-case check (apps/steel-bridge engine/loads.js `cases`, case 2: lanes curb to curb with the pedestrian load) the pedestrian load counts as one loaded lane for m (RIDOT BDM 3.4.1.1.2; AASHTO LRFD 10th Ed. Art. 3.6.1.1.2, which allows it, and C3.6.1.1.2).
- **Where / before / after** (search `PEDM`):
  - New `const pedM=p=>(p&&p.pedLane)?1:0;` after `function multiplePresence(nLanes)`.
  - `leverConfig`: `const m=multiplePresence(N);` → `const m=multiplePresence(N+pedM(p));`, and the result adds `mLanes: N+1` when the option is on.
  - `rigidMethod`: `m=multiplePresence(n)` → `m=multiplePresence(n+pedM(p))`; each trial adds `mLanes: n+1` when on.
  - `memberDF(p,geo,Kg,skew,j)` renamed `memberDF0`; the new `memberDF` returns `memberDF0` unchanged without the option; with it, the factors of `memberDF0(p)` with the fatigue fields (`fatM`, `fatV`, `fatOneM`, `fatOneV`, `fatNote`) of `memberDF0({...p, pedLane:false})` (one fatigue truck, no pedestrian load), plus `pedLane: true` and `u` (that member without the option).
  - `STEPS.lever` / `STEPS.rigid`: the label says "and the pedestrian load as one more loaded lane (m for N + 1 lanes)" and cites Art. 3.6.1.1.2, C3.6.1.1.2 when `mLanes` is set. `STEPS.member` / `finalSteps`: the fatigue steps take the values without the option (`fl1`, `fr1`).
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.1.2 (the pedestrian load may be taken as one loaded lane), Table 3.6.1.1.2-1, C3.6.1.1.2; RIDOT BDM (April 2026) 3.4.1.1.2. m is applied explicitly only in the lever rule and the rigid cross-section (the approximate equations contain it), so only those change.
- **Check case:** apps/steel-bridge, `tests/engine/sb-ridot-curb.test.mjs` (40 ft deck, 10 girders at 3.889 ft, RIDOT, case 2 with 2 lanes): exterior G1 rigid cross-section, 2 lanes: R = 2/10 + 17.5(8.5 − 3.5)/1,247.7 = 0.27013; m = 1.00 → 0.85 (2 lanes + the pedestrian lane): g = 0.27013 → 0.22961; 1 lane: m 1.20 → 1.00. G1 g_M (case 2) = max(lever 1 lane, e·g_int = 0.66011 × 0.39028 = 0.25763, rigid) = 0.27013 → **0.25763** (the e-factor now governs). Fatigue g_fat (one lane, ÷1.2): 0.21922 before and after.
- **Who loads it, tests run (CLAUDE.md §3):** `lldf.html` (never sets `pedLane`: `node tests/engine/run.mjs lldf`, the hash harness against lldf.html before the move, passes: bit-identical); `apps/steel-bridge/index.html` (sets it only through engine/lldf.js `pedJ`, which only engine/loads.js `cases` sets, owner RIDOT with a mountable sidewalk: the steel engine tests and smokes, see the PR).
- **Other copies:** none.

## 2026-12-01 — PR: claude/lldf-kg (LLKG) — Table 4.6.2.2.1-3 columns (e) and (k) behind an optional `p.kgSimpleType`   [calculation option; no change for apps/steel-bridge]
- **Where:** `const KG_SIMPLE={m:1.02,c1:1.03,v:0.97};` gains `KG_SIMPLE_BY={a:KG_SIMPLE,e:{m:1.05,c1:1.07,v:0.93},k:{m:1.09,c1:1.15,v:0.85}}` and `function kgSimpleOf(p)`; `skewFactors` (`KS=kgSimpleOf(p)`: `KG_SIMPLE.c1/.v` → `KS.c1/.v`; condition `BEAM_SLAB.has(p.type)&&Kg` → `…&&(Kg||(p.kgSimple&&p.kgSimpleType))`); `empiricalInterior(…,simple)` accepts a type letter (`true` = (a), as before); `memberDF` passes `p.kgSimple?(p.kgSimpleType||true):false`; `inputErrors` skips the K_g check when `p.kgSimple&&p.kgSimpleType`; steps `skew`/`emp`/`member` print the type's constants (`p.simpleType`); exports `KG_SIMPLE_BY`, `kgSimpleOf`.
- **Governing provision:** AASHTO LRFD 10th Ed. Table 4.6.2.2.1-3 (Owner's concurrence, Art. 4.6.2.2.1).
- **Check case:** type (k), θ 45°, S 9 ft, L 100 ft, simplified: k-term 1.09, c1 = 0.25(1.15)(0.09)^0.5 = 0.08625, r_V = 1 + 0.20(0.85)(1.0) = 1.17. Type (a) without `kgSimpleType`: 1.02 / 1.03 / 0.97 (unchanged). tests/engine/lldf.test.mjs LLKG.
- **Tools that load this file:** lldf.html (uses the option), apps/steel-bridge (does not set it; results unchanged, its tests run in the gated run).

## 2026-12-01 — PR: claude/lldf-owner (LLOW) — lldf.html sets the `p.pedLane` option (PEDM, #1730)   [header comment only]
- **Where:** the file header's PEDM line gains "(LLOW 2026-12-01: lldf.html now sets it too, for owner RIDOT, case 2, on the girders that take the pedestrian load)". The code is #1730's, unchanged (it was ported verbatim while #1730 was open; #1730 has since merged and the port is now identical to main).
- **Check case:** fixlog/lldf.md LLOW (B1 case 2: 0.6667 → 0.5667). **Tools that load this file:** lldf.html, apps/steel-bridge/index.html (unchanged).

## 2026-12-04 — PR: lldf-interactive-xsec (LLDF-SAVG) — option `p.spacingBasis = "avg"`: every S-based approximate equation at the average spacing S_avg   [CALCULATION CHANGE for lldf.html only; apps/steel-bridge unchanged]
- **Why:** the engineer's decision 2026-12-03 (fixlog/lldf.md LLDF-SAVG): with non-uniform spacing, use the average spacing in the LLDF equations; flag only large variations (in lldf.html).
- **Where / before / after** (search `LLDF-SAVG`):
  - New `function avgSpacing(p){ const n=p.spacings.length; return n?p.spacings.reduce((a,b)=>a+b,0)/n:0; }` before `memberSpacing`, exported.
  - `memberSpacing(p,j)`: new first line `if(p.spacingBasis==="avg") return avgSpacing(p);`. Before and without the flag: `j===0` → `p.spacings[0]`, `j===N_b−1` → the last bay, else `(p.spacings[j-1]+p.spacings[j])/2`.
  - `STEPS.member` (girders), the (b, c) and (d) blocks: the S step's label reads "… spacing (average of all bays, S_avg)" when the flag is set; otherwise as before.
  - Unchanged: `geometry` (`Savg` was already the average, for the range check), the lever rule, the rigid method, d_e, the type (d) exterior W_e (`Sadj`, the actual adjacent cell) and the (b, c) exterior `bay`.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) C4.6.2.2.1 (a representative spacing where it is not uniform).
- **Check case:** tests/engine/lldf-savg.test.mjs: type (k), bays 8 / 10 / 12 / 8 ft, L 120 ft, t_s 8 in, K_g 1,255,067 in⁴: interior g_M 0.6832 / 0.7891 / 0.7367 → 0.7101 (S_avg = 9.5 ft), g_V → 0.9180; exteriors unchanged. Uniform spacing: identical with and without the flag for every type.
- **Who loads it, tests run (CLAUDE.md §3):** `lldf.html` (sets the flag: the changes above); `apps/steel-bridge/index.html` via engine/lldf.js (does not set it: results unchanged; the test asserts the adapter has no `spacingBasis`). The full engine run was run.

## 2026-12-10 — PR: claude/lldf-pcine-sdb (PCINE-SDB) — new cross-section type `sdb`: PCI Northeast solid / box deck beams, live-load distribution per PCI sheet DB 06   [CALCULATION ADDITION: a new type only; every existing type unchanged]
- **Why:** engineer, 2026-12-10: "Lets make sure the distribution factors are calculated based on guidance from pci. We should also update the lldf app as well to include this beam type". PCI Northeast published solid deck beams (and box / spread box deck beams) in "Northeast Deck Beam Guide Details", report PCINER-25-DB, 1st Ed., issue date 12/15/2025 (www.pci.org, PCINE technical resources, bridge). Sheet DB 06 gives their live-load distribution; the FAQ: "Solid deck beams and box deck beams are detailed to emulate a solid slab bridge, therefore typical distribution factors do not apply … See Detail Sheet DB 06".
- **Where / before → after** (search `PCINE-SDB`):
  - Header comment: the type list `'a'|…|'slab'` gains `'sdb'`; "Loaded by" gains `apps/ps-bridge/index.html` (it already loaded the file; the PS Bridge PR that uses `stripE` / `sdbDF` follows).
  - `FAMILY`: `slab:"Cast-in-place slab"}` → `slab:"Cast-in-place slab",sdb:"PCI Northeast solid / box deck beams"}`.
  - `memberDF0(p,geo,Kg,skew,j)`: before `// cast-in-place slab: equivalent strip` new line `if(p.type==="sdb") return sdbDF(p,geo,j);`. Before: a type `sdb` did not exist (it would have fallen into the slab strip).
  - New, before `/* Inputs that make the equations divide by zero`:
    ```
    function stripE(L,geo){
      const L1=Math.min(L,60), W1s=Math.min(geo.Wdeck,30), W1m=Math.min(geo.Wdeck,60);
      const EmA=84+1.44*Math.sqrt(L1*W1m), EmB=12*geo.Wdeck/Math.max(1,geo.NL);
      return {L1,W1s,W1m,Es:10+5*Math.sqrt(L1*W1s),EmA,EmB,Em:Math.min(EmA,EmB)};
    }
    function sdbDF(p,geo,j){
      const type=memberType(p,j), label="B"+(j+1), E=stripE(p.L,geo), fat=(one)=>one/1.2;
      let r;
      if(type==="int"){ const Sa=p.spacings[j-1], Sb=p.spacings[j], Smax=Math.max(Sa,Sb); r={Sa,Sb,Smax,w:Smax}; }
      else { const side=(j===0)?"L":"R", o=side==="L"?p.OL:p.OR, rr=side==="L"?p.rL:p.rR, S1=side==="L"?p.spacings[0]:p.spacings[p.spacings.length-1];
        const X0=o-rr+S1/2, X=Math.max(0,X0); r={side,o,rf:rr,S1,X0,X,w:X}; }
      const g1=12*r.w/E.Es, g2=12*r.w/E.Em, g=Math.max(g1,g2);
      Object.assign(r,{Es:E.Es,Em:E.Em,g1,g2,dS:g1,dM:g2});
      return {j,label,type,S:r.w,E,gM:g,gV:g,fatM:fat(g1),fatV:fat(g1),fatOneM:g1,fatOneV:g1,method:"PCI DB 06 strip",r};
    }
    ```
    `stripE` is the cast-in-place slab's own strip expression (the slab branch is unchanged and does not call it).
  - Worked steps (`STEPS`): `other(q, geo, sk, md, w)` gains, before `// slab, Art. 4.6.2.3`, `if (q.type === 'sdb') { sdb(w, q, geo, md); return md; }`; new `sdb(w, q, geo, md, o)` and `DB06` (the citation 'PCI Northeast PCINER-25-DB (12/15/2025) sheet DB 06'), exported with `STEPS` (`return { …, other, sdb, DB06 }`). Step ids: `Es`, `Em`, `S` (interior: max(S_a, S_b)) or `X` (fascia: o − r + S_1/2), `g1`, `g2`, `gM`, `gV` (= g_M), `fatM`.
  - Export: `window.SharedLLDF` gains `stripE, sdbDF`.
  - `skewFactors`: unchanged; for `sdb` (not a box, not a beam-slab) it returns no skew factor (`active:false`), as for the slab.
- **The method (PCINER-25-DB sheet DB 06 "Live load distribution for solid deck beams and box deck beams", paraphrased):** use the equivalent strip width for slab-type bridges, AASHTO LRFD Art. 4.6.2.3 (cross-section a), on the assumption that beams properly connected with distribution reinforcement emulate a slab-type bridge. (1) E per lane; (2) interior LLDF = (beam spacing) / E; (3) fascia LLDF = X / E, X the tributary width of the equivalent strip supported by the fascia beam plus half the joint width between the fascia beam and the first interior beam, with the strip at the inside face of the barrier or curb; these LLDFs for both moment and shear. Mixed beam or joint widths: for each beam, the center-to-center spacings to each abutting beam, the larger used. Spread box deck beams: Art. 4.6.2.2 beam-slab (cross-section b) — not this type (lldf.html type b/c).
- **Decisions (stated in the tool, lldf.html notes and worked steps; CLAUDE.md §6):**
  - D1 X = o − r + S_1/2 (o deck edge → fascia beam CL, r deck edge → traffic face, the joint's CL at mid-bay: exact for beams of equal width; with unequal widths the true CL is off by (b_1 − b_2)/4). DB 06's figure labels X "distance from centerline of fascia beam to centerline of joint", but its text (above) and the figure's strip at the barrier face define the strip from the traffic face to the joint's CL; the text is followed. X < 0 (the face beyond the joint) → X = 0 with a warning.
  - D2 g = max(12w/E_1, 12w/E_2) (w = S or X), as the cast-in-place slab here (the multiple presence factor is in the strip widths, C4.6.2.3); a one-lane roadway is not special-cased (as the slab).
  - D3 no skew factor: DB 06 gives none; Eq. 4.6.2.3-3 (r = 1.05 − 0.25 tan θ ≤ 1.0, "may") is not taken (conservative), as the slab.
  - D4 fatigue = g_1/1.2 (C3.6.1.1.2, Art. 3.6.1.4.3b), as the slab; g_V = g_M (DB 06).
- **Governing provisions:** AASHTO LRFD 10th Ed. (2024) Art. 4.6.2.3, Eqs. 4.6.2.3-1 and 4.6.2.3-2, C4.6.2.3; Art. 3.6.1.1.1; Art. 3.6.1.4.3b, C3.6.1.1.2; PCI Northeast PCINER-25-DB (1st Ed., 12/15/2025) sheets DB 02, DB 06, DB 09 and the FAQ.
- **Check case (tests/engine/lldf-sdb.test.mjs):** 7 PCINE SDB48-15 beams (47.5 in) with the 13.5 in minimum conventional (4 ksi, #5 hooked bars) closure joint of DB 09 → 61 in = 5'-1" on centers (DB 02), L = 37.5 ft (DB 03 preliminary span 2.5 D), deck edges at the fascia beams' outer faces (o = 47.5/24 = 1.979167 ft), 18 in barriers (r = 1.5 ft).
  - W = 2(1.979167) + 6(5.083333) = 34.458333 ft; roadway 31.458 ft → N_L = 2.
  - E_1 = 10 + 5√(37.5 × 30) = 10 + 5(33.5410) = **177.705 in**; E_2 = min(84 + 1.44√(37.5 × 34.4583), 12(34.4583)/2) = min(84 + 1.44(35.9470), 206.75) = **135.764 in**.
  - Interior (B2–B6): S = 5.0833 ft; g_1 = 12(5.0833)/177.705 = 0.3433; g_2 = 61/135.764 = **0.4493 = g_M = g_V**; fatigue 0.3433/1.2 = 0.2861.
  - Fascia (B1, B7): X = 1.979167 − 1.5 + 5.083333/2 = 3.020833 ft; g_1 = 36.25/177.705 = 0.2040; g_2 = 36.25/135.764 = **0.2670 = g_M = g_V**; fatigue 0.1700.
  - Before: no such type (the same beams as type (g), I/J of the solid rectangle, gave 0.2716 / 0.4753 in PS Bridge's check case of #1986; the PS Bridge change to DB 06 is its own PR).
  - Mixed spacings (two 7 in UHPC joints, 4'-6 1/2"): B2, B3 use max(5.0833, 4.5417) = 5.0833 ft.
- **Who loads it, tests run (CLAUDE.md §3):** `lldf.html` (offers the type: fixlog/lldf.md PCINE-SDB); `apps/steel-bridge/index.html` (never sets type `sdb`: results unchanged); `apps/ps-bridge/index.html` (does not call the new functions yet: results unchanged). The full engine suite (`node tests/engine/run.mjs`) and the LLDF, steel and PS lldf smokes were run (PR description).
- **Saved data:** none changed (a new value of the existing `type` input only). **Other copies:** none.

## 2026-12-21 — DEFL — The d_e step shows the −1.0 ft floor only where it applies (display only)
Engineer, 2026-12-21 (a screenshot of "d_e = max(d_e, −1.0) = max(1.00, −1.0) = 1.00 ft", read as a max with +1.0): "reword it, only show
the floor when it applies". No value changes: d_e, e_M, e_V and every factor are computed as before.
- **`extSteps` (beam-slab exterior girder, anchor `// DEFL (2026-12-21`):** before: always `eq: '\max(d_{e}, -1.0)'`, `sub: '\max(<d_e>, -1.0)'`,
  label "d_e used in the e-factors", note only above 5.5 ft. After: d_e < −1.0 ft: the same max() form, label "… below the range of
  applicability (−1.0 ≤ d_e ≤ 5.5 ft), limited to −1.0 ft", note "the actual d_e is used in the lever rule and the rigid cross-section; the
  limit applies to the e-factors only"; otherwise `eq: ''`, `sub: ''` (the step reads "d_e = 1.00 ft"), label "d_e used in the e-factors
  (the actual value)", note "Within the range of applicability (−1.0 ≤ d_e ≤ 5.5 ft): used as is." (above 5.5 ft: "outside the range …;
  used as is (not limited)").
- **`deStep` in `other` (types b/c floor 0 ft, d floor −2.0 ft; f/g no floor):** the max() form only when d_e is below the floor (label "…
  limited to <floor> ft"); otherwise d_e as is, note "Not below <floor> ft: used as is." Type f/g (o − f) unchanged.
- Governing provision (unchanged, cited): AASHTO LRFD 10th Ed. Table 4.6.2.2.2d-1 (range of applicability −1.0 ≤ d_e ≤ 5.5 ft), Art. 4.6.2.2.2d.
- **Check case** (`tests/engine/lldf-de-step.test.mjs`, the Steel Bridge built-in fixture builtin_AASHTO, G1): d_e = 1.75 ft: "d_e = 1.75 ft";
  overhangs 0.25 ft: d_e < −1.0: "d_e = max(d_e, -1.0) = max(<d_e>, -1.0) = -1.00 ft", e_M = 0.77 − 1/9.1 = 0.6601 (as before).
- **Who loads it, tests run (CLAUDE.md §3):** `lldf.html` (its Report tab writes these steps), `apps/steel-bridge/index.html` (Loads & LLDF
  tab), `apps/ps-bridge/index.html` (loads shared/lldf.js; its own exterior d_e step, engine/worked.js DE-1, already shows the limit only
  when it applies: unchanged). Engine tests of all three: listed in the PR.
- **Saved data:** none. **Other copies:** none.

## 2026-12-21 — SHLL-A, SHLL-C — c_1 with each girder's own spacing S; one design lane takes the one-lane factors only [CALC]
Engineer's decisions 2026-12-18 (a) and (c), pending/steel-bridge.md "SHLL": the same rules in every app. PS Bridge already had both.
**First of the SHLL PRs;** (d) types f/g and NEXT, (b) the taper option and `applyLine` follow.
### SHLL-A, moment skew coefficient (AASHTO LRFD 10th Ed. Table 4.6.2.2.2e-1; types a, e, k)
- Before (`skewFactors`): `c1 = 0.25(K_g/12Lt_s³)^0.25 (S_avg/L)^0.5`, one r_M for every girder.
- After: new `memberSkew(p, geo, Kg, skew, j)` (exported), used first in `memberDF0`: `c1 = 0.25(K_g/12Lt_s³)^0.25 (S/L)^0.5`,
  S = `memberSpacing(p, j)` (interior: average of the two adjacent bays; exterior: its bay). `skewFactors` itself (S_avg) is unchanged; the
  same record is used with equal bays, θ < 30° or `spacingBasis: 'avg'`. `memberDF` returns it as `sk`. r_V has no S for these types.
- Steps: `skew()` takes `p.rMs` (one step listing every girder's r_M); `member()` adds `c1`, `scfM` with the girder's S.
### SHLL-C, one design lane (Art. 3.6.1.1.1: roadway under 20 ft; the one-lane columns of Tables 4.6.2.2.2b-1 to 3b-1; Eq. 4.6.2.3-1)
- Before (`memberDF0`): g = max(one lane, two or more lanes) whatever N_L. After: with `geo.NL === 1`, g = the one-lane value; exterior
  beam-slab girders max(lever rule, rigid cross-section), one lane each (`r.momExt2`, `r.shrExt2` = g_rigid r). `nl1: true` on the member;
  the two-lane values stay in the record, not used. Every type except `sdb` (PCI Northeast DB 06: not applied in PS Bridge either).
- Fatigue factors: one lane already, unchanged by C (by A only through r_M).
### Check cases (`tests/engine/lldf-shll.test.mjs`)
- A: steel, L = 120 ft, t_s = 8 in, K_g = 8(60,000 + 60(40)²) = 1,248,000 in⁴, θ = 45°, bays 8, 12, 8, 8 ft (S_avg = 9 ft).
  (K_g/12Lt_s³)^0.25 = (1,248,000/737,280)^0.25 = 1.1406; tan 45° = 1. Before, all: c_1 = 0.25(1.1406)(9/120)^0.5 = 0.0781, r_M = 0.9219.
  After: G2 (S = 10): c_1 = 0.25(1.1406)(10/120)^0.5 = 0.0823, r_M = 0.9177: g_M 0.6788 → 0.6757. G5 (S = 8): c_1 = 0.0736, r_M = 0.9264:
  g_M 0.6776 → 0.6808.
- C: 4 girders at 5 ft, overhangs 3 ft, faces 1.5 ft: roadway 18 ft, N_L = 1, no skew, same girder. G2: g_V before
  0.2 + 5/12 − (5/35)² = 0.5963, after 0.36 + 5/25 = 0.5600; g_M before 0.4548 (two lanes), after 0.3291 (one lane). G1: 0.588 (rigid,
  one lane) before and after.
- Survey, 1,589 cases (7,411 girders) old engine against new: 818 girders change, all with N_L = 1 or unequal bays at θ ≥ 30°; SHLL-A alone
  changes g_M by −1.7 % to +1.8 %; SHLL-C never raises a factor.
### Who loads it (CLAUDE.md §3)
`lldf.html`, `apps/steel-bridge/`: results change as above. `apps/ps-bridge/`: unchanged (it passes no skew to the engine and applies its own
one-lane rule, engine/rigid.js, to the same values). Saved data: none. Tests changed: `lldf-hash.mjs` / `lldf.test.mjs` (SHLL cases set apart).

## 2026-12-21 — SHLL-D — Types f / g and NEXT F per stem in the shared engine (one copy; no result changes)
Engineer's decision 2026-12-18 (d), pending/steel-bridge.md "SHLL". Second of the SHLL PRs.
- **New, exported:** `boxE(de, b)` (exterior e-factors of types f, g: Tables 4.6.2.2.2d-1, 4.6.2.2.3b-1), `boxSkew(L, d, tanM, tanV)` (Tables
  4.6.2.2.2e-1, 4.6.2.2.3c-1): the expressions `memberDF0` and `skewFactors` had, now called by them; `nextStems(X, g, c)`, `nextDF(o)`: NEXT F
  per stem, moved line for line from `apps/ps-bridge/engine/lldf-next.js` compute (NX-1, NX-O1, NL1-FG); input and output in its comment.
- **PS Bridge** calls them: fixlog/ps-bridge.md, same ID. `lldf.html`, `apps/steel-bridge/`: results unchanged (they do not call `nextDF`).
- **Not moved, PS Bridge's own rules:** the I / J range rule for shear (PS35-D4: outside Table 4.6.2.2.3a-1 the larger of the shear and moment
  factors), the smaller-skew rule for the moment (PS35-D5), J of the outline, the worked steps. The LLDF app got
  PS35-D4 the same day (SHLL-IJ, below).
- **Check case** (`tests/engine/lldf-shll-d.test.mjs`): NEXT, S_b = 10 ft, L = 70 ft, t_s = 8 in, N_b = 4, stems 60 in apart, stem K_g = 430,080 in⁴ =
  12 L t_s³ (stiffness term 1.0), no skew. Stem S = 5 ft: g_M2 = 0.075 + (5/9.5)^0.6 (5/70)^0.2 = 0.4763, g_V2 = 0.2 + 5/12 − (5/35)² = 0.5963;
  interior beam g_M = 0.9527, g_V = 1.1925. Exterior, d_e = 4.5 ft: d_e,st = 2.0 ft, lever 1.2(0.5)(5/5) = 0.600, e g_M2 = 0.9898(0.4763) = 0.4715,
  rigid (2 lanes) 2/8 + 17.5(17)/1050 = 0.5333: g_M = 0.600 + 0.4763 = 1.0763 (lever rule). The same before and after.
- **How verified:** old and new PS Bridge functions on 40,000 random inputs (20,000 each): every number bit-identical; the hash test of
  `lldf.test.mjs` unchanged. Saved data: none.

## 2026-12-21 — SHLL-IJ — Box beams (types f, g) with I or J outside Table 4.6.2.2.3a-1: shear not less than the moment factor [CALC]
Engineer, 2026-12-21: "make the LLDF app match PS Bridge" (PS Bridge: PS35-D4, since 2026-11-14).
- **Provision:** AASHTO LRFD 10th Ed. Art. 4.6.2.2.3a: with I or J outside the limits of Table 4.6.2.2.3a-1 (40,000 ≤ I ≤ 610,000 in⁴, 25,000 ≤ J ≤
  610,000 in⁴) the moment factor may be used for shear. Both apps take the larger of the two (conservative).
- **Before** (`memberDF0`, types f, g): g_V = max(g_V,1, g_V,2) r_V, whatever I and J. **After:** new `boxShear(I, J, gV, gM)` (exported): out of the
  limits g_V = max(shear equation, moment factor) r_V, both before skew; interior and exterior (with their e-factors); one design lane: the
  one-lane values. The member gets `ijOut: { gVeq, gM, gov }`. Within the limits: unchanged. The fatigue shear factor keeps the one-lane
  shear equation (PS Bridge has no fatigue shear factor to match).
- Steps: `otherFinal` writes the rule, the substitution and what governs.
- **Check case** (`tests/engine/lldf-shll-ij.test.mjs`): L = 20 ft, b = 48 in, N_b = 5, I = 7,000, J = 2,333 in⁴ (I/J = 3), 18 ft roadway (one lane), no
  skew, interior beam: k = 2.5(5)^−0.2 = 1.8119; g_M1 = 1.8119(48/666)^0.5(3)^0.25 = 0.6402; g_V1 = (48/2600)^0.15(3)^0.05 = 0.5805.
  g_V before 0.5805, after 0.6402.
- **How often it governs:** on a grid of out-of-range beams (L 20 to 120 ft, b 36 to 60 in, I/J 0.3 to 3) only with I/J ≥ 2 on short spans; the
  largest rise was 10 % (the check case). For most slabs and boxes the shear equation still governs and g_V does not change.
- **Who loads it (§3):** `lldf.html`: changes as above. `apps/ps-bridge/`: `engine/lldf-fg.js` calls `boxShear`; every number bit-identical on 40,000
  random inputs. `apps/steel-bridge/`: type a only, unchanged. Saved data: none.

## 2026-12-22 — SHLL-E — Where each factor is used along a girder line: one copy of the rules
Engineer's rules 2026-12-11 to 2026-12-17 (pending/steel-bridge.md "SHLL"), AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1, Art. 4.6.2.2.3c.
- **New, exported:** `useL(spans, effect, k)` (L per effect: M+, V the span; M−, R at an interior support ½(L₁ + L₂); an end support the end span),
  `pierRun(M, i, step)` (the stations of a pier region: from the support while the moment of a uniform load on all spans is negative),
  `supportG(k, gSpan, gPier)` (moved from Steel Bridge `gVsup`), `skewTaper(c, x, a, L)` (moved from Steel Bridge).
- **Who calls them:** `apps/steel-bridge/` (`engine/analysis.js`, `engine/lldf.js` regions): results change at the pier-region ends, see
  fixlog/steel-bridge.md SHLL-E [CALC]. `apps/ps-bridge/` (`engine/lldf-pier.js`): the same rule as before, no result change. `lldf.html`: not used,
  unchanged.
- **Check case:** `tests/engine/sb-pier-lldf.test.mjs` (fixlog/steel-bridge.md SHLL-E). Saved data: none.

## 2026-12-22 — NXLL — NEXT F as a cross-section type of the shared engine (`memberDF` type `'next'`)   [CALC: a new type; no existing result changes]
Engineer, 2026-12-22: "add the NEXT beam type to lldf": NEXT F only, the shared per-stem method as Prestressed Bridge Design (`nextDF`).
- **New, exported:** `nextMember(p, geo, Kg, j)`, before `inputErrors`; anchor `function nextMember(p,geo,Kg,j){`. It calls `nextDF` (SHLL-D, unchanged)
  with S_b = `memberSpacing(p, j)` (the girder line's own spacing), K_g,beam = `Kg` (the whole beam), c = `p.nextCC`/2 in (default 60/2),
  d_e = `geo.deL` / `geo.deR`, the beam lines `geo.pos`, θ_M = |skew| for r_M and θ_V = |skewV| (else |skew|) for c_V, each ≤ 60°. Design factors per beam:
  g_M = r_M · (interior 2 g_M,int; exterior g_M,ext + g_M,int), g_V = c_V · (likewise); one design lane (N_L = 1): the one-lane values `nx.one`;
  fatigue: interior 2 g_M1 r_M / 1.2, exterior (max(lever, R_1) + g_M1) r_M / 1.2 (shear: g_V1, c_V). The record carries `nx` (`nxV` when θ_V ≠ θ_M), `sk`
  {scfM, scfV, thM, thV, c1}, rawM, rawV, gM, gV, fatOneM/V, fatM/V, method.
- **Changed lines:**
  - `memberDF0`, after `if(p.type==="sdb") return sdbDF(p,geo,j);`: added `if(p.type==="next") return nextMember(p,geo,Kg,j);`.
  - `computeBridge`: before `const Kg=BEAM_SLAB.has(p.type)?p.n*(p.I+p.A*p.eg*p.eg):null;`, after `const Kg=BEAM_SLAB.has(p.type)||p.type==="next"?p.n*(p.I+p.A*p.eg*p.eg):null;`.
  - `inputErrors`: a `p.type==="next"` block: t_s > 0 ("NEXT F: slab thickness …"), K_g = n(I + A e_g²) > 0 ("NEXT F: K_g …"), N_b ≥ 2.
  - `FAMILY.next = "NEXT F beam (per stem)"`; the header's type list names `'next'` (input `nextCC`); `nextMember` exported.
- **Governing provisions:** AASHTO LRFD 10th Ed. Table 4.6.2.2.1-1 type (k) per stem; Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1, 4.6.2.2.2d-1, 4.6.2.2.3b-1,
  4.6.2.2.2e-1, 4.6.2.2.3c-1; Eq. C4.6.2.2.2d-1; Arts. 3.6.1.1.1, 3.6.1.4.3b; MassDOT LRFD Bridge Manual 3.5.4.3 (a beam = the sum of its two stems).
- **Check case** (`tests/engine/lldf-next.test.mjs`, hand values): 4 beams at 10 ft, L = 70 ft, t_s = 8 in, K_g,beam = 860,160 in⁴ (stem 430,080 =
  12 L t_s³, stiffness term 1.0), overhangs 6 ft, barrier 1.5 ft (d_e = 4.5 ft), stems 60 in apart, N_L = 3, no skew.
  Stem S = 5 ft: g_M1 = 0.06 + (5/14)^0.4 (5/70)^0.3 = 0.3602, g_M2 = 0.4763, g_V1 = 0.36 + 5/25 = 0.5600, g_V2 = 0.5963.
  Interior beam: g_M = 2(0.4763) = 0.9527, g_V = 2(0.5963) = 1.1925, fatigue 2(0.3602)/1.2 = 0.6002.
  Exterior: d_e,st = 4.5 − 2.5 = 2.0 ft; lever 1.2 × 0.5(5 + 0)/5 = 0.600; e_M g_M2 = (0.77 + 2/9.1)(0.4763) = 0.4715; rigid (8 stems, X_ext = 17.5,
  Σx² = 1,050) two lanes 2/8 + 17.5(14.5 + 2.5)/1050 = 0.5333, one lane 1.2(1/8 + 17.5(14.5)/1050) = 0.4400. g_M = 0.600 + 0.4763 = 1.0763,
  g_V = 0.600 + 0.5963 = 1.1963, fatigue (0.600 + 0.3602)/1.2 = 0.8001. Before: type `next` did not exist (no result).
- **How verified:** `tests/engine/lldf-next.test.mjs` (6 tests: the hand case, parity with `nextDF` on unequal bays with θ 35° / θ_V 45°, skew 40°, one lane,
  input errors) with `psbridge-lldf-next` (18 passed); `tests/engine/lldf-hash.mjs` (0 results differ: every other type unchanged).
- **Who loads it (§3):** `lldf.html` (uses the new type, fixlog/lldf.md NXLL); `apps/steel-bridge/`, `apps/ps-bridge/`: unchanged (they never pass
  type `'next'` to `memberDF` / `computeBridge`; PS Bridge calls `nextDF` itself). Saved data: none here.

## 2026-12-24 — SHLL-W — The span length rule in words, beside the rule itself (`USE_L`)   [TEXT ONLY; no result changes]
Engineer, 2026-12-24: "yes, fix the report wording" (the SHLL note of 2026-12-17: the LLDF app's sentence should come from the shared rules).
- **New, exported:** `USE_L = { ref, text }`, before `useL`: the table (AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1) and the rule `useL` applies, in words. `useL` itself is unchanged.
- **Who uses it:** `lldf.html` (fixlog/lldf.md SHLL-W). `apps/steel-bridge/` and `apps/ps-bridge/` load the file and keep their own notes: unchanged.
- **Check case:** spans 110 / 140 / 110 ft: positive moment and shear in span 2, L = 140 ft, also near a pier; negative moment and the reaction at pier 1, L = (110 + 140)/2 = 125 ft; the end reaction, 110 ft. The test SHLL-W in `tests/engine/sb-pier-lldf.test.mjs` checks the words against these.
