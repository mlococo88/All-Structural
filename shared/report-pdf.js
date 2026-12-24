/* shared/report-pdf.js — the calculation report written as a PDF by the app itself (window.SharedReportPdf). Classic script, no modules.
   Created 2026-11-30 (PDFX; engineer's decision 2026-11-30: one step to a bookmarked PDF, "the app builds the PDF itself"; the sample
   reviewed in Bluebeam the same day). Display only: no computed value, no saved data, no localStorage key. In Steel Bridge and PS Bridge
   "Save PDF" takes the place of Print report (shared/report.js mount opt.print false) and of the two-step "Add bookmarks to a saved
   PDF…" (shared/pdf-bookmarks.js, removed).

   What it writes: the report MODEL of shared/report.js (the same model the Report tab shows; numbering, anchors and § references from
   SharedReport.build) as a vector PDF, Letter, without the print dialog:
     - cover page (title block, title, code, References), Contents with page numbers (each line a link), then the sections;
     - running header (the model's head.left / head.right lines and the § section of the page) and footer (head.foot, "Page x of y");
     - bookmarks: § sections → subsections, the same entries as the Contents, each to the heading's place on its page;
     - "see §x.y" links to the derivation (sections, subsections, steps, topics);
     - real, selectable text in an embedded font (shared/report-pdf-fonts.js: Liberation Serif / Sans subsets, renamed; SIL OFL 1.1);
     - worked steps: label and reference, the equation (sym = eq = sub, as on screen: SharedSteps.line) set by MathJax as SVG and drawn
       by svg2pdf as vector paths, with the same line written as invisible text over it (search and copy find the values), and the
       result (value, unit, OK / NG) as text on the right; a step is never split over two pages; a line too long for the page wraps at its
       " = " parts and, inside a part, before an operator at brace depth 0 (splitTex); only a part with no such place is scaled down;
     - tables: column widths from their content (min / max content widths, wrapped to the page), the header row repeated on every page,
       a row never split; the cell colours of the screen;
     - figures: the report's SVG (the figure HTML is laid out off screen with the page's styles, the computed styles written onto a copy of
       each SVG, text set in the embedded sans font), its legends and captions as text; an <img> (the 3D view capture) as its PNG, an SVG <img> as inline SVG (vectors);
     - headings kept with what follows; a section starts a new page when less than 2.35 in is left (the print rule PGB).
   Text notation in titles, notes and cells ($…$) is set as the screen does it, by SharedSteps' built-in renderer (subscripts,
   superscripts, Greek), as text.

   Libraries (pinned, CLAUDE.md §2, approved 2026-11-30), loaded on the first "Save PDF" (script tags injected then; never at page load):
     jsPDF 2.5.1       cdnjs jspdf/2.5.1/jspdf.umd.min.js               (else jsDelivr jspdf@2.5.1)
     svg2pdf.js 2.2.3  cdnjs svg2pdf.js/2.2.3/svg2pdf.umd.min.js        (else jsDelivr svg2pdf.js@2.2.3)
     MathJax 3.2.2     cdnjs mathjax/3.2.2/es5/tex-svg.js (SVG output)  (else jsDelivr mathjax@3.2.2, the URL the archived app used)
   Each library is tried at cdnjs first and, if that fails or does not answer in 30 s, at jsDelivr (same exact version). The screen keeps
   KaTeX; MathJax is used for the PDF only (its own configuration, no typesetting of the page).

   Duplicated on purpose (report.js is not changed by this prototype): the split of rich text ([[key]], [[tab:…|…]], $…$), the "see"
   rule of print (SEE1) and the step-note "§id" lookup (seeKey) mirror shared/report.js; keep them in step until the PDF replaces print.

   API:
     URLS, VERSIONS
     load(onStatus)            -> Promise<{ jsPDF, svg2pdf, MathJax, fonts }> (injects the scripts once)
     build(model, opt)         -> Promise<{ bytes: Uint8Array, pages, outline: [{ title, page, items }], ms, warnings: [string] }>
                                  opt: { onProgress({ phase, done, total, text }), signal: { cancelled } }
     save(model, name, opt)    -> build + download as name (the anchor click); returns build's result and { url, name }
     attach(box, model, opt)   -> the Report tab's "Save PDF" button, last in the viewer's bar (after Print report where a page keeps it),
                                  with a progress line inside the sticky bar (errors in red; when the libraries cannot be loaded, what to
                                  do: the internet connection, or the firewall for cdnjs.cloudflare.com / cdn.jsdelivr.net);
                                  opt.file: the PDF's file name (default "report.pdf"). Call after each SharedReport.mount.
     layout                    -> the pure pieces (no DOM, no library; tests/engine/report-pdf.test.mjs):
                                  tokens(text), atomize(runs, measure), breakLines(atoms, width, measure), colWidths(min, max, avail, wide),
                                  paginate(blocks, bodyH), fileName(s), utf16(s), splitTex(tex), FALLBACK (character -> stand-in) */
