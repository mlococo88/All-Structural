/* shared/railings.js — owner standard bridge railings and barriers: their cross-section outline and DC2 weight per foot
   (window.SharedRailings). Classic script, no DOM, no state. Created 2026-12-09 (SBRAIL; engineer 2026-12-08: "preload the standard bridge
   railings and barriers of the three owners so the user picks one instead of entering it"; MassDOT first). Tested in Node
   (tests/engine/railings.test.mjs). Loaded by apps/steel-bridge/index.html (engine/loads.js, ui/loads.js).

   Source (every dimension and weight here): MassDOT LRFD Bridge Manual, Part II, Chapter 12 Railings and Barriers (April 2024), the
   sections through the safety curb / sidewalk for stringer (steel girder) bridges and the face-of-curb details:
     CF-MTL5 barrier            Dwg. 12.5.1
     CP-MTL3 barrier            Dwg. 12.4.1 (safety curb), 12.4.6 / 12.4.11 (sidewalk), 12.7.6 (face of safety curb)
     S3-MTL4 railing            Dwg. 12.3.1 (safety curb), 12.3.9 (sidewalk), 12.7.4 (face of safety curb)
     CT-MTL2 railing            Dwg. 12.2.1 (safety curb), 12.2.11 (sidewalk), 12.2.12 (elevation: openings, pilasters), 12.7.3
     Weights for the check:     Dwg. 12.1.1, Designer Notes, Note 10 ("unit weights of the unmodified railings/barriers").
   Dimensions the sheets give are used as given; where a sheet shows a face without a dimension (the CP-MTL3 lower back, the CT-MTL2
   taper and flare widths, the deck or sidewalk edge), it was measured on the sheet's drawing (vector geometry of the PDF, scale checked
   against the dimensioned widths and heights) and rounded to the nearest whole inch; each such value is named in the preset's note.

   Engineer's decisions (2026-12-09):
     (1) Heights: the sheets measure the railing heights from the top of the HMA wearing surface (the face-of-curb details show the HMA
         as X", 3" min.). The outline of a preset on the deck uses the project's wearing-surface thickness (entered as a thickness), else
         the sheets' 3 in minimum; a preset on a sidewalk stands on the sidewalk top (no HMA).
     (2) The DC2 weight is computed from the outline (area × γ), with Note 10 shown beside it as the check and the difference in %.
         N10MAX (engineer 2026-12-10): where the outline gives less than Note 10, Note 10's weight is used ("if we're lower, use the number
         MassDOT provides": the standard may include parts the details do not show): w = max(w_c, w_N10); the centroid stays the outline's.
     (3) The metal railing: its parts (posts, rails, base plates) are on MassDOT's Construction Standard sheets, not in Ch. 12. For now
         S3-MTL4 takes Note 10's weight per foot (85 lb/ft on a safety curb, 90 lb/ft on a sidewalk, both at the 6'-6" post spacing
         Note 10 assumes); the CP-MTL3 top rail has no weight in Ch. 12, so it is a required input (klf). The per-part breakdown
         (posts, base plates and anchorage spread per foot, plus the rails) waits for those sheets.
     (4) S3-MTL4 on its 8 in safety curb: the curb face at the HMA (the working point, W.P., Dwg. 12.7.4) is the traffic face, not
         mountable (the crash-tested system as a whole bounds the roadway).

   Coordinates (in): x from the deck edge (the sidewalk edge for a sidewalk preset), positive toward the roadway; y up from the top of
   the deck (the sidewalk top). A CP-MTL3 cap projects 1 in past the edge (x = −1): x < 0 is allowed here (shared/barrier.js, which
   validates entered outlines, requires x ≥ 0, so the area and centroid are computed here, by the same shoelace formulas).
   Chamfers of 1 in or less and the 1 in radius at a curb top are not drawn (the outlines are the sharp corners): the area is larger by
   at most about 2 in² (conservative for DC2).

   CT-MTL2 openings (Dwg. 12.2.12): 6 in wide by 22 in high at 18 in centres, through the 10 in post wall (y 11 to 33 in above the HMA);
   the sheet says the depths shown are maxima and the top may be peaked or arched. The weight deducts the full 6 × 22 in rectangle
   through the 10 in wall, averaged over the 18 in spacing: A_v = 6(22)(10)/18 = 73.33 in² per foot of railing (the 1½ in chamfers around
   the openings are not deducted: conservative). Pilasters (optional, "spaced approximately 21' center to center"): Note 10's weight each,
   spread over the spacing entered (default 21 ft), at the railing's centroid; added to the railing (Note 10 does not say whether the
   railing the 16 in pilaster replaces is deducted; adding it is conservative by at most 16/12 × 0.44 = 0.59 kip per pilaster).

   API (window.SharedRailings):
     SOURCE, NOTE10_REF, HMA_MIN (3 in), GAMMA (0.150 kcf, as shared/barrier.js), LBL (the subject of each error key)
     LIST                       the presets: { id, owner, sys, seat: 'deck' | 'sidewalk', name, sheets, note10 (lb/ft or null),
                                note10Txt, metal: { kind: 'note10' | 'input' | null, lbft, x (in), xTxt }, pil: { each (lb), sp (ft) } | null,
                                voidA (in² per foot) | 0, voidX (in), faceTxt, notes: [string] }
     OPTIONS                    [[id, label]] for a select
     get(id)                    the preset or null
     outline(P, hma)            [[x, y]] (in) of preset P at the HMA thickness hma (in; a sidewalk preset ignores it), or null (no concrete)
     compute(id, o)             o = { hma (in; null = HMA_MIN), gam (kcf; null = GAMMA), metal (klf; the CP-MTL3 top rail; null = not entered),
                                pil (true/false), pilSp (ft; null = the preset's spacing) } ->
                                { ok, errors: [{ key, msg }], P, hma, hmaBy, gam, pts (or null), terms, S, As, Ag, xgIn, A (net in²), Av, xcIn,
                                  xc (ft), h (in), bIn, bDeck (ft: the traffic face from the edge), w (klf concrete), metal: { w, x (ft), by },
                                  pil: { w, x, each, sp } | null, parts: [{ key: 'metal' | 'pil', name, w (klf), x (ft) }], wTot,
                                  chk: { note10 (klf), w (klf, the computed value it compares with), d (%) } | null, wc (klf, the outline's
                                 weight), w (klf, the weight used: max(wc, Note 10), N10MAX), wBy ('outline' | 'note10') }
                                errors: key 'preset' | 'hma' | 'gam' | 'metal' | 'pilSp'; msg "the … must …" (LBL[key] + why; the app prefixes the side)
     steps(C, o)                the worked steps (shared/steps.js, read at call time): o = { prefix, base, wId, wLabel }
     RLFNC (2026-12-24; engineer: "make sure the railing is drawn like a real railing", with "a snow fence or an electrification barrier on
     top of the railing or concrete barrier"): the metal parts for the drawings, and the fences. Sources: the MassDOT Bridge Manual standard
     drawings of April 2024: S3-MTL4 Bridge Railing; Snow Fence for CF-MTL5 Barrier (1 of 2); Type I Protective Screen; Type II Protective
     Screen for CP-MTL3 Barrier (1 of 2); Type II Electrification Barrier; and Part II Dwg. 12.5.7 (the CF-MTL5 modified for the snow fence).
     compute(id, { fence: true })  a preset with a `fenced` variant (CF-MTL5: Dwg. 12.5.7, 706 lb/ft) takes it: a fence stands on its top
     metalParts(id)             the S3-MTL4 post, tubes, picket and base plate, [[part]] as below ([] for the others); x from the edge as the
                                outlines, y up from the top of the curb or sidewalk under the railing
     FENCES, fence(id)          { id, name, short, sheets, lbft (Note 10), h (in, above its base), on: 'top' (base plate on a top) | 'post'
                                (clamped behind the S3-MTL4 posts), with: [the sys of the railings MassDOT Part I Table 3.1.7-1 pairs it with] }
     fenceParts(id)             its parts about the middle of its base plate (post centre for 'post'), + x toward the roadway, y up from its base
     seat(id, o)                where a fence stands on that railing (o as compute): { top (in, y of the railing's top), x (in from the edge, the
                                middle of the fence's base plate), x0, x1 (the width of the top), post (x of a 'post' fence, or null) }
     A part is { t: 'plate' | 'post' | 'tube' | 'picket' | 'rail' | 'mesh' | 'panel', p: [[x, y], …] } (closed), in.
   Units: in (outline, areas in²), kcf (γ), klf (w), ft (bDeck, xc, x of the parts). */
