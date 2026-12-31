/* apps/steel-connection/engine/checks.js — the limit states shared by the connections (window.SCChecks). No DOM.
   AISC 360-16 (LRFD and ASD). One context per connection and load row: ctx(method, row) -> X; X.check(id, tab, label, ref) -> C, whose steps are worked with
   C.add (shared/steps.js), C.avail (nominal -> φRn or Rn/Ω) and closed with C.ratio (demand / capacity). X.list holds the finished checks:
   { id, tab, label, ref, ratio, ok, step, steps }. */
(function () {
  'use strict';
  const S = window.SharedSteps, n = S.n, M = window.SCModel, SP = 'AISC 360-16 ', MN = 'AISC Manual 15th Ed. ';
  const dk = v => { const a = Math.abs(v); return a >= 1000 ? 0 : a >= 100 ? 1 : 2; }, k = v => (Math.abs(v) >= 1000 ? S.g(v, 0) : n(v, dk(v)));   // kips and kip-in as shown
  const PHI = { y: [0.90, 1.67], v: [1.00, 1.50], r: [0.75, 2.00] };   // tension/flexure/compression yielding; shear yielding; rupture, bolts, welds, block shear
  function ctx(method, row) {
    const L = method !== 'ASD', u = L ? 'u' : 'a', X = { method, L, u, row: row || {}, list: [] };
    X.f = f => (L ? f[0] : 1 / f[1]);
    X.check = (id, tab, label, ref) => {
      const w = S.work(id), C = { id, tab, label, ref, add: w.add, steps: w.steps };
      /* av: the available strength from the nominal one */
      C.av = (sid, Rn, f, o) => { o = o || {}; const sym = o.sym || 'R_{n}', nm = o.show || k(Rn); return w.add({ id: sid, label: o.label || 'Available strength', sym: L ? `\\phi ${sym}` : `${sym}/\\Omega`, eq: L ? `${n(f[0])}\\,${sym}` : `\\frac{${sym}}{${n(f[1])}}`, sub: L ? `${n(f[0])} \\times ${nm}` : `\\frac{${nm}}{${n(f[1])}}`, value: Rn * X.f(f), unit: o.unit || 'kip', d: o.d == null ? dk(Rn * X.f(f)) : o.d, ref: o.ref || '', note: o.note || '' }); };
      const done = (ratio, ok, step) => { const c = { id, tab, label, ref, ratio, ok, step: `${id}.${step}`, steps: w.steps, row: X.row }; X.list.push(c); return c; };
      C.ratio = (req, cap, a, b, o) => { o = o || {}; const r = req === 0 ? 0 : cap > 0 ? Math.abs(req) / cap : 99, ok = r <= 1 + 1e-9; w.add({ id: 'ck', label: label + (o.of ? `, ${o.of}` : ''), sym: `\\frac{${a}}{${b}}`, eq: `\\frac{${o.fmt ? o.fmt(Math.abs(req)) : k(Math.abs(req))}}{${o.fmt ? o.fmt(cap) : k(cap)}}`, sub: '', value: r, unit: '', d: 2, ok, ratio: true, ref, note: o.note || '' }); return done(r, ok, 'ck'); };
      C.inter = (r, sym, eq, sub, o) => { const ok = r <= 1 + 1e-9; w.add({ id: 'ck', label, sym, eq, sub, value: r, unit: '', d: 3, ok, ratio: true, ref: (o && o.ref) || ref, note: (o && o.note) || '' }); return done(r, ok, 'ck'); };
      return C;
    };
    X.cap = sym => (L ? `\\phi ${sym}` : `${sym}/\\Omega`);
    X.V = `V_{${u}}`; X.N = `N_{${u}}`; X.R = `R_{${u}}`; X.Mo = `M_{${u}}`; X.P = `P_{${u}}`;
    return X;
  }

  /* ---- bolts ---- */
  /* the strength of one bolt in shear, ns shear planes; long: length of an end-loaded pattern (Table J3.2 note b) */
  function boltShear(C, X, b, ns, o) {
    o = o || {}; const B = M.BOLT[b.grp], F0 = B[b.thr], lg = o.long > 38, Fnv = lg ? 0.833 * F0 : F0, Ab = Math.PI * o_d(b, o) ** 2 / 4, d = o_d(b, o);
    C.add({ id: 'Ab', label: 'Area of a bolt', sym: 'A_{b}', eq: '\\frac{\\pi d^{2}}{4}', sub: `\\frac{\\pi \\times ${n(d, 3)}^{2}}{4}`, value: Ab, unit: 'in^{2}', d: 3 });
    const rn = C.add({ id: 'rv', label: `Bolt shear, ${B.label}, threads ${b.thr === 'N' ? 'in' : 'out of'} the shear plane${ns > 1 ? ', double shear' : ''}`, sym: 'r_{nv}', eq: `${ns > 1 ? ns + '\\,' : ''}F_{nv} A_{b}`, sub: `${ns > 1 ? ns + ' \\times ' : ''}${n(Fnv, 1)} \\times ${n(Ab, 3)}`, value: ns * Fnv * Ab, unit: 'kip', d: 1, ref: SP + 'Eq. J3-1, Table J3.2', note: lg ? 'The pattern is longer than 38 in: the shear stress is reduced to 83.3 %.' : '' });
    return { rn, Ab, Fnv, d };
  }
  const o_d = (b, o) => (o && o.d) || b.d;
  /* bearing and tearout of one ply at one bolt. c: 2.4/1.2 or 3.0/1.5; lc: [[name, value]…] */
  function bearing(C, id, what, d, t, Fu, lc, def, mult) {
    const c1 = def ? 2.4 : 3.0, c2 = def ? 1.2 : 1.5, m = mult || 1, mt = m > 1 ? `${m} \\times ` : '', ms = m > 1 ? `${m}\\,` : '';
    const rb = C.add({ id: id + 'b', label: `Bearing on ${what}`, sym: 'r_{nb}', eq: `${ms}${n(c1, 1)}\\,d\\,t F_{u}`, sub: `${mt}${n(c1, 1)} \\times ${n(d, 3)} \\times ${n(t, 3)} \\times ${n(Fu, 0)}`, value: m * c1 * d * t * Fu, unit: 'kip', d: 1, ref: SP + (def ? 'Eq. J3-6a' : 'Eq. J3-6b') });
    const out = lc.map(([nm, eq, sub, v, key]) => { const L = C.add({ id: id + 'l' + key, label: `Clear distance, ${nm}, ${what}`, sym: 'l_{c}', eq, sub, value: Math.max(0, v), unit: 'in', d: 3 }); const rt = C.add({ id: id + 't' + key, label: `Tearout, ${nm}, ${what}`, sym: 'r_{nt}', eq: `${ms}${n(c2, 1)}\\,l_{c} t F_{u}`, sub: `${mt}${n(c2, 1)} \\times ${n(L, 3)} \\times ${n(t, 3)} \\times ${n(Fu, 0)}`, value: m * c2 * L * t * Fu, unit: 'kip', d: 1, ref: SP + (def ? 'Eq. J3-6c' : 'Eq. J3-6d') }); return Math.min(rb, rt); });
    return { rb, r: out };
  }
  /* slip of one bolt (J3.8), with the applied tension Tb0 on nb bolts (J3.9) */
  function slip(C, X, b, ns, T, nb, o) {
    const d = o_d(b, o), q = M.size(d), Tb = q[b.grp], mu = b.surf === 'B' ? 0.50 : 0.30, r0 = C.add({ id: 'rs', label: `Slip resistance of a bolt, Class ${b.surf} surface`, sym: 'r_{ns}', eq: '\\mu D_{u} h_{f} T_{b} n_{s}', sub: `${n(mu)} \\times 1.13 \\times 1.0 \\times ${Tb} \\times ${ns}`, value: mu * 1.13 * Tb * ns, unit: 'kip', d: 2, ref: SP + 'Eq. J3-4, Table J3.1' });
    if (!(T > 0)) return r0;
    const ksc = C.add({ id: 'ks', label: 'Factor for the applied tension', sym: 'k_{sc}', eq: `1 - \\frac{${X.L ? '' : '1.5'}T_{${X.u}}}{D_{u} T_{b} n_{b}}`, sub: `1 - \\frac{${X.L ? '' : '1.5 \\times '}${k(T)}}{1.13 \\times ${Tb} \\times ${nb}}`, value: Math.max(0, 1 - (X.L ? 1 : 1.5) * T / (1.13 * Tb * nb)), unit: '', d: 3, ref: SP + (X.L ? 'Eq. J3-5a' : 'Eq. J3-5b') });
    return C.add({ id: 'rk', label: 'Slip resistance with the tension', sym: 'k_{sc} r_{ns}', eq: '', sub: `${n(ksc, 3)} \\times ${n(r0)}`, value: ksc * r0, unit: 'kip', d: 2 });
  }
  /* the tension strength of one bolt with the shear it carries (J3.7) */
  function boltTension(C, X, b, V, nb, o) {
    const B = M.BOLT[b.grp], d = o_d(b, o), Ab = Math.PI * d * d / 4, f = PHI.r;
    const frv = C.add({ id: 'fv', label: 'Shear stress in a bolt', sym: 'f_{rv}', eq: `\\frac{${X.V}}{n_{b} A_{b}}`, sub: `\\frac{${k(V)}}{${nb} \\times ${n(Ab, 3)}}`, value: V / (nb * Ab), unit: 'ksi', d: 2 });
    const Ft = C.add({ id: 'Ft', label: 'Tensile stress with the shear', sym: "F'_{nt}", eq: X.L ? '1.3F_{nt} - \\frac{F_{nt}}{\\phi F_{nv}} f_{rv} \\le F_{nt}' : '1.3F_{nt} - \\frac{\\Omega F_{nt}}{F_{nv}} f_{rv} \\le F_{nt}', sub: X.L ? `1.3 \\times ${B.Fnt} - \\frac{${B.Fnt}}{0.75 \\times ${B[b.thr]}} \\times ${n(frv)}` : `1.3 \\times ${B.Fnt} - \\frac{2.00 \\times ${B.Fnt}}{${B[b.thr]}} \\times ${n(frv)}`, value: Math.max(0, Math.min(B.Fnt, 1.3 * B.Fnt - B.Fnt / (B[b.thr] * X.f(f)) * frv)), unit: 'ksi', d: 1, ref: SP + (X.L ? 'Eq. J3-3a' : 'Eq. J3-3b') });
    const rn = C.add({ id: 'rt', label: 'Tensile strength of a bolt', sym: 'r_{nt}', eq: "F'_{nt} A_{b}", sub: `${n(Ft, 1)} \\times ${n(Ab, 3)}`, value: Ft * Ab, unit: 'kip', d: 1, ref: SP + 'Eq. J3-2' });
    return { rn, Tc: C.av('Tc', rn, f, { sym: 'r_{nt}', label: 'Available tension of a bolt without prying', d: 1 }) };
  }
  /* prying of a fitting (AISC Manual Part 9): the tension a bolt can carry with the fitting t, Fu; b0 bolt line to the face of the web, a0 bolt line to the edge */
  function prying(C, X, id, what, q) {
    const { d, dh, t, Fu, p, Tc } = q, a = Math.min(q.a, 1.25 * q.b), b1 = q.b - d / 2, a1 = a + d / 2, rho = b1 / a1, de = 1 - dh / p, f = PHI.y;
    C.add({ id: id + 'b', label: `${what}: bolt line to the face of the web, less half a bolt`, sym: "b'", eq: 'b - \\frac{d}{2}', sub: `${n(q.b, 3)} - \\frac{${n(d, 3)}}{2}`, value: b1, unit: 'in', d: 3, ref: MN + 'Part 9' });
    C.add({ id: id + 'a', label: `${what}: bolt line to the edge, plus half a bolt`, sym: "a'", eq: 'a + \\frac{d}{2}, a \\le 1.25b', sub: `${n(a, 3)} + \\frac{${n(d, 3)}}{2}`, value: a1, unit: 'in', d: 3 });
    C.add({ id: id + 'r', label: 'Ratio of the two', sym: '\\rho', eq: "\\frac{b'}{a'}", sub: `\\frac{${n(b1, 3)}}{${n(a1, 3)}}`, value: rho, unit: '', d: 3 });
    C.add({ id: id + 'd', label: 'Net to gross width at the bolt line', sym: '\\delta', eq: "1 - \\frac{d'}{p}", sub: `1 - \\frac{${n(dh, 4)}}{${n(p, 3)}}`, value: de, unit: '', d: 3, note: 'p is the plate length per row of bolts, at most the spacing.' });
    const tc = C.add({ id: id + 'c', label: 'Thickness that develops the bolt without prying', sym: 't_{c}', eq: X.L ? "\\sqrt{\\frac{4 T_{c} b'}{\\phi p F_{u}}}" : "\\sqrt{\\frac{\\Omega 4 T_{c} b'}{p F_{u}}}", sub: X.L ? `\\sqrt{\\frac{4 \\times ${n(Tc, 1)} \\times ${n(b1, 3)}}{0.90 \\times ${n(p, 3)} \\times ${n(Fu, 0)}}}` : `\\sqrt{\\frac{1.67 \\times 4 \\times ${n(Tc, 1)} \\times ${n(b1, 3)}}{${n(p, 3)} \\times ${n(Fu, 0)}}}`, value: Math.sqrt(4 * Tc * b1 / (X.f(f) * p * Fu)), unit: 'in', d: 3 });
    const al = C.add({ id: id + 'l', label: 'Prying', sym: "\\alpha'", eq: '\\frac{1}{\\delta (1 + \\rho)} \\left( \\left( \\frac{t_{c}}{t} \\right)^{2} - 1 \\right)', sub: `\\frac{1}{${n(de, 3)} \\times (1 + ${n(rho, 3)})} \\left( \\left( \\frac{${n(tc, 3)}}{${n(t, 3)}} \\right)^{2} - 1 \\right)`, value: ((tc / t) ** 2 - 1) / (de * (1 + rho)), unit: '', d: 2 });
    const Q = C.add({ id: id + 'Q', label: al > 1 ? 'The fitting governs' : al < 0 ? 'No prying' : 'Bolt and fitting together', sym: 'Q', eq: al > 1 ? '\\left( \\frac{t}{t_{c}} \\right)^{2} (1 + \\delta)' : al < 0 ? '' : "\\left( \\frac{t}{t_{c}} \\right)^{2} (1 + \\delta \\alpha')", sub: al < 0 ? '' : `\\left( \\frac{${n(t, 3)}}{${n(tc, 3)}} \\right)^{2} (1 + ${n(de, 3)}${al > 1 ? '' : ` \\times ${n(al)}`})`, value: al < 0 ? 1 : (t / tc) ** 2 * (1 + de * Math.min(1, al)), unit: '', d: 3 });
    return C.add({ id: id + 'T', label: `Available tension of a bolt, ${what}`, sym: 'T_{av}', eq: 'Q T_{c}', sub: `${n(Q, 3)} \\times ${n(Tc, 1)}`, value: Q * Tc, unit: 'kip', d: 2, ref: MN + 'Part 9' });
  }

  /* ---- plates, webs and legs (J4) ---- */
  const area = (C, id, label, sym, eq, sub, value) => C.add({ id, label, sym, eq, sub, value: Math.max(0, value), unit: 'in^{2}', d: 3 });
  function shearYield(C, X, Fy, Agv) { const Rn = C.add({ id: 'Rn', label: 'Shear yielding', sym: 'V_{n}', eq: '0.60F_{y} A_{gv}', sub: `0.60 \\times ${n(Fy, 0)} \\times ${n(Agv, 3)}`, value: 0.6 * Fy * Agv, unit: 'kip', d: 1, ref: SP + 'Eq. J4-3' }); return C.av('Rc', Rn, PHI.v, { sym: 'V_{n}' }); }
  function shearRupture(C, X, Fu, Anv) { const Rn = C.add({ id: 'Rn', label: 'Shear rupture', sym: 'V_{n}', eq: '0.60F_{u} A_{nv}', sub: `0.60 \\times ${n(Fu, 0)} \\times ${n(Anv, 3)}`, value: 0.6 * Fu * Anv, unit: 'kip', d: 1, ref: SP + 'Eq. J4-4' }); return C.av('Rc', Rn, PHI.r, { sym: 'V_{n}' }); }
  function tensionYield(C, X, Fy, Ag) { const Rn = C.add({ id: 'Rn', label: 'Tension yielding', sym: 'R_{n}', eq: 'F_{y} A_{g}', sub: `${n(Fy, 0)} \\times ${n(Ag, 3)}`, value: Fy * Ag, unit: 'kip', d: 1, ref: SP + 'Eq. J4-1' }); return C.av('Rc', Rn, PHI.y); }
  function tensionRupture(C, X, Fu, Ae) { const Rn = C.add({ id: 'Rn', label: 'Tension rupture', sym: 'R_{n}', eq: 'F_{u} A_{e}', sub: `${n(Fu, 0)} \\times ${n(Ae, 3)}`, value: Fu * Ae, unit: 'kip', d: 1, ref: SP + 'Eq. J4-2' }); return C.av('Rc', Rn, PHI.r); }
  /* block shear (J4.3). p: suffix of the step ids; gv, nv, nt: [eq, sub, value] */
  function block(C, X, p, Fy, Fu, gv, nv, nt, Ubs, o) {
    o = o || {}; const Agv = area(C, 'gv' + p, `Gross shear area${o.t || ''}`, 'A_{gv}', gv[0], gv[1], gv[2]), Anv = area(C, 'nv' + p, `Net shear area${o.t || ''}`, 'A_{nv}', nv[0], nv[1], nv[2]), Ant = area(C, 'nt' + p, `Net tension area${o.t || ''}`, 'A_{nt}', nt[0], nt[1], nt[2]);
    const a = 0.6 * Fu * Anv + Ubs * Fu * Ant, b = 0.6 * Fy * Agv + Ubs * Fu * Ant;
    const Rn = C.add({ id: 'Rn' + p, label: `Block shear${o.t || ''}, U_bs = ${n(Ubs, 1)}`.replace('U_bs', 'Ubs'), sym: 'R_{n}', eq: '0.60F_{u} A_{nv} + U_{bs} F_{u} A_{nt} \\le 0.60F_{y} A_{gv} + U_{bs} F_{u} A_{nt}', sub: `0.60 \\times ${n(Fu, 0)} \\times ${n(Anv, 3)} + ${n(Ubs, 1)} \\times ${n(Fu, 0)} \\times ${n(Ant, 3)} = ${n(a, 1)} ; ${n(b, 1)}`, value: Math.min(a, b), unit: 'kip', d: 1, ref: SP + 'Eq. J4-5' });
    return C.av('Rc' + p, Rn, PHI.r);
  }
  /* a rectangular plate in compression (J4.4, E3) */
  function plateCompression(C, X, Fy, t, A, K, Lc, what) {
    const r = C.add({ id: 'r', label: 'Radius of gyration', sym: 'r', eq: '\\frac{t}{\\sqrt{12}}', sub: `\\frac{${n(t, 3)}}{\\sqrt{12}}`, value: t / Math.sqrt(12), unit: 'in', d: 3 }), sl = C.add({ id: 'sl', label: `Slenderness, K = ${n(K)}, ${what}`, sym: '\\frac{L_{c}}{r}', eq: '\\frac{K L}{r}', sub: `\\frac{${n(K)} \\times ${n(Lc)}}{${n(r, 3)}}`, value: K * Lc / r, unit: '', d: 1, ref: SP + 'Table C-A-7.1' });
    let F = Fy; if (sl > 25) { const Fe = C.add({ id: 'Fe', label: 'Elastic buckling stress', sym: 'F_{e}', eq: '\\frac{\\pi^{2} E}{(L_{c}/r)^{2}}', sub: `\\frac{\\pi^{2} \\times 29000}{${n(sl, 1)}^{2}}`, value: Math.PI ** 2 * 29000 / (sl * sl), unit: 'ksi', d: 1, ref: SP + 'Eq. E3-4' }), hi = Fy / Fe > 2.25; F = C.add({ id: 'Fc', label: 'Critical stress', sym: 'F_{cr}', eq: hi ? '0.877F_{e}' : '0.658^{F_{y}/F_{e}} F_{y}', sub: hi ? `0.877 \\times ${n(Fe, 1)}` : `0.658^{${n(Fy / Fe, 3)}} \\times ${n(Fy, 0)}`, value: hi ? 0.877 * Fe : Math.pow(0.658, Fy / Fe) * Fy, unit: 'ksi', d: 1, ref: SP + (hi ? 'Eq. E3-3' : 'Eq. E3-2') }); }
    const Pn = C.add({ id: 'Rn', label: sl > 25 ? 'Buckling strength' : 'Strength, Lc/r not above 25', sym: 'P_{n}', eq: sl > 25 ? 'F_{cr} A_{g}' : 'F_{y} A_{g}', sub: `${n(F, 1)} \\times ${n(A, 3)}`, value: F * A, unit: 'kip', d: 1, ref: SP + (sl > 25 ? 'Eq. E3-1' : 'Eq. J4-6') });
    return C.av('Rc', Pn, PHI.y, { sym: 'P_{n}' });
  }
  /* a plate bent in its plane: F11 with the length Lb and Cb */
  function barFlexure(C, X, Fy, t, h, Lb, Cb, cbRef) {
    const Z = C.add({ id: 'Z', label: 'Plastic modulus', sym: 'Z_{x}', eq: '\\frac{t\\,l^{2}}{4}', sub: `\\frac{${n(t, 3)} \\times ${n(h, 3)}^{2}}{4}`, value: t * h * h / 4, unit: 'in^{3}', d: 2 }), Sx = t * h * h / 6, My = Fy * Sx;
    const Mp = C.add({ id: 'Mp', label: 'Yielding', sym: 'M_{p}', eq: 'F_{y} Z_{x}', sub: `${n(Fy, 0)} \\times ${n(Z)}`, value: Fy * Z, unit: 'kip-in', d: dk(Fy * Z), ref: SP + 'Eq. F11-1' });
    const q = C.add({ id: 'lb', label: 'Slenderness for lateral-torsional buckling', sym: '\\frac{L_{b} d}{t^{2}}', eq: '', sub: `\\frac{${n(Lb, 3)} \\times ${n(h, 3)}}{${n(t, 3)}^{2}}`, value: Lb * h / (t * t), unit: '', d: 0, ref: SP + 'Section F11.2', note: `Limits: 0.08E/Fy = ${n(0.08 * 29000 / Fy, 1)}, 1.9E/Fy = ${n(1.9 * 29000 / Fy, 0)}.` });
    let Mn = Mp; if (q > 0.08 * 29000 / Fy) { const lo = q <= 1.9 * 29000 / Fy, v = lo ? Cb * (1.52 - 0.274 * q * Fy / 29000) * My : 1.9 * 29000 * Cb / q * Sx; Mn = C.add({ id: 'Mn', label: `Lateral-torsional buckling, Cb = ${n(Cb)}${cbRef ? ` (${cbRef})` : ''}`, sym: 'M_{n}', eq: lo ? 'C_{b} \\left( 1.52 - 0.274 \\frac{L_{b} d}{t^{2}} \\frac{F_{y}}{E} \\right) M_{y} \\le M_{p}' : '\\frac{1.9 E C_{b}}{L_{b} d/t^{2}} S_{x} \\le M_{p}', sub: lo ? `${n(Cb)} \\left( 1.52 - 0.274 \\times ${n(q, 0)} \\times \\frac{${n(Fy, 0)}}{29000} \\right) ${k(My)}` : `\\frac{1.9 \\times 29000 \\times ${n(Cb)}}{${n(q, 0)}} \\times ${n(Sx)}`, value: Math.min(Mp, v), unit: 'kip-in', d: dk(Mp), ref: SP + (lo ? 'Eq. F11-2' : 'Eq. F11-3') }); }
    return { Mn, Mc: C.av('Mc', Mn, PHI.y, { sym: 'M_{n}', unit: 'kip-in', label: 'Available flexural strength' }), Z };
  }
  /* the section left at the copes, without fillets: the tee under a top cope, or the web between two. yb from its top edge */
  function copedSection(s, b) {
    const both = b.dcb > 0 && b.cb > 0, tw = s.tw, hc = s.d - b.dct - (both ? b.dcb : 0); if (both) return { A: hc * tw, yb: hc / 2, hc };
    const bf = s.bf, tf = s.tf, hw = hc - tf, A = bf * tf + hw * tw, yf = (bf * tf * tf / 2 + hw * tw * (tf + hw / 2)) / A, I = bf * tf ** 3 / 12 + bf * tf * (yf - tf / 2) ** 2 + tw * hw ** 3 / 12 + tw * hw * (tf + hw / 2 - yf) ** 2, yp = A / 2 <= bf * tf ? A / (2 * bf) : tf + (A / 2 - bf * tf) / tw;
    return { A, hc, yb: hc - yf, I, Sc: I / (hc - yf), Zc: yp <= tf ? bf * yp * yp / 2 + bf * (tf - yp) ** 2 / 2 + hw * tw * (tf + hw / 2 - yp) : bf * tf * (yp - tf / 2) + tw * (yp - tf) ** 2 / 2 + tw * (hc - yp) ** 2 / 2 };
  }
  /* a coped beam end in flexure (AISC Manual Part 9): the tee left by a top cope, or the web left by two copes. s: shape, b: beam inputs */
  function copedFlexure(C, X, s, b, V) {
    const both = b.dcb > 0 && b.cb > 0, Fy = b.Fy, tw = s.tw, c = both ? Math.max(b.ct, b.cb) : b.ct, e = c + b.sb, hc = C.add({ id: 'hc', label: 'Depth left at the cope', sym: 'h_{c}', eq: both ? 'd - d_{ct} - d_{cb}' : 'd - d_{ct}', sub: both ? `${n(s.d)} - ${n(b.dct)} - ${n(b.dcb)}` : `${n(s.d)} - ${n(b.dct)}`, value: s.d - b.dct - (both ? b.dcb : 0), unit: 'in', d: 2 });
    C.add({ id: 'e', label: 'Support face to the end of the cope', sym: 'e', eq: 'c + \\text{setback}', sub: `${n(c)} + ${n(b.sb)}`, value: e, unit: 'in', d: 2, ref: MN + 'Part 9' }); let Mc;
    if (both) { const Cb = C.add({ id: 'Cb', label: 'Moment factor of the coped length', sym: 'C_{b}', eq: '\\left( 3 + \\ln \\frac{L_{b}}{d} \\right) \\left( 1 - \\frac{d_{ct}}{d} \\right) \\ge 1.84', sub: `\\left( 3 + \\ln \\frac{${n(c)}}{${n(s.d)}} \\right) \\left( 1 - \\frac{${n(b.dct)}}{${n(s.d)}} \\right)`, value: Math.max(1.84, (3 + Math.log(c / s.d)) * (1 - b.dct / s.d)), unit: '', d: 2, ref: MN + 'Part 9' }); Mc = barFlexure(C, X, Fy, tw, hc, c, Cb).Mc; }
    else {
      const { I, yb, Sc, Zc } = copedSection(s, b);
      C.add({ id: 'Sc', label: 'Elastic modulus of the tee at the cut edge', sym: 'S_{c}', eq: '\\frac{I_{c}}{\\bar{y}}', sub: `\\frac{${n(I, 1)}}{${n(yb)}}`, value: Sc, unit: 'in^{3}', d: 1, note: 'Fillets are not counted.' }); C.add({ id: 'Zc', label: 'Plastic modulus of the tee', sym: 'Z_{c}', eq: '\\sum A \\bar{y}', sub: '', value: Zc, unit: 'in^{3}', d: 1 });
      const My = Fy * Sc, Mp = Fy * Zc, f = C.add({ id: 'f', label: 'Buckling adjustment factor', sym: 'f', eq: c / s.d <= 1 ? '\\frac{2c}{d}' : '1 + \\frac{c}{d}', sub: c / s.d <= 1 ? `\\frac{2 \\times ${n(c)}}{${n(s.d)}}` : `1 + \\frac{${n(c)}}{${n(s.d)}}`, value: c / s.d <= 1 ? 2 * c / s.d : 1 + c / s.d, unit: '', d: 3, ref: MN + 'Part 9' });
      const kk = C.add({ id: 'k', label: 'Plate buckling coefficient', sym: 'k', eq: c / hc <= 1 ? '2.2 \\left( \\frac{h_{c}}{c} \\right)^{1.65}' : '\\frac{2.2h_{c}}{c}', sub: c / hc <= 1 ? `2.2 \\left( \\frac{${n(hc)}}{${n(c)}} \\right)^{1.65}` : `\\frac{2.2 \\times ${n(hc)}}{${n(c)}}`, value: c / hc <= 1 ? 2.2 * Math.pow(hc / c, 1.65) : 2.2 * hc / c, unit: '', d: 2 }), k1 = C.add({ id: 'k1', label: 'Modified coefficient', sym: 'k_{1}', eq: 'f k \\ge 1.61', sub: `${n(f, 3)} \\times ${n(kk)}`, value: Math.max(1.61, f * kk), unit: '', d: 2 });
      const la = C.add({ id: 'la', label: 'Slenderness of the web', sym: '\\lambda', eq: '\\frac{h_{c}}{t_{w}}', sub: `\\frac{${n(hc)}}{${n(tw, 3)}}`, value: hc / tw, unit: '', d: 1 }), lp = C.add({ id: 'lp', label: 'Compact limit', sym: '\\lambda_{p}', eq: '0.475 \\sqrt{\\frac{k_{1} E}{F_{y}}}', sub: `0.475 \\sqrt{\\frac{${n(k1)} \\times 29000}{${n(Fy, 0)}}}`, value: 0.475 * Math.sqrt(k1 * 29000 / Fy), unit: '', d: 1 });
      const m = la <= lp ? 0 : la <= 2 * lp ? 1 : 2, Fcr = 0.903 * 29000 * k1 / (la * la);
      const Mn = C.add({ id: 'Mn', label: ['Yielding', 'Inelastic local buckling', 'Elastic local buckling'][m], sym: 'M_{n}', eq: ['F_{y} Z_{c}', 'M_{p} - (M_{p} - M_{y}) \\left( \\frac{\\lambda}{\\lambda_{p}} - 1 \\right)', '\\frac{0.903 E k_{1}}{\\lambda^{2}} S_{c}'][m], sub: [`${n(Fy, 0)} \\times ${n(Zc, 1)}`, `${k(Mp)} - (${k(Mp)} - ${k(My)}) \\left( \\frac{${n(la, 1)}}{${n(lp, 1)}} - 1 \\right)`, `\\frac{0.903 \\times 29000 \\times ${n(k1)}}{${n(la, 1)}^{2}} \\times ${n(Sc, 1)}`][m], value: m === 0 ? Mp : m === 1 ? Mp - (Mp - My) * (la / lp - 1) : Math.min(My, Fcr * Sc), unit: 'kip-in', d: dk(Mp), ref: MN + 'Part 9' });
      Mc = C.av('Mc', Mn, PHI.y, { sym: 'M_{n}', unit: 'kip-in', label: 'Available flexural strength' });
    }
    const Rc = C.add({ id: 'Rc', label: 'Reaction the coped end can carry', sym: `V_{c}`, eq: `\\frac{${X.cap('M_{n}')}}{e}`, sub: `\\frac{${k(Mc)}}{${n(e)}}`, value: Mc / e, unit: 'kip', d: 1 });
    return C.ratio(V, Rc, X.V, 'V_{c}');
  }
  /* the web of a column or girder pushed or pulled at right angles by a patch l long (AISC Manual Part 9, yield lines) */
  function webYieldLine(C, X, Fy, tw, wd, a, b, l, N, geo) {
    C.add({ id: 'w', label: geo[0], sym: 'w', eq: geo[1], sub: geo[2], value: wd, unit: 'in', d: 2 }); C.add({ id: 'a', label: geo[3], sym: 'a', eq: geo[4], sub: geo[5], value: a, unit: 'in', d: 2 }); C.add({ id: 'b', label: geo[6], sym: 'b', eq: geo[7], sub: geo[8], value: b, unit: 'in', d: 2 });
    const Rn = C.add({ id: 'Rn', label: 'Yield-line strength of the web', sym: 'R_{n}', eq: '\\frac{t_{w}^{2} F_{y}}{4} \\frac{4 \\sqrt{2 w a b (a + b)} + l (a + b)}{a b}', sub: `\\frac{${n(tw, 3)}^{2} \\times ${n(Fy, 0)}}{4} \\times \\frac{4 \\sqrt{2 \\times ${n(wd)} \\times ${n(a)} \\times ${n(b)} \\times ${n(a + b)}} + ${n(l)} \\times ${n(a + b)}}{${n(a)} \\times ${n(b)}}`, value: tw * tw * Fy / 4 * (4 * Math.sqrt(2 * wd * a * b * (a + b)) + l * (a + b)) / (a * b), unit: 'kip', d: 1, ref: MN + 'Part 9' });
    return C.ratio(N, C.av('Rc', Rn, PHI.v), X.N, X.cap('R_{n}'));
  }
  window.SCChecks = { ctx, PHI, k, n, dk, SP, MN, boltShear, bearing, slip, boltTension, prying, shearYield, shearRupture, tensionYield, tensionRupture, block, area, plateCompression, barFlexure, copedSection, copedFlexure, webYieldLine };
})();
