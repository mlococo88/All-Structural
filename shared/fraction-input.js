/* shared/fraction-input.js — window.SharedFraction (FRAC, 2026-12-29)
   A number typed as a fraction in the number fields of every tool that loads this file: 3/4, 1 3/4, 1-3/4, -1/2, with an optional inch mark.

   Why: Chrome and Edge drop "/" and the space in a number field (type="number") without a message, so 3/4 was read as 34, 1/8 as 18 and
   1 3/4 as 134; 1-3/4 left the field blank.

   How: load it before the tool's own scripts (it only adds listeners on window, in the capture phase; no call is needed).
   - type="number": the key that would be dropped ("/", a space or "-" after a digit) or a pasted fraction turns the field into a text field
     with the same look, holding what was typed. Until the field is left (a click elsewhere, Tab, Enter, Ctrl+S) the tool sees no input event: a
     half-typed 3/4 is never read. Then the field is a number field again with the decimal in it (0.75) and the tool gets its usual input and
     change events. Plain decimals never take this path.
   - type="text" with inputmode="decimal" or "numeric": the same, without the change of type (a list "1/2, 5/8" too: "0.5, 0.625").
   - text that is not a number (3/, 3/0, 3/x) stays in the field, outlined in red; the tool keeps the last value it was given.
   - while a fraction is typed the field's .value stays the last number the tool was given.
   API: fields({ also, not }): CSS selectors of other text fields that hold a number (also), and of fields the tool reads as fractions itself (not);
        parse(text) -> number or null (decimal or fraction); toDecimal(text) -> the text, a fraction in it as a decimal ("3/4" -> "0.75"). */
