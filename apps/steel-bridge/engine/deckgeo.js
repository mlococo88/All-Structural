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
  /* 2026-12-09: the code moved to shared/deck-geometry.js (window.SharedDeckGeo), so the PS Bridge app reads the same channel; this file
     passes it this project's values. Same results, the same API as before. */
  const SD = window.SharedDeckGeo, RX = 'steelbridge';
  const job = P => { const dk = P.deck || {};
    return { L: (P.spans && P.spans.lengths) || [], nb: P.xs && P.xs.nb, bays: (P.xs && P.xs.bays) || [], ohL: P.xs && P.xs.ohL, ohR: P.xs && P.xs.ohR, skews: (P.xs && P.xs.skews) || [],
      deck: { total: +dk.tdeck || +dk.ts, structural: +dk.ts, haunch: +dk.haunch } }; };
  const check = (pl, P) => SD.check(pl, job(P)), record = SD.record;
  function placer(P, G, dg) {
    if (!dg || dg.use === false || !Array.isArray(dg.spans)) return null;
    const nb = G.nb, ys = G.ys, FR = G.FR, dk = P.deck || {}, wsIn = Math.max(0, (+dk.tdeck || +dk.ts || 0) - (+dk.ts || 0));   // in: the deck above the structural slab (Bridge Geometry's top is the concrete top)
    const xbY = (k, y) => { const a = FR.xb(k, 0), b = FR.xb(k, nb - 1), y0 = ys[0], y1 = ys[nb - 1]; return a + (b - a) * (y - y0) / ((y1 - y0) || 1); };
    return SD.placer(dg, { nb, ys, ns: G.sup.length - 1, xbY, wsIn });
  }
  window.SBDDeckGeo = { SCHEMA: SD.SCHEMA, VER: SD.VER, CH: SD.CH, RX, UNITS: SD.UNITS, check, record, placer };
})();
