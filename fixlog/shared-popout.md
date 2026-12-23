# Fix log: shared/popout.js

Output pop-out windows for the tools (`window.SharedPopout`). Format: [README.md](README.md).

## 2026-12-13 — PR: claude/a1213-popout (OPOP shared, pending-log item X-1) — new shared file: the output pop-out windows of the Steel Bridge app, made general   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-10 ("make that standard across all my apps"; "once it is tested, send it to every other tool"): the OPOP note in 26 pending logs. Built from `apps/steel-bridge/index.html` (anchor `OPOP (2026-12-10`) and its copy in `apps/ps-bridge/index.html`; both apps keep their own copy (they guard storage at their own store and follow in place, so the shared file does not replace them cleanly; noted in `pending/steel-bridge.md` and `pending/ps-bridge.md`).
- **What it does (new file, no existing code changed):**
  - `parse(search)` / `url(href, key)` / `withTab(href, key)`: the window's address `<page>?popout=<key>` (key `[A-Za-z0-9_-]{1,60}`; the main page's ?query and #hash are dropped, as the Steel Bridge app's `location.href.split('#')[0].split('?')[0] + '?popout=' + key`).
  - In a pop-out window, before any script of the tool runs (the file is the first script in `<head>`): `Storage.prototype.getItem / setItem / removeItem / clear` are routed, for `window.localStorage` only, through `overlay()`: writes stay in a `Map` of that window (read back by it, never stored), reads see the real storage under it; `bridgeSuite.v1.githubSync` and its sub-keys read as absent (Cloud sync off in the window: no upload, poll or presence heartbeat). sessionStorage, `key()` and `length` unchanged. A capturing `beforeunload` listener registered first stops the tool's "unsaved changes" prompt. `<html>` gets class `spPop`.
  - `tabs({ bar, tab, key, label, only, select })`: main window: one arrow `<span role="button" tabindex="0" class="spPopBtn" data-sppop="<key>">↗</span>` right after each tab (a span, not a `<button>`: the tools' and smokes' `#tabbar button` selectors, e.g. spread-footing-scroll's tab loop, must not count it; Enter / Space open it too), kept in step with the bar by a MutationObserver (re-added after a redraw, hidden with its tab); its click (stopPropagation, so the tool's bar handler does not see it) opens the window (`window.open(url, 'spPop_<key>_<ms>', 'width=1200,height=900')`, an alert if blocked: the Steel Bridge app's text; the new window's `opener` set to null, so a tool that answers its opener, e.g. the bearing module opened from the Abutment app, stays quiet). Pop-out window: no arrows; the tab of <key> is clicked once (the tool's own handler shows it) and a later tab click updates the address (`history.replaceState`), so a reload keeps that tab.
  - `init({ tool, keys, hide, css, banner, label, scroll, onChange, delay })`: pop-out window only: CSS `html.spPop :is(<hide>){display:none!important}`, the banner `<b>Results window</b> (read only): it follows the inputs open in the main <tool> window, where they are edited and saved. Last updated <time>.` (id `spPopBar`), the title `<tab label> — <tool> (results window)`; on a `storage` event of localStorage whose key matches `keys` (or a clear()) with a changed value: after `delay` (600 ms) without another, `onChange(key)` or a reload, with the window and the `scroll` panels' scroll positions kept in `history.state` (`spPopScroll`, this window's own history entry; no storage key).
