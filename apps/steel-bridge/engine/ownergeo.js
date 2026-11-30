/* apps/steel-bridge/engine/ownergeo.js — the owner's geometry warnings of the cross-section (window.SBDOwnerGeo). Classic script, no DOM.
   OGW (2026-11-30, engineer's decision 2026-11-30): RIDOT only, WARNINGS ONLY. Nothing here is a check: no ratio, status, FAIL or verdict,
   and no computed result reads it. Needs window.SharedSteps and window.SBDOwners; window.SBDAnalysis (plateOfLine, the plate girder of a
   cross-section line) and window.SBDLoads (the traffic faces and the design lane count) are read at call time when loaded.

   RIDOT Bridge Design Manual (April 2026), paraphrased (owner rules deck.oh, deck.oh06, br.width of engine/owners.js):
     9.4.1.4  the deck overhang should not exceed the least of the fascia girder depth d, half the girder spacing S and 4 ft (3 ft for steel
              fascia I-girders less than 5 ft deep); a larger overhang, or a steel fascia I-girder with overhang / d over 0.6, needs State
              Bridge Engineer approval and a detailed torsional analysis.
     2.2.1.7  bridge widths: lanes preferably 12 ft (narrower needs State Bridge Engineer approval); shoulders at least 4 ft (5 ft preferred
              for a bicycle lane); sidewalks at least 5 ft, not counting the curb.
   Per deck edge (L, R):
     d        the depth of the fascia girder: the plate girder of the edge line (SBDAnalysis.plateOfLine, the app's plate-of-line rule), its
              shallowest plate segment, d = D + t_ft + t_fb (steel only). Decision (pending engineer review): the depth Auto design's overhang
              limit uses (engine/autodesign.js ohLimit / ohCands: the web depth D plus the flanges, the thinnest flange pair) and the
              span-to-depth note d_s (depthFlag: the shallowest segment).
     S        the bay next to the fascia girder (xs.bays[0] on the left, the last bay on the right).
     limit    o_lim = min(d, S/2, 4 ft; 3 ft where d < 5 ft); a warning when o > o_lim. Ratio o / d; a warning when over 0.6.
   Widths (engineer's choice 2026-11-30 "sidewalk + derived shoulder", no new input except the curb width below):
     sidewalk  each side with a sidewalk: clear width w_c = w_sw − c_w/12, w_sw the entered sidewalk width (xs.sidewalks.<side>.w, from the
               deck edge to the sidewalk's curb face: it includes the curb) and c_w the sidewalk curb width xs.sidewalks.curbW (in; OPTIONAL,
               absent or blank = 6 in, engineer 2026-11-30; Settings › Owner and load modifiers and the Sidewalks card); a warning when w_c < 5 ft.
     shoulder  12 ft lanes assumed: s = (W_cc − N_L(12))/2, W_cc the curb-to-curb roadway = W − c_L − c_R − w_med, c the curb face of each
               side (the sidewalk's curb face where there is a sidewalk, else the deck edge element's traffic face: the loads module's faces),
               w_med a raised median, N_L the app's design lane count (the loads module, 3.6.1.1.1); a warning when s < 4 ft.
     lanes     informational: lanes preferably 12 ft, narrower ones need SBE approval; the lanes are not an input (not checked).

   check(P) -> null (owner not RIDOT, or no cross-section) | { owner, cite, oh: { L, R }, sw: { L, R }, sh, lane, warns: [{ id, text, step }],
               notes: [text], steps }   (steps: ids og.*, the worked limits) */
