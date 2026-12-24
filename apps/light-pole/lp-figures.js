/* Light Pole and Sign Post: the on-screen and report figures (LP8, 2026-12-24). window.LpFig: pure functions, plain data in, SVG text out.
   No calculation: every length, bar, force and curve is passed in by "Light Pole and Sign Post.html" from the inputs and its results
   (the curves are the functions w(z), V(z), M(z) of lppShaftBelow / bromsBelow). Lengths in ft unless named _in; forces in lb.
     LpFig.shaft(d)      drilled shaft elevation, one scale both ways: cage, ties at their spacing, rods, plate, dimensions
     LpFig.diagrams(d)   soil load, shear and moment against depth, on the same depth scale as LpFig.shaft
     LpFig.section(d)    shaft cross-section at a true scale (bar, tie, cover)
     LpFig.elevation(d)  pole or sign front elevation to scale
     LpFig.plan(d)       plan: shaft, plate, arms, cables with their pull, governing wind
     LpFig.tieDepths(d)  depths of the ties below the top of the shaft (in), used by every view */
(function (root) {
  'use strict';
  const C = { ink: '#1F2937', soft: '#64748B', line: '#94A3B8', grid: '#E2E8F0', steel: '#1C4E80', fill: '#DCE6F1', conc: '#E9ECF0', concL: '#475569', bar: '#B8431F', tie: '#2F6F8F', soil: '#F7F2E8', soilL: '#A38B5F', wind: '#B91C1C', pull: '#2F6F8F', dim: '#475569', lum: '#F4C95D' };
  const FF = "'Segoe UI',Roboto,Arial,sans-serif", RAD = Math.PI / 180;
  const f1 = v => (Math.round(v * 10) / 10).toString();
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v, d) => (Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  // "V_{u}" → a true subscript
  const rich = (s, z) => esc(s).split(/_\{([^}]+)\}/).map((a, i) => i % 2 ? `<tspan dy="${f1(z * 0.25)}" font-size="${f1(z * 0.74)}">${a}</tspan>` : i && a ? `<tspan dy="${f1(-z * 0.25)}">${a}</tspan>` : a).join('');
  let BZ = 11;   // default text size of the figure being drawn
  const T = (x, y, s, o) => { o = o || {}; const z = o.z || BZ; return `<text x="${f1(x)}" y="${f1(y)}" font-family="${FF}" font-size="${z}" fill="${o.c || C.ink}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.b ? ' font-weight="600"' : ''}${o.r ? ` transform="rotate(${o.r} ${f1(x)} ${f1(y)})"` : ''}${o.h ? ' stroke="#fff" stroke-width="3" stroke-linejoin="round" paint-order="stroke"' : ''}>${rich(s, z)}</text>`; };
  const Ln = (x1, y1, x2, y2, c, w, dash) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c || C.line}" stroke-width="${w || 1}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const Rc = (x, y, w, h, f, s, sw, rx) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" fill="${f || 'none'}"${s ? ` stroke="${s}" stroke-width="${sw || 1}"` : ''}${rx ? ` rx="${rx}"` : ''}/>`;
  const Ci = (x, y, r, f, s, sw, dash) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${f || 'none'}"${s ? ` stroke="${s}" stroke-width="${sw || 1}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const Hd = (x, y, ang, c, z) => { const a = ang * RAD, L = z || 7, w = L * 0.36, bx = x - L * Math.cos(a), by = y - L * Math.sin(a); return `<polygon points="${f1(x)},${f1(y)} ${f1(bx - w * Math.sin(a))},${f1(by + w * Math.cos(a))} ${f1(bx + w * Math.sin(a))},${f1(by - w * Math.cos(a))}" fill="${c}"/>`; };
  const Ar = (x1, y1, x2, y2, c, w, z) => { const a = Math.atan2(y2 - y1, x2 - x1), L = z || 7; return Ln(x1, y1, x2 - 0.7 * L * Math.cos(a), y2 - 0.7 * L * Math.sin(a), c, w || 1.6) + Hd(x2, y2, a / RAD, c, L); };
  // dimensions: arrowheads inside when there is room, extension lines from the object
  const DV = (x, y1, y2, s, xe, o) => { o = o || {}; const c = o.c || C.dim, big = Math.abs(y2 - y1) > 18, ym = (y1 + y2) / 2, sg = Math.sign(x - xe) || -1;
    let g = Ln(xe + sg * 3, y1, x + sg * 3, y1, c, 0.6) + Ln(xe + sg * 3, y2, x + sg * 3, y2, c, 0.6) + Ln(x, y1, x, y2, c, 0.8);
    g += big ? Hd(x, Math.min(y1, y2), -90, c, 6) + Hd(x, Math.max(y1, y2), 90, c, 6) : '';
    return g + (Math.abs(y2 - y1) > 0.58 * BZ * String(s).length ? T(x - 4, ym, s, { a: 'middle', r: -90, c: C.ink }) : T(x + (x < 80 ? 6 : sg * 5), ym + 4, s, { a: sg < 0 && x >= 80 ? 'end' : 'start', c: C.ink, h: 1 })); };
  const DH = (y, x1, x2, s, ye) => { const sg = Math.sign(y - ye) || 1, big = Math.abs(x2 - x1) > 18; let g = Ln(x1, ye + sg * 3, x1, y + sg * 3, C.dim, 0.6) + Ln(x2, ye + sg * 3, x2, y + sg * 3, C.dim, 0.6) + Ln(x1, y, x2, y, C.dim, 0.8);
    g += big ? Hd(Math.min(x1, x2), y, 180, C.dim, 6) + Hd(Math.max(x1, x2), y, 0, C.dim, 6) : '';
    return g + T((x1 + x2) / 2, sg > 0 ? y + 13 : y - 5, s, { a: 'middle' }); };
  const grade = (x0, x1, y) => { let g = Ln(x0, y, x1, y, C.soilL, 1.4); for (let x = x0 + 8; x < x1; x += 12) g += Ln(x, y, x - 6, y + 6, C.soilL, 0.8); return g; };
  const wrap = (W, H, g, lab, cls) => { BZ = 11; return `<svg viewBox="0 0 ${W} ${f1(H)}" role="img" aria-label="${esc(lab)}"${cls ? ` class="${cls}"` : ''}>${g}</svg>`; };
  // callouts on one side: at least 14 px apart, a leader to the part. L: {y (wanted), tx, ty (the part), s: [lines], c}
  const calls = (L, x, side, ymin, ymax) => { L.sort((a, b) => a.y - b.y); let last = -1e9; L.forEach(l => { l.ly = Math.max(l.y, last + 6, ymin || 0); last = l.ly + 13 * l.s.length; });
    let over = last - (ymax || 1e9); if (over > 0) for (let i = L.length - 1; i >= 0 && over > 0; i--) { const lim = i ? L[i - 1].ly + 13 * L[i - 1].s.length + 6 : (ymin || 0); L[i].ly = Math.max(lim, L[i].ly - over); if (i && L[i].ly > lim) break; }
    return L.map(l => Ln(x - side * 4, l.ly + 1, l.tx, l.ty, l.c || C.line, 0.7) + Ci(l.tx, l.ty, 1.6, l.c || C.line) + l.s.map((s, i) => T(x, l.ly + 5 + 13 * i, s, { a: side < 0 ? 'end' : 'start', b: !i && l.b, c: i ? C.soft : C.ink })).join('')).join(''); };

  /* ties below the top of the shaft (in): nTop5 ties within the top 5 in (ACI 318-19 §10.7.6.1.5: around the anchor rods), then s_top to the end of
     the top zone, then s to the bottom cover. First tie 2 in down, or the cover when it is less. */
  function tieDepths(o) {
    const n = Math.max(1, o.nTop5 || 1), z0 = Math.min(2, o.cover || 2), out = [], end = o.len - (o.cover || 3), st = n > 1 ? (5 - z0) / (n - 1) : 0;
    for (let i = 0; i < n; i++) out.push(z0 + i * st);
    let z = out[n - 1]; for (let i = 0; i < 2000; i++) { z += z + 1e-9 < o.zoneH ? o.sTop : o.s; if (z > end + 1e-6) break; out.push(z); }
    return out;
  }
  /* one scale for LpFig.shaft and LpFig.diagrams */
  function scale(o) { const top = 62, bot = 46, H = o.H || 470, f = Math.min((H - top - bot) / (o.d + (o.p || 0)), 176 / o.b); return { f, top, gr: top + (o.p || 0) * f, bot: top + ((o.p || 0) + o.d) * f, H: top + ((o.p || 0) + o.d) * f + bot }; }

  /* o: {b,d,p, square, barX_in:[...], barD_in, barTxt, tieD_in, ties_in:[...], tieTxt:[...], zoneH_in, cover_in, rodX_in:[...], rodD_in, hef_in, rodTxt,
        plateW_in, plateT_in, poleW_in, dTxt, wt (depth to the water table, ft) } */
  function shaft(o) {
    const W = 400, S = scale(o), f = S.f, i = f / 12, cx = 158, hb = o.b * f / 2; let g = '';
    g += Rc(18, S.gr, W - 150 - 18, S.bot - S.gr + 14, C.soil);
    g += Rc(cx - hb, S.top, 2 * hb, S.bot - S.top, C.conc, C.concL, 1.3);
    const xt = Math.max(...o.barX_in.map(Math.abs)) + o.barD_in / 2 + o.tieD_in / 2;
    o.ties_in.forEach(z => { g += Ln(cx - xt * i, S.top + z * i, cx + xt * i, S.top + z * i, C.tie, Math.max(0.8, o.tieD_in * i)); });
    const zt = Math.min(2, o.cover_in), zb = S.bot - 3 * i;
    [...new Set(o.barX_in.map(x => Math.round(x * 20) / 20))].forEach(x => { const e = Math.abs(Math.abs(x) - Math.max(...o.barX_in.map(Math.abs))) < 0.1; g += `<g opacity="${e ? 1 : 0.45}">` + Ln(cx + x * i, S.top + zt * i, cx + x * i, zb, C.bar, Math.max(1.3, o.barD_in * i)) + '</g>'; });
    // base plate on leveling nuts (double-nut base; the gap is drawn nominal), rods with an embedded nut
    const gap = 1.4 * o.rodD_in * i, pT = Math.max(2.5, o.plateT_in * i), yp = S.top - gap - pT, rw = Math.max(1.4, o.rodD_in * i), nW = Math.max(4, 1.6 * o.rodD_in * i), nH = Math.max(2, 0.8 * o.rodD_in * i);
    const pw = Math.max(5, o.poleW_in * i); g += Rc(cx - pw / 2, 20, pw, yp - 20, C.fill, C.steel, 1) + `<path d="M${f1(cx - pw / 2 - 5)} 23 l${f1(pw / 2 + 3)} -4 l4 6 l${f1(pw / 2 + 3)} -4" fill="none" stroke="${C.steel}" stroke-width="1"/>`;
    [...new Set(o.rodX_in.map(x => Math.round(x * 10) / 10))].forEach(x => { const X = cx + x * i, ye = S.top + o.hef_in * i; g += Ln(X, yp - 1.6 * nH, X, ye, C.ink, rw) + Rc(X - nW / 2, ye - nH, nW, nH, C.ink) + Rc(X - nW / 2, yp - nH, nW, nH, C.ink) + Rc(X - nW / 2, yp + pT, nW, Math.min(gap, nH), C.ink); });
    g += Rc(cx - o.plateW_in * i / 2, yp, o.plateW_in * i, pT, '#7C8CA0', C.ink, 0.8);
    g += grade(18, cx - hb, S.gr) + grade(cx + hb, W - 150, S.gr);
    if (o.wt != null && o.wt < o.d) { const y = S.gr + o.wt * f; g += Ln(20, y, cx - hb, y, C.wind === C.pull ? C.pull : '#2563EB', 1, '6 3') + T(22, y - 3, 'water table', { z: 10, c: '#2563EB' }); }
    g += DV(44, S.gr, S.bot, o.dTxt || 'd = ' + num(o.d, 2) + ' ft', cx - hb);
    if (o.p > 0) g += DV(44, S.top, S.gr, 'p = ' + num(o.p, 2) + ' ft', cx - hb);
    const zE = S.top + Math.min(o.zoneH_in, (o.d + (o.p || 0)) * 12) * i;
    if (cx - hb > 78) g += Ln(cx - hb - 10, S.top, cx - hb - 10, zE, C.tie, 1.2) + Ln(cx - hb - 14, S.top, cx - hb - 6, S.top, C.tie, 1.2) + Ln(cx - hb - 14, zE, cx - hb - 6, zE, C.tie, 1.2);
    g += DH(S.bot + 18, cx - hb, cx + hb, 'b = ' + num(o.b, 2) + ' ft' + (o.square ? ' square' : ' diameter'), S.bot);
    const xr = W - 132, tb = o.ties_in.filter(z => z > o.zoneH_in), L = [
      { y: yp - 14, tx: cx + o.plateW_in * i / 2, ty: yp + pT / 2, s: ['Base plate', num(o.plateT_in, 2) + ' in, leveling nuts'] },
      { y: S.top + o.hef_in * i * 0.55, tx: cx + Math.max(...o.rodX_in) * i, ty: S.top + o.hef_in * i * 0.7, s: o.rodTxt, c: C.ink },
      { y: S.top + 4, tx: cx + xt * i, ty: S.top + o.ties_in[Math.min(1, o.ties_in.length - 1)] * i, s: [o.tieTxt[0]], c: C.tie },
      { y: (S.top + zE) / 2 + 24, tx: cx + xt * i, ty: S.top + (o.ties_in.filter(z => z > 5.1 && z <= o.zoneH_in).slice(-2)[0] || o.ties_in[0]) * i, s: o.tieTxt.slice(1, 3), c: C.tie },
      tb.length ? { y: S.top + tb[Math.floor(tb.length / 2)] * i, tx: cx + xt * i, ty: S.top + tb[Math.floor(tb.length / 2)] * i, s: [o.tieTxt[3]], c: C.tie } : null,
      { y: S.bot - 26, tx: cx + Math.max(...o.barX_in) * i, ty: S.bot - 14, s: o.barTxt, c: C.bar }].filter(Boolean);
    g += calls(L, xr, 1, 14, S.H - 6);
    return wrap(W, S.H, g, 'Drilled shaft elevation to scale: b = ' + num(o.b, 2) + ' ft, d = ' + num(o.d, 2) + ' ft');
  }

  /* o: {b,d,p, w:{bl}, v:{bl}, m:{bl}, foot:[3 strings], sym:['u'...]} ; bl: {w(z) lb/ft, V(z) lb, Mz(z) lb·ft, zM, z0} */
  function diagrams(o) {
    const S = scale(o), x0 = 46, pw = 136, gap = 14, W = x0 + 3 * pw + 2 * gap + 6, n = 240, d = o.d; let g = '';
    const Y = z => S.gr + z * S.f, step = d > 24 ? 5 : d > 10 ? 2 : 1;
    g += T(12, (S.gr + S.bot) / 2, 'Depth below grade (ft)', { a: 'middle', r: -90, c: C.soft });
    for (let z = 0; z <= d + 1e-9; z += step) { if (d - z > 0.45 * step || z === 0) g += T(x0 - 7, Y(z) + 4, num(z, 0), { a: 'end', z: 10, c: C.soft }); g += Ln(x0, Y(z), W - 6, Y(z), C.grid, 0.8); }
    g += T(x0 - 7, S.bot + 4, num(d, 2), { a: 'end', z: 10, c: C.ink });
    const P = [['Soil load', 'w (kip/ft)', z => o.w.bl.w(z) / 1000, 2, o.w.bl.d], ['Shear', 'V (kip)', z => o.v.bl.V(z) / 1000, 2, o.v.bl.d], ['Moment', 'M (kip·ft)', z => o.m.bl.Mz(z) / 1000, 1, o.m.bl.d]];
    P.forEach((p, k) => {
      const X0 = x0 + k * (pw + gap), pts = [], dk = Math.min(d, p[4] || d), yk = Y(dk); let lo = 0, hi = 0, iM = 0;
      const q = [o.w, o.v, o.m][k].bl, zs = Array.from({ length: n + 1 }, (_, i) => dk * i / n).concat([q.zM, q.z0, q.z0 + 1e-6, 2 * q.z0 - q.d, 2 * q.z0 - q.d + 1e-6].filter(z => z > 0 && z < dk)).sort((a, b) => a - b);   // + the points of largest shear and moment and the steps of the Broms diagram
      zs.forEach((z, i) => { const v = p[2](z); pts.push([z, v]); lo = Math.min(lo, v); hi = Math.max(hi, v); if (Math.abs(v) > Math.abs(pts[iM][1])) iM = i; });
      const pad = 8, span = (hi - lo) || 1, sx = (pw - 2 * pad) / span, X = v => X0 + pad + (v - lo) * sx;
      g += T(X0 + pw / 2, 16, p[0], { a: 'middle', b: 1 }) + T(X0 + pw / 2, 30, p[1], { a: 'middle', c: C.soft, z: 10 });
      if (o.sub && o.sub[k]) g += T(X0 + pw / 2, 43, o.sub[k], { a: 'middle', c: C.soft, z: 9.5 });
      g += Rc(X0, S.gr, pw, S.bot - S.gr, 'none', C.grid, 1) + Ln(X(0), S.gr, X(0), S.bot, C.line, 1.1);
      const path = pts.map((q, i) => (i ? 'L' : 'M') + f1(X(q[1])) + ' ' + f1(Y(q[0]))).join('');
      g += `<path d="M${f1(X(0))} ${f1(S.gr)}${path.replace('M', 'L')}L${f1(X(0))} ${f1(yk)}Z" fill="${C.fill}" fill-opacity="0.85"/><path d="${path}${Math.abs(pts[pts.length - 1][1]) > 0.02 * Math.abs(pts[iM][1]) && k ? `L${f1(X(0))} ${f1(yk)}` : ''}" fill="none" stroke="${C.steel}" stroke-width="2" stroke-linejoin="round"/>`;
      const mark = (z, v, up) => { const x = X(v), y = Y(z), r = x < X0 + pw * 0.5; return Ci(x, y, 3.4, C.steel, '#fff', 1.4) + T(r ? Math.max(x + 6, X0 + 3) : Math.min(x - 6, X0 + pw - 3), y + (up ? -6 : 14), num(v, p[3]), { a: r ? 'start' : 'end', b: 1, h: 1 }); };
      const top = pts[0][1], near = pts[iM][0] < 0.12 * d;
      g += mark(pts[iM][0], pts[iM][1], !near && pts[iM][0] > 0.75 * d);
      if (k === 0) { const s = Math.sign(pts[iM][1]) || 1; let j = 0; pts.forEach((q, i) => { if (q[1] * s < pts[j][1] * s) j = i; }); if (Math.abs(pts[j][1]) > 0.08 * Math.abs(pts[iM][1])) g += mark(pts[j][0], pts[j][1], pts[j][0] > 0.75 * d); }
      if (k === 1 && Math.abs(top) > 1e-9 && pts[iM][0] > 0.12 * d) g += mark(0, top, false);
      if (o.foot && o.foot[k]) g += T(X0 + pw / 2, S.bot + 18, o.foot[k], { a: 'middle', z: 10 });
    });
    const zp = o.v.bl.z0; if (zp > 0 && zp < d * 0.995) { const y = Y(zp); g += Ln(x0, y, W - 6, y, C.bar, 1, '5 4') + T(W - 8, y - 4, 'pivot, ' + num(zp, 2) + ' ft', { a: 'end', z: 10, c: C.bar, h: 1 }); }
    g += `<g class="lpfCross" display="none">${Ln(x0, 0, W - 6, 0, C.ink, 0.8)}</g>`;
    return wrap(W, S.H, g, 'Soil load, shear and moment along the shaft below grade', 'lpfDia');
  }
  /* the depth under the pointer on LpFig.diagrams: shows the line and writes the values with out(z) (null when it leaves) */
  function wire(host, o, out) {
    const sv = host && host.querySelector('svg.lpfDia'); if (!sv) return; const S = scale(o), cr = sv.querySelector('.lpfCross');
    const mv = e => { const r = sv.getBoundingClientRect(), y = (e.clientY - r.top) * sv.viewBox.baseVal.height / r.height, z = (y - S.gr) / S.f; if (z < 0 || z > o.d) { cr.setAttribute('display', 'none'); out(null); return; } cr.setAttribute('display', 'inline'); cr.setAttribute('transform', `translate(0 ${f1(y)})`); out(z); };
    sv.addEventListener('pointermove', mv); sv.addEventListener('pointerdown', mv); sv.addEventListener('pointerleave', () => { cr.setAttribute('display', 'none'); out(null); });
  }

  /* o: {b_in, square, pts:[{x,y}] in, barD_in, tieD_in, cover_in, barTxt, tieTxt, rods:{R_in, ang:[deg], d_in}, plate:{w_in, square}, pole:{w_in, dp_in, shape}} */
  function section(o) {
    const W = 340, H = 268, cx = 128, cy = 118, s = 194 / o.b_in, R = o.b_in / 2 * s; let g = '';
    const rt = Math.max(...o.pts.map(p => o.square ? Math.max(Math.abs(p.x), Math.abs(p.y)) : Math.hypot(p.x, p.y))) + o.barD_in / 2 + o.tieD_in / 2;
    if (o.square) g += Rc(cx - R, cy - R, 2 * R, 2 * R, C.conc, C.concL, 1.3) + Rc(cx - rt * s, cy - rt * s, 2 * rt * s, 2 * rt * s, 'none', C.tie, Math.max(1.2, o.tieD_in * s), 4);
    else g += Ci(cx, cy, R, C.conc, C.concL, 1.3) + Ci(cx, cy, rt * s, 'none', C.tie, Math.max(1.2, o.tieD_in * s));
    o.pts.forEach(p => { g += Ci(cx + p.x * s, cy - p.y * s, Math.max(2.2, o.barD_in / 2 * s), C.bar); });
    const L = [];
    if (o.rods) {
      const r = o.rods.R_in * s; if (o.plate) g += o.plate.square ? Rc(cx - o.plate.w_in * s / 2, cy - o.plate.w_in * s / 2, o.plate.w_in * s, o.plate.w_in * s, 'none', '#7C8CA0', 1.2) : Ci(cx, cy, o.plate.w_in / 2 * s, 'none', '#7C8CA0', 1.2);
      g += Ci(cx, cy, r, 'none', C.line, 0.8, '7 3 2 3'); o.rods.ang.forEach(a => { g += Ci(cx + r * Math.cos(a * RAD), cy - r * Math.sin(a * RAD), Math.max(2.4, o.rods.d_in / 2 * s), C.ink); });
      const p = o.pole; if (p) g += p.shape === 'round' ? Ci(cx, cy, p.w_in / 2 * s, C.fill, C.steel, 1.4) : Rc(cx - p.dp_in / 2 * s, cy - p.w_in / 2 * s, p.dp_in * s, p.w_in * s, C.fill, C.steel, 1.4);
      const a0 = o.rods.ang.reduce((a, x) => Math.cos((x - 20) * RAD) > Math.cos((a - 20) * RAD) ? x : a); L.push({ y: 62, tx: cx + r * Math.cos(a0 * RAD), ty: cy - r * Math.sin(a0 * RAD), s: o.rodTxt, c: C.ink });
    }
    const rb = o.pts.reduce((a, p) => p.x * 0.6 - p.y > a.x * 0.6 - a.y ? p : a), at = (o.square ? 0 : 20) * RAD;
    L.push({ y: 178, tx: cx + rb.x * s, ty: cy - rb.y * s, s: o.barTxt, c: C.bar });
    L.push({ y: 120, tx: cx + rt * s * (o.square ? 1 : Math.cos(at)), ty: cy + rt * s * Math.sin(at), s: o.tieTxt, c: C.tie });
    // cover, measured at the left face
    const xo = cx - R, xi = cx - (rt + o.tieD_in / 2) * s; g += Ln(xo, cy, xi, cy, C.ink, 1.2) + Hd(xo, cy, 180, C.ink, 4.5) + Hd(xi, cy, 0, C.ink, 4.5);
    g += T(xi + 4, cy - 5, num(o.cover_in, 1) + ' in cover', { z: 10, h: 1 });
    g += calls(L, 246, 1, 20, H - 30) + DH(cy + R + 18, cx - R, cx + R, num(o.b_in / 12, 2) + ' ft' + (o.square ? ' square' : ' diameter'), cy + R);
    return wrap(W, H, g, 'Shaft cross-section to scale');
  }

  /* o: {sign, H (pole or panel top above the shaft top), p, b, shafts:[{x,d}], poles:[{x, wb_in, wt_in}], poleTxt:[...], plateW_in, plateTxt:[...], shaftTxt:[...], dSym,
        arms:[{z,x,s,txt:[...]}], cables:[{z,ux,txt:[...]}], panel:{B,s,clr,txt} } heights above the shaft top; panel heights above grade */
  function elevation(o) {
    BZ = 12;
    const W = 420, H = o.sign ? 430 : 500, top = o.sign ? 34 : 50, bot = 46, p = o.p || 0, dm = Math.max(...o.shafts.map(q => q.d)), ex = o.sign ? Math.max(o.panel.B / 2, ...o.shafts.map(q => Math.abs(q.x) + o.b / 2)) : Math.max(o.b / 2, ...o.arms.map(a => Math.abs(a.x) + a.s / 2));
    const f = Math.min((H - top - bot) / (o.H + p + dm), 100 / Math.max(ex, 0.1)), cx = 206, X = x => cx + x * f, gr = top + (o.H + p) * f, Y = z => gr - (z + p) * f; let g = '';   // Y: height above the shaft top
    const xl = Math.min(X(-ex), cx - 60), yb = gr + dm * f;
    g += Rc(20, gr, W - 40, dm * f + 14, C.soil);
    o.shafts.forEach(q => { g += Rc(X(q.x) - o.b * f / 2, Y(0), o.b * f, (q.d + p) * f, C.conc, C.concL, 1.3); });
    const xs = o.shafts.map(q => q.x).sort((a, b) => a - b), seg = [20]; xs.forEach(x => seg.push(X(x) - o.b * f / 2, X(x) + o.b * f / 2)); seg.push(W - 20);
    if (p > 0) g += grade(20, W - 20, gr); else for (let i = 0; i < seg.length; i += 2) if (seg[i + 1] > seg[i]) g += grade(seg[i], seg[i + 1], gr);
    g += T(o.sign ? 22 : 44, gr - 6, 'grade', { z: 10.5, c: C.soilL });
    o.poles.forEach(q => { const b = Math.max(4, q.wb_in / 12 * f) / 2, t = Math.max(3, q.wt_in / 12 * f) / 2, x = X(q.x); g += `<polygon points="${f1(x - b)},${f1(Y(0))} ${f1(x - t)},${f1(Y(o.H))} ${f1(x + t)},${f1(Y(o.H))} ${f1(x + b)},${f1(Y(0))}" fill="${C.fill}" stroke="${C.steel}" stroke-width="1"/>` + Rc(x - o.plateW_in / 24 * f, Y(0) - 3, o.plateW_in / 12 * f, 3, '#7C8CA0', C.ink, 0.6); });
    const L = [], R = [];
    if (o.panel) { const q = o.panel, y1 = gr - (q.clr + q.s) * f, y0 = gr - q.clr * f; g += Rc(X(-q.B / 2), y1, q.B * f, q.s * f, '#DDEBE1', '#2F6B45', 1.4) + T(cx, (y0 + y1) / 2 + 4, q.txt, { a: 'middle', b: 1 });
      g += DH(y1 - 14, X(-q.B / 2), X(q.B / 2), 'B = ' + num(q.B, 2) + ' ft', y1) + DV(xl - 24, gr, y0, num(q.clr, 2) + ' ft', X(-q.B / 2)) + DV(xl - 24, y0, y1, num(q.s, 2) + ' ft', X(-q.B / 2));
      if (xs.length > 1) g += DH(yb + 16, X(xs[0]), X(xs[1]), num(xs[1] - xs[0], 2) + ' ft', yb); }
    (o.arms || []).forEach(a => { const y = Y(a.z), x = X(a.x), w = Math.max(16, a.s * f), h = Math.max(5, w * 0.3); if (Math.abs(a.x) > 0.01) g += Ln(cx, y, x, y, C.steel, 2.2); g += Rc(x - w / 2, y - 1, w, h, C.lum, C.ink, 0.9, 2) + `<path d="M${f1(x - w / 2)} ${f1(y + h)} l-5 9 h${f1(w + 10)} l-5 -9z" fill="${C.lum}" fill-opacity="0.28"/>`;
      (a.x < -0.01 ? L : R).push({ y: y - (a.x < -0.01 ? 42 : 22), tx: x, ty: y + h / 2, s: a.txt, b: 1 }); });
    (o.cables || []).forEach(c => { const y = Y(c.z), len = 62, x = cx + c.ux * len; g += Ln(cx, y, x, y - 9, C.pull, 1.6, '6 3') + Ci(cx, y, 2.6, C.pull); (c.ux < 0 ? L : R).push({ y: y + 6, tx: x, ty: y - 9, s: c.txt, b: 1, c: C.pull }); });
    const pr = o.poles[o.poles.length - 1], sr = o.shafts[o.shafts.length - 1];
    R.push({ y: gr - (o.sign ? (o.panel.clr * f) * 0.62 : o.H * f * 0.42), tx: X(pr.x) + 2, ty: gr - (o.sign ? (o.panel.clr * f) * 0.5 : o.H * f * 0.4), s: o.poleTxt, b: 1, c: C.steel });
    R.push({ y: Y(0) - 40, tx: X(pr.x) + o.plateW_in / 24 * f, ty: Y(0) - 1.5, s: o.plateTxt, b: 1 });
    R.push({ y: gr + 14, tx: X(sr.x) + o.b * f / 2, ty: gr + Math.min(sr.d * f * 0.5, 40), s: o.shaftTxt, b: 1, c: C.concL });
    const xr = Math.min(W - 122, Math.max(X(ex) + 18, cx + 66)); g += calls(R, xr, 1, 8, H - 8) + (L.length ? calls(L, Math.max(116, xl - 16), -1, 8, gr - 30) : '');
    if (!o.sign) g += DV(34, Y(0), Y(o.H), 'H = ' + num(o.H, 2) + ' ft', X(0) - 6);
    const x1 = X(xs[0]) - o.b * f / 2; if (o.shafts[0].d > 0) g += DV(o.sign ? xl - 24 : 34, gr, gr + o.shafts[0].d * f, (o.dSym || 'd') + ' = ' + num(o.shafts[0].d, 2) + ' ft', x1);
    if (p > 0) g += DV(x1 - 14, gr, Y(0), 'p ' + num(p, 2) + ' ft', x1);
    return wrap(W, H, g, (o.sign ? 'Sign front elevation' : 'Pole elevation') + ' to scale');
  }

  /* o: {b, square, plate:{w_in,square}, pole:{w_in,dp_in,shape}, posts:[{x,y}], arms:[{th,a,s,txt:[..]}], cables:[{th,L,F,txt:[..]}], net:{th,F,txt}, wind:{deg,txt:[..]}, panel:{B,off}} ; x right (0°), y up (90°) */
  function plan(o) {
    BZ = 12;
    const W = 420, H = 420, cx = W / 2, cy = H / 2, ext = Math.max(o.b * 0.75, 1, ...(o.arms || []).map(a => a.a + a.s / 2), ...(o.posts || []).map(q => Math.hypot(q.x, q.y) + o.b / 2), o.panel ? o.panel.B / 2 : 0), f = 104 / ext; let g = '';
    const X = x => cx + x * f, Y = y => cy - y * f, posts = o.posts || [{ x: 0, y: 0 }];
    g += Ln(cx - 162, cy, cx + 162, cy, C.grid, 1.2, '9 3 2 3') + Ln(cx, cy - 186, cx, cy + 186, C.grid, 1.2, '9 3 2 3') + T(W - 4, cy + 14, '+X (0°)', { z: 10, c: C.soft, a: 'end' }) + T(cx, cy - 192, '+Y (90°)', { z: 10, c: C.soft, a: 'middle' });
    posts.forEach(q => { const r = o.b / 2 * f, x = X(q.x), y = Y(q.y); g += o.square ? Rc(x - r, y - r, 2 * r, 2 * r, C.conc, C.concL, 1.3) : Ci(x, y, r, C.conc, C.concL, 1.3);
      const w = o.plate.w_in / 24 * f; g += o.plate.square ? Rc(x - w, y - w, 2 * w, 2 * w, '#fff', '#7C8CA0', 1.1) : Ci(x, y, w, '#fff', '#7C8CA0', 1.1); });
    if (o.panel) g += Rc(X(-o.panel.off) - 5, cy - o.panel.B / 2 * f, 5, o.panel.B * f, '#DDEBE1', '#2F6B45', 1.4);
    if (o.panel) { const hb = o.b / 2 * f; g += DV(posts.length > 1 ? cx - hb - 24 : cx + hb + 26, cy - o.panel.B / 2 * f, cy + o.panel.B / 2 * f, 'B = ' + num(o.panel.B, 2) + ' ft', posts.length > 1 ? X(-o.panel.off) - 5 : X(-o.panel.off)); if (posts.length > 1) g += DV(cx + hb + 26, Y(posts[1].y), Y(posts[0].y), num(Math.abs(posts[1].y - posts[0].y), 2) + ' ft', cx + 4); }
    const labs = [];
    if (o.panel) labs.push({ x: X(-o.panel.off), y: cy + o.panel.B / 2 * f + 8, c: 0, s: o.panel.txt });
    if (posts.length > 1) posts.forEach((q, i) => labs.push({ x: X(o.b / 2) + 6, y: Y(q.y) - o.b / 2 * f * 0.8, c: 1, s: ['Post ' + (i + 1)] }));
    (o.arms || []).forEach(a => { const c = Math.cos(a.th * RAD), s = Math.sin(a.th * RAD), x = X(a.a * c), y = Y(a.a * s), w = Math.max(12, a.s * f); if (a.a > 0) g += Ln(cx, cy, x, y, C.steel, 2.6); g += `<g transform="rotate(${f1(-a.th)} ${f1(x)} ${f1(y)})">${Rc(x - w / 2, y - w / 3, w, w / 1.5, C.lum, C.ink, 0.9, 2)}</g>`; labs.push({ x: x + (w / 2 + 6) * c, y: y - (w / 2 + 8) * s + (Math.abs(s) < 0.3 ? 26 : 0), c, s: a.txt }); });
    const Fm = Math.max(1e-9, ...(o.cables || []).map(c => c.F || 0), o.net ? o.net.F : 0);
    (o.cables || []).forEach(k => { const c = Math.cos(k.th * RAD), s = Math.sin(k.th * RAD), r1 = 134, l = 32 + 74 * (k.F || 0) / Fm; g += Ln(cx, cy, cx + r1 * c, cy - r1 * s, C.line, 1.3, '6 4') + Ar(cx, cy, cx + l * c, cy - l * s, C.pull, 2.2, 8); labs.push({ x: cx + (r1 + 6) * c, y: cy - (r1 + 8) * s, c, s: k.txt, col: C.pull }); });
    posts.forEach(q => { const x = X(q.x), y = Y(q.y), p = o.pole; g += p.shape === 'round' ? Ci(x, y, Math.max(3, p.w_in / 24 * f), C.steel) : Rc(x - Math.max(3, p.dp_in / 24 * f), y - Math.max(3, p.w_in / 24 * f), Math.max(6, p.dp_in / 12 * f), Math.max(6, p.w_in / 12 * f), C.steel); });
    if (o.net && o.net.F > 0.5) { const c = Math.cos(o.net.th * RAD), s = Math.sin(o.net.th * RAD), l = 32 + 74 * o.net.F / Fm; g += Ar(cx, cy, cx + l * c, cy - l * s, C.bar, 3, 10); labs.push({ x: cx + (l + 6) * c, y: cy - (l + 8) * s, c, s: [o.net.txt], col: C.bar }); }
    if (o.wind) { const c = Math.cos(o.wind.deg * RAD), s = Math.sin(o.wind.deg * RAD), nx = 40 * -s, ny = 40 * c, a = 158, b = 116, sh = o.panel ? 0 : 1; const x1 = cx - a * c + sh * nx, y1 = cy + a * s - sh * ny, x2 = cx - b * c + sh * nx, y2 = cy + b * s - sh * ny; g += Ar(x1, y1, x2, y2, C.wind, 3.4, 11); labs.push({ x: x1 - 6 * c, y: y1 + 8 * s, c: -c, s: o.wind.txt, col: C.wind }); }
    // labels: kept inside, moved apart vertically
    const box = l => { const w = Math.max(...l.s.map(t => t.length)) * 6.2, a = l.c > 0.25 ? 'start' : l.c < -0.25 ? 'end' : 'middle'; let x0 = a === 'start' ? l.x : a === 'end' ? l.x - w : l.x - w / 2; x0 = Math.max(4, Math.min(W - w - 4, x0)); return { x0, w, h: 13 * l.s.length }; };
    const put = [{ x0: cx - 26, w: 52, y: cy - 202, h: 14 }, { x0: W - 46, w: 42, y: cy + 4, h: 14 }]; labs.forEach(l => { const b = box(l); let y = l.y + (l.y < cy ? -b.h + 8 : 4); const hit = yy => put.some(q => q.x0 < b.x0 + b.w + 4 && b.x0 < q.x0 + q.w + 4 && q.y < yy + b.h + 2 && yy < q.y + q.h + 2); const dir = l.y < cy ? -1 : 1; let y2 = y; for (let i = 0; i < 40 && hit(y2); i++) y2 += dir * 4; if (y2 < 2 || y2 + b.h > H - 2) { y2 = y; for (let i = 0; i < 60 && hit(y2); i++) y2 -= dir * 4; } y = y2; put.push({ x0: b.x0, w: b.w, y, h: b.h });
      l.s.forEach((t, i) => { g += T(b.x0, y + 10 + 13 * i, t, { b: !i, c: i ? C.soft : (l.col || C.ink), h: 1 }); }); });
    return wrap(W, H, g, 'Plan view, looking down');
  }
  root.LpFig = { C, shaft, diagrams, section, elevation, plan, tieDepths, scale, wire };
})(typeof window !== 'undefined' ? window : globalThis);
