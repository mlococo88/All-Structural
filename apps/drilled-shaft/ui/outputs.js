/* apps/drilled-shaft/ui/outputs.js — the output tabs of the Drilled Shaft app: Summary, the calculation tabs (the cards of report/builders.js with every step
   worked), Report, Drawings, Nomenclature, and the "Find sizes that pass" dialog, as apps/mse-wall/ui/outputs.js: laid out as the Steel Bridge app
   (foldable cards, sub-tabs). Browser only; display only. Created 2027-01-01. */
(function () {
  'use strict';
  const A = window.DSApp, M = A.M, B = window.DSReport, G = window.DSRun, DR = window.DSDraw, NT = window.DSNotes, SS = window.SharedSteps, esc = A.esc;
  const sb = h => h.replace(/([A-Za-zα-ωΦ]\d?)_([A-Za-z0-9]+)\b/g, '$1<sub>$2</sub>'), subs = t => sb(esc(t)), links = t => subs(t).replace(/\[\[tab:(\w+):(\w+)\|([^\]]+)\]\]/g, '<a href="#" data-go="$1|$2">$3</a>'), noteOf = t => subs(SS.noteText(t)).replace(/Worked: §([\w.]+\w)/g, (m, k) => `<a href="#" data-go="out|${B.tabOf(k)}|${k}">Its worked steps</a>`);
  const step = s => `<li id="st-${esc(s.id)}"${s.ok === false ? ' class="ng"' : ''}><div class="lbl">${subs(s.label)}${s.ref ? `<span class="ref">${subs(s.ref)}</span>` : ''}</div><div class="eq">${SS.line(s, true)}${s.ok === undefined ? '' : ` <span class="st st-${s.ok ? 'pass' : 'fail'}">${s.ok ? 'OK' : 'NG'}</span>`}</div>${s.note ? `<div class="nt">${noteOf(s.note)}</div>` : ''}</li>`;
  const cell = (q, t) => { const o = q && typeof q === 'object' ? q : { t: q }, s = { ok: 'pass', ng: 'fail', hi: 'open' }[o.cls], x = o.h != null ? o.h : subs(o.t); return `<${t}${o.n ? ' class="n"' : ''}>${s && o.t !== '' ? `<span class="st st-${s}">${x}</span>` : x}</${t}>`; };
  const table = q => `${q.caption ? `<p class="note">${subs(q.caption)}</p>` : ''}<div class="tscroll"><table class="tbl"><thead><tr>${q.head.map(h => cell(h, 'th')).join('')}</tr></thead><tbody>${q.rows.map(r => `<tr>${(Array.isArray(r) ? r : r.cells).map(x => cell(x, 'td')).join('')}</tr>`).join('')}</tbody></table></div>`;
  const kv = rows => `<div class="kv">${rows.map(r => `<div><span>${subs(r[0])}</span><span>${r[2] ? `<a href="#" data-go="out|${B.tabOf(r[2])}|${r[2]}">${esc(r[1])}</a>` : esc(r[1])}</span></div>`).join('')}</div>`;
  const item = q => (q.type === 'steps' ? `<ul class="steps">${q.steps.map(step).join('')}</ul>` : q.type === 'table' ? table(q) : q.type === 'figure' ? `<div class="fig">${q.svg}</div>` : q.type === 'kv' ? kv(q.rows) : `<p class="note${q.warn ? ' warn' : ''}">${links(q.text)}</p>`);
  /* a card folds on a click on its header; the folded cards are kept per tab and title (numbers left out) in the page's ui key */
  const fkey = (tab, t) => `${tab}|${t.replace(/-?\d[\d.,]*/g, '#').slice(0, 100)}`, card = (tab, title, body, o) => { o = o || {}; const k = fkey(tab, title), c = !!A.ui.fold[k]; return `<section class="sec${c ? ' secCol' : ''}" data-fk="${esc(k)}"${o.sub ? ` data-sub="${esc(o.sub)}"` : ''}><div class="secHead" role="button" tabindex="0" aria-expanded="${!c}"><span>${esc(title)}</span>${o.x || ''}</div><div class="secBody">${body}</div></section>`; };
  const cardOf = (tab, k) => card(tab, k.title, /^as-/.test(k.id) ? `<ul class="notes">${k.items.map(q => `<li>${noteOf(q.text)}</li>`).join('')}</ul>` : k.items.map(item).join(''), { sub: k.sub });
  function fold(s, on) { const k = s.dataset.fk; s.classList.toggle('secCol', on); s.querySelector('.secHead').setAttribute('aria-expanded', String(!on)); if (on) A.ui.fold[k] = 1; else delete A.ui.fold[k]; A.saveUi(); }
  const err = () => `<div class="alert err">The design could not be worked with these inputs: ${esc(A.resErr)}</div>`, stop = r => `<div class="alert err"><b>Nothing is worked until these inputs are right.</b><ul class="notes">${r.issues.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  A.on('ready', () => { const o = A.$('out'), t = e => { const h = e.target.closest('.secHead'); if (h && h.closest('section.sec[data-fk]') && !e.target.closest('a,button,input,select,label')) { fold(h.parentElement, !h.parentElement.classList.contains('secCol')); return true; } return false; }; o.addEventListener('click', t); o.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('secHead') && t(e)) e.preventDefault(); }); });

  function tab(id, label, draw) { let el = null, last = null; A.outTab({ id, label, build: p => { el = p; }, show: () => { const r = A.res; if (!r) { el.innerHTML = err(); last = null; return; } if (r === last) return; last = r; if (r.issues.length && id !== 'nom') { el.innerHTML = stop(r); return; } draw(el, r); } }); }
  /* sub-tabs (shared/subtabs.js): one set for each calculation tab, by the cards' data-sub; the sub-tab last used is kept in the page's ui key */
  const SUBS = {};
  function subtabs(id, el, list) {
    const S = SUBS[id] || (SUBS[id] = {}); S[id] = list.map(s => [s, [`[data-sub="${s}"]`]]); if (S.on || !window.SharedSubtabs) { if (S.on) S.on.apply(); return; }
    S.on = window.SharedSubtabs.init({ out: el, tab: () => id, SUB: S, key: id, store: { getItem: () => JSON.stringify(A.ui.sub), setItem: (k, v) => { A.ui.sub[id] = JSON.parse(v)[id]; A.saveUi(); } }, open: s => { if (s.classList.contains('secCol')) fold(s, false); }, fail: '.st-fail,li.ng' });
  }

  /* ---------- Summary ---------- */
  function sum(el, r) {
    const V = G.verdict(r), rows = G.rows(r); let g = '';
    el.innerHTML = `<div class="verd ${V.c}"><b>${esc(V.t)}</b> ${button(r)}</div>${r.remarks.map(t => `<div class="alert">${subs(t)}</div>`).join('')}` + card('sum', 'Checks', `<div class="tscroll"><table class="tbl"><thead><tr><th>Check</th><th>Demand / capacity</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(c => { const h = c.group !== g ? `<tr class="sub"><td colspan="4">${esc(c.group)}</td></tr>` : ''; g = c.group; return `${h}<tr><td>${esc(c.label)}</td><td class="n">${c.ratio == null ? '' : isFinite(c.ratio) ? c.ratio.toFixed(2) : 'no capacity'}</td><td><span class="st st-${c.st}">${{ pass: 'OK', fail: 'NG', open: 'Not entered' }[c.st]}</span></td><td><a href="#" class="wk" data-go="${A.link(c)}">${/^in/.test(A.link(c)) ? 'enter' : 'worked'}</a></td></tr>`; }).join('')}</tbody></table></div>`)
      + card('sum', 'Main dimensions and loads', kv(B.summary(r)[1].items[0].rows)) + card('sum', 'Elevation', `<div class="fig">${DR.figElevation(r)}</div>`, { x: '<a href="#" data-go="out|dwg">Drawings</a>' }) + (r.L.act.length ? card('sum', 'Deflection, moment and shear', `<div class="fig">${DR.figLateral(r)}</div>`, { x: '<a href="#" data-go="out|lateral">Worked</a>' }) : '') + card('sum', 'Axial load and moment in the concrete shaft', `<div class="fig">${DR.figPM(r)}</div>`, { x: '<a href="#" data-go="out|struct">Worked</a>' }) + card('sum', 'Basis of design', `<ul class="notes">${NT.of(r.P).basis.map(t => `<li>${subs(t)}</li>`).join('')}</ul>`);
  }
  tab('sum', 'Summary', sum);
  const IN = { axial: [['shaft', 'Shaft'], ['soil', 'Soil'], ['load', 'Loads'], ['crit', 'Factors']], group: [['group', 'Group'], ['soil', 'Soil']], settle: [['soil', 'Soil'], ['load', 'Loads']], lateral: [['load', 'Loads'], ['soil', 'Soil'], ['crit', 'Factors']], struct: [['bars', 'Reinforcement'], ['load', 'Loads']] };
  B.TABS.forEach(([id, label]) => tab(id, label, (el, r) => { const C = B.cards(r, id); el.innerHTML = `<p class="note">Inputs: ${IN[id].map(([k, l]) => `<a href="#" data-go="in|${k}">${l}</a>`).join(', ')}.</p>${C.map(k => cardOf(id, k)).join('')}`; const S = [...new Set(C.map(k => k.sub).filter(Boolean))]; subtabs(id, el, S.length > 2 ? S : []); }));

  /* ---------- Report, Drawings, Nomenclature (the 3D view registers itself between: ui/view3d.js) ---------- */
  let view = null; const closed = new Set(), fname = () => String(A.P.title.name || 'drilled-shaft').replace(/[^\w.-]+/g, '_');
  function report() {
    tab('rpt', 'Report', (el, r) => { const m = B.model(r); el.innerHTML = '<div class="rp-host"></div>'; const h = el.firstChild; view = window.SharedReport.mount(h, m, { closed, spy: true, onGoto: name => { const [k, id] = String(name).split(':'); if (k === 'in') A.showITab(id); else A.showOTab(id || k); } }); if (window.SharedReportPdf) window.SharedReportPdf.attach(h, m, { file: `${fname()}-report` }); });
  }
  function drawings() {
    const S = window.SharedDxf; let el = null, last = null, key = '', D = null;
    function draw() {
      const r = A.res; if (!r || r.issues.length) { el.innerHTML = r ? stop(r) : err(); last = null; return; } const u = A.ui.dwg || (A.ui.dwg = { paper: 'D', sheet: 'elev' }), k = u.paper + u.sheet; if (r === last && k === key) return; if (r !== last || !D || D.paper !== u.paper) { D = DR.build(r, { paper: u.paper }); D.paper = u.paper; } last = r; key = k; const sh = D.sheets, cur = sh.find(s => s.id === u.sheet) || sh[0];
      el.innerHTML = card('dwg', `Design layout drawings: ${sh.length} sheets`, `<div class="dwg-bar"><label for="dwP">Paper</label><select id="dwP"><option value="D">D, 34 × 22 in</option><option value="B">B, 17 × 11 in</option></select><label for="dwS">Sheet</label><select id="dwS">${sh.map(s => `<option value="${s.id}">${s.n}. ${esc(s.title)}</option>`).join('')}</select><button type="button" class="primary" id="dwX">Download DXF</button><button type="button" id="dw1">Print sheet</button><button type="button" id="dwA">Print all sheets</button></div>
        <div id="dwV"></div><p class="note">Scale: ${esc(cur.scale)}. Values: ${cur.links.map(l => `<a href="#" data-go="${l[0]}|${l[1]}">${esc(l[2])}</a>`).join(', ')}.</p><p class="note">${NT.of(r.P).drawings.filter(Boolean).map(esc).join(' ')} One DXF file (AutoCAD R12, model space, full size in inches) holds every sheet at its plot scale, side by side. ${esc(S.PRINT_NOTE)}${u.paper === 'D' ? ' Paper D prints at half size on 11 × 17.' : ''}</p>`);
      const $ = q => el.querySelector(q); $('#dwP').value = u.paper; $('#dwS').value = cur.id; S.viewer($('#dwV'), S.sheetSVG(D.D, cur), { height: '66vh', nav: { list: sh, cur: cur.id, go: id => { u.sheet = id; A.saveUi(); draw(); } } });
      $('#dwP').onchange = e => { u.paper = e.target.value; A.saveUi(); draw(); }; $('#dwS').onchange = e => { u.sheet = e.target.value; A.saveUi(); draw(); };
      $('#dwX').onclick = () => { const t = D.D.toDXF(), v = S.validate(t); if (!v.ok) { A.notice('The DXF file failed its own check and was not saved: ' + esc(v.errors.slice(0, 3).join('; ')), 'err'); return; } S.download(t, `${fname()}-drilled-shaft.dxf`); };
      const pr = L => { const q = S.printSheets(L.map(s => ({ svg: S.sheetSVG(D.D, s), title: s.title }))); if (q && q.warn) A.notice(esc(q.warn), 'warn'); }; $('#dw1').onclick = () => pr([cur]); $('#dwA').onclick = () => pr(sh);
    }
    A.outTab({ id: 'dwg', label: 'Drawings', build: p => { el = p; }, show: draw });
  }
  const nomen = () => tab('nom', 'Nomenclature', (el, r) => { el.innerHTML = card('nom', 'Symbols', table({ head: ['Symbol', 'Meaning', 'Unit'], rows: NT.symbols(r.P).map(q => [{ h: SS.toHTML(q[0]) }, q[1], q[2]]) })); });

  /* ---------- "Find sizes that pass" (engine/size.js): applied only on Apply, in one Undo step ---------- */
  let dlg = null, Z = null;
  function button(r, style) { return r && !r.issues.length && r.checks.some(c => c.st === 'fail') ? `<button type="button" data-size${style ? ` style="${style}"` : ''}>Find sizes that pass</button>` : ''; } A.sizeButton = button;
  function open() {
    try { Z = window.DSSize.size(A.P); } catch (e) { console.error(e); A.notice('The sizes could not be worked with these inputs: ' + esc(e.message || e), 'err', { id: 'szNo' }); return; } if (Z.issues) return;
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'hoDlg'; dlg.id = 'szDlg'; dlg.setAttribute('aria-label', 'Sizes that pass'); document.body.appendChild(dlg); dlg.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && b.dataset.act === 'apply') apply(); if (b || e.target.closest('[data-go]')) dlg.close(); }); }
    const val = (c, v) => `${/size$/.test(c.path) ? '#' : ''}${typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 3 }) : esc(v)}${c.unit ? ' ' + c.unit : ''}`, no = Z.left, en = Z.res.checks.filter(c => c.st === 'open'), n = Z.changes.length, go = c => { const q = A.res.checks.find(x => x.id === c.id); return q ? A.link(q) : 'out|sum'; }, w = c => esc(`${c.group}: ${c.label}`);
    dlg.innerHTML = `<div class="hoHead"><b>Sizes that pass</b><span class="note">Nothing changes until you click Apply.</span></div><div class="hoBody">${n ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Size</th><th>Now</th><th>New</th><th>Why</th></tr></thead><tbody>${Z.changes.map(c => `<tr><td>${esc(c.label)}</td><td class="n">${val(c, c.from)}</td><td class="n"><b>${val(c, c.to)}</b></td><td>${esc(c.why)}</td></tr>`).join('')}</tbody></table></div>` : '<p>No size here makes the remaining checks pass.</p>'}
      ${no.length ? `<h4>Still not met</h4><ul class="notes">${no.map(c => `<li>${w(c)}. <a href="#" data-go="${go(c)}">Show</a></li>`).join('')}</ul>` : `<p><b>${n ? 'With these sizes, every' : 'Every'} worked check is met.</b></p>`}${en.length ? `<h4>Still to enter</h4><ul class="notes">${en.map(c => `<li>${w(c)}</li>`).join('')}</ul>` : ''}
      <p class="note">Each trial is the full design, with the same checks as the tabs. It keeps the diameter if it can, and goes up in steps of 0.5 ft if it must. It finds the shortest shaft in steps of 1 ft, then the least bars and hoops, so a size can also get smaller than it is now. The soil, the loads and the factors are not changed.</p></div>
      <div class="hoFoot"><button type="button" data-act="cancel">${n ? 'Cancel' : 'Close'}</button>${n ? '<button type="button" class="primary" data-act="apply">Apply</button>' : ''}</div>`; dlg.showModal();
  }
  function apply() { const c = Z.changes; A.update(P => c.forEach(q => M.set(P, q.path, q.to)), 'size'); A.notice(`Applied: ${c.length} size${c.length > 1 ? 's' : ''} changed. Undo brings the earlier ones back.`, '', { id: 'szOk' }); }
  document.addEventListener('click', e => { if (e.target.closest('[data-size]')) open(); });

  window.DSOutputs = { get view() { return view; } };
  if (window.DSView3d) window.DSView3d.tab(); report(); drawings(); nomen();
})();
