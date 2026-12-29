/* apps/ps-bridge/ui/extcap.js — the exterior girder's load-carrying capacity against the interior girder's (window.PSBExtCap; XCAP-PS,
   2026-12-29, engineer: "Per foot of width. Yep, agreed. Yeah, let's make that change"; CLAUDE.md §4). The Steel Bridge app's
   apps/steel-bridge/ui/extcap.js (SBEXC) for prestressed beams: the same card, table, statuses and texts. AASHTO LRFD 10th Ed. Art. 2.5.2.7.1
   (p. 2-14; paraphrased): unless a future widening is virtually inconceivable, an exterior beam's load-carrying capacity is not less than an interior
   beam's. Art. 4.6.2.2.1 (p. 4-33) repeats it as a resistance, whatever the method of analysis.
   What is compared: the BEAM (BEAM below: the section, strands, girder concrete and stirrups). The exterior girder type's beam is put in the
   interior girder's place: that line's deck and effective deck width, loads, spans and deck bars over the pier, because after a widening the
   exterior girder has them. So only the beam differs, and today's narrower exterior deck width does not count against it.
   Nothing new is calculated for a moment resistance: both beams go through the engine (PSBHoldDown.compute) with the interior girder's inputs:
     positive moment   φM_n of R.flexFull at the engine's stations with a positive interior M_u;
     negative moment   φM_n of the pier section, R.cont.phiMnN (a span made continuous);
     shear             φ_vV_n(x) of vn(): the engine's own expressions (pbd-compute.js shear / shearDiag, β by engine/shear-sp.js) at a station x for a
                       given M_u and V_u, here the interior girder's for both beams (the resistance depends on them through ε_s). With a
                       beam's own M_u and V_u it is the engine's φV_n (tests/engine/psbridge-extcap.test.mjs, every station).
   The result: the smallest φM_n,ext / φM_n,int over the positive moment stations, at the pier, and φ_vV_n,ext / φ_vV_n,int; ≥ 1.0.
   ADJACENT beams (box beams, deck slabs and deck beams, NEXT beams; both types): the capacities per foot of beam width, φM_n/b and φ_vV_n/b, so that a
   narrower exterior beam (e.g. 3 ft beside 4 ft) is not counted against: it carries a narrower strip of deck and load. It is worked with
   b_ext/b_int of the interior girder's line loads, M_u, V_u, entered deck width and deck bars over the pier (narrow()).
   check(P, k) → null (type k is on no exterior line, or its span has no interior line);
     { k, label, ext: [lines], same: true, ints } when its beam is that of every interior type (met without a calculation);
     { k, label, ext, pairs: [{ k, g, err | per, bi, be, rows, v, gp, gn, gv, miss, ok, k… }], ok, gov } else. A row: { x, Mu | Vu, i, e, k },
     i / e the interior / exterior resistance in kip-ft or kip (per foot of width when per).
   list(P) → one entry per exterior girder type with a beam of its own (the Summary, the check summary column and the Report count it once).
   A result under 1.0 is REVIEW, not FAIL: the article leaves out bridges that will not be widened, which is the engineer's judgement. Never part
   of a D/C, a rating or Auto design. Classic script; the engine results only through resOf (the page sets its cell cache). */
