/* apps/steel-bridge/engine/autodesign.js — Auto design (window.SBDAutoDesign): sizes the girder plates, the flange transitions and the girder
   count against the same checks the output tabs run. Classic script, no DOM. Created 2026-10-30 (engineer-approved spec of 2026-10-29).
   Auto design replaces Preliminary sizing's Suggest (quick suggestion, Full design) and Alternatives, and ST-Girder's Optimize.

   Modes (settings.mode):
     'new'     New design: from the spans and the cross-section; chooses the girder count (the variable nb: Auto = the current count ± 1 within
               the spacing limits, Lock = the current count, Range = min to max), the web depth, the web thickness of each field piece, the flange plates of each zone and the flange thickness
               transitions (a weight-and-transition search in each field piece, as Suggest's sizeFlanges); the field splices are the project's
               (framing.splices).
     'refine'  Refine current design: the current zones kept; each zone's thickness and each field piece's flange width trimmed up or down
               (replaces ST-Girder's Optimize, which swept the bottom flange thickness).
     'check'   Check one change: the current design with one change (settings.change: { nb, D }), its plates refined to suit, against the current design.
   Objective (settings.objective): 'weight' (lightest steel, all girders of the cross-section), 'depth' (shallowest web, weight as the
   tie-break), 'cost' (the editable cost model: $/lb of steel, $ per flange transition, $ per field splice, $ per intermediate stiffener; the
   prices per girder line × the girder count).

   Two stages:
     1. Screen: each trial layout is checked with the analysis of engine/analysis.js, except that the per-lane live-load envelopes (the moving-load
        run, about 5 to 8 s a girder) are reused from one run on the current stiffness (approximation only in the screen); the flexure (GS5–GS13),
        shear (GS11, GS16, GS18), constructibility (GS14–GS16, OH1–OH6) and flange fatigue (GS17) checks at every station; the 6.10.2 proportion limits,
        the depth rule (2.5.2.6.3) and the plate rules (minimums, increments, transitions, splice bolt fit) are part of the sizing.
     2. Full check of the finalists, best first: the complete analysis (live load on each candidate's own stiffness) and every module as its
        output tab runs it: flexure (engine/flexure.js on this analysis, as the Fatigue tab's GS17), Shear & stiffeners (ui/shear.js build),
        Fatigue & studs (ui/fatigue.js build), Constructibility (engine/constructibility.js fromAnalysis), Cross-frames (ui/framing.js build) and
        Field splices (engine/splices.js girder, with its auto-design when the Splices tab has it on). A finalist that fails drops out and the next
        one takes its place, so every candidate returned passes every module (tests/engine/autodesign.test.mjs).

   Splice bolt fit (DT10): a flange at a field splice must fit the owner's edge distance with the gage lines of splices.bolts.minLines
   (CTDOT BRSDM V2 6.13.6.1: 2 in edges, 1/2 in plates). For every design both ways are tried when they differ: the flanges at the splices widened
   to fit two gage lines (the minLines of the project), or a single gage line each side of the web (splices.bolts.minLines = 1 on Apply);
   the objective picks.

   Units: ft (stations, lengths), in (plates), lb (weight), $ (cost). Everything here is a plain function of the project; run() is a generator
   (one step per trial) so the page can run it in chunks; runChunked() does that with setTimeout and a stop flag. */
