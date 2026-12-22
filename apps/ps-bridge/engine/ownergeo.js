/* apps/ps-bridge/engine/ownergeo.js — this app's geometry for the owner geometry warnings (window.PSBOwnerGeo). Classic script, no DOM.
   OGW (2026-11-30, engineer's decisions 2026-11-30): the rules, limits, texts and worked steps are shared/owner-geometry.js
   (window.SharedOwnerGeometry; RIDOT, CTDOT, MassDOT; AASHTO none). WARNINGS ONLY: no check, ratio, status, chip count or verdict reads them,
   and no computed result changes (the frozen engine/pbd-*.js and its owner rules table are not touched). This file gathers this project's
   geometry G (the shared file's header lists it), read at call time from PBD (ownerOf, girderGross, GIRDERS), PSBBridge (types, lines),
   PSBDesign (cellInputs), PSBSections (the MassDOT families) and PSBBridgeDL (faces, deck width):
     beam kind      of each girder type × line cell, from its library entry: NEXT F / NEXT D; MassDOT spread box, adjacent box, deck beam
                    (slab); CTDOT box beams: adjacent (butted) when the spacing is no more than the beam width + 6 in, else spread
                    (Decision pending engineer review); voided / solid deck slabs: adjacent deck units; NEBT, NEDBT and the PCI / other bulb
                    tees (a name with "BT"): bulb tees; every other shape: prestressed I-beam. Custom: by its own box / deck / next flags.
     fascia         each deck edge's line (1 and N_b), every span: the girder of the type on it; the shallowest one over the spans governs
                    (d = the beam depth h only: CTDOT "member depth" for a prestressed beam, decided by the engineer 2026-11-30; the same d for
                    RIDOT 9.4.1.4); bTop = its top flange width, w = its width (box beams).
     spacing        S: the bay next to the fascia line; bays: xs.bays.
     deck           cip when a type has t_s > 0; ts, tTot (t_s, or the dead-load thickness when entered separately) and the haunch t_h
                    (base.th): the least over the girder types.
     depth          one item per girder type: its span's length (continuous: continuity "composite" with 2 or more spans), d = h,
                    d_o = h + t_h + t_s (t_s > 0), d_slab = h + t_s (MassDOT 3.6.1.3 is steel only).
     sidewalks      xs.dl.sw<L|R> { w (from the deck edge to the curb face: the curb is in it), t } with DC2 / DW distributed (xs.dl.mode);
                    xs.dl.curbW, xs.dl.curbH (in, OPTIONAL: blank = 6 in), xs.dl.ctState ('yes' | 'no', OPTIONAL: absent = yes).
     roadway        W = PSBBridgeDL.deckWidth; c = max(the edge's traffic face, the sidewalk width) each side; the raised median xs.dl.med.w;
                    N_L = AASHTO 3.6.1.1.1 on the roadway between the live-load faces (PSBBridgeDL.llFace), SharedOwnerGeometry.lanes.
   check(P) -> null (owner AASHTO, or no cross-section) | the shared check's result. geometry(P) -> G. kindOf(inp, S) -> beam kind. */
