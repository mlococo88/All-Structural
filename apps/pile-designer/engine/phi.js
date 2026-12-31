/* apps/pile-designer/engine/phi.js — moment zero crossings and the depth-to-fixity wording; resistance factor presets and their sources. */
/* ============================================================
   CALC ENGINE  — mirrors GeoEngineers reference (Derby-Shelton)
   All structural references AASHTO LRFD BDS 10th Ed (2024),
   micropile provisions FHWA NHI-05-039.
============================================================ */
/* ------------------------------------------------------------
   Moment zero-crossings of a lateral analysis moment profile.
   SHARED by the legacy linear (Winkler) solver and the nonlinear
   p-y solver so both report the same quantity by the same rule.

   z[] : depths BELOW MUDLINE (any consistent unit; ft in, ft out)
   M[] : bending moment at each z (any consistent unit)

   A crossing is counted only when the lobe PRECEDING it reaches at
   least 2% of |Mmax|, so numerical tail-ringing near the toe (where
   M -> 0 anyway) is not mistaken for a real reversal. The crossing
   depth is linearly interpolated between the bracketing nodes, using
   the ACTUAL z spacing (the p-y solver's grid need not be uniform).

   WHICH crossing is the "depth to fixity"?  The convention is stated as
   "the second zero-crossing of the moment diagram", counting the pile
   head as the first: on a free-head pile M(0) = 0 (or = the applied head
   moment), the moment swells to Mmax, then passes back through zero.
   That RETURN crossing is the fixity depth. Counting raw sign changes in
   the array does NOT reproduce this, for two reasons:
     - the head value is a boundary condition, not a lobe reversal, so it
       may or may not register as a sign change; and
     - a laterally loaded pile's moment diagram is a DECAYING OSCILLATION.
       There can be several further crossings deeper down (the LPILE
       Example 23 static run crosses again at ~29.7 ft), and those tail
       wiggles are second-order, not the fixity depth.
   So the fixity depth is defined here as the FIRST crossing BELOW the
   depth of maximum moment — which is exactly the "second crossing" of
   the textbook picture, robustly identified. `second` returns that.

   It is a MOMENT-DIAGRAM measure and is NOT the correct basis for a
   buckling effective length, which requires a STIFFNESS equivalence
   (Davisson / deflection-matched / nonlinear P-crit — see the buckling
   module). Reported for reference only.
------------------------------------------------------------ */
function momentZeroCrossings(z, M) {
  const n = Math.min(z ? z.length : 0, M ? M.length : 0);
  if (n < 2) return { crossings: [], second: null, zMmax: null };
  let Mabs = 0, iM = 0;
  for (let i = 0; i < n; i++) if (Math.abs(M[i]) > Mabs) { Mabs = Math.abs(M[i]); iM = i; }
  if (!(Mabs > 0)) return { crossings: [], second: null, zMmax: null };
  const crossings = [];
  for (let i = 1; i < n; i++) {
    const a = M[i - 1], b = M[i];
    if (!((a < 0 && b >= 0) || (a > 0 && b <= 0))) continue;
    // amplitude of the lobe preceding this crossing
    let lobe = 0;
    const sgn = Math.sign(a) || Math.sign(M[i - 2] || 0);
    for (let j = i - 1; j >= 0 && (Math.sign(M[j]) === sgn || M[j] === 0); j--) lobe = Math.max(lobe, Math.abs(M[j]));
    if (lobe < 0.02 * Mabs) continue;
    const den = Math.abs(a) + Math.abs(b);
    const t = den > 0 ? Math.abs(a) / den : 0;          // fraction from node i-1 to i
    const zc = z[i - 1] + t * (z[i] - z[i - 1]);        // true spacing, not assumed dz
    crossings.push({ z: zc, belowMmax: i > iM });
  }
  const below = crossings.filter(c => c.belowMmax);
  return {
    crossings: crossings.map(c => c.z),
    second: below.length ? below[0].z : null,   // first reversal BELOW Mmax
    zMmax: z[iM]
  };
}
/* F26 c (display only): wording for the depth to fixity z_fix (pyRes.zFix2). The rule is
   momentZeroCrossings' `second`: the FIRST zero crossing of the moment below the depth of
   the largest below-grade |M| (embedded length only; lobes < 2 % of that moment ignored).
   Which zero of the whole moment diagram that is depends on the head:
     - free head with no head moment (M = 0 at the head, no rotational restraint): the head
       counts as the 1st zero, so z_fix is the (k+1)-th zero, k = its rank among the
       below-grade crossings (normally the 2nd zero);
     - head moment != 0 (fixed head, rotational restraint or an applied head moment): the
       head is not a zero; z_fix is the k-th zero crossing below grade (1st when the
       largest below-grade moment is the head-restraint lobe at grade, 2nd when the next
       lobe down is larger).
   Returns null when there is no z_fix. */
