/* apps/retaining-wall/gravity-draw.js — drawings, Analysis diagram and 3D view of the mass-concrete gravity wall in "Retaining Wall
   Designer.html" (window.RWGravityDraw). GRAVD (2026-12-23). Classic script. Display only: every value is read from the results of
   apps/retaining-wall/gravity.js; nothing here is used by a calculation.
     geo(r)        the wall geometry in inches (x from the toe, y up from the base), with the field names of rwdwGeo, so the page's sheet
                   helpers (water, subgrade) work for both wall types;
     combos(r)     the base combinations, each with its resultant and bearing D/C, and the governing one;
     zone(r, c)    the base pressure of a combination, as the calculation takes it;
     loads(r)      the unfactored loads numbered as in the load tables;
     sheets(K)     the drawing sheets, called by rwdwBuild with its sheet helpers K;
     view(r, id)   one view of a sheet as an SVG figure (Overview, Stability and Report);
     diagram(r)    the Analysis diagram tab: the loads view with layer switches, pan and zoom;
     build3D(r), loads3D(r)   the 3D model and its load arrows, called by buildGeometry3D and rw3Build.
   PMBW (2026-12-31): also the prefabricated modular block wall (r.blk): its courses, joints and leveling pad. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const N = (v, d) => (typeof v === 'number' && isFinite(v) ? (Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d) : '-');
  const D0 = v => (Math.abs(v - Math.round(v)) > 1e-9 ? 1 : 0);   // RVTS: decimals of an input printed as a whole number: 32.5° is not 33°, 122.5 pcf not 123 pcf
  const K2 = v => N(v / 1000, 2), G3 = v => (isFinite(v) ? Math.round(v).toLocaleString('en-US') : '-');

  /* ---------- results in a form the views share ---------- */
  function geo(r) {
    const g = r.g, q = r.G, k = 12, G = { B: q.B * k, tf: q.tf * k, H: g.H * k, Hs: q.Hb * k, Lt: g.Lt * k, Lh: g.Lh * k, beta: g.beta, tanb: Math.tan(g.beta * Math.PI / 180),
      xf: g.Lt * k, xft: (g.Lt + g.xf) * k, xbt: q.xT * k, xbb: q.xBb * k, Df: g.Df * k, dk: 0, kx: q.B * k / 2, kw: 0 };
    const at = y => Math.max(0, Math.min(1, (y - G.tf) / Math.max(G.Hs, 1e-9)));
    G.fr = y => G.xf + (G.xft - G.xf) * at(y); G.xb = y => G.xbb + (G.xbt - G.xbb) * at(y);   // front and back faces at height y
    G.Hg = G.H; G.xg = G.xbt; G.grade = x => G.H + Math.max(0, x - G.xbt) * G.tanb;
    G.wt = r.wet ? r.yw * k : null; G.Hp = r.base.Hp * k;
    G.wall = [[0, 0], [G.B, 0], [G.B, G.tf], [G.xbb, G.tf], [G.xbt, G.H], [G.xft, G.H], [G.xf, G.tf], [0, G.tf]];
    G.bar = r.isAASHTO && g.bar ? { h: g.bar.h * k, w: g.bar.t || 0.85 * (G.xbt - G.xft), nominalW: !g.bar.t, xc: (G.xft + G.xbt) / 2 + (g.bar.ecc || 0) } : null;
    G.coul = g.ep === 'coulomb'; G.xpl = y => (G.coul ? G.B + (G.xbt - G.B) * Math.max(0, Math.min(1, y / G.H)) : G.B);   // the pressure plane
    if (r.blk) { const C = r.blk.C.map(c => ({ t: c.t, x0: c.xf * k, x1: c.xb * k, y0: c.y * k, y1: (c.y + c.h) * k })), at1 = y => C.find(c => y < c.y1 - 1e-6) || C[C.length - 1];   // PMBW: courses, inches; the stepped faces from the bottom to height y
      G.blk = C; G.fr = y => at1(y).x0; G.xb = y => at1(y).x1; G.tp = g.blk.tp; G.pj = g.blk.tp > 0 ? g.blk.pj : 0;
      G.face = (f, y) => C.filter(c => c.y0 < y - 1e-6).flatMap(c => [[c[f], c.y0], [c[f], Math.min(c.y1, y)]]);
      G.wall = G.face('x0', G.H).concat(G.face('x1', G.H).reverse()); }
    G.toe = Math.min(Math.max(0, G.Df), G.H); G.xtoe = G.toe > G.tf ? G.fr(G.toe) : 0;                                        // the ground in front
    return G;
  }
  function combos(r) {
    const S = r.isAASHTO ? r.lr : r.st, L = [];
    if (!r.isAASHTO) S.cs.concat(S.csE || []).forEach(q => { const E = (S.csE || []).includes(q), i = (E ? S.csE : S.cs).indexOf(q); L.push({ key: 'svc' + (E ? 'E' : '') + (i ? i : ''), name: 'Service loads' + (E ? ' + 0.7E' : '') + (i ? ', no surcharge on the ' + (r.blk ? 'top block' : 'back') + ', live or snow' : ''), c: q.c, dc: q.q.max / r.g.qa }); });   // GRAVK: with and without the loads that may be absent
    else {
      L.push({ key: 'I', name: 'Strength I (max)', c: S.mxB, dc: S.qx.q / S.qR }, { key: 'Ia', name: 'Strength I (min)', c: S.mnB, dc: S.qi.q / S.qR });
      if (S.ee1) S.ee1.cs.forEach((q, i) => L.push({ key: 'ee1' + i, name: 'Extreme Event I: ' + q.k, c: q.cb, dc: q.dB }));
      if (S.ee2) S.ee2.cs.forEach((q, i) => L.push({ key: 'ee2' + i, name: 'Extreme Event II: collision', c: q.cb, dc: q.dB }));
    }
    const gov = L.reduce((a, b) => (b.dc > a.dc ? b : a)); return { L, gov };
  }
  /* x from the toe: a block wall bears at the bottom of its pad, on the width bw from xq (the mass-concrete wall: B from 0) */
  function zone(r, c) { const z = zone0(r, c); if (z) { z.x0 += r.xq; z.x1 += r.xq; } return z; }
  function zone0(r, c) {
    const B = r.bw, e = B / 2 - c.xR, Be = B - 2 * Math.abs(e); if (!(c.V > 0)) return null;
    if (r.isAASHTO && !r.lr.rock) { if (!(Be > 0)) return null; const q = c.V / Be, x0 = e > 0 ? 0 : B - Be; return { x0, x1: x0 + Be, q0: q, q1: q, max: q, uni: true }; }
    const q = window.RWGravity._t.press(c.V, c.xR, B); if (!q.ok) return null;
    return q.full ? { x0: 0, x1: B, q0: q.qf, q1: q.qb, max: q.max } : q.e > 0 ? { x0: 0, x1: q.len, q0: q.qf, q1: 0, max: q.max } : { x0: B - q.len, x1: B, q0: 0, q1: q.qb, max: q.max };
  }
  /* the loads of the code mode in use (ACI: static thrust and its seismic increment; AASHTO: the total seismic thrust), with where each acts */
  const SYM = { DC: 'DC', EV: 'EV', EHh: 'P_h', EHv: 'P_v', ESh: 'P_s', ESv: 'q_s', LSh: 'P_LS', LSv: 'LS', WAh: 'P_w', WAu: 'U', PD: 'P_D', PL: 'P_L', dPE: 'ΔP_E', PAE: 'P_AE', IR: 'P_IR', IRv: 'P_IR,v', CT: 'CT' };
  function loads(r) {
    const p = r.base, g = r.g, skip = r.isAASHTO ? 'dPE' : 'PAE', m = p.L.filter(l => l.type === 'DC' || l.type === 'EV'), xm = m.reduce((s, l) => s + l.V * l.x, 0) / m.reduce((s, l) => s + l.V, 0), G = geo(r);
    return p.L.map((l, i) => Object.assign({ no: i + 1 }, l)).filter(l => l.type !== skip).map(l => {
      l.sym = SYM[l.type];
      if (l.H) { l.kind = 'h'; l.x = l.type === 'CT' ? (G.bar ? G.bar.xc + G.bar.w / 2 : G.xbt) / 12 : l.type === 'IR' ? xm : G.xpl(l.y * 12) / 12; }
      else { l.kind = l.V < 0 ? 'up' : 'v'; if (l.type === 'EHv') l.y = p.yP; else if (l.type === 'ESv' || l.type === 'LSv') l.y = G.grade(l.x * 12) / 12; else if (/^P[DL]$/.test(l.type)) l.y = g.H; else if (l.type === 'WAu') l.y = 0; else if (l.type === 'IRv') { l.kind = 'iv'; l.y = p.S.yW; } }
      return l; });
  }
  /* pressure ordinates on the plane, psf */
  function press(r) {
    const p = r.base, g = r.g, K = p.K, pw = K * g.gs * p.ha, pb = pw + K * Math.max(0, g.gsat - g.gw) * p.hw;
    return { pw, pb, q: K * g.q, ls: K * r.qL, w: g.gw * p.hw, up: g.gw * p.hw, pp: r.Kp * g.gs * g.Df };
  }

  /* ---------- the sheets ---------- */
  const TAN = '#c9a96e', RED = '#d23c28', BLU = '#3f8fd8', GRN = '#15724a', AMB = '#e0a030';
  function sheets(K) {
    K.L.pas = K.D.layer('PASSIVE', 3); K.L.brg = K.D.layer('BEARING', 3);
    const { r, D, L, T, G, sheet, scaleBar, table, callout, dHs, dVs, water, fillMode, fig } = K, g = r.g, isA = r.isAASHTO, FI = rwdwFI, up = s => String(s).toUpperCase();
    const seismic = g.kh > 0, C = combos(r), LD = loads(r), PR = press(r), noT = g.tens === 'none';
    /* tinted areas in the figures only (the sheets keep the section-fill choice) */
    const tint = (pts, color, op) => { if (fig && Math.abs(RWFL.area(pts)) > 1e-6) { const O = RWFL.ring(pts), lay = D.layer('TINT', 9); RWFL.bands(O).forEach((Q, i) => D.solid(lay, Q, i ? { bg: true, color, opacity: op, noPreview: true } : { bg: true, color, opacity: op, poly: O })); } };
    const bk = r.blk, yb = bk ? -G.tp : 0, blocks = bk ? g.blk.G : [];   // PMBW: yb, the bottom of the leveling pad
    const wall = (joint, fm) => {
      if (bk) { G.blk.forEach(c => { const Q = [[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]]; RWFL.region(D, Q, fm); D.pline(L.conc, Q, true); }); if (G.tp > 0) { const Q = [[-G.pj, yb], [G.B + G.pj, yb], [G.B + G.pj, 0], [-G.pj, 0]]; if (bk.conc) RWFL.region(D, Q, fm); else tint(Q, '#8d8d86', 0.45); D.pline(bk.conc ? L.conc : L.soil, Q, true); } return; }
      RWFL.region(D, G.wall, fm); if (G.bar) RWFL.region(D, [[G.bar.xc - G.bar.w / 2, G.H], [G.bar.xc + G.bar.w / 2, G.H], [G.bar.xc + G.bar.w / 2, G.H + G.bar.h], [G.bar.xc - G.bar.w / 2, G.H + G.bar.h]], fm);
      D.pline(L.conc, RWFL.ring(G.wall), true); if (joint && G.tf > 0) D.line(L.cj, G.xf, G.tf, G.xbb, G.tf);
      if (G.bar) D.rect(L.conc, G.bar.xc - G.bar.w / 2, G.H, G.bar.xc + G.bar.w / 2, G.H + G.bar.h);
    };
    const ticks = (P, x0, x1, f) => { for (let x = x0 + 0.1 * P; x < x1 - 0.02 * P; x += 0.2 * P) { const y = f(x); D.line(L.soil, x, y, x - 0.08 * P, y - 0.08 * P); } };
    /* the ground: backfill from the back edge of the top to xe, the ground in front from xs, the subgrade */
    const ground = (P, xs, xe) => {
      if (bk) { tint([...G.face('x1', G.H).reverse(), [xe, 0], [xe, G.grade(xe)]], TAN, 0.28); if (G.toe > 0) tint([[xs, 0], ...G.face('x0', G.toe), [xs, G.toe]], TAN, 0.28);
        D.line(L.grade, G.xbt, G.H, xe, G.grade(xe)); ticks(P, G.xbt, xe, G.grade); if (G.toe > 0) { D.line(L.grade, xs, G.toe, G.xtoe, G.toe); ticks(P, xs, G.xtoe, () => G.toe); }
        const a = -G.pj - 0.15 * P, b = G.B + G.pj + 0.15 * P; D.line(L.soil, a, yb, b, yb); for (let x = a; x < b - 1e-6; x += 0.18 * P) D.line(L.soil, x, yb, x - 0.07 * P, yb - 0.07 * P); return; }
      tint([[G.xbt, G.H], [G.xbb, G.tf], [G.B, G.tf], [G.B, 0], [xe, 0], [xe, G.grade(xe)]], TAN, 0.28);
      tint([[xs, 0], [0, 0], [0, Math.min(G.toe, G.tf)], ...(G.toe > G.tf ? [[G.xf, G.tf], [G.xtoe, G.toe]] : []), [xs, G.toe]], TAN, 0.28);
      D.line(L.grade, G.xbt, G.H, xe, G.grade(xe)); ticks(P, G.xbt, xe, G.grade);
      if (G.toe > 0) { D.line(L.grade, xs, G.toe, G.xtoe, G.toe); ticks(P, xs, G.xtoe, () => G.toe); }
      RWDW_SUPPORT.soil.section({ D, L, G, k: P, r });
    };
    const surch = (P, xe, h, lab) => {
      if (!(g.q > 0 || r.qL > 0)) return;
      const n = Math.max(3, Math.min(8, Math.floor((xe - G.xbt) / (0.45 * P)))), at = i => G.xbt + (i + 0.5) * (xe - G.xbt) / n, a = 0.35 * P;
      for (let i = 0; i < n; i++) arrowV(D, L.sup, at(i), G.grade(at(i)) + a, G.grade(at(i)), P);
      D.line(L.sup, at(0), G.grade(at(0)) + a, at(n - 1), G.grade(at(n - 1)) + a);
      const t = [g.q > 0 ? 'Q_S = ' + N(g.q, D0(g.q)) + ' PSF' : '', r.qL > 0 ? 'LS: H_EQ = ' + N(r.heq, 2) + ' FT (' + N(r.qL, 0) + ' PSF)' : ''].filter(Boolean).join(' + ');
      T(L.sup, Math.max(at(0), G.bar ? G.bar.xc + G.bar.w / 2 + 0.1 * P : -1e9), G.grade(xe) + a + 0.1 * P, h, lab ? 'SURCHARGE ' + t : t, 0);
    };
    const topLoad = (P, h, text) => { const x = (LD.find(l => l.type === 'PD' || l.type === 'PL') || {}).x; if (x == null) return; const y = G.H + (G.bar ? G.bar.h : 0); arrowV(D, L.load, x * 12, y + 0.45 * P, y, P); if (text) T(L.lt, x * 12 - 0.08 * P, y + 0.38 * P, h, text, 2); };
    /* widths along one line; a text that does not fit goes under it, on the first free row. Returns the lowest y used */
    const chain = (P, xs, y, yref) => { const rows = []; let low = y;
      xs.slice(1).forEach((x1, i) => { const x0 = xs[i]; if (x1 - x0 < 1e-6) return; const t = D.fmt(x1 - x0), w = t.length * D.h * 0.9;
        if (x1 - x0 >= w + 0.15 * P) { D.dimH(L.dim, x0, x1, y, yref); return; }
        D.dimH(L.dim, x0, x1, y, yref, ' '); const m = (x0 + x1) / 2; let k = 0; while (rows[k] != null && m - w / 2 < rows[k] + 0.06 * P) k++; rows[k] = m + w / 2;
        const yt = y - (0.24 + 0.15 * k) * P; T(L.dim, m, yt, D.h, t, 1); if (k) D.line(L.dim, m, y, m, yt + D.h * 1.15); low = Math.min(low, yt); });
      return low; };

    /* 1. the section with its dimensions */
    sheet('section', 'TYPICAL WALL SECTION', P => {
      const h = 0.09 * P, hs = 0.075 * P, xs = -Math.max(18, 1.1 * P), xe = Math.max(G.B + 24, G.xb(0.62 * G.H) + 2.2 * P);
      ground(P, xs, xe); wall(true, fig ? 'color' : fillMode); if (G.wt != null) water(P, xe, 'W.T.'); surch(P, xe, h, true);
      const pd = [g.PD ? 'D = ' + G3(g.PD) : '', g.PL ? 'L = ' + G3(g.PL) : '', g.PS ? 'S = ' + G3(g.PS) : ''].filter(Boolean).join(', '); topLoad(P, hs, 'ON TOP, LB/FT: ' + pd);
      /* drop lines of the top edges, and the section loss */
      const hid = D.ltype('HIDDEN'); if (!bk) [[G.xft, G.H], [G.xbt, G.H], [G.xf, G.tf], [G.xbb, G.tf]].forEach(([x, y]) => { if (x > 1e-6 && x < G.B - 1e-6) D.line(L.hid, x, y, x, 0, hid); });
      if (g.loss > 0) { D.line(L.hid, G.xf + g.loss, G.tf, G.xft + g.loss, G.H, D.ltype('DASHED')); const y = G.tf + 0.28 * G.Hs; callout(G.fr(y) + g.loss, y, G.fr(y) - 0.35 * P, y + 0.2 * P, 'SECTION LOSS ' + rwdwIn(g.loss) + '\n(STRENGTH ONLY)', 2, hs); }
      /* labels: concrete and front batter on the left, soil and back batter on the right */
      const bat = (x, nm) => (x > 1e-6 ? nm + ' BATTER ' + FI(x) + ' IN ' + FI(G.Hs) : nm + ' FACE VERTICAL');
      if (bk) { blocks.forEach((q, i) => { const C = G.blk.filter(c => c.t === i), m = C[C.length >> 1], y = (m.y0 + m.y1) / 2; callout(m.x0 + 0.12 * P, y, m.x0 - 0.35 * P, y + 0.18 * P, `PRECAST BLOCK${blocks.length > 1 ? ' TYPE ' + (i + 1) : ''}: ${N(q.w, D0(q.w))} x ${N(q.h, D0(q.h))} x ${N(q.L, D0(q.L))} IN\n${G3(q.W)} LB${q.V > 0 ? ' + ' + N(q.V, 1) + ' CU FT INFILL' : ''}${q.s > 0 ? ', SETBACK ' + rwdwIn(q.s) : ''}`, 2, hs); });
        if (G.tp > 0) callout(G.B + G.pj - 0.1 * P, yb + 0.4 * G.tp, G.B + G.pj + 0.4 * P, yb - 0.18 * P, `LEVELING PAD: ${rwdwIn(G.tp)} ${bk.conc ? 'CONCRETE' : 'COMPACTED AGGREGATE'}`, 0, hs); }
      else { const y = G.tf + 0.82 * G.Hs; callout(G.fr(y) + 0.12 * P, y, G.fr(y) - 0.35 * P, y + 0.18 * P, 'MASS CONCRETE, UNREINFORCED\nF\'C = ' + G3(g.fc) + ' PSI', 2, hs); }
      if (!bk) { const y = G.tf + 0.55 * G.Hs; callout(G.fr(y), y, G.fr(y) - 0.35 * P, y + 0.18 * P, bat(g.xf * 12, 'FRONT'), 2, hs); }
      /* the backfill label and the back-batter callout: the free height nearest to y0, clear of the water line and of each other */
      const busy = [[G.tf + 0.1 * P, G.tf + 0.3 * P]]; if (G.wt != null) busy.push([G.wt - 0.12 * P, G.wt + 0.34 * P]);
      const slot = (y0, dn, up) => { const ok = y => y - dn > G.tf && y + up < G.H && busy.every(([a, b]) => y + up <= a || y - dn >= b); let y = y0; for (let i = 0; i < 60; i++) { const d = i * 0.05 * P; if (ok(y0 - d)) { y = y0 - d; break; } if (ok(y0 + d)) { y = y0 + d; break; } } busy.push([y - dn, y + up]); return y; };
      const xm = Math.max((G.xb(0.62 * G.H) + xe) / 2, G.xb(0.62 * G.H) + 1.05 * P), yB = slot(G.tf + 0.62 * G.Hs, 0.22 * P, 0.14 * P);
      T(L.txt, xm, yB, h, 'BACKFILL', 1); T(L.txt, xm, yB - 0.16 * P, hs, 'GAMMA = ' + N(g.gs, D0(g.gs)) + ' PCF, PHI = ' + N(g.phi, D0(g.phi)) + '°', 1);
      if (!bk) { const y = slot(G.tf + 0.3 * G.Hs, 0.12 * P, 0.08 * P); callout(G.xb(y - 0.1 * P), y - 0.1 * P, G.xb(y) + 0.3 * P, y, bat(g.xb * 12, 'BACK'), 0, hs); }
      T(L.grade, xe + 0.05 * P, G.grade(xe) + 0.05 * P, hs, 'FINISHED GRADE' + (G.beta > 0 ? ', BETA = ' + N(G.beta, 1) + '°' : ''), 0);
      if (G.toe > 0) T(L.grade, G.xtoe - 0.08 * P, G.toe + 0.07 * P, hs, 'FINISHED GRADE', 2);
      if (G.wt != null) T(L.wat, xe - 0.45 * P, G.wt + 0.22 * P, hs, FI(G.H - G.wt) + ' BELOW TOP OF WALL', 2);
      if (G.bar) T(L.txt, G.bar.xc - G.bar.w / 2 - 0.1 * P, G.H + G.bar.h / 2, hs, 'BARRIER' + (G.bar.nominalW ? ' (WIDTH NOMINAL)' : ''), 2);
      if (G.tf > 0) callout(G.xbb - 0.12 * P, G.tf, G.xbb + 0.3 * P, G.tf + 0.2 * P, 'JOINT ' + (noT ? '(UNBONDED)' : '(BONDED)'), 0, hs);
      /* dimensions */
      D.h = 0.09 * P; const y1 = yb - 0.75 * P, low = chain(P, bk ? [-G.pj, 0, G.B, G.B + G.pj] : [0, G.xf, G.xft, G.xbt, G.xbb, G.B], y1, yb), y2 = bk && !(G.pj > 0) ? low : low - 0.45 * P; if (!bk) D.dimH(L.dim, 0, G.B, y2, 0, 'B = <>'); else if (G.pj > 0) D.dimH(L.dim, -G.pj, G.B + G.pj, y2, yb, 'PAD = <>');
      const xr = xe + 0.45 * P; if (bk) { let y = 0; blocks.forEach(q => { const y2 = y + q.n * q.h; dVs(y, y2, xr, xe + 0.1 * P, (q.n > 1 && y2 - y > 1.9 * P ? q.n + ' COURSES = ' : '') + '<>'); y = y2; }); if (G.tp > 0) dVs(yb, 0, xr, xe + 0.1 * P, '<>'); }
      if (G.tf > 0) { dVs(0, G.tf, xr, G.B, '<>'); D.dimV(L.dim, G.tf, G.H, xr, G.B, '<>'); } D.dimV(L.dim, 0, G.H, xr + 0.55 * P, G.B, 'H = <>');
      if (G.toe > 0) dVs(0, G.toe, xs - 0.3 * P, 0, 'D_F = <>', true);
      return { known: scaleBar(G.B / 2, y2 - 0.6 * P, P, 'TYPICAL WALL SECTION' + (fig ? ', TO SCALE' : '  ·  SCALE ' + rwdwScName(P))) };
    }, [8, 12, 16, 24, 32, 48, 64, 96, 192], [['stability:ep', 'earth pressure'], ['stability:brg', 'bearing'], bk ? ['stem:jsum', 'joints'] : ['stem:sT', 'concrete']]);

    /* 2. the loads, the pressures and the base resultant */
    sheet('loads', 'LOADS AND BEARING PRESSURE', P => {
      const iS = D.mark(), h = 0.085 * P, hs = 0.072 * P, xp = G.B, Hp = G.Hp, ps = 1.45 * P / Math.max(1, PR.pb + PR.q + PR.ls + PR.w), z0 = G.Hp - r.base.ha * 12, xs = -Math.max(18, 1.0 * P);
      let xo = xp + PR.pb * ps; const xe = Math.max(G.B + 24, xp + (PR.pb + PR.q + PR.ls + PR.w) * ps + 0.2 * P);
      ground(P, xs, xe); wall(false, fig ? 'color' : 'off'); surch(P, xe, hs, false); topLoad(P, hs, '');
      D.line(L.load, G.xpl(0), 0, G.xpl(Hp), Hp, D.ltype('DASHED')); if (G.coul) D.line(L.load, xp, 0, xp, Hp, D.ltype('DASHED'));
      /* earth, then the surcharges as bands, then the water */
      const hw = r.base.hw * 12, ea = hw > 0 ? [[xp, Hp], [xp + PR.pw * ps, z0], [xp + PR.pb * ps, 0], [xp, 0]] : [[xp, Hp], [xp + PR.pb * ps, 0], [xp, 0]];
      D.pline(L.load, ea, true); tint(ea, RED, 0.22);
      let nb = 0; const lab = (l, x, t) => T(l, x, yb - (0.14 + 0.13 * nb++) * P, hs, t, 0);
      lab(L.lt, xp + 0.05 * P, 'EARTH ' + G3(PR.pb) + ' PSF AT THE BASE' + (hw > 0 ? ' (' + G3(PR.pw) + ' AT THE WATER)' : ''));
      [[PR.q, 'SURCHARGE Q_S'], [PR.ls, 'LIVE-LOAD SURCHARGE LS']].forEach(([v, t]) => { if (!(v > 0)) return; const q = [[xo, 0], [xo + v * ps, 0], [xo + v * ps, Hp], [xo, Hp]]; D.pline(L.sup, q, true); tint(q, AMB, 0.25); lab(L.sup, xp + 0.05 * P, t + ' ' + G3(v) + ' PSF'); xo += v * ps; });
      if (PR.w > 0) { const q = [[xo, 0], [xo + PR.w * ps, 0], [xo, hw]]; D.pline(L.wat, q, true); tint(q, BLU, 0.3); lab(L.wat, xp + 0.05 * P, 'WATER ' + G3(PR.w) + ' PSF'); xo += PR.w * ps; }
      if (G.wt != null) water(P, xe, '');
      /* lateral loads: an arrow to where each acts, numbered as in the table */
      const xt = xo + 0.35 * P, num = (x, y, n) => { D.circle(L.load, x, y, 0.085 * P); T(L.lt, x, y - 0.035 * P, 0.07 * P, String(n), 1); };
      let prev = Infinity; LD.filter(l => l.kind === 'h').sort((p, q) => q.y - p.y).forEach(l => { const y = l.y * 12, yl = Math.min(y, prev - 0.24 * P); prev = yl;
        arrowH(D, L.load, xt, l.x * 12 + (l.type === 'IR' ? 0.1 * P : 0), y, P); if (yl !== y) D.line(L.ldr, xt, y, xt + 0.1 * P, yl); num(xt + 0.19 * P, yl, l.no); T(L.lt, xt + 0.32 * P, yl - 0.04 * P, h, up(l.sym) + ' = ' + K2(l.H) + ' K/FT AT ' + FI(y) + (Math.abs(l.V) > 0.5 ? ', ' + K2(Math.abs(l.V)) + (l.V > 0 ? ' DOWN' : ' UP') : ''), 0); });
      /* vertical loads: the number at the point of action, the arrow from it */
      LD.filter(l => l.kind === 'v' && !/^(ESv|LSv|PD|PL)$/.test(l.type)).forEach(l => { const x = l.x * 12, y = l.y * 12, a = Math.min(0.34 * P, Math.max(0.2 * P, y - 0.12 * P)); if (l.type === 'EHv') { arrowV(D, L.load, x, y, y - a, P); const yc = y - a - 0.085 * P; if (yc > 0.165 * P && !LD.some(q => q.kind === 'h' && Math.abs(q.y * 12 - yc) < 0.1 * P)) num(x, yc, l.no); else num(x + 0.13 * P, y - a * 0.55, l.no); } else { arrowV(D, L.load, x, y - 0.085 * P, y - a, P); num(x, y, l.no); } });
      LD.filter(l => l.kind === 'iv').forEach(l => { const x = -0.35 * P, d = l.V < 0 ? 1 : -1, y = Math.max(l.y * 12, G.Df + 0.55 * P); arrowV(D, L.load, x, y + d * 0.085 * P, y + d * 0.36 * P, P); num(x, y, l.no); T(L.lt, x - 0.13 * P, y - 0.04 * P, h, up(l.sym) + ' = ' + K2(Math.abs(l.V)) + ' K/FT ' + (d > 0 ? 'UP' : 'DOWN') + ' AT X = ' + FI(l.x * 12), 2); });   // GRAVK: vertical inertia, drawn in front of the wall
      LD.filter(l => /^(PD|PL)$/.test(l.type)).forEach((l, i) => num(l.x * 12 - (0.14 + 0.2 * i) * P, G.H + (G.bar ? G.bar.h : 0) + 0.36 * P, l.no));
      LD.filter(l => /^(ESv|LSv)$/.test(l.type)).forEach((l, i) => num(l.x * 12, G.grade(l.x * 12) - (0.13 + 0.2 * i) * P, l.no));
      /* passive in front, on its own line before the toe */
      if (g.Df > 0 && PR.pp > 0) { const s = 0.55 * P / PR.pp, x0 = -0.15 * P, q = [[x0, G.Df], [x0, 0], [x0 - PR.pp * s, 0]]; D.pline(L.pas, q, true); tint(q, GRN, 0.2);
        T(L.pas, x0 - 0.02 * P, yb - 0.14 * P, hs, 'PASSIVE ' + G3(PR.pp) + ' PSF', 2); T(L.pas, x0 - 0.02 * P, yb - 0.27 * P, hs, 'P_P = ' + K2(r.PpF) + ' K/FT, ' + (g.passive ? 'INCLUDED' : 'NEGLECTED'), 2); }
      /* below the base: uplift, then the base pressure of the governing bearing combination with its resultant */
      let y0 = yb - (0.2 + 0.13 * Math.max(nb, 2)) * P; const xa = r.xq * 12, xz = (r.xq + r.bw) * 12;   // PMBW: the bearing width
      const U = LD.find(l => l.type === 'WAu');
      if (U) { const s = 0.3 * P / PR.up, tri = g.uplift === 'triangular', q = [[0, y0], [G.B, y0], [G.B, y0 - PR.up * s], tri ? [0, y0] : [0, y0 - PR.up * s]]; D.pline(L.wat, tri ? q.slice(0, 3) : q, true); tint(tri ? q.slice(0, 3) : q, BLU, 0.3);
        T(L.wat, G.B + 0.1 * P, y0 - 0.2 * P, hs, 'UPLIFT ' + G3(PR.up) + ' PSF' + (tri ? ' AT THE HEEL' : ''), 0); num(-0.15 * P, y0 - 0.15 * P, U.no); T(L.wat, -0.28 * P, y0 - 0.19 * P, hs, 'U = ' + K2(-U.V) + ' K/FT', 2); y0 -= 0.55 * P; }
      const c = C.gov.c, zn = zone(r, c), cap = isA ? (/^ee/.test(C.gov.key) ? (C.gov.key[2] === '1' ? r.lr.ee1 : r.lr.ee2).qR : r.lr.qR) : g.qa;
      D.line(L.brg, xa, y0, xz, y0);
      if (zn) {
        const s = 0.6 * P / zn.max, q = [[zn.x0 * 12, y0], [zn.x1 * 12, y0], [zn.x1 * 12, y0 - zn.q1 * s], [zn.x0 * 12, y0 - zn.q0 * s]]; D.pline(L.brg, q, true); tint(q, GRN, 0.22);
        for (let i = 1; i < 6; i++) { const x = zn.x0 + (zn.x1 - zn.x0) * i / 6, v = zn.q0 + (zn.q1 - zn.q0) * i / 6; if (v * s > 0.12 * P) arrowV(D, L.brg, x * 12, y0 - v * s, y0, P); }
        if (zn.uni) T(L.brg, zn.x1 * 12 + 0.08 * P, y0 - zn.max * s * 0.6, h, G3(zn.max) + ' PSF OVER B\' = ' + N(zn.x1 - zn.x0, 2) + ' FT', 0);
        else { if (zn.q0 > 0) T(L.brg, zn.x0 * 12 - 0.08 * P, y0 - zn.q0 * s, h, G3(zn.q0) + ' PSF', 2); if (zn.q1 > 0) T(L.brg, zn.x1 * 12 + 0.08 * P, y0 - zn.q1 * s, h, G3(zn.q1) + ' PSF', 0); else if (zn.x1 * 12 < xz - 1e-6) T(L.brg, xz + 0.08 * P, y0 - 0.15 * P, hs, 'CONTACT ' + N(zn.x1 - zn.x0, 2) + ' FT', 0); }
        y0 -= 0.6 * P;
      }
      const xr = xa + c.xR * 12;
      if (zn) { arrowV(D, L.brg, xr, y0 - 0.45 * P, y0 - 0.05 * P, P); D.h = h; dHs(xa, xr, y0 - 0.55 * P, y0 - 0.55 * P, 'X = <>', 'below'); T(L.brg, xr + 0.1 * P, y0 - 0.32 * P, h, 'R = ' + K2(c.V) + ' K/FT', 0); y0 -= 0.8 * P; }
      T(L.brg, G.B / 2, y0 - 0.1 * P, h, up(C.gov.name), 1); y0 -= 0.14 * P;   // GRAVU: on its own line, so a long name does not widen (and shrink) the figure
      T(L.brg, G.B / 2, y0 - 0.1 * P, h, 'GOVERNS BEARING: ' + (zn ? 'Q = ' + K2(zn.max) + ' KSF ' + (C.gov.dc <= 1 + 1e-9 ? '<=' : '>') + ' ' + K2(cap) + ' KSF, E = ' + N(r.bw / 2 - c.xR, 2) + ' FT' : 'RESULTANT OUTSIDE THE BASE' + (isFinite(c.xR) ? ', X = ' + N(c.xR, 2) + ' FT' : '')), 1);
      const sb = scaleBar(G.B / 2, y0 - 0.5 * P, P, 'LOADS PER FOOT OF WALL  ·  WALL TO SCALE' + (fig ? '' : ' ' + rwdwScName(P)) + '; PRESSURES NOT TO SCALE'), iv = D.mark(); if (fig) return { known: sb, iv };
      /* the load table and the stability checks, left of the view at paper size */
      const vb = D.bbox(iS), rows = LD.map(l => [String(l.no), up(l.name), l.V ? K2(l.V) : '-', l.V ? N(l.x, 2) : '-', l.H ? K2(l.H) : '-', l.H ? N(l.y, 2) : '-', K2(l.V * l.x - l.H * l.y)]), i0 = D.mark();
      D.text(L.txt, 0, 0, 0.1 * P, 'UNFACTORED LOADS ABOUT THE TOE, PER FOOT OF WALL', 0);
      const tt = table(0, -0.12 * P, ['NO.', 'LOAD', 'V (K)', 'X (FT)', 'H (K)', 'Y (FT)', 'M (K-FT)'], rows, 0.065 * P, [2, 3, 4, 5, 6]);
      const ck = Object.values(r.checks).filter(q => bk || q.tab === 'stability'); let y = -0.36 * P - tt.h; D.text(L.txt, 0, y, 0.085 * P, bk ? 'CHECKS: BASE AND JOINTS' : 'STABILITY CHECKS', 0); y -= 0.05 * P;
      const t2 = table(0, y, ['CHECK', 'RESULT', 'D/C', ''], ck.map(q => [up(q.label), up(isFinite(q.dc) ? q.val.replace(/Σ/g, 'SUM ') : 'UNSTABLE: THE RESULTANT IS OUTSIDE THE BASE'), isFinite(q.dc) ? N(q.dc, 2) : '> 1', q.ok ? 'OK' : 'NG']), 0.06 * P, [2]);
      if (LD.some(l => /^(ESv|LSv|PL)$/.test(l.type)) && !isA) D.text(L.txt, 0, y - t2.h - 0.16 * P, 0.06 * P, 'SURCHARGE ON THE ' + (bk ? 'TOP BLOCK' : 'BACK') + ', LIVE AND SNOW REACTIONS ARE NOT COUNTED AS RESISTANCE.', 0);
      const bt = D.bbox(i0); D.move(i0, vb[0] - 0.35 * P - bt[2], vb[3] - bt[3]);
      return { known: sb, iv };
    }, [12, 16, 24, 32, 48, 64, 96, 192], [['stability:lds', 'loads'], ['stability:' + (isA ? 'sl' : 'ot'), isA ? 'sliding' : 'overturning'], ['stability:brg', 'bearing']]);

    /* 3. the elevation and the notes */
    sheet('notes', 'WALL ELEVATION AND GENERAL NOTES', P => {
      const iS = D.mark(), hs = 0.072 * P, a = g.a || {}, ct = isA && a.ct_enable && a.ct_ljoint > 0, Lm = bk ? blocks[0].L : 0, Lw = bk ? Lm * Math.max(4, Math.round(Math.max(2 * G.H, 240) / Lm)) : ct ? a.ct_ljoint * 12 : Math.max(2 * G.H, 240), hid = D.ltype('HIDDEN'), yg = G.toe, x1 = Lw;
      D.pline(L.conc, [[0, yg], [0, G.H], [x1, G.H], [x1, yg]], false); if (yg > 0) D.rect(L.hid, 0, 0, x1, yg, hid);
      if (bk) G.blk.forEach((c, i) => {   // courses in a running bond, hidden below the ground in front
        const ln = (xa, ya, xb, y2) => D.line(y2 <= yg + 1e-6 && ya < yg - 1e-6 ? L.hid : L.conc, xa, ya, xb, y2, y2 <= yg + 1e-6 && ya < yg - 1e-6 ? hid : undefined), Lb = blocks[c.t].L; if (i) ln(0, c.y0, x1, c.y0);
        for (let x = i % 2 ? Lb / 2 : Lb; x < x1 - 1e-6; x += Lb) { if (c.y0 < yg - 1e-6 && c.y1 > yg + 1e-6) { D.line(L.hid, x, c.y0, x, yg, hid); D.line(L.conc, x, yg, x, c.y1); } else ln(x, c.y0, x, c.y1); } });
      if (G.tf > 0) D.line(G.tf < yg ? L.hid : L.conc, 0, G.tf, x1, G.tf, G.tf < yg ? hid : undefined);
      if (G.bar) { D.pline(L.conc, [[0, G.H], [0, G.H + G.bar.h], [x1, G.H + G.bar.h], [x1, G.H]], false); T(L.txt, x1 / 2, G.H + G.bar.h + 0.1 * P, hs, 'BARRIER', 1); }
      D.line(L.grade, -0.4 * P, yg, x1 + 0.4 * P, yg); ticks(P, -0.4 * P, x1 + 0.4 * P, () => yg); T(L.grade, bk ? x1 + 0.45 * P : 0.1 * P, yg + (bk ? -0.035 : 0.07) * P, hs, 'FINISHED GRADE IN FRONT', 0);
      if (ct) [0, x1].forEach(x => T(L.txt, x, G.H + (G.bar ? G.bar.h : 0) + 0.12 * P, hs, 'EXP. JT.', 1));
      D.h = 0.085 * P; const yd = -0.45 * P;
      if (ct) D.dimH(L.dim, 0, x1, yd, 0, 'JOINT SPACING <> (COLLISION INPUT)'); else T(L.txt, x1 / 2, yd, hs, 'WALL LENGTH NOT IN THE MODEL: TYPICAL SEGMENT AT A NOMINAL LENGTH (NOT DIMENSIONED)', 1);
      D.dimV(L.dim, 0, G.H, -0.6 * P, 0, 'H = <>'); if (G.tf > 0) dVs(0, G.tf, x1 + 0.6 * P, x1, 'T_F = <>');
      const sb = scaleBar(x1 / 2, yd - 0.45 * P, P, 'WALL ELEVATION (FROM THE FRONT)' + (fig ? ', TO SCALE' : '  ·  SCALE ' + rwdwScName(P))), iv = D.mark(); if (fig) return { known: sb, iv };
      const S = isA ? r.lr : r.st, ck = Object.values(r.checks), nf = ck.filter(q => !q.ok);
      const list = bk ? blkNotes() : [['DESIGN BASIS'],
        isA ? 'AASHTO LRFD 10TH ED. (2024): STRENGTH I WITH MAXIMUM AND MINIMUM PERMANENT LOAD FACTORS' + (S.ee1 ? ', EXTREME EVENT I (SEISMIC, K_H = ' + N(g.kh, 3) + ')' : '') + (S.ee2 ? ', EXTREME EVENT II (COLLISION)' : '') + '. ETA = ' + N(S.eta, 2) + '. THE CONCRETE IS CHECKED WITH ACI 318-19 CHAPTER 14 STRENGTHS (PHI = 0.60) AND THE AASHTO FACTORED LOADS.'
          : 'IBC 2018 1807.2.3: SERVICE LOADS, FACTOR OF SAFETY 1.5 AGAINST OVERTURNING AND SLIDING' + (seismic ? ', 1.1 WITH 0.7E (K_H = ' + N(g.kh, 3) + ')' : '') + '. CONCRETE: ACI 318-19 CHAPTER 14 (PLAIN CONCRETE, PHI = 0.60), 1.4D + 1.6H, 1.2D + 1.6H AND 0.9D + 1.6H' + (seismic ? ', THE LAST TWO ALSO WITH 1.0E' : '') + '.',
        (g.use === 'existing' ? 'EXISTING WALL: DIMENSIONS AND CONCRETE STRENGTH AS ENTERED; CONFIRM THEM FROM MEASUREMENTS, CORES OR RECORDS.' : 'NEW WALL. LOADS AND RESULTS ARE PER FOOT OF WALL.'),
        'EARTH PRESSURE: ' + (G.coul ? 'COULOMB, ACTIVE, ON THE WALL BACK, DELTA = ' + N(g.delta, 1) + '°' : (g.ep === 'atrest' ? 'AT REST' : 'RANKINE, ACTIVE') + ', ON THE VERTICAL PLANE THROUGH THE HEEL') + '; K = ' + N(r.base.K, 4) + '. PASSIVE IN FRONT ' + (g.passive ? 'INCLUDED: THE SOIL IN FRONT MUST STAY IN PLACE.' : 'NEGLECTED.'),
        ['MATERIALS'],
        'MASS CONCRETE, UNREINFORCED: F\'C = ' + G3(g.fc) + ' PSI, ' + N(g.gc, D0(g.gc)) + ' PCF.' + (g.loss > 0 ? ' SECTION LOSS OF ' + rwdwIn(g.loss) + ' TAKEN OFF THE FRONT FACE FOR STRENGTH ONLY.' : ''),
        noT ? 'LIFT JOINTS: NO TENSION IS RELIED ON; SHEAR BY FRICTION, MU = ' + N(g.muj, 2) + '.' : 'LIFT JOINTS AND THE JOINT AT THE FOOTING MUST BE BONDED: CONCRETE TENSION UP TO PHI 5 SQRT(F\'C) IS RELIED ON.',
        ['FOUNDATION, BACKFILL AND WATER'],
        isA ? 'BEARING RESISTANCE PHI_B Q_N = ' + K2(S.qR) + ' KSF (STRENGTH I); BASE FRICTION ' + up(S.fricTxt.replace(/[()]/g, ' ').replace(/φ/g, 'PHI').trim()) + '.' : 'ALLOWABLE BEARING PRESSURE Q_A = ' + K2(g.qa) + ' KSF (SERVICE LOADS); BASE FRICTION MU = ' + N(g.mu, 3) + '.',
        'BACKFILL: ' + N(g.gs, D0(g.gs)) + ' PCF, PHI = ' + N(g.phi, 1) + '°, SLOPE ' + N(g.beta, 1) + '°' + (g.q > 0 ? '; SURCHARGE ' + N(g.q, D0(g.q)) + ' PSF' : '') + (r.qL > 0 ? '; LIVE-LOAD SURCHARGE H_EQ = ' + N(r.heq, 2) + ' FT' : '') + '.',
        r.wet ? 'WATER ' + FI(G.H - G.wt) + ' BELOW THE TOP OF WALL, ' + up(g.uplift) + ' UPLIFT ON THE BASE.' : 'NO WATER BEHIND THE WALL IN THE DESIGN: KEEP THE BACKFILL DRAINED.',
        ['SCOPE'],
        'NOT IN THE TOOL: GLOBAL STABILITY, SETTLEMENT, FROST DEPTH, DRAINAGE, CONTRACTION AND ISOLATION JOINTS (ACI 318-19 14.3.4), WALL ENDS' + (G.bar ? ', BARRIER STRENGTH AND ANCHORAGE' : '') + '.',
        nf.length ? nf.length + ' OF ' + ck.length + ' CHECKS FAIL: ' + nf.map(q => up(q.label)).join(', ') + '.' : 'ALL ' + ck.length + ' CHECKS PASS.'];
      function blkNotes() {
        const b = g.blk, ty = blocks.map((q, i) => (blocks.length > 1 ? 'TYPE ' + (i + 1) + ': ' : '') + q.n + ' COURSE' + (q.n > 1 ? 'S' : '') + ' OF ' + N(q.w, D0(q.w)) + ' x ' + N(q.h, D0(q.h)) + ' x ' + N(q.L, D0(q.L)) + ' IN, ' + G3(q.W) + ' LB' + (q.V > 0 ? ', ' + N(q.V, 1) + ' CU FT INFILL' : '') + (q.s > 0 ? ', SETBACK ' + rwdwIn(q.s) + ' PER COURSE' : ''));
        return [['DESIGN BASIS'],
          isA ? 'AASHTO LRFD 10TH ED. (2024) ART. 11.11: STRENGTH I WITH MAXIMUM AND MINIMUM PERMANENT LOAD FACTORS' + (S.ee1 ? ', EXTREME EVENT I (SEISMIC, K_H = ' + N(g.kh, 3) + ')' : '') + '. ETA = ' + N(S.eta, 2) + '.' : 'IBC 2018 1807.2.3: SERVICE LOADS, FACTOR OF SAFETY 1.5 AGAINST OVERTURNING AND SLIDING, AT THE BASE AND AT EVERY JOINT' + (seismic ? ', 1.1 WITH 0.7E (K_H = ' + N(g.kh, 3) + ')' : '') + '.',
          (g.use === 'existing' ? 'EXISTING WALL: DIMENSIONS AND BLOCK DATA AS ENTERED; CONFIRM THEM IN THE FIELD.' : 'NEW WALL: GRAVITY WALL OF DRY-STACKED PRECAST BLOCKS, NO SOIL REINFORCEMENT. LOADS AND RESULTS ARE PER FOOT OF WALL.'),
          'EARTH PRESSURE: COULOMB, ACTIVE, FROM THE BOTTOM BACK CORNER TO THE TOP BACK CORNER OF THE BLOCKS, DELTA = ' + N(r.base.dl, 1) + '°; K = ' + N(r.base.K, 4) + ' AT THE BASE. PASSIVE IN FRONT ' + (g.passive ? 'INCLUDED: THE SOIL IN FRONT MUST STAY IN PLACE.' : 'NEGLECTED.'),
          ['BLOCKS AND JOINTS'], ty.join('; ') + '. RUNNING BOND.',
          'INTERFACE SHEAR BETWEEN BLOCKS, ASTM D6916: AT LEAST ' + G3(b.au) + ' LB/FT + N TAN ' + N(b.lam, 1) + '°' + (b.vmax > 0 ? ', NOT MORE THAN ' + G3(b.vmax) + ' LB/FT' : '') + '.',
          blocks.some(q => q.V > 0) ? 'INFILL: CLEAN AGGREGATE, ' + N(b.gi, D0(b.gi)) + ' PCF, PHI = ' + N(b.phii, 1) + '°, PLACED WITH EACH COURSE.' : 'SOLID BLOCKS, NO INFILL COUNTED.',
          ['FOUNDATION, BACKFILL AND WATER'],
          (G.tp > 0 ? 'LEVELING PAD: ' + rwdwIn(G.tp) + ' OF ' + (bk.conc ? 'CONCRETE, FRICTION MU = ' + N(b.muc, 2) : 'COMPACTED AGGREGATE, PHI = ' + N(b.phip, 1) + '°') + ', ' + rwdwIn(G.pj) + ' PAST THE BLOCKS FRONT AND BACK.' : 'NO LEVELING PAD IN THE MODEL.'),
          isA ? 'BEARING RESISTANCE PHI_B Q_N = ' + K2(S.qR) + ' KSF (STRENGTH I); BASE FRICTION ON THE SOIL ' + up(S.fricTxt.replace(/[()]/g, ' ').replace(/φ/g, 'PHI').trim()) + '.' : 'ALLOWABLE BEARING PRESSURE Q_A = ' + K2(g.qa) + ' KSF (SERVICE LOADS); BASE FRICTION ON THE SOIL MU = ' + N(g.mu, 3) + '.',
          'BACKFILL: ' + N(g.gs, D0(g.gs)) + ' PCF, PHI = ' + N(g.phi, 1) + '°, SLOPE ' + N(g.beta, 1) + '°' + (g.q > 0 ? '; SURCHARGE ' + N(g.q, D0(g.q)) + ' PSF' : '') + (r.qL > 0 ? '; LIVE-LOAD SURCHARGE H_EQ = ' + N(r.heq, 2) + ' FT' : '') + '.',
          r.wet ? 'WATER ' + FI(G.H - G.wt) + ' BELOW THE TOP OF WALL, ' + up(g.uplift) + ' UPLIFT ON THE BASE AND IN THE JOINTS.' : 'NO WATER BEHIND THE WALL IN THE DESIGN: KEEP THE BACKFILL DRAINED.',
          ['SCOPE'],
          'NOT IN THE TOOL: GLOBAL STABILITY, SETTLEMENT, FROST DEPTH, DRAINAGE, BLOCK STRENGTH AND HANDLING, WALL ENDS AND CORNERS, BARRIERS OR RAILINGS ON THE WALL.',
          nf.length ? nf.length + ' OF ' + ck.length + ' CHECKS FAIL: ' + nf.map(q => up(q.label)).join(', ') + '.' : 'ALL ' + ck.length + ' CHECKS PASS.'];
      }
      const out = []; let n = 0; list.forEach(t => { if (Array.isArray(t)) { out.push([t[0], 1]); return; } let line = (++n) + '.'; t.split(/\s+/).forEach(w => { if ((line + ' ' + w).length > 95) { out.push([line, 0]); line = '    ' + w; } else line += ' ' + w; }); out.push([line, 0]); });
      const vb = D.bbox(iS), i1 = D.mark(); let y = 0; D.text(L.txt, 0, 0, 0.14 * P, 'GENERAL NOTES', 0); y -= 0.3 * P;
      out.forEach(([t, hd], j) => { if (hd && j) y -= 0.06 * P; D.text(L.txt, 0, y, (hd ? 0.11 : 0.085) * P, t, 0); y -= (hd ? 0.21 : 0.16) * P; });
      const nb = D.bbox(i1); D.move(i1, vb[0] - 0.5 * P - nb[2], vb[3] - nb[3]);
      return { known: sb, iv };
    }, [12, 16, 24, 32, 48, 64, 96, 192], [['overview:asm', 'assumptions']]);
  }

  /* ---------- one view as a figure (as large as fits a 6.2 × 6.6 in picture, wider when crowded, with a scale bar; the text is readable in the Report) ---------- */
  const CAP = { section: 'Wall section, to scale.', loads: 'Unfactored loads and pressures, numbered as in the table, and the base pressure of the governing bearing combination. The wall is to scale; the pressures are not.' };
  let last = {};
  function view(r, id) {
    if (typeof rwdwBuild !== 'function') return '';   // the first calculation runs before the Drawings script is read; init() runs it again
    if (last.r !== r) last = { r };
    if (last[id] == null) try { const B = rwdwBuild(r, { fig: id }), s = B.S[0]; last[id] = rwovView(B, s.i0, s.iv || s.ic, '760px'); } catch (e) { console.warn('gravity wall figure:', e); last[id] = ''; }
    return last[id];
  }
  const fig = (r, id) => { const svg = view(r, id); return svg ? { type: 'figure', svg, caption: CAP[id] } : null; };

  /* ---------- Analysis diagram tab ---------- */
  const LAYERS = [['conc', 'Concrete', '#17212b', /CONC|JOINT/], ['soil', 'Soil', '#c96a10', /SOIL|GRADE/], ['load', 'Earth and loads', '#d22', /LOAD|LEADER/], ['sup', 'Surcharge', '#c96a10', /SURCHARGE/], ['wat', 'Water', '#08808a', /WATER/], ['pas', 'Passive', '#1a8a3a', /PASSIVE/], ['brg', 'Base pressure', '#1a8a3a', /BEARING/]];
  const off = new Set();
  function diagram(r) {
    const el = document.getElementById('tab-diagram'); if (!el) return;
    if (r.fatal) { el.innerHTML = rwInputErrHTML(r); return; }
    if (typeof rwdwBuild !== 'function') return;
    let B; try { B = rwdwBuild(r, { fig: 'loads' }); } catch (e) { console.warn(e); el.innerHTML = '<div class="alert fail">The diagram could not be drawn: ' + esc(e && e.message) + '</div>'; return; }
    const s = B.S[0], E = B.D.E.slice(s.i0, s.iv), b = B.D.bbox(s.i0, s.iv), pad = 0.04 * Math.max(b[2] - b[0], b[3] - b[1]), frame = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad], tintOf = { [TAN]: 'soil', [RED]: 'load', [BLU]: 'wat', [GRN]: 'brg', [AMB]: 'sup' };
    /* a tint belongs to the outline drawn before it (passive and base pressure are both green) */
    let prev = ''; const key = E.map(e => { if (/TINT/.test(e.l)) return e.sc === GRN ? prev : tintOf[e.sc]; const k = (LAYERS.find(l => l[3].test(e.l)) || [])[0] || ''; prev = k; return k; });
    const svg = () => { const D2 = Object.assign(SharedDxf.drawing(), { L: B.D.L, lt: B.D.lt, ds: B.D.ds }); D2.E = E.filter((e, i) => !off.has(key[i])); return SharedDxf.toSVG(D2, { bg: '#fff', frame }); };
    const has = LAYERS.filter(l => key.includes(l[0]));
    el.innerHTML = '<div class="sec-heading">Analysis diagram</div><div class="card"><div class="card-hd"><span class="card-title">Loads on the wall and base pressure</span><span class="card-ref">Wheel: zoom · drag: pan · double-click: fit</span></div><div class="card-body" style="padding:0">'
      + '<div id="dg-layers" style="display:flex;flex-wrap:wrap;gap:5px;padding:9px 12px;border-bottom:1px solid var(--border);background:var(--sidebar)">' + has.map(([k, n, c]) => `<label class="dg-chip" style="--chip:${c}"><input type="checkbox" data-gwdg="${k}"${off.has(k) ? '' : ' checked'}><span class="dg-dot"></span>${n}</label>`).join('')
      + '<div style="flex:1"></div><button type="button" class="dg-btn" id="gwdg-svg" title="Download SVG">↓ SVG</button></div><div class="rwdwBox" id="gwdg-box"></div>'
      + `<div class="gw-nt" style="padding:0 12px 10px">${esc(CAP.loads)} <a href="#" data-gwgo="stability:lds">Load table</a> · <a href="#" data-gwgo="stability:ep">earth pressure</a> · <a href="#" data-gwgo="stability:brg">bearing</a></div></div></div>`;
    const draw = () => SharedDxf.viewer(document.getElementById('gwdg-box'), svg(), { height: '72vh' }); draw();
    el.querySelectorAll('[data-gwdg]').forEach(c => c.addEventListener('change', () => { if (c.checked) off.delete(c.dataset.gwdg); else off.add(c.dataset.gwdg); draw(); }));
    document.getElementById('gwdg-svg').addEventListener('click', () => { const u = URL.createObjectURL(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg()], { type: 'image/svg+xml' })), a = document.createElement('a'); a.href = u; a.download = ((document.getElementById('proj_name') || {}).value || 'gravity-wall').replace(/[^\w\-]+/g, '_') + '_loads.svg'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); });
  }

  /* ---------- 3D ---------- */
  const COL = { DC: '#5a6a80', EV: '#8a6a30', EHh: '#c42121', EHv: '#c42121', ESh: '#b96400', ESv: '#b96400', LSh: '#b96400', LSv: '#b96400', WAh: '#1f7fd6', WAu: '#1f7fd6', PD: '#7a3fb0', PL: '#7a3fb0', dPE: '#a3229a', PAE: '#a3229a', IR: '#a3229a', IRv: '#a3229a', CT: '#8b0000' };
  const ends = r => { const WL = wallLen3D(r); return { WL, ZE: _3d.clip ? WL / 2 : WL }; };
  function build3D(r) {
    const G = _3d.groups, q = geo(r), { WL, ZE } = ends(r), e = 0.02, H = r.H, B = r.B, ft = L => L.map(([x, y]) => [x / 12, y / 12]);
    const mat = (c, o) => new THREE.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o, side: THREE.DoubleSide, depthWrite: o >= 1 });
    const prism = (pts, m, z0, z1) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const a = z0 == null ? 0 : z0, b = z1 == null ? ZE : z1, o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false }), m); o.position.z = a; return o; };
    const grid = new THREE.GridHelper(Math.max(40, B * 3), Math.max(40, Math.round(B * 3)), 0x334466, 0x252b48); grid.position.set(B / 2, -e, WL / 2); G.helpers.add(grid);
    const conc = (pts, c) => { const m = prism(pts, mat(c, 1)); m.castShadow = m.receiveShadow = true; G.concrete.add(m); G.concrete.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 5), new THREE.LineBasicMaterial({ color: 0xc8d4ee }))); };
    if (q.blk) {   // PMBW: every block, in a running bond, and the leveling pad
      const m1 = mat(0x8899bb, 1), m2 = new THREE.LineBasicMaterial({ color: 0xc8d4ee });
      q.blk.forEach((c, i) => { const Lb = r.g.blk.G[c.t].L / 12, Q = ft([[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]]); for (let a = i % 2 ? -Lb / 2 : 0; a < ZE - 1e-6; a += Lb) { const m = prism(Q, m1, Math.max(0, a), Math.min(ZE, a + Lb)); m.castShadow = m.receiveShadow = true; const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 5), m2); l.position.z = m.position.z; G.concrete.add(m); G.concrete.add(l); } });
      if (q.tp > 0) (r.blk.conc ? G.concrete : G.soil).add(prism(ft([[-q.pj, -q.tp], [q.B + q.pj, -q.tp], [q.B + q.pj, -0.2], [-q.pj, -0.2]]), mat(r.blk.conc ? 0x9aa0a8 : 0x8d8d86, r.blk.conc ? 1 : 0.85)));
    } else conc(ft(RWFL.ring(q.wall)), 0x8899bb);
    if (q.bar) { const b = q.bar; conc(ft([[b.xc - b.w / 2, q.H], [b.xc + b.w / 2, q.H], [b.xc + b.w / 2, q.H + b.h], [b.xc - b.w / 2, q.H + b.h]]), 0x69788c); }
    /* soil: on the back up to the heel (with Coulomb pressure there is none on the wall: a wedge as wide as the base is drawn behind it), and in front */
    const xe = (q.coul ? 1.6 * q.B : Math.max(q.B, q.xbt + 1)), yb = q.coul ? 0 : q.tf, gr = x => q.grade(x) / 12, x2 = xe / 12;
    if (q.blk) G.soil.add(prism([...ft(q.face('x1', q.H).reverse()).map(([a, y]) => [a + e, y]), [x2, 0], [x2, gr(xe)]], mat(0xc9a96e, 0.40)));
    else G.soil.add(prism([[q.xbt / 12 + e, H], [x2, gr(xe)], [x2, yb / 12 + e], ...(q.coul ? [[q.B / 12 + e, e]] : [[q.xbb / 12 + e, yb / 12 + e]])], mat(0xc9a96e, 0.40)));
    if (q.toe > 0) { const w = Math.max(1.5, 0.35 * B), t = q.toe / 12; if (q.blk) G.soil.add(prism([[-w, 0], ...ft(q.face('x0', q.toe)).map(([a, y]) => [a - e, y]), [-w, t]], mat(0xa8864a, 0.38))); else G.soil.add(prism([[-w, 0], [-e, 0], [-e, Math.min(t, q.tf / 12 + e)], ...(q.toe > q.tf ? [[q.xf / 12 - e, q.tf / 12 + e], [q.xtoe / 12 - e, t]] : []), [-w, t]], mat(0xa8864a, 0.38))); }
    if (r.wet) { const yw = r.yw, y0 = q.coul ? e : q.tf / 12 + 2 * e, xa = y => q.xb(y * 12) / 12 + 2 * e; if (yw > y0 + 0.05) { G.water.add(prism(q.blk ? [...ft(q.face('x1', yw * 12)).map(([a, y]) => [a + 2 * e, Math.max(y, e)]), [x2 - 2 * e, yw], [x2 - 2 * e, e]] : [[xa(yw), yw], [x2 - 2 * e, yw], [x2 - 2 * e, y0], [xa(y0), y0]], mat(0x3fa9f5, 0.34), e, ZE - e)); }
      const xw = yw > y0 ? xa(yw) : B + 2 * e, xz = yw > y0 ? x2 - 2 * e : B + 2, s = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.1, xz - xw), ZE - 2 * e), new THREE.MeshBasicMaterial({ color: 0x1f7fd6, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.set((xw + xz) / 2, yw + e, ZE / 2); G.water.add(s); }
    /* pressures behind the drawn soil and in front of the toe: earth, surcharges, water, each outside the last */
    const P = press(r), sum = P.pb + P.q + P.ls + P.w, w = Math.max(B, H) * 0.28 / Math.max(1, sum), x0 = x2 + Math.max(B, H) * 0.02, Hp = r.base.Hp, hw = r.base.hw; let x = P.pb * w;
    G.pressure.add(prism([[0, Hp], ...(hw > 0 ? [[P.pw * w, hw]] : []), [P.pb * w, 0], [0, 0]].map(([a, y]) => [x0 + a, y]), mat(0x3399ff, 0.32)));
    const su = (P.q + P.ls) * w; if (su > 0) { G.pressure.add(prism([[x, 0], [x + su, 0], [x + su, Hp], [x, Hp]].map(([a, y]) => [x0 + a, y]), mat(0xe0a030, 0.22))); x += su; }
    if (P.w > 0) G.pressure.add(prism([[x, 0], [x + P.w * w, 0], [x, hw]].map(([a, y]) => [x0 + a, y]), mat(0x1f7fd6, 0.42)));
    if (r.g.Df > 0) { const k = Math.max(B, H) * 0.18 / Math.max(P.pp, 1), xf = -Math.max(B, H) * 0.02; G.passive.add(prism([[xf, 0], [xf - P.pp * k, 0], [xf, r.g.Df]], mat(0x30c880, 0.32))); }
    loads3D(r);
    document.getElementById('c3d-readout').innerHTML = `B=${N(B, 2)}ft · H=${N(H, 2)}ft · run=${N(WL, 0)}ft${_3d.clip ? ', cut at mid-length' : ''}<br>` + (r.blk ? `Dry-stacked precast blocks, ${r.blk.C.length} courses` : `Unreinforced mass concrete, f'c = ${N(r.g.fc, D0(r.g.fc))} psi`);
    if (_3d.concreteOpacity !== undefined && _3d.concreteOpacity < 1) applyConcreteOpacity3D(_3d.concreteOpacity);
    if (!_3d._posed) { resetCam3D(); _3d._posed = true; }
  }
  /* the arrows and the base pressure of the selection: every unfactored load, or a base combination (its loads unfactored, or times their factors) */
  function loads3D(r) {
    if (!_3d || !_3d.groups.loads) return;
    const G = _3d.groups, g = G.loads, B = r.B, H = r.H, { ZE } = ends(r), z = ZE + 0.05, V3 = (x, y) => new THREE.Vector3(x, y, z), La = Math.max(B, H) * 0.22;
    [g, G.bearing].forEach(q => { while (q.children.length) { const c = q.children[0]; q.remove(c); if (c.material && c.material.map) c.material.map.dispose(); } }); RW3.labels = [];
    const C = combos(r), LD = loads(r), pick = RW3.sel === 'ALL' ? null : C.L.find(c => 'C:' + c.key === RW3.sel) || C.gov, fac = !!(pick && RW3.fac), sel = pick ? (pick === C.gov && !String(RW3.sel).startsWith('C:') ? 'GOV' : 'C:' + pick.key) : 'ALL';
    const kOf = l => (pick ? pick.c.F[l.type] || 0 : 1), kf = v => N(v / 1000, 2) + ' k/ft';
    LD.filter(l => kOf(l)).forEach(l => { const k = fac ? kOf(l) : 1, v = Math.abs(l.kind === 'h' ? l.H : l.V), col = COL[l.type], at = l.kind === 'h' ? ` @ y = ${N(l.y, 2)} ft` + (Math.abs(l.V) > 0.5 ? `, and ${kf(Math.abs(k * l.V))} ${l.V > 0 ? 'down' : 'up'}` : '') : ` @ x = ${N(l.x, 2)} ft`, t = `${l.name} = ${fac ? N(k, 2) + ' × ' + N(v / 1000, 2) + ' = ' : ''}${kf(k * v)}${at}`;
      const p = l.kind === 'iv' ? [V3(l.x, l.y), V3(l.x, l.y - Math.sign(l.V) * La * 0.8)] : l.kind === 'h' ? [V3(l.x + La, l.y), V3(l.x, l.y)] : l.kind === 'v' ? [V3(l.x, l.y + La * 0.8), V3(l.x, l.y)] : [V3(l.x, -La * 0.8), V3(l.x, 0)]; rw3Arrow(g, p[0], p[1], col); rw3Label(g, t, p[0], col); });
    let info = '';
    if (pick) { const c = pick.c, q = zone(r, c), yB = -0.15 - (r.blk ? r.blk.tp : 0); let low = yB;
      if (q) { const s = Math.max(B, H) * 0.16 / q.max, sh = new THREE.Shape(); sh.moveTo(q.x0, yB); sh.lineTo(q.x0, yB - q.q0 * s); sh.lineTo(q.x1, yB - q.q1 * s); sh.lineTo(q.x1, yB); sh.closePath(); low = yB - q.max * s;
        G.bearing.add(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: ZE, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: 0xc0a020, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }))); }
      if (isFinite(c.xR)) { const xr = Math.max(-1, Math.min(B + 1, r.xq + c.xR)); rw3Arrow(g, V3(xr, low - 0.3 - La * 0.8), V3(xr, low - 0.05), '#ffd040'); rw3Label(g, `R = ΣV = ${kf(c.V)} @ x̄ = ${N(r.xq + c.xR, 2)} ft, e = ${N(r.bw / 2 - c.xR, 2)} ft`, V3(xr, low - 0.3 - La * 0.8), '#c0a020'); }
      info = q ? `Contact length ${N(q.x1 - q.x0, 2)} ft, q = ${N(q.max, 0)} psf.` : 'The resultant is outside the base (no contact).'; }
    const t = document.getElementById('c3d-title');
    if (t) t.innerHTML = `<div>${pick ? `${sel === 'GOV' ? 'Governing bearing combination: ' : ''}<b>${esc(pick.name)}</b>. Load arrows ${fac ? 'factored' : 'unfactored'}; resultant and base pressure ${r.isAASHTO ? 'factored' : 'at service level'}. ${info}` : '<b>All loads</b>, unfactored. No base pressure is shown.'}</div><div class="c3d-sign">Per foot of wall; x from the toe, y from the base. <a href="#" data-gwgo="stability:lds">Load table</a> · <a href="#" data-gwgo="stability:brg">bearing</a></div>`;
    document.querySelectorAll('input[name="c3d-fac"]').forEach(el => { el.disabled = !pick; el.checked = (el.value === '1') === fac; });
    const fw = document.getElementById('c3d-fac'); if (fw) { fw.classList.toggle('off', !pick); fw.title = pick ? '' : 'Choose a combination for factored arrows.'; }
    const S = document.getElementById('c3d-sel'); if (S) S.innerHTML = `<option value="GOV"${sel === 'GOV' ? ' selected' : ''}>★ Governing bearing combination: ${esc(C.gov.name)}</option><option value="ALL"${sel === 'ALL' ? ' selected' : ''}>All loads (unfactored)</option><optgroup label="Combinations">${C.L.map(c => `<option value="C:${c.key}"${sel === 'C:' + c.key ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`;
  }

  window.RWGravityDraw = { geo, combos, zone, loads, press, sheets, view, fig, diagram, build3D, loads3D };
})();
