/* shared/shoring-app.js — the page controller of the Sheet Pile Wall and Soldier Pile Wall apps (window.SharedShoringApp), as apps/grs-ibs/ui/app.js,
   with the page shell, the Project tab, the check-summary column and the splitter, laid out as the Steel Bridge app. Created 2026-12-31. The
   wall is <html data-wall="sheet" | "soldier">. One project P (shared/shoring-model.js), autosaved on every change; Undo / Redo = whole-project
   snapshots (shared/projects.js). The other shoring-*.js screen files register their tabs (inTab, outTab) and change the project only through
   update(). Events: 'project' (another project, or an undo / redo), 'change' (one input changed), 'tab'. res = the design
   (shared/shoring-design.js), worked once per change; null with resErr when it cannot be. */
(function () {
  'use strict';
  const kind = document.documentElement.dataset.wall === 'soldier' ? 'soldier' : 'sheet', M = window.SharedShoringModel.of(kind), G = window.SharedShoringDesign, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = (() => { try { const k = M.KEYS.ui + '.probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();
  const LS = store || { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 };
  let P = M.newProject(), openName = '', H = null, autoFailed = false, R = null, RE = '', fresh = false;
  const ui = { itab: 'proj', otab: 'sum', fold: {}, sub: {} };
  try { Object.assign(ui, JSON.parse((store && store.getItem(M.KEYS.ui)) || '{}')); } catch (e) { /* defaults */ }
  const saveUi = () => { try { store && store.setItem(M.KEYS.ui, JSON.stringify(ui)); } catch (e) { /* not kept */ } };
  const subs = {}, on = (ev, fn) => { (subs[ev] || (subs[ev] = [])).push(fn); }, emit = (ev, a) => (subs[ev] || []).forEach(f => { try { f(a); } catch (e) { console.error(e); } });
  const inTabs = [], outTabs = [];
  function calc() { if (fresh) return R; fresh = true; try { R = G.run(P); RE = ''; } catch (e) { console.error(e); R = null; RE = e.message || String(e); } return R; }
  /* every design section with its design: [{ i, name, open, P, r }]; r null when it cannot be worked. The ones not open are worked once per change of theirs */
  let cache = new Map(); function sections() { const c = new Map(), L = M.sections(P).map(s => { if (s.open) return Object.assign(s, { r: calc() }); const k = JSON.stringify(s.P); let r = cache.get(k); if (r === undefined) { try { r = G.run(s.P); } catch (e) { console.error(e); r = null; } } c.set(k, r); return Object.assign(s, { r }); }); cache = c; return L; }
  function section(i) { if (P.secs[i] && i !== P.at) { M.openSection(P, i); if (H) H.record(); changed('project'); } }
  function autosave() {
    if (!store) return; const ok = M.save(LS, P);
    if (!ok && !autoFailed) notice('Autosave failed: this browser\'s storage is full or blocked. Use Save or Export JSON to keep the project.', 'err');
    autoFailed = !ok; $('saveState').textContent = ok ? '' : '· autosave off';
  }
  function setOpen(n) { openName = n || ''; try { store && store.setItem(M.KEYS.open, openName); } catch (e) { /* not kept */ } }
  let barT = null; const bar = () => { clearTimeout(barT); barT = setTimeout(() => { if (api.pb) api.pb.refresh(); }, 60); };
  const byline = () => { $('byCode').textContent = P.basis === 'lrfd' ? 'AASHTO LRFD 10th Ed. (2024) · AISC 360-16' : 'Allowable stress · AISC 360-16 (ASD)'; };
  function changed(ev, a) { fresh = false; autosave(); byline(); emit(ev, a); refresh(); bar(); }
  function update(fn, k) { if (fn) fn(P); if (H) H.record(); changed('change', { kind: k || 'any' }); }
  function loadProject(p, name) { P = M.normalize(p); setOpen(name); if (H) H.reset(); changed('project'); }
  function refresh() { const t = outTabs.find(x => x.id === ui.otab); if (t && t.show) t.show(); }
  function notice(html, k, o) {
    o = o || {}; const n = document.createElement('div'); n.className = 'notice' + (k ? ' ' + k : ''); if (o.id) { const old = $(o.id); if (old) old.remove(); n.id = o.id; }
    n.innerHTML = `<div>${html}</div><div class="nBtns"><button type="button">Close</button></div>`; n.querySelector('button').onclick = () => n.remove(); $('notices').appendChild(n); return n;
  }
  const inTab = t => inTabs.push(t), outTab = t => outTabs.push(t);
  const pickTab = (L, id, bar0, bk, host, pk) => { document.querySelectorAll(`${bar0} [data-${bk}]`).forEach(b => b.setAttribute('aria-selected', String(b.dataset[bk] === id))); document.querySelectorAll(`${host} [data-${pk}]`).forEach(p => { p.hidden = p.dataset[pk] !== id; }); };
  function showITab(id) { if (!inTabs.some(t => t.id === id)) id = inTabs[0].id; ui.itab = id; saveUi(); pickTab(inTabs, id, '#inTabs', 'itab', '#inPanes', 'pane'); $('inputPanel').scrollTop = 0; }
  function showOTab(id) { if (!outTabs.some(t => t.id === id)) id = outTabs[0].id; const other = ui.otab !== id; ui.otab = id; saveUi(); pickTab(outTabs, id, '#tabBar', 'otab', '#out', 'opane'); if (other) $('out').scrollTop = 0; refresh(); emit('tab', id); }
  /* go(tab, step): an output tab at one of its worked steps */
  function go(tab, step) {
    showOTab(tab); if (!step) return; const li = $('st-' + step); if (!li) return;
    document.querySelectorAll('.steps li.hit').forEach(x => x.classList.remove('hit')); li.classList.add('hit'); li.scrollIntoView({ block: 'center' });
  }
  /* where a check is worked, or entered while it is open: 'in|tab' or 'out|tab|step' */
  const link = c => (c.id === 'gs' ? 'in|crit' : c.id === 'lag.perm' ? 'in|lag' : c.st === 'open' ? 'in|wall' : `out|${c.tab}|${c.step}`);

  /* ---------- the page ---------- */
  function shell() {
    $('app').innerHTML = `<header id="hdr"><div class="titleRow"><div><h1>${esc(M.name)}</h1><div class="byline"><span id="byCode"></span> <span id="saveState" aria-live="polite"></span></div><a class="allToolsLink" href="../../tools.html" title="Open the list of all tools">&larr; All tools</a></div>
      <div id="hdrBtns"><span id="hdrUR"><button type="button" id="bUndo" title="Undo the last input change (Ctrl+Z)" disabled>Undo</button><button type="button" id="bRedo" title="Redo (Ctrl+Y or Ctrl+Shift+Z)" disabled>Redo</button><button type="button" id="bGear" title="Load factors, resistance factors and limits" aria-label="Factors and limits">&#9881;</button></span><input type="file" id="fImport" accept=".json,application/json" hidden></div></div></header>
      <div id="main"><aside id="dash" aria-label="Check summary"></aside><aside id="inputPanel" aria-label="Inputs"><div id="secBar"></div><div class="inTabs" role="tablist" id="inTabs"></div><div id="inPanes"></div></aside>
      <div id="split" role="separator" aria-orientation="vertical" aria-label="Width of the input and output panels" tabindex="0" title="Drag to change the width of the panels; double-click to reset"></div>
      <main id="outputPanel"><div id="tabBar" role="tablist"></div><div id="issues" role="alert"></div><div id="notices" role="status" aria-live="polite"></div><div id="out"></div></main></div>
      <footer id="appFoot"><span>Units: kip, ft, ksf, in</span><span>Design aid — independent verification by a licensed engineer required</span></footer>`;
    $('bGear').onclick = () => showITab('crit');
  }
  function start() {
    shell(); const L0 = M.load(LS); P = L0.project; try { openName = (store && store.getItem(M.KEYS.open)) || ''; } catch (e) { openName = ''; }
    if (L0.unreadable) notice(`The project autosaved in this browser could not be read, so a new one is open. The old text is kept in this browser under ${M.KEYS.unreadable}.`, 'warn');
    const mk = (t, b0, host, bk, pk, show) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset[bk] = t.id; b.textContent = t.label; b.onclick = () => show(t.id); b0.appendChild(b); const p = document.createElement('div'); p.dataset[pk] = t.id; p.setAttribute('role', 'tabpanel'); p.hidden = true; host.appendChild(p); t.el = p; };
    inTabs.forEach(t => mk(t, $('inTabs'), $('inPanes'), 'itab', 'pane', showITab)); outTabs.forEach(t => mk(t, $('tabBar'), $('out'), 'otab', 'opane', showOTab)); inTabs.concat(outTabs).forEach(t => t.build && t.build(t.el));
    if (window.SharedProjects) { H = window.SharedProjects.history({ get: () => M.inputsText(P), set: t => { P = M.normalize(JSON.parse(t)); changed('project'); } }); if (window.SharedProjectsUI) window.SharedProjectsUI.undoRedo(H, { undo: $('bUndo'), redo: $('bRedo') }); }
    document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); const [k, id, st, i] = a.dataset.go.split('|'); if (i) section(+i); if (k === 'in') showITab(id); else go(id, st); });
    byline(); emit('ready'); showITab(ui.itab); emit('project'); showOTab(ui.otab); if (H) H.reset();
    if (window.SharedPopout) { window.SharedPopout.tabs({ bar: $('tabBar'), tab: 'button[data-otab]', key: b => b.dataset.otab }); window.SharedPopout.init({ tool: M.name, keys: [M.KEYS.current], hide: '#hdr,#appFoot,#inputPanel,#dash,#split', banner: { before: $('main') } }); }
  }
  const api = { start, on, emit, update, loadProject, sections, section, notice, inTab, outTab, showITab, showOTab, go, link, refresh, esc, $, saveUi, setOpen, pb: null, M, kind,
    get P() { return P; }, get res() { return calc(); }, get resErr() { return RE; }, get ui() { return ui; }, get openName() { return openName; }, get LS() { return LS; }, get store() { return store; } };
  window.SharedShoringApp = api;

  /* ---------- the Project tab: "Save and open" (shared/projects-ui.js projectBar, with cloud sync), title block, notes ---------- */
  const TB = [['name', 'Project'], ['number', 'Project no.'], ['location', 'Location'], ['client', 'Client / owner'], ['by', 'Prepared by'], ['checker', 'Checked by'], ['date', 'Date'], ['rev', 'Revision']]; let el = null;
  /* the saved-project list of each app and its Cloud sync (the home page repeats them: shared/project-registry.js) */
  const LIST = {
    sheet: { key: 'spwall.projects.v1', cloud: { tool: 'sheet-pile-wall', label: 'Sheet Pile Wall Design', space: 1, toFile: i => M.toFile(i), fromFile: f => M.fromFile(f).project } },
    soldier: { key: 'soldierwall.projects.v1', cloud: { tool: 'soldier-pile-wall', label: 'Soldier Pile Wall Design', space: 1, toFile: i => M.toFile(i), fromFile: f => M.fromFile(f).project } }
  }[kind];
  function exportJSON(name) { window.SharedProjectsUI.download(String(name || P.title.name || M.cloud).replace(/[^\w.-]+/g, '_') + `.${M.ext}.json`, JSON.stringify(M.toFile(P), null, 1)); }
  function onImport(e) {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; const r = new FileReader();
    r.onload = () => { let q; try { q = M.fromFile(JSON.parse(String(r.result))); } catch (x) { notice('Import JSON: ' + esc(x.message) + '. Nothing was changed.', 'err'); return; } loadProject(q.project, ''); notice(`Imported "${esc(f.name)}".`); }; r.readAsText(f);
  }
  function fill() { if (!el) return; TB.forEach(([k]) => { const i = el.querySelector('#tb_' + k); if (document.activeElement !== i) i.value = P.title[k] || ''; }); const n = el.querySelector('#prjNotes'); if (document.activeElement !== n) n.value = P.notes || ''; }
  inTab({ id: 'proj', label: 'Project', build: p => {
    el = p; p.innerHTML = `<div class="sec"><div class="secHead">Save and open</div><div class="secBody" id="pbHost"></div></div>
      <div class="sec"><div class="secHead">Title block</div><div class="secBody">${TB.map(([k, l]) => `<div class="fRow"><label for="tb_${k}" style="min-width:110px">${l}</label><input type="text" id="tb_${k}" data-tb="${k}"></div>`).join('')}</div></div>
      <div class="sec"><div class="secHead">Design sections</div><div class="secBody" id="secHost"></div></div>
      <div class="sec"><div class="secHead">Notes</div><div class="secBody"><textarea id="prjNotes" aria-label="Project notes"></textarea><p class="note">Printed in the Report.</p></div></div>`;
    p.addEventListener('change', e => { const t = e.target; if (t.dataset.tb) update(q => { q.title[t.dataset.tb] = t.value; }, 'title'); else if (t.id === 'prjNotes') update(q => { q.notes = t.value; }, 'notes'); else if (t.dataset.secn) { const v = t.value.trim(), q = P.secs[+t.dataset.secn]; t.value = v || q.name; if (v && v !== q.name) update(() => { q.name = v; }, 'section'); } });
    p.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.secadd) { M.addSection(P); if (H) H.record(); changed('project'); } else if (d.secdel) { M.dropSection(P, +d.secdel); if (H) H.record(); changed('project'); } else if (d.secopen) section(+d.secopen); }); $('fImport').addEventListener('change', onImport);
  } });
  /* the design sections: the list on the Project tab, and the choice above the input tabs when there is more than one */
  const worst = r => (r ? r.checks.reduce((m, c) => (c.ratio != null && c.ratio > m ? c.ratio : m), 0) : null), res = r => { const v = r ? G.verdict(r) : { c: 'fail', t: 'Not worked' }; return `<span class="st st-${v.c}">${{ pass: 'OK', fail: 'NG', open: 'Not entered' }[v.c]}</span>`; };
  function secs(renamed) {   // renamed: only the names changed, so the list is left as it is and a click or a Tab after the edit is not lost
    const L = P.secs, n = L.length, bar = $('secBar'); bar.innerHTML = n ? `<label for="secSel">Design section</label><select id="secSel">${L.map((s, i) => `<option value="${i}"${i === P.at ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''; if (n) $('secSel').onchange = e => section(+e.target.value);
    if (renamed) return; $('secHost').innerHTML = (n ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Name</th><th>Excavation, ft</th><th>Largest D/C</th><th>Result</th><th></th></tr></thead><tbody>${sections().map(s => { const w = worst(s.r); return `<tr${s.open ? ' class="sub"' : ''}><td><input type="text" data-secn="${s.i}" aria-label="Name of section ${s.i + 1}" value="${esc(s.name)}" style="width:100%;min-width:90px"></td><td class="n">${s.P.geom.H.toFixed(1)}</td><td class="n">${w == null ? '' : isFinite(w) ? w.toFixed(2) : 'none'}</td><td>${res(s.r)}</td><td>${s.open ? 'shown' : `<button type="button" data-secopen="${s.i}">Open</button>`} <button type="button" data-secdel="${s.i}">Remove</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">One design section. Add another where the depth, the soil or the loads change along the wall.</p>')
      + `<div class="rowBtns"><button type="button" data-secadd="1">Add a section</button></div>${n ? '<p class="note">Each section has its own excavation, soil, loads, wall, supports and lagging. The design basis, the load and resistance factors, the steel loss, the connections switch, the title block and the notes are the same for all. The step from one section to the next, and corners, are not worked.</p>' : '<p class="note">The new one starts as a copy of this one.</p>'}`;
  }
  on('project', () => { fill(); secs(); }); on('change', a => secs(a && a.kind === 'section'));
  on('ready', () => {
    const SP = window.SharedProjects, UI = window.SharedProjectsUI; if (!SP || !UI) return; const ms = SP.mapStore(LS, LIST.key, { time: i => i && i.savedAt || null, sort: 'saved' });
    const cloud = store && window.SharedGitHubSync ? { cloud: LIST.cloud } : {};
    api.pb = UI.projectBar(Object.assign({ store: ms, storage: LS, label: M.name, id: 'shLibDlg', omit: ['savedAt'], askUnsaved: 'always', getState: () => P, save: n => { const it = M.copy(P); it.savedAt = new Date().toISOString(); const r = ms.save(n, it); if (r.ok) setOpen(n); return r; },
      open: n => { const it = ms.get(n); if (!it) return false; loadProject(it, n); return true; }, current: () => openName, setCurrent: n => setOpen(n), displayName: () => P.title.name, newProject: () => loadProject(M.newProject(), ''), exportFile: n => exportJSON(n), importFile: () => $('fImport').click(),
      header: $('hdrBtns'), chipBefore: $('hdrUR'), card: true, headerSave: false, chipClick: () => { showITab('proj'); const c = api.pb && api.pb.el.card; if (c && c.isConnected) c.scrollIntoView({ block: 'nearest' }); }, chipHint: 'the Project tab (Save and open)' }, cloud));
    api.pb.mount($('pbHost'));
  });

  /* ---------- the check-summary column and the splitter (as apps/steel-bridge/ui/dash.js) ---------- */
  const ratio = c => (c.ratio == null ? (c.st === 'open' ? 'enter' : c.ok ? 'OK' : 'NG') : isFinite(c.ratio) ? c.ratio.toFixed(2) : 'NG');
  function dash() {
    const r = calc(); $('issues').innerHTML = r && r.issues.length ? `<div class="alert err"><b>The inputs do not agree, so the results are not valid yet.</b> ${r.issues.map(esc).join(' ')}</div>` : ''; if (r && r.cautions.length) $('issues').innerHTML += `<div class="alert warn"><b>Check this.</b> ${r.cautions.map(esc).join(' ')}</div>`;
    const d = $('dash'), coll = !!ui.coll; document.body.classList.toggle('dashColl', coll); const head = `<div class="dHead"><button type="button" id="dashT" aria-expanded="${!coll}" title="${coll ? 'Show' : 'Shrink'} the check summary">${coll ? '»' : '«'}</button><h2>Check summary</h2></div>`;
    if (!r) { d.innerHTML = head + `<div class="dBody"><div class="alert err">Not worked: ${esc(RE)}</div></div>`; return; } const v = G.verdict(r); let g = '';
    d.innerHTML = head + `<div class="dBody"><div class="verd ${v.c}" style="font-size:9pt;padding:5px 8px">${esc(v.t)}</div>${P.secs.length ? `<div class="dGrp">${esc(P.secs[P.at].name)} is shown. The others</div>${sections().filter(s => !s.open).map(s => { const q = s.r ? G.verdict(s.r) : { c: 'fail', t: 'Not worked' }, w = worst(s.r); return `<a href="#" class="dChip st-${q.c}" data-go="out|sum||${s.i}" title="${esc(q.t)}"><span class="dNm">${esc(s.name)}</span><span class="dVal">${w == null || q.c === 'fail' && w <= 1 ? 'NG' : isFinite(w) ? w.toFixed(2) : 'NG'}</span></a>`; }).join('')}` : ''}${api.sizeButton ? api.sizeButton(r, 'width:100%;margin:0 0 6px') : ''}${G.rows(r).map(c => { const h = c.group !== g ? `<div class="dGrp">${esc(c.group)}</div>` : ''; g = c.group; return `${h}<a href="#" class="dChip st-${c.st}" data-go="${link(c)}" title="${esc(c.label)}"><span class="dNm">${esc(c.label)}</span><span class="dVal">${ratio(c)}</span></a>`; }).join('')}<p class="note">Ratio = demand / capacity. Click a check to see it worked.</p></div>`;
  }
  function split() {
    const s = $('split'), m = $('main'), ip = $('inputPanel'), set = v => { ui.split = v; if (v) m.style.setProperty('--gsIn', v.toFixed(4)); else m.style.removeProperty('--gsIn'); }; if (ui.split > 0.1 && ui.split < 0.8) set(ui.split);
    const base = () => { const d = $('dash'), w = getComputedStyle(d).display === 'none' ? 0 : d.offsetWidth; return m.clientWidth - w; }, px = w => set(Math.min(Math.max(w, 300), Math.max(300, base() - 480)) / base()); let g = null;
    s.addEventListener('pointerdown', e => { g = { x: e.clientX, w: ip.offsetWidth }; s.setPointerCapture(e.pointerId); s.classList.add('drag'); e.preventDefault(); }); s.addEventListener('pointermove', e => { if (g) px(g.w + e.clientX - g.x); });
    const end = () => { if (!g) return; g = null; s.classList.remove('drag'); saveUi(); window.dispatchEvent(new Event('resize')); }; s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
    s.addEventListener('dblclick', () => { set(0); saveUi(); }); s.addEventListener('keydown', e => { const k = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (k) { px(ip.offsetWidth + k); saveUi(); e.preventDefault(); } });
  }
  on('ready', () => { split(); $('dash').addEventListener('click', e => { if (e.target.id === 'dashT') { ui.coll = !ui.coll; saveUi(); dash(); } }); }); on('project', dash); on('change', dash); api.ratio = ratio;
})();
