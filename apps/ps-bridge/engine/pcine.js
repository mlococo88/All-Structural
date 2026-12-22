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
        J   = 12 S − b/2 − b_n/2            the joint width at the top (in): S the girder spacing of the bay (ft), b this beam's width, b_n
                                            the neighbouring line's own beam width (in) (PCINE-FD, engineer 2026-12-10: varying widths; DB 02,
                                            "the width of the joint will affect the beam spacing"; a neighbour that is not a deck / box beam of
                                            the library: b_n = b)
        A_j = J h + 2 t_k (h − a_t − a_b − t_k)   the joint's area (in²): h the depth of the shallower of the two beams, plus the two shear-key recesses, each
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
        fascia beam    g = 12 X / E, X = d_e + c_1 ≥ 0 (c_1 below) (d_e: the fascia beam's centerline to the traffic face, the engine's d_e; S_1 / 2:
                       to the centerline of the first joint; DB 06: the strip at the inside face of the barrier or curb, the fascia beam's
                       tributary width plus half the joint)
        g = max(12 w / E_1, 12 w / E_2) (w = S or X; the multiple presence is in E, C4.6.2.3); DF_M = DF_V = g (DB 06: "for both moment and
        shear design"); no skew factor by default (DB 06 gives none); PCINE-FD: the Loads tab option base.loads.pcjSkew applies the slab
        bridge's Eq. 4.6.2.3-3, r = 1.05 − 0.25 tan θ ≤ 1.00, to the moment and the fatigue moment (not the shear); fatigue: the engine's
        one-lane factor g_1 (× r) (÷ 1.2 by the engine). Fascia X = d_e + c_1, c_1 = (b/2 + J/2)/12 the first joint's centerline (= S_1/2
        for a neighbour of the same width). The exterior rigid-section check, the lever rule, NL1 and the RIDOT two cases do not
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
   PCINE-BOX (2026-12-22): the box deck beams (BDB, sheet DB 04) take all of the above as the solid ones (DB 06 is "for solid deck beams and box
   deck beams"; DB 09 draws the same joint for both). The spread box deck beams (SBDB, sheet DB 05), pc.fam 'spread':
     closure joint (DB 09 "Spread box beam connections"): as deep as the 8½ in flange, between the faces recessed ¾ in over it,
        J = 12 S − (b/2 − ¾) − (b_n/2 − ¾),  A_j = 8.5 J (shared/pcine-deckbeams.js jointSpread); conventional 13½ in or more, UHPC 7 to 12 in
     live load: AASHTO type (b) / (c), spread box beams (engine/lldf-shared.js adjustBC; the guide's FAQ), not DB 06: strip(inp) is false
     bars: no 5.12.2.1 check (bars() null): the closure concrete spans between the beams as a cast-in-place deck, whose transverse
        reinforcement is a deck design (the guide's FAQ), not done by this app for these beams; the lap check of the joint width applies.
   forInputs(P, g, o) (engine/design.js one()): inputs.pcine of the girder line, or null (not a PCI Northeast beam, or no bridge geometry).
   on(inp), df(inp, g, cp, df0) (engine/lldf-fg.js run's wrapper), bars(inp, R), warnText(inp, R), steps(add, inp, R, h) (ld.pc.*: the joint
   load and the bars), dfSteps(add, inp, R, h) (ld.pc.df.*: the distribution factors), notes(inp) (the assumptions, for the UI and the
   Report). */
(function () {
  'use strict';
  // PCINE-SH (2026-12-10): the shear-key recess KEY (DB 09 / DB 01), the joint widths JOINT (DB 09), UHPC_WC and joint() moved to
  // shared/pcine-deckbeams.js (window.SharedPcine, the same values and expressions), shared with lldf.html.
  const SP = window.SharedPcine, KEY = SP.KEY, JOINT = SP.JOINT, UHPC_WC = SP.UHPC_WC;
  // PCINE-FD (engineer 2026-12-10, the joint splice "should be checked"): DB 09: W_min = L + T + 1.5 in, T = 0.5 in (note 7), L = L1 the
  // AASHTO hook development length (5.10.8.2.4) of the hooked bars, or L2 the UHPC splice length of the AASHTO LRFD Guide Specifications for
  // ABC (2018); the sheet's sample designs for #5 bars: L1 = 11½ in (W1 = 13½ in), L2 = 5 in (W2 = 7 in)
  const SPL = { T: 0.5, add: 1.5, conv5: 11.5, uhpc5: 5 };
  const BAR_A = { 3: 0.11, 4: 0.20, 5: 0.31, 6: 0.44, 7: 0.60, 8: 0.79, 9: 1.00 };
  const BAR_D = { 3: 0.375, 4: 0.5, 5: 0.625, 6: 0.75, 7: 0.875, 8: 1.0, 9: 1.128 };   // X-5: bar diameters (in), AASHTO LRFD 10th Ed. Table 5.4.3.1-1 sizes
  const DOC = 'PCI Northeast PCINER-25-DB (12/15/2025)', A10 = 'AASHTO LRFD 10th Ed. ';
  const isNum = v => typeof v === 'number' && isFinite(v);
  const opt = v => (v === '' || v == null || !isFinite(+v) ? null : +v);
  const W_ = () => (typeof window !== 'undefined' ? window : globalThis);
  const SC = () => W_().PSBSections;
  function entry(name) { const S = SC(); return S && S.isPcine && S.isPcine(name) ? S.MD[name] : null; }
  /* joint(S, b, h, bn, hn): one closure joint of a bay of spacing S (ft) between this beam (width b, depth h, in) and its neighbour (bn, hn;
     blank: the same as this beam): J = 12 S − b/2 − b_n/2, h_j = min(h, h_n), c = b/2 + J/2 (PCINE-FD): shared/pcine-deckbeams.js (PCINE-SH) */
  const joint = SP.joint;
  const wOf = e => (e ? +e.w || (e.src && +e.src.w) || 0 : 0), famOf = e => (e && e.src && e.src.fam === 'spread' ? 'spread' : e && e.src && e.src.fam === 'adj' ? 'box' : 'solid');   // PCINE-BOX
  const lim = pc => (pc.fam === 'spread' ? SP.JOINT_SPREAD : JOINT)[pc.kind], limTxt = (J, f) => (J.max == null ? `${f(J.min)} in or more` : `${f(J.min)} to ${f(J.max)} in`);
  /* nbrOf(P, s, g): the beam on line g of span s: { name, b, h } (a deck or box beam of the library with a width), or null */
  function nbrOf(P, s, g) {
    const BR = W_().PSBBridge; if (!BR || !BR.typeAt || !BR.effBase) return null;
    let n = null; try { const k = BR.typeAt(P, s, g); if (k < 0) return null; const b = BR.effBase(P, k); n = b && b.girder; } catch (e) { return null; }
    const G = typeof GIRDERS !== 'undefined' ? GIRDERS[n] : null, e = entry(n) || G;
    return e && wOf(e) > 0 && (e.deck || e.box || entry(n)) ? { name: n, b: wOf(e), h: +e.h } : null;
  }
  /* forInputs(P, g, o): inputs.pcine of girder line g of project P (o = the line's engine inputs, built by engine/design.js one()) */
  function forInputs(P, g, o, s0) {
    const e = o && entry(o.girder); if (!e) return null;
    const x = P && P.xs; if (!x) return null;
    const nb = +x.nb, B = (x.bays || []).map(Number);
    if (!(nb >= 2) || B.length !== nb - 1 || !B.every(v => v > 0) || !(g >= 1 && g <= nb)) return null;
    const ld = o.loads || {}, m = o.mat || {}, b = wOf(e), fam = famOf(e), h = +e.h, kind = ld.pcjUhpc === true ? 'uhpc' : 'conv';
    const wcE = opt(ld.pcjWc), wcD = +m.wcdLoad || +m.wcd, wc = wcE != null && wcE > 0 ? wcE : kind === 'uhpc' ? UHPC_WC : wcD;
    const sp = s0 || ((P.design || {}).s) || 1, nL = g > 1 ? nbrOf(P, sp, g - 1) : null, nR = g < nb ? nbrOf(P, sp, g + 1) : null;   // PCINE-FD: each neighbour's own width
    const jnt = (S, n) => (fam === 'spread' ? SP.jointSpread(S, b, n && n.b) : joint(S, b, h, n && n.b, n && n.h));   // PCINE-BOX
    const jl = g > 1 ? jnt(B[g - 2], nL) : null, jr = g < nb ? jnt(B[g - 1], nR) : null;
    if (jl) jl.nb = nL ? nL.name : null; if (jr) jr.nb = nR ? nR.name : null;
    const w = ((jl ? jl.A : 0) + (jr ? jr.A : 0)) / 2 / 144 * wc;
    const ext = g === 1 || g === nb, S1 = g === 1 ? B[0] : B[B.length - 1], j1 = g === 1 ? jr : g === nb ? jl : null, c1 = j1 ? j1.c / 12 : null;   // c1: the first joint's centerline (ft)
    const Sa = g > 1 ? B[g - 2] : null, Sb = g < nb ? B[g - 1] : null, S = ext ? S1 : Math.max(Sa, Sb);
    const W = (+x.ohL || 0) + B.reduce((a, v) => a + v, 0) + (+x.ohR || 0);
    const barE = opt(ld.pcjBar), sE = opt(ld.pcjS), bar = barE != null && BAR_A[Math.round(barE)] ? Math.round(barE) : 5, s = sE != null && sE > 0 ? sE : 6;
    const LE = opt(ld.pcjL);
    // X-5 (2026-12-13, PCINE-SDB-2): a conventional joint with a bar other than #5 and the lap left blank: L1 = l_dh of the hooked bar by AASHTO LRFD
    // 10th Ed. 5.10.8.2.4a, from shared/aashto-hook.js (Concrete Beam Capacity's code; one copy). f'c = the deck concrete (the joint concrete; its unit
    // weight is the deck's too), f_y = 60 ksi (DB 09 Grade 60 bars), normal weight, uncoated, lambda_rl = 1.0, no excess steel, standard bend.
    // Engineer's hook rule (2026-12-08, as the Retaining Wall, "match AASHTO closest"; applied here 2026-12-13): lambda_rc by Eq. 5.10.8.2.1c-2 at the hook,
    // k_tr = 0: lambda_rc = d_b / c_b within 0.3 to 1.0, c_b = min(cover + d_b/2, s_j/2); s_j = the spacing of the bars developed in the joint = half the
    // bar spacing s (DB 09 note 1: the two beams' bars offset s/2, interleaved); cover = base.loads.pcjCov (clear, blank 2 in, stated). 5.10.8.2.4b:
    // no tie reduction (no ties input); a note when the cover is below 2.5 in. #5 keeps the DB 09 sample (11.5 in) and an entered L wins, as before.
    const SH = W_().SharedAashtoHook, fcJ = +m.fcd > 0 ? Math.min(+m.fcd, 15) : NaN, covE = opt(ld.pcjCov), cov = covE != null && covE >= 0 ? covE : 2, dbJ = BAR_D[bar], sJ = s / 2;
    const cbJ = Math.min(cov + dbJ / 2, sJ / 2), rcRaw = dbJ / cbJ, rc = Math.max(0.3, Math.min(rcRaw, 1.0));
    const hk = !(LE != null && LE > 0) && bar !== 5 && kind === 'conv' && SH && isNum(fcJ) ? Object.assign(SH.ldh({ db: dbJ, Ab: BAR_A[bar], barNum: bar, fc: fcJ, fc4: Math.pow(fcJ, 0.25), fy: 60, excess: 1, lambda: 1, lamRl: 1,
      coated: false, lamRc: rc, lamRcRaw: rcRaw, lamRc0: rc, lamRc0Raw: rcRaw, confined: false, R: '' }), { fc: fcJ, bar, db: dbJ, cov, covSrc: covE != null && covE >= 0 ? 'entered' : 'default', sJ, cb: cbJ }) : null;
    const Ls = LE != null && LE > 0 ? LE : bar === 5 ? (kind === 'uhpc' ? SPL.uhpc5 : SPL.conv5) : hk ? hk.ldh : null, LsSrc = LE != null && LE > 0 ? 'entered' : bar === 5 && Ls != null ? 'pci' : hk ? 'aashto' : null;
    return { name: o.girder, beam: e.src.beam, fam, g, nb, ext, side: g === 1 ? 'L' : g === nb ? 'R' : null, b, h, kind, wc, wcSrc: wcE != null && wcE > 0 ? 'entered' : kind === 'uhpc' ? 'uhpc' : 'deck',
      jl, jr, w, S, Sa, Sb, S1, c1, W, ohL: +x.ohL || 0, ohR: +x.ohR || 0, bays: B, bar, Ab: BAR_A[bar], s, Ls, LsSrc, hk };
  }
  /* on(inp): the engine inputs are a PCI Northeast beam of a bridge (inputs.pcine set by engine/design.js) */
  const on = inp => !!(inp && inp.pcine && entry(inp.girder));
  /* strip(inp): PCI sheet DB 06 gives its factors (the solid and box deck beams; not the spread boxes, PCINE-BOX) */
  const strip = inp => on(inp) && inp.pcine.fam !== 'spread';
  /* df(inp, g, cp, df0): the DB 06 factors in the engine's distFactors record (df0: the type (f) / (g) factors these beams had before, kept in df.pci.engine for comparison) */
  function df(inp, g, cp, df0) {
    const pc = inp.pcine, ld = inp.loads || {}, L = +inp.L, NL = Math.max(1, Math.round(+ld.NL || 1));
    const SL = W_().SharedLLDF, E = SL.stripE(L, { Wdeck: pc.W, NL });
    const ext = ld.pos === 'exterior', de = +ld.de || 0, c1 = pc.c1 != null ? pc.c1 : pc.S1 / 2, X0 = de + c1, X = Math.max(0, X0), w = ext ? X : pc.S;
    const g1 = 12 * w / E.Es, g2 = 12 * w / E.Em, gg = Math.max(g1, g2), th = Math.abs(+ld.skew || 0);
    // PCINE-FD (engineer 2026-12-10, "the intent is to ... emulate a slab bridge ... if it's allowed for slab bridges, let's include it ... an
    // option for a checkbox"): base.loads.pcjSkew true: the skew reduction of AASHTO Eq. 4.6.2.3-3, r = 1.05 − 0.25 tan θ ≤ 1.00, on the
    // moment (and the fatigue moment) only; the shear is not reduced. Off (blank, old projects): r = 1, as before
    const sk = ld.pcjSkew === true, r = sk ? Math.min(1, 1.05 - 0.25 * Math.tan(th * Math.PI / 180)) : 1;
    const p = { E, NL, L, W: pc.W, ext, de, c1, X0, X, sk, r, S: pc.S, Sa: pc.Sa, Sb: pc.Sb, S1: pc.S1, w, g1, g2, g: gg, th,
      engine: df0 ? { dfm: df0.dfm, dfv: df0.dfv } : null };
    return { pci: p, m1: g1 * r, m2: g2 * r, v1: g1, v2: g2, skM: r, skV: 1, th, ext, lever: 0, eM: 0, eV: 0, rigid: 0, rigidNL: 0, rigid1: ext ? g1 * r : 0,
      dfmRaw: gg, dfvRaw: gg, dfm: gg * r, dfv: gg };
  }
  /* bars(inp, R): the distribution reinforcement check (needs the engine's f_pe and the midspan strands) */
  function bars(inp, R) {
    const pc = inp && inp.pcine; if (!pc || pc.fam === 'spread' || !R || R.error || !R.ss || !isNum(+R.fpe)) return null;
    const L = +inp.L, fpe = +R.fpe, Aps = +R.ss.at(L / 2).Aps, raw = 100 * (fpe / 60) / Math.sqrt(L), pct = Math.min(raw, 50);
    const Am = Aps / (pc.b / 12), Areq = pct / 100 * Am, Aprov = pc.Ab * 12 / pc.s;
    return { L, fpe, Aps, raw, pct, capped: raw > 50, b: pc.b, Am, Areq, Aprov, bar: pc.bar, Ab: pc.Ab, s: pc.s, ok: Aprov >= Areq - 1e-12, ratio: Areq / Aprov };
  }
  /* splice(pc): DB 09 the joint width needed for the bar lap: { L, src, Wmin, jmin (the narrower joint), ok, ratio } or { L: null } */
  function splice(pc) {
    if (!pc) return null; const js = [pc.jl, pc.jr].filter(Boolean); if (!js.length) return null;
    const jm = js.reduce((a, j) => (j.J < a.J ? j : a)); if (pc.Ls == null) return { L: null, jmin: jm };
    const Wmin = pc.Ls + SPL.T + SPL.add; return { L: pc.Ls, src: pc.LsSrc, Wmin, jmin: jm, ok: jm.J >= Wmin - 1e-9, ratio: Wmin / jm.J };
  }
  /* warns(inp, R): the PCI checks outside the guide (each a string) */
  function warns(inp, R) {
    const pc = inp && inp.pcine; if (!pc) return [];
    const out = [], J = lim(pc), f = (v, d) => (+v).toFixed(d);
    [pc.jl, pc.jr].filter(Boolean).forEach(j => { if (j.J < J.min - 1e-9 || (J.max != null && j.J > J.max + 1e-9)) out.push(`PCI Northeast closure joint ${f(j.J, 2)} in wide (spacing ${f(j.S, 3)} ft − beam ${f(pc.b, 2)} in) is outside the ${J.max == null ? `${f(J.min, 1)} in or more` : `${f(J.min, 1)}–${f(J.max, 1)} in`} DB 09 gives for ${J.name}; its dead load is computed all the same (Loads & LLDF tab §ld.pc).`); });
    if (R && R.df && R.df.pci) { const p = R.df.pci;
      if (p.ext && p.X0 <= 1e-9) out.push(`PCI Northeast fascia beam: the traffic face is at or beyond the centerline of the first closure joint (X = d_e + S_1/2 = ${f(p.X0, 3)} ft): its live-load distribution factor is 0 (DB 06). Check d_e and the barriers.`);
      const lo = (inp.loads || {}).dfAuto !== false ? fasciaLow(p) : null; if (lo) out.push(`PCI Northeast fascia beam: the PCI sheet DB 06 factor g = ${f(p.g, 4)} (moment and shear), used as the guide gives it, is below the AASHTO type (g) factors DF_M ${f(lo.m, 4)} / DF_V ${f(lo.v, 4)} (${lo.pm} % / ${lo.pv} % lower). Concern: the equivalent strip of Art. 4.6.2.3 was made for slab moment (5.12.2.1 deems such slabs satisfactory for shear), so the fascia shear above all is lower than the AASHTO beam methods give; the engineer of record may enter other factors (Loads tab: Distribution factors, Entered) (Loads & LLDF tab §ld.pc.df.g).`);
      if (p.th > 45 + 1e-9) out.push(`Skew ${f(p.th, 1)}° exceeds the 45° PCI Northeast recommends for deck beams (PCINER-25-DB FAQ); the DB 06 factors take no skew factor.`); }
    // PCINE-BOX: sheet DB 08 strand layout notes: the pattern drawn is the most strands allowed (note 6), straight strands only (note 1); the
    // strands in the top (note 9: nominally tensioned) are not counted: the rows in the lower half
    const S0 = SC(), pr = S0 && S0.pcineRows ? S0.pcineRows(inp.girder) : null, low = (inp.rows || []).filter(r => r && +r.y <= pc.h / 2).reduce((a, r) => a + (+r.n || 0), 0);
    if (pr && low > pr[0].cap + pr[1].cap) out.push(`PCI Northeast strand pattern: ${low} straight strands in the lower half of the beam are more than the ${pr[0].cap} + ${pr[1].cap} = ${pr[0].cap + pr[1].cap} sheet DB 08 allows for this width (strand layout note 6).`);
    if (+((inp.harp || {}).n) > 0) out.push(`PCI Northeast deck beams: ${+inp.harp.n} draped strands are entered; sheet DB 08 does not permit draped strands (strand layout note 1): use straight strands, debonded where needed.`);
    const th = Math.abs(+(inp.loads || {}).skew || 0); if (pc.fam === 'spread' && th > 45 + 1e-9) out.push(`Skew ${f(th, 1)}° exceeds the 45° PCI Northeast recommends for deck beams (PCINER-25-DB FAQ).`);
    const sp = splice(pc); if (sp && sp.L == null) out.push(`PCI Northeast closure joints: the bar lap is not checked: #${pc.bar} bars have no sample length on DB 09; enter the ${pc.kind === 'uhpc' ? 'UHPC splice length L2 (AASHTO Guide Specifications for ABC)' : 'hook development length L1 (AASHTO 5.10.8.2.4)'} on the Loads tab.`);
    else if (sp && !sp.ok) out.push(`PCI Northeast closure joints: a ${f(sp.jmin.J, 2)} in joint is narrower than DB 09 needs for the bar lap, W_min = L + T + 1.5 = ${f(sp.L, 2)} + 0.5 + 1.5 = ${f(sp.Wmin, 2)} in (Loads & LLDF tab §ld.pc.Wmin).`);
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
    R.pcine = { pc: inp.pcine, df: R.df && R.df.pci ? R.df.pci : null, bars: bars(inp, R), spl: splice(inp.pcine) };
    if (Array.isArray(R.warns)) warns(inp, R).forEach(t => R.warns.push(t));
    return R;
  }
  /* steps(add, inp, R, h): the closure-joint dead load and the distribution reinforcement, ids ld.pc.* */
  function steps(add, inp, R, h) {
    const pc = inp.pcine; if (!pc) return; const n = h.n, J = lim(pc), spr = pc.fam === 'spread', rng = limTxt(J, v => n(v, 1));
    const R9 = `${DOC} sheet DB 09`, ref3 = A10 + 'Art. 3.5.1';
    const jStep = (j, s) => {
      const same = Math.abs(j.bn - pc.b) < 1e-9, tk = SP.BOXG.key;
      if (spr) {   // PCINE-BOX: a spread box deck beam's joint
        add({ id: `pc.J${s}`, label: `Closure joint ${s === 'L' ? 'on the left' : 'on the right'} of the beam: width between the recessed faces`, sym: `J_{${s}}`, eq: '12\\,S - \\left(\\frac{b}{2} - t_{k}\\right) - \\left(\\frac{b_{n}}{2} - t_{k}\\right)', sub: `12(${n(j.S, 3)}) - \\left(\\frac{${n(pc.b, 2)}}{2} - ${n(tk, 2)}\\right) - \\left(\\frac{${n(j.bn, 2)}}{2} - ${n(tk, 2)}\\right)`, value: j.J, unit: 'in', d: 2, ref: R9,
          note: `t_k = ¾ in, the recess of the beam sides over the 8½ in flange (sheets DB 01, DB 09). b_n = the neighbouring beam's width, ${n(j.bn, 2)} in (${same ? 'the same as this beam' : j.nb ? j.nb : 'its line\'s girder'}). DB 09 recommends ${rng} for ${J.name}.` }, 12 * j.S - (pc.b / 2 - tk) - (j.bn / 2 - tk));
        add({ id: `pc.A${s}`, label: `Closure joint ${s === 'L' ? 'left' : 'right'}: area (the depth of the flange)`, sym: `A_{j,${s}}`, eq: 't_{f}\\,J', sub: `${n(SP.BOXG.top, 2)}(${n(j.J, 2)})`, value: j.A, unit: 'in^{2}', d: 1, ref: R9, note: 'The closure concrete is as deep as the 8½ in flange, on a form between the beams.' }, SP.BOXG.top * j.J);
        return;
      }
      add({ id: `pc.J${s}`, label: `Closure joint ${s === 'L' ? 'on the left' : 'on the right'} of the beam: width at the top`, sym: `J_{${s}}`, eq: '12\\,S - \\frac{b}{2} - \\frac{b_{n}}{2}', sub: `12(${n(j.S, 3)}) - \\frac{${n(pc.b, 2)}}{2} - \\frac{${n(j.bn, 2)}}{2}`, value: j.J, unit: 'in', d: 2, ref: R9,
        note: `b_n = the neighbouring beam's width, ${n(j.bn, 2)} in (${same ? 'the same as this beam' : j.nb ? j.nb : 'its line\'s girder'}; each line's own beam). DB 09 recommends ${rng} for ${J.name}.` }, 12 * j.S - pc.b / 2 - j.bn / 2);
      add({ id: `pc.A${s}`, label: `Closure joint ${s === 'L' ? 'left' : 'right'}: area (full depth plus the two shear-key recesses)`, sym: `A_{j,${s}}`, eq: 'J\\,h + 2\\,t_{k}(h - a_{t} - a_{b} - t_{k})',
        sub: `${n(j.J, 2)}(${n(j.h, 2)}) + 2(${n(KEY.t, 2)})(${n(j.h, 2)} - ${n(KEY.top, 3)} - ${n(KEY.bot, 2)} - ${n(KEY.t, 2)})`, value: j.A, unit: 'in^{2}', d: 1, ref: R9,
        note: `h = the shallower of the two beams, ${n(j.h, 2)} in. DB 09 section: the recess t_k = ¾ in deep from a_t = 3⅛ in below the top to a_b = 3¾ in above the bottom, with ¾ in chamfers at its corners; the beams' other ¾ in chamfers ignored (< 1 in² a joint).` }, j.J * j.h + 2 * KEY.t * (j.h - KEY.top - KEY.bot - KEY.t));
    };
    if (pc.jl) jStep(pc.jl, 'L'); if (pc.jr) jStep(pc.jr, 'R');
    add({ id: 'pc.wc', label: 'Closure joint concrete unit weight for loads', sym: 'w_{c,j}', value: pc.wc, unit: 'kcf', d: 3, ref: ref3,
      note: pc.wcSrc === 'entered' ? 'Entered (Loads tab, PCI Northeast closure joints).' : pc.wcSrc === 'uhpc' ? 'UHPC: 0.155 kcf (blank on the Loads tab; enter the product\'s unit weight).' : 'Conventional concrete: the deck concrete w_c,d,DL (Materials tab; blank on the Loads tab).' });
    const both = pc.jl && pc.jr, A1 = pc.jl ? pc.jl.A : 0, A2 = pc.jr ? pc.jr.A : 0;
    add({ id: 'pc.w', label: 'DC1: closure joint concrete carried by this beam (half of each joint beside it)', sym: 'w_{cj}', eq: both ? '\\frac{A_{j,L} + A_{j,R}}{2(144)}\\,w_{c,j}' : `\\frac{A_{j,${pc.jl ? 'L' : 'R'}}}{2(144)}\\,w_{c,j}`,
      sub: both ? `\\frac{${n(A1, 1)} + ${n(A2, 1)}}{2(144)}(${n(pc.wc, 3)})` : `\\frac{${n(A1 + A2, 1)}}{2(144)}(${n(pc.wc, 3)})`, value: pc.w, unit: 'klf', d: 4, ref: `${ref3}; ${DOC} FAQ (design question 2)`,
      note: 'On the bare beams (DC1): added to w_NC (§ld.wDC1). The FAQ: designers input the dead loads of deck beams; the joints are cast after erection, so the beams carry them alone.' }, (A1 + A2) / 2 / 144 * pc.wc);
    const sp = R.pcine && R.pcine.spl;
    if (sp && sp.L != null) {
      const R9n = `${DOC} sheet DB 09 (notes 5, 7, 9)`;
      const hk = sp.src === 'aashto' ? pc.hk : null;   // X-5: l_dh computed (shared/aashto-hook.js), worked here
      if (hk) { const R4 = `${A10}Art. 5.10.8.2.4a`;
        add({ id: 'pc.hR', label: `Hooked #${hk.bar} bar: bend radius to the bar centroid (minimum standard bend, D = ${hk.Dmin} d_b, Table 5.10.2.3-1)`, sym: 'R', eq: '\\frac{D}{2} + \\frac{d_{b}}{2}', value: hk.R, unit: 'in', d: 3, ref: `${A10}Table 5.10.2.3-1` });
        add({ id: 'pc.hFh', label: 'Force developed by the hook (v for a CTT node, 0.85 − f′c/20 within 0.45 to 0.65)', sym: 'F_{h}', eq: 'd_{b}\\,R\\,v\\,f^{\\prime}_{c}', sub: `${n(hk.db, 3)}(${n(hk.R, 3)})(${n(hk.v, 3)})(${n(hk.fc, 2)})`, value: hk.Fh, unit: 'kip', d: 3, ref: `${R4} (Eq. 5.10.8.2.4a-2); Table 5.8.2.5.3a-1`,
          note: `f′c = the deck concrete (Materials tab), taken for the joint concrete; f_y = 60 ksi (DB 09 Grade 60 bars).` });
        add({ id: 'pc.hldb', label: 'Basic development length with the hook force', sym: '\\ell_{db}', eq: '0.17\\,d_{b}\\left(\\frac{f_{y} - F_{h}/A_{b}}{1.97\\,f^{\\prime 0.25}_{c}}\\right)^{2}', sub: `0.17(${n(hk.db, 3)})\\left(\\frac{60 - ${n(hk.Fh, 3)}/${n(pc.Ab, 2)}}{1.97(${n(Math.pow(hk.fc, 0.25), 4)})}\\right)^{2}`, value: hk.ldb, unit: 'in', d: 2, ref: `${A10}Eq. 5.10.8.2.1a-2` });
        add({ id: 'pc.hcb', label: `Cover / spacing term at the hook: c_b = the smaller of the cover to the bar centre (clear cover ${n(hk.cov, 2)} in, ${hk.covSrc === 'entered' ? 'entered' : 'default, blank on the Loads tab'}) and half the spacing of the bars developed in the joint (s/2 = ${n(hk.sJ, 2)} in: the two beams' bars interleave, DB 09 note 1)`, sym: 'c_{b}', eq: '\\min\\left(c + \\frac{d_{b}}{2},\\ \\frac{s_{j}}{2}\\right)', sub: `\\min\\left(${n(hk.cov, 2)} + \\frac{${n(hk.db, 3)}}{2},\\ \\frac{${n(hk.sJ, 2)}}{2}\\right)`, value: hk.cb, unit: 'in', d: 3, ref: `${A10}Art. 5.10.8.2.1c` });
        add({ id: 'pc.hrc', label: 'Reinforcement confinement factor, k_tr = 0 (engineer\'s hook rule, as the Retaining Wall: Eq. 5.10.8.2.1c-2 at the hook)', sym: '\\lambda_{rc}', eq: '\\frac{d_{b}}{c_{b}},\\ 0.3 \\le \\lambda_{rc} \\le 1.0', sub: `\\frac{${n(hk.db, 3)}}{${n(hk.cb, 3)}} = ${n(hk.lam_rc_h_raw, 3)}`, value: hk.lam_rc_h, unit: '', d: 3, ref: `${A10}Eqs. 5.10.8.2.1c-1, -2`,
          note: hk.cov < 2.5 - 1e-9 ? '5.10.8.2.4b: no tie reduction is taken (no ties entered). With side and top/bottom cover below 2.5 in at a discontinuous end, the hooks need ties along ℓ_dh at ≤ 3d_b (detail).' : '5.10.8.2.4b: no tie reduction is taken (no ties entered).' });
        add({ id: 'pc.hldh', label: 'Hooked bar development length (λ_rl = λ_cf = 1.0)', sym: '\\ell_{dh}', eq: '\\max(\\ell_{db}\\lambda_{rc} + R + d_{b}/2,\\ 8d_{b},\\ 6)', sub: `\\max(${n(hk.ldb, 2)}(${n(hk.lam_rc_h, 3)}) + ${n(hk.R, 3)} + ${n(hk.db / 2, 3)},\\ ${n(hk.min1, 2)},\\ 6)`, value: hk.ldh, unit: 'in', d: 2, ref: `${R4} (Eq. 5.10.8.2.4a-1)`,
          note: 'Computed by shared/aashto-hook.js, the hook code of the Concrete Beam Capacity app (one copy). Enter L on the Loads tab to use another value.' }); }
      add({ id: 'pc.Ls', label: pc.kind === 'uhpc' ? 'Bar lap in the joint: UHPC splice length of the straight bars' : 'Bar lap in the joint: development length of the hooked bars', sym: pc.kind === 'uhpc' ? 'L_{2}' : 'L_{1}', value: sp.L, unit: 'in', d: 2,
        ref: pc.kind === 'uhpc' ? `AASHTO LRFD Guide Specifications for ABC (2018); ${R9n}` : `${A10}Art. 5.10.8.2.4; ${R9n}`,
        note: sp.src === 'entered' ? 'Entered (Loads tab, PCI Northeast closure joints).' : sp.src === 'aashto' ? `ℓ_dh of the hooked #${pc.bar} bar, computed above (AASHTO 5.10.8.2.4a; blank on the Loads tab, a bar other than #5).` : `DB 09 sample design for #5 bars (${pc.kind === 'uhpc' ? 'L2 = 5 in, W2 = 7 in' : 'L1 = 11½ in, W1 = 13½ in'}); for other bars, concrete or details enter the length (e.g. ℓ_dh from the Concrete Beam Capacity app's Development & Splice tab).` });
      add({ id: 'pc.Wmin', label: 'Least joint width for the bar lap', sym: 'W_{min}', eq: 'L + T + 1.5', sub: `${n(sp.L, 2)} + ${n(SPL.T, 2)} + ${n(SPL.add, 2)}`, value: sp.Wmin, unit: 'in', d: 2, ref: R9n,
        note: 'T = 0.5 in, the recommended tolerance for fabrication and erection (note 7).' }, sp.L + SPL.T + SPL.add);
      add({ id: 'pc.spl', label: `Joint width for the bar lap: ${sp.ok ? 'OK' : 'NOT OK'} (W_min / the narrower joint)`, sym: '\\frac{W_{min}}{J}', eq: '\\le 1.0', sub: `\\frac{${n(sp.Wmin, 2)}}{${n(sp.jmin.J, 2)}}`, value: sp.ratio, unit: '', d: 3, ref: R9n }, sp.Wmin / sp.jmin.J);
    }
    const q = R.pcine && R.pcine.bars; if (!q) return;
    const R5 = A10 + 'Art. 5.12.2.1', R8 = `${DOC} sheets DB 08 (design note 2), DB 09 (notes 1, 8)`;
    add({ id: 'pc.pct', label: 'Distribution reinforcement across the closure joints: percentage of the main (prestressed) reinforcement', sym: '\\%', eq: '\\frac{100\\,(f_{pe}/60)}{\\sqrt{L}} \\le 50',
      sub: `\\min\\left(\\frac{100(${n(q.fpe, 2)}/60)}{\\sqrt{${n(q.L, 2)}}},\\ 50\\right)`, value: q.pct, unit: '\\%', d: 2, ref: `${R5} (Eq. 5.12.2.1-2, prestressed main reinforcement); ${R8}`,
      note: `f_pe = the effective prestress after all losses (losses only, §ls); L = the span. DB 08 / DB 09: the bars across the joints are the distribution reinforcement of 5.12.2.1 for cast-in-place solid slab superstructures (a percentage of the main reinforcement).${q.capped ? ` ${n(q.raw, 2)} % > 50 %: 50 %.` : ''}` }, Math.min(100 * (q.fpe / 60) / Math.sqrt(q.L), 50));
    add({ id: 'pc.Am', label: 'Main reinforcement per foot of beam width (the strands at midspan)', sym: 'A_{main}', eq: '\\frac{A_{ps}}{b/12}', sub: `\\frac{${n(q.Aps, 3)}}{${n(q.b, 2)}/12}`, value: q.Am, unit: 'in^{2}/ft', d: 3,
      note: 'The strands provided (not less than those required for positive moment: conservative); mild main bars not counted.' }, q.Aps / (q.b / 12));
    add({ id: 'pc.Areq', label: 'Distribution reinforcement required', sym: 'A_{s,req}', eq: '\\frac{\\%}{100}\\,A_{main}', sub: `\\frac{${n(q.pct, 2)}}{100}(${n(q.Am, 3)})`, value: q.Areq, unit: 'in^{2}/ft', d: 3, ref: R5 }, q.pct / 100 * q.Am);
    add({ id: 'pc.Aprov', label: `Distribution reinforcement provided: #${q.bar} at ${n(q.s, 1)} in`, sym: 'A_{s,prov}', eq: 'A_{b}\\frac{12}{s}', sub: `${n(q.Ab, 2)}\\frac{12}{${n(q.s, 1)}}`, value: q.Aprov, unit: 'in^{2}/ft', d: 3, ref: R8,
      note: `f_y = 60 ksi (the equation's basis). DB 09 note 1: the bars along the whole span at 6 in, offset 3 in from beam to beam; note 8: "#5 bars @ 6 in will work in most situations"; the joint widths of DB 09 are for #5 bars. The joint width for the lap is checked (§ld.pc.Wmin).` }, q.Ab * 12 / q.s);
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
    if (p.ext) add({ id: 'pc.df.X', label: 'Fascia beam: width of the strip it carries, from the traffic face to the centerline of the first joint', sym: 'X', eq: '\\max\\left(d_{e} + c_{1},\\ 0\\right),\\quad c_{1} = \\frac{b/2 + J/2}{12}', sub: `\\max\\left(${h.par(p.de, 3)} + ${n(p.c1, 4)},\\ 0\\right)`, value: p.X, unit: 'ft', d: 3, ref: R6,
      note: `DB 06: fascia LLDF = X / E, X the tributary width of the strip supported by the fascia beam plus half the joint to the first interior beam, the strip at the inside face of the barrier or curb (d_e: the beam's centerline to the traffic face; c_1: to the first joint's centerline, half this beam plus half the joint (§ld.pc.J${inp.pcine.side === 'L' ? 'R' : 'L'}); S_1/2 = ${n(p.S1 / 2, 4)} ft when the neighbouring beam is as wide).` }, Math.max(p.de + p.c1, 0));
    else add({ id: 'pc.df.S', label: 'Interior beam: spacing used, the larger of the two spacings to the abutting beams', sym: 'S', eq: '\\max(S_{a},\\ S_{b})', sub: `\\max(${n(p.Sa, 3)},\\ ${n(p.Sb, 3)})`, value: p.S, unit: 'ft', d: 3, ref: R6,
      note: 'DB 06: interior LLDF = (beam spacing) / E; with mixed beam or joint widths, the larger of the beam\'s two center-to-center spacings.' }, Math.max(p.Sa, p.Sb));
    add({ id: 'pc.df.g1', label: 'One lane loaded', sym: 'g_{1}', eq: `\\frac{12\\,${sym}}{E_{1}}`, sub: `\\frac{12(${n(p.w, 3)})}{${n(E.Es, 2)}}`, value: p.g1, unit: '', d: 4, ref: R6 }, 12 * p.w / E.Es);
    add({ id: 'pc.df.g2', label: 'Two or more lanes loaded', sym: 'g_{2}', eq: `\\frac{12\\,${sym}}{E_{2}}`, sub: `\\frac{12(${n(p.w, 3)})}{${n(E.Em, 2)}}`, value: p.g2, unit: '', d: 4, ref: R6 }, 12 * p.w / E.Em);
    add({ id: 'pc.df.g', label: 'Distribution factor, moment and shear', sym: 'g', eq: '\\max(g_{1},\\ g_{2})', sub: `\\max(${n(p.g1, 4)},\\ ${n(p.g2, 4)})`, value: p.g, unit: '', d: 4, ref: R6,
      note: `DB 06: these LLDFs for both moment and shear design. The multiple presence factor is in E (C4.6.2.3). ${p.sk ? 'Skew: Eq. 4.6.2.3-3 applied to the moment (§ld.pc.df.rM), not to the shear.' : 'No skew factor (DB 06 gives none; the optional Eq. 4.6.2.3-3 is not taken (Loads tab option off): conservative).'} Fatigue: the engine\'s one-lane factor g_1${p.sk ? ' × r' : ''} (÷ 1.2).` }, Math.max(p.g1, p.g2));
    if (p.sk) add({ id: 'pc.df.rM', label: 'Skew reduction of the moment (slab bridge, optional)', sym: 'r', eq: '\\min(1.00,\\ 1.05 - 0.25\\tan\\theta)', sub: `\\min(1.00,\\ 1.05 - 0.25\\tan ${n(p.th, 1)}^{\\circ})`, value: p.r, unit: '', d: 4, ref: `${A10}Eq. 4.6.2.3-3`,
      note: 'Loads tab option (PCI Northeast closure joints card): the deck beams emulate a slab bridge (DB 06), so the slab bridge\'s skew reduction of the longitudinal moment is taken; DF_M = r g (§ld.dfm); the shear is not reduced (DF_V = g). PCI Northeast recommends a skew of not more than 45° (FAQ).' }, Math.min(1, 1.05 - 0.25 * Math.tan(p.th * Math.PI / 180)));
  }
  /* notes(): the assumptions of this file, for the Loads & LLDF tab and the Report (CLAUDE.md §6): [[lead, text]] */
  function notes(inp) {
    // PCINE-BOX: the spread box deck beams
    if (inp && inp.pcine && inp.pcine.fam === 'spread') return [['Closure joints (DC1):', 'each beam carries half of each closure joint beside it, on the bare beams (added to w_NC). The joint is as deep as the 8½ in flange, between the beam sides recessed ¾ in (PCI sheet DB 09, spread box beam connections): J = 12 S − (b/2 − ¾) − (b_n/2 − ¾), area 8.5 J. Unit weight: conventional concrete, the deck concrete w_c,d,DL; UHPC 0.155 kcf; or entered. A joint outside DB 09\'s widths (conventional 13½ in or more, no maximum; UHPC 7–12 in) is flagged. The closure concrete is not counted in the section of the beam (conservative).'],
      ['Live-load distribution:', 'AASHTO cross-section type (b) / (c), spread box beams (Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1 and the exterior and skew tables): PCI sheet DB 06 covers the solid and box deck beams only, and the guide\'s FAQ sends spread deck beams to the AASHTO beam-slab provisions. The 8½ in flange and the closure concrete are the deck.'],
      ['Closure concrete between the beams:', 'it spans between the beams as a cast-in-place deck (the guide\'s FAQ); its transverse reinforcement is a deck design by the strip method (AASHTO 4.6.2.1) and is not checked here, nor is the distribution reinforcement of 5.12.2.1 (for beams that act as a slab). The joint width is checked for the bar lap, W ≥ L + 0.5 + 1.5 in (DB 09).']];
    return [['Closure joints (DC1):', 'each beam carries half of each closure joint beside it, on the bare beams (added to w_NC). Joint width J = 12 S − b/2 − b_n/2 (b_n the neighbouring line\'s own beam width); its area J h (h the shallower beam) plus the two ¾ in shear-key recesses of PCI sheet DB 09 (from 3⅛ in below the top to 3¾ in above the bottom, ¾ in chamfers at their corners); the beams\' other chamfers ignored. Unit weight: conventional concrete, the deck concrete w_c,d,DL; UHPC 0.155 kcf; or entered. A joint outside DB 09\'s 13½–18 in (conventional) or 7–12 in (UHPC) is flagged.'],
      ['Live-load distribution (PCI sheet DB 06):', 'the equivalent strip of AASHTO Art. 4.6.2.3 per beam: interior g = 12 S / E with S the larger of the two adjacent spacings; fascia g = 12 X / E with X = d_e + S_1/2 (traffic face to the centerline of the first joint); g = the larger of the one-lane and the two-or-more-lane strips; the same factor for moment and shear; no skew factor unless the Loads tab option applies the slab bridge\'s Eq. 4.6.2.3-3 (r = 1.05 − 0.25 tan θ ≤ 1.0) to the moment and the fatigue moment (not to the shear); W = the deck\'s edge-to-edge width; X to the first joint\'s centerline (half the fascia beam plus half the joint). It replaces the AASHTO type (g) equations used for these beams before. The rigid-section, lever-rule and one-lane-roadway adjustments are not applied. DB 06 is followed as the guide gives it (engineer, 2026-12-10), also for a fascia beam whose DB 06 factor is below the AASHTO type (g) factors; that case is noted with the concern (design warnings, the Loads & LLDF tab), and entered distribution factors (Loads tab) replace DB 06.'],
      ['Distribution reinforcement (AASHTO 5.12.2.1; DB 08, DB 09):', 'the bars across the closure joints are the distribution reinforcement of a cast-in-place solid slab: 100 (f_pe/60)/√L ≤ 50 % of the main reinforcement (the strands at midspan per foot of beam width; mild bars not counted), f_y 60 ksi; bars at 6 in on centers (#5 by default). The joint width is checked for the bar lap, W ≥ L + 0.5 + 1.5 in (DB 09): L the DB 09 sample length for #5 bars (hooked 11½ in, UHPC 5 in) or entered; other bars without an entered length are flagged, not checked.']];
  }
  /* mdDeckNote(name): engineer 2026-12-10 ("Stay on AASHTO type", for the MassDOT deck beams): a MassDOT deck beam keeps the AASHTO type
     (f) / (g) equations; PCI sheet DB 06 is used for the PCI Northeast beams only. The note for the Loads & LLDF card and the Report, or '' */
  function mdDeckNote(name) {
    const S = SC(), e = S && S.MD ? S.MD[name] : null;
    return e && e.deck && e.src && e.src.owner === 'MassDOT' ? 'MassDOT deck beam: the AASHTO type (f) / (g) equations of Table 4.6.2.2.1-1 are used (engineer, 2026-12-10); the equivalent-strip method of PCI Northeast sheet DB 06 is used for the PCI Northeast deck beams only.' : '';
  }
  window.PSBPcine = { KEY, JOINT, lim, limTxt, strip, SPL, splice, UHPC_WC, BAR_A, fasciaLow, mdDeckNote, nbrOf, joint, forInputs, on, df, bars, warns, after, steps, dfSteps, notes };
})();
