/* shared/owner-geometry.js — the owner (DOT) geometry rules of a girder bridge's cross-section and layout, as WARNINGS (window.SharedOwnerGeometry).
   Classic script, no DOM, no state. Needs window.SharedSteps (read at call time). Created 2026-11-30 (OGW; engineer's decisions 2026-11-30:
   every owner geometry rule below is a live warning, never a check: no ratio, status, FAIL or verdict reads it, and no computed result changes).
   Loaded by apps/steel-bridge/index.html (engine/ownergeo.js) and apps/ps-bridge/index.html (engine/ownergeo.js). Tested in Node
   (tests/engine/owner-geometry.test.mjs, sb-owner-geo.test.mjs, psbridge-owner-geo.test.mjs).

   Each rule is written once here: owner, id, manual article (with the edition in EDITION), the limit (value: the ONE place of each number;
   the Steel Bridge app's engine/owners.js rows of the same id keep their copy for its owner-rules data and Auto design, and
   tests/engine/owner-geometry.test.mjs pins every such pair equal), the beam types it applies to, the warning text and the worked-step
   builder. Each app supplies its own geometry G (below). Manual text is paraphrased, never copied.

   Manuals (verified against the text copies of the manuals, 2026-11-30):
     RIDOT    RIDOT Bridge Design Manual (April 2026): 9.4.1.4, 2.2.1.7.
     CTDOT    CTDOT Bridge and Roadway Structures Design Manual (BRSDM), Release 1 (2024), Volume 2: 9.7.1.5, 9.7.1.1, 9.7.1.1.1CT, 2.5.4.1 and
              its commentary C2.5.4.1, 5.12.2.3.1, 2.5.2.6.3, 13.11.2, 2.3.3.3.
     MassDOT  MassDOT LRFD Bridge Manual Part I (Hundredth Anniversary Ed.): 2.3.4.1, 2.3.6.2, 2.3.6.4, 3.6.1.3, 3.5.2.1, 2.3.3.4, 3.5.3.11;
              Part II (April 2024): Dwg. 7.2.1, 7.2.2 (deck thickness by beam spacing), 7.3.6 and 12.0.2 notes 4, 7, 9 (the overhangs and the
              overhanging sidewalk slab the standard details assume).
   Decided by the engineer 2026-11-30 (each rule's `decided`): the CTDOT sidewalk 5 ft measured clear of the curb with the same curb width
   setting (default 6 in) as RIDOT; the CTDOT 28 ft roadway a warning behind the CTDOT setting "State-maintained highway, 2 or more lanes"
   (default on); the CTDOT curb height an advisory with the CTDOT setting "Approach curb reveal" (default 6 in); the CTDOT member depth of a
   prestressed beam = the beam depth only; the MassDOT overhang wording "outside the MassDOT Part II deck tables (max … for <type>): design the
   overhang to AASHTO Section 13 (Part II Dwg 7.3.6)", box and NEBT beams measured from the beam face / top flange edge with the section
   width; MassDOT widths: none.
   Decision (pending engineer review), each rule's `pending`: the bridge curb height taken as the sidewalk thickness; the NEXT overhang from the
   fascia beam centerline; the MassDOT overhanging sidewalk slab depth = total deck + sidewalk thickness; the MassDOT span-to-depth L of a
   continuous span = the span length (the manual: between the dead load contraflexure points; the span is longer: conservative); the AASHTO
   table row of a spread box beam and of a NEXT beam = Precast I-Beams (sdRows).

   G (the app's geometry; lengths ft unless named, thicknesses in):
     { app: 'steel' | 'ps', nb, bays: [S], skewMax (deg, the largest |support skew|),
       kinds: [beam kind of every girder], fams: [library family, PS],   beam kinds: 'steel-i' | 'ps-i' | 'ps-bt' | 'ps-box-spread' |
                                                                          'ps-box-adj' | 'ps-slab-adj' | 'ps-next-f' | 'ps-next-d'
       side: { L, R: { oh (deck overhang, fascia ℄ to deck edge), S (the bay next to it), fascia: { label, line (0-based), kind, fam, d (depth,
               in: steel D + t_ft + t_fb of its shallowest segment; PS the beam depth h), bTop (top flange width, in, or null), w (beam width,
               in, or null), rolled, how } } },
       deck: { cip (a cast-in-place deck), ts (structural), tTot (total), haunch },
       depth: [{ label, kind, L, cont, d (beam / steel depth, in), dO (overall depth with the haunch and the total deck, in, or null; AASHTO
               2.5.2.6.3), dSlab (beam plus the design slab, in; MassDOT 3.6.1.3) }],   span-to-depth items
       sw: { L, R: { w (from the deck edge to the curb face), t } }, curbW (sidewalk curb width), curbH (approach curb reveal),
       ctState (CTDOT: state-maintained highway with 2 or more lanes), road: { Wd, cL, cR, med, NL, roadway, how } | { err } }

   check(owner, G) -> null (no rule of that owner) | { owner, items: [{ id, rule, level: 'warning' | 'advisory', text, step }], warns (the
     items of level warning), notes: [text], steps (ids og.<rule>.<…>) }
   RULES, rules(owner), rule(owner, id), cite(r), ruleNote(r) (its decisions, for the rule tables), EDITION, CURB_W, CURB_H, lanes(w) (N_L of AASHTO LRFD 10th Ed. Art. 3.6.1.1.1, the rule of
   shared/lldf.js geometry), mdDeck(table, S), SD (the rows of AASHTO Table 2.5.2.6.3-1 used here). */
