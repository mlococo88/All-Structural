/* apps/pile-designer/ui/soil-layers.js — the soil layer table, soil import, cyclic loading note. */
// ============================================================
// SOIL-LAYER JSON IMPORT  (Claude-assisted boring-log -> soilLayers)
// ------------------------------------------------------------
// Accepts either the wrapped envelope {_format, source, layers:[...]}
// or a bare array of layer rows. Normalizes to the EXACT soilLayers row
// shape the solver reads (see iabLayeredSoilAt / buildPySetup): every
// field is optional in the input and defaulted here to the same values
// the manual layer editor uses, so an incomplete AI response still loads
// something sane rather than crashing. Extra fields (N60, Su, staticType,
// alpha, notes, source) are NOT stripped -- they ride along harmlessly
// and the H-pile static-capacity table reads them directly if present.
// ============================================================
const SOIL_LAYER_TYPES = ["sand", "clay", "stiffclay", "weakrock"];

function normalizeSoilLayersImport(raw) {
  const warnings = [];
  let source = null, arr = null;
  if (Array.isArray(raw)) { arr = raw; }
  else if (raw && Array.isArray(raw.layers)) { arr = raw.layers; source = raw.source || null; }
  else { return { ok: false, msg: "JSON does not contain a \"layers\" array (or is not itself an array)." }; }
  if (arr.length === 0) return { ok: false, msg: "Layer list is empty." };

  const out = arr.map((r0, i) => {
    const r = (r0 && typeof r0 === "object") ? { ...r0 } : {};
    if (!(typeof r.topDepth === "number" && isFinite(r.topDepth))) {
      warnings.push("Layer " + (i + 1) + ": topDepth missing/invalid — defaulted to 0.");
      r.topDepth = 0;
    }
    if (!SOIL_LAYER_TYPES.includes(r.type)) {
      warnings.push("Layer " + (i + 1) + ": type \"" + r.type + "\" not recognized — defaulted to \"sand\".");
      r.type = "sand";
    }
    if (!(typeof r.gamma === "number" && isFinite(r.gamma))) { r.gamma = r.type === "clay" || r.type === "stiffclay" ? 110 : 120; warnings.push("Layer " + (i + 1) + ": γ defaulted to " + r.gamma + " pcf."); }
    if (r.type === "sand") {
      if (!(typeof r.phi === "number" && isFinite(r.phi))) { r.phi = 32; warnings.push("Layer " + (i + 1) + ": φ defaulted to 32°."); }
      if (!(typeof r.k === "number" && isFinite(r.k))) { r.k = kAutoSand(r.phi, r.gamma); warnings.push("Layer " + (i + 1) + ": k defaulted via auto-k (φ, γ)."); }
    } else if (r.type === "clay" || r.type === "stiffclay") {
      if (!(typeof r.su === "number" && isFinite(r.su))) { r.su = 1000; warnings.push("Layer " + (i + 1) + ": su defaulted to 1000 psf — VERIFY, this is a guess."); }
      if (!(typeof r.eps50 === "number" && isFinite(r.eps50))) { r.eps50 = r.type === "stiffclay" ? 0.006 : 0.02; warnings.push("Layer " + (i + 1) + ": ε50 defaulted."); }
    } else if (r.type === "weakrock") {
      if (!(typeof r.qu === "number" && isFinite(r.qu))) { r.qu = 1.0; warnings.push("Layer " + (i + 1) + ": qu defaulted to 1.0 ksi — VERIFY."); }
      if (!(typeof r.Em === "number" && isFinite(r.Em))) { r.Em = 300; warnings.push("Layer " + (i + 1) + ": Em defaulted to 300 ksi — VERIFY."); }
      if (!(typeof r.rqd === "number" && isFinite(r.rqd))) { r.rqd = 50; warnings.push("Layer " + (i + 1) + ": RQD defaulted to 50% — VERIFY."); }
    }
    // Static axial fields (H-pile): leave as-authored if present; only backfill staticType so the
    // H-pile capacity table has something sensible to show even if the AI response omitted section 7.
    if (r.staticType == null) r.staticType = (r.type === "clay" || r.type === "stiffclay") ? "clay" : "sand";
    // su (psf, lateral p-y) vs Su (ksf, axial capacity) is the single easiest mistake for an AI
    // response to make -- they differ by 1000x and the normalizer cannot tell "800" from "0.8" is
    // wrong on its own. Heuristic: Su should be roughly su/1000; if Su is not at least ~50x smaller
    // than su, the au psf value was almost certainly pasted into the ksf field. Flag loudly.
    if (typeof r.su === "number" && typeof r.Su === "number" && r.Su > 0 && r.su > 0 && r.Su > r.su / 50) {
      warnings.push("Layer " + (i + 1) + ": su=" + r.su + " psf and Su=" + r.Su + " ksf are suspiciously close — Su should be roughly su/1000 (undrained strength in KIPS/sf, not lbs/sf). CHECK THIS BEFORE RUNNING THE CALC.");
    }
    // nh/kh are KEPT: the Davisson buckling fixity and the linear (Winkler) solver read them.
    // (They used to be deleted here, which made buckling NaN after an import.) Backfill defaults.
    if (!(typeof r.nh === "number" && isFinite(r.nh) && r.nh > 0)) { r.nh = 60; if (r.type === "sand") warnings.push("Layer " + (i + 1) + ": n_h missing — defaulted to 60 (Davisson fixity / linear solver). VERIFY."); }
    if (!(typeof r.kh === "number" && isFinite(r.kh) && r.kh > 0)) { r.kh = 150; if (r.type !== "sand") warnings.push("Layer " + (i + 1) + ": k_h missing — defaulted to 150 (Davisson fixity / linear solver). VERIFY."); }
    return r;
  }).sort((a, b) => a.topDepth - b.topDepth);

  if (out[0].topDepth !== 0) {
    warnings.push("First layer top was " + fmt(out[0].topDepth, 1) + " ft, not 0 — reset to 0 (layers must start at the pile head).");
    out[0].topDepth = 0;
  }
  for (let i = 1; i < out.length; i++) {
    if (out[i].topDepth <= out[i - 1].topDepth) {
      warnings.push("Layer " + (i + 1) + ": top depth did not increase after sorting — check for a duplicate/typo'd depth.");
    }
  }
  return { ok: true, layers: out, source, warnings, count: out.length,
    depthRange: [out[0].topDepth, out[out.length - 1].topDepth] };
}

