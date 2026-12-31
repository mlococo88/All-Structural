/* apps/pile-designer/engine/lpile-input.js — reads LPILE input files. */
/* ---- LPILE INPUT FILE (.lp12d) parser ----
   Ported from the user-built LATPILE app (field-tested against real LPILE
   project files), adapted: sand layers import as Reese (1974) natively. */
/* Auto-estimate of Reese-sand k (pci) vs phi, calibrated to LPILE 2022
   defaults: piecewise-linear through the documented step-table endpoints
   (loose 25/20, dense 225/125) and two points back-computed from a project
   LPILE run (phi=33 above WT -> 102; phi=34 submerged -> 75, via Es*H).
   Submergence inferred from gamma <= 75 pcf. ESTIMATE — verify vs LPILE. */
function kAutoSand(phi, gamma) {
  const tab = [[28, 25], [30, 45], [33, 102], [36, 160], [38, 225], [41, 280]];
  const fac = [[28, 0.80], [33, 0.65], [38, 0.56]];
  const li = (t, x) => {
    if (x <= t[0][0]) return t[0][1];
    const l = t[t.length - 1]; if (x >= l[0]) return l[1];
    let i = 1; while (t[i][0] < x) i++;
    const f = (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
    return t[i - 1][1] + f * (t[i][1] - t[i - 1][1]);
  };
  let k = li(tab, phi);
  if (gamma != null && gamma <= 75) k *= li(fac, phi);
  return Math.round(Math.max(Math.min(k, 300), 15));
}

function lpdNum(line) {
  const m = line.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}
function lpdNums(line) {
  return (line.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || []).map(parseFloat);
}
function parseLP12D(text) {
  const warn = [], L = text.split(/\r?\n/);
  const out = { layers: [], cases: [], pM: 1, yM: 1, nNodes: 100, cyclic: false };
  if (!/LPILEP?12|LPILE/i.test(L[0] || '')) warn.push('File header does not look like an LPILE data file; attempting to parse anyway.');
  const idx = re => L.findIndex(l => re.test(l));
  const iInc = idx(/NumberPileIncrements/i);
  if (iInc >= 0) { const v = lpdNum(L[iInc + 1]); if (isFinite(v)) out.nNodes = Math.max(80, Math.min(200, Math.round(v))); }
  const iLoad = idx(/^Loading\s+/i);
  if (iLoad >= 0) out.cyclic = /CYCLIC/i.test(L[iLoad]);
  out.stickup = 0;
  const iStick = idx(/stick[- ]?up|above ground|pile head.*elevation|ground surface elevation|length of pile above/i);
  if (iStick >= 0) {
    const v = lpdNum(L[iStick]);
    if (isFinite(v) && v > 0) {
      out.stickup = v;
      warn.push('Stickup of ' + v.toFixed(1) + ' ft read from the file — verify against the LPILE model (soil layer datum assumed at the ground line).');
    }
  }
  const iSec = idx(/^SECTIONS/i);
  if (iSec < 0) return { ok: false, err: 'No SECTIONS block found.' };
  const secEnd = idx(/^SOIL LAYERS/i);
  const sec = L.slice(iSec, secEnd < 0 ? L.length : secEnd);
  const find = re => { const l = sec.find(x => re.test(x)); return l ? lpdNum(l) : NaN; };
  const nSecLine = sec.find(x => /Total\s+Number\s+of\s+Sections/i.test(x));
  if (nSecLine && lpdNum(nSecLine) > 1) warn.push('Multiple sections in the file; the first section was read for the pile comparison (this app takes cased/uncased EI from its own geometry).');
  const secLen = find(/Section length/i);
  const dia = find(/(Shaft|pile)\s+diameter|diameter\s*\(in\)/i);
  const wall = find(/wall thickness/i);
  if (!isFinite(secLen) || !isFinite(dia)) return { ok: false, err: 'Could not read section length / diameter from the SECTIONS block.' };
  out.secLen = secLen; out.Din = dia; out.wall = isFinite(wall) ? wall : null;
  const iSoil = idx(/^SOIL LAYERS/i);
  if (iSoil < 0) return { ok: false, err: 'No SOIL LAYERS block found.' };
  let i = iSoil + 1;
  const nLay = lpdNum(L[i]); i++;
  for (let n = 0; n < nLay && i < L.length; n++) {
    const head = L[i]; i++;
    const hn = lpdNums(head);
    const xt = hn[1], xb = hn[2];
    if (out.xTop == null && isFinite(xt)) out.xTop = xt;
    const lname = head.toLowerCase();
    const e50 = v => { if (v > 0) return v; const e = eps50Default(rowTop[1]); warn.push('Layer ' + (n + 1) + ': \u03b550 = 0 in the file (LPILE default); taken as ' + e + ' for s_u = ' + rowTop[1] + ' psf \u2014 verify.'); return e; };   // PDE5
    const rowTop = lpdNums(L[i]); i++;
    const rowBot = lpdNums(L[i]); i++;
    const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
    let type = null, prm = {};
    if (/sand/.test(lname)) {
      type = 'sand';
      prm = { gamma: rowTop[0], phi: rowTop[1], k: rowTop[2] };
      if (!same(rowTop[0], rowBot[0]) || !same(rowTop[1], rowBot[1]))
        warn.push('Layer ' + (n + 1) + ': properties vary top-to-bottom in LPILE; top values used.');
      if (/api|o.?neill/.test(lname)) warn.push('Layer ' + (n + 1) + ': LPILE model is API/O\u2019Neill sand; imported as Reese (1974) sand — the tanh form is somewhat stiffer at working loads.');
      if (!prm.k || prm.k <= 0) {
        prm.k = kAutoSand(prm.phi, prm.gamma);
        warn.push('Layer ' + (n + 1) + ': k = 0 in the file (LPILE default). Assumed ' + prm.k + ' pci from the Reese step table, but LPILE\u2019s \u03c6-based defaults often run HIGHER (a \u03c6=33 benchmark back-computed to k\u2248102 from the output Es\u00b7H column). Verify k against the LPILE output.');
      }
    } else if (/stiff clay.*without|without free water|stiff clay w\/o/.test(lname)) {
      type = 'stiffclay'; prm = { gamma: rowTop[0], su: rowTop[1], eps50: e50(rowTop[2]) };
    } else if (/stiff clay/.test(lname)) {
      type = 'stiffclay'; prm = { gamma: rowTop[0], su: rowTop[1], eps50: e50(rowTop[2]) };
      warn.push('Layer ' + (n + 1) + ': stiff clay WITH free water is not implemented; imported as Welch-Reese (no free water). This layer will respond stiffer than LPILE.');
    } else if (/soft clay|clay/.test(lname)) {
      type = 'clay'; prm = { gamma: rowTop[0], su: rowTop[1], eps50: e50(rowTop[2]) };
    } else {
      warn.push('Layer ' + (n + 1) + ': unrecognized soil model ("' + head.trim().slice(0, 50) + '\u2026"); skipped.');
      continue;
    }
    out.layers.push({ type, xt, xb, prm });
  }
  if (!out.layers.length) return { ok: false, err: 'No usable soil layers parsed.' };
  const iGrp = idx(/^GROUP EFFECT/i);
  if (iGrp >= 0) {
    const nPts = lpdNum(L[iGrp + 1]);
    const pms = [], yms = [];
    for (let p2 = 0; p2 < nPts; p2++) {
      const v = lpdNums(L[iGrp + 2 + p2]);
      if (v.length >= 4) { pms.push(v[2]); yms.push(v[3]); }
    }
    if (pms.length) {
      out.pM = pms[0]; out.yM = yms[0];
      if (pms.some(v => Math.abs(v - pms[0]) > 1e-9) || yms.some(v => Math.abs(v - yms[0]) > 1e-9))
        warn.push('Depth-varying p-y multipliers in the file; constant modifiers are applied here, so the first point was used.');
    }
  }
  const iL = L.findIndex(l => l.trim() === 'LOADING');
  if (iL >= 0) {
    const nC = lpdNum(L[iL + 1]);
    for (let c = 0; c < nC; c++) {
      const v = lpdNums(L[iL + 2 + c]);
      if (v.length < 5) continue;
      const bc = v[1], run = (v.length >= 7 ? v[6] : 1) === 1;
      const cs = { n: v[0], bc, P: v[2] / 1000, M: v[3] / 12000, Q: v[4] / 1000, run, fixed: false };
      if (bc === 3) {
        cs.Krot = v[3] / 1000; // in-lb/rad -> kip-in/rad
        cs.M = 0;
      } else if (bc === 2) {
        cs.fixed = Math.abs(v[3]) < 1e-12;
        cs.M = 0;
        if (!cs.fixed) warn.push('Load case ' + cs.n + ': BC2 with nonzero slope is not supported; treated as fixed head.');
      } else if (bc !== 1) {
        warn.push('Load case ' + cs.n + ': boundary condition type ' + bc + ' not supported; treated as free head with the given shear.');
      }
      out.cases.push(cs);
    }
  }
  if (!out.cases.length) warn.push('No load cases found; loads left unchanged.');
  return { ok: true, data: out, warn };
}

/* ---- LPILE OUTPUT REPORT (.lp13o) parser ----
   LPILE 2013+ switched the input deck (.lp13d) to a binary container, so the
   text importer above cannot read modern input files. The OUTPUT report
   (.lp13o) is still plain text with stable labeled blocks, and contains
   everything the import needs (pile, layers, loads, settings) PLUS LPILE's
   computed answers, which are captured as per-case benchmarks so the app can
   diff its own solve against LPILE after the model is applied.
   Grammar derived from LPile Version 2026-13.001 reports (four project files:
   original Example 23 eight-layer, rebuilt single-sand static + cyclic, and
   fixed-head Type-2). Emits the same {layers, cases, ...} shape as parseLP12D
   so all downstream mapping/preview/apply code is shared. */
function parseLP13O(text, soilOnly) {   // PDLS: soilOnly = the layers are enough (no pile section needed)
  const warn = [], L = text.split(/\r?\n/);
  const out = { layers: [], cases: [], pM: 1, yM: 1, nNodes: 100, cyclic: false, stickup: 0, benches: [] };
  const grab = (re) => { for (const l of L) { const m = l.match(re); if (m) return parseFloat(m[1]); } return NaN; };
  const has = (re) => L.some(l => re.test(l));
  if (!has(/LPile Version\s*20\d\d/i)) warn.push('No "LPile Version" banner found; attempting to parse as an output report anyway.');

  // settings
  const inc = grab(/Number of pile increments\s*=\s*([\d.]+)/i);
  if (isFinite(inc)) out.nNodes = Math.max(80, Math.min(200, Math.round(inc)));
  out.cyclic = has(/Use Cyclic Model for p-y curves/i);
  if (has(/modification factors for p-y curves(?! not selected)/i) && !has(/modification factors for p-y curves not selected/i))
    warn.push('p-y modification factors are active in the LPILE run; they were NOT imported (p/y multipliers left at 1.0). Set them manually.');
  const stick = grab(/Depth of ground surface below top of pile\s*=\s*([-\d.]+)\s*ft/i);
  if (isFinite(stick) && stick > 0) {
    // LPILE datum: ground BELOW head = stickup (pile head above grade)
    out.stickup = stick;
    warn.push('Ground surface ' + stick.toFixed(1) + ' ft below pile head read from the report (imported as stickup).');
  }

  // ---- Unsupported-feature guard ----
  // Features this app does NOT model. LPILE prints an explicit "... not
  // selected" (or equivalent) line for each when OFF; if that line is absent,
  // the feature is likely active and the benchmark comparison will NOT match.
  // Warnings only — nothing is changed or blocked.
  const NOMATCH = ' The imported model omits this, so the app\u2019s solve will NOT match the LPILE benchmark.';
  if (!has(/No distributed lateral loads are entered/i))
    warn.push('\u26a0 Could not confirm distributed lateral loads are absent \u2014 if the LPILE run applies distributed loads along the pile, this app does not model them.' + NOMATCH);
  if (!has(/lateral soil movements acting on pile not selected/i))
    warn.push('\u26a0 Could not confirm soil-movement loading is absent \u2014 if the LPILE run imposes lateral soil movements (e.g. lateral spread), this app does not model them.' + NOMATCH);
  if (!has(/shear resistance at the pile tip not selected/i))
    warn.push('\u26a0 Could not confirm tip SHEAR resistance is absent \u2014 this app uses an unrestrained toe (no tip shear).' + NOMATCH);
  if (!has(/moment resistance at the pile tip not selected/i))
    warn.push('\u26a0 Could not confirm tip MOMENT resistance is absent \u2014 this app uses an unrestrained toe (no tip moment).' + NOMATCH);
  // batter / sloping ground: positive evidence rather than a missing off-line
  const batt = grab(/batter angle\s*=\s*([-\d.]+)/i);
  if (isFinite(batt) && Math.abs(batt) > 1e-9)
    warn.push('\u26a0 Pile batter angle ' + batt + ' in the LPILE run \u2014 this app models a vertical pile only.' + NOMATCH);
  for (const l of L) {
    const m = l.match(/Sloping Ground Factor\s*=\s*([\d.]+)/i);
    if (m && Math.abs(parseFloat(m[1]) - 1.0) > 1e-6) {
      warn.push('\u26a0 Sloping-ground factor ' + m[1] + ' found in a p-y curve block \u2014 this app assumes level ground.' + NOMATCH);
      break;
    }
  }
  // nonlinear bending: LPILE prints this line when the section is elastic
  if (has(/Moment-curvature properties/i) && !has(/Moment-curvature properties were derived from elastic section properties/i))
    warn.push('\u26a0 The LPILE section appears to use internally generated (nonlinear) moment-curvature \u2014 LPILE\u2019s EI varied with moment during that run. Compare against this app\u2019s M-\u03c6 EI option, and note the app\u2019s M-\u03c6 engine has not been validated against LPILE nonlinear sections.');

  // pile section
  const nSec = grab(/Number of pile sections defined\s*=\s*([\d.]+)/i);
  if (isFinite(nSec) && nSec > 1) warn.push(nSec + ' pile sections in the report; the first section was read (this app takes cased/uncased EI from its own geometry).');
  out.secLen = grab(/Length of section\s*=\s*([\d.]+)\s*ft/i);
  if (!isFinite(out.secLen)) out.secLen = grab(/Total length of pile\s*=\s*([\d.]+)\s*ft/i);
  out.Din = grab(/Width of top of section\s*=\s*([\d.]+)\s*in/i);
  if (!isFinite(out.Din)) out.Din = grab(/^\s*1\s+[\d.]+\s+([\d.]+)\s*$/); // diameter table row 1
  const wall = grab(/Wall Thickness at Top\s*=\s*([\d.]+)\s*in/i);
  out.wall = isFinite(wall) ? wall : null;
  if (!soilOnly && (!isFinite(out.secLen) || !isFinite(out.Din))) return { ok: false, err: 'Could not read pile section length / diameter from the report.' };

  // Harvest LPILE's actual default k_py per layer from the p-y curve blocks,
  // if the report includes them ("Soil Layer Number = N" ... "k_py = X pci").
  // This beats the phi-based estimate whenever curves were output.
  const kpyByLayer = {};
  { let curLayer = null;
    for (const l of L) {
      let m = l.match(/Soil Layer Number\s*=\s*(\d+)/i);
      if (m) { curLayer = parseInt(m[1]); continue; }
      m = l.match(/k_py\s*=\s*([\d.]+)\s*pci/i);
      if (m && curLayer != null && kpyByLayer[curLayer] == null) kpyByLayer[curLayer] = parseFloat(m[1]);
    } }

  // soil layers: chunk on "Layer N is ..." headers in the layering section
  const hdr = [];
  for (let i = 0; i < L.length; i++) if (/^Layer \d+ is /.test(L[i].trim())) hdr.push(i);
  // stop chunking at the summary table / p-y curve section to avoid re-matching
  for (let h = 0; h < hdr.length; h++) {
    const a = hdr[h], b = (h + 1 < hdr.length ? hdr[h + 1] : Math.min(a + 40, L.length));
    const chunk = L.slice(a, b).join('\n');
    const g = (re) => { const m = chunk.match(re); return m ? parseFloat(m[1]) : NaN; };
    const name = L[a].trim().toLowerCase();
    const xt = g(/top of layer\s*=\s*([-\d.]+)\s*ft/i);
    const xb = g(/bottom of layer\s*=\s*([-\d.]+)\s*ft/i);
    if (!isFinite(xt) || !isFinite(xb)) continue;   // header matched outside the layering block
    if (out.xTop == null) out.xTop = xt;
    const e50Def = su => { const e = eps50Default(su); warn.push('Layer ' + (h + 1) + ': Epsilon-50 = 0 in the report (LPILE default); taken as ' + e + ' for s_u = ' + su + ' psf \u2014 verify against the layer\u2019s p-y curve block.'); return e; };   // PDE5
    if (out.layers.some(ly => Math.abs(ly.xt - xt) < 1e-9 && Math.abs(ly.xb - xb) < 1e-9)) continue; // dupe (summary table)
    const gTop = g(/Effective unit weight at top of layer\s*=\s*([\d.]+)/i);
    const gBot = g(/Effective unit weight at bottom of layer\s*=\s*([\d.]+)/i);
    const vary = (t2, b2) => isFinite(t2) && isFinite(b2) && Math.abs(t2 - b2) > 1e-9 * Math.max(1, Math.abs(t2));
    const nlbl = 'Layer ' + (h + 1);
    let type = null, prm = {};
    if (/weak rock/.test(name)) {
      type = 'weakrock';
      const quPsi = g(/Uniaxial compressive strength at top of layer\s*=\s*([\d.]+)\s*psi/i);
      const EmPsi = g(/Initial modulus of rock at top of layer\s*=\s*([\d.eE+]+)\s*psi/i);
      const rqd = g(/RQD of rock at top of layer\s*=\s*([\d.]+)/i);
      const krm = g(/k rm of rock at top of layer\s*=\s*([\d.eE+-]+)/i);
      prm = { gamma: gTop, qu: isFinite(quPsi) ? quPsi / 1000 : 1.0, Em: isFinite(EmPsi) ? EmPsi / 1000 : 300,
              rqd: isFinite(rqd) ? rqd : 50, krm: isFinite(krm) ? krm : 0.0005 };  // psi -> ksi for app fields
      const quBot = g(/Uniaxial compressive strength at bottom of layer\s*=\s*([\d.]+)/i);
      if (vary(quPsi, quBot)) warn.push(nlbl + ': rock strength varies top-to-bottom in LPILE; top values used.');
    } else if (/is sand/.test(name)) {
      type = 'sand';
      const phi = g(/Friction angle at top of layer\s*=\s*([\d.]+)/i);
      const k = g(/Subgrade k at top of layer\s*=\s*([\d.]+)/i);
      prm = { gamma: gTop, phi, k };
      const phiB = g(/Friction angle at bottom of layer\s*=\s*([\d.]+)/i);
      if (vary(gTop, gBot) || vary(phi, phiB)) warn.push(nlbl + ': properties vary top-to-bottom in LPILE; top values used.');
      if (/api|o.?neill|liquef|cemented/.test(name)) warn.push(nlbl + ': LPILE sand model is "' + L[a].trim().slice(0, 60) + '"; imported as Reese (1974) sand — verify.');
      if (!prm.k || prm.k <= 0) {
        const lpileK = kpyByLayer[h + 1];
        if (lpileK != null && lpileK > 0) {
          prm.k = lpileK;
          warn.push(nlbl + ': k = 0 in the input (LPILE default); using k_py = ' + lpileK + ' pci read from this layer\u2019s p-y curve block in the report.');
        } else {
          prm.k = kAutoSand(prm.phi, prm.gamma);
          warn.push(nlbl + ': k = 0 in the report (LPILE default). Assumed ' + prm.k + ' pci from the Reese step table. If the report prints "k_py" in a p-y curve block for this layer, use that exact value instead.');
        }
      }
    } else if (/stiff clay without|stiff clay w\/o/.test(name)) {
      type = 'stiffclay';
      const su = g(/Undrained cohesion at top of layer\s*=\s*([\d.]+)\s*psf/i);
      let e50 = g(/Epsilon-50 at top of layer\s*=\s*([\d.]+)/i);
      if (!isFinite(e50) || e50 <= 0) e50 = e50Def(su);
      prm = { gamma: gTop, su, eps50: e50 };
      const suB = g(/Undrained cohesion at bottom of layer\s*=\s*([\d.]+)/i);
      if (vary(su, suB)) warn.push(nlbl + ': cohesion varies top-to-bottom in LPILE; top value used.');
    } else if (/stiff clay/.test(name)) {  // "with free water" / "water-induced erosion"
      type = 'stiffclay';
      const su = g(/Undrained cohesion at top of layer\s*=\s*([\d.]+)\s*psf/i);
      let e50 = g(/Epsilon-50 at top of layer\s*=\s*([\d.]+)/i);
      if (!isFinite(e50) || e50 <= 0) e50 = e50Def(su);
      prm = { gamma: gTop, su, eps50: e50 };
      warn.push(nlbl + ': stiff clay WITH free water is not implemented; imported as Welch-Reese (no free water). This layer will respond STIFFER than LPILE and has no post-peak softening.');
    } else if (/soft clay|is clay/.test(name)) {
      type = 'clay';
      const su = g(/Undrained cohesion at top of layer\s*=\s*([\d.]+)\s*psf/i);
      let e50 = g(/Epsilon-50 at top of layer\s*=\s*([\d.]+)/i);
      if (!isFinite(e50) || e50 <= 0) e50 = e50Def(su);
      prm = { gamma: gTop, su, eps50: e50 };
    } else {
      warn.push(nlbl + ': soil model not supported by this app ("' + L[a].trim().slice(0, 60) + '\u2026"); layer SKIPPED — the depth range ' + xt + '\u2013' + xb + ' ft will fall through to the layer above/below.');
      continue;
    }
    out.layers.push({ type, xt, xb, prm });
  }
  if (!out.layers.length) return { ok: false, err: 'No usable soil layers parsed from the report.' };

  // load cases: table rows "  1   2   V = 15000.0000 lbs   S = 0.0000 in/in   50000.0  Yes  Yes"
  for (const l of L) {
    const m = l.match(/^\s*(\d+)\s+(\d)\s+V\s*=\s*([-\d.eE+]+)\s*lbs\s+([MSR])\s*=\s*([-\d.eE+]+)\s*\S*\s+([-\d.eE+]+)\s+(Yes|No)\s+(Yes|No)/i);
    if (!m) continue;
    const bc = parseInt(m[2]), cond2 = m[4].toUpperCase(), v2 = parseFloat(m[5]);
    const cs = { n: parseInt(m[1]), bc, P: parseFloat(m[3]) / 1000, M: 0, Q: parseFloat(m[6]) / 1000, run: /yes/i.test(m[8]), fixed: false };
    if (bc === 1 && cond2 === 'M') cs.M = v2 / 12000;                         // in-lb -> kip-ft
    else if (bc === 2 && cond2 === 'S') {
      cs.fixed = Math.abs(v2) < 1e-12;
      if (!cs.fixed) warn.push('Load case ' + cs.n + ': BC2 with nonzero slope is not supported; treated as fixed head.'), cs.fixed = true;
    }
    else if (bc === 3 && cond2 === 'R') cs.Krot = v2 / 1000;                  // in-lb/rad -> kip-in/rad
    else { warn.push('Load case ' + cs.n + ': boundary condition type ' + bc + ' not supported; treated as free head with the given shear.'); }
    out.cases.push(cs);
  }
  if (!out.cases.length) warn.push('No load-case table parsed; loads left unchanged.');

  // benchmarks: one Output Summary block per load case, in order
  for (let i = 0; i < L.length; i++) {
    if (!/Output Summary for Load Case/i.test(L[i])) continue;
    const blk = L.slice(i, i + 12).join('\n');
    const gv = (re) => { const m = blk.match(re); return m ? parseFloat(m[1]) : NaN; };
    const y = gv(/Pile-head deflection\s*=\s*([-\d.eE+]+)/i);
    const M = gv(/Maximum bending moment\s*=\s*([-\d.eE+]+)/i);
    const z = gv(/Depth of maximum bending moment\s*=\s*([-\d.eE+]+)/i);
    if (isFinite(y) && isFinite(M)) out.benches.push({ yHead_in: y, Mmax_kft: M / 12000, zMmax_ft: isFinite(z) ? z : null });
  }
  return { ok: true, data: out, warn };
}

