/* apps/steel-bridge/engine/deckgeo.js — the deck geometry from Bridge Geometry (window.SBDDeckGeo). Classic script, no DOM.
   Created 2026-12-09 (DKG; engineer 2026-12-08/09: the Export to Revit places the bridge on the true alignment, profile and cross slope,
   taken from Bridge Geometry, not from new inputs here). Geometry only: nothing here feeds a design check.

   Channel bridgeSuite.v1.deckGeometry, _schema 'bridge-deck-geometry' v1 (HANDOFF.md §4.18), receiver id 'steelbridge'. The pull
   (ui/handoffs.js) stores the payload's geometry in the new optional project field deckGeo (engine/model.js header); no design input
   changes. engine/revitexport.js then maps the model's pieces onto it (placer).

   check(pl, P) -> { err: [], warn: [], rows: [[item, this model, Bridge Geometry]] }: the payload against this project
   record(pl, via) -> the deckGeo field to store
   placer(P, G, dg) -> null (flat) or { map(X, Yt, dz, mode) -> [x, y, z] (ft: x, y from the origin, z elevation), origin: { x, y }, zMin,
                       stations(xa, xb) (ft, the X where a long piece is cut so it follows the deck) }
     X: the model's x along the girders (ft, the 3D view's x / 12); Yt: across from G1 to the right (ft, the 3D view's z / 12, G.ys);
     dz: ft above the top of the structural slab (negative below). breaks: the Yt of Bridge Geometry's crown points and deck edges (where
     the deck's cross slope can change); xbY(k, Yt): this model's bearing line k at Yt (ft). mode: { k: 'g', i } a piece of girder i (its elevation from the deck at
     the girder's centerline: webs plumb, flanges level); { k: 's' } on the deck surface (each point at the deck there: concrete,
     appurtenances); { k: 'b', j } across bay j (the deck at the two girders, straight between them: cross-frames).
   The grid: for each span, rows u = 0 … 1 between the span's bearing lines and columns w (ft from Bridge Geometry's construction reference
   line); a point between grid points is bilinear in (u, w), the grid's own interpolation. This model's (X, Yt) gives u from its own bearing
   lines (engine/framing.js xb: the support lines of the Framing tab) and w from its girder positions (G.ys -> the girders' w, piecewise
   linear; outside the exterior girders at 1 ft per ft), so each girder of this model follows Bridge Geometry's girder line of the same
   number from bearing to bearing, whatever the small differences of the two models' span lengths and spacings (check() lists them). */