(function () {
  'use strict';
  const St = () => window.SharedSteps;
  const CURB_W = 6, CURB_H = 6;   // in: the sidewalk curb width and the approach curb reveal when none is entered (engineer 2026-11-30)
  const EDITION = { RIDOT: 'RIDOT BDM (April 2026)', CTDOT: 'CTDOT BRSDM Release 1 (2024), Vol. 2', MassDOT: 'MassDOT Bridge Manual (Part I Hundredth Anniversary Ed.; Part II April 2024)' };
  const SHORT = { RIDOT: 'RIDOT BDM', CTDOT: 'CTDOT BRSDM', MassDOT: 'MassDOT Bridge Manual' };
  const KIND = { 'steel-i': 'steel I-girder', 'ps-i': 'prestressed I-beam', 'ps-bt': 'prestressed bulb tee', 'ps-box-spread': 'spread box beam', 'ps-box-adj': 'adjacent box beam',
    'ps-slab-adj': 'adjacent deck unit (slab)', 'ps-next-f': 'NEXT F beam', 'ps-next-d': 'NEXT D beam' };
  const ALL = Object.keys(KIND), ADJ = ['ps-box-adj', 'ps-slab-adj'];
  /* AASHTO LRFD 10th Ed. Table 2.5.2.6.3-1, the rows used (minimum depth including the deck; k L, L in ft, depth in in = 12 k L) */
  const SD = { steelO: { row: 'Steel: overall depth of composite I-beam', s: 0.040, c: 0.032 }, steelI: { row: 'Steel: depth of I-beam portion of composite I-beam', s: 0.033, c: 0.027 },
    psI: { row: 'Prestressed concrete: precast I-beams', s: 0.045, c: 0.040 }, psAdj: { row: 'Prestressed concrete: adjacent box beams', s: 0.030, c: 0.025 },
    psSlab: { row: 'Prestressed concrete: slabs', s: 0.030, c: 0.027, min: 6.5 } };
  /* MassDOT Part II deck thickness tables (design deck thickness, in, by the maximum beam spacing, ft; rows every 0.5 ft from 5.0 to 15.0) */
  const MD_DECK = {
    steel: { dwg: '7.2.1', name: 'steel stringers', t: [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8.5, 9, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13] },
    nebt: { dwg: '7.2.2', name: 'NEBT beams and 36 in / 48 in box beams', t: [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8.5, 8.5, 8.5, 9, 9, 9.5, 10, 10.5] } };
  function mdDeck(tab, S) { const T = MD_DECK[tab]; if (!T || !(S >= 5 - 1e-9) || !(S <= 15 + 1e-9)) return null; const i = Math.ceil((S - 5) / 0.5 - 1e-9); return { Srow: 5 + 0.5 * i, t: T.t[i], dwg: T.dwg, name: T.name }; }
  /* MDTAB (2026-12-10, engineer: "add the owner tables"): the reinforcement columns of the same two drawings (Part II Ch. 7, April 2024; the
     January 2025 Part II has the same sheets), per row: the transverse (primary) bar, bottom and top the same, and the longitudinal bars,
     bottom and top, every bar at 6.0 in. Dwg 7.2.1: #4 from 5'-0" to 6'-6", #5 from 7'-0"; Dwg 7.2.2: #4 from 5'-0" to 7'-0", #5 from 7'-6";
     longitudinal #4 on every row of both. Design assumptions (Dwg 7.2.3): f'c 4 ksi, f_y 60 ksi, Table A4-1 moments, 3 in wearing surface;
     top cover 2 in clear (Dwg 7.1.1). Bar areas: ASTM A615 #4 0.20 in², #5 0.31 in². */
  const MD_BAR_A = { 4: 0.20, 5: 0.31 }, MD_DECK_BARS = { steel: { tr: 4, from: 7.0 }, nebt: { tr: 4, from: 7.5 } };
  /* mdDeckBars(tab, S): the row of the table for the maximum beam spacing S (ft): { Srow, t, dwg, name, s (in), trB, trT, lgB, lgT (bar
     number), aTr, aLg (in² per bar), AsTr, AsLg (in² per ft of each layer) } or null outside 5 ft to 15 ft */
  function mdDeckBars(tab, S) {
    const T = mdDeck(tab, S), B = MD_DECK_BARS[tab]; if (!T || !B) return null;
    const tr = T.Srow >= B.from - 1e-9 ? 5 : B.tr, s = 6.0;
    return Object.assign({}, T, { s, trB: tr, trT: tr, lgB: 4, lgT: 4, aTr: MD_BAR_A[tr], aLg: MD_BAR_A[4], AsTr: MD_BAR_A[tr] * 12 / s, AsLg: MD_BAR_A[4] * 12 / s });
  }
  /* lanes(w): AASHTO LRFD 10th Ed. Art. 3.6.1.1.1, INT(w/12), a 20 to 24 ft roadway two lanes (shared/lldf.js geometry) */
  const lanes = w => (w >= 20 - 1e-9 && w <= 24 + 1e-9 ? 2 : Math.max(1, Math.floor(w / 12)));

  const fin = v => typeof v === 'number' && isFinite(v);
  const SIDE = { L: 'Left', R: 'Right' };
  const has = (G, ks) => (G.kinds || []).some(k => ks.includes(k));
  const sideKind = (G, sd, ks) => { const f = G.side && G.side[sd] && G.side[sd].fascia; return !!(f && ks.includes(f.kind)); };

  /* ---------- the rules ---------- */
  const RULES = [
    // ---- RIDOT BDM (April 2026) ----
    { owner: 'RIDOT', id: 'deck.oh', sec: '9.4.1.4', applies: ALL, value: { half: true, max: 4, maxS: 3, dS: 60 },
      text: 'Deck overhang not more than the least of the fascia girder depth, half the girder spacing and 4 ft (3 ft for steel fascia I-girders less than 5 ft deep); a larger overhang needs State Bridge Engineer approval and a detailed torsional analysis', run: ohRidot },
    { owner: 'RIDOT', id: 'deck.oh06', sec: '9.4.1.4', applies: ['steel-i'], value: 0.6,
      text: 'Steel fascia I-girders: an overhang to girder depth ratio over 0.6 needs State Bridge Engineer approval and a detailed torsional analysis', run: oh06 },
    { owner: 'RIDOT', id: 'br.width', sec: '2.2.1.7', applies: ALL, value: { sw: 5, sh: 4, shBike: 5, lane: 12 },
      text: 'Lanes preferably 12 ft (narrower lanes need State Bridge Engineer approval); shoulders at least 4 ft, 5 ft preferred for a bicycle lane; sidewalks at least 5 ft wide, not counting the curb; a smaller width needs State Bridge Engineer approval', run: widthRidot },
    // RHMIN (2026-12-10, engineer: "they require 2 in min haunch"): the minimum the BDM states with the haunch rule (6.5.1, 9.4.6: "the haunch (2 in minimum)")
    { owner: 'RIDOT', id: 'deck.hmin', sec: '6.5.1, 9.4.6', applies: ALL, value: { min: 2 },
      text: 'Minimum haunch 2 in (top of the girder to the bottom of the slab); a smaller haunch is a deviation from the BDM', run: haunchRidot },
    // ---- CTDOT BRSDM Release 1 (2024), Volume 2 ----
    { owner: 'CTDOT', id: 'deck.oh', sec: 'V2 9.7.1.5', applies: ALL, value: { max: 4 }, decided: 'the member depth of a prestressed beam = the beam depth only',
      text: 'Deck overhang (centerline of the fascia member to the deck edge) should be limited to 4 ft or the depth of the member, whichever is less; over 4 ft needs special forming requirements in the contract documents', run: ohCtdot },
    { owner: 'CTDOT', id: 'sw.min', sec: 'V2 13.11.2', applies: ALL, value: 5, decided: 'the 5 ft measured clear of the curb, with the sidewalk curb width setting (default 6 in) the RIDOT rule uses',
      text: 'Minimum sidewalk width 5 ft', run: swCtdot },
    { owner: 'CTDOT', id: 'deck.min', sec: 'V2 9.7.1.1', applies: ALL, value: { t: 8.5, sac: 0.5 },
      text: 'Minimum cast-in-place deck thickness 8.5 in, the top 0.5 in dead load only', run: deckMinCtdot },
    { owner: 'CTDOT', id: 'deck.hmin', sec: 'V2 9.7.1.1.1CT', applies: ALL, value: { min: 1, bt: 2, reinf: 4, detail: 6 },
      text: 'Minimum haunch 2 in for prestressed bulb tees and 1 in for every other structure type (top of the member, or of the splice plate, to the bottom of the slab); 4 to 6 in reinforced; over 6 in reinforcement detailed by the designer', run: haunchCtdot },
    { owner: 'CTDOT', id: 'nb.min', sec: 'V2 2.5.4.1', applies: ALL, value: 4,
      text: 'A minimum of four stringer lines should be used in a cross section (redundancy)', run: nbCtdot },
    { owner: 'CTDOT', id: 'sp.min', sec: 'V2 C2.5.4.1', applies: ['steel-i'], value: 9,
      text: 'Commentary: the minimum spacing of I-shaped plate girders recommended to be kept at 9 ft', run: spCtdot },
    { owner: 'CTDOT', id: 'skew.butt', sec: 'V2 5.12.2.3.1', applies: ADJ, value: 45,
      text: 'Butted deck units: maximum skew 45°', run: skewButt },
    { owner: 'CTDOT', id: 'sd.mand', sec: 'V2 2.5.2.6.3', applies: ALL, value: {},
      text: 'The span-to-depth criteria of AASHTO 2.5.2.6.3 are mandatory for highway and pedestrian bridges (waived only with CTDOT written approval)', run: sdCtdot },
    { owner: 'CTDOT', id: 'road.28', sec: 'V2 2.3.3.3', applies: ALL, value: 28, decided: 'a warning behind the CTDOT setting "State-maintained highway, 2 or more lanes", default on',
      text: 'A bridge on a State-maintained highway with two or more lanes: clear roadway not less than 28 ft, sidewalks not counted (unless the Commissioner judges less warranted)', run: road28 },
    { owner: 'CTDOT', id: 'curb.h', sec: 'V2 13.11.2', applies: ALL, value: {}, decided: 'an advisory, with the CTDOT setting "Approach curb reveal" (default 6 in): a note when the bridge curb height differs', pending: 'the bridge curb height taken as the sidewalk thickness',
      text: 'Sidewalk curb height on the structure to match the exposed height of the approach curbing; 6 in where the approaches have no curb', run: curbCtdot },
    // ---- MassDOT Bridge Manual ----
    { owner: 'MassDOT', id: 'skew.std', sec: '2.3.4.1', applies: ALL, value: { std: 40, big: 50 },
      text: 'Standard details usable as is up to 40° skew (beyond, they may need modification); over about 50°, acute-corner, thermal twist and diaphragm fatigue problems need special attention', run: skewMass },
    { owner: 'MassDOT', id: 'skew.ps45', sec: '2.3.6.2, 2.3.6.4', applies: ['ps-box-adj', 'ps-slab-adj', 'ps-box-spread', 'ps-bt'], value: 45,
      text: 'Adjacent deck and box beams (2.3.6.2) and spread deck, spread box, NEBT and NEDBT beams (2.3.6.4) are not recommended for skews over 45°', run: skew45 },
    { owner: 'MassDOT', id: 'sd.ratio', sec: '3.6.1.3', applies: ['steel-i'], value: { st: 30, tot: 25, pref: 21 },
      text: 'Steel rolled beams and plate girders: span to overall depth (beam plus design slab) preferably not over 21, not over 25 for most conventional bridges, and the steel section alone not over 30', run: sdMass },
    { owner: 'MassDOT', id: 'deck.tab', sec: '3.5.2.1; Part II Dwg. 7.2.1, 7.2.2', applies: ['steel-i', 'ps-box-spread', 'ps-bt'], value: { lo: 5, hi: 15 },
      text: 'Deck slab thickness and reinforcement by the Part II Chapter 7 tables (beam spacing 5 ft to 15 ft); outside them, the deck designed by AASHTO 9.7.3', run: deckMass },
    { owner: 'MassDOT', id: 'sw.ubiu', sec: '2.3.3.4', applies: ALL, value: 12,
      text: 'The under bridge inspection unit reaches over a sidewalk at most 12 ft wide from the curb', run: ubiu },
    { owner: 'MassDOT', id: 'oh.tab', sec: 'Part II Dwg. 7.3.6, 12.0.2', applies: ['steel-i', 'ps-box-spread', 'ps-bt', 'ps-next-f', 'ps-next-d'], value: { steel: 3, box: 2.5, nebt: 2, next: 3.5 },
      decided: 'the wording "outside the MassDOT Part II deck tables … design the overhang to AASHTO Section 13 (Part II Dwg 7.3.6)"; box and NEBT measured from the beam face / top flange edge with the section width', pendingNote: 'the NEXT overhang taken from the fascia beam centerline (said in its text)',
      text: 'The standard overhang reinforcement assumes overhangs up to 3\'-0" (steel stringers, from the fascia centerline), 2\'-6" (box beams, from the outside face), 2\'-0" (NEBT, from the top flange edge) and 3\'-6" (NEXT); beyond them the overhang is designed to AASHTO Section 13', run: ohMass },
    { owner: 'MassDOT', id: 'sw.slab', sec: 'Part II Dwg. 12.0.2', applies: ALL, value: 11, pending: 'the sidewalk slab depth taken as the total deck plus the sidewalk thickness',
      text: 'Minimum depth of the overhanging sidewalk slab 11 in', run: swSlab },
    { owner: 'MassDOT', id: 'sw.ext', sec: '3.5.3.11', applies: ['steel-i'], value: 0, steelOnly: true,
      text: 'Exterior beam under a sidewalk: the two live-load cases of 3.5.3.11 (Steel Bridge applies both: Case I in the distribution factors, Case II as a Strength II flexure and shear check; a note)', run: swExt }   // MDSW2 (2026-12-15): was a warning
  ];

  /* ---------- the rule builders: run(r, G, C) with C = { w (SharedSteps.work), n, warn(id, text, step), adv(id, text, step), note(text), ref } ---------- */
  function fascia(G, sd) { const q = G.side && G.side[sd]; return q && q.fascia && fin(q.fascia.d) && fin(+q.oh) ? q : null; }
  function ohRidot(r, G, C) {
    const v = r.value, n = C.n;
    ['L', 'R'].forEach(sd => { const q = fascia(G, sd); if (!q) { C.note(`${SIDE[sd]} overhang: not checked (no fascia girder depth).`); return; }
      const F = q.fascia, d = F.d / 12, steel = F.kind === 'steel-i', l4 = steel && d < v.dS / 12 - 1e-9 ? v.maxS : v.max, S = +q.S, lim = Math.min(d, v.half && fin(S) ? S / 2 : Infinity, l4), o = +q.oh, warn = o > lim + 1e-9, nm = SIDE[sd], id = `ridot.oh.${sd}`;
      C.w.add({ id: id + '.d', label: `${nm} fascia girder depth: ${F.label} on line G${F.line + 1}${F.how ? ` (${F.how})` : ''}`, sym: 'd', eq: '', sub: '', value: F.d, unit: 'in', d: 3, ref: C.ref, note: `d = ${n(d, 3)} ft.` });
      C.w.add({ id: id + '.l4', label: `${nm}: the fixed limit, 4 ft (3 ft for a steel fascia I-girder less than 5 ft deep; ${steel ? `steel, d = ${n(d, 3)} ft ${d < 5 - 1e-9 ? '<' : '≥'} 5 ft` : `${KIND[F.kind] || 'concrete beam'}: 4 ft`})`, sym: 'L_{4}', eq: '', sub: '', value: l4, unit: 'ft', d: 2, ref: C.ref });
      C.w.add({ id: id + '.lim', label: `${nm} overhang limit: the least of d, S/2 and L_4`, sym: 'o_{lim}', eq: '\\min\\left(d, \\frac{S}{2}, L_{4}\\right)', sub: `\\min\\left(${n(d, 3)}, \\frac{${n(S, 3)}}{2}, ${n(l4, 2)}\\right)`, value: lim, unit: 'ft', d: 3, ref: C.ref, note: `S = ${n(S, 3)} ft, the bay next to the fascia girder.` });
      C.w.add({ id: id + '.chk', label: `${nm} overhang o = ${n(o, 3)} ft against o_lim: ${warn ? 'WARNING' : 'within the limit'}`, sym: 'o', eq: `${warn ? '\\gt' : '\\le'} o_{lim}`, sub: `${n(o, 3)} ${warn ? '\\gt' : '\\le'} ${n(lim, 3)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn, note: 'A warning only: a larger overhang needs State Bridge Engineer approval and a detailed torsional analysis.' });
      if (warn) C.warn(id, `${nm} deck overhang ${n(o, 2)} ft is more than the RIDOT limit min(d, S/2, ${n(l4, 0)} ft) = min(${n(d, 2)}, ${n(S / 2, 2)}, ${n(l4, 0)}) = ${n(lim, 2)} ft (${C.cite}): State Bridge Engineer approval and a detailed torsional analysis are needed.`, C.pre + id + '.chk');
      q._ridot = { d, lim, l4 }; });
  }
  function oh06(r, G, C) {
    const n = C.n, lim6 = r.value;
    ['L', 'R'].forEach(sd => { const q = fascia(G, sd); if (!q || q.fascia.kind !== 'steel-i') return;
      const d = q.fascia.d / 12, o = +q.oh, x = o / d, warn = x > lim6 + 1e-9, nm = SIDE[sd], id = `ridot.oh06.${sd}`;
      C.w.add({ id, label: `${nm} overhang to fascia girder depth (steel fascia I-girder): ${warn ? 'WARNING' : 'within the limit'}`, sym: '\\frac{o}{d}', eq: `${warn ? '\\gt' : '\\le'} ${n(lim6, 1)}`, sub: `\\frac{${n(o, 3)}}{${n(d, 3)}} = ${n(x, 3)} ${warn ? '\\gt' : '\\le'} ${n(lim6, 1)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn,
        note: `d = ${n(q.fascia.d, 3)} in = ${n(d, 3)} ft, the depth of the overhang limit's step. A warning only: over 0.6 needs State Bridge Engineer approval and a detailed torsional analysis.` });
      if (warn) C.warn(id, `${nm} overhang to fascia girder depth o/d = ${n(o, 2)}/${n(d, 2)} = ${n(x, 2)} is over ${n(lim6, 1)} (${C.cite}): State Bridge Engineer approval and a detailed torsional analysis are needed.`, C.pre + id); });
  }
  /* the sidewalk clear width w_sw − c_w/12 (the apps' sidewalk width runs from the deck edge to the curb face: it includes the curb) */
  function swClear(G, sd, C, id, min, who, tail) {
    const s = (G.sw || {})[sd]; if (!s || !(+s.w > 0)) return;
    const n = C.n, cw = fin(G.curbW) && G.curbW >= 0 ? G.curbW : CURB_W, c = +s.w - cw / 12, warn = c < min - 1e-9;
    C.w.add({ id, label: `${SIDE[sd]} sidewalk clear width, not counting the curb, against the ${n(min, 0)} ft minimum: ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 'w_{c}', eq: 'w_{sw} - \\frac{c_{w}}{12}', sub: `${n(+s.w, 3)} - \\frac{${n(cw, 2)}}{12}`, value: c, unit: 'ft', d: 3, ref: C.ref, ok: !warn,
      note: `w_sw = the entered sidewalk width, from the deck edge to the sidewalk's curb face (it includes the curb); c_w = the sidewalk curb width (setting; blank: ${CURB_W} in). A warning only.` });
    if (warn) C.warn(id, `${SIDE[sd]} sidewalk clear width ${n(+s.w, 2)} ft − ${n(cw, 2)} in curb = ${n(c, 2)} ft is less than the ${who} minimum ${n(min, 0)} ft, not counting the curb (${C.cite})${tail}`, C.pre + id);
  }
  function road(G, C, id) {
    const R = G.road; if (!R || R.err) { C.note(`Roadway width: not derived (${R && R.err ? R.err : 'no deck edges'}).`); return null; }
    const n = C.n, Wcc = R.Wd - R.cL - R.cR - (R.med || 0);
    C.w.add({ id, label: `Curb-to-curb roadway width${R.med ? ' (the raised median deducted)' : ''}`, sym: 'W_{cc}', eq: `W - c_{L} - c_{R}${R.med ? ' - w_{med}' : ''}`, sub: `${n(R.Wd, 3)} - ${n(R.cL, 3)} - ${n(R.cR, 3)}${R.med ? ` - ${n(R.med, 3)}` : ''}`, value: Wcc, unit: 'ft', d: 3, ref: C.ref,
      note: `c = the curb face of each side from its deck edge: the sidewalk's curb face where there is a sidewalk, else the deck edge element's traffic face${R.how ? ` (${R.how})` : ''}.` });
    return Wcc;
  }
  function widthRidot(r, G, C) {
    const v = r.value, n = C.n;
    ['L', 'R'].forEach(sd => swClear(G, sd, C, `ridot.sw.${sd}`, v.sw, 'RIDOT', ': State Bridge Engineer approval is needed.'));
    const Wcc = road(G, C, 'ridot.wcc');
    if (Wcc != null) { const NL = G.road.NL, sh = (Wcc - NL * v.lane) / 2, warn = sh < v.sh - 1e-9;
      C.w.add({ id: 'ridot.sh', label: `Shoulder width derived from N_L = ${NL} design lanes of 12 ft (lanes not an input), against the ${n(v.sh, 0)} ft minimum: ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 's', eq: '\\frac{W_{cc} - N_{L}(12)}{2}', sub: `\\frac{${n(Wcc, 3)} - ${NL}(12)}{2}`, value: sh, unit: 'ft', d: 3, ref: C.ref, ok: !warn,
        note: `Derived, not entered: N_L = the app's design lane count (AASHTO LRFD 10th Ed. Art. 3.6.1.1.1, on the ${n(G.road.roadway, 2)} ft roadway between the live-load traffic faces), each lane taken as the preferred 12 ft, which may differ from the actual striping. ${v.shBike} ft is preferred for a bicycle lane. A warning only.` });
      if (warn) C.warn('ridot.sh', `Shoulder width (W_cc − N_L × 12 ft)/2 = (${n(Wcc, 2)} − ${NL} × 12)/2 = ${n(sh, 2)} ft is less than the RIDOT minimum ${n(v.sh, 0)} ft (${v.shBike} ft preferred for a bicycle lane) (${C.cite}). Derived from ${NL} design lanes of 12 ft, which may differ from the actual striping.`, C.pre + 'ridot.sh');
      else if (sh < v.shBike - 1e-9) C.note(`Shoulder width ${n(sh, 2)} ft (derived from ${NL} lanes of 12 ft): at least the ${n(v.sh, 0)} ft minimum; ${v.shBike} ft is preferred for a bicycle lane (${C.cite}).`); }
    C.note(`Lanes: ${v.lane} ft preferred; lanes narrower than ${v.lane} ft need State Bridge Engineer approval (${C.cite}). Informational: the lane widths are not an input of this app (not checked).`);
  }
  function ohCtdot(r, G, C) {
    const n = C.n, mx = r.value.max;
    ['L', 'R'].forEach(sd => { const q = fascia(G, sd); if (!q) { C.note(`${SIDE[sd]} overhang: not checked (no fascia member depth).`); return; }
      const F = q.fascia, d = F.d / 12, o = +q.oh, lim = Math.min(mx, d), warn = o > lim + 1e-9, nm = SIDE[sd], id = `ct.oh.${sd}`;
      C.w.add({ id, label: `${nm} overhang against the lesser of 4 ft and the depth of the fascia member (${F.label}, d = ${n(F.d, 3)} in${F.kind === 'steel-i' ? ', steel depth' : ', the beam depth only (decided by the engineer 2026-11-30)'}): ${warn ? 'WARNING' : 'within the limit'}`, sym: 'o', eq: `${warn ? '\\gt' : '\\le'} \\min(4, d)`, sub: `${n(o, 3)} ${warn ? '\\gt' : '\\le'} \\min(4, ${n(d, 3)}) = ${n(lim, 3)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn,
        note: 'Overhang from the centerline of the fascia member to the deck edge. A warning only ("should").' });
      if (warn) C.warn(id, `${nm} deck overhang ${n(o, 2)} ft is more than the CTDOT limit min(4 ft, member depth ${n(d, 2)} ft) = ${n(lim, 2)} ft (${C.cite})${o > mx + 1e-9 ? '; over 4 ft the contract documents need special forming requirements against fascia rotation during the deck placement' : ''}.`, C.pre + id); });
  }
  function swCtdot(r, G, C) { ['L', 'R'].forEach(sd => swClear(G, sd, C, `ct.sw.${sd}`, r.value, 'CTDOT', '.')); }
  function deckMinCtdot(r, G, C) {
    const D = G.deck || {}; if (!D.cip || !(+D.tTot > 0)) { C.note(`Deck thickness (${C.cite}): not applicable (no cast-in-place deck).`); return; }
    const n = C.n, t = +D.tTot, warn = t < r.value.t - 1e-9;
    C.w.add({ id: 'ct.deck', label: `Cast-in-place deck thickness (total, the top ${n(r.value.sac, 1)} in dead load only) against ${n(r.value.t, 1)} in: ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 't_{deck}', eq: `${warn ? '\\lt' : '\\ge'} ${n(r.value.t, 1)}`, sub: `${n(t, 3)} ${warn ? '\\lt' : '\\ge'} ${n(r.value.t, 1)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn, note: 'A warning only.' });
    if (warn) C.warn('ct.deck', `Deck thickness ${n(t, 2)} in is less than the CTDOT minimum ${n(r.value.t, 1)} in (the top ${n(r.value.sac, 1)} in dead load only) (${C.cite}).`, C.pre + 'ct.deck');
  }
  function haunchCtdot(r, G, C) {
    const D = G.deck || {}; if (!D.cip) return;
    const n = C.n, v = r.value, h = +D.haunch, bt = has(G, ['ps-bt']), min = bt ? v.bt : v.min; if (!fin(h)) return;
    const warn = h < min - 1e-9;
    C.w.add({ id: 'ct.haunch', label: `Haunch against the minimum ${n(min, 0)} in (${bt ? 'prestressed bulb tee' : 'structure types other than bulb tees'}): ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 'h', eq: `${warn ? '\\lt' : '\\ge'} ${n(min, 1)}`, sub: `${n(h, 3)} ${warn ? '\\lt' : '\\ge'} ${n(min, 1)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn,
      note: 'The entered haunch (top of the member, or of the splice plate, to the bottom of the slab). A warning only.' });
    if (warn) C.warn('ct.haunch', `Haunch ${n(h, 2)} in is less than the CTDOT minimum ${n(min, 0)} in (${bt ? 'prestressed bulb tee' : 'this structure type'}) (${C.cite}).`, C.pre + 'ct.haunch');
    else if (h > v.detail + 1e-9) C.adv('ct.haunch.r', `Haunch ${n(h, 2)} in is over ${v.detail} in: its reinforcement is detailed by the designer (${C.cite}).`, C.pre + 'ct.haunch');
    else if (h >= v.reinf - 1e-9) C.adv('ct.haunch.r', `Haunch ${n(h, 2)} in is ${v.reinf} in to ${v.detail} in: it is to be reinforced (${C.cite}).`, C.pre + 'ct.haunch');
  }
  /* haunchRidot (RHMIN, 2026-12-10): the entered haunch against the RIDOT minimum (2 in); a warning, listed in the owner approvals / waivers */
  function haunchRidot(r, G, C) {
    const D = G.deck || {}; if (!D.cip) return;
    const n = C.n, min = r.value.min, h = +D.haunch; if (!fin(h)) return;
    const warn = h < min - 1e-9;
    C.w.add({ id: 'ridot.haunch', label: `Haunch against the RIDOT minimum ${n(min, 0)} in: ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 'h', eq: `${warn ? '\\lt' : '\\ge'} ${n(min, 1)}`, sub: `${n(h, 3)} ${warn ? '\\lt' : '\\ge'} ${n(min, 1)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn,
      note: 'The entered haunch (top of the girder to the bottom of the slab). RIDOT takes the haunch as zero in the composite section properties and counts it as dead load (BDM 6.5.1). A warning only.' });
    if (warn) C.warn('ridot.haunch', `Haunch ${n(h, 2)} in is less than the RIDOT minimum ${n(min, 0)} in (${C.cite}).`, C.pre + 'ridot.haunch');
  }
  function nbCtdot(r, G, C) {
    const n = G.nb, warn = !(n >= r.value);
    C.w.add({ id: 'ct.nb', label: `Girder lines in the cross section against ${r.value}: ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 'N_{b}', eq: `${warn ? '\\lt' : '\\ge'} ${r.value}`, sub: `${n} ${warn ? '\\lt' : '\\ge'} ${r.value}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn, note: 'A warning only ("should", for redundancy).' });
    if (warn) C.warn('ct.nb', `${n} girder lines: CTDOT asks for at least ${r.value} stringer lines for redundancy (${C.cite}).`, C.pre + 'ct.nb');
  }
  function spCtdot(r, G, C) {
    if (!has(G, ['steel-i']) || G.rolledOnly) return; const n = C.n, B = (G.bays || []).filter(fin); if (!B.length) return;
    const s = Math.min(...B), warn = s < r.value - 1e-9;
    C.w.add({ id: 'ct.sp', label: `Smallest plate girder spacing against ${r.value} ft (commentary recommendation): ${warn ? 'ADVISORY' : 'at least the recommendation'}`, sym: 'S_{min}', eq: `${warn ? '\\lt' : '\\ge'} ${r.value}`, sub: `${n(s, 3)} ${warn ? '\\lt' : '\\ge'} ${r.value}`, value: warn ? 'ADVISORY' : 'OK', unit: '', ref: C.ref, ok: !warn, note: 'Commentary (C2.5.4.1), advisory only.' });
    if (warn) C.adv('ct.sp', `Smallest girder spacing ${n(s, 2)} ft is under the ${r.value} ft CTDOT recommends for I-shaped plate girders (commentary, advisory) (${C.cite}).`, C.pre + 'ct.sp');
  }
  function skewOver(G, C, id, lim, what, txt, adv) {
    const k = +G.skewMax; if (!fin(k)) return; const n = C.n, warn = k > lim + 1e-9;
    C.w.add({ id, label: `Largest support skew against ${lim}° (${what}): ${warn ? (adv ? 'ADVISORY' : 'WARNING') : 'within'}`, sym: '\\theta_{max}', eq: `${warn ? '\\gt' : '\\le'} ${lim}`, sub: `${n(k, 2)} ${warn ? '\\gt' : '\\le'} ${lim}`, value: warn ? (adv ? 'ADVISORY' : 'WARNING') : 'OK', unit: '', ref: C.ref, ok: !warn, note: adv ? 'Advisory only.' : 'A warning only.' });
    if (warn) (adv ? C.adv : C.warn)(id, `Largest support skew ${n(k, 1)}° is over ${lim}°: ${txt} (${C.cite}).`, C.pre + id);
  }
  function skewButt(r, G, C) { skewOver(G, C, 'ct.skew', r.value, 'butted deck units', 'the maximum skew for butted deck units', false); }
  function skewMass(r, G, C) {
    const k = +G.skewMax; if (!fin(k)) return;
    if (k > r.value.big + 1e-9) skewOver(G, C, 'md.skew', r.value.big, 'large skew', 'acute corners, thermal twisting and diaphragm connection fatigue need special attention; consider an alternate beam layout', false);
    else skewOver(G, C, 'md.skew', r.value.std, 'the standard details', 'the standard details (Parts II and III) may need modification', true);
  }
  function skew45(r, G, C) {
    const fams = G.fams || [], ok = has(G, ['ps-box-adj', 'ps-slab-adj', 'ps-box-spread']) || fams.includes('nebt') || fams.includes('nedbt'); if (!ok) return;
    skewOver(G, C, 'md.skew45', r.value, 'adjacent, spread box and NEBT / NEDBT beams', 'these beams are not recommended over 45° (warping at the bearings; construction problems)', false);
  }
  /* AASHTO 2.5.2.6.3 rows of a depth item q (CTDOT: mandatory) */
  function sdRows(q) {
    const k = q.kind, c = q.cont, rows = [];
    const add = (T, have, sym) => { const f = c ? T.c : T.s, need = Math.max(f * q.L * 12, T.min || 0); rows.push({ row: T.row, k: f, need, have, sym, min: T.min || 0, ok: have >= need - 1e-9 }); };
    if (k === 'steel-i') { if (fin(q.dO)) add(SD.steelO, q.dO, 'd_{o}'); add(SD.steelI, q.d, 'd_{s}'); }
    else if (k === 'ps-box-adj') add(SD.psAdj, fin(q.dO) ? q.dO : q.d, 'd');
    else if (k === 'ps-slab-adj') add(SD.psSlab, fin(q.dO) ? q.dO : q.d, 'd');
    else add(SD.psI, fin(q.dO) ? q.dO : q.d, 'd');
    return rows;
  }
  function sdCtdot(r, G, C) {
    const n = C.n; (G.depth || []).forEach((q, i) => { if (!(q.L > 0) || !fin(q.d)) return;
      sdRows(q).forEach((z, j) => { const id = `ct.sd.${i}.${j}`, warn = !z.ok;
        C.w.add({ id, label: `${q.label}: ${z.row} (${q.cont ? 'continuous' : 'simple'} span, L = ${n(q.L, 2)} ft): ${warn ? 'WARNING' : 'meets'}`, sym: `${z.k}L(12)`, eq: `\\le ${z.sym}`, sub: `${z.k}(${n(q.L, 2)})(12) = ${n(z.need, 2)}\\ \\text{in}\\ ${warn ? '\\gt' : '\\le'}\\ ${n(z.have, 2)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: `${C.ref}; AASHTO LRFD 10th Ed. Table 2.5.2.6.3-1`, ok: !warn,
          note: `CTDOT makes the table mandatory (a waiver needs CTDOT written approval). A warning here, not a check.${z.min ? ` Not less than ${z.min} in.` : ''}` });
        if (warn) C.warn(id, `${q.label}: ${z.row.toLowerCase()} ${n(z.have, 2)} in is less than ${z.k}L = ${n(z.need, 2)} in (AASHTO Table 2.5.2.6.3-1, ${q.cont ? 'continuous' : 'simple'} span ${n(q.L, 2)} ft), mandatory for CTDOT unless waived in writing (${C.cite}).`, C.pre + id); }); });
  }
  function road28(r, G, C) {
    if (G.ctState === false) { C.note(`Roadway width (${C.cite}): not applied (setting: not a State-maintained highway with 2 or more lanes).`); return; }
    const n = C.n, Wcc = road(G, C, 'ct.wcc'); if (Wcc == null) return; const warn = Wcc < r.value - 1e-9;
    C.w.add({ id: 'ct.road', label: `Clear roadway width (sidewalks not counted) against ${r.value} ft (State-maintained highway, 2 or more lanes: setting): ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 'W_{cc}', eq: `${warn ? '\\lt' : '\\ge'} ${r.value}`, sub: `${n(Wcc, 3)} ${warn ? '\\lt' : '\\ge'} ${r.value}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn, note: 'Decided by the engineer 2026-11-30: a warning behind the CTDOT setting "State-maintained highway, 2 or more lanes" (default on).' });
    if (warn) C.warn('ct.road', `Clear roadway ${n(Wcc, 2)} ft is less than the ${r.value} ft CTDOT requires on a State-maintained highway with 2 or more lanes, sidewalks not counted (${C.cite}; the setting "State-maintained highway, 2 or more lanes" is on).`, C.pre + 'ct.road');
  }
  function curbCtdot(r, G, C) {
    const n = C.n, ch = fin(G.curbH) && G.curbH > 0 ? G.curbH : CURB_H;
    ['L', 'R'].forEach(sd => { const s = (G.sw || {})[sd]; if (!s || !(+s.w > 0) || !fin(+s.t)) return; const t = +s.t, diff = Math.abs(t - ch) > 1e-6, id = `ct.curb.${sd}`;
      C.w.add({ id, label: `${SIDE[sd]} bridge curb height (the sidewalk thickness) against the approach curb reveal (CTDOT setting): ${diff ? 'ADVISORY' : 'matches'}`, sym: 'h_{c}', eq: `${diff ? '\\ne' : '='} h_{app}`, sub: `${n(t, 2)} ${diff ? '\\ne' : '='} ${n(ch, 2)}`, value: diff ? 'ADVISORY' : 'OK', unit: '', ref: C.ref, ok: !diff, note: 'Decided by the engineer 2026-11-30: an advisory with the setting "Approach curb reveal" (default 6 in). Decision pending engineer review: the bridge curb height taken as the sidewalk thickness.' });
      if (diff) C.adv(id, `${SIDE[sd]} bridge curb height ${n(t, 2)} in (the sidewalk thickness) differs from the approach curb reveal ${n(ch, 2)} in (CTDOT setting; 6 in where the approaches have no curb): the curb on the structure should match the approach curbing (${C.cite}).`, C.pre + id); });
  }
  function sdMass(r, G, C) {
    const n = C.n, v = r.value; (G.depth || []).forEach((q, i) => { if (q.kind !== 'steel-i' || !(q.L > 0) || !fin(q.d)) return; const id = `md.sd.${i}`, Lin = q.L * 12;
      const dB = fin(q.dSlab) ? q.dSlab : q.dO, xo = fin(dB) ? Lin / dB : null, xs = Lin / q.d, wO = xo != null && xo > v.tot + 1e-9, pO = xo != null && !wO && xo > v.pref + 1e-9, wS = xs > v.st + 1e-9;
      if (xo != null) C.w.add({ id: id + '.o', label: `${q.label}: span to overall depth (beam plus design slab), L = ${n(q.L, 2)} ft: ${wO ? 'WARNING (over 25)' : pO ? 'ADVISORY (over the preferred 21)' : 'within'}`, sym: '\\frac{L}{d_{o}}', eq: '', sub: `\\frac{${n(q.L, 2)}(12)}{${n(dB, 2)}}`, value: xo, unit: '', d: 2, ref: C.ref, ok: !wO,
        note: `d_o = the beam depth plus the design (structural) slab = ${n(dB, 2)} in. Preferably not over ${v.pref}; not over ${v.tot} for most conventional bridges.${q.cont ? ' Continuous: the manual takes L between the dead load contraflexure points; the span length is used here (conservative; Decision pending engineer review).' : ''}` });
      C.w.add({ id: id + '.s', label: `${q.label}: span to steel section depth: ${wS ? 'WARNING (over 30)' : 'within'}`, sym: '\\frac{L}{d_{s}}', eq: `${wS ? '\\gt' : '\\le'} ${v.st}`, sub: `\\frac{${n(q.L, 2)}(12)}{${n(q.d, 2)}} = ${n(xs, 2)}`, value: wS ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !wS });
      if (wO) C.warn(id + '.o', `${q.label}: span to overall depth L/d_o = ${n(Lin, 1)}/${n(dB, 2)} = ${n(xo, 1)} is over ${v.tot} (MassDOT: preferably ${v.pref} or less) (${C.cite}).`, C.pre + id + '.o');
      else if (pO) C.adv(id + '.o', `${q.label}: span to overall depth L/d_o = ${n(xo, 1)} is over the preferred ${v.pref} (not over ${v.tot}) (${C.cite}).`, C.pre + id + '.o');
      if (wS) C.warn(id + '.s', `${q.label}: span to steel section depth L/d_s = ${n(Lin, 1)}/${n(q.d, 2)} = ${n(xs, 1)} is over ${v.st} (${C.cite}).`, C.pre + id + '.s'); });
  }
  function deckMass(r, G, C) {
    const D = G.deck || {}; if (!D.cip || !(+D.ts > 0)) return; const n = C.n, B = (G.bays || []).filter(fin); if (!B.length) return;
    const steel = has(G, ['steel-i']); if (!steel && !has(G, ['ps-box-spread']) && !(G.fams || []).includes('nebt')) return;   // Dwg. 7.2.2: NEBT and the 36 / 48 in box beams only
    const tab = steel ? 'steel' : 'nebt', S = Math.max(...B), T = mdDeck(tab, S);
    if (!T) { C.w.add({ id: 'md.deck', label: `Largest beam spacing S = ${n(S, 2)} ft is outside the Part II deck tables (5 ft to 15 ft)`, sym: 'S', eq: '', sub: '', value: S, unit: 'ft', d: 2, ref: C.ref, note: 'The deck is designed by AASHTO LRFD 9.7.3 (Table A4-1 moments), not by the tables (3.5.2.1).' });
      C.adv('md.deck', `Largest beam spacing ${n(S, 2)} ft is outside the Part II deck tables (5 ft to 15 ft): design the deck slab by AASHTO 9.7.3 (${C.cite}).`, C.pre + 'md.deck'); return; }
    const t = +D.ts, warn = t < T.t - 1e-9;
    C.w.add({ id: 'md.deck', label: `Deck thickness against Part II Dwg. ${T.dwg} (${T.name}), the row for a maximum spacing of ${n(T.Srow, 1)} ft (S = ${n(S, 2)} ft): ${warn ? 'WARNING' : 'at least the table'}`, sym: 't_{s}', eq: `${warn ? '\\lt' : '\\ge'} t_{tab}`, sub: `${n(t, 2)} ${warn ? '\\lt' : '\\ge'} ${n(T.t, 1)}`, value: warn ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !warn, note: 'The design (structural) deck thickness against the table\'s design deck thickness. A warning only.' });
    if (warn) C.warn('md.deck', `Deck thickness ${n(t, 2)} in is less than the ${n(T.t, 1)} in of MassDOT Part II Dwg. ${T.dwg} for beam spacing up to ${n(T.Srow, 1)} ft (S = ${n(S, 2)} ft) (${C.cite}).`, C.pre + 'md.deck');
  }
  function ubiu(r, G, C) {
    const n = C.n; ['L', 'R'].forEach(sd => { const s = (G.sw || {})[sd]; if (!s || !(+s.w > r.value + 1e-9)) return; const id = `md.ubiu.${sd}`;
      C.w.add({ id, label: `${SIDE[sd]} sidewalk width against the ${r.value} ft reach of the under bridge inspection unit: ADVISORY`, sym: 'w_{sw}', eq: `\\gt ${r.value}`, sub: `${n(+s.w, 2)} \\gt ${r.value}`, value: 'ADVISORY', unit: '', ref: C.ref, ok: false, note: 'Advisory only (inspection access).' });
      C.adv(id, `${SIDE[sd]} sidewalk ${n(+s.w, 2)} ft is wider than the ${r.value} ft the under bridge inspection unit can reach over from the curb: plan the inspection access (${C.cite}).`, C.pre + id); });
  }
  function ohMass(r, G, C) {
    const n = C.n, v = r.value;
    ['L', 'R'].forEach(sd => { const q = fascia(G, sd); if (!q) return; const F = q.fascia, o = +q.oh, nm = SIDE[sd], id = `md.oh.${sd}`; let x, lim, how, ty;
      if (F.kind === 'steel-i') { x = o; lim = v.steel; how = 'from the fascia stringer centerline'; ty = 'steel stringers'; }
      else if (F.kind === 'ps-box-spread' && fin(F.w)) { x = o - F.w / 24; lim = v.box; how = `from the outside face of the box (o − w/2, w = ${n(F.w, 2)} in)`; ty = 'box beams'; }
      else if (F.fam === 'nebt' && fin(F.bTop)) { x = o - F.bTop / 24; lim = v.nebt; how = `from the outside edge of the top flange (o − b_f/2, b_f = ${n(F.bTop, 2)} in)`; ty = 'NEBT beams'; }
      else if (F.kind === 'ps-next-f' || F.kind === 'ps-next-d') { x = o; lim = v.next; how = 'from the fascia beam centerline (Decision pending engineer review)'; ty = 'NEXT beams'; }
      else return;
      const over = x > lim + 1e-9;
      C.w.add({ id, label: `${nm} overhang ${how} against the ${n(lim, 1)} ft the Part II overhang tables assume: ${over ? 'outside the tables' : 'within'}`, sym: 'o_{t}', eq: `${over ? '\\gt' : '\\le'} ${n(lim, 1)}`, sub: `${n(x, 3)} ${over ? '\\gt' : '\\le'} ${n(lim, 1)}`, value: over ? 'WARNING' : 'OK', unit: '', ref: C.ref, ok: !over, note: 'Decided by the engineer 2026-11-30: the wording and, for box and NEBT beams, the measure from the beam face / top flange edge with the section width. A warning only.' });
      if (over) C.warn(id, `${nm} overhang ${n(x, 2)} ft (${how}) is outside the MassDOT Part II deck tables (max ${n(lim, 1)} ft for ${ty}): design the overhang to AASHTO Section 13 (Part II Dwg 7.3.6).`, C.pre + id); });
  }
  function swSlab(r, G, C) {
    const n = C.n, D = G.deck || {};
    ['L', 'R'].forEach(sd => { const s = (G.sw || {})[sd], q = G.side && G.side[sd]; if (!s || !(+s.w > 0) || !fin(+s.t) || !q || !(+q.oh > 0)) return;
      const dk = +D.tTot > 0 ? +D.tTot : 0, t = dk + +s.t, warn = t < r.value - 1e-9, id = `md.swslab.${sd}`;
      C.w.add({ id, label: `${SIDE[sd]} overhanging sidewalk slab depth against ${r.value} in: ${warn ? 'WARNING' : 'at least the minimum'}`, sym: 't_{sw,slab}', eq: 't_{deck} + t_{sw}', sub: `${n(dk, 2)} + ${n(+s.t, 2)}`, value: t, unit: 'in', d: 2, ref: C.ref, ok: !warn, note: 'Decision pending engineer review: the slab depth taken as the total deck plus the sidewalk thickness. A warning only.' });
      if (warn) C.warn(id, `${SIDE[sd]} overhanging sidewalk slab ${n(t, 2)} in (deck ${n(dk, 2)} + sidewalk ${n(+s.t, 2)} in) is less than the MassDOT minimum ${r.value} in (${C.cite}).`, C.pre + id); });
  }
  function swExt(r, G, C) {
    if (G.app !== 'steel') return; const sw = ['L', 'R'].filter(sd => (G.sw || {})[sd] && +G.sw[sd].w > 0); if (!sw.length) return;
    // MDSW2 (2026-12-15): Steel Bridge applies both cases (MDSW: Case I in the distribution factors; MDSW2: Case II on the Flexure and Shear &
    // stiffeners tabs), so a note, no longer a warning (before: C.warn('md.swext', '… are not implemented in this tool; check the exterior beam for them …'))
    C.note(`Sidewalk beams (${sw.map(s => SIDE[s].toLowerCase()).join(' and ')} sidewalk): the two MassDOT live-load cases of 3.5.3.11 are applied (${C.cite}): Case I in the distribution factors of the exterior sidewalk beams (Loads & LLDF tab), Case II (one HL-93 truck 2 ft from the barrier face, Strength II) as a flexure and shear check of the sidewalk beams (Flexure and Shear & stiffeners tabs). The transverse and bearing stiffeners and the bearings are designed for Strength I only.`);
  }

  /* ---------- the table and the check ---------- */
  const rules = o => RULES.filter(r => r.owner === o);
  const rule = (o, id) => RULES.find(r => r.owner === o && r.id === id) || null;
  const cite = r => (r ? `${SHORT[r.owner]} ${r.sec}` : '');
  /* ruleNote(r): the rule's decisions, for the rule tables: " (Decided by the engineer 2026-11-30: ….) (Decision pending engineer review: ….)" */
  const ruleNote = r => (r.decided ? ` (Decided by the engineer 2026-11-30: ${r.decided}.)` : '') + (r.pending || r.pendingNote ? ` (Decision pending engineer review: ${r.pending || r.pendingNote}.)` : '');
  function check(owner, G) {
    const list = rules(owner); if (!list.length || !G) return null;
    const S = St(), w = S.work('og'), items = [], notes = [], n = (x, d) => S.n(x, d);
    list.forEach(r => {
      if (r.steelOnly && G.app !== 'steel') return;
      if (r.applies !== ALL && !has(G, r.applies) && !['L', 'R'].some(sd => sideKind(G, sd, r.applies))) return;
      const C = { w, n, pre: 'og.', cite: cite(r), ref: `${cite(r)} (${EDITION[owner]})`,
        warn: (id, text, step) => items.push({ id, rule: r.id, level: 'warning', text: text + (r.pending && !/pending engineer review/.test(text) ? ' Decision pending engineer review.' : ''), step }),
        adv: (id, text, step) => items.push({ id, rule: r.id, level: 'advisory', text, step }),
        note: t => notes.push(t) };
      r.run(r, G, C);
    });
    return { owner, edition: EDITION[owner], items, warns: items.filter(q => q.level === 'warning'), notes, steps: w.steps };
  }

  window.SharedOwnerGeometry = { RULES, rules, rule, cite, ruleNote, check, EDITION, SHORT, KIND, CURB_W, CURB_H, SD, MD_DECK, mdDeck, mdDeckBars, lanes, sdRows };
})();