// The prompt the user copies and pastes into a (new) Claude conversation along with the boring
// log image/text. Kept as a plain string (no template-literal interpolation) so it can't pick up
// stray ${...} from anywhere. See normalizeSoilLayersImport above for the exact schema this must
// produce -- if the schema here and the normalizer above ever diverge, fix both together.
const SOIL_LAYER_AI_PROMPT =
"You are converting a geotechnical boring log into a soil-layer JSON file for an AASHTO LRFD pile design tool. Read the attached boring log(s) carefully and produce ONE JSON file per instructions below.\n" +
"\n" +
"STEP 1 — Read the log.\n" +
"For each stratum in the \"Generalized Strata Description\" column, note its top depth, description, and every SPT sample within it (blows on sampler per 6 inches, e.g. \"11 14 15 13\").\n" +
"\n" +
"STEP 2 — Compute N60 for each SPT sample.\n" +
"N = sum of blows for the 2nd and 3rd six-inch increments only (the 1st increment is seating/disturbed, ignore the 4th if given). Example: \"11 14 15 13\" -> N = 14+15 = 29.\n" +
"If the log shows refusal (e.g. \"50\" for a partial increment, or \"32 50\" with penetration under 12 in), report it as blows/inches (e.g. \"50/4in\") — do NOT linearly extrapolate to a full 6 in equivalent. Treat as very dense/hard and cap the correlated friction angle around 40-42 deg regardless of the raw number, since spoon refusal in gravelly/tilly soils is often inflated by particle contact, not pure density.\n" +
"If the log does not state hammer type (safety vs. automatic), ASSUME a safety hammer (~60% energy ratio) so N60 ~= N_field, and say so in your summary — this assumption should be verified against the geotechnical report if available.\n" +
"\n" +
"STEP 3 — Assign one governing N60 (or su) per stratum.\n" +
"If a stratum contains multiple samples, use engineering judgment: for LATERAL response the weakest sample usually governs (do not average a soft pocket away). State which sample(s) you used per layer.\n" +
"\n" +
"STEP 4 — Classify each stratum as exactly one of: sand, clay, stiffclay, weakrock.\n" +
"- sand: granular soils, including sand, gravel, and nonplastic (rock-flour) silt.\n" +
"- clay: soft/normally-consolidated clay (Matlock model).\n" +
"- stiffclay: stiff clay, roughly su > 1000-2000 psf (Welch-Reese model).\n" +
"- weakrock: actual rock with core/RQD data (Reese 1997 model).\n" +
"If a stratum's plasticity is ambiguous from the log alone (e.g. a \"SILT\" entry with no plasticity data), say so explicitly in your summary and default to sand with a flagged assumption.\n" +
"\n" +
"STEP 5 — Fill in every field below for every layer. Use the correlations given when the log has no direct measurement or lab data. Do not leave fields blank.\n" +
"\n" +
"  topDepth   ft. First layer MUST be 0 (top of pile / ground surface at the pile head).\n" +
"  type       \"sand\" | \"clay\" | \"stiffclay\" | \"weakrock\"\n" +
"  gamma      pcf. Unit weight. Use MOIST/TOTAL unit weight for soil ABOVE the groundwater\n" +
"             table (from the header's groundwater reading), and EFFECTIVE (buoyant) unit\n" +
"             weight for soil BELOW it (approx: total minus 62.4 pcf, or use typical effective\n" +
"             values: loose sand ~50-58, medium sand ~58-63, dense sand ~63-68, till ~65-73 pcf).\n" +
"             This matters: handing the solver total unit weight below the water table\n" +
"             overstates lateral resistance.\n" +
"\n" +
"  --- sand only ---\n" +
"  phi        degrees. Correlate from N60 (typical): N60<4 -> <28, 4-10 -> 28-30, 10-30 -> 30-36,\n" +
"             30-50 -> 36-41, >50 -> 41-45 (but cap around 40-42 for design even on refusal blows).\n" +
"  k          pci. Lateral subgrade modulus (Reese/API style): loose ~20-25, medium ~60-90,\n" +
"             dense ~125-175, very dense ~200+. If uncertain, it is fine to omit this field —\n" +
"             the tool can auto-derive k from phi and gamma on import.\n" +
"\n" +
"  --- clay / stiffclay only ---\n" +
"  su         PSF (pounds per SQUARE FOOT). Undrained shear strength for the LATERAL p-y curve.\n" +
"             Correlate from N60 if no lab/pocket-pen data: su (psf) ~= 130 x N60 (rough).\n" +
"  eps50      dimensionless strain at 50% strength. Soft clay ~0.01-0.02; stiff clay ~0.005-0.007.\n" +
"\n" +
"  --- weakrock only ---\n" +
"  qu         ksi, unconfined compressive strength.\n" +
"  Em         ksi, rock mass modulus.\n" +
"  rqd        percent, Rock Quality Designation.\n" +
"\n" +
"STEP 6 — ALSO add these fields for H-pile static axial capacity (harmless to include even if the\n" +
"pile type turns out to be a micropile — the tool ignores them in that case):\n" +
"  staticType  \"sand\" | \"silt\" | \"clay\"  (silt changes the AASHTO tip-bearing limit — flag it\n" +
"              separately from sand if the log calls it silt, even though you used \"sand\" p-y above)\n" +
"  N60         same value as above, sand/silt strata\n" +
"  Su          KSF (KIPS per square foot). Clay strata only.\n" +
"\n" +
"  *** WARNING: Su (this field, KSF) is 1000x SMALLER than su (STEP 5, PSF) and is a DIFFERENT\n" +
"  quantity used by a different equation. Su = su / 1000. Do not copy the su number into Su\n" +
"  without dividing by 1000. Double check this before finishing. ***\n" +
"\n" +
"  alpha       adhesion factor, clay strata only, default 0.5 unless the log/report supports otherwise.\n" +
"\n" +
"STEP 7 — Output.\n" +
"First, a short prose summary: boring hole ID, number of layers produced, groundwater depth used,\n" +
"and one line for each judgment call, assumption, or ambiguity (hammer type, plasticity calls,\n" +
"refusal handling, which sample governed a layer, etc). Be specific — this becomes the calc's\n" +
"provenance record.\n" +
"\n" +
"Then, exactly ONE fenced JSON code block as the LAST thing in your response, valid JSON (no\n" +
"comments, no trailing commas, no NaN/Infinity), in exactly this envelope:\n" +
"\n" +
"{\n" +
"  \"_format\": \"micropile-designer-soil-layers\",\n" +
"  \"_version\": 1,\n" +
"  \"source\": {\n" +
"    \"boringHole\": \"B-3\",\n" +
"    \"project\": \"as stated on the log\",\n" +
"    \"groundwaterDepth_ft\": 7,\n" +
"    \"notes\": \"one-line summary of key assumptions\"\n" +
"  },\n" +
"  \"layers\": [\n" +
"    {\n" +
"      \"topDepth\": 0, \"type\": \"sand\", \"gamma\": 120, \"phi\": 30, \"k\": 60,\n" +
"      \"staticType\": \"sand\", \"N60\": 20,\n" +
"      \"notes\": \"Fill; samples S-1/S-2, N=29/25 (medium dense, used lower estimate)\"\n" +
"    }\n" +
"  ]\n" +
"}\n" +
"\n" +
"Do not include \"nh\" or \"kh\" fields — they are not used by this tool's layered soil model.\n" +
"Do not put markdown formatting inside the JSON block itself.\n" +
"\n" +
"[[ PASTE OR ATTACH THE BORING LOG(S) BELOW THIS LINE ]]\n";

