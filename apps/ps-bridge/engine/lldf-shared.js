/* apps/ps-bridge/engine/lldf-shared.js — LLSH-K: the live-load distribution factors of I-girders and bulb tees (AASHTO LRFD cross-section
   type (k)) from the suite's shared engine, shared/lldf.js (window.SharedLLDF, the engine of lldf.html and of the Steel Bridge app)
   (window.PSBLldfShared). Classic script, no DOM. Created 2026-12-11 (engineer, 2026-12-11: "I want to use the shared lldf app code";
   fixlog/ps-bridge.md LLSH-K; CLAUDE.md §4).

   AN ENGINE CHANGE MADE APP-SIDE (CLAUDE.md §4), as engine/lldf-fg.js and engine/lldf-lever.js: the moved engine (engine/pbd-*.js, verbatim,
   frozen) is NOT edited. engine/lldf-lever.js run() installs adjust() below innermost, directly on the engine's distFactors: for a type (k)
   girder of a bridge whose cross-section is complete (inputs.lever, engine/design.js, now on every such line) the engine's factors are
   replaced by SharedLLDF.memberDF of this girder line, on the bridge's real girder lines, overhangs and traffic faces:
     interior   Tables 4.6.2.2.2b-1 / 4.6.2.2.3a-1 (type k), with N_b = 3 the lesser of the equation and the lever rule (moment) and the lever
                rule (shear), and above S = 16.0 ft the lever rule (Art. 4.6.2.2.1);
     exterior   Tables 4.6.2.2.2d-1 / 4.6.2.2.3b-1: one lane the lever rule (m = 1.2); two or more lanes e g_interior (d_e limited to −1.0 ft
                in e), N_b = 3 / S > 16 ft as above; the rigid cross-section, Eq. C4.6.2.2.2d-1, on the real girder lines;
     N_L        from the clear roadway between the traffic faces, Art. 3.6.1.1.1 (INT(w / 12); a 20–24 ft roadway two lanes, each w / 2):
                the lever rule and the rigid section load 1 to N_L lanes (WAS: the rigid section loaded 1 to the entered "Design lanes N_L"
                input, 2 by default, in 12 ft steps, whatever the roadway).
   Kept as the app had them (engineer, 2026-12-11): the skew factors r_M and c_V are the engine's (Tables 4.6.2.2.2e-1 / 4.6.2.2.3c-1 with
   this girder line's own spacing S in c₁; shared/lldf.js takes the bridge's average spacing there); they multiply the shared factors as
   before. The one-design-lane rule (NL1, engine/rigid.js), the LL-O options (engine/lldf-opt.js), RIDOT's two live-load cases
   (engine/ridotsw.js) and the fatigue factor (pbd-compute.js, from m1, lever, rigid1) run on the result as before.
   Not changed here: NEXT (engine/lldf-next.js), box beams and deck slabs (types f / g, engine/lldf-fg.js), PCI Northeast deck beams
   (engine/pcine.js), a girder with no deck (t_s = 0) and a project with no complete cross-section (the engine's own factors).

   The result keeps the engine's df fields (m1, m2, v1, v2 the values used; lever, eM, eV, rigid, rigidNL, rigid1; dfmRaw, dfvRaw; dfm =
   r_M dfmRaw, dfv = c_V dfvRaw), with the records the worked steps read: df.lv (N_b = 3 / S > 16 ft, as engine/lldf-lever.js gave),
   df.rigidX (unequal bays, as engine/rigid.js gave), df.deLim (d_e below −1.0 ft), and df.sh = { method, NL, laneW, roadway, twoHalf, Wdeck,
   eng: the engine's own dfm / dfv / rigid / rigidNL } (the note on the Loads & LLDF tab). engine/lldf-lever.js adjust / deLim and
   engine/rigid.js rigidX leave a df with df.sh unchanged.

   TS0 (2026-12-22): a girder on the type (k) equations with NO deck slab (t_s = 0; those factors stay the engine's, PS-42) on a skewed bridge:
   the engine's guard t_s³ → 10⁻⁶ makes K_g / (12 L t_s³) meaningless, so c₁ is huge, r_M = 1 − c₁ tan^1.5 θ is NEGATIVE from θ = 30° (the
   live-load moment changes sign) and c_V is about 1.0 (the shear correction is lost). noSlab() takes instead r_M = 1.0 (no skew reduction
   of the moment factor) and c_V = 1 + 0.20 (0.85) tanθ, 0.85 the constant of Table 4.6.2.2.1-3, type (k), for (12 L t_s³ / K_g)^0.3
   (shared/lldf.js KG_SIMPLE_BY.k.v). The factors before skew are not changed. df.ns = { kv, rM0, cV0 } (the engine's values).

   adjust(df, inp, g, cp) -> df */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const isNum = v => typeof v === 'number' && isFinite(v);
  const NOSKEW = { active: false, scfM: 1, scfV: 1, c1: 0, thU: 0, th: 0, thV: 0, thVU: 0, tan: 0, tanV: 0, kind: 'none' };
  function applies(df, inp, g) {
    if (!df || !inp || !inp.lever || !W.SharedLLDF || df.isNext || df.fg || df.pci || df.sh || (g && g.isNext) || (inp.pcine && !isSpread(inp))) return false;
    const FG = W.PSBLldfFG; if (FG && FG.isFG && FG.isFG(g) && !spreadBox(inp, g)) return false;
    return (+inp.ts > 0 || !!inp.pcine) && isNum(+inp.L) && +inp.L > 0;   // PCINE-BOX: a spread box deck beam (inputs.pcine): its 8½ in flange and the closure concrete are the deck (t_s = 0 is no missing slab)
  }
  /* spreadBox(inp, g): CTBC (engineer, 2026-12-17: "if it's a spread box, we should use spread box, not adjacent box"): a box beam of the
     library (the CTDOT / AASHTO boxes, or a Custom box; not the MassDOT families, which are named spread or adjacent) whose girder line is set
     wider than the beam width + 6 in (engine/ownergeo.js kindOf: 'ps-box-spread', S the line's own spacing), with a cast-in-place deck (t_s > 0):
     type (b) / (c) of Table 4.6.2.2.1-1, as the MassDOT spread boxes (LLSH-BC). WAS: types (f) / (g) (engine/lldf-fg.js) at any spacing.
     Butted or near-butted boxes (S ≤ b + 6 in) and boxes with no deck keep types (f) / (g). */
  function spreadBox(inp, g) {
    const FG = W.PSBLldfFG, OG = W.PSBOwnerGeo;
    if (!inp || !g || !g.isBox || !FG || !FG.isFG || !FG.isFG(g) || !OG || !OG.kindOf || !(+inp.ts > 0) || isSpread(inp)) return false;
    const S = +inp.S; return isNum(S) && S > 0 && OG.kindOf(inp, S).kind === 'ps-box-spread';
  }
  /* isSpread(inp): a spread box beam (LLSH-BC: the MassDOT B36 / B48 spread boxes, engine/sections.js family 'spread') */
  function isSpread(inp) { const S = W.PSBSections; return !!(inp && S && S.MD && Object.prototype.hasOwnProperty.call(S.MD, inp.girder) && S.MD[inp.girder].src && S.MD[inp.girder].src.fam === 'spread'); }
  /* noSlabOn(inp): no deck slab on a skewed bridge (engine/lldf-lever.js wantsRun); noSlab(df, inp, g): TS0, header */
  const noSlabOn = inp => !!inp && !(+inp.ts > 0) && !!inp.loads && +inp.loads.skew > 0;
  function noSlab(df, inp, g) {
    const FG = W.PSBLldfFG;
    if (!df || df.isNext || df.fg || df.pci || df.ns || !noSlabOn(inp) || (inp.pcine && !isSpread(inp)) || (g && g.isNext) || (FG && FG.isFG && FG.isFG(g))) return df;
    const SL = W.SharedLLDF, kv = SL && SL.KG_SIMPLE_BY ? SL.KG_SIMPLE_BY.k.v : 0.85, skM = 1, skV = 1 + 0.20 * kv * Math.tan(df.th * Math.PI / 180);
    return Object.assign({}, df, { skM, skV, dfm: df.dfmRaw * skM, dfv: df.dfvRaw * skV, ns: { kv, rM0: df.skM, cV0: df.skV } });
  }
  function adjust(df0, inp, g, cp) {
    if (!applies(df0, inp, g)) return noSlab(df0, inp, g);
    if (isSpread(inp) || spreadBox(inp, g)) return adjustBC(df0, inp, g, cp);
    const SL = W.SharedLLDF, q = inp.lever, ext = !!df0.ext, Nb = q.Nb;
    const isExtJ = j => j === 0 || j === Nb - 1;
    const j = ext ? q.j : (isExtJ(q.j) ? q.jInt : q.j);
    if (!(j >= 0 && j < Nb) || isExtJ(j) !== ext) return df0;
    const de = +inp.loads.de || 0, p = { type: 'k', L: +inp.L, spans: [+inp.L], ts: +inp.ts, depth: g.h, skew: 0, skewV: null, OL: q.OL, OR: q.OR,
      rL: q.rL, rR: q.rR, Nb, spacings: q.spacings.slice(), I: g.I, A: g.A, eg: df0.eg, n: cp.Ecg / cp.Ecd, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [],
      ...(q.pedLane ? { pedLane: true } : {}) };
    // the exterior line's own traffic face from its d_e (the engine's input: the cross-section's, RIDOT's case, or the entered value)
    if (ext && j === 0) p.rL = p.OL - de; else if (ext && j === Nb - 1) p.rR = p.OR - de;
    if (Math.abs(SL.memberSpacing(p, j) - (+inp.S)) > 1e-9 || SL.inputErrors(p).length) return df0;
    const geo = SL.geometry(p), Kg = p.n * (p.I + p.A * p.eg * p.eg), md = SL.memberDF(p, geo, Kg, NOSKEW, j), u = md.u || md;   // u: without the pedestrian lane (RIDOT case 2 lever rule)
    const skM = df0.skM, skV = df0.skV, wc = L => (L ? SL.steps.withC(p, geo, j, L) : null);
    const sh = { method: md.method, NL: geo.NL, laneW: geo.laneW, roadway: geo.roadway, twoHalf: geo.twoHalf, Wdeck: geo.Wdeck,
      eng: { dfm: df0.dfm, dfv: df0.dfv, rigid: df0.rigid, rigidNL: df0.rigidNL, dfmRaw: df0.dfmRaw, dfvRaw: df0.dfvRaw } };
    const geoRec = { Wdeck: geo.Wdeck, roadway: geo.roadway, NL: geo.NL, laneW: geo.laneW, twoHalf: geo.twoHalf, beamW: geo.beamW };
    const out = Object.assign({}, df0, { sh });
    if (!ext) {
      const e = md.emp, lvI = md.lvUsed || md.n3info;
      Object.assign(out, { m1: md.r.mom1, m2: md.r.mom2, v1: md.r.shr1, v2: md.r.shr2, lever: 0, eM: 0, eV: 0, rigid: 0, rigidNL: 0, rigid1: 0 });
      if (lvI) out.lv = { rule: md.tooWide ? 'S > 16 ft' : 'N_b = 3', n3: Nb === 3, wide: !!md.tooWide, j, ext: false, S: +inp.S, l1: wc(lvI.lv1), l2: wc(lvI.lv2), p, geo: geoRec,
        eq: { m1: e.mom1, m2: e.mom2, v1: e.shr1, v2: e.shr2 } };
    } else {
      const e = u.emp, rig = u.rig, lever = u.lever1 ? u.lever1.df : 0, rigid1 = rig.trials && rig.trials.length ? rig.trials[0].g : 0;
      let tM = md.mE, tV = md.vE;   // the two-or-more-lanes term: e g_interior, or (N_b = 3 / S > 16 ft) the lever rule (with the pedestrian lane where RIDOT asks)
      Object.assign(out, { m1: e.mom1, m2: e.mom2, v1: e.shr1, v2: e.shr2, lever, eM: u.eM, eV: u.eV, rigid: rig.g, rigidNL: rig.nLoaded, rigid1 });
      if (md.lvUsed || md.n3info) {
        const lv2 = (md.lvUsed || md.n3info).lv2, tM0 = u.eM * e.mom2, tV0 = u.eV * e.shr2;
        out.lv = { rule: md.tooWide ? 'S > 16 ft' : 'N_b = 3', n3: Nb === 3, wide: !!md.tooWide, j, ext: true, S: +inp.S, l1: wc(u.lever1), l2: wc(lv2), p, geo: geoRec, tM0, tV0, tM, tV };
      }
      if (de < -1.0 - 1e-12) {
        const eM0 = 0.77 + de / 9.1, eV0 = 0.6 + de / 10, base = out.lv ? null : { m: Math.max(eM0 * e.mom2, lever, rig.g), v: Math.max(eV0 * e.shr2, lever, rig.g) };
        out.deLim = { de0: de, de: -1.0, eM0, eV0, dfm0: base ? base.m * skM : df0.dfm, dfv0: base ? base.v * skV : df0.dfv };
      }
      if (inp.rigidX && Array.isArray(inp.rigidX.x)) out.rigidX = { Xext: rig.Xext, sumX2: rig.sumX2, xbar: geo.xc, x: geo.pos.slice(), g: j + 1, laneW: geo.laneW,
        trials: rig.trials.map(t => ({ NL: t.n, sumE: t.sumE, r: t.g })), engine: { rigid: df0.rigid, rigidNL: df0.rigidNL, dfm: df0.dfm, dfv: df0.dfv } };
      out.dfmRaw = Math.max(tM, lever, rig.g); out.dfvRaw = Math.max(tV, lever, rig.g);
      out.dfm = out.dfmRaw * skM; out.dfv = out.dfvRaw * skV;
      return out;
    }
    out.dfmRaw = Math.max(out.m1, out.m2); out.dfvRaw = Math.max(out.v1, out.v2);
    out.dfm = out.dfmRaw * skM; out.dfv = out.dfvRaw * skV;
    return out;
  }

  /* LLSH-BC: a spread box beam as cross-section type (b) / (c) of Table 4.6.2.2.1-1 (shared/lldf.js memberDF, type 'bc'): interior Tables
     4.6.2.2.2b-1 / 4.6.2.2.3a-1 (S > 18 ft: the lever rule); exterior Tables 4.6.2.2.2d-1 / 4.6.2.2.3b-1, one lane the lever rule (m = 1.2),
     two or more lanes e g_interior with e_M = 0.97 + d_e / 28.5, e_V = 0.80 + d_e / 10 (d_e not less than 0); no rigid-section check (it is
     for steel beam-slab bridges, C4.6.2.2.2d). Skew: r_M = min(1.0, 1.05 − 0.25 tanθ) (Table 4.6.2.2.2e-1, types b, c) and
     c_V = 1 + √(L d / 12) / (6 S) tanθ (Table 4.6.2.2.3c-1, types b, c), S this girder line's own spacing. d = the beam depth h. */
  function adjustBC(df0, inp, g, cp) {
    const SL = W.SharedLLDF, q = inp.lever, ext = !!df0.ext, Nb = q.Nb;
    const isExtJ = j => j === 0 || j === Nb - 1;
    const j = ext ? q.j : (isExtJ(q.j) ? q.jInt : q.j);
    if (!(j >= 0 && j < Nb) || isExtJ(j) !== ext) return df0;
    const de = +inp.loads.de || 0, th = Math.min(Math.abs(+inp.loads.skew || 0), 60);
    const p = { type: 'bc', L: +inp.L, spans: [+inp.L], ts: +inp.ts, depth: +g.h, skew: th, skewV: null, OL: q.OL, OR: q.OR, rL: q.rL, rR: q.rR, Nb,
      spacings: q.spacings.slice(), I: 0, A: 0, eg: 0, n: 1, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [] };   // no pedLane: RIDOT's case 2 (engine/ridotsw.js pedAdjust) adds the pedestrian lane to the lever rule after
    if (ext && j === 0) p.rL = p.OL - de; else if (ext && j === Nb - 1) p.rR = p.OR - de;
    if (Math.abs(SL.memberSpacing(p, j) - (+inp.S)) > 1e-9 || SL.inputErrors(p).length) return df0;
    const geo = SL.geometry(p), sk = SL.skewFactors(p, geo, null), md0 = SL.memberDF(p, geo, null, NOSKEW, j), md = SL.memberDF(p, geo, null, sk, j);
    const skM = sk.scfM, skV = md.fV;
    const sh = { method: md.method, type: 'bc', ...(isSpread(inp) ? {} : { ctbc: { b: +g.w, S: +inp.S } }), ...(inp.pcine ? { pcine: true } : {}), NL: geo.NL, laneW: geo.laneW, roadway: geo.roadway, twoHalf: geo.twoHalf, Wdeck: geo.Wdeck,
      eng: { dfm: df0.dfm, dfv: df0.dfv, rigid: df0.rigid, rigidNL: df0.rigidNL, dfmRaw: df0.dfmRaw, dfvRaw: df0.dfvRaw, skM: df0.skM, skV: df0.skV } };
    const out = Object.assign({}, df0, { sh, skM, skV, th, lever: 0, eM: 0, eV: 0, rigid: 0, rigidNL: 0, rigid1: 0 });
    delete out.lv; delete out.rigidX; delete out.deLim;
    // df.bc: what the worked steps (engine/worked.js, SharedLLDF.steps.other) and the Loads & LLDF card read
    out.bc = { p, geo, sk, md, d: +g.h, S: +inp.S, L: +inp.L, th, tooWide: !!md.tooWide, sp: md.sp, fV: md.fV, j };
    const r = md0.r;
    if (!ext) {
      Object.assign(out, { m1: r.mom1, m2: r.mom2, v1: r.shr1, v2: r.shr2 });
      out.dfmRaw = Math.max(out.m1, out.m2); out.dfvRaw = Math.max(out.v1, out.v2);
    } else {
      const l1 = md0.lever1 ? md0.lever1.df : 0;
      Object.assign(out, { m1: md0.sp.mom1, m2: md0.sp.mom2, v1: md0.sp.shr1, v2: md0.sp.shr2, lever: l1, eM: md0.eM, eV: md0.eV, tM: md0.mE, tV: md0.vE, deBC: md0.de });
      out.dfmRaw = Math.max(l1, md0.mE); out.dfvRaw = Math.max(l1, md0.vE);
    }
    out.dfm = out.dfmRaw * skM; out.dfv = out.dfvRaw * skV;
    return out;
  }
  /* nsNote(df): TS0's text on the Loads & LLDF tab / report ('' when it does not apply) */
  const nsNote = df => (df && df.ns ? `No deck slab (t_s = 0) on a skewed bridge (θ = ${df.th.toFixed(1)}°): the slab stiffness term K_g / (12 L t_s³) of the skew factors has no value, so no skew reduction is taken on the moment factor (r_M = 1.0; Table 4.6.2.2.2e-1 not applied), and the shear correction takes the constant ${df.ns.kv.toFixed(2)} of Table 4.6.2.2.1-3, type (k), for (12 L t_s³ / K_g)^0.3: c_V = 1 + 0.20 (${df.ns.kv.toFixed(2)}) tanθ = ${df.skV.toFixed(4)} (Table 4.6.2.2.3c-1; AASHTO LRFD 10th Ed.).` : '');
  /* note(df): the text of the Loads & LLDF tab / report (where the factors come from) */
  function note(df) {
    const s = df && df.sh; if (!s) return '';
    if (s.type === 'bc') return `${s.ctbc ? `Box beam set spread: this girder line's spacing S = ${s.ctbc.S.toFixed(3)} ft is more than the beam width b = ${s.ctbc.b.toFixed(1)} in + 6 in, so the boxes are spread, not adjacent (CTBC, 2026-12-17; butted boxes, S ≤ b + 6 in, take types (f) / (g)). ` : ''}Spread box beam: cross-section type (b) / (c) of Table 4.6.2.2.1-1 (AASHTO LRFD 10th Ed.)${s.pcine ? ', the 8½ in flange and the closure concrete between the beams taken as the deck (PCINE-BOX)' : ''}, from the suite's shared live-load distribution engine (shared/lldf.js, as the LLDF app), on the real girder lines, overhangs and traffic faces: method ${s.method}. ` +
      `Interior: Tables 4.6.2.2.2b-1 / 4.6.2.2.3a-1 (d = the box depth h; S > 18 ft: the lever rule); exterior: one lane the lever rule (m = 1.2), two or more lanes e g_interior with e_M = 0.97 + d_e/28.5, e_V = 0.80 + d_e/10 (d_e not less than 0; Tables 4.6.2.2.2d-1 / 4.6.2.2.3b-1); no rigid-section check (C4.6.2.2.2d: steel beam-slab bridges). ` +
      `N_L = ${s.NL} design lane${s.NL === 1 ? '' : 's'} from the clear roadway w = ${s.roadway.toFixed(2)} ft (Art. 3.6.1.1.1). Skew: r_M = min(1.0, 1.05 − 0.25 tanθ) (Table 4.6.2.2.2e-1), c_V = 1 + √(L d/12)/(6 S) tanθ with this girder line's own S (Table 4.6.2.2.3c-1). ` +
      (s.pcine ? '' : `The moved engine's type (k) factors (not used; before LLSH-BC spread boxes took type (k)): DF_M = ${s.eng.dfm.toFixed(4)}, DF_V = ${s.eng.dfv.toFixed(4)}.`);
    return `Distribution factors of this girder line from the suite's shared live-load distribution engine (shared/lldf.js, as the LLDF app and the Steel Bridge app; AASHTO LRFD 10th Ed. Art. 4.6.2.2), on the real girder lines, overhangs and traffic faces: method ${s.method}. ` +
      `N_L = ${s.NL} design lane${s.NL === 1 ? '' : 's'} from the clear roadway w = ${s.roadway.toFixed(2)} ft (Art. 3.6.1.1.1: INT(w/12)${s.twoHalf ? '; 20 to 24 ft: two lanes, each w/2' : ''}); the lever rule and the rigid section load 1 to N_L lanes. ` +
      'The skew factors r_M and c_V use this girder line\'s own spacing S (Tables 4.6.2.2.2e-1, 4.6.2.2.3c-1).';
  }
  W.PSBLldfShared = { adjust, applies, note, isSpread, spreadBox, noSlab, noSlabOn, nsNote };
})();
