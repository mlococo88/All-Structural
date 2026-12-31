/* shared/splitter.js: the grab bar between an input panel and an output panel (window.SharedSplitter). Classic script, file:// safe.
   Created 2026-12-31 (PDLY, Pile Designer) from apps/steel-bridge/ui/splitter.js (SBW, 2026-11-09), made general; that app and
   apps/ps-bridge keep their own copies. Loaded by apps/pile-designer/index.html. Display only: nothing is calculated here.

   init(o) -> { apply(), reset(), setPx(px) } or null when a panel is missing. o =
     bar, main, input, output   elements: the bar, the box that holds the panels, the input panel, the output panel
     dash       optional element beside them (a check summary column); its width is taken off before the share is applied
     cssVar     the CSS custom property set on `main` with the input panel's share of the remaining width, e.g. '--pdIn'
     key        the page's own per-browser UI key (prefixed per tool); written only after a drag or a key press
     mq         media query in which the panels are side by side (default '(min-width:900px)'); elsewhere nothing is done
     minIn, minOut   smallest widths, px (default 300, 480)
     event      optional: name of a CustomEvent sent on window after a width change (detail { input, output }, px)
   With no saved share the property is left unset, so the page's own default applies. Mouse, pen and touch: drag. Keyboard: Left / Right
   16 px (Shift 64), Page Up / Page Down 80, Home / End to the limits, Enter or a double-click resets. After a width change by the user the
   window gets a "resize" event, so charts that size themselves to their box redraw. While dragging, `main` has the class spSplitDrag.
   Test: tests/smoke/pile-layout.mjs. */
(function () {
  'use strict';
  function init(o) {
    const { bar, main, input, output, dash, cssVar, key } = o || {};
    if (!bar || !main || !input || !output) return null;
    const MIN_IN = o.minIn || 300, MIN_OUT = o.minOut || 480, mq = window.matchMedia ? window.matchMedia(o.mq || '(min-width:900px)') : null;
    const store = () => { try { return window.localStorage; } catch (e) { return null; } };
    const read = () => { try { const v = parseFloat(store().getItem(key)); return v > 0.02 && v < 0.98 ? v : null; } catch (e) { return null; } };
    const write = v => { try { if (v == null) store().removeItem(key); else store().setItem(key, v.toFixed(4)); } catch (e) { /* not kept */ } };
    let want = read(), raf = 0, lastOut = -1, user = false, drag = null;
    const w = el => el.getBoundingClientRect().width, side = () => !mq || mq.matches;
    const geo = () => { const d = dash && getComputedStyle(dash).display !== 'none' && w(dash) < main.clientWidth * 0.6 ? w(dash) : 0, base = Math.max(1, main.clientWidth - d);
      return { base, hi: Math.max(MIN_IN, base - w(bar) - MIN_OUT) }; };
    const clamp = (px, g) => Math.min(g.hi, Math.max(MIN_IN, px));
    function aria(g, r) {
      const pct = x => String(Math.round(1000 * x / g.base) / 10);
      bar.setAttribute('aria-valuemin', pct(MIN_IN)); bar.setAttribute('aria-valuemax', pct(g.hi)); bar.setAttribute('aria-valuenow', String(Math.round(1000 * r) / 10));
      bar.setAttribute('aria-valuetext', `Input panel ${Math.round(100 * r)} % of the width (${Math.round(w(input))} px)${want == null ? ', default' : ''}`);
    }
    function notify() {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0;
        const out = Math.round(w(output)); if (out === lastOut) return;
        const send = lastOut >= 0 && user; lastOut = out; user = false; if (!send) return;   // a real window resize already sends its own event
        if (o.event) window.dispatchEvent(new CustomEvent(o.event, { detail: { input: Math.round(w(input)), output: out } }));
        window.dispatchEvent(new Event('resize'));
      });
    }
    function apply() {
      if (!side()) return;
      const g = geo();
      if (want == null) { main.style.removeProperty(cssVar); aria(g, w(input) / g.base); }
      else { const r = clamp(want * g.base, g) / g.base; main.style.setProperty(cssVar, r.toFixed(5)); aria(g, r); }
      notify();
    }
    function setPx(px, save) { user = true; const g = geo(); want = clamp(px, g) / g.base; apply(); if (save) write(want); }
    function reset() { user = true; want = null; write(null); apply(); }

    bar.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !side()) return;
      e.preventDefault(); bar.focus({ preventScroll: true });
      drag = { id: e.pointerId, x0: e.clientX, w0: w(input), x: e.clientX, raf: 0 };
      try { bar.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      main.classList.add('spSplitDrag');
    });
    bar.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = e.clientX;
      if (!drag.raf) drag.raf = requestAnimationFrame(() => { if (!drag) return; drag.raf = 0; setPx(drag.w0 + drag.x - drag.x0, false); });
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null; if (d.raf) cancelAnimationFrame(d.raf);
      if (d.x !== d.x0) setPx(d.w0 + d.x - d.x0, true);
      try { bar.releasePointerCapture(d.id); } catch (er) { /* fine */ }
      main.classList.remove('spSplitDrag');
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => bar.addEventListener(t, end));
    bar.addEventListener('dblclick', e => { e.preventDefault(); reset(); });
    bar.addEventListener('keydown', e => {
      if (!side()) return;
      const cur = w(input), k = e.key, d = k === 'ArrowLeft' || k === 'ArrowDown' ? -1 : k === 'ArrowRight' || k === 'ArrowUp' ? 1 : 0;
      if (d) setPx(cur + d * (e.shiftKey ? 64 : 16), true);
      else if (k === 'PageUp') setPx(cur + 80, true);
      else if (k === 'PageDown') setPx(cur - 80, true);
      else if (k === 'Home') setPx(MIN_IN, true);
      else if (k === 'End') setPx(geo().hi, true);
      else if (k === 'Enter') reset();
      else return;
      e.preventDefault();
    });
    if (window.ResizeObserver) { const ro = new ResizeObserver(apply); ro.observe(main); if (dash) ro.observe(dash); }
    else window.addEventListener('resize', apply);
    if (mq && mq.addEventListener) mq.addEventListener('change', apply);
    apply();
    return { apply, reset, setPx: px => setPx(px, true) };
  }
  window.SharedSplitter = { init };
})();