function PyLayerTable({ I, set }) {
  const rows = Array.isArray(I.soilLayers) && I.soilLayers.length ? I.soilLayers : [];
  const [importMsg, setImportMsg] = React.useState(null);   // { ok, text, warnings }
  const [copyMsg, setCopyMsg] = React.useState(null);        // "Copied!" | "Copy failed — see console"
  const fileInputRef = React.useRef(null);

  const handleImportFile = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";   // allow re-selecting the same filename after a failed attempt
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      let parsed;
      try { parsed = JSON.parse(ev.target.result); }
      catch (err) { setImportMsg({ ok: false, text: "Could not parse as JSON: " + err.message }); return; }
      const res = normalizeSoilLayersImport(parsed);
      if (!res.ok) { setImportMsg({ ok: false, text: res.msg }); return; }
      set('soilLayers', res.layers);
      set('solverLayered', true);   // layers are inert unless this flag is on — see line ~2043/10074
      // PDA-D5: the import format's SPT field is N60 (the AI prompt computes N60), so the H-pile SPT basis is N60
      const hasN = res.layers.some(l => isFinite(l.N60) && l.N60 > 0);
      if (hasN) set('hpSptBasis', 'N60');
      setImportMsg({
        ok: true,
        text: res.count + " layer" + (res.count > 1 ? "s" : "") + " imported (" +
          fmt(res.depthRange[0], 1) + "–" + fmt(res.depthRange[1], 1) + " ft)" +
          (res.source && res.source.boringHole ? " from " + res.source.boringHole : "") + "." + (hasN ? " SPT values are N60: the H-pile static check applies the overburden correction C_N (AASHTO 10.4.6.2.4)." : ""),
        warnings: res.warnings
      });
    };
    reader.onerror = () => setImportMsg({ ok: false, text: "Could not read the file." });
    reader.readAsText(file);
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SOIL_LAYER_AI_PROMPT);
      setCopyMsg("Copied — paste into a new Claude chat with the boring log.");
    } catch (err) {
      // Clipboard API can be blocked (permissions/http context); fall back to a manual-select textarea.
      try {
        const ta = document.createElement("textarea");
        ta.value = SOIL_LAYER_AI_PROMPT; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand("copy"); document.body.removeChild(ta);
        setCopyMsg("Copied — paste into a new Claude chat with the boring log.");
      } catch (err2) { setCopyMsg("Copy failed — clipboard access blocked by the browser."); }
    }
    setTimeout(() => setCopyMsg(null), 5000);
  };

  const upd = (i, k, v) => {
    const next = rows.map((r0, j) => j === i ? { ...r0, [k]: v } : r0);
    set('soilLayers', next);
  };
  const addRow = () => {
    const last = rows[rows.length - 1] || { topDepth: 0 };
    set('soilLayers', [...rows, { topDepth: (last.topDepth || 0) + 10, type: "sand", nh: 60, kh: 150, gamma: 120, phi: 32, k: 90, su: 1000, eps50: 0.02 }]);
  };
  const delRow = i => set('soilLayers', rows.filter((_, j) => j !== i));
  const cell = "w-full font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300";
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px]", style: { borderCollapse: "collapse" } },
      /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-400 font-mono-tech" },
        /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "top (ft)"),
        /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "model"),
        /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "\u03b3 (pcf)"),
        /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "\u03c6\u00b0 / su psf"),
        /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "k pci / \u03b550"),
        /*#__PURE__*/React.createElement("td", null))),
      /*#__PURE__*/React.createElement("tbody", null, rows.map((ly, i) => {
        const isClay = ly.type === "clay" || ly.type === "stiffclay";
        const isRock = ly.type === "weakrock";
        return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6" } },
          /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "16%" } },
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".topDepth", className: cell, value: ly.topDepth, disabled: i === 0,
              onChange: e => upd(i, 'topDepth', parseFloat(e.target.value) || 0) })),
          /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "24%" } },
            /*#__PURE__*/React.createElement("select", { className: cell, value: ly.type === "weakrock" ? "weakrock" : (isClay ? ly.type : "sand"),
              onChange: e => upd(i, 'type', e.target.value) },
              /*#__PURE__*/React.createElement("option", { value: "sand" }, "sand (Reese 1974)"),
              /*#__PURE__*/React.createElement("option", { value: "clay" }, "soft clay (Matlock)"),
              /*#__PURE__*/React.createElement("option", { value: "stiffclay" }, "stiff clay (W&R)"),
              /*#__PURE__*/React.createElement("option", { value: "weakrock" }, "weak rock (Reese 1997)"))),
          isRock ? /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "16%" } },
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".qu", className: cell, step: 0.1, title: "qu unconfined comp. strength (ksi)", value: ly.qu == null ? 1.0 : ly.qu,
              onChange: e => upd(i, 'qu', parseFloat(e.target.value) || 0) }))
          : /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "16%" } },
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".gamma", className: cell, value: ly.gamma == null ? 120 : ly.gamma,
              onChange: e => upd(i, 'gamma', parseFloat(e.target.value) || 0) })),
          isRock ? /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "18%" } },
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".Em", className: cell, step: 50, title: "Em rock mass modulus (ksi)", value: ly.Em == null ? 300 : ly.Em,
              onChange: e => upd(i, 'Em', parseFloat(e.target.value) || 0) }))
          : /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "18%" } },
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + "." + (isClay ? 'su' : 'phi'), className: cell,
              value: isClay ? (ly.su == null ? 1000 : ly.su) : (ly.phi == null ? 32 : ly.phi),
              onChange: e => upd(i, isClay ? 'su' : 'phi', parseFloat(e.target.value) || 0) })),
          isRock ? /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "18%" } },
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".rqd", className: cell, step: 5, title: "RQD % (sets alpha_r)", value: ly.rqd == null ? 50 : ly.rqd,
              onChange: e => upd(i, 'rqd', parseFloat(e.target.value) || 0) }))
          : /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1", style: { width: "18%" } },
            /*#__PURE__*/React.createElement("div", { className: "flex gap-0.5 items-center" },
              /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + "." + (isClay ? 'eps50' : 'k'), className: cell, step: isClay ? 0.005 : 5,
                value: isClay ? (ly.eps50 == null ? 0.02 : ly.eps50) : (ly.k == null ? 90 : ly.k),
                onChange: e => upd(i, isClay ? 'eps50' : 'k', parseFloat(e.target.value) || 0) }),
              !isClay && /*#__PURE__*/React.createElement("button", {
                title: "auto k from \u03c6 and \u03b3 (LPILE-calibrated estimate)",
                onClick: () => upd(i, 'k', kAutoSand(ly.phi == null ? 32 : ly.phi, ly.gamma)),
                className: "text-[8px] px-1 py-0.5 rounded-sm border border-slate-300 text-slate-500 hover:bg-slate-50"
              }, "auto"))),
          /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" },
            rows.length > 1 && /*#__PURE__*/React.createElement("button", { onClick: () => delRow(i), className: "text-slate-400 hover:text-red-600 text-[11px] px-1" }, "\u00d7")));
      }))),
    /*#__PURE__*/React.createElement("div", { className: "mt-1 flex flex-wrap items-center gap-1.5" },
      /*#__PURE__*/React.createElement("button", { onClick: addRow, className: "font-mono-tech text-[9.5px] px-2 py-0.5 rounded-sm border border-slate-300 text-slate-500 hover:bg-slate-50" }, "+ add layer"),
      /*#__PURE__*/React.createElement("span", { className: "text-slate-300 text-[9px]" }, "|"),
      /*#__PURE__*/React.createElement("button", {
        onClick: () => fileInputRef.current && fileInputRef.current.click(),
        className: "font-mono-tech text-[9.5px] px-2 py-0.5 rounded-sm border border-slate-300 text-slate-500 hover:bg-slate-50"
      }, "\u2191 import boring-log JSON"),
      /*#__PURE__*/React.createElement("input", {
        ref: fileInputRef, type: "file", accept: "application/json,.json", style: { display: "none" },
        onChange: handleImportFile
      }),
      /*#__PURE__*/React.createElement("button", {
        onClick: copyPrompt,
        className: "font-mono-tech text-[9.5px] px-2 py-0.5 rounded-sm border border-slate-300 text-[var(--blueprint2)] hover:bg-slate-50",
        title: "Copies a prompt you can paste into a new Claude chat, along with a photo or text of a boring log, to get back a ready-to-import JSON file."
      }, "\u2398 copy AI prompt for boring log \u2192 JSON")),
    copyMsg && /*#__PURE__*/React.createElement("div", { className: "mt-1 text-[9px]", style: { color: copyMsg.indexOf("failed") >= 0 ? "#b91c1c" : "#2f6f3e" } }, copyMsg),
    importMsg && /*#__PURE__*/React.createElement("div", {
      className: "mt-1 p-1.5 rounded-sm text-[9px] leading-snug",
      style: !importMsg.ok ? { background: "rgba(185,28,28,0.06)", color: "#b91c1c", border: "1px solid rgba(185,28,28,0.3)" }
           : (importMsg.warnings && importMsg.warnings.length) ? { background: "rgba(183,121,31,0.10)", color: "#7a4d15", border: "1px solid rgba(183,121,31,0.45)" }
           : { background: "rgba(47,111,62,0.08)", color: "#2f6f3e", border: "1px solid rgba(47,111,62,0.3)" }
    },
      /*#__PURE__*/React.createElement("div", null, (!importMsg.ok ? "\u2717 " : (importMsg.warnings && importMsg.warnings.length) ? "\u26a0 " : "\u2713 ") + importMsg.text + (importMsg.ok && importMsg.warnings && importMsg.warnings.length ? " " + importMsg.warnings.length + (importMsg.warnings.length > 1 ? " items need" : " item needs") + " review:" : "")),
      importMsg.warnings && importMsg.warnings.length > 0 && /*#__PURE__*/React.createElement("ul", { className: "mt-1 pl-3", style: { listStyle: "disc" } },
        importMsg.warnings.map((w, wi) => /*#__PURE__*/React.createElement("li", { key: wi }, w))),
      importMsg.ok && /*#__PURE__*/React.createElement("div", { className: "mt-1 italic" }, "Review every row below before running the calc — imported values are AI-assisted correlations from a boring log, not a substitute for engineering judgment or the geotechnical report.")),
    (I.pileType === "hpile" || (I.pileType === "iab" && I.iabGeoOn)) && /*#__PURE__*/React.createElement("div", { className: "mt-3 pt-2 border-t border-slate-200" },   // PDA-IAB: also the integral pile (Module 13)
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Static axial capacity (H-pile)"),
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1.5 leading-snug" }, "Per layer: sand/silt → SPT N (blows/ft, basis below); clay → Su (ksf) + adhesion α (Tomlinson Fig. 10.7.3.8.6b-1). Used by Module 01 (AASHTO 10.7.3.8.6)."),
      // PDA-D5 (2026-10-20): the basis of the entered SPT values
      /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 mb-1.5 text-[9px] text-slate-600", title: "AASHTO LRFD 10th Ed. Eqs. 10.7.3.8.6g-1 / -3 use N1,60 (10.4.6.2.4). N60: the tool applies C_N = 0.77 log10(40/σ'v) ≤ 2.0 with σ'v from the layer unit weights (effective below the water table)." },
        "SPT values entered as",
        /*#__PURE__*/React.createElement("select", { className: "font-mono-tech text-[9.5px] px-1 py-0.5 rounded-sm border border-slate-300 bg-white", value: I.hpSptBasis === "N160" ? "N160" : "N60", onChange: e => set('hpSptBasis', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "N60" }, "N60 (C_N applied, 10.4.6.2.4)"),
          /*#__PURE__*/React.createElement("option", { value: "N160" }, "N1,60 (already corrected)"))),
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px]", style: { borderCollapse: "collapse" } },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-400 font-mono-tech" },
          /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "top (ft)"),
          /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "static soil"),
          /*#__PURE__*/React.createElement("td", { className: "pr-1" }, I.hpSptBasis === "N160" ? "N1,60" : "N60"),
          /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "Su ksf"),
          /*#__PURE__*/React.createElement("td", { className: "pr-1" }, "α"))),
        /*#__PURE__*/React.createElement("tbody", null, rows.map((ly, i) => {
          const stype = ly.staticType || (ly.type === "clay" || ly.type === "stiffclay" ? "clay" : "sand");
          const sClay = stype === "clay";
          return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6" } },
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1 text-slate-400" }, fmt(ly.topDepth, 1)),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" },
              /*#__PURE__*/React.createElement("select", { className: cell, style: { minWidth: "62px" }, value: stype, onChange: e => upd(i, 'staticType', e.target.value) },
                /*#__PURE__*/React.createElement("option", { value: "sand" }, "sand"),
                /*#__PURE__*/React.createElement("option", { value: "silt" }, "silt"),
                /*#__PURE__*/React.createElement("option", { value: "clay" }, "clay"))),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" }, sClay ? "—" :
              /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".N60", className: cell, value: ly.N60 != null ? ly.N60 : "", onChange: e => upd(i, 'N60', parseFloat(e.target.value) || 0) })),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" }, !sClay ? "—" :
              /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".Su", className: cell, value: ly.Su != null ? ly.Su : "", onChange: e => upd(i, 'Su', parseFloat(e.target.value) || 0) })),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1" }, !sClay ? "—" :
              /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "soilLayers." + i + ".alpha", step: 0.05, className: cell, value: ly.alpha != null ? ly.alpha : 0.5, onChange: e => upd(i, 'alpha', parseFloat(e.target.value) || 0) })));
        }))),
      /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 mt-1.5 text-[9px] text-slate-600" },
        /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.hpSmallGroup, onChange: e => set('hpSmallGroup', e.target.checked) }),
        "Small pile-group φ reduction (×0.80), fewer than 5 piles")),
    /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL("Soil-constant estimates:", [
      ["“auto” button:", "estimates k from φ (submergence via γ ≤ 75 pcf): continuous curve through the documented step-table endpoints, calibrated to LPILE 2022 defaults back-computed from a project run (φ=33 → 102, φ=34 sub → 75 pci)."],
      ["Estimate", "— verify against the LPILE output Es·H column for sealed work."],
      ["ε50:", "soft clay 0.02, medium 0.01, stiff 0.005–0.007."],
      ["Sensitivity:", "these constants move Mmax by ±10–15%."]])),
    rows.some(l => l.type === "weakrock") && /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] mt-1 p-1.5 rounded-sm leading-snug", style: { background: "rgba(201,98,46,0.10)", color: "#8a5a1f" } },
      /*#__PURE__*/React.createElement("b", null, "Weak rock (Reese 1997) is UNCALIBRATED against LPILE"),
      " \u2014 implemented to the published interim criterion but not verified node-for-node like the sand model (no rock LPILE benchmark yet). Rock columns: qu (ksi) \u00b7 Em (ksi) \u00b7 RQD (%). \u03b1r auto-set from RQD (1.0 at 0 \u2192 0.33 near 100); krm = 0.0005. Verify against a project LPILE weak-rock run before sealed use, and confirm the socket lateral demand warrants a rock p-y model vs. fixity at the rock line."));
}

