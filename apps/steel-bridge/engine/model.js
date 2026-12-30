/* apps/steel-bridge/engine/model.js — the Steel Bridge Design project data model, schema v1 (window.SBDModel).
   Classic script, no DOM: save/load take the storage object (window.localStorage on the page, a stand-in in tests).
   Created 2026-10-29 (docs/REBUILD_PLAN.md §5, "Project files: one versioned format").

   Saved-data rules (CLAUDE.md §5): every key this app writes starts with 'sbd2.' (KEYS below); no key of another tool
   or of the old Steel Bridge Design is read or written. A stored project that cannot be read is never overwritten:
   load() copies it to a backup key first. A later schema version adds a step to MIGRATIONS (v -> v+1) and keeps the
   old reader; nothing is discarded.

   Units: span lengths and stations ft; plates, deck and b_eff in; areas in^2; strengths ksi; unit weight kcf.

   Project (schema 'sbd2.project', version 1):
   {
     schema: 'sbd2.project', version: 1,
     project:   { name, number, owner, designer, checker, date, notes },      text
     spans:     { lengths: [ft, …], continuity: 'continuous' | 'simple' },
     materials: { steel: { top, bot, web } (grade keys of GRADES), Es (ksi),
                  -- added 2026-12-02 (UWS, engineer request 2026-12-02; optional: absent = 'no', every project saved before: results unchanged) --
                  wsUncoated: 'auto' | 'yes' | 'no' (uncoated weathering steel, owner rule ws.sac, RIDOT BDM 6.2.1 / 6.4.2: the sacrificial
                  thickness taken off the plates in every check; wsOf below). 'auto' (new projects): on when the owner has the rule and any
                  girder grade is a weathering grade (50W, HPS50W, HPS70W). Nothing is rewritten on load.
                  concrete: { fc (ksi), wc (kcf), K1, nRule: 'exact' | 'round' }, rebar: { Fyr (ksi) } },
     deck:      { composite: true | false, ts (structural slab), tdeck (total), haunch (top of steel to bottom of slab),
                  tOH (optional, in: the thickened overhang's total thickness, deck edge to the exterior girder's top flange tip; absent: none; DKOH 2026-12-16),
                  rebar: { top: { A (in^2 per girder, within b_eff), c (centroid below top of slab) },
                           bot: { A, c (centroid above bottom of slab) } },
                  rebarInPositiveMp: false (App. D6.1: count the deck rebar in the positive plastic moment) },
     -- changed 2026-12-01 (SBLB, engineer decision: ONE input for the deck's longitudinal bars) --
     The longitudinal deck bars are deckDesign.barLongTop / sLongTop / barLongBot / sLongBot (area of one bar in^2, spacing in; the pickers of
     the Cross-section tab's Deck card) and nothing else: A_r = A_b b_eff / s on each girder line's own b_eff, the centroid from t_s, the clear
     cover and the bar diameters (deckRebar / rebarAt below). deck.rebar is no longer an input; a new project keeps the former template's
     areas there with deck.longBars = true (not used by this app; an older copy of the app reads them, so it still opens the file). A project saved
     before keeps it: a layer whose bars are not entered uses its saved per-girder area and centroid exactly ('as saved (legacy)', flagged),
     until bars are picked on the card (deck.longBars = true, written then: the saved areas are not used any more; never deleted).
     girders:   [ { id, label, position: 'interior' | 'exterior', beff (in),   (position: since SBPOS, 2026-12-29, only for a type with no line, see isExtGirder)
                    segments: [ { x0, x1 (ft from the left end), D, tw, topB, topT, botB, botT (in) } ] } ],
     -- added 2026-11-23 (ROLL, rolled-beam girders), optional: absent = a plate segment, exactly as before --
     girders[i].segments[k].shape: the AISC W-shape designation of a rolled segment (e.g. 'W36X135', a name of shared/aisc-w.js). The
                  plate fields of the segment then hold the shape's equivalent three plates (b_f × t_f flanges, web D = d − 2 t_f, t_w;
                  since 2026-11-24 t_f reduced for 23 shapes so the plates are not stiffer than the table, ROLL-CAP), written when the
                  shape is picked, and every check reads them as before (engine/rolled.js). A name that is not in the list, or plates
                  that differ from the shape's: the stored plates are used as a plate girder, with a warning; nothing is rewritten on
                  load, except the uncapped plates of the first release of one of those 23 shapes, which SBDRolled.migrate (importJSON
                  notes) replaces with the capped plates (the shape name kept).
     -- added 2026-10-29 (loads PR), optional: a version 1 project without them reads as defaultXs() and owner AASHTO --
     materials.concrete.wcE: unit weight for E_c only (kcf; blank = w_c; CTDOT BRSDM V2 5.4.2.4),
     ownerRules: { owner: 'AASHTO' | 'RIDOT' | 'MassDOT' | 'CTDOT', eta: { D: 'yes'|'no', R: 'auto'|'yes'|'no', I: 'yes'|'no', eD, eR, eI } },
     xs:        { nb (girders in the cross-section), bays: [ft, nb − 1], ohL, ohR (overhang, girder ℄ to deck edge, ft),
                  skews: [deg, one per support line], edges: { L, R: { type: 'barrier' | 'curb', bw (ft), bwt (klf), cw, ch (in), rw (klf),
                  rp, rf (ft; rf null = rp), face (ft; null = derived);
                  optional (BARG, 2026-11-24; absent = entered): bMode 'entered' | 'geom', bShape 'rect' | 'slope' | 'poly', bDims { b, h, bt } (in), bPts [[x, y]] (in), bGam (kcf; null = 0.150);
                  optional (SBRAIL, 2026-12-09; only with bMode 'preset'): bPreset (a shared/railings.js id, e.g. 'MD-CF-MTL5'), bRailW (klf; the
                  CP-MTL3 metal top rail, required there), bPil (true = CT-MTL2 pilasters), bPilSp (ft; null = 21) } }, sidewalks: { L, R: { w (ft), t (in), fence (klf), fenceX (ft),
                  mount (optional, RCURB 2026-11-25: 'auto' | 'yes' | 'no', mountable by vehicles; absent or 'auto' = thinner than 12 in, as before) }, ped (psf),
                  curbW, curbH (optional, OGW 2026-11-30: the sidewalk curb width of the owner sidewalk width warnings and the approach curb
                  height of the CTDOT curb advisory, in; absent or null = 6 in) },
                  ctState (optional, OGW 2026-11-30: 'yes' | 'no', CTDOT State-maintained highway with 2 or more lanes; absent = yes),
                  median: { w (ft), t (in), joint }, wcA (appurtenance concrete, kcf; null = w_c), ws: { mode: 'psf' | 'thk', psf, thk (in), gam (kcf) },
                  overlays: [ { name, mode, psf, thk, gam } ], sip (psf), allow (steel detail allowance, %),
                  extra: [ { name, cat: 'DC1'|'DC2'|'DW'|'PL'|'UT'|'UF', x (ft), plf (klf), dist: 'auto'|'pilecap'|'equal'|'two' } ],
                  overrides: { loadId: { x, plf, dist } }, beamClass: { index: class }, dlMethod: 'massdot' | 'aashto' | 'ridot',
                  -- added 2026-11-09 (EQSP), optional: absent = 'individual' (the per-bay spacings as entered; every project before) --
                  spMode: 'individual' | 'equal' (girder spacing input mode), Wcc (ft; 'equal' only: exterior girder spacing, ℄ to ℄ of the two
                  exterior girders). In 'equal' the page writes S = Wcc / (nb − 1) into every bays entry (equalSpacing below); everything
                  computed reads xs.bays as before, so Wcc and spMode change no result by themselves,
                  lldf: { gap (ft), kg: 'max' | 'avg' | 'simple', skewV: 'all' | 'ext', extMin: true | false (kept as saved, not read since SBXMIN 2026-12-30),
                          skewVx: 'whole' | 'taper' (added 2026-11-23, N3, optional: the extent of the shear skew correction along the girder,
                          4.6.2.2.3c; 'whole' or absent: over the whole span, as before; 'taper': full at each support, linearly to 1.0 at mid-span) } },
     -- added 2026-10-29 (shear and stiffeners PR), optional: a version 1 project without it reads as defaultStiffeners() --
     stiffeners: { layout: { web: 'stiffened' | 'unstiffened', mode: 'uniform' | 'bays', doRatio (uniform d_o/D),
                             bays: [ { g (girder number, 1-based), a, b (ft, the bay between bearings / cross-frames), n (intermediate
                                     stiffeners in the bay), e0, e1 (in, optional: an end stiffener at that distance from a / b) } ],
                             frames: { Lb (ft): intermediate cross-frames evenly in each span at most L_b apart, until the framing
                                       module exists; at: [ft, …] (optional: the stations themselves, every girder) } },
                   transverse: { gS (grade), Fexx (ksi), types: { A (intermediate stiffener), B (connection plate):
                                 { name, role: 'int' | 'cp', sides: '1' | '2', bt, tp, w (weld to web), gap (weld cutoff), wf (weld to
                                 flanges), c (clip), Fcp (kip, connection plate force) } } },
                   bearing: { gS, Fexx, ed (in, bearing ℄ to the girder end at the abutments), types: { A (abutments), B (piers):
                              { name, np (pairs), bt, tp, c, sp (pair spacing), w, conn: 'milled' | 'cjp' | 'fillet' } } } },
     -- added 2026-10-29 (fatigue and studs PR), optional: a version 1 project without them reads as defaultFatigue() / defaultStuds() --
     fatigue:   { limit: 'auto' | 'I' | 'II', ADTT (one direction, trucks/day), p (lane fraction), life (years), gam: { fI, fII },
                  catT, catB (detail category of the top / bottom flange for GS17: 'A' … "E'"), negSec: 'cracked' | 'uncracked',
                  dist: { cp: 'yes' | 'no' | 'na', lat: 'yes' | 'no', latLoc: 'flange' | 'web', latStiff: 'yes' | 'no', latDist (in), latBf (in), skew: 'yes' | 'no' },
                  ev (added 2026-11-10, optional; absent = no evaluation, as before): { on, yearOpen, yearEval, ADTT (present ADTT_SL), ADTT0, g (%), ADTTall,
                      nL, Rp, wim, Rs, ADTTlim, target, level, rrE1, rrE2, rrMean } — the MBE 4th Ed. remaining fatigue life (engine/fatigue.js EV_DEF) },
     studs:     { d (in: 0.75, 0.875, 1), h (in), st (transverse spacing, in), Fu (ksi), Qn10 (kip; 0 = Eq. 6.10.10.4.3-1), gamFat (γ Fatigue I; not used since 2026-11-01, SCGAM: the studs take fatigue.gam.fI; kept),
                  skew: 'auto' | 'yes' | 'no' (F_fat = F_rc/w on skewed > 20° or curved bridges; auto: from the support skews), Frc (kip), wv (in),
                  splX ('82, 145': field splice stations, ft), splL (top splice plate length, ft), splC (clearance at each plate end, in),
                  beffMode: 'girder' (each girder its own, AASHTO 6.10.10; the default from 2026-10-29, SB2-F1) | 'bridge' (GirderDetail: one b_eff
                            for every girder, the largest-fatigue-shear girder's; kept for parity; a stored project keeps its value),
                  zones: [ { x1, x2 (ft), nr (studs per row), p (pitch, in) } ] (empty: the hand-off file's zones) },
     -- added 2026-10-29 (framing and cross-frames PR), optional: a version 1 project without them has no framing (the evenly spaced brace
        points of before) and reads the cross-frames as defaultCrossframes() --
     framing:   { spacing (s, ft), spPier (s_p near interior supports, ft; '' = none), pierLen (ft; '' = 0.25 L), orient: 'auto' | 'parallel' | 'normal',
                  arrange: 'contiguous' | 'staggered' | 'stepped', supClear (ft), stagMin (ft), spliceClear (ft), tol (ft), splices: [ft] (field splices),
                  flSkI, flSkE (ksi), flSkG (skew f_ℓ, C6.10.1) } (engine/framing.js)
     crossframes: { type: 'X' | 'Kb' | 'Kt', h (in; '' = from D), dMinXF (in), gA, gG, primary: 'auto' | 'yes' | 'no', dia: { on, shape, d, bf, tf, tw, gr, nb, pitch,
                  ecc, end, Rj, aj, eShape, eNb }, wind: { V, Kz, G, Cd }, mem: { top, bot, diag: { sec, b1, b2, t } }, conn: { d, gr, thr, n, s, e, tg },
                  user: { StrI, Con, Fat: { top, bot, diag } (kip) }, userMode: { StrI, Con: 'add' | 'replace' } (added 2026-11-01, optional: absent = 'add'), fatCat, sb: { on, full: 'auto' | 'yes' | 'no', Mu (kip-ft; '' = from the analysis), Cb,
                  bs, tsp }, weight: { mode: 'auto' | 'ovr' | 'off', allow (%), Wi, We (kip per frame) } } (engine/crossframes.js)
                  -- added 2026-12-29 (SBJACK, optional) --
     jacking: { m: 'none' | 'girder' | 'dia', x (in), traf: 'no', Rj (kip), hc (in), N (in), st: { np, bt, tp, c, sp, w, conn } } (engine/jacking.js: absent
                  = the default method; crossframes.dia.end, .Rj and .aj keep their meaning)
                  -- added 2026-11-13 (SB-24, engineer decision SB-24; optional: absent = dia.shape in every bay, as before) --
                  crossframes.dia.grp: { '<bays of a bay depth group, 0-based, comma-separated, e.g. "0,4">': shape } (girder types whose bays
                  form two or more depth groups: the diaphragm shape of each group; a group without an entry, or an entry that is not a shape
                  of the lists, takes dia.shape; an entry of a grouping that no longer exists is kept in the file, unused; engine/crossframes.js grpShape)
                  -- added 2026-11-13 (SB-25, engineer decision SB-25; optional: absent = 2 in) --
                  crossframes.dia.clr: the clearance c (in, total) of the diaphragm fit check CFD (d ≤ D_0 − c, D_0 the web depth of the
                  shallower girder of the bay at the first support) and of CF10's per-group fit rule; absent, blank (null, NaN) or not a number
                  ≥ 0: 2 in (1 in top and bottom for clips / welds; engine/crossframes.js diaClr). Nothing is rewritten on load.
                  -- added 2026-11-19 (SB2L, engineer request 2026-11-19; optional: absent = one bolt line, as before) --
                  crossframes.dia.nl: vertical bolt lines per diaphragm end, 1 or 2 (string '1' / '2' from the input, or a number;
                  absent or anything else: 1); crossframes.dia.g: the spacing between the two lines (in; absent, blank or not a number
                  > 0: 3 in); crossframes.dia.eNl: the end (bearing-line) diaphragms' lines, 1 or 2 (absent or blank: dia.nl). dia.nb is
                  the bolts in each line; dia.ecc is from the girder web centerline to the first line (engine/crossframes.js cfDiaNl,
                  cfDiaG, cfDiaEnd). Nothing is rewritten on load.
                  -- added 2026-11-19 (SBCOPE, engineer request 2026-11-19; optional: absent = no cope, as before) --
                  crossframes.dia.cope: 'yes' | 'no' (coped diaphragm ends; absent: 'no'); crossframes.dia.eCope: the end diaphragms
                  ('yes' | 'no'; absent or blank: dia.cope); crossframes.dia.cT, cB (top / bottom cope depth, in), cL (cope length from the
                  diaphragm end, in), cR (corner radius, in): blank or absent = auto (engine/crossframes.js diaCope; cR 1/2 in).
     -- added 2026-10-29 (analysis PR), optional, read by engine/analysis.js (absent = its defaults) --
     analysis:  { im, imf (%), crack: 'none' | '15' | 'dl', deflLimit (L/…), seq: 'on' | 'off', seqMod: 'n' | '3n', seqCustom (text),
                  steelAllowPct (%; used when xs.allow is not available), haunchInStiffness (true | false; absent = the owner rule) }
                  deflSidewalk: 'auto' | 'yes' | 'no' (added 2026-11-01, C-32: sidewalk or pedestrians for the owner LL deflection limits, OWN19;
                  absent or 'auto' = the cross-section's sidewalks)
                  -- added 2026-11-09 (CLC, construction live load calculated), optional --
                  clCalc: true | false (calculate the construction live load w_CL = q_CL × b_trib; new projects: true; absent, every project
                  saved before: false, as before), qCL (psf; blank: the owner's, CTDOT 50, else 20), fm: { P (kip, each of the pair of
                  finishing-machine loads), e (ft, each load from its deck edge) } (absent or P blank: no finishing machine)
     girders[i].clOverride (added 2026-11-09, optional, true | false): use girders[i].loadsManual.CL in place of the calculated construction
                  live load; absent: on when loadsManual.CL is entered (as before)
     girders[i].line: the cross-section girder (0-based, of xs.nb) whose loads and factors this plate girder takes
                  (absent: the first exterior girder for position 'exterior', else the first interior girder)
     -- added 2026-11-12 (SB-2, girder types; engineer decision 2026-11-12), optional: absent = the girder sits on its one line (line
        above, or the automatic line), exactly as before. Each girders[i] is a GIRDER TYPE: one plate girder design (its segments, b_eff,
        position, label) assigned to one or more cross-section girder lines. --
     girders[i].lines: [j, …] (0-based lines of xs.nb, each line in at most one type): the lines this type is checked on. Written only by an
                  assignment the user makes (typeLines / setLines below); girders[i].line stays the type's design line (the line the
                  output tabs work, as before) and is always one of lines when lines is not empty. Absent: [the line of line / automatic].
     girders[i].loadsManual: { DC1wet, DC2, DW, CL, UT, UF (klf), xf: [{ x (ft), P (kip) }] } and girders[i].dfManual: { gM, gMpier,
                  gV, fatM, fatV, gDef }: entered values, used where the loads module gives none (CL and xf: the module has none yet)
     girders[i].loadsOverride, girders[i].dfOverride (added 2026-11-09, analysis inputs moved to the Loads tab; optional, true | false): the
                  "Override calculated value" boxes of the dead loads and the distribution factors. On: an entered value replaces the calculated
                  one (a blank field keeps it); off: the entered values are not used. Absent: on exactly when the loads module gives none and
                  a value is entered (as before). The cross-frame point loads (xf) and the construction live load (CL) do not take these.
     girders[i].dfPull (added 2026-11-01, B2 hand-offs; optional): { use, spans: [{ gM, gV, fatM, fatV }], piers: [{ gM }], source: { producer,
                  producerFile, producedAt, project, adoptedAt, line, girder, basis, basisLbl, fields } }: the factors pulled from LL & DL Distribution
                  (bridgeSuite.v1.lldf, ui/handoffs.js), laid over this girder's factors field by field (engine/analysis.js dfOf); absent: unchanged
     girders[i].beffOv (added 2026-11-25, BEFF; engineer's choice "Calculated, optional override"; optional, true | false): false: the
                  b_eff of the type on each of its lines is that line's tributary width, tribBeff(xs, j) (AASHTO LRFD 10th Ed. Art. 4.6.2.6.1),
                  so each line has its own; girders[i].beff is kept in the file, not used. true ("Override b_eff" ticked): girders[i].beff on
                  every line of the type (the rule of every project saved before). Absent (a project saved before this field): migrateBeff on
                  load writes false when girders[i].beff is within 0.5 in of the tributary width of every line of the type, else true (with a
                  one-time notice); an in-memory project without it reads the same rule (beffOvOf). girders[i].beff is never deleted or
                  rewritten by it, so an older copy of the app still reads the file (it uses girders[i].beff on every line, as before).
     girders[i].lineOv (added 2026-11-13, SBLO; engineer decisions SB-7, SB-9, SB-10; optional): the values entered for one line of the type
                  only, { '<line j>': { loadsManual, dfManual, loadsOverride, dfOverride, clOverride, dfPull, custom: { <module>: { mode, rows, sup } } } },
                  each over the type's own (a blank / absent value: the type's); absent: the type's values on every line, as before. See lineOv below.
     -- added 2026-10-29 (constructibility PR), optional, read by engine/constructibility.js (absent = GirderDetail's Deck overhang defaults) --
     constr:    { oh: { a, hb (in, bracket projections), wOH, tOH (in), wc (kcf), qForm (ksf), wScreed, wRail, wWalk (klf), qCL (ksf), bCL (in),
                  Pfm (kip per bracket), Rh, Cb, gam: { dc, cl } (not used since 2026-11-01, ETAC: the deck placement factors × η; kept) } }: the overhang
                  bracket loads on an exterior girder (OH1–OH5)
                constr.oh.tor (added 2026-12-29, SBOHB, optional): 'brace' = the brackets' torsion on the exterior girder is resisted by the cross-frames
                  or diaphragms; absent = by temporary ties and struts of the contractor's design (engine/constructibility.js torCarry, ohTorsion)
                constr.flC (ksi, added 2026-10-30, report wiring PR; optional): f_ℓ during deck placement, first order (GS14, GS15),
                  entered on the Constructibility tab; absent, blank or 0: the skew value of C6.10.1 (engine/framing.js design; paths PR
                  2026-10-30, SB2-W1; before: 0)
     -- added 2026-10-29 (field splices PR), optional, read by engine/splices.js (absent = defaultSplices()); the stations are framing.splices --
     splices:   { code: '10' | '8' (AASHTO LRFD edition of the design forces),
                  bolts: { d: '0.875' | '1' | '1.125', gr: 'A325' | 'A490', thr: 'excl' | 'incl', cls: 'A' | 'B', prep: 'drilled' | 'punched',
                           edge: 'cut' | 'sh', gap (in), long: 'flange' | 'both', eccS, eccV: 'incl' | 'excl', minLines, c1 (in; '' = table),
                           stitch: 'req' | 'adv' },
                  gam: { dcMax, dcMin, dwMax, dwMin, llS, llSv, fat, dc1C, clC } (not used since 2026-11-01: the project's factors, SBDSplices.projGam; kept), clr: { cw, cv (in) }, prs: 'yes' | 'no', gP (plate grade; '' = flange),
                  auto: true | false (auto-design the plates and bolts of each splice), plates: [ { x, g (girder index; absent = every girder),
                  top, bot: { nl, g, g0, nr, s, ef, ep, bo, to, inner, bi, ti }, web: { h, t, nr, sv, nc, sh, ew, ewp } } ] (entered plates) }
     -- added 2026-10-30 (Auto design PR), optional, read by engine/autodesign.js (absent = its DEF) --
     autodesign: { mode: 'new' | 'refine' | 'check', objective: 'weight' | 'depth' | 'cost', topN, cost: { steel ($/lb), trans, splice, stiff ($ each) },
                  limits: { Dmin, Dmax, Dinc, twInc, tfInc, bfInc, twMin, tfMin, bfMin, tfMax, thkRatio, areaRatio, maxTrans, minSeg, lbRatio, topConst, maxDb,
                  depthRule, sLo, sHi } ('' = the owner's or Preliminary sizing's default), nbList (text; not read since 2026-11-02: the girder
                  count variable vars.nb alone decides; a list is moved to vars.nb on load by migrateNbList below), change: { nb, D },
                  undo: { girders, xs, framing, splices } (the design before the last Apply; one-step undo), applied: { at, nb, D, w },
                  -- added 2026-10-31 (Auto design PR 2), optional: absent = each variable's default (engine/autodesign.js VARS) --
                  vars: { <id> | <id>#<field piece, 1-based>: { mode: 'auto' | 'lock' | 'range', min, max, step } } (the design variables: nb, D, tw, bt, tt,
                  bb, tb, trans, spl, splPl, tsSp, tsA_b, tsA_t, tsB_b, tsB_t, bsA_n, bsA_b, bsA_t, bsB_n, bsB_b, bsB_t, scP, scN, cf, weld);
                  undo also keeps stiffeners, crossframes, studs, welds (null: absent before the Apply),
                  -- added 2026-11-01, optional: absent = 2.5 ft --
                  ohMin (ft, the minimum overhang Auto and Range may choose; ohSym: 'sym' | 'asym'),
                  -- added 2026-11-02 (field splice locations as a variable), optional: absent = Lock and the defaults of engine/splplace.js rules() --
                  vars.spl / vars['spl#<span, 1-based>']: { mode, min, max (splices in the span), win (text, station windows 'a-b, c-d', ft; vars.spl only) },
                  splRules: { shipLen (ft), shipWt (kip), minLen, minSup, minXf, minTr (ft) } ('' = the owner's rule or the stated default) }
     -- added 2026-10-29 (load rating PR), optional: a version 1 project without it reads as defaultRating() --
     rating:    { phiC (condition factor, MBE Table 6A.4.2.3-1), phiS (system factor, MBE Table 6A.4.2.4-1) }
                  -- added 2026-11-23 (legal and permit rating), optional, written only when a vehicle input is changed on the Rating tab; absent = no
                  vehicles, the HL-93 rating as before --
                  veh: { on: [keys of shared/vehicles.js presets ticked], imL, imP (IM percent of legal / permit loads; '' = 33, or the preset's for the
                         permit vehicle), evG ('legal' | 'fhwa': γ_LL of the emergency vehicles), permit: { key ('' none | preset key | 'custom'),
                         type ('routine' | 'multi' | 'trip-mixed' | 'trip-escort'), gam ('' = MBE Table 6A.4.5.4.2a-1), axles (text "P@s, …", kip @ ft), name } }
     -- added 2026-10-30 (legacy import PR), optional, written only by an import of an old project (engine/legacy.js) --
     legacy:    { importedAt, source, parts: ['gd' | 'pl' | 'st'], unmapped: { gd, pl, st: every field of the old file not mapped, at its
                  own path }, summary: { source, parts, unmapped: [{ part, label, field, what }], notes } }
     -- added 2026-10-30 (welds PR), optional: a version 1 project without it reads as defaultWelds() --
     welds:     { Fexx (ksi), w (flange-to-web fillet weld size, in; '' = the minimum of Table 6.13.3.4-1 at each location),
                  gam: { dc, dw, ll (Strength I), fat (Fatigue I) } (kept, unused since 2026-11-01: the Welds tab uses the project's load
                  factors, ui/welds.js projGam), ground: 'yes' | 'no' (shop transition butt welds ground flush) }
     -- added 2026-10-30 (paths PR, SB2-W1), optional: absent = no f_ℓ entered --
     flexure:   { fl (ksi): first-order f_ℓ of the girder design (Flexure and Rating, Strength I and Service II), entered on the Flexure
                  tab; absent, blank or 0: the skew value of C6.10.1 (engine/framing.js design) }
     -- added 2026-11-01 (custom demands PR), optional: absent = no custom demands, each tab's default demand source (as before) --
     custom:    { <module: 'flex' | 'shear'>: { <girder id>: { mode: 'unf' | 'fac' (factored; Flexure only), rows: [ { x (ft), <column>: number } ]
                  (the columns of ui/demands.js SPECS: hand-off station fields, e.g. M_DC1, M_LLpos (kip-ft), V_DC1 (kip); a blank cell is absent),
                  sup: [ { DC1, DC2, DW, LL, PL, UT, UF (kip) } ] (Shear: the support reactions, one per support) } } }: entered on the tab
     demandSrc: { <module>: 'analysis' | 'example' | 'project' | 'custom' }: the demand source chosen on the tab (a hand-off file is not saved)
     -- added 2026-11-19 (LGA, MIDAS .lga import), optional, written only by an import of a MIDAS Line Girder Analysis file (engine/lga.js) --
     midasLga:  { importedAt, fileName, appVersion, saved, keep: the file's project object without midas_url (the MIDAS inputs the app does
                  not model, written back by the .lga export) }; not read by any calculation
     -- added 2026-11-23 (SHO, hand-off stale banner), optional, written only by a Send / "Use shared project info" click (ui/handoffs.js) --
     handoffs:  { sent: { superGeometry | superReactions | projectMeta: { sig, at } }, loaded: { projectMeta: { sig, at } } }: what this
                  project last sent / loaded (engine/hostale.js); not read by any calculation. On the open project it is a hidden
                  (non-enumerable) property: hideRec (importJSON) hides it, exportJSON writes it back as the last field of the file,
                  carryRec copies it to another project object (Undo / Redo, the saved-state text). A project without it is unchanged.
     -- added 2026-12-09 (DKG, the deck geometry from Bridge Geometry), optional, written only by "Pull from Bridge Geometry" (ui/handoffs.js) --
     deckGeo:   { use, source: { producer, producerFile, producedAt, project, via, adoptedAt }, coords, surface, supports: [{ name, sta, skew }],
                  depths, notes, spans: [{ from, to, girders: [w, ft], edges, cols: [w], crown, gi, n, L, pts: [[x, y, z], (n + 1) × cols], seats }] }:
                  Bridge Geometry's top of deck per span (HANDOFF.md §4.18; engine/deckgeo.js); read only by the 3D view's Export to Revit
                  (engine/revitexport.js placement), never by a calculation. Absent: the export is placed flat.
     -- added 2026-12-02 (SFIL, section fills), optional, drawing only (no result reads it); written only when not the default --
     drawings: { fill: 'off' | 'color' | 'hatch' | 'both' }: the section fills of the drawings (engine/drawings.js fills; Settings › Detailing
                  standards › Drawings); absent (or the object absent) = 'color', the engineer's default for new and existing projects
   } */