function pyZfixWords(pyRes, I) {
  if (!pyRes || pyRes.zFix2 == null || !isFinite(pyRes.zFix2)) return null;
  const cr = Array.isArray(pyRes.mzCrossings) ? pyRes.mzCrossings : [];
  const k = cr.findIndex(z => Math.abs(z - pyRes.zFix2) < 1e-9) + 1;
  const fixedHead = !!I && I.solverHead === "fixed";
  const krot = !fixedHead && !!I && (I.pyKrot || 0) > 0;
  const mHead = !fixedHead && !!I && Math.abs(I.pyMhead || 0) > 0;
  const headZero = !fixedHead && !krot && !mHead;
  const ord = n => n + ((n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"));
  const ref = pyRes.MmaxAboveGrade ? "the largest below-grade moment" : "M_max";
  const nth = k <= 0 ? null : headZero
    ? "the " + ord(k + 1) + " zero of the moment diagram, counting M = 0 at the free head as the 1st"
    : "the " + ord(k) + " zero crossing below grade (" + (fixedHead ? "fixed head" : krot ? "rotational head restraint" : "applied head moment") + ": the head moment is not zero, so the head does not count)";
  return {
    short: "1st M reversal below " + (pyRes.MmaxAboveGrade ? "peak below-grade M" : "Mmax"),
    long: "first moment reversal (zero crossing) below " + ref + (pyRes.MmaxAboveGrade ? " (M_max is in the stickup; the search runs over the embedded length)" : ""),
    nth
  };
}

// ============================================================
// AASHTO LRFD resistance-factor presets. PDPHI (2026-12-22): every value checked against the 10th Ed. (2024); none changed.
// These SEED editable fields only; they never lock a value or govern a
// result. Confirm them against the project's controlling edition + any
// agency amendment before any sealed use.
// `v` = verification status: 'cited' (found in a published source) or
// 'guess' (reasonable but not confirmed in search — verify first).
// ============================================================
const PHI_PRESETS = {
  // Geotechnical bond (single factor: phiGeo). AASHTO 10.5.5.2.5 / Table 10.5.5.2.5-1.
  geo: {
    label: "Geotechnical bond (φgeo)",
    ref: "AASHTO 10.5.5.2.5 / Table 10.5.5.2.5-1; Extreme per 10.5.5.3.2 (scour), 10.5.5.3.3 (other)",
    options: [
      { name: "Strength — verified by load test", set: { phiGeo: 0.70 }, v: "cited", note: "Load test: the value of Table 10.5.5.2.3-1, not more than 0.70. In potentially creeping or highly plastic soils, weak rock or other marginal ground the factor is 20 % lower (10.5.5.2.5): turn on \"Marginal ground\" below and keep the table value here." },
      { name: "Strength — presumptive bond (no test)", set: { phiGeo: 0.55 }, v: "cited", note: "Presumptive bond values, preliminary design only. In potentially creeping or highly plastic soils, weak rock or other marginal ground the factor is 20 % lower (10.5.5.2.5): turn on \"Marginal ground\" below and keep the table value here." },
      { name: "Extreme event", set: { phiGeo: 1.00 }, v: "cited", note: "Extreme limit state, geotechnical axial compression: 1.0 (10.5.5.3.2 scour, 10.5.5.3.3 other)." }
    ]
  },
  // Structural steel/composite member factors. Two families: micropile-specific
  // (10.9.3.10) and general steel members (6.5.4.2). Applied together as a set.
  struct: {
    label: "Structural (φcc, φcu, φc, φf, φb, φv)",
    ref: "AASHTO 10.9.3.10.2a/b (micropile axial); 6.5.4.2 (steel members)",
    options: [
      { name: "Micropile structural — Strength", set: { phiCC: 0.75, phiCU: 0.75, phiC: 0.90, phiF: 1.00, phiB: 0.70, phiV: 1.00 },
        v: "cited", note: "φcc/φcu = 0.75: AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2 (verified). φc seeded at 0.90 (6.5.4.2 composite); steel-only axial compression is 0.95 (6.5.4.2, 8th Ed.+). φf=1.00, φv=1.00 (steel) per 6.5.4.2; φv does not apply to cap punching. φb = 0.70, bearing on concrete (5.5.4.2, 5.6.5)." },
      // PDSC (2026-12-24, engineer): steel-only preset at 0.95; before 0.90 (the composite value). The app default (0.80) and the micropile preset (0.90) stay.
      { name: "General steel member (steel only) — 6.5.4.2", set: { phiC: 0.95, phiF: 1.00, phiV: 1.00 },
        v: "cited", note: "Steel only: axial compression φc = 0.95 (6.5.4.2, 8th Ed. and later; 0.90 is the composite value), flexure φf = 1.00, shear φv = 1.00 (6.5.4.2). The column checks of Modules 05 and 10 count the casing steel only." },
      { name: "Extreme event (all → 1.0)", set: { phiCC: 1.00, phiCU: 1.00, phiC: 1.00, phiF: 1.00, phiB: 1.00, phiV: 1.00, phiVpunch: 1.00 },
        v: "cited", note: "Extreme limit state: φ = 1.0 (1.3.2.1; steel 6.5.5; piles 10.5.5.3.3). Uplift is not in this preset: 0.80 or less (10.5.5.3.3). Bolts and concrete columns in Seismic Zones 2 to 4 have their own values (6.5.5, 5.11.3)." }
    ]
  },
  // Tension / uplift factors.
  tension: {
    label: "Tension / uplift (φt, φup)",
    ref: "AASHTO 6.5.4.2 (steel tension); 10.5.5.2.5 (geotechnical uplift)",
    options: [
      { name: "Strength — micropile structural tension", set: { phiT: 0.80 }, v: "cited", note: "Micropile cased and uncased lengths in tension φTC = φTU = 0.80 (AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2; 10.9.3.10.1)." },
      { name: "Geotechnical uplift — tension load test", set: { phiUp: 0.60 }, v: "cited", note: "Table 10.5.5.2.5-1: tension load test → Table 10.5.5.2.3-1 uplift, static load test 0.60 (not more than 0.70) (AASHTO LRFD 10th Ed.)." },
      { name: "Geotechnical uplift — presumptive bond (preliminary)", set: { phiUp: 0.55 }, v: "cited", note: "Table 10.5.5.2.5-1: presumptive bond values 0.55, preliminary design only (AASHTO LRFD 10th Ed.)." }
    ]
  }
};

// Per-factor reference for the resistance-factor info modal. Each entry:
// title, symbol, what it multiplies, the AASHTO article, and the options AASHTO
// gives with what each means. Values flagged 'guess' remain to be verified.
const PHI_INFO = {
  phiGeo: { key: "phiGeo", sym: "φ_geo", title: "Geotechnical bond (grout-to-ground)",
    art: "AASHTO 10.5.5.2.5 / Table 10.5.5.2.5-1; Extreme per 10.5.5.3.2 (scour), 10.5.5.3.3 (other)",
    what: "Applied to the nominal grout-to-ground bond resistance (bond stress × hole perimeter × bond length) to get the factored geotechnical axial capacity.",
    options: [
      { v: "0.70", who: "Strength — verified by load test", mean: "Bond value confirmed by project static load testing; the higher factor reflects reduced uncertainty.", cited: true },
      { v: "0.55", who: "Strength — presumptive (no test)", mean: "Bond taken from presumptive/tabulated values without project load testing; lower factor for the added uncertainty.", cited: true },
      { v: "1.00", who: "Extreme event", mean: "Extreme limit state (e.g. seismic, scour + flood); geotechnical axial compression per 10.5.5.3.2 (scour) and 10.5.5.3.3 (other).", cited: true }
    ] },
  phiCC: { key: "phiCC", sym: "φ_cc", title: "Micropile structural — cased compression",
    art: "AASHTO 10.9.3.10.2a; Table 10.5.5.2.5-2",
    what: "Applied to the nominal compressive resistance of the CASED section (steel casing + grout + bar acting together), governing from the head to the casing tip.",
    options: [
      { v: "0.75", who: "Strength (micropile cased)", mean: "AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2, cased length, compression φCC.", cited: true },
      { v: "1.00", who: "Extreme event", mean: "AASHTO LRFD 10th Ed. 6.5.5: resistance factors 1.0 at the extreme event limit state.", cited: true }
    ] },
  phiCU: { key: "phiCU", sym: "φ_cu", title: "Micropile structural — uncased compression",
    art: "AASHTO 10.9.3.10.2b; Table 10.5.5.2.5-2",
    what: "Applied to the nominal compressive resistance of the UNCASED section (grout + central bar only), governing below the casing tip. Usually the governing structural axial check.",
    options: [
      { v: "0.75", who: "Strength (micropile uncased)", mean: "AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2, uncased length, compression φCU.", cited: true },
      { v: "1.00", who: "Extreme event", mean: "AASHTO LRFD 10th Ed. 6.5.5: resistance factors 1.0 at the extreme event limit state.", cited: true }
    ] },
  phiF: { key: "phiF", sym: "φ_f", title: "Flexure (steel casing)",
    art: "AASHTO 6.5.4.2",
    what: "Applied to the nominal flexural resistance of the steel casing (checked as a round HSS at the casing joints).",
    options: [
      { v: "1.00", who: "Flexure, steel members", mean: "AASHTO 6.5.4.2 resistance factor for flexure of steel members.", cited: true }
    ] },
  phiC: { key: "phiC", sym: "φ_c", title: "Axial compression (steel column / buckling)",
    art: "AASHTO 6.5.4.2",
    what: "Applied to the nominal column compressive resistance in the simplified AASHTO buckling check (Module 10) and combined-loading interaction.",
    options: [
      { v: "0.95", who: "Axial compression, steel-only members", mean: "0.95 (6.5.4.2, 8th Ed.+) for axial compression of steel-only members.", cited: true },
      { v: "0.90", who: "Axial compression, composite members", mean: "AASHTO 6.5.4.2 for axial compression of composite members (the value cited for steel-only before the 8th Ed.).", cited: true },
      { v: "0.80", who: "App current default", mean: "The app currently defaults to 0.80 (conservative). It differs from 6.5.4.2: 0.95 steel-only (8th Ed.+), 0.90 composite — resolve which applies to your basis before sealing.", cited: false }
    ] },
  phiB: { key: "phiB", sym: "φ_b", title: "Bearing (pile head on concrete)",
    art: "AASHTO 5.5.4.2 / 5.6.5",
    what: "Applied to the nominal bearing resistance where the pile head bears on the cap concrete (Module 06).",
    options: [
      { v: "0.70", who: "Bearing on concrete", mean: "AASHTO LRFD 10th Ed. 5.5.4.2, bearing on concrete; nominal resistance by 5.6.5.", cited: true }
    ] },
  phiV: { key: "phiV", sym: "φ_v", title: "Shear (steel members)",
    art: "AASHTO 6.5.4.2",
    what: "Steel-member shear factor. Not used by any check in this tool (the concrete cap punching check uses φv punch); the field is kept so presets and saved projects load unchanged.",
    options: [
      { v: "1.00", who: "Shear, steel members", mean: "AASHTO 6.5.4.2 shear resistance factor for steel members.", cited: true }
    ] },
  phiVpunch: { key: "phiVpunch", sym: "φ_v,punch", title: "Cap punching shear (concrete)",
    art: "AASHTO 5.5.4.2",
    what: "Applied to the nominal two-way (punching) shear resistance of the cap concrete around the pile (Module 07).",
    options: [
      { v: "0.90", who: "Shear, normal-weight concrete", mean: "AASHTO 5.5.4.2 resistance factor for shear in normal-weight concrete.", cited: true },
      { v: "1.00", who: "Extreme event", mean: "AASHTO LRFD 10th Ed. 1.3.2.1: 1.0 at the extreme event limit state.", cited: true }
    ] },
  phiUp: { key: "phiUp", sym: "φ_up", title: "Geotechnical uplift (tension bond)",
    art: "AASHTO LRFD 10th Ed. Table 10.5.5.2.5-1",
    what: "Applied to the nominal grout-to-ground bond resistance in UPLIFT (tension) to get the factored geotechnical uplift capacity.",
    options: [
      { v: "0.60", who: "Uplift — tension load test", mean: "Table 10.5.5.2.5-1 refers to Table 10.5.5.2.3-1 (uplift, static load test 0.60), not more than 0.70.", cited: true },
      { v: "0.55", who: "Uplift — presumptive bond", mean: "Table 10.5.5.2.5-1 presumptive bond values 0.55, for preliminary design only (C10.9.3.5.2).", cited: true },
      { v: "0.80", who: "Extreme event", mean: "10.5.5.3.2: uplift of piles at the extreme event, 0.80 or less.", cited: true }
    ] },
  phiT: { key: "phiT", sym: "φ_t", title: "Tension (steel section)",
    art: "AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2 (10.9.3.10.1)",
    what: "Applied to the nominal tensile resistance of the micropile steel (bar / casing) in the structural tension check, cased and uncased lengths (Eqs. 10.9.3.10.3a-2, 3b-2).",
    options: [
      { v: "0.80", who: "Micropile tension, cased and uncased (φTC = φTU)", mean: "AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2; 10.9.3.10.1 sends micropile structural design to this table.", cited: true }
    ] }
};

