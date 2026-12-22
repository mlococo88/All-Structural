/* apps/ps-bridge/ui/view3d.js — the "3D view" output tab (window.PSB3DUI). Classic script. Display only: nothing here feeds a result.
   Created 2026-11-13 (docs/ps-bridge-plan.md §5 row 3c, §2.3; PS-3 / PS-6: the Steel Bridge app's 3D view). The pattern (renderer, lights,
   OrbitControls with damping, sprite labels, layer toggles, the camera kept in the page's ui state, Reset view, Save PNG, the "Loading the 3D
   library" wait for the deferred three.js) is copied from apps/steel-bridge/ui/view3d.js (window.SBD3DUI: label, init, saveCam, loop, resize,
   the end of build, css, render), to move to shared/ later (CLAUDE.md §3); the geometry is this app's (geom below). Needs three.js r128 and
   its OrbitControls: the steel app's pinned CDN files (cdnjs three.js/r128, jsdelivr three@0.128.0 examples/js/controls/OrbitControls.js;
   CLAUDE.md §2, no new library, no version change).

   geom(P) (no DOM, no three.js; tests/engine/psbridge-view3d.test.mjs): every dimension read from the project and the moved engine's own
   pure geometry functions, no calculation result:
     girder lines: each girder type on each of its lines (PSBBridge.cells; lines with no type are not drawn), its engine inputs
       (PSBDesign.cellInputs) → the shape of the girder library (girderGross: NEXT flange width from that line's S, halfPolygon outline,
       sectionVoids) extruded between the bearings; line g at its offset from G1 (the bays, unequal allowed), the bearings on the skewed
       support lines (as the Steel Bridge app's framing: x = support station + (z − z_mid) tan θ), the girder length past ℄ bearing
       (opt.endOh) at the abutments;
     deck: t_s (the largest of the types; none when 0), its skewed plan outline from the left to the right deck edge (overhangs); haunch
       t_h over each girder's top width (not for box and deck beams, as the engine); barriers and sidewalks of the Cross-section tab
       (P.xs.dl widths; heights schematic: Decision PS3c-D2);
     diaphragms entered per type (loads.diaph: a from the left ℄ bearing), drawn across the bays next to each line that has one, parallel
       to the supports (schematic depth and thickness, PS3c-D3); spans made continuous (composite): a continuity diaphragm on each pier line
       (PS3c-D4); supports: bearing pads (opt.Lpad), seats and pier caps along the support lines (schematic);
     strands (layer, the girder type shown on the output tabs, on each of its lines): each strand at the position the strand-pattern
       graphic draws it (PSBStrandGfx.xy, the old app's strandXY; NEXT in the two stems, PS-27): straight strands end to end (the debonded
       length of a debonded strand in its own colour), draped strands from y_end at ℄ bearing to y_mid at the hold-down points frac × L from
       each ℄ bearing (PS-13), the rows at their engine y (strandSys).
   Units: inches; x along the bridge from Abut. 1 at the line midway between G1 and G<nb>, y up (0 = the soffit of the deepest girder), z
   across from G1 (the Steel Bridge app's axes).

   Camera: orbit (left drag / one finger), pan (right drag / two fingers), zoom (wheel / pinch); kept in psb2.ui (ui.v3d.cam) and restored on
   reload; layer toggles ui.v3d.lay (psb2.ui; no new storage key, CLAUDE.md §5). render(host, ctx), ctx = { P, ui, saveUi }. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LAY = [['girder', 'Girders', true], ['deck', 'Deck and haunch', true], ['app', 'Barriers and sidewalks', true], ['dia', 'Diaphragms', true],
    ['brg', 'Bearings and supports', true], ['str', 'Strands (type shown)', true], ['lbl', 'Labels', true], ['dg', 'Diagram', true],
    // batch G8 (2026-11-15): the old app's 3D reinforcement cage items (O:5127-5361), for the girders whose strands are drawn; off at first
    ['stir', 'Stirrups', false], ['lon', 'Longitudinal bars', false], ['spl', 'Splitting steel (h/4)', false], ['cam', 'Cambered shape (× 12)', false], ['sfc', 'Strand stress colour', false]];
  const CAM_X = 12, NSEG = 24;   // batch G8: the camber drawn × 12 (the old app's exaggeration); segments along a strand for the stress colour
  /* the girder types' colours (concrete tints), in type order */
  /* PR 8b (2026-11-14; the Steel Bridge app's 3D view, apps/steel-bridge/ui/view3d.js DG / V3B_DG): the diagrams drawn as a fence beside
     each girder drawn, from each girder type × line's engine result (R.diagrams: k-ft, kip at the engine's stations, x from the left ℄
     bearing; the envelopes as the engine combines them: Strength I with η and the owner's LL multiplier, Service I), the + moment drawn down
     by default, a Scale; the value under the pointer. Display only. */
  const DG = [['off', 'No diagram'], ['mStr', 'Moment: Strength I envelope', 'M_StrI_pos', 'M_StrI_neg', 'k-ft'], ['mSvc', 'Moment: Service I envelope', 'M_SrvI_pos', 'M_SrvI_neg', 'k-ft'],
    ['mLL', 'Moment: LL+IM envelope (per girder)', 'M_LLpos', 'M_LLneg', 'k-ft'], ['mDC', 'Moment: DC (girder, DC1, DC2)', 'M_DC', null, 'k-ft'], ['mDW', 'Moment: DW', 'M_DW', null, 'k-ft'],
    ['vStr', 'Shear: Strength I envelope', 'V_StrI_pos', 'V_StrI_neg', 'kip'], ['vLL', 'Shear: LL+IM envelope (per girder)', 'V_LLpos', 'V_LLneg', 'kip'], ['vDC', 'Shear: DC (girder, DC1, DC2)', 'V_DC', null, 'kip']];
  /* series(R, d): the diagram d of a result: { x (ft), hi, lo, u } (lo: the second branch of an envelope) */
  function series(R, d) {
    const D = DG.find(q => q[0] === d), rows = (R && R.diagrams) || []; if (!D || !D[2] || !rows.length) return null;
    return { x: rows.map(r => +r.x), hi: rows.map(r => +r[D[2]]), lo: D[3] ? rows.map(r => +r[D[3]]) : null, u: D[4], L: +R.L };
  }
  const TCOL = ['#a9b4c2', '#c9a27e', '#9fb89a', '#c2a3c4', '#d1c38a', '#8fb3c9', '#c79494', '#a6a6a6'];
  const RAIL_H = 42, POST = 3;   // PR 9: a railing or fence post (schematic)
  const BAR_H = 32, SW_CURB = 0, DIA_T = 10, CONT_T = 24, PAD_T = 3, SEAT = 42;   // schematic sizes (in): PS3c-D2 … D5
  /* FOB (2026-11-24, engineer: "a fence or railing on top of the concrete barrier … the renderings … show it as basically embedded in the
     concrete"; display only): the one helper for the top of a deck-edge barrier or curb, used by this 3D view and by ui/xsfig.js (the
     cross-section figure, and through it the typical-section DXF of ui/sheets.js). BAR_PROF: the schematic barrier outline the figure and
     the DXF draw (Decision XS-D1), as fractions [u / b_w, y / BAR_H], u from the deck edge toward the roadway: flat top over 0.45 b_w, the
     traffic face sloping to 0.25 BAR_H at 0.75 b_w and to the deck at b_w. The 3D view draws the barrier as a BAR_H block: the same top
     over the flat 0.45 b_w (pending engineer review: beyond it a post on the sloped face starts below the block's top). */
  const BAR_PROF = [[0, 0], [1, 0], [0.75, 0.25], [0.45, 1], [0, 1]];
  /* topOf(pts, u): the top surface of an outline [[u, y]] at u (the highest y of its edges over u), null where the outline is not over u */
  function topOf(pts, u) { let t = null; const n = pts.length;
    for (let i = 0; i < n; i++) { const [a0, a1] = pts[i], [b0, b1] = pts[(i + 1) % n], lo = Math.min(a0, b0), hi = Math.max(a0, b0);
      if (u < lo - 1e-9 || u > hi + 1e-9) continue; const y = hi - lo < 1e-9 ? Math.max(a1, b1) : a1 + (b1 - a1) * (u - a0) / (b0 - a0); t = t === null ? y : Math.max(t, y); }
    return t; }
  /* edgeTop(P, sd, u): the height (in) above the top of the deck of the top of side sd's barrier or curb at u in from that deck edge (the
     barrier on the sidewalk slab where the slab is at least as wide, the curb where the slab is under its width; as the figures place
     them), null where neither is under u: the base of a sidewalk railing or fence there */
  /* GEOM (2026-11-24, engineer: draw a Geometry-mode barrier with its actual profile in every renderer; display only): barGeo(P, sd) is
     side sd's barrier entered by its geometry (BARG, P.xs.dl.bar<sd>.bMode 'geom', shared/barrier.js) as { geo: true, pts (its outline
     [[u, y]] in, u from the deck edge), bw (its width at the deck, in), h (in) }, else null (an entered barrier, a curb, an invalid shape:
     drawn as before). The figure, the DXF and this view draw that outline; edgeTop seats a fence on its top. */
  function barGeo(P, sd) {
    const dl = P && P.xs && P.xs.dl, e = dl && dl['bar' + sd], B = typeof window !== 'undefined' && window.SharedBarrier;
    if (!e || e.type === 'curb' || e.bMode !== 'geom' || !B) return null;
    const G = B.compute(B.spec(e)); return G && G.ok ? { geo: true, pts: G.pts.map(p => [p[0], p[1]]), bw: G.bDeck * 12, h: G.h } : null;
  }
  function edgeTop(P, sd, u) {
    const dl = P && P.xs && P.xs.dl; if (!dl) return null;
    const e = dl['bar' + sd] || {}, s = dl['sw' + sd] || {}, w = (+s.w || 0) * 12, t = +s.t || 0, on = d => w > 0 && t > 0 && d <= w + 1e-9 ? t : 0;
    if (e.type === 'curb') { const cw = +e.cw || 0, ch = +e.ch || 0; return cw > 0 && ch > 0 && u >= -1e-9 && u <= cw + 1e-9 ? on(cw) + ch : null; }
    const gb = barGeo(P, sd), bw = gb ? gb.bw : (+e.bw || 0) * 12; if (!(bw > 0)) return null;
    const f = topOf(gb ? gb.pts : BAR_PROF.map(([a, b]) => [a * bw, b * BAR_H]), u); return f === null ? null : (w > 0 && t > 0 && w >= bw ? t : 0) + f;
  }
  const isNum = v => typeof v === 'number' && isFinite(v);
  const tan = d => Math.tan((+d || 0) * Math.PI / 180);

  /* geom(P): the bridge in numbers (see the header). { errors, nb, ns, spans, sup, skews, ys, yc, girders, deck, haunch, app, dia, cont, pads,
     seats, strands, labels, types } */
  function geom(P, o) {   // o (2026-11-14, PR 8b): { strLine: g } the strands of every girder on line g (the close-up) in place of the type shown
    const out = { errors: [], girders: [], dia: [], cont: [], pads: [], seats: [], strands: [], app: [], haunch: [], types: [] };
    const BR = window.PSBBridge, DS = window.PSBDesign, SG = window.PSBStrandGfx;
    if (!P || !P.xs || !P.spans || !BR || !DS) { out.errors.push('No project.'); return out; }
    const nb = P.xs.nb, spans = P.spans.lengths.map(Number), ns = spans.length, ys = [0];
    (P.xs.bays || []).forEach(b => ys.push(ys[ys.length - 1] + +b));
    const sup = [0]; spans.forEach(L => sup.push(sup[sup.length - 1] + L));
    const skews = sup.map((_, k) => +((P.xs.skews || [])[k]) || 0), yc = ys[ys.length - 1] / 2;
    const xb = (k, z) => (sup[k] + (z - yc) * tan(skews[k])) * 12;   // ℄ bearing of support k at the transverse position z (ft from G1), in
    Object.assign(out, { nb, ns, spans, sup, skews, ys, yc, ohL: +P.xs.ohL || 0, ohR: +P.xs.ohR || 0, cont: [], xb });
    const T = BR.types(P), cells = BR.cells(P), shown = BR.shown(P);
    out.types = T.map((t, k) => ({ k, label: t.label, span: t.span, lines: BR.typeLines(P, k), col: TCOL[k % TCOL.length] }));
    // each type × line: its inputs and section
    cells.forEach(c => {
      let inp, g; try { inp = DS.cellInputs(P, c.k, c.g); g = girderGross(inp); } catch (e) { out.errors.push(`${c.label} on G${c.g}: ${e.message}`); return; }
      const s = c.s, z = ys[c.g - 1] * 12, ka = s - 1, kb = s, oh = (+((inp.opt && inp.opt.endOh) || 0));
      const xa = xb(ka, ys[c.g - 1]), xe = xb(kb, ys[c.g - 1]);
      const th = (g.isBox || g.isDeck) ? 0 : (+inp.th || 0), ts = +inp.ts || 0, tsT = inp.tsSeparate && +inp.tsDL > ts ? +inp.tsDL : ts;   // DKT (2026-12-03): tsT the total deck thickness (with a separate dead-load thickness, e.g. an integral wearing course)
      out.girders.push({ k: c.k, s, g: c.g, label: c.label, girder: inp.girder, z, xa, xb: xe, L: +inp.L, x0: xa - (ka === 0 ? oh : 0), x1: xe + (kb === ns ? oh : 0),
        h: +g.h, th, ts, tsT, top: g.isNext ? +g.btf : (g.isBox || g.isDeck) ? +g.w : +g.btf, bot: g.isNext ? +g.next.B : (g.isBox || g.isDeck) ? +g.w : +g.bbf,
        kind: g.isNext ? 'next' : g.isBox ? 'box' : g.isDeck ? 'deck' : 'i', half: halfPolygon(g), voids: sectionVoids(g), next: g.isNext ? { stemCC: g.next.stemCC, B: g.next.B } : null,
        diaph: (inp.loads.diaph || []).filter(d => +d.P > 0 && +d.a >= 0 && +d.a <= +inp.L).map(d => +d.a), Lpad: +((inp.opt && inp.opt.Lpad) || 12), inp, gg: g,
        shown: !!(shown && shown.k === c.k), col: TCOL[c.k % TCOL.length] });
    });
    if (!out.girders.length) { out.errors.push('No girder type on any girder line: assign the girder types (Girders & strands tab).'); return out; }
    // vertical datum: the deck soffit above the deepest girder + haunch
    const yD = Math.max(...out.girders.map(q => q.h + q.th)), ts = Math.max(...out.girders.map(q => q.ts)), tsT = Math.max(...out.girders.map(q => q.tsT)), yTop = yD + tsT;   // DKT: drawn at the total thickness
    out.girders.forEach(q => { q.yBot = yD - q.th - q.h; q.yTop = yD - q.th; if (q.th > 0) out.haunch.push({ s: q.s, g: q.g, x0: q.xa, x1: q.xb, y0: q.yTop, y1: yD, w: q.top, z: q.z }); });
    const zL = -out.ohL * 12, zR = (ys[nb - 1] + out.ohR) * 12;
    out.deck = { ts, tsT, yBot: yD, yTop, zL, zR, x: [xb(0, -out.ohL), xb(ns, -out.ohL), xb(ns, ys[nb - 1] + out.ohR), xb(0, ys[nb - 1] + out.ohR)] };
    // barriers and sidewalks (Cross-section tab, P.xs.dl; without it the base design's barrier base width)
    const dl = P.xs.dl, gbs = { L: barGeo(P, 'L'), R: barGeo(P, 'R') }, bw = s => gbs[s] ? gbs[s].bw : dl ? (+((dl['bar' + s] || {}).bw) || 0) * 12 : (+((P.base && P.base.deck && P.base.deck.bBar) || 0)), sw = s => dl ? (dl['sw' + s] || {}) : {};   // GEOM: a Geometry-mode barrier's own width
    // PR 9: the sidewalk from the deck edge (as engine/bridge-dl.js loads it and the cross-section figure draws it; XS-D3 resolved), the
    // barrier or curb on it where it is under; a curb and railing deck edge; a railing or fence on the sidewalk; the raised median
    const zr = (ze, dir, a, b) => ({ z0: Math.min(ze + dir * a, ze + dir * b), z1: Math.max(ze + dir * a, ze + dir * b) });
    [['L', zL, 1], ['R', zR, -1]].forEach(([s, ze, dir]) => { const b = bw(s), w = (+sw(s).w || 0) * 12, t = +sw(s).t || 0, e = dl ? (dl['bar' + s] || {}) : {}, on = d => w > 0 && t > 0 && d <= w + 1e-9 ? t : 0;
      if (e.type === 'curb') { const cw = +e.cw || 0, ch = +e.ch || 0, rp = (+e.rp || 0) * 12;
        if (cw > 0 && ch > 0) out.app.push({ kind: 'curb', side: s, ...zr(ze, dir, 0, cw), y0: yTop + on(cw), h: ch });
        if (+e.rw > 0) out.app.push({ kind: 'rail', side: s, ...zr(ze, dir, rp - POST / 2, rp + POST / 2), y0: yTop + Math.max(on(rp), rp <= cw + 1e-9 ? on(cw) + ch : 0), h: RAIL_H }); }
      else if (b > 0) out.app.push({ kind: 'bar', side: s, ...zr(ze, dir, 0, b), y0: yTop + (w > 0 && t > 0 && w >= b ? t : 0), h: gbs[s] ? gbs[s].h : BAR_H, ...(gbs[s] ? { geo: true, pts: gbs[s].pts, ze, dir } : {}) });   // GEOM: its outline
      if (w > 0 && t > 0) out.app.push({ kind: 'sw', side: s, ...zr(ze, dir, 0, w), y0: yTop, h: t + SW_CURB });
      const fx = (+sw(s).fenceX || 0) * 12; if (w > 0 && fx > 0 && (+sw(s).fence > 0 || sw(s).fence == null)) { const et = edgeTop(P, s, fx);   // FOB: on the barrier or curb top where one is under it
        out.app.push({ kind: 'fence', side: s, ...zr(ze, dir, fx - POST / 2, fx + POST / 2), y0: yTop + (et !== null ? et : t), h: RAIL_H }); } });
    { const md = dl && dl.med, zc = (zL + zR) / 2; if (md && +md.w > 0 && +md.t > 0) out.app.push({ kind: 'med', z0: zc - md.w * 6, z1: zc + md.w * 6, y0: yTop, h: +md.t }); }
    // diaphragms: in each bay next to a line whose type has one at a (from the left ℄ bearing of each line, parallel to the supports)
    const at = (s, g) => out.girders.find(q => q.s === s && q.g === g);
    for (let s = 1; s <= ns; s++) for (let g = 1; g < nb; g++) { const A = at(s, g), B = at(s, g + 1); if (!A || !B) continue;
      const clear = (B.z - A.z) - (A.top + B.top) / 2; if (clear <= 1) continue;   // adjacent units (boxes, deck beams, NEXT side by side): none
      [...new Set([...A.diaph, ...B.diaph])].sort((p, q) => p - q).forEach(a => { const fa = a * 12, h = 0.75 * Math.min(A.h, B.h);
        out.dia.push({ s, bay: g, a, xa: A.xa + fa, xc: B.xa + fa, za: A.z, zc: B.z, y0: Math.max(A.yTop, B.yTop) - h, y1: Math.min(A.yTop, B.yTop), t: DIA_T }); }); }
    // spans made continuous for composite loads (5.12.3.3, PS-7): a continuity diaphragm on each pier line, between the exterior girders
    if (P.spans.continuity === 'composite' && ns >= 2) for (let k = 1; k < ns; k++) {
      const gs = out.girders.filter(q => q.s === k || q.s === k + 1), y0 = Math.min(...gs.map(q => q.yBot));
      out.cont.push({ k, za: ys[0] * 12, zc: ys[nb - 1] * 12, xa: xb(k, ys[0]), xc: xb(k, ys[nb - 1]), y0, y1: yD, t: CONT_T }); }
    // bearings (pads under each girder end; NEXT: one under each stem) and the seats / pier caps along the support lines
    out.girders.forEach(q => [q.xa, q.xb].forEach(x => { const zs = q.kind === 'next' ? [q.z - q.next.stemCC / 2, q.z + q.next.stemCC / 2] : [q.z], w = q.kind === 'next' ? q.next.B : q.bot;
      zs.forEach(z => out.pads.push({ x, z, l: q.Lpad || 12, w, y0: q.yBot - PAD_T, y1: q.yBot })); }));
    sup.forEach((_, k) => { const gs = out.girders.filter(q => q.s === k || q.s === k + 1), yb = Math.min(...gs.map(q => q.yBot)) - PAD_T;
      out.seats.push({ k, xa: xb(k, -out.ohL - 1), xc: xb(k, ys[nb - 1] + out.ohR + 1), za: zL - 12, zc: zR + 12, y1: yb, y0: yb - SEAT, w: SEAT }); });
    // strands of the girder type shown, on each of its lines (positions: PSBStrandGfx.xy, the strand-pattern graphic's); that type's girders are drawn see-through
    /* REVX-R (2026-12-09): out.tendons, each strand of the same girders end to end ({ g, s, k, kind 's' straight | 'h' draped, db (debonded
       length at each end, in; 0 bonded), pts }) for the Revit export's strands (engine/revitexport.js); the drawing uses out.strands */
    out.tendons = [];
    if (SG && SG.xy) out.girders.filter(q => o && o.strLine ? q.g === o.strLine : q.shown).forEach(q => {
      const R = { g: q.gg, ss: strandSys(q.inp, q.gg) }, ss = R.ss, Lb = q.xb - q.xa, a = (+ss.hp.frac || 0) * (+q.inp.L) * 12;
      const yE = +ss.hp.yEnd, yM = +ss.hp.yMid, dir = Lb / Math.max(Math.abs(Lb), 1e-9);
      SG.xy(R, yM).forEach(p => { const z = q.z - p.x;
        if (!p.h) { const r = ss.rows[p.ri], db = p.db && r.dbnd > 0 ? r.dbnd * 12 : 0;
          out.tendons.push({ g: q.g, s: q.s, k: q.k, kind: 's', db, pts: [[q.x0, q.yBot + p.y, z], [q.x1, q.yBot + p.y, z]] });
          if (db > 0) { out.strands.push({ g: q.g, s: q.s, kind: 'db', pts: [[q.x0, q.yBot + p.y, z], [q.xa + db, q.yBot + p.y, z]] }, { g: q.g, s: q.s, kind: 'db', pts: [[q.xb - db, q.yBot + p.y, z], [q.x1, q.yBot + p.y, z]] });
            out.strands.push({ g: q.g, s: q.s, kind: 's', pts: [[q.xa + db, q.yBot + p.y, z], [q.xb - db, q.yBot + p.y, z]] }); }
          else out.strands.push({ g: q.g, s: q.s, kind: 's', pts: [[q.x0, q.yBot + p.y, z], [q.x1, q.yBot + p.y, z]] });
          return; }
        const dy = p.y - yM, sl = a > 0 ? (yE - yM) / a : 0, Y = y => q.yBot + y + dy;
        out.strands.push({ g: q.g, s: q.s, kind: 'h', pts: [[q.x0, Y(yE + sl * (q.xa - q.x0))], [q.xa, Y(yE)], [q.xa + dir * a, Y(yM)], [q.xb - dir * a, Y(yM)], [q.xb, Y(yE)], [q.x1, Y(yE + sl * (q.x1 - q.xb))]].map(([x, y]) => [x, y, z]) });
        out.tendons.push({ g: q.g, s: q.s, k: q.k, kind: 'h', db: 0, pts: out.strands[out.strands.length - 1].pts });
      });
    });
    // batch G8: the reinforcement cage of the same girders (the old app's Rebar3D, O:5268-5325): stirrups at their spacings (opt.sEnd within
    // opt.endZoneLen × L of each ℄ bearing, opt.sInt between), two longitudinal top bars, the splitting steel within h/4 of each end (opt.splitN
    // legs spread evenly: their positions are not inputs; h as the engine takes it, the width of a deck slab, else the height). Polylines in
    // world inches; schematic bar positions (covers 1.5 to 2 in), the old app's.
    out.cage = [];
    out.girders.filter(q => o && o.strLine ? q.g === o.strLine : q.shown).forEach(q => {
      const op = q.inp.opt || {}, g = q.gg, h = q.h, yb = q.yBot, Lb = q.xb - q.xa, sg = Lb >= 0 ? 1 : -1, Lin = Math.abs(Lb), X = u => q.xa + sg * u, Z = x => q.z - x;
      const pl = (kind, pts) => out.cage.push({ g: q.g, s: q.s, kind, pts });
      const stems = q.kind === 'next' ? [-q.next.stemCC / 2, q.next.stemCC / 2] : q.kind === 'box' && q.voids[0] ? [-(q.top / 2 - (q.top - q.voids[0].w) / 4), q.top / 2 - (q.top - q.voids[0].w) / 4] : [0];
      const wLeg = q.kind === 'next' ? q.next.B / 2 - 1.5 : q.kind === 'box' && q.voids[0] ? Math.max(1, (q.top - q.voids[0].w) / 4 - 1) : q.kind === 'deck' ? q.top / 2 - 2 : Math.max(+g.bw / 2 - 0.4, 1);
      const sEnd = +op.sEnd, sInt = +op.sInt, eL = (+op.endZoneLen || 0) * (+q.inp.L) * 12;
      if (sEnd > 0 && sInt > 0) { let u = 3, n = 0;
        while (u <= Lin - 3 && n < 2000) { n++;
          if (q.kind === 'i') { const wT = Math.min(+g.btf / 2 - 1.5, wLeg + 6); pl('stir', [[-wLeg, 2], [-wLeg, h - 8], [-wT, h - 2], [wT, h - 2], [wLeg, h - 8], [wLeg, 2]].map(([x, y]) => [X(u), yb + y, Z(x)])); }
          else stems.forEach(c => pl('stir', [[c - wLeg, 2], [c - wLeg, h - 2], [c + wLeg, h - 2], [c + wLeg, 2]].map(([x, y]) => [X(u), yb + y, Z(x)])));
          u += (u <= eL || u >= Lin - eL) ? sEnd : sInt; } }
      const wTop = (q.kind === 'next' ? q.top / 2 : q.half[q.half.length - 2][0]) * 0.8;
      [-wTop, wTop].forEach(x => pl('lon', [[q.x0, yb + h - 2, Z(x)], [q.x1, yb + h - 2, Z(x)]]));
      const zone = (q.kind === 'deck' ? q.top : h) / 4, nS = Math.max(0, Math.round(+op.splitN || 0)), u0 = Math.min(1.5, zone / 4);
      [[0, 1], [Lin, -1]].forEach(([e, d]) => { for (let i = 0; i < Math.min(nS, 40); i++) { const u = e + d * (nS > 1 ? u0 + i * (zone - 2 * u0) / (nS - 1) : zone / 2);
        if (q.kind === 'deck') [2, h - 2].forEach(y => pl('spl', [[X(u), yb + y, Z(-q.top / 2 + 2)], [X(u), yb + y, Z(q.top / 2 - 2)]]));
        else stems.forEach(c => pl('spl', [[c - wLeg, 1.5], [c - wLeg, h - 1.5], [c + wLeg, h - 1.5], [c + wLeg, 1.5]].map(([x, y]) => [X(u), yb + y, Z(x)]))); } });
    });
    return out;
  }

  /* ---------- three.js (the steel app's view3d.js pattern) ---------- */
  const V = { r: null, scene: null, cam: null, ctl: null, root: null, groups: {}, key: '', raf: 0, home: null, ro: null, ctx: null, info: '', counts: null, fences: [], dgLbl: '', focus: null, tg: null, mode: null };
  function label(txt, size, color) {   // (steel view3d.js label)
    const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = 'bold 40px system-ui, sans-serif'; const w = Math.ceil(g.measureText(txt).width) + 16; c.width = w; c.height = 56;
    g.font = 'bold 40px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 0, w, 56); g.fillStyle = color || '#222'; g.fillText(txt, 8, 42);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); sp.scale.set(size * w / 56, size, 1); sp.renderOrder = 10; return sp;
  }
  function init() {   // (steel view3d.js init)
    const T = THREE, r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setClearColor(0xf4f5f7);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, 1, 1e6);
    scene.add(new T.AmbientLight(0xffffff, 0.55)); const dl = new T.DirectionalLight(0xffffff, 0.7); dl.position.set(-0.4, 1, 0.6); scene.add(dl); const dl2 = new T.DirectionalLight(0xffffff, 0.25); dl2.position.set(0.5, -0.3, -0.8); scene.add(dl2);
    r.domElement.style.touchAction = 'none'; r.domElement.style.display = 'block'; r.domElement.setAttribute('aria-label', '3D view of the bridge: drag to rotate, right-drag or two fingers to pan, wheel or pinch to zoom');
    const ctl = T.OrbitControls ? new T.OrbitControls(cam, r.domElement) : null;
    if (ctl) { ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.screenSpacePanning = true; ctl.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN }; ctl.addEventListener('end', saveCam); }
    Object.assign(V, { r, scene, cam, ctl });
  }
  function saveCam() {
    const c = V.ctx; if (!c || !V.cam) return; const t = V.ctl ? V.ctl.target : new THREE.Vector3(), r4 = v => +v.toFixed(2);
    c.ui.v3d.cam = { p: V.cam.position.toArray().map(r4), t: t.toArray().map(r4) }; c.saveUi && c.saveUi();
  }
  function loop() {
    cancelAnimationFrame(V.raf);
    const tick = () => { if (!V.r || !V.r.domElement.isConnected) { V.raf = 0; return; } V.raf = requestAnimationFrame(tick); if (V.ctl) V.ctl.update(); V.r.render(V.scene, V.cam); };
    V.raf = requestAnimationFrame(tick);
  }
  function resize(host) { const W = host.clientWidth || 900, H = host.clientHeight || 560; V.r.setSize(W, H); V.cam.aspect = W / H; V.cam.updateProjectionMatrix(); }

  /* build(G, o): the scene of geom(P); o (PR 8b) = { line (0: the whole bridge; g: the close-up of girder line g: its girders in every span,
     its tributary deck strip, haunch, bearings, the diaphragms beside it, its strands), dg, dsc, eng, res(k, g) -> the engine result } */
  function build(G, o) {
    o = o || {}; const line = o.line || 0, on = q => !line || q.g === line;
    const T = THREE; V.strS = null;
    if (V.root) { V.scene.remove(V.root); V.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); }
    const root = new T.Group(); V.root = root; V.scene.add(root); V.groups = {};
    LAY.forEach(([k]) => { const g = new T.Group(); g.name = k; V.groups[k] = g; root.add(g); });
    const grp = k => V.groups[k], mat = (c, o) => new T.MeshStandardMaterial({ color: c, metalness: 0.05, roughness: 0.85, ...(o || {}) });
    const MT = { deck: mat(0xc8c3b6, { transparent: true, opacity: 0.4, depthWrite: false }), haunch: mat(0xb9b3a4), app: mat(0xb9b5ab), appD: mat(0xb9b5ab, { side: T.DoubleSide }), rail: mat(0x64748b), dia: mat(0x8c8676), cont: mat(0x7b7466, { transparent: true, opacity: 0.75 }), brg: mat(0x2f2f2f), sup: mat(0xb3ada0) };
    const TM = {}; const tmat = q => TM[q.k] || (TM[q.k] = mat(new T.Color(q.col), q.shown ? { transparent: true, opacity: 0.5, depthWrite: false } : {}));   // the type shown: see-through, its strands visible
    const add = (g, m) => { grp(g).add(m); return m; };
    const box = (g, x, y, z, dx, dy, dz, mt) => (dx > 0 && dy > 0 && dz > 0) ? add(g, Object.assign(new T.Mesh(new T.BoxGeometry(dx, dy, dz), mt), {})).position.set(x, y, z) : null;
    /* a straight piece from (xa, za) to (xc, zc) in plan, thickness t, from y0 to y1 */
    const wall = (g, xa, za, xc, zc, t, y0, y1, mt) => { const dx = xc - xa, dz = zc - za, L = Math.hypot(dx, dz); if (!(L > 1e-6 && y1 > y0)) return;
      const m = add(g, new T.Mesh(new T.BoxGeometry(L, y1 - y0, t), mt)); m.position.set((xa + xc) / 2, (y0 + y1) / 2, (za + zc) / 2); m.rotation.y = Math.atan2(-dz, dx); };
    // girders: the section outline (voids as holes) extruded between the girder ends
    G.girders.filter(on).forEach(q => { const sh = new T.Shape(), full = q.half.concat(q.half.slice().reverse().map(p => [-p[0], p[1]]));
      full.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
      q.voids.forEach(v => { const hp = new T.Path(); if (v.type === 'rect') { hp.moveTo(v.x - v.w / 2, v.y - v.h / 2); hp.lineTo(v.x + v.w / 2, v.y - v.h / 2); hp.lineTo(v.x + v.w / 2, v.y + v.h / 2); hp.lineTo(v.x - v.w / 2, v.y + v.h / 2); hp.lineTo(v.x - v.w / 2, v.y - v.h / 2); } else hp.absarc(v.x, v.y, v.d / 2, 0, 2 * Math.PI, true); sh.holes.push(hp); });
      const L = q.x1 - q.x0, geo = new T.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 16 });
      geo.rotateY(Math.PI / 2);   // shape (u, v), extruded along w → world (x = w, y = v, z = −u)
      const m = add('girder', new T.Mesh(geo, tmat(q))); m.position.set(q.x0, q.yBot, q.z); m.userData = { g: q.g, s: q.s, k: q.k }; });
    // deck (the skewed plan outline), haunch, barriers and sidewalks
    const d = G.deck, prism = (g, za, zb, yb, hgt, mt) => { if (!(zb - za > 1e-6) || !(hgt > 1e-6)) return; const ex = (k, z) => G.xb(k, z / 12), sh = new T.Shape();
      sh.moveTo(ex(0, za), za); sh.lineTo(ex(G.ns, za), za); sh.lineTo(ex(G.ns, zb), zb); sh.lineTo(ex(0, zb), zb); sh.lineTo(ex(0, za), za);
      const geo = new T.ExtrudeGeometry(sh, { depth: hgt, bevelEnabled: false }); geo.rotateX(Math.PI / 2); const ms = new T.Mesh(geo, mt); ms.position.y = yb + hgt; grp(g).add(ms); };
    // the close-up: the line's tributary deck strip (half the bays beside it; to the deck edge at an exterior line), its barrier or sidewalk
    const zl = line ? (line === 1 ? d.zL : (G.ys[line - 2] + G.ys[line - 1]) / 2 * 12) : d.zL, zr = line ? (line === G.nb ? d.zR : (G.ys[line - 1] + G.ys[line]) / 2 * 12) : d.zR;
    if (d.tsT > 0) prism('deck', zl, zr, d.yBot, d.tsT, MT.deck);
    G.haunch.filter(on).forEach(h => box('deck', (h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, h.z, h.x1 - h.x0, h.y1 - h.y0, h.w, MT.haunch));
    // GEOM (2026-11-24): a Geometry-mode barrier is its outline run along the bridge between the skewed end lines; the rest as before
    const outlineSolid = a => { const pr = a.pts.map(([u, y]) => [a.ze + a.dir * u, a.y0 + y]), n = pr.length, pos = [], idx = [], ex = (k, z) => G.xb(k, z / 12);
      pr.forEach(([z, y]) => pos.push(ex(0, z), y, z)); pr.forEach(([z, y]) => pos.push(ex(G.ns, z), y, z));
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + j, i, n + j, n + i); }
      T.ShapeUtils.triangulateShape(pr.map(([z, y]) => new T.Vector2(z, y)), []).forEach(([p, q, r]) => idx.push(p, q, r, n + p, n + r, n + q));
      let geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo = geo.toNonIndexed(); geo.computeVertexNormals();
      grp('app').add(new T.Mesh(geo, MT.appD)); };
    // FENCE-PS (2026-12-22): a railing or fence as two rails and posts at about 8 ft, as the Steel Bridge 3D view (was a solid 3 in wall)
    const railSolid = a => { const z = (a.z0 + a.z1) / 2, xa = G.xb(0, z / 12), xb = G.xb(G.ns, z / 12), n = Math.max(1, Math.round((xb - xa) / 96));
      [a.h - 3, a.h * 0.55 - 1.5].forEach(y => prism('app', a.z0, a.z1, a.y0 + y, 3, MT.rail)); for (let i = 0; i <= n; i++) box('app', xa + (xb - xa) * i / n, a.y0 + a.h / 2, z, 3, a.h, 3, MT.rail); };
    G.app.filter(a => !line || (a.z1 > zl && a.z0 < zr)).forEach(a => a.geo ? outlineSolid(a) : a.kind === 'rail' || a.kind === 'fence' ? railSolid(a) : prism('app', Math.max(a.z0, zl), Math.min(a.z1, zr), a.y0, a.h, MT.app));
    // diaphragms, continuity diaphragms, bearings, seats and pier caps
    G.dia.filter(q => !line || q.bay === line || q.bay === line - 1).forEach(q => wall('dia', q.xa, q.za, q.xc, q.zc, q.t, q.y0, q.y1, MT.dia));
    G.cont.forEach(q => { if (!line) { wall('dia', q.xa, q.za, q.xc, q.zc, q.t, q.y0, q.y1, MT.cont); return; } const f = z => q.xa + (q.xc - q.xa) * (z - q.za) / ((q.zc - q.za) || 1); wall('dia', f(zl), zl, f(zr), zr, q.t, q.y0, q.y1, MT.cont); });
    G.pads.filter(p => !line || Math.abs(p.z - G.ys[line - 1] * 12) <= 60).forEach(p => box('brg', p.x, (p.y0 + p.y1) / 2, p.z, p.l, p.y1 - p.y0, p.w, MT.brg));
    G.seats.forEach(q => wall('brg', q.xa, q.za, q.xc, q.zc, q.w, q.y0, q.y1, MT.sup));
    // strands of the type shown: lines (straight, debonded length, draped)
    const SC = { s: 0x8a5a44, db: 0xdc6b2f, h: 0xb45309 };
    ['s', 'db', 'h'].forEach(kd => { const pos = []; G.strands.filter(q => q.kind === kd).forEach(q => { for (let i = 0; i + 1 < q.pts.length; i++) pos.push(...q.pts[i], ...q.pts[i + 1]); });
      if (!pos.length) return; const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const ls = add('str', new T.LineSegments(geo, new T.LineBasicMaterial({ color: SC[kd], depthTest: kd !== 'x' }))); if (kd === 's') V.strS = ls; });
    // batch G8: the cage (stirrups, longitudinal bars, splitting steel), the cambered shape and the strand stress colour
    const CC = { stir: 0x0e7490, lon: 0x15803d, spl: 0x1d4ed8 };
    ['stir', 'lon', 'spl'].forEach(kd => { const pos = []; (G.cage || []).filter(q => q.kind === kd).forEach(q => { for (let i = 0; i + 1 < q.pts.length; i++) pos.push(...q.pts[i], ...q.pts[i + 1]); });
      if (!pos.length) return; const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); add(kd, new T.LineSegments(geo, new T.LineBasicMaterial({ color: CC[kd] }))); });
    V.camNote = ''; V.sfcNote = '';
    const sGirders = G.girders.filter(q => (line ? q.g === line : q.shown) && q.inp && q.gg);
    if (o.res) sGirders.forEach(q => { let R = null; try { R = o.res(q.k, q.g); } catch (e) { R = null; } if (!R || R.error) return;
      const Lb = q.xb - q.xa, Lin = Math.abs(Lb), sg = Lb >= 0 ? 1 : -1, cam = R.cam ? +R.cam.final : 0, full = q.half.concat(q.half.slice().reverse().map(p => [-p[0], p[1]]));
      // cambered shape: the outline's four extreme corners along the girder, raised by the final camber × CAM_X on a parabola (the old app's dz)
      if (isNum(cam) && Math.abs(cam) > 1e-6) { const dz = u => (u <= 0 || u >= Lin) ? 0 : cam * CAM_X * 4 * u * (Lin - u) / (Lin * Lin);
        const ys = full.map(p => p[1]), xsAt = y => full.filter(p => Math.abs(p[1] - y) < 1e-6).map(p => p[0]), yT = Math.max(...ys), yB0 = Math.min(...ys);
        const corners = [[Math.min(...xsAt(yT)), yT], [Math.max(...xsAt(yT)), yT], [Math.min(...xsAt(yB0)), yB0], [Math.max(...xsAt(yB0)), yB0]], pos = [];
        corners.forEach(([x, y]) => { for (let i = 0; i < NSEG; i++) { const ua = Lin * i / NSEG, ub = Lin * (i + 1) / NSEG; pos.push(q.xa + sg * ua, q.yBot + y + dz(ua), q.z - x, q.xa + sg * ub, q.yBot + y + dz(ub), q.z - x); } });
        [0, Lin / 2, Lin].forEach(u => full.forEach((p, i) => { const r = full[(i + 1) % full.length]; pos.push(q.xa + sg * u, q.yBot + p[1] + dz(u), q.z - p[0], q.xa + sg * u, q.yBot + r[1] + dz(u), q.z - r[0]); }));
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); add('cam', new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x15803d })));
        V.camNote = `Cambered shape: the final camber Δ_final = ${cam.toFixed(2)} in (the engine's, Camber & deflection tab) drawn × ${CAM_X} on a parabola between the bearings.`; }
      // strand stress colour: each straight strand in NSEG pieces coloured by the developed stress f_ps(x) / f_ps (the strand system's
      // devStress, 5.9.4.3.2: 0 at the bond point, f_pe over ℓ_t, f_ps at ℓ_d), grey → amber → red, as the old app
      const ss = strandSys(q.inp, q.gg), fps = (R.fMid && R.fMid.fps) || R.fpe, fpe = R.fpe; if (!(fps > 0) || !ss.devStress) return;
      const col = f => { const c = f <= 0.5 ? [0xcb + (0xf5 - 0xcb) * f * 2, 0xd5 + (0x9e - 0xd5) * f * 2, 0xe1 + (0x0b - 0xe1) * f * 2] : [0xf5 + (0xc2 - 0xf5) * (f - 0.5) * 2, 0x9e + (0x27 - 0x9e) * (f - 0.5) * 2, 0x0b + (0x1d - 0x0b) * (f - 0.5) * 2]; return c.map(v => v / 255); };
      const pos = [], cl = [], Lf = +q.inp.L;
      window.PSBStrandGfx.xy({ g: q.gg, ss }, +ss.hp.yMid).filter(p => !p.h).forEach(p => { const r = ss.rows[p.ri], db = p.db && r.dbnd > 0 ? r.dbnd : 0;
        for (let i = 0; i < NSEG; i++) { const ua = Lin * i / NSEG, ub = Lin * (i + 1) / NSEG, fa = ss.devStress(ua / 12 * Lf * 12 / Lin, fps, fpe, db) / fps, fb = ss.devStress(ub / 12 * Lf * 12 / Lin, fps, fpe, db) / fps;
          pos.push(q.xa + sg * ua, q.yBot + p.y, q.z - p.x, q.xa + sg * ub, q.yBot + p.y, q.z - p.x); cl.push(...col(Math.max(0, Math.min(1, fa))), ...col(Math.max(0, Math.min(1, fb)))); } });
      if (pos.length) { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        add('sfc', new T.LineSegments(geo, new T.LineBasicMaterial({ vertexColors: true }))); V.sfcNote = `Strand stress colour: f_ps(x) / f_ps of each straight strand (f_ps = ${fps.toFixed(1)} ksi at midspan, f_pe = ${fpe.toFixed(1)} ksi; 5.9.4.3.2): grey 0, amber 0.5, red 1.0 (fully developed); the plain straight strands are hidden while it is on.`; } });
    // labels: the girder lines at the Abut. 1 end, the supports, the spans
    const Hm = Math.max(...G.girders.map(q => q.h)), Ltot = G.sup[G.sup.length - 1] * 12, lsz = Math.max(16, Hm * 0.35, 0.012 * Ltot);
    for (let g = 1; g <= G.nb; g++) { if (line && g !== line) continue; const q = G.girders.filter(r => r.g === g).sort((a, b) => a.s - b.s)[0]; if (!q) continue; const sp = label(`G${g}`, lsz, '#1f4e8c'); sp.position.set(q.x0 - 4 * lsz, q.yBot + q.h / 2, q.z); grp('lbl').add(sp); }
    G.sup.forEach((_, k) => { const sp = label(k === 0 ? 'Abut. 1' : k === G.ns ? 'Abut. 2' : `Pier ${k}`, lsz, '#333'); sp.position.set(G.xb(k, G.ys[G.nb - 1] + G.ohR), d.yTop + 3 * lsz, d.zR + 2 * lsz); grp('lbl').add(sp); });
    G.spans.forEach((L, i) => { const zc = line ? G.ys[line - 1] : G.yc, sp = label(`Span ${i + 1}: L = ${(+L).toFixed(2)} ft${G.ns > 1 ? (G.cont.length ? ' (continuous)' : ' (simple)') : ''}`, lsz, '#333'); sp.position.set((G.xb(i, zc) + G.xb(i + 1, zc)) / 2, d.yTop + 5 * lsz, zc * 12); grp('lbl').add(sp); });
    // PR 8b: the diagrams, a fence beside each girder drawn (+ moment drawn down by default), the peak values labelled
    V.fences = []; V.dgLbl = ''; const dg = o.dg || 'off', DGd = DG.find(q => q[0] === dg);
    if (dg !== 'off' && DGd && o.res) {
      const all = []; G.girders.filter(on).forEach(q => { let R = null; try { R = o.res(q.k, q.g); } catch (e) { R = null; } const sr = R && !R.error ? series(R, dg) : null; if (sr) all.push([q, sr]); });
      if (all.length) {
        const sgn = (o.eng !== false && dg[0] === 'm') ? -1 : 1, Lsp = Math.max(...G.spans) * 12, mx = Math.max(1e-9, ...all.flatMap(([, q]) => [...q.hi, ...(q.lo || [])].map(Math.abs)));
        const amp = (+o.dsc || 1) * Math.max(1.2 * Hm, (line ? 0.12 : 0.08) * Lsp) / mx, fs = line ? Math.max(20, Hm * 0.6) : 1.2 * lsz;
        const fill = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false, depthTest: false });
        all.forEach(([q, sr]) => { const i = q.g - 1, S0 = (G.nb > 1 ? (i < G.nb - 1 ? G.ys[i + 1] - G.ys[i] : G.ys[i] - G.ys[i - 1]) : 8) * 12, zf = q.z + (i === G.nb - 1 && G.nb > 1 ? -1 : 1) * (line ? S0 / 2 + 36 : 0.3 * S0);
          const X = x => q.xa + (x / sr.L) * (q.xb - q.xa), y0 = q.yBot + q.h / 2, Y = v => y0 + sgn * v * amp;
          const band = (vals, col) => { const pos = []; for (let k = 0; k < vals.length - 1; k++) { const a = [X(sr.x[k]), y0, zf], b = [X(sr.x[k + 1]), y0, zf], c2 = [X(sr.x[k + 1]), Y(vals[k + 1]), zf], d2 = [X(sr.x[k]), Y(vals[k]), zf]; pos.push(...a, ...b, ...c2, ...a, ...c2, ...d2); }
            const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const ms = new T.Mesh(geo, fill(col)); ms.renderOrder = 5; ms.userData = { q, sr, X }; grp('dg').add(ms); V.fences.push(ms);
            const ln = new T.Line(new T.BufferGeometry().setFromPoints(sr.x.map((x, k) => new T.Vector3(X(x), Y(vals[k]), zf))), new T.LineBasicMaterial({ color: col, depthTest: false })); ln.renderOrder = 6; grp('dg').add(ln); };
          grp('dg').add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(X(sr.x[0]), y0, zf), new T.Vector3(X(sr.x[sr.x.length - 1]), y0, zf)]), new T.LineBasicMaterial({ color: 0x555555, depthTest: false })));
          band(sr.hi, 0xb23a2a); if (sr.lo) band(sr.lo, 0x1f4e8c);
          const lab = (k, vals, col) => { const v = vals[k]; if (!(Math.abs(v) > 1e-6)) return; const sp = label(`${v.toFixed(0)}`, fs, col); sp.position.set(X(sr.x[k]), Y(v) + sgn * Math.sign(v) * fs * 0.8, zf); grp('dg').add(sp); };
          const peak = (vals, col, want) => { let bi = 0; vals.forEach((v, k) => { if (want * v > want * vals[bi]) bi = k; }); lab(bi, vals, col); };
          peak(sr.hi, '#b23a2a', 1); if (sr.lo) peak(sr.lo, '#1f4e8c', -1); });
        V.dgLbl = `${DGd[1]} (${DGd[4]}${dg[0] === 'm' ? (o.eng !== false ? '; + moment drawn down' : '; + moment drawn up') : ''})`;
      }
    }
    // camera home (steel build's end)
    const bb = new T.Box3().setFromObject(root), c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3()), R = Math.max(sz.x, sz.y * 4, sz.z) * 0.62, Dh = () => R * 2.1 / Math.min(1, Math.max(0.35, V.cam.aspect || 1));   // farther on a narrow (phone) canvas
    V.home = () => { V.cam.position.copy(c.clone().add((line ? new T.Vector3(-0.35, 0.28, 1) : new T.Vector3(-0.55, 0.55, 1)).normalize().multiplyScalar(Dh() * (line ? 0.75 : 1)))); V.cam.near = Math.max(0.5, R / 500); V.cam.far = R * 40; V.cam.updateProjectionMatrix(); if (V.ctl) { V.ctl.target.copy(c); V.ctl.update(); } else V.cam.lookAt(c); };
    V.cam.near = Math.max(0.5, R / 500); V.cam.far = R * 40; V.cam.updateProjectionMatrix();
    // PR 8b: the close-up's zoom targets: the whole line, each span's ends and hold-down points (the Steel Bridge app's V3B.focus)
    V.focus = (x, z, span) => { const tgt = new T.Vector3(x, Hm / 2, z), r = span || 240; V.cam.position.copy(tgt.clone().add(new T.Vector3(-0.55, 0.35, 1).normalize().multiplyScalar(r * 1.5))); V.cam.near = r / 400; V.cam.far = Math.max(r * 60, R * 40); V.cam.updateProjectionMatrix(); if (V.ctl) { V.ctl.target.copy(tgt); V.ctl.update(); } };
    V.tg = line ? [['all', `Whole girder line G${line}`, null]].concat(...G.girders.filter(on).sort((a, b) => a.s - b.s).map(q => { const ss = q.inp && q.gg ? strandSys(q.inp, q.gg) : null, a = ss && ss.nh > 0 ? (+ss.hp.frac || 0) * q.L * 12 : 0;
      return [[`s${q.s}a`, `Span ${q.s}: left end`, [q.xa, q.z, 3 * Hm]], ...(a > 0 ? [[`s${q.s}h`, `Span ${q.s}: hold-down point`, [q.xa + a, q.z, 4 * Hm]]] : []), [`s${q.s}m`, `Span ${q.s}: midspan`, [(q.xa + q.xb) / 2, q.z, 6 * Hm]], [`s${q.s}b`, `Span ${q.s}: right end`, [q.xb, q.z, 3 * Hm]]]; })) : null;
    V.counts = { girders: G.girders.filter(on).length, dia: G.dia.length, cont: G.cont.length, pads: G.pads.length, strands: G.strands.length, app: G.app.length };
    V.cage = { stir: (G.cage || []).filter(q => q.kind === 'stir').length, lon: (G.cage || []).filter(q => q.kind === 'lon').length, spl: (G.cage || []).filter(q => q.kind === 'spl').length, cam: V.groups.cam ? V.groups.cam.children.length : 0, sfc: V.groups.sfc ? V.groups.sfc.children.length : 0 };   // batch G8
    if (line) Object.assign(V.counts, { dia: G.dia.filter(q => q.bay === line || q.bay === line - 1).length, pads: G.pads.filter(p => Math.abs(p.z - G.ys[line - 1] * 12) <= 60).length });
  }

  function css() {
    if (document.getElementById('psb3d-css')) return;
    const st = document.createElement('style'); st.id = 'psb3d-css';
    st.textContent = `.v3d-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:4px 0 8px;font-family:var(--font-ui);font-size:9pt;}
      .v3d-host{width:100%;height:min(68vh,680px);min-height:320px;border:1px solid var(--line);background:#f4f5f7;touch-action:none;overflow:hidden;}
      .v3d-key{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:9pt;margin:6px 0;} .v3d-key i{display:inline-block;width:14px;height:10px;border:1px solid #888;margin-right:5px;vertical-align:-1px;}`;
    document.head.appendChild(st);
  }
  /* REVX-2 / REVX-3 (2026-12-09; the Steel Bridge app's rvtCard / rvtWire, apps/steel-bridge/ui/view3d.js; engineer 2026-12-09: "same Revit
     and Dynamo updates we added to the Steel Bridge app"): the model file of the bridge (engine/revitexport.js, PSBRevit), built in Revit
     with the Dynamo graph tools/revit/AllStructural_Build.dyn (shared/revit-dyn.js). The tag and the elevation are kept in the page's ui
     state (psb2.ui, v3d.rvt; no new storage key). */
  function rvtCard(ctx) {
    const st = ctx.ui.v3d, r = st.rvt = st.rvt || {}, tag = r.tag != null ? r.tag : 'PB1', elev = r.elev != null ? r.elev : '';
    const dg = ctx.P && ctx.P.deckGeo && ctx.P.deckGeo.use !== false ? ctx.P.deckGeo : null, src = dg ? dg.source || {} : {}, on = !!dg && !r.flat;   // DKG (2026-12-09)
    const when = t => { const dd = new Date(t); return isNaN(dd) ? String(t || '?') : dd.toLocaleString(); };
    return `<details class="v3d-rvt" id="v3d-rvt"${r.open ? ' open' : ''}><summary>Export to Revit</summary>
      <div class="v3d-bar"><label for="v3d_rtag">Tag</label><input id="v3d_rtag" size="10" maxlength="16" value="${esc(tag)}">
      ${dg ? `<label><input type="checkbox" id="v3d_rplace"${on ? ' checked' : ''}> Place by Bridge Geometry</label>` : ''}
      <label for="v3d_relev">Top of deck elevation (ft)</label><input id="v3d_relev" size="9" inputmode="decimal" value="${esc(elev)}"${on ? ' disabled title="Not used: the bridge is placed by Bridge Geometry\'s top of deck."' : ''}>
      <button type="button" id="v3d_rvt">Download Revit model (.json)</button>
      <button type="button" id="v3d_rdyn" title="The Dynamo graph that builds the model file in Revit (tools/revit/AllStructural_Build.dyn)">Download Dynamo graph (.dyn)</button></div>
      <div id="v3d-rvt-msg"></div>
      <p class="note">What is exported: every girder type on each of its lines, span by span (its section from the shape library, voids as true holes), the deck slab
      with its haunches, the barriers, curbs, sidewalks and median, the railings and fences, the diaphragms between the girders, the closure pours on the pier lines
      of spans made continuous, the bearing pads, and the strands, stirrups and splitting steel (below): the pieces of this 3D view, at the same sizes and positions, as exact solids. Concrete pieces are Revit
      Structural Foundation families (they can host rebar); the pads and railings are DirectShapes. Every solid is checked (closed, no warped face, no edge under
      0.003 ft; concrete also no sliver triangle and no self-intersection) before the file is offered. Each girder's parameters: Mark S&lt;span&gt;-G&lt;line&gt;,
      girder type, section, length, f′c, f′ci and its concrete volume (a quantity for schedules, not a design value).</p>
      <p class="note"><b>Placement:</b> ${on ? `<b>by Bridge Geometry</b> (pulled from ${esc(src.producer || 'Bridge Geometry')}, produced ${esc(when(src.producedAt))}${src.project ? `, project "${esc(src.project)}"` : ''}):
      every point is mapped onto its top of deck. Each girder follows the deck at its own line (its top = the deck surface less the slab and the haunch at
      every station, level across its width, plumb), cut at every grid step (5 ft or less) so it follows the profile and the alignment; the deck, the haunch tops,
      the barriers and the deck items follow the deck surface (crown and cross slope); a diaphragm or closure pour takes the deck at the girders it joins;
      the pads and the strands and bars follow their girder. Each span of a line is its own elevation view on the sheets. Bridge Geometry's girder line is
      followed between the bearings (on a curve a precast girder is in fact straight: the solid follows the line's offset curve; the chord differs by the
      middle ordinate). The deck above the structural slab (t<sub>s,DL</sub> − t<sub>s</sub>) is the top of Bridge Geometry's deck. Frame: X = Easting − x0,
      Y = Northing − y0 (ft; x0, y0 in the file), Z = elevation. The elevation box is not used.`
        : `flat: the top of the deck at the entered elevation everywhere (no profile grade, crown or superelevation) and the girders
      straight; X along the bridge from Abut. 1 at the line midway between the exterior girders, Y to the left, Z = elevation. ${dg ? 'Tick "Place by Bridge Geometry" to use the deck geometry pulled from Bridge Geometry.' : 'To place it on the alignment, profile and cross slope: in Bridge Geometry, Project tab, Hand-offs, "Send to Steel / Prestressed Bridge"; then here, Project tab, Hand-offs, "Pull deck geometry from Bridge Geometry".'}`}</p>
      <p class="note">Assumptions (engineer 2026-12-09, as the Steel Bridge app): the final state, the girders straight (the camber is a report item, Camber &amp;
      deflection tab, not built in); girders plumb, the haunch taking the cross slope. A section with voids (box beams, voided slabs) is two solids, cut at the
      voids' centre height (Revit's solids take no holes); the voids run the full girder length, as this 3D view draws them (the app has no solid-end input).
      As drawn here: entered barriers are blocks of their base width and 32 in high (enter a barrier's geometry for its true outline), the railings and fences a
      3 in strip, the diaphragms 0.75 of the shallower girder deep and 10 in thick, the closure pours 24 in thick from the girder soffit to the deck soffit, the
      bearing pads L<sub>pad</sub> × the bottom width × 3 in (schematic). The seats and pier caps are not exported.</p>
      <p class="note"><b>Strands and reinforcement</b> (stage "rebar", built last; engineer 2026-12-09): Revit rebar hosted in each girder, as this view draws them
      on every girder line: every strand end to end at the strand-pattern graphic's position (size "0.6 in strand" etc., a bar type the script creates), a draped
      strand through its hold-down points, a debonded strand full length with its debonded length in its mark (Revit models no debonding); the stirrups at
      s<sub>end</sub> within the end zones and s<sub>int</sub> between, in the bar size whose area is nearest A<sub>v</sub> / 2; the splitting steel within h/4 of
      each end in the bar size nearest its area per leg (the legs spread evenly). The cage's shapes and covers are schematic (1.5 to 2 in), as drawn here; the
      two top longitudinal bars of this view are not exported (no input gives their size). Schedule marks: &lt;type&gt;-PS (bonded), -PS-D&lt;ft&gt; (debonded),
      -PS-H (draped), -V (stirrups), -Z (splitting); partition S&lt;span&gt;-G&lt;line&gt;. Identical bars are made once and copied.</p>
      <p class="note"><b>Sheets</b> (stage "sheets"; engineer 2026-12-09): grids on the girder lines (G1 …) and the support lines (A1, P1 …, A2, along the skew);
      reference planes square to each girder line at its ℄ bearings and hold-down points; three sheets on the first title block loaded: the framing plan (deck and
      appurtenances hidden) with the girder spacing, the spans and the overall length; one elevation per girder line, all its spans, with the bearing and
      hold-down dimensions and a note of each span's strand pattern from its inputs (size and count; each row's height above the girder bottom, its strands and its
      debonded strands with their length at each end; the draped strands' heights at the ℄ bearings and between the hold-downs and the hold-down distance from each
      ℄ bearing; as the engine, a row's debonded strands count only with a debonded length); and the typical section at mid-span 1. The views are cut and scaled
      by the script; the notes are not a strand detail (no tolerances or detensioning order).</p>
      <p class="note">In Revit: put the model file and the Dynamo graph (both buttons above; the graph is also tools/revit/AllStructural_Build.dyn) in one folder.
      Manage › Visual Programming › Dynamo, open the graph, run mode Manual (Python engine CPython3 if asked); node 1: Browse… to the model file; node 3 False, Run (a check,
      builds nothing, read the Log); then node 3 True, Run (builds), and back to False. The log is also saved as build_log.txt next to the model file. Full steps:
      tools/revit/README.md. Each element's Comments start with the tag, so a new run replaces the last one.</p></details>`;
  }
  function rvtWire(host, ctx) {
    const st = ctx.ui.v3d.rvt, d = host.querySelector('#v3d-rvt'); if (!d) return;
    d.addEventListener('toggle', () => { st.open = d.open; ctx.saveUi && ctx.saveUi(); });
    host.querySelector('#v3d_rtag').addEventListener('change', e => { st.tag = e.target.value.trim(); ctx.saveUi && ctx.saveUi(); });
    const pb = host.querySelector('#v3d_rplace'); if (pb) pb.addEventListener('change', e => { st.flat = !e.target.checked; ctx.saveUi && ctx.saveUi(); d.outerHTML = rvtCard(ctx); rvtWire(host, ctx); });   // DKG
    host.querySelector('#v3d_relev').addEventListener('change', e => { st.elev = e.target.value.trim(); ctx.saveUi && ctx.saveUi(); });
    host.querySelector('#v3d_rdyn').addEventListener('click', () => {   // REVX-3: the builder graph (shared/revit-dyn.js)
      const msg = host.querySelector('#v3d-rvt-msg');
      if (!window.SharedRevitDyn) { msg.innerHTML = '<div class="alert err">The Dynamo graph is not loaded (shared/revit-dyn.js).</div>'; return; }
      window.SharedRevitDyn.download(); msg.innerHTML = `<p class="note">Downloaded the Dynamo graph (${esc(window.SharedRevitDyn.file)}).</p>`; });
    host.querySelector('#v3d_rvt').addEventListener('click', () => {
      const msg = host.querySelector('#v3d-rvt-msg'), tag = host.querySelector('#v3d_rtag').value.trim(), ev = host.querySelector('#v3d_relev').value.trim();
      st.tag = tag; st.elev = ev; ctx.saveUi && ctx.saveUi();
      if (!window.PSBRevit) { msg.innerHTML = '<div class="alert err">The Revit export is not loaded.</div>'; return; }
      let r; try { r = window.PSBRevit.build(ctx.P, { tag, elev: ev === '' ? '' : +ev, place: !st.flat }); } catch (e) { r = { ok: false, errors: [e.message], warnings: [] }; }
      const Wn = r.warnings && r.warnings.length ? `<div class="alert">${r.warnings.map(esc).join('<br>')}</div>` : '';
      if (!r.ok) { msg.innerHTML = `<div class="alert err">Not exported:<br>${r.errors.map(esc).join('<br>')}</div>${Wn}`; return; }
      window.SharedRevitExport.download(window.SharedRevitExport.write(r.M), window.PSBRevit.fileName(ctx.P, tag));
      msg.innerHTML = `<p class="note">Downloaded (${r.placed === 'geometry' ? 'placed by Bridge Geometry' : 'placed flat'}): ${Object.entries(r.counts).map(([k, v]) => `${v} ${esc(k)}`).join(', ')}.</p>${Wn}`; });
  }
  const lines = L => { const r = []; L.forEach(g => { const q = r[r.length - 1]; if (q && q[1] === g - 1) q[1] = g; else r.push([g, g]); }); return r.map(([a, b]) => a === b ? `G${a}` : `G${a}–G${b}`).join(', '); };
  function render(host, ctx) {
    css(); V.ctx = ctx; const ui = ctx.ui; ui.v3d = ui.v3d || {}; ui.v3d.lay = Object.assign(Object.fromEntries(LAY.map(([k, , on]) => [k, on])), ui.v3d.lay || {});
    if (typeof THREE === 'undefined' && document.readyState === 'loading') {   // three.js is loaded with defer: it runs after the page's own script
      host.innerHTML = '<p class="note">Loading the 3D library…</p>'; document.addEventListener('DOMContentLoaded', () => { if (host.isConnected && ctx.ui.otab === '3d') render(host, ctx); }, { once: true }); return; }
    if (typeof THREE === 'undefined' || !THREE.WebGLRenderer) { host.innerHTML = `<section class="sec"><div class="secHead">3D view</div><div class="secBody"><div class="alert err">The 3D library (three.js r128 from cdnjs) could not be loaded: this view needs an internet connection the first time.</div></div></section>`; return; }
    // PR 8b: the View (whole bridge, or the close-up of one girder line), the diagram, its scale and sign (kept in ui.v3d, psb2.ui, as the layers)
    const st = ui.v3d, nbx = Math.max(0, Math.round((ctx.P.xs || {}).nb || 0)); if (!/^(bridge|g\d+)$/.test(st.mode || '') || (st.mode !== 'bridge' && +String(st.mode).slice(1) > nbx)) st.mode = 'bridge';
    if (!DG.some(d => d[0] === st.dg)) st.dg = 'off';
    const line = st.mode === 'bridge' ? 0 : +st.mode.slice(1), opt = (v, t, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
    const bar0 = `<div class="v3d-bar"><label for="v3d_mode">View</label><select id="v3d_mode">${opt('bridge', 'Whole bridge', st.mode)}${[...Array(nbx)].map((_, i) => opt(`g${i + 1}`, `Girder line G${i + 1} close-up`, st.mode)).join('')}</select>
      <select id="v3d_focus" hidden aria-label="Zoom to"></select>
      <label for="v3d_dg">Diagram</label><select id="v3d_dg">${DG.map(([k, l]) => opt(k, l, st.dg)).join('')}</select>
      <label>Scale <input type="range" id="v3d_dsc" min="0.25" max="4" step="0.25" value="${+st.dsc || 1}" style="width:90px"></label><label><input type="checkbox" id="v3d_eng"${st.eng !== false ? ' checked' : ''}> + moment down</label></div>`;
    let G; try { G = geom(ctx.P, line ? { strLine: line } : null); } catch (e) { G = { errors: [`The model could not be built: ${e.message}`] }; }
    if (G.errors.length) { host.innerHTML = `<section class="sec"><div class="secHead">3D view</div><div class="secBody"><div class="alert err">${G.errors.map(esc).join('<br>')}</div></div></section>`; return; }
    const sh = G.girders.find(q => q.shown), tp = G.types.filter(t => t.lines.length && t.span <= G.ns);
    const key3 = `<div class="v3d-key">${tp.map(t => { const q = G.girders.find(r => r.k === t.k); return `<span><i style="background:${t.col}"></i>${esc(t.label)}: ${esc(q ? q.girder : '')}, span ${t.span}, ${lines(t.lines)}</span>`; }).join('')}</div>`;
    const bar = `<div class="v3d-bar">${LAY.map(([k, l]) => `<label><input type="checkbox" data-v3d="${k}"${ui.v3d.lay[k] ? ' checked' : ''}> ${esc(l)}</label>`).join('')}
      <span style="flex:1"></span><button type="button" id="v3d_reset">Reset view</button><button type="button" id="v3d_png">Save PNG</button><button type="button" id="v3d_cap" title="Keep this view for the Report (§2, 3D view); in this page view only">Capture for the Report</button></div>`;
    host.innerHTML = `<section class="sec"><div class="secHead">3D view</div><div class="secBody">${bar0}${bar}<div id="v3d-host" class="v3d-host"></div>${key3}${rvtCard(ctx)}
      <p class="note" id="v3d-note"></p><p class="note" id="v3d-dg"></p><p class="note" id="v3d-cage"></p><p class="note" id="v3d-cap">${V.snap ? `Captured for the Report (${esc(V.snap.at)}): Report, §2, "3D view".` : ''}</p>
      <p class="note">Reinforcement (the old app's 3D cage; for the girders whose strands are drawn): stirrups (teal) at s<sub>end</sub> within the end zones and s<sub>int</sub> between, two longitudinal top bars (green), the splitting steel within h/4 of each end (blue; the legs spread evenly, their positions are not inputs); bar positions schematic (Girders &amp; strands tab inputs).</p>
      <p class="note">View: the whole bridge, or the close-up of one girder line (its girders in every span, its tributary deck strip, haunch, bearings, the diaphragms beside it and every strand of its girders; Zoom to: its span ends, hold-down points and midspans). Diagram: from each girder type × line's engine result (the Analysis tab's stations, x from the left ℄ bearing), a fence beside each girder drawn; point at it to read the value; Scale stretches it. Moments k-ft, shears kip, per girder.</p>
      <p class="note">Drag to rotate, right-drag (or two fingers) to pan, wheel (or pinch) to zoom. The view keeps its camera when the inputs change; Reset view frames the bridge. Display only: the girder lines (Cross-section tab), spans, skews and continuity (Bridge layout tab), each girder type's shape (shape library) on its lines (Girders &amp; strands tab); strands of the girder type shown above the output tabs${sh ? ` (${esc(sh.label)}, its girders see-through)` : ''}, at the positions of its <a href="#" data-gotab="loss">strand-pattern graphic</a>. Barrier and sidewalk heights, diaphragm and continuity diaphragm depths, bearing pads and supports are schematic.</p></div></section>`;
    const h = host.querySelector('#v3d-host');
    const vis = () => { if (V.strS) V.strS.visible = !ui.v3d.lay.sfc; };   // batch G8: the stress colour replaces the plain straight strands
    const notes = () => { const n = host.querySelector('#v3d-cage'); if (n) n.textContent = [ui.v3d.lay.cam ? V.camNote : '', ui.v3d.lay.sfc ? V.sfcNote : ''].filter(Boolean).join(' '); };
    try {
      if (!V.r) init();
      h.appendChild(V.r.domElement); resize(h);
      const key = JSON.stringify([ctx.P, st.mode, st.dg, +st.dsc || 1, st.eng !== false]), first = !V.root, modeChg = V.mode != null && V.mode !== st.mode;
      if (key !== V.key || first) { build(G, { line, dg: st.dg, dsc: st.dsc, eng: st.eng, res: ctx.res }); V.key = key; }
      LAY.forEach(([k]) => { V.groups[k].visible = !!ui.v3d.lay[k]; }); vis();
      if (first) { const cm = ui.v3d.cam; if (cm && cm.p && cm.t) { V.cam.position.fromArray(cm.p); if (V.ctl) { V.ctl.target.fromArray(cm.t); V.ctl.update(); } } else V.home(); }
      else if (modeChg) { V.home(); saveCam(); }
      V.mode = st.mode;
      const fs = host.querySelector('#v3d_focus'); if (V.tg) { fs.innerHTML = V.tg.map(t => `<option value="${t[0]}">${esc(t[1])}</option>`).join(''); fs.hidden = false; }
      host.querySelector('#v3d-dg').textContent = V.dgLbl ? `Diagram: ${V.dgLbl}.` : (st.dg !== 'off' ? 'Diagram: no result to draw (the girder types need results; see the Summary).' : '');
      const sk = [...new Set(G.skews.map(v => (+v).toFixed(1)))];
      V.info = `${G.nb} girder lines (bays ${G.ys.slice(1).map((y, i) => (y - G.ys[i]).toFixed(2)).join(' / ')} ft), ${G.ns} span${G.ns > 1 ? `s ${G.spans.map(v => (+v).toFixed(2)).join(' + ')} ft, ${G.cont.length ? 'made continuous for composite loads (continuity diaphragms at the piers)' : 'simple'}` : ` of ${(+G.spans[0]).toFixed(2)} ft`}; skew${sk.length > 1 ? 's' : ''} ${G.skews.map(v => (+v).toFixed(1)).join(' / ')}°; deck ${G.deck.ts > 0 ? `${(+G.deck.ts).toFixed(2)} in` : 'none'}; ${G.dia.length} diaphragm${G.dia.length === 1 ? '' : 's'} between girders${sh ? `; ${G.strands.length} strand lines of ${line ? `G${line} (every span)` : sh.label}` : ''}.`;
      host.querySelector('#v3d-note').textContent = V.info; notes();
      if (window.ResizeObserver) { if (V.ro) V.ro.disconnect(); V.ro = new ResizeObserver(() => resize(h)); V.ro.observe(h); }
      loop();
    } catch (e) { h.innerHTML = `<div class="alert err">The 3D view could not start (WebGL): ${esc(e.message)}</div>`; return; }
    rvtWire(host, ctx);   // REVX-2
    host.querySelectorAll('[data-v3d]').forEach(el => el.addEventListener('change', () => { ui.v3d.lay[el.dataset.v3d] = el.checked; if (V.groups[el.dataset.v3d]) V.groups[el.dataset.v3d].visible = el.checked; vis(); notes(); ctx.saveUi && ctx.saveUi(); }));
    // batch G8: "Capture for the Report" (the old app's 📷, O:5348): the view as drawn now, kept in this page view for the Report (§2)
    host.querySelector('#v3d_cap').addEventListener('click', () => { V.r.render(V.scene, V.cam); const sh0 = G.girders.find(q => q.shown);
      V.snap = { png: V.r.domElement.toDataURL('image/png'), at: new Date().toLocaleString(), key: JSON.stringify(ctx.P), meta: `${line ? `Girder line G${line} close-up` : 'Whole bridge'}${sh0 ? `; strands and cage: ${sh0.label}` : ''}; layers: ${LAY.filter(([k]) => ui.v3d.lay[k]).map(q => q[1].toLowerCase()).join(', ')}` };
      const c = host.querySelector('#v3d-cap'); if (c) c.textContent = `Captured for the Report (${V.snap.at}): Report, §2, "3D view".`; });
    host.querySelector('#v3d_reset').addEventListener('click', () => { if (V.home) { V.home(); saveCam(); } });
    const re = () => { ctx.saveUi && ctx.saveUi(); render(host, ctx); };
    host.querySelector('#v3d_mode').addEventListener('change', e => { st.mode = e.target.value; re(); });
    host.querySelector('#v3d_dg').addEventListener('change', e => { st.dg = e.target.value; re(); });
    host.querySelector('#v3d_dsc').addEventListener('change', e => { st.dsc = +e.target.value; re(); });
    host.querySelector('#v3d_eng').addEventListener('change', e => { st.eng = e.target.checked; re(); });
    host.querySelector('#v3d_focus').addEventListener('change', e => { const t = (V.tg || []).find(q => q[0] === e.target.value); if (!t) return; if (t[2] == null) V.home(); else V.focus(t[2][0], t[2][1], t[2][2]); saveCam(); });
    V.r.domElement.onpointermove = e => { if (!V.fences.length) return; const r = V.r.domElement.getBoundingClientRect(), rc = new THREE.Raycaster(), mv = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      rc.setFromCamera(mv, V.cam); const hit = rc.intersectObjects(V.fences)[0], nt = host.querySelector('#v3d-dg'); if (!hit || !nt) return; const { q, sr, X } = hit.object.userData; let k = 0, best = Infinity; sr.x.forEach((x, j) => { const d = Math.abs(X(x) - hit.point.x); if (d < best) { best = d; k = j; } });
      nt.textContent = `${q.label} on G${q.g}, span ${q.s}, x = ${sr.x[k].toFixed(2)} ft from the left ℄ bearing: ${sr.lo ? `max ${sr.hi[k].toFixed(0)}, min ${sr.lo[k].toFixed(0)}` : sr.hi[k].toFixed(0)} ${sr.u} (${V.dgLbl})`; };
    host.querySelector('#v3d_png').addEventListener('click', () => { V.r.render(V.scene, V.cam); const a = document.createElement('a'); a.href = V.r.domElement.toDataURL('image/png');
      a.download = ((ctx.P.project && ctx.P.project.name) || 'ps-bridge').replace(/[^\w.-]+/g, '_') + '_3d.png'; document.body.appendChild(a); a.click(); a.remove(); });
  }
  /* for tests: the camera, the counts of the last build */
  const camera = () => (V.cam ? { p: V.cam.position.toArray(), t: V.ctl ? V.ctl.target.toArray() : null } : null);
  const snapshot = () => V.snap || null;   // batch G8: the capture for the Report (ui/report.js)
  window.PSB3DUI = { render, geom, camera, BAR_PROF, topOf, edgeTop, barGeo, LAY, DG, series, snapshot, state: () => ({ cage: V.cage || null, snap: !!V.snap, camNote: V.camNote, sfcNote: V.sfcNote, counts: V.counts, info: V.info, fences: V.fences.length, dg: V.dgLbl, tg: V.tg ? V.tg.map(t => t[0]) : null, mode: V.mode }) };
})();