(function () {
  'use strict';
  const SCHEMA = 'sbd2.project', VERSION = 1;
  const KEYS = { current: 'sbd2.project.current', backup: 'sbd2.project.unreadable.', ui: 'sbd2.ui',   // backup + ISO time; ui: the page's tab choices
    libIndex: 'sbd2.lib.index', libItem: 'sbd2.lib.p.', libCur: 'sbd2.lib.current' };   // saved-project list (engine/library.js), added 2026-11-01
  // steel grades: F_y, F_u (ksi), as GirderDetail's GD_GR (ASTM A709)
  /* G70 (2026-12-16, engineer request): '70', a non-weathering 70 ksi grade (F_y 70, F_u 85 ksi, the values of HPS70W). ASTM A709 has no plain
     Grade 70 plate (HPS 70W is its 70 ksi plate, painted where coated); the app takes it as entered. Integer keys list first: 36, 50, 70, 50W, … */
  const GRADES = { '36': { Fy: 36, Fu: 58 }, '50': { Fy: 50, Fu: 65 }, '50W': { Fy: 50, Fu: 70 }, 'HPS50W': { Fy: 50, Fu: 70 }, 'HPS70W': { Fy: 70, Fu: 85 }, '70': { Fy: 70, Fu: 85 } };

  /* ---------- web yield strength used in the calculations (HYB-1, engineer decision 2026-12-08) ----------
     AASHTO LRFD 10th Ed. Art. 6.10.1.3 (hybrid sections; paraphrased): where the web is of a higher-strength steel than a flange, the web
     yield strength used in the calculations is not to exceed 120 percent of the yield strength of the lower-strength flange.
     webFy(Fyt, Fyb, Fyw) -> { Fyw (used: min(F_yw, 1.20 F_yf,min)), FywIn (as specified), Fyt, Fyb, FyfMin, cap (1.20 F_yf,min), capped }.
     Every strength, service, fatigue and constructibility calculation that reads the web F_y uses .Fyw; the Art. 6.10.1.3 minimum-web
     requirement (engine/sections.js webMin), the App. A6 condition "F_yw ≤ 70 ksi" and the grade shown in drawings and exports use the
     grade as specified. A web not stronger than both flanges' minimum by more than 20 % (every homogeneous section): .Fyw === F_yw
     exactly (Math.min of F_yw and a larger number), so its results are unchanged bit for bit.
     webFyOf(P): the same for the project's grades (P.materials.steel), with the grade keys gt, gb, gw; null when a grade is unknown.
     fywMat(P, mat): mat (a { Fyt, Fyb, Fyw, … } object built from the project's grades) with Fyw the value used and, only where the cap
     applies, mat.fyw = the webFy object (the modules then add the worked step of the cap, engine/sections.js fywSteps); a section whose cap
     does not apply gets the same keys and values as before. */
  const FYW_CAP = 1.20;
  function webFy(Fyt, Fyb, Fyw) {
    const FyfMin = Math.min(Fyt, Fyb), cap = FYW_CAP * FyfMin, used = Math.min(Fyw, cap);
    return { Fyw: used, FywIn: Fyw, Fyt, Fyb, FyfMin, cap, capped: Fyw > cap + 1e-9 };
  }
  function webFyOf(P) {
    const st = ((P && P.materials) || {}).steel || {}, g = k => GRADES[st[k]];
    if (!g('top') || !g('bot') || !g('web')) return null;
    return { ...webFy(g('top').Fy, g('bot').Fy, g('web').Fy), gt: st.top, gb: st.bot, gw: st.web };
  }
  function fywMat(P, mat) {
    const w = webFyOf(P); if (!w || !w.capped) return mat;
    return { ...mat, Fyw: w.Fyw, fyw: w };
  }
  /* capMat(mat, fw): the same for a mat object of a hand-off payload (engine fromPayload paths: F_yt = F_yb = the payload's F_yf, F_yw):
     fw, when given (the caller's SBDModel.webFyOf(P) for this project's own analysis payload), else webFy(mat.Fyt, mat.Fyb, mat.Fyw).
     Returns mat itself where the cap does not apply. */
  function capMat(mat, fw) {
    const w = fw !== undefined && fw !== null ? fw : webFy(mat.Fyt, mat.Fyb, mat.Fyw); if (!w || !w.capped) return mat;
    return { ...mat, Fyw: w.Fyw, fyw: w };
  }

  /* ---------- uncoated weathering steel (UWS, 2026-12-02; engineer request 2026-12-02; owner rule ws.sac, RIDOT BDM 6.2.1, 6.4.2) ----------
     WS_GRADES: the weathering grades of GRADES. wsMode(P): materials.wsUncoated, 'auto' | 'yes' | 'no' (absent or anything else: 'no', so a
     project saved before is unchanged). wsOf(P): null when off, else { t, w, b, s (sacrificial thickness of the top flange, web, bottom
     flange, stiffeners, in), mode, auto (true: on by 'auto'), weath (a weathering grade is used), rule (the owner row) }. On: the owner has
     the ws.sac rule (RIDOT) and the mode is 'yes', or 'auto' with a weathering grade on any girder plate. The girder plates in the project
     stay the plates as ordered: self-weight, analysis stiffness, drawings, quantities and exports use them; every strength, service,
     fatigue and constructibility check uses netPlates (wsSegments). */
  const WS_GRADES = ['50W', 'HPS50W', 'HPS70W'];
  function wsMode(P) { const v = ((P && P.materials) || {}).wsUncoated; return v === 'yes' || v === 'auto' ? v : 'no'; }
  function wsOf(P) {
    const O = typeof window !== 'undefined' ? window.SBDOwners : null, own = ((P && P.ownerRules) || {}).owner || 'AASHTO', r = O && O.rule ? O.rule(own, 'ws.sac') : null;
    if (!r) return null;
    const m = wsMode(P), st = ((P && P.materials) || {}).steel || {}, weath = ['top', 'bot', 'web'].some(k => WS_GRADES.includes(st[k]));
    if (!(m === 'yes' || (m === 'auto' && weath))) return null;
    return { t: +r.value.top, w: +r.value.web, b: +r.value.bot, s: +r.value.st, mode: m, auto: m === 'auto', weath, rule: r };
  }
  /* wsMatch(P): WSCHK (2026-12-16, engineer request): the grades of the steel against the coating setting (materials.wsUncoated), where the owner
     has the setting (rule ws.sac). Uncoated (On: 'yes', or 'auto' with a weathering girder plate): every plate should be a weathering grade;
     coated (Off: 'no', or 'auto' without one): none should be. Plates: the girder flanges and web, the transverse and bearing stiffeners, the
     splice plates (when a grade is chosen), the cross-frames or diaphragms. null when they match (or no setting); else { path, parts: [[name,
     grade]], on, msg }. A warning only: no result changes. */
  function wsMatch(P) {
    const O = typeof window !== 'undefined' ? window.SBDOwners : null, own = ((P && P.ownerRules) || {}).owner || 'AASHTO', r = O && O.rule ? O.rule(own, 'ws.sac') : null;
    const ma = (P && P.materials) || {}, st = ma.steel || {}, S = (P && P.stiffeners) || {}, X = (P && P.crossframes) || {}, sp = (P && P.splices) || {}, dia = X.dia && X.dia.on === 'yes';
    const all = [['top flange', st.top, 'materials.steel.top'], ['bottom flange', st.bot, 'materials.steel.bot'], ['web', st.web, 'materials.steel.web'],
      ['transverse stiffeners', (S.transverse || {}).gS, 'stiffeners.transverse.gS'], ['bearing stiffeners', (S.bearing || {}).gS, 'stiffeners.bearing.gS'],
      ['splice plates', sp.gP, 'splices.gP'], [dia ? 'diaphragms' : 'cross-frames', dia ? (X.dia || {}).gr : X.gA, dia ? 'crossframes.dia.gr' : 'crossframes.gA']].filter(q => q[1] && GRADES[q[1]]);
    if (!r) return null;   // no coating setting for this owner: nothing to match
    const m = wsMode(P), weath = ['top', 'bot', 'web'].some(k => WS_GRADES.includes(st[k])), on = m === 'yes' || (m === 'auto' && weath);
    const bad = all.filter(q => WS_GRADES.includes(q[1]) !== on); if (!bad.length) return null;
    const set = m === 'yes' ? 'Yes (uncoated)' : m === 'no' ? 'No (coated)' : `Automatic (${on ? 'on: uncoated' : 'off: coated'})`, list = bad.map(q => `${q[1]} (${q[0]})`).join(', ');
    return { path: bad[0][2], parts: bad.map(q => [q[0], q[1]]), on, rule: r,
      msg: on ? `Coating mismatch: Uncoated weathering steel is ${set}, but ${list} ${bad.length > 1 ? 'are' : 'is'} not a weathering grade (36, 50, 70): uncoated, it would corrode. Choose a weathering grade (50W, HPS50W, HPS70W), or set Uncoated weathering steel to No (coated).`
        : `Coating mismatch: Uncoated weathering steel is ${set}, but ${list} ${bad.length > 1 ? 'are' : 'is'} a weathering grade. If the steel is painted, choose a plain grade (36, 50, 70); if it is left uncoated, set Uncoated weathering steel to Yes (or Automatic). Warning only: the checks use the plates and grades as entered.` };
  }
  /* netPlates(s, W): the design (net) plates of segment or plate set s: t_w − W.w, t_t − W.t, t_b − W.b (widths and D unchanged; the
     other fields kept, with tF = the ordered thicknesses { tw, topT, botT }); W null: s itself. wsSegments(P, segs): every segment net
     when wsOf(P), else segs itself (the same array: results bit-identical with the setting off). */
  function netPlates(s, W) { if (!W || !s) return s; return { ...s, tw: s.tw - W.w, topT: s.topT - W.t, botT: s.botT - W.b, tF: { tw: s.tw, topT: s.topT, botT: s.botT } }; }
  function wsSegments(P, segs) { const W = wsOf(P); return W && Array.isArray(segs) ? segs.map(s => netPlates(s, W)) : segs; }

  /* defaultProject(): a new project — 3-span continuous 110-140-110 ft, one interior girder with GirderDetail's built-in
     Girder section plates (positive region 16 × 3/4 top, 60 × 9/16 web, 16 × 1 1/8 bottom; pier region 18 × 1 1/2,
     18 × 2) and its deck (8 in slab, 2 in haunch, b_eff 114 in, A_r 6.6 / 3.2 in^2). */
  /* ---------- the deck's longitudinal bars (SBLB, 2026-12-01; engineer decision, one input) ----------
     LB_DEF: the transverse bars and clear covers the depth is worked from when deckDesign does not hold them (= SBDDeck.DEF; tests check it).
     LB_NEW: the bars of a new project: top #6 at 7.5 in (on the template's interior b_eff of 114 in 6.688 in^2, the former template 6.60),
     bottom #5 at 8 in (4.42 in^2, former 3.20: #5 at 11 in, 3.213 in^2, is closer, but the deck design's distribution check DK4 of the
     template's deck needs #5 at 8 in; ratio 0.893).
     deckRebar(P) -> { top, bot (layers), cont, none (no layer has bars or a saved area), legacy (a layer uses its saved area), part ([top|bot]
     with a bar or a spacing only) }; a layer is { src: 'bars', w = A_b / s (in^2 per in of b_eff), Ab, s, dbL, cov, dbT, c } |
     { src: 'legacy', A, c (as saved) } | { src: 'none', A: 0, c }. A = w b_eff where the layer is used (SBDSections.rebarIn).
     rebarAt(P, beff): the layers with A on that b_eff. */
  const LB_DEF = { barTop: 0.31, coverT: 2.5, barBot: 0.31, coverB: 1.0 };
  const LB_NEW = { barLongTop: 0.44, sLongTop: 7.5, barLongBot: 0.31, sLongBot: 8 };
  const dbOf = A => Math.sqrt(4 * A / Math.PI);   // the equivalent bar diameter, as the Deck tab (shared/deck.js)
  function deckRebar(P) {
    const d = (P && P.deck) || {}, D = { ...LB_DEF, ...((P && P.deckDesign && typeof P.deckDesign === 'object') ? P.deckDesign : {}) }, rb = d.rebar && typeof d.rebar === 'object' ? d.rebar : {};
    const o = { part: [] };
    [['top', 'barLongTop', 'sLongTop', 'barTop', 'coverT'], ['bot', 'barLongBot', 'sLongBot', 'barBot', 'coverB']].forEach(([k, a, sp, tb, cv]) => {
      const Ab = +D[a], s = +D[sp], okA = isNum(Ab) && Ab > 0, okS = isNum(s) && s > 0, cov = +D[cv], At = +D[tb], dbT = isNum(At) && At > 0 ? dbOf(At) : 0;
      if (okA !== okS) o.part.push(k);
      if (okA && okS) { const dbL = dbOf(Ab); o[k] = { src: 'bars', w: Ab / s, Ab, s, dbL, cov, dbT, c: cov + dbT + dbL / 2 }; return; }
      const L = rb[k];
      if (d.longBars !== true && L && typeof L === 'object' && L.A != null && L.A !== '') { o[k] = { src: 'legacy', A: L.A, c: L.c }; return; }
      o[k] = { src: 'none', A: 0, c: (isNum(cov) ? cov : 0) + dbT };
    });
    o.none = o.top.src === 'none' && o.bot.src === 'none'; o.legacy = o.top.src === 'legacy' || o.bot.src === 'legacy';
    o.cont = !!(P && P.spans && P.spans.continuity === 'continuous' && Array.isArray(P.spans.lengths) && P.spans.lengths.length > 1);
    return o;
  }
  function rebarAt(P, beff) { const r = deckRebar(P), S = window.SBDSections; return S && S.rebarIn ? S.rebarIn(r, beff) : r; }
  function arTotal(P, beff) { const r = rebarAt(P, beff); return (+r.top.A || 0) + (+r.bot.A || 0); }   // A_r top + bottom on that b_eff (the hand-off payloads' Ar)
  function defaultProject() {
    const pos = { D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125 }, neg = { D: 60, tw: 0.5625, topB: 18, topT: 1.5, botB: 18, botT: 2 };
    return {
      schema: SCHEMA, version: VERSION,
      project: { name: 'New steel bridge', number: '', owner: '', designer: '', checker: '', date: '', notes: '' },
      spans: { lengths: [110, 140, 110], continuity: 'continuous' },
      materials: { steel: { top: '50W', bot: '50W', web: '50W' }, Es: 29000, concrete: { fc: 4, wc: 0.150, K1: 1.0, nRule: 'exact' }, rebar: { Fyr: 60 } },
      // SBLB (2026-12-01): the longitudinal deck bars of a new project are deckDesign's (LB_NEW); deck.longBars: the saved areas deck.rebar
      // (the former template, 6.6 / 3.2 in^2) are not used by this app; they are kept so that an older copy of the app still opens the file
      deck: { composite: true, ts: 8, tdeck: 8.5, haunch: 2, rebar: { top: { A: 6.6, c: 2.5 }, bot: { A: 3.2, c: 1.75 } }, longBars: true, rebarInPositiveMp: false },
      deckDesign: { on: false, ...LB_NEW },
      girders: [{ id: 'G1', label: 'G1', position: 'interior', beff: 114, segments: [
        { x0: 0, x1: 88, ...pos }, { x0: 88, x1: 128, ...neg }, { x0: 128, x1: 232, ...pos }, { x0: 232, x1: 272, ...neg }, { x0: 272, x1: 360, ...pos }] }],
      ownerRules: { owner: 'AASHTO', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } },
      xs: defaultXs({ spans: { lengths: [110, 140, 110] } }),
      stiffeners: defaultStiffeners(),
      fatigue: defaultFatigue(),
      studs: defaultStuds(),
      framing: defaultFraming(),
      crossframes: defaultCrossframes(),
      splices: defaultSplices(),
      welds: defaultWelds(),
      analysis: { clCalc: true }   // CLC (2026-11-09): a new project calculates its construction live load (engine/analysis.js clOf)
    };
  }
  /* defaultXs(p): GirderDetail's built-in cross-section (5 girders at 9.5 ft, 3.25 ft overhangs, 1.5 ft 0.40 klf barriers, 25 psf future
     wearing surface, 15 psf SIP forms, 5% detail allowance, MassDOT 3.5.3 distribution), unskewed, one skew per support of p's spans. */
  function defaultXs(p) {
    const ns = ((p && p.spans && p.spans.lengths) || [0]).length + 1, bar = () => ({ type: 'barrier', bw: 1.5, bwt: 0.4, cw: 12, ch: 10, rw: 0.05, rp: 0.5, rf: null, face: null });
    return { nb: 5, bays: [9.5, 9.5, 9.5, 9.5], ohL: 3.25, ohR: 3.25, skews: new Array(ns).fill(0), edges: { L: bar(), R: bar() },
      sidewalks: { L: { w: 0, t: 8, fence: null, fenceX: null }, R: { w: 0, t: 8, fence: null, fenceX: null }, ped: 0 }, median: { w: 0, t: 8, joint: false }, wcA: null,
      ws: { mode: 'psf', psf: 25, thk: null, gam: null }, overlays: [], sip: 15, allow: 5, extra: [], overrides: {}, beamClass: {}, dlMethod: 'massdot',
      lldf: { gap: 4, kg: 'max', skewV: 'all', extMin: false } };
  }
  /* defaultStiffeners(): GirderDetail's built-in stiffener inputs (Preliminary sizing framing: stiffened web, uniform d_o = 1.0D, cross-frames
     at most 25 ft apart; Transverse stiffeners GM.ts.def types; Bearing stiffeners BS_DEFAULT types, 9 in to the girder end) */
  function defaultStiffeners() {
    return { layout: { web: 'stiffened', mode: 'uniform', doRatio: 1.0, bays: [], frames: { Lb: 25 } },
      transverse: { gS: '50W', Fexx: 70, types: { A: { name: 'Intermediate stiffener', role: 'int', sides: '1', bt: 6, tp: 0.5, w: 0.25, gap: 2.75, wf: 0.3125, c: 1, Fcp: 20 },
        B: { name: 'Connection plate', role: 'cp', sides: '1', bt: 6, tp: 0.5, w: 0.25, gap: 2.75, wf: 0.3125, c: 1, Fcp: 20 } } },
      bearing: { gS: '50W', Fexx: 70, ed: 9, types: { A: { name: 'Abutment', np: 1, bt: 7, tp: 0.875, c: 1, sp: 12, w: 0.3125, conn: 'milled' }, B: { name: 'Pier', np: 2, bt: 8, tp: 1, c: 1, sp: 12, w: 0.3125, conn: 'milled' } } } };
  }
  /* defaultFatigue(): GirderDetail's built-in Fatigue settings (GM.fa.def), Category B flanges (Girder section GM.gs.def catT, catB) */
  function defaultFatigue() {
    return { limit: 'auto', ADTT: 2000, p: 0.85, life: 75, gam: { fI: 1.75, fII: 0.80 }, catT: 'B', catB: 'B', negSec: 'cracked',
      dist: { cp: 'yes', lat: 'no', latLoc: 'web', latStiff: 'yes', latDist: 10, latBf: 16, skew: 'no' } };
  }
  /* defaultStuds(): GirderDetail's built-in Shear connectors studs (GM.sc.def: 7/8 × 6 in, 4 in across, F_u 60 ksi, γ 1.75, F_rc 25 kip, w 48 in) */
  /* defaultFraming(): Preliminary sizing's built-in framing (cross-frames at most 25 ft apart, automatic orientation, contiguous, 3 ft clear of
     the bearings, 4 ft least stagger) and limits (2 ft splice clearance, 0.5 ft transition tolerance, skew f_ℓ 10 / 7.5 ksi × 1.25), and its
     built-in field splices (82, 145, 215, 278 ft, for the built-in 110-140-110 ft spans) */
  function defaultFraming() {
    return { spacing: 25, spPier: '', pierLen: '', orient: 'auto', arrange: 'contiguous', supClear: 3, stagMin: 4, spliceClear: 2, tol: 0.5, splices: [82, 145, 215, 278], flSkI: 10, flSkE: 7.5, flSkG: 1.25 };
  }
  /* defaultCrossframes(): GirderDetail's built-in Cross-frames inputs (GM.cf.def: X-frame, L5x5x3/8 angles of grade 36, gussets grade 50, two
     7/8 in A325 bolts per end, 130 mph wind, stability bracing checked), the geometry from the project, the weight in DC1 from the member sizes
     + 10 % (XF1, XF2) */
  function defaultCrossframes() {
    const A = () => ({ sec: 'L5x5x3/8', b1: 5, b2: 5, t: 0.375 }), Z = () => ({ top: 0, bot: 0, diag: 0 });
    return { type: 'X', h: '', dMinXF: 48, gA: '36', gG: '50', primary: 'auto', dia: { on: 'no', shape: 'W21x44', d: 20.7, bf: 6.5, tf: 0.45, tw: 0.35, gr: '50', nb: 4, pitch: 3, ecc: 3.5, end: 'no', Rj: 0, aj: 12, P: 0 },
      wind: { V: 130, Kz: 1.0, G: 1.0, Cd: 1.3 }, mem: { top: A(), bot: A(), diag: A() }, conn: { d: '0.875', gr: 'A325', thr: 'incl', n: 2, s: 3, e: 1.5, tg: 0.5 },
      user: { StrI: Z(), Con: Z(), Fat: Z() }, userMode: { StrI: 'add', Con: 'add' }, fatCat: 'B', sb: { on: 'yes', full: 'auto', Mu: '', Cb: 1, bs: 5, tsp: 0.5 }, weight: { mode: 'auto', allow: 10, Wi: '', We: '' } };
  }
  function defaultStuds() {
    return { d: 0.875, h: 6, st: 4, Fu: 60, Qn10: 0, gamFat: 1.75, skew: 'auto', Frc: 25, wv: 48, splX: '', splL: 0, splC: 3, beffMode: 'girder', zones: [] };   // beffMode 'girder' by default from 2026-10-29 (SB2-F1)
  }
  /* defaultSplices(): GirderDetail's built-in Field splice settings (GD_DEFAULT bolts, load factors, clearances), auto-design on */
  function defaultSplices() {
    return { code: '10', bolts: { d: '0.875', gr: 'A325', thr: 'excl', cls: 'B', prep: 'drilled', edge: 'cut', gap: 0.5, long: 'flange', eccS: 'incl', eccV: 'excl', minLines: 2, c1: '', stitch: 'req' },
      gam: { dcMax: 1.25, dcMin: 0.90, dwMax: 1.50, dwMin: 0.65, llS: 1.75, llSv: 1.30, fat: 1.75, dc1C: 1.25, clC: 1.50 }, clr: { cw: 0.5, cv: 1.5 }, prs: 'no', gP: '', auto: true, plates: [] };
  }
  /* defaultRating(): the load rating inputs (ST-Girder's defaults, rate: { phiC: 1.0, phiS: 1.0 }) */
  function defaultRating() { return { phiC: 1.0, phiS: 1.0 }; }
  /* defaultWelds(): GirderDetail's built-in Welds and transitions settings (GM.wt.def: E70XX, γ 1.25 / 1.50 / 1.75, Fatigue I 1.75), the weld
     size the minimum of Table 6.13.3.4-1 at each location (Preliminary sizing's rule), transitions ground flush */
  function defaultWelds() { return { Fexx: 70, w: '', gam: { dc: 1.25, dw: 1.50, ll: 1.75, fat: 1.75 }, ground: 'yes' }; }
  const OWNERS = ['AASHTO', 'RIDOT', 'MassDOT', 'CTDOT'];

  /* ---------- girder types (SB-2, 2026-11-12) ----------
     A girder type is a girders[] entry (its plates, b_eff, label); its lines are the cross-section girder lines (0-based, of
     xs.nb) it is checked on. Nothing here changes a computed value: every engine reads the type's design line girders[i].line (or the
     automatic line) as before. typeLines / lineTypes / unassigned read; setLines, assignLine, addType, deleteType write on a user action. */
  const nbOf = P => { const n = Math.round(+(((P || {}).xs) || {}).nb); return Number.isInteger(n) && n > 0 && n < 100 ? n : 0; };
  /* designLine(P, g): the line girders[i] works on the output tabs: engine/analysis.js lineOf (line when valid, else the first exterior
     line G1 for position 'exterior' or N_b < 3, else the first interior line G2). The same rule, here so that the model needs no engine. */
  function designLine(P, g) { const nb = nbOf(P); if (g && isNum(g.line) && g.line >= 0 && g.line < nb) return Math.round(g.line); return (g && g.position === 'exterior') || nb < 3 ? 0 : 1; }
  /* typeLines(P, gi): the lines of type gi, ascending, those of xs.nb only (a stored line beyond N_b is kept in the file, not checked) */
  function typeLines(P, gi) {
    const g = ((P && P.girders) || [])[gi], nb = nbOf(P); if (!g || !nb) return [];
    if (!Array.isArray(g.lines)) return [designLine(P, g)].filter(j => j < nb);
    return [...new Set(g.lines.filter(j => Number.isInteger(j) && j >= 0 && j < nb))].sort((a, b) => a - b);
  }
  /* lineTypes(P): for each line 0 … N_b − 1 the types on it ([] = no type; two or more: a conflict, shown, never resolved silently) */
  function lineTypes(P) { const nb = nbOf(P), out = Array.from({ length: nb }, () => []); ((P && P.girders) || []).forEach((g, gi) => typeLines(P, gi).forEach(j => out[j].push(gi))); return out; }
  const unassigned = P => lineTypes(P).map((t, j) => t.length ? -1 : j).filter(j => j >= 0);
  const isExtLine = (P, j) => { const nb = nbOf(P); return j === 0 || j === nb - 1; };
  /* SBPOS (2026-12-29, engineer: "use the girder line and remove both fields"; CLAUDE.md §4 change): a girder type is only its plates; whether a
     girder is exterior is a fact of the line it is worked on. isExtGirder(P, g): the line of g (designLine; on an atLine view the view's line) is
     G1 or G_n; without a cross-section (no N_b) the stored position. posOf(P, g): 'exterior' | 'interior' by that rule. Before: g.position, one value
     on every line of the type. girders[i].position stays in the file (§5); it is read only to choose the line of a type that has none
     (designLine) and the plates of a line that has no type (engine/analysis.js plateOfLine), as before. */
  const isExtGirder = (P, g) => (nbOf(P) ? isExtLine(P, designLine(P, g)) : !!g && g.position === 'exterior');
  const posOf = (P, g) => (isExtGirder(P, g) ? 'exterior' : 'interior');
  /* tribBeff(xs, j): the tributary deck width of line j, in (AASHTO LRFD 10th Ed. Art. 4.6.2.6.1: b_eff = the tributary width; exterior:
     half the adjacent spacing + the overhang; interior: half of each adjacent spacing), the rule engine/legacy.js uses for its girders */
  function tribBeff(xs, j) { const n = Math.round(+xs.nb), B = xs.bays || []; if (!(n >= 2) || B.length !== n - 1) return NaN;
    const ft = j === 0 ? B[0] / 2 + +xs.ohL : j === n - 1 ? B[n - 2] / 2 + +xs.ohR : (B[j - 1] + B[j]) / 2; return +(ft * 12).toFixed(6); }
  /* ---------- BEFF (2026-11-25; engineer's choice "Calculated, optional override"; CLAUDE.md §4 change) ----------
     The b_eff a check uses for girder type g on line j: beffOf(P, g, j) (j absent: the type's line, designLine; on an atLine view that is
     the view's line). Override (beffOvOf true): the entered g.beff on every line, as before. Calculated: tribBeff(P.xs, j), the line's own
     tributary width (exterior line: half the adjacent spacing + the overhang; interior: half of each adjacent spacing); a width that cannot
     be calculated (no complete cross-section) falls back to g.beff (validate reports it). beffOvOf(P, g): g.beffOv when true / false, else
     (absent: a project saved before 2026-11-25) BEFF_TOL's rule, beffAuto: calculated only when g.beff is within 0.5 in of the tributary
     width of every line of the type (typeLines), else the entered value. beffStep(P, g, j): the worked step of line j (SharedSteps form,
     id 'beff.G<j+1>'). migrateBeff(P): the load-time migration (§5), writes beffOv of every type without one by beffAuto; never
     changes or deletes g.beff; returns a one-line notice listing the types that keep their entered b_eff as an override, else null; a
     project whose cross-section is not valid (xsOk) is left as it is (nothing written, no notice) until a later load. */
  const BEFF_TOL = 0.5;
  const giOf = (P, g) => { const G = (P && P.girders) || []; for (let k = 0; k < G.length; k++) if (G[k] === g) return k; return g && g.id != null ? Array.from(G).findIndex(q => q && q.id === g.id) : -1; };
  /* xsOk(xs): a cross-section the tributary widths can be judged on (N_b ≥ 2, N_b − 1 bays all > 0, overhangs ≥ 0); otherwise beffAuto
     keeps the entered value and migrateBeff waits (writes nothing) until a load with a valid cross-section */
  const xsOk = xs => { const n = Math.round(+((xs || {}).nb)), B = (xs || {}).bays; return n >= 2 && Array.isArray(B) && B.length === n - 1 && B.every(v => isNum(+v) && +v > 0) && isNum(+xs.ohL) && +xs.ohL >= 0 && isNum(+xs.ohR) && +xs.ohR >= 0; };
  function beffAuto(P, gi) {
    const g = P.girders[gi], b = +g.beff, L = typeLines(P, gi); if (!L.length || !isNum(b) || !xsOk(P.xs)) return true;
    return !L.every(j => { const t = tribBeff(P.xs, j); return isNum(t) && Math.abs(t - b) <= BEFF_TOL + 1e-9; });
  }
  function beffOvOf(P, g) { if (!g) return true; if (typeof g.beffOv === 'boolean') return g.beffOv; const gi = giOf(P, g); return gi < 0 ? true : beffAuto(P, gi); }
  function beffOf(P, g, j) {
    if (!g) return NaN; if (beffOvOf(P, g)) return +g.beff;
    const t = P && P.xs ? tribBeff(P.xs, Number.isInteger(j) ? j : designLine(P, g)) : NaN; return isNum(t) ? t : +g.beff;
  }
  /* beffBridge(P, g): the one bridge-wide b_eff of the studs' option "Bridge-wide, as GirderDetail" (studs.beffMode 'bridge').
     BEFF-1, decided by the engineer 2026-11-26 (CLAUDE.md §4 change): the SMALLEST b_eff of the girder lines: min over every line j that has a
     girder type of beffOf(P, type of j, j) (calculated: the line's tributary width; Override ticked: the type's entered value); a tie takes the
     lower line. Before (2026-11-25): the first girder type of position 'exterior', on G1 when that type is on G1 (else its design line).
     A project with no line assigned to a type (no cross-section): the rule before (the first exterior type, or g). beffBridgeOf(P, g):
     { v, j (the governing line, 0-based; null for the fallback), gi (its type), list: [{ j, gi, v }] }; beffBridgeStep(P, g): its worked step
     (id 'beff.bridge'). */
  function beffBridgeOf(P, g) {
    const LT = P && P.xs ? lineTypes(P) : [], list = LT.map((t, j) => (t.length ? { j, gi: t[0], v: beffOf(P, P.girders[t[0]], j) } : null)).filter(q => q && isNum(q.v));
    if (list.length) { const m = list.reduce((a, q) => (q.v < a.v - 1e-9 ? q : a)); return { v: m.v, j: m.j, gi: m.gi, list }; }
    const q = ((P && P.girders) || []).find(t => t && t.position === 'exterior') || g, k = giOf(P, q), L = k >= 0 ? typeLines(P, k) : [];
    return { v: beffOf(P, q, L.includes(0) ? 0 : undefined), j: null, gi: k, list: [] };
  }
  function beffBridge(P, g) { return beffBridgeOf(P, g).v; }
  function beffBridgeStep(P, g) {
    const B = beffBridgeOf(P, g), ref = 'AASHTO LRFD 10th Ed. Art. 4.6.2.6.1', fm = v => (+v).toFixed(2);
    if (B.j == null) return { id: 'beff.bridge', label: 'Studs, bridge-wide b_eff (no girder line has a type): the first exterior girder type\'s b_eff', sym: 'b_{eff}', eq: '', sub: '', value: B.v, unit: 'in', d: 2, ref };
    return { id: 'beff.bridge', label: `Studs, bridge-wide b_eff ("Bridge-wide, as GirderDetail"): the smallest b_eff of the girder lines, on line G${B.j + 1}`, sym: 'b_{eff}', eq: '\\min_{j}\\,b_{eff,j}',
      sub: `\\min(${B.list.map(q => fm(q.v)).join(',\\ ')})`, value: B.v, unit: 'in', d: 2, ref,
      note: `${B.list.map(q => `G${q.j + 1} ${fm(q.v)} in`).join(', ')} (each line's b_eff, steps beff.G<j>). One width for every girder's studs (engineer's decision BEFF-1, 2026-11-26: the smallest line b_eff; before, the first exterior type's b_eff on G1).` };
  }
  function beffStep(P, g, j) {
    const xs = (P && P.xs) || {}, n = Math.round(+xs.nb), B = xs.bays || [], ov = beffOvOf(P, g), jj = Number.isInteger(j) ? j : designLine(P, g), G = 'G' + (jj + 1);
    const fm = v => (isNum(+v) ? (+v).toFixed(3) : '\\text{—}'), ref = 'AASHTO LRFD 10th Ed. Art. 4.6.2.6.1', id = 'beff.' + G, v = beffOf(P, g, jj);
    if (ov) return { id, label: `Effective flange width b_eff, line ${G}: entered (Override b_eff ticked on the type)`, sym: 'b_{eff}', eq: '', sub: '', value: v, unit: 'in', d: 2, ref,
      note: `The entered value of the girder type is used on every line of the type. The tributary width of ${G} would be ${isNum(tribBeff(xs, jj)) ? (+tribBeff(xs, jj)).toFixed(2) + ' in' : '— (no complete cross-section)'}.` };
    const L = jj === 0, R = jj === n - 1;
    const eq = L ? '12\\left(\\frac{S_{1}}{2} + w_{oh,L}\\right)' : R ? `12\\left(\\frac{S_{${n - 1}}}{2} + w_{oh,R}\\right)` : `12\\left(\\frac{S_{${jj}} + S_{${jj + 1}}}{2}\\right)`;
    const sub = L ? `12\\left(\\frac{${fm(B[0])}}{2} + ${fm(xs.ohL)}\\right)` : R ? `12\\left(\\frac{${fm(B[n - 2])}}{2} + ${fm(xs.ohR)}\\right)` : `12\\left(\\frac{${fm(B[jj - 1])} + ${fm(B[jj])}}{2}\\right)`;
    return { id, label: `Effective flange width b_eff, line ${G} (${L || R ? 'exterior' : 'interior'}): tributary width`, sym: 'b_{eff}', eq, sub, value: v, unit: 'in', d: 2, ref,
      note: `${L || R ? `Exterior line: one-half the spacing to the adjacent girder plus the full overhang (girder centreline to deck edge, ${L ? 'left' : 'right'})` : 'Interior line: one-half the spacing to the adjacent girder on each side'}; spacings and overhang in ft, b_eff in in.` };
  }
  function migrateBeff(P) {
    if (!P || !xsOk(P.xs)) return null;   // an invalid cross-section: decided on a later load (until then beffOvOf keeps the entered value)
    const keep = []; ((P && P.girders) || []).forEach((g, gi) => { if (!g || typeof g !== 'object' || typeof g.beffOv === 'boolean') return;
      g.beffOv = beffAuto(P, gi); if (!g.beffOv) return;
      const L = typeLines(P, gi), w = L.map(j => `${'G' + (j + 1)} ${isNum(tribBeff(P.xs || {}, j)) ? (+tribBeff(P.xs, j)).toFixed(1) : '—'}`);
      keep.push(`${g.label || g.id} ${isNum(+g.beff) ? (+g.beff).toFixed(1) : '—'} in (calculated: ${w.length ? w.join(', ') + ' in' : 'no line'})`); });
    return keep.length ? `b_eff is now calculated on each girder line (AASHTO LRFD 10th Ed. Art. 4.6.2.6.1). Girder type${keep.length > 1 ? 's' : ''} that keep${keep.length > 1 ? '' : 's'} the entered b_eff ("Override b_eff" ticked, Girders & plates tab): ${keep.join('; ')}.` : null;
  }
  /* setLines(P, gi, lines): type gi takes exactly these lines; each is removed from any other type (which then stores its own lines). The
     design line: kept when still one of the lines (written as a number), else the first of them. */
  function setLines(P, gi, lines) {
    const G = P.girders, nb = nbOf(P), want = [...new Set(lines.filter(j => Number.isInteger(j) && j >= 0 && j < nb))].sort((a, b) => a - b);
    G.forEach((q, k) => { if (k === gi) return; const own = typeLines(P, k); if (own.some(j => want.includes(j))) fix(k, own.filter(j => !want.includes(j))); });
    fix(gi, want);
    function fix(k, L) { const q = G[k], dl = designLine(P, q); q.lines = L; if (L.length) q.line = L.includes(dl) ? dl : L[0]; }
  }
  /* renumberLines(P, LT0) (SBNB, 2026-11-13; engineer's direction SB-14, 2026-11-13: use judgment): after N_b changed from LT0.length lines (LT0 =
     lineTypes(P) before the change) to xs.nb: the two outer lines take the type that was on the old outer lines (G1's type on G1, the old
     last line's type on the new last line); an inner line keeps its type when it was an inner line before, else (a new line, or an old outer
     line now inner) takes the "Interior" type (the type on the most old inner lines, the first on ties; none: the first type of position
     'interior', else the first type); assignments beyond N_b are dropped (were kept, not checked). Only for a project with girder types
     (some girders[i].lines); returns [{ j, from: [gi], to: gi }] (every line whose type changed, the new lines included; .I the Interior type) or null. */
  function renumberLines(P, LT0) {
    const G = (P && P.girders) || [], nb = nbOf(P), nb0 = (LT0 || []).length; if (!G.some(g => Array.isArray(g.lines)) || !nb || nb === nb0) return null;
    const one = t => (t && t.length ? t[0] : null), A = one(LT0[0]), B = one(LT0[nb0 - 1]), cnt = new Map();
    LT0.slice(1, nb0 - 1).forEach(t => { const q = one(t); if (q != null) cnt.set(q, (cnt.get(q) || 0) + 1); });
    let I = null; cnt.forEach((n, q) => { if (I == null || n > cnt.get(I) || (n === cnt.get(I) && q < I)) I = q; });
    if (I == null) { const k = G.findIndex(g => g.position === 'interior'); I = k >= 0 ? k : 0; }
    const want = Array.from({ length: nb }, (_, j) => j === 0 ? (A != null ? A : I) : j === nb - 1 ? (B != null ? B : A != null ? A : I) : (j < nb0 - 1 && one(LT0[j]) != null ? one(LT0[j]) : I));
    const ch = []; want.forEach((q, j) => { const was = j < nb0 ? LT0[j] : []; if (!(was.length === 1 && was[0] === q)) ch.push({ j, from: was.slice(), to: q }); });
    G.forEach((g, gi) => { const L = want.map((q, j) => (q === gi ? j : -1)).filter(j => j >= 0), dl = designLine(P, g); g.lines = L; if (L.length) g.line = L.includes(dl) ? dl : L[0]; });
    ch.I = I; return ch;   // ch.I: the "Interior" type taken
  }
  /* assignLine(P, j, gi): line j to type gi (removed from the type it had) */
  function assignLine(P, j, gi) { setLines(P, gi, [...typeLines(P, gi), j]); }
  /* addType(P, src, o): a new type, a copy of type src's plates, b_eff, position and its stiffener bays and splice plate entries (the
     design of src); o = { label, lines (default none) }. Not copied: the loads and factors entered or pulled for src (each line has its own),
     its custom demands. Returns the new index. */
  function addType(P, src, o) {
    o = o || {}; const G = P.girders, s = G[src] || G[0], ids = new Set([...G.map(q => q.id), ...Object.values(P.custom || {}).flatMap(m => Object.keys(m || {}))]);
    let k = G.length + 1; while (ids.has('G' + k)) k++;
    const g = { id: 'G' + k, label: o.label || `Type ${G.length + 1}`, position: s.position, beff: s.beff, ...(typeof s.beffOv === 'boolean' ? { beffOv: s.beffOv } : {}), segments: JSON.parse(JSON.stringify(s.segments)) };
    const gi = G.push(g) - 1, sNo = G.indexOf(s) + 1;
    const ly = P.stiffeners && P.stiffeners.layout; if (ly && Array.isArray(ly.bays)) ly.bays.filter(q => +q.g === sNo).forEach(q => ly.bays.push({ ...q, g: gi + 1 }));
    const pl = P.splices && P.splices.plates; if (Array.isArray(pl)) pl.filter(q => q && q.g != null && +q.g === sNo - 1).forEach(q => pl.push({ ...JSON.parse(JSON.stringify(q)), g: gi }));
    g.lines = []; if (o.lines && o.lines.length) setLines(P, gi, o.lines);
    return gi;
  }
  /* deleteType(P, gi, to): removes type gi; its lines go to type to (an index before the removal). The stiffener bays and splice plate
     entries of gi are removed and those of later types renumbered (they are stored by girder number / index). Its custom demands
     (stored by id) are kept in the file. Returns false when gi is the only type. */
  function deleteType(P, gi, to) {
    const G = P.girders; if (G.length < 2 || !G[gi] || !G[to] || to === gi) return false;
    const L = typeLines(P, gi); if (L.length) setLines(P, to, [...typeLines(P, to), ...L]);
    G.splice(gi, 1);
    const ly = P.stiffeners && P.stiffeners.layout; if (ly && Array.isArray(ly.bays)) ly.bays = ly.bays.filter(q => +q.g !== gi + 1).map(q => +q.g > gi + 1 ? { ...q, g: +q.g - 1 } : q);
    const S = P.splices; if (S && Array.isArray(S.plates)) S.plates = S.plates.filter(q => !(q && q.g != null && +q.g === gi)).map(q => q && q.g != null && +q.g > gi ? { ...q, g: +q.g - 1 } : q);
    return true;
  }
  /* newProject(): the project the page starts a NEW project with (engineer 2026-11-12, SB-2): defaultProject() with two girder types,
     Interior (the default girder, unchanged: id G1, its plates and b_eff 114 in) on the interior lines and Exterior (the same plates, b_eff
     the tributary width of G1) on the two exterior lines. defaultProject() itself is unchanged (the engines' tests and baselines use it). */
  function newProject() {
    const p = defaultProject(), nb = p.xs.nb, g = p.girders[0];
    p.materials.wsUncoated = 'auto';   // UWS (2026-12-02): a new project takes uncoated weathering steel from the owner and grade (wsOf)
    g.label = 'Interior'; g.line = 1; g.lines = Array.from({ length: nb - 2 }, (_, i) => i + 1); g.beffOv = false;   // BEFF (2026-11-25): calculated on each line
    p.girders.push({ id: 'G2', label: 'Exterior', position: 'exterior', line: 0, lines: [0, nb - 1], beff: tribBeff(p.xs, 0), beffOv: false, segments: JSON.parse(JSON.stringify(g.segments)) });
    return p;
  }
  /* ---------- per-line overrides of a girder type (SBLO, 2026-11-13; engineer decisions SB-7, SB-9, SB-10 of 2026-11-13) ----------
     girders[i].lineOv (optional; absent in every project saved before: the type's values on every line, exactly as before): { '<line j>': {
       loadsManual: { DC1wet, DC2, DW, CL, UT, UF (klf) }, dfManual: { gM, gMpier, gV, fatM, fatV, gDef } (entered values of that line; a key
       absent or blank: the type's value), loadsOverride, dfOverride, clOverride (true | false; absent: the type's box), dfPull (the LL & DL
       factors pulled for that line; absent: the type's pull), custom: { <module>: { mode, rows, sup } } (the Custom demands of that line;
       absent or no rows: the type's table, then the app's analysis) } }. The type's own fields (loadsManual, dfManual, the boxes, dfPull,
       custom[module][type id]) stay the type values: a project saved before this field reads them on every line, results unchanged.
     LO_KEYS: the girder fields a line can override. lineOv(P, gi, j): the line's entry when it overrides anything, else null. lineOvEntry(P,
     gi, j): the entry, created (a user action only). lineOvReset(P, gi, j, key): removes the line's override of key (every key when absent).
     effective(g, o, k): the value of field k of type g on a line with overrides o. migrateLineOv(P): the load-time migration (§5): an entry
     of a line beyond N_b is kept (it comes back with the line); a malformed lineOv (not an object) is moved to lineOvBad, never discarded;
     empty entries dropped; returns a one-line notice when it changed the project, else null (a project saved before: never). */
  const LO_KEYS = ['loadsManual', 'dfManual', 'loadsOverride', 'dfOverride', 'clOverride', 'dfPull'];
  const LO_NUM = ['loadsManual', 'dfManual'], LO_BOOL = ['loadsOverride', 'dfOverride', 'clOverride'];
  const numKeys = o => o && typeof o === 'object' ? Object.keys(o).filter(k => isNum(o[k])) : [];
  function loHas(o) {
    if (!o || typeof o !== 'object') return false;
    return LO_NUM.some(k => numKeys(o[k]).length) || LO_BOOL.some(k => typeof o[k] === 'boolean') || !!(o.dfPull && typeof o.dfPull === 'object')
      || !!(o.custom && Object.values(o.custom).some(e => e && Array.isArray(e.rows) && e.rows.length));
  }
  function lineOv(P, gi, j) { const g = ((P && P.girders) || [])[gi], o = g && g.lineOv && typeof g.lineOv === 'object' ? g.lineOv[String(j)] : null; return loHas(o) ? o : null; }
  function lineOvEntry(P, gi, j) { const g = P.girders[gi]; if (!g.lineOv || typeof g.lineOv !== 'object') g.lineOv = {}; const k = String(j); if (!g.lineOv[k] || typeof g.lineOv[k] !== 'object') g.lineOv[k] = {}; return g.lineOv[k]; }
  function lineOvReset(P, gi, j, key) {
    const g = ((P && P.girders) || [])[gi], L = g && g.lineOv; if (!L || !L[String(j)]) return; const o = L[String(j)];
    if (key == null) delete L[String(j)]; else if (key.startsWith('custom.')) { if (o.custom) delete o.custom[key.slice(7)]; } else delete o[key];
    if (L[String(j)] && !loHas(L[String(j)])) delete L[String(j)]; if (!Object.keys(L).length) delete g.lineOv;
  }
  function effective(g, o, k) {
    if (!o) return g[k];
    if (LO_NUM.includes(k)) { const L = o[k], ks = numKeys(L); if (!ks.length) return g[k]; const out = { ...(g[k] || {}) }; ks.forEach(q => { out[q] = L[q]; }); return out; }
    if (LO_BOOL.includes(k)) return typeof o[k] === 'boolean' ? o[k] : g[k];
    if (k === 'dfPull') return o.dfPull && typeof o.dfPull === 'object' ? o.dfPull : g[k];
    return g[k];
  }
  /* customAt(P, g, o): P.custom as seen on the line (each module's entry of the type's id replaced by the line's, where it has rows) */
  function customAt(P, g, o) {
    const C = P.custom, own = o && o.custom ? Object.keys(o.custom).filter(m => o.custom[m] && Array.isArray(o.custom[m].rows) && o.custom[m].rows.length) : [];
    if (!own.length) return C; const out = { ...(C || {}) }, id = String(g.id || ''); own.forEach(m => { out[m] = { ...(out[m] || {}), [id]: o.custom[m] }; }); return out;
  }
  function migrateLineOv(P) {
    let ch = false; ((P && P.girders) || []).forEach(g => { if (g.lineOv == null) return;
      if (typeof g.lineOv !== 'object' || Array.isArray(g.lineOv)) { g.lineOvBad = g.lineOv; delete g.lineOv; ch = `Girder type ${g.label || g.id}: the per-line values could not be read; kept in the file as lineOvBad (not used).`; return; }
      Object.keys(g.lineOv).forEach(k => { if (!loHas(g.lineOv[k])) { delete g.lineOv[k]; ch = ch || null; } }); if (!Object.keys(g.lineOv).length) delete g.lineOv; });
    return ch || null;
  }
  /* atLine(P, gi, j): P as seen with type gi on line j (a read view: girders[gi].line reads j; every write goes to P itself). P itself when
     j is the type's design line, so the design line's results are those of P exactly.
     SBLO (2026-11-13): with overrides of line j (lineOv), the view's girders[gi] reads each overridden field as effective() (and P.custom as
     customAt) — on the design line too; a line without overrides as before (the design line: P itself). */
  function atLine(P, gi, j) {
    const g = P && P.girders && P.girders[gi]; if (!g || !Number.isInteger(j) || (j === designLine(P, g) && !lineOv(P, gi, j))) return P;
    const O = () => lineOv(P, gi, j), ok = k => k === 'line' || (LO_KEYS.includes(k) && !!O() && effective(g, O(), k) !== undefined), val = k => k === 'line' ? j : effective(g, O(), k);   // read when used: a value entered later shows
    const gp = new Proxy(g, { get: (t, k) => ok(k) ? val(k) : Reflect.get(t, k), has: (t, k) => ok(k) || Reflect.has(t, k),
      ownKeys: t => { const K = Reflect.ownKeys(t); return [...K, ...['line', ...LO_KEYS].filter(k => ok(k) && !K.includes(k))]; },
      getOwnPropertyDescriptor: (t, k) => ok(k) ? { value: val(k), writable: true, enumerable: true, configurable: true } : Reflect.getOwnPropertyDescriptor(t, k) });
    const ga = new Proxy(P.girders, { get: (t, k) => String(k) === String(gi) ? gp : Reflect.get(t, k) });
    const cu = () => { const o = O(); return o && o.custom ? customAt(P, g, o) : P.custom; }, hasC = () => cu() !== undefined;
    return new Proxy(P, { get: (t, k) => k === 'girders' ? ga : k === 'custom' ? cu() : Reflect.get(t, k), has: (t, k) => (k === 'custom' && hasC()) || Reflect.has(t, k),
      ownKeys: t => { const K = Reflect.ownKeys(t); return K.includes('custom') || !hasC() ? K : [...K, 'custom']; },
      getOwnPropertyDescriptor: (t, k) => k === 'custom' && hasC() ? { value: cu(), writable: true, enumerable: true, configurable: true } : Reflect.getOwnPropertyDescriptor(t, k) });
  }


  const isNum = v => typeof v === 'number' && isFinite(v);
  /* equalSpacing(xs) (EQSP, 2026-11-09; engineer's definition 2026-11-09): equally spaced girders from the exterior girder spacing.
     S = W_cc / (N_b − 1): W_cc the exterior girder spacing (℄ to ℄ of the two exterior girders, ft), N_b − 1 the number of bays.
     -> { nb, Wcc, S (ft; NaN when nb < 2 or W_cc is not a number), bays: [S × (nb − 1)], step (SharedSteps form, id 'xs.eqS') }.
     Geometry only (no code provision); the overhangs stay inputs: deck width out to out = oh_L + W_cc + oh_R. */
  function equalSpacing(xs) {
    const x = xs || {}, nb = Math.round(+x.nb), Wcc = x.Wcc == null || x.Wcc === '' ? NaN : +x.Wcc, ok = Number.isInteger(nb) && nb >= 2 && nb < 100;
    const S = ok && isFinite(Wcc) ? Wcc / (nb - 1) : NaN, fm = (v, d) => isFinite(v) ? (+v).toFixed(d) : '\\text{—}';
    const step = { id: 'xs.eqS', label: 'Girder spacing, girders equally spaced', sym: 'S', eq: '\\frac{W_{cc}}{N_{b} \\minus 1}', sub: `\\frac{${fm(Wcc, 3)}}{${ok ? nb : '\\text{—}'} \\minus 1}`,
      value: S, unit: 'ft', d: 3, ref: '', note: 'W_cc: exterior girder spacing, centreline to centreline of the two exterior girders; N_b − 1 bays, all at S.' };
    return { nb, Wcc, S, bays: ok ? new Array(nb - 1).fill(S) : [], step };
  }
  /* validate(p): { errors: [{ path, msg }], warnings: [{ path, msg }] }. Errors stop the calculation; warnings do not. */
  function validate(p) {
    const errors = [], warnings = [], E = (path, msg) => errors.push({ path, msg }), W = (path, msg) => warnings.push({ path, msg });
    const pos = (v, path, what) => { if (!(isNum(v) && v > 0)) E(path, `${what} must be a positive number.`); };
    const nn = (v, path, what) => { if (!(isNum(v) && v >= 0)) E(path, `${what} must be zero or a positive number.`); };
    if (!p || typeof p !== 'object') { E('', 'No project.'); return { errors, warnings }; }
    if (p.schema !== SCHEMA) E('schema', `Not a ${SCHEMA} file.`);
    if (p.version !== VERSION) E('version', `Schema version ${p.version} is not version ${VERSION}.`);
    const sp = p.spans || {}, L = Array.isArray(sp.lengths) ? sp.lengths : [];
    if (!L.length) E('spans.lengths', 'Enter at least one span.');
    L.forEach((v, i) => pos(v, `spans.lengths.${i}`, `Span ${i + 1} length`));
    if (!['continuous', 'simple'].includes(sp.continuity)) E('spans.continuity', 'Continuity must be "continuous" or "simple".');
    const total = L.reduce((a, b) => a + (isNum(b) ? b : 0), 0);
    const m = p.materials || {}, st = m.steel || {}, c = m.concrete || {};
    ['top', 'bot', 'web'].forEach(k => { if (!GRADES[st[k]]) E(`materials.steel.${k}`, `Unknown steel grade "${st[k]}".`); });
    if (m.wsUncoated != null && !['auto', 'yes', 'no'].includes(m.wsUncoated)) E('materials.wsUncoated', 'Uncoated weathering steel must be "auto", "yes" or "no".');
    pos(m.Es, 'materials.Es', 'E_s');
    pos(c.fc, 'materials.concrete.fc', "f'c"); pos(c.wc, 'materials.concrete.wc', 'w_c'); pos(c.K1, 'materials.concrete.K1', 'K_1');
    if (!['exact', 'round'].includes(c.nRule)) E('materials.concrete.nRule', 'Modular ratio rule must be "exact" or "round".');
    pos((m.rebar || {}).Fyr, 'materials.rebar.Fyr', 'F_yr');
    const d = p.deck || {};
    if (typeof d.composite !== 'boolean') E('deck.composite', 'Composite must be true or false.');
    pos(d.ts, 'deck.ts', 'Structural slab thickness'); pos(d.tdeck, 'deck.tdeck', 'Total deck thickness'); nn(d.haunch, 'deck.haunch', 'Haunch');
    if (isNum(d.ts) && isNum(d.tdeck) && d.tdeck < d.ts) E('deck.tdeck', 'The total deck thickness is less than the structural thickness.');
    if (d.tOH != null && !(typeof d.tOH === 'number' && Number.isNaN(d.tOH)) && !(isNum(d.tOH) && isNum(d.tdeck) && d.tOH >= d.tdeck)) E('deck.tOH', 'The thickened overhang must be at least the total deck thickness (or blank for none).');   // DKOH
    // SBLB (2026-12-01): the longitudinal deck bars (deckRebar). A layer as saved (legacy): the checks of before on its saved area and centroid.
    // A layer by its bars: the cover and the transverse bar it sits on, and its centroid inside the slab. Composite and continuous with no
    // longitudinal bars at all (none entered, none saved): an input error (engineer rule 2026-12-01: the negative-moment region needs them).
    const LBR = deckRebar(p), Kn = k => (k === 'top' ? 'Top' : 'Bottom');
    ['top', 'bot'].forEach(k => { const r = LBR[k];
      if (r.src === 'legacy') { nn(r.A, `deck.rebar.${k}.A`, `${Kn(k)} rebar area`); pos(r.c, `deck.rebar.${k}.c`, `${Kn(k)} rebar cover to centroid`);
        if (isNum(r.c) && isNum(d.ts) && r.c >= d.ts) E(`deck.rebar.${k}.c`, 'Rebar layers must lie within the structural slab.'); }
      else if (r.src === 'bars') { const cv = k === 'top' ? 'coverT' : 'coverB';
        if (!(isNum(r.cov) && r.cov >= 0)) E(`deckDesign.${cv}`, `${Kn(k)} clear cover (Cross-section tab, Deck) must be zero or a positive number: it sets the depth of the ${Kn(k).toLowerCase()} longitudinal bars.`);
        else if (!(r.dbT > 0)) E(`deckDesign.${k === 'top' ? 'barTop' : 'barBot'}`, `${Kn(k)} transverse bars (Cross-section tab, Deck) must be entered: the ${Kn(k).toLowerCase()} longitudinal bars sit on them.`);
        else if (isNum(d.ts) && r.c >= d.ts) E(`deckDesign.barLong${k === 'top' ? 'Top' : 'Bot'}`, `${Kn(k)} longitudinal bars: centroid ${r.c.toFixed(3)} in from the slab face, not inside the ${d.ts} in structural slab.`); } });
    LBR.part.forEach(k => W(`deckDesign.barLong${k === 'top' ? 'Top' : 'Bot'}`, `${Kn(k)} longitudinal deck bars: enter both the bar size and the spacing (Cross-section tab, Deck); with one of them only, the layer is not counted.`));
    if (d.composite !== false && LBR.cont && LBR.none) E('deckDesign.barLongTop', 'Continuous girder: enter the longitudinal deck bars (Cross-section tab, Deck: top and bottom longitudinal bars and their spacing). The negative-moment section is the steel plus these bars (AASHTO LRFD 10th Ed. Art. 6.10.1.1.1c); no bars are entered.');
    const G = Array.isArray(p.girders) ? p.girders : [];
    if (!G.length) E('girders', 'Enter at least one girder.');
    const ids = new Set();
    G.forEach((g, gi) => {
      const gp = `girders.${gi}`;
      if (!g || typeof g !== 'object') { E(gp, 'Girder is not an object.'); return; }
      if (!g.id || ids.has(g.id)) E(`${gp}.id`, 'Each girder needs its own id.'); ids.add(g.id);
      if (!['interior', 'exterior'].includes(g.position)) E(`${gp}.position`, 'Position must be "interior" or "exterior".');
      if (g.lines != null && !(Array.isArray(g.lines) && g.lines.every(j => Number.isInteger(j) && j >= 0))) E(`${gp}.lines`, `${g.label || g.id}: the girder lines of the type must be a list of line numbers.`);   // SB-2
      if (g.lineOv != null && (typeof g.lineOv !== 'object' || Array.isArray(g.lineOv) || Object.keys(g.lineOv).some(k => !/^\d+$/.test(k) || !g.lineOv[k] || typeof g.lineOv[k] !== 'object'))) E(`${gp}.lineOv`, `${g.label || g.id}: the per-line values must be an object of line entries.`);   // SBLO
      if (g.beffOv != null && typeof g.beffOv !== 'boolean') E(`${gp}.beffOv`, `${g.label || g.id}: "Override b_eff" must be true or false.`);   // BEFF
      if (d.composite) { if (beffOvOf(p, g)) pos(g.beff, `${gp}.beff`, 'Effective flange width');   // BEFF (2026-11-25): the entered value when overridden, else each line's tributary width
        else typeLines(p, gi).forEach(j => { const t = tribBeff(p.xs, j); if (!(isNum(t) && t > 0)) E(`${gp}.beff`, `${g.label || g.id}: b_eff of line G${j + 1} cannot be calculated (girder spacing and overhang of the Cross-section tab); enter them or tick "Override b_eff".`); }); }
      const S = Array.isArray(g.segments) ? g.segments : [];
      if (!S.length) E(`${gp}.segments`, `${g.label || g.id}: enter at least one plate segment.`);
      S.forEach((s, si) => {
        const sp2 = `${gp}.segments.${si}`;
        ['D', 'tw', 'topB', 'topT', 'botB', 'botT'].forEach(k => pos(s[k], `${sp2}.${k}`, `${g.label || g.id} segment ${si + 1}: ${k}`));
        { const W = wsOf(p); if (W) [['tw', W.w, 'web'], ['topT', W.t, 'top flange'], ['botT', W.b, 'bottom flange']].forEach(([k, a, nm]) => { if (isNum(s[k]) && s[k] - a <= 0) E(`${sp2}.${k}`, `${g.label || g.id} segment ${si + 1}: the ${nm} must be thicker than its ${a} in sacrificial thickness (uncoated weathering steel).`); }); }   // UWS
        if (!(isNum(s.x0) && isNum(s.x1) && s.x1 > s.x0)) E(`${sp2}.x1`, `${g.label || g.id} segment ${si + 1}: x1 must be greater than x0.`);
        const x0 = si ? S[si - 1].x1 : 0;
        if (isNum(s.x0) && isNum(x0) && Math.abs(s.x0 - x0) > 1e-6) E(`${sp2}.x0`, `${g.label || g.id} segment ${si + 1} starts at ${s.x0} ft, not at ${x0} ft (segments must be contiguous from 0).`);
        if (isNum(s.D) && isNum(s.tw) && s.D / s.tw > 150) W(`${sp2}.tw`, `${g.label || g.id} segment ${si + 1}: D/t_w = ${(s.D / s.tw).toFixed(1)} > 150 (6.10.2.1.1).`);
        if (s.shape != null && typeof s.shape !== 'string') E(`${sp2}.shape`, `${g.label || g.id} segment ${si + 1}: the rolled shape must be a designation (text), e.g. W36X135.`);   // ROLL
      });
      const last = S[S.length - 1];
      if (last && isNum(last.x1) && total > 0 && Math.abs(last.x1 - total) > 1e-6) E(`${gp}.segments`, `${g.label || g.id}: the segments end at ${last.x1} ft; the girder is ${total} ft long.`);
    });
    // ROLL (2026-11-23): rolled-beam segments (engine/rolled.js; absent on a page or test that does not load it: no check, as before)
    { const RL = typeof window !== 'undefined' && window.SBDRolled; if (RL) { RL.hybridErr(p).forEach(e => E(e.path, e.msg)); RL.warnings(p).forEach(w => W(w.path, w.msg)); } }
    // added 2026-10-29 (loads PR): the optional owner rules and cross-section
    if (c.wcE != null && c.wcE !== '' && !(isNum(c.wcE) && c.wcE > 0)) E('materials.concrete.wcE', 'w_c for E_c must be positive (or blank for w_c).');
    if (p.ownerRules != null) { const o = p.ownerRules || {};
      if (!OWNERS.includes(o.owner)) E('ownerRules.owner', `Owner must be one of ${OWNERS.join(', ')}.`);
      { const OW = typeof window !== 'undefined' && window.SBDOwners, h = OW && OW.hps ? OW.hps(p) : null; if (h) W(h.path, h.msg); }
      { const q = wsMatch(p); if (q) W(q.path, q.msg); }   // WSCHK (2026-12-16): the grades against the coating setting, a warning   // HPSW (2026-12-03): RIDOT BDM 6.2.1, a warning only
      const e = o.eta || {}; ['eD', 'eR', 'eI'].forEach(k => { if (e[k] != null && !(isNum(e[k]) && e[k] > 0)) E(`ownerRules.eta.${k}`, `η factor ${k} must be positive.`); }); }
    if (p.xs != null) { const x = p.xs || {}, xp = 'xs';
      if (!(Number.isInteger(x.nb) && x.nb >= 2)) E(`${xp}.nb`, 'Enter at least two girders (a whole number).');
      const B = Array.isArray(x.bays) ? x.bays : [];
      if (Number.isInteger(x.nb) && B.length !== x.nb - 1) E(`${xp}.bays`, `Enter ${x.nb - 1} girder spacings (one per bay); ${B.length} entered.`);
      B.forEach((v, i) => { if (!(isNum(v) && v > 0)) E(`${xp}.bays`, `Girder spacing ${i + 1} must be a positive number.`); });
      nn(x.ohL, `${xp}.ohL`, 'Left overhang'); nn(x.ohR, `${xp}.ohR`, 'Right overhang');
      if (x.spMode != null && !['individual', 'equal'].includes(x.spMode)) E(`${xp}.spMode`, 'Girder spacing: choose individual spacings or equal spacing.');   // EQSP
      if (x.spMode === 'equal') pos(x.Wcc, `${xp}.Wcc`, 'Exterior girder spacing (℄ to ℄ of the exterior girders)');
      const K = Array.isArray(x.skews) ? x.skews : [];
      if (K.length !== L.length + 1) E(`${xp}.skews`, `Enter ${L.length + 1} support skews (one per support line); ${K.length} entered.`);
      K.forEach((v, i) => { if (!(isNum(v) && Math.abs(v) < 90)) E(`${xp}.skews`, `Skew ${i + 1} must be a number of degrees between −90 and 90.`); });
      ['L', 'R'].forEach(sd => { const q = (x.edges || {})[sd]; if (!q || !['barrier', 'curb'].includes(q.type)) E(`${xp}.edges.${sd}.type`, `${sd === 'L' ? 'Left' : 'Right'} deck edge: choose a barrier or a curb and railing.`); });
      if (!['psf', 'thk'].includes((x.ws || {}).mode)) E(`${xp}.ws.mode`, 'Wearing surface: enter it as psf or as thickness × unit weight.');
      else if (x.ws.mode === 'psf') nn(x.ws.psf, `${xp}.ws.psf`, 'Wearing surface weight');
      nn(x.sip, `${xp}.sip`, 'SIP form weight'); nn(x.allow, `${xp}.allow`, 'Steel detail allowance');
      { const sw = x.sidewalks || {}, cw = sw.curbW, ch = sw.curbH;   // OGW (2026-11-30): optional owner geometry settings
        if (cw != null && cw !== '' && !(isNum(cw) && cw >= 0)) E(`${xp}.sidewalks.curbW`, 'Sidewalk curb width (owner width checks) must be zero or positive, or blank (6 in).');
        if (ch != null && ch !== '' && !(isNum(ch) && ch > 0)) E(`${xp}.sidewalks.curbH`, 'Approach curb reveal (CTDOT curb check) must be positive, or blank (6 in).');
        if (x.ctState != null && !['yes', 'no'].includes(x.ctState)) E(`${xp}.ctState`, 'State-maintained highway, 2 or more lanes: yes or no.'); }
      if (!['massdot', 'aashto', 'ridot'].includes(x.dlMethod)) E(`${xp}.dlMethod`, 'Choose a dead load distribution method.');
      const ll = x.lldf || {}; if (!(isNum(ll.gap) && ll.gap >= 4)) E(`${xp}.lldf.gap`, 'Gap between adjacent trucks must be at least 4 ft.');
      if (!['max', 'avg', 'simple'].includes(ll.kg)) E(`${xp}.lldf.kg`, 'Choose how K_g is taken.');
      if (!Array.isArray(x.extra)) E(`${xp}.extra`, 'Added loads must be a list.');
      if (isNum(x.nb) && x.nb === 3) W(`${xp}.nb`, 'N_b = 3: the special rules of Tables 4.6.2.2.2b-1 and 4.6.2.2.3a-1 apply (lever rule).'); }
    // added 2026-10-29 (shear and stiffeners PR): the optional stiffener inputs
    if (p.stiffeners != null) { const S = p.stiffeners || {}, ly = S.layout || {}, sp = 'stiffeners';
      if (!['stiffened', 'unstiffened'].includes(ly.web)) E(`${sp}.layout.web`, 'Web: choose stiffened or unstiffened.');
      if (!['uniform', 'bays'].includes(ly.mode)) E(`${sp}.layout.mode`, 'Stiffener spacing: choose uniform or per bay.');
      pos(ly.doRatio, `${sp}.layout.doRatio`, 'd_o/D');
      if (!Array.isArray(ly.bays)) E(`${sp}.layout.bays`, 'Per-bay stiffeners must be a list.');
      else ly.bays.forEach((q, i) => { if (!(isNum(q.a) && isNum(q.b) && q.b > q.a && Number.isInteger(q.g) && q.g >= 1 && Number.isInteger(q.n) && q.n >= 0)) E(`${sp}.layout.bays.${i}`, `Bay ${i + 1}: girder, a < b and a whole number of stiffeners are required.`);
        ['e0', 'e1'].forEach(k => { if (q[k] != null && !Number.isNaN(q[k]) && !(isNum(q[k]) && q[k] >= 0)) E(`${sp}.layout.bays.${i}.${k}`, `Bay ${i + 1}: ${k} must be zero or positive.`); }); });
      const fr = ly.frames || {}; if (!(isNum(fr.Lb) && fr.Lb > 0) && !Array.isArray(fr.at)) E(`${sp}.layout.frames.Lb`, 'Cross-frame spacing L_b must be a positive number.');
      [['transverse', ['bt', 'tp', 'w']], ['bearing', ['bt', 'tp', 'w']]].forEach(([k, req]) => { const q = S[k] || {}; if (!GRADES[q.gS]) E(`${sp}.${k}.gS`, `Unknown steel grade "${q.gS}".`); pos(q.Fexx, `${sp}.${k}.Fexx`, 'F_EXX');
        ['A', 'B'].forEach(t => { const ty = (q.types || {})[t]; if (!ty) { E(`${sp}.${k}.types.${t}`, `Type ${t} is missing.`); return; } req.forEach(f => pos(ty[f], `${sp}.${k}.types.${t}.${f}`, `Type ${t} ${f}`)); }); });
      nn((S.bearing || {}).ed, `${sp}.bearing.ed`, 'Distance to the girder end'); }
    // added 2026-10-29 (fatigue and studs PR): the optional fatigue and stud inputs
    if (p.fatigue != null) { const F = p.fatigue || {}, CATS = ['A', 'B', "B'", 'C', "C'", 'D', 'E', "E'"];
      if (!['auto', 'I', 'II'].includes(F.limit)) E('fatigue.limit', 'Fatigue limit state: choose by ADTT, Fatigue I or Fatigue II.');
      pos(F.ADTT, 'fatigue.ADTT', 'ADTT'); if (!(isNum(F.p) && F.p > 0 && F.p <= 1)) E('fatigue.p', 'Lane fraction p must be more than 0 and at most 1.0.');
      pos(F.life, 'fatigue.life', 'Design life'); pos((F.gam || {}).fI, 'fatigue.gam.fI', 'γ Fatigue I'); pos((F.gam || {}).fII, 'fatigue.gam.fII', 'γ Fatigue II');
      ['catT', 'catB'].forEach(k => { if (!CATS.includes(F[k])) E(`fatigue.${k}`, 'Choose a detail category.'); });
      // added 2026-11-10 (MBE 4th Ed. remaining fatigue life), optional: checked only when the evaluation is on (engine/fatigue.js EV_DEF)
      const V = F.ev; if (V && V.on === 'yes') { const opt = (k, t) => { const v = V[k]; if (!(v == null || String(v).trim() === '' || (Number(v) > 0 && isFinite(Number(v))))) E(`fatigue.ev.${k}`, `${t} must be a positive number, or blank for the default.`); };
        pos(V.yearOpen, 'fatigue.ev.yearOpen', 'Year opened'); pos(V.yearEval, 'fatigue.ev.yearEval', 'Year of evaluation'); if (isNum(V.yearOpen) && isNum(V.yearEval) && !(V.yearEval > V.yearOpen)) E('fatigue.ev.yearEval', 'Year of evaluation must be after the year opened.');
        pos(V.ADTT, 'fatigue.ev.ADTT', 'Present ADTT_SL'); nn(V.g, 'fatigue.ev.g', 'Growth rate g'); pos(V.Rs, 'fatigue.ev.Rs', 'R_s'); nn(V.target, 'fatigue.ev.target', 'Required remaining life');
        if (!(isNum(V.nL) && V.nL >= 1)) E('fatigue.ev.nL', 'Striped lanes n_L must be at least 1.');
        [['ADTT0', 'First-year ADTT_SL'], ['ADTTall', 'Present ADTT, all lanes'], ['Rp', 'R_p'], ['ADTTlim', 'ADTT_SL limit']].forEach(([k, t]) => opt(k, t));
        ['rrE1', 'rrE2', 'rrMean'].forEach(k => { const t = String(V[k] || '').trim(); if (t) { const v = t.split(/[,\s]+/).map(Number); if (!(v.length === 8 && v.every(x => x > 0))) E(`fatigue.ev.${k}`, 'Enter eight positive values (A, B, B′, C, C′, D, E, E′), or leave blank for Table 7.2.5.1-1.'); } }); } }
    if (p.studs != null) { const Q = p.studs || {};
      if (![0.75, 0.875, 1].includes(+Q.d)) E('studs.d', 'Stud diameter: 3/4, 7/8 or 1 in.');
      pos(Q.h, 'studs.h', 'Stud height'); pos(Q.st, 'studs.st', 'Transverse spacing'); pos(Q.Fu, 'studs.Fu', 'Stud F_u'); nn(Q.Qn10, 'studs.Qn10', 'Q_n entered');
      /* studs.gamFat not checked since 2026-11-01 (SCGAM): kept in the file, not used (the studs take fatigue.gam.fI) */ pos(Q.Frc, 'studs.Frc', 'F_rc'); pos(Q.wv, 'studs.wv', 'w'); nn(Q.splL, 'studs.splL', 'Splice plate length'); nn(Q.splC, 'studs.splC', 'Clearance');
      if (!['bridge', 'girder'].includes(Q.beffMode)) E('studs.beffMode', 'b_eff for the studs: bridge-wide or per girder.');
      if (!Array.isArray(Q.zones)) E('studs.zones', 'Pitch zones must be a list.');
      else Q.zones.forEach((z, i) => { if (!(isNum(z.x1) && isNum(z.x2) && z.x2 > z.x1 && Number.isInteger(z.nr) && z.nr >= 1 && isNum(z.p) && z.p > 0)) E(`studs.zones.${i}`, `Zone ${i + 1}: from < to, a whole number of studs per row and a positive pitch.`); }); }
    // added 2026-10-29 (framing and cross-frames PR)
    if (p.framing != null) { const F = p.framing || {}, fp = 'framing';
      pos(F.spacing, `${fp}.spacing`, 'Cross-frame spacing');
      ['supClear', 'stagMin', 'spliceClear', 'tol'].forEach(k => nn(F[k], `${fp}.${k}`, `Framing ${k}`));
      if (F.spPier !== '' && F.spPier != null && !(isNum(F.spPier) && F.spPier > 0)) E(`${fp}.spPier`, 'Spacing near interior supports must be positive (or blank).');
      if (F.pierLen !== '' && F.pierLen != null && !(isNum(F.pierLen) && F.pierLen > 0)) E(`${fp}.pierLen`, 'Pier region length must be positive (or blank).');
      if (!['auto', 'parallel', 'normal'].includes(F.orient)) E(`${fp}.orient`, 'Orientation: automatic, parallel or normal.');
      if (!['contiguous', 'staggered', 'stepped'].includes(F.arrange)) E(`${fp}.arrange`, 'Arrangement: contiguous, staggered or stepped.');
      if (!Array.isArray(F.splices) || !F.splices.every(v => isNum(v) && v > 0 && v < total)) E(`${fp}.splices`, `Field splices: stations between 0 and ${total} ft.`); }
    if (p.crossframes != null) { const C = p.crossframes || {}, cp = 'crossframes';
      if (!['X', 'Kb', 'Kt'].includes(C.type)) E(`${cp}.type`, 'Cross-frame type: X, K (bottom) or K (top).');
      if (C.h !== '' && C.h != null && !(isNum(C.h) && C.h > 0)) E(`${cp}.h`, 'Chord work-point depth must be positive (or blank).');
      ['V', 'Kz', 'G', 'Cd'].forEach(k => nn((C.wind || {})[k], `${cp}.wind.${k}`, `Wind ${k}`));
      if (C.sb && C.sb.Mu !== '' && C.sb.Mu != null && !isNum(C.sb.Mu)) E(`${cp}.sb.Mu`, 'Deck-placement M_u must be a number (or blank: from the analysis).');
      { const v = (C.dia || {}).clr; if (v != null && v !== '' && !Number.isNaN(v) && !(isNum(+v) && +v >= 0)) E(`${cp}.dia.clr`, 'Diaphragm fit clearance must be a number of at least 0 in (or blank: 2 in).'); }   // SB-25
      { const q = C.dia || {}, ln = v => v == null || v === '' || [1, 2].includes(+v);   // SB2L: bolt lines and their spacing (optional)
        if (!ln(q.nl)) E(`${cp}.dia.nl`, 'Diaphragm bolt lines per end: 1 or 2.'); if (!ln(q.eNl)) E(`${cp}.dia.eNl`, 'End diaphragm bolt lines per end: 1 or 2 (or blank: as the intermediate).');
        if (q.g != null && q.g !== '' && !Number.isNaN(q.g) && !(isNum(+q.g) && +q.g > 0)) E(`${cp}.dia.g`, 'Spacing between the diaphragm bolt lines must be positive (or blank: 3 in).');
        if (q.cope != null && !['yes', 'no', ''].includes(q.cope)) E(`${cp}.dia.cope`, 'Coped ends: yes or no.'); if (q.eCope != null && !['yes', 'no', ''].includes(q.eCope)) E(`${cp}.dia.eCope`, 'End diaphragm coped ends: yes, no or blank.');   // SBCOPE
        ['cT', 'cB', 'cL', 'cR'].forEach(k => { const v = q[k]; if (v != null && v !== '' && !Number.isNaN(v) && !(isNum(+v) && +v >= 0)) E(`${cp}.dia.${k}`, 'Cope dimensions must be zero or positive (or blank: auto).'); }); }
      ['StrI', 'Con'].forEach(k => { const v = (C.userMode || {})[k]; if (v != null && !['add', 'replace'].includes(v)) E(`${cp}.userMode.${k}`, 'Entered member forces: add to or replace the computed forces.'); }); }
    // SBJACK (2026-12-29): jacking for bearing replacement (optional)
    if (p.jacking != null) { const J = p.jacking || {}, s = J.st || {}, bk = v => v == null || v === '' || Number.isNaN(v), nm = (v, f, l) => { if (!bk(v) && !(isNum(+v) && +v >= 0)) E(`jacking.${f}`, `${l} must be a number of at least 0 (or blank).`); };
      if (!bk(J.m) && !['none', 'girder', 'dia'].includes(J.m)) E('jacking.m', 'Jacking method: none, under the girder or under the end diaphragm.');
      nm(J.x, 'x', 'Jacking: the distance from the bearing to the jack'); nm(J.Rj, 'Rj', 'The jacking load R_j'); nm(J.hc, 'hc', 'Jacking: the clear height'); nm(J.N, 'N', 'Jacking: the jack plate length');
      [['bt', 'width'], ['tp', 'thickness'], ['c', 'clip'], ['sp', 'pair spacing'], ['w', 'weld size']].forEach(([k, l]) => nm(s[k], `st.${k}`, `Jacking stiffener ${l}`));
      if (!bk(s.np) && !(Number.isInteger(+s.np) && +s.np >= 1)) E('jacking.st.np', 'Jacking stiffener pairs: a whole number of at least 1 (or blank).');
      if (!bk(s.conn) && !['milled', 'cjp', 'fillet'].includes(s.conn)) E('jacking.st.conn', 'Jacking stiffener bottom connection: milled, CJP or fillet.'); }
    // added 2026-10-29 (field splices PR): the optional field splice inputs
    if (p.splices != null) { const Q = p.splices || {}, B = Q.bolts || {};
      if (!['0.875', '1', '1.125'].includes(String(B.d))) E('splices.bolts.d', 'Bolt diameter: 7/8, 1 or 1 1/8 in.');
      if (!['A325', 'A490'].includes(B.gr)) E('splices.bolts.gr', 'Bolt grade: A325 or A490.');
      nn(B.gap, 'splices.bolts.gap', 'Gap between girder ends');
      if (!(Number.isInteger(+B.minLines) && +B.minLines >= 1)) E('splices.bolts.minLines', 'Minimum bolt lines: a whole number of at least 1.');
      // splices.gam: no longer checked (2026-11-01, SPGAM): kept in the file unchanged but unused; the Splices tab takes the project's load factors
      Object.entries(Q.clr || {}).forEach(([k, v]) => nn(v, `splices.clr.${k}`, `Clearance ${k}`));
      if (!['10', '8'].includes(String(Q.code))) E('splices.code', 'Edition: 10th or 8th.');
      if (Q.plates != null && !Array.isArray(Q.plates)) E('splices.plates', 'Entered splice plates must be a list.'); }
    // added 2026-10-29 (load rating PR): the optional rating factors
    if (p.rating != null) { const Q = p.rating || {};
      [['phiC', 'Condition factor φ_c'], ['phiS', 'System factor φ_s']].forEach(([k, t]) => { if (!(isNum(Q[k]) && Q[k] > 0 && Q[k] <= 1)) E(`rating.${k}`, `${t} must be more than 0 and at most 1.0.`); }); }
    // added 2026-10-30 (welds PR)
    if (p.welds != null) { const Q = p.welds || {};
      pos(Q.Fexx, 'welds.Fexx', 'F_EXX'); if (Q.w !== '' && Q.w != null) pos(Q.w, 'welds.w', 'Fillet weld size');
      // welds.gam: no longer checked (2026-11-01): kept in the file unchanged but unused; the Welds tab takes the project's load factors
      if (!['yes', 'no'].includes(Q.ground)) E('welds.ground', 'Transition butt welds: ground flush yes or no.'); }
    // added 2026-10-30 (report wiring PR): the optional f_ℓ during deck placement
    if (p.constr != null && p.constr.flC != null && !isNum(p.constr.flC)) E('constr.flC', 'f_ℓ during deck placement must be a number (ksi).');
    // added 2026-10-30 (paths PR, SB2-W1): the optional f_ℓ entered for the girder design (Flexure, Rating)
    // custom demands (custom demands PR): the shape only; the rows themselves are checked by the tab (ui/demands.js rowsOf) when that source is used
    if (p.custom != null && (typeof p.custom !== 'object' || Array.isArray(p.custom))) E('custom', 'Custom demands must be an object.');
    else if (p.custom) Object.keys(p.custom).forEach(k => { const m = p.custom[k]; if (!m || typeof m !== 'object' || Array.isArray(m)) { E(`custom.${k}`, `Custom demands (${k}) must be an object.`); return; }
      Object.keys(m).forEach(gk => { const e = m[gk]; if (!e || typeof e !== 'object' || (e.rows != null && !Array.isArray(e.rows)) || (e.sup != null && !Array.isArray(e.sup))) E(`custom.${k}.${gk}`, `Custom demands (${k}, ${gk}): rows and sup must be lists.`); }); });
    if (p.demandSrc != null && (typeof p.demandSrc !== 'object' || Object.values(p.demandSrc).some(v => !['analysis', 'example', 'project', 'custom'].includes(v)))) E('demandSrc', 'Demand source choices must be analysis, example, project or custom.');
    // SFIL (2026-12-02): the drawings' section fills (drawing only: a warning, the drawings use Color for another value)
    if (p.drawings != null && (typeof p.drawings !== 'object' || Array.isArray(p.drawings))) W('drawings', 'Drawing settings must be an object (the drawings use the defaults).');
    else if (p.drawings && p.drawings.fill != null && !['off', 'color', 'hatch', 'both'].includes(p.drawings.fill)) W('drawings.fill', 'Section fills: off, color, hatch or both (the drawings use Color).');
    if (p.flexure != null && p.flexure.fl != null && p.flexure.fl !== '' && !(isNum(p.flexure.fl) && p.flexure.fl >= 0)) E('flexure.fl', 'f_ℓ (Flexure tab) must be a number, 0 or more (ksi).');
    return { errors, warnings };
  }

  /* migrate(obj): an older sbd2.project brought to VERSION (none yet: version 1 is the first). Returns the object. */
  const MIGRATIONS = {};   // e.g. MIGRATIONS[1] = p => { …; p.version = 2; return p; }
  function migrate(obj) {
    let p = obj;
    while (p && p.schema === SCHEMA && typeof p.version === 'number' && p.version < VERSION) {
      const f = MIGRATIONS[p.version]; if (!f) throw new Error(`No migration from version ${p.version}.`);
      p = f(JSON.parse(JSON.stringify(p)));
    }
    if (p && p.schema === SCHEMA && p.version > VERSION) throw new Error(`This file is schema version ${p.version}; this app reads up to version ${VERSION}. Use a newer copy of the app.`);
    return p;
  }

  /* migrateNbList(p): one-time move of the Auto design tab's old "Girder counts to study" list (autodesign.nbList, removed 2026-11-02) to the
     girder count variable (autodesign.vars.nb), which alone decides the counts studied now. Runs on every load (importJSON); acts only on a
     non-blank nbList and clears it, so it happens once and the project then reads as entered. Returns a one-line notice, or ''.
       - vars.nb set to Lock or Range by the user: the list was not read before either (engine/autodesign.js nbList: Lock and Range came first),
         so it is only cleared; nothing else changes.
       - otherwise (vars.nb absent or Auto, where a list replaced the current count ± 1): vars.nb = Range, min = the smallest and max = the
         largest whole count >= 2 in the list (the counts the old reader kept), then the list is cleared. A list that skipped counts (e.g.
         "5, 7") now also studies the counts between: the notice says so.
       - a list with no whole count >= 2 in it was ignored before (blank behaviour, the current count ± 1): only cleared.
     Clearing (not keeping) the list: nothing reads it any more, and a kept list would re-run this on the next load and overwrite a later
     choice of the nb variable (e.g. back to Auto). The list's content lives on in the Range min and max. */
  function migrateNbList(p) {
    const a = p && p.autodesign; if (!a || typeof a !== 'object' || a.nbList == null || String(a.nbList).trim() === '') return '';
    const txt = String(a.nbList).trim(), lst = [...new Set(txt.split(/[\s,;]+/).map(Number).filter(n => n >= 2 && Number.isInteger(n)))].sort((x, y) => x - y);
    a.nbList = '';
    const e = a.vars && a.vars.nb, explicit = e && (e.mode === 'lock' || e.mode === 'range');
    if (explicit || !lst.length) return '';
    const min = lst[0], max = lst[lst.length - 1];
    a.vars = { ...(a.vars || {}), nb: { ...(e || {}), mode: 'range', min, max } };
    return lst.length < max - min + 1 ? `Auto design: the girder counts listed ("${txt}") are now the girder count Range ${min} to ${max}, which also studies ${Array.from({ length: max - min + 1 }, (_, i) => min + i).filter(n => !lst.includes(n)).join(', ')}.` : '';
  }

  /* legacyKind(obj): which older tool wrote obj, or '' (GirderDetail / Steel Bridge Design, PlateLine, ST-Girder). */
  function legacyKind(obj) {
    if (!obj || typeof obj !== 'object') return '';
    if (obj._schema === 'stgirder' || obj._schema === 'stgirder-external-demands') return 'ST-Girder';
    if (obj.app === 'SteelBridgeDesign' || obj.app === 'GirderDetail') return 'GirderDetail';
    if (obj.app === 'PlateLine' || obj.app === 'PlateLine-splices') return 'Preliminary sizing (PlateLine)';
    return '';
  }
  /* importLegacy(obj): an old GirderDetail / Steel Bridge Design, Preliminary sizing or ST-Girder project, through engine/legacy.js
     (window.SBDLegacy; added 2026-10-30): { ok, project, summary, errors, warnings, legacy } or { ok: false, error }. The project keeps
     every field it could not map under project.legacy.unmapped (CLAUDE.md §5). Without engine/legacy.js loaded it reports that. */
  function importLegacy(obj, opt) {
    const k = legacyKind(obj), L = typeof window !== 'undefined' && window.SBDLegacy;
    if (!L) return { ok: false, legacy: k, error: `${k || 'This'} project files cannot be imported: engine/legacy.js is not loaded. The file was not changed.` };
    const r = { ...L.importLegacy(obj, opt), legacy: k };
    if (r.ok && r.project) { const n = migrateBeff(r.project); if (n) { r.notes = [...(r.notes || []), n]; if (r.summary && Array.isArray(r.summary.notes)) r.summary.notes.push(n); } }   // BEFF (2026-11-25)
    return r;
  }

  /* exportJSON(p): the file text (pretty-printed). importJSON(text): { ok, project, errors, warnings, notes } or { ok: false, error }
     (notes: one-line notices of the field migrations run on load, e.g. migrateNbList; [] when none). */
  /* SHO (2026-11-23): the hand-off record P.handoffs (header) is kept off the project's own JSON text. hideRec(p): a handoffs field read
     from a file becomes a hidden property (its value untouched); withRec(p): the object exportJSON writes (p itself when it has no
     record); carryRec(from, to): from's record on to (to's own record removed when from has none). */
  const REC = 'handoffs', hasRec = p => !!p && typeof p === 'object' && Object.prototype.hasOwnProperty.call(p, REC) && p[REC] !== undefined;
  function setRec(p, v) { Object.defineProperty(p, REC, { value: v, enumerable: false, writable: true, configurable: true }); return p; }
  function hideRec(p) { if (hasRec(p) && Object.prototype.propertyIsEnumerable.call(p, REC)) { const v = p[REC]; delete p[REC]; setRec(p, v); } return p; }
  const withRec = p => (hasRec(p) && !Object.prototype.propertyIsEnumerable.call(p, REC) ? Object.assign({}, p, { [REC]: p[REC] }) : p);
  function carryRec(from, to) { if (!to || typeof to !== 'object') return to; if (hasRec(from)) setRec(to, JSON.parse(JSON.stringify(from[REC]))); else if (hasRec(to)) delete to[REC]; return to; }
  function exportJSON(p) { return JSON.stringify(withRec(p), null, 2); }
  function importJSON(text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: `Not a JSON file: ${e.message}` }; }
    if (legacyKind(obj)) return importLegacy(obj);
    if (!obj || obj.schema !== SCHEMA) return { ok: false, error: 'Not a Steel Bridge Design (sbd2) project file.' };
    let p; try { p = migrate(obj); } catch (e) { return { ok: false, error: e.message }; }
    hideRec(p);   // SHO: the hand-off record, kept with the project but off its own JSON text
    const RLm = typeof window !== 'undefined' && window.SBDRolled && window.SBDRolled.migrate;   // ROLL-CAP (2026-11-24): uncapped rolled-shape plates → capped
    const notes = [migrateNbList(p), migrateLineOv(p), RLm ? RLm(p) : '', migrateBeff(p)].filter(Boolean);   // BEFF (2026-11-25): beffOv of each type   // field migrations within version 1 (2026-11-02; SBLO 2026-11-13: per-line values)
    const v = validate(p);
    return { ok: true, project: p, errors: v.errors, warnings: v.warnings, notes };
  }

  /* save(storage, p): writes the project to KEYS.current. Returns true, or false if storage refused (quota, privacy mode). */
  function save(storage, p) {
    try { storage.setItem(KEYS.current, exportJSON(p)); return true; } catch (e) { return false; }
  }
  /* load(storage): { project, errors, warnings, source: 'saved' | 'default', note, noAutosave }. A stored text that cannot be read
     is copied to KEYS.backup + time before the default project is returned, so the next save does not lose it. */
  function load(storage, now) {
    let raw = null;
    try { raw = storage.getItem(KEYS.current); } catch (e) { raw = null; }
    if (raw == null) { const p = defaultProject(); return { project: p, ...validate(p), source: 'default', note: '' }; }
    const r = importJSON(raw);
    if (r.ok) return { project: r.project, errors: r.errors, warnings: r.warnings, source: 'saved', note: '', notes: r.notes };
    const bk = KEYS.backup + (now || new Date().toISOString());
    let kept = true; try { storage.setItem(bk, raw); } catch (e) { kept = false; }
    const p = defaultProject();
    // kept false (storage full): the original key is still untouched; the page must not autosave over it (noAutosave)
    return { project: p, ...validate(p), source: 'default', noAutosave: !kept,
      note: kept ? `The saved project could not be read (${r.error}). It was kept under "${bk}"; a new project was started.`
        : `The saved project could not be read (${r.error}) and could not be backed up (storage full). It is left as it was; autosave is off until you export or save.` };
  }

  /* clientName(P): the owner / client text for the title block, report and drawings: project.owner when not blank, else the selected DOT
     (ownerRules.owner) when it is not AASHTO, else '' (as before the owner card moved to the Project tab). Display only; nothing computed or saved. */
  const clientName = P => { const t = String(((P || {}).project || {}).owner == null ? '' : P.project.owner).trim(), o = ((P || {}).ownerRules || {}).owner;
    return t || (o && o !== 'AASHTO' ? o : ''); };
  window.SBDModel = { isExtGirder, posOf, wsMatch, deckRebar, rebarAt, arTotal, LB_DEF, LB_NEW, hideRec, carryRec, setRec, clientName, SCHEMA, VERSION, KEYS, GRADES, FYW_CAP, webFy, webFyOf, fywMat, capMat, OWNERS, defaultProject, newProject, designLine, typeLines, lineTypes, unassigned, isExtLine, tribBeff, BEFF_TOL, beffOvOf, beffOf, beffBridge, beffBridgeOf, beffBridgeStep, beffStep, migrateBeff, setLines, assignLine, renumberLines, addType, deleteType, atLine, LO_KEYS, lineOv, lineOvEntry, lineOvReset, effective, customAt, migrateLineOv, defaultXs, equalSpacing, defaultStiffeners, defaultFatigue, defaultStuds, defaultFraming, defaultCrossframes, defaultSplices, defaultRating, defaultWelds, WS_GRADES, wsMode, wsOf, netPlates, wsSegments, validate, migrate, migrateNbList, legacyKind, importLegacy, exportJSON, importJSON, save, load };
})();
