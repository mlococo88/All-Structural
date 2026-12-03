/* apps/ps-bridge/ui/fills.js — window.PSBFills: the section fills of the Drawings tab sheets (PSFIL, 2026-12-03, engineer request: the
   Steel Bridge app's section fills, SFIL #1824, for PS Bridge; the precast girder in a colour of its own). Classic script, display and
   export only: nothing here computes an engineering value.

   The project setting P.drawings.fill ('off' | 'color' | 'hatch' | 'both'; absent or any other value: 'color', the default, as the Steel
   Bridge app), chosen on the Drawings tab ("Section fills"), saved with the project (engine/model.js header) and written only when it is
   not the default. Filled (ui/sheets.js): the typical section (deck slab, haunches, barriers / curbs / sidewalks, each precast girder
   with its voids left open), the strand pattern sheet (the girder at ℄ bearing and at midspan, voids open) and the deck reinforcement
   sheet (the slab and the barrier). The other sheets and the result-tab graphics are not filled.
     color  deck and haunch concrete #8f9aa5, barriers etc. #b9935a, precast girder #5e9c76 (sage green: its own colour), 50 % opacity;
     hatch  every part stippled (scattered dots and small open triangles, as AutoCAD AR-CONC), black;
     both   the colour at 30 % under the stipple;
     off    outlines only (the sheets as before the setting, entity for entity).
   DXF (R12: no transparency, no HATCH entity): each filled region is cut into horizontal bands at its vertices (a band between two
   vertex levels holds straight edge pieces only), each band's inside spans written as 4-corner SOLIDs: a region with holes (a box
   beam's or a voided slab's voids, round voids as 32-sided polygons) is filled exactly, the voids left open. Layers <layer>-FILL
   (S-DECK-FILL ACI 8, S-APPR-FILL ACI 43, S-GRDR-FILL ACI 113), opaque in CAD (freeze the layers or set their transparency there); the
   stipple as CIRCLE dots and closed POLYLINE triangles, each wholly inside the region and outside its holes, on <layer>-HATCH (ACI 7).
   Every fill entity is a SharedDxf background entity (o.bg; shared/dxf.js, unchanged): the preview draws it first, behind the outlines,
   strands, bars, text and dimensions, and each region's first SOLID carries the preview polygon (the outline with each hole joined to it
   by a zero-width cut and run the other way round, so the holes stay open on screen); the sheet functions draw the fills before the
   outlines, so they are behind them in the DXF too.
   The stipple: an adapted copy of the Steel Bridge app's stipple (apps/steel-bridge/engine/drawings.js, anchor `function stipple(D, l, P)`,
   SFIL), here with holes; to move to shared/ with it later (CLAUDE.md §3).

   API
     PSBFills.MODES, KIND           the modes; the kinds { conc, app, girder } with their colour and ACI colour
     PSBFills.modeOf(P)              the project's mode ('color' when absent or not a mode)
     PSBFills.region(D, l, kind, outer, holes)   fills polygon outer ([[x, y]], either way round) minus holes ([[[x, y]]]) for layer l
                                     (a D.layer name) in D.fillMode (set by the caller; absent or 'off': nothing)
     PSBFills.circle(x, y, d, n)     the n-sided (32) polygon of a round void of diameter d
     PSBFills.bands(outer, holes)    the band quadrilaterals of a region (the DXF SOLIDs); exported for the tests */
