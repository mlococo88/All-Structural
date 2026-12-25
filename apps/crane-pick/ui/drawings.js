/* apps/crane-pick/ui/drawings.js — the Drawings output tab of the Crane Pick Analyzer (window.CranePickDrawingsUI). C7 (2026-11-16).
   Modelled on the bridge apps' Drawings tabs (apps/ps-bridge/ui/drawings.js, apps/steel-bridge/ui/drawings.js): Paper D or B, the sheet
   shown with pan / zoom (SharedDxf.viewer; the preview is drawn from the same entity list as the file), Download DXF (one R12 file, every
   sheet side by side, checked by SharedDxf.validate first), Print sheet / Print all sheets (SharedDxf.printSheets, 11 × 17 landscape: paper
   B at its plot scale, paper D half size), and the sheet index with links to where each sheet's values are entered and worked (CLAUDE.md §6).
   The sheets: ui/drawset.js (CranePickDrawSet.build) from the page's own evaluations (CranePickPlace.evalPick, CranePickTandemUI.evalT,
   CranePickRouteUI.evalRoute) and the Report's § numbers. Display and export only. The choices are kept in crane.ui (dwg: { paper, sheet,
   z }; per browser, nothing in the project). */
(function () {
  'use strict';
  const A = window.CranePickApp, esc = A.esc;
  const ZOOM = [[1, 'Fit'], [2, '200 %'], [4, '400 %'], [8, '800 %']];
  let el = null, dirty = true, viewer = null, lastBuild = null;
  /* SBSEL (2026-12-08, the Steel Bridge app's sheet selection, apps/steel-bridge/ui/drawings.js): the sheets ticked in the index (sheet ids,
     kept in memory while the page is open, across redraws and paper changes; nothing stored) and the range box's text. Display / export only. */
  const SEL = { ids: new Set(), rng: '' };
  /* "5-10, 12" -> { nums, bad } (sheet numbers; a range either way round; an en dash read as a hyphen) */
  function parseRange(t) {
    const nums = new Set(), bad = [];
    String(t || '').replace(/[\u2013\u2014]/g, '-').split(/[,;\s]+/).filter(Boolean).forEach(q => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(q); if (!m) { bad.push(q); return; }
      const a = +m[1], b = m[2] == null ? a : +m[2]; if (Math.abs(b - a) > 999) { bad.push(q); return; }
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) nums.add(i); });
    return { nums: [...nums].sort((x, y) => x - y), bad };
  }
  const runsOf = ns => { const out = []; for (let i = 0; i < ns.length; i++) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; out.push(j > i ? `${ns[i]}-${ns[j]}` : `${ns[i]}`); i = j; } return out.join(', '); };
  /* subsetDXF(D, list): a DXF of the sheets in list only (their entity ranges i0..i1 of the built drawing D, with D's layers, linetypes and
     dimension styles, by the same writer); each sheet keeps its place in model space; D is not changed (the full set's file is unchanged) */
  function subsetDXF(D, list) {
    const D2 = SharedDxf.drawing(); D2.E = [].concat(...list.map(s => D.E.slice(s.i0, s.i1))); D2.L = D.L; D2.lt = D.lt; D2.ds = D.ds; if (D.dimArrows) D2.dimArrows = true;
    return D2.toDXF({ ltscale: 1 });
  }
  /* the build context: the page's evaluations and the Report's numbering (for "REPORT SEC. x.y" on the sheets) */
  function ctx() {
    let doc = null; try { if (window.SharedReport && window.CranePickReport) doc = SharedReport.build(window.CranePickReport.model(A.P)); } catch (e) { console.error(e); }
    return { evalPick: k => (window.CranePickPlace ? window.CranePickPlace.evalPick(k) : null), evalT: t => (window.CranePickTandemUI ? window.CranePickTandemUI.evalT(t) : null),
      evalRoute: r => (window.CranePickRouteUI ? window.CranePickRouteUI.evalRoute(r) : null), sections: window.CranePickElevView ? window.CranePickElevView.sections : null,
      ref: key => (doc && key ? SharedReport.ref(doc, key) : null), doc };
  }
  function build(paper, half) { const c = ctx(); const B = window.CranePickDrawSet.build(A.P, c, { paper, half, aerial: st().aerial !== false && !!window.CranePickAerial }); B.ctx = c; return B; }
  /* 2026-11-17: the aerial sheets (ui/aerial.js): the image of a sheet's plan window, requested once per window and scale (cached for the
     page), drawn under the sheet in the preview and the print; the DXF gets the PNG + world file as separate downloads */
  const AE = () => window.CranePickAerial;
  const aerialOf = s => (s && s.aerial && AE() ? AE().request(s.aerial.w, A.P.site.zone, s.k) : null);
  function withAerial(svg, s, vb) { const a = aerialOf(s); if (!a) return svg; if (a.status === 'loading') AE().onDone(a, () => { if (A.ui.otab === 'dwg' && el && el.isConnected) { dirty = true; draw(); } }); return AE().inject(svg, s, a, vb); }
  const st = () => { A.ui.dwg = Object.assign({ paper: 'D', sheet: 'cover', z: 1 }, A.ui.dwg || {}); return A.ui.dwg; };
  function gotoReport(key) { A.showOTab('rpt'); const j = () => { const v = window.CranePickReportUI && window.CranePickReportUI.view; if (v && v.jump) v.jump(key); }; setTimeout(j, 60); setTimeout(j, 160); setTimeout(j, 420); }
  /* CRDWIDX (2026-12-13; Steel Bridge DWIDX, engineer 2026-12-10: "move the sheet index to the left in a 1/3 screen width panel"): the sheet
     index and the preview side by side in a size container (.dwg-wrap; grid 1fr / 2fr), the index left, its list scrolling in about the
     preview's height (its header row kept in view), the "Entered and worked on" links folded under each title; the preview right. Where the
     panel is narrower than 900 px they stack as before (the preview first, then the index with its own column). The index keeps its
     scroll position across a redraw (a row click redraws the tab). Layout only. */
  function draw() {
    if (!el || !window.SharedDxf || !window.CranePickDrawSet) return; dirty = false;
    const u = st(), paper = u.paper === 'B' ? 'B' : 'D', z = ZOOM.some(q => q[0] === u.z) ? u.z : 1;
    let B; try { B = build(paper); } catch (e) { console.error(e); el.innerHTML = `<div class="sec"><div class="secHead">Drawings</div><div class="secBody"><p class="warnT">The drawings could not be drawn: ${esc(e.message)}</p></div></div>`; return; }
    const ix0 = el.querySelector('.dwg-ix .tscroll'), ixTop = ix0 ? ix0.scrollTop : 0;   // CRDWIDX: the index keeps its scroll across a redraw
    lastBuild = B; const sh = B.sheets, cur = sh.find(s => s.id === u.sheet) || sh[0], ref = B.ctx.ref;
    const link = w => w[0] === 'rpt' ? `<a href="#" data-dgr="${esc(w[1])}">${esc(w[2].replace(/§.*$/, '') + (ref(w[1]) || '§'))}</a>` : `<a href="#" data-dg${w[0] === 'out' ? 'o' : 'i'}="${esc(w[1])}">${esc(w[2])}</a>`;
    el.innerHTML = `<div class="sec"><div class="secHead">Lift-plan drawings (DXF R12): ${sh.length} sheet${sh.length === 1 ? '' : 's'}</div><div class="secBody">
      <div class="dwg-bar"><label for="dwg_paper">Paper</label><select id="dwg_paper"><option value="D"${paper === 'D' ? ' selected' : ''}>D, 34 × 22 in</option><option value="B"${paper === 'B' ? ' selected' : ''}>B, 17 × 11 in</option></select>
        <label for="dwg_sheet">Sheet</label><select id="dwg_sheet">${sh.map(s => `<option value="${esc(s.id)}"${s === cur ? ' selected' : ''}>${s.n}. ${esc(s.title)}</option>`).join('')}</select>
        <label for="dwg_z">Preview</label><select id="dwg_z">${ZOOM.map(([k, l]) => `<option value="${k}"${k === z ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="primary" id="dwg_dxf">Download DXF (${sh.length} sheet${sh.length === 1 ? '' : 's'})</button>
        <button type="button" id="dwg_print1">Print sheet</button><button type="button" id="dwg_printAll">Print all sheets (${sh.length})</button>
        <button type="button" class="dwg-psel" id="dwg_printSel" title="Print the sheets ticked in the sheet index, in sheet order, one 11 x 17 in landscape page each${paper === 'B' ? ', at its plot scale' : ', half size'}">Print selected (<span class="dwg-nsel">0</span>)</button>
        <button type="button" class="dwg-xsel" id="dwg_dxfSel" title="A DXF file of the sheets ticked in the sheet index only, each at its place in model space as in the full file">Download DXF of selected (<span class="dwg-nsel">0</span>)</button>
        <label class="dwg-chk"><input type="checkbox" id="dwg_aerial"${u.aerial !== false ? ' checked' : ''}> Aerial site-plan sheets</label>
        ${cur.aerial ? `<button type="button" id="dwg_aerPng"${(() => { const a = aerialOf(cur); return a && a.url ? '' : ' disabled'; })()}>Download aerial image (PNG + world file)</button><button type="button" id="dwg_aerGrid" class="linkish"${(() => { const a = aerialOf(cur); return a && a.url ? '' : ' disabled'; })()}>World file in State Plane coordinates</button>` : ''}</div>
      <p class="note"><b>Lift-planning aid:</b> the crane manufacturer's load charts and instructions, the lift plan and the site checks govern; every sheet says so. ${esc(SharedDxf.PRINT_NOTE)}${paper === 'B' ? '' : ' Paper D prints half size on 11 × 17 (each sheet at half its stated scale; the title block says so).'}</p>
      ${cur.aerial ? `<p class="note" id="dwg_aerNote">${esc(AE().NOTE)} ${esc(AE().ATTR)}. ${(() => { const a = aerialOf(cur); return !a ? '' : a.status === 'loading' ? 'Loading the imagery…' : a.status === 'fail' ? `<span class="warnT">Aerial not available — the sheet prints without the background (${esc(a.why)}).</span>` : `Zoom ${a.z}, ${a.nOk} of ${a.n} tiles, ${a.wpx} × ${a.hpx} px at ${a.s.toFixed(2)} ft per pixel; placement residual ${a.resid.toFixed(3)} ft (one affine fit per image).${a.status === 'partial' ? ' <span class="warnT">' + esc(a.why) + '.</span>' : ''}`; })()} The DXF (R12) has no images: <b>Download aerial image</b> saves the PNG and its world file (.pgw) in this DXF's coordinates (inches, as placed on this sheet): in CAD, attach the PNG with its world file and it lands under the sheet's plan. The State Plane world file places the same PNG in grid coordinates (rename it to the PNG's name for GIS / civil base files).</p>` : ''}
      <p class="note">One DXF file (AutoCAD R12, model space, full size in inches: 1 ft = 12 units), each sheet at its plot scale inside its border and title block, side by side. Plans to scale, grid north up, State Plane grid ticks; elevations to the same scale. Every value on a sheet is the app's engine value (the Picks, Girder lifts, Ground and Route tabs and the Report, linked in the index below).</p>
      <p class="note"><b>Dimensions:</b> in decimal feet to 0.01 ft, as the engine values in the tables and the Report (no feet-inch rounding); filled arrowheads on the dimensions, the plan clearance dimensions and the load arrows. <b>Paper B:</b> the title block is 1.3 in tall (paper D: 2.6 in), so the drawing area is 7.75 in tall. A sheet whose tables and notes (0.10 in text, the same size on paper at every scale) do not fit the 14.75 × 7.75 in area beside its drawing at any scale is split over numbered sheets, "TITLE (1 OF n)": the drawing alone on the first, at the largest scale at which it fits (a lift plan's plan and elevations (a crane sheet's plan, elevation and load chart) together only where they fit at 1" = 30'-0" or larger, else the plan and the elevations on sheets of their own, the elevations at the plan's scale or smaller; a crane sheet's load chart, not to scale, on a sheet of its own), then its tables, flags and notes on the sheets after it (a long table continued by rows; a table wider than the area split by columns, its first column(s) repeated, "(COLUMNS i OF n)"; a long notes list continued with its numbering). The sheet index, the selection and the prints count every sheet. A sheet that fits stays one sheet; paper D is not split. The values are the same as on paper D.</p>
      ${B.errors.length ? `<p class="warnT">${B.errors.map(esc).join('<br>')}</p>` : ''}</div></div>
      <div class="dwg-wrap"><div class="dwg-split">
      <div class="sec dwg-ix"><div class="secHead">Sheet index</div><div class="secBody">
        <div class="dwg-bar"><span><b class="dwg-nsel">0</b> of ${sh.length} sheets selected</span><a href="#" id="dwg_selAllL">All</a><a href="#" id="dwg_selNone">None</a>
          <label for="dwg_rng">Sheets</label><input type="text" class="dwg-rng" id="dwg_rng" placeholder="e.g. 5-10, 12" value="${esc(SEL.rng)}" title="Sheet numbers or ranges, separated by commas; Enter or Tick ticks them (added to the sheets already ticked)"><button type="button" id="dwg_rngGo">Tick</button>
          <button type="button" class="dwg-psel">Print selected (<span class="dwg-nsel">0</span>)</button><button type="button" class="dwg-xsel">Download DXF of selected (<span class="dwg-nsel">0</span>)</button><span class="note" id="dwg_rngMsg"></span></div>
        <div class="tscroll"><table class="tbl dwg-idx" id="dwgIdx"><thead><tr><th class="ck"><input type="checkbox" id="dwg_selAll" title="Tick all sheets / none" aria-label="Select all sheets"></th><th>No.</th><th>Title</th><th>Scale</th><th class="dwg-wc">Entered and worked on</th></tr></thead><tbody>
        ${sh.map(s => `<tr data-dsheet="${esc(s.id)}"${s === cur ? ' class="on"' : ''}><td class="ck"><label class="dwg-ck" title="Select this sheet for Print selected / Download DXF of selected"><input type="checkbox" data-dsel="${esc(s.id)}"${SEL.ids.has(s.id) ? ' checked' : ''} aria-label="Select sheet ${s.n}"></label></td><td>${s.n}</td><td>${esc(s.title)}${(s.src || []).length ? `<div class="dwg-wo">${s.src.map(link).join(' · ')}</div>` : ''}</td><td class="dwg-sc">${esc(window.CranePickDrawSet.SCALE_NAME[s.k] || '1:' + s.k)}</td><td class="dwg-wc">${(s.src || []).map(link).join(' · ') || '—'}</td></tr>`).join('')}</tbody></table></div>
        <p class="note">Tick sheets (the boxes, All / None, or sheet numbers such as 5-10, 12) to print or download only those: Print selected prints them in sheet order on the same 11 × 17 in pages as Print all sheets; Download DXF of selected writes a file of those sheets only, each at the same place in model space and with the same sheet numbers as in the full set. The selection is kept while the page is open (a redraw, a paper change); a ticked sheet not in the current set is not counted or printed. Clicking a row elsewhere previews the sheet.</p>
        ${B.miss.length ? `<p class="note"><b>Not in this set:</b> ${B.miss.map(([w, r]) => `${esc(String(w).toLowerCase())} (${esc(String(r).toLowerCase())})`).join('; ')}.</p>` : ''}</div></div>
      <div class="sec dwg-pv"><div class="secHead">${esc(cur.n + '. ' + cur.title)} <span style="font-weight:400;text-transform:none">· scale ${esc(window.CranePickDrawSet.SCALE_NAME[cur.k] || '1:' + cur.k)}${cur.over ? ' · does not fit the sheet even at the largest scale' : ''}</span></div><div class="secBody">
        <div class="dwg-box" data-dwg="${esc(cur.id)}"></div><p class="note">Wheel: zoom about the cursor · drag: pan · pinch on a touch screen · double-click: fit.</p></div></div></div></div>`;
    { const ix1 = el.querySelector('.dwg-ix .tscroll'); if (ix1) ix1.scrollTop = ixTop; }   // CRDWIDX
    const zs = el.querySelector('#dwg_z'), sync = L => { const m = ZOOM.find(q => Math.abs(q[0] - L) < 0.005); let c = zs.querySelector('option[data-custom]');
      if (m) { zs.value = String(m[0]); if (c) c.hidden = true; return; }
      if (!c) { c = document.createElement('option'); c.dataset.custom = '1'; c.value = 'c'; zs.appendChild(c); } c.hidden = false; c.textContent = `${Math.round(L * 100)} %`; zs.value = 'c'; };
    let svg = SharedDxf.toSVG(B.D, { i0: cur.i0, i1: cur.i1, bg: '#fff', title: cur.title });
    if (cur.aerial) { const b = SharedDxf.bbox(B.D.E, cur.i0, cur.i1), pad = 0.02 * Math.max(b[2] - b[0], b[3] - b[1]); svg = withAerial(svg, cur, { x0: b[0] - pad, y1: b[3] + pad }); }
    viewer = SharedDxf.viewer(el.querySelector('.dwg-box'), svg, { height: '68vh', level: z, onchange: sync, nav: { list: sh, cur, go: id => set('sheet', id) } });   /* SHNAV: previous / next sheet arrows */
    refreshSel();
  }
  /* SBSEL: the ticked sheets of the last build (in sheet order), the counts and boxes updated in place (no redraw: the preview's view stays) */
  function refreshSel() {
    if (!el || !lastBuild) return; const sh = lastBuild.sheets, n = sh.filter(s => SEL.ids.has(s.id)).length, all = el.querySelector('#dwg_selAll');
    el.querySelectorAll('.dwg-nsel').forEach(x => { x.textContent = n; });
    el.querySelectorAll('.dwg-psel, .dwg-xsel').forEach(b => { b.disabled = !n; });
    el.querySelectorAll('[data-dsel]').forEach(cb => { cb.checked = SEL.ids.has(cb.dataset.dsel); });
    if (all) { all.checked = n === sh.length && n > 0; all.indeterminate = n > 0 && n < sh.length; }
  }
  function tick() {
    const rng = el && el.querySelector('#dwg_rng'), msg = el && el.querySelector('#dwg_rngMsg'); if (!rng || !lastBuild) return;
    SEL.rng = rng.value; const sh = lastBuild.sheets, r = parseRange(rng.value), byN = new Map(sh.map(s => [s.n, s.id])), none = r.nums.filter(k => !byN.has(k));
    r.nums.forEach(k => byN.has(k) && SEL.ids.add(byN.get(k))); refreshSel();
    if (msg) msg.textContent = [r.bad.length ? `not read: ${r.bad.join(' ')}` : '', none.length ? `no sheet ${runsOf(none)} (sheets 1 to ${sh.length})` : ''].filter(Boolean).join('; ');
  }
  function set(k, v) { st()[k] = v; A.saveUi(); draw(); }
  function prt(all) {
    const u = st(), paper = u.paper === 'B' ? 'B' : 'D'; let B;
    try { B = paper === 'D' ? build('D', true) : (lastBuild || build('B')); } catch (e) { A.notice('The sheets could not be drawn: ' + esc(e.message), 'err'); return null; }
    if (all === 'sel' && !B.sheets.some(s => SEL.ids.has(s.id))) return null;   // SBSEL: nothing ticked
    const list0 = all === 'sel' ? B.sheets.filter(s => SEL.ids.has(s.id)) : all ? B.sheets : B.sheets.filter(s => s.id === u.sheet), list = list0.length ? list0 : B.sheets.slice(0, 1);
    const go = () => { const r = SharedDxf.printSheets(list.map(s => ({ svg: s.aerial ? withAerial(SharedDxf.sheetSVG(B.D, s), s) : SharedDxf.sheetSVG(B.D, s), title: s.title })), { paper: window.CranePickDrawSet.PAPER.B }); api.lastPrint = r; return r; };
    // the aerial images first (a sheet whose imagery fails prints without it, with the note); at most 25 s
    const wait = list.map(aerialOf).filter(a => a && a.status === 'loading');
    if (!wait.length) return go();
    A.notice('Loading the aerial imagery for the print…', 'info');
    api.printing = Promise.race([Promise.all(wait.map(a => a.promise)), new Promise(ok => setTimeout(ok, 25000))]).then(go); return null;
  }
  /* download(sel): the whole set, or (sel, SBSEL) the ticked sheets only (subsetDXF; file name ..._lift_plan_sheets_<runs>.dxf) */
  function download(sel) {
    const B = lastBuild || build(st().paper === 'B' ? 'B' : 'D'), list = sel ? B.sheets.filter(s => SEL.ids.has(s.id)) : null; if (sel && !list.length) return;
    const txt = list ? subsetDXF(B.D, list) : B.D.toDXF({ ltscale: 1 }), chk = SharedDxf.validate(txt);
    api.lastDxf = { text: txt, check: chk, sheets: list ? list.map(s => s.id) : null };
    if (!chk.ok) { A.notice('The DXF file failed its structure check: ' + esc(chk.errors.slice(0, 6).join('; ')), 'err'); return; }
    const base = ((A.P.title && A.P.title.name) || 'crane-lift-plan').replace(/[^\w.-]+/g, '_');
    SharedDxf.download(txt, list ? `${base}_lift_plan_sheets_${runsOf(list.map(s => s.n)).replace(/, /g, '_')}.dxf` : `${base}_lift_plan.dxf`);
  }
  /* the aerial image of the current sheet and its world file (DXF coordinates), or the State Plane world file */
  function aerialDownload(grid) {
    const B = lastBuild; if (!B) return null; const cur = B.sheets.find(s => s.id === st().sheet); if (!cur || !cur.aerial) return null;
    const f = AE().files(aerialOf(cur), cur, A.P.site.zone); if (!f) { A.notice('The aerial image is not available (offline, or the tile server is blocked).', 'err'); return null; }
    const base = `${((A.P.title && A.P.title.name) || 'crane-lift-plan').replace(/[^\w.-]+/g, '_')}_${cur.id}`;
    if (grid) AE().saveText(f.pgwGrid, base + '_stateplane.pgw'); else { AE().save(f.png, base + '.png'); AE().saveText(f.pgw, base + '.pgw'); }
    api.lastAerial = Object.assign({ base, grid: !!grid }, f); return f;
  }
  function onClick(e) {
    const t = e.target;
    if (t.id === 'dwg_dxf') return download();
    if (t.closest('.dwg-xsel')) return download(true);
    if (t.closest('.dwg-psel')) return prt('sel');
    if (t.id === 'dwg_selAllL' || t.id === 'dwg_selNone') { e.preventDefault(); if (lastBuild) { if (t.id === 'dwg_selNone') SEL.ids.clear(); else lastBuild.sheets.forEach(s => SEL.ids.add(s.id)); } refreshSel(); return; }
    if (t.id === 'dwg_rngGo') return tick();
    if (t.closest('[data-dsel], .dwg-ck, #dwg_selAll, #dwg_rng')) return;
    if (t.id === 'dwg_print1') return prt(false);
    if (t.id === 'dwg_printAll') return prt(true);
    if (t.id === 'dwg_aerPng' || t.id === 'dwg_aerGrid') return aerialDownload(t.id === 'dwg_aerGrid');
    const a = t.closest('[data-dgo],[data-dgi],[data-dgr]');
    if (a) { e.preventDefault(); if (a.dataset.dgo) A.showOTab(a.dataset.dgo); else if (a.dataset.dgi) A.showITab(a.dataset.dgi); else gotoReport(a.dataset.dgr); return; }
    const tr = t.closest('[data-dsheet]'); if (tr) set('sheet', tr.dataset.dsheet);
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'dwg_aerial') { set('aerial', t.checked); return; }
    if (t.dataset && t.dataset.dsel) { if (t.checked) SEL.ids.add(t.dataset.dsel); else SEL.ids.delete(t.dataset.dsel); refreshSel(); return; }
    if (t.id === 'dwg_selAll') { if (lastBuild) lastBuild.sheets.forEach(s => (t.checked ? SEL.ids.add(s.id) : SEL.ids.delete(s.id))); refreshSel(); return; }
    if (t.id === 'dwg_rng') { SEL.rng = t.value; return; }
    if (t.id === 'dwg_paper') set('paper', t.value); else if (t.id === 'dwg_sheet') set('sheet', t.value);
    else if (t.id === 'dwg_z' && t.value !== 'c') { st().z = +t.value; A.saveUi(); if (viewer) viewer.set(+t.value); }
  }
  function css() {
    if (document.getElementById('dwg-css')) return; const s = document.createElement('style'); s.id = 'dwg-css';
    s.textContent = '.dwg-box{border:1px solid var(--line);background:#fff;} .dwg-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:4px 0 8px;font-size:9pt;} .dwg-bar select{width:auto;max-width:100%;} .dwg-chk{display:inline-flex;gap:4px;align-items:center;} .dwg-idx tr{cursor:pointer;} .dwg-idx tr.on{background:#eef4ff;} .dwg-idx td.ck,.dwg-idx th.ck{width:1.6em;text-align:center;} .dwg-ck{display:inline-block;padding:0 4px;cursor:pointer;} .dwg-ck input,.dwg-idx th.ck input{margin:0;cursor:pointer;} .dwg-bar input.dwg-rng{width:9em;}'
      + ' .dwg-wrap{container-type:inline-size;} .dwg-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:0 12px;align-items:start;} .dwg-split>.sec{min-width:0;}'
      + ' .dwg-ix .tscroll{max-height:calc(68vh + 40px);overflow:auto;} .dwg-ix .dwg-idx th{position:sticky;top:0;background:var(--color-surface,#fff);z-index:1;}'
      + ' .dwg-wo{display:none;} .dwg-split .dwg-idx{font-size:9pt;} .dwg-split .dwg-idx .dwg-wc{display:none;} .dwg-split .dwg-idx .dwg-wo{display:block;font-size:8pt;} .dwg-split .dwg-idx td.dwg-sc{white-space:nowrap;font-size:8pt;}'
      + ' @container (max-width:899.98px){ .dwg-split{grid-template-columns:minmax(0,1fr);} .dwg-split>.dwg-pv{order:-1;} .dwg-ix .tscroll{max-height:none;} .dwg-split .dwg-idx{font-size:inherit;} .dwg-split .dwg-idx .dwg-wc{display:table-cell;} .dwg-split .dwg-idx .dwg-wo{display:none;} .dwg-split .dwg-idx td.dwg-sc{white-space:normal;font-size:inherit;} }';   // CRDWIDX
    document.head.appendChild(s);
  }
  /* show(sheetId): open the tab at a sheet (the Summary tab's links) */
  function show(id) { if (id) { st().sheet = id; A.saveUi(); } dirty = true; A.showOTab('dwg'); }
  A.outTab({ id: 'dwg', label: 'Drawings', before: 'rpt', build: p => { el = p; css(); p.addEventListener('click', onClick); p.addEventListener('change', onChange);
    p.addEventListener('keydown', e => { if (e.target.id === 'dwg_rng' && e.key === 'Enter') { e.preventDefault(); tick(); } }); p.addEventListener('input', e => { if (e.target.id === 'dwg_rng') SEL.rng = e.target.value; }); }, show: () => { if (dirty) draw(); } });
  const mark = () => { dirty = true; if (A.ui.otab === 'dwg') draw(); };
  A.on('project', mark); A.on('change', o => { if (o.kind !== 'select' && o.kind !== 'select-lift') mark(); });
  /* the Report's §Site plan (aerial): the whole-site aerial plan (ui/drawset.js aerialPlan) as a figure, the imagery under it */
  const rctx = () => ({ evalPick: k => (window.CranePickPlace ? window.CranePickPlace.evalPick(k) : null), evalT: t => (window.CranePickTandemUI ? window.CranePickTandemUI.evalT(t) : null),
    evalRoute: r => (window.CranePickRouteUI ? window.CranePickRouteUI.evalRoute(r) : null) });
  window.CranePickReport && window.CranePickReport.add(P => {
    const DS = window.CranePickDrawSet; if (!DS || !AE() || !(P.setups || []).length) return [];
    const c = rctx(), w = DS.siteWindow(P, c); if (!w) return [];
    const D = SharedDxf.drawing({ prefix: 'C-' }); D.k = Math.max(1, Math.round((w.x1 - w.x0) * 12 / 6.5)); D.h = DS.TXT * D.k;
    const C = { P, ae: { P, w, ctx: c, title: 'SITE PLAN - AERIAL' } }; DS.aerialPlan(D, C);
    const a = AE().request(w, P.site.zone, D.k);
    if (a.status === 'loading') AE().onDone(a, () => { if (window.CranePickReportUI) window.CranePickReportUI.redraw(); });
    const b = SharedDxf.bbox(D.E, 0, D.E.length), pad = 0.02 * Math.max(b[2] - b[0], b[3] - b[1]);
    const svg = AE().inject(SharedDxf.toSVG(D, { bg: '#fff', title: 'Site plan - aerial', width: 680 }), { aerial: C.aerial }, a, { x0: b[0] - pad, y1: b[3] + pad });
    const stx = a.status === 'loading' ? 'The imagery is loading (the figure is redrawn when it arrives).' : a.status === 'fail' ? `Aerial not available — the figure is shown without the background (${a.why}).` : `Imagery tiles at zoom ${a.z} (${a.nOk} of ${a.n}); placement residual ${a.resid.toFixed(3)} ft.`;
    return [{ id: 'aerial', key: 'aerial', title: 'Site plan (aerial)', subs: [{ id: 'aes', key: 'aerial-site', title: 'Site plan on the aerial background', items: [
      { type: 'figure', svg, caption: `Site plan on the aerial background (grid north up, to scale): site items, power-line D_min buffers, crane symbols, booms, swing paths, girder poses, routes. ${AE().ATTR}. Imagery date varies; not survey.` },
      { type: 'note', text: `${AE().NOTE} ${stx} The crane symbols are schematic (assumed dimensions on the crane cards, [[cranes]]); the checks use the engines' footprints, radii and heights (${[(P.picks || []).length ? '[[lifts]]' : '', (P.tandems || []).length ? '[[tandem]]' : ''].filter(Boolean).join(', ') || 'Lifts tab'}). Drawings: "SITE PLAN - AERIAL" sheets; the DXF has no images (R12): the PNG and its world file are separate downloads.` }] }] }];
  });
  /* the Plan tab's "Print plan view": the map's current view as one 11 × 17 sheet (ui/drawset.js buildView) on the aerial background */
  function printView() {
    const MP = window.CranePickMap, m = MP && MP.map, DS = window.CranePickDrawSet; if (!m || !DS || !AE()) return null;
    const bb = m.getBounds(), cs = [bb.getNorthWest(), bb.getNorthEast(), bb.getSouthWest(), bb.getSouthEast()].map(ll => MP.toFt(ll));
    const w = { x0: Math.min(...cs.map(p => p.x)), x1: Math.max(...cs.map(p => p.x)), y0: Math.min(...cs.map(p => p.y)), y1: Math.max(...cs.map(p => p.y)) };
    const V = DS.buildView(A.P, rctx(), w, { paper: 'B', title: 'PLAN VIEW (MAP)' }), s = V.sheets[0], a = aerialOf(s);
    const go = () => { const r = SharedDxf.printSheets([{ svg: withAerial(SharedDxf.sheetSVG(V.D, s), s), title: s.title }], { paper: DS.PAPER.B }); api.lastPrint = r; api.lastView = { w, k: s.k, a }; return r; };
    if (!a || a.status !== 'loading') return go();
    A.notice('Loading the aerial imagery for the print…', 'info');
    api.printing = Promise.race([a.promise, new Promise(ok => setTimeout(ok, 25000))]).then(go); return null;
  }
  A.on('ready', () => { const MP = window.CranePickMap, L = window.L; if (!MP || !MP.map || !L) return;
    const Ctl = L.Control.extend({ onAdd: () => { const d = L.DomUtil.create('div', 'leaflet-bar crPrintView'); d.innerHTML = '<a href="#" role="button" id="crPrintView" title="Print plan view: the map\'s current view on one 11 × 17 sheet, aerial background, every overlay, north arrow, scale bar" aria-label="Print plan view">⎙</a>';
      L.DomEvent.disableClickPropagation(d); d.firstChild.addEventListener('click', e => { e.preventDefault(); printView(); }); return d; } });
    new Ctl({ position: 'topleft' }).addTo(MP.map); });
  const api = { redraw: mark, show, build, print: prt, sel: SEL, parseRange, printView, download, aerialDownload, lastView: null, lastPrint: null, lastDxf: null, lastAerial: null, printing: null, get viewer() { return viewer; }, get last() { return lastBuild; } };
  window.CranePickDrawingsUI = api;
})();
