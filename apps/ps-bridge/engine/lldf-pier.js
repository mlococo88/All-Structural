/* apps/ps-bridge/engine/lldf-pier.js — LLSH-PIER: the live-load distribution factor for the negative moment near an interior support of
   a continuous unit with L = the mean of the two adjacent spans, as shared/lldf.js (designL, region 'p') and the Steel Bridge app take it
   (window.PSBLldfPier). Classic script, no DOM. Created 2026-12-11 (engineer, 2026-12-11: "I want to use the shared lldf app code";
   fixlog/ps-bridge.md LLSH-PIER; CLAUDE.md §4).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024), Art. 4.6.2.2.1 and Table C4.6.2.2.1-1 (the length L for the distribution factor
   equations): positive moment and shear, the span length; negative moment near an interior support of a continuous span, from the point
   of contraflexure to the point of contraflexure under a uniform load on all spans, the average length of the two adjacent spans.

   AN ENGINE CHANGE MADE APP-SIDE (CLAUDE.md §4): the moved engine (engine/pbd-*.js, verbatim, frozen) multiplies the continuous unit's
   negative live-load moment per lane (PBD.contFE, fe.at(x, 'Mn'), the pier nodes fe.endL / fe.endR) by the span's DF_M everywhere
   (pbd-compute.js MLLneg, feM, the pier design M_LL,n = −DF_M M_LL,lane). run(inp, inner) wraps PBD.contFE for that one engine call
   (restored after): on the nodes of the design span where the uniform load on all spans gives a negative moment (M_w < 0) next to an
   interior support, the negative moment per lane Mn is multiplied by r = DF_M,pier / DF_M, where DF_M,pier is this girder's moment factor
   from the app's own distribution chain (the same girder, deck, lines and options) with L = ½(L_1 + L_2) of that support's two spans,
   and DF_M that chain with the span's L. So the engine's DF_M × Mn becomes DF_M,pier × M_LL,lane there. Each node keeps Mn0 (per lane)
   and rP. Not changed: the positive moment, every shear (span L), the fatigue factor and the continuous fatigue check (engine/contfat.js),
   the LL deflection, entered distribution factors (loads.dfAuto false), imported demands (no FE), a simple span, the assumed two equal
   spans (one span entered: r = 1). RIDOT's two live-load cases (engine/ridotsw.js): LLSH-PIER2 (engineer 2026-12-17, "match the Steel
   app"): case 2 takes its own factor at L_pier, DF_M,pier,2 (engine/pl.js envChannels, fe.pierDF; WAS: case 1's ratio r applied to case 2).
   LLSH-PIER2 (engineer 2026-12-17; Table C4.6.2.2.1-1, interior reaction of a continuous span: the average of the two adjacent spans): each
   side also records the shear factor at L_pier, dfvP, which the live-load reaction at that interior support takes (engine/bearing.js
   llEnds; WAS: the span's DF_V). The shears along the span keep the span's DF_V.

   run(inp, inner) -> R with R.pierDF = { sides: [{ side, k (support), L1, L2, Lavg, dfm, dfmP, r, x0, x1, n }], L } (only when a side
   is scaled). steps(add, inp, R, h): the worked steps ld.pier.* (Loads & LLDF tab, Report). note(R): the text. */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const isNum = v => typeof v === 'number' && isFinite(v);
  const A10 = 'AASHTO LRFD 10th Ed. ';

  function on(inp) { return !!(inp && inp.cont && inp.cont.on && inp.loads && inp.loads.dfAuto && !inp.useExt && !(inp.external && inp.external.on)); }

  /* scale(fe, inp): the pier regions of the design span; returns the record or null */
  function scale(fe, inp) {
    if (!fe || !Array.isArray(fe.nodes) || !(fe.n >= 2) || typeof W.distFactors !== 'function') return null;
    const spans = fe.spans, s = fe.s, gg = typeof W.girderGross === 'function' ? W.girderGross : (typeof girderGross === 'function' ? girderGross : null);   // eslint-disable-line no-undef
    const cpf = typeof W.compositeProps === 'function' ? W.compositeProps : (typeof compositeProps === 'function' ? compositeProps : null);   // eslint-disable-line no-undef
    if (!gg || !cpf) return null;
    const g = gg(inp), cp = cpf(inp, g), dS = W.distFactors(inp, g, cp), dfm = dS && dS.dfm;
    if (!isNum(dfm) || dfm <= 0) return null;
    const sides = [], N = fe.nodes;
    const side = (sd, k, L1, L2, idx) => {
      if (!idx.length) return;
      const Lavg = W.SharedLLDF.useL([L1, L2], 'M-', 1), dP = Math.abs(Lavg - (+inp.L)) < 1e-9 ? dS : W.distFactors(Object.assign({}, inp, { L: Lavg }), g, cp), dfmP = dP && dP.dfm;
      if (!isNum(dfmP) || dfmP <= 0) return;
      const r = dfmP / dfm;
      idx.forEach(i => { const nd = N[i]; nd.Mn0 = nd.Mn; nd.rP = r; nd.Mn = nd.Mn * r; nd.pierSide = sd; });
      const xs = idx.map(i => N[i].x);
      sides.push({ side: sd, k, L1, L2, Lavg, dfm, dfmP, r, x0: Math.min(...xs), x1: Math.max(...xs), n: idx.length, skM: dP.skM, dfmRaw: dP.dfmRaw,
        dfv: dS.dfv, dfvP: dP.dfv, skV: dP.skV, dfvRaw: dP.dfvRaw });   // LLSH-PIER2: the shear factor at L_pier, for the interior-support reaction (engine/bearing.js)
    };
    // the region: the nodes from the support inward while M_w (uniform load on all spans) < 0
    // SHLL-E (2026-12-21): the shared engine's rule (shared/lldf.js pierRun, useL), one copy with the Steel Bridge app
    const Mw = N.map(q => q.Mw), run = from => W.SharedLLDF.pierRun(Mw, from === 'L' ? 0 : N.length - 1, from === 'L' ? 1 : -1);
    const L = +inp.L, Ls = spans.map((v, i) => (i === s - 1 ? L : +v));   // the design's L for its own span (pbd-compute.js contUnit)
    if (fe.pierL) side('left', s - 1, Ls[s - 2], Ls[s - 1], run('L'));
    if (fe.pierR) { const iL = new Set(sides.length ? run('L') : []); side('right', s, Ls[s - 1], Ls[s], run('R').filter(i => !iL.has(i))); }
    const rec = sides.length ? { sides, L, dfm } : null;
    if (rec) Object.defineProperty(fe, 'pierDF', { value: rec, enumerable: false, configurable: true });   // LLSH-PIER2: engine/pl.js (RIDOT case 2) reads it during the run
    return rec;
  }

  function run(inp, inner) {
    const PBD = W.PBD; if (!on(inp) || !PBD || typeof PBD.contFE !== 'function') return inner(inp);
    const orig = PBD.contFE; let rec = null;
    PBD.contFE = function (spans, s) { const fe = orig.apply(this, arguments); try { const r = scale(fe, inp); if (r) rec = r; } catch (e) { /* the engine's own values */ } return fe; };
    let R; try { R = inner(inp); } finally { PBD.contFE = orig; }
    if (R && !R.error && rec) R.pierDF = rec;
    return R;
  }

  const sideTxt = q => `${q.side} support (between spans ${q.k} and ${q.k + 1})`;
  function note(R) {
    const p = R && R.pierDF; if (!p) return '';
    return 'Negative live-load moment near an interior support of the continuous unit: from the support to the point of contraflexure under a uniform load on all spans, '
      + 'the moment distribution factor is computed with L = ½(L_1 + L_2), the average of the two adjacent spans (AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1, Art. 4.6.2.2.1; as the LLDF app and the Steel Bridge app). '
      + p.sides.map(q => `${q.side[0].toUpperCase() + q.side.slice(1)} support: L = ½(${q.L1.toFixed(2)} + ${q.L2.toFixed(2)}) = ${q.Lavg.toFixed(2)} ft, DF_M,pier = ${q.dfmP.toFixed(4)} (DF_M of the span ${q.dfm.toFixed(4)}), from x = ${q.x0.toFixed(2)} to ${q.x1.toFixed(2)} ft.`).join(' ')
      + ' The live-load reaction at an interior support (the bearing loads) takes the shear factor at the same L_pier (Table C4.6.2.2.1-1, interior reaction): '
      + p.sides.map(q => `${q.side} support DF_V,pier = ${isNum(q.dfvP) ? q.dfvP.toFixed(4) : '—'} (span ${isNum(q.dfv) ? q.dfv.toFixed(4) : '—'})`).join('; ') + '.'
      + ' The positive moment, the shears along the span, the fatigue factor and the deflection keep the span length. RIDOT\'s case 2 takes its own factors at L_pier (Analysis tab, §an.sw.pdf).';
  }
  function steps(add, inp, R, h) {
    const p = R && R.pierDF; if (!p) return;
    const n = h.n;
    p.sides.forEach((q, i) => {
      const id = 'pier.' + q.side[0];
      add({ id: id + '.L', label: `Span length for the negative-moment distribution factor at the ${sideTxt(q)}`, sym: 'L_{pier}', eq: '\\tfrac12(L_{1} + L_{2})', sub: `\\tfrac12(${n(q.L1, 2)} + ${n(q.L2, 2)})`, value: q.Lavg, unit: 'ft', d: 2,
        ref: A10 + 'Table C4.6.2.2.1-1', note: 'Negative moment near an interior support, between the points of contraflexure under a uniform load on all spans: the average of the two adjacent spans.' }, (q.L1 + q.L2) / 2);
      add({ id: id + '.dfm', label: `Moment distribution factor with L = L_pier (the same girder line, deck, lanes and options; the steps of DF_M above with L_pier)`, sym: 'DF_{M,pier}', eq: q.skM != null ? 'r_{M}\\,g_{M}' : '', sub: q.skM != null && q.dfmRaw != null ? `${n(q.skM, 4)}(${n(q.dfmRaw, 4)})` : '', value: q.dfmP, unit: 'lanes', d: 4, ref: A10 + 'Art. 4.6.2.2.1, 4.6.2.2.2' });
      add({ id: id + '.r', label: `Ratio applied to the negative moment per lane from x = ${n(q.x0, 2)} to ${n(q.x1, 2)} ft (M_w < 0)`, sym: 'r_{pier}', eq: '\\frac{DF_{M,pier}}{DF_{M}}', sub: `\\frac{${n(q.dfmP, 4)}}{${n(q.dfm, 4)}}`, value: q.r, unit: '', d: 4,
        note: 'The engine multiplies the negative moment per lane by DF_M; with the ratio the product is DF_M,pier M_LL,lane in this region.' }, q.dfmP / q.dfm);
      if (isNum(q.dfvP)) add({ id: id + '.dfv', label: `Shear distribution factor with L = L_pier, for the live-load reaction at the ${sideTxt(q)} (bearing loads)`, sym: 'DF_{V,pier}', eq: q.skV != null ? 'c_{V}\\,g_{V}' : '', sub: q.skV != null && q.dfvRaw != null ? `${n(q.skV, 4)}(${n(q.dfvRaw, 4)})` : '', value: q.dfvP, unit: 'lanes', d: 4,
        ref: A10 + 'Table C4.6.2.2.1-1 (interior reaction of a continuous span), Art. 4.6.2.2.3', note: `The shears along the span keep DF_V = ${n(q.dfv, 4)} (L = the span).` });
    });
  }
  W.PSBLldfPier = { run, scale, on, note, steps };
})();
