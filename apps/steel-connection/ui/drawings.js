/* apps/steel-connection/ui/drawings.js — the Drawings tab: one detail sheet per connection (engine/drawings.js) with pan and zoom, one DXF R12 file of
   every sheet, and printing (shared/dxf.js), as the bridge apps' Drawings tabs. Display and export only. */
(function () {
  'use strict';
  const A = window.SCApp, esc = A.esc, S = window.SharedDxf; let el = null, last = null, key = '', B = null;
  const fname = () => String(A.P.title.name || 'steel-connections').replace(/[^\w.-]+/g, '_');
  function draw() {
    const r = A.res, u = A.ui.dwg || (A.ui.dwg = { paper: 'B' }), k = u.paper + A.ci; if (r === last && k === key) return; if (r !== last || !B || B.paper !== u.paper) { B = window.SCDrawings.build(r, { paper: u.paper }); B.paper = u.paper; } last = r; key = k;
    const sh = B.sheets, cur = sh.find(s => s.id === A.con.id), go = id => A.setCon(A.P.conns.findIndex(c => c.id === id));
    if (!sh.length || !cur) { el.innerHTML = `<div class="alert err" style="margin-top:10px">${esc(A.con.mark)} has no sheet: ${esc(A.d.err)}</div>${sh.length ? `<p class="note">Sheets: ${sh.map(s => `<a href="#" data-sheet="${esc(s.id)}">${esc(s.title)}</a>`).join(', ')}.</p>` : ''}`; el.querySelectorAll('[data-sheet]').forEach(a => { a.onclick = e => { e.preventDefault(); go(a.dataset.sheet); }; }); return; }
    el.innerHTML = `<div class="sec"><div class="secHead"><span>Connection details: ${sh.length} sheet${sh.length > 1 ? 's' : ''}</span></div><div class="secBody"><div class="dwg-bar"><label for="dwP">Paper</label><select id="dwP"><option value="B">B, 17 × 11 in</option><option value="D">D, 34 × 22 in</option></select>
      <label for="dwS">Sheet</label><select id="dwS">${sh.map(s => `<option value="${esc(s.id)}">${s.n}. ${esc(s.title)}</option>`).join('')}</select><button type="button" class="primary" id="dwX">Download DXF</button><button type="button" id="dw1">Print sheet</button><button type="button" id="dwA">Print all sheets</button></div>
      <div id="dwV"></div><p class="note">Scale: ${esc(cur.scale)}. Values: <a href="#" data-go="out|layout|">Layout</a>, <a href="#" data-go="out|sum|">Summary</a>.</p>
      <p class="note">${esc(window.SCNotes.of(A.con, A.d).drawings[0])} One DXF file (AutoCAD R12, model space, full size in inches) holds every sheet at its plot scale, side by side. ${esc(S.PRINT_NOTE)}${u.paper === 'D' ? ' Paper D prints at half size on 11 × 17.' : ''}</p></div></div>`;
    el.querySelector('#dwP').value = u.paper; el.querySelector('#dwS').value = cur.id; S.viewer(el.querySelector('#dwV'), S.sheetSVG(B.D, cur), { height: '66vh', nav: { list: sh, cur: cur.id, go } });
    el.querySelector('#dwP').onchange = e => { u.paper = e.target.value; A.saveUi(); draw(); }; el.querySelector('#dwS').onchange = e => go(e.target.value);
    el.querySelector('#dwX').onclick = () => { const t = B.D.toDXF(), v = S.validate(t); if (!v.ok) { A.notice('The DXF file failed its own check and was not saved: ' + esc(v.errors.slice(0, 3).join('; ')), 'err'); return; } S.download(t, fname() + '-details.dxf'); };
    const pr = list => { const q = S.printSheets(list.map(s => ({ svg: S.sheetSVG(B.D, s), title: s.title }))); if (q && q.warn) A.notice(esc(q.warn), 'warn'); }; el.querySelector('#dw1').onclick = () => pr([cur]); el.querySelector('#dwA').onclick = () => pr(sh);
  }
  A.outTab({ id: 'dwg', label: 'Drawings', build: p => { el = p; }, show: draw });
})();
