/* apps/pile-designer/ui/fields.js — input fields, status marks, the documentation window. */
/* ============================================================
   UI primitives
============================================================ */
function StatusPill({
  pass,
  label
}) {
  return /*#__PURE__*/React.createElement("span", {
    className: "pd-pill " + (pass ? "is-ok " : "is-ng ") + "font-mono-tech text-[11px] font-bold px-2 py-0.5 rounded-sm tracking-wider " + (pass ? "text-white" : "text-white"),
    style: {
      background: pass ? "var(--ok)" : "var(--no)"
    }
  }, label || (pass ? "OK" : "NG"));
}
/* DECE (2026-11-11): a number input that keeps the text being typed. Every keystroke still calls the field's own onChange
   (the same value stored as before), but the field shows what was typed while it has the focus: a re-render no longer writes the
   stored number back over a partial entry ("-" is read as empty and was stored as NaN or 0, which wiped the minus sign; a derived
   or clamped value replaced "0.7" or "0"). The stored value is shown again on leaving the field, or at once if it is changed
   from elsewhere while the field has the focus. Used for every React number input of this tool. */
const PdNumIn = React.forwardRef(function PdNumIn(props, ref) {
  const [draft, setDraft] = React.useState(null);   // { t: the field's text after the last keystroke, v: the value prop then }
  let value = props.value;
  if (draft !== null && value !== undefined) {
    if (!("v" in draft)) draft.v = value;
    if (Object.is(draft.v, value)) value = draft.t;
  }
  // PDSB: a stored value with many digits (a load worked elsewhere, 8.207381501496753) is shown with 7 significant digits; the stored value is
  // not changed (nothing is sent to onChange) and is the tooltip
  let full = null;
  if (typeof value === "number" && isFinite(value) && !Number.isInteger(value) && +value.toPrecision(7) !== value) { full = value; value = +value.toPrecision(7); }
  // PDNB: props.ck = the input key (or soilLayers.<i>.<key>) of a checked field; marked while it is in the input-error list
  const ng = pdNegAt(React.useContext(PdNegCtx), props.ck), p = Object.assign({}, props);
  delete p.ck;
  if (full !== null && !p.title) p.title = "Stored value: " + full;
  if (ng) Object.assign(p, { "aria-invalid": "true", "data-pdneg": props.ck, title: pdNegMsg(ng), className: (props.className || "") + " pd-neg-bad",
    style: Object.assign({}, props.style, { borderColor: "#b23b3b", background: "rgba(178,59,59,0.08)" }) });
  return React.createElement("input", Object.assign(p, {
    ref: ref,
    value: value,
    onChange: e => { setDraft({ t: e.target.value }); if (props.onChange) props.onChange(e); },
    onBlur: e => { setDraft(null); if (props.onBlur) props.onBlur(e); }
  }));
});
function Field({
  label,
  sub,
  value,
  onChange,
  unit,
  step = "any",
  disabled,
  bx,
  ck
}) {
  // F54 (O13): a blank or invalid number is stored as NaN -> say so at the field (display only)
  const bad = !disabled && typeof value === "number" && isNaN(value);
  const ng = pdNegAt(React.useContext(PdNegCtx), ck);   // PDNB: input error (negative / zero), the rule is printed under the field
  // ABPX: bx = [I, key]: marked while the input still holds the value set from the foundationLoads hand-off
  const mk = bx && window.PileFoundationXfer ? PileFoundationXfer.mkCls(bx[0], bx[1]) : "";
  // PDLY: label, unit, small text and input are placed by CSS (.pd-f): label left, input right in the input panel; stacked in a dialog
  return /*#__PURE__*/React.createElement("label", {
    className: "pd-f"
  }, /*#__PURE__*/React.createElement("span", {
    className: "pd-f-l"
  }, label), unit && /*#__PURE__*/React.createElement("span", {
    className: "pd-f-u"
  }, unit), sub && /*#__PURE__*/React.createElement("span", {
    className: "pd-f-s"
  }, sub), /*#__PURE__*/React.createElement(PdNumIn, {
    type: "number",
    step: step,
    value: value,
    disabled: disabled,
    onChange: e => onChange(parseFloat(e.target.value)),
    ck: ck,
    "aria-invalid": bad ? "true" : undefined,
    style: bad ? { borderColor: "#b23b3b" } : undefined,
    title: mk ? PileFoundationXfer.mkTip(bx[0], bx[1]) : undefined,
    className: "pd-f-i bg-white border rounded-sm outline-none transition " + (disabled ? "opacity-50 border-slate-200 " : "border-slate-300 focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]") + mk
  }), bad && !ng && /*#__PURE__*/React.createElement("div", { className: "pd-fld-bad pd-f-m" }, "enter a value"),
    ng && /*#__PURE__*/React.createElement("div", { className: "pd-fld-bad pd-neg-msg pd-f-m" }, ng.rule === "blank" ? "\u26a0 Enter a value; results withheld" : "\u26a0 Input error: " + pdNegRuleTxt(ng.rule) + "; results withheld"));
}
function TextField({
  label,
  value,
  onChange
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: "block"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] text-[var(--blueprint)] font-medium leading-tight"
  }, label), /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: value,
    onChange: e => onChange(e.target.value),
    className: "mt-1 w-full font-mono-tech text-[12px] px-2 py-1.5 bg-white border border-slate-300 rounded-sm outline-none transition focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
  }));
}
/* UI: one title-block field in the header band (GirderDetail look). Same
   onChange contract as TextField; the value is the same input key. */
