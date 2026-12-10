/* apps/ps-bridge/engine/pcine.js — PCINE-SDB-2 (2026-12-10): the PCI Northeast solid deck beams (engine/sections.js PCINE SDB…) as a
   bridge: the closure-joint concrete as dead load, the live-load distribution of PCI sheet DB 06 and the distribution reinforcement of the
   closure joints (AASHTO LRFD 10th Ed. Art. 5.12.2.1) (window.PSBPcine). Classic script, no DOM. Created 2026-12-10.

   Engineer, 2026-12-10: "We need to make sure that we add the closure pours as dead load and should have a calculation for the
   distribution bars in there too. Lets make sure the distribution factors are calculated based on guidance from pci."
   Source: PCI Northeast "Northeast Deck Beam Guide Details", PCINER-25-DB, 1st Ed., issue date 12/15/2025: sheets DB 01 (general notes),
   DB 02 (typical cross-sections), DB 06 (live-load distribution), DB 08 (reinforcing, design note 2), DB 09 (closure joints) and the FAQ.

   AN ENGINE CHANGE MADE APP-SIDE (CLAUDE.md §4), as engine/lldf-fg.js (PS-35): the moved engine (engine/pbd-*.js) is NOT edited.

   1. Closure-joint dead load (DC1, on the bare beams; added to the engine's w_NC by engine/design.js one(), as the Cross-section tab's DC1
      line loads are). Each joint between two beams, DB 09 "Solid deck beam and box deck beam closure joint connections" (section):
        J   = 12 S − b                      the joint width at the top (in): S the girder spacing of the bay (ft), b the beam width (in)
                                            (the neighbouring beam taken as the same width: DB 02, "the width of the joint will affect the
                                            beam spacing")
        A_j = J h + 2 t_k (h − a_t − a_b − t_k)   the joint's area (in²): the full depth h of the beams plus the two shear-key recesses, each
                                            t_k = ¾ in deep from a_t = 3⅛ in below the top to a_b = 3¾ in above the bottom, with ¾ in × ¾ in
                                            chamfers at the recess corners (the trapezoid's mean height h − a_t − a_b − t_k); the beams' other
                                            ¾ in chamfers are ignored (< 1 in² a joint)
        w_cj = (A_j,left + A_j,right) / 2 / 144 × w_cj,c   (klf) each beam carries half of each joint beside it: an interior beam one joint,
                                            a fascia beam half of one (tributary, as the deck slab DC1 of the engine)
        w_cj,c: the joint concrete's unit weight for loads: conventional concrete (hooked bars) blank = the deck concrete w_c,d,DL (Materials
                tab); UHPC (straight bars) blank = 0.155 kcf; or entered (base.loads.pcjWc)
      DB 09 recommends a conventional (4 ksi, #5 hooked bars) joint 13½ in to 18 in wide and a UHPC joint 7 in to 12 in (#5 straight bars);
      a joint outside these is flagged (warning), the weight computed all the same.
   2. Live-load distribution, DB 06 "Live load distribution for solid deck beams and box deck beams" (shared/lldf.js stripE / sdbDF, the
      LL & DL Distribution app's type sdb, the same expressions): the equivalent strip of Art. 4.6.2.3 (cross-section a),
        E_1 = 10 + 5 √(L_1 W_1) (one lane, W_1 = min(W, 30 ft)), E_2 = min(84 + 1.44 √(L_1 W_1), 12 W / N_L) (two or more, W_1 = min(W, 60));
        L_1 = min(L, 60 ft), W = the deck's edge-to-edge width (o_L + ΣS + o_R, Cross-section tab), N_L the engine's design lanes;
        interior beam  g = 12 S / E, S = the larger of the beam's two spacings to the abutting beams (DB 06, mixed widths)
        fascia beam    g = 12 X / E, X = d_e + S_1 / 2 ≥ 0 (d_e: the fascia beam's centerline to the traffic face, the engine's d_e; S_1 / 2:
                       to the centerline of the first joint; DB 06: the strip at the inside face of the barrier or curb, the fascia beam's
                       tributary width plus half the joint)
        g = max(12 w / E_1, 12 w / E_2) (w = S or X; the multiple presence is in E, C4.6.2.3); DF_M = DF_V = g (DB 06: "for both moment and
        shear design"); no skew factor (DB 06 gives none; the optional Eq. 4.6.2.3-3 is not taken: conservative); fatigue: the engine's
        one-lane factor g_1 (÷ 1.2 by the engine). The exterior rigid-section check, the lever rule, NL1 and the RIDOT two cases do not
        apply (their modules skip df.pci, as they skip df.fg).
      Before (PCINE-SDB, #1986): the AASHTO type (g) equations (adjacent boxes, J of the solid rectangle; engine/lldf-fg.js).
   3. Distribution reinforcement of the closure joints, DB 08 design note 2 and DB 09 closure joint note 8: the hooked (or straight) bars
      across the joints are designed as the distribution reinforcement of AASHTO Art. 5.12.2.1 for cast-in-place solid slab superstructures,
      a percentage of the main reinforcement; DB 09 note 8 cites Eq. 5.12.2.1-2 (prestressed main reinforcement, 9th Ed.), the FAQ the
      10th Ed. Art. 5.12.2.1; the bars at 6 in on centers (DB 09 note 1); #5 at 6 in "should suffice" in most cases:
        pct    = min(100 (f_pe / 60) / √L, 50)  (%)      f_pe the effective prestress after all losses (ksi, the engine's f_pe, losses only),
                                                         L the span (ft)
        A_main = A_ps / (b / 12)               (in²/ft)  the beam's strands at midspan per foot of beam width (the provided strands: not
                                                         less than those required, so conservative); mild main bars not counted
        A_req  = (pct / 100) A_main            (in²/ft of span)
        A_prov = A_b (12 / s)                  (in²/ft)  bar #n at s (blank: #5 at 6 in), f_y 60 ksi (the equation's basis)
        A_prov ≥ A_req.
   forInputs(P, g, o) (engine/design.js one()): inputs.pcine of the girder line, or null (not a PCI Northeast beam, or no bridge geometry).
   on(inp), df(inp, g, cp, df0) (engine/lldf-fg.js run's wrapper), bars(inp, R), warnText(inp, R), steps(add, inp, R, h) (ld.pc.*: the joint
   load and the bars), dfSteps(add, inp, R, h) (ld.pc.df.*: the distribution factors), notes(inp) (the assumptions, for the UI and the
   Report). */