(function () {
  'use strict';
  const St = () => window.SharedSteps, OW = () => window.SBDOwners, AN = () => window.SBDAnalysis, FX = () => window.SBDFlexure, FA = () => window.SBDFatigue,
    CN = () => window.SBDConstr, SP = () => window.SBDSplices, FRM = () => window.SBDFraming, MD = () => window.SBDModel, SEC = () => window.SBDSections,
    SPP = () => window.SBDSplicePlace;   // field splice placement (engine/splplace.js, 2026-11-02); absent: the splice variable is Lock only
  const ED = 'AASHTO LRFD 10th Ed.';
  const STEEL = 490 / 144;   // lb/ft of girder per in^2 of steel (0.490 kcf)
  const clone = o => JSON.parse(JSON.stringify(o));
  const up = (x, inc) => Math.ceil(x / inc - 1e-9) * inc, r4 = v => +(+v).toFixed(4);
  const OKST = ['pass', 'na', 'adv', 'warn'];
  const OH_MIN = 2.5;   // the default minimum overhang, ft (engineer decision 2026-11-01; was 1.5 ft, Preliminary sizing ws.ohMin)

  /* ---------- settings (saved in the project as P.autodesign; absent = these defaults) ---------- */
  const DEF = {
    mode: 'new', objective: 'weight', topN: 8, matchLegacy: false,
    cost: { steel: 3.00, trans: 1500, splice: 6000, stiff: 150 },   // Preliminary sizing's price list (P.costs): $/lb, $ per transition, field splice, stiffener; since SBPRICE (2026-12-09) read only with matchLegacy (the parity runs)
    // SBPRICE (2026-12-09, engineer): the price list (Costs tab, saved as P.autodesign.price): a base price of Grade 50/50W girder plate ($/lb) × a grade
    // multiplier × a component multiplier (stiffeners, connection plates and bearing stiffeners 2.5; cross-frames and diaphragms 2.0); lump prices
    // per flange transition and per field splice location (per girder line); shear studs, field splice bolts and bearings each (blank: not priced)
    price: { base: 6.00, trans: 1500, splice: 6000, m_36: 1.0, m_50: 1.0, m_50W: 1.0, m_HPS50W: 1.0, m_HPS70W: 1.10, m_70: 1.10, m_stf: 2.5, m_xf: 2.0, e_stud: '', e_bolt: '', e_brg: '' },
    limits: { Dmin: '', Dmax: '', Dinc: '', twInc: 0.0625, tfInc: 0.125, bfInc: '', twMin: '', tfMin: '', bfMin: '', tfMax: 3.0, thkRatio: '', areaRatio: 0.5,
      maxTrans: 2, minSeg: 10, lbRatio: 85, topConst: true, maxDb: 4, depthRule: true, sLo: '', sHi: '',
      depthWarn: true, propWarn: false },   // ADWN (2026-11-09): span-to-depth guidance (2.5.2.6.3) as a warning only (default yes); 6.10.2 proportion limits as a warning only (default no: enforced)
    nbList: '', change: { nb: '', D: '' }   // nbList: not read since 2026-11-02 (the variable nb alone; engine/model.js migrateNbList moves a saved list on load)
  };
  /* settings(P): DEF merged with P.autodesign, then the owner's plate rules where a limit is blank (OWN14 'default' rows of engine/owners.js:
     limits.minTw, minTf, minBf, incD, incBf, thkRatio, sLo; Preliminary sizing's Limits tab defaults otherwise: t_w ≥ 1/2, t_f ≥ 3/4, b_f ≥ 12 in,
     D in 1 in, b_f in 1 in, thickness ratio 2.0 at a transition, spacing 6 to 12 ft). Returns { …, lim: the numbers used, cite: where each came from }. */
  function settings(P) {
    const a = (P && P.autodesign) || {}, s = { ...clone(DEF), ...clone(a) };
    s.cost = { ...DEF.cost, ...(a.cost || {}) }; s.gr = { ...((((P || {}).materials) || {}).steel || {}) };   // ADGR: the plates' grades (costOf); s.cost: matchLegacy only (SBPRICE)
    s.price = priceOf(a.price); s.price.bad = priceBad(a.price);   // SBPRICE: the price list (a value blank, not a number or negative: the default; listed as not valid)
    { const T = ((P || {}).stiffeners || {}).transverse || {}, ty = T.types || {}, k = ty.A && ty.A.role !== 'cp' ? 'A' : Object.keys(ty).find(q => (ty[q] || {}).role === 'int'), A = k ? ty[k] : null;
      s.stf = A && +A.bt > 0 && +A.tp > 0 ? { bt: +A.bt, tp: +A.tp, sides: +A.sides === 2 ? 2 : 1, g: GR_KEYS.includes(String(T.gS)) ? String(T.gS) : (s.gr.web || '50W'), type: k } : null; }   // SBPRICE: the intermediate stiffener priced by weight (Stiffeners tab)
    s.limits = { ...DEF.limits, ...(a.limits || {}) }; s.change = { ...DEF.change, ...(a.change || {}) };
    const owner = ((P && P.ownerRules) || {}).owner || 'AASHTO', O = OW(), cite = {};
    const ownV = (id, dflt, k) => { const r = O ? O.rule(owner, id) : null; if (r && +r.value > 0) { cite[k] = O.cite(r); return +r.value; } cite[k] = 'Preliminary sizing default'; return dflt; };
    const L = s.limits, num = v => (v === '' || v == null || !isFinite(+v)) ? null : +v, pick = (k, id, d) => { const v = num(L[k]); if (v != null && v > 0) { cite[k] = 'entered'; return v; } return id ? ownV(id, d, k) : (cite[k] = 'default', d); };
    s.lim = { twMin: pick('twMin', 'def.minTw', 0.5), tfMin: pick('tfMin', 'def.minTf', 0.75), bfMin: pick('bfMin', 'def.minBf', 12), Dinc: pick('Dinc', 'def.incD', 1),
      bfInc: pick('bfInc', 'def.incBf', 1), thkRatio: pick('thkRatio', 'def.thk', 2), sLo: pick('sLo', 'def.sLo', 6), sHi: pick('sHi', null, 12),
      twInc: num(L.twInc) > 0 ? +L.twInc : 0.0625, tfInc: num(L.tfInc) > 0 ? +L.tfInc : 0.125, tfMax: num(L.tfMax) > 0 ? +L.tfMax : 3, areaRatio: num(L.areaRatio) >= 0 ? +L.areaRatio : 0.5,
      maxTrans: num(L.maxTrans) >= 0 ? Math.min(3, Math.round(+L.maxTrans)) : 2, minSeg: num(L.minSeg) > 0 ? +L.minSeg : 10, lbRatio: num(L.lbRatio) > 0 ? +L.lbRatio : 85,
      topConst: L.topConst !== false, maxDb: num(L.maxDb) >= 0 ? +L.maxDb : 4, depthRule: L.depthRule !== false, Dmin: num(L.Dmin), Dmax: num(L.Dmax),
      depthWarn: L.depthWarn !== false, propWarn: L.propWarn === true };   // ADWN: absent in older saves = the defaults
    // UWS (2026-12-02): uncoated weathering steel (owner rule ws.sac, RIDOT BDM 6.2.1, 6.4.2): the plates sized are the plates as ordered; the
    // minimums are the owner's (or entered) + the sacrificial thickness, and the ratio-driven sizing and the 6.10.2 proportion rules work on the
    // design (net) plates, t − ws (wsT top flange, wsB bottom flange, wsW web; 0 when off: every expression as before)
    { const W = MD().wsOf ? MD().wsOf(P) : null; s.ws = W; s.lim.wsT = W ? W.t : 0; s.lim.wsB = W ? W.b : 0; s.lim.wsW = W ? W.w : 0; }
    // a flange transition must save at least the owner's minimum weight (OWN29: MassDOT 3.6.5.6 1300 lb, RIDOT 6.4 800 lb), else c_tr / c_base (SBPRICE; matchLegacy: cost.trans / cost.steel)
    const rW = O ? O.rule(owner, 'flange.weld') : null; s.lim.weldLb = Math.max(s.matchLegacy ? (+s.cost.steel > 0 ? +s.cost.trans / +s.cost.steel : 0) : s.price.trans / s.price.base, rW ? +rW.value.lb : 0); if (rW) cite.weldLb = O.cite(rW);
    // MassDOT 3.6.5.6 (T5): no more than 3 flange sizes between bolted splices
    const rS = O ? O.rule(owner, 'flange.sizes') : null; if (rS) { s.lim.maxTrans = Math.min(s.lim.maxTrans, +rS.value - 1); cite.maxTrans = O.cite(rS); }
    s.owner = owner; s.cite = cite; s.topN = Math.max(1, Math.round(+s.topN || 8));
    if (!['new', 'refine', 'check'].includes(s.mode)) s.mode = 'new'; if (!['weight', 'depth', 'cost'].includes(s.objective)) s.objective = 'weight';
    s.V = varsOf(P, s); s.ohSym = a.ohSym === 'asym' ? 'asym' : 'sym';   // overhangs: symmetric (default) or left and right sized apart
    // the minimum overhang (ft) Auto and Range may choose (added 2026-11-01, engineer decision: default 2.5 ft; absent or not a number ≥ 0 = 2.5 ft)
    s.ohMin = a.ohMin !== '' && a.ohMin != null && isFinite(+a.ohMin) && +a.ohMin >= 0 ? +a.ohMin : OH_MIN;
    // the field splice placement rules (added 2026-11-02; P.autodesign.splRules, absent = engine/splplace.js rules(): the owner's or the stated defaults)
    s.splR = SPP() ? SPP().rules(P, s.lim) : null;
    return s;
  }

  /* ---------- design variables (added 2026-10-31, Auto design PR 2): every sizable input, each Lock / Range / Auto ---------- */
  /* P.autodesign.vars: { id: { mode: 'auto' | 'lock' | 'range', min, max, step } }, optional (absent = the default of the variable below). A per
     field piece entry 'id#k' (k = 1, 2, … from the girder start) overrides 'id' for that piece (web and flange plates only).
       auto   Auto design sizes it within the limits (the owner's plate rules of engine/owners.js, the code and fabrication rules of the limits);
       lock   the project's current value is kept;
       range  sized within min … max (and on step where one is asked).
     only: the modes the variable offers (['lock'] alone: Auto design cannot size it yet; note says why); dflt(P): the default mode (else auto). */
  const ANGLE_LIST = () => { const A = (window.SBDCrossframes || {}).ANGLES || {}; return Object.entries(A).map(([sec, d]) => ({ sec, b1: d[0], b2: d[1], t: d[2], A: (d[0] + d[1] - d[2]) * d[2] })).sort((a, b) => a.A - b.A || a.b1 - b.b1); };
  const tsUniform = P => { const ly = ((P.stiffeners || {}).layout) || {}; return ly.web !== 'unstiffened' && ly.mode !== 'bays'; };
  const VARS = [
    { id: 'nb', grp: 'Girders and web', label: 'Girder count N_b', unit: '', int: true, only: ['auto', 'lock', 'range'], note: 'Auto (New design): the current count ± 1 within the spacing limits; Lock: the current count; Range: every count from min to max; equal spacing over the same out-to-out girder width' },
    { id: 'oh', grp: 'Girders and web', label: 'Deck overhang (exterior girder ℄ to deck edge)', unit: 'ft', step: true, only: ['auto', 'lock', 'range'],
      dflt: P => ((P.girders || []).some(g => g.position === 'exterior') ? 'auto' : 'lock'),   // SBPOS (2026-12-29): a project where this was Lock only (no type stored "exterior") keeps Lock as its default; Auto and Range can now be chosen
      lockIf: P => !((P.xs || {}).bays || []).length ? 'no cross-section: Lock only' : !(P.girders || []).some((g, i) => MD().typeLines(P, i).some(j => MD().isExtLine(P, j))) ? 'no girder type on an exterior line (G1 or G_n), so no check would see the overhang: Lock only (assign the exterior lines on the Girders tab)' : '', note: 'with N_b and the spacing S closing to the same out-to-out deck width; symmetric unless set otherwise (left and right); Auto: the minimum overhang (Auto design inputs, default 2.5 ft) to min(0.40S, 4.0 ft) on 0.5 ft (its G6 practice limit), the owner\'s limit in its place (RIDOT 9.4.1.4: min(d, S/2, 4 ft; 3 ft if d < 5 ft); CTDOT V2 9.7.1.5: min(4 ft, d)), the owner\'s shall-limit also in a Range; the overhang whose screen of the starting design has the lowest governing ratio' },
    { id: 'D', grp: 'Girders and web', label: 'Web depth D', unit: 'in', step: true, only: ['auto', 'lock', 'range'], note: 'Auto: L/36 to L/18 (or the depth limits entered), the minimum depth of Table 2.5.2.6.3-1 when applied; Range: min, max and step' },
    { id: 'tw', grp: 'Girders and web', label: 'Web thickness t_w', unit: 'in', piece: true, only: ['auto', 'lock', 'range'], note: 'per field piece; Auto: at least D/150 (6.10.2.1.1) and the owner minimum' },
    { id: 'grade', grp: 'Girders and web', label: 'Steel grade (flanges, web)', unit: '', only: ['auto', 'lock'], dflt: () => 'lock', note: 'ADGR, SBPRICE: Auto runs the whole design once for each pair of grades (every grade is priced: base price × its grade multiplier, Costs tab): both flanges of one grade, the web of the same or a lower F_y, weathering (50W, HPS50W, HPS70W) or not (36, 50), never mixed, and the project\'s own grades; the candidates of every run ranked together by the objective, each plate priced at its grade\'s $/lb' },
    { id: 'bt', grp: 'Flanges', label: 'Top flange width b_t', unit: 'in', piece: true, only: ['auto', 'lock', 'range'], note: 'per field piece (constant in a piece)' },
    { id: 'tt', grp: 'Flanges', label: 'Top flange thickness t_t', unit: 'in', piece: true, only: ['auto', 'lock', 'range'], note: 'every flange zone of the field piece; Lock keeps the piece\'s zones (cut points and thicknesses) as they are' },
    { id: 'bb', grp: 'Flanges', label: 'Bottom flange width b_b', unit: 'in', piece: true, only: ['auto', 'lock', 'range'], note: 'per field piece (constant in a piece)' },
    { id: 'tb', grp: 'Flanges', label: 'Bottom flange thickness t_b', unit: 'in', piece: true, only: ['auto', 'lock', 'range'], note: 'every flange zone of the field piece; Lock keeps the piece\'s zones (cut points and thicknesses) as they are' },
    { id: 'trans', grp: 'Flanges', label: 'Flange transition locations', unit: '', only: ['auto', 'lock'], note: 'Auto: the lightest cut points (the shortest zone, the transitions per piece and the owner\'s minimum saving per transition in the limits); Lock: the current cut points' },
    { id: 'spl', grp: 'Flanges', label: 'Field splice locations (splices per span)', unit: 'per span', int: true, span: true, only: ['auto', 'lock', 'range'], dflt: () => 'lock',
      lockIf: P => !SPP() ? 'engine/splplace.js is not loaded: Lock only' : '', note: 'default Lock (the stations entered). Auto (New design): the old app\'s rule (permanent-load contraflexure points, 6.13.6.1.3a; simple spans in odd equal pieces or, MassDOT 3.6.5.3, at the quarter points; pieces over the shipping length or weight divided), the stations entered and the layout with fewer splices, where the rules allow; Range: min … max splices per span, station windows. Every layout meets the placement rules below' },
    { id: 'splPl', grp: 'Details', label: 'Field splice plates and bolts', unit: '', only: ['auto', 'lock'], dflt: P => P.splices && P.splices.auto === false ? 'lock' : 'auto', note: 'Auto: the Field splices tab\'s own auto-design of each splice (engine/splices.js); Lock: the plates entered there' },
    { id: 'tsSp', grp: 'Details', label: 'Transverse stiffener spacing d_o/D', unit: '', only: ['auto', 'lock', 'range'], lockIf: P => (((P.stiffeners || {}).layout) || {}).web === 'unstiffened' ? 'the web is unstiffened: Lock only' : '', note: 'per-bay spacing on the Stiffeners tab (ADBAY): each bay of each girder, the fewest evenly spaced stiffeners passing the shear checks, TS4 and TS5 in the bay (Range: d_o/D of the even spacing). Uniform d_o/D; Auto: the widest of 3.0, 2.5, 2.0, 1.75, 1.5, 1.25, 1.0, 0.75, 0.5 that passes the shear checks (6.10.9), TS4 and TS5' },
    { id: 'tsA_b', grp: 'Details', label: 'Intermediate stiffener width b_t', unit: 'in', only: ['auto', 'lock', 'range'], note: 'type A: with t_p, the least plate area passing TS1–TS3 and TS8 (6.10.11.1); its weld the Table 6.13.3.4-1 minimum (TS7) and the cutoff within 4t_w–6t_w (TS6). Not sized when the web is set to Unstiffened (Stiffeners tab): the plate is kept as entered' },
    { id: 'tsA_t', grp: 'Details', label: 'Intermediate stiffener thickness t_p', unit: 'in', only: ['auto', 'lock', 'range'] },
    { id: 'tsB_b', grp: 'Details', label: 'Connection plate width b_t', unit: 'in', only: ['auto', 'lock', 'range'], note: 'type B: as type A, and the welds to the flanges for CP1 (6.6.1.3.1); with diaphragms, the connection plate no narrower than the diaphragm bolts need, t_w/2 + b_t − e_out ≥ e_min (6.13.2.6.6; the plate fit check of the Cross-frames tab), widened to it before the diaphragms are sized' },
    { id: 'tsB_t', grp: 'Details', label: 'Connection plate thickness t_p', unit: 'in', only: ['auto', 'lock', 'range'] },
    { id: 'bsA_n', grp: 'Details', label: 'Bearing stiffener pairs, abutments', unit: '', int: true, only: ['auto', 'lock', 'range'], note: 'type A: with b_t and t_p the least steel passing BS1–BS3, BS6 and BS7 (6.10.11.2), then the web weld for BS4, BS5; with diaphragms, b_t no narrower than the end diaphragm bolts need, t_w/2 + b_t − e_out ≥ e_min (6.13.2.6.6; the CFE plate fit check of the Cross-frames tab), widened to it before the diaphragms are sized' },
    { id: 'bsA_b', grp: 'Details', label: 'Bearing stiffener width b_t, abutments', unit: 'in', only: ['auto', 'lock', 'range'] },
    { id: 'bsA_t', grp: 'Details', label: 'Bearing stiffener thickness t_p, abutments', unit: 'in', only: ['auto', 'lock', 'range'] },
    { id: 'bsB_n', grp: 'Details', label: 'Bearing stiffener pairs, piers', unit: '', int: true, only: ['auto', 'lock', 'range'], note: 'type B, as type A' },
    { id: 'bsB_b', grp: 'Details', label: 'Bearing stiffener width b_t, piers', unit: 'in', only: ['auto', 'lock', 'range'] },
    { id: 'bsB_t', grp: 'Details', label: 'Bearing stiffener thickness t_p, piers', unit: 'in', only: ['auto', 'lock', 'range'] },
    { id: 'scP', grp: 'Details', label: 'Stud pitch p', unit: 'in', only: ['auto', 'lock', 'range'], dflt: P => ((P.studs || {}).zones || []).length ? 'lock' : 'auto', note: 'per pitch zone (span tenths); Auto: the largest pitch on 1/2 in passing SC1 (fatigue), SC2 (strength) and SC3 (pitch limits); Lock: the zones entered (none entered: the analysis zones, as the tab makes them)' },
    { id: 'scN', grp: 'Details', label: 'Studs per row', unit: '', int: true, only: ['auto', 'lock', 'range'], dflt: P => ((P.studs || {}).zones || []).length ? 'lock' : 'auto', note: 'Auto: as the analysis zones (the top flange width), raised by one only where the pitch would fall below the SC3 minimum' },
    { id: 'cf', grp: 'Details', label: 'Cross-frame angles (top, bottom, diagonals)', unit: 'in (leg)', only: ['auto', 'lock', 'range'], note: 'with diaphragms on (ADDIA): the lightest channel or rolled W of the lists (nominal area) per bay depth group passing CFD and CFE, and the bolts per end (as entered first, then more up to 8, then two lines); Range: the depth d. With several girder types: each type\'s run sizes the diaphragm against every girder of the bridge, the one found carried to the next type\'s run, and Apply writes it with the plates (the other bridge-wide details stay locked). Angle cross-frames: one angle for every member; Auto: the current frame type and bolts per end first (then X, K and more bolts where CF10, CF11 or CF4 need them), the lightest angle of the Cross-frames list passing CF1–CF11; Range: the leg size' },
    { id: 'weld', grp: 'Details', label: 'Flange-to-web fillet weld size', unit: 'in', only: ['auto', 'lock', 'range'], dflt: P => P.welds && P.welds.w !== '' && P.welds.w != null ? 'lock' : 'auto', note: 'Auto: the Table 6.13.3.4-1 minimum at each location, else the least size passing FW1–FW3 (6.13.3.2.4b, 6.13.5.3, 6.6.1.2)' }
  ];
  /* varsOf(P, s): the resolved mode of every variable (and of each field piece's plate variables): { id: { mode, min, max, step, forced } } */
  function varsOf(P, s) {
    const a = ((P && P.autodesign) || {}).vars || {}, out = {}, num = v => (v === '' || v == null || !isFinite(+v)) ? null : +v;
    const one = (V, e, base) => { let mode = e && ['auto', 'lock', 'range'].includes(e.mode) ? e.mode : base ? base.mode : (V.dflt ? V.dflt(P) : 'auto'), forced = V.lockIf ? V.lockIf(P) : '';
      if (forced || V.only.length === 1) { mode = 'lock'; forced = forced || V.note; }
      if (!V.only.includes(mode)) mode = V.only[0];
      if ((V.id === 'nb' || V.id === 'D' || V.id === 'trans' || V.id === 'oh' || V.id === 'spl') && s.mode === 'refine') { mode = 'lock'; forced = 'Refine current design keeps the layout'; }
      if (V.id === 'spl' && s.mode === 'check') { mode = 'lock'; forced = 'Check one change: the field splices as entered'; }
      if ((V.id === 'nb' || V.id === 'D' || V.id === 'oh') && s.mode === 'check') { mode = 'lock'; forced = 'Check one change: N_b and D as the change sets them'; }
      const src = e && e.mode ? e : base || {};
      return { mode, min: num(src.min), max: num(src.max), step: num(src.step), forced, ...(V.span ? { win: String(src.win || '') } : {}) }; };
    VARS.forEach(V => { out[V.id] = one(V, a[V.id]); if (V.piece || V.span) Object.keys(a).filter(k => k.startsWith(V.id + '#')).forEach(k => { out[k] = one(V, a[k], out[V.id]); }); });
    return out;
  }
  /* the bounds of a plate variable for field piece k (0-based): the piece's own entry, else the variable's */
  const vk = (S, id, k) => (S.V && (S.V[`${id}#${k + 1}`] || S.V[id])) || { mode: 'auto' };
  const inRange = (v, q) => q.mode !== 'range' || ((q.min == null || v >= q.min - 1e-9) && (q.max == null || v <= q.max + 1e-9));
  const clampR = (v, q) => q.mode !== 'range' ? v : Math.min(q.max != null ? q.max : Infinity, Math.max(q.min != null ? q.min : -Infinity, v));

  /* ---------- layouts ---------- */
  /* A layout: { nb, D, spl: [ft] (field splices), web: [{ x0, x1, tw }] (one per field piece), top, bot: [{ x0, x1, b, t }] (flange zones; the width is
     constant in a field piece), minLines (splice gage lines; null = the project's) }. */
  const supsOf = P => { const s = [0]; P.spans.lengths.forEach(L => s.push(r4(s[s.length - 1] + +L))); return s; };
  const piecesOf = (spl, Lt) => { const e = [0, ...spl.filter(x => x > 1e-6 && x < Lt - 1e-6), Lt]; return e.slice(1).map((x, i) => ({ x0: e[i], x1: x })); };
  const at = (list, x) => list.find(r => x >= r.x0 - 1e-9 && x < r.x1 - 1e-9) || list[list.length - 1];
  function merge(list, keys) { const out = []; list.forEach(r => { const la = out[out.length - 1]; if (la && keys.every(k => la[k] === r[k]) && Math.abs(la.x1 - r.x0) < 1e-6) la.x1 = r.x1; else out.push({ ...r }); }); return out; }
  /* adF(g): a girder of another type in a girder type's run project (SB-2 PR 3, typeProject: girders[i].adFixed, set only there, never
     saved): kept with its own plates, not designed and not checked; a saved project has none, so everything below works as before */
  const adF = g => !!(g && g.adFixed);
  /* layoutOf(P): the current design of girder 1 (SB-2 PR 3: the first girder that is not adFixed) as a layout (every plate girder of the project gets the same layout on Apply, as Suggest did) */
  function layoutOf(P) {
    const g = P.girders.find(q => !adF(q)) || P.girders[0], S = g.segments, Lt = supsOf(P)[P.spans.lengths.length], spl = (((P.framing || {}).splices) || []).map(Number).filter(x => x > 0 && x < Lt).sort((a, b) => a - b);
    const D = Math.max(...S.map(s => +s.D)), segAt = x => S.find(s => x >= s.x0 - 1e-9 && x < s.x1 - 1e-9) || S[S.length - 1];
    const web = piecesOf(spl, Lt).map(p => ({ ...p, tw: Math.max(...S.filter(s => s.x1 > p.x0 + 1e-6 && s.x0 < p.x1 - 1e-6).map(s => +s.tw)) }));
    const fl = k => { const out = []; piecesOf(spl, Lt).forEach(p => { const cuts = [p.x0, ...S.map(s => s.x0).filter(x => x > p.x0 + 1e-6 && x < p.x1 - 1e-6), p.x1];
      cuts.slice(1).forEach((x, i) => { const s = segAt((cuts[i] + x) / 2); out.push({ x0: cuts[i], x1: x, b: +s[k + 'B'], t: +s[k + 'T'] }); }); }); return merge(out, ['b', 't']); };
    return { nb: (P.xs || {}).nb || 0, D, spl, web, top: fl('top'), bot: fl('bot'), minLines: null };
  }
  /* segmentsOf(L): the sbd2 plate segments of a layout (every breakpoint of the web pieces and both flanges) */
  function segmentsOf(L) {
    const xs = [...new Set([...L.web, ...L.top, ...L.bot].flatMap(r => [r4(r.x0), r4(r.x1)]))].sort((a, b) => a - b), out = [];
    xs.slice(1).forEach((x, i) => { const m = (xs[i] + x) / 2, w = at(L.web, m), t = at(L.top, m), b = at(L.bot, m); if (x - xs[i] < 1e-6) return;
      out.push({ x0: xs[i], x1: x, D: L.D, tw: w.tw, topB: t.b, topT: t.t, botB: b.b, botT: b.t }); });
    return merge(out, ['D', 'tw', 'topB', 'topT', 'botB', 'botT']);
  }
  /* relayout(L0, spl): layout L0 with other field splices (Auto design, the splice variable; 2026-11-02): the web pieces cut at the new
     splices (each piece's t_w the thickest of L0 over it), the flange zones of L0 cut at them (their cut points kept). The per-piece plate
     variables (id#k) then mean piece k of this layout. */
  function relayout(L0, spl) {
    const Lt = L0.web[L0.web.length - 1].x1, segs = segmentsOf(L0), pcs = piecesOf(spl, Lt);
    const web = pcs.map(p => ({ ...p, tw: Math.max(...segs.filter(z => z.x1 > p.x0 + 1e-6 && z.x0 < p.x1 - 1e-6).map(z => +z.tw)) }));
    const cut = list => { const out = []; pcs.forEach(p => list.forEach(z => { const a = Math.max(z.x0, p.x0), b = Math.min(z.x1, p.x1); if (b > a + 1e-6) out.push({ x0: a, x1: b, b: z.b, t: z.t }); })); return merge(out, ['b', 't']); };
    return { ...L0, spl: spl.slice(), web, top: cut(L0.top), bot: cut(L0.bot) };
  }
  /* projectWith(P, L): a copy of the project with layout L on every plate girder; a new girder count spaces the girders equally over the same
     out-to-out girder width (Σ bays) and gives each plate girder the tributary b_eff of AASHTO LRFD 10th Ed. 4.6.2.6.1 (interior: the spacing;
     exterior: half the spacing plus the overhang); the field splices; the splice gage lines when the layout sets them. */
  function projectWith(P, L, det) {
    const Q = clone(P), xs = Q.xs;
    if (det && det.inputs) Object.entries(det.inputs).forEach(([k, v]) => { Q[k] = clone(v); });   // the candidate's detail inputs (sizeDetails)
    /* overhangs (L.oh = { L, R } ft; Auto design PR 2): the same out-to-out deck width W_deck = oh_L + Σ bays + oh_R, the girders equally spaced
       between the new overhangs; the overhang brackets' deck width (constructibility, P.constr.oh.wOH, entered or GirderDetail's default)
       moved by the change of the larger overhang, 12Δoh in (engine/constructibility.js ohFill measures it from the larger overhang) */
    const ohCh = !!(xs && L.oh && (Math.abs(L.oh.L - +xs.ohL) > 1e-9 || Math.abs(L.oh.R - +xs.ohR) > 1e-9));
    if (ohCh) { const Wd = +xs.ohL + (xs.bays || []).reduce((a, v) => a + +v, 0) + +xs.ohR, d12 = 12 * (Math.max(L.oh.L, L.oh.R) - Math.max(+xs.ohL, +xs.ohR));
      const C0 = (Q.constr && Q.constr.oh) || {}, w0 = +C0.wOH >= 0 && C0.wOH !== '' && C0.wOH != null ? +C0.wOH : (CN() ? CN().OH_DEF.wOH : 30);
      Q.constr = { ...(Q.constr || {}), oh: { ...C0, wOH: r4(Math.max(0, w0 + d12)) } };
      xs.ohL = r4(L.oh.L); xs.ohR = r4(L.oh.R); xs.bays = new Array((L.nb || xs.nb) - 1).fill(r4((Wd - L.oh.L - L.oh.R) / ((L.nb || xs.nb) - 1))); }
    if (xs && L.nb && (L.nb !== xs.nb || ohCh)) {
      const W = (xs.bays || []).reduce((a, v) => a + +v, 0), S = W / (L.nb - 1);
      // BEFF-3 (engineer's decision 2026-11-26, CLAUDE.md §4): a type with "Override b_eff" ticked goes back to the calculated width (the
      // override off, beffOv false) when Auto design changes the girder count or the overhangs, with a note (beffResetNote); the stored
      // g.beff is rewritten as before. Before: the override stayed ticked and the rewritten value was used on every line of the type.
      const ovs = Q.girders.map((g, i) => !!(MD().beffOvOf && MD().beffOvOf(P, P.girders[i])));
      xs.nb = L.nb; xs.bays = new Array(L.nb - 1).fill(r4(S)); xs.beamClass = {};
      const n0 = P.xs.nb;   // SBPOS (2026-12-29): exterior by the girder's line; the last line stays the last, an interior line stays interior
      Q.girders.forEach((g, i) => { const ext = MD().isExtGirder(P, P.girders[i]); g.beff = r4(12 * (ext ? S / 2 + (+xs.ohL >= +xs.ohR ? +xs.ohL : +xs.ohR) : S)); if (g.line != null) g.line = g.line >= n0 - 1 && n0 > 1 ? L.nb - 1 : Math.min(g.line, Math.max(0, L.nb - 2)); if (ovs[i]) g.beffOv = false; });
    }
    const segs = segmentsOf(L); Q.girders.forEach(g => { if (!adF(g)) g.segments = clone(segs); });   // SB-2 PR 3: an adFixed girder keeps its plates
    // field splices: into the project's framing; a project without framing (the Framing & bracing tab not set up) keeps none unless the layout has
    // splices (before 2026-10-31 a default framing was always added, which moved the brace points from the stiffener layout's cross-frames)
    if (Q.framing || L.spl.length) { Q.framing = Q.framing || MD().defaultFraming(); Q.framing.splices = L.spl.slice(); }
    if (L.minLines != null) { Q.splices = Q.splices || MD().defaultSplices(); Q.splices.bolts = { ...(Q.splices.bolts || {}), minLines: L.minLines }; }
    return Q;
  }
  /* beffResetNote(P, L) (BEFF-3, 2026-11-26): the note of projectWith's b_eff reset: the types whose "Override b_eff" Auto design turns off
     because layout L changes the girder count or the overhangs; null when none */
  function beffResetNote(P, L) {
    const xs = P && P.xs; if (!xs || !L) return null;
    const ohCh = !!(L.oh && (Math.abs(L.oh.L - +xs.ohL) > 1e-9 || Math.abs(L.oh.R - +xs.ohR) > 1e-9)); if (!(L.nb && (L.nb !== xs.nb || ohCh))) return null;
    const T = (P.girders || []).filter(g => MD().beffOvOf && MD().beffOvOf(P, g)); if (!T.length) return null;
    return `b_eff: Auto design changed the ${L.nb !== xs.nb ? `girder count (${xs.nb} → ${L.nb})` : 'overhangs'}, so "Override b_eff" is turned off for ${T.map(g => `${g.label || g.id} (entered ${(+g.beff).toFixed(1)} in)`).join(', ')}: ${T.length > 1 ? 'they take' : 'it takes'} the calculated width of each line (AASHTO LRFD 10th Ed. Art. 4.6.2.6.1; Girders & plates tab). Tick it again to enter a value.`;
  }
  /* weight and cost (per girder line × the girder count) */
  const lineWeight = L => segmentsOf(L).reduce((a, s) => a + (s.topB * s.topT + s.botB * s.botT + s.D * s.tw) * STEEL * (s.x1 - s.x0), 0);
  const transitions = L => ['top', 'bot'].reduce((a, k) => a + L[k].slice(1).filter((r, i) => !L.spl.some(x => Math.abs(x - r.x0) < 1e-6) && (r.t !== L[k][i].t || r.b !== L[k][i].b)).length, 0);
  /* ADGR (2026-12-09) and SBPRICE (2026-12-09, engineer: "a base price of Grade 50/50W girder plate" × multipliers, every one an editable field;
     "the auto design should use these inputs"). The price list: S.price (settings: DEF.price merged with P.autodesign.price, each value a number).
     gPrice(S, g): the $/lb of girder plate of grade g = c_base × m_g. plateW(L): one girder line's flange and web weights (lb).
     stfW(L, S, n): the intermediate transverse stiffeners of one girder line, n locations × sides × b_t t_p D × 490/1728 (lb; the Stiffeners tab's
     intermediate stiffener type, its length the web depth D, as the Steel bill of materials weighs it).
     costOf(L, S, nStiff): C = Σ c_base m_g W_plate + c_base m_stf m_g,st W_st + N_b (c_tr n_tr + c_sp n_sp). matchLegacy (the parity runs against
     Preliminary sizing): its own formula, c_s W + N_b(c_tr n_tr + c_sp n_sp + c_st n_st), with S.cost, as before. */
  const GR_KEYS = ['36', '50', '50W', 'HPS50W', 'HPS70W', '70'], WEATH = ['50W', 'HPS50W', 'HPS70W'];
  const PR_NUM = ['base', 'trans', 'splice', ...GR_KEYS.map(g => 'm_' + g), 'm_stf', 'm_xf'], PR_EA = ['e_stud', 'e_bolt', 'e_brg'];
  const pNum = v => { if (v === '' || v == null) return null; const x = typeof v === 'number' ? v : Number(String(v).trim()); return isFinite(x) && x >= 0 ? x : NaN; };
  function priceOf(a) {   // the price list in numbers: a value blank, not a number or negative takes the default (an 'each' price: null, not priced)
    a = a || {}; const o = {};
    PR_NUM.forEach(k => { const x = pNum(a[k]); o[k] = x != null && !isNaN(x) ? x : DEF.price[k]; });
    PR_EA.forEach(k => { const x = pNum(a[k]); o[k] = x != null && !isNaN(x) ? x : null; });
    return o;
  }
  const priceBad = a => [...PR_NUM, ...PR_EA].filter(k => { const x = pNum((a || {})[k]); return x != null && isNaN(x); });
  const gMult = (S, g) => { const m = ((S || {}).price || {})['m_' + g]; return m != null && isFinite(+m) ? +m : 1; };
  const gPrice = (S, g) => +((S || {}).price || DEF.price).base * gMult(S, g);
  const plateW = L => segmentsOf(L).reduce((a, s) => { const k = STEEL * (s.x1 - s.x0); a.top += s.topB * s.topT * k; a.bot += s.botB * s.botT * k; a.web += s.D * s.tw * k; return a; }, { top: 0, bot: 0, web: 0 });
  const stfW = (L, S, n) => (S.stf && n > 0 ? n * S.stf.sides * S.stf.bt * S.stf.tp * L.D * 490 / 1728 : 0);
  function steelCost(L, S) {
    const gr = S.gr || {}, W = plateW(L), parts = ['top', 'bot', 'web'].map(k => ({ k, g: gr[k] || '50W', w: W[k] * L.nb, m: gMult(S, gr[k] || '50W'), p: gPrice(S, gr[k] || '50W') }));
    return { total: parts.reduce((t, q) => t + q.p * q.w, 0), parts };
  }
  function costOf(L, S, nStiff) {
    const w = lineWeight(L) * L.nb, nt = transitions(L), ns = L.spl.length, n = nStiff || 0;
    if (S.matchLegacy) { const C = S.cost; return { w, wLine: w / L.nb, nTr: nt, nSpl: ns, nStiff: n, legacy: true, total: +C.steel * w + L.nb * (+C.trans * nt + +C.splice * ns + +C.stiff * n) }; }
    const R = S.price, sc = steelCost(L, S), ws1 = stfW(L, S, n), gS = S.stf ? S.stf.g : null, pS = S.stf ? R.base * R.m_stf * gMult(S, gS) : 0;
    const st = { w1: ws1, w: ws1 * L.nb, p: pS, g: gS, amt: pS * ws1 * L.nb }, lump = L.nb * (R.trans * nt + R.splice * ns);
    return { w, wLine: w / L.nb, nTr: nt, nSpl: ns, nStiff: n, steel: sc.parts, cS: sc.total, stf: st, lump, total: sc.total + st.amt + lump };
  }
  /* gradeCombos(P, S): the grade pairs the grade variable tries (engineer 2026-12-09: "flanges + web", "no mixing"): flanges (both) of
     grade f and web of grade w (every grade is priced since SBPRICE: c_base m_g), of one family (weathering 50W, HPS50W, HPS70W, or not: 36, 50, 70 (G70)), F_y(w) <= F_y(f) (a web
     stronger than its flanges is never cheaper and is not a hybrid of 6.10.1.3). The project's own grades first, so the current design is one of
     the runs. */
  function gradeCombos(P, S) {
    const M = MD(), Fy = g => ((M.GRADES || {})[g] || {}).Fy || 0, fam = g => WEATH.includes(g), pr = GR_KEYS, out = [];
    const cur = ((P.materials || {}).steel) || {}; if (cur.top && cur.web) out.push({ top: cur.top, bot: cur.bot || cur.top, web: cur.web, cur: true });
    pr.forEach(f => pr.forEach(w => { if (fam(f) !== fam(w) || Fy(w) > Fy(f) + 1e-9) return; if (out.some(o => o.top === f && o.bot === f && o.web === w)) return; out.push({ top: f, bot: f, web: w }); }));
    return out;
  }
  /* the steps of a candidate's weight, cost and plate rules (shown on the Auto design tab; CLAUDE.md §6) */
  function candSteps(L, S, c, extra) {
    const w = St().work('ad'), n = St().n, g = St().g, segs = segmentsOf(L);
    const wl = w.add({ id: 'wLine', label: 'Steel weight of one girder line (plates: flanges and web)', sym: 'W_{line}', eq: '\\sum (b_{t}t_{t} + b_{b}t_{b} + Dt_{w})(3.403)L_{seg}', sub: segs.map(s => `(${n(s.topB * s.topT + s.botB * s.botT + s.D * s.tw, 2)})(3.403)(${n(s.x1 - s.x0, 2)})`).join(' + '),
      value: c.wLine, unit: 'lb', d: 0, note: '3.403 lb/ft per in² of steel (0.490 kcf); stiffeners, cross-frames and splice plates are not in W.' });
    w.add({ id: 'w', label: 'Steel weight, all girders of the cross-section', sym: 'W', eq: 'N_{b}W_{line}', sub: `${L.nb}(${g(wl, 0)})`, value: c.w, unit: 'lb', d: 0 });
    if (c.legacy) { w.add({ id: 'cost', label: 'Cost (Preliminary sizing\'s price list: the parity runs, matchLegacy)', sym: 'C', eq: 'c_{s}W + N_{b}(c_{tr}n_{tr} + c_{sp}n_{sp} + c_{st}n_{st})', sub: `${n(+S.cost.steel, 2)}(${g(c.w, 0)}) + ${L.nb}(${g(+S.cost.trans, 0)}(${c.nTr}) + ${g(+S.cost.splice, 0)}(${c.nSpl}) + ${g(+S.cost.stiff, 0)}(${c.nStiff}))`, value: c.total, unit: '\\$', d: 0 }); }
    else {
      const R = S.price, pn = k => (k === 'top' ? 'top flange' : k === 'bot' ? 'bottom flange' : 'web');
      w.add({ id: 'costS', label: 'Girder plates (flanges and web), each at its grade\'s price', sym: 'C_{s}', eq: 'c_{b}(m_{top}W_{top} + m_{bot}W_{bot} + m_{web}W_{web})', sub: `${n(R.base, 2)}(${c.steel.map(q => `${n(q.m, 2)}(${g(q.w, 0)})`).join(' + ')})`, value: c.cS, unit: '\\$', d: 0,
        note: `c_b = the base price (Grade 50/50W girder plate) ${n(R.base, 2)} $/lb; ` + c.steel.map(q => `${pn(q.k)} ${q.g}: m = ${n(q.m, 2)}, W = ${g(q.w, 0)} lb`).join('; ') + ' (Costs tab).' });
      if (S.stf) {
        const st = c.stf, A = S.stf;
        w.add({ id: 'wSt', label: 'Intermediate transverse stiffeners, weight (all girders priced)', sym: 'W_{st}', eq: 'N_{b}n_{st}n_{s}b_{t}t_{p}D(490/1728)', sub: `${L.nb}(${c.nStiff})(${A.sides})(${n(A.bt, 3)})(${n(A.tp, 3)})(${n(L.D, 2)})(0.2836)`, value: st.w, unit: 'lb', d: 0,
          note: `n_st: intermediate stiffener locations per girder (the Shear & stiffeners layout); n_s = ${A.sides} (${A.sides === 2 ? 'both sides' : 'one side'} of the web), b_t × t_p of stiffener type ${A.type}, its length the web depth D (Stiffeners tab).` });
        w.add({ id: 'cSt', label: 'Intermediate transverse stiffeners, cost', sym: 'C_{st}', eq: 'c_{b}m_{stf}m_{g}W_{st}', sub: `${n(R.base, 2)}(${n(R.m_stf, 2)})(${n(gMult(S, st.g), 2)})(${g(st.w, 0)})`, value: st.amt, unit: '\\$', d: 0,
          note: `m_stf = ${n(R.m_stf, 2)} (stiffeners, connection plates and bearing stiffeners); m_g = the multiplier of grade ${st.g} (the stiffener grade, Stiffeners tab).` });
      }
      w.add({ id: 'cost', label: 'Cost (the price list of the Costs tab)', sym: 'C', eq: `C_{s}${S.stf ? ' + C_{st}' : ''} + N_{b}(c_{tr}n_{tr} + c_{sp}n_{sp})`, sub: `${g(c.cS, 0)}${S.stf ? ` + ${g(c.stf.amt, 0)}` : ''} + ${L.nb}(${g(R.trans, 0)}(${c.nTr}) + ${g(R.splice, 0)}(${c.nSpl}))`,
        value: c.total, unit: '\\$', d: 0, note: `n_tr: flange thickness or width changes per girder away from the field splices; n_sp: field splice locations per girder; c_tr, c_sp: the lump prices per girder line.${S.stf ? '' : ' No intermediate stiffener type on the Stiffeners tab: the stiffeners are not priced.'}` });
    }
    (extra || []).forEach(s => w.steps.push(s));
    return w.steps;
  }
  /* costNow(P, nStiff, o) (SBCOST, 2026-12-07; the report's Cost estimate): the current design priced as the "now" row of the Candidates
     table prices it, run() cur: costOf(layoutOf(P), settings(P), nStiff), girder 1's plates on N_b girder lines. o (optional): { t: girder
     type t's plates in place of girder 1's (layoutOf of the project with that type alone: the "now" row of type t's run, typeProject), n: the
     number of girder lines priced in place of N_b }. Returns { L, S, c (costOf), steps (candSteps) }. Nothing is changed. */
  function costNow(P, nStiff, o) {
    o = o || {}; const S = settings(P), L0 = layoutOf(o.t == null ? P : { ...P, girders: [P.girders[o.t]] }), L = o.n != null ? { ...L0, nb: o.n } : L0, c = costOf(L, S, nStiff);
    return { L, S, c, steps: candSteps(L, S, c) };
  }

  /* ---------- span-to-depth guidance (AASHTO LRFD 10th Ed. Art. 2.5.2.6.3, Table 2.5.2.6.3-1, p. 2-14: optional criteria) ----------
     depthGuide(spans, cont): the steel I-girder rows of the table, L = the longest span (ft): depth of the I-beam portion of a composite
     I-beam k_I L (0.033 simple, 0.027 continuous) and overall depth of the composite I-beam k_O L (0.040 simple, 0.032 continuous), in
     inches (× 12). The Auto design depth rule (proportions(), depthList) takes the I-beam portion row; depthFlag() both rows (F6). */
  function depthGuide(spans, cont) {
    const Ls = Math.max(...spans.map(Number)), kI = cont ? 0.027 : 0.033, kO = cont ? 0.032 : 0.040;
    return { Ls, cont: !!cont, kI, kO, needI: kI * Ls * 12, needO: kO * Ls * 12 };
  }
  /* depthFlag(P, gi) (F6, 2026-11-19; engineer: an informational flag, never a failure): girder type gi against depthGuide. d_s = the
     shallowest D + t_ft + t_fb of its plate segments (the I-beam portion); d_o = d_s + haunch + t_deck (deck total thickness: the overall
     composite depth; noncomposite: d_s). Below either row: flagged ("below optional AASHTO depth guidance"). The owner decides whether
     2.5.2.6.3 applies (it is optional, e.g. clearance-limited structures); nothing here enters a check, ratio or verdict.
     Returns null without plates or spans, else { gi, label, G (depthGuide), ds, dO, rows: [{ id, row, k, need, have, ok }], flagged, text, steps }. */
  function depthFlag(P, gi) {
    const g = (P.girders || [])[gi], spans = ((P.spans || {}).lengths || []).map(Number).filter(v => v > 0); if (!g || !(g.segments || []).length || !spans.length) return null;
    const cont = P.spans.continuity !== 'simple' && spans.length > 1, G = depthGuide(spans, cont), d = P.deck || {}, comp = d.composite !== false, n = St().n;
    const sg = g.segments.reduce((b, s) => (!b || s.D + s.topT + s.botT < b.D + b.topT + b.botT ? s : b), null), ds = sg.D + sg.topT + sg.botT;
    const hh = +d.haunch || 0, td = +d.tdeck > 0 ? +d.tdeck : +d.ts || 0, dO = comp ? ds + hh + td : ds, w = St().work('dg'), sp = cont ? 'continuous' : 'simple', ref = `${ED} Art. 2.5.2.6.3, Table 2.5.2.6.3-1 (p. 2-14)`;
    w.add({ id: 'L', label: `Span length L for the table (the longest span; ${sp} spans)`, sym: 'L', eq: '\\max L_{k}', sub: spans.map(v => n(v, 2)).join(',\\ '), value: G.Ls, unit: 'ft', d: 2, ref });
    w.add({ id: 'ds', label: `Depth of the steel I-beam portion (shallowest plate segment, x = ${n(sg.x0, 2)} to ${n(sg.x1, 2)} ft)`, sym: 'd_{s}', eq: 'D + t_{ft} + t_{fb}', sub: `${n(sg.D, 3)} + ${n(sg.topT, 4)} + ${n(sg.botT, 4)}`, value: ds, unit: 'in', d: 3, ref });
    const rows = [{ id: 'I', row: 'Depth of I-beam portion of composite I-beam', k: G.kI, need: G.needI, have: ds, sym: 'd_{s}' }];
    if (comp) { w.add({ id: 'do', label: 'Overall depth of the composite I-beam (steel + haunch + deck total thickness)', sym: 'd_{o}', eq: 'd_{s} + h_{h} + t_{deck}', sub: `${n(ds, 3)} + ${n(hh, 3)} + ${n(td, 3)}`, value: dO, unit: 'in', d: 3, ref });
      rows.unshift({ id: 'O', row: 'Overall depth of composite I-beam', k: G.kO, need: G.needO, have: dO, sym: 'd_{o}' }); }
    rows.forEach(q => { q.ok = q.have >= q.need - 1e-9;
      w.add({ id: q.id, label: `${q.row} (${sp} spans): ${q.ok ? 'meets' : 'below'} the optional guidance`, sym: `${q.k}L(12)`, eq: `\\le ${q.sym}`, sub: `${q.k}(${n(G.Ls, 2)})(12) = ${n(q.need, 2)}\\ \\text{in}\\ ${q.ok ? '\\le' : '\\gt'}\\ ${n(q.have, 2)}`, value: q.ok ? 'meets' : 'below (Note)', unit: '', ref, ok: q.ok,
        note: 'Optional criterion (2.5.2.6.3: applies where the owner invokes span-to-depth controls; e.g. clearance-limited structures may be shallower). Informational: not a check, not in any ratio, status or verdict.' }); });
    const flagged = rows.some(q => !q.ok), lab = g.label || g.id || `G${gi + 1}`;
    const text = `${lab}: ${flagged ? 'below optional AASHTO depth guidance' : 'meets the optional AASHTO depth guidance'} (2.5.2.6.3, Table 2.5.2.6.3-1, ${sp} spans, L = ${n(G.Ls, 2)} ft): ${rows.map(q => `${q.row.toLowerCase()} ${q.k}L = ${q.k}(${n(G.Ls, 2)})(12) = ${n(q.need, 2)} in ${q.ok ? '≤' : '>'} ${n(q.have, 2)} in`).join('; ')}.`;
    return { gi, label: lab, G, ds, dO, hh, td, seg: { D: sg.D, topT: sg.topT, botT: sg.botT, x0: sg.x0, x1: sg.x1 }, comp, rows, flagged, text, steps: w.steps };
  }

  /* ---------- 6.10.2 proportion limits and the depth rule (sizing rules, also reported) ---------- */
  function proportions(L, P, S) {
    const w = St().work('ad.prop'), n = St().n, out = []; const segs = segmentsOf(L), Ls = Math.max(...P.spans.lengths.map(Number)), cont = P.spans.continuity !== 'simple' && P.spans.lengths.length > 1;
    // ADWN (2026-11-09): a limit the settings make a warning only (S.lim.depthWarn: the span-to-depth guidance; S.lim.propWarn: the 6.10.2
    // limits) does not reject the design; it is listed in warns ({ id, label, r, ref }) and its step says so. The check itself is unchanged.
    const add = (id, label, sym, eq, sub, dem, cap, ref) => { const ok = dem <= cap + 1e-9, wo = !ok && (id === 'depth' ? !!S.lim.depthWarn : !!S.lim.propWarn);
      w.add({ id, label, sym, eq, sub, value: dem / cap, unit: '', d: 3, ref, ok, ...(wo ? { note: `Not met: WARNING only (Auto design setting "${id === 'depth' ? 'span-to-depth guidance' : '6.10.2 proportion limits'} as warning only"); the design is not rejected for it.` } : {}) });
      out.push({ id, ok, warn: wo, r: dem / cap, step: 'ad.prop.' + id, label, ref }); };
    segs.forEach((s, i) => { const k = i + 1, Iyc = s.topT * s.topB ** 3 / 12, Iyt = s.botT * s.botB ** 3 / 12;
      add(`w${k}`, `Segment ${k}: web slenderness`, '\\frac{D}{t_{w}}', '\\le 150', `\\frac{${n(s.D, 2)}}{${n(s.tw, 4)}} = ${n(s.D / s.tw, 1)} \\le 150`, s.D / s.tw, 150, `${ED} Eq. 6.10.2.1.1-1`);
      ['top', 'bot'].forEach(f => { const b = s[f + 'B'], t = s[f + 'T'], nm = f === 'top' ? 'top' : 'bottom';
        add(`b${f[0]}${k}`, `Segment ${k}: ${nm} flange slenderness`, '\\frac{b_{f}}{2t_{f}}', '\\le 12.0', `\\frac{${n(b, 2)}}{2(${n(t, 4)})} = ${n(b / 2 / t, 2)} \\le 12.0`, b / 2 / t, 12, `${ED} Eq. 6.10.2.2-1`);
        add(`d${f[0]}${k}`, `Segment ${k}: ${nm} flange width`, '\\frac{D}{6}', '\\le b_{f}', `\\frac{${n(s.D, 2)}}{6} = ${n(s.D / 6, 2)} \\le ${n(b, 2)}`, s.D / 6, b, `${ED} Eq. 6.10.2.2-2`);
        add(`t${f[0]}${k}`, `Segment ${k}: ${nm} flange thickness`, '1.1t_{w}', '\\le t_{f}', `1.1(${n(s.tw, 4)}) = ${n(1.1 * s.tw, 3)} \\le ${n(t, 4)}`, 1.1 * s.tw, t, `${ED} Eq. 6.10.2.2-3`); });
      add(`i${k}`, `Segment ${k}: flange proportions`, '0.1 \\le \\frac{I_{yc}}{I_{yt}}', '\\le 10', `\\frac{I_{yc}}{I_{yt}} = \\frac{${n(Iyc, 1)}}{${n(Iyt, 1)}} = ${n(Iyc / Iyt, 3)}`, Math.max(0.1 / (Iyc / Iyt), (Iyc / Iyt) / 10), 1, `${ED} Eq. 6.10.2.2-4`); });
    if (S.lim.depthRule) { const tf = Math.min(...segs.map(s => s.topT + s.botT)), dg = L.D + tf, DG = depthGuide(P.spans.lengths, cont), k = DG.kI, need = DG.needI;   // F6: depthGuide (same values)
      add('depth', 'Minimum depth of the steel I-beam portion (optional criterion, applied as Preliminary sizing does)', 'd_{min}', `${k}L`, `${k}(${n(Ls, 1)})(12) = ${n(need, 2)} \\le D + t_{ft} + t_{fb} = ${n(dg, 2)}`, need, dg, `${ED} Table 2.5.2.6.3-1`); }
    return { ok: out.every(q => q.ok || q.warn), items: out, steps: w.steps, warns: out.filter(q => q.warn).map(q => ({ id: q.id, label: q.label, r: q.r, ref: q.ref, step: q.step })) };
  }

  /* ---------- splice bolt fit: the flange width for nl gage lines each side of the web (engine/splices.js autoDesign needB, DT10) ---------- */
  function boltFitWidth(P, tw, nl) {
    const Sp = SP(); if (!Sp) return 0; const s = Sp.settings(P), O = OW(), owner = ((P.ownerRules || {}).owner) || 'AASHTO', rOv = O ? O.rule(owner, 'spl.ovs') : null;
    const bt = Sp.BOLT[s.bolts.d] || Sp.BOLT['0.875'], d = bt.d, u4 = v => Math.ceil(v * 4 - 1e-6) / 4, em = Math.max(bt.emin[s.bolts.edge === 'sh' ? 'sh' : 'cut'], rOv ? +rOv.value.edge : 0);
    const C1 = parseFloat(s.bolts.c1) > 0 ? parseFloat(s.bolts.c1) : ({ '0.75': 1.25, '0.875': 1.5, '1': 1.625, '1.125': 1.75 }[s.bolts.d] || 1.5), cw = +s.clr.cw || 0.5, g = u4(Math.max(3, 3 * d));
    const ownerMin = rOv ? +rOv.value.tp : 0, Sx = window.SBDSplicesUI && window.SBDSplicesUI.envOf ? window.SBDSplicesUI.envOf(P).minPlate : 0.375, twp = Math.max(0.5, ownerMin, Sx);   // web splice plate: 1/2 in or the owner minimum (Preliminary sizing spTwp)
    const g0 = u4(Math.max(tw / 2 + twp + cw + em, tw / 2 + twp + C1));
    return Math.ceil(2 * (g0 + (nl - 1) * g + em) * 4 - 1e-6) / 4;
  }
  const minLinesOf = P => { const Sp = SP(); return Sp ? Math.max(1, Math.round(parseFloat(Sp.settings(P).bolts.minLines) || 1)) : 1; };

  /* ---------- the hand-off-shaped payload of a girder's analysis (ui/fatigue.js fromAnalysis, copied; the analysis is passed in) ---------- */
  /* Kept operation for operation the same as ui/fatigue.js fromAnalysis (tests/engine/autodesign.test.mjs compares the Fatigue & studs results
     built from both), so the flexure, shear, fatigue and stud checks of a candidate are the ones the tabs show. */
  function payloadOf(P, gi, R) {
    const FA_ = FA(), FX_ = FX(), Q = P.studs || MD().defaultStuds(), M = MD();
    // as ui/fatigue.js since the sb-ped-owner PR: LL+IM with the pedestrian load once (SBDAnalysis.llPL), M_PL its part
    const g = P.girders[gi], xs = R.x, st = R.st, f = R.fat, ll = AN().llPL ? AN().llPL(R) : R.ll, q = R.pl, A = (o, i) => (o ? o.M[i] : 0);
    const inner = new Set((R.supIdx || []).slice(1, -1));   // V_FAT at an interior support from one side (as ui/fatigue.js fromAnalysis, 2026-11-01)
    const vf = i => { if (!inner.has(i)) return [Math.max(f.VRpos[i], f.VLpos[i]), Math.min(f.VRneg[i], f.VLneg[i])];
      return f.VRpos[i] - f.VRneg[i] >= f.VLpos[i] - f.VLneg[i] ? [f.VRpos[i], f.VRneg[i]] : [f.VLpos[i], f.VLneg[i]]; };
    const stations = xs.map((x, i) => ({ x, M_DC1: st.DC1.M[i], M_DC2: st.DC2.M[i], M_DW: st.DW.M[i], M_LLpos: ll.Mpos[i], M_LLneg: ll.Mneg[i], M_UT: A(st.UT, i), M_UF: A(st.UF, i),
      M_FATpos: f.Mpos[i], M_FATneg: f.Mneg[i], V_DC1: Math.abs(st.DC1.VR[i]), V_DC2: Math.abs(st.DC2.VR[i]), V_DW: Math.abs(st.DW.VR[i]),
      V_FATpos: vf(i)[0], V_FATneg: vf(i)[1], ...(q ? { M_PLpos: q.Mpos[i], M_PLneg: q.Mneg[i] } : {}) }));
    const zones = window.SBDModel.wsSegments(P, g.segments).map(s => ({ startX: s.x0, endX: s.x1, web: { depth: s.D, thickness: s.tw }, topFlange: { width: s.topB, thickness: s.topT }, botFlange: { width: s.botB, thickness: s.botT } }));
    const m = P.materials, d = P.deck, h0 = R.h0, ext = P.girders.find(q => q.position === 'exterior'), beffB = (window.SBDModel && window.SBDModel.beffBridge ? window.SBDModel.beffBridge(P, g) : (ext || g).beff);
    const pl = { _schema: 'sbd2-analysis', pedestrianInLL: !!q, stations, member: { supports: R.sup.slice(), spans: R.spans.slice() }, section: { zones },
      ownerRules: { owner: (P.ownerRules || {}).owner || 'AASHTO', haunchInProperties: !h0 },
      girderDetail: { label: g.label || g.id, girder: gi + 1, position: MD().posOf(P, g), materials: { Fyf: M.GRADES[m.steel.top].Fy, Fyw: M.GRADES[m.steel.web].Fy, fc: m.concrete.fc, wc: m.concrete.wc, gradeFlange: m.steel.top, gradeWeb: m.steel.web },
        deck: { ts: d.ts, haunch: d.haunch, beff: (window.SBDModel && window.SBDModel.beffOf ? window.SBDModel.beffOf(P, g) : g.beff), Ar: window.SBDModel.arTotal(P, window.SBDModel.beffOf ? window.SBDModel.beffOf(P, g) : g.beff) }, bracing: { Lb: (P.stiffeners && P.stiffeners.layout.frames.Lb) || 25 },
        skew: { bySupport: ((P.xs || {}).skews || []).slice(), max: Math.max(0, ...((P.xs || {}).skews || []).map(Math.abs)) }, details: {} } };
    const gFI = (v => v > 0 ? v : 1.75)(+((P.fatigue || {}).gam || {}).fI);   // FONE (2026-11-01): pitch sizing with the Fatigue I γ of the inputs (was 1.75)
    const GS = window.SBDModel.wsSegments(P, g.segments), dd = +Q.d, Zr = 7.0 * Math.PI * dd * dd / 4, segAt = x => GS.find(s => x >= s.x0 - 1e-9 && x < s.x1) || GS[GS.length - 1];   // UWS: the design (net) plates, as ui/fatigue.js studsOf
    const n = SEC().modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule).n, r1 = v => +(+v).toFixed(1), r2 = v => +(+v).toFixed(2);   // F1 (2026-11-19): w_c for E_c (OWN17), as ui/fatigue.js studsOf
    const vRng = (a, b) => Math.max(0, ...stations.filter(s => s.x >= a - 1e-9 && s.x <= b + 1e-9).map(s => s.V_FATpos - s.V_FATneg));
    const zs = [], qz = [];
    R.spans.forEach((L, k) => { const x0 = R.sup[k]; for (let z = 0; z < 10; z++) { const a = x0 + z * L / 10, b = a + L / 10, s = segAt((a + b) / 2), S = FA_.secSet(s.D, s, { ts: d.ts, hh: h0 ? 0 : d.haunch, beff: beffB, n, Ar: 0, dr: 0 }), c = S.cn, Qs = beffB * d.ts / n * (S.ySlab - c.yb);
      const nr = Math.max(2, Math.min(4, Math.floor((s.topB - 2 - dd) / 4) + 1)), vr = r1(vRng(a, b)), preq = vr > 0 ? nr * Zr / (gFI * vr * Qs / c.I) : 48, p = Math.max(6 * dd, Math.min(24, Math.floor(preq * 2) / 2));
      zs.push({ x1: r2(a), x2: r2(b), nr, p }); qz.push({ name: `Span ${k + 1}, ${z / 10}L to ${(z + 1) / 10}L`, Vfr: vr }); } });
    // FONE (2026-11-01): the region envelope with the owner's η, m (factorsOwner, as the Flexure tab; was FX_.factors()); m kept off the pedestrian part (GD45)
    const own = P.ownerRules || { owner: 'AASHTO', eta: {} }, G = FX_.factorsOwner(OW().loadFactors(own.owner, own.eta, (P.xs || {}).nb)), mO = G.m > 0 ? G.m : 1, pe = (v, q) => v - (+q || 0) + (+q || 0) / mO;
    const Mup = stations.map(s => FX_.envelopeStrI({ DC1: s.M_DC1, DC2: s.M_DC2, DW: s.M_DW, LLp: pe(s.M_LLpos, s.M_PLpos), LLn: pe(s.M_LLneg, s.M_PLneg), UT: s.M_UT, UF: s.M_UF }, G).max), ns = R.spans.length, supN = k => k === 0 ? 'Abut. 1' : k === ns ? 'Abut. 2' : `Pier ${k}`;
    const regions = []; R.spans.forEach((L, k) => { const x0 = R.sup[k]; let xm = x0 + L / 2, mx = -Infinity; stations.forEach((s, i) => { if (s.x > x0 && s.x < x0 + L && Mup[i] > mx) { mx = Mup[i]; xm = s.x; } });
      [[x0, k], [x0 + L, k + 1]].forEach(([xs0, ks]) => regions.push({ name: `${supN(ks)} to max. positive, Span ${k + 1}`, kind: ks > 0 && ks < ns && R.cont ? 'pier' : 'end', x1: r2(Math.min(xs0, xm)), x2: r2(Math.max(xs0, xm)) })); });
    pl.girderDetail.details.studs = { d: dd, h: Q.h, Fu: Q.Fu, transverseSpacing: Q.st, zones: zs, results: { zones: qz, regions, gaps: [], beff: beffB, gamI: (v => v > 0 ? v : 1.75)(+((P.fatigue || {}).gam || {}).fI), QnEntered: false } };   // SCGAM (2026-11-01): was gamI: Q.gamFat
    pl.girderDetail.details.fatigue = { ADTT: P.fatigue.ADTT, p: P.fatigue.p, life: P.fatigue.life, limit: P.fatigue.limit };
    return pl;
  }

  /* ---------- the live-load runs: exact (memoized by input) or the screen's reference (one run per vehicle, any stiffness) ---------- */
  /* ADSP (2026-11-26, speed only; every result unchanged, tests/engine hash proof in the PR): exact (X) holds the runs keyed by their whole
     input: the moving-load runs, and staticAnalysis, camber and deflection (pure functions of their input; deflection by the run object it
     is given). ctx.llx (jointRun) shares X between runs; the screen's reference ('ref|…', any stiffness) stays in the run's own cache. The
     reference run is also kept under its exact key (and taken from it when that input already ran): the same input, the same result,
     so the full check of the current design no longer repeats the moving-load run of the first screen. */
  const exKey = v => JSON.stringify(v, (k, x) => typeof x === 'number' && (!isFinite(x) || Object.is(x, -0)) ? `#${Object.is(x, -0) ? '-0' : String(x)}` : x);   // NaN, ±Infinity and -0 kept apart
  const deflMemo = new WeakMap();   // run object → Map(options key → deflection)
  function liveLoad(cache, approx, X) {
    const ML0 = window.SharedMovingLoad, key = m => JSON.stringify(m); X = X || cache;
    const memo = (k, f) => { if (!X.has(k)) X.set(k, f()); return X.get(k); };
    /* SSIL (2026-11-26): a simple-span model with statics influence lines (m.ilStatics) gives the same envelopes for any stiffness on the same
       spans and mesh (segment lengths): the first such run is kept under the model without the I's ('ss|…') and handed to the next as
       opt.reuse (shared/moving-load.js analyze), which then skips the vehicle sweep; its stiffness (deflection) is still its own */
    const ssKey = m => 'ss|' + exKey({ ...m, segs: (m.segs || []).map(q => ({ ...q, I: null })) });
    const exact = (m, o) => { const k = key(m); if (X.has(k)) return X.get(k);
      let R; if (m.simple && m.ilStatics) { const sk = ssKey(m), R0 = X.get(sk); R = ML0.analyze(m, R0 ? { ...(o || {}), reuse: R0 } : o); if (!R0) X.set(sk, R); } else R = ML0.analyze(m, o);
      X.set(k, R); return R; };
    return { ...ML0,
      analyze: (m, o) => { if (approx) { const k = 'ref|' + m.short + '|' + JSON.stringify([m.spans, m.scanKeys.length]); if (!cache.has(k)) cache.set(k, exact(m, o)); return cache.get(k); }
        return exact(m, o); },
      deflection: (R, o) => { const k = 'defl|' + (approx ? 'ref' : '') + JSON.stringify(o); if (approx) { if (!cache.has(k)) cache.set(k, ML0.deflection(R, o)); return cache.get(k); }
        if (!R || typeof R !== 'object') return ML0.deflection(R, o);
        let D = deflMemo.get(R); if (!D) deflMemo.set(R, D = new Map()); const dk = exKey(o); if (!D.has(dk)) D.set(dk, ML0.deflection(R, o)); return D.get(dk); },
      staticAnalysis: spec => memo('sa|' + exKey(spec), () => ML0.staticAnalysis(spec)),
      camber: (st, o) => memo('cam|' + exKey([st, o]), () => ML0.camber(st, o)) };
  }
  function withLL(ctx, approx, fn) {
    const ML0 = window.SharedMovingLoad; if (!ctx.ll) ctx.ll = new Map(); window.SharedMovingLoad = liveLoad(ctx.ll, approx, ctx.llx);
    try { return fn(); } finally { window.SharedMovingLoad = ML0; }
  }

  /* ---------- evaluation of a project: the checks of every module, with the ratios mapped to the plate that controls them ---------- */
  /* part of a flexure / constructibility check: 'top', 'bot', 'web' (by its title, as the tabs word them; compression / tension by the region) */
  function partOf(c, pos, comp) {
    const t = String(c.title || ''), k = String(c.key || '');
    if (c.id === 'GS4' || c.id === 'GS22') return 'deck';   // B3: deck reinforcement / method, not a plate (no plate sizing from it)
    if (/web|shear/i.test(t) || k === 'web' || k === 'shear' || k === 'v' || k === 'vf' || k === 'vc') return 'web';
    if (/top flange/i.test(t) || k === 'svt') return 'top'; if (/bottom flange/i.test(t) || k === 'svb') return 'bot';
    const cf = comp || (pos ? 'top' : 'bot'), tf = cf === 'top' ? 'bot' : 'top';
    if (/compression|_\{?nc\}?|a6c|fnc|ncC/i.test(k + ' ' + t)) return cf; if (/tension|a6t|fnt|ncT/i.test(k + ' ' + t)) return tf;
    if (k === 'mn' || k === 'fl') return 'bot'; if (k === 'duct') return 'top';
    return cf;
  }
  /* evaluate(P, opt): opt = { level: 'screen' | 'full', ctx (caches) }. Returns { pass, ratio, gov: { mod, id, title, r, x, g, step, tab },
     hits: [{ x, part, r, g }] (the plate-driving ratios at each station), fails: [ … ], warns, nStiff, mods: { … } (full: each module's result) } */
  function evaluate(P, opt) {
    opt = opt || {}; const full = opt.level === 'full', ctx = opt.ctx || {}, hits = [], fails = [], warns = [], mods = {}, jkW = { ids: new Set(), gl: new Set(), r: 0 }; let gov = null, nStiff = 0;
    const modGov = {};   // the governing item of each module (the compare view; the Apply test against the tabs)
    // ADWN (2026-11-09): with "6.10.2 proportion limits as warning only" (S.lim.propWarn), a flexure GS1–GS3 item over 1.0 is not a failure
    // and does not set the governing ratio here; it is kept in propW (the candidate's WARNING flag) and in modGov (as the Flexure tab shows it)
    const PW = opt.propWarn != null ? !!opt.propWarn : (((P.autodesign || {}).limits || {}).propWarn === true), propW = [];   // as settings(P).lim.propWarn
    const take = (o) => { if (PW && o.mod === 'flexure' && /^GS[123]$/.test(o.id) && isFinite(o.r) && o.r > 1 + 1e-9) { propW.push(o); if (!modGov[o.mod] || o.r > modGov[o.mod].r) modGov[o.mod] = o; return; }
      if (!isFinite(o.r)) { if (o.fail && o.r === Infinity) { fails.push(o); modGov[o.mod] = o; } return; } if (!gov || o.r > gov.r) gov = o; if (!modGov[o.mod] || (isFinite(modGov[o.mod].r) && o.r > modGov[o.mod].r)) modGov[o.mod] = o; if (o.fail || o.r > 1 + 1e-9) fails.push(o); };
    const v = MD().validate(P); if (v.errors.length) return { pass: false, ratio: Infinity, gov: { mod: 'model', id: 'input', title: v.errors[0].msg, r: Infinity }, hits, fails: [{ mod: 'model', title: v.errors[0].msg }], warns, nStiff, mods };
    const own = P.ownerRules || { owner: 'AASHTO', eta: {} };
    const nD = P.girders.filter(g => !adF(g)).length || 1;   // SB-2 PR 3: the girders designed (all of them in a saved project)
    for (let gi = 0; gi < P.girders.length; gi++) {
      if (adF(P.girders[gi])) continue;   // SB-2 PR 3: another girder type of a type's run (typeProject): not checked here
      const gl = P.girders[gi].label || P.girders[gi].id, gm = { g: gi, gl };
      const R = withLL(ctx, !full, () => AN().analyzeGirder(P, gi));
      if (R.errors && R.errors.length) { const o = { ...gm, mod: 'analysis', id: 'analysis', title: R.errors.join(' '), r: Infinity, fail: true }; take(o); continue; }
      // brace points and f_ℓ: engine/framing.js design(), the one source of the Flexure and Constructibility tabs (SB2-W1, SB2-W2): f_ℓ as
      // entered on the Flexure tab (P.flexure.fl) or on the Constructibility tab (P.constr.flC), else from skew (C6.10.1) (C-16, 2026-10-31)
      const flIn = o => { const v = +o; return isFinite(v) && v > 0 ? v : 0; };
      const DF = FRM() ? FRM().design(P, gi, { fl: flIn((P.flexure || {}).fl) }) : null, DC = FRM() ? FRM().design(P, gi, { fl: flIn((P.constr || {}).flC) }) : null;
      const pl = payloadOf(P, gi, R), Fr = DF && DF.br ? DF.br : null;
      /* no framing (or framing with errors): the Flexure tab's fallback (ui/flexure.js build, analysis path), the stiffener layout's cross-frames:
         the stations entered (frames.at) with the supports, else L_b = frames.Lb in each span (the payload's bracing.Lb, the same value). Before
         (2026-10-31, Auto design PR 2): L_b = frames.Lb even where frames.at was entered (AASHTO LRFD 10th Ed. 6.10.8.2.3, 6.10.1.6) */
      const frIn = (((P.stiffeners || {}).layout || {}).frames) || {}, brNo = !Fr && Array.isArray(frIn.at) && frIn.at.length ? [...new Set([...R.sup, ...frIn.at.map(Number)])].sort((a, b) => a - b) : null;
      // flexure (GS5–GS13) at every station, on this analysis (the Fatigue tab's GS17 path, the project's deck and materials)
      const d = FX().fromPayload(pl, { owner: own.owner, rebar: window.SBDModel.deckRebar(P), lf: OW().loadFactors(own.owner, own.eta, (P.xs || {}).nb),   // lf: owner η, m (sb-ped-owner PR, as the Flexure tab)
        ...(Fr ? { braces: Fr.braces, lenOf: Fr.lenOf } : brNo ? { braces: brNo } : {}) }), m = P.materials, G = MD().GRADES;
      const nr = SEC().modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule);
      Object.assign(d.prj, { n: nr.n, mat: MD().fywMat(P, { Fyt: G[m.steel.top].Fy, Fyb: G[m.steel.bot].Fy, Fyw: G[m.steel.web].Fy, Fyr: m.rebar.Fyr, fc: m.concrete.fc }), rebarInPositive: !!P.deck.rebarInPositiveMp });
      d.prj.deck.tdeck = P.deck.tdeck; if (P.deck.composite === false) d.prj.deck.composite = false;
      d.prj.rolled = window.SBDRolled ? window.SBDRolled.webs(P.girders[gi]) : [];   // ROLLTW (2026-12-03): GS1 t_w ≥ 0.25 in of a rolled shape (6.7.3), as the Flexure tab
      d.prj.plateSegs = window.SBDRolled ? ((P.girders[gi] || {}).segments || []).filter(s => !window.SBDRolled.shapeOf(s)).map(s => ({ x0: +s.x0, x1: +s.x1 })) : [];   // SBLTB2 (2026-12-08): built-up wins at a rolled / plate joint (A6 k_c, LTB F_yr)
      d.locs.forEach(L => { L.fl = DF ? DF.fl || 0 : 0; if (DF) Object.assign(L, DF.locFl(L.x)); });   // F3 (2026-11-19): f_ℓ,skew per location (as the Flexure tab)
      const Gr = FX().girder(d.locs, d.prj, { supports: d.supports }); mods['flex' + gi] = Gr;
      Gr.rows.forEach(r => r.checks.forEach(c => { if (!c.inUse || !isFinite(c.ratio)) return; const o = { ...gm, mod: 'flexure', tab: 'flex', id: c.id, title: c.title, r: c.ratio, x: r.x, step: c.step, part: partOf(c, r.pos) }; hits.push(o); take(o); }));
      // flange fatigue GS17 (engine/fatigue.js flange on each flexure row, as the Fatigue & studs tab)
      const FS = FA().settings(P.fatigue || MD().defaultFatigue()), sup = R.sup, B = FA().supports({ ok: true, spans: R.spans, cont: R.cont });
      Gr.rows.forEach(r => { const q = FA().flange(r, { set: FS, B, catT: (P.fatigue || {}).catT || 'B', catB: (P.fatigue || {}).catB || 'B' });
        q.items.forEach((it, k) => { const o = { ...gm, mod: 'fatigue', tab: 'fat', id: 'GS17', title: `Flange stress range, ${k ? 'bottom' : 'top'}`, r: it.r, x: r.x, step: it.step, part: k ? 'bot' : 'top' }; hits.push(o); take(o); }); });
      // shear and stiffeners (ui/shear.js build on this analysis)
      // the Shear tab's own payload of this analysis (ui/shear.js fromAnalysis: V_LL+IM, V_PL, the support reactions R_LL+IM), not payloadOf,
      // which has no live load shears (C-1, 2026-10-31: before, V_LL = V_PL = 0 and R_LL+IM = 0 here; 3.4.1, 6.10.9, 6.10.11)
      const SA = window.SBDShearUI.fromAnalysis(P, gi, R);
      if (SA.err) { take({ ...gm, mod: 'shear', id: 'input', title: SA.err, r: Infinity, fail: true }); continue; }
      const SB = window.SBDShearUI.build({ P, g: gi, pl: SA.pl }); mods['shear' + gi] = SB;
      SB.stations.forEach(r => r.checks.forEach(c => { if (!c.inUse || !isFinite(c.ratio)) return; const o = { ...gm, mod: 'shear', tab: 'shear', id: c.id, title: c.title, r: c.ratio, x: r.x, step: c.step, part: 'web' }; hits.push(o); take(o); }));
      nStiff += (SB.bays || []).reduce((a, b) => a + (+b.n || 0), 0) / nD;
      // constructibility (deck placement GS14–GS16, overhang brackets OH1–OH5)
      const Cn = CN(), F = Cn.fromAnalysis(P, gi, R, { flC: DC ? DC.fl : 0, oh: { ...Cn.OH_DEF, ...((P.constr && P.constr.oh) || {}) }, ...(DC && DC.br ? { braces: DC.braces } : {}) }), CR = Cn.girder(F.locs, F.prj, { supports: F.supports, oh: F.oh }); mods['constr' + gi] = CR;
      CR.rows.forEach(r => r.checks.forEach(c => { if (!isFinite(c.ratio)) return; const o = { ...gm, mod: 'constructibility', tab: 'cn', id: c.id, title: c.title, r: c.ratio, x: r.x, step: c.step, part: c.id === 'GS16' ? 'web' : partOf(c, true, r.conC && r.conC.lab === 'top' ? 'top' : 'bot') }; hits.push(o); take(o); }));
      if (CR.oh && !CR.oh.errors.length) CR.oh.rows.forEach(r => r.checks.forEach(c => { if (!isFinite(c.ratio)) return; const o = { ...gm, mod: 'constructibility', tab: 'cn', id: c.id, title: c.title, r: c.ratio, x: r.x, step: c.step, part: c.id === 'OH5' ? 'top' : 'web' }; hits.push(o); take(o); }));
      // SBOHR (2026-12-29): OH6, each brace panel to the flange that moves more
      if (CR.oh && !CR.oh.errors.length && CR.oh.drop) CR.oh.drop.rows.forEach(r => { const c = CR.oh.drop.check, s3 = a => a[0] + a[1] + a[2], o = { ...gm, mod: 'constructibility', tab: 'cn', id: c.id, title: c.title, r: r.drop / CR.oh.drop.lim, x: r.x, step: c.step, part: s3(r.t) >= s3(r.b) ? 'top' : 'bot' }; hits.push(o); take(o); });
      // fatigue details FA1–FA7 and studs (ui/fatigue.js build on this analysis); the load-induced detail stress ranges (FA1) depend on the plates,
      // so they are in the screen too: each item to the flange it names (a detail at the web: the bottom flange in positive and the top flange in
      // negative flexure sets its stress, taken as the flange nearer the detail as worded), at the station in its location text
      const FB = window.SBDFatigueUI.build({ P, g: gi, pl }); mods['fat' + gi] = FB;
      if (!full && !FB.err) { const rowOf = loc => ((FB.FR && FB.FR.rows) || []).find(r => String(loc || '').startsWith(r.name));
        (FB.FC || []).filter(c => c.id === 'FA1').forEach(c => c.items.forEach(it => { if (!isFinite(it.r)) return; const rw = rowOf(it.loc), mx = /(\d+(?:\.\d+)?) ft/.exec(String(it.loc || ''));
          const x = rw && isFinite(+rw.x) ? +rw.x : mx ? +mx[1] : null, top = rw ? /^t/.test(String(rw.loc)) : /top/i.test(String(it.loc));
          const o = { ...gm, mod: 'fatigue', tab: 'fat', id: c.id, title: `${c.title} — ${it.loc}`, r: it.r, x, step: it.step, part: top ? 'top' : 'bot', fail: !OKST.includes(it.st) }; hits.push(o); take(o); })); }
      if (!full) continue;
      // the rest of the shear tab: transverse and bearing stiffeners
      const lists = (C, mod, tab) => (C || []).forEach(c => c.items.forEach(it => { const bad = !OKST.includes(it.st); if (it.st === 'warn') warns.push({ ...gm, mod, id: c.id, title: c.title, loc: it.loc });
        // an advisory item ('adv') with a ratio above 1 is not a failure of its module (e.g. splices TF3 slip or BF4 flange moment under the 10th Ed.:
        // the excess goes to the web, WS3 / C6.13.6.1.3b, which is checked): listed as a warning, not counted against the design (2026-11-01;
        // before, its ratio failed the design, e.g. every CTDOT candidate of the built-in project: TF3 1.076, an 'adv' item, in the splice at 278 ft)
        if (it.st === 'adv' && isFinite(it.r) && it.r > 1 + 1e-9) { warns.push({ ...gm, mod, id: c.id, title: c.title, loc: it.loc, r: it.r, adv: true }); return; }
        const o = { ...gm, mod, tab, id: c.id, title: `${c.title}${it.loc ? ' — ' + it.loc : ''}`, r: it.r != null && isFinite(it.r) ? it.r : bad ? Infinity : NaN, step: it.step, fail: bad }; if (bad && !isFinite(o.r)) o.r = Infinity; take(o); }));
      lists(SB.tsC, 'stiffeners', 'shear'); lists(SB.bsC, 'stiffeners', 'shear'); lists((SB.jkC || []).filter(c => c.id === 'JK9'), 'stiffeners', 'shear');   // SBJACK: JK9, the girder web at the jacks
      // SBADJK (2027-01-02, engineer): the jacking stiffener is not part of Auto design: what its checks do not pass is one warning of the candidate (below)
      (SB.jkC || []).forEach(c => { if (c.id === 'JK9') return; const b = c.items.filter(it => it.st === 'fail' || (c.id === 'JK1' && it.st === 'warn')); if (!b.length) return;
        jkW.ids.add(c.id); jkW.gl.add(gm.gl); b.forEach(it => { if (isFinite(it.r) && it.r > jkW.r) jkW.r = +it.r; }); });
      // fatigue details and studs (ui/fatigue.js build on this analysis)
      if (FB.err) take({ ...gm, mod: 'fatigue', id: 'input', title: FB.err, r: Infinity, fail: true });
      else { lists(FB.FC, 'fatigue', 'fat'); lists(FB.SCC, 'studs', 'fat'); }
      // cross-frames (ui/framing.js build)
      const XB = window.SBDFramingUI.build({ P: P.framing ? P : clone(P), g: gi }); mods['cf' + gi] = XB;   // its ensure() adds a default framing: on a copy when the project has none (the next girder's brace points stay the stiffener layout's)
      if (XB.err) take({ ...gm, mod: 'cross-frames', id: 'input', title: XB.err, r: Infinity, fail: true }); else lists(XB.C, 'cross-frames', 'cf');
      // field splices (engine/splices.js girder: the Field splices tab; its auto-design when on)
      if (((P.framing || {}).splices || []).length) { const env = window.SBDSplicesUI.envOf(P), SG = SP().girder(P, gi, R, { env }); mods['spl' + gi] = SG;
        SG.errors.forEach(e => take({ ...gm, mod: 'splices', id: 'input', title: e, r: Infinity, fail: true }));
        SG.list.forEach(s => { if (!s.CK) { take({ ...gm, mod: 'splices', tab: 'spl', id: 'input', title: `${s.name}: ${s.R.errors.join(' ')}`, r: Infinity, fail: true }); return; } lists(s.CK, 'splices', 'spl'); }); }
      // load rating (ui/rating.js build, the Rating tab: its analysis run here hits the live-load cache of this check) (Auto design PR 2, 2026-10-31):
      // the HL-93 inventory rating factor at least 1.0 (MBE 6A.4.2, design load rating; equivalent to the Strength I and Service II checks
      // at φ_c = φ_s = 1); the owner's target (RIDOT 1.10, CTDOT 1.20) reported as a warning, as the owner rule says (engine/owners.js rate.*)
      const RB = withLL(ctx, false, () => window.SBDRatingUI ? window.SBDRatingUI.build({ P, g: gi, src: 'analysis' }) : { err: 'ui/rating.js is not loaded.' }); mods['rt' + gi] = RB;
      if (RB.err) take({ ...gm, mod: 'rating', tab: 'rt', id: 'input', title: RB.err, r: Infinity, fail: true });
      else { const q = RB.sum.gov.inv; if (q) { const rf = q.inv, r = rf > 0 ? 1 / rf : Infinity, o = { ...gm, mod: 'rating', tab: 'rt', id: 'RT1', title: `HL-93 inventory rating factor ${isFinite(rf) ? rf.toFixed(3) : rf} ≥ 1.0 (${q.kind}${q.region ? ' ' + q.region : ''}, ${q.name || ''})`, r, x: q.x, fail: !(rf >= 1 - 1e-9) };
          if (!isFinite(r)) { o.r = Infinity; fails.push(o); modGov.rating = o; } else take(o); }
        if (RB.sum.tgt && RB.sum.tgt.inv && !RB.sum.tgt.inv.pass) warns.push({ ...gm, mod: 'rating', id: 'RT2', title: `owner target inventory RF ≥ ${RB.sum.tgt.inv.need}: ${(+RB.sum.tgt.inv.rf).toFixed(3)} (${RB.T.cite}; reported, not a sizing rule)` });
        if (RB.sum.tgt && RB.sum.tgt.fat && !RB.sum.tgt.fat.pass) warns.push({ ...gm, mod: 'rating', id: 'RT3', title: `owner target fatigue RF ≥ ${RB.sum.tgt.fat.need}: ${(+RB.sum.tgt.fat.rf).toFixed(3)} (${RB.T.cite}; reported)` }); }
      // flange-to-web welds and shop transitions (ui/welds.js build, the Welds tab; FW1–FW4, TR1–TR4)
      const WB = withLL(ctx, false, () => window.SBDWeldsUI ? window.SBDWeldsUI.build({ P, g: gi, src: 'analysis' }) : { err: 'ui/welds.js is not loaded.' }); mods['wt' + gi] = WB;
      if (WB.err) { if (!WB.na) take({ ...gm, mod: 'welds', tab: 'wt', id: 'input', title: WB.err, r: Infinity, fail: true }); } else lists(WB.C, 'welds', 'wt');   // ROLL (2026-11-23): na = a girder of rolled shapes only (no flange-to-web weld to check): not a failure
      // live load deflection (2.5.2.6.2) only when the analysis settings ask for it. ADLLD (2026-12-10, engineer: "the auto design still fails
      // deflection"): where an owner rule makes the limit mandatory (engine/analysis.js status 'fail': RIDOT, MassDOT; SBDLV) it is a check here
      // (SA3, ratio Δ_LL / (L/n), module analysis: a plate check), and its ratio drives the bottom flange area at the stations of the span (the
      // stiffness: Δ_LL ∝ 1/I, the bottom flange the most effective plate of the composite section). Optional (AASHTO, CTDOT: 'review') or over
      // only the owner's preferred limit ('warn'): reported, not a pass/fail, as before.
      if (R.lld) { const sp = supsOf(P), gx = AN().grid(P.spans.lengths.map(Number)).xs;
        R.lld.forEach(q => { if (q.ok && q.status !== 'fail') return;
          if (q.status !== 'fail') { warns.push({ ...gm, mod: 'analysis', id: 'LLD', title: `Live load deflection, span ${q.k + 1}: ${q.d.toFixed(3)} in > L/${q.ratio}` }); return; }
          const r = q.lim > 0 ? q.d / q.lim : Infinity, o = { ...gm, mod: 'analysis', tab: 'defl', id: 'SA3', title: `Live load deflection, span ${q.k + 1}: ${q.d.toFixed(3)} in against L/${q.ratio} = ${(+q.lim).toFixed(3)} in (${q.own && q.own.cite ? q.own.cite : 'owner rule'})`, r, x: q.x, fail: true };
          take(o); if (isFinite(r)) gx.filter(x => x >= sp[q.k] - 1e-6 && x <= sp[q.k + 1] + 1e-6).forEach(x => hits.push({ ...o, x, part: 'bot', fail: false })); }); }
    }
    if (jkW.ids.size) warns.unshift({ mod: 'stiffeners', id: [...jkW.ids].sort((a, b) => a.slice(2) - b.slice(2)).join(', '), title: `Jacking stiffener (${[...jkW.gl].join(', ')})${jkW.r > 0 ? `, largest ratio ${jkW.r.toFixed(3)}` : ''}: not part of Auto design; see Jacking on the Shear & stiffeners tab and enter its plates on the Stiffeners tab`, ...(jkW.r > 0 ? { r: jkW.r } : {}) });   // SBADJK
    return { pass: !fails.length, ratio: gov ? gov.r : 0, gov, hits, fails, warns, nStiff: Math.round(nStiff), mods, modGov, propW };
  }

  /* ---------- flange sizing (Preliminary sizing sizeFlanges, on required areas at the analysis stations) ---------- */
  /* req: { xs, top: [in^2], bot: [in^2] }; tw per field piece; bFix: optional widths per field piece { top, bot } (refine); zones (refine): keep the cut points.
     Width per field piece: max(b_min, D/6, L_piece/85 × 12, √(12 A_max) (b/t = 12), A_max/t_max), on the increment; top flange constant (option);
     at a splice: the bolt-fit width (DT10) unless one gage line; width change at a field splice ≤ maxDb. Thickness per zone: max(t_min, 1.1t_w,
     b/24, A/b) on the increment; transitions (≤ maxTrans per piece and flange, zones ≥ minSeg, thinner ≥ thicker / thkRatio, area ratio ≥ areaRatio)
     chosen for the least weight plus weldLb per transition (Suggest's rule). */
  function sizeFlanges(D, web, spl, Lt, req, S, opt) {
    const lim = S.lim, pcs = piecesOf(spl, Lt), xs = req.xs, out = { top: [], bot: [] };
    const idxOf = p => xs.map((x, i) => i).filter(i => xs[i] >= p.x0 - 1e-6 && xs[i] <= p.x1 + 1e-6);
    const BW = { top: [], bot: [] };
    // the design variables of each piece (Lock / Range / Auto; P.autodesign.vars): qb width, qt thickness; Z0 the current zones in the piece
    const L0 = opt && opt.L0, Z0 = (f, p) => L0 ? L0[f].filter(z => z.x1 > p.x0 + 1e-6 && z.x0 < p.x1 - 1e-6) : [];
    const QB = (f, k) => vk(S, f === 'top' ? 'bt' : 'bb', k), QT = (f, k) => vk(S, f === 'top' ? 'tt' : 'tb', k), hiOf = q => q.mode === 'range' && q.max != null ? q.max : Infinity;
    const bLock = (f, p, k) => { const z = Z0(f, p); return QB(f, k).mode === 'lock' && z.length ? Math.max(...z.map(o => o.b)) : null; };
    const bVaries = (f, p, k) => { const z = Z0(f, p); return QB(f, k).mode === 'lock' && z.some(o => o.b !== z[0].b); };
    pcs.forEach((p, k) => ['top', 'bot'].forEach(f => { const A = Math.max(0, ...idxOf(p).map(i => req[f][i])), len = p.x1 - p.x0, qb = QB(f, k), qt = QT(f, k);
      const bl = bLock(f, p, k); if (bl != null) { BW[f].push(bl); return; }
      let b = opt && opt.bFix ? opt.bFix[f][k] : up(Math.max(lim.bfMin, D / 6, len * 12 / lim.lbRatio, Math.sqrt(12 * A)), lim.bfInc);
      const bHi = Math.min(42, hiOf(qb)), tMx = Math.min(lim.tfMax, hiOf(qt));
      if (qb.mode === 'range' && qb.min != null) b = Math.max(b, qb.min);
      while (A / b > tMx + 1e-9 && b < bHi - 1e-9) b = Math.min(bHi, b + lim.bfInc);
      const z0 = Z0(f, p); if (qt.mode === 'lock' && z0.length) idxOf(p).forEach(i => { const t = at(z0, xs[i]).t; if (req[f][i] / t > b + 1e-9) b = up(req[f][i] / t, lim.bfInc); });
      BW[f].push(Math.min(b, bHi)); }));
    const reclamp = () => pcs.forEach((p, k) => ['top', 'bot'].forEach(f => { const bl = bLock(f, p, k); if (bl != null) BW[f][k] = bl; else BW[f][k] = clampR(BW[f][k], QB(f, k)); }));
    if (spl.length && opt && opt.bSpl) ['top', 'bot'].forEach(f => BW[f].forEach((b, k) => { const nearSpl = spl.some(x => Math.abs(x - pcs[k].x0) < 1e-6 || Math.abs(x - pcs[k].x1) < 1e-6); if (nearSpl && b < up(opt.bSpl, lim.bfInc) - 1e-9) { BW[f][k] = up(opt.bSpl, lim.bfInc); out.boltRaised = true; } }));
    // bearing stiffeners (BS6, 6.10.11.2.1): b_t ≤ (b_f,min − t_w)/2 at each bearing, so both flanges of a piece over a bearing at least 2b_t + t_w
    if (opt && opt.bBrg) pcs.forEach((p, k) => { const need = opt.bBrg(p, web[k].tw); if (need > 0) ['top', 'bot'].forEach(f => { if (BW[f][k] < up(need, lim.bfInc) - 1e-9) BW[f][k] = up(need, lim.bfInc); }); });
    if (lim.topConst) { const bm = Math.max(...BW.top); BW.top = BW.top.map(() => bm); }
    if (lim.maxDb > 0) ['top', 'bot'].forEach(f => { for (let it = 0; it < 50; it++) { let ch = false; for (let k = 0; k < pcs.length - 1; k++) { const a = BW[f][k], b = BW[f][k + 1];
      if (a - b > lim.maxDb + 1e-9) { BW[f][k + 1] = up(a - lim.maxDb, lim.bfInc); ch = true; } else if (b - a > lim.maxDb + 1e-9) { BW[f][k] = up(b - lim.maxDb, lim.bfInc); ch = true; } } if (!ch) break; } });
    reclamp();   // a locked width stays as it is, a width range holds (the rules above may have moved them; a check then reports it)
    pcs.forEach((p, k) => ['top', 'bot'].forEach(f => {
      const qt = QT(f, k), z0 = Z0(f, p), tHi = hiOf(qt);
      if ((qt.mode === 'lock' || bVaries(f, p, k)) && z0.length) { const bv = bVaries(f, p, k);   // locked thickness: the piece's zones as they are (a locked width that varies in the piece: the zones too)
        z0.forEach(z => out[f].push({ x0: Math.max(z.x0, p.x0), x1: Math.min(z.x1, p.x1), b: bv ? z.b : BW[f][k], t: z.t })); return; }
      const a = f === 'top' ? lim.wsT || 0 : lim.wsB || 0, aw = lim.wsW || 0;   // UWS: the sacrificial thickness of this flange and of the web (0 when off)
      const bf = BW[f][k], tw = web[k].tw, tmin = up(Math.max(lim.tfMin + a, 1.1 * (tw - aw) + a, bf / 24 + a, qt.mode === 'range' && qt.min != null ? qt.min : 0), lim.tfInc), idx = idxOf(p), treq = i => Math.min(tHi, Math.max(tmin, up(req[f][i] / bf + a, lim.tfInc)));
      if (opt && opt.zones) {   // refine, or the transition locations locked: the current cut points
        const Z = opt.zones[f].filter(z => z.x1 > p.x0 + 1e-6 && z.x0 < p.x1 - 1e-6);
        let ts = Z.map(z => Math.max(tmin, ...idx.filter(i => xs[i] >= z.x0 - 1e-6 && xs[i] <= z.x1 + 1e-6).map(treq)));
        for (let it = 0; it < 20; it++) { let ch = false; for (let j = 1; j < ts.length; j++) { const hi = Math.max(ts[j], ts[j - 1]), lo = Math.min(ts[j], ts[j - 1]); if (hi / lo > lim.thkRatio + 1e-9) { const q = ts[j] < ts[j - 1] ? j : j - 1; ts[q] = up(hi / lim.thkRatio, lim.tfInc); ch = true; } } if (!ch) break; }
        ts = ts.map(t => Math.min(t, tHi));
        Z.forEach((z, j) => out[f].push({ x0: Math.max(z.x0, p.x0), x1: Math.min(z.x1, p.x1), b: bf, t: ts[j] })); return; }
      const pts = [p.x0]; for (let c = Math.ceil(p.x0 + lim.minSeg - 1e-9); c <= p.x1 - lim.minSeg + 1e-9; c++) pts.push(c); pts.push(p.x1);
      const np = pts.length, cell = []; for (let a = 0; a < np - 1; a++) { let mx = tmin; idx.forEach(i => { if (xs[i] >= pts[a] - 1e-6 && xs[i] <= pts[a + 1] + 1e-6) mx = Math.max(mx, treq(i)); }); cell.push(mx); }
      const rmq = []; for (let a = 0; a < np - 1; a++) { const row = new Float64Array(np); let mx = 0; for (let b = a + 1; b < np; b++) { mx = Math.max(mx, cell[b - 1]); row[b] = mx; } rmq.push(row); }
      const segW = (a, b) => bf * rmq[a][b] * STEEL * (pts[b] - pts[a]);
      let best = { cuts: [], t: [rmq[0][np - 1]], cost: segW(0, np - 1) };
      const maxCuts = lim.maxTrans;
      const rec = (cuts, last) => {
        if (cuts.length) { const bn = [0, ...cuts, np - 1]; let w = 0, ok = true; const ts = [];
          for (let s = 0; s < bn.length - 1; s++) { const t = rmq[bn[s]][bn[s + 1]]; ts.push(t); w += segW(bn[s], bn[s + 1]); }
          for (let s = 1; s < ts.length && ok; s++) { const hi = Math.max(ts[s], ts[s - 1]), lo = Math.min(ts[s], ts[s - 1]); if (hi === lo || hi / lo > lim.thkRatio + 1e-9 || lo / hi < lim.areaRatio - 1e-9) ok = false; }
          if (ok) { const c = w + lim.weldLb * cuts.length; if (c < best.cost - 1e-6) best = { cuts: [...cuts], t: ts, cost: c }; } }
        if (cuts.length >= maxCuts) return;
        for (let c = last + 1; c < np - 1; c++) { if (pts[c] - pts[last] < lim.minSeg - 1e-9) continue; if (pts[np - 1] - pts[c] < lim.minSeg - 1e-9) break; cuts.push(c); rec(cuts, c); cuts.pop(); }
      };
      if (p.x1 - p.x0 >= 2 * lim.minSeg && maxCuts > 0 && np <= 400) rec([], 0);
      const bn = [0, ...best.cuts, np - 1]; for (let s = 0; s < bn.length - 1; s++) out[f].push({ x0: pts[bn[s]], x1: pts[bn[s + 1]], b: bf, t: best.t[s] });
    }));
    return { top: merge(out.top, ['b', 't']), bot: merge(out.bot, ['b', 't']), boltRaised: !!out.boltRaised };
  }
  /* required areas at the stations from the current layout and the station ratios: A' = A f(r), f = min(1.02r, 1.35) above 1, max(r / 0.97, 0.8)
     below (Preliminary sizing's Full design update); no plate-driving check at a station: 0 (the minimums govern) */
  /* the points are the check locations themselves (both sides of a plate change are 0.01 ft apart, so each side's ratio stays with its own zone) */
  function reqFrom(L, hits, lim) {   // lim (UWS): the areas are of the design (net) plates, b(t − ws); absent or off: b t
    const aF = f => (lim && (f === 'top' ? lim.wsT : lim.wsB)) || 0;
    const pts = new Map();
    hits.forEach(h => { if ((h.part !== 'top' && h.part !== 'bot') || h.x == null || !isFinite(h.r)) return; const k = r4(h.x), o = pts.get(k) || { x: +h.x, top: 0, bot: 0 }; o[h.part] = Math.max(o[h.part], h.r); pts.set(k, o); });
    const P_ = [...pts.values()].sort((a, b) => a.x - b.x), out = { xs: P_.map(o => o.x), top: [], bot: [] };
    ['top', 'bot'].forEach(f => P_.forEach(o => { const z = at(L[f], o.x), A = z.b * (z.t - aF(f)), q = o[f]; out[f].push(!(q > 0) ? 0 : A * (q > 1 ? Math.min(q * 1.02, 1.35) : Math.max(q / 0.97, 0.8))); }));
    return out;
  }
  /* the starting requirement: each zone's area (× k) just inside both of its ends and at its stations */
  function reqInit(L, xs, k, lim) {   // lim (UWS): as reqFrom
    const aF = f => (lim && (f === 'top' ? lim.wsT : lim.wsB)) || 0;
    const out = { xs: [], top: [], bot: [] }, pts = new Set(xs.map(r4)); ['top', 'bot'].forEach(f => L[f].forEach(z => { pts.add(r4(z.x0 + 0.01)); pts.add(r4(z.x1 - 0.01)); }));
    [...pts].sort((a, b) => a - b).forEach(x => { out.xs.push(x); ['top', 'bot'].forEach(f => { const z = at(L[f], x); out[f].push(z.b * (z.t - aF(f)) * k); }); });
    return out;
  }
  const webPiece = (L, hits, lim, D) => L.web.map(p => { const r = Math.max(0, ...hits.filter(h => h.part === 'web' && h.x != null && h.x >= p.x0 - 1e-6 && h.x <= p.x1 + 1e-6).map(h => h.r));
    const aw = lim.wsW || 0; return { ...p, tw: up(Math.max(lim.twMin + aw, D / 150 + aw, r > 1 + 1e-9 ? p.tw + lim.twInc : p.tw), lim.twInc), r }; });   // UWS: + the web's sacrificial thickness

  /* webVars(web, L0, S): the web thickness variable of each field piece: Lock = the current t_w, Range = within min … max */
  const webVars = (web, L0, S) => web.map((p, k) => { const q = vk(S, 'tw', k), w0 = L0.web[k]; if (q.mode === 'lock' && w0) return { ...p, tw: w0.tw }; return { ...p, tw: r4(clampR(p.tw, q)) }; });

  /* ---------- the detail variables (Auto design PR 2, 2026-10-31): searches over the tabs' own checks, on a candidate's plates ---------- */
  /* sizeDetails(Q, S, ctx): generator; Q (a copy of the project with the candidate's plates, changed in place) gets the detail inputs whose
     variable is Auto or Range, each the least that passes its own checks as the tab runs them (ui/framing.js, ui/shear.js, ui/fatigue.js,
     ui/welds.js build): cross-frame angles (CF1–CF3, CF5–CF9), transverse stiffener spacing (the shear checks of 6.10.9 and TS4), intermediate
     stiffener and connection plate (TS1–TS3, TS6–TS8, CP1), bearing stiffeners (BS1–BS7), stud pitch zones (SC1–SC3), flange-to-web weld
     (FW1–FW4), splice plates (the splice auto-design on). Order: cross-frames first (their weight is in DC1, so in the analysis), then the
     analysis, then the rest on it. No check is changed or added: the full check that follows re-runs every module on the result.
     Returns { Q, rows: [{ id, label, value, how }], notes: [text] (a variable no value of which passes: its value kept, the full check
     then reports the failure) }. */
  const TP_LIST = [0.3125, 0.375, 0.4375, 0.5, 0.5625, 0.625, 0.6875, 0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5, 1.75, 2, 2.25, 2.5];
  const W_LIST = [0.25, 0.3125, 0.375, 0.4375, 0.5, 0.5625, 0.625];
  const SPACINGS = [3, 2.5, 2, 1.75, 1.5, 1.25, 1, 0.75, 0.5];
  const seq = (a, b, d) => { const o = []; for (let v = a; v <= b + 1e-9; v += d) o.push(r4(v)); return o; };
  const frac = v => { const n = Math.round(+v * 16), w = Math.floor(n / 16), r = n % 16; if (!r) return String(w); let a = r, b = 16; while (a % 2 === 0) { a /= 2; b /= 2; } return `${w ? w + ' ' : ''}${a}/${b}`; };
  function* sizeDetails(Q, S, ctx, only) {
    const V = S.V, M = MD(), rows = [], notes = [], ng = Q.girders.length, wMin = t => (window.SBDWelds && window.SBDWelds.wMinFor) ? window.SBDWelds.wMinFor(t) : (t > 0.75 + 1e-9 ? 0.3125 : 0.25);
    Q.stiffeners = Q.stiffeners || M.defaultStiffeners(); Q.crossframes = Q.crossframes || M.defaultCrossframes(); Q.studs = Q.studs || M.defaultStuds(); Q.welds = Q.welds || M.defaultWelds();
    // an item passes as the full check counts it (evaluate: a status of pass, n/a, advisory or warning, and a ratio not above 1)
    const okItems = (C, ids, re) => (C || []).every(c => !ids.includes(c.id) || c.items.every(it => (re && !re.test(String(it.loc || ''))) || (OKST.includes(it.st) && !(it.r > 1 + 1e-9))));
    const segs = Q.girders.flatMap(g => g.segments), twMax = Math.max(...segs.map(s => +s.tw)), twMinG = Math.min(...segs.map(s => +s.tw)), tfMaxG = Math.max(...segs.flatMap(s => [+s.topT, +s.botT]));
    // field splice plates and bolts: the Field splices tab's own auto-design
    // the splice variable moved the stations (Auto / Range, 2026-11-02): the auto-design at the new stations even with the plates Locked
    // (engine/splices.js uses entered plates only at their own stations, so those kept at unchanged stations are still used as entered)
    const splNow = ((Q.framing || {}).splices || []).map(Number), splMoved = ctx && ctx.L0 && splNow.length && JSON.stringify(splNow) !== JSON.stringify(ctx.L0.spl.map(Number));
    if (V.splPl.mode !== 'auto' && splMoved) { Q.splices = Q.splices || M.defaultSplices(); if (Q.splices.auto === false) { Q.splices.auto = true; rows.push({ id: 'splPl', label: 'Field splice plates and bolts', value: 'auto-design at the new stations', how: 'the splice variable moved the stations: the Field splices tab\'s auto-design there (plates entered at an unchanged station kept)' }); } }
    if (V.splPl.mode === 'auto' && ((Q.framing || {}).splices || []).length) { Q.splices = Q.splices || M.defaultSplices(); if (Q.splices.auto === false) { Q.splices.auto = true; rows.push({ id: 'splPl', label: 'Field splice plates and bolts', value: 'auto-design', how: 'the Field splices tab\'s auto-design (engine/splices.js) of each splice' }); } }
    // cross-frames: the angle (one for the top chord, bottom chord and diagonals), and where a check needs it the frame type (X, K) and the bolts per
    // member end; the current type and bolt count first, then the others (the owner rules of CF10 / CF11: RIDOT X or K by S/d, CTDOT 4 bolts, SB2 C-24)
    const dOn = ((Q.crossframes || {}).dia || {}).on === 'yes';
    /* ADCPF (2026-12-10): the least connection plate width b_t that the diaphragm bolts need, the check of the Cross-frames tab (CFD: the
       connection plate; end, CFE: the bearing stiffener; AASHTO LRFD 10th Ed. Art. 6.13.2.6.6): edge = t_w/2 + b_t − e_out ≥ e_min, so
       b_t ≥ e_out + e_min − t_w/2, with the thinnest web of the girders (e_out: the bolt line, the outer one of two, from the web ℄; e_min
       of the bolt; crossframes.js cfDiaFit). 0 without diaphragms. The stiffener sizing below takes no narrower plate, and before the
       diaphragm search an unlocked plate narrower than this is widened to it (on 1/2 in), so that the search and the checks see a plate the
       bolts fit on. */
    const cpMin = end => { if (!dOn) return 0; try { const XC = window.SBDCrossframes, R = XC.compute(XC.inputsOf(Q).p, XC.envOf(Q)); if (!R || (R.errors && R.errors.length)) return 0;
      const q0 = Q.crossframes.dia, q = end ? XC.cfDiaEnd(q0) : q0, cp = XC.cfCP(R.p, end, R.E), G = XC.cfDiaFit(R, q, { ...cp, bs: 0, tw: 0 }, 1, 0.75);
      return Math.max(0, R.emin - G.edge - twMinG / 2); } catch (e) { return 0; } };
    const up2 = v => Math.ceil(v * 2 - 1e-9) / 2;
    if (dOn) { const BTw = ((Q.stiffeners.bearing || {}).types) || {}, TTw = ((Q.stiffeners.transverse || {}).types) || {}, bE = cpMin(true), bI = cpMin(false);
      ['A', 'B'].forEach(k => { const T = BTw[k]; if (T && V[`bs${k}_b`].mode !== 'lock' && +T.bt > 0 && +T.bt < bE - 1e-9) { BTw[k] = { ...T, bt: up2(bE) }; rows.push({ id: `bs${k}w`, label: `Bearing stiffener width, type ${k}`, value: `${up2(bE)} in (was ${T.bt} in)`, how: `widened to the least width the end diaphragm bolts need, b_t ≥ e_out + e_min − t_w/2 = ${(+bE).toFixed(2)} in (6.13.2.6.6), before the diaphragms are sized` }); }
        const U = TTw[k]; if (U && U.role === 'cp' && V[`ts${k}_b`].mode !== 'lock' && +U.bt > 0 && +U.bt < bI - 1e-9) { TTw[k] = { ...U, bt: up2(bI) }; rows.push({ id: `ts${k}w`, label: `Connection plate width, type ${k}`, value: `${up2(bI)} in (was ${U.bt} in)`, how: `widened to the least width the diaphragm bolts need, b_t ≥ e_out + e_min − t_w/2 = ${(+bI).toFixed(2)} in (6.13.2.6.6), before the diaphragms are sized` }); } }); }
    if (V.cf.mode !== 'lock' && window.SBDFramingUI && Q.framing && !dOn) {
      const CFq = Q.crossframes, list = ANGLE_LIST().filter(a => inRange(a.b1, V.cf)), cf0 = clone(CFq), ids = ['CF1', 'CF2', 'CF3', 'CF4', 'CF5', 'CF6', 'CF7', 'CF8', 'CF9', 'CF10', 'CF11'];
      const types = [...new Set([CFq.type || 'X', 'X', 'Kb', 'Kt'])], n0 = Math.max(1, Math.round(+(CFq.conn || {}).n || 2)), nbs = [...new Set([n0, ...[2, 3, 4, 5, 6].filter(n => n > n0)])];
      let pick = null;
      search: for (const ty of types) for (const nB of nbs) for (const a of list) { yield { msg: `cross-frames: ${ty}, ${nB} bolts, ${a.sec}` };
        CFq.type = ty; CFq.conn = { ...(cf0.conn || {}), n: nB }; ['top', 'bot', 'diag'].forEach(k => { CFq.mem[k] = { sec: a.sec, b1: a.b1, b2: a.b2, t: a.t }; });
        let ok = true; for (let gi = 0; gi < ng && ok; gi++) { const X = window.SBDFramingUI.build({ P: Q, g: gi }); if (X.err || !X.C) { ok = false; break; } ok = okItems(X.C, ids); }
        if (ok) { pick = { a, ty, nB }; break search; } }
      if (pick) rows.push({ id: 'cf', label: 'Cross-frames', value: `${{ X: 'X', Kb: 'K (bottom chord)', Kt: 'K (top chord)' }[pick.ty] || pick.ty}-frames, ${pick.a.sec}, ${pick.nB} bolts per member end`, how: 'the current type and bolts first, then the lightest angle of the list passing CF1–CF11 on every girder' });
      else { Q.crossframes = cf0; notes.push(`Cross-frames: no angle${V.cf.mode === 'range' ? ' in the range' : ''}, type or bolt count passes CF1–CF11; the current cross-frames kept (the full check reports them).`); }
    }
    /* ADDIA (2026-12-09; engineer, F-5: "W and channels", "per depth group", "size bolts"): with diaphragms (crossframes.dia.on = 'yes') the
       variable sizes the diaphragm in place of the angles. Candidates: the channels and rolled W of the Cross-frames lists together (CF_CH,
       CF_DIA; a custom W is never chosen), lightest nominal area first (2b_ft_f + (d − 2t_f)t_w), Range: the depth d. The connection: the bolts
       per row as entered first, then more (up to 8), then two bolt lines (2 to 8 per line); bolt size, grade, pitch, bolt line and plate as
       entered. For each connection, each bay depth group (SB-24; one group: dia.shape) takes the lightest shape whose CFD and CFE items for
       that group pass on every girder; the connection is taken when every group finds one and CFD, CFE, CF10 and CF11 then pass in full.
       The end diaphragms keep their own entries (eShape, eNb, eNl) where entered, else the intermediate's. */
    if (V.cf.mode !== 'lock' && window.SBDFramingUI && Q.framing && dOn) {
      const XC = window.SBDCrossframes, D0 = clone(Q.crossframes.dia), area = s => 2 * s[2] * s[3] + (s[1] - 2 * s[3]) * s[4];
      const cand = [...XC.CF_CH, ...XC.CF_DIA].filter(s => inRange(s[1], V.cf)).sort((a, b) => area(a) - area(b) || a[1] - b[1]);
      // SBJACK: the jacking load of the end diaphragms with the diaphragms as they are, for the search (only their weight changes it); then its own
      let jkS; try { jkS = window.SBDJacking ? window.SBDJacking.dia(Q) : undefined; } catch (e) { jkS = undefined; }
      const build = gi => window.SBDFramingUI.build({ P: Q, g: gi, ...(jkS ? { jk: jkS } : {}) }), ids = ['CFD', 'CFE'], all = ['CFD', 'CFE', 'CF10', 'CF11'];
      const bl = g => g.bays.map(j => `G${j + 1}–G${j + 2}`).join(', '), esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const X0 = build(0), groups = X0 && !X0.err && X0.R && X0.R.DIAg && X0.R.DIAg.length > 1 ? X0.R.DIAg.map(g => ({ key: g.key, bays: g.bays })) : null;
      const nb0 = Math.max(2, Math.round(+D0.nb || 2)), nl0 = +D0.nl === 2 ? 2 : 1, conns = [];
      for (const nl of nl0 === 2 ? [2] : [1, 2]) for (let nb = nl === nl0 ? nb0 : 2; nb <= Math.max(8, nb0); nb++) conns.push({ nb, nl });
      const set = (g, sh) => { const q = Q.crossframes.dia; if (!g) q.shape = sh; else { q.grp = { ...(q.grp && typeof q.grp === 'object' && !Array.isArray(q.grp) ? q.grp : {}) }; q.grp[g.key] = sh; } };
      const passes = (ids_, re) => { for (let gi = 0; gi < ng; gi++) { const X = build(gi); if (X.err || !X.C || !okItems(X.C, ids_, re)) return false; } return true; };
      let pick = null;
      search: for (const cn of conns) {
        Q.crossframes.dia = clone(D0); Q.crossframes.dia.nb = cn.nb; if (cn.nl === 2 || D0.nl != null) Q.crossframes.dia.nl = cn.nl;
        const got = [];
        for (const g of groups || [null]) {
          let ok = null; for (const s of cand) { yield { msg: `diaphragms: ${g ? bl(g) + ', ' : ''}${s[0]}, ${cn.nl === 2 ? `2 lines of ${cn.nb}` : cn.nb} bolts` };
            set(g, s[0]); const re = g ? new RegExp('^' + esc(bl(g)) + ' \\(') : null; if (passes(ids, re)) { ok = s[0]; break; } }
          if (!ok) continue search; got.push({ g, sh: ok });
        }
        if (jkS && passes(all)) { const k0 = jkS; jkS = undefined; if (!passes(all)) { jkS = k0; continue; } }
        if (passes(all)) { pick = { cn, got }; break; }
      }
      if (pick) rows.push({ id: 'cf', label: 'Diaphragms', value: `${pick.got.map(q => (q.g ? `${bl(q.g)}: ` : '') + q.sh).join('; ')}; ${pick.cn.nl === 2 ? `2 bolt lines of ${pick.cn.nb}` : `${pick.cn.nb} bolts`} per end`, how: 'the lightest channel or rolled W of the lists (nominal area) passing CFD and CFE on every girder, per bay depth group; the bolts per end as entered first, then more, then two lines' });
      else { Q.crossframes.dia = D0; notes.push(`Diaphragms: no channel or rolled W${V.cf.mode === 'range' ? ' in the depth range' : ''} with up to 8 bolts per line passes CFD, CFE, CF10 and CF11; the current diaphragms kept (the full check reports them).${X0 && X0.I && X0.I.p.ohT && X0.I.p.ohT.on ? ` They carry the overhang bracket torsion (${Math.round(X0.I.p.ohT.M / 12)} kip-ft at each brace, C6.10.3.4.1); temporary ties and struts can be chosen for it on the Constructibility tab.` : ''}${jkS && jkS.Rj > 0 ? ` The end diaphragms are checked for jacking to replace a bearing (R_j = ${jkS.Rj.toFixed(1)} kip at ${jkS.aj} in from the girder); a jack under the girder, with a jacking stiffener, can be chosen for it on the Stiffeners tab.` : ''}`); }   // SBOHB, SBJACK
    }
    if (only === 'cf') return { Q, rows, notes };   // ADTDIA: a run of one girder type of several sizes the diaphragms only (typeOpt)
    // the analysis of each girder on these plates and cross-frames (exact live load; the full check that follows reuses it from the cache)
    const Rs = []; for (let gi = 0; gi < ng; gi++) { yield { msg: `analysis of ${Q.girders[gi].label || gi + 1} for the details` }; Rs.push(withLL(ctx, false, () => AN().analyzeGirder(Q, gi))); }
    if (Rs.some(R => R.errors && R.errors.length)) return { Q, rows, notes: notes.concat('The analysis has errors: details not sized.') };
    const SA = Rs.map((R, gi) => window.SBDShearUI.fromAnalysis(Q, gi, R));
    if (SA.some(a => a.err)) return { Q, rows, notes: notes.concat('Shear input: details not sized.') };
    const shearAll = () => SA.map((a, gi) => window.SBDShearUI.build({ P: Q, g: gi, pl: a.pl }));
    const ly = Q.stiffeners.layout;
    // transverse stiffener spacing (uniform d_o/D): the widest passing the shear checks (GS11, GS16, GS18 at every station) and TS4
    if (V.tsSp.mode !== 'lock' && tsUniform(Q)) {
      const d0 = +ly.doRatio || 1, list = SPACINGS.filter(v => inRange(v, V.tsSp)); let pick = null;
      for (const v of list) { yield { msg: `stiffener spacing d_o/D = ${v}` }; ly.doRatio = v;
        const Bs = shearAll(); if (Bs.every(B => !B.err && B.stations.every(r => r.checks.every(c => !c.inUse || !(c.ratio > 1 + 1e-9))) && okItems(B.tsC, ['TS4', 'TS5']) && okItems(B.jkC || [], ['JK9']))) { pick = v; break; } }   // SBJACK: JK9, the web shear at the jacks
      if (pick != null) rows.push({ id: 'tsSp', label: 'Transverse stiffener spacing', value: `d_o/D = ${pick}`, how: 'the widest of the list passing the shear checks (6.10.9), TS4 and TS5 on every girder' });
      else { ly.doRatio = d0; notes.push(`Stiffener spacing: no d_o/D${V.tsSp.mode === 'range' ? ' in the range' : ''} passes the shear checks; d_o/D = ${d0} kept.`); }
    }
    /* ADBAY (2026-12-09; engineer, F-6: "only if the tab is per-bay", "per girder"): with the Stiffeners tab set to per-bay spacing
       (layout.mode = 'bays', stiffened web) the variable sets each girder's bays on their own: bay by bay, in station order, the fewest evenly
       spaced intermediate stiffeners n (0, 1, 2, …) such that the shear checks (6.10.9) at every station in the bay (ends included) and TS4,
       TS5 of every stiffener and connection plate in the bay or at its ends pass. The bay's end offsets e0, e1 (in) are kept as entered (0 for
       a bay with no entry). Range: d_o/D of the even spacing, bay length / (n + 1), within min … max. n stops at d_o/D < 0.5. A bay with no
       passing n keeps its entry (or none) and a note says so. Saved in layout.bays [{ g, a, b, n, e0, e1 }], the tab's own entries. */
    if (V.tsSp.mode !== 'lock' && ly.web !== 'unstiffened' && ly.mode === 'bays') {
      ly.bays = Array.isArray(ly.bays) ? ly.bays : []; const near = (u, v) => Math.abs(+u - v) < 0.02, done = [], bad = [];
      const tsX = it => { const m = /at (-?[\d.]+) ft \(Type/.exec(String(it.loc || '')); return m ? +m[1] : NaN; };
      const one = gi => window.SBDShearUI.build({ P: Q, g: gi, pl: SA[gi].pl });
      for (let gi = 0; gi < ng; gi++) {
        const B0 = one(gi); if (B0.err) { bad.push(`${Q.girders[gi].label || gi + 1}: ${B0.err}`); continue; } const gNo = B0.gm.gNo, D = B0.D;
        for (const bay of B0.bays) { const a = bay.a, b = bay.b, len = (b - a) * 12;
          const k0 = ly.bays.findIndex(z => +z.g === gNo && near(z.a, a) && near(z.b, b)), old = k0 >= 0 ? clone(ly.bays[k0]) : null, e0 = old ? +old.e0 || 0 : 0, e1 = old ? +old.e1 || 0 : 0;
          const put = n => { const e = { g: gNo, a, b, n, e0, e1 }, k = ly.bays.findIndex(z => +z.g === gNo && near(z.a, a) && near(z.b, b)); if (k >= 0) ly.bays[k] = e; else ly.bays.push(e); };
          const okBay = Bx => !Bx.err && Bx.stations.every(r => r.x < a - 0.01 || r.x > b + 0.01 || r.checks.every(c => !c.inUse || !(c.ratio > 1 + 1e-9)))
            && (Bx.tsC || []).every(c => !['TS4', 'TS5'].includes(c.id) || c.items.every(it => { const x = tsX(it); return !(x >= a - 0.01 && x <= b + 0.01) || (OKST.includes(it.st) && !(it.r > 1 + 1e-9)); }))
            && ((Bx.JK && Bx.JK.rows) || []).every(r => !r.pan || r.pan.p < a - 0.01 || r.pan.q > b + 0.01 || r.pan.V <= r.pan.phVn * (1 + 1e-9));   // SBJACK: the web shear at a jack in the bay (JK9)
          let pick = null;
          for (let n = 0; len / (n + 1) / D >= 0.5 - 1e-9; n++) { const rt = len / (n + 1) / D; if (!inRange(r4(rt), V.tsSp)) continue;
            yield { msg: `stiffeners of ${Q.girders[gi].label || gi + 1}, bay ${a.toFixed(1)}–${b.toFixed(1)} ft: n = ${n}` }; put(n); if (okBay(one(gi))) { pick = n; break; } }
          if (pick == null) { if (old) ly.bays[ly.bays.findIndex(z => +z.g === gNo && near(z.a, a) && near(z.b, b))] = old; else ly.bays.splice(ly.bays.findIndex(z => +z.g === gNo && near(z.a, a) && near(z.b, b)), 1); bad.push(`G${gNo} ${a.toFixed(2)}–${b.toFixed(2)} ft`); }
          else done.push(pick); }
      }
      if (done.length) rows.push({ id: 'tsSp', label: 'Transverse stiffeners per bay', value: `${done.reduce((t, n) => t + n, 0)} intermediate stiffeners in ${done.length} bays (per girder)`, how: 'each bay of each girder: the fewest evenly spaced stiffeners passing the shear checks (6.10.9), TS4 and TS5 in the bay' });
      if (bad.length) notes.push(`Stiffeners per bay: no stiffener count${V.tsSp.mode === 'range' ? ' in the d_o/D range' : ''} passes the shear checks in ${bad.join('; ')}; the entries there kept (the full check reports them).`);
    }
    // intermediate stiffener (type A) and connection plate (type B): the least plate area passing their checks, with the least welds
    const TT = Q.stiffeners.transverse.types;
    for (const k of ['A', 'B']) { const T = TT[k], qb = V[`ts${k}_b`], qt = V[`ts${k}_t`]; if (!T || (qb.mode === 'lock' && qt.mode === 'lock')) continue;
      // UNSTF-AD (2026-12-03, engineer decision): an unstiffened web has no intermediate stiffeners: type A is not sized (its plate kept as
      // entered; the rows of the Shear tab are connection plates only, so TS1–TS3 of type A would pass vacuously); type B still sized
      if (k === 'A' && ly.web === 'unstiffened') { rows.push({ id: 'tsA', label: 'Intermediate stiffener (type A)', value: 'not sized', how: 'the web is set to Unstiffened (Stiffeners tab): no intermediate stiffeners; the type A plate is kept as entered' }); continue; }
      const re = new RegExp(`\\(Type ${k}\\)`), ids = ['TS1', 'TS2', 'TS3', 'TS6', 'TS7', 'TS8', 'CP1'], T0 = clone(T);
      const bMinT = T.role === 'cp' ? cpMin(false) : 0, bts = qb.mode === 'lock' ? [+T.bt] : seq(3, 12, 0.5).filter(v => inRange(v, qb) && v >= bMinT - 1e-9), tps = qt.mode === 'lock' ? [+T.tp] : TP_LIST.filter(v => v <= 1.5 && inRange(v, qt));   // ADCPF: no narrower than the diaphragm bolts need
      const combos = bts.flatMap(b => tps.map(t => ({ b, t }))).sort((u, v) => u.b * u.t - v.b * v.t || u.t - v.t);
      const lo = 4 * twMax, hi = 6 * twMinG; let gap = +T.gap; if (k === 'A' && lo <= hi + 1e-9 && !(gap >= lo - 1e-9 && gap <= hi + 1e-9)) gap = Math.min(hi, Math.max(lo, Math.ceil(gap * 16 - 1e-6) / 16));
      let pick = null;
      for (const c of combos) { yield { msg: `stiffener type ${k}: ${c.b} × ${c.t} in` };
        const w = wMin(Math.max(twMax, c.t)); TT[k] = { ...T0, bt: c.b, tp: c.t, w, ...(k === 'A' ? { gap } : {}) };
        const wfs = k === 'B' ? W_LIST.filter(v => v >= wMin(Math.max(tfMaxG, c.t)) - 1e-9) : [T0.wf];
        let ok = false; for (const wf of wfs) { TT[k].wf = wf; const Bs = shearAll(); if (Bs.every(B => !B.err && B.TS && !B.TS.errors.length && okItems(B.tsC, ids, re))) { ok = true; break; } }
        if (ok) { pick = TT[k]; break; } }
      if (pick) rows.push({ id: `ts${k}`, label: k === 'A' ? 'Intermediate stiffener (type A)' : 'Connection plate (type B)', value: `${pick.bt} × ${frac(pick.tp)} in, web weld ${frac(pick.w)} in${k === 'B' ? `, flange welds ${frac(pick.wf)} in` : `, cutoff ${pick.gap} in`}`, how: `the least plate area passing ${k === 'A' ? 'TS1–TS3, TS6–TS8' : 'TS1–TS3, TS7, TS8, CP1'} on every girder${bMinT > 0 ? `, b_t at least the ${(+bMinT).toFixed(2)} in the diaphragm bolts need (6.13.2.6.6)` : ''}; welds the least passing` });
      else { TT[k] = T0; notes.push(`${k === 'A' ? 'Intermediate stiffener' : 'Connection plate'}: no plate${qb.mode === 'range' || qt.mode === 'range' ? ' in the range' : ''} passes its checks; the current plate kept.`); } }
    // bearing stiffeners (type A abutments, B piers): the least steel n_p b_t t_p passing BS1–BS3, BS6 (width), BS7; then the web weld for BS4, BS5
    const BT = Q.stiffeners.bearing.types, Fys = (M.GRADES[Q.stiffeners.bearing.gS] || { Fy: 50 }).Fy, rootE = Math.sqrt(29000 / Fys);
    let B0 = shearAll();
    for (const k of ['A', 'B']) { const T = BT[k], qn = V[`bs${k}_n`], qb = V[`bs${k}_b`], qt = V[`bs${k}_t`]; if (!T || (qn.mode === 'lock' && qb.mode === 'lock' && qt.mode === 'lock')) continue;
      if (!B0.some(B => !B.err && B.BS && B.BS.rows && B.BS.rows.some(r => r.type === k))) continue;
      const re = new RegExp(`(^Type ${k},|\\(Type ${k}\\))`), T0 = clone(T), bAv = Math.min(...B0.flatMap(B => ((B.BS && B.BS.rows) || []).filter(r => r.type === k).map(r => +r.bAvail > 0 ? +r.bAvail : Infinity)));
      const bMinB = cpMin(true), nps = qn.mode === 'lock' ? [+T.np] : [1, 2, 3].filter(v => inRange(v, qn)), bts = qb.mode === 'lock' ? [+T.bt] : seq(3, 16, 0.5).filter(v => inRange(v, qb) && v >= bMinB - 1e-9), tps = qt.mode === 'lock' ? [+T.tp] : TP_LIST.filter(v => v >= 0.5 && inRange(v, qt));   // ADCPF: no narrower than the end diaphragm bolts need
      // the combinations that fail BS1 (b_t ≤ 0.48t_p√(E/F_ys), Eq. 6.10.11.2.2-1) or the BS6 width for certain are not tried; the checks decide the rest
      const combos = nps.flatMap(n => bts.flatMap(b => tps.map(t => ({ n, b, t })))).filter(c => c.b <= 0.48 * c.t * rootE + 1e-9 && c.b <= bAv + 1e-9).sort((u, v) => u.n * u.b * u.t - v.n * v.b * v.t || u.n - v.n || u.t - v.t);
      const okBS = (C, ids) => (C || []).every(cc => !ids.includes(cc.id) || cc.items.every(it => !re.test(String(it.loc || '')) || /bottom flange connection/.test(String(it.loc || '')) || (OKST.includes(it.st) && !(it.r > 1 + 1e-9))));
      let pick = null;
      for (const c of combos) { yield { msg: `bearing stiffener type ${k}: ${c.n} pair(s) ${c.b} × ${c.t} in` }; BT[k] = { ...T0, np: c.n, bt: c.b, tp: c.t };
        const okP = shearAll().every(B => !B.err && B.BS && !B.BS.errors.length && okBS(B.bsC, ['BS1', 'BS2', 'BS3', 'BS6', 'BS7']));   // SBADJK: the bearing stiffener for its own checks only, not as the jacking stiffener
        if (!okP) continue;
        let okW = false; for (const w of W_LIST) { BT[k].w = w; if (shearAll().every(B => !B.err && okItems(B.bsC, ['BS4', 'BS5'], re))) { okW = true; break; } }
        if (okW) { pick = BT[k]; break; } }
      if (pick) rows.push({ id: `bs${k}`, label: `Bearing stiffeners, ${k === 'A' ? 'abutments (type A)' : 'piers (type B)'}`, value: `${pick.np} pair(s) ${pick.bt} × ${frac(pick.tp)} in, weld ${frac(pick.w)} in`, how: `the least steel passing BS1–BS3, BS6, BS7 on every girder${bMinB > 0 ? `, b_t at least the ${(+bMinB).toFixed(2)} in the end diaphragm bolts need (6.13.2.6.6)` : ''}, then the least weld passing BS4, BS5` });
      else { BT[k] = T0; notes.push(`Bearing stiffeners type ${k}: no plate${qn.mode === 'range' || qb.mode === 'range' || qt.mode === 'range' ? ' in the range' : ''} passes; the current stiffeners kept.`); }
      B0 = shearAll(); }
    // stud pitch zones (SC1 fatigue pitch, SC2 strength regions, SC3 pitch limits)
    if ((V.scP.mode !== 'lock' || V.scN.mode !== 'lock') && window.SBDFatigueUI) {
      const pls = Rs.map((R, gi) => payloadOf(Q, gi, R)), st0 = clone(Q.studs), d = +Q.studs.d || 0.875, rS = OW() ? OW().rule(S.owner, 'stud') : null, pMin = (rS ? +rS.value.p : 4) * d;   // the SC3 minimum (OWN22: RIDOT 6d; else 4d)
      const zz = gi => pls[gi].girderDetail.details.studs.zones;
      const base = (Q.studs.zones || []).length ? clone(Q.studs.zones) : zz(0).map((z, i) => ({ x1: z.x1, x2: z.x2, nr: Math.max(...pls.map((p, gi) => zz(gi)[i].nr)), p: Math.min(...pls.map((p, gi) => zz(gi)[i].p)) }));
      const lim = z => { if (V.scN.mode === 'range') z.nr = Math.round(clampR(z.nr, V.scN)); if (V.scP.mode !== 'lock') z.p = Math.max(pMin, clampR(z.p, V.scP)); return z; };
      let zones = base.map(z => lim({ ...z })), ok = false;
      for (let it = 0; it < 8; it++) { yield { msg: `stud pitch zones, trial ${it + 1}` }; Q.studs.zones = zones.map(z => ({ ...z })); let ch = false; ok = true;
        for (let gi = 0; gi < ng; gi++) { const F = window.SBDFatigueUI.build({ P: Q, g: gi, pl: pls[gi] }); if (F.err || !F.SR || F.SR.errors.length) { ok = false; break; }
          if (V.scP.mode !== 'lock') { F.SR.zones.forEach((z, i) => { if (z.p > z.preq + 1e-9) { const p = Math.floor(z.preq * 2 + 1e-9) / 2; if (p < zones[i].p) { zones[i].p = p; ch = true; } } });
            F.SR.regions.forEach(r => { if (r.nreq > r.nprov + 1e-9) zones.forEach(z => { if (Math.min(z.x2, r.x2) > Math.max(z.x1, r.x1)) { const p = Math.floor(z.p * r.nprov / r.nreq * 2 + 1e-9) / 2; if (p < z.p) { z.p = p; ch = true; } } }); }); }
          if (!okItems(F.SCC, ['SC1', 'SC2', 'SC3'])) ok = false; }
        zones.forEach(z => { if (z.p < pMin - 1e-9) { if (V.scN.mode !== 'lock' && inRange(z.nr + 1, V.scN) && z.nr < 4) { z.p = Math.floor(z.p * (z.nr + 1) / z.nr * 2 + 1e-9) / 2; z.nr += 1; } z.p = Math.max(pMin, z.p); ch = true; } if (V.scP.mode === 'range') z.p = clampR(z.p, V.scP); });
        if (!ch) break; }
      Q.studs.zones = zones.map(z => ({ ...z }));
      if (ok) rows.push({ id: 'studs', label: 'Stud pitch zones', value: `${zones.length} zones, pitch ${Math.min(...zones.map(z => z.p))} to ${Math.max(...zones.map(z => z.p))} in, ${[...new Set(zones.map(z => z.nr))].join(' or ')} per row`, how: 'the analysis zones (span tenths), each pitch the largest on 1/2 in passing SC1–SC3 on every girder' });
      else { notes.push('Stud pitch: no pitch zones within the limits pass SC1–SC3; the last trial kept (the full check reports it).'); } }
    // flange-to-web fillet weld
    if (V.weld.mode !== 'lock' && window.SBDWeldsUI) {
      const w0 = Q.welds.w, list = V.weld.mode === 'range' ? W_LIST.filter(v => inRange(v, V.weld)) : ['', ...W_LIST.slice(1)]; let pick = null;
      for (const w of list) { yield { msg: `flange-to-web weld ${w === '' ? 'minimum' : w + ' in'}` }; Q.welds.w = w;
        let ok = true; for (let gi = 0; gi < ng && ok; gi++) { const WB = withLL(ctx, false, () => window.SBDWeldsUI.build({ P: Q, g: gi, src: 'analysis' })); ok = !WB.err && okItems(WB.C, ['FW1', 'FW2', 'FW3', 'FW4']); }
        if (ok) { pick = { w }; break; } }
      if (pick) rows.push({ id: 'weld', label: 'Flange-to-web fillet weld', value: pick.w === '' ? 'the Table 6.13.3.4-1 minimum at each location' : `${frac(pick.w)} in`, how: 'the least size passing FW1–FW4 on every girder' });
      else { Q.welds.w = w0; notes.push('Flange-to-web weld: no size passes FW1–FW4; the current size kept.'); } }
    return { Q, rows, notes };
  }
  /* the detail inputs a candidate carries (written on Apply) */
  const DET_KEYS = ['stiffeners', 'crossframes', 'studs', 'welds', 'splices'];
  /* the parts of the project Apply writes (and Undo puts back) */
  const APPLY_KEYS = ['girders', 'xs', 'framing', 'splices', 'stiffeners', 'crossframes', 'studs', 'welds', 'constr', 'materials'];   // ADGR: materials (the grade variable)

  /* ---------- the search ---------- */
  const objKey = (S) => S.objective === 'depth' ? (c => c.L.D * 1e9 + c.cost.w) : S.objective === 'cost' ? (c => c.cost.total) : (c => c.cost.w);
  const sigOf = L => JSON.stringify([L.nb, L.D, L.minLines, L.oh || null, L.web.map(p => p.tw), L.top.map(z => [z.x0, z.x1, z.b, z.t]), L.bot.map(z => [z.x0, z.x1, z.b, z.t])]);
  function depthList(P, S, L0) {
    const lim = S.lim, Lmax = Math.max(...P.spans.lengths.map(Number)), inc = lim.Dinc;
    let lo = lim.Dmin != null ? up(lim.Dmin, inc) : up(Lmax * 12 / 36, inc), hi = lim.Dmax != null ? Math.floor(lim.Dmax / inc + 1e-9) * inc : Math.floor(Lmax * 12 / 18 / inc) * inc;
    if (lim.depthRule && !lim.depthWarn) lo = Math.max(lo, up(Lmax * 12 * (P.spans.continuity !== 'simple' && P.spans.lengths.length > 1 ? 0.027 : 0.033) - 2 * lim.tfMin, inc));
    const qD = S.V ? S.V.D : { mode: 'auto' };
    if (qD.mode === 'lock') return { coarse: [r4(L0.D)], step: inc, lo: L0.D, hi: L0.D, inc: 1e9, locked: true };
    if (qD.mode === 'range') { const st = qD.step > 0 ? qD.step : inc; if (qD.min != null) lo = up(qD.min, st); if (qD.max != null) hi = Math.floor(qD.max / st + 1e-9) * st;
      if (hi < lo) hi = lo; const out = [], step = Math.max(st, up((hi - lo) / 5, st)); for (let D = lo; D <= hi + 1e-9; D += step) out.push(r4(D)); return { coarse: out, step, lo, hi, inc: st }; }
    if (hi < lo) hi = lo; const step = Math.max(inc, up((hi - lo) / 5, inc)), out = []; for (let D = lo; D <= hi + 1e-9; D += step) out.push(r4(D));
    return { coarse: out, step, lo, hi, inc };
  }
  /* nbList(P, S): the girder counts New design studies, from the variable nb alone (since 2026-11-02; the "Girder counts to study" list,
     settings.nbList, is no longer read: engine/model.js migrateNbList turns a saved list into a Range on load) */
  function nbList(P, S) {
    const xs = P.xs || {}, nb0 = xs.nb || 0, W = (xs.bays || []).reduce((a, v) => a + +v, 0);
    const q = S.V ? S.V.nb : { mode: 'auto' };
    if (q.mode === 'lock') return [nb0];
    if (q.mode === 'range') { const out = []; for (let n = Math.max(2, Math.round(q.min != null ? q.min : nb0)); n <= Math.round(q.max != null ? q.max : nb0); n++) out.push(n); return out.length ? out : [nb0]; }
    return [nb0 - 1, nb0, nb0 + 1].filter(n => n >= 3 && (n === nb0 || (W / (n - 1) >= S.lim.sLo - 1e-9 && W / (n - 1) <= S.lim.sHi + 1e-9)));
  }

  /* brgWidth(P): (piece, t_w) → the flange width the bearing stiffeners of the supports in that piece need (BS6: 2b_t + t_w; type A at the
     abutments and simple-span ends, B at the piers, as ui/shear.js assigns them); 0 without bearing stiffener inputs */
  function brgWidth(P) {
    const T = ((P.stiffeners || {}).bearing || {}).types || {}, sup = supsOf(P), n = sup.length - 1, cont = P.spans.continuity !== 'simple' && n > 1;
    return (p, tw) => Math.max(0, ...sup.map((x, k) => { if (x < p.x0 - 1e-6 || x > p.x1 + 1e-6) return 0; const end = k === 0 || k === n || !cont, t = T[end ? 'A' : 'B']; return t && +t.bt > 0 ? 2 * +t.bt + tw : 0; }));
  }
  /* ---------- the field splice variable (Auto / Range; 2026-11-02, engine/splplace.js) ---------- */
  /* framesOf(Q): the own stations of the intermediate cross-frames of each girder line of project Q (engine/framing.js), or null */
  function framesOf(Q) { if (!FRM() || !Q.framing) return null; const C = FRM().compute(Q); if (!C || (C.errors && C.errors.length)) return null;
    return C.FR.girders.map(g => g.pts.filter(q => q.f && q.f.type === 'int').map(q => +q.s)); }
  /* splCheck(P, S, L, Q): the placement rules for layout L's splices on its plates (piece length and weight, distance from bearings, from
     the flange transitions of L and, with Q (the project being checked), from its cross-frames) */
  function splCheck(P, S, L, Q) {
    const segs = segmentsOf(L), al = splAllow(P, S); return SPP().check(P, L.spl, S.splR, { segs, allow: al.pct, allowSrc: al.txt, trans: SPP().transitions(segs, L.spl), frames: Q ? framesOf(Q) : null });
  }
  /* splAllow(P, S) (SBALLOW2, 2026-11-24): the girder steel detail allowance (%) of the splice shipping weight (SP3) and of the old app's
     placement rule (reference: pieces over the shipping weight divided): SBDAnalysis.allowOf of the plate girders the layout goes on (every
     girder that is not adFixed; none: every girder), the largest where they differ, so a piece weighs what the analysis weighs it in DC1
     (the girder loads of a hand-off, else xs.allow of the loads module, else the Analysis setting). Before: xs.allow for every layout. In a
     project whose loads module runs and whose girders have no hand-off allowance, both are xs.allow. { pct, txt }; memo per settings S. */
  const allowMemo = new WeakMap();
  function splAllow(P, S) {
    const m = S && allowMemo.get(S); if (m && m.P === P) return m.v;
    const G = P.girders || [], all = G.map((g, gi) => gi), use = all.filter(gi => !adF(G[gi])), gis = use.length ? use : all;
    let v;
    if (!AN() || !AN().allowOf || !gis.length) v = { pct: +((P.xs || {}).allow) || 0, txt: 'xs.allow (Loads input tab, Steel detail allowance)' };
    else {
      const SRC = { girder: 'the girder loads of the imported hand-off (girder.loads.steelAllowPct)', module: 'the loads module (Loads input tab, Steel detail allowance, xs.allow)', setting: 'the Analysis setting (Loads input tab, Analysis settings; the loads module gives none)' };
      const a = gis.map(gi => ({ gi, ...AN().allowOf(P, gi) })), pct = Math.max(...a.map(q => +q.pct || 0)), w = a.find(q => (+q.pct || 0) === pct);
      v = { pct, txt: `a = ${pct} %, the detail allowance the analysis uses for the girder steel (DC1) of ${G[w.gi].label || G[w.gi].id}: ${SRC[w.src] || w.src}${a.length > 1 && a.some(q => (+q.pct || 0) !== pct) ? `; the largest of the plate girders (${a.map(q => `${G[q.gi].label || G[q.gi].id} ${q.pct} %`).join(', ')})` : ''}` };
    }
    if (S) allowMemo.set(S, { P, v }); return v;
  }
  /* splPlan(P, S, ctx, L0): the splice layouts to size (Auto / Range): the points of contraflexure from the analysis of the current design
     (the first interior plate girder, else the first; the screen's live-load reference, the dead loads exact), the old app's rule (reference),
     the layouts of the variable (layouts), the worked steps. Returns { gl, cf, ref, lays, steps, err } */
  function splPlan(P, S, ctx, L0) {
    const Sp = SPP(), gi = Math.max(0, P.girders.findIndex(g => !MD().isExtGirder(P, g))), gl = P.girders[gi].label || P.girders[gi].id;
    const R = withLL(ctx, true, () => AN().analyzeGirder(P, gi)); if (R.errors && R.errors.length) return { gl, err: R.errors.join(' '), lays: [], steps: [] };
    const Ru = S.splR, cf = Sp.contraflexure(R), segs0 = segmentsOf(L0), allow = splAllow(P, S).pct, ref = Sp.reference(P, cf, Ru, segs0, allow);
    const trans = S.V.trans.mode === 'lock' ? Sp.transitions(segs0, L0.spl) : [];
    const frames = spl => framesOf(projectWith(P, relayout(L0, spl)));
    const lays = Sp.layouts(P, { cf, ref, Ru, cur: L0.spl, q: S.V.spl, qk: k => S.V[`spl#${k + 1}`] || S.V.spl, segs: segs0, allow, frames, trans });
    return { gl, cf: cf.pts, ref, lays, steps: Sp.placeSteps(P, cf, ref, Ru, gl) };
  }
  /* design(P, S, base, ctx): the ratio-driven sizing of one girder count and depth (generator; each yield is one screen trial).
     base: { nb, D, refine (keep zones), minLines (1 for the single-gage-line variant, else null) }. Returns the converged layout and its screen. */
  function* design(P, S, base, ctx) {
    const lim = S.lim, L0 = base.L0 || ctx.L0, Lt = supsOf(P)[P.spans.lengths.length], spl = L0.spl, D = base.D, nl = base.minLines || minLinesOf(P);   // base.L0: a splice layout of Auto / Range (relayout)
    const xs = AN().grid(P.spans.lengths.map(Number)).xs;
    const aw = lim.wsW || 0;   // UWS: the web's sacrificial thickness (0 when off)
    let web = webVars(L0.web.map(p => ({ ...p, tw: up(Math.max(lim.twMin + aw, D / 150 + aw, base.refine ? p.tw : Math.min(p.tw, D / 150 + aw + 0.25)), lim.twInc) })), L0, S);
    const zLock = base.refine || S.V.trans.mode === 'lock';
    // starting areas: the current plates, scaled by the lever arm (D0 / D) for a new depth
    let req = reqInit(L0, xs, L0.D / D, lim);
    const mk = () => { const bS = spl.length ? Math.max(...web.map(p => boltFitWidth(P, p.tw, nl))) : 0, F = sizeFlanges(D, web, spl, Lt, req, S, { bSpl: bS, bBrg: brgWidth(P), zones: zLock ? { top: L0.top, bot: L0.bot } : null, L0 });
      return { nb: base.nb, D, spl: spl.slice(), web: web.map(p => ({ x0: p.x0, x1: p.x1, tw: p.tw })), top: F.top, bot: F.bot, minLines: base.minLines || null, boltRaised: F.boltRaised, oh: ohJ }; };
    const ohJ = base.refine ? (L0.oh || null) : ctx.ohOf && ctx.ohOf.has(base.nb) ? ctx.ohOf.get(base.nb) : null;   // the overhang chosen for this girder count (pickOh)
    let L = mk(), E = null, best = null, prev = '', stall = 0;
    for (let it = 0; it < (base.maxIt || ctx.maxIt || 10); it++) {
      const Q = projectWith(P, L), pr = proportions(L, Q, S);
      E = evaluate(Q, { level: 'screen', ctx }); if (ctx.trace) ctx.trace.push({ it, L: clone(L), ratio: E.ratio, gov: E.gov });
      yield { msg: `N_b = ${L.nb}, D = ${D} in${base.minLines === 1 ? ', 1 gage line' : ''}: trial ${it + 1}, governing ${E.gov ? E.gov.r.toFixed(3) : '—'}` };
      // the proportion limits drive plates too: Iyc/Iyt out of range raises the smaller flange, D/t_w the web (through the minimums above)
      // a splice layout of Auto / Range (2026-11-02): its piece lengths and weights on these plates, and the flange transitions clear of the splices
      const sc = base.spl ? splCheck(P, S, L, null) : null;
      const pass = E.pass && pr.ok && (!sc || sc.ok), sig = sigOf(L);
      if (pass && (!best || lineWeight(L) < lineWeight(best.L) - 1e-6)) { best = { L: clone(L), E, pr }; stall = 0; } else if (best) stall++;
      if ((pass && sig === prev) || stall >= 2 || (!pass && sig === prev)) break;   // no change left to make (every plate held by a lock or a range): stop
      prev = sig;
      const req2 = reqFrom(L, E.hits, lim);
      pr.items.filter(q => !q.ok && /^i\d/.test(q.id)).forEach(q => { const s = segmentsOf(L)[+q.id.slice(1) - 1], ratio = (s.topT * s.topB ** 3) / (s.botT * s.botB ** 3), f = ratio < 0.1 ? 'top' : 'bot';
        req2.xs.forEach((x, i) => { if (x >= s.x0 - 1e-6 && x <= s.x1 + 1e-6) req2[f][i] = Math.max(req2[f][i], at(L[f], x).b * at(L[f], x).t * 1.25); }); });
      req = req2; web = webVars(webPiece(L, E.hits, lim, D), L0, S);
      L = mk();
    }
    return best ? { ...best, pass: true } : { L, E, pass: false };
  }

  /* ---------- the overhang variable (Auto design PR 2, 2026-10-31) ---------- */
  /* ohLimit(P, S, Sp, d): the largest overhang (ft) for spacing Sp (ft) and fascia steel depth d (ft): the owner's rule (engine/owners.js deck.oh:
     RIDOT BDM 9.4.1.4 shall, min(d, S/2, 4 ft; 3 ft if d < 5 ft); CTDOT BRSDM V2 9.7.1.5, min(4 ft, d)), else Preliminary sizing's practice
     limit (its G6 check, Limits ohFrac 0.40, ohMax 4.0 ft): min(0.40S, 4.0 ft). shall: whether the owner's rule is a shall (kept in a Range too). */
  function ohLimit(P, S, Sp, d) {
    const r = OW() ? OW().rule(S.owner, 'deck.oh') : null;
    if (r && r.value) { const v = r.value, lims = [v.max != null ? (v.maxS != null && d < (v.dS || 60) / 12 - 1e-9 ? v.maxS : v.max) : Infinity, d, v.half ? Sp / 2 : Infinity];
      return { hi: Math.min(...lims), shall: r.kind === 'shall-check', cite: OW().cite(r) }; }
    return { hi: Math.min(0.40 * Sp, 4.0), shall: false, cite: 'Preliminary sizing G6 practice limit, 0.40S and 4.0 ft' };
  }
  /* ohCands(P, S, L, nb): the overhang pairs { L, R } to try for nb girders and layout L (its depth), or null (locked / no cross-section).
     From the minimum overhang S.ohMin (Auto design inputs, default 2.5 ft; a Range's min below it is raised to it, 2026-11-01) up.
     Symmetric: oh_L = oh_R. Asymmetric: each side on its own, the right one only when a plate girder of the project stands on the right fascia
     line (else it stays as it is: no girder would check it). Every pair keeps the spacing within the limits (S.lim.sLo … sHi). */
  function ohCands(P, S, L, nb) {
    const q = S.V.oh, xs = P.xs; if (!q || q.mode === 'lock' || !xs || !(xs.bays || []).length) return null;
    const Wd = +xs.ohL + xs.bays.reduce((a, v) => a + +v, 0) + +xs.ohR, segs = segmentsOf(L), d = (L.D + Math.min(...segs.map(z => z.topT + z.botT))) / 12;
    const st = q.step > 0 ? q.step : 0.5, lo = Math.max(S.ohMin, q.mode === 'range' && q.min != null ? q.min : S.ohMin), hiA = q.mode === 'range' && q.max != null ? q.max : 4.0, vals = seq(lo, hiA, st);
    const rightOn = (P.girders || []).some(g => g.line === nb - 1 && nb > 1), pairs = [];
    const ok = (a, b) => { const Sp = (Wd - a - b) / (nb - 1); if (!(Sp >= S.lim.sLo - 1e-9 && Sp <= S.lim.sHi + 1e-9)) return false;
      const lm = ohLimit(P, S, Sp, d); if (q.mode === 'range' && !lm.shall) return true; return Math.max(a, S.ohSym === 'asym' && !rightOn ? a : b) <= lm.hi + 1e-9; };
    if (S.ohSym === 'asym') vals.forEach(a => (rightOn ? vals : [+xs.ohR]).forEach(b => { if (ok(a, b)) pairs.push({ L: a, R: b }); }));
    else vals.forEach(a => { if (ok(a, a)) pairs.push({ L: a, R: a }); });
    return pairs;
  }
  /* pickOh(P, S, nb, ctx): generator; the overhang for nb girders: the pair whose screen of the starting design (the current plates, N_b = nb) has
     the lowest governing ratio (ties: the closer to the current overhangs). A plain search over the screen's own checks (the exterior girder's
     LLDF by the lever rule and d_e, its dead loads, b_eff and the overhang brackets all follow from the cross-section). null: none to try. */
  function* pickOh(P, S, nb, ctx) {
    const L0 = ctx.L0, pairs = ohCands(P, S, L0, nb); if (!pairs || !pairs.length) return null;
    const xs = P.xs, d0 = o => Math.abs(o.L - +xs.ohL) + Math.abs(o.R - +xs.ohR); let best = null;
    for (const o of pairs) { yield { msg: `N_b = ${nb}: overhang ${o.L}${o.R !== o.L ? ' / ' + o.R : ''} ft` };
      const E = evaluate(projectWith(P, { ...L0, nb, oh: o }), { level: 'screen', ctx }), r = E.ratio;
      if (!best || r < best.r - 1e-9 || (Math.abs(r - best.r) <= 1e-9 && d0(o) < d0(best.o))) best = { o, r }; }
    return best.o;
  }

  /* trim(P, S, cand, ctx): one plate at a time (the largest weight first), the next thinner thickness (or web), kept when the screen still
     passes and the layout rules hold (Preliminary sizing's Full design clean-up and ST-Girder's Optimize sweep, on every plate). Generator. */
  function* trim(P, S, cand, ctx, maxTry) {
    const lim = S.lim; let L = clone(cand.L), E = cand.E, n = 0;
    const tries = []; ['top', 'bot'].forEach(f => L[f].forEach(z => tries.push({ f, xm: (z.x0 + z.x1) / 2, w: z.b * z.t * (z.x1 - z.x0) }))); L.web.forEach((p, i) => tries.push({ f: 'web', i, w: L.D * p.tw * (p.x1 - p.x0) }));
    tries.sort((a, b) => b.w - a.w);
    for (const q of tries) { if (n >= maxTry) break;
      const T = clone(L);
      const aw = lim.wsW || 0, aF = f => (f === 'top' ? lim.wsT : lim.wsB) || 0;   // UWS: sacrificial thicknesses (0 when off)
      if (q.f === 'web') { const t = T.web[q.i].tw - lim.twInc, qv = vk(S, 'tw', q.i); if (t < Math.max(lim.twMin + aw, T.D / 150 + aw) - 1e-9 || qv.mode === 'lock' || !inRange(t, qv)) continue; T.web[q.i].tw = r4(t);
        if (['top', 'bot'].some(f => T[f].some(z => { const p = at(T.web, (z.x0 + z.x1) / 2); return z.t - aF(f) < 1.1 * (p.tw - aw) - 1e-9; }))) continue; }
      else { const Z = T[q.f], i = Z.findIndex(o => q.xm >= o.x0 - 1e-9 && q.xm < o.x1 - 1e-9); if (i < 0) continue; const z = Z[i], t = r4(z.t - lim.tfInc), p = at(T.web, (z.x0 + z.x1) / 2);
        if (t < Math.max(lim.tfMin + aF(q.f), 1.1 * (p.tw - aw) + aF(q.f), z.b / 24 + aF(q.f)) - 1e-9) continue;
        const kp = T.web.findIndex(w => (z.x0 + z.x1) / 2 >= w.x0 - 1e-9 && (z.x0 + z.x1) / 2 < w.x1 + 1e-9), qv = vk(S, q.f === 'top' ? 'tt' : 'tb', Math.max(0, kp));   // the thickness variable of the zone's piece
        if (qv.mode === 'lock' || !inRange(t, qv)) continue;
        const nb = [Z[i - 1], Z[i + 1]].filter(Boolean); if (nb.some(o => Math.max(o.t, t) / Math.min(o.t, t) > lim.thkRatio + 1e-9)) continue;
        z.t = t; T[q.f] = merge(Z, ['b', 't']); }
      n++;
      const Q = projectWith(P, T), pr = proportions(T, Q, S); if (!pr.ok) continue;
      const E2 = evaluate(Q, { level: 'screen', ctx }); yield { msg: `N_b = ${T.nb}, D = ${T.D} in: trimming plate ${n}` };
      if (E2.pass) { L = T; E = E2; }
    }
    return { L, E, pass: true };
  }

  /* run(P, opt): the Auto design (generator). Yields { f (0..1), msg }; returns { S, cands (ranked, each passing every module on the full
     check), rejected (finalists that failed the full check, with what failed), screened (every screened design), current ({ L, cost, E }),
     note }. opt: { settings (overrides P.autodesign), maxIt, trimTries, fullChecks (false: screen only, for tests of the screen) } */
  /* ADGR: the grade variable on Auto. run(P0, opt) runs run1 once for each pair of gradeCombos (the project's grades first) on a copy with
     materials.steel set to the pair, and ranks the candidates of every run together by the objective (each cand carries its grades, c.grade;
     apply() writes them). The result is the project's own run's (its current design, notes, screened list), with the merged cands and
     R.grades: one row per pair { top, bot, web, cur, n (candidates), best (the objective value of its best), note }. Grade on Lock: run1
     exactly as before. opt.combos (optional): the pairs to run in place of gradeCombos (the tests, for run time). */
  function* run(P0, opt) {
    opt = opt || {}; const Pm = clone(P0); if (opt.settings) Pm.autodesign = { ...(Pm.autodesign || {}), ...opt.settings, cost: { ...((Pm.autodesign || {}).cost || {}), ...((opt.settings || {}).cost || {}) }, price: { ...((Pm.autodesign || {}).price || {}), ...((opt.settings || {}).price || {}) } };
    const S0 = settings(Pm), V = S0.V.grade; if (!V || V.mode !== 'auto' || V.forced) return yield* run1(P0, opt);
    const CB = Array.isArray(opt.combos) ? opt.combos : gradeCombos(Pm, S0); if (CB.length < 2) return yield* run1(P0, opt);
    const res = []; const nm = c => c.web === c.top && c.bot === c.top ? c.top : `${c.top} flanges, ${c.web} web`;
    for (let k = 0; k < CB.length; k++) { const c = CB[k], Pc = clone(P0); Pc.materials = { ...(Pc.materials || {}), steel: { ...((Pc.materials || {}).steel || {}), top: c.top, bot: c.bot, web: c.web } };
      const it = run1(Pc, opt); let st;
      while (!(st = it.next()).done) yield { ...st.value, f: (k + Math.max(0, Math.min(1, +st.value.f || 0))) / CB.length, msg: `grade ${k + 1} of ${CB.length} (${nm(c)}): ${st.value.msg || ''}` };
      const R = st.value; (R.cands || []).forEach(x => { x.grade = { top: c.top, bot: c.bot, web: c.web }; }); res.push({ c, R }); }
    const own = (res.find(q => q.c.cur) || res[0]).R, key = objKey(own.S), all = res.flatMap(q => q.R.cands || []).sort((a, b) => key(a) - key(b)), topN = Math.max(1, +own.S.topN || 8);
    const grades = res.map(q => ({ top: q.c.top, bot: q.c.bot, web: q.c.web, cur: !!q.c.cur, n: (q.R.cands || []).length, best: (q.R.cands || []).length ? key(q.R.cands[0]) : null, note: q.R.note || '' }));
    return { ...own, cands: all.slice(0, topN), grades, note: all.length ? '' : own.note };
  }
  function* run1(P0, opt) {
    opt = opt || {}; const P = clone(P0); if (opt.settings) P.autodesign = { ...(P.autodesign || {}), ...opt.settings, limits: { ...((P.autodesign || {}).limits || {}), ...((opt.settings || {}).limits || {}) }, cost: { ...((P.autodesign || {}).cost || {}), ...((opt.settings || {}).cost || {}) }, price: { ...((P.autodesign || {}).price || {}), ...((opt.settings || {}).price || {}) } };
    const S = settings(P), L0 = layoutOf(P), ctx = { L0, maxIt: opt.maxIt || 10, ll: new Map(), ...(opt.llx ? { llx: opt.llx } : {}) }, key = objKey(S), out = [];
    if (!L0.web.length) return { S, cands: [], rejected: [], screened: [], note: 'The project has no plate girder.' };
    yield { f: 0.01, msg: 'Live load on the current stiffness (the screen reference)…' };
    const E0 = evaluate(P, { level: 'screen', ctx });
    const cur = { L: L0, E: E0, cost: costOf(L0, S, E0.nStiff) };
    // the field splice variable (New design, Auto or Range; 2026-11-02): the splice layouts to size, each a dimension of the trial list. Lock
    // (the default): none, every trial on the project's splices exactly as before
    let SL = null;
    if (S.mode === 'new' && SPP() && S.V.spl.mode !== 'lock') { yield { f: 0.02, msg: 'Field splice placement (permanent-load points of contraflexure, shipping rules)…' }; SL = splPlan(P, S, ctx, L0); S.splPlan = SL;
      if (!SL.lays.length) return { S, cands: [], blocked: [], blockers: [], rejected: [], screened: [], current: { ...cur, mods: [] }, spl: SL,
        note: `No field splice layout meets the placement rules (${SL.err || `shipping length ${S.splR.shipLen} ft, minimum piece ${S.splR.minLen} ft, ${S.splR.minSup} ft from bearings, ${S.splR.minXf} ft from cross-frames, ${S.splR.minTr} ft from transitions`}${S.V.spl.mode === 'range' ? ', with the counts and windows of the Range' : ''}). Widen the Range or change the rules.` }; }
    const SLs = SL ? SL.lays : [null], splOf = j => j && j.spl ? { spl: j.spl, si: j.si, L0: j.L0 } : {};
    // the trial list: girder counts × depths (coarse, then around the best), both splice gage-line choices where they differ
    let jobs = [];
    const nl0 = minLinesOf(P), lines = [null], oneLine = opt.oneLine !== false && !!(((P.framing && (P.framing.splices || []).length) || (SL && SL.lays.some(l => l.spl.length))) && nl0 > 1);   // the 1-gage-line variant: added after a design whose splice widths the bolt fit raised
    if (S.mode === 'refine') jobs = lines.map(ml => ({ nb: L0.nb, D: L0.D, refine: true, minLines: ml }));
    else if (S.mode === 'check') { const nb = +S.change.nb >= 2 ? Math.round(+S.change.nb) : L0.nb, D = +S.change.D > 0 ? +S.change.D : L0.D; jobs = lines.map(ml => ({ nb, D, refine: nb === L0.nb, minLines: ml })); }
    else { const DL = depthList(P, S, L0); nbList(P, S).forEach(nb => DL.coarse.forEach(D => lines.forEach(ml => SLs.forEach((ly, si) => jobs.push({ nb, D, minLines: ml, coarse: true, maxIt: 5, ...(ly ? { spl: ly.spl, si, L0: relayout(L0, ly.spl) } : {}) }))))); ctx.DL = DL; }
    // the overhang of each girder count (when the overhang variable is not locked: New design)
    ctx.ohOf = new Map(); if (S.mode === 'new') for (const nb of [...new Set(jobs.map(j => j.nb))]) { const it = pickOh(P, S, nb, ctx); let s; while (!(s = it.next()).done) yield { f: 0.04, msg: s.value.msg }; if (s.value) ctx.ohOf.set(nb, s.value); }
    const done = new Map(), total = () => jobs.length + 1; let k = 0;
    const runJob = function* (j) { const id = JSON.stringify([j.nb, j.D, j.minLines, !!j.refine, !!j.coarse, ...(j.spl ? [j.spl] : [])]); if (done.has(id)) return done.get(id);
      let r = yield* design(P, S, j, ctx); if (r.pass && !j.coarse && opt.trimTries !== 0) r = yield* trim(P, S, r, ctx, opt.trimTries || 6);
      const res = { job: j, L: r.L, E: r.E, pass: r.pass, cost: costOf(r.L, S, r.E ? r.E.nStiff : 0) }; done.set(id, res); out.push(res);
      return res; };
    for (let i = 0; i < jobs.length; i++) { const j = jobs[i]; const it = runJob(j); let s; while (!(s = it.next()).done) yield { f: 0.05 + 0.6 * (k + i / jobs.length) / Math.max(1, total()), msg: s.value.msg }; }
    if (S.mode === 'new' && ctx.DL) {   // around the best depth of each girder count: every depth increment within half a coarse step
      const extra = []; nbList(P, S).forEach(nb => out.filter(o => o.pass && o.job.nb === nb).sort((a, b) => key(a) - key(b)).slice(0, 2).forEach(ok => {   // around the two best coarse depths
        extra.push({ nb, D: ok.L.D, minLines: null, ...splOf(ok.job) });   // the coarse depth again, sized fully and trimmed
        if (!ctx.DL.locked) for (let D = ok.L.D - ctx.DL.step / 2; D <= ok.L.D + ctx.DL.step / 2 + 1e-9; D += Math.max(ctx.DL.inc, ctx.DL.step / 4)) { const Dr = r4(up(D, ctx.DL.inc)); if (Dr >= ctx.DL.lo - 1e-9 && Dr <= ctx.DL.hi + 1e-9) lines.forEach(ml => extra.push({ nb, D: Dr, minLines: ml, ...splOf(ok.job) })); } }));
      for (let i = 0; i < extra.length; i++) { const it = runJob(extra[i]); let s; while (!(s = it.next()).done) yield { f: 0.45 + 0.25 * i / Math.max(1, extra.length), msg: s.value.msg }; }
    }
    // the 1-gage-line variant of the best designs whose splice flange widths the bolt fit raised (DT10): the objective then picks
    if (oneLine) { const best = out.filter(o => o.pass && o.L.boltRaised && o.job.minLines == null).sort((a, b) => key(a) - key(b)).slice(0, 2);
      for (let i = 0; i < best.length; i++) { const it = runJob({ ...best[i].job, minLines: 1, coarse: false, maxIt: null }); let s; while (!(s = it.next()).done) yield { f: 0.68, msg: s.value.msg }; } }
    // stage 2: full checks, best first, until topN pass (topN: "Designs to list" on the tab)
    const seen = new Set(), pool = out.filter(o => o.pass).sort((a, b) => key(a) - key(b)).filter(o => { const s = sigOf(o.L); if (seen.has(s)) return false; seen.add(s); return true; });
    const cands = [], rejected = [], blocked = [], twins = []; let curFull = null;
    /* the 1-gage-line twin (engineer decision 2026-11-02): a passing 1-gage-line design (minLines 1) with the same girder count, depth, overhangs,
       field splices, web and flange plates and flange transitions as a passing "as set" design (minLines null), and the same objective value and
       cost, saves nothing: it is not listed (twins), so the next distinct design takes its place. A 1-line design that differs in anything above
       (so it saves weight or cost) is kept. Which of the two passed first does not matter: the "as set" one is the one kept. */
    const plSig = L => JSON.stringify([L.nb, L.D, L.oh || null, L.spl, L.web.map(p => [p.x0, p.x1, p.tw]), L.top.map(z => [z.x0, z.x1, z.b, z.t]), L.bot.map(z => [z.x0, z.x1, z.b, z.t])]);
    const twinOf = c => cands.findIndex(t => (t.L.minLines === 1) !== (c.L.minLines === 1) && (t.L.minLines == null || t.L.minLines === 1) && (c.L.minLines == null || c.L.minLines === 1)
      && plSig(t.L) === plSig(c.L) && Math.abs(key(t) - key(c)) <= 1e-6 * Math.max(1, Math.abs(key(c))) && Math.abs(t.cost.total - c.cost.total) <= 1e-6 * Math.max(1, Math.abs(c.cost.total)));
    /* a finalist whose every failing check (module and check id) fails in the current design too is "blocked" by those details (a detail input such
       as a splice end distance or the cross-frame bolts, which the plates do not change): listed apart, never with the passing candidates */
    const fkey = f => `${f.mod}|${f.id}`, curKeys = () => { if (!curFull) curFull = evaluate(P, { level: 'full', ctx }); return new Set(curFull.fails.map(fkey)); };
    /* the checks the plates control (never blockers): a finalist that fails one of them on the full check is resized from where it is, with the
       live load on its own stiffness (the screen's reference was the current design's), and checked again (up to twice) */
    const plateCk = f => ['flexure', 'shear', 'constructibility', 'analysis', 'model'].includes(f.mod) || (f.mod === 'fatigue' && (f.id === 'GS17' || f.id === 'FA1'))
      || (f.mod === 'stiffeners' && f.id === 'BS6') || (f.mod === 'splices' && ['DT3', 'DT7', 'DT10'].includes(f.id));
    for (let i = 0; i < pool.length && cands.length < S.topN && cands.length + blocked.length < S.topN + 2; i++) { let o = pool[i];
      yield { f: 0.7 + 0.29 * i / Math.max(1, Math.min(pool.length, S.topN + 2)), msg: `Full check ${i + 1}: N_b = ${o.L.nb}, D = ${o.L.D} in (every module, live load on its own stiffness)…` };
      if (opt.fullChecks === false) { cands.push(cand(o, o.E, S, P)); continue; }
      let Q, E, pr, det = null;
      for (let pol = 0; ; pol++) {
        Q = projectWith(P, o.L);
        if (opt.details !== false) { const itD = sizeDetails(Q, S, ctx, opt.details === 'cf' ? 'cf' : null); let sD; while (!(sD = itD.next()).done) yield { f: 0.7 + 0.29 * i / Math.max(1, Math.min(pool.length, S.topN + 2)), msg: `Full check ${i + 1}: sizing the details — ${sD.value.msg}` }; det = sD.value; Q = det.Q; }
        E = evaluate(Q, { level: 'full', ctx }); pr = proportions(o.L, Q, S);
        if (o.job && o.job.spl) { const sc = splCheck(P, S, o.L, Q); o = { ...o, splC: sc }; if (!sc.ok) E = { ...E, pass: false, fails: [...E.fails, ...sc.items.filter(q => !q.ok).map(q => ({ mod: 'splice placement', id: q.id, title: q.what, r: q.r, x: q.x }))] }; }
        if ((E.pass && pr.ok) || !E.fails.some(plateCk) || pol >= 2 || opt.polish === false) break;
        const ctx2 = { L0: o.L, maxIt: 6, ll: new Map(), llx: ctx.llx || ctx.ll }, it2 = design(P, S, { nb: o.L.nb, D: o.L.D, refine: true, minLines: o.L.minLines }, ctx2); let s2;
        while (!(s2 = it2.next()).done) yield { f: 0.7 + 0.29 * i / Math.max(1, Math.min(pool.length, S.topN + 2)), msg: `Full check ${i + 1}: resizing with the live load on its own stiffness — ${s2.value.msg}` };
        if (!s2.value.pass) break;
        let r2 = s2.value; if (opt.trimTries !== 0) { const it3 = trim(P, S, r2, ctx2, 4); let s3; while (!(s3 = it3.next()).done) yield { f: 0.7 + 0.29 * i / Math.max(1, Math.min(pool.length, S.topN + 2)), msg: `Full check ${i + 1}: ${s3.value.msg}` }; r2 = s3.value; }
        o = { ...o, L: r2.L, E: r2.E, cost: costOf(r2.L, S, r2.E.nStiff), polished: pol + 1 };
      }
      if (E.pass && pr.ok) { const c = { ...cand(o, E, S, P, det), polished: o.polished || 0 }, k = twinOf(c);   // (a splice layout's placement rules are in E above)
        if (k < 0) cands.push(c); else if (c.L.minLines === 1) twins.push(c); else { twins.push(cands[k]); cands[k] = c; }   // the 1-gage-line twin: not listed
        continue; }
      const fl = E.fails.map(f => ({ mod: f.mod, id: f.id, title: f.title, r: f.r, x: f.x, gl: f.gl })), ck = curKeys();
      if (pr.ok && fl.length && fl.every(f => !plateCk(f) && ck.has(fkey(f)))) blocked.push({ ...cand(o, E, S, P, det), blockers: [...new Set(fl.map(f => `${f.mod} ${f.id}`))], fails: fl.slice(0, 6) });
      else rejected.push({ L: o.L, cost: o.cost, fails: fl.slice(0, 6), pr: pr.ok, notes: det ? det.notes : [] });
    }
    cands.sort((a, b) => key(a) - key(b)); blocked.sort((a, b) => key(a) - key(b));
    let fullCur = null;
    // the current design on the full check (the compare view; the check-one-change mode)
    if (opt.fullChecks !== false && !curFull && opt.current !== false) { yield { f: 0.99, msg: 'Full check of the current design…' }; fullCur = evaluate(P, { level: 'full', ctx }); }
    const blockers = [...new Set(blocked.flatMap(b => b.blockers))];
    const lk = lockText(S), govS = g => g ? `${g.mod} ${g.id} ${g.title}${g.x != null ? ` at x = ${(+g.x).toFixed(2)} ft` : ''}${g.gl ? ` (${g.gl})` : ''}, ratio ${isFinite(g.r) ? (+g.r).toFixed(3) : 'fail'}` : '';
    const bestScr = out.filter(o => o.E && o.E.gov).sort((a, b) => a.E.ratio - b.E.ratio)[0], rej0 = rejected[0];
    const note = !cands.length && blockers.length ? `No candidate passes every module: detail checks that fail in the current design too, whatever the plates, block them (${blockers.join(', ')}). Fix those inputs (their tabs), then run again; the designs below pass everything else.`
      : !cands.length && out.some(o => o.pass) ? `No candidate passes the full check${lk ? ` with these locks and ranges (${lk})` : ''}: governing ${rej0 && rej0.fails[0] ? govS(rej0.fails[0]) : '—'}${rej0 && rej0.notes && rej0.notes.length ? '. ' + rej0.notes.join(' ') : ''}. See the dropped list (a detail check, such as a splice, stud or cross-frame, may fail whatever the plates).`
      : !cands.length ? `No candidate passes${lk ? ` with these locks and ranges (${lk})` : ' the screen within the limits'}: governing ${bestScr ? govS(bestScr.E.gov) : '—'}${bestScr ? ` (the best design screened: N_b = ${bestScr.L.nb}, D = ${bestScr.L.D} in)` : ''}. Unlock or widen ${lk ? 'a variable' : 'the depth range or the limits'}.` : '';
    return { S, cands, twins, blocked, blockers, rejected, screened: out.map(o => ({ nb: o.L.nb, D: o.L.D, minLines: o.L.minLines, pass: o.pass, w: o.cost.w, cost: o.cost.total, ratio: o.E ? o.E.ratio : null, spl: o.L.spl })), current: { ...cur, full: fullCur || curFull, mods: modList((fullCur || curFull || {}).modGov) }, note, ...(SL ? { spl: SL } : {}) };
  }
  /* the locked and ranged variables, as text (the infeasible note) */
  function lockText(S) {
    return Object.entries(S.V || {}).filter(([id, q]) => !q.forced && (q.mode === 'lock' || q.mode === 'range')).map(([id, q]) => { const V = VARS.find(v => v.id === id.split('#')[0]), pc = id.includes('#') ? `, field piece ${id.split('#')[1]}` : '';
      return `${V ? V.label : id}${pc} ${q.mode === 'lock' ? 'locked' : `${q.min != null ? q.min : '…'} to ${q.max != null ? q.max : '…'}`}`; }).join('; ');
  }
  const modList = G => Object.entries(G || {}).map(([mod, o]) => ({ mod, id: o.id, title: o.title, r: o.r, x: o.x, gl: o.gl, tab: o.tab, step: o.step, fail: !!o.fail || o.r > 1 + 1e-9 }));
  /* propWOf(E): the flexure GS1–GS3 items kept as warnings (ADWN), the largest ratio of each check id, as { id, label, r, ref, x, gl } */
  const propWOf = E => { const m = {}; (E.propW || []).forEach(o => { if (!m[o.id] || o.r > m[o.id].r) m[o.id] = o; });
    return Object.values(m).map(o => ({ id: 'flexure ' + o.id, label: o.title, r: o.r, ref: 'Art. 6.10.2', x: o.x, gl: o.gl, tab: 'flex' })); };
  function cand(o, E, S, P, det) {
    const Q = projectWith(P, o.L), pr = proportions(o.L, Q, S), c = costOf(o.L, S, E.nStiff), g = E.gov;
    const bf = o.L.spl.length ? [St().step({ id: 'ad.bolt', label: `Flange width for ${o.L.minLines || minLinesOf(P)} gage line(s) each side of the web at the field splices (DT10; owner edge distance)`, sym: 'b_{f,spl}', eq: '2(g_{0} + (n_{l} - 1)g + e_{min})', sub: '', value: Math.max(...o.L.web.map(p => boltFitWidth(P, p.tw, o.L.minLines || minLinesOf(P)))), unit: 'in', d: 2, ref: 'engine/splices.js autoDesign (DT10)' })] : [];
    return { L: o.L, segments: segmentsOf(o.L), cost: c, nb: o.L.nb, D: o.L.D, nTr: c.nTr, nSpl: c.nSpl, ratio: E.ratio, gov: g ? { mod: g.mod, id: g.id, title: g.title, r: g.r, x: g.x, gl: g.gl, step: g.step, tab: g.tab } : null,
      warns: E.warns.slice(0, 10), minLines: o.L.minLines, steps: candSteps(o.L, S, c, [...pr.steps, ...bf, ...(o.job && o.job.spl && S.splPlan ? [...S.splPlan.steps, ...(o.splC ? o.splC.steps : [])] : [])]), prop: pr.ok, propWarns: [...(pr.warns || []), ...propWOf(E)], mods: modList(E.modGov),
      ...(o.job && o.job.spl && S.splPlan ? { spl: { how: (S.splPlan.lays[o.job.si] || {}).how || '', ref: S.splPlan.ref.spl, chk: o.splC ? o.splC.items : null } } : {}),
      det: det ? { inputs: Object.fromEntries(DET_KEYS.filter(k => det.Q[k] !== undefined).map(k => [k, clone(det.Q[k])])), rows: det.rows, notes: det.notes } : null };
  }

  /* runChunked(P, opt, onProgress, stopped): runs run() a step at a time with setTimeout between steps (the page stays responsive);
     resolves with run()'s result, or null when stopped() turned true. */
  function runChunked(P, opt, onProgress, stopped) {
    return new Promise((res, rej) => { const it = run(P, opt);
      const step = () => { if (stopped && stopped()) { res(null); return; } let s; try { s = it.next(); } catch (e) { rej(e); return; }
        if (s.done) { res(s.value); return; } if (onProgress) onProgress(s.value); setTimeout(step, 0); };
      setTimeout(step, 0); });
  }

  /* apply(P, cand): the project with the candidate written in (plates on every girder, girder count, b_eff, splices, gage lines), and the
     previous design kept for one-step undo: { project, undo } (undo: the parts of the project that Apply changes, to put back). */
  function apply(P, c) {
    const keep = clone(Object.fromEntries(APPLY_KEYS.map(k => [k, P[k]])));
    Object.keys(keep).forEach(k => { if (keep[k] === undefined) keep[k] = null; });   // absent before Apply: put back as absent (null → deleted on Undo)
    const Q = projectWith(P, c.L, c.det); if (c.grade) Q.materials = { ...(Q.materials || {}), steel: { ...((Q.materials || {}).steel || {}), ...c.grade } };   // ADGR
    Q.autodesign = { ...(P.autodesign || {}), undo: keep, applied: { at: new Date().toISOString(), nb: c.L.nb, D: c.L.D, w: c.cost.w } };
    const bn = beffResetNote(P, c.L);   // BEFF-3 (2026-11-26)
    return { project: Q, undo: keep, ...(bn ? { notes: [bn] } : {}) };
  }
  function undo(P) { const u = P.autodesign && P.autodesign.undo; if (!u) return null; const Q = clone(P); Object.assign(Q, clone(u)); Object.keys(u).forEach(k => { if (u[k] === null) delete Q[k]; }); delete Q.autodesign.undo; delete Q.autodesign.applied; return Q; }

  /* ---------- girder types (SB-2 PR 3, 2026-11-13; engineer decision SB-2 of 2026-11-12: Auto design sizes each type for its worst
     assigned line, every type in one run or the selected type) ----------
     typeScope(P): 'together' for a project saved before girder types (no girders[i].lines): run(P) exactly as before (one plate design on
     every plate girder, each on its design line); 'each' once a line is assigned (each type sized on its own lines).
     typeProject(P, t): the project Auto design runs for type t: type t replaced, in its place in girders[], by one plate girder per line
     of it (a copy of the type with that line, so its loads and LLDF are that line's; a type with no line: its design line), so that run()'s
     one layout for every plate girder is governed by the type's worst line; the other types kept in their places with their own plates
     (adFixed: not designed, not checked), because the bridge-wide models read every girder (engine/framing.js the cross-frame layout from
     every girder's plates, engine/crossframes.js the cross-frame depth of each bay from the shallower of its two girders, SBXF 2026-11-13; before, from girders[0]): each line of the run then computes exactly what
     the Summary computes for the type on that line (atLine; tests/engine/autodesign-types.test.mjs). The stiffener bays (by girder
     number) and splice plate entries (by girder index) renumbered with them, those of type t on each of its copies. With more than one
     type, the bridge-wide variables (TYPE_LOCK: girder count, overhang, field splices and their plates, stiffeners, studs, cross-frames,
     weld) are locked at their current values (the one detail design of the bridge), the details are not re-sized (run opt details: false)
     and the 1-gage-line splice variant is not tried (oneLine: false; splices.bolts.minLines is bridge-wide): typeOpt(P). The plates (D,
     t_w, flanges, transitions) are the type's own, with the user's locks and ranges on them as set. One type: every variable as set (the type is the bridge) except the girder count,
     locked (a new count changes the lines, which only the user assigns: SB-2, never silently).
     applyType(P, t, Qt, c): type t takes candidate c (of run(typeProject(P, t))). More than one type: its plates only (girders[t].segments).
     One type: apply(P, c) as before, with the candidate's details mapped back to the type (detBack). Returns the project parts to write
     back ({ girders } or apply's: autodesign with its undo, APPLY_KEYS). */
  const TYPE_LOCK = ['nb', 'oh', 'spl', 'splPl', 'tsSp', 'tsA_b', 'tsA_t', 'tsB_b', 'tsB_t', 'bsA_n', 'bsA_b', 'bsA_t', 'bsB_n', 'bsB_b', 'bsB_t', 'scP', 'scN', 'cf', 'weld'];
  const typeScope = P => (P.girders || []).some(g => Array.isArray(g.lines)) ? 'each' : 'together';
  const linesOf = (P, t) => { const M = MD(), L = M.typeLines(P, t); return L.length ? L : [M.designLine(P, P.girders[t])]; };
  /* lineVals(P, t, j) (SBLO, 2026-11-13): the fields line j overrides for type t (girders[t].lineOv), as its copy in the run reads them (the
     effective values the Summary works on that line through SBDModel.atLine); {} for a line without overrides (as before) */
  const lineVals = (P, t, j) => { const M = MD(), o = M && M.lineOv ? M.lineOv(P, t, j) : null; if (!o) return {}; const g = P.girders[t], out = {};
    M.LO_KEYS.forEach(k => { const v = M.effective(g, o, k); if (v !== undefined) out[k] = clone(v); }); return out; };
  function typeProject(P, t) {
    const Q = clone(P), G = P.girders, g = G[t], L = linesOf(P, t), at = [], out = [];   // at[k]: the new indices of old girder k
    G.forEach((q, k) => { if (k !== t) { at[k] = [out.length]; out.push({ ...clone(q), adFixed: true }); return; }
      at[k] = L.map((j, n) => out.push({ ...clone(g), id: n ? `${g.id}@${j + 1}` : g.id, label: L.length > 1 ? `${g.label || g.id} on G${j + 1}` : (g.label || g.id), line: j, lines: [j], adLines: L.slice(), ...lineVals(P, t, j) }) - 1); });   // SBXF2 (SB-18): adLines, the type's lines (its brace checks use the frames attached to any of them, as the Summary)
    Q.girders = out;
    const ly = Q.stiffeners && Q.stiffeners.layout; if (ly && Array.isArray(ly.bays)) ly.bays = ly.bays.flatMap(q => (at[+q.g - 1] || []).map(i => ({ ...clone(q), g: i + 1 })));   // by girder number
    const S = Q.splices; if (S && Array.isArray(S.plates)) S.plates = S.plates.flatMap(q => !q || q.g == null ? [q] : (at[+q.g] || []).map(i => ({ ...clone(q), g: i })));   // by girder index
    { const lk = G.length > 1 ? TYPE_LOCK.filter(id => id !== 'cf' || !diaOn(P)) : ['nb'], a = Q.autodesign = { ...(Q.autodesign || {}) }, V = { ...(a.vars || {}) };
      Object.keys(V).forEach(k => { if (lk.includes(k.split('#')[0])) delete V[k]; }); lk.forEach(id => { V[id] = { mode: 'lock' }; }); a.vars = V; }
    return Q;
  }
  /* ADTDIA (2026-12-10): with diaphragms (crossframes.dia.on = 'yes') a run of one girder type of several sizes the diaphragms too (the
     'cf' variable as the user set it, not locked; details 'cf': sizeDetails stops after the diaphragms), against every girder of the
     bridge (typeProject keeps the other types in place), so that a type whose new plates are deeper than the diaphragm allows
     (CFD / CFE depth, 6.7.4.2) gets one that fits; the picked diaphragm is carried to the next type's run (jointRun) and written by
     Apply (applyType, applyJoint). The other bridge-wide details stay locked as before. */
  const diaOn = P => ((((P || {}).crossframes || {}).dia) || {}).on === 'yes';
  const typeOpt = P => (P.girders || []).length > 1 ? { oneLine: false, details: diaOn(P) ? 'cf' : false } : {};
  const diaOf = c => (diaOn({ crossframes: c && c.det && c.det.inputs && c.det.inputs.crossframes }) ? clone(c.det.inputs.crossframes.dia) : null);
  /* detBack(det, t): the details of a candidate of typeProject(P, t) as the project stores them: the stiffener bays and splice plate
     entries of the first copy (line) back on type t (the copies are the same type) */
  function detBack(det, t) {
    if (!det || !det.inputs) return det; const I = clone(det.inputs), ly = I.stiffeners && I.stiffeners.layout, S = I.splices;
    if (ly && Array.isArray(ly.bays)) ly.bays = ly.bays.filter(q => +q.g === 1).map(q => ({ ...q, g: t + 1 }));
    if (S && Array.isArray(S.plates)) S.plates = S.plates.filter(q => !q || q.g == null || +q.g === 0).map(q => q && q.g != null ? { ...q, g: t } : q);
    return { ...det, inputs: I };
  }
  function applyType(P, t, Qt, c) {
    if ((P.girders || []).length > 1) { const G = clone(P.girders), dia = diaOn(P) ? diaOf(c) : null; G[t].segments = segmentsOf(c.L); return dia ? { girders: G, crossframes: { ...clone(P.crossframes), dia } } : { girders: G }; }   // ADTDIA: the type's diaphragm
    const Q = apply(P, { ...c, det: detBack(c.det, t) }).project;
    return Object.fromEntries(['autodesign', ...APPLY_KEYS].map(k => [k, Q[k]]));
  }
  /* ---------- joint run of several girder types (SBJD, 2026-11-13; engineer decisions SB-4 and SB-11 of 2026-11-13) ----------
     One common web depth D for every girder type (the D that works for every type's worst line; flanges, t_w and transitions per type), and
     the types sized together: their runs repeated with the common D until no type's plates change, then one Apply for all of them.
       Pass 0: each type's run (typeProject, typeOpt) as set (its own D). D_c = the deepest D of the types' best candidates (#1); a type with
         no passing candidate as set gives none (it is sized in pass 1 at D_c); no type with one: stopped with the reason.
       Pass k = 1 … maxIt: each type in turn run with D locked at D_c (lockD: its copies' web depth set to D_c and the D variable locked), the
         other types with their latest plates (the bridge-wide models read every type: cross-frame layout and depths, DC1 frame weights); its
         best candidate's plates replace the type's at once (Gauss–Seidel). A type with no passing candidate at D_c: D_c raised one depth
         increment (limits Dinc) and the pass started again (counted). Converged: a pass in which no type's plates changed, or after which
         every type's #1 passes the full check (evaluate, level full) with the other types' plates as they then are (verified).
       Not converged after maxIt passes, or no candidate at any D up to the depth limit: returned with converged false and the reason.
     jointRun(P, onProgress, stopped, o) → Promise of null (stopped) or { RT: [{ t, Q, R, n }] (the last pass, Q its run project, R its
     run, n its lines), G (girders[] with every type's best plates), Dc, D0 ([t] → pass-0 D), passes: [{ k, Dc, changed: [t] }], converged,
     note }. o.maxIt (default 4), o.runOpt (extra run() options, the engine tests), o.onPass(k, G, Dc) (after each pass; tests). Nothing of P is changed; applyJoint(P, J) writes J.G (the girders before kept for Undo). */
  const sameSegs = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /* lruRuns(n) (ADSP): a Map-like store (has, get, set) for liveLoad's exact runs that keeps the n most recently used moving-load runs (keys
     '{…}', the model's JSON); the small staticAnalysis / camber entries ('sa|', 'cam|') are kept */
  function lruRuns(n) {
    const M = new Map(), big = k => k.charAt(0) === '{' || k.startsWith('ss|'); let nb = 0;
    return { has: k => M.has(k), get: k => { if (!M.has(k)) return undefined; const v = M.get(k); M.delete(k); M.set(k, v); return v; },
      set(k, v) { if (M.has(k)) M.delete(k); else if (big(k)) nb++; M.set(k, v);
        if (nb > n) for (const q of M.keys()) { if (big(q) && q !== k) { M.delete(q); nb--; break; } }
        return this; } };
  }
  function lockD(Q, Dc) {
    Q.girders.forEach(g => { if (!adF(g)) g.segments.forEach(z => { z.D = Dc; }); });
    const a = Q.autodesign = { ...(Q.autodesign || {}) }; a.vars = { ...(a.vars || {}), D: { mode: 'lock' } };
    if (a.change && a.change.D !== '' && a.change.D != null) a.change = { ...a.change, D: Dc };   // Check one change: the change's D is the common D
    return Q;
  }
  async function jointRun(P, onProgress, stopped, o) {
    o = o || {}; const T = P.girders.map((_, t) => t), maxIt = o.maxIt > 0 ? o.maxIt : 4, S0 = settings(P), inc = S0.lim.Dinc > 0 ? S0.lim.Dinc : 1;
    const Lmax = Math.max(...P.spans.lengths.map(Number)), Dhi = S0.lim.Dmax != null ? S0.lim.Dmax : Lmax * 12 / 18;
    let G = clone(P.girders); const passes = [], prog = (k, i, p) => onProgress && onProgress({ ...p, pass: k, f: ((k + (i + (p.f || 0)) / T.length) / (maxIt + 1)), msg: `${k ? `Pass ${k} (common D = ${r4(Dc)} in)` : 'Pass 0 (each type as set)'}, type ${P.girders[T[i]].label || P.girders[T[i]].id} (${i + 1} of ${T.length}): ${p.msg || ''}` });
    // ADSP (2026-11-26, speed only): the exact runs (keyed by their whole input) shared by every pass and the check of the #1s; at most the 16 most
    // recently used moving-load runs kept (a run holds its stiffness matrix and influence lines; one evicted is worked again, the same result)
    let Dc = null, RT = null, CFX = clone(P.crossframes); const LLX = lruRuns(16);   // CFX (ADTDIA): the cross-frame inputs, with the latest type's diaphragm
    const pass = async k => { const out = [], changed = []; for (let i = 0; i < T.length; i++) { const t = T[i];
        const Qt = typeProject({ ...P, girders: G, crossframes: CFX }, t); if (k) lockD(Qt, Dc);
        const R = await runChunked(clone(Qt), { ...typeOpt(P), ...(o.runOpt || {}), llx: LLX }, p => prog(k, i, p), stopped); if (!R) return null;   // o.runOpt: run() options (tests)
        out.push({ t, Q: Qt, R, n: Qt.girders.filter(g => !adF(g)).length }); const c = R.cands[0]; if (!c) { if (k) return { out, miss: t }; continue; }   // pass 0: a type with no candidate as set gives no D of its own
        const sg = segmentsOf(c.L), dia = diaOn(P) ? diaOf(c) : null, dCh = !!dia && !sameSegs(dia, CFX.dia); if (!sameSegs(sg, G[t].segments) || dCh) changed.push(t); G = G.map((g, q) => q === t ? { ...g, segments: sg } : g); if (dCh) CFX = { ...CFX, dia }; }
      if (o.onPass) o.onPass(k, clone(G), Dc);   // tests: each pass's plates
      return { out, changed }; };
    let r = await pass(0); if (!r) return null; RT = r.out;
    const D0 = RT.map(q => q.R.cands[0] ? q.R.cands[0].L.D : null);
    if (D0.every(d => d == null)) return { RT, G, CF: CFX, Dc: null, D0, passes, converged: false, note: 'No girder type has a passing candidate with its own settings: no common web depth sought (see each type\'s candidates below).' };
    Dc = Math.max(...D0.filter(d => d != null)); passes.push({ k: 0, Dc: null, changed: r.changed });
    for (let k = 1; k <= maxIt; k++) {
      r = await pass(k); if (!r) return null; RT = r.out;
      if (r.miss != null) { passes.push({ k, Dc, miss: r.miss }); if (Dc + inc > Dhi + 1e-9) return { RT, G, CF: CFX, Dc, D0, passes, converged: false, note: `No passing candidate for the girder type ${P.girders[r.miss].label || P.girders[r.miss].id} at a common web depth up to ${r4(Dhi)} in.` };
        Dc = r4(Dc + inc); continue; }
      passes.push({ k, Dc, changed: r.changed });
      if (!r.changed.length) return { RT, G, CF: CFX, Dc, D0, passes, converged: true, note: '' };
      // plates changed in this pass: every type's #1 checked again (full check, no sizing) with the other types' plates as they now are; all
      // pass: the set is consistent and the run ends (the remaining changes are the search's own refinements from a new starting point)
      const bad = []; for (const t of T) { if (stopped && stopped()) return null; await new Promise(ok => setTimeout(ok, 0)); const E = evaluate(typeProject({ ...P, girders: G, crossframes: CFX }, t), { level: 'full', ctx: { llx: LLX } }); if (!E.pass) bad.push(t); }
      passes[passes.length - 1].verified = !bad.length; passes[passes.length - 1].bad = bad;
      if (!bad.length) return { RT, G, CF: CFX, Dc, D0, passes, converged: true, verified: true, note: '' };
    }
    return { RT, G, CF: CFX, Dc, D0, passes, converged: false, note: `Not converged: the plates of ${passes[passes.length - 1].changed ? passes[passes.length - 1].changed.map(t => P.girders[t].label || P.girders[t].id).join(', ') : 'a type'} still changed in pass ${maxIt} (the last allowed). Check the Summary after Apply.` };
  }
  /* applyJoint(P, J): the girders of the joint run (every type's best plates, J.G) for P, and the girders before for Undo: { girders, undo } */
  function applyJoint(P, J) { const keep = clone(P.girders), girders = P.girders.map((g, t) => ({ ...clone(g), segments: clone(J.G[t].segments) }));
    if (diaOn(P) && J.CF && J.CF.dia && !sameSegs(J.CF.dia, P.crossframes.dia)) return { girders, crossframes: { ...clone(P.crossframes), dia: clone(J.CF.dia) }, undo: { girders: keep, crossframes: clone(P.crossframes) } };   // ADTDIA: the diaphragm of the joint run
    return { girders, undo: { girders: keep } }; }
  window.SBDAutoDesign = { beffResetNote, depthGuide, depthFlag, TYPE_LOCK, typeScope, typeProject, typeOpt, detBack, applyType, lockD, jointRun, applyJoint, relayout, splPlan, splCheck, framesOf, DEF, STEEL, VARS, DET_KEYS, APPLY_KEYS, ohLimit, ohCands, pickOh, varsOf, sizeDetails, gradeCombos, gPrice, gMult, stfW, priceList: priceOf, plateW, GR_KEYS, run1, lockText, settings, layoutOf, segmentsOf, projectWith, lineWeight, transitions, costOf, candSteps, costNow, proportions, boltFitWidth, payloadOf, evaluate, sizeFlanges, design, trim, run, runChunked, apply, undo, depthList, nbList };
})();
