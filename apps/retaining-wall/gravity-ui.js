/* apps/retaining-wall/gravity-ui.js — inputs, result tabs and report of the mass-concrete gravity wall in "Retaining Wall Designer.html"
   (window.RWGravityUI). Classic script; the calculation is apps/retaining-wall/gravity.js. GRAV (2026-12-22).
   One report model (shared/report.js format) feeds the tabs and the Report, so every value is worked once and shown the same in both. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const N = (x, d) => (typeof x === 'number' && isFinite(x) ? (Math.abs(x) < 0.5 * Math.pow(10, -d) ? 0 : x).toFixed(d) : '∞');
  const K = x => N(x / 1000, 2);   // lb -> kip
  /* saved only when changed (RWLS_DEF): a cantilever project saves exactly as before */
  const DEF = { wall_type: 'cantilever', grav_use: 'new', grav_H: '10', grav_bt: '1.5', grav_xf: '0.5', grav_xb: '3', grav_tf: '18', grav_Lt: '1', grav_Lh: '0.5', grav_Df: '2',
    grav_ep: 'rankine', grav_delta: '20', grav_tens: 'code', grav_muj: '0.6', grav_loss: '0' };
  const HIDE_ID = ['fy', 'cov_stem', 'cov_ftg', 'coh', 'use_shear_key', 'dk', 'key_bk', 'aci_ftg_nolams', 'yl_enable', 'yl_loc', 'yl_Mb', 'yl_Mw', 'yl_Mc'];
  const HIDE_SEC = ['sec-geom', 'sec-fnd', 'sec-vh', 'sec-ep', 'sec-cd'], HIDE_TAB = ['piles', 'rebar', 'diagram', 'threed', 'drawings'];
  const on = () => !!($('wall_type') && $('wall_type').value === 'gravity');

  function init() {
    HIDE_ID.forEach(id => { const e = $(id), w = e && (e.closest('.ig') || e.closest('.ck-row')); if (w) w.classList.add('canti-only'); });
    HIDE_SEC.forEach(id => { const e = $(id), h = document.querySelector(`.sec-hd[data-target="${id}"]`); [e, h].forEach(x => x && x.classList.add('canti-only')); });
    const ho = document.querySelectorAll('#rwHo .rwHoRow'); ho.forEach(x => { if (/Pile Designer/.test(x.textContent)) x.classList.add('canti-only'); });
    $('itab-rebar').classList.add('canti-only');
    document.querySelectorAll('.ipane-next[data-goto="rebar"]').forEach(b => b.classList.add('canti-only'));
    const hk = $('hint_key_pp'); if (hk) hk.classList.add('canti-only');
    HIDE_TAB.forEach(t => { const b = document.querySelector(`.tab-btn[data-tab="${t}"]`); if (!b) return; b.classList.add('canti-only'); });
    const st = document.createElement('style');
    st.textContent = 'body.rw-grav .canti-only,body.rw-grav .canti-only + .spPopBtn{display:none!important}body:not(.rw-grav) .grav-only{display:none!important}'
      + '.gw-st{display:grid;grid-template-columns:minmax(150px,1fr) minmax(0,2.4fr) minmax(90px,auto);gap:4px 14px;padding:8px 0;border-bottom:1px solid #edf0ec;align-items:center}.gw-st:last-child{border-bottom:none}'
      + '.gw-st .d{font-size:12.5px;color:var(--text-dim)}.gw-st .d small{display:block;color:var(--muted);font-size:11px}.gw-st .m{overflow-x:auto;overflow-y:hidden;padding:3px 0;position:relative}.gw-st .v{font-weight:650;text-align:right;white-space:nowrap}'
      + '.gw-st .nt{grid-column:1/-1;font-size:12px;color:var(--muted)}.gw-w{overflow-x:auto}.gw-w .tbl td,.gw-w .tbl th{white-space:nowrap}.gw-cap{font-size:12px;color:var(--muted);margin:8px 0 4px}.gw-ng{color:var(--fail)}.gw-ok{color:var(--pass)}'
      + '.gw-fig svg{width:100%;height:auto;max-height:520px;display:block}.gw-nt{font-size:12.5px;color:var(--text-dim);margin:8px 0}'
      + '@media (max-width:700px){.gw-st{grid-template-columns:minmax(0,1fr)}.gw-st .v{text-align:left}}';
    document.head.appendChild(st);
  }

  function inputs() {
    const raw = id => { const e = $(id); return e ? String(e.value).trim() : ''; }, v = id => (raw(id) === '' ? NaN : Number(raw(id))), v0 = id => (raw(id) === '' ? 0 : Number(raw(id))), c = id => !!($(id) && $(id).checked), s = id => ($(id) || {}).value;
    const p = getInputs(), Ld = v('col_Ldist') > 0 ? v('col_Ldist') : NaN, any = [p.col_DL, p.col_LL, p.col_SL].some(x => x), k = x => (any ? x * 1000 / Ld : 0);
    let d = p.wt_depth, wOn = p.incl_hydro && p.wt_depth > 0;
    if (p.wt_mode === 'elev') { d = p.el_tow - p.el_gw; wOn = p.incl_hydro && isFinite(d); d = Math.max(0, d); }
    return { mode: p.basis === 'AASHTO' ? 'AASHTO' : 'ACI', use: s('grav_use'), H: v('grav_H'), bt: v('grav_bt'), xf: v0('grav_xf'), xb: v0('grav_xb'), tf: v0('grav_tf'), Lt: v0('grav_Lt'), Lh: v0('grav_Lh'), Df: v0('grav_Df'),
      ep: s('grav_ep'), delta: v0('grav_delta'), tens: s('grav_tens'), muj: v('grav_muj'), loss: v0('grav_loss'),
      fc: v('fc'), gc: v('gamma_c'), gs: v('gamma_s'), gsat: p.gamma_sat, gw: p.gamma_w, phi: v('phi'), beta: v0('beta'), q: v0('q_sur'), qa: v('qa'), mu: p.mu, eccACI: p.aci_ecc_limit,
      water: { on: wOn, d }, uplift: p.uplift_mode, passive: p.inclPassive, kh: v0('kh'), kv: v0('kv'), deltaMO: v0('delta_mo'),
      PD: k(p.col_DL), PL: k(p.col_LL), PS: k(p.col_SL), WL: p.col_WL, colPos: p.col_pos, heelRelief: p.heel_basis === 'std',
      bar: p.bar_enable && p.bar_h > 0 ? { h: p.bar_h, W: p.bar_mode === 'geom' ? p.gamma_c * p.bar_t / 12 * p.bar_h : p.bar_w, ecc: p.bar_ecc } : null, a: p.aashto };
  }

  /* ---------- the report model ---------- */
  const T = { DC: 'DC', EV: 'EV', EHh: 'EH (horiz.)', EHv: 'EH (vert.)', ESh: 'ES (lateral)', ESv: 'ES (vert.)', LSh: 'LS (lateral)', LSv: 'LS (vert.)', WAh: 'WA (lateral)', WAu: 'WA (uplift)', PD: 'P dead', PL: 'P live, snow', dPE: 'ΔP_E', PAE: 'P_AE', IR: 'P_IR', CT: 'CT' };
  function steps(items) { return { type: 'steps', scope: '', steps: items.filter(Boolean).map(o => SharedSteps.step(o)) }; }
  const cellN = t => ({ t, n: true });
  function combTable(caption, L) {   // L: [[name, comb, B, x0?]…]
    return { type: 'table', wide: true, caption, head: ['Combination', 'ΣV (lb/ft)', 'ΣH (lb/ft)', 'M_r (lb-ft/ft)', 'M_o (lb-ft/ft)', 'x̄ (ft)', 'e (ft)'], rows: L.map(([k, c, b]) => [k, cellN(N(c.V, 0)), cellN(N(c.H, 0)), cellN(N(c.Mv, 0)), cellN(N(c.Mo, 0)), cellN(N(c.xR, 3)), cellN(N(b / 2 - c.xR, 3))]) };
  }
  function facTable(L) {
    const ty = Object.keys(T).filter(t => L.some(([, F]) => F[t]));
    return { type: 'table', wide: true, caption: 'Load factors by combination (including η where it applies)', head: ['Combination', ...ty.map(t => T[t])], rows: L.map(([k, F]) => [k, ...ty.map(t => cellN(F[t] ? N(F[t], 2) : '—'))]) };
  }

  function model(r) {
    const g = r.g, G = r.G, p = r.base, A = r.isAASHTO, a = g.a, S = A ? r.lr : r.st, secs = [], AA = s => 'AASHTO LRFD 10th Ed. ' + s, coul = g.ep === 'coulomb', rest = g.ep === 'atrest';
    /* summary */
    const ks = Object.entries(r.checks), nf = ks.filter(([, c]) => !c.ok).length;
    secs.push({ title: 'Design summary', tab: 'overview', subs: [{ id: 'sum', title: nf ? `Checks: ${nf} of ${ks.length} fail` : `Checks: all ${ks.length} pass`, items: [{ type: 'figure', svg: figure(r), caption: 'Wall section with the unfactored earth and water pressures and the base pressure of the governing bearing case (to scale; pressures not to a common scale).' },
      { type: 'table', wide: true, head: ['Check', 'Result', 'D/C', 'Status', 'Basis', 'Worked in'], rows: ks.map(([, c]) => ({ cells: [c.label, c.val, cellN(N(c.dc, 2)), { t: c.ok ? 'PASS' : 'FAIL', cls: c.ok ? 'ok' : 'ng' }, c.ref, { t: '', key: 'gw-' + c.card, go: [c.tab, c.card] }], cls: c.ok ? '' : 'gov' })) }] }] });
    /* basis */
    const kv = [['Wall', (g.use === 'existing' ? 'Existing' : 'New') + ' mass-concrete gravity wall'], ['Height H (with footing)', N(g.H, 2) + ' ft'], ['Top width / base of body', N(g.bt, 2) + ' ft / ' + N(G.bb, 2) + ' ft'], ['Batter offset, front / back', N(g.xf, 2) + ' ft / ' + N(g.xb, 2) + ' ft'],
      ['Footing thickness, toe, heel', N(g.tf, 1) + ' in, ' + N(g.Lt, 2) + ' ft, ' + N(g.Lh, 2) + ' ft'], ['Embedment in front', N(g.Df, 2) + ' ft'], ["f'c, γ_c", N(g.fc, 0) + ' psi, ' + N(g.gc, 0) + ' pcf'], ['Section loss (front face)', N(g.loss, 1) + ' in'],
      ['Backfill γ_s, γ_sat, φ, β', `${N(g.gs, 0)} pcf, ${N(g.gsat, 0)} pcf, ${N(g.phi, 1)}°, ${N(g.beta, 1)}°`], ['Surcharge q_s', N(g.q, 0) + ' psf'], ['Water', r.wet ? N(g.water.d, 2) + ' ft below the top, ' + g.uplift + ' uplift' : 'none'],
      ['Seismic k_h, k_v', N(g.kh, 3) + ', ' + N(g.kv, 3)], ['Reactions on top, D / L / S', `${N(g.PD, 0)} / ${N(g.PL, 0)} / ${N(g.PS, 0)} lb/ft`]];
    if (A) kv.push(['Live-load surcharge h_eq', N(r.heq, 2) + ' ft'], ['η, φ_τ, φ_ep, φ_b', [a.eta, a.phi_tau, a.phi_ep, a.phi_b].map(x => N(x, 2)).join(', ')], ['Barrier', g.bar ? N(g.bar.W, 0) + ' lb/ft' : 'none']); else kv.push(['Allowable bearing q_a', N(g.qa, 0) + ' psf'], ['Base friction μ', N(g.mu, 3)]);
    const as = [
      'The analysis is for one foot of a long wall. The backfill grade starts at the back edge of the wall top.',
      coul ? 'Coulomb active pressure acts on the straight plane from the bottom back corner to the back edge of the top. The thrust is inclined at δ plus the plane\'s slope from vertical.' : (rest ? 'At-rest pressure (K₀ = 1 − sin φ)' : 'Rankine active pressure') + ' acts on a vertical plane through the back edge of the section considered, parallel to the backfill slope. Soil between that plane and the wall counts as weight.',
      rest && g.beta > 0 ? 'K₀ is for level ground: it is not increased for the backfill slope.' : null,
      'The lateral surcharge pressure is taken as fully horizontal. Water pressure on a battered back has no vertical component (conservative).',
      g.passive ? 'Passive pressure in front counts in sliding' + (A ? '.' : ' and overturning.') + ' The soil in front must stay in place.' : 'Passive pressure in front is neglected.',
      A ? 'Strength I is checked with maximum and minimum permanent load factors (Tables 3.4.1-1, 3.4.1-2). The vertical part of the earth thrust takes the same factor as the horizontal part in both, as one force. Loads on top of the wall count only where they increase the bearing pressure.' : 'Surcharge on the back and live or snow reactions are left out of the resistance to overturning and sliding, and included in the bearing check.',
      A ? 'AASHTO LRFD has no strength provisions for unreinforced mass-concrete walls. The concrete is checked with ACI 318-19 Chapter 14 strengths and φ = 0.60, using the AASHTO factored loads. The same φ is used in the extreme events.' : 'The concrete is structural plain concrete, ACI 318-19 Chapter 14, φ = 0.60 (Table 21.2.1).',
      g.tens === 'none' ? `Concrete tension is neglected at every section. The pressure block is linear, its peak is limited to 0.60(0.85f'c), and shear is limited by joint friction μ = ${N(g.muj, 2)} and the concrete in contact.` : 'Concrete tension up to φ5√f\'c is relied on, so lift joints must be bonded. Choose "No tension" for unbonded lift joints or deteriorated concrete.',
      'Axial strength uses an effective length of twice the height above the section, as for a free-standing cantilever. Soil in front of the wall is neglected in the section checks, and water pressure inside joints is not included.',
      g.loss > 0 ? 'The section loss is taken off the front face for concrete strength only. Weights and stability use the full section.' : null,
      g.tf > 0 && (g.Lt > 0 || g.Lh > 0) ? 'Toe and heel are plain-concrete cantilevers with 2 in deducted from the thickness (§14.5.1.7). Toe shear is taken at h from the wall face and heel shear at the face. ' + (g.heelRelief ? 'Bearing under the heel relieves its load.' : 'No relief from bearing is taken under the heel.') : null,
      g.kh > 0 ? (A ? 'Extreme Event I uses P_AE at a third of the height, neglects its vertical component, and combines it with inertia per Art. 11.6.5.1.' : 'The seismic load E is the Mononobe-Okabe increment at 0.6 of the height plus the full inertia of the wall and the soil on it. Service checks use 0.7E; the eccentricity limit applies to the static case only.') + ' Inertia of reactions on top is not included.' : null,
      A && a.ct_enable ? 'Extreme Event II: ' + (S.gct ? 'earth pressure acts with the collision.' : 'earth pressure is left out of the stability check (MassDOT §3.3.2.4) and included in the section checks.') + ' The strength of the barrier and its anchorage is not checked.' + (a.ct_dist === 'spread' ? ' The 45° spread is min(L_joint, L_t + 2z) at each section, z being the depth below the wall top.' : '') : null,   // RVWB
      g.use === 'existing' ? 'Existing wall: the criteria are those for new design. Use measured dimensions and a concrete strength from cores or records.' : null].filter(Boolean);
    secs.push({ title: 'Input and assumptions', tab: 'overview', subs: [{ id: 'inp', title: 'Input', items: [{ type: 'kv', rows: kv }] }, { id: 'asm', title: 'Assumptions', items: as.map(t => ({ type: 'note', text: t })) }] });

    /* loads */
    const s1 = [
      { id: 'B', label: 'Base width', sym: 'B', eq: 'L_{t} + x_{f} + b_{t} + x_{b} + L_{h}', sub: [g.Lt, g.xf, g.bt, g.xb, g.Lh].map(x => N(x, 2)).join(' + '), value: G.B, unit: 'ft', d: 3 },
      coul ? { id: 'w', label: 'Slope of the pressure plane from vertical', sym: '\\omega', eq: '\\tan^{-1}\\frac{x_{b}}{H}', sub: `\\tan^{-1}\\frac{${N(g.xb, 3)}}{${N(g.H, 3)}}`, value: p.w, unit: '{}^{\\circ}', d: 2 }
        : { id: 'Hp', label: 'Height of the pressure plane at the heel', sym: 'H^{\\prime}', eq: 'H + (B \\minus x_{T})\\tan\\beta', sub: `${N(g.H, 3)} + (${N(G.B, 3)} \\minus ${N(G.xT, 3)})\\tan ${N(g.beta, 1)}^{\\circ}`, value: p.Hp, unit: 'ft', d: 3, note: 'x_T: back edge of the wall top, from the toe.' },
      coul ? { id: 'K', label: 'Coulomb active coefficient (θ = 90° − ω)', sym: 'K_{a}', eq: '\\frac{\\sin^{2}(\\theta + \\phi)}{\\Gamma\\sin^{2}\\theta\\,\\sin(\\theta \\minus \\delta)}', sub: (() => { const R = Math.PI / 180, th = 90 - p.w, q = Math.sqrt(Math.sin((g.phi + g.delta) * R) * Math.sin((g.phi - g.beta) * R) / (Math.sin((th - g.delta) * R) * Math.sin((th + g.beta) * R))); return `\\frac{\\sin^{2}(${N(th + g.phi, 2)}^{\\circ})}{${N((1 + q) ** 2, 4)}\\,\\sin^{2}(${N(th, 2)}^{\\circ})\\,\\sin(${N(th - g.delta, 2)}^{\\circ})}`; })(), value: p.K, d: 4, ref: AA('Eq. 3.11.5.3-1'), note: 'Γ = [1 + √(sin(φ + δ) sin(φ − β) / (sin(θ − δ) sin(θ + β)))]²  (Eq. 3.11.5.3-2)' }
        : rest ? { id: 'K', label: 'At-rest coefficient', sym: 'K_{0}', eq: '1 \\minus \\sin\\phi', sub: `1 \\minus \\sin ${N(g.phi, 1)}^{\\circ}`, value: p.K, d: 4, ref: AA('Eq. 3.11.5.2-1') }
          : g.beta > 0 ? { id: 'K', label: 'Rankine active coefficient, sloping backfill', sym: 'K_{a}', eq: '\\cos\\beta\\frac{\\cos\\beta \\minus \\sqrt{\\cos^{2}\\beta \\minus \\cos^{2}\\phi}}{\\cos\\beta + \\sqrt{\\cos^{2}\\beta \\minus \\cos^{2}\\phi}}', sub: (() => { const cb = Math.cos(g.beta * Math.PI / 180), q = Math.sqrt(cb * cb - Math.cos(g.phi * Math.PI / 180) ** 2); return `${N(cb, 4)}\\cdot\\frac{${N(cb, 4)} \\minus ${N(q, 4)}}{${N(cb, 4)} + ${N(q, 4)}}`; })(), value: p.K, d: 4 }
            : { id: 'K', label: 'Rankine active coefficient', sym: 'K_{a}', eq: '\\tan^{2}(45^{\\circ} \\minus \\frac{\\phi}{2})', sub: `\\tan^{2}(45^{\\circ} \\minus \\frac{${N(g.phi, 1)}^{\\circ}}{2})`, value: p.K, d: 4 },
      r.wet ? { id: 'hw', label: 'Water height above the base', sym: 'h_{w}', eq: 'H \\minus d_{w}', sub: `${N(g.H, 2)} \\minus ${N(g.water.d, 2)}`, value: p.hw, unit: 'ft', d: 3 } : null,
      p.hw > 0 ? { id: 'P', label: 'Earth thrust (h_a dry height; γ′ = γ_sat − γ_w)', sym: 'P', eq: "\\frac{K\\gamma_{s}h_{a}^{2}}{2} + K\\gamma_{s}h_{a}h_{w} + \\frac{K\\gamma^{\\prime}h_{w}^{2}}{2}", sub: `${N(p.P1, 0)} + ${N(p.P2, 0)} + ${N(p.P3, 0)}`, value: p.P, unit: 'lb/ft', d: 0, note: `h_a = ${N(p.ha, 3)} ft, γ′ = ${N(g.gsat - g.gw, 1)} pcf` }
        : { id: 'P', label: 'Earth thrust', sym: 'P', eq: '\\frac{K\\gamma_{s}h^{2}}{2}', sub: `\\frac{${N(p.K, 4)}(${N(g.gs, 0)})(${N(p.Hp, 3)})^{2}}{2}`, value: p.P, unit: 'lb/ft', d: 0 },
      { id: 'Ph', label: 'Horizontal component', sym: 'P_{h}', eq: 'P\\cos i', sub: `${N(p.P, 0)}\\cos ${N(p.inc, 2)}^{\\circ}`, value: p.P * Math.cos(p.inc * Math.PI / 180), unit: 'lb/ft', d: 0, note: `Inclination i = ${coul ? 'δ + ω' : 'β'}; acts ${N(p.yP, 3)} ft above the base.` },
      { id: 'Pv', label: 'Vertical component', sym: 'P_{v}', eq: 'P\\sin i', sub: `${N(p.P, 0)}\\sin ${N(p.inc, 2)}^{\\circ}`, value: p.P * Math.sin(p.inc * Math.PI / 180), unit: 'lb/ft', d: 0 }];
    if (A && r.qL > 0) s1.push({ id: 'LS', label: 'Live-load surcharge, lateral', sym: 'P_{LS}', eq: 'K\\gamma_{s}h_{eq}H^{\\prime}', sub: `${N(p.K, 4)}(${N(g.gs, 0)})(${N(r.heq, 3)})(${N(p.Hp, 3)})`, value: p.K * r.qL * p.Hp, unit: 'lb/ft', d: 0, ref: AA('Art. 3.11.6.4') });
    if (g.q > 0) s1.push({ id: 'ES', label: 'Surcharge, lateral', sym: 'P_{s}', eq: 'Kq_{s}H^{\\prime}', sub: `${N(p.K, 4)}(${N(g.q, 0)})(${N(p.Hp, 3)})`, value: p.K * g.q * p.Hp, unit: 'lb/ft', d: 0 });
    if (g.passive) s1.push({ id: 'Pp', label: 'Passive in front (Rankine, level ground)', sym: 'P_{p}', eq: '\\frac{K_{p}\\gamma_{s}D_{f}^{2}}{2}', sub: `\\frac{${N(r.Kp, 3)}(${N(g.gs, 0)})(${N(g.Df, 2)})^{2}}{2}`, value: r.Pp, unit: 'lb/ft', d: 0 });
    if (p.S) { const Q = p.S; s1.push(
      { id: 'th', label: 'Seismic inertia angle', sym: '\\theta', eq: '\\tan^{-1}\\frac{k_{h}}{1 \\minus k_{v}}', sub: `\\tan^{-1}\\frac{${N(g.kh, 3)}}{1 \\minus ${N(g.kv, 3)}}`, value: r.theta, unit: '{}^{\\circ}', d: 3 },
      { id: 'KAE', label: 'Mononobe-Okabe coefficient', sym: 'K_{AE}', eq: '\\frac{\\cos^{2}(\\phi \\minus \\theta \\minus \\omega)}{\\Gamma_{E}\\cos\\theta\\cos^{2}\\omega\\cos(\\delta + \\omega + \\theta)}', sub: `\\frac{\\cos^{2}(${N(g.phi - r.theta - p.w, 2)}^{\\circ})}{${N(Math.cos((g.phi - r.theta - p.w) * Math.PI / 180) ** 2 / (Q.KE * Math.cos(r.theta * Math.PI / 180) * Math.cos(p.w * Math.PI / 180) ** 2 * Math.cos((Q.dE + p.w + r.theta) * Math.PI / 180)), 4)}\\cos ${N(r.theta, 2)}^{\\circ}\\cos^{2} ${N(p.w, 2)}^{\\circ}\\cos ${N(Q.dE + p.w + r.theta, 2)}^{\\circ}}`, value: Q.KE, d: 4, note: 'Γ_E = [1 + √(sin(φ + δ) sin(φ − θ − β) / (cos(δ + ω + θ) cos(β − ω)))]²; δ = ' + N(Q.dE, 1) + '°, ω = ' + N(p.w, 2) + '°.' },
      { id: 'PAE', label: 'Total seismic thrust', sym: 'P_{AE}', eq: '\\frac{K_{AE}\\gamma_{s}H^{\\prime 2}(1 \\minus k_{v})}{2}', sub: `\\frac{${N(Q.KE, 4)}(${N(g.gs, 0)})(${N(p.Hp, 3)})^{2}(1 \\minus ${N(g.kv, 3)})}{2}`, value: Q.PAE, unit: 'lb/ft', d: 0 },
      A ? null : { id: 'dPE', label: 'Seismic increment (static part from the same equation at θ = 0)', sym: '\\Delta P_{E}', eq: 'P_{AE} \\minus P_{A}', sub: `${N(Q.PAE, 0)} \\minus ${N(Q.PAs, 0)}`, value: Q.dPE, unit: 'lb/ft', d: 0 },
      { id: 'PIR', label: 'Inertia of the wall and the soil on it', sym: 'P_{IR}', eq: 'k_{h}(W_{w} + W_{s})', sub: `${N(g.kh, 3)}(${N(Q.W, 0)})`, value: Q.PIR, unit: 'lb/ft', d: 0, note: `Acts at ${N(Q.yW, 3)} ft above the base, the centroid of these weights.` }); }
    const ct = p.L.find(l => l.id === 'CT');
    if (ct) s1.push({ id: 'CT', label: 'Collision force per foot', sym: 'CT', eq: '\\frac{F_{t}}{L}', sub: `\\frac{${N(a.ct_h, 1)}(1000)}{${N(a.ct_h * 1000 / ct.H, 2)}}`, value: ct.H, unit: 'lb/ft', d: 0, note: `Acts ${N(ct.y, 2)} ft above the base.` });
    const lr = p.L.map(l => [l.name, T[l.type], cellN(l.V ? N(l.V, 0) : '—'), cellN(l.V ? N(l.x, 3) : '—'), cellN(l.V ? N(l.V * l.x, 0) : '—'), cellN(l.H ? N(l.H, 0) : '—'), cellN(l.H ? N(l.y, 3) : '—'), cellN(l.H ? N(l.H * l.y, 0) : '—')]);
    secs.push({ title: 'Loads on the wall', tab: 'stability', subs: [{ id: 'ep', title: 'Earth pressure and lateral loads', items: [steps(s1)] },
      { id: 'lds', title: 'Unfactored loads about the toe, per foot of wall', items: [{ type: 'table', wide: true, head: ['Load', 'Type', 'V (lb)', 'x (ft)', 'V·x (lb-ft)', 'H (lb)', 'y (ft)', 'H·y (lb-ft)'], rows: lr }] }] });

    /* stability */
    const subs = [], chkS = (id, label, dem, cap, u, rel) => ({ id, label, sym: '\\frac{D}{C}', eq: '', sub: `\\frac{${dem}}{${cap}}`, value: rel, d: 2, ok: rel <= 1 + 1e-9, ratio: true });
    const eSt = (px, c) => [{ id: px + 'x', label: 'Resultant from the toe', sym: '\\bar{x}', eq: '\\frac{M_{r} \\minus M_{o}}{\\sum V}', sub: `\\frac{${N(c.Mv, 0)} \\minus ${N(c.Mo, 0)}}{${N(c.V, 0)}}`, value: c.xR, unit: 'ft', d: 3 }, { id: px + 'e', label: 'Eccentricity', sym: 'e', eq: '\\frac{B}{2} \\minus \\bar{x}', sub: `\\frac{${N(G.B, 3)}}{2} \\minus ${N(c.xR, 3)}`, value: G.B / 2 - c.xR, unit: 'ft', d: 3 }];
    const qLin = (px, V, q) => (!q.ok ? { id: px + 'q', label: 'Base pressure: the resultant is outside the base', sym: 'q', value: 'unstable' } : q.full ? { id: px + 'q', label: 'Peak pressure, full contact (|e| ≤ B/6)', sym: 'q_{max}', eq: '\\frac{\\sum V}{B}(1 + \\frac{6|e|}{B})', sub: `\\frac{${N(V, 0)}}{${N(G.B, 3)}}(1 + \\frac{6(${N(Math.abs(q.e), 3)})}{${N(G.B, 3)}})`, value: q.max, unit: 'psf', d: 0 }
      : { id: px + 'q', label: 'Peak pressure, partial contact (|e| > B/6)', sym: 'q_{max}', eq: '\\frac{2\\sum V}{3(B/2 \\minus |e|)}', sub: `\\frac{2(${N(V, 0)})}{3(${N(G.B / 2 - Math.abs(q.e), 3)})}`, value: q.max, unit: 'psf', d: 0 });
    if (!A) {
      const O = r.checks;
      subs.push({ id: 'cmb', title: 'Sums for the service checks', items: [combTable(null, [['All service loads', S.svc, G.B], ['Without surcharge on the back, live and snow reactions', S.res, G.B], ...(S.E ? [['Service + 0.7E', S.E, G.B]] : [])])] });
      subs.push({ id: 'ot', title: 'Overturning about the toe', ref: 'IBC 2018 §1807.2.3', items: [steps([{ id: 'Ms', label: 'Resisting moment', sym: 'M_{s}', eq: '\\sum Vx + \\frac{P_{p}D_{f}}{3}', sub: `${N(S.res.Mv, 0)} + ${N(S.Mp, 0)}`, value: S.Ms, unit: 'lb-ft/ft', d: 0 }, { id: 'FOT', label: 'Factor of safety, at least 1.5', sym: 'FS', eq: '\\frac{M_{s}}{M_{o}}', sub: `\\frac{${N(S.Ms, 0)}}{${N(S.Mo, 0)}}`, value: S.FOT, d: 2, ok: O.ot.ok, ratio: false }])] });
      subs.push({ id: 'sl', title: 'Sliding', ref: 'IBC 2018 §1807.2.3', items: [steps([{ id: 'Rs', label: 'Sliding resistance', sym: 'R', eq: '\\mu\\sum V + P_{p}', sub: `${N(g.mu, 4)}(${N(S.res.V, 0)}) + ${N(r.Pp, 0)}`, value: S.R, unit: 'lb/ft', d: 0 }, { id: 'FSL', label: 'Factor of safety, at least 1.5', sym: 'FS', eq: '\\frac{R}{\\sum H}', sub: `\\frac{${N(S.R, 0)}}{${N(S.svc.H, 0)}}`, value: S.FSL, d: 2, ok: O.sliding.ok, ratio: false }])] });
      subs.push({ id: 'brg', title: 'Eccentricity and bearing, service loads', ref: 'IBC 2018 §1806.1', items: [steps([...eSt('b', S.svc), S.eLim ? chkS('becc', `Eccentricity against ${N(S.eLim, 3)} ft`, N(Math.abs(S.e), 3), N(S.eLim, 3), '', O.ecc.dc) : null, qLin('b', S.svc.V, S.q), chkS('bqc', 'Bearing against q_a', N(S.q.max, 0), N(g.qa, 0), '', O.bearing.dc)])] });
      if (S.E) subs.push({ id: 'eq', title: 'Seismic, service loads with 0.7E', ref: 'IBC 2018 §1807.2.3 Exception', items: [steps([{ id: 'FOTE', label: 'Overturning factor of safety, at least 1.1', sym: 'FS', eq: '\\frac{M_{s}}{M_{o} + 0.7M_{E}}', sub: `\\frac{${N(S.Ms, 0)}}{${N(S.E.Mo, 0)}}`, value: S.FOTE, d: 2, ok: O.otE.ok, ratio: false }, { id: 'FSLE', label: 'Sliding factor of safety, at least 1.1', sym: 'FS', eq: '\\frac{R}{\\sum H + 0.7E}', sub: `\\frac{${N(S.R, 0)}}{${N(S.E.H, 0)}}`, value: S.FSLE, d: 2, ok: O.slidingE.ok, ratio: false }, ...eSt('E', S.E), qLin('E', S.E.V, S.qE), chkS('Eqc', 'Bearing against q_a', N(S.qE.max, 0), N(g.qa, 0), '', O.bearingE.dc)])] });
    } else {
      const O = r.checks, L = [['Strength I (max)', S.mx, G.B], ['Strength I (min)', S.mn, G.B]], FL = [['Strength I (max)', S.Fx], ['Strength I (min)', S.Fn]];
      const eeL = (E, nm) => E.cs.forEach(c => { L.push([nm + ', ' + c.k + ': sliding, e', c.c, G.B], [nm + ', ' + c.k + ': bearing', c.cb, G.B]); FL.push([nm + ', ' + c.k + ': sliding, e', c.c.F], [nm + ', ' + c.k + ': bearing', c.cb.F]); });
      if (S.ee1) eeL(S.ee1, 'EE I'); if (S.ee2) eeL(S.ee2, 'EE II');
      subs.push({ id: 'cmb', title: 'Load combinations', ref: AA('Tables 3.4.1-1, 3.4.1-2'), items: [facTable(FL), combTable('Factored sums about the toe', L)] });
      subs.push({ id: 'sl', title: 'Sliding, Strength I', ref: AA('Art. 10.6.3.4'), items: [steps([{ id: 'td', label: 'Base friction, ' + S.fricTxt, sym: '\\tan\\delta_{b}', value: S.tan, d: 4 }, { id: 'RR', label: 'Factored resistance, minimum vertical load', sym: 'R_{R}', eq: '\\phi_{\\tau}\\sum V\\tan\\delta_{b} + \\phi_{ep}P_{p}', sub: `${N(a.phi_tau, 2)}(${N(S.mn.V, 0)})(${N(S.tan, 4)}) + ${N(a.phi_ep, 2)}(${N(r.Pp, 0)})`, value: S.Rs, unit: 'lb/ft', d: 0 }, chkS('slc', 'Sliding demand over resistance', N(S.mn.H, 0), N(S.Rs, 0), '', O.sliding.dc)])] });
      subs.push({ id: 'ot', title: 'Eccentricity, Strength I (min)', ref: AA('Art. 11.6.3.3'), items: [steps([...eSt('n', S.mn), chkS('ec', `Eccentricity against ${S.eTxt} = ${N(S.eLim, 3)} ft`, N(Math.abs(S.e), 3), N(S.eLim, 3), '', O.ecc.dc)])] });
      const qs = (px, c, q) => (S.rock ? qLin(px, c.V, window.RWGravity._t.press(c.V, c.xR, G.B)) : { id: px + 'q', label: 'Uniform pressure on the effective width', sym: 'q', eq: '\\frac{\\sum V}{B \\minus 2|e|}', sub: `\\frac{${N(c.V, 0)}}{${N(q.Be, 3)}}`, value: q.q, unit: 'psf', d: 0 });
      subs.push({ id: 'brg', title: 'Bearing, Strength I', ref: AA('Art. 11.6.3.2'), items: [steps([...eSt('mx', S.mx).map(s => Object.assign(s, { label: s.label + ', maximum factors' })), qs('mx', S.mx, S.qx), Object.assign(qs('mn', S.mn, S.qi), { note: 'Minimum factors, e from the eccentricity check.' }),
        { id: 'qR', label: S.man ? 'Factored bearing resistance, from the geotechnical report' : 'Factored bearing resistance, with q_n estimated as 3q_a', sym: 'q_{R}', eq: S.man ? '' : '\\phi_{b}(3q_{a})', sub: S.man ? '' : `${N(a.phi_b, 2)}(3)(${N(g.qa, 0)})`, value: S.qR, unit: 'psf', d: 0 }, chkS('bqc', 'Bearing, governing case', N(S.q, 0), N(S.qR, 0), '', O.bearing.dc)])] });
      const eeS = (id, px, nm, E, ref, note) => subs.push({ id, title: nm, ref: AA(ref), items: [steps([
        { id: px + 'R', label: 'Sliding resistance, φ = ' + N(E.ps, 2), sym: 'R_{R}', eq: '\\phi(\\sum V\\tan\\delta_{b} + P_{p})', sub: `${N(E.ps, 2)}(${N(E.gS.c.V, 0)}(${N(S.tan, 4)}) + ${N(r.Pp, 0)})`, value: E.gS.R, unit: 'lb/ft', d: 0 }, chkS(px + 's', 'Sliding, governing ' + E.gS.k, N(E.gS.c.H, 0), N(E.gS.R, 0), '', E.gS.dS),
        ...eSt(px, E.gE.c), chkS(px + 'ec', `Eccentricity against ${N(E.eLim, 3)} ft, governing ` + E.gE.k, N(Math.abs(E.gE.e), 3), N(E.eLim, 3), '', E.gE.dE),
        qs(px, E.gB.cb, E.gB.q), { id: px + 'qR', label: 'Bearing resistance', sym: 'q_{R}', eq: '\\phi_{b}q_{n}', sub: `${N(E.pb, 2)}(${N(S.qn, 0)})`, value: E.qR, unit: 'psf', d: 0 }, chkS(px + 'bc', 'Bearing, governing ' + E.gB.k, N(E.gB.q.q, 0), N(E.qR, 0), '', E.gB.dB)]), ...(note ? [{ type: 'note', text: note }] : [])] });
      if (S.ee1) eeS('eq', 'e1', 'Extreme Event I, seismic', S.ee1, 'Art. 11.6.5.1', `The eccentricity limit goes from B/3 at γ_EQ = 0 to 0.4B at γ_EQ = 1.0; γ_EQ = ${N(S.gq, 2)}.`);
      if (S.ee2) eeS('ct', 'e2', 'Extreme Event II, vehicular collision', S.ee2, 'Art. 11.5.8');
    }
    secs.push({ title: 'Stability', tab: 'stability', subs });

    /* internal sections */
    const c = r.pc, sT = r.sec.T, sC = r.sec.C, sV = r.sec.V, sub = [], ACI = 'ACI 318-19 ';
    const res = (px, o) => [{ id: px + 'b', label: `Governing section, z = ${N(o.z, 2)} ft below the top, ${o.k}: depth`, sym: 'h', eq: '', sub: '', value: o.b * 12, unit: 'in', d: 2 },
      { id: px + 'x', label: 'Resultant from the front face', sym: '\\bar{x}', eq: '\\frac{M_{r} \\minus M_{o}}{\\sum V}', sub: `\\frac{${N(o.Mv, 0)} \\minus ${N(o.Mo, 0)}}{${N(o.V, 0)}}`, value: o.xR, unit: 'ft', d: 3 },
      { id: px + 'M', label: 'Moment about mid-depth', sym: 'M_{u}', eq: 'P_{u}|\\frac{h}{2} \\minus \\bar{x}|', sub: `${N(o.V, 0)}(${N(Math.abs(o.e), 4)})(12)`, value: o.M, unit: 'lb-in/ft', d: 0 }];
    const env = []; r.rows.forEach(o => { const q = env[o.i] || (env[o.i] = { o, T: o, C: o, V: o }); if (o.dT > q.T.dT) q.T = o; if (o.dC > q.C.dC) q.C = o; if (o.dV > q.V.dV) q.V = o; });
    sub.push({ id: 'env', title: 'Sections up the wall', items: [facTable(r.SC), { type: 'table', wide: true, caption: 'Largest D/C at each section, from the combinations above', head: ['z below top (ft)', 'h (in)', ...(c.noT ? [] : ['Tension D/C', 'Combination']), 'Compression D/C', 'Combination', 'Shear D/C', 'Combination'],
      rows: env.map(q => [cellN(N(q.o.z, 2)), cellN(N(q.o.b * 12, 1)), ...(c.noT ? [] : [cellN(N(q.T.dT, 2)), q.T.dT > 0 ? q.T.k : 'no tension']), cellN(N(q.C.dC, 2)), q.C.k, cellN(N(q.V.dV, 2)), q.V.k]) }] });
    if (!c.noT) {
      sub.push({ id: 'sT', title: 'Tension', ref: ACI + 'Table 14.5.4.1', items: [steps([...res('T', sT), { id: 'Sm', label: 'Section modulus, 12 in strip', sym: 'S_{m}', eq: '\\frac{bh^{2}}{6}', sub: `\\frac{12(${N(sT.b * 12, 2)})^{2}}{6}`, value: sT.Sm, unit: 'in^{3}', d: 0 },
        { id: 'ft', label: 'Net tension (negative: compression)', sym: 'f_{t}', eq: '\\frac{M_{u}}{S_{m}} \\minus \\frac{P_{u}}{A_{g}}', sub: `\\frac{${N(sT.M, 0)}}{${N(sT.Sm, 0)}} \\minus \\frac{${N(sT.V, 0)}}{${N(sT.A, 0)}}`, value: sT.ft, unit: 'psi', d: 1 }, { id: 'Ft', label: 'Tension strength', sym: '\\phi 5\\lambda\\sqrt{f_{c}^{\\prime}}', eq: '', sub: `0.60(5)(1.0)\\sqrt{${N(g.fc, 0)}}`, value: c.Ft, unit: 'psi', d: 1 }, chkS('dT', 'Tension', N(Math.max(0, sT.ft), 1), N(c.Ft, 1), '', sT.dT)])] });
      sub.push({ id: 'sC', title: 'Compression and bending', ref: ACI + 'Table 14.5.4.1', items: [steps([...res('C', sC), { id: 'Pn', label: 'Axial strength, l_c = 2z', sym: 'P_{n}', eq: "0.60f_{c}^{\\prime}A_{g}(1 \\minus (\\frac{l_{c}}{32h})^{2})", sub: `0.60(${N(g.fc, 0)})(${N(sC.A, 0)})(${N(sC.sl, 4)})`, value: sC.Pn, unit: 'lb', d: 0, ref: ACI + '§14.5.3.1' }, { id: 'Mn', label: 'Bending strength, compression face', sym: 'M_{n}', eq: "0.85f_{c}^{\\prime}S_{m}", sub: `0.85(${N(g.fc, 0)})(${N(sC.Sm, 0)})`, value: 0.85 * g.fc * sC.Sm, unit: 'lb-in', d: 0, ref: ACI + '§14.5.2.1(b)' },
        { id: 'dC', label: 'Interaction', sym: '\\frac{D}{C}', eq: '\\frac{M_{u}}{\\phi M_{n}} + \\frac{P_{u}}{\\phi P_{n}}', sub: `\\frac{${N(sC.M, 0)}}{0.60(${N(0.85 * g.fc * sC.Sm, 0)})} + \\frac{${N(sC.V, 0)}}{0.60(${N(sC.Pn, 0)})}`, value: sC.dC, d: 3, ok: sC.dC <= 1, ratio: true }])] });
      sub.push({ id: 'sV', title: 'Shear', ref: ACI + 'Table 14.5.5.1(a)', items: [steps([{ id: 'vu', label: `Shear stress at z = ${N(sV.z, 2)} ft, ${sV.k}`, sym: 'v_{u}', eq: '\\frac{V_{u}}{bh}', sub: `\\frac{${N(sV.H, 0)}}{12(${N(sV.b * 12, 2)})}`, value: sV.vu, unit: 'psi', d: 1 }, { id: 'Fv', label: 'Shear strength', sym: '\\phi\\frac{4}{3}\\lambda\\sqrt{f_{c}^{\\prime}}', eq: '', sub: `0.60(\\frac{4}{3})(1.0)\\sqrt{${N(g.fc, 0)}}`, value: c.Fv, unit: 'psi', d: 1 }, chkS('dV', 'Shear', N(sV.vu, 1), N(c.Fv, 1), '', sV.dV)])] });
    } else {
      sub.push({ id: 'sC', title: 'Compression, no tension', ref: ACI + '§14.5.3, §14.5.6', items: [steps([...res('C', sC), { id: 'len', label: 'Length in contact', sym: 'a', eq: '', sub: sC.q.full ? 'h' : '3(\\frac{h}{2} \\minus |e|)', value: sC.q.len * 12, unit: 'in', d: 2 }, { id: 'fc', label: 'Peak stress', sym: 'f_{c}', eq: sC.q.full ? '\\frac{P_{u}}{A_{g}} + \\frac{M_{u}}{S_{m}}' : '\\frac{2P_{u}}{12a}', sub: sC.q.full ? `\\frac{${N(sC.V, 0)}}{${N(sC.A, 0)}} + \\frac{${N(sC.M, 0)}}{${N(sC.Sm, 0)}}` : `\\frac{2(${N(sC.V, 0)})}{12(${N(sC.q.len * 12, 2)})}`, value: sC.fcmax, unit: 'psi', d: 0 }, { id: 'Fb', label: 'Compression strength', sym: "\\phi 0.85f_{c}^{\\prime}", eq: '', sub: `0.60(0.85)(${N(g.fc, 0)})`, value: c.Fb, unit: 'psi', d: 0 }, { id: 'dC', label: 'Larger of peak stress and axial load (φP_n) ratios', sym: '\\frac{D}{C}', value: sC.dC, d: 3, ok: sC.dC <= 1, ratio: true }])] });
      sub.push({ id: 'sV', title: 'Shear on a lift joint', ref: ACI + '§22.9.4', items: [steps([{ id: 'Vf', label: `Friction at z = ${N(sV.z, 2)} ft, ${sV.k}`, sym: '\\phi V_{n}', eq: '\\phi\\mu P_{u}', sub: `0.75(${N(g.muj, 2)})(${N(sV.V, 0)})`, value: sV.Vf, unit: 'lb/ft', d: 0 }, { id: 'Vc', label: 'Concrete in contact', sym: '\\phi V_{c}', eq: '\\phi\\frac{4}{3}\\lambda\\sqrt{f_{c}^{\\prime}}\\,ba', sub: `${N(c.Fv, 2)}(12)(${N(sV.q.len * 12, 2)})`, value: sV.Vc, unit: 'lb/ft', d: 0 }, chkS('dV', 'Shear, against the smaller', N(sV.H, 0), N(Math.min(sV.Vf, sV.Vc), 0), '', sV.dV)])] });
    }
    secs.push({ title: 'Wall sections, plain concrete', tab: 'stem', subs: sub });

    /* footing */
    if (r.ftg) {
      const f = r.ftg, u = [{ id: 'fcap', title: 'Plain concrete strength of the projections', ref: ACI + '§14.5', items: [steps([{ id: 'h', label: 'Depth, cast against soil', sym: 'h', eq: 't_{f} \\minus 2', sub: `${N(g.tf, 1)} \\minus 2`, value: f.h, unit: 'in', d: 1, ref: ACI + '§14.5.1.7' }, { id: 'pMn', label: 'Bending strength', sym: '\\phi M_{n}', eq: '\\phi 5\\lambda\\sqrt{f_{c}^{\\prime}}\\frac{bh^{2}}{6}', sub: `\\frac{${N(c.Ft, 2)}(${N(f.Sm, 0)})}{12}`, value: f.Mc, unit: 'lb-ft/ft', d: 0 }, { id: 'pVn', label: 'Shear strength', sym: '\\phi V_{n}', eq: '\\phi\\frac{4}{3}\\lambda\\sqrt{f_{c}^{\\prime}}\\,bh', sub: `${N(c.Fv, 2)}(12)(${N(f.h, 1)})`, value: f.Vc, unit: 'lb/ft', d: 0 }])] }];
      const tb = (s, heel) => ({ type: 'table', wide: true, caption: 'Demand by combination (total base pressure, water included)', head: ['Combination', 'q at toe (psf)', 'q at heel (psf)', 'M_u (lb-ft/ft)', 'V_u (lb/ft)'], rows: s.out.map(o => [o.k, cellN(N(o.q.qf, 0)), cellN(N(o.q.qb, 0)), cellN(N(o.Mu, 0)), cellN(N(o.Vu, 0))]) });
      if (f.toe) { const m = f.toe.M, v = f.toe.V; u.push({ id: 'toe', title: 'Toe', ref: ACI + '§14.4.3, §14.5.2.1(a)', items: [tb(f.toe), steps([{ id: 'tM', label: 'Moment at the wall face, ' + m.k, sym: 'M_{u}', eq: 'M_{q} \\minus \\frac{0.9\\gamma_{c}t_{f}L_{t}^{2}}{2}', sub: `${N(m.Mq, 0)} \\minus \\frac{${N(m.self, 1)}(${N(g.Lt, 2)})^{2}}{2}`, value: m.Mu, unit: 'lb-ft/ft', d: 0, note: 'M_q: moment of the base pressure under the toe.' }, chkS('tMc', 'Bending', N(Math.abs(m.Mu), 0), N(f.Mc, 0), '', m.dM), { id: 'tV', label: 'Shear at h from the face, ' + v.k, sym: 'V_{u}', eq: 'V_{q} \\minus 0.9\\gamma_{c}t_{f}s', sub: `${N(v.Vq, 0)} \\minus ${N(v.self, 1)}(${N(v.s, 3)})`, value: v.Vu, unit: 'lb/ft', d: 0, note: v.s > 0 ? 's: toe length beyond that section, ft.' : 'The toe is not longer than h: no shear check section.' }, chkS('tVc', 'Shear', N(v.Vu, 0), N(f.Vc, 0), '', v.dV)])] }); }
      if (f.heel) { const m = f.heel.M, v = f.heel.V; u.push({ id: 'heel', title: 'Heel', ref: ACI + '§14.5.2.1(a)', items: [tb(f.heel), steps([{ id: 'hW', label: 'Soil on the heel, unfactored', sym: 'W_{s}', value: m.Ws, unit: 'lb/ft', d: 0 }, { id: 'hD', label: 'Factored load moment at the back face, ' + m.k, sym: 'M_{d}', eq: '\\gamma_{EV}M_{s} + \\frac{wL_{h}^{2}}{2} + P_{v}L_{h}', sub: `${N(m.Md - m.w * g.Lh * g.Lh / 2 - m.Pv * g.Lh, 0)} + \\frac{${N(m.w, 1)}(${N(g.Lh, 2)})^{2}}{2} + ${N(m.Pv, 0)}(${N(g.Lh, 2)})`, value: m.Md, unit: 'lb-ft/ft', d: 0, note: 'w: factored footing weight and surcharge, psf. P_v: factored vertical earth thrust at the heel.' }, { id: 'hM', label: 'Moment, less the bearing relief', sym: 'M_{u}', eq: 'M_{d} \\minus M_{q}', sub: `${N(m.Md, 0)} \\minus ${N(m.Mr, 0)}`, value: m.Mu, unit: 'lb-ft/ft', d: 0 }, chkS('hMc', 'Bending', N(Math.abs(m.Mu), 0), N(f.Mc, 0), '', m.dM), { id: 'hV', label: 'Shear at the back face, ' + v.k, sym: 'V_{u}', eq: '|V_{d} \\minus V_{q}|', sub: `|${N(v.Vd, 0)} \\minus ${N(v.Vr, 0)}|`, value: v.Vu, unit: 'lb/ft', d: 0 }, chkS('hVc', 'Shear', N(v.Vu, 0), N(f.Vc, 0), '', v.dV)])] }); }
      secs.push({ title: 'Footing projections, plain concrete', tab: 'footing', subs: u });
    }
    if (r.warnings.length || r.notes.length) secs[1].subs.push({ id: 'wrn', title: 'Items to confirm', items: r.warnings.concat(r.notes).map(t => ({ type: 'note', warn: true, text: t })) });
    secs.forEach(s => s.subs.forEach(q => { q.key = 'gw-' + q.id; q.items.forEach(it => { if (it.type === 'steps') it.scope = 'gw-' + q.id; }); }));
    const v = id => (($(id) || {}).value || '').trim(), nm = v('proj_name') || 'Unnamed project';
    return { title: 'Gravity Retaining Wall — Calculation Report', subtitle: nm, code: A ? 'AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024); plain concrete per ACI 318-19 Ch. 14' : 'IBC 2018 · ACI 318-19 · ASCE 7-16',
      info: [['Project', v('proj_name')], ['Project No.', v('proj_num')], ['Calculated by', v('proj_eng')], ['Date', v('proj_date')], ['Checked by', v('proj_chk')], ['Checked date', v('proj_chkdate')]],
      head: { left: 'Project No. ' + (v('proj_num') || '—'), right: 'Computed: ' + (v('proj_eng') || '—') + ' · Checked: ' + (v('proj_chk') || '—'), foot: nm + ' (Retaining Wall Designer)' }, sections: secs };
  }

  /* ---------- section figure ---------- */
  function figure(r) {
    const g = r.g, G = r.G, p = r.base, W = 760, Ht = 470, gx = Math.max(G.B * 0.35, 2), rise = Math.max(0, (G.B - G.xT + gx) * Math.tan(g.beta * Math.PI / 180));
    const pw = G.B * 0.55 + 1.5, sc = Math.min((W - 150) / (G.B + gx * 2 + pw), (Ht - 130) / (g.H + rise)), X = x => 60 + (x + gx) * sc, Y = y => Ht - 95 - y * sc;
    const P = L => L.map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' '), xR = G.B + gx, gnd = x => g.H + (x - G.xT) * Math.tan(g.beta * Math.PI / 180);
    const tx = (x, y, t, o = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="11.5" font-family="Arial,sans-serif" fill="#33404d" ${o}>${esc(t)}</text>`, ln = (x1, y1, x2, y2, o = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#33404d" ${o}/>`;
    const wall = [[0, 0], [G.B, 0], [G.B, G.tf], [G.xBb, G.tf], [G.xT, g.H], [g.Lt + g.xf, g.H], [g.Lt, G.tf], [0, G.tf]];
    let s = `<svg viewBox="0 0 ${W} ${Ht}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gravity wall section">`;
    s += `<polygon points="${P([[G.B, 0], [xR, 0], [xR, gnd(xR)], [G.xT, g.H], [G.xBb, G.tf], [G.B, G.tf]])}" fill="#efe6d3"/>`;
    if (g.Df > 0) { const y = Math.min(g.Df, g.H), f = y > G.tf ? g.Lt + g.xf * (y - G.tf) / G.Hb : 0; s += `<polygon points="${P([[-gx, 0], [0, 0], [0, Math.min(y, G.tf)], ...(y > G.tf ? [[g.Lt, G.tf], [f, y]] : []), [-gx, y]])}" fill="#efe6d3"/>`; }
    s += `<polygon points="${P(wall)}" fill="#d5dade" stroke="#33404d" stroke-width="1.6"/>`;
    if (G.tf > 0) s += ln(X(g.Lt), Y(G.tf), X(G.xBb), Y(G.tf), 'stroke-dasharray="4 3" stroke-width="0.8"');
    s += ln(X(G.xT), Y(g.H), X(xR), Y(gnd(xR)), 'stroke-width="1.4"');
    s += ln(X(p.x2), Y(0), X(g.ep === 'coulomb' ? G.xT : p.x2), Y(g.ep === 'coulomb' ? g.H : p.Hp), 'stroke-dasharray="6 4" stroke-width="1"');
    if (r.wet) s += `<line x1="${X(p.x2).toFixed(1)}" y1="${Y(r.yw).toFixed(1)}" x2="${X(xR).toFixed(1)}" y2="${Y(r.yw).toFixed(1)}" stroke="#2f6fb5" stroke-width="1.2" stroke-dasharray="8 3"/>` + tx(X(xR) - 4, Y(r.yw) - 4, 'water', 'text-anchor="end" style="fill:#2f6fb5"');
    /* pressure diagrams right of the soil: earth (with surcharge), then water added */
    const q0 = p.K * (g.q + r.qL), qw = q0 + p.K * g.gs * p.ha, qb = qw + p.K * Math.max(0, g.gsat - g.gw) * p.hw, wb = g.gw * p.hw, sp = (pw - 1) * sc / (qb + wb), x0 = X(xR) + 14;
    s += `<polygon points="${[[x0, Y(p.Hp)], [x0 + q0 * sp, Y(p.Hp)], [x0 + qw * sp, Y(p.hw)], [x0 + qb * sp, Y(0)], [x0, Y(0)]].map(a => a.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#e9c9b8" stroke="#a4532b"/>`;
    if (wb > 0) s += `<polygon points="${[[x0 + qw * sp, Y(p.hw)], [x0 + (qb + wb) * sp, Y(0)], [x0 + qb * sp, Y(0)]].map(a => a.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#bcd4ec" stroke="#2f6fb5"/>`;
    s += tx(x0, Y(0) + 15, N(qb + wb, 0) + ' psf');
    /* base pressure */
    const q = r.isAASHTO ? (() => { const c = r.lr.gov === 'Ia' ? r.lr.mn : r.lr.mx, e = G.B / 2 - c.xR, Be = G.B - 2 * Math.abs(e); return r.lr.rock ? window.RWGravity._t.press(c.V, c.xR, G.B) : { ok: Be > 0, uni: true, a: e > 0 ? 0 : G.B - Be, b: e > 0 ? Be : G.B, max: r.lr.q }; })() : r.st.q;
    if (q.ok) { const h = 34, t = v => Y(0) + 4 + v / q.max * h; let pts; if (q.uni) pts = [[X(q.a), t(0)], [X(q.b), t(0)], [X(q.b), t(q.max)], [X(q.a), t(q.max)]]; else if (q.full) pts = [[X(0), t(0)], [X(G.B), t(0)], [X(G.B), t(q.qb)], [X(0), t(q.qf)]]; else pts = q.e > 0 ? [[X(0), t(0)], [X(q.len), t(0)], [X(0), t(q.qf)]] : [[X(G.B), t(0)], [X(G.B - q.len), t(0)], [X(G.B), t(q.qb)]];
      s += `<polygon points="${pts.map(a => a.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#cfe3d6" stroke="#15724a"/>` + tx(X(0) - 6, Y(0) + 24, N(q.max, 0) + ' psf', 'text-anchor="end"'); }
    /* dimensions */
    const yd = Ht - 28; s += ln(X(0), yd, X(G.B), yd) + ln(X(0), yd - 5, X(0), yd + 5) + ln(X(G.B), yd - 5, X(G.B), yd + 5) + tx((X(0) + X(G.B)) / 2, yd + 15, 'B = ' + N(G.B, 2) + ' ft', 'text-anchor="middle"');
    const xd = X(-gx) - 14; s += ln(xd, Y(0), xd, Y(g.H)) + ln(xd - 5, Y(0), xd + 5, Y(0)) + ln(xd - 5, Y(g.H), xd + 5, Y(g.H)) + tx(xd - 5, (Y(0) + Y(g.H)) / 2, 'H = ' + N(g.H, 2) + ' ft', `text-anchor="middle" transform="rotate(-90 ${(xd - 5).toFixed(1)} ${((Y(0) + Y(g.H)) / 2).toFixed(1)})"`);
    s += tx((X(g.Lt + g.xf) + X(G.xT)) / 2, Y(g.H) - 7, N(g.bt, 2) + ' ft', 'text-anchor="middle"');
    return s + '</svg>';
  }

  /* ---------- tabs ---------- */
  const cell = c => { const o = c && typeof c === 'object' ? c : { t: c }, cl = [o.n ? 'val' : '', o.cls === 'ng' ? 'gw-ng' : o.cls === 'ok' ? 'gw-ok' : ''].join(' ').trim();
    return `<td${cl ? ` class="${cl}"` : ''}>${o.go ? `<a href="#" data-gwgo="${o.go.join(':')}">Show</a>` : esc(o.t)}</td>`; };
  function item(it) {
    if (it.type === 'figure') return `<figure class="gw-fig" style="margin:0">${it.svg}<figcaption class="gw-cap">${esc(it.caption)}</figcaption></figure>`;
    if (it.type === 'note') return `<div class="${it.warn ? 'alert warn' : 'gw-nt'}">${esc(it.text)}</div>`;
    if (it.type === 'kv') return `<table class="tbl"><tbody>${it.rows.map(x => `<tr><td class="lbl">${esc(x[0])}</td><td class="val">${esc(x[1])}</td></tr>`).join('')}</tbody></table>`;
    if (it.type === 'table') return (it.caption ? `<div class="gw-cap">${esc(it.caption)}</div>` : '') + `<div class="gw-w"><table class="tbl"><thead><tr>${it.head.map((x, i) => `<th${it.rows.length && ((it.rows[0].cells || it.rows[0])[i] || {}).n ? ' style="text-align:right"' : ''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>${it.rows.map(x => `<tr${x.cls === 'gov' ? ' class="rwpt-ng"' : ''}>${(x.cells || x).map(cell).join('')}</tr>`).join('')}</tbody></table></div>`;
    return it.steps.map(s => { const v = s.value != null && s.value !== '' ? SharedSteps.line({ value: s.value, unit: s.unit, d: s.d }, true) : '';
      return `<div class="gw-st"><div class="d">${esc(s.label)}${s.ref ? `<small>${esc(s.ref)}</small>` : ''}</div><div class="m">${SharedSteps.line(Object.assign({}, s, { label: '', value: null, unit: '', ok: undefined }), true)}</div><div class="v">${v}${s.ok === true ? ' <span class="badge pass">OK</span>' : s.ok === false ? ' <span class="badge fail">NG</span>' : ''}</div>${s.note ? `<div class="nt">${esc(s.note)}</div>` : ''}</div>`; }).join('');
  }
  function render(r) {
    const M = model(r);
    ['overview', 'stability', 'stem', 'footing'].forEach(t => { const S = M.sections.filter(s => s.tab === t);
      $('tab-' + t).innerHTML = S.length ? S.map(s => s.subs.map(q => `<div class="card" id="gw-${q.id}"><div class="card-hd"><span class="card-title">${esc(q.title)}</span>${q.ref ? `<span class="card-ref">${esc(q.ref)}</span>` : ''}</div><div class="card-body">${q.items.map(item).join('')}</div></div>`).join('')).join('')
        : '<div class="alert info">This wall has no toe or heel projection, so there is no footing to design.</div>'; });
  }
  function go(tab, card) { const b = document.querySelector(`.tab-btn[data-tab="${tab}"]`); if (b) b.click(); const c = $('gw-' + card); if (c) setTimeout(() => c.scrollIntoView({ block: 'start' }), 30); }
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-gwgo]'); if (!a) return; e.preventDefault(); go(...a.dataset.gwgo.split(':')); });

  /* the check-summary panel's items (rwDashRender) */
  const TAB = { stability: 'Stability', stem: 'Stem design', footing: 'Footing design' };
  function dash(r) { return Object.entries(r.checks).map(([key, c]) => ({ key, name: c.label, st: c.ok ? 'pass' : 'fail', short: 'D/C ' + N(c.dc, 2), text: c.val, ref: c.ref, card: c.card, where: TAB[c.tab] })); }

  /* called by syncConditionalUI / onInputChange: shows the inputs and tabs of the wall type */
  function ui() {
    const v = on(); document.body.classList.toggle('rw-grav', v);
    const show = (id, s) => { const e = $(id); if (e) e.style.display = s ? '' : 'none'; };
    show('grp_grav_delta', $('grav_ep').value === 'coulomb'); show('grp_grav_muj', $('grav_tens').value === 'none');
    const st = document.querySelector('.tab-btn[data-tab="stem"]'); if (st && st.firstChild) st.firstChild.nodeValue = v ? 'Wall sections' : 'Stem design'; const bs = $('brand-type'); if (bs) bs.textContent = v ? 'gravity' : 'cantilever'; TAB.stem = 'Wall sections';
    if (v) { const a = document.querySelector('.tab-btn.active'); if (a && a.classList.contains('canti-only')) document.querySelector('.tab-btn[data-tab="overview"]').click();
      const it = document.querySelector('#itabs .itab[aria-selected="true"]'); if (it && it.dataset.pane === 'rebar') $('itab-wall').click(); }
  }
  const fns = () => ({ calcKa, calcKaCoulomb, calcK0, calcKp, heqAASHTO });
  /* the gravity path of onInputChange */
  function run() {
    let r; rwInputMarks({ E: [], R: [] }); ['ts_bot', 'ts_top', 'tf', 'beta'].forEach(id => $(id).classList.remove('err'));
    try { r = window.RWGravity.calc(inputs(), fns()); if (!r.fatal) render(r); }
    catch (e) { console.warn(e); r = { gravity: true, errors: ['Calculation error: ' + String(e && e.message || e)], inputErrors: null, warnings: [], checks: {}, fatal: true }; }
    if (r.inputErrors) rwInputMarks({ E: r.inputErrors, R: [] });
    window._R = r; ['overview', 'stability', 'stem', 'footing', 'rebar'].forEach(clearPlots);
    if (r.fatal) ['overview', 'stability', 'stem', 'footing'].forEach(t => { $('tab-' + t).innerHTML = rwInputErrHTML(r); });
    renderStatus(r);
    if ($('tab-report').classList.contains('active')) renderRwReport();
    scheduleAutosave();
  }
  window.RWGravityUI = { DEF, on, init, ui, run, model, inputs, dash, go, figure };
})();
