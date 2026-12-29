# Fix log — Timber Beam Check.html

Governing basis used for fixes: NDS 2018 (ANSI/AWC NDS-2018) and NDS Supplement 2018 Ed., ASD; ASCE 7-16 Sec. 2.4.1 ASD load combinations; IBC Table 1604.3 for the deflection limits (user-editable).

## 2026-10-04 — PR: claude/fix-timber (PR #6: https://github.com/mlococo88/All-Structural/pull/6)

Scope: the engineer asked for this tool to be **fixed fully**. The calculation engine was rewritten as one pure function, `runTimberCheck(inp)`, placed between `SIZES_DB` and `// --- UI COMPONENTS ---`. The old inline engine in the component (from `// --- CALCULATION ENGINE ---` / `// Safe parsing inputs` down to `const dcr_def = ...`) was replaced by a single call:

```js
            // --- CALCULATION ENGINE (see runTimberCheck) ---
            const res = runTimberCheck({ span, spacing, bearingLen, bearingInterior, unbracedLen, wDead, wLive, wSnow, wWind, wRoofLive, pointLoads, loadCombo, selfWeight,
                species, grade, sizeLabel, customB, customD, isManual, manualProps, customMaterials, moisture, temp, incising, repetitive, flatUse,
                creepFactor, notchDepth, deflLimitLL, deflLimitTL, latSupport });
```

To re-apply by hand, copy the block from `// --- DATABASE ---` to `// --- UI COMPONENTS ---` from this commit. The per-fix entries below give the exact old and new lines for each item. The file keeps its CRLF line endings.

### Worked check case (requested by the engineer)

DF-L No.2 2x10 joists at 16 in. o.c., simple span 14 ft, D = 10 psf, L = 40 psf. Other inputs are at the tool defaults: self-weight on (34 pcf), repetitive on, dry, ≤ 100 °F, not incised, edgewise, continuous lateral support, bearing 3.5 in. at the member end, Kcr = 1.5, no notch.

Section: b = 1.5 in., d = 9.25 in., A = 13.875 in², S = 21.39 in³, I = 98.93 in⁴.
Loads: trib = 16/12 = 1.333 ft; w_self = 34 × 13.875/144 = 3.276 plf; w_D = 10 × 1.333 + 3.276 = 16.61 plf; w_L = 40 × 1.333 = 53.33 plf; D + L = 69.94 plf.

| Item | Before | After | Hand check (after) |
|---|---|---|---|
| Fb (reference) | 900 × 0.75 (grade "mod") = 675 | 900 (Table 4A DF-L No.2) | — |
| CF | 1.0 (formula, d ≤ 12) | 1.1 (Table 4A, 10 in. wide) | — |
| Fb′ (D+L, CD 1.0, Cr 1.15) | 675 × 1.15 = 776 psi | 900 × 1.0 × 1.1 × 1.15 = 1138.5 psi | — |
| M (D+L) | 1713.6 ft-lb | 1713.6 ft-lb | 69.94 × 14²/8 = 1713.6 |
| fb | 961.3 psi | 961.3 psi | 1713.6 × 12/21.39 = 961.3 |
| **fb/Fb′** | **1.238 (NG)** | **0.844 (OK)** | 961.3/1138.5 |
| V at d (D+L) | 435.7 lb | 435.7 lb | 489.6 − 69.94 × 0.771 = 435.7 |
| fv / Fv′ | 47.1/180 = 0.262 | 47.1/180 = 0.262 | 1.5 × 435.7/13.875 = 47.1 |
| R (max of both ends) | 489.6 (left only) | 489.6 | 69.94 × 7 |
| Cb | 1.107 (applied at end bearing) | 1.0 (end bearing) | NDS 3.10.4 |
| Fc⊥′ | 692 psi | 625 psi | 625 × 1.0 |
| fc⊥ / Fc⊥′ | 93.3/692 = 0.135 | 93.3/625 = 0.149 | 489.6/(1.5 × 3.5) = 93.3 |
| E′ | 1,600,000 | 1,600,000 | — |
| ΔD | 0.091 in. | 0.091 in. | 5wL⁴/384EI with w = 16.61 plf |
| ΔL | 0.291 in. (computed, not checked) | 0.291 in. = L/577 | 5 × 4.444 × 168⁴/(384 × 1.6e6 × 98.93) = 0.291 |
| LL check, L/360 = 0.467 in. | not checked | 0.624 | 0.291/0.467 |
| ΔT = 1.5ΔD + ΔL | 0.427 in. | 0.427 in. | 1.5 × 0.091 + 0.291 |
| TL check, L/240 = 0.700 in. | 0.610 | 0.610 | 0.427/0.700 |
| Headline | 123.8 % Bending (NG) | 84.4 % Bending, combination D + L (OK) | — |

Governing combinations (after): D + L for bending, shear and bearing. The D-only combination (CD 0.9) gives fb/Fb′ = 228/1024.7 = 0.223.

**Less conservative:** the old tool failed this joist (123.8 %) because of the double grade reduction (Fb 675) and the missing CF = 1.1. The corrected result is 84.4 %. Bearing is slightly more conservative (0.135 → 0.149).

Source of numbers: before = the ORIGINAL file's lines 67-88 and 361-482, extracted verbatim and run in node; after = the new `runTimberCheck` extracted verbatim from the edited file and run in node; also confirmed in the rendered report (React 18.2 server render of the transpiled page).

### F1. Reference design values: per-grade tabulated values replace base × grade multiplier   [calc change] [mixed: see below]
- **Where:** `DEFAULT_SPECIES`, `GRADES_DB` (≈ lines 67-79 at time of fix), the new `REF_4A` and `REF_4B_SP` tables, and the reference-value block of `runTimberCheck`. Anchor: `const REF_4A = {`
- **Problem:** the species base values were already the No.2 values, and Fb was then multiplied by a grade "mod" (No.2 0.75, No.1 0.85, SS 1.0, Stud 0.60). So DF-L No.2 used Fb = 675 instead of 900, and SS used 900 instead of 1500. E/Emin never changed with grade: Stud stiffness was unconservative, SS was conservative. The SP values (Fb 850) were not Table 4B values.
- **Governing provision:** NDS Supplement 2018 Ed., Table 4A (DF-L, HF, SPF) and Table 4B (Southern Pine).
- **Before:**
  ```js
  'DF-L': { name: 'Douglas Fir-Larch', G: 0.50, dens: 34, F_b: 900, F_v: 180, E: 1600000, F_c_perp: 625, Emin: 580000 },
  'SP': { name: 'Southern Pine', G: 0.55, dens: 36, F_b: 850, F_v: 175, E: 1400000, F_c_perp: 565, Emin: 510000 },
  'HF': { name: 'Hem-Fir', G: 0.43, dens: 30, F_b: 850, F_v: 150, E: 1300000, F_c_perp: 405, Emin: 470000 },
  'SPF': { name: 'Spruce-Pine-Fir', G: 0.42, dens: 29, F_b: 875, F_v: 135, E: 1400000, F_c_perp: 425, Emin: 510000 },
  ...
  'SS': { name: 'Select Structural', mod: 1.0 }, 'No.1': { name: 'No. 1', mod: 0.85 }, 'No.2': { name: 'No. 2', mod: 0.75 }, 'Stud': { name: 'Stud', mod: 0.60 },
  ...
  const gMod = GRADES_DB[grade] ? GRADES_DB[grade].mod : 1.0; // Safety check here
  return { Fb: s.F_b * gMod, Fv: s.F_v, E: s.E, Emin: s.Emin, FcPerp: s.F_c_perp, G: s.G, dens: s.dens };
  ```
- **After:** `DEFAULT_SPECIES` keeps only name, G and dens (for self-weight); `GRADES_DB` keeps only names. The values are in the table below, coded as `[Fb, Ft, Fv, Fc_perp, Fc, E, Emin]`:
  ```js
  const REF_4A = {
      'DF-L': { 'SS': [1500, 1000, 180, 625, 1700, 1900000, 690000], 'No.1': [1000, 675, 180, 625, 1500, 1700000, 620000], 'No.2': [900, 575, 180, 625, 1350, 1600000, 580000], 'Stud': [700, 450, 180, 625, 850, 1400000, 510000] },
      'HF':   { 'SS': [1400, 925, 150, 405, 1500, 1600000, 580000], 'No.1': [975, 625, 150, 405, 1350, 1500000, 550000], 'No.2': [850, 525, 150, 405, 1300, 1300000, 470000], 'Stud': [675, 400, 150, 405, 800, 1200000, 440000] },
      'SPF':  { 'SS': [1250, 700, 135, 425, 1400, 1500000, 550000], 'No.1': [875, 450, 135, 425, 1150, 1400000, 510000], 'No.2': [875, 450, 135, 425, 1150, 1400000, 510000], 'Stud': [675, 350, 135, 425, 725, 1200000, 440000] },
  };
  const REF_4B_SP = { 'No.2': { '2-4': [1100, null, 175, 565, null, 1400000, 510000], '5-6': [1000, null, ...], '8': [925, ...], '10': [800, ...], '12': [750, ...] } };
  ```
  A grade or size that is not built in (SP SS/No.1/Stud, Stud 8 in. and wider, timbers) shows a red "No results" panel that tells the user to use Manual values. It never falls back to another grade.
- **Effect:** DF-L No.2 Fb goes from 675 to 900 (**less conservative**, now correct). DF-L SS goes from 900 to 1500 (**less conservative**). Stud E goes from 1.6M to 1.4M (**more conservative**). SP No.2 2x10 Fb goes from 850 × 0.75 = 638 to 800 (**less conservative**), and SP No.2 2x4 goes from 638 to 1100 (**less conservative**).
- **Check case:** see the worked check case above (Fb′ 776 → 1138.5).
- **How verified:** node run of the old and new engines; React render.
- **Other copies of this code:** none known.

#### Reference values entered: please verify each one against the NDS Supplement (2018 Ed.)

Units are psi. "Conf." is my confidence in each value. Everything still needs verifying against the printed Supplement before the tool is relied on.

| Table | Species | Grade | Fb | Ft | Fv | Fc⊥ | Fc | E | Emin | Conf. |
|---|---|---|---|---|---|---|---|---|---|---|
| 4A | DF-L | Select Structural | 1500 | 1000 | 180 | 625 | 1700 | 1,900,000 | 690,000 | High |
| 4A | DF-L | No.1 | 1000 | 675 | 180 | 625 | 1500 | 1,700,000 | 620,000 | High |
| 4A | DF-L | No.2 | 900 | 575 | 180 | 625 | 1350 | 1,600,000 | 580,000 | High |
| 4A | DF-L | Stud | 700 | 450 | 180 | 625 | 850 | 1,400,000 | 510,000 | High |
| 4A | Hem-Fir | Select Structural | 1400 | 925 | 150 | 405 | 1500 | 1,600,000 | 580,000 | High |
| 4A | Hem-Fir | No.1 | 975 | 625 | 150 | 405 | 1350 | 1,500,000 | 550,000 | High |
| 4A | Hem-Fir | No.2 | 850 | 525 | 150 | 405 | 1300 | 1,300,000 | 470,000 | High |
| 4A | Hem-Fir | Stud | 675 | 400 | 150 | 405 | 800 | 1,200,000 | 440,000 | Medium-high (verify Ft, Fc) |
| 4A | SPF | Select Structural | 1250 | 700 | 135 | 425 | 1400 | 1,500,000 | 550,000 | High |
| 4A | SPF | No.1/No.2 (one combined grade in Table 4A) | 875 | 450 | 135 | 425 | 1150 | 1,400,000 | 510,000 | High |
| 4A | SPF | Stud | 675 | 350 | 135 | 425 | 725 | 1,200,000 | 440,000 | Medium-high (verify Ft, Fc) |
| 4B | Southern Pine | No.2, 2"-4" wide | 1100 | not entered | 175 | 565 | not entered | 1,400,000 | 510,000 | **Medium: VERIFY** (post-2013 SP values) |
| 4B | Southern Pine | No.2, 5"-6" wide | 1000 | not entered | 175 | 565 | not entered | 1,400,000 | 510,000 | **Medium: VERIFY** |
| 4B | Southern Pine | No.2, 8" wide | 925 | not entered | 175 | 565 | not entered | 1,400,000 | 510,000 | **Medium: VERIFY** |
| 4B | Southern Pine | No.2, 10" wide | 800 | not entered | 175 | 565 | not entered | 1,400,000 | 510,000 | **Medium: VERIFY** |
| 4B | Southern Pine | No.2, 12" wide | 750 | not entered | 175 | 565 | not entered | 1,400,000 | 510,000 | **Medium: VERIFY** |
| 4B | Southern Pine | Select Structural, No.1, Stud | **not entered** | | | | | | | Not confident. The tool requires Manual values. |

Ft and Fc are listed for completeness only. This tool has no axial load, so they are never used.

Factor tables entered (Table 4A footnotes; Table 4B uses the same Cfu and wet-service factors):

| Item | Value entered | Conf. |
|---|---|---|
| CF for Fb, SS/No.1/No.2, nominal width 2-4 / 5 / 6 / 8 / 10 / 12 / 14+ (2" & 3" thick) | 1.5 / 1.4 / 1.3 / 1.2 / 1.1 / 1.0 / 0.9 | High |
| Same, 4" thick | 1.5 / 1.4 / 1.3 / 1.3 / 1.2 / 1.1 / 1.0 | High |
| CF for Fb, Stud, 2-4 / 5-6 wide | 1.1 / 1.0 (8"+ → No.3 values, not built in) | High |
| Cfu, width 2-3 / 4 / 5 / 6 / 8 / 10+ (2" & 3" thick) | 1.00 / 1.10 / 1.10 / 1.15 / 1.15 / 1.20 | High |
| Cfu, 4" thick | — / 1.00 / 1.05 / 1.05 / 1.05 / 1.10 | High |
| SP (Table 4B) CF | 1.0 (size-specific values); 0.9 on Fb for widths over 12 in. (applied to the 12 in. values) | Medium-high |
| CM, dimension lumber | Fb 0.85 only if Fb·CF > 1150 psi; Fv 0.97; Fc⊥ 0.67; E/Emin 0.9 (Ft 1.0; Fc 0.8 if Fc·CF > 750, not used) | High |
| CM, timbers (Table 4D, Manual mode only) | Fb 1.00; Fv 1.00; Fc⊥ 0.67; E/Emin 1.00 | High |

### F2. No grade selector in the UI   [bug fix] [no result change for default No.2]
- **Where:** Material accordion, after the species `<select>`. Anchor: `{Object.keys(GRADES_DB).map(k=><option key={k} value={k}>{GRADES_DB[k].name}</option>)}`
- **Problem:** `grade` had no control. It was stuck at No.2, so SS, No.1 and Stud were unreachable except by loading a file.
- **Governing provision:** n/a
- **Before:** (no control)
- **After:**
  ```jsx
  {!customMaterials[species] && (
      <select value={grade} onChange={e=>setGrade(e.target.value)} className="w-full p-2 text-xs border rounded dark:bg-slate-800 dark:border-slate-600">
          {Object.keys(GRADES_DB).map(k=><option key={k} value={k}>{GRADES_DB[k].name}</option>)}
      </select>
  )}
  ```
- **Check case:** render test shows the select. Picking HF SS 2x10 gives Fb′ = 1400 × 1.1 × 1.15 = 1771 psi.
- **How verified:** React server render.
- **Other copies of this code:** none known.

### F3. Size factor CF: tabulated for dimension lumber; (12/d)^(1/9) only for timbers   [calc change] [less conservative for 2x4–2x10; more conservative for custom dimension lumber over 12 in.]
- **Where:** `runTimberCheck`, CF block. Anchor: `CF = T4A_CF_FB[wg][thick4 ? 1 : 0]`
- **Problem:** `CF = (d>12) ? (12/d)^(1/9) : 1.0` is the Beams & Stringers / Posts & Timbers rule (NDS 4.3.6.2). Dimension lumber uses the tabulated Table 4A CF.
- **Governing provision:** NDS Supplement 2018 Table 4A footnote (size factor); NDS 2018 4.3.6.2.
- **Before:**
  ```js
  const CF = (d_safe > 12) ? Math.pow((12/d_safe), 1/9) : 1.0;
  ```
- **After:**
  ```js
  if (cat === 'dim') {
      if (cfIncluded) { CF = (!userVals && inp.species === 'SP' && wg >= 14) ? 0.9 : 1.0; ... }
      else if (useStudCF) { CF = T4A_CF_FB_STUD[wg]; ... }
      else { CF = T4A_CF_FB[wg][thick4 ? 1 : 0]; ... }
  } else {
      CF = (!cfIncluded && d > 12) ? Math.pow(12 / d, 1 / 9) : 1.0; ...
  }
  ```
  The size class comes from the section. Thickness b ≤ 3.5 in. is dimension lumber; b ≥ 4.5 in. (5x5 and larger) is a timber. Width group: `widthGroup(d)` maps the actual dressed width to the nominal group, rounding a non-standard width UP to the next group. That gives the smaller CF, so it is conservative.
- **Behaviour change in Manual mode:** Table 4A CF is now applied to a manually entered Fb for dimension sizes (before, it was 1.0 for d ≤ 12). The new checkbox "Fb already size-specific (CF = 1.0, e.g. SP Table 4B)" turns this off. This is **less conservative** for manual users of 2x4–2x10 who had entered Table 4A values; it is now correct.
- **Check case:** 2x10 CF 1.0 → 1.1 (see the worked check case). 2x4 gets 1.5; 2x12 gets 1.0; a custom 1.5 × 13.25 gets 0.9 (before: (12/13.25)^(1/9) = 0.989).
- **How verified:** node run.
- **Other copies of this code:** none known.

### F4. Wet service factor CM per property   [calc change] [Fc⊥ more conservative; Fb/Fv/E less conservative]
- **Where:** `runTimberCheck`. Anchor: `const CM = { Fb: 1.0, Fv: 1.0, Fcp: 1.0, E: 1.0 };`
- **Problem:** 0.85 was applied to every property. That is unconservative for Fc⊥ (should be 0.67) and conservative for the others.
- **Governing provision:** NDS Supplement 2018 Table 4A/4B footnote, wet service factor; Table 4D for timbers.
- **Before:**
  ```js
  const CM = moisture === 'Wet' ? 0.85 : 1.0;
  ```
- **After:**
  ```js
  const CM = { Fb: 1.0, Fv: 1.0, Fcp: 1.0, E: 1.0 };
  if (wet) {
      if (cat === 'timber') { CM.Fcp = 0.67; }
      else { CM.Fb = (ref.Fb * CF > 1150) ? 0.85 : 1.0; CM.Fv = 0.97; CM.Fcp = 0.67; CM.E = 0.9; }
  }
  ```
- **Check case:** check-case joist, wet. Before: Fb′ 660 (0.85 × 776), Fv′ 153, Fc⊥′ 588, E′ 1.36M. After: Fb·CF = 990 ≤ 1150, so CM_Fb = 1.0 and Fb′ = 1138.5; Fv′ = 174.6; Fc⊥′ = 418.75; E′ = 1.44M. Bearing ratio 0.159 → 0.223.
- **How verified:** node run (`wet` case).
- **Other copies of this code:** none known.

### F5. Temperature factor Ct by range (Table 2.3.3)   [calc change] [more conservative for wet 125–150 °F; less conservative for E]
- **Where:** `ctFactors()` and `runTimberCheck`. Anchor: `const ctFactors = (temp, wet) => {`
- **Problem:** "High" applied 0.7 to everything, including E. That is unconservative for wet use at 125–150 °F (should be 0.5) and conservative for E (should be 0.9).
- **Governing provision:** NDS 2018 Table 2.3.3.
- **Before:**
  ```js
  const Ct = temp === 'High' ? 0.7 : 1.0;
  ```
- **After:**
  ```js
  const ctFactors = (temp, wet) => {
      if (temp === '100-125') return { E: 0.9, other: wet ? 0.7 : 0.8 };
      if (temp === '125-150' || temp === 'High') return { E: 0.9, other: wet ? 0.5 : 0.7 };
      return { E: 1.0, other: 1.0 };
  };
  ```
  The selector now offers "≤ 100°F" (value `Normal`), "100–125°F" and "125–150°F". The old value `High` maps to 125–150 °F, both in the engine and on load. Ft would also be 0.9 per Table 2.3.3, but it is not used here.
- **Check case:** check-case joist, wet, 125–150 °F. After: Ct = 0.5 on Fb/Fv/Fc⊥ and 0.9 on E. Fb′ = 569 psi, fb/Fb′ = 1.689. Before, the same state gave 0.7 everywhere (Fb′ = 0.85 × 0.7 × 776 = 462 with the old Fb).
- **How verified:** node run (`temp_wet_hot`).
- **Other copies of this code:** none known.

### F6. Incising factor Ci per property   [calc change] [less conservative for E/Emin and Fc⊥]
- **Where:** `runTimberCheck`. Anchor: `const Ci = { Fb: ciOn ? 0.80 : 1.0`
- **Problem:** 0.80 was applied to E, Emin and Fc⊥ as well.
- **Governing provision:** NDS 2018 4.3.8 (Table 4.3.8).
- **Before:**
  ```js
  const Ci = incising ? 0.80 : 1.0;
  ```
- **After:**
  ```js
  const Ci = { Fb: ciOn ? 0.80 : 1.0, Fv: ciOn ? 0.80 : 1.0, Fcp: 1.0, E: ciOn ? 0.95 : 1.0 };
  ```
- **Check case:** check-case joist, incised. E′ = 1.6M × 0.95 = 1.52M (before 1.28M); Fc⊥′ = 625 (before 0.8 × 692 = 553); Fb′ = 0.8 × 1138.5 = 910.8.
- **How verified:** node run.
- **Other copies of this code:** none known.

### F7. Flat use: weak-axis section properties and size-dependent Cfu   [calc change] [much MORE conservative]
- **Where:** `runTimberCheck`. Anchors: `const bw = flat ? d : b;` and `const Cfu = (flat && cat === 'dim')`
- **Problem:** Flat use multiplied Fb by Cfu = 1.1 but kept the edgewise S and I. That was grossly unconservative: for a 2x10 the flat S is about 1/6 of the edgewise S.
- **Governing provision:** NDS Supplement 2018 Table 4A/4B flat use factor; NDS 2018 3.3.3.1 (CL = 1.0 when d ≤ b).
- **Before:**
  ```js
  const Cfu = flatUse ? 1.1 : 1.0;
  const Sx = (b_safe * d_safe * d_safe) / 6;
  const Ix = (b_safe * d_safe * d_safe * d_safe) / 12;
  ```
- **After:**
  ```js
  const bw = flat ? d : b;   // bending width
  const dep = flat ? b : d;  // bending depth
  const S = bw * dep * dep / 6;
  const I = bw * dep * dep * dep / 12;
  const Cfu = (flat && cat === 'dim') ? T4A_CFU[wg][thick4 ? 1 : 0] : 1.0;
  ```
  The bending depth and width are used everywhere downstream (stability, shear at d, notch, bearing width). Flat use of timbers is blocked (Table 4D factors are not built in).
- **Check case:** check-case joist laid flat. Before: S = 21.39, Cfu = 1.1, fb/Fb′ = 1.126. After: S = 9.25 × 1.5²/6 = 3.469 in³, Cfu = 1.20, fb = 5928 psi, Fb′ = 1366 psi, fb/Fb′ = 4.34; I = 2.60 in⁴, LL deflection ratio 23.7.
- **How verified:** node run (`flat`).
- **Other copies of this code:** none known.

### F8. Bearing area factor Cb only away from the member end   [calc change] [more conservative by default]
- **Where:** `runTimberCheck`. Anchor: `const Cb = (inp.bearingInterior && lb < 6)`
- **Problem:** Cb = (lb + 0.375)/lb was applied at the end reaction and was never capped for lb ≥ 6 in.
- **Governing provision:** NDS 2018 3.10.4 (bearing < 6 in. long and ≥ 3 in. from the member end).
- **Before:**
  ```js
  const Cb = ((bearingLen||3.5) + 0.375) / (bearingLen||3.5);
  ```
- **After:**
  ```js
  const Cb = (inp.bearingInterior && lb < 6) ? (lb + 0.375) / lb : 1.0;
  ```
  New checkbox: "Bearing ≥ 3 in. from member end (Cb)". Default off (end bearing, Cb = 1.0). It is saved as `bearingInterior`.
- **Check case:** lb = 3.5 in. Before Cb = 1.107 (Fc⊥′ 692); after 1.0 (625). With the box ticked, 1.107.
- **How verified:** node run (`checkcase`, `interiorCb`).
- **Other copies of this code:** none known.

### F9. Shear and bearing use the larger reaction; design shear between d from either support   [calc change] [more conservative for unsymmetric loads]
- **Where:** `runTimberCheck`, per-combination block. Anchors: `const shearRegion =` and `const Rbear = Math.max(bm.RL, bm.RR, 0);`
- **Problem:** `V_crit` and `fcp` used R_left only. A point load near the right support gave unconservative shear and bearing.
- **Governing provision:** NDS 2018 3.4.3.1(a); 3.10.2.
- **Before:**
  ```js
  let V_crit = R_left - w_total * d_ft; // at d
  pointLoads.forEach(pl => { if (d_ft > (pl.loc||0)) V_crit -= (pl.mag||0); });
  const fcp_actual = R_left / (b_safe * (bearingLen||3.5));
  ```
- **After:**
  ```js
  const shearRegion = L > 2 * dft ? [...new Set([...xs.filter(x => x >= dft && x <= L - dft), dft, L - dft])] : xs;
  ...
  shearRegion.forEach(x => { const v = Math.max(Math.abs(bm.V(x, false)), Math.abs(bm.V(x, true))); if (v > Vd) { Vd = v; xV = x; } });
  const Rmax = Math.max(Math.abs(bm.RL), Math.abs(bm.RR));
  const Rbear = Math.max(bm.RL, bm.RR, 0);
  const fcp = Rbear / (bw * lb);
  ```
  The point-load x/d reduction of NDS 3.4.3.1(b) is not applied. This is conservative; see O4.
- **Check case:** check-case joist plus a 1000 lb D point load at 12 ft. R_L = 489.6 + 1000 × 2/14 = 632.5; R_R = 489.6 + 1000 × 12/14 = 1346.7. Before: V_crit = 578.5 lb (left), fc⊥ = 120.5 psi. After: Vd = 1292.8 lb at x = L − d, fv/Fv′ = 0.776; fc⊥ = 1346.7/5.25 = 256.5 psi, ratio 0.410.
- **How verified:** node run (`asym_point`).
- **Other copies of this code:** none known.

### F10. Deflection: point loads included, live/snow check added, limits editable   [calc change] [more conservative]
- **Where:** `runTimberCheck`, deflection block. Anchor: `const DEFL_TRANSIENT = [`
- **Problem:** Deflection used only the uniform w, so point loads were ignored. `del_L` used only `wLive`, so S and Lr were ignored. `deflLimitLL` (L/360) was never checked. Neither limit had a control.
- **Governing provision:** NDS 2018 3.5.1, 3.5.2 (Kcr); IBC Table 1604.3 for the limits (user-editable).
- **Before:**
  ```js
  const del_unif = (w) => (5 * (w/12) * Math.pow(span_safe*12, 4)) / (384 * E_p * Ix);
  const del_D = del_unif(w_D);
  const del_L = del_unif(wLive*trib); // Use Live component
  const del_LT = del_D * (creepFactor||1.5) + del_L;
  ...
  const dcr_def = del_long_term / ((span_safe*12)/(deflLimitTL||240));
  ```
- **After:** for each station, deflection = uniform w·x(L³ − 2Lx² + x³)/(24E′I) plus each point load (standard simple-beam expressions, superposed). Per load type (D, L, Lr, S):
  - ΔLL = max over the transient cases {L, Lr, S, 0.75L + 0.75Lr, 0.75L + 0.75S}; check ΔLL ≤ L/`deflLimitLL`.
  - ΔT = max over the same cases of (Kcr·ΔD(x) + Δtransient(x)); check ΔT ≤ L/`deflLimitTL`.
  - `dcr.def = Math.max(r_dLL, r_dTL)`.
  - Point loads take their load type (new per-load selector; default D).
  - New inputs: "Live/snow defl. limit L/" (default 360) and "Total defl. limit L/" (default 240).
- **Check case:** worked check case: ΔL = 0.291 in., LL ratio 0.624 (before: not checked); TL unchanged at 0.610. Closed-form checks of the engine: a central 1000 lb point load gives 0.62407 in. = PL³/48EI exactly; a 1000 lb load at 3 ft gives 0.38372 in. = Pa(L²−a²)^1.5/(9√3·LEI).
- **How verified:** node run against the closed forms.
- **Other copies of this code:** none known.

### F11. Roof live load Lr input   [bug fix] [more conservative]
- **Where:** Loads accordion. Anchor: `label="Roof Live (Lr) psf"`
- **Problem:** `wRoofLive` had no control, so "D + Lr" analysed D only with CD 1.25.
- **Governing provision:** ASCE 7-16 2.4.1.
- **Before:** (no control)
- **After:**
  ```jsx
  <NumberInput label="Roof Live (Lr) psf" value={wRoofLive} onChange={setWRoofLive} />
  ```
  The labels of the other load inputs now show psf, and W is "+ down".
- **Check case:** D = 10, Lr = 20 psf, 14 ft. D + Lr: w = 43.28 plf, M = 1060 ft-lb, fb/Fb′ = 595/(1138.5 × 1.25) = 0.418.
- **How verified:** node run (`roofLr`).
- **Other copies of this code:** none known.

### F12. All ASD combinations evaluated; governing combination shown; two combinations added   [calc change] [more conservative]
- **Where:** `COMBOS`, `LOAD_CD`, and the per-combination loop in `runTimberCheck`. Anchor: `const combos = COMBOS.map(c => {`
- **Problem:** Only the one user-picked combination was checked. D + 0.75L + 0.75(0.6W) + 0.75(Lr or S) and 0.6D + 0.6W were missing. The label "0.9D" was misleading (the load was 1.0D with CD = 0.9).
- **Governing provision:** ASCE 7-16 2.4.1 (combinations 1-7); NDS 2018 2.3.2 (CD of the shortest-duration load in the combination).
- **Before:**
  ```js
  switch(loadCombo) {
      case 'D': w_total = w_D; Cd = 0.9; comboName="0.9D"; break;
      case 'D+L': ... Cd = 1.0 ...  case 'D+S': ... 1.15 ...  case 'D+Lr': ... 1.25 ...
      case 'D+0.75(L+S)': ... 1.15 ...  case 'D+0.6W': ... 1.6 ...
  }
  ```
- **After:** 10 combinations: D; D+L; D+Lr; D+S; D+0.75L+0.75S; D+0.6W; D+0.75L+0.75Lr; D+0.75L+0.75(0.6W)+0.75Lr; D+0.75L+0.75(0.6W)+0.75S; 0.6D+0.6W. For each:
  ```js
  const present = Object.keys(c.f).filter(t => c.f[t] !== 0 && (wu[t] !== 0 || pls.some(p => p.type === t && p.mag !== 0)));
  const CD = present.length ? Math.max(...present.map(t => LOAD_CD[t])) : LOAD_CD.D;
  ```
  - CD follows the shortest-duration load actually present. A wind combination with W = 0 therefore takes the CD of the other loads in it.
  - Governing = the maximum ratio per check (bending, shear, bearing), shown on the rings, in the hero card and in the report table (section 7).
  - The old `loadCombo` selector now only picks the combination shown in the V/M diagrams (default "Governing for bending (auto)"). Old saved keys are still valid.
- **Check case:** check-case joist. All 10 combinations are listed. D + L governs: 0.844. D alone: 0.223.
- **How verified:** node run.
- **Other copies of this code:** none known.

### F13. Beam stability: le per Table 3.3.3 and the RB ≤ 50 limit   [calc change] [slightly more conservative with point loads]
- **Where:** `runTimberCheck`. Anchor: `leRule = '2.06 lu (lu/d < 7)'`
- **Problem:** le = 1.63lu + 3d was always used, and RB ≤ 50 was not enforced.
- **Governing provision:** NDS 2018 Table 3.3.3 and its footnote 1; 3.3.3.7.
- **Before:**
  ```js
  const le = 1.63 * Lu + 3 * d_safe;
  ```
- **After:**
  ```js
  if (luD < 7) { le = 2.06 * lu; ... }
  else if (hasPL && luD > 14.3) { le = 1.84 * lu; ... }
  else { le = 1.63 * lu + 3 * dep; ... }
  ...
  if (stabilityApplies && RB > 50) fails.push(`Slenderness RB = ... exceeds 50 (NDS 3.3.3.7). Not permitted.`);
  ```
  - Uniform load only: the Table 3.3.3 single-span uniform-load row (2.06lu below lu/d = 7; 1.63lu + 3d at or above 7).
  - With point loads, the loading is uniform + concentrated, which the table does not specify. Footnote 1 applies: 2.06lu / 1.63lu + 3d / 1.84lu above lu/d = 14.3.
  - The specific concentrated-load rows are not used (they are less conservative; see O5).
  - **Disagreement with the reviewer:** the reviewer listed 1.84lu for *uniform* load at lu/d > 14.3. My reading is that the 14.3 break is only in footnote 1, and the uniform-load row stays at 1.63lu + 3d. Please confirm (O6).
- **Check case:** 2x10, lu = 16 ft (lu/d = 20.8), uniform load only: le = 1.63 × 192 + 3 × 9.25 = 340.7 in. (unchanged). With a point load present: le = 1.84 × 168 = 309.1 in. for a 14 ft span (before 301.6).
- **How verified:** node run (`unbraced`, `asym_point`).
- **Other copies of this code:** none known.

### F14. Notched ends: full reaction, and the d/4 limit   [calc change] [more conservative]
- **Where:** `runTimberCheck`. Anchors: `const fvn = hasNotch ? 1.5 * Rmax / (bw * dn) : 0;` and `exceeds d/4`
- **Problem:** The notch check used V at distance d from the support, not the full reaction. The NDS 4.4.3 notch-depth limit was not checked.
- **Governing provision:** NDS 2018 3.4.3.2(a); 4.4.3.2 (end notch ≤ d/4).
- **Before:**
  ```js
  const fv_actual = (1.5 * V_crit) / (Area * ((notchDepth||0) > 0 ? dn_rat : 1));
  ```
- **After:**
  ```js
  const fvn = hasNotch ? 1.5 * Rmax / (bw * dn) : 0;
  ... r_vn = hasNotch ? fvn / (Fv_p * Cn) : 0 ... r_v: Math.max(r_v1, r_vn)
  if (hasNotch && notch > dep / 4) fails.push(`End notch ... exceeds d/4 ... (NDS 4.4.3.2). Not permitted.`);
  ```
  The unnotched shear check at d is still done, and the larger ratio governs. A notch over d/4 makes the member NG (red banner, "Code limit violated (NG)").
- **Check case:** check-case joist, 2 in. end notch. dn = 7.25 in., Cn = (7.25/9.25)² = 0.6143. Before: fv = 1.5 × 435.7/(1.5 × 7.25) = 60.1 psi, ratio 0.543. After: fv,n = 1.5 × 489.6/(1.5 × 7.25) = 67.5 psi; Fv′·Cn = 110.6; ratio 0.611. With a 3 in. notch (> 2.31 in.), the member is flagged NG.
- **How verified:** node run (`notch`, `bignotch`).
- **Other copies of this code:** none known.

### F15. Headline DCR includes bearing and code-limit failures   [bug fix] [more conservative]
- **Where:** hero card. Anchor: `res.fails.length ? 'Code limit violated (NG)' : res.ctrlName`
- **Before:**
  ```jsx
  {Math.max(dcr_b, dcr_v, dcr_def) === dcr_b ? "Bending Moment" : Math.max(dcr_b, dcr_v, dcr_def) === dcr_v ? "Shear" : "Deflection"}
  ```
- **After:** `ctrl` = the maximum of bending, shear, bearing and deflection, computed in `runTimberCheck`. The hero card shows the governing combination (or which deflection check governs). Code-limit failures (RB > 50, notch > d/4) turn it red with "Code limit violated (NG)".
- **Check case:** n/a (display). Check-case headline: 84.4 % Bending, D + L (CD = 1).
- **How verified:** React render.
- **Other copies of this code:** none known.

### F16. Report and diagram display errors   [display] [no result change]
- **Where:** report section 5 and `DiagramsPanel`. Anchors: `formula:"M × 12 / S"` and `{hoverX !== null ? valM.toFixed(0) : maxM.toFixed(0)} ft-lb`
- **Problem:** "Max Moment" printed maxM/12 labelled ft-lb (maxM is already ft-lb, so it was 12× too small). The diagram badge did the same. The fb trace omitted ×12. The "Design Shear" trace printed `maxV - w*d`, but the value came from R_left.
- **Before:**
  ```js
  { label:"Max Moment", ..., res:(maxM/12).toFixed(0), unit:"ft-lb", ... },
  { label:"Design Shear", sym:"V*", formula:"Vmax - w*d", sub:`${maxV.toFixed(0)} - ${w_total.toFixed(0)}*${(d/12).toFixed(2)}`, ... },
  { label:"Act Bending", sym:"fb", formula:"M / S", sub:`${maxM.toFixed(0)} / ${Sx.toFixed(2)}`, ... },
  {hoverX !== null ? (valM/12).toFixed(0) : (maxM/12).toFixed(0)} ft-lb
  ```
- **After:**
  ```js
  { label:"Max Moment", sym:"Mmax", formula:"statics, uniform + point loads", sub:`${gb.name}, x = ${gb.xM.toFixed(2)} ft`, res:gb.Mmax.toFixed(0), unit:"ft-lb", ref:"Statics" },
  { label:"Act Bending", sym:"fb", formula:"M × 12 / S", sub:`${gb.Mmax.toFixed(0)} × 12 / ${res.S.toFixed(2)}`, ... },
  { label:"Design Shear", sym:"V", formula:"max |V| between d from each support", sub:`${gv.name}, x = ${gv.xV.toFixed(2)} ft, d = ...`, ... },
  {hoverX !== null ? valM.toFixed(0) : maxM.toFixed(0)} ft-lb
  ```
  The report also gained: the reference values with their source; per-property CM/Ct/Ci and Cb rows; full Fb′/Fv′/Fc⊥′/E′/Emin′ substitutions; bearing and notch lines; a deflection section (6); and an all-combinations table (7).
- **Check case:** check case report: Mmax = 1714 ft-lb (before it displayed 143), fb = 1714 × 12/21.39 = 961 psi.
- **How verified:** React server render (text checked).
- **Other copies of this code:** none known.

### F17. V/M stations include point-load positions and zero-shear points   [calc change] [slightly more conservative]
- **Where:** `runTimberCheck`. Anchor: `const xs = [...new Set([...Array.from({ length: 101 }`
- **Problem:** 101 equal stations could miss the moment peak under a point load.
- **Before:**
  ```js
  for (let i=0; i<=pts; i++) { const x = i * dx; ... }
  ```
- **After:** the stations are the 101 equal points plus every point-load position. The analytical zero-shear point in each segment is added as a candidate for Mmax. Shear is evaluated on both sides of each point load. The diagram hover now looks up by x (the stations are no longer uniform).
- **Check case:** 16 ft, D + L 76.61 plf, plus 800 lb L at 12 ft. Zero shear at x = 812.9/76.61 = 10.61 ft; Mmax = 812.9 × 10.61 − 76.61 × 10.61²/2 = 4313 ft-lb (matches the report).
- **How verified:** node run and React render.
- **Other copies of this code:** none known.

### F18. Save/load: all inputs saved; robust load; legacy files load; wWind restored   [robustness] [no result change]
- **Where:** `saveProject` and `loadProject`. Anchor: `// Older files (span, spacing, wDead, wLive`
- **Problem:** Only 11 fields were saved. Point loads, bearing, unbraced length, factors, notch, custom size, creep, manual properties and custom species were silently lost on reload. `JSON.parse` had no try/catch, and `wWind` was saved but not restored.
- **Before:**
  ```js
  const data = { span, spacing, wDead, wLive, wSnow, wWind, species, grade, sizeLabel, loadCombo, projectInfo };
  ...
  const d = JSON.parse(ev.target.result);
  setSpan(d.span); setSpacing(d.spacing); setWDead(d.wDead); setWLive(d.wLive); setWSnow(d.wSnow || 0);
  setSpecies(d.species); setGrade(d.grade); setSizeLabel(d.sizeLabel); setLoadCombo(d.loadCombo || 'D+L');
  ```
- **After:**
  - The same file name (`timber_design.json`) and the same field names. The old 11 keys are unchanged; new fields are added: `wRoofLive, pointLoads, selfWeight, bearingLen, bearingInterior, unbracedLen, customB, customD, isManual, manualProps, customMaterials, moisture, temp, incising, repetitive, flatUse, creepFactor, notchDepth, costPerBF, deflLimitLL, deflLimitTL, latSupport`.
  - Load: JSON.parse is inside try/catch (an alert is shown on failure). Every field is type-checked and falls back to its default when missing or invalid. Enumerations are validated (species, grade, size, combination, temp, moisture, lateral support).
  - `temp: 'High'` maps to `'125-150'`. Custom species are accepted in either the new `{Fb, Fv, FcPerp, ...}` format or the old `{F_b, F_v, F_c_perp, ...}` shape. A point load without a type gets `D`.
  - The file input is reset so the same file can be re-opened.
- **Check case:** the `loadProject` code was extracted verbatim and run with stub setters:
  - A current-format (pre-fix) file loads. All 11 fields are restored, including wWind = 10 (before: dropped), and every new field is defaulted.
  - Malformed JSON shows an alert instead of an uncaught exception.
  - `{temp:'High', span:'abc', pointLoads:[{mag:100,loc:2},null]}` gives temp 125-150, span 16 (default), and 1 point load of type D.
- **How verified:** node harness (`loadtest.js`).
- **Other copies of this code:** none known. No localStorage is used by this tool.

### F19. Controls for inputs that had none; editable custom species   [bug fix] [no result change at defaults]
- **Where:** Loads, Material and Factors accordions; new `PropEditor` component. Anchor: `const PropEditor = ({ title, vals, onChange }) => (`
- **Problem:** `wRoofLive`, `deflLimitLL`, `deflLimitTL`, `selfWeight` and `manualProps` had no controls. "+ Add Custom" copied the DF-L values with no way to edit them.
- **After:**
  - Lr input (F11) and a self-weight checkbox.
  - Deflection limit inputs (F10).
  - Manual mode ("Man") shows an editor for Fb, Fv, Fc⊥, E, Emin, density, G and "Fb already size-specific".
  - A selected custom species shows the same editor. A new custom species starts from DF-L No.2 values and cannot reuse a built-in species name.
  - The reference values in use, and their source, are shown under the size selector.
- **Check case:** React render with Manual on: the editor renders, and the results equal DF-L No.2 at the same CF (Fb 900 manual).
- **How verified:** React render.
- **Other copies of this code:** none known.

### F20. Input validation: point-load location, section, bearing, limits   [robustness] [more conservative]
- **Where:** `runTimberCheck`, top. Anchor: `is outside the span (0 to`
- **Problem:**
  - A point-load location outside 0..L gave a negative reaction contribution and wrong results.
  - Blank inputs fell back silently (`bearingLen||3.5`, `customB||0.1`).
- **After:**
  - Invalid input (span or spacing ≤ 0, b or d ≤ 0, b > d, a non-standard thickness 3.5–4.5 in., bearing ≤ 0, a deflection limit ≤ 0, a point load outside the span, missing reference values, a negative or too-deep notch) gives a red "No results" panel that lists the problems.
  - An out-of-span location input is outlined in red.
- **Check case:** 500 lb at 20 ft on a 16 ft span gives "Point load 1: location 20 ft is outside the span (0 to 16 ft)." and no results.
- **How verified:** node run (`bad_pl`) and React render (`error_timber`).
- **Other copies of this code:** none known.

### F21. Repetitive member factor Cr limited to dimension lumber   [calc change] [more conservative for timbers]
- **Where:** `runTimberCheck`. Anchor: `const Cr = (inp.repetitive && cat === 'dim' && spacing <= 24)`
- **Problem:** Cr = 1.15 was applied to any size, including 6x and 8x timbers.
- **Governing provision:** NDS 2018 4.3.9 (dimension lumber 2"-4" thick).
- **Before:**
  ```js
  const Cr = (repetitive && spacing_safe <= 24) ? 1.15 : 1.0;
  ```
- **After:**
  ```js
  const Cr = (inp.repetitive && cat === 'dim' && spacing <= 24) ? 1.15 : 1.0;
  ```
  An informational note is shown when Cr is ticked but not applied.
- **Check case:** 6x8 in Manual mode: Cr = 1.0 (before 1.15).
- **How verified:** node run (`timber_manual`).
- **Other copies of this code:** none known.

### F22. Timbers (5x5 and larger) require Manual values   [calc change] [more conservative / blocks]
- **Where:** `runTimberCheck`. Anchor: `Timbers (5 in. x 5 in. and larger) use NDS Supplement Table 4D`
- **Problem:** 6x6, 6x8 and 8x8 were checked with dimension-lumber values. Posts & Timbers use Table 4D (different Fb, Fv, E and CM).
- **After:** In standard mode, a timber size shows "use Manual values". In Manual mode the tool applies CF = (12/d)^(1/9) for d > 12 in., the Table 4D CM (Fc⊥ 0.67 only), and Cr = 1.0.
- **Check case:** 6x8 standard gives the red panel. 6x8 Manual (900/180/625/1.6M/580k) gives fb/Fb′ = 0.735 (16 ft, defaults).
- **How verified:** node run and React render.
- **Other copies of this code:** none known.

## 2026-10-04 — "All tools" link and shared project info
### F23. "← All tools" link; "Use shared project info" / "Share project info" buttons   [feature (no result change)]
- **Date:** 2026-10-04. **Type:** feature (no result change). Approved by the engineer (step 1 of the cross-tool hand-off work, HANDOFF.md §4.1).
- **What:** a small "← All tools" link to `tools.html` (`target="_top"`, because tools can be shown inside index.html's iframe), placed in the sticky app header, left of the logo. It is hidden in print.
- **Shared project info:** two buttons in the "Project & Geometry" section, under the Job # / Designer inputs.
  - **Share** builds the full `fields` object (all 8 HANDOFF §4.1 fields, blank where this tool has no field) and calls `BridgeXfer.publish('projectMeta', {_schema:'bridge-project-meta', project:{name, bridgeId}, fields})`. Key: `bridgeSuite.v1.projectMeta` (+ `.updatedAt`).
  - **Use** calls `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm listing the producer, time, project and every field that will change (old → new), and writes only this tool's mapped fields. A blank shared value never blanks a field. Apply path: `setProjectInfo(pi => ({...pi, ...patch}))`. Records `bridgeSuite.v1.projectMeta.adopted.<id>`.
- **Field mapping (shared → this tool):**

  | Shared field | Tool field | Label |
  |---|---|---|
  | `client` | `projectInfo.client` | Client |
  | `jobNo` | `projectInfo.job` | Job # |
  | `preparedBy` | `projectInfo.designer` | Designer |

  Not mapped: projectName, bridgeId, location, checkedBy, date. Notes (`projectInfo.notes`) has no shared field.
- **Helpers added:** a plain `<script>` with BridgeXfer v1 verbatim from HANDOFF.md §5, then a plain `<script>` with `ProjMetaUI` (shown in full in the After code below) and this tool's field map. Both sit before the tool's own script (React/Babel tool: separate plain script before the app).
- **Storage:** no existing key or saved-data format changed. New keys only: `bridgeSuite.v1.projectMeta`, `.updatedAt`, `.adopted.<id>` (HANDOFF.md §2).
- **Line endings:** this file uses CRLF; the inserted lines use CRLF too.
- **Where / Before / After** (each change is an insertion; the Before text is the anchor and is kept):
  1. Anchor: `<div id="root"></div>`
     - Before:
       ```
           <div id="root"></div>

           <script type="text/babel" data-type="module">
       ```
     - After:
       ```
           <div id="root"></div>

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
       /* Timber Beam Check: shared project info field map ("Project & Geometry" section). */
       var TBC_PROJ_MAP=[{shared:'client',key:'client',label:'Client'},
                         {shared:'jobNo',key:'job',label:'Job #'},
                         {shared:'preparedBy',key:'designer',label:'Designer'}];
       </script>
           <script type="text/babel" data-type="module">
       ```
  2. Anchor: `<div className="flex items-center gap-4">`
     - Before:
       ```
                               <div className="flex items-center gap-4">
                                   <div className="bg-indigo-600 p-2 rounded-lg">
       ```
     - After:
       ```
                               <div className="flex items-center gap-4">
                                   <a href="tools.html" target="_top" title="Open the list of all tools" className="text-xs text-slate-500 hover:text-indigo-500">&larr; All tools</a>
                                   <div className="bg-indigo-600 p-2 rounded-lg">
       ```
  3. Anchor: `<div className="pt-4 border-t dark:border-slate-700">`
     - Before:
       ```
                                       <div className="pt-4 border-t dark:border-slate-700">
                                           <InputControl label="Span (ft)"
       ```
     - After:
       ```
                                       <div className="flex gap-2 mb-2 hide-print">
                                           <button type="button" title="Fill the project fields from project info shared by another tool" onClick={()=>{ const patch = ProjMetaUI.use(TBC_PROJ_MAP, projectInfo, 'timberBeamCheck'); if (patch) setProjectInfo(pi => ({...pi, ...patch})); }} className="px-2 py-1 text-xs rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">Use shared project info</button>
                                           <button type="button" title="Make these project fields available to the other tools" onClick={()=>ProjMetaUI.share(TBC_PROJ_MAP, projectInfo, 'Timber Beam Check', 'Timber Beam Check.html')} className="px-2 py-1 text-xs rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">Share project info</button>
                                       </div>
                                       <div className="pt-4 border-t dark:border-slate-700">
                                           <InputControl label="Span (ft)"
       ```
- **Governing provision:** none. UI and cross-tool data hand-off only (HANDOFF.md §2, §4.1, §5). No formula, factor, unit, code reference or computed result changed.
- **Check case:** not applicable (no calculation touched). Functional check: Spread Footing shares {Project Name "Route 9 over Mill Brook", Project Number "J-2026-114", Calculated By "MRL", Date "2026-10-04", Checked By "JKD"}; Use in this tool fills the mapped fields; a blank shared value leaves the existing field unchanged.
- **How verified:** `node --check` on every plain inline script; text/babel blocks transpiled with @babel/standalone; page loaded in jsdom with CDN libraries stubbed (React UMD served locally); Share → Use exercised across Spread Footing, BasePlateAnchorDesigner, Pile Designer, Concrete Anchor and Timber Beam Check (Timber: plain scripts in jsdom, the same calls its onClick handlers make, since it imports React from esm.sh) with a localStorage carried between pages; `git diff --numstat` shows only insertions.
- **Other copies:** BridgeXfer v1 and `ProjMetaUI` are duplicated (CLAUDE.md §3) in Pile Designer.html, Spread Footing.html, BasePlateAnchorDesigner.html, Concrete Anchor.html and Timber Beam Check.html (this PR), plus any other tools that received BridgeXfer in their own step-1 PRs.
- **`ProjMetaUI`:** given in full in the After code of the helper insertion above; the copy is identical in every tool listed.

## 2026-10-09 — PR: claude/tabs-timber (PR #67: https://github.com/mlococo88/All-Structural/pull/67)

### T1. Input panel split into tabs   [UI only — no calculation change]
- **Date / type:** 2026-10-09, UI only (no result change). Engineer's request of 2026-10-09: "Go through all the apps and make sure they are all formatted with the input panel having tabs rather than one long scrolling input panel."
- **Approach (React):** this tool is a React app, so DOM nodes are not moved (React owns them). Each of the four existing `<Accordion>` groups is wrapped, unchanged, in a `<div role="tabpanel" hidden={inTab !== '…'}>`. **All four panes are always rendered**; the inactive ones are only hidden (`hidden` attribute → `display:none` via Tailwind preflight). Nothing unmounts, so every input keeps its state, key and handler, and the accordions still open and close as before. A small `InputTabs` component draws the tab strip as the first child of the scrolling input column.
- **Tabs (in order) and the sections in each:**

| Tab | Section (Accordion title) | Inputs |
|---|---|---|
| Project & Geometry | Project & Geometry | Client, Job #, Designer, Use / Share shared project info, Span (ft), Spacing (in) |
| Loads | Loads & Combinations | Diagram combo, D / L / Lr / S / W (psf), Include self-weight, point loads (+ Add, magnitude, location, type, delete) |
| Material | Material & Section | Species (+ Add Custom), grade, size, Std/Man, custom b and d, Manual reference values / custom species values (PropEditor), Notch depth, Cost $/BF |
| Factors | Advanced Factors | Unbraced length, bearing length, bearing ≥ 3 in. from end (Cb), creep factor, L/ deflection limits, Ci, Cr, Ct, Cfu, CM, lateral support |

  The mode-dependent controls (grade select hidden for a custom species, custom b/d for size "Custom", PropEditor in Manual mode or for a custom species) are inside their accordions and show/hide exactly as before. No tab is ever empty, so none is hidden.
- **Error marker:** a red dot on a tab when (a) `runTimberCheck` reports an input error that names an input on it (`TBC_IN_ERR`: `Span/Spacing must …` → Project & Geometry; `Point load …` → Loads; section, reference-value, density, species/grade, timber, SP/Stud "not built in", flat-use-of-timbers and notch messages → Material; `Bearing length …` / `Deflection limits …` → Factors), (b) a field in it has the tool's own red error border (`border-red-500`, today the point-load location outside the span), or (c) a number field holds text the browser cannot parse (`validity.badInput`). Refreshed on every render and on every `input` event in the panel. Note: React restores a controlled number field at once, so in practice (c) rarely persists; a blanked field becomes NaN and, where the engine treats that as an error, (a) marks it.
- **Keyboard / accessibility:** `role="tablist"` / `role="tab"` (`aria-selected`, `aria-controls`) / `role="tabpanel"` (`aria-labelledby`); roving `tabIndex`; ←/→ (and ↑/↓) wrap, Home and End; focus follows the selected tab.
- **Look:** same style as the tool's own "Visual Analysis / Detailed Report" switch (`p-1 rounded-lg bg-slate-200`, buttons `px-3 py-1.5 text-xs font-bold rounded`, selected `bg-white shadow text-blue-600`; dark: `bg-slate-800` / `bg-slate-700 text-blue-400`). Sticky (`sticky top-0`) at the top of the scrolling input column, wraps (`flex-wrap`) on narrow screens. One row on desktop; two rows at 400 px.
- **New storage key:** `tbc_inputTab_v1` (localStorage, plain string `project`, `loads`, `material` or `factors`). This tool had no storage key of its own (file save/load only); the prefix `tbc` follows its existing `TBC_PROJ_MAP` identifier. Written only when the user picks a tab; every read and write is in try/catch, with an in-memory copy when storage is blocked; an unknown stored value falls back to Project & Geometry. It is **not** in the saved project JSON (`timber_design.json`) or any hand-off; no existing key or format changed.
- **Programmatic focus / scroll:** nothing in this tool focuses or scrolls to an input. Open project (file) and "Use shared project info" only set React state, which reaches hidden panes too; so no tab switching is needed.
- **Print:** the whole input column has `hide-print` (unchanged), so nothing printed changes. Checked: the body text under print media is identical on main and on this branch in all scenarios.
- **Governing provision:** none (no engineering change).
- **Where / Before / After** (file uses CRLF; the inserted lines use CRLF):
  1. Anchor `        // --- MAIN APP ---` (just above `function UniversalTimberStudio()`). Before: nothing. After: this block inserted just above the anchor (shown without the file's leading indent: 8 spaces in item 1, 12 in item 3):
    ```jsx
    // --- INPUT PANEL TABS (UI only) ---
    // The four input accordions are wrapped in tab panes. Every pane is always rendered and the
    // inactive ones are only hidden (hidden attribute), so no input unmounts and all state,
    // keys and handlers are unchanged. The active tab is remembered per browser in localStorage
    // key tbc_inputTab_v1 (never in the saved project file).
    const TBC_IN_TABS = [['project', 'Project & Geometry'], ['loads', 'Loads'], ['material', 'Material'], ['factors', 'Factors']];
    const TBC_IN_KEY = 'tbc_inputTab_v1';
    let tbcInTabMem = null; // in-memory copy, used when storage is unavailable
    const tbcInTabGet = () => { if (tbcInTabMem) return tbcInTabMem; try { return localStorage.getItem(TBC_IN_KEY) || ''; } catch (e) { return ''; } };
    const tbcInTabSet = (t) => { tbcInTabMem = t; try { localStorage.setItem(TBC_IN_KEY, t); } catch (e) {} };
    // runTimberCheck input errors, mapped to the tab that holds the input
    const TBC_IN_ERR = [
        [/^(Span|Spacing) must/, 'project'],
        [/^Point load /, 'loads'],
        [/^(Section b and d|b must not exceed d|Thickness between|Enter all reference design values|Enter the density|Unknown species|Unknown grade|Timbers |Southern Pine |Stud grade |Flat use of timbers|Notch depth)/, 'material'],
        [/ values are not built in/, 'material'],
        [/^(Bearing length|Deflection limits)/, 'factors'],
    ];
    const InputTabs = ({ active, onSelect, marks, isDark }) => {
        const onKey = (e) => {
            const i = TBC_IN_TABS.findIndex(([k]) => k === active);
            let j = -1;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % TBC_IN_TABS.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + TBC_IN_TABS.length) % TBC_IN_TABS.length;
            else if (e.key === 'Home') j = 0;
            else if (e.key === 'End') j = TBC_IN_TABS.length - 1;
            if (j < 0) return;
            e.preventDefault();
            const k = TBC_IN_TABS[j][0];
            onSelect(k);
            const b = document.getElementById('tbcInTab_' + k); if (b) b.focus();
        };
        return (
            <div className={`sticky top-0 z-10 pb-1 ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
                <div role="tablist" aria-label="Input groups" className={`flex flex-wrap gap-1 p-1 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                    {TBC_IN_TABS.map(([k, lab]) => {
                        const on = k === active;
                        return (
                            <button key={k} type="button" role="tab" id={'tbcInTab_' + k} aria-controls={'tbcInPane_' + k} aria-selected={on ? 'true' : 'false'} tabIndex={on ? 0 : -1}
                                title={marks[k] ? 'An input on this tab needs attention' : undefined}
                                onClick={() => onSelect(k)} onKeyDown={onKey}
                                className={`flex items-center px-3 py-1.5 text-xs font-bold rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${on ? (isDark ? 'bg-slate-700 shadow text-blue-400' : 'bg-white shadow text-blue-600') : 'text-slate-500'}`}>
                                {lab}
                                {marks[k] && <span aria-hidden="true" className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-red-500"></span>}
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    };
    ```
  2. Anchor `const [openSections, setOpenSections] = useState(` in `UniversalTimberStudio`. After: these lines inserted right after that line (12-space indent in the file):
    ```jsx
    const [inTab, setInTab] = useState(() => { const t = tbcInTabGet(); return TBC_IN_TABS.some(([k]) => k === t) ? t : 'project'; }); // input panel tab (UI only)
    const [inDomMarks, setInDomMarks] = useState('');
    ```
  3. Anchor `            // Helpers` (after `const ctrlDetail = …`). After: this block inserted just above the anchor (shown without the file's leading indent: 8 spaces in item 1, 12 in item 3):
    ```jsx
    // Input tab error dots: an input error reported by runTimberCheck, a field shown with a red
    // border, or a number field the browser cannot parse.
    const inPanelRef = React.useRef(null);
    const selectInTab = (t) => { setInTab(t); tbcInTabSet(t); if (inPanelRef.current) inPanelRef.current.scrollTop = 0; };
    const checkInDom = () => {
        if (!inPanelRef.current) return;
        const bad = TBC_IN_TABS.filter(([k]) => {
            const pn = document.getElementById('tbcInPane_' + k); if (!pn) return false;
            return !!pn.querySelector('.border-red-500') || Array.from(pn.querySelectorAll('input')).some(i => i.validity && i.validity.badInput);
        }).map(([k]) => k).join(',');
        setInDomMarks(m => m === bad ? m : bad);
    };
    useEffect(checkInDom);
    const inMarks = {};
    (res.errors || []).forEach(m => { const r = TBC_IN_ERR.find(x => x[0].test(m)); if (r) inMarks[r[1]] = true; });
    inDomMarks.split(',').forEach(k => { if (k) inMarks[k] = true; });
    ```
  4. Anchor `{/* CONTROLS */}`. The input column `<div>` gets a ref and an input handler, and the tab strip is its first child:
    - Before:
      ```jsx
      <div className="lg:col-span-4 space-y-4 hide-print h-[calc(100vh-120px)] overflow-y-auto pr-2 custom-scrollbar">
      ```
    - After:
      ```jsx
      <div ref={inPanelRef} onInput={checkInDom} className="lg:col-span-4 space-y-4 hide-print h-[calc(100vh-120px)] overflow-y-auto pr-2 custom-scrollbar">
      (existing whitespace-only line kept)
           <InputTabs active={inTab} onSelect={selectInTab} marks={inMarks} isDark={isDark} />
      ```
  5. Each of the four `<Accordion …> … </Accordion>` groups (anchors `{/* 1. PROJECT */}`, `{/* 2. LOADS */}`, `{/* 3. MATERIAL */}`, `{/* 4. FACTORS */}`) is wrapped, with no other change: the line `<div role="tabpanel" id="tbcInPane_<k>" aria-labelledby="tbcInTab_<k>" hidden={inTab !== '<k>'}>` is inserted right after the comment line, and a line `</div>` right after the closing `</Accordion>`, with `<k>` = `project`, `loads`, `material`, `factors` respectively. The Accordion lines themselves are unchanged.
- **Check case:** not applicable (no calculation touched). Functional check: default DF-L No.2 2x10, 16 ft at 16 in., D 15 / L 40 psf → 120.8 % Bending Moment, D + L, identical on main and branch; the 2026-10-04 worked check case (14 ft, D 10 psf) → identical report text.
- **How verified:**
  - Every inline script passes `node --check`; the `text/babel` block was transpiled first with @babel/standalone **8.0.7** (preset react, module), which is the version the unpinned unpkg URL serves today.
  - Headless Chromium (Playwright), page opened from `file://`. The CDNs are blocked in the test environment, so requests were served locally: @babel/standalone 8.0.7 and lucide 1.54.0 (the versions the unpinned `@babel/standalone` and `lucide@latest` URLs resolve to today); Tailwind 3.4.19 CSS compiled from the page's classes in place of the unpinned Play CDN script; React 18.2.0, react-dom 18.2.0/client and lucide-react 0.292.0 (the exact esm.sh versions) bundled to ESM with esbuild.
  - main vs branch, 9 scenarios (default; worked check case; Manual + Custom 3.5 x 11.25 + two point loads + notch + supports-only bracing + wet/incised/100–125 °F; HF SS 2x6 flat use; SP No.2 2x12; custom species; 6x8 timber error; SP SS + point load outside span + zero bearing + zero L/ limit; point-load error only), each loaded through the tool's own Open file input: Visual Analysis text, Detailed Report text (trace on and off), print-media body text, Save JSON file, and the ordered list of all input controls with values — **all identical** (66 comparisons; the report timestamp and the timing-dependent toast text are masked). Save → Open → Save round trip identical. Opening a file while the Factors tab is active gives the same results. "Share project info" payload (`bridgeSuite.v1.projectMeta`, minus `producedAt`) and "Use shared project info" → saved JSON identical.
  - Every input control (38 at defaults: Project & Geometry 8, Loads 9, Material 8, Factors 13, counting buttons) is present in the same order with the same value, and each is inside exactly one tab pane.
  - Tab clicks, ←/→/Home/End, focus, remembered tab after reload, unknown stored value, storage blocked (tabs still work, no errors), value kept across tab switches, red dots (Loads for a point load outside the span; Factors for a blank bearing length; Material for 6x8; three tabs for the multi-error file) and their clearing, sticky strip while the panel is scrolled, ARIA pairs. No console errors.
  - Screenshots of every tab at 1440 px and 400 px, dark mode, Manual values and an error dot were reviewed.
- **Open items:** at 400 px the existing header (logo, title, Trace / Save / Open / dark buttons) is 557 px wide and causes a horizontal page scroll; this is the same on main and is not caused by the tabs (the tab strip and input panel fit within 400 px). Not changed (UI outside the input panel). The unpinned libraries are already logged as O1.
- **Other copies:** none (UI code specific to this tool).

## 2026-10-09 — PR: claude/pin-timber (PR #73: https://github.com/mlococo88/All-Structural/pull/73)

### L1. CDN library versions pinned   [libraries — no calculation change]
- **Engineer's decision (2026-10-09):** pin the libraries (CLAUDE.md §2: exact versions in CDN URLs). Resolves the "pin the versions" half of O1.
- **Where:** the `<head>` of the file, lines ≈ 9, 12 and 15. Anchors: `<!-- Tailwind CSS -->`, `<!-- Babel for React -->`, `<!-- Lucide Icons -->`. Each library stays on its existing host.
- **Before / After (exact lines, 4-space indent, CRLF):**
  ```html
  -    <script src="https://cdn.tailwindcss.com"></script>
  +    <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  -    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  +    <script src="https://unpkg.com/@babel/standalone@7.29.10/babel.min.js"></script>
  -    <script src="https://unpkg.com/lucide@latest"></script>
  +    <script src="https://unpkg.com/lucide@1.54.0"></script>
  ```
- **Versions chosen (npm registry checked 2026-10-09):**
  - `@babel/standalone` **7.29.10**: the latest 7.x release. The unpinned URL now resolves to 8.0.7 (a new major); the tool was written for Babel 7.
  - `lucide` **1.54.0**: the version `@latest` serves today. The page does not use the `lucide` global (icons come from `lucide-react@0.292.0` via esm.sh), so any version works; unpkg serves the package's `unpkg` field, `dist/umd/lucide.min.js`.
  - Tailwind Play CDN **3.4.17** (`cdn.tailwindcss.com/<version>` path form, as already used by `Pile Designer.html` with 3.4.5). The page sets no `tailwind.config`.
- **Not changed:** the esm.sh imports are already exact (`react@18.2.0`, `react-dom@18.2.0/client`, `lucide-react@0.292.0`); esm.sh is not on the CLAUDE.md host list but pre-dates it and was not moved. Google Fonts is a stylesheet and needs no pin.
- **Check case:** not applicable (no calculation touched). Default DF-L No.2 2x10, 16 ft at 16 in., D 15 / L 40 psf and the 2026-10-04 worked check case (14 ft, D 10 psf → 84.4 % Bending Moment, D + L) give identical results on main and branch.
- **How verified:**
  - The CDNs are blocked in the test environment, so each URL was served locally in headless Chromium (Playwright, `file://`). main: @babel/standalone 8.0.7 and lucide 1.54.0 (what the unpinned URLs serve today) and Tailwind 3.4.19 CSS compiled from the page's classes. Branch: @babel/standalone 7.29.10, lucide 1.54.0 and Tailwind 3.4.17 CSS compiled from the page's classes (stand-in for the Play CDN script, which is not on npm). Both: React 18.2.0, react-dom 18.2.0/client and lucide-react 0.292.0 bundled to ESM with esbuild. A request log confirmed each page fetched exactly its own URLs.
  - The compiled Tailwind 3.4.17 and 3.4.19 CSS for this page differ only in the version banner comment.
  - main vs branch, the same 9 scenarios as the tabs entry (default, worked check case, Manual + custom section + point loads + notch, HF SS flat, SP No.2, custom species, 6x8 error, multi-error, point-load error), each loaded through the tool's Open file input: Visual Analysis text, Detailed Report text (trace on and off), print-media text, saved project JSON, all 38 input controls with values, Save → Open → Save round trip, load while the Factors tab is active, "Share project info" payload and "Use shared project info" → **all identical** (66 comparisons). No console errors on either page.
  - Full-page screenshots (light and dark) compared pixel by pixel: dark identical; light differs only by the timing-dependent "Project saved successfully" toast.
- **Other copies:** none.

## 2026-10-10 — PR: claude/timber-rebuild-p1 (PR #81: https://github.com/mlococo88/All-Structural/pull/81)

### R1. Rebuild in vanilla JS (Steel Beam layout), Phase 1: same results + continuous beams and cantilevers   [rebuild] [no result change for any case the pre-R1 tool supports] [new calculations for multi-span / cantilever]

- **Date / type:** 2026-10-10. Engineer's decisions of 2026-10-10: rebuild the tool like Steel Beam (single file, vanilla JS, header with project fields, input tabs, output tabs with full worked calc sheets, Validation, Method, Print report; KaTeX 0.16.11 and plotly-basic 2.35.2 only); Phase 1 = everything the tool did + multi-span and cantilevers; every built-in value shown with its Supplement table and a "verify" badge. Phase 2 (Glulam, SCL, Table 4D, missing SP grades, LRFD) is not implemented; the data model has the slots (`material.type`, `design.method`).
- **File name unchanged** (`Timber Beam Check.html`; `tools.html` links to it). CRLF line endings kept. The page title is now "Timber Beam Check — NDS 2018 (ASD)" (was "Universal Timber Design Studio (NDS 2018)", O15).

#### Structure of the new file (top to bottom)

| Part | Anchor | Content |
|---|---|---|
| `<head>` | `<title>Timber Beam Check` | KaTeX **0.16.11** CSS + JS (`cdn.jsdelivr.net/npm/katex@0.16.11/...`, `defer`), plotly-basic **2.35.2** (`cdn.plot.ly/plotly-basic-2.35.2.min.js`): the exact tags of `Steel Beam Design - AISC 15th.html`. CSS after Steel Beam (navy header, input tabs, output tab bar, `.sec` sections) plus calc-sheet blocks (`.eqb`), badges and a narrow-screen layout (`@media (max-width:820px)`). |
| body | `<div id="app">` | Header: title, "← All tools" (`tools.html`, `target="_top"`), Open file / Save file / Print report, project fields (`#projGrid`), "Use shared project info" / "Share project info". Governing strip (`#govStrip`). Input panel (`#inputPanel`), output panel (`#tabBar`, `#tabPages`). Hidden file input `#tbcFile`. |
| script 1 | `/* BridgeXfer v1 — cross-tool hand-off helper.` | **Unchanged** (verbatim copy of the pre-R1 file, HANDOFF.md §5). |
| script 2 | `/* Shared project info buttons (HANDOFF.md §4.1` | **Unchanged**: `ProjMetaUI` and `TBC_PROJ_MAP` (Client, Job #, Designer). |
| script 3 | `/* TBC-ENGINE-BEGIN */` … `/* TBC-ENGINE-END */` | The calculation engine, pure functions, no DOM: reference/factor tables, `widthGroup`, `ctFactors`, `tbcDefaultModel`, the continuous-beam solver (`gauss`, `elemK`, `tbcSpanOf`, `tbcSolve`, `tbcStatics`), `tbcRun(model)`, and the saved-data functions `tbcFromLegacy`, `tbcSanitize`, `tbcMigrate`. |
| script 4 | `Timber Beam Check — user interface (vanilla JS` | UI: helpers (KaTeX helpers copied from Steel Beam), state and storage, header, input tabs, output tabs, plots, print report, start-up (`tbcInit`). `window.TBC` is a read-only test hook (model, results, flush). |

Removed with the React version: Tailwind Play CDN 3.4.17, `@babel/standalone@7.29.10`, `lucide@1.54.0`, esm.sh (`react@18.2.0`, `react-dom@18.2.0/client`, `lucide-react@0.292.0`), Google Fonts. No new library: KaTeX and plotly-basic at the versions Steel Beam already uses.

#### Engine: what is unchanged and what is new

The pre-R1 engine (`runTimberCheck`, fix log F1–F22) is the base of `tbcRun`. Every table and helper is copied unchanged: `DEFAULT_SPECIES`, `GRADES_DB`, `REF_4A`, `REF_4B_SP`, `T4A_CF_FB`, `T4A_CF_FB_STUD`, `T4A_CFU`, `LOAD_CD`, `COMBOS`, `DEFL_TRANSIENT`, `SIZES_DB`, `widthGroup`, `ctFactors`. `tbcRun` reads a model object instead of the React state; the field mapping is:

| pre-R1 input (`runTimberCheck(inp)`) | R1 model |
|---|---|
| `span` | `geom.spans[0].L` (one entry per span) |
| `spacing` | `geom.spacing` |
| `bearingLen`, `bearingInterior` | `geom.supports[j].lb`, `geom.supports[j].cb` (one per support; `t` = `pin` / `fixed` / `free`) |
| `wDead`, `wLive`, `wRoofLive`, `wSnow`, `wWind`, `selfWeight`, `pointLoads` | `loads.D`, `.L`, `.Lr`, `.S`, `.W`, `.selfWeight`, `.points` (x from the left end) |
| `species`, `grade`, `sizeLabel`, `customB`, `customD`, `isManual`, `manualProps`, `customMaterials`, `notchDepth`, `costPerBF` | `material.species`, `.grade`, `.size`, `.customB`, `.customD`, `.manual`, `.manualProps`, `.customMaterials`, `.notch`, `.costPerBF` (+ `material.type`, Phase 2 slot) |
| `moisture`, `temp`, `incising`, `repetitive`, `flatUse`, `latSupport`, `unbracedLen`, `creepFactor`, `deflLimitLL`, `deflLimitTL` | `design.moisture`, `.temp`, `.incising`, `.repetitive`, `.flatUse`, `.latTop`, `.luTop`, `.creep`, `.deflLL`, `.deflTL` (+ `design.latBot`, `design.luBot`, new; `design.method`, Phase 2 slot) |
| `loadCombo` | `ui.diagCombo` |

**A single span on two pin supports (`simple`) runs the pre-R1 code, line for line:** the closed-form `beam()` statics, the station list `L*i/100` plus point-load positions, the zero-shear candidates, the shear region `[d, L − d]`, `defl()` superposition, the factor, C<sub>L</sub>, notch, bearing and deflection expressions in the same order. Where the pre-R1 code had one value, the R1 code keeps that expression for the simple span and uses a general one otherwise:

| pre-R1 anchor (earlier entries) | R1 anchor | Simple span |
|---|---|---|
| `const Cb = (inp.bearingInterior && lb < 6) ? (lb + 0.375) / lb : 1.0;` (F8) | `const Cbs = lbs.map((lb, j) => (cbOn[j] && lb < 6) ? (lb + 0.375) / lb : 1.0);` | same value at each support; `Cb` = value at support A |
| `const Rbear = Math.max(bm.RL, bm.RR, 0); const fcp = Rbear / (bw * lb);` (F9) | `const Rbear = legacyBear ? Math.max(bm.RL, bm.RR, 0) : gc.Rb;` | pre-R1 expression whenever both supports have the same l<sub>b</sub> and Cb box (`legacyBear`); otherwise per-support ratios |
| `const fb = Mmax * 12 / S;` and `r_b = fb / Fb_p` (F12, F17) | `const fb = legacyBend ? Mmax * 12 / S : Mgov * 12 / S;` | pre-R1 expression when the bottom edge is "same as top edge" (`legacyBend`) |
| `if (luD < 7) { le = 2.06 * lu; ...` (F13) | `const leFor = (lu) => {` with `const fn1 = hasPL \|\| !simple;` | identical (`fn1` = `hasPL`) |
| `const shearRegion = L > 2 * dft ? ...` (F9) | `if (simple) shearRegion = L > 2 * dft ? ...` | identical |
| `const defl = (w, P, x) => {` (F10) | same, plus `const deflG = (w, P, sol, i, x) => {` for the general model | identical |
| `const fvn = hasNotch ? 1.5 * Rmax / (bw * dn) : 0;` (F14) | same; `Rmax = simple ? Math.max(Math.abs(bm.RL), Math.abs(bm.RR)) : max over the end supports` | identical |
| `fails.push(\`Slenderness RB = ...` (F13) | same text for one span; `Span i: slenderness RB = ...` for several spans | identical |

Every error, code-limit failure and note of the pre-R1 engine is produced with the same text in the same order. New R1 advisories (bottom-edge bracing, pattern loading, notch at a cantilever end, uplift support names) are in a separate list (`adv`) and shown with the notes.

#### Calculation callouts (CLAUDE.md §4)

1. **No formula, factor, table value, unit or code reference changed** for any case the pre-R1 tool supports (a single span on two pins). Proof: the parity runs below (exact equality, `Object.is`, of every computed field).
2. **New: continuous beams and cantilevers** (new capability; no earlier result exists):
   - *Analysis:* direct stiffness, Euler–Bernoulli elements, one E′I for the member, exact fixed-end forces for the full-span uniform load (wL/2, wL²/12) and point loads (Pb²(L + 2a)/L³, Pab²/L², …); V and M by statics on the left segment. Copied from Steel Beam's `gauss`, `elemK`, `solveFor` (adapted: lb/ft, global point-load x, closed-form uniform-load FER instead of Steel's numerical N = 240 integration). Governing basis: statics / matrix structural analysis (no code provision).
   - *Bending (NDS 2018 3.3):* per span, the largest +M is checked with the top-edge C<sub>L</sub> and the largest −M with the bottom-edge C<sub>L</sub>. l<sub>u</sub> = entered value, else the span length (cantilever: its length). l<sub>e</sub>: NDS 2018 Table 3.3.3 footnote 1 general rule (2.06 l<sub>u</sub> for l<sub>u</sub>/d < 7; 1.63 l<sub>u</sub> + 3d for 7 ≤ l<sub>u</sub>/d ≤ 14.3; 1.84 l<sub>u</sub> above), which is not less than the table's cantilever rows (1.33 l<sub>u</sub>, 0.90 l<sub>u</sub> + 3d, 1.87 l<sub>u</sub>, 1.44 l<sub>u</sub> + 3d). R<sub>B</sub> ≤ 50 per span (NDS 3.3.3.7).
   - *Shear (NDS 3.4.3.1(a)):* V = max |V| between d from each support (to the tip on a cantilever); no x/d reduction (O4 kept).
   - *Bearing (NDS 3.10):* every support, with its own l<sub>b</sub> and Cb box; Cb per NDS 3.10.4, Eq. 3.10-2 (F8 rule: only when ticked, l<sub>b</sub> < 6 in.). The UI ticks the box for an interior support (the member continues past it).
   - *End notch (NDS 3.4.3.2(a), 4.4.3.2):* at the supports at the member ends; full reaction.
   - *Deflection (NDS 3.5, IBC Table 1604.3):* per span; limit L/n with L = span, or **twice the cantilever length** (IBC 2018 Table 1604.3 footnote h). Span deflection = chord between nodal deflections + simple-beam deflection of the span's loads + end-moment term [M₁s(L − s)(2L − s) + M₂s(L − s)(L + s)]/(6LE′I) (exact).
   - *Check case (hand-checkable), 2 spans 12 + 12 ft*, 2x10 DF-L No.2 @ 16 in., D 10 / L 40 psf, self-weight, top edge continuous, bottom edge at supports only, l<sub>b</sub> 3.5 / 5.5 (Cb) / 3.5 in.: w = 16.61 + 53.33 = 69.94 plf; R = 3/8·wL = 314.7 lb, 10/8·wL = 1049.1 lb, 314.7 lb; M<sub>B</sub> = −wL²/8 = −1259.0 ft-lb; +M = 9wL²/128 = 708.2 ft-lb at 4.5 ft. Bottom edge: l<sub>u</sub>/d = 144/9.25 = 15.57 > 14.3 → l<sub>e</sub> = 1.84 × 144 = 265.0 in.; R<sub>B</sub> = √(265.0 × 9.25/1.5²) = 33.00; F<sub>bE</sub> = 1.20 × 580,000/33.00² = 639 psi; F<sub>b</sub>* = 900 × 1.0 × 1.1 × 1.15 = 1138.5 psi; C<sub>L</sub> = 0.531; F′<sub>b</sub> = 604.7 psi; f<sub>b</sub> = 1259.0 × 12/21.39 = 706.3 psi; **ratio 1.168 (NG)**. With the bottom edge continuous: C<sub>L</sub> = 1.0, ratio 706.3/1138.5 = **0.620**. Bearing at B: C<sub>b</sub> = (5.5 + 0.375)/5.5 = 1.068, F′<sub>c⊥</sub> = 667.6 psi, f<sub>c⊥</sub> = 1049.1/(1.5 × 5.5) = 127.2 psi, 0.191. Live-load deflection 0.065 in. (L/2200).
   - *Check case, 12 ft span + 3 ft overhang* (same joist and loads): R<sub>A</sub> = 393.4 lb, R<sub>B</sub> = 655.7 lb; M<sub>B</sub> = −wa²/2 = −314.7 ft-lb; overhang live-load deflection 0.088 in. against 2 × 36/360 = 0.200 in. (0.442).
   - The Validation tab re-runs closed-form checks live through `tbcRun` (simple span, 2 and 3 equal spans, cantilever tip load and UDL, propped cantilever, fixed-fixed, span + overhang).
3. **New input: bottom-edge lateral support** (O9). `design.latBot` = `Supports` (at supports only, l<sub>u</sub> = `design.luBot` or the span) / `Continuous` / `same` (same as top edge = pre-R1 behaviour). **Files from the earlier version open with `same`, so their results are unchanged.** New projects default to `Supports` (more conservative wherever negative moment occurs: continuous beams, cantilevers, net uplift). Check case (fix-log joist, 14 ft, D 10 / L 40 / W −60 psf, top edge continuous): 0.6D + 0.6W gives w = −38.03 plf, M = −931.8 ft-lb, f<sub>b</sub> = 522.8 psi, F<sub>b</sub>* = 1138.5 × 1.6 = 1821.6 psi. `same` (as before): C<sub>L</sub> = 1.0, ratio **0.287**, headline 84.4 % (D + L bending), plus an advisory that the bottom edge is being taken as braced. `Supports`: l<sub>u</sub> = 168 in., l<sub>e</sub> = 1.63 × 168 + 3 × 9.25 = 301.6 in. (uniform load, l<sub>u</sub>/d = 18.2), R<sub>B</sub> = 35.21, F<sub>bE</sub> = 561.4 psi, C<sub>L</sub> = 0.302, F′<sub>b</sub> = 549.5 psi, ratio **0.951**, headline 95.1 % (0.6D + 0.6W bending).

#### Saved data (CLAUDE.md §5)

- **Files.** Save file writes `{ _schema: "timber-beam-check", version: 2, project, geom, loads, material, design, ui }` (file `<project name>.json`, or `timber_design.json` when the name is blank). Open file (`tbcMigrate`) reads version 2 and every earlier format: the original 11-field file, the F18 full flat file, `temp: "High"`, custom species in the old `{F_b, F_v, F_c_perp}` shape, wrong types, missing fields. `tbcFromLegacy` applies the pre-R1 `loadProject` rules field for field (same defaults and validation) and maps them onto the model; `latBot` = `same`. A file with another `_schema` or a newer version is refused with a message; the current project is kept. Nothing in an old file is discarded: every field the old tool read is carried over (projectInfo → project client/job/designer/notes).
- **Browser storage (new keys, tool-prefixed):** `tbc_autosave_v1` (the model, written on every change, restored at start-up), `tbc_projects_v1` (named projects `{name: {t, d: model}}`). `tbc_inputTab_v1` is kept; its values are now `project`, `geom`, `loads`, `material`, `factors` (the four pre-R1 values are still valid; an unknown value falls back to Project). Every access is in try/catch; the page works with storage blocked.
- **Hand-off:** `projectMeta` unchanged (same `TBC_PROJ_MAP`, receiver id `timberBeamCheck`, producer "Timber Beam Check", file "Timber Beam Check.html"). The new title-block fields (Project, Member, Checked by, Date) are not mapped (open item R1-g). No other channel; HANDOFF.md unchanged.

#### UI changes

- Input tabs: Project (saved projects, project file, notes), Geometry (layout presets, spans, supports with bearing length and Cb, spacing), Loads (area loads, self-weight, point loads), Material (type, species, grade, size, manual / custom values, notch, cost), Factors (method, service conditions, top- and bottom-edge lateral support, deflection). Red dot on a tab whose input has an error.
- Output tabs: Summary (utilization, check chips, governing results, all combinations), Schematic & Inputs, Analysis Results (V / M diagrams per combination or envelope, reactions, peaks), Design Values (section, loads, reference values, factor table, adjusted values), Bending, Shear, Bearing, Deflection (each a worked calc sheet: equation, substituted values, "where" table with sources and verify badges, result, ratio, NDS reference), Reference Values (every built-in value with its table and a verify badge), Validation, Method & Manual. Print report: selectable sections, title block, diagrams as images.
- Removed: dark mode, the Trace on/off switch (the calc sheets always show the full trace), the span slider (O10: spans are now typed, no 4–40 ft limit), the "Visual Analysis / Detailed Report" switch, the hover read-out of the old SVG diagrams (Plotly hover instead). The project notes (`projectInfo.notes`, now `project.notes`) have an input and are printed in the report (O15).

#### How verified

- `node --check` on all four inline scripts.
- **Engine parity (Node):** the pre-R1 engine and `loadProject` were extracted verbatim from `origin/main` and run against `tbcRun` + `tbcMigrate` on 20,417 project objects (the fix-log check case, every built-in species × grade × size edgewise and flat, every load type alone, point loads of each type at 10 positions including both supports, notches (2 in., > d/4, negative, ≥ d), unbraced / RB > 50, uplift with top edge continuous and at supports, wet / hot / incised, Lr, Cb, manual and custom species (both shapes), timbers blocked and Manual, Stud 2x8, SP SS, custom sections, every error case, wrong types, empty object, plus 20,000 random files). Two paths per case: through the file loaders, and the raw React state (incl. NaN/blank values) straight into both engines. Compared with exact equality: 49 top-level fields, 28 fields × 10 combinations, the governing combinations, 12 deflection fields, the diagram data. **Result: 0 differences (20,417 cases × 2 paths = 40,834 result comparisons; 13,197 cases with results, 7,220 blocked by input errors, where the error lists were compared).** A mutation test (Kcr default 1.5 → 1.5000001; zero-shear candidates removed) is detected.
- **Browser parity:** the origin/main file (React, its libraries served locally at the pinned versions) and the new file, both opened from `file://` in headless Chromium; each case written to a JSON file and opened through each page's own Open input. Compared: the combinations table (CD, w, R<sub>L</sub>/R<sub>R</sub>, M, three ratios), headline %, controlling limit state and detail, errors, fails, notes, every number of the old Detailed Report (sections 1–6), the 14 factor tiles, the reference-value line, the ring captions and the diagram combination. **Result: 296 cases (207 with results, 89 with input errors), 8,402 comparisons, 0 differences; no console errors on either page.**
- **Files saved by the old tool:** for each browser case the old page's Save button wrote a genuine `timber_design.json`; all 296 files opened in the new engine with identical results; each was then saved as version 2 and reopened: identical model and results.
- **Multi-span:** closed-form checks (2 and 3 equal spans, cantilever tip load / UDL, propped cantilever, fixed-fixed, span + overhang) match to ≤ 2e-16 relative (deflection maxima at the 1 % stations within 0.02 %); against Steel Beam's engine (extracted verbatim, same EI) reactions and moments agree within 4e-6 and deflections within 1.1e-4 relative (Steel integrates distributed-load FER and deflection numerically).
- **Interaction (Chromium):** editing, presets, add/remove span, point-load error and red dots, blank bearing length, SP SS → Manual, custom species, keyboard tab navigation, autosave restore after reload, named projects, Save file → Open file round trip (identical model and results), legacy and malformed files, another tool's file refused, Share / Use shared project info (same payload as before), print report (10 sections, 3 diagram images), storage blocked, pre-R1 stored tab value. No console errors.
- Screenshots of every input and output tab at 1440 px and 400 px (single span and a 3-span model with overhang) were reviewed; no horizontal page scroll at 400 px.

- **Other copies of this code:** `gauss` and `elemK` (verbatim) and the solve logic of `solveFor` are from `Steel Beam Design - AISC 15th.html`; the KaTeX helpers `TEX_CMD` … `tex()` are copied unchanged from the same file. BridgeXfer v1 and `ProjMetaUI` unchanged (same list as F23).

#### Open items affected

- O1 (libraries): **resolved** — no Tailwind Play CDN, Babel or esm.sh any more; KaTeX 0.16.11 and plotly-basic 2.35.2 pinned.
- O9 (uplift / bottom edge): **addressed** by the bottom-edge input; files from the earlier version keep "same as top edge" (decision R1-a below).
- O10 (span slider 4–40 ft): **resolved** (typed spans).
- O15 (no print button; notes without an input; title ≠ file name): **resolved**.
- T1 open item (400 px header causes a horizontal page scroll): **resolved** by the new layout.
- O2–O8, O11–O14: unchanged for the simple span; O4, O7 and O8 apply to continuous beams in the same way.

#### New open items (R1)

- R1-a. **Default bottom-edge bracing.** Files from the earlier version open with "same as top edge" (results unchanged); new projects default to "at supports only". Decision: should opening an old file switch it to "at supports only" (changes uplift results for files with a continuously braced top edge, e.g. 0.287 → 0.951 in the check case above)? *(Engineer 2026-10-10: yes. Done in R2.)*
- R1-b. **l<sub>e</sub> for continuous beams and cantilevers:** the footnote 1 general rule is used (conservative). Confirm, or use the Table 3.3.3 cantilever rows for cantilevers. *(R5: closed. Engineer's decision 2026-10-10: keep the conservative footnote 1 general rule. No change.)*
- R1-c. **Cantilever deflection limit:** L = twice the cantilever length (IBC 2018 Table 1604.3 footnote h, as recalled). Confirm the footnote and the intent. *(Engineer 2026-10-10: confirmed. No change; R2.)*
- R1-d. **Pattern (skip) live loading** is not generated for continuous beams (Steel Beam does not either); an advisory is shown. Decision: add automatic patterns? *(Engineer 2026-10-10: declined; the advisory stays. R2.)*
- R1-e. **Cb at interior supports:** ticked by default for an interior support (member continues past it). Confirm. *(R5: closed. Engineer's decision 2026-10-10: keep C<sub>b</sub> ticked by default at interior supports. No change.)*
- R1-f. **NDS equation numbers** in the calc sheets (3.3-2, 3.3-5, 3.3-6, 3.4-2, 3.4-3, 3.5-1, 3.10-2) are as recalled; verify against the printed NDS 2018. *(R5: still open; cannot be closed by code. Verify against the printed NDS 2018 and supply any corrected numbers.)* *(S1: still open; see S1, Needs engineer 4.)*
- R1-g. **Shared project info:** `TBC_PROJ_MAP` is unchanged (Client, Job #, Designer). The new fields Project, Checked by and Date could be mapped to `projectName`, `checkedBy`, `date`. Decision? *(R5: closed. Engineer's decision 2026-10-10: mapped. Project → `projectName`, Checked by → `checkedBy`, Date → `date`; existing mappings kept.)*
- R1-h. **Observation (Steel Beam, not changed here):** in `Steel Beam Design - AISC 15th.html`, `evalVM(X, …)` includes the reaction couple of a node at `X` itself, so at x = L with a fixed right end it returns M = 0 instead of the end moment (fixed-pin-fixed 10 + 10 ft, w = 75 plf: 0 vs −2187.5 ft-lb at x = 20 ft). The station just before it is close, so the effect is small but unconservative. For a separate Steel Beam PR if wanted.
- R1-i. **Fixed supports** are offered (as in Steel Beam) but rare in timber; the bearing check uses the vertical reaction only. *(S1: closed; an advisory is shown whenever a support is fixed; see S1-c.)*

## 2026-10-10 — PR: claude/timber-rebuild-p2 (PR #83: https://github.com/mlococo88/All-Structural/pull/83)

### R2. Engineer's decisions on the R1 open items (2026-10-10): old files open with the bottom edge braced at supports only   [calc change] [more conservative; only old files with negative moment]

- **Date / type:** 2026-10-10. Engineer's decisions on the R1 open items: **R1-a** old files open with the bottom edge "at supports only"; **R1-c** confirmed; **R1-d** declined; R1-b, R1-e, R1-f, R1-g unanswered (still open).
- **R1-a (changed).** `tbcFromLegacy` (anchor `latBot: 'same', luBot: 0,   // pre-R1 behaviour`) now maps every file of the earlier (React, pre-R1) version to `design.latBot = 'Supports'`. The bottom-edge unbraced length is the old file's `unbracedLen` when its `latSupport` was `'Supports'` (the earlier tool used that one length for both edges), otherwise 0 (= the span length).
  - Before:
    ```js
            latBot: 'same', luBot: 0,   // pre-R1 behaviour: one lateral-support setting for both edges (open item O9)
    ```
  - After:
    ```js
            // Engineer's decision R1-a (2026-10-10, fix log R2): the bottom edge opens "at supports only". When the old file
            // had the top edge at supports only with an entered unbraced length, that length is carried to the bottom edge too
            // (the earlier tool used it for both edges); otherwise l_u,bottom = 0 (= the span length).
            latBot: 'Supports', luBot: (st(d.latSupport, 'Continuous', ['Continuous', 'Supports']) === 'Supports') ? n(d.unbracedLen, 0) : 0,
    ```
  - "Same as top edge" stays in the bottom-edge selector for users who want it. Version-2 files (saved by R1) store `latBot` explicitly and are **not** changed. New projects already defaulted to "at supports only".
  - Text changed to match: the toast after opening an old file ("… converted; bottom edge braced at supports only, fix log R2"), the hint under the lateral-support inputs, the Method & Manual "Saved data" item and the Validation "Parity" note.
  - **Governing provision:** NDS 2018 3.3.3 (beam stability, C<sub>L</sub>; l<sub>u</sub> = distance between points of lateral support of the compression edge), Table 3.3.3, Eq. 3.3-6. The formulas are unchanged; only the bracing assumed for the bottom (compression under negative moment) edge of an old file changes.
  - **What changes (CLAUDE.md §4):** only files saved by the earlier version, only when some combination has negative moment (net uplift, e.g. 0.6D + 0.6W or D + 0.6W with W negative; or upward point loads) and the member is edgewise (d > b), and only when the old file had the top edge **continuously** braced: the bending check of the negative-moment region then uses C<sub>L</sub> with l<sub>u</sub> = span instead of C<sub>L</sub> = 1.0. Also: the advisory "Negative moment occurs, and the bottom-edge bracing is set to 'same as top edge' …" is no longer shown for those files; the bending location reads "−M (bottom edge in compression)" instead of "|M| max"; and an R<sub>B</sub> > 50 of the bottom edge is reported as "Bottom edge (negative moment): slenderness RB = … exceeds 50 (NDS 3.3.3.7). Not permitted." (NG). Files whose top edge was "at supports only" give the same C<sub>L</sub> as before (same l<sub>u</sub> for both edges). **Never less conservative** (parity run below).
  - **Check case** (fix-log joist: DF-L No.2 2x10 @ 16 in., 14 ft, D 10 / L 40 / W −60 psf, old file with `latSupport: 'Continuous'`): 0.6D + 0.6W: w = 0.6 × 16.61 + 0.6 × (−80.0) = −38.03 plf; M = −38.03 × 14²/8 = −931.8 ft-lb; f<sub>b</sub> = 931.8 × 12/21.39 = 522.8 psi; F<sub>b</sub>* = 900 × 1.6 × 1.0 × 1.0 × 1.1 × 1.0 × 1.15 = 1821.6 psi.
    - Before (bottom edge same as top = continuous): C<sub>L</sub> = 1.0, F′<sub>b</sub> = 1821.6 psi, ratio **0.287**; headline 84.4 % (D + L bending).
    - After (bottom edge at supports only): l<sub>u</sub> = 168 in., l<sub>u</sub>/d = 18.2 (uniform load only) → l<sub>e</sub> = 1.63 × 168 + 3 × 9.25 = 301.6 in.; R<sub>B</sub> = √(301.6 × 9.25/1.5²) = 35.21; F<sub>bE</sub> = 1.20 × 580,000/35.21² = 561.3 psi; F<sub>bE</sub>/F<sub>b</sub>* = 0.3082; C<sub>L</sub> = (1.3082/1.9) − √[(1.3082/1.9)² − 0.3082/0.95] = 0.302; F′<sub>b</sub> = 1821.6 × 0.302 = 549.5 psi; ratio 522.8/549.5 = **0.951**; headline 95.1 % (0.6D + 0.6W bending).
    - Same joist with `latSupport: 'Supports'`, `unbracedLen: 7`: before and after C<sub>L</sub> = 0.534, ratio 0.538 (unchanged: l<sub>u</sub> = 7 ft carried to the bottom edge).
- **R1-c (confirmed by the engineer 2026-10-10):** cantilever deflection limit with L = 2 × the cantilever length (IBC Table 1604.3 footnote h). No code change.
- **R1-d (declined by the engineer 2026-10-10):** no automatic pattern (skip) live loading. The advisory for continuous beams stays. No code change.
- **R1-b, R1-e, R1-f, R1-g:** not answered; still open (list below).
- **How verified:**
  - Node, the Phase 1 parity cases (20,417 project objects in the old file formats, incl. 20,000 random files): pre-R1 React engine (extracted verbatim from the pre-R1 file) vs this file's engine with the R1-a mapping undone (`latBot = 'same'`, `luBot = 0`): **0 differences** (exact equality, same fields as R1). Raw-state path: 0 differences. R1 (origin/main) engine vs this engine on the same version-2 model: 0 differences in a deep comparison of every R1 result field (20,417 cases + 3,000 random multi-span / cantilever models).
  - R1-a effect (this file as opened vs R1-a undone): **1,811 of 20,417 cases change**; in **1,810** a combination has negative moment; **none is less conservative** (headline and every bending ratio ≥ before). The one remaining case (`rand 108`, a 29.7 ft span with five point loads) changes only by a bottom-edge "R<sub>B</sub> > 50" NG message caused by a round-off moment of 1.8e-12 ft-lb at the end support (see new open item P2-1 below). Not changed here (CLAUDE.md §4: raise and ask).

### R3. Phase 2: glulam, SCL, Table 4D timbers, Southern Pine SS / No.1, LRFD   [new capability] [calc change only for cases the earlier version blocked] [ASD sawn results unchanged]

- **Date / type:** 2026-10-10. Engineer's decisions of 2026-10-10 (Phase 2 brief): add glulam (NDS Ch. 5, Supplement Table 5A), SCL with the manufacturer's values (NDS Ch. 8), Table 4D timbers, the missing Southern Pine grades (Table 4B) and LRFD (NDS 2018 Appendix N). Every built-in value is shown with its table and a **verify** badge on the Reference Values tab. The default stays ASD sawn lumber.
- **Files:** `Timber Beam Check.html`, this log, `tools.html` (card text and an "ASD / LRFD" tag). CRLF kept.

#### §4 callouts (CLAUDE.md)

1. **No existing formula, factor, table value, unit or code reference changed for ASD sawn lumber with the built-in species / grades.** Proof: parity runs below (0 differences). Every Phase 2 factor enters as a multiplier that is exactly 1 in ASD (K<sub>F</sub> = φ = 1, C<sub>V</sub> = 1, C<sub>vr</sub> = 1) or as a separate branch for glulam / SCL / LRFD.
2. **Cases that the earlier version blocked now give results (no previous result exists):** Southern Pine Select Structural and No.1 (Table 4B); timbers 5 in. and thicker with built-in DF-L, HF, SP values (Table 4D; fix-log F22 block removed where values exist); flat use of built-in timbers (O3). Before: red "No results" panel ("… values (Table 4B) are not built in", "Timbers (5 in. x 5 in. and larger) use NDS Supplement Table 4D values, which are not built in", "Flat use of timbers is not supported …"). After: full results. Timbers whose values are not built in (SPF, Stud) still stop, with a reworded message: "Timbers (5 in. x 5 in. and larger): Spruce-Pine-Fir values (NDS Supplement Table 4D) are not built in. Use Manual values (Man)." / "… grade Stud is not built in for Table 4D …"; flat use of a timber with Manual / custom values still stops ("Flat use of timbers with Manual or custom values is not supported (the Table 4D flat-use factor depends on the grade). Use the built-in Table 4D values.").
3. **Southern Pine No.2:** F<sub>t</sub> and F<sub>c</sub> were "not entered" (null); now entered (not used by any check). F<sub>b</sub>, F<sub>v</sub>, F<sub>c⊥</sub>, E, E<sub>min</sub> unchanged.
4. **New sizes** in the size list: 6x10, 6x12, 6x14, 6x16, 8x10, 8x12, 8x14, 8x16, 10x12, 10x14, 10x16, 12x16, dressed ½ in. under nominal (Supplement Table 1B). Existing 6x8 (5.5 × 7.25) and 8x8 (7.25 × 7.25) are **not** changed (open item P2-2).
5. **Timber C<sub>F</sub> in flat use** uses the depth in the load direction (b): anchor `const dCF = flat ? b : d;`. Edgewise unchanged (d).

#### Built-in values (all marked "verify"; entered without the printed Supplement at hand)

Table 4B Southern Pine (psi; [F<sub>b</sub>, F<sub>t</sub>, F<sub>v</sub>, F<sub>c⊥</sub>, F<sub>c</sub>, E, E<sub>min</sub>]):

| Grade | 2"–4" | 5"–6" | 8" | 10" | 12" | Confidence |
|---|---|---|---|---|---|---|
| Select Structural | 2350, 1650, 175, 565, 1900, 1.8M, 660k | 2000, 1350, … , 1800 | 1850, 1150, …, 1750 | 1500, 950, …, 1650 | 1400, 900, …, 1600 | F<sub>b</sub>/E: medium-low; F<sub>t</sub>/F<sub>c</sub>: low |
| No.1 | 1500, 1000, 175, 565, 1650, 1.6M, 580k | 1350, 875, …, 1550 | 1250, 800, …, 1500 | 1050, 700, …, 1450 | 1000, 650, …, 1400 | F<sub>b</sub>/E: medium; F<sub>t</sub>/F<sub>c</sub>: low |
| No.2 (F<sub>t</sub>, F<sub>c</sub> added) | 1100, 675, …, 1450 | 1000, 600, …, 1400 | 925, 550, …, 1350 | 800, 475, …, 1300 | 750, 450, …, 1250 | unchanged (medium); F<sub>t</sub>/F<sub>c</sub>: low |

"…" = F<sub>v</sub> 175, F<sub>c⊥</sub> 565 and the E, E<sub>min</sub> of the grade. **Stud is not entered** (not confident): still "Use Manual values".

Table 4D timbers (psi; same order). B&S = Beams and Stringers (d − b > 2 in.), P&T = Posts and Timbers:

| Species | Class | SS | No.1 | No.2 | Confidence |
|---|---|---|---|---|---|
| DF-L | B&S | 1600, 950, 170, 625, 1100, 1.6M, 580k | 1350, 675, 170, 625, 925, 1.6M, 580k | 875, 425, 170, 625, 600, 1.3M, 470k | medium-high |
| DF-L | P&T | 1500, 1000, 170, 625, 1150, 1.6M, 580k | 1200, 825, 170, 625, 1000, 1.6M, 580k | 750, 475, 170, 625, 700, 1.3M, 470k | medium-high |
| HF | B&S | 1300, 750, 140, 405, 925, 1.3M, 470k | 1050, 525, 140, 405, 750, 1.3M, 470k | 675, 350, 140, 405, 500, 1.1M, 400k | medium |
| HF | P&T | 1200, 800, 140, 405, 975, 1.3M, 470k | 975, 650, 140, 405, 850, 1.3M, 470k | 575, 375, 140, 405, 575, 1.1M, 400k | medium |
| SP | 5"×5" and larger | 1500, 1000, 165, 375, 950, 1.5M, 550k | 1350, 900, 165, 375, 825, 1.5M, 550k | 850, 550, 165, 375, 525, 1.2M, 440k | low-medium |

Table 4D factors: C<sub>F</sub> = (12/d)<sup>1/9</sup> for d > 12 in. (unchanged); C<sub>M</sub> wet: F<sub>c⊥</sub> 0.67 only (unchanged); flat use (footnote, B&S): F<sub>b</sub> × 0.86 SS / 0.74 No.1 / 1.00 No.2, P&T 1.00, SP takes the B&S factors (conservative) — anchor `const T4D_FLAT_FB`; C<sub>r</sub> = 1.0.

Table 5A / 5A Expanded glulam, bending about x–x ([F<sub>bx</sub><sup>+</sup>, F<sub>bx</sub><sup>−</sup>, F<sub>c⊥x</sub> tension face, F<sub>c⊥x</sub> compression face, F<sub>vx</sub>, E<sub>x</sub>, E<sub>x,min</sub>], psi):

| Combination | Values | Confidence |
|---|---|---|
| 20F-1.5E (stress class) | 2000, 1100, 425, 425, 210, 1.5M, 790k | medium |
| 24F-1.7E | 2400, 1450, 500, 500, 210, 1.7M, 900k | medium |
| 24F-1.8E | 2400, 1450, 650, 650, 265, 1.8M, 950k | medium |
| 24F-V4 DF | 2400, 1850, 650, 650, 265, 1.8M, 950k | medium |
| 24F-V8 DF | 2400, 2400, 650, 650, 265, 1.8M, 950k | medium |
| 24F-V3 SP | 2400, 2000, 740, 740, 300, 1.8M, 950k | low-medium |
| 24F-V5 SP | 2400, 2400, 740, 740, 300, 1.7M, 900k | low-medium |

Species groups: DF / western: laminations 1.5 in., x = 10, widths 3-1/8, 5-1/8, 6-3/4, 8-3/4, 10-3/4 in.; SP: 1.375 in., x = 20, widths 3, 5, 6-3/4, 8-1/2, 10-1/2 in. Density for self-weight 35 / 36 pcf (tool values). Glulam factors: C<sub>M</sub> wet (5A footnote) F<sub>b</sub> 0.8, F<sub>v</sub> 0.875, F<sub>c⊥</sub> 0.53, E/E<sub>min</sub> 0.833; C<sub>V</sub> = (21/L)<sup>1/x</sup>(12/d)<sup>1/x</sup>(5.125/b)<sup>1/x</sup> ≤ 1.0 (NDS 5.3.6, Eq. 5.3-1), lesser of C<sub>L</sub> and C<sub>V</sub>; C<sub>vr</sub> = 0.72 at notches (NDS 5.3.10); tension-face end notch ≤ min(d/10, 3 in.) (NDS 5.4.4.1). C<sub>F</sub>, C<sub>i</sub>, C<sub>r</sub>, C<sub>fu</sub> not applied (flat use blocked).

LRFD (NDS 2018 Appendix N): K<sub>F</sub> (Table N1) F<sub>b</sub> 2.54, F<sub>v</sub> 2.88, F<sub>c⊥</sub> 1.67, E<sub>min</sub> 1.76; φ (Table N2) 0.85, 0.75, 0.90, 0.85; λ (Table N3) 1.4D 0.6; 1.2D + 1.6L + 0.5(Lr or S) 0.8 (L occupancy) / 0.7 (storage); 1.2D + 1.6(Lr or S) + (L or 0.5W) 0.8; 1.2D + 1.0W + L + 0.5(Lr or S) 1.0; 0.9D + 1.0W 1.0. Combinations: ASCE 7-16 Sec. 2.3.1 (10, keys U1 … U6), L factor 1.0 in combinations 3 and 4 (the 0.5L exception not used, conservative). All confidence: high for K<sub>F</sub>, φ; medium-high for λ.

SCL: **no product values built in.** The user enters F<sub>b</sub>, F<sub>v</sub>, F<sub>c⊥</sub>, E, E<sub>min</sub>, density and the size factor C<sub>V</sub> = (d<sub>ref</sub>/d)<sup>n</sup> with a limit (default 1.0); the input panel says that the manufacturer's literature governs. C<sub>V</sub> ≤ 1.0: lesser of C<sub>L</sub>, C<sub>V</sub>; C<sub>V</sub> > 1.0: C<sub>L</sub> × C<sub>V</sub> (NDS 8.3.6, as recalled). Wet service, flat use and notches stop with an input error; C<sub>r</sub> = 1.0.

#### Engine changes (`tbcRun`; anchors)

- Tables after `const REF_4B_SP = {`: `REF_4D`, `T4D_FLAT_FB`, `GLULAM_5A`, `GLULAM_GRP`, `GLULAM_CM`, `GLULAM_CVR`, `SCL_KINDS`, `LRFD_KF`, `LRFD_PHI`, `LRFD_LAMBDA`, `COMBOS_LRFD`.
- `// Material type and design method (Phase 2: glulam, SCL, LRFD)`: section from the glulam (b, n × t, or custom b × d) or SCL inputs; `cat` = `glulam` / `scl`; timbers get `cls4D` (`BS` / `PT`, SP `ALL`).
- Reference values: new `if (isGL) … else if (isSCL) … else if (userVals) …` branches; timber branch `const t4 = REF_4D[mt.species];` replaces the F22 error.
- Factors: `else if (cat === 'glulam') { CM.Fb = GLULAM_CM.Fb; …}`; `const ciOn = !!dz.incising && !isGL && !isSCL;`; timber flat `Cfu = … T4D_FLAT_FB[mt.grade]`; `const KF = lrfd ? LRFD_KF : { Fb: 1, … }`, `const PHI = …`; `const CVscl = …`; `const Cvr = isGL ? GLULAM_CVR : 1;`.
- `const Emin_p = ref.Emin * CM.E * Ct.E * Ci.E * KF.Emin * PHI.Emin;` (was `… * Ci.E;`).
- Combinations: `const combos = (lrfd ? COMBOS_LRFD : COMBOS).map(c => {` with `const TF = lrfd ? lam : CD;`; `Fb_star = ref.Fb * TF * CM.Fb * Ct.Fb * CF * Ci.Fb * Cr * KF.Fb * PHI.Fb` (was `ref.Fb * CD * CM.Fb * Ct.Fb * CF * Ci.Fb * Cr`); `Fbn_star` with F<sub>bx</sub><sup>−</sup> (= F<sub>b</sub> for sawn / SCL); `Fv_p = ref.Fv * TF * CM.Fv * Ct.Fv * Ci.Fv * KF.Fv * PHI.Fv`; `Fcp_pj = … * Cbs[j] * KF.Fcp * PHI.Fcp`.
- Bending per region: `Fbp_t = Fb_star * kLV(CLt, CVt) * Cfu` with `kLV = (CL, CV) => CV === 1 ? CL : (CV > 1 ? CL * CV : Math.min(CL, CV))`; glulam C<sub>V</sub> from `zeroLen(x0, sign)`: the points of zero moment either side of the governing moment, found on the station list and refined by bisection of the exact statics M(x) to 1e-10 ft (member end if none).
- `legacyBend = simple && latBot === 'same' && !isGL` (glulam always uses F<sub>bx</sub><sup>+</sup>/F<sub>bx</sub><sup>−</sup> by sign).
- Notch: `const notchLim = isGL ? Math.min(dep / 10, 3) : dep / 4;` (sawn message unchanged); `r_vn = fvn / (Fv_p * Cn * Cvr)`.
- Saved data: `TBC_VERSION = 3`; `tbcVersionFor(m)` = 3 only with glulam, SCL or LRFD, else 2 (`stampVersion()` before autosave, Save file and named projects). `tbcSanitize` reads `material.glulam`, `material.scl`, `design.lrfdLive`, LRFD diagram keys; `tbcFromLegacy` adds the defaults. Version-2 files (R1) open unchanged; a version-3 file in the R1 tool is refused ("newer format") instead of being read as sawn / ASD. No storage key changed.

#### UI

Material tab: material type (sawn / glulam / SCL); glulam combination, species group, width, laminations (depth shown) or custom section, custom values editor; SCL product type, name, b, d, values, size factor; timber size class shown in the size list. Factors tab: ASD / LRFD; for LRFD the floor-live-load source (λ 0.8 / 0.7). All output tabs show C<sub>D</sub> or λ, K<sub>F</sub> and φ in LRFD, F<sub>bx</sub><sup>±</sup> and a C<sub>V</sub> calc sheet for glulam / SCL. Reference Values: new sections Table 4D, Table 5A, LRFD (N1, N2, N3 and the LRFD combinations), SCL. Validation: 30 new live benchmarks (the hand checks below). Print report title and footer show the method. Header: "Timber Beam Check — NDS 2018 (ASD / LRFD)".

#### Hand checks (all reproduced live on the Validation tab)

1. **Glulam 24F-1.8E DF, 5-1/8 × 18 in. (12 × 1.5 in.), simple span 24 ft, tributary 8 ft (spacing 96 in.), D 15 / L 40 psf, self-weight 35 pcf, top edge braced.** A = 92.25 in², S = 276.75 in³; w<sub>sw</sub> = 35 × 92.25/144 = 22.42 plf; D + L: w = 8 × 55 + 22.42 = 462.42 plf; M = 462.42 × 24²/8 = 33,294 ft-lb; f<sub>b</sub> = 33,294 × 12/276.75 = 1443.7 psi. Zero-moment points 0 and 24 ft → L = 24 ft; C<sub>V</sub> = (21/24)<sup>0.1</sup>(12/18)<sup>0.1</sup>(5.125/5.125)<sup>0.1</sup> = 0.98673 × 0.96026 × 1 = 0.9475; C<sub>L</sub> = 1.0; F′<sub>b</sub> = 2400 × 1.0 × min(1.0, 0.9475) = 2274.1 psi; ratio **0.635** (C<sub>V</sub> governs). Same beam, top edge at supports only (l<sub>u</sub> = 288 in., l<sub>u</sub>/d = 16 ≥ 7, uniform load): l<sub>e</sub> = 1.63 × 288 + 3 × 18 = 523.4 in.; R<sub>B</sub> = √(523.4 × 18/5.125²) = 18.94; F<sub>bE</sub> = 1.20 × 950,000/18.94² = 3178 psi; F<sub>bE</sub>/F<sub>b</sub>* = 1.3242; C<sub>L</sub> = 2.3242/1.9 − √[(2.3242/1.9)² − 1.3242/0.95] = 0.9031 < C<sub>V</sub> → F′<sub>b</sub> = 2167.5 psi, ratio **0.666** (C<sub>L</sub> governs). (Headline 74.0 %: total deflection.)
   - Continuous 24 + 24 ft, 24F-V4 DF: −M = wL²/8 = 33,294 ft-lb over B uses F<sub>bx</sub><sup>−</sup> = 1850; negative region 18–30 ft → L = 12 ft, C<sub>V</sub> = 1.0156 → 1.0.
2. **6x12 DF-L No.1 (5.5 × 11.5 in., d − b = 6 > 2: Beams and Stringers), 16 ft, spacing 48 in., D 15 / L 40 psf.** Table 4D: F<sub>b</sub> 1350, F<sub>v</sub> 170, F<sub>c⊥</sub> 625, E 1.6M, E<sub>min</sub> 580k. A = 63.25, S = 121.23; w = 4 × 55 + 34 × 63.25/144 = 234.93 plf; M = 7517.9 ft-lb; f<sub>b</sub> = 744.2 psi; C<sub>F</sub> = 1.0 (d ≤ 12), C<sub>r</sub> = 1.0 (timber; note shown); F′<sub>b</sub> = 1350 psi; ratio **0.551**. V at d = 1654.3 lb, f<sub>v</sub> = 39.2 psi / 170 = 0.231. (6x14, d = 13.5: C<sub>F</sub> = (12/13.5)<sup>1/9</sup> = 0.9870.) Before: no results (F22 block).
3. **Southern Pine No.1 2x10 @ 16 in., 14 ft, D 10 / L 40 psf.** Table 4B 10 in.: F<sub>b</sub> 1050, F<sub>v</sub> 175, F<sub>c⊥</sub> 565, E 1.6M. w<sub>sw</sub> = 36 × 13.875/144 = 3.469; w = 13.333 + 3.469 + 53.333 = 70.14 plf; M = 70.14 × 14²/8 = 1718.4 ft-lb; f<sub>b</sub> = 1718.4 × 12/21.39 = 964.0 psi; F′<sub>b</sub> = 1050 × 1.0 (C<sub>F</sub>) × 1.15 (C<sub>r</sub>) = 1207.5 psi; ratio **0.798**. Before: no results.
4. **LVL 1-3/4 × 14 in., user-entered example values (not a product): F<sub>b</sub> 2600, F<sub>v</sub> 285, F<sub>c⊥</sub> 750, E 1.9M, E<sub>min</sub> 966k, n = 0.111, d<sub>ref</sub> = 12, C<sub>V</sub> ≤ 1.0, 42 pcf; 14 ft, tributary 8 ft, D 15 / L 40.** S = 57.167; w = 440 + 7.15 = 447.15 plf; M = 10,955 ft-lb; f<sub>b</sub> = 2299.6 psi; C<sub>V</sub> = (12/14)<sup>0.111</sup> = 0.9830; C<sub>L</sub> = 1.0; F′<sub>b</sub> = 2600 × 0.9830 = 2555.9 psi; ratio **0.900**; shear 159.7/285 = 0.560; bearing 3130/(1.75 × 3.5) = 511 psi / 750 = 0.681.
5. **LRFD, the fix-log joist (DF-L No.2 2x10 @ 16 in., 14 ft, D 10 / L 40 psf), L from occupancy.** 1.2D + 1.6L + 0.5Lr: w<sub>u</sub> = 1.2 × 16.61 + 1.6 × 53.33 = 105.26 plf; M<sub>u</sub> = 2579.0 ft-lb; f<sub>b</sub> = 1446.8 psi. λ = 0.8; F′<sub>b</sub> = 900 × λ 0.8 × C<sub>M</sub> 1 × C<sub>t</sub> 1 × C<sub>L</sub> 1 × C<sub>F</sub> 1.1 × C<sub>i</sub> 1 × C<sub>fu</sub> 1 × C<sub>r</sub> 1.15 × K<sub>F</sub> 2.54 × φ<sub>b</sub> 0.85 = 1966.4 psi; ratio **0.736** (ASD, same beam: 961.3/1138.5 = **0.844**). F′<sub>v</sub> = 180 × 0.8 × 2.88 × 0.75 = 311.0 psi (shear 0.228; ASD 0.262); F′<sub>c⊥</sub> = 625 × 1.67 × 0.90 = 939.4 psi (no λ; bearing 0.149, ASD 0.149); E′<sub>min</sub> = 580,000 × 1.76 × 0.85 = 867,680 psi. 1.4D (λ 0.6): F′<sub>b</sub> = 1474.8 psi, ratio 0.217. Deflection unchanged (service).

#### How verified

- `node --check` on all four inline scripts.
- **Engine parity (Node), the 20,417 Phase 1 cases** (fix-log check case, every built-in species × grade × size edgewise and flat, every load type, point loads at 10 positions, notches, RB > 50, uplift, wet / hot / incised, Lr, Cb, manual and custom species, timbers, Stud 2x8, SP SS, custom sections, error cases, wrong types, empty object, 20,000 random files):
  - pre-R1 React engine vs this engine (R1-a undone): **0 unexplained differences**; 3,429 cases that the old engine blocked with a "not built in" error now have results (SP SS / No.1, Table 4D timbers, flat timbers); 1,401 still blocked with a reworded timber message (no new error introduced: checked); 921 differ only in the newly entered SP F<sub>t</sub>/F<sub>c</sub>. Raw-state path: 0 unexplained (2,701 newly built-in, 1,313 reworded).
  - R1 (origin/main) engine vs this engine, deep comparison of every R1 result field on the same version-2 model: **0 unexplained differences** (3,429 newly built-in, 1,401 reworded). 3,000 random multi-span / cantilever models: 0 unexplained (561 newly built-in, 214 reworded).
  - R1-a effect (R2): 2,082 cases change with this engine (more than the 1,811 of R2 because newly built-in members can now show it), all with negative moment except `rand 108` (P2-1); none less conservative.
- **Hand checks:** the five above through the production engine (Node) and on the Validation tab in Chromium: **all 70 benchmarks match**.
- **Browser (headless Chromium, `file://`, KaTeX 0.16.11 and plotly-basic 2.35.2 served locally):** 11 models (default, glulam simple / 2-span wet with notch / SP LRFD with overhang and uplift / custom, 6x12, HF 6x14 flat, SP No.1, LVL, LRFD joist, blank SCL) × all 11 output tabs: built, no NaN / undefined, no KaTeX errors, no console errors. Interactions: material type select, laminations → depth, V3 SP combination snaps group and width, width select, custom glulam editor, SCL values, method → LRFD (version 3), Save file → Open file round trip (identical model and result), a version-2 file opens, a version-4 file is refused, print report (LRFD title, 10 sections), 400 px width without horizontal scroll: **32/32 pass**. The R1 interaction script still passes except two intended changes (SP Select Structural now has results; a legacy file now opens with the bottom edge "at supports only", R2).
- Screenshots of the new input and output pieces reviewed (scratchpad `timber_p2/shots/`).
- **Other copies of this code:** none (tool-specific).

#### Open items affected

- O2 (SP SS, No.1, Stud, F<sub>t</sub>/F<sub>c</sub>): SS, No.1 and F<sub>t</sub>/F<sub>c</sub> **added** (verify); **Stud still not built in** (P2-3).
- O3 (Table 4D, flat use of timbers): **added** for DF-L, HF, SP (verify); SPF not built in (P2-3).
- O11 (Stud 8 in. and wider), O12 (SP 4" thick 8"+ C<sub>F</sub> 1.1), O14 (C<sub>i</sub> on timbers): unchanged.

## 2026-10-10 — PR: claude/timber-p2-followups (PR #85: https://github.com/mlococo88/All-Structural/pull/85)

### R4. Engineer's decisions on P2-1, P2-2 and P2-7 (2026-10-10): round-off moments ignored; 6x8 / 8x8 to Table 1B; C<sub>r</sub> = 1.04 for SCL   [calc change] [P2-1: removes a false NG; P2-2: less conservative for 6x8 / 8x8; P2-7: less conservative for SCL in repetitive use]

- **Date / type:** 2026-10-10. Engineer's decisions of 2026-10-10 on open items P2-1, P2-2 and P2-7. Calculation changes; CLAUDE.md §4 callouts below. Only `Timber Beam Check.html` and this log change. CRLF kept. No storage key or saved-data format changed (files store the size by name, so files with 6x8 / 8x8 open with the new section; see P2-2).

#### P2-1. Region moments from floating-point round-off are zero

- **Where:** `tbcRun`, inside `const combos = (lrfd ? COMBOS_LRFD : COMBOS).map(c => {`, directly after the station loop that fills `reg` (anchor `else putM(x, mv, 0);`); constants after `const SCL_KINDS = {`.
- **Before:**
  ```js
            else putM(x, mv, 0);
        });
        // Design shear: max |V| between d from each support (NDS 3.4.3.1(a)); no x/d reduction of point loads
  ```
- **After:**
  ```js
            else putM(x, mv, 0);
        });
        // Engineer's decision P2-1 (2026-10-10, fix log R4): a region moment that is floating-point round-off
        // (|M| <= the larger of 1e-6 ft-lb and 1e-9 x the largest |M| of the combination) is zero: no top- or bottom-edge check.
        const Mtol = Math.max(M_TOL_ABS, M_TOL_REL * Mmax);
        reg.forEach(r => { if (r.Mp <= Mtol) { r.Mp = 0; r.xp = null; } if (r.Mn <= Mtol) { r.Mn = 0; r.xn = null; } });
        // Design shear: max |V| between d from each support (NDS 3.4.3.1(a)); no x/d reduction of point loads
  ```
  and after `const SCL_KINDS = { … };`:
  ```js
  // Round-off tolerance for region moments (fix log R4, P2-1): |M| <= max(M_TOL_ABS ft-lb, M_TOL_REL x largest |M| of the combination) is zero
  const M_TOL_ABS = 1e-6, M_TOL_REL = 1e-9;
  ```
- **Tolerance chosen:** |M| ≤ max(1e-6 ft-lb, 1e-9 × M<sub>max</sub>), M<sub>max</sub> = largest |M| anywhere on the member in that combination. The absolute 1e-6 ft-lb (f<sub>b</sub> ≈ 1e-5/S psi) covers combinations whose moments are all round-off; the relative term covers very large members. Round-off seen in the parity runs is about 1e-15 × M<sub>max</sub> (here 1.8e-12 ft-lb with M<sub>max</sub> ≈ 13,000 ft-lb), many orders below the tolerance; any real moment is many orders above it.
- **Effect:** a positive (top edge in compression) or negative (bottom edge in compression) moment region whose moment is round-off is treated as having no moment: M = 0, no location, ratio 0, no glulam C<sub>V</sub> for it, and no bottom-edge "R<sub>B</sub> > 50" failure (the anchor `if (s.bot.RB > 50 && combos.some(c => c.bend[i].Mn > 0))` is unchanged and now sees 0). The "Peak values" table shows "0 / —" instead of "0" at the support location. Formulas unchanged.
- **Governing provision:** NDS 2018 3.3.3.7 (R<sub>B</sub> ≤ 50) and 3.3.3 (C<sub>L</sub> of the compression edge). No code value changes.
- **Not changed (new open item P2-10):** the top-edge "R<sub>B</sub> > 50" failure (anchor `if (stabilityApplies && s.top.RB > 50) fails.push(`) does not depend on the moment at all (pre-R1 behaviour), so a span with no positive moment (e.g. a fixed-free cantilever under gravity load) is still flagged when its top-edge R<sub>B</sub> > 50. That is not a round-off case and was left alone.
- **Check case (parity case "rand 108", reproduced on the Validation tab):** DF-L SS 2x10 (1.5 × 9.25 in.), simple span 29.7 ft, spacing 12 in., D 11 / L 40 psf, self-weight, point loads 250 lb W at 10.22 ft, 1200 lb Lr at 8.52 ft, 3000 lb D at 25.57 ft, −400 lb L at 16.64 ft, 500 lb D at 23.17 ft; wet, 100–125 °F; bearing 1.5 in. with C<sub>b</sub>; top edge braced, bottom edge at supports only.
  - Bottom edge: l<sub>u</sub> = 356.4 in., l<sub>u</sub>/d = 38.5 > 14.3 with point loads → l<sub>e</sub> = 1.84 × 356.4 = 655.8 in.; R<sub>B</sub> = √(655.8 × 9.25/1.5²) = 51.92 > 50.
  - Statics: a simple span has M(L) = 0 exactly at the right support; the computed "−M" of every combination was 1.8e-12 to 1.5e-11 ft-lb, all at x = 29.7 ft (round-off of M(L) = R<sub>L</sub>L − wL²/2 − ΣP(L − a)). No other negative moment occurs.
  - Before: fails = ["Bottom edge (negative moment): slenderness RB = 51.9 exceeds 50 (NDS 3.3.3.7). Not permitted."] (NG), −M max = 1.5e-11 ft-lb.
  - After: no failure; −M = 0 in every combination. Headline unchanged (1144.5 %, deflection; this random case is grossly overstressed anyway). Every other result identical.

#### P2-2. 6x8 and 8x8 dressed sizes per NDS Supplement Table 1B

- **Where:** `const SIZES_DB = [`.
- **Before:**
  ```js
      { label: '6x8', b: 5.5, d: 7.25 }, { label: '8x8', b: 7.25, d: 7.25 },
  ```
- **After:**
  ```js
      // Engineer's decision P2-2 (2026-10-10, fix log R4): 6x8 and 8x8 dressed to NDS Supplement Table 1B (were 5.5 x 7.25 and 7.25 x 7.25)
      { label: '6x8', b: 5.5, d: 7.5 }, { label: '8x8', b: 7.5, d: 7.5 },
  ```
- **Whole list checked against the Table 1B convention** (dressed dry: 2"–4" nominal −½ in. (1.5, 3.5); widths 2"–6" −½ in.; widths 8" and over −¾ in. for dimension lumber (2x8 7.25, 2x10 9.25, 2x12 11.25); timbers 5" and larger −½ in. both ways): 2x4, 2x6, 2x8, 2x10, 2x12, 4x4, 4x6, 6x6 and all the R3 timbers (6x10 … 12x16) are consistent. Only 6x8 and 8x8 had the dimension-lumber −¾ in. rule applied to a timber. No other change.
- **Size class unchanged:** 6x8 d − b = 2.0 in. (was 1.75) → Posts and Timbers; 8x8 d − b = 0 → Posts and Timbers. Timber C<sub>F</sub> = 1.0 (d ≤ 12 in.). Both still ≥ 4.5 in. thick (Table 4D).
- **Governing provision:** NDS Supplement 2018 Table 1B (standard dressed sizes). Section properties A = bd, S = bd²/6, I = bd³/12 unchanged.
- **Saved data:** files store `material.size` = "6x8" / "8x8" by name, so every saved project with these sizes opens with the larger section and different results (no migration: the engineer's decision corrects the size; the old section can still be entered as Custom 5.5 × 7.25 or 7.25 × 7.25). **Less conservative** for bending, shear and deflection (larger section); **slightly more conservative for bearing** (the self-weight grows with A while the bearing width b of the 6x8 is unchanged; 8x8: b and self-weight both grow). In the parity runs the headline went down in 3,979 and up in 54 cases (all bearing-governed).
- **Check case 6x8** (Validation tab): DF-L No.1 6x8, simple span 12 ft, spacing 48 in. (trib. 4 ft), D 15 / L 40 psf, self-weight 34 pcf, top braced; Table 4D P&T No.1: F<sub>b</sub> 1200, F<sub>v</sub> 170, F<sub>c⊥</sub> 625, E 1.6M.

  | | Before (5.5 × 7.25) | After (5.5 × 7.5) |
  |---|---|---|
  | A (in²) | 39.875 | 41.25 |
  | S (in³) | 48.182 | 51.5625 |
  | I (in⁴) | 174.66 | 193.36 |
  | w (D + L) = 220 + 34A/144 (plf) | 229.41 | 229.74 |
  | M = wL²/8 (ft-lb) | 4129.5 | 4135.3 |
  | f<sub>b</sub> = 12M/S (psi) | 1028.5 | 962.4 |
  | bending f<sub>b</sub>/F′<sub>b</sub> (F′<sub>b</sub> = 1200) | **0.857** | **0.802** |
  | shear f<sub>v</sub>/F′<sub>v</sub> | 46.57/170 = 0.274 | 44.90/170 = 0.264 |
  | bearing | 0.114 | 0.115 |
  | LL defl. ratio (L/360) | 0.668 | 0.603 |
  | TL defl. ratio (L/240) | 0.735 | 0.665 |
  | Headline | 85.7 % bending | 80.2 % bending |

- **Check case 8x8** (Validation tab): DF-L No.1 8x8, 14 ft, same loads and spacing.

  | | Before (7.25 × 7.25) | After (7.5 × 7.5) |
  |---|---|---|
  | A (in²) | 52.5625 | 56.25 |
  | S (in³) | 63.513 | 70.3125 |
  | I (in⁴) | 230.23 | 263.67 |
  | w (plf) | 232.41 | 233.28 |
  | M (ft-lb) | 5694.1 | 5715.4 |
  | f<sub>b</sub> (psi) | 1075.8 | 975.4 |
  | bending ratio | **0.897** | **0.813** |
  | shear | 0.250 | 0.233 |
  | bearing | 0.103 | 0.100 |
  | LL defl. ratio | 0.805 | 0.703 |
  | TL defl. ratio | 0.900 | 0.790 |
  | Headline | 90.0 % deflection | 81.3 % bending |

#### P2-7. Repetitive member factor C<sub>r</sub> = 1.04 for SCL

- **Where:** `tbcRun`, anchor `const Cr = (dz.repetitive && cat === 'dim' && spacing <= 24) ? 1.15 : 1.0;`; constant after `const SCL_KINDS = {`.
- **Before:**
  ```js
      const Cr = (dz.repetitive && cat === 'dim' && spacing <= 24) ? 1.15 : 1.0;
      if (dz.repetitive && cat !== 'dim') notes.push('Cr applies to dimension lumber only (NDS 4.3.9); Cr = 1.0 used.');
      if (dz.repetitive && cat === 'dim' && spacing > 24) notes.push('Cr requires spacing ≤ 24 in. (NDS 4.3.9); Cr = 1.0 used.');
  ```
- **After:**
  ```js
      // Repetitive member factor: dimension lumber 1.15 (NDS 4.3.9); SCL 1.04 (NDS 8.3.7; engineer's decision P2-7, 2026-10-10, fix log R4)
      const Cr = (dz.repetitive && cat === 'dim' && spacing <= 24) ? 1.15 : (dz.repetitive && cat === 'scl' && spacing <= 24) ? SCL_CR : 1.0;
      if (dz.repetitive && cat !== 'dim' && cat !== 'scl') notes.push('Cr applies to dimension lumber only (NDS 4.3.9); Cr = 1.0 used.');
      if (dz.repetitive && cat === 'dim' && spacing > 24) notes.push('Cr requires spacing ≤ 24 in. (NDS 4.3.9); Cr = 1.0 used.');
      if (dz.repetitive && cat === 'scl' && spacing > 24) notes.push('Cr requires spacing ≤ 24 in. (NDS 8.3.7); Cr = 1.0 used.');
  ```
  and `const SCL_CR = 1.04;` (comment: NDS 2018 8.3.7, Table 8.3.1, as recalled: verify).
- **Conditions** (same input and logic as dimension lumber): the existing "Repetitive member" tick box (three or more members, spacing ≤ 24 in., load-distributing element) and spacing s ≤ 24 in. Applies to F<sub>b</sub> only (enters F<sub>b</sub>*, ASD and LRFD). **Not** glulam or timbers (note text unchanged for them). The SCL calc sheets already listed C<sub>r</sub>; their reference now reads "NDS 8.3.7 verify" (was "not applied to SCL, open item").
- **Governing provision:** NDS 2018 8.3.7 and Table 8.3.1 (SCL adjustment factors), as recalled; **verify** against the printed standard (Reference Values tab row "C<sub>r</sub>, SCL" carries the verify badge).
- **Less conservative** for SCL beams with Repetitive member ticked and s ≤ 24 in. (Repetitive member is ticked in a new project by default, so an SCL project with s ≤ 24 in. gets C<sub>r</sub> = 1.04 unless the box is cleared).
- **Check case** (Validation tab): the R3 LVL (1-3/4 × 14 in., user-entered example values F<sub>b</sub> 2600, n = 0.111, d<sub>ref</sub> 12, 42 pcf, 14 ft span) placed in a repetitive configuration with the same line load as R3: spacing 24 in. (trib. 2 ft), D 60 / L 160 psf → w = 2 × 220 + 42 × 24.5/144 = 447.15 plf (R3: 8 × 55 + 7.15). M = 447.15 × 14²/8 = 10,955 ft-lb; S = 1.75 × 14²/6 = 57.167 in³; f<sub>b</sub> = 10,955 × 12/57.167 = 2299.6 psi; C<sub>V</sub> = (12/14)<sup>0.111</sup> = 0.98303; C<sub>L</sub> = 1.0.
  - Before: F′<sub>b</sub> = 2600 × 1.0 × min(1.0, 0.98303) × C<sub>r</sub> 1.0 = 2555.9 psi; ratio **0.900** (= R3).
  - After: F′<sub>b</sub> = 2600 × 1.0 × 0.98303 × C<sub>r</sub> 1.04 = 2658.1 psi; ratio 2299.6/2658.1 = **0.865**. Shear 0.560, bearing 0.681, deflection unchanged. Headline 90.0 % → 86.5 % (bending).
  - Same beam, LRFD (1.2D + 1.6L, λ 0.8): F′<sub>b</sub> = 2600 × 0.8 × 0.98303 × 2.54 × 0.85 × C<sub>r</sub>: 4414.5 → 4591.1 psi; ratio 0.774 → 0.744 (headline stays 82.9 %, deflection).
  - R3 check as published (spacing 96 in.): unchanged, 0.900; with Repetitive member ticked the note now reads "Cr requires spacing ≤ 24 in. (NDS 8.3.7); Cr = 1.0 used." (was "Cr applies to dimension lumber only (NDS 4.3.9) …").

#### Text / UI changes (no calculation)

Factors tab hint of the Repetitive member box ("Dimension lumber C<sub>r</sub> = 1.15 (NDS 4.3.9); SCL C<sub>r</sub> = 1.04 (NDS 8.3.7). Not timbers or glulam."); SCL hint on the Factors tab; Design Values C<sub>r</sub> row (status "repetitive, s ≤ 24 in." when C<sub>r</sub> > 1; reference NDS 8.3.7 for SCL); bending "where" row for SCL; Reference Values: SCL note, new row "C<sub>r</sub>, SCL — 1.04 on F<sub>b</sub> … NDS 2018 8.3.7, Table 8.3.1" (verify), dressed-sizes row text; Method & Manual: SCL item and the Files item (6x8 / 8x8 files change results); Validation: 17 new benchmarks (the four checks above), hint mentions R4.

#### How verified

- `node --check` on all four inline scripts.
- **Engine parity (Node, scratchpad `followups/timber-p2-followups/parity4.js`):** origin/main engine vs this engine, deep comparison of every result field, plus this engine with each change undone by text substitution (N0 = all three undone; N1/N2/N7 = only P2-1 / P2-2 / P2-7 active). Model migration (`tbcMigrate`) identical in every case.
  - **20,417 Phase 1 / Phase 2 cases** (old file formats, every species × grade × size, 20,000 random files): N0 vs main **0 differences**. P2-1 alone changes **7,080** cases, **all of the round-off kind**: in every one main had a region moment 0 < |M| ≤ tolerance (mostly M(L) at the right end support of a simple span), and only the region fields (`bend[].Mp/xp/Mn/xn/fbp/fbn/rp/rn/zt/zb/CVt/CVb`) and the fail list differ; **no bending, shear or bearing ratio, F′<sub>b</sub>, headline or governing check changes**; **1** case loses a bottom-edge "R<sub>B</sub> > 50" NG (`rand 108`, the case that raised P2-1). P2-2 alone changes **2,427** cases, all with size 6x8 or 8x8. P2-7 alone changes **0** (no SCL in this set). All three together: 8,512 changed, **0 unexplained**.
  - **20,000 random Phase 2 models** (all distinct; sawn incl. 6x8 / 8x8 / timbers, glulam, SCL (LVL / PSL / LSL, C<sub>V</sub> limit 1.0 / 1.15), ASD / LRFD, 1–3 spans, fixed / free ends, 0–5 point loads, uplift, all lateral-support settings, spacing 12–96 in., Repetitive member random): N0 vs main **0 differences**. P2-1 alone: **4,459** changed, all of the round-off kind, ratios and headline unchanged in all; **14** lose a bottom-edge "R<sub>B</sub> > 50" NG that came only from a round-off moment. P2-2 alone: **3,262**, all 6x8 / 8x8. P2-7 alone: **2,539**, all SCL with Repetitive member and s ≤ 24 in.; only C<sub>r</sub>, F<sub>b</sub>*, F′<sub>b</sub>, C<sub>L</sub> (through F<sub>b</sub>*), bending ratios, governing bending and headline fields differ; **no ratio increases**. All three: 8,915 changed, **0 unexplained**.
  - Headline (P2-2, cases with results): lower in 3,979, higher in 54 (bearing governs; self-weight).
- **Hand checks:** all 87 Validation benchmarks match (70 earlier + 17 new) in Chromium.
- **Browser (headless Chromium, `file://`, KaTeX / plotly served locally), main vs branch, every output tab's text, the governing strip and the saved model:** default, glulam (simple, 2-span wet notched, SP LRFD with overhang and uplift), 6x12, SP No.1, LRFD joist: **identical**. R3 LVL (s = 96 in.): identical results and saved data; only the bending "where" row text (C<sub>r</sub> reference). Changed as intended: LVL repetitive ASD (90.0 → 86.5 %) and LRFD (ratio 0.774 → 0.744), 6x8 (85.7 → 80.2 %), 8x8 (90.0 % defl. → 81.3 % bending), rand 108 (bottom-edge NG removed). No console errors, no NaN / undefined, no KaTeX errors. Screenshots reviewed (scratchpad `followups/timber-p2-followups/shots/`).
- **Other copies of this code:** none (tool-specific).

## 2026-10-10 — PR: claude/timber-open-items (PR #93: https://github.com/mlococo88/All-Structural/pull/93)

### R5. Engineer's decisions on all pending open items (2026-10-10): top-edge R<sub>B</sub> > 50 only where the top edge is in compression (P2-10); Project / Checked by / Date shared (R1-g); the rest closed as built   [calc change] [P2-10: removes a false NG only; no ratio changes] [R1-g: hand-off fields added]

- **Date / type:** 2026-10-10. Engineer's instruction of 2026-10-10: "fix all pending items with your recommended fix". P2-10 and R1-g are changed (below); R1-b, R1-e, P2-4, P2-5, P2-6, P2-8, P2-9 are closed with no code change (decisions recorded in the open-item list); R1-f and P2-3 stay open because they need the printed NDS / Supplement. Only `Timber Beam Check.html` and this log change; HANDOFF.md is not changed (§4.1 already lists the shared fields and says each tool maps them onto its own title block; no tool-specific line for this tool exists there). CRLF kept. No storage key or saved-data format changed.

#### P2-10. Top-edge "R<sub>B</sub> > 50" failure only where positive moment occurs   [calc change: code-limit check] [less conservative only by removing an NG on a span whose top edge is never in compression]

- **Where:** `tbcRun`, (1) the beam-stability block, anchor `stab.forEach((s, i) => {` directly after `return { top, bot, cant: types[i] === 'free' || types[i + 1] === 'free' };` (≈ line 866); (2) directly after the bottom-edge slenderness block, anchor `edge (negative moment): slenderness RB = ` (≈ line 1041).
- **Before (1):**
  ```js
      stab.forEach((s, i) => {
          if (stabilityApplies && s.top.RB > 50) fails.push(nS === 1 ? `Slenderness RB = ${s.top.RB.toFixed(1)} exceeds 50 (NDS 3.3.3.7). Not permitted.` : `Span ${i + 1}: slenderness RB = ${s.top.RB.toFixed(1)} exceeds 50 (NDS 3.3.3.7). Not permitted.`);
      });
  ```
- **After (1):**
  ```js
      const topRBFail = [];   // top-edge "RB > 50" failures; kept below only for spans where positive moment occurs (P2-10, fix log R5)
      stab.forEach((s, i) => {
          if (stabilityApplies && s.top.RB > 50) { const msg = nS === 1 ? `Slenderness RB = ${s.top.RB.toFixed(1)} exceeds 50 (NDS 3.3.3.7). Not permitted.` : `Span ${i + 1}: slenderness RB = ${s.top.RB.toFixed(1)} exceeds 50 (NDS 3.3.3.7). Not permitted.`; fails.push(msg); topRBFail.push({ i, msg }); }
      });
  ```
- **Before (2):** (nothing after the bottom-edge block)
  ```js
      if (latBot !== 'same' && stabBot) stab.forEach((s, i) => {
          if (s.bot.RB > 50 && combos.some(c => c.bend[i].Mn > 0)) fails.push(`${nS > 1 ? `Span ${i + 1}, bottom` : 'Bottom'} edge (negative moment): slenderness RB = ${s.bot.RB.toFixed(1)} exceeds 50 (NDS 3.3.3.7). Not permitted.`);
      });
  ```
- **After (2):** the same block, followed by
  ```js
      // Engineer's decision P2-10 (2026-10-10, fix log R5): the top-edge "RB > 50" failure stands only for a span where positive
      // moment (top edge in compression) occurs in some combination, as for the bottom edge above. Region moments are already
      // round-off filtered (P2-1: |M| <= max(1e-6 ft-lb, 1e-9 x Mmax) is 0). "Same as top edge": the bottom edge has the same RB and
      // no failure of its own, so the failure also stands where negative moment occurs.
      topRBFail.forEach(t => { if (!combos.some(c => c.bend[t.i].Mp > 0 || (latBot === 'same' && c.bend[t.i].Mn > 0))) fails.splice(fails.indexOf(t.msg), 1); });
  ```
- **Logic (mirrors the bottom edge exactly):** the failure for span *i* stands when some combination has `bend[i].Mp > 0`. `Mp` is the region moment after the P2-1 / R4 round-off filter (|M| ≤ max(1e-6 ft-lb, 1e-9 × M<sub>max</sub>) is set to 0 in `tbcRun`, anchor `const Mtol = Math.max(M_TOL_ABS, M_TOL_REL * Mmax);`), so the tolerance is the same one the bottom edge uses; no second tolerance was introduced. The message is still pushed at its old place and removed afterwards, so the order of the remaining failures is unchanged (e.g. the end-notch failure stays after it), and an input error that stops the run before the moments are known (negative / too-deep notch) returns the same `fails` list as before.
- **"Same as top edge" (`latBot = 'same'`, files of the earlier tool version that keep it):** in that mode the bottom edge uses the top-edge R<sub>B</sub> and has no failure of its own (the bottom-edge block is skipped), and the top-edge message is the only R<sub>B</sub> > 50 failure for either edge. Removing it for a cantilever would have dropped the check of the compression (bottom) edge, so in this mode the failure also stands where negative moment occurs. The failure is removed only when neither edge is ever in compression in that span.
- **C<sub>L</sub> / bending of the top edge (checked, no change needed):** C<sub>L</sub> of the top edge (`CLt`) is computed for every span but enters only `Fbp_t`, which divides `fbp = Mp × 12/S`; with Mp = 0 the top-edge ratio `rp` is 0, so the top edge never governs a span or combination with no positive moment (the governing region is the largest of `rp` / `rn`). The top-edge C<sub>L</sub> calc sheet is shown only when the governing region is +M. So C<sub>L</sub> and the bending check of the top edge are already applied only where the top edge is in compression. Display only: the "Bending by span and sign" table still lists C<sub>L</sub> and F′<sub>b</sub> for the "+M (top)" row with M = 0 and ratio 0.000, and the stability table still lists the top-edge R<sub>B</sub> (no NG mark there). Unchanged.
- **Governing provision:** NDS 2018 3.3.3 (beam stability factor C<sub>L</sub>): l<sub>u</sub> is the distance between points of lateral support of the **compression** edge (3.3.3.4–3.3.3.5 as recalled) and 3.3.3.7 limits R<sub>B</sub> = √(l<sub>e</sub>d/b²) ≤ 50 for that unbraced length; Table 3.3.3. Wording as recalled: **verify** against the printed NDS 2018. No formula, factor or limit value changes; only the edge to which the limit is applied.
- **Effect:** fewer NG results; the only cases affected are spans that are never in positive moment with the top edge braced at supports only and top-edge R<sub>B</sub> > 50: cantilevers under gravity load (fixed-free, or an overhang span), and spans in net uplift in every combination. Every stress ratio, F′<sub>b</sub>, C<sub>L</sub>, the headline and the governing check are unchanged; the summary changes from "Code limit violated (NG)" to the governing check when no other failure remains.
- **Check case (Validation tab, "Fixed-free cantilever, no positive moment"):** LVL 1-3/4 × 24 in. (the user-entered example LVL values of R3 / R4: F<sub>b</sub> 2600, F<sub>v</sub> 285, F<sub>c⊥</sub> 750, E 1.9M, E<sub>min</sub> 966,000 psi, n = 0.111, d<sub>ref</sub> 12 in., C<sub>V</sub> limit 1.0, 42 pcf); 16 ft cantilever, fixed at A (bearing 5.5 in.), free at B; spacing 24 in. (trib. 2 ft); D 10 / L 40 psf, self-weight; ASD, dry, normal temperature, not repetitive; top edge "at supports only" (l<sub>u</sub> = span), bottom edge "at supports only" with l<sub>u</sub> = 4 ft (braces at 4 ft).
  - Section: A = 42 in², S = 1.75 × 24²/6 = 168 in³, I = 2016 in⁴. Self-weight 42 × 42/144 = 12.25 plf; w (D) = 2 × 10 + 12.25 = 32.25 plf; w (D + L) = 32.25 + 2 × 40 = 112.25 plf.
  - Moments: cantilever under downward load: M(x) = −w(16 − x)²/2 ≤ 0 everywhere, every combination (W = 0, no point loads). **+M = 0 in every combination** (top edge in tension); −M at the fixed end = 112.25 × 16²/2 = **14,368 ft-lb** (D + L).
  - Top edge: l<sub>u</sub> = 192 in., l<sub>u</sub>/d = 8.0 → footnote 1 general rule 7 ≤ l<sub>u</sub>/d ≤ 14.3: l<sub>e</sub> = 1.63 × 192 + 3 × 24 = 384.96 in.; R<sub>B</sub> = √(384.96 × 24/1.75²) = **54.93 > 50**.
  - Bottom edge: l<sub>u</sub> = 48 in., l<sub>u</sub>/d = 2.0 < 7: l<sub>e</sub> = 2.06 × 48 = 98.88 in.; R<sub>B</sub> = √(98.88 × 24/1.75²) = 27.84 ≤ 50; F<sub>bE</sub> = 1.20 × 966,000/27.84² = 1495.9 psi; F<sub>b</sub>* = 2600 psi (C<sub>D</sub> 1.0); F<sub>bE</sub>/F<sub>b</sub>* = 0.5754; C<sub>L</sub> = 1.5754/1.9 − √((1.5754/1.9)² − 0.5754/0.95) = 0.8291 − 0.2861 = **0.5431**.
  - C<sub>V</sub> = (12/24)<sup>0.111</sup> = 0.9259 > C<sub>L</sub>, so F′<sub>b</sub> = 2600 × min(C<sub>L</sub>, C<sub>V</sub>) = 2600 × 0.5431 = **1412.0 psi**; f<sub>b</sub> = 14,368 × 12/168 = **1026.3 psi**; ratio **0.727** (bottom edge, D + L) governs. Shear 0.197 (V at d = 1796 − 112.25 × 2 = 1571.5 lb, f<sub>v</sub> = 56.1 psi), bearing at A 0.249 (1796/(1.75 × 5.5) = 186.6 psi), deflection 0.297 (total, tip, L = 2 × 16 ft).
  - **Before:** fails = ["Slenderness RB = 54.9 exceeds 50 (NDS 3.3.3.7). Not permitted."] → summary "Code limit violated (NG) · 72.7 %".
  - **After:** no failure → summary "Bending Moment · 72.7 %" (**OK**, bottom-edge bending governs). Every number above identical before and after.
  - Same model with the bottom edge "Same as top edge" (earlier-version mode): NG before and after (the bottom edge then has R<sub>B</sub> = 54.93 > 50 and is in compression).

#### R1-g. Shared project info: Project, Checked by and Date   [hand-off: fields added] [no result change]

- **Where:** anchor `var TBC_PROJ_MAP=[` (≈ line 341).
- **Before:**
  ```js
  var TBC_PROJ_MAP=[{shared:'client',key:'client',label:'Client'},
                    {shared:'jobNo',key:'job',label:'Job #'},
                    {shared:'preparedBy',key:'designer',label:'Designer'}];
  ```
- **After:**
  ```js
  /* Engineer's decision R1-g (2026-10-10, fix log R5): Project, Checked by and Date added (HANDOFF.md §4.1 field names). */
  var TBC_PROJ_MAP=[{shared:'projectName',key:'name',label:'Project'},
                    {shared:'client',key:'client',label:'Client'},
                    {shared:'jobNo',key:'job',label:'Job #'},
                    {shared:'preparedBy',key:'designer',label:'Designer'},
                    {shared:'checkedBy',key:'checker',label:'Checked by'},
                    {shared:'date',key:'date',label:'Date'}];
  ```
- **Field names:** the HANDOFF.md §4.1 `projectMeta` fields `projectName`, `checkedBy`, `date` (the names Steel Beam Design, Gusset Plate Rating, Section Property Calculator, Concrete Anchor and Pile Designer use). The existing Client / Job # / Designer mappings are kept. Member / mark and Notes are not shared (no matching field).
- **Behaviour:** "Share project info" now writes all six fields (and the envelope `project.name` = Project, so the other tools' "from …" line shows the project name); "Use shared project info" fills them (the existing rules: a blank shared value never blanks a field; the confirm dialog lists every overwrite). The date is a free-text field in this tool (as in Steel Beam), so any shared date text is accepted.
- **Saved data:** none changed. `M.project` keeps the keys `name, member, client, job, designer, checker, date, notes`; the `bridgeSuite.v1.projectMeta` payload shape is the HANDOFF.md §4.1 shape (the three fields were already in it, written blank by this tool before).
- **Method & Manual** text updated (Saved data: shared fields).

#### Closed with no code change (engineer's decisions 2026-10-10)

R1-b (footnote 1 general rule for l<sub>e</sub> of continuous beams and cantilevers kept), R1-e (C<sub>b</sub> ticked by default at interior supports kept), P2-4 (C<sub>M</sub> on SP timber F<sub>c⊥</sub> when wet kept, conservative), P2-5 (Table 4D flat-use factors kept as built, values still marked "verify"), P2-6 (a)–(f) (glulam choices kept as built), P2-8 (LRFD λ options kept: no impact, 0.5L exception not used), P2-9 (tension-face F<sub>c⊥x</sub> for glulam bearing kept). See the open-item list.

#### Still open (need the printed NDS 2018 / Supplement)

R1-f (equation numbers) and P2-3 (values not built in): reworded in the open-item list.

#### Text / UI changes (no calculation)

Method & Manual: Bending item ("R<sub>B</sub> ≤ 50 is enforced … for each edge in a span where that edge is in compression in some combination"); Saved data item (shared fields). Validation: 9 new benchmarks (the P2-10 check case), hint mentions R5.

#### How verified

- `node --check` on all inline scripts.
- **Engine parity (Node, scratchpad `followups/timber-open-items/parity5.js`):** origin/main engine vs this engine, deep comparison of every result field (`tbcRun` output incl. fails, notes, advisories, every combination, stability and deflection field), plus this engine with the P2-10 line removed by text substitution (must equal main). Model migration (`tbcMigrate`) identical in every case. Every difference is classified: only `fails` may differ; the remaining failures must be main's minus the removed ones in the same order; each removed message must be a top-edge "RB > 50" message (single-span or "Span k:" form) for a span with R<sub>B</sub> > 50, top edge at supports only, no positive moment in any combination and (for "same as top edge") no negative moment either; no failure may be added.
  - **20,417 Phase 1 / Phase 2 cases** (old file formats, every species × grade × size, 20,000 random files): P2-10 undone vs main **0 differences**; this engine vs main: **0 cases change** (all are single spans on two supports; every one has positive moment in some combination).
  - **20,000 random Phase 2 models** (the R4 generator and seed: sawn / glulam / SCL, ASD / LRFD, 1–3 spans, fixed / free ends, point loads, uplift, all bracing settings): P2-10 undone vs main **0 differences**; this engine vs main: **11 change**, 13 top-edge messages removed, **all 11 of the expected kind and nothing else differs** (11 with a free end, 8 multi-span, 5 with uplift); all 11 stay NG for other reasons (these random members are grossly overstressed, headline 215–18,143 %).
  - **5,000 targeted models** (fixed-free / free-fixed cantilevers, overhangs, 2-span + overhang; slender deep sections: 1.5 in. sawn to 16 in., glulam 3-1/8 in., SCL 1-3/4 × 16–24 in.; top edge at supports only; light loads): P2-10 undone vs main **0 differences**; this engine vs main: **137 change**, 137 messages removed, **all of the expected kind and nothing else differs** (all 137 single-span cantilevers); **64 go from NG to OK** (e.g. a fixed-free cantilever with top R<sub>B</sub> 51.6–59.5 and headline 20–79 %), 73 stay NG for other reasons.
  - Classification run on every changed case: only `fails` differs (no ratio, F′<sub>b</sub>, C<sub>L</sub>, headline, governing, note or advisory changes); the remaining failures are main's in the same order; no failure is added; no case with "same as top edge" and negative moment changes.
- **Hand check:** the cantilever above reproduced on the Validation tab; all **96** Validation benchmarks match (87 earlier + 9 new) in Chromium.
- **Browser (headless Chromium, `file://`, KaTeX / plotly served locally), main vs branch, every output tab's text, the governing strip and the saved model:** default, glulam, glulam 2-span wet notched, SP glulam LRFD with overhang and uplift (top edge at supports), 6x12, SP No.1, R3 LVL, LRFD joist, 6x8, rand 108, a slender simple span (top R<sub>B</sub> > 50, still NG), the check-case cantilever with "Same as top edge" (still NG): **identical** in all 11 compared views (every output tab except Validation and Method & Manual, whose text changes by design, plus the governing strip) and the saved model. Check-case cantilever: saved data and every result view identical; only the Summary and the governing strip change ("Code limit violated (NG) · 72.7 %" with the R<sub>B</sub> message → "Bending Moment · 72.7 %", OK). Validation tab: all 96 match. No console errors or warnings, no NaN / undefined, no KaTeX errors. Screenshots: scratchpad `followups/timber-open-items/shots/`.
- **Project-info round trip (same `file://` origin in one Chromium context):** Timber title block filled (Project, Member, Client, Job #, Designer, Checked by, Date) → "Share project info" → `bridgeSuite.v1.projectMeta.fields` = projectName / client / jobNo / preparedBy / checkedBy / date with the typed values (bridgeId, location blank; producer "Timber Beam Check") → Steel Beam "Use shared project info" fills its Project name, Prepared by, Checked by and Date with them. Reverse: Steel Beam values typed and shared → Timber "Use shared project info" fills Project, Designer, Checked by and Date; Client, Job # and Member keep their values (Steel shares them blank). Project object keys unchanged. No console errors or warnings on any of the three pages.
- **Other copies of this code:** none (tool-specific). The `ProjMetaUI` helper (shared with other tools) is unchanged.

## 2026-10-12 — PR: claude/sweep-timber (PR #150: https://github.com/mlococo88/All-Structural/pull/150)

### S1. Open-item sweep: every open item of this tool (O4–O8, O11–O14, R1-f, R1-i, P2-3)   [calc change: O4 shear, MORE conservative by default] [notes / advisories / text only for the rest]

- **Date / type:** 2026-10-12. Engineer's instruction of 2026-10-12: "continue making updates and fixes until it's completed. Use your best judgment ... If there is something that absolutely needs my input then note it." Only `Timber Beam Check.html` and this log change. CRLF kept. No storage key changed; one new optional saved field (`design.shearXd`, below).
- **Status of the O-items before this sweep:** O4–O8 and O11–O14 had no R4 / R5 annotation. R5 closed only R1-b, R1-e and P2-4 to P2-9 by name ("the rest closed as built" in the R5 heading refers to those), so they were still open. Each is settled below.

| Item | Result |
|---|---|
| O4 | **Fixed (calc).** Re-checked: the item was mis-described. The tool did not "not reduce" point loads within d; it left them out of the design shear altogether (unconservative). Now included at full value (default) or times x/d (new option). See S1-a. |
| O5 | Closed, no change: the footnote 1 general rule is used with point loads; conservative; documented (Method & Manual, Bending; Design Values). |
| O6 | Closed, no change: the tool follows NDS 2018 Table 3.3.3 (see S1-b). Printed-table check stays with R1-f. |
| O7 | **Needs engineer** (no code change): see "Needs engineer" below. |
| O8 | Closed as a documented limitation: the notch input hint now says one depth at both ends and that interior and compression-face notches are not checked; Method & Manual limitation reworded. |
| O11 | **Needs engineer** (values): with P2-3. |
| O12 | Closed with the conservative default: C<sub>F</sub> = 1.1 not applied; a note now appears on the Summary when the case arises (S1-c). |
| O13 | **Needs engineer** (cross-tool X-C8): ASCE 7-16 kept. |
| O14 | Closed with the conservative default: C<sub>i</sub> stays applied to timbers when ticked; a note now appears (S1-c). |
| R1-f | **Needs engineer** (printed NDS 2018). |
| R1-i | Closed: an advisory is now shown whenever a support is fixed (S1-c). |
| P2-3 | **Needs engineer** (values). |

#### S1-a. O4: point loads within d of a support in the design shear   [calc change] [MORE conservative by default; the new x/d option lowers V again, never below the region value]

- **Where:** `tbcRun`, per-combination block. Anchors: `const shearOf = (bmS, PS, bmR) =>` (new) and `const dft = dep / 12;` (the `xdFac` helper follows it). Also `tbcDefaultModel` (`shearXd: false`), `tbcFromLegacy` (`shearXd: false`), `tbcSanitize` (`shearXd: bo(dz.shearXd, false)`), the result object (`shearXd`), and each combination object (`vZone, Pv, xdUsed`).
- **Problem:** the design shear V was the largest |V| in the region from d off each support to d off the next support. That applies NDS 3.4.3.1(a) (uniform load within d may be ignored) correctly, but a concentrated load *inside* the zone within d of a support is on the support side of the section at d, so it never entered V (its only effect on the region was a small opposite-signed P·a/L). NDS 3.4.3.1(b) only permits such a load to be **multiplied by x/d**, not ignored. Fix log F9 / O4 described this as "not reduced (conservative)"; it was in fact unconservative, by up to the whole point load. The original (pre-F9) code did the same (`if (d_ft > pl.loc) V_crit -= pl.mag`).
- **Governing provision:** NDS 2018 3.4.3.1(a) and (b) (verify wording against the printed NDS: (b) "concentrated loads within a distance d from supports shall be permitted to be multiplied by x/d", x = distance from the beam support face to the load).
- **Before:**
  ```js
        // Design shear: max |V| between d from each support (NDS 3.4.3.1(a)); no x/d reduction of point loads
        let Vd = 0, xV = 0;
        shearRegion.forEach(x => { const v = Math.max(Math.abs(bm.V(x, false)), Math.abs(bm.V(x, true))); if (v > Vd) { Vd = v; xV = x; } });
  ```
- **After:**
  ```js
    const dft = dep / 12;
    // NDS 3.4.3.1(b) option (fix log O4): point loads within d of a support multiplied by x/d for the design shear only;
    // x = distance from the support point (node). Off (default): point loads within d count at full value.
    const shearXd = !!dz.shearXd;
    const supXs = xN.filter((_, j) => types[j] !== 'free');
    const xdFac = (loc) => { const x = Math.min(...supXs.map(s => Math.abs(loc - s))); return x < dft ? x / dft : 1; };
  ...
        // Design shear: max |V| between d from each support (NDS 3.4.3.1(a): uniform load within d ignored). Fix log O4: a point
        // load within d of a support adds to the shear at that support (the region alone left it out) at full value.
        const shearOf = (bmS, PS, bmR) => {   // bmS / PS: model and loads at the supports; bmR: an extra model for the region (envelope)
            let Vd = 0, xV = 0, vZone = null;
            shearRegion.forEach(x => { [bmS, bmR].forEach(q => { if (!q) return; const v = Math.max(Math.abs(q.V(x, false)), Math.abs(q.V(x, true))); if (v > Vd) { Vd = v; xV = x; } }); });
            Ls.forEach((Li, i) => {
                const lo = xN[i] + (types[i] !== 'free' ? dft : 0), hi = xN[i + 1] - (types[i + 1] !== 'free' ? dft : 0);
                if (simple ? !(L > 2 * dft) : lo > hi) return;   // short span: the whole span is in the shear region already
                [[i, 1], [i + 1, -1]].forEach(([j, dir]) => {
                    if (types[j] === 'free') return;
                    const s0 = xN[j];
                    if (!PS.some(p => p.mag !== 0 && dir * (p.loc - s0) > 0 && dir * (p.loc - s0) < dft)) return;   // no point load inside this zone
                    // shear at the support with the uniform load within d ignored = V at d + the point loads within d
                    const v = Math.abs(dir > 0 ? bmS.V(s0, true) - w * dft : bmS.V(s0, false) + w * dft);
                    if (v > Vd) { Vd = v; xV = s0; vZone = j; }
                });
            });
            return { Vd, xV, vZone };
        };
        let { Vd, xV, vZone } = shearOf(bm, P, null);
        // NDS 3.4.3.1(b) option: downward point loads within d of a support times x/d. The reduced model gives the shear at the
        // supports; the region takes the larger of the full and reduced models (a reduced load must not lower the shear
        // elsewhere, e.g. a load on an overhang); the result is used only when it is lower than without the reduction.
        const Pv = shearXd ? P.map(p => { const k = xdFac(p.loc); return (k < 1 && p.mag > 0) ? { mag: p.mag * k, loc: p.loc } : p; }) : P;
        let xdUsed = false;
        if (Pv.some((p, k) => p !== P[k])) {
            const sx = shearOf(simple ? beam(w, Pv) : beamG(w, Pv), Pv, bm);
            if (sx.Vd < Vd) { ({ Vd, xV, vZone } = sx); xdUsed = true; }
        }
  ```
  and `Vd, xV, Rmax,` → `Vd, xV, vZone, Pv, xdUsed, Rmax,` in the combination object.
- **Method:** where a non-zero point load lies strictly inside the zone within d of a support (not at the support itself, which goes straight into the reaction), the shear at that support is evaluated with the uniform load in the zone ignored: V<sub>s</sub> = V(s<sup>+</sup>) − w·d on the span side to the right of the support, V(s<sup>−</sup>) + w·d to the left (identical to "V at d plus the point loads in the zone"). The design shear is the larger of this and the region maximum. Cases with no point load inside a zone are computed exactly as before (no round-off change: the support value is not evaluated at all).
- **Option (new input, Loads tab, under the point loads):** "Reduce point loads within d of a support by x/d (shear, NDS 3.4.3.1(b))", **default unticked** (the code-compliant and conservative choice: the reduction is a permission, and it needs a beam in full bearing on one face with the loads on the opposite face, which the tool cannot know). When ticked, downward point loads within d of a support are multiplied by x/d for the design shear only; x is measured from the support point (node), which gives a larger x/d than the support face (conservative). Upward point loads are not reduced. Reactions, bearing, notch shear (full reaction, unchanged), moments, deflections and the plotted shear diagram use the full loads. The region is enveloped with the full-load model, and the reduced result is used only if it is lower than the unreduced one.
- **Saved data (§5):** new optional field `design.shearXd` (boolean). Files without it (every earlier file, all versions, and pre-R1 flat files) open with `false`: results as the default above. Saved-data version numbers unchanged (2, or 3 with glulam / SCL / LRFD). No storage key added or changed.
- **Check case (hand-checkable; also on the Validation tab as 6 benchmarks):** the fix-log joist (DF-L No.2 2x10 @ 16 in., simple span 14 ft, D 10 / L 40 psf, self-weight on: w = 50 × 16/12 + 34 × 13.875/144 = 66.667 + 3.276 = 69.943 plf) plus a 1000 lb D point load at x = 0.5 ft. d = 9.25 in. = 0.7708 ft; A = 13.875 in²; D + L: C<sub>D</sub> = 1.0, F′<sub>v</sub> = 180 psi.
  - R<sub>A</sub> = 69.943 × 7 + 1000 × 13.5/14 = 489.60 + 964.29 = 1453.88 lb; R<sub>B</sub> = 489.60 + 1000 × 0.5/14 = 525.31 lb.
  - **Before:** region only. At x = d: 1453.88 − 69.943 × 0.7708 − 1000 = 399.97 lb; at x = L − d: 525.31 − 53.91 = 471.40 lb → V = 471.4 lb, f<sub>v</sub> = 1.5 × 471.40/13.875 = 50.96 psi, **ratio 0.283**.
  - **After (default, full value):** V at A = 1453.88 − 53.91 = **1399.97 lb** (x = 0), f<sub>v</sub> = 151.35 psi, **ratio 0.841**. MORE conservative.
  - **After (x/d ticked):** P′ = 1000 × 0.5/0.7708 = 648.65 lb; R′<sub>A</sub> = 489.60 + 648.65 × 13.5/14 = 1115.08 lb; V at A = 1115.08 − 53.91 = **1061.17 lb**, f<sub>v</sub> = 114.72 psi, **ratio 0.637** (region, envelope of full and reduced models: 471.4 lb, does not govern). Less conservative than the new default, more conservative than before.
  - Headline unchanged (bending 0.972 governs).
  - Second case (continuous, in the node run only): 2 × 12 ft, default 2x10 DF-L No.2 @ 16 in., D 15 / L 40 psf, 1500 lb L at x = 12.4 ft (0.4 ft right of B): D + L V = 539.3 lb (x = 11.23 ft) before → 1989.3 lb at support B (ratio 0.324 → 1.195, NG) → with x/d 1280.3 lb (ratio 0.769).
- **UI / text:** Loads tab hint and the new checkbox; Shear tab "Design shear V" (formula line says "at support X, uniform load within d ignored, point loads within d included" when that governs; the result line lists the x/d-reduced loads or says the loads are at full value); Analysis tab hint; Schematic & Inputs row "Point loads within d of a support (shear): full value / times x/d"; Method & Manual (Inputs, Shear, Limitations); Validation hint mentions S1.

#### S1-b. O6: l<sub>e</sub> for a single span with uniform load at l<sub>u</sub>/d > 14.3   [closed, no change]

- NDS 2018 Table 3.3.3, row "Single span beam, uniformly distributed load": l<sub>e</sub> = 2.06 l<sub>u</sub> for l<sub>u</sub>/d < 7, and l<sub>e</sub> = 1.63 l<sub>u</sub> + 3d for l<sub>u</sub>/d ≥ 7 (two columns; no 14.3 break). The three-range rule with 1.84 l<sub>u</sub> for l<sub>u</sub>/d > 14.3 is footnote 1 (single span or cantilever with any loading not listed). The tool already does exactly this (anchor `else if (fn1 && luD > 14.3)`): uniform load on a simple span → table row; point loads, continuous, cantilever → footnote 1. The reviewer's 1.84 l<sub>u</sub> is the footnote value. The tool is therefore right as built; changing the condition would be more conservative than the table but not what it says. As recalled — confirm against the printed table (open item R1-f / ENGINEER_CHECKS A6, unchanged).

#### S1-c. O12, O14, R1-i: notes and advisory (no result change)

- **Where:** `tbcRun`. Anchors: after `CFnote = \`Table 4A, ${wg >= 14` (O12), after `notes.push('Ci applies to sawn lumber only` (O14), before `if (hasNotch && notchJ.length < 2 && !simple) adv.push(` (R1-i).
- **Added:**
  ```js
        if (!userVals && mt.species === 'SP' && thick4 && wg >= 8) notes.push('Southern Pine 4 in. thick, 8 in. and wider: the Table 4B footnote permits CF = 1.1 on Fb. Not applied (conservative, fix log O12).');
    if (ciOn && cat === 'timber') notes.push('Incised timber: NDS 4.3.8 and Table 4.3.8 are written for dimension lumber. Their Ci values are applied to this timber as ticked (conservative, fix log O14). Untick Incised if the timber is not incised.');
    if (types.some(t => t === 'fixed')) adv.push('Fixed support: bearing is checked with the vertical reaction only (uniform Fc⊥ stress over the bearing length). The effect of the fixing moment on the bearing stress, and the connection that provides the fixity, are not checked (fix log R1-i).');
  ```
- **O12 decision:** NDS Supplement 2018 Table 4B size-factor footnote *permits* C<sub>F</sub> = 1.1 on F<sub>b</sub> for 4 in. thick, 8 in. and wider (verify wording). Permitted, not required, so the conservative default (not applied) is kept and the user is told. Affects only a Custom-size SP section 2.5 < b ≤ 3.5 in. with d > 5.5 in. (no built-in size).
- **O14 decision:** keep applying the dimension-lumber C<sub>i</sub> (0.80 / 0.80 / 1.0 / 0.95) to an incised timber when ticked (conservative stand-in); note shown.
- **R1-i:** the bearing check is unchanged; the advisory makes the limitation visible.
- **Check cases (node and browser):** default model with species SP, Custom 3.5 × 9.25 in. → the O12 note, results identical to main; 6x12 DF-L No.2, spacing 48 in., Incised ticked → the O14 note, results identical; cantilever 6 ft fixed-free → the R1-i advisory, results identical.

#### S1-d. O8: notch limitation stated at the input   [text only]

- Notch input hint (sawn and glulam) now ends: "The same depth is used at both end supports. Interior notches and notches on the compression face are not checked (fix log O8)." Method & Manual limitation: "no interior or compression-face notches, one notch depth at both ends (O8)". Anchor: `fRow(body, 'Notch depth at end supports'` (the hint ternary is wrapped in parentheses to append the sentence).

#### Needs engineer

1. **O7 (deflection).** The tool applies K<sub>cr</sub> to the dead load only (no sustained-live-load input), leaves wind out, and takes the live/transient deflection as the largest of L, Lr, S, 0.75L + 0.75Lr, 0.75L + 0.75S. Question: is this transient set what you want? Recommendation: keep it (it brackets the IBC 1604.3 live / snow checks); add a "sustained portion of L" input only if you design storage floors with it.
2. **O13 / X-C8 (ASCE 7 edition).** The tool states ASCE 7-16 Sec. 2.4.1 / 2.3.1. Question: governing edition for the suite? Recommendation: keep 7-16 until the cross-tool X-C8 decision; the combinations used are the same in 7-22 for D, L, Lr, S, W (as recalled; verify).
3. **O11 / P2-3 (values).** Stud 8 in. and wider (Table 4A directs No.3 values), SP Stud (Table 4B), SPF timbers (Table 4D), Dense / Non-Dense grades, other glulam combinations: please supply the printed Supplement values to build in. Until then the tool asks for Manual values.
4. **R1-f (equation numbers) and S1-b (Table 3.3.3 layout).** Check against the printed NDS 2018: Eq. 3.3-2, 3.3-5, 3.3-6, 3.4-2, 3.4-3, 3.5-1, 3.10-2; Table 3.3.3 single-span uniform-load row (two columns, 7 as the only break) and footnote 1 (three ranges); 3.4.3.1(b) wording (x from the support face).
5. **O4 default (confirmation only).** The x/d reduction defaults to off. If you would rather it default on for new projects, say so (old files would still open with it off).

#### How verified

- `node --check` on all 4 inline scripts: no errors.
- **Engine parity (Node, scratchpad `tbsweep/parity.js`):** origin/main engine vs this engine, deep comparison of every `tbcRun` field, plus this engine with the new support-zone line removed by text substitution (must equal main apart from the new fields and the three new notes/advisory).
  - **20,417 Phase 1 / Phase 2 cases** (old file formats): migrated model identical apart from `shearXd: false`; zone-undone vs main **0 differences**; this engine vs main: **1,643 cases change, all in shear fields only** (V<sub>d</sub>, x<sub>V</sub>, f<sub>v</sub>, shear ratio, governing shear combination, and the headline / controlling name where shear now governs); **V<sub>d</sub> never lower**; every changed combination has its design shear at a support with a non-zero point load strictly within d of it; no case turns NG by headline (largest increase × 18.7).
  - **6,000 random Phase 2 models** (R4 generator and seed; half of the point loads moved to within 1.5 ft of a node; incising randomised): 0 migration differences; zone-undone vs main 0; **1,048 change, shear fields only**, V<sub>d</sub> never lower, all at a support with a point load within d; 4 go from OK to NG.
  - **x/d option on vs off (4,992 valid random models):** 1,707 change, only shear fields; **no combination has a larger V<sub>d</sub> with the option on**; no change where no point load lies within d of a support.
- **Hand check:** the S1-a case reproduced live on the Validation tab (6 new benchmarks); **all 102 benchmarks match** (96 earlier + 6) in Chromium.
- **Browser (headless Chromium, `file://`, KaTeX / plotly served locally), main vs branch, every output tab's text, the governing strip and the saved model, 13 cases:** default, glulam, glulam 2-span wet notched, SP glulam LRFD with overhang and uplift, 6x12, SP No.1, LVL, LRFD joist with notch, rand 108 (five point loads), cantilever (fixed support), the S1-a check case, SP 3.5 × 9.25 in., incised 6x12. Saved model identical in every case apart from the added `shearXd: false`. Results identical in every case except the S1-a case (shear 0.283 → 0.841; headline 97.2 % unchanged). Text differences, all intended: the new Schematic & Inputs row (all cases), the Analysis and Shear tab wording (all), the R1-i advisory (cantilever), the O12 note (SP 3.5 × 9.25), the O14 note (incised 6x12). Ticking the new box in the UI on the check case gives V = 1061.17 lb (hand 1061.17). No console errors or warnings, no NaN / undefined, no KaTeX errors. Screenshots: scratchpad `tbsweep/shots/` (Loads tab with the box, Shear tab main / branch / x/d, Validation).
- **Other copies of this code:** none (tool-specific).

## Open items (not changed)
- O1. **Libraries.** Versions pinned 2026-10-09 (L1): `@babel/standalone@7.29.10`, `lucide@1.54.0` (unused), Tailwind Play CDN 3.4.17. Still open: *(R1: resolved; the rebuild uses only KaTeX 0.16.11 and plotly-basic 2.35.2.)*
  - Tailwind Play CDN (`cdn.tailwindcss.com`) is meant for development only.
  - esm.sh serves React 18.2.0 and lucide-react (exact versions) and is not on the CLAUDE.md host list.
- O2. **Southern Pine SS, No.1 and Stud (Table 4B)**, and the SP Ft/Fc values, were not entered because I am not confident of them. The tool asks for Manual values. Decision: supply the values from the Supplement to add. *(R3: SS, No.1 and F<sub>t</sub>/F<sub>c</sub> added (verify); Stud still not built in, P2-3.)*
- O3. **Table 4D timbers** (Beams & Stringers, Posts & Timbers) values are not built in, and flat use of timbers is blocked. Recommendation: add DF-L/HF/SP Table 4D values from the Supplement if timbers are needed. *(R3: added for DF-L, HF, SP, incl. flat use (verify); SPF not built in, P2-3.)*
- O4. **NDS 3.4.3.1(b)** permits reducing concentrated loads within d of a support by x/d. This is not applied, which is conservative. Decision: add it as an option? *(S1: fixed. The item was mis-described: point loads within d were left out of V altogether (unconservative). Now included at full value (default) or times x/d (new option); see S1-a.)*
- O5. **Table 3.3.3 concentrated-load rows** (e.g. a central point load: 1.80lu / 1.37lu + 3d) are not used. With point loads, the footnote-1 general rule is used, which is conservative. *(S1: closed, no change; conservative and documented.)*
- O6. **le for uniform load at lu/d > 14.3.** The reviewer said 1.84lu; the tool uses 1.63lu + 3d (the uniform-load row). Please confirm against NDS 2018 Table 3.3.3. If 1.84lu is wanted for uniform load as well, change the `else if (hasPL && luD > 14.3)` condition to `else if (luD > 14.3)`. *(S1: closed, no change. The tool already follows Table 3.3.3: 1.63lu + 3d is the uniform-load row for all lu/d ≥ 7; 1.84lu is footnote 1, used for other loading. Printed-table check with R1-f; see S1-b.)*
- O7. **Deflection:**
  - Kcr is applied to D only. There is no "sustained live load" input.
  - The total check uses Kcr·ΔD + ΔLL against L/240. This is more conservative than the IBC D + L check without creep, and it is the existing behaviour.
  - Wind is excluded from deflection.
  - The transient case set {L, Lr, S, 0.75L + 0.75(Lr or S)} is my interpretation of "include S/Lr in the live portion appropriately". Please confirm. *(S1: still open; needs the engineer. See S1, Needs engineer 1.)*
- O8. **Notch model.** One end-notch depth applies at both ends, on the tension face at the supports. Interior notches (≤ d/6 in the outer thirds; none in the middle third, NDS 4.4.3) and compression-side notches (NDS 3.4.3.2(c)) are not modelled. *(S1: closed as a documented limitation; stated at the notch input and in Method & Manual; see S1-d.)*
- O9. **Uplift (0.6D + 0.6W with W negative).** The tool flags the net uplift and reminds the user about bottom-edge bracing. CL is still based on the single lateral-support setting, and bearing ignores negative reactions. Decision: add a separate bottom-edge unbraced length? *(R1: bottom-edge lateral support input added; files from the earlier version open with "same as top edge"; see R1-a.)* *(R2: old files now open with the bottom edge "at supports only".)*
- O10. **Span slider** is limited to 4–40 ft (unchanged UI). *(R1: resolved, spans are typed.)*
- O11. **Stud grade 8 in. and wider** (Table 4A directs No.3 values) is not built in; the tool asks for Manual values. *(S1: still open; values needed, with P2-3. See S1, Needs engineer 3.)*
- O12. **SP 4-in.-thick, 8 in. and wider:** Table 4B permits CF = 1.1 on Fb. It is not applied (conservative). *(S1: closed with the conservative default, not applied; a note is shown when the case arises; see S1-c.)*
- O13. **ASCE 7 edition:** 7-16 assumed. ASCE 7-22 Sec. 2.4.1 is believed to have the same forms for these load types. Confirm the governing edition. *(S1: still open; cross-tool decision X-C8. See S1, Needs engineer 2.)*
- O14. **Ci is applied to timbers if ticked.** NDS 4.3.8 is written for dimension lumber. Minor; confirm. *(S1: closed with the conservative default, kept; a note is shown; see S1-c.)*
- O15. **Not in scope:** no print button (C4 in the audit); `projectInfo.notes` has no input; the app title differs from the file name. *(R1: resolved: Print report, a Notes input, title "Timber Beam Check".)*
- P2-1. **Round-off negative moment (observation, not changed).** The bottom-edge slenderness failure ("Bottom edge (negative moment): slenderness RB = … exceeds 50") is raised when any combination has `c.bend[i].Mn > 0`. A moment of about 1e-12 ft-lb from floating-point round-off at an end support counts, so a member with no real negative moment can be flagged NG when its bottom-edge R<sub>B</sub> exceeds 50 (1 of 20,417 parity cases: 29.7 ft span, five point loads). The advisory beside it already uses a 1e-9 tolerance. Proposed fix: `c.bend[i].Mn > 1e-9` in the anchor `if (s.bot.RB > 50 && combos.some(c => c.bend[i].Mn > 0))`. Decision? *(R4: closed. Engineer's decision 2026-10-10: region moments with |M| ≤ max(1e-6 ft-lb, 1e-9 × M<sub>max</sub>) are zero; the false NG is gone.)*
- P2-2. **6x8 and 8x8 dressed sizes.** The size list (unchanged since the original tool) has 6x8 = 5.5 × 7.25 in. and 8x8 = 7.25 × 7.25 in.; NDS Supplement Table 1B gives 5.5 × 7.5 and 7.5 × 7.5 in. for timbers. The smaller section is conservative. Not changed (it changes results of existing files). Decision: correct them? *(R4: closed. Corrected to 5.5 × 7.5 and 7.5 × 7.5 in.; results of files with these sizes change.)*
- P2-3. **Not built in:** Southern Pine Stud (Table 4B), Spruce-Pine-Fir timbers (Table 4D), Dense / Non-Dense grades, glulam combinations other than the seven listed. These still ask for Manual / custom values. Supply the values if wanted. *(R5: still open; cannot be closed by code. Verify against the printed NDS 2018 Supplement and supply the values to build in.)* *(S1: still open; see S1, Needs engineer 3.)*
- P2-4. **Southern Pine Table 4D and wet service.** The SP timber F<sub>c⊥</sub> = 375 psi (≈ 0.67 × 565) suggests the SP timber values may already be for wet service; the tool still applies C<sub>M</sub> = 0.67 to F<sub>c⊥</sub> when Wet is ticked (conservative if so). Confirm the Table 4D footnote. *(R5: closed. Engineer's decision 2026-10-10: keep applying C<sub>M</sub> to SP timber F<sub>c⊥</sub> when wet (conservative). No change.)*
- P2-5. **Table 4D flat use.** Beams and Stringers loaded on the wide face: F<sub>b</sub> × 0.86 (SS), 0.74 (No.1), 1.00 (No.2) as recalled; Posts and Timbers 1.00; Southern Pine timbers take the B&S factors (conservative). Confirm. *(R5: closed. Engineer's decision 2026-10-10: keep the flat-use factors as built; the values stay marked "verify" on the Reference Values tab. No change.)*
- P2-6. **Glulam:** (a) F<sub>vx</sub> of the stress classes when made of Southern Pine (a Table 5A footnote may allow 300 psi; the tool uses the tabulated 210 / 265, conservative); (b) no balanced-layup option for the stress classes (F<sub>bx</sub><sup>−</sup> = F<sub>bx</sub><sup>+</sup>; use Custom values); (c) flat use (y–y) not supported; (d) notch rules (NDS 5.4.4.1 lesser of d/10 and 3 in.; C<sub>vr</sub> = 0.72, NDS 5.3.10) as recalled; (e) C<sub>V</sub> length L taken between the points of zero moment of each combination around the governing moment (for a cantilever: from the tip to the inflection point in the back span, or the support); (f) density 35 / 36 pcf (tool values). Confirm. *(R5: closed. Engineer's decision 2026-10-10: keep (a)–(f) as built (conservative choices). No change.)*
- P2-7. **SCL repetitive member factor.** NDS 2018 may permit C<sub>r</sub> = 1.04 for SCL in repetitive use (8.3.7, as recalled); not applied (1.0, conservative). Decision? *(R4: closed. C<sub>r</sub> = 1.04 applied to SCL F<sub>b</sub> with Repetitive member ticked and s ≤ 24 in. (NDS 8.3.7, verify).)*
- P2-8. **LRFD time effect factor.** The brief listed λ 0.7 / 0.8 / 1.0 for L from storage / occupancy / impact; NDS Table N3 (as recalled) gives 1.25 for impact. The tool offers occupancy (0.8, default) and storage (0.7) only; impact is not offered (ASD has no impact C<sub>D</sub> either). Confirm. The ASCE 7-16 Sec. 2.3.1 exception (0.5L in combinations 3 and 4) is not used (conservative). *(R5: closed. Engineer's decision 2026-10-10: keep the LRFD λ options as built (impact not offered; the 0.5L exception not used). No change.)*
- P2-9. **Glulam bearing face.** Bearing uses the tension-face F<sub>c⊥x</sub> at every support (the bottom face sits on the supports). The seven built-in combinations have equal values for both faces; matters only for custom data. Confirm. *(R5: closed. Engineer's decision 2026-10-10: keep the tension-face F<sub>c⊥x</sub> for bearing. No change.)*
- P2-10. **Top-edge R<sub>B</sub> > 50 regardless of moment (observation, not changed).** The top-edge failure "Slenderness RB = … exceeds 50" (anchor `if (stabilityApplies && s.top.RB > 50) fails.push(`) is raised for every span when the top edge is braced at supports only, even when the span has no positive moment (e.g. a fixed-free cantilever under gravity load: the top edge is in tension). The bottom-edge check is raised only where negative moment occurs. This is the pre-R1 behaviour (conservative) and not a round-off case, so it was not changed in R4. Decision: raise the top-edge failure only where positive moment occurs (`combos.some(c => c.bend[i].Mp > 0)`)? *(R5: closed. Engineer's decision 2026-10-10: changed. The top-edge failure stands only for spans with positive moment in some combination (same round-off tolerance as P2-1), or, with "same as top edge", negative moment; see R5.)*

## How verified (all fixes)
- **Before values:** the original engine (lines 67-88 and 361-482 of the original file) was extracted verbatim into node and run on 8 cases.
- **After values:** `runTimberCheck` and the tables were extracted verbatim from the edited file into node and run on 20 cases. The deflection superposition was checked against three closed-form solutions.
- **Build:** the `text/babel` block transpiles with @babel/standalone 7.23.5 (preset react, module).
- **Render:** the transpiled app was rendered with React 18.2.0 `react-dom/server` in 6 state variants (analysis tab, report tab, check case, notch + point load + unbraced, timber error, manual mode). There were no React errors, and no NaN, undefined or Infinity in the output.
- **Load harness:** `loadProject` was extracted verbatim and run with stub setters on a legacy file, a malformed file and a wrong-types file.

## 2026-10-18 — PR: claude/timber-d11-report (PR #285: https://github.com/mlococo88/All-Structural/pull/285)

The tool file uses CRLF line endings; keep them. Line numbers drift; search for the anchor text.

### D11: calculation-sheet report (Tier 1, display only)
- **Engineer request:** AUDIT.md D11 (2026-10-14 / 2026-10-18). Format copied from Base Plate & Anchor Designer (`/* D11 (2026-10-18)`) and Gusset Plate Rating.
- **What changes for the user:** the output of **Print report** (the button and its dialog are unchanged; the section ticks still apply). Ctrl+P without the button is unchanged (see Open items).
- **Where:** `PRINT_CSS` (anchor `/* D11 calculation sheet: cover, references, contents`) and the block from `/* D11 (2026-10-18): calculation-sheet report` down to the end of `buildPrintReport()` (just above `START-UP`): new `tbcPageCSS`, `tbcApplyPageCSS`, `tbcRefs`, `tbcResultRows`, `tbcResultBlock`; `buildPrintReport()` rewritten. To re-apply by hand, copy that block and the CSS lines.
- **Before:** the report already reused the tabs' own builders (`BUILDERS()[id](holder)`), so the worked equations were the tool's own. It had a title box (Project, Job #, Member, Client, Designer, Checked by, Date, and a second "Member" that was the section), the governing banner, then one page per tab with a running header line (`.prRunHdr`), the cards numbered 1, 2, … per tab, no references, no contents, no result lines, `@page{margin:0.6in 0.55in}` with no page numbers.
- **After:**
  - Cover: title, project, member / mark, codes; title block Project / Project No. (`job`) / Calculated by (`designer`) / Date (`date`, else today, as before) / Checked by (`checker`) / Checked date ("—": no such field; **none added**) / Member / mark / Client / Section / Design method; governing banner; notes.
  - References (`tbcRefs`): only what the tool cites: NDS 2018 articles (Ch. 4, 5 or 8 by material; App. N with LRFD), NDS Supplement 2018 tables, ASCE 7-16 Sec. 2.4.1 or 2.3.1, IBC 2018 Table 1604.3 (the edition the Reference Values tab states), the manufacturer (SCL), and AISC Manual Table 3-23 "edition: verify" only when Validation is printed.
  - Numbered contents with links; sections n = the ticked tabs, subsections n.k = the tab's cards (`.secTitle` "k. Title" → "n.k Title", id `tbr-n-k`).
  - Result lines (`tbcResultRows`, the same governing ratios as the Summary table): "Bending (combo): D/C = x.xxx (NDS 2018 3.3, Table 4.3.1; §5.3) PASS/FAIL", likewise Shear (or Shear at notched end), Bearing at support X, Deflection live/snow and total; at the end of each check section, and all of them in §1 plus "Code limits" (`R.fails`: R_B ≤ 50, notch depth) and "Member" (utilization, `isNG()`). Status = `stCls(ratio)`, as on screen. D/C is printed to 3 decimals, as everywhere in the tool.
  - Print header / footer (`tbcPageCSS`, a `<style id="tbc-page">` that exists only while the report exists; removed in `cleanup`): top "Project No / Description" (member / mark, else project), "Computed By / Checked By", "Date / Date" (checked date "—"); bottom "<project> (Timber Beam Check)" and "Page X of Y". `PRINT_CSS` `@page` is now letter, `0.95in 0.6in 0.7in 0.6in`.
  - Key code (before → after), in `buildPrintReport`:
    - `const sec = el('div', 'prSec' + (first ? ' first' : '')); … sec.appendChild(el('div', 'prRunHdr', …)); sec.appendChild(el('h1', null, esc(names[id])));`
    - → `const sec = el('section', 'cr-sec' + (n > 1 ? ' cr-break' : '')); const h = el('h1', 'cr-h1', n + '. ' + esc(names[id])); h.id = sid;` then `holder.querySelectorAll('.sec').forEach((s, k) => { … t.innerHTML = num + ' ' + t.innerHTML.replace(/^\s*\d+\.\s*/, ''); s.id = id2; if (card) cardMap[card] = { num, id: id2 }; … })`.
- **Fixed along the way (report display only):**
  - Title box: the section (`memberTxt()`) was labelled "Member" a second time; now "Section".
  - In print the narrow-screen rule `@media (max-width:820px)` matched the page width, so the "where" source column (`td.wsrc`) lost its padding and ran into the value ("2452 ft-lbAnalysis Results tab"). `PRINT_CSS` now restores it: `.eqbW td.wsrc{display:table-cell;width:34%;padding-left:12px}`.
- **Provision:** none. No formula, factor, unit, code reference or result changed.
- **Saved data:** none. No key or format change (`tbc_autosave_v1`, `tbc_projects_v1`, `tbc_inputTab_v1`, `M.ui.print` untouched).
- **Check case (default project, 2x10 DF-L No.2 @ 16 in., 16 ft, D 15 / L 40 psf):** 18 letter pages (was 16): cover, references + contents, §1 Summary (1.1–1.2), §2 Schematic & Inputs (2.1–2.4), §3 Analysis Results (3.1–3.3), §4 Design Values (4.1–4.5), §5 Bending (5.1–5.5), §6 Shear (6.1–6.3), §7 Bearing (7.1–7.2), §8 Deflection (8.1–8.3). Result lines: Bending (D + L) 1.208 FAIL (§5.3); Shear 0.333 PASS (§6.2); Bearing at support A 0.187 PASS (§7.1); Deflection live/snow (L) 0.932 PASS, total (Kcr·D + L) 1.028 FAIL (§8.2); Code limits none violated PASS; Member 120.8 % FAIL. Same values as the Summary tab.

### D11 links: quoted values link to the card where they are worked (CLAUDE.md §6) (Tier 1, display only)
- **Helpers** after `srcTag()` (anchor `/* ---- D11 links (CLAUDE.md §6, 2026-10-18)`): `TBC_CARDS` (card id = the `mkSec` id → tab, title), `tbcTabName`, `tbcCardTxt`, `tbcLink(card, txt, pre)`, `tbcWorkedIn(items)`, `tbcGoto(card)` and one document click handler for `a.wkA` (opens the tab as the tab button does, expands the card if collapsed, scrolls it under the tab bar, flashes it). CSS after `#printReport{display:none}` (anchor `/* D11 links (CLAUDE.md §6`).
- **New line:** Summary, "Governing results", under the hint: `body.appendChild(tbcWorkedIn([['bCap', 'Bending'], [nt ? 'sNotch' : 'sCap', 'Shear'], ['brCalc', 'Bearing'], ['dfCheck', 'Deflection']]));` → "Worked in: → Bending · Adjusted bending design value and check; → Shear · …; → Bearing · …; → Deflection · Deflection checks".
- **Existing text made into links (text unchanged on screen):** the "where" sources `'Design Values tab'` / `'Analysis Results tab'` become `tbcLink('<card>', 'Design Values tab')` etc.:
  - Bending "Moment and bending stress": M → `anaPeaks`, S → `dvSect`; `clBlock` E′min → `dvAdj`; `cvBlock` (glulam) x₁, x₂ → `anaDiag`;
  - Shear "Design shear V": V → `anaPeaks` (not when a point load within d sets V); notch R → `anaReac`; Bearing R → `anaReac`;
  - Deflection "Bending stiffness": E′ → `dvAdj`, I → `dvSect`;
  - Design Values factor table (`factorRows`): C_L "see the Bending tab" → `bCL`; glulam C_V "(see the Bending tab)" → `bCV`.
- **In the report** each link reads "see §n.k" (with a label where given: "Bending: see §5.3", "CL: see §5.2"); a target left out of the printout reads "see the <Tab> tab (<card>; not in this printout)".
- **Check case (default):** "Worked in: Bending: see §5.3; Shear: see §6.2; Bearing: see §7.1; Deflection: see §8.2"; M "see §3.3", S "see §4.1", E′ "see §4.5", I "see §4.1", R "see §3.2", C_L "CL: see §5.2".

### How verified (both entries)
- `node tests/check-syntax.mjs "Timber Beam Check.html"`: all 4 scripts pass. No other tests exist for this tool.
- `node tests/compare.mjs --tool page --file "Timber Beam Check.html"`: page.storage same; page.text differs only by the new "Worked in" line (KaTeX is not in the kit; same 3 blocked requests on both sides).
- **Main vs branch, headless Chromium, KaTeX 0.16.11 and plotly-basic 2.35.2 served locally (npm pack), 6 cases** (default; glulam 24F-1.8E two spans 22 + 18 ft with notch and snow; LRFD 2x12 No.1 with a 3 ft cantilever, point loads, uplift wind, notch and x/d; LVL fixed-free cantilever; 2x8 wet 19 ft NG; an input error): `TBC.res`, a fresh `TBC.run(model)`, the governing strip and the saved model identical in every case; every tab's text identical except the Summary "Worked in" line; building the report leaves `TBC.res` unchanged. 0 console errors or warnings.
- **Report PDF** (print media, `preferCSSPageSize`): pages 18 / 20 / 20 / 19 / 19 / 4 for the six cases, 35 with every section ticked; every internal link resolves (56 in the default case), 0 KaTeX errors, no raw TeX, 3 diagram images. Pages looked at: cover, references and contents, Summary with result lines, Bending, LRFD bending combinations, the input-error report. With Bending unticked, the links to it read "not in this printout".
- **In the app:** every link of three cases (38 clicks) opens the right tab with the target card expanded, scrolled into view and flashed; a collapsed target card is opened. Print with `window.print` stubbed: the header/footer style is present while printing and removed with the report after `afterprint`.
- **Other copies:** none (tool-specific).

### Open items (noticed, not changed)
- **Ctrl+P without Print report prints a blank page.** `PRINT_CSS` hides `#app` in print whether or not a report exists (unchanged since R1). Decision: leave it (use Print report), or print the screen when no report exists?
- **Checked date:** the tool has no such field; the title block and the print header show "—". Add an optional tool-only field (absent until typed, so saved files are unchanged)? Recommendation: add only if wanted.
- **Report length:** 18 pages for the default project (was 16), mostly the cover and contents page. Section ticks are unchanged.


## 2026-11-01 — PR: claude/rpt-timber — Report output tab in the shared report viewer (TBRP; display only, no calculation change) (PR #532: https://github.com/mlococo88/All-Structural/pull/532)

Line numbers are approximate; search for the anchor text. Every code site is tagged `TBRP`.

### TBRP. "Report" output tab (shared/report.js, shared/steps.js)   [display only]
- **Engineer request (2026-11-01, report rollout plan):** a Report output tab in the shared viewer used by the Steel Bridge app and Spread Footing: navigation tree, numbered sections, worked steps (equation → substituted values → result, CLAUDE.md §6) grouped by topic (`SharedSteps.group`), "see §x.y" links, links back to the tool's tabs, print with a title block (no owner / client cell), running header and page numbers.
- **Coordinator decisions recorded:** (1) the D11 "Print report" (header button, `openPrintDialog` / `buildPrintReport`) is kept unchanged and the Report tab is added alongside; (2) the steps' values are the tool's own computed numbers, read from `R` (never recomputed); only the substitution strings are formatted, with the tabs' own helpers (`f0`…`g4`, `fbFacs`, `fbStarFacs`, `fvFacs`, `fcpFacs`, `eFacs`, `fbBase`); (3) missing title-block fields: the tool has no "Checked date" input, so it shows "—" (no new saved field).
- **Loads:** `<script src="shared/steps.js">` and `<script src="shared/report.js">` (classic scripts, relative path) after the CDN libraries. The tool now needs the `shared` folder next to it (it is in the repository). Without it only the Report tab shows an error; every other tab is unaffected. KaTeX 0.16.11 (already loaded by the tool) renders the steps; offline, the shared built-in renderer.
- **Code:**
  - `OUT_TABS` (anchor `['man', 'Method & Manual']`): `['rpt', 'Report']` appended. `BUILDERS`: `rpt: buildReport`.
  - New block before `START-UP` (anchor `REPORT tab (TBRP, 2026-11-01)`): `tbrModel()` builds the report model; `tbrTopics()` (topics with `SharedSteps.group`), `tbrRich()` (subscript notation in tables / notes), `buildReport(pg)` mounts the viewer (`SharedReport.mount`, sticky under the tab bar), `tbrGoto()` handles the `[[tab:…]]` links (opens the tab as its tab button does), and a `beforeprint` listener.
- **Sections (topics in brackets):** 1 Summary of results (member, controlling limit state, a check table whose ratios link to their steps); 2 Project and inputs (project, geometry and supports with the schematic SVG, loads, section / material / design settings); 3 Section properties and loads [section properties A, S, I; line loads t, w_sw, w_D…w_W]; 4 Design values (reference values, adjustment factor table, [F′b, F′v, F′c⊥, E′ and E′min of the governing combinations]); 5 Analysis (every combination: TF, w, reactions, M, V, ΣF, ΣR); 6 Bending [f_b; C_L with l_u, l_u/d, l_e, R_B, F_bE, F_b*; C_V (glulam / SCL); F′b and f_b/F′b] + tables by span / sign and by combination; 7 Shear [V and f_v; F′v and f_v/F′v; notched ends d_n, C_n, f_v,n and ratio] + table; 8 Bearing [C_b; F′c⊥; f_c⊥ and ratio] + all supports; 9 Deflection [E′I; Δ_LL, L/n, ratio; Δ_T, L/n, ratio] + by span; 10 Notes and references (project notes, code-limit failures, notes / advisories, `tbcRefs`).
- **Values:** every step `value` is a value of `R`: e.g. `R.A`, `R.S`, `R.I`, `R.trib`, `R.wu[t]`, `R.gov.b.fb`, `.CL`, `.Fb_p`, `.r_b`, `R.stab[i].top/bot` (l_u, l_e, R_B, F_bE), `R.gov.v.Vd`, `.fv`, `.Fv_p`, `.r_v1`, `.fvn`, `.r_vn`, `R.Cn`, `R.dn`, `R.Cbs[j]`, `R.gov.c.Fcp_p`, `.fcp`, `.r_c`, `R.defl.Dtr`, `.LLlim`, `.r_dLL`, `.Dtot`, `.TLlim`, `.r_dTL`. Display-only numbers computed the same way as on the tabs: the F_bE/F_b* ratio in the C_L substitution (as `clBlock`), the glulam / SCL C_V product before its limit (as `cvBlock`), E′·I (as the Deflection tab).
- **Print:** the viewer's "Print report" prints the report alone (title block Project / Project No. / Calculated by / Date / Checked by / Checked date "—", cover, contents, running header "Project No. … — member" / "Computed … · Checked …", footer, "Page X of Y"). Ctrl+P while the Report tab is shown prints the report too (`PRINT_CSS` hides `#app` in print, so the report goes into `#rp-print`). From every other tab Ctrl+P and the header "Print report" button behave as before.
- **Saved data:** no key or format change. The open tab is the existing `M.ui.outTab` (it may now be `'rpt'`; an older copy of the tool falls back to Summary through `curTab()`). Collapsed report sections are kept in memory only (`TBRP.closed`).
- **Shared file:** `shared/report.js` one-word CSS fix for narrow screens (`fixlog/shared-report.md`), backward compatible; `node tests/engine/run.mjs report steps steps-groups report-wiring`: 14 passed.
- **How verified (headless Chromium, KaTeX 0.16.11 and plotly-basic 2.35.2 served locally):**
  - 6 projects (default 2x10 DF-L; glulam 24F-1.8E two spans with notch and snow; LRFD 2x12 with cantilever, point loads, notch, x/d; SCL fixed-free with bottom-edge bracing; long wet 2x8 (NG); input error). Reports of 34 to 46 steps in 17 to 19 topics; 0 unresolved or duplicate references, 0 KaTeX errors, no raw TeX, no NaN / undefined in `SharedReport.text()` or on screen.
  - 29 to 32 step values per project equal the app's values exactly (list above); the summary table's five ratios equal `R.gov.b.r_b`, `R.gov.v.r_v`, `R.gov.c.r_c`, `R.defl.r_dLL`, `R.defl.r_dTL`. `R` is unchanged by building the report. 0 console errors. The input-error project shows the input-error panel.
  - origin/main vs the branch, the 6 projects: the text of the 11 other tabs, the governing strip, the input panel and the saved model are identical (14 texts each).
  - Ctrl+P on the Report tab gives `body.rp-printing`, the report alone and the @page running header (PDF 16 pages, glulam project); Ctrl+P on another tab does not print the report; a `[[tab:bend]]` link opens the Bending tab.
  - `node tests/check-syntax.mjs "Timber Beam Check.html"` passes.
- **Check case (glulam two spans 22 + 18 ft, 5.125 × 18 in. 24F-1.8E @ 96 in., D 15 / S 30 psf):** §1.1 Bending 0.786 (see §6.1), shear at notched end 0.428, bearing 0.608, deflection 0.336 / 0.338 — the same as the Summary tab.
- **Other copies:** none. `shared/README.md` lists Timber Beam Check.html as a user of `steps.js` and `report.js`.

Diff (`Timber Beam Check.html`, `git diff -U0` against origin/main):

```diff
diff --git a/Timber Beam Check.html b/Timber Beam Check.html
index 2f29ed5..c3246e1 100644
--- a/Timber Beam Check.html	
+++ b/Timber Beam Check.html	
@@ -9,0 +10,3 @@
+<!-- TBRP: shared worked steps and the shared report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -1939 +1942 @@ const OUT_TABS = [['sum', 'Summary'], ['sch', 'Schematic & Inputs'], ['ana', 'An
-  ['refv', 'Reference Values'], ['val', 'Validation'], ['man', 'Method & Manual']];
+  ['refv', 'Reference Values'], ['val', 'Validation'], ['man', 'Method & Manual'], ['rpt', 'Report']];   // rpt: TBRP
@@ -1955 +1958 @@ function buildTabBar() {
-const BUILDERS = () => ({ sum: buildSummary, sch: buildSchem, ana: buildAnalysis, dv: buildDV, bend: buildBend, shear: buildShear, bear: buildBear, defl: buildDefl, refv: buildRefv, val: buildValid, man: buildManual });
+const BUILDERS = () => ({ sum: buildSummary, sch: buildSchem, ana: buildAnalysis, dv: buildDV, bend: buildBend, shear: buildShear, bear: buildBear, defl: buildDefl, refv: buildRefv, val: buildValid, man: buildManual, rpt: buildReport });   /* rpt: TBRP */
@@ -3061,0 +3065,274 @@ async function buildPrintReport(opts) {
+/* =====================================================================
+   REPORT tab (TBRP, 2026-11-01): the calculation report in the shared viewer (shared/report.js: navigation tree,
+   numbered sections §n.m, collapse / expand, search, Print with a title block, running header and page numbers).
+   Worked steps are shared/steps.js steps (equation → substituted values → result), grouped by topic with
+   SharedSteps.group as in Spread Footing and the Steel Bridge app. Every value is a value the tool has already
+   computed (R, its combinations R.combos and governing cases R.gov, R.defl); only the substitution strings are
+   formatted here, with the tabs' own helpers (f0 … g4, fbFacs, fvFacs, fcpFacs, eFacs). Nothing is saved: the
+   report is rebuilt from R whenever the tab is shown or the inputs change while it is shown. The D11 "Print report"
+   button (header) is unchanged.
+   ===================================================================== */
+const TBRP = { closed: new Set(), api: null, doc: null };
+const tbrPlain = s => String(s == null ? '' : s).replace(/<sub>(.*?)<\/sub>/g, '_$1').replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<br\s*\/?>/g, '; ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s*verify\s*$/, '').replace(/\s+/g, ' ').trim();
+const tbrTx = s => String(s == null ? '' : s).replace(/[\\{}$&#%_^~]/g, '');   // text placed inside \text{}
+const tbrCell = (v, d, cls) => ({ t: (typeof v === 'number') ? (isFinite(v) ? f(v, d == null ? 2 : d) : '—') : String(v == null || v === '' ? '—' : v), n: typeof v === 'number', cls });
+const tbrDC = (v, key) => ({ t: (typeof v === 'number' && isFinite(v)) ? f3(v) : '—', n: true, cls: (typeof v === 'number' && isFinite(v)) ? (v > 1 + 1e-12 ? 'ng' : (v >= 0.9 ? 'hi' : 'ok')) : 'na', key });
+const TB_NDS = 'NDS 2018 ';
+/* a steps item whose steps are grouped in topics (one topic per list entry, in order; SharedSteps.group sets each topic's status and result line) */
+function tbrTopics(list, opt) {
+  const L = list.filter(t => t.steps && t.steps.length);
+  const steps = [].concat(...L.map(t => t.steps));
+  const topics = L.map(t => { const g = SharedSteps.group(t.steps, [{ key: 'k', title: t.title, ref: t.ref, ids: () => true, res: t.res }], { strip: false })[0];
+    return { title: t.title, ref: t.ref || '', n: t.steps.length, cls: g.cls, chip: g.chip, res: g.res }; });
+  return Object.assign({ type: 'steps', scope: 'tb', steps, topics }, opt || {});
+}
+const tbrClean = s => String(s == null ? '' : s).replace(/_/g, '').replace(/\^/g, '');   // step labels and notes are plain text: 'F′_b' -> 'F′b'
+const tbrS = o => SharedSteps.step(Object.assign({}, o, { label: tbrClean(o.label), note: tbrClean(o.note) }));
+/* table cells, notes and sub-headings are the viewer's rich text: 'F′_b', 'f_v,n', 'F_bx^+' become $…$ notation (subscripts) */
+const tbrNot = s => String(s == null ? '' : s).replace(/([A-Za-zΔφλ]′?)_([A-Za-z0-9⊥]+(?:,[A-Za-z0-9]+)?)(\^[+−])?/g, (m, a, b, c) => '$' + a + '_{' + b + '}' + (c ? '^{' + c.slice(1) + '}' : '') + '$');
+function tbrRich(model) {
+  const cell = c => (c && typeof c === 'object') ? Object.assign({}, c, { t: tbrNot(c.t) }) : tbrNot(c);
+  model.sections.forEach(sec => { sec.title = tbrClean(sec.title); (sec.subs || []).forEach(q => { q.title = tbrNot(q.title); (q.items || []).forEach(it => {
+    if (it.type === 'note') it.text = tbrNot(it.text);
+    else if (it.type === 'figure') it.caption = tbrNot(it.caption);
+    else if (it.type === 'kv') it.rows = it.rows.map(r => [tbrNot(r[0]), tbrNot(r[1])].concat(r.slice(2)));
+    else if (it.type === 'table') { it.head = (it.head || []).map(cell); it.rows = (it.rows || []).map(r => Array.isArray(r) ? r.map(cell) : Object.assign({}, r, { cells: r.cells.map(cell) })); }
+    else if (it.type === 'steps' && it.topics) it.topics.forEach(t => { t.title = tbrClean(t.title); t.ref = tbrClean(t.ref); });
+  }); }); });
+  return model;
+}
+/* the product F = base · factors as eq / sub strings (the same symbols and values as facEq on the tabs) */
+const tbrFac = (base, facs) => ({ eq: base[0] + '\\,' + facs.map(x => x[0]).join('\\,'), sub: base[1] + ' \\times ' + facs.map(x => x[1]).join(' \\times ') });
+const tbrTbl = () => 'NDS 2018 Table ' + (R.isGL ? '5.3.1' : R.isSCL ? '8.3.1' : '4.3.1') + (isLRFD() ? ', App. N' : '');
+
+function tbrModel() {
+  const p = M.project || {}, mt = M.material, dz = M.design, secs = [], today = new Date().toISOString().slice(0, 10);
+  const gb = R.gov.b, gv = R.gov.v, gc = R.gov.c, d = R.defl, nt = shearIsNotch(gv), r = R.ref;
+  const bSign = R.legacyBend ? (gb.bend[0].Mp >= gb.bend[0].Mn ? 1 : -1) : gb.gbSign, bSpan = gb.gbSpan;
+  /* ---------- 1. Summary ---------- */
+  {
+    const rows = [
+      ['Bending', gb.name + ' (' + tfP(gb) + ')', bendLoc(gb), 'f_b = ' + f0(gb.fb) + ' psi', 'F′_b = ' + f0(gb.Fb_p) + ' psi', tbrDC(gb.r_b, 'tb/bd.r'), TB_NDS + '3.3'],
+      [nt ? 'Shear at notched end' : 'Shear', gv.name + ' (' + tfP(gv) + ')', nt ? 'end support reaction' : 'x = ' + f2(gv.xV) + ' ft', nt ? 'f_v,n = ' + f1(gv.fvn) + ' psi' : 'f_v = ' + f1(gv.fv) + ' psi', nt ? 'F′_v C_n' + (R.isGL ? ' C_vr' : '') + ' = ' + f1(gv.Fv_p * R.Cn * R.Cvr) + ' psi' : 'F′_v = ' + f1(gv.Fv_p) + ' psi', tbrDC(gv.r_v, nt ? 'tb/sh.rn' : 'tb/sh.r'), TB_NDS + (nt ? '3.4.3.2' : '3.4.2, 3.4.3.1')],
+      ['Bearing', gc.name, 'support ' + nodeN(gc.gcJ), 'f_c⊥ = ' + f0(gc.fcp) + ' psi', 'F′_c⊥ = ' + f0(gc.Fcp_p) + ' psi', tbrDC(gc.r_c, 'tb/br.r'), TB_NDS + '3.10'],
+      ['Deflection, live/snow', d.trName, R.nS > 1 ? spanLab(d.spanLL) : 'span', 'Δ = ' + f3(d.Dtr) + ' in.', 'L/' + g4(d.LLdiv) + ' = ' + f3(d.LLlim) + ' in.', tbrDC(d.r_dLL, 'tb/df.rLL'), 'IBC 2018 Table 1604.3'],
+      ['Deflection, total', 'K_cr·D + ' + d.totName, R.nS > 1 ? spanLab(d.spanTL) : 'span', 'Δ = ' + f3(d.Dtot) + ' in.', 'L/' + g4(d.TLdiv) + ' = ' + f3(d.TLlim) + ' in.', tbrDC(d.r_dTL, 'tb/df.rTL'), TB_NDS + '3.5.2; IBC 2018 Table 1604.3']];
+    const items = [{ type: 'kv', rows: [['Member', memberTxt()], ['Design method', 'NDS 2018 ' + methTxt() + (isLRFD() ? ' (Appendix N)' : '')],
+      ['Controlling limit state', (R.fails.length ? 'Code limit violated (NG)' : R.ctrlName) + ' — ' + pct(R.dcrMax) + ' (' + ctrlDetail() + ')'], ['Result', isNG() ? 'DOES NOT PASS' : 'All checks pass']] },
+      { type: 'table', head: ['Check', 'Governing combination', 'Location', 'Demand', 'Capacity / limit', 'Ratio', 'Reference'], rows: rows.map(x => ({ cells: x, cls: x[5].t === f3(R.dcrMax) ? 'gov' : '' })) },
+      { type: 'note', text: 'Ratio = demand / capacity; ≤ 1.000 passes. Each ratio links to the step where it is worked. ' + (isLRFD() ? 'LRFD: stresses from factored loads; adjusted values include K_F, φ and λ (NDS 2018 Appendix N). Deflection at service loads.' : 'Stresses are ASD (unfactored loads).') + ' The same values are on the Summary tab[[tab:sum| ↗]].' }];
+    if (R.fails.length) items.push({ type: 'note', warn: true, text: 'Code limit violated (NG): ' + R.fails.join(' ') });
+    secs.push({ title: 'Summary of results', subs: [{ title: 'Governing results', items }] });
+  }
+  /* ---------- 2. Project and inputs ---------- */
+  {
+    const subs = [], xN = nodeXs();
+    subs.push({ title: 'Project', items: [{ type: 'kv', rows: [['Project', p.name || '—'], ['Member / mark', p.member || '—'], ['Job #', p.job || '—'], ['Designer', (p.designer || '—') + (p.date ? ', ' + p.date : '')], ['Checked by', p.checker || '—'],
+      ['Codes', 'NDS 2018 (' + methTxt() + '), NDS Supplement 2018, ASCE 7-16 ' + (isLRFD() ? 'Sec. 2.3.1' : 'Sec. 2.4.1') + ', IBC 2018 Table 1604.3']] },
+      { type: 'note', text: 'Units: lb, ft, in., psi unless noted. Every value in this report is the value the tool computes on its result tabs (Design Values[[tab:dv| ↗]], Analysis Results[[tab:ana| ↗]], Bending[[tab:bend| ↗]], Shear[[tab:shear| ↗]], Bearing[[tab:bear| ↗]], Deflection[[tab:defl| ↗]]).' }] });
+    const sch = schematicSVG(), svg = (sch.querySelector && sch.querySelector('svg')) ? sch.querySelector('svg').outerHTML : '';
+    const gItems = [{ type: 'table', head: ['Span', 'From – to', 'Length (ft)', 'Type'], rows: M.geom.spans.map((s, i) => [String(i + 1), nodeN(i) + ' – ' + nodeN(i + 1), tbrCell(R.Ls[i], 2), (R.types[i] === 'free' || R.types[i + 1] === 'free') ? 'cantilever' : 'between supports']) },
+      { type: 'table', head: ['Support', 'x (ft)', 'Type', 'Bearing l_b (in.)', 'C_b permitted (≥ 3 in. from end)'], rows: M.geom.supports.map((s, j) => [nodeN(j), tbrCell(xN[j], 2), s.t === 'pin' ? 'pin / roller' : s.t === 'fixed' ? 'fixed' : 'free end', s.t === 'free' ? '—' : g4(s.lb), s.t === 'free' ? '—' : (s.cb ? 'yes' : 'no (end bearing)')]) },
+      { type: 'note', text: 'Member spacing s = ' + g4(M.geom.spacing) + ' in. (tributary width: [[tb/ld.t]]). Set on the Geometry input tab; the schematic is on the Schematic & Inputs tab[[tab:sch| ↗]].' }];
+    if (svg) gItems.push({ type: 'figure', svg, caption: 'Schematic (not to scale vertically; loads + down; point-load positions from the left end, node A)' });
+    subs.push({ title: 'Geometry and supports', items: gItems });
+    const lItems = [{ type: 'table', head: ['Load type', 'Area load (psf)', 'Line load w (plf)', isLRFD() ? 'C_D (ASD only; not used in LRFD)' : 'C_D (NDS 2018 Table 2.3.2)'], rows: ['D', 'L', 'Lr', 'S', 'W'].map(t => [t, g4(M.loads[t] || 0) + (t === 'D' && M.loads.selfWeight ? ' + self-weight' : ''), { t: f2(R.wu[t]), n: true, key: 'tb/ld.w' + t }, String(LOAD_CD[t])]) }];
+    if ((M.loads.points || []).length) lItems.push({ type: 'table', head: ['Point load', 'P (lb)', 'x (ft)', 'Type'], rows: M.loads.points.map((q, i) => ['P' + (i + 1), g4(q.mag), g4(q.loc), q.type || 'D']) });
+    lItems.push({ type: 'note', text: 'Point loads within d of a support (shear): ' + (dz.shearXd ? 'multiplied by x/d (NDS 2018 3.4.3.1(b)).' : 'at full value.') });
+    subs.push({ title: 'Loads', items: lItems });
+    const tyName = (TBC_MAT_TYPES.find(t => t[0] === mt.type) || [0, mt.type])[1];
+    const mrows = mt.type === 'glulam' ? [['Material type', tyName], ['Combination', mt.glulam.combo === 'Custom' ? 'custom values' : mt.glulam.combo], ['Species group', (GLULAM_GRP[glGrpOf(mt.glulam)] || {}).name || '?'], ['Section', 'b = ' + g4(R.b) + ' in., d = ' + g4(R.d) + ' in.' + (mt.glulam.customSize ? ' (custom)' : ' (' + g4(mt.glulam.nLam) + ' laminations)')]]
+      : mt.type === 'scl' ? [['Material type', tyName], ['Product', (SCL_KINDS[mt.scl.kind] || mt.scl.kind) + (mt.scl.name ? ' — ' + mt.scl.name : '')], ['Section', 'b = ' + g4(mt.scl.b) + ' in., d = ' + g4(mt.scl.d) + ' in.'], ['Size factor', 'C_V = (' + g4(mt.scl.dref) + '/d)^' + g4(mt.scl.n) + ' ≤ ' + g4(mt.scl.cvMax) + ' (manufacturer)']]
+      : [['Material type', tyName], ['Size', mt.size === 'Custom' ? 'Custom b = ' + g4(mt.customB) + ' in., d = ' + g4(mt.customD) + ' in.' : mt.size], ['Species / grade', mt.manual ? 'Manual reference values' : (mt.customMaterials || {})[mt.species] ? 'Custom species "' + mt.species + '"' : mt.species + ' (' + ((DEFAULT_SPECIES[mt.species] || {}).name || '?') + '), ' + ((GRADES_DB[mt.grade] || {}).name || mt.grade)]];
+    mrows.push(['Reference values', tbrPlain(R.src)], ['Orientation', dz.flatUse ? 'Flat (load on the wide face)' : 'Edgewise'], ['Wet service', dz.moisture === 'Wet' ? 'yes' : 'no'], ['Temperature', { Normal: 'T ≤ 100 °F', '100-125': '100–125 °F', '125-150': '125–150 °F' }[dz.temp] || dz.temp],
+      ['Incised', dz.incising ? 'yes' : 'no'], ['Repetitive member', dz.repetitive ? 'yes' : 'no'], ['End notch', (mt.notch || 0) > 0 ? g4(mt.notch) + ' in.' : 'none'],
+      ['Lateral support, top edge', dz.latTop === 'Supports' ? 'at supports only, l_u = ' + (dz.luTop > 0 ? g4(dz.luTop) + ' ft' : 'span length') : 'continuous'],
+      ['Lateral support, bottom edge', dz.latBot === 'same' ? 'same as top edge (earlier tool versions)' : dz.latBot === 'Supports' ? 'at supports only, l_u = ' + (dz.luBot > 0 ? g4(dz.luBot) + ' ft' : 'span length') : 'continuous'],
+      ['Creep factor K_cr', g4(dz.creep)], ['Deflection limits', 'L/' + g4(dz.deflLL) + ' live/snow, L/' + g4(dz.deflTL) + ' total'], ['Design method', dz.method === 'LRFD' ? 'LRFD (NDS 2018 Appendix N; floor live load from ' + (dz.lrfdLive === 'storage' ? 'storage, λ = 0.7' : 'occupancy, λ = 0.8') + ')' : 'ASD (NDS 2018)']);
+    subs.push({ title: 'Section, material and design settings', items: [{ type: 'table', head: ['Item', 'Value'], rows: mrows }] });
+    secs.push({ title: 'Project and inputs', subs });
+  }
+  /* ---------- 3. Section properties and loads ---------- */
+  {
+    const fl = R.flat, T = [];
+    T.push({ title: 'Section properties', ref: TB_NDS + '3.1.2' + (fl ? '; flat use: bending about the weak axis' : ''), res: /\.S$/, steps: [
+      tbrS({ id: 'sec.A', label: 'Gross area (b, d: ' + (R.isGL || R.isSCL || M.material.size === 'Custom' ? 'entered' : 'standard dressed size, NDS Supplement 2018 Table 1B') + ')', sym: 'A', eq: 'b\\,d', sub: g4(R.b) + ' \\times ' + g4(R.d), value: R.A, unit: 'in^{2}', d: 3, ref: TB_NDS + '3.1.2' }),
+      tbrS({ id: 'sec.S', label: 'Section modulus (bending axis; b_w = ' + (fl ? 'd' : 'b') + ', d_b = ' + (fl ? 'b' : 'd') + ')', sym: 'S', eq: '\\frac{b_{w} d_{b}^{2}}{6}', sub: '\\frac{' + g4(R.bw) + ' \\times ' + g4(R.dep) + '^{2}}{6}', value: R.S, unit: 'in^{3}', d: 3 }),
+      tbrS({ id: 'sec.I', label: 'Moment of inertia (bending axis)', sym: 'I', eq: '\\frac{b_{w} d_{b}^{3}}{12}', sub: '\\frac{' + g4(R.bw) + ' \\times ' + g4(R.dep) + '^{3}}{12}', value: R.I, unit: 'in^{4}', d: 3 })] });
+    const ls = [tbrS({ id: 'ld.t', label: 'Tributary width (member spacing s)', sym: 't', eq: '\\frac{s}{12}', sub: '\\frac{' + g4(R.spacing) + '}{12}', value: R.trib, unit: 'ft', d: 3 }),
+      tbrS({ id: 'ld.wsw', label: 'Self-weight' + (M.loads.selfWeight ? '' : ' (not included: input)'), sym: 'w_{sw}', eq: '\\frac{\\rho A}{144}', sub: M.loads.selfWeight ? '\\frac{' + g4(R.dens) + ' \\times ' + f3(R.A) + '}{144}' : '', value: R.w_self, unit: 'plf', d: 2, note: M.loads.selfWeight ? 'ρ = ' + g4(R.dens) + ' pcf (' + (R.userVals ? 'user-entered' : 'tool value for ' + (R.isGL ? 'the species group' : M.material.species)) + ').' : '' })];
+    ['D', 'L', 'Lr', 'S', 'W'].forEach(t => ls.push(tbrS({ id: 'ld.w' + t, label: 'Line load, ' + t, sym: 'w_{' + t + '}', eq: t === 'D' && M.loads.selfWeight ? 'p_{D}\\,t + w_{sw}' : 'p_{' + t + '}\\,t', sub: g4(M.loads[t] || 0) + ' \\times ' + f3(R.trib) + (t === 'D' && M.loads.selfWeight ? ' + ' + f2(R.w_self) : ''), value: R.wu[t], unit: 'plf', d: 2 })));
+    T.push({ title: 'Loads on the member', ref: 'statics', res: /\.wL$/, steps: ls });
+    secs.push({ title: 'Section properties and loads', subs: [{ title: 'Section properties and line loads', items: [tbrTopics(T)] }] });
+  }
+  /* ---------- 4. Design values ---------- */
+  {
+    const subs = [];
+    subs.push({ title: 'Reference design values', items: [
+      R.isGL ? { type: 'table', head: ['F_bx^+', 'F_bx^−', 'F_vx', 'F_c⊥x (tension face)', 'E_x', 'E_x,min'], rows: [[r.Fb, r.Fbn, r.Fv, r.Fcp, r.E, r.Emin].map(v => ({ t: g4(v), n: true }))] }
+        : { type: 'table', head: ['F_b', 'F_t', 'F_v', 'F_c⊥', 'F_c', 'E', 'E_min'], rows: [[g4(r.Fb), r.Ft ?? '—', g4(r.Fv), g4(r.Fcp), r.Fc ?? '—', g4(r.E), g4(r.Emin)].map(v => ({ t: String(v), n: true }))] },
+      { type: 'note', text: 'psi. Source: ' + tbrPlain(R.src) + (R.userVals ? '.' : ' (built-in value: verify against the printed NDS Supplement; every built-in value is listed with its table on the Reference Values tab[[tab:refv| ↗]]).') + ' F_t and F_c are listed only: this beam check has no axial load.' }] });
+    subs.push({ title: 'Adjustment factors (NDS 2018 Table ' + (R.isGL ? '5.3.1, glulam' : R.isSCL ? '8.3.1, SCL' : '4.3.1, sawn lumber') + ', ' + methTxt() + ')', items: [{ type: 'table', head: ['Factor', 'F_b', 'F_v', 'F_c⊥', 'E, E_min', 'Basis', 'Reference'], rows: factorRows().map(x => x.map(tbrPlain)) },
+      { type: 'note', text: 'C_L is worked per span and edge in §6 ([[tb/bd.CL]]); C_b per support in §8 ([[tb/br.Cb]]).' }] });
+    const sg = R.legacyBend ? 1 : gb.gbSign, T = [];
+    const fb = tbrFac(fbBase(sg), fbFacs(gb, gb.CL, gb.CV)), fv = tbrFac([R.isGL ? 'F_{vx}' : 'F_{v}', g4(r.Fv)], fvFacs(gv)), fc = tbrFac([R.isGL ? 'F_{c⊥x}' : 'F_{c⊥}', g4(r.Fcp)], fcpFacs(gc.gcJ));
+    const fe = tbrFac(['E', g4(r.E)], eFacs(false)), fm = tbrFac(['E_{min}', g4(r.Emin)], eFacs(true));
+    T.push({ title: 'Bending: F′_b for ' + gb.name, ref: tbrTbl(), steps: [tbrS({ id: 'dv.Fb', label: 'Adjusted bending design value, ' + gb.name + (R.isGL ? (sg > 0 ? ' (M > 0, F_bx^+)' : ' (M < 0, F_bx^−)') : ''), sym: 'F^{\\prime}_{b}', eq: fb.eq, sub: fb.sub, value: gb.Fb_p, unit: 'psi', d: 0, ref: tbrTbl(), note: 'C_L and C_V: §bd.CL' + (sawnOnly() ? '' : ', §bd.CV') + '.' })] });
+    T.push({ title: 'Shear: F′_v for ' + gv.name, ref: tbrTbl(), steps: [tbrS({ id: 'dv.Fv', label: 'Adjusted shear design value, ' + gv.name, sym: 'F^{\\prime}_{v}', eq: fv.eq, sub: fv.sub, value: gv.Fv_p, unit: 'psi', d: 1, ref: tbrTbl() })] });
+    T.push({ title: 'Bearing: F′_c⊥ at support ' + nodeN(gc.gcJ), ref: tbrTbl() + (isLRFD() ? ' (no λ)' : ' (no C_D)'), steps: [tbrS({ id: 'dv.Fcp', label: 'Adjusted compression perpendicular to grain, support ' + nodeN(gc.gcJ), sym: 'F^{\\prime}_{c⊥}', eq: fc.eq, sub: fc.sub, value: gc.Fcp_p, unit: 'psi', d: 1, ref: tbrTbl() })] });
+    T.push({ title: 'Stiffness: E′ and E′_min', ref: tbrTbl(), res: /\.Emin$/, steps: [tbrS({ id: 'dv.E', label: 'Adjusted modulus of elasticity (deflection' + (isLRFD() ? ', service loads' : '') + ')', sym: 'E^{\\prime}', eq: fe.eq, sub: fe.sub, value: R.E_p, unit: 'psi', d: 0, ref: tbrTbl() }),
+      tbrS({ id: 'dv.Emin', label: 'Adjusted E_min (beam stability)' + (isLRFD() ? ', incl. K_F φ_s' : ''), sym: 'E^{\\prime}_{min}', eq: fm.eq, sub: fm.sub, value: R.Emin_p, unit: 'psi', d: 0, ref: tbrTbl() })] });
+    subs.push({ title: 'Adjusted design values (governing combinations)', items: [tbrTopics(T), { type: 'note', text: 'Each combination has its own ' + (isLRFD() ? 'λ' : 'C_D') + ': the values of every combination are in §6–§8 (tables) and on the Design Values tab[[tab:dv| ↗]].' }] });
+    secs.push({ title: 'Design values', subs });
+  }
+  /* ---------- 5. Analysis ---------- */
+  {
+    const sj = R.supJ;
+    const rows = R.combos.map(c => ({ cls: c === gb || c === gv || c === gc ? 'gov' : '', cells: [c.name, String(c.TF), tbrCell(c.w, 1), ...sj.map(j => tbrCell(c.R[j], 0)), tbrCell(bendM(c), 0), tbrCell(c.Vd, 0), tbrCell(c.sumF, 0), tbrCell(c.sumR, 0)] }));
+    const eqOK = R.combos.every(c => Math.abs(c.sumR - c.sumF) <= 1e-6 * Math.max(1, Math.abs(c.sumF)));
+    secs.push({ title: 'Analysis', subs: [{ title: isLRFD() ? 'LRFD load combinations (ASCE 7-16 Sec. 2.3.1): actions and reactions' : 'ASD load combinations (ASCE 7-16 Sec. 2.4.1): actions and reactions', items: [
+      { type: 'table', wide: true, head: ['Combination', tfHead().replace(/<sub>(.*?)<\/sub>/, '_$1'), 'w (plf)', ...sj.map(j => 'R_' + nodeN(j) + ' (lb)'), 'M (ft-lb)', 'V (lb)', 'ΣF (lb)', 'ΣR (lb)'], rows },
+      { type: 'note', text: 'Bold = governing for bending, shear or bearing. ' + (isLRFD() ? 'λ is the time effect factor of the combination (NDS 2018 Table N3).' : 'C_D is that of the shortest-duration load present in the combination (NDS 2018 2.3.2).') + ' M = ' + (R.legacyBend ? 'largest |M|' : 'moment of the governing bending region') + '; V = design shear (NDS 2018 3.4.3.1). Statics: ΣR = ΣF in ' + (eqOK ? 'every combination.' : 'NOT every combination (check).') },
+      { type: 'note', text: (R.simple ? 'Simple span: closed-form statics.' : 'Continuous beam / cantilever: direct stiffness method, one E′I for the member (EI does not affect the reactions of a prismatic member).') + ' Shear and moment diagrams and the peak values of every combination: Analysis Results tab[[tab:ana| ↗]].' }] }] });
+  }
+  /* ---------- 6. Bending ---------- */
+  {
+    const c = gb, i = bSpan, sign = bSign, be = c.bend[i], Mv = bendM(c), T = [];
+    T.push({ title: 'Bending stress (demand)', ref: TB_NDS + '3.3.2, Eq. 3.3-2', steps: [tbrS({ id: 'bd.fb', label: (R.legacyBend ? 'Largest |M|' : sign > 0 ? 'Largest positive moment' : 'Largest negative moment') + ' in ' + spanLab(i) + ', ' + c.name + ': M = ' + f0(Mv) + ' ft-lb (' + bendLoc(c) + ')', sym: 'f_{b}', eq: '\\frac{M}{S}', sub: '\\frac{' + f0(Mv) + ' \\times 12}{' + f3(R.S) + '}', value: c.fb, unit: 'psi', d: 0, ref: TB_NDS + 'Eq. 3.3-2', note: 'S: §sec.S. M: Analysis (§5.1).' })] });
+    const st = stabFor(i, sign), s = st.s, CL = sign > 0 ? be.CLt : be.CLb, cl = [];
+    if (!st.applies) cl.push(tbrS({ id: 'bd.CL', label: 'Beam stability factor (' + st.edge + ' edge)', sym: 'C_{L}', eq: '', sub: '', value: CL, unit: '', d: 3, ref: TB_NDS + '3.3.3.1, 3.3.3.3', note: R.dep <= R.bw ? 'd ≤ b: C_L = 1.0 (NDS 2018 3.3.3.1).' : 'The ' + st.edge + ' (compression) edge is braced continuously: C_L = 1.0 (NDS 2018 3.3.3.3).' }));
+    else {
+      const Fbs = sign > 0 ? c.Fb_star : c.Fbn_star, rr = s.FbE / Fbs, fs = tbrFac(fbBase(sign), fbStarFacs(c));
+      const leEq = /^2\.06/.test(s.leRule) ? ['2.06\\,l_{u}', '2.06 \\times ' + f1(s.lu)] : /^1\.84/.test(s.leRule) ? ['1.84\\,l_{u}', '1.84 \\times ' + f1(s.lu)] : ['1.63\\,l_{u} + 3d', '1.63 \\times ' + f1(s.lu) + ' + 3 \\times ' + g4(R.dep)];
+      cl.push(tbrS({ id: 'bd.lu', label: 'Unbraced length of the ' + st.edge + ' edge (' + ((sign > 0 ? dz.luTop : dz.luBot) > 0 ? 'entered' : 'span length') + '), ' + spanLab(i), sym: 'l_{u}', eq: '', sub: '', value: s.lu, unit: 'in', d: 1 }),
+        tbrS({ id: 'bd.luD', label: 'Slenderness of the unbraced length', sym: '\\frac{l_{u}}{d}', eq: '', sub: '\\frac{' + f1(s.lu) + '}{' + g4(R.dep) + '}', value: s.luD, unit: '', d: 2 }),
+        tbrS({ id: 'bd.le', label: 'Effective length: ' + s.leRule, sym: 'l_{e}', eq: leEq[0], sub: leEq[1], value: s.le, unit: 'in', d: 1, ref: TB_NDS + 'Table 3.3.3' + (R.fn1 ? ' footnote 1' : '') }),
+        tbrS({ id: 'bd.RB', label: 'Slenderness ratio for bending members', sym: 'R_{B}', eq: '\\sqrt{\\frac{l_{e}\\,d}{b^{2}}}', sub: '\\sqrt{\\frac{' + f1(s.le) + ' \\times ' + g4(R.dep) + '}{' + g4(R.bw) + '^{2}}}', value: s.RB, unit: '', d: 2, ref: TB_NDS + 'Eq. 3.3-5', note: s.RB > 50 ? 'R_B > 50: not permitted (NDS 2018 3.3.3.7) — NG.' : 'R_B ≤ 50 (NDS 2018 3.3.3.7).' }),
+        tbrS({ id: 'bd.FbE', label: 'Critical buckling design value', sym: 'F_{bE}', eq: '\\frac{1.20\\,E^{\\prime}_{min}}{R_{B}^{2}}', sub: '\\frac{1.20 \\times ' + f0(R.Emin_p) + '}{' + f2(s.RB) + '^{2}}', value: s.FbE, unit: 'psi', d: 0, ref: TB_NDS + '3.3.3.8', note: 'E′_min: §dv.Emin.' }),
+        tbrS({ id: 'bd.Fbs', label: 'F_b times all factors except C_L, C_V' + (R.isGL ? ' and C_fu' : '') + ' (' + c.name + ')', sym: 'F_{b}^{*}', eq: fs.eq, sub: fs.sub, value: Fbs, unit: 'psi', d: 0, ref: TB_NDS + '3.3.3.8' }),
+        tbrS({ id: 'bd.CL', label: 'Beam stability factor (' + st.edge + ' edge in compression, ' + spanLab(i) + ')', sym: 'C_{L}', eq: '\\frac{1 + F_{bE}/F_{b}^{*}}{1.9} - \\sqrt{\\left(\\frac{1 + F_{bE}/F_{b}^{*}}{1.9}\\right)^{2} - \\frac{F_{bE}/F_{b}^{*}}{0.95}}', sub: '\\frac{1 + ' + f3(rr) + '}{1.9} - \\sqrt{\\left(\\frac{1 + ' + f3(rr) + '}{1.9}\\right)^{2} - \\frac{' + f3(rr) + '}{0.95}}', value: CL, unit: '', d: 3, ref: TB_NDS + 'Eq. 3.3-6', note: 'F_bE / F_b* = ' + f3(rr) + '; C_L ≤ 1.0.' }));
+    }
+    T.push({ title: 'Beam stability factor C_L', ref: TB_NDS + '3.3.3, Table 3.3.3', res: /\.CL$/, steps: cl });
+    if (!sawnOnly()) {
+      const CV = sign > 0 ? be.CVt : be.CVb, cv = [], gov = CV > 1 ? 'C_V > 1.0: C_L and C_V both apply (NDS 2018 8.3.6).' : (CL <= CV ? 'C_L' : 'C_V') + ' governs (C_L and C_V are not cumulative: the lesser applies).';
+      if (R.isGL) {
+        const z = sign > 0 ? be.zt : be.zb, x = R.glX;
+        if (!z) cv.push(tbrS({ id: 'bd.CV', label: 'Volume factor (no moment of this sign in the region)', sym: 'C_{V}', eq: '', sub: '', value: CV, unit: '', d: 3, ref: TB_NDS + '5.3.6' }));
+        else {
+          const raw = Math.pow(21 / z.Lz, 1 / x) * Math.pow(12 / R.dep, 1 / x) * Math.pow(5.125 / R.bw, 1 / x);   // display only, as the Bending tab (cvBlock)
+          cv.push(tbrS({ id: 'bd.Lz', label: 'Length between the points of zero moment (x₁ = ' + f3(z.xl) + ', x₂ = ' + f3(z.xr) + ' ft)', sym: 'L', eq: 'x_{2} - x_{1}', sub: f3(z.xr) + ' - ' + f3(z.xl), value: z.Lz, unit: 'ft', d: 3, ref: TB_NDS + '5.3.6' }),
+            tbrS({ id: 'bd.CV', label: 'Volume factor (' + (sign > 0 ? 'positive' : 'negative') + ' moment region, ' + spanLab(i) + '; x = ' + x + ')', sym: 'C_{V}', eq: '\\left(\\frac{21}{L}\\right)^{1/x}\\left(\\frac{12}{d}\\right)^{1/x}\\left(\\frac{5.125}{b}\\right)^{1/x} \\le 1.0', sub: '\\left(\\frac{21}{' + f3(z.Lz) + '}\\right)^{1/' + x + '}\\left(\\frac{12}{' + g4(R.dep) + '}\\right)^{1/' + x + '}\\left(\\frac{5.125}{' + g4(R.bw) + '}\\right)^{1/' + x + '}', value: CV, unit: '', d: 3, ref: TB_NDS + '5.3.6, Eq. 5.3-1', note: 'Product = ' + raw.toFixed(4) + (raw > 1 ? ' > 1.0, so C_V = 1.0' : '') + '. C_L = ' + f3(CL) + ': ' + gov }));
+        }
+      } else {
+        const raw = Math.pow(R.sclRef / R.dep, R.sclN);   // display only, as the Bending tab (cvBlock)
+        cv.push(tbrS({ id: 'bd.CV', label: 'Size factor of the manufacturer (n, d_ref, C_V,max user-entered)', sym: 'C_{V}', eq: '\\left(\\frac{d_{ref}}{d}\\right)^{n}', sub: '\\left(\\frac{' + g4(R.sclRef) + '}{' + g4(R.dep) + '}\\right)^{' + g4(R.sclN) + '}', value: CV, unit: '', d: 3, ref: TB_NDS + '8.3.6; manufacturer', note: 'Product = ' + raw.toFixed(4) + (raw > R.sclMax ? ' > ' + g4(R.sclMax) + ', so C_V = ' + g4(R.sclMax) : '') + '. C_L = ' + f3(CL) + ': ' + gov }));
+      }
+      T.push({ title: R.isGL ? 'Volume factor C_V (glulam)' : 'Size factor C_V (SCL)', ref: R.isGL ? TB_NDS + '5.3.6' : TB_NDS + '8.3.6', res: /\.CV$/, steps: cv });
+    }
+    const fb = tbrFac(fbBase(sign), fbFacs(c, c.CL, c.CV));
+    T.push({ title: 'Adjusted bending design value and check', ref: TB_NDS + '3.3.1; ' + tbrTbl(), steps: [
+      tbrS({ id: 'bd.Fbp', label: 'Adjusted bending design value (' + c.name + ', ' + tfP(c) + ')', sym: 'F^{\\prime}_{b}', eq: fb.eq, sub: fb.sub, value: c.Fb_p, unit: 'psi', d: 0, ref: tbrTbl(), note: R.isGL ? 'C_L and C_V are not cumulative: the lesser applies (NDS 2018 5.3.6).' : R.isSCL ? 'NDS 2018 8.3.6.' : 'Sawn lumber: no C_V.' }),
+      tbrS({ id: 'bd.r', label: 'Bending check', sym: '\\frac{f_{b}}{F^{\\prime}_{b}}', eq: '', sub: '\\frac{' + f0(c.fb) + '}{' + f0(c.Fb_p) + '}', value: c.r_b, unit: '', d: 3, ref: TB_NDS + '3.3.1', ok: c.r_b <= 1 })] });
+    const cvOn = !sawnOnly(), brows = [];
+    c.bend.forEach(e => { brows.push([spanLab(e.span), '+M (top)' + (R.isGL ? ', F_bx^+' : ''), tbrCell(e.Mp, 0), e.xp == null ? '—' : tbrCell(e.xp, 2), tbrCell(e.CLt, 3), ...(cvOn ? [tbrCell(e.CVt, 3)] : []), tbrCell(e.Fbp_t, 0), tbrCell(e.fbp, 0), tbrDC(e.rp)]);
+      brows.push([spanLab(e.span), '−M (bottom)' + (R.isGL ? ', F_bx^−' : ''), tbrCell(e.Mn, 0), e.xn == null ? '—' : tbrCell(e.xn, 2), tbrCell(e.CLb, 3), ...(cvOn ? [tbrCell(e.CVb, 3)] : []), tbrCell(e.Fbp_b, 0), tbrCell(e.fbn, 0), tbrDC(e.rn)]); });
+    const subs = [{ title: 'Bending check (governing combination ' + c.name + ')', items: [tbrTopics(T), { type: 'note', text: 'The same steps are on the Bending tab[[tab:bend| ↗]].' }] }];
+    if (R.nS > 1 || !R.legacyBend) subs.push({ title: 'Bending by span and sign (' + c.name + ')', items: [{ type: 'table', head: ['Span', 'Region', '|M| (ft-lb)', 'x (ft)', 'C_L', ...(cvOn ? ['C_V'] : []), 'F′_b (psi)', 'f_b (psi)', 'Ratio'], rows: brows },
+      { type: 'table', head: ['Span', 'top l_u (in.)', 'l_e', 'R_B', 'F_bE', 'bottom l_u (in.)', 'l_e', 'R_B', 'F_bE'], rows: R.stab.map((q, k) => [spanLab(k), tbrCell(q.top.lu, 1), tbrCell(q.top.le, 1), tbrCell(q.top.RB, 2), tbrCell(q.top.FbE, 0), tbrCell(q.bot.lu, 1), tbrCell(q.bot.le, 1), tbrCell(q.bot.RB, 2), tbrCell(q.bot.FbE, 0)]) },
+      { type: 'note', text: 'Top edge: ' + (R.stabilityApplies ? 'at supports only' : 'braced (C_L = 1.0)') + '; bottom edge: ' + (R.latBot === 'same' ? 'same as top edge' : (R.stabBot ? 'at supports only' : 'braced (C_L = 1.0)')) + '.' + (R.simple ? '' : ' Continuous beams and cantilevers use the general rule of NDS 2018 Table 3.3.3 footnote 1.') }] });
+    subs.push({ title: 'Bending ratio by combination', items: [{ type: 'table', wide: true, head: ['Combination', tfHead().replace(/<sub>(.*?)<\/sub>/, '_$1'), 'F_b* (psi)', 'Governing region', 'M (ft-lb)', 'C_L', ...(cvOn ? ['C_V'] : []), 'F′_b (psi)', 'f_b (psi)', 'Ratio'],
+      rows: R.combos.map(k => ({ cls: k === c ? 'gov' : '', cells: [k.name, String(k.TF), tbrCell(k.Fb_s, 0), bendLoc(k), tbrCell(bendM(k), 0), tbrCell(k.CL, 3), ...(cvOn ? [tbrCell(k.CV, 3)] : []), tbrCell(k.Fb_p, 0), tbrCell(k.fb, 0), tbrDC(k.r_b)] })) }] });
+    secs.push({ title: 'Bending', subs });
+  }
+  /* ---------- 7. Shear ---------- */
+  {
+    const c = gv, T = [];
+    const xdList = !c.xdUsed ? [] : (c.Pv || []).map((q, k) => q !== c.P[k] ? f0(c.P[k].mag) + ' lb at x = ' + f2(q.loc) + ' ft × ' + f3(q.mag / c.P[k].mag) + ' = ' + f0(q.mag) + ' lb' : null).filter(Boolean);
+    T.push({ title: 'Design shear and shear stress', ref: TB_NDS + '3.4.2, 3.4.3.1', res: /\.fv$/, steps: [
+      tbrS({ id: 'sh.V', label: c.vZone !== null ? 'Design shear at support ' + nodeN(c.vZone) + ' (uniform load within d ignored, point loads within d included), ' + c.name : 'Design shear: largest |V| at least d from each support face, ' + c.name, sym: 'V', eq: '', sub: '', value: c.Vd, unit: 'lb', d: 0, ref: R.shearXd ? TB_NDS + '3.4.3.1(a), (b)' : TB_NDS + '3.4.3.1(a)',
+        note: 'x = ' + f2(c.xV) + ' ft; d = ' + g4(R.dep) + ' in. = ' + f3(R.dep / 12) + ' ft. ' + (R.shearXd ? 'Point loads within d of a support multiplied by x/d (NDS 2018 3.4.3.1(b)): ' + (xdList.length ? xdList.join('; ') : 'not used in this combination') + '.' : 'Point loads within d of a support at full value (the x/d reduction of NDS 2018 3.4.3.1(b) is not used).') }),
+      tbrS({ id: 'sh.fv', label: 'Shear stress', sym: 'f_{v}', eq: '\\frac{3V}{2A}', sub: '\\frac{1.5 \\times ' + f0(c.Vd) + '}{' + f3(R.A) + '}', value: c.fv, unit: 'psi', d: 1, ref: TB_NDS + 'Eq. 3.4-2', note: 'A: §sec.A.' })] });
+    const fv = tbrFac([R.isGL ? 'F_{vx}' : 'F_{v}', g4(r.Fv)], fvFacs(c));
+    T.push({ title: 'Adjusted shear design value and check', ref: tbrTbl(), steps: [
+      tbrS({ id: 'sh.Fvp', label: 'Adjusted shear design value (' + c.name + ', ' + tfP(c) + ')', sym: 'F^{\\prime}_{v}', eq: fv.eq, sub: fv.sub, value: c.Fv_p, unit: 'psi', d: 1, ref: tbrTbl() }),
+      tbrS({ id: 'sh.r', label: 'Shear check (unnotched section)', sym: '\\frac{f_{v}}{F^{\\prime}_{v}}', eq: '', sub: '\\frac{' + f1(c.fv) + '}{' + f1(c.Fv_p) + '}', value: c.r_v1, unit: '', d: 3, ref: TB_NDS + '3.4.1', ok: c.r_v1 <= 1 })] });
+    if (R.hasNotch) T.push({ title: 'Notched ends (tension face at the end supports)', ref: TB_NDS + '3.4.3.2(a)' + (R.isGL ? '; 5.3.10; 5.4.4.1' : '; 4.4.3.2'), steps: [
+      tbrS({ id: 'sh.dn', label: 'Depth at the notch (n = ' + g4(R.notch) + ' in.; limit ' + (R.isGL ? 'min(d/10, 3 in.)' : 'd/4') + ' = ' + f2(R.notchLim) + ' in.' + (R.notch > R.notchLim ? ': exceeded, NG' : '') + ')', sym: 'd_{n}', eq: 'd - n', sub: g4(R.dep) + ' - ' + g4(R.notch), value: R.dn, unit: 'in', d: 3, ref: R.isGL ? TB_NDS + '5.4.4.1' : TB_NDS + '4.4.3.2' }),
+      tbrS({ id: 'sh.Cn', label: 'Notch factor', sym: 'C_{n}', eq: '\\left(\\frac{d_{n}}{d}\\right)^{2}', sub: '\\left(\\frac{' + f3(R.dn) + '}{' + g4(R.dep) + '}\\right)^{2}', value: R.Cn, unit: '', d: 3, ref: TB_NDS + 'Eq. 3.4-3' }),
+      tbrS({ id: 'sh.fvn', label: 'Shear stress at the notched end (R = largest |reaction| at a notched end support, ' + c.name + ')', sym: 'f_{v,n}', eq: '\\frac{3R}{2\\,b\\,d_{n}}', sub: '\\frac{1.5 \\times ' + f0(c.Rmax) + '}{' + g4(R.bw) + ' \\times ' + f3(R.dn) + '}', value: c.fvn, unit: 'psi', d: 1, ref: TB_NDS + 'Eq. 3.4-3' }),
+      tbrS({ id: 'sh.rn', label: 'Notched-end check', sym: R.isGL ? '\\frac{f_{v,n}}{F^{\\prime}_{v}\\,C_{n}\\,C_{vr}}' : '\\frac{f_{v,n}}{F^{\\prime}_{v}\\,C_{n}}', eq: '', sub: R.isGL ? '\\frac{' + f1(c.fvn) + '}{' + f1(c.Fv_p) + ' \\times ' + f3(R.Cn) + ' \\times ' + R.Cvr + '}' : '\\frac{' + f1(c.fvn) + '}{' + f1(c.Fv_p) + ' \\times ' + f3(R.Cn) + '}', value: c.r_vn, unit: '', d: 3, ref: TB_NDS + '3.4.3.2(a)', ok: c.r_vn <= 1 })] });
+    secs.push({ title: 'Shear', subs: [{ title: 'Shear check (governing combination ' + c.name + ')', items: [tbrTopics(T), { type: 'note', text: 'Shear ratio of the combination = the larger of the unnotched and notched-end ratios = ' + f3(c.r_v) + '. The same steps are on the Shear tab[[tab:shear| ↗]].' }] },
+      { title: 'Shear ratio by combination', items: [{ type: 'table', wide: true, head: ['Combination', tfHead().replace(/<sub>(.*?)<\/sub>/, '_$1'), 'V (lb)', 'x (ft)', 'f_v (psi)', 'F′_v (psi)', 'f_v/F′_v', ...(R.hasNotch ? ['R notch (lb)', 'f_v,n/(F′_v C_n)'] : []), 'Ratio'],
+        rows: R.combos.map(k => ({ cls: k === c ? 'gov' : '', cells: [k.name, String(k.TF), tbrCell(k.Vd, 0), tbrCell(k.xV, 2), tbrCell(k.fv, 1), tbrCell(k.Fv_p, 1), tbrCell(k.r_v1, 3), ...(R.hasNotch ? [tbrCell(k.Rmax, 0), tbrCell(k.r_vn, 3)] : []), tbrDC(k.r_v)] })) }] }] });
+  }
+  /* ---------- 8. Bearing ---------- */
+  {
+    const c = gc, j = c.gcJ, lb = R.lbs[j], Cb = R.Cbs[j], fc = tbrFac([R.isGL ? 'F_{c⊥x}' : 'F_{c⊥}', g4(r.Fcp)], fcpFacs(j));
+    const T = [{ title: 'Bearing area factor', ref: TB_NDS + '3.10.4, Eq. 3.10-2', res: /\.Cb$/, steps: [tbrS({ id: 'br.Cb', label: 'Bearing area factor, support ' + nodeN(j) + ' (l_b = ' + g4(lb) + ' in.)', sym: 'C_{b}', eq: R.cbOn[j] && lb < 6 ? '\\frac{l_{b} + 0.375}{l_{b}}' : '', sub: R.cbOn[j] && lb < 6 ? '\\frac{' + g4(lb) + ' + 0.375}{' + g4(lb) + '}' : '', value: Cb, unit: '', d: 3, ref: TB_NDS + 'Eq. 3.10-2',
+      note: R.cbOn[j] ? (lb < 6 ? 'Bearing ≥ 3 in. from the member end and l_b < 6 in.' : 'l_b ≥ 6 in.: C_b = 1.0.') : 'End bearing (less than 3 in. from the member end): C_b = 1.0.' })] },
+      { title: 'Adjusted compression perpendicular to grain', ref: tbrTbl() + (isLRFD() ? ' (no λ)' : ' (no C_D)'), steps: [tbrS({ id: 'br.Fcp', label: 'Adjusted compression perpendicular to grain, support ' + nodeN(j), sym: 'F^{\\prime}_{c⊥}', eq: fc.eq, sub: fc.sub, value: c.Fcp_p, unit: 'psi', d: 1, ref: tbrTbl() })] },
+      { title: 'Bearing stress and check', ref: TB_NDS + '3.10.2', steps: [
+        tbrS({ id: 'br.fcp', label: 'Bearing stress (R = reaction at support ' + nodeN(j) + ', ' + c.name + '; uplift taken as 0)', sym: 'f_{c⊥}', eq: '\\frac{R}{b\\,l_{b}}', sub: '\\frac{' + f0(c.Rbear) + '}{' + g4(R.bw) + ' \\times ' + g4(lb) + '}', value: c.fcp, unit: 'psi', d: 1, ref: TB_NDS + '3.10.2' }),
+        tbrS({ id: 'br.r', label: 'Bearing check', sym: '\\frac{f_{c⊥}}{F^{\\prime}_{c⊥}}', eq: '', sub: '\\frac{' + f1(c.fcp) + '}{' + f1(c.Fcp_p) + '}', value: c.r_c, unit: '', d: 3, ref: TB_NDS + '3.10.2', ok: c.r_c <= 1 })] }];
+    const rows = R.supJ.map(jj => {
+      const best = R.combos.reduce((a, k) => { const e = k.bear.find(q => q.j === jj); return e.r > a.e.r ? { k, e } : a; }, { k: R.combos[0], e: R.combos[0].bear.find(q => q.j === jj) });
+      const Rmin = Math.min(...R.combos.map(k => k.R[jj]));
+      return { cls: jj === j ? 'gov' : '', cells: [nodeN(jj), g4(R.lbs[jj]), R.cbOn[jj] ? 'yes' : 'no', tbrCell(R.Cbs[jj], 3), tbrCell(best.e.Fcp_p, 1), best.k.name, tbrCell(best.e.R, 0), tbrCell(best.e.fcp, 1), tbrDC(best.e.r), tbrCell(Rmin, 0, Rmin < 0 ? 'ng' : '')] };
+    });
+    secs.push({ title: 'Bearing', subs: [{ title: 'Bearing perpendicular to grain at support ' + nodeN(j) + ' (' + c.name + ')', items: [tbrTopics(T), { type: 'note', text: 'F_c⊥ is not adjusted by ' + (isLRFD() ? 'λ' : 'C_D') + ' (NDS 2018 Table 4.3.1). The same steps are on the Bearing tab[[tab:bear| ↗]].' }] },
+      { title: 'All supports (largest ratio over the combinations)', items: [{ type: 'table', wide: true, head: ['Support', 'l_b (in.)', '≥ 3 in. from end', 'C_b', 'F′_c⊥ (psi)', 'Governing combination', 'R (lb)', 'f_c⊥ (psi)', 'Ratio', 'R min (lb)'], rows },
+        { type: 'note', text: 'R min < 0 = net uplift in at least one combination: the bearing check uses only downward reactions; provide an uplift connection.' }] }] });
+  }
+  /* ---------- 9. Deflection ---------- */
+  {
+    const gLL = d.perSpan[d.spanLL], gTL = d.perSpan[d.spanTL];
+    const T = [{ title: 'Bending stiffness', ref: TB_NDS + '3.5.1', steps: [tbrS({ id: 'df.EI', label: 'Bending stiffness', sym: 'E^{\\prime}I', eq: '', sub: f0(R.E_p) + ' \\times ' + f3(R.I), value: R.E_p * R.I, unit: 'lb-in^{2}', d: 0, note: 'E′: §dv.E; I: §sec.I. ' + (R.simple ? 'Simple span: superposition of the uniform load and each point load (standard simple-beam expressions).' : 'Continuous beam / cantilever: chord between the nodal deflections of the stiffness solution + simple-beam deflection of the span’s own loads + effect of the end moments.') + ' Per load type (D, L, Lr, S) at the analysis stations; wind not included; shear deformation neglected.' })] },
+      { title: 'Live / snow deflection' + (R.nS > 1 ? ' (' + spanLab(d.spanLL) + ')' : ''), ref: 'IBC 2018 Table 1604.3', steps: [
+        tbrS({ id: 'df.LL', label: 'Largest transient deflection (case ' + d.trName + ')', sym: '\\Delta_{LL}', eq: '\\max(\\Delta_{L}, \\Delta_{Lr}, \\Delta_{S}, 0.75\\Delta_{L} + 0.75\\Delta_{Lr}, 0.75\\Delta_{L} + 0.75\\Delta_{S})', sub: '', value: d.Dtr, unit: 'in', d: 3 }),
+        tbrS({ id: 'df.limLL', label: 'Limit (L = ' + (gLL.cant ? 'twice the cantilever length, IBC 2018 Table 1604.3 footnote h' : 'span length') + ')', sym: '\\frac{L}{n_{LL}}', eq: '', sub: '\\frac{' + f1(gLL.Lref) + '}{' + g4(d.LLdiv) + '}', value: d.LLlim, unit: 'in', d: 3, ref: 'IBC 2018 Table 1604.3' }),
+        tbrS({ id: 'df.rLL', label: 'Live / snow deflection check (L/' + f0(gLL.Lref / d.Dtr) + ')', sym: '\\frac{\\Delta_{LL}}{L/n_{LL}}', eq: '', sub: '\\frac{' + f3(d.Dtr) + '}{' + f3(d.LLlim) + '}', value: d.r_dLL, unit: '', d: 3, ref: 'IBC 2018 Table 1604.3', ok: d.r_dLL <= 1 })] },
+      { title: 'Total deflection with creep' + (R.nS > 1 ? ' (' + spanLab(d.spanTL) + ')' : ''), ref: TB_NDS + '3.5.2, Eq. 3.5-1; IBC 2018 Table 1604.3', steps: [
+        tbrS({ id: 'df.T', label: 'Total deflection (K_cr = ' + g4(d.Kcr) + ' on the dead-load deflection; Δ_D largest = ' + f3(d.dD) + ' in.)', sym: '\\Delta_{T}', eq: 'K_{cr}\\,\\Delta_{D} + \\Delta_{LL}', sub: g4(d.Kcr) + '\\,\\Delta_{D} + \\Delta(\\text{' + tbrTx(d.totName) + '})', value: d.Dtot, unit: 'in', d: 3, ref: TB_NDS + 'Eq. 3.5-1', note: 'The largest value over the span of K_cr Δ_D(x) + Δ_LL(x) at the analysis stations (not the sum of the two maxima). K_cr applies to the dead load only.' }),
+        tbrS({ id: 'df.limTL', label: 'Limit (L = ' + (gTL.cant ? 'twice the cantilever length' : 'span length') + ')', sym: '\\frac{L}{n_{TL}}', eq: '', sub: '\\frac{' + f1(gTL.Lref) + '}{' + g4(d.TLdiv) + '}', value: d.TLlim, unit: 'in', d: 3, ref: 'IBC 2018 Table 1604.3' }),
+        tbrS({ id: 'df.rTL', label: 'Total deflection check (L/' + f0(gTL.Lref / d.Dtot) + ')', sym: '\\frac{\\Delta_{T}}{L/n_{TL}}', eq: '', sub: '\\frac{' + f3(d.Dtot) + '}{' + f3(d.TLlim) + '}', value: d.r_dTL, unit: '', d: 3, ref: TB_NDS + '3.5.2; IBC 2018 Table 1604.3', ok: d.r_dTL <= 1 })] }];
+    secs.push({ title: 'Deflection', subs: [{ title: 'Deflection checks (service loads)', items: [tbrTopics(T), { type: 'note', text: 'The deflected shapes are plotted on the Deflection tab[[tab:defl| ↗]].' }] },
+      { title: 'Deflection by span', items: [{ type: 'table', wide: true, head: ['Span', 'L for limit (in.)', 'Δ_D (in.)', 'LL case', 'Δ_LL (in.)', 'L/n_LL (in.)', 'Ratio', 'TL case', 'Δ_T (in.)', 'L/n_TL (in.)', 'Ratio'],
+        rows: d.perSpan.map(e => [spanLab(e.span) + (e.cant ? ' (cantilever)' : ''), tbrCell(e.Lref, 1), tbrCell(e.dD, 3), e.trName, tbrCell(e.Dtr, 3), tbrCell(e.LLlim, 3), tbrDC(e.r_dLL), e.totName, tbrCell(e.Dtot, 3), tbrCell(e.TLlim, 3), tbrDC(e.r_dTL)]) }] }] });
+  }
+  /* ---------- 10. Notes and references ---------- */
+  {
+    const items = [];
+    if ((p.notes || '').trim()) items.push({ type: 'note', text: 'Project notes and assumptions (input): ' + String(p.notes).trim().replace(/\s*\n\s*/g, ' / ') });
+    R.fails.forEach(m => items.push({ type: 'note', warn: true, text: 'Code limit violated: ' + m }));
+    R.notes.concat(R.adv).forEach(m => items.push({ type: 'note', warn: true, text: 'Note: ' + m }));
+    if (!items.length) items.push({ type: 'note', text: 'No notes.' });
+    secs.push({ title: 'Notes and references', subs: [{ title: 'Notes', items }, { title: 'Codes and references cited', items: [{ type: 'table', head: ['Reference', 'Provisions used'], rows: tbcRefs({}).map(x => x.map(tbrPlain)) }] }] });
+  }
+  return { title: 'Timber Beam Check — Calculation Report', subtitle: (p.name || 'Untitled') + (p.member ? ' — ' + p.member : ''), code: 'NDS 2018 (' + methTxt() + ') · NDS Supplement 2018 · ASCE 7-16 · IBC 2018',
+    info: [['Project', p.name], ['Project No.', p.job], ['Calculated by', p.designer], ['Date', p.date || today], ['Checked by', p.checker], ['Checked date', '']],
+    head: { left: 'Project No. ' + (p.job || '—') + ' — ' + String(p.member || p.name || 'Timber beam').slice(0, 40), right: 'Computed: ' + (p.designer || '—') + ' ' + (p.date || today) + ' · Checked: ' + (p.checker || '—'), foot: (p.name || 'Untitled') + ' (Timber Beam Check)' },
+    sections: secs };
+}
+function buildReport(pg) {
+  if (!window.SharedReport || !window.SharedSteps) { pg.appendChild(el('div', 'errBox', 'shared/report.js or shared/steps.js is not loaded: keep the shared folder next to this file.')); TBRP.api = null; TBRP.doc = null; return; }
+  let Mo;
+  try { Mo = tbrRich(tbrModel()); } catch (e) { pg.appendChild(el('div', 'errBox', 'Report error: ' + esc(e && e.message))); TBRP.api = null; TBRP.doc = null; console.error(e); return; }
+  const tb = $('tabBar'), stick = tb && getComputedStyle(tb).position === 'sticky' ? tb.offsetHeight : 0;
+  TBRP.api = SharedReport.mount(pg, Mo, { closed: TBRP.closed, onGoto: tbrGoto, stick });
+  TBRP.doc = TBRP.api.doc;
+}
+/* [[tab:…]] links of the report: an output tab (as its tab button) */
+function tbrGoto(name) {
+  if (!OUT_TABS.some(t => t[0] === name)) return;
+  M.ui.outTab = name; autosave(); buildTabBar(); renderTab(); $('outputPanel').scrollTop = 0;
+  if ($('outputPanel').scrollHeight <= $('outputPanel').clientHeight + 1) window.scrollTo(0, $('tabBar').getBoundingClientRect().top + window.scrollY - 6);
+}
+/* Ctrl+P while the Report tab is shown prints the report alone (shared/report.js print layout and running header); PRINT_CSS hides
+   #app in print, so the report goes into #rp-print. From any other tab Ctrl+P is unchanged. */
+window.addEventListener('beforeprint', () => {
+  if (!TBRP.doc || curTab() !== 'rpt' || document.body.classList.contains('rp-printing') || $('printReport')) return;
+  let box = $('rp-print'); if (!box) { box = document.createElement('div'); box.id = 'rp-print'; document.body.appendChild(box); }
+  box.innerHTML = '<div class="rp"><article class="rp-doc">' + SharedReport.html(TBRP.doc, { lazy: false }) + '</article></div>';
+  document.body.classList.add('rp-printing');
+});
+
```

## 2026-11-02 — PR: [#682](https://github.com/mlococo88/All-Structural/pull/682) — PLIB: "Saved projects…" dialog (Open / Rename / Duplicate / Delete) and Undo / Redo   [display and storage only]
- **Before:** Project tab → Saved projects (this browser): Save (under Project name), drop-down + Open / Delete (`tbc_projects_v1`,
  `{ name: { t, d: M } }`); Project file: Open file / Save file / New project; header Open file… / Save file. No rename, no duplicate, no undo.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`: after the `lsSet` added `if (TBPL) TBPL.soon();`; right after it `var TBPL`, `function tbPlibInit()`, `function tbPlibButton()`
    (anchor `/* PLIB (2026-11-02): saved-project dialog and Undo / Redo`): history over `M` without `M.ui` (output tab, diagram combination,
    print options are not steps); `set` = `tbcMigrate()` of the step with the current `M.ui`, then `fullRebuild()`; `mapStore(localStorage,
    LS_PROJ, { unpack: d, time: t })`; dialog `open` = `loadModel()`; a rename of the open project (Project name = old name) sets Project name
    to the new name (Save stores under Project name). Header buttons Undo, Redo before Print report.
  - `buildProjectPane()`, anchor `row.appendChild(sel); row.appendChild(ld); row.appendChild(del);`: after the `if (names.length)` block,
    `{ const lb = tbPlibButton(); if (lb) row.appendChild(lb); }   /* PLIB */`.
  - `tbcInit()`: `tbPlibInit();` before `fullRebuild();`, and `if (TBPL) TBPL.h.reset();` after it.
- **Saved data:** keys `tbc_projects_v1`, `tbc_autosave_v1` and their formats unchanged; no new key.
- **How verified:** `node tests/smoke/project-library.mjs --tool timber`: ALL PASS (`TBC.res`, every computed result, identical to
  origin/main on load, after an input change, reopened on main's storage and opened from the dialog; Undo / Redo / Ctrl+Z / Ctrl+Y exact;
  dialog byte-identical; quota; 390 px; no new console errors). `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** loads are entered directly (D, L, L_r, S, W line loads and point loads); nothing added.

## 2026-11-02 — PR: claude/report-retire-timber, PR #696: https://github.com/mlococo88/All-Structural/pull/696 (TBRX: the D11 print report and its print dialog retired after porting what the Report tab lacked; optional appendices; Print report, Ctrl+P and the browser's Print print the Report from every tab; display only, no result change)

### TBRX-1. Content of the print report ported into the Report tab   [display] [no result change]
- **Engineer decision (2026-11-02):**
  - port the print dialog's three optional sections (Reference values, Validation, Method and manual) into the Report as optional appendices, with checkboxes that are off by default, as in the dialog;
  - port the diagrams, the support-reaction sums and the bearing-ratio column;
  - then retire the old report;
  - leave `M.ui.print` untouched, or map it to the new checkboxes only if that changes no saved format.
- **Compared:** the print report (`buildPrintReport({noPrint:true})` → `#printReport`) on origin/main against the Report tab (`tbrModel()`, Print report → `#rp-print`) on the branch.
  - Cases: def (2x10 DF-L No.2, default); glu (two-span glulam 24F-1.8E, LRFD, 1.5 in. end notch, point load, project fields); sawn2 (2x12 SS, wet, incised, not repetitive, D + S). Each case was run with the dialog's default selection, and def also with all three optional sections ticked.
  - A number counts as present when the Report shows the same value (the same digits, or more digits that round to it).
  - Plotly was served from the test kit (plotly.js 2.27.0 in place of plotly-basic 2.35.2, test-only), so that both reports have the diagrams.
- **Missing before the port:** 15 / 35 / 19 numbers (def / glu / sawn2), not counting the old section numbers. They were:
  - the all-combinations table with f_b/F′_b, f_v/F′_v and f_c⊥/F′_c⊥ (Summary tab);
  - the peak values by combination (+M, −M, V design and their x; Analysis Results tab);
  - ΣF / ΣR shown to 0.1 lb;
  - "R_B ≤ 50" (the Code limits line);
  - the tabs' notes (lateral-support rule 2.06 l_u / 1.63 l_u + 3d / 1.84 l_u, the deflection method, uplift, K_cr, …);
  - the V, M and deflection diagrams;
  - with the optional sections ticked, the whole Reference values, Validation and Method and manual pages.
- **Ported (anchor `TBRX (2026-11-02): what the retired print report printed`, before `tbrGoto`):**
  - **Builders.** New `tbrBuildPage(id)` runs a tab's own builder (`BUILDERS()[id]`, as the print report did) into an off-screen node; `PLOTQ` and `__secNum` are saved and restored, so the live tab is untouched.
  - **Converters.** New `tbrDomTable`, `tbrDomItems` and `tbrDomSubs` turn the builder output into report items, in order:
    - tables (`tr.gov` / `.inuse` highlighted);
    - boxes and paragraphs as notes (`.warnBox` / `.errBox` in warning style);
    - list items as notes.
    - Worked equations and plot holders are left out: the Report has its own steps.
  - **Harvest.** New `tbrHarvest()`, cached per result `R`, collects:
    - the Summary tab's all-combinations table (card `sumCombos`), added to §1 as its own subsection;
    - the Analysis Results tab's peak values (card `anaPeaks`), added to §5;
    - each result tab's `.hint` / `.note` / `.warnBox` texts, prefixed with their card title, added as "Notes on the X tab" subsections. A note is left out when every sentence of it is already in the report.
  - **Diagrams.** New `tbrImages()` makes `Plotly.toImage` PNGs (900 × 260, as the print report) of `figV(diagCombo())`, `figM(diagCombo())` and `figD()`, cached per result and diagram selection, then rebuilds the Report when shown. They appear in §5 "Shear and moment diagrams" and in Deflection "Deflected shapes".
  - **Appendices.** New `tbrApx(id)` / `TBR_APX`: "Appendix A — Reference values (built-in tables)", "Appendix B — Validation" and "Appendix C — Method and manual", inserted after "Notes and references" when ticked.
    - The checkboxes are in the report bar (`opt.controls` of shared/report.js), labelled "Appendices:", and are off by default (`PR_DEFAULT`).
    - Ticking one writes `M.ui.print.refv` / `.val` / `.man` and autosaves, exactly as the print dialog did: the same field, the same keys and values, so no format change and no migration. An existing save's choices show as ticked.
    - The other dialog keys (`sum` … `defl`) are left as saved and are no longer read: the Report always has every main section.
    - References: `tbcRefs({})` → `tbcRefs(tbrApxSel())`, so the AISC Table 3-23 row appears with the Validation appendix, as in the print report.
  - **Model edits.** `tbrModel()`, Analysis table: `tbrCell(c.sumF, 0), tbrCell(c.sumR, 0)` → `tbrCell(c.sumF, 1), tbrCell(c.sumR, 1)` (0.1 lb, as the Analysis Results tab). Summary: the note "Code limits: none violated (R_B ≤ 50, NDS 2018 3.3.3.7; end-notch depth, NDS 2018 4.4.3.2 / 5.4.4.1)." when there are no failures (the print report's result line). `buildReport(pg)`: `tbrModel()` → `tbrModel(); tbrAddPorted(Mo);` before `tbrRich`.
- **After the port:** in all cases (and with all appendices on), no number of the print report is missing from the Report apart from:
  - its section numbers;
  - the percentage "44.9 %" next to the ratio 0.449;
  - E′I in scientific notation (1.5829 × 10⁸): the Report shows 158,290,625.

### TBRX-2. Print report and dialog removed; Print prints the Report from every tab   [display]
- **Removed:**
  - `PRINT_CSS` (and its injection in `tbcInit`), `PR_LABELS`, `openPrintDialog()`, `tbcPageCSS()`, `tbcApplyPageCSS()`, `tbcResultRows()`, `tbcResultBlock()` and `async buildPrintReport()`;
  - the CSS rule `#printReport{display:none}`;
  - `buildPrintReport` from the `window.TBC` test hook. No test uses it: `tests/bpad-*.mjs` call Base Plate's own function.
- **Kept:** `PR_DEFAULT` (the appendix defaults) and `tbcRefs`.
- **Changed:**
  - `$('btnPrint')` ("Print report"): `openPrintDialog` → `tbrPrintAny()`. It shows the Report tab, waits for the diagram images, then calls `TBRP.api.print()`. Without the shared files it calls `window.print()`.
  - New `tbrPrintPrep()`: from another tab it sets `M.ui.outTab = 'rpt'` without autosaving, so the saved tab never changes, and remembers the tab in `TBRP_BACK`.
  - New `afterprint` handler: restores that tab.
  - New inline `<script>` before `shared/steps.js`: `beforeprint` → `tbrPrintPrep()`. It is registered before shared/report.js's own listener, so the running header is set for Ctrl+P and the browser's Print.
  - The Report's `beforeprint` handler: the `|| $('printReport')` guard dropped.
  - The `a.wkA` click guard `a.closest('#printReport')` dropped.
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4). ΣF / ΣR are shown to 0.1 lb instead of 1 lb; the values are the same.
- **Saved data:** no key or format change. `M.ui.print` keeps its keys; only `refv` / `val` / `man` are written, by the checkboxes, as by the dialog before.
- **How verified:**
  - `node tests/check-syntax.mjs "Timber Beam Check.html"`: pass.
  - origin/main vs branch, three cases:
    - `TBC.res` (JSON), the text of the 11 result tabs, localStorage (`tbc_autosave_v1`) and page text: identical;
    - console errors: identical (blocked fonts).
  - Report: 0 unresolved references, no NaN / undefined. All three appendices build (report text 21 k → 54 k characters). The three diagram images are present.
  - Print routing, headless, from each of the 12 tabs, by `beforeprint` and by the Print report button: `#rp-print` holds the Report, the running header is set, and the tab of before comes back after `afterprint`.
- **Other copies:** none.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'timber-beam-check', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/timber-beam-check/<name>.json`: `toFile` = `item.d` (`stampVersion()`, the export), indent 2. **Download (fromFile):** any JSON object; stored as `{t: Date.now(), d: file}`; Open then goes through the dialog's existing `open`.
- **Saved data:** `tbc_projects_v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-timber (PR #827: https://github.com/mlococo88/All-Structural/pull/827) (TBHD: compact header; title block and shared-info buttons moved to the Project input tab, header Open / Save file into the Project file card; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the file / hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, `data-fkey`, listener and saved field is the same):
  - `#hdr`: before title row (title, by-line, All tools; `.hdrBtns` Open file…, Save file, Undo / Redo (inserted by the PLIB block before Print report), Print report), `#projGrid` (7 fields), `#projShare` (Use / Share project info). After: title row with `.hdrBtns#hdrActs` (`#hdrProj` "Project: <project> · <job #>" link, Undo / Redo, Print report).
  - `#inputPanel` starts with `<div id="prjPane">`: "Title block" (`#projGrid`, 2 columns, hint) and "Shared project info" (`#projShare`: `#btnUseShared`, `#btnShare`, hint). Moved buttons get `class="btn sm"`.
  - `#btnOpenHdr` / `#btnSaveHdr` (still wired once by `wireFile()`) move to a hidden `#tbcFileHold` after the header, labelled "⬆ Open file…" / "⬇ Save file" with `class="btn sm"`. `buildProjectPane()`'s "Project file" card (anchor `/* TBHD: the header's Open file / Save file`) uses those two nodes instead of creating a second pair (it still creates its own if they are missing); New project is unchanged.
  - `rebuildInputs()`: `const PJ=$('prjPane')` and the two file buttons parked in `#tbcFileHold` before `P.innerHTML=''`; `panes.project.appendChild(PJ)` before `buildProjectPane(panes.project)`.
  - New `tbHdrProj()` (anchor `function tbHdrProj() {`): `M.project.name · M.project.job` or "(untitled: enter it in the Project tab)"; called at the end of `buildProjHeader()` and on any `input` in `#inputPanel`. `#hdrProj` click: `inTabSelect('project', true)`, focus Project (at 820 px and below the input tabs are scrolled into view first).
  - CSS (anchor `/* TBHD (2026-11-05)`): the dark `#projShare` header button rules replaced by `#hdrActs`, `#hdrProj`, `#prjPane` and `#inputPanel #projGrid` rules.
- **Decisions (pending engineer review):** the project line shows Project · Job #. The header's Open file / Save file duplicated the Project file card's own pair, so the header nodes now are that card's buttons (one pair on the page). Undo / Redo stay in the header.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Barn", "Header H-2", "Town of Acton", "J-4471", "MJL", "ABC", "2026-11-05"):
  - `TBC.res`, every localStorage key and the Report tab text: identical; every typed value except Client is in the Report (Client is not printed on main either).
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the shared fields; reload of the autosave identical;
  - header shows "Project: Route 6 Barn · J-4471"; the link opens the Project tab with Project focused (1920 and 390 px);
  - after `fullRebuild()` the Project file card holds `#btnOpenHdr` / `#btnSaveHdr` (one of each on the page); Save file downloads once and Open file opens one file chooser;
  - `project-library --tool timber`, `github-sync-tools --tool timber`, `check-syntax`: pass; no sideways scroll on any input tab at 390 / 768 px; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-06 — PR: claude/standard-save-timber (PR #853: https://github.com/mlococo88/All-Structural/pull/853) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save roll-out after the Spread Footing pilot #837). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Header (`#hdrActs`):** before: `Project: <project> · <job #>` (read-only link) · Undo · Redo · Print report. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · Undo · Redo · **Save (Ctrl+S)** · Saved projects… · Print report. `#hdrProj` is hidden (`hidden`; its updater unchanged).
- **Project tab:** a new first section **"Save and open"** in the static `#prjPane` (`#tbSaveCard`, survives `rebuildInputs()`): status line; Save · Save as… · Saved projects… · New; "File on this computer": **Export JSON** · **Import JSON** (`#btnSaveHdr` / `#btnOpenHdr`, same handlers; were ⬇ Save file / ⬆ Open file…); the two hint lines and the earlier-version hint (was under "Project file"). Removed from `buildProjectPane()`: "Saved projects (this browser)" (Name = Project, Save, drop-down, Open, Delete, Saved projects…, storage hint) and "Project file" (Open file… / Save file / New project). `rebuildInputs()` (anchor `const fh = $('tbcFileHold')`) no longer parks the two file buttons in `#tbcFileHold` once they are in the card. CSS `#tbSaveCard .spCard{font-family:var(--font-ui);font-size:9pt}`. Method tab "Files:" wording: "Save file writes …" → "Export JSON writes …".
- **Code (`tbPlibInit`, anchor `/* STDS (2026-11-06): the standard save`):** `projectBar({ store: mapStore(localStorage,'tbc_projects_v1', unpack d), snapshot: canon(M with version stamped, without ui) (as Undo / Redo), snapOf: the same for tbcMigrate(saved d).model (as loadModel leaves it), save(n): p[n] = { t: Date.now(), d: copy of stampVersion() }; setProjects (the old Save's write), open: loadModel (as before), newProject: M = tbcDefaultModel(); fullRebuild() (was "New project"), displayName: M.project.name, exportFile (Save as → File: saveFile() under that name), importFile: #tbcFile, fileButtons, header: before Print report, chip before Undo, card: #tbSaveCard, renamed: the Project field follows a rename of the open project (as before), cloud: <unchanged GHS ctx.cloud> })`. `TBPL = { h, store, dlg, soon, pb }`. `openFileText`: after a successful `loadModel(d)`, `TBPL.pb.setCurrent(null)` (an imported file is not the open saved project). `#btnOpenHdr` → `TBPL.pb.importJSON()` (asks first on unsaved changes).
- **Behaviour changes (asked for):** Save saves to the open saved project (was: under the Project field, with a "Replace?" confirm); with none open it is Save as (name and where). A new duplicate name at Save as is blocked ("Replace it"); Delete only in Saved projects…; Open / New / Import ask first only on unsaved changes (New always asked before); Ctrl+S / Ctrl+Shift+S.
- **Decision (pending engineer review):** the open project's name is kept in the page (found again by content after a reload) instead of being the title block's Project field, so a save never changes a printed field. The header's read-only Project / Job # line is hidden (the chip names the open project).
- **Saved data (§5):** `tbc_projects_v1` ({ name: { t, d } }), `tbc_autosave_v1` unchanged; Export JSON / GitHub file format unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change: `TBC.res` identical (0 differences), `tbc_autosave_v1` identical, Export JSON text identical (2,002 chars, time stamps aside), Report tab text identical (26,806 chars), no console errors. Probe: save → saved; change → unsaved; Ctrl+S saves with no dialog; every input tab, output tab and section toggle leaves "saved"; Open, reload: saved; New → the defaults, not saved. `project-library --tool timber` ALL PASS; `github-sync-tools --tool timber`, `standard-save` (8 / 8), `github-sync` (13 / 13), `home-projects`, `home-sync`: pass; engine `project-registry`, `github-sync`, `projects` pass; `check-syntax` pass. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.
## 2026-11-06 — PR: claude/hdrs-timber (PR #893: https://github.com/mlococo88/All-Structural/pull/893) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header: ref ? ref.parentNode : null, chipBefore: bu, headerBefore: ref, card: $('tbSaveCard'),` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById("hdrProj"); if(a) a.click(); }, chipHint:"the Project tab (Save and open)",`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Undo · Redo · Save · Saved projects… · Print report; chip click = Saved projects… dialog. **After:** chip · Undo · Redo · Print report; chip click = the Project input tab (the "Save and open" card on screen), through the click handler of the hidden header link `#hdrProj` (reused). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (1), page text (7773 chars), Export JSON (2002 chars identical) and the printed report text (print media, 22204 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "Timber Beam Check.html"`; `node tests/smoke/project-library.mjs --tool timber`; `node tests/smoke/github-sync-tools.mjs --tool timber`; `node tests/smoke/home-projects.mjs --tool timber`: pass.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/timber-kcr (PR #1008: https://github.com/mlococo88/All-Structural/pull/1008) (TBK1: creep factor K<sub>cr</sub> = 2.0 in wet service)   [calc change] [MORE conservative]

Line numbers are approximate; search for the anchor text. Code sites are tagged `TBK1`.

### TBK1. K<sub>cr</sub> follows the service condition (review finding H2)

- **Where:** `tbcRun`, deflection block. Anchor: `const KcrIn = num(dz.creep) > 0 ? dz.creep : 0;` (replaces `const Kcr = num(dz.creep) > 0 ? dz.creep : 1.5;`). Also: the K<sub>cr</sub> input hint (`fRow(body, 'Creep factor K<sub>cr</sub>'`), the Deflection card's "where" row (`'NDS 3.5.2 (1.5 seasoned, dry; 2.0 wet or unseasoned) '`), the "Creep factor" rows of the Design values input table and of the Report's input table (`['Creep factor K<sub>cr</sub>', R.ok && dz.moisture === 'Wet' && R.Kcr !== dz.creep ?` and `['Creep factor K_cr', R.ok && dz.moisture === 'Wet' && …`), and a new Validation group "7. TBK1" (4 benchmarks; 102 → 106, all match).
- **Problem:** K<sub>cr</sub> was the user value (default 1.5) whatever the service condition. Ticking Wet service reduced E by C<sub>M</sub> but kept K<sub>cr</sub> = 1.5, so the total (long-term) deflection was unconservative by 0.5 Δ<sub>D</sub> in wet service.
- **Governing provision:** NDS 2018 3.5.2 (Eq. 3.5-1): K<sub>cr</sub> = 1.5 for seasoned lumber, glulam and SCL in dry service, 2.0 for unseasoned lumber and for wet service. **Verify against NDS 2018 (not in references).** IBC 2018 Table 1604.3 footnote d (checked in `2018_IBC.pdf`) agrees in substance: for members not dry at installation or not used in dry conditions, the creep component is estimated as the immediate D deflection (i.e. K<sub>cr</sub> − 1 = 1.0).
- **Before:**
  ```js
    const Kcr = num(dz.creep) > 0 ? dz.creep : 1.5;
  ```
- **After:**
  ```js
    const KcrIn = num(dz.creep) > 0 ? dz.creep : 0;
    const Kcr = wet && (KcrIn === 0 || KcrIn === 1.5) ? 2.0 : (KcrIn || 1.5);
    if (wet && KcrIn === 1.5) adv.push('Wet service: creep factor K_cr = 2.0 used (NDS 3.5.2, verify against NDS 2018 (not in references); IBC 2018 Table 1604.3 footnote d). The K_cr input holds 1.5, the dry-service default used for wet service too before 2026-11-07; enter another value to override.');
    if (!wet && cat === 'timber' && KcrIn !== 2.0) adv.push('Timbers (5 in. and thicker) are often surfaced green: if this member is unseasoned (not dry at installation), NDS 3.5.2 gives K_cr = 2.0. Enter 2.0 in the creep factor if so.');
  ```
  (`wet` is the existing `const wet = dz.moisture === 'Wet';`.) Input hint before: "…(NDS 3.5.2: 1.5 for seasoned lumber in dry service). 0 or blank = 1.5." After: states 1.5 dry / 2.0 wet or unseasoned, "0 or blank = by service condition", and that 1.5 with Wet ticked is read as the old default.
- **Decision (pending engineer review):** every saved file stores `creep: 1.5` (the old default), so an entered 1.5 cannot be told apart from the default. With Wet service ticked, 1.5 (or blank / 0) is therefore read as the default and 2.0 is used, with the one-line note above (conservative). Any other value is used as entered (override kept). Consequence: a user who really wants 1.5 in wet service cannot enter it (NDS 3.5.2 does not give 1.5 for wet service). No saved key or format changed (§5): `creep` keeps its stored value; nothing is rewritten. Dry service is unchanged. Unseasoned timbers in dry service: advisory only (no seasoned / unseasoned input added), no result change.
- **Check case 1 (default joist, Wet ticked):** DF-L No.2 2x10 @ 16 in., 16 ft, D 15 / L 40 psf, self-weight 34 pcf. E′ = 1,600,000 × 0.9 = 1,440,000 psi; Δ<sub>D</sub> = 0.2409 in., Δ<sub>L</sub> = 0.5520 in., limit 192/240 = 0.800 in.
  - Before: Δ<sub>T</sub> = 1.5 × 0.2409 + 0.5520 = 0.9134 in., ratio **1.142**.
  - After: Δ<sub>T</sub> = 2.0 × 0.2409 + 0.5520 = 1.0338 in., ratio **1.292**.
- **Check case 2 (glulam, wet):** 24F-1.8E DF, 5-1/8 × 18 in., 24 ft, trib. 8 ft, D 15 / L 40 psf, top edge braced at the supports. E′ = 1,800,000 × 0.833 = 1,499,400 psi; Δ<sub>D</sub> = 0.2847 in., Δ<sub>L</sub> = 0.6396 in., limit 288/240 = 1.200 in.
  - Before: Δ<sub>T</sub> = 1.0667 in., ratio **0.889** (OK). After: Δ<sub>T</sub> = 1.2090 in., ratio **1.007** (NG).
- **How verified:** `tbcRun` on 33 review cases, origin/main vs branch, headless Chromium from `file://`: only the wet cases moved (dTL and K<sub>cr</sub> only; bending, shear, bearing and live-load deflection identical). Moved: default wet 1.1418 → 1.2923, wet glulam 0.8889 → 1.0075, wet LRFD joist 1.1418 → 1.2923, wet incised 125–150 °F joist 1.3354 → 1.5115, wet with K<sub>cr</sub> blank 1.1418 → 1.2923. Wet with K<sub>cr</sub> 2.0 or 1.8 entered: unchanged. Validation 106/106 match (the 102 existing unchanged). Every output tab at 1400 px (Summary and Report at 400 px) without NaN / undefined / KaTeX errors; save → open round trip identical; no console errors; no horizontal scroll at 400 px. `node tests/check-syntax.mjs` passes.
- **Other copies:** none.
- **Open items:** a seasoned / unseasoned input for sawn lumber (K<sub>cr</sub> 2.0 for unseasoned in dry service) was not added; advisory for timbers only.

## 2026-11-07 — PR: claude/timber-eymin (PR #1011: https://github.com/mlococo88/All-Structural/pull/1011) (TBE1: glulam beam stability F<sub>bE</sub> with E<sub>y,min</sub>)   [calc change] [MORE conservative]

Line numbers are approximate; search for the anchor text. Code sites are tagged `TBE1`.

### TBE1. Glulam F<sub>bE</sub> uses E<sub>y,min</sub>, not E<sub>x,min</sub> (review finding H1)

- **Where:**
  - `GLULAM_5A` (anchor `const GLULAM_5A = {`): an 8th value, E<sub>y,min</sub>, is added to each `v` array. A new constant `GL_EYMIN_RATIO` follows the table.
  - `tbcRun`: the glulam `ref` objects get `Eymin`. Custom glulam: the block after `errors.push('Enter all glulam reference design values`. Stability: anchor `const EminStab = isGL ? ref.Eymin : ref.Emin;`. `EminStab` is added to the result object.
  - `tbcDefaultModel` and `tbcSanitize`: `custom: { … Eymin: null … }` and `Eymin: nb(glc.Eymin, null)`.
  - Custom-glulam inputs: a new row `['Eymin', 'E<sub>y,min</sub> (beam stability)', 'psi']`.
  - Displays: `refLineHTML` (`Ey,min`), the Reference Values Table 5A (new column "E<sub>y,min</sub> (stability)"), the Design Values "Stiffness" card and the Report step `dv.Emin` (base value E<sub>y,min</sub> for glulam), and the Bending card's E′<sub>min</sub> row.
- **Problem:** for glulam bent about x–x, lateral-torsional buckling is weak-axis behaviour. NDS uses E′<sub>y,min</sub> in F<sub>bE</sub>, but the tool used E<sub>x,min</sub>, so C<sub>L</sub> came out too high whenever stability governed. This was unconservative.
- **Governing provision:** NDS 2018 3.3.3.8 (F<sub>bE</sub> = 1.20 E′<sub>min</sub>/R<sub>B</sub>²). For glulam, E′<sub>min</sub> is E<sub>y,min</sub> per NDS Supplement 2018 Table 5A / 5A Expanded and its footnote on beam stability. **Verify against NDS 2018 (not in references).** E<sub>x</sub> is still used for deflection (NDS 5.3, Table 5A).
- **E<sub>y,min</sub> values added (psi), as best known. Verify against NDS 2018 Supplement Table 5A / 5A Expanded (not in references):**

  | Combination | E<sub>y,min</sub> (psi) |
  |---|---|
  | 20F-1.5E | 630,000 |
  | 24F-1.7E | 690,000 |
  | 24F-1.8E | 850,000 |
  | 24F-V4 DF | 850,000 |
  | 24F-V8 DF | 850,000 |
  | 24F-V3 SP | 850,000 |
  | 24F-V5 SP | 790,000 |

  The Southern Pine values have the lowest confidence.
- **Before:**
  ```js
    const Emin_p = ref.Emin * CM.E * Ct.E * Ci.E * KF.Emin * PHI.Emin;
  ```
  The table rows had 7 values, e.g. `'24F-1.8E': { table: '5A', grp: null, v: [2400, 1450, 650, 650, 265, 1800000, 950000] },`
- **After:**
  ```js
    const EminStab = isGL ? ref.Eymin : ref.Emin;
    const Emin_p = EminStab * CM.E * Ct.E * Ci.E * KF.Emin * PHI.Emin;
  ```
  - Table row: `'24F-1.8E': { table: '5A', grp: null, v: [2400, 1450, 650, 650, 265, 1800000, 950000, 850000] },` (and likewise for the other rows).
  - New constant: `const GL_EYMIN_RATIO = Math.min(...Object.values(GLULAM_5A).map(s => s.v[7] / s.v[6]));` gives 690,000/900,000 = 0.76667.
  - Custom glulam:
    ```js
            else if (!(ref.Eymin > 0)) {   // TBE1: never an optimistic default for Ey,min
                ref.Eymin = ref.Emin * GL_EYMIN_RATIO; ref.EyminAssumed = true;
                adv.push(`REVIEW: custom glulam has no Ey,min … Assumed Ey,min = Ex,min × ${GL_EYMIN_RATIO.toFixed(4)} … Enter Ey,min from NDS Supplement Table 5A or the manufacturer.`);
            }
    ```
- **Saved data (§5):** no key was renamed and nothing was discarded. Custom glulam gains an optional `Eymin`, which is `null` in files saved before this change.
  - **Decision (pending engineer review):** a custom glulam with no E<sub>y,min</sub> (every file saved before this change) uses E<sub>x,min</sub> × 0.7667, the lowest E<sub>y,min</sub>/E<sub>x,min</sub> ratio in the built-in table, and shows a REVIEW note. This is conservative, never a silent optimistic default. A blocking error was not chosen, because it would hide every result of an old file.
  - Opening and saving such a file adds only `"Eymin": null`, and its results are identical before and after the round trip.
- **Check case:** 24F-1.8E DF, 5-1/8 × 18 in., simple span 24 ft, trib. 8 ft, D 15 / L 40 psf, top edge braced at the supports only. This is the Validation glulam case. l<sub>e</sub> = 523.44 in., R<sub>B</sub> = 18.940, F<sub>b</sub>* = 2400 psi (ASD), f<sub>b</sub> = 1443.7 psi.

  | Quantity | ASD before | ASD after | LRFD before | LRFD after |
  |---|---|---|---|---|
  | E′<sub>min</sub> (psi) | 950,000 | 850,000 | 950,000 × 1.76 × 0.85 = 1,421,200 | 1,271,600 |
  | F<sub>bE</sub> (psi) | 3178.0 | 2843.5 | 4754 | 4253.8 |
  | C<sub>L</sub> | 0.9031 | 0.8759 | 0.8663 | 0.8276 |
  | F′<sub>b</sub> (psi) | 2167.5 | 2102.0 | 3591.0 | 3430.6 |
  | Ratio | **0.666** | **0.687** | **0.594** | **0.6215** |

  LRFD: F<sub>b</sub>* = 2400 × 0.8 × 2.54 × 0.85 = 4145.3 psi, f<sub>b</sub> = 2132.0 psi.
- **Benchmarks:**
  - Validation group 3, glulam "C<sub>L</sub> governs": its 4 values were intentionally changed to the E<sub>y,min</sub> values above. The labels give the old values.
  - New group 8 (TBE1) adds 5 benchmarks: LRFD E′<sub>min</sub>, F<sub>bE</sub>, ratio; custom glulam with no E<sub>y,min</sub>: assumed value and REVIEW note.
  - Total 106 → 111, all match.
- **How verified:** 35 review cases were run on origin/main and on the branch (headless Chromium, `file://`). Only glulam cases with stability moved, and only the bending ratio and E′<sub>min</sub>:

  | Case | Before | After |
  |---|---|---|
  | 24F-1.8E ASD | 0.6660 | 0.6868 |
  | LRFD | 0.5937 | 0.6215 |
  | Wet | 0.8252 | 0.8480 |
  | 20F-1.5E | 0.7996 | 0.8617 |
  | Cantilevered glulam | 0.2838 | 0.2881 |
  | Custom glulam with E<sub>y,min</sub> 850,000 entered | 0.6660 | 0.6868 |
  | Custom glulam with none | 0.6660 | 0.7306 (assumed 728,333 psi) |

  - Glulam with continuous top-edge bracing: E′<sub>min</sub> is shown changed, and every ratio is unchanged.
  - Sawn lumber, SCL and timbers: identical.
  - Every output tab: no NaN, no undefined, no KaTeX errors.
  - Save → open: identical results.
  - No console errors. At 400 px there is no horizontal scroll.
  - `node tests/check-syntax.mjs` passes.
- **Other copies:** none.
- **Open items:** the E<sub>y,min</sub> values need checking against the printed Supplement (engineer).

## 2026-11-07 — PR: claude/timber-flat-e (PR #1014: https://github.com/mlococo88/All-Structural/pull/1014) (TBF1: Table 4D flat use of Beams and Stringers, E and E<sub>min</sub> factor)   [calc change] [MORE conservative]

Line numbers are approximate; search for the anchor text. Code sites are tagged `TBF1`.

### TBF1. Flat-use factor on E and E<sub>min</sub> for Beams and Stringers (review finding H3)

- **Where:**
  - New constant `T4D_FLAT_E`, after `const T4D_FLAT_FB = {`.
  - `tbcRun`: `const CfuE = …` after the `const Cfu =` line; the `const Emin_p =` and `const E_p =` lines; and `CfuE` added to the result object.
  - Displays:
    - `eFacs`, which shows `C_{fu,E}` when it is not 1;
    - the Design Values factor table row `'C<sub>fu</sub> flat use'` (E column);
    - the Reference Values Table 4D hint;
    - the comment above `T4D_FLAT_FB`.
  - Validation: new group 9 (3 benchmarks; 111 → 114, all match).
- **Problem:** for Beams and Stringers used flat (load on the wide face), the Table 4D footnote factors E and E<sub>min</sub> as well as F<sub>b</sub>. The tool applied only the F<sub>b</sub> factor, so for No.1 the deflection came out about 11 % low (unconservative). Beam stability does not apply in flat use, so only deflection moves.
- **Governing provision:** NDS Supplement 2018, Table 4D footnote (flat-use factors for Beams and Stringers).
  - Values as best known: F<sub>b</sub> 0.86 / 0.74 / 1.00 and E, E<sub>min</sub> 1.00 / 0.90 / 1.00 (SS / No.1 / No.2).
  - **Verify against NDS 2018 (not in references).** Confidence is medium.
  - Applied to the same members as the F<sub>b</sub> factor: Table 4D timbers that are not Posts and Timbers, including Southern Pine timbers (conservative, as before), and not when manual or custom values are used.
- **Before:**
  ```js
    const Emin_p = EminStab * CM.E * Ct.E * Ci.E * KF.Emin * PHI.Emin;
    const E_p = ref.E * CM.E * Ct.E * Ci.E;
  ```
- **After:**
  ```js
  const T4D_FLAT_E = { 'SS': 1.00, 'No.1': 0.90, 'No.2': 1.00 };
  ...
    const CfuE = (flat && cat === 'timber' && !userVals && cls4D !== 'PT') ? (T4D_FLAT_E[mt.grade] || 1.0) : 1.0;   // TBF1: E, Emin (Table 4D footnote)
  ...
    const Emin_p = EminStab * CM.E * Ct.E * Ci.E * CfuE * KF.Emin * PHI.Emin;
    const E_p = ref.E * CM.E * Ct.E * Ci.E * CfuE;
  ```
- **Check case:** 6x12 DF-L No.1 used flat, 16 ft simple span, spacing 48 in., D 15 / L 40 psf, self-weight on.

  | | Before | After |
  |---|---|---|
  | E′ (psi) | 1,600,000 | 1,600,000 × 0.90 = 1,440,000 |
  | Live-load deflection ratio | 1.734 | **1.927** (= 1.734 / 0.90) |
  | Total deflection ratio | 1.968 | **2.187** |

  Bending is unchanged at 1.558 (F′<sub>b</sub> = 1350 × 0.74 = 999 psi).
- **How verified:** 37 review cases were run on origin/main and on the branch (headless Chromium, `file://`). Only the two No.1 Beams and Stringers flat cases moved:

  | Case | Live-load deflection ratio | Total deflection ratio |
  |---|---|---|
  | DF-L 6x12 No.1 flat | 1.7340 → 1.9267 | 1.9681 → 2.1868 |
  | SP 6x12 No.1 flat | 1.8496 → 2.0552 | 2.1095 → 2.3439 |

  - SS and No.2 flat, Posts and Timbers flat, dimension lumber flat and every edgewise case are identical.
  - Validation: 114/114 match.
  - Output tabs: no NaN, undefined or KaTeX errors.
  - Save → open: identical.
  - No console errors; no horizontal scroll at 400 px.
  - `node tests/check-syntax.mjs`: passes.
- **Other copies:** none.
- **Saved data:** no change.

## 2026-11-07 — PR: claude/timber-bearing (PR #1027: https://github.com/mlococo88/All-Structural/pull/1027) (TBB1: bearing on the supporting member and under point loads)   [calc change: new checks] [MORE conservative only where the new inputs are used; old projects unchanged]

Line numbers are approximate; search for the anchor text. Code sites are tagged `TBB1`.

### TBB1. Supporting-member F<sub>c⊥</sub> per support, and bearing under point loads (review finding M1)

- **Engineer request (brief 2026-11-07):** check bearing under point loads and on the supporting member. Add a new input for the supporting member's species/grade F<sub>c⊥</sub>, defaulting to the beam's own value, so that old projects do not change.
- **Where:**
  - **`tbcRun`:**
    - `const fcsIn = supIn.map(…)` after `const cbOn =`.
    - `pls` gains `lb`.
    - `const plBear = [];` and `const FcpTop =` come before `const legacyBear =`, which now also requires that no new check is present.
    - In each combination, `const bearX = [];` builds the supporting-member and point-load entries.
    - `const gx = …`, `r_cB` (the beam at its supports, exactly the old `r_c`) and `const r_c = gx && gx.r > r_cB ? gx.r : r_cB;` are new.
    - New combination fields: `bearX, gcX, r_cB, gcKind`. `gov.cb = govBy('r_cB')`. New result fields: `fcsIn, plBear, FcpTop`.
  - **Constant `SUP_FCP_PRESETS`:** No.2 F<sub>c⊥</sub> taken from the built-in Tables 4A / 4B (DF-L 625, HF 405, SPF 425, SP 565 psi).
  - **`tbcSanitize`:** supports keep a numeric `fcs`, and point loads keep a numeric `lb`. Both are written only when set, so the format of files without them is unchanged.
  - **Input wiring:** `setGeom` and "+ Add span" carry `fcs`. `refreshInputs` checks `fcs` and `plb`.
  - **Inputs:**
    - Support table: new column "Supporting member F<sub>c⊥</sub>". Its options are "Same as beam" (the default: no separate check), the presets, and "Other (psi)".
    - Point-load table: new column "Bearing l<sub>b</sub>" (blank = not checked).
  - **Displays:**
    - New helpers `bearLab`, `bearVals`, `bearXKey`, `bearXName`, `bearXBest`.
    - The Summary chip and row, and the Report's summary row, name the governing bearing check.
    - The Design Values bearing card and Report step `dv.Fcp` now use `R.gov.cb`, the beam at its supports.
    - Bearing tab: the beam card uses `R.gov.cb` and `r_cB`. A new section "Supporting members and point loads" (`buildBearX`) shows the governing item fully worked plus a table of every item.
    - Report: new sub-section `tbrBearX()` under Bearing.
  - **Validation:** new group 10 (6 benchmarks; 114 → 120, all match).
- **Problem:** NDS 3.10 applies to every bearing: the beam on its support, the softer supporting member under the beam (a DF joist on an HF or SPF plate is governed by the plate), and concentrated loads delivered onto the beam. The tool checked only the beam at its supports.
- **Governing provision:** NDS 2018 3.10.1, 3.10.2 (f<sub>c⊥</sub> = R/(b l<sub>b</sub>) ≤ F′<sub>c⊥</sub>), 3.10.4 (C<sub>b</sub>, Eq. 3.10-2) and Table 4.3.1. Supplement Table 4A footnote: C<sub>M</sub> for F<sub>c⊥</sub> = 0.67. **Verify against NDS 2018 (not in references).**
- **Rules implemented and decisions (pending engineer review), all conservative:**
  - **Supporting member:** F′<sub>c⊥,s</sub> = F<sub>c⊥,s</sub> × C<sub>M</sub> × C<sub>t</sub> × [K<sub>F</sub> φ<sub>c</sub>].
    - The reaction and contact area are the beam's: R / (b × l<sub>b</sub>).
    - C<sub>M</sub> = 0.67 in wet service, taking the support as sawn lumber. For a glulam support, enter the value with this in mind (glulam C<sub>M</sub> 0.53).
    - C<sub>t</sub> is the beam's.
    - C<sub>b</sub> = 1.0 (conservative: the bearing length along the supporting member's grain is the beam width, and the end distance is unknown).
    - C<sub>i</sub> = 1.0, as for F<sub>c⊥</sub>.
    - No C<sub>D</sub> or λ.
  - **Point loads:** checked only where a bearing length is entered. F′<sub>c⊥</sub> = F<sub>c⊥</sub> (glulam: compression-face value, since the load is on the top face) × C<sub>M</sub> × C<sub>t</sub> × C<sub>i</sub> × C<sub>b</sub> × [K<sub>F</sub> φ<sub>c</sub>].
    - C<sub>b</sub> = (l<sub>b</sub> + 0.375)/l<sub>b</sub> applies when l<sub>b</sub> < 6 in. and the load is at least 3 in. from both member ends; otherwise C<sub>b</sub> = 1.0.
    - Loads at the same location are added per combination, with the shortest entered l<sub>b</sub>. Upward loads count as 0.
    - The post or hanger that delivers the load is not checked.
  - **Governing ratio:** the bearing ratio of a combination is the largest of the beam at its supports, each supporting member, and each point-load bearing.
- **Before:**
  ```js
        const gc = bear.reduce((a, e) => (e.r > a.r ? e : a), bear[0]);
        …
        const r_b = …, r_c = legacyBear ? fcp / Fcp_p : gc.r;
  ```
- **After:**
  ```js
        const bearX = [];
        supJ.forEach(j => { if (fcsIn[j] === null) return;
            const Rb = Math.max(bm.R[j], 0), Fcp_pj = fcsIn[j] * (wet ? 0.67 : 1.0) * Ct.Fcp * KF.Fcp * PHI.Fcp, fcpj = Rb / (bw * lbs[j]);
            bearX.push({ kind: 'sup', j, R: bm.R[j], Rb, lb: lbs[j], Cb: 1.0, Fcs: fcsIn[j], CMs: wet ? 0.67 : 1.0, Fcp_p: Fcp_pj, fcp: fcpj, r: fcpj / Fcp_pj }); });
        plBear.forEach(g => {
            const Pc = g.idx.reduce((sum, i) => sum + (c.f[pls[i].type] || 0) * pls[i].mag, 0), Rb = Math.max(Pc, 0);
            const Fcp_pj = FcpTop * CM.Fcp * Ct.Fcp * Ci.Fcp * g.Cb * KF.Fcp * PHI.Fcp, fcpj = Rb / (bw * g.lb);
            bearX.push({ kind: 'pl', j: null, loc: g.loc, idx: g.idx, R: Pc, Rb, lb: g.lb, Cb: g.Cb, Fcp_p: Fcp_pj, fcp: fcpj, r: fcpj / Fcp_pj }); });
        const gx = bearX.length ? bearX.reduce((a, e) => (e.r > a.r ? e : a), bearX[0]) : null;
        const gc = bear.reduce((a, e) => (e.r > a.r ? e : a), bear[0]);   // the beam at its supports (as before TBB1)
        …
        const r_b = …, r_cB = legacyBear ? fcp / Fcp_p : gc.r;
        const r_c = gx && gx.r > r_cB ? gx.r : r_cB;
  ```
  The `plBear` grouping, as entered before `legacyBear`:
  ```js
    const plBear = [];
    pls.forEach((p, i) => { if (!(p.lb > 0) || !isFinite(p.loc)) return; const g = plBear.find(q => Math.abs(q.loc - p.loc) < 1e-9);
        if (g) { g.idx.push(i); g.lb = Math.min(g.lb, p.lb); } else plBear.push({ loc: p.loc, idx: [i], lb: p.lb }); });
    plBear.forEach(g => { const endDist = Math.min(g.loc, L - g.loc) * 12; g.cbOK = endDist >= 3; g.Cb = (g.cbOK && g.lb < 6) ? (g.lb + 0.375) / g.lb : 1.0; });
    const FcpTop = isGL && ref.Fcpc !== undefined ? ref.Fcpc : ref.Fcp;
  ```
- **Saved data (§5):** no key was renamed. `supports[j].fcs` and `points[i].lb` are optional. Files without them (every existing file) give identical results and identical displays, and opening then saving them leaves the JSON identical.
- **Check case 1 (review M1):** default joist (DF-L No.2 2x10 @ 16 in., 16 ft, D 15 / L 40 psf) on Hem-Fir plates at both supports.
  - R = 612.9 lb; f<sub>c⊥</sub> = 612.9/(1.5 × 3.5) = 116.7 psi.
  - Beam: 116.7/625 = 0.187 (unchanged). Plate: 116.7/405 = **0.288**.
  - Bearing ratio: before **0.187**, after **0.288**.
  - Wet service: 116.7/(405 × 0.67) = 0.430. LRFD: 0.2835.
- **Check case 2:** default joist with 1500 lb D and 3000 lb L at midspan, l<sub>b</sub> 3.5 in. and 5.5 in. (shortest used: 3.5 in.).
  - D + L: P = 4500 lb; f<sub>c⊥</sub> = 4500/(1.5 × 3.5) = 857.1 psi.
  - C<sub>b</sub> = 3.875/3.5 = 1.107; F′<sub>c⊥</sub> = 625 × 1.107 = 692.0 psi.
  - Ratio **1.239** (before: bearing 0.872 at the supports only).
- **How verified:**
  - **Review cases, origin/main vs branch (headless Chromium, `file://`):** 48 cases run.
    - Only the cases that use the new inputs moved, and only the bearing ratio:
      - HF plates: 0.1868 → 0.2882
      - HF plates, wet: 0.2788 → 0.4302
      - HF plates, LRFD: 0.1837 → 0.2835
      - 3000 lb on 1.5 in. at midspan: 0.6439 → 1.7067
      - The same load 1.2 in. from the end: 1.0954 → 2.1333 (C<sub>b</sub> = 1.0)
      - Overhang on HF plates: 0.1977 → 0.3378
    - Invalid inputs (l<sub>b</sub> = 0, F<sub>c⊥,s</sub> < 0) give input errors.
  - **Old projects:** full text of every output tab and of the input panel, origin/main vs branch, for 8 cases without the new inputs (default, notch, glulam, glulam LRFD with notch, point loads, LRFD, overhang, two-span). Identical except the Validation tab, which only gains the new benchmarks.
  - **Validation:** 120/120 match.
  - **Other checks:**
    - Every output tab: no NaN, undefined or KaTeX errors.
    - Save → open: identical.
    - No console errors; no horizontal scroll at 400 px.
    - Input-panel screenshots checked.
    - `node tests/check-syntax.mjs`: passes.
- **Other copies:** none.
- **Open items:**
  - Glulam supporting members (C<sub>M</sub> 0.53) are not a preset.
  - The member delivering a point load (post end grain, hanger) is not checked.
  - Supporting-member C<sub>b</sub> is fixed at 1.0.

## 2026-11-07 — PR: claude/timber-notch-face (PR #1034: https://github.com/mlococo88/All-Structural/pull/1034) (TBN1: notch face selector — tension face, compression face, interior)   [calc change: new check option] [old projects unchanged]

Line numbers are approximate; search for the anchor text. Code sites are tagged `TBN1`.

### TBN1. Notch location: tension face (as before), compression face (new check), interior (refused) (review finding M3; closes part of O8)

- **Where:**
  - `tbcRun`, notch block: the anchor `const notchFace = ['comp', 'interior'].includes(mt.notchFace)` comes before `const Cn =`. The result object gains `notchFace, notchE, notchEIn, notchDe`.
  - `tbcSanitize`: after `m.material.scl = {`, `notchFace` and `notchE` are kept only when set.
  - Inputs: the End notch card gets a new "Notch location" select and, for the compression face, an input for "e".
  - Shear tab: a new card for the compression face (`if (R.hasNotch && R.notchFace === 'comp') mkSec(pg, 'sNotch', 'Notched ends (compression face …`).
  - Report Shear steps: `const nc = R.notchFace === 'comp';` adds step `sh.de` and the compression-face `sh.Cn`.
  - Input summary rows of Design values and the Report.
  - Method limitation text.
  - Validation group 11 (3 benchmarks; 120 → 123).
- **Problem:** the tool checked every end notch as a tension-face notch, and a user could not say that a notch was on the compression face or in the interior. A notch entered for an interior location was silently checked as an end notch.
- **Governing provision (verify against NDS 2018, not in references):**
  - NDS 2018 3.4.3.2(a), Eq. 3.4-3: tension-face end notch, unchanged.
  - NDS 2018 3.4.3.2, compression-face end notch (paragraph (c) per the review; the brief asked whether it is (b)): V′<sub>r</sub> = (2/3) F′<sub>v</sub> b [d − ((d − d<sub>n</sub>)/d<sub>n</sub>) e], with e ≤ d<sub>n</sub> the distance the notch extends past the inner edge of the support. The paragraph letter and the equation number need checking.
  - NDS 4.4.3.1 / 5.4.4.1: interior notches are restricted.
- **Before:**
  ```js
    const Cn = hasNotch ? Math.pow(dn / dep, 2) : 1.0;
  ```
- **After:**
  ```js
    const notchFace = ['comp', 'interior'].includes(mt.notchFace) ? mt.notchFace : 'tension';
    const notchEIn = (mt.notchE === undefined || mt.notchE === null || mt.notchE === '') ? null : num(mt.notchE);
    if (hasNotch && notchFace === 'interior') { errors.push('Interior notch: not permitted by this tool and not checked (…)'); return base; }
    if (hasNotch && notchFace === 'comp' && notchEIn !== null && !(notchEIn >= 0 && notchEIn <= dn)) { errors.push(`Compression-face notch: e … must be between 0 and d_n …`); return base; }
    const notchE = hasNotch && notchFace === 'comp' ? (notchEIn === null ? dn : notchEIn) : null;
    const notchDe = notchE === null ? null : dep - ((dep - dn) / dn) * notchE;
    const Cn = hasNotch ? (notchFace === 'comp' ? notchDe / dn : Math.pow(dn / dep, 2)) : 1.0;
  ```
  - The existing notch ratio is still `fvn / (Fv_p * Cn * Cvr)` with `fvn = 1.5 R/(b d_n)`.
  - For the compression face, setting C<sub>n</sub> = d<sub>e</sub>/d<sub>n</sub> makes the check V ≤ (2/3) F′<sub>v</sub> b d<sub>e</sub>.
- **Decisions (pending engineer review):**
  - **Interior notch:** input error ("not permitted / not checked"), so no results are shown. This is conservative.
  - **e not entered:** e = d<sub>n</sub> is used, the largest permitted value, which gives the net section (d<sub>e</sub> = d<sub>n</sub>). This is conservative. e must lie between 0 and d<sub>n</sub>; otherwise an input error is shown.
  - **Notch-depth limits** (d/4 sawn; min(d/10, 3 in.) glulam) are kept for the compression face. This is conservative: the glulam compression-face limit is believed to be larger.
  - **Glulam C<sub>vr</sub>** is kept on the compression-face check (conservative).
  - The same face and depth apply at both end supports (O8).
- **Saved data (§5):** `material.notchFace` (`'comp'` / `'interior'`) and `material.notchE` are optional. They are written only when set. A missing value means a tension-face notch, which is exactly the old behaviour. Files without them give identical results and displays, and identical JSON on save.
- **Check case:** the fix-log joist (DF-L No.2 2x10 @ 16 in., 14 ft, D 10 / L 40 psf), 2 in. end notch, D + L.
  - Inputs: R = 489.6 lb; d<sub>n</sub> = 7.25 in.; f<sub>v,n</sub> = 1.5 × 489.6/(1.5 × 7.25) = 67.5 psi; F′<sub>v</sub> = 180 psi.
  - Tension face (unchanged): C<sub>n</sub> = (7.25/9.25)² = 0.6143, ratio **0.611**.
  - Compression face, e = 3 in.: d<sub>e</sub> = 9.25 − (2/7.25) × 3 = 8.422 in.; C<sub>n</sub> = 8.422/7.25 = 1.1617; ratio 67.5/(180 × 1.1617) = **0.323**. In V terms: V′<sub>r</sub> = (2/3)(180)(1.5)(8.422) = 1516 lb ≥ 489.6 lb.
  - Compression face, e blank (e = d<sub>n</sub>): C<sub>n</sub> = 1.0, notched ratio 0.375.
  - Interior: input error.
- **How verified:**
  - **origin/main vs branch** (headless Chromium, `file://`): 55 review cases.
    - Only the cases that select the new options moved: compression face 0.6107 → 0.3752 (e blank), 0.3229 (e = 3), 0.2941 (e = 0, where the unnotched check governs); glulam LRFD compression face 0.4798 → 0.4279.
    - Interior and e > d<sub>n</sub> give input errors.
    - Tension-face and un-notched cases: identical.
  - **Full text** of every output tab and the input panel for 7 old-style cases (default, notch, glulam, glulam LRFD with notch, tension notch, LRFD, SCL): identical except the Validation tab (new benchmarks).
  - **Validation:** 123/123.
  - **Other checks:**
    - Save → open: identical, including key order.
    - No NaN or KaTeX errors.
    - No console errors.
    - No horizontal scroll at 400 px.
    - Input card screenshot.
    - `node tests/check-syntax.mjs`: passes.
- **Other copies:** none.
- **Open items:**
  - The paragraph letter and equation number of the compression-face expression in NDS 2018 3.4.3.2.
  - The glulam compression-face depth limit (5.4.4.2).
  - Different notches at the two ends (O8).

## 2026-11-07 — PR: claude/timber-low (PR #1038: https://github.com/mlococo88/All-Structural/pull/1038) (TBL1: cantilever citation footnote i; snow "S or W" note; negative dead load warning; IBC footnote d quantity as information; AUDIT.md timber section)   [citation / notes / information only; no result change]

Line numbers are approximate; search for the anchor text. Code sites are tagged `TBL1`.

### TBL1-a. Cantilever deflection length: IBC 2018 Table 1604.3 footnote **i**, not h   [citation]
- **Where:** every "footnote h" in the tool was changed to "footnote i". There are 7 places:
  - the comment above `const dSpan = Ls.map(`;
  - the Total limit input hint;
  - the Deflection card `where` row;
  - the Method text;
  - the Reference-values row "Deflection limits (defaults)";
  - the references table row `['IBC 2018', 'Table 1604.3 and footnote i, …']`;
  - the Report step `df.limLL`.
- **Before:** `… (IBC Table 1604.3 footnote h)`. **After:** `… (IBC Table 1604.3 footnote i)`.
- **Governing provision:** IBC 2018 Table 1604.3, checked in `2018_IBC.pdf`. Footnote i says ℓ is the length between supports and, for cantilevers, twice the cantilever length. Footnote h covers aluminum members. The value used (twice the cantilever length) was already right.
- **Note on older entries:** fix log R1-c and later entries cite "footnote h". They are history and are left as written. Read them as footnote i.

### TBL1-b. Snow against the "S or W" column   [note]
- **Where:**
  - the Total limit input hint, anchor `The live/snow limit is used for L, Lr and S`;
  - the Live / snow deflection card, new `where` row `n_{LL}`.
- **Content:** IBC 2018 Table 1604.3 gives snow in its "S or W" column, which for roof members equals the "L or Lr" column (checked in `2018_IBC.pdf`). Floor members have no S limit. The tool keeps one live/snow limit for L, Lr and S, and the note now says this. No result changes.
- **Verify:** whether a separate snow limit input is wanted. That would be a decision for the engineer.

### TBL1-c. Negative dead load warning   [advisory]
- **Where:** `tbcRun`, after `const Kcr =`. Anchor: `if (num(ld.D) < 0 || pls.some(p => p.type === 'D' && p.mag < 0)) adv.push('Negative dead load entered'`.
- **Content:** a negative area D, or a D point load, is still accepted, and an advisory is now shown. No result changes.

### TBL1-d. IBC Table 1604.3 footnote d quantity shown as information   [information only]
- **Where:**
  - `tbcRun`: `const cIBC = (wet || Kcr >= 2) ? 1.0 : 0.5;`, `Dibc` per span, and `defl_` gains `cIBC, Dibc, r_dIBC, spanIBC`;
  - Deflection tab: a new card "IBC Table 1604.3 footnote d quantity (information only, not a check)";
  - Report: a new topic with step `df.IBC`. It has no ok/NG status.
- **Formula:** Δ<sub>IBC</sub> = c Δ<sub>D</sub> + Δ<sub>LL</sub>, the largest at the stations over the transient cases. c = 0.5 when the member is dry at installation and in use, and 1.0 otherwise. The tool takes "otherwise" as Wet service ticked or K<sub>cr</sub> ≥ 2.
- **Decision (pending engineer review):** the total-deflection check stays as it is: Δ<sub>T</sub> = K<sub>cr</sub>Δ<sub>D</sub> + Δ<sub>LL</sub> against L/n<sub>TL</sub>. That check includes the immediate dead-load deflection, so it is more conservative than footnote d, which counts only the creep component plus the short-term live load. The footnote-d quantity is shown as information only.
- **Check case (default joist):** Δ<sub>D</sub> = 0.2168 in., Δ<sub>L</sub> = 0.4968 in.
  - Δ<sub>IBC</sub> = 0.5 × 0.2168 + 0.4968 = 0.605 in.; 0.605/0.800 = 0.757 (information).
  - The check stays Δ<sub>T</sub> = 0.822 in., ratio 1.028.
  - With Wet ticked: Δ<sub>IBC</sub> = 0.2409 + 0.5520 = 0.793 in. (0.991).

### TBL1-e. AUDIT.md timber section   [documentation]
- **Inventory row:** now describes the current tool: materials, ASD/LRFD, pinned libraries, storage keys, size. The audited description is kept in the row's note.
- **§3.8:** a status note says the old table is history and lists the 2026-11-07 review changes.
- **A31:** marked done (rebuilt and kept).

### How verified (TBL1)
- **No results moved.** `tbcRun` was run on 55 review cases, origin/main vs the branch: every ratio is identical. The only new output is the negative-D advisory.
- **Validation:** 123/123.
- **Every output tab:**
  - no NaN / undefined / KaTeX errors;
  - save → open identical;
  - no console errors;
  - no horizontal scroll at 400 px.
- **Footnote d values:** checked on the Deflection tab for the default joist (0.605 in., 0.757) and the wet joist (0.793 in., 0.991).
- **Syntax:** `node tests/check-syntax.mjs` passes.

## 2026-11-08 — PR: claude/timber-notes-a (PR #1185: https://github.com/mlococo88/All-Structural/pull/1185) (TBNL-1: long notes as a bold lead and a list — input tabs, Summary, Analysis Results, Bending, Bearing, Deflection; display only, no result change)

Code sites are tagged `TBNL`.

### TBNL-1. Long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07):** "there are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Part 1 of 2: the input tabs and the result tabs Summary, Analysis Results, Bending, Bearing and Deflection. Part 2 (Reference Values, Validation, Method & Manual, the warnings list and the Report's own notes) follows in TBNL-2.
- **New helper** (before `function el(`), anchor `/* TBNL (2026-11-08, engineer's request`:
  ```js
  function tbNL(lead, items, o) {
    o = o || {}; const T = o.ol ? 'ol' : 'ul';
    const li = (items || []).filter(Boolean).map(x => '<li>' + (Array.isArray(x) ? '<b class="tbNLk">' + x[0] + '</b> ' + x[1] : x) + '</li>').join('');
    return (o.act || []).filter(Boolean).map(a => '<div class="warnBox tbNLa">' + a + '</div>').join('') + (lead ? '<div class="tbNLl">' + lead + '</div>' : '') + (li ? '<' + T + ' class="tbNLu">' + li + '</' + T + '>' : '');
  }
  ```
  A note becomes `el('div', 'hint', tbNL(lead, [[leadWords, text], …]))` (or `'note'` / `'warnBox'`); an fRow / chkRow hint takes the `tbNL(…)` string as its hint. A falsy item is skipped (conditional facts).
- **CSS** (after `.errBox ul,.warnBox ul{…}`), no new colours (the note / hint / warnBox colours are inherited), print keeps a list item on one page:
  ```css
  .tbNLl{font-weight:700;margin:0 0 1px}
  ul.tbNLu,ol.tbNLu{margin:2px 0 3px;padding:0 0 0 18px}
  .tbNLu>li{margin:1px 0}
  .tbNLa{margin:2px 0 4px}
  @media print{.tbNLu>li{break-inside:avoid}}
  ```
- **Report:** new `tbrNLParts(e, warn)` (after `const tbrHtx =`) returns the parts of a tbNL note (action lines, lead, one "• " line per item).
  - `tbrHarvest` (the result tabs' notes): a tbNL note is kept or left out as one note, with the same `fresh` test on the joined text of its parts, then printed as its parts (the card title prefix goes on the lead). Anchor `// TBNL: kept or left out as one note`.
  - `tbrAddPorted`: `n.list.filter(fresh).flatMap(q => q.parts || [q])`.
  - `tbrDomItems` (the appendices): a tbNL note is pushed as its parts. Anchor `const nl = tbrNLParts(c,`.
- **Notes changed (anchor = the old opening text; new lead → item lead words).** Every sentence, number, citation and link of the old note is kept, in the same order; only the lead words, list-start capitals and end punctuation are new. Exact before / after: the PR diff.
  1. Geometry, "<b>Supporting member F<sub>c⊥</sub></b> (fix log TBB1): the reference…" → lead (same sentence) → Its bearing is checked too / Same as beam / Presets.
  2. Geometry, "<b>Cb</b>: tick when the bearing…" → lead "Support types and the C<sub>b</sub> box" → Cb / Qualifies / Free / Pin and roller / Fixed.
  3. Loads, area loads hint (ASD and LRFD versions) "All ten ASD combinations…" / "LRFD: the ten strength combinations…" → lead (first clause) → C<sub>D</sub> or λ / (LRFD: W) / A blank load.
  4. Loads, "Positive = downward. x is measured…" → lead "Point loads: positive = downward." → x / Type / Within d of a support / Bearing l<sub>b</sub> (fix log TBB1).
  5. Loads, x/d box hint "Design shear only (…)" → lead (same sentence) → Permitted only / x / Unticked.
  6. Material, Manual values hint "For grades, sizes or species that are not built in…" → lead (same sentence) → Enter / Timbers (5 in. and thicker).
  7. Material, Notch location hint "Tension face: NDS 3.4.3.2(a)…" → lead "How each notch location is checked:" → Tension face / Compression face / Interior notches.
  8. Material (glulam), "Straight, prismatic members, bending about x–x…" → lead (same sentence) → F<sub>bx</sub><sup>+</sup> / Not covered.
  9. Material (SCL), warnBox "<b>The manufacturer’s literature governs.</b> …" → lead (same) → Proprietary / No product values.
  10. Factors, Repetitive member hint "Three or more members…" → lead (same sentence) → Dimension lumber / SCL / Not.
  11. Factors, lateral support hint "Negative moment occurs over interior supports…" → lead (same sentence) → Brace points / Earlier files.
  12. Factors, creep factor hint "Applied to the dead-load deflection (NDS 3.5.2: …" → lead "Applied to the dead-load deflection." → NDS 3.5.2 / 0 or blank / With Wet service ticked.
  13. Factors, total limit hint "IBC Table 1604.3 (user-editable). …" → lead (same) → Cantilever / Live/snow limit.
  14. Summary, governing results hint "Ratio = demand / capacity; ≤ 1.000 passes. …" → lead (same) → Highlighted / Stresses (ASD) or LRFD.
  15. Summary, all combinations hint "Bold = governing. …" → lead (same) → C<sub>D</sub> or λ / Point loads / M.
  16. Analysis Results, diagrams hint "Grey band = envelope…" → lead (same) → Dotted lines / Shear.
  17. Analysis Results, reactions hint "A negative reaction (red) is net uplift…" → lead (same) → ΣR = ΣF / Simple span or Continuous / cantilever beam.
  18. Analysis Results, peaks hint "Moments are evaluated at 100 stations…" → lead "Stations and design shear" → Moments / V design.
  19. Bending, stability hint "Top edge: …; bottom edge: …. Continuous beams…" → lead "Lateral support of the edges" → Top edge / Bottom edge / Continuous beams and cantilevers (continuous only).
  20. Bearing, supporting member hint "Supporting member (fix log TBB1): the beam bears on a softer member…" → lead (same sentence) → Its F<sub>c⊥</sub> / Point loads / the last sentence as a plain item.
  21. Deflection, method note "Simple span: deflection by superposition…" / "Continuous beam / cantilever: …" → lead (that sentence) → Evaluated / Shear deformation.
- **Not changed:** short notes (one or two sentences, under ~300 characters) such as the notch depth hint, the glulam / SCL service hints, the LRFD method hint, the Design Values "psi. F<sub>t</sub> and F<sub>c</sub>…" hint; the shared Save and open card (`SharedProjectsUI`, a shared file); "Worked in" link lines; the worked steps.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none (no key, no saved field).
- **Check case:** default project (DF-L No.2 2x10 @ 16 in., 16 ft, D 15 / L 40 psf), Loads tab: the point-load hint was one 510-character paragraph; now the lead "Point loads: positive = downward." and four bullets; "(fix log O4)", "NDS 3.10" and "3 in." unchanged. Report §5 (Analysis): "Peak values by combination: Stations and design shear" then two "• " lines with the same text as before.
- **How verified:** headless Chromium, origin/main vs the branch, 9 cases (default; 3 spans with a fixed support, point loads, snow, wind uplift, notch, x/d; span + overhang with compression-face notch, wet, negative D; glulam LRFD 2 spans; custom glulam; SCL LRFD; 6x12 timber flat, incised, 100–125 °F; manual SP values with a bearing point load; an input error): `TBC.res` identical (JSON); the digit sequence of every input tab, every output tab, the governing strip, and the Report (`SharedReport.text` and the full HTML text, all three appendices on) identical. Validation 123/123. 0 console errors. No horizontal scroll at 390 px. `tests/check-syntax.mjs`, `tests/smoke/project-library.mjs --tool timber`: pass. (Timber has no entry in `tests/smoke/phone-layout.mjs`.)
- **Other copies:** none.

## 2026-11-08 — PR: claude/timber-notes-b (PR #1190: https://github.com/mlococo88/All-Structural/pull/1190) (TBNL-2: long notes as a bold lead and a list — Reference Values, Validation, Method & Manual, the Summary notes list and the Report's own notes; display only, no result change)

Code sites are tagged `TBNL`. Uses `tbNL` and the CSS of TBNL-1 (PR #1185).

### TBNL-2. Long notes split into a lead line and a list, part 2   [display only] [no result change]
- **Request:** as TBNL-1 (engineer, 2026-11-07).
- **Summary notes list (warnings), display only.** The strings in `R.notes` / `R.adv` are byte-identical: the Report's "Note: …" lines, the Validation check `q.adv.filter(t => /^REVIEW: custom glulam has no Ey,min/.test(t))` and every other reader see the same text.
  - In `tbcRun` (after `const adv = [];`) a display-only map `advNL` is added, keyed by the exact text: `const nlMsg = (lead, items) => { const t = [lead, ...items].join(' '); advNL[t] = { lead, items }; return t; };`.
  - The map is a non-enumerable property of the `adv` array (`Object.defineProperty(adv, 'nl', { value: advNL })`), so `R.adv.nl` is available to the display but is not part of the results (JSON, saved data, test comparisons).
  - Six messages are now built as `nlMsg(lead, [sentences])`. The joined text equals the old literal exactly (checked: `R.adv` / `R.notes` identical in every case):
    - "REVIEW: custom glulam has no Ey,min …" (the REVIEW sentence is the lead, so the action comes first);
    - "Incised timber: …";
    - "Compression-face end notch: …";
    - "Fixed support: …";
    - "Continuous beam: the live, roof live and snow …";
    - "Wet service: creep factor K_cr = 2.0 used …".
  - `buildSummary`: `nlH(m)` (reads `R.adv.nl`) shows such a message as a lead and a sub-list (`tbNL`). Other messages are unchanged.
  - Report (Notes and references, anchor `R.notes.concat(R.adv).forEach(m => { const q = R.adv.nl`): "Note: " + lead, then one "• " line per item.
- **Report model notes** (`tbrModel`), new `tbrNL(lead, items)` (before `const tbrTbl =`) gives a lead note and one "• " note per item:
  - §1.1 "Ratio = demand / capacity; ≤ 1.000 passes. …" → Each ratio links / Stresses (ASD) or LRFD / The same values.
  - §2.1 "Units: lb, ft, in., psi unless noted. …" → Every value in this report….
  - §4.1 "psi. Source: …" → F_t and F_c are listed only….
  - §5.1 "Bold = governing for bending, shear or bearing. …" → C_D or λ / M = …; V = … / Statics.
- **Appendix C (Method and manual), `tbrDomItems`:** a list item with a sub-list prints as "• lead", then one "– " line per sub-item. Anchor `// TBNL: a list item with a sub-list`.
- **Notes changed (anchor = the old opening text → new lead → item lead words).** Every sentence, number, citation and link is kept, in the same order. Only lead words, list-start capitals, end punctuation and the joining words named below are new.
  1. Reference Values warnBox, "<b>Verify the built-in values.</b> Every value below…" → Entered without the printed documents / Before use / last sentence.
  2. Table 4A hint, "psi. SPF No.1 and No.2…" → lead "Values in psi." → SPF / F<sub>t</sub> and F<sub>c</sub> / Stud 8 in. and wider.
  3. Table 4B hint, "psi. Select Structural and No.1 were added…" → "Values in psi." → first sentence / Not built in ("…grades; use Manual values") / Widths over 12 in. / F<sub>t</sub> and F<sub>c</sub>.
  4. Table 4D hint, "psi. Added in Phase 2 (fix log R3, open item O3)…" → "Values in psi." → Added / Size class from the section / C<sub>F</sub> / Flat use…, Table 4D footnote / Wet service / last sentence.
  5. Table 5A hint, "psi. F<sub>bx</sub><sup>+</sup> for positive moment…" → "Values in psi." → F<sub>bx</sub><sup>+</sup> / Bearing / Wet service C<sub>M</sub> / Volume factor / Notches / Added.
  6. LRFD factors hint, "All values verify. LRFD adjusted value…" → lead "All values verify." → LRFD adjusted value / F<sub>b</sub>* / W / Not used (the 0.5L option…) / Not offered (λ = 1.25 (impact)) / Added.
  7. SCL note, "No SCL values are built in: the reference design values…" → lead "No SCL values are built in." → From the manufacturer’s literature, which governs (NDS 8.2, 8.3.6) / The tool applies / Not covered (manufacturer) / C<sub>r</sub>.
  8. Size factor hint, "NDS Supplement 2018 Table 4A footnotes verify. …" → lead (same) → Table 4B (SP) / A non-standard width / Timbers (5x5 and larger…).
  9. Validation, "Closed forms: AISC Steel Construction Manual Table 3-23…" → lead (same) → Section / Fix-log case / Rounding.
  10. Validation, parity note, "A single span on two pin supports runs exactly…" → lead (first sentence) → Files / Checked.
  11. Method & Manual, Scope paragraph, "Beams of sawn lumber (…)" → lead "Beams checked for bending, shear, bearing and deflection." → Materials / Checked by / Layout.
  12. Method & Manual list items as a lead and a sub-list:
      - Inputs: Loads (Area loads / Point loads), Material (Sawn lumber / Glulam / SCL);
      - Analysis: "A single span on two pins uses statics…" (Any other layout / The solver), the ASD / LRFD item (new lead "Load combinations": ASD / LRFD / Wind);
      - Checks: Bending (Per span / l<sub>u</sub> / l<sub>e</sub> per Table 3.3.3 / R<sub>B</sub> ≤ 50), Shear (V / A point load within d of a support / End notch), Deflection (Per span / Limits / Wind / Always at service loads), Glulam (F<sub>bx</sub><sup>+</sup> / Volume factor / Wet service / End notch / Bearing), SCL (Values / C<sub>V</sub> / Repetitive member factor / Not covered);
      - Saved data: Files (Export JSON / Open file / Dressed sizes), Shared project info (Shared and received / last sentence);
      - Limitations: "No axial load, no torsion, no lateral load on the weak axis." (Notches / Shear / Creep).
  13. The six Summary notes listed above.
- **Not changed:**
  - short notes;
  - table cells (the l<sub>e</sub> and dressed-size rows of the factors table, the references table);
  - the worked steps' own notes (`SharedSteps`, shared);
  - the existing "Notes on the Summary tab" Report line, which joins the Summary notes box without spaces between items. This is old behaviour, not changed here (open item).
- **Formulas, factors, units, code references:** none changed (§4 does not apply). `tbcRun` changes only by building six message strings from parts and attaching the display map to `adv` (non-enumerable). **Saved data:** none.
- **Check case:** 3 spans 12 / 14 / 10 ft, support C fixed, D 15 / L 40 psf, W −20 psf. The Summary notes box shows:
  - "Fixed support: bearing is checked with the vertical reaction only (uniform Fc⊥ stress over the bearing length)." with one sub-item;
  - "Continuous beam: the live, roof live and snow area loads act on all spans at once." with two sub-items.
  - `R.adv` is the same two strings as before, character for character.
- **How verified:** headless Chromium, origin/main (after #1185) vs the branch, the 9 cases of TBNL-1:
  - `TBC.res` identical (JSON), including `R.adv` / `R.notes`;
  - the digit sequence of every input tab, every output tab, the governing strip and the Report (text and full HTML, all appendices on) identical;
  - Validation 123/123;
  - 0 console errors;
  - no horizontal scroll at 390 px;
  - `tests/check-syntax.mjs` and `tests/smoke/project-library.mjs --tool timber`: pass.
- **Other copies:** none.

## 2026-11-08 — PR: claude/timber-left-summary (PR #1194: https://github.com/mlococo88/All-Structural/pull/1194) (TBLS: the Summary checks in a left summary column from 1200 px, as Retaining Wall / Spread Footing / Light Pole / Shear and Moment Diagrams)   [display only; no result change]

### TBLS. Check summary column on the left at 1200 px and wider   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel to the tools that have summary / result cards, as in:
  - Retaining Wall Designer (RWDL #959, RWLB #984);
  - Spread Footing (SFLB #988);
  - Light Pole and Sign Post (LPLB #991);
  - Shear and Moment Diagrams (SMLS #1130).
- **What changed (screen only):**
  - **New column.** At **1200 px and wider**, a new column `#tbcDashCol` sits left of the input panel: **240 px** from 1200 to 1499 px, **280 px** from 1500 px. Title "Check summary".
  - **Head.** The « button, the title and a count badge ("n NG", or "no NG").
  - **Sub-line.** The governing check and utilization, as the governing strip ("Governing: … · nn.n %"), and the member.
  - **One line per check of the Summary tab:** name, ratio (3 decimals), OK / NG. The lines are Bending, Shear, Bearing, Deflection L/n live/snow, Deflection L/n total and ΣR = ΣF. When a code limit is violated, a first line "Code limits" shows the number of violations, NG, and lists them.
  - **Expand button (▸ / ▾).** Shows the governing combination (the Summary chip's grey text) and "→ <tab> · <card>". NG lines start expanded.
  - **Click a line (or Enter / Space).** Opens the card that works the value and flashes it, through `tbcGoto` (the "Worked in" links):
    - Bending → Adjusted bending design value and check (`bCap`);
    - Shear → Adjusted shear design value and check (`sCap`), or Notched ends (`sNotch`) when the notch governs;
    - Bearing → Bearing perpendicular to grain (`brCalc`), or Supporting members and point loads (`brX`, added to `TBC_CARDS`) when a supporting member or a point-load bearing governs;
    - Deflection → Deflection checks (`dfCheck`);
    - ΣR = ΣF → Support reactions (`anaReac`);
    - Code limits → the Summary tab.
  - **Collapse.** « shrinks the column to a 42 px strip (vertical title and badge); » opens it again. The Plotly diagrams are re-laid out when the output column changes width.
  - **Below 1200 px nothing changes.** The column is hidden; the tablet and phone layouts are as before, inputs first. The Summary tab is unchanged at every width (hero, chips, notes). The column is hidden in print; the Report is unchanged.
- **Where (`Timber Beam Check.html`):**
  - **CSS:** before `@media print{\n  html,body{background:#fff!important;…`, the block starting `/* TBLS (2026-11-08, engineer: the summary checks in a left summary panel`. Rules: `#tbcDashCol{display:none}`, `@media screen and (min-width:1200px){ body.tbcDashWide #tbcDashCol{display:block;flex:0 0 280px;width:280px;…} … }`, the 1200–1499.98 px rule (240 px) and `@media print{#tbcDashCol{display:none!important}}`.
  - **HTML:** first child of `<div id="main">`:
    ```html
    <aside id="tbcDashCol" aria-label="Check summary">
      <div id="tbcDashHead"><button type="button" id="tbcDashTgl" aria-controls="tbcDash" aria-expanded="true">&laquo;</button><h2 id="tbcDashTtl">Check summary</h2><span id="tbcDashCnt"></span></div>
      <div id="tbcDashSub"></div>
      <div id="tbcDash"></div>
    </aside>
    ```
  - **JS:**
    - `tbcChips()` (before `function buildSummary(pg)`): the Summary chip list moved out of `buildSummary` unchanged, plus a 5th field (the card). `buildSummary` now uses `const chips = tbcChips();`. This is a pure refactor: the same labels, ratios and texts.
    - Before `/* ---- shared descriptions ---- */`: `TBDD`, `tbcDashRender()`, `tbcDashPlace()`, `tbcDashColl()` and a start-up IIFE, as `smdDashRender` / `smdDashPlace` / `smdDashColl` (SMLS).
    - `renderOutput()` now also calls `tbcDashRender()`.
    - Method & Manual, Saved data, "This browser" item: the new key is named.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). The column shows the ratios the Summary tab shows (`R.dcr`, `R.defl`, the same ΣR = ΣF test), with the same rounding (`f3`).
- **Saved data (§5):** no key or format changed. New per-browser UI key **`tbc_dashCollapsed_v1`** ('1' = column shrunk; '0' or absent = open). It is tool-prefixed, written only when « / » is clicked, and is not in the project, the autosave or the export.
- **Decisions (pending engineer review):**
  1. Breakpoints and widths as SMLS / SFLB: from 1200 px; 240 px up to 1499 px; 280 px from 1500 px.
  2. The column sits left of the input panel, as in Shear and Moment Diagrams (the tool's results are tabs right of the inputs).
  3. The Summary tab keeps its hero and chips at every width. They are a tab of their own, and the Report reads the tab; the column is an extra view, not a move.
  4. The warnings ("Notes:" box) stay on the Summary tab. The column shows only the code-limit violations (NG), as one "Code limits" line.
  5. A click opens the card through `tbcGoto`. Like the "Worked in" links, this remembers the opened result tab in the autosave (`M.ui.outTab`).
- **Check case:** default joist changed to 3 spans 12 / 14 / 10 ft, support C fixed, L 120 psf, end notch 3 in. At 1440 px the column lines are:
  - Code limits 1 NG ("End notch 3 in. exceeds d/4 = 2.31 in. (NDS 4.4.3.2). Not permitted.");
  - Bending 3.372 NG;
  - Shear 1.629 NG (notch);
  - Bearing 0.484 OK;
  - Deflection L/360 0.519 OK;
  - Deflection L/240 0.421 OK;
  - ΣR = ΣF all OK;
  - badge "3 NG".
  These are the same numbers as the Summary chips. Clicking Shear at 1280 px opens the Shear tab with "Notched ends" flashed at the top.
- **How verified:**
  - **Results.** origin/main vs the branch, 9 cases (as TBNL-1). `TBC.res` is identical. The digit sequences of all tabs and the Report are identical, except:
    - the Method & Manual key sentence (and Appendix C);
    - the Plotly axis ticks of the Analysis Results and Deflection diagrams at 1440 px, whose output column is narrower now.
  - **Layout** at 1920, 1440, 1280, 1024 and 390 px:
    - column 280 / 240 / 240 px, ending where the input panel starts;
    - none at 1024 and 390 px;
    - no sideways page scroll;
    - « gives 42 px and `tbc_dashCollapsed_v1` = '1', kept after a reload; » gives '0' and 240 px.
  - **Console:** 0 errors.
  - **Tests:** `tests/check-syntax.mjs`; `tests/smoke/project-library.mjs --tool timber` (ALL PASS). Timber has no entry in `tests/smoke/phone-layout.mjs`; checked by hand at 390 px.
- **Other copies:** none (pattern as SMLS; no shared code).

## 2026-11-08 — PR: timber-report-notes (PR #1216: https://github.com/mlococo88/All-Structural/pull/1216) (TBNS: the Report's "Notes on the Summary tab" prints the Summary "Notes:" box one item per line)   [display only; no result change]

- **Problem (pre-existing):** the Summary tab's warnings box (`buildSummary`, anchor `'<b>Notes:</b><ul>'`) is a bold lead and a plain `<ul>`. `tbrHarvest()` read it with `tbrHtx(e)` (tags stripped), so the Report line under "Notes on the Summary tab" ran the lead and every item together with no space: `Notes:Fixed support: bearing is checked ... length).The effect of the fixing moment ...` and `Notes:Net uplift reaction ... edge.Negative dead load entered ...`. Only this box has this shape (`grep "'<b>[^']*</b><ul>'"`: one hit).
- **Where:** `Timber Beam Check.html`, Report port (TBRP).
  - New function `tbrBoxParts(e, warn)`, directly after `function tbrNLParts(e, warn) { ... }`:
    ```js
    function tbrBoxParts(e, warn) {
      const C = [...e.children], U = C.filter(c => /^(UL|OL)$/.test(c.tagName) && !c.matches('.tbNLu'));
      if (U.length !== 1 || C.some(c => c !== U[0] && !/^(B|STRONG)$/.test(c.tagName)) || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return null;
      const P = C.filter(c => c !== U[0]).map(c => ({ type: 'note', warn, text: tbrHtx(c) }));
      [...U[0].children].forEach(li => { const q = tbrNLParts(li, warn);
        if (q) q.forEach((x, k) => P.push(Object.assign({}, x, { text: k ? x.text.replace(/^• /, '– ') : '• ' + x.text })));
        else P.push({ type: 'note', warn, text: '• ' + tbrHtx(li) }); });
      return P.filter(q => q.text && q.text !== '• ');
    }
    ```
  - `tbrHarvest()`, after the line `if (nl) { nl[0] = Object.assign({}, nl[0], { text: pre + nl[0].text }); nn.push(...); return; }`, added:
    ```js
    const bx = tbrBoxParts(e, w);   // TBNS: printed as its parts; text as before, so the report keeps or leaves out the box as before
    if (bx && bx.length) { bx[0] = Object.assign({}, bx[0], { text: pre + bx[0].text }); nn.push({ type: 'note', warn: w, text: pre + tbrHtx(e), parts: bx }); return; }
    ```
    Before, such a box fell through to `nn.push({ type: 'note', warn: w, text: pre + tbrHtx(e) });`.
  - The note's `text` (used only by the `fresh` test in `tbrAddPorted`) is unchanged, so the Report keeps or leaves out the box exactly as before; only its printing changes (`parts`, as TBNL).
- **After:** `Notes:` then one line per item, `• Net uplift reaction ...` / `• Negative dead load entered (D = -5 psf) ...`. An item that is a long note (TBNL lead and list, e.g. the fixed-support note) prints `• <lead>` and its own items as `– <item>` lines.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data (§5):** none.
- **Check case:** default joist with D = −5 psf. Report §1.3 before: `Notes:Net uplift reaction in at least one combination: provide an uplift connection, and check lateral bracing of the bottom (compression) edge.Negative dead load entered (D = -5 psf): check ...`. After: `Notes:` / `• Net uplift reaction in at least one combination: ...` / `• Negative dead load entered (D = -5 psf): check the input. ...`. Same digits in the same order.
- **How verified:** origin/main vs the branch, headless, 3 states (default; D = −5 psf; support A fixed): the digit sequence of every output tab (Summary ... Method & Manual), of the Report tab as shown and of the whole printed Report (`SharedReport.html(TBRP.doc, { lazy: false })`) is identical; the text differs only in the Report's §1.3 lines above (states 2 and 3); default: text identical. 0 console errors. Tests: `tests/check-syntax.mjs "Timber Beam Check.html"` (pass); `tests/smoke/project-library.mjs --tool timber` (ALL PASS). Timber has no entry in `tests/smoke/phone-layout.mjs`.
- **Other copies:** none.
- **Open items:** the same warnings are also printed in §10 "Notes and references". The `fresh` test in `tbrAddPorted` keeps the §1.3 copy only because the run-together text never matched §10; this change keeps that behaviour (no item dropped). Whether §1.3 should repeat them is for the engineer.

## 2026-11-10 — PR: asm-notes-timber (PR #1304: https://github.com/mlococo88/All-Structural/pull/1304) (TBASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10, #1284)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every "Decision (pending engineer review)" and engineer's decision / definition in this log (R1-a…R1-i, P2-1…P2-10, O4–O14, TBK1, TBE1, TBF1, TBB1, TBN1, TBL1, and the UI decisions of TBRP, TBHD, STDS, TBLS), and the bodies of #150, #1008, #1011, #1014, #1027, #1034, #1038. The full table is in the PR. Items already stated were left as they are; UI-only items need no note.
- **Report:** the result tabs' `.hint` / `.note` boxes that are not yet in the Report are printed under "Notes on the <tab> tab" of the matching section (`tbrHarvest`, TBRX), so the card notes below reach §6, §7 and §8 with no Report code change.
- **Where (anchor = text before the change):**
  1. `buildBend`, anchor `mkSec(pg, 'bCL', 'Beam stability factor C<sub>L</sub>', body => clBlock(body, c, i, sign));`. After: the arrow body is `{ clBlock(body, c, i, sign); body.appendChild(el('div', 'hint', tbNL('Beam stability basis (NDS 2018 3.3.3):', [...]))); }` with the items: R_B ≤ 50 (3.3.3.7) enforced for an edge only in a span where that edge is in compression in some combination (top: positive moment; bottom: negative; "same as top edge": either), a round-off moment counts as zero (P2-10, P2-1); l_e: single span with uniform load only → Table 3.3.3 uniform-load row, point loads / continuous / cantilever → footnote 1 (R1-b, O5; code `const fn1 = hasPL || !simple`); glulam only: F_bE uses E_y,min (3.3.3.8), custom glulam without E_y,min → E_x,min × `GL_EYMIN_RATIO.toFixed(4)` (TBE1).
  2. `buildShear`, card `sDemand`, after the "Shear stress" `calc(...)`: `if (R.shearXd) body.appendChild(el('div', 'hint', tbNL('x/d reduction (NDS 2018 3.4.3.1(b)), as applied:', [...])))`: only downward point loads within d, x from the support point; used only where lower than with full loads; reactions, bearing, notched-end check, moments and deflections use full loads (O4 / S1-a; code `const Pv = shearXd ? … p.mag > 0` and `if (sx.Vd < Vd)`).
  3. `buildShear`, both `sNotch` cards, after `result: \`Notched-end ratio ${f3(c.r_vn)}\` });`: a hint `tbNL('Notch basis:', [...])`: same face and depth at both end supports (O8); compression face only: e not entered = d_n, the tension-face limit (d/4, NDS 2018 4.4.3.2; glulam the lesser of d/10 and 3 in., 5.4.4.1) also applied, glulam C_vr (5.3.10) kept; an interior notch is an input error, not checked (4.4.3.1, 5.4.4.1) (TBN1 decisions; code `const notchFace =`, `notchLim`).
  4. `buildBearX`, the "Supporting member (fix log TBB1)" note. Before: items `Its F_c⊥ …`, `Point loads: checked on the beam where a bearing length is entered for the load.`, `The post, hanger or member that delivers the load is not checked here.` After: + `Supporting member: the beam's reaction on the contact area b × l_b; taken as sawn lumber for wet service (glulam support: enter its value with this in mind)`; + `At one location the point loads are added in each combination and bear on the shortest l_b entered there; a net upward load counts as zero.`; + `Under a point load F′c⊥ takes C_b (NDS 2018 3.10.4) when the load is at least 3 in. from both member ends, else C_b = 1.0` (+ glulam: compression-face F_c⊥x); + `The bearing ratio of a combination is the largest of the beam at its supports, each supporting member and each point-load bearing.` (TBB1 decisions; code `plBear`, `Rb = Math.max(Pc, 0)`, `g.cbOK = endDist >= 3`, `const gx = …`).
  5. `buildDefl`, footnote-d card. `where` row: + `; this tool takes the member as not dry when Wet service is ticked or K<sub>cr</sub> ≥ 2`. `result` before: `'Information only (fix log TBL1, decision pending engineer review): the check above …'`; after: `'Information only (IBC 2018 Table 1604.3 footnote d; fix log TBL1): the check above …'` (**"pending engineer review" removed**; code `const cIBC = (wet || Kcr >= 2) ? 1.0 : 0.5;`).
  6. Report `tbrModel()`, step `df.IBC`: `ref: 'IBC 2018 Table 1604.3 footnote d' })] }];` → `ref: 'IBC 2018 Table 1604.3 footnote d', note: 'The member is taken as not dry at installation or in use (immediate D) when Wet service is ticked or K_cr ≥ 2, else as dry (0.5D).' })] }];`.
  7. `buildRefv`, Table 4D note. Before: `['Wet service:', 'F<sub>c⊥</sub> × 0.67 only.']`. After: `… × 0.67 only; applied to the Southern Pine timbers too, whose tabulated F<sub>c⊥</sub> may already be a wet-service value (conservative).` (P2-4; code `if (cat === 'timber') { CM.Fcp = 0.67; }`).
- **Governing provisions (cited, unchanged):** NDS 2018 3.3.3 (3.3.3.7, 3.3.3.8, Table 3.3.3 and footnote 1), 3.4.3.1(b), 3.4.3.2, 4.4.3.1, 4.4.3.2, 5.3.10, 5.4.4.1, 3.10.4; NDS Supplement 2018 Tables 4D, 5A; IBC 2018 Table 1604.3 footnote d.
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5).
- **Check case:** default joist with 2 spans 12 / 14 ft, latTop "at supports only", support A on HF (405 psi), point loads 800 lb D at 0.4 ft (l_b 3.5), 1200 lb L + 300 lb D at 6 ft (l_b 3.5 / 2.5), −200 lb W at 20 ft, x/d ticked, Wet, 2 in. compression-face notch, e blank: Bending tab shows the Beam stability basis list; Shear tab shows the x/d list and the Notch basis list (d/4); Bearing tab lists the four new items; Deflection footnote-d card reads "Information only (IBC 2018 Table 1604.3 footnote d; fix log TBL1)"; Report §6.4, §7, §8 "Notes on the … tab" carry the lists and §9 df.IBC the c rule. Every number unchanged.
- **How verified:** main (4305f13) vs branch, headless, five projects (default; the check case; glulam 24F-1.8E LRFD wet, compression-face notch e = 3, point load with l_b; custom glulam without E_y,min, notch; SP 6x12 No.1 wet, notch): `TBC.res` identical; every output tab and the whole Report (`SharedReport.html(TBRP.doc, { lazy: false })`): lines on both sides identical, the only changed lines being the note text above; extra digits only those in the added text (article numbers, 2018, 50, 0.7667, 3 in., 1.0, K_cr ≥ 2, 0.5D); 0 console errors; no sideways scroll at 390 px. `node tests/check-syntax.mjs`; smoke `project-library --tool timber`, `github-sync-tools --tool timber`, `home-projects --tool timber`: pass.
- **Other copies:** none.
- **Open items:** none new. The code comment in `tbcRun` (`decision pending engineer review: conservative`, TBK1) is not shown in the app and is unchanged.

## 2026-11-10 — PR: claude/hoc-timber (PR #1393: https://github.com/mlococo88/All-Structural/pull/1393) — Project tab: "Shared project info" becomes "Hand-offs" with Receive / Send groups (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** `#prjPane`, section `<span class="secTitle">Shared project info</span>` (`#projShare`) → `<div class="sec" id="tbcHo">` "Hand-offs": a note (nothing changes until you confirm; replaces "Copy the title block from or to the other tools."); "Receive from other tools": Shared project info (`#btnUseShared`); "Send to other tools": Shared project info (`#btnShare`). Same ids and handlers (`$('btnUseShared').addEventListener…`, `$('btnShare')…`).
- CSS after `#prjPane .secHead{cursor:default}`: `#prjPane #tbcHo .hoRow`, `.hoFrom`, `.hoGrp`.
- **Provisions:** none. **Check case:** main vs branch probe (seeded `projectMeta`; Use shared project info → Share project info): the dialogs, the title block and all localStorage keys byte-identical (times and random ids normalised): `projectMeta(.updatedAt)`, `projectMeta.adopted.timberBeamCheck`, `tbc_autosave_v1`.
- **Saved data (§5):** none. **Decisions (pending engineer review):** none beyond the layout (the card stays where the section was, so no link). **Other copies:** none.

## 2026-11-16 — PR: timber-aashto-t1 (PR #1590: https://github.com/mlococo88/All-Structural/pull/1590) (TBA1: design code switch "NDS 2018 / AASHTO LRFD 10th Ed.", phase T1: AASHTO stringer reference values, adjustment factors and resistance factors; no AASHTO checks yet)   [new capability] [NDS results unchanged] [saved data: new optional field]

Engineer decisions (2026-11-16): AASHTO LRFD 10th Ed. stringer design is added to this tool behind a code switch; first version stringers only (sawn lumber, timbers, glulam); AASHTO only (no owner rules yet). Phases: **T1 (this entry)** code switch + materials and resistance; T2 bridge loads; T3 checks; T4 report, hand-checked example, tests. Line numbers drift; search for the anchor text. Every code site is tagged `TBA1`.

### TBA1-a. What changes for the user
- **Factors input tab:** a new first card "Design code" with the select "Design code" (`data-fkey="dcode"`): *NDS 2018 (buildings; ASD / LRFD)* (default) or *AASHTO LRFD 10th Ed. (bridge stringer)*.
- **NDS 2018 (default):** nothing else changes. Every result, tab, the Report and the saved data are identical to origin/main (proof: How verified).
- **AASHTO LRFD 10th Ed.:**
  - Input panel: Material tab: material type (SCL disabled: Section 8 has no SCL values), AASHTO species and grade (Table 8.4.1.1.4-1; the grade list follows the size class), size (the same size list and custom b × d as NDS), or for glulam the AASHTO combination (Tables 8.4.1.2.3-1 and -2), species group (laminations), width, laminations / custom section; cost. Factors tab: wet service, incised, flat use (the same project fields as NDS), deck factor (sawn), "special tension laminations omitted" (glulam). The NDS-only cards (method, temperature, repetitive member, lateral support, deflection, notch) are hidden and kept in the project. Loads tab: a notice that the building loads are not used.
  - Output: two tabs, **AASHTO Materials** and **Report**. The NDS tabs, the NDS checks and every PASS / FAIL are not shown. A notice at the top of the AASHTO Materials tab, the governing strip ("AASHTO LRFD 10th Ed. · materials and resistance only — no checks yet: no PASS / FAIL"), the header title and the left column say so. The left column lists φF<sub>b</sub>, φF<sub>v</sub>, φF<sub>c⊥</sub> (Strength I) and E without OK / NG; a click opens the card where they are worked.
  - AASHTO Materials tab (CLAUDE.md §6, every value worked): 1. Reference design values (source table and row, the reductions of Art. 8.4.1.2.3 worked); 2. Adjustment factors (C<sub>KF</sub>, C<sub>M</sub>, C<sub>F</sub> or C<sub>V</sub>, C<sub>fu</sub>, C<sub>i</sub>, C<sub>d</sub>, each worked; C<sub>λ</sub>; factor table); 3. Adjusted design values (Eq. 8.4.4.1-1, -2, -5, -6 worked at Strength I; the products without C<sub>λ</sub>; table by limit state: value = product × C<sub>λ</sub>, φ × value, both written out) with "Worked in" links to cards 1 and 2; 4. Notes and assumptions.
  - Report (shared viewer): 1 Status (no checks yet), 2 Project and inputs, 3 Materials and resistance (reference values, factor steps, adjusted-value steps, the limit-state table with a "see §" link to the product step), 4 Notes and references.

### TBA1-b. §4 callouts (CLAUDE.md)
1. **No existing NDS formula, factor, table value, unit or code reference changed.** `tbcRun`, every NDS table and every NDS tab are untouched; the AASHTO engine is a separate pure function `tbcAashto(m)`. Proof: How verified (0 differences).
2. **New calculations (no previous result exists), AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024):**
   - Reference values: sawn lumber Art. 8.4.1.1.4, **Table 8.4.1.1.4-1** (all 122 rows: DF-L, Eastern Softwoods, Hem-Fir, Mixed Southern Pine, Northern Red Oak, Red Maple, Red Oak, Southern Pine, Spruce-Pine-Fir, Spruce-Pine-Fir (South), Yellow Poplar; dimension, beams and stringers, posts and timbers; SP / MSP by width and "5 in. × 5 in. and larger"); glulam Art. 8.4.1.2.3, **Table 8.4.1.2.3-1** (24 combinations: F<sub>bxo</sub><sup>+</sup>, F<sub>bxo</sub><sup>−</sup>, F<sub>cpo</sub> tension / compression face, F<sub>vxo</sub>, E<sub>xo</sub>) and **Table 8.4.1.2.3-2** (15 combinations: E<sub>o</sub>, F<sub>cpo</sub>, F<sub>bxo</sub>, F<sub>vxo</sub>). ksi, E in ksi, as tabulated.
   - Art. 8.4.1.2.3 reductions: glulam F<sub>vx</sub> × 0.72 (members subject to impact or cyclic loading; applied always to a bridge stringer); Table 8.4.1.2.3-1 F<sub>bx</sub> × 0.75 (d ≥ 15 in.) / × 0.85 (d < 15 in.) when special tension laminations are omitted (input); Table 8.4.1.2.3-2 F<sub>bx</sub> × 0.88 for d > 15 in.
   - Adjusted values, Art. 8.4.4.1: F<sub>b</sub> = F<sub>bo</sub> C<sub>KF</sub> C<sub>M</sub> (C<sub>F</sub> or C<sub>V</sub>) C<sub>fu</sub> C<sub>i</sub> C<sub>d</sub> C<sub>λ</sub> (Eq. 8.4.4.1-1); F<sub>v</sub> = F<sub>vo</sub> C<sub>KF</sub> C<sub>M</sub> C<sub>i</sub> C<sub>λ</sub> (-2); F<sub>cp</sub> = F<sub>cpo</sub> C<sub>KF</sub> C<sub>M</sub> C<sub>i</sub> C<sub>λ</sub> (-5); E = E<sub>o</sub> C<sub>M</sub> C<sub>i</sub> (-6).
   - C<sub>KF</sub> = 2.5/φ, 2.1/φ for compression perpendicular to grain (Art. 8.4.4.2); C<sub>M</sub> Table 8.4.4.3-1 (sawn; ≤ 4 in.: F<sub>b</sub> 1.00 if F<sub>bo</sub>C<sub>F</sub> ≤ 1.15 ksi else 0.85, F<sub>v</sub> 0.97, F<sub>cp</sub> 0.67, E 0.90; > 4 in.: F<sub>cp</sub> 0.67, others 1.00; SP / MSP timbers 1.0 wet or dry) and Table 8.4.4.3-2 (glulam 0.80 / 0.875 / 0.53 / 0.833); C<sub>F</sub> Table 8.4.4.4-1 (dimension lumber except SP / MSP, which take 1.0, or 0.9 over 12 in.), Eq. 8.4.4.4-1 / -2 (beams and stringers on the narrow face, posts and timbers), Table 8.4.4.4-2 (beams and stringers on the wide face); C<sub>V</sub> Eq. 8.4.4.5-1 (a = 0.05 SP, 0.10 other); C<sub>fu</sub> Table 8.4.4.6-1; C<sub>i</sub> Table 8.4.4.7-1; C<sub>d</sub> Tables 8.4.4.8-1 / -2; C<sub>λ</sub> Table 8.4.4.9-1 (Strength I 0.8, II 1.0, III 1.0, IV 0.6, Extreme Event I 1.0); φ Art. 8.5.2.2 (flexure 0.85, shear 0.75, compression perpendicular to grain 0.90).
   - **Check case 1 (by hand), 2x10 DF-L No. 2, dry, edgewise:** F<sub>bo</sub> = 0.900 ksi; C<sub>KF</sub> = 2.5/0.85 = 2.9412; C<sub>M</sub> = 1.0; C<sub>F</sub> = 1.1 (width 10 in., 2 in. thick); C<sub>fu</sub> = C<sub>i</sub> = C<sub>d</sub> = 1.0; Strength I C<sub>λ</sub> = 0.8: F<sub>b</sub> = 0.900 × 2.9412 × 1.0 × 1.1 × 1.0 × 1.0 × 1.0 × 0.8 = **2.3294 ksi**, φF<sub>b</sub> = 0.85 × 2.3294 = **1.980 ksi** (= 2.5 × 0.900 × 1.1 × 0.8). F<sub>v</sub> = 0.180 × 3.3333 × 0.8 = 0.480 ksi; F<sub>cp</sub> = 0.625 × 2.3333 × 0.8 = 1.1667 ksi; E = 1600 ksi. Before: no AASHTO result.
   - **Check case 2 (by hand), 6x16 DF-L No. 1 Beams and Stringers (5.5 × 15.5 in.), wet:** F<sub>bo</sub> = 1.350 ksi; C<sub>KF</sub> = 2.9412; C<sub>M</sub> = 1.00 (> 4 in.); C<sub>F</sub> = (12/15.5)<sup>1/9</sup> = 0.97196; C<sub>fu</sub> = C<sub>i</sub> = C<sub>d</sub> = 1.0; C<sub>λ</sub> = 0.8: F<sub>b</sub> = 1.350 × 2.9412 × 1.00 × 0.97196 × 0.8 = 3.97059 × 0.97196 × 0.8 = **3.0874 ksi**; φF<sub>b</sub> = 0.85 × 3.0874 = **2.6243 ksi**. F<sub>cp</sub> = 0.625 × 2.3333 × 0.67 × 0.8 = 0.7817 ksi; F<sub>v</sub> = 0.170 × 3.3333 × 1.00 × 0.8 = 0.4533 ksi; E = 1600 ksi.
   - **Check case 3, glulam 24F-V4 DF/DF 5-1/8 × 18 in., 30 ft span, wet, special tension laminations omitted:** F<sub>bxo,r</sub><sup>+</sup> = 0.75 × 2.400 = 1.800 ksi (d = 18 ≥ 15); F<sub>vxo,r</sub> = 0.72 × 0.265 = 0.1908 ksi; C<sub>V</sub> = [(12/18)(5.125/5.125)(21/30)]<sup>0.10</sup> = 0.46667<sup>0.1</sup> = 0.92662; C<sub>M</sub> 0.80; F<sub>b</sub><sup>+</sup> = 1.800 × 2.9412 × 0.80 × 0.92662 × 0.8 = **3.1396 ksi**; E = 1800 × 0.833 = 1499.4 ksi.
   - All three are pinned in `tests/engine/timber-aashto.test.mjs` and shown on the AASHTO Materials tab.

### TBA1-c. Saved data (CLAUDE.md §5)
- New **optional** fields, kept only when present: `design.code` (`'AASHTO'`; absent = NDS 2018) and `design.aashto` = `{ sp, gr, gl, deck, noTL }` (AASHTO species key, grade key, glulam combination key — a Table 8.4.1.2.3-1 symbol with species, or `T2-<identification number>` — deck type, tension laminations omitted). `tbcSanitize` reads them (unknown values → defaults `tbcAashtoDefaults()`; `design.code` other than `'AASHTO'` → dropped = NDS). Old projects have neither field and open as NDS, unchanged; an NDS project saved again has no new field (proof below). Switching back to NDS deletes `design.code` and keeps `design.aashto` (choices come back on the next switch; the field is ignored in NDS).
- **Version:** `TBC_VERSION = 4`; `tbcVersionFor(m)` returns 4 only when `design.code === 'AASHTO'` (NDS projects keep 2 / 3), so an earlier copy of the tool refuses an AASHTO project ("newer format") instead of opening it as an NDS building member. No storage key added or changed (`tbc_autosave_v1`, `tbc_projects_v1`, `tbc_inputTab_v1`, `tbc_dashCollapsed_v1`); the output tab `M.ui.outTab` may now be `'aas'` (an earlier copy falls back to Summary).
- Shared between the codes (the same physical member): material type, size / custom b × d, glulam species group, width, laminations, custom section, spans, `design.moisture`, `design.incising`, `design.flatUse`. In NDS mode an NDS glulam combination with a fixed species group still sets the laminations (as before); the AASHTO card says so when it differs.

### TBA1-d. Code (anchors; to re-apply, copy each block from the PR and make each small edit below)
- **Engine block** (inside `TBC-ENGINE`, just before `/* TBC-ENGINE-END */`), anchor `AASHTO LRFD 10th Ed. (2024) stringer materials and resistance (phase T1`: tables `AAS_SAWN`, `AAS_GRADES`, `AAS_CLASS`, `AAS_GL1`, `AAS_GL2`, helpers `aasGlKind`, `aasGlSpecies`, `aasGlIsSP`, factor tables `AAS_PHI`, `AAS_CKF_NUM`, `AAS_CLAMBDA`, `AAS_CM_DIM`, `AAS_CM_TIM`, `AAS_CM_GL`, `AAS_CF_DIM`, `AAS_CF_BS_WIDE`, `AAS_CFU`, `AAS_CI`, `AAS_DECKS`, `AAS_CD_PLANK`, `AAS_GL_FV_IMPACT`, and `tbcAashtoDefaults()`, `tbcAashto(m)` (returns `{ ok, errors, errTab, notes, ref, R0, pre, CKF, PHI, CM, CF, CV, CVd, Cfu, Ci, Cd, base, E, lims[] }`; `lims` = one row per Table 8.4.4.9-1 limit state with F<sub>b</sub>, F<sub>v</sub>, F<sub>cp</sub> (glulam also F<sub>b</sub><sup>−</sup>, compression-face F<sub>cp</sub>) and φ × each).
- **UI block** before `START-UP`, anchor `AASHTO LRFD 10th Ed. mode (TBA1, 2026-11-16; phase T1`: `TBC_CODES`, `AAS_TABS`, `aasA`, `aasNotice`, `aasMemberTxt`, `buildAasMaterialPane`, `buildAasGlulamInputs`, `buildAasFactorsPane`, `aasRefLineHTML`, `buildAasGovStrip`, `tbcAasDashRender`, `aasFacRows`, `aasFacList`, `AAS_SYM`, `aasEq`, `buildAashto` (the AASHTO Materials tab), `PHIv`, `tbrAasModel` (the AASHTO Report).
- Small edits (before → after):
  - `const TBC_SCHEMA = 'timber-beam-check', TBC_VERSION = 3;` → `… TBC_VERSION = 4;` (with the version-4 comment).
  - `function tbcVersionFor(m) { return (m &&` → `function tbcVersionFor(m) { if (m && m.design && m.design.code === 'AASHTO') return 4; return (m &&`.
  - `tbcSanitize`, after the `m.design = { … shearXd: bo(dz.shearXd, false), };` object: `if (dz.code === 'AASHTO') m.design.code = 'AASHTO';` and the `design.aashto` block (anchor `TBA1: the AASHTO code switch (absent = NDS 2018)`).
  - `let M = tbcDefaultModel(), R = null;` → followed by `let A = null;` and `const aasOn = () => !!(M && M.design && M.design.code === 'AASHTO');`.
  - `compute()`: after the `catch`, `A = null; if (aasOn()) { try { A = tbcAashto(M); } catch (e) { … } }`.
  - `buildMaterialPane(P)`: first line `if (aasOn()) { buildAasMaterialPane(P); return; }`.
  - `buildFactorsPane(P)`: after `const dz = M.design;` the `mkSec(P, 'inCode', 'Design code', …)` card and `if (aasOn()) { buildAasFactorsPane(P); return; }`.
  - `refLineHTML()`: first line `if (aasOn()) return aasRefLineHTML();`.
  - `rebuildInputs()`: after the pane builders, the Loads-tab notice `if (aasOn()) panes.loads.insertBefore(el('div', 'warnBox', '<b>AASHTO mode:</b> …'), panes.loads.firstChild);`.
  - `inputTabMarks()`: `((R && R.errors) || []).forEach(…)` → `if (aasOn()) ((A && A.errTab) || []).forEach(t => { if (t) bad[t] = 1; }); else ((R && R.errors) || []).forEach(…)`.
  - `curTab()`: `{ const t = M.ui.outTab; return OUT_TABS.some(x => x[0] === t) ? t : 'sum'; }` → AASHTO first: `if (aasOn()) { const t = M.ui.outTab; return AAS_TABS.some(x => x[0] === t) ? t : 'aas'; }` then the old line.
  - `buildTabBar()`: `OUT_TABS.forEach(` → `(aasOn() ? AAS_TABS : OUT_TABS).forEach(`.
  - `BUILDERS`: `rpt: buildReport });` → `rpt: buildReport, aas: buildAashto });`.
  - `renderTab()`: `if (!R.ok && !['refv', …` → `if (!aasOn() && !R.ok && !['refv', …`.
  - `buildGovStrip()`: first the header-title lines (anchor `TBA1: the header names the code in AASHTO mode`; an NDS-only session never touches the header), then `if (aasOn()) { buildAasGovStrip(); return; }`.
  - `tbcDashRender()`: after `box.innerHTML = ''; cnt.innerHTML = ''; sub.innerHTML = '';` → `if (aasOn()) { tbcAasDashRender(box, cnt, sub); return; }`.
  - `tbcTabName`: `(OUT_TABS.find(…) || [id, id])[1]` → `(OUT_TABS.find(…) || AAS_TABS.find(t => t[0] === id) || [id, id])[1]`.
  - `TBC_CARDS`: added `aasRef`, `aasFac`, `aasAdj` (tab `aas`).
  - `tbrGoto`: `if (!OUT_TABS.some(…)) return;` → `if (!(aasOn() ? AAS_TABS : OUT_TABS).some(…)) return;`.
  - `buildReport(pg)`: before `try { Mo = tbrModel(); …`, the AASHTO branch (`tbrAasModel()`, mount, no appendices / images).
  - CSS: `.govStrip.aas{…}` after `.govStrip.pass`; `.tbcDMsg.aas{…}` after `.tbcDMsg`.
  - `window.TBC` test hook: `get aas()` and `aashto: tbcAashto` added (read-only).

### TBA1-e. Decisions (pending engineer review)
1. **Table 8.4.4.4-1, width ≤ 4 in., 4 in. thick:** the table prints C<sub>F</sub> = **1.54**; **1.5** is used (the value for 2–3 in. thickness and the NDS Supplement Table 4A value; conservative). Affects 4x4 only.
2. **No. 1 & Btr** (DF-L, Hem-Fir dimension lumber) takes the Table 8.4.4.4-1 factors of the listed grades (the same for SS, No. 1, No. 2); Table 8.4.4.8-1 stressed-wood deck: No. 1 & Btr takes the Select Structural C<sub>d</sub> = 1.30 (not listed; conservative); SPF "No. 1 / No. 2" takes 1.50.
3. **Dense grades on the wide face** (Table 8.4.4.4-2 lists SS, No. 1, No. 2): Dense SS → SS factors, Dense No. 1 → No. 1, No. 2 Dense → No. 2.
4. **Table 8.4.4.4-2 E<sub>o</sub> factor** (No. 1 on the wide face 0.90) is applied to E, although Eq. 8.4.4.1-6 lists only C<sub>M</sub> and C<sub>i</sub> (conservative).
5. **Southern Pine / Mixed Southern Pine timbers on the wide face** (one size class): Table 8.4.4.4-2 factors when d − b > 2 in. (beams-and-stringers shape), else Eq. 8.4.4.4-2 with the depth in the load direction. Posts and timbers: Eq. 8.4.4.4-1 / -2 with the depth in the load direction.
6. **Incised timbers:** Table 8.4.4.7-1 is for dimension lumber; the same factors are applied to an incised timber (conservative; a note says so). Not applied to glulam (note).
7. **Glulam F<sub>vx</sub> × 0.72 always** (Art. 8.4.1.2.3: members subject to impact or cyclic loading; a bridge stringer under vehicular load). No input to turn it off.
8. **Special tension laminations** assumed present for Table 8.4.1.2.3-1 (the table's basis); input "Special tension laminations omitted" applies × 0.75 / × 0.85. Table 8.4.1.2.3-2: F<sub>bx</sub> × 0.88 for d > 15 in.; the × 1.18 increase (with special tension laminations, up to 15 in.) is **not** applied (conservative).
9. **Glulam C<sub>V</sub> length L** (between points of contraflexure): no bridge-load analysis until T2, so L = the longest span; a cantilever counts with its adjacent span (an upper bound, conservative). T2 / T3 replace it with the contraflexure points of the bridge loads. b is used as entered (not limited to 10.75 in.; conservative for wider custom sections).
10. **Wet service default:** the project's existing wet / dry setting is used (default dry). Art. C8.4.4.3 recommends assuming wet use without a moisture analysis; the input hint says so. Should AASHTO projects default to wet?
11. **Sawn species / grades**: AASHTO keys separate from the NDS ones (`design.aashto.sp / gr`); mechanically graded lumber (Tables 8.4.1.1.4-2, -3) and grades taken from the NDS (Art. 8.4.1.1.4) are not built in (later).
12. **Version 4** for AASHTO projects (an earlier copy refuses them).

### TBA1-f. How verified
- **Table values:** every row of Table 8.4.1.1.4-1 (122 rows × 6 values) and of Tables 8.4.1.2.3-1 (24 × 6) and 8.4.1.2.3-2 (15 × 4) compared in Node with the text of the AASHTO LRFD 10th Ed. PDF (pdftotext, PDF pp. 76–78, 84–85): 0 mismatches; the pages were also rendered (pdftoppm) and read, and the text matches the rendered tables. The factor tables (8.4.4.3-1, -2, 8.4.4.4-1, -2, 8.4.4.6-1, 8.4.4.7-1, 8.4.4.8-1, -2, 8.4.4.9-1) and Art. 8.4.4.2, 8.5.2.2 were read on the rendered pages (PDF pp. 94–99).
- `node tests/check-syntax.mjs`: all scripts pass.
- `node tests/engine/run.mjs timber-aashto` (new): 9 tests — 26 sample rows (152 values) pinned with their table and row, the factor tables, the three check cases above, CM threshold, SP sizes, flat use, incising, deck factors, input errors (and their input tabs), saved data (absent = NDS, no new field for NDS, version 4, sanitizing, newer format refused). `node tests/engine/run.mjs timber report steps` (the timber tests and the shared report / steps tests the Report uses): 9 files, 97 passed, 0 failed. No shared file is changed.
- `node tests/timber-nds-parity.mjs` (new; origin/main engine vs this engine in Node): **3,952 NDS projects** (every built-in species × grade × size edgewise and flat, every glulam combination incl. custom, SCL, 4 geometries × ASD / LRFD, 18 option sets, 3,000 random projects; 2,544 with results) + 4 legacy files: `tbcSanitize`, `tbcVersionFor`, every field of `tbcRun` and `tbcMigrate`, exact (NaN, −0 kept): **15,816 comparisons, 0 differences**. The origin/main engine refuses an AASHTO (version 4) project. Mutation check: against the engine before PR #1014 the script finds 868 differences.
- `node tests/smoke/timber-aashto.mjs` (new, headless Chromium, `file://`, libraries served locally): **part 1**, origin/main (with its `shared/`) vs this file, 6 NDS projects (default, glulam two spans with notch and snow, LRFD with overhang / uplift / point load / notch / x/d, SCL cantilever, wet flat timber, input error) × 12 output tabs opened by their buttons: tab text, governing strip, left column, Report text (`SharedReport.text`) and `TBC.res`: **294 comparisons, 0 differences**; **part 2**, AASHTO mode switched with the Factors select: only AASHTO Materials and Report tabs, no status chips, no NaN / undefined, no KaTeX errors, the shown F<sub>b</sub> equals the engine's for 6 members (default, 6x16 wet incised, glulam two-span + overhang wet without tension laminations, Table 8.4.1.2.3-2 glulam, SP 8x16 flat, HF 4x6 plank deck), Report, SCL input error marks the Material tab, autosave version 4 + reload gives the same result, 390 px without horizontal scroll, back to NDS gives the same NDS results and no `design.code` saved; 0 console errors. PASS.
- Timber smokes: `node tests/smoke/project-library.mjs --tool timber`, `node tests/smoke/github-sync-tools.mjs --tool timber`, `node tests/smoke/home-projects.mjs --tool timber`, `node tests/smoke/decimal-entry.mjs --tool timber`: all pass. `node tests/compare.mjs --tool page --file "Timber Beam Check.html"`: page.storage same; page.text differs only because the origin/main copy the kit writes has no `shared/` folder (its save card does not load: 5 file-not-found errors on A, 0 on B); part 1 above compares with `shared/`.
- Screenshots of the AASHTO Materials card (1400 px, deviceScaleFactor 1) reviewed.
- **Other copies of this code:** none (tool-specific).

### TBA1-g. Open items (for T2 / T3 or the engineer)
- Not built in: mechanically graded lumber (Tables 8.4.1.1.4-2, -3), tension-reinforced glulam (Art. 8.4.1.3, Table 8.4.1.3.4-1: section with the reinforcement, C<sub>V</sub> = 1 except where the unreinforced zone is in tension, fatigue limits — later), glulam flat use (Table 8.4.4.6-2), glulam widths over 10-3/4 in. on the width list (Table 8.4.1.2.2-1 has 12-1/4 and 14-1/4; custom section works).
- Section 8 items for T2 / T3 noticed while reading: beam stability C<sub>L</sub> with E (no E<sub>min</sub> in AASHTO) and K<sub>bE</sub> (Art. 8.6.2); the lesser of C<sub>L</sub> and C<sub>V</sub>; shear Art. 8.7 (with the 0.72 glulam reduction already in F<sub>v</sub>); bearing Art. 8.8.3 and Table 8.8.3-1; extreme event φ = 1.0 (Art. 8.5.3); deflection Art. 2.5.2.6.2 (Art. 8.5.1); glulam camber; moisture at installation ≤ 19 % (Art. 8.4.1.1.3) and preservative treatment (Art. 8.4.3) as notes.

## 2026-11-16 — PR: claude/timber-aashto-t2 (PR #1591: https://github.com/mlococo88/All-Structural/pull/1591) (TBA2: AASHTO phase T2, part 1 — wet-service default for projects switched to AASHTO; bridge loads on the stringer: DC / DW, number of lanes, live-load distribution factors, dynamic load allowance for wood, load factors; no envelopes and no checks yet)   [new capability] [AASHTO: wet default for newly switched projects] [NDS results unchanged] [saved data: new optional fields, version 5]

Engineer decisions (2026-11-16): T2 = bridge loads; new AASHTO projects default to wet service (Art. C8.4.4.3), the user can switch to dry, NDS projects keep the dry default, existing saved projects keep their saved setting. Part 2 (envelopes along the member, combinations, factored demands, glulam C<sub>V</sub> length) follows in its own PR (TBA3 below this entry when merged). Every code site is tagged `TBA2`.

### TBA2-a. What changes for the user
- **Code switch (Factors tab, "Design code"):** a project switched to AASHTO for the first time (no `design.aashto` yet) is set to **wet service**, with a toast; the AASHTO "Wet service" box can be unticked for dry service. The project's NDS wet / dry setting is kept and comes back when the project is switched back to NDS (and the AASHTO setting comes back on the next switch to AASHTO). A project saved as AASHTO before this version (TBA1) opens with its saved setting.
- **Loads input tab, AASHTO mode:** the building loads (D, L, Lr, S, W, point loads) are replaced by two cards (the building loads stay in the project, unused): **Dead loads DC, DW (Art. 3.5.1)** — deck type, stringer unit weight (blank = Table 3.5.1-1), deck thickness and unit weight (blank = Table 3.5.1-1), wearing surface thickness and unit weight (0.140 kcf), rail / curb / other attachments line load (DC, kip/ft on this stringer), tributary width (blank = S, exterior S/2 + d<sub>e</sub>); **Live load HL-93 and distribution** — interior / exterior stringer, clear roadway width, d<sub>e</sub> (exterior), distribution factors by the tables / lever rule or entered (g moment, g shear), number of stringers N<sub>b</sub> (deflection), IM % (default 0). The stringer spacing S is the Geometry tab's spacing s / 12.
- **New output tab "Bridge Loads"** (AASHTO mode: AASHTO Materials | Bridge Loads | Report): 1. Dead loads (DC, DW), each load worked (equation, values, result) and the totals w<sub>DC</sub>, w<sub>DW</sub>; 2. Live load (HL-93) and dynamic load allowance (the HL-93 definitions, N<sub>L</sub> worked, IM); 3. Live-load distribution factors (table factors worked, or the lever rule as a table of wheel positions, reactions, m and g; the deflection factor); 4. Load combinations and load factors (Strength I, Strength II for a permit vehicle, Service I; γ<sub>p</sub> max / min, γ<sub>LL</sub>, C<sub>λ</sub> with a link to the AASHTO Materials card where it is applied); 5. Notes. Still no PASS / FAIL.
- **Report:** a new section "Bridge loads (AASHTO LRFD 10th Ed. Sections 3 and 4)" (dead-load steps, lanes / distribution factors / IM steps, the load-factor table) with a link to the Bridge Loads tab; the references list names the articles.

### TBA2-b. §4 callouts (CLAUDE.md)
1. **No NDS formula, factor, table value, unit or code reference changed** (`tbcRun` untouched; proof: How verified, 0 differences). **No TBA1 AASHTO formula changed** (`tbcAashto` untouched).
2. **Wet-service default (engineer decision 2026-11-16, Art. C8.4.4.3, AASHTO LRFD 10th Ed.)**: before, a project switched to AASHTO kept the NDS setting (default dry); after, wet (Table 8.4.4.3-1 / -2 factors). Check case, the default member 2x10 DF-L No. 2, edgewise, Strength I (C<sub>λ</sub> = 0.8), C<sub>KF</sub> = 2.9412 / 3.3333 / 2.3333:
   - F<sub>b</sub>: F<sub>bo</sub>C<sub>F</sub> = 0.900 × 1.1 = 0.990 ksi ≤ 1.15 ksi → C<sub>M</sub> = 1.00: **2.3294 ksi before and after** (φF<sub>b</sub> 1.980 ksi).
   - F<sub>v</sub>: 0.180 × 3.3333 × C<sub>M</sub> × 0.8: dry 1.00 → **0.4800 ksi**; wet 0.97 → **0.4656 ksi** (φF<sub>v</sub> 0.3600 → 0.3492 ksi).
   - F<sub>c⊥</sub>: 0.625 × 2.3333 × C<sub>M</sub> × 0.8: dry 1.00 → **1.1667 ksi**; wet 0.67 → **0.7817 ksi** (φF<sub>c⊥</sub> 1.0500 → 0.7035 ksi).
   - E: 1600 × C<sub>M</sub>: dry **1600 ksi**; wet 0.90 → **1440 ksi**.
3. **New calculations (no previous result), AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024):**
   - Dead loads, Art. 3.5.1, **Table 3.5.1-1** (kcf): wood soft 0.050, hard 0.060 (hardwoods of Table 8.4.1.1.4-1: Northern Red Oak, Red Maple, Red Oak, Yellow Poplar; glulam and the other species soft; the values include preservatives, C3.5.1); bituminous wearing surfaces 0.140; normal-weight concrete (f′<sub>c</sub> ≤ 5.0 ksi) 0.145 + 0.005 for reinforcement (C3.5.1) = 0.150. w<sub>s</sub> = γ<sub>w</sub>bd/144; w<sub>D</sub> = γ<sub>D</sub>(t<sub>D</sub>/12)W<sub>t</sub>; w<sub>ws</sub> = γ<sub>ws</sub>(t<sub>ws</sub>/12)W<sub>t</sub> (DW); rail / curb as entered (DC).
   - Number of design lanes, Art. 3.6.1.1.1: N<sub>L</sub> = int(w/12); 20 ft ≤ w ≤ 24 ft → 2. Multiple presence, **Table 3.6.1.1.2-1**: 1.20, 1.00, 0.85, 0.65 (lever rule only; the table factors include it, Art. 3.6.1.1.2, C3.6.1.1.2).
   - Live-load distribution, Art. 4.6.2.2.2a, **Table 4.6.2.2.2a-1** (interior beams, wood decks; moment and shear): plank S/6.7, S/7.5, S ≤ 5.0 ft; stressed laminated S/9.2, S/9.0, S ≤ 6.0; spike-laminated S/8.3, S/8.5, S ≤ 6.0; glued laminated panels on glued laminated stringers S/10.0, S/10.0, S ≤ 6.0. Concrete deck on wood beams: moment **Table 4.6.2.2.2b-1** S/12.0, S/10.0, S ≤ 6.0; shear lever rule (**Table 4.6.2.2.3a-1**). Exterior stringers: lever rule (**Tables 4.6.2.2.2d-1, 4.6.2.2.3b-1**, wood deck or concrete deck on wood beams). Beyond the range of applicability: lever rule (Art. 4.6.2.2.1). g<sub>M</sub> = g<sub>1</sub> (N<sub>L</sub> = 1) or max(g<sub>1</sub>, g<sub>2</sub>).
   - Lever rule (Art. 4.6.2.2.1, C4.6.2.2.1): deck hinged over the adjacent stringers; wheels 6 ft apart (Fig. 3.6.1.2.2-1), adjacent lanes' wheels 4 ft apart (each wheel 2 ft from its lane edge, Art. 3.6.1.3.1); interior r(x) = 1 − |x|/S ≥ 0, all wheel positions with a wheel at x = 0 or ±S tried; exterior r(x) = 1 + x/S (x ≥ −S), outer wheel at x = d<sub>e</sub> − 2 ft; g = max over n ≤ N<sub>L</sub> of m<sub>n</sub>Σr/2.
   - Deflection distribution, Art. 2.5.2.6.2 / C2.5.2.6.2: g<sub>Δ</sub> = mN<sub>L</sub>/N<sub>b</sub>; N<sub>b</sub> blank → g<sub>M</sub>.
   - Dynamic load allowance, **Art. 3.6.2.3** (10th Ed.: "need not be applied to wood components"): IM = 0 by default; an entered IM applies to the truck and tandem only (Art. 3.6.2.1). (Earlier editions reduced IM for wood; the 10th Ed. text read on the rendered page 3-33.)
   - Load factors, **Tables 3.4.1-1 and 3.4.1-2**: Strength I γ<sub>LL</sub> 1.75, Strength II 1.35, Service I 1.00; DC 1.25 / 0.90, DW 1.50 / 0.65; C<sub>λ</sub> Table 8.4.4.9-1 (Strength I 0.8, II 1.0). η<sub>i</sub> = 1.0.
   - **Hand check A (dead loads)**: 6x16 DF-L No. 1 (5.5 × 15.5 in.), s = 24 in. (S = W<sub>t</sub> = 2 ft), 4 in. plank deck, 2 in. bituminous, rail 0.05 kip/ft: w<sub>s</sub> = 0.050 × 5.5 × 15.5/144 = 0.050 × 0.59201 = **0.02960 kip/ft**; w<sub>D</sub> = 0.050 × 4/12 × 2 = **0.03333**; w<sub>DC</sub> = 0.02960 + 0.03333 + 0.05 = **0.11293 kip/ft**; w<sub>DW</sub> = 0.140 × 2/12 × 2 = **0.04667 kip/ft**. Before: no result.
   - **Hand check B (DF, plank deck, interior, S = 2 ft, w = 24 ft → N<sub>L</sub> = 2)**: g<sub>1</sub> = 2/6.7 = 0.29851; g<sub>2</sub> = 2/7.5 = 0.26667; **g<sub>M</sub> = g<sub>V</sub> = 0.29851** lanes per stringer; IM = 0 (Art. 3.6.2.3). Stressed laminated S = 4 ft: max(4/9.2, 4/9.0) = 0.44444.
   - **Hand check C (lever rule)**: exterior, S = 2 ft, d<sub>e</sub> = 1.5 ft: outer wheel at x = −0.5 ft, r = 1 − 0.5/2 = 0.75; inner wheel at −6.5 ft (beyond −S): 0; one lane g = 1.20 × 0.75/2 = **0.450**; two lanes 1.00 × 0.75/2 = 0.375 → **g = 0.450**. Interior plank, S = 6 ft (> 5.0 ft: lever): one lane 1.20 × 1.0/2 = 0.600; two lanes, wheels at −10, −4, 0, +6 ft: r = 0, 0.3333, 1, 0, 1.00 × 1.3333/2 = **0.6667**. Concrete deck S = 6 ft: g<sub>M</sub> = max(6/12, 6/10) = 0.600, g<sub>V</sub> (lever) = 0.6667.
   - All pinned in `tests/engine/timber-aashto-loads.test.mjs`.

### TBA2-c. Saved data (CLAUDE.md §5)
- New **optional** fields in `design.aashto`, each kept only when present (`tbcSanitize`): `bl` = `{ gW, deck, tD, gD, tWs, gWs, wRail, trib, pos, de, wRd, dfMode, gM, gV, nB, im }` (bridge loads; numbers or null = default; unknown strings → defaults `tbcAasLoadDefaults()`), `ndsMoist` (the NDS wet / dry setting while AASHTO is on), `moist` (the AASHTO setting while NDS is on); values `'Wet'` / `'Dry'`, others dropped. The bridge-load inputs are created on the first edit of the Loads tab (an untouched project keeps its saved form).
- **Version:** `TBC_VERSION = 5`; `tbcVersionFor` returns 5 for an AASHTO project with `bl` or `ndsMoist` (else 4 as TBA1; NDS projects 2 / 3 as before), so a TBA1 copy refuses such a project ("newer format") instead of dropping those inputs on save. No storage key added or changed; `M.ui.outTab` may be `'aasL'` (an earlier copy falls back to its first tab).
- Migration: none needed — a TBA1 project (version 4, AASHTO, dry) opens unchanged (dry, no new field) until edited.

### TBA2-d. Code (anchors)
- **Engine** (inside `TBC-ENGINE`, before `/* TBC-ENGINE-END */`), anchor `AASHTO LRFD 10th Ed. (2024) bridge loads on one stringer (phase T2`: `AAS_UW`, `AAS_HARDWOOD`, `AAS_BDECKS`, `AAS_MPF`, `AAS_HL93`, `AAS_GP`, `AAS_COMBOS`, `tbcAasLoadDefaults()`, `aasLanes(w)`, `aasLever(pos, S, de, NL)`, `tbcAasLoads(m, A)` → `{ ok, errors, errTab, notes, q, S, trib, tribSrc, NL, wRd, de, pos, deck, rows[], wDC, wDW, df{ mode, gM, gV, g1, g2, lev, srcM, srcV, woodV, gD, … }, im, IMf }`.
- **UI** before `/* ---- Report (AASHTO mode) ---- */`, anchor `TBA2 (phase T2): bridge loads. Input pane`: `aasB`, `kL`, `buildAasLoadsPane`, `aasDFwork`, `buildAasLoads` (Bridge Loads tab), `tbrAasLoadsSec` (Report section). After `const aasA = …`: `aasSwitch(v)` (the code switch with the wet default).
- Small edits (before → after): `TBC_VERSION = 4` → `5` and `tbcVersionFor` (AASHTO: 5 with `bl` / `ndsMoist`); `tbcSanitize` after the `design.aashto` object: the `moist` / `ndsMoist` / `bl` block (anchor `TBA2: the wet-service settings kept`); `let AL = null;` after `let A = null;`; `compute()`: `AL = tbcAasLoads(M, A)` in AASHTO mode; `inputTabMarks()`: `A.errTab` → `A.errTab.concat(AL.errTab)`; `rebuildInputs()`: `buildLoadsPane(panes.loads)` → `if (aasOn()) buildAasLoadsPane(panes.loads); else buildLoadsPane(panes.loads);` (the TBA1 Loads-tab notice removed); the dcode select setter → `v => aasSwitch(v)` and its hint; `AAS_TABS` + `['aasL', 'Bridge Loads']`; `BUILDERS` + `aasL: buildAasLoads`; `TBC_CARDS` + `aasDL`, `aasLL`, `aasDF`, `aasCmb`; `aasNotice()` text; the AASHTO wet-service hint; `tbrAasModel()`: `secs.push(tbrAasLoadsSec())` before the notes, bridge-load notes, references; `window.TBC` + `get al()`, `aasLoads`.

### TBA2-e. Decisions (pending engineer review)
1. **IM = 0** by default: Art. 3.6.2.3 (10th Ed.) says IM need not be applied to wood components; an IM can be entered (applied to truck and tandem only).
2. **Lever rule details:** adjacent-lane wheels 4 ft apart (2 ft from each lane edge); exterior: outer wheel 2 ft from the curb face, the deck hinged over the first interior stringer; interior: hinged over both adjacent stringers.
3. **Glued laminated panels on a sawn stringer** (no row in Table 4.6.2.2.2a-1): lever rule.
4. **Deflection distribution** without N<sub>b</sub>: g<sub>M</sub> (normally larger than mN<sub>L</sub>/N<sub>b</sub>; conservative); with N<sub>b</sub>: m N<sub>L</sub>/N<sub>b</sub> (m included).
5. **Shear distribution:** Eq. 4.6.2.2.2a-1 only for interior stringers with wood decks (its article title); exterior stringers and concrete decks: g<sub>V</sub> × lane shear (worked in part 2).
6. **Concrete deck unit weight** default 0.150 kcf (0.145 + 0.005 reinforcement, C3.5.1).
7. **Tributary width** default: S (interior), S/2 + d<sub>e</sub> (exterior; the deck may extend past the curb: enter the actual width).
8. **η<sub>i</sub> = 1.0** (Art. 1.3.2.1).
9. **Wet default trigger:** "new AASHTO project" = a project without `design.aashto` switched to AASHTO; a project that was AASHTO before keeps its setting; the NDS setting is restored on the way back.

### TBA2-f. How verified
- Articles read on the rendered pages of the AASHTO LRFD 10th Ed. PDF (pdftoppm): 3.4.1 / Tables 3.4.1-1, -2 (pp. 3-16, 3-17), Table 3.5.1-1 and 3.6.1.1.1 (p. 3-21), 3.6.1.1.2 / Table 3.6.1.1.2-1 (p. 3-22), 3.6.1.2.2–3.6.1.2.4 (p. 3-24), 3.6.1.3.1–3.6.1.3.2 (p. 3-28), 3.6.2.3 (p. 3-33), 4.6.2.2.1 (p. 4-30), 4.6.2.2.2a / Table 4.6.2.2.2a-1 / Eq. 4.6.2.2.2a-1 (p. 4-36), Table 4.6.2.2.2b-1 (p. 4-38), Table 4.6.2.2.2d-1 (p. 4-41), Table 4.6.2.2.3a-1 (p. 4-44), 8.7 (pp. 8-32, 8-33), 2.5.2.6.2 (text).
- `node tests/check-syntax.mjs`: all scripts pass. `node tests/engine/run.mjs timber report steps`: 10 files, 103 passed, 0 failed (new `timber-aashto-loads.test.mjs`: 6 tests; `timber-aashto.test.mjs`: the newer-format check now uses version 6).
- `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**; origin/main (TBA1) refuses an AASHTO project with bridge loads (version 5).
- `node tests/smoke/timber-aashto.mjs`: part 1 (origin/main vs this file, NDS) 294 comparisons, **0 differences**; part 2 PASS (tab list now with Bridge Loads).
- `node tests/smoke/timber-aashto-t2.mjs` (new): wet default on the first switch, NDS results identical after AASHTO wet / dry round trips, AASHTO setting kept between switches, TBA1 project opens dry / version 4, Loads-tab edit → `bl` saved, version 5; Bridge Loads tab for interior plank, exterior, concrete deck on glulam, plank beyond S ≤ 5 ft, entered DF + IM: values = engine, no PASS / FAIL, no NaN / undefined, no KaTeX errors; Report section; 390 px; 0 console errors: PASS. Screenshots reviewed.
- **Other copies:** none.

### TBA2-g. Open items
- Part 2: envelopes along the member (HL-93 truck / tandem / lane, 90 % two-truck case), the wood shear rule Eq. 4.6.2.2.2a-1 at the lesser of 3d and L/4 (Art. 8.7), Strength I / II / Service I factored envelopes, M<sub>u</sub>, V<sub>u</sub>, R<sub>u</sub>, Service I deflection loads, glulam C<sub>V</sub> length (TBA1 decision 9).
- Not built in: pedestrian / sidewalk load (Art. 3.6.1.6), the design tandem pair of C3.6.1.3.1, skew correction (Art. 4.6.2.2.2e), deck design (Art. 9.9).

## 2026-11-16 — PR: claude/timber-aashto-t2b (PR #1592: https://github.com/mlococo88/All-Structural/pull/1592) (TBA3: AASHTO phase T2, part 2 — HL-93 envelopes along the stringer, axle placement, wood shear rule at the critical sections, Strength I / II and Service I factored envelopes, M<sub>u</sub>, V<sub>u</sub>, R<sub>u</sub>, Service I deflections; no checks yet)   [new capability] [NDS results unchanged] [saved data: one new optional field]

Continues TBA2 (PR #1591). Every code site is tagged `TBA3`.

### TBA3-a. What changes for the user
- **Loads tab (AASHTO):** new input "Permit vehicle (Strength II)": axles as `P0, P1@s1, P2@s2, …` (kip; spacing in ft from the axle before). Blank = no Strength II.
- **Bridge Loads tab:** four new cards after the load combinations:
  5. **Live-load envelopes and axle placement (HL-93, per lane)**: how the analysis is done; for each span the largest +M and −M and for each support the largest R with the governing case and every axle (kip @ x ft), the axle and lane parts; a table of M<sub>LL</sub>±, V<sub>LL</sub>±, M<sub>DC</sub>, M<sub>DW</sub>, V<sub>DC</sub> at the 1/10 points.
  6. **Shear at the critical sections (Art. 8.7, Eq. 4.6.2.2.2a-1)**: for each support side, a = min(3d, L/4), x<sub>LL</sub>, x<sub>d</sub>, V<sub>lane</sub> with its axle placement, V<sub>LU</sub>, V<sub>LD</sub>, V<sub>LL</sub>, V<sub>u</sub> (Strength I, II), Service I, worked.
  7. **Factored envelopes**: the combination equations, Plotly diagrams of the M and V envelopes (Strength I max / min, Service I max / min) and a table at the 1/10 points (Strength II columns with a permit).
  8. **Factored demands and resistances (no checks yet)**: M<sub>u</sub>+, M<sub>u</sub>− (Strength I, II), V<sub>u</sub>, R<sub>u</sub> per support next to the T1 φF<sub>b</sub>, φF<sub>v</sub>, φF<sub>c⊥</sub> (links to where each is worked); Service I deflections per span (LL per lane, g<sub>Δ</sub>, Δ<sub>LL</sub>, span/Δ, Δ<sub>DC+DW</sub>).
- **Left column:** M<sub>u</sub>+, M<sub>u</sub>−, V<sub>u</sub>, R<sub>u</sub>, Δ<sub>LL</sub> (no OK / NG), each opening its card. Governing strip: M<sub>u</sub>. Still no PASS / FAIL.
- **Report:** the Bridge loads section gets "Envelopes and factored demands" (governing M<sub>u</sub>, V<sub>u</sub>, R<sub>u</sub> steps with values substituted, the factored envelope table, the deflection table, a link to the Bridge Loads tab).

### TBA3-b. §4 callouts (CLAUDE.md)
1. **No NDS calculation changed**; no TBA1 / TBA2 AASHTO value changed. **C<sub>V</sub> length (T1 decision 9) not changed**: the zero-moment points of the Strength I envelope are not those of the governing load case (with patterned live load the negative-moment region of a continuous envelope covers the whole member, which would make L longer than before), so the change waits for the flexure check (T3), which will use the governing case's moment diagram.
2. **New calculations (no previous result), AASHTO LRFD 10th Ed. (2024):**
   - Analysis: the tool's own beam engine `tbcSolve` (direct stiffness; pin / fixed / free nodes; cantilevers) gives the reactions for a unit load at each point of a grid (each span in 40 × ⌈L/4⌉ equal parts, ≤ 0.1 ft); M, V and R influence lines by statics (exact where determinate). HL-93 per lane, **Art. 3.6.1.2.2–3.6.1.2.4, 3.6.1.3.1**: truck (rear spacing 14 ft to 30 ft; one simple span: 14 ft), tandem, both directions, lane load on the parts of the influence line of the sign sought; 90 % × (two trucks, 14 ft, ≥ 50 ft apart) + 90 % lane for M where a uniform load on all spans gives negative M, and for interior reactions; axles that do not add left out. IM per Art. 3.6.2.3 / 3.6.2.1 (TBA2).
   - Shear, **Art. 8.7**: dead-load shear at d from the support face; live load placed for the largest shear at min(3d, L/4) from the face. Interior stringer with a wood deck, **Eq. 4.6.2.2.2a-1**: V<sub>LL</sub> = 0.50[(0.60 V<sub>LU</sub>) + V<sub>LD</sub>], V<sub>LU</sub> = 0.5 V<sub>lane</sub> (one wheel line), V<sub>LD</sub> = g<sub>V</sub>V<sub>lane</sub>; otherwise V<sub>LL</sub> = g<sub>V</sub>V<sub>lane</sub>. V<sub>u</sub> = 1.25|V<sub>DC</sub>| + 1.50|V<sub>DW</sub>| + 1.75 V<sub>LL</sub>.
   - Combinations, **Tables 3.4.1-1, 3.4.1-2**: Strength I (γ<sub>LL</sub> 1.75), Strength II (1.35, permit), Service I; γ<sub>p</sub> max where the permanent load adds to the effect sought, min where it reduces it; g<sub>M</sub> on M, g<sub>V</sub> on V and R; η = 1.0.
   - Deflection, **Art. 3.6.1.3.2**: max(truck × (1 + IM), 0.25 truck × (1 + IM) + lane) at the 1/20 points (influence lines by reciprocity, the closed form of `tbcRun`'s deflG), × g<sub>Δ</sub> (**Art. 2.5.2.6.2**); DC + DW deflection, E of T1, I = bd³/12.
3. **Hand checks** (independent closed-form; pinned in `tests/engine/timber-aashto-env.test.mjs`); 6x16 DF-L No. 1, S = 2 ft, plank deck, interior, IM 0, l<sub>b</sub> = 3.5 in.:
   - **D, 20 ft simple span, per lane:** midspan: tandem at 10 and 14 ft, R<sub>A</sub> = 25(10/20) + 25(6/20) = 20.0, M = 200.0; lane 0.64 × 20²/8 = 32.0 → **232.0 kip-ft** (truck: 32 × 20/4 = 160). Absolute: tandem axle at x, other at x + 4: M = 51.4x − 2.82x² → x = 9.11 ft, **234.22 kip-ft** (tool 234.216, 0.1-ft scan). Support shear: tandem 25 + 25(16/20) = 45.0 + lane 6.4 = **51.4 kip** (truck 41.6 + 6.4 = 48.0); R<sub>A</sub> = 51.4 kip. M<sub>DC</sub> = 0.062934 × 20²/8 = 3.1467 kip-ft.
   - **E, 30 ft simple span, per lane:** midspan tandem at 15, 19 ft: 21.667 × 15 = 325.0 + lane 72.0 = **397.0 kip-ft**; absolute 56.267x − 1.98667x² → x = 14.16 ft, **398.40 kip-ft** (truck + lane 350.7). Support shear: truck 32 + 32(16/30) + 8(2/30) = 49.6 + lane 9.6 = **59.2 kip**.
   - **F, wood shear rule and Strength I, 20 ft:** d = 15.5 in.; face 0.1458 ft; a = min(3.875, 5.0) = 3.875 ft → x<sub>LL</sub> = 4.0208 ft, x<sub>d</sub> = 1.4375 ft. V<sub>lane</sub> = tandem 25(15.979/20) + 25(11.979/20) = 34.948 + lane 0.64 × 15.979²/40 = 4.085 → **39.033 kip**; V<sub>LU</sub> = 19.517, V<sub>LD</sub> = (2/6.7) × 39.033 = 11.652, **V<sub>LL</sub> = 0.50(0.60 × 19.517 + 11.652) = 11.681 kip**; V<sub>DC</sub> = 0.062934 × (10 − 1.4375) = 0.5389; **V<sub>u</sub> = 1.25 × 0.5389 + 1.75 × 11.681 = 21.115 kip**. **M<sub>u</sub> (midspan) = 1.25 × 3.1467 + 1.75 × 0.29851 × 232.0 = 3.933 + 121.194 = 125.127 kip-ft**; R<sub>u</sub> = 1.25 × 0.6293 + 1.75 × 0.29851 × 51.4 = 27.637 kip. Before: no result.
   - **Cantilever:** 12 ft + 4 ft overhang, M at B: a 32-kip axle at the tip, 32 × 4 = 128 + lane 0.64 × 4²/2 = 5.12 → −133.12 kip-ft. **Permit** 20, 30@14, 30@4 on 20 ft: 30-kip axles at 10 and 14 ft → 24 × 10 = 240 kip-ft.
   - **Cross-check** of a continuous 2 × 30 ft beam against the repo's tested `shared/moving-load.js` (`SharedMovingLoad.analyze`, HL-93 preset, run in the test only; the tool does not load it): M<sub>LL</sub>± at 6, 12, 15, 30, 45 ft within 0.2 % (e.g. −265.08 vs −265.13 kip-ft at the pier), reactions 54.839 / 87.055 / 54.839 kip and the end shear identical.

### TBA3-c. Saved data (CLAUDE.md §5)
- New optional `design.aashto.bl.permit` (string, ≤ 400 characters; '' = none). Inside `bl` (version 5, TBA2): no version change, no key change. A TBA2 project opens unchanged (no permit).

### TBA3-d. Code (anchors)
- **Engine** before `/* TBC-ENGINE-END */`: anchor `Envelopes along the stringer (phase T2 part 2; fix log TBA3)`: `aasParsePermit`, `tbcAasEnv(m, A, AL)` (→ `{ ok, Ls, types, xN, Lt, EI, Ib, nGrid, secs[{ x, k, t, M, VL, VR: { dc, dw, ll{ max, min, gMax, gMin }, pm } }], reac[], shear[], defl[], permit, permitAx, IMf }`), `aasFactor(r, g, IMf)`, `aasDemands(AL)` (→ `{ sec, Mpos, Mneg, Mpos2, Mneg2, shear[{ …, VLU, VLD, VLL, Vu, Vs, Vu2 }], reac[{ …, Ru, Rs, Ru2 }], defl[], Vu, Ru }`).
- **UI** before `/* ---- Report (AASHTO mode) ---- */`: anchor `TBA3 (phase T2, part 2)`: `AD`, `aasPosTxt`, `aasGovTxt`, `aasEnvFig`, `aasSpanTxt`, `buildAasEnvCards`, `tbrAasEnvSubs`.
- Small edits: `tbcAasLoads(m, A)` → `(m, A, opt)` and at its end the permit parse and `out.env = tbcAasEnv(m, A, out)` (anchor `TBA3: the permit vehicle`); `tbcAasLoadDefaults` + `permit: ''`; `tbcSanitize` + `permit`; `compute()` + `AD = aasDemands(AL)`; `buildAasLoads` + `if (AD) buildAasEnvCards(pg)` and the notes; `buildAasLoadsPane` + the permit input; `tbrAasLoadsSec` + `...tbrAasEnvSubs()`; `TBC_CARDS` + `aasEnv`, `aasWV`, `aasFE`, `aasDem`; `buildAasGovStrip` text; `tbcAasDashRender` + the demand items; `aasNotice` and the AASHTO Report notice / status texts; `window.TBC` + `get ad()`.

### TBA3-e. Decisions (pending engineer review)
1. **V<sub>LU</sub> includes the lane load** (half the lane shear, one wheel line): Eq. 4.6.2.2.2a-1 speaks of wheel loads; including the lane is conservative.
2. **d and min(3d, L/4) measured from the face of the support** (support line + l<sub>b</sub>/2); L = the span (the cantilever length for a cantilever).
3. **V<sub>u</sub>** adds γ<sub>max</sub>|V<sub>DC</sub>| + γ<sub>max</sub>|V<sub>DW</sub>| at d to the LL shear at min(3d, L/4) (conservative).
4. **Reactions** use g<sub>V</sub>.
5. **Two-truck case**: the 90 % lane load on the parts that add (patterned), not on all spans ("on all spans", Art. 3.6.1.3.1, read as the loaded length; patterned is conservative).
6. **Permit vehicle**: alone in its lane, no lane load, the same g and IM; Strength II only when entered.
7. **Search resolution**: truck rear spacing 2-ft steps then the 1-ft neighbours of each section's governing spacing (reactions and deflections: 2-ft steps); one simple span: 14 ft; positions 0.5 ft plus every axle exactly on the section; absolute maximum +M to 0.1 ft.
8. **Deflection**: the truck alone with the axles that do not add left out; g<sub>Δ</sub> from TBA2.
9. **C<sub>V</sub> length** unchanged until T3 (see TBA3-b 1).

### TBA3-f. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/engine/run.mjs timber report steps`: 11 files, 109 passed, 0 failed (new `timber-aashto-env.test.mjs`: 6 tests).
- `node tests/timber-nds-parity.mjs`: 0 differences (see PR). `node tests/smoke/timber-aashto.mjs`: NDS part 0 differences; AASHTO part PASS. `node tests/smoke/timber-aashto-t2.mjs` (extended): 7 cases incl. 2-span with permit and glulam span + overhang: the cards, M<sub>u</sub> / V<sub>u</sub> shown = engine, two diagrams, demands in the left column, Strength II; Report; 390 px; 0 console errors: PASS. Screenshots reviewed.
- Run time of the analysis in Node: 20 ft span ≈ 60 ms; 2 × 24 ft ≈ 0.5 s; 3 × 30 ft ≈ 1 s.
- **Other copies:** none. `shared/moving-load.js` is used only by the test (no shared file changed).

### TBA3-g. Open items (for T3)
- The checks: flexure (Art. 8.6 with C<sub>L</sub>, the lesser of C<sub>L</sub> and C<sub>V</sub>, C<sub>V</sub> with the governing case's zero-moment points), shear (Art. 8.7, V<sub>r</sub> = φF<sub>v</sub>bd/1.5 against V<sub>u</sub> here), bearing (Art. 8.8.3 with R<sub>u</sub>), deflection criteria (Art. 2.5.2.6.2 with the Service I deflections here); Strength II with C<sub>λ</sub> = 1.0.
- Speed for long multi-span members (≈ 1 s for 3 × 30 ft on each input change).

## 2026-11-16 — PR: claude/timber-aashto-t3a (PR #1593: https://github.com/mlococo88/All-Structural/pull/1593) (TBA4: AASHTO phase T3, part 1 — flexure Art. 8.6.2 with the beam stability factor C<sub>L</sub> and, for glulam, the lesser of C<sub>L</sub> and C<sub>V</sub> with C<sub>V</sub> from the zero-moment points of the governing load case; shear Art. 8.7; PASS / FAIL)   [new capability: checks] [NDS results unchanged] [saved data: none new]

Continues TBA3 (PR #1592). Every code site is tagged `TBA4`. Part 2 (bearing Art. 8.8.3, deflection Art. 2.5.2.6.2, glulam camber Art. 8.12.1, note-only items) follows as TBA5.

### TBA4-a. What changes for the user
- **New output tab "AASHTO Checks"** (AASHTO mode: AASHTO Materials | Bridge Loads | AASHTO Checks | Report): 1. Summary of the checks (each check: limit state, location, demand, factored resistance, ratio, OK / NG, link to its block; the governing check); 2. Flexure (Art. 8.6.2), one block per span, sign and limit state, worked symbolically → substituted → result: M<sub>u</sub> (link to the factored envelopes), F<sub>b</sub> of the limit state, L<sub>u</sub>/d, L<sub>e</sub>, R<sub>B</sub>, F<sub>bE</sub>, A, C<sub>L</sub> (or the reason C<sub>L</sub> = 1.0), glulam: L between the zero-moment points with the governing case named, C<sub>V</sub>, min(C<sub>L</sub>, C<sub>V</sub>); S, M<sub>n</sub>, M<sub>r</sub>, M<sub>u</sub>/M<sub>r</sub>; 3. Shear (Art. 8.7), per support side and limit state: F<sub>v</sub>, V<sub>n</sub>, V<sub>r</sub>, V<sub>u</sub>/V<sub>r</sub> (V<sub>u</sub> linked to the critical-section card of TBA3); 4. Notes.
- **Governing strip:** "Governing: Flexure / Shear, location, limit state · ratio %" with OK / NG (pass / fail colours) and "bearing and deflection not yet checked". **Left column:** "Flexure [Art. 8.6.2]" and "Shear [Art. 8.7]" with the governing ratio and OK / NG, each opening its card; the T1 / T3 resistance and demand lines stay below.
- **Factors input tab (AASHTO):** new card "Lateral support (beam stability C<sub>L</sub>, Art. 8.6.2)": the project's existing lateral-support inputs (top edge, L<sub>u</sub> top, bottom edge, L<sub>u</sub> bottom; shared with the NDS mode, no new field). "Settings not used in AASHTO mode" no longer lists lateral support.
- **Report:** new section "AASHTO checks (Art. 8.6, 8.7)": summary table (each resistance with a § link to its step), flexure steps, shear steps, notes; the Status "Result" line gives OK / NG and the governing check; references list the articles.
- Texts that said "no checks yet / next phase" now say what is checked (notice, AASHTO Materials C<sub>V</sub> "where" row and hint, Bridge Loads notes and demands card, engine notes of `tbcAashto` for C<sub>V</sub> / C<sub>L</sub>: text only).

### TBA4-b. §4 callouts (CLAUDE.md)
1. **No NDS formula, factor, table value, unit or code reference changed** (`tbcRun` untouched; parity 0 differences). **No TBA1–TBA3 AASHTO value changed** (`tbcAashto`, `tbcAasLoads`, `aasDemands` values unchanged; `tbcAasEnv` gains the read-only `caseM` closure; two engine note strings of `tbcAashto` reworded).
2. **New calculations (no previous result), AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024)** (read on the rendered pages 8-31 to 8-34, 8-27, 8-28, 8-36):
   - **Flexure, Art. 8.6.1 / 8.6.2:** M<sub>r</sub> = φM<sub>n</sub> (Eq. 8.6.1-1), M<sub>n</sub> = F<sub>b</sub>SC<sub>L</sub> (Eq. 8.6.2-1), φ = 0.85 (Art. 8.5.2.2). C<sub>L</sub> = (1 + A)/1.9 − √[((1 + A)/1.9)² − A/0.95] (8.6.2-2), A = F<sub>bE</sub>/F<sub>b</sub> (-3), F<sub>bE</sub> = K<sub>bE</sub>E/R<sub>B</sub>² (-4), R<sub>B</sub> = √(L<sub>e</sub>d/b²) ≤ 50 (-5); K<sub>bE</sub> = 0.76 visually graded lumber, 1.10 glulam; E = adjusted E (Eq. 8.4.4.1-6, T1). L<sub>e</sub>: L<sub>u</sub>/d < 7 → 2.06L<sub>u</sub>; 7 ≤ L<sub>u</sub>/d ≤ 14.3 → 1.63L<sub>u</sub> + 3d; > 14.3 → 1.84L<sub>u</sub>. C<sub>L</sub> = 1.0 where d ≤ b, or the compression edge is braced continuously with the bearings braced against rotation. Glulam: C<sub>V</sub> and C<sub>L</sub> not together, the lesser applies (Art. 8.4.4.5, 8.6.2); C<sub>V</sub> Eq. 8.4.4.5-1 with L between the points of contraflexure of the governing load case.
   - **Shear, Art. 8.7:** V<sub>r</sub> = φV<sub>n</sub> (Eq. 8.7-1), V<sub>n</sub> = F<sub>v</sub>bd/1.5 (Eq. 8.7-2), φ = 0.75, against V<sub>u</sub> at the critical sections of TBA3.
   - **Limit states:** Strength I with C<sub>λ</sub> = 0.8 (HL-93), Strength II with C<sub>λ</sub> = 1.0 (permit vehicle, only when entered), Table 8.4.4.9-1.
3. **Worked example 1 (sawn, simple span; pinned in `tests/engine/timber-aashto-checks.test.mjs`):** 10x16 DF-L No. 1 Beams and Stringers (9.5 × 15.5 in.), wet, 14 ft, l<sub>b</sub> = 5.5 in., S = 2 ft, 4 in. plank deck, 2 in. bituminous, interior, 24 ft roadway (N<sub>L</sub> = 2), IM 0, top edge braced by the deck.
   - w<sub>DC</sub> = 0.050 × 9.5 × 15.5/144 + 0.050 × 4/12 × 2 = 0.0511285 + 0.0333333 = 0.0844618 kip/ft; w<sub>DW</sub> = 0.140 × 2/12 × 2 = 0.0466667; g<sub>M</sub> = g<sub>V</sub> = 2/6.7 = 0.298507.
   - M<sub>LL</sub> per lane (tandem at x and x + 4 ft + lane): 47.33714x − 3.891429x²; at x = 7.9 ft (= 6.1 ft by symmetry; the scan is to 0.1 ft) = **143.9566 kip-ft**; M<sub>DC</sub> = 0.0844618 × 7.9 × 6.1/2 = 2.035107, M<sub>DW</sub> = 1.124433; **M<sub>u</sub> = 1.25 × 2.035107 + 1.50 × 1.124433 + 1.75 × 0.298507 × 143.9566 = 79.4317 kip-ft**.
   - F<sub>b</sub> = 1.350 × 2.941176 × 1.00 × (12/15.5)<sup>1/9</sup> × 0.8 = 3.087413 ksi; C<sub>L</sub> = 1.0 (top edge braced); S = 9.5 × 15.5²/6 = 380.3958 in.³; M<sub>n</sub> = 3.087413 × 380.3958/12 = 97.8699 kip-ft; **M<sub>r</sub> = 0.85 × 97.8699 = 83.1894 kip-ft; ratio 0.955 OK**.
   - Shear: face 0.229167 ft; min(3d, L/4) = min(3.875, 3.5) = 3.5 ft → x<sub>LL</sub> = 3.729167 ft; V<sub>lane</sub> = 25(10.270833 + 6.270833)/14 + 0.64 × 10.270833²/28 = 29.538690 + 2.411201 = 31.949891 kip; V<sub>LL</sub> = 0.50(0.60 × 0.5 + 0.298507) × 31.949891 = 9.561124 kip; V<sub>DC</sub> = 0.0844618 × (7 − 1.520833) = 0.462780, V<sub>DW</sub> = 0.255694; **V<sub>u</sub> = 17.6940 kip**. F<sub>v</sub> = 0.170 × 3.333333 × 1.00 × 0.8 = 0.453333 ksi; V<sub>n</sub> = 0.453333 × 9.5 × 15.5/1.5 = 44.5022 kip; **V<sub>r</sub> = 33.3767 kip; ratio 0.530 OK**. Governing: flexure 0.955.
4. **Worked example 2 (glulam, two continuous spans; pinned):** 24F-V4 DF/DF 8-3/4 × 33 in. (22 × 1.5 in.), wet, 2 × 30 ft, l<sub>b</sub> = 6 in., S = 4 ft, glued laminated deck panels 5.125 in., 3 in. bituminous, interior; top edge braced by the deck, bottom edge L<sub>u</sub> = 10 ft. w<sub>DC</sub> = 0.100260 + 0.085417 = 0.185677, w<sub>DW</sub> = 0.140 kip/ft, g<sub>M</sub> = g<sub>V</sub> = 4/10 = 0.400.
   - **−M at the pier:** M<sub>DC</sub> = −0.185677 × 30²/8 = −20.8887, M<sub>DW</sub> = −15.75, M<sub>LL</sub>⁻ = −265.08 kip-ft per lane (TBA3: cross-checked with `shared/moving-load.js`); **M<sub>u</sub> = 1.25 × 20.8887 + 1.50 × 15.75 + 1.75 × 0.4 × 265.08 = 235.29 kip-ft**. F<sub>b</sub><sup>−</sup> (without C<sub>V</sub>) = 1.85 × 2.941176 × 0.80 × 0.8 = 3.482353 ksi; L<sub>u</sub> = 120 in., L<sub>u</sub>/d = 3.64 < 7 → L<sub>e</sub> = 247.2 in.; R<sub>B</sub> = √(247.2 × 33/8.75²) = 10.3222; E = 1800 × 0.833 = 1499.4 ksi; F<sub>bE</sub> = 1.10 × 1499.4/106.5482 = 15.4797 ksi; A = 4.445198; **C<sub>L</sub> = 0.98595**; zero-moment points of the governing case 22.378 and 36.988 ft → L = 14.610 ft; C<sub>V</sub> = [(12/33)(5.125/8.75)(21/14.610)]<sup>0.1</sup> = 0.306137<sup>0.1</sup> = **0.88836** → C<sub>V</sub> governs; S = 1588.125 in.³; M<sub>n</sub> = 3.482353 × 1588.125 × 0.88836/12 = 409.42 kip-ft; **M<sub>r</sub> = 348.01 kip-ft; ratio 0.676 OK** (governing).
   - **+M, span 1 at x = 12.15 ft:** M<sub>u</sub> = 252.53 kip-ft (tandem + lane on span 1); F<sub>b</sub><sup>+</sup> = 2.4 × 2.941176 × 0.80 × 0.8 = 4.517647 ksi; C<sub>L</sub> = 1.0; zero-moment points 0 and 24.899 ft (checked independently in the test with the three-moment equation for the same loads) → C<sub>V</sub> = 0.179633<sup>0.1</sup> = 0.84225; **M<sub>r</sub> = 0.85 × 4.517647 × 1588.125 × 0.84225/12 = 428.03 kip-ft; ratio 0.590 OK**.
   - Shear: F<sub>v</sub> = 0.265 × 0.72 × 3.333333 × 0.875 × 0.8 = 0.4452 ksi; V<sub>n</sub> = 0.4452 × 8.75 × 33/1.5 = 85.701 kip; **V<sub>r</sub> = 64.276 kip**; V<sub>u</sub> = 34.93 kip at the pier sides: ratio 0.544 OK.
   - Before: no AASHTO check (no result).
5. **Beam stability check case (pinned):** 6x16 DF-L No. 1, dry, 20 ft, top edge at supports, L<sub>u</sub> = 10 ft: L<sub>u</sub>/d = 7.74 → L<sub>e</sub> = 1.63 × 120 + 3 × 15.5 = 242.1 in.; R<sub>B</sub> = 11.1378; F<sub>bE</sub> = 0.76 × 1600/124.0512 = 9.8024 ksi; A = 3.174956; C<sub>L</sub> = 0.97822; M<sub>r</sub> = 0.85 × 3.087413 × 220.229 × 0.97822/12 = 47.113 kip-ft.

### TBA4-c. Saved data (CLAUDE.md §5)
- No new field, no key change, no version change: the lateral-support fields `design.latTop`, `luTop`, `latBot`, `luBot` exist in every project (saved since R1) and are now also read in AASHTO mode. `M.ui.outTab` may be `'aasC'` (an earlier copy falls back to its first AASHTO tab).

### TBA4-d. Code (anchors)
- **Engine** (before `/* TBC-ENGINE-END */`): anchor `AASHTO LRFD 10th Ed. (2024) stringer checks (phase T3; fix log TBA4)`: `AAS_KBE`, `aasLe(Lu, d)`, `aasStab(Fb, E, KbE, Le, d, b)`, `tbcAasChecks(m, A, AL, AD)` → `{ ok, errors, errTab, notes, flex[{ lim, li, Cl, sg, k, L, x, Mu, edge, lat, Fb, CL, clWhy?, Lu, Le, luD, RB, FbE, A, rbNG, zl, zr, Lz, CV, CVraw, prod, fac, facBy, Mn, Mr, ratio, ok, sec }], shear[{ lim, j, k, Vu, Fv, Vn, Vr, ratio, ok, s }], S, KbE, E, latTop, latBot, all, gov, govFlex, govShear, fails }`. In `tbcAasEnv`, before `return out;`: `out.caseM(sec, key, lim, g)` (anchor `TBA4 (phase T3): the factored moment diagram of the load case`).
- **UI** before `/* ---- Report (AASHTO mode) ---- */`: anchor `TBA4 (phase T3): the AASHTO checks`: `aasLimName`, `aasItLoc`, `aasItName`, `aasItCard`, `aasItSt`, `aasItId`, `aasNG`, `aasCaseTxt`, `aasStabLines`, `aasFbLine`, `aasFlexBlock`, `aasShrBlock`, `aasChkRows`, `buildAasChecks`, `tbrAasChecksSec`.
- Small edits: `let AC = null;` after `let AL = null;`; `compute()`: `AC = tbcAasChecks(M, A, AL, AD)`; `inputTabMarks()` + `AC.errTab`; `BUILDERS` + `aasC: buildAasChecks`; `AAS_TABS` + `['aasC', 'AASHTO Checks']`; `TBC_CARDS` + `aasCSum`, `aasFlex`, `aasShr`, `aasCNotes`; `buildAasGovStrip` (checks branch); `tbcAasDashRender` (check lines); `buildAasFactorsPane` (card `inStab`); `aasNotice` texts; AASHTO Materials C<sub>V</sub> "where" row and hint; Bridge Loads notes, `aasDem` title and hints; `tbrAasModel()`: notice, Status result, `secs.push(tbrAasChecksSec())`, references; `tbcAashto` notes (2 strings); `window.TBC` + `get ac()`.

### TBA4-e. Decisions (pending engineer review)
1. **F<sub>b</sub> in A = F<sub>bE</sub>/F<sub>b</sub> for glulam excludes C<sub>V</sub>** (Art. 8.6.2 defines F<sub>b</sub> as the adjusted value of Art. 8.4.4.1, which contains C<sub>V</sub>; with C<sub>V</sub> left out F<sub>b</sub> is larger, A smaller, C<sub>L</sub> smaller: conservative, and the same as NDS 3.3.3.8 F<sub>b</sub>*). Sawn: F<sub>b</sub> with C<sub>F</sub> as Eq. 8.4.4.1-1.
2. **C<sub>V</sub> length:** the points of zero moment of the factored load case that governs each check (DC, DW with the γ<sub>p</sub> used at the section; the governing axles that add; the lane load on the parts of the influence line of that sign; Strength II: the permit alone). Where the sign does not change before a member end, L runs to that end. The check is at the section of the largest M<sub>u</sub> of each sign in each span (with C<sub>V</sub> varying along the member, a nearby section could have a slightly higher ratio).
3. **Lateral-support inputs shared with the NDS mode** (one setting per project). "Continuous" top edge = deck fastened to the stringers and bearings braced against rotation (C<sub>L</sub> = 1.0). L<sub>u</sub> blank = the span (support to support; the cantilever length for a cantilever). The AASHTO L<sub>e</sub> equations are used for cantilevers too (Art. 8.6.2 gives no cantilever values).
4. **−M of a continuous member** is checked in each adjacent span with that span's L<sub>u</sub> (the pier moment twice; the longer unbraced length governs).
5. **R<sub>B</sub> > 50** is NG (Eq. 8.6.2-5 limit) whatever the ratio.
6. **Flat use** in AASHTO mode: the checks are refused with an input error (the bridge-load analysis of TBA3 uses the edgewise depth for I and the shear section); see open items.

### TBA4-f. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/engine/run.mjs timber report steps`: 12 files, 113 passed, 0 failed (with `tex`: 16 passed). New `tests/engine/timber-aashto-checks.test.mjs` (4 tests: the two worked examples, the beam stability case, L<sub>e</sub> ranges, R<sub>B</sub> > 50, "same as top", Strength II with C<sub>λ</sub> = 1.0, flat use refused); the +M zero-moment point of example 2 is checked against an independent three-moment-equation solution of the same loads.
- `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**.
- `node tests/smoke/timber-aashto.mjs`: part 1 (origin/main vs this file, NDS) 294 comparisons, **0 differences**; part 2 PASS (part 2 updated: the AASHTO Checks tab in the tab list; the governing strip and the left column now carry the checks; no status chips on the AASHTO Materials tab). `node tests/smoke/timber-aashto-t2.mjs`: PASS (tab list; chips counted on the Bridge Loads tab only). `node tests/smoke/timber-aashto-t3.mjs` (new): 5 cases (sawn simple, sawn with top L<sub>u</sub>, glulam 2 × 30 ft with bottom L<sub>u</sub>, glulam span + overhang with a permit, exterior): every engine ratio and resistance shown, each block's OK / NG = engine, governing strip and left column, lateral-support inputs on the Factors tab, Report section with § links, back to NDS, 390 px, 0 console errors: PASS. Screenshots reviewed.
- **Other copies:** none (tool-specific). No shared file changed.

### TBA4-g. Open items
- Next (TBA5): bearing Art. 8.8.3 (Table 8.8.3-1) against R<sub>u</sub>; deflection criteria Art. 2.5.2.6.2 (wood: span/425); glulam camber Art. 8.12.1; notes Art. 8.4.1.1.3 (moisture ≤ 19 % at installation), 8.4.3 (preservative treatment).
- **Flat use in AASHTO mode (raised, not changed):** `tbcAasEnv` (TBA3) uses I = bd³/12 and the critical-section depth d of the edgewise section even with Flat use ticked; the checks refuse flat use until the engineer decides how flat members are handled (a flat member is a deck plank, out of the stringer scope).
- Not built in: MSR / MEL lumber (K<sub>bE</sub> 1.06 / 0.98), tension-reinforced glulam, decks (Art. 9.9), rating, skew, pedestrian load.

## 2026-11-16 — PR: claude/timber-aashto-t3b (PR #1594: https://github.com/mlococo88/All-Structural/pull/1594) (TBA5: AASHTO phase T3, part 2 — bearing Art. 8.8.3 with Table 8.8.3-1; deflection criteria Art. 2.5.2.6.2 (wood span/425, input); glulam camber Art. 8.12.1 as information; notes Art. 8.4.1.1.3 and 8.4.3)   [new capability: checks] [NDS results unchanged] [saved data: one new optional field, version 6]

Continues TBA4 (PR #1593). Every code site is tagged `TBA5`.

### TBA5-a. What changes for the user
- **AASHTO Checks tab:** new cards **Bearing (Art. 8.8.3)** (per support and limit state: F<sub>cp</sub> of the limit state, A<sub>b</sub> = b l<sub>b</sub>, C<sub>b</sub> with the reason, P<sub>n</sub>, P<sub>r</sub>, R<sub>u</sub>/P<sub>r</sub>; net uplift flagged), **Deflection (Art. 2.5.2.6.2)** (per span: Δ<sub>LL</sub> = g<sub>Δ</sub> × Δ per lane, Δ<sub>allow</sub> = L/limit, ratio; L/Δ), **Glulam camber (Art. 8.12.1)** (glulam only: required camber ≥ 2Δ<sub>DC+DW</sub> per span; information, no check). The summary table, governing strip ("flexure, shear, bearing, deflection"), left column (Bearing, Deflection L/limit lines) and Report include them.
- **Factors input tab (AASHTO):** new card "Deflection (Art. 2.5.2.6.2)": "Live-load limit L /" (blank = 425; 0 = not checked).
- **Notes (checks):** moisture content of dimension lumber ≤ 19 % at installation (Art. 8.4.1.1.3; sawn dimension lumber only), preservative treatment (Art. 8.4.3.1, 8.4.3.2, C8.4.3.2), net uplift, the optional status of the deflection criteria; the continuous sawn-beam grading note (Art. 8.4.1.1.1) stays on the AASHTO Materials tab (TBA1).
- **Report:** "AASHTO checks (Art. 8.6, 8.7, 8.8.3, 2.5.2.6.2)": bearing, deflection, camber steps; the summary table's § links now cover P<sub>r</sub> and Δ<sub>allow</sub>; references list Art. 8.8.1, 8.8.3, 2.5.2.6.2, 8.12.1, 8.4.1.1.3, 8.4.3.
- Texts that said "next version" for bearing / deflection now link to the checks.

### TBA5-b. §4 callouts (CLAUDE.md)
1. **No NDS calculation changed** (`tbcRun` untouched; parity below). **No TBA1–TBA4 AASHTO value changed** (flexure and shear items identical; the TBA4 example 2 test now uses bearing lengths 9 / 16 / 9 in. instead of 6 in. — an input of the example, which moves its shear critical sections slightly; no formula changed).
2. **New calculations (no previous result), AASHTO LRFD 10th Ed. (2024)** (rendered pages 8-33, 8-34, 8-36, 2-11, 2-12, 8-6, 8-23, 8-24):
   - **Bearing, Art. 8.8.1 / 8.8.3:** P<sub>r</sub> = φP<sub>n</sub> (8.8.1-1), P<sub>n</sub> = F<sub>cp</sub>A<sub>b</sub>C<sub>b</sub> (8.8.3-1), φ = 0.90 (Art. 8.5.2.2); F<sub>cp</sub> = the T1 adjusted value of the limit state (glulam: tension face); A<sub>b</sub> = b × l<sub>b</sub>; **Table 8.8.3-1** C<sub>b</sub> = 1.75, 1.38, 1.25, 1.19, 1.13, 1.10, 1.00 for l<sub>b</sub> = 0.5, 1.0, 1.5, 2.0, 3.0, 4.0, ≥ 6.0 in.; C<sub>b</sub> = 1.0 where the bearing is in a location of high flexural stress or closer than 3.0 in. to the end. Against R<sub>u</sub> of TBA3 (Strength I; Strength II with a permit).
   - **Deflection, Art. 2.5.2.6.2:** wood construction, vehicular and pedestrian loads: span/425 (default of the input); Service I live load with IM (Art. 3.6.1.3.2, TBA3), g<sub>Δ</sub> (TBA2). The 0.10 in. relative-deflection limit is for wood planks and panels (not stringers): note only.
   - **Camber, Art. 8.12.1:** glued laminated girders cambered at least 2 × the dead-load deflection at the service limit state: required camber shown per span (information).
3. **Hand checks (pinned in `tests/engine/timber-aashto-checks.test.mjs`):**
   - **Example 1** (TBA4 example 1: 10x16 DF-L No. 1, wet, 14 ft, l<sub>b</sub> = 5.5 in., C<sub>b</sub> not permitted): R<sub>LL</sub> per lane = 25 + 25 × 10/14 + 0.64 × 7 = 47.337143 kip; R<sub>DC</sub> = 0.0844618 × 7 = 0.591233, R<sub>DW</sub> = 0.326667; **R<sub>u</sub> = 1.25 × 0.591233 + 1.50 × 0.326667 + 1.75 × 0.298507 × 47.337143 = 25.9574 kip**. F<sub>cp</sub> = 0.625 × (2.1/0.9) × 0.67 × 0.8 = 0.781667 ksi; A<sub>b</sub> = 9.5 × 5.5 = 52.25 in.²; C<sub>b</sub> = 1.0 (end bearing); P<sub>n</sub> = 40.8421 kip; **P<sub>r</sub> = 36.7579 kip → 0.706 OK**. Deflection: the middle 32-kip truck axle at midspan, PL³/48EI = 32 × 14³ × 1728/(48 × 1600 × 2948.07) = 0.670161 in. per lane; Δ<sub>LL</sub> = 0.298507 × 0.670161 = **0.200048 in.**; L/425 = 0.395294 in.; **ratio 0.506 OK**. Governing: flexure 0.955 (TBA4).
   - **Example 2** (TBA4 example 2 with l<sub>b</sub> = 9 in. at the ends, "C<sub>b</sub> permitted", and 16 in. at the pier): pier R<sub>u</sub> = 1.25 × 6.962891 + 1.50 × 5.25 + 1.75 × 0.4 × 87.0554 = **77.517 kip**; F<sub>cp</sub> = 0.650 × 2.333333 × 0.53 × 0.8 = 0.643067 ksi; C<sub>b</sub> = 1.0 (interior support); P<sub>r</sub> = 0.90 × 0.643067 × 8.75 × 16 = **81.026 kip → 0.957 OK (governing)**; ends: l<sub>b</sub> = 9 ≥ 6 in. → C<sub>b</sub> = 1.0, P<sub>r</sub> = 45.577 kip, R<sub>u</sub> = 43.361 → 0.951 OK. Camber: DC + DW = 0.325677 kip/ft; y(x) = wx(L³ − 3Lx² + 2x³)/(48EI), EI = 1499.4 × 26,204.06/144 = 272,856 kip-ft²; at x = 12 ft: 0.325677 × 12 × 17,496/(48 × 272,856) = 0.0052208 ft = **0.06265 in. → camber ≥ 0.1253 in.** Deflection: Δ<sub>LL</sub> = 0.4 × 0.80087 = 0.32035 in. ≤ 30 × 12/425 = 0.84706 in. (0.378).
   - **C<sub>b</sub> table (pinned):** l<sub>b</sub> = 0.4 → 1.75; 0.75 → 1.38; 2.5 → 1.13; 3.5 → 1.10; 5.5 → 1.00. Example 1 with l<sub>b</sub> = 3.5 in. "C<sub>b</sub> permitted": C<sub>b</sub> = 1.10, P<sub>r</sub> = 0.9 × 0.781667 × 9.5 × 3.5 × 1.10 = 25.7305 kip. Before: no result.

### TBA5-c. Saved data (CLAUDE.md §5)
- New optional `design.aashto.dLim` (number; absent = 425); kept by `tbcSanitize` only when it is a finite number; the input's blank deletes it. **Version 6** (`TBC_VERSION = 6`; `tbcVersionFor` → 6 for an AASHTO project with `dLim`, else 5 / 4 as before; NDS projects 2 / 3), so a TBA4 copy refuses such a project instead of dropping the limit on save. No key added or changed. Migration: none needed (absent = default).

### TBA5-d. Code (anchors)
- **Engine:** after `const AAS_KBE`: `AAS_CB`, `AAS_DLIM`, `aasCb(lb)`; in `tbcAasChecks`, before `const all = out.flex.concat(` (anchor `bearing, Art. 8.8.3 (TBA5)`): `out.bear`, `out.defl`, `out.camber`, `out.dLim`, `out.dLimSrc`; `all` + bear, defl; result + `govBear`, `govDefl`; four notes before the Art. 8.11.2 note. `TBC_VERSION = 5` → `6` (with its comment); `tbcVersionFor` (dLim → 6); `tbcSanitize` + `dLim` (anchor `TBA5: deflection limit`).
- **UI:** `AAS_KIND` (replaces the two-way flex / shear choices of `aasItLoc`, `aasItName`, `aasItCard`, `aasItId`; `aasLimName` + Service I); `aasBrgBlock`, `aasDeflBlock`; `aasChkRows` (four kinds); `buildAasChecks` + cards `aasBrg`, `aasDefl`, `aasCamb`; `buildAasFactorsPane` + card `inAasDefl` (input `aasDLim`); `TBC_CARDS` + `aasBrg`, `aasDefl`, `aasCamb`; strip hint; left-column lines; notice / Materials / Bridge Loads texts; `tbrAasChecksSec` (bearing, deflection, camber steps; summary rows with § links for all kinds); Report status / references.

### TBA5-e. Decisions (pending engineer review)
1. **C<sub>b</sub> between tabulated lengths:** the value of the shortest tabulated length not less than l<sub>b</sub> (no interpolation; conservative). Table C<sub>b</sub> only at a member-end support with "C<sub>b</sub> permitted" (bearing ≥ 3 in. from the end); interior supports and supports next to a cantilever are taken as locations of high flexural stress (C<sub>b</sub> = 1.0).
2. **Glulam bearing** uses F<sub>cp</sub> of the tension face (the bottom face, on the support).
3. **Deflection criteria** (optional per Art. 2.5.2.6.2) are applied as a check with PASS / FAIL, limit span/425 by default (input; 0 = not checked); cantilever: L = the cantilever length (no wood cantilever value in the article).
4. **Camber** is information (the tool has no camber input to check); upward dead-load deflection → 0 required.
5. **Bearing** checked for the maximum (downward) reaction only; net uplift flagged in the note and the block.

### TBA5-f. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/engine/run.mjs timber report steps`: 12 files, 116 passed (`timber-aashto-checks.test.mjs` 7 tests; the newer-format tests of `timber-aashto.test.mjs` / `timber-aashto-loads.test.mjs` now use version 7); `tex`: 16 passed.
- `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**; origin/main (TBA4, reads up to version 5) refuses an AASHTO project with a deflection limit (version 6).
- Smokes: `timber-aashto` part 1 (origin/main vs this file, NDS) 294 comparisons, **0 differences**, part 2 PASS; `timber-aashto-t2` PASS; `timber-aashto-t3` (extended: bearing / deflection / camber cards, every ratio and P<sub>r</sub>, Δ<sub>allow</sub> shown, block statuses = engine, left column Bearing / Deflection lines, the limit input saved as version 6 and blank → 425 / version 5, Report bearing / deflection steps) PASS. Screenshots reviewed..
- **Other copies:** none.

### TBA5-g. Open items
- Not built in: deck design (Art. 9.9) and the 0.10 in. plank / panel relative deflection; rating (MBE); MSR / MEL lumber; tension-reinforced glulam (Art. 8.4.1.3); skew (Art. 4.6.2.2.2e); pedestrian load (Art. 3.6.1.6); flat use in AASHTO mode (TBA4-g).

## 2026-11-16 — PR: claude/timber-aashto-t4 (PR #1595: https://github.com/mlococo88/All-Structural/pull/1595) (TBA6: AASHTO phase T4 — Report "see §" links from the check steps to where their inputs are worked; the governing check in the Report Status)   [display / report only; no result change]

Phase T4 (report, hand-checked examples, Node tests). The two worked examples are in TBA4-b / TBA5-b and pinned in `tests/engine/timber-aashto-checks.test.mjs` (with the hand arithmetic as comments); the Report sections and the summary table with § links came with TBA4 / TBA5. This entry adds the cross-references (CLAUDE.md §6). Every code site is tagged `TBA6`.

### TBA6-a. What changes for the user
- Report, "AASHTO checks": each step that uses a value worked elsewhere now says where, as a "see §x.y" link (a link in the app, "§x.y" in print): M<sub>u</sub> → the governing factored moment step (§ of the bridge-load section; for a non-governing span the note names the envelope table and links the governing step); V<sub>u</sub> → its critical-section step (`aasL.V<i>`); R<sub>u</sub> → its reaction step (`aasL.R<j>`); F<sub>b</sub>, F<sub>v</sub>, F<sub>cp</sub> → the product without C<sub>λ</sub> on the materials section (`aas.bFb`, `aas.bFv`, `aas.bFcp`); F<sub>bE</sub> → E (`aas.E`).
- Report Status: a "Governing check" row (name, ratio) with a § link to its ratio step.

### TBA6-b. §4 callouts
None: no formula, factor, value, unit or code reference changed (only step notes and one Status row). Engine (`TBC-ENGINE`) unchanged.

### TBA6-c. Saved data
None.

### TBA6-d. Code (anchors)
- `tbrAasChecksSec()`: `const muSee = it => …` (anchor `TBA6 (T4): "see §" links`); the `note:` of the steps `.Mu`, `.Fb`, `.FbE`, `.Vu`, `.Fv`, `.Ru`, `.Fcp` (each tagged `TBA6`).
- `tbrAasModel()`: the Status `kv` rows `.concat(AC && AC.ok && AC.gov ? [['Governing check', …, 'tb/' + aasItId(AC.gov) + '.r']] : [])` before the Result row.

### TBA6-e. Decisions (pending engineer review)
None new.

### TBA6-f. How verified
- `node tests/check-syntax.mjs`: all pass; `node tests/engine/run.mjs timber report steps`: 12 files, 116 passed (engine unchanged).
- `node tests/smoke/timber-aashto-t3.mjs` (+ an assertion: no unresolved "§aas…" link, a "see §n.m" present, "Governing check:" in the Status): PASS; `timber-aashto` (part 1 NDS 0 differences) and `timber-aashto-t2`: PASS (NDS part 1: 294 comparisons, 0 differences). The report text of example 1 read: "M_u = 79.432 kip-ft (The governing moment of the member: see §4.3.)", "F_b … (The product without Cλ: see §3.3.)", "R_u = 25.957 kip (Worked: see §4.3.)", "Governing check: Flexure, span, +M at x = 7.90 ft, Strength I, ratio 0.955 §5.2".
- **Other copies:** none.

### TBA6-g. Open items (AASHTO stringer design, after T4)
- Decks (Art. 9.9; plank / panel relative deflection 0.10 in.), load rating (MBE), MSR / MEL lumber (Tables 8.4.1.1.4-2, -3; K<sub>bE</sub> 1.06 / 0.98), tension-reinforced glulam (Art. 8.4.1.3), skew correction (Art. 4.6.2.2.2e), pedestrian / sidewalk load (Art. 3.6.1.6), flat use in AASHTO mode (TBA4-g), owner (MassDOT / CTDOT / RIDOT) timber rules.

## 2026-11-16 — PR: timber-codeswitch-project (PR #1596: https://github.com/mlococo88/All-Structural/pull/1596) (TBCS: the "Design code" card moves from the Factors input tab to the Project input tab; engineer decision 2026-11-16)   [display only; no computed value, saved key or saved-data format change]

### TBCS-a. What changes for the user
- Project input tab: Save and open · Title block · **Design code** · Hand-offs · Notes and assumptions. The Factors tab no longer has the card (NDS: Design method is now its first card; AASHTO: AASHTO adjustment factors).
- Placement: directly after the title block, not first. "Save and open" stays the Project tab's first card (the standard save, approved 2026-11-05 / 11-06, the same in every tool), and the design code is a project setting read with the project's identity; the card is visible without scrolling far (at 390 px it starts about 630 px down, after Save and open and the title block).
- Same field (`design.code`, select `data-fkey="dcode"`), the same options (`TBC_CODES`), the same `aasSwitch(v)` (with the T2 wet-service default, TBA2) and the same hint texts (NDS / AASHTO). The card stays collapsible (`mkSec`, id `inCode`, unnumbered).
- Texts that point to it now say the Project tab: the AASHTO notice (AASHTO Materials, Bridge Loads and AASHTO Checks tabs) "set Design code to NDS 2018 (Project input tab) for them"; the SCL error box on the AASHTO Material pane "…or set Design code to NDS 2018 (Project input tab)."; the Manual tab, Inputs list: new first item "Project: the design code, NDS 2018 (buildings) or AASHTO LRFD 10th Ed. (bridge stringer), in the Design code card after the title block." The toast "untick it on the Factors tab for dry service" is unchanged (Wet service is still on the Factors tab). The Report has no tab reference to the code (its Status row "Design code" is unchanged).

### TBCS-b. Code (anchors)
- HTML, `#prjPane`, after the Title block card (anchor `<div class="hint">Printed on the Report.</div>`): new `<div id="tbcCodeHold"></div>` (comment `TBCS`). `#prjPane` survives `rebuildInputs()`, so the holder is emptied and refilled on every rebuild.
- CSS after `#prjPane .secHead{cursor:default}`: `#prjPane #tbcCodeHold .secHead{cursor:pointer}` (the card's head still collapses it).
- New `function buildCodeSec(P)` before `function buildProjectPane(P)`; its body is the block moved unchanged from `buildFactorsPane()`:
  ```
  mkSec(P, 'inCode', 'Design code', body => {   // TBA1 (engineer decision 2026-11-16): NDS 2018 or AASHTO LRFD 10th Ed. (bridge stringer); absent = NDS
    fRow(body, 'Design code', selIn(TBC_CODES, () => dz.code === 'AASHTO' ? 'AASHTO' : 'NDS', v => aasSwitch(v), 'dcode'), '',
      dz.code === 'AASHTO' ? 'AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Section 8: …' : 'NDS 2018 for building members. AASHTO LRFD 10th Ed. is for bridge stringers.');
  }, { noNum: true });
  ```
- `buildProjectPane(P)`, first line: `{ const ch = $('tbcCodeHold'); if (ch) { ch.innerHTML = ''; buildCodeSec(ch); } else buildCodeSec(P); }`.
- `buildFactorsPane(P)`: the block above removed (before: it followed `const dz = M.design;`; after: `const dz = M.design;   /* TBCS … */` then `if (aasOn()) { buildAasFactorsPane(P); return; }`).
- `aasNotice()`: `(Factors input tab)` → `(Project input tab)`. `buildAasMaterialPane()` SCL `errBox`: `or set Design code to NDS 2018.` → `or set Design code to NDS 2018 (Project input tab).` Manual (`'<b>Factors:</b> design method …'`): the `'<b>Project:</b> …'` item inserted before it.
- Smokes: `tests/smoke/timber-aashto.mjs`, `-t2.mjs`, `-t3.mjs` select the code on `#tbcInTab_project` (were `#tbcInTab_factors`); `-t2` opens the Factors tab before clicking Wet service and the Project tab before the next code change.

### TBCS-c. §4 / §5
- §4: none (no formula, factor, unit or code reference changed; engine `TBC-ENGINE` unchanged). §5: none (same field, same keys; the input-tab key `tbcInTab` unchanged).
- **Check case:** default project, Project tab, Design code → AASHTO: wet service ticked (Art. C8.4.4.3 default), tabs AASHTO Materials | Bridge Loads | AASHTO Checks | Report, one Design code card; → NDS: TBC.res identical to before the switch (timber-aashto-t2).

### TBCS-d. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**. `node tests/engine/run.mjs timber report steps`: 12 files, 116 passed.
- Smokes (one browser at a time): `timber-aashto` part 1 (origin/main vs branch, NDS): TBC.res, governing strip, left column and Report identical for every project; the only differences are the Manual tab of each project, by exactly the one new "Project:" line (checked by diffing the Manual text main vs branch: 72 → 73 lines, no other line changed); part 2 PASS. `timber-aashto-t2`, `timber-aashto-t3`: PASS. `project-library --tool timber`, `home-projects --tool timber`: ALL PASS; `decimal-entry --tool timber`: 15 numeric fields, 0 lose a keystroke or the focus.
- 390 px (deviceScaleFactor 1): the select is visible on the Project tab (x 198–328 px of 390), no horizontal page scroll (scrollWidth 390), not on the Factors tab; 0 console errors.
- **Other copies:** none.

### TBCS-e. Decisions (pending engineer review)
- The card after the title block rather than first (TBCS-a). At 390 px the select shows "NDS 2018 (buildi…" truncated, as it did on the Factors tab (the standard field row); the hint below names the code.

## 2026-11-16 — PR: timber-aashto-tabs (PR #1598: https://github.com/mlococo88/All-Structural/pull/1598) (TBAT: more output tabs — AASHTO mode mirrors the NDS tab set; a Section Properties tab in both modes; engineer request 2026-11-16)   [display only; no computed value, saved key or saved-data format change]

### TBAT-a. What changes for the user
- AASHTO mode tabs (were AASHTO Materials | Bridge Loads | AASHTO Checks | Report): Summary | Schematic & Inputs | Section Properties | Bridge Loads | Analysis | Design Values | Flexure | Shear | Bearing | Deflection & Camber | Notes | Report.
- NDS mode: a Section Properties tab after Schematic & Inputs (13 tabs). The section-properties card (`dvSect`, A, S, I) moved there unchanged from Design Values; the tab adds a "Worked in" link to the self-weight (Loads on the member) and to the size / volume factor (Adjustment factors). On Design Values the self-weight step's where-table gains a row `A gross area … → Section Properties tab` (CLAUDE.md §6: A is now used away from where it is worked). The links to `dvSect` from the Bending and Deflection tabs now read "Section Properties tab" (were "Design Values tab").
- Cards moved unchanged (by `data-secid`): aasRef, aasFac, aasAdj → Design Values (tab id `aas` kept); aasDL, aasLL, aasDF, aasCmb stay on Bridge Loads (`aasL`); aasEnv, aasWV, aasFE, aasDem → Analysis (`aasAna`); aasCSum → Summary (`aasSum`); aasFlex → Flexure (`aasF`); aasShr → Shear (`aasV`); aasBrg → Bearing (`aasB`); aasDefl, aasCamb → Deflection & Camber (`aasD`); aasNotes, aasLNotes, aasCNotes → Notes (`aasN`).
- New display cards (existing engine values only, each linked): Summary · Key results (the left column's values: member, φF_b, φF_v, φF_c⊥, E, M_u±, V_u, R_u, Δ_LL and the governing ratio of each check); Schematic & Inputs · Schematic (the NDS schematic drawn for the stringer: DC, DW per stringer), Geometry and supports (the NDS tables), Member, bracing, deck and loads (input echo); Section Properties · Section properties (`aasSect`: b, d, A = bd, S = bd²/6, I = bd³/12, self-weight w_s, C_F / C_V inputs, C_fu, orientation).
- Flexure, Shear, Bearing, Deflection & Camber tabs carry the pass / fail dot (as the NDS LS_TABS) of the governing item (AC.govFlex, govShear, govBear, govDefl; grey when no checks).
- Texts that named a tab, updated: aasNotice "on the AASHTO Checks tab" → "on the Flexure, Shear, Bearing and Deflection & Camber tabs"; the Factors-pane hint "worked on the AASHTO Materials tab" → "Design Values tab"; aasFac C_V where "(AASHTO Checks → Flexure)" → "(Flexure tab)"; aasAdj hint → "worked on the Flexure and Shear tabs; P_r on the Bearing tab"; aasDL "(AASHTO Materials tab)" → "(Section Properties tab)" (now a link); aasCmb "AASHTO Materials → Adjusted design values" → "Design Values → …"; aasLNotes "(AASHTO Checks → Flexure)" → "(Flexure tab)"; aasDem head "Resistance (AASHTO Materials)" → "(Design Values)", "checked on the AASHTO Checks tab" → "Deflection & Camber tab", "are on the AASHTO Checks tab" → "are on their own tabs (summary on the Summary tab)"; the where-links "AASHTO Materials" → "Design Values" (flexure F_b and E, shear F_v, bearing F_cp); aasFlex glulam note "(… on the AASHTO Materials tab)" → "Design Values tab"; left-column titles from the card map. Engine message (tbcAasLoads) "(see the AASHTO Materials tab)" → "(see the Design Values tab)".
- Report (content and section order unchanged; only the notes naming a tab): "The same values are on the AASHTO Materials tab[[tab:aas]]" → "Schematic & Inputs tab[[tab:aasSch]]"; "Diagrams and the axle placements are on the Bridge Loads tab[[tab:aasL]]" → "Analysis tab[[tab:aasAna]]"; "The same checks are on the AASHTO Checks tab[[tab:aasC]]" → "on the Summary tab[[tab:aasSum]] and the Flexure, Shear, Bearing and Deflection & Camber tabs".

### TBAT-b. Code (anchors)
- `OUT_TABS`: `['sect', 'Section Properties']` after `['sch', …]`. `AAS_TABS` replaced (anchor `TBAT (engineer request 2026-11-16: "at least one tab`), new `AAS_LS`.
- `TB_TAB_MAP` and `curTab()` (anchor `TBAT (engineer request 2026-11-16): M.ui.outTab is a display preference`): before `if (aasOn()) { … return AAS_TABS.some(x => x[0] === t) ? t : 'aas'; } … : 'sum';`; after: the saved id if the mode has it, else `TB_TAB_MAP[id]`, else the first tab (NDS 'sum' as before; AASHTO 'aasSum', was 'aas').
- `buildTabBar()`: `if (aasOn() && AAS_LS[id]) { … aasItSt(it) … } else if (LS_TABS[id]) …`.
- `BUILDERS`: `sect: buildSect`, `aasSum … aasN` (the `aasC: buildAasChecks` entry and `buildAasChecks` removed; its cards are in `buildAasSum`, `buildAasFlex`, `buildAasShr`, `buildAasBrg`, `buildAasDefl`, `buildAasNotes`, bodies moved unchanged).
- `TBC_CARDS`: `dvSect: ['sect', …]`, new `dvLoads`, `dvFac`, `aasSect`, `aasNotes`, `aasLNotes`; the aas* tab ids updated as above.
- `schematicSVG(opt)`: `opt.aas` draws DC / DW per stringer (AL.wDC, AL.wDW) and no building loads or point loads; called without `opt` (NDS) the output is unchanged. `schGeomTables(body)`: the two tables of `schGeom`, moved unchanged out of `buildSchem`.
- `buildSect(pg)` before `buildDV(pg)` (the `dvSect` block moved). `aasGate(pg, need)`: the error boxes of the 3-tab layout per need (A, AL, AD, AC). `aasNotesCard`, `aasLNotesCard` (moved bodies). `buildAasAna`, `buildAasSch`, `buildAasSect` before `function tbrAasChecksSec()`.
- Smokes: `timber-aashto.mjs` (tabs read from the tab bar; part 1 normalizes the expected NDS differences when the reference has no `sect` tab; part 2 opens `#tab_aas` and expects the 12 / 13 tabs), `timber-aashto-t2.mjs` (Bridge Loads cards on `#tab_aasL`, envelopes on `#tab_aasAna`), `timber-aashto-t3.mjs` (the checks read over the Summary … Notes tabs; new: status dots, saved ids `aasC` / `aas` / `aasL` open Summary / Design Values / Bridge Loads with the saved value unchanged).

### TBAT-c. §4 / §5
- §4: none (no formula, factor, unit or code reference changed; no computed value changed). A = bd, S = bd²/6 and I = bd³/12 on the AASHTO Section Properties tab: S is the engine's `AC.S` and I the engine's `AL.env.Ib` when computed (else the same expressions, display only); A = bd is a display product.
- §5: no key or format change. `M.ui.outTab` keeps whatever is saved; old ids map on read (`aasC` → Summary; `aas`, `aasL` unchanged ids).
- **Check case:** t3 case glulamCont (6.75 × 24 in. 24F-V4 DF/DF, two 30-ft spans): Section Properties A = 6.75 × 24 = 162.000 in², S = 6.75 × 24²/6 = 648.00 in³ (= AC.S of the flexure blocks), I = 6.75 × 24³/12 = 7776.0 in⁴ (= the I in aasDem), w_s = 0.05 × 6.75 × 24/144 = 0.0563 kip/ft; Flexure tab ratio 1.523 (NG dot), as before on AASHTO Checks.

### TBAT-d. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**. `node tests/engine/run.mjs timber report steps`: 12 files, 116 passed.
- AASHTO card text, origin/main vs branch, 13 cases (the 7 timber-aashto-t2 cases, the 5 -t3 cases, flat use): every card by `data-secid` over all tabs (section numbers stripped); engine results identical; every text difference is a tab name listed in TBAT-a; Report differences: the three notes listed in TBAT-a.
- Smokes (one browser at a time): `timber-aashto` PASS (part 1: 294 comparisons, 0 differences after the expected normalization); `timber-aashto-t2`, `timber-aashto-t3` PASS; `project-library --tool timber`, `home-projects --tool timber` ALL PASS; `decimal-entry --tool timber`: 15 fields, 0 lose a keystroke.
- 390 px: scrollWidth 390; the tab bar wraps (AASHTO 4 rows, NDS 5 rows), every button in view; all tabs: no NaN / undefined, 0 KaTeX errors, every in-app link resolves, 0 console errors.
- **Other copies:** none.

### TBAT-e. Decisions (pending engineer review)
- Kept ids `aas` (now Design Values) and `aasL` (Bridge Loads); `aasC` → Summary. An NDS tab id opens the matching AASHTO tab and back (e.g. Bending ↔ Flexure).
- The AASHTO notice box is shown on the Summary tab only (was on each of the three tabs).
- The NDS Report's list of result tabs ("Design Values, Analysis Results, …") is unchanged (NDS Report kept identical); it does not name Section Properties.

## 2026-11-16 — PR: claude/timber-input-tabs (PR #1599: https://github.com/mlococo88/All-Structural/pull/1599) (TBIT: input tabs reorganized — Project · Geometry · Member · Loads · Design criteria; engineer decision 2026-11-16)   [display only; no computed value, saved key or saved-data format change]

### TBIT-a. What changes for the user
- Input tabs were Project · Geometry · Loads · Material · Factors; now **Project · Geometry · Member · Loads · Design criteria**. Every card and field keeps its data path (`data-fkey`), default, hint and validation; only its tab changes.
  - **Project:** unchanged (Save and open, title block, Design code, Hand-offs, Notes and assumptions).
  - **Geometry:** Spans and supports (with the bearing lengths, as before) · **Lateral support** (card `inStab`, moved unchanged from Factors; NDS and AASHTO versions) · Member spacing · in AASHTO mode a new card **Bridge cross-section** (`inAasXs`) holding the rows moved unchanged from the AASHTO Loads tab: Deck type (`aasBDeck`), Stringer interior / exterior (`aasPos`), Clear roadway width (`aasWRd`), d<sub>e</sub> (`aasDe`, exterior only), Number of stringers N<sub>b</sub> (`aasNB`).
  - **Member** (was Material): Material and section · **Orientation** (new card `inOrient` holding the Flat use box, moved unchanged from Factors: NDS row from "Service conditions and factors", AASHTO row with its hint from "AASHTO adjustment factors") · End notch (NDS) · Cost estimate.
  - **Loads:** NDS area and point loads (unchanged); AASHTO dead loads (unit weights, deck thickness, wearing surface, rail, tributary width) and live load (distribution-factor mode / entered g, IM, permit vehicle).
  - **Design criteria** (was Factors): NDS Design method · Service conditions and factors (wet, temperature, incised, repetitive) · Deflection; AASHTO adjustment factors (wet, incised, deck factor C<sub>d</sub> or special tension laminations) · Deflection (Art. 2.5.2.6.2) · Settings not used in AASHTO mode.
- **Red tab dots follow the inputs.** NDS (`TBC_IN_ERR`): material errors → Member; "Flat use is not available…" → Member (was Factors); deflection limits, design method, wet service → Design criteria. AASHTO: the engines keep their `errTab` ids of the earlier layout (`tbcAashto`, `tbcAasLoads`, `tbcAasChecks` unchanged; their Node tests pin them); the panel maps them in the new `tbcInTabsOf(t, message)`: `material` → Member; `factors` → Design criteria, except a message starting "Flat use" → Member and "Plank deck factor…" / "Deck factor (…" → both Design criteria and Member (the deck factor is on one, the size / flat use on the other); `loads` → Loads, except "Unknown deck type", "Clear roadway width", "Exterior stringer: enter d_e", "Number of stringers N_b" → Geometry.
- **Saved input-tab preference** (`tbc_inputTab_v1`, display preference): key and stored value unchanged; on read an old id maps (`material` → `member`, `factors` → `criteria`); the stored value is rewritten only when a tab is clicked (as before). Unknown ids open Project (as before).
- **Texts naming an input tab, updated:** the AASHTO wet-service toast "untick it on the Factors tab" → "on the Design criteria tab"; the glulam C<sub>V</sub> where-row "Material input tab" → "Member input tab"; the beam-stability where-row L<sub>u</sub> "Factors input tab" → "Geometry input tab"; the AASHTO Flexure note "Lateral support (Factors input tab):" → "(Geometry input tab)"; the AASHTO Section Properties gross-area where-row "Material input tab" → "Member input tab"; the AASHTO deflection notes "set the limit on the Factors input tab" → "Design criteria input tab"; the AASHTO deflection-limit hint "(g<sub>Δ</sub>, Loads tab)" → "(g<sub>Δ</sub>; N<sub>b</sub> on the Geometry tab)"; "No bridge loads: input required (Loads tab)" and the Report row "input required (Loads tab)" → "(Geometry and Loads input tabs)". Method & Manual, Inputs list: reordered Project · Geometry (+ lateral support, member spacing, AASHTO bridge cross-section) · Member (+ flat use, end notch, cost) · Loads · Design criteria (was Factors; flat use and lateral support removed from it).
- Kept, verbatim: the Deck type hint ("its weight here and the live-load distribution factor…") — the hint is unchanged as instructed; "here" now reads on the Geometry tab (Decision pending engineer review).

### TBIT-b. Code (anchors)
- `TBC_IN_TABS` (anchor `TBIT (engineer decision 2026-11-16): Project · Geometry · Member`): before `[['project', 'Project'], ['geom', 'Geometry'], ['loads', 'Loads'], ['material', 'Material'], ['factors', 'Factors']]`; after `[['project', 'Project'], ['geom', 'Geometry'], ['member', 'Member'], ['loads', 'Loads'], ['criteria', 'Design criteria']]`; new `TBC_IN_OLD = { material: 'member', factors: 'criteria' }`; `tbcInTabGet` returns `TBC_IN_OLD[t] || t`.
- `TBC_IN_ERR`: `'material'` → `'member'`; `Flat use is not available` moved to its own row → `'member'`; `[/^(Deflection limits|Design method|Wet service:)/, 'criteria']`. New `tbcInTabsOf(t, m)` after it.
- `inputTabMarks()`: before `((A && A.errTab) || []).concat(…).forEach(t => { if (t) bad[t] = 1; })`; after `[A, AL, AC].forEach(o => ((o && o.errTab) || []).forEach((t, i) => { if (t) tbcInTabsOf(t, o.errors && o.errors[i]).forEach(k => { bad[k] = 1; }); }))`.
- `rebuildInputs()`: `buildMaterialPane(panes.member)`, `buildFactorsPane(panes.criteria)`.
- New, before `function buildGeomPane(P)`: `buildStabSec(P)` (the two `inStab` cards, moved unchanged out of `buildFactorsPane` and `buildAasFactorsPane`), `buildAasXsecSec(P)` (the five rows moved unchanged out of `buildAasLoadsPane`), `buildFlatSec(P)` (the two Flat use rows moved unchanged). Calls: `buildGeomPane` → `buildStabSec(P)` before Member spacing and `if (aasOn()) buildAasXsecSec(P)` after it; `buildMaterialPane` → `buildFlatSec(P)` before End notch; `buildAasMaterialPane` → `buildFlatSec(P)` before Cost estimate.
- Removed from their old places: the `inStab` cards, the two `chkRow(body, 'Flat use …` rows, the AASHTO rows `aasBDeck`, `aasPos`, `aasWRd`, `aasDe`, `aasNB`.
- Smokes: `timber-aashto.mjs` (SCL error marks `#tbcInTab_member`; part 1 leaves the Manual's Inputs list out of the comparison when the reference has the old layout, after checking the branch's list is in the new order), `timber-aashto-t2.mjs` (wet on `#tbcInTab_criteria`; new check: deck type, stringer, roadway width, N<sub>b</sub> on Geometry, not on Loads), `timber-aashto-t3.mjs` (`#tbcInTab_criteria`; the lateral-support check reads the Geometry pane). New `tests/smoke/timber-input-tabs.mjs`.

### TBIT-c. §4 / §5
- §4: none — no formula, factor, unit or code reference changed; `TBC-ENGINE` unchanged (the AASHTO engines' `errTab` values unchanged; mapped in the UI).
- §5: no key or format change. `tbc_inputTab_v1` keeps its key; old values map on read.
- **Check case:** saved preference `factors` → the Design criteria tab opens; glulam + Flat use in AASHTO mode → red dot on Member (was Factors); clear roadway width 0 → red dot on Geometry (was Loads); TBC.res, TBC.aas, TBC.al.df and TBC.ac.gov identical before and after switching through all five tabs.

### TBIT-d. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**. `node tests/engine/run.mjs timber report steps`: 12 files, 116 passed.
- Output text, origin/main vs branch (`TBC.res`, `TBC.ac`, every output card by `data-secid` on every tab, governing strip, left column, Report text): 6 NDS cases and 13 AASHTO cases (the t2 and t3 smoke cases and flat use), 1,066 comparisons: the only differences are the tab-name texts listed in TBIT-a (aasSect, aasFac, aasFlex, aasDefl cards); with those renamings applied to the origin/main text, **0 differences**; `TBC.res` / `TBC.ac` identical; 0 console errors
- Smokes (one browser at a time): `timber-input-tabs` PASS (fields per tab in both modes, the saved preference mapping, the tab dots, 390 px: no horizontal scroll, every input tab button in view); `timber-aashto` PASS (part 1: 318 comparisons, 0 differences after leaving out the Manual's Inputs list); `timber-aashto-t2`, `timber-aashto-t3` PASS; `project-library --tool timber`, `home-projects --tool timber` ALL PASS; `decimal-entry --tool timber`: 15 numeric fields, 0 lose a keystroke.
- **Other copies:** none.

### TBIT-e. Decisions (pending engineer review)
- "Deck" in the Geometry list read as the **deck type** (it sets the distribution factor); the deck thickness and unit weights stay on Loads with the other dead-load inputs.
- Flat use in its own small card "Orientation" on the Member tab (it was a row of the service-conditions card).
- Lateral support placed after Spans and supports and before Member spacing; Bridge cross-section last on Geometry.
- The deck-factor errors mark both Design criteria and Member.

## 2026-11-16 — PR: claude/timber-gfx-1 (PR #1601: https://github.com/mlococo88/All-Structural/pull/1601) (TBGX-1: graphics — cross-section and bending stress, factor chain of F<sub>b</sub>, check-ratio bars; engineer decision 2026-11-16)   [display only; no computed value, saved key or saved-data format change]

### TBGX1-a. What changes for the user
- **Section Properties tab** (both modes), first in the card *Section properties*: the cross-section **to scale** (b<sub>w</sub> × d<sub>b</sub> as loaded; dimension lines; neutral axis; edgewise / flat; glulam laminations when the number is known (not for a custom section); the compression / tension halves for the sign of the governing moment; an NDS end notch dashed on the face it is cut from) and beside it **the bending stress**: linear, f at the extreme fibres against the capacity stress (dashed), ratio.
  - NDS: f<sub>b</sub> and F′<sub>b</sub> of the governing bending combination (`R.gov.b.fb`, `.Fb_p`, `.r_b`; sign `gbSign`, as the Bending tab).
  - AASHTO: M<sub>u</sub>/S and M<sub>r</sub>/S of the governing flexure item (`AC.govFlex.Mu`, `.Mr`, `AC.S`): the moments of the check divided by its S (display; M<sub>r</sub>/S = φF<sub>b</sub> × C<sub>L</sub> or the lesser of C<sub>L</sub>, C<sub>V</sub>); ratio = `AC.govFlex.ratio`.
- **Member input tab**, Orientation card: a small live sketch of the same section (no stress), redrawn with the inputs (`refreshInputs`).
- **Design Values tab** (both modes), at the end of *Adjusted design values*: the **factor chain** of the bending design value — one bar for the reference value, one for the value after each factor in the order of the governing equation, the last bar(s) the engine's adjusted values.
  - NDS: F<sub>b</sub> (glulam F<sub>bx</sub><sup>+</sup> / F<sub>bx</sub><sup>−</sup> by the sign) × C<sub>D</sub> (λ) × C<sub>M</sub> × C<sub>t</sub> × [sawn: C<sub>L</sub> C<sub>F</sub> C<sub>i</sub> C<sub>fu</sub> C<sub>r</sub> | glulam / SCL: the lesser of C<sub>L</sub> and C<sub>V</sub> (both when C<sub>V</sub> > 1), SCL C<sub>r</sub>] × [LRFD: K<sub>F</sub> φ<sub>b</sub>] → F′<sub>b</sub> (`gov.b.Fb_p`) — the factors of `fbFacs()` for the governing bending combination.
  - AASHTO: F<sub>bo</sub> (glulam F<sub>bxo</sub><sup>+</sup> after the Art. 8.4.1.2.3 reduction) × C<sub>KF</sub> C<sub>M</sub> (C<sub>F</sub> or C<sub>V</sub>) C<sub>fu</sub> C<sub>i</sub> C<sub>d</sub> (Eq. 8.4.4.1-1) → × C<sub>λ</sub> = F<sub>b</sub>, Strength I (`A.lims[0].Fb`) → × φ = φF<sub>b</sub> (`A.lims[0].phiFb`).
- **Summary tab** (both modes): **check-ratio bars**, one per check (NDS: bending, shear, bearing, deflection live, deflection total — `R.dcr.b/.v/.c`, `R.defl.r_dLL/.r_dTL`; AASHTO: the governing flexure, shear, bearing, deflection items), green < 0.90, amber 0.90 to 1.00, red > 1.00, lines at 0.90 and 1.00. NDS: first in *Governing results*; AASHTO: in *Summary of the checks* after the governing line.
- Each figure has a caption with links to the cards where its values are worked (CLAUDE.md §6).
- **Report**: numbered figures (Figure 1, 2, … in each report): NDS — check ratios in §1 Summary, the section and stress in §3 Section properties, the factor chain in §4 Design values; AASHTO — the factor chain in Materials and resistance (adjusted design values), the check ratios in the checks' summary, the section and stress in Flexure. Captions carry "see §" links ([[tb/…]]) to the steps that work the values.
- Readable at 390 px: the section and the stress are two drawings that wrap one under the other; bars and labels sized for a 340 px column.

### TBGX1-b. Code (anchors)
- New block `/* TBGX-BEGIN — graphics` … `/* TBGX-END */` at the start of the page script (after `/* TBC-ENGINE-END */`): `const TBGX` with the pure drawings `section`, `waterfall`, `ratios` and the pickers `ndsSection(R, m, small)`, `aasSection(A, AC, m, small)`, `ndsFbChain(R, m)`, `aasFbChain(A)`, `ndsRatios(R, subs)`, `aasRatios(AC, subs)`. No DOM and no page globals except the engine tables `GLULAM_GRP`, `GLULAM_5A`: the block runs in Node as it is.
- Before `function buildSect(pg)`: `tbgxFig`, `tbgxSect`, `tbgxWf`, `tbgxRatios`, `tbgxMemRefresh`.
- Placements: `buildSect` (dvSect), `buildAasSect` (aasSect), `buildDV` (dvAdj, end), `buildAashto` (aasAdj, end), `buildSummary` (sumGov, first), `buildAasSum` (aasCSum), `buildFlatSec` (holder `#tbgxMem`), `refreshInputs` (`tbgxMemRefresh()`); Report: `TBGX_FN` / `tbgxRptFig` before `tbrModel`; `tbrModel` (§1, §3, §4), `tbrAasModel` (adjusted values), `tbrAasChecksSec` (summary, flexure).
- CSS after `.tbcInTab.has-err .tbcInDot`: `.tbFig`, `.tbFigCap`, `#tbgxMem`.
- New Node test `tests/engine/timber-graphics.test.mjs`.

### TBGX1-c. §4 / §5
- §4: none — no formula, factor, unit or code reference changed; the engine (`TBC-ENGINE`) is unchanged. The figures draw engine values; the AASHTO stress diagram shows M<sub>u</sub>/S and M<sub>r</sub>/S (the check's moments divided by its S; display only, the check is M<sub>u</sub>/M<sub>r</sub> as before).
- §5: none.
- **Check case:** default NDS project (2x10 DF-L No. 2, 16 ft, D + L): the section drawn 1.5 × 9.25 in.; f<sub>b</sub> = 1375 psi against F′<sub>b</sub> = 1139 psi, ratio 1.208 (= the Bending tab); ratio bars 1.208 (red), 0.333, 0.187 (green), 0.932 (amber), 1.028 (red) = the Summary table. LRFD default: F<sub>b</sub> 900 → × λ 0.8 = 720 → × C<sub>F</sub> 1.1 = 792 → × C<sub>r</sub> 1.15 = 911 → × K<sub>F</sub> 2.54 = 2313 → × φ 0.85 = 1966 psi = F′<sub>b</sub>.

### TBGX1-d. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/timber-nds-parity.mjs`: 3,952 NDS projects + 4 legacy files, 15,816 comparisons, **0 differences**. `node tests/engine/run.mjs timber report steps`: 13 files, 120 passed (new `timber-graphics.test.mjs`, 4 tests: each figure's numbers equal the engine's — section b_w, d_b, N.A., laminations (n t = d), notch n / d_n / face, f_b, F′_b, ratio, sign for 6 NDS cases; the factor bars: the running products, product = F′_b (1e-9), last bar = `Fb_p`; AASHTO: product without C_λ = `A.base.Fb`, the C_λ and φ bars = `lims[0].Fb`, `.phiFb`, M_u/S, M_r/S and their ratio = `govFlex.ratio` for 4 cases; the ratio bars = `R.dcr`, `R.defl` / the `AC.gov*` ratios; colour thresholds).
- Output and Report text, origin/main vs branch (`TBC.res`, `TBC.ac`, every card by `data-secid` on every tab with the figures (`.tbFig`) left out, governing strip, left column, Report text with the new "[Figure] Figure n." lines left out): 6 NDS + 13 AASHTO cases (the t2 / t3 smoke cases and flat use), 1,066 comparisons, **0 differences**, 0 console errors.
- One harvest fix needed for that: the Report's "Notes on the … tab" keeps a tab note only when its text is not already printed (`tbrAddPorted`, `const all = tbrNrm(JSON.stringify(Mo))`); the ratio-bar drawing contains the governing-combination labels (e.g. "D + S, notch"), which dropped that Summary note. Before: `JSON.stringify(Mo)`; after: `JSON.stringify(Mo, (k, v) => k === 'svg' && /data-tbgx=/.test(v) ? '' : v)` (the text inside the TBGX drawings does not count; other figures as before). With it the Report text equals origin/main's.
- Smokes (one browser at a time): `timber-input-tabs` PASS; `timber-aashto` PASS (part 1: 318 comparisons, 0 differences; the smoke now leaves the `.tbFig` figures and the numbered Report figures out of the comparison); `timber-aashto-t2`, `timber-aashto-t3` PASS; `project-library --tool timber`, `home-projects --tool timber` ALL PASS; `decimal-entry --tool timber`: 15 fields, 0 lose a keystroke.
- 390 px: scrollWidth 390 on every tab with a figure; screenshots (deviceScaleFactor 1): gfx-sect-nds-glulam-desktop, gfx-sect-nds-sawn-390, gfx-wf-nds-desktop, gfx-ratios-nds-390, gfx-sect-aas-desktop, gfx-wf-aas-390, gfx-ratios-aas-desktop, gfx-member-sketch-390, gfx-report-nds-section, gfx-report-aas-waterfall.
- **Other copies:** none.

### TBGX1-e. Decisions (pending engineer review)
- The glulam tension / compression halves are drawn at mid-depth (rectangular section; the laminations' grade zones of the layup are not known to the tool).
- An NDS end notch is drawn on the cross-section as a dashed band on the face it is cut from (it exists at the end supports only; the caption says so).
- AASHTO stress diagram in terms of M/S (ksi) as above, rather than adding a new "stress" quantity to the checks.
- The ratio bars use 0.90 as the amber threshold (engineer's instruction) — the Summary's OK / NG status is unchanged (≤ 1.00 passes).

## 2026-11-16 — PR: claude/timber-gfx-2 (PR #1603: https://github.com/mlococo88/All-Structural/pull/1603) (TBGX-2: graphics — AASHTO bridge cross-section with the lever-rule wheels; governing vehicle positions; engineer decision 2026-11-16)   [display only; no computed value, saved key or saved-data format change]

### TBGX2-a. What changes for the user
- **Bridge Loads tab**, first in *Live-load distribution factors* (aasDF): the **bridge cross-section** — deck, the stringers at S (N<sub>b</sub> of them when entered, else a few; the one checked outlined red), curb faces, roadway width w with its N<sub>L</sub> design lanes (12 ft each from the left curb), d<sub>e</sub> for an exterior stringer (the left one, d<sub>e</sub> from the left curb face), and — where the lever rule gives g — the wheels of the governing lever-rule case with their reactions r and the line m, Σr, g = mΣr/2 (`AL.df.lev.gov`). With a table factor or entered g the drawing says that no wheel placement is used.
- **Geometry input tab**, card *Bridge cross-section*: a small live sketch (stringers, S, d<sub>e</sub>, curbs), redrawn with the inputs from the last computed bridge loads.
- **Analysis tab** (AASHTO), first in *Live-load envelopes and axle placement* (aasEnv): the **governing vehicle positions** — the member in elevation, one row per governing demand: largest +M, largest −M (Strength I), largest V at the critical section, largest reaction, and with a permit vehicle the Strength II +M and −M; each with the axles (kip) of the placement the envelope found, at their x, the section dashed, the vehicle (design truck with its rear spacing, tandem, two trucks, permit) and the demand value. The lane load is not drawn (caption).
- Report (AASHTO): the cross-section in *Live load and distribution* and the vehicle positions in *Envelopes and factored demands*, numbered, with "see §" links ([[tb/aasL.NL]], [[tb/aasL.gM]], [[tb/aasL.Mpos]], [[tb/aasL.Mneg]]).
- 390 px: both drawings 440 px wide in their viewBox (scaled about 0.8); no horizontal scroll.

### TBGX2-b. Code (anchors)
- TBGX block: new drawings `bridgeXs(o)`, `trucks(o)` and pickers `aasXsec(AL, m, small)` (S, pos, d<sub>e</sub>, w, N<sub>L</sub>, N<sub>b</sub>, deck, `df.lev`), `aasTrucks(AL, AD)` (rows from `AD.Mpos.s.M.ll.gMax`, `AD.Mneg.s.M.ll.gMin`, `AD.Vu.gov` at `AD.Vu.xl`, `AD.Ru.ll.gMax`, permit: `…M.pm.gMax/gMin` with `AL.env.permit.P`; the axles on the member only). Export list extended.
- Page: `tbgxXsRefresh()` (holder `#tbgxXs` in `buildAasXsecSec`, called from `refreshInputs`), CSS `#tbgxXs`; `buildAasLoads` aasDF card; `buildAasAna` aasEnv card; `tbrAasLoadsSec` (live load and distribution sub), `tbrAasEnvSubs` (after the governing demands).
- Tests: `tests/engine/timber-graphics.test.mjs` +2 tests.

### TBGX2-c. §4 / §5
- §4: none (engine unchanged; the drawings show the engine's S, d<sub>e</sub>, w, N<sub>L</sub>, the lever-rule wheel positions and reactions, and the envelope's axle positions and loads). §5: none.
- **Check case:** t2 case *exterior* (6x16, s = 24 in., d<sub>e</sub> = 1.5 ft, w = 24 ft, N<sub>b</sub> = 12): 12 stringers at S = 2 ft, the left one checked, curb face 1.5 ft outside it; lever rule, 1 lane: outer wheel at x = d<sub>e</sub> − 2 = −0.5 ft (0.5 ft inside the stringer) r = 1 + x/S = 0.75, the second wheel 6 ft further in r = 0; m = 1.2, Σr = 0.75, g = 0.45 = the lever-rule table.

### TBGX2-d. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/timber-nds-parity.mjs`: 15,816 comparisons, **0 differences**. `node tests/engine/run.mjs timber report steps`: 13 files, 122 passed (`timber-graphics.test.mjs` +2: the cross-section's S, w, N<sub>L</sub>, lanes, roadway width drawn, stringer spacing, d<sub>e</sub> and curb face, N<sub>b</sub> stringers, the lever-rule wheel x and r and g equal `AL` / `AL.df.lev.gov` (5 cases); the vehicle rows, sections and axles (x, P; on the member) equal the envelope's placements `gMax` / `gMin` / `gov` / permit (9 cases)).
- Output and Report text, origin/main vs branch (cards without `.tbFig`, numbered Report figures left out on both sides): 6 NDS + 13 AASHTO cases, 1,066 comparisons, **0 differences**, 0 console errors.
- Smokes (one browser at a time): `timber-input-tabs`, `timber-aashto` (318 comparisons, 0 differences), `timber-aashto-t2`, `timber-aashto-t3` PASS; `project-library`, `home-projects` (`--tool timber`) ALL PASS; `decimal-entry --tool timber`: 15 fields, 0 lose a keystroke.
- 390 px: scrollWidth 390; screenshots: gfx-bridge-ext-desktop, gfx-bridge-int-lever-390, gfx-bridge-table-desktop, gfx-trucks-permit-desktop, gfx-trucks-2span-390, gfx-geom-xs-sketch-390, gfx-report-aas-trucks.
- **Other copies:** none.

### TBGX2-e. Decisions (pending engineer review)
- Stringers other than the one checked, and the lanes, are placed for illustration (the distribution needs only S, d<sub>e</sub> and the wheels): an interior stringer is drawn in the middle with the roadway centred; without N<sub>b</sub>, five stringers (interior) or enough to span the roadway (exterior, at most 8).
- The lane load of the vehicle placements is not drawn (it is on the parts of the influence line that add; stated in the caption).
- Shear row: the axles of the placement for the largest shear at the lesser of 3d and L/4 (the wood rule, x = `xl`), as the check uses them.

## 2026-11-16 — PR: claude/timber-gfx-3 (PR #1605: https://github.com/mlococo88/All-Structural/pull/1605) (TBGX-3: graphics — demand and capacity along the member, bracing elevation, bearing detail, deflected shape with limits; engineer decision 2026-11-16)   [display only; no computed value, saved key or saved-data format change]

### TBGX3-a. What changes for the user
- **Demand and capacity along the member** (inline SVG line charts; the ratio chart under the demand chart):
  - NDS **Bending** tab, first in *Bending stress (demand)*: the moment of the governing bending combination (`c.bm.M` at the analysis stations, both sides of each support and point load — the Analysis Results diagram) against the allowable moment F′<sub>b</sub>S/12 of each span and sign (`c.bend[i].Fbp_t`, `.Fbp_b`, `R.S`), and |M|/(F′<sub>b</sub>S/12) along the member. Its largest value is the bending ratio r<sub>b</sub> (pinned in the tests).
  - NDS **Shear** tab, first in *Adjusted shear design value and check*: the shear of the governing shear combination against (2/3)F′<sub>v</sub>A (`Fv_p`, `R.A`; f<sub>v</sub> = 3V/2A ≤ F′<sub>v</sub>), the design shear V at x<sub>V</sub> as a dot (V/(2/3 F′<sub>v</sub>A) = f<sub>v</sub>/F′<sub>v</sub>).
  - AASHTO **Flexure** tab, first in *Flexure (Art. 8.6.2)*: the Strength I factored moment envelope (`AD.sec[].M.StrI`) against M<sub>r</sub> of each span and sign (Strength I flexure items), and M<sub>u</sub>/M<sub>r</sub> along the member (largest = the governing Strength I flexure ratio).
  - AASHTO **Shear** tab: the Strength I factored shear envelope (`VL`, `VR`) against V<sub>r</sub>, and V<sub>u</sub> at the critical sections (`AC.shear[].s.xd`, `.Vu`) as dots.
- **Bracing elevation** — NDS Bending tab (first in *Beam stability factor C<sub>L</sub>*) and AASHTO Flexure tab: the member, the supports, each compression edge (top for +M, bottom for −M) braced continuously (C<sub>L</sub> = 1.0) or with brace marks at the supports and every l<sub>u</sub> (illustrative), labelled l<sub>u</sub>, l<sub>e</sub> (in.), C<sub>L</sub> per span: NDS `R.stab[i].top/.bot` (l<sub>u</sub>, l<sub>e</sub>) and C<sub>L</sub> of the governing bending combination (`c.bend[i].CLt/.CLb`); AASHTO the Strength I flexure items (`Lu`, `Le`, `CL`, braced when `clWhy`).
- **Bearing detail** — NDS Bearing tab (first in *Bearing perpendicular to grain*) and AASHTO Bearing tab: the member end on its support, l<sub>b</sub> dimensioned, C<sub>b</sub>, the reaction against the capacity and the ratio. NDS: the beam at its governing support (`R.gov.cb`, TBB1): R = `Rbear`, capacity F′<sub>c⊥</sub> b l<sub>b</sub> (display; R / capacity = `r_cB`); AASHTO: `AC.govBear` R<sub>u</sub>, P<sub>r</sub>, l<sub>b</sub>, C<sub>b</sub>.
- **Deflected shape** — NDS Deflection tab: the existing Plotly deflection plot gains dashed limit lines L/n<sub>LL</sub> and L/n<sub>TL</sub> over each span (`R.defl.perSpan[].LLlim`, `.TLlim`); AASHTO Deflection & Camber tab, first in *Deflection (Art. 2.5.2.6.2)*: Service I Δ<sub>DL</sub> (DC + DW), the live-load envelope g<sub>Δ</sub>Δ<sub>LL</sub> (`AL.env.defl[].ll` × `AL.df.gD`, zero at the supports) and their sum (display), with the live-load limit L/n of each span (`AC.defl[].allow`).
- Report: the figures in Bending, Shear, Bearing (NDS) and in the AASHTO checks' Flexure, Shear, Bearing and Deflection subsections, numbered, with "see §" links. The NDS Report's deflection image (from the same Plotly plot) now shows the limit lines.
- SVG text labels: the label helper now sets every subscript / superscript of a label (was the first only).

### TBGX3-b. Code (anchors)
- TBGX block: `nice`, `chart`, `steps`, `split`, `stepSeries`, `demCap`, `ratioAlong`, `bracing`, `bearing`, `deflShape`; pickers `ndsMoment`, `ndsShear`, `aasMoment`, `aasShear`, `ndsBracing`, `aasBracing`, `ndsBearing`, `aasBearing`, `aasDefl`, `ndsDeflLimits`; `lab` rewritten (all sub/superscripts).
- Placements: `buildBend` (bDemand, bCL), `buildShear` (sCap), `buildBear` (brCalc), `figD` (limit traces), `buildAasFlex`, `buildAasShr`, `buildAasBrg`, `buildAasDefl`; Report: `tbrModel` Bending, Shear, Bearing subs; `tbrAasChecksSec` Flexure, Shear, Bearing, Deflection subs.
- Tests: `tests/engine/timber-graphics.test.mjs` +5 tests (11 in all).

### TBGX3-c. §4 / §5
- §4: none — engine unchanged. Shown as display only (captions say so): F′<sub>b</sub>S/12, (2/3)F′<sub>v</sub>A, F′<sub>c⊥</sub>bl<sub>b</sub> (the checks' stress limits restated as moment / shear / force), the ratios along the member (|M|/capacity, M<sub>u</sub>/M<sub>r</sub>) and the AASHTO Δ<sub>DL</sub> + Δ<sub>LL</sub> curve. The checks and their ratios are unchanged; the tests pin that the largest ratio along the member equals the check's ratio.
- §5: none.
- **Check case:** NDS two spans of 12 ft (2x10 DF-L No. 2, D + L, top edge braced at 4 ft): F′<sub>b</sub>S/12 = 1878.95 ft-lb (+M) and −1077.91 ft-lb (−M, bottom edge at supports only, C<sub>L</sub> = 0.531); the largest |M|/capacity 1.2793 at the middle support = r<sub>b</sub> = 1.2793; bracing labels: top l<sub>u</sub> 48.0, l<sub>e</sub> 98.9 in., C<sub>L</sub> 0.926; bottom l<sub>u</sub> 144.0, l<sub>e</sub> 265.0 in., C<sub>L</sub> 0.531.

### TBGX3-d. How verified
- `node tests/check-syntax.mjs`: all pass. `node tests/timber-nds-parity.mjs`: 15,816 comparisons, **0 differences**. `node tests/engine/run.mjs timber report steps`: 13 files, 127 passed (`timber-graphics.test.mjs` +5: the NDS allowable-moment segments = F′<sub>b</sub>S/12 of each span and sign, largest |M|/capacity = r<sub>b</sub>; (2/3)F′<sub>v</sub>A and the design-shear dot, V/capacity = r<sub>v1</sub>; AASHTO M<sub>r</sub> segments = the Strength I items, largest M<sub>u</sub>/M<sub>r</sub> = the governing Strength I ratio, V<sub>r</sub>, V<sub>u</sub> dots = `AC.shear`; bracing l<sub>u</sub>, l<sub>e</sub>, C<sub>L</sub> = `R.stab` / `bend[i]` and the AASHTO items; bearing l<sub>b</sub>, C<sub>b</sub>, R, capacity and ratio = `gov.cb` (`r_cB`) / `govBear`; NDS deflection limits = `perSpan`, AASHTO largest Δ<sub>LL</sub> drawn = `AD.defl`, limits = `AC.defl[].allow`).
- Output and Report text, origin/main vs branch (cards without the figures, numbered Report figures left out): 6 NDS + 13 AASHTO cases, 1,066 comparisons, **0 differences**, 0 console errors.
- Smokes (one browser at a time): `timber-input-tabs`, `timber-aashto` (318 comparisons, 0 differences; the smoke now also leaves the Plotly plots out of the tab-text comparison, since the deflection plot's legend gains the limit entries), `timber-aashto-t2`, `timber-aashto-t3` PASS; `project-library`, `home-projects` (`--tool timber`) ALL PASS; `decimal-entry --tool timber`: 15 fields, 0 lose a keystroke.
- 390 px: scrollWidth 390; screenshots: gfx-moment-nds-2span-desktop, gfx-bracing-nds-390, gfx-shear-nds-390, gfx-bearing-nds-desktop, gfx-defl-nds-desktop, gfx-moment-aas-desktop, gfx-bracing-aas-desktop, gfx-shear-aas-390, gfx-bearing-aas-390, gfx-defl-aas-desktop, gfx-report-nds-moment.
- **Other copies:** none.

### TBGX3-e. Decisions (pending engineer review)
- Line charts drawn as inline SVG (printable, the same in the Report) rather than new Plotly plots; the NDS deflection plot (already Plotly) gains the limit lines.
- NDS shear chart: the notched-end check is not drawn (its own card); NDS bearing detail: the beam at its governing support (supporting members and point loads on their own card).
- Brace points at the spacing l<sub>u</sub> from each support are illustrative (the tool takes l<sub>u</sub>, not brace locations).
- AASHTO Δ<sub>DL</sub> + Δ<sub>LL</sub>: the sum of the dead-load deflection and the live-load envelope (display; Art. 2.5.2.6.2 limits the live load only).

## 2026-11-24 — PR: claude/shared-steps-ratio (PR #1706: https://github.com/mlococo88/All-Structural/pull/1706) (SSR) — worked-step topic chips: the slenderness ratio R_B marked as not a demand / capacity ratio (`ratio: false`; display only)
- **Where:** the bending steps (`tbrS`), anchor `note: it.rbNG ? 'R_B > 50: not permitted — NG.' : 'R_B ≤ 50.', ok: !it.rbNG }`.
- **Before / After:** `…, ok: !it.rbNG }` → `…, ratio: false, ok: !it.rbNG }`.
- **Display change:** none on the built-in project (its bending topic is governed by the bending ratio). Where R_B governs a topic (e.g. R_B = 12.4 ≤ 50 with no other ratio), its chip was a red `12.4`; now `OK`.
- **Check case:** R_B = 12.40 ≤ 50 (ok): before chip `12.400` red where governing, after `OK`.
- **Problem:** `shared/steps.js` group() read every unitless test step with an ok flag as a D/C ratio for its topic's status chip (PR #1692). SSR changes the shared rule (fixlog/shared-steps.md) and these steps say so themselves, so that a slenderness ratio is not shown as a D/C.
- **Governing provision:** none (display only; no value, ok flag, verdict, saved key or saved-data format change).
- **How verified:** main vs this branch, the tool opened headless with every tab clicked and every topic's chip / class / one-line result recorded (PR description: audit table); `node tests/engine/run.mjs`.
- **Other copies:** none.

## 2026-12-13 — PR: claude/a1213-popout-b2 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/Timber Beam Check.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>Timber Beam Check — NDS 2018 (ASD / LRFD)</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `if (TBPL) TBPL.h.reset();   /* PLIB: the history starts at the opened project */` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if (window.SharedPopout) { SharedPopout.tabs({ bar: '#tabBar', tab: 'button[id^="tab_"]', key: b => b.id.slice(4) });
         SharedPopout.init({ tool: 'Timber Beam Check', keys: [LS_AUTO], hide: '#inputPanel,#hdrActs', banner: { before: $('main') }, scroll: '#outputPanel' }); }
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel and the header actions (#inputPanel, #hdrActs) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave tbc_autosave_v1 changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/timber-popout.mjs`: an arrow after every output tab; the Bending window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-22 — PCLN: pending-log clean-up   [docs only; no tool code, result or saved data changes]
- **Why:** notes closed on 2026-12-13 had come back into `pending/Timber Beam Check.md` when a merge script kept both sides of the pending-log conflicts. Each was checked against the code and this log, and the ones that are done were deleted. Details that were only in the deleted notes are kept here.
- **Closed:** verification against published worked examples (X-4, engineer 2026-12-13), output pop-out windows (OPOP, #2061).
- **Sources looked for on 2026-12-08 and not reachable (nothing pinned; for a later comparison):** Dlubal knowledge base article 001587, "Timber Beam Design as per the 2018 NDS Standard" (inputs, every adjustment factor, C_L, F_b′, f_b, ratio); the AWC 2018 Manual / Structural Wood Design Examples (a glulam example); Breyer, Design of Wood Structures, problems 6.9 / 6.10; university lecture notes on wood beam design (umich.edu). To pin one: `tests/engine/timber-published.test.mjs` through `tbc-source.mjs` (`tbcRun`).

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `Timber Beam Check.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({ tool: 'Timber Beam Check', keys: [LS_AUTO], hide: '#inputPanel,#hdrActs', banner: { before: $('main') }, scroll: '#outputPanel' }); }
     ```
- **After:**
     ```
     SharedPopout.init({ tool: 'Timber Beam Check', keys: [LS_AUTO], hide: '#hdr,#govStrip,#tbcDashCol,#inputPanel', banner: { before: $('main') }, scroll: '#outputPanel' }); }
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (#hdr), the governing strip (#govStrip), the check summary column (#tbcDashCol). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/timber-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