(function () {
  'use strict';
  const SG = () => window.SharedOwnerGeometry;
  const fin = v => typeof v === 'number' && isFinite(v);
  const optNum = v => (v != null && v !== '' && fin(+v) ? +v : null);
  const lib = () => (typeof GIRDERS !== 'undefined' ? GIRDERS : null);   // the moved engine's library (pbd-library.js), shared global scope
  const famOf = name => { const S = window.PSBSections; return S && S.MD && Object.prototype.hasOwnProperty.call(S.MD, name) ? S.MD[name].src.fam : ''; };

  /* kindOf(inp, S): the beam kind of the engine inputs inp (girder name or Custom) at girder spacing S (ft) */
  function kindOf(inp, S) {
    const name = inp && inp.girder, L = lib(), e = name === 'Custom' ? (inp.cust || {}) : (L && L[name]) || {}, fam = famOf(name);
    if (fam === 'nextf' || (e.next && !/D\b/.test(String(name)))) return { kind: 'ps-next-f', fam: fam || 'next' };
    if (fam === 'nextd' || e.next) return { kind: 'ps-next-d', fam: fam || 'next' };
    if (fam === 'spread') return { kind: 'ps-box-spread', fam };
    if (fam === 'adj') return { kind: 'ps-box-adj', fam };
    if (fam === 'slab' || fam === 'solid' || e.deck) return { kind: 'ps-slab-adj', fam: fam || 'deck' };
    if (e.box) return { kind: fin(+e.w) && fin(S) && S * 12 - +e.w <= 6 + 1e-9 ? 'ps-box-adj' : 'ps-box-spread', fam: 'box' };
    if (fam === 'nebt' || fam === 'nedbt' || /BT|bulb/i.test(String(name))) return { kind: 'ps-bt', fam: fam || 'bt' };
    return { kind: 'ps-i', fam: fam || 'i' };
  }
  function cells(P) {
    const B = window.PSBBridge, D = window.PSBDesign; if (!B || !D || !window.girderGross) return [];
    const bays = (P.xs.bays || []).map(Number), nb = Math.round(+P.xs.nb), out = [];
    B.cells(P).forEach(c => { let inp, g; try { inp = D.cellInputs(P, c.k, c.g); g = window.girderGross(inp); } catch (e) { return; }
      const S = nb < 2 ? null : c.g === 1 ? bays[0] : c.g === nb ? bays[nb - 2] : (bays[c.g - 2] + bays[c.g - 1]) / 2, K = kindOf(inp, S), L = lib(), e = inp.girder === 'Custom' ? (inp.cust || {}) : (L && L[inp.girder]) || {};
      out.push({ ...c, inp, h: +g.h, bTop: fin(+g.btf) ? +g.btf : null, w: fin(+e.w) ? +e.w : fin(+g.btf) && K.kind === 'ps-box-spread' ? Math.max(+g.btf, +g.bbf || 0) : null, kind: K.kind, fam: K.fam,
        ts: +inp.ts || 0, tTot: inp.tsSeparate && +inp.tsDL > 0 ? +inp.tsDL : +inp.ts || 0, th: +inp.th || 0, L: +inp.L || +((P.spans.lengths || [])[c.s - 1]) }); });
    return out;
  }
  function road(P) {
    const DL = window.PSBBridgeDL, q = P.xs && P.xs.dl; if (!DL || !q || !DL.on(P)) return { err: 'the deck edges and sidewalks are not entered (Cross-section tab: DC2 and DW entered per girder type)' };
    try { const Wd = DL.deckWidth(P), c = s => Math.max(DL.edgeFace(P, s).f, +((q['sw' + s] || {}).w) > 0 ? +q['sw' + s].w : 0), rw = Wd - DL.llFace(P, 'L') - DL.llFace(P, 'R');
      return { Wd, cL: c('L'), cR: c('R'), med: +((q.med || {}).w) > 0 ? +q.med.w : 0, NL: SG().lanes(rw), roadway: rw, how: 'Cross-section tab, barriers and sidewalks; N_L = INT(w/12), 20 to 24 ft two lanes, AASHTO 3.6.1.1.1' };
    } catch (e) { return { err: e && e.message ? e.message : String(e) }; }
  }
  function geometry(P) {
    const xs = P.xs || {}, nb = Math.round(+xs.nb), bays = (xs.bays || []).map(Number), C = cells(P), DL = window.PSBBridgeDL, q = xs.dl, dlOn = !!(DL && q && DL.on(P)), side = {};
    ['L', 'R'].forEach(sd => { const g = sd === 'L' ? 1 : nb, F = C.filter(c => c.g === g).reduce((b, c) => (!b || c.h < b.h ? c : b), null);
      side[sd] = { oh: +xs['oh' + sd], S: sd === 'L' ? bays[0] : bays[bays.length - 1],
        fascia: F && nb >= 2 ? { label: `${F.label} (span ${F.s})`, line: g - 1, kind: F.kind, fam: F.fam, d: F.h, bTop: F.bTop, w: F.w, how: `${F.inp.girder}, beam depth h only` } : null }; });
    const cip = C.filter(c => c.ts > 0), mn = (a, k) => (a.length ? Math.min(...a.map(c => c[k])) : null);
    const byType = new Map(); C.forEach(c => { if (!byType.has(c.k)) byType.set(c.k, c); });
    const cont = P.spans.continuity === 'composite' && (P.spans.lengths || []).length >= 2;
    const depth = [...byType.values()].map(c => ({ label: `${c.label} (span ${c.s}, ${c.inp.girder})`, kind: c.kind, L: c.L, cont, d: c.h, dO: c.ts > 0 ? c.h + c.th + c.ts : null, dSlab: c.ts > 0 ? c.h + c.ts : null }));
    const sk = (xs.skews || []).map(Number).filter(fin), sw = s => (dlOn && q['sw' + s] && +q['sw' + s].w > 0 ? { w: +q['sw' + s].w, t: +q['sw' + s].t } : null);
    return { app: 'ps', nb, bays, skewMax: sk.length ? Math.max(...sk.map(Math.abs)) : null, kinds: [...new Set(C.map(c => c.kind))], fams: [...new Set(C.map(c => c.fam))], side,
      deck: { cip: cip.length > 0, ts: mn(cip, 'ts'), tTot: mn(cip, 'tTot'), haunch: mn(cip, 'th') }, depth, sw: { L: sw('L'), R: sw('R') },
      curbW: optNum(q && q.curbW), curbH: optNum(q && q.curbH), ctState: !(q && q.ctState === 'no'), road: road(P) };
  }
  function check(P) {
    const S = SG(), PBD = window.PBD; if (!P || !P.xs || !P.base || !S) return null;
    const own = PBD && PBD.ownerOf ? PBD.ownerOf(P.base) : P.base.owner; if (!own || own === 'AASHTO' || !S.rules(own).length) return null;
    return S.check(own, geometry(P));
  }
  /* OGF (2026-12-10, engineer: the owner geometry warnings "flashing yellow or flashing red if it's a more serious offense", the same as the
     Steel Bridge app): the geometry rules whose manual text is a "shall" (a mandatory requirement), the same set the Steel Bridge app's owner
     register marks 'shall-check' (apps/steel-bridge/engine/owners.js): RIDOT BDM 9.4.1.4 deck overhang (deck.oh), CTDOT BRSDM V2 9.7.1.1
     minimum deck thickness (deck.min) and V2 9.7.1.1.1CT minimum haunch (deck.hmin), MassDOT LRFD BDM 3.6.1.3 span to depth (sd.ratio, steel
     only: never listed here). This app's owner register (engine/pbd-model.js, the frozen engine's rules table) is not changed. Display only.
     shall(owner, rule) -> true when a warning of that rule is a "shall" exceedance. */
  const SHALL = { RIDOT: ['deck.oh', 'deck.hmin'], CTDOT: ['deck.min', 'deck.hmin'], MassDOT: ['sd.ratio'] };
  const shall = (owner, rule) => !!(SHALL[owner] && SHALL[owner].includes(rule));
  window.PSBOwnerGeo = { kindOf, geometry, check, shall, SHALL };
})();
