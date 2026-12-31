/* apps/steel-connection/engine/parts.js — the pieces of a connection in space, one source for the drawings and the 3D view (window.SCParts). No DOM.
   parts(d) -> { solids, bolts, welds, box }: x along the beam from the face of the support, y up from the top of the beam, z across. Inches.
     solids: { k, poly: [[x, y]…], z0, z1 } a flat piece, its outline in x-y and its thickness along z; k = 'beam' | 'sup' | 'plate' | 'stiff' | 'dbl'
     bolts:  { ax: 'x' | 'y' | 'z', at: [x, y, z], a0, a1, d } the grip along the axis ax from a0 to a1
     welds:  { p, q, u, v, w } a fillet from p to q with its legs w along u and v; or { k: 'cjp', poly, z0, z1 } */
(function () {
  'use strict';
  function parts(d) {
    if (d.g.fam === 'hss') return window.SCHssDraw.parts(d);
    const { c, g } = d, s = g.s, p = g.p, b = c.bolts, m = c.beam, su = c.sup, S = [], B = [], W = [], box = (k, x0, x1, y0, y1, z0, z1, n) => S.push({ k, n, poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1 }), H = s.d, tw = s.tw, mom = g.fam === 'moment';
    const xb = c.kind === 'ep' ? c.plate.t : c.kind === 'eep' ? c.epm.t : m.sb, reach = Math.max(1.05 * H, (g.a || 0) + ((g.nc || 1) - 1) * b.sh + 8, c.kind === 'bfp' ? g.Lf + 6 : 0, (Math.max(m.ct, m.cb) || 0) + 10), xe = reach;
    /* the beam, with its copes */
    const ct = g.top ? xb + m.ct : xb, cb = g.bot ? xb + m.cb : xb, yt = g.top ? -m.dct : -s.tf, yb = g.bot ? -H + m.dcb : -H + s.tf;
    box('beam', ct, xe, -s.tf, 0, -s.bf / 2, s.bf / 2, 'tf'); box('beam', cb, xe, -H, -H + s.tf, -s.bf / 2, s.bf / 2, 'bf');
    S.push({ k: 'beam', n: 'web', poly: [[xb, yb]].concat(g.bot ? [[cb, yb], [cb, -H + s.tf]] : [], [[xe, -H + s.tf], [xe, -s.tf]], g.top ? [[ct, -s.tf], [ct, yt]] : [], [[xb, yt]]), z0: -tw / 2, z1: tw / 2 });
    /* the support */
    const up = su.type === 'gw' ? 0 : su.top == null ? Math.max(6, 0.3 * H) : su.top, dn = -H - Math.max(6, 0.3 * H), zg = Math.max(0.9 * s.bf, 9);
    if (su.type === 'cf') { box('sup', -p.tf, 0, dn, up, -p.bf / 2, p.bf / 2, 'fl'); box('sup', -p.d, -p.d + p.tf, dn, up, -p.bf / 2, p.bf / 2, 'fl2'); box('sup', -p.d + p.tf, -p.tf, dn, up, -p.tw / 2, p.tw / 2, 'web'); }
    else if (su.type === 'cw') { const x0 = -p.tw / 2 - p.bf / 2, x1 = -p.tw / 2 + p.bf / 2, z = p.d / 2; box('sup', -p.tw, 0, dn, up, -z + p.tf, z - p.tf, 'web'); box('sup', x0, x1, dn, up, z - p.tf, z, 'fl'); box('sup', x0, x1, dn, up, -z, -z + p.tf, 'fl2'); }
    else { const x0 = -p.tw / 2 - p.bf / 2, x1 = -p.tw / 2 + p.bf / 2, y = su.drop; box('sup', -p.tw, 0, y - p.d + p.tf, y - p.tf, -zg, zg, 'web'); box('sup', x0, x1, y - p.tf, y, -zg, zg, 'fl'); box('sup', x0, x1, y - p.d, y - p.d + p.tf, -zg, zg, 'fl2'); }
    const y0 = -g.y0, y2 = -g.y2, rows = []; for (let i = 0; i < b.n; i++) rows.push(-(b.y1 + i * b.s));
    const fil = (p0, q, u, v, w) => { if (w > 0) W.push({ p: p0, q, u, v, w: w / 16 }); };
    if (c.kind === 'spl' || c.kind === 'dwf' || c.kind === 'bfp') {
      const P = c.plate, z = tw / 2; box('plate', 0, g.w, y2, y0, z, z + P.t, 'web'); rows.forEach(y => { for (let j = 0; j < g.nc; j++) B.push({ ax: 'z', at: [P.a + j * b.sh, y, 0], a0: -tw / 2, a1: z + P.t, d: b.d }); }); fil([0, y2, z], [0, y0, z], [1, 0, 0], [0, 0, -1], P.w); fil([0, y2, z + P.t], [0, y0, z + P.t], [1, 0, 0], [0, 0, 1], P.w);
    }
    if (c.kind === 'da') {
      const A = c.ang, t = A.t; [1, -1].forEach(q => { const z = q * tw / 2, a = (v0, v1) => [Math.min(z + q * v0, z + q * v1), Math.max(z + q * v0, z + q * v1)], [l0, l1] = a(0, t), [o0, o1] = a(t, A.lo); box('plate', 0, A.lw, y2, y0, l0, l1, 'leg'); box('plate', 0, t, y2, y0, o0, o1, 'out');
        if (A.web === 'weld') { fil([A.lw, y2, z], [A.lw, y0, z], [1, 0, 0], [0, 0, q], A.ww); fil([m.sb, y0, z], [A.lw, y0, z], [0, 1, 0], [0, 0, q], A.ww); fil([m.sb, y2, z], [A.lw, y2, z], [0, -1, 0], [0, 0, q], A.ww); }
        if (A.out === 'weld') fil([0, y2, z + q * A.lo], [0, y0, z + q * A.lo], [1, 0, 0], [0, 0, q], A.wo); else rows.forEach(y => B.push({ ax: 'x', at: [0, y, q * g.gage / 2], a0: -g.tsup, a1: t, d: b.d })); });
      if (A.web === 'bolt') rows.forEach(y => B.push({ ax: 'z', at: [A.gw, y, 0], a0: -tw / 2 - t, a1: tw / 2 + t, d: b.d }));
    }
    if (c.kind === 'ep') { const P = c.plate; box('plate', 0, P.t, y2, y0, -P.b / 2, P.b / 2, 'end'); [1, -1].forEach(q => { rows.forEach(y => B.push({ ax: 'x', at: [0, y, q * P.g / 2], a0: -g.tsup, a1: P.t, d: b.d })); fil([P.t, y2, q * tw / 2], [P.t, y0, q * tw / 2], [1, 0, 0], [0, 0, q], P.w); }); }
    if (c.kind === 'dwf') { [[-s.tf, 0], [-H, -H + s.tf]].forEach(([a, e]) => W.push({ k: 'cjp', poly: [[0, a], [xb, a], [xb, e], [0, e]], z0: -s.bf / 2, z1: s.bf / 2 })); }
    if (c.kind === 'bfp') { const f = c.fp; [[0, 1], [-H, -1]].forEach(([y, q]) => { box('plate', 0, g.Lf, Math.min(y, y + q * f.t), Math.max(y, y + q * f.t), -f.b / 2, f.b / 2, q > 0 ? 'ftop' : 'fbot'); for (let i = 0; i < f.n; i++) [1, -1].forEach(z => B.push({ ax: 'y', at: [f.a + i * f.s, y, z * f.g / 2], a0: q > 0 ? -s.tf : -H - f.t, a1: q > 0 ? f.t : -H + s.tf, d: f.d })); if (f.weld === 'fillet') { fil([0, y + q * f.t, -f.b / 2], [0, y + q * f.t, f.b / 2], [1, 0, 0], [0, q, 0], f.w); fil([0, y, -f.b / 2], [0, y, f.b / 2], [1, 0, 0], [0, -q, 0], f.w); } }); }
    if (c.kind === 'eep') { const e = c.epm, t = e.t, o = e.pfo + e.de; box('plate', 0, t, -H - o, o, -e.b / 2, e.b / 2, 'end'); [e.pfo, -s.tf - e.pfi, -H + s.tf + e.pfi, -H - e.pfo].forEach(y => [1, -1].forEach(z => B.push({ ax: 'x', at: [0, y, z * e.g / 2], a0: -p.tf, a1: t, d: e.d }))); [1, -1].forEach(q => fil([t, -H + s.tf, q * tw / 2], [t, -s.tf, q * tw / 2], [1, 0, 0], [0, 0, q], e.ww)); if (e.weld === 'fillet') [[0, 1], [-s.tf, -1], [-H + s.tf, 1], [-H, -1]].forEach(([y, q]) => fil([t, y, -s.bf / 2], [t, y, s.bf / 2], [1, 0, 0], [0, q, 0], e.wf)); }
    if (mom) { const o = c.col; if (o.stiff) [-s.tf / 2, -H + s.tf / 2].forEach((y0, i) => { const y = c.kind === 'bfp' ? (i ? -H - c.fp.t / 2 : c.fp.t / 2) : y0; [1, -1].forEach(q => { const z = [q * p.tw / 2, q * (p.tw / 2 + o.bs)].sort((a, e) => a - e); box('stiff', o.full ? -p.d + p.tf : -p.d / 2, -p.tf, y - o.ts / 2, y + o.ts / 2, z[0], z[1], i ? 'low' : 'top'); }); }); if (o.dbl > 0) box('dbl', -p.d + p.kdes, -p.kdes, -H - 6, su.top == null ? 6 : Math.min(6, su.top), p.tw / 2, p.tw / 2 + o.dbl, 'dbl'); }
    return { solids: S, bolts: B, welds: W, xe, xb, up, dn };
  }
  window.SCParts = { parts };
})();
