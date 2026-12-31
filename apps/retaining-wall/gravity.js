/* apps/retaining-wall/gravity.js — mass-concrete gravity wall analysis for "Retaining Wall Designer.html" (window.RWGravity).
   Classic script, no DOM. GRAV (2026-12-22). One foot of wall; lb, ft, psf, pcf unless a name says otherwise (f'c psi, tf / loss in).

   calc(g, fn) -> result. fn holds the page's own coefficient functions (calcKa, calcKaCoulomb, calcK0, calcKp, heqAASHTO), so the
   gravity and the cantilever wall use the same ones. x is measured from the toe, y from the base.

   Method: part(yc, base) lists every unfactored load on the wall above the level yc (the base: yc = 0) as { id, type, V, x, H, y };
   a combination is a set of factors by load type; comb() sums them. Stability, bearing, the internal sections and the footing
   projections all use the same list. Load types: DC (concrete, barrier), EV (soil), EHh / EHv (earth thrust), ESh / ESv (surcharge q_s),
   LSh / LSv (AASHTO live-load surcharge), WAh / WAu (water, base uplift; V < 0), PD / PL (dead, live + snow reaction on top),
   dPE (ACI seismic increment), PAE (AASHTO total seismic thrust), IR (wall and soil inertia), CT (collision).

   PMBW (2026-12-31): with g.blk the same engine analyses a prefabricated modular block wall. block.js gives the courses, their weights, the
   wall friction, the leveling pad and the joint checks; BK below is its geometry (null for the mass-concrete wall). */