(function () {
  'use strict';
  const SOURCE = 'MassDOT LRFD Bridge Manual, Part II, Ch. 12 Railings and Barriers (April 2024)';
  const NOTE10_REF = 'MassDOT Bridge Manual Part II, Dwg. 12.1.1 Note 10 (April 2024)';
  const HMA_MIN = 3, GAMMA = 0.150;
  const LBL = { preset: 'the standard railing', hma: 'the HMA thickness', gam: 'the railing unit weight', metal: 'the metal top rail weight', pilSp: 'the pilaster spacing' };
  const REF_W = 'AASHTO LRFD 10th Ed. Art. 3.5.1, Table 3.5.1-1';
  const isN = v => typeof v === 'number' && isFinite(v);
  const num = v => (v == null || v === '') ? NaN : Number(v);

  /* the outlines: f(X) with X the HMA thickness (in; 0 for a sidewalk preset) */
  const CF = X => { const H = 42 + X; return [[0, 0], [21.25, 0], [21.25, 3 + X], [16.25, 10 + X], [13, H], [4, H]]; };
  const CPc = X => { const H = 32 + X; return [[3, 0], [17, 0], [17, X], [16, 8 + X], [14, 8 + X], [14, H], [0, H], [-1, H - 10], [3, H - 14]]; };
  const CPs = () => [[3, 0], [14, 0], [14, 32], [0, 32], [-1, 22], [3, 18]];
  const S3c = X => { const H = 8 + X; return [[0, 0], [19.5, 0], [19.5, X], [18.5, H], [2, H], [0, H - 2]]; };
  const CT = X => { const H = 42 + X; return [[3, 0], [17, 0], [17, H - 35], [16, H - 34], [14, H - 34], [14, H - 5], [15, H - 4], [15, H], [3, H], [3, H - 4], [4, H - 5], [4, H - 34], [3, H - 35]]; };

  /* CF-MTL5 modified for the snow fence (Dwg. 12.5.7): 14 in top from the same traffic face, the back 1 in out over 9 7/8 in, then 45° to the
     typical back (4 in in over the height) */
  const CFs = X => { const H = 42 + X, yb = H - 9.875, m = H / 4, y = m * (yb - 2) / (m + 1); return [[0, 0], [21.25, 0], [21.25, 3 + X], [16.25, 10 + X], [13, H], [-1, H], [-2, yb], [y / m, y]]; };

  const P0 = { owner: 'MassDOT' };
  const LIST = [
    { ...P0, id: 'MD-CF-MTL5', sys: 'CF-MTL5', seat: 'deck', name: 'CF-MTL5 barrier (TL-5)', sheets: 'Dwg. 12.5.1', out: CF,
      note10: 644, note10Txt: 'CF-MTL5: 644 lb/ft', metal: null, pil: null, voidA: 0, faceTxt: 'the toe of the traffic face, 21¼ in from the deck edge',
      fenced: { name: 'CF-MTL5 barrier modified for the snow fence (TL-5)', sheets: 'Dwg. 12.5.1, 12.5.7', out: CFs, note10: 706, note10Txt: 'CF-MTL5 (Modified for Snow Fence): 706 lb/ft',
        notes: ['CF-MTL5 with its top widened to 14 in for the fence base plates: the back 1 in farther out 9 7/8 in below the top, then 45° to the typical back (Dwg. 12.5.7); the traffic face as Dwg. 12.5.1.'] },
      notes: ['F-shape: 42 in above the HMA (3 in vertical, then 5 in over 7 in, then 3¼ in over 32 in), 9 in top, back battered 4 in to the deck edge; base 21¼ in (Dwg. 12.5.1).',
        'The snow fence (Note 10: 11 lb/ft; CF-MTL5 modified for snow fence 706 lb/ft) is not included: enter it as a fence on the barrier.'] },
    { ...P0, id: 'MD-CP-MTL3-SC', sys: 'CP-MTL3', seat: 'deck', name: 'CP-MTL3 barrier on safety curb (TL-3)', sheets: 'Dwg. 12.4.1, 12.7.6', out: CPc,
      note10: 459, note10Txt: 'CP-MTL3 at safety curb: 459 lb/ft', metal: { kind: 'input', x: 7, xTxt: 'at the middle of the 14 in top (the rail posts stand on the top)' }, pil: null, voidA: 0,
      faceTxt: 'the safety curb face at the HMA (W.P.), 17 in from the deck edge',
      notes: ['Parapet 24 in above the 8 in curb, 32 in above the HMA; 14 in top; the back battered 1 in over the top 10 in, then 4 in in over 4 in to the 11 in wide lower back (measured on Dwg. 12.4.1, 3 in in from the deck edge; the cap projects 1 in past it); curb 2 in ledge, 1 in batter to the W.P. (Dwg. 12.7.6).',
        'The metal top rail is not on the Ch. 12 sheets: enter its weight (klf). Note 10\'s 459 lb/ft is compared with the concrete alone (the outline gives about the same).'] },
    { ...P0, id: 'MD-CP-MTL3-SW', sys: 'CP-MTL3', seat: 'sidewalk', name: 'CP-MTL3 barrier on sidewalk (TL-3)', sheets: 'Dwg. 12.4.6, 12.4.11', out: CPs,
      note10: 400, note10Txt: 'CP-MTL3 at sidewalk: 400 lb/ft', metal: { kind: 'input', x: 7, xTxt: 'at the middle of the 14 in top (the rail posts stand on the top)' }, pil: null, voidA: 0,
      faceTxt: 'the parapet face on the sidewalk, 14 in from the sidewalk edge',
      notes: ['Parapet 32 in above the sidewalk (2\'-8"), 14 in top, back battered 1 in over the top 10 in, then 4 in in over 4 in to the 11 in lower back, 3 in in from the sidewalk edge (measured on Dwg. 12.4.11; the cap projects 1 in past the edge).',
        'The metal top rail is not on the Ch. 12 sheets: enter its weight (klf). The sidewalk itself is entered on the Sidewalks card.'] },
    { ...P0, id: 'MD-S3-MTL4-SC', sys: 'S3-MTL4', seat: 'deck', name: 'S3-MTL4 railing on safety curb (TL-4)', sheets: 'Dwg. 12.3.1, 12.7.4', out: S3c,
      note10: null, note10Txt: 'S3-MTL4 at safety curb: 85 lb/ft (assuming 6\'-6" rail post spacing)', metal: { kind: 'note10', lbft: 85, x: 10, xTxt: 'at the middle of the post base plate, about 10 in from the deck edge (measured on Dwg. 12.3.1)' }, pil: null, voidA: 0,
      faceTxt: 'the safety curb face at the HMA (W.P.), 19½ in from the deck edge (16½ in to the rail face + 3 in); not mountable (engineer 2026-12-09)',
      notes: ['Safety curb 8 in above the HMA, 1 in batter to the W.P., 2 in chamfer at the back top; W.P. 19½ in from the deck edge (3 in + 16½ in, Dwg. 12.3.1; Dwg. 12.7.4).',
        'The steel railing (posts, tubes, base plates) takes Note 10\'s 85 lb/ft at the 6\'-6" post spacing it assumes; the parts are on MassDOT\'s Construction Standard sheets (not in Ch. 12).',
        'Note 10 gives no weight for the safety curb concrete: no check.'] },
    { ...P0, id: 'MD-S3-MTL4-SW', sys: 'S3-MTL4', seat: 'sidewalk', name: 'S3-MTL4 railing on sidewalk (TL-4)', sheets: 'Dwg. 12.3.9', out: null,
      note10: null, note10Txt: 'S3-MTL4 at sidewalk: 90 lb/ft (assuming 6\'-6" rail post spacing)', metal: { kind: 'note10', lbft: 90, x: 10, xTxt: 'at the middle of the post base plate, about 10 in from the sidewalk edge (measured on Dwg. 12.3.9)' }, pil: null, voidA: 0,
      faceTxt: 'the rail face, 16½ in from the sidewalk edge (Dwg. 12.3.9)', bIn: 16.5,
      notes: ['Steel posts on the sidewalk; no concrete railing: the sidewalk is entered on the Sidewalks card.',
        'The steel railing takes Note 10\'s 90 lb/ft at the 6\'-6" post spacing it assumes; the parts are on MassDOT\'s Construction Standard sheets (not in Ch. 12).'] },
    { ...P0, id: 'MD-CT-MTL2-SC', sys: 'CT-MTL2', seat: 'deck', name: 'CT-MTL2 railing on safety curb (TL-2)', sheets: 'Dwg. 12.2.1, 12.2.12, 12.7.3', out: CT,
      note10: 444, note10Txt: 'CT-MTL2 at safety curb: 444 lb/ft; pilaster (16" wide) at safety curb: 892 lb each', metal: null, pil: { each: 892, sp: 21 }, voidA: 6 * 22 * 10 / 18, voidX: 9,
      faceTxt: 'the safety curb face, 17 in from the deck edge',
      notes: ['Concrete railing 42 in above the HMA: 12 in wide top rail (4 in, then 1 in chamfer to the post), 10 in post wall to 8 in above the HMA, then a 2 in ledge and 1 in chamfer to the curb face 3 in in front of the post (Dwg. 12.2.1); the curb back 1 in behind the post, 3 in in from the deck edge.',
        'Openings 6 in × 22 in at 18 in centres through the 10 in wall (Dwg. 12.2.12): deducted as A_v = 6(22)(10)/18 = 73.33 in² per foot (the full rectangle: the sheet gives these as the maximum depths).'] },
    { ...P0, id: 'MD-CT-MTL2-SW', sys: 'CT-MTL2', seat: 'sidewalk', name: 'CT-MTL2 railing on sidewalk (TL-2)', sheets: 'Dwg. 12.2.11, 12.2.12', out: () => CT(0),
      note10: 435, note10Txt: 'CT-MTL2 at sidewalk: 435 lb/ft (between pilasters); pilaster (16" wide) at sidewalk: 818 lb each', metal: null, pil: { each: 818, sp: 21 }, voidA: 6 * 22 * 10 / 18, voidX: 9,
      faceTxt: 'the curb-shaped base face on the sidewalk, 17 in from the sidewalk edge',
      notes: ['The CT-MTL2 section of Dwg. 12.2.1 standing on the sidewalk (42 in above the sidewalk top; Dwg. 12.2.11): the back 1 in in from the sidewalk edge chamfer, 3 in in from the edge.',
        'Openings deducted as on the safety curb (73.33 in² per foot). Note 10\'s 435 lb/ft is about 8 % above this outline; the sheet does not say how it was computed. The 435 lb/ft is used (the larger, engineer 2026-12-10).'] },
  ];
  const OPTIONS = LIST.map(P => [P.id, `${P.owner} ${P.name}`]);
  const get = id => LIST.find(P => P.id === id) || null;
  /* outline(P, hma): with no HMA (0 in) a point below the HMA line coincides with the one at the deck: repeats are dropped */
  const outline = (P, hma) => { if (!P || !P.out) return null; const p = P.out(P.seat === 'sidewalk' ? 0 : hma), same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
    return p.filter((q, i) => !same(q, p[(i + p.length - 1) % p.length])); };

  function compute(id, o0) {
    const o = o0 || {}, P1 = get(id), P = P1 && o.fence && P1.fenced ? { ...P1, ...P1.fenced } : P1, errors = [], E = (key, msg) => errors.push({ key, msg: `${LBL[key]} ${msg}` });
    if (!P) { E('preset', 'must be one of the standard railings listed (choose one)'); return { ok: false, errors }; }
    const hIn = o.hma == null || o.hma === '' ? null : num(o.hma), gIn = o.gam == null || o.gam === '' ? null : num(o.gam);
    if (P.seat === 'deck' && hIn !== null && !(hIn >= 0)) E('hma', 'must be zero or positive (in)');
    if (gIn !== null && !(gIn > 0)) E('gam', 'must be positive (kcf)');
    const mIn = o.metal == null || o.metal === '' ? null : num(o.metal);
    if (P.metal && P.metal.kind === 'input') { if (mIn === null) E('metal', `must be entered (klf; 0 if you decide so): Ch. 12 does not give the ${P.sys} top rail's weight`); else if (!(mIn >= 0)) E('metal', 'must be zero or positive (klf)'); }
    const spIn = o.pilSp == null || o.pilSp === '' ? null : num(o.pilSp);
    if (P.pil && o.pil && spIn !== null && !(spIn > 0)) E('pilSp', 'must be positive (ft)');
    if (errors.length) return { ok: false, errors, P };
    const hma = P.seat === 'sidewalk' ? 0 : hIn !== null ? hIn : HMA_MIN, hmaBy = P.seat === 'sidewalk' ? 'sidewalk' : hIn !== null ? 'project' : 'minimum';
    const gam = gIn !== null ? gIn : GAMMA, pts = outline(P, hma);
    let S = 0, Sx = 0, terms = [], As = 0, Ag = 0, xgIn = 0, h = 0, bIn = P.bIn || 0;
    if (pts) { const n = pts.length;
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1]; terms.push(c); S += c; Sx += (a[0] + b[0]) * c; }
      As = S / 2; Ag = Math.abs(As); xgIn = Sx / (6 * As); h = Math.max(...pts.map(q => q[1]));
      bIn = -Infinity; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; if (Math.abs(a[1]) < 1e-9 && Math.abs(b[1]) < 1e-9) bIn = Math.max(bIn, a[0], b[0]); } }
    const Av = pts ? P.voidA || 0 : 0, A = Ag - Av, xcIn = pts ? (Av > 0 ? (Ag * xgIn - Av * P.voidX) / A : xgIn) : bIn / 2;
    const wc = A / 144 * gam, n10 = pts && P.note10 ? P.note10 / 1000 : 0, w = Math.max(wc, n10), wBy = n10 > wc ? 'note10' : 'outline', parts = [];   // N10MAX (2026-12-10): the larger of the outline and Note 10
    let metal = null;
    if (P.metal) { const mw = P.metal.kind === 'note10' ? P.metal.lbft / 1000 : mIn; metal = { w: mw, x: P.metal.x / 12, by: P.metal.kind === 'note10' ? 'note10' : 'entered' };
      if (mw > 0) parts.push({ key: 'metal', name: P.sys === 'S3-MTL4' ? 'steel railing' : 'metal top rail', w: mw, x: metal.x }); }
    let pil = null;
    if (P.pil && o.pil) { const sp = spIn !== null ? spIn : P.pil.sp; pil = { each: P.pil.each, sp, w: P.pil.each / 1000 / sp, x: xcIn / 12 }; parts.push({ key: 'pil', name: 'pilasters', w: pil.w, x: pil.x }); }
    const wTot = w + parts.reduce((a, q) => a + q.w, 0);
    const chk = P.note10 ? { note10: P.note10 / 1000, w: wc, d: (wc - P.note10 / 1000) / (P.note10 / 1000) * 100 } : null;
    return { ok: true, errors, P, hma, hmaBy, gam, pts, terms, S, Sx, As, Ag, xgIn, A, Av, xcIn, xc: xcIn / 12, h, bIn, bDeck: bIn / 12, w, wc, wBy, metal, pil, parts, wTot, chk };
  }

  /* steps(C, o): the worked steps of a computed preset (symbolic, substituted, result) */
  function steps(C, o0) {
    const St = window.SharedSteps, o = o0 || {}; if (!St || !C || !C.ok) return [];
    const P = C.P, pre = o.prefix || '', base = o.base || 'rail', w = St.work(pre), n2 = x => St.n(x, 2), n3 = x => St.n(x, 3), id = k => `${base}.${k}`;
    const pts = C.pts, nP = pts ? pts.length : 0, nx = i => pts[(i + 1) % nP], src = `${SOURCE}, ${P.sheets}`;
    const hTxt = P.seat === 'sidewalk' ? 'standing on the sidewalk top (heights from the sidewalk; no HMA)' : `HMA t_HMA = ${n2(C.hma)} in (${C.hmaBy === 'project' ? 'the project\'s wearing surface thickness' : 'the sheets\' 3 in minimum: the wearing surface is not entered as a thickness'}; the sheets measure the heights from the top of the HMA)`;
    if (pts) {
      w.add({ id: id('S'), label: `${P.owner} ${P.name}: outline, shoelace sum of the ${nP} points (x from the ${P.seat === 'sidewalk' ? 'sidewalk' : 'deck'} edge, y up from the ${P.seat === 'sidewalk' ? 'sidewalk top' : 'top of the deck'}, in)`,
        sym: '\\sum c_{i}', eq: '\\sum (x_{i}y_{i+1} - x_{i+1}y_{i})', sub: C.terms.map(c => (c < 0 ? `(${n2(c)})` : n2(c))).join(' + '), value: C.S, unit: 'in^{2}', d: 2, ref: src,
        note: `Points (x, y): ${pts.map(q => `(${n2(q[0])}, ${n2(q[1])})`).join(' ')}; ${hTxt}. c_i = x_i·y_i+1 − x_i+1·y_i: ${pts.map((q, i) => `c${i + 1} = ${n2(q[0])}·${n2(nx(i)[1])} − ${n2(nx(i)[0])}·${n2(q[1])} = ${n2(C.terms[i])}`).join('; ')}. ${P.notes[0]}` });
      w.add({ id: id('Ag'), label: 'Gross cross-section area (shoelace)', sym: 'A_{g}', eq: '\\frac{1}{2}|\\sum c_{i}|', sub: `\\frac{1}{2}|${n2(C.S)}|`, value: C.Ag, unit: 'in^{2}', d: 2,
        note: 'Chamfers of 1 in or less and the 1 in curb radius are not drawn (sharp corners: at most about 2 in² more, conservative).' });
      if (C.Av > 0) w.add({ id: id('Av'), label: 'Openings through the post wall, per foot of railing (6 in wide × 22 in high at 18 in centres, 10 in wall)', sym: 'A_{v}', eq: '\\frac{b_{o}h_{o}t_{w}}{s_{o}}', sub: `\\frac{6(22)(10)}{18}`, value: C.Av, unit: 'in^{2}', d: 2, ref: `${SOURCE}, Dwg. 12.2.12`,
        note: 'The full 6 × 22 in rectangle (the sheet gives these depths as the maximum; the top may be peaked or arched); the 1½ in chamfers around the openings are not deducted (conservative).' });
      if (C.Av > 0) w.add({ id: id('A'), label: 'Net area per foot of railing', sym: 'A', eq: 'A_{g} - A_{v}', sub: `${n2(C.Ag)} - ${n2(C.Av)}`, value: C.A, unit: 'in^{2}', d: 2 });
      const gov = !!C.chk;   // N10MAX: with a Note 10 weight, the weight used is its own step (wg, below) and takes o.wId / o.wLabel
      w.add({ id: id('w'), label: gov ? `${P.owner} ${P.sys} concrete weight per foot from its outline` : o.wLabel || `${P.owner} ${P.sys} concrete weight per foot from its outline`, sym: 'w_{c}', eq: '\\frac{A}{144}\\gamma_{c}', sub: `\\frac{${n2(C.A)}}{144}(${n3(C.gam)})`, value: C.wc, unit: 'klf', d: 4, ref: REF_W,
        note: `γ_c = ${n3(C.gam)} kcf${Math.abs(C.gam - GAMMA) < 1e-12 ? ' (the default: Table 3.5.1-1 normal-weight concrete, f′c ≤ 5.0 ksi, 0.145 kcf, + 0.005 kcf for the reinforcement, C3.5.1)' : ' (entered)'}. Computed from the outline (engineer 2026-12-09)${gov ? '; compared with Note 10 below, the larger is used (N10MAX, engineer 2026-12-10)' : ''}.` });
      if (o.wId && !gov) w.steps[w.steps.length - 1].id = pre ? `${pre}.${o.wId}` : o.wId;
      w.add({ id: id('xc'), label: C.Av > 0 ? 'Centroid from the edge (the gross outline less the openings at the wall centre x_v = 9 in)' : 'Centroid from the edge (shoelace)', sym: '\\bar{x}',
        eq: C.Av > 0 ? '\\frac{A_{g}\\bar{x}_{g} - A_{v}x_{v}}{12A}' : '\\frac{\\sum (x_{i} + x_{i+1})c_{i}}{6A_{s}(12)}',
        sub: C.Av > 0 ? `\\frac{${n2(C.Ag)}(${n2(C.xgIn)}) - ${n2(C.Av)}(${n2(P.voidX)})}{12(${n2(C.A)})}` : `\\frac{${n2(C.Sx)}}{6(${n2(C.As)})(12)}`, value: C.xc, unit: 'ft', d: 3,
        note: C.Av > 0 ? `x̄_g = Σ(x_i + x_i+1)c_i / (6A_s) = ${n2(C.Sx)} / (6 × ${n2(C.As)}) = ${n2(C.xgIn)} in.` : `A_s = ½ Σ c_i = ${n2(C.As)} in² (signed: the order of the points).` });
    }
    w.add({ id: id('b'), label: 'Traffic face from the edge (the widest point of the base)', sym: 'b_{deck}', eq: '\\frac{x_{face}}{12}', sub: `\\frac{${n2(C.bIn)}}{12}`, value: C.bDeck, unit: 'ft', d: 3, ref: src, note: `${P.faceTxt}.` });
    if (C.metal) w.add({ id: id('wm'), label: C.metal.by === 'note10' ? `Steel railing weight (Note 10, ${P.metal.lbft} lb/ft at 6'-6" posts)` : `${P.sys} metal top rail weight (entered)`, sym: 'w_{m}', eq: C.metal.by === 'note10' ? '\\frac{w_{N10}}{1000}' : 'w_{m}', sub: C.metal.by === 'note10' ? `\\frac{${P.metal.lbft}}{1000}` : '', value: C.metal.w, unit: 'klf', d: 4, ref: C.metal.by === 'note10' ? NOTE10_REF : '',
      note: `Acts ${P.metal.xTxt} (x = ${n3(C.metal.x)} ft).${C.metal.by === 'note10' ? ' The posts, rails and base plates are on MassDOT\'s Construction Standard sheets (not in Ch. 12); Note 10\'s weight per foot is used until they are added (engineer 2026-12-09).' : ' Not on the Ch. 12 sheets: entered (engineer 2026-12-09: a required input).'}` });
    if (C.pil) w.add({ id: id('wp'), label: `Pilasters spread per foot (Note 10, ${C.pil.each} lb each, at ${n2(C.pil.sp)} ft centres)`, sym: 'w_{p}', eq: '\\frac{W_{p}}{1000s_{p}}', sub: `\\frac{${C.pil.each}}{1000(${n2(C.pil.sp)})}`, value: C.pil.w, unit: 'klf', d: 4, ref: NOTE10_REF,
      note: `At the railing centroid. Added to the railing (Note 10 does not say whether the railing a 16 in pilaster replaces is deducted; adding it is conservative). Dwg. 12.2.12: "spaced approximately 21' center to center".` });
    if (C.chk) w.add({ id: id('chk'), label: `Check: the computed concrete weight against MassDOT's tabulated weight (${P.note10Txt.split(';')[0]})`, sym: '\\Delta', eq: '\\frac{w_{c} - w_{N10}}{w_{N10}}', sub: `\\frac{${St.n(C.wc, 4)} - ${St.n(C.chk.note10, 3)}}{${St.n(C.chk.note10, 3)}}(100)`, value: C.chk.d, unit: '\\%', d: 1, ref: NOTE10_REF,
      note: `Note 10 gives the "unit weights of the unmodified railings/barriers"; it does not state the HMA thickness or unit weight used. The DC2 load is the larger of the two (next step).${P.notes[1] ? ' ' + P.notes[1] : ''}` });
    // N10MAX (engineer 2026-12-10): the concrete weight used, the larger of the outline and Note 10 (where the outline is lighter, MassDOT's tabulated weight may include parts the details do not show)
    if (C.chk && pts) { w.add({ id: id('wg'), label: o.wLabel || `${P.owner} ${P.sys} concrete weight used (DC2): the larger of the outline and Note 10`, sym: 'w', eq: '\\max(w_{c},\\ w_{N10})', sub: `\\max(${St.n(C.wc, 4)},\\ ${St.n(C.chk.note10, 3)})`, value: C.w, unit: 'klf', d: 4, ref: NOTE10_REF,
      note: `${C.wBy === 'note10' ? 'Note 10 governs: the outline is lighter than MassDOT\'s tabulated weight, which may include parts the Ch. 12 details do not show; MassDOT\'s weight is used' : 'The outline governs (at or above Note 10)'} (engineer 2026-12-10). The load point stays the outline's centroid x̄.` });
      if (o.wId) w.steps[w.steps.length - 1].id = pre ? `${pre}.${o.wId}` : o.wId; }
    return w.steps;
  }

  /* RLFNC: the drawings. Parts in inches (header) */
  const box = (t, x0, y0, x1, y1) => ({ t, p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
  /* S3-MTL4 (its standard drawing, SECTION 1): the front of the tubes 16.5 in from the edge (Dwg. 12.3.1, 12.3.9), so the 12 in base plate starts at
     4.12 in; W6x25 post (6.38 in deep, flanges 0.455 in) 1 in in from the back of the plate, its top 3/4 in under the top rail, 2 in flat then
     sloped to the back flange 7 1/2 in down; HSS5x4 top rail and two HSS5x5, centres 11 1/2 and 13 in apart, the lowest 15 in (safety curb 7 in) above the 1/8 in pad; heights above the curb 34 1/8 in, above a sidewalk 42 1/8 in */
  const metalParts = id => { if (!/^MD-S3-MTL4/.test(id)) return [];
    const H = id === 'MD-S3-MTL4-SW' ? 42.125 : 34.125, x0 = 4.12, b = x0 + 1, f = b + 6.38, t = 0.455, y0 = 1.375, yt = H - 0.75;
    return [{ t: 'post', p: [[b, y0], [f, y0], [f, yt], [f - 2, yt], [b, yt - 7.5]] }, box('post', b, y0, b + t, yt - 7.5), box('post', f - t, y0, f, yt), box('picket', f - 1.875, 2, f - 0.375, H - 1.375),
      box('tube', f, H - 5, f + 4, H), box('tube', f, H - 16.5, f + 5, H - 11.5), box('tube', f, H - 29.5, f + 5, H - 24.5), box('plate', x0, 0.125, x0 + 12, y0)]; };
  const FENCES = [
    { id: 'MD-SNOW', name: 'Snow fence, 3 ft', short: 'snow fence', sheets: 'Snow Fence for CF-MTL5 Barrier', lbft: 11, h: 37, on: 'top', with: ['CF-MTL5', 'CP-MTL3'] },
    { id: 'MD-ELEC2', name: 'Type II electrification barrier, 6 ft 10 in', short: 'electrification barrier', sheets: 'Type II Electrification Barrier', lbft: 47, h: 82, on: 'top', with: ['CP-MTL3'] },
    { id: 'MD-SCR2', name: 'Type II protective screen, 6 ft', short: 'Type II screen', sheets: 'Type II Protective Screen for CP-MTL3 Barrier', lbft: 21, h: 73, on: 'top', with: ['CP-MTL3'] },
    { id: 'MD-SCR1', name: 'Type I protective screen, 9 ft (behind the S3-MTL4 posts)', short: 'Type I screen', sheets: 'Type I Protective Screen', lbft: 34, h: 108, on: 'post', with: ['S3-MTL4'] },
  ];
  const fence = id => FENCES.find(q => q.id === id) || null;
  const fenceParts = id => { const F = fence(id); if (!F) return [];
    if (F.on === 'post') return [box('mesh', -2, 0.5, -1.2, F.h), box('post', -1.1875, 0.5, 1.1875, F.h), ...[5.5, 60, F.h - 3].map(y => box('rail', -0.8125, y - 0.8125, 0.8125, y + 0.8125)), box('plate', 1.1875, 6.4, 3.75, 10.4), box('plate', 1.1875, 25, 3.75, 29)];
    const hp = id === 'MD-ELEC2' ? 73 : F.h, yr = [3.5, hp - 1.5];   // the frame of the Type II screen (6'-1") under the electrification panels
    const out = [box('plate', -4.25, 0, 4.25, 0.75), { t: 'post', p: [[-3.05, 0.75], [2.75, 0.75], [2.75, hp], [-3.05, hp - 3.35]] }, ...yr.map(y => box('rail', 2.75, y - 1.25, 4.15, y + 1.25))];
    if (id === 'MD-ELEC2') out.push(box('post', 2.75, 5, 6.45, F.h), ...yr.map(y => box('rail', 4.15, y - 1.25, 6.45, y + 1.25)), box('panel', 6.45, -0.25, 6.65, F.h + 0.25)); else out.push(box('mesh', 4.15, 0.25, 5.45, hp));
    return out; };
  /* the place of a fence: the front anchor bolts 4 in from the traffic face of a concrete top (CF-MTL5, CP-MTL3 sheets), so the middle of the 8 1/2 in plate is
     6 3/4 in from it; on the S3-MTL4, above its base plate; a Type I screen 3 3/4 in behind the back flange of the W6x25 */
  function seat(id, o) { const P = get(id), m = metalParts(id); if (!P) return null;
    if (m.length) return { top: Math.max(...m.flatMap(q => q.p.map(a => a[1]))), x: P.metal.x, x0: 4.12, x1: 16.5, post: 1.37 };
    const C = compute(id, { metal: 0, ...(o || {}) }); if (!C.ok || !C.pts) return null;
    const xt = C.pts.filter(q => Math.abs(q[1] - C.h) < 1e-9).map(q => q[0]), x0 = Math.min(...xt), x1 = Math.max(...xt);
    return { top: C.h, x: Math.max((x0 + x1) / 2, x1 - 6.75), x0, x1, post: null }; }

  window.SharedRailings = { FENCES, fence, fenceParts, metalParts, seat, SOURCE, NOTE10_REF, HMA_MIN, GAMMA, LBL, LIST, OPTIONS, get, outline, compute, steps };
})();
