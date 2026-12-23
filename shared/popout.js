/* shared/popout.js — output pop-out windows for the tools (window.SharedPopout). Classic script, file:// safe, no key of its own.
   OPOP (engineer 2026-12-10: "make that standard across all my apps"; the Steel Bridge app's pop-out, apps/steel-bridge/index.html
   anchor "OPOP (2026-12-10", made general). A small arrow (↗) beside each output tab name opens that tab in a new results-only window
   (<page>?popout=<tab>; any number of windows, each its own, movable to another screen). A tool with no separate output tabs gets one
   arrow for its results area. Display only: nothing here calculates.

   LOAD IT FIRST: <script src="shared/popout.js"></script> in <head>, before any other script of the page (it must be in place before
   the tool first reads or writes browser storage). Loading it in the main window changes nothing but a <style> for the arrow.

   In a pop-out window (the page opened with ?popout=<key>):
     - <html> gets the class spPop (tools hide their inputs with init({ hide }) or their own CSS under html.spPop);
     - localStorage is READ ONLY for this window: the page's writes (setItem / removeItem / clear) go to an in-memory layer of this
       window only (read back by this window, never stored, gone when the window closes or follows a change), so the tool's own code
       runs unchanged (autosave, UI keys, hand-offs, saved-project list, start-up stamps) and nothing reaches storage. Reads see the
       real storage under that layer. The Cloud sync settings (bridgeSuite.v1.githubSync*) read as absent, so the window never
       uploads, polls or writes a presence heartbeat. sessionStorage, key() and length are left as they are;
     - the page's "unsaved changes" prompt on leaving (beforeunload) is switched off, so the window can follow (reload) freely;
     - init() adds the banner ("Results window (read only) ..."), the window title, and follows the main window: a change of one of
       the tool's own keys (the `storage` event, debounced) reloads the window (default; the tool then rebuilds everything from the
       storage the main window wrote, through its own start-up code) with its scroll positions kept, or calls the tool's onChange.

   API (window.SharedPopout):
     active, tab                 true / the <key> in a pop-out window; false / null in the main window
     parse(search) -> key|null   the popout key of a location.search ('?popout=flex' -> 'flex'); keys: [A-Za-z0-9_-]{1,60}
     url(href, key)              the pop-out address of a page address (its ?query and #hash dropped)
     withTab(href, key)          the same address with another popout key (a pop-out window that switched tabs: reload keeps it)
     matcher(list)               fn(storage key) -> bool; list items: a key (string), a RegExp or a function; null key (clear) -> true
     overlay(real, { hide })     the read-only layer over a storage-like { getItem, key, length } (Node-tested)
     guard(proto, target, ov)    routes proto.getItem / setItem / removeItem / clear of `target` through ov (Node-tested)
     open(key)                   opens the pop-out window of <key> (an alert if the browser blocked it)
     button(key, label)          the arrow (<span role=button tabindex=0 class=spPopBtn data-sppop=<key>>: a span, so a tool's
                                 'tab bar button' selectors never match it); its click opens <key>
     tabs(o)                     arrows after a tab bar's tabs (main window), or picks <key>'s tab (pop-out). OPOP3 (2026-12-23, engineer:
                                 "I just want to see that tab"): the window then shows its own tab only, the tab bar hidden, the tab selected
                                 again when the page has loaded; a link of the tool that shows another tab opens it there, with "← Back to <its tab>" at the start of the banner, and a
                                 follow (reload) returns to its own tab. A key with no tab: the bar stays, a click keeps the URL in step
                                 o = { bar (element or selector), tab (selector of a tab within bar; default '[data-tab]'),
                                       key(tab) (default tab.dataset.tab), label(tab) (default its text), only(tab) (optional filter),
                                       select(key, tab) (optional; default tab.click()),
                                       current(tab) (is it the tab shown? default: class active or on, or aria-selected="true") }
     setTab(key)                 pop-out window: its address now names <key> (history.replaceState); main window: nothing
     init(o)                     pop-out window: banner, title, follow; main window: nothing. o = { tool (its name, for the banner and
                                 title), keys (the tool's own storage keys to follow: list as matcher), hide (selector list hidden in the
                                 window: the inputs and all that is not the tab: page header, summary column, warnings), css (extra CSS
                                 for the window), banner ({ before: el } | { into: el }; default first in <body>),
                                 label() (the title's first part; default the picked tab's label), scroll (selector list of the panels
                                 whose scroll is kept across a reload), onChange(key) (instead of the reload), delay (ms, default 600) }
   Tests: node tests/engine/run.mjs popout (Node: parse, url, matcher, overlay, guard); the tools' smokes (tests/smoke/popout-tools.mjs). */