(function () {
  'use strict';
  const W = window, REF = 'AASHTO LRFD 10th Ed. Art. 2.5.2.7.1', A10 = 'AASHTO LRFD 10th Ed. ', TOL = 1e-6, BR = () => W.PSBBridge, St = () => W.SharedSteps;
  const f = (v, d) => (typeof v === 'number' && isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'), nm = g => 'G' + g, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const J = v => JSON.parse(JSON.stringify(v));
  const XC = { REF, resOf: inp => { try { return W.PSBHoldDown.compute(J(inp)); } catch (e) { return { error: e.message }; } } };   // index.html: cellR (its cache)
  /* ---------- the beam: the inputs of a girder type that go with the beam itself (base keys, engine/fields.js); every other input is the interior girder's ---------- */
  const BEAM = { top: ['girder', 'cust', 'ovr', 'pcjT65', 'pcjGrind', 'rows', 'harp', 'str'], mat: ['fci', 'fc', 'wc', 'wcLoad', 'VS', 'ti'], opt: ['stirAv', 'fy', 'sEnd', 'endZoneLen', 'sInt'] };
  const nv = v => (v === '' || v == null || typeof v === 'boolean' || !isFinite(+v) ? v : +v);
  const flat = o => { const q = {}; Object.keys(o || {}).sort().forEach(k => { q[k] = nv(o[k]); }); return q; };
  /* beamOf(b): the beam of the inputs b in one form: the entered section only when 'Custom', the property overrides only when on, the straight rows
     with strands (debonding only with a number and a length), the draped strands only when there are any */
  function beamOf(b) {
    const h = b.harp || {}, pick = (o, ks) => flat(Object.fromEntries(ks.map(k => [k, (o || {})[k]])));
    return { girder: b.girder, cust: b.girder === 'Custom' ? flat(b.cust) : 0, ovr: b.ovr && b.ovr.on ? flat(b.ovr) : 0, pcj: [b.pcjT65 === true, b.pcjGrind === true],
      rows: (b.rows || []).filter(r => r && +r.n > 0).map(r => { const d = +r.nd > 0 && +r.dbnd > 0; return [+r.n, +r.y, d ? Math.min(+r.nd, +r.n) : 0, d ? +r.dbnd : 0, r.pos || '']; }), harp: +h.n > 0 ? flat(h) : 0, str: flat(b.str),
      mat: pick(b.mat, BEAM.mat), opt: pick(b.opt, BEAM.opt) };
  }
  const sameBeam = (P, a, b) => a === b || JSON.stringify(beamOf(BR().effBase(P, a))) === JSON.stringify(beamOf(BR().effBase(P, b)));
  /* withBeam(P, kI, k): the project with the beam of type k on type kI (its loads, deck, lines and demands kept) */
  function withBeam(P, kI, k) {
    const b = BR().effBase(P, kI), e = BR().effBase(P, k);
    BEAM.top.forEach(q => { if (e[q] === undefined) delete b[q]; else b[q] = e[q]; }); ['mat', 'opt'].forEach(o => BEAM[o].forEach(q => { b[o] = b[o] || {}; if ((e[o] || {})[q] !== undefined) b[o][q] = e[o][q]; }));
    return Object.assign({}, P, { types: P.types.map((T, i) => (i === kI ? Object.assign({}, T, { ovr: BR().diffOvr(P.base, b) }) : T)) });
  }
  /* linesOf(P, k): the exterior lines of type k and every girder type of its span that has an interior line ({ k, g, lines }: g the interior line
     of that type with the largest girder spacing, the first of equal ones); null when there is nothing to compare */
  function linesOf(P, k) {
    const B = BR(), nb = P && P.xs ? Math.round(+P.xs.nb) : 0; if (!B || !B.hasTypes(P) || !(nb >= 3) || !P.types[k]) return null;
    const isE = g => g === 1 || g === nb, s = P.types[k].span, ext = B.typeLines(P, k).filter(isE); if (!ext.length) return null;
    const S = g => W.PSBDesign.lineS(P, g);
    const ints = P.types.map((T, i) => { const L = T.span === s ? B.typeLines(P, i).filter(g => !isE(g)) : []; return L.length ? { k: i, g: L.reduce((a, g) => (S(g) > S(a) + 1e-9 ? g : a), L[0]), lines: L } : null; }).filter(Boolean);
    return ints.length ? { ext, ints } : null;
  }
  /* ---------- one pair ---------- */
  /* adjWidth(inp, S): the beam width b (in) of a beam of the adjacent kinds (box, deck slab, deck beam; NEXT: its flange), else null; S true: also
     null for a box placed as a spread box beam at the spacing of inp (engine/lldf-shared.js spreadBox). Both beams of a pair are taken as
     adjacent when the interior girder is (a narrower exterior beam at the interior spacing leaves a gap that is not there on the bridge) */
  function adjWidth(inp, S) {
    const g = W.girderGross(inp), FG = W.PSBLldfFG, SH = W.PSBLldfShared; if (g.isNext) return +g.btf;
    if (!(FG && FG.isFG && FG.isFG(g)) || (S && SH && SH.spreadBox && SH.spreadBox(inp, g))) return null; return +g.w || +g.btf;
  }
  /* narrow(inp, r): the inputs of an adjacent beam r = b_ext/b_int times as wide as the interior one: r of its line loads, entered deck width, deck
     bars over the pier and imported demands (the strip of deck it carries; its own weight and topping follow its own width in the engine) */
  function narrow(inp, r) {
    if (Math.abs(r - 1) < 1e-12) return inp; const o = J(inp), L = o.loads || {};
    ['wNC', 'wBar', 'wDW'].forEach(q => { if (isFinite(+L[q])) L[q] = +L[q] * r; }); (L.diaph || []).forEach(d => { d.P = +d.P * r; });
    if (o.ut) Object.keys(o.ut).forEach(q => { if (typeof o.ut[q] === 'number') o.ut[q] *= r; });
    if (o.beffAuto === false && +o.beff > 0) o.beff = +o.beff * r; if (o.cont && +o.cont.As > 0) o.cont.As = +o.cont.As * r;
    if (o.external) (o.external.stations || []).forEach(s => Object.keys(s).forEach(q => { if (/^[MV]_/.test(q) && typeof s[q] === 'number') s[q] *= r; }));
    return o;
  }
  const flexAt = (inp, R, x) => (W.PSBStrComp && W.PSBStrComp.on(inp) ? W.PSBStrComp.flexure : W.flexure)(inp, R.g, R.cp, R.ss, x, R.fpe);
  /* vn(inp, R, x, MuG, Vu): the shear resistance of the beam of (inp, R) at x (ft) for the moment MuG (kip-in) and the shear Vu (kip): the engine's
     expressions, as a design station of its R.shear */
  function vn(inp, R, x, MuG, Vu) {
    const g = R.g, cp = R.cp, ss = R.ss, L = R.L, m = inp.mat, fc = +m.fc, xm = Math.min(x, L - x), ramp = cl(xm * 12 / ss.lt, 0, 1), F = flexAt(inp, R, x);
    const dv = Math.max(F.dp - F.a / 2, 0.9 * F.dp, 0.72 * cp.hc), Vp = xm < ss.hp.frac * L && ss.nh > 0 ? ss.AsHarp * R.fpe * ramp * ss.slope : 0, Mu = Math.max(MuG, Math.abs(Vu - Vp) * dv);
    const Aps = ss.at(x).Aps, fpo = 0.7 * (+inp.str.fpu) * ramp, num = Mu / dv + Math.abs(Vu - Vp) - Aps * fpo, den = +inp.str.Ep * Aps, esRaw = num / den, Act = R.shear[0].Act;
    const es = cl(esRaw < 0 ? num / (den + cp.Ecg * Act) : esRaw, -0.40e-3, 6e-3), sProv = xm <= +inp.opt.endZoneLen * L ? +inp.opt.sEnd : +inp.opt.sInt, Av = +inp.opt.stirAv, fy = +inp.opt.fy;
    const bq = W.PSBShearSp ? W.PSBShearSp.beta(es, dv, sProv, Av, fy, fc, g.bw) : null, beta = bq ? bq.beta : 4.8 / (1 + 750 * es), theta = 29 + 3500 * es, cot = 1 / Math.tan(theta * Math.PI / 180);
    const Vc = 0.0316 * beta * Math.sqrt(fc) * g.bw * dv, Vs = Av * fy * dv * cot / sProv, Vn = Math.min(Vc + Vs + Vp, 0.25 * fc * g.bw * dv + Vp), phiV = R.phiV;
    return { x, isBearing: false, dv, Vu, Vp, Mu, MuG, es, esRaw, esRecomp: esRaw < 0, Act, beta, theta, cot, Vc, Vs, Vn, sProv, bq, phiVn: phiV * Vn, dc: Vu / (phiV * Vn) };
  }
  const small = (L, wt) => L.reduce((a, q) => (!a || q.k < a.k - TOL || (Math.abs(q.k - a.k) <= TOL && wt(q) > wt(a)) ? q : a), null);   // the smallest ratio; equal ones: the largest demand
  function pair(P, k, I) {
    const D = W.PSBDesign, out = { k: I.k, g: I.g, lines: I.lines }, ia = D.cellInputs(P, I.k, I.g), A = XC.resOf(ia); if (A.error) return { ...out, err: `the interior girder: ${A.error}` };
    const ie0 = D.cellInputs(withBeam(P, I.k, k), I.k, I.g), bi = adjWidth(ia, true), be = adjWidth(ie0), per = bi > 0 && be > 0, r = per ? be / bi : 1, ie = narrow(ie0, r), B = XC.resOf(ie); if (B.error) return { ...out, err: `the exterior girder in its place: ${B.error}` };
    const ui = per ? bi / 12 : 1, ue = per ? be / 12 : 1; let miss = 0; const rows = [], v = [], neg = [], L = A.L;   // the resistances per beam, or per foot of width
    const put = (T, q, i, e) => { if (!(i > 0)) return; if (!isFinite(e)) { miss++; return; } T.push({ ...q, i: i / ui, e: e / ue, k: (e / ue) / (i / ui) }); };
    A.flexFull.forEach(a => { if (!(a.Mu > 1e-6)) return; const b = B.flexFull.find(q => Math.abs(q.x - a.x) < 1e-6);
      if (b) put(rows, { x: a.x, Mu: a.Mu / 12 / ui }, a.phiMn / 12, b.phiMn / 12); });
    if (A.cont && !A.cont.error && A.cont.phiMnN > 0) { if (B.cont && B.cont.phiMnN > 0) put(neg, { x: A.cont.pier && A.cont.pier.side === 'left' ? 0 : L, Mu: A.cont.MuN / 12 / ui }, A.cont.phiMnN / 12, B.cont.phiMnN / 12); else miss++; }
    // shear: the interior girder's design stations, its analysis stations between them and both sides of the end of either beam's end-zone stirrups
    const ds = A.shear.filter(s => !s.isBearing), x0 = Math.min(...ds.map(s => s.x)), G = A.grid, near = x => G.reduce((b, q) => (Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b), G[0]), SD = A.shearDiag;
    const VuAt = x => { const j = SD.findIndex(q => q.x >= x - 1e-9); if (j <= 0) return SD[Math.max(j, 0)].Vu; const a = SD[j - 1], b = SD[j]; return a.Vu + (x - a.x) / (b.x - a.x) * (b.Vu - a.Vu); };
    const st = ds.map(s => ({ x: s.x, Vu: s.Vu, Mu: near(s.x).Mu })), add = (x, Vu, Mu) => { if (x < x0 - 1e-9 || x > L - x0 + 1e-9 || st.some(q => Math.abs(q.x - x) < 1e-6)) return; st.push({ x, Vu, Mu }); };
    SD.forEach((q, i) => add(q.x, q.Vu, G[i].Mu)); [ia, ie].forEach(q => { const z = (+q.opt.endZoneLen || 0) * L; if (z > 0 && z < L / 2 - 0.05) [z - 0.01, z + 0.01, L - z - 0.01, L - z + 0.01].forEach(x => add(x, VuAt(x), near(x).Mu)); });
    st.sort((a, b) => a.x - b.x).forEach(s => { const a = vn(ia, A, s.x, s.Mu, s.Vu), b = vn(ie, B, s.x, s.Mu * r, s.Vu * r); put(v, { x: s.x, Vu: s.Vu / ui, a, b }, a.phiVn, b.phiVn); });
    const gp = small(rows, q => q.Mu), gn = small(neg, q => q.Mu), gv = small(v, q => q.Vu), Z = [gp, gn, gv].filter(Boolean), mx = (Q, h) => Q.reduce((m, q) => Math.max(m, h(q)), 0), kk = Z.length ? Math.min(...Z.map(q => q.k)) : NaN;
    return { ...out, per, bi, be, r, ia, ie, A, B, rows, neg, v, gp, gn, gv, miss, kmin: kk, ok: Z.length > 0 && !miss && kk >= 1 - TOL, dcP: mx(rows, q => q.Mu / q.e), dcN: mx(neg, q => q.Mu / q.e), dcV: mx(v, q => q.Vu / q.e) };
  }
  /* the results are kept for the last project states (not the line shown, the project's names or the display choices) */
  const CACHE = new Map(), keyOf = P => JSON.stringify(Object.assign({}, P, { design: undefined, project: undefined, notices: undefined }));
  function check(P, k) {
    const L = linesOf(P, k); if (!L) return null;
    const oth = L.ints.filter(I => !sameBeam(P, k, I.k)), base = { k, label: P.types[k].label, span: P.types[k].span, ext: L.ext, ints: L.ints };
    if (!oth.length) return { ...base, same: true, ok: true };
    const key = keyOf(P); let M = CACHE.get(key); if (!M) { M = new Map(); CACHE.set(key, M); while (CACHE.size > 4) CACHE.delete(CACHE.keys().next().value); }
    if (M.has(k)) return M.get(k);
    const pairs = oth.map(I => { let r; try { r = pair(P, k, I); } catch (e) { r = { k: I.k, g: I.g, lines: I.lines, err: 'Calculation error: ' + (e && e.message) }; } return { ...r, label: P.types[I.k].label }; });
    const R = { ...base, same: false, pairs, ok: pairs.every(p => !p.err && p.ok), gov: pairs.filter(p => !p.err).reduce((a, p) => (!a || p.kmin < a.kmin ? p : a), null) };
    M.set(k, R); return R;
  }
  /* list(P): the Summary's, the check summary column's and the Report's entries (Steel: report/summary.js xcapOf): one per exterior girder type
     with a beam of its own; [] when there is none */
  function list(P) {
    if (!BR() || !BR().hasTypes(P)) return [];
    return P.types.map((T, k) => check(P, k)).filter(R => R && !R.same).map(R => { const w = gov(R);
      return { k: R.k, g: R.ext[0], label: R.label, st: R.ok ? 'pass' : 'review', ok: R.ok, value: value(R), check: 'Art. 2.5.2.7.1: exterior girder capacity not less than the interior girder\'s', loc: line(R), step: w ? `xc.${w.p.k}.${w.q}.k` : null, w, R }; });
  }
  /* ---------- what the tab, the Summary and the Report show (texts as the Steel Bridge app's) ---------- */
  const TITLE = 'Exterior girder capacity (Art. 2.5.2.7.1)', LAB = { gp: 'Moment, positive', gn: 'Moment, negative (pier)', gv: 'Shear' };
  const who = R => `${R.label} (${R.ext.map(nm).join(', ')})`, whoI = p => `${p.label} (${nm(p.g)})`;
  const unit = (k, per) => (k === 'gv' ? 'kip' : 'kip-ft') + (per ? '/ft' : '');
  /* gov(R): the governing pair and its governing resistance { p, q: 'gp' | 'gn' | 'gv' } */
  const gov = R => (R.gov && isFinite(R.gov.kmin) ? { p: R.gov, q: ['gp', 'gn', 'gv'].filter(q => R.gov[q]).sort((a, b) => R.gov[a].k - R.gov[b].k)[0] } : null);
  const value = R => (R.same ? 'same girder' : R.gov ? f(R.gov.kmin, 3) : '—');
  function line(R) {
    if (R.same) return `${who(R)} has the same section, strands, concrete and stirrups as the interior girders.`;
    const e = R.pairs.find(p => p.err); if (e) return `${who(R)} against ${whoI(e)}: not evaluated (${e.err})`;
    const w = gov(R); if (!w) return `${who(R)}: not evaluated (no station)`; const p = w.p, q = p[w.q];
    return `${who(R)} against ${whoI(p)}: ${LAB[w.q].toLowerCase()}, x = ${f(q.x, 2)} ft, ${f(q.e, 1)} ${q.k >= 1 - TOL ? '≥' : '<'} ${f(q.i, 1)} ${unit(w.q, p.per)}${p.per ? ' of beam width' : ''}${p.miss ? `; ${p.miss} location(s) not evaluated` : ''}`;
  }
  /* steps(p, R): the worked steps of one pair: for each governing location the two resistances and their ratio. ids xc.<interior type>.<gp|gn|gv>.<i|e|k> */
  function steps(p, R) {
    const w = St().work('xc.' + p.k), n = (x, d) => St().n(x, d), out = [];
    ['gp', 'gn', 'gv'].forEach(k => { const q = p[k]; if (!q) return; const sh = k === 'gv', at = `x = ${f(q.x, 2)} ft`, Y = sh ? 'V' : 'M', n0 = w.steps.length, un = sh ? (p.per ? 'kip/ft' : 'kip') : p.per ? 'kip-ft/ft' : 'kip-ft';
      [['i', `Interior girder ${nm(p.g)}`, 'int', p.bi], ['e', `The beam of ${R.ext.map(nm).join(', ')} in the place of ${nm(p.g)}`, 'ext', p.be]].forEach(([s, t, sb, b]) => { const bf = p.per ? b / 12 : 1, full = q[s] * bf;   // full: kip-ft or kip per beam
        w.add({ id: `${k}.${s}`, label: `${t}: ${sh ? 'shear' : 'moment'} resistance${p.per ? ' per foot of beam width' : ''}, ${at}`, sym: `${Y}_{r,${sb}}`,
          eq: sh ? (p.per ? '\\frac{\\phi_{v}V_{n}}{b}' : '\\phi_{v}V_{n}') : p.per ? '\\frac{\\phi M_{n}}{12\\,b}' : '\\frac{\\phi M_{n}}{12}',
          sub: sh ? (p.per ? `\\frac{${n(full, 1)}}{${n(bf, 3)}}` : '') : p.per ? `\\frac{${n(full * 12, 0)}}{12(${n(bf, 3)})}` : `\\frac{${n(full * 12, 0)}}{12}`, value: q[s], unit: un, d: sh || p.per ? 1 : 1, ref: A10 + (sh ? 'Art. 5.7.3.3' : k === 'gn' ? 'Art. 5.6.3.2, 5.12.3.3' : 'Art. 5.6.3.2'),
          note: `${sh ? 'φ_vV_n' : 'φM_n (kip-in)'} worked below${s === 'e' ? `, with the interior girder's deck width, loads and ${sh ? 'M_u and V_u' : 'spans'}${p.per && Math.abs(p.r - 1) > 1e-9 ? ` × b_ext/b_int = ${n(p.r, 4)}` : ''}` : ''}.${p.per ? ` b = ${n(b, 2)} in, the beam width.` : ''}` }); });
      w.add({ id: `${k}.k`, label: `${LAB[k]}: the exterior girder's beam against the interior girder's${p.per ? ', per foot of beam width' : ''}`, sym: `k_{${Y}}`, eq: `\\frac{${Y}_{r,ext}}{${Y}_{r,int}}`, sub: `\\frac{${n(q.e, 1)}}{${n(q.i, 1)}}`, value: q.k, unit: '', d: 3, ref: REF, note: q.k >= 1 - TOL ? '≥ 1.0: OK, not less than the interior girder.' : '< 1.0: less than the interior girder: for review (the article excepts a bridge that will not be widened).' });
      out.push({ k, q, steps: w.steps.slice(n0) }); });
    return out;
  }
  /* worked(p, k, s): the full steps of a resistance at the governing location of k (s 'i': the interior girder's beam, 'e': the exterior one's in its
     place): the Flexure and Shear tabs' own steps (engine/worked-strength.js) with the engine's values at that section; ids xc.<type>.<k>.w<s>.<id> */
  function worked(p, k, s) {
    const q = p[k], inp = s === 'i' ? p.ia : p.ie, R = s === 'i' ? p.A : p.B, PS = W.PSBWorkedStrength, L = R.L, pre = `xc.${p.k}.${k}.w${s}.`, n = (x, d) => St().n(x, d); let S;
    const own = s === 'e' && p.per && Math.abs(p.r - 1) > 1e-9;
    if (k === 'gn') { const T = PS.flexure(inp, R).steps, a = T.findIndex(z => z.id === 'fx.pier.d'), b = T.findIndex(z => z.id === 'fx.pier.phiMn'); S = T.slice(a, b + 1); }
    else if (k === 'gp') {
      const xe = cl(Math.min(q.x, L - q.x), R.ss.lt / 12, L / 2), F = Object.assign(flexAt(inp, R, xe), { x: xe }), T = PS.flexure(inp, Object.assign({}, R, { L: 2 * xe, fMid: F })).steps;
      S = T.slice(T.findIndex(z => z.id === 'fx.b1'), T.findIndex(z => z.id === 'fx.phiMn') + 1).map(z => ({ ...z, label: z.label.replace(/ at midspan/g, ` at x = ${f(q.x, 2)} ft`) }));
      // 5.9.4.3.2: strands not developed at the section: the engine solves the section from their developed tension (the Flexure tab, midspan, does not need these)
      if (F.devGov && !F.sc) { const ss = R.ss, D = ss.devForce(xe, F.fpsFull, R.fpe), hf = +inp.ts > 0, fcd = hf ? +inp.mat.fcd : +inp.mat.fc, at = i => S.findIndex(z => z.id === i);
        const T0 = { id: 'fx.T', label: `Tension the strands develop at the section (each group's stress from its bonded length; full f_ps = ${n(F.fpsFull, 1)} ksi)`, sym: 'T', eq: '\\sum A_{i}\\,f_{dev,i}', sub: devSub(ss, xe, F.fpsFull, R.fpe, n), value: D.T, unit: 'kip', d: 1, ref: A10 + '5.9.4.3.2' };
        const c = at('fx.c'), d = at('fx.dp'); if (d >= 0) S[d] = { ...S[d], label: `Depth to the centroid of that tension at x = ${f(q.x, 2)} ft`, sub: `${n(R.cp.hc, 2)} - ${n(D.cgs, 3)}` };
        if (c >= 0 && F.rect) S[c] = { ...S[c], eq: '\\frac{T}{0.85\\,f^{\\prime}_{c}\\,\\beta_{1}\\,b}', sub: `\\frac{${n(D.T, 1)}}{0.85(${n(fcd, 2)})(${n(F.b1, 3)})(${n(R.cp.beff, 2)})}` };
        S.splice(Math.max(d, 0), 0, T0); const h = S.findIndex(z => z.id === 'fx.fps'); if (h >= 0) S[h] = { ...S[h], eq: '\\frac{T}{A_{ps}}', sub: `\\frac{${n(D.T, 1)}}{${n(ss.at(xe).Aps, 3)}}` }; }
    } else {
      const r = s === 'i' ? q.a : q.b, row = Object.assign({}, R.shear.find(z => !z.isBearing), r), T = PS.shear(inp, Object.assign({}, R, { shear: [row], wShear: row, rv: { rN: { x: r.x, Mu: r.MuG }, MuU: r.Mu } })).steps;
      S = T.slice(T.findIndex(z => z.id === 'sh.dp'), T.findIndex(z => z.id === 'sh.Vn') + 1).filter(z => z.id !== 'sh.kVx').map(z => z.id === 'sh.Vu'
        ? { id: z.id, label: `Strength I shear of the interior girder at the section${own ? ' × b_ext/b_int' : ''}`, sym: 'V_{u}', eq: '', sub: own ? `${n(p.r, 4)}(${n(r.Vu / p.r, 2)})` : '', value: r.Vu, unit: 'kip', d: 2, note: `The interior girder's V_u (Shear tab of ${p.label}): the resistance depends on it through ε_s.` }
        : z.id === 'sh.Mu' ? { ...z, note: `M_u: the interior girder's at the nearest analysis station${own ? ' × b_ext/b_int' : ''}.` } : { ...z, note: typeof z.note === 'string' ? z.note.replace(/Display intermediate: .*$/, '').trim() : z.note });
      S.push({ id: 'sh.phiVn', label: 'Factored shear resistance', sym: '\\phi_{v}V_{n}', eq: '\\phi_{v}\\,V_{n}', sub: `${n(R.phiV, 2)}(${n(r.Vn, 2)})`, value: r.phiVn, unit: 'kip', d: 1, ref: A10 + '5.5.4.2' });
    }
    return S.map(z => ({ ...z, id: pre + z.id.replace(/^(fx|sh)\.(pier\.)?/, ''), note: typeof z.note === 'string' ? z.note.replace(/§(fx|sh)\.(?:pier\.)?(\w+)/g, (m, a, b) => '§' + pre + b) : z.note }));
  }
  const devSub = (ss, x, fps, fpe, n) => ss.groups.map(g => `${n(g.n * ss.st.Ab, 3)}(${n(ss.devStress(x, fps, fpe, g.dbnd), 1)})`).concat(ss.nh > 0 ? [`${n(ss.nh * ss.st.Ab, 3)}(${n(ss.devStress(x, fps, fpe, 0), 1)})`] : []).join(' + ');
  /* allSteps(R): every worked step of the card in order (the Report's worked steps of the Flexure section, topic TOPIC) */
  const allSteps = R => (!R || R.same ? [] : [].concat(...R.pairs.filter(p => !p.err).map(p => [].concat(...steps(p, R).map(g => g.steps.concat(worked(p, g.k, 'i').map(z => ({ ...z, label: `Interior girder: ${z.label}` })), worked(p, g.k, 'e').map(z => ({ ...z, label: `Exterior girder: ${z.label}` }))))))));
  const TOPIC = { key: 'xc', title: TITLE, ids: /^xc\./ };
  const NOTE = ['AASHTO LRFD 10th Ed. Art. 2.5.2.7.1: unless a future widening is virtually inconceivable, an exterior girder\'s load-carrying capacity is not less than an interior girder\'s; Art. 4.6.2.2.1 repeats it as a resistance, whatever the method of analysis. It is a requirement on the resistance, not on the live load distribution factors.',
    'The beam is compared. The exterior girder\'s section, strands (with their debonding and drape), concrete and stirrups are put in the interior girder\'s place, with that girder\'s deck and effective deck width, loads, spans and deck bars over the pier, because after a widening the exterior girder has them; today\'s narrower exterior deck width is not counted against it. Its prestress losses are worked again there.',
    'Compared: Strength I flexure, φM_n (Art. 5.6.3) at every analysis station with a positive M_u and, for a span made continuous, at the pier (Art. 5.12.3.3), and shear, φ_vV_n (Art. 5.7.3) at every station from the critical section inward and both sides of the end of the end-zone stirrups, for the interior girder\'s M_u and V_u. Service stresses, fatigue, minimum reinforcement, the longitudinal tie, interface shear, the stirrup spacing limits and handling are not compared. A result under 1.0 is REVIEW, not FAIL: whether the bridge can be widened is the engineer\'s judgement.'];
  const NOTE_ADJ = 'Adjacent beams (box beams, deck slabs, deck beams, NEXT beams): the capacities are compared per foot of beam width, φM_n/b and φ_vV_n/b. A narrower exterior beam also carries a narrower strip of deck and load, so its smaller capacity is not by itself counted against it. It is worked with b_ext/b_int of the interior girder\'s loads, M_u, V_u, entered deck width and deck bars over the pier.';
  const notesOf = R => (R.same ? [NOTE[0]] : NOTE.concat(R.pairs.some(p => p.per) ? [NOTE_ADJ] : []));
  const sbs = t => t.replace(/φ_v/g, 'φ<sub>v</sub>').replace(/([MVb])_(n|u|ext|int)\b/g, '$1<sub>$2</sub>');
  /* card(R): the Flexure tab's card (the Report reads it from the tab, report/fromtab.js, without the step lists marked data-rpt: the Report's own worked steps have them) */
  function card(R) {
    if (!R) return ''; const K = W.PSBOutKit, E = K.esc, N = notesOf(R).map(t => `<p class="note">${sbs(E(t))}</p>`).join('');
    if (R.same) return K.card(TITLE, `<p id="fx-xc-same"><b style="color:var(--pass)">OK</b>: ${E(line(R))} Placed as an interior girder, it has the same capacity.</p>${N}`, 'fx-xc');
    let h = N;
    R.pairs.forEach(p => {
      h += `<h4>${E(who(R))} against ${E(whoI(p))}${p.err ? '' : `: ${p.ok ? '<b style="color:var(--pass)">OK</b>' : '<b class="drp">REVIEW</b>'}`}</h4>`;
      if (p.err) { h += `<div class="alert err">Not evaluated: ${E(p.err)}</div>`; return; }
      const G = steps(p, R), dc = { gp: p.dcP, gn: p.dcN, gv: p.dcV };
      h += `<div class="tscroll"><table class="tbl fx-xct"><thead><tr><th class="lft">Governing location</th><th>x (ft)</th><th>Interior girder</th><th>Exterior girder's beam</th><th>Exterior / interior</th><th>Largest D/C as an interior girder</th></tr></thead><tbody>`
        + G.map(g => `<tr data-xc="${p.k}.${g.k}"><td class="lft">${LAB[g.k]}</td><td>${f(g.q.x, 2)}</td><td>${f(g.q.i, 1)} ${unit(g.k, p.per)}</td><td>${f(g.q.e, 1)} ${unit(g.k, p.per)}</td><td class="${g.q.k >= 1 - TOL ? 'ok' : 'fx-xcr'}">${f(g.q.k, 3)} <a class="wk" href="#st-xc.${p.k}.${g.k}.k" title="Worked step">§</a></td><td>${f(dc[g.k], 3)}</td></tr>`).join('')
        + `</tbody></table></div><p class="note">Largest D/C as an interior girder: the exterior girder's beam under the interior girder's own Strength I moments and shears${p.per ? ' (per foot of beam width)' : ''}, for information: at or under 1.0 it would carry them.${p.per ? ` Beam widths: interior ${f(p.bi, 2)} in, exterior ${f(p.be, 2)} in.` : ''}${p.miss ? ` <b>${p.miss} location(s) could not be evaluated.</b>` : ''}</p>`;
      const ol = L => `<ol class="steps">${L.map(K.stepLi).join('')}</ol>`, at = g => `x = ${f(g.q.x, 2)} ft`;
      G.forEach(g => { h += `<details class="fx-xcd" data-rpt="steps"${g.q.k >= 1 - TOL ? '' : ' open'}><summary>${LAB[g.k]}: worked steps</summary>${ol(g.steps)}</details>
        <details class="fx-xcd" data-rpt="steps"><summary>${LAB[g.k]}: the resistance of the exterior girder's beam at ${at(g)}</summary>${ol(worked(p, g.k, 'e'))}</details>
        <details class="fx-xcd" data-rpt="steps"><summary>${LAB[g.k]}: the resistance of the interior girder at ${at(g)}</summary>${ol(worked(p, g.k, 'i'))}</details>`; });
    });
    return K.card(TITLE, h, 'fx-xc');
  }
  /* shownOf(P): the check of the girder type the output tabs show, when the line shown is one of its exterior lines; null otherwise */
  function shownOf(P) { const B = BR(); if (!B || !B.hasTypes(P)) return null; const c = B.shown(P); return c ? check(P, c.k) : null; }
  Object.assign(XC, { TITLE, NOTE, NOTE_ADJ, LAB, TOPIC, BEAM, beamOf, sameBeam, withBeam, linesOf, adjWidth, narrow, vn, check, list, value, line, gov, steps, worked, allSteps, notesOf, card, who, whoI, unit, shownOf });
  W.PSBExtCap = XC;
})();
