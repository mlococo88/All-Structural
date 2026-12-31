/* apps/steel-connection/engine/shear.js — beam shear connections: single plate, double angle, shear end plate (window.SCShear). No DOM.
   AISC 360-16 and the procedures of AISC Manual 15th Ed. Parts 9 and 10.
   geom(c) -> the lengths and positions worked from the inputs (used by the checks, the drawings and the limits).
   checks(c, method, row) -> the finished checks of one load row (engine/checks.js). limits(c, g) -> the layout rules. */
(function () {
  'use strict';
  const K = window.SCChecks, G = window.SCGroups, M = window.SCModel, { n, k, SP, MN, PHI } = K;
  const shape = nm => window.SharedAiscW.get(nm);
  const grid = (r, s, nc, sh) => { const o = []; for (let j = 0; j < nc; j++) for (let i = 0; i < r; i++) o.push([j * sh, i * s]); return o; };

  function geom(c) {
    const s = shape(c.beam.shape), p = shape(c.sup.shape), b = c.bolts, bm = c.beam, z = M.size(b.d), fam = M.KINDS[c.kind].fam;
    if (!s) throw new Error(`the beam ${c.beam.shape} is not in the W-shape table`); if (!p) throw new Error(`the support ${c.sup.shape} is not in the W-shape table`);
    const dh = z.std, dv = dh, dhz = b.hole === 'SSLT' && c.kind === 'spl' ? z.slot : dh, g = { s, p, z, dh, dhz, dn: dh + 0.0625, dnz: dhz + 0.0625, fam };
    g.top = bm.dct > 0 && bm.ct > 0; g.bot = bm.dcb > 0 && bm.cb > 0; g.hc = s.d - (g.top ? bm.dct : 0) - (g.bot ? bm.dcb : 0); g.tsup = c.sup.type === 'cf' ? p.tf : p.tw; g.T = p.d - 2 * p.kdes;
    const web = c.kind === 'ep' ? null : 1, lev = c.kind === 'da' ? c.ang.lev : c.plate.lev; g.lev = lev; g.h = (b.n - 1) * b.s; g.L = g.h + 2 * lev;
    g.welded = c.kind === 'da' && c.ang.web === 'weld' && c.ang.out === 'weld'; if (g.welded) g.L = c.ang.L;   // no bolts: y1 is then to the top of the angles
    g.y0 = g.welded ? b.y1 : b.y1 - lev; g.y2 = g.y0 + g.L;   // top and bottom of the plate or angles below the top of the beam
    if (web) { const a = c.kind === 'da' ? c.ang.gw : c.plate.a; g.a = a; g.nc = c.kind === 'da' ? 1 : b.nc; g.lehb = a - bm.sb; g.lehb1 = g.lehb - bm.under; }
    g.levb = b.y1 - (g.top ? bm.dct : 0); g.levb2 = s.d - (g.bot ? bm.dcb : 0) - b.y1 - g.h;   // bolt rows to the edges of the web at the copes
    if (c.kind === 'spl' || fam === 'moment') { g.w = c.plate.a + (g.nc - 1) * b.sh + c.plate.leh; }
    if (c.kind === 'ep') { g.gage = c.plate.g; g.w = c.plate.b; g.leh = (c.plate.b - c.plate.g) / 2; g.lw = g.L - 2 * c.plate.w / 16; }
    if (c.kind === 'da') { g.gage = s.tw + 2 * c.ang.go; g.w = s.tw + 2 * c.ang.lo; g.leo = c.ang.lo - c.ang.go; g.lea = c.ang.lw - c.ang.gw; g.kl = c.ang.lw - bm.sb; }
    if (c.kind === 'spl') Object.assign(g, conventional(c, g));
    return g;
  }
  /* the conventional configuration of a single plate (Manual Part 10, Table 10-9) */
  function conventional(c, g) {
    const b = c.bolts, p = c.plate, why = [], few = b.n <= 5, sl = b.hole === 'SSLT', tl = few ? (sl ? Infinity : b.d / 2 + 0.0625) : (sl ? b.d / 2 + 0.0625 : b.d / 2 - 0.0625), t = Math.min(p.t, g.s.tw);
    if (b.nc !== 1) why.push('two bolt columns'); if (b.n < 2 || b.n > 12) why.push('2 to 12 rows are needed'); if (p.a > 3.5 + 1e-9) why.push(`a = ${n(p.a)} in is more than 3 1/2 in`); if (p.leh < 2 * b.d - 1e-9 || g.lehb < 2 * b.d - 1e-9) why.push('an edge distance along the beam is less than 2 bolt diameters'); if (t > tl + 1e-9) why.push(`the plate and the web are both thicker than ${n(tl, 4)} in`);
    return { conv: !why.length, why, tl };
  }
  const load = (c, r) => ({ V: Math.abs(r.V || 0), N: r.N || 0, R: Math.hypot(r.V || 0, r.N || 0) });

  /* the resultant, when there is an axial force */
  function resultant(C, X, q) { if (!q.N) return; C.add({ id: 'R', label: 'Resultant of the shear and the axial force', sym: X.R, eq: `\\sqrt{${X.V}^{2} + ${X.N}^{2}}`, sub: `\\sqrt{${k(q.V)}^{2} + ${k(q.N)}^{2}}`, value: q.R, unit: 'kip', d: K.dk(q.R) }); C.add({ id: 'th', label: 'Its angle from the vertical', sym: '\\theta', eq: `\\tan^{-1} \\frac{${X.N}}{${X.V}}`, sub: '', value: Math.atan2(Math.abs(q.N), q.V) * 180 / Math.PI, unit: '°', d: 1 }); }
  /* the clear distances at the bolts of a ply for the direction of the load. ev, eh: hole center to the edge across and along the beam (null = no edge there) */
  function clear(q, s, dh, dhz, ev, eh) {
    const cs = q.R ? q.V / q.R : 1, sn = q.R ? Math.abs(q.N) / q.R : 0, o = [], ed = (e, c, d, x) => ({ eq: x ? `\\frac{${x[0]}}{${x[1]} \\theta} - \\frac{d_{h}}{2}` : 'l_{e} - \\frac{d_{h}}{2}', sub: x ? `\\frac{${n(e, 3)}}{${n(c, 3)}} - \\frac{${n(d, 4)}}{2}` : `${n(e, 3)} - \\frac{${n(d, 4)}}{2}`, v: e / c - d / 2 });
    const V = ev == null ? null : ed(ev, cs, dh, sn ? ['l_{ev}', '\\cos'] : null), H = eh == null ? null : sn ? ed(eh, sn, dhz, ['l_{eh}', '\\sin']) : null, I = { eq: 's - d_{h}', sub: `${n(s, 3)} - ${n(dh, 4)}`, v: s - dh }, mn = (...l) => l.filter(Boolean).reduce((a, x) => (x.v < a.v ? x : a));
    return { e: V ? mn(V, ...(H ? [H] : []), I) : H ? mn(H, I) : null, i: H ? mn(H, I) : I };
  }

  /* bolts through the beam web: one plate (single shear) or two angles (double shear). A: the fitting { t, Fu, m plies, ev, eh, what } */
  function webBolts(X, c, g, q, A, e, id, label, conv) {
    const b = c.bolts, N = b.n * g.nc, ply = A.m, C = X.check(id, 'bolts', label, SP + 'Sections J3.6, J3.10'); resultant(C, X, q);
    const bs = K.boltShear(C, X, b, ply, { long: q.V >= Math.abs(q.N) ? 0 : 0 }), ext = !conv; if (ext) return eccentric(C, X, c, g, q, A, e, bs);
    const cp = clear(q, b.s, g.dh, g.dhz, A.ev, A.eh), top = g.top ? g.levb : null, cw = clear(q, b.s, g.dh, g.dh, top, g.lehb1);
    const P = K.bearing(C, 'p', A.what, b.d, A.t, A.Fu, [['edge bolt', cp.e.eq, cp.e.sub, cp.e.v, 'e'], ['other bolts', cp.i.eq, cp.i.sub, cp.i.v, 'i']], b.def, ply);
    const W = K.bearing(C, 'w', 'the beam web', b.d, g.s.tw, c.beam.Fu, (cw.e && cw.e !== cw.i && top != null ? [['top bolt', cw.e.eq, cw.e.sub, cw.e.v, 'e'], ['other bolts', cw.i.eq, cw.i.sub, cw.i.v, 'i']] : [['every bolt', cw.i.eq, cw.i.sub, cw.i.v, 'i']]), b.def, 1);
    /* the plate pulls its lower edge bolt, a coped web its top bolt: rows from the top */
    const wt = W.r.length > 1 ? W.r[0] : W.r[W.r.length - 1], wi = W.r[W.r.length - 1], rt = Math.min(bs.rn, P.r[1], wt), ri = Math.min(bs.rn, P.r[1], wi), rb = Math.min(bs.rn, P.r[0], wi), sum = b.n === 1 ? Math.min(rt, rb) : rt + rb + (b.n - 2) * ri;
    const Sm = C.add({ id: 'S', label: 'Sum of the bolts: top row, middle rows, bottom row', sym: '\\sum r_{n}', eq: '', sub: `${n(rt, 1)} + ${b.n - 2} \\times ${n(ri, 1)} + ${n(rb, 1)}`, value: sum, unit: 'kip', d: 1, note: 'Each bolt counts with the least of its shear, bearing and tearout strengths (User Note of Section J3.6).' });
    let Cc = b.n, Rn = Sm; if (e) { Cc = coef(C, b, g, q, e); Rn = C.add({ id: 'Rn', label: 'Strength of the bolt group', sym: 'R_{n}', eq: '\\frac{C}{n} \\sum r_{n}', sub: `\\frac{${n(Cc)}}{${N}} \\times ${n(Sm, 1)}`, value: Cc / N * Sm, unit: 'kip', d: 1 }); }
    return { ck: C.ratio(q.R, C.av('Rc', Rn, PHI.r), q.N ? X.R : X.V, X.cap('R_{n}')), C: Cc, bs };
  }
  /* a bolt group with a real eccentricity (extended single plate): the IC method gives each bolt its share and direction of the load; the group is held to
     the bolt that first reaches its shear, bearing or tearout strength. x along the beam from the support, y up; the plate is loaded by (N, -V) and V e */
  function eccentric(C, X, c, g, q, A, e, bs) {
    const b = c.bolts, pts = grid(b.n, b.s, g.nc, b.sh), sh = G.boltShares(pts, q.N, -q.V, q.V * e), xm = (g.nc - 1) * b.sh, ym = g.h, c1 = b.def ? 2.4 : 3, c2 = b.def ? 1.2 : 1.5, I = Math.min(b.s, g.nc > 1 ? b.sh : 99) - g.dhz;
    const Cc = C.add({ id: 'C', label: `Coefficient of the bolt group, eccentricity e = ${n(e, 3)} in`, sym: 'C', eq: '', sub: '', value: sh.C, unit: '', d: 2, ref: MN + 'Part 7', note: 'Instantaneous center of rotation method, worked at the angle of the load.' });
    /* the distance from a hole center to the edge along (x, y): edges at distances l (toward -x), r (+x), t (+y), o (-y); Infinity = none */
    const ray = (p, f, E) => Math.min(f.x > 1e-6 ? E.r(p) / f.x : Infinity, f.x < -1e-6 ? E.l(p) / -f.x : Infinity, f.y > 1e-6 ? E.t(p) / f.y : Infinity, f.y < -1e-6 ? E.o(p) / -f.y : Infinity);
    const P = { l: () => Infinity, r: p => xm - p[0] + A.eh, t: p => ym - p[1] + A.ev, o: p => p[1] + A.ev }, W = { l: p => p[0] + g.lehb1, r: () => Infinity, t: p => (g.top ? ym - p[1] + g.levb : Infinity), o: p => (g.bot ? p[1] + g.levb2 : Infinity) };
    const ply = (id, what, t, Fu, E, sg, dhz) => {
      const rb = C.add({ id: id + 'b', label: `Bearing on ${what}`, sym: 'r_{nb}', eq: `${n(c1, 1)}\\,d\\,t F_{u}`, sub: `${n(c1, 1)} \\times ${n(b.d, 3)} \\times ${n(t, 3)} \\times ${n(Fu, 0)}`, value: c1 * b.d * t * Fu, unit: 'kip', d: 1, ref: SP + (b.def ? 'Eq. J3-6a' : 'Eq. J3-6b') }); let w = null;
      sh.f.forEach((f, i) => { const u = { x: sg * f.x, y: sg * f.y }, le = ray(pts[i], u, E), ed = le - dhz / 2, lc = Math.max(0, Math.min(I, ed)), r = Math.min(rb, c2 * lc * t * Fu) / f.r; if (!w || r < w.r - 1e-9) w = { r, lc, le, ed, i, f, u }; });
      const row = b.n - w.i % b.n, col = Math.floor(w.i / b.n) + 1, edge = w.ed <= I; C.add({ id: id + 'f', label: `Critical bolt for ${what}: row ${row}${g.nc > 1 ? `, column ${col}` : ''}, its share of a full bolt`, sym: 'f', eq: '', sub: '', value: w.f.r, unit: '', d: 3, note: `Its load is ${n(Math.abs(Math.atan2(w.u.x, w.u.y) * 180 / Math.PI) > 90 ? 180 - Math.abs(Math.atan2(w.u.x, w.u.y) * 180 / Math.PI) : Math.abs(Math.atan2(w.u.x, w.u.y) * 180 / Math.PI), 1)}° from the vertical.` });
      const L = C.add({ id: id + 'l', label: `Clear distance along its load, ${what}`, sym: 'l_{c}', eq: edge ? 'l_{e} - \\frac{d_{h}}{2}' : 's - d_{h}', sub: edge ? `${n(w.le, 3)} - \\frac{${n(dhz, 4)}}{2}` : '', value: w.lc, unit: 'in', d: 3 }), rt = C.add({ id: id + 't', label: `Tearout of ${what}`, sym: 'r_{nt}', eq: `${n(c2, 1)}\\,l_{c} t F_{u}`, sub: `${n(c2, 1)} \\times ${n(L, 3)} \\times ${n(t, 3)} \\times ${n(Fu, 0)}`, value: c2 * L * t * Fu, unit: 'kip', d: 1, ref: SP + (b.def ? 'Eq. J3-6c' : 'Eq. J3-6d') });
      return C.add({ id: id + 'r', label: `Load of a full bolt when it reaches that strength, ${what}`, sym: 'r_{n}', eq: '\\frac{\\text{min}(r_{nb}, r_{nt})}{f}', sub: `\\frac{${n(Math.min(rb, rt), 1)}}{${n(w.f.r, 3)}}`, value: w.r, unit: 'kip', d: 1 }); };
    const rp = ply('p', A.what, A.t, A.Fu, P, 1, g.dhz), rw = ply('w', 'the beam web', g.s.tw, c.beam.Fu, W, -1, g.dh), r = C.add({ id: 'r', label: 'Strength of a full bolt: shear, plate or web', sym: 'r_{n}', eq: '\\text{min}', sub: `\\text{min}(${n(bs.rn, 1)}, ${n(rp, 1)}, ${n(rw, 1)})`, value: Math.min(bs.rn, rp, rw), unit: 'kip', d: 1 });
    const Rn = C.add({ id: 'Rn', label: 'Strength of the bolt group', sym: 'R_{n}', eq: 'C r_{n}', sub: `${n(Cc)} \\times ${n(r, 1)}`, value: Cc * r, unit: 'kip', d: 1 }); return { ck: C.ratio(q.R, C.av('Rc', Rn, PHI.r), q.N ? X.R : X.V, X.cap('R_{n}')), C: Cc, bs };
  }
  function coef(C, b, g, q, e) {
    const pts = grid(b.n, b.s, g.nc, b.sh), v = e ? G.bolts(pts, Math.abs(q.N), q.V, q.V * e) : pts.length;
    if (!(q.V > 0)) return C.add({ id: 'C', label: 'Bolts that count', sym: 'C', eq: 'n', sub: '', value: pts.length, unit: '', d: 0 });
    return C.add({ id: 'C', label: `Coefficient of the bolt group, eccentricity e = ${n(e, 3)} in`, sym: 'C', eq: '', sub: '', value: v, unit: '', d: 2, ref: MN + 'Part 7', note: 'Instantaneous center of rotation method, worked at the angle of the load.' });
  }
  function slipCheck(X, c, g, q, e, id, label, ns, N, T) {
    const b = c.bolts; if (b.type !== 'SC') return; const C = X.check(id, 'bolts', label, SP + 'Section J3.8'); resultant(C, X, T ? { V: q.V, N: 0, R: q.V } : q); const r = K.slip(C, X, b, ns, T || 0, N), Cc = e == null ? N : coef(C, b, g, q, e);
    const Rn = C.add({ id: 'Rn', label: 'Slip resistance of the group', sym: 'R_{n}', eq: e == null ? 'n\\,r_{ns}' : 'C r_{ns}', sub: `${n(Cc, e == null ? 0 : 2)} \\times ${n(r)}`, value: Cc * r, unit: 'kip', d: 1 }); const sl = b.hole === 'SSLT' && c.kind === 'spl' && q.N, f = sl ? [0.85, 1.76] : [1, 1.5]; C.ratio(T ? q.V : q.R, C.av('Rc', Rn, f), T || !q.N ? X.V : X.R, X.cap('R_{n}'));
  }

  /* block shear of a ply with n rows and nc columns: V toward the end lev, N toward the edge leh */
  const blockV = (C, X, t, Fy, Fu, L, lev, o) => { const { n: r, dn, dnz, leh, nc, sh, mt, mT } = o, wd = nc > 1 ? `(${n(leh, 3)} + ${n((nc - 1) * sh, 3)} - ${n(nc - 0.5, 1)} \\times ${n(dnz, 4)})` : `(${n(leh, 3)} - 0.5 \\times ${n(dnz, 4)})`;
    return K.block(C, X, o.p || '', Fy, Fu, [`${mT}(l - l_{ev}) t`, `${mt}(${n(L, 3)} - ${n(lev, 3)}) \\times ${n(t, 3)}`, o.m * (L - lev) * t], [`A_{gv} - ${mT}(n - 0.5) d'_{h} t`, `${n(o.m * (L - lev) * t, 3)} - ${mt}(${r} - 0.5) \\times ${n(dn, 4)} \\times ${n(t, 3)}`, o.m * (L - lev - (r - 0.5) * dn) * t],
      [nc > 1 ? `${mT}(l_{eh} + (n_{c} - 1) s_{h} - (n_{c} - 0.5) d'_{h}) t` : `${mT}(l_{eh} - 0.5d'_{h}) t`, `${mt}${wd} \\times ${n(t, 3)}`, o.m * (leh + (nc - 1) * sh - (nc - 0.5) * dnz) * t], nc > 1 ? 0.5 : 1, { t: o.t || '' }); };
  /* N: the L shape (one shear plane) and the U shape (two) */
  const blockN = (C, X, t, Fy, Fu, L, lev, o) => { const { n: r, dn, dnz, leh, nc, sh, mt, mT } = o, lv = leh + (nc - 1) * sh, nv = lv - (nc - 0.5) * dnz, out = [];
    if (o.L !== false) out.push(K.block(C, X, 'L', Fy, Fu, [`${mT}l_{h} t`, `${mt}${n(lv, 3)} \\times ${n(t, 3)}`, o.m * lv * t], [`${mT}(l_{h} - (n_{c} - 0.5) d'_{h}) t`, `${mt}(${n(lv, 3)} - ${n(nc - 0.5, 1)} \\times ${n(dnz, 4)}) \\times ${n(t, 3)}`, o.m * nv * t], [`${mT}(l - l_{ev} - (n - 0.5) d'_{h}) t`, `${mt}(${n(L, 3)} - ${n(lev, 3)} - ${n(r - 0.5, 1)} \\times ${n(dn, 4)}) \\times ${n(t, 3)}`, o.m * (L - lev - (r - 0.5) * dn) * t], 1, { t: ', L shape' }));
    const h = (r - 1) * o.s; out.push(K.block(C, X, 'U', Fy, Fu, [`${mT}2\\,l_{h} t`, `${mt}2 \\times ${n(lv, 3)} \\times ${n(t, 3)}`, o.m * 2 * lv * t], [`${mT}2 (l_{h} - (n_{c} - 0.5) d'_{h}) t`, `${mt}2 \\times (${n(lv, 3)} - ${n(nc - 0.5, 1)} \\times ${n(dnz, 4)}) \\times ${n(t, 3)}`, o.m * 2 * nv * t], [`${mT}((n - 1) s - (n - 1) d'_{h}) t`, `${mt}(${n(h, 3)} - ${r - 1} \\times ${n(dn, 4)}) \\times ${n(t, 3)}`, o.m * (h - (r - 1) * dn) * t], 1, { t: ', U shape' })); return Math.min(...out); };
  const sq = (C, X, q, V, N, ref) => C.inter((q.V / V) ** 2 + (Math.abs(q.N) / N) ** 2, `\\left( \\frac{${X.V}}{V_{c}} \\right)^{2} + \\left( \\frac{${X.N}}{N_{c}} \\right)^{2}`, '', `\\left( \\frac{${k(q.V)}}{${k(V)}} \\right)^{2} + \\left( \\frac{${k(Math.abs(q.N))}}{${k(N)}} \\right)^{2}`, { ref });

  /* the beam end */
  function beam(X, c, g, q, holes) {
    const b = c.beam, s = g.s, bo = c.bolts, cop = g.top || g.bot, tab = 'beam';
    if (q.V) {
      let C = X.check('by', tab, cop ? 'Coped web, shear yielding' : 'Beam web, shear yielding', SP + 'Section J4.2'); C.ratio(q.V, K.shearYield(C, X, b.Fy, K.area(C, 'gv', 'Gross shear area', 'A_{gv}', cop ? 'h_{c} t_{w}' : 'd\\,t_{w}', `${n(cop ? g.hc : s.d, 3)} \\times ${n(s.tw, 3)}`, (cop ? g.hc : s.d) * s.tw)), X.V, X.cap('V_{n}'));
      if (cop) { C = X.check('br', tab, 'Coped web, shear rupture', SP + 'Section J4.2'); C.ratio(q.V, K.shearRupture(C, X, b.Fu, holes ? K.area(C, 'nv', 'Net shear area', 'A_{nv}', "(h_{c} - n d'_{h}) t_{w}", `(${n(g.hc, 3)} - ${bo.n} \\times ${n(g.dn, 4)}) \\times ${n(s.tw, 3)}`, (g.hc - bo.n * g.dn) * s.tw) : K.area(C, 'nv', 'Net shear area, no holes', 'A_{nv}', 'h_{c} t_{w}', `${n(g.hc, 3)} \\times ${n(s.tw, 3)}`, g.hc * s.tw)), X.V, X.cap('V_{n}')); }
      if (g.top) { C = X.check('bf', tab, 'Coped beam, flexure and web buckling', MN + 'Part 9'); K.copedFlexure(C, X, s, Object.assign({}, b, g.bot ? {} : { cb: 0, dcb: 0 }), q.V); }
      if (g.top && holes) { C = X.check('bb', tab, 'Beam web, block shear', SP + 'Section J4.3'); g._bbV = blockV(C, X, s.tw, b.Fy, b.Fu, g.levb + g.h, 0, { n: bo.n, dn: g.dn, dnz: g.dn, leh: g.lehb1, nc: g.nc, sh: bo.sh, m: 1, mt: '', mT: '' }); C.ratio(q.V, g._bbV, X.V, X.cap('R_{n}')); }
    }
    if (q.N) {
      const cutF = (g.top ? s.bf * s.tf + (b.dct - s.tf) * s.tw : 0) + (g.bot ? s.bf * s.tf + (b.dcb - s.tf) * s.tw : 0), Ag = s.A - Math.max(0, cutF), aN = Math.abs(q.N); let C = X.check('bt', tab, q.N > 0 ? 'Beam, tension yielding' : 'Beam, compression at the end', SP + 'Section J4.1');
      const A = K.area(C, 'g', cop ? 'Area of the beam at the copes' : 'Area of the beam', 'A_{g}', '', '', Ag); C.ratio(aN, K.tensionYield(C, X, b.Fy, A), X.N, X.cap('R_{n}'));
      if (g.top && q.V) copedAxial(X, c, g, q);
      if (q.N > 0 && holes) {
        C = X.check('bn', tab, 'Beam, tension rupture', SP + 'Sections J4.1, D3'); const An = K.area(C, 'n', 'Net area', 'A_{n}', "A_{g} - n d'_{h} t_{w}", `${n(Ag, 2)} - ${bo.n} \\times ${n(g.dn, 4)} \\times ${n(s.tw, 3)}`, Ag - bo.n * g.dn * s.tw);
        const U1 = Math.min(1, (s.d - 2 * s.tf) * s.tw / s.A), xb = c.sup && g.nc > 1 ? s.Iy * 0 + s.bf * s.tf * s.bf / 4 * 2 / s.A : 0, U2 = g.nc > 1 ? 1 - xb / ((g.nc - 1) * bo.sh) : 0, U = C.add({ id: 'U', label: U2 > U1 ? 'Shear lag, from the half section to the web' : 'Shear lag, the web over the area of the beam', sym: 'U', eq: U2 > U1 ? '1 - \\frac{\\bar{x}}{l}' : '\\frac{(d - 2t_{f}) t_{w}}{A}', sub: U2 > U1 ? `1 - \\frac{${n(xb, 3)}}{${n((g.nc - 1) * bo.sh)}}` : `\\frac{(${n(s.d)} - 2 \\times ${n(s.tf, 3)}) \\times ${n(s.tw, 3)}}{${n(s.A, 1)}}`, value: Math.max(U1, U2), unit: '', d: 3, ref: SP + 'Section D3, Table D3.1' });
        const Ae = K.area(C, 'e', 'Effective net area', 'A_{e}', 'A_{n} U', `${n(An)} \\times ${n(U, 3)}`, An * U); C.ratio(q.N, K.tensionRupture(C, X, b.Fu, Ae), X.N, X.cap('R_{n}'));
        C = X.check('bw', tab, 'Beam web, block shear along the beam', SP + 'Section J4.3'); const Bn = blockN(C, X, s.tw, b.Fy, b.Fu, g.levb + g.h, 0, { L: g.top, n: bo.n, dn: g.dn, dnz: g.dn, leh: g.lehb1, nc: g.nc, sh: bo.sh, s: bo.s, m: 1, mt: '', mT: '' }); C.ratio(q.N, Bn, X.N, X.cap('R_{n}'));
        if (g.top && q.V) { C = X.check('bi', tab, 'Beam web, block shear with both forces', MN + 'Part 12'); sq(C, X, q, g._bbV, Bn, MN + 'Part 12'); }
      }
    }
  }
  /* a coped end with an axial force: the bending of the reaction and of the axial force about the centroid of the coped section, with the axial force (H1) */
  function copedAxial(X, c, g, q) {
    const s = g.s, b = c.beam, C = X.check('bc', 'beam', 'Coped beam, bending with the axial force', SP + 'Section H1'), w = K.copedSection(s, b), e = Math.max(b.ct, g.bot ? b.cb : 0) + b.sb, aN = Math.abs(q.N), f = X.list.find(x => x.id === 'bf'), Mc = f.steps.find(x => x.id === 'bf.Mc').value;
    const yb = c.bolts.y1 + g.h / 2, ec = C.add({ id: 'ec', label: 'Middle of the connection to the centroid of the coped section', sym: 'e_{N}', eq: '', sub: `| ${n(yb)} - ${n(b.dct + w.yb)} |`, value: Math.abs(yb - b.dct - w.yb), unit: 'in', d: 2 }), M = C.add({ id: 'M', label: 'Bending at the end of the cope', sym: X.Mo, eq: `${X.V} e + ${X.N} e_{N}`, sub: `${k(q.V)} \\times ${n(e)} + ${k(aN)} \\times ${n(ec)}`, value: q.V * e + aN * ec, unit: 'kip-in', d: K.dk(q.V * e + aN * ec) });
    const A = K.area(C, 'g', 'Area of the coped section', 'A_{g}', '', '', w.A), Nc = q.N > 0 ? K.tensionYield(C, X, b.Fy, A) : K.plateCompression(C, X, b.Fy, s.tw, A, 1.2, e, 'the web over the coped length'), a = aN / Nc, hi = a >= 0.2; C.add({ id: 'mc', label: 'Available flexural strength of the coped beam', sym: 'M_{c}', eq: '', sub: '', value: Mc, unit: 'kip-in', d: K.dk(Mc), note: 'Worked at §bf.Mc.' });
    C.inter(hi ? a + 8 / 9 * M / Mc : a / 2 + M / Mc, hi ? `\\frac{${X.N}}{N_{c}} + \\frac{8 ${X.Mo}}{9 M_{c}}` : `\\frac{${X.N}}{2N_{c}} + \\frac{${X.Mo}}{M_{c}}`, '', hi ? `\\frac{${k(aN)}}{${k(Nc)}} + \\frac{8 \\times ${k(M)}}{9 \\times ${k(Mc)}}` : `\\frac{${k(aN)}}{2 \\times ${k(Nc)}} + \\frac{${k(M)}}{${k(Mc)}}`, { ref: SP + (hi ? 'Eq. H1-1a' : 'Eq. H1-1b') });
  }
  /* the support under a plate or fitting with an axial force; l: length along the support, wide: width across (plate thickness or bolt gage) */
  function supportAxial(X, c, g, q, l, wide, single) {
    const p = g.p, su = c.sup, aN = Math.abs(q.N); if (!q.N) return; const near = su.type === 'cf' && su.top != null && su.top + g.y0 <= p.d;
    if (su.type === 'cf') {
      if (!single && q.N > 0) return;   // bolts in tension on the flange: the prying check of the flange (boltsT)
      let C = X.check('sy', 'sup', 'Column web, local yielding', SP + 'Section J10.2'); const Rn = C.add({ id: 'Rn', label: 'Web local yielding', sym: 'R_{n}', eq: `F_{yw} t_{w} (${near ? 2.5 : 5}k + l_{b})`, sub: `${n(su.Fy, 0)} \\times ${n(p.tw, 3)} \\times (${near ? 2.5 : 5} \\times ${n(p.kdes)} + ${n(l)})`, value: su.Fy * p.tw * ((near ? 2.5 : 5) * p.kdes + l), unit: 'kip', d: 1, ref: SP + (near ? 'Eq. J10-3' : 'Eq. J10-2') }); C.ratio(aN, C.av('Rc', Rn, PHI.v), X.N, X.cap('R_{n}'));
      if (q.N < 0) { C = X.check('sc', 'sup', 'Column web, local crippling', SP + 'Section J10.3'); C.ratio(aN, C.av('Rc', window.SCColumn.crippling(C, p, su.Fy, l, near && su.top + g.y0 < p.d / 2), PHI.r), X.N, X.cap('R_{n}')); } return;
    }
    const C = X.check('sl', 'sup', su.type === 'cw' ? 'Column web, bending under the axial force' : 'Girder web, bending under the axial force', MN + 'Part 9'), T = g.T, tw = p.tw;
    if (su.type === 'cw') { const off = single ? 1 : 0, a = Math.max(tw, off ? p.d / 2 - p.kdes + g.s.tw / 2 : (T - wide) / 2), b = Math.max(tw, T - a - wide); K.webYieldLine(C, X, su.Fy, tw, T, a, b, l, aN, ['Clear width of the web', 'd - 2k', `${n(p.d)} - 2 \\times ${n(p.kdes)}`, 'Patch to one flange', '', '', 'Patch to the other flange', 'w - a - c', `${n(T)} - ${n(a)} - ${n(wide)}`]); }
    else { const y = su.drop + g.y0 - p.kdes, a = Math.max(tw, y), b = Math.max(tw, T - a - l); K.webYieldLine(C, X, su.Fy, tw, T, a, b, wide, aN, ['Clear depth of the web', 'd - 2k', `${n(p.d)} - 2 \\times ${n(p.kdes)}`, 'Top of the fitting to the flange fillet', '', '', 'Bottom of the fitting to the flange fillet', 'w - a - l', `${n(T)} - ${n(a)} - ${n(l)}`]); }
  }
  /* the shear rupture of the support beside the weld lines (two planes) */
  function supportWeld(X, c, g, q, l, D, lines) {
    const su = c.sup, C = X.check('sw', 'sup', `${M.SUP[su.type]}, shear rupture at the welds`, SP + 'Section J4.2'); resultant(C, X, q);
    C.add({ id: 'tm', label: 'Thickness that matches the welds, for information', sym: 't_{min}', eq: '\\frac{3.09D}{F_{u}}', sub: `\\frac{3.09 \\times ${n(D, 0)}}{${n(su.Fu, 0)}}`, value: 3.09 * D / su.Fu, unit: 'in', d: 3, ref: MN + 'Part 9', note: g.tsup >= 3.09 * D / su.Fu ? `The support is ${n(g.tsup, 3)} in thick.` : `The support is thinner, ${n(g.tsup, 3)} in: it is checked for the load itself, below.` });
    C.ratio(q.R, K.shearRupture(C, X, su.Fu, K.area(C, 'nv', 'Shear area, a plane along each weld', 'A_{nv}', `${lines}\\,l\\,t_{s}`, `${lines} \\times ${n(l, 3)} \\times ${n(g.tsup, 3)}`, lines * l * g.tsup)), q.N ? X.R : X.V, X.cap('V_{n}'));
  }

  function spl(X, c, g, q) {
    const p = c.plate, b = c.bolts, N = b.n * g.nc, ext = !g.conv, ax = !!q.N, e = ext ? p.a + (g.nc - 1) * b.sh / 2 : ax || (b.hole === 'STD' && b.n > 5) ? p.a : p.a / 2, L = g.L, leh = p.leh;
    webBolts(X, c, g, q, { t: p.t, Fu: p.Fu, m: 1, ev: p.lev, eh: leh, what: 'the plate' }, e, 'bg', 'Bolts, eccentric shear', g.conv);
    slipCheck(X, c, g, q, e, 'sl2', 'Bolts, slip', 1, N);
    if (ext) {
      const ok2 = g.nc === 1 ? Math.min(p.t, g.s.tw) <= b.d / 2 + 0.0625 + 1e-9 : Math.max(p.t, g.s.tw) <= b.d / 2 + 0.0625 + 1e-9, edge = Math.min(leh, g.lehb) >= 2 * b.d - 1e-9;
      const C = X.check('tm', 'conn', 'Plate thickness, so that it yields before the bolts', MN + 'Part 10'), cm = G.boltsMoment(grid(b.n, b.s, g.nc, b.sh)), F0 = M.BOLT[b.grp][b.thr], Ab = Math.PI * b.d * b.d / 4;
      C.add({ id: 'Cm', label: 'Coefficient of the group in pure moment', sym: "C'", eq: '', sub: '', value: cm, unit: 'in', d: 1, ref: MN + 'Part 7' }); const Mm = C.add({ id: 'Mm', label: 'Moment strength of the bolts', sym: 'M_{max}', eq: "\\frac{F_{nv}}{0.90} A_{b} C'", sub: `\\frac{${F0}}{0.90} \\times ${n(Ab, 3)} \\times ${n(cm, 1)}`, value: F0 / 0.9 * Ab * cm, unit: 'kip-in', d: 0, ref: MN + 'Part 10, extended configuration' });
      const tm = C.add({ id: 'tx', label: 'Greatest thickness', sym: 't_{max}', eq: '\\frac{6M_{max}}{F_{y} l^{2}}', sub: `\\frac{6 \\times ${k(Mm)}}{${n(p.Fy, 0)} \\times ${n(L)}^{2}}`, value: 6 * Mm / (p.Fy * L * L), unit: 'in', d: 3, ref: MN + 'Part 10, extended configuration' });
      if (p.t > tm && ok2 && edge) C.inter(1, 't_{p}', '\\le \\frac{d}{2} + \\frac{1}{16}', '', { note: `${g.nc === 1 ? 'The plate or the web is' : 'The plate and the web are'} not thicker than half a bolt plus 1/16 in and the edge distances along the beam are 2 bolt diameters or more, so the greatest thickness does not apply.` }); else C.ratio(p.t, tm, 't_{p}', 't_{max}', { fmt: v => n(v, 3) });
    }
    plate(X, c, g, q, { V: q.V, M: q.V * p.a, flex: ext || ax, a: p.a });
    const C = X.check('wp', 'weld', 'Welds that develop the plate', MN + 'Part 10'), wr = C.add({ id: 'wr', label: 'Fillet weld on each side of the plate', sym: 'w_{min}', eq: '\\frac{5}{8} t_{p}', sub: `\\frac{5}{8} \\times ${n(p.t, 4)}`, value: 0.625 * p.t, unit: 'in', d: 3, note: 'With a weld this size the plate yields first, so the moment in the weld need not be worked. The rule is for E70 electrodes.' }); C.ratio(wr, p.w / 16, 'w_{min}', 'w', { fmt: v => n(v, 3) });
    beam(X, c, g, q, true); supportWeld(X, c, g, q, L, p.w, 2); supportAxial(X, c, g, q, L, p.t, true);
  }
  /* the plate of a single-plate connection, also the web plate of a moment connection. o: { V, M, flex, a } */
  function plate(X, c, g, q, o) {
    const p = c.plate, b = c.bolts, t = p.t, L = g.L, tab = 'conn', h = { n: b.n, dn: g.dn, dnz: g.dnz, leh: p.leh, nc: g.nc, sh: b.sh, s: b.s, m: 1, mt: '', mT: '' }, aN = Math.abs(q.N); let C, Vy = 0, Vr = 0, Vb = 0, Nc = 0, Nr = 0;
    if (q.V) {
      C = X.check('py', tab, 'Plate, shear yielding', SP + 'Section J4.2'); Vy = K.shearYield(C, X, p.Fy, K.area(C, 'gv', 'Gross shear area', 'A_{gv}', 'l\\,t_{p}', `${n(L, 3)} \\times ${n(t, 3)}`, L * t)); C.ratio(q.V, Vy, X.V, X.cap('V_{n}'));
      C = X.check('pr', tab, 'Plate, shear rupture', SP + 'Section J4.2'); Vr = K.shearRupture(C, X, p.Fu, K.area(C, 'nv', 'Net shear area', 'A_{nv}', "(l - n d'_{h}) t_{p}", `(${n(L, 3)} - ${b.n} \\times ${n(g.dn, 4)}) \\times ${n(t, 3)}`, (L - b.n * g.dn) * t)); C.ratio(q.V, Vr, X.V, X.cap('V_{n}'));
      C = X.check('pb', tab, 'Plate, block shear', SP + 'Section J4.3'); Vb = blockV(C, X, t, p.Fy, p.Fu, L, p.lev, h); C.ratio(q.V, Vb, X.V, X.cap('R_{n}'));
    }
    if (q.N > 0) {
      C = X.check('pt', tab, 'Plate, tension yielding', SP + 'Section J4.1'); Nc = K.tensionYield(C, X, p.Fy, K.area(C, 'g', 'Gross area', 'A_{g}', 'l\\,t_{p}', `${n(L, 3)} \\times ${n(t, 3)}`, L * t)); C.ratio(q.N, Nc, X.N, X.cap('R_{n}'));
      C = X.check('pn', tab, 'Plate, tension rupture', SP + 'Section J4.1'); Nr = K.tensionRupture(C, X, p.Fu, K.area(C, 'e', 'Effective net area, U = 1.0', 'A_{e}', "(l - n d'_{h}) t_{p}", `(${n(L, 3)} - ${b.n} \\times ${n(g.dn, 4)}) \\times ${n(t, 3)}`, (L - b.n * g.dn) * t)); C.ratio(q.N, Nr, X.N, X.cap('R_{n}'));
      C = X.check('pa', tab, 'Plate, block shear along the beam', SP + 'Section J4.3'); const Bn = blockN(C, X, t, p.Fy, p.Fu, L, p.lev, h); C.ratio(q.N, Bn, X.N, X.cap('R_{n}')); if (q.V) { C = X.check('pi', tab, 'Plate, block shear with both forces', MN + 'Part 12'); sq(C, X, q, Vb, Bn, MN + 'Part 12'); }
    } else if (q.N < 0) { C = X.check('pc', tab, 'Plate, compression', SP + 'Section J4.4'); Nc = K.plateCompression(C, X, p.Fy, t, K.area(C, 'g', 'Gross area', 'A_{g}', 'l\\,t_{p}', `${n(L, 3)} \\times ${n(t, 3)}`, L * t), 1.2, o.a, 'free to move sideways'); C.ratio(aN, Nc, X.N, X.cap('P_{n}')); }
    if (o.flex && q.V) {
      C = X.check('pf', tab, q.N ? 'Plate, bending, shear and axial force' : 'Plate, bending and shear', MN + 'Part 10'); const Mr = C.add({ id: 'Mr', label: 'Moment at the weld', sym: X.Mo, eq: `${X.V} a`, sub: `${k(q.V)} \\times ${n(o.a, 3)}`, value: o.M, unit: 'kip-in', d: K.dk(o.M) }), F = K.barFlexure(C, X, p.Fy, t, L, o.a, 1.84, MN + 'Part 10');
      if (q.N) three(C, X, q, Mr, Nc, F.Mc, Vy, true); else C.inter((q.V / Vy) ** 2 + (Mr / F.Mc) ** 2, `\\left( \\frac{${X.V}}{V_{c}} \\right)^{2} + \\left( \\frac{${X.Mo}}{M_{c}} \\right)^{2}`, '', `\\left( \\frac{${k(q.V)}}{${k(Vy)}} \\right)^{2} + \\left( \\frac{${k(Mr)}}{${k(F.Mc)}} \\right)^{2}`, {});
      C = X.check('pz', tab, q.N > 0 ? 'Plate, rupture under bending, shear and axial force' : 'Plate, flexural rupture', MN + 'Part 9'); C.add({ id: 'Mr', label: 'Moment at the bolts, taken as at the weld', sym: X.Mo, eq: `${X.V} a`, sub: `${k(q.V)} \\times ${n(o.a, 3)}`, value: o.M, unit: 'kip-in', d: K.dk(o.M) });
      let H = 0; for (let i = 0; i < b.n; i++) { const y = Math.abs((i - (b.n - 1) / 2) * b.s); H += y > g.dn / 2 ? g.dn * y : g.dn * g.dn / 4; } const Zn = C.add({ id: 'Zn', label: 'Net plastic modulus', sym: 'Z_{net}', eq: "t_{p} \\left( \\frac{l^{2}}{4} - \\sum d'_{h} y_{i} \\right)", sub: `${n(t, 3)} \\left( \\frac{${n(L, 3)}^{2}}{4} - ${n(H, 3)} \\right)`, value: t * (L * L / 4 - H), unit: 'in^{3}', d: 2 }), Mn = C.add({ id: 'Mn', label: 'Flexural rupture', sym: 'M_{n}', eq: 'F_{u} Z_{net}', sub: `${n(p.Fu, 0)} \\times ${n(Zn)}`, value: p.Fu * Zn, unit: 'kip-in', d: K.dk(p.Fu * Zn), ref: MN + 'Part 9' }), Mc = C.av('Mc', Mn, PHI.r, { sym: 'M_{n}', unit: 'kip-in', label: 'Available flexural rupture strength' });
      if (q.N > 0) three(C, X, q, Mr, Nr, Mc, Vr); else C.ratio(Mr, Mc, X.Mo, X.cap('M_{n}'));
    }
  }
  /* axial force, bending and shear together (Manual Part 12) */
  function three(C, X, q, Mr, Nc, Mc, Vc) {
    const a = Math.abs(q.N) / Nc, hi = a >= 0.2, v = (hi ? a + 8 / 9 * Mr / Mc : a / 2 + Mr / Mc) ** 2 + (q.V / Vc) ** 2, N = k(Math.abs(q.N));
    return C.inter(v, hi ? `\\left( \\frac{${X.N}}{N_{c}} + \\frac{8 ${X.Mo}}{9 M_{c}} \\right)^{2} + \\left( \\frac{${X.V}}{V_{c}} \\right)^{2}` : `\\left( \\frac{${X.N}}{2N_{c}} + \\frac{${X.Mo}}{M_{c}} \\right)^{2} + \\left( \\frac{${X.V}}{V_{c}} \\right)^{2}`, '', hi ? `\\left( \\frac{${N}}{${k(Nc)}} + \\frac{8 \\times ${k(Mr)}}{9 \\times ${k(Mc)}} \\right)^{2} + \\left( \\frac{${k(q.V)}}{${k(Vc)}} \\right)^{2}` : `\\left( \\frac{${N}}{2 \\times ${k(Nc)}} + \\frac{${k(Mr)}}{${k(Mc)}} \\right)^{2} + \\left( \\frac{${k(q.V)}}{${k(Vc)}} \\right)^{2}`, { ref: MN + 'Part 12', note: `${X.N}/N_c = ${n(a, 3)}, ${hi ? '0.2 or more' : 'less than 0.2'}.`.replace(/[{}_]/g, '') });
  }

  /* bolts of a pair of columns in the support: 2n bolts in single shear. A: the fitting { t, Fu, ev, eh, what } */
  function supBolts(X, c, g, q, A) {
    const b = c.bolts, N = 2 * b.n, C = X.check('bs', 'bolts', 'Bolts in the support, shear', SP + 'Sections J3.6, J3.10'), qv = { V: q.V, N: 0, R: q.V }, bs = K.boltShear(C, X, b, 1), cl = clear(qv, b.s, g.dh, g.dh, A.ev, null), I = cl.i;
    const P = K.bearing(C, 'p', A.what, b.d, A.t, A.Fu, [['edge bolt', cl.e.eq, cl.e.sub, cl.e.v, 'e'], ['other bolts', I.eq, I.sub, I.v, 'i']], b.def, 1), W = K.bearing(C, 'w', `the ${M.SUP[c.sup.type].toLowerCase()}`, b.d, g.tsup, c.sup.Fu, [['every bolt', I.eq, I.sub, I.v, 'i']], b.def, 1), re = Math.min(bs.rn, P.r[0], W.r[0]), ri = Math.min(bs.rn, P.r[1], W.r[0]);
    if (q.V) { const Rn = C.add({ id: 'Rn', label: 'Strength of the bolts: 2 edge bolts and the others', sym: 'R_{n}', eq: '\\sum r_{n}', sub: `2 \\times ${n(re, 1)} + ${N - 2} \\times ${n(ri, 1)}`, value: 2 * re + (N - 2) * ri, unit: 'kip', d: 1, note: 'Each bolt counts with the least of its shear, bearing and tearout strengths (User Note of Section J3.6).' }); C.ratio(q.V, C.av('Rc', Rn, PHI.r), X.V, X.cap('R_{n}')); }
    slipCheck(X, c, g, qv, null, 'ss', 'Bolts in the support, slip', 1, N, Math.max(0, q.N));
    if (q.N > 0) boltsT(X, c, g, q, A, N);
  }
  /* tension on the bolts of the support, with the prying of the fitting and of a column flange */
  function boltsT(X, c, g, q, A, N) {
    const b = c.bolts, C = X.check('bt2', 'bolts', 'Bolts in the support, tension with prying', SP + 'Section J3.7, ' + MN + 'Part 9'), B = K.boltTension(C, X, b, q.V, N), p = Math.min(b.s, g.L / b.n), bf = c.kind === 'da' ? (g.gage - g.s.tw - A.t) / 2 : (g.gage - g.s.tw) / 2;
    let T = K.prying(C, X, 'f', A.what, { d: b.d, dh: g.dh, t: A.t, Fu: A.Fu, p, Tc: B.Tc, a: A.eh, b: bf });
    if (c.sup.type === 'cf') { const T2 = K.prying(C, X, 'c', 'the column flange', { d: b.d, dh: g.dh, t: g.p.tf, Fu: c.sup.Fu, p, Tc: B.Tc, a: Math.min(A.eh, (g.p.bf - g.gage) / 2), b: (g.gage - g.p.tw) / 2 }); T = Math.min(T, T2); }
    const Rn = C.add({ id: 'Rc', label: 'Available tension of the bolts', sym: 'N_{c}', eq: 'n_{b} T_{av}', sub: `${N} \\times ${n(T)}`, value: N * T, unit: 'kip', d: 1 }); C.ratio(q.N, Rn, X.N, 'N_{c}');
  }

  function da(X, c, g, q) {
    const a = c.ang, b = c.bolts, t = a.t, L = g.L, tab = 'conn', wb = a.web === 'bolt', ob = a.out === 'bolt', two = { m: 2, mt: '2 \\times ', mT: '2\\,' }, hw = Object.assign({ n: b.n, dn: g.dn, dnz: g.dn, leh: g.lea, nc: 1, sh: 0, s: b.s }, two), ho = Object.assign({}, hw, { leh: g.leo }), e = a.gw > 3 + 1e-9 ? a.gw : 0; let C, Vb = 0;
    if (wb) { webBolts(X, c, g, q, { t, Fu: a.Fu, m: 2, ev: a.lev, eh: g.lea, what: 'the angles' }, e, 'bg', 'Bolts in the beam web', true); slipCheck(X, c, g, q, e, 'sl2', 'Bolts in the beam web, slip', 2, b.n); }
    if (ob) supBolts(X, c, g, q, { t, Fu: a.Fu, ev: a.lev, eh: g.leo, what: 'the angles' });
    if (q.V) {
      C = X.check('py', tab, 'Angles, shear yielding', SP + 'Section J4.2'); C.ratio(q.V, K.shearYield(C, X, a.Fy, K.area(C, 'gv', 'Gross shear area', 'A_{gv}', '2\\,l\\,t', `2 \\times ${n(L, 3)} \\times ${n(t, 4)}`, 2 * L * t)), X.V, X.cap('V_{n}'));
      if (wb || ob) { C = X.check('pr', tab, 'Angles, shear rupture', SP + 'Section J4.2'); C.ratio(q.V, K.shearRupture(C, X, a.Fu, K.area(C, 'nv', 'Net shear area', 'A_{nv}', "2 (l - n d'_{h}) t", `2 \\times (${n(L, 3)} - ${b.n} \\times ${n(g.dn, 4)}) \\times ${n(t, 4)}`, 2 * (L - b.n * g.dn) * t)), X.V, X.cap('V_{n}')); }
      if (wb) { C = X.check('pb', tab, 'Angles, block shear, beam-web legs', SP + 'Section J4.3'); Vb = blockV(C, X, t, a.Fy, a.Fu, L, a.lev, hw); C.ratio(q.V, Vb, X.V, X.cap('R_{n}')); }
      if (ob) { C = X.check('po', tab, 'Angles, block shear, support legs', SP + 'Section J4.3'); C.ratio(q.V, blockV(C, X, t, a.Fy, a.Fu, L, a.lev, ho), X.V, X.cap('R_{n}')); }
    }
    if (q.N > 0) {
      C = X.check('pt', tab, 'Angles, tension yielding', SP + 'Section J4.1'); C.ratio(q.N, K.tensionYield(C, X, a.Fy, K.area(C, 'g', 'Gross area', 'A_{g}', '2\\,l\\,t', `2 \\times ${n(L, 3)} \\times ${n(t, 4)}`, 2 * L * t)), X.N, X.cap('R_{n}'));
      if (wb) { C = X.check('pn', tab, 'Angles, tension rupture', SP + 'Section J4.1'); C.ratio(q.N, K.tensionRupture(C, X, a.Fu, K.area(C, 'e', 'Effective net area, U = 1.0', 'A_{e}', "2 (l - n d'_{h}) t", `2 \\times (${n(L, 3)} - ${b.n} \\times ${n(g.dn, 4)}) \\times ${n(t, 4)}`, 2 * (L - b.n * g.dn) * t)), X.N, X.cap('R_{n}'));
        C = X.check('pa', tab, 'Angles, block shear along the beam', SP + 'Section J4.3'); const Bn = blockN(C, X, t, a.Fy, a.Fu, L, a.lev, hw); C.ratio(q.N, Bn, X.N, X.cap('R_{n}')); if (q.V) { C = X.check('pi', tab, 'Angles, block shear with both forces', MN + 'Part 12'); sq(C, X, q, Vb, Bn, MN + 'Part 12'); } }
    }
    if (!wb) {   // a C-shaped weld on each beam-web leg
      const kl = g.kl, D = a.ww, segs = [[kl, 0, 0, 0], [0, 0, 0, L], [0, L, kl, L]], xl = kl * kl / (2 * kl + L), ex = a.lw - xl; C = X.check('wa', 'weld', 'Welds to the beam web', SP + 'Section J2.4, ' + MN + 'Part 8'); resultant(C, X, q);
      C.add({ id: 'xl', label: 'Vertical weld to the centroid of the weld', sym: '\\bar{x}', eq: '\\frac{(kl)^{2}}{2kl + l}', sub: `\\frac{${n(kl, 3)}^{2}}{2 \\times ${n(kl, 3)} + ${n(L, 3)}}`, value: xl, unit: 'in', d: 3 }); C.add({ id: 'ex', label: 'Eccentricity from the support face', sym: 'e_{x}', eq: 'l_{leg} - \\bar{x}', sub: `${n(a.lw, 3)} - ${n(xl, 3)}`, value: ex, unit: 'in', d: 3 });
      const c0 = C.add({ id: 'C', label: 'Coefficient of the weld group', sym: 'C', eq: '', sub: '', value: G.welds(segs, Math.abs(q.N), q.V, q.V * ex) / L, unit: 'kip/in', d: 2, ref: MN + 'Part 8', note: 'Instantaneous center of rotation method, E70, per sixteenth of an inch of weld and inch of angle.' }), Rn = C.add({ id: 'Rn', label: 'Strength of the welds of the two angles', sym: 'R_{n}', eq: '2\\,C D l', sub: `2 \\times ${n(c0)} \\times ${n(D, 0)} \\times ${n(L, 3)}`, value: 2 * c0 * D * L, unit: 'kip', d: 1 });
      const tm = C.add({ id: 'tm', label: 'Web thickness that matches the welds', sym: 't_{min}', eq: '\\frac{6.19D}{F_{u}}', sub: `\\frac{6.19 \\times ${n(D, 0)}}{${n(c.beam.Fu, 0)}}`, value: 6.19 * D / c.beam.Fu, unit: 'in', d: 3, ref: MN + 'Part 9' }), r = Math.min(1, g.s.tw / tm), Rm = r < 1 ? C.add({ id: 'Rr', label: 'Strength reduced for the thinner web', sym: 'R_{n}', eq: '\\frac{t_{w}}{t_{min}} R_{n}', sub: `\\frac{${n(g.s.tw, 3)}}{${n(tm, 3)}} \\times ${k(Rn)}`, value: r * Rn, unit: 'kip', d: 1 }) : Rn; C.ratio(q.R, C.av('Rc', Rm, PHI.r), q.N ? X.R : X.V, X.cap('R_{n}'));
      if (g.top) { C = X.check('bb', 'beam', 'Beam web, block shear at the weld', SP + 'Section J4.3'); const lv = L + g.y0 - c.beam.dct, lt = kl - c.beam.under, A = lv * g.s.tw; C.ratio(q.V, K.block(C, X, '', c.beam.Fy, c.beam.Fu, ['(l + l_{top}) t_{w}', `(${n(L, 3)} + ${n(g.y0 - c.beam.dct, 3)}) \\times ${n(g.s.tw, 3)}`, A], ['A_{gv}', '', A], ['l_{h} t_{w}', `${n(lt, 3)} \\times ${n(g.s.tw, 3)}`, lt * g.s.tw], 1), X.V, X.cap('R_{n}')); }
    }
    if (!ob) {   // a vertical weld at the toe of each support leg
      const D = a.wo; C = X.check('wo', 'weld', 'Welds to the support', SP + 'Section J2.4, ' + MN + 'Part 8');
      if (!q.N) {
        /* the lower of two published bases governs: elastic, turning about a point l/6 below the top where the angles bear on the beam web; the IC method is shown for information */
        const c0 = G.welds([[0, 0, 0, L]], 0, q.V, q.V * a.lo) / L; C.add({ id: 'Ri', label: `For information, the two welds by the instantaneous center method, C = ${n(c0)}`, sym: X.cap('R_{n,IC}'), eq: X.L ? '0.75 \\times 2\\,C D l' : '\\frac{2\\,C D l}{2.00}', sub: X.L ? `0.75 \\times 2 \\times ${n(c0)} \\times ${n(D, 0)} \\times ${n(L, 3)}` : `\\frac{2 \\times ${n(c0)} \\times ${n(D, 0)} \\times ${n(L, 3)}}{2.00}`, value: X.f(PHI.r) * 2 * c0 * D * L, unit: 'kip', d: 1, ref: MN + 'Part 8', note: 'It is higher than the elastic strength below, and is not used.' });
        const Rn = C.add({ id: 'Rn', label: 'Strength of the two welds, elastic, with the angles bearing on the beam web at the top, E70', sym: 'R_{n}', eq: '\\frac{2\\,l \\times 0.60F_{EXX} \\frac{\\sqrt{2}}{2} \\frac{D}{16}}{\\sqrt{1 + 12.96 e^{2}/l^{2}}}', sub: `\\frac{2 \\times ${n(L, 3)} \\times 0.60 \\times 70 \\times 0.707 \\times \\frac{${n(D, 0)}}{16}}{\\sqrt{1 + 12.96 \\times ${n(a.lo, 3)}^{2}/${n(L, 3)}^{2}}}`, value: 2 * L * G.F16 * D / Math.sqrt(1 + 12.96 * a.lo * a.lo / (L * L)), unit: 'kip', d: 1, ref: SP + 'Eq. J2-3', note: 'e is the full support leg. The welds turn about a point l/6 below the top of the angles. The returns at the top are not counted.' }); C.ratio(q.V, C.av('Rc', Rn, PHI.r), X.V, X.cap('R_{n}')); }
      else { const fv = C.add({ id: 'fv', label: 'Shear per inch of weld', sym: 'f_{v}', eq: `\\frac{${X.V}}{2l}`, sub: `\\frac{${k(q.V)}}{2 \\times ${n(L, 3)}}`, value: q.V / (2 * L), unit: 'kip/in', d: 2 }), fh = C.add({ id: 'fh', label: 'From the eccentricity, at the ends of the weld', sym: 'f_{h}', eq: `\\frac{6 (${X.V}/2) e}{l^{2}}`, sub: `\\frac{6 \\times ${k(q.V / 2)} \\times ${n(a.lo, 3)}}{${n(L, 3)}^{2}}`, value: 3 * q.V * a.lo / (L * L), unit: 'kip/in', d: 2 }), fn = C.add({ id: 'fn', label: 'Axial force per inch of weld', sym: 'f_{n}', eq: `\\frac{${X.N}}{2l}`, sub: `\\frac{${k(Math.abs(q.N))}}{2 \\times ${n(L, 3)}}`, value: Math.abs(q.N) / (2 * L), unit: 'kip/in', d: 2 }), f = C.add({ id: 'f', label: 'Together, elastic method', sym: 'f', eq: '\\sqrt{f_{v}^{2} + f_{h}^{2} + f_{n}^{2}}', sub: `\\sqrt{${n(fv)}^{2} + ${n(fh)}^{2} + ${n(fn)}^{2}}`, value: Math.hypot(fv, fh, fn), unit: 'kip/in', d: 2 }), rn = C.add({ id: 'Rn', label: 'Strength of the weld per inch, E70', sym: 'r_{n}', eq: '0.60F_{EXX} \\frac{\\sqrt{2}}{2} \\frac{D}{16}', sub: `0.60 \\times 70 \\times 0.707 \\times \\frac{${n(D, 0)}}{16}`, value: G.F16 * D, unit: 'kip/in', d: 2, ref: SP + 'Eq. J2-3' }); C.ratio(f, C.av('Rc', rn, PHI.r, { sym: 'r_{n}', unit: 'kip/in' }), 'f', X.cap('r_{n}')); }
      supportWeld(X, c, g, q, L, D, 2);
    }
    beam(X, c, g, q, wb); supportAxial(X, c, g, q, L, ob ? g.gage : g.w, false);
  }

  function ep(X, c, g, q) {
    const p = c.plate, b = c.bolts, t = p.t, L = g.L, tab = 'conn', D = p.w, h = { n: b.n, dn: g.dn, dnz: g.dn, leh: g.leh, nc: 1, sh: 0, s: b.s, m: 2, mt: '2 \\times ', mT: '2\\,' }; let C;
    supBolts(X, c, g, q, { t, Fu: p.Fu, ev: p.lev, eh: g.leh, what: 'the end plate' });
    if (q.V) {
      C = X.check('py', tab, 'End plate, shear yielding', SP + 'Section J4.2'); C.ratio(q.V, K.shearYield(C, X, p.Fy, K.area(C, 'gv', 'Gross shear area, two planes', 'A_{gv}', '2\\,l\\,t_{p}', `2 \\times ${n(L, 3)} \\times ${n(t, 3)}`, 2 * L * t)), X.V, X.cap('V_{n}'));
      C = X.check('pr', tab, 'End plate, shear rupture', SP + 'Section J4.2'); C.ratio(q.V, K.shearRupture(C, X, p.Fu, K.area(C, 'nv', 'Net shear area, two planes', 'A_{nv}', "2 (l - n d'_{h}) t_{p}", `2 \\times (${n(L, 3)} - ${b.n} \\times ${n(g.dn, 4)}) \\times ${n(t, 3)}`, 2 * (L - b.n * g.dn) * t)), X.V, X.cap('V_{n}'));
      C = X.check('pb', tab, 'End plate, block shear', SP + 'Section J4.3'); C.ratio(q.V, blockV(C, X, t, p.Fy, p.Fu, L, p.lev, h), X.V, X.cap('R_{n}'));
    }
    C = X.check('wa', 'weld', 'Welds to the beam web', SP + 'Section J2.4'); resultant(C, X, q); const lw = C.add({ id: 'lw', label: 'Length of each weld, less its size at each end', sym: 'l_{w}', eq: 'l - 2w', sub: `${n(L, 3)} - 2 \\times ${n(D / 16, 4)}`, value: g.lw, unit: 'in', d: 3 }), sn = q.R ? Math.abs(q.N) / q.R : 0, kd = q.N ? C.add({ id: 'kd', label: 'Factor for the direction of the load', sym: 'k_{ds}', eq: '1.0 + 0.50 \\sin^{1.5} \\theta', sub: `1.0 + 0.50 \\times ${n(sn, 3)}^{1.5}`, value: 1 + 0.5 * Math.pow(sn, 1.5), unit: '', d: 3, ref: SP + 'Eq. J2-5' }) : 1;
    const Rn = C.add({ id: 'Rn', label: 'Strength of the two welds, E70', sym: 'R_{n}', eq: `2 \\times 0.60F_{EXX}${q.N ? '\\,k_{ds}' : ''} \\frac{\\sqrt{2}}{2} \\frac{D}{16} l_{w}`, sub: `2 \\times 0.60 \\times 70${q.N ? ` \\times ${n(kd, 3)}` : ''} \\times 0.707 \\times \\frac{${n(D, 0)}}{16} \\times ${n(lw, 3)}`, value: 2 * G.F16 * kd * D * lw, unit: 'kip', d: 1, ref: SP + 'Eq. J2-4' }); C.ratio(q.R, C.av('Rc', Rn, PHI.r), q.N ? X.R : X.V, X.cap('R_{n}'));
    C = X.check('ww', 'beam', 'Beam web, rupture at the welds', SP + 'Section J4.2'); resultant(C, X, q); C.add({ id: 'tm', label: 'Web thickness that matches the welds, for information', sym: 't_{min}', eq: '\\frac{6.19D}{F_{u}}', sub: `\\frac{6.19 \\times ${n(D, 0)}}{${n(c.beam.Fu, 0)}}`, value: 6.19 * D / c.beam.Fu, unit: 'in', d: 3, ref: MN + 'Part 9' }); C.ratio(q.R, K.shearRupture(C, X, c.beam.Fu, K.area(C, 'nv', 'Area of the web along the welds', 'A_{nv}', 'l_{w} t_{w}', `${n(lw, 3)} \\times ${n(g.s.tw, 3)}`, lw * g.s.tw)), q.N ? X.R : X.V, X.cap('V_{n}'), { note: q.N ? 'The resultant is held to the shear rupture strength, which is lower than the tension rupture strength.' : '' });
    beam(X, c, g, q, false); supportAxial(X, c, g, q, L, g.gage, false);
  }

  function checks(c, method, row) { const X = K.ctx(method, row), g = geom(c), q = load(c, row); ({ spl, da, ep })[c.kind](X, c, g, q); return X.list; }

  /* ---- layout rules ---- each { label, val, lim, ok, kind: 'must' | 'advise', ref } */
  const minWeld = t => (t <= 0.25 ? 2 : t <= 0.5 ? 3 : t <= 0.75 ? 4 : 5), sx = v => window.SharedDxf ? window.SharedDxf.frac(v, 16) + ' in' : n(v, 3) + ' in';
  function boltLimits(L, z, b, s, edges, tmin, what) {
    const add = (label, val, lim, ok, ref, kind) => L.push({ label, val, lim, ok, ref, kind: kind || 'must' });
    if (s != null) add(`Bolt spacing${what}`, sx(s), `${sx(Math.max(8 / 3 * z.d, z.std + z.d))} at least`, s >= Math.max(8 / 3 * z.d, z.std + z.d) - 1e-9, SP + 'Section J3.3'); if (s != null && tmin) add(`Bolt spacing, sealed parts${what}`, sx(s), `${sx(Math.min(12, 24 * tmin))} at most`, s <= Math.min(12, 24 * tmin) + 1e-9, SP + 'Section J3.5');
    edges.forEach(([nm, v, t, c2]) => { const m = z.edge + (c2 || 0); add(nm, sx(v), `${sx(m)} at least`, v >= m - 1e-9, SP + 'Table J3.4'); if (t) add(`${nm}, most`, sx(v), `${sx(Math.min(6, 12 * t))} at most`, v <= Math.min(6, 12 * t) + 1e-9, SP + 'Section J3.5', 'advise'); });
  }
  function weldLimits(L, nm, D, t1, t2, edgeT) { const m = minWeld(Math.min(t1, t2)); L.push({ label: `${nm}, least size`, val: sx(D / 16), lim: `${sx(m / 16)} at least`, ok: D >= m, ref: SP + 'Table J2.4', kind: 'must' }); if (edgeT) { const x = edgeT < 0.25 ? edgeT : edgeT - 0.0625; L.push({ label: `${nm}, greatest size`, val: sx(D / 16), lim: `${sx(x)} at most`, ok: D / 16 <= x + 1e-9, ref: SP + 'Section J2.2b', kind: 'must' }); } }
  function limits(c, g) {
    const L = [], b = c.bolts, s = g.s, p = g.p, su = c.sup, bm = c.beam, z = g.z, add = (label, val, lim, ok, ref, kind) => L.push({ label, val, lim, ok, ref: ref || '', kind: kind || 'must' }), fam = g.fam, bolted = c.kind !== 'da' || c.ang.web === 'bolt' || c.ang.out === 'bolt', ax = c.loads.some(r => r.N);
    const t = c.kind === 'da' ? c.ang.t : c.plate.t;
    if (bolted) { const E = []; if (c.kind === 'da') { E.push(['Angle end distance', c.ang.lev, t]); if (c.ang.web === 'bolt') E.push(['Beam-web leg edge distance', g.lea, t]); if (c.ang.out === 'bolt') E.push(['Support leg edge distance', g.leo, t]); } else { E.push(['Plate end distance', c.plate.lev, t]); E.push(['Plate edge distance', c.kind === 'ep' ? g.leh : c.plate.leh, t, b.hole === 'SSLT' && c.kind === 'spl' ? (b.d >= 1.125 ? 0.1875 : 0.125) : 0]); }
      if (c.kind !== 'ep' && !(c.kind === 'da' && c.ang.web === 'weld')) { E.push(['Beam end to the first bolts, short beam', g.lehb1, 0]); if (g.top) E.push(['Cope to the first bolt', g.levb, 0]); } boltLimits(L, z, b, b.n > 1 ? b.s : null, E, Math.min(t, s.tw), ''); if (g.nc > 1) boltLimits(L, z, b, b.sh, [], 0, ' along the beam'); }
    /* the fitting in the depth of the beam */
    const y1 = g.top ? bm.dct : s.kdes, y2 = g.bot ? s.d - bm.dcb : s.d - s.kdes; add('Top of the fitting in the beam', sx(g.y0), `${sx(y1)} below the top of the beam at least`, g.y0 >= y1 - 1e-9, 'Clear of the fillet or the cope'); add('Bottom of the fitting in the beam', sx(g.y2), `${sx(y2)} at most`, g.y2 <= y2 + 1e-9, 'Clear of the fillet or the cope');
    if (fam === 'shear') add('Length of the fitting', sx(g.L), `half the clear web, ${sx((s.d - 2 * s.kdes) / 2)}, at least`, g.L >= (s.d - 2 * s.kdes) / 2 - 1e-9, MN + 'Part 10, stability in erection', 'advise');
    if (b.hole === 'SSLT' && c.kind === 'spl' && ax && b.type === 'brg') add('Short slots with an axial force', 'along the force', 'standard holes, or slip-critical bolts', false, SP + 'Section J3.2');
    /* the support */
    if (su.type === 'cf') { const w = c.kind === 'spl' || fam === 'moment' ? c.plate.t + 2 * c.plate.w / 16 : g.w; add('Fitting on the column flange', sx(w), `${sx(p.bf)} at most`, w <= p.bf + 1e-9, 'Fit'); }
    if (su.type === 'cw') { const w = c.kind === 'spl' ? c.plate.t : g.w; add('Fitting between the column fillets', sx(w), `${sx(g.T)} at most`, w <= g.T + 1e-9, 'Fit'); const face = (p.bf - p.tw) / 2; if (bm.sb < face) add('Beam flange between the column flanges', sx(s.bf), `${sx(p.d - 2 * p.tf)} at most, or end the beam ${sx(face)} from the web`, s.bf <= p.d - 2 * p.tf + 1e-9, 'Fit'); }
    if (su.type === 'gw') {
      const face = (p.bf - p.tw) / 2, in1 = bm.sb < face; add('Fitting in the girder web, top', sx(su.drop + g.y0), `${sx(p.kdes)} below the top of the girder at least`, su.drop + g.y0 >= p.kdes - 1e-9, 'Clear of the fillet'); add('Fitting in the girder web, bottom', sx(su.drop + g.y2), `${sx(p.d - p.kdes)} at most`, su.drop + g.y2 <= p.d - p.kdes + 1e-9, 'Clear of the fillet');
      if (in1 && su.drop < p.tf) { const cn = face - bm.sb, dn = p.kdes - su.drop; add('Top cope, length', g.top ? sx(bm.ct) : 'none', `${sx(cn)} at least, to pass the girder flange`, g.top && bm.ct >= cn - 1e-9, 'Fit'); add('Top cope, depth', g.top ? sx(bm.dct) : 'none', `${sx(dn)} at least, to pass the girder fillet`, g.top && bm.dct >= dn - 1e-9, 'Fit'); }
      const bot = su.drop + s.d; if (in1 && bot > p.d - p.tf && su.drop < p.d) { const cn = face - bm.sb, dn = bot - (p.d - p.kdes); add('Bottom cope', g.bot ? `${sx(bm.cb)} × ${sx(bm.dcb)}` : 'none', `${sx(cn)} × ${sx(dn)} at least, to pass the bottom flange`, g.bot && bm.cb >= cn - 1e-9 && bm.dcb >= dn - 1e-9, 'Fit'); }
    }
    if (g.bot && !g.top) add('Cope at the bottom only', '', 'a cope at the top too, or none', false, 'Only a top cope, or copes at both flanges, are worked'); if (g.top) add('Depth of the top cope', sx(bm.dct), `${sx(s.d / 2)} at most`, bm.dct <= s.d / 2 + 1e-9, MN + 'Part 9'); if (g.bot) add('Depth of the bottom cope', sx(bm.dcb), `${sx(0.2 * s.d)} at most, for the buckling rule used`, bm.dcb <= 0.2 * s.d + 1e-9, MN + 'Part 9'); if (g.top) add('Length of the top cope', sx(bm.ct), `${sx(2 * s.d)} at most`, bm.ct <= 2 * s.d, MN + 'Part 9');
    if (c.kind === 'spl') { weldLimits(L, 'Plate weld', c.plate.w, c.plate.t, g.tsup); }
    if (c.kind === 'ep') { weldLimits(L, 'Web weld', c.plate.w, c.plate.t, s.tw); add('End plate thickness', sx(t), '1/4 to 3/8 in, to stay flexible', t >= 0.25 - 1e-9 && t <= 0.375 + 1e-9, MN + 'Part 10', ax ? 'advise' : 'must'); add('Gage', sx(g.gage), '3 1/2 to 5 1/2 in, to stay flexible', g.gage >= 3.5 - 1e-9 && g.gage <= 5.5 + 1e-9, MN + 'Part 10', 'advise'); }
    if (c.kind === 'da') { const a = c.ang; if (a.web === 'weld') weldLimits(L, 'Beam-web weld', a.ww, t, s.tw, t); if (a.out === 'weld') { weldLimits(L, 'Support weld', a.wo, t, g.tsup, t); if (c.loads.some(r => r.N > 0)) add('Axial tension with welded support legs', 'tension entered', 'bolted support legs', false, 'The bending of welded legs under tension is not worked'); }
      add('Angle thickness', sx(t), '5/8 in at most, to stay flexible', t <= 0.625 + 1e-9, MN + 'Part 10', 'advise'); if (a.gw > 3 + 1e-9 && a.web === 'bolt') add('Heel to the beam-web bolts', sx(a.gw), '3 in; more is worked with its eccentricity', true, MN + 'Part 10', 'advise'); }
    return L;
  }
  window.SCShear = { geom, checks, limits, load, beam, plate, webBolts, slipCheck, supportWeld, weldLimits, boltLimits, grid, shape, sx };
})();
