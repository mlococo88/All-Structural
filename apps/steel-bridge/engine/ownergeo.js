/* apps/steel-bridge/engine/ownergeo.js — this app's geometry for the owner geometry warnings (window.SBDOwnerGeo). Classic script, no DOM.
   OGW (2026-11-30, engineer's decisions 2026-11-30): the rules, limits, texts and worked steps are shared/owner-geometry.js
   (window.SharedOwnerGeometry, every owner: RIDOT, CTDOT, MassDOT; AASHTO none). WARNINGS ONLY: no ratio, status, FAIL or verdict reads
   them and no computed result changes. This file only gathers this project's geometry G (the shared file's header lists it):
     fascia girder  each deck edge's line (0 and N_b − 1): its plate girder by the app's plate-of-line rule (SBDAnalysis.plateOfLine), its
                    shallowest plate segment, d = D + t_ft + t_fb (steel depth). Decision (engineer, 2026-12-02, fixlog SBAPPR3, OGW): the depth Auto design's
                    overhang limit uses (engine/autodesign.js ohLimit / ohCands: the web depth plus the thinnest flange pair) and the
                    span-to-depth note (depthFlag: the shallowest segment).
     spacing        S: the bay next to the fascia girder; bays: xs.bays.
     deck           cip: always (a cast-in-place deck); ts = deck.ts, tTot = deck.tdeck, haunch = deck.haunch.
     depth          one item per girder type: the longest span (continuous: the project's continuity), d_s and d_o of
                    SBDAutoDesign.depthFlag when loaded, else the same expressions here (D + t_ft + t_fb; + haunch + t_deck when composite);
                    dSlab = d_s + t_s (MassDOT 3.6.1.3: the beam plus the design slab).
     sidewalks      xs.sidewalks.<L|R>.w (deck edge to the curb face, so the curb is in it) and .t; curb width xs.sidewalks.curbW (in, OPTIONAL:
                    absent or blank = 6 in), approach curb reveal xs.sidewalks.curbH (in, OPTIONAL: blank = 6 in), CTDOT state highway
                    xs.ctState ('yes' | 'no', OPTIONAL: absent = yes). Settings › Owner and load modifiers, and the Sidewalks card.
     roadway        SBDLoads (fromModel + compute): deck width W, each side's edge traffic face f and sidewalk curb face (c = max(f, w_sw)),
                    the raised median, N_L and the live-load roadway of the loads module (AASHTO 3.6.1.1.1).
   check(P) -> null (owner AASHTO, or no cross-section) | the shared check's result. geometry(P) -> G. */
