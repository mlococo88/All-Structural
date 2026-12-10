/* shared/section-fill.js — the concrete stipple of the drawings' section fills (window.SharedSectionFill). Classic script, no DOM.
   PSFIL (2026-12-10; pending/ps-bridge.md): moved here, unchanged, from the Steel Bridge app (apps/steel-bridge/engine/drawings.js SFIL,
   2026-12-02: stipple, inPoly, hsh) and its adapted copy in PS Bridge (apps/ps-bridge/ui/fills.js PSFIL, 2026-12-03: the same with
   holes). Loaded by apps/steel-bridge/index.html and apps/ps-bridge/index.html before their drawing code. Display and export only:
   nothing here computes an engineering value. Adapted copies not moved (single-file tools, kept as they are): Concrete Beam Capacity.html,
   Spread Footing.html, Retaining Wall Designer.html, Section Property Calculator.html, Bridge Geometry.html.
     inPoly(x, y, P)         true when the point is inside polygon P ([[x, y]], either way round; even-odd rule)
     hsh(i, j, n)            a hash of the integers i, j, n in [0, 1) (the stipple's placement of each cell)
     stipple(D, l, O, H)     AR-CONC-like dots (CIRCLE) and small open triangles (closed POLYLINE) on layer l of the SharedDxf drawing D,
                             inside polygon O and outside every polygon of H (holes; absent: none), at the plotted size of D.k: at most
                             one element in a 0.08 in (plotted) cell, placed and turned by a hash of the cell; each element only where it
                             lies wholly in the region; every element a background entity ({ bg: true }). With no holes it draws
                             exactly what the Steel Bridge app's stipple(D, l, P) drew (the same entities in the same order). */
(function () {
  'use strict';
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const hsh = (i, j, n) => { let x = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(n | 0, 2246822519 | 0); x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
  function stipple(D, l, O, H) {
    H = H || [];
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
  window.SharedSectionFill = { inPoly, hsh, stipple };
})();
