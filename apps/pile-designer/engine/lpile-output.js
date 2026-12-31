/* apps/pile-designer/engine/lpile-output.js — reads LPILE output files. */
/* ============================================================
   LPILE output parser.
   Takes raw text (from a .lpo/.txt file, or text extracted from a PDF)
   and pulls the depth/deflection/moment/shear data table plus summary
   quantities. Designed to be tolerant of column spacing and to FAIL
   LOUDLY (return what it found + warnings) rather than guess silently.
============================================================ */
// F52 (O7, 2026-10-12): an LPILE output with several load cases. parseLpileText() still returns
// the FIRST case at the top level (summary / records / source / inputs, exactly as before);
// lpileAddCases() adds out.cases (every case, case 1 = that same top-level data) and out.caseSel
// (0 = the first case) when the file has two or more "Computed Values of Pile Loading and
// Deflection" blocks. lpileWithCase() puts the picked case (or the envelope) at the top level, so
// every existing reader (apply Mmax, reconciliation, LPILE graphs) uses the pick. A single-case
// file is unchanged (no cases / caseSel keys).
function lpileCaseBlocks(raw) {
  const re = /Computed Values of Pile Loading and Deflection/gi;
  const at = [];
  let m;
  while ((m = re.exec(raw)) !== null) at.push(m.index);
  if (at.length < 2) return null;
  return at.map((a, i) => raw.slice(a, i + 1 < at.length ? at[i + 1] : raw.length));
}
function lpileCaseLoads(block) {
  const j = block.replace(/\u00a0/g, " ");
  const g = re => { const m = j.match(re); return m ? Number(m[1].replace(/,/g, "")) : null; };
  const no = g(/Load Case (?:Number|No\.?)\s*([0-9]+)/i);
  const shr = g(/Shear force at pile head\s*=\s*([\-0-9.eE+,]+)\s*lbs/i);
  const ax = g(/Axial thrust load on pile head\s*=\s*([\-0-9.eE+,]+)\s*lbs/i);
  return { no, shear_kip: shr != null && isFinite(shr) ? shr / 1000 : null, axial_kip: ax != null && isFinite(ax) ? ax / 1000 : null };
}
function lpileAddCases(out, raw) {
  if (!out || !out.ok || typeof raw !== "string") return out;
  const blocks = lpileCaseBlocks(raw.replace(/\u00a0/g, " "));
  if (!blocks) return out;
  const top = out.inputs || {};
  const cases = blocks.map((b, i) => {
    const ld = lpileCaseLoads(b);
    const label = "Load case " + (ld.no != null ? ld.no : i + 1);
    if (i === 0) return { label, ok: true, source: out.source, summary: out.summary, records: out.records, warnings: (out.warnings || []).slice(), loads: { shear_kip: top.shear_kip, axial_kip: top.axial_kip }, V: ld.shear_kip, P: ld.axial_kip };
    const c = parseLpileText(b);
    return { label, ok: !!c.ok, source: c.source, summary: c.summary, records: c.records, warnings: c.warnings,
      loads: { shear_kip: ld.shear_kip, axial_kip: ld.axial_kip }, V: ld.shear_kip, P: ld.axial_kip };
  });
  out.cases = cases;
  out.caseSel = 0;
  return out;
}
// the parse with case `sel` (index, or "env" = envelope of all cases) at the top level
function lpileWithCase(lp, sel) {
  if (!lp || !Array.isArray(lp.cases) || lp.cases.length < 2) return lp;
  const okc = lp.cases.map((c, i) => ({ c, i })).filter(x => x.c.ok && x.c.summary && isFinite(x.c.summary.Mmax));
  if (sel === "env") {
    if (!okc.length) return lp;
    const by = k => okc.reduce((b, x) => (x.c.summary[k] != null && (b == null || Math.abs(x.c.summary[k]) > Math.abs(b.c.summary[k]))) ? x : b, null);
    const gM = by("Mmax"), gY = by("ymax"), gV = by("Vmax");
    const sm = gM.c.summary;
    const summary = Object.assign({}, sm, {
      ymax: gY ? gY.c.summary.ymax : sm.ymax, Vmax: gV ? gV.c.summary.Vmax : sm.Vmax,
      envelope: { n: okc.length, M: gM.c.label, y: gY ? gY.c.label : null, V: gV ? gV.c.label : null }
    });
    return Object.assign({}, lp, { caseSel: "env", source: gM.c.source, summary, records: gM.c.records, warnings: gM.c.warnings || [],
      inputs: Object.assign({}, lp.inputs, gM.c.loads) });
  }
  const i = Math.max(0, Math.min(lp.cases.length - 1, parseInt(sel, 10) || 0));
  const c = lp.cases[i];
  if (!c || !c.ok) return lp;
  return Object.assign({}, lp, { caseSel: i, source: c.source, summary: c.summary, records: c.records, warnings: c.warnings || [],
    inputs: Object.assign({}, lp.inputs, c.loads) });
}
function parseLpileText(raw) {
  const out = {
    ok: false,
    rows: [],
    warnings: [],
    summary: {},
    unitsHint: null,
    rawLines: 0,
    source: null
  };
  if (!raw || typeof raw !== "string") {
    out.warnings.push("No text provided.");
    return out;
  }
  const lines = raw.split(/\r?\n/);
  out.rawLines = lines.length;
  const joined = raw.replace(/\u00a0/g, " ");
  const grabNum = re => {
    const m = joined.match(re);
    return m ? Number(m[1].replace(/,/g, "")) : null;
  };

  // ---- Strategy 1 (preferred): LPILE's own Output Summary lines ----
  const Mmax_raw = grabNum(/Maximum bending moment\s*=\s*([\-0-9.eE+]+)\s*(?:in[\- ]?lbs?|inch[\- ]?lbs?|in[\- ]?kips?|kip[\- ]?in|kip[\- ]?ft)/i);
  const Mmax_units = (joined.match(/Maximum bending moment\s*=\s*[\-0-9.eE+]+\s*(in[\- ]?lbs?|inch[\- ]?lbs?|in[\- ]?kips?|kip[\- ]?in|kip[\- ]?ft)/i) || [])[1] || null;
  const zMmax = grabNum(/Depth of maximum bending moment\s*=\s*([\-0-9.eE+]+)\s*(?:ft|feet)/i);
  const Vmax_raw = grabNum(/Maximum shear force\s*=\s*([\-0-9.eE+]+)\s*(?:lbs?|kips?)/i);
  const Vmax_units = (joined.match(/Maximum shear force\s*=\s*[\-0-9.eE+]+\s*(lbs?|kips?)/i) || [])[1] || null;
  const yhead = grabNum(/(?:Pile-head deflection|Maximum pile-head deflection)\s*=\s*([\-0-9.eE+]+)\s*(?:in|inch|inches)/i);
  const momToKipFt = (val, u) => {
    if (val == null) return null;
    const uu = (u || "").toLowerCase().replace(/\s/g, "");
    if (/in-?lbs?|inch-?lbs?/.test(uu)) return val / 12000;
    if (/in-?kips?|kip-?in/.test(uu)) return val / 12;
    if (/kip-?ft/.test(uu)) return val;
    return val;
  };
  const shrToKip = (val, u) => {
    if (val == null) return null;
    const uu = (u || "").toLowerCase();
    if (/lbs?/.test(uu) && !/kip/.test(uu)) return val / 1000;
    return val;
  };
  if (Mmax_raw != null) {
    out.ok = true;
    out.source = "summary";
    out.inputs = extractLpileInputs(raw);
    out.summary = {
      Mmax_native: Mmax_raw,
      Mmax_units: Mmax_units,
      Mmax: Math.abs(momToKipFt(Mmax_raw, Mmax_units)),
      zMmax: zMmax,
      Vmax: Vmax_raw != null ? Math.abs(shrToKip(Vmax_raw, Vmax_units)) : null,
      ymax: yhead != null ? Math.abs(yhead) : null,
      fixity: null
    };
    if (!/kip-?ft/i.test(Mmax_units || "")) out.warnings.push("Moment reported in " + (Mmax_units || "unknown units") + "; converted to " + fmt(out.summary.Mmax, 2) + " kip-ft.");
    const tbl = extractLpileTable(lines);
    if (tbl.records.length >= 3) {
      out.records = tbl.records;
      out.summary.fixity = tbl.fixity;
      out.summary.nRows = tbl.records.length;
      out.summary.depthRange = [tbl.records[0].depth, tbl.records[tbl.records.length - 1].depth];
    }
    return out;
  }

  // ---- Strategy 2 (fallback): parse the pile-response data table ----
  const tbl = extractLpileTable(lines);
  if (tbl.records.length < 3) {
    out.warnings.push("Could not find LPILE summary lines or a pile-response data table.");
    return out;
  }
  out.ok = true;
  out.source = "table";
  out.inputs = extractLpileInputs(raw);
  out.records = tbl.records;
  out.summary = {
    Mmax: tbl.Mmax_kipft,
    Mmax_native: tbl.Mmax_native,
    Mmax_units: tbl.momUnits,
    zMmax: tbl.zMmax,
    ymax: tbl.ymax,
    Vmax: tbl.Vmax_kip,
    fixity: tbl.fixity,
    nRows: tbl.records.length,
    depthRange: [tbl.records[0].depth, tbl.records[tbl.records.length - 1].depth]
  };
  tbl.warnings.forEach(w => out.warnings.push(w));
  return out;
}
function extractLpileTable(lines) {
  const res = {
    records: [],
    warnings: [],
    Mmax_kipft: 0,
    Mmax_native: 0,
    zMmax: 0,
    ymax: 0,
    Vmax_kip: 0,
    fixity: null,
    momUnits: null
  };
  let start = -1,
    momUnits = "in-lbs",
    shearUnits = "lbs";
  for (let i = 0; i < lines.length; i++) {
    if (/Computed Values of Pile Loading and Deflection/i.test(lines[i])) {
      start = i;
      break;
    }
  }
  if (start < 0) {
    for (let i = 0; i < lines.length; i++) {
      if (/\bDepth\b/i.test(lines[i]) && /Moment/i.test(lines[i]) && /Shear/i.test(lines[i])) {
        start = i;
        break;
      }
    }
  }
  if (start < 0) return res;
  for (let i = start; i < Math.min(start + 14, lines.length); i++) {
    const L = lines[i].toLowerCase();
    if (/in-?lbs|inch-?lbs/.test(L)) momUnits = "in-lbs";else if (/in-?kips|kip-?in/.test(L)) momUnits = "kip-in";else if (/kip-?ft/.test(L)) momUnits = "kip-ft";
    if (/\bkips\b/.test(L)) shearUnits = "kips";
  }
  res.momUnits = momUnits;
  const momFactor = momUnits === "in-lbs" ? 1 / 12000 : momUnits === "kip-in" ? 1 / 12 : 1;
  const shearFactor = shearUnits === "kips" ? 1 : 1 / 1000;
  const numRe = /^[\s]*[-+]?[0-9][0-9.,]*(?:[eE][-+]?[0-9]+)?\b/;
  let started = false,
    blanks = 0;
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    if (/Output Summary|Summary of Pile-head|analysis ended/i.test(line)) {
      if (started) break;
    }
    const toks = line.trim().split(/\s+/);
    const nums = toks.map(t => {
      const v = Number(t.replace(/[^0-9eE+\-.]/g, ""));
      return /[0-9]/.test(t) && isFinite(v) ? v : NaN;
    });
    const validCount = nums.filter(n => !isNaN(n)).length;
    if (numRe.test(line) && validCount >= 4 && !isNaN(nums[0]) && nums[0] >= 0 && nums[0] < 1000) {
      res.records.push({
        depth: nums[0],
        defl: nums[1],
        mom: nums[2] * momFactor,
        shear: nums[3] * shearFactor,
        mom_native: nums[2]
      });
      started = true;
      blanks = 0;
    } else if (started) {
      blanks++;
      if (blanks > 2) break;
    }
  }
  if (res.records.length < 3) {
    res.records = [];
    return res;
  }
  let Mmax = 0,
    zM = 0,
    ym = 0,
    Vm = 0;
  res.records.forEach(r => {
    if (Math.abs(r.mom) > Math.abs(Mmax)) {
      Mmax = r.mom;
      zM = r.depth;
      res.Mmax_native = r.mom_native;
    }
    if (isFinite(r.defl) && Math.abs(r.defl) > Math.abs(ym)) ym = r.defl;
    if (isFinite(r.shear) && Math.abs(r.shear) > Math.abs(Vm)) Vm = r.shear;
  });
  res.Mmax_kipft = Math.abs(Mmax);
  res.zMmax = zM;
  res.ymax = Math.abs(ym);
  res.Vmax_kip = Math.abs(Vm);
  const Mabs = Math.abs(Mmax) || 1;
  let lastSign = null,
    crossings = [];
  res.records.forEach(r => {
    const s = Math.abs(r.mom) < 0.02 * Mabs ? 0 : Math.sign(r.mom);
    if (s !== 0 && lastSign !== null && s !== lastSign) crossings.push(r.depth);
    if (s !== 0) lastSign = s;
  });
  res.fixity = crossings.length ? crossings[0] : null;
  return res;
}