(function () {
  'use strict';
  const KEY_RX = /^[A-Za-z0-9_-]{1,60}$/;
  const HIDE = [/^bridgeSuite\.v1\.githubSync(\.|$)/];   // Cloud sync settings and bookkeeping: absent in a pop-out window

  /* ---------- pure (Node-tested) ---------- */
  function parse(search) {
    const m = /[?&]popout=([^&#]*)/.exec(String(search == null ? '' : search));
    if (!m) return null;
    let k = m[1]; try { k = decodeURIComponent(k); } catch (e) { return null; }
    return KEY_RX.test(k) ? k : null;
  }
  const base = href => String(href || '').split('#')[0].split('?')[0];
  function url(href, key) { return base(href) + '?popout=' + encodeURIComponent(key); }
  function withTab(href, key) {
    const h = String(href || ''), i = h.indexOf('#'), body = i < 0 ? h : h.slice(0, i), hash = i < 0 ? '' : h.slice(i);
    if (!/[?&]popout=/.test(body)) return url(h, key);
    return body.replace(/([?&]popout=)[^&#]*/, '$1' + encodeURIComponent(key)) + hash;
  }
  function matcher(list) {
    const L = (Array.isArray(list) ? list : list == null ? [] : [list]).filter(x => x != null);
    return k => {
      if (k === null) return true;   // storage.clear() in the main window
      k = String(k);
      return L.some(x => typeof x === 'string' ? x === k : x instanceof RegExp || (x && typeof x.test === 'function') ? x.test(k) : typeof x === 'function' ? !!x(k) : false);
    };
  }
  /* overlay(real, o): reads go to the layer first (a value, or null = removed here), then (unless hidden) to `real`; writes go to the
     layer only. forget(k): drop the layer's entry (k null: all), so a change made by the main window is seen again. */
  function overlay(real, o) {
    const m = new Map(), hidden = matcher((o && o.hide) || []);
    const own = k => k !== null && hidden(k);
    return {
      getItem(k) { k = String(k); if (m.has(k)) return m.get(k); if (own(k)) return null; const v = real.getItem(k); return v === undefined ? null : v; },
      setItem(k, v) { m.set(String(k), String(v)); },
      removeItem(k) { m.set(String(k), null); },
      clear() { let n = 0; try { n = real.length; } catch (e) { n = 0; } for (let i = 0; i < n; i++) { const k = real.key(i); if (k != null) m.set(k, null); } for (const k of m.keys()) m.set(k, null); },
      forget(k) { if (k == null) m.clear(); else m.delete(String(k)); },
      size: () => m.size,
      written: () => [...m.keys()]
    };
  }
  /* guard(proto, target, ov): proto's methods, for `target` only, through ov (other storages, e.g. sessionStorage, unchanged).
     Returns the original methods (for `real`). */
  function guard(proto, target, ov) {
    const o = { getItem: proto.getItem, setItem: proto.setItem, removeItem: proto.removeItem, clear: proto.clear };
    proto.getItem = function (k) { return this === target ? ov.getItem(k) : o.getItem.call(this, k); };
    proto.setItem = function (k, v) { if (this === target) { ov.setItem(k, v); return; } return o.setItem.call(this, k, v); };
    proto.removeItem = function (k) { if (this === target) { ov.removeItem(k); return; } return o.removeItem.call(this, k); };
    proto.clear = function () { if (this === target) { ov.clear(); return; } return o.clear.call(this); };
    return o;
  }

  const api = { parse, url, withTab, matcher, overlay, guard, active: false, tab: null };
  if (typeof window === 'undefined' || typeof document === 'undefined' || !window.location) { if (typeof window !== 'undefined') window.SharedPopout = api; return; }

  /* ---------- this page ---------- */
  const TAB = (() => { try { return parse(window.location.search); } catch (e) { return null; } })();
  api.active = !!TAB; api.tab = TAB;
  let ov = null, LS = null;
  if (TAB) {
    try { LS = window.localStorage; } catch (e) { LS = null; }
    if (LS && typeof Storage !== 'undefined') {
      const proto = Storage.prototype, g = proto.getItem;
      ov = overlay({ getItem: k => g.call(LS, k), key: i => LS.key(i), get length() { return LS.length; } }, { hide: HIDE });
      guard(proto, LS, ov);
    }
    window.addEventListener('beforeunload', e => { e.stopImmediatePropagation(); }, true);   // first and capturing: the tool's prompt never runs
    try { document.documentElement.classList.add('spPop'); } catch (e) { /* no class */ }
  }
  api.written = () => ov ? ov.written() : [];

  const CSS = 'span.spPopBtn.spPopBtn{display:inline-block;border:none!important;background:none!important;box-shadow:none!important;padding:0 4px 0 1px!important;'
    + 'margin:0 0 0 -2px!important;min-width:0!important;width:auto!important;height:auto!important;font:inherit;font-size:9pt!important;line-height:1!important;'
    + 'color:#64748b!important;cursor:pointer;align-self:center;vertical-align:middle;text-decoration:none!important;flex:0 0 auto}'
    + 'span.spPopBtn.spPopBtn::before,span.spPopBtn.spPopBtn::after{content:none!important;display:none!important}'
    + 'span.spPopBtn.spPopBtn:hover,span.spPopBtn.spPopBtn:focus-visible{color:#1d4ed8!important}span.spPopBtn[hidden]{display:none!important}'
    + 'html.spPop span.spPopBtn,html.spPop .spPopTabs{display:none!important}'
    + '#spPopBack{font:inherit;font-weight:600;padding:2px 9px;margin:-3px 9px -3px 0;border:1px solid #93C5FD;border-radius:4px;background:#fff;color:#1E3A8A;cursor:pointer}#spPopBack:hover,#spPopBack:focus-visible{background:#DBEAFE}'
    + '.spPopBar:has(#spPopBack){position:sticky;top:0;z-index:60}'
    + '.spPopBar{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:9pt;line-height:1.35;background:#EFF6FF;border:1px solid #BFDBFE;'
    + 'border-radius:4px;padding:5px 9px;margin:6px 8px;color:#1E3A8A;text-align:left}'
    + '@media print{span.spPopBtn,.spPopBar{display:none!important}}';
  function style(id, text) {
    try { let s = document.getElementById(id); if (!s) { s = document.createElement('style'); s.id = id; (document.head || document.documentElement).appendChild(s); } s.textContent = text; } catch (e) { /* unstyled */ }
  }
  style('spPopCss', CSS);

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let toolName = '', tabLabel = '', labelFn = null;
  let back = () => {}, panels = () => [], pos = null;   // OPOP3: the window's Back button (tabs), its scroll panels (init), the own tab's last scroll
  const place = () => ({ x: window.scrollX, y: window.scrollY, p: panels().map(p => [p.scrollTop, p.scrollLeft]) });
  function scrollBack(st) {   // tried again while the page is still being drawn
    let n = 0; const put = () => {
      let done = true;
      try { window.scrollTo(st.x || 0, st.y || 0); if (Math.abs(window.scrollY - (st.y || 0)) > 2) done = false; } catch (e) { /* none */ }
      panels().forEach((p, i) => { const v = st.p && st.p[i]; if (!v) return; p.scrollTop = v[0]; p.scrollLeft = v[1]; if (Math.abs(p.scrollTop - v[0]) > 2) done = false; });
      if (!done && ++n < 12) setTimeout(put, 250);
    };
    setTimeout(put, 0);
  }

  function open(key) {
    if (!KEY_RX.test(String(key))) return null;
    const w = window.open(url(window.location.href, key), 'spPop_' + key + '_' + Date.now(), 'width=1200,height=900');
    if (!w) alert('The browser blocked the new window: allow pop-ups for this page, then click the arrow again.');
    else { try { w.opener = null; } catch (e) { /* kept */ } }   // the window is not "opened by" this page (a tool that answers its opener, e.g. the bearing module opened from the Abutment app, stays quiet)
    return w;
  }
  function button(key, label) {
    const b = document.createElement('span');   // a span, not a <button>: the tools' and tests' "tab bar button" selectors never see it
    b.className = 'spPopBtn'; b.dataset.sppop = key; b.textContent = '\u2197'; b.setAttribute('role', 'button'); b.tabIndex = 0;
    const t = String(label || 'the results').trim();
    b.title = `Open ${t} in a new window (results only; it follows the inputs open here, and can be moved to another screen)`;
    b.setAttribute('aria-label', `Open ${t} in a new window`);
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); open(key); });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); open(key); } });
    return b;
  }
  function setTab(key) {
    if (!TAB || !KEY_RX.test(String(key))) return;
    api.tab = key;
    try { history.replaceState(history.state, '', withTab(window.location.href, key)); } catch (e) { /* the address keeps the first tab */ }
  }
  function title() {
    if (!TAB) return;
    let l = ''; try { l = labelFn ? String(labelFn() || '') : tabLabel; } catch (e) { l = tabLabel; }
    l = l.replace(/\s+/g, ' ').trim();
    document.title = `${l || 'Results'} — ${toolName || document.title} (results window)`;
  }

  function tabs(o) {
    o = o || {};
    const bar = typeof o.bar === 'string' ? document.querySelector(o.bar) : o.bar;
    if (!bar) return null;
    const sel = o.tab || '[data-tab]', keyOf = o.key || (t => t.dataset.tab), labelOf = o.label || (t => t.textContent);
    const ok = t => bar.contains(t) && (!o.only || o.only(t)) && KEY_RX.test(String(keyOf(t) || ''));
    const list = () => [...bar.querySelectorAll(sel)].filter(ok);
    const find = k => list().find(t => keyOf(t) === k) || null;
    if (TAB) {
      const t = find(TAB), go = x => { if (o.select) o.select(TAB, x); else x.click(); };
      if (t) {   // OPOP3: its own tab only
        tabLabel = labelOf(t); try { go(t); } catch (e) { /* the tool's own default tab */ }
        title(); bar.classList.add('spPopTabs');
        const on = o.current || (x => x.classList.contains('active') || x.classList.contains('on') || x.getAttribute('aria-selected') === 'true');
        const away = () => { const l = list(); return l.some(on) && !l.some(x => on(x) && keyOf(x) === TAB); };
        back = () => {
          const line = document.getElementById('spPopBar'); let b = document.getElementById('spPopBack');
          if (!line || !away()) { if (b) b.remove(); return; }
          if (b) return;
          b = document.createElement('button'); b.type = 'button'; b.id = 'spPopBack'; b.textContent = '\u2190 Back to ' + (tabLabel.replace(/\s+/g, ' ').trim() || 'the results');
          b.addEventListener('click', () => { const x = find(TAB), st = pos; if (!x) return; go(x); if (st) scrollBack(st); });
          line.insertBefore(b, line.firstChild);
        };
        document.addEventListener('scroll', () => { if (!away()) pos = place(); }, true);
        /* a link: the scroll at the click (a busy window sends its scroll event only later), and the button also where the tool's tab was marked already */
        document.addEventListener('click', () => { if (!away()) pos = place(); setTimeout(back, 0); }, true);
        try { new MutationObserver(() => back()).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected'] }); } catch (e) { /* no Back button */ }
        /* once more when the page has loaded: a tab drawn by a script further down the page (its click handler was not there yet: an empty window) */
        if (document.readyState !== 'complete') window.addEventListener('load', () => setTimeout(() => { const x = find(TAB), st = place(); if (!x || away()) return; try { go(x); } catch (e) { return; } scrollBack(st); }, 0));
        return { find, list };
      }
      title();
      bar.addEventListener('click', e => {
        const x = e.target && e.target.closest ? e.target.closest(sel) : null;
        if (!x || !ok(x)) return;
        const k = keyOf(x); setTab(k); tabLabel = labelOf(x); setTimeout(title, 0);
      });
      return { find, list };
    }
    const shown = t => { if (t.hidden) return false; try { return getComputedStyle(t).display !== 'none'; } catch (e) { return t.style.display !== 'none'; } };
    function sync() {
      const ts = list();
      ts.forEach(t => {
        const k = keyOf(t); let a = t.nextElementSibling;
        if (!(a && a.classList.contains('spPopBtn') && a.dataset.sppop === k)) { a = button(k, labelOf(t)); t.after(a); }
        const h = !shown(t); if (a.hidden !== h) a.hidden = h;
      });
      bar.querySelectorAll('.spPopBtn').forEach(a => { const p = a.previousElementSibling; if (!p || !ts.includes(p) || keyOf(p) !== a.dataset.sppop) a.remove(); });
    }
    sync();
    try { new MutationObserver(sync).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); } catch (e) { /* arrows as first drawn */ }
    return { find, list, sync };
  }

  function init(o) {
    o = o || {};
    if (!TAB) return null;
    toolName = String(o.tool || ''); if (o.label) labelFn = o.label;
    let css = '';
    if (o.hide) css += `html.spPop :is(${o.hide}){display:none!important}`;
    if (o.css) css += o.css;
    if (css) style('spPopCssTool', css);
    const bar = document.createElement('div');
    bar.className = 'spPopBar'; bar.id = 'spPopBar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<b>Results window</b> (read only): it follows the inputs open in the main ${esc(toolName || 'tool')} window, where they are edited and saved. `
      + `Last updated ${esc(new Date().toLocaleTimeString())}.`;
    const B = o.banner || {};
    try {
      if (B.before && B.before.parentNode) B.before.parentNode.insertBefore(bar, B.before);
      else if (B.into) B.into.insertBefore(bar, B.into.firstChild);
      else document.body.insertBefore(bar, document.body.firstChild);
    } catch (e) { /* no banner */ }
    title();
    /* scroll kept across a follow (reload): window and the o.scroll panels, in history.state (this window's own history entry) */
    panels = () => o.scroll ? [...document.querySelectorAll(o.scroll)] : [];
    let st = null; try { st = history.state && history.state.spPopScroll; } catch (e) { st = null; }
    if (st) {
      try { const s2 = Object.assign({}, history.state); delete s2.spPopScroll; history.replaceState(s2, ''); } catch (e) { /* kept */ }
      scrollBack(st);
    }
    back();
    const reload = () => {
      try { history.replaceState(Object.assign({}, history.state, { spPopScroll: document.getElementById('spPopBack') ? pos || {} : place() }), ''); } catch (e) { /* top of the page */ }
      window.location.reload();
    };
    const hit = matcher(o.keys || []);
    let tm = 0;
    window.addEventListener('storage', e => {
      try { if (e.storageArea && LS && e.storageArea !== LS) return; } catch (x) { /* compare failed: treat as localStorage */ }
      if (ov) ov.forget(e.key);
      if (!hit(e.key) || (e.key !== null && e.oldValue === e.newValue)) return;
      clearTimeout(tm);
      tm = setTimeout(() => { if (o.onChange) { try { o.onChange(e.key); } catch (x) { reload(); } } else reload(); }, o.delay == null ? 600 : o.delay);
    });
    return { bar, reload };
  }

  Object.assign(api, { open, button, tabs, setTab, init, title });
  window.SharedPopout = api;
})();
