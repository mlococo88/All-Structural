/* apps/ps-bridge/ui/drawings.js — the "Drawings" output tab, part 1 (window.PSBDrawingsUI): the typical section of each span and the
   framing plan (ui/sheets.js, PSBSheets.build: each sheet with its border and title block) as SVG previews and one DXF file (R12,
   shared/dxf.js), with Print sheet / Print all sheets. Classic script. Display and export only. Created 2026-11-14 (PS Bridge catch-up
   to the Steel Bridge app, item 10, part 1). The Steel Bridge app's Drawings tab (apps/steel-bridge/ui/drawings.js) is the reference:
   the same bar (Paper, Sheet, Preview, Download DXF, Print sheet, Print all sheets), the preview drawn from the same entity list as the
   file (SharedDxf.toSVG: the preview is the file), the sheet index with the tab where each sheet's content is worked. No results are
   needed (part 1 is geometry only), so there is no "Calculate results".

   Part 2 (2026-11-14, item B): each girder type's elevation and strand pattern sheets and the strand and girder schedule (ui/sheets.js),
   from the engine results of the page's cache (ctx.res).
   Part 3 (2026-11-15, batch H1): the cover and sheet index, the general notes and the design summary (ctx.all(): every girder type on
   every line, the page's allResults).
   render(host, ctx), ctx = { P, ui, saveUi, goto(output tab), goin(input tab), res(k, g), all(), changed() }; the choices are kept in
   ui.dwg { paper, sheet, z } (psb2.ui, per browser; nothing in the project).
   PSFIL (2026-12-03): "Section fills" (Off / Color / Hatch / Color + hatch; ui/fills.js) is a project setting, P.drawings.fill (engine/model.js
   header), written only when not the default (Color: the field is removed) and saved through ctx.changed() (an Undo step, as an input).
   SBSEL (2026-12-10; the Steel Bridge app's SBSEL of 2026-12-08, apps/steel-bridge/ui/drawings.js, the engineer's "carry drawing upgrades
   across"): a box per sheet in the sheet index (header box, All / None, a range entry "5-10, 12"), "Print selected (n)" (the ticked sheets
   in sheet order, the same 11 x 17 pages and scales as Print all sheets) and "Download DXF of selected (n)" (subsetDXF: the ticked sheets'
   entity ranges in a new drawing with the same layers, linetypes and dimension styles; the full file unchanged). The selection is kept by
   sheet id for the session (S.sel, in memory; nothing saved). Display and export only.
   CADPS (2026-12-22): a sheet can hold several drawings (s.ids, ui/sheets.js: girder types drawn alike; paper D's small sheets of one kind):
   its index links are those of every drawing on it, a saved sheet choice (ui.dwg.sheet) that is now part of a combined sheet shows that
   sheet, and the ticked sheets are kept by drawing. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ZOOM = [[1, 'Fit'], [2, '200 %'], [4, '400 %'], [8, '800 %']];
  const FILLS = [['off', 'Off'], ['color', 'Color'], ['hatch', 'Hatch'], ['both', 'Color + hatch']];   // PSFIL: the Section fills choices
  const S = { viewer: null, views: {}, sel: new Set(), rng: '' };   // KEEPV (2026-12-08): views = the kept zoom and centre per paper and sheet id (session, in memory); SBSEL: sel = the ticked sheet ids, rng = the range typed
  /* SBSEL: parseRange("5-10, 12") -> { nums (sorted sheet numbers), bad (the parts not read) }; runsOf([2, 5, 6, 7]) -> "2, 5-7"
     (the Steel Bridge app's) */
  function parseRange(t) {
    const nums = new Set(), bad = [];
    String(t || '').replace(/[\u2013\u2014]/g, '-').split(/[,;\s]+/).filter(Boolean).forEach(q => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(q); if (!m) { bad.push(q); return; }
      const a = +m[1], b = m[2] == null ? a : +m[2]; if (Math.abs(b - a) > 999) { bad.push(q); return; }
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) nums.add(i); });
    return { nums: [...nums].sort((x, y) => x - y), bad };
  }
  const runsOf = ns => { const out = []; for (let i = 0; i < ns.length; i++) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; out.push(j > i ? `${ns[i]}-${ns[j]}` : `${ns[i]}`); i = j; } return out.join(', '); };
  /* subsetDXF(D, list): a DXF of the sheets in list only: their entity ranges (i0..i1) of the built drawing D in a new drawing with D's
     layers, linetypes and dimension styles (shared/dxf.js write: the header extents, the linetypes and dimension styles used and the
     dimension blocks follow the entities given); each sheet keeps its place in model space; D is not changed. Export only. */
  function subsetDXF(D, list) {
    const D2 = window.SharedDxf.drawing(); D2.E = [].concat(...list.map(s => D.E.slice(s.i0, s.i1))); D2.L = D.L; D2.lt = D.lt; D2.ds = D.ds;
    return D2.toDXF({ ltscale: 1 });
  }
  /* where each sheet's content is entered and worked (CLAUDE.md §6: link to the derivation): [kind, tab, text] */
  const SRC = { sec: [['out', 'lds', 'Loads & LLDF tab (cross-section, d_e)'], ['in', 'xsec', 'Cross-section input tab']], plan: [['in', 'layout', 'Bridge layout input tab (framing plan)']],
    // part 2 (item B): the girder sheets and the schedule
    elev: [['in', 'gird@str', 'Girders & strands input tab'], ['out', 'camb', 'Camber & deflection tab'], ['out', 'end', 'End zone & hold-down tab']],
    strd: [['in', 'gird@card-strandPat', 'Girders & strands input tab (strand pattern)'], ['out', 'loss', 'Losses tab'], ['out', 'str', 'Stresses tab']],
    sched: [['in', 'gird@card-types', 'Girders & strands input tab'], ['in', 'mat', 'Materials input tab'], ['out', 'camb', 'Camber & deflection tab']],
    // part 3 (batch H1): the cover and sheet index, the general notes, the design summary
    cover: [['in', 'proj', 'Project input tab'], ['in', 'layout', 'Bridge layout input tab']],
    notes: [['in', 'proj', 'Project input tab'], ['in', 'mat', 'Materials input tab'], ['in', 'loads', 'Loads input tab'], ['in', 'own', 'Owner rules input tab']],
    summ: [['out', 'sum', 'Summary tab (governing check of each group, per girder type)']],
    // batch H2: the analysis diagrams of each girder type, the bearing reactions of every line
    diag: [['out', 'an', 'Analysis tab (force effects, envelopes)'], ['in', 'loads', 'Loads input tab (demands)']],
    reac: [['out', 'an', 'Analysis tab (reactions of the type and line shown)'], ['in', 'proj', 'Project input tab (Send reactions to Substructure Loading)']],
    // batch H3: camber and haunch, end zone reinforcement, diaphragms, deck
    camb: [['out', 'camb', 'Camber & deflection tab (haunch table)'], ['in', 'mat', 'Materials input tab (camber multipliers)']],
    endz: [['out', 'end', 'End zone & hold-down tab'], ['in', 'gird@card-split', 'Girders & strands input tab (splitting and confinement steel)']],
    diaph: [['in', 'dd', 'Diaphragms / deck input tab'], ['in', 'layout', 'Bridge layout input tab (framing plan)']], diapht: [['in', 'dd', 'Diaphragms / deck input tab'], ['out', 'lds', 'Loads & LLDF tab (DC1 point loads)']],
    deck: [['out', 'deck', 'Deck tab'], ['in', 'dd', 'Diaphragms / deck input tab (deck design)']] };
  // CADPS (2026-12-22): paper B's table sheets; a sheet that holds several (s.ids: girder types drawn alike, small sheets of one kind) links to each kind's tabs
  SRC.cambt = SRC.camb; SRC.endzt = SRC.endz; SRC.deckt = SRC.deck;
  // the selection (SBSEL) by drawing: a combined sheet is ticked with every drawing on it (s.ids), so a tick follows its drawings to the sheets of the other paper
  const ticked = s => (s.ids || [s.id]).some(id => S.sel.has(id)), tickSheet = (s, on) => (s.ids || [s.id]).forEach(id => (on ? S.sel.add(id) : S.sel.delete(id)));
  const srcOf = s => { const out = []; (s.ids || [s.id]).forEach(id => (SRC[id.replace(/\d+$/, '')] || []).forEach(w => { if (!out.includes(w)) out.push(w); })); return out; };

  function css() {
    if (document.getElementById('dwg-css')) return;
    const st = document.createElement('style'); st.id = 'dwg-css';
    st.textContent = `.dwg-box{border:1px solid var(--line);background:#fff;} .dwg-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:4px 0 8px;font-family:var(--font-ui);font-size:9pt;}
      .dwg-bar select{width:auto;} .dwg-idx td,.dwg-idx th{padding:2px 6px;} .dwg-idx tr.on{background:#eef4ff;} .dwg-idx tr{cursor:pointer;}
      .dwg-idx td.ck,.dwg-idx th.ck{width:1.6em;text-align:center;} .dwg-ck{display:inline-block;padding:0 4px;cursor:pointer;} .dwg-ck input,.dwg-idx th.ck input{margin:0;cursor:pointer;}
      .dwg-bar input.dwg-rng{width:9em;}
      .dwg-wrap{container-type:inline-size;} .dwg-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:0 12px;align-items:start;}
      .dwg-split>.sec{min-width:0;margin-top:0;} .dwg-ix .tscroll{max-height:calc(72vh - 40px);overflow:auto;} .dwg-ix .dwg-idx th{position:sticky;top:0;background:var(--bg,#fff);z-index:1;}
      .dwg-wo{display:none;} .dwg-split .dwg-idx{font-size:9pt;} .dwg-split .dwg-idx .dwg-wc{display:none;} .dwg-split .dwg-idx .dwg-wo{display:block;font-size:8pt;}
      .dwg-split .dwg-idx td.dwg-sc{white-space:nowrap;font-size:8pt;}
      @container (max-width:899.98px){ .dwg-split{grid-template-columns:minmax(0,1fr);} .dwg-split>.dwg-pv{order:-1;} .dwg-ix .tscroll{max-height:none;}
        .dwg-split .dwg-idx{font-size:inherit;} .dwg-split .dwg-idx .dwg-wc{display:table-cell;} .dwg-split .dwg-idx .dwg-wo{display:none;} .dwg-split .dwg-idx td.dwg-sc{white-space:normal;font-size:inherit;} }`;   /* SBSEL; DWIDX */
    document.head.appendChild(st);
  }
  /* restoreView(VW, sv) (KEEPV, 2026-12-08, the Steel Bridge app's, apps/steel-bridge/ui/drawings.js, fixlog/steel-bridge.md KEEPV):
     the viewer VW (SharedDxf.viewer, fitted) at the kept view sv = { L, c }: the same zoom level, then the same centre in drawing units,
     clamped to the sheet (its extents may have changed). The viewer has no pan call, so the centre is moved by two zooms about two points
     that cancel in scale: zoom f about client A, then 1/f about client B shifts the view by (f − 1)(A − B) k / f, k the drawing units per
     pixel before the first zoom (shared/dxf.js zoom). Display only. */
  function restoreView(VW, sv) {
    const vb = () => VW.el.getAttribute('viewBox').split(/[\s,]+/).map(Number), f0 = vb(), L = Math.max(0.5, Math.min(64, +sv.L || 1));
    VW.set(L);
    const v = vb(), r = VW.el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0) || !sv.c) return;
    const k = Math.max(v[2] / r.width, v[3] / r.height), cl = (q, a, w) => Math.max(a, Math.min(a + w, q));
    const d = [cl(sv.c[0], f0[0], f0[2]) - (v[0] + v[2] / 2), cl(sv.c[1], f0[1], f0[3]) - (v[1] + v[3] / 2)];
    if (Math.hypot(d[0] / k, d[1] / k) < 0.01) return;
    const f = L >= 1 ? 0.5 : 2, m = f === 0.5 ? -1 : 2, Bx = r.left + r.width / 2, By = r.top + r.height / 2;   // A − B = m T / k
    VW.zoom(f, Bx + m * d[0] / k, By + m * d[1] / k); VW.zoom(1 / f, Bx, By);
  }
  function render(host, ctx) {
    css(); const P = ctx.P, ui = ctx.ui; ui.dwg = ui.dwg || {};
    const fillM = window.PSBFills ? window.PSBFills.modeOf(P) : 'off';   // PSFIL
    const paper = ui.dwg.paper === 'B' ? 'B' : 'D', z = ZOOM.some(q => q[0] === ui.dwg.z) ? ui.dwg.z : 1, SH = window.PSBSheets;
    let B; try { B = SH.build(P, { paper, res: ctx.res, all: ctx.all }); } catch (e) { host.innerHTML = `<div class="alert err" role="alert">The drawings could not be drawn: ${esc(e.message)}</div>`; return; }
    if (B.errors.length) { host.innerHTML = `<section class="sec"><div class="secHead">Drawings</div><div class="secBody"><div class="alert err">${B.errors.map(esc).join('<br>')}</div><p class="note">The drawings need the girder types on the girder lines (Girders &amp; strands tab), the cross-section and the bridge layout.</p></div></section>`; return; }
    const sh = B.sheets, cur = sh.find(s => s.id === ui.dwg.sheet) || sh.find(s => (s.ids || []).includes(ui.dwg.sheet)) || sh[0];
    const link = (w) => `<a class="wk" href="#" data-dg${w[0] === 'out' ? 'o' : 'i'}="${esc(w[1])}">${esc(w[2])}</a>`;
    let h = `<section class="sec"><div class="secHead">Drawings (DXF R12): ${sh.length} sheet${sh.length > 1 ? 's' : ''}</div><div class="secBody">
      <div class="dwg-bar"><label for="dwg_paper">Paper</label><select id="dwg_paper"><option value="D"${paper === 'D' ? ' selected' : ''}>D, 34 × 22 in</option><option value="B"${paper === 'B' ? ' selected' : ''}>B, 17 × 11 in</option></select>
        <label for="dwg_sheet">Sheet</label><select id="dwg_sheet">${sh.map(s => `<option value="${esc(s.id)}"${s === cur ? ' selected' : ''}>${s.n}. ${esc(s.title)}</option>`).join('')}</select>
        <label for="dwg_fill" title="Fills the cut sections (typical section, strand pattern, deck sheet) on screen, in print and in the DXF; saved with the project">Section fills</label><select id="dwg_fill">${FILLS.map(([k, l]) => `<option value="${k}"${k === fillM ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <label for="dwg_z">Preview</label><select id="dwg_z">${ZOOM.map(([k, l]) => `<option value="${k}"${k === z ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="primary" id="dwg_dxf">Download DXF (${sh.length} sheet${sh.length > 1 ? 's' : ''})</button>
        <button type="button" id="dwg_print1" title="Print the sheet shown on one 11 x 17 in landscape page${paper === 'B' ? ' at its plot scale' : ', half size'}">Print sheet</button>
        <button type="button" id="dwg_printAll" title="Print every sheet, one 11 x 17 in landscape page each${paper === 'B' ? ', at its plot scale' : ', half size'}">Print all sheets (${sh.length})</button>
        <button type="button" class="dwg-psel" id="dwg_printSel" title="Print the sheets ticked in the sheet index, in sheet order, one 11 x 17 in landscape page each${paper === 'B' ? ', at its plot scale' : ', half size'}">Print selected (<span class="dwg-nsel">0</span>)</button>
        <button type="button" class="dwg-xsel" id="dwg_dxfSel" title="A DXF file of the sheets ticked in the sheet index only, each at its place in model space as in the full file">Download DXF of selected (<span class="dwg-nsel">0</span>)</button></div>
      <p class="note">${esc(window.SharedDxf.PRINT_NOTE)}${paper === 'B' ? '' : ' Paper D (34 × 22 in): the sheets print <b>half size</b> on 11 × 17, each at half its stated scale; the printed scale cell says "(HALF SIZE)" and the note under the title block gives the printed scale. Choose paper B above for 11 × 17 sheets at full scale.'}</p>
      <p class="note">Section fills (the project's setting; display and export only): ${fillM === 'off' ? 'off: outlines only.' : `${fillM === 'hatch' ? 'every cut part stippled (concrete pattern)' : 'deck and haunch grey, barriers, curbs and sidewalks tan, the precast girder sage green' + (fillM === 'both' ? ', at 30 % under the concrete stipple' : ', 50 % transparent')}, the girder voids left open, on the typical section, the strand pattern and the deck sheet. In the DXF on the layers *-FILL (opaque SOLIDs) and *-HATCH: freeze them or set their transparency in CAD.`}</p>
      <p class="note">Drafting style (MassDOT Bridge Manual Part II Dwg 1.1.1 to 1.1.3, on the 34 × 22 sheet): the title block in the lower right corner (designed by, checked by, date; project, sheet title, scale; SHEET n OF N SHEETS); view titles underlined; the preview and the prints in black, each line as heavy as its layer's pen (borders 0.03 in, girders 0.02 in, deck and diaphragms 0.014 in, strands and bars 0.01 in, text 0.007 in, dimensions and centerlines 0.005 in), CL drawn as ℄; the section fills keep their colours; the DXF keeps the layer colours (plot it with a monochrome pen table by colour) and its text style uses the RomanS font.</p>
      <p class="note">Text is at least 0.125 in high on the plotted sheet (MassDOT CAD standard minimum), the title block included. The sections of the strand pattern sheet are numbered in sheet order (MassDOT Bridge Manual Part I 4.2.1.1): the circle on the girder elevation gives the section number over the sheet it is drawn on, with a triangle in the direction of sight; the circle beside the section's title gives the number over the sheet it is cut on. Girder types whose drawings are the same share one sheet (its title and note name every type; the camber of each is listed).${paper === 'D' ? ' Small sheets of one kind (typical sections, elevations, camber, end zones, diagrams, tables) share a sheet where they fit together at the scale each would have alone.' : ' On paper B the tables of the camber, end zone and deck sheets are on sheets of their own, and a table wider than the sheet is continued in groups of its columns.'}</p>
      <p class="note">One DXF file (AutoCAD R12, model space, full size in inches): each sheet drawn at its plot scale inside its border and title block (paper ${paper === 'D' ? 'D, 34 × 22' : 'B, 17 × 11'} in), side by side, as the Steel Bridge app's drawing set; plot each sheet at its scale. Layers S-GRDR, S-GRDR-VOID, S-DECK, S-APPR, S-SUPP, S-DIAP, S-CNTR, S-FACE, S-STRD, S-STRD-DEBOND, S-STRD-DRAPE, S-DIAG-AXIS, S-DIAG-DC, S-DIAG-DW, S-DIAG-LL, S-DIAG-STR, S-CAMB-ERECT, S-CAMB-DECK, S-CAMB-SEAT, S-HAUNCH, S-ZONE, S-REBAR, S-TBL, S-DIMS, S-TEXT, S-TBLK, S-BRDR; dimensions are DIMENSION entities. The previews are drawn from the same entities as the file. Every position is the app's own figure geometry: the cross-section of the Loads &amp; LLDF tab, the framing plan of the Bridge layout tab, and for each girder type its engine result (the strand pattern of the Girders &amp; strands tab, the draped profile and hold-down points, the camber of the Camber &amp; deflection tab) on its first line. The cover lists every sheet; the general notes name the specifications and the materials and loads entered; the design summary is the Summary tab's governing check of each group per girder type; the analysis diagrams are each type's Analysis tab envelopes on its first line; the bearing reactions are every line's, as the Project tab sends them to Bridge Substructure Loading; the camber and haunch, end zone and deck sheets are the Camber &amp; deflection, End zone &amp; hold-down and Deck tabs' values; the diaphragm sheets the entered diaphragms as the framing plan places them.</p></div></section>`;
    /* DWIDX (2026-12-10; the Steel Bridge app's, engineer: "move the sheet index to the left in a 1/3 screen width panel"): the sheet index and
       the preview side by side, the index left (a third of the panel's width, its list scrolling in the preview's height), the preview right;
       stacked as before (preview first) where the panel is narrower than 900 px (CSS .dwg-split) */
    let hp = `<section class="sec dwg-pv"><div class="secHead">${esc(cur.n + '. ' + cur.title)} <span style="font-weight:400;text-transform:none">· scale ${esc(SH.SCALE_NAME[cur.k] || '1:' + cur.k)}${cur.over ? ' · does not fit the sheet even at the largest scale' : ''}</span></div><div class="secBody">
      <div class="dwg-box" data-dwg="${esc(cur.id)}"></div><p class="note">Wheel: zoom about the cursor · drag: pan · pinch and two-finger drag on a touch screen · double-click or double-tap: fit.</p></div></section>`;
    let hi = `<section class="sec dwg-ix"><div class="secHead">Sheet index</div><div class="secBody">
      <div class="dwg-bar"><span><b class="dwg-nsel">0</b> of ${sh.length} sheets selected</span><a href="#" id="dwg_selAllL">All</a><a href="#" id="dwg_selNone">None</a>
        <label for="dwg_rng">Sheets</label><input type="text" class="dwg-rng" id="dwg_rng" placeholder="e.g. 5-10, 12" value="${esc(S.rng)}" title="Sheet numbers or ranges, separated by commas; Enter or Tick ticks them (added to the sheets already ticked)"><button type="button" id="dwg_rngGo">Tick</button>
        <button type="button" class="dwg-psel">Print selected (<span class="dwg-nsel">0</span>)</button><button type="button" class="dwg-xsel">Download DXF of selected (<span class="dwg-nsel">0</span>)</button><span class="nt" id="dwg_rngMsg"></span></div>
      <div class="tscroll"><table class="tbl dwg-idx"><thead><tr><th class="ck"><input type="checkbox" id="dwg_selAll" title="Tick all sheets / none" aria-label="Select all sheets"></th><th>No.</th><th class="lft">Title</th><th>Scale</th><th class="lft dwg-wc">Entered and worked on</th></tr></thead><tbody>
      ${sh.map(s => `<tr data-dsheet="${esc(s.id)}"${s === cur ? ' class="on"' : ''}><td class="ck"><label class="dwg-ck" title="Select this sheet for Print selected / Download DXF of selected"><input type="checkbox" data-dsel="${esc(s.id)}"${ticked(s) ? ' checked' : ''} aria-label="Select sheet ${s.n}"></label></td><td>${s.n}</td><td class="lft">${esc(s.title)}${srcOf(s).length ? `<div class="dwg-wo">${srcOf(s).map(link).join(' · ')}</div>` : ''}</td><td class="dwg-sc">${esc(SH.SCALE_NAME[s.k] || '1:' + s.k)}</td><td class="lft dwg-wc">${srcOf(s).map(link).join(' · ') || '—'}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">Tick sheets (the boxes, All / None, or sheet numbers such as 5-10, 12) to print or download only those: Print selected prints them in sheet order on the same 11 × 17 in pages as Print all sheets; Download DXF of selected writes a file of those sheets only, each at the same place in model space and with the same layers, linetypes and dimension styles as the full file (Download DXF is unchanged). The ticks are kept while the page is open (not saved with the project).</p>
      ${B.miss.length ? `<p class="note"><b>Not in this set:</b> ${B.miss.map(([w, r]) => `${esc(w.toLowerCase())} (${esc(r.toLowerCase())})`).join('; ')}.</p>` : ''}</div></section>`;
    h += `<div class="dwg-wrap"><div class="dwg-split">${hi}${hp}</div></div>`;
    host.innerHTML = h;
    const zs = host.querySelector('#dwg_z'), sync = L => { const m = ZOOM.find(q => Math.abs(q[0] - L) < 0.005); let c = zs.querySelector('option[data-custom]');
      if (m) { zs.value = String(m[0]); if (c) c.hidden = true; return; }
      if (!c) { c = document.createElement('option'); c.dataset.custom = '1'; c.value = 'c'; zs.appendChild(c); } c.hidden = false; c.textContent = `${Math.round(L * 100)} %`; zs.value = 'c'; };
    /* KEEPV (2026-12-08): the view (zoom level and centre) the user left each sheet at, kept per paper and sheet id (S.views), and put back
       when the tab is redrawn (an input change); display only */
    const vk = paper + '|' + cur.id, sv = S.views[vk];
    const VW = window.SharedDxf.viewer(host.querySelector('.dwg-box'), window.SharedDxf.toSVG(B.D, { i0: cur.i0, i1: cur.i1, bg: '#fff', title: cur.title, pen: SH.pen(cur) }), { height: '72vh', level: sv ? 1 : z, nav: { list: sh, cur, go: id => set('sheet', id) },   /* SHNAV: previous / next sheet arrows */
      onchange: L => { sync(L); const v = VW.el.getAttribute('viewBox').split(/[\s,]+/).map(Number); S.views[vk] = { L, c: [v[0] + v[2] / 2, v[1] + v[3] / 2] }; } });
    S.viewer = VW;
    if (sv) requestAnimationFrame(() => { if (VW.el.isConnected) restoreView(VW, sv); });
    const set = (k, v) => { ui.dwg[k] = v; ctx.saveUi && ctx.saveUi(); render(host, ctx); };
    host.querySelector('#dwg_paper').addEventListener('change', e => set('paper', e.target.value));
    host.querySelector('#dwg_fill').addEventListener('change', e => { const v = e.target.value;   // PSFIL: the project setting (absent = Color)
      if (v === 'color') { if (P.drawings) { delete P.drawings.fill; if (!Object.keys(P.drawings).length) delete P.drawings; } } else P.drawings = Object.assign({}, P.drawings, { fill: v });
      if (ctx.changed) ctx.changed(); else render(host, ctx); });
    host.querySelector('#dwg_sheet').addEventListener('change', e => set('sheet', e.target.value));
    zs.addEventListener('change', e => { if (e.target.value === 'c') return; ui.dwg.z = +e.target.value; ctx.saveUi && ctx.saveUi(); S.viewer.set(+e.target.value); });
    host.querySelectorAll('[data-dsheet]').forEach(tr => tr.addEventListener('click', e => { if (e.target.closest('a, label, input')) return; set('sheet', tr.dataset.dsheet); }));
    /* SBSEL: the sheets ticked (S.sel: sheet ids, kept for the session across redraws; ids not in the current set are kept but not counted,
       printed or written), updated in place (no redraw: the preview's view stays) */
    const selList = () => sh.filter(ticked), byId = new Map(sh.map(q => [q.id, q]));
    const refreshSel = () => { const n = selList().length, all = host.querySelector('#dwg_selAll');
      host.querySelectorAll('.dwg-nsel').forEach(el => { el.textContent = n; });
      host.querySelectorAll('.dwg-psel, .dwg-xsel').forEach(b => { b.disabled = !n; });
      host.querySelectorAll('[data-dsel]').forEach(cb => { cb.checked = ticked(byId.get(cb.dataset.dsel)); });
      if (all) { all.checked = n === sh.length; all.indeterminate = n > 0 && n < sh.length; } };
    const selAll = on => { sh.forEach(s => tickSheet(s, on)); refreshSel(); };
    host.querySelectorAll('[data-dsel]').forEach(cb => cb.addEventListener('change', () => { tickSheet(byId.get(cb.dataset.dsel), cb.checked); refreshSel(); }));
    host.querySelector('#dwg_selAll').addEventListener('change', e => selAll(e.target.checked));
    host.querySelector('#dwg_selAllL').addEventListener('click', e => { e.preventDefault(); selAll(true); });
    host.querySelector('#dwg_selNone').addEventListener('click', e => { e.preventDefault(); S.sel.clear(); refreshSel(); });
    const rng = host.querySelector('#dwg_rng'), rmsg = host.querySelector('#dwg_rngMsg');
    const tick = () => { S.rng = rng.value; const r = parseRange(rng.value), byN = new Map(sh.map(q => [q.n, q])), none = r.nums.filter(k => !byN.has(k));
      r.nums.forEach(k => byN.has(k) && tickSheet(byN.get(k), true)); refreshSel();
      rmsg.textContent = [r.bad.length ? `not read: ${r.bad.join(' ')}` : '', none.length ? `no sheet ${runsOf(none)} (sheets 1 to ${sh.length})` : ''].filter(Boolean).join('; '); };
    rng.addEventListener('input', () => { S.rng = rng.value; });
    rng.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); tick(); } });
    host.querySelector('#dwg_rngGo').addEventListener('click', tick);
    refreshSel();
    host.querySelectorAll('[data-dgo]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); ctx.goto && ctx.goto(a.dataset.dgo); }));
    host.querySelectorAll('[data-dgi]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); ctx.goin && ctx.goin(a.dataset.dgi); }));
    const dxf = list => {   // list: the ticked sheets (SBSEL), else the full set as before
      const txt = list ? subsetDXF(B.D, list) : B.D.toDXF({ ltscale: 1 }), chk = window.SharedDxf.validate(txt);
      if (!chk.ok) { alert(`The DXF file failed its structure check:\n${chk.errors.slice(0, 8).join('\n')}`); return; }
      window.SharedDxf.download(txt, `${((P.project && P.project.name) || 'ps-bridge').replace(/[^\w.-]+/g, '_')}_drawings${list ? '_sheets_' + runsOf(list.map(q => q.n)).replace(/, /g, '_') : ''}.dxf`);
    };
    host.querySelector('#dwg_dxf').addEventListener('click', () => dxf(null));
    host.querySelectorAll('.dwg-xsel').forEach(b => b.addEventListener('click', () => { const l = selList(); if (l.length) dxf(l); }));
    /* Print sheet / Print all sheets on 11 x 17 landscape pages (SharedDxf.printSheets; the steel app's SBPS-3): paper B at the plot scale;
       paper D half size, built for the print with opt.half */
    const prt = all => {   // all: true every sheet, false the sheet shown, 'sel' the ticked sheets in sheet order (SBSEL)
      let PB = B; if (paper === 'D') { try { PB = SH.build(P, { paper: 'D', half: true, res: ctx.res, all: ctx.all }); } catch (e) { alert(`The sheets could not be drawn: ${e.message}`); return; } }
      const list = all === 'sel' ? PB.sheets.filter(ticked) : all ? PB.sheets : PB.sheets.filter(s => s.id === cur.id);
      if (all === 'sel' && !list.length) return;
      window.SharedDxf.printSheets((list.length ? list : PB.sheets.slice(0, 1)).map(s => ({ svg: window.SharedDxf.sheetSVG(PB.D, s, { pen: SH.pen(s) }), title: s.title })), { paper: SH.PAPER.B });
    };
    host.querySelector('#dwg_print1').addEventListener('click', () => prt(false));
    host.querySelector('#dwg_printAll').addEventListener('click', () => prt(true));
    host.querySelectorAll('.dwg-psel').forEach(b => b.addEventListener('click', () => prt('sel')));
  }
  window.PSBDrawingsUI = { render, viewer: () => S.viewer, subsetDXF, parseRange, runsOf };
})();