(function () {
  'use strict';
  const MODES = ['off', 'color', 'hatch', 'both'];
  const KIND = { conc: { c: '#8f9aa5', aci: 8 }, app: { c: '#b9935a', aci: 43 }, girder: { c: '#5e9c76', aci: 113 } };
  const modeOf = P => { const v = P && P.drawings && P.drawings.fill; return MODES.includes(v) ? v : 'color'; };
  const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  /* the ring cleaned: numbers, no repeated point (nor the first repeated at the end); null when it has no area */
  function ring(pts) {
    const R = (pts || []).map(p => [+p[0], +p[1]]).filter((p, i, a) => isFinite(p[0]) && isFinite(p[1]) && !(i && Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) < 1e-9));
    while (R.length > 1 && Math.hypot(R[0][0] - R[R.length - 1][0], R[0][1] - R[R.length - 1][1]) < 1e-9) R.pop();
    return R.length >= 3 && Math.abs(area(R)) > 1e-9 ? R : null;
  }
  const ccw = R => area(R) < 0 ? R.slice().reverse() : R, cw = R => area(R) > 0 ? R.slice().reverse() : R;
  const circle = (x, y, d, n) => { n = n || 32; const r = d / 2; return Array.from({ length: n }, (_, i) => [x + r * Math.cos(2 * Math.PI * i / n), y + r * Math.sin(2 * Math.PI * i / n)]); };
  /* bands(outer, holes): the region cut into horizontal bands at every vertex level; in each band the edges crossing it (sorted by x at
     mid-band) pair into inside spans (even-odd), each span a quadrilateral [[xa0, ya], [xa1, ya], [xb1, yb], [xb0, yb]] (counterclockwise) */
  function bands(outer, holes) {
    const rings = [outer, ...(holes || [])].map(ring).filter(Boolean); if (!rings.length) return [];
    const edges = []; rings.forEach(R => R.forEach((p, i) => { const q = R[(i + 1) % R.length]; if (Math.abs(p[1] - q[1]) > 1e-12) edges.push(p[1] < q[1] ? [p, q] : [q, p]); }));
    const ys = [...new Set(rings.flatMap(R => R.map(p => p[1])))].sort((a, b) => a - b), out = [];
    const xAt = (e, y) => e[0][0] + (e[1][0] - e[0][0]) * (y - e[0][1]) / (e[1][1] - e[0][1]);
    for (let j = 0; j + 1 < ys.length; j++) {
      const ya = ys[j], yb = ys[j + 1]; if (yb - ya < 1e-9) continue; const ym = (ya + yb) / 2;
      const X = edges.filter(e => e[0][1] <= ya + 1e-12 && e[1][1] >= yb - 1e-12).map(e => ({ m: xAt(e, ym), a: xAt(e, ya), b: xAt(e, yb) })).sort((u, v) => u.m - v.m);
      for (let k = 0; k + 1 < X.length; k += 2) { const L = X[k], Rr = X[k + 1]; if (Rr.m - L.m < 1e-12) continue;
        const Q = [[L.a, ya], [Rr.a, ya], [Rr.b, yb], [L.b, yb]];
        out.push(Math.abs(Q[0][0] - Q[1][0]) < 1e-12 ? [Q[0], Q[2], Q[3]] : Math.abs(Q[2][0] - Q[3][0]) < 1e-12 ? [Q[0], Q[1], Q[2]] : Q); }
    }
    return out;
  }
  /* the preview polygon: the outline counterclockwise, each hole clockwise, joined at the outline's first point by a zero-width cut */
  function keyhole(outer, holes) {
    const O = ccw(outer), p0 = O[0]; let pts = O.concat([p0]);
    holes.forEach(H => { const h = cw(H); pts = pts.concat(h, [h[0], p0]); });
    return pts;
  }
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const hsh = (i, j, n) => { let x = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(n | 0, 2246822519 | 0); x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
  /* stipple(D, l, O, H): AR-CONC-like dots and small open triangles inside O and outside every hole of H, at the plotted size of D.k: at
     most one in a 0.08 in (plotted) cell, placed and turned by a hash of the cell; each element only where it lies wholly in the region
     (adapted copy of the Steel Bridge app's stipple, SFIL; holes added) */
  function stipple(D, l, O, H) {
    const xs = O.map(p => p[0]), ys = O.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let s = 0.08 * D.k; while (((x1 - x0) / s + 1) * ((y1 - y0) / s + 1) > 40000) s *= 1.5;   // at most about 40 000 cells in one region
    const r = 0.004 * D.k, o = { bg: true }, ok = Q => Q.every(q => inPoly(q[0], q[1], O) && !H.some(h => inPoly(q[0], q[1], h)));
    for (let i = Math.floor(x0 / s); i <= Math.ceil(x1 / s); i++) for (let j = Math.floor(y0 / s); j <= Math.ceil(y1 / s); j++) {
      const u = n => hsh(i, j, n), cx = (i + 0.15 + 0.7 * u(1)) * s, cy = (j + 0.15 + 0.7 * u(2)) * s;
      if (u(3) < 0.12) continue;   // scattered: some cells empty
      if (u(3) < 0.32) { const a = (0.014 + 0.008 * u(4)) * D.k, t = u(5) * 2 * Math.PI, T = [0, 1, 2].map(m => [cx + a * Math.cos(t + m * 2 * Math.PI / 3), cy + a * Math.sin(t + m * 2 * Math.PI / 3)]);
        if (ok(T)) D.pline(l, T, true, undefined, o); }
      else if (ok([[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]])) D.circle(l, cx, cy, r, o); }
  }
  /* region(D, l, kind, outer, holes): the fill of outer minus holes in D.fillMode, on <l>-FILL / <l>-HATCH (l: a D.layer name) */
  function region(D, l, kind, outer, holes) {
    const mode = D.fillMode, K = KIND[kind]; if (!K || !MODES.includes(mode) || mode === 'off') return;
    const O = ring(outer); if (!O) return; const H = (holes || []).map(ring).filter(Boolean);
    const base = String(l).slice(D.px.length);
    if (mode !== 'hatch') { const lay = D.layer(base + '-FILL', K.aci), op = mode === 'both' ? 0.3 : 0.5, pp = keyhole(O, H);
      bands(O, H).forEach((Q, i) => D.solid(lay, Q, i ? { bg: true, color: K.c, opacity: op, noPreview: true } : { bg: true, color: K.c, opacity: op, poly: pp })); }
    if (mode !== 'color') stipple(D, D.layer(base + '-HATCH', 7), O, H);
  }
  window.PSBFills = { MODES, KIND, modeOf, region, circle, bands };
})();