(function () {
  'use strict';
  const KEY = { top: 3.125, bot: 3.75, t: 0.75 };   // DB 09 / DB 01: the shear-key recess (in)
  const JOINT = { conv: { min: 13.5, max: 18, name: 'conventional concrete (4 ksi), hooked bars' }, uhpc: { min: 7, max: 12, name: 'UHPC, straight bars' } };
  const UHPC_WC = 0.155, BAR_A = { 3: 0.11, 4: 0.20, 5: 0.31, 6: 0.44, 7: 0.60, 8: 0.79, 9: 1.00 };
  const DOC = 'PCI Northeast PCINER-25-DB (12/15/2025)', A10 = 'AASHTO LRFD 10th Ed. ';
  const isNum = v => typeof v === 'number' && isFinite(v);
  const opt = v => (v === '' || v == null || !isFinite(+v) ? null : +v);
  const W_ = () => (typeof window !== 'undefined' ? window : globalThis);
  const SC = () => W_().PSBSections;
  function entry(name) { const S = SC(); return S && S.isPcine && S.isPcine(name) ? S.MD[name] : null; }
  /* joint(S, b, h): one closure joint of a bay of spacing S (ft) between beams of width b (in), depth h (in) */
  function joint(S, b, h) { const J = 12 * S - b, hk = h - KEY.top - KEY.bot - KEY.t; return { S, J, hk, A: J * h + 2 * KEY.t * hk }; }
  /* forInputs(P, g, o): inputs.pcine of girder line g of project P (o = the line's engine inputs, built by engine/design.js one()) */
  function forInputs(P, g, o) {
    const e = o && entry(o.girder); if (!e) return null;
    const x = P && P.xs; if (!x) return null;
    const nb = +x.nb, B = (x.bays || []).map(Number);
    if (!(nb >= 2) || B.length !== nb - 1 || !B.every(v => v > 0) || !(g >= 1 && g <= nb)) return null;
    const ld = o.loads || {}, m = o.mat || {}, b = +e.w, h = +e.h, kind = ld.pcjUhpc === true ? 'uhpc' : 'conv';
    const wcE = opt(ld.pcjWc), wcD = +m.wcdLoad || +m.wcd, wc = wcE != null && wcE > 0 ? wcE : kind === 'uhpc' ? UHPC_WC : wcD;
    const jl = g > 1 ? joint(B[g - 2], b, h) : null, jr = g < nb ? joint(B[g - 1], b, h) : null;
    const w = ((jl ? jl.A : 0) + (jr ? jr.A : 0)) / 2 / 144 * wc;
    const ext = g === 1 || g === nb, S1 = g === 1 ? B[0] : B[B.length - 1];
    const Sa = g > 1 ? B[g - 2] : null, Sb = g < nb ? B[g - 1] : null, S = ext ? S1 : Math.max(Sa, Sb);
    const W = (+x.ohL || 0) + B.reduce((a, v) => a + v, 0) + (+x.ohR || 0);
    const barE = opt(ld.pcjBar), sE = opt(ld.pcjS), bar = barE != null && BAR_A[Math.round(barE)] ? Math.round(barE) : 5, s = sE != null && sE > 0 ? sE : 6;
    return { name: o.girder, beam: e.src.beam, g, nb, ext, side: g === 1 ? 'L' : g === nb ? 'R' : null, b, h, kind, wc, wcSrc: wcE != null && wcE > 0 ? 'entered' : kind === 'uhpc' ? 'uhpc' : 'deck',
      jl, jr, w, S, Sa, Sb, S1, W, ohL: +x.ohL || 0, ohR: +x.ohR || 0, bays: B, bar, Ab: BAR_A[bar], s };
  }
  /* on(inp): the engine inputs are a PCI Northeast beam of a bridge (inputs.pcine set by engine/design.js) */
  const on = inp => !!(inp && inp.pcine && entry(inp.girder));
  /* df(inp, g, cp, df0): the DB 06 factors in the engine's distFactors record (df0: the type (f) / (g) factors these beams had before, kept in df.pci.engine for comparison) */
  function df(inp, g, cp, df0) {
    const pc = inp.pcine, ld = inp.loads || {}, L = +inp.L, NL = Math.max(1, Math.round(+ld.NL || 1));
    const SL = W_().SharedLLDF, E = SL.stripE(L, { Wdeck: pc.W, NL });
    const ext = ld.pos === 'exterior', de = +ld.de || 0, X0 = de + pc.S1 / 2, X = Math.max(0, X0), w = ext ? X : pc.S;
    const g1 = 12 * w / E.Es, g2 = 12 * w / E.Em, gg = Math.max(g1, g2), th = Math.abs(+ld.skew || 0);
    const p = { E, NL, L, W: pc.W, ext, de, X0, X, S: pc.S, Sa: pc.Sa, Sb: pc.Sb, S1: pc.S1, w, g1, g2, g: gg, th,
      engine: df0 ? { dfm: df0.dfm, dfv: df0.dfv } : null };
    return { pci: p, m1: g1, m2: g2, v1: g1, v2: g2, skM: 1, skV: 1, th, ext, lever: 0, eM: 0, eV: 0, rigid: 0, rigidNL: 0, rigid1: ext ? g1 : 0,
      dfmRaw: gg, dfvRaw: gg, dfm: gg, dfv: gg };
  }
  /* bars(inp, R): the distribution reinforcement check (needs the engine's f_pe and the midspan strands) */
  function bars(inp, R) {
    const pc = inp && inp.pcine; if (!pc || !R || R.error || !R.ss || !isNum(+R.fpe)) return null;
    const L = +inp.L, fpe = +R.fpe, Aps = +R.ss.at(L / 2).Aps, raw = 100 * (fpe / 60) / Math.sqrt(L), pct = Math.min(raw, 50);
    const Am = Aps / (pc.b / 12), Areq = pct / 100 * Am, Aprov = pc.Ab * 12 / pc.s;
    return { L, fpe, Aps, raw, pct, capped: raw > 50, b: pc.b, Am, Areq, Aprov, bar: pc.bar, Ab: pc.Ab, s: pc.s, ok: Aprov >= Areq - 1e-12, ratio: Areq / Aprov };
  }
  /* warns(inp, R): the PCI checks outside the guide (each a string) */
  function warns(inp, R) {
    const pc = inp && inp.pcine; if (!pc) return [];
    const out = [], J = JOINT[pc.kind], f = (v, d) => (+v).toFixed(d);
    [pc.jl, pc.jr].filter(Boolean).forEach(j => { if (j.J < J.min - 1e-9 || j.J > J.max + 1e-9) out.push(`PCI Northeast closure joint ${f(j.J, 2)} in wide (spacing ${f(j.S, 3)} ft − beam ${f(pc.b, 2)} in) is outside the ${f(J.min, 1)}–${f(J.max, 1)} in DB 09 gives for ${J.name}; its dead load is computed all the same (Loads & LLDF tab §ld.pc).`); });
    if (R && R.df && R.df.pci) { const p = R.df.pci;
      if (p.ext && p.X0 <= 1e-9) out.push(`PCI Northeast fascia beam: the traffic face is at or beyond the centerline of the first closure joint (X = d_e + S_1/2 = ${f(p.X0, 3)} ft): its live-load distribution factor is 0 (DB 06). Check d_e and the barriers.`);
      const lo = (inp.loads || {}).dfAuto !== false ? fasciaLow(p) : null; if (lo) out.push(`Review: PCI Northeast fascia beam: the PCI sheet DB 06 factor g = ${f(p.g, 4)} (moment and shear) is below the AASHTO type (g) factors DF_M ${f(lo.m, 4)} / DF_V ${f(lo.v, 4)} (${lo.pm} % / ${lo.pv} % lower). DB 06 is used as the guide gives it; the strip method of Art. 4.6.2.3 was made for slab moment (5.12.2.1 deems such slabs satisfactory for shear), so confirm the fascia factors, shear above all (Loads & LLDF tab §ld.pc.df.g; other factors: Distribution factors Entered on the Loads tab).`);
      if (p.th > 45 + 1e-9) out.push(`Skew ${f(p.th, 1)}° exceeds the 45° PCI Northeast recommends for deck beams (PCINER-25-DB FAQ); the DB 06 factors take no skew factor.`); }
    const q = bars(inp, R); if (q && !q.ok) out.push(`PCI Northeast closure joints: distribution reinforcement #${q.bar} at ${f(q.s, 1)} in (A = ${f(q.Aprov, 3)} in²/ft) is less than ${f(q.pct, 1)} % of the main reinforcement, ${f(q.Areq, 3)} in²/ft (AASHTO 5.12.2.1; Loads & LLDF tab §ld.pc.Areq).`);
    if (q && Math.abs(q.s - 6) > 1e-9) out.push(`PCI Northeast closure joints: the bars are at ${f(q.s, 1)} in; DB 09 note 1 places them at 6 in on centers (offset 3 in beam to beam).`);
    if (q && q.bar > 5) out.push(`PCI Northeast closure joints: #${q.bar} bars; the DB 09 joint widths are for #5 bars: larger bars need wider joints (note 8).`);
    return out;
  }
  /* fasciaLow(p): a fascia beam whose DB 06 factor is below the type (g) factors it had before (df.pci.engine): { m, v, pm, pv } or null */
  function fasciaLow(p) {
    const e = p && p.ext && p.engine; if (!e || !(p.g < Math.max(+e.dfm, +e.dfv) - 1e-9)) return null;
    const pc = v => Math.max(0, Math.round((1 - p.g / v) * 100));
    return { m: +e.dfm, v: +e.dfv, pm: pc(+e.dfm), pv: pc(+e.dfv) };
  }
  /* run(R, inp): after the engine (engine/lldf-fg.js run): R.pcine = { joint load, df, bars } and the warnings */
  function after(inp, R) {
    if (!on(inp) || !R || R.error) return R;
    R.pcine = { pc: inp.pcine, df: R.df && R.df.pci ? R.df.pci : null, bars: bars(inp, R) };
    if (Array.isArray(R.warns)) warns(inp, R).forEach(t => R.warns.push(t));
    return R;
  }
  /* steps(add, inp, R, h): the closure-joint dead load and the distribution reinforcement, ids ld.pc.* */
  function steps(add, inp, R, h) {
    const pc = inp.pcine; if (!pc) return; const n = h.n, J = JOINT[pc.kind];
    const R9 = `${DOC} sheet DB 09`, ref3 = A10 + 'Art. 3.5.1';
    const jStep = (j, s) => {
      add({ id: `pc.J${s}`, label: `Closure joint ${s === 'L' ? 'on the left' : 'on the right'} of the beam: width at the top`, sym: `J_{${s}}`, eq: '12\\,S - b', sub: `12(${n(j.S, 3)}) - ${n(pc.b, 2)}`, value: j.J, unit: 'in', d: 2, ref: R9,
        note: `The neighbouring beam taken as the same width (${n(pc.b, 2)} in). DB 09 recommends ${n(J.min, 1)} to ${n(J.max, 1)} in for ${J.name}.` }, 12 * j.S - pc.b);
      add({ id: `pc.A${s}`, label: `Closure joint ${s === 'L' ? 'left' : 'right'}: area (full depth plus the two shear-key recesses)`, sym: `A_{j,${s}}`, eq: 'J\\,h + 2\\,t_{k}(h - a_{t} - a_{b} - t_{k})',
        sub: `${n(j.J, 2)}(${n(pc.h, 2)}) + 2(${n(KEY.t, 2)})(${n(pc.h, 2)} - ${n(KEY.top, 3)} - ${n(KEY.bot, 2)} - ${n(KEY.t, 2)})`, value: j.A, unit: 'in^{2}', d: 1, ref: R9,
        note: 'DB 09 section: the recess t_k = ¾ in deep from a_t = 3⅛ in below the top to a_b = 3¾ in above the bottom, with ¾ in chamfers at its corners; the beams\' other ¾ in chamfers ignored (< 1 in² a joint).' }, j.J * pc.h + 2 * KEY.t * (pc.h - KEY.top - KEY.bot - KEY.t));
    };
    if (pc.jl) jStep(pc.jl, 'L'); if (pc.jr) jStep(pc.jr, 'R');
    add({ id: 'pc.wc', label: 'Closure joint concrete unit weight for loads', sym: 'w_{c,j}', value: pc.wc, unit: 'kcf', d: 3, ref: ref3,
      note: pc.wcSrc === 'entered' ? 'Entered (Loads tab, PCI Northeast closure joints).' : pc.wcSrc === 'uhpc' ? 'UHPC: 0.155 kcf (blank on the Loads tab; enter the product\'s unit weight).' : 'Conventional concrete: the deck concrete w_c,d,DL (Materials tab; blank on the Loads tab).' });
    const both = pc.jl && pc.jr, A1 = pc.jl ? pc.jl.A : 0, A2 = pc.jr ? pc.jr.A : 0;
    add({ id: 'pc.w', label: 'DC1: closure joint concrete carried by this beam (half of each joint beside it)', sym: 'w_{cj}', eq: both ? '\\frac{A_{j,L} + A_{j,R}}{2(144)}\\,w_{c,j}' : `\\frac{A_{j,${pc.jl ? 'L' : 'R'}}}{2(144)}\\,w_{c,j}`,
      sub: both ? `\\frac{${n(A1, 1)} + ${n(A2, 1)}}{2(144)}(${n(pc.wc, 3)})` : `\\frac{${n(A1 + A2, 1)}}{2(144)}(${n(pc.wc, 3)})`, value: pc.w, unit: 'klf', d: 4, ref: `${ref3}; ${DOC} FAQ (design question 2)`,
      note: 'On the bare beams (DC1): added to w_NC (§ld.wDC1). The FAQ: designers input the dead loads of deck beams; the joints are cast after erection, so the beams carry them alone.' }, (A1 + A2) / 2 / 144 * pc.wc);
    const q = R.pcine && R.pcine.bars; if (!q) return;
    const R5 = A10 + 'Art. 5.12.2.1', R8 = `${DOC} sheets DB 08 (design note 2), DB 09 (notes 1, 8)`;
    add({ id: 'pc.pct', label: 'Distribution reinforcement across the closure joints: percentage of the main (prestressed) reinforcement', sym: '\\%', eq: '\\frac{100\\,(f_{pe}/60)}{\\sqrt{L}} \\le 50',
      sub: `\\min\\left(\\frac{100(${n(q.fpe, 2)}/60)}{\\sqrt{${n(q.L, 2)}}},\\ 50\\right)`, value: q.pct, unit: '\\%', d: 2, ref: `${R5} (Eq. 5.12.2.1-2, prestressed main reinforcement); ${R8}`,
      note: `f_pe = the effective prestress after all losses (losses only, §ls); L = the span. DB 08 / DB 09: the bars across the joints are the distribution reinforcement of 5.12.2.1 for cast-in-place solid slab superstructures (a percentage of the main reinforcement).${q.capped ? ` ${n(q.raw, 2)} % > 50 %: 50 %.` : ''}` }, Math.min(100 * (q.fpe / 60) / Math.sqrt(q.L), 50));
    add({ id: 'pc.Am', label: 'Main reinforcement per foot of beam width (the strands at midspan)', sym: 'A_{main}', eq: '\\frac{A_{ps}}{b/12}', sub: `\\frac{${n(q.Aps, 3)}}{${n(q.b, 2)}/12}`, value: q.Am, unit: 'in^{2}/ft', d: 3,
      note: 'The strands provided (not less than those required for positive moment: conservative); mild main bars not counted.' }, q.Aps / (q.b / 12));
    add({ id: 'pc.Areq', label: 'Distribution reinforcement required', sym: 'A_{s,req}', eq: '\\frac{\\%}{100}\\,A_{main}', sub: `\\frac{${n(q.pct, 2)}}{100}(${n(q.Am, 3)})`, value: q.Areq, unit: 'in^{2}/ft', d: 3, ref: R5 }, q.pct / 100 * q.Am);
    add({ id: 'pc.Aprov', label: `Distribution reinforcement provided: #${q.bar} at ${n(q.s, 1)} in`, sym: 'A_{s,prov}', eq: 'A_{b}\\frac{12}{s}', sub: `${n(q.Ab, 2)}\\frac{12}{${n(q.s, 1)}}`, value: q.Aprov, unit: 'in^{2}/ft', d: 3, ref: R8,
      note: `f_y = 60 ksi (the equation's basis). DB 09 note 1: the bars along the whole span at 6 in, offset 3 in from beam to beam; note 8: "#5 bars @ 6 in will work in most situations"; the joint widths of DB 09 are for #5 bars. The splice (lap L1 or L2 of DB 09) is the ABC Guide Specification's (not checked here).` }, q.Ab * 12 / q.s);
    add({ id: 'pc.ratio', label: `Distribution reinforcement: ${q.ok ? 'OK' : 'NOT OK'} (required / provided)`, sym: '\\frac{A_{s,req}}{A_{s,prov}}', eq: '\\le 1.0', sub: `\\frac{${n(q.Areq, 3)}}{${n(q.Aprov, 3)}}`, value: q.ratio, unit: '', d: 3, ref: R5 }, q.Areq / q.Aprov);
  }
  /* dfSteps(add, inp, R, h): the DB 06 distribution factors, ids ld.pc.df.* (the engine's ld.dfm / ld.dfv follow in worked.js) */
  function dfSteps(add, inp, R, h) {
    const p = R.df.pci, n = h.n, E = p.E, R6 = `${DOC} sheet DB 06`, rs = `${A10}Eq. 4.6.2.3-1; ${R6}`;
    add({ id: 'pc.df.W', label: 'Deck width, edge to edge', sym: 'W', eq: 'o_{L} + \\sum S + o_{R}', sub: `${n(inp.pcine.ohL, 3)} + ${n(inp.pcine.bays.reduce((a, v) => a + v, 0), 3)} + ${n(inp.pcine.ohR, 3)}`, value: p.W, unit: 'ft', d: 3, note: 'Cross-section tab.' }, p.W);
    add({ id: 'pc.df.E1', label: 'Equivalent strip width, one lane loaded (L_1 = min(L, 60 ft), W_1 = min(W, 30 ft))', sym: 'E_{1}', eq: '10 + 5\\sqrt{L_{1}W_{1}}', sub: `10 + 5\\sqrt{${n(E.L1, 2)}(${n(E.W1s, 2)})}`, value: E.Es, unit: 'in', d: 1, ref: rs,
      note: 'DB 06: deck beams connected by reinforced closure joints emulate a slab-type bridge: the equivalent strip of Art. 4.6.2.3 (cross-section a).' }, 10 + 5 * Math.sqrt(E.L1 * E.W1s));
    add({ id: 'pc.df.E2', label: 'Equivalent strip width, two or more lanes loaded (W_1 = min(W, 60 ft))', sym: 'E_{2}', eq: '\\min\\left(84 + 1.44\\sqrt{L_{1}W_{1}},\\ \\frac{12W}{N_{L}}\\right)', sub: `\\min\\left(84 + 1.44\\sqrt{${n(E.L1, 2)}(${n(E.W1m, 2)})},\\ \\frac{12(${n(p.W, 3)})}{${p.NL}}\\right)`, value: E.Em, unit: 'in', d: 1, ref: `${A10}Eq. 4.6.2.3-2; ${R6}`,
      note: `N_L = ${p.NL}, the design lanes (Loads & LLDF inputs).` }, Math.min(84 + 1.44 * Math.sqrt(E.L1 * E.W1m), 12 * p.W / p.NL));
    const sym = p.ext ? 'X' : 'S';
    if (p.ext) add({ id: 'pc.df.X', label: 'Fascia beam: width of the strip it carries, from the traffic face to the centerline of the first joint', sym: 'X', eq: '\\max\\left(d_{e} + \\frac{S_{1}}{2},\\ 0\\right)', sub: `\\max\\left(${h.par(p.de, 3)} + \\frac{${n(p.S1, 3)}}{2},\\ 0\\right)`, value: p.X, unit: 'ft', d: 3, ref: R6,
      note: 'DB 06: fascia LLDF = X / E, X the tributary width of the strip supported by the fascia beam plus half the joint to the first interior beam, the strip at the inside face of the barrier or curb (d_e: the beam\'s centerline to the traffic face; S_1/2: to the joint\'s centerline, beams of equal width).' }, Math.max(p.de + p.S1 / 2, 0));
    else add({ id: 'pc.df.S', label: 'Interior beam: spacing used, the larger of the two spacings to the abutting beams', sym: 'S', eq: '\\max(S_{a},\\ S_{b})', sub: `\\max(${n(p.Sa, 3)},\\ ${n(p.Sb, 3)})`, value: p.S, unit: 'ft', d: 3, ref: R6,
      note: 'DB 06: interior LLDF = (beam spacing) / E; with mixed beam or joint widths, the larger of the beam\'s two center-to-center spacings.' }, Math.max(p.Sa, p.Sb));
    add({ id: 'pc.df.g1', label: 'One lane loaded', sym: 'g_{1}', eq: `\\frac{12\\,${sym}}{E_{1}}`, sub: `\\frac{12(${n(p.w, 3)})}{${n(E.Es, 2)}}`, value: p.g1, unit: '', d: 4, ref: R6 }, 12 * p.w / E.Es);
    add({ id: 'pc.df.g2', label: 'Two or more lanes loaded', sym: 'g_{2}', eq: `\\frac{12\\,${sym}}{E_{2}}`, sub: `\\frac{12(${n(p.w, 3)})}{${n(E.Em, 2)}}`, value: p.g2, unit: '', d: 4, ref: R6 }, 12 * p.w / E.Em);
    add({ id: 'pc.df.g', label: 'Distribution factor, moment and shear', sym: 'g', eq: '\\max(g_{1},\\ g_{2})', sub: `\\max(${n(p.g1, 4)},\\ ${n(p.g2, 4)})`, value: p.g, unit: '', d: 4, ref: R6,
      note: 'DB 06: these LLDFs for both moment and shear design. The multiple presence factor is in E (C4.6.2.3). No skew factor (DB 06 gives none; the optional Eq. 4.6.2.3-3 is not taken: conservative). Fatigue: the engine\'s one-lane factor g_1 (÷ 1.2).' }, Math.max(p.g1, p.g2));
  }
  /* notes(): the assumptions of this file, for the Loads & LLDF tab and the Report (CLAUDE.md §6): [[lead, text]] */
  function notes() {
    return [['Closure joints (DC1):', 'each beam carries half of each closure joint beside it, on the bare beams (added to w_NC). Joint width J = 12 S − b (the neighbouring beam taken as the same width); its area J h plus the two ¾ in shear-key recesses of PCI sheet DB 09 (from 3⅛ in below the top to 3¾ in above the bottom, ¾ in chamfers at their corners); the beams\' other chamfers ignored. Unit weight: conventional concrete, the deck concrete w_c,d,DL; UHPC 0.155 kcf; or entered. A joint outside DB 09\'s 13½–18 in (conventional) or 7–12 in (UHPC) is flagged.'],
      ['Live-load distribution (PCI sheet DB 06):', 'the equivalent strip of AASHTO Art. 4.6.2.3 per beam: interior g = 12 S / E with S the larger of the two adjacent spacings; fascia g = 12 X / E with X = d_e + S_1/2 (traffic face to the centerline of the first joint); g = the larger of the one-lane and the two-or-more-lane strips; the same factor for moment and shear; no skew factor; W = the deck\'s edge-to-edge width. It replaces the AASHTO type (g) equations used for these beams before. The rigid-section, lever-rule and one-lane-roadway adjustments are not applied. A fascia beam whose DB 06 factor is below the AASHTO type (g) factors is flagged for review (design warnings and the Loads & LLDF tab); entered distribution factors (Loads tab) replace DB 06.'],
      ['Distribution reinforcement (AASHTO 5.12.2.1; DB 08, DB 09):', 'the bars across the closure joints are the distribution reinforcement of a cast-in-place solid slab: 100 (f_pe/60)/√L ≤ 50 % of the main reinforcement (the strands at midspan per foot of beam width; mild bars not counted), f_y 60 ksi; bars at 6 in on centers (#5 by default). The joint splice (ABC Guide Specification) is not checked.']];
  }
  window.PSBPcine = { KEY, JOINT, UHPC_WC, BAR_A, fasciaLow, joint, forInputs, on, df, bars, warns, after, steps, dfSteps, notes };
})();
