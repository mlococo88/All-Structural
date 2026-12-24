/* shared/symbols.js — symbols typed as plain text ("M_u", "φV_n", "A_s,min", "ε_cu") shown with a real subscript (window.SharedSymbols).
   Classic script; display only: no number, key or saved value is read or changed. Created 2026-12-24 (CBSYM). Loaded by the three tabs
   (frames) of Concrete Beam Capacity.html.

     watch(root)   converts the text under root now and whatever is added to it later (a MutationObserver); HTML and inline SVG text
     dom(root)     the same, once
     svg(markup)   an SVG given as a string: the text inside its <text> elements
     tex(s)        plain text -> the notation of SharedReport ("M_u" -> "$M_{u}$"); text already in $…$ and [[links]] are left alone
     model(M)      a SharedReport model: tex() on its titles, notes, captions and cells, svg() on its figures (M is changed and returned)

   A symbol is one or two letters (φ before them, ′ after them allowed), "_", and 1 to 8 letters or digits, with one ",qualifier"
   (A_s,min; M_LL+I). Longer names with underscores (file and storage names) are not symbols and are left alone. The "_" stays in the
   page as a character of zero size, so copying, searching and reading an element's text give "M_u" as before. Not touched: form fields,
   option lists, code, equations (KaTeX, MathJax), charts (Plotly). */
(function () {
  'use strict';
  const RE = /(?<![A-Za-z_\u0370-\u03FF])(\u03C6?[A-Za-z\u0370-\u03FF\u2113]{1,2}[\u2032\u2019]?|[)\]])_([A-Za-z0-9\u2113\u0370-\u03FF]{1,8}(?:\+I(?![a-z]))?(?:,[A-Za-z0-9]{1,9})?)(?![A-Za-z0-9_{])/g;
  const has = s => { RE.lastIndex = 0; return RE.test(s); };
  const SKIP = 'script,style,textarea,input,select,option,code,pre,.katex,mjx-container,.js-plotly-plot,[contenteditable]';
  const NS = 'http://www.w3.org/2000/svg';
  /* [text, subscript or null] pieces of s; a subscript follows its base letter(s) */
  function parts(s) { const P = []; let i = 0; RE.lastIndex = 0; let m; while ((m = RE.exec(s))) { P.push([s.slice(i, m.index) + m[1], m[2]]); i = m.index + m[0].length; } P.push([s.slice(i), null]); return P; }

  function htmlFrag(s) {
    const f = document.createDocumentFragment();
    parts(s).forEach(([t, sub]) => {
      if (t) f.appendChild(document.createTextNode(t)); if (sub == null) return;
      const u = document.createElement('span'); u.textContent = '_'; u.style.cssText = 'font-size:0'; f.appendChild(u);
      const b = document.createElement('sub'); b.textContent = sub; b.style.cssText = 'text-transform:none;line-height:0'; f.appendChild(b); });
    return f;
  }
  /* SVG: dy moves the subscript down and the text after it back up (baseline-shift is not supported everywhere) */
  function svgFrag(s) {
    const f = document.createDocumentFragment(); let down = false;
    const sp = (t, a) => { const e = document.createElementNS(NS, 'tspan'); e.textContent = t; for (const k in a) e.setAttribute(k, a[k]); f.appendChild(e); };
    parts(s).forEach(([t, sub]) => {
      if (t) { if (down) { sp(t, { dy: '-0.21em' }); down = false; } else f.appendChild(document.createTextNode(t)); }
      if (sub == null) return; sp('_', { 'font-size': '0' }); sp(sub, { dy: '0.28em', 'font-size': '75%' }); down = true; });
    return f;
  }
  function dom(root) {
    if (!root) return; const L = [];
    const ok = n => { const p = n.parentElement; return p && has(n.nodeValue) && !p.closest(SKIP); };
    if (root.nodeType === 3) { if (ok(root)) L.push(root); }
    else if (root.nodeType === 1) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (ok(w.currentNode)) L.push(w.currentNode); }
    L.forEach(n => { const p = n.parentElement;
      if (p.namespaceURI === NS) { if (p.closest('text')) n.replaceWith(svgFrag(n.nodeValue)); } else n.replaceWith(htmlFrag(n.nodeValue)); });
  }
  function watch(root) {
    if (!root) return null; dom(root);
    const mo = new MutationObserver(R => { const S = new Set(); R.forEach(r => { if (r.type === 'characterData') S.add(r.target); else r.addedNodes.forEach(n => S.add(n)); }); S.forEach(n => { if (n.isConnected) dom(n); }); });
    mo.observe(root, { childList: true, subtree: true, characterData: true }); return mo;
  }

  const esc = s => s;   /* the markup is already escaped: "_" and letters only are moved */
  const svgText = s => { let down = false; return parts(s).map(([t, sub]) => {
    let o = ''; if (t) { o += down ? `<tspan dy="-0.21em">${esc(t)}</tspan>` : esc(t); down = false; }
    if (sub != null) { o += `<tspan font-size="0">_</tspan><tspan dy="0.28em" font-size="75%">${esc(sub)}</tspan>`; down = true; } return o; }).join(''); };
  const svg = m => typeof m !== 'string' ? m : m.replace(/<text\b[\s\S]*?<\/text>/g, t => t.replace(/>([^<>]*_[^<>]*)</g, (a, q) => '>' + (has(q) ? svgText(q) : q) + '<'));
  const tex = s => typeof s !== 'string' || s.indexOf('_') < 0 ? s : s.split(/(\$[^$]*\$|\[\[[^\]]*\]\])/).map((t, i) => i % 2 ? t :
    parts(t).map(([a, sub]) => { if (sub == null) return a; const m = /(\u03C6?[A-Za-z\u0370-\u03FF\u2113]{1,2}[\u2032\u2019]?|[)\]])$/.exec(a); return a.slice(0, m.index) + '$' + m[1].replace('\u2113', '\\ell ').replace(/[\u2032\u2019]/, "'").replace(/^\u03C6(?=.)/, '\\phi ') + '_{' + sub.replace('\u2113', '\\ell') + '}$'; }).join('')).join('');
  function model(M) {
    const cell = c => c && typeof c === 'object' ? ('t' in c ? Object.assign({}, c, { t: tex(c.t) }) : c) : tex(c);
    (M.sections || []).forEach(s => { s.title = tex(s.title); if (s.note) s.note = tex(s.note);
      (s.subs || []).forEach(q => { q.title = tex(q.title); if (q.ref) q.ref = tex(q.ref);
        (q.items || []).forEach(it => {
          ['title', 'text', 'caption'].forEach(k => { if (it[k]) it[k] = tex(it[k]); });
          if (it.type === 'figure' && it.svg) it.svg = svg(it.svg);
          if (it.head) it.head = it.head.map(cell);
          if (it.rows) it.rows = it.rows.map(r => Array.isArray(r) ? (it.type === 'kv' ? [tex(r[0]), tex(r[1])].concat(r.slice(2)) : r.map(cell)) : r && r.cells ? Object.assign({}, r, { cells: r.cells.map(cell) }) : r);
          if (it.topics) it.topics = it.topics.map(t => Object.assign({}, t, { title: tex(t.title) }));
          if (it.steps) it.steps = it.steps.map(t => { const o = Object.assign({}, t); ['label', 'note'].forEach(k => { if (typeof o[k] === 'string') o[k] = tex(o[k]); }); return o; }); }); }); });
    return M;
  }
  window.SharedSymbols = { watch, dom, svg, tex, model };
})();
