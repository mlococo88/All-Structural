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
   header), written only when not the default (Color: the field is removed) and saved through ctx.changed() (an Undo step, as an input). */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ZOOM = [[1, 'Fit'], [2, '200 %'], [4, '400 %'], [8, '800 %']];
  const FILLS = [['off', 'Off'], ['color', 'Color'], ['hatch', 'Hatch'], ['both', 'Color + hatch']];   // PSFIL: the Section fills choices
  const S = { viewer: null, views: {} };   // KEEPV (2026-12-08): views = the kept zoom and centre per paper and sheet id (session, in memory)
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
  const srcOf = id => SRC[id.replace(/\d+$/, '')] || [];

  function css() {
    if (document.getElementById('dwg-css')) return;
    const st = document.createElement('style'); st.id = 'dwg-css';
    st.textContent = `.dwg-box{border:1px solid var(--line);background:#fff;} .dwg-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:4px 0 8px;font-family:var(--font-ui);font-size:9pt;}
      .dwg-bar select{width:auto;} .dwg-idx td,.dwg-idx th{padding:2px 6px;} .dwg-idx tr.on{background:#eef4ff;} .dwg-idx tr{cursor:pointer;}`;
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
    const sh = B.sheets, cur = sh.find(s => s.id === ui.dwg.sheet) || sh[0];
    const link = (w) => `<a class="wk" href="#" data-dg${w[0] === 'out' ? 'o' : 'i'}="${esc(w[1])}">${esc(w[2])}</a>`;
    let h = `<section class="sec"><div class="secHead">Drawings (DXF R12): ${sh.length} sheet${sh.length > 1 ? 's' : ''}</div><div class="secBody">
      <div class="dwg-bar"><label for="dwg_paper">Paper</label><select id="dwg_paper"><option value="D"${paper === 'D' ? ' selected' : ''}>D, 34 × 22 in</option><option value="B"${paper === 'B' ? ' selected' : ''}>B, 17 × 11 in</option></select>
        <label for="dwg_sheet">Sheet</label><select id="dwg_sheet">${sh.map(s => `<option value="${esc(s.id)}"${s === cur ? ' selected' : ''}>${s.n}. ${esc(s.title)}</option>`).join('')}</select>
        <label for="dwg_fill" title="Fills the cut sections (typical section, strand pattern, deck sheet) on screen, in print and in the DXF; saved with the project">Section fills</label><select id="dwg_fill">${FILLS.map(([k, l]) => `<option value="${k}"${k === fillM ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <label for="dwg_z">Preview</label><select id="dwg_z">${ZOOM.map(([k, l]) => `<option value="${k}"${k === z ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="primary" id="dwg_dxf">Download DXF (${sh.length} sheet${sh.length > 1 ? 's' : ''})</button>
        <button type="button" id="dwg_print1" title="Print the sheet shown on one 11 x 17 in landscape page${paper === 'B' ? ' at its plot scale' : ', half size'}">Print sheet</button>
        <button type="button" id="dwg_printAll" title="Print every sheet, one 11 x 17 in landscape page each${paper === 'B' ? ', at its plot scale' : ', half size'}">Print all sheets (${sh.length})</button></div>
      <p class="note">${esc(window.SharedDxf.PRINT_NOTE)}${paper === 'B' ? '' : ' Paper D (34 × 22 in): the sheets print <b>half size</b> on 11 × 17, each at half its stated scale; the printed scale cell says "(HALF SIZE)" and the note under the title block gives the printed scale. Choose paper B above for 11 × 17 sheets at full scale.'}</p>
      <p class="note">Section fills (the project's setting; display and export only): ${fillM === 'off' ? 'off: outlines only.' : `${fillM === 'hatch' ? 'every cut part stippled (concrete pattern)' : 'deck and haunch grey, barriers, curbs and sidewalks tan, the precast girder sage green' + (fillM === 'both' ? ', at 30 % under the concrete stipple' : ', 50 % transparent')}, the girder voids left open, on the typical section, the strand pattern and the deck sheet. In the DXF on the layers *-FILL (opaque SOLIDs) and *-HATCH: freeze them or set their transparency in CAD.`}</p>
      <p class="note">One DXF file (AutoCAD R12, model space, full size in inches): each sheet drawn at its plot scale inside its border and title block (paper ${paper === 'D' ? 'D, 34 × 22' : 'B, 17 × 11'} in), side by side, as the Steel Bridge app's drawing set; plot each sheet at its scale. Layers S-GRDR, S-GRDR-VOID, S-DECK, S-APPR, S-SUPP, S-DIAP, S-CNTR, S-FACE, S-STRD, S-STRD-DEBOND, S-STRD-DRAPE, S-DIAG-AXIS, S-DIAG-DC, S-DIAG-DW, S-DIAG-LL, S-DIAG-STR, S-CAMB-ERECT, S-CAMB-DECK, S-CAMB-SEAT, S-HAUNCH, S-ZONE, S-REBAR, S-TBL, S-DIMS, S-TEXT, S-TBLK, S-BRDR; dimensions are DIMENSION entities. The previews are drawn from the same entities as the file. Every position is the app's own figure geometry: the cross-section of the Loads &amp; LLDF tab, the framing plan of the Bridge layout tab, and for each girder type its engine result (the strand pattern of the Girders &amp; strands tab, the draped profile and hold-down points, the camber of the Camber &amp; deflection tab) on its first line. The cover lists every sheet; the general notes name the specifications and the materials and loads entered; the design summary is the Summary tab's governing check of each group per girder type; the analysis diagrams are each type's Analysis tab envelopes on its first line; the bearing reactions are every line's, as the Project tab sends them to Bridge Substructure Loading; the camber and haunch, end zone and deck sheets are the Camber &amp; deflection, End zone &amp; hold-down and Deck tabs' values; the diaphragm sheets the entered diaphragms as the framing plan places them.</p></div></section>`;
    h += `<section class="sec"><div class="secHead">${esc(cur.n + '. ' + cur.title)} <span style="font-weight:400;text-transform:none">· scale ${esc(SH.SCALE_NAME[cur.k] || '1:' + cur.k)}${cur.over ? ' · does not fit the sheet even at the largest scale' : ''}</span></div><div class="secBody">
      <div class="dwg-box" data-dwg="${esc(cur.id)}"></div><p class="note">Wheel: zoom about the cursor · drag: pan · pinch and two-finger drag on a touch screen · double-click or double-tap: fit.</p></div></section>`;
    h += `<section class="sec"><div class="secHead">Sheet index</div><div class="secBody"><div class="tscroll"><table class="tbl dwg-idx"><thead><tr><th>No.</th><th class="lft">Title</th><th>Scale</th><th class="lft">Entered and worked on</th></tr></thead><tbody>
      ${sh.map(s => `<tr data-dsheet="${esc(s.id)}"${s === cur ? ' class="on"' : ''}><td>${s.n}</td><td class="lft">${esc(s.title)}</td><td>${esc(SH.SCALE_NAME[s.k] || '1:' + s.k)}</td><td class="lft">${srcOf(s.id).map(link).join(' · ') || '—'}</td></tr>`).join('')}</tbody></table></div>
      ${B.miss.length ? `<p class="note"><b>Not in this set:</b> ${B.miss.map(([w, r]) => `${esc(w.toLowerCase())} (${esc(r.toLowerCase())})`).join('; ')}.</p>` : ''}</div></section>`;
    host.innerHTML = h;
    const zs = host.querySelector('#dwg_z'), sync = L => { const m = ZOOM.find(q => Math.abs(q[0] - L) < 0.005); let c = zs.querySelector('option[data-custom]');
      if (m) { zs.value = String(m[0]); if (c) c.hidden = true; return; }
      if (!c) { c = document.createElement('option'); c.dataset.custom = '1'; c.value = 'c'; zs.appendChild(c); } c.hidden = false; c.textContent = `${Math.round(L * 100)} %`; zs.value = 'c'; };
    /* KEEPV (2026-12-08): the view (zoom level and centre) the user left each sheet at, kept per paper and sheet id (S.views), and put back
       when the tab is redrawn (an input change); display only */
    const vk = paper + '|' + cur.id, sv = S.views[vk];
    const VW = window.SharedDxf.viewer(host.querySelector('.dwg-box'), window.SharedDxf.toSVG(B.D, { i0: cur.i0, i1: cur.i1, bg: '#fff', title: cur.title }), { height: '72vh', level: sv ? 1 : z,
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
    host.querySelectorAll('[data-dsheet]').forEach(tr => tr.addEventListener('click', e => { if (e.target.closest('a')) return; set('sheet', tr.dataset.dsheet); }));
    host.querySelectorAll('[data-dgo]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); ctx.goto && ctx.goto(a.dataset.dgo); }));
    host.querySelectorAll('[data-dgi]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); ctx.goin && ctx.goin(a.dataset.dgi); }));
    host.querySelector('#dwg_dxf').addEventListener('click', () => {
      const txt = B.D.toDXF({ ltscale: 1 }), chk = window.SharedDxf.validate(txt);
      if (!chk.ok) { alert(`The DXF file failed its structure check:\n${chk.errors.slice(0, 8).join('\n')}`); return; }
      window.SharedDxf.download(txt, `${((P.project && P.project.name) || 'ps-bridge').replace(/[^\w.-]+/g, '_')}_drawings.dxf`);
    });
    /* Print sheet / Print all sheets on 11 x 17 landscape pages (SharedDxf.printSheets; the steel app's SBPS-3): paper B at the plot scale;
       paper D half size, built for the print with opt.half */
    const prt = all => {
      let PB = B; if (paper === 'D') { try { PB = SH.build(P, { paper: 'D', half: true, res: ctx.res, all: ctx.all }); } catch (e) { alert(`The sheets could not be drawn: ${e.message}`); return; } }
      const list = all ? PB.sheets : PB.sheets.filter(s => s.id === cur.id);
      window.SharedDxf.printSheets((list.length ? list : PB.sheets.slice(0, 1)).map(s => ({ svg: window.SharedDxf.sheetSVG(PB.D, s), title: s.title })), { paper: SH.PAPER.B });
    };
    host.querySelector('#dwg_print1').addEventListener('click', () => prt(false));
    host.querySelector('#dwg_printAll').addEventListener('click', () => prt(true));
  }
  window.PSBDrawingsUI = { render, viewer: () => S.viewer };
})();
