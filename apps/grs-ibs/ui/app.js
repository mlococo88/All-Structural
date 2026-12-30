/* apps/grs-ibs/ui/app.js — the page controller (window.GRSApp), as apps/crane-pick/ui/app.js. One project P (engine/model.js), autosaved to
   grsibs.project.current on every change; Undo / Redo = whole-project snapshots (shared/projects.js). The other ui/*.js files register
   their tabs (inTab, outTab) and change the project only through update(). Events: 'project' (another project, or an undo / redo),
   'change' (one input changed), 'tab'. res = the design (engine/run.js), worked once per change; null with resErr when it cannot be. */
(function () {
  'use strict';
  const M = window.GRSModel, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = (() => { try { const k = 'grsibs.probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();
  const LS = store || { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 };
  let P = M.newProject(), openName = '', H = null, autoFailed = false, R = null, RE = '', fresh = false;
  const ui = { itab: 'proj', otab: 'sum', iab: 0, oab: 0 };
  try { Object.assign(ui, JSON.parse((store && store.getItem(M.KEYS.ui)) || '{}')); } catch (e) { /* defaults */ }
  const saveUi = () => { try { store && store.setItem(M.KEYS.ui, JSON.stringify(ui)); } catch (e) { /* not kept */ } };
  const subs = {}, on = (ev, fn) => { (subs[ev] || (subs[ev] = [])).push(fn); }, emit = (ev, a) => (subs[ev] || []).forEach(f => { try { f(a); } catch (e) { console.error(e); } });
  const inTabs = [], outTabs = [];
  function calc() { if (fresh) return R; fresh = true; try { R = window.GRSRun.run(P); RE = ''; } catch (e) { console.error(e); R = null; RE = e.message || String(e); } return R; }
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
    document.querySelectorAll('#inTabs [data-itab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.itab === id))); document.querySelectorAll('#inPanes [data-pane]').forEach(p => { p.hidden = p.dataset.pane !== id; });
  }
  function showOTab(id) {
    if (!outTabs.some(t => t.id === id)) id = outTabs[0].id; ui.otab = id; saveUi();
    document.querySelectorAll('#tabBar [data-otab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.otab === id))); document.querySelectorAll('#out [data-opane]').forEach(p => { p.hidden = p.dataset.opane !== id; });
    refresh(); emit('tab', id);
  }
  /* go(tab, ab, step): an output tab at one of its worked steps */
  function go(tab, ab, step) {
    if (ab >= 0) { ui.oab = ab; saveUi(); } showOTab(tab); if (!step) return;
    const li = document.getElementById('st-' + step); if (!li) return; document.querySelectorAll('.steps li.hit').forEach(x => x.classList.remove('hit')); li.classList.add('hit'); li.scrollIntoView({ block: 'center' });
  }
  function start() {
    const L0 = M.load(LS); P = L0.project; try { openName = (store && store.getItem(M.KEYS.open)) || ''; } catch (e) { openName = ''; }
    if (L0.unreadable) notice('The project autosaved in this browser could not be read, so a new one is open. The old text is kept in this browser under grsibs.project.unreadable.', 'warn');
    const mk = (t, bar, host, bk, pk, show) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset[bk] = t.id; b.textContent = t.label; b.onclick = () => show(t.id); bar.appendChild(b); const p = document.createElement('div'); p.dataset[pk] = t.id; p.setAttribute('role', 'tabpanel'); p.hidden = true; host.appendChild(p); t.el = p; };
    inTabs.forEach(t => mk(t, $('inTabs'), $('inPanes'), 'itab', 'pane', showITab)); outTabs.forEach(t => mk(t, $('tabBar'), $('out'), 'otab', 'opane', showOTab));
    inTabs.concat(outTabs).forEach(t => t.build && t.build(t.el));
    if (window.SharedProjects) {
      H = SharedProjects.history({ get: () => M.inputsText(P), set: t => { P = M.normalize(JSON.parse(t)); fresh = false; autosave(); emit('project'); refresh(); bar(); } });
      if (window.SharedProjectsUI) SharedProjectsUI.undoRedo(H, { undo: $('bUndo'), redo: $('bRedo') });
    }
    document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); const [k, id, st, ab] = a.dataset.go.split('|'); if (k === 'in') showITab(id); else go(id, ab == null || ab === '' ? -1 : +ab, st); });
    emit('ready'); showITab(ui.itab); emit('project'); showOTab(ui.otab); if (H) H.reset();
    if (window.SharedPopout) { SharedPopout.tabs({ bar: $('tabBar'), tab: 'button[data-otab]', key: b => b.dataset.otab }); SharedPopout.init({ tool: 'GRS-IBS Abutment Design', keys: [M.KEYS.current], hide: '#hdr,#appFoot,#inputPanel,#dash,#split', banner: { before: $('main') } }); }
  }
  const api = { start, on, emit, update, loadProject, notice, inTab, outTab, showITab, showOTab, go, refresh, esc, $, saveUi, setOpen, pb: null,
    get P() { return P; }, get res() { return calc(); }, get resErr() { return RE; }, get ui() { return ui; }, get openName() { return openName; }, get LS() { return LS; }, get store() { return store; } };
  window.GRSApp = api;
})();
