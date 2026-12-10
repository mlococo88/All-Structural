/* apps/ps-bridge/engine/lldef.js — LLDEF: the live-load deflection of AASHTO LRFD 2.5.2.6.2 and 3.6.1.3.2 (window.PSBLLDef). Classic script,
   no DOM. Created 2026-12-04 (engineer, 2026-12-04: "Yes, switch LL deflection to the AASHTO deflection factor"; fixlog/ps-bridge.md LLDEF;
   the pending note LLDEF of 2026-12-03).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024)
     Art. 2.5.2.6.2   optional deflection criteria: the vehicular load with the dynamic load allowance; all design lanes loaded and all
                      supporting components assumed to deflect equally; the multiple presence factor applies (3.6.1.1.2). For a straight
                      girder system: the girder's share of all lanes, g_Δ = m N_L / N_b.
     Art. 3.6.1.3.2   the deflection load: the larger of the design truck alone, or 25 % of the design truck with the design lane load.
     Art. 3.6.1.3.1   axles that do not add to the effect are neglected (a simple span: every axle on the span adds; axles off the span
                      carry nothing).
     Art. 3.6.1.1.1   N_L = INT(w / 12), w the clear roadway between curbs or barriers in ft; 20 to 24 ft: two lanes.
     Art. 3.6.1.1.2   m = 1.20, 1.00, 0.85, 0.65 for 1, 2, 3, more than 3 lanes.
     Art. 3.6.2.1     IM = 33 % on the design truck, not on the lane load.

   Before (the moved engine, pbd-compute.js, frozen): Δ_LL = 5 M_LL L² / (48 E_c I_c) with M_LL = the HL-93 midspan moment per girder (the
   larger of truck or tandem with IM, plus the lane load) × the MOMENT distribution factor DF_M (an equivalent uniform load).
   After (this file, applied last in PSBHoldDown.compute): per girder
       Δ_LL = g_Δ max(Δ_a, Δ_b),  Δ_a = (1 + IM) Δ_truck,  Δ_b = 0.25 (1 + IM) Δ_truck + Δ_lane,  g_Δ = m(N_L) N_L / N_b,
   each Δ per lane on the girder's composite section (E_c of the girder, I_c, as before), the truck (8, 32, 32 kips; 14 ft axle spacings, the
   shortest, which gives the largest deflection) moved across the span in both directions and the deflection searched over the middle
   stations of the span; the lane load 0.64 klf over the whole span. Simple-span formulas on the span length L, as the engine's estimate
   (also on a continuous unit: there, as before, a simple-span estimate, on the safe side).

   N_L and N_b (inputs.lldef, set by engine/design.js forInputs): N_b = the number of girder lines of the bridge; N_L from the clear roadway
   w = Σ bays + d_e,L + d_e,R (the live-load traffic faces, as engine/rigid.js nl1Of takes it). Owner RIDOT with a mountable sidewalk (the
   two live-load cases of RIDOT BDM 3.4.1.1.1, inputs.ridotSW): the larger g_Δ of the two roadways. A project without the bridge
   cross-section (no inputs.lldef): N_L = the entered design lanes (loads.NL, 1 to 4), N_b = nGirders.
   Not in it: the pedestrian load (2.5.2.6.2 is the vehicular load), the owner HL-93 multiplier (RIDOT: deflection without it, as before).
   The limit (LLDL, 2026-12-04): limitOf below: the strictest of the entered base.opt.llDefDen (blank = L/800) and the owner's (RIDOT BDM 2.4.2.6
   L/1000 with a pedestrian load, else L/800; MassDOT 3.5.6.1 the engine's value).

   apply(inp, R) -> R: R.cam.dLL, the check "LL deflection" (v, r, pass), and R.lldef = { NL, Nb, m, g, w, src, EI, IM, a: { per, x, pos },
     b: { per, tr, ln, x, pos }, gov, per, d, d0, MLL0 }; the MassDOT L/1000 warning made again with the new value.
   forInputs(P, g, o, deOf) -> { w, NL, Nb, NL2?, w2?, dp? } | null.  gOf(NL, Nb) -> { m, g }.  truckMid / lanePer: the per-lane deflections.

   DPAIR (2026-12-10, §4; the engineer's rule of 2026-12-07 for the Steel Bridge app, fixlog/steel-bridge.md DPAIR, carried to this app;
   fixlog/ps-bridge.md DPAIR): with a MOUNTABLE sidewalk (PSBBridgeDL.mountable: RIDOT no thicker than the mountable curb height, every
   other owner thinner than 12 in; wider than its deck edge's traffic face) the deflection does not combine trucks on the sidewalk with the
   pedestrian limit. Two lane cases, each against its own limit:
     case 1, the roadway the line's live load uses (the mountable sidewalk counted as roadway; RIDOT: case 1 of 3.4.1.1.1): trucks may be
       on the sidewalk, no pedestrians: g_Δ,1 = m N_L,1 / N_b against the vehicular limit L/rq1, rq1 = max(the entry or 800, the owner's
       vehicular 800: RIDOT BDM 2.4.2.6, MassDOT 3.5.6.1);
     case 2, curb to curb (PSBBridgeDL.llFace(P, s, 2): the mountable sidewalk's curb face bounds the roadway), pedestrians on the
       sidewalk: g_Δ,2 = m N_L,2 / N_b against the limit as before (limitOf: RIDOT L/1000 with a pedestrian load, MassDOT the engine's
       L/1000 with sidewalks, else the entry or L/800);
     Δ_i = g_Δ,i × max((a), (b)) (the same per-lane deflection); D/C_i = Δ_i / (12 L / rq_i); the case with the larger D/C governs (a tie:
     case 1) and is the check's Δ, limit and ratio; the check fails when either case is over its own limit (the governing one then is).
     The MassDOT preferred L/1000 (a warning) is tested on case 1. With the limits equal (AASHTO, CTDOT; RIDOT without a pedestrian load;
     MassDOT without sidewalks) case 1 governs (m N_L does not decrease with N_L and N_L,2 ≤ N_L,1): the result as before.
   No mountable sidewalk: the one case, unchanged. */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const A10 = 'AASHTO LRFD 10th Ed. ';
  const MPF = [1.2, 1.0, 0.85, 0.65], IM = 0.33, LANE = 0.64, AX = [[0, 8], [14, 32], [28, 32]];
  const isNum = v => typeof v === 'number' && isFinite(v);
  /* lanesOf(w): Art. 3.6.1.1.1 (the same rule as engine/rigid.js lanesOf; keep the two in step) */
  const lanesOf = w => (w >= 20 - 1e-9 && w <= 24 + 1e-9 ? 2 : Math.max(1, Math.floor(w / 12)));
  const mOf = NL => MPF[Math.min(Math.max(NL, 1), 4) - 1];
  const gOf = (NL, Nb) => { const m = mOf(NL); return { m, g: m * NL / Nb }; };
  /* forInputs(P, g, o, deOf): the bridge's roadway, design lanes and girder count (engine/design.js one()) */
  function forInputs(P, g, o, deOf) {
    const x = P && P.xs, nb = x && x.nb, B = (x && x.bays) || [];
    if (!(Number.isInteger(nb) && nb >= 1)) return null;
    let w = null, NL = null;
    if (nb >= 2 && B.length === nb - 1 && B.every(v => isFinite(+v) && +v > 0)) {
      const de0 = +((o.loads || {}).de) || 0, a = deOf(P, 1), b = deOf(P, nb), dL = a != null ? a : de0, dR = b != null ? b : de0;
      w = B.reduce((s, v) => s + (+v), 0) + dL + dR;
      if (isFinite(w) && w > 0) NL = lanesOf(w); else w = null;
    }
    if (NL == null) return null;
    // LLDL (2026-12-04): the bridge carries a pedestrian load (PL-A: entered, on a sidewalk wider than 2.0 ft, 3.6.1.6): RIDOT's L/1000
    const PLq = W.PSBBridgeDL && W.PSBBridgeDL.pl ? W.PSBBridgeDL.pl(P) : null;
    const out = { w, NL, Nb: nb, ped: !!(PLq && !PLq.none) };
    const sw = o.ridotSW; if (sw && !sw.na && isNum(sw.NL1) && isNum(sw.NL2)) Object.assign(out, { NL: sw.NL1, w: isNum(sw.w1) ? sw.w1 : w, NL2: sw.NL2, w2: isNum(sw.w2) ? sw.w2 : null });
    // DPAIR (2026-12-10): a mountable sidewalk wider than its deck edge's traffic face: the curb-to-curb case (case 2) for the pairing
    const DL = W.PSBBridgeDL, xd = x && x.dl;
    if (DL && xd && DL.mountable && DL.llFace && DL.edgeFace && DL.deckWidth) {
      const sides = ['L', 'R'].filter(s => DL.mountable(P, s) && +((xd['sw' + s] || {}).w) > ((DL.edgeFace(P, s) || {}).f || 0) + 1e-9);
      if (sides.length) { const w2 = DL.deckWidth(P) - DL.llFace(P, 'L', 2) - DL.llFace(P, 'R', 2); if (isFinite(w2) && w2 > 0) out.dp = { w2, NL2: lanesOf(w2), sides }; }
    }
    return out;
  }
  /* the deflection at x of a point load P at a on a simple span L (in, kip, in): Δ = P b x (L² − b² − x²) / (6 L EI), x ≤ a */
  function pt(P, a, x, L, EI) {
    if (a <= 0 || a >= L) return 0;
    if (x > a) { a = L - a; x = L - x; }
    const b = L - a; return P * b * x * (L * L - b * b - x * x) / (6 * L * EI);
  }
  const laneAt = (x, L, EI) => (LANE / 12) * x * (L * L * L - 2 * L * x * x + x * x * x) / (24 * EI);   // w x (L³ − 2 L x² + x³) / 24 EI
  /* search(L, EI, kT, kL): the largest of kT Δ_truck(x) + kL Δ_lane(x) over the stations 0.40 L … 0.60 L (step L/100; a simple span's
     largest deflection is near midspan) and the truck's positions (front axle every L/200 across the span and 28 ft past it, both directions); { d, x, pos, tr, ln } (in) */
  function search(L, EI, kT, kL) {
    let best = { d: -1 };
    for (let i = 40; i <= 60; i++) {
      const x = L * i / 100, ln = kL * laneAt(x, L, EI);
      for (const dir of [1, -1]) for (let j = 0; j <= 200; j++) {
        const p = dir === 1 ? (L + 336) * j / 200 : L - (L + 336) * j / 200; let tr = 0;
        for (const [o, P] of AX) { const a = dir === 1 ? p - o * 12 : p + o * 12; tr += pt(P, a, x, L, EI); }
        tr *= kT; const d = tr + ln;
        if (d > best.d) best = { d, x: x / 12, pos: p / 12, dir, tr, ln };
      }
    }
    return best;
  }
  const ix = (R, n) => R.checks.findIndex(c => c.n === n);
  /* limitOf(inp, c): { den, src ('entered' | 'MassDOT' | 'RIDOT' | 'aashto'), entered (den or null), owner (den or 0), ownerName, ped } */
  /* DPAIR: veh = the vehicular limit of case 1 (no pedestrians): RIDOT 800, MassDOT 800 (where its rule applies: c.llDen), else as before */
  function limitOf(inp, c, veh) {
    const P_ = W.PBD, owner = P_ && P_.ownerOf ? P_.ownerOf(inp) : 'AASHTO', ped = !!(inp.lldef && inp.lldef.ped);
    const e = inp.opt ? inp.opt.llDefDen : null, entered = e != null && e !== '' && isNum(+e) && +e > 0 ? +e : null;
    const own = owner === 'MassDOT' ? (c.llDen ? (veh ? 800 : c.llDen) : 0) : owner === 'RIDOT' ? (ped && !veh ? 1000 : 800) : 0;
    const base = entered != null ? entered : 800, den = Math.max(base, own);
    const src = own > 0 && own >= base ? owner : entered != null ? 'entered' : 'aashto';
    return { den, src, entered, owner: own, ownerName: owner, ped, ...(veh ? { veh: true } : {}) };
  }
  /* limitText(lim): the source of the limit, for the steps and notes */
  function limitText(lim) {
    const e = lim.entered != null ? ` (entered L/${lim.entered} ${lim.src === 'entered' ? 'governs' : 'is less strict'})` : '';
    if (lim.veh && lim.src === 'RIDOT') return `RIDOT BDM 2.4.2.6: L/${lim.den}, vehicular traffic only (case 1: trucks may be on the mountable sidewalk, no pedestrians)${e}`;
    if (lim.veh && lim.src === 'MassDOT') return `MassDOT 3.5.6.1 (interior girder): L/${lim.den} for case 1 (trucks may be on the mountable sidewalk, no pedestrians; L/1000 preferred)${e}`;
    if (lim.src === 'RIDOT') return `RIDOT BDM 2.4.2.6: L/${lim.den}, ${lim.ped ? 'the bridge carries a pedestrian load (L/1000)' : 'no pedestrian load (L/800; L/1000 with one)'}${e}`;
    if (lim.src === 'MassDOT') return `MassDOT 3.5.6.1 (interior girder): L/${lim.den}, ${lim.den === 1000 ? 'with sidewalks' : 'no sidewalks (L/1000 preferred)'}${e}`;
    if (lim.src === 'entered') return `L/${lim.den} entered (Loads tab)${lim.owner ? `; the ${lim.ownerName} limit L/${lim.owner} is less strict` : ''}`;
    return `L/800, AASHTO LRFD 10th Ed. Art. 2.5.2.6.2 (no limit entered${lim.ownerName === 'AASHTO' ? '' : `, no ${lim.ownerName} rule`})`;
  }
  const MD_RE = /^MassDOT Bridge Manual Part I 3\.5\.6\.1: live load deflection /;
  function apply(inp, R) {
    if (!R || R.error || !R.cam || !R.cp || !Array.isArray(R.checks) || R.lldef) return R;
    const k = ix(R, 'LL deflection'); if (k < 0) return R;
    const q = inp.lldef, Nb = q ? q.Nb : Math.max(1, Math.round(+inp.nGirders || 1));
    let NL = q ? q.NL : Math.min(Math.max(Math.round(+inp.loads.NL || 1), 1), 4), w = q ? q.w : null, src = q ? 'roadway' : 'entered';
    let G = gOf(NL, Nb);
    const dp = q && q.dp;
    if (q && isNum(q.NL2) && !dp) { const G2 = gOf(q.NL2, Nb); if (G2.g > G.g + 1e-12) { G = G2; NL = q.NL2; w = q.w2; src = 'ridot2'; } else src = 'ridot1'; }
    else if (q && isNum(q.NL2)) src = 'ridot1';   // DPAIR: RIDOT case 1 (the line's roadway); case 2 is paired below
    const L = R.L * 12, EI = R.cp.Ecg * R.cp.Ic;
    const a = search(L, EI, 1 + IM, 0), b = search(L, EI, 0.25 * (1 + IM), 1);
    const gov = a.d >= b.d ? 'a' : 'b', per = Math.max(a.d, b.d);
    const c = R.cam, d0 = c.dLL;
    // LLDL (2026-12-04, engineer: option 2 with the pedestrian load trigger): the limit L/den, den the largest (strictest) of the entered
    // base.opt.llDefDen (blank: 800, AASHTO 2.5.2.6.2) and the owner's: MassDOT 3.5.6.1 (the engine's c.llDen: interior girder, 1000 with
    // sidewalks, else 800), RIDOT BDM 2.4.2.6 (800; 1000 when the bridge carries a pedestrian load, q.ped; every girder line)
    let lim = limitOf(inp, c), pair = null, cs = 0, dWarn = null;
    if (dp) {
      // DPAIR (2026-12-10, §4): case 1 (the line's roadway) at the vehicular limit, case 2 (curb to curb) at the limit as before
      const one = (cn, NLi, wi, Gi, li) => { const di = Gi.g * per, LLi = L / li.den; return { c: cn, NL: NLi, w: wi, m: Gi.m, g: Gi.g, d: di, rq: li.den, lim: LLi, dc: di / LLi, ok: di / LLi <= 1.0001, src: li.src, L: li }; };
      const p1 = one(1, NL, w, G, limitOf(inp, c, true)), p2 = one(2, dp.NL2, dp.w2, gOf(dp.NL2, Nb), lim);
      pair = [p1, p2]; cs = p2.dc > p1.dc + 1e-12 * Math.max(1, p1.dc) ? 2 : 1;
      const P0 = pair[cs - 1]; G = { m: P0.m, g: P0.g }; NL = P0.NL; w = P0.w; lim = P0.L; if (cs === 2) src = 'curb';
      dWarn = p1;
    }
    const d = G.g * per;
    R.lldef = { NL, Nb, m: G.m, g: G.g, w, src, EI, IM, L: R.L, a, b, gov, per, d, d0, MLL0: c.MLLd != null ? c.MLLd : R.MLL };
    if (pair) { R.lldef.pair = pair.map(p => { const o = Object.assign({}, p); delete o.L; o.lim = p.lim; o.limT = limitText(p.L); return o; }); R.lldef.cs = cs; R.lldef.sides = dp.sides; R.lldef.pairMax = Math.max(pair[0].dc, pair[1].dc); }
    R.lldef.lim = lim;
    R.cam = Object.assign({}, c, { dLL: d, llLim: L / lim.den, llDen: lim.den, llSrc: lim.src });
    const ck = R.checks[k], LL = L / lim.den; Object.assign(ck, { v: d, lim: LL, r: d / LL, pass: d / LL <= 1.0001 });
    if (Array.isArray(R.warns)) {
      R.warns = R.warns.filter(t => !MD_RE.test(t));
      // DPAIR: with the pair, the preferred L/1000 is tested on case 1 (the vehicular case)
      const wl = dWarn ? dWarn.L : lim, wd = dWarn ? dWarn.d : d;
      if (wl.src === 'MassDOT' && wl.den === 800 && wd > L / 1000 + 1e-12)
        R.warns.push(`MassDOT Bridge Manual Part I 3.5.6.1: live load deflection ${wd.toFixed(2)} in is above the preferred L/1000 = ${(L / 1000).toFixed(2)} in (${dWarn ? 'case 1, trucks on the mountable sidewalk, no pedestrians' : 'no sidewalk'}: L/800 = ${(L / 800).toFixed(2)} in is the limit).`);
    }
    return R;
  }
  /* steps(add, R, h): the worked steps (Camber & deflection tab, ids cb.dLL.*; called by engine/worked-end.js); h = { n, g } formatters */
  function steps(add, R, h) {
    const q = R && R.lldef; if (!q) return false;
    const n = h.n, gg = h.g, L = q.L * 12;
    const roadway = q.src === 'entered' ? `N_L = ${q.NL}: the design lanes entered (Loads tab; no bridge cross-section)`
      : `N_L = INT(w / 12) = ${q.NL} lanes (Art. 3.6.1.1.1), w = ${n(q.w, 2)} ft the clear roadway between the live-load traffic faces (Σ bays + d_e,L + d_e,R)${q.src === 'ridot2' ? ', RIDOT live-load case 2 (the larger g_Δ of the two roadways)' : q.src === 'ridot1' ? ', RIDOT live-load case 1 (the larger g_Δ of the two roadways)' : ''}`;
    add({ id: 'dLL.g', label: 'Deflection distribution factor (all design lanes loaded, all girders deflecting equally)', sym: 'g_{\\Delta}', eq: '\\frac{m\\,N_{L}}{N_{b}}', sub: `\\frac{${n(q.m, 2)}(${q.NL})}{${q.Nb}}`,
      value: q.g, unit: 'lanes', d: 4, ref: A10 + 'Art. 2.5.2.6.2, 3.6.1.1.2', note: `${roadway}; N_b = ${q.Nb} girder lines; m = ${n(q.m, 2)} (Art. 3.6.1.1.2).` }, q.m * q.NL / q.Nb, 'lldef.g');
    add({ id: 'dLL.EI', label: 'Flexural stiffness of the girder, composite section', sym: 'E_{c}I_{c}', eq: 'E_{c}\\,I_{c}', sub: `${n(R.cp.Ecg, 0)}(${gg(R.cp.Ic, 0)})`, value: q.EI, unit: 'kip·in²', d: 0,
      note: 'E_c of the girder at final; I_c of the composite section (Section properties tab).' }, R.cp.Ecg * R.cp.Ic, 'lldef.EI');
    const ax = 'truck axles 8, 32, 32 kips at 14 ft (the shortest rear spacing gives the largest deflection), moved across the span both ways; point load P at a: Δ(x) = P b x (L² − b² − x²) / 6 L EI';
    add({ id: 'dLL.a', label: `Case (a): the design truck with IM, per lane (largest at x = ${n(q.a.x, 2)} ft, front axle at ${n(q.a.pos, 2)} ft)`, sym: '\\Delta_{(a)}', eq: '(1 + IM)\\,\\sum \\Delta_{P}(x)', sub: `(1.33)(${n(q.a.tr / 1.33, 4)})`,
      value: q.a.d, unit: 'in', d: 4, ref: A10 + 'Art. 3.6.1.3.2, 3.6.2.1', note: `Simple span L = ${n(q.L, 2)} ft; ${ax}.` }, q.a.d, 'lldef.a.d');
    add({ id: 'dLL.b', label: `Case (b): 25 % of the design truck with IM + the design lane load, per lane (largest at x = ${n(q.b.x, 2)} ft)`, sym: '\\Delta_{(b)}', eq: '0.25(1 + IM)\\sum \\Delta_{P}(x) + \\frac{w x (L^{3} - 2Lx^{2} + x^{3})}{24\\,E_{c}I_{c}}',
      sub: `0.25(1.33)(${n(q.b.tr / 0.3325, 4)}) + ${n(q.b.ln, 4)}`, value: q.b.d, unit: 'in', d: 4, ref: A10 + 'Art. 3.6.1.3.2', note: 'Lane load w = 0.64 klf over the whole span, no IM.' }, q.b.d, 'lldef.b.d');
    add({ id: 'dLL', label: `Live-load deflection per girder (case (${q.gov}) governs)`, sym: '\\Delta_{LL}', eq: 'g_{\\Delta}\\max(\\Delta_{(a)},\\ \\Delta_{(b)})', sub: `${n(q.g, 4)}(${n(q.per, 4)})`, value: q.d, unit: 'in', d: 3,
      ref: A10 + 'Art. 2.5.2.6.2, 3.6.1.3.2', note: 'Vehicular live load only (no pedestrian load) and no owner HL-93 multiplier. Simple-span formulas on the span length (on a continuous unit a simple-span estimate, on the safe side).'
        + (q.pair ? ` The governing lane case ${q.cs} of the two (mountable sidewalk; §cb.dLL.gov).` : '') }, q.g * q.per, 'cam.dLL');
    if (q.pair) {
      // DPAIR (2026-12-10, §4): the two lane cases, each against its own limit
      const why = ['Case 1: the roadway the live load uses, the mountable sidewalk counted as roadway (trucks may be on it), no pedestrians: the vehicular limit',
        'Case 2: curb to curb (the mountable sidewalk\'s curb face bounds the roadway), pedestrians on the sidewalk: the limit with pedestrians'];
      q.pair.forEach((p, j) => { const t = `p${p.c}`, P = `lldef.pair.${j}.`;
        add({ id: `dLL.${t}.g`, label: `Case ${p.c}: deflection distribution factor`, sym: `g_{\\Delta,${p.c}}`, eq: '\\frac{m\\,N_{L}}{N_{b}}', sub: `\\frac{${n(p.m, 2)}(${p.NL})}{${q.Nb}}`, value: p.g, unit: 'lanes', d: 4,
          ref: A10 + 'Art. 2.5.2.6.2, 3.6.1.1.1, 3.6.1.1.2', note: `${why[j]}. w = ${n(p.w, 2)} ft, N_L = ${p.NL}, m = ${n(p.m, 2)}.` }, p.m * p.NL / q.Nb, P + 'g');
        add({ id: `dLL.${t}.d`, label: `Case ${p.c}: live-load deflection per girder`, sym: `\\Delta_{${p.c}}`, eq: `g_{\\Delta,${p.c}}\\max(\\Delta_{(a)},\\ \\Delta_{(b)})`, sub: `${n(p.g, 4)}(${n(q.per, 4)})`, value: p.d, unit: 'in', d: 3 }, p.g * q.per, P + 'd');
        add({ id: `dLL.${t}.lim`, label: `Case ${p.c}: limit`, sym: `\\Delta_{lim,${p.c}}`, eq: `\\frac{L}{${p.rq}}`, sub: `\\frac{${n(L, 0)}}{${p.rq}}`, value: p.lim, unit: 'in', d: 3, note: p.limT + '.' }, L / p.rq, P + 'lim');
        add({ id: `dLL.${t}.dc`, label: `Case ${p.c}: ratio`, sym: `D/C_{${p.c}}`, eq: `\\frac{\\Delta_{${p.c}}}{\\Delta_{lim,${p.c}}}`, sub: `\\frac{${n(p.d, 3)}}{${n(p.lim, 3)}}`, value: p.dc, unit: '', d: 3, ok: p.ok }, p.d / p.lim, P + 'dc');
      });
      const [p1, p2] = q.pair;
      add({ id: 'dLL.gov', label: `Governing lane case (case ${q.cs})`, sym: 'D/C', eq: '\\max(D/C_{1},\\ D/C_{2})', sub: `\\max(${n(p1.dc, 3)},\\ ${n(p2.dc, 3)})`, value: Math.max(p1.dc, p2.dc), unit: '', d: 3, ok: p1.ok && p2.ok,
        ref: 'RIDOT BDM 2.4.2.6, 3.4.1.1.1; MassDOT 3.5.6.1; ' + A10 + 'Art. 2.5.2.6.2, 3.6.1.6',
        note: pairWhy(q) }, Math.max(p1.dc, p2.dc), 'lldef.pairMax');
    }
    return true;
  }
  /* pairWhy(q): the rule of the two lane cases (DPAIR), for the steps and the tab */
  function pairWhy(q) {
    return 'With a mountable sidewalk, trucks on the sidewalk are not checked at the limit with pedestrians: case 1 (the roadway with the mountable sidewalk, '
      + 'no pedestrians) against the vehicular limit, case 2 (curb to curb, pedestrians on the sidewalk) against the limit with pedestrians; each '
      + 'case is checked against its own limit and the case with the larger D/C governs (a tie: case 1). The same per-lane deflection in both '
      + '(the girders deflect equally). Where both limits are the same, case 1 governs (m N_L does not decrease with N_L).';
  }
  /* note(R): the statement of the method (Camber & deflection tab, Report) */
  function note(R) {
    const q = R && R.lldef; if (!q) return '';
    return `Live-load deflection by AASHTO LRFD 10th Ed. Art. 2.5.2.6.2 and 3.6.1.3.2: all design lanes loaded and all girders deflecting equally, g_Δ = m N_L / N_b = ${q.m.toFixed(2)} × ${q.NL} / ${q.Nb} = ${q.g.toFixed(3)} lanes per girder; the deflection load is the larger of the design truck with IM, or 25 % of it with the design lane load, on the girder's composite section (simple-span formulas). The pedestrian load and the owner HL-93 multiplier are not included; the limit is stated below.`;
  }
  W.PSBLLDef = { apply, steps, note, forInputs, gOf, lanesOf, search, pt, laneAt, limitOf, limitText, pairWhy };
})();
