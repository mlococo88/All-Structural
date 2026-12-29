/* apps/steel-bridge/ui/analysis.js — the Analysis card of Steel Bridge Design (window.SBDAnalysisUI).
   Classic script. Needs window.SBDAnalysis (engine/analysis.js), SharedSteps, SharedUnits.
   inputs(P, gi) / onInputChange(el, P, gi) (AIN, 2026-11-09): the analysis inputs on the Loads input tab (project.analysis, girder.loadsManual,
   girder.dfManual and the "Override calculated value" boxes girder.loadsOverride / girder.dfOverride), moved there from this tab.
   draw(el, ctx): renders the girder line and the loads and factors used (read-only, linked to where each is worked), the Calculate button, the diagrams (plain SVG), the station table, the reactions, a one-line
   deflection summary (DEFL, 2026-11-09: the LL deflection check SA3, the dead-load deflection diagram, the station table's deflection view
   and the deflection and camber worked steps moved to the Deflection tab, ui/deflection.js), the deck placement sequence and the worked steps. ctx = { P, gi, changed() }. Results are kept until the
   project changes; then they are marked out of date (plan §5: no recalculation on every keystroke). */
(function () {
  'use strict';
  const AN = () => window.SBDAnalysis, ST = () => window.SharedSteps, U = () => window.SharedUnits;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = (x, d) => U().fmt(x, d);
  let res = null, resKey = '', busy = false, view = 'M';
  let fac = null, facKey = '', facBusy = false, facView = 'strI';   // SBFD (2026-11-19): the factored diagrams (ui/factored.js) of res, the combination shown (page view only)
  const card = (title, body, id) => `<section class="sec"${id ? ` id="${id}"` : ''}><div class="secHead">${title}</div><div class="secBody">${body}</div></section>`;
  const wk = (id, t) => `<a class="wk" href="#st-${esc(id)}">${t || '§'}</a>`;
  const keyOf = (P, gi) => JSON.stringify([P, gi]);

  /* ---------- inputs: the Loads input tab (AIN, 2026-11-09: moved from this tab; the stored paths are unchanged: project.analysis,
     girder.loadsManual, girder.dfManual; new: girder.loadsOverride, girder.dfOverride, the "Override calculated value" boxes) ---------- */
  const IM_SRC = 'AASHTO LRFD 10th Ed. Table 3.6.2.1-1';
  const blank = v => v == null || v === '' || (typeof v === 'number' && Number.isNaN(v));
  const numIn = (scope, k, label, unit, v, ph, mk) => `<div class="fRow${mk ? ' lov-on' : ''}"><label for="an_${scope}_${k}">${label}${mk || ''}</label><input type="number" step="any" id="an_${scope}_${k}" data-an="${scope}" data-k="${k}" value="${blank(v) ? '' : esc(v)}"${ph != null && ph !== '' ? ` placeholder="${esc(ph)}"` : ''}><span class="unit">${unit}</span></div>`;
  /* SBLO (2026-11-13; engineer decisions SB-7, SB-9): entering a line's overrides (opt.lov = { j, o (the line's entry or {}), T (the type) }):
     an override box is a choice "as the type (on / off) | on | off"; a field the line overrides carries the marker (lovMk). */
  const lovMk = j => ` <span class="lov-mk" title="Entered for line G${j + 1} only (overrides the girder type)">● G${j + 1}</span>`;
  const lovSel = (id, label, k, typeOn, own, j) => `<div class="fRow${typeof own === 'boolean' ? ' lov-on' : ''}"><label for="${id}">${label}${typeof own === 'boolean' ? lovMk(j) : ''}</label><select id="${id}" data-an="lovb" data-k="${k}"><option value=""${typeof own !== 'boolean' ? ' selected' : ''}>As the girder type (${typeOn ? 'on' : 'off'})</option><option value="true"${own === true ? ' selected' : ''}>On, line G${j + 1}</option><option value="false"${own === false ? ' selected' : ''}>Off, line G${j + 1}</option></select></div>`;
  const chk = (id, label, on, k, sc, unit) => `<div class="fRow"><label for="${id}">${label}</label><input type="checkbox" id="${id}" data-an="${sc || 'ov'}" data-k="${k || (id === 'an_ov_l' ? 'loadsOverride' : 'dfOverride')}"${on ? ' checked' : ''}><span class="unit">${unit || 'off: the calculated value is used'}</span></div>`;
  const kf = v => isFinite(v) ? f(v, 4) : '—';
  /* ctxOf(P, gi): the girder, its loads module result, its loads and factors (engine/analysis.js), and whether each override is on */
  function ctxOf(P, gi) {
    const g = P.girders[gi], mod = g.loads && g.df ? null : AN().moduleOf(P, gi), M = mod && mod.G ? mod.G : null;
    const LD = AN().loadsOf(P, g, mod), DF = AN().dfOf(P, g, P.spans.lengths.length, mod);
    const rgOk = !!(mod && mod.R && mod.R.regions);
    return { g, mod, M, LD, DF, ovL: AN().deadOverride(g, M), ovD: AN().dfOverride(g, rgOk), rgOk };
  }
  /* the calculated value of a dead load (the loads module), for the read-only column and the box's placeholder */
  const calcL = (C, k) => C.M ? ({ DC1wet: C.M.DC1, DC2: C.M.DC2, DW: C.M.DW, UT: C.M.UT, UF: C.M.UF, PL: C.M.PL })[k] : null;
  const calcD = (C, k) => { if (!C.rgOk || !C.mod) return null; const R = C.mod.R, j = C.mod.j, s0 = R.regions.find(r => r.id === 's0'), p1 = R.regions.find(r => r.id === 'p1');
    if (!s0) return null; return k === 'gDef' ? s0.gDef : k === 'gMpier' ? (p1 ? p1.members[j].gM : null) : s0.members[j][k]; };
  /* allowRow(P, C, S, A0) (SBALLOW, 2026-11-24): the girder steel detail allowance of the Analysis settings. The box (analysis.steelAllowPct,
     saved as before) only when the analysis of this girder uses it (SBDAnalysis.allowFor: neither the girder loads nor the loads module give
     one); otherwise the value used, read-only and grey, with its source and a link to where it is entered (the stored setting is kept). */
  function allowRow(P, C, S, A0) {
    const al = AN().allowFor(P, C.g, C.mod);
    if (al.src === 'setting') return numIn('a', 'steelAllowPct', 'Girder steel detail allowance', '%', S.steelAllowPct);
    const kept = blank(A0.steelAllowPct) ? '' : ` The Analysis setting entered before (${esc(A0.steelAllowPct)} %) is kept and used only when neither gives a value.`;
    const where = al.src === 'module'
      ? `from the loads module: Steel detail allowance (<a href="#" data-itgo="loads" data-sbset="xs.allow">Settings › Superimposed dead load</a>; blank there: 0 %)`
      : 'from the girder loads of the imported hand-off (girder.loads.steelAllowPct; not entered in this app)';
    return `<div class="fRow sb-allow-used"><label for="an_a_steelAllowPct_used">Girder steel detail allowance</label><input type="number" id="an_a_steelAllowPct_used" value="${esc(al.pct)}" disabled readonly style="background:#eee;color:#666" title="Used by the analysis; entered elsewhere (see the note)"><span class="unit">%</span></div>
      <p class="note">Detail allowance used by the analysis of this girder: <b>${f(al.pct, 1)} %</b>, ${where}; worked in DC1 on the <a href="#" data-gotab="an">Analysis tab</a> (steps an.wst*).${kept}</p>`;
  }
  function inputs(P, gi, opt) {
    const S = AN().settings(P), A0 = P.analysis || {}, C = ctxOf(P, gi), g = C.g, LV = opt && opt.lov ? opt.lov : null, T = LV ? LV.T : g;
    const Lm = LV ? (LV.o.loadsManual || {}) : g.loadsManual || {}, Dm = LV ? (LV.o.dfManual || {}) : g.dfManual || {}, LD = C.LD, gl = esc(g.label || g.id) + (LV ? `, line G${LV.j + 1}` : '');
    const TL = T.loadsManual || {}, TD = T.dfManual || {}, mk = (o, k) => LV && isFinite(o[k]) && o[k] != null && o[k] !== '' ? lovMk(LV.j) : '';
    const phL = (k, c) => LV && TL[k] != null && TL[k] !== '' && isFinite(TL[k]) ? `type: ${TL[k]}` : c, phD = (k, c) => LV && TD[k] != null && TD[k] !== '' && isFinite(TD[k]) ? `type: ${TD[k]}` : c;
    const ovBox = (id, label, on, k, typeOn) => LV ? lovSel(id, label, k, typeOn, LV.o[k], LV.j) : chk(id, label, on, k);
    const sel = (k, label, opts) => `<div class="fRow"><label for="an_a_${k}">${label}</label><select id="an_a_${k}" data-an="a" data-k="${k}">${opts.map(([v, t]) => `<option value="${v}"${String(S[k] == null ? '' : S[k]) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
    const imSrc = (k, d) => blank(A0[k]) ? `blank: ${d} % (${IM_SRC})` : `entered (${IM_SRC}: ${d} %)`;
    const line = C.mod && C.mod.j != null ? C.mod.j : AN().lineOf(P, g), see = '<a href="#" data-gotab="loads">Loads &amp; LLDF tab</a>';
    let h = card('Analysis settings', `
      ${numIn('a', 'im', 'IM, truck and tandem', `% — ${imSrc('im', 33)}`, A0.im, 33)}${numIn('a', 'imf', 'IM, fatigue truck', `% — ${imSrc('imf', 15)}`, A0.imf, 15)}
      ${sel('crack', 'Cracked zones (6.10.1.5)', [['none', 'None: deck effective over the whole length'], ['15', '15 % of the spans either side of each pier'], ['dl', 'Negative dead-load moment region']])}
      ${numIn('a', 'deflLimit', 'LL deflection limit L/', '(2.5.2.6.2)', S.deflLimit)}
      ${sel('deflSidewalk', 'Sidewalk or pedestrians, owner LL deflection limit (OWN19)', [['auto', 'Automatic: a sidewalk on the Cross-section tab'], ['yes', 'Yes'], ['no', 'No']])}
      ${sel('seq', 'Deck placement sequence (6.10.3.4.1)', [['on', 'On'], ['off', 'Off']])}${sel('seqMod', 'Hardened pours act with', [['n', 'n'], ['3n', '3n']])}
      <div class="fRow"><label for="an_a_seqCustom">Pours (optional)</label><input type="text" id="an_a_seqCustom" data-an="a" data-k="seqCustom" value="${esc(S.seqCustom)}" style="width:180px"><span class="unit">from–to per row (none: automatic)</span></div>
      ${allowRow(P, C, S, A0)}
      ${sel('haunchInStiffness', 'Haunch in the composite stiffness', [['', 'As the owner rule (OWN8)'], ['true', 'Yes'], ['false', 'No']])}
      <p class="note">Used by the <a href="#" data-gotab="an">Analysis tab</a> (moved here from it; saved as before); the LL deflection limit, the sidewalk choice and the cracked zones also by the <a href="#" data-gotab="defl">Deflection tab</a>.</p>`, 'an-settings');
    // dead loads: the calculated values, the override box, the entered values
    const rowsL = [['DC1wet', 'DC1 wet deck (deck, haunch, SIP, other)'], ['DC2', 'DC2 (barriers, curbs, …)'], ['DW', 'DW (wearing surface)'], ['UT', 'Existing utilities (steel section)']];
    const xfStored = Array.isArray(Lm.xf) && Lm.xf.length, xfShow = xfStored && LD.src.xf !== 'module' && LD.src.xf !== 'girder';
    h += card(`Dead loads for the analysis, girder ${gl}`, `<p class="note">Calculated: <b>${C.M ? `loads module, cross-section girder G${line + 1}` : 'none (the loads module gives none: ' + esc(C.mod && C.mod.errors ? C.mod.errors[0] : 'the cross-section is not complete') + ')'}</b>${C.M ? `, worked on the ${see} (girder G${line + 1})` : ''}. Used: <b>${esc(LD.source)}</b>.</p>
      ${ovBox('an_ov_l', 'Override calculated value', C.ovL, 'loadsOverride', AN().deadOverride(T, C.M))}
      ${C.ovL ? rowsL.map(([k, t]) => numIn('l', k, t, 'klf', Lm[k], phL(k, isFinite(calcL(C, k)) ? f(calcL(C, k), 4) : ''), mk(Lm, k))).join('') + `<p class="note">Blank: the calculated value (in grey)${C.M ? '' : '; none here, so blank = 0'}.</p>` : `<p class="note">${rowsL.map(([k, t]) => `${t}: ${kf(LD[k])} klf`).join('; ')}.</p>`}
      ${xfShow ? `<div class="fRow"><label for="an_l_xf">Cross-frame point loads (stored entry)</label><input type="text" id="an_l_xf" data-an="l" data-k="xf" value="${esc((Lm.xf || []).map(q => `${q.x}:${q.P}`).join(', '))}" style="width:180px"><span class="unit">one load per row</span></div>
        <p class="note">Kept because this project stored it and has no framing: it is used until the framing is set (<a href="#" data-itgo="framing">Framing &amp; bracing tab</a>); then the frames give the point loads.</p>`
        : `<p class="note">Cross-frame point loads: ${LD.src.xf === 'module' && LD.xfInfo ? `${LD.xfInfo.n} frames, ${LD.xfInfo.tot.toFixed(2)} kip in all, from the framing and the cross-frame weights (<a href="#" data-itgo="framing">Framing &amp; bracing tab</a>)` : LD.src.xf === 'girder' ? 'from the girder loads' : 'none (the project has no framing: <a href="#" data-itgo="framing">Framing &amp; bracing tab</a>)'}.</p>`}`, 'an-dead');
    // construction live load (CLC, 2026-11-09): calculated w_CL = q_CL × b_trib, an override per girder, and the finishing machine
    const CL = LD.cl, fm = A0.fm || {}, ovC = LD.clOverride, qPh = CL.qSrc === 'entered' ? '' : String(CL.q);
    h += card(`Construction live load, girder ${gl}`, `${chk('an_a_clCalc', 'Calculate the construction live load', CL.on, 'clCalc', 'a', CL.on ? 'w<sub>CL</sub> = q<sub>CL</sub> × tributary deck width' : 'off: not calculated (0 unless entered below)')}
      ${CL.on ? numIn('a', 'qCL', 'Construction live load on the deck q<sub>CL</sub>', `psf — ${CL.qSrc === 'entered' ? 'entered' : CL.qSrc === 'owner' ? `blank: owner rule ${esc(CL.qCite)}, ${CL.q} psf` : 'blank: 20 psf (AASHTO LRFD 3.4.2.1 gives no value; this app\'s default)'}${CL.own ? `; owner minimum ${CL.own} psf (${esc(CL.ownCite)})` : ''}`, A0.qCL, qPh)
        + `<p class="note">Calculated: w<sub>CL</sub> = q<sub>CL</sub>/1000 × b<sub>trib</sub> = ${f(CL.q, 1)}/1000 × ${isFinite(CL.trib) ? f(CL.trib, 3) : '—'} ft = <b>${isFinite(CL.w) ? f(CL.w, 4) + ' klf' : '— (the tributary width needs a complete cross-section)'}</b> (b<sub>trib</sub>: cross-section girder G${line + 1}, worked on the ${see}; w<sub>CL</sub> worked on the <a href="#" data-gotab="an">Analysis tab</a>, steps an.CL.q, an.CL.w).</p>` : ''}
      ${ovBox('an_ov_c', 'Override calculated value', ovC, 'clOverride', typeof T.clOverride === 'boolean' ? T.clOverride : !!(T.loadsManual && isFinite(T.loadsManual.CL) && T.loadsManual.CL != null))}
      ${ovC ? numIn('l', 'CL', 'Construction live load w<sub>CL</sub>', `klf${CL.on && isFinite(CL.w) ? ` — calculated ${kf(CL.w)}` : ''}; blank: ${LV ? 'the type\'s value, else ' : ''}${CL.on ? 'calculated' : '0'}`, Lm.CL, phL('CL', CL.on && isFinite(CL.w) ? f(CL.w, 4) : ''), mk(Lm, 'CL')) : ''}
      <p class="note">Used: <b>${kf(LD.CL)} klf</b> (${{ girder: 'girder loads', manual: 'entered (override)', calc: 'calculated', none: 'none' }[LD.src.CL]}). The construction live load enters the deck placement checks (Constructibility tab, γ construction) on the steel section. AASHTO LRFD 10th Ed. Art. 3.4.2.1 requires construction loads but gives no value: q<sub>CL</sub> left blank is the owner's value, else 20 psf (this app's default, the overhang bracket construction load). A project saved before this calculation (2026-11-09) is not switched to it: tick the box above. The overhang bracket checks keep their own q<sub>CL</sub> (Constructibility tab, OH inputs). An entered q<sub>CL</sub> below zero is an input error: every result is withheld until q<sub>CL</sub> is zero, positive or blank.</p>`, 'an-cl');
    h += card('Finishing machine (optional)', `${numIn('fm', 'P', 'Load P<sub>fm</sub>, each of the pair', 'kip (blank: none)', fm.P)}${numIn('fm', 'e', 'Each load from its deck edge e<sub>fm</sub>', 'ft (on the overhang; blank: 0, at the edge)', fm.e)}
      <p class="note">A pair of equal point loads, one on each overhang, moving together along the bridge. Each girder takes its lever-rule share (AASHTO LRFD 10th Ed. Art. 4.6.2.2.1): with a load outside the exterior girder, P(1 + a/S) on it and the uplift −Pa/S on the first interior girder; the share moves along the steel section; the moments and shears are added to M<sub>CL</sub>, V<sub>CL</sub> where they add to the deck placement effects (worked on the <a href="#" data-gotab="an">Analysis tab</a>, steps an.fm.*). The overhang bracket checks keep their own finishing machine load per bracket (Constructibility tab, OH inputs). A load P<sub>fm</sub> below zero is an input error: every result is withheld until P<sub>fm</sub> is zero, positive or blank.</p>`, 'an-fm');
    // distribution factors
    const rowsD = [['gM', 'g moment (spans)'], ['gMpier', 'g moment (pier regions)'], ['gV', 'g shear'], ['fatM', 'g fatigue moment'], ['fatV', 'g fatigue shear'], ['gDef', 'g deflection (all lanes, all girders)']];
    const DF = C.DF, s0 = DF.spans[0] || {};
    h += card(`Live load distribution factors for the analysis, girder ${gl}`, `<p class="note">Calculated: <b>${C.rgOk ? `loads module (LLDF), cross-section girder G${line + 1}` : 'none (the loads module gives none)'}</b>${C.rgOk ? `, worked on the ${see}` : ''}. Used: <b>${esc(DF.src)}</b> (lanes per girder, multiple presence included; fatigue: one lane ÷ 1.2, 3.6.1.4.3b).</p>
      ${ovBox('an_ov_d', 'Override calculated value', C.ovD, 'dfOverride', AN().dfOverride(T, C.rgOk))}
      ${C.ovD ? rowsD.map(([k, t]) => numIn('d', k, t, C.rgOk ? '' : k === 'gMpier' ? 'blank = spans' : 'blank = 1', Dm[k], phD(k, C.rgOk && isFinite(calcD(C, k)) ? f(calcD(C, k), 3) : ''), mk(Dm, k))).join('') + `<p class="note">One value for every span. ${C.rgOk ? 'Blank: the calculated value (span 1 in grey; the pier g moment: blank = the entered span value, else calculated).' : ''}</p>`
        : `<p class="note">Span 1: g<sub>M</sub> ${f(s0.gM, 3)}, g<sub>V</sub> ${f(s0.gV, 3)}, fatigue ${f(s0.fatM, 3)} / ${f(s0.fatV, 3)}, g<sub>Δ</sub> ${f(s0.gDef, 3)}${DF.piers.length ? `; pier 1 g<sub>M</sub> ${f(DF.piers[0].gM, 3)}` : ''} (every span: <a href="#" data-gotab="an">Analysis tab</a>).</p>`}`, 'an-df');
    return h;
  }
  /* onInputChange(el, P, gi): a change on the Loads input tab; true when it was one of these inputs (the project is changed) */
  function onInputChange(el, P, gi, opt) {
    const sc = el.dataset && el.dataset.an, k = el.dataset && el.dataset.k; if (!sc || !k) return false;
    // SBLO: entering a line's overrides (opt.lov = { j }): the entered values and the boxes go to girders[gi].lineOv[j] (blank: the type's)
    const LV = opt && opt.lov && (sc === 'l' || sc === 'd' || sc === 'lovb') ? opt.lov : null, M = window.SBDModel;
    if (LV) { const o = M.lineOvEntry(P, gi, LV.j);
      if (sc === 'lovb') { if (el.value === '') delete o[k]; else o[k] = el.value === 'true'; }
      else { const f0 = sc === 'l' ? 'loadsManual' : 'dfManual', m = { ...(o[f0] || {}) }; if (el.value === '' || !isFinite(Number(el.value))) delete m[k]; else m[k] = Number(el.value); if (Object.keys(m).length) o[f0] = m; else delete o[f0]; }
      if (!M.lineOv(P, gi, LV.j)) M.lineOvReset(P, gi, LV.j);
      return true; }
    const g = P.girders[gi];
    if (sc === 'a' && el.type !== 'checkbox') { P.analysis = P.analysis || {}; const v = el.value; P.analysis[k] = el.tagName === 'SELECT' ? (v === 'true' ? true : v === 'false' ? false : v === '' ? null : v) : k === 'seqCustom' ? v : (v === '' ? null : Number(v)); }
    else if (sc === 'a' && el.type === 'checkbox') { P.analysis = P.analysis || {}; P.analysis[k] = !!el.checked; }
    else if (sc === 'ov') g[k] = !!el.checked;
    else if (sc === 'fm') { P.analysis = P.analysis || {}; const F = { ...(P.analysis.fm || {}) }; if (el.value === '') delete F[k]; else F[k] = Number(el.value); if (Object.keys(F).length) P.analysis.fm = F; else delete P.analysis.fm; }
    else if (sc === 'l') { g.loadsManual = g.loadsManual || {};
      if (k === 'xf') g.loadsManual.xf = el.value.split(/[,;]/).map(s => s.trim()).filter(Boolean).map(s => s.split(':').map(Number)).filter(q => q.length === 2 && q.every(isFinite)).map(([x, P_]) => ({ x, P: P_ }));
      else g.loadsManual[k] = el.value === '' ? null : Number(el.value); }
    else if (sc === 'd') { g.dfManual = g.dfManual || {}; g.dfManual[k] = el.value === '' ? null : Number(el.value); }
    else return false;
    return true;
  }

  /* ---------- this tab: the girder line and the loads and factors used, read-only, each linked to where it is worked (§6) ---------- */
  function usedHtml(P, gi, C0) {
    const C = C0 || ctxOf(P, gi), g = C.g, LD = C.LD, DF = C.DF, S = AN().settings(P), A0 = P.analysis || {}, nb = P.xs ? Math.round(P.xs.nb) : 0, line = AN().lineOf(P, g);
    const lineSel = nb > 0 ? `<div class="fRow"><label for="an_g_line">Cross-section girder (loads, factors)</label><select id="an_g_line" data-an="g" data-k="line">${[...Array(nb)].map((_, j) => `<option value="${j}"${j === line ? ' selected' : ''}>G${j + 1}${j === 0 || j === nb - 1 ? ' (exterior)' : ''}</option>`).join('')}</select></div>` : '';
    const SRC = { girder: 'girder loads (hand-off)', module: 'calculated', manual: 'entered (override)', none: 'none', calc: `calculated, q<sub>CL</sub> ${f(LD.cl.q, 0)} psf × b<sub>trib</sub>` };
    const j = C.mod && C.mod.j != null ? C.mod.j : line, G = `G${j + 1}`;
    const where = (k, sid) => LD.src[k] === 'module' ? `<a href="#" data-gotab="loads" title="Loads &amp; LLDF tab, girder ${G}, step dl.${G}.${sid}">Loads &amp; LLDF, ${G} §</a>` : LD.src[k] === 'manual' || LD.src[k] === 'none' ? '<a href="#" data-goto="loads">Loads input tab</a>' : '';
    const rows = [['DC1wet', 'DC1 wet deck (deck, haunch, SIP)', 'DC1'], ['DC2', 'DC2', 'DC2'], ['DW', 'DW', 'DW'], ['UT', 'Existing utilities', 'UT'], ['UF', 'Future utility allowance', 'UF'], ['PL', 'Pedestrian live load', 'PL'], ['CL', 'Construction live load', null]]
      .filter(([k]) => k !== 'UF' && k !== 'PL' && k !== 'UT' || LD[k]);
    const tr = (t, v, s, w) => `<tr><td class="lft">${t}</td><td>${v}</td><td class="lft">${s}</td><td class="lft">${w}</td></tr>`;
    const xfTxt = LD.xf.length ? `${LD.xf.length} loads, ${f(LD.xf.reduce((a, q) => a + q.P, 0), 2)} kip in all` : 'none';
    const Q0 = inclCtx(P, gi, { df: DF, settings: S, loads: LD, line: C.mod && C.mod.j != null ? C.mod.j : null, skV: !!(P.xs && P.xs.lldf && P.xs.lldf.skewVx === 'taper') }, C.mod);   // INCL
    return card(`Loads and factors used, girder ${esc(g.label || g.id)} (read-only)`, `${lineSel}
      ${inclHtml(incl('used.loads', Q0), 'used.loads')}<div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Load (per girder)</th><th>w (klf)</th><th class="lft">Source</th><th class="lft">Worked</th></tr></thead><tbody>
      ${rows.map(([k, t, sid]) => tr(t, kf(LD[k]), SRC[LD.src[k]] || LD.src[k], k === 'CL' ? (LD.src.CL === 'calc' ? wk('an.CL.w') : LD.src.CL === 'manual' || LD.src.CL === 'none' ? '<a href="#" data-goto="loads">Loads input tab</a>' : '') : where(k, sid))).join('')}
      ${(P.analysis || {}).fm && +(P.analysis.fm.P) > 0 ? tr('Finishing machine (moving, added to M<sub>CL</sub>)', (() => { const F = AN().fmOf(P, C.mod, j); return F && isFinite(F.Pj) ? `P<sub>j</sub> = ${f(F.Pj, 3)} kip` : '— (needs the cross-section)'; })(), `pair of ${f(+P.analysis.fm.P, 2)} kip loads, lever rule`, wk('an.fm.Pj')) : ''}
      ${tr('Girder steel', 'by segment', `A<sub>s</sub> × 490 pcf × (1 + ${f(LD.steelAllowPct, 1)} %)`, wk('an.wst0'))}
      ${tr('Cross-frame point loads', xfTxt, LD.src.xf === 'module' ? 'framing and cross-frame weights' : SRC[LD.src.xf] || LD.src.xf, LD.src.xf === 'module' ? '<a href="#" data-gotab="cf">Cross-frames tab</a>' : LD.src.xf === 'manual' ? '<a href="#" data-goto="loads">Loads input tab</a>' : '')}
      </tbody></table></div>
      ${inclHtml(incl('used.df', Q0), 'used.df')}<div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Distribution factor</th>${DF.spans.map((_, i) => `<th>Span ${i + 1}</th>`).join('')}${DF.piers.map((_, k) => `<th>Pier ${k + 1}</th>`).join('')}</tr></thead><tbody>
      ${[['gM', 'g moment'], ['gV', 'g shear'], ['fatM', 'g fatigue moment'], ['fatV', 'g fatigue shear'], ['gDef', 'g deflection']].map(([k, t]) => `<tr><td class="lft">${t}</td>${DF.spans.map(s => `<td>${f(s[k], 3)}</td>`).join('')}${DF.piers.map(p => `<td>${k === 'gM' ? f(p.gM, 3) : ''}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      ${P.xs && P.xs.lldf && P.xs.lldf.skewVx === 'taper' ? `<p class="note" id="an-skewvx"><b>Shear skew correction along the girder: tapered</b> (4.6.2.2.3c; chosen in <a href="#" data-goto="loads" data-sbset="xs.lldf.skewVx">Settings › Live-load distribution</a>). g shear and g fatigue shear above are the values at the supports; at a station x of a span the skew correction r<sub>V</sub> they contain decreases linearly to 1.0 at mid-span: g<sub>V</sub>(x) = g<sub>V</sub>[1 + (r<sub>V</sub> − 1)(1 − x/(L/2))]/r<sub>V</sub> ${DF.spans.some(q => q.rV > 1) ? wk(`an.gVx.s${DF.spans.findIndex(q => q.rV > 1) + 1}`) : '(no known skew correction in these shear factors: nothing is tapered)'}. The reactions keep the support value.</p>` : ''}
      <p class="note">Distribution factors: <b>${esc(DF.src)}</b>; ${C.rgOk && !DF.pulled ? `worked on the <a href="#" data-gotab="loads">Loads &amp; LLDF tab</a> (girder ${G}, regions s1… and p1…)` : 'entered or pulled: <a href="#" data-goto="loads">Loads input tab</a>'}. Dead loads: <b>${esc(LD.source)}</b>.
      Settings: IM ${f(S.im, 0)} % truck and tandem, ${f(S.imf, 0)} % fatigue (${blank(A0.im) && blank(A0.imf) ? `${IM_SRC}, default` : `entered; ${IM_SRC}: 33 %, 15 %`}); cracked zones ${S.crack === 'none' ? 'none' : S.crack === '15' ? '15 % either side of each pier' : 'negative dead-load moment region'}; LL deflection L/${f(S.deflLimit, 0)}; deck placement sequence ${S.seq}.
      These settings: <a href="#" data-goto="loads" data-sbset="anl">Settings › Analysis and limit states</a>; the other inputs here: <a href="#" data-goto="loads">Loads input tab</a>.</p>`, 'an-used');
  }
  function onInput(e, ctx) {
    const el = e.target; if (el.dataset.an !== 'g') return;
    ctx.P.girders[ctx.gi].line = Number(el.value); ctx.changed();
  }

  /* ---------- SVG diagrams ---------- */
  const COL = ['#1E3A5F', '#2563EB', '#059669', '#B45309', '#DC2626', '#7C3AED', '#0891B2', '#64748B'];
  function chart(x, series, o) {
    const W = 760, H = 230, l = 58, r = 10, t = 12, b = 30, xs = x, X0 = 0, X1 = xs[xs.length - 1];
    let lo = 0, hi = 0; series.forEach(s => s.y.forEach(v => { if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }));
    if (o.invert) { const a = lo; lo = -hi; hi = -a; }
    if (hi - lo < 1e-9) { hi = lo + 1; }
    const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    const sx = v => l + (v - X0) / (X1 - X0) * (W - l - r), sy = v => t + (hi - (o.invert ? -v : v)) / (hi - lo) * (H - t - b);
    const tick = (a, b_, n) => { const raw = (b_ - a) / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p, s = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, out = []; for (let v = Math.ceil(a / s) * s; v <= b_ + 1e-9; v += s) out.push(+v.toFixed(10)); return out; };
    let g = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.title)}" style="max-width:${W}px;display:block;font-family:var(--font-ui);font-size:10px">`;
    tick(lo, hi, 5).forEach(v => { const y = sy(o.invert ? -v : v); g += `<line x1="${l}" x2="${W - r}" y1="${y}" y2="${y}" stroke="#E4E7EB"/><text x="${l - 4}" y="${y + 3}" text-anchor="end" fill="#475569">${f(o.invert ? -v : v, Math.abs(v) < 10 ? 2 : 0)}</text>`; });
    (o.sup || []).forEach(v => { const X = sx(v); g += `<line x1="${X}" x2="${X}" y1="${t}" y2="${H - b}" stroke="#94A3B8" stroke-dasharray="3 3"/>`; });
    tick(X0, X1, 8).forEach(v => { g += `<text x="${sx(v)}" y="${H - b + 13}" text-anchor="middle" fill="#475569">${f(v, 0)}</text>`; });
    g += `<line x1="${l}" x2="${W - r}" y1="${sy(0)}" y2="${sy(0)}" stroke="#0F172A" stroke-width="0.8"/>`;
    series.forEach((s, k) => { const pts = s.y.map((v, i) => isFinite(v) ? `${sx(xs[i]).toFixed(1)},${sy(v).toFixed(1)}` : null).filter(Boolean).join(' ');
      g += `<polyline fill="none" stroke="${s.c || COL[k % COL.length]}" stroke-width="${s.w || 1.4}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} points="${pts}"/>`; });
    // SBFD (2026-11-19): o.mark (optional) = [{ x, y, t, c }]: a dot and a label at the governing value
    (o.mark || []).forEach(m => { if (!m || !isFinite(m.x) || !isFinite(m.y)) return; const X = sx(m.x), Y = sy(m.y), rt = X > (l + W - r) / 2, ty = Math.min(H - b - 4, Math.max(t + 10, m.y >= 0 ? Y - 6 : Y + 13));
      g += `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="3.2" fill="${m.c || '#0F172A'}"/><text x="${(X + (rt ? -6 : 6)).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${rt ? 'end' : 'start'}" fill="${m.c || '#0F172A'}" font-weight="600">${esc(m.t)}</text>`; });
    g += `<text x="${(l + W - r) / 2}" y="${H - 3}" text-anchor="middle" fill="#475569">x (ft)</text><text x="12" y="${(t + H - b) / 2}" transform="rotate(-90 12 ${(t + H - b) / 2})" text-anchor="middle" fill="#475569">${esc(o.unit)}</text></svg>`;
    const leg = series.map((s, k) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke="${s.c || COL[k % COL.length]}" stroke-width="2"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/></svg>${window.SBDSub.html(s.name)}</span>`).join('');
    return `<figure style="margin:6px 0"><figcaption class="note" style="font-weight:600">${esc(o.title)}</figcaption>${o.incl || ''}${g}<div class="note">${leg}</div></figure>`;
  }

  /* ---------- results ---------- */
  const A = '10th Ed. Art. ', OPEN = new Set(), TPX = (...ks) => ks.map(k => window.SBDFlexureUI.TP[k]).filter(Boolean);

  /* ---------- topics of the worked steps (presentation spec A, 2026-10-31; as ui/shear.js): the stiffness inputs, then the results by kind of effect ---------- */
  const TOPICS = { x: () => [window.SBDFlexureUI.TP.n, { key: 'ann', title: 'Modular ratio for the stiffness', ref: A + '6.10.1.1.1b', ids: /^an\.n$/ }, ...TPX('steel', 'c3', 'cn', 'cr'),
    { key: 'wst', title: 'Girder steel weight by segment', ref: A + '3.5.1', ids: /^an\.wst/ },
    { key: 'I', title: 'Stiffness of each segment (steel, 3n, n)', ref: A + '4.6.2.1, 6.10.1.1.1', ids: /^an\.I\d+/ },
    { key: 'wet', title: 'Haunch and SIP forms with each segment\'s top flange (DC1 wet deck)', ref: A + '3.5.1', ids: /^an\.wet\./ },   // A2 (2026-11-19)
    { key: 'eq', title: 'Equilibrium checks of the dead-load analyses', ref: '', ids: /^an\.eq\./ },
    { key: 'dc', title: 'Permanent-load moments (DC1, DC2, DW)', ref: A + '4.6.2.1, 6.10.1.1.1', ids: /^an\.M\.(DC|perm)/ },
    { key: 'll', title: 'Live-load envelopes and reactions (LL+IM)', ref: A + '3.6.1.2, 3.6.1.3.1, 3.6.2.1', ids: /^an\.(M\.(LL\.|cf)|R\.LL)/ },
    { key: 'pl', title: 'Pedestrian load (moment, shear, reactions; checks by statics)', ref: A + '3.6.1.6', ids: /^an\.(M\.(PL|LLPL)|V\.PL|R\.PL|PL)\./ },   // SBPL (2026-12-29)
    { key: 'case', title: 'Two live-load cases (mountable sidewalk)', ref: A + '3.6.1.6', ids: /^an\.case\./ },
    { key: 'skv', title: 'Shear skew correction tapered along the girder', ref: A + '4.6.2.2.3c', ids: /^an\.gVx\./ },   // N3 (2026-11-23)
    { key: 'defl', title: 'Live-load deflection', ref: A + '2.5.2.6.2, 3.6.1.3.2', ids: /^an\.defl\./ },
    { key: 'camber', title: 'Dead-load deflection (camber)', ref: A + '6.7.2', ids: /^an\.camber/ },
    { key: 'seq', title: 'Deck placement sequence', ref: A + '6.10.3.4.1', ids: /^an\.seq\./ },
    { key: 'cl', title: 'Construction live load and finishing machine', ref: A + '3.4.2.1', ids: /^an\.(CL|fm)\./ }] };
  const groups = (kind, list) => window.SharedSteps.group(list, TOPICS[kind || 'x'](), { strip: false });

  /* ---------- SBPL (2026-12-29; engineer: "I want additional output to verify the two live load cases ... There is no way for me to see the effects of the
     pedestrian loading on the moment, its just buit right in"; display only: every value is the analysis' own, R.pl and R.cases). The pedestrian load as
     its own lines and columns (plOf), and the two live-load cases of a mountable sidewalk side by side (caseCmp, caseSteps, casesCard).
     plOf(R) -> [] (no pedestrian load on this girder) or the maximum and the minimum: { k: 'pos' | 'neg', t, M, V (just right of the station; the end just left), dash,
     on (the moment is shown: the minimum only where it is not 0 throughout) }.
     With the two cases R.pl is the pedestrian load of the case taken at each station (0 where case 1 is), as R.ll. */
  const PLC = '#0891B2', nz1 = a => a.some(v => Math.abs(v) > 5e-3);
  function plOf(R) { const q = R && R.pl, N = R && R.x ? R.x.length : 0; if (!q || !(q.w > 0) || !q.VRpos) return [];
    return [['pos', 'max', null], ['neg', 'min', '4 3']].map(([k, t, dash]) => ({ k, t, dash, M: q['M' + k], on: k === 'pos' || nz1(q['M' + k]), V: R.x.map((_, i) => (i === N - 1 ? q['VL' + k][i] : q['VR' + k][i])) })); }
  const plNote = R => { const C = R.cases && R.ll ? R.cases : null, w = R.pl ? R.pl.w : 0;
    return `${w > 0 ? `PL: this girder's pedestrian load, w<sub>PL</sub> = ${f(w, 4)} klf, unfactored, not in the LL+IM columns; no g, no IM and no owner m. The checks add it to LL+IM with the live-load factor.` : 'This girder takes no pedestrian load.'}${C ? ` Case: the live-load case the LL+IM and PL values are from (${esc(C.cite)}; case 1 has no pedestrian load). <a class="wk" href="#an-cases">The two cases side by side</a>.` : ''}`; };
  /* caseCmp(R, G): the two cases at the key stations with the Strength I factors G (SBDFlexure.factorsOwner: η, m) -> null (no two cases) or
     { C, G, gPL (the factor on PL: γ_LL/m), rows: [{ key, k ('M' | 'V' | 'R'), name, x, sg (1 max, -1 min), D (unfactored dead loads), g ([DC, DW, UT, UF] factors used), fD, pick, c: [case 1, case 2] =
       (tie: the cases are equal, case 1 is used)
       { g, lane, LL, PL, fL (γ_LL LL), fP (γ PL), f (both), u (with the dead loads) } }] }. Stations: per span that of the largest Strength I moment of
     either case (not of the largest LL+IM: the other case may govern there), the interior supports (negative moment), each side of each support (shear), each support (maximum reaction). The totals are the app's own
     Strength I combination (engine/flexure.js envelopeStrI), as the Factored diagrams' reactions. */
  function caseCmp(R, G) {
    const C = R && R.cases, FX = window.SBDFlexure; if (!C || !C.c || !R.ll || !G || !FX) return null;
    const s = R.st, m = +G.m > 0 ? +G.m : 1, gPL = G.ll / m, E = R.supIdx.length - 1, x = R.x, rows = [], num = v => (isFinite(v) ? +v : 0), sup = k => (k === 0 ? 'Abut. 1' : k === E ? 'Abut. 2' : 'Pier ' + k);
    const add = (key, k, name, xx, sg, pick, dead, live) => { const D = { DC1: num(dead(s.DC1)), DC2: num(dead(s.DC2)), DW: num(dead(s.DW)), UT: s.UT ? num(dead(s.UT)) : 0, UF: s.UF ? num(dead(s.UF)) : 0 };
      const same = v => (sg > 0 ? v >= 0 : v <= 0), g = { DC: same(D.DC1 + D.DC2) ? G.dc : G.dcMin, DW: same(D.DW) ? G.dw : G.dwMin, UT: same(D.UT) ? G.dw : G.dwMin, UF: same(D.UF) ? G.dc : 0 };
      const fD = g.DC * (D.DC1 + D.DC2) + g.DW * D.DW + g.UT * D.UT + g.UF * D.UF;
      const c = [0, 1].map(n => { const q = live(C.c[n], C.p[n]), LL = num(q.LL), PL = num(q.PL), e = FX.envelopeStrI({ ...D, LLp: LL + PL / m, LLn: LL + PL / m }, G);
        return { g: q.g, lane: q.lane, LL, PL, fL: G.ll * LL, fP: gPL * PL, f: G.ll * LL + gPL * PL, u: sg > 0 ? e.max : e.min }; });
      rows.push({ key, k, name, x: xx, sg, D, g, fD, pick, c, tie: Math.abs(c[0].f - c[1].f) <= 1e-9 * Math.max(1, Math.abs(c[0].f)) }); };
    const L = R.ll.perLane, mom = (key, name, i, sg) => { const q = sg > 0 ? 'Mpos' : 'Mneg'; add(key, 'M', name, x[i], sg, C.pick[q][i], o => o.M[i], (c, p) => ({ g: (sg < 0 && c.ll.gMn ? c.ll.gMn : c.ll.gM)[i], lane: (sg > 0 ? L.Mmax : L.Mmin)[i], LL: c.ll[q][i], PL: p ? p[q][i] : 0 })); };
    const tot = j => Math.max(...[0, 1].map(n => { const LL = C.c[n].ll.Mpos[j] + (C.p[n] ? C.p[n].Mpos[j] : 0) / m, v = o => (o ? num(o.M[j]) : 0); return FX.envelopeStrI({ DC1: v(s.DC1), DC2: v(s.DC2), DW: v(s.DW), UT: v(s.UT), UF: v(s.UF), LLp: LL, LLn: LL }, G).max; }));
    for (let k = 0; k < R.spans.length; k++) { let i = R.supIdx[k], b = tot(i); for (let j = i + 1; j <= R.supIdx[k + 1]; j++) { const t = tot(j); if (t > b + 0.05) { i = j; b = t; } } mom(`M.s${k + 1}`, `Positive moment, span ${k + 1} (largest total)`, i, 1); }   // the first station within 0.05 kip-ft of the largest
    if (R.cont) for (let k = 1; k < E; k++) mom(`M.p${k}`, `Negative moment, pier ${k}`, R.supIdx[k], -1);
    R.supIdx.forEach((i, k) => [['R', 1], ['L', -1]].forEach(([sd, sg]) => { if (sd === 'R' ? k === E : k === 0) return; const q = `V${sd}${sg > 0 ? 'pos' : 'neg'}`;
      add(`V.${k}${sd}`, 'V', `Shear, just ${sd === 'R' ? 'right' : 'left'} of ${sup(k)}`, x[i], sg, C.pick[q][i], o => o['V' + sd][i], (c, p) => ({ g: c.ll['gV' + sd][i], lane: L[`V${sd}${sg > 0 ? 'max' : 'min'}`][i], LL: c.ll[q][i], PL: p ? p[q][i] : 0 })); }));
    R.supIdx.forEach((i, k) => add(`R.${k}`, 'R', `Reaction, ${sup(k)} (maximum)`, x[i], 1, C.pick.R[k], o => o.R[k], (c, p) => ({ g: c.llR[k].gV, lane: c.llR[k].perLane.max, LL: c.llR[k].max, PL: p ? p.R[k].max : 0 })));
    return { C, G, gPL, m, rows };
  }
  /* the worked steps of caseCmp, grouped by effect: ids an.cmp.<key>.{dead, c1.LL, c1.f, c1.u, c2.LL, c2.PL, c2.f, c2.u, pl} */
  function caseSteps(T) {
    const { C, G, gPL, m } = T, sn = (v, d) => ST().n(v, d), pa = (v, d) => (v < 0 ? `(${sn(v, d)})` : sn(v, d)), RF = 'AASHTO LRFD 10th Ed. ', w = ST().work('an.cmp'), out = [], etaT = G.own && G.own.eta !== 1 ? `${sn(1.75, 2)}(${sn(G.own.eta, 3)})` : '1.75';
    T.rows.forEach(r => { const Y = r.k, un = Y === 'M' ? 'kip-ft' : 'kip', d = Y === 'M' ? 1 : 2, ds = 2, at = `${r.name}, x = ${f(r.x, 2)} ft`, D = r.D, U = D.UT || D.UF, n0 = w.steps.length;
      const S = q => w.add({ unit: un, d, ...q, id: `${r.key}.${q.id}` });
      S({ id: 'dead', label: `Factored dead load (the same in both cases): ${at}`, sym: `${Y}_{u,D}`, eq: `\\gamma_{DC}(${Y}_{DC1} + ${Y}_{DC2}) + \\gamma_{DW}${Y}_{DW}${U ? ` + \\gamma_{DW}${Y}_{UT} + \\gamma_{DC}${Y}_{UF}` : ''}`,
        sub: `${sn(r.g.DC, 4)}(${sn(D.DC1, ds)} + ${pa(D.DC2, ds)}) + ${sn(r.g.DW, 4)}(${sn(D.DW, ds)})${U ? ` + ${sn(r.g.UT, 4)}(${sn(D.UT, ds)}) + ${sn(r.g.UF, 4)}(${sn(D.UF, ds)})` : ''}`, value: r.fD, ref: RF + 'Eq. 3.4.1-1, Tables 3.4.1-1, 3.4.1-2',
        note: `γ_p maximum where the load has the sign of the extreme sought, else minimum${G.own && (G.own.eta !== 1 || G.own.etaN !== 1) ? `; with the owner's η ${sn(G.own.eta, 3)} on the maximum and ${sn(G.own.etaN, 3)} on the minimum factors` : ''}.` });
      r.c.forEach((c, i) => { const n = i + 1;
        S({ id: `c${n}.LL`, label: `Case ${n}, HL-93 with IM: the case's own distribution factor × one lane`, sym: `${Y}_{LL+IM,${n}}`, eq: `g_{${n}}\\,${Y}_{HL93}`, sub: `${sn(c.g, 4)}(${sn(c.lane, ds)})`, value: c.LL, ref: RF + 'Art. 3.6.1.2, 3.6.2.1, 4.6.2.2', note: `g worked on the Loads & LLDF tab, case ${n}. N_L = ${C.NL[i]} (${n === 1 ? 'the roadway between the barriers' : 'curb to curb'}).` });
        if (n === 2) S({ id: 'c2.PL', label: 'Case 2, pedestrian load (no g, no IM)', sym: `${Y}_{PL}`, eq: `w_{PL}\\,A`, sub: `${sn(C.PL[1], 4)}(${sn(C.PL[1] > 0 ? c.PL / C.PL[1] : 0, 2)})`, value: c.PL, ref: RF + 'Art. 3.6.1.6', note: `A: the ${r.sg > 0 ? 'positive' : 'negative'} area of the influence line (${Y === 'M' ? 'ft²' : 'ft'}).${C.PL[1] > 0 ? '' : ' This girder takes no share of the pedestrian load.'}` });
        S({ id: `c${n}.f`, label: `Case ${n}, factored live load, Strength I`, sym: `${Y}_{u,L${n}}`, eq: `\\gamma_{LL}\\,${m !== 1 ? 'm\\,' : ''}${Y}_{LL+IM,${n}}${n === 2 ? ` + \\gamma_{LL}\\,${Y}_{PL}` : ''}`, sub: `${sn(G.ll, 4)}(${sn(c.LL, ds)})${n === 2 ? ` + ${sn(gPL, 4)}(${sn(c.PL, ds)})` : ''}`, value: c.f, ref: RF + 'Table 3.4.1-1',
          note: `γ_LL = ${etaT}${m !== 1 ? `, × the owner's m = ${sn(m, 2)} on LL+IM = ${sn(G.ll, 4)}` : ` = ${sn(G.ll, 4)}`}${n === 2 ? `; on the pedestrian load ${sn(gPL, 4)}${m !== 1 ? ' (m is not applied to it)' : ''}` : ''}.` });
        S({ id: `c${n}.u`, label: `Case ${n}, Strength I total${r.tie ? ' (the cases are equal)' : r.pick === n ? ' (governs)' : ''}`, sym: `${Y}_{u,${n}}`, eq: `${Y}_{u,D} + ${Y}_{u,L${n}}`, sub: `${sn(r.fD, ds)} + ${pa(c.f, ds)}`, value: c.u, ref: RF + 'Eq. 3.4.1-1' }); });
      const c2 = r.c[1]; S({ id: 'pl', label: 'Part of the case 2 total that is the pedestrian load', sym: `\\frac{\\gamma_{LL}${Y}_{PL}}{${Y}_{u,2}}`, eq: '', sub: `\\frac{${sn(gPL, 4)}(${sn(c2.PL, ds)})}{${sn(c2.u, ds)}} = \\frac{${sn(c2.fP, ds)}}{${sn(c2.u, ds)}}`, value: share(c2) == null ? 0 : share(c2), unit: '\\%', d: 1, ref: '' });
      out.push({ row: r, steps: w.steps.slice(n0) }); });
    return out;
  }
  const share = c => (Math.abs(c.u) > 1e-9 ? 100 * c.fP / c.u : null);
  /* the words of the card and of the report: { intro, where, facs } (HTML with sub) */
  function caseWords(T) { const { C } = T, sd = (C.sides || []).map(q => ({ L: 'left', R: 'right' }[q] || q)).join(' and '), n = C.n2, of = C.N, has = C.PL[1] > 0;
    const neg = T.rows.some(r => r.k === 'M' && r.sg < 0);
    return { intro: `Case 1: the design lanes on the whole roadway${sd ? `, the mountable ${sd} sidewalk${/ and /.test(sd) ? 's' : ''} included` : ''} (N<sub>L</sub> = ${C.NL[0]}), no pedestrian load. Case 2: the lanes curb to curb (N<sub>L</sub> = ${C.NL[1]}) with the pedestrian load (${has ? `w<sub>PL</sub> = ${f(C.PL[1], 4)} klf on this girder` : 'this girder takes no share of it'}). ${esc(C.cite)}; AASHTO LRFD 10th Ed. Art. 3.6.1.6.`,
      where: `At every station and for each effect the analysis takes the case with the larger factored live load, and every Strength I and Service II check uses it. Case 2 is taken at ${n.Mpos} of ${of} stations for the positive moment${neg ? `, ${n.Mneg} for the negative moment` : ''} and ${n.VRpos} for the positive shear; on a tie case 1 is kept. The fatigue truck acts without the pedestrian load; for its positive moment case 2 is taken at ${n['fat.Mpos']} of ${of} stations.`,
      facs: `Service II takes the same case: its factors on LL+IM and PL are in the same proportion.` }; }
  const cmpG = Q => (Q && Q.lf && window.SBDFlexure ? window.SBDFlexure.factorsOwner(Q.lf) : null);
  function casesCard(R, Q) {
    const T = caseCmp(R, cmpG(Q)); if (!T) return ''; const W_ = caseWords(T), d = r => (r.k === 'M' ? 1 : 2), Z = caseSteps(T), top = T.rows.filter(r => r.k === 'M' && r.sg > 0).reduce((a, r) => (!a || Math.abs(r.c[1].u) > Math.abs(a.c[1].u) ? r : a), null), c2 = top.c[1];
    const li = q => `<li id="st-${esc(q.id)}"><div class="lbl">${window.SBDSub.html(q.label)}${q.ref ? `<span class="ref">${esc(q.ref)}</span>` : ''}</div><div>${ST().line(q, true)}</div>${q.note ? `<div class="nt">${window.SBDSub.html(q.note)}</div>` : ''}</li>`;
    const ln = r => r.c.map((c, i) => { const n = i + 1, g = r.pick === n, id = `an.cmp.${r.key}.`, k = d(r);
      return `<tr style="white-space:nowrap${g ? ';background:#EEF6EE' : ''}">${i === 0 ? `<td class="lft" rowspan="2" style="white-space:normal;background:#fff">${esc(r.name)}<br><span class="note">x = ${f(r.x, 2)} ft</span></td>` : ''}<td class="lft">Case ${n}</td><td>${f(c.g, 4)}</td><td>${f(c.LL, k)} ${wk(id + `c${n}.LL`)}</td><td>${f(c.PL, k)}${n === 2 ? ' ' + wk(id + 'c2.PL') : ''}</td><td>${f(c.fL, k)}</td><td>${f(c.fP, k)}</td><td>${f(c.f, k)} ${wk(id + `c${n}.f`)}</td>${i === 0 ? `<td rowspan="2" style="background:#fff">${f(r.fD, k)} ${wk(id + 'dead')}</td>` : ''}<td>${g ? '<b>' : ''}${f(c.u, k)}${g ? '</b>' : ''} ${wk(id + `c${n}.u`)}</td><td>${n === 2 && share(c) != null ? `${f(share(c), 1)} % ${wk(id + 'pl')}` : '—'}</td><td>${r.tie ? (g ? 'equal; case 1 used' : 'equal') : g ? '<b>governs</b>' : ''}</td></tr>`; }).join('');
    const tb = (k, t, u) => { const L = T.rows.filter(r => r.k === k); return L.length ? `<tr><th colspan="12" class="lft">${t} (${u})</th></tr>${L.map(ln).join('')}` : ''; };
    return card('Two live-load cases side by side (Strength I)', `<p class="note">${W_.intro}</p><p class="note">${W_.where}</p>
      <p id="an-cases-pl">${C2(top, c2, T)}</p>
      ${inclHtml(incl('cases', Q), 'cases')}<div class="tscroll"><table class="tbl" id="an-cases-t"><thead><tr><th class="lft">Effect</th><th class="lft">Case</th><th>g</th><th>LL+IM</th><th>PL</th><th>Factored LL+IM</th><th>Factored PL</th><th>Factored live load</th><th>Factored dead load</th><th>Strength I total</th><th>PL part of the total</th><th></th></tr></thead><tbody>${tb('M', 'Moments', 'kip-ft')}${tb('V', 'Shears, up +', 'kip')}${tb('R', 'Reactions', 'kip')}</tbody></table></div>
      <p class="note">${W_.facs}${T.C.PL[1] > 0 ? ` The pedestrian moment checked by statics: ${R.spans.map((_, k) => wk(`an.PL.ck.s${k + 1}`, `span ${k + 1}`)).join(', ')}; the reactions: ${wk('an.PL.ck.R', 'ΣR')}.` : ''} Every station: the Station table (${T.C.PL[1] > 0 ? 'columns PL and Case' : 'column Case'}).</p>
      ${ST().groupsHTML(Z.map(z => ({ key: 'cmp:' + z.row.key, title: `${z.row.name}, x = ${f(z.row.x, 2)} ft`, ref: '', steps: z.steps, res: z.steps.find(q => q.id === `an.cmp.${z.row.key}.c${z.row.pick}.u`) })), { open: OPEN, item: li })}`, 'an-cases');
  }
  /* the one-line answer of the card: the largest positive M_u, both cases, and what the pedestrian load adds */
  const C2 = (r, c2, T) => `<b>${esc(r.name)}, x = ${f(r.x, 2)} ft:</b> M<sub>u</sub> = ${f(r.c[0].u, 1)} kip-ft in case 1 and ${f(c2.u, 1)} kip-ft in case 2; <b>${r.tie ? 'the cases are equal' : `case ${r.pick} governs`}</b>. ${T.C.PL[1] > 0 ? `The pedestrian load is ${f(c2.PL, 1)} kip-ft unfactored and ${f(c2.fP, 1)} kip-ft factored, ${f(share(c2), 1)} % of the case 2 M<sub>u</sub>.` : 'This girder takes no share of the pedestrian load.'}`;

  function resultsHtml(R, Q) {
    const IN = k => (Q ? inclHtml(incl(k, Q), k) : '');   // INCL: the "Includes:" line of item k
    if (R.errors && R.errors.length) return `<div class="alert err"><b>Analysis input errors.</b><ul>${R.errors.map(e => `<li>${esc(e.msg || e)}</li>`).join('')}</ul></div>`;
    const x = R.x, N = x.length, s = R.st, ll = R.ll, ft = R.fat, sup = R.sup, Vr = o => x.map((_, i) => i === N - 1 ? o.VL[i] : o.VR[i]), Vx = (o, k) => x.map((_, i) => i === N - 1 ? o['VL' + k][i] : o['VR' + k][i]);
    let h = '';
    if (R.warnings.length) h += `<div class="alert">${R.warnings.map(esc).join('<br>')}</div>`;
    const Mser = [{ name: 'DC1', y: s.DC1.M }, { name: 'DC2', y: s.DC2.M }, { name: 'DW', y: s.DW.M }];
    if (ll) Mser.push({ name: 'LL+IM max', y: ll.Mpos, c: '#DC2626' }, { name: 'LL+IM min', y: ll.Mneg, c: '#DC2626', dash: '4 3' });
    if (R.seq) Mser.push({ name: 'M_DCc (pour sequence)', y: R.seq.MDCc, c: '#7C3AED', dash: '2 2' });
    const Vser = [{ name: 'DC1', y: Vr(s.DC1) }, { name: 'DC2', y: Vr(s.DC2) }, { name: 'DW', y: Vr(s.DW) }];
    if (ll) Vser.push({ name: 'LL+IM max', y: Vx(ll, 'pos'), c: '#DC2626' }, { name: 'LL+IM min', y: Vx(ll, 'neg'), c: '#DC2626', dash: '4 3' });
    const pl = plOf(R); Mser.push(...pl.filter(q => q.on).map(q => ({ name: `PL ${q.t}`, y: q.M, c: PLC, dash: q.dash }))); Vser.push(...pl.map(q => ({ name: `PL ${q.t}`, y: q.V, c: PLC, dash: q.dash })));   // SBPL
    h += casesCard(R, Q);   // SBPL (2026-12-29): the two live-load cases side by side
    h += IN('gfx') + '<div id="gfx_an"></div>';   // graphic (ui/gfxa.js); INCL: its "Includes:" line above it
    h += card('Diagrams', `${chart(x, Mser, { title: 'Moments (unfactored, per girder; LL+IM with g)', unit: 'kip-ft', sup, incl: IN('M') })}${chart(x, Vser, { title: 'Shears (unfactored, per girder; LL+IM with g; V = sum of forces to the left, up +)', unit: 'kip', sup, incl: IN('V') })}
      <p class="note">Stations: GirderDetail's grid, ${N} points. ${R.cont ? 'Continuous' : 'Simple spans'}; ${R.crack.length ? `cracked zones ${R.crack.map(([a, b]) => `${f(a, 1)}–${f(b, 1)} ft`).join(', ')} ${wk('an.crack')}` : 'no cracked zones'}. Engine: shared beam elements (stiffness method), loads applied exactly.</p>${pl.length || (ll && R.cases) ? `<p class="note" id="an-diag-pl">${plNote(R)}${ll && R.cases ? ' Where the LL+IM and PL lines step, the case taken changes: LL+IM takes that case\'s own g, and PL is 0 in case 1.' : ''}</p>` : ''}`, 'an-diag');
    // SBFD (2026-11-19): the factored diagrams, the check modules' own demands (ui/factored.js; display only)
    h += card('Factored diagrams', !window.SBDFactoredUI ? '<p class="note">ui/factored.js is not loaded.</p>' : fac && facKey === resKey ? window.SBDFactoredUI.card(fac, { view: facView, chart, incl: k => (Q ? inclHtml(incl(k, Q, fac), k) : '') })
      : '<p class="note">Calculating the factored diagrams (the Flexure, Shear &amp; stiffeners and Constructibility demands of this analysis)…</p>', 'an-fac');
    // reactions
    const rr = (k, o) => o.R[k];
    h += card('Reactions (unfactored, kip)', `${IN('R')}<div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Support</th><th>DC1</th><th>DC2</th><th>DW</th><th>Constr. LL</th>${ll ? '<th>LL+IM max</th><th>LL+IM min</th>' : ''}${pl.length ? '<th>PL max</th><th>PL min</th>' : ''}${ll && R.cases ? '<th>Case</th>' : ''}</tr></thead><tbody>
      ${sup.map((v, k) => `<tr><td class="lft">${k === 0 ? 'Abut. 1' : k === sup.length - 1 ? 'Abut. 2' : 'Pier ' + k} (x = ${f(v, 1)})</td><td>${f(rr(k, s.DC1), 2)}</td><td>${f(rr(k, s.DC2), 2)}</td><td>${f(rr(k, s.DW), 2)}</td><td>${f(rr(k, s.CL), 2)}</td>
        ${ll ? `<td>${f(R.llR[k].max, 2)} ${wk('an.R.LL.' + k)}${R.llR[k].two ? ' *' : ''}</td><td>${f(R.llR[k].min, 2)}</td>` : ''}${pl.length ? `<td>${f(R.pl.R[k].max, 2)} ${wk('an.R.PL.' + k)}</td><td>${f(R.pl.R[k].min, 2)}</td>` : ''}${ll && R.cases ? `<td>${R.cases.pick.R[k]}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      ${pl.length || R.cases ? `<p class="note">${plNote(R)}</p>
      ` : ''}<p class="note">${ll ? '* 90 % of two design trucks + lane governs (3.6.1.3.1; on simple spans the summed pier reaction, engineer\'s decision 2026-10-29). ' : ''}Statics: ${['DC1steel', 'DC1wet', 'DC2', 'DW', 'CL'].map(k => wk('an.eq.' + k, k)).join(', ')}.</p>`);
    // DEFL (2026-11-09): the LL deflection check and the dead-load deflections are on the Deflection tab (ui/deflection.js); one line here
    { const D = window.SBDDeflectionUI && window.SBDDeflectionUI.summary(R);
      if (D) h += card('Deflection', `<p class="note">${D.top ? `Live load: largest Δ<sub>LL</sub> / Δ<sub>lim</sub> = <b>${f(D.top.dc, 3)}</b> (span ${D.top.k + 1}, ${f(D.top.d, 3)} in vs L/${D.top.ratio} = ${f(D.top.lim, 3)} in; ${D.ok ? 'all spans pass' : 'exceeds'}). ` : ''}Dead-load camber: largest <b>${f(D.cm.total, 3)} in</b> (span ${D.cm.k + 1}, x = ${f(D.cm.x, 1)} ft). Worked, by span and at tenth points: <a href="#" data-gotab="defl">Deflection tab</a>.</p>`, 'an-defl'); }
    if (R.seq) { const Q = R.seq, fd = Math.max(...Q.fdk);
      h += card('Deck placement sequence (SA7, 6.10.3.4.1)', `<p class="note">Pours in order: ${Q.pours.map((q, k) => `${k + 1}: ${f(q.a, 1)}–${f(q.b, 1)} ft`).join('; ')}. Largest noncomposite moment M<sub>DCc</sub> ${f(Math.max(...Q.MDCc), 1)} kip-ft ${wk('an.seq.MDCc')}
        (deck at once ${f(Math.max(...R.st.DC1.M), 1)}). Deck tension in hardened pours ${f(fd, 3)} ksi vs φf<sub>r</sub> ${f(Q.phifr, 3)} ksi ${wk('an.seq.fdk')}.</p>`); }
    // station table (SBPL: the pedestrian load's own columns after LL+IM, and with the two live-load cases the case the LL+IM and PL values are from)
    const cp = R.cases && ll ? R.cases.pick : null, plC = k => [...pl.filter(q => k === 'V' || q.on).map(q => [`${k}_PL ${q.t}`, q[k], 1, q.k]), ...(cp ? [['Case max / min', x.map((_, i) => (k === 'M' ? `${cp.Mpos[i]} / ${cp.Mneg[i]}` : i === N - 1 ? `${cp.VLpos[i]} / ${cp.VLneg[i]}` : `${cp.VRpos[i]} / ${cp.VRneg[i]}`))]] : [])];
    const cols = {
      M: [['M_DC1 steel', s.DC1steel.M], ['M_DC1 wet', s.DC1wet.M], ['M_DC1', s.DC1.M], ['M_DC2', s.DC2.M], ['M_DW', s.DW.M], ...(ll ? [['M_LL+IM max', ll.Mpos], ['M_LL+IM min', ll.Mneg], ...plC('M'), ['M_FAT max', ft.Mpos], ['M_FAT min', ft.Mneg], ['g_M max', ll.gM, 3], ['g_M min', ll.gMn || ll.gM, 3]] : []), ['M_CL', s.CL.M], ...(R.seq ? [['M_DCc', R.seq.MDCc]] : [])],
      V: [['V_DC1', Vr(s.DC1)], ['V_DC2', Vr(s.DC2)], ['V_DW', Vr(s.DW)], ...(ll ? [['V_LL+IM max', Vx(ll, 'pos')], ['V_LL+IM min', Vx(ll, 'neg')], ...plC('V'), ['V_FAT max', Vx(ft, 'pos')], ['V_FAT min', Vx(ft, 'neg')]] : []), ['V_CL', Vr(s.CL)]] }[view];
    const unit = { M: 'kip-ft', V: 'kip (just right of the station; at a support also just left, below; at the end just left)' }[view];
    const supSet = new Set(R.supIdx.slice(1, -1));
    h += card('Station table', `<div class="fRow"><label for="an_view">Show</label><select id="an_view"><option value="M"${view === 'M' ? ' selected' : ''}>Moments</option><option value="V"${view === 'V' ? ' selected' : ''}>Shears</option></select><span class="unit">${unit}</span></div>
      ${IN(view === 'V' ? 'st.V' : 'st.M')}<div class="tscroll" style="max-height:420px;overflow-y:auto"><table class="tbl"><thead><tr><th>x (ft)</th>${cols.map(c => `<th>${window.SBDSub.html(c[0])}</th>`).join('')}</tr></thead><tbody>
      ${x.map((v, i) => `<tr${(R.dfRegion || R.region)[i] >= 1 ? ' style="background:#F8FAFC"' : ''}><td>${f(v, 2)}</td>${cols.map(c => `<td>${typeof c[1][i] === 'string' ? c[1][i] : f(c[1][i], c[2] || 1)}</td>`).join('')}</tr>${view === 'V' && supSet.has(i) ? `<tr><td>${f(v, 2)} left</td>${[['V', s.DC1.VL], ['', s.DC2.VL], ['', s.DW.VL], ...(ll ? [['', ll.VLpos], ['', ll.VLneg], ...pl.map(q => ['', R.pl['VL' + q.k]]), ...(cp ? [['', x.map((_, j) => `${cp.VLpos[j]} / ${cp.VLneg[j]}`)]] : []), ['', ft.VLpos], ['', ft.VLneg]] : []), ['', s.CL.VL]].map(c => `<td>${typeof c[1][i] === 'string' ? c[1][i] : f(c[1][i], 1)}</td>`).join('')}</tr>` : ''}`).join('')}
      </tbody></table></div>${pl.length || cp ? `<p class="note">${plNote(R)}</p>` : ''}<p class="note">Shaded rows: pier regions, between the points of contraflexure under a uniform load on all spans, where the pier g<sub>M</sub> (L = average of the adjacent spans) applies to the negative LL+IM moment, and where the 90 % two-truck case applies (3.6.1.3.1); the positive LL+IM moment there keeps the span's g<sub>M</sub> (Table C4.6.2.2.1-1). Each key value is worked in the steps below. Dead-load deflections at every station: <a href="#" data-gotab="defl">Deflection tab</a>.</p>`);
    h += card('Worked steps', `<p class="note">AASHTO LRFD 10th Ed. (2024). Moments and shears are stiffness-method results of the shared beam engine on the stiffness of each stage; their checks are the statics steps and, for LL+IM, the per-lane envelope × g. The live-load deflection and camber steps are on the <a href="#" data-gotab="defl">Deflection tab</a>.</p>${ST().groupsHTML(groups('x', R.steps.filter(q => !/^an\.(defl\.|camber)/.test(q.id))), { open: OPEN, item: q => `<li id="st-${esc(q.id)}"${q.ok === false ? ' class="no"' : ''}><div class="lbl">${window.SBDSub.html(q.label)}${q.ref ? `<span class="ref">${esc(q.ref)}</span>` : ''}</div><div>${ST().line(q, true)}</div>${q.note ? `<div class="nt">${window.SBDSub.html(q.note)}</div>` : ''}</li>` })}`);
    return h;
  }

  /* SA4 (2026-11-19): applicability of the line-girder analysis (engine/analysis.js applicability, ported from the old app's SA4).
     apBanner(AP, link): the banner (FAIL: alert err; WARNING: alert; NOTE: note); link(id) the HTML of a link to a worked step (§).
     apCard(AP): the worked card on this tab (items, then the steps I_S = w_g tanθ / L_s per span). */
  const AP_T = { fail: 'FAIL: refined analysis required', warn: 'WARNING: line-girder results approximate; a 2D grid or 3D analysis is recommended', note: 'NOTE: skew effects a line-girder analysis cannot compute' };
  function apBanner(AP, link) {
    if (!AP || AP.level === 'ok') return '';
    const L = (q, t) => q.step && link ? `${t} ${link(q.step)}` : t, lv = AP.level;
    const rows = ['fail', 'warn', 'note'].map(k => { const it = AP.items.filter(q => q.level === k); return it.length ? `<li><b>${AP_T[k]}.</b> ${it.map(q => L(q, `${esc(q.title)} (${esc(q.val)}): ${esc(q.msg)}`)).join(' ')}</li>` : ''; }).join('');
    return `<div class="${lv === 'fail' ? 'alert err' : lv === 'warn' ? 'alert' : 'note'}" data-apbanner="1" role="status"><b>Applicability of the line-girder analysis (SA4; AASHTO LRFD 10th Ed. 4.6.2.2, C6.10.1).</b> ${lv === 'fail' ? 'A FAIL here counts in the Summary verdict.' : 'Warnings and notes do not change the verdict.'}<ul>${rows}</ul></div>`;
  }
  function apCard(AP) {
    if (!AP) return '';
    /* SBNG (2026-11-24; display only): a step that a FAIL item links to (q.step) red "NG", a WARNING item's amber "Warning" (ui/sub.js mark); a NOTE is not marked */
    const MK = window.SBDSub.stepSt(AP.items.map(q => ({ step: q.step, st: q.level === 'fail' ? 'fail' : q.level === 'warn' ? 'warn' : '' })));
    const st = { fail: 'FAIL', warn: 'WARNING', note: 'NOTE', ok: 'OK' }, li = t => { const k = window.SBDSub.mark(t, MK); return `<li id="st-${esc(t.id)}"${k.cls ? ` class="${k.cls}"` : ''}><div class="lbl">${k.tag}${window.SBDSub.html(t.label)}${t.ref ? `<span class="ref">${esc(t.ref)}</span>` : ''}</div><div>${window.SharedSteps.line(t, true)}</div>${t.note ? `<div class="nt">${window.SBDSub.html(t.note)}</div>` : ''}</li>` };
    return card('Applicability of the line-girder analysis (SA4)', `${inclHtml(incl('ap', null), 'ap')}<p class="note">This tab is a line-girder analysis with the approximate distribution factors of 4.6.2.2. Each item: its limit and result; FAIL counts in the Summary verdict, WARNING and NOTE do not.</p>
      <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Item</th><th class="lft">This bridge</th><th class="lft">Result</th><th>Status</th></tr></thead><tbody>${AP.items.map(q => `<tr><td class="lft">${esc(q.title)}</td><td class="lft">${esc(q.val)}${q.step ? ' ' + wk(q.step) : ''}</td><td class="lft">${esc(q.msg)}</td><td class="${q.level === 'fail' ? 'fx-hi' : ''}">${st[q.level]}</td></tr>`).join('')}</tbody></table></div>
      <ol class="steps">${AP.steps.map(li).join('')}</ol>`, 'an-ap');
  }
  /* ---------- INCL (2026-12-01; engineer, 2026-12-01: "the analysis tab ... should clearly show what factors are being included in each table
     and graph. Lldf, impact, owner specific, multiple presence, etc."; display only). The one-line "Includes:" caption under the title of each
     table and graph of this tab and of the Report's Analysis section, built from the live values of the analysis (R: its distribution factors
     R.df and R.ll.gM, its settings IM, its pedestrian load R.pl, its RIDOT two cases R.cases where the engine has them), the loads module (the
     method of this girder's factors, the skew factors in them) and the owner load rules (η, m). Nothing is calculated: every value is read.
     inclCtx(P, gi, R, mod) -> Q (mod: the loads module result { R: { regions }, j }, or null); incl(key, Q, F) -> parts, an array of text (HTML
     with <sub>) and links { t, pre, post, tab | goto | sbset | step (a step of this tab), rk (the Report's step key), sec (the Report section rk
     is in), rt (the Report's label; '' = screen only) }; inclHtml(parts, key) -> the tab's <p class="note an-incl">; inclRep(parts, on) -> the
     Report's text ([[key]]: "see §x.y"; on(sec): that section is in the Report). Keys: used.loads, used.df, ap, cases, gfx, M, V, R, st.M, st.V, and
     the factored diagrams fac.strI, fac.sv, fac.V, fac.fatM, fac.fatV, fac.cn, fac.R (ui/factored.js). */
  const n4 = v => (isFinite(v) ? f(v, 4) : '—'), n2 = v => (isFinite(v) ? f(v, 2) : '—'), n3 = v => (isFinite(v) ? f(v, 3) : '—');
  function inclCtx(P, gi, R, mod) {
    const g = P.girders[gi], nb = P.xs ? Math.round(+P.xs.nb) || 0 : 0, j = R && R.line != null ? R.line : AN().lineOf(P, g), own = P.ownerRules || {};
    const lf = window.SBDOwners ? window.SBDOwners.loadFactors(own.owner, own.eta, nb) : { o: 'AASHTO', eta: 1, etaN: 1, m: 1, cite: {} };
    const regs = mod && mod.R && mod.R.regions ? mod.R.regions : null, DF = R.df, fromMod = !!(regs && /^loads module/.test(DF.src || '')) && !DF.pulled;
    return { P, g, gi, R, nb, j, G: `G${j + 1}`, ext: nb > 1 && (j === 0 || j === nb - 1), lf, regs, DF, fromMod, S: R.settings, LD: R.loads, gl: g.label || g.id };
  }
  const SY = { gM: 'g<sub>M</sub>', gV: 'g<sub>V</sub>', fatM: 'g<sub>fat,M</sub>', fatV: 'g<sub>fat,V</sub>', gDef: 'g<sub>Δ</sub>' };
  const pgOf = Q => `per girder ${esc(Q.gl)} (line ${Q.G}${Q.nb > 1 ? `, ${Q.ext ? 'exterior' : 'interior'}` : ''})`;
  /* the factor k of this girder as the analysis uses it: values by span (g_M: and the pier regions), method, multiple presence, skew, where worked */
  function dfParts(Q, k) {
    const DF = Q.DF, v = DF.spans.map(s => s[k]), same = v.every(x => Math.abs(x - v[0]) < 5e-5), out = [];
    const pier = k === 'gM' && DF.piers.length ? DF.piers.map(p => p.gM) : [];
    out.push(`${SY[k]} = ${same ? n4(v[0]) : v.map(n4).join(' / ') + ` (spans 1–${v.length})`}${pier.length ? `, ${pier.every(x => Math.abs(x - pier[0]) < 5e-5) ? n4(pier[0]) : pier.map(n4).join(' / ')} in the pier regions (negative moment only; SHLL-1: the positive moment there keeps the span's)` : ''}`);
    const r0 = Q.regs ? Q.regs.find(r => r.id === 's0') : null, m0 = r0 && r0.members ? r0.members[Q.j] : null;
    out.push(k === 'gDef' ? `: all lanes loaded, all girders equal, m N<sub>L</sub>/N<sub>b</sub>${DF.spans[0].dP ? ` = ${n2(DF.spans[0].dP.m)}(${DF.spans[0].dP.NL})/${DF.spans[0].dP.Nb}` : ''} (multiple presence in it)`
      : k === 'fatM' || k === 'fatV' ? ': one lane, multiple presence 1.20 removed (÷ 1.2, 3.6.1.4.3b)'
      : `: lanes per girder${Q.fromMod && m0 && m0.method ? `, ${esc(m0.method)}` : ''}, multiple presence in g (Table 3.6.1.1.2-1)`);
    if (Q.fromMod && r0 && r0.sk && r0.sk.active) {
      const rM = ((m0 && m0.sk) || r0.sk).scfM; if (k === 'gM' && rM < 1) out.push(`, skew reduction r<sub>M</sub> = ${n4(rM)} in it (span 1)`);
      if ((k === 'gV' && m0 && m0.rVg > 1) || (k === 'fatV' && m0 && m0.rV > 1)) out.push(`, skew correction r<sub>V</sub> = ${n4(k === 'gV' ? m0.rVg : m0.rV)} in it (span 1)${Q.R.skV ? ', tapered to 1.0 at mid-span' : ''}`);
    } else if (Q.fromMod && k !== 'gDef') out.push(', no skew factor');
    out.push(Q.fromMod ? { t: 'Loads &amp; LLDF', pre: ' (', post: ')', tab: 'loads', title: `Loads & LLDF tab, girder ${Q.G}, step df.s0.${Q.G}.${k}`, rk: k === 'gDef' ? 'df.s0.gDef' : `df.s0.${Q.G}.${k}`, sec: 'loads', rt: '' }
      : { t: `${esc(DF.src)}, Loads input tab`, pre: ' (', post: ')', goto: 'loads', rtab: 'loads' });
    return out;
  }
  const imParts = (Q, fat) => [`IM ${f(fat ? Q.S.imf : Q.S.im, 0)} % on the ${fat ? 'fatigue truck' : 'truck and tandem only, not the lane'} (Table 3.6.2.1-1`, { t: 'setting', pre: '; ', sbset: 'anl', title: 'Settings › Analysis and limit states', rk: fat ? null : 'an.M.LL.s1', sec: 'an', rt: '' }, ')'];
  const hl93 = Q => `HL-93 per lane: truck (rear axles 14–30 ft) or tandem, + lane 0.64 klf${Q.R.cont ? '; also 90 % of two trucks + lane in the pier regions and at interior supports (3.6.1.3.1)' : Q.R.sup && Q.R.sup.length > 2 ? '; also 90 % of two trucks + lane at interior supports (3.6.1.3.1)' : ''}`;
  const ownLk = (Q, w) => ({ t: w === 'm' ? 'm' : 'η', pre: ', ', sbset: 'own', title: 'Settings › Owner and load modifiers; worked on the Flexure tab, steps own.eta, own.m', rk: w === 'm' ? 'own.m' : 'own.eta', sec: 'proj', rt: '' });
  const mParts = (Q, what) => Q.lf.m !== 1 ? [`; owner m = ${n2(Q.lf.m)} (${esc(Q.lf.cite && Q.lf.cite.m || Q.lf.o)}) ${what}`, ownLk(Q, 'm')] : [];
  const etaParts = Q => [`η = ${n3(Q.lf.eta)} on the maximum factors, ${n3(Q.lf.etaN)} on the minimum (${esc(Q.lf.o || 'AASHTO')}`, ownLk(Q, 'eta'), ')'];
  const plParts = (Q, inLL, k1, own) => { const w = Q.R.pl ? Q.R.pl.w : 0;
    if (!(w > 0)) return ['; no pedestrian load on this girder'];
    return inLL ? [`; pedestrian load w<sub>PL</sub> = ${n4(w)} klf added with ${k1} (no g, no IM, no m)`]
      : [`; pedestrian load w<sub>PL</sub> = ${n4(w)} klf NOT included in LL+IM: ${own || 'shown apart'} (no g, no IM; added to LL+IM in the checks`, { t: '§', pre: ' ', step: 'an.M.PL.s1', rk: 'an.M.PL.s1', sec: 'an' }, ')']; };
  const casesParts = Q => { const C = Q.R.cases; if (!C || !C.c || !C.n2) return [];
    return [`; ${C.own === 'MassDOT' ? `MassDOT two live-load cases (${esc(C.cite)})` : 'RIDOT two live-load cases (BDM 3.4.1.1.1)'}: the case with the larger factored live load at each station (case 2, curb to curb with the pedestrian load, at ${C.n2.Mpos} of ${C.N} stations for M+, ${C.n2.Mneg} for M−, ${C.n2.VRpos} for V+), with its own g and w<sub>PL</sub>${C.dfs && C.dfs[1] && C.dfs[1].spans[0] ? ` (case 2, span 1: g<sub>M</sub> = ${n4(C.dfs[1].spans[0].gM)}, g<sub>V</sub> = ${n4(C.dfs[1].spans[0].gV)}${C.PL && C.PL[1] > 0 ? `, w<sub>PL</sub> = ${n4(C.PL[1])} klf` : ''}; case 1: no pedestrian load)` : ''}`, { t: '§', pre: ' ', step: 'an.case.g', rk: 'an.case.g', sec: 'an' }]; };
  const unf = Q => `unfactored (no γ, no η${Q.lf.m !== 1 ? ', no m' : ''})`;
  function incl(key, Q, F) {
    const R = Q && Q.R, LD = Q && Q.LD, P = Q && Q.P, pg = Q ? pgOf(Q) : '';
    const util = () => (LD.UT > 0 || LD.UF > 0) ? `; utilities ${LD.UT > 0 ? `UT ${n4(LD.UT)}` : ''}${LD.UT > 0 && LD.UF > 0 ? ', ' : ''}${LD.UF > 0 ? `UF ${n4(LD.UF)}` : ''} klf on the steel section not plotted (in the checks)` : '';
    const ll = k => [`LL+IM on n = ${SY[k]} × ${hl93(Q)}; `, ...imParts(Q), '; ', ...dfParts(Q, k), ...casesParts(Q)];
    const fat = k => ['fatigue truck per lane (one truck, rear axles 30 ft, no lane), ', ...imParts(Q, true), ', × ', ...dfParts(Q, k)];
    const fm = () => (P.analysis || {}).fm && +P.analysis.fm.P > 0 ? ' with the finishing machine' : '';
    const G = F && F.M ? F.M.G : null, V = F && F.V ? F.V.G : null, C = F && F.C ? F.C.G : null, lf = Q ? Q.lf : null;
    const pl13 = () => R.pl && R.pl.w > 0 ? [`; pedestrian load w<sub>PL</sub> = ${n4(R.pl.w)} klf added with 1.30 (no m)`] : ['; no pedestrian load on this girder'];
    switch (key) {
      case 'used.loads': return [`${pg}, unfactored line loads (klf): DC1 wet deck and girder steel on the steel section (noncomposite); DC2, DW on 3n (long-term composite)${LD.UT > 0 || LD.UF > 0 ? '; UT, UF on the steel section' : ''}${LD.PL > 0 ? '; PL this girder\'s share of the pedestrian load (no g, no IM)' : ''}; construction live load on the steel section (deck placement only). No g, no IM, no γ, no η.`];
      case 'used.df': return [`${pg}, lanes per girder, ${esc(Q.DF.src)}: g<sub>M</sub>, g<sub>V</sub> with multiple presence (Table 3.6.1.1.2-1)${Q.fromMod && Q.regs && Q.regs[0].members[Q.j] ? `, ${esc(Q.regs[0].members[Q.j].method)}` : ''}; g fatigue one lane, 1.20 removed (3.6.1.4.3b); g deflection all lanes, all girders equal (2.5.2.6.2)${Q.fromMod && Q.regs[0].sk && Q.regs[0].sk.active ? '; skew factors in them (4.6.2.2.2e, 4.6.2.2.3c)' : '; no skew factor'}${R.skV ? '; shear skew correction tapered along the girder' : ''}. No IM, no γ, no m`,
        Q.fromMod ? { t: 'Loads &amp; LLDF', pre: ' (', post: ')', tab: 'loads', rk: `df.s0.${Q.G}.gM`, sec: 'loads', rt: '' } : { t: 'Loads input tab', pre: ' (', post: ')', goto: 'loads', rtab: 'loads' }, '.'];
      case 'ap': return ['the bridge geometry only (spans, skews, curvature, girders); no load, no distribution factor, no load factor.'];
      case 'cases': { const C = R.cases, g = window.SBDFlexure ? window.SBDFlexure.factorsOwner(Q.lf) : null; if (!C || !g) return [];   // SBPL (2026-12-29): the side-by-side card
        return [`${pg}. LL+IM and PL: unfactored; LL+IM = the case's own g (multiple presence in it; case 1 and case 2 on the `, { t: 'Loads &amp; LLDF tab', post: ')', tab: 'loads', rk: 'an.case.g', sec: 'an' }, ` × ${hl93(Q)}; `, ...imParts(Q), `; PL = w<sub>PL</sub> × the influence-line area (no g, no IM). Factored columns: Strength I, γ<sub>LL</sub> ${n4(g.ll)} = 1.75ηm on LL+IM and ${n4(g.ll / g.m)} = 1.75η on PL${g.m !== 1 ? ' (the owner\'s m is not applied to it)' : ''}; DC1 + DC2 ${n4(g.dc)} / ${n4(g.dcMin)}, DW ${n4(g.dw)} / ${n4(g.dwMin)} (max / min by sign); `, ...etaParts(Q), `; m = ${n2(g.m)}`, ...(g.m !== 1 ? [` (${esc(Q.lf.cite && Q.lf.cite.m || Q.lf.o)}`, ownLk(Q, 'm'), ')'] : []), '.']; }
      case 'gfx': return [`${pg}, ${unf(Q)}. Moments: DC1, DC2, DW, and LL+IM = `, ...dfParts(Q, 'gM').slice(0, 1), ` × HL-93 per lane (IM ${f(Q.S.im, 0)} % on the truck and tandem only), as the Moments diagram. Dead-load deflection: steel + cross-frames and the wet deck on the steel section, DC2 + DW on 3n; no live load.`];
      case 'M': case 'V': return [`${pg}, ${unf(Q)}. DC1 (steel + cross-frames, then the wet deck) on the steel section; DC2, DW on 3n${R.crack.length ? ' (cracked zones as below)' : ''}; `, ...ll(key === 'M' ? 'gM' : 'gV'), ...mParts(Q, 'not included'), ...plParts(Q, false, null, key === 'M' ? 'its own line M<sub>PL</sub>' : 'its own lines V<sub>PL</sub>'), util(), '.'];
      case 'R': return [`${pg}, ${unf(Q)}. DC1, DC2, DW, construction live load${fm()}: statics; LL+IM = HL-93 reaction envelope per lane × g<sub>V</sub>: at an end support the end span's, at an interior support the pier region's (L = average of the adjacent spans, Table C4.6.2.2.1-1; the larger of the adjacent spans' when the factors have no pier g<sub>V</sub>) (support value, no taper); ${hl93(Q)}; `, ...imParts(Q), '; ', ...dfParts(Q, 'gV'), ...casesParts(Q), ...mParts(Q, 'not included'), ...plParts(Q, false, null, 'its own columns PL'), '.'];
      case 'st.M': return [`${pg}, ${unf(Q)}. M<sub>DC1</sub> (steel, wet, total) on the steel section; M<sub>DC2</sub>, M<sub>DW</sub> on 3n; M<sub>LL+IM</sub> = g<sub>M</sub> (the g<sub>M</sub> column) × HL-93 per lane, `, ...imParts(Q), '; ', ...dfParts(Q, 'gM'), ...casesParts(Q), `; M<sub>FAT</sub> = fatigue truck, IM ${f(Q.S.imf, 0)} %, × g<sub>fat,M</sub> (one lane, 1.20 removed), γ<sub>fat</sub> not applied; M<sub>CL</sub> construction live load${fm()}${R.seq ? '; M<sub>DCc</sub> deck placement sequence (noncomposite)' : ''}`, ...mParts(Q, 'not included'), ...plParts(Q, false, null, 'its own column M<sub>PL</sub>'), '.'];
      case 'st.V': return [`${pg}, ${unf(Q)}. V<sub>DC1</sub>, V<sub>DC2</sub>, V<sub>DW</sub>; V<sub>LL+IM</sub> = g<sub>V</sub> × HL-93 per lane, `, ...imParts(Q), '; ', ...dfParts(Q, 'gV'), ...casesParts(Q), `; V<sub>FAT</sub> = fatigue truck, IM ${f(Q.S.imf, 0)} %, × g<sub>fat,V</sub> (one lane, 1.20 removed), γ<sub>fat</sub> not applied; V<sub>CL</sub> construction live load${fm()}`, ...mParts(Q, 'not included'), ...plParts(Q, false, null, 'its own columns V<sub>PL</sub>'), '.'];
      case 'fac.strI': return G ? [`${pg}, Strength I: γ<sub>p,DC</sub> ${n3(G.dc)} / ${n3(G.dcMin)}, γ<sub>p,DW</sub> ${n3(G.dw)} / ${n3(G.dwMin)} (max / min by the sign of each load, Table 3.4.1-2), γ<sub>LL</sub> ${n3(G.ll)} = 1.75ηm on LL+IM; `, ...etaParts(Q), `; m = ${n2(lf.m)}${lf.m !== 1 ? ' on LL+IM only' : ''}; LL+IM = g<sub>M</sub> × HL-93, `, ...imParts(Q), '; ', ...dfParts(Q, 'gM'), ...casesParts(Q), ...plParts(Q, true, 'γ<sub>LL</sub>/m'), (LD.UT > 0 || LD.UF > 0) ? '; UT with the DW factors, UF with γ<sub>p,DC</sub> or 0' : '', '.'] : [];
      case 'fac.sv': return G ? [`${pg}, Service II: 1.00 (DC1 + DC2 + DW${LD.UT > 0 || LD.UF > 0 ? ' + UT + UF' : ''}) + ${n3(G.sll)} (1.30m) LL+IM; no η; LL+IM = g<sub>M</sub> × HL-93, `, ...imParts(Q), '; ', ...dfParts(Q, 'gM'), ...casesParts(Q), ...pl13(), '.'] : [];
      case 'fac.V': return V ? [`${pg}, Strength I, magnitudes with the maximum factors: γ<sub>DC</sub> ${n3(V.dc)}, γ<sub>DW</sub> ${n3(V.dw)}, γ<sub>LL</sub> ${n3(V.ll)} = 1.75ηm on LL+IM; `, ...etaParts(Q), '; LL+IM = g<sub>V</sub> × HL-93, ', ...imParts(Q), '; ', ...dfParts(Q, 'gV'), ...casesParts(Q), ...plParts(Q, true, 'γ<sub>LL</sub>/m'), '.'] : [];
      case 'fac.fatM': return F && F.M ? [`${pg}, Fatigue I: γ ${n2(F.M.gfat)} × `, ...fat('fatM'), '; no η, no m, no pedestrian load.'] : [];
      case 'fac.fatV': return F && F.V ? [`${pg}, Fatigue I: γ ${n2(F.V.G.fat)} × `, ...fat('fatV'), '; special fatigue V<sub>u</sub> = V<sub>DC1</sub> + V<sub>DC2</sub> + V<sub>DW</sub> (unfactored) + γV<sub>FAT</sub> (6.10.5.3); no η, no m, no pedestrian load.'] : [];
      case 'fac.cn': return C ? [`${pg}, deck placement, steel (noncomposite) section: γ<sub>DC</sub> ${n3(C.cdc)}, γ<sub>CL</sub> ${n3(C.ccl)} (1.25, 1.50${C.eta && C.eta !== 1 ? ` × owner η ${n3(C.eta)}` : ''}; no m) on ${R.seq ? 'M<sub>DCc</sub> (deck placement sequence)' : 'M<sub>DC1</sub> (deck at once)'} and the construction live load${fm()}; no DC2, DW, LL+IM or PL.`] : [];
      case 'fac.R': return G ? [`${pg}, from the unfactored reactions: Strength I γ<sub>p,DC</sub> ${n3(G.dc)} / ${n3(G.dcMin)} on DC1 + DC2 by the sign of their sum, γ<sub>p,DW</sub> ${n3(G.dw)} / ${n3(G.dwMin)}, γ<sub>LL</sub> ${n3(G.ll)} = 1.75ηm on LL+IM (`, ...etaParts(Q), `); Service II 1.00 + ${n3(G.sll)} (1.30m) LL+IM; LL+IM = HL-93 reaction per lane × the larger g<sub>V</sub> of the adjacent spans, `, ...imParts(Q), ...(R.pl && R.pl.w > 0 ? [`; pedestrian load w<sub>PL</sub> = ${n4(R.pl.w)} klf added (γ<sub>LL</sub>/m)`] : []), '.'] : [];
      default: return [];
    }
  }
  function inclHtml(parts, key) {
    if (!parts || !parts.length) return '';
    const a = p => { if (typeof p === 'string') return p;
      const ti = p.title ? ` title="${esc(p.title)}"` : '', L = p.step ? wk(p.step, p.t) : p.tab ? `<a href="#" data-gotab="${p.tab}"${ti}>${p.t}</a>`
        : p.sbset ? `<a href="#" data-goto="loads" data-sbset="${p.sbset}"${ti}>${p.t}</a>` : p.goto ? `<a href="#" data-goto="${p.goto}">${p.t}</a>` : p.t;
      return (p.pre || '') + L + (p.post || ''); };
    return `<p class="note an-incl" data-incl="${key}"><b>Includes:</b> ${parts.map(a).join('')}</p>`;
  }
  const plainTxt = h => String(h || '').replace(/<sub>(.*?)<\/sub>/g, (m, a) => `$_{${a.replace(/<[^>]+>/g, '')}}$`).replace(/<sup>(.*?)<\/sup>/g, (m, a) => `$^{${a.replace(/<[^>]+>/g, '')}}$`).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  /* the Report's text: a link to a step of a section in this report reads "see §x.y" (shared/report.js [[key]]); else the link's label (an in-app
     link to its tab where it has one: [[tab:…]]); a label meant for the screen only (rt '') is dropped, with its pre / post */
  function inclRep(parts, on) {
    if (!parts || !parts.length) return '';
    const r = p => { if (typeof p === 'string') return plainTxt(p);
      const lab = p.rt != null ? p.rt : p.t === '§' ? '' : plainTxt(p.t), tb = p.tab || p.rtab;
      const s = p.rk && (!on || on(p.sec)) ? (lab ? `${lab}, see [[${p.rk}]]` : p.t === '§' ? `[[${p.rk}]]` : `see [[${p.rk}]]`) : lab && tb ? `[[tab:${tb}|${lab}]]` : lab;
      return s ? (p.pre || '') + s + (p.post || '') : ''; };
    return 'Includes: ' + parts.map(r).join('');
  }

  function draw(el, ctx) {
    const P = ctx.P, gi = Math.min(ctx.gi, P.girders.length - 1), key = keyOf(P, gi), stale = !res || resKey !== key;
    let h = `<div class="alert stale"${stale && !busy ? '' : ' hidden'}><span>${res ? 'Analysis results are out of date: inputs changed.' : 'The analysis has not been run.'} Live load takes a few seconds.</span><button type="button" class="primary" id="anCalc">Run analysis</button></div>`;
    if (busy) h += '<div class="alert">Calculating…</div>';
    h += `<p class="note">Girder <b>${esc(P.girders[gi].label || P.girders[gi].id)}</b> (choose the girder on the Girders &amp; plates tab). Unfactored effects per girder: DC1 (steel, then the wet deck) on the steel section, DC2 and DW on 3n, LL+IM on n (AASHTO LRFD 10th Ed. 4.6.2, 6.10.1.1.1, 6.10.1.5).</p>`;
    let AP = null; try { AP = AN().applicability(P); } catch (e) { AP = null; }   // SA4 (2026-11-19): banner at the top, worked card below
    h = h.replace(/^/, apBanner(AP, id => wk(id)));
    const C = ctxOf(P, gi);
    h += usedHtml(P, gi, C);
    h += apCard(AP);
    if (res && !stale) h += resultsHtml(res, res.errors && res.errors.length ? null : inclCtx(P, gi, res, C.mod));   // INCL: the live values of this analysis
    el.innerHTML = h;
    ST().wire(el, { onToggle: (k, open) => { if (open) OPEN.add(k); else OPEN.delete(k); } });
    { const sl = el.querySelector('#gfx_an'); if (sl && res && !stale && window.SBDGfxA) window.SBDGfxA.analysis(sl, { P, gi, R: res }); }
    el.querySelectorAll('[data-gotab]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const b = document.querySelector(`#tabBar [data-otab="${a.dataset.gotab}"]`); if (b) b.click(); }));   // AIN: links to the other output tabs
    // SBFD: the factored diagrams of a current result, once per result, after the unfactored ones are on screen
    if (res && !stale && !busy && !(res.errors && res.errors.length) && window.SBDFactoredUI && facKey !== key && !facBusy) { facBusy = true;
      setTimeout(() => { facBusy = false; if (keyOf(P, gi) !== key || resKey !== key) return; try { fac = window.SBDFactoredUI.compute(P, gi, res); } catch (err) { const m = 'Calculation error: ' + (err && err.message); fac = { err: { flex: m, shear: m, cn: m } }; } facKey = key; draw(el, ctx); }, 30); }
    el.oninput = null; el.onchange = e => { if (e.target.id === 'an_view') { view = e.target.value; draw(el, ctx); return; } if (e.target.id === 'an_fac') { facView = e.target.value; draw(el, ctx); return; } onInput(e, ctx); };
    el.onclick = e => { if (e.target.id !== 'anCalc') return; busy = true; draw(el, ctx);
      setTimeout(() => { try { res = AN().analyzeGirder(P, gi); } catch (err) { res = { errors: [String(err && err.message || err)] }; } resKey = keyOf(P, gi); busy = false; draw(el, ctx); }, 30); };
  }
  /* srcBar(o): the line at the top of an output tab that says which demands it shows (added 2026-10-30, report wiring PR).
     o = { src: 'analysis' | 'project' | 'example' | 'file' | 'custom' (entered on the tab; custom demands PR 2026-11-01), auto (the tab's default, not chosen), rd (SBDAnalysis.ready()), g (girder label),
     plName (file name), example (what the example is) }. The default: this project's analysis when the project is complete
     (SBDAnalysis.ready), else the example; a tab without an example keeps the analysis and says what is missing. */
  function srcBar(o) {
    const rd = o.rd || { ok: true, why: [] }, an = o.src === 'analysis' || o.src === 'project';
    const what = an ? `This project's analysis${o.g ? ` of ${esc(o.g)}` : ''}` : o.src === 'custom' ? `Custom (entered on this tab${o.g ? `, ${esc(o.g)}` : ''})` : o.src === 'file' ? `Hand-off file${o.plName ? ' ' + esc(o.plName) : ' (none chosen yet)'}` : `Example${o.example ? ` (${esc(o.example)})` : ''}`;
    const why = o.auto ? (an ? (rd.ok ? 'the default: the project is complete' : `the project is not complete: ${rd.why.map(esc).join(' ')}`) : o.src === 'example' && !rd.ok ? `the default while the project is not complete: ${rd.why.map(esc).join(' ')}` : 'the default') : 'as chosen below';
    return `<div class="srcBar${an && !rd.ok ? ' warn' : o.src === 'example' || o.src === 'custom' ? ' ex' : ''}" role="status"><span>Demands:</span> <b>${what}</b> <span class="srcWhy">(${why})</span></div>`;
  }
  window.SBDAnalysisUI = { plOf, plNote, caseCmp, caseSteps, caseWords, PLC, apBanner, apCard, draw, srcBar, TOPICS, groups, inputs, onInputChange, chart, inclCtx, incl, inclHtml, inclRep };   // incl*: INCL (2026-12-01)   // chart: also the Deflection tab's diagram (DEFL)
})();