/* Advisory shown when the user turns ON cyclic p-y. Warning-only: it explains scope
   and lets the user proceed or revert. It does NOT override the selection. */
function CyclicInfoModal({ open, onClose, onRevert }) {
  if (!open) return null;
  const H = (t) => /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mt-3 mb-1" }, t);
  const P = (...kids) => /*#__PURE__*/React.createElement("p", { className: "text-[11px] text-slate-600 leading-relaxed mb-1.5" }, ...kids);
  return /*#__PURE__*/React.createElement("div", { className: "fixed inset-0 z-50 flex items-stretch md:items-center justify-center p-0 md:p-6", style: { background: "rgba(8,18,28,0.55)" }, onClick: onClose },
    /*#__PURE__*/React.createElement("div", { className: "bg-white rounded-sm shadow-xl w-full md:max-w-2xl max-h-full overflow-auto p-4", onClick: e => e.stopPropagation() },
      /*#__PURE__*/React.createElement("div", { className: "text-[13px] font-semibold text-slate-800 mb-1" }, "\u26a0 Cyclic p-y selected \u2014 confirm this is what you want"),
      /*#__PURE__*/React.createElement("p", { className: "text-[11px] text-slate-600 leading-relaxed" },
        "Cyclic p-y curves model ", /*#__PURE__*/React.createElement("b", null, "degradation of soil lateral resistance under repeated load reversal"),
        " \u2014 remolding of the soil against the pile, gapping, and (in submerged sand and in clay) pore-pressure buildup and scour of the gap. It is ",
        /*#__PURE__*/React.createElement("b", null, "not"), " a fatigue check on the steel, and it is not simply \u201cthe load happens more than once.\u201d"),
      H("Where it applies"),
      P("The Reese (1974) sand and Matlock (1970) clay cyclic criteria were derived from ",
        /*#__PURE__*/React.createElement("b", null, "offshore"), " load tests \u2014 driven piles in submerged sand under many hundreds of large-amplitude reversals (Mustang Island). The intended use case is storm wave loading on offshore structures, and seismic."),
      H("Where it usually does NOT apply"),
      P("Typical ", /*#__PURE__*/React.createElement("b", null, "bridge substructure lateral analysis is a static p-y analysis"),
        ". Wind, braking, and thermal loads on an onshore foundation generally do not deliver enough large-amplitude reversals, at a high enough fraction of ultimate, in a soil where the degradation mechanism operates."),
      P(/*#__PURE__*/React.createElement("b", null, "Integral abutment piles are the common near-miss."),
        " An IAB pile genuinely does cycle under seasonal thermal movement \u2014 but on the order of one large cycle per year, and the governing concern is low-cycle plastic demand in the steel section, which is handled by the ductility and pile-length checks, ",
        /*#__PURE__*/React.createElement("b", null, "not"), " by switching the soil to cyclic p-y."),
      H("Effect on this analysis"),
      P("Turning this on switches the sand and soft clay p-y curves to their cyclic forms for ",
        /*#__PURE__*/React.createElement("b", null, "every"), " such layer and ", /*#__PURE__*/React.createElement("b", null, "every"),
        " load case in the run \u2014 it is a global switch, not per-case. Results will change materially. Stiff clay (Welch & Reese 1972) and weak rock (Reese 1997) have no cyclic form here and stay static, which is unconservative for stiff clay under real cyclic loading."),
      /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mt-2 p-1.5 rounded-sm", style: { background: "rgba(201,98,46,0.08)" } },
        "Reese sand A/B coefficients (static and cyclic) are calibrated against LPILE 2026 and reproduce its p-y curves to <0.5%. The criterion is implemented correctly; the question this dialog raises is whether the criterion is the right one for your loading, which is a judgment for the engineer of record."),
      /*#__PURE__*/React.createElement("div", { className: "flex items-center justify-end gap-2 mt-4" },
        /*#__PURE__*/React.createElement("button", { onClick: onRevert, className: "px-3 py-1 rounded-sm border border-slate-300 bg-white text-slate-700 text-[11px] font-mono-tech" }, "Revert to static"),
        /*#__PURE__*/React.createElement("button", { onClick: onClose, className: "px-3 py-1 rounded-sm border border-[var(--blueprint)] bg-[var(--blueprint)] text-white text-[11px] font-mono-tech" }, "Keep cyclic"))));
}