(function () {
  'use strict';
  const VERSIONS = { jspdf: '2.5.1', svg2pdf: '2.2.3', mathjax: '3.2.2' };
  const URLS = {
    jspdf: ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'],
    svg2pdf: ['https://cdnjs.cloudflare.com/ajax/libs/svg2pdf.js/2.2.3/svg2pdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/svg2pdf.js@2.2.3/dist/svg2pdf.umd.min.js'],
    mathjax: ['https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg.js', 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js']
  };
  const TIMEOUT = 30000;
  // the folder of this file (for report-pdf-fonts.js, loaded on first use from the same folder; relative, works from file://)
  const BASE = (() => { if (typeof document === 'undefined') return '';
    const s = document.currentScript || [].slice.call(document.scripts).find(x => /report-pdf\.js(\?|$)/.test(x.src));
    return s && s.src ? s.src.replace(/[^/]*$/, '') : ''; })();

  /* ---------- page geometry (pt) and type (as the print CSS of shared/report.js) ---------- */
  const PG = { w: 612, h: 792, ml: 43.2, mr: 43.2, top: 70, bot: 738 };   // Letter; 0.6 in side margins (print); body 70 … 738 pt
  const BODY_W = PG.w - PG.ml - PG.mr, BODY_H = PG.bot - PG.top;
  const Z = { body: 10.5, label: 10, ref: 8.5, note: 9.5, tbl: 9.5, kv: 10, cap: 9.5, h1: 12, h2: 11, h3: 10.5, eq: 11, res: 10, head: 8.5, toc1: 10.5, toc2: 10 };
  const C = { ink: '#000000', grey: '#444444', rule: '#BBBBBB', note: '#7A4A00', link: '#1F4E9A', bad: '#DC2626', warn: '#B45309',
    ok: '#E7F4EC', hi: '#FDF3D8', ng: '#FBE1DD', na: '#64748B', th: '#E9E9E9', tok: '#1A8A3A', thi: '#D9A400', tng: '#C62828', topic: '#64748B' };
  const H1_REST = 2.35 * 72;   // PGB: a section starts a new page when less than 2.35 in of the body is left

  /* ---------- pure layout pieces ---------- */
  const tokens = s => String(s == null ? '' : s).split(/(\[\[[^\]]+\]\]|\$[^$]+\$)/).filter(Boolean).map(p => {
    if (p.startsWith('[[') && p.endsWith(']]')) { const [k, lab] = p.slice(2, -2).split('|'); return k.startsWith('tab:') ? { k: 'tab', t: lab || k.slice(4) } : { k: 'ref', key: k }; }
    if (p.length > 2 && p[0] === '$' && p[p.length - 1] === '$') return { k: 'tex', t: p.slice(1, -1) };
    return { k: 'text', t: p };
  });
  /* a TeX part split before its operators at brace depth 0 (+, −, =, ≤, ≥, <, >, ×, ·; never inside { }, \left … \right or
     \begin{…} … \end{…} (cases, gathered, …; RPFIX 2026-12-08: an environment was cut, MathJax could not set the pieces)), so a long
     substituted line wraps at an operator, the operator starting the next line; [t] when it has no such place. Each piece is trimmed;
     a TeX control space "\ " left at a piece's end is written "~" (RPFIX 2026-12-08: trimmed to a lone "\", SharedSteps threw on it). */
  const texTrim = x => { x = x.trim(); const m = /\\+$/.exec(x); return m && m[0].length % 2 ? x.slice(0, -1) + '~' : x; };
  function splitTex(t) {
    const out = []; let d = 0, a = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(t.slice(i)); const w = m ? m[1] : '';
        if (w === 'left' || w === 'begin') d++; else if (w === 'right' || w === 'end') d--;   // \begin{…} … \end{…}: one environment, never split (RPFIX)
        else if (d === 0 && /^(le|ge|leq|geq|lt|gt|ne|times|cdot|minus)$/.test(w) && i > a && t.slice(a, i).trim()) { out.push(t.slice(a, i)); a = i; }
        i += m ? m[0].length - 1 : 0; continue; }
      if (c === '{') { d++; continue; } if (c === '}') { d--; continue; }
      if (d === 0 && /[+\-=<>]/.test(c) && i > a) { const before = t.slice(a, i).trim(); if (before && !/[+\-=(\[{^_,<>]$/.test(before)) { out.push(t.slice(a, i)); a = i; } }
    }
    out.push(t.slice(a));
    return out.map(texTrim).filter(Boolean);
  }
  /* PDF text: a character the embedded fonts lack is written as one they have (RPFIX 2026-12-08), else "?" (listed in the warnings).
     Used only where the font has no glyph (STANDIN, in build, is used always). ᵧ (U+1D67, the subscript gamma) is written as y
     (YSUB, 2026-12-13): the tools use it as the subscript y (Unicode has none): Fᵧ, eᵧ, fᵧ. */
  const FALLBACK = { '⇒': '→', '⇐': '←', '↗': '↑', '↖': '↑', '↘': '↓', '↙': '↓', '∥': '||', '⚠': '(!)', 'ℹ': '(i)', '⊕': '(+)', '∮': '∫',
    '∝': '~', 'ᵀ': 'T', '\u20d7': '', '◀': '◄', '▶': '►', '⊗': '(x)', '⊥': 'perp.', '★': '*', '◆': '◊', '▸': '›', 'ᴄ': 'C', 'ʀ': 'R', 'ᴛ': 'T', 'ᶠ': 'f',
    'ₕ': 'h', 'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't', 'ᵢ': 'i', 'ⱼ': 'j', 'ᵣ': 'r', 'ᵤ': 'u', 'ᵥ': 'v',
    'ᵦ': 'β', 'ᵧ': 'y', 'ᵨ': 'ρ', 'ᵩ': 'φ', 'ᵪ': 'χ', 'ⁱ': 'i', '₊': '+', '₋': '-', '₌': '=', '₍': '(', '₎': ')', '⁺': '+', '⁼': '=', '⁽': '(', '⁾': ')',
    '☐': '[ ]', '☑': '[x]', '☒': '[x]' };
  /* atoms: words (one or more fragments, no break inside), glue (a breakable space) and hard breaks. A run is { t, f, s, z, dy, c, … } (text)
     or { box: { w, asc, desc }, … }, or { br: true }. measure(run) -> the width of run.t. */
  const metr = r => r.box ? { asc: r.box.asc - (r.dy || 0), desc: r.box.desc + (r.dy || 0) } : { asc: 0.93 * r.z - (r.dy || 0), desc: 0.27 * r.z + (r.dy || 0) };
  function atomize(runs, measure) {
    const out = []; let cur = null;
    const word = () => cur || (cur = { frags: [], w: 0, asc: 0, desc: 0 });
    const flush = () => { if (cur) { out.push(cur); cur = null; } };
    const put = f => { const a = word(), m = metr(f); f.w = f.box ? f.box.w : measure(f); a.frags.push(f); a.w += f.w; a.asc = Math.max(a.asc, m.asc); a.desc = Math.max(a.desc, m.desc); };
    (runs || []).forEach(r => {
      if (!r) return;
      if (r.br) { flush(); out.push({ hard: true, w: 0, asc: 0, desc: 0 }); return; }
      if (r.box) { put({ ...r }); return; }
      String(r.t == null ? '' : r.t).split(/( +|\u200b)/).forEach(p => {
        if (!p) return;
        if (p === '\u200b' || /^ +$/.test(p)) { flush(); const m = metr(r); out.push({ glue: true, w: p === '\u200b' ? 0 : measure({ ...r, t: ' ' }), asc: m.asc, desc: m.desc }); return; }
        put({ ...r, t: p });
      });
    });
    flush(); return out;
  }
  /* split a word wider than the width into pieces at character boundaries (a long number in a narrow cell) */
  function splitWord(a, width, measure) {
    const pieces = []; let cur = { frags: [], w: 0, asc: a.asc, desc: a.desc };
    a.frags.forEach(f => {
      if (f.box || cur.w + f.w <= width) { if (cur.frags.length && cur.w + f.w > width) { pieces.push(cur); cur = { frags: [], w: 0, asc: a.asc, desc: a.desc }; } cur.frags.push(f); cur.w += f.w; return; }
      let s = '';
      for (const ch of f.t) {
        const w = measure({ ...f, t: s + ch });
        if (cur.w + w > width && (s || cur.frags.length)) {
          if (s) { const g = { ...f, t: s, w: measure({ ...f, t: s }) }; cur.frags.push(g); cur.w += g.w; }
          pieces.push(cur); cur = { frags: [], w: 0, asc: a.asc, desc: a.desc }; s = ch;
        } else s += ch;
      }
      if (s) { const g = { ...f, t: s, w: measure({ ...f, t: s }) }; cur.frags.push(g); cur.w += g.w; }
    });
    if (cur.frags.length) pieces.push(cur);
    return pieces;
  }
  /* lines: [{ atoms: [{ …atom, x }], w, asc, desc, h }]; a line holds at least one word; glue at a line's end is dropped */
  function breakLines(atoms, width, measure, minH) {
    const lines = []; let line = null, glue = null;
    const start = () => (line = { atoms: [], w: 0, asc: 0, desc: 0 });
    const end = () => { if (line && (line.atoms.length || line.hard)) { line.h = Math.max(minH || 0, line.asc + line.desc); lines.push(line); } line = null; glue = null; };
    const add = a => { if (!line) start(); if (glue && line.atoms.length) { line.w += glue.w; } glue = null; line.atoms.push({ ...a, x: line.w }); line.w += a.w; line.asc = Math.max(line.asc, a.asc); line.desc = Math.max(line.desc, a.desc); };
    (atoms || []).forEach(a => {
      if (a.hard) { if (!line) start(); line.hard = true; if (!line.atoms.length) { line.asc = Math.max(line.asc, a.asc); } end(); return; }
      if (a.glue) { if (line && line.atoms.length) glue = a; if (line) { line.asc = Math.max(line.asc, a.asc); line.desc = Math.max(line.desc, a.desc); } return; }
      const need = (line ? line.w : 0) + (glue && line && line.atoms.length ? glue.w : 0) + a.w;
      if (line && line.atoms.length && need > width + 0.01) end();
      if (a.w > width + 0.01 && measure && a.frags.some(f => !f.box)) { const P = splitWord(a, width, measure); P.forEach((q, i) => { if (i) end(); add(q); }); return; }
      add(a);
    });
    end();
    return lines;
  }
  /* column widths: min / max content widths per column; avail: the width available (cell padding included in min / max) */
  function colWidths(min, max, avail, wide) {
    const n = min.length, smin = min.reduce((a, b) => a + b, 0), smax = max.reduce((a, b) => a + b, 0);
    let w;
    if (smax <= avail) { w = max.slice(); if (wide && smax > 0) { const k = avail / smax; w = w.map(x => x * k); } }
    else if (smin <= avail) { const k = smax > smin ? (avail - smin) / (smax - smin) : 0; w = min.map((m, i) => m + (max[i] - m) * k); }
    else w = min.map(m => m * avail / smin);   // still too wide: shared out by the min widths (the cells break their words)
    return { w, scale: smin > avail ? avail / smin : 1, n };
  }
  /* paginate(blocks, H): place blocks on pages of body height H. A block: { h, mt (top margin, dropped at a page's top), keepNext (kept on
     the page of the next block), minRest (starts a new page when less is left), breakBefore (a new page unless the page is empty),
     row: { headH } (a table row: on a new page the table's header rows go first) }. Returns { at: [{ page, y, head }], pages, over: [i] }
     (over: blocks taller than a page, placed at a page's top). */
  function paginate(B, H) {
    const at = [], over = []; let page = 0, y = 0;
    const chain = i => { let s = 0; for (let j = i; j < B.length; j++) { s += (B[j].mt || 0) + B[j].h; if (!B[j].keepNext) break; } return s; };
    B.forEach((b, i) => {
      const fresh = () => { page++; y = 0; };
      if (b.breakBefore && y > 0) fresh();
      const need = b.keepNext && i + 1 < B.length ? Math.min(H, b.h + chain(i + 1)) : b.h;
      if (y > 0 && b.minRest && H - y - (b.mt || 0) < b.minRest) fresh();
      else if (y > 0 && y + (b.mt || 0) + need > H + 0.01) fresh();
      let head = false;
      if (b.row && y === 0 && i > 0 && (B[i - 1].row || B[i - 1].tableHead) && at[i - 1] && at[i - 1].page < page) { head = true; y = b.row.headH; }
      if (y > 0) y += b.mt || 0;
      if (b.h > H + 0.01) over.push(i);
      at.push({ page, y, head }); y += b.h;
    });
    return { at, pages: page + 1, over };
  }
  const fileName = s => (String(s == null ? '' : s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').replace(/^[-. ]+|[-. ]+$/g, '').slice(0, 120) || 'report');
  /* a PDF text string as UTF-16BE with its byte-order mark, one char code per byte (the outline titles: Greek, §, primes) */
  const utf16 = s => { let o = '\u00fe\u00ff'; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c > 0xffff) { const v = c - 0x10000, a = 0xd800 + (v >> 10), b = 0xdc00 + (v & 1023); o += String.fromCharCode(a >> 8, a & 255, b >> 8, b & 255); } else o += String.fromCharCode(c >> 8, c & 255); } return o; };

  /* ---------- the libraries, loaded on first use ---------- */
  const script = (src, ms) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.dataset.rpdf = '1';
    const t = setTimeout(() => { s.onload = s.onerror = null; rej(new Error(`no answer from ${src.replace(/^https:\/\//, '').split('/')[0]} in ${ms / 1000} s`)); }, ms);
    s.onload = () => { clearTimeout(t); res(src); }; s.onerror = () => { clearTimeout(t); rej(new Error('could not load ' + src)); }; document.head.appendChild(s); });
  async function first(list, ok, ms) {   // the first URL of list that loads and gives the library (ok())
    const errs = [];
    for (const u of list) { if (ok()) return null; try { await script(u, ms); if (ok()) return u; errs.push(`${u}: loaded, but the library is missing`); } catch (e) { errs.push(e.message); } }
    if (ok()) return null;
    throw new Error(errs.join('; '));
  }
  let loading = null;
  const loaded = {};
  function load(say) {
    say = say || (() => {});
    if (!loading) loading = (async () => {
      say('Loading jsPDF…');
      loaded.jspdf = await first(URLS.jspdf, () => !!(window.jspdf && window.jspdf.jsPDF), TIMEOUT);
      say('Loading svg2pdf…');
      loaded.svg2pdf = await first(URLS.svg2pdf, () => !!(window.svg2pdf && window.svg2pdf.svg2pdf), TIMEOUT);
      say('Loading MathJax (equations)…');
      if (!(window.MathJax && window.MathJax.tex2svg)) {
        if (window.MathJax && window.MathJax.version) throw new Error('this page already has MathJax without its SVG output');
        window.MathJax = { loader: { load: [] }, tex: { macros: { minus: '-' } }, svg: { fontCache: 'none' },
          options: { enableMenu: false }, startup: { typeset: false } };
        loaded.mathjax = await first(URLS.mathjax, () => !!(window.MathJax && window.MathJax.startup && window.MathJax.startup.promise), TIMEOUT);
        await window.MathJax.startup.promise;
        if (!window.MathJax.tex2svg) throw new Error('MathJax loaded without tex2svg');
      }
      say('Loading the fonts…');
      if (!window.SharedReportPdfFonts) await first([BASE + 'report-pdf-fonts.js'], () => !!window.SharedReportPdfFonts, TIMEOUT);
      await faces();
      return { jsPDF: window.jspdf.jsPDF, svg2pdf: window.svg2pdf.svg2pdf, MathJax: window.MathJax, fonts: window.SharedReportPdfFonts, from: { ...loaded } };
    })().catch(e => { loading = null; if (e && /could not load|no answer|missing/.test(e.message) && !/report-pdf-fonts/.test(e.message)) e.cdn = true; throw e; });
    return loading;
  }
  /* the same fonts for the browser (FontFace from the base64 data; no fetch): svg2pdf measures the figures' text in the page */
  let facesDone = false;
  async function faces() {
    if (facesDone || typeof FontFace === 'undefined' || !document.fonts) return; facesDone = true;
    const F = window.SharedReportPdfFonts, b64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
    for (const [k, v] of Object.entries(F.files)) { const [fam, st] = k.split('-');
      try { const ff = new FontFace(F.families[fam], b64(v), { weight: /bold/.test(st) ? '700' : '400', style: /italic/.test(st) ? 'italic' : 'normal' }); await ff.load(); document.fonts.add(ff); } catch (e) { /* measurement falls back */ } }
  }

  /* ---------- one build ---------- */
  const tick = () => new Promise(r => { if (typeof MessageChannel === 'undefined') { setTimeout(r, 0); return; } const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || '#000000'); const v = parseInt(m ? m[1] : '000000', 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  const STANDIN = { '✓': '√', '✔': '√', '✗': '×', '✘': '×', '≅': '≈', '℄': 'CL', '⁻': '-', '⅓': '1/3', '⅔': '2/3', '⌊': 'floor(', '⌋': ')', '⌈': 'ceil(', '⌉': ')', '\u2009': ' ', '\u202f': '\u00a0', '\u2002': ' ', '\u2003': ' ', '\u00ad': '' };

  async function build(model, opt) {
    opt = opt || {};
    const t0 = Date.now(), prog = (phase, done, total, text) => { if (opt.onProgress) opt.onProgress({ phase, done, total, text }); };
    const L = await load(t => prog('load', 0, 0, t));
    const SR = window.SharedReport, ST = window.SharedSteps;
    if (!SR || !ST) throw new Error('shared/report.js and shared/steps.js are needed');
    const rdoc = SR.build(model), M = model, warnings = [];
    const doc = new L.jsPDF({ unit: 'pt', format: 'letter', compress: true, putOnlyUsedFonts: true, floatPrecision: 3 });   // 3 decimals: the equations' glyph paths (svg2pdf writes 16)
    const FAM = L.fonts.families;
    Object.entries(L.fonts.files).forEach(([k, v]) => { const [fam, st] = k.split('-'); doc.addFileToVFS(`${FAM[fam]}-${st}.ttf`, v); doc.addFont(`${FAM[fam]}-${st}.ttf`, FAM[fam], st); });
    ['italic', 'bolditalic'].forEach(st => doc.addFont(`${FAM.sans}-${st === 'italic' ? 'normal' : 'bold'}.ttf`, FAM.sans, st));   // sans italic: the upright face (svg2pdf asks for it)
    doc.setFont(FAM.serif, 'normal');

    /* text: glyphs the fonts lack get a stand-in */
    const glyph = new Map(), miss = new Set();
    const has = ch => { if (glyph.has(ch)) return glyph.get(ch); let ok = true;
      try { doc.setFont(FAM.serif, 'normal'); const md = doc.getFont().metadata; ok = !!(md && md.characterToGlyph && md.characterToGlyph(ch.codePointAt(0))); } catch (e) { ok = true; }
      glyph.set(ch, ok); return ok; };
    const clean = t => { let o = ''; for (const ch of String(t)) { const c = ch.codePointAt(0); if (c < 32 || (c >= 127 && c < 160)) { o += ' '; continue; }
      if (STANDIN[ch] != null) { o += STANDIN[ch]; continue; } if (c < 128 || has(ch)) o += ch; else if (FALLBACK[ch] != null) o += FALLBACK[ch]; else { miss.add(ch); o += '?'; } } return o; };
    const UW = new Map();
    const measure = r => { const k = r.f + r.s + '|' + r.t; let u = UW.get(k); if (u == null) { doc.setFont(FAM[r.f], r.s); u = doc.getStringUnitWidth(r.t); UW.set(k, u); } return u * r.z; };
    const R = (t, o) => ({ t: clean(t), f: 'serif', s: 'normal', z: Z.body, dy: 0, c: C.ink, ...(o || {}) });
    const sty = (b, i) => (b && i ? 'bolditalic' : b ? 'bold' : i ? 'italic' : 'normal');
    const restyle = (r, b, i) => { const B = /bold/.test(r.s) || b, I = /italic/.test(r.s) || i; return sty(B, I); };

    /* HTML (SharedSteps' built-in notation, figure legends) -> runs */
    const tpl = h => { const t = document.createElement('template'); t.innerHTML = h; return t.content; };
    function htmlRuns(src, base, boxOf) {
      const root = typeof src === 'string' ? tpl(src) : src, out = [];
      const walk = (n, st) => {
        if (n.nodeType === 3) { const t = n.nodeValue.replace(/[\t\n\r ]+/g, ' '); if (t) out.push({ ...st, t: clean(st.bar ? [...t].map(c => c === ' ' ? c : c + '\u0304').join('') : t) }); return; }
        if (n.nodeType !== 1 && n.nodeType !== 11) return;
        const tag = (n.tagName || '').toLowerCase(), cl = n.classList;
        if (tag === 'script' || tag === 'style' || (cl && (cl.contains('katex-mathml') || cl.contains('va-hov')))) return;
        if (tag === 'svg') { const b = boxOf ? boxOf(n, st) : null; if (b) out.push({ ...st, box: b }); return; }
        if (tag === 'img') { const b = boxOf ? boxOf(n, st) : null; if (b) out.push({ ...st, box: b }); return; }
        if (tag === 'br') { out.push({ br: true }); return; }
        let s = st;
        if (tag === 'sub') s = { ...st, z: st.z * 0.72, dy: st.dy + st.z * 0.22 };
        else if (tag === 'sup') s = { ...st, z: st.z * 0.72, dy: st.dy - st.z * 0.36 };
        else if (tag === 'b' || tag === 'strong' || tag === 'th') s = { ...st, s: restyle(st, true, false) };
        else if (tag === 'i' || tag === 'em') s = { ...st, s: restyle(st, false, true) };
        if (cl && cl.contains('st-frac')) { const num = n.querySelector('.st-num'), den = n.querySelector('.st-den');
          const wrap = x => /[+\-−\s]/.test(x.textContent.trim());
          if (num) { if (wrap(num)) out.push({ ...s, t: '(' }); walk(num, s); if (wrap(num)) out.push({ ...s, t: ')' }); }
          out.push({ ...s, t: '/' });
          if (den) { if (wrap(den)) out.push({ ...s, t: '(' }); walk(den, s); if (wrap(den)) out.push({ ...s, t: ')' }); }
          return; }
        if (cl && cl.contains('st-bar')) s = { ...s, bar: true };
        const gap = cl && cl.contains('va-leg');   // a legend's items: apart, as the screen's flex gap
        n.childNodes.forEach(c => { walk(c, s); if (gap && c.nodeType === 1) out.push({ ...s, t: '    ' }); });
        if (tag === 'p' || tag === 'div' || tag === 'li') out.push({ br: true });
      };
      walk(root, base);
      while (out.length && out[out.length - 1].br) out.pop();
      return out;
    }
    /* SharedSteps' built-in HTML of a notation string (KaTeX hidden, as shared/report.js lite) */
    const LITE = new Map();
    const noKx = f => { const K = window.katex; try { if (K) window.katex = undefined; return f(); } finally { if (K) window.katex = K; } };
    const lite = t => { let h = LITE.get(t); if (h == null) { h = noKx(() => ST.toHTML(t)); LITE.set(t, h); } return h; };
    /* rich text of the model -> runs (the "see" rule of print, SEE1, as shared/report.js) */
    const SEE_BEFORE = /\bsee(?:\s+also)?\s*$/i, SEE_RUN = /^\s*(?:,|;|\/|&|and|or|to|–|-)\s*$/i;
    /* "φ_fF_nc" reaches the model as φ${}_{fF}$${}_{nc}$ (the app's text took each "_word" whole): a capital that ends a subscript and
       is followed by another subscript is set on the line, as meant (φ_f F_nc, φ_f R_h F_yf, φ_v V_n). In the PDF only; the model's text
       and the screen are not changed. */
    const subFix = t => String(t == null ? '' : t).replace(/\$\{\}_\{([a-z]+)([A-Z])\}\$(?=\$\{\}_\{)/g, (m, a, b) => '${}_{' + a + '}$' + b);
    function rich(text, base) {
      const out = []; let prev = '', seen = false;
      tokens(subFix(text)).forEach(tk => {
        if (tk.k === 'text') { out.push({ ...base, t: clean(tk.t) }); prev = tk.t; return; }
        if (tk.k === 'tab') { out.push({ ...base, t: clean(tk.t) }); prev = ''; seen = false; return; }
        if (tk.k === 'tex') { out.push(...htmlRuns(lite(tk.t), base)); prev = ''; seen = false; return; }
        const e = rdoc.index.get(tk.key);
        seen = SEE_BEFORE.test(prev) || (seen && SEE_RUN.test(prev)); prev = '';
        if (!e) { out.push({ ...base, t: '§?', s: 'bold', c: C.bad }); warnings.push('unresolved reference ' + tk.key); return; }
        if (!seen) out.push({ ...base, t: 'see ' });
        out.push({ ...base, t: '§' + e.n, c: C.link, link: e.anchor });
      });
      return out;
    }
    /* RPLAB (2026-12-23): $…$ notation in step labels and notes, topic titles and their references (shared/report.js nt); other text as before */
    const NT = /(\$(?![\s\d])[^$]+\$)/, nt = (s, base) => { s = String(s == null ? '' : s); return NT.test(s) ? s.split(NT).flatMap((p, i) => (i % 2 ? htmlRuns(lite(p.slice(1, -1)), base) : p ? [{ ...base, t: clean(p) }] : [])) : [{ ...base, t: clean(s) }]; };
    const sumRuns = (t, base) => { const l = t.res.label, k = '\u0001'; if (l == null || !NT.test(l)) return htmlRuns(noKx(() => ST.summary(t, true)), base);   // a topic's result line, its label set the same way
      return noKx(() => ST.summary({ ...t, res: { ...t.res, label: k } }, true)).split(k).flatMap((h, i) => [...(i ? nt(l, base) : []), ...(h ? htmlRuns(h, base) : [])]); };
    const keyRuns = (before, key, base) => { const e = rdoc.index.get(key); if (!e) return [{ ...base, t: ' §?', c: C.bad }];
      return [{ ...base, t: SEE_BEFORE.test(String(before == null ? '' : before)) ? ' ' : ' see ' }, { ...base, t: '§' + e.n, c: C.link, link: e.anchor }]; };
    /* step notes: "§<step id>" names another step (shared/report.js seeKey) */
    const SEE = /§([A-Za-z](?:[\w.]*\w)?)/g;
    const seeKey = (it, id) => { const k = (sc, i) => (sc ? sc + '/' + i : String(i));
      const a = it.see ? k(it.see, id) : null; if (a && rdoc.index.has(a)) return a;
      if (rdoc.index.has(k(it.scope, id))) return k(it.scope, id);
      const m = (it.steps || []).find(t => String(t.id).endsWith('.' + id)); return k(it.scope, m ? m.id : id); };
    const noteRich = (it, t, base) => { const ps = String(t).split(SEE), out = [];
      ps.forEach((p, i) => { if (i % 2 === 0) { if (p) out.push(...nt(p, base)); return; }   // the text of a note is plain (shared/report.js noteOf)
        const key = seeKey(it, p), e = rdoc.index.get(key);
        if (!e) { out.push({ ...base, t: '§?', c: C.bad }); return; }
        if (!/\bsee\s*$/i.test(ps[i - 1])) out.push({ ...base, t: 'see ' });
        out.push({ ...base, t: '§' + e.n, c: C.link, link: e.anchor }); });
      return out; };

    /* ---------- MathJax: TeX -> SVG boxes ---------- */
    const MJ = L.MathJax, EQ = new Map(); let nEq = 0, eqErr = 0;
    /* the page's own MathJax may cache glyphs ("global": <use> of defs outside the SVG; "local": defs inside it), which svg2pdf cannot
       draw: each conversion here runs with fontCache "none" (glyphs as paths) and the page's setting is put back at once (RPFIX
       2026-12-08; the conversion is synchronous, so the page's own typesetting never sees the change) */
    const OJ = MJ.startup && (MJ.startup.output || (MJ.startup.document && MJ.startup.document.outputJax));
    function tex(t) {
      let e = EQ.get(t); if (e) return e;
      let svg = null, err = false;
      const fc = OJ && OJ.options ? OJ.options.fontCache : null;
      try { if (fc != null) OJ.options.fontCache = 'none';
        const node = MJ.tex2svg('\\displaystyle ' + t, { display: false }); svg = node.querySelector('svg'); err = !!(svg && svg.querySelector('[data-mjx-error], merror, [data-mml-node="merror"]')); }
      catch (x) { err = true; }
      finally { if (fc != null) OJ.options.fontCache = fc; }
      if (!svg || err) { eqErr++; warnings.push('equation not set by MathJax (text instead): ' + t.slice(0, 80)); e = { err: true }; EQ.set(t, e); return e; }
      const vb = (svg.getAttribute('viewBox') || '0 0 0 0').split(/[\s,]+/).map(Number);
      svg.removeAttribute('width'); svg.removeAttribute('height'); svg.removeAttribute('style'); svg.removeAttribute('role'); svg.removeAttribute('focusable');
      svg.querySelectorAll('[fill="currentColor"]').forEach(x => x.setAttribute('fill', '#000000'));
      svg.querySelectorAll('[stroke="currentColor"]').forEach(x => x.setAttribute('stroke', '#000000'));
      svg.querySelectorAll('text').forEach(x => x.setAttribute('font-family', FAM.serif));
      e = { svg, em: { w: vb[2] / 1000, asc: -vb[1] / 1000, desc: (vb[3] + vb[1]) / 1000 }, text: noKx(() => ST.toText(t)) };
      EQ.set(t, e); nEq++; return e;
    }
    const eqBox = (t, z) => { const e = tex(t); if (e.err) return null; return { kind: 'eq', e, w: e.em.w * z, asc: e.em.asc * z, desc: e.em.desc * z, text: e.text }; };
    /* a step's equation line as SharedSteps.line builds it (the CMPL rules), with each TeX part caught on its way to KaTeX */
    function lineParts(s) {
      const parts = [], K = window.katex;
      window.katex = { renderToString: t => { parts.push(String(t).replace(/^\\displaystyle /, '')); return '\u0001' + (parts.length - 1) + '\u0002'; } };
      let h; try { h = ST.line({ ...s, value: null, unit: '' }, true); } finally { window.katex = K; }
      return String(h).split(/\u0001(\d+)\u0002/).map((x, i) => (i % 2 ? { tex: parts[+x] } : { html: x })).filter(p => p.tex != null || p.html);
    }
    let eqSplit = 0, eqScaled = 0, eqMinK = 1;
    const fit = (b, avail) => { if (b.w <= avail) return b; const k = avail / b.w; eqScaled++; eqMinK = Math.min(eqMinK, k); return { ...b, w: b.w * k, asc: b.asc * k, desc: b.desc * k }; };
    const eqRuns = (s, base, avail) => { const out = [];
      lineParts(s).forEach(p => { if (p.html != null) { out.push(...htmlRuns(p.html, base)); return; }
        let b = eqBox(p.tex, Z.eq); if (!b) { out.push(...htmlRuns(lite(p.tex), base)); return; }
        if (b.w > avail) { const P = splitTex(p.tex), B = P.length > 1 ? P.map(x => eqBox(x, Z.eq)) : null;
          if (B && B.every(Boolean)) { eqSplit++; B.forEach((q, i) => { if (i) out.push({ ...base, t: '\u200b' }); out.push({ ...base, box: fit(q, avail) }); }); return; } }
        out.push({ ...base, box: fit(b, avail) }); });
      return out; };

    /* ---------- figures: the figure HTML laid out off screen with the page's styles ---------- */
    let stage = null;
    const stageEl = () => { if (stage) return stage; stage = document.createElement('div'); stage.className = 'rp'; stage.setAttribute('aria-hidden', 'true');
      stage.style.cssText = `position:absolute;left:-40000px;top:0;width:${Math.round(BODY_W * 4 / 3)}px;pointer-events:none;`;   // off screen but not hidden: the computed styles are copied
      stage.innerHTML = '<article class="rp-doc" style="padding:0;border:0;max-width:none;width:100%"></article>'; document.body.appendChild(stage); return stage; };
    const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity', 'fill-opacity', 'opacity', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline'];
    const famOf = cs => (/serif/i.test(cs.fontFamily) && !/sans/i.test(cs.fontFamily) ? FAM.serif : FAM.sans);
    /* a copy of a laid-out SVG with every computed style written as attributes (svg2pdf reads attributes, not the page's style sheets) */
    function inlined(src) {
      const cp = src.cloneNode(true), A = [src, ...src.querySelectorAll('*')], B = [cp, ...cp.querySelectorAll('*')], drop = [], halo = [], texts = [];
      A.forEach((el, i) => {
        const d = B[i], cs = getComputedStyle(el);
        if (cs.display === 'none' || (cs.visibility === 'hidden' && el !== src) || /^(foreignObject|title|desc|script|style)$/i.test(el.tagName)) { drop.push(d); return; }
        PROPS.forEach(p => { let v = cs.getPropertyValue(p); if (!v) return; if (p === 'font-size' || p === 'stroke-width') v = String(parseFloat(v)); if (p === 'stroke-dasharray' && v === 'none') return;
          if (p === 'font-weight') v = parseInt(v, 10) >= 600 || v === 'bold' ? 'bold' : 'normal';   // the embedded fonts have two weights
          if (p === 'font-style') v = /italic|oblique/.test(v) ? 'italic' : 'normal';
          d.setAttribute(p, v); });
        d.setAttribute('font-family', famOf(cs));
        d.removeAttribute('class'); d.removeAttribute('style');
        if (/^(text|tspan)$/i.test(el.tagName)) { d.setAttribute('font-family', famOf(cs));
          if (el.tagName.toLowerCase() === 'text') { texts.push([el, d]); if (/^stroke/.test(cs.paintOrder || '') && cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0) halo.push(d); } }
      });
      drop.forEach(d => d.remove());
      /* a <text> with <tspan>s (a subscript by baseline-shift, a smaller size): svg2pdf neither shifts the baseline nor always advances past
         the text before a tspan; each piece becomes its own <text> where the browser laid it out (getStartPositionOfChar) */
      const split = new Set();
      texts.forEach(([el, d]) => {
        if (!d.parentNode) return;
        if (!el.querySelector('tspan')) { d.textContent = clean(d.textContent); return; }
        /* RPFIG: i counts the characters the browser lays out: a run of spaces is one, none at the start (unless white space is kept) */
        const segs = []; let i = 0, sp = true; const keep = /pre|break-spaces/.test(getComputedStyle(el).whiteSpace);
        const walk = n => { n.childNodes.forEach(c => { if (c.nodeType === 3) { let t = c.nodeValue; if (!keep) { t = t.replace(/[ \t\n\r]+/g, ' '); if (sp && t[0] === ' ') t = t.slice(1); if (t) sp = t.endsWith(' '); }
          if (t.length) segs.push({ t, i, el: c.parentNode }); i += t.length; } else if (c.nodeType === 1 && c.tagName.toLowerCase() === 'tspan') walk(c); }); };
        walk(el);
        [el, ...el.querySelectorAll('tspan')].forEach(n => { n.style.fontFamily = famOf(getComputedStyle(n)); });   // RPFIG: measured in the font the PDF writes (el is the staged copy)
        let pos; try { pos = segs.map(g => el.getStartPositionOfChar(g.i)); } catch (e) { d.textContent = clean(d.textContent); return; }
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); if (d.getAttribute('transform')) g.setAttribute('transform', d.getAttribute('transform'));
        segs.forEach((sg, k) => { if (!sg.t.trim()) return; const t = d.cloneNode(false), cs = getComputedStyle(sg.el);
          ['transform', 'x', 'y', 'dx', 'dy', 'text-anchor'].forEach(a => t.removeAttribute(a));
          t.setAttribute('x', String(pos[k].x)); t.setAttribute('y', String(pos[k].y)); t.setAttribute('text-anchor', 'start'); t.setAttribute('font-size', String(parseFloat(cs.fontSize)));
          if (sg.el !== el) { t.setAttribute('fill', cs.fill); t.setAttribute('font-weight', parseInt(cs.fontWeight, 10) >= 600 ? 'bold' : 'normal'); }
          t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve'); t.textContent = clean(sg.t); g.appendChild(t); });
        d.parentNode.replaceChild(g, d);
        const hi = halo.indexOf(d); if (hi >= 0) { halo.splice(hi, 1, ...g.children); split.add(g); }
      });
      halo.forEach(d => { const h = d.cloneNode(true); h.setAttribute('fill', d.getAttribute('stroke')); h.setAttribute('stroke-linejoin', 'round');
        const g = d.parentNode; g.insertBefore(h, split.has(g) ? g.firstChild : d); d.setAttribute('stroke', 'none'); });   // RPLAB: the halos of a split text all lie under its letters (a subscript's halo covered the letter before it)
      const r = src.getBoundingClientRect();
      if (!cp.getAttribute('viewBox')) cp.setAttribute('viewBox', `0 0 ${r.width || 100} ${r.height || 100}`);
      cp.removeAttribute('width'); cp.removeAttribute('height'); cp.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      return cp;
    }
    const BIG = el => el.tagName.toLowerCase() === 'svg' && !el.classList.contains('va-mini') && el.getBoundingClientRect().width > 60;
    /* an <img> whose source is SVG (data:image/svg+xml, or a .svg file) cannot be written as a PNG (RPFIX 2026-12-08: it was skipped with
       a warning): a data: SVG is put in its place as inline <svg> at the image's size (drawn as vectors, its text in the embedded font);
       a .svg file is drawn into a canvas (a PNG; skipped with a warning when the browser does not allow it) */
    const SVGSRC = /^data:image\/svg\+xml/i, SVGFILE = /\.svg(?:[?#]|$)/i;
    async function svgImgs(root) {
      for (const n of root.querySelectorAll('img')) {
        const src = n.getAttribute('src') || ''; if (!SVGSRC.test(src) && !SVGFILE.test(src)) continue;
        if (!SVGSRC.test(src) && !n.complete) await Promise.race([new Promise(r => { n.onload = n.onerror = r; }), new Promise(r => setTimeout(r, 3000))]);
        svgImg(n, src);
      }
    }
    function svgImg(n, src) {
      const r = n.getBoundingClientRect(), aw = parseFloat(n.getAttribute('width')), ah = parseFloat(n.getAttribute('height'));
      if (SVGSRC.test(src)) {
        let txt = ''; try { const i = src.indexOf(','), head = src.slice(0, i); txt = /;base64/i.test(head) ? decodeURIComponent(escape(atob(src.slice(i + 1)))) : decodeURIComponent(src.slice(i + 1)); } catch (e) { warnings.push('an SVG image could not be read'); return; }
        const s = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
        if (!s || s.tagName.toLowerCase() !== 'svg' || s.querySelector('parsererror')) { warnings.push('an SVG image could not be read'); return; }
        const sw = parseFloat(s.getAttribute('width')), sh = parseFloat(s.getAttribute('height'));
        if (!s.getAttribute('viewBox') && sw && sh) s.setAttribute('viewBox', `0 0 ${sw} ${sh}`);
        const vb = (s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        let w = r.width || aw || sw || vb[2] || 300, h = r.height || ah || (vb[2] ? w * vb[3] / vb[2] : sh || 150);
        if (!r.height && ah && !aw && vb[3]) w = h * vb[2] / vb[3];
        const el = document.importNode(s, true); el.setAttribute('width', String(w)); el.setAttribute('height', String(h));
        if (n.getAttribute('style')) el.setAttribute('style', n.getAttribute('style')); else el.removeAttribute('style');
        if (n.getAttribute('class')) el.setAttribute('class', n.getAttribute('class'));
        n.parentNode.replaceChild(el, n); return; }
      try { if (!n.complete || !n.naturalWidth) throw new Error('not loaded');
        const w = r.width || aw || n.naturalWidth, h = r.height || ah || n.naturalHeight, c = document.createElement('canvas');
        c.width = Math.round(w * 3); c.height = Math.round(h * 3); c.getContext('2d').drawImage(n, 0, 0, c.width, c.height);
        const png = c.toDataURL('image/png'); n.style.width = w + 'px'; n.style.height = h + 'px'; n.setAttribute('src', png); }
      catch (e) { warnings.push('an SVG image file not written: ' + src.slice(0, 80)); }
    }
    async function figure(it) {
      const host = stageEl().firstChild; host.innerHTML = `<figure class="rp-fig" style="margin:0">${it.svg || ''}</figure>`;
      const fig = host.firstChild, parts = [], k = 0.75;   // CSS px -> pt
      await svgImgs(fig);
      const box = (n, st) => { const r = n.getBoundingClientRect(); if (!r.width || !r.height) return null; let w = r.width * k, h = r.height * k;
        const cap = (st && st.z ? st.z : 9) * 1.1; if (h > cap) { w *= cap / h; h = cap; }   // a swatch in a legend line: at most the text's height
        if (n.tagName.toLowerCase() === 'img') return { kind: 'img', src: n.src, w, asc: h * 0.8, desc: h * 0.2 };
        return { kind: 'svg', svg: inlined(n), w, asc: h * 0.75, desc: h * 0.25 }; };
      const visit = el => {
        [...el.childNodes].forEach(n => {
          if (n.nodeType === 3) { if (n.nodeValue.trim()) parts.push({ runs: htmlRuns(n, R('', { f: 'sans', z: 8 }), box) }); return; }
          if (n.nodeType !== 1) return;
          const tag = n.tagName.toLowerCase();
          if (tag === 'svg' && BIG(n)) { const r = n.getBoundingClientRect(); parts.push({ svg: inlined(n), w: r.width * k, h: r.height * k }); return; }
          if (tag === 'img') { const r = n.getBoundingClientRect(); if (r.width) parts.push({ img: n.src, w: r.width * k, h: r.height * k }); return; }
          if (tag === 'canvas') { try { const r = n.getBoundingClientRect(); parts.push({ img: n.toDataURL('image/png'), w: r.width * k, h: r.height * k }); warnings.push('a figure canvas written as an image'); } catch (e) { /* tainted */ } return; }
          if ([...n.querySelectorAll('svg, img, canvas')].some(x => x.tagName.toLowerCase() !== 'svg' || BIG(x))) { visit(n); return; }
          const cs = getComputedStyle(n); if (cs.display === 'none') return;
          const runs = htmlRuns(n, R('', { f: 'sans', z: Math.min(9, parseFloat(cs.fontSize) * k || 8), s: parseInt(cs.fontWeight, 10) >= 600 ? 'bold' : 'normal' }), box);
          if (runs.length) parts.push({ runs, legend: n.classList.contains('va-leg') });
        });
      };
      visit(fig);
      host.innerHTML = '';
      return parts;
    }

    /* ---------- blocks ---------- */
    const W = BODY_W, blocks = [];
    const para = (runs, width, align) => { const lines = breakLines(atomize(runs, measure), width, measure); return { lines, h: lines.reduce((s, l) => s + l.h, 0), w: width, align }; };
    const runsW = runs => atomize(runs, measure).reduce((s, a) => s + a.w, 0);
    const push = b => { blocks.push(b); return b; };
    let secIx = -1;
    const anchor = (b, id, dy) => { (b.anchors || (b.anchors = [])).push([id, dy || 0]); };

    /* front matter: cover */
    const I = M.info || [], rows3 = []; for (let i = 0; i < I.length; i += 3) rows3.push(I.slice(i, i + 3));
    rows3.forEach(r => { const cw = W / 3, cells = r.map(([l, v]) => ({ l: para([R(l, { s: 'italic', z: 8 })], cw - 8), v: para([R(v == null || v === '' ? '—' : String(v), { z: 10 })], cw - 8) }));
      const h = 3 + Math.max(...cells.map(c => c.l.h + c.v.h)) + 3;
      push({ kind: 'tb', h, cells, cw }); });
    push({ kind: 'title', mt: 18, h: 0, p: para([R(M.title || 'Calculation report', { f: 'sans', s: 'bold', z: 21 })], W) });
    if (M.subtitle) push({ kind: 'p', mt: 4, p: para([R(M.subtitle, { f: 'sans', s: 'bold', z: 12 })], W) });
    if (M.code) push({ kind: 'p', mt: 4, p: para([R(M.code, { f: 'sans', z: 12 })], W), rule: true });
    if (M.refs && M.refs.length) {
      push({ kind: 'hx', mt: 16, keepNext: true, p: para([R('REFERENCES', { s: 'bold', z: 12, u: true })], W) });
      const lw = Math.min(W * 0.3, Math.max(...M.refs.map(([a]) => runsW([R(a, { s: 'bold', z: 10 })]))) + 14);
      M.refs.forEach(([a, b]) => { const pa = para([R(a, { s: 'bold', z: 10 })], lw - 14), pb = para(rich(b, R('', { z: 10 })), W - lw); push({ kind: 'kv2', mt: 2, lw, pa, pb, h: Math.max(pa.h, pb.h) }); });
    }
    /* contents */
    const TOC = [];
    push({ kind: 'hx', breakBefore: true, keepNext: true, p: para([R('CONTENTS', { s: 'bold', z: 12, u: true })], W), mt: 0 });
    rdoc.toc.forEach(s => {
      if (s.part) TOC.push(push({ kind: 'toc', mt: 8, lvl: 0, anchorId: s.part.id, p: para([R(s.part.title, { s: 'bold', z: Z.toc1 })], W - 40) }));
      TOC.push(push({ kind: 'toc', mt: 5, lvl: 1, anchorId: s.id, keepNext: s.subs.length > 0, p: para([R(`${s.n}. ${s.title}`, { s: 'bold', z: Z.toc1 })], W - 40) }));
      s.subs.forEach(q => TOC.push(push({ kind: 'toc', mt: 1, lvl: 2, anchorId: q.id, p: para([R(q.n + ' ', { z: Z.toc2 }), ...rich(q.title, R('', { z: Z.toc2 }))].map(r => (r.link ? { ...r, link: null, c: C.ink } : r)), W - 58) })));
    });
    let tocEnd = blocks.length;

    /* sections */
    prog('equations', 0, 1, 'Setting the equations…');
    let nStepsDone = 0; const nSteps = (M.sections || []).reduce((s, S) => s + (S.subs || []).reduce((a, q) => a + (q.items || []).reduce((b, it) => b + (it.type === 'steps' ? (it.steps || []).length : 0), 0), 0), 0);
    let lastTick = Date.now();
    const breathe = async () => { if (Date.now() - lastTick > 40) { await tick(); lastTick = Date.now(); if (opt.signal && opt.signal.cancelled) throw new Error('cancelled'); } };
    const STEPW = W, RES_GAP = 12, IND = 18;
    function stepBlock(it, s, i) {
      const lab = nt(s.label, R('', { z: Z.label })); if (s.ref) lab.push(...nt('  ' + s.ref, R('', { z: Z.ref, s: 'italic', c: C.grey })));
      const hasV = typeof s.value === 'number' || (s.value != null && s.value !== '');
      const vr = hasV ? htmlRuns(noKx(() => ST.line({ value: s.value, unit: s.unit, d: s.d }, true)), R('', { z: Z.res, s: s.ok === false ? 'bold' : 'normal', u: s.ok === false })) : [];
      if (s.ok === true) vr.push(R(' OK', { z: Z.ref })); else if (s.ok === false) vr.push(R(' NG', { z: Z.ref, s: 'bold', u: true }));
      let rw = runsW(vr); const rmax = W * 0.42; const res = vr.length ? para(vr, Math.min(rw, rmax) + 0.5, 'right') : null; if (res) rw = Math.max(...res.lines.map(l => l.w));
      const lw = W - (res ? rw + RES_GAP : 0);
      const pl = para(lab, lw);
      const er = eqRuns(s, R('', { z: Z.eq }), lw - IND);   // a part wider than the line: split at its operators, else scaled to fit
      const pe = er.length ? para(er, lw - IND) : null;
      let pn = null;
      if (s.note) { const P = ST.noteParts ? ST.noteParts(s.note) : null, base = R('', { z: 9, s: 'italic', c: C.note });
        if (!P) pn = [para(noteRich(it, s.note, base), W - IND)];
        else { pn = []; P.action.forEach(a => pn.push({ ...para(noteRich(it, a, { ...base, s: 'bold', c: C.ink }), W - IND - 9), bar: C.warn }));
          if (P.lead) pn.push(para(noteRich(it, P.lead, { ...base, s: 'bolditalic' }), W - IND));
          P.items.forEach(([l, t]) => pn.push({ ...para([R('• ', base), ...(l ? [...noteRich(it, l, { ...base, s: 'bolditalic' }), R(t ? ST.noteSep(l) : '', base)] : []), ...noteRich(it, t, base)], W - IND - 14), ind: 14 })); } }
      const top = 4, mid = (pl.h + (pe ? pe.h + 2 : 0));
      const h = top + Math.max(mid, res ? res.h : 0) + (pn ? pn.reduce((a, p) => a + p.h, 0) + 1 : 0) + 3;
      const b = { kind: 'step', h, pl, pe, pn, res, lw, rw, top, mid, ng: s.ok === false };
      anchor(b, it._anc[i], 0);
      return b;
    }
    function topicBlock(t, k, anchorId) {
      const runs = [R(`${k + 1}. `, { s: 'bold', z: Z.body }), ...nt(t.title, R('', { s: 'bold', z: Z.body }))];
      if (t.ref) runs.push(...nt('  ' + t.ref, R('', { s: 'italic', z: Z.ref, c: C.grey })));
      if (t.chip) runs.push(R('  [' + t.chip + ']', { s: 'bold', z: Z.ref }));
      const p1 = para(runs, W - 8), p2 = t.res ? para(sumRuns(t, R('', { z: Z.note })), W - 8) : null;
      const b = { kind: 'topic', mt: 8, keepNext: true, h: 2 + p1.h + (p2 ? p2.h : 0) + 2, p1, p2, bar: C['t' + t.cls] || C.topic };
      if (anchorId) anchor(b, anchorId, 0);
      return b;
    }
    const cellObj = c => (c && typeof c === 'object' ? c : { t: c }), tableSmall = [];
    function tableBlocks(it, fz0) {   // fz0: a smaller type, for a table whose longest words do not fit the page at 9.5 pt
      const fz = fz0 || Z.tbl, PADX = 5 * fz / Z.tbl, PADY = 2;
      const rowsOf = [it.head || [], ...(it.rows || []).map(r => (Array.isArray(r) ? r : r.cells))], cls = [null, ...(it.rows || []).map(r => (Array.isArray(r) ? '' : r.cls || ''))];
      const spanOf = o => Math.max(1, Math.round(+o.span) || 1);
      const ncol = Math.max(1, ...rowsOf.map(r => r.reduce((s, c) => s + spanOf(cellObj(c)), 0)));
      const runsOf = (c, th, rc) => { const o = cellObj(c), base = R('', { z: fz, s: th || rc === 'gov' ? 'bold' : o.cls === 'ng' ? 'bold' : o.cls === 'na' ? 'italic' : 'normal', c: o.cls === 'na' ? C.na : C.ink });
        const r = rich(o.t, base); if (o.key) r.push(...keyRuns(o.t, o.key, base)); return r; };
      const cells = rowsOf.map((r, ri) => { let col = 0; return r.map(c => { const o = cellObj(c), sp = spanOf(o), at = atomize(runsOf(c, ri === 0, cls[ri]), measure);
        const mx = at.reduce((s, a) => s + a.w, 0), mn = o.n ? mx : Math.max(0, ...at.filter(a => !a.glue).map(a => a.w));
        const q = { o, col, sp, at, mn: mn + 2 * PADX, mx: mx + 2 * PADX, th: ri === 0 }; col += sp; return q; }); });
      const mn = new Array(ncol).fill(2 * PADX + 4), mx = new Array(ncol).fill(2 * PADX + 4);
      cells.forEach(r => r.forEach(q => { if (q.sp === 1) { mn[q.col] = Math.max(mn[q.col], q.mn); mx[q.col] = Math.max(mx[q.col], q.mx); } }));
      cells.forEach(r => r.forEach(q => { if (q.sp > 1) { const s0 = mx.slice(q.col, q.col + q.sp).reduce((a, b) => a + b, 0); if (s0 < q.mx) { const k = q.mx / s0; for (let j = q.col; j < q.col + q.sp; j++) mx[j] *= k; } } }));
      const cw = colWidths(mn, mx, W, !!it.wide);
      if (cw.scale < 1 && !fz0) return tableBlocks(it, Z.tbl * Math.max(0.65, cw.scale * 0.98));   // the type made smaller (not below 0.65 × 9.5 = 6.2 pt) so the words fit
      if (cw.scale < 1) warnings.push(`a table of ${ncol} columns does not fit the page even at ${fz.toFixed(1)} pt (${String(it.caption || it.title || (it.head || []).map(c => cellObj(c).t).join(' | ')).slice(0, 90)}): words broken`);
      if (fz0) tableSmall.push(+fz.toFixed(1));
      const xs = [0]; cw.w.forEach((w, j) => xs.push(xs[j] + w));
      const rowB = (r, ri) => { const L = r.map(q => { const w = xs[q.col + q.sp] - xs[q.col]; const lines = breakLines(q.at, w - 2 * PADX, measure); return { q, w, lines, h: lines.reduce((s, l) => s + l.h, 0) }; });
        return { kind: 'trow', th: ri === 0, cells: L, h: Math.max(...L.map(c => c.h), fz * 1.2) + 2 * PADY, xs, PADX, PADY, cls: cls[ri] }; };
      const head = rowB(cells[0], 0), out = [];
      const tw = xs[xs.length - 1];
      if (it.title && it.title !== it.caption) out.push({ kind: 'p', mt: 8, keepNext: true, p: para(rich(it.title, R('', { z: Z.cap, s: 'bold' })), W) });
      if (it.caption) out.push({ kind: 'p', mt: it.title ? 2 : 8, keepNext: true, p: para(rich(it.caption, R('', { z: Z.cap, s: 'bold' })), W) });
      out.push({ ...head, mt: it.caption || it.title ? 2 : 6, keepNext: cells.length > 1, tableHead: true, tw });
      cells.slice(1).forEach((r, k) => out.push({ ...rowB(r, k + 1), row: { headH: head.h, head }, tw }));
      if (out.length) out[out.length - 1].mb = 6;
      return out;
    }
    async function figureBlocks(it) {
      const parts = await figure(it), out = [];
      let maxH = BODY_H * 0.8;
      parts.forEach(p => {
        if (p.svg || p.img) { let w = Math.min(p.w, W), h = p.h * w / p.w; if (h > maxH) { w *= maxH / h; h = maxH; }
          out.push({ kind: 'fig', svg: p.svg, img: p.img, w, h, x: (W - w) / 2 }); }
        else if (p.runs) out.push({ kind: 'p', p: para(p.runs, W), mt: 2 });
      });
      if (it.caption) out.push({ kind: 'p', mt: 2, p: para(rich(it.caption, R('', { z: Z.cap, s: 'italic' })), W) });
      let h = out.reduce((s, b) => s + (b.mt || 0) + (b.h != null ? b.h : b.p.h), 0);
      if (h > BODY_H - 10) {   // the whole figure on one page: its graphics scaled down (legends and captions keep their size)
        const gh = out.filter(b => b.kind === 'fig').reduce((s, b) => s + b.h, 0), k = Math.max(0.3, (BODY_H - 10 - (h - gh)) / gh);
        out.forEach(b => { if (b.kind === 'fig') { b.w *= k; b.h *= k; b.x = (W - b.w) / 2; } });
        h = out.reduce((s, b) => s + (b.mt || 0) + (b.h != null ? b.h : b.p.h), 0);
        if (h > BODY_H) warnings.push('a figure taller than a page: ' + String(it.caption || '').slice(0, 60));
      }
      return [{ kind: 'group', mt: 6, h: h + 4, parts: out }];
    }
    let nItems = 0; const nAll = (M.sections || []).reduce((s, S) => s + (S.subs || []).reduce((a, q) => a + (q.items || []).length, 0), 0);
    for (let si = 0; si < (M.sections || []).length; si++) {
      const S = M.sections[si], T = rdoc.toc[si];
      if (T.part) { const b = push({ kind: 'part', breakBefore: true, keepNext: true, mt: 0, p: para([R(T.part.title, { f: 'sans', s: 'bold', z: 15 })], W) }); anchor(b, T.part.id, 0); }
      const hb = push({ kind: 'h1', sec: si, mt: 16, minRest: H1_REST, keepNext: true, p: para([R(`${T.n}. ${String(S.title).toUpperCase()}`, { s: 'bold', z: Z.h1, u: true })], W), mb: 8 });
      anchor(hb, T.id, 0);
      if (S.note) push({ kind: 'p', mt: 3, p: para(rich(S.note, R('', { z: Z.note, s: 'italic' })), W) });
      for (let qi = 0; qi < (S.subs || []).length; qi++) {
        const q = S.subs[qi], Q = T.subs[qi];
        const ref = q.ref ? para([R(q.ref, { z: Z.ref, s: 'italic', c: C.grey })], W * 0.4) : null;
        const h2 = push({ kind: 'h2', mt: 12, keepNext: true, minRest: 60, p: para([R(Q.n + ' ', { s: 'bold', z: Z.h2 }), ...rich(q.title, R('', { s: 'bold', z: Z.h2 }))], W - (ref ? ref.lines[0].w + 10 : 0)), ref, mb: 4 });
        anchor(h2, Q.id, 0);
        for (const it of (q.items || [])) {
          nItems++;
          if (it.topic) { const t = it.topic; blocks.push(topicBlock({ ...t, title: t.title }, (t.no != null ? +t.no : 1) - 1, it._tp)); }
          if (it.type === 'steps') {
            if (it.title) push({ kind: 'p', mt: 8, keepNext: true, p: para(rich(it.title, R('', { s: 'bolditalic', z: Z.h3 })), W) });
            const tp = new Map(); { let j = 0; (it.topics || []).forEach((t, k) => { tp.set(j, [t, k]); j += t.n; }); }
            for (let i = 0; i < (it.steps || []).length; i++) {
              if (tp.has(i)) { const [t, k] = tp.get(i); push(topicBlock(t, k, null)); }
              push(stepBlock(it, it.steps[i], i)); nStepsDone++;
              await breathe(); prog('equations', nStepsDone, nSteps, `Setting the equations: step ${nStepsDone} of ${nSteps}`);
            }
          } else if (it.type === 'table') tableBlocks(it).forEach(push);
          else if (it.type === 'figure') { (await figureBlocks(it)).forEach(push); await breathe(); }
          else if (it.type === 'note') { const b = rich(it.text, R('', { z: Z.note, s: it.warn ? 'normal' : 'italic' })); push({ kind: 'p', mt: 3, mb: 4, p: para(b, W - (it.warn ? 9 : 0)), bar: it.warn ? C.warn : null }); }
          else if (it.type === 'kv') {
            const lw = Math.min(W * 0.45, Math.max(...(it.rows || []).map(r => runsW(rich(r[0], R('', { z: Z.kv })))), 20) + 14);
            (it.rows || []).forEach((r, k) => { const pa = para(rich(r[0], R('', { z: Z.kv })), lw - 14), vb = rich(r[1], R('', { z: Z.kv })); if (r[2]) vb.push(...keyRuns(r[1], r[2], R('', { z: Z.kv })));
              const pb = para(vb, W - lw); push({ kind: 'kv2', mt: k ? 0 : 3, lw, pa, pb, h: Math.max(pa.h, pb.h) + 2, dot: true }); });
          }
        }
      }
    }
    if (stage) { stage.remove(); stage = null; }
    blocks.forEach(b => { if (b.h == null) b.h = (b.p ? b.p.h : 0) + (b.mb || 0); else if (b.mb && b.kind !== 'step') b.h += 0; });
    blocks.forEach(b => { if (b.kind === 'title') b.h = b.p.h; if (b.rule) b.h += 8; });

    /* ---------- pagination ---------- */
    prog('layout', 0, 1, 'Laying out the pages…');
    // the cover alone on page 1: contents start a new page (breakBefore above); the sections start a new page after the contents
    if (blocks[tocEnd]) blocks[tocEnd].breakBefore = true;
    const PZ = paginate(blocks, BODY_H);
    if (PZ.over.length) warnings.push(`${PZ.over.length} block(s) taller than a page (cut at the bottom): ` + PZ.over.slice(0, 5).map(i => blocks[i].kind).join(', '));
    const NP = PZ.pages;
    const ANC = new Map();
    blocks.forEach((b, i) => (b.anchors || []).forEach(([id, dy]) => ANC.set(id, { page: PZ.at[i].page + 1, y: PG.top + PZ.at[i].y + dy })));
    // the section of each page: the last section heading placed at or before the page's top
    const secOfPage = new Array(NP).fill(-1);
    // a page's section: the one in effect at its top (a section heading at the page's top counts; one lower down holds from the next page)
    { let cur = -1; for (let p = 0, bi = 0; p < NP; p++) { let top = cur; while (bi < blocks.length && PZ.at[bi].page === p) { if (blocks[bi].kind === 'h1') { if (PZ.at[bi].y === 0) top = blocks[bi].sec; cur = blocks[bi].sec; } bi++; } secOfPage[p] = top; } }

    /* ---------- drawing ---------- */
    const links = [];
    const setF = r => { doc.setFont(FAM[r.f], r.s); doc.setFontSize(r.z); const c = hex(r.c); doc.setTextColor(c[0], c[1], c[2]); };
    /* Equations (file size and time): each glyph outline MathJax uses is drawn once, by svg2pdf, into a form XObject (in the glyph's own
       units); an equation is a form XObject at its natural size that places those glyphs (the transforms of MathJax's SVG: translate,
       scale, matrix and nested <svg> viewports) and fills its rules (fraction bars, radical bars); it is drawn once and placed (scaled
       when fitted) wherever it is used. An equation with any other SVG content (text, lines, strokes, another transform) is drawn whole by
       svg2pdf into its form. */
    const FORMS = new Map(), GLYPHS = new Map(), NS = 'http://www.w3.org/2000/svg';
    const inForm = async f => { const ca = doc.compatAPI; doc.compatAPI = function () { return this; };   // svg2pdf switches back to compat at its end: not inside a form
      try { await f(); } finally { delete doc.compatAPI; if (doc.compatAPI !== ca) doc.compatAPI = ca; } };
    const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
    const ID = [1, 0, 0, 1, 0, 0];
    function tf(str) {   // an SVG transform list -> matrix, or null when it holds anything but translate / scale / matrix
      let m = ID; const re = /(\w+)\s*\(([^)]*)\)/g; let t, any = false; const s0 = String(str || '').trim(); if (!s0) return m;
      while ((t = re.exec(s0))) { any = true; const v = t[2].split(/[\s,]+/).filter(Boolean).map(Number); if (v.some(x => !isFinite(x))) return null;
        if (t[1] === 'translate') m = mul(m, [1, 0, 0, 1, v[0] || 0, v[1] || 0]);
        else if (t[1] === 'scale') m = mul(m, [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0]);
        else if (t[1] === 'matrix' && v.length === 6) m = mul(m, v);
        else return null; }
      return any ? m : null;
    }
    /* the glyphs and rules of a MathJax SVG with their matrices (root viewBox -> 0..w0 × 0..h0), or null (not that simple) */
    function eqParts(svg, w0, h0) {
      const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number); if (vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) return null;
      const out = [];
      const walk = (el, m) => {
        for (const n of el.children) {
          const t = n.tagName.toLowerCase(); if (t === 'title' || t === 'desc') continue;
          if (n.getAttribute('display') === 'none' || n.getAttribute('visibility') === 'hidden') continue;
          let k = m;
          if (n.hasAttribute('transform')) { const q = tf(n.getAttribute('transform')); if (!q) return false; k = mul(m, q); }
          if (t === 'g') { if (walk(n, k) === false) return false; continue; }
          if (t === 'svg') { const num = a => { const v = n.getAttribute(a); return v == null || v === '' ? null : /^-?[\d.]+$/.test(v) ? +v : NaN; };
            const x = num('x') || 0, y = num('y') || 0, w = num('width'), h = num('height'), v = (n.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
            if ([x, y].some(isNaN) || (w != null && isNaN(w)) || (h != null && isNaN(h))) return false;
            let q = mul(k, [1, 0, 0, 1, x, y]);
            if (v.length === 4 && v[2] > 0 && v[3] > 0 && w != null && h != null) q = mul(q, mul([w / v[2], 0, 0, h / v[3], 0, 0], [1, 0, 0, 1, -v[0], -v[1]]));
            if (walk(n, q) === false) return false; continue; }
          if (t === 'path') { if (parseFloat(n.getAttribute('stroke-width')) > 0 || n.getAttribute('stroke-dasharray')) return false; out.push({ d: n.getAttribute('d') || '', m: k }); continue; }
          if (t === 'rect') { const g = a => +n.getAttribute(a) || 0, x = g('x'), y = g('y'), w = g('width'), h = g('height');
            const P = [[x, y], [x + w, y + h]].map(([a, b]) => [k[0] * a + k[2] * b + k[4], k[1] * a + k[3] * b + k[5]]);
            out.push({ rect: [Math.min(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.abs(P[1][0] - P[0][0]), Math.abs(P[1][1] - P[0][1])] }); continue; }
          return false;   // text, line, use, …
        }
        return true;
      };
      const root = mul([w0 / vb[2], 0, 0, h0 / vb[3], 0, 0], [1, 0, 0, 1, -vb[0], -vb[1]]);
      return walk(svg, root) === false ? null : out;
    }
    async function glyphForm(d) {
      let key = GLYPHS.get(d); if (key) return key;
      key = 'rpdf-g-' + (GLYPHS.size + 1);
      const g = document.createElementNS(NS, 'svg'), q = document.createElementNS(NS, 'path');
      g.setAttribute('viewBox', '0 0 1 1'); g.setAttribute('width', '1'); g.setAttribute('height', '1'); g.setAttribute('overflow', 'visible');
      q.setAttribute('d', d); q.setAttribute('fill', '#000000'); g.appendChild(q);
      doc.beginFormObject(-4000, -4000, 12000, 12000, doc.unitMatrix);   // the bounding box only clips: wide enough for any glyph (1000 units = 1 em)
      await inForm(() => doc.svg(g, { x: 0, y: 0, width: 1, height: 1 }));
      doc.endFormObject(key); GLYPHS.set(d, key); return key;
    }
    let eqWhole = 0;
    async function eqForm(e, w0, h0) {
      const key = 'rpdf-eq-' + (FORMS.size + 1), P = eqParts(e.svg, w0, h0);
      if (!P) {
        eqWhole++;
        doc.beginFormObject(0, 0, w0, h0, doc.unitMatrix);
        await inForm(() => doc.svg(e.svg, { x: 0, y: 0, width: w0, height: h0 }));
        doc.endFormObject(key); return key;
      }
      for (const p of P) if (p.d != null) p.key = await glyphForm(p.d);
      doc.beginFormObject(0, 0, w0, h0, doc.unitMatrix);
      doc.setFillColor(0, 0, 0);
      P.forEach(p => { if (p.rect) doc.rect(p.rect[0], p.rect[1], p.rect[2], p.rect[3], 'F'); else doc.doFormObject(p.key, new doc.Matrix(p.m[0], p.m[1], p.m[2], p.m[3], p.m[4], p.m[5])); });
      doc.endFormObject(key); return key;
    }
    async function drawEq(b, x, top) {
      const e = b.e, w0 = e.em.w * Z.eq, h0 = (e.em.asc + e.em.desc) * Z.eq, k = w0 > 0 ? b.w / w0 : 1;
      doc.advancedAPI();
      try {
        let key = FORMS.get(e);
        if (!key) { key = await eqForm(e, w0, h0); FORMS.set(e, key); }
        doc.doFormObject(key, new doc.Matrix(k, 0, 0, k, x, top));
      } finally { doc.compatAPI(); }
    }
    async function drawBox(b, x, top) {
      if (b.kind === 'img' || b.img) { try { doc.addImage(b.src || b.img, 'PNG', x, top, b.w, b.asc + b.desc); } catch (e) { warnings.push('an image not written: ' + e.message); } return; }
      if (b.kind === 'eq') await drawEq(b, x, top);
      else await doc.svg(b.svg, { x, y: top, width: b.w, height: b.asc + b.desc });
      if (b.text) { const t = clean(b.text); doc.setFont(FAM.serif, 'normal'); const u = doc.getStringUnitWidth(t) || 1, z = Math.max(1, Math.min(Z.eq, b.w / u));
        doc.setFontSize(z); doc.text(t, x, top + b.asc, { renderingMode: 'invisible' }); }
    }
    async function drawLines(P, x, y, width) {
      for (const l of P.lines) {
        const off = P.align === 'right' ? width - l.w : P.align === 'center' ? (width - l.w) / 2 : 0, base = y + l.asc;
        const uLine = l.atoms.length > 1 && l.atoms.every(a => a.frags.every(f => f.u));   // a heading: one rule under the whole line, spaces included
        if (uLine) { doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.line(x + off, base + 1.5, x + off + l.w, base + 1.5); }
        for (const a of l.atoms) {
          let fx = x + off + a.x;
          for (const f of a.frags) {
            if (f.box) await drawBox(f.box, fx, base + (f.dy || 0) - f.box.asc);
            else if (f.t) { setF(f); doc.text(f.t, fx, base + (f.dy || 0)); if (f.u && !uLine) { const c = hex(f.c); doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(0.5); doc.line(fx, base + 1.5, fx + f.w, base + 1.5); } }
            if (f.link) links.push({ page: doc.internal.getCurrentPageInfo().pageNumber, x: fx, y: base - 0.8 * f.z, w: f.w, h: f.z * 1.05, to: f.link });
            fx += f.w;
          }
        }
        y += l.h;
      }
      return y;
    }
    const line = (x1, y1, x2, y2, c, w, dash) => { const k = hex(c); doc.setDrawColor(k[0], k[1], k[2]); doc.setLineWidth(w); if (dash) doc.setLineDashPattern(dash, 0); doc.line(x1, y1, x2, y2); if (dash) doc.setLineDashPattern([], 0); };
    const fill = (x, y, w, h, c) => { if (![x, y, w, h].every(Number.isFinite)) { warnings.push('a filled box with no size (skipped): ' + [x, y, w, h].join(',')); return; } const k = hex(c); doc.setFillColor(k[0], k[1], k[2]); doc.rect(x, y, w, h, 'F'); };
    const head = M.head || {}, hl = String(head.left || M.title || '').split('\n'), hr = String(head.right || '').split('\n'), hc = head.center ? String(head.center).split('\n') : null;
    function chrome(p) {   // header and footer of page p (0-based); the cover (page 1) has the footer only
      const k = hex(C.ink); doc.setTextColor(k[0], k[1], k[2]);
      if (p > 0) {
        doc.setFont(FAM.serif, 'normal'); doc.setFontSize(Z.head);
        hl.slice(0, 3).forEach((t, i) => doc.text(clean(t), PG.ml, 30 + i * 10.5));
        hr.slice(0, 3).forEach((t, i) => doc.text(clean(t), PG.w - PG.mr, 30 + i * 10.5, { align: 'right' }));
        const si = secOfPage[p], T = si >= 0 ? rdoc.toc[si] : null, ct = hc ? hc.join('  ') : T ? `§${T.n} ${M.sections[si].title}` : (p <= (PZ.at[tocEnd] ? PZ.at[tocEnd].page - 1 : 0) ? 'Contents' : '');
        if (ct) { doc.setFont(FAM.serif, 'bold'); doc.setFontSize(Z.head); let t = clean(ct); const max = BODY_W * 0.4; while (t.length > 8 && doc.getTextWidth(t) > max) t = t.slice(0, -2); if (t !== clean(ct)) t += '…';
          doc.text(t, PG.w / 2, 30, { align: 'center' }); }
        line(PG.ml, 58, PG.w - PG.mr, 58, C.ink, 0.6);
      }
      line(PG.ml, PG.bot + 14, PG.w - PG.mr, PG.bot + 14, C.ink, 0.6);
      doc.setFont(FAM.serif, 'normal'); doc.setFontSize(Z.head); doc.setTextColor(0, 0, 0);
      doc.text(clean(head.foot || M.title || ''), PG.ml, PG.bot + 26);
      doc.text(`Page ${p + 1} of ${NP}`, PG.w - PG.mr, PG.bot + 26, { align: 'right' });
    }
    async function drawRow(b, y) {
      const x0 = PG.ml;
      for (const c of b.cells) {
        const x = x0 + b.xs[c.q.col], o = c.q.o;
        if (b.th) fill(x, y, c.w, b.h, C.th); else if (C[o.cls] && o.cls !== 'na') fill(x, y, c.w, b.h, C[o.cls]);
        doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.rect(x, y, c.w, b.h, 'S');
        const al = b.th ? 'center' : o.n ? 'right' : null;
        for (const l of c.lines) l.al = al;
        let yy = y + b.PADY;
        for (const l of c.lines) { await drawLines({ lines: [l], align: al === 'center' ? 'center' : al === 'right' ? 'right' : null }, x + b.PADX, yy, c.w - 2 * b.PADX); yy += l.h; }
      }
    }
    const TOCP = new Map(); // block -> page
    let page = -1;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i], at = PZ.at[i];
      while (page < at.page) { if (page >= 0) doc.addPage('letter', 'portrait'); page++; chrome(page); prog('pages', page + 1, NP, `Writing page ${page + 1} of ${NP}`); await tick(); }
      const y = PG.top + at.y, x = PG.ml;
      if (at.head && b.row) await drawRow(b.row.head, y - b.row.headH);
      switch (b.kind) {
        case 'tb': { for (let j = 0; j < b.cells.length; j++) { const c = b.cells[j], cx = x + j * b.cw; let yy = await drawLines(c.l, cx, y + 3, b.cw - 8); await drawLines(c.v, cx, yy, b.cw - 8); }
          line(x, y + b.h, x + W, y + b.h, C.ink, 0.6); break; }
        case 'title': case 'p': case 'hx': case 'part': case 'h1':
          if (b.bar) fill(x, y, 3, b.p.h, b.bar);
          await drawLines(b.p, x + (b.bar ? 9 : 0), y, W);
          if (b.rule) line(x, y + b.p.h + 6, x + W, y + b.p.h + 6, C.ink, 1);
          if (b.kind === 'part') line(x, y + b.p.h + 3, x + W, y + b.p.h + 3, C.ink, 1.5);
          break;
        case 'h2': await drawLines(b.p, x, y, W); if (b.ref) await drawLines({ ...b.ref, align: 'right' }, x + W - b.ref.w, y + 1.5, b.ref.w); break;
        case 'kv2': await drawLines(b.pa, x, y, b.lw - 14); await drawLines(b.pb, x + b.lw, y, W - b.lw); if (b.dot) line(x, y + b.h - 0.5, x + W, y + b.h - 0.5, C.rule, 0.4, [1, 1.5]); break;
        case 'toc': { const T = ANC.get(b.anchorId), ind = b.lvl === 2 ? 18 : 0;
          const end = await drawLines(b.p, x + ind, y, W - 40 - ind);
          const last = b.p.lines[b.p.lines.length - 1], lx = x + ind + (last ? last.w : 0) + 4, by = end - (last ? last.desc : 3);
          if (T) { doc.setFont(FAM.serif, b.lvl === 1 ? 'bold' : 'normal'); doc.setFontSize(b.lvl === 1 ? Z.toc1 : Z.toc2); doc.setTextColor(0, 0, 0);
            doc.text(String(T.page), x + W, by, { align: 'right' }); const nw = doc.getTextWidth(String(T.page));
            if (x + W - nw - 4 > lx) line(lx, by, x + W - nw - 4, by, '#777777', 0.5, [0.6, 2.4]);
            links.push({ page: page + 1, x, y, w: W, h: end - y, to: b.anchorId }); }
          break; }
        case 'topic': fill(x, y + 2, 2.5, b.h - 4, b.bar); { const yy = await drawLines(b.p1, x + 8, y + 2, W - 8); if (b.p2) await drawLines(b.p2, x + 8, yy, W - 8); } break;
        case 'step': {
          line(x, y, x + W, y, C.rule, 0.4);
          let yy = await drawLines(b.pl, x, y + b.top, b.lw);
          if (b.pe) yy = await drawLines(b.pe, x + IND, yy + 1, b.lw - IND) + 1;
          if (b.res) await drawLines(b.res, x + W - b.rw, y + b.top + Math.max(0, (b.mid - b.res.h) / 2), b.rw);
          yy = y + b.top + Math.max(b.mid, b.res ? b.res.h : 0) + 1;
          for (const p of (b.pn || [])) { if (p.bar) fill(x + IND, yy, 3, p.h, p.bar); await drawLines(p, x + IND + (p.bar ? 9 : 0) + (p.ind || 0), yy, W - IND); yy += p.h; }
          break; }
        case 'trow': await drawRow(b, y); break;
        case 'group': { let yy = y + 2;
          for (const p of b.parts) { yy += p.mt || 0;
            if (p.kind === 'fig') { if (p.img) { try { doc.addImage(p.img, 'PNG', x + p.x, yy, p.w, p.h); } catch (e) { warnings.push('figure image: ' + e.message); } } else { doc.setFont(FAM.serif, 'normal');   // RPFIG: svg2pdf starts in the style last used (bold after a heading)
              await doc.svg(p.svg, { x: x + p.x, y: yy, width: p.w, height: p.h }); } yy += p.h; }
            else yy = await drawLines(p.p, x, yy, W); }
          break; }
        default: break;
      }
      if (b.kind === 'step' || b.kind === 'group') await breathe();
    }
    // links ("see §", contents): to the target's page and place
    for (const k of links) { const T = ANC.get(k.to); if (!T) continue; doc.setPage(k.page); doc.link(k.x, k.y, k.w, k.h, { pageNumber: T.page, top: Math.max(0, T.y - 6) }); }
    // bookmarks: § sections -> subsections (the Contents' entries), to the heading's place; titles as UTF-16
    const OL = [];
    rdoc.toc.forEach(s => { const a = ANC.get(s.id); if (!a) return; const n = doc.outline.add(null, `${s.n}. ${s.title}`, { pageNumber: a.page, top: a.y });
      const e = { title: `${s.n}. ${s.title}`, page: a.page, items: [] };
      s.subs.forEach(q => { const b = ANC.get(q.id); if (!b) return; const t = `${q.n} ${noKx(() => tokens(q.title).map(tk => tk.k === 'tex' ? ST.toText(tk.t) : tk.k === 'ref' ? (rdoc.index.get(tk.key) ? '§' + rdoc.index.get(tk.key).n : '§?') : tk.t).join(''))}`;
        doc.outline.add(n, t, { pageNumber: b.page, top: b.y }); e.items.push({ title: t, page: b.page }); });
      OL.push(e); });
    patchOutline(doc);
    doc.setDisplayMode('fullwidth', 'continuous', 'UseOutlines');
    doc.setDocumentProperties({ title: `${M.title || 'Calculation report'}${M.subtitle ? ' — ' + M.subtitle : ''}`, subject: M.code || '', creator: 'All-Structural report PDF (preview)' });
    prog('save', 1, 1, 'Writing the file…'); await tick();
    const bytes = new Uint8Array(doc.output('arraybuffer'));
    if (miss.size) warnings.push('characters not in the embedded fonts (written as ?): ' + [...miss].join(' '));
    return { bytes, pages: NP, outline: OL, ms: Date.now() - t0, warnings, equations: nEq, eqErrors: eqErr, eqWhole, glyphs: GLYPHS.size, eqSplit, eqScaled, eqMinK, tableSmall, from: L.from };
  }
  /* jsPDF 2.5.1's outline writes each bookmark to the top of its page and its title as PDFDocEncoding: here (this document only) the
     destination is the heading's place (/XYZ 0 top 0) and the title is UTF-16BE */
  function patchOutline(doc) {
    const O = doc.outline, V = doc.internal.getVerticalCoordinateString;
    O.makeString = val => '(' + doc.internal.pdfEscape(utf16(val)) + ')';
    O.renderItems = function (node) {
      for (let i = 0; i < node.children.length; i++) {
        const item = node.children[i];
        this.objStart(item);
        this.line('/Title ' + this.makeString(item.title));
        this.line('/Parent ' + this.makeRef(node));
        if (i > 0) this.line('/Prev ' + this.makeRef(node.children[i - 1]));
        if (i < node.children.length - 1) this.line('/Next ' + this.makeRef(node.children[i + 1]));
        if (item.children.length > 0) { this.line('/First ' + this.makeRef(item.children[0])); this.line('/Last ' + this.makeRef(item.children[item.children.length - 1])); }
        const count = this.count = this.count_r({ count: 0 }, item);
        if (count > 0) this.line('/Count ' + count);
        if (item.options && item.options.pageNumber) {
          const info = doc.internal.getPageInfo(item.options.pageNumber), top = Math.max(0, (item.options.top || 0) - 6);
          this.line('/Dest [' + info.objId + ' 0 R /XYZ 0 ' + V(top) + ' 0]');
        }
        this.objEnd();
      }
      for (let z = 0; z < node.children.length; z++) this.renderItems(node.children[z]);
    };
  }

  /* ---------- save: build, then the download ---------- */
  let lastUrl = null;
  async function save(model, name, opt) {
    const r = await build(model, opt);
    if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) { /* gone */ } }
    lastUrl = URL.createObjectURL(new Blob([r.bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = lastUrl; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
    return { ...r, url: lastUrl, name };
  }

  /* ---------- the Report tab's button ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = `.rp-pdfx{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:0;padding:6px 10px;max-height:40vh;overflow:auto;border:1px solid #CBD5E1;border-radius:6px;background:#F8FAFC;font:9.5pt -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1F2933;}
.rp-pdfx[hidden]{display:none!important;} .rp-pdfx progress{width:180px;height:10px;} .rp-pdfx a{font-weight:700;}
.rp-pdfx.err{color:#991B1B;background:#FEE2E2;border-color:#FCA5A5;font-weight:600;} .rp-pdfx ul{margin:2px 0 0;padding-left:18px;flex-basis:100%;color:#9A3412;font-weight:400;}
@media print{.rp-pdfx,[data-rpdf="go"]{display:none!important;}}`;
  function css() { if (document.getElementById('rp-pdfx-css')) return; const st = document.createElement('style'); st.id = 'rp-pdfx-css'; st.textContent = CSS; document.head.appendChild(st); }
  function attach(box, model, opt) {
    opt = opt || {};
    if (!box || !model || typeof document === 'undefined') return null;
    const bar = box.querySelector('.rp-bar'); if (!bar || bar.querySelector('[data-rpdf="go"]')) return null;
    css();
    const pr = bar.querySelector('[data-rpact="print"]');
    const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.rpdf = 'go'; btn.textContent = 'Save PDF'; btn.className = 'primary';
    btn.title = 'Writes the whole report as a PDF (bookmarks of the sections and subsections, contents with page numbers, "see §" links) and downloads it; no print dialog. Needs an internet connection the first time in a page session (the PDF tools come from cdnjs.cloudflare.com, else cdn.jsdelivr.net).';
    if (pr) pr.insertAdjacentElement('afterend', btn); else bar.appendChild(btn);   // the bar's last button: where Print report was
    const line = document.createElement('div'); line.className = 'rp-pdfx'; line.hidden = true; line.setAttribute('role', 'status'); line.setAttribute('aria-live', 'polite');
    line.innerHTML = '<span class="rp-pdfx-msg"></span><progress max="1" value="0" hidden></progress><span class="rp-pdfx-dl"></span>';
    bar.appendChild(line);   // inside the sticky bar, on a row of its own: seen wherever the report is scrolled (the #1750 line under the bar scrolls away)
    const msg = line.querySelector('.rp-pdfx-msg'), bar2 = line.querySelector('progress'), dl = line.querySelector('.rp-pdfx-dl');
    const say = (h, err) => { line.hidden = false; line.classList.toggle('err', !!err); msg.innerHTML = h; const ul = line.querySelector('ul'); if (ul) ul.remove(); };
    let busy = false;
    async function run() {
      if (busy) return; busy = true; btn.disabled = true; dl.innerHTML = ''; delete line.dataset.result;
      say('Starting…'); bar2.hidden = false; bar2.removeAttribute('value');
      const t0 = Date.now(), name = (opt.file ? fileName(String(opt.file).replace(/\.pdf$/i, '')) : 'report') + '.pdf';
      try {
        let shown = 0;   // the line is redrawn at most 4 times a second (each change makes the browser lay out the whole report page again)
        const r = await save(model, name, { onProgress: p => { const now = Date.now(); if (now - shown < 250 && p.phase !== 'save') return; shown = now; say(`${esc(p.text || p.phase)} <span style="color:#52606D">(${Math.round((Date.now() - t0) / 1000)} s)</span>`); if (p.total) { bar2.max = p.total; bar2.value = p.done; } else bar2.removeAttribute('value'); } });
        bar2.hidden = true;
        say(`PDF written: ${r.pages} pages, ${(r.bytes.length / 1048576).toFixed(1)} MB, ${(r.ms / 1000).toFixed(0)} s. If the download did not start: `);
        dl.innerHTML = `<a href="${r.url}" download="${esc(name)}" data-rpdf="save">Save ${esc(name)}</a>`;
        if (r.warnings.length) line.insertAdjacentHTML('beforeend', `<ul>${r.warnings.slice(0, 12).map(w => `<li>${esc(w)}</li>`).join('')}${r.warnings.length > 12 ? `<li>… and ${r.warnings.length - 12} more</li>` : ''}</ul>`);
        line.dataset.result = JSON.stringify({ tableSmall: r.tableSmall, pages: r.pages, bytes: r.bytes.length, ms: r.ms, warnings: r.warnings.length, equations: r.equations, eqErrors: r.eqErrors, eqSplit: r.eqSplit, eqScaled: r.eqScaled, eqMinK: r.eqMinK, from: r.from, name });
      } catch (e) {
        bar2.hidden = true;
        const m = String(e && e.message || e);
        if (e && e.cdn) say(`<div>PDF not written: the PDF tools could not be loaded from the internet (${esc(m)}).</div><div style="font-weight:700">What to do: check the internet connection, or ask IT to let cdnjs.cloudflare.com and cdn.jsdelivr.net through the firewall / web filter. Then click Save PDF again.</div>`, true);
        else say(`PDF not written: ${esc(m)}.`, true);
        if (window.console) console.warn('Save PDF', e);
      } finally { busy = false; btn.disabled = false; }
    }
    btn.addEventListener('click', () => { run().catch(e => say('PDF not written: ' + esc(e && e.message || e), true)); });
    return { run, line, button: btn };
  }

  window.SharedReportPdf = { VERSIONS, URLS, load, build, save, attach, layout: { tokens, atomize, breakLines, colWidths, paginate, fileName, utf16, splitTex, FALLBACK } };
})();