(function (root) {
  'use strict';
  const DEC = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i, FRA = /^([-+])?\s*(?:(\d+)(?:\s+|\s*-\s*))?(\d+)\s*\/\s*(\d+)$/;
  const tidy = t => String(t == null ? '' : t).trim().replace(/[\u2212\u2013]/g, '-').replace(/\u2044/g, '/').replace(/\s*(?:"|\u2033|\u201d|in\.?)$/i, '');
  function parse(t) {
    const x = tidy(t);
    if (DEC.test(x)) return parseFloat(x);
    const m = FRA.exec(x);
    return m && +m[4] > 0 ? (m[1] === '-' ? -1 : 1) * ((m[2] ? +m[2] : 0) + m[3] / m[4]) : null;
  }
  const isFrac = t => { const x = tidy(t); return FRA.test(x) && parse(x) !== null; };
  const text = v => String(+v.toPrecision(12));   // 2/3 -> 0.666666666667
  const toDecimal = t => (isFrac(t) ? text(parse(t)) : t);
  const api = { parse, isFrac, toDecimal };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SharedFraction = api;
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof HTMLInputElement === 'undefined') return;

  const PV = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), show = (el, v) => PV.set.call(el, v), shown = el => PV.get.call(el);
  const open = new Map();   // field being typed as a fraction -> { num, style, title, bad, own }
  const LOOK = ['width', 'height', 'min-width', 'max-width', 'box-sizing', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right',
    'padding-bottom', 'padding-left', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'font-family', 'font-size', 'font-weight', 'font-style',
    'line-height', 'letter-spacing', 'text-align', 'color', 'background-color', 'display', 'vertical-align'];
  const also = [], not = [];   // fields(): selectors
  const isText = e => e.type === 'text' && (/^(decimal|numeric)$/.test(e.inputMode || '') || also.some(q => e.matches(q)));
  const field = e => { const t = e.target; return t instanceof HTMLInputElement && !t.readOnly && !t.disabled && !not.some(q => t.matches(q)) ? t : null; };
  api.fields = o => { if (o.also) also.push(o.also); if (o.not) not.push(o.not); };
  /* While a fraction is typed, el.value stays the last number the tool was given, and a value the tool writes (a redraw while typing, React) does not
     touch the text on screen: without this a redraw between "1 " and "3/4" left "13/4". A field left in red takes what the tool writes next. */
  function hold(el, st) {
    st.own = Object.getOwnPropertyDescriptor(el, 'value') || null; let v = shown(el);
    Object.defineProperty(el, 'value', { configurable: true, enumerable: true, get: () => v, set: x => { if (st.bad && document.activeElement !== el) { restore(el, st); el.value = x; } else v = x == null ? '' : String(x); } });
  }
  function letGo(el, st) { if (st.own) Object.defineProperty(el, 'value', st.own); else delete el.value; }

  /* the text of the focused number field around the selection. value is '' for a half-typed number, and a number field has no selectionStart;
     Chrome and Edge give the text through the page's selection. Elsewhere: the value, with the cursor at its end. */
  function around(el) {
    const s = window.getSelection && getSelection(), v = shown(el);
    try {
      const sel = s.toString();
      if (sel) s.modify('move', 'backward', 'character');
      s.modify('extend', 'backward', 'documentboundary'); const before = s.toString();
      s.modify('move', 'forward', 'documentboundary'); s.modify('extend', 'backward', 'documentboundary'); const all = s.toString();
      s.modify('move', 'backward', 'documentboundary');   // the cursor or selection as it was: the key may be left to the browser
      for (let i = 0; i < before.length; i++) s.modify('move', 'forward', 'character');
      for (let i = 0; i < sel.length; i++) s.modify('extend', 'forward', 'character');
      if (all.startsWith(before + sel) && (v === '' || (all !== '' && +all === +v))) return { before, sel, after: all.slice((before + sel).length) };
    } catch (e) { /* no Selection.modify */ }
    return { before: v, sel: '', after: '' };
  }
  function start(el, a, ins) {
    const st = { num: true, style: el.getAttribute('style'), title: el.getAttribute('title') }, cs = getComputedStyle(el), look = LOOK.map(p => [p, cs.getPropertyValue(p)]);
    open.set(el, st); hold(el, st);
    el.type = 'text';
    look.forEach(([p, v]) => el.style.setProperty(p, v));
    show(el, a.before + ins + a.after);
    const c = (a.before + ins).length; el.setSelectionRange(c, c);
  }
  function restore(el, st) {
    if (st.num || st.bad) { if (st.style === null) el.removeAttribute('style'); else el.setAttribute('style', st.style); }
    if (st.bad) { if (st.title === null) el.removeAttribute('title'); else el.setAttribute('title', st.title); }
    if (st.num) el.type = 'number';
    letGo(el, st); open.delete(el);
  }
  const fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
  /* the field is left: its decimal goes in, and the tool gets its events. false: not a number (outlined, the tool is not told) */
  function finish(el, withChange) {
    const st = open.get(el), raw = shown(el), L = raw.split(/[,;]/), list = !st.num && L.length > 1 && L.every(x => parse(x) !== null), v = raw.trim() === '' ? '' : list ? L.map(x => text(parse(x))).join(', ') : parse(raw);
    if (v === null) {
      if (!st.bad) { st.bad = true; if (!st.num) st.style = el.getAttribute('style'); el.style.setProperty('outline', '2px solid #c0392b'); el.title = 'Not a number. Type a decimal or a fraction: 0.75, 3/4, 1 3/4'; }
      return false;
    }
    restore(el, st);
    show(el, typeof v === 'string' ? v : text(v));
    fire(el, 'input'); if (withChange) fire(el, 'change');
    return true;
  }

  window.addEventListener('beforeinput', e => {
    const el = field(e); if (!el || open.has(el) || e.data == null) return;
    const ins = e.data.trim() || e.data, paste = isFrac(ins), key = /^[\/\u2044]$/.test(ins);
    if (isText(el)) { if (paste || (key && /\d/.test(shown(el)))) { const st = { num: false, title: el.getAttribute('title') }; open.set(el, st); hold(el, st); } return; }
    if (el.type !== 'number' || !e.cancelable || !(paste || key || ins === ' ' || ins === '-')) return;
    const a = around(el);
    if (!paste && !/\d\s*$/.test(a.before)) return;   // a first "-", "1e-", a lone "/" or space: as before
    e.preventDefault(); start(el, a, ins);
  }, true);
  window.addEventListener('input', e => {
    const el = field(e); if (el && e.isTrusted && open.has(el)) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('change', e => { const el = field(e); if (el && e.isTrusted && open.has(el) && !finish(el, false)) e.stopImmediatePropagation(); }, true);
  window.addEventListener('blur', e => { const el = field(e); if (el && open.has(el)) finish(el, true); }, true);
  /* Enter, a shortcut (Ctrl+S) and, in a list table's cell (shared/list-input.js, class sli-in), "," for the next row: before the tool's own handler */
  window.addEventListener('keydown', e => {
    const el = field(e); if (!el || !open.has(el)) return;
    if (e.key === 'Enter' || (/^[,;]$/.test(e.key) && (open.get(el).num || el.classList.contains('sli-in'))) || ((e.ctrlKey || e.metaKey) && !/^([acvxyz]|control|meta|shift|alt|arrow.*|home|end|backspace|delete|insert)$/i.test(e.key))) { if (finish(el, true) && el.isConnected && document.activeElement === el) el.select(); }
  }, true);
  const all = () => { for (const el of [...open.keys()]) { if (el.isConnected) finish(el, true); else open.delete(el); } };
  window.addEventListener('beforeunload', all, true); window.addEventListener('pagehide', all, true);
})(typeof window !== 'undefined' ? window : globalThis);