// Extract the pile/soil/load INPUT properties that LPILE echoes in its header,
// so they can be compared against the app inputs (mismatch detection).
function extractLpileInputs(raw) {
  const j = raw.replace(/\u00a0/g, " ");
  const g = re => {
    const m = j.match(re);
    return m ? Number(m[1].replace(/,/g, "")) : null;
  };
  const inp = {};
  // --- pile section ---
  inp.OD = g(/Outside Diameter of Casing\s*=\s*([\-0-9.eE+]+)\s*in/i);
  inp.tc = g(/Casing Wall Thickness\s*=\s*([\-0-9.eE+]+)\s*in/i);
  inp.fyc_psi = g(/Yield Stress of Casing\s*=\s*([\-0-9.eE+]+)\s*psi/i);
  inp.Ab = g(/Area of Single Reinforcing Bar\s*=\s*([\-0-9.eE+]+)\s*sq/i) || g(/Total Area of Reinforcing Steel\s*=\s*([\-0-9.eE+]+)\s*sq/i);
  inp.fyb_psi = g(/Yield Stress of Reinforcing Bars\s*=\s*([\-0-9.eE+]+)\s*psi/i);
  inp.fc_psi = g(/Compressive Strength of Concrete\s*=\s*([\-0-9.eE+]+)\s*psi/i);
  inp.totalLen = g(/Total length of pile\s*=\s*([\-0-9.eE+]+)\s*ft/i);
  // first "Length of Section = X ft" is the cased section length
  const secLen = j.match(/Length of Section\s*=\s*([\-0-9.eE+]+)\s*ft/i);
  inp.casedLen = secLen ? Number(secLen[1]) : null;
  // --- loads ---
  inp.axial_kip = g(/Axial Thrust Force\s*=\s*([\-0-9.eE+]+)\s*kips/i);
  let shr = g(/Shear force at pile head\s*=\s*([\-0-9.eE+]+)\s*lbs/i);
  inp.shear_kip = shr != null ? shr / 1000 : g(/V\s*=\s*([\-0-9.eE+]+)\s*lbs/i) / 1000;
  if (!isFinite(inp.shear_kip)) inp.shear_kip = null;
  // --- soil layers ---
  // Each layer block: "Layer N is <type>, p-y criteria by ..." then top/bottom depths.
  const layers = [];
  const layerRe = /Layer\s+\d+\s+is\s+([a-z ]+?),\s+p-y criteria[\s\S]*?top of layer\s*=\s*([\-0-9.eE+]+)\s*ft[\s\S]*?bottom of layer\s*=\s*([\-0-9.eE+]+)\s*ft/gi;
  let lm;
  while ((lm = layerRe.exec(j)) !== null) {
    const typeRaw = lm[1].toLowerCase().trim();
    const top = Number(lm[2]),
      bot = Number(lm[3]);
    let type = /clay/.test(typeRaw) ? "clay" : /sand/.test(typeRaw) ? "sand" : "other";
    layers.push({
      type,
      typeRaw,
      top,
      bottom: bot
    });
  }
  inp.soilLayers = layers;
  // PDLS (2026-12-31): the full layer properties (weights, strengths, k, eps50), for "Update app inputs"
  const full = parseLP13O(raw, true);
  if (full.ok) {
    const rows = lpMapLayers(full.data), num = v => typeof v === "number" && isFinite(v);
    if (rows.every(q => num(q.topDepth) && num(q.gamma) && (q.type === "sand" ? num(q.phi) && num(q.k) : q.type === "weakrock" ? num(q.qu) : num(q.su))) && full.data.layers.length === layers.length) inp.soilFull = rows;
    inp.soilNotes = full.warn.filter(w => /^Layer \d/.test(w));
  }
  return inp;
}
// PDLS: LPILE layers -> soil rows of this tool. Depths from the top of the first LPILE layer (the ground surface). A layer this tool cannot model
// leaves its depth range to the layer above it. (Before: the thicknesses were added up, so a skipped layer moved every layer below it up.)
function lpMapLayers(data) {
  const x0 = data.xTop != null ? data.xTop : data.layers[0].xt;
  return data.layers.map((ly, i) => {
    const row = {
      topDepth: i === 0 ? 0 : parseFloat((ly.xt - x0).toFixed(2)), type: ly.type, nh: 60, kh: 150,
      gamma: ly.prm.gamma != null ? ly.prm.gamma : 120,
      phi: ly.prm.phi != null ? ly.prm.phi : 32,
      k: ly.prm.k != null ? ly.prm.k : 90,
      su: ly.prm.su != null ? ly.prm.su : 1000,
      eps50: ly.prm.eps50 != null ? ly.prm.eps50 : 0.02
    };
    if (ly.type === 'weakrock') {
      row.qu = ly.prm.qu != null ? ly.prm.qu : 1.0;      // ksi
      row.Em = ly.prm.Em != null ? ly.prm.Em : 300;      // ksi
      row.rqd = ly.prm.rqd != null ? ly.prm.rqd : 50;
      row.krm = ly.prm.krm != null ? ly.prm.krm : 0.0005;
    }
    return row;
  });
}
// PDE5 (2026-12-31): strain at 50 % strength when the LPILE file has 0 (LPILE then picks it from the strength): 0.02 below 500 psf, 0.01 below
// 1000, 0.007 below 2000, 0.005 below 4000, else 0.004 (Reese et al. 1975; FHWA-HIF-18-031 Table A-2 for the stiff clays)
function eps50Default(su) { return su < 500 ? 0.02 : su < 1000 ? 0.01 : su < 2000 ? 0.007 : su < 4000 ? 0.005 : 0.004; }