(function () {
  'use strict';
  const SG = () => window.SharedOwnerGeometry;
  const fin = v => typeof v === 'number' && isFinite(v);
  const optNum = v => (v != null && v !== '' && fin(+v) ? +v : null);

  function fascia(P, sd, nb) {
    const AN = window.SBDAnalysis, j = sd === 'L' ? 0 : nb - 1, G = P.girders || [];
    const k = AN && AN.plateOfLine ? AN.plateOfLine(P, j, nb) : -1, g = G[k];
    if (!g || !(g.segments || []).length) return null;
    const sg = g.segments.reduce((b, s) => (!b || s.D + s.topT + s.botT < b.D + b.topT + b.botT ? s : b), null), n = (x, d) => window.SharedSteps.n(x, d);
    const RL = window.SBDRolled, rolled = !!(RL && RL.label && g.segments.every(s => RL.label(s)));
    return { label: g.label || g.id || `G${k + 1}`, line: j, kind: 'steel-i', fam: rolled ? 'rolled' : 'plate', d: sg.D + sg.topT + sg.botT, bTop: sg.topB, w: null, rolled,
      how: `plate girder of the line; its shallowest segment x = ${n(sg.x0, 2)} to ${n(sg.x1, 2)} ft: D + t_ft + t_fb = ${n(sg.D, 3)} + ${n(sg.topT, 4)} + ${n(sg.botT, 4)} in` };
  }
  function road(P) {
    const LD = window.SBDLoads; if (!LD || !LD.fromModel || !LD.compute) return { err: 'the loads module is not loaded' };
    try { const { b, p } = LD.fromModel(P, { girder: 0 }), R = LD.compute(b, p); if (R.errors && R.errors.length) return { err: R.errors[0] };
      const geo = R.regions[0].geo, c = sd => Math.max(R.base['f' + sd], R.ll && R.ll[sd] && R.ll[sd].sw > 0 ? R.ll[sd].sw : 0), xs = P.xs || {};
      return { Wd: geo.Wdeck, cL: c('L'), cR: c('R'), med: +((xs.median || {}).w) > 0 ? +xs.median.w : 0, NL: geo.NL, roadway: geo.roadway, how: 'Loads & LLDF tab, the cross-section steps' };
    } catch (e) { return { err: e && e.message ? e.message : String(e) }; }
  }
  function depthItems(P) {
    const AD = window.SBDAutoDesign, spans = ((P.spans || {}).lengths || []).map(Number).filter(v => v > 0); if (!spans.length) return [];
    const cont = P.spans.continuity !== 'simple' && spans.length > 1, L = Math.max(...spans), d = P.deck || {}, comp = d.composite !== false;
    return (P.girders || []).map((g, gi) => { if (!(g.segments || []).length) return null;
      let q = null; try { q = AD && AD.depthFlag ? AD.depthFlag(P, gi) : null; } catch (e) { q = null; }
      const sg = g.segments.reduce((b, s) => (!b || s.D + s.topT + s.botT < b.D + b.topT + b.botT ? s : b), null), ds = q ? q.ds : sg.D + sg.topT + sg.botT;
      const dO = q ? (q.comp ? q.dO : null) : comp ? ds + (+d.haunch || 0) + (+d.tdeck > 0 ? +d.tdeck : +d.ts || 0) : null;
      return { label: g.label || g.id || `G${gi + 1}`, kind: 'steel-i', L, cont, d: ds, dO, dSlab: comp ? ds + (+d.ts || 0) : null }; }).filter(Boolean);
  }
  function geometry(P) {
    const xs = P.xs || {}, nb = Math.round(+xs.nb), bays = (xs.bays || []).map(Number), sw = xs.sidewalks || {}, d = P.deck || {}, side = {};
    ['L', 'R'].forEach(sd => { side[sd] = { oh: +xs['oh' + sd], S: sd === 'L' ? bays[0] : bays[bays.length - 1], fascia: nb >= 2 ? fascia(P, sd, nb) : null }; });
    const RL = window.SBDRolled, rolledOnly = !!(RL && RL.label && (P.girders || []).length && (P.girders || []).every(g => (g.segments || []).every(s => RL.label(s))));
    const sk = (xs.skews || []).map(Number).filter(fin);
    return { app: 'steel', nb, bays, skewMax: sk.length ? Math.max(...sk.map(Math.abs)) : null, kinds: ['steel-i'], fams: [], rolledOnly, side,
      deck: { cip: true, ts: +d.ts, tTot: +d.tdeck > 0 ? +d.tdeck : +d.ts, haunch: +d.haunch },
      depth: depthItems(P), sw: { L: sw.L ? { w: +sw.L.w, t: +sw.L.t } : null, R: sw.R ? { w: +sw.R.w, t: +sw.R.t } : null },
      curbW: optNum(sw.curbW), curbH: optNum(sw.curbH), ctState: xs.ctState !== 'no', road: road(P) };
  }
  function check(P) {
    const S = SG(); if (!P || !P.xs || !S) return null;
    const own = (P.ownerRules || {}).owner; if (!own || own === 'AASHTO' || !S.rules(own).length) return null;
    return S.check(own, geometry(P));
  }
  window.SBDOwnerGeo = { geometry, check };
})();
