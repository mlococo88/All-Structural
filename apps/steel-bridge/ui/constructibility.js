/* apps/steel-bridge/ui/constructibility.js — the Constructibility output tab (window.SBDConstrUI): deck placement checks of the
   steel girder, AASHTO LRFD 10th Ed. Art. 6.10.3, from engine/constructibility.js. Classic script; needs SharedSteps, SharedUnits,
   SBDModel, SBDSections, SBDFlexure, SBDShear, SBDStiffeners, SBDAnalysis, SBDConstr.

   Demands: either
     - "This project": the girder's own analysis (engine/analysis.js, dead loads only: steel and wet deck M_DC1, V_DC1, the deck
       placement sequence M_DCc, the construction live load M_CL, V_CL; settings and loads on the Analysis tab); brace points from the
       cross-frame spacing and the stiffener panels from the Stiffeners tab; or
     - a hand-off file (schema stgirder-external-demands, GirderDetail → ST-Girder, with M_DCc and M_CL: S2-8): its stations.
   Overhang brackets (exterior girder): GirderDetail's Deck overhang module inputs, saved in the project (P.constr.oh) for the
   project source; the hand-off file brings its own stored bracket loads.
   f_ℓ during deck placement is saved in the project (P.constr.flC, ksi; added 2026-10-30, report wiring PR) and used by the Report tab.
   Since 2026-10-30 (paths PR, SB2-W1): blank or 0 (or absent) takes the skew value of C6.10.1 (1.25 × 10 / 7.5 ksi interior / exterior
   where a support is skewed more than 20°; before: 0), from engine/framing.js design(), the one source of the brace points and f_ℓ the
   Flexure and Rating tabs use too; brace points from the Framing &amp; bracing tab (as before). build(ctx) is the tab's calculation without the page
   (the Report tab calls it). The demand source lives in memory for this page view (default: this project; the line at the top of the
   tab names the source in use).

   render(host, ctx): ctx = { P (project), g (girder index), changed() (an input written to the project) } */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d) => window.SharedUnits.fmt(x, d);
  const S = { src: null, pl: null, plName: '', R: null, key: '', sel: null, ohSel: 0, err: '', busy: false, cs: 0 };   // SBTS: cs 1 = the worked steps of the other sign case
  // src null: the saved choice (P.demandSrc.cn, custom demands PR 2026-11-01), else the default, this project (no example on this tab)
  const srcOf = P => S.src || (window.SBDCustomDemands && P && window.SBDCustomDemands.srcGet(P, 'cn')) || 'project';
  const tt = t => esc(t).replace(/_\{?([A-Za-z0-9ℓ,]+)(?!_)\}?/g, '<sub>$1</sub>');
  const cls = r => Number.isNaN(r) || r === Infinity ? 'cn-ng' : !isFinite(r) ? '' : r > 1 + 1e-9 ? 'cn-ng' : r >= 0.9 ? 'cn-hi' : 'cn-ok';
  /* SB2-R2: the ratio of a check as shown; a non-finite ratio that is not "not applicable" carries its reason (c.ng: NG or error) */
  const rtx = c => !c ? '—' : isFinite(c.ratio) ? fmt(c.ratio, 3) : c.ng ? (Number.isNaN(c.ratio) ? esc(c.ng) : `∞ (${esc(c.ng)})`) : '—';
  const OHF = [['a', 'Bracket horizontal projection a', 'in'], ['hb', 'Bracket vertical projection h<sub>b</sub>', 'in'], ['wOH', 'Deck width carried by the brackets', 'in'], ['tOH', 'Overhang deck thickness', 'in'],
    ['wc', 'w<sub>c</sub>', 'kcf'], ['qForm', 'Overhang forms', 'ksf'], ['wScreed', 'Screed rail', 'k/ft'], ['wRail', 'Railing', 'k/ft'], ['wWalk', 'Walkway', 'k/ft'], ['qCL', 'Construction LL', 'ksf'],
    ['bCL', 'Width with construction LL', 'in'], ['Pfm', 'Finishing machine (per bracket)', 'kip'], ['Cb', 'C<sub>b</sub> (overhang checks)', '']];   // OHRH (2026-12-03): R_h no longer an input (computed per row)

  function css() {
    if (document.getElementById('cn-css')) return;
    const st = document.createElement('style'); st.id = 'cn-css';
    st.textContent = `.cn-ok{background:#e7f4ec;} .cn-hi{background:#fdf3d8;} .cn-ng{background:#fbe1dd;font-weight:600;} tr.cn-gov td:first-child{box-shadow:inset 4px 0 0 #b23a2a;}
      .cn-list{max-height:340px;overflow:auto;} .cn-list tr, tr[data-cnsel], td[data-cnsel], td[data-ohsel]{cursor:pointer;} .cn-na{color:#64748b;font-style:italic;}`;
    document.head.appendChild(st);
  }
  // SBOHB (2026-12-29): the brackets' torsion, with the spacing L_b the Cross-frames tab takes
  const torOf = P => { try { return window.SBDCrossframes.inputsOf(P).p.ohT || null; } catch (e) { return null; } };
  const ohInputs = P => ({ ...window.SBDConstr.OH_DEF, ...((P.constr && P.constr.oh) || {}) });
  /* ohOldGam(P) (ETAC, 2026-11-01): the saved bracket factors P.constr.oh.gam (this tab's former inputs; kept in the file, unused) that differ
     from the deck placement factors now used (SBDConstr.projFactors: 1.25, 1.50 × the owner's η), [{ k, label, was, now }] */
  function ohOldGam(P) { const g = ((P.constr || {}).oh || {}).gam || {}, G = window.SBDConstr.projFactors(P), now = { dc: G.cdc, cl: G.ccl }, L = { dc: 'γ_DC', cl: 'γ construction' };
    return ['dc', 'cl'].filter(k => g[k] != null && g[k] !== '' && !(Math.abs(+g[k] - now[k]) <= 1e-9)).map(k => ({ k, label: L[k], was: g[k], now: now[k] })); }
  const nf = x => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9 ? fmt(x, 2) : fmt(x, 4);
  const key = ctx => JSON.stringify([ctx.P, ctx.g, srcOf(ctx.P), S.plName]);   // f_ℓ is in ctx.P (P.constr.flC)
  /* f_ℓ during deck placement entered (first order, ksi): saved in the project, P.constr.flC; absent, not a number or ≤ 0: none entered
     (the skew value of C6.10.1 is used: engine/framing.js design, SB2-W1) */
  const flOf = P => { const v = P.constr && +P.constr.flC; return isFinite(v) && v > 0 ? v : 0; };
  const flTxt = D => `f<sub>ℓ</sub> during deck placement ${D.flSrc === 'entered' ? `${fmt(D.fl, 2)} ksi as entered` : D.flS && D.flS.off ? `0: ${esc(window.SBDFraming.flWhy(D.flS))} (<a href="#" data-sbset="framing.flSkOn">Settings</a>; the estimate is worked on the <a href="#" data-gotab="cf">Cross-frames tab</a>)` : `from skew (C6.10.1, p. 6-160: ${esc(window.SBDFraming.flWhy(D.flS))}; ${D.flS.f0 > 0 ? `γf<sub>ℓ,skew</sub> = ${esc((D.flS.steps.find(t => t.id === 'fl') || {}).sub || '')} = ${fmt(D.fl, 2)} ksi, the largest on the girder taken as DC over its length` : '0'}; <a href="#" data-gotab="cf">Cross-frames tab</a>)`}`;

  /* build(ctx): the calculation without the page (the tab, the Report tab). ctx = { P, g, src: 'project' | 'file' (else the tab's own),
     pl (hand-off payload; else the tab's file), plName }. Brace points and f_ℓ: engine/framing.js design() (the Framing &amp; bracing tab; f_ℓ entered,
     else from skew). Returns engine/constructibility.js girder() plus { what, ext, src, F (fromAnalysis / fromPayload), D (design) } or
     { err }. */
  /* arOf(P, g): the rows entered on this tab (ui/demands.js) in the shape engine/constructibility.js fromAnalysis reads of an analysis:
     { x, sup, Lt, cont, st: { DC1, CL: { M, VL, VR } }, seq: { MDCc } (only when M_DCc is entered in a row) }; one row alone is doubled
     0.001 ft beside it. Returns { AR, xs, C, seq } or { err }. */
  function arOf(P, g) {
    const CD = window.SBDCustomDemands, RW = CD.rowsOf(P, 'cn', g); if (RW.err.length) return { err: 'Custom demands: ' + RW.err.join(' ') };
    const sup = CD.supsOf(P), Lt = sup[sup.length - 1], n = v => (typeof v === 'number' && isFinite(v) ? v : 0), rv = (r, k) => (typeof r[k + 'R'] === 'number' && isFinite(r[k + 'R']) ? r[k + 'R'] : n(r[k]));
    let rows = RW.rows.map(r => ({ ...r, x: +r.x })); if (rows.length === 1) { const q = rows[0], dx = q.x + 0.001 <= Lt ? 0.001 : -0.001; rows = [q, { ...q, x: q.x + dx }].sort((a, b) => a.x - b.x); }
    const seq = RW.rows.some(r => typeof r.M_DCc === 'number' && isFinite(r.M_DCc)), col = k => rows.map(r => n(r[k]));
    const AR = { x: rows.map(r => r.x), sup, Lt, cont: P.spans.continuity !== 'simple' && sup.length > 2,
      st: { DC1: { M: col('M_DC1'), VL: col('V_DC1'), VR: rows.map(r => rv(r, 'V_DC1')) }, CL: { M: col('M_CL'), VL: col('V_CL'), VR: rows.map(r => rv(r, 'V_CL')) } }, seq: seq ? { MDCc: col('M_DCc') } : null };
    return { AR, xs: RW.rows.map(r => +r.x), C: { rows: RW.rows, mode: 'unf' }, seq };
  }
  function build(ctx) {
    const P = ctx.P, g = ctx.g || 0, C = window.SBDConstr, FRM = window.SBDFraming, src = ctx.src || (ctx.pl ? 'file' : srcOf(P)), pl = ctx.pl !== undefined ? ctx.pl : S.pl, plName = ctx.plName != null ? ctx.plName : S.plName;
    let F, what, D;
    if (src === 'file') {
      if (!pl) return { err: 'Choose a hand-off file (GirderDetail → ST-Girder demands, .json).' };
      const gdF = pl.girderDetail || {};
      D = FRM.design(P, g, { sup: (pl.member || {}).supports, line: (+gdF.girder || 1) - 1, skews: (gdF.skew || {}).bySupport || [0], ext: gdF.position === 'exterior', fl: flOf(P) });   // this bridge's framing (SB2-O9), skew f_ℓ (SB2-W1)
      F = C.fromPayload(pl, { flC: D.fl, lf: C.lfOf(P), ...(D.br ? { braces: D.braces } : {}) });   // ETAC: the project's owner η
      what = `${esc(plName)}: ${F.locs.length} stations; plates and materials from the file; M<sub>DCc</sub>${F.locs.some(L => L.M.DCc !== 0) ? ' (GirderDetail\'s pour sequence)' : ' not in the file (M<sub>DC1</sub> used)'}, M<sub>CL</sub>, V<sub>DC1</sub>, V<sub>CL</sub> from the file; L<sub>b</sub> ${D.br ? "from this project's framing (Cross-frames tab)" : `from its cross-frame spacing ${fmt(F.Lb, 2)} ft`}; ${flTxt(D)}.`;
    } else if (src === 'custom') {   // custom demands PR (2026-11-01): the rows entered on this tab, as an analysis (arOf), the project's path
      const CD = window.SBDCustomDemands; if (!CD) return { err: 'ui/demands.js is not loaded.' };
      const A = arOf(P, g); if (A.err) return { err: A.err };
      D = FRM.design(P, g, { fl: flOf(P) });
      F = C.fromAnalysis(P, g, A.AR, { flC: D.fl, oh: ohInputs(P), ...(D.br ? { braces: D.braces } : {}) }); F.frA = D.br;
      F.locs = CD.keepAt(F.locs, A.xs); if (F.oh) F.oh.rows = C.ohRowsAt(F.supports, F.env, F.locs);   // the entered stations; the overhang rows among them
      F.custom = A.C;
      const gg = P.girders[g];
      what = `Demands: entered (Custom), unfactored, on ${esc(gg.label || gg.id)}: ${A.C.rows.length} row(s), ${F.locs.length} location(s) checked (each entered station; both sides of a support or plate change there); M<sub>DC1</sub>, ${A.seq ? 'M<sub>DCc</sub> as entered' : 'no M<sub>DCc</sub> entered: M<sub>DC1</sub>'}, M<sub>CL</sub> linear between the rows; V<sub>DC1</sub>, V<sub>CL</sub> left and right of each row. Brace points: ${D.br ? "bearings and this girder's cross-frames from the Framing &amp; bracing tab" : `bearings and cross-frames at most ${fmt(F.Lb, 2)} ft apart`}; the project's plates and stiffener panels; ${flTxt(D)}.`;
    } else {
      const AR = window.SBDAnalysis.analyzeGirder(P, g, { ll: false });
      if (AR.errors && AR.errors.length) return { err: 'Analysis: ' + AR.errors.join(' ') };
      D = FRM.design(P, g, { fl: flOf(P) });   // the project's framing (SB2-O9), f_ℓ entered or from skew (SB2-W1)
      F = C.fromAnalysis(P, g, AR, { flC: D.fl, oh: ohInputs(P), ...(D.br ? { braces: D.braces } : {}) }); F.AR = AR; F.frA = D.br;
      const gg = P.girders[g];
      what = `${esc(gg.label || gg.id)}: ${F.locs.length} locations from this project's analysis (dead loads; <a href="#" data-gotab="an">Analysis tab</a>): M<sub>DC1</sub>, V<sub>DC1</sub> (steel and the whole wet deck), `
        + (F.seq ? 'M<sub>DCc</sub> = the noncomposite envelope of the deck placement sequence (an.seq.MDCc)' : 'no pour sequence (simple spans, noncomposite, or the sequence off): M<sub>DC1</sub>')
        + `, construction live load M<sub>CL</sub>, V<sub>CL</sub>${AR.loads && AR.loads.CL ? ` (w = ${fmt(AR.loads.CL, 3)} klf${AR.loads.src.CL === 'calc' ? `, calculated q<sub>CL</sub> × b<sub>trib</sub> = ${fmt(AR.loads.cl.q, 0)} psf × ${fmt(AR.loads.cl.trib, 2)} ft, worked on the <a href="#" data-gotab="an">Analysis tab</a> (an.CL.w)` : ''}${AR.fm ? `; with the finishing machine, P<sub>j</sub> = ${fmt(AR.fm.Pj, 2)} kip moving (an.fm.*)` : ''})` : ' (not entered: 0; Loads tab)'}. Brace points: ${D.br ? "bearings and this girder's cross-frames from the Framing &amp; bracing tab" : `bearings and cross-frames at most ${fmt(F.Lb, 2)} ft apart`}; stiffener panels from the Stiffeners tab; ${flTxt(D)}.`
        + (AR.warnings && AR.warnings.length ? `<br>${AR.warnings.map(esc).join('<br>')}` : '');
    }
    const R = C.girder(F.locs, F.prj, { supports: F.supports, oh: F.oh });
    return { ...R, what, ext: F.ext, src, F, D, custom: F.custom || null };
  }
  function calc(ctx) {
    S.err = ''; S.R = null; S.sel = null; S.ohSel = 0; S.cs = 0;
    try { const R = build(ctx); if (R.err) S.err = R.err; else { S.R = R; S.sel = R.gov ? R.rows.indexOf(R.gov) : 0; } }
    catch (e) { S.err = 'Calculation error: ' + (e && e.message); }
    S.key = key(ctx);
  }

  /* SBNG (2026-11-24): a step that a failing check row (GS14–GS16, OH1–OH5: c.step) links to red with "NG" (ui/sub.js mark); display only */
  const stepLi = (s, ST) => { const k = window.SBDSub.mark(s, ST); return `<li id="st-${esc(s.id)}"${k.cls ? ` class="${k.cls}"` : ''}><div class="lbl">${k.tag}${window.SBDSub.html(s.label)}${s.ref ? `<span class="ref">${esc(s.ref)}</span>` : ''}</div><div>${window.SharedSteps.line(s, true)}</div>${s.note ? `<div class="nt">${window.SBDSub.html(s.note)}</div>` : ''}</li>` };
  const A = '10th Ed. Art. ', OPEN = new Set(), TPX = (...ks) => ks.map(k => window.SBDFlexureUI.TP[k]).filter(Boolean);

  /* ---------- topics of the worked steps (presentation spec A, 2026-10-31; as ui/shear.js): deck placement (6.10.3) and the overhang brackets ---------- */
  const TOPICS = { x: () => [...TPX('own', 'n', 'steel', 'c3', 'cn', 'cr', 'plPos', 'plNeg', 'dcRh'),
    { key: 'dem', title: 'Demands: deck placement moments and shear', ref: A + '3.4.2, 6.10.3.2', ids: /^(cn\.(Mc|Vu)|cd\.src)$/, res: /^cn\.Mc$/ },
    { key: 'str', title: 'Flange stresses and lateral bending', ref: A + '6.10.3.2.1, 6.10.1.6', ids: /^(cn\.(f\.|fbu$|fl$)|flsk\.)/, res: /^cn\.fbu$/ },
    { key: 'web', title: 'Web bend-buckling resistance', ref: A + '6.10.1.9.1', ids: /^cn\.(Dc|k|Fcrw)$/, res: /^cn\.Fcrw$/ },
    { key: 'rh', title: 'Hybrid factor', ref: A + '6.10.1.10.1', ids: /^cn\.Rh$/ },
    { key: 'flb', title: 'Flange local buckling', ref: A + '6.10.8.2.2', ids: /^cn\.(Fyr|FLB)$/, res: /^cn\.FLB$/ },
    { key: 'ltb', title: 'Lateral-torsional buckling', ref: A + '6.10.8.2.3', ids: /^cn\.(Cb|rt|rtE|Lp|FyrL|Lr|Fe|ge|gov|LTB)$/, res: /^cn\.LTB$/ },
    { key: 'fnc', title: 'Nominal flexural resistance of the compression flange', ref: A + '6.10.8.2.1', ids: /^cn\.Fnc$/ },
    { key: 'gs14', title: 'GS14: top flange yielding and buckling', ref: A + '6.10.3.2.1', ids: /^cn\.(yield|buck)\.ok$/ },
    { key: 'gs15', title: 'GS15: tension flange and web bend-buckling', ref: A + '6.10.3.2.2, 6.10.3.2.3', ids: /^cn\.(tens|web)\.ok$/ },
    { key: 'gs16', title: 'GS16: web shear during deck placement', ref: A + '6.10.3.3', ids: /^cn\.sh\./ },
    { key: 'ohd', title: 'OH6: drop of the overhang edge from the rotation of the exterior girder', ref: 'Idaho DOT Bridge Design Manual 6.10.3.4, A6.1', ids: /^oh\.drop\./, res: /^oh\.drop\.D$/ },   // SBOHR
    { key: 'ohl', title: 'Overhang bracket loads', ref: A + '6.10.3.4, C6.10.3.4', ids: /^oh\.(Fl|Pl|Ml|Mu)$/, res: /^oh\.Ml$/ },
    { key: 'ohs', title: 'Overhang: flange stresses and lateral bending', ref: A + '6.10.3.2.1', ids: /^oh\.(AF|fbu|fl\d+\.)/, res: /^oh\.fbu$/ },
    { key: 'ohr', title: 'Overhang: resistances', ref: A + '6.10.8.2, 6.10.1.9.1', ids: /^oh\.(Dc|k|Fcrw|FLB|LTB|rt)$/ },
    { key: 'ohh', title: 'Overhang: hybrid factor', ref: A + '6.10.1.10.1', ids: /^oh\.rh\./, res: /^oh\.rh\.Rh$/ },
    { key: 'ohc', title: 'OH1 to OH5: checks', ref: A + '6.10.3.2', ids: /^oh\..*\.ok$/ }] };
  const groups = (kind, list) => window.SharedSteps.group(list, TOPICS[kind || 'x'](), { strip: false });
  const stepsHtml = (list, kind, checks) => { const ST = checks ? window.SBDSub.stepSt(window.SBDSub.rows(checks)) : null; return window.SharedSteps.groupsHTML(groups(kind, list), { open: OPEN, item: q => stepLi(q, ST) }); };   // SBNG: checks, the rows whose failing steps are marked
  // SBTS: cs (0 the reported case, 1 the other sign case) on the § link, so that it shows that case's worked steps first
  const csA = cs => (cs == null ? '' : ` data-cncase="${cs}"`);
  const ckRows = (checks, gov, cs) => checks.map(c => `<tr${gov === c ? ' class="cn-gov"' : ''}><td class="lft">${esc(c.id)} ${tt(c.title)}</td><td>${fmt(c.demand, 2)} ${esc(c.unit)}</td><td>${fmt(c.capacity, 2)} ${esc(c.unit)}</td><td class="${cls(c.ratio)}">${rtx(c)}</td><td class="lft">${esc(c.ref.replace('AASHTO LRFD 10th Ed. ', ''))}</td><td><a class="wk" href="#st-${esc(c.step)}"${csA(cs)}>§</a></td></tr>`).join('');
  const sgn = q => (q && q.side > 0 ? 'positive' : 'negative');
  const ckHead = '<thead><tr><th class="lft">Check</th><th>Demand</th><th>Capacity</th><th>Ratio</th><th class="lft">AASHTO LRFD 10th Ed.</th><th></th></tr></thead>';

  const gLine = (P, g) => 'G' + (window.SBDModel.designLine(P, g) + 1);
  function render(host, ctx) {
    css();
    const P = ctx.P, g = P.girders[ctx.g] || P.girders[0], stale = (!S.R && !S.err) || S.key !== key(ctx), ext = srcOf(P) === 'file' ? null : window.SBDModel.isExtGirder(P, g), oh = ohInputs(P), GP = window.SBDConstr.projFactors(P), OG = ohOldGam(P);   // SPERR2: a run that ended in an error is current (its message shows), not out of date
    const opt = (v, t, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${t}</option>`;
    const AUI = window.SBDAnalysisUI, AN = window.SBDAnalysis;
    let h = (AUI && AUI.srcBar ? AUI.srcBar({ src: srcOf(P), auto: !S.src && !(window.SBDCustomDemands && window.SBDCustomDemands.srcGet(P, 'cn')), rd: AN && AN.ready ? AN.ready(P, P.girders[ctx.g] ? ctx.g : 0) : null, g: g.label || g.id, plName: S.plName }) : '')
      + `<section class="sec"><div class="secHead">Constructibility (deck placement): demands and options</div><div class="secBody">
      <div class="fRow"><label for="cn_src">Demands</label><select id="cn_src">${opt('project', 'This project (analysis, pour sequence)', srcOf(P))}${opt('file', 'Hand-off file (GirderDetail → ST-Girder)', srcOf(P))}${window.SBDCustomDemands ? opt('custom', 'Custom (entered)', srcOf(P)) : ''}</select></div>
      ${srcOf(P) === 'file' ? `<div class="fRow"><label for="cn_file">File</label><input type="file" id="cn_file" accept=".json,application/json"><span class="unit">${esc(S.plName)}</span></div>` : ''}
      ${(() => { const skOn = window.SBDFraming.skOn(P.framing);   // SKOFF (2026-12-01): what blank or 0 means with the C6.10.1 setting on and off
        return `<div class="fRow"><label for="cn_flC">f<sub>ℓ</sub> during deck placement (first order; blank or 0: ${skOn ? 'from skew, C6.10.1' : 'none, the C6.10.1 skew estimate is off in <a href="#" data-sbset="framing.flSkOn">Settings</a>'})</label><input type="number" step="any" min="0" id="cn_flC" value="${flOf(P) || ''}" placeholder="${skOn ? `${fmt(window.SBDFraming.design(P, ctx.g).fl, 2)} (skew)` : '0 (off)'}"><span class="unit">ksi (GS14, GS15; saved with the project)</span></div>`; })()}
      <p class="note">M<sub>c</sub> = ${nf(GP.cdc)}M<sub>DCc</sub> + ${nf(GP.ccl)}M<sub>CL</sub> and V<sub>u</sub> = ${nf(GP.cdc)}V<sub>DC1</sub> + ${nf(GP.ccl)}V<sub>CL</sub> on the noncomposite steel section (AASHTO LRFD 10th Ed. 3.4.2.1, 6.10.3.4.1${GP.eta !== 1 ? `; 1.25 and 1.50 × the owner's η = ${fmt(GP.eta, 3)}, <a href="#" data-cngoin="proj">Project tab</a>; m not applied` : ''}); φ<sub>f</sub> = φ<sub>v</sub> = 1.0.
      GS14: Eqs. 6.10.3.2.1-1, -2 (F<sub>nc</sub> from 6.10.8.2 with R<sub>b</sub> = 1.0); GS15: Eq. 6.10.3.2.1-3 and 6.10.3.2.2-1; GS16: Eq. 6.10.3.3-1.${ext ? ' Exterior girder: OH1–OH5 with the overhang bracket loads below (C6.10.3.4).' : ''} The demand source (a hand-off file is not) and f<sub>ℓ</sub> entered is.</p>
      ${window.SBDConstr.notes(S.R && S.R.F ? S.R.F.locs.some(L => L.M.DCc !== 0) : true, S.R && S.R.F ? !!S.R.F.sides : srcOf(P) === 'project').map(t => `<p class="note">${esc(t)}</p>`).join('')}</div></section>`;
    if (window.SBDFramingUI && window.SBDFramingUI.skewOffHtml) h += window.SBDFramingUI.skewOffHtml(P, { id: 'cn-skoff', fl: flOf(P), what: 'Constructibility' });   // SKOFF (2026-12-01): '' with the setting on
    // SBPOS (2026-12-29): exterior by the line; an interior line says where the bracket checks are
    if (ext === false) h += `<p class="note" id="cn-ohext">Overhang brackets (OH1–OH5, AASHTO LRFD 10th Ed. Art. 6.10.3.4, C6.10.3.4) and the overhang edge drop (OH6): checked on the exterior girders only, G1 and G${Math.round(+(P.xs || {}).nb) || 'n'}. ${gLine(P, g)} is interior; choose an exterior line above the tab for the bracket inputs and checks.</p>`;
    if (ext) h += `<section class="sec"><div class="secHead">Overhang brackets, exterior girder (saved with the project)</div><div class="secBody">
      ${OHF.map(([k, l, u]) => `<div class="fRow"><label for="cn_oh_${k}">${l}</label><input type="number" step="any" id="cn_oh_${k}" data-oh="${k}" value="${esc(oh[k])}"><span class="unit">${u}</span></div>`).join('')}
      ${(() => { const q = window.SBDConstr.hbUse(P, g, oh), t = window.SBDConstr.hbText(q), H = s => window.SBDSub ? window.SBDSub.html(s) : esc(s); return !t ? '' : q.on ? `<div class="alert" id="cn-hb">${H(t)}</div>` : `<p class="note" id="cn-hb">${H(t)}</p>`; })()}
      ${(() => { const t = window.SBDConstr.webText(window.SBDConstr.hbUse(P, g, oh)); return t ? `<div class="alert" id="cn-web">${window.SBDSub ? window.SBDSub.html(t) : esc(t)}</div>` : ''; })()/* SBOHR */}
      ${/* SBOHB (2026-12-29): the brackets' torsion on the exterior girder: who resists it (P.constr.oh.tor) */(() => { const T = torOf(P), t = T ? window.SBDConstr.torText(T) : '', H = s => window.SBDSub ? window.SBDSub.html(s) : esc(s);
        return `<div class="fRow"><label for="cn_oh_tor">Bracket torsion on the exterior girder resisted by</label><select id="cn_oh_tor">${opt('temp', 'Temporary ties and struts (contractor\'s design)', window.SBDConstr.torCarry(oh))}${opt('brace', 'Cross-frames or diaphragms (checked)', window.SBDConstr.torCarry(oh))}</select></div>${t ? `<p class="note" id="cn-tor">${H(t)} <a href="#" data-gotab="cf">Open the ${window.SBDCrossframes.cfDiaOn(P.crossframes || {}) ? 'Diaphragms' : 'Cross-frames'} tab</a></p>` : ''}`; })()}
      <div class="fRow"><label>R<sub>h</sub> (overhang checks)</label><span class="unit">computed at each overhang row from its steel section and the plate grades (AASHTO LRFD 10th Ed. Art. 6.10.1.10.1), as for GS14 and GS15; worked in the overhang row's steps</span></div>
      ${(() => { const v = ((P.constr || {}).oh || {}).Rh; return v != null && v !== '' && +v !== 1 ? `<div class="alert">This project has an R<sub>h</sub> of ${esc(v)} saved from this card's former input; it is <b>no longer used</b> (R<sub>h</sub> is computed, engineer decision 2026-12-03). It stays in the project file unchanged.</div>` : ''; })()}
      <div class="fRow"><label>γ<sub>DC</sub> / γ construction</label><span style="display:inline-block;min-width:8em;font-weight:600">${nf(GP.cdc)} / ${nf(GP.ccl)}</span><span class="unit">the deck placement factors above (3.4.2.1${GP.eta !== 1 ? `, × η ${fmt(GP.eta, 3)}` : ''}; <a href="#" data-cngoin="proj">owner η: Project tab</a>)</span></div>
      ${OG.length ? `<div class="alert">This project has bracket load factors saved from this card's former inputs that differ from the deck placement factors and are <b>no longer used</b>: ${OG.map(q => `${q.label} ${esc(q.was)} (now ${nf(q.now)})`).join('; ')}. They stay in the project file unchanged.</div>` : ''}
      <div class="fRow"><button type="button" id="cn_oh_fill" title="Deck width carried by the brackets, overhang deck thickness and w_c from the Cross-section and Materials tabs">Fill from cross-section</button><span class="unit">${(() => { const F = window.SBDConstr.ohFill(P, ctx.g); return F.err ? esc(F.err) : `from the cross-section: w<sub>OH</sub> ${fmt(F.vals.wOH, 2)} in, t<sub>OH</sub> ${fmt(F.vals.tOH, 2)} in, w<sub>c</sub> ${fmt(F.vals.wc, 3)} kcf <details style="display:inline"><summary class="wk">§ worked</summary>${stepsHtml(F.steps)}</details>`; })()}</span></div>
      <p class="note">GirderDetail's Deck overhang defaults (common planning values; confirm against the contractor's brackets and finishing machine). ${gLine(P, g)} is an exterior line (G1 or G${Math.round(+(P.xs || {}).nb) || 'n'}), so its brackets are checked whatever its girder type; the inputs are the same for both exterior lines. The deck weight is factored by γ<sub>DC</sub>, all other bracket loads by the construction factor. The deck slab and overhang design are not part of this app; only the girder's flange lateral bending is checked here, and the brackets' torsion at its braces as chosen above.</p></div></section>`;
    if (srcOf(P) === 'custom' && window.SBDCustomDemands) h += window.SBDCustomDemands.card(P, 'cn', ctx.g);   // the entered rows (ui/demands.js)
    h += `<div class="alert stale"${stale ? '' : ' hidden'}><span>Constructibility results are out of date: inputs changed or nothing calculated yet.</span><button type="button" class="primary" id="cn_calc">Calculate</button></div>`;
    if (S.err && !stale) h += `<div class="alert err">${esc(S.err)}</div>`;
    else if (S.R && !stale) {
      const R = S.R, rows = R.rows, ga = R.govAll;
      const oth = o => !!(o.cs && o.cs !== o.row);   // SBTS: the item comes from the other (non-governing) sign case of that location
      const cell = o => !o ? '<td>—</td>' : o.drop ? `<td class="${cls(o.ratio)}">${rtx(o.check)} <a class="wk" href="#st-oh.drop.ok">§</a><br><span class="cn-na">${fmt(o.row.x, 2)} ft</span></td>` : o.row.checks && o.row.conC ? `<td class="${cls(o.ratio)}" data-cnsel="${rows.indexOf(o.row)}"${oth(o) ? ' data-cncase="1"' : ''} title="${esc(o.check.id + ' ' + o.check.key + ' at ' + fmt(o.row.x, 2) + ' ft' + (o.row.alt ? `, ${sgn(o.cs)} M_DCc case` : ''))}">${rtx(o.check)}<br><span class="cn-na">${fmt(o.row.x, 2)} ft${o.row.alt ? `, ${sgn(o.cs)} case` : ''}</span></td>`
        : `<td class="${cls(o.ratio)}" data-ohsel="${R.oh.rows.indexOf(o.row)}">${rtx(o.check)}<br><span class="cn-na">${esc(o.check.id)}, ${fmt(o.row.x, 2)} ft</span></td>`;
      h += '<div id="gfx_cn"></div>';   // graphics (ui/gfxa.js)
      h += `<section class="sec"><div class="secHead">Constructibility results</div><div class="secBody"><p class="note">${R.what}</p>
        ${ga ? `<p>Governing: <b>${esc(ga.check.id)}</b> ${tt(ga.check.title)} at x = ${fmt(ga.row.x, 2)} ft: ratio <b class="${cls(ga.ratio)}">${rtx(ga.check)}</b>.</p>` : ''}
        ${R.oh && R.oh.errors && R.oh.errors.length ? `<div class="alert err">Overhang brackets: ${esc(R.oh.errors.join(' '))}</div>` : ''}
        <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Span</th><th>Top flange in compression (GS14, GS15 web)</th><th>Bottom flange in compression</th><th>Tension flange (GS15)</th><th>Shear (GS16)</th>${R.oh ? '<th>Overhang OH1–OH4</th><th>f<sub>ℓ</sub> ≤ 0.6F<sub>y</sub> (OH5)</th>' + (R.oh.drop ? '<th>Overhang edge drop (OH6)</th>' : '') : ''}</tr></thead><tbody>
        ${R.spans.map(s => `<tr><td class="lft">${s.span}</td>${cell(s.top)}${cell(s.bot)}${cell(s.tens)}${cell(s.shear)}${R.oh ? cell(s.oh) + cell(s.ohfl) + (R.oh.drop ? cell(s.ohd) : '') : ''}</tr>`).join('')}</tbody></table></div>
        <p class="note">Each cell: the largest ratio in the span and the station; click it for the checks and the worked steps.${rows.some(q => q.alt) ? ' Where both signs of the deck-placement moment occur at a station, both cases count here; the cell names the case.' : ''}</p>
        <div class="tscroll cn-list"><table class="tbl"><thead><tr><th class="lft">Location</th><th>x (ft)</th><th>M<sub>c</sub> (kip-ft)</th><th>Flange in compression</th><th class="lft">Governing check</th><th>Ratio</th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr data-cnsel="${i}" class="${i === S.sel ? 'sel' : ''}${r === R.gov ? ' cn-gov' : ''}"><td class="lft">${esc(r.name)}</td><td>${fmt(r.x, 2)}</td><td>${fmt(r.Mc, 1)}</td><td>${r.conC.lab}${r.alt ? `<br><span class="cn-na">${sgn(r)} case; ${sgn(r.alt)} also checked</span>` : ''}</td><td class="lft">${esc(r.gov.id)} ${tt(r.gov.title)}</td><td class="${cls(r.gov.ratio)}">${rtx(r.gov)}</td></tr>`).join('')}
        </tbody></table></div></div></section>`;
      const r = rows[S.sel] || rows[0];
      if (r) {
        // SBTS (2026-11-10): both sign cases of the deck-placement moment at this location; the reported (governing) case first, the other below
        const two = !!r.alt, cs0 = two ? 0 : null, rs = two && S.cs ? r.alt : r;
        const kvOf = (q, cs) => `<div class="kv"><div><span>M<sub>c</sub></span><span>${fmt(q.Mc, 1)} kip-ft <a class="wk" href="#st-cn.Mc"${csA(cs)}>§</a></span></div><div><span>L<sub>b</sub> / C<sub>b</sub> (deck placement)</span><span>${fmt(q.LbC, 2)} ft / ${fmt(q.CbCu, 3)}${q.ltC.npr ? ` (nonprismatic, ${q.ltC.npr.kind === 'ge' ? '6.10.8.2.3c' : 'simplification'})` : ''} <a class="wk" href="#st-cn.Cb"${csA(cs)}>§</a></span></div>
          <div><span>F<sub>nc</sub> (FLB / LTB)</span><span>${fmt(q.ltC.FLB, 2)} / ${fmt(q.ltC.LTB, 2)} ksi <a class="wk" href="#st-cn.Fnc"${csA(cs)}>§</a></span></div>${cs === 1 ? '' : `<div><span>Panel</span><span>${q.do > 0 ? `d<sub>o</sub> = ${fmt(q.do, 1)} in${q.end ? ', end panel' : ''}` : 'unstiffened'}</span></div>`}</div>`;
        h += `<section class="sec"><div class="secHead">${esc(r.name)}: deck placement checks</div><div class="secBody">${two ? `<p class="note">Both signs of the deck-placement moment occur here and both are checked (6.10.3.4.1). Reported: the ${sgn(r)}-moment case (it governs), ${r.conC.lab} flange in compression.</p>` : ''}<div class="tscroll"><table class="tbl">${ckHead}<tbody>${ckRows(r.checks, r.gov, cs0)}</tbody></table></div>
          ${kvOf(r, cs0)}
          ${two ? `<h4 class="sub">Also checked: the ${sgn(r.alt)}-moment case, ${r.alt.conC.lab} flange in compression (not governing)</h4><div class="tscroll"><table class="tbl">${ckHead}<tbody>${ckRows(r.alt.checks, r.alt.gov, 1)}</tbody></table></div>${kvOf(r.alt, 1)}` : ''}</div></section>
          <section class="sec"><div class="secHead">Worked steps, ${esc(r.name)}${two ? `, ${sgn(rs)}-moment case${rs === r ? ' (governing)' : ' (not governing)'}` : ''}</div><div class="secBody">${two ? `<p class="fRow"><button type="button" id="cn_case">Show the worked steps of the ${sgn(rs === r ? r.alt : r)}-moment case</button></p>` : ''}<p class="note">AASHTO LRFD 10th Ed. (2024); y up from the bottom of the steel; tension +. The steel section properties are worked on the Section properties tab (sec.s).</p>${stepsHtml(stepsOf(R, rs), undefined, rs.checks)}</div></section>`;
      }
      if (R.oh && !(R.oh.errors && R.oh.errors.length)) { const O = R.oh, q = O.rows[S.ohSel] || O.rows[0];
        h += `<section class="sec"><div class="secHead">Overhang brackets: flange lateral bending (exterior girder, OH1–OH5)</div><div class="secBody">
          <p class="note">One location per span: the largest ${nf(GP.cdc)}M<sub>DC1</sub> + ${nf(GP.ccl)}M<sub>CL</sub> (GirderDetail's placement; deck placement factors, 3.4.2.1), with its plates and deck-placement L<sub>b</sub>. w<sub>u</sub> = ${fmt(O.wu, 4)} kip/ft, F<sub>ℓ</sub> = ${fmt(O.Fl, 4)} kip/ft, P<sub>ℓ</sub> = ${fmt(O.Pl, 3)} kip <a class="wk" href="#st-oh.Fl">§</a>${O.given ? ' (as stored in the hand-off file)' : ''}.</p>
          <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Location</th><th>M<sub>u</sub> (kip-ft)</th><th>M<sub>ℓ</sub> (kip-in)</th><th class="lft">Governing</th><th>Ratio</th></tr></thead><tbody>
          ${O.rows.map((o, i) => `<tr data-ohsel="${i}" class="${i === S.ohSel ? 'sel' : ''}"><td class="lft">${esc(o.name)}</td><td>${fmt(o.Mu, 1)}</td><td>${fmt(o.Ml, 1)}</td><td class="lft">${esc(o.gov.id)}</td><td class="${cls(o.gov.ratio)}">${rtx(o.gov)}</td></tr>`).join('')}</tbody></table></div>
          ${q ? `<h4 class="sub">${esc(q.name)}</h4><div class="tscroll"><table class="tbl">${ckHead}<tbody>${ckRows(q.checks, q.gov)}</tbody></table></div>${stepsHtml(q.steps, undefined, q.checks)}` : ''}</div></section>`;
        if (O.drop) { const E = O.drop, H = s => window.SBDSub ? window.SBDSub.html(s) : esc(s), s3 = a => fmt(a[0] + a[1] + a[2], 3);   // SBOHR (2026-12-29): OH6
          h += `<section class="sec" id="cn-drop"><div class="secHead">Overhang edge drop from the rotation of the exterior girder (OH6)</div><div class="secBody">${window.SBDConstr.dropNotes(P).map(t => `<p class="note">${H(t)}</p>`).join('')}
            <div class="tscroll"><table class="tbl">${ckHead.replace('AASHTO LRFD 10th Ed.', 'Reference')}<tbody>${ckRows([E.check], E.check)}</tbody></table></div>
            <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Brace panel (ft)</th><th>Length (ft)</th><th>Top flange I (in⁴)</th><th>Bottom flange I (in⁴)</th><th>δ<sub>t</sub> (in)</th><th>δ<sub>b</sub> (in)</th><th>Rotation (rad)</th><th>Edge drop (in)</th><th>Ratio</th></tr></thead><tbody>
            ${E.rows.map(o => `<tr${o === E.gov ? ' class="cn-gov"' : ''}><td class="lft">${fmt(o.x0, 2)} to ${fmt(o.x1, 2)}</td><td>${fmt(o.L, 2)}</td><td>${fmt(o.It, 1)}</td><td>${fmt(o.Ib, 1)}</td><td>${s3(o.t)}</td><td>${s3(o.b)}</td><td>${fmt(o.th, 5)}</td><td>${fmt(o.drop, 3)}</td><td class="${cls(o.drop / E.lim)}">${fmt(o.drop / E.lim, 3)}</td></tr>`).join('')}</tbody></table></div>
            <p class="note">Worked: the governing panel, ${fmt(E.gov.x0, 2)} to ${fmt(E.gov.x1, 2)} ft.${E.check.ok ? '' : ' To reduce the drop: closer cross-frames or diaphragms, wider flanges, a smaller overhang, or temporary bracing between the girders shown on the plans (Idaho DOT Bridge Design Manual Art. 6.10.3).'}</p>${stepsHtml(E.steps, undefined, [E.check])}</div></section>`; } }
    }
    host.innerHTML = h;
    window.SharedSteps.wire(host, { onToggle: (k, open) => { if (open) OPEN.add(k); else OPEN.delete(k); } });
    { const sl = host.querySelector('#gfx_cn'); if (sl && S.R && !stale && !S.err && window.SBDGfxA) window.SBDGfxA.constr(sl, { P, gi: ctx.g, R: S.R, sel: S.sel, onSelect: k => { S.sel = k; S.cs = 0; redraw(); } }); }
    const on = (sel, ev, f) => host.querySelectorAll(sel).forEach(el => el.addEventListener(ev, f));
    const redraw = () => render(host, ctx);
    on('#cn_src', 'change', e => { const v = e.target.value; S.src = v === 'file' ? 'file' : null;   // saved with the project (P.demandSrc.cn), a file for the page view
      if (window.SBDCustomDemands) window.SBDCustomDemands.srcSet(P, 'cn', v === 'file' ? null : v); if (ctx.changed && v !== 'file') ctx.changed(); else redraw(); });
    if (srcOf(P) === 'custom' && window.SBDCustomDemands) window.SBDCustomDemands.wire(host, P, 'cn', ctx.g, () => (ctx.changed ? ctx.changed() : redraw()));
    on('#cn_flC', 'change', e => { const t = e.target.value, v = t === '' ? 0 : Number(t); if (!(isFinite(v) && v >= 0)) return; P.constr = P.constr || {}; if (v > 0) P.constr.flC = v; else delete P.constr.flC; if (ctx.changed) ctx.changed(); else redraw(); });
    on('[data-oh]', 'change', e => { const v = Number(e.target.value); if (!isFinite(v)) return; P.constr = P.constr || {}; P.constr.oh = { ...ohInputs(P), ...(P.constr.oh || {}), [e.target.dataset.oh]: v }; if (ctx.changed) ctx.changed(); else redraw(); });
    on('#cn_oh_tor', 'change', e => { P.constr = P.constr || {}; const o = { ...ohInputs(P) }; if (e.target.value === 'brace') o.tor = 'brace'; else delete o.tor; P.constr.oh = o; if (ctx.changed) ctx.changed(); else redraw(); });   // SBOHB
    on('[data-cngoin]', 'click', e => { e.preventDefault(); const b = document.querySelector(`#inTabs [data-itab="${e.currentTarget.dataset.cngoin}"]`); if (b) b.click(); });   // ETAC: link to the owner η (no input change)
    on('#cn_calc', 'click', () => { calc(ctx); redraw(); });
    // "Fill from cross-section" (SB2-C2, GirderDetail XS11): with a confirmation, never automatic; the permanent barrier is not a bracket load
    on('#cn_oh_fill', 'click', () => { const F = window.SBDConstr.ohFill(P, ctx.g); if (F.err) { alert('Fill from cross-section\n\n' + F.err); return; }
      const cur = ohInputs(P), K = [['wOH', 'Deck width carried by the brackets', 'in', 2], ['tOH', 'Overhang deck thickness', 'in', 2], ['wc', 'w_c', 'kcf', 3]];
      if (!confirm(`Fill the overhang bracket inputs from the cross-section?\n\n${K.map(([k, l, u, d]) => `${l}: ${cur[k]} → ${fmt(F.vals[k], d)} ${u} (${F.why[k]})`).join('\n')}\n\nThe permanent barrier or railing is not a bracket load (placed after the deck forms are stripped).`)) return;
      P.constr = P.constr || {}; P.constr.oh = { ...cur, ...(P.constr.oh || {}), wOH: F.vals.wOH, tOH: F.vals.tOH, wc: F.vals.wc }; if (ctx.changed) ctx.changed(); else redraw(); });
    on('#cn_file', 'change', e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(String(rd.result)), ck = window.SBDDemandFile.check(j); if (!ck.ok) throw new Error(ck.error); const pl = ck.pl;   // B1: GirderDetail hand-offs only (engine/demandfile.js)
        S.pl = pl; S.plName = f.name; S.err = ''; } catch (er) { alert('Cannot read this file: ' + er.message); /* nothing changed: the previous file, if any, stays */ } redraw(); };
      rd.readAsText(f); });
    on('#cn_case', 'click', () => { S.cs = S.cs ? 0 : 1; redraw(); });   // SBTS: the other sign case's worked steps
    // SBTS: a § link of the other case (or of the reported case while the other is shown): switch the steps shown, then follow the same link
    on('a[data-cncase]', 'click', e => { const a = e.currentTarget, cs = +a.dataset.cncase, hr = a.getAttribute('href'); if (cs === (S.cs ? 1 : 0)) return;
      e.preventDefault(); S.cs = cs; redraw(); const b = host.querySelector(`a[data-cncase="${cs}"][href="${hr}"]`); if (b) b.click(); });
    on('[data-cnsel]', 'click', e => { S.sel = +e.currentTarget.dataset.cnsel; S.cs = e.currentTarget.dataset.cncase === '1' ? 1 : 0; redraw(); const t = host.querySelector('.cn-list tr.sel'); if (t) t.scrollIntoView({ block: 'nearest' }); });
    on('[data-ohsel]', 'click', e => { S.ohSel = +e.currentTarget.dataset.ohsel; redraw(); });
    on('[data-gotab]', 'click', e => { e.preventDefault(); const b = document.querySelector(`#tabBar [data-otab="${e.currentTarget.dataset.gotab}"]`); if (b) b.click(); });
  }

  /* stepsOf(R, r): the worked steps of location r; with custom demands the step that names them first (custom demands PR) */
  const stepsOf = (R, r) => (R && R.custom ? [window.SBDCustomDemands.step('cn', R.custom, r.x)].concat(r.steps) : r.steps);
  window.SBDConstrUI = { ohOldGam, render, build, TOPICS, groups, stepsOf };
})();
