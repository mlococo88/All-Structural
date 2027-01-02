/* apps/cc-wind/engine/comps.js — the wind pressure on each component (window.CWComps). No DOM. Created 2027-01-02.
     work(P, W, D, c, i) -> { c, i, k (the key of its steps: 'f1', 'c2'), kind, err | null, A (ft2), rows, pos, neg, steps, qs }
     rows: [{ z (zone key), t (its name), pos, neg (psf, not below the least pressure), pos0, neg0 (before it), gp, gn (the coefficients), kp, kn (the steps that work them) }]
     pos, neg: the governing rows. A fin: pos and neg are the net pressure in the two directions, square to the fin. A parapet: pos is load case A, toward the roof, neg is load case B, outward.
     An overhang: neg is the net uplift, both faces together. A canopy: the first row is the net pressure (pos downward, neg upward); the surfaces alone follow when it has two.
   Sets of coefficients: engine/coef.js. Equations: ASCE 7-16 (30.3-1), (30.5-1), (30.8-1), (30.10-1), (30.11-1); ASCE 7-22 (30.3-1), (30.4-1), (30.6-1), (30.7-1), (30.9-1). */
(function () {
  'use strict';
  const S = o => window.SharedSteps.step(o), n = (v, d) => window.SharedSteps.n(v, d == null ? 2 : d), C = () => window.CWCoef, CODE = P => window.CWModel.CODE[P.ed];
  const neg = (v, d) => (v < 0 ? `\\minus ${n(-v, d)}` : n(v, d)), par = (v, d) => (v < 0 ? `(\\minus ${n(-v, d)})` : n(v, d));   // a value in a substitution, and after an operator
  const EQ = { '7-16': { low: 'Eq. 30.3-1', high: 'Eq. 30.5-1', par: 'Eq. 30.8-1', over: 'Eq. 30.10-1', can: 'Eq. 30.11-1', min: 'Section 30.2.2' }, '7-22': { low: 'Eq. 30.3-1', high: 'Eq. 30.4-1', par: 'Eq. 30.6-1', over: 'Eq. 30.7-1', can: 'Eq. 30.9-1', min: 'Section 30.2.2' } };
  const key = z => String(z).replace(/′/g, 'p'), low = P => P.bldg.h <= 60, wallSet = P => (low(P) ? 'wallLow' : 'wallHigh'), roofSet = P => C().roof(P).set, tall = P => P.bldg.hp > P.bldg.h + 3 - 1e-9;   // a parapet 3 ft high or more
  /* the zones to work: 'in' away from the edges, 'edge', 'corner' */
  const ZG = { in: /^1/, edge: /^2/, corner: /^3/ };
  function zonesOf(P, D, c) {
    const R = D.R, over = c.kind === 'over'; if (c.kind === 'can' || ((over || c.kind === 'roof') && R.err)) return [];
    if (over || (c.kind === 'roof' && !R.flat)) { const K = C(), q = K.SETS[R.set], L = K.zones(R.set, over && q.over ? 'over' : 'neg').filter(z => !over || !q.lay || !K.LAY[q.lay].inside.includes(z)), G = L.filter(z => !ZG[c.zone] || ZG[c.zone].test(z)); return G.length ? G : L; }   // an overhang is at an edge; a zone the roof does not have: all of them
    const Z = { fin: { in: [4], corner: [5] }, wall: { in: [4], corner: [5] }, par: { in: ['42'], corner: ['53'] }, roof: { in: D.zone1p ? ['1′', 1] : [1], edge: [2], corner: [3] } }[c.kind]; return Z[c.zone] || [].concat(...Object.values(Z));
  }
  function area(P, c, k) {
    const ref = `${CODE(P)} Section 26.2`; if (c.am === 'min') return { A: 10, s: S({ id: `${k}.A`, label: 'Effective wind area', sym: 'A', value: 10, unit: 'ft^{2}', d: 1, ref, note: 'Taken as 10 ft² or less, where every coefficient is largest.' }) };
    if (c.am === 'ent') return { A: c.A, s: S({ id: `${k}.A`, label: 'Effective wind area', sym: 'A', value: c.A, unit: 'ft^{2}', d: 1, ref, note: 'As entered.' }) };
    if (c.kind === 'can') return { A: c.w * c.b, s: S({ id: `${k}.A`, label: 'Effective wind area: projection times the width one support carries', sym: 'A', eq: 'b\\,w', sub: `${n(c.b)}\\times${n(c.w)}`, value: c.w * c.b, unit: 'ft^{2}', d: 1, ref, note: 'The width L/3 that the definition allows is not used: it would lower the pressure.' }) };
    if (c.kind === 'fin') return { A: c.L * c.b, s: S({ id: `${k}.A`, label: 'Effective wind area: span between the supports times the projection', sym: 'A', eq: 'L\\,b', sub: `${n(c.L)}\\times${n(c.b)}`, value: c.L * c.b, unit: 'ft^{2}', d: 1, ref, note: 'The width L/3 that the definition allows is not used: it would lower the pressure on a narrow fin.' }) };
    const w = Math.max(c.w, c.L / 3); return { A: c.L * w, s: S({ id: `${k}.A`, label: 'Effective wind area: span times effective width', sym: 'A', eq: 'L\\,\\text{max}(w,\\ L/3)', sub: `${n(c.L)}\\times\\text{max}(${n(c.w)},\\ ${n(c.L / 3)})`, value: c.L * w, unit: 'ft^{2}', d: 1, ref }) };
  }
  /* one coefficient, read from its figure */
  function coef(P, set, sign, z, A, o) {
    return line(P, C().SETS[set][sign][z], C().FIG[P.ed][set], A, o);
  }
  function line(P, pts, fig, A, o) {
    const q = C().at(pts, A), f = o.red ? 0.9 : 1, v = f * q.v, e = q.a ? C().eq([q.a, q.b])[0] : null, lim = pts[0][0], hi = pts[pts.length - 1][0], r = `${f}\\,`, br = o.red ? [r + '(', ')'] : ['', ''];
    const eqn = a => `${neg(e[2], 4)} ${e[3] < 0 ? '\\minus' : '+'} ${n(Math.abs(e[3]), 4)}${a}`, flat = `${A <= lim ? `${n(lim, 0)} ft² or less` : `${n(hi, 0)} ft² or more`}: the flat part of the curve.`;
    return { v, s: S({ id: o.id, label: o.label, sym: o.sym || '(GC_{p})', eq: e ? br[0] + eqn('\\,\\log A') + br[1] : o.red ? `0.9\\,(GC_{p})_{fig}` : '', sub: e ? br[0] + eqn(`\\,\\log ${n(A, 1)}`) + br[1] : o.red ? `0.9\\times${par(q.v)}` : '', value: v, d: 3, ref: `${CODE(P)} ${fig}`, note: [e ? '' : `The area is ${flat}`, o.red ? 'Less 10 % for a roof slope of 10° or less.' : '', o.note || ''].filter(Boolean).join(' ') }) };
  }
  /* a coefficient between two figures or two lines of a figure: m = { t, sym, x, x0, x1, d, what } (null: the first line alone) */
  function mixed(P, a, b, m, A, o) {
    if (!m || m.t <= 0) { const q = line(P, a.pts, a.fig, A, o); return { v: q.v, ss: [q.s] }; } if (m.t >= 1) { const q = line(P, b.pts, b.fig, A, o); return { v: q.v, ss: [q.s] }; }
    if (JSON.stringify(a.pts) === JSON.stringify(b.pts)) { const q = line(P, a.pts, a.fig, A, Object.assign({}, o, { note: `The curve is the same at ${m.what} ${n(m.x0, m.d)}${m.u} and ${n(m.x1, m.d)}${m.u}.` })); return { v: q.v, ss: [q.s] }; }
    const u = line(P, a.pts, a.fig, A, Object.assign({}, o, { id: o.id + '1', label: `${o.label}: at ${m.what} ${n(m.x0, m.d)}${m.u}`, sym: '(GC_{p})_{1}' })), w = line(P, b.pts, b.fig, A, Object.assign({}, o, { id: o.id + '2', label: `${o.label}: at ${m.what} ${n(m.x1, m.d)}${m.u}`, sym: '(GC_{p})_{2}' })), v = u.v + (w.v - u.v) * m.t;
    return { v, ss: [u.s, w.s, S({ id: o.id, label: `${o.label}: at ${m.what} ${n(m.x, m.d + 1)}${m.u}`, sym: o.sym || '(GC_{p})', eq: `(GC_{p})_{1} + [(GC_{p})_{2} \\minus (GC_{p})_{1}]\\,\\frac{${m.sym} \\minus ${n(m.x0, m.d)}}{${n(m.x1, m.d)} \\minus ${n(m.x0, m.d)}}`, sub: `${neg(u.v, 3)} + [${neg(w.v, 3)} \\minus ${par(u.v, 3)}]\\,\\frac{${n(m.x, m.d + 1)} \\minus ${n(m.x0, m.d)}}{${n(m.x1, m.d)} \\minus ${n(m.x0, m.d)}}`, value: v, d: 3, ref: `${CODE(P)} ${b.fig}` })] };
  }
  /* the coefficient of a steeper roof, in zone z. Where the curve depends on the slope (R.ends), its ends are worked first */
  const ENDS = [['v1', '(GC_{p})_{a}', 'the coefficient of a small area', '', 2], ['a1', 'A_{a}', 'it holds up to this area', 'ft^{2}', 1], ['v2', '(GC_{p})_{b}', 'the coefficient of a large area', '', 3], ['a2', 'A_{b}', 'it holds from this area on', 'ft^{2}', 1]];
  function steep(P, R, sign, z, A, o) {
    const K = C(), F = K.FIG[P.ed], th = P.bldg.theta, g = s => ({ pts: K.curves(R, s)[sign][z], fig: F[s] }), q = mixed(P, g(R.set), R.mix && g(R.mix.set), R.mix, A, o), e = sign === 'neg' && R.ends && R.ends[z]; if (!e) return q;
    return { v: q.v, ss: ENDS.filter(([k]) => Array.isArray(e[k])).map(([k, sym, t, unit, d]) => { const [c0, c1, m] = e[k], pr = x => `${neg(c0, k[0] === 'v' ? 4 : 0)} ${c1 < 0 ? '\\minus' : '+'} ${n(Math.abs(c1), k[0] === 'v' ? 4 : 3)}${x}`; return S({ id: `${o.id}${k}`, label: `${o.label}: ${t}`, sym, eq: m == null ? pr('\\,\\theta_{r}') : `\\text{max}(${pr('\\,\\theta_{r}')},\\ ${m})`, sub: m == null ? pr(`\\times${n(th, 1)}`) : `\\text{max}(${pr(`\\times${n(th, 1)}`)},\\ ${m})`, value: K.end(e[k], th), unit, d: k[0] === 'v' ? 3 : d, ref: `${CODE(P)} ${F[R.set]}`, note: m == null ? '' : `The figure prints both ${m} ft² and this equation. The larger area gives the larger suction.` }); }).concat(q.ss) };
  }
  function work(P, W, D, c, i) {
    const k = (c.kind === 'fin' ? 'f' : 'c') + (i + 1), r = { c, i, k, kind: c.kind, err: null, A: 0, rows: [], steps: [], qs: [] }, kd = P.ed === '7-22' ? P.crit.Kd : 1, K = P.ed === '7-22', E = EQ[P.ed], code = CODE(P), pm = P.crit.pmin, gi = window.CWWind.gcpi(P), add = s => { r.steps.push(s); return s; };
    const kt = K ? 'K_{d}' : '', ks = K ? `\\times${n(P.crit.Kd)}` : '', b = P.bldg;
    const R = D.R; if ((c.kind === 'roof' || c.kind === 'over') && R.err) { r.err = R.err; return r; }
    if (c.kind === 'over' && !R.flat && !C().SETS[R.set].over && P.ed === '7-16') { r.err = b.roof === 'hip' ? `the overhang of a hip roof with this slope has its own figure, ${code} Fig. ${b.theta <= 20 ? '30.3-2F' : '30.3-2I'}, and this app does not have its values. Use the kind "Other" and enter them.` : `${code} gives no coefficients for the overhang of a roof with one slope steeper than 3°. Use the kind "Other".`; return r; }
    if (c.kind === 'over' && R.set === 'roofHigh') { r.err = `the overhang coefficients in this app are for buildings up to 60 ft, or for a roof slope above 10°. Use the kind "Other".`; return r; }
    if (c.kind === 'par' && (R.err || !R.flat)) { r.err = `the parapet of this app goes with a flat or low-slope roof, and the slope is ${n(b.theta, 1)}°. Use the kind "Other" and enter the coefficients of the figure for this roof.`; return r; }
    if (c.kind === 'par' && !(b.hp > b.h)) { r.err = 'the top of the parapet is not above the roof. Enter its height on the Building tab.'; return r; }
    const ar = area(P, c, k), A = r.A = ar.A; if (!(c.kind === 'ent' || (c.kind === 'fin' && c.fm === 'ent'))) add(ar.s);
    /* the velocity pressures: h always; another height where the component is above the roof, or on a wall of a building above 60 ft */
    const at = (z, id, sub, what) => { const q = { q: W.q(z), sub, id: `q.${id}.q`, z }; if (id !== 'h') r.qs.push({ z, id, sub, what }); return q; }, qh = at(b.h, 'h', 'h', 'the mean roof height'), zk = `z${i + 1}`;
    /* pressure = q Kd (coefficient sum), then the least pressure */
    const press = (id, label, q, eq, sub, v, ref, o) => {
      o = o || {}; const p = q.q * kd * v; add(S({ id: `${k}.${id}`, label, sym: 'p', eq, sub, value: p, unit: 'psf', d: 1, ref: `${code} ${ref}`, note: `${o.note ? o.note + ' ' : ''}Velocity pressure: §${q.id}.` })); if (Math.abs(p) >= pm - 1e-9 || o.raw) return { p, k: `${k}.${id}` };
      const s = o.sg || (p < 0 ? -1 : 1); add(S({ id: `${k}.${id}m`, label: 'The least design pressure governs', sym: 'p', value: s * pm, unit: 'psf', d: 1, ref: `${code} ${E.min}`, note: `The pressure above is less than ${n(pm, 0)} psf.` })); return { p: s * pm, p0: p, k: `${k}.${id}m` };
    };
    const row = (z, t, a, g, gp, gn) => { const q = { z, t, pos: a.p, neg: g.p, pos0: a.p0 == null ? a.p : a.p0, neg0: g.p0 == null ? g.p : g.p0, gp, gn, kp: a.k, kn: g.k }; r.rows.push(q); return q; };
    const NM = C().NAMES, lo = low(P), red = P.crit.red && b.theta <= 10 && lo;
    if (c.kind === 'fin') {
      const top = c.z > b.h + 1e-9, q = top ? at(c.z, zk, 'z', 'the top of the fin') : qh, net = (z, t, N) => {   // the same pressure acts in both directions
        const f = press(`${key(z)}p`, `Net pressure, square to the fin, in both directions${t ? `: ${t}` : ''}`, q, `q_{${q.sub}}${kt}(GC_{pn})`, `${n(q.q, 1)}${ks}\\times${n(N, 3)}`, N, lo ? E.low : E.high, { note: 'With the net coefficient in place of the two terms.' }); row(z, t ? t[0].toUpperCase() + t.slice(1) : 'Net coefficient as entered', f, { p: -f.p, p0: f.p0 == null ? null : -f.p0, k: f.k }, N, -N);
      };
      if (c.fm === 'ent') { add(S({ id: `${k}.N`, label: 'Net pressure coefficient', sym: '(GC_{pn})', value: c.cf, d: 3, ref: c.src || '', note: 'As entered.' })); net('e', '', c.cf); }
      else zonesOf(P, D, c).forEach(z => { const w = wallSet(P), nm = NM[z][0].toLowerCase() + NM[z].slice(1), x = key(z), p = coef(P, w, 'pos', z, A, { id: `${k}.${x}a`, sym: '(GC_{p})^{+}', label: `Pressure on one face, ${nm}` }), s = coef(P, w, 'neg', z, A, { id: `${k}.${x}b`, sym: '(GC_{p})^{\\minus}', label: `Suction on the other face, ${nm}` }); add(p.s); add(s.s); const N = p.v - s.v; add(S({ id: `${k}.${x}N`, label: `Net pressure coefficient, ${nm}`, sym: '(GC_{pn})', eq: '(GC_{p})^{+} \\minus (GC_{p})^{\\minus}', sub: `${n(p.v, 3)} \\minus ${par(s.v, 3)}`, value: N, d: 3, ref: `${code} ${P.ed === '7-16' ? 'Section 30.8' : 'Section 30.6'}, as load case B of a parapet` })); net(z, nm, N); });
    } else if (c.kind === 'wall') {
      const w = wallSet(P), qz = lo || Math.abs(c.z - b.h) < 1e-9 ? qh : at(c.z, zk, 'z', 'the top of the component'), ref = lo ? E.low : E.high;
      zonesOf(P, D, c).forEach(z => { const x = key(z), p = coef(P, w, 'pos', z, A, { id: `${k}.${x}a`, label: `External pressure coefficient, toward the wall, ${NM[z].slice(0, 6).toLowerCase()}`, red }), s = coef(P, w, 'neg', z, A, { id: `${k}.${x}b`, label: `External pressure coefficient, away from the wall, ${NM[z].slice(0, 6).toLowerCase()}`, red }); add(p.s); add(s.s);
        let a; if (qz === qh) a = press(`${x}p`, `Pressure toward the wall, ${NM[z].slice(0, 6).toLowerCase()}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${n(p.v, 3)} \\minus (\\minus ${n(gi)})]`, p.v + gi, ref);
        else { const v = kd * (qz.q * p.v + qh.q * gi), eq = { q: 1, id: qz.id }; a = press(`${x}p`, `Pressure toward the wall, ${NM[z].slice(0, 6).toLowerCase()}`, eq, `q_{z}${kt}(GC_{p}) \\minus q_{h}${kt}(GC_{pi})`, `${n(qz.q, 1)}${ks}\\times${n(p.v, 3)} \\minus ${n(qh.q, 1)}${ks}\\times(\\minus ${n(gi)})`, v / kd, ref, { note: 'The internal pressure is taken at the mean roof height.' }); }
        const g = press(`${x}n`, `Pressure away from the wall, ${NM[z].slice(0, 6).toLowerCase()}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${neg(s.v, 3)} \\minus ${n(gi)}]`, s.v - gi, ref); row(z, NM[z], a, g, p.v, s.v); });
    } else if (c.kind === 'over') {
      const S0 = C().SETS[R.set], fig = !!S0.over, zn = z => C().name(R.set, z), wall = low(P) ? 'wallLow' : 'wallHigh', ref = E.over;
      zonesOf(P, D, c).forEach(z => { const x = key(z), q0 = zn(z).split(',')[0].toLowerCase(), P0 = R.flat ? coef(P, R.set, 'pos', z === '1' ? 1 : z, A, { id: `${k}.${x}a`, label: `Coefficient of the roof, toward it, ${q0}` }) : null, p = P0 ? { v: P0.v, ss: [P0.s] } : steep(P, R, 'pos', z, A, { id: `${k}.${x}a`, label: `Coefficient of the roof, toward it, ${q0}` }); p.ss.forEach(add); let g;
        if (fig) { const s = line(P, S0.over[z], C().FIG[P.ed][R.set], A, { id: `${k}.${x}b`, sym: '(GC_{p})', label: `Net coefficient of the overhang, upward, ${q0}`, note: 'The figure has the two faces together.' }); add(s.s); g = s.v; }
        else { const u = steep(P, R, 'neg', z, A, { id: `${k}.${x}b`, sym: '(GC_{p})_{r}', label: `Coefficient of the roof above the overhang, ${q0}` }), w = coef(P, wall, 'pos', 4, A, { id: `${k}.${x}c`, sym: '(GC_{p})_{w}', label: 'Coefficient of the wall, which acts under the overhang' }); u.ss.forEach(add); add(w.s); g = u.v - w.v; add(S({ id: `${k}.${x}N`, label: `Net coefficient of the overhang, upward, ${q0}`, sym: '(GC_{p})', eq: '(GC_{p})_{r} \\minus (GC_{p})_{w}', sub: `${neg(u.v, 3)} \\minus ${n(w.v, 3)}`, value: g, d: 3, ref: `${code} Section 30.7`, note: 'The pressure of the wall acts up on the lower face, and adds to the suction on the roof.' })); }
        const a = press(`${x}p`, `Pressure downward, ${q0}`, qh, `q_{h}${kt}(GC_{p})`, `${n(qh.q, 1)}${ks}\\times${n(p.v, 3)}`, p.v, ref), e = press(`${x}n`, `Net pressure upward, ${q0}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${neg(g, 3)} \\minus ${n(gi)}]`, g - gi, ref); row(z, zn(z), a, e, p.v, g); });
    } else if (c.kind === 'can') {
      const ev = window.CWWind.eave(P), he = ev.he, rt = c.z / he; if (!(he > 0) || rt > 1 + 1e-9) { r.err = !(he > 0) ? 'the slope and the plan put the eave at or below the ground. Check the height, the slope and the side the ridge runs along.' : `the canopy is at ${n(c.z, 1)} ft, above the eave at ${n(he, 1)} ft.`; r.steps = []; return r; }
      const N = C().can(P, rt); if (N.err) { r.err = N.err; r.steps = []; return r; } add(S({ id: `${k}.r`, label: 'Height of the canopy against the eave', sym: 'h_{c}/h_{e}', eq: '', sub: `\\frac{${n(c.z, 1)}}{${n(he, 1)}}`, value: rt, d: 2, ref: `${code} ${N.figB}`, note: `Mean eave height: §z.he. The curve for ${N.band} applies.` }));
      const two = (id, t, up, dn, X, sym, fig) => { const one = (d, l, pts) => { const q = line(P, pts, fig, A, { id: `${k}.${id}${d}`, sym, label: l }); add(q.s); return q.v; }, a = one('a', `${t}: coefficient, ${dn}`, X.pos), g = one('b', `${t}: coefficient, ${up}`, X.neg), pr = (d, l, v) => press(`${id}${d}`, `${t}: pressure ${l}`, qh, `q_{h}${kt}${sym}`, `${n(qh.q, 1)}${ks}\\times${par(v, 3)}`, v, E.can); row(id, t, pr('p', dn, a), pr('n', up, g), a, g); };
      two('n', 'Both faces together', 'upward', 'downward', N.net, '(GC_{pn})', N.figB); if (c.two) { two('u', 'Upper surface', 'away from it', 'toward it', N.up, '(GC_{p})', N.figA); two('l', 'Lower surface', 'away from it', 'toward it', N.lo, '(GC_{p})', N.figA); }
    } else if (c.kind === 'roof' && !R.flat) {
      const ref = E.low; zonesOf(P, D, c).forEach(z => { const x = key(z), t = C().name(R.set, z), q0 = t.split(',')[0].toLowerCase(), p = steep(P, R, 'pos', z, A, { id: `${k}.${x}a`, label: `External pressure coefficient, toward the roof, ${q0}` }), s = steep(P, R, 'neg', z, A, { id: `${k}.${x}b`, label: `External pressure coefficient, away from the roof, ${q0}` }); p.ss.forEach(add); s.ss.forEach(add);
        const a = press(`${x}p`, `Pressure toward the roof, ${q0}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${n(p.v, 3)} \\minus (\\minus ${n(gi)})]`, p.v + gi, ref), g = press(`${x}n`, `Pressure away from the roof, ${q0}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${neg(s.v, 3)} \\minus ${n(gi)}]`, s.v - gi, ref); row(z, t, a, g, p.v, s.v); });
    } else if (c.kind === 'roof') {
      const w = roofSet(P), ref = lo ? E.low : E.high, T = tall(P);
      zonesOf(P, D, c).forEach(z => { const x = key(z), zn = T && z === 3 ? 2 : z, nz = T && z === 3 ? 'Zone 3 is taken as zone 2: the parapet is 3 ft high or more.' : '', q0 = NM[z].split(',')[0].toLowerCase(), up = T && lo && (z === 2 || z === 3), has = C().SETS[w].pos[z];
        const p = up ? coef(P, 'wallLow', 'pos', z + 2, A, { id: `${k}.${x}a`, label: `External pressure coefficient, toward the roof, ${q0}`, note: `The value of wall zone ${z + 2}: the parapet is 3 ft high or more (${C().FIG[P.ed].roofLow}, note 5).` }) : has ? coef(P, w, 'pos', z, A, { id: `${k}.${x}a`, label: `External pressure coefficient, toward the roof, ${q0}` }) : null, s = coef(P, w, 'neg', zn, A, { id: `${k}.${x}b`, label: `External pressure coefficient, away from the roof, ${q0}`, note: nz }); if (p) add(p.s); add(s.s);
        let a; if (p) a = press(`${x}p`, `Pressure toward the roof, ${q0}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${n(p.v, 3)} \\minus (\\minus ${n(gi)})]`, p.v + gi, ref); else { add(S({ id: `${k}.${x}p`, label: `Pressure toward the roof, ${q0}`, sym: 'p', value: pm, unit: 'psf', d: 1, ref: `${code} ${E.min}`, note: 'The figure has no coefficient toward the roof. The least design pressure is used.' })); a = { p: pm, k: `${k}.${x}p` }; }
        const g = press(`${x}n`, `Pressure away from the roof, ${q0}`, qh, `q_{h}${kt}[(GC_{p}) \\minus (GC_{pi})]`, `${n(qh.q, 1)}${ks}\\,[${neg(s.v, 3)} \\minus ${n(gi)}]`, s.v - gi, ref); row(z, NM[z], a, g, p ? p.v : null, s.v); });
    } else if (c.kind === 'par') {
      const w = wallSet(P), rf = roofSet(P), qp = at(b.hp, 'p', 'p', 'the top of the parapet'), T = tall(P);
      zonesOf(P, D, c).forEach(z => { const wz = +z[0], rz = T && z[1] === '3' ? 2 : +z[1], at0 = z === '42' ? 'away from the corners' : 'at the corners', p = coef(P, w, 'pos', wz, A, { id: `${k}.${z}a`, sym: '(GC_{p})^{+}', label: `Positive wall coefficient, zone ${wz}` }), s = coef(P, w, 'neg', wz, A, { id: `${k}.${z}b`, sym: '(GC_{p})^{\\minus}_{w}', label: `Negative wall coefficient, zone ${wz}` }), u = coef(P, rf, 'neg', rz, A, { id: `${k}.${z}c`, sym: '(GC_{p})^{\\minus}_{r}', label: `Negative roof coefficient, zone ${z[1]}`, note: T && z[1] === '3' ? 'Zone 3 is taken as zone 2: the parapet is 3 ft high or more.' : '' }); [p, s, u].forEach(q => add(q.s));
        const two = (id, l, v, e, sg) => press(id, l, qp, `${sg < 0 ? '\\minus ' : ''}q_{p}${kt}[(GC_{p})^{+} \\minus (GC_{p})^{\\minus}_{${e}}]`, `${sg < 0 ? '\\minus ' : ''}${n(qp.q, 1)}${ks}\\,[${n(p.v, 3)} \\minus ${par(v, 3)}]`, sg * (p.v - v), E.par, { note: 'The internal pressure acts on both faces and cancels.' });
        const a = two(`${z}p`, `Load case A, windward parapet, toward the roof, ${at0}`, u.v, 'r', 1), g = two(`${z}n`, `Load case B, leeward parapet, outward, ${at0}`, s.v, 'w', -1); row(z, z === '42' ? 'Zones 4 and 2, away from the corners' : 'Zones 5 and 3, at the corners', a, g, p.v - u.v, -(p.v - s.v)); });
    } else {
      const q = c.q === 'z' ? at(c.z, zk, 'z', 'the height of the component') : qh, g0 = c.gi ? gi : 0, one = (id, l, v, sg) => { add(S({ id: `${k}.${id}c`, label: `Pressure coefficient ${l}`, sym: '(GC_{p})', value: v, d: 3, ref: c.src || '', note: 'As entered.' })); const s = v + sg * g0, e = press(id, `Pressure ${l}`, q, c.gi ? `q_{${q.sub}}${kt}[(GC_{p}) \\minus (GC_{pi})]` : `q_{${q.sub}}${kt}(GC_{p})`, c.gi ? `${n(q.q, 1)}${ks}\\,[${neg(v, 3)} \\minus ${sg > 0 ? `(\\minus ${n(gi)})` : n(gi)}]` : `${n(q.q, 1)}${ks}\\times${par(v, 3)}`, s, c.gi ? E.low : 'Chapter 30', { sg }); return e; };
      row('e', 'Coefficients as entered', one('ep', 'toward the surface', c.cp, 1), one('en', 'away from the surface', c.cn, -1), c.cp, c.cn);
    }
    r.pos = r.rows.reduce((a, q) => (!a || q.pos > a.pos ? q : a), null); r.neg = r.rows.reduce((a, q) => (!a || q.neg < a.neg ? q : a), null);
    if (c.kind === 'can') { r.pos = r.neg = r.rows[0]; }
    if (c.kind === 'fin') {
      const g = r.pos, t = c.ang * Math.PI / 180; r.along = g.pos * Math.sin(t); r.out = g.pos * Math.abs(Math.cos(t));
      add(S({ id: `${k}.al`, label: 'Part of the net pressure along the wall', sym: 'p_{a}', eq: 'p\\,\\sin\\theta', sub: `${n(g.pos, 1)}\\times\\sin ${n(c.ang, 0)}^{\\circ}`, value: r.along, unit: 'psf', d: 1, ref: 'Statics', note: `Per square foot of the fin. θ is the angle between the fin and the wall. Net pressure: §${g.kp}.` }));
      add(S({ id: `${k}.ou`, label: 'Part of the net pressure square to the wall', sym: 'p_{o}', eq: 'p\\,\\cos\\theta', sub: `${n(g.pos, 1)}\\times\\cos ${n(c.ang, 0)}^{\\circ}`, value: r.out, unit: 'psf', d: 1, ref: 'Statics', note: 'Per square foot of the fin, toward the wall or away from it.' }));
    }
    return r;
  }
  window.CWComps = { work, zonesOf, wallSet, roofSet, tall };
})();
