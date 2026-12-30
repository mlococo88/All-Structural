/* apps/grs-ibs/ui/dash.js — the check-summary column at the left (screens 1200 px and wider), as the Steel Bridge app's: every check of
   both abutments with its demand / capacity ratio, each linked to where it is worked; and the splitter between the panels. Display only. */
(function () {
  'use strict';
  const A = window.GRSApp, GRSRun = window.GRSRun, esc = A.esc, ratio = c => c.ratio == null ? (c.st === 'open' ? 'enter' : c.ok ? 'OK' : 'NG') : c.ratio.toFixed(2);
  const link = c => c.id === 'gs' || c.st === 'open' ? 'in|crit' : `out|${c.tab}|${c.step === 'layout' ? '' : c.step}|${c.ab < 0 ? '' : c.ab}`;
  /* bridge inputs that do not agree (engine/run.js issues): above every output tab until they do */
  function issues() { const o = A.$('issues'), L = A.res ? A.res.issues : [], h = L.length && window.GRSHandoffUI ? window.GRSHandoffUI.how() : ''; o.innerHTML = L.length ? `<div class="alert err"><b>The bridge inputs do not agree, so the results are not valid yet.</b> ${L.map(esc).join(' ')} ${h || 'Correct them on the <a href="#" data-go="in|bridge">Bridge tab</a>.'}</div>` : ''; }
  function draw() {
    issues();
    const el = A.$('dash'), r = A.res, coll = !!A.ui.coll; document.body.classList.toggle('dashColl', coll); const head = `<div class="dHead"><button type="button" id="dashT" aria-expanded="${!coll}" title="${coll ? 'Show' : 'Shrink'} the check summary">${coll ? '»' : '«'}</button><h2>Checks</h2></div>`;
    if (!r) { el.innerHTML = head + `<div class="dBody"><div class="alert err">Not worked: ${esc(A.resErr)}</div></div>`; return; }
    const v = GRSRun.verdict(r), L = GRSRun.rows(r); let g = '';
    el.innerHTML = head + `<div class="dBody"><div class="verd ${v.c}" style="font-size:9pt;padding:5px 8px">${esc(v.t)}</div>${window.GRSSizeUI.button(r).replace('<button', '<button style="width:100%;margin:0 0 6px"')}${L.map(c => { const h = c.group !== g ? `<div class="dGrp">${esc(c.group)}</div>` : ''; g = c.group; return `${h}<a href="#" class="dChip st-${c.st}" data-go="${link(c)}" title="${esc(c.label)}"><span class="dNm">${esc(c.label)}${c.where ? ` <span class="lim">${c.where}</span>` : ''}</span><span class="dVal">${ratio(c)}</span></a>`; }).join('')}<p class="note">Ratio = demand / capacity. Click a check to see it worked.</p></div>`;
  }
  function split() {
    const s = A.$('split'), m = A.$('main'), ip = A.$('inputPanel'); const set = v => { A.ui.split = v; if (v) m.style.setProperty('--gsIn', v.toFixed(4)); else m.style.removeProperty('--gsIn'); };
    if (A.ui.split > 0.1 && A.ui.split < 0.8) set(A.ui.split); const base = () => { const d = A.$('dash'), w = getComputedStyle(d).display === 'none' ? 0 : d.offsetWidth; return m.clientWidth - w; };
    const px = w => set(Math.min(Math.max(w, 300), Math.max(300, base() - 480)) / base()); let g = null;
    s.addEventListener('pointerdown', e => { g = { x: e.clientX, w: ip.offsetWidth }; s.setPointerCapture(e.pointerId); s.classList.add('drag'); e.preventDefault(); }); s.addEventListener('pointermove', e => { if (g) px(g.w + e.clientX - g.x); });
    const end = () => { if (!g) return; g = null; s.classList.remove('drag'); A.saveUi(); window.dispatchEvent(new Event('resize')); }; s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
    s.addEventListener('dblclick', () => { set(0); A.saveUi(); }); s.addEventListener('keydown', e => { const k = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (k) { px(ip.offsetWidth + k); A.saveUi(); e.preventDefault(); } });
  }
  A.on('ready', () => { split(); A.$('dash').addEventListener('click', e => { if (e.target.id === 'dashT') { A.ui.coll = !A.ui.coll; A.saveUi(); draw(); } }); });
  A.on('project', draw); A.on('change', draw);
  window.GRSDash = { link, ratio };
})();
