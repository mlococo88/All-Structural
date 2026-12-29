/* apps/steel-bridge/ui/splices.js — the "Splices" input tab and the "Field splices" output tab (window.SBDSplicesUI), from
   engine/splices.js (bolted field splices, AASHTO LRFD 10th Ed. 6.13.6.1). Classic script; needs SharedSteps, SharedUnits, SBDModel,
   SBDOwners, SBDSections, SBDStiffeners, SBDAnalysis, SBDSplices.

   Inputs (saved in the project, P.splices; engine/model.js): the field splice stations (P.framing.splices, shared with the Framing &amp; bracing tab), the bolts, the edition of the
   design forces, the load factors and clearances, auto-design on or off, and entered plates per station (and girder).
   Output: for the girder chosen on the Girders tab, each splice: the demands at the splice from this project's analysis
   (engine/analysis.js; the Analysis tab), the auto-designed (or entered) plates and bolts, every check TF1–TF6, BF1–BF6, MT1, WS1–WS5,
   DT1–DT11 with its items, the drawing and the worked steps. Results are calculated on demand (Calculate): the auto-design tries about
   1,000 splices per station.

   render(host, ctx): ctx = { P (project), g (girder index), changed() (an input written to the project) } */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d) => window.SharedUnits.fmt(x, d);
  const SP = () => window.SBDSplices;
  const S = { R: null, key: '', sel: 0, err: '', open: {}, d3: false };
  const tt = t => esc(t).replace(/_\{?([A-Za-z0-9ℓ,]+)(?!_)\}?/g, '<sub>$1</sub>');
  const cls = (r, st) => st === 'fail' ? 'sp-ng' : st === 'warn' ? 'sp-hi' : st === 'adv' ? 'sp-adv' : !isFinite(r) ? '' : r >= 0.9 ? 'sp-hi' : 'sp-ok';
  const ST = { pass: 'OK', fail: 'NG', warn: 'warning', adv: 'advisory', na: 'n/a' };

  function ensure(P) { if (!P.splices) P.splices = window.SBDModel.defaultSplices(); return P; }
  /* SPGAM (2026-11-01, engineer's "one source", as Welds #525): the splice design forces take the project's load factors (SBDSplices.projGam: the
     Flexure tab's Tables 3.4.1-1, -2 factors, Fatigue I of the Fatigue & studs inputs, the Constructibility tab's deck placement factors), shown
     read-only here with links; P.splices.gam (this tab's former inputs) stays in the file unchanged and unused; oldGam lists the saved values that differ. */
  const GAM_L = { dcMax: 'γ_DC max', dcMin: 'γ_DC min', dwMax: 'γ_DW max', dwMin: 'γ_DW min', llS: 'γ_LL Strength I', llSv: 'γ_LL Service II', fat: 'γ Fatigue I', dc1C: 'γ_DC deck placement', clC: 'γ construction LL' };
  const projGam = P => window.SBDSplices.projGam(P);
  function oldGam(P) {
    const g = ((P.splices || {}).gam) || {}, G = projGam(P);
    return Object.keys(GAM_L).filter(k => g[k] != null && g[k] !== '' && !(Math.abs(+g[k] - G[k]) <= 1e-9)).map(k => ({ k, label: GAM_L[k], was: g[k], now: G[k] }));
  }
  function gamHtml(P) {
    const G = projGam(P), O = oldGam(P), WH = { fx: '<a href="#" data-splgo="out:flex">Tables 3.4.1-1, -2 (as Flexure)</a>', fat: '<a href="#" data-splgo="in:fs:fatigue.gam.fI">Fatigue &amp; studs inputs</a>', cn: '<a href="#" data-splgo="out:cn">3.4.2.1 (as Constructibility)</a>' };
    const row = (ks, where) => `<tr><td class="lft">${ks.map(k => `${tt(GAM_L[k])} <b>${fmt(G[k], 2)}</b>`).join('<br>')}</td><td class="lft">${where}</td></tr>`;
    return `<p class="note"><b>Load factors</b> (the project's, AASHTO LRFD 10th Ed.; read-only here, × the owner's η and LL multiplier m, <a href="#" data-splgo="in:proj">Project tab</a>; worked in each splice's steps):</p>
      <table class="tbl"><tbody>${row(['dcMax', 'dcMin', 'dwMax', 'dwMin', 'llS', 'llSv'], WH.fx)}${row(['fat'], WH.fat)}${row(['dc1C', 'clC'], WH.cn)}</tbody></table>
      ${O.length ? `<div class="alert">This project has load factors saved from this tab's former inputs that differ from the project's and are <b>no longer used</b>: ${O.map(q => `${tt(q.label)} ${esc(q.was)} (now ${fmt(q.now, 2)})`).join('; ')}. They stay in the project file unchanged.</div>` : ''}`;
  }
  /* the owner env: load factors (OWN6–OWN8) and the Owner standards minimum plate (OWN14 def.minPlate; GirderDetail's 3/8 in otherwise) */
  function envOf(P) {
    const OW = window.SBDOwners, own = P.ownerRules || { owner: 'AASHTO', eta: {} }, lf = OW ? OW.loadFactors(own.owner, own.eta, (P.xs && P.xs.nb) || 0) : null;
    const r = OW && own.owner && own.owner !== 'AASHTO' ? OW.rule(own.owner, 'def.minPlate') : null;
    return { owner: own.owner || 'AASHTO', lf, minPlate: r && +r.gvalue > 0 ? +r.gvalue : 0.375, minPlateCite: r ? OW.cite(r) : '' };
  }

  /* ---------- input tab ---------- */
  const PL_F = [['nl', 'lines'], ['g', 'g'], ['g0', 'g₀'], ['nr', 'rows'], ['s', 's'], ['ef', 'e_f'], ['ep', 'e_p'], ['bo', 'b_o'], ['to', 't_o'], ['bi', 'b_i'], ['ti', 't_i']];
  const WB_F = [['h', 'h'], ['t', 't'], ['nr', 'rows'], ['sv', 's_v'], ['nc', 'cols'], ['sh', 's_h'], ['ew', 'e_w'], ['ewp', 'e_wp']];
  /* SPADD (2026-11-09): "+ Add splice station" on the entered-plates table. The girder of the Girders tab (ui.g); its stations without an entry
     (an entry at x for this girder or for every girder, as engine/splices.js inputsAt finds it). A new row is the stored format of "Keep these
     plates" ({ x, g, top, bot, web }), prefilled with that station's plates from, in order: the last Field splices run of this girder that
     auto-designed it (AD, kept for the page view only: switching to "Entered below" re-runs the tab without the auto-design); the last run of
     this girder (the plates it used); GirderDetail's built-in plates (engine/splices.js DEF). Input only: the engine is not run here and a
     station without an entry is calculated as before. */
  const AD = new WeakMap();   // girder object → Map(x → p): the auto-designed plates of its last runs (calc)
  const near = (m, x) => { for (const [k, v] of m) if (Math.abs(k - x) < 1e-6) return v; return null; };
  const girderOf = (P, ui) => Math.max(0, Math.min(+((ui || {}).g) || 0, P.girders.length - 1));
  const hasRow = (Q, x, gi) => (Q.plates || []).some(z => z && Math.abs(+z.x - x) < 1e-6 && (z.g == null || +z.g === gi));
  function platesAt(P, gi, x) {
    const ad = AD.get(P.girders[gi]), q = S.R && S.R.girder === P.girders[gi] && (S.R.list || []).find(s => s && s.p && Math.abs(+s.x - x) < 1e-6);
    const src = (ad && near(ad, x)) || (q && q.p) || SP().DEF;
    return { top: { ...src.top }, bot: { ...src.bot }, web: { ...src.web } };
  }
  function inputs(P, h, ui) {
    ensure(P); const Q = P.splices, gr = Object.keys(window.SBDModel.GRADES).map(k => [k, k]);
    const yn = [['incl', 'Included'], ['excl', 'Neglected']];
    let s = h.card('Field splice stations (every girder)', `<div class="fRow"><label for="i_splx">Stations</label><input type="text" id="i_splx" data-kind="splx" value="${esc(((P.framing || {}).splices || []).join(', '))}" style="width:200px"><span class="unit">from the left end (also on the Framing &amp; bracing tab)</span></div>
      <p class="note">AASHTO LRFD 6.13.6.1.1: at or near the points of permanent-load contraflexure in continuous spans. Each splice is designed for the section on each side (0.01 ft left and right of the station) and the demands of this project's analysis there.</p>`)
      + h.card('Design basis', `${h.sel('splices.code', 'Design forces', [['10', 'AASHTO LRFD 10th Ed. (P_fy, flange couple, V_r)'], ['8', '8th Ed. method (controlling / noncontrolling flange, V_uw)']])}
        ${h.sel('splices.auto', 'Plates and bolts', [['true', 'Auto-design each splice (fewest bolts, then least plate)'], ['false', 'Entered below (per station)']])}
        ${h.sel('splices.gP', 'Splice plate grade', [['', 'Same as the top flange'], ...gr])}${h.sel('splices.prs', 'Deck reinforcement in the negative couple', [['no', 'Not included (conservative)'], ['yes', 'Included, P_rs = F_yr A_r']])}`)
      + h.card('Bolts (6.13.2)', `${h.sel('splices.bolts.d', 'Diameter', [['0.875', '7/8 in'], ['1', '1 in'], ['1.125', '1 1/8 in']])}${h.sel('splices.bolts.gr', 'Grade', [['A325', 'A325 (F3125 Gr. 120)'], ['A490', 'A490 (F3125 Gr. 150)']])}
        ${h.sel('splices.bolts.thr', 'Threads', [['excl', 'Excluded from the shear planes'], ['incl', 'Included in the shear planes']])}${h.sel('splices.bolts.cls', 'Faying surface', [['B', 'Class B (K_s = 0.50)'], ['A', 'Class A (K_s = 0.30)']])}
        ${h.sel('splices.bolts.prep', 'Holes', [['drilled', 'Drilled or subpunched and reamed (R_p = 1.0)'], ['punched', 'Punched full size (R_p = 0.90)']])}${h.sel('splices.bolts.edge', 'Plate edges', [['cut', 'Rolled or gas cut'], ['sh', 'Sheared']])}
        ${h.num('splices.bolts.gap', 'Gap between girder ends', 'in')}${h.num('splices.bolts.minLines', 'Minimum bolt lines each side of the web', '')}${h.num('splices.bolts.c1', 'Wrench clearance C₁ (blank: AISC table)', 'in')}
        ${h.sel('splices.bolts.long', '0.83 long-joint reduction', [['flange', 'Flange bolts only'], ['both', 'Flange and web bolts']])}${h.sel('splices.bolts.eccS', 'Web eccentricity, strength', yn)}${h.sel('splices.bolts.eccV', 'Web eccentricity, slip', yn)}
        ${h.sel('splices.bolts.stitch', 'Stitch bolt limits (6.13.2.6.3)', [['req', 'Required'], ['adv', 'Advisory']])}`)
      + h.card('Load factors and clearances', `${gamHtml(P)}
        ${h.num('splices.clr.cw', 'Inner plate clearance to the web plate', 'in')}${h.num('splices.clr.cv', 'Web plate clearance to each flange', 'in')}`);
    if (Q.auto === false) {
      const rows = (Q.plates || []).map((q, i) => `<tr><td>${fmt(+q.x, 2)}${q.g != null ? `, G${+q.g + 1}` : ''}</td>${['top', 'bot'].map(k => PL_F.map(([f]) => `<td><input type="number" step="any" data-path="splices.plates.${i}.${k}.${f}" value="${esc((q[k] || {})[f])}"></td>`).join('')
        + `<td><select data-path="splices.plates.${i}.${k}.inner" data-kind="sel"><option value="true"${(q[k] || {}).inner ? ' selected' : ''}>yes</option><option value="false"${(q[k] || {}).inner ? '' : ' selected'}>no</option></select></td>`).join('')}${WB_F.map(([f]) => `<td><input type="number" step="any" data-path="splices.plates.${i}.web.${f}" value="${esc((q.web || {})[f])}"></td>`).join('')}<td><button type="button" data-spldel="${i}" title="Remove this row" aria-label="Remove the row at ${fmt(+q.x, 2)} ft">×</button></td></tr>`).join('');
      const gi = girderOf(P, ui), gl = P.girders[gi], xs = ((P.framing || {}).splices || []).map(Number).filter(v => isFinite(v)), free = xs.map((x, k) => ({ x, k })).filter(o => !hasRow(Q, o.x, gi));   // SPADD
      const add = `<div class="fRow"><label for="i_spladd">Add a row for ${esc(gl.label || gl.id)}</label><select id="i_spladd" style="width:auto;min-width:160px"${free.length ? '' : ' disabled'}>${free.length ? free.map(o => `<option value="${o.x}">FS${o.k + 1} at ${fmt(o.x, 2)} ft</option>`).join('') : `<option value="">${xs.length ? 'Every station has an entry' : 'No field splice stations'}</option>`}</select><button type="button" data-spladd${free.length ? '' : ' disabled'}>+ Add splice station</button></div>`;
      s += h.card('Entered plates and bolts (per station)', `<p class="note">"+ Add splice station" adds a row for the girder chosen on the Girders tab, prefilled with that station's plates from the Field splices tab: its auto-design when the tab last auto-designed it (this page view), else the plates of the tab's last run, else GirderDetail's built-in plates; or use "Keep these plates" on the Field splices output tab to copy a design here. Then edit it; × removes a row. A station without an entry is not auto-designed: it is checked with GirderDetail's built-in splice plates and bolts (listed as "built-in" on the Field splices tab); add a row for it, or choose Auto-design above. Inches; lines and rows each side of the web / joint.</p>
        <div class="tscroll"><table class="tbl"><thead><tr><th rowspan="2">x (ft)</th><th colspan="12">Top flange</th><th colspan="12">Bottom flange</th><th colspan="8">Web (each of 2 plates)</th><th rowspan="2"></th></tr>
        <tr>${[0, 1].map(() => PL_F.map(([, l]) => `<th>${tt(l)}</th>`).join('') + '<th>inner</th>').join('')}${WB_F.map(([, l]) => `<th>${tt(l)}</th>`).join('')}</tr></thead><tbody>${rows || '<tr><td colspan="34">None entered.</td></tr>'}</tbody></table></div>${add}`);
    }
    return s;
  }
  function onChange(el, P) {
    if (el.dataset.kind !== 'splx') return false;
    ensure(P); if (!P.framing) P.framing = window.SBDModel.defaultFraming(); P.framing.splices = el.value.split(/[,;\s]+/).map(Number).filter(v => isFinite(v) && v > 0).sort((a, b) => a - b); return true;
  }
  function onClick(e, P, ui) {
    const go = e.target.closest && e.target.closest('[data-splgo]');   // SPGAM: a link from the load factors to where each is set (no input change)
    if (go) { e.preventDefault(); const [k, v, fld] = go.dataset.splgo.split(':'), b = document.querySelector(k === 'out' ? `#tabBar [data-otab="${v}"]` : `#inTabs [data-itab="${v}"]`); if (b) b.click();
      const f = fld ? document.querySelector(`#inPanes [data-path="${fld}"]`) : null; if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return false; }
    const a = e.target.closest && e.target.closest('[data-spladd]');   // SPADD
    if (a) { const sl = document.getElementById('i_spladd'), x = sl && sl.value !== '' ? +sl.value : NaN; if (!isFinite(x)) return false;
      ensure(P); const Q = P.splices, gi = girderOf(P, ui); if (hasRow(Q, x, gi)) return false;
      Q.plates = Q.plates || []; Q.plates.push({ x, g: gi, ...platesAt(P, gi, x) }); return true; }
    const d = e.target.closest && e.target.closest('[data-spldel]'); if (!d) return false;
    ensure(P); P.splices.plates.splice(+d.dataset.spldel, 1); return true;
  }

  /* ---------- output tab ---------- */
  function css() {
    if (document.getElementById('sp-css')) return;
    const st = document.createElement('style'); st.id = 'sp-css';
    st.textContent = `.sp-ok{background:#e7f4ec;} .sp-hi{background:#fdf3d8;} .sp-adv{background:#eef4fb;} .sp-ng{background:#fbe1dd;font-weight:600;} tr.sp-sel{background:#eef4fb;} .sp-list tr[data-spsel]{cursor:pointer;}
      details.sp-ck{border-bottom:1px dotted var(--line);padding:2px 0;} details.sp-ck summary{cursor:pointer;font-family:var(--font-ui);font-size:9pt;} details.sp-3d{border:1px solid var(--line);margin:4px 0 10px;background:#fff;} details.sp-3d>summary{cursor:pointer;padding:5px 8px;font-family:var(--font-ui);font-size:10pt;font-weight:600;} details.sp-3d .d3{margin:0;border:0;border-top:1px solid var(--line);} [data-gfxb="splice-strip"] .sdx-btns{display:none!important;}`;
    document.head.appendChild(st);
  }
  const key = ctx => JSON.stringify([ctx.P, ctx.g]);
  // the demand source (custom demands PR, 2026-11-01): this project's analysis (the default) or the rows entered on this tab (P.demandSrc.spl)
  const srcOf = P => (window.SBDCustomDemands && window.SBDCustomDemands.srcGet(P, 'spl')) || 'analysis';
  /* demOf(row): an entered row as engine/splices.js p.dem (the shape demandsAt gives from the analysis): LL+IM with the pedestrian load,
     its part in dem.pl (the owner multiplier m kept off it, GD45); shears as magnitudes; the fatigue moments as dMp ≥ 0, dMn ≥ 0 */
  function demOf(r) {
    const n = k => (typeof r[k] === 'number' && isFinite(r[k]) ? r[k] : 0), a = k => Math.abs(n(k));
    const dem = { MDC1: n('M_DC1'), MDC2: n('M_DC2'), MDW: n('M_DW'), MLLp: Math.max(0, n('M_LLpos') + n('M_PLpos')), MLLn: Math.min(0, n('M_LLneg') + n('M_PLneg')), MCL: n('M_CL'),
      VDC1: a('V_DC1'), VDC2: a('V_DC2'), VDW: a('V_DW'), VLL: a('V_LL') + a('V_PL'), VCL: a('V_CL'), dMp: Math.max(0, n('M_FATpos')), dMn: Math.abs(Math.min(0, n('M_FATneg'))) };
    if (n('M_UT') || n('M_UF') || n('V_UT') || n('V_UF')) dem.ut = { MUT: n('M_UT'), MUF: n('M_UF'), VUT: a('V_UT'), VUF: a('V_UF') };
    const o = {}; if (n('M_PLpos') && dem.MLLp > 0) o.MLLp = [n('M_PLpos'), dem.MLLp]; if (n('M_PLneg') && dem.MLLn < 0) o.MLLn = [n('M_PLneg'), dem.MLLn]; if (a('V_PL')) o.VLL = [a('V_PL'), dem.VLL];
    if (Object.keys(o).length) dem.pl = o;
    return dem;
  }
  /* build(ctx): the splices of girder ctx.g; ctx.src: 'analysis' | 'custom' (else the tab's choice). Returns engine/splices.js girder() plus
     { AR, env, girder, custom } or { err }. */
  function build(ctx) {
    const P = ensure(ctx.P), g = ctx.g || 0, AN = window.SBDAnalysis, src = ctx.src || srcOf(P);
    if (!((P.framing || {}).splices || []).length) return { err: 'No field splice stations: enter them on the Splices tab.' };
    const env = envOf(P);
    if (src === 'custom') { const CD = window.SBDCustomDemands; if (!CD) return { err: 'ui/demands.js is not loaded.' };
      const RW = CD.rowsOf(P, 'spl', g); if (RW.err.length) return { err: 'Custom demands: ' + RW.err.join(' ') };
      const sup = CD.supsOf(P), AR = { Lt: sup[sup.length - 1], sup, cont: P.spans.continuity !== 'simple' && sup.length > 2 };
      const at = x => { const r = RW.rows.filter(q => Math.abs(+q.x - x) <= 0.01 + 1e-9).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0]; return r ? { dem: demOf(r), xi: +r.x, custom: true } : null; };
      const G = SP().girder(P, g, AR, { env, dem: at });
      return { ...G, AR, env, girder: P.girders[g], custom: { rows: RW.rows, mode: 'unf' } }; }
    const AR = AN.analyzeGirder(P, g);
    if (AR.errors && AR.errors.length) return { err: 'Analysis: ' + AR.errors.join(' ') };
    const G = SP().girder(P, g, AR, { env });
    return { ...G, AR, env, girder: P.girders[g] };
  }
  function calc(ctx) {
    S.err = ''; S.R = null;
    try { const R = build(ctx); if (R.err) S.err = R.err; else { S.R = R; S.sel = Math.min(S.sel, Math.max(0, R.list.length - 1));
      if (R.girder) { const m = AD.get(R.girder) || new Map(); R.list.forEach(q => { if (q.design && q.p) m.set(+q.x, q.p); }); AD.set(R.girder, m); } } }   // SPADD: remember the auto-designed plates (display state only)
    catch (e) { S.err = 'Calculation error: ' + (e && e.message); }
    S.key = key(ctx);
  }
  /* stepsOf(R, s): the worked steps of splice s; with custom demands the step that names them first */
  const stepsOf = (R, s) => { const list = SP().steps(s.R).concat(s.CK.steps); return R && R.custom ? [window.SBDCustomDemands.step('spl', R.custom, s.x)].concat(list) : list; };
  const stepLi = (s, ST) => { const k = window.SBDSub.mark(s, ST); return `<li id="st-${esc(s.id)}"${k.cls ? ` class="${k.cls}"` : ''}><div class="lbl">${k.tag}${window.SBDSub.html(s.label)}${s.ref ? `<span class="ref">${esc(s.ref)}</span>` : ''}</div><div>${window.SharedSteps.line(s, true)}</div>${s.note ? `<div class="nt">${window.SBDSub.html(s.note)}</div>` : ''}</li>` };
  const A = '10th Ed. Art. ', OPEN = new Set(), TPX = (...ks) => ks.map(k => window.SBDFlexureUI.TP[k]).filter(Boolean);

  /* ---------- topics of the worked steps (presentation spec A, 2026-10-31; as ui/shear.js): loads and section properties of the splice, then the flange and web splices ---------- */
  const dm = (k, t) => ({ key: 'd' + k, title: t, ref: A + '6.13.6.1.4', ids: new RegExp('^sp\\.' + k + '\\.'), res: new RegExp('^sp\\.' + k + '\\.M$') });
  const TOPICS = { x: () => [...TPX('own'), { key: 'n', title: 'Modular ratio', ref: A + '6.10.1.1.1b', ids: /^sp\.n$/ },
    { key: 'sec', title: 'Smaller section: moment of inertia and stress points', ref: A + '6.13.6.1.4', ids: /^sp\.(Is|y|I\.)/ },
    dm('Con', 'Demands: deck placement'), dm('StrP', 'Demands: Strength I, maximum positive flexure'), dm('StrN', 'Demands: Strength I, maximum negative flexure'),
    dm('SvP', 'Demands: Service II, maximum positive flexure'), dm('SvN', 'Demands: Service II, maximum negative flexure'),
    { key: 'fs', title: 'Flange stresses from the unfactored moments', ref: A + '6.13.6.1.4', ids: /^sp\.f\./ },
    { key: 'fat', title: 'Fatigue I stress range at the splice', ref: A + '6.6.1.2, 6.13.6.1.4', ids: /^sp\.fat\./ },
    { key: 'res', title: 'Resistance of the smaller section (design forces)', ref: A + '6.13.6.1.4, 6.10.9.2', ids: /^sp\.(Mr|Vn|Vr)/ },
    { key: 'top', title: 'Top flange splice', ref: A + '6.13.6.1.4c, 6.13.2.8, 6.13.2.9', ids: /^sp\.(top\.|TF\d)/ },
    { key: 'bot', title: 'Bottom flange splice', ref: A + '6.13.6.1.4c, 6.13.2.8, 6.13.2.9', ids: /^sp\.(bot\.|BF\d)/ },
    { key: 'web', title: 'Web splice', ref: A + '6.13.6.1.4b, 6.13.2.8', ids: /^sp\.(web\.|WS\d)/ },
    { key: 'mt', title: 'Moment resistance of the flange splice (MT)', ref: A + '6.13.6.1.4', ids: /^sp\.MT\d/ },
    { key: 'dt', title: 'Detailing: bolt spacing and edge distance (DT)', ref: A + '6.13.2.6', ids: /^sp\.DT\d/ }] };
  const groups = (kind, list) => window.SharedSteps.group(list, TOPICS[kind || 'x'](), { strip: false });
  const stepsHtml = (list, kind, ST) => window.SharedSteps.groupsHTML(groups(kind, list), { open: OPEN, item: q => stepLi(q, ST) });   // SBNG: ST, ui/sub.js stepSt
  /* the largest ratio among the strength checks (bolts, plates, web: TF1–TF5, BF1–BF5, WS1, WS2, WS4, WS5) */
  const strGov = CK => { let b = null; (CK || []).filter(c => /^(TF|BF)[1245]$|^WS[1245]$/.test(c.id)).forEach(c => c.items.forEach(it => { if (it.r != null && (isFinite(it.r) || (typeof it.r === 'number' && it.st === 'fail')) && (!b || (x => isFinite(x) ? x : Infinity)(it.r) > (x => isFinite(x) ? x : Infinity)(b.it.r))) b = { c, it }; /* SB2-R2: NaN / ∞ failing items govern */ })); return b; };
  const plTxt = F => `${F.nl} line${F.nl > 1 ? 's' : ''} each side × ${F.nr} rows; outer PL ${SP().frac(F.bo)} × ${SP().frac(F.to)}${F.inner ? `, 2 inner PL ${SP().frac(F.bi)} × ${SP().frac(F.ti)}` : ''}`;

  function render(host, ctx) {
    css();
    const P = ensure(ctx.P), g = P.girders[ctx.g] || P.girders[0], stale = (!S.R && !S.err) || S.key !== key(ctx);   // SPERR: a run that ended in an error is current (its message shows), not out of date
    const src = srcOf(P), CD = window.SBDCustomDemands, opt = (v, t) => `<option value="${v}"${src === v ? ' selected' : ''}>${t}</option>`;
    let h = `<section class="sec"><div class="secHead">Field splices (bolted, AASHTO LRFD 10th Ed. 6.13.6.1)</div><div class="secBody">
      ${CD ? `<div class="fRow"><label for="sp_src">Demands</label><select id="sp_src">${opt('analysis', "This project's analysis (Analysis tab)")}${opt('custom', 'Custom (entered)')}</select><span class="unit">saved with the project</span></div>` : ''}
      <p class="note">${esc(g.label || g.id)}: splices at ${((P.framing || {}).splices || []).map(x => fmt(x, 2) + ' ft').join(', ') || '(none entered)'} (Splices or Framing &amp; bracing tab). ${src === 'custom' ? 'Demands: entered (Custom), the row at each splice station (below).' : `Demands: this project's analysis (<a href="#" data-gotab="an">Analysis tab</a>), moments at the analysis station nearest the splice and shears the largest of the element containing it and its neighbours (GirderDetail's rule).`} Sections 0.01 ft each side; the smaller one (6.13.6.1.1) carries the design forces.</p></div></section>`;
    { const O = oldGam(P); if (O.length) h += `<div class="alert">Load factors: the splices use the project's (Splices input tab); saved values of this tab's former inputs that differ are <b>no longer used</b>: ${O.map(q => `${tt(q.label)} ${esc(q.was)} (now ${fmt(q.now, 2)})`).join('; ')}.</div>`; }   // SPGAM
    if (src === 'custom' && CD) h += CD.card(P, 'spl', ctx.g);   // the entered rows (ui/demands.js)
    h += `<div class="alert stale"${stale ? '' : ' hidden'}><span>Splice results are out of date: inputs changed or nothing calculated yet. The auto-design takes a few seconds per splice.</span><button type="button" class="primary" id="sp_calc">Calculate</button></div>`;
    if (S.err && !stale) h += `<div class="alert err">${esc(S.err)}</div>`;
    else if (S.R && !stale) {
      const R = S.R;
      if (R.errors.length) h += `<div class="alert err">${R.errors.map(esc).join('<br>')}</div>`;
      h += `<section class="sec"><div class="secHead">Splices of ${esc(g.label || g.id)}</div><div class="secBody">${window.SBDSub && window.SBDSub.beffNote ? window.SBDSub.beffNote(P, ctx.g || 0) : ''}<div class="tscroll"><table class="tbl sp-list"><thead><tr><th class="lft">Splice</th><th>Left / right (top, bottom)</th><th>Plates and bolts</th><th class="lft">Governing</th><th>Ratio</th><th class="lft">Largest strength ratio</th><th>Status</th></tr></thead><tbody>
        ${R.list.map((s, i) => { const fl = s.R && s.R.fl, gv = s.gov, bad = s.CK ? s.CK.filter(c => c.status === 'fail').length : 0;
          return `<tr data-spsel="${i}" class="${i === S.sel ? 'sp-sel' : ''}"><td class="lft">${esc(s.name)}</td><td>${s.p ? `${fmt(s.p.sec.L.topB, 2)}×${fmt(s.p.sec.L.topT, 3)}, ${fmt(s.p.sec.L.botB, 2)}×${fmt(s.p.sec.L.botT, 3)} / ${fmt(s.p.sec.R.topB, 2)}×${fmt(s.p.sec.R.topT, 3)}, ${fmt(s.p.sec.R.botB, 2)}×${fmt(s.p.sec.R.botT, 3)}` : ''}</td>
            <td>${fl ? `${s.own ? 'entered' : s.design ? 'auto' : 'built-in'}: ${fl.top.n + fl.bot.n + s.R.web.nw} bolts each side` : '—'}</td><td class="lft">${gv ? `${esc(gv.c.id)} ${window.SBDSub.html(gv.it.loc)}` : s.R && s.R.errors.length ? esc(s.R.errors[0]) : ''}</td>
            <td class="${gv ? cls(gv.it.r, gv.it.st) : ''}">${gv ? fmt(gv.it.r, 3) : '—'}</td><td class="lft">${(q => q ? `${esc(q.c.id)} ${window.SBDSub.html(q.it.loc)}: <span class="${cls(q.it.r, q.it.st)}">${fmt(q.it.r, 3)}</span>` : '—')(strGov(s.CK))}</td><td>${s.CK ? (bad ? `<b>${bad} check${bad > 1 ? 's' : ''} NG</b>` : 'OK') : 'input error'}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="note">Click a splice for its checks, drawing and worked steps. Owner: ${esc(R.env.owner)}${R.env.minPlateCite ? `; minimum plate ${fmt(R.env.minPlate, 4)} in (${esc(R.env.minPlateCite)})` : ''}.</p>
        <p class="note"><b>Plates and bolts</b> (Splices input tab): ${P.splices && P.splices.auto === false ? 'as entered for each station and girder ("entered"); a station without an entry is not auto-designed: it is checked with GirderDetail\'s built-in splice plates and bolts ("built-in")' : 'auto-designed at each station, fewest bolts and then least plate ("auto"), except where an entry exists for that station and girder ("entered")'}. AASHTO LRFD 10th Ed. Art. 6.13.6.1.</p></div></section>`;
      const s = R.list[S.sel];
      if (s) h += splice(s, R);
    }
    host.innerHTML = h;
    window.SharedSteps.wire(host, { onToggle: (k, open) => { if (open) OPEN.add(k); else OPEN.delete(k); } });
    const on = (sel, ev, f) => host.querySelectorAll(sel).forEach(el => el.addEventListener(ev, f));
    const redraw = () => render(host, ctx);
    on('#sp_calc', 'click', () => { calc(ctx); redraw(); });
    on('#sp_src', 'change', e => { if (CD) CD.srcSet(P, 'spl', e.target.value); if (ctx.changed) ctx.changed(); else redraw(); });   // saved with the project (P.demandSrc.spl)
    if (src === 'custom' && CD) CD.wire(host, P, 'spl', ctx.g, () => (ctx.changed ? ctx.changed(false) : redraw()));
    on('[data-spsel]', 'click', e => { S.sel = +e.currentTarget.dataset.spsel; redraw(); });
    on('[data-gotab]', 'click', e => { e.preventDefault(); const b = document.querySelector(`#tabBar [data-otab="${e.currentTarget.dataset.gotab}"]`); if (b) b.click(); });
    if (S.R && !stale && !S.err && window.SBDTabGfxBUI) window.SBDTabGfxBUI.splice(host, ctx, S.R.list[S.sel], S.R.list, S.sel, i => { S.sel = i; redraw(); });   // strip and detail (SPLGFX)
    // 3D view of the selected splice (display only), drawn when its card is open (SPLGFX: collapsed by default; open or closed kept for the page view only)
    const d3 = () => { if (S.R && !stale && !S.err && window.SBDDetail3D) window.SBDDetail3D.splice(host, ctx, S.R, S.sel, i => { S.sel = i; redraw(); }); };
    on('details.sp-3d', 'toggle', e => { S.d3 = e.currentTarget.open; if (S.d3) d3(); });
    if (S.d3) d3();
    on('#sp_keep', 'click', () => { const q = S.R && S.R.list[S.sel]; if (!q) return; const Q = P.splices, gi = ctx.g || 0;
      Q.plates = (Q.plates || []).filter(z => !(Math.abs(+z.x - q.x) < 1e-6 && (z.g == null || +z.g === gi)));
      Q.plates.push({ x: q.x, g: gi, top: { ...q.p.top }, bot: { ...q.p.bot }, web: { ...q.p.web } }); Q.auto = false; if (ctx.changed) ctx.changed(true); else redraw(); });
  }
  function splice(s, Rg) {
    const R = s.R, X = SP();
    let h = `<section class="sec"><div class="secHead">${esc(s.name)}: demands and design</div><div class="secBody">`;
    if (s.warn && s.warn.length) h += `<div class="alert">${s.warn.map(esc).join('<br>')}</div>`;
    const d = s.p.dem, dm = s.dm;
    h += `<div class="kv">${[['M<sub>DC1</sub>', d.MDC1, 'kip-ft'], ['M<sub>DC2</sub>', d.MDC2, 'kip-ft'], ['M<sub>DW</sub>', d.MDW, 'kip-ft'], ['M<sub>LL+IM</sub><sup>+</sup>', d.MLLp, 'kip-ft'], ['M<sub>LL+IM</sub><sup>−</sup>', d.MLLn, 'kip-ft'], ['M<sub>CL</sub>', d.MCL, 'kip-ft'],
      ['V<sub>DC1</sub>', d.VDC1, 'kip'], ['V<sub>DC2</sub>', d.VDC2, 'kip'], ['V<sub>DW</sub>', d.VDW, 'kip'], ['V<sub>LL+IM</sub>', d.VLL, 'kip'], ['V<sub>CL</sub>', d.VCL, 'kip'], ['ΔM<sub>fat</sub> +/−', `${fmt(d.dMp, 1)} / ${fmt(d.dMn, 1)}`, 'kip-ft']]
      .map(([k, v, u]) => `<div><span>${k}</span><span>${typeof v === 'number' ? fmt(v, 1) : v} ${u}</span></div>`).join('')}</div>
      <p class="note">Unfactored, per girder (LL+IM with the distribution factors); ${dm.custom ? `as entered (Custom) in the row x = ${fmt(dm.xi, 3)} ft.` : `moments at the analysis station x = ${fmt(dm.xi, 2)} ft, shears the largest magnitude of elements ${dm.e} ± 1.`} ${d.ut ? `Utilities: M<sub>UT</sub> ${fmt(d.ut.MUT, 1)}, M<sub>UF</sub> ${fmt(d.ut.MUF, 1)} kip-ft.` : ''}</p>`;
    if (s.design) h += `<p class="note"><b>Auto-design${s.design.ok ? '' : ' (not every check passes)'}:</b> ${esc(s.design.msg)}</p>`;
    if (R && !R.errors.length) {
      h += `<p class="note">Top flange: ${plTxt(R.fl.top)}. Bottom flange: ${plTxt(R.fl.bot)}. Web: 2 PL ${X.frac(R.web.hw)} × ${X.frac(R.web.twp)}, ${R.web.nrw} rows × ${R.web.ncw} column${R.web.ncw > 1 ? 's' : ''} each side. Bolts ${X.frac(R.bolt.d)} in ${esc(s.p.bolts.gr)}; plates ${esc(s.p.sec.gP)}. <button type="button" id="sp_keep" title="Copy these plates and bolts to the Splices tab as entered values (auto-design off)">Keep these plates</button></p>`;
      /* SPLGFX (2026-11-02, engineer: the graphics were oversized and drawn twice): one location strip, one 2D detail (flange plans and web elevation, dimensioned,
         the governing plate and bolt group highlighted; ui/tabgraphics-b.js), the 3D view collapsed until opened (ui/detail3d.js). The simple SVG plan and
         elevation of engine/splices.js svg() repeated the 2D detail at about 4 x scale (46 px text) and are no longer shown. */
      h += '<div data-gfxb="splice-strip"></div><div data-gfxb="splice"></div>';
      h += `<details class="sp-3d"${S.d3 ? ' open' : ''}><summary>3D model (rotate, zoom, layers)</summary><div data-d3="splice"></div></details>`;
    } else if (R) h += `<div class="alert err">${R.errors.map(esc).join('<br>')}</div>`;
    h += '</div></section>';
    if (!s.CK) return h;
    h += `<section class="sec"><div class="secHead">${esc(s.name)}: checks</div><div class="secBody"><div class="tscroll"><table class="tbl"><thead><tr><th>ID</th><th class="lft">Check</th><th class="lft">Governing item</th><th>Ratio</th><th>Status</th><th class="lft">AASHTO LRFD 10th Ed.</th><th></th></tr></thead><tbody>
      ${s.CK.map(c => { const it = c.gov >= 0 ? c.items[c.gov] : null; return `<tr><td>${c.id}</td><td class="lft">${tt(c.title)}</td><td class="lft">${it ? window.SBDSub.html(it.loc) : esc(c.naWhy || '')}</td><td class="${it ? cls(it.r, it.st) : ''}">${it && it.r != null ? fmt(it.r, 3) : '—'}</td><td>${ST[c.status]}</td><td class="lft">${esc(String(c.ref).replace('AASHTO LRFD 10th Ed. ', ''))}</td><td>${it ? `<a class="wk" href="#st-${esc(it.step)}">§</a>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
      ${s.CK.map(c => `<details class="sp-ck"><summary>${c.id} ${tt(c.title)}: ${c.items.length} item${c.items.length === 1 ? '' : 's'}, ${ST[c.status]}</summary>${c.note ? `<p class="note">${tt(c.note)}</p>` : ''}
        <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Item</th><th>Demand</th><th>Resistance / limit</th><th>Ratio</th><th>Status</th><th></th></tr></thead><tbody>${c.items.map(it => `<tr><td class="lft">${window.SBDSub.html(it.loc)}</td><td>${it.dem != null ? fmt(it.dem, 2) : ''} ${esc(it.unit || '')}</td><td>${it.cap != null ? fmt(it.cap, 2) : ''} ${esc(it.unit || '')}</td><td class="${cls(it.r, it.st)}">${it.r != null ? fmt(it.r, 3) : '—'}</td><td>${ST[it.st]}</td><td><a class="wk" href="#st-${esc(it.step)}">§</a></td></tr>`).join('')}</tbody></table></div></details>`).join('')}
      <p class="note">Advisory items (MT1, TF3/BF3 under the 10th Ed.): the excess moment goes to the web splice (WS1, WS3, WS5) instead of failing the splice.</p></div></section>`;
    h += `<section class="sec"><div class="secHead">Worked steps, ${esc(s.name)}</div><div class="secBody"><p class="note">AASHTO LRFD 10th Ed. (2024); y up from the bottom of the steel; tension +. The analysis moments and shears are worked on the Analysis tab.</p>${stepsHtml(stepsOf(Rg, s), undefined, window.SBDSub.stepSt(window.SBDSub.items(s.CK)))}</div></section>`;
    return h;
  }

  window.SBDSplicesUI = { ensure, inputs, onChange, onClick, render, envOf, TOPICS, groups, build, stepsOf, demOf, projGam, oldGam };
})();
