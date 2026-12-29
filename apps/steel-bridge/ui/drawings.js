/* apps/steel-bridge/ui/drawings.js — the "Drawings" output tab (window.SBDDrawingsUI): the drawing sets (engine/sheets.js: plans and
   design sheets, ui.dwg.set, each with its borders, title blocks and index) as SVG previews and one DXF file a set (R12, shared/dxf.js). Classic script.
   Display and export only. Needs SharedDxf, SharedUnits, SBDDrawings, SBDSheets and the engines they read.

   Replaces GirderDetail's DXF export, which ran the Python library ezdxf in the browser (Pyodide, a download of about 10 MB on first use;
   docs/REBUILD_PLAN.md §5 "Libraries"): the previews are drawn from the same entity list as the file (SharedDxf.toSVG), so the preview is
   the file.

   Results: the sheets that show results (field splices, analysis diagrams, camber, design summary, reactions,
   fatigue, flange transitions, stud zones when none are entered) take them from the same functions as their tabs (SBDSheets.results:
   report/data.js and ui/welds.js), calculated on demand ("Calculate results": one analysis per plate girder, about 15 s each) and kept
   until the project changes (not saved). The 3D view's diagrams and splice plates read the same results (results(P) below).

   render(host, ctx), ctx = { P, g, ui, saveUi, goto(tab) }; results(P) -> the kept results of P or null; calc(P) -> computes them. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d) => window.SharedUnits.fmt(x, d);
  const S = { key: '', RS: null, err: '', views: {}, sel: new Set(), rng: '' };
  const ZOOM = [[1, 'Fit'], [2, '200 %'], [4, '400 %'], [8, '800 %']];
  /* the tab where each sheet's content is worked (CLAUDE.md §6: link to the derivation) */
  const SRC = { plan: ['cf', 'Cross-frames'], erect: ['an', 'Analysis (detail allowance)'], elev: ['an', 'Analysis (camber)'], sec: ['loads', 'Cross-section & loads'], tgir: ['sec', 'Section properties'], spl: ['spl', 'Field splices'], diag: ['an', 'Analysis'],
    summ: ['rpt', 'Report (summary)'], reac: ['an', 'Analysis (reactions)'], fat: ['fat', 'Fatigue & studs'], oh: ['cn', 'Constructibility'], bs: ['shear', 'Shear & stiffeners'], jack: ['shear', 'Shear & stiffeners (jacking)'], cf: ['cf', 'Cross-frames'],
    ts: ['shear', 'Shear & stiffeners'], sc: ['fat', 'Fatigue & studs'], wt: ['wt', 'Welds'] };
  // SBELB (2026-12-04): a continuation sheet of a split paper-B drawing (id <id>p<n>: erectp2, gelev1p2, spl0_0p2, scp2, ...) links as its first sheet
  const srcOf = id0 => { const id = id0.replace(/p\d+$/, ''); return SRC[id] || SRC[id.replace(/\d.*$/, '').replace(/^gelev$/, 'elev').replace(/^spl.*/, 'spl')] || (/^gelev/.test(id) ? SRC.elev : /^spl/.test(id) ? SRC.spl : /^diag/.test(id) ? SRC.diag : null); };

  // SBSET: the tabs of every drawing on the sheet, each tab once
  const srcsOf = s => { const m = new Map(); (s.ids || [s.id]).forEach(id => { const w = srcOf(id); if (w && !m.has(w[0])) m.set(w[0], w); }); return [...m.values()]; };

  /* SBSEL (2026-12-08): "5-10, 12" -> { nums, bad } (sheet numbers; a range either way round; an en dash read as a hyphen) */
  function parseRange(t) {
    const nums = new Set(), bad = [];
    String(t || '').replace(/[\u2013\u2014]/g, '-').split(/[,;\s]+/).filter(Boolean).forEach(q => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(q); if (!m) { bad.push(q); return; }
      const a = +m[1], b = m[2] == null ? a : +m[2]; if (Math.abs(b - a) > 999) { bad.push(q); return; }
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) nums.add(i); });
    return { nums: [...nums].sort((x, y) => x - y), bad };
  }
  /* "2, 5-7, 9" from sheet numbers (sorted) */
  const runsOf = ns => { const out = []; for (let i = 0; i < ns.length; i++) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; out.push(j > i ? `${ns[i]}-${ns[j]}` : `${ns[i]}`); i = j; } return out.join(', '); };
  /* subsetDXF(D, list): a DXF of the sheets in list only: their entity ranges (i0..i1) of the built drawing D in a new drawing with D's layers,
     linetypes and dimension styles, written by the same writer (shared/dxf.js write: the header extents, the linetypes and dimension styles
     used and the dimension blocks follow the entities given); each sheet keeps its place in model space; D is not changed (the full set's
     file is unchanged). Export only. */
  function subsetDXF(D, list) {
    const D2 = window.SharedDxf.drawing(); D2.E = [].concat(...list.map(s => D.E.slice(s.i0, s.i1))); D2.L = D.L; D2.lt = D.lt; D2.ds = D.ds;
    return D2.toDXF({ ltscale: 1 });
  }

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
        .dwg-split .dwg-idx{font-size:inherit;} .dwg-split .dwg-idx .dwg-wc{display:table-cell;} .dwg-split .dwg-idx .dwg-wo{display:none;} .dwg-split .dwg-idx td.dwg-sc{white-space:normal;font-size:inherit;} }`;   // DWIDX
    document.head.appendChild(st);
  }
  /* SBSET (2026-12-29): how the two sets are made up (CLAUDE.md §6: what the code does) */
  const setNote = paper => ` <b>Two sets</b>, each with its own cover, sheet index and numbers. <b>Plans</b>: the framing plan, erection diagram and bearing reactions, girder elevations and camber, typical section, typical girder sections (plate sizes, haunch, deck and its reinforcement, studs, flange-to-web welds), overhang, splices and details, and the general notes and quantities. <b>Design sheets</b>: the girder sections with the loads and distribution factors, the analysis diagrams, the design summary and the fatigue tables (DESIGN SHEET n OF N). Print, download and the ticked sheets act on the set shown.
        <b>Typical elevation:</b> girders of one type with the same plates, bearings and field splices (positions within 0.01 ft) share one elevation. What differs is tabulated by girder: connection plate and intermediate stiffener locations (girders within 1/16 in together), stud rows and pitch in each zone, and camber (girders together where every value is within 0.01 in). The elevation shows the plates of the girder its note names, and the camber diagram the girders in its title.
        <b>Typical section:</b> drawn at the largest scale of the list at which the deck fits the width of the sheet, every callout written out. The <b>typical girder sections</b> are one per girder type and distinct plate set along it, with the stations where it occurs (positive moment or pier region by the plate segments, as on the design sheets). The slab is cut at 5 ft wide (1 ft past wider flanges, not more than b_eff), with the bars of the Cross-section tab at their spacing about the girder centerline; the top clear cover is from the top of the structural thickness, below any integral wearing surface; the studs are at a schematic spacing across the flange, their pitch is on the girder elevations.`
    + (paper === 'D' ? ` <b>Sheet arrangement (34 × 22):</b> drawings of one kind share a sheet where they fit, each at its own scale (its SCALE note; the title block says AS NOTED). To fit, a detail may be drawn smaller, down to 1" = 1'-0" for the overhang, flange transition details and design girder sections, 3/4" = 1'-0" for the typical girder sections under the typical section, 1 1/2" = 1'-0" for the stiffener, stud and standard details, 2" = 1'-0" for the bearing stiffener sections and 3/4" = 1'-0" for the diaphragm elevations; texts stay 0.125 in. In the DXF a detail drawn at a scale other than the sheet's plot scale (GENERATED BY line) is enlarged or reduced in model space by the ratio of the scales, so it plots at its SCALE note: its dimension texts give the true values; measure it in CAD only through those texts.` : '');
  const keyOf = P => JSON.stringify(P);
  const results = P => (S.RS && S.key === keyOf(P) ? S.RS : null);
  function model(P, RS) {
    const ent = (P.studs && P.studs.zones) || [];
    // SBLINE: no pitch entered: each girder line's own design pitch
    const by = !ent.length && RS && RS.ln ? RS.ln.map(r => { const z = r.fat && r.fat.SR && r.fat.SR.zones; return z && z.length ? z.map(q => ({ x1: q.x1, x2: q.x2, nr: q.nr, p: q.p })) : null; }) : null;
    return window.SBDDrawings.model(P, by ? { studZonesBy: by } : {});
  }
  function calc(P) {
    S.err = ''; S.RS = null;
    try { const G = window.SBDDrawings.model(P); if (G.errors.length) throw new Error(G.errors.join(' ')); S.RS = window.SBDSheets.results(P, G); }
    catch (e) { S.err = e.message; }
    S.key = keyOf(P); return S.RS;
  }

  /* calcAsync(P, onStep): calc() with SBDSheets.resultsAsync (the same results, girder by girder) */
  function calcAsync(P, onStep) {
    S.err = ''; S.RS = null; const k = keyOf(P);
    let G; try { G = window.SBDDrawings.model(P); if (G.errors.length) throw new Error(G.errors.join(' ')); } catch (e) { S.err = e.message; S.key = k; return Promise.resolve(null); }
    return window.SBDSheets.resultsAsync(P, G, onStep).then(RS => { S.RS = RS; S.key = k; return RS; }, e => { S.err = e.message; S.key = k; return null; });
  }
  /* restoreView(VW, sv): the viewer VW (SharedDxf.viewer, fitted) at the kept view sv = { L, c }: the same zoom level, then the same centre
     in drawing units, clamped to the sheet (its extents may have changed). The viewer has no pan call, so the centre is moved by two zooms
     about two points that cancel in scale: zoom f about client A, then 1/f about client B shifts the view by (f − 1)(A − B) k / f, k the
     drawing units per pixel before the first zoom (shared/dxf.js zoom). Display only. */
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
    const RS = results(P), stale = !RS && S.key && S.key !== keyOf(P);
    let G; try { G = model(P, RS); } catch (e) { G = { errors: [`The drawings could not be built: ${e.message}`] }; }
    if (G.errors.length) { host.innerHTML = `<section class="sec"><div class="secHead">Drawings</div><div class="secBody"><div class="alert err">${G.errors.map(esc).join('<br>')}</div><p class="note">The drawings need the cross-section (Cross-section and Bridge layout tabs) and the framing (Framing &amp; bracing tab).</p></div></section>`; return; }
    const paper = ui.dwg.paper === 'B' ? 'B' : 'D', dset = ui.dwg.set === 'D' ? 'D' : 'P', sid = id => (dset === 'D' ? 'D|' : '') + id, z = ZOOM.some(q => q[0] === ui.dwg.z) ? ui.dwg.z : 1;
    let B; try { B = window.SBDSheets.build(G, RS, { paper, set: dset }); } catch (e) { host.innerHTML = `<div class="alert err">The drawings could not be drawn: ${esc(e.message)}</div>`; return; }
    const sh = B.sheets, cur = sh.find(s => s.id === ui.dwg.sheet) || sh[0], SN = window.SBDDrawings.SCALE_NAME;
    const nInt = G.frames.filter(f => f.type !== 'sup').length, nEnd = G.frames.length - nInt, spc = G.ys.slice(1).map((y, i) => y - G.ys[i]), pgs = [...new Set(G.girders.map(g => g.pg))];
    const link = (id, t) => `<a class="wk" href="#" data-dgo="${id}">${esc(t)}</a>`;
    let h = `<section class="sec"><div class="secHead">Drawings (DXF R12): ${dset === 'D' ? 'design sheets' : 'plans'}, ${sh.length} sheets</div><div class="secBody">
      <div class="dwg-bar">${RS ? `<span>Results: calculated for each of the ${G.nb} girder lines (${pgs.length} plate girder type${pgs.length > 1 ? 's' : ''})</span><button type="button" id="dwg_calc">Recalculate</button>`
        : `<button type="button" class="primary" id="dwg_calc">Calculate results</button><span class="note" style="margin:0">${stale ? 'The project changed: results out of date. ' : ''}One analysis per girder line (${G.nb}): each girder with its own loads and distribution factors on the plates of its type; needed for the splice, analysis, summary, reactions, fatigue, camber, stud and flange transition sheets.</span>`}
        ${S.err ? `<span class="nt">${esc(S.err)}</span>` : ''}</div>
      <div class="dwg-bar"><label for="dwg_set">Set</label><select id="dwg_set"><option value="P"${dset === 'P' ? ' selected' : ''}>Plans</option><option value="D"${dset === 'D' ? ' selected' : ''}>Design sheets</option></select>
        <label for="dwg_paper">Paper</label><select id="dwg_paper"><option value="D"${paper === 'D' ? ' selected' : ''}>D, 34 × 22 in</option><option value="B"${paper === 'B' ? ' selected' : ''}>B, 17 × 11 in</option></select>
        <label for="dwg_sheet">Sheet</label><select id="dwg_sheet">${sh.map(s => `<option value="${esc(s.id)}"${s === cur ? ' selected' : ''}>${s.n}. ${esc(s.title)}</option>`).join('')}</select>
        <label for="dwg_z">Preview</label><select id="dwg_z">${ZOOM.map(([k, l]) => `<option value="${k}"${k === z ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="primary" id="dwg_dxf">Download DXF (${sh.length} sheets)</button>
        <button type="button" id="dwg_print1" title="Print the sheet shown on one 11 x 17 in landscape page${paper === 'B' ? ' at its plot scale' : ', half size'}">Print sheet</button>
        <button type="button" id="dwg_printAll" title="Print every sheet, one 11 x 17 in landscape page each${paper === 'B' ? ', at its plot scale' : ', half size'}">Print all sheets (${sh.length})</button>
        <button type="button" class="dwg-psel" id="dwg_printSel" title="Print the sheets ticked in the sheet index, in sheet order, one 11 x 17 in landscape page each${paper === 'B' ? ', at its plot scale' : ', half size'}">Print selected (<span class="dwg-nsel">0</span>)</button>
        <button type="button" class="dwg-xsel" id="dwg_dxfSel" title="A DXF file of the sheets ticked in the sheet index only, each at its place in model space as in the full file">Download DXF of selected (<span class="dwg-nsel">0</span>)</button></div>
      <p class="note">${esc(window.SharedDxf.PRINT_NOTE)}${paper === 'B' ? ' Paper B (17 × 11 in): each drawing on sheets of its own; a drawing whose notes and tables do not fit one sheet at a scale of the list is split over sheets numbered "(1 OF n)", as the plan and the section: the drawing alone on the first (the erection diagram, the girder elevations, each field splice as its flange plans and its elevation, the analysis diagrams as moment and shear then deflection, the standard details, the stud detail), the rest (the plate schedule where it does not fit beside the elevation, the camber diagram at the elevation\'s scale, the connection plate, stiffener, stud pitch, camber, shipping and work point tables, long text tables) on the sheets after it; the sheet index in columns on the cover. Where a girder elevation\'s stud zone texts do not fit their zones, the zones are shown by their ticks and the note under the title points to the stud pitch table.' : ' Paper D (34 × 22 in): the sheets print <b>half size</b> on 11 × 17, each at half its stated scale (1/4" = 1\'-0" prints at 1/8" = 1\'-0"); the printed scale cell says "(HALF SIZE)" and the note under the title block gives the printed scale. Choose paper B above for 11 × 17 sheets at full scale.'}</p>
      <div class="kv"><div><span>Girders</span><span>${G.nb}</span></div><div><span>Spacing (ft)</span><span>${spc.map(v => fmt(v, 2)).join(', ')}</span></div>
        <div><span>Cross-frames, intermediate / end</span><span>${nInt} / ${nEnd} ${link('cf', 'Cross-frames tab')}</span></div>
        <div><span>Field splices (ft)</span><span>${G.splices.length ? G.splices.map(v => fmt(v, 2)).join(', ') : 'none'}</span></div></div>
      ${G.warnings.length ? `<div class="alert">${G.warnings.map(esc).join('<br>')}</div>` : ''}
      <p class="note">One DXF file (AutoCAD R12, model space, full size in inches): each sheet is drawn at its plot scale inside its border and title block (paper ${paper === 'D' ? 'D, 34 × 22' : 'B, 17 × 11'} in), side by side, GirderDetail's sheet layout; plot each sheet at its scale.${setNote(paper)} Layers S-GRDR…, S-XFRM…, S-DIMS…, S-TBLK, S-BRDR; dimensions are DIMENSION entities. Drafting style (MassDOT Bridge Manual Part II Dwg 1.1.1 to 1.1.3, on the 34 × 22 sheet): the title block in the lower right corner (designed by, checked by, date; project, sheet title, scale; SHEET n OF N SHEETS); the preview and the prints in black, each line as heavy as its layer's pen (borders 0.03 in, girders 0.02 in, plates and cross-frames 0.014 in, text 0.007 in, dimensions and centerlines 0.005 in), CL drawn as ℄; view titles underlined; on the 34 × 22 sheet the girder elevations at 1/2" = 1'-0" or the next smaller scale that fits, the erection sheet's work point table in columns beside the other tables where they fit the sheet's width (else under them), the framing plan's tables beside the plan where they fit at the scale tried (else under it), the dimensions under the last girder clear of its top flange, the web label on a girder elevation between the stiffener and connection plate lines, and the diaphragm / cross-frame notes wrapped to the width of their detail; the section fills and hatching keep their colours (the fill setting above); the DXF keeps the layer colours (plot it with a monochrome pen table by colour) and its text style uses the RomanS font. Section symbols (CAD-2; MassDOT Bridge Manual Part I 4.2.1.1, Part II Dwg 3.3.3 and 3.6.3): sections are numbered 1, 2, 3 \u2026 in sheet order, no number repeated (the field splice sections, one per splice, and the diaphragm connection section); the cut on the view is a circle split by a line, the section number above and, below, the sheet the section is drawn on, with a solid triangle pointing the way the section looks; the section's title is SECTION with the same circle, the sheet it is cut on below the line; \u201c-\u201d where the cut and the section are on one sheet. Other views (e.g. the bearing stiffener section) keep their titles, as the Manual allows (details identified by a title or a letter).${paper === 'D' ? ' Text size (CAD-4, MassDOT CAD standard): on the 34 \u00d7 22 sheet every text is at least 0.125 in plotted (base text 0.125 in; notes, weld sizes and diagram values that were smaller are drawn at 0.125 in), so some sheets are at a smaller scale than before or laid out differently: the erection sheet\'s work point table in columns right of the diagram, the diaphragm details and the bearing stiffener end views at a coarser view scale where the sheet would not fit, the views of a detail sheet 7 text heights apart, a diagram key over its title where they would meet, a diaphragm title\'s bay list under its scale where two titles would meet, and a moment, deflection or camber value at a tenth point left out where it would run into the one before it (every value is in the camber tables and on the Analysis tab).' : ' Text size (CAD-5, MassDOT CAD standard): on the 17 \u00d7 11 sheet every text is at least 0.125 in plotted (base text 0.125 in; before 0.10 in, with smaller notes down to 0.06 in), so some sheets are at a smaller scale, laid out differently or split onto more numbered sheets: a table wider than the drawing area has its longest cells in lines (continuation rows with the other cells blank), else its columns in groups with the first column repeated, titled (CONTINUED); the cover\'s sheet index continues on a second cover sheet where it does not fit; long notes (steel note, moment envelope and diagram titles, splice, overhang, stiffener, stud and framing plan notes, the typical section\'s callouts) are wrapped; the girder section\'s second property table right of the section, else under the first; the enlarged details\' notes share the width of their row; the field splice details and the diaphragm connection views one to a sheet where two do not fit; a diaphragm bay depth group\'s details on sheets of their own; the fatigue tables on sheets of tables where the sheet does not fit; and where the typical section with its callouts fits no scale, its callouts numbered (1), (2), \u2026 on the section with their texts listed as keyed notes on the section\'s second sheet. On the framing plan a cross-frame spacing whose text does not fit its run is written “n@s” over the dimension line and “= total” under it where that fits, else on a row beside the chain kept within the plan\'s length where it can be (“n@s = total” on two lines); where the girders are closer than the text, every second girder\'s label is set further right; a top-flange label of G1 with no clear place is tried over the cross-frame chain with a leader, and where none is clear it is left off and the plan\'s note says the size is on the girder elevation. On the typical section, where a bay is narrower than a weld symbol, the symbol is drawn compact within the bay and the weld size is written at the start of its note.'}${(() => { const m = window.SBDDrawings.fills.modeOf(P); return ` Section fills: <b>${{ off: 'off', color: 'color', hatch: 'hatch', both: 'color + hatch' }[m]}</b> (<a href="#" data-sbset="drawings.fill">Settings › Detailing standards › Drawings</a>)${m === 'off' ? '' : '; in the DXF opaque SOLIDs on their own layers (…-FILL, …-HATCH): freeze them or set their transparency in CAD'}.`; })()} The previews are drawn from the same entities as the file. Display only: every value is worked on the tab linked in the index.</p></div></section>`;
    /* DWIDX (2026-12-10, engineer: "move the sheet index to the left in a 1/3 screen width panel"): the sheet index and the preview side by
       side, the index left (a third of the panel's width, its list scrolling in the preview's height), the preview right; stacked as before
       where the panel is narrower than 900 px (CSS .dwg-split, dwg-css) */
    let hp = `<section class="sec dwg-pv"><div class="secHead">${esc(cur.n + '. ' + cur.title)} <span style="font-weight:400;text-transform:none">· scale ${esc(SN[cur.k] || '1:' + cur.k)}${cur.over ? ' · does not fit the sheet even at the largest scale' : ''}</span></div><div class="secBody">
      <div class="dwg-box" data-dwg="${esc(cur.id)}"></div><p class="note">Wheel: zoom about the cursor · drag: pan · pinch and two-finger drag on a touch screen · double-click or double-tap: fit.</p></div></section>`;
    let hi = `<section class="sec dwg-ix"><div class="secHead">Sheet index</div><div class="secBody">
      <div class="dwg-bar"><span><b class="dwg-nsel">0</b> of ${sh.length} sheets selected</span><a href="#" id="dwg_selAllL">All</a><a href="#" id="dwg_selNone">None</a>
        <label for="dwg_rng">Sheets</label><input type="text" class="dwg-rng" id="dwg_rng" placeholder="e.g. 5-10, 12" value="${esc(S.rng)}" title="Sheet numbers or ranges, separated by commas; Enter or Tick ticks them (added to the sheets already ticked)"><button type="button" id="dwg_rngGo">Tick</button>
        <button type="button" class="dwg-psel">Print selected (<span class="dwg-nsel">0</span>)</button><button type="button" class="dwg-xsel">Download DXF of selected (<span class="dwg-nsel">0</span>)</button><span class="nt" id="dwg_rngMsg"></span></div>
      <div class="tscroll"><table class="tbl dwg-idx"><thead><tr><th class="ck"><input type="checkbox" id="dwg_selAll" title="Tick all sheets / none" aria-label="Select all sheets"></th><th>No.</th><th class="lft">Title</th><th>Scale</th><th class="lft dwg-wc">Worked on</th></tr></thead><tbody>
      ${sh.map(s => { const ws = srcsOf(s); return `<tr data-dsheet="${esc(s.id)}"${s === cur ? ' class="on"' : ''}><td class="ck"><label class="dwg-ck" title="Select this sheet for Print selected / Download DXF of selected"><input type="checkbox" data-dsel="${esc(s.id)}"${S.sel.has(sid(s.id)) ? ' checked' : ''} aria-label="Select sheet ${s.n}"></label></td><td>${s.n}</td><td class="lft">${esc(s.title)}${ws.length ? `<div class="dwg-wo">${ws.map(w => link(w[0], w[1] + ' tab')).join(' · ')}</div>` : ''}</td><td class="dwg-sc">${esc(SN[s.k] || '1:' + s.k)}</td><td class="lft dwg-wc">${ws.length ? ws.map(w => link(w[0], w[1] + ' tab')).join('<br>') : '—'}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="note">Tick sheets (the boxes, All / None, or sheet numbers such as 5-10, 12) to print or download only those: Print selected prints them in sheet order on the same 11 × 17 in pages as Print all sheets; Download DXF of selected writes a file of those sheets only, each at the same place in model space and with the same sheet numbers as in the full set. The selection is kept while the app is open, for each set (a redraw, a change of set or paper, results calculated); a ticked sheet not in the current set is not counted or printed. Clicking a row elsewhere previews the sheet.</p>
      ${B.miss.length ? `<p class="note"><b>Not generated for this set:</b> ${B.miss.map(([w, r]) => `${esc(w)} (${esc(r.toLowerCase())})`).join('; ')}.</p>` : ''}</div></section>`;
    h += `<div class="dwg-wrap"><div class="dwg-split">${hi}${hp}</div></div>`;
    // quantities, with the weld metal worked (CLAUDE.md §6)
    const Q = B.Q, gam = window.SBDSheets.GAM, fr = v => window.SharedDxf.frac(v);
    h += `<section class="sec" id="dwg-q"><div class="secHead">Quantities (plans, sheet 1)</div><div class="secBody"><div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Item</th><th>Quantity</th><th>Unit</th></tr></thead><tbody>
      ${Q.rows.map(r => `<tr><td class="lft">${esc(r[0].toLowerCase())}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">Girder plates: Σ L × (b<sub>top</sub>t<sub>top</sub> + b<sub>bot</sub>t<sub>bot</sub> + D t<sub>w</sub>) × 490/1728 lb/in³ over every plate segment of every girder line (its own length). Studs: per zone ⌊L/p + 1⌋ × studs per row. Bolts: per splice 4 n<sub>rows</sub> n<sub>lines</sub> per flange + 2 × web bolts (Field splices tab).</p>
      <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Weld</th><th>w (in)</th><th>Lines</th><th>Length (ft)</th><th class="lft">Weld metal = w²/2 × L × γ</th></tr></thead><tbody>
      ${Q.welds.map(q => `<tr><td class="lft">${esc(q.k.toLowerCase())}</td><td>${fr(q.w)}</td><td>${q.lines}</td><td>${fmt(q.Lft, 1)}</td><td class="lft">(${fmt(q.w, 4)})²/2 × ${fmt(q.L, 1)} in × ${fmt(gam, 5)} lb/in³ = <b>${fmt(q.wt, 1)} lb</b></td></tr>`).join('')}</tbody></table></div>
      <p class="note">Fillet weld sizes: flange-to-web as the Welds tab (entered size, else the minimum of Table 6.13.3.4-1 for the thickest plate, ${'AASHTO LRFD 10th Ed.'}); stiffeners and connection plates the w of their types (Shear &amp; stiffeners inputs). Welded lengths: stiffener D − clip − gap, connection plate D − 2 clips (+ 2 × (b − clip) to each flange), bearing stiffener D − 2 clips. Bearing stiffener ends (each plate b − clip): top end fillet welded to the top flange on both faces, the stiffener-to-web weld size (a detail of the drawings: the model has no top-end input); bottom end as the Stiffeners tab sets it: milled to bear (no weld), CJP groove weld (one line, w = the plate thickness t, weld metal t²/2 × L × γ: a single-bevel 45° groove, no root opening or reinforcement), or fillet welds on both faces (not permitted by AASHTO LRFD 6.10.11.2.1; listed as entered).</p></div></section>`;
    host.innerHTML = h;
    // the preview: pan and zoom (shared/dxf.js viewer); the Preview drop-down synced with the wheel, drag, pinch and buttons
    const zs = host.querySelector('#dwg_z'), sync = L => { const m = ZOOM.find(q => Math.abs(q[0] - L) < 0.005); let c = zs.querySelector('option[data-custom]');
      if (m) { zs.value = String(m[0]); if (c) c.hidden = true; return; }
      if (!c) { c = document.createElement('option'); c.dataset.custom = '1'; c.value = 'c'; zs.appendChild(c); } c.hidden = false; c.textContent = `${Math.round(L * 100)} %`; zs.value = 'c'; };
    /* KEEPV (2026-12-04, engineer's request): each sheet's zoom and pan (level and centre in drawing units) kept for the session, keyed by
       paper and sheet id (S.views), and put back when the tab is redrawn (an input change, results calculated); display only */
    const vk = paper + '|' + sid(cur.id), sv = S.views[vk];
    const VW = window.SharedDxf.viewer(host.querySelector('.dwg-box'), window.SharedDxf.toSVG(B.D, { i0: cur.i0, i1: cur.i1, bg: '#fff', title: cur.title, pen: window.SBDSheets.pen(cur) }), { height: '72vh', level: sv ? 1 : z, nav: { list: sh, cur, go: id => set('sheet', id) },   // DWNAV (2026-12-14): previous / next sheet arrows, in the shared viewer since 2026-12-25 (SHNAV)
      onchange: L => { sync(L); const v = VW.el.getAttribute('viewBox').split(/[\s,]+/).map(Number); S.views[vk] = { L, c: [v[0] + v[2] / 2, v[1] + v[3] / 2] }; } });
    S.viewer = VW;
    if (sv) requestAnimationFrame(() => { if (VW.el.isConnected) restoreView(VW, sv); });
    const set = (k, v) => { ui.dwg[k] = v; ctx.saveUi && ctx.saveUi(); render(host, ctx); };
    host.querySelector('#dwg_set').addEventListener('change', e => set('set', e.target.value));
    host.querySelector('#dwg_paper').addEventListener('change', e => set('paper', e.target.value));
    host.querySelector('#dwg_sheet').addEventListener('change', e => set('sheet', e.target.value));
    zs.addEventListener('change', e => { if (e.target.value === 'c') return; ui.dwg.z = +e.target.value; ctx.saveUi && ctx.saveUi(); VW.set(+e.target.value); });
    host.querySelectorAll('[data-dsheet]').forEach(tr => tr.addEventListener('click', e => { if (e.target.closest('a, label, input')) return; set('sheet', tr.dataset.dsheet); }));
    /* SBSEL (2026-12-08, engineer's request): sheets ticked in the index (S.sel: sheet ids, kept for the session across redraws, the design sheets' as 'D|' + id;
       ids not in the current set are kept but not counted, printed or written), updated in place (no redraw: the preview's view stays); display only */
    const selList = () => sh.filter(s => S.sel.has(sid(s.id)));
    const refreshSel = () => { const n = selList().length, all = host.querySelector('#dwg_selAll');
      host.querySelectorAll('.dwg-nsel').forEach(el => { el.textContent = n; });
      host.querySelectorAll('.dwg-psel, .dwg-xsel').forEach(b => { b.disabled = !n; });
      host.querySelectorAll('[data-dsel]').forEach(cb => { cb.checked = S.sel.has(sid(cb.dataset.dsel)); });
      if (all) { all.checked = n === sh.length; all.indeterminate = n > 0 && n < sh.length; } };
    const selAll = on => { sh.forEach(s => (on ? S.sel.add(sid(s.id)) : S.sel.delete(sid(s.id)))); refreshSel(); };
    host.querySelectorAll('[data-dsel]').forEach(cb => cb.addEventListener('change', () => { if (cb.checked) S.sel.add(sid(cb.dataset.dsel)); else S.sel.delete(sid(cb.dataset.dsel)); refreshSel(); }));
    host.querySelector('#dwg_selAll').addEventListener('change', e => selAll(e.target.checked));
    host.querySelector('#dwg_selAllL').addEventListener('click', e => { e.preventDefault(); selAll(true); });
    host.querySelector('#dwg_selNone').addEventListener('click', e => { e.preventDefault(); selAll(false); });
    const rng = host.querySelector('#dwg_rng'), rmsg = host.querySelector('#dwg_rngMsg');
    const tick = () => { S.rng = rng.value; const r = parseRange(rng.value), byN = new Map(sh.map(s => [s.n, s.id])), none = r.nums.filter(k => !byN.has(k));
      r.nums.forEach(k => byN.has(k) && S.sel.add(sid(byN.get(k)))); refreshSel();
      rmsg.textContent = [r.bad.length ? `not read: ${r.bad.join(' ')}` : '', none.length ? `no sheet ${runsOf(none)} (sheets 1 to ${sh.length})` : ''].filter(Boolean).join('; '); };
    rng.addEventListener('input', () => { S.rng = rng.value; });
    rng.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); tick(); } });
    host.querySelector('#dwg_rngGo').addEventListener('click', tick);
    refreshSel();
    host.querySelectorAll('[data-dgo]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); ctx.goto && ctx.goto(a.dataset.dgo); }));
    const dxf = list => {   // list: the ticked sheets (SBSEL), else the full set as before
      const txt = list ? subsetDXF(B.D, list) : B.D.toDXF({ ltscale: 1 }), chk = window.SharedDxf.validate(txt);
      if (!chk.ok) { alert(`The DXF file failed its structure check:\n${chk.errors.slice(0, 8).join('\n')}`); return; }
      window.SharedDxf.download(txt, `${((P.project && P.project.name) || 'steel-bridge').replace(/[^\w.-]+/g, '_')}_${dset === 'D' ? 'design_sheets' : 'plans'}${list ? '_sheets_' + runsOf(list.map(s => s.n)).replace(/, /g, '_') : ''}.dxf`);
    };
    host.querySelector('#dwg_dxf').addEventListener('click', () => dxf(null));
    host.querySelectorAll('.dwg-xsel').forEach(b => b.addEventListener('click', () => { const l = selList(); if (l.length) dxf(l); }));
    /* SBPS-3 (2026-11-03): Print sheet / Print all sheets on 11 x 17 landscape pages (SharedDxf.printSheets): paper B at the plot scale;
       paper D half size (the 34 x 22 sheet scaled 1/2 to the page), built for the print with opt.half (the scale cell says HALF SIZE). Display only. */
    const prt = all => {   // all: true every sheet, false the sheet shown, 'sel' the ticked sheets in sheet order (SBSEL)
      let PB = B; if (paper === 'D') { try { PB = window.SBDSheets.build(G, RS, { paper: 'D', set: dset, half: true }); } catch (e) { alert(`The sheets could not be drawn: ${e.message}`); return; } }
      const list = all === 'sel' ? PB.sheets.filter(s => S.sel.has(sid(s.id))) : all ? PB.sheets : PB.sheets.filter(s => s.id === cur.id);
      if (all === 'sel' && !list.length) return;
      window.SharedDxf.printSheets((list.length ? list : PB.sheets.slice(0, 1)).map(s => ({ svg: window.SharedDxf.sheetSVG(PB.D, s, { pen: window.SBDSheets.pen(s) }), title: s.title })), { paper: window.SBDSheets.PAPER.B });
    };
    host.querySelector('#dwg_print1').addEventListener('click', () => prt(false));
    host.querySelector('#dwg_printAll').addEventListener('click', () => prt(true));
    host.querySelectorAll('.dwg-psel').forEach(b => b.addEventListener('click', () => prt('sel')));
    const cb = host.querySelector('#dwg_calc');
    // AUTO (2026-11-09): one plate girder at a time (SBDSheets.resultsAsync), the page responsive in between, the progress on the button
    cb.addEventListener('click', () => { cb.disabled = true; cb.textContent = 'Calculating…'; calcAsync(P, (i, n) => { cb.textContent = `Calculating… analysis ${i + 1} of ${n}`; }).then(() => { if (host.isConnected) render(host, ctx); }); });
  }

  window.SBDDrawingsUI = { render, results, calc, viewer: () => S.viewer };
})();
