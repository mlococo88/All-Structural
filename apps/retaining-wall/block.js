/* apps/retaining-wall/block.js — prefabricated modular block (PMB) wall for "Retaining Wall Designer.html" (window.RWBlock): dry-stacked
   precast concrete blocks, no soil reinforcement. Classic script, no DOM. PMBW (2026-12-31).
   The gravity engine (gravity.js) does the earth pressure, combinations, base stability, bearing and seismic of both wall types; this file
   gives it what is different: the courses and their weights, the soil between the blocks and the pressure plane, the wall friction, the
   leveling pad, and the checks at every joint between courses. One foot of wall; lb, ft, psf, pcf (block sizes and offsets are entered in inches).
   x from the front bottom edge of the lowest block, y up from the top of the leveling pad. */
(function () {
  'use strict';
  const rad = d => d * Math.PI / 180, tan = d => Math.tan(rad(d));
  const NG = 4;                     // block types, bottom to top
  const K_JT = 0.45;                // eccentricity limit at a joint, as for a base on rock (AASHTO LRFD Art. 11.6.3.3)
  const FS = 1.5, FSE = 1.1;        // IBC 2018 §1807.2.3 and its Exception

  function errors(g) {
    const b = g.blk, E = [], pos = (id, v, t) => { if (!(v > 0)) E.push([id, t + ' must be greater than 0.']); }, nn = (id, v, t) => { if (!(v >= 0)) E.push([id, t + ' must be 0 or greater.']); };
    b.G.forEach((q, i) => { const k = i + 1, t = `Block type ${k}: `;
      if (!(q.n >= 1 && q.n <= 60 && Math.abs(q.n - Math.round(q.n)) < 1e-9)) E.push([`pmb_n${k}`, t + 'the number of courses must be a whole number from 1 to 60.']);
      pos(`pmb_w${k}`, q.w, t + 'width'); pos(`pmb_h${k}`, q.h, t + 'height'); pos(`pmb_L${k}`, q.L, t + 'length'); pos(`pmb_W${k}`, q.W, t + 'weight'); nn(`pmb_V${k}`, q.V, t + 'infill volume'); nn(`pmb_s${k}`, q.s, t + 'setback');
      if (q.w > 0 && q.s >= q.w) E.push([`pmb_s${k}`, t + 'the setback must be less than the block width.']);
      [['xc', 'the centroid of the concrete'], ['xi', 'the centroid of the infill']].forEach(([f, nm]) => { if (q[f] != null && !(q[f] > 0 && q[f] < q.w)) E.push([`pmb_${f}${k}`, t + nm + ' must be between the front and the back of the block.']); });
      if (q.w > 0 && q.h > 0 && q.L > 0 && q.V * 1728 >= q.w * q.h * q.L) E.push([`pmb_V${k}`, t + 'the infill volume is more than the volume of the block.']); });
    nn('pmb_Df', g.Df, 'Embedment in front'); pos('pmb_gi', b.gi, 'Infill unit weight'); if (g.water.on && !(b.gis >= b.gi)) E.push(['pmb_gis', 'The saturated unit weight of the infill must not be less than the moist one.']);
    if (!(b.share >= 0 && b.share <= 100)) E.push(['pmb_share', 'The share of the infill effective against overturning must be from 0 to 100 %.']);
    if (b.dm === 'manual' && !(b.delta >= 0 && b.delta <= g.phi)) E.push(['pmb_delta', 'Wall friction δ must be between 0 and the soil friction angle φ_f.']);
    nn('pmb_au', b.au, 'Interface shear a_u'); if (!(b.lam >= 0 && b.lam < 90)) E.push(['pmb_lam', 'Interface friction angle λ_u must be from 0° to less than 90°.']); if (!(b.au > 0 || b.lam > 0)) E.push(['pmb_lam', 'Enter an interface shear resistance: a_u, λ_u or both.']); nn('pmb_vmax', b.vmax, 'Largest interface shear'); nn('pmb_ins', b.ins, 'Toppling edge set in from the face');
    nn('pmb_tp', b.tp, 'Leveling pad thickness'); nn('pmb_pj', b.pj, 'Pad projection'); if (b.tp > 0) pos('pmb_gp', b.gp, 'Pad unit weight');
    if (b.pad === 'conc') pos('pmb_muc', b.muc, 'Friction coefficient, block on concrete'); else if (!(b.phip > 0 && b.phip < 90)) E.push(['pmb_phip', 'Friction angle of the pad must be greater than 0° and less than 90°.']);
    if (b.G.some(q => q.V > 0) && !(b.phii > 0 && b.phii < 90)) E.push(['pmb_phii', 'Friction angle of the infill must be greater than 0° and less than 90°.']);
    if (g.mode === 'AASHTO') pos('pmb_phit', b.phit, 'φ_τ, block on block and on the pad');
    if (!E.length) { const J = geom(g).J.find(j => !(j.b > 0)); if (J) E.push(['pmb_ins', `Joint ${J.j}: the blocks do not rest on each other (no contact width left).`]); }
    return E;
  }

  /* courses from the bottom up: C[i] = { t: type, y, h, w, xf, xb, Wc, Wi, xc, xi } per foot of wall; joints J[j] below course j */
  function geom(g) {
    const b = g.blk, C = []; let y = 0, xf = 0;
    b.G.forEach((q, t) => { for (let k = 0; k < q.n; k++) { const w = q.w / 12, Lf = q.L / 12;
      C.push({ t, y, h: q.h / 12, w, xf, xb: xf + w, Wc: q.W / Lf, Wi: q.V * b.gi / Lf, Vi: q.V / Lf, xc: xf + (q.xc == null ? q.w / 2 : q.xc) / 12, xi: xf + (q.xi == null ? q.w / 2 : q.xi) / 12 }); y += q.h / 12; xf += q.s / 12; } });
    const top = C[C.length - 1], c0 = C[0], cv = c0.Wc / g.gc, v = c0.Vi / (c0.Vi + cv), ins = b.ins / 12;
    const J = C.slice(1).map((c, i) => { const lo = C[i], x0 = Math.max(c.xf, lo.xf) + ins, x1 = Math.min(c.xb, lo.xb); return { j: i + 1, y: c.y, x0, x1, b: x1 - x0 }; });
    /* composite friction of the lowest block on the pad: infill on aggregate at the lower of the two angles, precast concrete at 0.8 tan */
    const conc = b.pad === 'conc', mc = conc ? b.muc : 0.8 * tan(b.phip), mi = v > 0 ? (conc ? 0.8 * tan(b.phii) : Math.min(tan(b.phip), tan(b.phii))) : 0;
    const tp = b.tp / 12, spr = Math.min(b.pj / 12, conc ? tp : tp / 2);   // the pressure spreads 1H:1V in concrete, 1H:2V in aggregate, not past the pad
    return { C, J, H: y, B: c0.w, top, tp, spr, Bb: c0.w + 2 * spr, Wp: b.tp > 0 ? b.gp * tp * (c0.w + 2 * spr) : 0, conc, v, mc, mi, mub: v * mi + (1 - v) * mc };
  }
  /* the inputs of the gravity engine for this wall: straight-faced fields so that B, the top corner and the pressure plane come out the same way */
  function norm(g, k) {
    return Object.assign({}, g, { H: k.H, tf: 0, Lt: 0, Lh: 0, xf: k.top.xf, bt: k.top.w, xb: k.B - k.top.xb, loss: 0, tens: 'none', ep: 'coulomb', delta: delta(g, k, 0), bar: null, heelRelief: false,
      a: g.a ? Object.assign({}, g.a, { ct_enable: false }) : g.a });
  }
  const uniform = (k, j) => k.C.slice(j).every(c => Math.abs(c.w - k.C[j].w) < 1e-3);
  /* wall friction of the plane behind the courses from j up (AASHTO LRFD Table C3.11.5.9-1) */
  function delta(g, k, j) { const m = g.blk.dm; return m === 'manual' ? g.blk.delta : m === 'zero' ? 0 : (m === 'half' || (m !== 'tq' && uniform(k, j)) ? 0.5 : 0.75) * g.phi; }

  /* weights above joint j (0: the base): blocks, infill, and the soil in front of the plane from the back of course j (slope w) */
  function weights(add, g, k, j, w, yw) {
    const b = g.blk, S = k.C.slice(j);
    const sum = (id, type, name, L) => { const V = L.reduce((s, q) => s + q[0], 0); if (V > 1e-9) add(id, type, V, L.reduce((s, q) => s + q[0] * q[1], 0) / V, 0, L.reduce((s, q) => s + q[0] * q[2], 0) / V, name); };
    sum('body', 'DC', 'Blocks', S.map(c => [c.Wc, c.xc, c.y + c.h / 2]));
    const wetPart = c => Math.max(0, Math.min(c.h, yw - c.y)) / c.h;   // share of the course under water
    sum('fill', 'EV', 'Infill in the blocks', S.flatMap(c => { const f = wetPart(c); return [[c.Wi * (1 - f), c.xi, c.y + c.h * (1 + f) / 2], [c.Wi * f * b.gis / b.gi, c.xi, c.y + c.h * f / 2]]; }));
    const L = soilOn(g, k, j, w, yw); sum('soil', 'EV', 'Soil on the steps of the back', L.filter(q => q.up).map(q => q.up)); sum('soilw', 'EV', 'Soil on the steps, below water', L.filter(q => q.dn).map(q => q.dn));
  }
  /* the soil between the back of each course and the pressure plane, course by course: widths d1, d2 at the bottom and top of the course (ft,
     negative where the plane is in front of the block), area A, and [weight, x, y] above (up) and below (dn) the water */
  function soilOn(g, k, j, w, yw) {
    const T = window.RWGravity._t, y0 = k.C[j].y, xp = y => k.C[j].xb - (y - y0) * Math.tan(w), out = [];
    k.C.slice(j).forEach((c, i) => { const y1 = c.y, y2 = c.y + c.h, d1 = xp(y1) - c.xb, d2 = xp(y2) - c.xb; if (d1 <= 1e-9 && d2 <= 1e-9) return;
      const yc = Math.abs(d1 - d2) > 1e-12 ? y1 + c.h * d1 / (d1 - d2) : 0, P = d1 > 0 && d2 > 0 ? [[c.xb, y1], [xp(y1), y1], [xp(y2), y2], [c.xb, y2]] : d1 > 0 ? [[c.xb, y1], [xp(y1), y1], [c.xb, yc]] : [[c.xb, yc], [xp(y2), y2], [c.xb, y2]];
      const o = { i: i + j, d1, d2, A: T.poly(P).A }; out.push(o); const a = yw > y1 ? T.poly(T.clipY(P, yw, 1)) : T.poly(P), q = yw > y1 ? T.poly(T.clipY(P, yw, -1)) : { A: 0 };
      if (a.A > 1e-9) o.up = [g.gs * a.A, a.x, a.y]; if (q.A > 1e-9) o.dn = [g.gsat * q.A, q.x, q.y]; });
    return out;
  }

  /* checks at every joint between courses. X: { isA, part, comb, combO, one, noTemp, seis, list: [[name, factors, extreme]], kX } */
  function joints(g, k, X) {
    const b = g.blk, Vn = V => { const f = b.au + Math.max(0, V) * tan(b.lam); return b.vmax > 0 ? Math.min(f, b.vmax) : f; }, rows = [];
    k.J.forEach(J => {
      const p = X.part(J.y, false, J.j), o = { J, p, cs: [] }, put = q => { o.cs.push(Object.assign({ J, p }, q)); };
      if (X.isA) X.list.forEach(([nm, F, ext]) => { const c = X.comb(p, F, J.x0), co = X.combO(p, F, J.x0), phi = ext ? 1 : b.phit, kE = ext ? X.kX : K_JT, vn = Vn(c.V), e = J.b / 2 - co.xR;
        put({ k: nm, F, ext: !!ext, c, co, phi, vn, R: phi * vn, dS: c.H > 0 ? c.H / (phi * vn) : 0, e, kE, lim: kE * J.b, dE: co.V > 0 ? Math.abs(e) / (kE * J.b) : Infinity }); });
      else [false, true].forEach(E => { if (E && !X.seis) return; const f = E ? { dPE: 0.7, IR: 0.7, IRv: 0.7 } : {}, r = E ? { IRv: 0.7 } : {}, dr = X.comb(p, Object.assign({}, X.one, f), J.x0), c = X.comb(p, Object.assign({}, X.noTemp, r), J.x0), co = X.combO(p, Object.assign({}, X.noTemp, r), J.x0);
        const vn = Vn(c.V), req = E ? FSE : FS, fs = dr.H > 0 ? vn / dr.H : Infinity, fo = dr.Mo > 0 ? co.Mv / dr.Mo : Infinity;
        put({ k: E ? 'service loads with 0.7E' : 'service loads', ext: E, F: dr.F, dr, c, co, vn, R: vn, req, fs, fo, dS: fs > 0 ? req / fs : Infinity, dE: fo > 0 ? req / fo : Infinity }); });
      rows.push(o);
    });
    const all = rows.flatMap(o => o.cs), top = (f, ext) => all.filter(q => q.ext === ext).reduce((u, v) => (!u || v[f] > u[f] ? v : u), null);
    return { rows, Vn, S: top('dS', false), E: top('dE', false), SX: top('dS', true), EX: top('dE', true) };
  }

  function warnings(g, k, g0) {
    const b = g.blk, W = [], n = (x, d) => x.toFixed(d);
    b.G.forEach((q, i) => { const s = (q.W / g.gc + q.V) * 1728 / (q.w * q.h * q.L); if (s > 1.05 || s < 0.8) W.push(`Block type ${i + 1}: the concrete (weight / γ_c) and the infill fill ${n(100 * s, 0)} % of width × height × length. Check the block data.`); });
    if (b.au === 0 && b.lam === 30) W.push("Interface shear between blocks: a_u = 0 and λ_u = 30° are the tool's placeholders. Enter the values from the manufacturer's ASTM D6916 test report.");
    if (g.phi > 34) W.push('φ_f is more than 34°: behind modular walls, use it only with test data for the backfill (AASHTO LRFD Art. 3.11.5.9).');
    if (g0.bar || (g0.a && g0.a.ct_enable)) W.push('The barrier and the vehicular collision load are not applied to a block wall. A barrier behind it needs its own moment slab.');
    if (k.C.some((c, i) => i && c.w > k.C[i - 1].w + 1e-6)) W.push('A course is wider than the one below it. The part that overhangs is not counted in the contact width.');
    if (b.pad !== 'conc' && b.tp > 0 && b.tp < 6) W.push('The leveling pad is thinner than 6 in, the usual minimum.');
    return W;
  }
  window.RWBlock = { errors, geom, norm, delta, uniform, weights, soilOn, joints, warnings, NG, K_JT, FS, FSE };
})();