/* PDHD (2026-11-05): the header's "Project:" link opens the Project rail tab and focuses Project in the Title block. */
function pdGoTitleBlock(setRailTab) {
  setRailTab("project");
  setTimeout(() => {
    const blk = document.getElementById("pdPrjBlock"), i = blk && blk.querySelector(".pd-projGrid input");
    if (!i) return;
    const rail = pdPanelOf(blk);   // PDLY
    if (rail) rail.scrollTop = 0;
    else window.scrollTo(0, blk.getBoundingClientRect().top + window.scrollY - 70);
    i.focus({ preventScroll: true });
  }, 60);
}
function HdrField({
  label,
  value,
  onChange,
  wide,
  placeholder
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: "pd-fld" + (wide ? " pd-fld-wide" : "")
  }, /*#__PURE__*/React.createElement("span", null, label), /*#__PURE__*/React.createElement("input", {
    type: "text",
    value: value,
    placeholder: placeholder || label,
    onChange: e => onChange(e.target.value)
  }));
}
function Toggle({
  label,
  sub,
  on,
  onChange
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: () => onChange(!on),
    className: "flex items-center gap-2 text-left w-full py-1"
  }, /*#__PURE__*/React.createElement("span", {
    className: "relative w-9 h-5 rounded-full transition shrink-0 " + (on ? "bg-[var(--accent)]" : "bg-slate-300")
  }, /*#__PURE__*/React.createElement("span", {
    className: "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all " + (on ? "left-[18px]" : "left-0.5")
  })), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium block leading-tight"
  }, label), sub && /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] text-slate-400 leading-tight"
  }, sub)));
}

