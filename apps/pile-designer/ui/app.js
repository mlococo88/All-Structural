/* apps/pile-designer/ui/app.js — App: state, the solves, every input panel and module. */
function App() {
  const [I, setI] = useState(() => loadSavedInputs() || DEFAULT_INPUTS);
  const [loadNotes, setLoadNotes] = useState(() => LAST_LOAD_NOTES.slice());
  const [open, setOpen] = useState({
    1: true
  });
  const [docsOpen, setDocsOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [phiInfo, setPhiInfo] = useState({ open: false, key: null });
  const [soilModalOpen, setSoilModalOpen] = useState(false);
  // Cyclic p-y scope advisory. Lifted from PyPanel to App() because the cyclic
  // control now lives on the LEFT input panel (an input belongs with the inputs),
  // and the modal must be reachable from there.
  const [cycInfoOpen, setCycInfoOpen] = useState(false);
  // UI: print-section chooser (per-browser selection, not project data)
  const [rptSel, setRptSelState] = useState(() => loadRptSel());
  const setRptSel = v => { setRptSelState(v); saveRptSel(v); };
  // UI: active tab of the left input rail (presentation state, not an input)
  const [railTab, setRailTab] = useState("pile");
  const [pdspColl, setPdspColl] = useState(pdspRead);   // PDSP: left check-summary column shrunk (per-browser UI key)
  const pdFrame = React.useRef(null);   // PDLY: the panels; the grab bar between the inputs and the outputs (shared/splitter.js)
  React.useEffect(() => {
    const m = pdFrame.current; if (!m || !window.SharedSplitter) return;
    SharedSplitter.init({ bar: m.querySelector(".pd-split"), main: m, input: m.querySelector("aside.input-rail"), output: m.querySelector(".main-col"), dash: m.querySelector("#pdDashCol"),
      cssVar: "--pdIn", key: "pd_splitRatio_v1", mq: "(min-width:1024px)", minIn: 320, minOut: 460 });
  }, []);
  const [pyDepths, setPyDepths] = useState(readPyDepths); // Figure F-3 depths (per browser, micropile_lrfd_pyCurveDepths_v1)
  const [lpileParse, setLpileParse] = useState(() => loadSavedLpile()); // {ok, summary, warnings, records, fileName, ...} — persisted
  const [lpileBusy, setLpileBusy] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);
  const set = (k, v) => setI(s => ({
    ...s,
    [k]: v
  }));
  const setStr = (k, v) => setI(s => ({
    ...s,
    [k]: v
  }));
  const toggle = k => setOpen(s => ({
    ...s,
    [k]: !s[k]
  }));
  // Open a module (if collapsed) and scroll it into view — used for cross-module
  // actions like "apply these to the lateral analysis" jumping to Module 02.
  // openKey is the numeric open-state key; domIdx is the (possibly padded) idx.
  const gotoModule = (openKey, domIdx) => {
    setOpen(s => ({ ...s, [openKey]: true }));
    setTimeout(() => {
      const el = document.getElementById("module-" + (domIdx != null ? domIdx : openKey));
      if (el) showOutTabOf(el); // output tabs: select the module's tab first
      if (el && el.scrollIntoView) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
    }, 60);
  };

  // auto-save to localStorage (debounced) on every input change
  PDPL_I = I;   // PLIB: the history reads the rendered inputs
  useEffect(() => {
    const t = setTimeout(() => {
      if (PDPL) { if (PDPL_NEW) { PDPL_NEW = false; PDPL.h.reset(); } else PDPL.h.record(); }   // PLIB: one undo step per change
      try {
        if (window.localStorage) {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(I));
          setSaveFlash(true);
          setTimeout(() => setSaveFlash(false), 1200);
        }
      } catch (e) {/* storage unavailable (e.g. sandbox) — silently ignore */}
    }, 500);
    return () => clearTimeout(t);
  }, [I]);
  // PLIB: Undo / Redo buttons (header) wired once to the shared history; React leaves their disabled state to it
  const pdUndoRef = React.useRef(null), pdRedoRef = React.useRef(null);
  useEffect(() => { pdPlibInit(setI, pdUndoRef.current, pdRedoRef.current); }, []);

  // auto-save the parsed LPILE import (debounced) so plots/comparison/reconciliation
  // survive a reload without re-uploading the file.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (window.localStorage) {
          if (lpileParse && lpileParse.ok) window.localStorage.setItem(LPILE_STORAGE_KEY, JSON.stringify(lpileParse));else window.localStorage.removeItem(LPILE_STORAGE_KEY);
        }
      } catch (e) {/* storage unavailable — ignore */}
    }, 500);
    return () => clearTimeout(t);
  }, [lpileParse]);
  function exportProject() {
    const payload = {
      _type: "micropile_lrfd_project",
      _version: 1,
      savedAt: new Date().toISOString(),
      inputs: I,
      lpile: lpileParse && lpileParse.ok ? lpileParse : null
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (I.projNum || "micropile").toString().replace(/[^a-z0-9_-]+/gi, "_");
    a.href = url;
    a.download = `${safeName}_micropile.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  // F63 (X-C5 / PILE-C5): format-tag check on import. Returns null for a file this
  // loader recognises (a Pile project file with _version 1, an older scenario file,
  // or an untagged file that carries at least one Pile Designer input name), or a
  // warning text for a mismatched _version or another tool's / another kind of file.
  // Old untagged Pile files therefore load silently, exactly as before.
  function importFormatWarning(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return "This file is not a Pile Designer project file (no project object found).";
    if (data._type != null) {
      if (data._type !== "micropile_lrfd_project") return "This file is tagged \"" + String(data._type) + "\", not a Pile Designer project file (\"micropile_lrfd_project\").";
      if (data._version !== 1) return "This Pile Designer project file has format version " + (data._version == null ? "(none)" : JSON.stringify(data._version)) + "; this copy of the tool reads version 1. Some inputs may be missing or misread.";
      return null;
    }
    if (data._format != null) {
      if (data._format === "micropile-designer-scenario") return null;
      if (data._format === "micropile-designer-soil-layers") return "This is a soil-layer file (\"micropile-designer-soil-layers\"), not a project file. Load it with \"\u2191 import boring-log JSON\" in the soil profile instead.";
      return "This file is tagged \"" + String(data._format) + "\", not a Pile Designer project file.";
    }
    if (data._schema != null) return "This file is a \"" + String(data._schema) + "\" file (another tool or a hand-off), not a Pile Designer project file.";
    const inc = data.inputs && typeof data.inputs === "object" ? data.inputs : data;
    if (!Object.keys(inc).some(k => Object.prototype.hasOwnProperty.call(DEFAULT_INPUTS, k))) return "This file has no Pile Designer inputs in it; it may belong to another tool.";
    return null;
  }
  function importProject(file) {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const data = JSON.parse(e.target.result);
        const fmtWarn = importFormatWarning(data);
        if (fmtWarn && !window.confirm(fmtWarn + "\n\nLoad it anyway? Your current inputs will be replaced. (Cancel leaves everything unchanged.)")) return;
        const inc = data && data.inputs ? data.inputs : data; // accept raw or wrapped
        if (inc && typeof inc === "object") {
          PDPL_NEW = true;   // PLIB: another project, a new undo history
          setI(mergeSavedInputs(inc));
          setLoadNotes(LAST_LOAD_NOTES.slice());
          // restore the LPILE import if the project carried one
          if (data && data.lpile && data.lpile.ok) setLpileParse(data.lpile);
        } else {
          alert("That file doesn't look like a micropile project file.");
        }
      } catch (err) {
        alert("Could not read that file — it may not be a valid project JSON.");
      }
    };
    reader.readAsText(file);
  }
  function resetToDefaults() {
    if (window.confirm("Reset all inputs to defaults? Your current values will be cleared.")) {
      setI(DEFAULT_INPUTS);
    }
  }

  // ---- STDS-P (2026-11-06): the IndexedDB project library through the standard save (PDLIB, at the top level). Was: the "Project
  // library" panel (+ Save as new, Overwrite, rows load / ren / dup / del) and its handlers saveAsNew, overwriteCurrent, loadProject,
  // deleteProject, renameProject, duplicateProject (records written the same way: { id, name, inputs, lpile, updatedAt }).
  const pdPbHost = React.useRef(null), pdIR = React.useRef(I), pdLpR = React.useRef(lpileParse);
  pdIR.current = I; pdLpR.current = lpileParse;
  PDLIB.H.I = () => pdIR.current; PDLIB.H.lp = () => pdLpR.current;
  PDLIB.H.apply = (rec, merged) => { PDPL_NEW = true; setI(merged); setLoadNotes(LAST_LOAD_NOTES.slice()); setLpileParse(rec.lpile && rec.lpile.ok ? rec.lpile : null); };   // as the old Load
  PDLIB.H.newProject = () => { PDPL_NEW = true; setI(DEFAULT_INPUTS); setLpileParse(null); setLoadNotes([]); };
  PDLIB.H.exportProject = exportProject; PDLIB.H.importProject = importProject; PDLIB.H.reset = resetToDefaults;
  PDLIB.H.mountHost = () => pdPbHost.current;
  useEffect(() => { const box = document.querySelector(".pd-hdrBtns"); PDLIB.start({ box, undo: pdUndoRef.current, before: box && box.querySelector("[data-pd-meth]") }); }, []);
  useEffect(() => { PDLIB.mount(pdPbHost.current); });
  const ALL_MODULES = [1, 2, 3, 4, 5, 55, 6, 7, 8, 9, 10, 11];
  function printReport() {
    // PDRX (2026-11-02): every print button prints the Report (from any output tab; the tab of before comes back after printing)
    pdrPrintAny();
  }

  // ---- LPILE file import ----
  async function handleLpileFile(file) {
    if (!file) return;
    setLpileBusy(true);
    setLpileParse(null);
    try {
      let text = "";
      const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
      if (isPdf) {
        // Load pdf.js on demand from CDN, extract text from all pages.
        if (!window.pdfjsLib) {
          await new Promise((res, rej) => {
            const s = document.createElement("script");
            s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
            s.onload = res;
            s.onerror = () => rej(new Error("pdf.js load failed"));
            document.head.appendChild(s);
          });
          if (window.pdfjsLib) window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        }
        const buf = await file.arrayBuffer();
        const pdf = await window.pdfjsLib.getDocument({
          data: buf,
          isEvalSupported: false   // F63: CVE-2024-4367 mitigation (pdf.js 3.11.174)
        }).promise;
        const parts = [];
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          // reconstruct lines by y-position so columns stay roughly aligned
          const items = content.items.map(it => ({
            s: it.str,
            x: it.transform[4],
            y: Math.round(it.transform[5])
          }));
          const byY = {};
          items.forEach(it => {
            (byY[it.y] = byY[it.y] || []).push(it);
          });
          Object.keys(byY).sort((a, b) => b - a).forEach(y => {
            const row = byY[y].sort((a, b) => a.x - b.x).map(i => i.s).join("  ");
            parts.push(row);
          });
        }
        text = parts.join("\n");
      } else {
        text = await file.text();
      }
      const parsed = lpileAddCases(parseLpileText(text), text); // F52 (O7): every load case
      parsed.fileName = file.name;
      parsed.isPdf = isPdf;
      setLpileParse(parsed);
    } catch (e) {
      setLpileParse({
        ok: false,
        warnings: ["Could not read file: " + e.message],
        fileName: file.name
      });
    }
    setLpileBusy(false);
  }
  function applyLpileParse() {
    if (!lpileParse || !lpileParse.ok) return;
    const M = lpileParse.summary.Mmax; // already in kip-ft
    set('Mmax', parseFloat(M.toFixed(1)));
    set('lateralSource', 'input');
  }

  // Build a field-by-field comparison of the LPILE run's inputs vs the app inputs.
  function lpileReconcileRows() {
    if (!lpileParse || !lpileParse.inputs) return [];
    const L = lpileParse.inputs;
    const near = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= tol;
    const rows = [];
    const add = (label, lp, app, unit, key, appVal, tol = 0.01) => {
      if (lp == null) return;
      rows.push({
        label,
        lp,
        app,
        unit,
        key,
        appVal,
        match: near(lp, app, tol)
      });
    };
    add("Casing OD", L.OD, I.OD, "in", "OD", L.OD);
    add("Wall thickness", L.tc, I.tc, "in", "tc", L.tc);
    add("Casing Fy", L.fyc_psi != null ? L.fyc_psi / 1000 : null, I.fyc, "ksi", "fyc", L.fyc_psi / 1000, 0.5);
    add("Bar area Ab", L.Ab, I.Ab, "in²", "Ab", L.Ab);
    add("Bar Fy", L.fyb_psi != null ? L.fyb_psi / 1000 : null, I.fyb, "ksi", "fyb", L.fyb_psi / 1000, 0.5);
    add("Concrete f'c", L.fc_psi, I.fc, "psi", "fc", L.fc_psi, 1);
    add("Cased length", L.casedLen, I.Lcased, "ft", "Lcased", L.casedLen, 0.1);
    add("Axial load", L.axial_kip, I.STL, "kip", "STL", L.axial_kip, 0.5);
    add("Lateral load", L.shear_kip, I.Plat, "kip", "Plat", L.shear_kip, 0.1);
    return rows;
  }
  function syncLpileField(row) {
    if (row && row.key != null && row.appVal != null) set(row.key, parseFloat(Number(row.appVal).toFixed(4)));
  }
  function syncAllLpileFields() {
    lpileReconcileRows().forEach(r => {
      if (!r.match) syncLpileField(r);
    });
    // PDLS (2026-12-31): the soil layers with their unit weights and strengths, depths from the ground surface; not changed when they cannot be read.
    // Before: only the type and top of each layer were set, and every strength fell back to a default (su 1000 psf, phi 32, 120 pcf).
    const L = lpileParse.inputs;
    if (L && Array.isArray(L.soilFull) && L.soilFull.length) {
      set('soilLayers', L.soilFull.map(ly => ({ ...ly })));
      set('solverLayered', true);
    }
  }

  // solver inputs (EI) computed first so the lateral solve can feed computeAll.
  // Cased section EI (casing dominates) and uncased section EI (grout + bar),
  // plus a depth-referenced EI(z) profile keyed to the casing tip from geometry.
  const {
    EI,
    EI_uncased_kipin2,
    EIprofile,
    casingTipBelowMudline,
    EI_composite_kipin2,
    EI_aashto_kipin2,
    EI_aashtoAt,
    EI_aashto_Cp
  } = useMemo(() => {
    const OD_r = I.OD - 2 * I.corr,
      ID = I.OD - 2 * I.tc;
    const Icas = PI / 64 * (Math.pow(OD_r, 4) - Math.pow(ID, 4)); // in^4
    const EI_cased = I.E * Icas; // kip-in^2 (steel casing; grout/bar negligible vs casing)

    // Uncased: transformed grout core + central bar. Sum of E*I contributions.
    const dh = bondHoleDia(I); // bond-zone drilled-hole dia (uncased grout column)
    const Igrout_gross = PI / 64 * Math.pow(dh, 4); // in^4 (full grout column)
    const Ec = 57 * Math.sqrt(Math.max(I.fcGrout, 1)); // ksi (ACI, f'c in psi -> 57000√f'c psi = 57√f'c ksi)
    const dbar = Math.sqrt(4 * I.Ab / PI); // equivalent bar dia
    const Ibar = PI / 64 * Math.pow(dbar, 4); // in^4
    const Igrout_net = Math.max(Igrout_gross - Ibar, 0);
    const EI_uncased = Ec * Igrout_net + I.E * Ibar; // kip-in^2

    // Casing tip depth below mudline: cased length runs from the pile head; the
    // stickup (free length e) is above grade, so tip below mudline = Lcased - e.
    const tipBelow = Math.max((I.Lcased || 0) - (I.solverFree || 0), 0);
    const EI_cased_ft = EI_cased / 144,
      EI_uncased_ft = EI_uncased / 144;
    const prof = d => d <= tipBelow ? EI_cased_ft : EI_uncased_ft;

    // ---- Composite cased-section EI options (for the nonlinear p-y analysis) ----
    // (a) composite uncracked (LPILE-like initial): Es·I_casing + Ec·I_groutcore + Es·I_bar
    // (b) AASHTO 6.9.6.3.2 EIeff: Es·I_st + Es·I_sr + C'·Ec·I_c, C' = 0.15 + P/Po + (As+Asr)/Ag <= 0.9
    // (c) casing-only (conservative) = EI_cased above
    const Icore = PI / 64 * Math.pow(ID, 4); // grout core inside casing, in^4
    const Icore_net = Math.max(Icore - Ibar, 0);
    const EI_composite = EI_cased + Ec * Icore_net + I.E * Ibar; // kip-in^2
    const Acas_g = PI / 4 * (OD_r * OD_r - ID * ID);
    const Acore = PI / 4 * ID * ID;
    const Ag_sec = PI / 4 * OD_r * OD_r;
    // F46 (O4): the core is the grout -> f'c = fcGrout and the AASHTO Ec = 2500 f'c^0.33 (ksi,
    // f'c in ksi; AASHTO LRFD 10th Ed. Eq. 5.4.2.4-1 with K1 = 1, w_c = 0.145 kcf), as computeAll's
    // CFST track. Before F46: Po used the cap f'c (I.fc) and the concrete term the ACI
    // Ec = 57 sqrt(f'c psi) of the grout. Ec above (ACI) still feeds the composite / uncased EI.
    const fcG_ksi = Math.max(I.fcGrout, 1) / 1000;
    const Ec_aashto = 2500 * Math.pow(fcG_ksi, 0.33); // ksi
    const Po_sec = 0.95 * fcG_ksi * Math.max(Acore - I.Ab, 0) + I.fyc * Acas_g + I.fyb * I.Ab; // kip
    const Cp = Math.min(0.15 + (I.STL || 0) / Math.max(Po_sec, 1e-6) + (Acas_g + I.Ab) / Math.max(Ag_sec, 1e-6), 0.9);
    const EI_aashto = EI_cased + I.E * Ibar + Cp * Ec_aashto * Icore_net; // kip-in^2
    return {
      EI: EI_cased,
      EI_uncased_kipin2: EI_uncased,
      EIprofile: I.solverVarEI ? prof : null,
      casingTipBelowMudline: tipBelow,
      EI_composite_kipin2: EI_composite,
      EI_aashto_kipin2: EI_aashto,
      EI_aashtoAt: Pk => EI_cased + I.E * Ibar + Math.min(0.15 + (Pk || 0) / Math.max(Po_sec, 1e-6) + (Acas_g + I.Ab) / Math.max(Ag_sec, 1e-6), 0.9) * Ec_aashto * Icore_net,   // PDMA
      EI_aashto_Cp: Cp
    };
  }, [I.OD, I.dhBond, I.dhBondSeparate, I.corr, I.tc, I.E, I.fc, I.fyc, I.fyb, I.STL, I.fcGrout, I.Ab, I.Lcased, I.solverFree, I.solverVarEI]);
  const EI_kipft2 = EI / 144; // kip-ft^2 for the lateral solver (cased, head region)
  // Active soil layers (sorted), or null for single-value legacy mode.
  const activeLayers = useMemo(() => {
    if (!I.solverLayered || !Array.isArray(I.soilLayers) || I.soilLayers.length === 0) return null;
    return [...I.soilLayers].sort((a, b) => a.topDepth - b.topDepth);
  }, [I.solverLayered, I.soilLayers]);
  // Auto-size the solver's analysis depth so the moment fully decays before the
  // bottom (free-tip) boundary. In layered mode the near-surface stiffness (top
  // layer) governs the characteristic length.
  // PDLE (2026-12-31): EI of the linear estimate: the H-pile's own section about the selected axis (before: the micropile casing EI in every mode)
  const linEIft = useMemo(() => {
    if (I.pileType !== "hpile") return EI_kipft2;
    const hp = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
    return (I.E || 29000) * (I.hpAxis === "weak" ? hp.Iy : hp.Ix) / 144;
  }, [EI_kipft2, I.pileType, I.hpD, I.hpBf, I.hpTf, I.hpTw, I.hpFy, I.hpShape, I.hpAxis, I.E]);
  const linEIprof = I.pileType === "hpile" ? null : EIprofile;
  const scourFt = Math.max(I.scourDepth || 0, 0), pileToe = pileToeFt(I);
  // Depth of the model below grade: 10 characteristic lengths of the soil at the scour line, not below the pile toe (PDLE; before: 10 lengths of the top layer)
  const analysisDepth = useMemo(() => {
    let isSand, stiff;
    if (activeLayers) {
      const top = soilLayerAt(activeLayers, scourFt);
      isSand = top.type === "sand";
      stiff = isSand ? top.nh : top.kh;
    } else {
      isSand = I.solverSoil === "cohesionless";
      stiff = isSand ? I.solverNh : I.solverKh;
    }
    const Lchar = Math.pow(linEIft / Math.max(stiff || 0, 1e-6), isSand ? 1 / 5 : 1 / 4);
    const L10 = scourFt + Math.min(Math.max(10 * Lchar, 20), 400);
    return isFinite(pileToe) && pileToe > scourFt + 1 ? Math.min(L10, pileToe) : L10;
  }, [linEIft, I.solverSoil, I.solverNh, I.solverKh, activeLayers, scourFt, pileToe]);
  // PDLE: the linear estimate for any head shear V (kip) and head moment Mh (kip-ft); "Run all cases" and the fixed-head cap moments make the same call
  const linSolve = (V, Mh, head = I.solverHead, n = 400) => solveLateral({
    P: V || 0, Mh: head === "fixed" ? 0 : (Mh || 0), Krot: head === "fixed" ? 0 : (I.pyKrot || 0) / 12,
    e: I.solverFree || 0,
    EI: linEIft,
    nh: I.solverNh,
    kh: I.solverKh,
    soilType: I.solverSoil,
    Lembed: analysisDepth,
    n,
    headFixity: head,
    layers: activeLayers,
    EIprofile: linEIprof,
    scour: scourFt,   // PDA-D12
    datum: scourDatumFt(I)   // PDSL
  });
  const solved = useMemo(() => linSolve(I.Plat, I.pyMhead), [I.Plat, I.pyMhead, I.pyKrot, I.solverFree, I.solverSoil, I.solverNh, I.solverKh, linEIft, analysisDepth, I.solverHead, activeLayers, linEIprof, scourFt, I.scourKeepOB]);
  // ---- Nonlinear p-y solve (default lateral basis) ----
  // F39 (O50): axis = the H-pile section axis of this solve (web direction set); omitted -> I.hpAxis (unchanged).
  // PDMA (2026-12-24): Pax = the axial load (kip) of the moment-curvature curves; omitted -> the active case's (I.STL).
  function buildPySetup(axis, Pax) {
      const Pmc = Pax != null ? Pax : (I.STL || 0);
      const isHP = I.pileType === "hpile";
      const axSel = axis || I.hpAxis;
      // H-pile: constant EI from selected-axis steel section; no fiber M-φ softening.
      // Equivalent lateral width D_eq for p-y uses the section depth d (governs soil bearing width).
      let hpEIconst = null, hpDepthDim = null;
      if (isHP) {
        const hp = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
        const I_sel = axSel === "weak" ? hp.Iy : hp.Ix;
        hpEIconst = (I.E || 29000) * I_sel; // kip·in²
        // For strong-axis bending the pile pushes soil over its flange width bf; for weak-axis, over depth d.
        // Use the projected width normal to the loading direction as the p-y bearing width.
        hpDepthDim = axSel === "weak" ? I.hpD : I.hpBf;
      }
      const D = isHP ? hpDepthDim : I.OD;
      const stick_in = (I.solverFree || 0) * 12; // signed: negative = pile head below grade (buried cap)
      // H-pile length: "Embedded length, below grade" (I.solverLembed) is measured from GRADE,
      // as Module G and the soil-profile drawing use it: the toe is solverLembed below grade, so
      // the pile length from the head is stickup + solverLembed (stickup signed: + above grade,
      // - head below grade). Before F18 (O25) solverLembed was used as the length from the head.
      const bondBottom = isHP
        ? Math.max(Math.max((I.solverLembed || 30), 5) + (I.solverFree || 0), 5)  // ft from head = stickup + embedded length below grade (>= 5 ft)
        : Math.max((I.Lcased - I.Lplunge) + I.LbProvided, I.Lcased + 1); // ft from head
      const L_in = bondBottom * 12;
      const embed_in = L_in - stick_in;
      const rows = (Array.isArray(I.soilLayers) && I.soilLayers.length ? [...I.soilLayers] : [{ topDepth: 0, type: "sand", gamma: 120, phi: 32, k: 90, su: 1000, eps50: 0.02 }])
        .sort((a, b) => a.topDepth - b.topDepth);
      const recs = [];
      // PDSL (2026-12-31): with a design scour the ground line is the scour line: a layer above it is dropped, one it cuts starts at it, and the depths
      // of the p-y curves (zTop, Georgiadis) start there. Before: only the springs were removed and the full overburden stayed on the soil below.
      const zGL = scourDatumFt(I) * 12;
      for (let i = 0; i < rows.length; i++) {
        const ly = rows[i];
        const z0 = Math.max(ly.topDepth, zGL / 12, 0) * 12;
        const z1 = (i + 1 < rows.length ? Math.max(rows[i + 1].topDepth, 0) * 12 : Math.max(embed_in, zGL) + 120);
        if (z1 <= z0) continue;
        let model, prm;
        // zTop in the SOLVER's datum (from pile head = grade depth + stickup),
        // since p-y evaluation receives head-datum z. (Bug fix: previously
        // grade-datum, which over-deepened soil by the stickup.)
        if (ly.type === "weakrock") {
          model = "weakrock";
          const rqd = ly.rqd == null ? 50 : ly.rqd;
          // alpha_r strength reduction from RQD (Reese 1997): 1.0 at RQD 0, ~0.33 near RQD 100 (linear interp on the published band)
          const alpha = ly.alpha != null ? ly.alpha : Math.max(1.0 - (2 / 3) * (rqd / 100), 0.33);
          prm = { qu: (ly.qu == null ? 1.0 : ly.qu), Em: (ly.Em == null ? 300 : ly.Em), rqd, krm: (ly.krm == null ? 0.0005 : ly.krm), alpha, D, zTop: z0 + stick_in };
        } else if (ly.type === "clay" || ly.type === "stiffclay") {
          model = ly.type;
          prm = { su: (ly.su || 1000) / 144, gamma: (ly.gamma || 110) / 1728, eps50: (ly.eps50 || 0.02), D, zTop: z0 + stick_in, cyclic: !!I.pyCyclic };
        } else {
          model = "sand";
          prm = { phi: (ly.phi || 32), gamma: (ly.gamma || 120) / 1728, k: (ly.k || 90), D, zTop: z0 + stick_in, cyclic: !!I.pyCyclic };
        }
        recs.push({ model, prm, thick: z1 - z0, z0, z1 });
      }
      pyGeorgiadis(recs);
      // ---- Bond-zone width below the casing tip (micropile) ----
      // CALC: below the casing tip the p-y springs use the bond-zone drilled-hole
      // diameter d_h (bondHoleDia), matching LPILE practice of a second pile section
      // at the drilled diameter. Same boundary as the EI step (z > casing tip).
      // Only differs from before when d_h has been set separately from the casing OD.
      // Georgiadis equivalent depths are recomputed for the d_h set as a whole
      // (the overlying layers are taken at d_h too) -- a second-order approximation.
      const tipZ_in = (I.Lcased || 0) * 12;          // casing tip, from pile head
      const D_bond = isHP ? D : bondHoleDia(I);
      let recsU = null;
      if (!isHP && isFinite(D_bond) && D_bond > 0 && Math.abs(D_bond - D) > 1e-9) {
        recsU = recs.map(t => ({ ...t, prm: { ...t.prm, D: D_bond, zeOff: 0 } }));
        pyGeorgiadis(recsU);
      }
      // ---- Unsupported (scour / void / soft) zone BELOW grade ----
      // Lu is the physically unsupported span = stickup + any additional length the
      // user declares (scour, void, soft/liquefiable layer that cannot brace the shaft).
      // The portion of Lu that lies BELOW the mudline must have its soil springs
      // REMOVED from the p-y model -- otherwise the solver braces the pile from the
      // mudline down regardless of what Lu says, and the nonlinear P-crit ramp returns
      // the same critical thrust whether the user enters 0 ft or 100 ft of scour.
      // (That was the bug: Lu drove the Davisson/deflection-match column checks and the
      // display, but never reached the model the ramp actually solves. A 20 ft scour
      // zone was reporting ~3x the true critical load.)
      // Only applies when buckling is enabled; otherwise the profile is untouched.
      const Lu_ft = bklOn(I)   // PDA-H2: as computeAll (automatic with stickup / scour)
        ? Math.max(I.LuFree || 0, (I.solverFree || 0) > 0 ? (I.solverFree || 0) : 0)
        : 0;
      const stickPos_ft = (I.solverFree || 0) > 0 ? (I.solverFree || 0) : 0;
      // PDA-D12 (2026-10-20): no p-y resistance above the design scour depth (10.7.3.6), buckling module on or off
      const scourPy_ft = Math.max(I.scourDepth || 0, 0);
      const unsupBelowGrade_in = Math.max(Lu_ft - stickPos_ft, scourPy_ft) * 12; // below mudline
      const soilTop_in = stick_in + unsupBelowGrade_in;   // depth (from head) where bracing begins
      const soilAt = z => {
        // No bracing above grade, and none through the declared unsupported zone.
        if (z < soilTop_in) return { model: "none", prm: null };
        const zs = z - stick_in;   // z0 / z1 of the layers are depths below the original grade
        const set = (recsU && z > tipZ_in) ? recsU : recs;
        let rec = zs < set[0].z0 ? set[0] : set[set.length - 1];   // PDSL: above the first layer top: the first layer (before: the last)
        for (const t of set) { if (zs >= t.z0 && zs < t.z1) { rec = t; break; } }
        return { model: rec.model, prm: rec.prm };
      };
      const cut_in = (I.Lcased || 0) * 12; // casing tip, from pile head
      // Nonlinear moment-curvature EI (fiber section, LPILE-validated concrete model)
      let mphiC = null, mphiU = null, EIsecFn = null;
      let EIcasedSel = I.pyEIBasis === "casing" ? EI : (I.pyEIBasis === "aashto" ? (Pax != null ? EI_aashtoAt(Pmc) : EI_aashto_kipin2) : EI_composite_kipin2);
      let EIuncasedSel = EI_uncased_kipin2;
      if (I.pyEIvar) {
        const OD_r2 = I.OD - 2 * (I.corr || 0), ID2 = I.OD - 2 * I.tc;
        mphiC = mphiSection({ Dg: I.OD, Dcore: ID2, casOD: OD_r2, casID: ID2, Es: I.E, fyc: I.fyc, Ab: I.Ab, fyb: I.fyb, fc_psi: Math.max(I.fcGrout, 500), c2: 1.0, epsCrFac: 1.0, P: Pmc });
        mphiU = mphiSection({ Dg: bondHoleDia(I), Dcore: bondHoleDia(I), casOD: null, casID: null, Es: I.E, fyc: I.fyc, Ab: I.Ab, fyb: I.fyb, fc_psi: Math.max(I.fcGrout, 500), c2: 1.0, epsCrFac: 1.0, P: Pmc });
        const secEI = (c, kap) => {
          // Guard: if the fiber curve is degenerate (null/empty), fall back to the
          // elastic composite EI so the solve never divides by an empty array.
          if (!c || !c.phis || !c.phis.length || !c.Ms || !c.Ms.length) return EI_composite_kipin2 * 1000;
          if (!(kap > c.phis[0])) return c.EI0 * 1000; // -> lb-in^2 (also catches kap NaN/≤first)
          const last = c.phis.length - 1;
          if (kap >= c.phis[last]) return (c.Ms[last] / kap) * 1000;
          let i2 = 1; while (i2 < last && c.phis[i2] < kap) i2++;
          const f = (kap - c.phis[i2 - 1]) / (c.phis[i2] - c.phis[i2 - 1]);
          const Mv = c.Ms[i2 - 1] + f * (c.Ms[i2] - c.Ms[i2 - 1]);
          return (Mv / kap) * 1000;
        };
        EIsecFn = (kap, z) => secEI((z > cut_in && mphiU) ? mphiU : mphiC, kap);
        EIcasedSel = (mphiC && mphiC.EI0) ? mphiC.EI0 : EIcasedSel;      // elastic ceiling from the fiber model
        EIuncasedSel = (mphiU && mphiU.EI0) ? mphiU.EI0 : EIuncasedSel;
      }
      const EIfn = isHP
        ? (z => hpEIconst * 1000)                                  // constant steel EI (lb-in^2), no casing-tip step
        : (z => (z > cut_in ? EIuncasedSel : EIcasedSel) * 1000);  // lb-in^2
      // H-pile is linear-elastic to yield: no moment-curvature softening function.
      const EIsecFnOut = isHP ? null : EIsecFn;
      return { D, stick_in, L_in, embed_in, soilAt, EIfn, soilTop_in, unsupBelowGrade_in, Lu_ft: Math.max(Lu_ft, stickPos_ft + scourPy_ft), EIsecFn: EIsecFnOut, cut_in: isHP ? 1e9 : cut_in, mphiC: isHP ? null : mphiC, mphiU: isHP ? null : mphiU, EIcasedSel: isHP ? hpEIconst : EIcasedSel };
  }
  // F29: one p-y solve with p-multiplier gPM (the pre-F29 pyRes body; gPM = gPM when the
  // automatic per-row group p-multipliers are off, so that path is unchanged).
  // F33: optional per-pile head shear Vov (kip) for the equal-deflection row solves; omitted -> I.Plat (unchanged).
  // F39 (O50): axis = the H-pile section axis of the solve (web direction set); omitted -> I.hpAxis.
  const solvePyResFor = (gPM, Vov, axis) => {
    try {
      const S = buildPySetup(axis);
      const { D, stick_in, L_in, embed_in, soilAt, EIfn, EIsecFn, cut_in, mphiC, mphiU, EIcasedSel } = S;
      if (embed_in <= 24) return { ok: false, msg: "Pile is not embedded — check geometry." };
      // F22 (O33): first solve (8 steps), then the adaptive retry (16 steps, under-relaxed)
      // with its acceptance test, in solvePyWithRetry -- the same call "Run all cases" makes.
      // A retry that does not converge, or converges to a post-critical / unsound state,
      // is reported as "did not converge" (noConv) and the lateral-dependent checks are NG.
      const sol = solvePyWithRetry({
        EIsecFn,
        L: L_in, nNodes: Math.max(80, Math.min(Math.round(I.pyNodes || 120), 200)), D,
        EIfn, soilAt, zg: stick_in,
        Pt: ((Vov != null ? Vov : I.Plat) || 0) * 1000, Mt: I.solverHead === "fixed" ? 0 : (I.pyMhead || 0) * 12000, Qt: (I.STL || 0) * 1000,
        headFixed: I.solverHead === "fixed", headKrot: I.solverHead === "fixed" ? 0 : (I.pyKrot || 0) * 1000,
        gPM: gPM, gYM: I.pyYM || 1,
        tol: 1e-6, zCut: cut_in
      }, D);
      if (sol.noConv) return { ok: false, noConv: true, msg: PY_NC_MSG, why: sol.why };
      const res2 = sol.res;
      const records = res2.z.map((zi, i) => ({
        depth: zi / 12, defl: res2.y[i], mom: res2.M[i] / 12000, shear: res2.V[i] / 1000
      }));
      // ---- Depth reporting: everything below is referenced to the MUDLINE ----
      // res2.z is measured from the PILE HEAD, so on a pile with a stickup the first
      // nodes are ABOVE grade. The old code converted with Math.max(z - stick, 0),
      // which CLAMPED every above-grade node to 0 ft. Two consequences:
      //   - the moment zero-crossing search ran over the stickup, where a free-head
      //     pile's moment sweeps from 0 up to V*stickup. Any sign wobble up there was
      //     counted as a "crossing" at depth 0.0 ft -- which is exactly the bogus
      //     z_fix = 0.0 ft being reported.
      //   - Mmax could be located above grade and still reported as a below-grade depth.
      // Fix: SLICE the profile at the mudline first, then search only the embedded
      // part. Depths are then true below-grade depths with no clamping.
      const iGrade = (() => {              // first node at or below the mudline
        for (let i = 0; i < res2.z.length; i++) if (res2.z[i] >= stick_in - 1e-9) return i;
        return 0;
      })();
      const zEmb = [], MEmb = [];
      for (let i = iGrade; i < res2.z.length; i++) {
        zEmb.push((res2.z[i] - stick_in) / 12);        // ft below mudline (>= 0)
        MEmb.push(res2.M[i]);
      }
      // Mmax over the EMBEDDED length (the design moment for the structural checks is
      // the peak anywhere on the pile, but its reported DEPTH must be below-grade).
      // Scan the whole pile for the peak magnitude, but report its depth honestly:
      // negative when it lands in the stickup.
      let iM = 0; res2.M.forEach((m, i) => { if (Math.abs(m) > Math.abs(res2.M[iM])) iM = i; });
      const Mmax_kft = Math.abs(res2.M[iM]) / 12000;
      const zMmax = (res2.z[iM] - stick_in) / 12;      // ft below mudline; NEGATIVE = above grade
      const MmaxAboveGrade = zMmax < 0;
      const thresh = 0.05 * Math.abs(res2.M[iM]);
      let zDecay = null;
      for (let i = Math.max(iM, iGrade); i < res2.M.length; i++) {
        if (Math.abs(res2.M[i]) <= thresh) { zDecay = (res2.z[i] - stick_in) / 12; break; }
      }
      // Moment zero-crossings on the EMBEDDED profile only, via the shared helper.
      const _mzcPy = momentZeroCrossings(zEmb, MEmb);
      const zFix2 = _mzcPy.second;                     // 2nd crossing below grade, or null
      // `fixity` retains the legacy fallback chain (2nd -> 1st -> null) because it
      // feeds Lf_cfst downstream; zFix2 is the strict reference figure with no fallback.
      const fixity = _mzcPy.second != null ? _mzcPy.second
                   : (_mzcPy.crossings.length ? _mzcPy.crossings[0] : null);
      const idxTip = Math.min(Math.max(Math.round(cut_in / (L_in / (res2.z.length - 1))), 0), res2.M.length - 1);
      const Mtip_kft = Math.abs(res2.M[idxTip]) / 12000;
      // F43 (O3): the largest |M| over the uncased length (casing-tip node -> toe) and its depth
      // below grade, for the Module G uncased-flexure check (micropile; unused for H-piles)
      let iBt = idxTip;
      for (let i = idxTip; i < res2.M.length; i++) if (Math.abs(res2.M[i]) > Math.abs(res2.M[iBt])) iBt = i;
      const MbelowTip_kft = Math.abs(res2.M[iBt]) / 12000;
      const zMbelowTip = (res2.z[iBt] - stick_in) / 12;
      // nonlinear-EI reporting: cracking moment + secant EI at the Mmax location
      let Mcr_kft = null, Mcr_kft_u = null, EIatMmax = null, cracked = false;
      if (I.pyEIvar && mphiC) {
        const kink = c => { if (!c || !c.phis || c.phis.length < 2) return null; for (let i2 = 1; i2 < c.phis.length; i2++) { if (c.Ms[i2] / c.phis[i2] < 0.97 * c.EI0) return c.Ms[i2 - 1] / 12; } return null; };
        Mcr_kft = kink(mphiC);
        Mcr_kft_u = kink(mphiU);
        // recover secant EI at Mmax from the curve. Guard: the max moment may land
        // in the uncased zone (mphiU) which can be null, and either curve could be
        // degenerate — fall back to the cased curve, then to the elastic EI0.
        let csec = (res2.z[iM] > cut_in && mphiU) ? mphiU : mphiC;
        if (!csec || !csec.Ms || !csec.Ms.length || !csec.phis || !csec.phis.length) csec = mphiC;
        if (csec && csec.Ms && csec.Ms.length && csec.phis && csec.phis.length) {
          let i3 = 0; while (i3 < csec.Ms.length - 1 && csec.Ms[i3] * 1000 < Math.abs(res2.M[iM])) i3++;
          const phiI = csec.phis[i3] || csec.phis[0];
          EIatMmax = (phiI > 0) ? (csec.Ms[i3] / phiI) : (csec.EI0 || null);
        } else {
          EIatMmax = (csec && csec.EI0) ? csec.EI0 : null;
        }
        cracked = Mcr_kft != null && Mmax_kft > Mcr_kft;
      }
      return {
        ok: true, records, Mmax_kft, zMmax, headDefl_in: res2.y[0], zMomentDecay: zDecay,
        fixity, zFix2, mzCrossings: _mzcPy.crossings, MmaxAboveGrade,
        Mtip_kft, MbelowTip_kft, zMbelowTip, eq: res2.eq, iters: res2.history.reduce((s, h) => s + h.iter, 0), retried: sol.retried, firstWhy: sol.firstWhy,
        EIcased_used: EIcasedSel, embed_ft: embed_in / 12, L_ft: L_in / 12,
        eiVar: !!I.pyEIvar, Mcr_kft, Mcr_kft_u, EIatMmax, cracked,
        sweepTruncated: (() => {
          const raw = res2.history.map(h2 => ({ y0: h2.y0, conv: h2.converged }));
          let peak = 0, kept = 0;
          for (const pt of raw) { const mag = Math.abs(pt.y0); if (kept && mag < peak * (1 - 1e-3)) break; peak = Math.max(peak, mag); kept++; if (pt.conv === false) break; }
          return kept < raw.length;
        })(),
        // Precise instability signal: did the pushover fold back (or diverge) at an
        // axial thrust BELOW the design STL? sweepTruncated alone is too loose (it
        // fires on any early stop); this checks the load at the last stable point.
        foldBackBelowSTL: (() => {
          const raw = res2.history.map(h2 => ({ P: h2.P / 1000, y0: h2.y0, conv: h2.converged }));
          if (!raw.length) return false;
          let peak = 0, lastStableP = 0, foldedOrDiverged = false;
          for (const pt of raw) {
            const mag = Math.abs(pt.y0);
            if (lastStableP > 0 && mag < peak * (1 - 1e-3)) { foldedOrDiverged = true; break; } // fold-back
            if (pt.conv === false) { foldedOrDiverged = true; break; }                          // divergence
            peak = Math.max(peak, mag);
            lastStableP = pt.P;
          }
          // Only a real instability flag if the ramp stopped BELOW the design load.
          return foldedOrDiverged && lastStableP < ((I.STL || 0) * 0.999);
        })(),
        sweep: (() => {
          // The pushover ramps lateral + axial together; with large loads the
          // beam-column can pass its instability point mid-ramp, after which the
          // static solver returns POST-CRITICAL unstable-branch solutions whose
          // magnitude DECREASES (the curve folds back toward zero — the physical
          // pushover is monotonic). Plot only the stable rising branch: keep points
          // while |y0| is non-decreasing; stop at the first fold-back.
          const raw = res2.history.map(h2 => ({ P: h2.P / 1000, y0: h2.y0, M: Math.abs(h2.Mmax) / 12000, conv: h2.converged }));
          const out = []; let peak = 0;
          for (const pt of raw) {
            const mag = Math.abs(pt.y0);
            if (out.length && mag < peak * (1 - 1e-3)) break; // fold-back → unstable branch, stop
            peak = Math.max(peak, mag);
            out.push(pt);
            if (pt.conv === false) break; // divergence at instability → last usable point
          }
          return out;
        })(),
        eiProf: (I.pyEIvar && res2.EIfinal) ? res2.z.map((zi, i2) => ({ d: Math.max(zi - stick_in, 0) / 12, EI: res2.EIfinal[i2] / 1000 })) : null,
        mobil: res2.z.map((zi, i2) => {
          const s2 = soilAt(zi);
          if (s2.model === "none") return null;
          const pu2 = PY[s2.model].pu(pyEffDepth(zi, s2.prm), s2.prm) * (gPM);
          return pu2 > 1e-9 ? { d: Math.max(zi - stick_in, 0) / 12, r: Math.min(Math.abs(res2.pEq[i2]) / pu2, 1) } : null;
        }).filter(Boolean),
        curves: (() => {
          // p-y curves at representative depths below grade, with the SAME
          // Georgiadis offsets and PM/YM the solve used; p in lb/in (LPILE units).
          const Dft = D / 12, gP = gPM, gY = I.pyYM || 1;
          const dep = [1, 2.5, 5, 10, 20].map(m2 => m2 * Dft).filter(d2 => d2 < embed_in / 12 - 1);
          if (I.pyCurveDepth > 0 && I.pyCurveDepth < embed_in / 12 - 0.5) dep.push(I.pyCurveDepth);
          const ymax = Math.max(0.75, Math.abs(res2.y[0]) * 1.5);
          const hN = L_in / (res2.z.length - 1);
          return dep.map(d2 => {
            const z_in = stick_in + d2 * 12;
            const s2 = soilAt(z_in);
            if (s2.model === "none") return null;
            const pts = [];
            for (let i2 = 0; i2 <= 48; i2++) {
              const yv = ymax * i2 / 48;
              pts.push({ y: yv, p: pyPofY(s2.model, yv, z_in, s2.prm, gP, gY) });
            }
            const iN = Math.min(Math.round(z_in / hN), res2.y.length - 1);
            const yop = Math.abs(res2.y[iN]);
            return { d_ft: d2, model: s2.model, pts, op: { y: yop, p: pyPofY(s2.model, yop, z_in, s2.prm, gP, gY) } };
          }).filter(Boolean);
        })(),
        // F14 graphics: the solver's own soil records / datum / multipliers and nodal
        // reactions, so Figure F-3 plots exactly what the solve used (display only).
        // F28 (O38): the reaction the solver applied (E_s*y, res2.pEq), not the curve value
        // res2.p (they differ only where the clay secant floor linearises the curve).
        pNode: res2.pEq,
        setup: { soilAt, stick_in, L_in, D, soilTop_in: S.soilTop_in, unsupBelowGrade_in: S.unsupBelowGrade_in, nNodes: res2.z.length - 1, gPM: gPM, gYM: I.pyYM || 1 },
        mphi: I.pyEIvar && mphiC ? { phis: mphiC.phis, Ms: mphiC.Ms.map(m => m / 12), EI0: mphiC.EI0, EI0u: mphiU.EI0,
          phisU: mphiU.phis, MsU: mphiU.Ms.map(m => m / 12) } : null
      };
    } catch (e) { return { ok: false, msg: e.message }; }
  };
  // F29: "Apply group p-multipliers automatically (per row)" -- on (and meaningful: pile group,
  // built-in p-y), the solve runs once per row with p-multiplier = row f_m x modifier; the
  // governing row is chosen below (pyRowsEval). Off: the single solve with I.pyPM, as before.
  const pmAutoOn = groupPmAutoOn(I);
  const pmTblApp = pmAutoOn ? groupPmTable(I) : null;
  const pmRowKey = pmTblApp ? pmTblApp.rows.map(p => p.fm).join(",") + "|" + groupPmModOf(I) + "|" + pmTblApp.src : "";
  // F29: Compute P_cr ramp p-multiplier: with the toggle on, the smallest row value x modifier
  // (the trailing row: least soil support, lowest P_cr); off, I.pyPM as before.
  // F38b (O53): defined below the case list (pcrGPMFor), from the rows of the active case's direction.
  const pyResSingle = useMemo(() => {
    if (I.lateralSource !== "py") return null;
    if (pmAutoOn) return null;
    return solvePyResFor(I.pyPM || 1);
  }, [I.lateralSource, I.OD, I.dhBond, I.dhBondSeparate, I.tc, I.corr, I.E, I.fyc, I.fyb, I.Ab, I.fcGrout, I.solverFree, I.Lcased, I.Lplunge, I.LbProvided, JSON.stringify(I.soilLayers), I.pyCyclic, I.pyEIBasis, I.pyEIvar, I.pyPM, I.pyYM, I.pyNodes, I.pyMhead, I.pyKrot, I.pyCurveDepth, I.Plat, I.STL, I.solverHead, EI, EI_composite_kipin2, EI_aashto_kipin2, EI_uncased_kipin2, I.pileType, I.hpD, I.hpBf, I.hpTf, I.hpTw, I.hpFy, I.hpAxis, I.solverLembed, I.bucklingEnable, I.LuFree, I.scourDepth, I.scourKeepOB, pmAutoOn]);

  // ---- LRFD load cases (series) ----
  // Strip any persisted _fromGroup flag but KEEP the case. The synthetic group
  // row is appended below at render time and is identified by its "Group ▦" name;
  // older builds mis-stamped _fromGroup onto real user cases, which made every
  // row render read-only. We strip the flag off real cases (keeping them editable)
  // and drop only a persisted synthetic row (name starts with "Group ▦").
  const baseCases = (Array.isArray(I.loadCases) && I.loadCases.length)
    ? I.loadCases
        .filter(c => c && !(typeof c.name === "string" && c.name.indexOf("Group \u25a6") === 0))
        .map(c => { const { _fromGroup, ...rest } = c; return rest; })
    : [{ name: "Case 1 — Strength", type: "strength", STL: I.STL, Plat: I.Plat, Mhead: I.pyMhead || 0 }];
  const baseCasesSafe = baseCases.length ? baseCases : [{ name: "Case 1 — Strength", type: "strength", STL: I.STL, Plat: I.Plat, Mhead: I.pyMhead || 0 }];
  // Master group-workspace enable (item: run as single pile vs apply group).
  // Back-compat: scenarios saved before groupEnable existed fall back to the
  // old loadFromGroup flag so imported jobs keep their behavior.
  const groupEnabled = !!I.groupEnable;
  // Resolve EACH non-zero group load case (two-table model) to its governing pile,
  // producing one synthetic _fromGroup case per matrix case. Falls back to the legacy
  // single-load resolution when the two-table model isn't in use.
  const groupGeom = { nRows: I.groupNrows, nCols: I.groupNcols, s_in: groupWsSpacing(I) };
  // PDFH: fixed-head pile moments per group case, solved once per case and change of input (the active case's own loads do not enter)
  const frameKey = groupEnabled && pdFrameOn(I) ? (() => { const { STL, Plat, pyMhead, Tu, SVL, activeCase, loadCases, ...q } = I; return JSON.stringify(q); })() : "";
  const frameM = React.useMemo(() => {
    if (!frameKey) return null;
    try {
      const Sc = {}, tbl = pmAutoOn ? pmTblApp : null;
      const gP = tbl ? groupPmModOf(I) * tbl.rows.reduce((a, p) => a + p.fm, 0) / tbl.rows.length : (I.pyPM || 1);
      return pdFrameMoments(I, groupGeom, (V, P, ax) => {
        if (I.lateralSource === "solver") return Math.abs(linSolve(V, 0, "fixed").M[0]);
        const k = (ax || "") + "|" + P, S = Sc[k] || (Sc[k] = buildPySetup(ax, P));
        if (S.embed_in <= 24) return null;
        const sol = solvePyWithRetry({ L: S.L_in, nNodes: Math.max(80, Math.min(Math.round(I.pyNodes || 120), 200)), D: S.D, EIfn: S.EIfn, EIsecFn: S.EIsecFn, soilAt: S.soilAt, zg: S.stick_in,
          Pt: V * 1000, Mt: 0, Qt: P * 1000, headFixed: true, headKrot: 0, gPM: gP, gYM: I.pyYM || 1, tol: 1e-6, zCut: S.cut_in }, S.D);
        return sol.noConv ? null : Math.abs(sol.res.M[0]) / 12000;
      });
    } catch (e) { return null; }
  }, [frameKey]);
  PD_FRAME = frameM;
  const frameSig = frameM ? JSON.stringify(frameM) : "";
  const groupCasesEmitted = React.useMemo(() => {
    if (!groupEnabled) return [];
    const usingMatrix = Array.isArray(I.groupCases) && I.groupCases.length;
    if (usingMatrix) {
      const pts = deriveLoadPoints(I);
      const gcs = deriveGroupCases(I);
      const out = [], upl = [], cmp = [];
      gcs.forEach(gc => {
        if (caseIsZero(gc)) return; // skip all-zero cases
        const cd = computeCapDist(I, groupGeom, caseLoadList(pts, gc, stemTopZ(I)));
        if (!cd || !cd.sel || !cd.enable || !isFinite(cd.sel.axial)) return;
        const sel = cd.sel;
        const uplift = sel.axial < -1e-6;
        // A case's TYPE from the matrix wins; but an uplift governing pile forces a
        // tension check regardless (so uplift is never missed). PDGB: a case entered as
        // uplift with no uplifted pile is checked in compression.
        const baseType = gc.type || "strength";
        const type = uplift ? "tension" : baseType === "tension" ? "strength" : baseType;
        out.push({
          name: "Group \u25a6 " + (gc.name || "case") + " \u00b7 P" + sel.id + (uplift ? " (uplift)" : ""),
          type,
          STL: Math.abs(sel.axial), Plat: cd.vRow.Vres || 0, Mhead: 0,   // PDTQ: the largest pile shear when the cap twists
          _fromGroup: true, _groupCaseId: gc.id, _pileId: sel.id,
          _Vx: cd.vRow.Vx, _Vy: cd.vRow.Vy,   // F36 (O47): per-pile shear components (not saved; synthetic rows)
          // PUPEM (2026-10-20): an Extreme Event case whose governing pile is in uplift becomes a tension row; it keeps the Extreme Event
          // resistance factors (_ee: Run all and the active modules apply EXTREME_PHI, phi 1.0, uplift 0.80; AASHTO LRFD 10th Ed. 10.5.5.3.3)
          ...(uplift && baseType === "extreme" ? { _ee: true } : {})
        });
        const ur = pupUpliftRow(gc, cd); if (ur) upl.push(ur);
        const cr = pdgbCompRow(gc, cd); if (cr) cmp.push(cr);   // PDGB
      });
      return out.concat(upl, cmp);   // PUP: uplift rows after every main row (the main rows keep their positions); PDGB: then the compression rows
    }
    // legacy single-load path
    const cd = computeCapDist(I, groupGeom);
    if (!cd || !cd.sel || !cd.enable || !isFinite(cd.sel.axial)) return [];
    const sel = cd.sel, uplift = sel.axial < -1e-6, vR = cd.vRow;
    const urL = pupUpliftRow(null, cd) || pdgbCompRow(null, cd);   // PUP, PDGB
    return [uplift
      ? { name: "Group \u25a6 pile P" + sel.id + " (uplift)", type: "tension", STL: Math.abs(sel.axial), Plat: vR.Vres || 0, Mhead: 0, _fromGroup: true, _Vx: vR.Vx, _Vy: vR.Vy }
      : { name: "Group \u25a6 pile P" + sel.id, type: "strength", STL: sel.axial, Plat: vR.Vres || 0, Mhead: 0, _fromGroup: true, _Vx: vR.Vx, _Vy: vR.Vy }].concat(urL ? [urL] : []);
  }, [groupEnabled, frameSig, I.dlFactor, I.stemEnable, I.stemWx, I.stemWy, I.stemH, I.stemX, I.stemY, JSON.stringify(I.groupCases), JSON.stringify(I.loadPoints), JSON.stringify(I.capLoads), I.capPz, I.capVx, I.capVy, I.capMx, I.capMy, I.capH, I.capLx, I.capLy, I.capIncludeWeight, I.capL, I.capW, I.capThk, I.capGamma, I.capSoilSurcharge, I.capCx, I.capCy, JSON.stringify(I.groupPiles), I.groupSelPile, I.groupNrows, I.groupNcols, I.groupSpacingDia, I.groupSpacingIn, I.OD, I.pileType, I.hpAxis, I.hpBf, I.hpD]);
  const cases = groupCasesEmitted.length ? [...baseCasesSafe, ...groupCasesEmitted] : baseCasesSafe;
  const groupCaseIdx = groupCasesEmitted.length ? baseCasesSafe.length : -1; // first group case index
  const groupCase = groupCasesEmitted.length ? groupCasesEmitted[0] : null;
  // loadFromGroup now means "make the group case the ACTIVE case" (the old
  // behavior replaced every case's loads, which hid what was being used).
  React.useEffect(() => {
    if (I.loadFromGroup && groupCase && I.activeCase !== groupCaseIdx) set('activeCase', groupCaseIdx);
  }, [I.loadFromGroup, !!groupCase, groupCaseIdx]);
  const [caseRes, setCaseRes] = React.useState(null);
  // One-time self-heal: if any STORED case carries the stale _fromGroup flag (or a
  // persisted synthetic "Group ▦" row exists), rewrite loadCases — stripping the
  // flag off real cases (keeping them) and dropping any stored synthetic row.
  React.useEffect(() => {
    if (Array.isArray(I.loadCases) && I.loadCases.some(c => c && (c._fromGroup || (typeof c.name === "string" && c.name.indexOf("Group \u25a6") === 0)))) {
      const cleaned = I.loadCases
        .filter(c => c && !(typeof c.name === "string" && c.name.indexOf("Group \u25a6") === 0))
        .map(c => { const { _fromGroup, ...rest } = c; return rest; });
      set('loadCases', cleaned.length ? cleaned : [{ name: "Case 1 — Strength", type: "strength", STL: I.STL, Plat: I.Plat, Mhead: I.pyMhead || 0 }]);
    }
  }, []);
  // PDRC (2026-12-24): every input clears the results of "Run all cases", except the project information, notes and the active-case fields. Before: a list
  // without the resistance factors and most geotechnical and cap inputs, so the case table kept old ratios after such a change.
  const caseKey = React.useMemo(() => JSON.stringify(Object.keys(I).filter(k => !/^(proj[A-Z]\w*|foundationSrc|phiPresetNote|betaSource|betaUnit|activeCase|STL|SVL|Plat|pyMhead|Tu)$/.test(k)).map(k => [k, I[k]])), [I]);
  React.useEffect(() => { setCaseRes(null); }, [caseKey, pmAutoOn, pmRowKey]);
  // F38b (O53): the P_cr ramp p-multiplier from the rows the active case is distributed over
  const pcrCase = (pmAutoOn && I.lateralSource === "py") ? cases[Math.min(Math.max(I.activeCase || 0, 0), cases.length - 1)] : null;
  // F39 (O50): H-pile web direction set and the active case is a Group row -> the ramp about the weak axis
  const pcrAx = pcrWebOn(I, pcrCase) ? "weak" : null;
  const pcrGPM = pcrAx ? pcrGPMWeb(I, pcrCase) : pcrGPMFor(I, pmTblApp, pcrCase);
  // Invalidate the Pcr ramp whenever the MODEL it was run on changes. Without this,
  // switching pile type (or editing soil, section, loads, head condition...) left the
  // PREVIOUS model's Pcr on screen -- e.g. the H-pile's critical load displayed as the
  // micropile's -- and because pcr.ok was true, Tab 3 believed it had valid data and
  // never offered the Compute button again. A stale wrong answer, silently presented.
  React.useEffect(() => { setPcr(null); }, [I.pileType, JSON.stringify(I.soilLayers), I.solverSoil, I.solverNh, I.solverKh, I.OD, I.dhBond, I.dhBondSeparate, I.tc, I.corr, I.fyc, I.hpD, I.hpBf, I.hpTf, I.hpTw, I.hpFy, I.hpAxis, I.E, I.STL, I.Plat, I.pyMhead, I.solverHead, I.pyKrot, I.pyCyclic, I.solverFree, I.solverLembed, I.LuFree, I.scourDepth, I.scourKeepOB, I.Kb, I.bklCapMult, I.pyEIvar, I.pyEIBasis, I.pyPM, I.pyYM, JSON.stringify(I.loadCases), I.bucklingEnable, I.Lcased, I.Lplunge, I.LbProvided, I.Ab, I.fyb, I.fcGrout, I.fc, I.phiC, I.hpPhiC, pcrGPM, pcrAx]);
  function applyCase(idx) {
    const c = cases[idx]; if (!c) return;
    set('STL', c.type === "tension" ? 0 : c.STL); set('Plat', c.Plat); set('pyMhead', c.Mhead || 0);
    if (c.type === "tension") set('Tu', c.STL);
    if (c.type === "service") set('SVL', c.STL);
  }
  // Single source of truth: the ACTIVE load case drives the live pipeline.
  const activeIdx = Math.min(Math.max(I.activeCase || 0, 0), cases.length - 1);
  // F36 (O47): the active case is a Group row with a biaxial per-pile shear -> per-direction
  // distribution (biaxDistribute) instead of the F33 resultant over the rows (pyRowsRaw).
  const actCase = cases[activeIdx];
  const actBiax = (pmAutoOn && I.lateralSource === "py" && actCase && actCase._fromGroup && isBiaxShear(actCase._Vx, actCase._Vy)) ? { Vx: actCase._Vx, Vy: actCase._Vy } : null;
  // F38 (O49): a single-direction Group row -> its load direction; V_x only -> the grid columns
  const actDir = (pmAutoOn && I.lateralSource === "py" && !actBiax) ? pmRowDir(actCase) : null;
  const actDirX = !!(actDir && actDir.axis === "x");
  // F39 (O50): H-pile web direction set -> a single-direction Group row is solved and checked about
  // the section axis its direction bends (actAxOv; null when that is the selected axis: unchanged)
  const actAxOv = (actDir && hpWebOn(I) && hpAxisOfDir(I, actDir.axis) !== hpAxN(I.hpAxis)) ? hpAxisOfDir(I, actDir.axis) : null;
  const actHpWeb = (actBiax || actDir) && hpWebOn(I) ? hpWebDirOf(I) : null;   // display / memo key
  // F29 / F33 (moved below the case list by F36 so it can skip a biaxial active case)
  const pyRowsRaw = useMemo(() => {
    if (I.lateralSource !== "py" || !pmAutoOn || actBiax) return null;   // F36: a biaxial Group row -> pyBiaxRaw
    const mod = groupPmModOf(I);
    // F38 (O49): a V_x-only Group row -> the grid columns (nC rows of nR piles, f_m for nC rows)
    // F39 (O50): about another section axis -> that axis's s/B for the row f_m (plan spacing unchanged)
    const tbl0 = actAxOv ? groupPmTableAx(I, actAxOv) : pmTblApp;
    const tbl = actDirX ? pmRowsDirX(I, tbl0) : tbl0;
    const axS = actAxOv || undefined;
    const rows0 = tbl.rows.map(p => ({ row: p.row, fm: p.fm, pm: p.fm * mod, res: solvePyResFor(p.fm * mod, undefined, axS) }));
    // F33 (O42): rigid-cap equal-deflection distribution of the case's lateral load over the rows
    // (n_k = groupNcols piles per row; F38: groupNrows for a V_x-only Group row); every row's
    // solve at its own shear V_k. See eqDeflDistribute.
    const nC = Math.max(1, Math.round(I.groupNcols || 1));
    const nPer = actDirX ? tbl.nPer : nC;
    const eq = eqDeflDistribute({ nPer: rows0.map(() => nPer), Vpile: I.Plat || 0, init: rows0.map(rw => rw.res), solve: (k, V) => solvePyResFor(rows0[k].pm, V, axS) });
    const rows = rows0.map((rw, k) => {
      const ncRes = { ok: false, noConv: true, msg: PY_NC_MSG, why: ["equal-deflection distribution: " + eq.why] };
      const res = eq.ok ? eq.res[k] : ((eq.failRow == null || eq.failRow === k || !eq.res[k]) ? ncRes : eq.res[k]);
      return Object.assign({}, rw, { V: eq.V[k] != null ? eq.V[k] : (I.Plat || 0), n: nPer, res });
    });
    return actAxOv ? { tbl, mod, rows, eq, ax: actAxOv } : { tbl, mod, rows, eq };
  }, [I.hpGroupWebDir, actAxOv, I.lateralSource, I.OD, I.dhBond, I.dhBondSeparate, I.tc, I.corr, I.E, I.fyc, I.fyb, I.Ab, I.fcGrout, I.solverFree, I.Lcased, I.Lplunge, I.LbProvided, JSON.stringify(I.soilLayers), I.pyCyclic, I.pyEIBasis, I.pyEIvar, I.pyPM, I.pyYM, I.pyNodes, I.pyMhead, I.pyKrot, I.pyCurveDepth, I.Plat, I.STL, I.solverHead, EI, EI_composite_kipin2, EI_aashto_kipin2, EI_uncased_kipin2, I.pileType, I.hpD, I.hpBf, I.hpTf, I.hpTw, I.hpFy, I.hpAxis, I.solverLembed, I.bucklingEnable, I.LuFree, I.scourDepth, I.scourKeepOB, pmAutoOn, pmRowKey, I.groupNcols, !!actBiax, actDirX, I.groupNrows, I.groupSpacingDia, I.groupSpacingIn]);
  const pyBiaxRaw = useMemo(() => {
    if (I.lateralSource !== "py" || !pmAutoOn || !actBiax) return null;
    const t = groupPmTable(I), mod = groupPmModOf(I);
    const nC = Math.max(1, Math.round(I.groupNcols || 1));
    if (hpWebOn(I)) {
      // F39 (O50): H-pile, web direction set -> each direction about its own section axis
      const axX = hpAxisOfDir(I, "x"), axY = hpAxisOfDir(I, "y");
      const tX = groupPmTableAx(I, axX), tY = groupPmTableAx(I, axY);
      return { tbl: t, mod, hp: { web: hpWebDirOf(I), axX, axY, sdX: tX.s_dia, sdY: tY.s_dia },
        B: biaxDistributeHP({ nR: t.nRows, nC, VxP: actBiax.Vx, VyP: actBiax.Vy, mod,
          fmX: pmRowsDirX(I, tX).rows.map(p => p.fm), fmY: tY.rows.map(p => p.fm),
          solveX: (pm, V) => solvePyResFor(pm, V, axX), solveY: (pm, V) => solvePyResFor(pm, V, axY) }) };
    }
    return { tbl: t, mod, B: biaxDistribute({ nR: t.nRows, nC, VxP: actBiax.Vx, VyP: actBiax.Vy, s_dia: t.s_dia, src: t.src, mod, solve: (pm, V) => solvePyResFor(pm, V) }) };
  }, [I.lateralSource, I.OD, I.dhBond, I.dhBondSeparate, I.tc, I.corr, I.E, I.fyc, I.fyb, I.Ab, I.fcGrout, I.solverFree, I.Lcased, I.Lplunge, I.LbProvided, JSON.stringify(I.soilLayers), I.pyCyclic, I.pyEIBasis, I.pyEIvar, I.pyPM, I.pyYM, I.pyNodes, I.pyMhead, I.pyKrot, I.pyCurveDepth, I.Plat, I.STL, I.solverHead, EI, EI_composite_kipin2, EI_aashto_kipin2, EI_uncased_kipin2, I.pileType, I.hpD, I.hpBf, I.hpTf, I.hpTw, I.hpFy, I.hpAxis, I.solverLembed, I.bucklingEnable, I.LuFree, I.scourDepth, I.scourKeepOB, pmAutoOn, pmRowKey, I.groupNcols, I.groupNrows, I.groupSpacingDia, I.groupSpacingIn, actBiax && actBiax.Vx, actBiax && actBiax.Vy, I.hpGroupWebDir]);
  React.useEffect(() => { applyCase(activeIdx); }, [activeIdx, JSON.stringify(I.loadCases)]);
  // Write-through: editing a load field anywhere edits the active case row.
  function setCaseLoad(key, v) {
    // The synthetic group case is computed, not stored — editing it is a no-op
    // (its values come from the group workspace; edit the cap loads there).
    if (cases[activeIdx] && cases[activeIdx]._fromGroup) return;
    const next = cases.map((c, j) => j === activeIdx ? { ...c, [key]: v } : c);
    set('loadCases', next.filter(c => !c._fromGroup)); setCaseRes(null);
    const c = next[activeIdx];
    if (key === 'STL') { set('STL', c.type === "tension" ? 0 : v); if (c.type === "tension") set('Tu', v); if (c.type === "service") set('SVL', v); }
    if (key === 'Plat') set('Plat', v);
    if (key === 'Mhead') set('pyMhead', v);
  }
  function updCases(next) { set('loadCases', next.filter(c => !c._fromGroup)); setCaseRes(null); }
  function runAllCases() {
    setCaseRes({ busy: true });
    setTimeout(() => {
      try {
        const usePy = I.lateralSource === "py", useLin = I.lateralSource === "solver";
        const S = usePy ? buildPySetup() : null;
        // F39 (O50): the p-y setup about another H-pile section axis (web direction set), built once
        // PDMA (2026-12-24): and once per case axial load, which the M-phi curves are built at. Before: every case used the active case's axial
        // load, so a row's result depended on which case was active.
        const Sax = {}, mcOn = (!!I.pyEIvar || I.pyEIBasis === "aashto") && I.pileType !== "hpile";
        const SAt = (ax, Pk) => { const k = (ax || "") + "|" + (mcOn ? Pk : ""); return (!usePy || (!ax && !mcOn)) ? S : (Sax[k] || (Sax[k] = buildPySetup(ax || undefined, mcOn ? Pk : undefined))); };
        const pcrK = (pcr && pcr.ok && isFinite(pcr.Pcr) && pcr.Pcr > 0) ? pcr.Pcr : null;
        // F29: with "Apply group p-multipliers automatically (per row)" on, every case runs
        // once per row (p-multiplier = row f_m x modifier); off, once with I.pyPM as before.
        const pmSpec = (usePy && groupPmAutoOn(I)) ? (() => { const t = groupPmTable(I), mod = groupPmModOf(I); return t.rows.map(p => ({ row: p.row, fm: p.fm, pm: p.fm * mod })); })() : null;
        const rows = cases.map(c => {
         const SFor = ax => SAt(ax, c.type === "tension" ? 0 : (c.STL || 0));
         // F23 (O34): the same solve as Module 02 (pyRes): I.pyNodes nodes, 8 load steps,
         // maxIter 200, casing cut, and the F22 (O33) adaptive retry with its acceptance
         // test (solvePyWithRetry). Before F23: 110 nodes, 6 steps, no retry, no zCut.
         // F33: per-pile head shear Vc (kip; the case's c.Plat unless a row's equal-deflection share).
         // F39 (O50): ax = the H-pile section axis of the solve (web direction set); omitted -> S (unchanged)
         const caseSolve = (gPMc, Vc, ax) => { const S = SFor(ax); return solvePyWithRetry({ L: S.L_in, nNodes: Math.max(80, Math.min(Math.round(I.pyNodes || 120), 200)), D: S.D, EIfn: S.EIfn, EIsecFn: S.EIsecFn, soilAt: S.soilAt, zg: S.stick_in,
              Pt: (Vc || 0) * 1000, Mt: (c.type !== "service" && I.solverHead === "fixed" ? 0 : (c.Mhead || 0) * 12000),
              Qt: (c.type === "tension" ? 0 : (c.STL || 0)) * 1000,
              headFixed: I.solverHead === "fixed", headKrot: I.solverHead === "fixed" ? 0 : (I.pyKrot || 0) * 1000, gPM: gPMc, gYM: I.pyYM || 1, tol: 1e-6, zCut: S.cut_in }, S.D); };
         // F39 (O50): ax = the H-pile section axis (web direction set): the solve, the inputs and the
         // p-y width are that axis's, the group geometry the selected axis's (grpI); keepR -> ._R
         const runOne = (gPMc, Vc = c.Plat, solPre = null, ax = null, keepR = false) => {
          const S = SFor(ax);
          // per-case p-y solve (M-phi curves at this case's axial load, PDMA)
          let vMx = null, fixR = null, Lfm = null, Mx = null, y0 = null, decay = null, noConv = false, ncWhy = null, rsBelow = null, zMx = null, rot0 = null, zFx = null;   // PXR: zMx, rot0, zFx (pile results hand-off)
          if (usePy) {
            const sol = solPre || caseSolve(gPMc, Vc, ax);
            const rs = sol.res;
            noConv = sol.noConv; ncWhy = sol.why;
            var prof = null;
            if (rs) {
              let iM = 0; rs.M.forEach((m, i2) => { if (Math.abs(m) > Math.abs(rs.M[iM])) iM = i2; });
              Mx = Math.abs(rs.M[iM]) / 12000; y0 = rs.y[0];
              // PXR (2026-10-20, pile results hand-off; display / hand-off only): depth of M_max below grade (negative = in the
              // stick-up), head rotation dy/dz at the head (rad), and z_fix = the first moment zero below M_max on the embedded
              // length (momentZeroCrossings, the same rule as Module 02's pyRes.zFix2)
              zMx = (rs.z[iM] - S.stick_in) / 12;
              rot0 = (rs.z.length > 1 && rs.z[1] > rs.z[0]) ? (rs.y[1] - rs.y[0]) / (rs.z[1] - rs.z[0]) : null;
              { const zE = [], ME = []; for (let i2 = 0; i2 < rs.z.length; i2++) if (rs.z[i2] >= S.stick_in - 1e-9) { zE.push((rs.z[i2] - S.stick_in) / 12); ME.push(rs.M[i2]); }
                const mz = momentZeroCrossings(zE, ME); zFx = mz.second; fixR = mz.second != null ? mz.second : (mz.crossings.length ? mz.crossings[0] : null); }
              vMx = pyVmaxOf(rs, S.stick_in);                                              // PDVU
              Lfm = pyMatchedLfOf(I, Vc, rs.y[0], S.EIcasedSel, c.Mhead);                  // PDLF
              prof = { d: [], m: [] };
              for (let i2 = 0; i2 < rs.z.length; i2 += 2) { prof.d.push((rs.z[i2] - S.stick_in) / 12); prof.m.push(rs.M[i2] / 12000); }
              // moment-decay depth: the same search as pyRes (from max(Mmax node, mudline node) down)
              const iG = (() => { for (let k = 0; k < rs.z.length; k++) if (rs.z[k] >= S.stick_in - 1e-9) return k; return 0; })();
              const th = 0.05 * Math.abs(rs.M[iM]);
              for (let i2 = Math.max(iM, iG); i2 < rs.M.length; i2++) if (Math.abs(rs.M[i2]) <= th) { decay = (rs.z[i2] - S.stick_in) / 12; break; }
              // F43 (O3): max |M| from the casing-tip node down (the same tip node rule as pyRes)
              const iTp = Math.min(Math.max(Math.round(S.cut_in / (S.L_in / (rs.z.length - 1))), 0), rs.M.length - 1);
              let iB2 = iTp; for (let i2 = iTp; i2 < rs.M.length; i2++) if (Math.abs(rs.M[i2]) > Math.abs(rs.M[iB2])) iB2 = i2;
              rsBelow = { ok: true, MbelowTip_kft: Math.abs(rs.M[iB2]) / 12000, zMbelowTip: (rs.z[iB2] - S.stick_in) / 12 };
            }
          }
          // PDLE (2026-12-31): linear estimate: each case solved at its own head shear and head moment. Before: the typed Mmax in every row, and no
          // head deflection, so every service row passed.
          let Lin = null, tipLin = null;
          if (useLin) {
            Lin = linSolve(Vc, c.Mhead);
            Mx = Lin.Mmax_kft; y0 = Lin.headDefl_in; zMx = Lin.zMmax; zFx = Lin.zFix2; fixR = Lin.depthFixity; decay = Lin.zMomentDecay;
            rot0 = (Lin.y[1] - Lin.y[0]) / Lin.dz; vMx = { V: Lin.Vmax, z: Lin.zVmax };
            tipLin = Math.abs(Lin.M[Math.min(Math.max(Math.round((Math.max((I.Lcased || 0) - (I.solverFree || 0), 0) - Lin.z[0]) / Lin.dz), 0), Lin.M.length - 1)]);
            var prof = { d: [], m: [] };
            for (let i2 = 0; i2 < Lin.z.length; i2 += 4) { prof.d.push(Lin.z[i2]); prof.m.push(Lin.M[i2]); }
          }
          // per-case inputs + Extreme Event phi = 1.0 (uplift 0.8) per AASHTO 10.5.5.3
          const I2 = { ...I, STL: c.type === "tension" ? 0 : c.STL, Plat: Vc, pyMhead: c.Mhead || 0,
            Tu: c.type === "tension" ? c.STL : 0, ...(ax ? { hpAxis: ax } : {}) };
          // F44 (O35): EXTREME_PHI (micropile keys as before, plus the H-pile keys)
          if (c.type === "extreme" || c._ee) Object.assign(I2, EXTREME_PHI);   // PUPE: an Extreme Event uplift row (_ee) also takes the EE phi
          // F43 (O3): uncased-flexure demand from this case's own profile below the casing tip
          // (p-y); typed-in moments: the LPILE profile if imported, else the typed Mmax.
          // Before F43 the envelope passed no tip moment, so the uncased check always passed here.
          const MbC = belowTipDemand(I2, (usePy && rsBelow) ? rsBelow : null, Lin, lpileParse);
          // PDEV (2026-12-24): the case's own fixity depth, deflection-matched L_f, largest shear and Extreme Event flag, and the P_cr of the ramp, as
          // the modules use them. Before: not passed, so with the deflection-matched or P-crit method the rows fell back to Davisson.
          const R2 = computeAll(I2, { layered: !!activeLayers, ...(fixR != null ? { solvedFixity: fixR } : {}), pyMatchedLf: Lfm, pcrKip: pcrK, extremePhi: c.type === "extreme" || !!c._ee,
            pyVmax: vMx ? vMx.V : null, zVmax: vMx ? vMx.z : null, pyMmax: Mx, Mmax_kft: Mx != null ? Mx : undefined, zMomentDecay: decay != null ? decay : undefined,
            Mbelow: MbC.M, zMbelow: MbC.z, MbelowSrc: MbC.src, ...(tipLin != null ? { Mtip: tipLin } : {}),
            // F22 (O33): a case whose p-y solve did not converge is NG (stability + lateral checks)
            ...(noConv ? { pyActive: true, pyConverged: false, pyStabMsg: PY_NC_MSG, pyNoConv: true, pyNoConvWhy: ncWhy } : {}), ...(ax ? { grpI: I } : {}) });
          const rat = (d, cap) => cap > 0 ? d / cap : null;
          // H-pile (F20/O32): report the H-pile checks the modules show (Module 01 geotech
          // tip + skin, Module 04 Mu/phiMn, Module 05 6.9.2.2.1 interaction, H-pile uplift and
          // tension), not the micropile casing checks that computeAll also evaluates.
          const hg = R2.hpileGeo, hs = R2.hpileStruct, isHPc = I2.pileType === "hpile" && hg && hs;
          return {
            name: c.name, type: c.type, Mmax: noConv ? null : (Mx != null ? Mx : R2.MmaxUsed), y0, prof: (typeof prof !== "undefined") ? prof : null,
            zMmax: noConv ? null : zMx, rot0: noConv ? null : rot0, zFix: noConv ? null : zFx,   // PXR (hand-off only)
            geoR: c.type === "service" ? null : (isHPc ? rat(hg.STL, hg.phiRn_comp) : rat(R2.geo.demand, R2.geo.phiPn_geo)),   // PDA-L6: the bond demand; PDHW: hg.STL = STL, or STL + gamma_DC W
            // F22 (O33): no lateral demand when the p-y solve did not converge -> the
            // flexure / combined columns read NG (noConv), not a ratio of the fallback moment
            flexR: (c.type === "service" || noConv) ? null : (isHPc ? rat(hs.Mu, hs.phiMn) : rat(R2.MmaxUsed, R2.flex.phiMn)),
            combR: (c.type === "service" || noConv) ? null : (R2.tfx ? R2.tfx.ratio : isHPc ? hs.comb_ratio : R2.comb.interaction), // P-M interaction value (was R2.comb.ratio = Po/Pe)
            buckR: (c.type === "service" || !R2.buckling.enable) ? null : rat(I2.STL, R2.buckling.phiPn_buck),
            tenR: c.type === "tension" ? (isHPc ? rat(I2.Tu, Math.min(hg.phiRn_up || 1e9, hs.phiPn_tension || 1e9)) : (R2.tension ? Math.max(rat(I2.Tu, R2.tension.phiPn_up || 1e9), rat(I2.Tu, R2.tension.phiPn_tension_cased || 1e9), rat(R2.tension.Tu_unc || 0, R2.tension.phiPn_tension || 1e9)) : null)) : null,   // PDA-L3: as the pass logic (uncased bar vs T_u - P_t)
            pmPt: (c.type === "service" || noConv) ? null : pdPmPoint(I2, R2, pcr),   // PDPM (interaction figure only)
            svcR: c.type === "service" && y0 != null ? Math.abs(y0) / Math.max(I.deflLimit || 1, 0.01) : null,
            // PDLE: a service row with no head deflection (typed-in moment) is not checked (null), not PASS
            pass: noConv ? false : (c.type === "service" ? (y0 == null ? null : Math.abs(y0) <= (I.deflLimit || 1)) : R2.allPass),
            noConv, ncWhy,
            D: S ? S.D : null,   // F25 (O37): p-y pile width, for the large-deflection warning (display only)
            // F35 (O46): this row's lateral-dependent checks NG (Module 02's pmRowSummary rule), for pmPickGov
            latFail: pmSpec ? pmRowSummary(R2, { ok: usePy && !noConv && Mx != null, Mmax_kft: Mx, headDefl_in: y0 }, I2).fail : undefined,
            ...(keepR ? { _R: R2 } : {})
          };
        };
          if (!pmSpec) return runOne(I.pyPM || 1);
          if (c._fromGroup && isBiaxShear(c._Vx, c._Vy) && hpWebOn(I)) {
            // F39 (O50): biaxial H-pile Group row, web direction set -- the same per-direction,
            // per-axis distribution and biaxial check as Module 02 (biaxDistributeHP, hpBiaxCombine)
            const axX = hpAxisOfDir(I, "x"), axY = hpAxisOfDir(I, "y");
            const tX = groupPmTableAx(I, axX), tY = groupPmTableAx(I, axY), modB = groupPmModOf(I);
            const toResB = sol => ({ ok: !!(sol && sol.res && !sol.noConv), headDefl_in: sol && sol.res ? sol.res.y[0] : NaN, sol });
            const B = biaxDistributeHP({ nR: tY.nRows, nC: Math.max(1, Math.round(I.groupNcols || 1)), VxP: c._Vx, VyP: c._Vy, mod: modB,
              fmX: pmRowsDirX(I, tX).rows.map(p => p.fm), fmY: tY.rows.map(p => p.fm),
              solveX: (pm, V) => toResB(caseSolve(pm, V, axX)), solveY: (pm, V) => toResB(caseSolve(pm, V, axY)) });
            const ncSolB = { noConv: true, res: null, why: ["biaxial equal-deflection distribution: " + B.why] };
            const svc = c.type === "service";
            const evB = B.piles.map(p => {
              const ex = runOne(p.pmX, p.Vx, p.resX ? p.resX.sol : ncSolB, axX, true), ey = runOne(p.pmY, p.Vy, p.resY ? p.resY.sol : ncSolB, axY, true);
              const C = hpBiaxCombine(ex._R, ey._R, !ex.noConv, !ey.noConv, ex.y0, ey.y0, c.type === "tension" ? 0 : (c.STL || 0));
              const eg = C.govAx === "x" ? ex : ey;
              const nc = ex.noConv || ey.noConv;
              const y0r = C.y0, Dm = (ex.D != null && ey.D != null) ? Math.min(ex.D, ey.D) : (ex.D != null ? ex.D : ey.D);
              const bR = (ex.buckR != null || ey.buckR != null) ? Math.max(ex.buckR || 0, ey.buckR || 0) : null;
              const o = Object.assign({}, eg, {
                Mmax: nc ? null : eg.Mmax, y0: y0r, D: Dm, prof: eg.prof,
                flexR: (svc || nc) ? null : C.flexR, combR: (svc || nc) ? null : C.combR, buckR: svc ? null : bR,
                pmPt: (svc || nc) ? null : C.tfx ? { x: C.tfx.MuMr, y: -C.tfx.TuPr } : { x: (C.mx || 0) + (C.my || 0), y: C.PuPr || 0 },   // PDPM
                svcR: svc && y0r != null ? Math.abs(y0r) / Math.max(I.deflLimit || 1, 0.01) : null,
                pass: nc ? false : (svc ? (y0r == null || Math.abs(y0r) <= (I.deflLimit || 1)) : C.allPass),
                noConv: nc, ncWhy: ex.noConv ? ex.ncWhy : ey.ncWhy, latFail: C.fail, _p: p, _C: C });
              delete o._R;
              return o;
            });
            const gB = pmPickGov(evB.map(e => ({ pm: e._p.pm, Mmax: e.Mmax, fail: e.latFail, dc: e.noConv ? Infinity : (svc ? 0 : e._C.dc) })));
            const pg = evB[gB]._p, Cg = evB[gB]._C;
            const gX = Cg.govAx === "x";   // the governing axis (as Module 02 shows it): its f_m, p-multiplier and share V
            const outB = Object.assign({}, evB[gB], { pass: svc ? evB[gB].pass : evB.every(e => e.pass), pmRow: pg.label, pmFm: gX ? pg.fmX : pg.fmY, pmPm: gX ? pg.pmX : pg.pmY, pmNRows: evB.length, pmV: gX ? pg.Vx : pg.Vy,
              pmEq: { ok: B.ok, biax: true, why: B.why, nSolves: B.nSolves, eqX: B.eqX, eqY: B.eqY },
              pmHp: { web: hpWebDirOf(I), axX, axY, Vx: pg.Vx, Vy: pg.Vy, Mux: Cg.noConv ? null : Cg.Mux, Muy: Cg.noConv ? null : Cg.Muy, yX: Cg.yX, yY: Cg.yY, govAx: Cg.govAx },
              pmRows: evB.map(e => ({ row: e._p.label, fm: e._p.fm, fmX: e._p.fmX, fmY: e._p.fmY, pm: e._p.pm, V: e._p.V, Vx: e._p.Vx, Vy: e._p.Vy, Mmax: e.Mmax,
                Mux: e._C.noConv ? null : e._C.Mux, Muy: e._C.noConv ? null : e._C.Muy, y0: e.y0, flexR: e.flexR, combR: e.combR, noConv: e.noConv, pass: e.pass })) });
            delete outB._p; delete outB._C; delete outB.latFail;
            return outB;
          }
          if (c._fromGroup && isBiaxShear(c._Vx, c._Vy)) {
            // F36 (O47): biaxial Group row -- the same per-direction distribution as Module 02
            // (biaxDistribute), each pile at its resultant V with min(f_m,x, f_m,y) x modifier.
            const tB = groupPmTable(I), modB = groupPmModOf(I);
            const toResB = sol => ({ ok: !!(sol && sol.res && !sol.noConv), headDefl_in: sol && sol.res ? sol.res.y[0] : NaN, sol });
            const B = biaxDistribute({ nR: tB.nRows, nC: Math.max(1, Math.round(I.groupNcols || 1)), VxP: c._Vx, VyP: c._Vy, s_dia: tB.s_dia, src: tB.src, mod: modB,
              solve: (pm, V) => toResB(caseSolve(pm, V)) });
            const ncSolB = { noConv: true, res: null, why: ["biaxial equal-deflection distribution: " + B.why] };
            const evB = B.piles.map(p => Object.assign(runOne(p.pm, p.V, p.res ? p.res.sol : ncSolB), { _p: p }));
            const gB = pmPickGov(evB.map(e => ({ pm: e._p.pm, Mmax: e.Mmax, fail: e.latFail,
              dc: e.noConv ? Infinity : (c.type === "service" ? 0 : Math.max(e.flexR != null && isFinite(e.flexR) ? e.flexR : 0, e.combR != null && isFinite(e.combR) ? e.combR : 0)) })));
            const outB = Object.assign({}, evB[gB], { pass: c.type === "service" ? evB[gB].pass : evB.every(e => e.pass), pmRow: evB[gB]._p.label, pmFm: evB[gB]._p.fm, pmPm: evB[gB]._p.pm, pmNRows: evB.length, pmV: evB[gB]._p.V,
              pmEq: { ok: B.ok, biax: true, why: B.why, nSolves: B.nSolves, eqX: B.eqX, eqY: B.eqY },
              pmRows: evB.map(e => ({ row: e._p.label, fm: e._p.fm, pm: e._p.pm, V: e._p.V, Vx: e._p.Vx, Vy: e._p.Vy, Mmax: e.Mmax, y0: e.y0, flexR: e.flexR, combR: e.combR, noConv: e.noConv, pass: e.pass })) });
            delete outB._p; delete outB.latFail;
            return outB;
          }
          // F29: per-row group p-multipliers: solve every row, report the governing row
          // (same rule as Module 02: max D/C of flexure / combined; service rows: max |y0|;
          // a row that did not converge governs; ties -> larger Mmax, then smaller p-multiplier).
          // F33 (O42): rigid-cap equal-deflection distribution of the case's lateral load over the
          // rows (the same eqDeflDistribute call as Module 02), then each row at its own shear.
          // F38 (O49): a V_x-only Group row -> the grid columns (nC rows of nR piles), as Module 02.
          const cDir = pmRowDir(c);
          const nC = Math.max(1, Math.round(I.groupNcols || 1));
          // F39 (O50): H-pile web direction set -> the section axis this direction bends (axC; null = the selected axis)
          const axC = (cDir && hpWebOn(I) && hpAxisOfDir(I, cDir.axis) !== hpAxN(I.hpAxis)) ? hpAxisOfDir(I, cDir.axis) : null;
          const pmSpecC = (cDir && cDir.axis === "x") ? (() => { const tX = pmRowsDirX(I, axC ? groupPmTableAx(I, axC) : groupPmTable(I)), modX = groupPmModOf(I); return tX.rows.map(p => ({ row: p.row, fm: p.fm, pm: p.fm * modX })); })()
            : axC ? (() => { const tA = groupPmTableAx(I, axC), modA = groupPmModOf(I); return tA.rows.map(p => ({ row: p.row, fm: p.fm, pm: p.fm * modA })); })() : pmSpec;
          const nPerC = (cDir && cDir.axis === "x") ? Math.max(1, Math.round(I.groupNrows || 1)) : nC;
          const toRes = sol => ({ ok: !!(sol && sol.res && !sol.noConv), headDefl_in: sol && sol.res ? sol.res.y[0] : NaN, sol });
          const eq = eqDeflDistribute({ nPer: pmSpecC.map(() => nPerC), Vpile: c.Plat || 0, init: pmSpecC.map(sp => toRes(caseSolve(sp.pm, c.Plat, axC))),
            solve: (k, V) => toRes(caseSolve(pmSpecC[k].pm, V, axC)) });
          const ncSol = { noConv: true, res: null, why: ["equal-deflection distribution: " + eq.why] };
          const ev = pmSpecC.map((sp, k) => {
            const sol = eq.ok ? eq.res[k].sol : ((eq.failRow == null || eq.failRow === k || !eq.res[k]) ? ncSol : eq.res[k].sol);
            const Vk = eq.V[k] != null ? eq.V[k] : (c.Plat || 0);
            return Object.assign(runOne(sp.pm, Vk, sol, axC), { _sp: sp, _V: Vk });
          });
          const g = pmPickGov(ev.map(e => ({ pm: e._sp.pm, Mmax: e.Mmax, fail: e.latFail,
            // F33: with the equal-deflection distribution every row has the same y0 (to the iteration
            // tolerance), so a service case ranks its rows by M_max (the tie-break), as Module 02 does.
            dc: e.noConv ? Infinity : (c.type === "service" ? (eq.ok ? 0 : (e.y0 != null ? Math.abs(e.y0) : 0)) : Math.max(e.flexR != null && isFinite(e.flexR) ? e.flexR : 0, e.combR != null && isFinite(e.combR) ? e.combR : 0)) })));
          // F33: a row other than the governing one that fails makes the case NG (service: equal y0)
          const out = Object.assign({}, ev[g], { pass: c.type === "service" ? ev[g].pass : ev.every(e => e.pass), pmRow: ev[g]._sp.row, pmFm: ev[g]._sp.fm, pmPm: ev[g]._sp.pm, pmNRows: ev.length, pmV: ev[g]._V,
            ...(cDir ? { pmDir: cDir.axis } : {}),   // F38 (O49): load direction (display)
            ...(cDir && hpWebOn(I) ? { pmHp: { web: hpWebDirOf(I), dir: cDir.axis, ax: hpAxisOfDir(I, cDir.axis) } } : {}),   // F39 (O50): section axis (display)
            pmEq: { ok: eq.ok, it: eq.it, nSolves: eq.nSolves, yCap: eq.yCap, Vtot: eq.Vtot, sumNV: eq.sumNV, spread: eq.spread, failRow: eq.failRow, why: eq.why },
            pmRows: ev.map(e => ({ row: e._sp.row, fm: e._sp.fm, pm: e._sp.pm, V: e._V, Mmax: e.Mmax, y0: e.y0, flexR: e.flexR, combR: e.combR, noConv: e.noConv, pass: e.pass })) });
          delete out._sp; delete out._V; delete out.latFail;
          return out;
        });
        setCaseRes({ rows, at: new Date().toLocaleTimeString(), atISO: new Date().toISOString(), key: window.PileResultsXfer ? PileResultsXfer.key(I) : null });   // PXR: atISO, key (inputs the run used)
      } catch (e) { setCaseRes({ fail: true, msg: e.message }); }
    }, 30);
  }
  // P-M interaction envelope (nominal, fiber section, capacity-range curvature sweep)
  const pmCurve = React.useMemo(() => {
    if (I.lateralSource !== "py") return null;
    try {
      const OD_r2 = I.OD - 2 * (I.corr || 0), ID2 = I.OD - 2 * I.tc;
      const fc2 = Math.max(I.fcGrout, 500);
      const Acas2 = Math.PI / 4 * (OD_r2 * OD_r2 - ID2 * ID2), Acore2 = Math.PI / 4 * ID2 * ID2;
      const Po2 = 0.95 * (fc2 / 1000) * Math.max(Acore2 - I.Ab, 0) + I.fyc * Acas2 + I.fyb * I.Ab;
      const pts = [0, 0.15, 0.35, 0.55, 0.75, 0.9].map(fr2 => {
        const m2 = mphiSection({ Dg: I.OD, Dcore: ID2, casOD: OD_r2, casID: ID2, Es: I.E, fyc: I.fyc, Ab: I.Ab, fyb: I.fyb, fc_psi: fc2, c2: 1.0, epsCrFac: 1.0, P: fr2 * Po2, phiMax: 2.5e-3, nFib: 72 });
        return { P: fr2 * Po2, Mn: Math.max(...m2.Ms) / 12 };
      });
      pts.push({ P: Po2, Mn: 0 });
      return { pts, Po: Po2 };
    } catch (e) { return null; }
  }, [I.lateralSource, I.OD, I.corr, I.tc, I.E, I.fyc, I.Ab, I.fyb, I.fcGrout]);
  const [pcr, setPcr] = React.useState(null);
  usePdPopRuns(I, pcr, caseRes, setPcr, setCaseRes);   // PDPOP
  React.useEffect(() => { setCaseRes(null); }, [I.bklTab, pcr]);   // PDEV: the envelope reads the buckling method and P_cr
  function computePcr() {
    setPcr({ busy: true });
    setTimeout(() => {
      try {
        const S = buildPySetup(pcrAx || undefined);   // F39 (O50): pcrAx = "weak" with the web direction set (Group row)
        // --- helpers to characterize any solve (case-independent) ---
        const maxAbsY = rr => rr.y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        const peakDepthFt = rr => { let iP = 0; rr.y.forEach((v, k) => { if (Math.abs(v) > Math.abs(rr.y[iP])) iP = k; }); return (rr.z[iP] - S.stick_in) / 12; };
        const softOf = rr => {
          if (!(rr.EIfinal && S.EIsecFn)) return null;
          let s = 0, n2 = 0; for (const e of rr.EIfinal) { s += e; n2++; }
          return n2 > 0 ? (s / n2) / (S.EIcasedSel * 1000) : null;
        };
        // ---- Run the full Pcr ramp for ONE load case's loads ----
        // cl = { STL, Plat, Mhead } (compression demand for this case).
        function runOneCasePcr(cl, bklPo_in) {
          const clSTL = cl.STL || 0, clPlat = cl.Plat || 0, clMhead = cl.Mhead || 0;
          const probe = Q => solvePyPile({
            L: S.L_in, nNodes: 100, D: S.D, EIfn: S.EIfn, EIsecFn: S.EIsecFn, soilAt: S.soilAt, zg: S.stick_in,
            // Lateral floor of 0.5 kip keeps the P-delta ramp from starting at exactly
            // zero deflection. FIX (C2): the floor was Math.max(V, 500), which turned a
            // NEGATIVE lateral load into +500 lb. Floor the magnitude, keep the sign.
            Pt: Math.sign(clPlat || 1) * Math.max(Math.abs(clPlat) * 1000, 500), Mt: I.solverHead === "fixed" ? 0 : clMhead * 12000, Qt: Q,
            headFixed: I.solverHead === "fixed", headKrot: I.solverHead === "fixed" ? 0 : (I.pyKrot || 0) * 1000, gPM: pcrGPM, gYM: I.pyYM || 1,
            nSteps: 6, tol: 1e-6, maxIter: 975   // sec 4.4.1 step 1: "avoid early termination"
          });
          // ============================================================
          // HYPERBOLIC BUCKLING RAMP  (LPile Tech Manual sec 4.4.1-4.4.3)
          // ------------------------------------------------------------
          // REPLACES the former 10x-baseline runaway rule + turning-point
          // clause + 1.6x geometric bracket ladder + bisection search.
          //
          // WHY: those were THRESHOLD detectors -- they waited for an event
          // (deflection > 10x baseline, or y turning down). LPile does no such
          // thing. Per sec 4.4.3, buckling capacity "cannot be calculated
          // theoretically... it can only be evaluated approximately by
          // simulating the pre-buckling behavior" and fitting a hyperbola:
          //
          //     Eq 4-2:  P = (y - y0) / (b + a(y - y0))
          //     Eq 4-3:  (y - y0)/P = b + a(y - y0)     [linear: slope a]
          //     Eq 4-4:  Pcr = 1/a                      [the ASYMPTOTE]
          //
          // Pcr is the load the curve APPROACHES BUT NEVER REACHES. It is not
          // on the curve, so there is nothing to bisect toward. On LPILE Ex.23
          // (V=20 kip) the reported Pcr = 9,074 kip lies 1,319 kip BEYOND the
          // last thrust LPILE ever converged at (7,755 kip). The old bisection
          // searched for a crossing that does not exist -- which is why it
          // returned 3,962 kip on a visibly flattening curve (the answer was
          // set by where the bracket ladder ran out, not by the physics).
          //
          // VALIDATED end-to-end against LPILE Ex.23 (Ensoft LPile 2026-13.001):
          //   flat ramp  (V=2 kip):   y and Mmax to 0.01% over 10 thrust levels
          //   curved ramp (V=20 kip): y and Mmax to 0.00% over 20 thrust levels
          //   Pcr = 1/a: 9,074 kip vs LPILE 9,074 kip  (-0.000%)
          //   a within +0.005%, R^2 0.997934 vs LPILE 0.997934
          // ============================================================

          // ---- Ramp cap: 10 x Fy*A (axial structural capacity). ----
          // NOT the answer -- only a runtime bound. The ramp's REAL endpoint is
          // solver non-convergence. Measured on LPILE Ex.23 curved ramp: a cap
          // of 2x Fy*A truncates the ramp at 3,691 kip and the fit then returns
          // 11,421 kip against a true 9,074 kip -- +25.9% UNCONSERVATIVE. Worse,
          // R^2 IMPROVES to 0.9998 while doing it (a short near-straight stub
          // fits a line beautifully and extrapolates to the wrong asymptote), so
          // R^2 cannot be used to police the cap. The asymptote is encoded in the
          // TAIL CURVATURE; cut the tail and the signal is gone.
          // Po is pile-type aware (micropile: fyc*Acas; H-pile: Fy*Ag).
          const Po_kip = (bklPo_in && isFinite(bklPo_in) && bklPo_in > 0) ? bklPo_in : Math.max(clSTL || 50, 20) * 4;
          const capMult = (I.bklCapMult && isFinite(I.bklCapMult) && I.bklCapMult > 0) ? I.bklCapMult : 10;
          const cap = Po_kip * capMult * 1000;                  // lb
          // ---- Thrust increment: 5% of the axial structural capacity ----
          // LPile Tech Manual sec 4.4.1 step 7: "An initial increment size may be
          // 5 percent of the axial structural capacity." (FIX: this was previously
          // cap/50 = 20% of Po -- 4x coarser than the manual. On slender piles with
          // Pcr < ~0.6 Po the ramp got only 2-3 points before jumping onto a
          // post-buckling branch, the sec 4.4.2 sign guard (correctly) stopped it,
          // and the case failed with < 4 points. Measured on the Lyme H-pile
          // scenario, group pile P10: 20% -> no result; 5% -> 10 points, Pcr 593 kip.)
          const dQ0 = 0.05 * Po_kip * 1000;                     // lb
          // ---- sec 4.4.2 remedy: "the axial thrust values were increased in
          // smaller increments". If the ramp terminates with too few points to
          // define the curve, halve the increment and re-run from zero (max 3x,
          // i.e. down to 0.625% Po). ----
          const MIN_PTS = 8, MAX_REFINE = 3;
          const marchRamp = (dQ) => {
            const st = { trace: [], ramp: [], lastConverged: 0, firstFailed: null,
              terminated: false, termReason: null, sgn0: 0 };
            for (let i = 0; dQ * i <= cap + 1e-6; i++) {
              const Q = dQ * i;
              const rr = probe(Q);
              // --- sec 4.4.1 step 1 + non-convergence = the physical endpoint ---
              if (!rr.ok || !isFinite(rr.y[0])) {
                st.trace.push({ phase: "ramp", Q: Q / 1000, diverged: true });
                st.terminated = true; st.termReason = "nonconvergence"; st.firstFailed = Q;
                break;
              }
              const yv = rr.y[0];
              // --- sec 4.4.2 SIGN GUARD ---
              // "the computed lateral deflections should always have the same sign."
              // Fig. 4-8's INCORRECT analysis had y on both sides of zero and the
              // curve folded back to the left. A sign flip means the thrust range
              // has gone too far; truncate here rather than fit through the fold.
              if (i === 0) { st.sgn0 = Math.sign(yv) || 1; }
              else if (Math.sign(yv) !== 0 && Math.sign(yv) !== st.sgn0) {
                st.trace.push({ phase: "ramp", Q: Q / 1000, signflip: true });
                st.terminated = true; st.termReason = "signflip"; st.firstFailed = Q;
                break;
              }
              let iM = 0; rr.M.forEach((m, k) => { if (Math.abs(m) > Math.abs(rr.M[iM])) iM = k; });
              const Mv = Math.abs(rr.M[iM]) / 12000;
              if (!isFinite(Mv)) {
                st.trace.push({ phase: "ramp", Q: Q / 1000, diverged: true });
                st.terminated = true; st.termReason = "nonconvergence"; st.firstFailed = Q;
                break;
              }
              let sv = softOf(rr); if (sv != null && !isFinite(sv)) sv = null;
              const pkv = peakDepthFt(rr);
              st.ramp.push({ Q, y: Math.abs(yv) });
              st.lastConverged = Q;
              st.trace.push({ phase: "ramp", Q: Q / 1000, mult: Po_kip > 0 ? (Q / 1000) / Po_kip : null,
                diverged: false, y0: yv, ymax: maxAbsY(rr), Mmax: Mv, soft: sv,
                peakFt: isFinite(pkv) ? pkv : 0 });
            }
            return st;
          };
          let dQ = dQ0, refineCount = 0;
          let RM = marchRamp(dQ);
          while (RM.terminated && RM.ramp.length < MIN_PTS && refineCount < MAX_REFINE) {
            dQ = dQ / 2; refineCount++;
            RM = marchRamp(dQ);
          }
          const nInc = Math.round(cap / dQ);
          const trace = RM.trace;
          const ramp = RM.ramp;         // converged (P, y) pairs -> the fit
          let lastConverged = RM.lastConverged;   // lb; the sec 4.4.3 governing candidate
          const firstFailed = RM.firstFailed;     // lb; the other side of the termination bracket
          const terminated = RM.terminated;       // did the ramp stop BEFORE the cap?
          const termReason = RM.termReason;       // "nonconvergence" | "signflip" | null
          const sgn0 = RM.sgn0;

          // ============================================================
          // BISECT THE TERMINATION BOUNDARY  (refines Pcr_last only)
          // ------------------------------------------------------------
          // The grid march leaves the true termination boundary somewhere in
          // (lastConverged, firstFailed) -- one full increment wide (5% of Po by
          // default, e.g. ~92 kip on the Ex.23 section; it was 369 kip under the
          // old 20% spacing), so reporting lastConverged surrenders up to a full step of
          // real capacity, and WHERE it lands is an artifact of where the grid
          // happened to fall (it also rescales with Fy*A, so the granularity of
          // Pcr would change with the section -- not defensible in a calc).
          //
          // Unlike Pcr = 1/a, this IS a root: convergence is two-valued and
          // monotone, bracketed by the last success and the first failure.
          // Measured on Ex.23 the flip is SHARP -- 7,846.7 kip converges and
          // 7,848.3 kip fails, a 1.6 kip window -- so this bisects a genuine
          // step function, not solver jitter. Recovers ~1.2% of capacity
          // (curved: 7,753 -> 7,847 kip; flat: 15,876 -> 16,043 kip).
          //
          // SCOPE: this refines the TERMINATION BOUNDARY ONLY. The hyperbolic
          // fit is NOT touched -- a, b, R^2 and Pcr = 1/a are computed from the
          // grid ramp points exactly as validated against LPILE (9,066 vs 9,074
          // kip, R^2 0.998037 vs 0.997934). Adding the refined point to the
          // regression would perturb a fit that already matches LPILE to 0.09%
          // for no benefit. Pcr = 1/a remains an ASYMPTOTE and is never bisected
          // toward -- LPILE's own Pcr sits 1,319 kip beyond any thrust it ever
          // converged at, so there is no crossing there to find. That confusion
          // is exactly what the retired bisection detector was doing wrong.
          // ============================================================
          let Pcr_last_grid = lastConverged;   // pre-refinement, for provenance
          let bisectIters = 0;
          if (terminated && firstFailed != null && firstFailed > lastConverged) {
            const probeOk = Q => {
              const rr = probe(Q);
              if (!rr.ok || !isFinite(rr.y[0])) return false;
              const yv = rr.y[0];
              // A sign flip is a termination condition too (sec 4.4.2): the
              // refined boundary must respect the SAME criteria as the march,
              // or bisection would walk past a fold-back into the region the
              // sign guard exists to exclude.
              if (sgn0 !== 0 && Math.sign(yv) !== 0 && Math.sign(yv) !== sgn0) return false;
              let iM2 = 0; rr.M.forEach((m, k) => { if (Math.abs(m) > Math.abs(rr.M[iM2])) iM2 = k; });
              if (!isFinite(Math.abs(rr.M[iM2]))) return false;
              return true;
            };
            let blo = lastConverged, bhi = firstFailed;
            const tolQ = Math.max((firstFailed - lastConverged) * 5e-4, 1e-3 * 1000); // ~0.05% of window, floor 1 kip
            for (let k = 0; k < 20 && (bhi - blo) > tolQ; k++) {
              const mid = (blo + bhi) / 2;
              if (probeOk(mid)) blo = mid; else bhi = mid;
              bisectIters++;
            }
            lastConverged = blo;
            trace.push({ phase: "bisect", Q: lastConverged / 1000, diverged: false,
              mult: Po_kip > 0 ? (lastConverged / 1000) / Po_kip : null });
          }

          if (ramp.length < 4) {
            return { fail: true, msg: "Buckling ramp produced fewer than 4 converged points even after refining the thrust increment to "
              + fmt(dQ / 1000, 1) + " kip (" + fmt(100 * dQ / 1000 / Math.max(Po_kip, 1), 2) + "% of P\u2092)"
              + (termReason === "signflip" ? " — deflection changed sign (LPile Tech Manual 4.4.2)" : " — solver stopped converging")
              + ". Check geometry, soil, or EI basis." };
          }

          // ---- Hyperbolic fit, Eq. 4-3: (y-y0)/P = b + a*(y-y0), OLS ----
          // The P=0 point defines the origin of the hyperbola (gives 0/0) and is
          // excluded from the regression, exactly as LPILE's fit "originates at y0".
          const y0fit = ramp[0].y;
          const fx = [], fY = [];
          for (const pt of ramp) {
            const dy = pt.y - y0fit;
            if (!(pt.Q > 0) || !(dy > 0)) continue;
            fx.push(dy); fY.push(dy / pt.Q);
          }
          if (fx.length < 3) return { fail: true, msg: "Buckling ramp is degenerate (deflection did not increase with thrust) — cannot fit." };
          let Sx = 0, SY = 0, Sxx = 0, SxY = 0;
          for (let i = 0; i < fx.length; i++) { Sx += fx[i]; SY += fY[i]; Sxx += fx[i] * fx[i]; SxY += fx[i] * fY[i]; }
          const nf = fx.length, den = nf * Sxx - Sx * Sx;
          if (!(Math.abs(den) > 0)) return { fail: true, msg: "Buckling fit is singular — ramp has no curvature." };
          const a_fit = (nf * SxY - Sx * SY) / den;
          const b_fit = (SY * Sxx - Sx * SxY) / den;
          const Ybar = SY / nf;
          let ssRes = 0, ssTot = 0;
          for (let i = 0; i < nf; i++) { const fv = b_fit + a_fit * fx[i]; ssRes += Math.pow(fY[i] - fv, 2); ssTot += Math.pow(fY[i] - Ybar, 2); }
          const R2 = ssTot > 0 ? 1 - ssRes / ssTot : NaN;

          // Eq. 4-4. A non-positive slope means the curve has no asymptote in
          // range (still climbing linearly) -> buckling does not govern.
          const Pcr_hyp = a_fit > 0 ? (1 / a_fit) / 1000 : Infinity;   // kip
          const Pcr_last = lastConverged / 1000;                       // kip

          // ---- sec 4.4.3 GOVERNING RULE ----
          //   Pcr,report = min( 1/a , last converged thrust )
          // Keyed on EARLY TERMINATION OF THE RAMP, not on an Mp screen.
          // Proof from LPILE Ex.23 (V=20 kip): the hyperbolic fit gives 9,074 kip
          // but LPILE stopped converging at 7,755 kip -- the fit is 17.0%
          // UNCONSERVATIVE. And Mmax there reached only 3,882 k-in against
          // Mp ~ 13,490 k-in (Fy 50): THE PLASTIC HINGE WAS NOWHERE NEAR. An Mp
          // comparison alone would NOT have fired. The trigger must be the ramp
          // terminating before the cap. LPILE prints exactly this on that run:
          // "Axial Buckling capacity is limited by the peak axial thrust reached
          // in the buckling analysis."
          let Pcr, govBranch;
          if (terminated && isFinite(Pcr_hyp) && Pcr_last < Pcr_hyp) {
            Pcr = Pcr_last; govBranch = "last_converged";
          } else if (!isFinite(Pcr_hyp)) {
            // Ramp reached the cap with no asymptote in range: buckling does not
            // govern; axial structural capacity does. (LPILE says the same on the
            // FLAT Ex.23 run, where 1/a = 20,508 kip against Fy*A ~ 1,846 kip.)
            return { none: true, ceiling: cap / 1000, Po_kip, capMult, trace,
              rampPts: ramp.length, R2, a_fit, b_fit, y0_hyp: y0fit,
              Pcr_last, terminated, termReason, V_kip: Math.sign(clPlat || 1) * Math.max(Math.abs(clPlat), 0.5) };
          } else {
            Pcr = Pcr_hyp; govBranch = "hyperbolic";
          }

          // "Axial structural capacity governs" screen: an asymptote far above
          // Fy*A is not a buckling result, it is a statement that the pile yields
          // long before it buckles. Warning-only -- Pcr is NOT overridden.
          const axialGoverns = isFinite(Pcr_hyp) && Po_kip > 0 && Pcr_hyp > Po_kip;

          let mode = null;
          // Mode shape probed just under the GOVERNING Pcr. If the hyperbolic
          // branch governs, Pcr is an asymptote the solver cannot evaluate at,
          // so probe the last converged thrust instead.
          { const probeQ = (govBranch === "hyperbolic")
              ? Math.min(Pcr * 1000 * 0.98, lastConverged)
              : lastConverged;
            const rr = probe(probeQ);
            if (rr.ok) { const pk = peakDepthFt(rr); const hf = maxAbsY(rr) > 0 ? Math.abs(rr.y[0]) / maxAbsY(rr) : 1;
              mode = { peakFt: pk, headFrac: hf, interior: hf < 0.5, atQ: probeQ / 1000 }; } }

          // ---- Plot data = THE RAMP ITSELF ----
          // The old code re-solved 15 fresh points between the baseline and
          // 0.985*Pcr and stopped at the "first decline" (a hunt for the
          // turning point the old detector needed). There is no turning point
          // to find: the equilibrium path rises monotonically toward the
          // asymptote and simply stops converging. The ramp already computed
          // every point, so plot those -- no extra solves, and the curve the
          // user sees is exactly the curve that was fitted.
          const hist = trace
            .filter(t => t.phase === "ramp" && !t.diverged && !t.signflip && t.y0 != null)
            .map(t => ({ Q: t.Q, y0: t.y0, Mmax: t.Mmax, soft: t.soft }));
          const y0_base = hist.length ? hist[0].y0 : null;
          const EI_hand = S.EIcasedSel * 1000;
          const KLeq_in = Math.PI * Math.sqrt(EI_hand / (Pcr * 1000));
          const KLeq_ft = KLeq_in / 12;
          // PILE-TYPE AWARE: these fed the hand-calc panel with the CASING section
          // regardless of pile type -- an H-pile run displayed "r = 8.27 in, cased
          // section" and the micropile phi_c. Same leak class as the group-spacing
          // and cap-embedment bugs fixed earlier.
          let Aeff, Ieff;
          if (I.pileType === "hpile") {
            const _h = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
            Aeff = _h.A;
            Ieff = ((pcrAx || I.hpAxis) !== "weak") ? _h.Ix : _h.Iy;
          } else {
            // PDRG (2026-12-24): inner diameter = OD - 2 t_c (corrosion is outside only), as the section used everywhere else; before: OD - 2 corr - 2 t_c
            Aeff = Math.PI / 4 * (Math.pow(I.OD - 2 * (I.corr || 0), 2) - Math.pow(I.OD - 2 * I.tc, 2));
            Ieff = Math.PI / 64 * (Math.pow(I.OD - 2 * (I.corr || 0), 4) - Math.pow(I.OD - 2 * I.tc, 4));
          }
          const r_gyr = Aeff > 0 ? Math.sqrt(Ieff / Aeff) : null;
          const KLr = r_gyr ? KLeq_in / r_gyr : null;
          const phi_c_used = I.pileType === "hpile" ? (I.hpPhiC != null ? I.hpPhiC : 0.60) : (I.phiC || 0.7);
          // ---- FACTORED AXIAL RESISTANCE (AASHTO LRFD 6.9.4.1.1) ----
          // BUG FIXED HERE (calc-affecting): this previously read
          //     phiPn_pcr = phi_c * Pcr
          // i.e. the resistance factor was applied DIRECTLY TO THE ELASTIC
          // BUCKLING LOAD, skipping the column curve. That never yield-limits:
          // on LPILE Ex.23 flat (V=2 kip) it returns 0.7 x 15,873 = 11,111 kip of
          // "resistance" on a pile whose yield load Po = Fy*A is only 1,846 kip --
          // a 6x overstatement. Pcr is an ELASTIC/STABILITY load (Pe); it is not a
          // resistance until it is run through the column curve.
          //
          // Pcr from the ramp IS the Euler-equivalent Pe. Feed it to 6.9.4.1.1:
          //     Po/Pe <= 2.25 :  Pn = 0.658^(Po/Pe) * Po     (inelastic / yield-limited)
          //     Po/Pe >  2.25 :  Pn = 0.877 * Pe             (elastic buckling)
          // As Pe -> infinity (stocky, well-braced), Po/Pe -> 0, 0.658^0 = 1, so
          // Pn -> Po. The curve yield-limits ON ITS OWN -- no special case needed.
          // Pcr is still reported as a BUCKLING value; only the RESISTANCE is capped.
          const Pe_pcr = Pcr;                                   // kip, from the ramp
          const Po_col = (bklPo_in && isFinite(bklPo_in) && bklPo_in > 0) ? bklPo_in : null;
          let Pn_pcr = null, PoPe = null, colBranch = null;
          if (Po_col != null && Pe_pcr > 0) {
            PoPe = Po_col / Pe_pcr;
            if (PoPe <= 2.25) { Pn_pcr = Math.pow(0.658, PoPe) * Po_col; colBranch = "inelastic"; }
            else { Pn_pcr = 0.877 * Pe_pcr; colBranch = "elastic"; }
            if (I.pileType === "hpile") { const _u = hpColPn(hpileSectionForChecks(I), I.E || 29000, I.hpFy || 50, Pe_pcr); Pn_pcr = _u.Pn; }   // HPAE: F_cr·A_eff(F_cr)
          }
          // Yield-limited flag: the column curve has driven Pn to within a few
          // percent of Po, i.e. the section yields essentially before it buckles.
          const yieldLimited = (Pn_pcr != null && Po_col != null) ? (Pn_pcr >= 0.95 * Po_col) : false;
          const phiPn_pcr = Pn_pcr != null ? phi_c_used * Pn_pcr : phi_c_used * Pcr;
          return { Pcr, FS: Pcr / Math.max(clSTL || 1, 1), hist, y0_base, KLeq_ft, EI_hand, r_gyr, KLr,
            trace, mode, phi_c: phi_c_used, phiPn_pcr, FSfactored: phiPn_pcr / Math.max(clSTL || 1, 1),
            caseLoads: { STL: clSTL, Plat: clPlat, Mhead: clMhead },
            // --- column-curve provenance (6.9.4.1.1) ---
            Pe_pcr, Po_col, Pn_pcr, PoPe, colBranch, yieldLimited,
            // --- hyperbolic fit provenance (LPile Tech Manual 4.4.3) ---
            a_fit, b_fit, R2, y0_hyp: y0fit, rampPts: ramp.length,
            Pcr_hyp: isFinite(Pcr_hyp) ? Pcr_hyp : null, Pcr_last, govBranch,
            terminated, termReason, axialGoverns, Po_kip, capMult,
            cap_kip: cap / 1000, nInc, V_kip: Math.sign(clPlat || 1) * Math.max(Math.abs(clPlat), 0.5),
            refineCount, dQ0_kip: dQ0 / 1000,
            // --- termination-boundary bisection provenance ---
            Pcr_last_grid: Pcr_last_grid / 1000, bisectIters,
            dQ_kip: dQ / 1000, firstFailed_kip: firstFailed != null ? firstFailed / 1000 : null };
        }

        // Axial structural capacity Fy*A for the ramp cap. r.buckling.Po is already
        // pile-type aware (micropile: fyc*Acas corroded; H-pile: Fy*Ag on the
        // selected axis) -- see the bklPo derivation in computeAll. Reading I.OD
        // here would silently hand the H-pile a phantom casing area.
        const bklPo_forCap = (r && r.buckling && isFinite(r.buckling.Po) && r.buckling.Po > 0)
          ? r.buckling.Po : null;

        // ---- Compression load cases to sweep. Exclude tension/service. ----
        // Fall back to the active/global load state if no case table exists.
        const allCasesArr = (Array.isArray(cases) && cases.length)
          ? cases.map((c, i) => ({ name: c.name || ("Case " + (i + 1)), type: c.type,
              STL: c.type === "tension" ? 0 : (c.STL || 0), Plat: c.Plat || 0, Mhead: c.Mhead || 0 }))
              .filter(c => c.type !== "tension" && c.type !== "service" && c.STL > 0)
          : [{ name: "active", STL: I.STL || 0, Plat: I.Plat || 0, Mhead: I.solverHead === "fixed" ? 0 : (I.pyMhead || 0) }];
        if (!allCasesArr.length) { setPcr({ fail: true, msg: "No compression load cases to check for buckling." }); return; }

        // Run each case; collect summaries; pick the governing (minimum Pcr).
        const caseSummaries = [];
        let governing = null, govResult = null;
        for (const cl of allCasesArr) {
          const res = runOneCasePcr(cl, bklPo_forCap);
          const summ = { name: cl.name, STL: cl.STL, Plat: cl.Plat, Mhead: cl.Mhead,
            Pcr: res.Pcr != null ? res.Pcr : null, FS: res.FS != null ? res.FS : null,
            phiPn_pcr: res.phiPn_pcr != null ? res.phiPn_pcr : null,
            fail: !!res.fail, none: !!res.none, ceiling: res.ceiling };
          caseSummaries.push(summ);
          // Governing = lowest Pcr among cases that produced one. A failed base
          // solve (diverges at STL) is itself governing-critical, so surface it.
          // PDPC (2026-12-24): the first failed case governs and stays. Before: a later case that solved replaced it, so a pile that is not
          // stable in one case could show the P_cr of another.
          if (res.fail) { if (!govResult || !govResult.fail) { governing = cl; govResult = res; } }
          else if (govResult && govResult.fail) { /* a failed case already governs */ }
          else if (res.Pcr != null) {
            if (!govResult || govResult.none || (govResult.Pcr != null && res.Pcr < govResult.Pcr)) {
              governing = cl; govResult = res;
            }
          } else if (res.none && !govResult) { governing = cl; govResult = res; }
        }

        if (govResult && govResult.fail) { setPcr({ fail: true, msg: (governing ? governing.name + ": " : "") + govResult.msg, caseSummaries }); return; }
        if (govResult && govResult.none) { setPcr({ fail: true, msg: "Ramp reached the cap (" + fmt(govResult.ceiling, 0) + " kip = " + fmt(govResult.capMult, 0) + "\u00d7 F\u1d67A) with no asymptote in range \u2014 the pile does not buckle below that thrust, so axial structural capacity governs, not buckling.", caseSummaries }); return; }

        // Governing case result becomes the primary payload; attach the sweep.
        const Pcr = govResult.Pcr;
        const phiPn_buck_simpl = (r && r.buckling && r.buckling.phiPn_buck) || null;
        const belowSimplified = phiPn_buck_simpl != null && govResult.phiPn_pcr < phiPn_buck_simpl;
        const noUnbraced = !((I.LuFree || 0) > 0) && !((I.solverFree || 0) > 0);
        const Lphys = (I.solverFree || 0) > 0 ? (I.solverFree || 0) : 0;
        setPcr({ ok: true, Pcr, FS: govResult.FS, hist: govResult.hist, y0_base: govResult.y0_base,
          // Void actually modelled by the ramp -- so the user can confirm the declared
          // scour/void length reached the p-y model (it previously did not).
          voidBelowGrade_ft: S.unsupBelowGrade_in / 12, LuModelled_ft: S.Lu_ft,
          KLeq_ft: govResult.KLeq_ft, EI_hand: govResult.EI_hand, r_gyr: govResult.r_gyr, KLr: govResult.KLr,
          Lphys, trace: govResult.trace, mode: govResult.mode,
          phi_c: govResult.phi_c, phiPn_pcr: govResult.phiPn_pcr, FSfactored: govResult.FSfactored,
          phiPn_buck_simpl, belowSimplified, noUnbraced, plat: govResult.caseLoads.Plat,
          // --- hyperbolic fit provenance (LPile Tech Manual 4.4.3) ---
          a_fit: govResult.a_fit, b_fit: govResult.b_fit, R2: govResult.R2,
          y0_hyp: govResult.y0_hyp, rampPts: govResult.rampPts,
          Pcr_hyp: govResult.Pcr_hyp, Pcr_last: govResult.Pcr_last,
          govBranch: govResult.govBranch, terminated: !!govResult.terminated,
          termReason: govResult.termReason, axialGoverns: !!govResult.axialGoverns,
          Po_kip: govResult.Po_kip, capMult: govResult.capMult,
          refineCount: govResult.refineCount, dQ0_kip: govResult.dQ0_kip,
          // --- column-curve provenance (6.9.4.1.1) ---
          Pe_pcr: govResult.Pe_pcr, Po_col: govResult.Po_col, Pn_pcr: govResult.Pn_pcr,
          PoPe: govResult.PoPe, colBranch: govResult.colBranch,
          yieldLimited: !!govResult.yieldLimited,
          // --- termination-boundary bisection provenance ---
          Pcr_last_grid: govResult.Pcr_last_grid, bisectIters: govResult.bisectIters,
          dQ_kip: govResult.dQ_kip, firstFailed_kip: govResult.firstFailed_kip,
          cap_kip: govResult.cap_kip, nInc: govResult.nInc, V_kip: govResult.V_kip,
          caseSummaries, governingCase: governing ? governing.name : null, nCases: allCasesArr.length,
          ...(pcrAx ? { hpAx: pcrAx } : {}),   // F39 (O50): ramp about the weak axis (web direction set)
          at: { STL: govResult.caseLoads.STL, Plat: govResult.caseLoads.Plat, Mhead: govResult.caseLoads.Mhead, eiVar: !!I.pyEIvar, head: I.solverHead } });
      } catch (e) { setPcr({ fail: true, msg: e.message }); }
    }, 30);
  }
  // F29: the computeAll options for one p-y result (the pre-F29 body of the r memo, unchanged);
  // used for the active-case result r and, with the per-row toggle on, for every row.
  // F33: Iv = the inputs of the solve (a row's own shear Plat); omitted -> I (unchanged).
  const rOptsFor = (pyRes, Iv = I) => {
    // moment at the casing tip depth (for the casing-extension check)
    const tipBelow = Math.max((I.Lcased || 0) - (I.solverFree || 0), 0);
    const idx = Math.min(Math.max(Math.round((tipBelow - solved.z[0]) / solved.dz), 0), solved.M.length - 1);
    const Mtip = Math.abs(solved.M[idx]);
    const pyOK = pyRes && pyRes.ok, linOn = I.lateralSource === "solver";
    // F43 (O3): uncased-flexure demand = max |M| below the casing tip (see belowTipDemand)
    const Mbel = belowTipDemand(I, pyOK ? pyRes : null, solved, lpileParse);
    // p-y deflection-matched equivalent cantilever for buckling (P-delta inherent:
    // the p-y solve carries the axial thrust in the governing equation).
    let pyMatchedLf = null;
    if (pyOK) pyMatchedLf = pyMatchedLfOf(I, Iv.Plat, pyRes.headDefl_in, pyRes.EIcased_used, I.pyMhead);   // PDLF
    // PDVU: the largest shear along the pile: p-y, or the slope of the linear estimate's moment diagram; typed-in moments: head shear only
    const vPk = (() => { const o = { pyVmax: null, zVmax: null };
      if (pyOK) pyRes.records.forEach(q => { if (o.pyVmax == null || Math.abs(q.shear) > o.pyVmax) { o.pyVmax = Math.abs(q.shear); o.zVmax = q.depth - (I.solverFree || 0); } });
      else if (linOn) { o.pyVmax = solved.Vmax; o.zVmax = solved.zVmax; }
      return o; })();
    return {
      layered: !!activeLayers,
      solvedFixity: pyOK && pyRes.fixity != null ? pyRes.fixity : solved.depthFixity,
      // Reference-only: 2nd moment zero-crossing (null when the moment never
      // reverses twice). NOT used in any structural check — see the buckling module.
      zFix2: pyOK ? pyRes.zFix2 : solved.zFix2,
      zFix2Src: pyOK ? "nonlinear p-y" : "linear Winkler",
      zMomentDecay: pyOK && pyRes.zMomentDecay != null ? pyRes.zMomentDecay : solved.zMomentDecay,
      Mtip: pyOK ? pyRes.Mtip_kft : Mtip,
      Mbelow: Mbel.M, zMbelow: Mbel.z, MbelowSrc: Mbel.src,
      // F44 (O35): Extreme Event phi when the active case is an Extreme case (as the envelope)
      extremePhi: !!(cases[activeIdx] && (cases[activeIdx].type === "extreme" || cases[activeIdx]._ee)),   // PUPE
      Mmax_kft: pyOK ? pyRes.Mmax_kft : solved.Mmax_kft,
      ...vPk,   // PDVU
      // PDLE (2026-12-31): the linear estimate's own moment feeds the checks. Before: null, so they used the typed Mmax (default 17.5 kip-ft).
      pyMmax: pyOK ? pyRes.Mmax_kft : linOn ? solved.Mmax_kft : null,
      linear: linOn ? { EI: linEIft, EIun: linEIprof ? EI_uncased_kipin2 / 144 : null, L: analysisDepth, P: Iv.Plat || 0, Mh: I.pyMhead || 0, Krot: I.pyKrot || 0, e: I.solverFree || 0, head: I.solverHead,
        Mhead: solved.Mhead, Mgrade: solved.Mgrade, Mmax: solved.Mmax_kft, zMmax: solved.zMmax, y0: solved.headDefl_in } : null,
      pyMatchedLf,
      // Live nonlinear P-crit (kip) from the ramp, when it has been run.
      // Feeds the "pcrit" buckling method tab; null until Compute Pcr is pressed.
      pcrKip: (pcr && pcr.ok && isFinite(pcr.Pcr) && pcr.Pcr > 0) ? pcr.Pcr : null,
      // Combined-loading stability signals (always-on, from the normal p-y run):
      pyActive: I.lateralSource === "py",
      pyConverged: pyOK,
      pyStabMsg: (pyRes && !pyRes.ok) ? pyRes.msg : null,
      // F22 (O33): the p-y solve (with its adaptive retry) did not converge -> lateral checks NG
      pyNoConv: !!(pyRes && pyRes.noConv),
      pyNoConvWhy: (pyRes && pyRes.noConv) ? pyRes.why : null,
      // F21 (O29): the group case of the active Group row, for the Module 11 / report 11
      // distribution (null when the active row is a manual case). Display only.
      capCaseId: (cases[activeIdx] && cases[activeIdx]._fromGroup && cases[activeIdx]._groupCaseId != null) ? cases[activeIdx]._groupCaseId : null,
      capDlMin: !!(cases[activeIdx] && cases[activeIdx]._dlMin)   // PUP: the active Group row is an uplift row at γDC 0.90
    };
  };
  // F29: per-row group p-multipliers -- evaluate each row's solve with the same options as r,
  // pick the governing row (max D/C on the lateral-dependent checks: flexure, combined;
  // a row that did not converge governs (NG); ties -> larger Mmax, then smaller p-multiplier).
  // Its p-y result becomes pyRes, so Modules 02 / 04 / 05, the graphs and the report show
  // the governing row's solution; pyRes.pmAuto carries the per-row table.
  const pyRowsEval = useMemo(() => {
    if (pyBiaxRaw && pyBiaxRaw.hp) {
      // F39 (O50): biaxial H-pile Group row, web direction set -- every pile checked about both
      // section axes (x-share about the x-load axis, y-share about the y-load axis; computeAll
      // twice, the group geometry of the selected axis), combined with the AASHTO 6.9.2.2.1
      // biaxial interaction (hpBiaxCombine); the governing pile by pmPickGov (as F36).
      const B = pyBiaxRaw.B, t = pyBiaxRaw.tbl, H = pyBiaxRaw.hp;
      const ncRes = { ok: false, noConv: true, msg: PY_NC_MSG, why: ["biaxial equal-deflection distribution: " + B.why] };
      const ev = B.piles.map(p => {
        const resX = p.resX || ncRes, resY = p.resY || ncRes;
        const Ix = Object.assign({}, hpIAxis(I, H.axX), { Plat: p.Vx }), Iy = Object.assign({}, hpIAxis(I, H.axY), { Plat: p.Vy });
        const Rx = computeAll(Ix, Object.assign(rOptsFor(resX, Ix), { grpI: I })), Ry = computeAll(Iy, Object.assign(rOptsFor(resY, Iy), { grpI: I }));
        const C = hpBiaxCombine(Rx, Ry, !!(resX && resX.ok), !!(resY && resY.ok), resX.headDefl_in, resY.headDefl_in, I.STL || 0);
        const res = C.govAx === "x" ? resX : resY;
        return Object.assign({}, p, { res, resX, resY, R: hpBiaxR(C.govAx === "x" ? Rx : Ry, C, H.axX, H.axY), row: p.label, C,
          noConv: C.noConv, flexR: C.flexR, combR: C.combR, latPass: C.latPass, dc: C.dc, Mmax: C.noConv ? null : res.Mmax_kft, y0: C.y0, ngParts: C.ngParts, shearOK: C.shearOK, fail: C.fail });
      });
      const g = pmPickGov(ev);
      const otherNG = ev.filter((e, k) => k !== g && (!e.latPass || !e.shearOK)).map(e => ({ row: e.label, parts: e.ngParts }));
      const Dx = H.axX === "weak" ? I.hpD : I.hpBf, Dy = H.axY === "weak" ? I.hpD : I.hpBf;
      const gX = ev[g].C.govAx === "x";
      const info = { rows: [], otherNG,
        biax: { ok: B.ok, why: B.why, VxP: B.VxP, VyP: B.VyP, nR: B.nR, nC: B.nC, fmX: B.fmX, fmY: B.fmY, eqX: B.eqX, eqY: B.eqY, nSolves: B.nSolves, hp: H,
          piles: ev.map(e => ({ id: e.id, label: e.label, kX: e.kX, kY: e.kY, fmX: e.fmX, fmY: e.fmY, fm: e.fm, pm: e.pm, pmX: e.pmX, pmY: e.pmY, Vx: e.Vx, Vy: e.Vy, V: e.V,
            Mmax: e.Mmax, y0: e.y0, flexR: e.flexR, combR: e.combR, noConv: e.noConv, latPass: e.latPass, shearOK: e.shearOK, ngParts: e.ngParts,
            Mux: e.C.noConv ? null : e.C.Mux, Muy: e.C.noConv ? null : e.C.Muy, yX: e.C.yX, yY: e.C.yY, flexRx: e.C.flexRx, flexRy: e.C.flexRy, mx: e.C.mx, my: e.C.my, govAx: e.C.govAx })) },
        // the displayed solve is the governing axis's: its share V, f_m and p-multiplier
        eq: { ok: B.ok, biax: true }, govV: gX ? ev[g].Vx : ev[g].Vy, hpGovAx: gX ? "x" : "y",
        gov: g, govRow: ev[g].label, govFm: gX ? ev[g].fmX : ev[g].fmY, govPm: gX ? ev[g].pmX : ev[g].pmY, mod: pyBiaxRaw.mod, src: t.src, srcLabel: t.srcLabel,
        nRows: ev.length, s_dia: t.s_dia, Blbl: t.Blbl, belowTable: t.belowTable, aboveTable: t.aboveTable };
      // the displayed solve is the governing pile's governing axis; the large-deflection warning
      // reads the resultant head deflection against the smaller p-y width of the two axes
      const pr = Object.assign({}, ev[g].res, { pmAuto: info, hpAx: ev[g].C.govAx === "x" ? H.axX : H.axY, warnY0: ev[g].y0, warnD: Math.min(Dx, Dy) });
      return { pyRes: pr, R: otherNG.length ? Object.assign({}, ev[g].R, { allPass: false, pmOtherRowNG: otherNG }) : ev[g].R, info };
    }
    if (pyBiaxRaw) {
      // F36 (O47): biaxial Group row -- every pile at its resultant V = sqrt(Vx^2 + Vy^2) of the
      // two per-direction distributions, p-multiplier = min(row f_m,x, f_m,y) x modifier; the
      // governing pile by the same rule as the rows (pmPickGov, with F35).
      const B = pyBiaxRaw.B, t = pyBiaxRaw.tbl;
      const ncRes = { ok: false, noConv: true, msg: PY_NC_MSG, why: ["biaxial equal-deflection distribution: " + B.why] };
      const ev = B.piles.map(p => {
        const res = p.res || ncRes;
        const Irow = Object.assign({}, I, { Plat: p.V });
        const R = computeAll(Irow, rOptsFor(res, Irow));
        return Object.assign({}, p, { res, R, row: p.label }, pmRowSummary(R, res, Irow));
      });
      const g = pmPickGov(ev);
      const otherNG = ev.filter((e, k) => k !== g && (!e.latPass || !e.shearOK)).map(e => ({ row: e.label, parts: e.ngParts }));
      const info = { rows: [], otherNG,
        biax: { ok: B.ok, why: B.why, VxP: B.VxP, VyP: B.VyP, nR: B.nR, nC: B.nC, fmX: B.fmX, fmY: B.fmY, eqX: B.eqX, eqY: B.eqY, nSolves: B.nSolves,
          piles: ev.map(e => ({ id: e.id, label: e.label, kX: e.kX, kY: e.kY, fmX: e.fmX, fmY: e.fmY, fm: e.fm, pm: e.pm, Vx: e.Vx, Vy: e.Vy, V: e.V,
            Mmax: e.Mmax, y0: e.y0, flexR: e.flexR, combR: e.combR, noConv: e.noConv, latPass: e.latPass, shearOK: e.shearOK, ngParts: e.ngParts })) },
        eq: { ok: B.ok, biax: true }, govV: ev[g].V,
        gov: g, govRow: ev[g].label, govFm: ev[g].fm, govPm: ev[g].pm, mod: pyBiaxRaw.mod, src: t.src, srcLabel: t.srcLabel,
        nRows: ev.length, s_dia: t.s_dia, Blbl: t.Blbl, belowTable: t.belowTable, aboveTable: t.aboveTable };
      return { pyRes: Object.assign({}, ev[g].res, { pmAuto: info }), R: otherNG.length ? Object.assign({}, ev[g].R, { allPass: false, pmOtherRowNG: otherNG }) : ev[g].R, info };
    }
    if (!pyRowsRaw) return null;
    // F33: each row is checked with its own shear V_k (Plat) from the equal-deflection distribution
    const ev = pyRowsRaw.rows.map(rw => {
      // F39 (O50): pyRowsRaw.ax = the section axis of this single-direction Group row (web direction set)
      const Irow = Object.assign({}, I, { Plat: rw.V }, pyRowsRaw.ax ? { hpAxis: pyRowsRaw.ax } : {});
      const R = computeAll(Irow, pyRowsRaw.ax ? Object.assign(rOptsFor(rw.res, Irow), { grpI: I }) : rOptsFor(rw.res, Irow));
      return Object.assign({}, rw, { R }, pmRowSummary(R, rw.res, Irow));
    });
    const g = pmPickGov(ev);
    const eq = pyRowsRaw.eq;
    // F33: with the equal-deflection distribution the governing row (max D/C) need not be the row
    // whose lateral checks fail (e.g. the leading row has the largest moment, the trailing row the
    // deepest moment decay, i.e. the casing-extension check). A row other than the governing one
    // with a lateral-dependent check NG (or H-pile shear NG) makes the overall result NG.
    const otherNG = ev.filter((e, k) => k !== g && (!e.latPass || !e.shearOK)).map(e => ({ row: e.row, parts: e.ngParts }));
    const info = { rows: ev.map(e => ({ row: e.row, fm: e.fm, pm: e.pm, Mmax: e.Mmax, y0: e.y0, flexR: e.flexR, combR: e.combR, noConv: e.noConv, latPass: e.latPass,
        n: e.n, V: e.V, share: (eq && Math.abs(eq.Vtot) > 1e-12 && e.V != null) ? e.n * e.V / eq.Vtot : null, ngParts: e.ngParts, shearOK: e.shearOK })),
      otherNG,
      eq: eq ? { ok: eq.ok, it: eq.it, nSolves: eq.nSolves, yCap: eq.yCap, Vtot: eq.Vtot, sumNV: eq.sumNV, spread: eq.spread, tolRel: eq.tolRel, tolAbs: eq.tolAbs, failRow: eq.failRow, why: eq.why, Vpile: I.Plat || 0, N: eq.N } : null,
      govV: ev[g].V,
      gov: g, govRow: ev[g].row, govFm: ev[g].fm, govPm: ev[g].pm, mod: pyRowsRaw.mod, src: pyRowsRaw.tbl.src, srcLabel: pyRowsRaw.tbl.srcLabel,
      // F38 (O49): load direction of a single-direction Group row (display: which line of piles is row 1)
      dir: actDir ? { axis: actDir.axis, V: actDir.V, nR: Math.max(1, Math.round(I.groupNrows || 1)), nC: Math.max(1, Math.round(I.groupNcols || 1)), explicit: Array.isArray(I.groupPiles) && I.groupPiles.length > 0 } : null,
      govLbl: actDir ? pmRowLbl(ev[g].row, actDir.axis) : null,
      nRows: pyRowsRaw.tbl.nRows, s_dia: pyRowsRaw.tbl.s_dia, Blbl: pyRowsRaw.tbl.Blbl, belowTable: pyRowsRaw.tbl.belowTable, aboveTable: pyRowsRaw.tbl.aboveTable,
      // F39 (O50): web direction set -> the section axis this direction bends (display)
      ...(actHpWeb && actDir ? { hpAx: { web: actHpWeb, dir: actDir.axis, ax: hpAxisOfDir(I, actDir.axis) } } : {}) };
    return { pyRes: Object.assign({}, ev[g].res, { pmAuto: info }, pyRowsRaw.ax ? { hpAx: pyRowsRaw.ax } : {}), R: otherNG.length ? Object.assign({}, ev[g].R, { allPass: false, pmOtherRowNG: otherNG }) : ev[g].R, info };
  }, [I, activeLayers, solved, pyRowsRaw, pyBiaxRaw, pcr, actDir && actDir.axis, actDir && actDir.V, actHpWeb, lpileParse, frameSig]);
  const pyRes = pyRowsEval ? pyRowsEval.pyRes : pyResSingle;
  pdRaw(I);   // PDSB
  const r = useMemo(() => {
    if (pyRowsEval) return pyRowsEval.R;
    return computeAll(I, rOptsFor(pyRes));
  }, [I, activeLayers, solved, pyRes, pcr, pyRowsEval, lpileParse, frameSig]);   // F43: lpileParse (uncased demand, Input Mmax)
  // PDNB (2026-11-12): input errors (negative / zero where invalid). While any is listed the results are withheld (display only;
  // r is still computed, nothing stored changes). negMap feeds the field marks (PdNegCtx).
  const negErr = useMemo(() => pdNegCheck(I, r), [I, r]);
  const negMap = useMemo(() => { const m = {}; negErr.forEach(x => { m[x.ck] = x; }); return m; }, [negErr]);
  const negBlk = negErr.length > 0;
  const goNeg = ck => {   // the banner's links: show the rail tab that holds the field, then focus it
    const el = document.querySelector('aside.input-rail [data-pdneg="' + ck + '"]') || document.querySelector('[data-pdneg="' + ck + '"]'); if (!el) return;
    const sec = el.closest("aside.input-rail > [data-rtab]"); if (sec) setRailTab(sec.getAttribute("data-rtab"));
    setTimeout(() => { el.scrollIntoView({ block: "center" }); el.focus(); }, 0);
  };
  // PXR (2026-10-20): the pile results hand-off (channel pileResults) reads the live results; no effect on any result
  React.useEffect(() => { if (window.PileResultsXfer) PileResultsXfer.note({ I, r, pyRes, caseRes, cases, blocked: negBlk }); });
  return React.createElement(PdNegCtx.Provider, { value: negMap }, /*#__PURE__*/React.createElement("div", {
    className: "min-h-screen text-[var(--ink)]"
  }, negBlk ? /*#__PURE__*/React.createElement("div", { className: "print-only" },   // PDBL: the print without the Report (no internet for its files) withholds the results too
    React.createElement("b", null, pdNegHead(negErr) + " \u2014 results withheld"), React.createElement("ul", null, negErr.map(x => React.createElement("li", { key: x.ck }, pdNegMsg(x))))) : /*#__PURE__*/React.createElement(PdPrintHost, {   // PDSP
    I: I,
    r: r,
    caseRes: caseRes,
    pyRes: pyRes,
    pcr: pcr,
    sel: rptSel,
    gfx: { solved: solved, activeLayers: activeLayers, pyDepths: pyDepths, ei: { EI: EI, EI_uncased_kipin2: EI_uncased_kipin2 }, actType: (cases[activeIdx] || {}).type }
  }), /*#__PURE__*/React.createElement("div", {
    className: "app-shell"
  }, /*#__PURE__*/React.createElement("header", {
    className: "pd-hdr"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-hdr-in"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-titleRow"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-titleCol"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "pd-h1"
  }, "Pile Designer"), /*#__PURE__*/React.createElement("div", {   // PDLY (2026-12-31): one code line, as Steel Bridge Design; the status is in the check summary only
    className: "pd-byline"
  }, pdTypeName(I), " \u00b7 ", pdCodeLine(I)), /*#__PURE__*/React.createElement("a", {
    href: "../../tools.html",
    target: "_top",
    title: "Open the list of all tools",
    className: "pd-alltools no-print"
  }, "\u2190 All tools")), /*#__PURE__*/React.createElement("div", {
    className: "pd-hdrRight"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-hdrBtns no-print"
  }, /*#__PURE__*/React.createElement("a", {   // PDHD (2026-11-05): read-only project line; opens the Project tab (display only)
    href: "#", id: "hdrProj", className: "pd-hdrProj", hidden: true,   // STDS-P: hidden (the chip names the project; the title block is in the Project tab)
    title: "Project and job no.: edit them in the Project input tab",
    onClick: e => { e.preventDefault(); pdGoTitleBlock(setRailTab); }
  }, "Project: ", /*#__PURE__*/React.createElement("span", { id: "hdrProjTxt" }, (() => { const pv = pileProjShareValues(I), t = [pv.projName, pv.projNum].map(x => String(x == null ? "" : x).trim()).filter(Boolean).join(" \u00b7 ");
    return t || /*#__PURE__*/React.createElement("span", { className: "hdrNone" }, "(untitled: enter it in the Project tab)"); })())), /*#__PURE__*/React.createElement("button", {
    type: "button", ref: pdUndoRef, "data-sp": "1", disabled: true,
    title: "Undo the last input change (Ctrl+Z)"
  }, "Undo"), /*#__PURE__*/React.createElement("button", {
    type: "button", ref: pdRedoRef, "data-sp": "1", disabled: true,
    title: "Redo (Ctrl+Y or Ctrl+Shift+Z)"
  }, "Redo"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setDocsOpen(true), "data-pd-meth": "1",
    title: "How this tool checks the pile: methodology and code path"
  }, "Methodology & code path")))))), /*#__PURE__*/React.createElement(PdProseFold, null), /*#__PURE__*/React.createElement(PdNotesBar, { negBlk: negBlk, negErr: negErr, goNeg: goNeg, r: r, loadNotes: loadNotes, dismiss: () => setLoadNotes([]) }), /*#__PURE__*/React.createElement("div", {
    className: "pdsp-grid" + (pdspColl ? " pdsp-coll" : ""), ref: pdFrame
  }, React.createElement(PdDashCol, { negBlk: negBlk, negErr: negErr, r: r, I: I, pyRes: pyRes, coll: pdspColl, setColl: setPdspColl, caseLabel: (cases && cases[activeIdx]) ? (cases[activeIdx].name || ("Case " + (activeIdx + 1))) : null }),   // PDSP
  /*#__PURE__*/React.createElement("aside", {
    className: "input-rail no-print", "aria-label": "Inputs"
  }, /*#__PURE__*/React.createElement(RailTabs, { tab: railTab, setTab: setRailTab, pileType: I.pileType }), /*#__PURE__*/React.createElement(PdTypeCard, { I: I, set: set }), /*#__PURE__*/React.createElement("div", { "data-rtab-fixed": "project", id: "pdPrjBlock" }, /*#__PURE__*/React.createElement(Panel, {   // STDS-P (2026-11-06): the standard "Save and open" card (PDLIB); was "Project file" and "Project library" further down
    title: "Save and open",
    sub: "This browser \u00b7 GitHub (Cloud sync) \u00b7 .json file",
    collapsible: false
  }, /*#__PURE__*/React.createElement("div", { ref: pdPbHost, id: "pdPbHost" })), /*#__PURE__*/React.createElement(Panel, {   // PDHD (2026-11-05): the title block and Use / Share, moved here from the header
    title: "Title block",
    sub: "Printed on the report \u00b7 shared with the other tools",
    collapsible: false
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-projGrid"
  }, /*#__PURE__*/React.createElement(HdrField, {
    label: "Project",
    value: I.projName,
    onChange: v => setStr('projName', v)
  }), /*#__PURE__*/React.createElement(HdrField, {
    label: "Subject",
    value: I.projSubject,
    onChange: v => setStr('projSubject', v),
    wide: true
  }), /*#__PURE__*/React.createElement(HdrField, {
    label: "Job no.",
    value: I.projNum,
    onChange: v => setStr('projNum', v)
  }), /*#__PURE__*/React.createElement(HdrField, {
    label: "Prepared by",
    value: I.projBy,
    onChange: v => setStr('projBy', v)
  }), /*#__PURE__*/React.createElement(HdrField, {
    label: "Checked by",
    value: I.projChk,
    onChange: v => setStr('projChk', v)
  }), /*#__PURE__*/React.createElement(HdrField, {
    label: "Client",
    value: I.projClient || "",
    onChange: v => setStr('projClient', v)
  }), /*#__PURE__*/React.createElement(HdrField, {
    label: "Date",
    value: I.projDate || "",
    placeholder: "Date (blank = today)",
    onChange: v => setStr('projDate', v)
  })), /*#__PURE__*/React.createElement("p", { className: "pd-prjHint" }, "Printed on the report cover, running header and footer.")), /*#__PURE__*/React.createElement(PdHandoffsPanel, { I, setI, setRailTab, useBtn: /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => {
        const patch = ProjMetaUI.use(PILE_PROJ_MAP, I, "pileDesigner");
        if (patch) setI(s => ({
          ...s,
          ...patch
        }));
      },
      title: "Fill the project info from project info shared by another tool"
    }, "Use shared project info"), shareBtn: /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => ProjMetaUI.share(PILE_PROJ_MAP, pileProjShareValues(I), "Pile Designer", "Pile Designer.html"),
      title: "Make this project info available to the other tools"
    }, "Share project info") })), /*#__PURE__*/React.createElement(Panel, {
    title: "Project Info",
    sub: "Project, job no., subject, by / chk: in the Title block above"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] text-slate-500 leading-snug"
  }, I.pileType === "iab"
    ? "Integral-abutment mode takes the gravity load per pile in the Abutment tab; the abutment calculator's integral-abutment data (an Integral abutment) is pulled there. Foundation load cases are not used in this mode."
    : ["Foundation loads from the abutment calculator or Bridge Substructure Loading are pulled with the Hand-offs card above into the ", /*#__PURE__*/React.createElement("button", { key: "b", type: "button", onClick: () => gotoLoadsTab(setRailTab), className: "underline text-[var(--blueprint2)]" }, "Loads & group tab \u2192")])), /*#__PURE__*/(I.pileType === "iab") && /*#__PURE__*/React.createElement(Panel, {
    title: "Integral Abutment Pile \u2014 Simplified Method"
  }, /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-2 leading-snug pdNL" }, pdNL("MassDOT Bridge Manual Part I §3.10.11.", [["Inputs:", "pick the section, MassDOT soil type, and skew; enter the factored gravity load per pile (DL+LL)."], ["Capacity", "is read from Tables 3.10.11-2/-3 (thermal & skew effects pre-computed)."]])),
    /*#__PURE__*/React.createElement("div", { className: "mb-2 pb-2 border-b border-slate-200 no-print" },
      // HOC (2026-11-10): Pull from Abutment, Import hand-off (JSON) and Send results to the abutment are in the Project tab's Hand-offs card
      /*#__PURE__*/React.createElement("div", { className: "text-[9.5px]" }, "Send/receive data: ", /*#__PURE__*/React.createElement("button", { type: "button", className: "pd-hoLink underline text-[var(--blueprint2)]", "data-go-ho": "1", onClick: () => window.pdGotoHo && window.pdGotoHo() }, "Project tab \u2192 Hand-offs")),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-400 leading-snug mt-1" }, "From the abutment calculator with the abutment type Integral (its Tab 10). Fields set from the hand-off are marked (amber) until you change them."),
      I.foundationSrc && I.foundationSrc.target === "iab" && /*#__PURE__*/React.createElement("div", { id: "pfxSrcIab", className: "text-[9px] text-slate-500 italic leading-snug mt-1" }, PileFoundationXfer.sourceLine(I)),
      null),
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3 mb-2" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Pile section"),
        /*#__PURE__*/React.createElement("select", { className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300 bg-white" + PileFoundationXfer.mkCls(I, 'iabSection'), title: PileFoundationXfer.mkTip(I, 'iabSection'), value: I.iabSection, onChange: e => set('iabSection', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "HP10X57" }, "HP10\u00d757"),
          /*#__PURE__*/React.createElement("option", { value: "HP12X84" }, "HP12\u00d784"))),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Grade / Fy"),
        /*#__PURE__*/React.createElement("input", { type: "text", disabled: true, className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-200 bg-slate-100 text-slate-500", value: "Grade 50 (Fy = 50 ksi)" }))),
    /*#__PURE__*/React.createElement("div", { className: "mb-2" },
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "MassDOT soil type (Table 3.10.11-1)"),
      /*#__PURE__*/React.createElement("select", { className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300 bg-white" + PileFoundationXfer.mkCls(I, 'iabSoilType'), title: PileFoundationXfer.mkTip(I, 'iabSoilType'), value: I.iabSoilType, onChange: e => set('iabSoilType', parseInt(e.target.value)) },
        MASSDOT_IAB.soils.map(s => /*#__PURE__*/React.createElement("option", { key: s.i, value: s.i }, s.i + " \u00b7 " + s.name)))),
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3 mb-2" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Skew angle ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(\u00b0, \u226430)")),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabSkew'), title: PileFoundationXfer.mkTip(I, 'iabSkew'), value: I.iabSkew || 0, onChange: e => set('iabSkew', parseFloat(e.target.value) || 0) })),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Geotech length ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(ft)")),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabGeoLength", className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300", value: I.iabGeoLength || 0, onChange: e => set('iabGeoLength', parseFloat(e.target.value) || 0) }))),
    // PDA-IAB2 (2026-10-21): designed pile length below the cap (from the abutment calculator); checked against the required length
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3 mb-2 items-end" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Designed pile length below the cap ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(ft; 0 = not entered)")),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", id: "iabLpile", className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabLpile'), title: PileFoundationXfer.mkTip(I, 'iabLpile'), value: I.iabLpile || 0, onChange: e => set('iabLpile', Math.max(parseFloat(e.target.value) || 0, 0)) })),
      !negBlk && r.iab && /*#__PURE__*/React.createElement("div", { className: "text-[9px] pb-1", style: { color: !r.iab.lenChk ? "#64748b" : r.iab.lenChk.pass ? "#2f6f3e" : "#b23b3b" } },
        r.iab.lenChk ? (r.iab.lenChk.pass ? "\u2713 " : "\u2717 ") + "required L = max(L_geo, L_f + 5) = " + fmt(r.iab.lenChk.req, 1) + " ft " + (r.iab.lenChk.pass ? "\u2264" : ">") + " designed " + fmt(r.iab.lenChk.des, 1) + " ft (\u00a73.10.11.2)" : "required L = " + fmt(r.iab.reqLength, 1) + " ft (no designed length: not checked)")),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1 mt-1" }, "Gravity load per pile (unfactored)"),
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3 mb-1" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Dead load DL ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(kip)")),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabDL", className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabDL'), title: PileFoundationXfer.mkTip(I, 'iabDL'), value: I.iabDL || 0, onChange: e => set('iabDL', parseFloat(e.target.value) || 0) })),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Live load LL ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(kip)")),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabLL", className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabLL'), title: PileFoundationXfer.mkTip(I, 'iabLL'), value: I.iabLL || 0, onChange: e => set('iabLL', parseFloat(e.target.value) || 0) }))),
    // ABPX2: DW per pile at γDW, and η
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1" },
      [["iabDW", "DW (wearing surface, utilities)", "kip", 0], ["iabGammaDW", "\u03b3DW", "", 1.5], ["iabEta", "\u03b7 = \u03b7D\u00b7\u03b7R\u00b7\u03b7I", "", 1]].map(([k, lbl, u, d0]) =>
        /*#__PURE__*/React.createElement("div", { key: k },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, lbl, u ? /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, " (" + u + ")") : null),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: "any", ck: k === "iabDW" ? k : undefined, className: "w-full font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, k), title: PileFoundationXfer.mkTip(I, k), value: I[k] != null ? I[k] : d0, onChange: e => set(k, parseFloat(e.target.value) || (k === "iabDW" ? 0 : d0)) })))),
    !negBlk && r.iab && (r.iab.DW > 0 || r.iab.eta !== 1) && /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-3 leading-snug" },
      "Strength I: P", /*#__PURE__*/React.createElement("sub", null, "u"), " = \u03b7(\u03b3DC\u00b7DL + \u03b3DW\u00b7DW + \u03b3LL\u00b7LL) = ", fmt(r.iab.eta, 2), "[", fmt(r.iab.gDC, 2), "(", fmt(r.iab.DL, 1), ") + ", fmt(r.iab.gDW, 2), "(", fmt(r.iab.DW, 1), ") + ", fmt(r.iab.gLL, 2), "(", fmt(r.iab.LL, 1), ")] = ", /*#__PURE__*/React.createElement("b", null, fmt(r.iab.demand, 1), " kip")),
    !negBlk && r.iab && !(r.iab.DW > 0 || r.iab.eta !== 1) && /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-3 leading-snug" },
      "Strength I: P", /*#__PURE__*/React.createElement("sub", null, "u"), " = ", fmt(r.iab.gDC, 2), "\u00b7DL + ", fmt(r.iab.gLL, 2), "\u00b7LL = ", fmt(r.iab.gDC, 2), "(", fmt(r.iab.DL, 0), ") + ", fmt(r.iab.gLL, 2), "(", fmt(r.iab.LL, 0), ") = ", /*#__PURE__*/React.createElement("b", null, fmt(r.iab.demand, 0), " kip")),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 mt-3" }, "Boundary conditions (\u00a73.10.11.1)"),
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-2" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Bridge material"),
        /*#__PURE__*/React.createElement("select", { className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white" + PileFoundationXfer.mkCls(I, 'iabBridgeMaterial'), title: PileFoundationXfer.mkTip(I, 'iabBridgeMaterial'), value: I.iabBridgeMaterial, onChange: e => set('iabBridgeMaterial', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "steel" }, "Steel (\u2264140 ft)"),
          /*#__PURE__*/React.createElement("option", { value: "concrete" }, "Concrete (\u2264200 ft)"))),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Total bridge length (ft)"),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabBridgeLength", className: "w-full text-[10px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabBridgeLength'), title: PileFoundationXfer.mkTip(I, 'iabBridgeLength'), value: I.iabBridgeLength || 0, onChange: e => set('iabBridgeLength', parseFloat(e.target.value) || 0) }),
        !((I.iabBridgeLength || 0) > 0) && /*#__PURE__*/React.createElement("div", { className: "text-[9px] mt-0.5 leading-tight", style: { color: "#b23b3b" } }, "enter the bridge length (eligibility)"))),
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-2" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Abut. height (ft)"),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabAbutHeight", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabAbutHeight'), title: PileFoundationXfer.mkTip(I, 'iabAbutHeight'), value: I.iabAbutHeight || 0, onChange: e => set('iabAbutHeight', parseFloat(e.target.value) || 0) }),
        !((I.iabAbutHeight || 0) > 0) && /*#__PURE__*/React.createElement("div", { className: "text-[9px] mt-0.5 leading-tight", style: { color: "#b23b3b" } }, "enter a value")),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Grade diff (%)"),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabGradeDiff'), title: PileFoundationXfer.mkTip(I, 'iabGradeDiff'), value: I.iabGradeDiff || 0, onChange: e => set('iabGradeDiff', parseFloat(e.target.value) || 0) })),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Curve (\u00b0)"),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabCurveAngle'), title: PileFoundationXfer.mkTip(I, 'iabCurveAngle'), value: I.iabCurveAngle || 0, onChange: e => set('iabCurveAngle', parseFloat(e.target.value) || 0) }))),
    /*#__PURE__*/React.createElement("div", { className: "space-y-1" },
      [["iabParallel", "Straight bridge or parallel straight beams"], ["iabParallelAbut", "Parallel abutments and piers"], ["iabUwingwalls", "Parallel U-wingwalls"], ["iabBedrockBelow", "Top of bedrock below pile tip"], ["iabNotScour", "Abutments not scour-susceptible"]].map(([key, lbl]) =>
        /*#__PURE__*/React.createElement("label", { key: key, className: "flex items-center gap-1.5 text-[9.5px] text-slate-600 cursor-pointer" + PileFoundationXfer.mkCls(I, key), title: PileFoundationXfer.mkTip(I, key) },
          /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I[key], onChange: e => set(key, e.target.checked) }), lbl))),
    // PDA-D13 (2026-10-20): embedment into the cap, MassDOT 3.10.10.3
    /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mt-2 items-end" },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Pile embedment into cap (in)"),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabEmbed", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabEmbed != null ? I.iabEmbed : 24, onChange: e => set('iabEmbed', parseFloat(e.target.value) || 0) })),
      !negBlk && r.iab && r.iab.embedChk && /*#__PURE__*/React.createElement("div", { className: "text-[9px] pb-1", style: { color: r.iab.embedChk.pass ? "#2f6f3e" : "#b23b3b" } }, (r.iab.embedChk.pass ? "\u2713 " : "\u2717 ") + fmt(r.iab.embedChk.prov, 1) + " in vs \u2265 " + fmt(r.iab.embedChk.req, 0) + " in (" + r.iab.embedChk.src + ")"),
      // PDA-IS (2026-10-20): pile spacing and the owner rule for the detailing checks
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Pile spacing c/c (ft; 0 = not checked)"),
        /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabSpacing", step: "0.25", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabSpacing || 0, onChange: e => set('iabSpacing', parseFloat(e.target.value) || 0) })),
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Detailing rules"),
        /*#__PURE__*/React.createElement("select", { className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white", value: I.iabDetailRule || "auto", onChange: e => set('iabDetailRule', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "auto" }, "Auto (MassDOT; CTDOT when the tables are off)"),
          /*#__PURE__*/React.createElement("option", { value: "massdot" }, "MassDOT 3.10.10.3"),
          /*#__PURE__*/React.createElement("option", { value: "ridot" }, "RIDOT BDM"),
          /*#__PURE__*/React.createElement("option", { value: "ctdot" }, "CTDOT BDM / AASHTO 10.7.1.2"))),
      !negBlk && r.iab && r.iab.spacingChk && /*#__PURE__*/React.createElement("div", { className: "col-span-2 text-[9px]", style: { color: r.iab.spacingChk.pass ? "#2f6f3e" : "#b23b3b" } },
        (r.iab.spacingChk.pass ? "\u2713 " : "\u2717 ") + "s = " + fmt(r.iab.spacingChk.s, 2) + " ft vs " + fmt(r.iab.spacingChk.sMin_in / 12, 2) + " ft min" + (r.iab.spacingChk.sMax_ft != null ? " / " + fmt(r.iab.spacingChk.sMax_ft, 0) + " ft max" : "") + " (" + r.iab.spacingChk.src + ")")),
    !negBlk && r.iab && !r.iab.simplifiedApplies && /*#__PURE__*/React.createElement("div", { className: "mt-2 text-[9px] text-amber-800 bg-amber-50 border border-amber-300 rounded-sm px-2 py-1.5 leading-snug pdNL" }, pdNL(
      "⚠ One or more boundary conditions are not satisfied — the Simplified Method does not apply.", [["Required method:", "MassDOT requires the 3D Space Frame Analysis Method (§3.10.11.5), which is outside this tool."], ["Action:", "design must be performed separately."]])),
    // PDA-IAB (2026-10-21): geotechnical axial resistance of the integral pile (Module 13), sent to the abutment calculator
    /*#__PURE__*/React.createElement("div", { id: "iabGeoSec", className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 mt-4 pt-3 border-t border-slate-200" }, "Geotechnical axial resistance (optional, Module 13)"),
    /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 text-[10px] text-slate-600 cursor-pointer mb-1" },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", id: "iabGeoOn", checked: !!I.iabGeoOn, onChange: e => set('iabGeoOn', e.target.checked) }),
      /*#__PURE__*/React.createElement("span", null, "Compute Rₙ and Rₙ,up of the integral pile by the H-pile static analysis (side + tip, AASHTO 10.7.3.8.6) on the soil profile")),
    /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-2 leading-snug pdNL" }, pdNL(null, [["On:", "same engine and inputs as the driven H-pile Module 01, with this section (" + (I.iabSection === "HP12X84" ? "HP12×84" : "HP10×57") + ")."], ["Sent:", "the geotechnical Rₙ, φ, Rₙ,up and φup go to the abutment calculator with \"Send results to the abutment\" (its panel I-0a, Tab 10 §10.4)."], ["Off:", "nothing is computed or sent."]])),
    I.iabGeoOn && /*#__PURE__*/React.createElement("div", { className: "mb-2" },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-600 leading-snug mb-1.5 p-1.5 rounded-sm bg-slate-50 border border-slate-200 pdNL" }, pdNL(null, [
        ["Soil layers:", /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => gotoSoilProfileTab(setRailTab), className: "underline text-[var(--blueprint2)]" }, "Soil profile tab →"),
        " (static axial capacity: SPT N for sand / silt, Sᵤ and α for clay)."],
        ["Depths:", "in this mode every depth is measured below the bottom of the pile cap (the pile head), as the Tier 2 p-y profile."],
        ["Pile toe", "= " + (I.iabLpile > 0 ? "the designed pile length L = " : "no designed length entered: the required pile length L = max(L_geo, L_f + 5) = "),   // PDA-IAB2
        /*#__PURE__*/React.createElement("b", null, r.iab ? fmt(I.iabLpile > 0 ? I.iabLpile : r.iab.reqLength, 1) + " ft" : "—"), " below the cap" + (I.iabLpile > 0 ? " (required " + (r.iab ? fmt(r.iab.reqLength, 1) : "—") + " ft, §3.10.11.2)" : " (§3.10.11.2)"),
        (I.iabTier2 && I.iabScourDepth > 0) ? "; no side resistance above the Tier 2 scour depth " + fmt(I.iabScourDepth, 1) + " ft." : "."]])),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2" },
        /*#__PURE__*/React.createElement(Field, { label: "No side resistance above", sub: "pre-bored hole / sleeve, ft below the cap (0 = none)", unit: "ft", value: I.iabGeoTop || 0, onChange: v => set('iabGeoTop', (isFinite(v) && v > 0) ? v : 0) }),
        /*#__PURE__*/React.createElement("div", null),
        /*#__PURE__*/React.createElement(Field, { ck: "hpPhiGeo", label: "φ geo sand/silt", sub: "SPT side + tip", value: I.hpPhiGeo, onChange: v => set('hpPhiGeo', v) }),
        /*#__PURE__*/React.createElement(Field, { ck: "hpPhiGeoClay", label: "φ geo clay", sub: "α side", value: I.hpPhiGeoClay, onChange: v => set('hpPhiGeoClay', v) }),
        /*#__PURE__*/React.createElement(Field, { ck: "hpPhiTipClay", label: "φ geo clay tip", sub: "9Su, α-method 0.35", value: I.hpPhiTipClay, onChange: v => set('hpPhiTipClay', v) }),
        /*#__PURE__*/React.createElement(Field, { ck: "hpPhiUp", label: "φ uplift", sub: "SPT / α side", value: I.hpPhiUp, onChange: v => set('hpPhiUp', v) }),
        hpResMethodBlock(I, set, r, true)),
      !negBlk && r.iab && r.iab.geo && /*#__PURE__*/React.createElement("div", { id: "iabGeoRes", className: "text-[9.5px] mt-1.5 leading-snug", style: { color: r.iab.geo.pass ? "#2f6f3e" : "#b23b3b" } },
        (r.iab.geo.pass ? "✓ " : "✗ ") + "Rₙ = " + fmt(r.iab.geo.Rn_comp, 1) + " kip, φRₙ = " + fmt(r.iab.geo.phiRn_comp, 1) + " kip " + (r.iab.geo.comp_pass ? "≥" : "<") + " Pᵤ = " + fmt(r.iab.geo.STL, 1) + " kip; Rₙ,up = " + fmt(r.iab.geo.Rn_up, 1) + " kip, φRₙ,up = " + fmt(r.iab.geo.phiRn_up, 1) + " kip" + (r.iab.geo.drv && r.iab.geo.drv.phiDyn ? "; " + r.iab.geo.drv.label + ": required Rₙ = " + fmt(r.iab.geo.drv.Rn_req, 1) + " kip, Rₙdr = " + fmt(r.iab.geo.drv.Rndr, 1) + " kip" : "") + (r.iab.geo.drive && r.iab.geo.drive.minPen ? "; zₘᵢₙ = " + fmt(r.iab.geo.drive.minPen.zMin, 1) + " ft (" + (r.iab.geo.drive.minPen.pass ? "toe below it" : "toe ABOVE it") + ")" : "") + ".",
        React.createElement(PdWorkedIn, { I: I, items: [{ mod: "13", txt: "Rₙ, φRₙ", title: "Integral Pile — Geotechnical Axial Resistance" }] }))),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 mt-4 pt-3 border-t border-slate-200" }, "Tier 2 \u2014 \u03b4\u1d1b-driven p-y check (optional)"),
    /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-2 text-[10px] text-slate-600 cursor-pointer mb-2" },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.iabTier2, onChange: e => set('iabTier2', e.target.checked) }),
      /*#__PURE__*/React.createElement("span", null, "Run the site-specific thermal-displacement analysis")),
    I.iabTier2 && /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-2 leading-snug" }, "Imposes the thermal head displacement \u03b4\u1d1b on a fixed-head p-y model (MassDOT's own derivation) and runs the modified interaction (\u03b8\u1d62 = 1.75 non-scour) live \u2014 verifies the table for your soil, or handles scour by removing soil over the exposed depth (\u03b8\u1d62 \u2192 1.0)."),
/*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm bg-slate-50 border border-slate-200" },
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Agency preset"),
        /*#__PURE__*/React.createElement("div", { className: "flex gap-1.5 mb-1" },
          /*#__PURE__*/React.createElement("button", { className: "flex-1 text-[9.5px] font-mono-tech px-2 py-1 rounded-sm border " + (I.iabAgencyPreset === "massdot" ? "bg-[var(--blueprint)] text-white border-[var(--blueprint)]" : "bg-white border-slate-300 text-slate-600 hover:border-[var(--blueprint2)]"),
            onClick: () => { set('iabOrient', 'biaxial'); set('iabThetaWeak', 1.75); set('iabThetaStrong', 1.0); set('iabTier1Applicable', true); set('iabAgencyPreset', 'massdot'); } }, "Auto-set for MassDOT"),
          /*#__PURE__*/React.createElement("button", { className: "flex-1 text-[9.5px] font-mono-tech px-2 py-1 rounded-sm border " + (I.iabAgencyPreset === "ctdot" ? "bg-[var(--blueprint)] text-white border-[var(--blueprint)]" : "bg-white border-slate-300 text-slate-600 hover:border-[var(--blueprint2)]"),
            onClick: () => { set('iabOrient', 'weak'); set('iabThetaWeak', 1.0); set('iabThetaStrong', 1.0); set('iabTier1Applicable', false); set('iabAgencyPreset', 'ctdot'); } }, "Auto-set for CTDOT")),
        (() => {
          // differs-from-preset detection
          const presets = { massdot: { iabOrient: "biaxial", iabThetaWeak: 1.75, iabThetaStrong: 1.0, iabTier1Applicable: true }, ctdot: { iabOrient: "weak", iabThetaWeak: 1.0, iabThetaStrong: 1.0, iabTier1Applicable: false } };
          const p = presets[I.iabAgencyPreset];
          if (!p) return /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 leading-snug" }, "MassDOT: webs \u2225 abutment \u2192 skew-biaxial, \u03b8\u1d62=1.75 (weak). CTDOT: weak axis \u2225 bridge longitudinal \u2192 pure weak, \u03b8\u1d62=1.0, no tabulated method. Presets set the controls below; override freely.");
          const diffs = Object.keys(p).filter(k => I[k] !== p[k] && !(typeof p[k] === "number" && Math.abs((I[k] || 0) - p[k]) < 1e-9));
          return diffs.length > 0
            ? /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-sm px-1.5 py-1 leading-snug" }, "\u26a0 Customized \u2014 differs from the " + (I.iabAgencyPreset === "massdot" ? "MassDOT" : "CTDOT") + " preset (" + diffs.map(d => d.replace("iab", "")).join(", ") + " changed). The calc basis is no longer the standard agency configuration.")
            : /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-emerald-700 leading-snug" }, "\u2713 Standard " + (I.iabAgencyPreset === "massdot" ? "MassDOT" : "CTDOT") + " configuration.");
        })()),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-2" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Pile orientation"),
          /*#__PURE__*/React.createElement("select", { className: "w-full text-[9.5px] px-1 py-1 rounded-sm border border-slate-300 bg-white" + PileFoundationXfer.mkCls(I, 'iabOrient'), title: PileFoundationXfer.mkTip(I, 'iabOrient'), value: I.iabOrient, onChange: e => set('iabOrient', e.target.value) },
            /*#__PURE__*/React.createElement("option", { value: "weak" }, "Weak axis (CTDOT)"),
            /*#__PURE__*/React.createElement("option", { value: "biaxial" }, "Biaxial at skew (MassDOT)"),
            /*#__PURE__*/React.createElement("option", { value: "strong" }, "Strong axis (bounding)"))),
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Tier-1 tables"),
          /*#__PURE__*/React.createElement("select", { className: "w-full text-[9.5px] px-1 py-1 rounded-sm border border-slate-300 bg-white" + PileFoundationXfer.mkCls(I, 'iabTier1Applicable'), title: PileFoundationXfer.mkTip(I, 'iabTier1Applicable'), value: I.iabTier1Applicable ? "yes" : "no", onChange: e => set('iabTier1Applicable', e.target.value === "yes") },
            /*#__PURE__*/React.createElement("option", { value: "yes" }, "Applicable (MassDOT)"),
            /*#__PURE__*/React.createElement("option", { value: "no" }, "Not applicable (CTDOT)")))),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-2" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "\u03b8\u1d62 weak-axis term"),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: "0.05", className: "w-full text-[10px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabThetaWeak'), title: PileFoundationXfer.mkTip(I, 'iabThetaWeak'), value: I.iabThetaWeak, onChange: e => set('iabThetaWeak', parseFloat(e.target.value) || 1.0) })),
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "\u03b8\u1d62 strong-axis term"),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: "0.05", className: "w-full text-[10px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabThetaStrong'), title: PileFoundationXfer.mkTip(I, 'iabThetaStrong'), value: I.iabThetaStrong, onChange: e => set('iabThetaStrong', parseFloat(e.target.value) || 1.0) }))),
      /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mb-2 leading-snug" }, "\u03b8\u1d62 = 1.75 (inelastic rotation credit) is defensible only for a compact section in weak-axis bending with no unbraced length (MassDOT \u00a73.10.11.3); it reverts to 1.0 under scour automatically."),
      /*#__PURE__*/React.createElement("div", { className: "mb-2" },
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "\u03b4\u1d1b source"),
        /*#__PURE__*/React.createElement("select", { className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white" + PileFoundationXfer.mkCls(I, 'iabDeltaSource'), title: PileFoundationXfer.mkTip(I, 'iabDeltaSource'), value: I.iabDeltaSource, onChange: e => set('iabDeltaSource', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "compute" }, "Compute from bridge length & \u0394T"),
          /*#__PURE__*/React.createElement("option", { value: "direct" }, "Enter \u03b4\u1d1b directly"))),
      I.iabDeltaSource === "direct"
        ? /*#__PURE__*/React.createElement("div", { className: "mb-2" },
            /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "\u03b4\u1d1b per abutment ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400" }, "(in)")),
            /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: "0.05", className: "w-full text-[10px] px-1.5 py-1 rounded-sm border border-slate-300" + PileFoundationXfer.mkCls(I, 'iabDeltaT'), title: PileFoundationXfer.mkTip(I, 'iabDeltaT'), value: I.iabDeltaT || 0, onChange: e => set('iabDeltaT', parseFloat(e.target.value) || 0) }))
        : /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-2" },
            /*#__PURE__*/React.createElement("div", null,
              /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "\u0394T range (\u00b0F)"),
              /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabTempRange || 0, onChange: e => set('iabTempRange', parseFloat(e.target.value) || 0) })),
            /*#__PURE__*/React.createElement("div", null,
              /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "\u03b1 (/\u00b0F)"),
              /*#__PURE__*/React.createElement("select", { className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white", value: I.iabAlpha, onChange: e => set('iabAlpha', parseFloat(e.target.value)) },
                /*#__PURE__*/React.createElement("option", { value: 6.5e-6 }, "6.5\u00d710\u207b\u2076 (steel)"),
                /*#__PURE__*/React.createElement("option", { value: 6.0e-6 }, "6.0\u00d710\u207b\u2076 (concrete)")))),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-1" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Scour/peat depth (ft)"),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabScourDepth", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabScourDepth || 0, onChange: e => set('iabScourDepth', parseFloat(e.target.value) || 0) })),
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Ext. moment override (kip\u00b7ft)"),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabMoments_ext || 0, onChange: e => set('iabMoments_ext', parseFloat(e.target.value) || 0) }))),
      // PDA-D2 (2026-10-20): scour column (design flood) and check-flood axial check, MassDOT 3.10.11.3
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-3 gap-2 mb-1" },
        /*#__PURE__*/React.createElement("div", { title: "Effective length factor of the scour column (AASHTO LRFD 10th Ed. Table C4.6.2.5-1). 1.2: pile head rotation fixed in the cap, translation free; fixed at the depth to fixity." },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "K (scour column)"),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: "0.05", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabKb != null ? I.iabKb : 1.2, onChange: e => set('iabKb', parseFloat(e.target.value) || 1.2) })),
        /*#__PURE__*/React.createElement("div", { title: "Scour depth below the bottom of the cap at the scour check flood (MassDOT 3.2.10.5). The pile is checked for axial load only with this unbraced length (MassDOT 3.10.11.3). 0 = not checked." },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "Check-flood scour (ft)"),
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", ck: "iabScourCheck", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300", value: I.iabScourCheck || 0, onChange: e => set('iabScourCheck', parseFloat(e.target.value) || 0) })),
        /*#__PURE__*/React.createElement("div", { title: "Live-load factor at the scour check flood, Extreme Event II: 0.5; 1.0 for a critical / essential bridge (MassDOT 3.2.10.5)." },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mb-0.5" }, "\u03b3LL check flood"),
          /*#__PURE__*/React.createElement("select", { className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white", value: String(I.iabCheckGammaLL != null ? I.iabCheckGammaLL : 0.5), onChange: e => set('iabCheckGammaLL', parseFloat(e.target.value)) },
            /*#__PURE__*/React.createElement("option", { value: "0.5" }, "0.5"),
            /*#__PURE__*/React.createElement("option", { value: "1" }, "1.0 (critical / essential)")))),
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5 mt-2" }, "Nonlinear p-y soil source"),
      /*#__PURE__*/React.createElement("select", { className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white mb-1", value: I.iabNlSoilSource, onChange: e => set('iabNlSoilSource', e.target.value) },
        /*#__PURE__*/React.createElement("option", { value: "layered" }, "Project soil profile (layered workspace)"),
        /*#__PURE__*/React.createElement("option", { value: "massdot" }, "MassDOT idealized soil (single type)")),
      I.iabNlSoilSource === "layered" && /*#__PURE__*/React.createElement("div", { className: "mb-1" },
        /*#__PURE__*/React.createElement("button", { onClick: () => gotoSoilProfileTab(setRailTab),
          className: "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50 transition" },
          /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[10px] tracking-wider" }, "\u25c8 SOIL PROFILE \u2192 Soil profile tab"),
          /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9px] text-slate-500" }, (Array.isArray(I.soilLayers) ? I.soilLayers.length : 0), " layer", (Array.isArray(I.soilLayers) && I.soilLayers.length === 1) ? "" : "s")),
        (!Array.isArray(I.soilLayers) || I.soilLayers.length === 0) && /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-sm px-1.5 py-1 mt-1 leading-snug" }, "No project soil layers defined \u2014 the nonlinear check falls back to the MassDOT idealized soil until you add layers.")),
      I.iabNlSoilSource === "layered" && /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mb-1 leading-snug" }, "The nonlinear Tier-2 analysis runs on this layered profile (same engine and p-y models as the Module 02 lateral analysis). The Tier-1 table check and the linear MassDOT-basis line always use the idealized soil above."),
      !negBlk && r.iab && r.iab.tier2 && /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] mt-1 text-slate-400 leading-snug" },
        "\u03b4\u1d1b resolves to ", fmt(r.iab.tier2.deltaT, 3), " in \u2014 full derivation, interaction check, response plots, and profile table are in the \u201cTier 2\u201d module in the results column."))),
  /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Panel, {
    title: "Pile Geometry"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3"
  }, I.pileType === "hpile" ? /*#__PURE__*/React.createElement(Field, {
    label: "Embedded length",
    sub: "below grade",
    unit: "ft",
    value: I.solverLembed,
    onChange: v => set('solverLembed', v),
    ck: "solverLembed"
  }) : /*#__PURE__*/React.createElement(Field, {
    label: "Cased length",
    sub: "head → tip (includes plunge)",
    unit: "ft",
    value: I.Lcased,
    onChange: v => set('Lcased', v),
    ck: "Lcased"
  }), I.pileType !== "hpile" && /*#__PURE__*/React.createElement(Field, {
    label: "Bond length",
    sub: "grout-to-ground",
    unit: "ft",
    value: I.LbProvided,
    onChange: v => set('LbProvided', v),
    ck: "LbProvided"
  }), I.pileType !== "hpile" && /*#__PURE__*/React.createElement(Field, {
    label: "Plunge depth",
    sub: "overlap inside cased length",
    unit: "ft",
    value: I.Lplunge,
    onChange: v => set('Lplunge', v),
    ck: "Lplunge"
  }), /*#__PURE__*/React.createElement(Field, {
    ck: "solverFree",
    label: "Stickup / free length",
    sub: I.solverFree < 0 ? "NEGATIVE = head below grade (buried cap)" : "+ above grade / soft zone",
    unit: "ft",
    value: I.solverFree,
    onChange: v => set('solverFree', v)
  }), /*#__PURE__*/React.createElement(Field, {   // PDA-D12 (2026-10-20)
    label: "Design scour depth",
    sub: "below grade; no side / bond / p-y resistance above it (AASHTO 10.7.3.6)",
    unit: "ft",
    value: I.scourDepth || 0,
    onChange: v => set('scourDepth', Math.max(isFinite(v) ? v : 0, 0))
  }), (I.scourDepth || 0) > 0 && /*#__PURE__*/React.createElement("label", { className: "col-span-2 flex items-start gap-1.5 text-[12px] text-slate-600 cursor-pointer" },   // PDSL
    /*#__PURE__*/React.createElement("input", { type: "checkbox", className: "mt-0.5", "aria-label": "Keep the overburden above the scour line", checked: !!I.scourKeepOB, onChange: ev => set('scourKeepOB', ev.target.checked) }),
    /*#__PURE__*/React.createElement("span", null, "Local scour only: keep the overburden in the lateral analysis",
      /*#__PURE__*/React.createElement("span", { className: "block text-[10px] text-slate-500 leading-snug", "data-pdsl": "in" }, gfxSub(scourNote(I))))), I.pileType !== "hpile" && /*#__PURE__*/React.createElement(Field, {
    label: "Cap embedment",
    sub: "casing into cap (fixed-head dev.)",
    unit: "in",
    value: I.capEmbed,
    onChange: v => set('capEmbed', v),
    ck: "capEmbed"
  }), I.pileType !== "hpile" && /*#__PURE__*/React.createElement(Field, {
    label: "Fixed-head req. k×D",
    sub: "req = max(k×OD, 6 in) = " + fmt(Math.max((I.capEmbedK || 2) * I.OD, 6), 1) + " in",
    unit: "×D",
    value: I.capEmbedK,
    onChange: v => set('capEmbedK', v),
    ck: "capEmbedK"
  })), I.pileType === "hpile" ? /*#__PURE__*/React.createElement("div", {
    className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug pdNL",
    style: { background: "rgba(28,79,115,0.06)", color: "#1c4f73", border: "1px solid rgba(28,79,115,0.25)" }
  }, pdNL("Driven H-pile geometry:", [
    ["Embedded length", "is measured below grade; the toe sits at embedded length below grade (plus any stickup above)."],
    ["Cap embedment", "and the fixed-head criterion are set in the Pile Section panel and checked in Module 06."],
    ["Soil layers", "drive both the lateral (p–y) and geotechnical-capacity analyses — enter blow counts / Su in the soil workspace."]])) : /*#__PURE__*/React.createElement("div", {
    className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug pdNL",
    style: { background: "rgba(28,79,115,0.06)", color: "#1c4f73", border: "1px solid rgba(28,79,115,0.25)" }
  }, pdNL("How these lengths are defined:", [
    ["Cased length", "is measured from the pile head to the casing tip and ",
    /*#__PURE__*/React.createElement("b", null, "already includes the plunge"), " — the plunge is the bottom portion of the casing that overlaps into the bond zone, not an added length."],
    ["This pile:", "with cased = ",
    fmt(I.Lcased, 1), " ft and plunge = ", fmt(I.Lplunge, 1), " ft, the casing tip is at ", fmt(I.Lcased, 1),
    " ft, the bond zone starts at ", fmt(Math.max(I.Lcased - I.Lplunge, 0), 1), " ft (head → top-of-bond = cased − plunge), and the uncased bond below the tip is ",
    fmt(Math.max(I.LbProvided - I.Lplunge, 0), 1), " ft."],
    ["Casing that extends up into the cap:",
    "the datum here is the pile head (top of casing). Any casing embedded in the cap is braced by the cap and develops no ground bond, so for the in-ground checks (bond, cased/uncased transition, and especially the unbraced length for buckling) enter Cased length as the length ",
    /*#__PURE__*/React.createElement("b", null, "below the bottom of the cap"),
    " — don’t count the cap-embedded portion."],
    ["Head connection:", "the head connection itself (load transfer into the cap) is covered by the pile-head bearing and punching-shear checks."],
    ["Head below grade:", "if the head sits below grade, use the Stickup field (negative) rather than folding it into cased length."]])),
  I.solverFree < 0 && /*#__PURE__*/React.createElement("div", {
    className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug",
    style: { background: "rgba(201,98,46,0.10)", color: "#8a5a1f", border: "1px solid rgba(201,98,46,0.3)" }
  }, /*#__PURE__*/React.createElement("b", null, "Buried-cap mode (head ", fmt(Math.abs(I.solverFree), 1), " ft below grade):"),
    " lateral soil resistance is credited from the pile head down, using true overburden — this is the full-embedment (least conservative) position. Limitations you must handle yourself: (1) the ",
    /*#__PURE__*/React.createElement("b", null, "cap’s own passive resistance is NOT modeled"),
    " (often the larger lateral contributor — the pile result is conservative by omitting it, or model the cap separately); (2) ",
    /*#__PURE__*/React.createElement("b", null, "no near-surface knock-down is applied"),
    " — if backfill against/above the cap is disturbed or non-structural, reduce the top layer’s p-multiplier (fₘ) accordingly; (3) enter soil layers in ",
    /*#__PURE__*/React.createElement("b", null, "true depth below grade"),
    " (topDepth = 0 at grade) — the pile simply begins partway down the profile."),
  /*#__PURE__*/React.createElement("div", {
    className: "mt-2 text-[9.5px] font-mono-tech text-slate-500 space-y-0.5"
  }, /*#__PURE__*/React.createElement("div", null,
    I.solverFree < 0 ? "head " + fmt(Math.abs(I.solverFree), 1) + " ft below grade · " : (I.solverFree > 0 ? "stickup " + fmt(I.solverFree, 1) + " ft above grade · " : ""),
    // PDUI: the H-pile line gives its own lengths (before: the micropile's bond bottom and casing tip)
    ...(I.pileType === "hpile" ? ["embedded ", fmt(I.solverLembed || 0, 1), " ft below grade · total length ", fmt((I.solverLembed || 0) + (I.solverFree || 0), 1), " ft"]
      : ["toe: ", fmt(r.geo.bondBottom, 1), " ft below head · total length ", fmt(r.geo.bondBottom, 1), " ft · casing tip ", fmt(r.geo.casingTip, 1), " ft"])), I.pileType !== "hpile" && !r.geo.geomValid && /*#__PURE__*/React.createElement("div", { className: "text-[var(--no)]" }, "⚠ geometry inconsistent: plunge ≤ bond and cased ≥ plunge required."))), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement("button", {
    "data-rtab-fixed": "checks",
    onClick: () => gotoLoadsTab(setRailTab, "group"),
    className: "w-full mt-2 font-mono-tech text-[11px] tracking-wider py-2 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50 transition flex items-center justify-center gap-1.5"
  }, "▦ PILE GROUP \u2192 Loads & group tab", (cases[activeIdx] && cases[activeIdx]._fromGroup) ? /*#__PURE__*/React.createElement("span", { className: "text-[8px] px-1.5 py-0.5 rounded-sm text-white", style: { background: "var(--accent)" } }, "GROUP CASE ACTIVE") : (groupEnabled && groupCase) ? /*#__PURE__*/React.createElement("span", { className: "text-[8px] px-1.5 py-0.5 rounded-sm text-white", style: { background: "var(--blueprint2)" } }, "APPLIED") : null), /*#__PURE__*/React.createElement("div", { className: "mt-3 pt-2 border-t border-slate-200" }, /*#__PURE__*/React.createElement("div", { className: "text-[12px] text-[var(--blueprint)] font-medium mb-1" }, "Head condition"), /*#__PURE__*/React.createElement("div", { className: "flex gap-2 text-[11px] font-mono-tech" }, [["free", "free / pinned"], ["fixed", "fixed / capped"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", { key: v, onClick: () => set('solverHead', v), className: "flex-1 px-2 py-1 rounded-sm border " + (I.solverHead === v ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50") }, l))), I.solverHead !== "fixed" && /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-1.5 mt-1.5" }, /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-500 font-mono-tech" }, "K\u03b8"), /*#__PURE__*/React.createElement(PdNumIn, { type: "number", "aria-label": "Head rotational stiffness K-theta, kip-in per radian", ck: "pyKrot", value: I.pyKrot || 0, onChange: e => set('pyKrot', parseFloat(e.target.value) || 0), className: "w-24 font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" }), /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-400 font-mono-tech" }, "kip\u00b7in/rad \u00b7 0 = pinned")), /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL(null, [["Free:", "head rotates (flagpole/pinned), or is partially restrained by Kθ."], ["Fixed:", "rotation fully restrained by a rigid cap connection."], ["Drives", "the p-y boundary condition, the deflection-matched buckling basis, and the cap-embedment check."]])), /*#__PURE__*/React.createElement("div", { className: "text-[12px] text-[var(--blueprint)] font-medium mt-2.5 mb-1" }, "p-y loading criterion"), /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-1.5 text-[10px] text-slate-600 font-mono-tech" }, /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.pyCyclic, onChange: e => { const on = e.target.checked; set('pyCyclic', on); if (on) setCycInfoOpen(true); } }), "cyclic p-y curves"), /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug" }, !!I.pyCyclic ? [/*#__PURE__*/React.createElement("b", { key: "b", style: { color: "#8a5a1f" } }, "\u26a0 Cyclic active. "), "Models soil-resistance degradation under repeated large-amplitude reversal (offshore wave, seismic). Static is the usual basis for bridge substructure. ", /*#__PURE__*/React.createElement("button", { key: "d", onClick: () => setCycInfoOpen(true), className: "underline font-mono-tech" }, "details")] : "Unchecked = static (the usual basis for bridge substructure lateral analysis). Cyclic models soil degradation under repeated reversal \u2014 an offshore/seismic criterion."), /*#__PURE__*/React.createElement(CyclicInfoModal, { open: cycInfoOpen, onClose: () => setCycInfoOpen(false), onRevert: () => { set('pyCyclic', false); setCycInfoOpen(false); } }), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", { className: "text-[12px] text-[var(--blueprint)] font-medium mt-2.5 mb-1" }, "Large head-deflection warning"), /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-500 font-mono-tech" }, "y\u2080 >"), /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: 0.05, min: 0, "aria-label": "Large head-deflection warning, multiple of the pile width D", ck: "pyDeflWarnD", value: (typeof I.pyDeflWarnD === "number" && isFinite(I.pyDeflWarnD)) ? I.pyDeflWarnD : "", onChange: e => set('pyDeflWarnD', e.target.value === "" ? NaN : parseFloat(e.target.value)), className: "w-16 font-mono-tech text-[11px] px-1.5 py-1 rounded-sm border border-slate-300" }), /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-400 font-mono-tech" }, "\u00d7 D \u00b7 0 = off \u00b7 blank = 0.25")), /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL("Amber warning, not a check.", [["Shown", "when the p-y head deflection |y₀| exceeds this multiple of the pile width D (default 0.25 D), for the active case and for each case of the envelope."], ["No status change:", "nothing becomes NG because of it."], ["Service deflection limit", "(Loads & group tab): separate."]])))), /*#__PURE__*/React.createElement("button", { onClick: () => gotoSoilProfileTab(setRailTab), className: "w-full mt-2 font-mono-tech text-[11px] tracking-wider py-2 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50 transition flex items-center justify-center gap-1.5" }, "\u2261 SOIL PROFILE", (Array.isArray(I.soilLayers) && I.soilLayers.length) ? /*#__PURE__*/React.createElement("span", { className: "text-[8px] px-1.5 py-0.5 rounded-sm text-white", style: { background: "var(--blueprint2)" } }, I.soilLayers.length, " LAYER", I.soilLayers.length > 1 ? "S" : "") : /*#__PURE__*/React.createElement("span", { className: "text-[8px] px-1.5 py-0.5 rounded-sm", style: { background: "#e2e8f0", color: "#64748b" } }, "UNIFORM")), /*#__PURE__*/React.createElement("div", { className: "mt-1 text-[8.5px] text-slate-400 font-mono-tech leading-snug" }, (Array.isArray(I.soilLayers) && I.soilLayers.length) ? ["Drives the p-y lateral analysis and the Davisson fixity depth (Module 10). Top layer: ", (() => { const t = [...I.soilLayers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0))[0]; return t.type === "sand" ? "sand n\u2095=" + fmt(t.nh, 0) : (t.type === "stiffclay" ? "stiff clay" : t.type === "weakrock" ? "weak rock" : "clay") + " k\u2095=" + fmt(t.kh, 0); })(), "."] : "No layered profile \u2014 the analysis uses the uniform soil set in the Lateral analysis panel (linear estimate)."), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Panel, {
    title: "Loads",
    sub: "active case · edit in the Loads & group tab"
  }, (() => {
    const ac = cases[activeIdx] || {};
    const row = (lbl, val, unit) => /*#__PURE__*/React.createElement("div", { className: "flex justify-between items-baseline py-0.5" },
      /*#__PURE__*/React.createElement("span", { className: "text-[12px] text-slate-500" }, lbl),
      /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[13px] text-[var(--blueprint)]" }, fmt(val || 0, val != null && Math.abs(val) < 10 ? 1 : 0), " ", unit));
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--accent)] mb-1" }, ac.name || "—", " (", ac.type || "", ")"),
      row(ac.type === "tension" ? "Uplift, T" : "Axial", ac.STL, "kip"),
      row("Lateral", ac.Plat, "kip"),
      row("Head moment", ac.Mhead, "kip·ft"),
      /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-400 mt-1.5 leading-snug" },
        "Loads are set per case in the LRFD load-case table (Loads & group tab). Switch the active case there or on the Summary output tab; every module follows.",
        cases[activeIdx] && cases[activeIdx]._fromGroup ? /*#__PURE__*/React.createElement("span", { style: { color: "#3d6a94", fontWeight: 600 } }, " Active case is Group ▦ — values are computed by the Pile Group Workspace and are read-only here; edit the cap loads/layout there.") : null),
      /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => gotoLoadsTab(setRailTab, "cases"), className: "mt-1.5 text-[10px] underline text-[var(--blueprint2)]" }, "Edit loads \u2192"));
  })()), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Panel, {
    title: "Materials"
  }, I.pileType === "hpile" ? /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement(Field, {
    label: "Steel Fy",
    sub: "yield (set in Pile Section)",
    unit: "ksi",
    value: I.hpFy,
    onChange: v => set('hpFy', v),
    ck: "hpFy"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Steel Fu",
    sub: "tensile",
    unit: "ksi",
    value: I.hpFu,
    onChange: v => set('hpFu', v),
    ck: "hpFu"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Es",
    unit: "ksi",
    value: I.E,
    onChange: v => set('E', v),
    ck: "E"
  })) : /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement(Field, {
    label: "Cap f'c",
    unit: "psi",
    value: I.fc,
    onChange: v => set('fc', v),
    ck: "fc"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Grout f'c",
    unit: "psi",
    value: I.fcGrout,
    onChange: v => set('fcGrout', v),
    ck: "fcGrout"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Bar fyb",
    unit: "ksi",
    value: I.fyb,
    onChange: v => set('fyb', v),
    ck: "fyb"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Bar fub",
    unit: "ksi",
    value: I.fub,
    onChange: v => set('fub', v),
    ck: "fub"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Casing fyc",
    unit: "ksi",
    value: I.fyc,
    onChange: v => set('fyc', v),
    ck: "fyc"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Es",
    unit: "ksi",
    value: I.E,
    onChange: v => set('E', v),
    ck: "E"
  }))), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Panel, {
    title: "Pile Section"
  }, I.pileType === "hpile" ? /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    // ABPX2: rolled section: fills d, b_f, t_f, t_w; at those dimensions the checks use the tabulated AISC properties
    /*#__PURE__*/React.createElement("label", { className: "block col-span-2" },
      /*#__PURE__*/React.createElement("span", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight block mb-1" }, "Rolled section (AISC tabulated A, I, S, Z, r)"),
      /*#__PURE__*/React.createElement("select", { value: HP_AISC[I.hpShape] ? I.hpShape : "", title: PileFoundationXfer.mkTip(I, 'hpShape'), className: "w-full text-[12px] border border-slate-300 rounded-sm px-2 py-1 bg-white" + PileFoundationXfer.mkCls(I, 'hpShape'),
        onChange: e => { const k = e.target.value, T = HP_AISC[k]; set('hpShape', k); if (T) { set('hpD', T[1]); set('hpBf', T[2]); set('hpTf', T[3]); set('hpTw', T[4]); } } },
        /*#__PURE__*/React.createElement("option", { value: "" }, "Custom geometry (properties from three rectangles, no fillets)"),
        Object.keys(HP_AISC).map(k => /*#__PURE__*/React.createElement("option", { key: k, value: k }, k))),
      HP_AISC[I.hpShape] && /*#__PURE__*/React.createElement("div", { className: "text-[10px] leading-tight mt-0.5", style: { color: hpAiscRow(I.hpShape, I.hpD, I.hpBf, I.hpTf, I.hpTw) ? "#2f7d4f" : "#8a5a1f" } },
        hpAiscRow(I.hpShape, I.hpD, I.hpBf, I.hpTf, I.hpTw) ? "Tabulated AISC properties of " + I.hpShape + " used (A = " + fmt(HP_AISC[I.hpShape][0], 1) + " in\u00b2)." : "d, b_f, t_f or t_w differ from " + I.hpShape + ": the properties are computed from the three rectangles.")),
    /*#__PURE__*/React.createElement(Field, { ck: "hpD", label: "Depth d", unit: "in", value: I.hpD, bx: [I, 'hpD'], onChange: v => set('hpD', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpBf", label: "Flange width bf", unit: "in", value: I.hpBf, bx: [I, 'hpBf'], onChange: v => set('hpBf', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpTf", label: "Flange thick tf", unit: "in", value: I.hpTf, bx: [I, 'hpTf'], onChange: v => set('hpTf', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpTw", label: "Web thick tw", unit: "in", value: I.hpTw, bx: [I, 'hpTw'], onChange: v => set('hpTw', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpFy", label: "Yield Fy", unit: "ksi", value: I.hpFy, bx: [I, 'hpFy'], onChange: v => set('hpFy', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpCapEmbed", label: "Cap embed", sub: "below cap underside", unit: "in", value: I.hpCapEmbed, bx: [I, 'hpCapEmbed'], onChange: v => set('hpCapEmbed', v) }),
    /*#__PURE__*/React.createElement("label", { className: "block" },
      /*#__PURE__*/React.createElement("span", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight block mb-1" }, "Bending axis"),
      /*#__PURE__*/React.createElement("select", { value: I.hpAxis, onChange: e => set('hpAxis', e.target.value), className: "w-full text-[12px] border border-slate-300 rounded-sm px-2 py-1 bg-white" },
        /*#__PURE__*/React.createElement("option", { value: "strong" }, "Strong (x-x)"),
        /*#__PURE__*/React.createElement("option", { value: "weak" }, "Weak (y-y)"))),
    /*#__PURE__*/React.createElement("label", { className: "block" },
      /*#__PURE__*/React.createElement("span", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight block mb-1" }, "Grade (ref)"),
      /*#__PURE__*/React.createElement("input", { type: "text", value: I.hpGrade, onChange: e => set('hpGrade', e.target.value), className: "w-full text-[12px] border border-slate-300 rounded-sm px-2 py-1 bg-white font-mono-tech" })),
    /*#__PURE__*/React.createElement("label", { className: "block col-span-2" },
      /*#__PURE__*/React.createElement("span", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight block mb-1" }, "Driving condition (sets \u03c6c, 6.5.4.2)"),
      /*#__PURE__*/React.createElement("select", { value: I.hpDriveCond, onChange: e => { const v = e.target.value; set('hpDriveCond', v); if (v === "good") set('hpPhiC', 0.60); else if (v === "severe") set('hpPhiC', 0.50); }, title: PileFoundationXfer.mkTip(I, 'hpDriveCond'), className: "w-full text-[12px] border border-slate-300 rounded-sm px-2 py-1 bg-white" + PileFoundationXfer.mkCls(I, 'hpDriveCond') },
        /*#__PURE__*/React.createElement("option", { value: "good" }, "Good driving, no pile tip (\u03c6c 0.60)"),
        /*#__PURE__*/React.createElement("option", { value: "severe" }, "Severe driving, pile tip needed (\u03c6c 0.50)"),
        /*#__PURE__*/React.createElement("option", { value: "static_generic" }, "Custom (\u03c6c as entered)"))),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiC", label: "\u03c6c axial", value: I.hpPhiC, bx: [I, 'hpPhiC'], onChange: v => { set('hpPhiC', v); set('hpDriveCond', v === 0.60 ? "good" : v === 0.50 ? "severe" : "static_generic"); } }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiCcomb", label: "\u03c6c combined", sub: "axial term, P-M", value: I.hpPhiCcomb, onChange: v => set('hpPhiCcomb', v) }),
    // ABPX2: drag load at the neutral plane (structural strength only)
    /*#__PURE__*/React.createElement(Field, { ck: "hpDR", label: "Drag load DR", sub: "per pile; 0 = none (3.11.8)", unit: "kip", value: I.hpDR || 0, bx: [I, 'hpDR'], onChange: v => set('hpDR', isNaN(v) ? 0 : v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpGammaDR", label: "\u03b3DR structural", sub: "geotechnical 0.00 (T.3.4.1-1 note)", value: I.hpGammaDR != null ? I.hpGammaDR : 1.10, bx: [I, 'hpGammaDR'], onChange: v => set('hpGammaDR', v) }),
    hpNPBlock(I, set, r),   // PDNP (2026-12-22): neutral plane and drag load, optional
    // PDHW (2026-12-24): the pile's own weight in the axial demand on the soil, optional
    /*#__PURE__*/React.createElement("label", { className: "col-span-2 flex items-start gap-1.5 text-[12px] text-slate-600 cursor-pointer" },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", className: "mt-0.5", "aria-label": "Add the pile's own weight", checked: !!I.hpSelfWt, onChange: e => set('hpSelfWt', e.target.checked) }),
      /*#__PURE__*/React.createElement("span", null, "Add the pile's own weight to the load on the soil",
        /*#__PURE__*/React.createElement("span", { className: "block text-[10px] text-slate-500 leading-snug" }, r.hpileGeo && r.hpileGeo.wt ? "W = " + fmt(r.hpileGeo.wt.W, 2) + " kip" + (r.hpileGeo.wt.STL > 0 ? "; load on the soil STL + \u03b3_DC W = " + fmt(r.hpileGeo.wt.STL, 1) + " + " + fmt(r.hpileGeo.wt.g, 2) + " \u00d7 " + fmt(r.hpileGeo.wt.W, 2) + " = " + fmt(r.hpileGeo.wt.P, 1) + " kip (Modules 01 and 11)." : "; no compression in the active case, so nothing is added.")
          : "Off: STL is used as entered. Leave it off when STL already includes the pile weight."))),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiF", label: "\u03c6f flexure", value: I.hpPhiF, onChange: v => set('hpPhiF', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiV", label: "\u03c6v shear", value: I.hpPhiV, onChange: v => set('hpPhiV', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiTy", label: "\u03c6y tension yield", value: I.hpPhiTy, onChange: v => set('hpPhiTy', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiTu", label: "\u03c6u tension fracture", value: I.hpPhiTu, onChange: v => set('hpPhiTu', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiGeo", label: "\u03c6 geo sand/silt", sub: "SPT side + tip", value: I.hpPhiGeo, onChange: v => set('hpPhiGeo', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiGeoClay", label: "\u03c6 geo clay", sub: "\u03b1 side", value: I.hpPhiGeoClay, onChange: v => set('hpPhiGeoClay', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiTipClay", label: "\u03c6 geo clay tip", sub: "9Su, \u03b1-method 0.35", value: I.hpPhiTipClay, onChange: v => set('hpPhiTipClay', v) }),
    /*#__PURE__*/React.createElement(Field, { ck: "hpPhiUp", label: "\u03c6 uplift", sub: "SPT / \u03b1 side", value: I.hpPhiUp, onChange: v => set('hpPhiUp', v) }),
    // PDA-M1 (2026-10-20): resistance determination method and owner rule for the required driving resistance
    hpResMethodBlock(I, set, r, false),   // PDA-IAB: unchanged, see hpResMethodBlock
    // PDA-Cb (2026-10-20): moment-gradient modifier for the strong-axis LTB of Module 04
    /*#__PURE__*/React.createElement("div", { className: "col-span-2 rounded-sm border border-slate-200 p-2" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] text-[var(--blueprint)] font-medium mb-1" }, "C\u1d47 for lateral\u2013torsional buckling (strong axis, over L\u1d64)"),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-5 gap-1.5 items-end" },
        [["hpCb", "C\u1d47"], ["hpCbMmax", "M\u2098\u2090\u2093"], ["hpCbMA", "M\u1d00"], ["hpCbMB", "M\u0299"], ["hpCbMC", "M\u1d04"]].map(([k, l]) => /*#__PURE__*/React.createElement("label", { key: k, className: "text-[9.5px] text-slate-500" }, l,
          /*#__PURE__*/React.createElement(PdNumIn, { type: "number", step: "any", className: "w-full font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300", ck: k === "hpCb" ? k : undefined, value: I[k] != null ? I[k] : (k === "hpCb" ? 1.0 : ""), onChange: e => set(k, e.target.value === "" ? null : parseFloat(e.target.value)) })))),
      (() => { const c = hpCbCalc(I); return /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mt-1 leading-snug" },
        c ? (c.ok ? [c.txt + " ", /*#__PURE__*/React.createElement("button", { key: "a", type: "button", className: "underline text-[var(--blueprint2)]", onClick: () => set('hpCb', c.Cb) }, "apply C\u1d47 = " + c.Cb.toFixed(3))] : c.why)
          : "C\u1d47 = 1.0 is conservative (6.10.8.2.3b). To compute it, enter |M| (kip\u00b7ft) over the unbraced length: M\u2098\u2090\u2093 and the quarter-, mid- and three-quarter-point moments M\u1d00, M\u0299, M\u1d04 (Eq. 6.10.8.2.3b-1), then apply."); })()),
    // F58 (O28): optional section loss (corrosion); blank = 0 = none
    /*#__PURE__*/React.createElement(Field, { label: "Section loss / face", sub: "corrosion, each exposed face (0 = none)", unit: "in", step: 0.01, value: I.hpCorrLoss || 0, onChange: v => set('hpCorrLoss', (isFinite(v) && v > 0) ? v : 0) }),
    (I.hpCorrLoss > 0) && /*#__PURE__*/React.createElement(Field, { label: "Loss zone top", sub: "below pile head", unit: "ft", value: I.hpCorrTop || 0, onChange: v => set('hpCorrTop', (isFinite(v) && v > 0) ? v : 0) }),
    (I.hpCorrLoss > 0) && /*#__PURE__*/React.createElement(Field, { label: "Loss zone bottom", sub: "below pile head; 0 = pile toe", unit: "ft", value: I.hpCorrBot || 0, onChange: v => set('hpCorrBot', (isFinite(v) && v > 0) ? v : 0) })) : /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement(CasingSelect, { I: I, set: set }),
  /*#__PURE__*/React.createElement(Field, {
    label: "Casing OD",
    unit: "in",
    value: I.OD,
    onChange: v => set('OD', v),
    ck: "OD"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Wall t",
    unit: "in",
    value: I.tc,
    onChange: v => set('tc', v),
    ck: "tc"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Corrosion",
    unit: "in",
    value: I.corr,
    onChange: v => set('corr', v),
    ck: "corr"
  }), /*#__PURE__*/React.createElement(BarSelect, {
    I: I, set: set, areaKey: "Ab", setGrade: true, label: "Center bar"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Bar area Ab",
    unit: "in²",
    value: I.Ab,
    onChange: v => set('Ab', v),
    ck: "Ab"
  }), /*#__PURE__*/React.createElement("div", { className: "col-span-2 pt-2 border-t border-slate-100" },
    /*#__PURE__*/React.createElement("label", { className: "flex items-start gap-2 cursor-pointer" },
      /*#__PURE__*/React.createElement("input", {
        type: "checkbox", className: "mt-0.5",
        checked: !!I.dhBondSeparate,
        onChange: e => {
          const on = e.target.checked;
          set('dhBondSeparate', on);
          if (on && !(isFinite(I.dhBond) && I.dhBond > 0)) set('dhBond', I.OD);   // start from the casing OD
        }
      }),
      /*#__PURE__*/React.createElement("span", null,
        /*#__PURE__*/React.createElement("span", { className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight block" }, "Bond-zone drilled-hole diameter d\u2095 differs from casing OD"),
        /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-400 leading-tight block" },
          I.dhBondSeparate ? "d\u2095 below the casing tip drives bond, uplift, uncased grout area and cover, uncased EI, and the p-y pile width below the tip. Casing checks stay on the casing OD."
                           : "Off: d\u2095 = casing OD = " + fmt(I.OD, 3) + " in (bond zone drilled at casing diameter). Turn on if the bond zone is drilled with a different bit \u2014 e.g. a smaller bit through the casing."))),
    I.dhBondSeparate && /*#__PURE__*/React.createElement("div", { className: "mt-2 grid grid-cols-2 gap-3" },
      /*#__PURE__*/React.createElement(Field, {
        label: "Drilled-hole dia d\u2095",
        sub: "bond zone, below casing tip",
        unit: "in",
        value: I.dhBond,
        onChange: v => set('dhBond', v),
        ck: "dhBond"
      }),
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] leading-snug self-end pb-1", style: { color: (I.dhBond > 0 && I.dhBond < I.OD) ? "#7a4d15" : "#64748b" } },
        (I.dhBond > 0 && I.dhBond < I.OD)
          ? "\u26a0 d\u2095 < casing OD: bond zone drilled smaller than the casing. Confirm the drilling method (special provision / contractor submittal); the plunge length is assumed to be drilled at casing diameter."
          : (I.dhBond > I.OD ? "d\u2095 > casing OD: oversize bond-zone bit. Confirm with the drilling method." : "d\u2095 = casing OD."))))), I.pileType === "hpile" ? null : /*#__PURE__*/React.createElement("div", {
    className: "mt-3"
  }, /*#__PURE__*/React.createElement(PileSection, {
    r: r
  }))), (I.pileType !== "iab" || (I.iabTier2 && I.iabNlSoilSource === "layered") || I.iabGeoOn) && React.createElement(SoilProfilePanel, { I: I, set: set, r: r, pyRes: pyRes }), (I.pileType !== "iab") && React.createElement(LoadsGroupPanel, { I: I, set: set, setI: setI, r: r, cases: cases, activeIdx: activeIdx,
    casesCard: /*#__PURE__*/React.createElement(LoadCasesCard, { variant: "edit", cases: cases, updCases: updCases, applyCase: applyCase, runAllCases: runAllCases, caseRes: negBlk ? null : caseRes, I: I, updCasesLimit: v => { set('deflLimit', v); setCaseRes(null); }, activeIdx: activeIdx, setActive: i => set('activeCase', i),
      onShowResults: () => { if (window.__pdSetOutTab) window.__pdSetOutTab("summary"); setTimeout(() => { const el = document.getElementById("pd-cases-sum"); if (el) el.scrollIntoView({ block: "start", behavior: "auto" }); }, 60); },
      onRowEdit: (i, k, v) => {
    const next = cases.map((c, j) => j === i ? { ...c, [k]: v } : c);
    set('loadCases', next); setCaseRes(null);
    if (i === activeIdx) {
      const c = next[i];
      set('STL', c.type === "tension" ? 0 : c.STL); set('Plat', c.Plat); set('pyMhead', c.Mhead || 0);
      if (c.type === "tension") set('Tu', c.STL);
      if (c.type === "service") set('SVL', c.STL);
    }
  } }) }), /*#__PURE__*/(I.pileType === "micropile") && /*#__PURE__*/React.createElement(Panel, {
    title: "Geotechnical"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-abRow"
  }, /*#__PURE__*/React.createElement(AlphaBPicker, { I: I, set: set }),
  /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-baseline justify-between gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight"
  }, "Bond β"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-0.5 text-[9px] font-mono-tech"
  }, ["ksf", "psi"].map(u => /*#__PURE__*/React.createElement("button", {
    key: u,
    onClick: () => set('betaUnit', u),
    className: "px-1.5 py-0.5 rounded-sm border transition " + (I.betaUnit === u ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300 text-slate-500")
  }, u)))), /*#__PURE__*/React.createElement(PdNumIn, {
    type: "number",
    step: "any",
    "aria-label": "Bond value beta, " + (I.betaUnit === "psi" ? "psi" : "ksf"),
    ck: "beta",
    value: I.betaUnit === "psi" ? +(I.beta * 1000 / 144).toFixed(2) : I.beta,
    onChange: e => {
      const v = parseFloat(e.target.value);
      if (isNaN(v)) {
        set('beta', NaN);
        return;
      }
      set('beta', I.betaUnit === "psi" ? v * 144 / 1000 : v);
      if (I.betaSource) set('betaSource', null);
    },
    className: "mt-1 w-full font-mono-tech text-[13px] px-2 py-1.5 bg-white border border-slate-300 rounded-sm outline-none transition focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
  }), /*#__PURE__*/React.createElement("div", {
    className: "text-[9px] font-mono-tech text-slate-400 mt-0.5 leading-tight"
  }, "= ", fmt(I.beta, 2), " ksf · ", fmt(I.beta * 1000 / 144, 1), " psi · ", fmt(I.beta / 144, 4), " ksi")), /*#__PURE__*/React.createElement(GeoMirror, { label: "Bond length", val: I.LbProvided, unit: "ft" })),
  /*#__PURE__*/React.createElement("div", { className: "mt-3" },
    /*#__PURE__*/React.createElement("button", { onClick: () => gotoSoilProfileTab(setRailTab),
      className: "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50 transition" },
      /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[10px] tracking-wider" }, "◈ SOIL PROFILE \u2192 Soil profile tab"),
      /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[9px] text-slate-500" }, (Array.isArray(I.soilLayers) ? I.soilLayers.length : 0), " layer", (Array.isArray(I.soilLayers) && I.soilLayers.length === 1) ? "" : "s", " · edit")),
    /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug" }, "Layered p-y soil model used by the lateral analysis (Module 02) and the buckling fixity estimate. Same workspace as the button in Module 02."))), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(PdLatInPanel, { I: I, set: set }), /*#__PURE__*/(I.pileType === "micropile") && /*#__PURE__*/React.createElement(Panel, {
    title: "Resistance Factors"
  },
  /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug pdNL", style: { background: "rgba(138,90,31,0.09)", color: "#7a4d15", border: "1px solid rgba(138,90,31,0.28)" } }, pdNL("AASHTO φ presets.", [
    ["Use:", "pick a condition to ", /*#__PURE__*/React.createElement("b", null, "seed"), " the fields below — values stay fully editable."],
    ["Status:", "values of the AASHTO LRFD 10th Ed. (2024), as starting points. φc: 0.95 steel only, 0.90 composite."]], { act: ["Verify every value against your controlling AASHTO edition and any agency amendment before sealed use."] })),
  /*#__PURE__*/React.createElement("div", { className: "space-y-1.5 mb-2.5" },
    Object.entries(PHI_PRESETS).map(([grpKey, grp]) =>
      /*#__PURE__*/React.createElement("div", { key: grpKey, className: "flex items-center gap-1.5" },
        /*#__PURE__*/React.createElement("span", { className: "text-[8.5px] font-mono-tech text-slate-500", style: { minWidth: "104px" } }, grp.label),
        /*#__PURE__*/React.createElement("select", {
          className: "flex-1 font-mono-tech text-[9px] px-1.5 py-1 bg-white border border-slate-300 rounded-sm outline-none focus:border-[var(--accent)]",
          style: { minWidth: 0 },   // the list stays inside the panel whatever the length of the preset names
          value: "",
          title: grp.ref,
          onChange: e => {
            const idx = parseInt(e.target.value, 10);
            if (isNaN(idx)) return;
            const opt = grp.options[idx];
            for (const [k, val] of Object.entries(opt.set)) set(k, val);
            set('phiPresetNote', { grp: grp.label, name: opt.name, ref: grp.ref, note: opt.note, v: opt.v });
            e.target.value = "";
          }
        },
          /*#__PURE__*/React.createElement("option", { value: "" }, "— seed from AASHTO preset —"),
          grp.options.map((opt, i) =>
            /*#__PURE__*/React.createElement("option", { key: i, value: String(i) }, (opt.v === "guess" ? "⚠ " : "") + opt.name)))))),
    I.phiPresetNote && /*#__PURE__*/React.createElement("div", { className: "p-1.5 rounded-sm text-[8.5px] leading-snug mb-2", style: { background: I.phiPresetNote.v === "guess" ? "rgba(178,59,59,0.07)" : "rgba(47,125,79,0.08)", color: "#334", border: "1px solid " + (I.phiPresetNote.v === "guess" ? "rgba(178,59,59,0.25)" : "rgba(47,125,79,0.2)") } },
      /*#__PURE__*/React.createElement("b", null, "Applied: "), I.phiPresetNote.name, I.phiPresetNote.v === "guess" ? /*#__PURE__*/React.createElement("span", { style: { color: "#b23b3b", fontWeight: 700 } }, "  ⚠ UNVERIFIED — confirm before use") : /*#__PURE__*/React.createElement("span", { style: { color: "#256436" } }, "  ✓ cited"),
      /*#__PURE__*/React.createElement("div", { className: "text-slate-500 mt-0.5" }, I.phiPresetNote.ref),
      /*#__PURE__*/React.createElement("div", { className: "text-slate-500 mt-0.5" }, I.phiPresetNote.note)),
  /*#__PURE__*/React.createElement("div", {
    className: "pd-phis"
  }, [["φgeo", "phiGeo"], ["φcc", "phiCC"], ["φcu", "phiCU"], ["φf", "phiF"], ["φc", "phiC"], ["φb", "phiB"], ["φv (unused)", "phiV"], ["φup", "phiUp"], ["φt", "phiT"], ["φv punch", "phiVpunch"]].map(([lbl, key]) =>
    /*#__PURE__*/React.createElement("div", { key: key, className: "pd-phi" },
      /*#__PURE__*/React.createElement(Field, { ck: key, label: lbl, value: I[key], onChange: v => set(key, v) }),
      /*#__PURE__*/React.createElement("button", { title: "AASHTO definition & options", onClick: () => setPhiInfo({ open: true, key: key }),
        className: "text-[9px] w-4 h-4 flex items-center justify-center rounded-full border border-slate-300 text-slate-400 hover:border-[var(--blueprint2)] hover:text-[var(--blueprint2)]" }, "\u24d8")))),
    // PDMG (2026-12-24): 20 % lower table factors in marginal ground, optional
    /*#__PURE__*/React.createElement("label", { className: "flex items-start gap-1.5 text-[12px] text-slate-600 cursor-pointer mt-2" },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", className: "mt-0.5", "aria-label": "Marginal ground", checked: !!I.mpMarginal, onChange: e => set('mpMarginal', e.target.checked) }),
      /*#__PURE__*/React.createElement("span", null, "Marginal ground: 20 % lower \u03c6 (10.5.5.2.5)",
        /*#__PURE__*/React.createElement("span", { className: "block text-[10px] text-slate-500 leading-snug" }, r.mg ? (r.mg.f < 1 ? "Used: \u03c6geo = 0.80 \u00d7 " + fmt(r.mg.geo0, 2) + " = " + fmt(r.mg.geo, 2) + ", \u03c6up = 0.80 \u00d7 " + fmt(r.mg.up0, 2) + " = " + fmt(r.mg.up, 2) + ", and the group block factors. Keep the table values in the fields above."
          : "Not applied to the active case: Extreme Event factors are used (10.5.5.3).") : "For potentially creeping or highly plastic soils, weak rock or other marginal ground."))),
    // F50 part b (O20): display only -- the phi_c default 0.80 is kept; the engineer picks 0.90 / 0.95
    /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] leading-snug mt-2", style: { color: "#7a4d15" } },
      "\u03c6c = ", fmt(I.phiC, 2), I.phiC < 0.90 ? ": conservative; " : ": ", "AASHTO 6.5.4.2 gives 0.90 composite / 0.95 steel.")), /*#__PURE__*/(I.pileType === "hpile") && /*#__PURE__*/React.createElement(Panel, {
    title: "Head fixity",
    sub: "fixed-head cap embedment criterion (06)"
  }, /*#__PURE__*/React.createElement(Field, { ck: "hpCapEmbedK", label: "Embedment criterion k", sub: "required embedment = k \u00d7 d (d or b\u1da0 by axis)", unit: "\u00d7 d", step: 0.5,
    value: I.hpCapEmbedK, onChange: v => set('hpCapEmbedK', (isFinite(v) && v) ? v : 2) })), /*#__PURE__*/(I.pileType !== "iab" && r.group && r.group.enable) && /*#__PURE__*/React.createElement(Panel, {
    title: "Group options",
    sub: "axial group efficiency (11)"
  }, /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-1.5 text-[12px] text-slate-600 cursor-pointer" },
    /*#__PURE__*/React.createElement("input", { type: "checkbox", checked: !!I.groupEtaOverride, onChange: e => set('groupEtaOverride', e.target.checked) }),
    "manually override \u03b7"),
    I.groupEtaOverride && /*#__PURE__*/React.createElement("div", { className: "mt-2 max-w-[180px]" },
      /*#__PURE__*/React.createElement(Field, { ck: "groupEta", label: "\u03b7 override", value: I.groupEta, onChange: v => set('groupEta', v) })),
    // F34 (O45): H-pile groups -- pile cap contact for the AASHTO 10.7.3.9 eta (cohesive soil)
    (r.group.capBasis === "hpile" || !!r.group.aashtoMP) && /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-1.5 text-[12px] text-slate-600 cursor-pointer mt-2" },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", "aria-label": "Pile cap in firm contact with the ground", checked: I.hpCapContact !== false, onChange: e => set('hpCapContact', e.target.checked) }),
      "pile cap in firm contact with the ground"),
    // PDHU (2026-12-22): optional H-pile group uplift check
    I.pileType === "hpile" && /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-1.5 text-[12px] text-slate-600 cursor-pointer mt-2" },
      /*#__PURE__*/React.createElement("input", { type: "checkbox", "aria-label": "Check group uplift", checked: !!I.hpGrpUpl, onChange: e => set('hpGrpUpl', e.target.checked) }),
      "check group uplift (10.7.3.11)"),
    I.pileType === "hpile" && I.hpGrpUpl && /*#__PURE__*/React.createElement("div", { className: "mt-2 grid grid-cols-2 gap-3" },
      /*#__PURE__*/React.createElement(Field, { ck: "hpGrpTu", label: "Group uplift demand", sub: "factored, net on the group; 0 = n \u00d7 T\u1d64", unit: "kip", value: I.hpGrpTu || 0, onChange: v => set('hpGrpTu', isNaN(v) ? 0 : v) }),
      /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mb-0.5" }, "Unit weight of the soil block"),
        /*#__PURE__*/React.createElement("select", { "aria-label": "Unit weight of the soil block", className: "w-full text-[10px] px-1 py-1 rounded-sm border border-slate-300 bg-white", value: I.hpGrpGam === "sub" ? "sub" : "eff", onChange: e => set('hpGrpGam', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "eff" }, "Layer \u03b3 as entered (effective below water)"),
          /*#__PURE__*/React.createElement("option", { value: "sub" }, "\u03b3 \u2212 62.4 pcf in every layer (all below water)")))),
    I.pileType === "hpile" && I.hpGrpUpl && !r.group.upl && /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mt-1" }, r.group.nPiles > 1 ? "No uplift demand in the active case: nothing to check." : "One pile: no group."),
    (r.group.capBasis === "hpile" || !!r.group.aashtoMP) && r.group.aashto ? /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mt-2" }, "Computed \u03b7 = ", fmt(r.group.eta_auto, 3), " (AASHTO 10.7.3.9: ", r.group.aashto.etaCase, "; cap contact matters only in cohesive soil: η < 1 only when the cap is not in contact and the surface soil is soft: clay S_u < " + fmt(HP_SOFT_SU_KSF, 2) + " ksf or sand / silt N60 < " + HP_SOFT_N60 + "). Group layout and cap loads are set in the Pile group workspace (Loads & group tab).") :
    /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mt-2" }, "Computed \u03b7 = ", fmt(r.group.eta, 3), r.group.spacingOKforEta ?" (spacing \u2265 3\u00d7 " + (r.group.etaBlbl || "bond dia") + " \u2192 individual elements)" : " (Converse-Labarre)", ". Group layout and cap loads are set in the Pile group workspace (Loads & group tab).")), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Panel, {
    title: "Buckling",
    sub: "unsupported span and column parameters (10)"
  }, /*#__PURE__*/React.createElement(Toggle, {
    label: "Evaluate buckling over an unsupported span",
    sub: r.buckling.auto ? "on automatically: the pile has an unsupported length (stickup " + fmt(r.buckling.stickPos, 1) + " ft + design scour " + fmt(r.buckling.scourBkl, 1) + " ft; AASHTO 10.9.3.10.2, 10.7.3.13.4)" : "enable if a void or soft/liquefiable layer removes continuous soil bracing; on automatically with a stickup or design scour",
    on: r.buckling.enable,
    onChange: v => { if (!r.buckling.auto) set('bucklingEnable', v); }   // PDA-H2
  }), r.buckling.enable && /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-3 mt-3" },
    /*#__PURE__*/React.createElement(Field, { ck: "Kb", label: "Effective length factor K", sub: "free \u2248 2.1 \u00b7 fixed \u2248 1.2 (AASHTO C4.6.2.5)", value: I.Kb, step: 0.1, onChange: v => set('Kb', v) }),
    /*#__PURE__*/React.createElement(Field, { label: "Added unsupported length", sub: "scour / void / soft layer below grade", unit: "ft", step: 0.5,
      value: Math.max((I.LuFree || 0) - r.buckling.stickPos, 0),
      onChange: v => { const add = Math.max(isFinite(v) ? v : 0, 0); set('LuFree', r.buckling.stickPos + add); } }),
    /*#__PURE__*/React.createElement(Field, { label: "P-crit ramp cap", sub: "\u00d7 F\u1d67A, default 10", unit: "\u00d7", step: 1,
      value: I.bklCapMult != null && isFinite(I.bklCapMult) ? I.bklCapMult : 10,
      onChange: v => set('bklCapMult', isFinite(v) && v > 0 ? v : 10) }),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 leading-snug self-end pb-1" },
      "L\u1d64 = stickup ", fmt(r.buckling.stickPos, 1), " ft + ", r.buckling.scourBkl > 0 ? "max(added, design scour " + fmt(r.buckling.scourBkl, 1) + " ft)" : "added", " = ", /*#__PURE__*/React.createElement("b", null, fmt(r.buckling.Lu_free, 1), " ft"))),   // PDA-D12
    // PDRL (2026-11-12): manual fixity-depth override, moved from Module 10 (method tabs 1-2 only; same keys and handlers)
    r.buckling.enable && r.buckling.bklTab !== "pcrit" && /*#__PURE__*/React.createElement("div", { className: "mt-3 pt-2 border-t border-slate-200" },
      /*#__PURE__*/React.createElement("label", { className: "flex items-center gap-1.5 text-[11px] text-slate-600" },
        /*#__PURE__*/React.createElement("input", {
          type: "checkbox", checked: !!I.bklLfOverride,
          onChange: e => {
            const b = r.buckling, tab = b.bklTab;
            if (e.target.checked && b.methods[tab] && !I.LfBuckle) set('LfBuckle', parseFloat(b.methods[tab].Lf.toFixed(1)));
            set('bklLfOverride', e.target.checked);
          }
        }),
        /*#__PURE__*/React.createElement("span", null, "Override the fixity depth L\u1da0 manually (method ", r.buckling.bklTab === "deflmatch" ? "2 \u00b7 deflection-matched" : "1 \u00b7 Davisson", ", Module 10)")),
      r.buckling.lfOverrideActive && /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 mt-1" },
        /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-500" }, "L\u1da0 ="),
        /*#__PURE__*/React.createElement(PdNumIn, {
          type: "number", step: "0.5", "aria-label": "Manual fixity depth override, ft", ck: "LfBuckle", className: "w-20 text-[11px] border border-slate-300 rounded-sm px-1 py-0.5",
          value: I.LfBuckle, onChange: e => set('LfBuckle', parseFloat(e.target.value) || 0)
        }),
        /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-500" }, "ft"),
        /*#__PURE__*/React.createElement("span", { className: "text-[9px]", style: { color: "#8a5a1f" } },
          "override active \u2014 the computed value (", r.buckling.methods[r.buckling.bklTab] ? fmt(r.buckling.methods[r.buckling.bklTab].Lf, 1) : "\u2014", " ft) is not used")),
      ),
    r.buckling.enable && /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mt-2" },
      "The ramp's real endpoint is non-convergence; the cap only bounds runtime. Truncating low is unconservative \u2014 on LPILE Ex. 23 a 2\u00d7 cap returned +25.9% over the true P\u1d04\u1d63, while R\u00b2 improved.")), /*#__PURE__*/(I.pileType === "micropile") && /*#__PURE__*/React.createElement(Panel, {
    title: "Uplift",
    sub: "tension / uplift demand (09)"
  }, /*#__PURE__*/React.createElement(Field, {
    label: "Factored uplift demand, Tu",
    sub: r.tension.tensionDemandSource === "case" ? "from load cases (max tension) — edit cases in the Loads & group tab" : "standalone input; a tension load case overrides this if larger",
    unit: "kip",
    value: I.Tu,
    onChange: v => set('Tu', isNaN(v) ? 0 : v)
  }),
  // F42 (O2): casing threaded-joint tension efficiency (default 0 % = casing neglected in tension)
  /*#__PURE__*/React.createElement("div", { className: "mt-3" }, /*#__PURE__*/React.createElement(Field, {
    label: "Casing threaded-joint tension efficiency",
    sub: "% of the casing tensile capacity; 0 = casing neglected in tension (FHWA NHI-05-039) unless the joint capacity is documented",
    unit: "%",
    value: I.casingJointTenEff != null ? I.casingJointTenEff : 0,
    onChange: v => set('casingJointTenEff', v),
    ck: "casingJointTenEff"
  }))), /*#__PURE__*/(I.pileType === "micropile") && /*#__PURE__*/React.createElement(Panel, {
    title: "Load test bars",
    sub: "verification and proof tests (08) \u00b7 bar held at \u2264 80% of yield"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(BarSelect, {
    I: I, set: set, areaKey: "AbVerf", setGrade: false, label: "Verification bar" }),
    /*#__PURE__*/React.createElement("button", { onClick: () => {
      const req = r.tests.Pn_geo / (0.8 * I.fyb);
      const pick = BAR_CATALOG.filter(b => b.Ab >= req).sort((a, b) => a.Ab - b.Ab)[0];
      set('AbVerf', pick ? pick.Ab : +(req.toFixed(2)));
    }, className: "mt-1 w-full font-mono-tech text-[9px] px-2 py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50" },
      "\u21bb autosize \u2192 test to P", /*#__PURE__*/React.createElement("sub", null, "n,geo"), " = ", fmt(r.tests.Pn_geo, 0), " kip")),
  /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(BarSelect, {
    I: I, set: set, areaKey: "AbProof", setGrade: false, label: "Proof bar" }),
    /*#__PURE__*/React.createElement("button", { onClick: () => {
      const req = r.tests.STL / (0.8 * I.fyb);
      const pick = BAR_CATALOG.filter(b => b.Ab >= req).sort((a, b) => a.Ab - b.Ab)[0];
      set('AbProof', pick ? pick.Ab : +(req.toFixed(2)));
    }, className: "mt-1 w-full font-mono-tech text-[9px] px-2 py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50" },
      "\u21bb autosize \u2192 test to STL = ", fmt(r.tests.STL, 0), " kip")),
  /*#__PURE__*/React.createElement(Field, {
    label: "Verification bar Ab",
    sub: "#14 = 2.25",
    unit: "in²",
    value: I.AbVerf,
    onChange: v => set('AbVerf', v),
    ck: "AbVerf"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Proof bar Ab",
    sub: "#11 = 1.56",
    unit: "in²",
    value: I.AbProof,
    onChange: v => set('AbProof', v),
    ck: "AbProof"
  }))), /*#__PURE__*/(I.pileType === "micropile") && /*#__PURE__*/React.createElement(Panel, {
    title: "Cap geometry",
    sub: "pile-head bearing (06) and punching shear (07)"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3"
  }, /*#__PURE__*/React.createElement(Field, {
    label: "Edge distance 1",
    sub: "pile centre to cap edge",
    unit: "ft",
    value: I.de1,
    onChange: v => set('de1', v),
    ck: "de1"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Edge distance 2",
    sub: "pile centre to cap edge",
    unit: "ft",
    value: I.de2,
    onChange: v => set('de2', v),
    ck: "de2"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Cap thk 1",
    unit: "ft",
    value: I.t1,
    onChange: v => set('t1', v),
    ck: "t1"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Cap thk 2",
    unit: "ft",
    value: I.t2,
    onChange: v => set('t2', v),
    ck: "t2"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Head embed",
    unit: "ft",
    value: I.he1,
    onChange: v => set('he1', v),
    ck: "he1"
  }), /*#__PURE__*/React.createElement(Field, {
    label: "Cap bar dia",
    unit: "in",
    value: I.capBar,
    onChange: v => set('capBar', v),
    ck: "capBar"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-2", "data-rtab-fixed": "project"   // PDLY: in the Project tab only (it was repeated under every input tab)
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => { if (window.__pdSetOutTab) window.__pdSetOutTab("report"); },
    className: "w-full font-mono-tech text-[11px] tracking-wider py-2 rounded-sm border border-[var(--blueprint)] text-[var(--blueprint)] hover:bg-slate-50 transition"
  }, "◰ Open the calculation report (Report tab)"), /*#__PURE__*/React.createElement("button", {
    onClick: printReport,
    className: "w-full font-mono-tech text-[12px] tracking-wider py-2.5 rounded-sm text-white hover:opacity-90 transition",
    style: {
      background: "var(--blueprint)"
    }
  }, "↧ Print / save PDF report"), /*#__PURE__*/React.createElement("button", {
    onClick: downloadManual,
    className: "w-full font-mono-tech text-[11px] tracking-wider py-2 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50 transition"
  }, "↓ Download user manual (theory + methodology)"))), /*#__PURE__*/React.createElement("div", { className: "pd-split no-print", role: "separator", "aria-orientation": "vertical", tabIndex: 0,
    "aria-label": "Width of the input and output panels (arrow keys move it, Home / End to the limits, double-click or Enter resets)",
    title: "Drag to change the width of the input and output panels; double-click to reset" }), /*#__PURE__*/pdNegMain(negBlk, negErr, goNeg, I.pileType, {
    className: "main-col"
  },
  /*#__PURE__*/React.createElement(OutTabs, { pileType: I.pileType, I: I, r: r }),
  /*#__PURE__*/React.createElement(PdReportTab, { I: I, r: r, pyRes: pyRes, pcr: pcr, sel: rptSel, setSel: setRptSel }),   // PDRP: Report output tab (stays with an input error: pdNegMain)
  React.createElement(PdResCard, { I: I, r: r }), React.createElement(PdNomenTab, { I: I, r: r, pyRes: pyRes, pcr: pcr }),   // PDNM
  /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(LoadCasesCard, { variant: "summary", cases: cases, updCases: updCases, applyCase: applyCase, runAllCases: runAllCases, caseRes: caseRes, I: I, activeIdx: activeIdx, setActive: i => set('activeCase', i), onEdit: () => gotoLoadsTab(setRailTab, "cases") }),
  /*#__PURE__*/React.createElement(UtilizationDashboard, { r: r, I: I, pyRes: pyRes }),
  /*#__PURE__*/React.createElement(Module, {
    idx: "G",
    title: "Geometry & Code-Limit Checks",
    gfx: true,
    code: I.pileType === "iab" ? "MassDOT \u00a73.10 \u00b7 integral abutment pile geometry, section, fixity" : I.pileType === "hpile" ? "Driven H-pile geometry \u00b7 section, embedment, bearing stratum" : "AASHTO 10.9 / FHWA NHI-05-039 · uncased flexure, bond length, diameter, plunge",
    status: I.pileType === "iab" ? (r.iab ? r.iab.simplifiedApplies : true) : I.pileType === "hpile" ? (r.hpileHeadFix ? r.hpileHeadFix.pass : true) : r.geoChecks.pass,
    open: open[12],
    onToggle: () => toggle(12)
  }, I.pileType === "iab"
    ? /*#__PURE__*/React.createElement(React.Fragment, null,
        /*#__PURE__*/React.createElement("div", { className: "text-[11px] text-slate-600 leading-snug mb-3 pdNL" }, pdNL(
          "Integral abutment pile geometry (MassDOT §3.10).", [["Piles:", "a single row of vertical H-piles supports the abutment, embedded 2 ft into the cap, with a 3-ft crushed-stone trench below the cap to reduce lateral restraint against thermal movement (§3.10.10.4)."], ["Orientation:", "webs are oriented parallel to the abutment so thermal movement bends the pile about its weak axis."]])),
        /*#__PURE__*/React.createElement("div", { className: "grid pd-geom-grid gap-4 items-start mb-3" },
          /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "bg-slate-50 rounded-sm p-2 border border-slate-200 overflow-hidden" },
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Soil profile & abutment pile (depth to scale)"),
            /*#__PURE__*/React.createElement(SoilPileProfile, { r: r, I: I, pyRes: pyRes })),
          /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Section & geometry"),
            r.iab ? /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
              /*#__PURE__*/React.createElement("tbody", null,
                [["Section", r.iab.sect.label + " (Grade 50)"],
                 ["A_g", fmt(r.iab.sect.Ag, 1) + " in\u00b2"],
                 ["Z_x / Z_y", fmt(r.iab.sect.Zx, 0) + " / " + fmt(r.iab.sect.Zy, 1) + " in\u00b3"],
                 ["S_x / S_y", fmt(r.iab.sect.Sx, 1) + " / " + fmt(r.iab.sect.Sy, 1) + " in\u00b3"],
                 ["r_y", fmt(r.iab.sect.ry, 2) + " in"],
                 ["Bending axis", "weak (y-y) \u2014 webs \u2225 abutment"],
                 ["Soil type", r.iab.si + " \u00b7 " + r.iab.soil.name],
                 ["Skew", fmt(r.iab.skew, 0) + "\u00b0"],
                 ["Depth to fixity L_f", fmt(r.iab.Lf, 0) + " ft"],
                 ["Equivalent length L_e", fmt(r.iab.Le, 1) + " ft"],
                 ["Required pile length", fmt(r.iab.reqLength, 0) + " ft (" + r.iab.tipGovern + ")"],
                 ["Pile embedment in cap", "2 ft (\u00a73.10.10.3)"]].map((row, i) =>
                  /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
                    /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top text-slate-500" }, row[0]),
                    /*#__PURE__*/React.createElement("td", { className: "py-0.5 align-top text-right", style: { color: "#14304a", whiteSpace: "nowrap" } }, row[1])))))
              : null,
            /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-2 leading-snug" }, "Only HP10\u00d757 and HP12\u00d784 (Grade 50) are permitted for integral abutment piles \u2014 the only sections that stay compact enough to develop a plastic hinge (\u00a73.10.10.1). Detailed checks are in the Integral Abutment modules below."))))
    : I.pileType === "hpile"
    ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", { className: "text-[11px] text-slate-600 leading-snug mb-3 pdNL" }, pdNL(
    "Geometry summary for the driven steel H-pile.", [["Embedded length:", "the section is driven to the embedded length shown."], ["Resistance:", "axial resistance is developed by tip bearing and skin friction (Module 01), and structural capacity is checked in Modules 03 to 09."], ["Elevation:", "shows the section, soil layers, bearing stratum, cap embedment, and stickup to scale."]])),
  /*#__PURE__*/React.createElement("div", { className: "grid pd-geom-grid gap-4 items-start mb-3" },
    /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "bg-slate-50 rounded-sm p-2 border border-slate-200 overflow-hidden" },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Soil profile & pile elevation (depth to scale)"),
      /*#__PURE__*/React.createElement(SoilPileProfile, { r: r, I: I, pyRes: pyRes })),
    /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Geometry summary"),
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
        /*#__PURE__*/React.createElement("tbody", null,
          [["Section", "HP " + fmt(I.hpD, 2) + " \u00d7 " + fmt(I.hpBf, 2) + " (" + (I.hpGrade || "") + ")"],
           ["Depth d / flange b_f", fmt(I.hpD, 2) + " / " + fmt(I.hpBf, 2) + " in"],
           ["Flange t_f / web t_w", fmt(I.hpTf, 3) + " / " + fmt(I.hpTw, 3) + " in"],
           (r.hpileStruct && r.hpileStruct.corr)
             ? ["Gross area A_g", fmt(hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape }).A, 2) + " in\u00b2 (" + fmt(r.hpileStruct.Ag, 2) + " after section loss)"]
             : ["Gross area A_g", fmt(r.hpileStruct ? r.hpileStruct.Ag : 0, 2) + " in\u00b2"],
           ...((r.hpileStruct && r.hpileStruct.corr) ? [["Section loss / face", fmt(r.hpileStruct.corr.loss, 4) + " in, " + fmt(r.hpileStruct.corr.top, 1) + "\u2013" + fmt(r.hpileStruct.corr.bot, 1) + " ft"]] : []),
           ["Yield F_y", fmt(I.hpFy, 0) + " ksi"],
           ["Bending axis", I.hpAxis === "weak" ? "weak (y-y)" : "strong (x-x)"],
           ...(hpWebOn(I) ? [["Web parallel to (group)", "plan " + hpWebDirOf(I) + " (Group rows: V\u2093 " + hpAxN(hpAxisOfDir(I, "x")) + ", V_y " + hpAxN(hpAxisOfDir(I, "y")) + ")"]] : []),
           ["Embedded length", fmt(Math.max(I.solverLembed || 30, 1), 1) + " ft below grade"],
           ["Stickup / free length", fmt(I.solverFree, 1) + " ft " + (I.solverFree < 0 ? "(head below grade)" : (I.solverFree > 0 ? "above grade" : "(at grade)"))],
           ["Pile toe depth", fmt(Math.max(I.solverLembed || 30, 1), 1) + " ft below grade"],
           ["Cap embedment", fmt(I.hpCapEmbed || 0, 1) + " in"],
           ["Head condition", I.solverHead === "fixed" ? "fixed" : "free / pinned"]].map((row, i) =>
            /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
              /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top text-slate-500" }, row[0]),
              /*#__PURE__*/React.createElement("td", { className: "py-0.5 align-top text-right", style: { color: "#14304a", whiteSpace: "nowrap" } }, row[1]))))),
      r.hpileHeadFix && r.hpileHeadFix.isFixedHead && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug", style: r.hpileHeadFix.develops ? { background: "rgba(47,111,62,0.07)", color: "#256436", border: "1px solid rgba(47,111,62,0.25)" } : { background: "rgba(178,59,59,0.08)", color: "#8a2a2a", border: "1px solid rgba(178,59,59,0.3)" } },
        r.hpileHeadFix.develops ? "\u2713 " : "\u26a0 ", "Fixed head + cap embedment ", fmt(r.hpileHeadFix.capEmbed_in, 1), " in ", r.hpileHeadFix.develops ? "\u2265 " : "< ", "required ", fmt(r.hpileHeadFix.embedReq_in, 1), " in (", fmt(r.hpileHeadFix.kFix, 1), "\u00d7d). ",
        r.hpileHeadFix.develops ? "Adequate to develop the fixed-head moment connection \u2014 see Module 06." : "Insufficient to develop a fixed-head moment connection \u2014 the head will behave as pinned. Increase embedment or reanalyze as free/pinned (Module 06)."))),
  // F57 (O27): the empty "Cross-section (to scale, in)" plot is removed; the section is drawn on the
  // Structural tab (S-1, H-pile cross-section to scale)
  /*#__PURE__*/React.createElement("div", { className: "mb-3" },
    /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 leading-snug mb-1" }, "The cross-section drawing to scale is S-1 on the Structural tab. ", (r.hpileStruct && r.hpileStruct.corr) ? "The derivation below is for the nominal section; with the section loss entered, the structural checks (03\u201309) use the corroded section. " : null,
          /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => { const c = [...document.querySelectorAll(".pd-gfx-card")].find(x => { const b = x.querySelector(".module-badge"); return b && b.textContent === "S-1"; }); if (c) { showOutTabOf(c); setTimeout(() => c.scrollIntoView({ block: "start" }), 30); } }, className: "underline text-[var(--blueprint2)]" }, "S-1 \u2192")),
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Derived section properties \u2014 derivation"),
        (() => {
          // ABPX2: hpT = the properties the checks use (tabulated AISC for a rolled shape at its dimensions); hp = the three-rectangle
          // values derived below (the same as hpT for a custom section)
          const hpT = hpileSection({ d: I.hpD, bf: I.hpBf, tf: I.hpTf, tw: I.hpTw, Fy: I.hpFy, E: I.E || 29000, shape: I.hpShape });
          const hp = hpT.tab ? Object.assign({}, hpT, hpT.calc) : hpT;
          const d = I.hpD, bf = I.hpBf, tf = I.hpTf, tw = I.hpTw, Es = I.E || 29000;
          const hw = d - 2 * tf, df = d / 2 - tf / 2;
          const axisStrong = I.hpAxis !== "weak";
          const I_sel = axisStrong ? hpT.Ix : hpT.Iy;
          return /*#__PURE__*/React.createElement("div", null,
            hpT.tab && /*#__PURE__*/React.createElement("div", { className: "text-[10px] leading-snug mb-1 p-1.5 rounded-sm", style: { background: "#eef6f0", color: "#1f5135" } },
              "Rolled section " + hpT.tab + " at its AISC dimensions: the checks and the p\u2013y stiffness use the tabulated AISC properties (fillets included): A = " + fmt(hpT.A, 2) + " in\u00b2, I", /*#__PURE__*/React.createElement("sub", null, "x"), " = " + fmt(hpT.Ix, 0) + ", I", /*#__PURE__*/React.createElement("sub", null, "y"), " = " + fmt(hpT.Iy, 0) + " in\u2074, S", /*#__PURE__*/React.createElement("sub", null, "x"), " = " + fmt(hpT.Sx, 1) + ", S", /*#__PURE__*/React.createElement("sub", null, "y"), " = " + fmt(hpT.Sy, 1) + ", Z", /*#__PURE__*/React.createElement("sub", null, "x"), " = " + fmt(hpT.Zx, 1) + ", Z", /*#__PURE__*/React.createElement("sub", null, "y"), " = " + fmt(hpT.Zy, 1) + " in\u00b3, r", /*#__PURE__*/React.createElement("sub", null, "x"), " = " + fmt(hpT.rx, 2) + ", r", /*#__PURE__*/React.createElement("sub", null, "y"), " = " + fmt(hpT.ry, 2) + " in (AISC Steel Construction Manual, 15th Ed.). The three-rectangle values below are for reference."),
            /*#__PURE__*/React.createElement(Narr, null, "All properties are computed for the built-up I-section from its two flanges (", /*#__PURE__*/React.createElement(RTex, { tex: `b_f\\times t_f` }), ") and web (", /*#__PURE__*/React.createElement(RTex, { tex: `t_w\\times h_w` }), "), with fillet radii neglected. The clear web height is ", /*#__PURE__*/React.createElement(RTex, { tex: `h_w=d-2t_f=${fmt(d,2)}-2(${fmt(tf,3)})=${fmt(hw,2)}\\text{ in}` }), "."),
            /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Gross area" }),
            /*#__PURE__*/React.createElement(Calc, { label: "Area", eq: `A=2b_ft_f+h_wt_w=2(${fmt(bf,2)})(${fmt(tf,3)})+(${fmt(hw,2)})(${fmt(tw,3)})`, result: `=${fmt(hp.A,2)}\\text{ in}^2` }),
            /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Strong axis (x\u2013x)" }),
            /*#__PURE__*/React.createElement(Calc, { label: "Flange centroid offset", eq: `d_f=\\dfrac{d}{2}-\\dfrac{t_f}{2}=${fmt(df,3)}\\text{ in}` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Moment of inertia", eq: `I_x=2\\left[\\dfrac{b_ft_f^3}{12}+b_ft_fd_f^2\\right]+\\dfrac{t_wh_w^3}{12}`, result: `=${fmt(hp.Ix,1)}\\text{ in}^4`, cite: "flanges (parallel-axis) + web" }),
            /*#__PURE__*/React.createElement(Calc, { label: "Section modulus", eq: `S_x=\\dfrac{I_x}{d/2}=\\dfrac{${fmt(hp.Ix,1)}}{${fmt(d/2,2)}}=${fmt(hp.Sx,2)}\\text{ in}^3` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Radius of gyration", eq: `r_x=\\sqrt{I_x/A}=\\sqrt{${fmt(hp.Ix,1)}/${fmt(hp.A,2)}}=${fmt(hp.rx,2)}\\text{ in}` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Plastic modulus", eq: `Z_x=b_ft_f(d-t_f)+\\dfrac{t_wh_w^2}{4}=${fmt(hp.Zx,1)}\\text{ in}^3`, note: "reference only; flexure uses elastic S" }),
            /*#__PURE__*/React.createElement(RptHeading, { n: "3", title: "Weak axis (y\u2013y)" }),
            /*#__PURE__*/React.createElement(Calc, { label: "Moment of inertia", eq: `I_y=2\\cdot\\dfrac{t_fb_f^3}{12}+\\dfrac{h_wt_w^3}{12}=${fmt(hp.Iy,1)}\\text{ in}^4` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Section modulus", eq: `S_y=\\dfrac{I_y}{b_f/2}=\\dfrac{${fmt(hp.Iy,1)}}{${fmt(bf/2,2)}}=${fmt(hp.Sy,2)}\\text{ in}^3` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Radius of gyration", eq: `r_y=\\sqrt{I_y/A}=${fmt(hp.ry,2)}\\text{ in}` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Plastic modulus", eq: `Z_y=\\dfrac{t_fb_f^2}{2}+\\dfrac{h_wt_w^2}{4}=${fmt(hp.Zy,1)}\\text{ in}^3`, note: "reference only" }),
            /*#__PURE__*/React.createElement(RptHeading, { n: "4", title: "Flexural stiffness & compactness" }),
            /*#__PURE__*/React.createElement(Calc, { label: "Bending stiffness (governing axis)", eq: `EI=E\\,I_{${axisStrong ? "x" : "y"}}=${fmt(Es,0)}\\times ${fmt(I_sel,1)}=${fmt(Es*I_sel/1e3,0)}\\text{k }\\text{kip}\\cdot\\text{in}^2`, cite: "fed to p\u2013y solver" }),
            /*#__PURE__*/React.createElement(Calc, { label: "Flange slenderness", eq: `\\lambda_f=\\dfrac{b_f/2}{t_f}=${fmt(hp.flange_bt,2)}`, result: `\\text{(${hp.flangeFlexClass})}` }),
            /*#__PURE__*/React.createElement(Calc, { label: "Web slenderness", eq: `\\lambda_w=\\dfrac{h_w}{t_w}=${fmt(hp.web_htw,2)}`, result: `\\text{(${hp.webFlexClass})}` }),
            /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug" },
              "True I-section composition (flange own-inertia + parallel-axis transfer + web), fillets neglected \u2014 I_x and S_x are 1 to 1.5 % below the rolled-section tables, I_y and S_y within 0.1 %. The p\u2013y bending analysis uses EI = E\u00b7I with this Ix (or Iy), not a solid-rectangle stiffness."));
        })())),
  /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 leading-snug" },
    "Detailed geotechnical and structural checks are in Module 01 (geotechnical) and Modules 03 to 09 (structural). This section consolidates the driven-pile geometry only."))
    : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", { className: "text-[11px] text-slate-600 leading-snug mb-3 pdNL" }, pdNL(
    "Consolidated geometry and code-limit checks.", [["Headline check:", "uncased-section flexural adequacy."], ["Why:", "below the casing tip the section is bar-plus-grout only, with a small nominal capacity — the casing should extend deep enough that the moment there is within the uncased section’s φM", /*#__PURE__*/React.createElement("sub", null, "n"), ", leaving the uncased bond zone essentially axial."]])),
  /*#__PURE__*/React.createElement("div", { className: "grid pd-geom-grid gap-4 items-start mb-3" },
    /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "bg-slate-50 rounded-sm p-2 border border-slate-200 overflow-hidden" },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Soil profile & pile elevation (depth to scale)"),
      /*#__PURE__*/React.createElement(SoilPileProfile, { r: r, I: I, pyRes: pyRes })),
    /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Geometry summary"),
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
        /*#__PURE__*/React.createElement("tbody", null,
          [["Casing OD (nominal)", fmt(I.OD, 3) + " in"],
           ["Bond-zone hole d\u2095", fmt(r.geo.dh, 3) + " in" + (I.dhBondSeparate && I.dhBond > 0 ? " (entered)" : " (= casing OD)")],
           ["Wall / corroded wall", fmt(I.tc, 3) + " / " + fmt(I.tc - (I.corr || 0), 3) + " in"],
           ["Cased length (head → tip)", fmt(r.geo.L_cased, 1) + " ft"],
           ["Plunge (overlap in cased len)", fmt(r.geo.L_plunge, 1) + " ft"],
           ["Casing tip depth", fmt(r.geo.casingTip, 1) + " ft below head"],
           ["Top of bond zone", fmt(r.geo.topOfBond, 1) + " ft below head"],
           ["Bond length (grout-to-ground)", fmt(r.geo.L_bond, 1) + " ft"],
           ["Uncased bond below tip", fmt(r.geo.L_uncasedBond, 1) + " ft"],
           ["Pile toe depth", fmt(r.geo.bondBottom, 1) + " ft below head"],
           ["Stickup / free length", fmt(I.solverFree, 1) + " ft " + (I.solverFree < 0 ? "(head below grade)" : (I.solverFree > 0 ? "above grade" : ""))],
           ["Cap embedment", fmt(I.capEmbed || 0, 1) + " in"],
           ["Head condition", I.solverHead === "fixed" ? "fixed" : "free / pinned"]].map((row, i) =>
            /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
              /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top text-slate-500" }, row[0]),
              /*#__PURE__*/React.createElement("td", { className: "py-0.5 align-top text-right", style: { color: "#14304a", whiteSpace: "nowrap" } }, row[1]))))),
      r.headFix && r.headFix.isFixedHead && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-1.5 rounded-sm text-[9px] leading-snug", style: r.headFix.develops ? { background: "rgba(47,111,62,0.07)", color: "#256436", border: "1px solid rgba(47,111,62,0.25)" } : { background: "rgba(178,59,59,0.08)", color: "#8a2a2a", border: "1px solid rgba(178,59,59,0.3)" } },
        r.headFix.develops ? "✓ " : "⚠ ", "Fixed head + cap embedment ", fmt(r.headFix.capEmbed_in, 1), " in ", r.headFix.develops ? "≥ " : "< ", "required ", fmt(r.headFix.embedReq_in, 1), " in (", fmt(r.headFix.kFix, 1), "×D). ",
        r.headFix.develops ? ("Adequate to develop the fixed-head moment connection (plain embedded " + (r.headFix.isHP ? "H-pile section" : "plunged casing") + ").") : "Insufficient to develop a fixed-head moment connection \u2014 the head will behave as pinned. Increase embedment or reanalyze as free/pinned."))),
  /*#__PURE__*/React.createElement("div", { className: "space-y-2" },
    /*#__PURE__*/React.createElement("div", { className: "bg-slate-50 rounded-sm p-2 border border-slate-200 mb-1" },
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Uncased flexure — derivation"),
      /*#__PURE__*/React.createElement(DerivLine, { label: "Bar plastic modulus", tex: `Z_{bar}=\\dfrac{d_b^3}{6}=\\dfrac{${fmt(r.geoChecks.db_un, 3)}^3}{6}=${fmt(r.geoChecks.Z_bar, 3)}\\text{ in}^3` }),
      /*#__PURE__*/React.createElement(DerivLine, { label: "Nominal capacity (bar only)", tex: `\\phi M_{n}=0.90\\,f_{yb}\\,Z_{bar}=0.90(${fmt(I.fyb || 75, 0)})(${fmt(r.geoChecks.Z_bar, 3)})/12=${fmt(r.geoChecks.phiMn_uncased, 2)}\\text{ kip}\\cdot\\text{ft}` }),
      /*#__PURE__*/React.createElement(DerivLine, { label: "Demand below casing tip", tex: `M_{u,unc}=\\max_{z\\,\\geq\\,z_{tip}}|M|=${fmt(r.geoChecks.M_belowTip, 1)}\\text{ kip}\\cdot\\text{ft}` }),
      /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-500 leading-snug" }, "M", /*#__PURE__*/React.createElement("sub", null, "u,unc"), ": ", belowTipSrcText(r.geoChecks), "."),
      /*#__PURE__*/React.createElement("div", { className: "text-[8px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL(null, [
        ["Bar-only capacity", "conservatively neglects grout compression (the fiber M–φ model, which includes grout, gives a higher uncased M", /*#__PURE__*/React.createElement("sub", null, "n"), " ≈ ", fmt(r.geoChecks.Mn_uncased_fiber != null ? r.geoChecks.Mn_uncased_fiber : 23, 0), " kip·ft — use that only if the grout’s tension/compression contribution is justified)."],
        ["Demand:", "M", /*#__PURE__*/React.createElement("sub", null, "u,unc"), " is the largest moment over the whole uncased length below the casing tip for the ", /*#__PURE__*/React.createElement("b", null, "active load case"), " (\"Run all cases\" checks each case's own profile)."],
        ["φ", "= 0.90 is kept for this bar-in-grout section (conservative; AASHTO 6.5.4.2's φ", /*#__PURE__*/React.createElement("sub", null, "f"), " = 1.00 is the steel-member flexure factor — verify)."]]))),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.uncasedFlex_pass,
      tex: r.lateralNoConv ? PY_NC_TEX : `\\phi M_{n,uncased}=${fmt(r.geoChecks.phiMn_uncased, 2)}\\text{ kip}\\cdot\\text{ft}${r.geoChecks.uncasedFlex_pass ? ' \\geq ' : ' < '}M_{u,unc}=${fmt(r.geoChecks.M_belowTip, 1)}\\text{ kip}\\cdot\\text{ft}`,
      note: React.createElement("div", { className: "pdNL" }, pdNL(null, [["Capacity:", "uncased nominal from the central bar (grout tension neglected): φM_n = 0.90·f_yb·Z_bar."], ["Demand:", "M_u,unc is the largest moment over the whole uncased length below the casing tip (" + belowTipSrcText(r.geoChecks) + ")."], ["Cased φM_n", "= " + fmt(r.geoChecks.casedMn, 1) + " kip·ft for comparison — the uncased section is far weaker, so keep demand off it (extend the casing past the active-moment zone)."]]))
    }), React.createElement(PdWorkedIn, { I: I, items: [{ mod: "02", txt: "M_u,unc", title: "Lateral Analysis \u2014 Maximum Moment" }] }),
    r.geoChecks.uncPM_c != null && /*#__PURE__*/React.createElement(CheckRow, {   // PDA-M1
      pass: r.geoChecks.uncPM_c <= 1.0 && !r.lateralNoConv,
      tex: r.lateralNoConv ? PY_NC_TEX : `\\tfrac{P_{u,unc}}{\\phi_{CU}R_n}+\\tfrac{M_{u,unc}}{\\phi M_n}=\\tfrac{${fmt(r.axial.Pu_unc != null ? r.axial.Pu_unc : I.STL, 1)}}{${fmt(r.axial.phiRn_ucased, 1)}}+\\tfrac{${fmt(r.geoChecks.M_belowTip, 2)}}{${fmt(r.geoChecks.phiMn_uncased, 2)}}=${fmt(r.geoChecks.uncPM_c, 3)}${r.geoChecks.uncPM_c <= 1 ? '\\leq' : '>'}1.0`,
      note: React.createElement("div", { className: "pdNL" }, pdNL("Uncased length, compression + flexure (AASHTO 10.9.3.10.1 → Sec. 5, 5.6.2):", [["Form:", "linear interaction with the bar-only φM_n (grout compression block neglected), an interim conservative form of the P–M check."], ["Inputs:", "P_u,unc and φ_CU R_n from Module 03."], ["Demand pair:", "P_u,unc is the axial load at the casing tip (STL − P_t) and M_u,unc the largest moment anywhere below the tip; the two maxima are taken together (conservative)."], ["Not used:", "a strain-compatibility P–M of the grout + bar section (5.6.2), which would credit the grout in compression."]]))
    }),
    r.geoChecks.uncPM_t != null && /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.uncPM_t <= 1.0 && !r.lateralNoConv,
      tex: r.lateralNoConv ? PY_NC_TEX : `\\tfrac{T_u-P_t}{\\phi_t f_{yb}A_b}+\\tfrac{M_{u,unc}}{\\phi M_n}=\\tfrac{${fmt(r.tension.Tu_unc, 1)}}{${fmt(r.tension.phiPn_tension, 1)}}+\\tfrac{${fmt(r.geoChecks.M_belowTip, 2)}}{${fmt(r.geoChecks.phiMn_uncased, 2)}}=${fmt(r.geoChecks.uncPM_t, 3)}${r.geoChecks.uncPM_t <= 1 ? '\\leq' : '>'}1.0`,
      note: "Uncased length, tension + flexure (AASHTO 10.9.3.10.1 \u2192 Sec. 5, 5.6.6.2): the bar alone carries T_u \u2212 P_t (5.6.6.1, Module 09); linear interaction with the bar-only \u03c6M_n (interim, conservative)."
    }), (r.geoChecks.uncPM_c != null || r.geoChecks.uncPM_t != null) && React.createElement(PdWorkedIn, { I: I, items: [{ mod: "03", txt: "\u03c6_CU R_n, P_u,unc", title: "Structural Axial Resistance" }, ...(r.geoChecks.uncPM_t != null ? [{ mod: "09", txt: "\u03c6_t f_yb A_b, T_u \u2212 P_t", title: "Tension / Uplift" }] : [])] }),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.Lb_geoReq_ok,
      tex: `L_{b,eff}=${fmt(r.geoChecks.Lb_eff, 1)}\\text{ ft}${r.geoChecks.Lb_geoReq_ok ? ' \\geq ' : ' < '}L_{b,req}=${fmt(r.geoChecks.Lb_req, 1)}\\text{ ft}`,
      note: React.createElement("div", { className: "pdNL" }, pdNL("Effective grout-to-ground bond, plunge included (the plunge length transfers load to the ground, AASHTO LRFD 10th Ed. 10.9.3.10.4):", [["Length:", "L_b,eff = L_bond" + (r.geo.Lb_scour > 0 ? " − L_scour" : "") + " = " + fmt(r.geoChecks.Lb_total, 1) + (r.geo.Lb_scour > 0 ? " − " + fmt(r.geo.Lb_scour, 1) + " (bond above the design scour line, 10.7.3.6)" : "") + " = " + fmt(r.geoChecks.Lb_eff, 1) + " ft."], ["Compared", "against the geotechnically-required bond (AASHTO 10.9.3.5, from Module 01)."]]))
    }),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.Lb_min_ok,
      tex: `L_{b,eff}=${fmt(r.geoChecks.Lb_eff, 1)}\\text{ ft}${r.geoChecks.Lb_min_ok ? ' \\geq ' : ' < '}L_{b,min}=${fmt(r.geoChecks.Lb_min_ft, 0)}\\text{ ft}`,
      note: "FHWA practical minimum effective bond length (≈ 10 ft). Shorter bonds are hard to verify by load test and sensitive to construction variability." + (r.geoChecks.Lb_notExcessive ? "" : " Note: effective bond exceeds ~" + fmt(r.geoChecks.Lb_max_ft, 0) + " ft — advisory only, added length gains little capacity.")
    }),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.dia_ok,
      advisory: true,
      tex: `${fmt(r.geoChecks.Db_min_in, 0)}\\text{ in}\\le d_h=${fmt(r.geoChecks.dh, 2)}\\text{ in}\\le ${fmt(r.geoChecks.Db_max_in, 0)}\\text{ in}`,
      note: "Bond-zone (drilled-hole) diameter vs the TYPICAL micropile range per FHWA NHI-05-039 \u2014 advisory only, not a code limit; does not affect the module or overall status." + (I.dhBondSeparate && I.dhBond > 0 ? " d\u2095 entered separately from the casing OD." : " d\u2095 = casing OD (set a separate bond-zone diameter in Pile Section if the bond zone is drilled differently).")
    }),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.plungeDev_ok,
      tex: `L_{plunge}=${fmt(r.geoChecks.L_plunge, 1)}\\text{ ft}${r.geoChecks.plungeDev_ok ? ' \\geq ' : ' < '}L_{plunge,min}=${fmt(Math.min(r.geoChecks.plungeMin_dev, r.geoChecks.L_bond), 1)}\\text{ ft}`,
      note: "Detailing rule (tool, not AASHTO): plunge \u2265 max(40\u00b7d_b, 3 ft). The AASHTO 10.9.3.10.5 checks (casing-to-grout bond and bar development over the plunge) follow."
    }),
    r.geoChecks.cgBond && /*#__PURE__*/React.createElement(CheckRow, {   // PDA-M3
      pass: r.geoChecks.cgBond.ok,
      tex: `\\phi\\tau\\pi ID\\,L_p=${fmt(r.geoChecks.cgBond.phiCB, 2)}(0.15)\\pi(${fmt(r.geoChecks.casID, 3)})(${fmt(r.geoChecks.L_plunge * 12, 0)})=${fmt(r.geoChecks.cgBond.phiRn, 1)}\\text{ kip}${r.geoChecks.cgBond.ok ? '\\geq ' : '<'}P_{cas}=${fmt(I.STL, 0)}(${fmt(r.geoChecks.cgBond.share, 3)})=${fmt(r.geoChecks.cgBond.Pcas, 1)}\\text{ kip}`,
      note: React.createElement("div", { className: "pdNL" }, pdNL("Casing-to-grout bond over the plunge (AASHTO 10.9.3.10.5):", [["Casing share:", "the casing's share of the load at the top of the plunge, by axial stiffness EA_c/(EA_c + EA_b + E_g·A_g) with E_g = 2500 f'c^0.33 = " + fmt(r.geoChecks.cgBond.Eg, 0) + " ksi" + (r.geoChecks.cgBond.Pcas > I.STL * r.geoChecks.cgBond.share ? " (tension governs: T_u × " + fmt(r.geoChecks.cgBond.shareT, 3) + ")" : "") + "."], ["Bond:", "τ = 0.15 ksi (lower end of C10.9.3.10.5 for smooth pipe) on the inner casing surface, φ = φ_CC."], ["Tension:", "the casing's tension share A_ct/(A_ct + A_b) × T_u (A_ct = the casing area × the threaded-joint efficiency) is used only when that efficiency is above zero; the larger of the two shares governs."], ["φ_CC:", "AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2 gives no factor for this bond, so the cased-length structural factor is used."], ["Applies to:", "micropiles with a plunge (L_p > 0)."]]))
    }),
    r.geoChecks.barDev && r.geoChecks.barDev.ldReq > 0 && /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.barDev.ok,
      tex: `L_p=${fmt(r.geoChecks.barDev.Lp_in, 0)}\\text{ in}${r.geoChecks.barDev.ok ? '\\geq' : '<'}\\ell_d=\\max(${r.geoChecks.barDev.ldC != null ? `\\ell_{d,c}=${fmt(r.geoChecks.barDev.ldC, 1)}` : ""}${r.geoChecks.barDev.ldC != null && r.geoChecks.barDev.ldT != null ? "," : ""}${r.geoChecks.barDev.ldT != null ? `\\ell_{d,t}=${fmt(r.geoChecks.barDev.ldT, 1)}` : ""})=${fmt(r.geoChecks.barDev.ldReq, 1)}\\text{ in}`,
      note: React.createElement("div", { className: "pdNL" }, pdNL("Bar development within the plunge (AASHTO 10.9.3.10.5 → Sec. 5): the bar develops the uncased-length force, grout neglected.", [
        r.geoChecks.barDev.ldC != null ? ["Compression:", "F = " + fmt(r.geoChecks.barDev.Fc, 1) + " kip, ℓ_d,c = max(0.63 d_b f_y/√f'c, 0.3 d_b f_y)·λ_er ≥ 8 in (5.10.8.2.2a), λ_er = " + fmt(r.geoChecks.barDev.lerC, 3) + "."] : null,
        r.geoChecks.barDev.ldT != null ? ["Tension:", "F = T_u − P_t = " + fmt(r.geoChecks.barDev.Ft, 1) + " kip, ℓ_d,t = 0.17 d_b[λ_er f_y/(1.97 f'c^0.25)]² ≥ 12 in (5.10.8.2.1a), λ_er = " + fmt(r.geoChecks.barDev.lerT, 3) + "."] : null,
        ["Other factors:", "λ_rc = λ_rl = λ_cf = λ = 1.0."],
        r.geoChecks.barDev.fyHigh ? ["f_yb > 100 ksi:", "outside the Sec. 5 bar range — confirm with the bar supplier."] : null, ["Force limit:", "each force is at most f_yb A_b, so λ_er = force/(f_yb A_b) is at most one."]]))
    }),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.cover_ok,
      tex: `\\text{grout cover}=\\tfrac{d_h-d_b}{2}=${fmt(r.geoChecks.grout_cover_in, 2)}\\text{ in}${r.geoChecks.cover_ok ? ' \\geq ' : ' < '}0.5\\text{ in}`,
      note: "Minimum grout annulus around the central bar in the bond zone."
    }),
    (r.reviewItems || []).length > 0 && /*#__PURE__*/React.createElement("div", { className: "p-2 rounded-sm text-[9.5px] leading-snug", style: { background: "rgba(183,121,31,0.08)", border: "1px solid rgba(183,121,31,0.35)", color: "#7a4d15" } },   // PDA-M6b
      /*#__PURE__*/React.createElement("b", null, "Items for review (required by AASHTO, not computed by this tool; not in the status): "),
      (r.reviewItems || []).map((it, i) => /*#__PURE__*/React.createElement("div", { key: it.id }, "REVIEW \u2014 ", /*#__PURE__*/React.createElement("b", null, it.title), " (", it.ref, "): ", it.why, "."))),
    r.geoChecks.casingPastActive !== null && /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.casingPastActive,
      tex: `\\text{casing tip}=${fmt(r.geoChecks.tipBelowGrade, 1)}\\text{ ft}${r.geoChecks.casingPastActive ? ' \\geq ' : ' < '}\\text{moment-decay depth}=${fmt(r.geoChecks.zDecay, 1)}\\text{ ft}`,
      note: "Casing extends below the depth where lateral moment has decayed to 5% of max — confirms the uncased zone sees little bending (FHWA NHI-05-039)."
    }),
    /*#__PURE__*/React.createElement(CheckRow, {
      pass: r.geoChecks.geomValid,
      tex: `\\text{plunge}\\le\\text{bond},\\;\\text{cased}\\ge\\text{plunge}`,
      note: "Basic geometry consistency (plunge fits within the bond length; cased length covers the plunge)."
    })))),
  /*#__PURE__*/  I.pileType === "iab" && r.iab && /*#__PURE__*/React.createElement(Module, {
    idx: "01",
    title: "Integral Abutment Pile \u2014 Simplified Method",
    code: "MassDOT Bridge Manual Part I \u00a73.10.11 \u00b7 Tables 3.10.11-1/-2/-3/-4",
    status: r.iab.pass,
    open: open.IA,
    onToggle: () => setOpen(o => ({ ...o, IA: !o.IA }))
  }, (() => {
    const b = r.iab, s = b.sect;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(NarrNL, { lead: "The MassDOT Simplified Method establishes an adequate H-pile section.", items: [
        ["Check:", "the factored gravity load per pile (dead + live, one pile per beam line) against a tabulated maximum factored axial load, ", /*#__PURE__*/React.createElement(RTex, { tex: "P_u" }), ", that already incorporates the thermal- and skew-induced weak-axis bending."],
        ["Derivation:", "MassDOT derived these values by imposing the thermal head displacement on an L-Pile model and solving the modified interaction equation (with an inelastic rotation factor θᵢ = 1.75) for each section, soil type, and skew."],
        ["No p-y analysis:", "the designer performs no p-y analysis for the non-scour case."]] }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Simplified-Method eligibility", code: "\u00a73.10.11.1 boundary conditions" }),
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[10px] font-mono-tech mb-1" },
        /*#__PURE__*/React.createElement("tbody", null,
          b.bc.map((c, i) => /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top", style: { color: c.ok ? "#256436" : "#b23b3b", width: "14px" } }, c.ok ? "\u2713" : "\u2717"),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top text-slate-600" }, c.label),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 align-top text-right text-slate-500", style: { whiteSpace: "nowrap" } }, c.val)))),),
      b.simplifiedApplies
        ? /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-sm px-2 py-1 mb-1 leading-snug" }, "\u2713 All boundary conditions satisfied \u2014 the Simplified Method applies.")
        : /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-amber-800 bg-amber-50 border border-amber-300 rounded-sm px-2 py-1 mb-1 leading-snug" }, "\u26a0 Boundary condition(s) not met \u2014 the Simplified Method does not apply; MassDOT requires the 3D Space Frame Analysis Method (\u00a73.10.11.5), outside this tool."),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Section & soil", code: "AISC published \u00b7 Table 3.10.11-1" }),
      /*#__PURE__*/React.createElement(NarrNL, { lead: null, items: [
        ["Sections:", "only HP10×57 and HP12×84 in Grade 50 steel (F", /*#__PURE__*/React.createElement("sub", null, "y"), " = 50 ksi) are permitted — the only H-pile sections compact enough to develop a fully plastic stress distribution where hinge formation is expected (§3.10.10.1)."],
        ["Orientation:", "webs are oriented parallel to the abutment centerline regardless of skew, so thermal movement bends the pile about its weak (y-y) axis."]] }),
      /*#__PURE__*/React.createElement("div", { className: "grid md:grid-cols-2 gap-3 mb-2" },
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 uppercase tracking-wider mb-0.5" }, "Section " + s.label + " (published AISC values)"),
          /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech" }, /*#__PURE__*/React.createElement("tbody", null,
            [["Depth d", fmt(s.d, 2) + " in", "Flange bf", fmt(s.bf, 2) + " in"],
             ["Flange tf", fmt(s.tf, 3) + " in", "Web tw", fmt(s.tw, 3) + " in"],
             ["Area Ag", fmt(s.Ag, 1) + " in\u00b2", "Fy", fmt(s.Fy, 0) + " ksi"],
             ["Ix / Iy", fmt(s.Ix, 0) + " / " + fmt(s.Iy, 0) + " in\u2074", "rx / ry", fmt(s.rx, 2) + " / " + fmt(s.ry, 2) + " in"],
             ["S_x / S_y", fmt(s.Sx, 1) + " / " + fmt(s.Sy, 1) + " in\u00b3", "Z_x / Z_y", fmt(s.Zx, 0) + " / " + fmt(s.Zy, 1) + " in\u00b3"]].map((rw, i) =>
              /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1 text-slate-500" }, rw[0]),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-right" }, rw[1]),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1 text-slate-500" }, rw[2]),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, rw[3])))))),
        /*#__PURE__*/React.createElement("div", null,
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 uppercase tracking-wider mb-0.5" }, "Soil type " + b.si + " \u2014 " + b.soil.name + " (Table 3.10.11-1)"),
          /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech" }, /*#__PURE__*/React.createElement("tbody", null,
            [["Unit weight \u03b3", b.soil.gamma + " pcf"],
             ["Friction angle \u03c6", b.soil.phi != null ? b.soil.phi + "\u00b0" : "\u2014 (cohesive)"],
             ["Subgrade modulus k", b.soil.k + " pci"],
             ["Cohesion c", b.soil.c != null ? b.soil.c + " psf" : "\u2014 (cohesionless)"],
             ["Strain \u03b5\u2085\u2080", b.soil.e50 != null ? String(b.soil.e50) : "\u2014"]].map((rw, i) =>
              /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 text-slate-500" }, rw[0]),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, rw[1]))))),
          /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mt-1.5 leading-snug" }, "These are the exact properties MassDOT used in the L-Pile runs that generated the capacity tables. MassDOT's study included 5 ft of overburden and the 3-ft crushed-stone trench and found the overburden effect negligible (\u00a73.10.11.3); the tabulated values exclude it."))),
      /*#__PURE__*/React.createElement(RptHeading, { n: "3", title: "Capacity from table (skew-interpolated)", code: "Table 3.10.11-" + (b.sectKey === "HP10X57" ? "2" : "3") }),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 uppercase tracking-wider mb-0.5" }, "Table row \u2014 " + s.label + ", " + b.soil.name + " (max factored axial load P\u1d64, kips)"),
      /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech mb-1.5", style: { maxWidth: "420px" } },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-500" },
          ["skew 0\u00b0", "10\u00b0", "20\u00b0", "30\u00b0", "L_f (ft)", "L_e (ft)"].map((h, i) => /*#__PURE__*/React.createElement("th", { key: i, className: "py-0.5 px-1 text-right font-normal" }, h)))),
        /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", { style: { borderTop: "1px solid #eef2f6" } },
          [...b.interp.row.map(v => fmt(v, 0)), fmt(b.Lf, 0), fmt(b.Le, 1)].map((v, i) => {
            const hot = (!b.interp.exact && (i === b.interp.skLo / 10 || i === b.interp.skHi / 10)) || (b.interp.exact && i === b.interp.skLo / 10);
            return /*#__PURE__*/React.createElement("td", { key: i, className: "py-0.5 px-1 text-right", style: hot ? { color: "var(--blueprint2)", fontWeight: 700 } : {} }, v);
          })))),
      b.interp.exact
        ? /*#__PURE__*/React.createElement(Calc, { label: "P\u1d64 at skew " + fmt(b.skew, 0) + "\u00b0", eq: `P_u=${fmt(b.Pu, 0)}\\ \\text{kip}`, cite: "table value, no interpolation" })
        : /*#__PURE__*/React.createElement(Calc, { label: "Linear interpolation at skew " + fmt(b.skew, 1) + "\u00b0", eq: `P_u=P_{u,${b.interp.skLo}^\\circ}+\\frac{${fmt(b.skew, 1)}-${b.interp.skLo}}{10}\\left(P_{u,${b.interp.skHi}^\\circ}-P_{u,${b.interp.skLo}^\\circ}\\right)=${fmt(b.interp.PuLo, 0)}+${fmt(b.interp.t, 2)}\\,(${fmt(b.interp.PuHi, 0)}-${fmt(b.interp.PuLo, 0)})`, result: `=${fmt(b.Pu, 1)}\\ \\text{kip}`, cite: "\u00a73.10.11.3: \u201cthe Designer may interpolate\u201d" }),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 uppercase tracking-wider mt-2 mb-0.5" }, "Basis of the tabulated P\u1d64 (how MassDOT derived it, \u00a73.10.11.3)"),
      /*#__PURE__*/React.createElement(NarrNL, { lead: "How MassDOT derived the table:", o: { ol: true }, items: [
        ["Imposed", "a ½-inch lateral displacement at the pile head in L-Pile (fixed head, the soil above);"],
        ["read", "the resulting weak-axis thermal moment;"],
        ["resolved", "it into components for skewed bridges (biaxial);"],
        ["then solved", "the modified interaction equation for the axial load Pᵤ that brings the interaction to 1.0."]] }),
      /*#__PURE__*/React.createElement(Narr, null, "The constants for this section:"),
      /*#__PURE__*/React.createElement(Calc, { label: "Axial resistance basis", eq: `P_r=\\phi_c F_y A_g=0.70\\times ${fmt(s.Fy, 0)}\\times ${fmt(s.Ag, 1)}=${fmt(0.70 * s.Fy * s.Ag, 0)}\\ \\text{kip}`, note: "\u03c6c = 0.70, fully braced compact section" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Weak-axis flexural resistance", eq: `M_{ry}=Z_y F_y=\\min(${fmt(s.Zy, 1)},\\,1.5\\times ${fmt(s.Sy, 1)})\\times ${fmt(s.Fy, 0)}/12=${fmt(Math.min(s.Zy, 1.5 * s.Sy) * s.Fy / 12, 1)}\\ \\text{kip}\\cdot\\text{ft}`, note: "Z \u2264 1.5S per AISC" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Modified interaction (solved for P\u1d64)", eq: `\\dfrac{P_u}{P_r}+\\dfrac{8}{9}\\left[\\dfrac{M_{uy}}{\\theta_i M_{ry}}+\\dfrac{M_{ux}}{M_{rx}}\\right]=1.0,\\quad \\theta_i=1.75`, note: "\u03b8\u1d62 = inelastic rotational capacity factor (weak axis only); thermal load factor \u03b3_TU = 1.0" }),
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-2 leading-snug" }, "The thermal moments M\u1d64\u1d67 baked into the table are MassDOT's L-Pile results and are not republished in the manual \u2014 the Tier-2 module below reproduces this derivation live for the entered \u03b4\u1d1b so the moment and interaction can be reviewed explicitly."),
      (b.DW > 0 || b.eta !== 1)
        ? /*#__PURE__*/React.createElement(Calc, { label: "Factored gravity demand", eq: `P_{u}=\\eta\\,(\\gamma_{DC}\\,DC+\\gamma_{DW}\\,DW+\\gamma_{LL}\\,LL)=${fmt(b.eta, 2)}\\,[${fmt(b.gDC, 2)}(${fmt(b.DL, 1)})+${fmt(b.gDW, 2)}(${fmt(b.DW, 1)})+${fmt(b.gLL, 2)}(${fmt(b.LL, 1)})]=${fmt(b.demand, 1)}\\ \\text{kip}`, note: "Strength I, per pile; DW at \u03b3DW (AASHTO LRFD 10th Ed. Table 3.4.1-2), \u03b7 per Eq. 1.3.2.1-2 (\u00a73.10.11.4: dead + live)" })
        : /*#__PURE__*/React.createElement(Calc, { label: "Factored gravity demand", eq: `P_{u}=\\gamma_{DC}\\,DL+\\gamma_{LL}\\,LL=${fmt(b.gDC, 2)}(${fmt(b.DL, 0)})+${fmt(b.gLL, 2)}(${fmt(b.LL, 0)})=${fmt(b.demand, 0)}\\ \\text{kip}`, note: "Strength I, one pile/beam line; dead + live only (\u00a73.10.11.4)" }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: b.cap_pass, eq: `P_{u,\\text{demand}}=${fmt(b.demand, 0)}\\ \\text{kip}\\ ${b.cap_pass ? "\\le" : ">"}\\ P_u=${fmt(b.Pu, 0)}\\ \\text{kip}\\quad(\\text{D/C}=${fmt(b.dcr, 3)})` }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "4", title: "Pile tip elevation & fixity", code: "\u00a73.10.11.2 \u00b7 Table 3.10.11-4" }),
      /*#__PURE__*/React.createElement(NarrNL, { lead: "To obtain the intended pile behavior the pile must be installed to the theoretical point of fixity or deeper.", items: [
        [["L", /*#__PURE__*/React.createElement("sub", { key: "s" }, "f")], "is defined as the depth along the pile to the second point of zero lateral deflection under the calculated thermal movement (§3.10.11.2)."],
        ["Margin:", "the pile must then be installed 5 ft beyond it to cover uncertainty in the actual L", /*#__PURE__*/React.createElement("sub", null, "f"), "."],
        ["Governing pile length:", "the longer of the fixity-based length and the geotechnical requirement."]] }),
      /*#__PURE__*/React.createElement(Calc, { label: "Criterion 1 \u2014 fixity", eq: `L_f+5=${fmt(b.Lf, 0)}+5=${fmt(b.LfPlus5, 0)}\\ \\text{ft}`, cite: "L_f from Table 3.10.11-" + (b.sectKey === "HP10X57" ? "2" : "3") + " row above" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Criterion 2 \u2014 geotechnical", eq: `L_{geo}=${fmt(b.geoLength, 0)}\\ \\text{ft}`, note: "factored geotechnical pile resistance, from the geotech report" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Required pile length", eq: `L_{req}=\\max(L_{geo},\\,L_f+5)=\\max(${fmt(b.geoLength, 0)},\\,${fmt(b.LfPlus5, 0)})=${fmt(b.reqLength, 0)}\\ \\text{ft}`, result: `\\text{governs: ${String(b.tipGovern).replace(/L_f/g, "}L_f\\text{")}}` }),
      b.lenChk && /*#__PURE__*/React.createElement(RptCheck, { pass: b.lenChk.pass, eq: `L_{req}=${fmt(b.lenChk.req, 1)}\\ \\text{ft}\\ ${b.lenChk.pass ? "\\le" : ">"}\\ L_{designed}=${fmt(b.lenChk.des, 1)}\\ \\text{ft (below the cap; abutment calculator / entered)}` }),   // PDA-IAB2
      /*#__PURE__*/React.createElement(Calc, { label: "Equivalent length (reference)", eq: `L_e=${fmt(b.Le, 1)}\\ \\text{ft}`, note: "fixed/fixed free-standing column translated through \u03b4\u1d1b (Table 3.10.11-4); used only in the 3D Space Frame Method" }),
      /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-1 leading-snug" }, "Where bedrock is above the L_f + 5 ft depth but less than 5 ft below the fixity point, piles need only be driven to bedrock; where bedrock is above the fixity point, the site is unsuitable for pile-supported integral abutments (\u00a73.10.11.2). The bedrock boundary condition in \u00a71 attests to this."),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL(null, [
        ["Pᵤ", "embeds thermal + skew weak-axis bending via MassDOT's θᵢ=1.75 modified interaction (§3.10.11.3)."],
        ["Bracing:", "piles are fully braced against Euler buckling and LTB except at scour."],
        ["Outside these tables:", "scour / extremely soft soil (peat) — they require the AASHTO interaction with an unbraced length = exposed depth."]])));
  })()),
  /*#__PURE__*/  I.pileType === "iab" && r.iab && r.iab.tier2 && /*#__PURE__*/React.createElement(Module, {
    idx: "12",
    title: "Integral Abutment \u2014 Tier 2: \u03b4\u1d1b-Driven Interaction",
    gfx: !!(r.iab.tier2.nl && r.iab.tier2.nl.ok),
    code: "MassDOT \u00a73.10.11.3 \u00b7 site-specific p-y derivation \u00b7 \u03b8\u1d62=" + fmt(r.iab.tier2.theta_i, 2),
    status: r.iab.tier2.t2_pass && (!r.iab.tier2.checkFlood || r.iab.tier2.checkFlood.pass) && (!r.iab.tier2.colScour || r.iab.tier2.colScour.KLr_ok),   // PDA-D2
    open: open.I2,
    onToggle: () => setOpen(o => ({ ...o, I2: !o.I2 }))
  }, (() => {
    const t = r.iab.tier2, b = r.iab, s = b.sect;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(NarrNL, { lead: "This reproduces MassDOT's own derivation for the specific site conditions rather than reading the frozen table.", items: [
        ["Imposed displacement:", "the thermal movement of the superstructure imposes a lateral displacement ", /*#__PURE__*/React.createElement(RTex, { tex: "\\delta_T" }), " at the (fixed) pile head."],
        ["Moment:", "a displacement-controlled p-y solve returns the resulting weak-axis moment, which is then checked in the modified interaction equation."],
        t.hasScour ? ["Scour:", "because scour/soft-soil is present, the soil springs are removed over the exposed depth (adding an unbraced length) and the inelastic-rotation credit is dropped (θᵢ = 1.0)."] : ["Non-scour:", "for the non-scour case the compact section keeps its inelastic-rotation credit θᵢ = 1.75 (weak-axis only)."]] }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Thermal head displacement", code: "\u00a73.10.2.4 \u00b7 \u03b3_TU = 1.0 (\u00a73.10.2.6)" }),
      t.deltaSource === "direct"
        ? /*#__PURE__*/React.createElement(Calc, { label: "Imposed \u03b4\u1d1b (direct)", eq: `\\delta_T=${fmt(t.deltaT, 3)}\\ \\text{in}` })
        : /*#__PURE__*/React.createElement(Calc, { label: "\u03b4\u1d1b = \u00bd total thermal movement", eq: `\\delta_T=\\tfrac12\\,\\alpha\\,\\Delta T\\,L=\\tfrac12(${pdSciTex(t.alpha, 1)})(${fmt(t.dTemp, 0)})(${fmt((I.iabBridgeLength||0)*12, 0)}\\text{ in})`, result: `=${fmt(t.deltaT, 3)}\\ \\text{in}`, note: "\u03b3_TU = 1.0 \u2192 δ is factored" }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Displacement-controlled p-y solve", code: "fixed head, unrestrained toe, linear subgrade" }),
      /*#__PURE__*/React.createElement(Narr, null, "The pile is modeled as a beam on an elastic foundation with the MassDOT constant subgrade modulus. The governing equation and boundary conditions of the displacement-controlled solve:"),
      /*#__PURE__*/React.createElement(Calc, { label: "Governing ODE", eq: `EI_y\\,\\dfrac{d^4y}{dz^4}+k_{line}\\,y=0`, note: "finite-difference, " + "300 nodes" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Boundary conditions", eq: `y(0)=\\delta_T,\\quad y'(0)=0\\ \\text{(fixed head)},\\quad M(L)=V(L)=0\\ \\text{(unrestrained toe)}` }),
      /*#__PURE__*/React.createElement(Calc, { label: "Pile length modeled", eq: `L=${fmt(t.pileLen, 1)}\\ \\text{ft below the cap}`, note: t.pileLenSrc === "designed" ? "the designed pile length (required " + fmt(r.iab.reqLength, 1) + " ft, Module 01 \u00a74)" : "the required pile length max(L_geo, L_f + 5), Module 01 \u00a74 (no designed length entered)" }),   // PDA-IAB3
      /*#__PURE__*/React.createElement(Calc, { label: "Weak-axis flexural stiffness", eq: `EI_y=E\\,I_y=29000\\times ${fmt(s.Iy, 0)}=${fmt(t.EIy / 1000, 0)}\\text{k}\\ \\text{kip}\\cdot\\text{in}^2` }),
      /*#__PURE__*/React.createElement(Calc, { label: "Subgrade line modulus", eq: `k_{line}=k\\,d=${fmt(b.soil.k, 0)}\\times ${fmt(s.d, 2)}=${fmt(t.kline, 0)}\\ \\text{lb/in}^2`, note: "soil bears on the section depth d (weak-axis translation is parallel to the flanges)" }),
      t.scourD > 0 && /*#__PURE__*/React.createElement(Calc, { label: "Scour / exposed depth", eq: `d_{scour}=${fmt(t.scourD, 1)}\\ \\text{ft (soil springs removed above this)}` }),
      /*#__PURE__*/React.createElement(Calc, { label: "Resulting weak-axis moment", eq: `M_{uy}=${fmt(t.Muy, 1)}\\ \\text{kip}\\cdot\\text{ft}`, cite: (I.iabMoments_ext && I.iabMoments_ext > 0) ? "external override" : "from p\u2013y solve at \u03b4\u1d1b (peak at the fixed head)" }),
      (() => {
        // Closed-form hand verification (non-scour, long pile): M0 = 2 EI beta^2 delta
        if (t.scourD > 0 || !(t.deltaT > 0)) return null;
        const EIlb = t.EIy * 1000;
        const beta = Math.pow(t.kline / (4 * EIlb), 0.25);
        const M0 = 2 * EIlb * beta * beta * t.deltaT / 12 / 1000;
        return /*#__PURE__*/React.createElement(Calc, { label: "Hand verification (closed form)", eq: `\\beta=\\left(\\tfrac{k_{line}}{4EI_y}\\right)^{1/4}=${pdSciTex(beta, 3)}\\,\\text{in}^{-1};\\quad M_0=2\\,EI_y\\,\\beta^2\\,\\delta_T=${fmt(M0, 1)}\\ \\text{kip}\\cdot\\text{ft}`, note: "fixed-head long-pile analytic; should match M_uy above within ~1%" });
      })(),
      /*#__PURE__*/React.createElement(RptHeading, { n: "3", title: "Modified interaction", code: "\u00a73.10.11.3 (Eq. 6.9.2.2-2 modified)" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Orientation & \u03b4\u1d1b resolution", eq: t.orient === "biaxial"
          ? `\\text{biaxial @ skew }${fmt(t.skew, 0)}^\\circ:\\ \\delta_{weak}=\\delta_T\\cos${fmt(t.skew, 0)}^\\circ=${fmt(t.dWeak, 3)},\\ \\delta_{strong}=\\delta_T\\sin${fmt(t.skew, 0)}^\\circ=${fmt(t.dStrong, 3)}\\ \\text{in}`
          : t.orient === "strong" ? `\\text{pure strong axis: }\\delta_{strong}=\\delta_T=${fmt(t.dStrong, 3)}\\ \\text{in}`
          : `\\text{pure weak axis: }\\delta_{weak}=\\delta_T=${fmt(t.dWeak, 3)}\\ \\text{in}`,
        note: t.orient === "biaxial" ? "MassDOT: webs \u2225 abutment; thermal movement hits the pile at the skew angle \u2192 biaxial" : t.orient === "strong" ? "bounding check" : "CTDOT: weak axis \u2225 bridge longitudinal \u2192 pure weak-axis bending" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Inelastic rotation factors", eq: `\\theta_{i,weak}=${fmt(t.thetaWeak, 2)},\\quad \\theta_{i,strong}=${fmt(t.thetaStrong, 2)}`, note: t.hasScour ? "scour present \u2192 unbraced length > 0 \u2192 weak-axis credit removed (\u03b8\u1d62 = 1.0)" : "\u03b8\u1d62 = 1.75 applies to the weak-axis term only (compact, fully braced); strong-axis term gets no inelastic credit" }),
      t.colScour ? /*#__PURE__*/React.createElement(IabColumnCalcs, { c: t.colScour, s: s, label: "Scour design flood", phi: t.phi_c, Pr: t.Pr })   // PDA-D2
        : /*#__PURE__*/React.createElement(Calc, { label: "Axial resistance", eq: `P_r=\\phi_c F_y A_g=0.70\\times ${fmt(s.Fy, 0)}\\times ${fmt(s.Ag, 1)}=${fmt(t.Pr, 0)}\\ \\text{kip}`, note: "\u03c6c = 0.70 for H-piles with combined axial + flexural resistance" }),
      t.mnScourY && /*#__PURE__*/React.createElement("div", null,   // PDA-D2/D6: with scour, M_r per AASHTO (MassDOT 3.10.11.3)
        /*#__PURE__*/React.createElement(Narr, null, "Scour: M_ry and M_rx per AASHTO LRFD 10th Ed. (MassDOT 3.10.11.3) \u2014 weak axis 6.12.2.2.1; strong axis Appendix A6 with L_b = the scour depth, C_b = 1.0; \u03c6f = 1.00."),
        /*#__PURE__*/React.createElement(HpMnCalcs, { m: t.mnScourY }),
        /*#__PURE__*/React.createElement(HpMnCalcs, { m: t.mnScourX }),
        /*#__PURE__*/React.createElement(Calc, { label: "Factored flexural resistances", eq: `M_{ry}=${fmt(t.Mry, 1)},\\quad M_{rx}=${fmt(t.Mrx, 1)}\\ \\text{kip}\\cdot\\text{ft}` })),
      !t.mnScourY && /*#__PURE__*/React.createElement(Calc, { label: "Weak-axis resistance", eq: `M_{ry}=Z_y F_y=\\min(${fmt(s.Zy, 1)},\\,1.5\\times ${fmt(s.Sy, 1)}=${fmt(1.5 * s.Sy, 1)})\\times ${fmt(s.Fy, 0)}/12=${fmt(t.Mry, 1)}\\ \\text{kip}\\cdot\\text{ft}`, note: t.Zy_eff < s.Zy ? "Z_y capped at 1.5 S_y (AISC)" : "Z_y \u2264 1.5 S_y \u2713" }),
      !t.mnScourY && /*#__PURE__*/React.createElement(Calc, { label: "Strong-axis resistance", eq: `M_{rx}=Z_x F_y=\\min(${fmt(s.Zx, 0)},\\,1.5\\times ${fmt(s.Sx, 1)}=${fmt(1.5 * s.Sx, 1)})\\times ${fmt(s.Fy, 0)}/12=${fmt(t.Mrx, 1)}\\ \\text{kip}\\cdot\\text{ft}`, note: t.orient === "weak" ? "M_ux = 0 (pure weak-axis case)" : "used with the strong-axis moment M_ux below" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Applied moments", eq: `M_{uy}=${fmt(t.Muy, 1)}\\ \\text{kip}\\cdot\\text{ft}${(t.Mux > 0) ? `,\\quad M_{ux}=${fmt(t.Mux, 1)}\\ \\text{kip}\\cdot\\text{ft}` : `,\\quad M_{ux}=0`}`, note: t.orient === "biaxial" ? "from the two component solves (linear basis)" : "single-axis linear basis" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Interaction (full substitution)", eq: `\\dfrac{P_u}{P_r}+\\dfrac{8}{9}\\left[\\dfrac{M_{uy}}{\\theta_{i,w} M_{ry}}+\\dfrac{M_{ux}}{\\theta_{i,s} M_{rx}}\\right]=\\dfrac{${fmt(t.Pu_dem, 0)}}{${fmt(t.Pr, 0)}}+\\dfrac{8}{9}\\left[\\dfrac{${fmt(t.Muy, 1)}}{${fmt(t.thetaWeak, 2)}\\times ${fmt(t.Mry, 1)}}+\\dfrac{${fmt(t.Mux, 1)}}{${fmt(t.thetaStrong, 2)}\\times ${fmt(t.Mrx, 1)}}\\right]=${fmt(t.Pu_dem / t.Pr, 3)}+${fmt((8 / 9) * (t.Muy / (t.thetaWeak * t.Mry) + t.Mux / (t.thetaStrong * t.Mrx)), 3)}`, result: `=${fmt(t.interaction, 3)}` }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: t.t2_pass, eq: t.nlFail ? `\\text{nonlinear p-y solve did not reach }\\delta_T\\text{: NG}` : `\\text{interaction}=${fmt(t.interaction_gov, 3)}\\ ${t.interaction_gov <= 1 ? "\\le" : ">"}\\ 1.0${t.nlGov ? "\\quad\\text{(nonlinear p-y governs, step 4)}" : ""}` }),
      React.createElement("div", { className: "text-[10px] text-slate-500 mb-2 leading-snug" }, pdT2Note(t)),   // PDT2
      // PDA-D2 (2026-10-20): scour check flood, axial only (MassDOT 3.10.11.3 / 3.2.10.5)
      t.checkFlood && /*#__PURE__*/React.createElement(RptHeading, { n: "3a", title: "Scour check flood \u2014 axial only", code: "MassDOT \u00a73.10.11.3 / \u00a73.2.10.5 \u00b7 Extreme Event II \u00b7 \u03c6 = 1.0 (6.5.5)" }),
      t.checkFlood && /*#__PURE__*/React.createElement(Calc, { label: "Demand (Extreme Event II, \u03b7 = 1.00)", eq: `P_u=1.00\\,DC+1.00\\,DW+\\gamma_{LL}LL=${fmt(b.DL, 1)}+${fmt(b.DW, 1)}+${fmt(t.checkFlood.gLL, 2)}(${fmt(b.LL, 1)})=${fmt(t.checkFlood.Pu, 1)}\\ \\text{kip}`, cite: "Table 3.4.1-1; MassDOT 3.2.10.5" }),
      t.checkFlood && /*#__PURE__*/React.createElement(IabColumnCalcs, { c: t.checkFlood.col, s: s, label: "Scour check flood", phi: 1.0, Pr: t.checkFlood.Pr }),
      t.checkFlood && /*#__PURE__*/React.createElement(RptCheck, { pass: t.checkFlood.pass, eq: `P_u=${fmt(t.checkFlood.Pu, 1)}\\ ${t.checkFlood.Pu <= t.checkFlood.Pr ? "\\le" : ">"}\\ \\phi_cP_n=1.0(${fmt(t.checkFlood.col.Pn, 1)})=${fmt(t.checkFlood.Pr, 1)}\\ \\text{kip}${t.checkFlood.col.KLr_ok ? "" : "\\quad (KL/r>120\\ \\text{NG})"}` }),
      t.nl && t.nl.ok ? /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement(RptHeading, { n: "4", title: "Full nonlinear p-y check (Reese / Matlock)", code: "displacement-controlled, fixed head" }),
        /*#__PURE__*/React.createElement(NarrNL, { lead: "The same imposed δᴛ is applied to the full nonlinear p–y engine.", items: [
          ["Engine:", "real Reese sand / Matlock–Welch clay curves, axial thrust in the second-order term."],
          ["Method:", "iterating the head shear until the fixed-head displacement equals δᴛ — the same displacement-matching iteration used in the buckling analysis."],
          ["Difference:", "this uses the full nonlinear curves (and the project soil profile when selected), so its moment can be larger or smaller than the constant-modulus one."],
          ["Layers:", "in a layered profile each layer below the first takes its equivalent depth from the soil above it (Georgiadis 1983), as in Module 02."],
          ["Use:", "the larger of the two interactions is the Tier 2 check."]] }),
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] px-2 py-1 rounded-sm mb-2 leading-snug " + (t.nlLayeredUsed ? "bg-slate-50 border border-slate-200 text-slate-600" : "bg-amber-50 border border-amber-200 text-amber-800") },
          t.nlLayeredUsed
            ? ("Soil source: project layered profile (" + (t.nlLayers ? t.nlLayers.length : 0) + " layer" + ((t.nlLayers && t.nlLayers.length === 1) ? "" : "s") + ") \u2014 " + (t.nlLayers ? t.nlLayers.map(l => l.type + "@" + fmt(l.topDepth, 0) + "'").join(", ") : "") + ". Same p-y engine and models as the Module 02 lateral analysis.")
            : ("Soil source: MassDOT idealized single soil (" + b.soil.name + "). " + (t.nlSoilSource === "layered" && !t.hasLayers ? "No project layers defined \u2014 add layers in the Soil Profile Workspace to run on the real stratigraphy." : "Select \u201cProject soil profile\u201d in the Tier-2 inputs to use the layered workspace."))),
        /*#__PURE__*/React.createElement(Calc, { label: "p-y bearing width", eq: t.orient === "strong" ? `D=b_f=${fmt(s.bf, 2)}\\ \\text{in}` : (t.orient === "biaxial" ? `D_{weak}=d=${fmt(s.d, 2)},\\ D_{strong}=b_f=${fmt(s.bf, 2)}\\ \\text{in}` : `D=d=${fmt(s.d, 2)}\\ \\text{in}`), note: "projected pile width normal to movement (depth d for weak, flange bf for strong); matches Module 02" }),
        /*#__PURE__*/React.createElement(Calc, { label: "Axial thrust (P-\u03b4)", eq: `P=${fmt(t.Pu_dem, 0)}\\ \\text{kip}`, note: "factored gravity load carried in the second-order term" }),
        /*#__PURE__*/React.createElement("table", { className: "w-full text-[10px] font-mono-tech mb-2" }, /*#__PURE__*/React.createElement("tbody", null,
          /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-slate-500" }, "Linear (MassDOT basis) M", /*#__PURE__*/React.createElement("sub", null, "uy")), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, fmt(t.Muy, 1) + " kip\u00b7ft"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right text-slate-500" }, "interaction " + fmt(t.interaction, 3))),
          t.nl && t.nl.ok && /*#__PURE__*/React.createElement("tr", { style: { borderTop: "1px solid #eef2f6" } }, /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-slate-500" }, "Nonlinear p\u2013y M", /*#__PURE__*/React.createElement("sub", null, "uy"), " @ ", fmt(t.nl.zMmax, 1), " ft"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, fmt(t.Muy_nl, 1) + " kip\u00b7ft"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right", style: { color: t.t2_pass_nl ? "#256436" : "#b23b3b" } }, "interaction " + fmt(t.interaction_nl, 3) + (t.t2_pass_nl ? " \u2713" : " \u2717"))),
          t.interaction_nl != null && React.createElement("tr", { style: { borderTop: "1px solid #eef2f6" } }, React.createElement("td", { className: "py-0.5 text-slate-500" }, "Nonlinear interaction"), React.createElement("td", { className: "py-0.5 text-right text-slate-500", colSpan: 2 }, fmt(t.Pu_dem, 0) + "/" + fmt(t.Pr, 0) + " + 8/9 [" + fmt(t.Muy_nl || 0, 1) + "/(" + fmt(t.thetaWeak, 2) + " \u00d7 " + fmt(t.Mry, 1) + ") + " + fmt(t.Mux_nl || 0, 1) + "/(" + fmt(t.thetaStrong, 2) + " \u00d7 " + fmt(t.Mrx, 1) + ")] = " + fmt(t.interaction_nl, 3))),
          t.nlStrong && t.nlStrong.ok && /*#__PURE__*/React.createElement("tr", { style: { borderTop: "1px solid #eef2f6" } }, /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-slate-500" }, "Nonlinear p\u2013y M", /*#__PURE__*/React.createElement("sub", null, "ux"), " @ ", fmt(t.nlStrong.zMmax, 1), " ft"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, fmt(t.Mux_nl, 1) + " kip\u00b7ft"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right text-slate-500" }, "strong axis (EI_x)")),
          t.nl && t.nl.ok && /*#__PURE__*/React.createElement("tr", { style: { borderTop: "1px solid #eef2f6" } }, /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-slate-500" }, "Peak shear V", /*#__PURE__*/React.createElement("sub", null, "max"), " @ ", fmt(t.nl.zVmax, 1), " ft"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, fmt(Math.abs(t.nl.Vmax_kip), 1) + " kip"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right text-slate-500" }, "head shear " + fmt(Math.abs(t.nl.Qhead_kip), 1) + " kip")),
          t.nl && t.nl.ok && /*#__PURE__*/React.createElement("tr", { style: { borderTop: "1px solid #eef2f6" } }, /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-slate-500" }, "Head deflection (target \u03b4\u1d1b)"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right" }, fmt(Math.abs(t.nl.yHead_in), 3) + " in"), /*#__PURE__*/React.createElement("td", { className: "py-0.5 text-right text-slate-500" }, "target " + fmt(t.dWeak, 3) + " in \u2014 " + (Math.abs(Math.abs(t.nl.yHead_in) - t.dWeak) < 5e-3 ? "converged \u2713" : "check"))))),
        t.scourD > 0 && /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-sky-800 bg-sky-50 border border-sky-200 rounded-sm px-2 py-1 mb-2 leading-snug" }, "Scoured condition: soil springs removed over the top " + fmt(t.scourD, 1) + " ft (shaded band). The exposed length acts as an unbraced column; \u03b8\u1d62 = 1.0."),
        /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "mb-2" },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, (t.orient === "biaxial" ? "Weak-axis response" : "Pile response") + " vs depth \u2014 deflection, moment, shear, soil reaction"),
          /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 leading-snug mb-1" }, "Soil reaction: the solver-applied reaction p = E\u209b\u00b7y at each node (the secant stiffness times y; below |y| = 0.001\u00b7y\u2085\u2080 in clay the p-y curve is linearised), as on the Lateral graphs."),
          React.createElement(IabProfilePlot, { nl: t.nl, scourD: t.scourD, layers: t.nlLayers, pileLen: t.pileLen })),
        t.nlStrong && t.nlStrong.ok && /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "mb-2 pt-2 border-t border-slate-100" },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Strong-axis response vs depth (skew-induced component \u03b4_strong = " + fmt(t.dStrong, 3) + " in)"),
          React.createElement(IabProfilePlot, { nl: t.nlStrong, scourD: t.scourD, layers: t.nlLayers, pileLen: t.pileLen })),
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1 mt-2" }, "Tabulated pile response (sampled)"),
        (() => {
          const nl = t.nl, step = Math.max(1, Math.round(nl.z.length / 20));
          const rows = [];
          for (let i = 0; i < nl.z.length; i += step) rows.push(i);
          if (rows[rows.length - 1] !== nl.z.length - 1) rows.push(nl.z.length - 1);
          return /*#__PURE__*/React.createElement("div", { className: "overflow-auto", style: { maxHeight: "220px" } },
            /*#__PURE__*/React.createElement("table", { className: "w-full text-[9px] font-mono-tech" },
              /*#__PURE__*/React.createElement("thead", { style: { position: "sticky", top: 0, background: "#f8fafc" } }, /*#__PURE__*/React.createElement("tr", { className: "text-slate-500" },
                ["depth (ft)", "y (in)", "M (kip\u00b7ft)", "V (kip)", "p = E\u209b\u00b7y (kip/ft)"].map((h, i) => /*#__PURE__*/React.createElement("th", { key: i, className: "py-0.5 px-2 text-right font-normal" }, h)))),
              /*#__PURE__*/React.createElement("tbody", null, rows.map((idx, k) => /*#__PURE__*/React.createElement("tr", { key: k, style: { borderTop: "1px solid #f1f5f9" } },
                [nl.z[idx], nl.y[idx], nl.M[idx], nl.V[idx], (nl.pEq || nl.p)[idx]].map((v, j) => /*#__PURE__*/React.createElement("td", { key: j, className: "py-0.5 px-2 text-right", style: (j === 2 && Math.abs(nl.M[idx]) === Math.abs(nl.Mmax_kipft)) ? { color: "#c2703d", fontWeight: 700 } : {} }, fmt(v, j === 0 ? 1 : (j === 1 ? 4 : 2))))))))); 
        })()) : null,
      t.nl && t.nl.ok && t.nl.sweep && t.nl.sweep.length > 1 && /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "mt-3" },
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Head push\u2013deflection (\u03b4\u1d1b iteration path)"),
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 leading-snug mb-1 pdNL" }, pdNL("Pile-head deflection as the head shear is ramped from zero to the value that produces the thermal displacement δᴛ.", [
          ["Straight line:", "near-elastic response; curvature (softening) shows soil yielding."], ["Endpoint:", "the operating state used for the moment check — head deflection = δᴛ."]])),
        /*#__PURE__*/React.createElement(Plot, { data: [{ x: [0, ...t.nl.sweep.map(sw => sw.y0)], y: [0, ...t.nl.sweep.map(sw => sw.Q)], mode: "lines+markers", line: { color: C.blueprint2, width: 2 }, marker: { size: 4 }, hoverinfo: "text", text: ["origin", ...t.nl.sweep.map(sw => "Q=" + fmt(sw.Q, 1) + " kip<br>y\u2080=" + fmt(sw.y0, 3) + " in<br>Mmax=" + fmt(sw.M, 1) + " kip\u00b7ft")] },
          { x: [Math.abs(t.nl.yHead_in)], y: [Math.abs(t.nl.Qhead_kip)], mode: "markers", marker: { color: C.accent, size: 9, symbol: "circle" }, hoverinfo: "text", text: ["operating: \u03b4\u1d1b=" + fmt(Math.abs(t.nl.yHead_in), 3) + " in, Q=" + fmt(Math.abs(t.nl.Qhead_kip), 1) + " kip"] }],
          layout: baseLayout({ height: 190, margin: { l: 46, r: 12, t: 10, b: 34 }, showlegend: false, xaxis: { title: { text: "head deflection (in)", font: { size: 9 } }, gridcolor: C.grid }, yaxis: { title: { text: "head shear Q (kip)", font: { size: 9 } }, gridcolor: C.grid } }), height: 190 })),
      t.nl && t.nl.ok && t.nl.curves && t.nl.curves.length > 0 && /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "mt-3" },
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "p-y curves at depth \u00b7 \u25cf = operating point"),
        /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 leading-snug mb-1" }, "The nonlinear soil springs driving the solve: horizontal resistance p (per unit length) vs pile deflection y, at depths of 1\u20132.5\u20135\u201310\u201320 pile diameters. \u25cf marks where each spring operates under the imposed \u03b4\u1d1b \u2014 near the flat top means the soil is near ultimate there."),
        /*#__PURE__*/React.createElement(Plot, { data: [
          ...t.nl.curves.map((cv, ci) => ({ x: cv.pts.map(pt => pt.y), y: cv.pts.map(pt => pt.p), mode: "lines", line: { width: 1.5, color: ["#14304a", "#1c4f73", "#2f7d4f", "#c9622e", "#8a5a1f"][ci % 5] }, name: fmt(cv.d_ft, 1) + " ft", hoverinfo: "name" })),
          ...t.nl.curves.map((cv, ci) => ({ x: [cv.op.y], y: [cv.op.p], mode: "markers", marker: { size: 7, color: ["#14304a", "#1c4f73", "#2f7d4f", "#c9622e", "#8a5a1f"][ci % 5] }, showlegend: false, hoverinfo: "text", text: ["@" + fmt(cv.d_ft, 1) + " ft: y=" + fmt(cv.op.y, 3) + " in, p=" + fmt(cv.op.p, 0) + " lb/in"] }))],
          layout: baseLayout({ height: 270, margin: { l: 58, r: 12, t: 10, b: 72 }, showlegend: true, legend: { font: { size: 10 }, orientation: "h", x: 0, y: -0.24, yanchor: "top", title: { text: "depth ", font: { size: 10 } } }, xaxis: { title: { text: "y (in)", standoff: 4, font: { size: 10.5 } }, gridcolor: C.grid }, yaxis: { title: { text: "p (lb/in)", font: { size: 10.5 } }, gridcolor: C.grid } }), height: 270 })),
      t.nl && t.nl.ok && t.nl.mobil && t.nl.mobil.length > 2 && /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "mt-3" },
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Soil mobilization p / p\u1d64 vs depth"),
        /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 leading-snug mb-1" }, "Fraction of ultimate soil resistance mobilized at each depth under \u03b4\u1d1b (p = the solver-applied reaction E\u209b\u00b7y). Values approaching 1.0 mean the soil spring is near its capacity there \u2014 concentrated near the head where deflection is largest."),
        /*#__PURE__*/React.createElement(Plot, { data: [{ x: t.nl.mobil.map(m => m.r), y: t.nl.mobil.map(m => m.d), mode: "lines", line: { color: C.accent, width: 2 }, hoverinfo: "text", text: t.nl.mobil.map(m => "@" + fmt(m.d, 1) + " ft: " + fmt(m.r * 100, 0) + "%") }],
          layout: baseLayout({ height: 220, margin: { l: 46, r: 12, t: 10, b: 34 }, showlegend: false, xaxis: { title: { text: "p / p\u1d64", font: { size: 9 } }, gridcolor: C.grid, range: [0, 1.05] }, yaxis: { title: { text: "depth (ft)", font: { size: 9 } }, gridcolor: C.grid, autorange: "reversed", zeroline: false } }), height: 220 })),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mt-1 leading-snug pdNL" }, pdNL(null, [
        ["θᵢ = 1.75", "applies to compact sections in weak-axis bending with no unbraced length (non-scour)."],
        ["Linear p–y solve:", "uses a constant subgrade k per Table 3.10.11-1, matching MassDOT's basis; the nonlinear solve uses the full Reese/Matlock curves. Both are displacement-controlled (imposed δᴛ, fixed head)."],
        ["Difference:", "the two solves differ where the constant modulus does not represent the soil at this displacement, in either direction, so the check takes the larger interaction."]])));
  })()),
  // PDA-IAB (2026-10-21): Module 13, geotechnical axial resistance of the integral pile (the Module 01 H-pile engine and work)
  I.pileType === "iab" && r.iab && r.iab.geo && /*#__PURE__*/React.createElement(Module, {
    idx: "13",
    title: "Integral Pile — Geotechnical Axial Resistance",
    code: "AASHTO 10.7.3.8.6 · SPT-method (sand) / α-method (clay) · φ Table 10.5.5.2.3-1 · to the abutment calculator",
    status: r.iab.geo.pass,
    open: open.IG,
    onToggle: () => setOpen(o => ({ ...o, IG: !o.IG }))
  }, (() => {
    const g = r.iab.geo, s = r.iab.sect, phiB = g.Rn_comp > 0 ? g.phiRn_comp / g.Rn_comp : null, phiU = g.Rn_up > 0 ? g.phiRn_up / g.Rn_up : null;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(NarrNL, { lead: "Integral abutment pile " + s.label + " (d = " + fmt(s.d, 2) + " in, bᶠ = " + fmt(s.bf, 2) + " in).", items: [["Depths", "are below the bottom of the pile cap (the pile head), the datum of the soil profile in this mode."], ["Pile toe:", "at L = " + fmt(g.toeG, 1) + " ft (" + (g.toeSrc === "designed" ? "the designed pile length; required " + fmt(r.iab.reqLength, 1) + " ft, §3.10.11.2, checked in Module 01" : "no designed length entered: the required length, §3.10.11.2") + ")" + (g.topG > 0 ? "; no side resistance above " + fmt(g.topG, 1) + " ft (pre-bored hole / sleeve)" : "") + (g.scourG > 0 ? "; design scour " + fmt(g.scourG, 1) + " ft (Tier 2)" : "") + "."], ["Demand:", "the factored gravity load per pile Pᵤ (Strength I)."]] }),
      React.createElement(PdWorkedIn, { I: I, items: [{ mod: "01", txt: "Pᵤ, L", title: "Integral Abutment Pile — Simplified Method" }] }),
      hpGeoModuleBody(I, g, { d: s.d, bf: s.bf, dl: "P_u", dlDec: 1, panel: "integral panel (Geotechnical axial resistance)", upRef: true }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "6", title: "Values sent to the abutment calculator", code: "pileResults · its panel I-0a, Tab 10 §10.4" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Compression", eq: phiB != null ? `R_n=${fmt(g.Rn_comp,1)}\\ \\text{kip},\\quad \\phi=\\dfrac{\\phi_{stat}R_n}{R_n}=\\dfrac{${fmt(g.phiRn_comp,1)}}{${fmt(g.Rn_comp,1)}}=${fmt(phiB,4)}` : `R_n=0\\ \\text{(not sent)}`, note: "blended φ of the static analysis (per layer and component)" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Uplift", eq: phiU != null ? `R_{n,up}=${fmt(g.Rn_up,1)}\\ \\text{kip},\\quad \\phi_{up}=\\dfrac{\\phi_{up}R_s}{R_{n,up}}=\\dfrac{${fmt(g.phiRn_up,1)}}{${fmt(g.Rn_up,1)}}=${fmt(phiU,4)}` : `R_{n,up}=0\\ \\text{(not sent)}`, note: "side resistance only" }),
      g.drv && g.drv.phiDyn && /*#__PURE__*/React.createElement(Calc, { label: "Field method (choice in the abutment)", eq: `R_n=\\dfrac{P_u}{\\phi_{dyn}}=${fmt(g.drv.Rn_req,1)}\\ \\text{kip},\\quad \\phi_{dyn}=${fmt(g.drv.phiDyn,3)}`, note: "see 4a; the abutment's pull dialog offers the static or the field-method R_n" }));
  })()),
  /*#__PURE__*/  I.pileType === "hpile" && r.hpileGeo && /*#__PURE__*/React.createElement(Module, {
    idx: "01",
    title: "Geotechnical Axial \u2014 Tip + Skin (Static)",
    gfx: true,
    code: "AASHTO 10.7.3.8.6 \u00b7 SPT-method (sand) / \u03b1-method (clay) \u00b7 \u03c6 Table 10.5.5.2.3-1",
    status: r.hpileGeo.pass,
    open: open.HG,
    onToggle: () => setOpen(o => ({ ...o, HG: !o.HG }))
  }, (() => {
    return /*#__PURE__*/React.createElement(React.Fragment, null, hpGeoModuleBody(I, r.hpileGeo, { d: I.hpD, bf: I.hpBf, dl: hpGeoDem(r.hpileGeo.wt, 0).tex, dlDec: r.hpileGeo.wt ? 1 : 0, panel: "H-pile panel", upRef: false }),   // PDA-IAB: unchanged, see hpGeoModuleBody
      React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mt-1", "data-pdhw": "1" }, gfxSub(hpWtNote(r.hpileGeo.wt))),   // PDHW
      hpNPModule(I, r.hpileGeo),   // PDNP
      /*#__PURE__*/React.createElement(HpResDepthModule, { I: I, g: r.hpileGeo }));   // PDRD
  })()),
  I.pileType === "hpile" && r.hpileStruct && React.createElement(GfxCard, { order: 29, otab: "struct", badge: "S-1", title: "H-pile cross-section (to scale)",
    sub: "dimensions, bending axis and the properties the checks use" },
    React.createElement(PileSectionsFig, { I: I, r: r, pyRes: pyRes })),
  I.pileType === "hpile" && r.hpileStruct && /*#__PURE__*/React.createElement(Module, {
    idx: "03",
    title: "Structural Axial \u2014 Compression + Buckling",
    code: "AASHTO 6.9.2.1 / 6.9.4.1 \u00b7 \u03c6c=" + fmt(r.hpileStruct.phi_c_axial, 2),
    status: (() => { const hs = r.hpileStruct; if (hs.drag && !hs.drag.pass) return false;   // ABPX2
      if (!hs.hasStickup) return (hs.phi_c_axial * hs.Po) >= hs.STL;
      const bs = r.buckling && r.buckling.sel; return bs ? bs.pass : null; })(),
    open: open.HA,
    onToggle: () => setOpen(o => ({ ...o, HA: !o.HA }))
  }, (() => {
    const hs = r.hpileStruct, hp = hs.hp;
    // Axial capacity comes from the SELECTED buckling method (r.buckling.sel),
    // which is section-aware and shares the identical column-curve closer with
    // the micropile. No stickup -> fully braced, Pn = Po.
    const bsel = r.buckling && r.buckling.sel;
    let Pn = hs.Po, Pe = null, phiPn = hs.phi_c_axial * hs.Po, pass = hs.phi_c_axial * hs.Po >= hs.STL;
    let needCompute = false, methodName = "Fully braced (no stickup)";
    if (hs.hasStickup) {
      const tabName = { davisson: "Davisson (closed form)", deflmatch: "Deflection-matched", pcrit: "Nonlinear P-crit" };
      methodName = tabName[r.buckling.bklTab] || "Davisson (closed form)";
      if (bsel) { Pn = bsel.Pn; Pe = bsel.Pe; phiPn = bsel.phiPn; pass = bsel.pass; }
      else { needCompute = true; }
      if (r.buckling.bklTab === "pcrit" && !r.buckling.pcrKip) needCompute = true;
    }
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(HpCorrNote, { c: hs.corr }),
      /*#__PURE__*/React.createElement(NarrNL, { lead: ["The factored axial compressive resistance is ", /*#__PURE__*/React.createElement(RTex, { key: "t", tex: "P_r=\\phi_c P_n" }), "."], items: [
        ["Nominal resistance", /*#__PURE__*/React.createElement(RTex, { tex: "P_n" }), " follows the AASHTO unified column curve as a function of the yield resistance ", /*#__PURE__*/React.createElement(RTex, { tex: "P_o=F_yA_g" }), " and the elastic critical buckling resistance ", /*#__PURE__*/React.createElement(RTex, { tex: "P_e" }), "."],
        ["Effective length:", "for a driven H-pile it is governed by the soil–pile system."],
        ["No stickup:", "the embedded pile is taken as fully braced (", /*#__PURE__*/React.createElement(RTex, { tex: "P_n=P_o" }), ")."],
        ["With stickup:", /*#__PURE__*/React.createElement(RTex, { tex: "P_e" }), " is found either from the assumed effective-length factor or, more refined, from the nonlinear thrust-to-instability analysis on the p–y model."]] }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Section & local buckling classification", code: "AASHTO 6.9.4.2.1 \u00b7 Table 6.9.4.2.1-1" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Gross area", eq: `A_g = ${fmt(hp.A,2)}\\ \\text{in}^2`, note: hp.tab ? "AISC tabulated, " + hp.tab + " (three rectangles: " + fmt(hp.calc.A, 2) + " in\u00b2)" : "rectangular idealization" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Flange slenderness", eq: `\\lambda_f=\\dfrac{b_f/2}{t_f}=${fmt(hp.flange_bt,2)}`, result: `\\lambda_r=0.56\\sqrt{E/F_y}=${fmt(hs.flange_lr_comp,2)}`, cite: hs.flangeSlender ? "slender" : "nonslender" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Web slenderness", eq: `\\lambda_w=\\dfrac{h}{t_w}=${fmt(hp.web_htw,2)}`, result: `\\lambda_r=1.49\\sqrt{E/F_y}=${fmt(hs.web_lr_comp,2)}`, cite: hs.webSlender ? "slender" : "nonslender", note: hp.tab ? "h/t_w as tabulated by AISC for " + hp.tab + " (h = clear web height less the fillets; PD-2)" : "h = d \u2212 2 t_f (rectangular idealization)" }),
      hs.anySlender ? /*#__PURE__*/React.createElement("div", null,   // HPAE: the full effective-width method (6.9.4.2.2b), F_cr = F_y (soil-braced)
        hs.aeDet && hs.aeDet.fl && /*#__PURE__*/React.createElement(Calc, { label: "Flange (one edge)", eq: `F_{el}=\\left(c_2\\dfrac{\\lambda_r}{b/t}\\right)^2F_y=\\left(1.49\\dfrac{${fmt(hs.aeDet.fl.lr,3)}}{${fmt(hs.aeDet.fl.bt,3)}}\\right)^2(${fmt(hs.Fy,0)})=${fmt(hs.aeDet.fl.Fel,2)}\\ \\text{ksi};\\; b_e=b\\left[\\left(1-0.22\\sqrt{F_{el}/F_{cr}}\\right)\\sqrt{F_{el}/F_{cr}}\\right]=${fmt(hs.aeDet.fl.b,3)}\\,[(1-0.22\\times${fmt(hs.aeDet.fl.r,4)})(${fmt(hs.aeDet.fl.r,4)})]=${fmt(hs.aeDet.fl.be,4)}\\ \\text{in}`, cite: "Eqs. 6.9.4.2.2b-2, -4; Table 6.9.4.2.2b-1 (c₁ 0.22, c₂ 1.49)" }),
        hs.aeDet && hs.aeDet.wb && /*#__PURE__*/React.createElement(Calc, { label: "Web (rolled I)", eq: `F_{el}=\\left(1.31\\dfrac{${fmt(hs.aeDet.wb.lr,3)}}{${fmt(hs.aeDet.wb.bt,3)}}\\right)^2F_y=${fmt(hs.aeDet.wb.Fel,2)}\\ \\text{ksi};\\; b_e=${fmt(hs.aeDet.wb.b,3)}\\,[(1-0.18\\times${fmt(hs.aeDet.wb.r,4)})(${fmt(hs.aeDet.wb.r,4)})]=${fmt(hs.aeDet.wb.be,4)}\\ \\text{in}`, cite: "Eqs. 6.9.4.2.2b-2, -4; Table 6.9.4.2.2b-1 (c₁ 0.18, c₂ 1.31)" }),
        /*#__PURE__*/React.createElement(Calc, { label: "Effective area", eq: `A_{eff}=A_g-\\sum(b-b_e)t=${fmt(hs.Ag,3)}${hs.aeDet && hs.aeDet.fl ? `-4(${fmt(hs.aeDet.fl.b,3)}-${fmt(hs.aeDet.fl.be,4)})(${fmt(hp.tf,3)})` : ""}${hs.aeDet && hs.aeDet.wb ? `-(${fmt(hs.aeDet.wb.b,3)}-${fmt(hs.aeDet.wb.be,4)})(${fmt(hp.tw,3)})` : ""}=${fmt(hs.Aeff,3)}\\ \\text{in}^2`, cite: "Eq. 6.9.4.2.2a-3", note: "F_cr = F_y: the soil-braced pile; a column uses F_cr = P_cr/A_g (Module 10)" })) : /*#__PURE__*/React.createElement(Calc, { label: "Local buckling", eq: `\\text{nonslender} \\Rightarrow A_{eff}=A_g=${fmt(hs.Aeff,2)}\\ \\text{in}^2`, cite: "6.9.4.2.1" }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Yield resistance", code: "AASHTO 6.9.4.1.1" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Nominal yield resistance", eq: `P_o=F_yA_{eff}=${fmt(hs.Fy,0)}\\times ${fmt(hs.Aeff,2)}`, result: `=${fmt(hs.Po,0)}\\ \\text{kip}`, cite: "P_o = F_y·A_g" }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "3", title: "Elastic buckling & effective length", code: "AASHTO 6.9.4.1.2" }),
      // An unsupported span exists but Module 10 is OFF -> the check below is a
      // pure squash capacity and does NOT include column buckling. Say so loudly.
      (!hs.hasStickup && (Math.max(I.LuFree || 0, Math.max(I.solverFree || 0, 0)) > 0)) &&
        /*#__PURE__*/React.createElement("p", { className: "text-[9px] leading-snug mb-2 p-1.5 rounded-sm", style: { background: "rgba(178,59,59,0.10)", color: "#7a2a1f", border: "1px solid rgba(178,59,59,0.35)" } },
          /*#__PURE__*/React.createElement("b", null, "\u26a0 An unsupported length is present (", fmt(Math.max(I.LuFree || 0, Math.max(I.solverFree || 0, 0)), 1), " ft) but Module 10 (Buckling) is DISABLED. "),
          "The resistance below is a pure squash capacity (P", /*#__PURE__*/React.createElement("sub", null, "n"), " = P",
          /*#__PURE__*/React.createElement("sub", null, "o"), ") and does ", /*#__PURE__*/React.createElement("b", null, "not"),
          " include column buckling, which may well govern. Enable Module 10."),
      !hs.hasStickup
        ? /*#__PURE__*/React.createElement(Calc, { label: "Bracing", eq: `L_u=0 \\Rightarrow \\text{fully soil-braced},\\ P_n=P_o`, cite: "no column buckling" })
        : /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] leading-snug mb-2 p-1.5 rounded-sm pdNL", style: { background: "rgba(20,48,74,0.05)", color: "#334155", border: "1px solid rgba(20,48,74,0.18)" } },
              pdNL("The unbraced length includes a fixity depth.", [
              ["Why:", "the equivalent fixed base is below the top of competent soil, so the column length is the unsupported length plus the depth to fixity."],
              ["Where:", "both are worked in ", /*#__PURE__*/React.createElement("b", null, "Module 10"), ", with scour, voids and soft layers in the unsupported length."]])),
            /*#__PURE__*/React.createElement(Calc, {
              label: "Unbraced length (from Module 10)",
              eq: `L=L_u+L_f=${fmt(hs.Lu_bkl, 1)}+${fmt(bsel && bsel.Lf != null ? bsel.Lf : 0, 1)}=${fmt(bsel ? bsel.Le : 0, 1)}\\ \\text{ft}`,
              note: hs.buckNote
            }),
            bsel && /*#__PURE__*/React.createElement(Calc, {
              label: "Slenderness",
              eq: `KL/r=${fmt(bsel.slender, 1)}`,
              result: bsel.slender_ok ? `\\le 120\\ \\text{OK}` : `>120\\ \\text{NG}`,
              cite: "AASHTO 6.9.3"
            }),
            bsel && /*#__PURE__*/React.createElement(Calc, {
              label: "Elastic critical load",
              eq: `P_e=${fmt(bsel.Pe, 0)}\\ \\text{kip}`,
              cite: r.buckling.rampGov ? "nonlinear p-y ramp" : "Eq. 6.9.4.1.2-1" + (bsel.weakAxis ? " (weak axis, r_y)" : "") + ""
            }),
            /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 leading-snug mt-1" },
              "Method, inputs (L\u1d64, K), the three-method comparison, and the P-crit ramp all live in ",
              /*#__PURE__*/React.createElement("b", null, "Module 10 \u2014 Buckling (Unsupported Length)"),
              ". Change the method there and this check follows automatically.")),
      /*#__PURE__*/React.createElement(RptHeading, { n: "4", title: "Nominal compressive resistance", code: "AASHTO 6.9.4.1.1" }),
      needCompute
        ? /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 italic" }, "Nonlinear P-crit is selected \u2014 run the ramp in Module 10 (Buckling) and this resolves automatically.")
        : /*#__PURE__*/React.createElement("div", null,
            Pe != null && /*#__PURE__*/React.createElement(Calc, { label: "Slenderness parameter", eq: `\\dfrac{P_o}{P_e}=\\dfrac{${fmt(hs.Po,0)}}{${fmt(Pe,0)}}=${fmt(hs.Po/Pe,2)}` }),
            Pe == null
              ? /*#__PURE__*/React.createElement(Calc, { label: "Nominal resistance", eq: `P_n=P_o=${fmt(hs.Po,0)}\\ \\text{kip}`, cite: "fully braced" })
              : ((hs.Po/Pe) <= 2.25
                  ? /*#__PURE__*/React.createElement(Calc, { label: "Inelastic buckling", eq: `P_n=\\left[0.658^{P_o/P_e}\\right]P_o=${fmt(Pn,0)}\\ \\text{kip}`, cite: "Eq. 6.9.4.1.1-1" })
                  : /*#__PURE__*/React.createElement(Calc, { label: "Elastic buckling", eq: `P_n=0.877P_e=${fmt(Pn,0)}\\ \\text{kip}`, cite: "Eq. 6.9.4.1.1-2" }))),
      !needCompute && /*#__PURE__*/React.createElement(RptCheck, { pass: pass, eq: `\\phi_c P_n=${fmt(hs.phi_c_axial,2)}\\times ${fmt(Pn,0)}=${fmt(phiPn,0)}\\ \\text{kip}\\ ${pass?"\\ge":"<"}\\ STL=${fmt(hs.STL,0)}\\ \\text{kip}` }),
      // ABPX2: drag load at the neutral plane (soil-braced: P_n = P_o), γDR for structural strength; geotechnical γDR = 0.00
      hs.drag && /*#__PURE__*/React.createElement("div", { className: "mt-2" },
        /*#__PURE__*/React.createElement(Calc, { label: "Demand at the neutral plane", eq: `P_u=STL+\\gamma_{DR}\\,DR=${fmt(hs.drag.STL,1)}+${fmt(hs.drag.gDR,2)}(${fmt(hs.drag.DR,1)})=${fmt(hs.drag.Pu,1)}\\ \\text{kip}`, cite: "3.11.8; T.3.4.1-1 note" }),
        /*#__PURE__*/React.createElement(RptCheck, { pass: hs.drag.pass, eq: `\\phi_c P_o=${fmt(hs.drag.phi,2)}\\times ${fmt(hs.drag.Po,0)}=${fmt(hs.drag.phiPo,0)}\\ \\text{kip}\\ ${hs.drag.pass?"\\ge":"<"}\\ P_u=${fmt(hs.drag.Pu,1)}\\ \\text{kip}` }),
        /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mt-1" }, "Drag load DR = " + fmt(hs.drag.DR, 1) + " kip per pile (" + (hs.drag.np ? "computed: neutral plane at " + fmt(hs.drag.z, 1) + " ft, worked in Module 01" : "input, Pile Section panel") + "). The neutral plane is below the ground, where the soil braces the pile (P_n = P_o = F_y A_eff). The geotechnical checks use STL (\u03b3DR = 0.00). Extreme Event cases: not applied.")),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mt-1" }, "\u03c6c = " + fmt(hs.phi_c_axial, 2) + " used (H-pile input). AASHTO 6.5.4.2: 0.60 good driving, no pile tip; 0.50 severe driving with a pile tip."));
  })()),
  I.pileType === "hpile" && r.hpileStruct && /*#__PURE__*/React.createElement(Module, {
    idx: "04",
    title: "Structural Flexure",
    code: (r.hpileStruct.axisStrong ? "AASHTO 6.12.2.2.1a \u2192 6.10 / App. A6" : "AASHTO 6.12.2.2.1") + " \u00b7 \u03c6f=" + fmt(r.hpileStruct.phi_f, 2),
    status: r.hpileStruct.flex_pass,
    open: open.HF,
    onToggle: () => setOpen(o => ({ ...o, HF: !o.HF }))
  }, (() => {
    const hs = r.hpileStruct, hp = hs.hp;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(HpCorrNote, { c: hs.corr }),
      /*#__PURE__*/React.createElement(NarrNL, { lead: ["The factored flexural resistance is ", /*#__PURE__*/React.createElement(RTex, { key: "t", tex: "M_r=\\phi_f M_n" }), "."], items: [
        ["M_n", "is computed per AASHTO LRFD 10th Ed. (", hs.axisStrong ? "strong axis: Appendix A6, flange local buckling and lateral–torsional buckling over the unsupported length" : "weak axis: 6.12.2.2.1, yielding and flange local buckling", ")."],
        ["Reference:", "the elastic yield moment ", /*#__PURE__*/React.createElement(RTex, { tex: "F_yS" }), " about the ", hs.axisStrong ? "strong (x–x)" : "weak (y–y)", " axis, where ", /*#__PURE__*/React.createElement(RTex, { tex: "S" }), " is the elastic section modulus."],
        ["Lateral–torsional buckling", "(strong axis) is checked over the unsupported length (Module 10 Lᵤ); below the ground the soil braces the pile."]] }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Section modulus", code: "governing axis" }),
      /*#__PURE__*/React.createElement(Calc, { label: hs.axisStrong ? "Strong-axis elastic modulus" : "Weak-axis elastic modulus", eq: hs.axisStrong ? `S_x=\\dfrac{I_x}{d/2}=\\dfrac{${fmt(hp.Ix,1)}}{${fmt(hp.d/2,2)}}=${fmt(hp.Sx,1)}\\ \\text{in}^3` : `S_y=\\dfrac{I_y}{b_f/2}=\\dfrac{${fmt(hp.Iy,1)}}{${fmt(hp.bf/2,2)}}=${fmt(hp.Sy,1)}\\ \\text{in}^3` }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Nominal flexural resistance", code: hs.axisStrong ? "App. A6 (6.12.2.2.1a \u2192 6.10)" : "AASHTO 6.12.2.2.1" }),
      /*#__PURE__*/React.createElement(HpMnCalcs, { m: hs.mnd }),   // PDA-D6
      /*#__PURE__*/React.createElement(Calc, { label: "Factored resistance", eq: `M_r=\\phi_f M_n=${fmt(hs.phi_f,2)}\\times ${fmt(hs.Mn,1)}=${fmt(hs.phiMn,1)}\\ \\text{kip}\\cdot\\text{ft}`, cite: "\u03c6f=" + fmt(hs.phi_f, 2) + ", 6.5.4.2" }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: hs.flex_pass, eq: r.lateralNoConv ? PY_NC_TEX : `\\phi_f M_n=${fmt(hs.phiMn,1)}\\ \\text{kip}\\cdot\\text{ft}\\ ${hs.flex_pass?"\\ge":"<"}\\ M_u=${fmt(hs.Mu,1)}\\ \\text{kip}\\cdot\\text{ft}` }),
      React.createElement(PdWorkedIn, { I: I, items: [{ mod: "02", txt: "M_u", title: "Lateral Analysis \u2014 Maximum Moment" }] }),
      hs.biax ? /*#__PURE__*/React.createElement(HpBiaxFlex, { hs }) : null,   // F39 (O50)
      false && /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-600 bg-slate-50 border border-slate-200 rounded-sm px-2 py-1.5 mt-1 leading-snug" },   // PDA-D6: superseded (M_n now per 6.12.2.2.1 / A6)
        /*#__PURE__*/React.createElement("b", null, "Plastic reserve available: "), "AASHTO 6.12.2.2.1 permits ", /*#__PURE__*/React.createElement(RTex, { tex: `M_p=F_yZ=${fmt(hs.Mp,1)}\\ \\text{kip}\\cdot\\text{ft}` }), " (capped 1.6F\u1d67S weak-axis; H-shape weak-axis M\u209a=1.5F\u1d67S), subject to the flange local-buckling check of 6.12.2.2.1c. The elastic basis used here is conservative by ~", fmt(100 * (hs.Mp / hs.Mn_elastic - 1), 0), "%. The plastic capacity may be claimed with PE review of the flange compactness (\u03bb\u209a\u2091=0.38\u221a(E/F\u1d67\u2091), \u03bb\u1d63\u2091=1.0\u221a(E/F\u1d67\u2091))."));
  })()),
  I.pileType === "hpile" && r.hpileStruct && /*#__PURE__*/React.createElement(Module, {
    idx: "05",
    title: "Combined Axial + Flexure \u2014 Interaction",
    gfx: !!pdPmPoint(I, r, pcr),
    code: "AASHTO 6.9.2.2.1 \u00b7 \u03c6c=" + fmt(r.hpileStruct.phi_c_comb, 2) + " \u03c6f=" + fmt(r.hpileStruct.phi_f, 2),
    status: (() => { const hs = r.hpileStruct; if (r.lateralNoConv) return false; return hs.comb_pass2; })(),   // PDST (2026-12-24): with P-crit too (null until computed); before, always OK once P_cr was computed
    open: open.HC,
    onToggle: () => setOpen(o => ({ ...o, HC: !o.HC }))
  }, (() => {
    const hs = r.hpileStruct;
    let Pr = hs.Pr, ratio = hs.comb_ratio, branch = hs.comb_branch, pass = hs.comb_pass2, needCompute = false, Pn = hs.Pn_axial;
    if (hs.hasStickup && hs.buckMethod === "pcrit") {
      if (pcr && pcr.ok) { const Pe = pcr.Pcr; Pn = (r.buckling && r.buckling.weakGov) ? hs.Pn_axial : hpColPn(hs.hp, hs.Es, hs.Fy, Pe).Pn; /* HPAE; PDA-D1 */ Pr = hs.phi_c_comb * Pn; const PuPr = hs.STL / Pr, MuMr = hs.biax ? (hs.biax.mx || 0) + (hs.biax.my || 0) : (hs.Mr > 0 ? hs.Mu / hs.Mr : 0); /* F39: biaxial sum */ { const it = hpInteract(PuPr, MuMr, !!(hs.mnd && hs.mnd.compact)); branch = it.branch; ratio = it.ratio; }   /* PDA-D6 */ pass = ratio <= 1.0; }
      else { needCompute = true; }
    }
    if (needCompute) return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(Narr, null, "Nonlinear P-crit is selected. Compute ", /*#__PURE__*/React.createElement(RTex, { tex: "P_{cr}" }), " in the Structural Axial module first; the interaction below updates automatically."));
    if (hs.biax) return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(HpBiaxComb, { hs, Pn: (hs.hasStickup && hs.buckMethod === "pcrit") ? Pn : null }), React.createElement(PdPmBlock, { I, r, pcr, caseRes }));   // F39 (O50): biaxial
    const PuPr = hs.STL / Pr, MuMr = hs.Mr > 0 ? hs.Mu / hs.Mr : 0;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(HpCorrNote, { c: hs.corr }),
      /*#__PURE__*/React.createElement(NarrNL, { lead: "Members under combined axial compression and flexure must satisfy the AASHTO beam-column interaction.", items: [
        ["Form:", "depends on the axial demand ratio ", /*#__PURE__*/React.createElement(RTex, { tex: "P_u/P_r" }), ": below 0.2 the axial term is halved, at or above 0.2 the flexural term carries the 8/9 factor."],
        ["Resistances:", "use ", /*#__PURE__*/React.createElement(RTex, { tex: "\\phi_c=0.70" }), " and ", /*#__PURE__*/React.createElement(RTex, { tex: "\\phi_f=1.00" }), " per the undamaged-H-pile values in 6.5.4.2."]] }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Factored resistances", code: "AASHTO 6.9.2.1 / 6.12" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Axial", eq: `P_r=\\phi_c P_n=${fmt(hs.phi_c_comb,2)}\\times ${fmt(Pn,0)}=${fmt(Pr,0)}\\ \\text{kip}`, cite: "\u03c6c=" + fmt(hs.phi_c_comb, 2) }),
      /*#__PURE__*/React.createElement(Calc, { label: "Flexure", eq: `M_r=\\phi_f M_n=${fmt(hs.Mr,1)}\\ \\text{kip}\\cdot\\text{ft}`, cite: "\u03c6f=" + fmt(hs.phi_f, 2) }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Demand ratios", code: "" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Axial ratio", eq: `\\dfrac{P_u}{P_r}=\\dfrac{${fmt(hs.STL,0)}}{${fmt(Pr,0)}}=${fmt(PuPr,3)}`, cite: branch === "-3" ? "" : branch === "<0.2" ? "< 0.2" : "\u2265 0.2" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Flexural ratio", eq: `\\dfrac{M_u}{M_r}=\\dfrac{${fmt(hs.Mu,1)}}{${fmt(hs.Mr,1)}}=${fmt(MuMr,3)}` }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "3", title: "Interaction", code: hpEqLbl(branch) }),
      hs.mnd && /*#__PURE__*/React.createElement(Calc, { label: "Interaction form", eq: hs.mnd.compact ? `\\text{all elements compact for flexure} \\Rightarrow \\text{Eq. 6.9.2.2.1-1 / -2}` : `\\lambda_f=${fmt(hs.mnd.lf,2)}${hs.mnd.lf > hs.mnd.lpf ? ">" : "\\le"}\\lambda_{pf}=${fmt(hs.mnd.lpf,2)}${hs.mnd.webCompact ? "" : ",\\ \\text{web noncompact}"} \\Rightarrow \\text{not compact: Eq. 6.9.2.2.1-3}`, cite: "6.9.2.2.1; A6.2.1, A6.3.2, 6.12.2.2.1c" }),   // PDA-D6
      /*#__PURE__*/React.createElement(Calc, { label: "Interaction value", eq: branch === "-3" ? `\\dfrac{P_u}{P_r}+\\dfrac{M_u}{M_r}=${fmt(PuPr,3)}+${fmt(MuMr,3)}` : branch === "<0.2" ? `\\dfrac{P_u}{2P_r}+\\dfrac{M_u}{M_r}=${fmt(PuPr/2,3)}+${fmt(MuMr,3)}` : `\\dfrac{P_u}{P_r}+\\dfrac{8}{9}\\dfrac{M_u}{M_r}=${fmt(PuPr,3)}+${fmt(8/9*MuMr,3)}`, result: `=${fmt(ratio,3)}` }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: r.lateralNoConv ? false : pass, eq: r.lateralNoConv ? PY_NC_TEX : `\\text{D/C}=${fmt(ratio,3)}\\ ${pass?"\\le":">"}\\ 1.0` }),
      React.createElement(PdPmBlock, { I, r, pcr, caseRes }),   // PDPM
      React.createElement(PdWorkedIn, { I: I, items: [{ mod: "03", txt: "P_n", title: "Structural Axial \u2014 Compression + Buckling" }, { mod: "04", txt: "M_n", title: "Structural Flexure" }, { mod: "02", txt: "M_u", title: "Lateral Analysis \u2014 Maximum Moment" }] }));
  })()),
  I.pileType === "hpile" && r.hpileStruct && /*#__PURE__*/React.createElement(Module, {
    idx: "07",
    title: "Structural Shear",
    code: "AASHTO 6.10.9 / 6.12.1.2.3a \u00b7 \u03c6v=" + fmt(r.hpileStruct.phi_v, 2),
    status: r.hpileStruct.shear_pass,
    open: open.HV,
    onToggle: () => setOpen(o => ({ ...o, HV: !o.HV }))
  }, (() => {
    const hs = r.hpileStruct, hp = hs.hp;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(HpCorrNote, { c: hs.corr }),
      /*#__PURE__*/React.createElement(Narr, null, hs.axisStrong ? "For strong-axis bending the shear is carried by the web. The nominal shear resistance is the plastic shear force reduced by the buckling coefficient C, which is unity for the stocky webs typical of rolled H-piles." : "For weak-axis bending the shear is carried by the flanges, with a shear-buckling coefficient k=1.2 per 6.12.1.2.3a."),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Plastic shear force", code: hs.axisStrong ? "AASHTO 6.10.9.2" : "AASHTO 6.12.1.2.3a" }),
      hs.axisStrong
        ? /*#__PURE__*/React.createElement(Calc, { label: "Plastic shear", eq: `V_p=0.58F_yDt_w=0.58\\times ${fmt(hs.Fy,0)}\\times ${fmt(hp.hw,2)}\\times ${fmt(hp.tw,3)}`, result: `=${fmt(0.58*hs.Fy*hp.hw*hp.tw,1)}\\ \\text{kip}`, cite: "Eq. 6.10.9.2-2" })
        : /*#__PURE__*/React.createElement(Calc, { label: "Plastic shear (flanges)", eq: `V_p=0.58F_y(2b_ft_f)=0.58\\times ${fmt(hs.Fy,0)}\\times ${fmt(2*hp.bf*hp.tf,2)}`, result: `=${fmt(0.58*hs.Fy*2*hp.bf*hp.tf,1)}\\ \\text{kip}` }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Nominal shear resistance", code: "" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Buckling coefficient", eq: hs.axisStrong ? `C=1.0\\ \\text{(stocky web, }d/t_w=${fmt(hp.web_htw,1)})` : `k=1.2` }),
      /*#__PURE__*/React.createElement(Calc, { label: "Nominal shear", eq: `V_n=CV_p=${fmt(hs.Vn,1)}\\ \\text{kip}`, cite: "Eq. 6.10.9.2-1" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Factored resistance", eq: `V_r=\\phi_v V_n=${fmt(hs.phi_v,2)}\\times ${fmt(hs.Vn,1)}=${fmt(hs.phiVn,1)}\\ \\text{kip}`, cite: "\u03c6v=" + fmt(hs.phi_v, 2) + ", 6.5.4.2" }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: hs.shear_pass, eq: `\\phi_v V_n=${fmt(hs.phiVn,1)}\\ \\text{kip}\\ ${hs.shear_pass?"\\ge":"<"}\\ V_u=${fmt(hs.Vu,1)}\\ \\text{kip}` }),
      hs.biax ? /*#__PURE__*/React.createElement(HpBiaxShear, { hs }) : null,   // F39 (O50)
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 mt-1" }, hs.VuPile != null ? "V\u1d64 is the largest shear along the pile from the lateral analysis" + (hs.zVu != null ? ": " + fmt(hs.Vu, 1) + " kip at " + fmt(hs.zVu, 1) + " ft below grade (head shear " + fmt(hs.VuHead, 1) + " kip)." : ": here the head shear, " + fmt(hs.VuHead, 1) + " kip.") : "V\u1d64 is the head shear: with a typed-in moment there is no shear diagram. Check the shear along the pile from the analysis the moment came from."));
  })()),
  I.pileType === "hpile" && r.hpileStruct && r.hpileStruct.enableTension && /*#__PURE__*/React.createElement(Module, {
    idx: "09",
    title: "Structural Tension",
    code: "AASHTO 6.8 / 6.5.4.2 \u00b7 \u03c6y=" + fmt(r.hpileStruct.phi_ty, 2) + " \u03c6u=" + fmt(r.hpileStruct.phi_tu, 2),
    status: r.hpileStruct.strTension_pass,
    open: open.HT,
    onToggle: () => setOpen(o => ({ ...o, HT: !o.HT }))
  }, (() => {
    const hs = r.hpileStruct;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(HpCorrNote, { c: hs.corr }),
      /*#__PURE__*/React.createElement(Narr, null, "The factored tensile resistance is the lesser of yielding on the gross section and fracture on the net section. For a plain driven pile without holes the net area equals the gross area, so yielding on gross typically governs."),
      /*#__PURE__*/React.createElement(RptHeading, { n: "1", title: "Yielding on gross section", code: "\u03c6y=" + fmt(hs.phi_ty, 2) }),
      /*#__PURE__*/React.createElement(Calc, { label: "Yield resistance", eq: `\\phi_y F_y A_g=${fmt(hs.phi_ty,2)}\\times ${fmt(hs.Fy,0)}\\times ${fmt(hs.Ag,2)}`, result: `=${fmt(hs.phiPn_ty,0)}\\ \\text{kip}` }),
      /*#__PURE__*/React.createElement(RptHeading, { n: "2", title: "Fracture on net section", code: "\u03c6u=" + fmt(hs.phi_tu, 2) }),
      /*#__PURE__*/React.createElement(Calc, { label: "Fracture resistance", eq: `\\phi_u F_u A_n=${fmt(hs.phi_tu,2)}\\times ${fmt(hs.Fu,0)}\\times ${fmt(hs.Ag,2)}`, result: `=${fmt(hs.phiPn_tu,0)}\\ \\text{kip}`, note: "A_n\u2248A_g (no holes)" }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: hs.strTension_pass, eq: `\\phi P_n=\\min(${fmt(hs.phiPn_ty,0)},${fmt(hs.phiPn_tu,0)})=${fmt(hs.phiPn_tension,0)}\\ \\text{kip}\\ ${hs.strTension_pass?"\\ge":"<"}\\ T_u=${fmt(hs.Tu,0)}\\ \\text{kip}` }),
      React.createElement(PdTfBlock, { r, I }));
  })()),
  I.pileType === "hpile" && r.hpileHeadFix && r.hpileHeadFix.isFixedHead && /*#__PURE__*/React.createElement(Module, {
    idx: "06",
    title: "Head Fixity \u2014 Cap Embedment",
    code: "Detailing \u00b7 develop fixed-head couple over \u2265 k\u00d7d",
    status: r.hpileHeadFix.pass,
    open: open.HK,
    onToggle: () => setOpen(o => ({ ...o, HK: !o.HK }))
  }, (() => {
    const hk = r.hpileHeadFix;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(Narr, null, "The lateral analysis models the pile head as rotationally fixed. That fixity must be physically developed by embedding the pile into the cap far enough that the bearing couple across the section depth can resist the head moment. A common detailing criterion requires an embedment of at least a multiple of the section depth in the plane of bending; unlike a single central bar (which lies on the neutral axis and provides no rotational lever arm), the H-section develops the couple over its full depth."),
      /*#__PURE__*/React.createElement(InputsUsed, { tab: "cap", setTab: setRailTab, panelTitle: "Head fixity",
        items: [["criterion k", fmt(I.hpCapEmbedK, 2), "\u00d7 d"], ["cap embedment", fmt(I.hpCapEmbed, 1), "in"]] }),
      /*#__PURE__*/React.createElement(Calc, { label: "Governing depth", eq: `d_{fix}=${hk.axisStrong ? "d" : "b_f"}=${fmt(hk.depthDim,2)}\\ \\text{in}`, note: hk.axisStrong ? "strong-axis: section depth" : "weak-axis: flange width" }),
      /*#__PURE__*/React.createElement(Calc, { label: "Required embedment", eq: `\\ell_{req}=\\max(k\\,d_{fix},\\ ${fmt(hk.embedFloor_in,0)}\\text{ in})=\\max(${fmt(hk.kFix,1)}\\times ${fmt(hk.depthDim,2)},\\ ${fmt(hk.embedFloor_in,0)})`, result: `=${fmt(hk.embedReq_in,1)}\\ \\text{in}` }),
      /*#__PURE__*/React.createElement(Calc, { label: "Provided embedment", eq: `\\ell_{prov}=${fmt(hk.capEmbed_in,1)}\\ \\text{in}` }),
      /*#__PURE__*/React.createElement(RptCheck, { pass: hk.pass, eq: `\\ell_{prov}=${fmt(hk.capEmbed_in,1)}\\ \\text{in}\\ ${hk.pass?"\\ge":"<"}\\ \\ell_{req}=${fmt(hk.embedReq_in,1)}\\ \\text{in}` }),
      /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mt-1 leading-snug" }, "Detailing rule of thumb (2\u00d7d, 6 in floor), not a code equation \u2014 the actual connection (bearing, welds, or plate) must be designed and confirmed by the PE. If the head is not embedded to develop fixity, model the head as pinned/free instead."));
  })()),
  // PDA-D13 (2026-10-20): H-pile detailing per AASHTO LRFD 10th Ed. 10.7.1.2
  I.pileType === "hpile" && r.hpileDetail && /*#__PURE__*/React.createElement(Module, {
    idx: "06a",
    title: "Pile Detailing \u2014 Embedment, Spacing, Edge Distance",
    code: "AASHTO LRFD 10th Ed. 10.7.1.2",
    status: r.hpileDetail.pass,
    open: open.HD,
    onToggle: () => setOpen(o => ({ ...o, HD: !o.HD }))
  }, (() => {
    const d = r.hpileDetail;
    return /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement(Calc, { label: "Projection into the cap", eq: d.embed.entered ? `\\ell=${fmt(d.embed.prov, 1)}\\ \\text{in}\\ ${d.embed.pass ? "\\ge" : "<"}\\ 12.0\\ \\text{in}` : `\\ell\\ \\text{not entered (}\\ge 12.0\\ \\text{in required)}`, note: "6 in only where the pile is attached by embedded bars or strands (not modelled).", cite: "10.7.1.2" }),
      d.spacing && /*#__PURE__*/React.createElement(Calc, { label: "Minimum spacing", eq: `s_{min}=${fmt(d.spacing.sMin, 1)}\\ \\text{in (P${d.spacing.pair[0]}\\text{\\textendash}P${d.spacing.pair[1]})}\\ ${d.spacing.pass ? "\\ge" : "<"}\\ \\max(30,\\,2.5D)=\\max(30,\\,2.5\\times${fmt(d.Dpl, 2)})=${fmt(d.spacing.req, 1)}\\ \\text{in}`, note: "D = max(d, b_f).", cite: "10.7.1.2" }),
      d.edge && /*#__PURE__*/React.createElement(Calc, { label: "Edge distance", eq: `e_{c,min}=${fmt(d.edge.eMin, 1)}\\ \\text{in (P${d.edge.id}, centre)}\\ ${d.edge.pass ? "\\ge" : "<"}\\ 9.0+D/2=9.0+${fmt(d.Dpl / 2, 2)}=${fmt(d.edge.req, 1)}\\ \\text{in}`, note: "Side of pile to cap edge \u2265 9 in, with D = max(d, b_f) (orientation not modelled). Side distance = " + fmt(d.edge.side, 1) + " in.", cite: "10.7.1.2" }),
      !d.spacing && !d.edge && /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500" }, "Spacing and edge distance are checked when the pile group is on (and the cap plan L \u00d7 W is entered for the edge distance)."),
      /*#__PURE__*/React.createElement(RptCheck, { pass: d.pass, eq: `\\text{detailing (10.7.1.2)}\\ ${d.pass ? "\\text{OK}" : "\\text{NG}"}` }));
  })()),
  (I.pileType === "micropile") && React.createElement(Module, {
    idx: "01",
    title: "Geotechnical Resistance — Axial Bond",
    code: "AASHTO 10.9.3.5 · Table C10.9.3.5.2-1",
    status: r.geo.pass,
    open: open[1],
    onToggle: () => toggle(1)
  }, /*#__PURE__*/React.createElement("div", {
    className: "mb-4 p-3 rounded-sm bg-slate-50 border border-slate-200"
  }, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-2 uppercase tracking-wider"
  }, "Longitudinal geometry"), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 md:grid-cols-3 gap-3"
  }, /*#__PURE__*/React.createElement(GeoMirror, { label: "Cased length", val: I.Lcased, unit: "ft" }),
  /*#__PURE__*/React.createElement(GeoMirror, { label: "Bond length", val: I.LbProvided, unit: "ft" }),
  /*#__PURE__*/React.createElement(GeoMirror, { label: "Plunge depth", val: I.Lplunge, unit: "ft" })), /*#__PURE__*/React.createElement("div", {
    className: "mt-2 text-[10px] font-mono-tech text-slate-500 space-y-0.5"
  }, /*#__PURE__*/React.createElement("div", null, "top of bond zone: ", fmt(r.geo.topOfBond, 1), " ft below head \xA0·\xA0 casing tip: ", fmt(r.geo.casingTip, 1), " ft \xA0·\xA0 pile toe: ", fmt(r.geo.bondBottom, 1), " ft"), /*#__PURE__*/React.createElement("div", null, "uncased bond below casing tip: ", fmt(r.geo.L_uncasedBond, 1), " ft"), !r.geo.geomValid && /*#__PURE__*/React.createElement("div", {
    className: "text-[var(--no)]"
  }, "⚠ geometry inconsistent: plunge must be ≤ bond length and cased length ≥ plunge."))), /*#__PURE__*/React.createElement("div", {
    className: "space-y-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "text-[11px] text-slate-500 mb-2"
  }, "Bond develops in the bearing stratum (grout-to-ground) over the full bond length; β from table, verified by load test. The casing plunges ", fmt(r.geo.L_plunge, 0), " ft into the top of the bond zone to transfer load from the cased section to the bar + grout."),
  /*#__PURE__*/React.createElement("div", { className: "mb-3 rounded-sm border border-slate-200 bg-white p-2" },
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Variables in these equations"),
    /*#__PURE__*/React.createElement("table", { className: "w-full text-[9.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
      /*#__PURE__*/React.createElement("tbody", null,
        [["d_h", I.dhBondSeparate && I.dhBond > 0 ? "bond-zone drilled-hole diameter (entered separately)" : "bond-zone drilled-hole diameter (= casing OD)", fmt(r.geo.dh, 3) + " in"],
         ["β", "grout-to-ground bond stress (Table C10.9.3.5.2-1)", fmt(r.geo.beta_ksf, 2) + " ksf = " + fmt(r.geo.beta_ksi, 4) + " ksi"],
         ["φ_geo", "geotechnical resistance factor (see Resistance Factors)", fmt(r.geo.phi_geo, 2)],
         ["STL", "factored axial demand · active case: " + (cases[activeIdx] ? cases[activeIdx].name : "—"), fmt(I.STL, 1) + " kip"],
         ["L_bond", "provided bond (grout-to-ground) length", fmt(r.geo.Lb_prov, 1) + " ft"],
         ["q", "nominal bond per foot of bond length = d_h·π·β", fmt(r.geo.perFt_bond, 2) + " kip/ft"]].map((row, i) =>
          /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top", style: { color: "#14304a", fontWeight: 600, whiteSpace: "nowrap" } }, row[0]),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top text-slate-500" }, row[1]),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 align-top text-right", style: { color: "#14304a", whiteSpace: "nowrap" } }, row[2])))))),
  r.mg && React.createElement("p", { className: "text-[10px] text-slate-600 mb-2 leading-snug", "data-pdmg": "1" }, gfxSub(mgNote(r.mg))),   // PDMG
  /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mb-2 leading-snug" }, "Required bond length below is evaluated at the active case (", cases[activeIdx] ? cases[activeIdx].name : "—", ", STL = ", fmt(I.STL, 1), " kip). Switch the active case in the LRFD table to check another."), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Bond stress β",
    tex: `\\beta = ${fmt(r.geo.beta_ksf, 2)}\\text{ ksf} = ${fmt(r.geo.beta_ksf * 1000 / 144, 1)}\\text{ psi} = ${fmt(r.geo.beta_ksi, 4)}\\text{ ksi}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Per-foot nominal bond",
    tex: `q = d_h\\,\\pi\\,\\beta = ${fmt(r.geo.dh, 1)}\\cdot\\pi\\cdot ${fmt(r.geo.beta_ksf, 1)}\\text{ ksf} = ${fmt(r.geo.perFt_bond, 2)}\\ \\tfrac{kip}{ft}`
  }), r.mg && r.mg.f < 1 && /*#__PURE__*/React.createElement(DerivLine, { label: "Resistance factor, marginal ground (10.5.5.2.5)", tex: `\\phi_{geo}=${mgTex(r.mg, "geo")}` }),   // PDMG
  /*#__PURE__*/React.createElement(DerivLine, {
    label: "Required bond length",
    tex: `L_{b,req}=\\dfrac{STL}{d_h\\pi\\beta\\,\\phi_{geo}}=\\dfrac{${fmt(I.STL, 0)}}{${fmt(r.geo.perFt_bond, 2)}\\cdot${fmt(r.geo.phi_geo, 2)}}=${fmt(r.geo.Lb_req, 1)}\\text{ ft}`
  }), /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 mb-2 leading-snug" }, "The pile self-weight is not included in the required bond length; L_b,req is based on STL only (engineer\u2019s decision, 2026-11-10). The factored weight \u03b3_DC W_pile is still added to the geotechnical bond resistance check, \u03c6_geo P_n \u2265 STL + \u03b3_DC W_pile."),   // PDLB (2026-11-10)
  /*#__PURE__*/React.createElement(DerivLine, {
    label: "Effective bond length",
    tex: `L_{b,eff}=L_{bond}${r.geo.Lb_scour > 0 ? "-L_{scour}" : ""}=${fmt(r.geo.Lb_total, 1)}${r.geo.Lb_scour > 0 ? "-" + fmt(r.geo.Lb_scour, 1) : ""}=${fmt(r.geo.Lb_eff, 1)}\\text{ ft}\\;${r.geo.Lb_eff >= r.geo.Lb_req ? '\\geq' : '<'}\\;L_{b,req}`   // PDA-D12
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal resistance",
    tex: `P_{n}=d_h\\pi\\beta L_{b,eff}=${fmt(r.geo.dh, 2)}\\pi(${fmt(r.geo.beta_ksi, 4)})(${fmt(r.geo.Lb_eff, 1)}\\!\\times\\!12)=${fmt(r.geo.Pn_geo, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-3"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.geo.pass,
    tex: `\\phi_{geo}P_n = ${fmt(r.geo.phiPn_geo, 1)}\\text{ kip} \\;${r.geo.pass ? ' \\geq ' : ' < '}\\; STL+\\gamma_{DC}W_{pile}=${fmt(I.STL, 0)}+${fmt(r.geo.gDCself, 2)}(${fmt(r.geo.Wself, 2)})=${fmt(r.geo.demand, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mt-2 leading-snug pdNL" }, pdNL("Pile self-weight in the bond demand:", [["STL", "is taken as the factored axial load at the pile head without the pile weight; the factored weight γ_DC W_pile (γ_DC = 1.25, the maximum of AASHTO LRFD 10th Ed. Table 3.4.1-2) is added to this check. It is not added to the required bond length, which uses STL only (engineer\u2019s decision, 2026-11-10)."], ["W_pile:", "the grout-filled hole and the steel (casing over the cased length, bar over the full length)."], ["Not added:", "uplift does not credit the pile weight (conservative); the group checks (η, block) use STL."]])))))), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Module, {
    idx: "02",
    title: "Lateral Analysis — Maximum Moment",
    res: I.lateralSource === "py",
    code: (I.lateralSource === "py" ? "p-y" : I.lateralSource === "solver" ? "linear estimate" : "LPILE") + (I.lateralSource === "input" ? "" : I.solverHead === "fixed" ? " · fixed head" : " · free head"),
    status: r.lateralNoConv || (I.pileType === "micropile" && r.headFix && r.headFix.warn) ? false : undefined, // F22 (O33): p-y did not converge -> NG; PDKL: a fixed head that the embedment can't develop
    open: open[2],
    onToggle: () => toggle(2)
  }, /*#__PURE__*/React.createElement("div", { className: "mb-3" },
  /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1"
  }, "Step 1 · Lateral basis — how the design moment M", /*#__PURE__*/React.createElement("sub", null, "max"), " is obtained"),
  /*#__PURE__*/React.createElement("div", {
    className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL"
  }, pdNL(["All three options produce the ", /*#__PURE__*/React.createElement("b", { key: "b" }, "same quantity"), " — the maximum bending moment used by every structural check downstream."], [
    ["Linear estimate", "solves the pile on linear springs, for preliminary sizing."], [["Input M", /*#__PURE__*/React.createElement("sub", { key: "s" }, "max")], "takes the value directly from an external LPILE run."],
    ["Nonlinear p-y (built-in)", "solves the full nonlinear layered problem here (benchmarked against LPILE) and flows the result downstream automatically."]])),
  /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2 text-[11px] font-mono-tech"
  }, ["py", "input", "solver"].map(m => /*#__PURE__*/React.createElement("button", {
    key: m,
    onClick: () => set('lateralSource', m),
    className: "px-3 py-1.5 rounded-sm border transition " + (I.lateralSource === m ? "bg-[var(--blueprint)] text-white border-[var(--blueprint)]" : "bg-white border-slate-300 text-slate-600")
  }, m === "py" ? "Nonlinear p-y (built-in)" : m === "input" ? "Input Mmax (from LPILE)" : "Linear estimate")))),
  // F29: group p-multipliers by row (pile group mode): the toggle, and the per-row table
  I.lateralSource === "py" && /*#__PURE__*/React.createElement(PmAutoToggle, { I: I, set: set, where: "02" }),
  pyRes && pyRes.pmAuto && /*#__PURE__*/React.createElement(PmRowTable, { info: pyRes.pmAuto }),
  scourNote(I) && /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-600 leading-snug mb-2", "data-pdsl": "02" }, gfxSub(scourNote(I))),   // PDSL
  I.lateralSource === "py" ? /*#__PURE__*/React.createElement(PyPanel, {
    I: I, set: set, pyRes: pyRes, r: r,
    EI: EI, EI_composite_kipin2: EI_composite_kipin2, EI_aashto_kipin2: EI_aashto_kipin2,
    EI_aashto_Cp: EI_aashto_Cp, EI_uncased_kipin2: EI_uncased_kipin2,
    casingTipBelowMudline: casingTipBelowMudline
    , pcr: pcr, computePcr: computePcr, pmCurve: pmCurve, caseRes: caseRes, setLoad: setCaseLoad, openSoilModal: () => gotoSoilProfileTab(setRailTab), setRailTab: setRailTab
  }) : I.lateralSource === "input" ? /*#__PURE__*/React.createElement("div", null,
  /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-2"
  }, "Step 2 · Enter or import the LPILE moment"),
  /*#__PURE__*/React.createElement("div", {
    className: "grid md:grid-cols-[260px_1fr] gap-5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "max-w-xs"
  }, /*#__PURE__*/React.createElement(InputsUsed, { tab: "soil", setTab: setRailTab, panelTitle: "Lateral analysis",   // PDRL: Mmax is entered in the input rail
    items: [["Maximum moment, Mmax", fmt(I.Mmax, 1), "kip\u00b7ft"]] }), /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-slate-400 mt-2 leading-snug"
  }, "Used downstream in flexure & combined checks. Enter it in the input rail (Lateral analysis), or import an LPILE output file →")), /*#__PURE__*/React.createElement("div", {
    className: "rounded-sm border border-slate-200 p-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider"
  }, "Import LPILE output"), /*#__PURE__*/React.createElement("label", {
    className: "text-[11px] font-mono-tech px-2.5 py-1 rounded-sm bg-[var(--blueprint2)] text-white cursor-pointer hover:opacity-90"
  }, lpileBusy ? "Reading…" : "Choose file (.txt / .lpo / .pdf)", /*#__PURE__*/React.createElement("input", {
    type: "file",
    accept: ".txt,.lpo,.out,.dat,.pdf,text/plain,application/pdf",
    className: "hidden",
    onChange: e => {
      const f = e.target.files && e.target.files[0];
      handleLpileFile(f);
      e.target.value = "";
    }
  }))), !lpileParse && !lpileBusy && /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-slate-400 leading-snug"
  }, "Upload an LPILE text output or PDF report. The depth / deflection / moment / shear table is parsed, and you'll see exactly what was found before anything updates the design. PDF parsing is best-effort — always confirm the values."), lpileParse && !lpileParse.ok && /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] leading-snug",
    style: {
      color: "#b23b3b"
    }
  }, /*#__PURE__*/React.createElement("b", null, "Couldn't parse ", lpileParse.fileName, "."), /*#__PURE__*/React.createElement("ul", {
    className: "list-disc ml-4 mt-1"
  }, (lpileParse.warnings || []).map((w, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, w))), /*#__PURE__*/React.createElement("p", {
    className: "mt-1 text-slate-500"
  }, "Try the text/.lpo export instead of PDF, or paste the data columns into the field at left manually.")), lpileParse && lpileParse.ok && (() => {
    const s = lpileParse.summary;
    const native = s.Mmax_units && !/kip-?ft/i.test(s.Mmax_units) ? `${fmt(s.Mmax_native, 0)} ${s.Mmax_units} → ` : "";
    return /*#__PURE__*/React.createElement("div", {
      className: "text-[10px]"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center gap-2 mb-1 flex-wrap"
    }, /*#__PURE__*/React.createElement("span", {
      className: "font-mono-tech text-slate-500"
    }, "Parsed ", lpileParse.fileName), lpileParse._restored && /*#__PURE__*/React.createElement("span", {
      className: "px-1.5 py-0.5 rounded-sm text-[9px]",
      style: {
        background: "rgba(47,111,62,0.12)",
        color: "#2f6f3e"
      }
    }, "restored from last session"), lpileParse.isPdf && /*#__PURE__*/React.createElement("span", {
      className: "px-1.5 py-0.5 rounded-sm text-[9px]",
      style: {
        background: "rgba(138,109,59,0.15)",
        color: "#8a6d3b"
      }
    }, "PDF — verify"), /*#__PURE__*/React.createElement("span", {
      className: "px-1.5 py-0.5 rounded-sm text-[9px]",
      style: {
        background: "rgba(20,48,74,0.08)",
        color: "#14304a"
      }
    }, lpileParse.source === "summary" ? "from LPILE summary line" : "from data table"), s.nRows && /*#__PURE__*/React.createElement("span", {
      className: "text-slate-400"
    }, "· ", s.nRows, " rows · ", fmt(s.depthRange[0], 0), "–", fmt(s.depthRange[1], 0), " ft")),
    // F52 (O7): load-case picker (multi-case LPILE file); the first case is the default, as before
    Array.isArray(lpileParse.cases) && lpileParse.cases.length > 1 && /*#__PURE__*/React.createElement("div", { className: "pd-lp-case flex items-center gap-2 flex-wrap mb-1.5" },
      /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, lpileParse.cases.length, " load cases in the file \u00b7 use:"),
      /*#__PURE__*/React.createElement("select", { "aria-label": "LPILE load case", className: "font-mono-tech text-[10px] px-1 py-0.5 rounded-sm border border-slate-300 bg-white",
        value: lpileParse.caseSel === "env" ? "env" : String(lpileParse.caseSel || 0),
        onChange: e => setLpileParse(lp => lpileWithCase(lp, e.target.value === "env" ? "env" : parseInt(e.target.value, 10))) },
        lpileParse.cases.map((c, i) => /*#__PURE__*/React.createElement("option", { key: i, value: String(i), disabled: !c.ok },
          c.label + (c.V != null ? " \u00b7 V " + fmt(c.V, 1) + " kip" : "") + (c.P != null ? " \u00b7 P " + fmt(c.P, 0) + " kip" : "") + (c.ok && c.summary ? " \u00b7 Mmax " + fmt(c.summary.Mmax, 1) + " kip\u00b7ft" : " \u00b7 not parsed") + (i === 0 ? " (first)" : ""))),
        /*#__PURE__*/React.createElement("option", { value: "env" }, "Envelope of all cases (largest Mmax, deflection, shear)"))),
    lpileParse.caseSel === "env" && s.envelope && /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-500 leading-snug mb-1.5" },
      "Envelope of ", s.envelope.n, " cases: M", /*#__PURE__*/React.createElement("sub", null, "max"), " from ", s.envelope.M, ", deflection from ", s.envelope.y || "\u2014", ", shear from ", s.envelope.V || "\u2014",
      ". The profiles, fixity, depth of M", /*#__PURE__*/React.createElement("sub", null, "max"), " and the loads compared below are those of ", s.envelope.M, "."), /*#__PURE__*/React.createElement("table", {
      className: "w-full",
      style: {
        borderCollapse: "collapse"
      }
    }, /*#__PURE__*/React.createElement("tbody", {
      className: "font-mono-tech"
    }, [["Max moment", `${native}${fmt(s.Mmax, 1)} kip·ft`, s.zMmax != null ? `@ ${fmt(s.zMmax, 1)} ft` : ""], ["Max deflection", s.ymax != null ? `${fmt(s.ymax, 3)} in` : "—", ""], ["Max shear", s.Vmax != null ? `${fmt(s.Vmax, 1)} kip` : "—", ""], ["1st moment zero", s.fixity != null ? `${fmt(s.fixity, 1)} ft` : "—", "(≈ fixity)"]].map(([k, v, note], i) => /*#__PURE__*/React.createElement("tr", {
      key: i,
      style: {
        borderBottom: "1px solid #eef2f6"
      }
    }, /*#__PURE__*/React.createElement("td", {
      className: "py-0.5 pr-2 text-slate-500"
    }, k), /*#__PURE__*/React.createElement("td", {
      className: "py-0.5 pr-2 font-bold",
      style: {
        color: "#14304a"
      }
    }, v), /*#__PURE__*/React.createElement("td", {
      className: "py-0.5 text-slate-400"
    }, note))))), /*#__PURE__*/React.createElement("button", {
      onClick: applyLpileParse,
      className: "mt-2 w-full font-mono-tech text-[12px] font-bold py-2 rounded-sm text-white shadow-sm",
      style: {
        background: "var(--accent)"
      }
    }, "✓ Use ", fmt(s.Mmax, 1), " kip·ft as the design moment (Mmax)"), Math.abs((I.Mmax || 0) - s.Mmax) < 0.05 && /*#__PURE__*/React.createElement("p", {
      className: "text-[9.5px] mt-1 font-mono-tech",
      style: {
        color: "#2f7d4f"
      }
    }, "✓ Applied — Mmax is now ", fmt(s.Mmax, 1), " kip·ft, driving the flexure & combined checks."), lpileParse.records && lpileParse.records.length > 2 && /*#__PURE__*/React.createElement("div", { className: "mt-3" },
      /*#__PURE__*/React.createElement(LatGraphsLinks, { ids: ["lpile"], lead: "LPILE response profiles and the built-in solver vs LPILE comparison:" })), (lpileParse.warnings || []).length > 0 && /*#__PURE__*/React.createElement("ul", {
      className: "list-disc ml-4 mt-2 text-[9.5px]",
      style: {
        color: "#8a6d3b"
      }
    }, lpileParse.warnings.map((w, i) => /*#__PURE__*/React.createElement("li", {
      key: i
    }, w))), (() => {
      const rows = lpileReconcileRows();
      if (!rows.length) return null;
      const mismatches = rows.filter(r => !r.match).length;
      return /*#__PURE__*/React.createElement("div", {
        className: "mt-2 rounded-sm border p-2",
        style: {
          borderColor: mismatches ? "#b23b3b" : "#2f7d4f",
          background: mismatches ? "rgba(178,59,59,0.05)" : "rgba(47,125,79,0.05)"
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex items-center justify-between mb-1"
      }, /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] font-mono-tech uppercase tracking-wider",
        style: {
          color: "#14304a"
        }
      }, "Does the LPILE pile match this design?"), /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] font-mono-tech font-bold",
        style: {
          color: mismatches ? "#b23b3b" : "#2f7d4f"
        }
      }, mismatches ? `${mismatches} mismatch${mismatches > 1 ? "es" : ""}` : "✓ all match")), /*#__PURE__*/React.createElement("table", {
        className: "w-full text-[9.5px]",
        style: {
          borderCollapse: "collapse"
        }
      }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", {
        style: {
          color: "#94a3b8"
        }
      }, /*#__PURE__*/React.createElement("td", {
        className: "pr-2"
      }, "Property"), /*#__PURE__*/React.createElement("td", {
        className: "pr-2"
      }, "LPILE"), /*#__PURE__*/React.createElement("td", {
        className: "pr-2"
      }, "This app"), /*#__PURE__*/React.createElement("td", null))), /*#__PURE__*/React.createElement("tbody", {
        className: "font-mono-tech"
      }, rows.map((r, i) => /*#__PURE__*/React.createElement("tr", {
        key: i,
        style: {
          borderTop: "1px solid #eef2f6"
        }
      }, /*#__PURE__*/React.createElement("td", {
        className: "py-0.5 pr-2 text-slate-500"
      }, r.label), /*#__PURE__*/React.createElement("td", {
        className: "py-0.5 pr-2 font-bold",
        style: {
          color: "#14304a"
        }
      }, fmt(r.lp, r.unit === "psi" ? 0 : 3), " ", r.unit), /*#__PURE__*/React.createElement("td", {
        className: "py-0.5 pr-2",
        style: {
          color: r.match ? "#334155" : "#b23b3b"
        }
      }, r.app != null ? `${fmt(r.app, r.unit === "psi" ? 0 : 3)} ${r.unit}` : "—"), /*#__PURE__*/React.createElement("td", {
        className: "py-0.5 text-right"
      }, r.match ? /*#__PURE__*/React.createElement("span", {
        style: {
          color: "#2f7d4f"
        }
      }, "✓") : /*#__PURE__*/React.createElement("button", {
        onClick: () => syncLpileField(r),
        className: "px-1.5 py-0.5 rounded-sm text-[9px]",
        style: {
          background: "var(--blueprint2)",
          color: "#fff"
        }
      }, "use LPILE")))))), lpileParse.inputs && lpileParse.inputs.soilLayers && lpileParse.inputs.soilLayers.length > 0 && /*#__PURE__*/React.createElement("div", {
        className: "text-[9px] text-slate-500 mt-1.5 leading-snug"
      }, "LPILE soil: ", lpileParse.inputs.soilLayers.map((l, i) => `${l.typeRaw} ${fmt(l.top, 0)}–${fmt(l.bottom, 0)}ft`).join(" · ")), mismatches > 0 && /*#__PURE__*/React.createElement("button", {
        onClick: syncAllLpileFields,
        className: "mt-2 w-full font-mono-tech text-[10px] py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50"
      }, lpileParse.inputs && lpileParse.inputs.soilFull ? "⟲ Update app inputs to match LPILE run (incl. soil layers)" : "⟲ Update app inputs to match LPILE run (soil not changed)"),
      lpileParse.inputs && /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 mt-1 leading-snug", "data-pdls": "1" },   // PDLS
        lpileParse.inputs.soilFull ? "Soil rows it sets: " + lpileParse.inputs.soilFull.map(q => fmt(q.topDepth, 1) + " ft " + (q.type === "sand" ? "sand γ " + fmt(q.gamma, 0) + " φ " + fmt(q.phi, 0) + "° k " + fmt(q.k, 0) : q.type === "weakrock" ? "weak rock q_u " + fmt(q.qu, 2) + " ksi" : (q.type === "stiffclay" ? "stiff clay" : "soft clay") + " γ " + fmt(q.gamma, 0) + " s_u " + fmt(q.su, 0) + " ε50 " + q.eps50)).join(" · ")
            + ". They replace the present rows, also the N60 and S_u columns of the static resistance: enter those again."
            + (lpileParse.inputs.soilNotes && lpileParse.inputs.soilNotes.length ? " " + lpileParse.inputs.soilNotes.join(" ") : "")
          : lpileParse.inputs.soilLayers && lpileParse.inputs.soilLayers.length ? "The unit weights and strengths of the soil layers could not be read from this run, so the soil profile is not changed. Load the full LPILE output report again, or enter the layers by hand." : ""),
      /*#__PURE__*//*#__PURE__*/React.createElement("p", {
        className: "text-[9px] text-slate-400 mt-1 leading-snug"
      }, "The moment was computed for the LPILE pile above. If it doesn't match this design, the moment won't be valid — sync the inputs or re-run LPILE on the correct pile before using it."));
    })(), /*#__PURE__*/React.createElement("p", {
      className: "text-[9px] text-slate-400 mt-2 leading-snug"
    }, "The full moment / shear / deflection profile from LPILE is plotted on the Lateral graphs tab (LPILE comparison). Deflection, shear, and fixity are parsed too — tell me if you want any of those pushed into other fields."));
  })()))) : /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid md:grid-cols-[240px_1fr] gap-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-3 content-start"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-baseline justify-between gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight"
  }, "Lateral load P"), /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] font-mono-tech text-slate-400"
  }, "kip")), /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] text-slate-400 leading-tight mb-1"
  }, "= Plat (Loads panel)"), /*#__PURE__*/React.createElement("div", {
    className: "mt-1 w-full font-mono-tech text-[13px] px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-sm text-slate-600"
  }, fmt(I.Plat, 1))), /*#__PURE__*/React.createElement(GeoMirror, { label: "Free length e", val: I.solverFree, unit: "ft" }), /*#__PURE__*/React.createElement("div", { className: "col-span-2" },   // PDRL: the soil inputs below moved to the input rail (Lateral analysis)
    /*#__PURE__*/React.createElement(InputsUsed, { tab: "soil", setTab: setRailTab, panelTitle: "Lateral analysis",
      items: I.solverLayered ? [["soil", "layered profile, " + (Array.isArray(I.soilLayers) ? I.soilLayers.length : 0) + " layer" + ((Array.isArray(I.soilLayers) && I.soilLayers.length === 1) ? "" : "s"), ""]]
        : I.solverSoil === "cohesionless" ? [["soil", "sand", ""], ["n_h", fmt(I.solverNh, 0), "kip/ft\u00b3"]] : [["soil", "clay", ""], ["k_h", fmt(I.solverKh, 0), "kip/ft\u00b2"]] })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-baseline justify-between gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium leading-tight"
  }, "Analysis depth"), /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] font-mono-tech text-slate-400"
  }, "ft")), /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] text-slate-400 leading-tight mb-1"
  }, "auto (10·char. length, not below the toe)"), /*#__PURE__*/React.createElement("div", {
    className: "mt-1 w-full font-mono-tech text-[13px] px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-sm text-slate-600"
  }, fmt(analysisDepth, 0))), /*#__PURE__*/React.createElement("div", {
    className: "col-span-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] text-[var(--blueprint)] font-medium"
  }, "Head condition"), /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-500 ml-2" }, I.solverHead === "fixed" ? "" : "head moment M_h = " + fmt(I.pyMhead || 0, 1) + " kip\u00b7ft (active load case)"), /*#__PURE__*/React.createElement("div", {
    className: "mt-1 font-mono-tech text-[11px] px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-sm text-slate-600"
  }, I.solverHead === "fixed" ? "FIXED / capped" : "FREE / pinned",
     (I.solverHead !== "fixed" && (I.pyKrot || 0) > 0) ? "  \u00b7  K\u03b8 = " + fmt(I.pyKrot, 0) + " kip\u00b7in/rad" : ""), /*#__PURE__*/React.createElement("p", {
    className: "text-[9px] text-slate-400 mt-1 leading-snug"
  }, "\u21d0 Set on the Pile Geometry input panel. Free: the head rotates; the load case's head moment, and the spring K\u03b8 if entered, act on it. Fixed: the cap restrains the head rotation, and the head moment is a reaction.")), /*#__PURE__*/React.createElement("div", {
    className: "col-span-2 flex items-center justify-between rounded-sm border border-slate-200 px-2.5 py-2",
    style: {
      background: "rgba(20,48,74,0.03)"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "text-[11px] font-mono-tech text-[var(--blueprint)]"
  }, "Vary EI at casing tip"), /*#__PURE__*/React.createElement("p", {
    className: "text-[9px] text-slate-400 leading-snug"
  }, "cased EI above the tip (", fmt(casingTipBelowMudline, 1), " ft below grade), grout+bar EI below")), /*#__PURE__*/React.createElement("button", {
    onClick: () => set('solverVarEI', !I.solverVarEI),
    className: "px-2.5 py-1 rounded-sm border text-[11px] font-mono-tech " + (I.solverVarEI ? "bg-[var(--blueprint2)] text-white border-[var(--blueprint2)]" : "bg-white border-slate-300")
  }, I.solverVarEI ? "ON" : "OFF"))), /*#__PURE__*/React.createElement("div", {
    className: "bg-slate-50 rounded-sm p-3 border border-slate-200 text-[11px]"
  }, /*#__PURE__*/React.createElement(DerivLine, {
    label: "Flexural stiffness",
    tex: linEIprof ? `EI_{cased}=${fmt(linEIft, 0)},\\;EI_{uncased}=${fmt(EI_uncased_kipin2 / 144, 0)}\\text{ kip}\\!\\cdot\\!\\text{ft}^2` : `EI=${fmt(linEIft, 0)}\\text{ kip}\\!\\cdot\\!\\text{ft}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Governing equation",
    tex: linEIprof ? `\\big(EI(z)\\,y''\\big)''+k(z)\\,y=0` : `EI\\,y''''+k(z)\\,y=0,\\quad k=${I.solverLayered ? "k(z)\\;\\text{per layer}" : I.solverSoil === "cohesionless" ? (solved.datum > 0 ? `n_h(z-${fmt(solved.datum, 1)})` : "n_h\\,z") + "\\;(\\text{sand})" : "k_h\\;(\\text{clay})"}`
  }), linEIprof && /*#__PURE__*/React.createElement(DerivLine, {
    label: "EI transition",
    tex: `\\text{cased above }z=${fmt(casingTipBelowMudline, 1)}\\text{ ft (tip), grout+bar below}`
  }), I.solverLayered && /*#__PURE__*/React.createElement(DerivLine, {
    label: "Soil profile",
    tex: `\\text{${(activeLayers || []).length}\\ layers; }k(z)\\text{ looked up by depth, }${solved.datum > 0 ? `n_h\\,(z-${fmt(solved.datum, 1)})\\text{ from the scour line}` : "z\\text{ from grade}"}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: I.solverHead === "fixed" ? "At the pile head (fixed)" : "At the pile head (free)",
    tex: I.solverHead === "fixed" ? `\\theta_0=0,\\;V_0=P=${fmt(I.Plat, 1)}\\text{ kip}` : `V_0=P=${fmt(I.Plat, 1)}\\text{ kip},\\;M_h=${fmt(solved.Mhead, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}${(I.pyKrot || 0) > 0 ? "\\;(\\text{applied moment less }K_\\theta\\theta_0)" : ""}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: I.solverHead === "fixed" ? "Head moment (reaction)" : "Moment at grade",
    tex: I.solverHead === "fixed" ? `M_{head}=${fmt(solved.Mhead, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}` : `M_0=M_h+P\\,e=${fmt(solved.Mhead, 1)}+${fmt(I.Plat, 1)}(${fmt(I.solverFree, 1)})=${fmt(solved.Mgrade, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Governing max moment",
    tex: `M_{max}=${fmt(solved.Mmax_signed, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}\\;@\\;z=${fmt(Math.abs(solved.zMmax), 1)}\\text{ ft }${solved.zMmax < -0.05 ? "(\\text{above grade})" : "(\\text{below grade})"}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Depth to fixity",
    tex: `L_f=${fmt(solved.depthFixity, 1)}\\text{ ft}\\;(\\text{1st moment zero below }M_{max})`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Moment-decay depth",
    tex: `z_{M\\to0}=${fmt(solved.zMomentDecay, 1)}\\text{ ft}\\;(|M|\\leq ${fmt(solved.decayFrac * 100, 0)}\\%\\,M_{max})`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Head deflection",
    tex: `y_0=${fmt(solved.headDefl_in, 2)}\\text{ in}`
  }), (() => {
    const ce = r.casingExt;
    if (!ce.checked) return null;
    const ok = ce.pass;
    return /*#__PURE__*/React.createElement("div", {
      className: "mt-3 rounded-sm border p-2.5",
      style: {
        borderColor: ok ? "#2f7d4f" : "#b23b3b",
        background: ok ? "rgba(47,125,79,0.06)" : "rgba(178,59,59,0.06)"
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center justify-between mb-1"
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-[10px] font-mono-tech uppercase tracking-wider",
      style: {
        color: "#14304a"
      }
    }, "Casing extends past active moment zone"), /*#__PURE__*/React.createElement("span", {
      className: "text-[11px] font-mono-tech font-bold",
      style: {
        color: ok ? "#2f7d4f" : "#b23b3b"
      }
    }, ok ? "✓ OK" : "✗ CHECK")), /*#__PURE__*/React.createElement("div", {
      className: "text-[10px] leading-snug",
      style: {
        color: "#334155"
      }
    }, "Casing tip ", fmt(ce.tipBelowGrade, 1), " ft below grade ", ok ? "≥" : "<", " moment-decay depth ", fmt(ce.zDecay, 1), " ft (where |M| falls to 5% of M", /*#__PURE__*/React.createElement("sub", null, "max"), "). Moment at the tip ≈ ", fmt(ce.Mtip, 1), " kip·ft (", fmt((ce.MtipFrac || 0) * 100, 0), "% of M", /*#__PURE__*/React.createElement("sub", null, "max"), ")."), !ok && /*#__PURE__*/React.createElement("div", {
      className: "text-[10px] leading-snug mt-1",
      style: {
        color: "#b23b3b"
      }
    }, "The casing tip is within the zone of significant moment — the uncased grout+bar section below the tip would carry ", fmt((ce.MtipFrac || 0) * 100, 0), "% of M", /*#__PURE__*/React.createElement("sub", null, "max"), ", which it has little capacity for. Extend the cased length (increase L", /*#__PURE__*/React.createElement("sub", null, "cased"), " in Module 03) so the tip reaches at least ", fmt(ce.zDecay, 1), " ft below grade."));
  })(), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      set('Mmax', parseFloat(solved.Mmax_kft.toFixed(1)));
      set('lateralSource', 'input');
    },
    className: "mt-2 w-full font-mono-tech text-[11px] py-1.5 rounded-sm text-white",
    style: {
      background: "var(--accent)"
    }
  }, "Keep ", fmt(solved.Mmax_kft, 1), " kip·ft as a typed Mmax"), solved.Mmax_signed < 0 && Math.abs(solved.zMmax) > 0.05 && /*#__PURE__*/React.createElement("p", {
    className: "text-[9.5px] mt-2 leading-snug",
    style: {
      color: "var(--accent)"
    }
  }, "Note: the governing moment is a below-grade reversal (negative), induced by the shear as the soil resists. With a small stickup the applied head moment P·e partially offsets it, so |Mmax| can decrease as stickup grows before increasing again — this is expected, not an error."), /*#__PURE__*/React.createElement("div", {
    className: "text-[9.5px] text-slate-400 mt-2 leading-snug pdNL"
  }, pdNL("M_max above goes into the checks.", [["Not in it:", "the axial load (P-Δ), soil yielding" + (I.groupEnable ? " and the group p-multipliers (solved as a single pile)." : ".")], ["Fixity", "= first zero crossing of the moment below the maximum moment."], ["Model depth:", "10 characteristic lengths, not below the pile toe."]], { act: ["For preliminary sizing: use the p-y analysis or LPILE for the final design."] })))), /*#__PURE__*/React.createElement("div", {
    className: "bg-white rounded-sm p-3 border border-slate-200"
  }, /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mb-2" }, "The deflection and moment diagrams of this linear solution", lpileParse && lpileParse.ok && lpileParse.records && lpileParse.records.length > 2 ? " (with the imported LPILE profiles overlaid and compared)" : "", " are on the ", /*#__PURE__*/React.createElement("b", null, "Lateral graphs"), " output tab."),
  /*#__PURE__*/React.createElement(LatGraphsLinks, { ids: ["dmv", "py"].concat(lpileParse && lpileParse.ok && lpileParse.records && lpileParse.records.length > 2 ? ["lpile"] : []) })))),
  (I.pileType !== "iab") && React.createElement(LatGraphsCard, { I: I, set: set, pyRes: pyRes, solved: solved, activeLayers: activeLayers, pyDepths: pyDepths, setPyDepths: setPyDepths, r: r, actType: (cases[activeIdx] || {}).type, setRailTab: setRailTab,
    caseRes: caseRes, runAllCases: runAllCases, pmCurve: pmCurve, lpileParse: lpileParse }),
  (I.pileType === "micropile") && React.createElement(GfxCard, { order: 29, otab: "struct", badge: "S-1", title: "Pile cross-sections (to scale)",
    sub: "cased and uncased (bond-zone) sections with the properties the checks use" },
    React.createElement(PileSectionsFig, { I: I, r: r, pyRes: pyRes, ei: { EI: EI, EI_uncased_kipin2: EI_uncased_kipin2 } })),
  /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "03",
    title: "Structural Axial Resistance",
    code: "AASHTO 10.9.3.10.2 · cased & uncased",
    status: r.axial.cased_pass && r.axial.ucased_pass,
    open: open[3],
    onToggle: () => toggle(3)
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid lg:grid-cols-2 gap-6"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider"
  }, "Cased length (casing + grout + bar)"), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Corroded casing area",
    tex: `A_{cas}=\\tfrac{\\pi}{4}(OD_r^2-ID^2)=\\tfrac{\\pi}{4}(${fmt(r.axial.OD_r, 3)}^2-${fmt(r.axial.ID, 3)}^2)=${fmt(r.axial.Acas, 2)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Grout core area",
    tex: `A_{g}=\\tfrac{\\pi}{4}ID^2-A_b=\\tfrac{\\pi}{4}(${fmt(r.axial.ID, 3)})^2-${fmt(r.axial.Ab, 2)}=${fmt(r.axial.Ag_cas, 1)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Yield strength (min)",
    tex: `f_y=\\min(f_{yc},f_{yb},0.003E)=\\min(${fmt(I.fyc, 0)},${fmt(I.fyb, 0)},${fmt(r.axial.fy003, 0)})=${fmt(r.axial.fy, 0)}\\text{ ksi (cased, Eq. 10.9.3.10.2a-2)}`   // PDA-D9
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal (Eq 10.9.3.10.2a-2)",
    tex: `R_n=0.85\\big(0.85f'_cA_g+f_y(A_b{+}A_{cas})\\big)=0.85\\big(0.85(${fmt(r.axial.fcGrout, 2)})(${fmt(r.axial.Ag_cas, 1)})+${fmt(r.axial.fy, 0)}(${fmt(r.axial.Ab, 2)}{+}${fmt(r.axial.Acas, 2)})\\big)=${fmt(r.axial.Rn_cased, 1)}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.axial.cased_pass,
    tex: `\\phi_{cc}R_n=${fmt((r.phiUsed || I).phiCC, 2)}(${fmt(r.axial.Rn_cased, 1)})=${fmt(r.axial.phiRn_cased, 1)}\\text{ kip}${r.axial.cased_pass ? ' \\geq ' : ' < '}STL=${fmt(I.STL, 0)}`
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider"
  }, "Uncased length (grout + bar)"), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Grout area (full hole)",
    tex: `A_{g}=\\tfrac{\\pi}{4}d_h^2-A_b=\\tfrac{\\pi}{4}(${fmt(r.geo.dh, 3)})^2-${fmt(r.axial.Ab, 2)}=${fmt(r.axial.Ag_ucas, 1)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal (Eq 10.9.3.10.2b-2)",
    tex: `R_n=0.85\\big(0.85f'_cA_g+f_yA_b\\big)=0.85\\big(0.85(${fmt(r.axial.fcGrout, 2)})(${fmt(r.axial.Ag_ucas, 1)})+${fmt(r.axial.fyU, 0)}(${fmt(r.axial.Ab, 2)})\\big)=${fmt(r.axial.Rn_ucased, 1)},\\ f_y=\\min(f_{yb},0.003E)=${fmt(r.axial.fyU, 0)}\\text{ ksi (Eq. 10.9.3.10.2b-2)}`   // PDA-D9
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.axial.ucased_pass,
    tex: `\\phi_{cu}R_n=${fmt((r.phiUsed || I).phiCU, 2)}(${fmt(r.axial.Rn_ucased, 1)})=${fmt(r.axial.phiRn_ucased, 1)}\\text{ kip}${r.axial.ucased_pass ? ' \\geq ' : ' < '}P_u=STL-P_t=${fmt(I.STL, 0)}-${fmt(r.axial.Pt_c, 1)}=${fmt(r.axial.Pu_unc, 1)}`,   // PDA-D8
    note: "P_t = \u03c6 \u03c0 d_b \u03b1_b L_p = " + fmt((r.phiUsed || I).phiGeo, 2) + " \u00d7 \u03c0 \u00d7 " + fmt(r.geo.dh / 12, 3) + " ft \u00d7 " + fmt(r.geo.beta_ksf, 2) + " ksf \u00d7 " + fmt(r.geo.Lp_eff, 2) + " ft = " + fmt(r.axial.Pt_c, 2) + " kip, load transferred to the ground over the plunge length (AASHTO LRFD 10th Ed. Eqs. 10.9.3.10.4-1, -2)"
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-[10px] text-slate-400 mt-2"
  }, "Uncased typically governs (no casing contribution).")),
  // F50 (O1): display only -- the outer 0.85 and f_y = min(f_yc, f_yb) are kept (conservative)
  /*#__PURE__*/React.createElement("p", { className: "lg:col-span-2 text-[10px] leading-snug", style: { color: "#7a4d15" } },
    "Outer 0.85 factor: AASHTO Eqs. 10.9.3.10.2a-2 / 10.9.3.10.2b-2. f", /*#__PURE__*/React.createElement("sub", null, "y"), " = min(f", /*#__PURE__*/React.createElement("sub", null, "yb"), ", f", /*#__PURE__*/React.createElement("sub", null, "yc"), ", 0.003E) cased, min(f", /*#__PURE__*/React.createElement("sub", null, "yb"), ", 0.003E) uncased (the uncased section has no casing).")), /*#__PURE__*/React.createElement("div", {
    className: "mt-4 p-3 rounded-sm border",
    style: {
      borderColor: r.axial.plunge_ok ? "#cbd5e1" : "#f3c0c0",
      background: r.axial.plunge_ok ? "rgba(20,48,74,0.03)" : "rgba(178,59,59,0.05)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider"
  }, "Section transition & plunge transfer"), /*#__PURE__*/React.createElement("div", {
    className: "text-[11px] text-slate-600 leading-relaxed pdNL"
  }, pdNL(null, [["Cased section", "(casing + grout + bar): applies from the head to the casing tip at ", fmt(r.geo.casingTip, 0), " ft."], ["Uncased section", "(grout + bar): below the tip it governs over the remaining ", fmt(r.axial.L_uncasedBond, 0), " ft of bond."], ["Plunge:", "load transfers across the ", fmt(r.axial.L_plunge, 0), " ft plunge overlap, where the casing is bonded into the top of the bond zone."]], { act: ["Confirm the plunge develops the casing's load into the bar + grout per FHWA guidance."] })), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.axial.plunge_ok,
    tex: `L_{plunge}=${fmt(r.axial.L_plunge, 1)}\\text{ ft}${r.axial.plunge_ok ? ' \\geq ' : ' < '}L_{plunge,min}\\approx${fmt(r.axial.plungeMin_dev, 1)}\\text{ ft}`,
    note: "Detailing rule (tool, not AASHTO): plunge \u2265 max(40\u00b7d_b, 3 ft). The AASHTO 10.9.3.10.5 bond and bar-development checks over the plunge are in Module G."
  }))),
  /*#__PURE__*/React.createElement("div", { className: "mt-4 p-3 rounded-sm border border-slate-200", style: { background: "rgba(20,48,74,0.03)" } },
    /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider" }, "Structural tensile resistance"),
    /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-slate-500 leading-snug mb-2" }, "Factored tensile capacity of the steel section (central bar + permanent corroded casing), reported whether or not an uplift demand exists. The geotechnical uplift check and comparison against a factored tension demand are in ", /*#__PURE__*/React.createElement("b", null, "Module 09 (Tension / Uplift)"), "."),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Cased length (Eq. 10.9.3.10.3a-2)", tex: `T_{n,c}=f_y(A_b+A_{ct}),\\ f_y=${r.axial.casJointEff > 0 ? `\\min(f_{yb},f_{yc})` : `f_{yb}\\ (A_{ct}=0)`}=${fmt(r.axial.fyT_cas, 0)};\\ T_{n,c}=${fmt(r.axial.fyT_cas, 0)}(${fmt(r.axial.Ab, 2)}+${fmt(r.axial.casJointEff * 100, 0)}\\%\\times${fmt(r.axial.Acas, 2)})=${fmt(r.axial.Tn_cased, 1)}\\text{ kip}` }),   // PDA-D3
    /*#__PURE__*/React.createElement(DerivLine, { label: "Uncased length (Eq. 10.9.3.10.3b-2)", tex: `T_{n,u}=f_{yb}A_b=${fmt(I.fyb, 0)}(${fmt(r.axial.Ab, 2)})=${fmt(r.axial.Tn_uncased, 1)}\\text{ kip}` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Nominal steel tension (governing segment)", tex: `T_n=\\min(T_{n,c},T_{n,u})=\\min(${fmt(r.axial.Tn_cased, 1)},${fmt(r.axial.Tn_uncased, 1)})=${fmt(r.axial.Tn_steel, 1)}\\text{ kip}` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Factored tensile resistance", tex: `\\phi_t T_n=${fmt(r.axial.phiT_ax, 2)}(${fmt(r.axial.Tn_steel, 1)})=\\mathbf{${fmt(r.axial.phiTn_steel, 1)}\\text{ kip}}` }),
    /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug" }, "φt = φTC = φTU, AASHTO LRFD 10th Ed. Table 10.5.5.2.5-2 (see Resistance Factors). Casing tension across threaded joints may be governed by the net section at the joint — confirm the joint capacity for uplift-controlled designs.")),
  /*#__PURE__*/React.createElement("div", { className: "mt-3 p-2.5 rounded-sm border text-[10px] leading-snug pdNL",
    style: (I.solverFree > 0 || r.buckling.enable) ? { borderColor: "#c9622e", background: "rgba(201,98,46,0.08)", color: "#7a4515" } : { borderColor: "#cbd5e1", background: "rgba(148,163,184,0.06)", color: "#475569" } },
    pdNL("Note — compression resistance above excludes buckling.", (I.solverFree > 0 || r.buckling.enable)
      ? [["This design", "has ", /*#__PURE__*/React.createElement("b", { key: "b" }, I.solverFree > 0 ? "an unsupported length (stickup " + fmt(I.solverFree, 1) + " ft)" : "the buckling check enabled"), " — the axial capacity here (φ", /*#__PURE__*/React.createElement("sub", { key: "s" }, "cc"), "R", /*#__PURE__*/React.createElement("sub", { key: "s2" }, "n"), ") is a pure squash/crushing capacity and does NOT include column buckling."],
         ["See", /*#__PURE__*/React.createElement("b", { key: "d" }, "Module 10 (Buckling — Unsupported Length)"), " for the governing buckling check, which may control below this value."]]
      : [["Braced:", "the section is treated as continuously braced by competent soil, so column buckling does not govern and this squash capacity applies."], ["Unsupported length:", "if a stickup, scour zone, or soft/liquefiable layer is present, enable Module 10 to check buckling over the unsupported length."]]))), /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "04",
    title: "Casing Flexure at Joints",
    code: "AASHTO 6.12.2.2.3, 6.12.1.2.3c · round HSS",
    status: r.flex.pass && (!r.casShear || r.casShear.pass),
    open: open[4],
    onToggle: () => toggle(4)
  }, /*#__PURE__*/React.createElement(DerivLine, {
    label: "Inner dia at joint",
    tex: `ID_j=OD_r-t_r=${fmt(r.flex.OD_r, 3)}-${fmt(r.flex.tc_r, 3)}=${fmt(r.flex.IDj, 3)}\\text{ in}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Section modulus",
    tex: `S=\\tfrac{\\pi(OD_r^4-ID_j^4)}{32\\,OD_r}=\\tfrac{\\pi(${fmt(r.flex.OD_r, 3)}^4-${fmt(r.flex.IDj, 3)}^4)}{32(${fmt(r.flex.OD_r, 3)})}=${fmt(r.flex.Sj, 2)}\\text{ in}^3`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Plastic modulus",
    tex: `Z=\\tfrac{OD_r^3-ID_j^3}{6}=\\tfrac{${fmt(r.flex.OD_r, 3)}^3-${fmt(r.flex.IDj, 3)}^3}{6}=${fmt(r.flex.Zj, 2)}\\text{ in}^3`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Slenderness D/t",
    tex: `\\tfrac{OD_r}{t_r/2}=\\tfrac{${fmt(r.flex.OD_r, 3)}}{${fmt(r.flex.tc_r, 3)}/2}=${fmt(r.flex.Dt_ref, 1)}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Compact limit",
    tex: `0.07E/f_{yc}=0.07(${fmt(I.E, 0)})/${fmt(r.flex.fyc, 0)}=${fmt(r.flex.lim_pl, 1)}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Noncompact limit",
    tex: `0.31E/f_{yc}=0.31(${fmt(I.E, 0)})/${fmt(r.flex.fyc, 0)}=${fmt(r.flex.lim_31, 1)}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Yielding moment",
    tex: `M_{n,Y}=f_{yc}Z/12=${fmt(r.flex.fyc, 0)}(${fmt(r.flex.Zj, 2)})/12=${fmt(r.flex.Mn_j1, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Local-buckling moment",
    tex: `M_{n,LB}=\\big(\\tfrac{0.021E}{D/t}+f_{yc}\\big)S/12=${fmt(r.flex.Mn_j2, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Slender limit",
    tex: `0.45E/f_{yc}=0.45(${fmt(I.E, 0)})/${fmt(r.flex.fyc, 0)}=${fmt(r.flex.lim_Y, 1)}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Slender moment",
    tex: `M_{n,S}=F_{cr}S/12,\\ F_{cr}=\\tfrac{0.33E}{D/t}=${fmt(r.flex.Fcr_j3, 1)}\\text{ ksi}\\Rightarrow M_{n,S}=${fmt(r.flex.Mn_j3, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), r.flex.flexNotPermitted && /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] my-1 px-2 py-1 rounded-sm",
    style: { background: "rgba(178,59,59,0.08)", color: "#8a2a2a", border: "1px solid rgba(178,59,59,0.3)" }
  }, "\u26a0 ", r.flex.flexMsg), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Governing mode",
    tex: `\\text{${r.flex.flexMode || '—'}}\\Rightarrow M_n=${fmt(r.flex.Mn_j, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.flex.pass,
    tex: r.lateralNoConv ? PY_NC_TEX : `\\phi_f M_n=${fmt(r.flex.phi_f, 2)}(${fmt(r.flex.Mn_j, 1)})=${fmt(r.flex.phiMn, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}${r.flex.pass ? ' \\geq ' : ' < '}M_{max}=${fmt(r.flex.Mmax, 1)}`
  }), React.createElement(PdCasShearBlock, { r }), React.createElement(PdWorkedIn, { I: I, items: [{ mod: "02", txt: "M_max, V_u", title: "Lateral Analysis \u2014 Maximum Moment" }] }))), /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "05",
    title: "Combined Loading — Casing Only (non-composite)",
    gfx: !!pdPmPoint(I, r, pcr),
    code: "AASHTO 6.9.2.2.1",
    status: r.comb.pass,
    open: open[5],
    onToggle: () => toggle(5)
  }, /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(DerivLine, {
    label: "Moment of inertia, casing",
    tex: `I=\\tfrac{\\pi}{64}(OD_r^4-ID^4)=\\tfrac{\\pi}{64}(${fmt(r.comb.OD_r, 3)}^4-${fmt(r.comb.ID, 3)}^4)=${fmt(r.comb.Icas, 1)}\\text{ in}^4`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Cross-sectional area, casing",
    tex: `A=\\tfrac{\\pi}{4}(OD_r^2-ID^2)=\\tfrac{\\pi}{4}(${fmt(r.comb.OD_r, 3)}^2-${fmt(r.comb.ID, 3)}^2)=${fmt(r.comb.Acas, 2)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Radius of gyration",
    tex: `r=\\sqrt{I/A}=\\sqrt{${fmt(r.comb.Icas, 1)}/${fmt(r.comb.Acas, 2)}}=${fmt(r.comb.rg, 3)}\\text{ in}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Slenderness ratio",
    tex: `\\tfrac{KL_c}{r}=\\tfrac{${fmt(r.comb.K, 1)}\\times${fmt(r.comb.Lc, 1)}\\times12}{${fmt(r.comb.rg, 3)}}=${fmt(r.comb.slender, 1)}\\;${r.comb.slender_ok ? '<120' : '\\geq120!'}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Elastic (Euler) buckling",
    tex: `P_e=\\tfrac{\\pi^2E}{(KL_c/r)^2}A=\\tfrac{\\pi^2(${fmt(I.E, 0)})}{${fmt(r.comb.slender, 1)}^2}(${fmt(r.comb.Acas, 2)})=${fmt(r.comb.Pe, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Squash load",
    tex: `P_o=f_{yc}A=${fmt(I.fyc, 0)}\\times${fmt(r.comb.Acas, 2)}=${fmt(r.comb.Po, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Slenderness ratio Po/Pe",
    tex: `P_o/P_e=${fmt(r.comb.ratio, 3)}\\;${r.comb.ratio <= 2.25 ? '\\leq 2.25' : '>2.25'}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal compressive",
    tex: `P_n=${r.comb.ratio <= 2.25 ? `0.658^{P_o/P_e}P_o` : `0.877P_e`}=${fmt(r.comb.Pn_col, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: r.comb.phi_c < 0.90 ? "Factored axial resistance (\u03c6c conservative; 6.5.4.2: 0.90 composite / 0.95 steel)" : "Factored axial resistance",
    tex: `P_{r,L_c}=\\phi_c P_n=${fmt(r.comb.phi_c, 2)}(${fmt(r.comb.Pn_col, 1)})=${fmt(r.comb.Pr_Lc != null ? r.comb.Pr_Lc : r.comb.Pr_col, 1)}\\text{ kip}`
  }), r.comb.prM10 != null && /*#__PURE__*/React.createElement(DerivLine, {   // PDA-H1
    label: "Column over the unsupported length (Module 10, " + r.comb.m10.src + "; 10.9.3.10.2, 10.7.3.13.4)",
    tex: `L=L_u+L_f=${fmt(r.comb.Lu, 1)}+${fmt(r.comb.m10.Lf, 1)}\\text{ ft},\\;KL/r=${fmt(r.comb.m10.slender, 1)},\\;P_{r,10}=\\phi_c P_n=${fmt(r.comb.m10.phi_c, 2)}(${fmt(r.comb.m10.Pn, 1)})=${fmt(r.comb.prM10, 1)}\\text{ kip}`
  }), r.comb.prM10 != null && /*#__PURE__*/React.createElement(DerivLine, {
    label: "Governing factored axial resistance",
    tex: `P_r=\\min(P_{r,L_c},P_{r,10})=\\min(${fmt(r.comb.Pr_Lc, 1)},${fmt(r.comb.prM10, 1)})=${fmt(r.comb.Pr_col, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-500 my-1 px-2 py-1 rounded-sm", style: { background: "rgba(20,48,74,0.04)" } }, "Column length: P_r,L_c is the casing column over L_c, the tool's length for a casing supported by soil (not an input). ", r.comb.prM10 != null ? "With an unsupported length (stickup, design scour or the added length) the column over L_u + L_f (Module 10) is also computed, and the smaller P_r governs (AASHTO LRFD 10th Ed. Art. 10.9.3.10.2, 10.7.3.13.4)." : "With no unsupported length, P_r = P_r,L_c."), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Factored flexural resistance",
    tex: `M_r=\\phi_f M_n=${fmt((r.phiUsed || I).phiF, 2)}(${fmt(r.comb.Mn_comb, 1)})=${fmt(r.comb.Mr_comb, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Axial ratio",
    tex: `\\tfrac{P_u}{P_r}=\\tfrac{${fmt(r.comb.Pu, 0)}}{${fmt(r.comb.Pr_col, 1)}}=${fmt(r.comb.PuPr, 3)}\\;${r.comb.PuPr >= 0.2 ? '\\geq 0.2' : '<0.2'}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Moment ratio",
    tex: `\\tfrac{M_u}{M_r}=\\tfrac{${fmt(r.comb.Mu, 1)}}{${fmt(r.comb.Mr_comb, 1)}}=${fmt(r.comb.MuMr, 3)}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] text-slate-500 my-1 px-2 py-1 rounded-sm",
    style: {
      background: "rgba(20,48,74,0.04)"
    }
  }, "Casing flexure mode: ", /*#__PURE__*/React.createElement("b", null, r.comb.flexMode || '—'), " → ", r.comb.isCompact ? "compact section; the Pu/Pr-dependent equations 6.9.2.2.1-1/-2 apply." : "section is not compact for flexure, so the additive Eq. 6.9.2.2.1-3 (valid for all members) governs."), /*#__PURE__*/React.createElement(DerivLine, {
    label: `Interaction (Eq ${r.comb.eqUsed})`,
    tex: `${r.comb.eqUsed === "6.9.2.2.1-3" ? '\\tfrac{P_u}{P_r}+\\tfrac{M_u}{M_r}' : r.comb.eqUsed === "6.9.2.2.1-2" ? '\\tfrac{P_u}{P_r}+\\tfrac{8}{9}\\tfrac{M_u}{M_r}' : '\\tfrac{P_u}{2P_r}+\\tfrac{M_u}{M_r}'}=${fmt(r.comb.interaction, 3)}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.comb.pass,
    tex: r.lateralNoConv ? PY_NC_TEX : `D/C=${fmt(r.comb.interaction, 3)}\\;${r.comb.pass ? '\\leq' : '>'}\\;1.0`
  }), React.createElement(PdWorkedIn, { I: I, items: [{ mod: "02", txt: "M_u", title: "Lateral Analysis \u2014 Maximum Moment" }, { mod: "04", txt: "M_n", title: "Casing Flexure at Joints" }, ...(r.comb.prM10 != null ? [{ mod: "10", txt: "P_r,10", title: "Buckling \u2014 unsupported length" }] : [])] }))), /*#__PURE__*/React.createElement("div", null,
  /*#__PURE__*/React.createElement(PdPmBlock, { I: I, r: r, pcr: pcr, caseRes: caseRes }),   // PDPM
  /*#__PURE__*/React.createElement("div", { className: "mt-2 rounded-sm border border-slate-200 bg-white p-2" },
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "The demand point"),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Axial coordinate (y)", tex: r.comb.prGov === "m10" ? `\\tfrac{P_u}{P_r}=\\tfrac{${fmt(r.comb.Pu, 1)}}{${fmt(r.comb.Pr_col, 1)}}=${fmt(r.comb.PuPr, 3)}` : `\\tfrac{P_u}{\\phi_c P_n}=\\tfrac{${fmt(r.comb.Pu, 1)}}{${fmt(r.comb.phi_c, 2)}\\times${fmt(r.comb.Pn_col, 1)}}=\\tfrac{${fmt(r.comb.Pu, 1)}}{${fmt(r.comb.Pr_col, 1)}}=${fmt(r.comb.PuPr, 3)}` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Moment coordinate (x)", tex: `\\tfrac{M_u}{\\phi_f M_n}=\\tfrac{${fmt(r.comb.Mu, 1)}}{${fmt((r.phiUsed || I).phiF, 2)}\\times${fmt(r.comb.Mn_comb, 1)}}=\\tfrac{${fmt(r.comb.Mu, 1)}}{${fmt(r.comb.Mr_comb, 1)}}=${fmt(r.comb.MuMr, 3)}` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: `Interaction value (Eq ${r.comb.eqUsed})`, tex: `${r.comb.eqUsed === "6.9.2.2.1-3" ? '\\tfrac{P_u}{P_r}+\\tfrac{M_u}{M_r}' : r.comb.eqUsed === "6.9.2.2.1-2" ? '\\tfrac{P_u}{P_r}+\\tfrac{8}{9}\\tfrac{M_u}{M_r}' : '\\tfrac{P_u}{2P_r}+\\tfrac{M_u}{M_r}'}=${r.comb.eqUsed === "6.9.2.2.1-1" ? `\\tfrac{${fmt(r.comb.PuPr,3)}}{2}+${fmt(r.comb.MuMr,3)}` : r.comb.eqUsed === "6.9.2.2.1-2" ? `${fmt(r.comb.PuPr,3)}+\\tfrac{8}{9}(${fmt(r.comb.MuMr,3)})` : `${fmt(r.comb.PuPr,3)}+${fmt(r.comb.MuMr,3)}`}=${fmt(r.comb.interaction, 3)}` }),
    /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug" }, "The interaction value is the demand-to-capacity ratio: ≤ 1.0 means the point lies within the envelope. ", r.lateralNoConv ? "The lateral p-y solve did not converge, so there is no valid moment demand: the point uses the linear-Winkler fallback moment and the check is NG." : ["Here D/C = ", fmt(r.comb.interaction, 3), ", so the point is ", r.comb.pass ? "inside (OK)." : "outside (over capacity)."]))))), /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "05b",
    title: "Combined Loading — CFST Composite (alt.)",
    gfx: !!r.cfst.enable,
    code: "AASHTO 6.9.6 + C6.12.2.3.3",
    status: !r.cfst.enable ? undefined : r.cfst.pass,
    open: open[55],
    onToggle: () => toggle(55)
  }, /*#__PURE__*/React.createElement("div", {
    className: "mb-3"
  }, /*#__PURE__*/React.createElement(Toggle, {
    label: "Evaluate as Concrete-Filled Steel Tube (composite)",
    sub: "treats casing + grout core compositely per AASHTO 10th Ed. Art. 6.9.6 — less conservative than the casing-only check above, but only valid if the section passes the 6.9.6.2 limits",
    on: I.cfstEnable,
    onChange: v => set('cfstEnable', v)
  })), !r.cfst.enable ? /*#__PURE__*/React.createElement("div", {
    className: "text-[12px] text-slate-500 max-w-3xl pdNL"
  }, pdNL("Disabled.", [["When enabled,", "the micropile is checked as a composite CFST: composite axial resistance and stiffness (EI", /*#__PURE__*/React.createElement("sub", null, "eff"), "), buckling on the composite section, and a full plastic-stress material-based P-M interaction curve reduced to the nominal stability-based curve (points A'-A''-D-B)."], ["Capacity:", "this typically yields more capacity than the casing-only method, but is gated behind the Art. 6.9.6.2 applicability limits — if the section fails those, the composite results are not usable and the casing-only check above governs."]])) : /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rounded-sm p-3 border " + (r.cfst.qualifies ? "border-green-200 bg-green-50/40" : "border-red-200 bg-red-50/40")
  }, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] uppercase tracking-wider mb-2",
    style: {
      color: r.cfst.qualifies ? "var(--ok)" : "var(--no)"
    }
  }, "Art. 6.9.6.2 Limitations ", r.cfst.qualifies ? "— section qualifies as CFST" : "— SECTION DOES NOT QUALIFY"), /*#__PURE__*/React.createElement("div", {
    className: "grid md:grid-cols-2 gap-x-6"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.cfst.Dt_ok,
    tex: `D/t=${fmt(r.cfst.Dt_act, 1)}${r.cfst.Dt_ok ? ' \\leq ' : ' > '}0.15\\tfrac{E}{F_y}=${fmt(r.cfst.Dt_lim, 1)}`
  }), /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.cfst.fc_ok,
    tex: `f'_c=${fmt(r.cfst.fcGrout, 1)}\\text{ ksi}${r.cfst.fc_ok ? ' \\geq ' : ' < '}\\max(3,0.075F_y)=${fmt(r.cfst.fc_min, 1)}`
  })), !r.cfst.qualifies && /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] text-[var(--no)] mt-2"
  }, "Composite CFST results below are shown for reference only and must not be used — revise the section (raise f'c or lower casing grade / increase wall) or use the casing-only check above.")), /*#__PURE__*/React.createElement("div", {
    className: "space-y-4"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider"
  }, "Composite section & axial (6.9.6.3.2)"), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Casing area",
    tex: `A_{st}=\\tfrac{\\pi}{4}(D^2-(D-2t)^2)=\\tfrac{\\pi}{4}(${fmt(r.cfst.D_c, 3)}^2-${fmt(r.cfst.Di, 3)}^2)=${fmt(r.cfst.Ast_c, 2)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Net core area",
    tex: `A_c=\\tfrac{\\pi}{4}(D-2t)^2-A_{sb}=\\tfrac{\\pi}{4}(${fmt(r.cfst.Di, 3)})^2-${fmt(r.cfst.Asb_c, 2)}=${fmt(r.cfst.Ac_c, 2)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Concrete modulus",
    tex: `E_c=${fmt(r.cfst.Ec, 0)}\\text{ ksi}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Plastic axial (Eq 6.9.6.3.2-4)",
    tex: `P_o=0.95f'_cA_c+F_{yst}A_{st}+F_{yb}A_{sb}=0.95(${fmt(r.cfst.fcGrout, 2)})(${fmt(r.cfst.Ac_c, 1)})+${fmt(I.fyc, 0)}(${fmt(r.cfst.Ast_c, 1)})+${fmt(I.fyb, 0)}(${fmt(r.cfst.Asb_c, 2)})=${fmt(r.cfst.Po_cfst, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Stiffness factor (Eq -7)",
    tex: `C'=0.15+\\tfrac{P}{P_o}+\\tfrac{A_{st}+A_{sb}}{A_{st}+A_{sb}+A_c}=0.15+\\tfrac{${fmt(r.cfst.Pdl, 0)}}{${fmt(r.cfst.Po_cfst, 0)}}+\\tfrac{${fmt(r.cfst.Ast_c + r.cfst.Asb_c, 1)}}{${fmt(r.cfst.Ast_c + r.cfst.Asb_c + r.cfst.Ac_c, 1)}}=${fmt(r.cfst.Cp_raw, 3)}\\le 0.9\\Rightarrow C'=${fmt(r.cfst.Cp, 3)}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Moments of inertia",
    tex: `I_{st}=${fmt(r.cfst.Ist_c, 1)},\\;I_{si}=${fmt(r.cfst.Isi_c, 2)},\\;I_c=${fmt(r.cfst.Ic_c, 1)}\\text{ in}^4`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Effective stiffness (Eq -6)",
    tex: `EI_{eff}=E I_{st}+E I_{si}+C'E_cI_c=${fmt(r.cfst.EIeff, 0)}\\text{ kip}\\!\\cdot\\!\\text{in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Depth to fixity",
    tex: r.cfst.Lf_cfst_basis === "layered solver" ? `L_f=${fmt(r.cfst.Lf_cfst, 2)}\\text{ ft (from layered lateral solver)};\\;L=L_f+L_s=${fmt(r.cfst.Lf_cfst, 2)}+(${fmt(r.cfst.Ls_cfst, 2)})=${fmt(r.cfst.L_cfst, 2)}\\text{ ft}` : `L_f=1.8(EI_{eff}/n_h)^{0.2}=1.8(${fmt(r.cfst.EIeff_ft, 0)}/${fmt(r.cfst.nh_cfst, 1)})^{0.2}=${fmt(r.cfst.Lf_cfst, 2)}\\text{ ft};\\;L=L_f+L_s=${fmt(r.cfst.Lf_cfst, 2)}+(${fmt(r.cfst.Ls_cfst, 2)})=${fmt(r.cfst.L_cfst, 2)}\\text{ ft}`
  }), React.createElement("div", { className: "text-[10px] text-slate-600 leading-snug mb-2", "data-pdcf": "1" }, gfxSub(pdcfNote(r.cfst))), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Euler (Eq 6.9.6.3.2-5)",
    tex: `P_e=\\tfrac{\\pi^2EI_{eff}}{(KL)^2}=\\tfrac{\\pi^2(${fmt(r.cfst.EIeff, 0)})}{(${fmt(r.cfst.K_cfst, 1)}\\times${fmt(r.cfst.L_cfst, 2)}\\times12)^2}=${fmt(r.cfst.Pe_cfst, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal compressive",
    tex: `P_n=${r.cfst.ratio_cfst <= 2.25 ? `0.658^{P_o/P_e}P_o` : `0.877P_e`}=${fmt(r.cfst.Pn_cfst, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.cfst.cfst_axial_pass,
    tex: `\\phi_cP_n=${fmt(r.cfst.Pr_cfst, 0)}\\text{ kip}${r.cfst.cfst_axial_pass ? ' \\geq ' : ' < '}P_u=${fmt(r.cfst.Pu_cfst, 0)}`
  })), /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 mt-4 uppercase tracking-wider"
  }, "Stability-based interaction (6.9.6.3.4)"), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Plastic moment, Mo (pt B)",
    tex: `M_o=${fmt(r.cfst.Mo, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Point A''",
    tex: `(P,M)=(${fmt(r.cfst.A2.P, 0)},\\;${fmt(r.cfst.A2.M, 1)})`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Point D",
    tex: `(P,M)=(${fmt(r.cfst.Dp.P, 0)},\\;${fmt(r.cfst.Dp.M, 1)})`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Factored moment @ Pu",
    tex: `M_r=\\phi_c M_{SB}(P_u/\\phi_c)=${fmt(r.cfst.Mr_cfst, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.cfst.cfst_pm_pass,
    tex: r.lateralNoConv ? PY_NC_TEX : `M_r=${fmt(r.cfst.Mr_cfst, 1)}\\text{ kip}\\!\\cdot\\!\\text{ft}${r.cfst.cfst_pm_pass ? ' \\geq ' : ' < '}M_u=${fmt(r.cfst.Mmax, 1)}`
  }))), /*#__PURE__*/React.createElement("div", {
    className: "bg-slate-50 rounded-sm p-3 border border-slate-200"
  }, /*#__PURE__*/React.createElement("div", { "data-part": "gfx" }, /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "CFST interaction diagram — how to read it"),
  /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL" }, pdNL("Two curves in real units (moment kip·ft on x, axial kip on y).", [
    ["Outer curve:", "the ", /*#__PURE__*/React.createElement("b", null, "material-based"), " plastic-stress P-M capacity of the full composite section."],
    ["Inner curve:", "the ", /*#__PURE__*/React.createElement("b", null, "stability-based"), " nominal capacity (AASHTO points A'–A''–D–B), which reduces the material curve for column slenderness — this inner curve is what design uses."],
    ["●", "is your factored ", /*#__PURE__*/React.createElement("b", null, "demand"), " (M", /*#__PURE__*/React.createElement("sub", null, "u"), ", P", /*#__PURE__*/React.createElement("sub", null, "u"), "). Inside the stability curve = OK."],
    ["The check", "reads the curve's moment capacity at the demand axial level and compares it to the demand moment."]])),
  /*#__PURE__*/React.createElement(CfstInteractionDiagram, { r: r })),
  r.cfst.qualifies && /*#__PURE__*/React.createElement("div", { className: "mt-2 rounded-sm border border-slate-200 bg-white p-2" },
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Sample calculation — the check at the demand point ●"),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Demand", tex: `(M_u,\\,P_u)=(${fmt(r.cfst.Mmax, 1)}\\text{ kip}\\cdot\\text{ft},\\;${fmt(r.cfst.Pu_cfst, 0)}\\text{ kip})` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Nominal moment capacity at P_u/\u03c6_c (stability curve)", tex: `M_{SB}(P_u/\\phi_c)=M_{SB}(${fmt(r.cfst.Pu_cfst / r.cfst.phi_c_cfst, 0)})=${fmt(r.cfst.Mr_cfst / r.cfst.phi_c_cfst, 1)}\\text{ kip}\\cdot\\text{ft}` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Factored moment capacity", tex: `M_r=\\phi_c\\,M_{SB}(P_u/\\phi_c)=${fmt(r.cfst.phi_c_cfst, 2)}(${fmt(r.cfst.Mr_cfst / r.cfst.phi_c_cfst, 1)})=${fmt(r.cfst.Mr_cfst, 1)}\\text{ kip}\\cdot\\text{ft}` }),
    /*#__PURE__*/React.createElement(DerivLine, { label: "Check", tex: r.lateralNoConv ? PY_NC_TEX : `M_r=${fmt(r.cfst.Mr_cfst, 1)}${r.cfst.cfst_pm_pass ? ' \\geq ' : ' < '}M_u=${fmt(r.cfst.Mmax, 1)}\\text{ kip}\\cdot\\text{ft}` }),
    /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1 leading-snug" }, "Unlike the casing-only interaction (a normalized D/C sum), the CFST check compares moment capacity to moment demand at the fixed demand axial level — ", r.lateralNoConv ? "here the lateral p-y solve did not converge, so there is no valid moment demand (the ● uses the linear-Winkler fallback) and the check is NG." : ["the ● is ", r.cfst.cfst_pm_pass ? "inside" : "outside", " the stability curve."], " Points A'(", fmt(r.cfst.Ap ? r.cfst.Ap.M : 0, 0), ", ", fmt(r.cfst.Ap ? r.cfst.Ap.P : 0, 0), "), A''(", fmt(r.cfst.A2.M, 0), ", ", fmt(r.cfst.A2.P, 0), "), D(", fmt(r.cfst.Dp.M, 0), ", ", fmt(r.cfst.Dp.P, 0), "), B(", fmt(r.cfst.Bp ? r.cfst.Bp.M : 0, 0), ", ", fmt(r.cfst.Bp ? r.cfst.Bp.P : 0, 0), ") define the curve (M kip·ft, P kip).")))))), /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "06",
    title: "Pile Head Bearing on Concrete",
    gfx: true,
    code: "AASHTO 5.6.5",
    status: r.bearing.pass,
    open: open[6],
    onToggle: () => toggle(6)
  }, /*#__PURE__*/React.createElement("div", { className: "mb-3 rounded-sm border border-slate-200 bg-white p-2" },
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Bearing & punching geometry — variables"),
    /*#__PURE__*/React.createElement("table", { className: "w-full text-[9px] font-mono-tech", style: { borderCollapse: "collapse" } },
      /*#__PURE__*/React.createElement("tbody", null,
        [["d_e1, d_e2", "edge distances, pile centre to cap edge, two directions (min governs the spread cone)", fmt(I.de1, 2) + " / " + fmt(I.de2, 2) + " ft"],
         ["t1, t2", "cap thickness, two directions (min governs)", fmt(I.t1, 2) + " / " + fmt(I.t2, 2) + " ft"],
         ["h_e", "pile head embedment into the cap", fmt(r.bearing.he / 12, 2) + " ft"],
         ["d_b", "cap reinforcing bar diameter", fmt(I.capBar, 3) + " in"],
         ["A1", "loaded bearing area = π/4·OD²", fmt(r.bearing.A1, 1) + " in²"],
         ["A2", "supporting spread area (governing cone)", fmt(r.bearing.A2, 1) + " in²"],
         ["m", "confinement modifier = min(√(A2/A1), 2)", fmt(r.bearing.m, 2)]].map((row, i) =>
          /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: i ? "1px solid #eef2f6" : "none" } },
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top", style: { color: "#14304a", fontWeight: 600, whiteSpace: "nowrap" } }, row[0]),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-2 align-top text-slate-500" }, row[1]),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 align-top text-right", style: { color: "#14304a", whiteSpace: "nowrap" } }, row[2])))))),
  (I.capThk > 0 || I.capEdgeMin > 0) && /*#__PURE__*/React.createElement("div", { className: "mb-2 rounded-sm border p-1.5 text-[9px] leading-snug", style: { borderColor: "#3d6a94", background: "rgba(61,106,148,0.06)", color: "#334" } },
    /*#__PURE__*/React.createElement("b", null, "Pile Group Workspace (Loads & group tab) defines cap geometry. "),
    "You can pull those values into the two-direction fields below: ",
    I.capThk > 0 ? /*#__PURE__*/React.createElement("button", { onClick: () => { set('t1', I.capThk); set('t2', I.capThk); }, className: "underline text-[var(--blueprint2)] hover:opacity-80 mx-0.5" }, "use cap thickness " + fmt(I.capThk, 2) + " ft") : null,
    (I.capThk > 0 && I.capEdgeMin > 0) ? " · " : "",
    I.capEdgeMin > 0 ? /*#__PURE__*/React.createElement("button", { onClick: () => { const ft = I.capEdgeMin / 12; set('de1', +ft.toFixed(3)); set('de2', +ft.toFixed(3)); }, className: "underline text-[var(--blueprint2)] hover:opacity-80 mx-0.5" }, "use edge distance " + fmt(I.capEdgeMin, 1) + " in") : null,
    ". The two-direction fields let you enter different values per direction; the minimum governs each check."),
  /*#__PURE__*/React.createElement(InputsUsed, { tab: "cap", setTab: setRailTab, panelTitle: "Cap geometry",
    items: [["d\u2091\u2081", fmt(I.de1, 3), "ft"], ["d\u2091\u2082", fmt(I.de2, 3), "ft"], ["t\u2081", fmt(I.t1, 3), "ft"], ["t\u2082", fmt(I.t2, 3), "ft"], ["h\u2091", fmt(I.he1, 3), "ft"], ["cap bar", fmt(I.capBar, 3), "in"]] }), /*#__PURE__*/React.createElement("div", {
    className: "grid xl:grid-cols-[1fr_260px] gap-5 items-start"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(DerivLine, {
    label: "Loaded bearing area",
    tex: `A_1=\\tfrac{\\pi}{4}OD^2=\\tfrac{\\pi}{4}(${fmt(I.OD, 3)})^2=${fmt(r.bearing.A1, 1)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Supporting spread area",
    tex: `A_2=\\tfrac{\\pi}{4}d_{a}^2=${fmt(r.bearing.A2, 1)}\\text{ in}^2`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Confinement modifier",
    tex: `m=\\min\\!\\left(\\sqrt{A_2/A_1},\\,2\\right)=\\min\\!\\left(\\sqrt{${fmt(r.bearing.A2, 1)}/${fmt(r.bearing.A1, 1)}},2\\right)=${fmt(r.bearing.m, 2)}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal bearing (Eq 5.6.5-2)",
    tex: `P_n=0.85f'_cA_1m=0.85(${fmt(I.fc / 1000, 2)})(${fmt(r.bearing.A1, 1)})(${fmt(r.bearing.m, 2)})=${fmt(r.bearing.Pn_brg, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.bearing.pass,
    tex: `\\phi_b P_n=${fmt((r.phiUsed || I).phiB, 2)}(${fmt(r.bearing.Pn_brg, 1)})=${fmt(r.bearing.phiPn, 1)}\\text{ kip}${r.bearing.pass ? ' \\geq ' : ' < '}STL=${fmt(I.STL, 0)}`
  }))), /*#__PURE__*/React.createElement("div", {
    className: "bg-slate-50 rounded-sm p-2 border border-slate-200",
    "data-part": "gfx"
  }, /*#__PURE__*/React.createElement(CapPlan, {
    r: r
  })))), /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "07",
    title: "Pile Head Punching Shear",
    code: "AASHTO 5.12.8.6.3",
    status: r.punch.pass,
    open: open[7],
    onToggle: () => toggle(7)
  }, /*#__PURE__*/React.createElement(DerivLine, {
    label: "Effective shear depth",
    tex: `d_e=h=t_{cap}-h_e=${fmt(r.bearing.tcap, 1)}-${fmt(r.bearing.he, 1)}=${fmt(r.punch.de_p, 1)}\\text{ in},\\quad d_v=\\max(0.9d_e,\\,0.72h)=\\max(0.9(${fmt(r.punch.de_p, 1)}),0.72(${fmt(r.punch.de_p, 1)}))=${fmt(r.punch.dv, 1)}\\text{ in}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Critical perimeter",
    tex: `b_o=\\min\\big(\\pi(OD+d_v),\\tfrac{\\pi(OD+d_v)}{4}+2d_{edge}\\big)=\\min(${fmt(r.punch.bo1, 1)},${fmt(r.punch.bo2, 1)})=${fmt(r.punch.bo, 1)}\\text{ in}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal shear (Eq 5.12.8.6.3-1)",
    tex: `V_n=0.126\\lambda\\sqrt{f'_c}\\,b_o d_v=0.126(1.0)\\sqrt{${fmt(I.fc / 1000, 2)}}(${fmt(r.punch.bo, 1)})(${fmt(r.punch.dv, 1)})=${fmt(r.punch.Vn, 1)}\\text{ kip}\\quad\\text{(Eq. 5.12.8.6.3-1: }\\beta_c=1\\Rightarrow 0.126\\text{ limit; }\\lambda=1.0)`   // PDA-D14
  }), /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.punch.pass,
    tex: `\\phi_v V_n=${fmt(r.punch.phi_v, 2)}(${fmt(r.punch.Vn, 1)})=${fmt(r.punch.phiVn, 1)}\\text{ kip}${r.punch.pass ? ' \\geq ' : ' < '}STL=${fmt(I.STL, 0)}`,
    note: r.punch.pass ? "Bearing plate not required for compression load transfer." : ""
  })), React.createElement("div", { className: "text-[10px] text-slate-600 leading-snug mt-2", "data-pdpd": "1" }, gfxSub(PDPD_NOTE))), /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "08",
    title: "Load Test Bars — Tension Capacity",
    code: "FHWA Micropile Manual · FS=1.25",
    status: r.tests.verf_pass && r.tests.proof_pass,
    open: open[8],
    onToggle: () => toggle(8)
  }, /*#__PURE__*/React.createElement("div", { className: "mb-3 p-2.5 rounded-sm border border-slate-200 bg-slate-50 text-[10px] text-slate-600 leading-snug" },
    /*#__PURE__*/React.createElement("div", { className: "font-mono-tech text-[9px] text-[var(--blueprint2)] uppercase tracking-wider mb-1" }, "Why load tests are required & where the equations come from"),
    /*#__PURE__*/React.createElement("div", { className: "mb-1 pdNL" }, pdNL("Micropile grout-to-ground bond (β) can't be reliably predicted from soil parameters alone.", [
      ["Why:", "it depends on drilling method, grouting pressure, and ground conditions that only the field can confirm."],
      ["FHWA NHI-05-039", "therefore requires load testing to ", /*#__PURE__*/React.createElement("b", null, "verify"), " the design bond before production and to ", /*#__PURE__*/React.createElement("b", null, "proof"), " selected production piles."],
      ["φ", /*#__PURE__*/React.createElement("sub", null, "geo"), ": the geotechnical resistance factor = 0.70 used in Module 01 is itself contingent on this testing; without it the presumptive factor (0.55) applies."]])),
    /*#__PURE__*/React.createElement("p", { className: "mb-1" }, /*#__PURE__*/React.createElement("b", null, "Verification test"), " loads a sacrificial (non-production) pile to the ", /*#__PURE__*/React.createElement("b", null, "nominal geotechnical resistance"), " P", /*#__PURE__*/React.createElement("sub", null, "n,geo"), " to confirm the bond develops the full unfactored capacity. ", /*#__PURE__*/React.createElement("b", null, "Proof test"), " loads production piles to at least the ", /*#__PURE__*/React.createElement("b", null, "factored design load"), " (STL) to demonstrate acceptable performance."),
    /*#__PURE__*/React.createElement("div", { className: "pdNL" }, pdNL(null, [
      ["Test bar:", "the test load is applied through a high-strength bar stressed to ", /*#__PURE__*/React.createElement("b", null, "no more than 80% of its yield"), " (P", /*#__PURE__*/React.createElement("sub", null, "t"), " = 0.8·A", /*#__PURE__*/React.createElement("sub", null, "b"), "·f", /*#__PURE__*/React.createElement("sub", null, "yb"), ") so the test apparatus stays elastic and safe."],
      ["Bar size:", "the bar must be large enough that 80% of its yield still exceeds the required test load — that's what these checks confirm, and what the autosize buttons solve for."]]))),
  /*#__PURE__*/React.createElement(InputsUsed, { tab: "checks", setTab: setRailTab, panelTitle: "Load test bars",
    items: [["verification bar Ab", fmt(I.AbVerf, 2), "in\u00b2"], ["proof bar Ab", fmt(I.AbProof, 2), "in\u00b2"], ["bar fyb", fmt(I.fyb, 0), "ksi"]] }), /*#__PURE__*/React.createElement("p", {
    className: "text-[11px] text-slate-500 mb-2"
  }, "All tests performed in tension; bar capacity = 0.8·Ab·fyb (bar held at ≤80% yield). Autosize picks the smallest catalog bar whose 80%-yield capacity meets the required test load at the current bar grade f", /*#__PURE__*/React.createElement("sub", null, "yb"), " = ", fmt(I.fyb, 0), " ksi."), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Verification bar",
    tex: `P_{t}=0.8A_b f_{yb}=${fmt(r.tests.Pt_verf, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.tests.verf_pass,
    tex: `P_t=${fmt(r.tests.Pt_verf, 0)}${r.tests.verf_pass ? ' \\geq ' : ' < '}P_{n,geo}=${fmt(r.tests.Pn_geo, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement("div", {
    className: "h-2"
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Proof bar",
    tex: `P_{t}=0.8A_b f_{yb}=${fmt(r.tests.Pt_proof, 0)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.tests.proof_pass,
    tex: `P_t=${fmt(r.tests.Pt_proof, 0)}${r.tests.proof_pass ? ' \\geq ' : ' < '}STL=${fmt(r.tests.STL, 0)}\\text{ kip}`
  }), React.createElement(PdWorkedIn, { I: I, items: [{ mod: "01", txt: "P_n,geo", title: "Geotechnical Resistance \u2014 Axial Bond" }] })),
  // F60 (Module 09 layout question): Module 09 stays on the Geotechnical tab (it holds the
  // geotechnical pullout); this note on the Structural tab links to it (screen only)
  /*#__PURE__*/(I.pileType === "micropile") && React.createElement("div", { "data-otab-fixed": "struct", style: { order: 90 }, className: "pd-m09-link no-print bg-white border border-slate-200 rounded-md px-4 py-2 text-[10.5px] text-slate-600 leading-snug" },
    /*#__PURE__*/React.createElement("span", { className: "module-badge font-mono-tech text-[10px] text-white px-1.5 py-0.5 rounded-sm mr-2", style: { background: "var(--blueprint)" } }, "09"),
    "Tension / uplift (structural bar and casing tension, and the geotechnical pullout) is Module 09 on the Geotechnical tab. ",
    /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => jumpToModule("module-09"), className: "underline text-[var(--blueprint2)]" }, "Open Module 09 \u2192")),
  /*#__PURE__*/(I.pileType === "micropile") && React.createElement(Module, {
    idx: "09",
    title: "Tension / Uplift Resistance",
    code: "AASHTO 10.5.5.2.5 · FHWA NHI-05-039",
    status: !r.tension.enable ? undefined : r.tension.geoUp_pass && r.tension.strUp_pass,
    open: open[9],
    onToggle: () => toggle(9)
  }, /*#__PURE__*/React.createElement("div", {
    className: "mb-3 max-w-md"
  }, /*#__PURE__*/React.createElement(InputsUsed, { tab: "checks", setTab: setRailTab, panelTitle: "Uplift",
    items: [["T\u1d64", fmt(r.tension.Tu, 1), "kip"], ["source", r.tension.tensionDemandSource === "case" ? "load cases (max tension)" : "standalone T\u1d64 input", ""]] }), /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-500 mt-1 leading-snug" },
    r.tension.Tu_case > 0
      ? [/*#__PURE__*/React.createElement("span", { key: "a" }, "Max tension from load cases: "), /*#__PURE__*/React.createElement("b", { key: "b" }, fmt(r.tension.Tu_case, 1), " kip"), /*#__PURE__*/React.createElement("span", { key: "c" }, r.tension.Tu_manual > r.tension.Tu_case ? " (standalone Tu " + fmt(r.tension.Tu_manual, 1) + " kip governs)" : " (governs the check below)")]
      : "No tension-type load case entered — the demand below uses the standalone Tu field (0 = no demand). The factored resistances are reported regardless.")),
  /*#__PURE__*/React.createElement("div", {
    className: "grid lg:grid-cols-2 gap-6"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider"
  }, "Geotechnical uplift"), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Nominal bond (same as compression)",
    tex: `P_{n,up}=d_h\\pi\\beta L_b=${fmt(r.tension.Pn_up_bond, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: r.mg && r.mg.f < 1 ? "Uplift resistance factor, marginal ground (10.5.5.2.5)" : "Uplift resistance factor",
    tex: r.mg && r.mg.f < 1 ? `\\phi_{up}=${mgTex(r.mg, "up")}` : `\\phi_{up}=${fmt(r.tension.phi_up, 2)}`   // PDMG
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Factored geotechnical uplift resistance",
    tex: `\\phi_{up}P_{n,up}=${fmt(r.tension.phi_up, 2)}(${fmt(r.tension.Pn_up_bond, 1)})=\\mathbf{${fmt(r.tension.phiPn_up, 1)}\\text{ kip}}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Grout column weight (info)",
    tex: `W_p=\\gamma_g A_h L_b=${fmt(r.tension.Wpile, 1)}\\text{ kip}`
  }), r.tension.hasTensionDemand ? /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.tension.geoUp_pass,
    tex: `\\phi_{up}P_{n,up}=${fmt(r.tension.phiPn_up, 1)}\\text{ kip}${r.tension.geoUp_pass ? ' \\geq ' : ' < '}T_u=${fmt(r.tension.Tu, 1)}`
  })) : /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-400 mt-2 italic" }, "No uplift demand — resistance shown for reference.")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "font-mono-tech text-[11px] text-[var(--blueprint2)] mb-1 uppercase tracking-wider"
  }, "Structural tension"), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Cased length (Eq. 10.9.3.10.3a-2)",   // PDA-D3
    tex: `\\phi_t f_y(A_b+A_{ct})=${fmt(r.tension.phi_t, 2)}(${fmt(r.tension.fyT_cas, 0)})(${fmt(r.tension.Ab, 2)}+${fmt(r.tension.casJointEff * 100, 0)}\\%\\times${fmt(r.axial.Acas, 2)})=${fmt(r.tension.phiPn_tension_cased, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Uncased length (Eq. 10.9.3.10.3b-2)",
    tex: `\\phi_t f_{yb}A_b=${fmt(r.tension.phi_t, 2)}(${fmt(r.tension.Pn_tension_bar, 1)})=${fmt(r.tension.phiPn_tension, 1)}\\text{ kip}`
  }), /*#__PURE__*/React.createElement(DerivLine, {
    label: "Factored tensile resistance (governing segment)",
    tex: `\\min(${fmt(r.tension.phiPn_tension_cased, 1)},${fmt(r.tension.phiPn_tension, 1)})=\\mathbf{${fmt(r.tension.phiPn_tension_total, 1)}\\text{ kip}}`
  }), r.tension.hasTensionDemand ? /*#__PURE__*/React.createElement("div", {
    className: "mt-2"
  }, /*#__PURE__*/React.createElement(CheckRow, {
    pass: r.tension.strUp_pass,
    tex: `\\text{cased } ${fmt(r.tension.phiPn_tension_cased, 1)}${r.tension.phiPn_tension_cased >= r.tension.Tu ? ' \\geq ' : ' < '}T_u=${fmt(r.tension.Tu, 1)};\\ \\text{uncased } ${fmt(r.tension.phiPn_tension, 1)}${r.tension.phiPn_tension >= r.tension.Tu_unc ? ' \\geq ' : ' < '}T_u-P_t=${fmt(r.tension.Tu, 1)}-${fmt(r.tension.Pt_t, 1)}=${fmt(r.tension.Tu_unc, 1)}\\text{ kip}`,   // PDA-D8: P_t = phi_up pi d_b alpha_b L_p (Eq. 10.9.3.10.4-1)
    note: r.tension.casJointEff > 0 ? "Casing tension counted at " + fmt(r.tension.casJointEff * 100, 0) + " % of its capacity (threaded-joint efficiency input); document the joint capacity." : "Casing neglected in tension (threaded-joint efficiency 0 %, FHWA NHI-05-039); the bar carries the tension."
  })) : /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-400 mt-2 italic" }, "No uplift demand — resistance shown for reference.")))), /*#__PURE__*/(I.pileType !== "iab") && React.createElement(Module, {
    idx: "10",
    title: "Buckling — Unsupported Length",
    gfx: !!(r.buckling.enable && pcr && pcr.ok && pcr.hist && pcr.hist.filter(p => !p.diverged && isFinite(p.y0)).length >= 2),
    code: I.pileType === "hpile" ? "AASHTO 6.9.4 · governs the Structural Axial check (03)" : "AASHTO 6.9.4 · FHWA (weak soil / scour / stickup)",
    status: !r.buckling.enable ? undefined : r.buckling.buck_pass && (I.pileType === "hpile" || r.buckling.slender_ok),   // PDKL (H-pile: KL/r is in Module 03)
    open: open[10],
    onToggle: () => toggle(10)
  }, /*#__PURE__*/React.createElement(InputsUsed, { tab: "checks", setTab: setRailTab, panelTitle: "Buckling",
    items: [["buckling check", r.buckling.auto ? "on (automatic: stickup / scour)" : r.buckling.enable ? "on" : "off", ""],
      r.buckling.enable && ["K", fmt(I.Kb, 2), ""],
      r.buckling.enable && ["added unsupported length", fmt(Math.max((I.LuFree || 0) - r.buckling.stickPos, 0), 1), "ft"],
      r.buckling.enable && ["P-crit ramp cap", fmt(I.bklCapMult != null && isFinite(I.bklCapMult) ? I.bklCapMult : 10, 0) + "\u00d7 F\u1d67A", ""]] }), !r.buckling.enable ? /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] text-slate-500 max-w-2xl"
  }, (I.pileType === "hpile" ? "Disabled. The pile is assumed continuously braced by competent soil, so column buckling does not govern and the axial check uses the full squash capacity Pn = Po. Enable this only when part of the pile is genuinely unsupported \u2014 an above-grade stickup, a scour or void zone, or a soft/liquefiable layer too weak to brace the shaft. The effective length then runs from the top of the unsupported span down to the depth of fixity, and that full length is checked for column buckling. The Structural Axial module (03) reads its Pn from whichever method is selected here." : "Disabled. The combined-loading check (Module 05) assumes the casing is continuously braced by competent soil (Lc = 1 ft). Enable this only when part of the pile is genuinely unsupported \u2014 an above-grade stickup, a scour or void zone, or a soft/liquefiable layer too weak to brace the shaft. The effective length then runs from the top of the unsupported span down to the depth of fixity, and that full length is checked for column buckling.")) : /*#__PURE__*/React.createElement("div", { className: "space-y-4" },
    /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 pb-1 border-b border-slate-200" },
        "Step 1 \u00b7 Unsupported span L\u1d64 & column parameters"),
      /*#__PURE__*/React.createElement("div", { className: "grid grid-cols-2 gap-2 lg:max-w-md" },
        /*#__PURE__*/React.createElement(GeoMirror, { label: "Unsupported length L\u1d64", val: r.buckling.Lu_free, unit: "ft" }),
        /*#__PURE__*/React.createElement(GeoMirror, { label: "Effective length factor K", val: I.Kb, unit: "" })),
      // Lu is DERIVED, not entered here: it is the physical stickup (pile geometry)
      // plus any additional unsupported thickness (scour / void / soft layer).
      // Showing it as an editable field invited a value that contradicts the geometry.
      /*#__PURE__*/React.createElement("div", { className: "mt-1.5 p-1.5 rounded-sm text-[9.5px] font-mono-tech", style: { background: "rgba(20,48,74,0.05)", border: "1px solid #cbd5e1" } },
        /*#__PURE__*/React.createElement("div", { style: { color: "#14304a" } },
          "L\u1d64 = stickup ", fmt(r.buckling.stickPos, 1), " ft",
          (I.LuFree || 0) > r.buckling.stickPos ? [" + added unsupported ", fmt((I.LuFree || 0) - r.buckling.stickPos, 1), " ft"] : "",
          r.buckling.scourBkl > 0 ? [" (\u2265 stickup + design scour ", fmt(r.buckling.scourBkl, 1), " ft, 10.7.3.6)"] : "",   // PDA-D12
          " = ", /*#__PURE__*/React.createElement("b", null, fmt(r.buckling.Lu_free, 1), " ft")),
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 mt-0.5 leading-snug pdNL" }, pdNL("Derived — not edited here.", [
          r.buckling.stickPos > 0
            ? ["Stickup:", "the stickup (", fmt(r.buckling.stickPos, 1), " ft) comes from the pile geometry on the left. Air above grade can never count as soil bracing, so it is a hard floor on Lᵤ."]
            : ["Stickup:", "no stickup in the pile geometry."],
          ["Other unbraced zones:", "to model a scour zone, void, or soft/liquefiable layer that does not brace the shaft, enter its thickness in the Buckling panel (Checks tab)."]]))),

      /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 mt-1.5 font-mono-tech" },
        "Section: ", r.buckling.isHPile ? "H-pile" : "casing",
        " \u00b7 A = ", fmt(r.buckling.Acas, 2), " in\u00b2 \u00b7 r = ", fmt(r.buckling.rg, 2), " in \u00b7 EI = ", fmt(r.buckling.EI_bkl / 1e6, 1), "\u00d710\u2076 kip\u00b7in\u00b2 \u00b7 P\u2092 = ", fmt(r.buckling.Po, 0), " kip \u00b7 \u03c6\u1d04 = ", fmt(r.buckling.phi_c, 2))),
    /*#__PURE__*/React.createElement("div", null,
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5 pb-1 border-b border-slate-200" },
        "Step 2 \u00b7 Method \u2014 pick the design basis"),
      /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-relaxed mb-2 pdNL" }, pdNL(
        ["Three methods estimate the same thing: the ", /*#__PURE__*/React.createElement("b", { key: "b" }, "effective length"), " of the equivalent column."], [
        ["Difference:", "they differ only in how the fixity depth is obtained — a formula, a stiffness match to a lateral analysis, or a nonlinear collapse ramp."],
        ["The tab you select governs", "the status chip, the dashboard, and the report."], ["Shown:", "all three are shown side by side so nothing is hidden."]])),
      /*#__PURE__*/React.createElement(BucklingTabs, { b: r.buckling, I: I, set: set, pcr: pcr, computePcr: computePcr, setRailTab: setRailTab })),
  /*#__PURE__*/React.createElement("div", { className: "mt-4 rounded-sm border p-3", style: { borderColor: "var(--blueprint2)", background: "rgba(20,48,74,0.02)" } },
    /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5" }, "Step 4 · Soil-supported critical buckling load — rigorous cross-check"),
    /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-500 leading-snug mb-2 pdNL" }, pdNL("The most refined answer to the same stability question as Step 3.", [["Method:", "instead of idealizing the pile as a column of length KL, the full nonlinear p-y model is ramped in axial thrust until instability, with soil bracing" + (r.buckling.isHPile ? " and concurrent lateral load and moment represented." : ", concurrent lateral load and moment, and the uncased reach all represented.")], ["Role:", "it ", /*#__PURE__*/React.createElement("b", null, "verifies"), " Step 3; Step 3 remains the code design basis."]])),
    /*#__PURE__*/React.createElement("div", { className: "text-[10px] text-slate-600 leading-relaxed space-y-1.5 mb-2.5" },
      /*#__PURE__*/React.createElement("div", { className: "pdNL" }, pdNL("What this does.", [
        ["AASHTO check above:", "idealizes the pile as an equivalent cantilever: it picks a depth to fixity, an effective length KL, and reads a capacity off the Euler/AASHTO column curve for the " + (r.buckling.isHPile ? "H-pile" : "casing-only") + " section. That is the code number you design to."],
        ["This cross-check", "does something different — it follows the LPile Technical Manual §4.4 buckling procedure on the ", /*#__PURE__*/React.createElement("b", null, "actual nonlinear p-y model"), " (the same one driving Module 02): axial thrust Q is ramped in ", /*#__PURE__*/React.createElement("b", null, "even increments"), " with the active load case’s lateral load held constant, re-solving at each level, and a ", /*#__PURE__*/React.createElement("b", null, "hyperbola is fitted"), " to the resulting head-deflection curve per Eq. 4-3: (y−y₀)/P = b + a(y−y₀)."],
        [["P", /*#__PURE__*/React.createElement("sub", { key: "s" }, "cr"), " = 1/a"], "— the asymptote the curve approaches but never reaches."],
        ["Non-convergence:", "per §4.4.3, if the ramp stops converging before the cap, the reported capacity is the ", /*#__PURE__*/React.createElement("b", null, "lesser"), " of 1/a and the last converged thrust (refined by bisecting the converged/not-converged boundary); a deflection sign reversal truncates the ramp per §4.4.2."],
        ["Active in every solve:", "soil bracing, P-Δ second-order effects, and " + (r.buckling.isHPile ? "the elastic steel EI." : "moment-curvature (cracking) softening.")]])),
      /*#__PURE__*/React.createElement("div", { className: "pdNL" }, pdNL("Why the two differ.", [
        ["Equivalent-cantilever method:", "deliberately ignores most of the soil’s bracing (it collapses it into a single fixity depth) and uses " + (r.buckling.isHPile ? "one effective length for the whole pile" : "the bare casing section") + " — both conservative."],
        ["Firm soil:", "the true soil-supported P", /*#__PURE__*/React.createElement("sub", null, "cr"), " is therefore much larger, and a large factor of safety here simply confirms buckling does not govern."],
        ["When it matters:", "buckling only becomes real in soft/liquefiable soil, long stickup or scour zones, or a slender uncased section in weak ground — that is when this number, not the idealization, tells the story."]])),
      /*#__PURE__*/React.createElement("div", { className: "pdNL" }, pdNL("How to use it.", [
        ["Design capacity:", "treat the AASHTO φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " above as the governing design capacity."],
        [["P", /*#__PURE__*/React.createElement("sub", { key: "s" }, "cr"), " here:"], "use it to see how much conservatism that idealization carries, and to get a defensible stability load when the cantilever assumptions do not fit (partial restraint, layered/soft soil, cracked section)."],
        ["Ramp curve below:", "shows the failure ", /*#__PURE__*/React.createElement("i", null, "mechanism"), " — how deflection and moment grow and the section softens as Q climbs toward collapse."]]))),
    pcr && pcr.busy ? /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-slate-500 py-2" }, "computing… running the nonlinear ramp for each compression load case (~30 solves per case)")
    : pcr && pcr.ok ? /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "flex items-baseline gap-3 flex-wrap mb-1" },
          /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[15px]", style: { color: "#14304a" } }, "P", /*#__PURE__*/React.createElement("sub", null, "cr"), " ≈ ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.Pcr, 0), " kip")),
          pcr.V_kip != null && /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 font-mono-tech w-full" },
            "Ramp: V = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.V_kip, 1), " kip"), " (active case lateral", pcr.at && Math.abs(pcr.V_kip) > Math.abs(pcr.at.Plat || 0) ? ", magnitude floored at 0.5 kip" : "", ") \u00b7 cap = ", fmt(pcr.cap_kip, 0), " kip (", fmt(pcr.capMult, 0), "\u00d7 F\u1d67A = ", fmt(pcr.capMult, 0), " \u00d7 ", fmt(pcr.Po_kip, 0), ") \u00b7 increment ", fmt(pcr.dQ_kip, 1), " kip (", fmt(100 * pcr.dQ_kip / Math.max(pcr.Po_kip, 1), 2), "% P\u2092", pcr.refineCount > 0 ? ", refined " + pcr.refineCount + "\u00d7 from 5% per \u00a74.4.2" : ", per \u00a74.4.1", ") \u00b7 ", pcr.rampPts, " converged \u00b7 R\u00b2 = ", pcr.R2 != null ? fmt(pcr.R2, 4) : "\u2014", " \u00b7 P\u1d04\u1d63 is a function of V \u2014 it is NOT a pile property (LPile \u00a74.4: 10\u00d7 the shear nearly halved capacity in Ensoft's own example)."),
          pcr.phiPn_pcr != null && /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[13px]", style: { color: "#14304a" } }, "φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, pcr.Pn_pcr != null ? "n" : "cr"), " ≈ ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.phiPn_pcr, 0), " kip"), /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-400" }, " (φc=", fmt(pcr.phi_c, 2), ")")),
          /*#__PURE__*/React.createElement("span", { className: "font-mono-tech text-[13px]", style: { color: pcr.FS >= 3 ? "#2f6f3e" : pcr.FS >= 1.5 ? "#8a6d3b" : "#b23b3b" } }, "FS vs STL = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.FS, 1))),
          /*#__PURE__*/React.createElement("span", { className: "text-[9px] text-slate-400" }, pcr.FS >= 3 ? "buckling does not govern (well braced)" : pcr.FS >= 1.5 ? "moderate margin — review soft/scour zones" : "LOW margin — buckling may govern")),
        pcr.governingCase && pcr.nCases > 1 && /*#__PURE__*/React.createElement("div", { className: "text-[9px] mb-1.5", style: { color: "#14304a" } },
          "Governing case: ", /*#__PURE__*/React.createElement("b", null, pcr.governingCase), " — lowest P", /*#__PURE__*/React.createElement("sub", null, "cr"), " of ", pcr.nCases, " compression cases checked."),
        pcr.caseSummaries && pcr.caseSummaries.length > 1 && /*#__PURE__*/React.createElement("div", { className: "mb-2" },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 mb-0.5" }, "All compression cases (governing = lowest P", /*#__PURE__*/React.createElement("sub", null, "cr"), ")"),
          /*#__PURE__*/React.createElement("table", { className: "w-full text-[8.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
            /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { color: "#64748b", borderBottom: "1px solid #cbd5e1" } },
              ["case", "STL", "Plat", "Mhead", "Pcr", "φcPn", "FS", ""].map((h2, i) =>
                /*#__PURE__*/React.createElement("td", { key: i, className: "py-0.5 pr-1.5", style: { textAlign: i === 0 ? "left" : "right", whiteSpace: "nowrap" } }, h2)))),
            /*#__PURE__*/React.createElement("tbody", null, pcr.caseSummaries.map((cs, i) => {
              const isGov = cs.name === pcr.governingCase;
              return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #eef2f6", background: isGov ? "rgba(178,59,59,0.06)" : "transparent", fontWeight: isGov ? 700 : 400 } },
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5" }, cs.name, isGov ? " ◄" : ""),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, fmt(cs.STL, 0)),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, fmt(cs.Plat, 1)),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, fmt(cs.Mhead, 1)),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, cs.fail ? "diverges" : cs.none ? ">" + fmt(cs.ceiling, 0) : fmt(cs.Pcr, 0)),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, cs.phiPn_pcr != null ? fmt(cs.phiPn_pcr, 0) : "—"),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right", color: cs.FS == null ? "#334" : cs.FS >= 3 ? "#2f6f3e" : cs.FS >= 1.5 ? "#8a6d3b" : "#b23b3b" } }, cs.FS != null ? fmt(cs.FS, 1) : "—"),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5", style: { textAlign: "right", color: "#94a3b8" } }, isGov ? "governs" : ""));
            }))),
          /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 mt-1 leading-snug" }, "Each row is a full nonlinear ramp for that case's axial+lateral+moment. The governing case (lowest P", /*#__PURE__*/React.createElement("sub", null, "cr"), ") drives the plots and hand-calc below.")),
        pcr.phiPn_pcr != null && /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-500 mb-1.5" },
          pcr.Pn_pcr != null
            ? ["φ", /*#__PURE__*/React.createElement("sub", { key: "a" }, "c"), "P", /*#__PURE__*/React.createElement("sub", { key: "b" }, "n"), " = ", fmt(pcr.phi_c, 2), " × ", fmt(pcr.Pn_pcr, 0), " = ", /*#__PURE__*/React.createElement("b", { key: "c" }, fmt(pcr.phiPn_pcr, 0), " kip"), " — P", /*#__PURE__*/React.createElement("sub", { key: "d" }, "n"), " from the AASHTO 6.9.4.1.1 column curve with P", /*#__PURE__*/React.createElement("sub", { key: "e" }, "e"), " = P", /*#__PURE__*/React.createElement("sub", { key: "f" }, "cr"), " = ", fmt(pcr.Pe_pcr, 0), " kip and P", /*#__PURE__*/React.createElement("sub", { key: "g" }, "o"), " = ", fmt(pcr.Po_col, 0), " kip (", pcr.colBranch === "elastic" ? "elastic branch, 0.877Pe" : "inelastic branch, 0.658^(Po/Pe)·Po", ")"]
            : ["φ", /*#__PURE__*/React.createElement("sub", { key: "a" }, "c"), "P", /*#__PURE__*/React.createElement("sub", { key: "b" }, "cr"), " = ", fmt(pcr.phi_c, 2), " × ", fmt(pcr.Pcr, 0), " = ", /*#__PURE__*/React.createElement("b", { key: "c" }, fmt(pcr.phiPn_pcr, 0), " kip")],
          " for side-by-side comparison with the simplified φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", pcr.phiPn_buck_simpl != null ? fmt(pcr.phiPn_buck_simpl, 0) + " kip" : "—", ". φ", /*#__PURE__*/React.createElement("sub", null, "c"), " is applied to P", /*#__PURE__*/React.createElement("sub", null, "n"), " from the column curve, not to P", /*#__PURE__*/React.createElement("sub", null, "cr"), " directly. The one non-code step is taking P", /*#__PURE__*/React.createElement("sub", null, "e"), " from the p-y ramp instead of an effective length KL. Whether that governs the design is set by the selected buckling-method tab, and is the engineer\u2019s call."),
        pcr.noUnbraced && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(138,90,31,0.10)", color: "#7a4d15", border: "1px solid rgba(138,90,31,0.3)" } },
          /*#__PURE__*/React.createElement("b", null, "⚠ No unsupported length (L", /*#__PURE__*/React.createElement("sub", null, "u"), " = 0). "), "This pile is continuously embedded with no stickup, scour, or soft/void zone. Per the design basis, a fully soil-braced pile does not classically buckle, so this cross-check is not governing in the usual sense. The P", /*#__PURE__*/React.createElement("sub", null, "cr"), " reported here is the second-order collapse of the whole pile-soil system under the concurrent lateral demand — it echoes the combined-loading (Module 05/09) check rather than a pure column-buckling deficiency. Interpret a low FS here as reinforcing the combined-loading result, not as an independent buckling failure."),
        pcr.terminated && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(180,83,9,0.08)", color: "#7c2d12", border: "1px solid rgba(180,83,9,0.35)" } },
          /*#__PURE__*/React.createElement("b", null, "\u26a0 Ramp terminated before the cap \u2014 last converged thrust governs. "), "The thrust ramp stopped at ", fmt(pcr.Pcr_last, 0), " kip", pcr.termReason === "signflip" ? " because the head deflection changed sign (LPile Tech Manual 4.4.2 \u2014 computed deflections must all have the same sign; a reversal means the thrust range has gone past the usable solution)." : " because the nonlinear p-y solve stopped converging.", " The hyperbolic fit extrapolates an asymptote of ", pcr.Pcr_hyp != null ? fmt(pcr.Pcr_hyp, 0) + " kip" : "\u2014", ", but per LPile Tech Manual 4.4.3 the buckling capacity is reported as ", /*#__PURE__*/React.createElement("b", null, "the last axial thrust for which a solution was reported"), pcr.Pcr_hyp != null && pcr.Pcr_last > 0 ? " \u2014 the fit would overstate capacity by " + fmt(100 * (pcr.Pcr_hyp - pcr.Pcr_last) / pcr.Pcr_last, 1) + "%." : ".", " Both numbers are shown; nothing has been overridden. Confirm against LPILE before sealing."),
        pcr.bisectIters > 0 && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(100,116,139,0.06)", color: "#334155", border: "1px solid rgba(100,116,139,0.25)" } },
          /*#__PURE__*/React.createElement("b", null, "Termination boundary refined by bisection. "), "The ramp marches in ", fmt(pcr.dQ_kip, 0), " kip increments (", fmt(pcr.cap_kip, 0), " kip cap \u00f7 ", pcr.nInc, "), so the grid brackets the true boundary between ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.Pcr_last_grid, 0) + " kip"), " (last converged) and ", pcr.firstFailed_kip != null ? fmt(pcr.firstFailed_kip, 0) + " kip" : "\u2014", " (first failed) \u2014 a ", fmt(pcr.dQ_kip, 0), " kip window. Reporting the grid value alone would surrender up to one full increment of real capacity, and where it lands would be an artifact of the grid rather than the physics. Convergence is a genuine two-valued boundary (unlike P", /*#__PURE__*/React.createElement("sub", null, "cr"), " = 1/a, which is an asymptote and is never bisected toward), so it is bracketed and bisected in ", pcr.bisectIters, " iterations to ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.Pcr_last, 1) + " kip"), " \u2014 recovering ", fmt(pcr.Pcr_last - pcr.Pcr_last_grid, 1), " kip (", fmt(100 * (pcr.Pcr_last - pcr.Pcr_last_grid) / Math.max(pcr.Pcr_last_grid, 1), 2), "%). The hyperbolic fit is computed from the grid points and is NOT affected by this refinement."),
        pcr.yieldLimited && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(61,106,148,0.08)", color: "#1c4f73", border: "1px solid rgba(61,106,148,0.3)" } },
          /*#__PURE__*/React.createElement("b", null, "Resistance is yield-limited, not buckling-limited. "), "P", /*#__PURE__*/React.createElement("sub", null, "cr"), " = ", fmt(pcr.Pcr, 0), " kip is reported above as a ", /*#__PURE__*/React.createElement("b", null, "buckling"), " value and is not capped. But P", /*#__PURE__*/React.createElement("sub", null, "cr"), " is an elastic/stability load (P", /*#__PURE__*/React.createElement("sub", null, "e"), "), not a resistance \u2014 it becomes one only through the AASHTO 6.9.4.1.1 column curve. With P", /*#__PURE__*/React.createElement("sub", null, "o"), "/P", /*#__PURE__*/React.createElement("sub", null, "e"), " = ", fmt(pcr.Po_col, 0), "/", fmt(pcr.Pe_pcr, 0), " = ", fmt(pcr.PoPe, 3), " \u2264 2.25, P", /*#__PURE__*/React.createElement("sub", null, "n"), " = 0.658", /*#__PURE__*/React.createElement("sup", null, "P\u2092/P\u2091"), "\u00b7P", /*#__PURE__*/React.createElement("sub", null, "o"), " = ", fmt(pcr.Pn_pcr, 0), " kip \u2014 within ", fmt(100 * (1 - pcr.Pn_pcr / Math.max(pcr.Po_col, 1)), 1), "% of the yield load P", /*#__PURE__*/React.createElement("sub", null, "o"), " = F", /*#__PURE__*/React.createElement("sub", null, "y"), "A = ", fmt(pcr.Po_col, 0), " kip. ", /*#__PURE__*/React.createElement("b", null, "The section yields before it buckles"), ", so \u03c6P", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(pcr.phi_c, 2), " \u00d7 ", fmt(pcr.Pn_pcr, 0), " = ", fmt(pcr.phiPn_pcr, 0), " kip is the governing axial resistance. This is the same conclusion LPILE reports in this situation."),
        pcr.belowSimplified && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(20,48,74,0.05)", color: "#334", border: "1px solid rgba(20,48,74,0.2)" } },
          /*#__PURE__*/React.createElement("b", null, "Why is φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "cr"), " (", fmt(pcr.phiPn_pcr, 0), " kip) below the simplified φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " (", fmt(pcr.phiPn_buck_simpl, 0), " kip)? "),
          "The two solve different problems. The simplified AASHTO check is ", /*#__PURE__*/React.createElement("b", null, "pure axial"), " column buckling of the ", /*#__PURE__*/React.createElement("b", null, "casing-only"), " section over an effective length. This ramp carries the ", /*#__PURE__*/React.createElement("b", null, "actual concurrent lateral load"), " (P", /*#__PURE__*/React.createElement("sub", null, "lat"), " = ", fmt(pcr.plat, 1), " kip) and its moment throughout, so it is a ", /*#__PURE__*/React.createElement("b", null, "combined axial+lateral second-order collapse"), ", which is genuinely lower than a pure-axial capacity. It also models the ", /*#__PURE__*/React.createElement("b", null, "softer uncased reach"), " below the casing tip (grout+bar EI), where the simplified check uses the stiffer cased section throughout. Both effects push P", /*#__PURE__*/React.createElement("sub", null, "cr"), " down. This is expected when significant lateral demand is present — the nonlinear number is the more conservative, more complete stability picture; the simplified φ", /*#__PURE__*/React.createElement("sub", null, "c"), "P", /*#__PURE__*/React.createElement("sub", null, "n"), " remains the code design check for pure-axial buckling."),
        /*#__PURE__*/React.createElement("div", { className: "text-[8.5px] text-slate-400 mb-2" }, "at STL=", fmt(pcr.at.STL, 0), " kip, Plat=", fmt(pcr.at.Plat, 1), " kip, Mhead=", fmt(pcr.at.Mhead || 0, 1), " kip·ft, ", pcr.at.head, " head, M-φ ", pcr.at.eiVar ? "on" : "off", " · M-φ curve held at design thrust (not re-derived per ramp step, slightly non-conservative at high Q) · recompute after input changes"),
        pcr.hpAx && /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] leading-snug mb-2 p-1.5 rounded-sm", style: { background: "#EFF4FA", color: "#16304F", border: "1px solid rgba(20,48,74,0.25)" } }, "F39: H-pile web direction set and the active case is a Group row \u2014 the P_cr ramp runs about the WEAK axis (E\u00b7I_y, p-y width d), the lower buckling load of the two axes (conservative), with the smallest row f\u2098 of the direction(s) the case loads. The biaxial check takes P_n = min(P_n,x, P_n,y)."),   // F39 (O50)
        pcr.KLeq_ft != null && /*#__PURE__*/React.createElement("div", { className: "rounded-sm border p-2.5 mb-2", style: { borderColor: "rgba(20,48,74,0.25)", background: "#fff" } },
          /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Equivalent unbraced length for a hand calc"),
          /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-relaxed mb-1.5" },
            "Invert Euler against the ", /*#__PURE__*/React.createElement("b", null, "stated cased composite EI"), " (the same EI₀ used by the AASHTO column check above) so the pair (EI, L", /*#__PURE__*/React.createElement("sub", null, "eq"), ") reproduces the soil-supported P", /*#__PURE__*/React.createElement("sub", null, "cr"), " in an ordinary column calc:"),
          /*#__PURE__*/React.createElement("div", { className: "seg text-[13px] my-1" }, /*#__PURE__*/React.createElement(Tex, { tex: `KL_{eq}=\\pi\\sqrt{EI/P_{cr}}=\\pi\\sqrt{${fmt(pcr.EI_hand/1e6,1)}\\times10^6/${fmt(pcr.Pcr,0)}}=${fmt(pcr.KLeq_ft,1)}\\text{ ft}` })),
          /*#__PURE__*/React.createElement("div", { className: "p-1.5 rounded-sm mb-1.5 text-[9.5px] leading-snug", style: { background: "rgba(47,125,79,0.09)", color: "#256436" } },
            /*#__PURE__*/React.createElement("b", null, "Use with K = 1.0."), " This is an effective length — the boundary conditions (head fixity), soil bracing, P-Δ, and section cracking are ", /*#__PURE__*/React.createElement("b", null, "already embedded"), " in P", /*#__PURE__*/React.createElement("sub", null, "cr"), " and therefore in KL", /*#__PURE__*/React.createElement("sub", null, "eq"), ". Do ", /*#__PURE__*/React.createElement("b", null, "not"), " apply an additional K (0.5, 2.0, etc.) — that would double-count. In a hand calc, take L = ", fmt(pcr.KLeq_ft, 1), " ft with K = 1.0, EI = ", fmt(pcr.EI_hand/1e6, 1), "×10⁶ kip·in²."),
          pcr.KLr != null && /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] font-mono-tech text-slate-600 mb-1" }, "equivalent slenderness KL", /*#__PURE__*/React.createElement("sub", null, "eq"), "/r = ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.KLr, 0)), " (r = ", fmt(pcr.r_gyr, 2), " in, cased section)"),
          pcr.Lphys > 0 && /*#__PURE__*/React.createElement("div", { className: "text-[9px] leading-snug", style: { color: pcr.KLeq_ft <= pcr.Lphys ? "#256436" : "#8a5a1f" } },
            "vs physical unsupported length (stickup) = ", fmt(pcr.Lphys, 1), " ft: ",
            pcr.KLeq_ft <= pcr.Lphys
              ? /*#__PURE__*/React.createElement("span", null, "L", /*#__PURE__*/React.createElement("sub", null, "eq"), " is ", /*#__PURE__*/React.createElement("b", null, "shorter"), " — soil bracing shortens the effective length below the bare stickup (bracing quantified).")
              : /*#__PURE__*/React.createElement("span", null, "L", /*#__PURE__*/React.createElement("sub", null, "eq"), " is ", /*#__PURE__*/React.createElement("b", null, "longer"), " than the stickup — instability is driven deeper than the exposed length (soft layer / cracking); review.")),
          /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1.5 leading-snug" },
            "This is an elastic-Euler-equivalent length: a linearization of the nonlinear P", /*#__PURE__*/React.createElement("sub", null, "cr"), " for a conventional cross-check, not a replacement for the ramp. It assumes flexural buckling about the solved axis. Because it is anchored to the stated cased EI₀ (secant-consistent), it is defensible in a calc package; re-anchoring to the softened collapse EI would give a different, load-dependent length.")),
        pcr.hist && pcr.hist.filter(p => !p.diverged && isFinite(p.y0)).length >= 2 && /*#__PURE__*/React.createElement("div", { "data-part": "gfx", className: "space-y-3" },
          /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 mb-0.5" }, "Head deflection vs axial thrust (pre-buckling equilibrium path)"),
            /*#__PURE__*/React.createElement(Plot, {
              data: [{ x: pcr.hist.filter(p => !p.diverged && isFinite(p.y0) && isFinite(p.Q)).map(p => Math.abs(p.y0)), y: pcr.hist.filter(p => !p.diverged && isFinite(p.y0) && isFinite(p.Q)).map(p => p.Q), mode: "lines+markers", line: { color: C.accent, width: 2 }, marker: { size: 4 },
                hoverinfo: "text", text: pcr.hist.filter(p => !p.diverged && isFinite(p.y0) && isFinite(p.Q)).map(p => "Q=" + fmt(p.Q, 0) + " kip<br>y₀=" + fmt(Math.abs(p.y0), 3) + " in<br>Mmax=" + fmt(p.Mmax, 1) + " kip·ft") },
                { x: [Math.abs(isFinite(pcr.y0_base) ? pcr.y0_base : 0)], y: [pcr.at.STL], mode: "markers", marker: { color: "#14304a", size: 8, symbol: "diamond" }, hoverinfo: "text", text: ["design STL"] }],
              layout: baseLayout({ height: 200, margin: { l: 50, r: 8, t: 8, b: 34 }, showlegend: false,
                xaxis: { title: { text: "head deflection (in)", font: { size: 9 } }, gridcolor: C.grid },
                yaxis: { title: { text: "axial thrust Q (kip)", font: { size: 9 } }, gridcolor: C.grid } }), height: 200 })),
          /*#__PURE__*/React.createElement("div", null,
            /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 mb-0.5" }, "Max moment" + (pcr.hist.some(p => p.soft != null) ? " & section softening" : "") + " vs axial thrust"),
            /*#__PURE__*/React.createElement(Plot, {
              data: [{ x: pcr.hist.filter(p => !p.diverged && isFinite(p.Q) && isFinite(p.Mmax)).map(p => p.Q), y: pcr.hist.filter(p => !p.diverged && isFinite(p.Q) && isFinite(p.Mmax)).map(p => p.Mmax), mode: "lines+markers", line: { color: C.blueprint2, width: 2 }, marker: { size: 4 }, name: "Mmax",
                hoverinfo: "text", text: pcr.hist.filter(p => !p.diverged && isFinite(p.Q) && isFinite(p.Mmax)).map(p => "Q=" + fmt(p.Q, 0) + "<br>Mmax=" + fmt(p.Mmax, 1) + " kip·ft") }].concat(
                pcr.hist.some(p => p.soft != null && isFinite(p.soft)) ? [{ x: pcr.hist.filter(p => p.soft != null && isFinite(p.soft)).map(p => p.Q), y: pcr.hist.filter(p => p.soft != null && isFinite(p.soft)).map(p => p.soft * 100), mode: "lines", line: { color: "#8a5a1f", width: 1.5, dash: "dot" }, name: "EI %", yaxis: "y2", hoverinfo: "text", text: pcr.hist.filter(p => p.soft != null && isFinite(p.soft)).map(p => "EI = " + fmt(p.soft * 100, 0) + "% of initial") }] : []),
              layout: baseLayout(Object.assign({ height: 200, margin: { l: 46, r: 38, t: 8, b: 34 }, showlegend: false,
                xaxis: { title: { text: "axial thrust Q (kip)", font: { size: 9 } }, gridcolor: C.grid },
                yaxis: { title: { text: "Mmax (kip·ft)", font: { size: 9 } }, gridcolor: C.grid } },
                pcr.hist.some(p => p.soft != null && isFinite(p.soft)) ? { yaxis2: { title: { text: "EI %", font: { size: 8 } }, overlaying: "y", side: "right", range: [0, 100], showgrid: false } } : {})), height: 200 }))),
        /*#__PURE__*/React.createElement("p", { className: "text-[8.5px] text-slate-400 mt-1.5 leading-snug" },
          "Reading the curves: the head-deflection plot steepens as Q approaches its asymptote at P", /*#__PURE__*/React.createElement("sub", null, "cr"), " — each equal thrust increment produces a growing deflection increment; the curve never reaches P", /*#__PURE__*/React.createElement("sub", null, "cr"), ", which is extracted as the hyperbolic-fit asymptote (1/a). Rising Mmax and (with M-φ on) falling EI show second-order amplification and progressive cracking feeding the instability. Collapse is a beam-column mechanism under the concurrent lateral load, not a pure Euler bifurcation."),
        /* --- buckling mode character (probed at the governing thrust) --- */
        pcr.mode && /*#__PURE__*/React.createElement("div", { className: "mt-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: pcr.mode.interior ? "rgba(138,90,31,0.08)" : "rgba(20,48,74,0.04)", color: "#334" } },
          /*#__PURE__*/React.createElement("b", null, "Buckling mode. "),
          pcr.mode.interior
            ? /*#__PURE__*/React.createElement("span", null, "Interior-bow mode — at collapse the peak deflection is at ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.mode.peakFt, 1), " ft"), " depth and the head moves only ", /*#__PURE__*/React.createElement("b", null, fmt(pcr.mode.headFrac * 100, 0), "%"), " of the peak. The pile bows out within a soft/weak reach rather than swaying at the head.")
            : /*#__PURE__*/React.createElement("span", null, "Head-sway mode — the peak deflection is at the head (peak at ", fmt(pcr.mode.peakFt, 1), " ft, head = ", fmt(pcr.mode.headFrac * 100, 0), "% of peak)."),
          /*#__PURE__*/React.createElement("span", null, " Mode shape characterized by probing the equilibrium solution at the governing thrust (there is no separate max-anywhere detector \u2014 the hyperbolic fit uses head deflection per LPile Tech Manual \u00a74.4.3, and the full deflected shape at that thrust is inspected for interior bowing)."),
          /*#__PURE__*/React.createElement("br"), /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "Note: the model never restrains head translation (only rotation, per the head-fixity setting), so this finds sway and sway-coupled interior modes. A pile head rigidly braced against sidesway by the cap/superstructure buckles at a higher load; for that truly-braced case this P", /*#__PURE__*/React.createElement("sub", null, "cr"), " is conservative.")),
        /* --- increment trace table: every actual solve in the search --- */
        pcr.trace && pcr.trace.length > 1 && /*#__PURE__*/React.createElement("div", { className: "mt-2.5" },
          /*#__PURE__*/React.createElement("div", { className: "text-[9px] font-mono-tech text-slate-500 mb-1" }, "Search increments — every nonlinear solve (bracket → bisect → P", /*#__PURE__*/React.createElement("sub", null, "cr"), ")"),
          /*#__PURE__*/React.createElement("div", { style: { maxHeight: "220px", overflowY: "auto" } },
          /*#__PURE__*/React.createElement("table", { className: "w-full text-[8.5px] font-mono-tech", style: { borderCollapse: "collapse" } },
            /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { style: { color: "#64748b", borderBottom: "1px solid #cbd5e1" } },
              ["#", "phase", "Q (kip)", "Q/P\u2092", "y₀ (in)", "y_max (in)", "peak @ (ft)", "Mmax (k·ft)", "EI %", "state"].map((h2, i) =>
                /*#__PURE__*/React.createElement("td", { key: i, className: "py-0.5 pr-1.5", style: { textAlign: i < 2 ? "left" : "right", whiteSpace: "nowrap" } }, h2)))),
            /*#__PURE__*/React.createElement("tbody", null, (() => {
              return pcr.trace.map((t, i) => {
                // phases are "ramp" (even-increment march) and "bisect"
                // (termination-boundary refinement).
                const pc = t.phase === "bisect" ? "#8a5a1f" : "#2563a5";
                // Ramp's own endpoint (non-convergence or sec 4.4.2 sign flip).
                const unstable = !!(t.diverged || t.signflip);
                return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderBottom: "1px solid #eef2f6", background: unstable ? "rgba(178,59,59,0.06)" : "transparent" } },
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5 text-slate-400" }, i + 1),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { color: pc } }, t.phase),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, fmt(t.Q, 0)),
                /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5 text-slate-500", style: { textAlign: "right" } }, "×" + fmt(t.mult, 2)),
                t.diverged
                  ? /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-1.5", colSpan: 5, style: { textAlign: "center", color: "#b23b3b" } }, "solve diverged (instability)")
                  : [/*#__PURE__*/React.createElement("td", { key: "a", className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, fmt(Math.abs(t.y0), 3)),
                     /*#__PURE__*/React.createElement("td", { key: "b", className: "py-0.5 pr-1.5", style: { textAlign: "right", fontWeight: t.ymax > Math.abs(t.y0) * 1.05 ? 700 : 400 } }, fmt(t.ymax, 3)),
                     /*#__PURE__*/React.createElement("td", { key: "c", className: "py-0.5 pr-1.5 text-slate-500", style: { textAlign: "right" } }, fmt(t.peakFt, 1)),
                     /*#__PURE__*/React.createElement("td", { key: "d", className: "py-0.5 pr-1.5", style: { textAlign: "right" } }, fmt(t.Mmax, 1)),
                     /*#__PURE__*/React.createElement("td", { key: "e", className: "py-0.5 pr-1.5 text-slate-500", style: { textAlign: "right" } }, t.soft != null ? fmt(t.soft * 100, 0) : "—")],
                /*#__PURE__*/React.createElement("td", { className: "py-0.5", style: { textAlign: "right", color: unstable ? "#b23b3b" : "#2f6f3e" } }, unstable ? "unstable" : "stable"));
              });
            })()))),
          /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 mt-1 leading-snug" }, "Rows are the even-increment thrust ramp (\u00a74.4.1). A row is flagged unstable only where the ramp itself ended: the solve stopped converging, or head deflection changed sign (\u00a74.4.2) \u2014 those points are excluded from the fit and the plot. If the ramp ended early, the final \u201cbisect\u201d row is the converged/not-converged boundary refined by bisection; it sets the last converged thrust and is not part of the hyperbolic fit. y_max in bold where the peak is below the head (interior participation). EI % is the mean secant stiffness (M-φ basis); “—” when the elastic EI basis is used.")))
    : pcr && pcr.fail ? /*#__PURE__*/React.createElement("div", { className: "text-[10px]", style: { color: "#8a6d3b" } }, "⚠ ", pcr.msg)
    : /*#__PURE__*/React.createElement("div", { className: "text-[9px] text-slate-400 mb-1" }, I.lateralSource === "py" ? "Not yet computed — runs ~30 nonlinear solves (a few seconds)." : "Requires the nonlinear p-y lateral basis (Module 02). Switch the lateral source to “Nonlinear p-y” to enable this cross-check."),
    I.lateralSource === "py" && /*#__PURE__*/React.createElement("button", { onClick: computePcr, disabled: pcr && pcr.busy,
      className: "mt-2 w-full font-mono-tech text-[10px] py-1.5 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50" },
      pcr && pcr.ok ? "Recompute P" : "Compute P", /*#__PURE__*/React.createElement("sub", null, "cr"), " (ramp Q to instability)")))), /*#__PURE__*/(I.pileType !== "iab") && /*#__PURE__*/React.createElement(Module, {
    idx: "11",
    title: "Group Effects",
    gfx: !!(I.groupEnable && r.group.enable),
    code: (r.group.capBasis === "hpile" || !!r.group.aashtoMP) && r.group.enable
      // F34 (O45): H-pile groups -- AASHTO 10.7.3.9 efficiency / block
      ? (r.group.pmSource === "rollins" ? "AASHTO 10.7.3.9 group resistance · Rollins/Reese p-multipliers" : "AASHTO 10.7.3.9 group resistance · AASHTO Table 10.7.2.4-1 p-multipliers")
      : r.group.pmSource === "rollins" ? "FHWA NHI-05-039 · Rollins/Reese p-multipliers · Converse-Labarre" : "FHWA NHI-05-039 · AASHTO Table 10.7.2.4-1 p-multipliers · Converse-Labarre",
    status: !r.group.enable || (r.group.geoGroup_pass && (r.group.blockComputed === false || r.group.block_pass) && (!r.group.upl || r.group.upl.pass)),   // PDA-M6a
    open: open[11],
    onToggle: () => toggle(11)
  }, /*#__PURE__*/React.createElement("div", {
    className: "mb-4 flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => set('groupEnable', !I.groupEnable),
    className: "relative w-11 h-6 rounded-full transition " + (I.groupEnable ? "bg-[var(--accent)]" : "bg-slate-300")
  }, /*#__PURE__*/React.createElement("span", {
    className: "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition " + (I.groupEnable ? "translate-x-5" : "")
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "text-[13px] font-medium text-[var(--ink)]"
  }, "Evaluate group effects"), /*#__PURE__*/React.createElement("div", {
    className: "text-[10px] text-slate-400"
  }, "three separate mechanisms: axial efficiency, lateral p-multipliers, block failure"))),
  I.groupEnable && /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement("div", {
      className: "text-[10px] text-slate-500 mb-3 p-2 rounded-sm bg-slate-50 border border-slate-200"
    }, "Layout, spacing, and cap loads are defined in the ", /*#__PURE__*/React.createElement("b", null, "Pile Group Workspace"), " (", /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => gotoLoadsTab(setRailTab, "group"), className: "underline text-[var(--blueprint2)]" }, "Loads & group input tab \u2192"), "). The efficiency, p-multiplier, and block-failure checks below use that layout."),
    /*#__PURE__*/React.createElement("div", {
      className: "text-[10px] font-mono-tech text-slate-500 mb-4"
    }, groupLayTxt(r.group) + ", " + r.group.Blbl + " = " + fmt(r.group.dh_in, 2) + " in" + (I.pileType === "hpile" ? " (H-pile " + (I.hpAxis === "weak" ? "d, weak-axis" : "b_f, strong-axis") + " bending: the p-y width normal to the load)" : " \u2014 f\u2098: s/B with B = casing OD (p-y width); \u03b7: s/d_h = " + fmt(r.group.sEta_dia, 2) + " (d_h = " + fmt(r.group.dEta_in, 2) + " in, bond zone)")),
    (r.group.listed || r.group.minSp) && React.createElement("div", { className: "text-[10px] text-slate-600 leading-snug mb-3", "data-pdlp": "1" },   // PDLP, PDMS
      r.group.listed ? React.createElement("div", { className: "mb-1" }, PDLP_NOTE) : null, r.group.minSp ? React.createElement("div", { style: r.group.minSp.ok ? null : { color: "#8a5a1f" } }, mpMinSpTxt(r.group.minSp)) : null),

    // === PER-PILE DISTRIBUTION BY LOAD CASE ===
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border border-slate-200 p-3 mb-3" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "Per-pile forces by load case"),
      /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 leading-snug mb-2" }, "Axial and shear on every pile for the selected group load case (rigid-cap elastic distribution). Use the selector to inspect any case; the governing pile is highlighted."),
      /*#__PURE__*/React.createElement(GroupCasesTable, { I: I })),

    // === 1. AXIAL EFFICIENCY ===
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border border-slate-200 p-3 mb-3" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? (r.group.aashtoMP ? "1 · Axial group efficiency (η) — reduces the micropile bond resistance" : "1 · Axial group efficiency (η) — reduces the H-pile static resistance") : "1 · Axial group efficiency (η) — reduces bond capacity"),
      (r.group.capBasis === "hpile" || !!r.group.aashtoMP)
        // F32 (O43): H-pile -- eta reduces the H-pile static resistance of Module 01, not the micropile bond
        // F34 (O45): eta per AASHTO 10.7.3.9 (driven piles)
        ? /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL" }, pdNL(r.group.aashtoMP ? "AASHTO LRFD 10th Ed. Art. 10.7.3.9 (micropile groups, 10.9.3.6):" : "AASHTO LRFD 10th Ed. Art. 10.7.3.9 (driven piles):", [
          ["Cohesionless soil:", "η = 1.0."],
          ["Cohesive soil:", "η is reduced only when the pile cap is not in firm contact with the ground and the soil at the surface is soft (cohesive S", /*#__PURE__*/React.createElement("sub", null, "u"), " < " + fmt(HP_SOFT_SU_KSF, 2) + " ksf, or cohesionless N60 < " + HP_SOFT_N60 + "): η = 0.65 at s = 2.5B rising linearly to 1.0 at 6B. Cap in firm contact, or cap not in contact over surface soil that is not soft: η = 1.0."],
          ["Applied to:", (r.group.aashtoMP ? "η reduces the micropile bond resistance φR" : "η reduces the H-pile static resistance φR"), /*#__PURE__*/React.createElement("sub", null, "n"), " of Module 01 (skin + tip, φ per layer)."],
          ["“Soft”:", HP_SOFT_NOTE]]))   // PDSS
        : /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 leading-snug mb-2" }, "FHWA NHI-05-039: micropiles may be treated as individual elements (η = 1.0) when center-to-center spacing ≥ 3× the bond diameter. Below that, a reduction applies (Converse-Labarre efficiency shown). This tool uses s/d\u2095 (the bond-zone diameter) for \u03b7 and \u03b8; the lateral row f\u2098 use s/B with B = the casing OD (the p-y width) (F62)."),
      (r.group.capBasis === "hpile" || !!r.group.aashtoMP) && r.group.aashto
        // F34 (O45): soil classification, cap contact and the AASHTO eta
        ? /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech rounded-sm p-1.5 mb-2 leading-relaxed", style: { background: r.group.aashto.eta < 1 ? "rgba(178,59,59,0.06)" : "rgba(47,111,62,0.06)", color: "#14304a" } },
            "Soil along the embedded length (", fmt(r.group.aashto.Z, 1), " ft): cohesive ", fmt(r.group.aashto.hClay, 1), " ft, cohesionless ", fmt(r.group.aashto.hCoh, 1), " ft → ", /*#__PURE__*/React.createElement("b", null, r.group.aashto.cohesive ? "cohesive" : "cohesionless"),
            r.group.aashto.mixed ? " (mixed profile: classified by the predominant type; a tie counts as cohesive — verify with the geotechnical engineer)" : "", /*#__PURE__*/React.createElement("br", null),
            r.group.aashto.cohesive
              ? /*#__PURE__*/React.createElement(React.Fragment, null, "Pile cap in firm contact with the ground: ", /*#__PURE__*/React.createElement("b", null, r.group.aashto.capContact ? "yes" : "no"),
                  r.group.aashto.surfClay ? "; surface soil S" : "; surface soil cohesionless", r.group.aashto.surfClay ? /*#__PURE__*/React.createElement("sub", null, "u") : null, hpSurfSoftText(r.group.aashto),   // PDSS
                  " → ", r.group.aashto.etaCase, /*#__PURE__*/React.createElement("br", null),
                  r.group.aashto.contactEff ? "η = 1.0" : "η = 0.65 + 0.35 × (s/B − 2.5)/3.5 at s/B = " + fmt(r.group.s_dia, 2) + " → η = " + fmt(r.group.aashto.eta, 3) + (r.group.aashto.below25 ? " (s < 2.5B: below the AASHTO minimum spacing; 0.65 used)" : ""))
              : "η = 1.0 (cohesionless; no block check)" + (r.group.aashto.below25 ? hpCohesionlessBelow25Text(r.group.s_dia) : ""))
        : /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech rounded-sm p-1.5 mb-2", style: { background: r.group.spacingOKforEta ? "rgba(47,111,62,0.06)" : "rgba(178,59,59,0.06)", color: "#14304a" } },
        r.group.spacingOKforEta
          ? /*#__PURE__*/React.createElement(React.Fragment, null, "✓ Spacing ", fmt(r.group.sEta_dia, 1), "× ≥ 3× " + r.group.etaBlbl + " → η = 1.0 permitted (individual elements)")
          : /*#__PURE__*/React.createElement(React.Fragment, null, "⚠ Spacing ", fmt(r.group.sEta_dia, 1), "× < 3× " + r.group.etaBlbl + " → Converse-Labarre η = ", fmt(r.group.clEff, 3), I.pileType === "hpile" ? " (θ=atan(B/s)=" : " (θ=atan(d/s)=", fmt(r.group.thetaDeg, 1), "°)")),
      (r.group.capBasis === "hpile" || !!r.group.aashtoMP)
        ? /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech mb-2" }, "η used = ", /*#__PURE__*/React.createElement("b", null, fmt(r.group.eta, 3)), (r.group.aashtoMP ? " → per-pile micropile φP" : " → per-pile H-pile φR"), /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(r.group.phiRn_single, 1), " kip (R", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(r.group.Pn_geo_single, 1), " kip) → ηφR", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", /*#__PURE__*/React.createElement("b", null, fmt(r.group.phiPn_geo_group, 1), " kip"))
        : /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech mb-2" }, "η used = ", /*#__PURE__*/React.createElement("b", null, fmt(r.group.eta, 3)), " → per-pile bond P", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(r.group.Pn_geo_single, 0), " → ", /*#__PURE__*/React.createElement("b", null, fmt(r.group.phiPn_geo_group, 0), " kip")),
      /*#__PURE__*/React.createElement(InputsUsed, { tab: "checks", setTab: setRailTab, panelTitle: "Group options",
        items: [["\u03b7 override", I.groupEtaOverride ? "on, \u03b7 = " + fmt(I.groupEta, 3) : "off", ""], ...((r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? [["Pile cap in firm contact with the ground", I.hpCapContact !== false ? "yes" : "no", ""]] : []), ...(I.pileType === "hpile" ? [["Group uplift check", I.hpGrpUpl ? "on" : "off", ""]] : [])] }),
      /*#__PURE__*/React.createElement("div", { className: "mt-2" }, /*#__PURE__*/React.createElement(CheckRow, {
        pass: r.group.geoGroup_pass,
        tex: (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? `\\eta\\,\\phi R_{n}=${fmt(r.group.phiPn_geo_group, 1)}\\text{ kip}${r.group.geoGroup_pass ? ' \\geq ' : ' < '}${hpGeoDem(r.group.wt, 0).tex}=${fmt(r.group.dem1, r.group.wt ? 1 : 0)}` : `\\phi\\eta P_{n,bond}=${fmt(r.group.phiPn_geo_group, 1)}\\text{ kip}${r.group.geoGroup_pass ? ' \\geq ' : ' < '}STL=${fmt(I.STL, 0)}`,
        note: (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? (r.group.aashtoMP ? "Per-pile micropile bond resistance (Module 01) reduced by axial group efficiency." : "Per-pile H-pile static resistance (Module 01) reduced by axial group efficiency." + (r.group.wt && r.group.wt.STL > 0 ? " The load per pile includes the pile weight (Module 01)." : "")) : "Per-pile bond reduced by axial group efficiency."
      }), React.createElement(PdWorkedIn, { I: I, items: [(r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? { mod: "01", txt: "per-pile \u03c6R_n", title: (r.group.aashtoMP ? "Geotechnical Resistance \u2014 Axial Bond" : "Geotechnical Axial \u2014 Tip + Skin (Static)") } : { mod: "01", txt: "per-pile bond P_n", title: "Geotechnical Resistance \u2014 Axial Bond" }] }))),

    // === 2. LATERAL P-MULTIPLIERS ===
    // F29 (2026-10-11): source choice (AASHTO default / legacy curve), table warnings,
    // the per-row toggle and, when on, the per-row results; off, the helper buttons.
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border border-slate-200 p-3 mb-3", id: "pd-grp-pm" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "2 · Lateral p-multipliers (f", /*#__PURE__*/React.createElement("sub", null, "m"), ") by row"),
      /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL" }, pdNL("Trailing rows shadow the soil disturbed by leading rows, mobilizing less p-y resistance.", [
        ["On:", "with ", /*#__PURE__*/React.createElement("b", null, "Apply group p-multipliers automatically"), " on, the built-in p-y analysis (Module 02) is run once per row with that row's f", /*#__PURE__*/React.createElement("sub", null, "m"), " and the governing row drives the lateral checks."],
        ["Off:", "the p-multiplier is a plain input (Module 02) and this table is a reference (or for entry in LPILE)."]])),
      /*#__PURE__*/React.createElement("div", { className: "flex items-center gap-2 flex-wrap mb-2 text-[10px] font-mono-tech" },
        /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, "f", /*#__PURE__*/React.createElement("sub", null, "m"), " source"),
        /*#__PURE__*/React.createElement("select", { className: "border border-slate-300 rounded-sm px-1.5 py-0.5 text-[10px] font-mono-tech bg-white", "aria-label": "p-multiplier source", value: r.group.pmSource, onChange: e => set('groupPmSource', e.target.value) },
          /*#__PURE__*/React.createElement("option", { value: "aashto" }, GROUP_PM_SRC_LABEL.aashto),
          /*#__PURE__*/React.createElement("option", { value: "rollins" }, GROUP_PM_SRC_LABEL.rollins))),
      r.group.pmSource === "rollins" && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(61,106,148,0.06)", border: "1px solid rgba(61,106,148,0.2)", color: "#334" } },
        /*#__PURE__*/React.createElement("b", null, "Legacy curve (kept from this project's saved data). "),
        "Same 3B / 5B anchors as AASHTO, but above 5B it ramps to f", /*#__PURE__*/React.createElement("sub", null, "m"), " = 1.0 at 6B (AASHTO keeps the 5B values). Consider AASHTO LRFD 10th Ed. Table 10.7.2.4-1. ",
        /*#__PURE__*/React.createElement("button", { type: "button", onClick: () => set('groupPmSource', "aashto"), className: "underline text-[var(--blueprint2)]" }, "Use AASHTO →")),
      r.group.pmBelowTable && r.group.pmSource === "aashto" && /*#__PURE__*/React.createElement("div", { className: "mb-2 p-2 rounded-sm text-[9px] leading-snug", style: { background: "rgba(183,121,31,0.10)", border: "1px solid rgba(183,121,31,0.35)", color: "#7a4d15" } },
        "⚠ Spacing ", fmt(r.group.s_dia, 2), "× is below 3B — outside the table. The 3B values are used; closer spacing has more shadowing, so they may be unconservative. Verify with the geotechnical engineer."),
      r.group.pmAboveTable && r.group.pmSource === "aashto" && /*#__PURE__*/React.createElement("div", { className: "mb-2 text-[9px] text-slate-500" }, "Spacing ", fmt(r.group.s_dia, 2), "× is above 5B: the 5B values are used (the table stops at 5B)."),
      // F38b (O53): with the per-row toggle on and a Group row active, the plan and the table show the
      // rows of that case's load direction(s) (x-rows = grid columns, y-rows = grid rows)
      (() => { const sets = pmViewSets(r.group.pmAuto && pyRes ? pyRes.pmAuto : null); return sets ? /*#__PURE__*/React.createElement(React.Fragment, null,
        /*#__PURE__*/React.createElement("div", { "data-part": "gfx" }, React.createElement(GroupPlan, { I: I, g: r.group, sets })),
        sets.map((s, si) => /*#__PURE__*/React.createElement("table", { key: si, className: "w-full text-[10px] font-mono-tech mb-1" },
          /*#__PURE__*/React.createElement("thead", null,
            /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", { colSpan: 2, className: "pt-1 text-[9.5px] text-[var(--blueprint)]" }, pmSetTitle(s))),
            /*#__PURE__*/React.createElement("tr", { className: "text-slate-400" },
            /*#__PURE__*/React.createElement("td", { className: "pr-3" }, s.axis + "-row (from lead)"), /*#__PURE__*/React.createElement("td", null, "p-multiplier f", /*#__PURE__*/React.createElement("sub", null, "m")))),
          /*#__PURE__*/React.createElement("tbody", null, s.rows.map((p, i) => {
            const selRow = (!s.explicit && r.capDist && r.capDist.sel && !(Array.isArray(I.groupPiles) && I.groupPiles.length)) ? pmSetRowOfPile(s, r.capDist.sel.id) : null;
            const isSelRow = selRow === p.row;
            return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: isSelRow ? "rgba(201,98,46,0.10)" : "transparent" } },
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-3 text-slate-500" }, s.axis + "-row " + p.row + (p.row === 1 ? " (leading)" : p.row === s.rows.length && s.rows.length > 1 ? " (trailing)" : ""), (Array.isArray(I.groupPiles) && I.groupPiles.length) ? "" : " — " + pmDirRowPiles(s, p.row, s.nR, s.nC).map(id => "P" + id).join(", "), isSelRow ? /*#__PURE__*/React.createElement("span", { className: "ml-1 text-[7.5px] px-1 py-0.5 rounded-sm text-white align-middle", style: { background: "var(--accent)" } }, "DESIGN PILE") : null),
            /*#__PURE__*/React.createElement("td", { className: "py-0.5 font-bold", style: { color: "#14304a" } }, fmt(p.fm, 2)));
          }))))) : null; })(),
      !(r.group.pmAuto && pyRes && pmViewSets(pyRes.pmAuto)) && /*#__PURE__*/React.createElement("div", { "data-part": "gfx" }, React.createElement(GroupPlan, { I: I, g: r.group })), !(r.group.pmAuto && pyRes && pmViewSets(pyRes.pmAuto)) && /*#__PURE__*/React.createElement("table", { className: "w-full text-[10px] font-mono-tech mb-1" },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", { className: "text-slate-400" },
          /*#__PURE__*/React.createElement("td", { className: "pr-3", title: "y-rows: the grid rows; y-row 1 = the row at the largest y (as for +V_y)" }, "y-row (from lead)"), /*#__PURE__*/React.createElement("td", null, "p-multiplier f", /*#__PURE__*/React.createElement("sub", null, "m")))),
        /*#__PURE__*/React.createElement("tbody", null, r.group.pMultipliers.map((p, i) => {
          // F60 (O54): the design pile's row counted from the leading row, as the V_y rows are
          // (y-row 1 = the grid row at the largest y; generated grid, pile id = row-major from y = 0)
          const selRow = (r.capDist && r.capDist.sel && r.group.nCols > 0) ? r.group.pMultipliers.length - Math.floor((r.capDist.sel.id - 1) / r.group.nCols) : null;
          const isSelRow = selRow === p.row;
          return /*#__PURE__*/React.createElement("tr", { key: i, style: { borderTop: "1px solid #eef2f6", background: isSelRow ? "rgba(201,98,46,0.10)" : "transparent" } },
          /*#__PURE__*/React.createElement("td", { className: "py-0.5 pr-3 text-slate-500" }, "y-row " + p.row + (p.row === 1 ? " (leading, largest y)" : ""), isSelRow ? /*#__PURE__*/React.createElement("span", { className: "ml-1 text-[7.5px] px-1 py-0.5 rounded-sm text-white align-middle", style: { background: "var(--accent)" } }, "DESIGN PILE") : null),
          /*#__PURE__*/React.createElement("td", { className: "py-0.5 font-bold", style: { color: "#14304a" } }, fmt(p.fm, 2)));
        }))),
      /*#__PURE__*/React.createElement("p", { className: "text-[9px] text-slate-400 mt-1 leading-snug" }, "At " + fmt(r.group.s_dia, 1) + "× spacing (avg f", "" , /*#__PURE__*/React.createElement("sub", null, "m"), " = " + fmt(r.group.pmAvg, 2) + "). ",
        r.group.pmSource === "rollins" ? "Legacy curve: values interpolated between the 3× and 5× anchor sets; from 5× to 6× ramped to 1.0 (isolated piles)." : "AASHTO LRFD 10th Ed. Table 10.7.2.4-1: 3B 0.80 / 0.40 / 0.30, 5B 1.00 / 0.85 / 0.70 for row 1 / 2 / 3+; linear between 3B and 5B; 5B values above 5B."),
      /*#__PURE__*/React.createElement(PmAutoToggle, { I: I, set: set, where: "11" }),
      r.group.pmAuto && pyRes && pyRes.pmAuto ? /*#__PURE__*/React.createElement(PmRowTable, { info: pyRes.pmAuto })
      : /*#__PURE__*/React.createElement(React.Fragment, null,
      /*#__PURE__*/React.createElement("div", { className: "mt-2 flex items-center gap-2 flex-wrap" },
        /*#__PURE__*/React.createElement("button", { onClick: () => { set('pyPM', +r.group.pmAvg.toFixed(2)); gotoModule(2, "02"); },
          className: "font-mono-tech text-[9.5px] px-2.5 py-1 rounded-sm text-white hover:opacity-90", style: { background: "var(--blueprint2)" } },
          "→ Apply avg f", /*#__PURE__*/React.createElement("sub", null, "m"), " = ", fmt(r.group.pmAvg, 2), " to lateral analysis (Module 02)"),
        r.group.nRows > 1 && /*#__PURE__*/React.createElement("button", { onClick: () => { set('pyPM', +r.group.pMultipliers[0].fm.toFixed(2)); gotoModule(2, "02"); },
          className: "font-mono-tech text-[9.5px] px-2 py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50" }, "use leading row ", fmt(r.group.pMultipliers[0].fm, 2)),
        r.group.nRows > 1 && /*#__PURE__*/React.createElement("button", { onClick: () => { set('pyPM', +r.group.pMultipliers[r.group.nRows - 1].fm.toFixed(2)); gotoModule(2, "02"); },
          className: "font-mono-tech text-[9.5px] px-2 py-1 rounded-sm border border-[var(--blueprint2)] text-[var(--blueprint2)] hover:bg-slate-50" }, "use trailing row ", fmt(r.group.pMultipliers[r.group.nRows - 1].fm, 2)),
        Math.abs((I.pyPM || 1) - r.group.pmAvg) < 0.005 ? /*#__PURE__*/React.createElement("span", { className: "text-[9px] font-mono-tech", style: { color: "#256436" } }, "✓ currently applied") : /*#__PURE__*/React.createElement("span", { className: "text-[9px] font-mono-tech text-slate-400" }, "Module 02 p-mult currently ", fmt(I.pyPM || 1, 2))),
      /*#__PURE__*/React.createElement("p", { className: "text-[8px] text-slate-400 mt-1 leading-snug" }, "Helpers (toggle off): copy one value into the p-multiplier field (input rail, Lateral analysis). A single value reduces every depth's p-y uniformly for one pile; the automatic per-row option above runs every row instead."))),

    // === 3. BLOCK FAILURE ===
    /*#__PURE__*/React.createElement("div", { className: "rounded-sm border border-slate-200 p-3 mb-2" },
      /*#__PURE__*/React.createElement("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1" }, "3 · Block failure / equivalent pier"),
      // F51 (O51): advisory -- softer cohesive layer below the toe within 2 B_g (no check, no status)
      ((r.group.capBasis === "hpile" || !!r.group.aashtoMP) && r.group.aashto && r.group.aashto.weakBelow) ? /*#__PURE__*/React.createElement("div", { className: "p-2 mb-2 rounded-sm text-[9.5px] leading-snug", style: { background: "rgba(201,98,46,0.08)", border: "1px solid rgba(201,98,46,0.35)", color: "#7a4d15" } }, "⚠ ", hpWeakBelowText(r.group.aashto.weakBelow)) : null,
      // F32 (O43) / F34 (O45): H-pile -- AASHTO 10.7.3.9 block failure in cohesive soil (computed);
      // cohesionless: no block check (eta = 1.0). The micropile grout-bond block is not used for H-piles.
      (r.group.capBasis === "hpile" || !!r.group.aashtoMP) ? (r.group.blockComputed ? /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 leading-snug mb-2" }, "AASHTO LRFD 10th Ed. Art. 10.7.3.9, pile group in cohesive soil (Eqs. C10.7.3.9-1 to -3; φ", /*#__PURE__*/React.createElement("sub", null, "g"), "): block resistance R", /*#__PURE__*/React.createElement("sub", null, "g"), " = (2X + 2Y)·Z·S̄", /*#__PURE__*/React.createElement("sub", null, "u"), " + X·Y·N", /*#__PURE__*/React.createElement("sub", null, "c"), "·S", /*#__PURE__*/React.createElement("sub", null, "u,base"), "; N", /*#__PURE__*/React.createElement("sub", null, "c"), " = 5(1 + Z/5X)(1 + X/5Y) for Z/X ≤ 2.5, 7.5(1 + X/5Y) above (≤ 9). Group resistance = min(η·Σφ", /*#__PURE__*/React.createElement("sub", null, "stat"), "R", /*#__PURE__*/React.createElement("sub", null, "n"), ", φ", /*#__PURE__*/React.createElement("sub", null, "g"), "·R", /*#__PURE__*/React.createElement("sub", null, "g"), ") vs the total factored group demand. S̄", /*#__PURE__*/React.createElement("sub", null, "u"), " is averaged over the embedded length with cohesionless layers counted as S", /*#__PURE__*/React.createElement("sub", null, "u"), " = 0, and the base term is used only when the toe is in a cohesive layer (conservative for mixed profiles)."),
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech leading-relaxed", style: { color: "#334155" } },
          "X × Y = ", fmt(r.group.blk.X, 2), " × ", fmt(r.group.blk.Y, 2), " ft (c/c + B), Z = ", fmt(r.group.blk.Z, 1), " ft, Z/X = ", fmt(r.group.blk.ZX, 2), ", N", /*#__PURE__*/React.createElement("sub", null, "c"), " = ", fmt(r.group.blk.Nc, 3),
          /*#__PURE__*/React.createElement("br", null),
          "S̄", /*#__PURE__*/React.createElement("sub", null, "u"), " = ", fmt(r.group.aashto.SuAvg, 3), " ksf, S", /*#__PURE__*/React.createElement("sub", null, "u,base"), " = ", fmt(r.group.aashto.SuBase, 3), " ksf", r.group.aashto.toeClay ? "" : " (toe in a cohesionless layer: base not credited)",
          /*#__PURE__*/React.createElement("br", null),
          "R", /*#__PURE__*/React.createElement("sub", null, "g"), " = ", fmt(r.group.blk.Rside, 1), " + ", fmt(r.group.blk.Rbase, 1), " = ", /*#__PURE__*/React.createElement("b", null, fmt(r.group.Pn_block, 1), " kip"), "; φ", /*#__PURE__*/React.createElement("sub", null, "g"), "R", /*#__PURE__*/React.createElement("sub", null, "g"), " = ", fmt(r.group.blk.phi, 2), " × ", fmt(r.group.Pn_block, 1), " = ", fmt(r.group.phiBlock, 1), " kip",
          /*#__PURE__*/React.createElement("br", null),
          "η·Σφ", /*#__PURE__*/React.createElement("sub", null, "stat"), "R", /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(r.group.eta, 3), " × ", r.group.nPiles, " × ", fmt(r.group.phiRn_single, 1), " = ", fmt(r.group.phiEtaSum, 1), " kip → ",
          /*#__PURE__*/React.createElement("b", { style: { color: r.group.blockGoverns ? "#b23b3b" : "#2f6f3e" } }, r.group.blockGoverns ? "BLOCK governs" : "individual piles govern")),
        /*#__PURE__*/React.createElement("div", { className: "mt-2" }, /*#__PURE__*/React.createElement(CheckRow, {
          pass: r.group.block_pass,
          tex: `\\min(\\eta\\,\\Sigma\\phi R_n,\\ \\phi_g R_g)=${fmt(r.group.phiGroupBond, 0)}\\text{ kip}${r.group.block_pass ? ' \\geq ' : ' < '}${hpGrpDemTex(r.group)}=${fmt(r.group.groupDemand, 0)}\\text{ kip}`,
          note: "Group resistance (AASHTO 10.7.3.9, cohesive soil) vs total factored group demand" + hpGrpDemTxt(r.group) + ". φ_g = " + fmt(r.group.blk.phi, 2) + (r.group.aashtoMP ? " (Table 10.5.5.2.5-1, block failure in clay" + (r.group.blk.mg ? ", \u00d7 0.80 for marginal ground, 10.5.5.2.5" : "") + ")." : " (Table 10.5.5.2.3-1, block failure in clay).")
        })))
      : /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { className: "p-2 rounded-sm text-[9.5px] leading-snug pdNL", style: { background: "rgba(47,111,62,0.06)", border: "1px solid rgba(47,111,62,0.25)", color: "#1f4d2b" } }, pdNL(
          "Not required — cohesionless soil.", [
          ["AASHTO LRFD 10th Ed. Art. 10.7.3.9:", (r.group.aashtoMP ? "for micropile groups (10.9.3.6) in cohesionless soil η = 1.0 and the group resistance is the sum of the individual resistances; there is no block check." : "for driven pile groups in cohesionless soil η = 1.0 and the group resistance is the sum of the individual resistances; there is no block check.")],
          ["Not checked here:", "a group in a strong layer over a weaker compressible layer, and group settlement."]], { act: ["Confirm with the geotechnical engineer: a group over a weaker compressible layer and group settlement."] })),
        /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech leading-relaxed mt-2", style: { color: "#334155" } },
          "block footprint ≈ ", fmt(r.group.Bx_ft, 1), " × ", fmt(r.group.By_ft, 1), (r.group.aashtoMP ? " ft (c/c + B); Σ individual micropile φP" : " ft (c/c + B); Σ individual H-pile φR"), /*#__PURE__*/React.createElement("sub", null, "n"), " = ", fmt(r.group.sumPhiIndiv, 0), " kip; total factored group demand ", fmt(r.group.groupDemand, 0), " kip")))
      : /*#__PURE__*/React.createElement(React.Fragment, null,
      /*#__PURE__*/React.createElement("p", { className: "text-[9.5px] text-slate-600 leading-snug mb-2" }, "At tight spacing the group can fail as one monolithic block rather than as individual piles. The block's perimeter bond capacity is compared to the sum of individual capacities; the lesser governs the group. Group settlement is typically a geotechnical-report item and is not computed here."),
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech leading-relaxed", style: { color: "#334155" } },
        "block footprint ≈ ", fmt(r.group.Bx_ft, 1), " × ", fmt(r.group.By_ft, 1), " ft, perimeter ", fmt(r.group.blockPerim_ft, 1), " ft, depth ", fmt(r.group.Lb_block, 0), " ft",
        /*#__PURE__*/React.createElement("br", null),
        "block bond Pn = ", /*#__PURE__*/React.createElement("b", null, fmt(r.group.Pn_block, 0), " kip"), " vs Σ individual = ", fmt(r.group.sumIndiv, 0), " kip → ",
        /*#__PURE__*/React.createElement("b", { style: { color: r.group.blockGoverns ? "#b23b3b" : "#2f6f3e" } }, r.group.blockGoverns ? "BLOCK governs" : "individuals govern")),
      /*#__PURE__*/React.createElement("div", { className: "mt-2" }, /*#__PURE__*/React.createElement(CheckRow, {
        pass: r.group.block_pass,
        tex: `\\phi P_{n,group}=${fmt(r.group.phiGroupBond, 0)}\\text{ kip}${r.group.block_pass ? ' \\geq ' : ' < '}\\Sigma STL=${fmt(r.group.groupDemand, 0)}\\text{ kip}`,
        note: "Group capacity = min(block, Σ individual × η) vs total factored group demand."
      })))),
    r.group.upl && r.group.upl.hp && /*#__PURE__*/React.createElement("div", { className: "mt-3", "data-pdhu": "1" },   // PDHU: H-pile group uplift
      /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL" }, pdNL("Group uplift, AASHTO LRFD 10th Ed. Art. 10.7.3.11 (Eqs. 10.7.3.11-1, -2):", [
        ["Resistance:", "the lesser of the sum of the single-pile uplift resistances (Module 01) and the block, \u03c6_ug = 0.50 (Table 10.5.5.2.3-1)."],
        ...hpGrpUplNotes(r.group.upl).map(t => ["", t])])),
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech leading-relaxed", style: { color: "#334155" } }, ...hpGrpUplLines(r.group).map((t, i) => /*#__PURE__*/React.createElement("div", { key: "u" + i }, t))),
      /*#__PURE__*/React.createElement(CheckRow, { pass: r.group.upl.pass, tex: `\\min(n\\phi_{up}R_{s},\\ \\phi_{ug}R_{ug})=${fmt(r.group.upl.phiR, 1)}\\text{ kip}${r.group.upl.pass ? ' \\geq ' : ' < '}${r.group.upl.byGrp ? 'T_{u,group}' : 'nT_u'}=${fmt(r.group.upl.demand, 1)}\\text{ kip}`, note: (r.group.upl.blockGoverns ? "Block governs" : "Single piles govern") + "; T_u and \u03c6_up R_s per pile from Module 01." })),
    r.group.upl && !r.group.upl.hp && /*#__PURE__*/React.createElement("div", { className: "mt-3" },   // PDA-M6a: group uplift
      /*#__PURE__*/React.createElement("div", { className: "text-[9.5px] text-slate-600 leading-snug mb-2 pdNL" }, pdNL("Group uplift, AASHTO LRFD 10th Ed. 10.9.3.8 → 10.7.3.11 (Eqs. 10.7.3.11-1, -2):", [
        ["Resistance:", "the lesser of the sum of the individual uplift resistances and the block, φ_ug = " + fmt(r.group.upl.phiUg, 2) + " (Table 10.5.5.2.5-1" + (r.group.upl.mg ? ", 0.50 × 0.80 for marginal ground, 10.5.5.2.5" : "") + ")."],
        ["Block weight", "W_g: the soil block only (piles and cap neglected), at the buoyant unit weight γ − 62.4 pcf throughout, since the groundwater level is not an input (conservative); γ is the thickness-weighted layer γ over Z, 120 pcf for a layer without one."]])),
      /*#__PURE__*/React.createElement("div", { className: "text-[10px] font-mono-tech leading-relaxed", style: { color: "#334155" } },
        r.group.upl.coh ? ["X \u00d7 Y \u00d7 Z = ", fmt(r.group.upl.X, 2), " \u00d7 ", fmt(r.group.upl.Y, 2), " \u00d7 ", fmt(r.group.upl.Z, 1), " ft; side (2XZ + 2YZ)S\u0304u = ", fmt(r.group.upl.Rside, 1), " kip (S\u0304u = ", fmt(r.group.upl.SuAvg, 3), " ksf); "] : ["1H:4V block from the toe: base ", fmt(r.group.upl.X, 2), " \u00d7 ", fmt(r.group.upl.Y, 2), " ft, top ", fmt(r.group.upl.Xt, 2), " \u00d7 ", fmt(r.group.upl.Yt, 2), " ft, Z = ", fmt(r.group.upl.Z, 1), " ft, V = ", fmt(r.group.upl.Vblk, 0), " ft\u00b3; "],
        "W", /*#__PURE__*/React.createElement("sub", null, "g"), " = ", fmt(r.group.upl.gamB, 4), " \u00d7 ", fmt(r.group.upl.Vblk, 0), " = ", fmt(r.group.upl.Wg, 1), " kip; \u03c6", /*#__PURE__*/React.createElement("sub", null, "ug"), "R", /*#__PURE__*/React.createElement("sub", null, "ug"), " = ", fmt(r.group.upl.phiUg, 2), " \u00d7 ", fmt(r.group.upl.Rug_blk, 1), " = ", fmt(r.group.upl.phiBlk, 1), " kip; n\u03c6", /*#__PURE__*/React.createElement("sub", null, "up"), "R", /*#__PURE__*/React.createElement("sub", null, "up"), " = ", r.group.nPiles, " \u00d7 ", fmt(r.tension.phiPn_up, 1), " = ", fmt(r.group.upl.phiSum, 1), " kip \u2192 ", /*#__PURE__*/React.createElement("b", null, r.group.upl.blockGoverns ? "block governs" : "individual piles govern")),
      /*#__PURE__*/React.createElement(CheckRow, { pass: r.group.upl.pass, tex: `\\min(n\\phi_{up}R_{up},\\ \\phi_{ug}R_{ug})=${fmt(r.group.upl.phiR, 0)}\\text{ kip}${r.group.upl.pass ? ' \\geq ' : ' < '}nT_u=${fmt(r.group.upl.demand, 0)}\\text{ kip}`, note: "T_u per pile from Module 09; \u03c6_up R_up per pile from Module 09." })),
    /*#__PURE__*/React.createElement(CapResults, { cap: r.capDist, g: r.group, I: I, set: set })
  )),
  /*#__PURE__*/React.createElement("footer", {
    className: "text-[10px] text-slate-400 font-mono-tech leading-relaxed pt-2 pb-10"
  }, I.pileType === "iab" ? "Computed checks mirror the MassDOT Bridge Manual Part I \u00a73.10 Simplified Method and AASHTO LRFD. This tool is a design aid only \u2014 results must be independently verified and sealed by a licensed Professional Engineer. Tabulated Pu values are MassDOT's published table values; the Tier-2 p-y solves are supplementary and should be verified against a project-specific LPILE analysis before sealing." : "Computed checks mirror AASHTO LRFD BDS 10th Ed. and FHWA NHI-05-039 methodology. This tool is a design aid only — results must be independently verified and sealed by a licensed Professional Engineer. Bond values shown are preliminary (Table C10.9.3.5.2-1) and must be confirmed by load testing."))), /*#__PURE__*/React.createElement("div", { className: "pd-foot no-print" },   // PDLY: as the Steel Bridge app's footer bar
    /*#__PURE__*/React.createElement("span", null, "Pile Designer \u00b7 ", pdCodeLine(I), " \u00b7 units: kip, ft, in, ksi \u00b7 by Mario Lococo"),
    /*#__PURE__*/React.createElement("span", null, "Design aid \u2014 independent verification by a licensed engineer required"))), /*#__PURE__*/React.createElement(DocsModal, {
    open: docsOpen,
    onClose: () => setDocsOpen(false)
  }), /*#__PURE__*/React.createElement(GroupModal, {
    open: groupModalOpen,
    onClose: () => setGroupModalOpen(false),
    I: I, set: set, cap: r.capDist, g: r.group
  }), /*#__PURE__*/React.createElement(PhiInfoModal, {
    open: phiInfo.open,
    onClose: () => setPhiInfo({ open: false, key: null }),
    focusKey: phiInfo.key, I: I, set: set
  }), /*#__PURE__*/React.createElement(SoilModal, {
    open: soilModalOpen,
    onClose: () => setSoilModalOpen(false),
    I: I, set: set
  })));
}
/* HOC (2026-11-10, engineer decision: the hand-off card on the Project tab in every tool): Receive / Send. The buttons are the ones that
   were in the Title block (Use / Share), the Loads & group panel (pfxPull, pfxImp, pfxFile, pxrSend) and the Integral abutment panel
   (pfxPullIab, pfxImpIab, pfxFileIab, pxrSendIab): the same ids, titles and handlers; the integral-abutment set is shown in that mode.
   Status: PileFoundationXfer.refreshBar fills #pfxSt (the marker's isNew); "Last received": PileFoundationXfer.sourceLine; "Last sent":
   bridgeSuite.v1.pileResults when this tool sent it (read only). Display only. */
