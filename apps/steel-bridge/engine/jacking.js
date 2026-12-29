/* apps/steel-bridge/engine/jacking.js — jacking the superstructure to replace a bearing (window.SBDJacking) (SBJACK, 2026-12-29, engineer
   request: "RIDOT also has a requirement for jacking diaphragms at the end of the beams … for elastomeric bearing replacement"; both methods).
   Classic script, no DOM. Reads window.SharedSteps, SBDOwners, SBDModel, SBDStiffeners, SBDAnalysis, SBDCrossframes when called.

   The jacking load of one bearing, R_j:
     - an owner with the rule 'jack' (RIDOT BDM 3.2.3.1): Strength I with dead and live load (the bridge open to traffic), γ_DC 1.3, every load
       factor + 10%, with the owner's η and the design load multiplier m on the LL+IM: R_j = 1.1η[1.3DC + 1.50DW + 1.75(m(LL+IM) + PL)];
     - otherwise AASHTO LRFD 10th Ed. Art. 3.4.3.1: 1.3 × the permanent load reaction, plus γ_LL × the live load reaction unless closed to traffic;
     - a jack ahead of the bearing: the reaction at the jacking point (offset(): exact for a simple span, an upper value for a continuous one).
   Two methods (P.jacking.m):
     'girder': a jack under the girder, x in front of the bearing, with a jacking stiffener there (AASHTO LRFD 10th Ed. Art. 6.10.11.2; RIDOT BDM
       6.4: wider beam seats and jacking stiffeners): girder() with the bearings of ui/shear.js, checks JK1 to JK10;
     'dia': jacks under the end diaphragm (RIDOT BDM 6.4: jacking diaphragms): dia(), the load for engine/crossframes.js CFE.
   Project fields (all optional): P.jacking = { m: 'none' | 'girder' | 'dia', x (in, bearing to jack), traf: 'no' (closed to traffic; not with an
   owner rule), Rj (kip, entered; blank: computed), st: { np, bt, tp, c, sp, w, conn } (blank: the bearing stiffener's), hc (in, clear height
   beam seat to girder), N (in, jack plate along the diaphragm) }; the diaphragm method keeps the fields it had, P.crossframes.dia.Rj (0: computed)
   and .aj. Without P.jacking: 'dia' where P.crossframes.dia.end is 'yes' (as before), else 'girder' for an owner with the rule, else 'none'. */