(function () {
  'use strict';
  const SCHEMA = 'bridge-deck-geometry', VER = 1, CH = 'deckGeometry', RX = 'steelbridge';
  const UNITS = { plan: 'ft', elev: 'ft', offset: 'ft', depth: 'in', skew: 'deg' };
  const TOL_L = 0.1, TOL_S = 0.05;   // ft: span length and spacing differences listed as a check
  const fin = v => typeof v === 'number' && isFinite(v);
  const f2 = v => (Math.round(v * 100) / 100).toFixed(2);

  function check(pl, P) {
    const err = [], warn = [], rows = [];
    if (!pl || pl._schema !== SCHEMA) { err.push(`Not a deck geometry hand-off (${(pl && pl._schema) || 'no _schema'}).`); return { err, warn, rows }; }
    if (!(pl.schemaVersion <= VER)) err.push(`Hand-off format v${pl.schemaVersion}: this app reads v${VER}.`);
    const u = pl.units || {}; Object.keys(UNITS).forEach(k => { if (u[k] !== UNITS[k]) err.push(`Units: ${k} must be ${UNITS[k]} (the hand-off says ${u[k] == null ? 'nothing' : u[k]}).`); });
    const S = Array.isArray(pl.spans) ? pl.spans : [], L = (P.spans && P.spans.lengths) || [], nb = Math.round(+(P.xs && P.xs.nb) || 0);
    if (S.length !== L.length) err.push(`Span count: this project has ${L.length}, Bridge Geometry sent ${S.length}.`);
    S.forEach((s, k) => { const nm = `Span ${k + 1}`;
      if (!Array.isArray(s.cols) || s.cols.length < 2 || !s.cols.every(fin) || s.cols.some((c, i) => i && !(c > s.cols[i - 1]))) { err.push(`${nm}: the offsets are not a rising list of numbers.`); return; }
      if (!(Number.isInteger(s.n) && s.n >= 1)) { err.push(`${nm}: the number of rows is not a whole number.`); return; }
      if (!Array.isArray(s.pts) || s.pts.length !== (s.n + 1) * s.cols.length || !s.pts.every(p => Array.isArray(p) && p.length === 3 && p.every(fin))) { err.push(`${nm}: the deck points are not (rows × columns) of x, y, z.`); return; }
      if (!Array.isArray(s.girders) || s.girders.length !== nb) { err.push(`${nm}: ${Array.isArray(s.girders) ? s.girders.length : 0} girders in Bridge Geometry, ${nb} here.`); return; }
      if (!Array.isArray(s.gi) || s.gi.length !== nb || s.gi.some((c, i) => !(Number.isInteger(c) && c >= 0 && c < s.cols.length && Math.abs(s.cols[c] - s.girders[i]) < 1e-3))) err.push(`${nm}: the girder columns do not match the girder offsets.`); });
    if (err.length) return { err, warn, rows };
    const bays = (P.xs.bays || []).map(Number), dk = P.deck || {};
    S.forEach((s, k) => { const Ls = Array.isArray(s.L) ? s.L : [];
      rows.push([`Span ${k + 1} length (ft)`, f2(+L[k]), Ls.map(f2).join(' / ') + ' (along each girder)']);
      const d = Ls.map(v => Math.abs(v - L[k])), dm = d.length ? Math.max(...d) : 0;
      if (dm > TOL_L) warn.push(`Span ${k + 1}: Bridge Geometry's girders are ${Ls.map(f2).join(' / ')} ft between bearings, this project ${f2(+L[k])} ft (up to ${f2(dm)} ft different). The export places each girder between Bridge Geometry's bearing points, so its pieces are stretched or shortened along the span by that ratio.`); });
    const sp = S[0].girders.slice(1).map((w, i) => w - S[0].girders[i]);
    rows.push(['Girder spacings (ft)', bays.map(f2).join(' / '), S.map(s => s.girders.slice(1).map((w, i) => f2(w - s.girders[i])).join(' / ')).filter((t, i, a) => a.indexOf(t) === i).join('; ')]);
    S.forEach((s, k) => s.girders.slice(1).forEach((w, i) => { const d = Math.abs(w - s.girders[i] - bays[i]); if (d > TOL_S) warn.push(`Span ${k + 1}, bay G${i + 1}-G${i + 2}: ${f2(w - s.girders[i])} ft in Bridge Geometry, ${f2(bays[i])} ft here. The export places each girder on Bridge Geometry's girder line.`); }));
    const ohL = S[0].edges ? S[0].girders[0] - S[0].edges[0] : null, ohR = S[0].edges ? S[0].edges[1] - S[0].girders[nb - 1] : null;
    rows.push(['Overhangs left / right (ft)', `${f2(+P.xs.ohL)} / ${f2(+P.xs.ohR)}`, ohL == null ? '—' : `${f2(ohL)} / ${f2(ohR)}`]);
    if (ohL != null && (Math.abs(ohL - P.xs.ohL) > TOL_S || Math.abs(ohR - P.xs.ohR) > TOL_S)) warn.push('The overhangs differ: the export keeps this project\'s overhangs and deck edges (the deck surface beyond Bridge Geometry\'s deck edge is extended at its edge slope).');
    const z = [].concat(...S.map(s => s.pts.map(p => p[2])));
    rows.push(['Top of deck (ft)', 'flat (the entered elevation)', `${Math.min(...z).toFixed(3)} to ${Math.max(...z).toFixed(3)}`]);
    const D = pl.depths || {};
    if (fin(D.slab)) { rows.push(['Deck thickness (in)', `${f2(+dk.tdeck || +dk.ts)} total, ${f2(+dk.ts)} structural`, f2(D.slab)]);
      if (Math.abs(D.slab - (+dk.tdeck || +dk.ts)) > 0.01) warn.push(`Deck thickness: ${f2(D.slab)} in in Bridge Geometry, ${f2(+dk.tdeck || +dk.ts)} in total here. The export uses this project's deck, slab and haunch under Bridge Geometry's top of deck.`); }
    if (fin(D.minHaunch)) rows.push(['Haunch (in)', f2(+dk.haunch), `${f2(D.minHaunch)} (minimum)`]);
    rows.push(['Supports', (P.xs.skews || []).map(v => `${f2(+v)}°`).join(' / '), (pl.supports || []).map(q => `${q.name} ${f2(+q.skew)}°`).join(' / ')]);
    if (!sp.every(v => v > 0)) err.push('The girder offsets do not rise from G1 to the last girder.');
    return { err, warn, rows };
  }

  function record(pl, via) {
    const keep = s => ({ from: String(s.from || ''), to: String(s.to || ''), girders: s.girders.slice(), edges: Array.isArray(s.edges) ? s.edges.slice() : null,
      cols: s.cols.slice(), crown: Array.isArray(s.crown) ? s.crown.filter(fin) : [], gi: s.gi.slice(), n: s.n, L: Array.isArray(s.L) ? s.L.slice() : [], pts: s.pts.map(p => p.slice()), seats: Array.isArray(s.seats) ? s.seats.map(a => a.slice()) : [] });
    return { use: true, source: { producer: String(pl.producer || ''), producerFile: String(pl.producerFile || ''), producedAt: String(pl.producedAt || ''),
      project: String((pl.project && pl.project.name) || ''), via: String(via || ''), adoptedAt: new Date().toISOString() },
      coords: pl.coords || null, surface: String(pl.surface || ''), supports: (pl.supports || []).map(q => ({ name: String(q.name || ''), sta: +q.sta, skew: +q.skew })),
      depths: pl.depths || {}, notes: Array.isArray(pl.notes) ? pl.notes.map(String) : [], spans: pl.spans.map(keep) };
  }

  /* placer: see the header. dg = P.deckGeo (null, not in use or not matching this model: null, the flat placement) */
  function placer(P, G, dg) {
    if (!dg || dg.use === false || !Array.isArray(dg.spans)) return null;
    const nb = G.nb, ys = G.ys, FR = G.FR, S = dg.spans, ns = S.length;
    if (ns !== G.sup.length - 1 || S.some(s => s.girders.length !== nb)) return null;
    const dk = P.deck || {}, wsIn = Math.max(0, (+dk.tdeck || +dk.ts || 0) - (+dk.ts || 0));   // in: the deck above the structural slab (Bridge Geometry's top is the concrete top)
    const xbY = (k, y) => { const a = FR.xb(k, 0), b = FR.xb(k, nb - 1), y0 = ys[0], y1 = ys[nb - 1]; return a + (b - a) * (y - y0) / ((y1 - y0) || 1); };
    const spanOf = (X, Yt) => { let best = null;
      for (let k = 1; k <= ns; k++) { const A = xbY(k - 1, Yt), B = xbY(k, Yt), u = (X - A) / ((B - A) || 1e-9), out = u < 0 ? -u * (B - A) : u > 1 ? (u - 1) * (B - A) : 0;
        if (!best || out < best.out - 1e-9) best = { k, u, out }; }
      return best; };
    const wOf = (s, Yt) => { const g = s.girders; if (Yt <= ys[0]) return g[0] + (Yt - ys[0]); if (Yt >= ys[nb - 1]) return g[nb - 1] + (Yt - ys[nb - 1]);
      let i = 0; while (i < nb - 2 && Yt > ys[i + 1]) i++; return g[i] + (g[i + 1] - g[i]) * (Yt - ys[i]) / ((ys[i + 1] - ys[i]) || 1); };
    const grid = (s, u, w) => { const nc = s.cols.length, r = u * s.n, r0 = Math.max(0, Math.min(s.n - 1, Math.floor(r))), fr = r - r0;
      let c0 = 0; while (c0 < nc - 2 && w > s.cols[c0 + 1]) c0++; const fc = (w - s.cols[c0]) / ((s.cols[c0 + 1] - s.cols[c0]) || 1);
      const P0 = s.pts[r0 * nc + c0], P1 = s.pts[r0 * nc + c0 + 1], Q0 = s.pts[(r0 + 1) * nc + c0], Q1 = s.pts[(r0 + 1) * nc + c0 + 1];
      return [0, 1, 2].map(q => (1 - fr) * ((1 - fc) * P0[q] + fc * P1[q]) + fr * ((1 - fc) * Q0[q] + fc * Q1[q])); };
    const at = (X, Yt) => { const b = spanOf(X, Yt), s = S[b.k - 1]; return grid(s, b.u, wOf(s, Yt)); };
    const top = (X, Yt) => at(X, Yt)[2] - wsIn / 12;   // ft: the top of the structural slab
    const p00 = S[0].pts[0], origin = { x: Math.round(p00[0] / 100) * 100, y: Math.round(p00[1] / 100) * 100 };
    let zMin = Infinity; S.forEach(s => s.pts.forEach(p => { zMin = Math.min(zMin, p[2]); }));
    function map(X, Yt, dz, mode) {
      const p = at(X, Yt); let z;
      if (mode && mode.k === 'g') z = top(X, ys[mode.i]);
      else if (mode && mode.k === 'b') { const j = Math.max(0, Math.min(nb - 2, mode.j)), f = (Yt - ys[j]) / ((ys[j + 1] - ys[j]) || 1); z = (1 - f) * top(X, ys[j]) + f * top(X, ys[j + 1]); }
      else z = p[2] - wsIn / 12;
      return [p[0] - origin.x, p[1] - origin.y, z + dz];
    }
    const step = Math.min(...S.map(s => Math.max(...(s.L.length ? s.L : [5 * s.n])) / s.n));
    /* ytOf(w): the model's Yt of Bridge Geometry's offset w (span 1's girders; the inverse of wOf) */
    const ytOf = w => { const g = S[0].girders; if (w <= g[0]) return ys[0] + (w - g[0]); if (w >= g[nb - 1]) return ys[nb - 1] + (w - g[nb - 1]);
      let i = 0; while (i < nb - 2 && w > g[i + 1]) i++; return ys[i] + (ys[i + 1] - ys[i]) * (w - g[i]) / ((g[i + 1] - g[i]) || 1); };
    const breaks = [...new Set([].concat(...S.map(s => (s.crown || []).concat(s.edges || []))).map(ytOf).map(v => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);
    /* stations(xa, xb): xa, xb and the points between them no more than one grid step apart, so a long piece follows the deck */
    function stations(xa, xb) { const n = Math.max(1, Math.ceil((xb - xa) / Math.max(step, 0.5) - 1e-9)), out = [];
      for (let q = 0; q <= n; q++) out.push(xa + (xb - xa) * q / n); return out; }
    return { map, origin, zMin, stations, step, at, top, wsIn, xbY, ytOf, breaks };
  }

  window.SBDDeckGeo = { SCHEMA, VER, CH, RX, UNITS, check, record, placer };
})();