/* ============================================================
   Documentation / methodology modal
============================================================ */
function DocSection({
  title,
  code,
  children
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "mb-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-baseline gap-2 mb-2 pb-1 border-b border-slate-200"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "font-disp text-[15px] font-semibold text-[var(--blueprint)]"
  }, title), code && /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] font-mono-tech text-slate-400"
  }, code)), /*#__PURE__*/React.createElement("div", {
    className: "text-[13px] text-slate-700 leading-relaxed space-y-2"
  }, children));
}
function PhiInfoModal({ open, onClose, focusKey, I, set }) {
  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const entries = Object.values(PHI_INFO);
  return /*#__PURE__*/React.createElement("div", { className: "fixed inset-0 z-50 flex items-stretch md:items-center justify-center p-0 md:p-6", style: { background: "rgba(8,18,28,0.55)" }, onClick: onClose },
    /*#__PURE__*/React.createElement("div", { className: "bg-[var(--paper)] w-full md:max-w-3xl md:max-h-[90vh] md:rounded-lg shadow-2xl flex flex-col overflow-hidden", onClick: e => e.stopPropagation() },
      /*#__PURE__*/React.createElement("div", { className: "blueprint-grid text-white px-6 py-3 flex items-center justify-between shrink-0" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[10px] tracking-[0.2em] text-[#9fc0d8] uppercase" }, "Resistance Factors"),
          /*#__PURE__*/React.createElement("h2", { className: "text-[16px] font-semibold" }, "AASHTO φ — definitions & options")),
        /*#__PURE__*/React.createElement("button", { onClick: onClose, className: "text-white/70 hover:text-white text-[20px] leading-none" }, "\u00d7")),
      /*#__PURE__*/React.createElement("div", { className: "flex-1 overflow-auto p-5" },
        /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mb-3" }, "Each resistance factor φ multiplies a nominal resistance to give the factored (design) resistance. Below: what each φ applies to, the AASHTO article, and the options AASHTO provides with what they mean. Options marked ", /*#__PURE__*/React.createElement("span", { style: { color: "#b23b3b", fontWeight: 700 } }, "⚠"), " were not confirmed in reference search — verify against your controlling edition. Click a value to load it into the field."),
        entries.map(e => /*#__PURE__*/React.createElement("div", { key: e.key, id: "phiinfo-" + e.key,
          className: "rounded-sm border p-2.5 mb-2.5",
          style: focusKey === e.key ? { borderColor: "var(--blueprint2)", background: "rgba(61,106,148,0.05)" } : { borderColor: "#e2e8f0" } },
          /*#__PURE__*/React.createElement("div", { className: "flex items-baseline justify-between gap-2 mb-0.5" },
            /*#__PURE__*/React.createElement("span", { className: "text-[12px] font-semibold", style: { color: "#14304a" } }, e.sym, " \u00b7 ", e.title),
            /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[10px] text-slate-500" }, "current: ", fmt(I[e.key], 2))),
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-400 mb-1" }, e.art),
          /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 leading-snug mb-1.5" }, e.what),
          /*#__PURE__*/React.createElement("div", { className: "space-y-1" },
            e.options.map((o, i) => /*#__PURE__*/React.createElement("div", { key: i, className: "flex items-start gap-2 text-[9.5px]" },
              /*#__PURE__*/React.createElement("button", { onClick: () => set(e.key, parseFloat(o.v)),
                className: "font-mono-tech text-[10px] px-1.5 py-0.5 rounded-sm border shrink-0 hover:bg-slate-50",
                style: { borderColor: o.cited ? "#2f6f3e" : "#c9622e", color: o.cited ? "#256436" : "#8a4515" } }, o.v),
              /*#__PURE__*/React.createElement("div", null,
                /*#__PURE__*/React.createElement("span", { className: "font-medium", style: { color: "#334" } }, o.who, o.cited ? "" : /*#__PURE__*/React.createElement("span", { style: { color: "#b23b3b", fontWeight: 700 } }, "  \u26a0")),
                /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, " \u2014 ", o.mean)))))))))); 
}

function DocsModal({
  open,
  onClose
}) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "fixed inset-0 z-50 flex items-stretch md:items-center justify-center p-0 md:p-6",
    style: {
      background: "rgba(8,18,28,0.55)"
    },
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", {
    className: "bg-[var(--paper)] w-full md:max-w-4xl md:max-h-[88vh] md:rounded-lg shadow-2xl flex flex-col overflow-hidden",
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    className: "blueprint-grid text-white px-6 py-4 flex items-center justify-between shrink-0"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[10px] tracking-[0.2em] text-[#9fc0d8] uppercase"
  }, "Methodology & Code Path"), /*#__PURE__*/React.createElement("h2", {
    className: "font-disp text-xl font-bold"
  }, "How this tool checks a micropile")), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    className: "font-mono-tech text-[12px] px-3 py-1.5 rounded-sm bg-white/10 hover:bg-white/20 transition"
  }, "✕ Close")), /*#__PURE__*/React.createElement("div", {
    className: "overflow-y-auto px-6 py-5 paper-grid"
  }, /*#__PURE__*/React.createElement(DocSection, {
    title: "Purpose & basis"
  }, /*#__PURE__*/React.createElement("p", null, "This tool performs the strength- and service-limit-state design checks for a cased, gravity-grouted drilled micropile under ", /*#__PURE__*/React.createElement("b", null, "AASHTO LRFD Bridge Design Specifications"), " with micropile-specific provisions from ", /*#__PURE__*/React.createElement("b", null, "FHWA NHI-05-039"), ". Every check shows its governing equation and AASHTO article so the work can be independently verified and sealed. It is a design aid, not a substitute for engineering judgment — results must be reviewed by a licensed PE."), /*#__PURE__*/React.createElement("p", null, "Inputs flow one direction: the left rail sets loads, materials, geometry, and resistance factors; the calculation engine recomputes every module on each change; and each module renders its derivation and a pass/fail check. Nothing is hidden — the same numbers that drive the OK/NG flags are the ones shown.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "01 · Geotechnical bond",
    code: "AASHTO 10.9.3.5 · Table C10.9.3.5.2-1"
  }, /*#__PURE__*/React.createElement("p", null, "The grout-to-ground bond is the geotechnical capacity. Nominal resistance is the bond stress β times the drill-hole circumference times the bond length: ", /*#__PURE__*/React.createElement("i", null, "Pn = dₕ·π·β·Lb"), ". The required bond length is back-solved from the factored demand and the geotechnical resistance factor φ (0.70 when a load test is specified, per Table 10.5.5.2.5-1). The bond value β comes from the soil/rock row of Table C10.9.3.5.2-1 and ", /*#__PURE__*/React.createElement("b", null, "must be confirmed by load testing"), " — the tool labels it grout-to-ground because the value is keyed to the bearing stratum, not necessarily rock.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "02 · Lateral analysis",
    code: "p-y finite-difference solver"
  }, /*#__PURE__*/React.createElement("p", null, "Two paths. You can enter a maximum moment directly from an external LPILE run, or use the built-in solver. The solver is a real ", /*#__PURE__*/React.createElement("b", null, "finite-difference beam on an elastic foundation"), ": the embedded pile is discretized on Winkler springs with a linear subgrade modulus (Es = nh·z for sand, constant kh for clay), and EI·y⁗ + k(z)·y = 0 is solved with mudline boundary conditions (shear V₀ = P, moment M₀ = P·e from the free length) and an unrestrained toe (no applied tip shear or moment restraint — the toe is still bedded on soil springs)."), /*#__PURE__*/React.createElement("p", null, "From the resulting moment profile, the tool reports the true maximum moment and locates the ", /*#__PURE__*/React.createElement("b", null, "depth to fixity as the first zero crossing of the moment below the maximum moment (on a free-head pile with no head moment, the 2nd zero of the moment diagram, counting M = 0 at the head)"), " — the depth that reproduces the correct above-grade moment in an equivalent fixed-base model. A noise guard ignores crossings whose preceding moment lobe is under 2% of Mmax so numerical tail-ringing isn't mistaken for a real reversal. This is a REFERENCE figure only \u2014 it is a moment-diagram measure and is NOT used in the buckling check, which requires a stiffness equivalence (Davisson / deflection-matched / nonlinear P-crit) and yields a much shorter fixity depth. The model is linear, so the fixity depth is load-independent — appropriate for a stiffness/fixity basis, but it should be checked against a nonlinear p-y run before sealing."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("b", null, "Nonlinear p-y convergence."), " The built-in nonlinear p-y solve applies the loads in 8 equal steps (secant iteration, up to 200 iterations per step). The first attempt is used only if (a) every step converged and (c) it is on the stable loading branch (the head deflection keeps the direction of the first step and never decreases while the load rises). If it fails either, the solve retries once with 16 steps, up to 400 iterations and under-relaxation 0.55; the retried solution is used only if (a) every step converged, (b) the equilibrium closure is within " + PY_RETRY_CLOSURE_PCT + " % for both ΣF and ΣM (the soil reaction the solver applied, Eₛ·y, integrated along the pile against the head loads; ΣF relative to the applied lateral load, but not less than 1 % of the total soil reaction ∫|p|dz, so a moment-only head load is measured sensibly), and (c) it is on the stable loading branch. If the retry also fails, the result is “did not converge — the pile is likely unstable (buckling / P-Δ) at this load”: there is no valid lateral demand, so flexure, combined loading, casing extension, uncased flexure and combined-loading stability are NG. Past the instability load the solver can settle on a post-critical equilibrium (head deflection reversed, tens of inches) whose closure is still excellent, which is why the branch test is needed. “Run all cases” solves each case with exactly the same solve (node count, load steps, retry and acceptance test), so for the active case the envelope equals Module 02. Large head deflection: when |y\u2080| exceeds the factor × D set in the Bond / p-y input tab (p-y / lateral for an H-pile; default 0.25 D; 0 = off), Module 02, the Lateral graphs, the Summary of checks, the case envelope and the report show an amber warning. It is a warning only (no check becomes NG); it applies to every p-y result, first attempt or retry.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "03 · Structural axial",
    code: "AASHTO 10.9.3.10.2"
  }, /*#__PURE__*/React.createElement("p", null, "Non-composite axial capacity, computed for both the cased length (casing + grout + bar, Eq. 10.9.3.10.2a-2) and the uncased length (grout + bar only, Eq. 10.9.3.10.2b-2). The uncased section typically governs because it has no casing contribution. The casing wall is reduced by a sacrificial corrosion allowance.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "04 · Casing flexure",
    code: "AASHTO 6.12.2.2.3"
  }, /*#__PURE__*/React.createElement("p", null, "The casing is checked as a round HSS in flexure at the joints (conservatively, the weakest section). The tool evaluates the D/t slenderness against the yield and local-buckling limits and takes the controlling nominal moment — yielding (Fy·Z) for compact sections, or the local-buckling expression for noncompact.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "05 · Combined loading — two parallel tracks"
  }, /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("b", null, "05 Casing-only (non-composite), AASHTO 6.9.2.2.1."), " The default. Treats the casing alone as a steel beam-column — grout and bar are conservatively ignored — and combines axial and flexure with the linear interaction equations. Simple and conservative; it always applies and is the correct fallback when a section doesn't qualify as composite."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("b", null, "05b CFST composite (alternate), AASHTO 6.9.6."), " Optional. Treats the grout-filled casing as a Concrete-Filled Steel Tube. It computes the composite plastic axial Po, the effective composite stiffness EIeff (with the C′ factor), composite buckling, and a full ", /*#__PURE__*/React.createElement("b", null, "plastic-stress material-based interaction curve"), " (C6.12.2.3.3) reduced to the nominal stability-based curve through points A′-A″-D-B (6.9.6.3.4). This credits the confined concrete core and generally yields more combined capacity."), /*#__PURE__*/React.createElement("p", {
    className: "px-3 py-2 rounded-sm",
    style: {
      background: "rgba(201,98,46,0.08)",
      borderLeft: "3px solid var(--accent)"
    }
  }, /*#__PURE__*/React.createElement("b", null, "The CFST track is gated."), " Article 6.9.6.2 imposes applicability limits — D/t ≤ 0.15·E/Fy and a concrete strength floor f′c ≥ max(3 ksi, 0.075·Fy). If the section fails either, the composite equations are outside their validated range and the tool marks the section ", /*#__PURE__*/React.createElement("i", null, "does not qualify"), ": the CFST numbers are shown for reference only and the casing-only check governs. This is deliberate — it turns a limit a checker would catch by hand into an automatic gate.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "06 · Pile head bearing",
    code: "AASHTO 5.6.5"
  }, /*#__PURE__*/React.createElement("p", null, "Concrete bearing of the pile head against the cap, with the confinement modifier m from the spread-area ratio √(A₂/A₁) capped at 2.0. Cap geometry (edge distance, embedment, thickness, reinforcement cover) drives the spread area.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "07 · Punching shear",
    code: "AASHTO 5.12.8.6.3"
  }, /*#__PURE__*/React.createElement("p", null, "Two-way (punching) shear at the pile head through the cap, on the critical perimeter b₀ at the effective shear depth dv. If the factored resistance exceeds the demand, no bearing plate is required for compression load transfer.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "08 · Load test bars",
    code: "FHWA Micropile Manual"
  }, /*#__PURE__*/React.createElement("p", null, "Verification and proof test bars are sized so their allowable tension (0.8·Ab·Fyb) exceeds the load each must carry — the nominal geotechnical resistance for the verification bar, the factored design load for the proof bar. Tests are run in tension to verify the grout-to-ground bond, which is acceptable for compression piles because tension is generally the conservative direction for bond.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "09 · Tension / uplift",
    code: "AASHTO 10.5.5.2.5 · demand-driven"
  }, /*#__PURE__*/React.createElement("p", null, "Checked only when a net factored uplift Tu is entered (AASHTO treats uplift as demand-driven — there is no blanket minimum uplift requirement). Geotechnical uplift uses the same bond as compression but with the lower uplift resistance factor; structural tension checks the bar and casing net section. There is intentionally no \"10% of compression\" floor — that figure traces to building-code connection-integrity provisions, not AASHTO.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "10 · Buckling — unsupported length",
    code: "AASHTO 6.9.4"
  }, /*#__PURE__*/React.createElement("p", null, "Off by default, because a fully embedded pile in competent soil is continuously braced and does not buckle. Enable it when part of the pile is genuinely unsupported — an above-grade stickup, a scour zone, a void, or a soft/liquefiable layer. The effective column length runs from the top of the unsupported span ", /*#__PURE__*/React.createElement("i", null, "down to the depth of fixity"), " (not to grade — the near-surface soil is too soft to anchor the column there). The fixity depth can be pulled directly from the Module 02 solver, with manual override for scour. The result shows how an unsupported span can sharply reduce capacity relative to the continuously-braced assumption.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "Resistance factors & load basis"
  }, /*#__PURE__*/React.createElement("p", null, "All φ factors are exposed as inputs so they can be matched to the governing limit state and owner criteria. Loads (STL, SVL, lateral) are entered as final factored/service demands — the tool does not apply load combinations; that's done upstream. Bond β and the resistance factors carry the design's conservatism, so getting them right matters more in the CFST track, which credits more of the section.")), /*#__PURE__*/React.createElement(DocSection, {
    title: "Key assumptions & limitations"
  }, /*#__PURE__*/React.createElement("p", null, "The lateral solver uses a linear subgrade model (load-independent fixity). The CFST interaction points are found by numerically inverting the plastic-stress equations (small tolerance differences from hand iteration are expected). Casing-only flexure and buckling neglect the grout/bar conservatively. Depth-to-fixity is a simplification of the true soil-structure interaction. None of these replace a project-specific p-y analysis, and all results require independent verification and a PE seal before use.")), /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] text-slate-400 font-mono-tech mt-4 pt-3 border-t border-slate-200"
  }, "References: AASHTO LRFD Bridge Design Specifications (10th Ed., 2024) · FHWA NHI-05-039 Micropile Design and Construction Reference Manual · FHWA-SA-97-070. Design aid only — verify and seal independently."))));
}
function CheckRow({
  tex,
  result,
  pass,
  note,
  advisory = false
}) {
  // advisory rows: an informational range check that does NOT count toward the
  // module/overall status -- amber "Advisory" when outside the range.
  const adv = advisory && !pass;
  return /*#__PURE__*/React.createElement("div", {
    className: "check-row " + (adv ? "is-adv " : pass ? "is-ok " : "is-ng ") + "flex items-center justify-between gap-4 py-2.5 px-3 rounded-sm fade-in",
    style: {
      background: adv ? "rgba(183,121,31,0.09)" : pass ? "rgba(47,125,79,0.07)" : "rgba(178,59,59,0.07)",
      borderLeft: `3px solid ${adv ? "var(--warn, #b7791f)" : pass ? "var(--ok)" : "var(--no)"}`
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "check-row-eq min-w-0 overflow-x-auto seg text-[15px]"
  }, /*#__PURE__*/React.createElement(Tex, {
    tex: tex
  }), note && /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] text-slate-500 mt-1"
  }, note)), adv
    ? /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[11px] font-semibold px-2 py-0.5 rounded-sm shrink-0", style: { color: "#7a4d15", background: "rgba(183,121,31,0.16)" } }, "Advisory")
    : /*#__PURE__*/React.createElement(StatusPill, {
    pass: pass
  }));
}

