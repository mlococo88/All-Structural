/* apps/ps-bridge/engine/mddeck.js — MDTAB: the MassDOT Part II deck tables as the owner's minimum (window.PSBMdDeck). Classic script, no DOM.
   Created 2026-12-10 (engineer, 2026-12-10: "I think we should probably add the owner tables … MassDOT tells you what it should be, and I
   don't want to design it and have it come out less … more rebar in the deck could change the plastic moment … I would leave that to you").

   Source (cited, not copied): MassDOT Bridge Manual Part II (April 2024; the January 2025 Part II has the same sheets), Dwg 7.2.2 "NEBT and
   box beams, deck slab reinforcement" (precast concrete NEBT beams and 36 in / 48 in precast concrete box beams), design assumptions Dwg
   7.2.3; Part I 3.5.2.1 (decks within the tables follow them; outside 5 ft to 15 ft, the deck designed by AASHTO 9.7.3). The table values
   are in shared/owner-geometry.js (SharedOwnerGeometry.mdDeckBars).
   Applies: owner MassDOT, girder an NEBT or a MassDOT spread box beam (B36 / B48; engine/ownergeo.js kindOf), a cast-in-place deck
   (t_s > 0). The table row: the deck design's girder spacing S of this girder (inputs.S, the Deck tab's S; the manual's "maximum beam
   spacing"), the next row up. Checks (R.checks), each the table's value against the design's, ratio = table / provided:
     'Deck thickness (MassDOT Part II 7.2.2)'      t_tab against t_s (the structural deck)                     Deck design on (R.deck)
     'Deck bottom bars (MassDOT Part II 7.2.2)'    A_s,tab = A_b 12 / 6 against the bottom transverse A_s/ft    Deck design on
     'Deck top bars (MassDOT Part II 7.2.2)'       the same for the top transverse bars                        Deck design on
     'Deck long. bars, pier (MassDOT Part II 7.2.2)'  the table's longitudinal bars, top and bottom (#4 at 6 in each,
                                                   0.40 in²/ft per layer) over b_eff: A_s,tab = 2 (0.40) b_eff / 12, against the
                                                   deck bars entered over the pier (inputs.cont.As, in b_eff)      continuity on (R.cont)
   The engine's capacities use the entered bars (the deck strip, the pier section's φM_n, crack control and fatigue): a check fails when the
   entered steel is less than the table's, so the design is not carried on less steel than the owner's drawing shows. A larger entered steel
   is used as entered (at the pier, more A_s gives a deeper compression block: c and φ follow from it; engine checks). Outside 5 ft to
   15 ft: no check, a note (AASHTO 9.7.3 governs). Nothing else in R changes.
   apply(inp, R) -> R with R.mdDeck = { S, T (the table row), ts, AsB, AsT, beff, AsLgReq, AsPier } or { S, out: true } (outside the table);
   stepsDeck(add, R, h) / stepsPier(add, R, h): the worked steps (Deck tab dk.md.*, Flexure tab fx.md.*). */