(function () {
  'use strict';
  const rad = d => d * Math.PI / 180;
  const PHI_PC = 0.60;      // plain concrete, ACI 318-19 Table 21.2.1
  const PHI_SF = 0.75;      // shear friction on a lift joint, ACI 318-19 Table 21.2.1 (shear)
  const NDIV = 10;          // internal sections: body bottom and every tenth of the body height

  /* area and centroid of a polygon [[x, y], …] (shoelace) */
  function poly(P) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length], c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; }
    return Math.abs(a) < 1e-12 ? { A: 0, x: P.length ? P[0][0] : 0, y: P.length ? P[0][1] : 0 } : { A: Math.abs(a) / 2, x: cx / (3 * a), y: cy / (3 * a) };
  }
  /* the part of a polygon with s·y >= s·yk (s = 1 above, -1 below) */
  function clipY(P, yk, s) {
    const out = [], in_ = p => s * (p[1] - yk) >= 0;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (in_(p)) out.push(p);
      if (in_(p) !== in_(q)) { const t = (yk - p[1]) / (q[1] - p[1]); out.push([p[0] + t * (q[0] - p[0]), yk]); } });
    return out;
  }
  /* Mononobe-Okabe active coefficient on a plane inclined w (deg) from vertical, soil above it (AASHTO App. A11 / ASCE 7 practice) */
  function kae(phi, theta, delta, beta, w) {
    const p = rad(phi), t = rad(theta), d = rad(delta), b = rad(beta), o = rad(w);
    const c = Math.cos(d + o + t), k = Math.cos(b - o), s = Math.sin(p - t - b);
    if (!(s > 0 && c > 0 && k > 0)) return null;
    return Math.cos(p - t - o) ** 2 / (Math.cos(t) * Math.cos(o) ** 2 * c * (1 + Math.sqrt(Math.sin(p + d) * s / (c * k))) ** 2);
  }
  /* linear pressure under a width b from a resultant V at xR from its front edge: full contact, or a triangle where |e| > b/6 */
  function press(V, xR, b) {
    const e = b / 2 - xR, ae = Math.abs(e);
    if (!(V > 0) || !(ae < b / 2)) return { e, ok: false, qf: 0, qb: 0, max: Infinity, len: 0 };
    if (ae <= b / 6 + 1e-12) { const qf = V / b * (1 + 6 * e / b), qb = V / b * (1 - 6 * e / b); return { e, ok: true, full: true, qf, qb, max: Math.max(qf, qb), len: b }; }
    const len = 3 * (b / 2 - ae), q = 2 * V / len;
    return { e, ok: true, full: false, qf: e > 0 ? q : 0, qb: e > 0 ? 0 : q, max: q, len };
  }
  /* shear and moment at the root of a projection of length L at the front (or heel) end of the base, from the pressure q above, exact (GRAVU,
     2026-12-23; was a 400-strip sum). q0, q1: pressure at the tip and at the root; len: loaded length. kind: 'trap' the whole projection;
     'tip' a triangle from the tip that ends inside it; 'root' a triangle that ends at the root side; 'line' the resultant V is outside the
     base at this end, so the most any soil pressure can do is a line reaction V at the tip (the limit of 'tip' as the contact length goes
     to 0; the cantilever wall does the same, RWPC); 'none'. */
  function pressCut(q, b, L, atHeel, V) {
    const near = atHeel ? q.e < 0 : q.e > 0, none = { V: 0, M: 0, q0: 0, q1: 0, len: 0, kind: 'none' };
    if (!q.ok) return near && V > 0 && L > 0 ? { V, M: V * L, q0: Infinity, q1: 0, len: 0, kind: 'line' } : none;
    const tz = (q0, q1) => ({ V: (q0 + q1) / 2 * L, M: q1 * L * L / 2 + (q0 - q1) * L * L / 3, q0, q1, len: L, kind: 'trap' }), qn = atHeel ? q.qb : q.qf, qo = atHeel ? q.qf : q.qb;
    if (q.full) return tz(qn, qn + (qo - qn) * L / b);
    if (near) return q.len >= L ? tz(qn, qn * (1 - L / q.len)) : { V: qn * q.len / 2, M: qn * q.len / 2 * (L - q.len / 3), q0: qn, q1: 0, len: q.len, kind: 'tip' };
    const t = q.len - (b - L); if (!(t > 0)) return none;
    const q1 = qo * t / q.len; return { V: q1 * t / 2, M: q1 * t * t / 6, q0: 0, q1, len: t, kind: 'root' };
  }

  function errorsOf(g) {
    const E = [], pos = (id, v, t) => { if (!(v > 0)) E.push([id, t + ' must be greater than 0.']); }, nn = (id, v, t) => { if (!(v >= 0)) E.push([id, t + ' must be 0 or greater.']); };
    if (g.blk) E.push(...window.RWBlock.errors(g));
    else { pos('grav_H', g.H, 'Wall height H'); pos('grav_bt', g.bt, 'Top width'); nn('grav_xf', g.xf, 'Front batter offset'); nn('grav_xb', g.xb, 'Back batter offset');
    nn('grav_tf', g.tf, 'Footing thickness'); nn('grav_Lt', g.Lt, 'Toe projection'); nn('grav_Lh', g.Lh, 'Heel projection'); nn('grav_Df', g.Df, 'Embedment in front');
      pos('fc', g.fc, "f'c"); }
    pos('gamma_c', g.gc, 'Concrete unit weight'); pos('gamma_s', g.gs, 'Soil unit weight');
    if (!(g.phi > 0 && g.phi < 90)) E.push(['phi', 'Soil friction angle φ_f must be greater than 0° and less than 90°.']);
    if (!(g.beta >= 0)) E.push(['beta', 'Backfill slope β must be 0 or greater.']);
    else if (g.beta >= g.phi) E.push(['beta', `Backfill slope β = ${g.beta}° must be less than the soil friction angle φ_f = ${g.phi}°.`]);
    if (!g.blk) {
    if (g.tf > 0 && g.tf / 12 >= g.H) E.push(['grav_tf', 'Footing thickness must be less than the wall height H (H includes the footing).']);
    if (!(g.tf > 0) && (g.Lt > 0 || g.Lh > 0)) E.push([g.Lt > 0 ? 'grav_Lt' : 'grav_Lh', 'A toe or heel projection needs a footing thickness.']);
    if (g.tf > 0 && g.tf <= 2 && (g.Lt > 0 || g.Lh > 0)) E.push(['grav_tf', 'Footing thickness must be more than 2 in (2 in is deducted for concrete cast against soil, ACI 318-19 §14.5.1.7).']);
    if (g.ep === 'coulomb' && g.Lh > 0) E.push(['grav_ep', 'Coulomb on the wall back needs no heel projection. With a heel, use Rankine on the vertical plane through the heel.']);
    if (g.ep === 'coulomb' && !(g.delta >= 0 && g.delta <= g.phi)) E.push(['grav_delta', 'Wall friction δ must be between 0 and the soil friction angle φ_f.']);
    nn('grav_loss', g.loss, 'Section loss'); if (g.loss / 12 >= g.bt) E.push(['grav_loss', 'Section loss must be less than the top width.']);
    if (g.tens === 'none') pos('grav_muj', g.muj, 'Joint friction μ');
    }
    if (g.water.on && g.gsat < g.gw) E.push(['gamma_sat', 'γ_sat is less than γ_w.']);
    if (!(g.kh >= 0)) E.push(['kh', 'k_h must be 0 or greater.']);
    if (!(g.kv < 1)) E.push(['kv', 'k_v must be less than 1.']);
    if (g.WL) E.push(['col_WL', 'A wind reaction on top is not supported for a gravity wall: enter 0.']);
    ['PD', 'PL', 'PS'].forEach(k => nn({ PD: 'col_DL', PL: 'col_LL', PS: 'col_SL' }[k], g[k], 'Load on top'));
    nn('q_sur', g.q, 'Surcharge q_s');
    if (g.mode === 'AASHTO') {
      const a = g.a; pos('aashto_eta', a.eta, 'η'); pos('aashto_phi_b', a.phi_b, 'φ_b'); nn('aashto_phi_tau', a.phi_tau, 'φ_τ'); nn('aashto_phi_ep', a.phi_ep, 'φ_ep');
      if (a.qn_mode === 'manual') pos('aashto_qR', a.qR, 'Factored bearing resistance'); else pos('qa', g.qa, 'Allowable bearing q_a');
      if (a.base_fric === 'manual' && !(a.delta_b > 0 && a.delta_b < 90)) E.push(['aashto_delta_b', 'Interface angle δ_b must be greater than 0° and less than 90°.']);
      if (a.ct_enable && !g.blk) { pos('aashto_ct_h', a.ct_h, 'Collision force'); pos('aashto_ct_wh', a.ct_wh, 'Collision length'); pos('aashto_ct_ljoint', a.ct_ljoint, 'Joint spacing'); pos('aashto_ct_ecc_div', a.ct_ecc_div, 'Eccentricity divisor'); pos('aashto_ct_phi', a.ct_phi, 'φ'); }
    } else { pos('qa', g.qa, 'Allowable bearing q_a'); pos('custom_mu', g.mu, 'Base friction μ'); }
    return E;
  }

  function calc(g, fn) {
    const E = errorsOf(g);
    if (E.length) return { gravity: true, g, fatal: true, inputErrors: E, errors: E.map(e => e[1]), warnings: [], checks: {} };
    const BK = g.blk ? window.RWBlock.geom(g) : null, g0 = g; if (BK) g = window.RWBlock.norm(g, BK);   // PMBW
    const isA = g.mode === 'AASHTO', a = g.a || {}, notes = [], warnings = [];
    /* ---------- geometry ---------- */
    const tf = g.tf / 12, H = g.H, Hb = H - tf, bb = g.xf + g.bt + g.xb, B = g.Lt + bb + g.Lh;
    const xT = g.Lt + g.xf + g.bt;                                   // back edge of the top
    const xF = y => g.Lt + g.xf * (y - tf) / Hb, xK = y => g.Lt + bb - g.xb * (y - tf) / Hb;   // front and back faces of the body
    const G = { tf, H, Hb, bb, B, xT, xBf: g.Lt, xBb: g.Lt + bb };
    const yw = g.water.on ? H - Math.max(0, g.water.d) : -1, wet = g.water.on && yw > 0;
    const tanb = Math.tan(rad(g.beta)), gsub = Math.max(0, g.gsat - g.gw);
    const seis = g.kh > 0, theta = Math.atan(g.kh / (1 - g.kv)) * 180 / Math.PI;
    const coul = g.ep === 'coulomb', rest = g.ep === 'atrest';
    /* live-load surcharge (AASHTO Art. 3.11.6.4.1), on the full wall height */
    let heq = 0; const lsOff = isA && a.ll_surcharge && a.heq_mode !== 'manual' && a.heq_dist > H / 2;
    if (isA && a.ll_surcharge && !lsOff) heq = a.heq_mode === 'manual' ? a.heq : fn.heqAASHTO(H, a.heq_dist, a.traffic_dir === 'perpendicular' ? 'perpendicular' : 'parallel');
    const qL = heq * g.gs;
    const Wbar = isA && g.bar ? g.bar.W : 0, hbar = isA && g.bar ? g.bar.h : 0;
    const xCol = g.colPos === 'front' ? g.Lt + g.xf : g.colPos === 'back' ? xT : g.Lt + g.xf + g.bt / 2;
    let moBad = false;

    /* ---------- unfactored loads on the wall above yc ---------- */
    function part(yc, base, j) {   // PMBW: j is the joint of a block wall (0 or none: the base)
      const L = [], y0 = Math.max(yc, tf), x2 = base ? B : BK ? BK.C[j].xb : xK(y0), x1 = base ? 0 : BK ? BK.C[j].xf : xF(y0);
      const add = (id, type, V, x, Hh, y, name) => { if (V || Hh) L.push({ id, type, V, x, H: Hh, y, name }); };
      if (base && tf > 0) add('ftg', 'DC', g.gc * B * tf, B / 2, 0, tf / 2, 'Footing');
      if (!BK) { const bd = poly([[xF(y0), y0], [xK(y0), y0], [xT, H], [g.Lt + g.xf, H]]); add('body', 'DC', g.gc * bd.A, bd.x, 0, bd.y, 'Wall body'); }
      if (Wbar) add('bar', 'DC', Wbar, g.Lt + g.xf + g.bt / 2 + g.bar.ecc / 12, 0, H + hbar / 2, 'Barrier');
      /* pressure plane */
      const w = coul ? Math.atan((x2 - xT) / (H - yc)) : 0, rise = coul ? 0 : (x2 - xT) * tanb, Hp = H - yc + rise;
      const dl = BK ? window.RWBlock.delta(g, BK, j || 0) : g.delta;
      const K = rest ? fn.calcK0(g.phi, 1, g.beta) : coul ? fn.calcKaCoulomb(g.phi, dl, g.beta, w * 180 / Math.PI) : fn.calcKa(g.phi, g.beta);
      const inc = coul ? rad(dl) + w : rad(g.beta);
      const hw = wet ? Math.max(0, yw - yc) : 0, ha = Hp - hw;
      /* PMBW: on the inclined plane of a block wall every lateral pressure keeps its vertical part, at the point of the plane where it acts */
      const ci = BK ? Math.cos(inc) : 1, si = BK ? Math.sin(inc) : 0, xAt = y => (BK ? x2 - y * Math.tan(w) : 0);
      if (BK) window.RWBlock.weights(add, g, BK, j || 0, w, yw);
      /* soil between the wall back and a vertical plane (none on the Coulomb plane, which is the wall back) */
      if (!coul && x2 - xT > 1e-9) {
        const S = [[xK(y0), y0], [x2, y0], [x2, H + (x2 - xT) * tanb], [xT, H]];
        const up = wet && yw > y0 ? poly(clipY(S, yw, 1)) : poly(S), dn = wet && yw > y0 ? poly(clipY(S, yw, -1)) : { A: 0 };
        if (up.A > 1e-9) add('soil', 'EV', g.gs * up.A, up.x, 0, up.y, 'Soil on the back');
        if (dn.A > 1e-9) add('soilw', 'EV', g.gsat * dn.A, dn.x, 0, dn.y, 'Soil on the back, below water');
      }
      const P1 = 0.5 * K * g.gs * ha * ha, P2 = K * g.gs * ha * hw, P3 = 0.5 * K * gsub * hw * hw, P = P1 + P2 + P3;
      const yP = P > 0 ? (P1 * (hw + ha / 3) + P2 * hw / 2 + P3 * hw / 3) / P : Hp / 3;
      add('EHh', 'EHh', 0, 0, P * Math.cos(inc), yP + yc, 'Earth thrust, horizontal');
      add('EHv', 'EHv', P * Math.sin(inc), x2 - yP * Math.tan(w), 0, 0, 'Earth thrust, vertical');
      add('ESh', 'ESh', K * g.q * Hp * si, xAt(Hp / 2), K * g.q * Hp * ci, yc + Hp / 2, 'Surcharge q_s, lateral');
      add('LSh', 'LSh', K * qL * Hp * si, xAt(Hp / 2), K * qL * Hp * ci, yc + Hp / 2, 'Live-load surcharge, lateral');
      if (!coul) { add('ESv', 'ESv', g.q * (x2 - xT), (x2 + xT) / 2, 0, 0, 'Surcharge q_s on the back'); add('LSv', 'LSv', qL * (x2 - xT), (x2 + xT) / 2, 0, 0, 'Live-load surcharge on the back'); }
      if (BK && g.blk.top) { const xt = BK.top.xf + BK.top.w / 2; add('ESv', 'ESv', g.q * BK.top.w, xt, 0, 0, 'Surcharge q_s on the top block'); add('LSv', 'LSv', qL * BK.top.w, xt, 0, 0, 'Live-load surcharge on the top block'); }
      add('WAh', 'WAh', BK ? 0.5 * g.gw * hw * hw * Math.tan(w) : 0, xAt(hw / 3), 0.5 * g.gw * hw * hw, yc + hw / 3, 'Water pressure');
      if ((base || BK) && hw > 0) { const tri = g.uplift === 'triangular', J = base ? null : BK.J[j - 1], x0 = J ? J.x0 : 0, b = J ? J.b : B; add('WAu', 'WAu', -(tri ? 0.5 : 1) * g.gw * hw * b, x0 + (tri ? 2 * b / 3 : b / 2), 0, 0, base ? 'Base uplift' : 'Uplift in the joint'); }
      add('PD', 'PD', g.PD, xCol, 0, 0, 'Dead reaction on top'); add('PL', 'PL', g.PL + g.PS, xCol, 0, 0, 'Live and snow reaction on top');
      /* seismic: Mononobe-Okabe on the same plane; inertia of the concrete and the soil on it */
      let S = null;
      if (seis) {
        const dE = coul ? dl : g.deltaMO, wd = w * 180 / Math.PI, KE = kae(g.phi, theta, dE, g.beta, wd), K0 = kae(g.phi, 0, dE, g.beta, wd);
        if (KE == null || K0 == null) moBad = true;
        else {
          const PAE = 0.5 * KE * g.gs * Hp * Hp * (1 - g.kv), PAs = 0.5 * K0 * g.gs * Hp * Hp, dPE = Math.max(0, PAE - PAs);
          const m = L.filter(l => l.type === 'DC' || l.type === 'EV'), W = m.reduce((s, l) => s + l.V, 0), yW = m.reduce((s, l) => s + l.V * l.y, 0) / W, PIR = g.kh * W;
          S = { KE, K0, dE, PAE, PAs, dPE, W, yW, PIR };
          if (isA) add('PAE', 'PAE', PAE * si, xAt(Hp / 3), PAE * ci, yc + Hp / 3, 'Total seismic earth thrust'); else add('dPE', 'dPE', dPE * si, xAt(0.6 * Hp), dPE * ci, yc + 0.6 * Hp, 'Seismic earth increment');   // GRAVU: only the one the code uses
          add('IR', 'IR', 0, 0, PIR, yW, 'Inertia of wall and soil');
          if (g.kv) add('IRv', 'IRv', -g.kv * W, m.reduce((s, l) => s + l.V * l.x, 0) / W, 0, 0, 'Vertical inertia of wall and soil');   // GRAVK (2026-12-23): k_v (positive upward) acts on the weights too, not only in P_AE
        }
      }
      if (isA && a.ct_enable) {
        const Ld = a.ct_dist === 'spread' ? Math.min(a.ct_ljoint, a.ct_wh + 2 * Math.min(Hb, H - yc)) : a.ct_ljoint;   // RVWB (2026-12-23): the 45° spread at this section (H − yc below the top); was the base length at every section
        add('CT', 'CT', 0, 0, a.ct_h * 1000 / Ld, H + a.ct_h_app / 12, 'Vehicular collision');
      }
      const Lo = BK ? L.map(l => (l.id === 'fill' ? Object.assign({}, l, { V: l.V * g.blk.share / 100, name: `Infill in the blocks, ${g.blk.share} %` }) : l)) : L;   // PMBW: the infill that counts against overturning
      return { yc, base: !!base, x1, x2, L, Lo, dl, K, w: w * 180 / Math.PI, inc: inc * 180 / Math.PI, Hp, hw, ha, P, P1, P2, P3, yP, S };
    }
    /* factored sums about the front edge x0 of the part */
    function comb(p, F, x0) {
      let V = 0, Hs = 0, Mv = 0, Mo = 0; const rows = [];
      p.L.forEach(l => { const k = F[l.type]; if (!k) return; V += k * l.V; Hs += k * l.H; Mv += k * l.V * (l.x - x0); Mo += k * l.H * (l.y - p.yc); rows.push({ l, k }); });
      return { V, H: Hs, Mv, Mo, xR: V > 0 ? (Mv - Mo) / V : NaN, rows, F };
    }

    const combO = (p, F, x0) => (BK ? comb({ L: p.Lo, yc: p.yc }, F, x0) : comb(p, F, x0));   // PMBW: overturning and eccentricity

    const P0 = part(0, true);
    if (moBad) { const m = `Mononobe-Okabe has no solution: φ − θ − β = ${(g.phi - theta - g.beta).toFixed(2)}° (θ = atan(k_h/(1 − k_v)) = ${theta.toFixed(2)}°) must be greater than 0. Reduce k_h or β, or raise φ.`; return { gravity: true, g: g0, fatal: true, inputErrors: [['kh', m]], errors: [m], warnings: [], checks: {} }; }
    /* PMBW: bearing at the bottom of the leveling pad, on the width the pad spreads to (bw, from xq); the mass-concrete wall: the base itself */
    const PB = BK ? { yc: -BK.tp, L: P0.L.concat(BK.Wp > 0 ? [{ id: 'pad', type: BK.conc ? 'DC' : 'EV', V: BK.Wp, x: B / 2, H: 0, y: -BK.tp / 2, name: 'Leveling pad' }] : []) } : P0, bw = BK ? BK.Bb : B, xq = BK ? -BK.spr : 0;
    const combB = F => (BK ? comb(PB, F, xq) : comb(P0, F, 0));
    const R = { gravity: true, blk: BK, bw, xq, isAASHTO: isA, g, inp: g, G, base: P0, heq, qL, lsOff, theta, wet, yw, warnings, notes, checks: {}, H, B, errors: [] };
    const chk = (k, label, dc, val, ref, tab, card) => { R.checks[k] = { label, ok: dc <= 1 + 1e-9, dc, val, ref, tab, card }; };
    const n = (x, d) => (isFinite(x) ? x.toFixed(d) : '∞');
    /* GRAVU: the resultant outside the base (or section): stated as such, not as an infinite pressure */
    const off = (c, b, what) => !(c.V > 0) ? 'no net vertical load' : `unstable: the resultant is ${c.xR < 0 ? n(-c.xR, 2) + ' ft in front of' : n(c.xR - b, 2) + ' ft behind'} the ${what}`;
    const Kp = fn.calcKp(g.phi), PpF = 0.5 * Kp * g.gs * g.Df * g.Df, Pp = g.passive ? PpF : 0;
    R.Kp = Kp; R.Pp = Pp; R.PpF = PpF;

    /* ---------- stability ---------- */
    let SC;   // strength combinations for the concrete: [name, factors]
    if (!isA) {
      const S = R.st = {}, one = { DC: 1, EV: 1, EHh: 1, EHv: 1, ESh: 1, ESv: 1, WAh: 1, WAu: 1, PD: 1, PL: 1 };
      const noTemp = Object.assign({}, one, { ESv: 0, PL: 0 });   // loads that may be absent do not resist
      S.svc = comb(P0, one, 0); S.res = comb(P0, noTemp, 0); S.resO = combO(P0, noTemp, 0); S.resB = combB(noTemp);   // PMBW: resO overturning, resB with the pad
      S.Mp = Pp * g.Df / 3; S.Ms = S.resO.Mv + S.Mp; S.Mo = S.svc.Mo;
      S.FOT = S.Mo > 0 ? S.Ms / S.Mo : Infinity; S.R = S.resB.V * g.mu + Pp; S.FSL = S.svc.H > 0 ? S.R / S.svc.H : Infinity;
      const OT = 'IBC 2018 §1807.2.3';
      chk('ot', 'Overturning', S.Ms > 0 ? 1.5 / S.FOT : Infinity, 'FS = ' + n(S.FOT, 2) + ' (≥ 1.5)', OT, 'stability', 'ot');
      chk('sliding', BK ? 'Sliding, pad on soil' : 'Sliding', S.R > 0 ? 1.5 / S.FSL : Infinity, 'FS = ' + n(S.FSL, 2) + ' (≥ 1.5)', OT, 'stability', 'sl');
      if (BK) { S.Rp = S.res.V * BK.mub + Pp; S.FSP = S.svc.H > 0 ? S.Rp / S.svc.H : Infinity; chk('slidingP', 'Sliding, blocks on pad', S.Rp > 0 ? 1.5 / S.FSP : Infinity, 'FS = ' + n(S.FSP, 2) + ' (≥ 1.5)', OT, 'stability', 'sl'); }
      /* GRAVK (2026-12-23): bearing and eccentricity also without the loads that may be absent; each check takes its larger case */
      const cse = (k, F) => { const co = combO(P0, F, 0), c = combB(F); return { k, co, c, e: B / 2 - co.xR, q: press(c.V, c.xR, bw) }; }, big = (L, f1) => L.reduce((u, v) => (f1(v) > f1(u) ? v : u)), aE = v => (v.co.V > 0 ? Math.abs(v.e) : Infinity), aQ = v => v.q.max;
      const temp = P0.L.some(l => l.type === 'ESv' || l.type === 'PL'), NT = 'without surcharge on the back, live and snow';
      S.cs = [cse('all service loads', one)]; if (temp) S.cs.push(cse(NT, noTemp));
      S.gE = big(S.cs, aE); S.gB = big(S.cs, aQ); S.q = S.gB.q; S.e = S.gE.e;
      const kE = g.eccACI === 'b6' ? 1 / 6 : g.eccACI === 'b4' ? 1 / 4 : null;
      if (kE) { S.eLim = kE * B; chk('ecc', 'Eccentricity', aE(S.gE) / S.eLim, '|e| = ' + n(Math.abs(S.e), 2) + ' ft (≤ ' + n(S.eLim, 2) + ' ft)', 'Limit chosen by the engineer (none in IBC 2018 / ACI 318-19)', 'stability', 'brg'); }
      chk('bearing', 'Bearing', S.q.max / g.qa, S.q.ok ? 'q_max = ' + n(S.q.max / 1000, 2) + ' ksf (≤ ' + n(g.qa / 1000, 2) + ' ksf)' : off(S.gB.c, bw, 'base'), 'IBC 2018 §1806.1, service loads', 'stability', 'brg');
      if (seis) {
        const fE = { dPE: 0.7, IR: 0.7, IRv: 0.7 }, iv = P0.L.find(l => l.type === 'IRv') || { V: 0, x: 0 };
        S.E = comb(P0, Object.assign({}, one, fE), 0); S.csE = [cse('all service loads + 0.7E', Object.assign({}, one, fE))]; if (temp) S.csE.push(cse(NT + ', + 0.7E', Object.assign({}, noTemp, fE)));
        S.gBE = big(S.csE, aQ); S.qE = S.gBE.q;
        S.dVE = 0.7 * iv.V; S.dME = 0.7 * iv.V * iv.x; S.MsE = S.Ms + S.dME; S.RE = Math.max(0, S.resB.V + S.dVE) * g.mu + Pp;   // GRAVK: the resistance with the weights reduced by 0.7k_v
        S.FOTE = S.MsE / S.E.Mo; S.FSLE = S.RE / S.E.H;
        chk('otE', 'Overturning, seismic', S.MsE > 0 ? 1.1 / S.FOTE : Infinity, 'FS = ' + n(S.FOTE, 2) + ' (≥ 1.1)', OT + ' Exception, 0.7E', 'stability', 'eq');
        chk('slidingE', BK ? 'Sliding, pad on soil, seismic' : 'Sliding, seismic', S.RE > 0 ? 1.1 / S.FSLE : Infinity, 'FS = ' + n(S.FSLE, 2) + ' (≥ 1.1)', OT + ' Exception, 0.7E', 'stability', 'eq');
        if (BK) { S.RPE = Math.max(0, S.res.V + S.dVE) * BK.mub + Pp; S.FSPE = S.RPE / S.E.H; chk('slidingPE', 'Sliding, blocks on pad, seismic', S.RPE > 0 ? 1.1 / S.FSPE : Infinity, 'FS = ' + n(S.FSPE, 2) + ' (≥ 1.1)', OT + ' Exception, 0.7E', 'stability', 'eq'); }
        chk('bearingE', 'Bearing, seismic', S.qE.max / g.qa, S.qE.ok ? 'q_max = ' + n(S.qE.max / 1000, 2) + ' ksf (≤ ' + n(g.qa / 1000, 2) + ' ksf)' : off(S.gBE.c, bw, 'base'), 'Service loads with 0.7E (ASCE 7-16 §2.4.5)', 'stability', 'eq');
      }
      if (BK) R.jt = window.RWBlock.joints(g, BK, { isA, part, comb, combO, one, noTemp, seis });
      const lat = { EHh: 1.6, ESh: 1.6, WAh: 1.6 };
      SC = [['1.2D + 1.6H', Object.assign({ DC: 1.2, EV: 1.2, EHv: 1.6, ESv: 1.6, PD: 1.2, PL: 1.6 }, lat)], ['0.9D + 1.6H', Object.assign({ DC: 0.9, EV: 0.9, EHv: 0.9, PD: 0.9 }, lat)]];
      if (seis) SC = SC.concat(SC.map(([k, F]) => [k + ' + 1.0E', Object.assign({}, F, { dPE: 1, IR: 1, IRv: 1 })]));
      SC.unshift(['1.4D + 1.6H', Object.assign({ DC: 1.4, EV: 1.4, EHv: 1.6, PD: 1.4 }, lat)]);   // GRAVK (2026-12-23): U = 1.4D (ACI 318-19 Eq. 5.3.1a) with the earth pressure at 1.6 (§5.3.8(a))
    } else {
      const S = R.lr = {}, eta = a.eta, em = Math.min(1, 1 / eta), gm = rest ? 1.35 : 1.5;
      const sc = (F, k) => Object.fromEntries(Object.entries(F).map(([t, v]) => [t, v * k]));
      const latS = sc({ EHh: gm, ESh: 1.5, LSh: 1.75, WAh: 1 }, eta);
      S.gm = gm; S.eta = eta; S.em = em;
      S.Fx = Object.assign(sc({ DC: 1.25, EV: 1.35, EHv: gm, ESv: 1.5, LSv: 1.75, PD: 1.25, PL: 1.75 }, eta), { WAu: em }, latS);
      S.Fn = Object.assign(sc({ DC: 0.9, EV: 1, ESv: 0.75 }, em), { WAu: eta, EHv: gm * eta }, latS);   // GRAVF (2026-12-23): the vertical part of the thrust takes the horizontal part's factor
      S.mx = comb(P0, S.Fx, 0); S.mn = comb(P0, S.Fn, 0); S.mnO = combO(P0, S.Fn, 0); S.mxB = combB(S.Fx); S.mnB = combB(S.Fn);   // PMBW: mnO eccentricity, mxB and mnB with the pad
      const f = a.base_fric; S.tan = f === 'full' ? Math.tan(rad(g.phi)) : f === 'precast' ? 0.8 * Math.tan(rad(g.phi)) : f === 'manual' ? Math.tan(rad(a.delta_b)) : Math.tan(rad(2 * g.phi / 3));
      S.db = f === 'full' ? g.phi : f === 'precast' ? Math.atan(S.tan) * 180 / Math.PI : f === 'manual' ? a.delta_b : 2 * g.phi / 3; S.fric = f === 'full' || f === 'precast' || f === 'manual' ? f : 'two_thirds';   // GRAVU: the base friction angle, for the worked steps
      S.fricTxt = f === 'full' ? 'tan φ_f' : f === 'precast' ? '0.8 tan φ_f' : f === 'manual' ? 'tan δ_b' : 'tan(⅔φ_f)';
      S.rock = a.ecc_limit === 'rock'; S.man = a.qn_mode === 'manual';
      S.qn = S.man ? a.qR / a.phi_b : 3 * g.qa; S.qR = S.man ? a.qR : a.phi_b * S.qn;
      const kE = { b6: 1 / 6, b4: 1 / 4, b3: 1 / 3, rock: 0.45 }[a.ecc_limit] || 0.25; S.eLim = kE * B; S.eTxt = { b6: 'B/6', b4: 'B/4', b3: 'B/3', rock: '0.45B' }[a.ecc_limit] || 'B/4';
      /* uniform over B' = B − 2|e| on soil (Eq. 11.6.3.2-1), linear on rock (-2, -3) */
      const qOf = c => { const e = bw / 2 - c.xR, Be = bw - 2 * Math.abs(e); if (!(c.V > 0) || !(Be > 0)) return { e, Be: 0, q: Infinity }; return { e, Be, q: S.rock ? press(c.V, c.xR, bw).max : c.V / Be }; };
      S.Rt = Math.max(0, a.phi_tau * S.mnB.V * S.tan); S.Rs = S.Rt + a.phi_ep * Pp; S.e = B / 2 - S.mnO.xR;
      S.qx = qOf(S.mxB); S.qi = qOf(S.mnB); S.gov = S.qi.q > S.qx.q ? 'Ia' : 'I'; S.q = Math.max(S.qi.q, S.qx.q);
      chk('sliding', BK ? 'Sliding, pad on soil' : 'Sliding', S.Rs > 0 ? S.mn.H / S.Rs : Infinity, 'ΣH = ' + n(S.mn.H / 1000, 2) + ' kip/ft (≤ ' + n(S.Rs / 1000, 2) + ' kip/ft)', 'AASHTO LRFD 10th Ed. Art. 10.6.3.4, Strength I', 'stability', 'sl');
      if (BK) { S.Rp = Math.max(0, g.blk.phit * S.mn.V * BK.mub) + a.phi_ep * Pp; chk('slidingP', 'Sliding, blocks on pad', S.Rp > 0 ? S.mn.H / S.Rp : Infinity, 'ΣH = ' + n(S.mn.H / 1000, 2) + ' kip/ft (≤ ' + n(S.Rp / 1000, 2) + ' kip/ft)', 'AASHTO LRFD 10th Ed. Art. 11.11.4.2, 10.6.3.4, Strength I', 'stability', 'sl'); }
      chk('ecc', 'Eccentricity', S.mnO.V > 0 ? Math.abs(S.e) / S.eLim : Infinity, '|e| = ' + n(Math.abs(S.e), 2) + ' ft (≤ ' + S.eTxt + ' = ' + n(S.eLim, 2) + ' ft)', 'AASHTO LRFD 10th Ed. Art. 11.6.3.3, Strength I', 'stability', 'ot');
      chk('bearing', 'Bearing', S.q / S.qR, isFinite(S.q) ? 'q_u = ' + n(S.q / 1000, 2) + ' ksf (≤ ' + n(S.qR / 1000, 2) + ' ksf)' : off(S.gov === 'Ia' ? S.mnB : S.mxB, bw, 'base'), 'AASHTO LRFD 10th Ed. Art. 11.6.3.2, Strength I (' + (S.gov === 'Ia' ? 'min' : 'max') + ')', 'stability', 'brg');
      SC = [['Strength I (max)', Object.assign({}, S.Fx, { WAu: 0 })], ['Strength I (min)', Object.assign({}, S.Fn, { WAu: 0 })]];
      const ee = (id, card, nm, list, eLim, ps, pb, ref) => {
        const cs = list.map(([k, F0, vert]) => { const c = comb(P0, F0, 0), co = combO(P0, F0, 0), cb1 = combB(Object.assign({}, F0, vert)), cb0 = combB(F0), cb = BK && qOf(cb0).q > qOf(cb1).q ? cb0 : cb1, Vb = cb0.V, pad = BK && c.V * BK.mub < Vb * S.tan, Vs = pad ? c.V : Vb, tn = pad ? BK.mub : S.tan; const Rr = Math.max(0, ps * Vs * tn) + ps * Pp, e = B / 2 - co.xR, q = qOf(cb);   // PMBW: Vs, tn = the weaker plane of the two, blocks on pad or pad on soil; cb = bearing with or without the live load and reactions on top, the larger pressure
          return { k, c, co, cb, Vs, tn, pad, R: Rr, e, q, dS: Rr > 0 ? c.H / Rr : Infinity, dE: co.V > 0 ? Math.abs(e) / eLim : Infinity, dB: q.q / (pb * S.qn) }; });
        const mx = f1 => cs.reduce((u, v) => (v[f1] > u[f1] ? v : u)), s = mx('dS'), e = mx('dE'), b = mx('dB');
        chk(id + 'S', nm + ': sliding', s.dS, 'ΣH = ' + n(s.c.H / 1000, 2) + ' kip/ft (≤ ' + n(s.R / 1000, 2) + ' kip/ft)', ref, 'stability', card);
        chk(id + 'E', nm + ': eccentricity', e.dE, '|e| = ' + n(Math.abs(e.e), 2) + ' ft (≤ ' + n(eLim, 2) + ' ft)', ref, 'stability', card);
        chk(id + 'B', nm + ': bearing', b.dB, isFinite(b.q.q) ? 'q = ' + n(b.q.q / 1000, 2) + ' ksf (≤ ' + n(pb * S.qn / 1000, 2) + ' ksf)' : off(b.cb, bw, 'base'), ref, 'stability', card);
        return { cs, eLim, ps, pb, qR: pb * S.qn, gS: s, gE: e, gB: b };
      };
      if (seis) {
        const gq = Math.min(1, Math.max(0, a.gamma_eq || 0)), SS = P0.S, PA = P0.P * Math.cos(rad(P0.inc));
        const b0 = { DC: 1, EV: 1, IRv: 1, ESh: 1, ESv: 1, LSh: gq, WAh: 1, WAu: 1 }, useE = 0.5 * SS.PAE * (BK ? Math.cos(rad(P0.inc)) : 1) > PA, eh = BK ? { EHh: 1, EHv: 1 } : { EHh: 1 }, v = { LSv: gq, PD: 1, PL: gq };   // vertical part of the thrust neglected (PMBW: kept for a block wall, whose plane is inclined)
        const c1 = Object.assign({}, b0, { PAE: 1, IR: 0.5 }), c2 = Object.assign({}, b0, useE ? { PAE: 0.5 } : eh, { IR: 1 });
        S.gq = gq; S.ee1 = ee('ee1', 'eq', 'Extreme Event I', [['P_AE + 0.5P_IR', c1, v], ['max(0.5P_AE, P_A) + P_IR', c2, v]], B * (1 / 3 + (0.4 - 1 / 3) * gq), 1, 0.8, 'AASHTO LRFD 10th Ed. Art. 11.6.5.1, 11.5.8');
        R.jx = [['EE I: P_AE + 0.5P_IR', c1, true], ['EE I: P_A + P_IR', Object.assign({}, b0, eh, { IR: 1 }), true], ['EE I: 0.5P_AE + P_IR', Object.assign({}, b0, { PAE: 0.5, IR: 1 }), true]];
        /* internal sections: case 2 uses the larger of the two thrusts at each level (both are listed) */
        [['EE I: P_AE + 0.5P_IR', c1], ['EE I: P_A + P_IR', Object.assign({}, b0, { EHh: 1, IR: 1 })], ['EE I: 0.5P_AE + P_IR', Object.assign({}, b0, { PAE: 0.5, IR: 1 })]].forEach(([k, F]) => SC.push([k, Object.assign({}, F, v, { WAu: 0 })]));
      }
      if (a.ct_enable) {
        const ge = a.ct_eh === 'full' ? 1 : 0, F = { CT: 1, DC: 1, EV: 1, EHh: ge, EHv: ge, ESh: ge, ESv: 1, LSh: 0.5, WAh: 1, WAu: 1 };
        S.gct = ge; S.ee2 = ee('ee2', 'ct', 'Extreme Event II', [['CT', F, { LSv: 0.5, PD: 1, PL: 0.5 }]], B / a.ct_ecc_div, a.ct_phi, Math.min(0.8, a.ct_phi), 'AASHTO LRFD 10th Ed. Art. 11.5.8, A13.2');
        SC.push(['EE II: CT with earth pressure', Object.assign({}, F, { EHh: 1, EHv: 1, ESh: 1, LSv: 0.5, PD: 1, PL: 0.5, WAu: 0 })]);
      }
      if (BK) R.jt = window.RWBlock.joints(g, BK, { isA, part, comb, combO, list: [['Strength I (max)', S.Fx], ['Strength I (min)', S.Fn]].concat(R.jx || []), kX: 1 / 3 + (0.4 - 1 / 3) * (S.gq || 0) });
      if (S.man && a.qR === 4950) warnings.push('Bearing: φ_b q_n = 4950 psf is the tool\'s default placeholder. Enter the factored bearing resistance from the geotechnical report.');
      if (lsOff) notes.push(`Live-load surcharge is not required: traffic is more than H/2 = ${n(H / 2, 2)} ft behind the wall (AASHTO LRFD 10th Ed. Art. 3.11.6.4.1).`);
    }
    R.SC = SC;
    if (BK) return blockChecks();

    /* PMBW: the joints between the blocks, in place of the concrete sections and the footing */
    function blockChecks() {
      const J = R.jt, at = q => `joint ${q.J.j}, ${n(H - q.J.y, 1)} ft below the top`, rS = isA ? 'AASHTO LRFD 10th Ed. Art. 11.11.4.1; ASTM D6916' : 'IBC 2018 §1807.2.3; ASTM D6916', rE = isA ? 'AASHTO LRFD 10th Ed. Art. 11.11.4.1, 11.6.3.3' : 'IBC 2018 §1807.2.3';
      [[J.S, J.E, '', false], [J.SX, J.EX, isA ? ', Extreme Event I' : ', seismic', true]].forEach(([s, e, sx, x]) => { if (!s) return; const id = x ? 'X' : '';
        chk('jtS' + id, 'Joints: sliding' + sx, s.dS, (isA ? 'ΣH = ' + n(s.c.H / 1000, 2) + ' kip/ft (≤ ' + n(s.R / 1000, 2) + ' kip/ft), ' : 'FS = ' + n(s.fs, 2) + ' (≥ ' + s.req + '), ') + at(s), rS, 'stem', 'jS' + id);
        chk('jtE' + id, (isA ? 'Joints: eccentricity' : 'Joints: overturning') + sx, e.dE, (isA ? '|e| = ' + n(Math.abs(e.e), 2) + ' ft (≤ ' + n(e.lim, 2) + ' ft), ' : 'FS = ' + n(e.fo, 2) + ' (≥ ' + e.req + '), ') + at(e), rE, 'stem', 'jE' + id); });
      warnings.push(...window.RWBlock.warnings(g, BK, g0), 'Global (slope) stability and settlement are not checked. Obtain them from the geotechnical engineer.');
      return R;
    }

    /* ---------- internal sections, plain concrete (ACI 318-19 Ch. 14) ---------- */
    const sf = Math.sqrt(g.fc), Ft = PHI_PC * 5 * sf, Fb = PHI_PC * 0.85 * g.fc, Fv = PHI_PC * 4 / 3 * sf, noT = g.tens === 'none';   // psi
    R.pc = { Ft, Fb, Fv, noT };
    const rows = [];
    for (let i = 0; i < NDIV; i++) {
      const yc = tf + Hb * i / NDIV, p = part(yc, false), x0 = p.x1 + g.loss / 12, b = p.x2 - x0;
      SC.forEach(([k, F]) => {
        const c = comb(p, F, x0), hi = b * 12, A = 12 * hi, Sm = 12 * hi * hi / 6, e = b / 2 - c.xR, M = Math.abs(c.V * e) * 12;
        const lc = 2 * (H - yc) * 12, sl = 1 - (lc / (32 * hi)) ** 2, Pn = 0.6 * g.fc * A * sl;
        const o = { i, y: yc, z: H - yc, b, k, F, p, V: c.V, H: c.H, xR: c.xR, e, M, A, Sm, sl, Pn, Mo: c.Mo, Mv: c.Mv };
        if (!noT) {
          o.ft = M / Sm - c.V / A; o.dT = Math.max(0, o.ft) / Ft;
          o.dC = sl > 0 ? M / (PHI_PC * 0.85 * g.fc * Sm) + c.V / (PHI_PC * Pn) : Infinity;
          o.vu = c.H / A; o.dV = o.vu / Fv;
        } else {
          const q = press(c.V, c.xR, b); o.q = q; o.fcmax = q.max / 144; o.dT = 0; o.dC = q.ok && sl > 0 ? Math.max(o.fcmax / Fb, c.V / (PHI_PC * Pn)) : Infinity;
          const vf = PHI_SF * g.muj * c.V, vc = Fv * 12 * q.len * 12; o.Vf = vf; o.Vc = vc; o.dV = q.ok ? c.H / Math.min(vf, vc) : Infinity;
        }
        rows.push(o);
      });
    }
    const top = key => rows.reduce((u, v) => (v[key] > u[key] ? v : u));
    R.rows = rows; R.sec = { T: top('dT'), C: top('dC'), V: top('dV') };
    const at = o => 'z = ' + n(o.z, 1) + ' ft';
    if (!noT) chk('secT', 'Wall: tension', R.sec.T.dT, 'f_t = ' + n(Math.max(0, R.sec.T.ft), 1) + ' psi (≤ ' + n(Ft, 1) + ' psi), ' + at(R.sec.T), 'ACI 318-19 Table 14.5.4.1', 'stem', 'sT');
    chk('secC', 'Wall: compression', R.sec.C.dC, !isFinite(R.sec.C.dC) ? (R.sec.C.sl > 0 ? off(R.sec.C, R.sec.C.b, 'section') : 'too slender: l_c is more than 32h') + ', ' + at(R.sec.C) : noT ? 'f_c = ' + n(R.sec.C.fcmax, 0) + ' psi (≤ ' + n(Fb, 0) + ' psi), ' + at(R.sec.C) : 'interaction ' + n(R.sec.C.dC, 3) + ', ' + at(R.sec.C), noT ? 'No tension; ACI 318-19 §14.5.3, §14.5.6' : 'ACI 318-19 Table 14.5.4.1', 'stem', 'sC');
    chk('secV', 'Wall: shear', R.sec.V.dV, !isFinite(R.sec.V.dV) ? off(R.sec.V, R.sec.V.b, 'section') + ', ' + at(R.sec.V) : noT ? 'V_u = ' + n(R.sec.V.H / 1000, 2) + ' kip/ft (≤ ' + n(Math.min(R.sec.V.Vf, R.sec.V.Vc) / 1000, 2) + '), ' + at(R.sec.V) : 'v_u = ' + n(R.sec.V.vu, 1) + ' psi (≤ ' + n(Fv, 1) + ' psi), ' + at(R.sec.V), noT ? 'ACI 318-19 §22.9.4' : 'ACI 318-19 Table 14.5.5.1(a)', 'stem', 'sV');

    /* ---------- footing projections, plain concrete ---------- */
    if (tf > 0 && (g.Lt > 0 || g.Lh > 0)) {
      const h = g.tf - 2, Sm = 12 * h * h / 6, Mc = Ft * Sm / 12, Vc = Fv * 12 * h;   // lb-ft, lb per ft of wall
      const f = R.ftg = { h, Sm, Mc, Vc };
      const side = heel => {
        const Lp = heel ? g.Lh : g.Lt, out = [];
        SC.forEach(([k, F]) => {
          const c = comb(P0, F, 0), q = press(c.V, c.xR, B), wD = g.gc * tf, kv = (F.IRv || 0) * g.kv;   // GRAVK: k_v lightens the weights here too
          if (!heel) {
            const M = pressCut(q, B, Lp, false, c.V), s = Math.max(0, Lp - h / 12), Vc_ = pressCut(q, B, s, false, c.V), Vq = s > 0 ? Vc_.V : 0, kD = (/^1\.4D/.test(k) ? F.DC : Math.min(0.9, F.DC)) - kv, self = kD * wD;
            const Mu = M.M - self * Lp * Lp / 2, Vu = Math.max(0, Vq - self * s);
            out.push({ k, c, q, cut: M, cutV: Vc_, Mu, Vu, s, kD, self, Mq: M.M, Vq, dM: Math.abs(Mu) / Mc, dV: Vu / Vc });
          } else {
            const xb = G.xBb, gr = x => H + (x - xT) * tanb, S = [[xb, tf], [B, tf], [B, gr(B)], [xb, gr(xb)]], sp = wet && yw > tf;
            const u = poly(sp ? clipY(S, yw, 1) : S), d = sp ? poly(clipY(S, yw, -1)) : { A: 0, x: 0 };
            const Ws = g.gs * u.A + g.gsat * d.A, Ms = g.gs * u.A * (u.x - xb) + g.gsat * d.A * (d.x - xb);
            const ev = P0.L.find(l => l.id === 'EHv'), Pv = ev ? (F.EHv || 0) * ev.V : 0, kEV = F.EV - kv, kD = F.DC - kv, w = kD * wD + (F.ESv || 0) * g.q + (F.LSv || 0) * qL;
            const Vd = kEV * Ws + w * Lp + Pv, Md = kEV * Ms + w * Lp * Lp / 2 + Pv * Lp;
            const r = pressCut(q, B, Lp, true, g.heelRelief ? c.V : 0), rl = g.heelRelief ? r : { V: 0, M: 0, q0: 0, q1: 0, len: 0, kind: 'off' }, Mu = Md - rl.M, Vu = Math.abs(Vd - rl.V);
            out.push({ k, c, q, cut: rl, Mu, Vu, Ws, Ms, kEV, kD, wD, qs: (F.ESv || 0) * g.q + (F.LSv || 0) * qL, w, Pv, Vd, Md, Vr: rl.V, Mr: rl.M, dM: Math.abs(Mu) / Mc, dV: Vu / Vc });
          }
        });
        const mx = z => out.reduce((x, y) => (y[z] > x[z] ? y : x)); return { L: Lp, out, M: mx('dM'), V: mx('dV') };
      };
      const put = (id, nm, s) => {
        chk(id + 'M', nm + ': flexure', s.M.dM, 'M_u = ' + n(s.M.Mu / 1000, 2) + ' (≤ ' + n(Mc / 1000, 2) + ' kip-ft/ft)', 'ACI 318-19 §14.5.2.1(a)', 'footing', id);
        chk(id + 'V', nm + ': shear', s.V.dV, 'V_u = ' + n(s.V.Vu / 1000, 2) + ' (≤ ' + n(Vc / 1000, 2) + ' kip/ft)', 'ACI 318-19 Table 14.5.5.1(a)', 'footing', id);
      };
      if (g.Lt > 0) { f.toe = side(false); put('toe', 'Toe', f.toe); }
      if (g.Lh > 0) { f.heel = side(true); put('heel', 'Heel', f.heel); }
    }

    /* ---------- notes and warnings ---------- */
    if (g.fc < 2500) warnings.push(g.use === 'existing' ? `f'c = ${g.fc} psi is below 2500 psi, the minimum for structural concrete (ACI 318-19 Table 19.2.1.1). Confirm the strength from cores.` : `f'c = ${g.fc} psi is below the 2500 psi minimum for structural concrete (ACI 318-19 Table 19.2.1.1).`);
    if (tf > 0 && g.tf < 8) warnings.push('Footing thickness is less than 8 in, the minimum for plain concrete footings (ACI 318-19 §14.3.2.1).');
    if (seis) warnings.push('Seismic: ACI 318-19 §14.1.4 limits plain concrete in Seismic Design Categories D, E and F. Confirm it is permitted for this wall.');
    warnings.push('Global (slope) stability and settlement are not checked. Obtain them from the geotechnical engineer.');
    return R;
  }
  window.RWGravity = { calc, _t: { poly, clipY, kae, press, pressCut }, PHI_PC, PHI_SF, NDIV };
})();
