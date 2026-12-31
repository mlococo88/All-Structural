/* apps/steel-connection/ui/dash.js — the check-summary column at the left (screens 1200 px and wider), as the Steel Bridge app's: every connection
   with its greatest demand / capacity ratio, then every check of the open one, each linked to where it is worked; the bars that choose the open
   connection above the input and the output tabs; and the splitter between the panels. Display only. */
(function () {
  'use strict';
  const A = window.SCApp, R = window.SCRun, B = window.SCReport, esc = A.esc, f2 = v => v.toFixed(2);
  const ratio = q => (q.ratio == null ? (q.st === 'pass' ? 'OK' : 'NG') : f2(q.ratio)), link = q => `out|${q.tab}|${q.step === 'layout' ? '' : q.step}|`;
  const ALL = ['rpt', 'dwg'], NOCON = ['proj', 'cons'];   // tabs about the whole project
  const conText = d => (d.err ? 'enter' : f2(d.ratio)), cls = d => (d.status === 'open' ? 'open' : d.status);
  const mark = d => `<span class="st st-${cls(d)}">${d.err ? 'Not worked' : d.status === 'pass' ? 'OK' : 'NG'}</span>`;
  const opts = r => r.conns.map((d, i) => `<option value="${i}"${i === A.ci ? ' selected' : ''}>${esc(d.c.mark)}, ${esc(window.SCModel.KINDS[d.c.kind].short.replace(/^(?!HSS).*/, s => s.toLowerCase()))}</option>`).join('');
  function bars() {
    const r = A.res, d = A.d, i = A.$('inCon'), o = A.$('gBar'); i.hidden = NOCON.includes(A.ui.itab); o.hidden = ALL.includes(A.ui.otab);
    i.innerHTML = `<label for="icSel">Connection</label><select id="icSel" data-con>${opts(r)}</select><a href="#" data-go="in|cons">All connections</a>`;
    o.innerHTML = `<label for="ocSel">Connection</label><select id="ocSel" data-con>${opts(r)}</select><span>${esc(B.desc(d.c))}</span>${d.err ? '' : `<span>Greatest ratio <b>${f2(d.ratio)}</b></span>`}${mark(d)}`;
  }
  function draw() {
    bars(); const el = A.$('dash'), r = A.res, d = A.d, coll = !!A.ui.coll, top = (el.querySelector('.dCons') || {}).scrollTop || 0; document.body.classList.toggle('dashColl', coll);
    const head = `<div class="dHead"><button type="button" id="dashT" aria-expanded="${!coll}" title="${coll ? 'Show' : 'Shrink'} the check summary">${coll ? '»' : '«'}</button><h2>Check summary</h2></div>`, v = R.verdict(d), L = d.err ? [] : R.summary(d); let g = '';
    el.innerHTML = head + `<div class="dBody"><div class="dGrp">Connections</div><div class="dCons">${r.conns.map((q, i) => `<a href="#" class="dChip st-${cls(q)}${i === A.ci ? ' on' : ''}" data-setcon="${i}"${i === A.ci ? ' aria-current="true"' : ''} title="${esc(B.title(q.c))}, ${esc(B.desc(q.c))}"><span class="dNm">${esc(q.c.mark)} <span class="lim">${esc(window.SCModel.KINDS[q.c.kind].short)}</span></span><span class="dVal">${conText(q)}</span></a>`).join('')}</div>
      <div class="verd ${v.c}" style="font-size:9pt;padding:5px 8px"><b>${esc(d.c.mark)}.</b> ${esc(v.t)}</div>${window.SCSizeUI.button(d).replace('<button', '<button style="width:100%;margin:0 0 6px"')}${L.map(q => { const h = q.group !== g ? `<div class="dGrp">${esc(q.group)}</div>` : ''; g = q.group; return `${h}<a href="#" class="dChip st-${q.st}" data-go="${link(q)}" title="${esc(q.label)}"><span class="dNm">${esc(q.label)}</span><span class="dVal">${ratio(q)}</span></a>`; }).join('')}<p class="note">Ratio = demand / capacity. Click a check to see it worked.</p></div>`;
    const c = el.querySelector('.dCons'); if (c) c.scrollTop = top;
  }
  function split() {
    const s = A.$('split'), m = A.$('main'), ip = A.$('inputPanel'); const set = v => { A.ui.split = v; if (v) m.style.setProperty('--scIn', v.toFixed(4)); else m.style.removeProperty('--scIn'); };
    if (A.ui.split > 0.1 && A.ui.split < 0.8) set(A.ui.split); const base = () => { const d = A.$('dash'), w = getComputedStyle(d).display === 'none' ? 0 : d.offsetWidth; return m.clientWidth - w; };
    const px = w => set(Math.min(Math.max(w, 300), Math.max(300, base() - 480)) / base()); let g = null;
    s.addEventListener('pointerdown', e => { g = { x: e.clientX, w: ip.offsetWidth }; s.setPointerCapture(e.pointerId); s.classList.add('drag'); e.preventDefault(); }); s.addEventListener('pointermove', e => { if (g) px(g.w + e.clientX - g.x); });
    const end = () => { if (!g) return; g = null; s.classList.remove('drag'); A.saveUi(); window.dispatchEvent(new Event('resize')); }; s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
    s.addEventListener('dblclick', () => { set(0); A.saveUi(); }); s.addEventListener('keydown', e => { const k = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (k) { px(ip.offsetWidth + k); A.saveUi(); e.preventDefault(); } });
  }
  A.on('ready', () => { split(); A.$('dash').addEventListener('click', e => { if (e.target.id === 'dashT') { A.ui.coll = !A.ui.coll; A.saveUi(); draw(); } }); });
  document.addEventListener('click', e => { const a = e.target.closest('[data-setcon]'); if (a) { e.preventDefault(); A.setCon(+a.dataset.setcon); } });
  document.addEventListener('change', e => { if (e.target.matches && e.target.matches('select[data-con]')) A.setCon(+e.target.value); });
  ['project', 'change', 'con'].forEach(ev => A.on(ev, draw)); ['tab', 'itab'].forEach(ev => A.on(ev, bars));
  window.SCDash = { link, ratio, mark, conText };
})();