(function () {
  'use strict';
  const St = () => window.SharedSteps, OW = () => window.SBDOwners;
  const CURB_W = 6;   // in: the sidewalk curb width when none is entered (engineer 2026-11-30)
  const fin = v => typeof v === 'number' && isFinite(v);
  const SIDE = { L: 'Left', R: 'Right' };
  const curbOf = P => { const v = ((P && P.xs && P.xs.sidewalks) || {}).curbW; return v != null && v !== '' && fin(+v) && +v >= 0 ? { w: +v, entered: true } : { w: CURB_W, entered: false }; };

  /* fascia(P, sd, nb): the plate girder of the edge line and its shallowest segment (d = D + t_ft + t_fb, in) */
  function fascia(P, sd, nb) {
    const AN = window.SBDAnalysis, j = sd === 'L' ? 0 : nb - 1, G = P.girders || [];
    const k = AN && AN.plateOfLine ? AN.plateOfLine(P, j, nb) : -1, g = G[k];
    if (!g || !(g.segments || []).length) return { j, k: -1 };
    const sg = g.segments.reduce((b, s) => (!b || s.D + s.topT + s.botT < b.D + b.topT + b.botT ? s : b), null);
    return { j, k, label: g.label || g.id || `G${k + 1}`, seg: sg, d: sg.D + sg.topT + sg.botT };
  }

  /* faces(P): the loads module's deck width, faces and lane count, or { err } */
  function faces(P) {
    const LD = window.SBDLoads; if (!LD || !LD.fromModel || !LD.compute) return { err: 'the loads module is not loaded' };
    try { const { b, p } = LD.fromModel(P, { girder: 0 }), R = LD.compute(b, p); if (R.errors && R.errors.length) return { err: R.errors[0] };
      const geo = R.regions[0].geo; return { Wd: geo.Wdeck, NL: geo.NL, roadway: geo.roadway, ll: R.ll, f: { L: R.base.fL, R: R.base.fR } };
    } catch (e) { return { err: e && e.message ? e.message : String(e) }; }
  }

  function check(P) {
    const O = OW(); if (!P || !P.xs || !O) return null;
    const own = (P.ownerRules || {}).owner; if (own !== 'RIDOT') return null;
    const rOh = O.rule(own, 'deck.oh'), r06 = O.rule(own, 'deck.oh06'), rW = O.rule(own, 'br.width'); if (!rOh && !rW) return null;
    const n = St().n, w = St().work('og'), xs = P.xs, nb = Math.round(+xs.nb), bays = (xs.bays || []).map(Number), warns = [], notes = [];
    const out = { owner: own, cite: { oh: rOh ? O.cite(rOh) : '', oh06: r06 ? O.cite(r06) : '', w: rW ? O.cite(rW) : '' }, oh: {}, sw: {}, sh: null, lane: null, warns, notes, curb: curbOf(P) };
    // ---- 9.4.1.4 overhangs ----
    if (rOh && nb >= 2 && bays.length >= 1) {
      const v = rOh.value, ref = `${out.cite.oh} (April 2026)`;
      ['L', 'R'].forEach(sd => {
        const o = +xs['oh' + sd], S = sd === 'L' ? bays[0] : bays[bays.length - 1], F = fascia(P, sd, nb), nm = SIDE[sd], q = { o, S, F };
        out.oh[sd] = q;
        if (!fin(o) || !fin(S) || !(F.k >= 0) || !fin(F.d)) { q.skip = true; notes.push(`${nm} overhang: not checked (${F.k >= 0 ? 'the overhang or the spacing is not a number' : 'no plate girder on the fascia line'}).`); return; }
        const dft = F.d / 12, sg = F.seg, l4 = dft < (v.dS || 60) / 12 - 1e-9 ? v.maxS : v.max;
        q.d = F.d; q.dft = dft; q.l4 = l4; q.lim = Math.min(dft, v.half ? S / 2 : Infinity, l4); q.warn = o > q.lim + 1e-9;
        w.add({ id: `oh.${sd}.d`, label: `${nm} fascia girder depth: ${F.label} on line G${F.j + 1} (shallowest plate segment, x = ${n(sg.x0, 2)} to ${n(sg.x1, 2)} ft)`, sym: 'd', eq: 'D + t_{ft} + t_{fb}', sub: `${n(sg.D, 3)} + ${n(sg.topT, 4)} + ${n(sg.botT, 4)}`, value: F.d, unit: 'in', d: 3, ref,
          note: 'The steel depth of the fascia girder (web plus flanges; the deck and haunch not counted), as Auto design\'s overhang limit: Decision pending engineer review.' });
        w.add({ id: `oh.${sd}.l4`, label: `${nm}: the fixed limit, 4 ft (3 ft for a steel fascia I-girder less than 5 ft deep; here d = ${n(dft, 3)} ft ${dft < 5 - 1e-9 ? '<' : '≥'} 5 ft)`, sym: 'L_{4}', eq: '', sub: '', value: l4, unit: 'ft', d: 2, ref });
        w.add({ id: `oh.${sd}.lim`, label: `${nm} overhang limit: the least of d, S/2 and L_4`, sym: 'o_{lim}', eq: '\\min\\left(d, \\frac{S}{2}, L_{4}\\right)', sub: `\\min\\left(${n(dft, 3)}, \\frac{${n(S, 3)}}{2}, ${n(l4, 2)}\\right)`, value: q.lim, unit: 'ft', d: 3, ref,
          note: `S = ${n(S, 3)} ft, the bay next to the fascia girder (Cross-section tab).` });
        w.add({ id: `oh.${sd}.chk`, label: `${nm} overhang o = ${n(o, 3)} ft against o_lim: ${q.warn ? 'WARNING' : 'within the limit'}`, sym: 'o', eq: `${q.warn ? '\\gt' : '\\le'} o_{lim}`, sub: `${n(o, 3)} ${q.warn ? '\\gt' : '\\le'} ${n(q.lim, 3)}`, value: q.warn ? 'WARNING' : 'OK', unit: '', ref, ok: !q.warn,
          note: 'A warning only (not a check, not in any ratio, status or verdict): a larger overhang needs State Bridge Engineer approval and a detailed torsional analysis.' });
        if (q.warn) warns.push({ id: `oh.${sd}`, step: `og.oh.${sd}.chk`, text: `${nm} deck overhang ${n(o, 2)} ft is more than the RIDOT limit min(d, S/2, ${n(l4, 0)} ft) = min(${n(dft, 2)}, ${n(S / 2, 2)}, ${n(l4, 0)}) = ${n(q.lim, 2)} ft (${out.cite.oh}): State Bridge Engineer approval and a detailed torsional analysis are needed.` });
        if (r06) { const lim6 = +r06.value; q.r = o / dft; q.warn06 = q.r > lim6 + 1e-9;
          w.add({ id: `oh.${sd}.r06`, label: `${nm} overhang to fascia girder depth (steel fascia I-girder): ${q.warn06 ? 'WARNING' : 'within the limit'}`, sym: '\\frac{o}{d}', eq: `${q.warn06 ? '\\gt' : '\\le'} ${n(lim6, 1)}`, sub: `\\frac{${n(o, 3)}}{${n(dft, 3)}} = ${n(q.r, 3)} ${q.warn06 ? '\\gt' : '\\le'} ${n(lim6, 1)}`, value: q.warn06 ? 'WARNING' : 'OK', unit: '', ref: `${out.cite.oh06} (April 2026)`, ok: !q.warn06,
            note: 'A warning only: over 0.6 needs State Bridge Engineer approval and a detailed torsional analysis.' });
          if (q.warn06) warns.push({ id: `oh06.${sd}`, step: `og.oh.${sd}.r06`, text: `${nm} overhang to fascia girder depth o/d = ${n(o, 2)}/${n(dft, 2)} = ${n(q.r, 2)} is over ${n(lim6, 1)} (${out.cite.oh06}): State Bridge Engineer approval and a detailed torsional analysis are needed.` }); }
      });
    }
    // ---- 2.2.1.7 widths ----
    if (rW) {
      const v = rW.value, ref = `${out.cite.w} (April 2026)`, cw = out.curb, sws = xs.sidewalks || {};
      ['L', 'R'].forEach(sd => { const s = sws[sd] || {}, ws = +s.w; if (!(fin(ws) && ws > 0)) return;
        const c = ws - cw.w / 12, q = { w: ws, c, warn: c < v.sw - 1e-9 }; out.sw[sd] = q;
        w.add({ id: `sw.${sd}`, label: `${SIDE[sd]} sidewalk clear width, not counting the curb, against the ${n(v.sw, 0)} ft minimum: ${q.warn ? 'WARNING' : 'at least the minimum'}`, sym: 'w_{c}', eq: 'w_{sw} - \\frac{c_{w}}{12}', sub: `${n(ws, 3)} - \\frac{${n(cw.w, 2)}}{12} = ${n(c, 3)}`, value: c, unit: 'ft', d: 3, ref, ok: !q.warn,
          note: `w_sw = the entered sidewalk width (Cross-section tab, Sidewalks), from the deck edge to the sidewalk's curb face, so it includes the curb; c_w = the sidewalk curb width ${cw.entered ? 'entered' : `(blank: ${CURB_W} in, the engineer's assumption)`} (Settings › Owner and load modifiers). A warning only.` });
        if (q.warn) warns.push({ id: `sw.${sd}`, step: `og.sw.${sd}`, text: `${SIDE[sd]} sidewalk clear width ${n(ws, 2)} ft − ${n(cw.w, 2)} in curb = ${n(c, 2)} ft is less than the RIDOT minimum ${n(v.sw, 0)} ft, not counting the curb (${out.cite.w}): State Bridge Engineer approval is needed.` }); });
      const F = faces(P), med = +((xs.median || {}).w) > 0 ? +xs.median.w : 0;
      if (F.err) notes.push(`Shoulder width: not derived (${F.err}).`);
      else {
        const cL = F.ll && F.ll.L ? Math.max(F.f.L, F.ll.L.sw > 0 ? F.ll.L.sw : 0) : F.f.L, cR = F.ll && F.ll.R ? Math.max(F.f.R, F.ll.R.sw > 0 ? F.ll.R.sw : 0) : F.f.R;
        const Wcc = F.Wd - cL - cR - med, sh = (Wcc - F.NL * v.lane) / 2, q = { Wd: F.Wd, cL, cR, med, Wcc, NL: F.NL, roadway: F.roadway, s: sh, warn: sh < v.sh - 1e-9, pref: sh < v.shBike - 1e-9 };
        out.sh = q;
        w.add({ id: 'wcc', label: `Curb-to-curb roadway width${med ? ' (the raised median deducted)' : ''}`, sym: 'W_{cc}', eq: `W - c_{L} - c_{R}${med ? ' - w_{med}' : ''}`, sub: `${n(F.Wd, 3)} - ${n(cL, 3)} - ${n(cR, 3)}${med ? ` - ${n(med, 3)}` : ''}`, value: Wcc, unit: 'ft', d: 3, ref,
          note: 'c = the curb face of each side from its deck edge: the sidewalk\'s curb face where there is a sidewalk, else the deck edge element\'s traffic face (Loads & LLDF tab, the cross-section steps).' });
        w.add({ id: 'sh', label: `Shoulder width derived from N_L = ${F.NL} design lanes of 12 ft (lanes not an input), against the ${n(v.sh, 0)} ft minimum: ${q.warn ? 'WARNING' : 'at least the minimum'}`, sym: 's', eq: '\\frac{W_{cc} - N_{L}(12)}{2}', sub: `\\frac{${n(Wcc, 3)} - ${F.NL}(12)}{2} = ${n(sh, 3)}`, value: sh, unit: 'ft', d: 3, ref, ok: !q.warn,
          note: `Derived, not entered: N_L is the app's design lane count (AASHTO LRFD 10th Ed. Art. 3.6.1.1.1, on the roadway between the live-load traffic faces, ${n(F.roadway, 2)} ft; Loads & LLDF tab), each lane taken as the preferred 12 ft, which may differ from the actual striping. ${v.shBike} ft is preferred for a bicycle lane. A warning only.` });
        if (q.warn) warns.push({ id: 'sh', step: 'og.sh', text: `Shoulder width (W_cc − N_L × 12 ft)/2 = (${n(Wcc, 2)} − ${F.NL} × 12)/2 = ${n(sh, 2)} ft is less than the RIDOT minimum ${n(v.sh, 0)} ft (${v.shBike} ft preferred for a bicycle lane) (${out.cite.w}). Derived from ${F.NL} design lanes of 12 ft, which may differ from the actual striping.` });
        else if (q.pref) notes.push(`Shoulder width ${n(sh, 2)} ft (derived from ${F.NL} lanes of 12 ft): at least the ${n(v.sh, 0)} ft minimum; ${v.shBike} ft is preferred for a bicycle lane (${out.cite.w}).`);
      }
      out.lane = { pref: v.lane };
      notes.push(`Lanes: ${v.lane} ft preferred; lanes narrower than ${v.lane} ft need State Bridge Engineer approval (${out.cite.w}). Informational: the lane widths are not an input of this app (not checked).`);
    }
    out.steps = w.steps;
    return out;
  }

  window.SBDOwnerGeo = { CURB_W, curbOf, fascia, check };
})();