- **Check case:** `node tests/engine/run.mjs popout` (5 tests: parse / url / withTab incl. bad keys and escapes; matcher; overlay + guard: a window's setItem / removeItem / clear leave a fake Storage's entries byte for byte, its reads see its own writes then the real values, `forget` drops the layer, sessionStorage unguarded, `bridgeSuite.v1.githubSync` and `.live` read null while `bridgeSuite.v1.githubSyncX` does not). Browser: `tests/smoke/spread-footing-popout.mjs` (through the new helper `tests/smoke/popout-check.mjs`): 11 arrows; the Bearing window hides the input panel and header buttons, shows Bearing, title "Bearing — Shallow Foundation Design (results window)", 0 real localStorage writes (a counter on the browser's Storage methods installed before the page's scripts; the tool tried to write `sfd_auto` and `debug`, both kept in the window's layer), a footing width change in the main window reloads it and changes its Bearing text; 0 console errors, 0 dialogs.
- **Governing provision:** none (display only).
- **Saved data (§5):** no key added, read or written by the file itself; in a pop-out window the tool's own writes are not stored.
- **Other copies:** `apps/steel-bridge/index.html`, `apps/ps-bridge/index.html` (their own OPOP code, kept).

## 2026-12-23 — OPOP3: a pop-out window shows its own tab only, with a way back from links   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23: "When I pop out an output window, I dont need all the other stuff in that window … I just want to see that tab" (abutment calculator, OPOP2), then "Yes, fix both gaps and the other pop-out windows".
- **What changes in the window (nothing in the main window):**
  1. `tabs()`: the bar gets the class `spPopTabs` and is hidden. A window whose key has no tab keeps its bar, as before.
  2. Another tab shown by a link of the tool: the button `#spPopBack` "← Back to <its tab>" at the start of the banner, which then stays at the top (`position: sticky`). It returns to the window's own tab at the scroll it had at the click on the link (read at the click: in a busy window the scroll event comes later). The tab shown is found by class `active` / `on` or `aria-selected`, or by the new option `current(tab)`. The window's address no longer changes to the other tab, so a follow (reload) returns to its own tab.
  3. The own tab is selected again when the page has loaded. The start-up calls `tabs()` before the scripts further down the page run, so a tab drawn by one of those stayed empty (Bridge Geometry and Retaining Wall drawings, Substructure Loading 3D).
  4. Each tool's `hide` list names its page header, summary column and warnings besides the inputs (its own fix log, OPOP3).
- **Code (`git diff` of `shared/popout.js`; header comment left out):**
     ```diff
     -    + 'html.spPop span.spPopBtn{display:none!important}'
     +    + 'html.spPop span.spPopBtn,html.spPop .spPopTabs{display:none!important}'
     +    + '#spPopBack{font:inherit;font-weight:600;padding:2px 9px;margin:-3px 9px -3px 0;border:1px solid #93C5FD;border-radius:4px;background:#fff;color:#1E3A8A;cursor:pointer}#spPopBack:hover,#spPopBack:focus-visible{background:#DBEAFE}'
     +    + '.spPopBar:has(#spPopBack){position:sticky;top:0;z-index:60}'
     +  let back = () => {}, panels = () => [], pos = null;   // OPOP3: the window's Back button (tabs), its scroll panels (init), the own tab's last scroll
     +  const place = () => ({ x: window.scrollX, y: window.scrollY, p: panels().map(p => [p.scrollTop, p.scrollLeft]) });
     +  function scrollBack(st) {   // tried again while the page is still being drawn
     +    let n = 0; const put = () => {
     +      let done = true;
     +      try { window.scrollTo(st.x || 0, st.y || 0); if (Math.abs(window.scrollY - (st.y || 0)) > 2) done = false; } catch (e) { /* none */ }
     +      panels().forEach((p, i) => { const v = st.p && st.p[i]; if (!v) return; p.scrollTop = v[0]; p.scrollLeft = v[1]; if (Math.abs(p.scrollTop - v[0]) > 2) done = false; });
     +      if (!done && ++n < 12) setTimeout(put, 250);
     +    };
     +    setTimeout(put, 0);
     +  }
     -      const t = find(TAB);
     -      if (t) { tabLabel = labelOf(t); try { if (o.select) o.select(TAB, t); else t.click(); } catch (e) { /* the tool's own default tab */ } }
     +      const t = find(TAB), go = x => { if (o.select) o.select(TAB, x); else x.click(); };
     +      if (t) {   // OPOP3: its own tab only
     +        tabLabel = labelOf(t); try { go(t); } catch (e) { /* the tool's own default tab */ }
     +        title(); bar.classList.add('spPopTabs');
     +        const on = o.current || (x => x.classList.contains('active') || x.classList.contains('on') || x.getAttribute('aria-selected') === 'true');
     +        const away = () => { const l = list(); return l.some(on) && !l.some(x => on(x) && keyOf(x) === TAB); };
     +        back = () => {
     +          const line = document.getElementById('spPopBar'); let b = document.getElementById('spPopBack');
     +          if (!line || !away()) { if (b) b.remove(); return; }
     +          if (b) return;
     +          b = document.createElement('button'); b.type = 'button'; b.id = 'spPopBack'; b.textContent = '\u2190 Back to ' + (tabLabel.replace(/\s+/g, ' ').trim() || 'the results');
     +          b.addEventListener('click', () => { const x = find(TAB), st = pos; if (!x) return; go(x); if (st) scrollBack(st); });
     +          line.insertBefore(b, line.firstChild);
     +        };
     +        document.addEventListener('scroll', () => { if (!away()) pos = place(); }, true);
     +        /* a link: the scroll at the click (a busy window sends its scroll event only later), and the button also where the tool's tab was marked already */
     +        document.addEventListener('click', () => { if (!away()) pos = place(); setTimeout(back, 0); }, true);
     +        try { new MutationObserver(() => back()).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected'] }); } catch (e) { /* no Back button */ }
     +        /* once more when the page has loaded: a tab drawn by a script further down the page (its click handler was not there yet: an empty window) */
     +        if (document.readyState !== 'complete') window.addEventListener('load', () => setTimeout(() => { const x = find(TAB), st = place(); if (!x || away()) return; try { go(x); } catch (e) { return; } scrollBack(st); }, 0));
     +        return { find, list };
     +      }
     -    const panels = () => o.scroll ? [...document.querySelectorAll(o.scroll)] : [];
     +    panels = () => o.scroll ? [...document.querySelectorAll(o.scroll)] : [];
     -      let n = 0; const put = () => {
     -        let done = true;
     -        try { window.scrollTo(st.x || 0, st.y || 0); if (Math.abs(window.scrollY - (st.y || 0)) > 2) done = false; } catch (e) { /* none */ }
     -        panels().forEach((p, i) => { const v = st.p && st.p[i]; if (!v) return; p.scrollTop = v[0]; p.scrollLeft = v[1]; if (Math.abs(p.scrollTop - v[0]) > 2) done = false; });
     -        if (!done && ++n < 12) setTimeout(put, 250);
     -      };
     -      setTimeout(put, 0);
     +      scrollBack(st);
     +    back();
     -      try { history.replaceState(Object.assign({}, history.state, { spPopScroll: { x: window.scrollX, y: window.scrollY, p: panels().map(p => [p.scrollTop, p.scrollLeft]) } }), ''); } catch (e) { /* top of the page */ }
     +      try { history.replaceState(Object.assign({}, history.state, { spPopScroll: document.getElementById('spPopBack') ? pos || {} : place() }), ''); } catch (e) { /* top of the page */ }
     
     ```
- **Tools that load it (their smokes run in the CI of the PR; the pop-out smokes also locally):** `ASCE7-16 Load Generator.html`, `BasePlateAnchorDesigner.html`, `Bridge Geometry.html`, `Bridge Substructure Loading.html`, `Gusset Plate Rating.html`, `Light Pole and Sign Post.html`, `Moving Load Generator.html`, `Retaining Wall Designer.html`, `Section Property Calculator.html`, `Shear and Moment Diagrams.html`, `Spread Footing.html`, `Steel Beam Design - AISC 15th.html`, `Stone Masonry Arch Load Rating.html`, `Timber Beam Check.html`, `abutment_calculator.html`, `elastomeric_design_module.html`, `lldf.html`, `apps/crane-pick/index.html`. `apps/steel-bridge/index.html` and `apps/ps-bridge/index.html` have their own copy, changed the same way.
- **Check case:** `tests/smoke/popout-check.mjs`, used by every `tests/smoke/*-popout.mjs`: `ownTab()` (nothing visible beside the tab, at least 90 % of the width, the Back button in view, the scroll restored) and `draws` (a drawing window draws by itself). On the code before, they fail.
- **Governing provision:** none (display only).
- **Saved data (§5):** none; the window still writes nothing to storage.
