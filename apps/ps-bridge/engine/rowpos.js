/* apps/ps-bridge/engine/rowpos.js — 4b (2026-12-01): per-row strand positions for box beams and voided deck slabs (window.PSBRowPos).
   Classic script, no DOM. docs/ps-bridge-plan.md §5 row 4b (PS-33 follow-up); engineer: "Do all your recommendations" (2026-12-01) and
   the answers of 2026-12-01 (Q1-Q3 below).

   A straight strand row may carry an optional field pos (CLAUDE.md §5: a new optional field; a row without it is the contiguous centred row
   of today, so every saved project reads as before):
     'gaps'  strands only between and outside the voids (voided slabs, CTDOT BDM plates 5.1.3-5.1.6: the rows above the bottom row hold
             strands only on the bottom row's 2 in grid where the voids leave room); also allowed on a box beam (beside the void);
     'webs'  the strands in the two webs (box beams, CTDOT BDM plates 5.2.2 / 5.2.3: vertical columns in the webs, entered as one row per
             height, n/2 strands a web).
   The x positions are display and input-check only: the engine (engine/pbd-*.js, frozen) reads only each row's height y and count n (and
   the debonding), so no computed result depends on pos.

   place(g, r) -> null (a contiguous row) | { xs: [x, ...] (in, from the girder ℄, ascending), err: '' | why }
     'gaps': the 2 in slots across the width at y on the grid of the row's parity (Q2: an odd n on 0, ±2, ±4 in; an even n on ±1, ±3 in),
             each kept where a strand there fits the input check's rules (PSBInputCheck.misfit: inside the concrete, outside the voids, 2 in
             from the concrete, 1.25 in from a void); the strands fill the OUTERMOST symmetric pairs first (Q1), an odd n has one strand at
             x = 0 (Q2: an input error when x = 0 does not fit, e.g. inside the centre void); more strands than fitting slots: an input error.
     'webs': a box beam's rectangular void beside y (y strictly between the void's bottom and top); n even (Q3: an odd n is an input error,
             "n must be even: half in each web"); in each web n/2 strands on the 2 in grid centred on the web's centre line, midway between
             the outer face at y and the void face. Whether those positions fit is the input check's (the same rules as every strand).
   wrap(): strandSys (engine/pbd-strands.js, frozen) keeps only n, y, dbnd and nd of each row; the global strandSys is wrapped (as
     engine/sections.js wraps sectionVoids) so that the strand system's rows also carry pos where a row has one, for every caller (the
     engine's R.ss, the input check, the 3D view). Rows without pos: the engine's strand system unchanged (the same object). */
(function () {
  'use strict';
  const POS = ['gaps', 'webs'];
  const W = () => (typeof window !== 'undefined' ? window : globalThis);
  const fx = v => { const s = (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
  /* halfWidthAt(half, y): the outline's largest x at height y (the outer face), from the half outline (x ≥ 0) */
  function halfWidthAt(half, y) {
    let w = 0;
    for (let i = 0; i < half.length; i++) { const a = half[i], b = half[(i + 1) % half.length];
      if ((a[1] - y) * (b[1] - y) > 0) continue;
      if (a[1] === b[1]) { w = Math.max(w, a[0], b[0]); continue; }
      w = Math.max(w, a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
    return w;
  }
  function geo(g) {
    const half = halfPolygon(g), poly = half.concat(half.slice().reverse().map(p => [-p[0], p[1]]));
    const sv = W().sectionVoids || (typeof sectionVoids === 'function' ? sectionVoids : null);
    return { half, poly, vs: sv ? sv(g) : [] };
  }
  function place(g, r) {
    if (!r || POS.indexOf(r.pos) < 0) return null;
    const n = +r.n, y = +r.y, G = geo(g), IC = W().PSBInputCheck, xs = [];
    const why = x => (IC && IC.misfit ? IC.misfit(g, G.poly, { x, y }) : '');
    if (!(Number.isInteger(n) && n > 0)) return { xs, err: '' };   // the count's own rules report it
    if (r.pos === 'gaps') {
      if (!G.vs.length) return { xs, err: 'strands "between the voids" need a section with voids (a box beam or a voided slab)' };
      const odd = n % 2 === 1, xo = halfWidthAt(G.half, y), slots = [];
      for (let x = odd ? 2 : 1; x <= xo + 1e-9; x += 2) if (!why(x)) slots.push(x);
      slots.reverse();   // outermost first (Q1)
      if (odd) { const w0 = why(0); if (w0) return { xs, err: `an odd count needs a strand at the centre (x = 0 in), and a strand there ${w0}; use an even count` }; xs.push(0); }
      const pairs = Math.floor(n / 2);
      if (pairs > slots.length) return { xs, err: `only ${2 * slots.length + (odd ? 1 : 0)} strand${2 * slots.length + (odd ? 1 : 0) === 1 ? '' : 's'} fit between and outside the voids at y = ${fx(y)} in (2 in grid)` };
      slots.slice(0, pairs).forEach(x => xs.push(-x, x));
      return { xs: xs.sort((a, b) => a - b), err: '' };
    }
    // 'webs'
    const v = G.vs.find(q => q.type === 'rect');
    if (!g.isBox || !v) return { xs, err: 'strands "in the webs" need a box beam' };
    if (n % 2) return { xs, err: `n must be even: half in each web (${n} entered)` };
    const y0 = v.y - v.h / 2, y1 = v.y + v.h / 2;
    if (!(y > y0 + 1e-9 && y < y1 - 1e-9)) return { xs, err: `y = ${fx(y)} in is not beside the void (the webs are beside it from y = ${fx(y0)} to ${fx(y1)} in); a row below or above the void is a contiguous row` };
    const xv = v.x + v.w / 2, xc = (xv + halfWidthAt(G.half, y)) / 2, m = n / 2;
    for (let i = 0; i < m; i++) { const x = xc + (i - (m - 1) / 2) * 2; xs.push(-x, x); }
    return { xs: xs.sort((a, b) => a - b), err: '' };
  }
  /* applies(g, pos): whether the placement pos can be chosen for the section g (the input's choices) */
  function applies(g, pos) { const vs = geo(g).vs; return pos === 'gaps' ? vs.length > 0 : pos === 'webs' ? !!(g.isBox && vs.some(q => q.type === 'rect')) : true; }
  /* withPos(ss, rows): the strand system ss with each row's pos (rows: the inputs, those with n > 0 in order, as strandSys keeps them) */
  function withPos(ss, rows) {
    const src = (Array.isArray(rows) ? rows : []).filter(r => r && +r.n > 0);
    if (!ss || !Array.isArray(ss.rows) || !src.some(r => POS.indexOf(r.pos) >= 0)) return ss;
    return Object.assign({}, ss, { rows: ss.rows.map((q, i) => (src[i] && POS.indexOf(src[i].pos) >= 0 ? Object.assign({}, q, { pos: src[i].pos }) : q)) });
  }
  function wrap() {
    const w = W(), f = w.strandSys || (typeof strandSys === 'function' ? strandSys : null);
    if (!f || f.__psbRowPos) return;
    const g = function (inp, gg) { return withPos(f.apply(this, arguments), inp && inp.rows); };
    g.__psbRowPos = true; w.strandSys = g;
  }
  wrap();
  W().PSBRowPos = { place, applies, withPos, halfWidthAt, POS };
})();
