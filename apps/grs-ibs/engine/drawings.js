/* apps/grs-ibs/engine/drawings.js — the design layout drawings (window.GRSDrawings) as one SharedDxf drawing. No DOM.
   build(res, { paper }) -> { D, sheets: [{ id, n, title, i0, i1, ox, W, H, k, scale, links }] }; full size in inches, sheets side by side.
   section(res, i) -> an SVG string of the abutment section for the screens and the Report. */
(function () {
  'use strict';
  const S = () => window.SharedDxf, F = v => S().fmtFtIn(v), PAPER = { D: [34, 22], B: [17, 11] };
  const SC = [8, 12, 16, 24, 32, 48, 64, 96, 120, 180, 240, 360, 480, 600, 960];
  const scName = k => ({ 8: '1 1/2" = 1\'-0"', 12: '1" = 1\'-0"', 16: '3/4" = 1\'-0"', 24: '1/2" = 1\'-0"', 32: '3/8" = 1\'-0"', 48: '1/4" = 1\'-0"', 64: '3/16" = 1\'-0"', 96: '1/8" = 1\'-0"' }[k] || `1" = ${k / 12}'-0"`);
  const el2 = v => 'EL. ' + v.toFixed(2);
  const newD = () => S().drawing({ prefix: 'GRS-', fmt: S().fmtFtIn });
  function layers(D) {
    return { con: D.layer('CONCRETE', 7), face: D.layer('FACING', 8), geo: D.layer('GEOSYNTHETIC', 3), bed: D.layer('BEARING-BED', 5), app: D.layer('APPROACH', 6), rsf: D.layer('RSF', 30), gird: D.layer('GIRDER', 4), cut: D.layer('EXCAVATION', 1, 'DASHED'),
      bar: D.layer('REBAR', 1), dim: D.layer('DIM', 2), txt: D.layer('TEXT', 7), sheet: D.layer('SHEET', 7), cl: D.layer('CENTER', 1, 'CENTER'), hid: D.layer('HIDDEN', 9, 'HIDDEN') };
  }
  /* a leader: text at (tx, ty), line to (x, y) */
  function lead(D, L, x, y, tx, ty, s, j) { const h = D.h, ls = Array.isArray(s) ? s : [s]; ls.forEach((t, i) => D.text(L.txt, tx, ty - i * 1.5 * h, h, t, j || 0)); const ex = tx + (j === 2 ? 0.5 : -0.5) * h, ey = ty + 0.4 * h; D.line(L.dim, ex, ey, x, y); D.circle(L.dim, x, y, 0.25 * h); }
  const title = (D, L, x, y, t, k) => { D.text(L.txt, x, y, 1.5 * D.h, t, 1); D.text(L.txt, x, y - 1.8 * D.h, D.h, 'SCALE: ' + scName(k), 1); };

  /* the section through one abutment: x = 0 at the front face of the facing at its base, + into the fill; y = 0 at the bottom of the facing */
  function section(D, L, res, i, o) {
    o = o || {}; const A = res.ab[i], R = A.R, a = R.a, g = R.g, d = res.P.dia, b = res.P.bridge, st = R.st, sch = A.sch, u = 12, h = D.h;
    const bb = g.bb * u, hb = g.hb * u, bat = a.batter || 0, Ha = g.Ha * u, H = g.H * u, Bt = g.Bt * u, x0 = -g.x * u, ty = -g.D * u, xs = bb + g.set * u + g.ab * u, xb = xs + d.b * u;
    const cutX = y => Bt + a.cut * y, top = H + R.Hrb * u, tf = d.tf, hd = st.hd * u;
    D.rect(L.rsf, x0, ty, Bt, 0); for (let y = 12; y < g.D * u - 3; y += 12) D.line(L.rsf, x0, ty + y, Bt, ty + y, D.ltype('DASHED'));
    for (let c = 0; c < g.N; c++) D.rect(L.face, c * bat, c * hb, c * bat + bb, (c + 1) * hb);
    sch.layers.forEach(l => D.line(L.geo, (l.c - 1) * bat, l.y * u, bb + l.L * u, l.y * u));
    sch.bed.forEach(l => D.line(L.bed, bb + (l.c - 0.5) * bat, l.y * u, bb + (l.c - 0.5) * bat + l.L * u, l.y * u, D.ltype('DASHED')));
    const xf = bb + g.set * u;   // back of the facing at the top
    for (let s = 0; s < sch.seat; s++) { const y0 = Ha + s * sch.seatH * u, y1 = y0 + sch.seatH * u, xe = xf + sch.bedL * u; D.pline(L.bed, [[xe, y0], [xs, y0], [xs, y1], [Math.min(xe, xs + 36), y1]], false); }
    D.rect(L.app, xf - bb, Ha, xs, H);   // solid block and foam board in front of the beam seat
    /* the strip, the girder and the deck */
    D.rect(L.con, xs, H, xb, H + tf); const xd = xs + d.off * u, xw = xd + d.w * u, yg = H + tf + d.pad, yd = yg + b.depth, sof = yd + b.haunch, span = o.span || 60;
    D.rect(L.con, xd, H + tf, xw, H + tf + hd);
    D.line(L.con, xd - span, sof, xd, sof); D.line(L.con, xd - span, sof + b.deckT, xw, sof + b.deckT); D.line(L.con, xw, sof, xw, sof + b.deckT);
    const emb = (d.embL > 0 ? Math.min(d.embL, d.w) * u : d.w * u - 3); D.line(L.gird, xd - span, yg, xd, yg); D.line(L.gird, xd - span, yd, xd, yd); D.line(L.gird, xd - span, yg + b.tf, xd, yg + b.tf); D.line(L.gird, xd - span, yd - b.tf, xd, yd - b.tf);
    D.pline(L.gird, [[xd, yg], [xd + emb, yg], [xd + emb, yd], [xd, yd]], false, D.ltype('HIDDEN'));
    D.line(L.cl, (xd + xw) / 2, H - 1.5 * h, (xd + xw) / 2, sof + b.deckT + 3 * h, D.ltype('CENTER')); D.text(L.txt, (xd + xw) / 2, sof + b.deckT + 3.4 * h, h, 'CL BEARING', 1);
    /* the integrated approach: wrapped layers from the back of the diaphragm (above the footing) to the cut and beyond */
    const yTop = sof + b.deckT; let xEnd = xb;
    sch.app.forEach(l => { const y0 = l.y * u, y1 = Math.min(yTop, y0 + l.h * u), xA = y0 < H + tf - 1 ? xb : xw, xE = xb + l.L * u; xEnd = Math.max(xEnd, xE); D.pline(L.app, [[xE, y0], [xA, y0], [xA, y1], [xA + 36, y1]], false); D.line(L.app, xA, (y0 + y1) / 2, xE, (y0 + y1) / 2, D.ltype('DASHED')); });
    D.line(L.con, xw, top, xEnd + 3 * h, top);
    D.pline(L.cut, [[x0, ty], [Bt, ty], [Bt, 0], [cutX(top), top]], false, D.ltype('DASHED'));
    const gr = -g.D * u + a.Df * u; D.line(L.cut, x0 - 8 * h, gr, 0, gr);
    /* dimensions and callouts */
    const lx = x0 - 5 * h; D.dimV(L.dim, 0, Ha, lx, 0); D.dimV(L.dim, Ha, H, lx, 0); D.dimV(L.dim, ty, 0, lx, x0); D.dimV(L.dim, ty, H, lx - 4 * h, x0);
    D.dimH(L.dim, x0, 0, ty - 4 * h, ty); D.dimH(L.dim, 0, Bt, ty - 4 * h, ty); D.dimH(L.dim, x0, Bt, ty - 8 * h, ty);
    const ya = Ha - 3 * h; D.dimH(L.dim, xf, xs, yTop + 9 * h, H); D.dimH(L.dim, xs, xb, yTop + 9 * h, H + tf);
    const xr = xEnd + 6 * h; D.dimV(L.dim, H, top, xr, xEnd); D.text(L.txt, xr + 2 * h, H - 0.4 * h, h, el2(a.elev + g.H) + ' BOTTOM OF FOOTING'); D.text(L.txt, xr + 2 * h, top - 0.4 * h, h, el2(a.elev + g.H + R.Hrb) + ' TOP OF DECK'); D.text(L.txt, xr + 2 * h, -0.4 * h, h, el2(a.elev) + ' BOTTOM OF FACING / TOP OF RSF'); D.text(L.txt, xr + 2 * h, ty - 0.4 * h, h, el2(a.elev - g.D) + ' BOTTOM OF RSF');
    D.line(L.dim, cutX(0) + h, 0, xr + 1.5 * h, 0, D.ltype('PHANTOM')); D.line(L.dim, Bt + h, ty, xr + 1.5 * h, ty, D.ltype('PHANTOM'));
    sch.zones.forEach(z => { const y = (z.from + Math.floor((z.n - 1) / 2) - 0.5) * hb; D.text(L.txt, bb + z.L * u - h, y - 0.5 * h, h, `ZONE ${z.i}: ${z.n} LAYERS, L = ${F(z.L * u)}`, 2); });
    if (o.call !== false) {
      const cx = Math.min(xd - span, x0 - 10 * h) - 2 * h, c = (y, x, yy, s) => lead(D, L, x, yy, cx, y, s, 2); let y = yTop + 4 * h; const st4 = 4.4 * h;
      c(y, xd - span * 0.6, sof + b.deckT / 2, ['DECK, ' + F(b.deckT)]); y -= st4; c(y, xd - span * 0.6, (yg + yd) / 2, [b.type === 'steel' ? 'STEEL GIRDER' : 'PRESTRESSED GIRDER', `${F(b.depth)} DEEP`]); y -= st4;
      c(Math.min(y, H + tf), xs + 3, H + tf / 2, [`CONCRETE FOOTING ${F(d.b * u)} x ${F(tf)}`]); y = Math.min(y, H + tf) - st4 * 0.7;
      c(y, xf - bb / 2, (Ha + H) / 2, ['SOLID BLOCK AND 2 IN FOAM BOARD', 'IN THE CLEAR SPACE']); y -= st4; c(y, bb / 2 + g.set * u * 0.8, Ha - 1.5 * hb, ['TOP 3 COURSES: FILL CORES WITH', '4 KSI CONCRETE, #4 BARS']); y -= st4;
      c(Math.min(y, Ha * 0.45), bb / 2, Ha * 0.4, [`FACING UNITS ${F(a.face.w)} x ${F(a.face.h)}`, `x ${F(a.face.L)}, ${g.N} COURSES`]);
      const rx = xw + 5 * h; lead(D, L, (xd + xw) / 2 + 2, H + tf + hd * 0.6, rx, yTop + 8 * h, [`CONCRETE END DIAPHRAGM ${F(d.w * u)} WIDE`]); lead(D, L, xb + 30, (H + yTop) / 2, rx, yTop + 5 * h, [`INTEGRATED APPROACH: ${sch.nA} WRAPPED LAYERS`, 'WITH A SECONDARY LAYER IN EACH']);
      lead(D, L, xb - 4, Ha - 1.5 * hb, cutX(Ha) + 5 * h, Ha - 4 * h, [`BEARING BED: ${sch.bed.length} EXTRA LAYERS, L = ${F(sch.bedL * u)}`, `AT ${F(hb / 2)} SPACING UNDER THE STRIP`]);
      lead(D, L, Bt - 10, ty + 6, Bt + 8 * h, ty - 4 * h, [`RSF, WRAPPED IN GEOTEXTILE, LAYERS AT 12 IN`]); lead(D, L, cutX(H * 0.45), H * 0.45, cutX(H * 0.45) + 8 * h, H * 0.42, [`CUT SLOPE ${a.cut}H : 1V`]);
    }
    if (o.title) title(D, L, (x0 + xEnd) / 2, ty - 14 * h, o.title, D.k);
  }

  /* the front elevation of one abutment (along the abutment) */
  function elevation(D, L, res, i, o) {
    const A = res.ab[i], R = A.R, a = R.a, g = R.g, P = res.P, d = P.dia, b = P.bridge, st = R.st, u = 12, h = D.h, W = g.La * u, hb = g.hb * u, bl = a.face.L, H = g.H * u, Ha = g.Ha * u;
    for (let c = 0; c <= g.N; c++) D.line(L.face, 0, c * hb, W, c * hb); D.line(L.face, 0, 0, 0, Ha); D.line(L.face, W, 0, W, Ha);
    if (g.N * W / bl < 3500) for (let c = 0; c < g.N; c++) for (let x = c % 2 ? bl / 2 : bl; x < W - 0.5; x += bl) D.line(L.face, x, c * hb, x, (c + 1) * hb);
    const xs = (a.ext || 0) * u, Ls = st.Ls * u; D.rect(L.con, xs, H, xs + Ls, H + d.tf); D.rect(L.con, xs, H + d.tf, xs + Ls, H + d.tf + st.hd * u); const yg = H + d.tf + d.pad, sof = yg + b.depth + b.haunch; D.rect(L.con, xs, sof, xs + Ls, sof + b.deckT);
    const D0 = A.D, gx = D0.u.xs.map(x => xs + x * u); gx.forEach((x, k) => { const w = b.bf / 2, t = b.tf, tw = b.tw / 2, y1 = yg + b.depth; D.pline(L.gird, [[x - w, yg], [x + w, yg], [x + w, yg + t], [x + tw, yg + t], [x + tw, y1 - t], [x + w, y1 - t], [x + w, y1], [x - w, y1], [x - w, y1 - t], [x - tw, y1 - t], [x - tw, yg + t], [x - w, yg + t]], true); D.text(L.txt, x, sof + b.deckT + 5.4 * h, h, 'G' + (k + 1), 1); });
    D.rect(L.rsf, -g.x * u, -g.D * u, W + g.x * u, 0, D.ltype('DASHED')); const gr = (a.Df - g.D) * u; D.line(L.cut, -g.x * u - 6 * h, gr, W + g.x * u + 6 * h, gr, D.ltype('DASHED')); D.text(L.txt, W + g.x * u + 4 * h, gr - (Math.abs(gr) < 2 * h ? 2.2 : 0.4) * h, h, 'LOWEST GRADE');
    D.chainH(L.dim, [xs].concat(gx, [xs + Ls]), sof + b.deckT + 2.5 * h, sof + b.deckT); D.dimH(L.dim, xs, xs + Ls, sof + b.deckT + 9 * h, sof + b.deckT); D.dimH(L.dim, 0, W, -g.D * u - 4 * h, 0);
    D.dimV(L.dim, 0, Ha, -g.x * u - 9 * h, 0); D.dimV(L.dim, Ha, H, -g.x * u - 9 * h, 0); D.dimV(L.dim, H, sof + b.deckT, -g.x * u - 9 * h, xs); D.dimV(L.dim, -g.D * u, 0, -g.x * u - 9 * h, -g.x * u);
    const xr = W + g.x * u + 3 * h; [[sof + b.deckT, g.H + R.Hrb, 'TOP OF DECK'], [H, g.H, 'BOTTOM OF FOOTING'], [Ha, g.Ha, 'TOP OF FACING'], [0, 0, 'BOTTOM OF FACING']].forEach(([y, e, t]) => { D.line(L.dim, W + h, y, xr, y, D.ltype('PHANTOM')); D.text(L.txt, xr + h, y - 0.4 * h, h, `${el2(a.elev + e)} ${t}`); });
    if (P.bridge.skew) D.text(L.txt, W / 2, sof + b.deckT + 12.5 * h, h, `DIMENSIONS ALONG THE ABUTMENT (SKEW ${Math.abs(P.bridge.skew)}%%d). ELEVATIONS DO NOT INCLUDE CROSS SLOPE OR GRADE.`, 1);
    else D.text(L.txt, W / 2, sof + b.deckT + 12.5 * h, h, 'ELEVATIONS DO NOT INCLUDE CROSS SLOPE OR GRADE.', 1);
    if (o && o.title) title(D, L, W / 2, -g.D * u - 9 * h, o.title, D.k);
  }

  /* the plan: x along the bridge, y across */
  function plan(D, L, res) {
    const P = res.P, b = P.bridge, d = P.dia, u = 12, h = D.h, th = b.skew * Math.PI / 180, tn = Math.tan(th), cs = Math.cos(th), W = b.width * u, sp = b.span * u, X = (x, y) => x - (y - W / 2) * tn;   // skew sign as the girder apps: + when the right end of the support line is ahead station
    const xg = [0, 1].map(i => res.ab[i].R.st.xg * u / cs), ln = (l, x, y0, y1, lt) => D.line(l, X(x, y0), y0, X(x, y1), y1, lt);
    [0, 1].forEach(i => {
      const A = res.ab[i], R = A.R, a = R.a, g = R.g, s = i ? -1 : 1, x0 = i ? sp : 0, q = v => x0 - s * v * u / cs;   // v: distance (ft, square to the face) from the CL of bearing toward the fill
      const v0 = -(R.st.xg), f = v0 - g.ab - g.bb - g.set, ex = (a.ext || 0) * cs * u;
      const box = (l, v1, v2, y0, y1, lt) => D.pline(l, [[X(q(v1), y0), y0], [X(q(v1), y1), y1], [X(q(v2), y1), y1], [X(q(v2), y0), y0]], true, lt);
      box(L.con, v0, v0 + d.b, 0, W); box(L.hid, v0 + d.off, v0 + d.off + d.w, 0, W, D.ltype('HIDDEN'));
      box(L.face, f, f + g.bb, -ex, W + ex); box(L.rsf, f - g.x, f + g.Bt, -ex - g.x * u, W + ex + g.x * u, D.ltype('DASHED'));
      [[-ex, a.wingR, -1], [W + ex, a.wingL, 1]].forEach(([y, wl, sg]) => { if (!(wl > 0)) return; const bx = X(q(f), y), dir = i ? 1 : -1; D.rect(L.face, bx, y, bx + dir * wl * u, y - sg * g.bb * u); D.dimH(L.dim, bx, bx + dir * wl * u, y + sg * 5 * h, y); });
      ln(L.cut, q(f + g.Bt + a.cut * (g.H + R.Hrb)), -ex, W + ex, D.ltype('DASHED')); D.text(L.txt, X(q(f + g.Bt + a.cut * (g.H + R.Hrb)), W / 2) - s * 1.2 * h, W / 2, h, 'TOP OF CUT', 1, 90 + b.skew);
      ln(L.cl, x0, -ex - 6 * h, W + ex + 6 * h, D.ltype('CENTER')); D.text(L.txt, X(x0, W + ex + 7 * h), W + ex + 11 * h, 1.2 * h, 'ABUTMENT ' + (i + 1), 1); D.text(L.txt, X(x0, W + ex + 7 * h), W + ex + 9 * h, h, 'CL BEARING', 1);
    });
    const yb = [b.ohR * u]; for (let k = 1; k < b.nG; k++) yb.push(yb[k - 1] + b.S * u); yb.forEach((y, k) => { D.line(L.gird, X(0, y), y, X(sp, y), y, D.ltype('CENTER')); D.text(L.txt, X(sp / 2, y), y + 0.5 * h, h, 'G' + (b.nG - k), 1); });
    [0, W].forEach(y => D.line(L.con, X(0, y), y, X(sp, y), y));
    const ym = -(res.ab[0].R.a.ext || 0) * cs * u - 12 * h; D.dimH(L.dim, X(0, 0), X(sp, 0), ym, 0, '<> CL TO CL OF BEARINGS'); D.chainV(L.dim, [0].concat(yb, [W]), X(sp * 0.5, 0) + sp * 0.12, null); D.dimV(L.dim, 0, W, X(sp * 0.5, 0) + sp * 0.12 + 5 * h, null);
    if (b.skew) D.text(L.txt, X(sp * 0.25, W * 0.5), W * 0.5 + 1.2 * h, 1.2 * h, `SKEW ${b.skew}%%d`, 1);
    title(D, L, sp / 2, ym - 6 * h, 'PLAN', D.k);
  }

  const dia = z => (window.GRSDiaphragm.DB[z] || 0.75);
  /* the section of the strip with its bars */
  function stripSection(D, L, res) {
    const P = res.P, d = P.dia, b = P.bridge, R = res.ab[0].R, u = 12, h = D.h, B = d.b * u, tf = d.tf, w = d.w * u, x0 = d.off * u, hd = R.st.hd * u, ct = 2;
    D.rect(L.con, 0, 0, B, tf); D.rect(L.con, x0, tf, x0 + w, tf + hd);
    const row = (n, z, xa, xb, y) => { const r = dia(z) / 2; for (let i = 0; i < n; i++) D.circle(L.bar, n > 1 ? xa + (xb - xa) * i / (n - 1) : (xa + xb) / 2, y, r); };
    const cb = d.cover + dia(d.trS), yb = cb + dia(d.botS) / 2, yf = tf - ct - dia(d.stS) - dia(d.ftS) / 2, yt = tf + hd - ct - dia(d.stS) - dia(d.topS) / 2;
    row(d.botN, d.botS, d.cover + 1, B - d.cover - 1, yb); row(d.ftN, d.ftS, ct + 1.5, B - ct - 1.5, yf); row(d.topN, d.topS, x0 + ct + 1.2, x0 + w - ct - 1.2, yt);
    D.line(L.bar, d.cover, d.cover + dia(d.trS) / 2, B - d.cover, d.cover + dia(d.trS) / 2); D.pline(L.bar, [[x0 + ct, d.cover + 1], [x0 + ct, tf + hd - ct], [x0 + w - ct, tf + hd - ct], [x0 + w - ct, d.cover + 1]], false);
    if (d.stLegs > 2) for (let i = 1; i < d.stLegs - 1; i++) { const x = x0 + ct + (w - 2 * ct) * i / (d.stLegs - 1); D.line(L.bar, x, d.cover + 1, x, tf + hd - ct); }
    for (let y = tf + d.sfSp / 2; y < tf + hd - 5; y += d.sfSp) [x0 + ct + 1, x0 + w - ct - 1].forEach(x => D.circle(L.bar, x, y, dia(d.sfS) / 2));
    const yg = tf + d.pad; D.pline(L.gird, [[x0 - 24, yg], [x0 + w - 3, yg], [x0 + w - 3, yg + b.depth], [x0 - 24, yg + b.depth]], false, D.ltype('HIDDEN'));
    D.dimH(L.dim, 0, B, -3 * h, 0); if (d.off > 0) D.dimH(L.dim, 0, x0, tf + hd + 3 * h, tf); D.dimH(L.dim, x0, x0 + w, tf + hd + 3 * h, tf + hd); D.dimV(L.dim, 0, tf, B + 4 * h, B); D.dimV(L.dim, tf, tf + hd, B + 4 * h, x0 + w);
    const rx = B + 9 * h, c = (y, x, yy, s) => lead(D, L, x, yy, rx, y, s); let y = tf + hd;
    c(y, x0 + w - ct - 1.2, yt, `${d.topN} - #${d.topS} TOP`); c(y - 4 * h, x0 + w - ct, tf + hd * 0.75, `#${d.stS} STIRRUPS, ${d.stLegs} LEGS, AT ${F(d.stSp)}`); c(y - 8 * h, x0 + w - ct - 1, tf + d.sfSp * 1.5, `#${d.sfS} AT ${F(d.sfSp)} EACH FACE`);
    c(tf - 0.5 * h, B - ct - 1.5, yf, `${d.ftN} - #${d.ftS} FOOTING TOP`); c(tf * 0.35, B - d.cover - 1, yb, `${d.botN} - #${d.botS} FOOTING BOTTOM`); c(-2.5 * h, B - d.cover, d.cover, `#${d.trS} AT ${F(d.trSp)} TRANSVERSE`);
    D.text(L.txt, x0 - 26, yg + b.depth / 2, h, 'GIRDER', 2); lead(D, L, x0 + 3, tf, x0 - 14 * h, tf + 5 * h, ['JOINT ROUGHENED', 'TO 1/4 IN'], 2);
    D.text(L.txt, B / 2, -6 * h, h, `COVER: ${F(d.cover)} BOTTOM, 2" ELSEWHERE. f'c = ${d.fc} KSI, fy = ${d.fy} KSI.`, 1);
    title(D, L, B / 2, -10 * h, 'END DIAPHRAGM SECTION', D.k);
  }

  /* a table: cols [{ t, w (text heights), j }], rows of strings; (x, y) its top left */
  function table(D, L, x, y, cap, cols, rows) {
    const h = D.h, rh = 2.1 * h, W = cols.reduce((s, c) => s + c.w * h, 0); D.text(L.txt, x, y + 0.8 * h, 1.2 * h, cap); const n = rows.length + 1; for (let i = 0; i <= n; i++) D.line(L.dim, x, y - i * rh, x + W, y - i * rh);
    let cx = x; cols.forEach((c, k) => { D.line(L.dim, cx, y, cx, y - n * rh); const at = c.j === 2 ? cx + (c.w - 0.6) * h : cx + 0.6 * h; D.text(L.txt, cx + 0.6 * h, y - 1.45 * h, h, c.t); rows.forEach((r, i) => D.text(L.txt, at, y - (i + 1) * rh - 1.45 * h, h, String(r[k]), c.j === 2 ? 2 : 0)); cx += c.w * h; }); D.line(L.dim, cx, y, cx, y - n * rh);
    return y - n * rh;
  }
  function schedule(D, L, res, i, x, y) {
    const A = res.ab[i], a = A.R.a, re = a.reinf, h = D.h, s = A.sch;
    let y1 = table(D, L, x, y, 'REINFORCEMENT SCHEDULE', [{ t: 'ZONE', w: 18 }, { t: 'COURSES', w: 11 }, { t: 'LAYERS', w: 9, j: 2 }, { t: 'SPACING', w: 11, j: 2 }, { t: 'LENGTH', w: 12, j: 2 }],
      s.zones.map(z => [z.i, `${z.from} - ${z.to}`, z.n, F(a.face.h), F(z.L * 12)]).concat([['BEARING BED', `${A.R.g.N - s.bed.length + 1} - ${A.R.g.N}`, s.bed.length, 'BETWEEN', F(s.bedL * 12)], ['BEAM SEAT', 'WRAPPED', s.seat, F(s.seatH * 12), F(s.bedL * 12)], ['APPROACH', 'WRAPPED', s.nA, F(s.hA * 12), 'TO THE CUT']]));
    y1 -= 2 * h; [`LENGTHS ARE FROM THE BACK OF THE FACING. EACH PRIMARY LAYER ALSO COVERS THE FACING UNIT.`, `GEOSYNTHETIC: Tf >= ${re.Tf} LB/FT, ${re.T2} LB/FT AT 2% STRAIN, ACROSS THE WALL.`, 'TOP TWO APPROACH LAYERS RUN 3 FT PAST THE CUT SLOPE.'].forEach((t, k) => D.text(L.txt, x, y1 - k * 1.7 * h, h, t)); return y1 - 5 * h;
  }
  function quantities(D, L, res, i, x, y) {
    return table(D, L, x, y, `QUANTITIES, ABUTMENT ${i + 1}${i === 0 && res.P.same ? ' (ABUTMENT 2 THE SAME)' : ''}`, [{ t: 'ITEM', w: 46 }, { t: 'NET', w: 10, j: 2 }, { t: 'NET + 10%', w: 11, j: 2 }, { t: 'UNIT', w: 7 }], res.ab[i].qty.map(q => { const v = q.val, f = n => Math.ceil(n - 1e-9).toLocaleString('en-US'); return [q.item.toUpperCase(), f(v), f(v * 1.1), q.unit.replace('²', '2').replace('³', '3').toUpperCase()]; }));
  }
  function noteList(res) {
    const P = res.P, a = P.abut[0], so = a.soil, d = P.dia, o = [
      'DESIGN: FHWA-HRT-17-080 (JUNE 2018) AND AASHTO LRFD BRIDGE DESIGN SPECIFICATIONS, 10TH ED. (2024). LIVE LOAD HL-93.',
      'THESE SHEETS ARE A DESIGN LAYOUT FOR DRAFTING, NOT CONTRACT DRAWINGS.',
      `REINFORCED FILL: WELL-GRADED OR OPEN-GRADED STRUCTURAL FILL, MEASURED FRICTION ANGLE >= ${so.phir} DEG (38 MINIMUM), LARGEST SIZE ${so.dmax} IN.`,
      'FINES: WELL-GRADED <= 12% PASSING NO. 200; OPEN-GRADED <= 5% PASSING NO. 50.',
      `REINFORCEMENT: GEOSYNTHETIC WITH ULTIMATE STRENGTH >= ${a.reinf.Tf} LB/FT AND >= ${a.reinf.T2} LB/FT AT 2% STRAIN (MINIMUM AVERAGE ROLL VALUES).`,
      'EVERY PRIMARY LAYER COVERS THE FACING UNITS AND IS HELD BY FRICTION. COMPACT TO THE BACK OF THE FACING IN LIFTS NO THICKER THAN ONE COURSE.',
      'FILL THE CORES OF THE TOP THREE COURSES WITH 4 KSI CONCRETE AND #4 BARS.',
      `END DIAPHRAGM AND FOOTING: f'c = ${d.fc} KSI, fy = ${d.fy} KSI. ROUGHEN THE JOINT BETWEEN THEM TO 1/4 IN.`,
      'STAGES: 1 FOOTING ON THE BEAM SEAT; 2 GIRDERS; 3 DECK AND END DIAPHRAGM; 4 INTEGRATED APPROACH; 5 PAVEMENT.',
      `BEFORE THE BEAMS ARE SET: CONSTRUCTION SURCHARGE BEHIND THE ABUTMENTS <= ${Math.round(Math.min(...res.ab.map(A => A.G.q)) * 1000)} PSF.${P.stage.crane && P.stage.Pc > 0 ? ` CRANE: OUTRIGGER LOAD <= ${P.stage.Pc} KIP ON A PAD OF AT LEAST ${P.stage.pb} X ${P.stage.pl} FT, ${P.stage.xc} FT OR MORE BEHIND THE FACING AT THE PLACE CHECKED.` : ' NO CRANE HAS BEEN CHECKED ON OR CLOSE BEHIND THEM.'}`,
      'PLACE THE FILL OF THE TWO INTEGRATED APPROACHES EVENLY.',
      'KEEP UTILITIES OUT OF THE REINFORCED FILL. DRAIN SURFACE WATER AWAY FROM THE FACING AND THE APPROACH.',
      'VERIFY FOUNDATION SOIL, GLOBAL STABILITY AND (AT WATER) SCOUR BEFORE CONSTRUCTION.'];
    if (P.site.cross === 'rail') o.push('RAILROAD BELOW: CLEARANCES, CRASH PROTECTION, SUPPORT OF EXCAVATION AND WORK NEAR THE TRACK AS THE RAILROAD DIRECTS.');
    if (P.owner === 'ridot') o.push(`RIDOT: WET-CAST FACING UNITS, 75-YEAR SERVICE LIFE, ${/^(rail|water|other)$/.test(P.site.cross) ? '' : 'MASH BARRIER IN FRONT OF THE ABUTMENTS, '}MAINTENANCE PLAN (BDM 2026 SEC. 11.6).`);
    return o;
  }
  function notes(D, L, res, x, y, wch) {
    const h = D.h; D.text(L.txt, x, y, 1.4 * h, 'GENERAL NOTES'); let yy = y - 2.6 * h;
    noteList(res).forEach((t, i) => { const ws = t.split(' '); let ln = `${i + 1}. `, first = true; const out = []; ws.forEach(w => { if ((ln + w).length > wch) { out.push(ln); ln = '    ' + w + ' '; first = false; } else ln += w + ' '; }); out.push(ln); out.forEach(s => { D.text(L.txt, x, yy, h, s); yy -= 1.7 * h; }); yy -= 0.4 * h; });
    return yy;
  }

  /* the sheets */
  function build(res, o) {
    o = o || {}; const [pw, ph] = PAPER[o.paper] || PAPER.D, big = pw > 20, tbH = big ? 1.6 : 1.1, P = res.P, two = !P.same || P.abut[0].elev !== P.abut[1].elev, D = newD(), sheets = [], th = big ? 0.125 : 0.09, gap = 2;
    const L0 = layers(D); let ox = 0;
    const defs = [
      { id: 'plan', title: 'Plan and general notes', draw: (D, L) => { plan(D, L, res); const b = D.bbox(D.i0 || 0); notes(D, L, res, b[0], b[1] - 5 * D.h, big ? 150 : 110); }, links: [['in', 'bridge', 'Bridge'], ['in', 'abut', 'Abutments']] },
      { id: 'sec1', title: `Section, Abutment 1${two ? '' : ' and 2'}`, draw: (D, L) => { section(D, L, res, 0, { title: `SECTION, ABUTMENT ${two ? '1' : '1 AND 2'}` }); }, links: [['in', 'abut', 'Abutments'], ['out', 'layout', 'Layout']] },
      { id: 'el1', title: `Front elevation, Abutment 1${two ? '' : ' and 2'}`, draw: (D, L) => elevation(D, L, res, 0, { title: `FRONT ELEVATION, ABUTMENT ${two ? '1' : '1 AND 2'}` }), links: [['in', 'abut', 'Abutments']] },
      { id: 'dia', title: 'End diaphragm, reinforcement schedule and quantities', draw: (D, L) => { stripSection(D, L, res); const b = D.bbox(D.i0 || 0); tables(D, L, res, 0, b[2] + 8 * D.h, b[3]); }, links: [['in', 'dia', 'End diaphragm'], ['out', 'dia', 'End diaphragm design'], ['out', 'layout', 'Layout and quantities']] }];
    const tables = (D, L, res, i, x, y) => quantities(D, L, res, i, x, schedule(D, L, res, i, x, y) - 3 * D.h);
    if (two) defs.splice(4, 0, { id: 'sec2', title: 'Section, Abutment 2', draw: (D, L) => section(D, L, res, 1, { title: 'SECTION, ABUTMENT 2' }), links: [['in', 'abut', 'Abutments']] }, { id: 'sch2', title: 'Reinforcement schedule and quantities, Abutment 2', draw: (D, L) => tables(D, L, res, 1, 0, 0), links: [['out', 'layout', 'Layout and quantities']] }, { id: 'el2', title: 'Front elevation, Abutment 2', draw: (D, L) => elevation(D, L, res, 1, { title: 'FRONT ELEVATION, ABUTMENT 2' }), links: [['in', 'abut', 'Abutments']] });
    const tb = P.title;
    defs.forEach((s, n) => {
      let k = SC[SC.length - 1]; const aw = pw - 1.5, ah = ph - tbH - 1.2;
      const size = kk => { const T = newD(); T.k = kk; T.h = th * kk; s.draw(T, layers(T)); return T.bbox(0); };
      for (const kk of SC) { const b = size(kk); if (b[2] - b[0] <= aw * kk && b[3] - b[1] <= ah * kk) { k = kk; break; } }
      D.k = k; D.h = th * k; const W = pw * k, H = ph * k, i0 = D.mark(); D.i0 = i0; s.draw(D, L0); const b = D.bbox(i0); D.move(i0, ox + W / 2 - (b[0] + b[2]) / 2, (tbH + 0.35 + (ph - tbH - 0.35) / 2) * k - (b[1] + b[3]) / 2);
      /* border and title block */
      const l = L0.sheet, e = 0.25 * k, y1 = (0.25 + tbH) * k; S().sheetBorder(D, l, ox, W, H, k); D.line(l, ox + e, y1, ox + W - e, y1); const c = [0.32, 0.68, 0.86].map(f => ox + e + f * (W - 2 * e)); c.forEach(x => D.line(l, x, e, x, y1)); const hh = 0.1 * k * (big ? 1.2 : 0.85), T = (x, r, s, z) => D.text(L0.txt, x + 0.1 * k, y1 - r * (tbH / 4.4) * k, (z || 1) * hh, s);
      T(ox + e, 1, tb.name || 'GRS-IBS ABUTMENTS', 1.4); T(ox + e, 2, [tb.location, tb.client].filter(Boolean).join(', ')); T(ox + e, 3, tb.number ? 'PROJECT NO. ' + tb.number : ''); T(c[0], 1, s.title.toUpperCase(), 1.4); T(c[0], 2, 'DESIGN LAYOUT FOR DRAFTING. NOT FOR CONSTRUCTION.'); T(c[0], 3, res.status === 'pass' ? '' : res.status === 'fail' ? 'DESIGN CHECKS NOT ALL MET. SEE THE CALCULATIONS.' : 'GLOBAL STABILITY NOT ENTERED. SEE THE CALCULATIONS.');
      T(c[1], 1, 'DESIGNED: ' + (tb.by || '')); T(c[1], 2, 'CHECKED: ' + (tb.checker || '')); T(c[1], 3, 'DATE: ' + (tb.date || '')); T(c[2], 1, `SHEET GRS-${n + 1} OF ${defs.length}`, 1.3); T(c[2], 2, /^(sch)/.test(s.id) ? 'SCALE: NONE' : 'SCALE: ' + scName(k)); T(c[2], 3, 'REV. ' + (tb.rev || ''));
      sheets.push({ id: s.id, n: n + 1, title: s.title, links: s.links, i0, i1: D.mark(), ox, W, H, k, scale: /^(sch)/.test(s.id) ? 'none' : scName(k) }); ox += W + gap * k * 6;
    });
    return { D, sheets };
  }
  /* figures for the screens and the Report */
  function figure(draw, k, th, title) { const D = newD(), L = layers(D); D.k = k; D.h = th; draw(D, L); return S().toSVG(D, { cls: 'grFig', title }); }
  const figSection = (res, i, call) => { const g = res.ab[i].R.g, s = Math.max(g.H + res.ab[i].R.Hrb + g.D, 0.75 * (g.Bt + g.x + res.ab[i].R.a.cut * g.H)) * 12 / 46; return figure((D, L) => section(D, L, res, i, { call }), 24, s * 0.62, `Section, Abutment ${i + 1}`); };
  const figElevation = (res, i) => figure((D, L) => elevation(D, L, res, i), 48, Math.max(3.4, res.ab[i].R.g.La * 12 / 110), `Front elevation, Abutment ${i + 1}`);
  const figPlan = res => figure((D, L) => plan(D, L, res), 96, Math.max(6, res.P.bridge.span * 12 / 110), 'Plan');
  const figStrip = res => figure((D, L) => stripSection(D, L, res), 16, 1.6, 'End diaphragm section');
  window.GRSDrawings = { build, figSection, figElevation, figPlan, figStrip, noteList, PAPER, scName };
})();
