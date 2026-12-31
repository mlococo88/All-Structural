/* apps/steel-connection/ui/app.js — the page controller (window.SCApp), as apps/grs-ibs/ui/app.js. One project P (engine/model.js), autosaved to
   stconn.project.current on every change; Undo / Redo = whole-project snapshots (shared/projects.js). The other ui/*.js files register
   their tabs (inTab, outTab) and change the project only through update(). Events: 'project' (another project, or an undo / redo),
   'change' (one input changed), 'con' (another connection opened), 'tab'. res = the design of every connection (engine/run.js), worked once
   per change; ci, con, d = the place, the inputs and the design of the open connection. */
(function () {
  'use strict';
  const M = window.SCModel, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = (() => { try { const k = 'stconn.probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();
  const LS = store || { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 };
  let P = M.newProject(), openName = '', H = null, autoFailed = false, R = null, fresh = false;
  const ui = { itab: 'proj', otab: 'sum', con: 0 };
  try { Object.assign(ui, JSON.parse((store && store.getItem(M.KEYS.ui)) || '{}')); } catch (e) { /* defaults */ }
  const saveUi = () => { try { store && store.setItem(M.KEYS.ui, JSON.stringify(ui)); } catch (e) { /* not kept */ } };
  const subs = {}, on = (ev, fn) => { (subs[ev] || (subs[ev] = [])).push(fn); }, emit = (ev, a) => (subs[ev] || []).forEach(f => { try { f(a); } catch (e) { console.error(e); } });
  const inTabs = [], outTabs = [];
  /* one connection is worked again only when its own inputs or the method changed */
  let kept = new Map();
  const status = L => (L.some(d => d.status === 'fail') ? 'fail' : L.some(d => d.status === 'open') ? 'open' : 'pass');
  function calc() {
    if (fresh) return R; fresh = true;
    const next = new Map(), conns = P.conns.map(c => { const k = P.method + JSON.stringify(c), d = kept.get(k) || window.SCRun.design(M.copy(c), P.method); next.set(k, d); return d; }); kept = next; R = { P, conns, status: status(conns) }; return R;
  }
  const ci = () => Math.max(0, Math.min(ui.con | 0, P.conns.length - 1));
  function setCon(i) { ui.con = i; saveUi(); emit('con'); refresh(); }
  function autosave() {
    if (!store) return; const ok = M.save(LS, P);
    if (!ok && !autoFailed) notice('Autosave failed: this browser\'s storage is full or blocked. Use Save or Export JSON to keep the project.', 'err');
    autoFailed = !ok; $('saveState').textContent = ok ? '' : '· autosave off';
  }
  function setOpen(n) { openName = n || ''; try { store && store.setItem(M.KEYS.open, openName); } catch (e) { /* not kept */ } }
  let barT = null; const bar = () => { clearTimeout(barT); barT = setTimeout(() => { if (api.pb) api.pb.refresh(); }, 60); };
  function update(fn, kind) { if (fn) fn(P); fresh = false; autosave(); if (H) H.record(); emit('change', { kind: kind || 'any' }); refresh(); bar(); }
  function loadProject(p, name) { P = M.normalize(p); fresh = false; setOpen(name); autosave(); if (H) H.reset(); emit('project'); refresh(); bar(); }
  function refresh() { const t = outTabs.find(x => x.id === ui.otab); if (t && t.show) t.show(); }
  function notice(html, kind, o) {
    o = o || {}; const n = document.createElement('div'); n.className = 'notice' + (kind ? ' ' + kind : '');
    if (o.id) { const old = $(o.id); if (old) old.remove(); n.id = o.id; }
    n.innerHTML = `<div>${html}</div><div class="nBtns">${(o.buttons || []).map((b, i) => `<button type="button" data-nb="${i}">${esc(b.label)}</button>`).join('')}<button type="button" data-nb="x">Close</button></div>`;
    n.addEventListener('click', e => { const b = e.target.closest('[data-nb]'); if (!b) return; const bb = b.dataset.nb === 'x' ? null : o.buttons[+b.dataset.nb]; n.remove(); if (bb && bb.run) bb.run(); if (!bb && o.onClose) o.onClose(); });
    $('notices').appendChild(n); return n;
  }
  const inTab = t => inTabs.push(t), outTab = t => outTabs.push(t);
  function showITab(id) {
    if (!inTabs.some(t => t.id === id)) id = inTabs[0].id; ui.itab = id; saveUi();
    document.querySelectorAll('#inTabs [data-itab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.itab === id))); document.querySelectorAll('#inPanes [data-pane]').forEach(p => { p.hidden = p.dataset.pane !== id; }); emit('itab', id);
  }
  function showOTab(id) {
    if (!outTabs.some(t => t.id === id)) id = outTabs[0].id; ui.otab = id; saveUi();
    document.querySelectorAll('#tabBar [data-otab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.otab === id))); document.querySelectorAll('#out [data-opane]').forEach(p => { p.hidden = p.dataset.opane !== id; });
    refresh(); emit('tab', id);
  }
  /* go(tab, con, step): an output tab, of connection con (0…; -1 = the open one), at one of its worked steps */
  function go(tab, con, step) {
    if (con >= 0 && con !== ci()) setCon(con); showOTab(tab); if (!step) return;
    const li = document.querySelector(`#out [data-opane="${tab}"] [id="st-${step}"]`); if (!li) return; document.querySelectorAll('.steps li.hit').forEach(x => x.classList.remove('hit')); li.classList.add('hit'); li.scrollIntoView({ block: 'center' });
  }
  function start() {
    const L0 = M.loadCur(LS); P = L0.project; try { openName = (store && store.getItem(M.KEYS.open)) || ''; } catch (e) { openName = ''; }
    if (L0.unreadable) notice('The project autosaved in this browser could not be read, so a new one is open. The old text is kept in this browser under stconn.project.unreadable.', 'warn');
    const mk = (t, bar, host, bk, pk, show) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset[bk] = t.id; b.textContent = t.label; b.onclick = () => show(t.id); bar.appendChild(b); const p = document.createElement('div'); p.dataset[pk] = t.id; p.setAttribute('role', 'tabpanel'); p.hidden = true; host.appendChild(p); t.el = p; };
    inTabs.forEach(t => mk(t, $('inTabs'), $('inPanes'), 'itab', 'pane', showITab)); outTabs.forEach(t => mk(t, $('tabBar'), $('out'), 'otab', 'opane', showOTab));
    inTabs.concat(outTabs).forEach(t => t.build && t.build(t.el));
    if (window.SharedProjects) {
      H = SharedProjects.history({ get: () => M.inputsText(P), set: t => { P = M.normalize(JSON.parse(t)); fresh = false; autosave(); emit('project'); refresh(); bar(); } });
      if (window.SharedProjectsUI) SharedProjectsUI.undoRedo(H, { undo: $('bUndo'), redo: $('bRedo') });
    }
    document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); const [k, id, st, ab] = a.dataset.go.split('|'); if (k === 'in') showITab(id); else go(id, ab == null || ab === '' ? -1 : +ab, st); });
    emit('ready'); showITab(ui.itab); emit('project'); showOTab(ui.otab); if (H) H.reset();
    if (window.SharedPopout) { SharedPopout.tabs({ bar: $('tabBar'), tab: 'button[data-otab]', key: b => b.dataset.otab }); SharedPopout.init({ tool: 'Steel Connection Design', keys: [M.KEYS.current], hide: '#hdr,#appFoot,#inputPanel,#dash,#split', banner: { before: $('main') } }); }
  }
  const api = { start, on, emit, update, loadProject, notice, inTab, outTab, showITab, showOTab, go, refresh, esc, $, saveUi, setOpen, pb: null,
    get P() { return P; }, get res() { return calc(); }, get ci() { return ci(); }, get con() { return P.conns[ci()]; }, get d() { return calc().conns[ci()]; }, setCon, get ui() { return ui; }, get openName() { return openName; }, get LS() { return LS; }, get store() { return store; } };
  window.SCApp = api;
})();