(function () {
  'use strict';
  const ED = 'AASHTO LRFD 10th Ed.', ES = 29000;
  const St = () => window.SharedSteps, n2 = x => St().n(x, 2), n3 = x => St().n(x, 3), n4 = x => St().n(x, 4);
  const DEF = { x: 18, N: 6, hMin: 6, w: 0.3125 };
  const pd = v => (typeof v === 'number' ? v : v == null || v === '' ? NaN : window.SBDStiffeners ? window.SBDStiffeners.parseDim(v) : parseFloat(v));
  const pos = v => { const q = pd(v); return q > 0 ? q : null; };
  const ownerOf = P => (((P || {}).ownerRules || {}).owner) || 'AASHTO';
  const ruleOf = P => { const O = window.SBDOwners, r = O ? O.rule(ownerOf(P), 'jack') : null; return r && r.value ? r : null; };
  const diaOn = P => { const CF = window.SBDCrossframes; return !!(CF && CF.cfDiaOn && P && P.crossframes && CF.cfDiaOn(Object.assign(CF.defaults(), P.crossframes))); };
  /* cfg(P): the method and the entries in use: { m, auto (true: not chosen, the default), was (a chosen 'dia' that cannot apply: the bracing is
     cross-frames), rule, open, x, Rj, st, hc, N, aj } */
  function cfg(P) {
    const J = (P || {}).jacking || {}, r = ruleOf(P), d = ((P || {}).crossframes || {}).dia || {}, dOn = diaOn(P), set = ['none', 'girder', 'dia'].includes(J.m) ? J.m : null;
    let m = set || (dOn && d.end === 'yes' ? 'dia' : r ? 'girder' : 'none'), was = null;
    if (m === 'dia' && !dOn) { was = 'dia'; m = 'girder'; }
    return { m, auto: !set, was, rule: r, open: !!r || J.traf !== 'no', x: pos(J.x) || DEF.x, Rj: m === 'dia' ? pos(d.Rj) : pos(J.Rj), st: J.st || {}, hc: pos(J.hc), N: pos(J.N) || DEF.N, aj: pd(d.aj) >= 0 ? pd(d.aj) : 12 };
  }
  /* factors(P, C): { f, dc, dw, ll, eP, eL, m, own, open, cite } */
  function factors(P, C) {
    C = C || cfg(P); const O = window.SBDOwners, o = (P || {}).ownerRules || {}, L = O ? O.loadFactors(o.owner || 'AASHTO', o.eta, ((P || {}).xs || {}).nb) : { eta: 1, m: 1 }, r = C.rule, m = +L.m > 0 ? +L.m : 1;
    return r ? { f: +r.value.f, dc: +r.value.dc, dw: +r.value.dw, ll: +r.value.ll, eP: L.eta, eL: L.eta, m, own: true, open: true, cite: O.cite(r) }
      : { f: 1, dc: 1.3, dw: 1.3, ll: C.open ? 1.75 : 0, eP: 1, eL: L.eta, m, own: false, open: C.open, cite: `${ED} Art. 3.4.3.1` };
  }
  /* load(F, q, k): q = { DC, DW, LL, PL } the unfactored reactions of one bearing (LL: LL+IM with its distribution factor, without PL) */
  function load(F, q, k) { k = k || 1; const RD = k * F.f * F.eP * (F.dc * q.DC + F.dw * q.DW), RL = k * F.f * F.eL * F.ll * (F.m * q.LL + q.PL); return { RD, RL, Rj: RD + RL }; }
  /* offset(sup, i, cont, x): the reaction at a jack x (in) inside the span over the reaction at the bearing i. Simple span: every load's moment
     about the far bearing is the same with either support, so L/(L − x), exactly. Continuous: (L/(L − x))², the upper value of an end span (its
     far end fixed; between that and L/(L − x) with the real continuity), L the shorter span at the bearing. */
  function offset(sup, i, cont, x) { const a = i > 0 ? sup[i] - sup[i - 1] : Infinity, b = i < sup.length - 1 ? sup[i + 1] - sup[i] : Infinity, L = Math.min(a, b), k1 = L / (L - x / 12); return { L, k: cont ? k1 * k1 : k1, cont: !!cont }; }

  /* ---------- the load's worked steps (prefix w) ---------- */
  function loadSteps(w, F, r) {
    const q = r.q, o = r.off, et = F.eP !== 1 || F.eL !== 1;
    w.add({ id: 'f', label: `Jacking load factors: ${F.own ? 'Strength I with the bridge open to traffic, increased by 10%' : F.open ? '1.3 times the permanent load reaction, and the live load reaction with γ_LL (open to traffic)' : '1.3 times the permanent load reaction (closed to traffic during jacking)'}`,
      sym: '\\gamma', eq: '', sub: '', value: F.own ? `${n2(F.f)} × (DC ${n2(F.dc)}, DW ${n2(F.dw)}, LL ${n2(F.ll)})` : `DC ${n2(F.dc)}, DW ${n2(F.dw)}, LL ${n2(F.ll)}`, unit: '', ref: F.cite,
      note: F.own ? `γ for DC is at most 1.3 for jacking; the 10% covers load redistribution during the jacking. η${F.m !== 1 ? ' and the design load multiplier m on LL+IM' : ''}: the owner's Strength I load rules (Loads & LLDF tab, Owner load rules).` : `The 1.3 is on the permanent load reaction without η; η${F.m !== 1 ? ' and m' : ''} on the live load as for Strength I.` });
    if (o) w.add({ id: 'k', label: 'Reaction at the jacking point over the reaction at the bearing', sym: 'k_{x}', eq: o.cont ? '\\left(\\frac{L}{L - x}\\right)^{2}' : '\\frac{L}{L - x}', sub: o.cont ? `\\left(\\frac{${n2(o.L)}}{${n2(o.L)} - ${n2(r.x)}/12}\\right)^{2}` : `\\frac{${n2(o.L)}}{${n2(o.L)} - ${n2(r.x)}/12}`, value: o.k, unit: '', d: 4,
      ref: F.own ? F.cite : `${ED} Art. 3.4.3.1`, note: o.cont ? 'Continuous girder: the upper value of an end span supported x inside its bearing (far end fixed), with the shorter span at this bearing.' : 'Simple span: the moment of the loads about the far bearing does not change, only its lever arm.' });
    const kx = o ? 'k_{x}' : '', kn = o ? `${n4(o.k)}` : '', p = s => (kn ? `${kn}${s}` : s);
    w.add({ id: 'RD', label: 'Factored permanent load reaction', sym: 'R_{D}', eq: `${kx}${F.own ? '(1.1)' : ''}${F.own && et ? '\\eta' : ''}(\\gamma_{DC}R_{DC} + \\gamma_{DW}R_{DW})`, sub: `${p(`${F.own ? `(${n2(F.f)})` : ''}${F.own && et ? `(${n3(F.eP)})` : ''}`)}[${n2(F.dc)}(${n2(q.DC)}) + ${n2(F.dw)}(${n2(q.DW)})]`, value: r.RD, unit: 'kip', d: 2, ref: F.cite });
    if (F.open) w.add({ id: 'RL', label: 'Factored live load reaction', sym: 'R_{L}', eq: `${kx}${F.own ? '(1.1)' : ''}${et ? '\\eta' : ''}\\gamma_{LL}(${F.m !== 1 ? 'mR_{LL+IM}' : 'R_{LL+IM}'} + R_{PL})`, sub: `${p(`${F.own ? `(${n2(F.f)})` : ''}${et ? `(${n3(F.eL)})` : ''}`)}(${n2(F.ll)})[${F.m !== 1 ? `${n2(F.m)}(${n2(q.LL)})` : n2(q.LL)} + ${n2(q.PL)}]`, value: r.RL, unit: 'kip', d: 2, ref: F.cite });
    w.add({ id: 'Rc', label: 'Jacking load computed', sym: 'R_{j}', eq: 'R_{D} + R_{L}', sub: `${n2(r.RD)} + ${n2(r.RL)}`, value: r.Rc, unit: 'kip', d: 2, ref: F.cite });
    if (r.ent != null) w.add({ id: 'Rj', label: 'Jacking load entered, used in the checks', sym: 'R_{j}', eq: '', sub: '', value: r.ent, unit: 'kip', d: 2, ref: F.cite, ok: r.ent >= r.Rc - 1e-6, note: r.ent >= r.Rc - 1e-6 ? 'At least the computed load.' : `Less than the computed load ${n2(r.Rc)} kip.` });
  }

  /* lineLoads(P, A, ext, C, F): the jacking loads of one girder line at every support from its analysis A (SBDAnalysis.analyzeGirder): a jack under
     the girder carries its reaction (at the jack, offset()); jacks under the end diaphragms the whole reaction of an exterior girder, half of an
     interior one's each. [{ k, name, h, q, q0, off, RD, RL, Rj }], q = the share h of the unfactored reactions q0 */
  function lineLoads(P, A, ext, C, F) {
    const n = A.sup.length, cont = !(P.spans && P.spans.continuity === 'simple') && n > 2;
    return A.sup.map((_, k) => { const PL = A.pl && A.pl.R ? A.pl.R[k].max : 0, h = C.m === 'dia' && !ext ? 0.5 : 1, q0 = { DC: A.st.DC1.R[k] + A.st.DC2.R[k], DW: A.st.DW.R[k], LL: A.llR[k].max, PL };
      const off = C.m === 'girder' ? offset(A.sup, k, cont, C.x) : null, v = load(F, q0, h * (off ? off.k : 1));
      return { k, name: k === 0 ? 'Abut. 1' : k === n - 1 ? 'Abut. 2' : `Pier ${k}`, h, q0, q: { DC: h * q0.DC, DW: h * q0.DW, LL: h * q0.LL, PL: h * q0.PL }, off, ...v }; });
  }
  /* stTypes(P, C): the jacking stiffeners at the abutments (A) and piers (B): the bearing stiffener types with the entries of P.jacking.st */
  function stTypes(P, C) {
    const o = {}, T = ((P.stiffeners || {}).bearing || {}).types || {}, types = {}; ['bt', 'tp', 'c', 'sp', 'w'].forEach(f => { const v = pd(C.st[f]); if (v >= 0) o[f] = v; }); if (+C.st.np > 0) o.np = +C.st.np; if (C.st.conn) o.conn = C.st.conn;
    ['A', 'B'].forEach(k => { if (T[k]) types[k] = { ...T[k], ...o, name: `jacking stiffener, ${k === 'A' ? 'abutment' : 'pier'}` }; }); return types;
  }

  /* marks(P): SBJACK2, the jacking stiffeners to draw and count, one group per bearing line (a jack under the girder; [] otherwise, and where the jack is
     not within half of a span): [{ k (the support), type, dx (ft, bearing centerline to jack along the girder), t: { np, bt, tp, sp, c, w, conn } }] */
  function marks(P) {
    const C = cfg(P), L = ((P || {}).spans || {}).lengths || [], n = L.length + 1; if (C.m !== 'girder' || n < 2 || L.some(v => !(+v * 12 > 2 * C.x))) return [];
    const T = stTypes(P, C); return [...Array(n)].map((_, k) => { const type = k === 0 || k === n - 1 ? 'A' : 'B', t = T[type]; if (!t) return null;
      const q = { np: Math.max(1, Math.round(+t.np || 1)), bt: pd(t.bt), tp: pd(t.tp), sp: pd(t.sp) || 0, c: pd(t.c) >= 0 ? pd(t.c) : 1, w: pd(t.w) > 0 ? pd(t.w) : DEF.w, conn: t.conn };
      return q.bt > 0 && q.tp > 0 ? { k, type, dx: (k === n - 1 ? -1 : 1) * C.x / 12, t: q } : null; }).filter(Boolean);
  }

  /* ---------- method 'girder' ---------- */
  /* girder(P, a): a = { rows (the bearings of ui/shear.js, one per support in order), BS (their results), panels (the web panels), pan(q) (the
     resistance of a panel q = { p, q, d, end }: SBDShear.panels), gm (sup, cont, zAt), D, fyw, env (owner, ws) }. Returns { m: 'girder', C, F, rows, JS (engine/stiffeners.js bearing() of the jacking stiffeners), errors }. */
  function girder(P, a) {
    const C = cfg(P), F = factors(P, C), SB = window.SBDStiffeners, st = (P.stiffeners || {}).bearing || {}, x = C.x, sup = a.gm.sup, Lt = sup[sup.length - 1], errors = [];
    if (sup.slice(1).some((v, i) => (v - sup[i]) * 12 <= 2 * x)) return { m: 'girder', C, F, rows: [], JS: null, errors: ['Jacking: the distance from the bearing to the jack must be less than half of every span.'] };
    const types = stTypes(P, C), half = t => ((Math.max(1, Math.round(+t.np || 1)) - 1) * (pd(t.sp) || 0) + (pd(t.tp) || 0)) / 2;   // from the centerline to the outer face of its plates
    ['A', 'B'].forEach(k => { const b = (st.types || {})[k], j = types[k]; if (b && j && a.rows.some(r => r.type === k) && x - half(j) <= half(b)) errors.push(`Jacking: with the jack ${n2(x)} in from the bearing the jacking stiffener plates run into the type ${k} bearing stiffener plates; move the jack or reduce the pairs or their spacing.`); });
    const rows = a.rows.map((r, i) => {
      const k = i, last = k === sup.length - 1, xj = last ? Lt - x / 12 : sup[k] + x / 12, s = a.gm.zAt(xj), PL = r.pl && r.pl.RLL ? +r.pl.RLL[0] || 0 : 0, q = { DC: r.RDC1 + r.RDC2, DW: r.RDW, LL: r.RLL - PL, PL };
      const off = offset(sup, k, a.gm.cont, x), v = load(F, q, off.k), ent = C.Rj, Rj = ent != null ? ent : v.Rj, R0 = a.BS && a.BS.rows && a.BS.rows[i] ? a.BS.rows[i].Ru : null;
      // the web panels at the bearing and the one with the jack: Strength I V_u scaled by R_j/R_u; the jacking stiffener bounds the panel it stands in
      const inn = p => xj > p.p + 1e-6 && xj < p.q - 1e-6, pn = R0 > 0 && a.panels ? a.panels.rows.filter(p => (Math.abs(p.p - sup[k]) < 0.02 || Math.abs(p.q - sup[k]) < 0.02 || inn(p)) && p.phVn > 0 && p.Vu != null) : [];
      const pj = pn.map(p => { const c = inn(p) ? { p: last ? p.p : xj, q: last ? xj : p.q, end: p.end } : null, q = c ? a.pan({ ...c, d: (c.q - c.p) * 12 }) : p; return { p: q.p, q: q.q, d: q.d, cut: !!c, Vu: p.Vu, phVn: q.phVn, V: p.Vu * Rj / R0, src: q }; }), pg = pj.reduce((b, p) => (!b || p.V / p.phVn > b.V / b.phVn ? p : b), null);
      return { i, sk: k, name: r.name, type: r.type, x, xj, q, off, RD: v.RD, RL: v.RL, Rc: v.Rj, ent, Rj, Ru: R0, pan: pg,
        s: { tw: s.tw, bft: s.topB, bfb: s.botB, tfb: s.botT, ed: r.ed > 0 ? r.ed + x : 0 } };
    });
    const JS = SB.bearing({ D: a.D, gW: P.materials.steel.web, ...(a.fyw ? { fyw: a.fyw } : {}), gS: st.gS, Fexx: st.Fexx, gam: { dc: 1, dw: 1, ll: 1 }, types, rows: rows.map(r => ({ name: r.name, type: r.type, ...r.s, RDC1: r.Rj, RDC2: 0, RDW: 0, RLL: 0 })) },
      { owner: a.env && a.env.owner, ws: a.env && a.env.ws });
    if (JS.errors.length) errors.push(...JS.errors.map(e => 'Jacking stiffener: ' + e));
    return { m: 'girder', C, F, rows, JS: errors.length ? null : JS, errors };
  }
  const RANK = { na: 0, pass: 1, adv: 2, warn: 3, fail: 4 };
  const JK = { BS1: 'JK2', BS2: 'JK3', BS3: 'JK4', BS4: 'JK5', BS5: 'JK6', BS6: 'JK7', BS7: 'JK8' };
  const sid = s => String(s || '').replace(/^bs(\d+)\./, 'jk$1.').replace(/^bsT([AB])\./, 'jkT$1.');
  /* girderChecks(J): JK1 (load), JK2 to JK8 (the bearing stiffener checks BS1 to BS7 with R_j), JK9 (web shear), JK10 (room for the jack) */
  function girderChecks(J) {
    if (!J) return [];
    if (!J.JS) return J.errors.length ? [{ id: 'JK1', grp: 'Jacking', title: 'Jacking for bearing replacement', ref: J.F.cite, status: 'warn', items: J.errors.map(e => ({ loc: `Not checked. ${e}`, st: 'warn' })) }] : [];
    const out = [], add = c => { c.grp = 'Jacking'; c.status = c.items.reduce((s, it) => (RANK[it.st] > RANK[s] ? it.st : s), 'na'); out.push(c); }, lbl = r => `${r.name} (Type ${r.type})`;
    add({ id: 'JK1', title: 'Jacking load', ref: J.F.cite, src: J.F.own ? 'DOT' : undefined, items: J.rows.map(r => r.ent != null ? { loc: `${lbl(r)}, load entered`, demand: r.Rc, capacity: r.ent, r: r.Rc / r.ent, st: r.ent >= r.Rc - 1e-6 ? 'pass' : 'warn', step: `jk${r.i}.Rj` }
      : { loc: `${lbl(r)}: R_j = ${n2(r.Rc)} kip, computed`, st: 'na', lbl: 'Load', step: `jk${r.i}.Rc` }) });
    window.SBDStiffeners.bearingChecks(J.JS).forEach(c => { const { status, ...q } = c; add({ ...q, id: JK[c.id] || c.id, title: c.title.replace('minimum bearing stiffener thickness', 'minimum jacking stiffener thickness'), items: c.items.map(it => ({ ...it, step: sid(it.step) })) }); });
    add({ id: 'JK9', title: 'Girder web shear with the jacking load', ref: `${ED} Art. 6.10.9`, items: J.rows.map(r => r.pan ? { loc: `${lbl(r)}, panel ${n2(r.pan.p)}–${n2(r.pan.q)} ft`, demand: r.pan.V, capacity: r.pan.phVn, r: r.pan.V / r.pan.phVn, st: r.pan.V <= r.pan.phVn * (1 + 1e-9) ? 'pass' : 'fail', step: `jk${r.i}.V` }
      : { loc: `${lbl(r)}: no web panel shear in these demands`, st: 'na', step: `jk${r.i}.Rc` }) });
    { const h = J.C.hc, ow = J.F.own; add({ id: 'JK10', title: 'Clear height for the jack', ref: ow ? 'RIDOT BDM 2.4.2.3' : `${ED} Art. 2.5.2.3`, src: ow ? 'DOT' : undefined, items: J.rows.slice(0, 1).map(r => h == null ? { loc: `Beam seat to girder at the jack: not entered (at least ${n2(DEF.hMin)} in${ow ? '' : ', RIDOT BDM 2.4.2.3 as a guide'})`, st: 'na', lbl: 'Note: not checked', step: `jk${r.i}.hc` }
      : { loc: 'Beam seat to girder at the jack', demand: DEF.hMin, capacity: h, r: DEF.hMin / h, st: h >= DEF.hMin - 1e-9 ? 'pass' : ow ? 'fail' : 'warn', step: `jk${r.i}.hc` }) }); }
    return out;
  }
  /* girderSteps(J, r): the worked steps of one bearing's jacking load and stiffener */
  function girderSteps(J, r) {
    const w = St().work('jk' + r.i), F = J.F; loadSteps(w, F, r);
    window.SBDStiffeners.bearingSteps(J.JS, J.JS.rows[r.i]).forEach(s => { if (/^bs\d+\.Ru$/.test(s.id)) return; const q = { ...s, id: sid(s.id) }; ['sym', 'eq'].forEach(k => { if (typeof q[k] === 'string') q[k] = q[k].replace(/R_\{u\}/g, 'R_{j}'); });
      q.label = String(q.label).replace(/\(BS([1-7])\)/g, (m, d) => `(${JK['BS' + d]})`).replace(/^Type ([AB]): projecting width/, 'Jacking stiffener (type $1 bearing): projecting width'); w.steps.push(q); });
    if (r.pan) { r.pan.src.steps.forEach(s => { if (/^pn\.(Vu|ok|pl)$/.test(s.id)) return; w.steps.push({ ...s, id: `jk${r.i}.${s.id}`, ...(typeof s.note === 'string' ? { note: s.note.replace(/§pn\./g, `§jk${r.i}.pn.`) } : {}) }); });
      w.add({ id: 'V', label: `Girder web shear with the jacking load, panel ${n2(r.pan.p)}–${n2(r.pan.q)} ft (JK9)`, sym: 'V_{j}', eq: 'V_{u}\\frac{R_{j}}{R_{u}}', sub: `${n2(r.pan.Vu)}\\frac{${n2(r.Rj)}}{${n2(r.Ru)}}`, value: r.pan.V, unit: 'kip', d: 2, ref: `${ED} Art. 6.10.9`, ok: r.pan.V <= r.pan.phVn * (1 + 1e-9),
      note: `Against φ_vV_n = ${n2(r.pan.phVn)} kip of the panel, d_o = ${n2(r.pan.d)} in${r.pan.cut ? ' from the jacking stiffener to the next stiffener' : ''}: the panel's Strength I shear scaled from the reaction R_u to the jacking load.` }); }
    w.add({ id: 'hc', label: 'Clear height from the beam seat to the girder at the jack (JK10)', sym: 'h_{c}', eq: '', sub: '', value: J.C.hc != null ? J.C.hc : 'not entered', unit: J.C.hc != null ? 'in' : '', d: 2, ref: 'RIDOT BDM 2.4.2.3', ok: J.C.hc != null ? J.C.hc >= DEF.hMin - 1e-9 : undefined, note: `At least ${n2(DEF.hMin)} in for the jack; more where the jack for this load is taller.` });
    return w.steps;
  }
  /* govOf(C): the largest pass / fail ratio of the checks: { c, it, i (the bearing) } */
  function govOf(C, J) { let b = null; const v = x => (isFinite(x) ? x : Infinity); C.forEach(c => c.items.forEach(it => { if (typeof it.r === 'number' && (it.st === 'pass' || it.st === 'fail') && (!b || v(it.r) > v(b.it.r))) b = { c, it }; }));
    if (b) { const m = /^jk(\d+)\./.exec(b.it.step || ''), t = /^jkT([AB])\./.exec(b.it.step || ''); b.i = m ? +m[1] : t ? Math.max(0, J.rows.findIndex(r => r.type === t[1])) : 0; } return b; }

  /* ---------- method 'dia' ---------- */
  const DC = new Map();
  /* dia(P): the jacking load of the end diaphragms, the largest of the bridge's: at each bearing line, an exterior girder's whole reaction at the
     one jack beside it, an interior girder's half at each of the two jacks beside it. Each girder line with its own loads (SBDModel.atLine).
     { C, F, q, RD, RL, Rc, ent, Rj, aj, N, line, ext, sup, name } or { err }. The last projects are kept (the lines' analyses), whichever line is viewed. */
  function dia(P) {
    const C = cfg(P); if (C.m !== 'dia') return null;
    const key = JSON.stringify({ ...P, girders: (P.girders || []).map(g => ({ ...g, line: null })) }); if (DC.has(key)) return DC.get(key);
    const AN = window.SBDAnalysis, MD = window.SBDModel, F = factors(P, C), nb = Math.round(+((P.xs || {}).nb) || 0); let best = null, err = '';
    if (!AN || !MD || !(nb > 0)) return { C, F, err: 'no analysis' };
    for (let j = 0; j < nb && !err; j++) { const pg = AN.plateOfLine(P, j, nb), ext = j === 0 || j === nb - 1; let A; try { A = AN.analyzeGirder(MD.atLine(P, pg, j), pg); } catch (e) { err = e && e.message; break; }
      if (!A || (A.errors && A.errors.length) || !A.llR) { err = (A && A.errors && A.errors[0]) || 'no live load results'; break; }
      lineLoads(P, A, ext, C, F).forEach(v => { if (!best || v.Rj > best.Rc + 1e-9) best = { q: v.q, q0: v.q0, h: v.h, RD: v.RD, RL: v.RL, Rc: v.Rj, line: j, ext, sup: v.k, name: v.name }; }); }
    const B = ((P.stiffeners || {}).bearing) || {}, R = err || !best ? { C, F, err: err || 'no reactions', ent: C.Rj, Rj: C.Rj, aj: C.aj, N: C.N } : { C, F, ...best, ent: C.Rj, Rj: C.Rj != null ? C.Rj : best.Rc, aj: C.aj, N: C.N };
    { const t = (B.types || {})[!best || best.sup === 0 || best.name === 'Abut. 2' ? 'A' : 'B']; if (t) R.cp = { w: pd(t.w), c: pd(t.c), Fexx: pd(B.Fexx) }; }
    DC.set(key, R); if (DC.size > 4) DC.delete(DC.keys().next().value); return R;
  }
  /* diaSteps(J, w): the load's steps in the Cross-frames work (ids cf.jk.*) */
  function diaSteps(J, w) {
    if (J.err) { if (J.Rj != null) w.add({ id: 'jk.Rj', label: 'Jacking load entered, used in the checks', sym: 'R_{j}', eq: '', sub: '', value: J.Rj, unit: 'kip', d: 2, ref: J.F.cite, note: `The jacking load could not be computed (${J.err}).` }); return; }
    const u = St().work('jk'); u.add({ id: 'q', label: `Unfactored reaction at the governing jack: G${J.line + 1} (${J.ext ? 'exterior' : 'interior'}), ${J.name}`, sym: 'R', eq: '', sub: '', value: `${J.ext ? '' : '½ of '}DC ${n2(J.q0.DC)}, DW ${n2(J.q0.DW)}, LL+IM ${n2(J.q0.LL)}, PL ${n2(J.q0.PL)} kip`, unit: '', ref: J.F.cite,
      note: 'The largest of every girder line and bearing line: the one jack beside an exterior girder takes its whole reaction, the two beside an interior girder half each. Reactions: the Analysis tab with that line\'s own loads.' });
    loadSteps(u, J.F, J); w.take(u.steps.map(s => ({ ...s, id: 'cf.' + s.id })));
  }

  /* ---------- the stated assumptions (CLAUDE.md §6), one wording for the tabs, the Report and the input card ---------- */
  function note(C, F) {
    const ld = F.own ? `${F.cite}: components for future jacking are designed for Strength I with dead and live load (the bridge stays open to traffic), γ for DC at most 1.3, and every load factor increased by 10%` : `${F.cite}: at least 1.3 times the permanent load reaction${F.open ? ', plus the live load reaction with γ_LL (the bridge open to traffic)' : ' (the bridge closed to traffic during jacking)'}`;
    if (C.m === 'girder') return `Jacking for bearing replacement, a jack under the girder ${n2(C.x)} in in front of the bearing centerline, with a jacking stiffener on the girder there. Load, ${ld}. Assumptions: the reaction of one girder is carried by one jacking point, with all girders of the bearing line jacked together; the reaction at the jacking point is the bearing's times L/(L − x), squared on a continuous girder; temperature and settlement reactions are not included; the girder's flexure is not rechecked for supports x inside the bearings. The stiffener is checked as a bearing stiffener (AASHTO LRFD 10th Ed. Art. 6.10.11.2), full depth, on both sides of the web. The beam seat must reach under the jack, and the beam seat, cap and footing are to be designed for this load with the substructure; the jack, its plates and any blocking are the contractor's. The jacking stiffeners are on the framing plan and the girder elevations and in the quantities, the steel bill of materials, the cost estimate, the 3D view and the Revit export; their weight is in DC1 only through the detail allowance, as the other stiffeners', and they are not in the line girder export.`;
    if (C.m === 'dia') return `Jacking for bearing replacement, jacks under the end diaphragms ${n2(C.aj)} in from the girder. Load, ${ld}. Assumptions: all girders of the bearing line jacked together; the one jack beside an exterior girder takes its whole reaction, the two beside an interior girder half each; the diaphragm between the two jacks of a bay is simply supported at the girders (moment R_ja_j, shear R_j); k = t_f in the web checks (the fillet not counted); the connection plate at the girder is the bearing stiffener. The brace moment of deck placement is kept with the jacking load in the bolts (conservative). The beam seat, cap and footing are to be designed for this load with the substructure; the jack, its plates and any blocking are the contractor's.`;
    return F.own ? `${F.cite.replace(/3\.2\.3\.1.*/, '2.4.2.3')}: provisions for jacking the superstructure to replace the bearings are required on the plans. None are chosen here.` : '';
  }
  window.SBDJacking = { lineLoads, stTypes, marks, DEF, cfg, factors, load, offset, girder, girderChecks, girderSteps, govOf, dia, diaSteps, note, diaOn, ruleOf };
})();
