/* apps/steel-connection/engine/hss-drawings.js — the pieces and the detail views of the HSS joints (window.SCHssDraw), for engine/parts.js and engine/drawings.js. No DOM.
   parts(d) -> as SCParts.parts, with outlines: [{ k, poly, in }] the tubes seen from the side (in: the inside faces of their walls).
     hb, hs: x along the beam from the face of the support (or from the splice), y up from the top of the beam. ht, hk: x along the chord, y up from the face the branches land on.
   views(D, L, d, h) and noteList(d, P, h): h = the helpers of engine/drawings.js. */
(function () {
  'use strict';
  const M = window.SCModel, rad = Math.PI / 180;
  /* the part of a polygon where nx·x + ny·y >= c */
  function clip(P, nx, ny, c) { const o = [], f = p => nx * p[0] + ny * p[1] - c; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = f(p), b = f(q); if (a >= -1e-9) o.push(p); if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) { const u = a / (a - b); o.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); } }); return o; }
  function parts(d) {
    const { c, g } = d, o = c.hs, S = [], W = [], OUT = [], box = (k, x0, x1, y0, y1, z0, z1, n) => S.push({ k, n, poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1 }), J = { solids: S, bolts: [], welds: W, outlines: OUT, xb: 0 };
    /* a tube in the x-y plane: its axis from A along (ux, uy) between s0 and s1, dp deep in the plane, wd wide, wall t; cuts: half planes kept */
    const tube = (k, A, ux, uy, s0, s1, dp, wd, t, cuts, n) => { const at = (s, v) => [A[0] + ux * s - uy * v, A[1] + uy * s + ux * v], band = (v0, v1) => (cuts || []).reduce((P, q) => clip(P, ...q), [at(s0, v0), at(s1, v0), at(s1, v1), at(s0, v1)]), a = band(-dp / 2, dp / 2), lo = band(-dp / 2, -dp / 2 + t), hi = band(dp / 2 - t, dp / 2);
      S.push({ k, n: (n || '') + 'side1', poly: a, z0: wd / 2 - t, z1: wd / 2 }, { k, n: (n || '') + 'side2', poly: a, z0: -wd / 2, z1: -wd / 2 + t }, { k, n: (n || '') + 'lo', poly: lo, z0: -wd / 2 + t, z1: wd / 2 - t }, { k, n: (n || '') + 'hi', poly: hi, z0: -wd / 2 + t, z1: wd / 2 - t }); OUT.push({ k, n, poly: a, in: [band(-dp / 2 + t, -dp / 2 + t), band(dp / 2 - t, dp / 2 - t)].map(P => [P[0], P[1]]) }); };
    const fil = (p, q, u, v, w) => W.push({ p, q, u, v, w: w / 16 }), slab = (poly, z0, z1) => W.push({ k: 'cjp', poly, z0, z1 }), m = g.m, u = g.u;
    if (c.kind === 'hs') {
      const V = m.V, R = Math.max(1.2 * V, 9), tp = o.joint === 'plate' ? o.tp : 0, e = 0.18; tube('beam', [tp, -V / 2], 1, 0, 0, R, V, m.H, m.t, null, 'r'); tube('sup', [0, -u.V / 2 - (V - u.V) / 2], -1, 0, 0, R, u.V, u.H, u.t, null, 'l');
      if (tp) { const x = 0.5 + o.w / 16; box('plate', 0, tp, -V - x, x, -m.H / 2 - x, m.H / 2 + x, 'mid'); [[tp, 1], [0, -1]].forEach(([X, s]) => ring(X, s, V, m.H, o.w)); }
      else { [1, -1].forEach(q => slab([[-e, -V], [e, -V], [e, 0], [-e, 0]], q > 0 ? m.H / 2 - m.t : -m.H / 2, q > 0 ? m.H / 2 : -m.H / 2 + m.t)); [[-m.t, 0], [-V, -V + m.t]].forEach(([a, b]) => slab([[-e, a], [e, a], [e, b], [-e, b]], -m.H / 2 + m.t, m.H / 2 - m.t)); }
      return Object.assign(J, { xe: R, x0: -R, up: 0, dn: -V });
    }
    function ring(X, s, V, Hz, w, we) { [1, -1].forEach(q => { fil([X, -V, q * Hz / 2], [X, 0, q * Hz / 2], [s, 0, 0], [0, 0, q], w); }); fil([X, 0, -Hz / 2], [X, 0, Hz / 2], [s, 0, 0], [0, 1, 0], we || w); fil([X, -V, -Hz / 2], [X, -V, Hz / 2], [s, 0, 0], [0, -1, 0], we || w); }
    if (c.kind === 'hb') {
      const V = m.V, R = Math.max(1.3 * V, 10), H = g.ch.H, e = m.t; let up = Math.max(6, 0.6 * V), dn = -V - Math.max(6, 0.6 * V); const side = g.hg ? { t: o.ends, w: o.we } : { t: o.side, w: o.w }, top = g.hg ? { t: o.side, w: o.w } : { t: o.ends, w: o.we };   // side: the vertical welds
      if (!g.hg) { if (o.end != null) up = o.end; tube('sup', [-H / 2, 0], 0, 1, dn, up, H, u.H, u.t, null, 'c'); if (o.end != null && o.cap) box('plate', -H - 0.25, 0.25, up, up + 0.5, -u.H / 2 - 0.25, u.H / 2 + 0.25, 'cap'); }
      else { const y1 = -V / 2 + u.V / 2, y0 = y1 - u.V, z = Math.max(m.H, 6), z1 = o.end != null ? m.H / 2 + o.end : m.H / 2 + z, zl = -m.H / 2 - z, t = u.t; box('sup', -t, 0, y0, y1, zl, z1, 'f'); box('sup', -H, -H + t, y0, y1, zl, z1, 'b'); box('sup', -H + t, -t, y1 - t, y1, zl, z1, 't'); box('sup', -H + t, -t, y0, y0 + t, zl, z1, 'l'); if (o.end != null && o.cap) box('plate', -H - 0.25, 0.25, y0 - 0.25, y1 + 0.25, z1, z1 + 0.5, 'cap'); up = Math.max(0, y1); dn = Math.min(-V, y0); J.girder = { y0, y1, z0: zl, z1 }; }
      const beam = (X, s, n) => { tube('beam', [X, -V / 2], s, 0, 0, R, V, m.H, m.t, null, n); [1, -1].forEach(q => { if (side.t === 'fillet') fil([X, -V, q * m.H / 2], [X, 0, q * m.H / 2], [s, 0, 0], [0, 0, q], side.w); else slab(rc(X, X + s * e, -V, 0), q > 0 ? m.H / 2 - m.t : -m.H / 2, q > 0 ? m.H / 2 : -m.H / 2 + m.t); const y = q > 0 ? 0 : -V; if (top.t === 'fillet') fil([X, y, -m.H / 2], [X, y, m.H / 2], [s, 0, 0], [0, q, 0], top.w); else slab(rc(X, X + s * e, q > 0 ? -m.t : -V, q > 0 ? 0 : -V + m.t), -m.H / 2 + m.t, m.H / 2 - m.t); }); };
      const rc = (a, b, y0, y1) => [[Math.min(a, b), y0], [Math.max(a, b), y0], [Math.max(a, b), y1], [Math.min(a, b), y1]]; beam(0, 1, 'b'); if (o.far !== 'none') beam(-H, -1, 'far'); return Object.assign(J, { xe: R, x0: o.far !== 'none' ? -H - R : -H, up, dn });
    }
    /* ht, hk: the chord along x, its top face at y = 0 */
    const H = g.ch.H, K = c.kind === 'hk', B = K ? g.k : [g.j], x = K ? [-g.gap / 2 - B[0].lb / 2, g.gap / 2 + B[1].lb / 2] : [0], dir = B.map((j, i) => [(K && i === 0 ? -1 : 1) * Math.cos(j.th * rad), j.sin]), L = Math.max(...B.map(j => 1.4 * j.Hb + 6)), wd = [[o.side, o.w, K ? o.side : o.ends, K ? o.w : o.we], [o.side2, o.w2, o.side2, o.w2]];
    const ext = Math.max(0.8 * H, 6), a0 = Math.min(...B.map((j, i) => x[i] - j.lb / 2)), a1 = Math.max(...B.map((j, i) => x[i] + j.lb / 2)), sk = !K && o.far !== 'none' ? H * dir[0][0] / dir[0][1] : 0, c0 = a0 - sk - (o.end != null ? o.end : ext), c1 = a1 + ext; tube('sup', [0, -H / 2], 1, 0, c0, c1, H, u.H, u.t, null, 'c'); if (o.end != null && o.cap) box('plate', c0 - 0.5, c0, -H - 0.25, 0.25, -u.H / 2 - 0.25, u.H / 2 + 0.25, 'cap');
    const mm = [g.m, g.m2]; B.forEach((j, i) => {
      const [ux, uy] = dir[i], cuts = [[0, 1, 0]]; let xa = x[i] - j.lb / 2, xb = x[i] + j.lb / 2;
      if (K && g.lap && g.i === j) { const o2 = 1 - i, q = dir[o2], s = o2 === 0 ? 1 : -1, xt = x[o2] + s * B[o2].lb / 2, n = [q[1] * s, -q[0] * s]; cuts.push([n[0], n[1], n[0] * xt]); if (o2 === 0) xa = Math.max(xa, xt); else xb = Math.min(xb, xt); }
      tube('beam', [x[i], 0], ux, uy, -2 * j.Hb - 4, L, j.Hb, j.Bb, mm[i].t, cuts, 'b' + (i + 1)); const [ts, ws, te, we] = wd[i], e = j.tb; if (xb - xa < 1e-6) return;
      [1, -1].forEach(q => { const z = q * j.Bb / 2; if (ts === 'fillet') fil([xa, 0, z], [xb, 0, z], [0, 1, 0], [0, 0, q], ws); else slab([[xa, 0], [xb, 0], [xb, e], [xa, e]], q > 0 ? j.Bb / 2 - j.tb : -j.Bb / 2, q > 0 ? j.Bb / 2 : -j.Bb / 2 + j.tb); const X = q > 0 ? xb : xa; if (Math.abs(X - (x[i] + q * j.lb / 2)) > 1e-6) return; if (te === 'fillet') fil([X, 0, -j.Bb / 2], [X, 0, j.Bb / 2], [q, 0, 0], [ux, uy, 0], we); else slab([[X - (q > 0 ? e : 0), 0], [X + (q > 0 ? 0 : e), 0], [X + (q > 0 ? 0 : e), e], [X - (q > 0 ? e : 0), e]], -j.Bb / 2 + j.tb, j.Bb / 2 - j.tb); });
    });
    const far = !K && o.far !== 'none'; if (far) { const j = B[0], [ux, uy] = dir[0]; tube('beam', [-sk, -H], -ux, -uy, -2 * j.Hb - 4, L, j.Hb, j.Bb, g.m.t, [[0, -1, H]], 'far'); }
    const xs = S.flatMap(s => s.poly.map(p => p[0])); return Object.assign(J, { sk, x0: Math.min(...xs), xe: Math.max(...xs), up: Math.max(...S.flatMap(s => s.poly.map(p => p[1]))), dn: Math.min(...S.flatMap(s => s.poly.map(p => p[1]))), x, dir, c0, c1, L });
  }

  /* ---- the views ---- */
  const rr = (x0, y0, x1, y1, r) => [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180], [x1 - r, y0 + r, 270]].flatMap(([x, y, a]) => [0, 30, 60, 90].map(q => [x + r * Math.cos((a + q) * rad), y + r * Math.sin((a + q) * rad)]));
  const GROOVE = { pjp: 'PJP', flare: 'FLARE BEVEL', cjp: 'CJP' }, wtext = (h, ty, w, E) => (ty === 'fillet' ? w : ty === 'pjp' ? `PJP, E = ${window.SCHss.inch(E).slice(0, -3)}` : GROOVE[ty]);
  function views(D, L, d, h) {
    const { c, g } = d, o = c.hs, P = parts(d), H = D.h, hid = D.ltype('HIDDEN'), lay = k => ({ beam: L.beam, sup: L.sup, plate: L.plate }[k]), K = c.kind === 'hk', T = c.kind === 'ht', m = g.m, u = g.u, call = (x, y, tx, ty, t, j) => h.lead(D, L, x, y, tx, ty, t, j), sh = s => s.replace(/X/g, ' X '), tubeXS = (x0, y0, x1, y1, t, l) => { D.pline(l, rr(x0, y0, x1, y1, 2 * t), true); D.pline(l, rr(x0 + t, y0 + t, x1 - t, y1 - t, t), true); };
    P.outlines.forEach(q => { D.pline(lay(q.k), q.poly, true); q.in.forEach(([a, b]) => { if (a && b) D.line(lay(q.k), a[0], a[1], b[0], b[1], hid); }); }); if (P.girder) tubeXS(-g.ch.H, P.girder.y0, 0, P.girder.y1, u.t, L.sup);
    P.solids.forEach(s => { if (s.k === 'plate') D.pline(L.plate, s.poly, true); });
    P.welds.forEach(w => { if (w.k === 'cjp') { if (w.z0 < 0 && w.z1 > 0) D.solid(L.weld, w.poly.slice(0, 4)); return; } if (w.p[2] === w.q[2]) { if (w.p[2] > 0) D.line(L.weld, w.p[0] + w.u[0] * w.w, w.p[1] + w.u[1] * w.w, w.q[0] + w.u[0] * w.w, w.q[1] + w.u[1] * w.w); return; } D.pline(L.weld, [[w.p[0], w.p[1]], [w.p[0] + w.u[0] * w.w, w.p[1] + w.u[1] * w.w], [w.p[0] + w.v[0] * w.w, w.p[1] + w.v[1] * w.w]], true); });
    const V = m.V, side = o.side, sy = P.up + 3 * H, sb = P.dn - 3.5 * H, rx = P.xe + 5 * H; let yt, i1, bE;
    const mem = (s, w, what) => [`${sh(s.shape)} ${what}`, h.mt(s)];
    if (c.kind === 'hb') {
      D.dimV(L.dim, -V, 0, P.xe + 3 * H, P.xe); D.dimH(L.dim, -g.ch.H, 0, sb, P.dn); if (o.end != null && !g.hg) D.dimV(L.dim, 0, o.end, 2.5 * H, 0); call(P.xe - 2 * H, -m.t / 2, rx, P.up + 2 * H, mem(c.beam, 0, 'BEAM')); call(-g.ch.H * 0.5, g.hg ? P.girder.y1 : P.up - H, P.x0 - 3 * H, P.up + 3 * H, mem(c.sup, 0, g.hg ? 'GIRDER' : 'COLUMN'), 2);
      const vt = g.hg ? [o.ends, o.we, o.Ee] : [o.side, o.w, o.E], tb = g.hg ? [o.side, o.w, o.E] : [o.ends, o.we, o.Ee], one = vt[0] === tb[0] && vt[1] === tb[1] && vt[2] === tb[2]; h.weld(D, L, 0.1, -V * 0.6, rx, -V * 0.75, wtext(h, ...vt), false, 0, one ? 'ALL AROUND' : 'BOTH VERTICAL SIDES', one); if (!one) h.weld(D, L, 0.1, -V, rx, -V * 0.75 - 6 * H, wtext(h, ...tb), false, 0, 'TOP AND BOTTOM');
      if (o.far !== 'none') D.text(L.txt, P.x0 + 0.5 * H, 1.2 * H, H, 'BEAM ON THE OTHER SIDE');
    } else if (c.kind === 'hs') {
      D.dimV(L.dim, -V, 0, P.xe + 3 * H, P.xe); call(P.xe * 0.7, -m.t / 2, rx, P.up + 3 * H, mem(c.beam, 0, '')); if (!g.same) call(P.x0 * 0.6, 0, P.x0 - 2 * H, P.up + 5 * H, mem(c.sup, 0, ''), 2); h.weld(D, L, 0.1, -V, rx, P.dn - 4 * H, o.joint === 'plate' ? o.w : o.joint === 'cjp' ? 'CJP' : `PJP, E = ${window.SCHss.inch(o.E).slice(0, -3)}`, o.joint === 'plate', 0, o.joint === 'plate' ? 'ALL AROUND, BOTH FACES' : 'ALL AROUND', true); if (o.joint === 'plate') call(o.tp / 2, 0.4, -4 * H, P.up + 9 * H, [`PL ${h.q(o.tp)}`], 2);
    } else {
      D.line(L.cl, P.x0 - H, -g.ch.H / 2, P.xe + H, -g.ch.H / 2); (K ? g.k : [g.j]).forEach((j, i) => { const [ux, uy] = P.dir[i], X = P.x[i], s = (g.ch.H / 2) / uy, q = K && i === 0 ? -1 : 1, tx = X + ux * (P.L + 2 * H), ty = uy * (P.L + 2 * H), mb = i ? c.hs.b2 : c.beam, R = Math.min(P.L * 0.5, 1.1 * j.lb + 2 * H); D.line(L.cl, X - ux * s, -uy * s, tx, ty);
        if (j.th < 89.5) { const n = 12, x0 = X, arc = Array.from({ length: n + 1 }, (_, z) => { const a = (q > 0 ? 0 : 180) + (q > 0 ? 1 : -1) * j.th * z / n; return [x0 + R * Math.cos(a * rad), R * Math.sin(a * rad)]; }); D.pline(L.dim, arc, false); const a = (q > 0 ? j.th / 2 : 180 - j.th / 2) * rad; D.text(L.dim, x0 + (R + H) * Math.cos(a), (R + H) * Math.sin(a) - H / 2, H, `${+j.th.toFixed(1)}%%d`, q > 0 ? 0 : 2); }
        const e1 = [X + ux * P.L * 0.86, uy * P.L * 0.86]; call(e1[0], e1[1], q > 0 ? P.xe + 3 * H : P.x0 - 3 * H, Math.max(P.up - 0.5 * H, e1[1]), mem(mb, 0, K ? `BRANCH ${i + 1}` : 'BRANCH'), q > 0 ? 0 : 2);
        const w = i ? [o.side2, o.w2, o.E2] : [o.side, o.w, o.E], w2 = [o.ends, o.we, o.Ee], one = K || (w[0] === w2[0] && w[1] === w2[1] && w[2] === w2[2]); h.weld(D, L, X + q * j.lb / 2, 0.05, q > 0 ? P.xe + 3 * H : P.x0 - 3 * H, P.up * 0.35, wtext(h, ...w), false, q > 0 ? 0 : 2, one ? 'ALL AROUND' : 'SIDES', one); if (!one) h.weld(D, L, X + q * j.lb / 2, 0.05, P.xe + 3 * H, P.up * 0.35 - 6 * H, wtext(h, ...w2), false, 0, 'HEEL AND TOE'); });
      if (K) { const a = P.x[0] + g.k[0].lb / 2, b = P.x[1] - g.k[1].lb / 2, t = g.lap ? `OVERLAP ${h.F(-g.gap)} (${+o.ov.toFixed(0)} %)` : `GAP ${h.F(g.gap)}`; D.dimH(L.dim, Math.min(a, b), Math.max(a, b), -g.ch.H - 3.5 * H, -g.ch.H, ' '); D.text(L.dim, (a + b) / 2, -g.ch.H - 6.4 * H, H, t, 1); } D.dimV(L.dim, -g.ch.H, 0, P.c0 - 2.5 * H, P.c0); call(P.c1 - 2 * H, -g.ch.H, P.xe + 3 * H, -g.ch.H - 2 * H, mem(c.sup, 0, 'CHORD')); if (o.end != null) D.dimH(L.dim, P.c0, (K ? P.x[0] - g.k[0].lb / 2 : -g.j.lb / 2 - P.sk), -g.ch.H - (K ? 9 : 4) * H, -g.ch.H);
      if (!K && o.far !== 'none') call(-P.sk - P.dir[0][0] * P.L * 0.7, -g.ch.H - P.dir[0][1] * P.L * 0.7, P.xe + 3 * H, P.dn + 2 * H, ['SAME BRANCH ON', 'THE OTHER SIDE']);
    }
    bE = D.bbox(D.i0 || 0); yt = Math.min(sb, bE[1], K || T ? -g.ch.H - 7.5 * H : 0) - 4 * H; h.title(D, L, (P.x0 + P.xe) / 2, yt, 'ELEVATION');
    /* ---- the section ---- hb: looking at the face of the support; ht, hk: across the chord; hs: at the splice */
    i1 = D.mark(); const b = m.H / 2, ph = D.ltype('PHANTOM');
    if (c.kind === 'hb' || c.kind === 'hs') {
      if (c.kind === 'hb') { if (g.hg) { D.line(L.sup, -b - 3 * H, P.girder.y0, b + 3 * H, P.girder.y0, ph); D.line(L.sup, -b - 3 * H, P.girder.y1, b + 3 * H, P.girder.y1, ph); } else D.rect(L.sup, -u.H / 2, -V - 3 * H, u.H / 2, Math.min(P.up, 3 * H), ph); } tubeXS(-b, -V, b, 0, m.t, L.beam);
      if (c.kind === 'hs' || g.hg) D.dimH(L.dim, -b, b, -V - (g.hg ? Math.max(0, -V - P.girder.y0) : 0) - 4 * H, -V); if (c.kind === 'hb') { if (g.hg) h.chain(D, L, [P.girder.y0, -V, 0, P.girder.y1], b + 6 * H, b, true); else h.chain(D, L, [-u.H / 2, -b, b, u.H / 2], -V - 6.5 * H, -V - 3 * H, false); } h.title(D, L, 0, yt, c.kind === 'hb' ? 'SECTION AT THE SUPPORT' : 'SECTION AT THE SPLICE');
    } else {
      const j = K ? g.k[0] : g.j, bb = j.Bb / 2, top = Math.min(P.up, 1.2 * g.ch.H); tubeXS(-u.H / 2, -g.ch.H, u.H / 2, 0, u.t, L.sup); D.pline(L.beam, [[-bb, top], [-bb, 0], [bb, 0], [bb, top]], false); [1, -1].forEach(q => { D.line(L.beam, q * (bb - j.tb), 0, q * (bb - j.tb), top, hid); if (side === 'fillet') D.solid(L.weld, [[q * bb, 0], [q * (bb + o.w / 16), 0], [q * bb, o.w / 16]]); });
      h.chain(D, L, [-u.H / 2, -bb, bb, u.H / 2], -g.ch.H - 3.5 * H, -g.ch.H, false); D.dimH(L.dim, -u.H / 2, u.H / 2, -g.ch.H - 6.5 * H, -g.ch.H); h.title(D, L, 0, yt, K ? 'SECTION AT BRANCH 1' : 'SECTION');
    }
    const bS = D.bbox(i1); D.move(i1, bE[2] + 6 * H - bS[0], 0); return [bE[0], yt - 4 * H];
  }
  function noteList(d, P, h) {
    const { c, g } = d, o = c.hs, U = h.up, L = [`DESIGN: AISC 360-16, ${P.method}. CONNECTION ${U(c.mark)}: ${U(M.KINDS[c.kind].label)}.`, 'WELDS: E70XX ELECTRODES, AWS D1.1. WELD ALL AROUND, CONTINUOUS AT THE CORNERS.'], K = c.kind === 'hk', Bs = K ? g.k : g.j ? [g.j] : [], ty = c.kind === 'hs' ? [o.joint] : K ? [o.side, o.side2] : [o.side, o.ends];
    Bs.forEach((j, i) => { if (j.th < 89.5 && (i ? o.side2 : o.side) === 'fillet') { const w = i ? o.w2 : o.w; L.push(`${K ? `BRANCH ${j.i}: ` : ''}THE FILLET SIZE IS FOR A THROAT OF ${(0.707 * w / 16).toFixed(2)} IN ALL AROUND. AT THE TOE USE LEGS OF ${h.q(Math.ceil(0.707 * w / 16 / Math.sin(j.th / 2 * rad) * 16 - 1e-6) / 16)} IN OR BEVEL THE BRANCH.${j.th < 60 ? ' AT THE HEEL ALLOW FOR THE LOSS Z OF AWS D1.1.' : ''}`); } });
    if (ty.includes('pjp')) L.push('PARTIAL-PENETRATION WELDS: THE EFFECTIVE THROAT E SHOWN IS REQUIRED. BEVEL AND PROCEDURE PER AWS D1.1.'); if (ty.includes('flare')) L.push('FLARE-BEVEL WELDS: FILLED FLUSH WITH THE FACE OF THE CHORD.'); if (ty.includes('cjp')) L.push(`COMPLETE-PENETRATION WELDS: FROM ONE SIDE, ${c.kind === 'hs' ? 'WITH BACKING' : 'PREQUALIFIED T-, Y-, K-JOINT DETAILS OR BACKING'}, PER AWS D1.1.`);
    if (g.lap) L.push(`WELD BRANCH ${g.jj.i} TO THE CHORD ALL AROUND, ALSO WHERE BRANCH ${g.i.i} HIDES IT, BEFORE BRANCH ${g.i.i} IS FITTED.`); return L;
  }
  window.SCHssDraw = { parts, views, noteList, clip };
})();
