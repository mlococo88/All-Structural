/* apps/ps-bridge/engine/deckgeo.js — the deck geometry from Bridge Geometry (window.PSBDeckGeo). Classic script, no DOM.
   Created 2026-12-09 (DKG, the Steel Bridge app's: engineer 2026-12-09, "same Revit and Dynamo updates we added to the Steel Bridge
   app"; decisions (1)-(4) and (b): the export is the final state, the top of girder from the deck profile). Geometry only: nothing here
   feeds a design check.

   Channel bridgeSuite.v1.deckGeometry, _schema 'bridge-deck-geometry' v1 (HANDOFF.md §4.18), receiver id 'psbridge' (this app's own).
   The reader is shared with the Steel Bridge app: shared/deck-geometry.js (window.SharedDeckGeo); this file passes it this project's
   values. The pull (ui/handoffs.js) stores the payload's geometry in the optional project field deckGeo (engine/model.js header); no
   design input changes. engine/revitexport.js then maps the model's pieces onto it (placer).

   check(pl, P) -> { err, warn, rows } (SharedDeckGeo.check): the payload against this project: spans, girder lines, spacings,
     overhangs, skews; the deck thickness as the 3D view draws it (the largest total and structural thickness of the girder types, the
     largest haunch)
   record(pl, via) -> the deckGeo field to store
   placer(P, G, dg) -> null (flat) or SharedDeckGeo's placer; G = PSB3DUI.geom(P): x along (in), z across from G1 (in). Its X = x / 12,
     Yt = z / 12; the bearing lines from G.xb; the deck above the structural slab (G.deck.tsT − ts, in) is above Bridge Geometry's top of
     structural slab, so the concrete top is Bridge Geometry's top of deck. */
(function () {
  'use strict';
  const SD = () => window.SharedDeckGeo, RX = 'psbridge';
  function deckOf(P) {   // in: as the 3D view (ui/view3d.js geom): the largest of the girder types on the lines
    const BR = window.PSBBridge, DS = window.PSBDesign; let ts = 0, tsT = 0, th = null;
    try { BR.cells(P).forEach(c => { const inp = DS.cellInputs(P, c.k, c.g), t = +inp.ts || 0, tT = inp.tsSeparate && +inp.tsDL > t ? +inp.tsDL : t;
      ts = Math.max(ts, t); tsT = Math.max(tsT, tT); if (+inp.th >= 0) th = Math.max(th == null ? 0 : th, +inp.th || 0); }); } catch (e) { /* the check shows what it has */ }
    return { total: tsT, structural: ts, haunch: th };
  }
  const job = P => ({ L: (P.spans && P.spans.lengths) || [], nb: P.xs && P.xs.nb, bays: (P.xs && P.xs.bays) || [], ohL: P.xs && P.xs.ohL, ohR: P.xs && P.xs.ohR,
    skews: (P.xs && P.xs.skews) || [], deck: deckOf(P) });
  const check = (pl, P) => SD().check(pl, job(P)), record = (pl, via) => SD().record(pl, via);
  function placer(P, G, dg) {
    if (!dg || dg.use === false || !Array.isArray(dg.spans) || !G || !G.xb) return null;
    return SD().placer(dg, { nb: G.nb, ys: G.ys, ns: G.ns, xbY: (k, Yt) => G.xb(k, Yt) / 12, wsIn: Math.max(0, G.deck.tsT - G.deck.ts) });
  }
  window.PSBDeckGeo = { get SCHEMA() { return SD().SCHEMA; }, get VER() { return SD().VER; }, get CH() { return SD().CH; }, RX, check, record, placer };
})();