(function () {
  'use strict';
  const W = window;
  const SRC = 'MassDOT Bridge Manual Part II (April 2024) Dwg 7.2.2, 7.2.3; Part I 3.5.2.1';
  const NAMES = { t: 'Deck thickness (MassDOT Part II 7.2.2)', b: 'Deck bottom bars (MassDOT Part II 7.2.2)', p: 'Deck top bars (MassDOT Part II 7.2.2)',
    l: 'Deck long. bars, pier (MassDOT Part II 7.2.2)' };
  function applies(inp) {
    if (!inp || !W.PBD || W.PBD.ownerOf(inp) !== 'MassDOT' || !(+inp.ts > 0) || !W.PSBOwnerGeo || !W.SharedOwnerGeometry || !W.SharedOwnerGeometry.mdDeckBars) return false;
    const K = W.PSBOwnerGeo.kindOf(inp, +inp.S);
    return K.fam === 'nebt' || (K.kind === 'ps-box-spread' && K.fam === 'spread');
  }
  function apply(inp, R) {
    if (!R || R.error || !Array.isArray(R.checks) || R.mdDeck !== undefined || !applies(inp)) return R;
    const S = +inp.S, T = W.SharedOwnerGeometry.mdDeckBars('nebt', S);
    if (!T) { R.mdDeck = { S, out: true }; return R; }
    const q = { S, T, ts: +inp.ts };
    if (R.deck) {
      const D = inp.deck, As = (a, s) => (+s > 0 ? +a * 12 / +s : 0);
      Object.assign(q, { AsB: As(D.barBot, D.sBot), AsT: As(D.barTop, D.sTop) });
      const ck = (n, v, lim, u) => R.checks.push({ n, v, lim, r: lim > 0 ? v / lim : Infinity, loc: 0, u, pass: lim > 0 && v <= lim * 1.0001 });
      ck(NAMES.t, T.t, q.ts, 'in'); ck(NAMES.b, T.AsTr, q.AsB, 'in²/ft'); ck(NAMES.p, T.AsTr, q.AsT, 'in²/ft');
    }
    if (R.cont && R.cp && +R.cp.beff > 0) {
      const beff = +R.cp.beff, req = 2 * T.AsLg * beff / 12, prov = Math.max(+R.cont.As || 0, 0);
      Object.assign(q, { beff, AsLgReq: req, AsPier: prov });
      R.checks.push({ n: NAMES.l, v: req, lim: prov, r: prov > 0 ? req / prov : Infinity, loc: R.cont.pier ? R.cont.pier.x : 0, u: 'in²', pass: prov > 0 && req <= prov * 1.0001 });
    }
    R.mdDeck = q;
    return R;
  }
  const bar = (b, s) => `#${b} at ${s.toFixed(1)} in`;
  /* stepsDeck(add, R, h): the table row and the three Deck checks (h = { n, ckIx }) */
  function stepsDeck(add, R, h) {
    const q = R.mdDeck; if (!q) return false; const n = h.n;
    if (q.out) { add({ id: 'md', label: 'MassDOT Part II deck tables: outside their range', sym: 'S', eq: '', sub: '', value: q.S, unit: 'ft', d: 2, ref: SRC,
      note: 'The tables cover a maximum beam spacing of 5 ft to 15 ft; outside it the deck is designed by AASHTO LRFD 9.7.3 (Part I 3.5.2.1): the strip design of this tab.' }, q.S, 'mdDeck.S'); return true; }
    if (q.AsB == null) return false;
    const T = q.T, ix = nm => h.ckIx(R, NAMES[nm]);
    add({ id: 'md.row', label: `MassDOT Part II Dwg ${T.dwg} (${T.name}): the row for a maximum beam spacing of ${n(T.Srow, 1)} ft (S = ${n(q.S, 3)} ft)`, sym: 't_{tab}', eq: '', sub: '', value: T.t, unit: 'in', d: 1, ref: SRC,
      note: `Transverse bars ${bar(T.trB, T.s)} bottom and top; longitudinal ${bar(T.lgB, T.s)} bottom and top. Table assumptions (Dwg 7.2.3): f′c 4 ksi, f_y 60 ksi, Table A4-1 live load moments, a 3 in wearing surface; 2 in top cover (Dwg 7.1.1). S: this girder's deck design spacing (the next row up).` }, T.t, 'mdDeck.T.t');
    const kt = ix('t');
    add({ id: 'md.t', label: 'Deck thickness against the table (owner minimum)', sym: '\\frac{t_{tab}}{t_{s}}', eq: '', sub: `\\frac{${n(T.t, 2)}}{${n(q.ts, 2)}}`, value: q.ts > 0 ? T.t / q.ts : Infinity, unit: '', d: 3, ok: kt >= 0 && R.checks[kt].pass, ref: SRC,
      note: 't_s: the structural deck (Cross-section tab); a sacrificial ¾ in on an exposed deck is in addition (Dwg 7.1.1 note 4).' }, T.t / q.ts, kt >= 0 ? `checks.${kt}.r` : undefined);
    add({ id: 'md.AsTab', label: 'Table transverse steel per foot, each layer', sym: 'A_{s,tab}', eq: '\\frac{12\\,A_{b}}{s}', sub: `\\frac{12(${n(T.aTr, 2)})}{${n(T.s, 1)}}`, value: T.AsTr, unit: 'in^{2}/ft', d: 3, ref: SRC,
      note: `#${T.trB}: A_b = ${n(T.aTr, 2)} in² (ASTM A615).` }, 12 * T.aTr / T.s, 'mdDeck.T.AsTr');
    const kb = ix('b'), kp = ix('p');
    add({ id: 'md.b', label: 'Bottom transverse bars against the table', sym: '\\frac{A_{s,tab}}{A_{s,bot}}', eq: '', sub: `\\frac{${n(T.AsTr, 3)}}{${n(q.AsB, 3)}}`, value: q.AsB > 0 ? T.AsTr / q.AsB : Infinity, unit: '', d: 3, ok: kb >= 0 && R.checks[kb].pass,
      note: 'A_s,bot = 12 A_b / s of the bottom bars entered (Diaphragms / deck tab), as the positive-moment design above uses.' }, T.AsTr / q.AsB, kb >= 0 ? `checks.${kb}.r` : undefined);
    add({ id: 'md.p', label: 'Top transverse bars against the table', sym: '\\frac{A_{s,tab}}{A_{s,top}}', eq: '', sub: `\\frac{${n(T.AsTr, 3)}}{${n(q.AsT, 3)}}`, value: q.AsT > 0 ? T.AsTr / q.AsT : Infinity, unit: '', d: 3, ok: kp >= 0 && R.checks[kp].pass,
      note: 'A_s,top = 12 A_b / s of the top bars entered, as the negative-moment and overhang designs above use.' }, T.AsTr / q.AsT, kp >= 0 ? `checks.${kp}.r` : undefined);
    return true;
  }
  /* stepsPier(add, R, h): the longitudinal deck bars over the pier against the table (Flexure tab) */
  function stepsPier(add, R, h) {
    const q = R.mdDeck; if (!q || q.out || q.AsLgReq == null) return false; const n = h.n, T = q.T, k = h.ckIx(R, NAMES.l);
    add({ id: 'md.lgReq', label: `Longitudinal deck bars of the MassDOT table over b_eff (${bar(T.lgT, T.s)} top and bottom)`, sym: 'A_{s,tab}', eq: '2\\,\\frac{12\\,A_{b}}{s}\\,\\frac{b_{eff}}{12}', sub: `2\\,\\frac{12(${n(T.aLg, 2)})}{${n(T.s, 1)}}\\,\\frac{${n(q.beff, 2)}}{12}`, value: q.AsLgReq, unit: 'in^{2}', d: 3, ref: SRC,
      note: `Dwg ${T.dwg}, the row for S up to ${n(T.Srow, 1)} ft: both layers run through over the pier (the extra top bars over the pier, Dwg 7.8.3, are by design: in the entered A_s).` }, 2 * T.AsLg * q.beff / 12, 'mdDeck.AsLgReq');
    add({ id: 'md.lg', label: 'Deck bars over the pier against the table (owner minimum)', sym: '\\frac{A_{s,tab}}{A_{s}}', eq: '', sub: `\\frac{${n(q.AsLgReq, 3)}}{${n(q.AsPier, 3)}}`, value: q.AsPier > 0 ? q.AsLgReq / q.AsPier : Infinity, unit: '', d: 3, ok: k >= 0 && R.checks[k].pass,
      note: 'A_s: the deck bars entered over the pier within b_eff (Settings, Continuity), used by φM_n at the pier, crack control and fatigue as entered.' }, q.AsLgReq / q.AsPier, k >= 0 ? `checks.${k}.r` : undefined);
    return true;
  }
  W.PSBMdDeck = { apply, applies, stepsDeck, stepsPier, NAMES, SRC };
})();
