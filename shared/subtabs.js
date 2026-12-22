/* shared/subtabs.js — sub-tabs of an app's long output tabs: a row of buttons under the tab bar, the cards of the other sub-tabs hidden
   (window.SharedSubtabs). Classic script; browser only; display only: nothing computed changes. Created 2026-12-22 (SUBT-PS) from the Steel
   Bridge app's block (apps/steel-bridge/index.html anchor SUBT, 2026-12-10; that app keeps its own copy). Loaded by apps/ps-bridge/index.html.

   init(o) -> { apply(), pick(label), reveal(el) }
     o.out      the output pane's element; each of its top-level children is put in the first sub-tab that claims it
     o.tab()    the output tab shown (a key of o.SUB); a tab not in o.SUB has no sub-tabs
     o.SUB      { tab: [[label, [matcher, …]], …] }: a matcher is a RegExp on a card's header text (`section.sec > .secHead`) or a CSS selector
                the element matches. An element no sub-tab claims (a notice, the girder type choice, a card not listed) shows in every sub-tab
     o.key, o.store   the page's own key and storage for the sub-tab last used on each tab ({ tab: label }; display only)
     o.open(section)  optional: opens a folded card (called when a link leads into it)
     o.fail     optional CSS selector of a failing result: the button of a sub-tab that holds one gets a red dot (so a failure is not hidden
                behind a sub-tab that is not open)
   The buttons go before the first claimed element, "All" last (everything, as without sub-tabs). Only sub-tabs with something in them are
   offered; with fewer than two there is no row. A tab opens on the sub-tab last used there, else its first. A jump into the pane (an in-app
   link: Element.scrollIntoView, or a click on a "#…" link) first shows the sub-tab of its target. Print: every sub-tab printed, the row left out. */
(function () {
  'use strict';
  const ALL = 'All', esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = `.subTabs{display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 10px;padding:0 0 6px;border-bottom:1px solid #e2e8f0;}
    .subTabs button{font:inherit;font-size:12.5px;padding:4px 11px;border:1px solid #cbd5e1;border-radius:14px;background:#fff;color:#334155;cursor:pointer;}
    .subTabs button:hover{background:#f1f5f9;} .subTabs button.on{background:#1e3a5f;border-color:#1e3a5f;color:#fff;}
    .subTabs button.ng::after{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:#dc2626;margin-left:6px;vertical-align:1px;}
    .subOff{display:none!important;} @media print{.subTabs{display:none!important;} .subOff:not([hidden]){display:block!important;}}`;
  function css() { if (document.getElementById('subTabsCss')) return; const s = document.createElement('style'); s.id = 'subTabsCss'; s.textContent = CSS; document.head.appendChild(s); }

  function init(o) {
    css(); const out = o.out, ls = o.store; let C = {}; try { C = JSON.parse(ls && ls.getItem(o.key) || '{}') || {}; } catch (e) { C = {}; }
    const txt = el => { const h = el.matches('section.sec') ? el.querySelector(':scope > .secHead') : null; return h ? h.textContent.trim().replace(/\s+/g, ' ') : null; };
    const groupOf = (G, el) => { const t = txt(el); for (const [lb, ms] of G) for (const m of ms) if (m instanceof RegExp ? t != null && m.test(t) : el.matches(m)) return lb; return null; };
    const clear = () => { out.querySelectorAll('.subTabs').forEach(b => b.remove()); out.querySelectorAll('.subOff').forEach(c => c.classList.remove('subOff')); };
    /* state(): the claimed elements of the tab shown: { G: the sub-tabs with something in them, items, on } or null (no row) */
    function state() {
      const S = o.SUB[o.tab()]; if (!S) return null;
      const items = [...out.children].filter(c => !c.classList.contains('subTabs')).map(c => ({ c, g: groupOf(S, c) })), G = S.map(s => s[0]).filter(lb => items.some(q => q.g === lb && !q.c.hidden));
      if (G.length < 2) return null; const v = C[o.tab()]; return { S, G, items, on: v === ALL || G.includes(v) ? v : G[0] };
    }
    function apply() {
      const s = state(); if (!s) { clear(); return; }
      const labels = [...s.G, ALL], want = labels.join('|'); let bar = out.querySelector(':scope > .subTabs');
      if (!bar || bar.dataset.tab !== o.tab() || bar.dataset.labels !== want) { if (bar) bar.remove(); bar = document.createElement('div'); bar.className = 'subTabs'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Parts of this tab');
        bar.dataset.tab = o.tab(); bar.dataset.labels = want; bar.innerHTML = labels.map(lb => `<button type="button" data-subt="${esc(lb)}">${esc(lb)}</button>`).join(''); }
      const first = s.items.find(q => q.g).c; if (bar.nextElementSibling !== first) out.insertBefore(bar, first);
      bar.querySelectorAll('button').forEach(b => { const lb = b.dataset.subt, on = lb === s.on, ng = !!o.fail && lb !== ALL && s.items.some(q => q.g === lb && !q.c.hidden && q.c.querySelector(o.fail));
        if (b.classList.contains('on') !== on) b.classList.toggle('on', on); if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
        if (b.classList.contains('ng') !== ng) { b.classList.toggle('ng', ng); if (ng) b.title = 'A check in this part does not pass'; else b.removeAttribute('title'); } });
      s.items.forEach(({ c, g }) => { const off = !!g && s.on !== ALL && g !== s.on; if (c.classList.contains('subOff') !== off) c.classList.toggle('subOff', off); });
    }
    // the graphics fit their width on a window resize: one drawn while its sub-tab was hidden (a resize, a print) is fitted when it is shown
    function pick(lb) { C[o.tab()] = lb; try { if (ls) ls.setItem(o.key, JSON.stringify(C)); } catch (e) { /* not kept */ } apply(); window.dispatchEvent(new Event('resize')); }
    /* reveal(el): the sub-tab of el shown (applied first: a link that redraws the tab and jumps at once is here before the observer) */
    function reveal(el) {
      if (!el || !out.contains(el) || el === out || el.closest('.subTabs')) return; apply(); const s = state();
      if (s) { const q = s.items.find(z => z.c.contains(el)); if (q && q.g && q.c.classList.contains('subOff')) pick(q.g); }
      const sec = el.closest('section.sec'); if (sec && sec !== el && o.open) o.open(sec);
    }
    out.addEventListener('click', e => { const b = e.target.closest('.subTabs button[data-subt]'); if (b) { e.preventDefault(); pick(b.dataset.subt); } });
    document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'), id = a ? decodeURIComponent(a.getAttribute('href').slice(1)) : ''; if (id && out.contains(a) && !a.dataset.gotab) reveal(document.getElementById(id)); }, true);
    const siv = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function () { try { reveal(this); } catch (e) { /* the jump goes ahead */ } return siv.apply(this, arguments); };
    let q = 0; new MutationObserver(() => { if (q) return; q = 1; requestAnimationFrame(() => { q = 0; apply(); }); }).observe(out, { childList: true, subtree: true });
    apply(); return { apply, pick, reveal };
  }
  window.SharedSubtabs = { init, ALL };
})();
