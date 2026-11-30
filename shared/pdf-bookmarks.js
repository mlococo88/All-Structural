/* shared/pdf-bookmarks.js — PDF bookmarks for a saved calculation report (window.SharedPdfBookmarks). Classic script, no modules.
   Created 2026-11-28 (PDFBM; engineer's request and approval 2026-11-28, with the two libraries below). Display only: no computed value,
   no saved data; nothing is stored (no localStorage key).

   Why: the reports print through the browser's print dialog (shared/report.js print(): window.print, "Save as PDF"); Chrome / Edge write
   that PDF without bookmarks. This file adds them afterwards: the engineer saves the PDF, then gives it back to the Report tab (button or
   drag-and-drop); the headings of the report on screen are found in the PDF's text and written as a nested outline, and the bookmarked
   copy is offered to save as "<same name>-bookmarked.pdf". The page content of the PDF is not changed (pdf-lib loads the file and writes
   it again with the outline added to its catalog; the document information is kept, updateMetadata false).

   Libraries (pinned, CLAUDE.md §2, approved 2026-11-28), loaded only when the button is first used (script tags injected then):
     pdf.js 3.11.174   https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js (worker: pdf.worker.min.js, same folder)
     pdf-lib 1.17.1    https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js
   pdf.js reads the text of each page (getTextContent; isEvalSupported false, the CVE-2024-4367 mitigation the other tools use); pdf-lib
   writes the outline. file://: pdf.js tries its web worker (a cross-origin worker is started through pdf.js's own importScripts wrapper);
   when the browser refuses it, pdf.js falls back to its main-thread "fake worker", which loads pdf.worker.min.js as a classic script
   (tests/smoke/pdf-bookmarks.mjs checks both from file://).

   The outline writer follows the approach of the engineer's own Calculation Merger app (public repo mlococo88/calculation-merger,
   index.html addPDFBookmarks: every reference allocated first, then Prev / Next / First / Last / Count / Parent written, XYZ
   destinations, PageMode UseOutlines), generalised here to any depth. Titles are written as UTF-16 text strings (PDFHexString.fromText) so
   "§", Greek letters and primes survive.

   API:
     headings(root, { steps })  -> [{ level, num, title, text, lead }] from the rendered report (root: the viewer's .rp-doc article, or any
                                   element holding it): h2.rp-h1 (sections, level 1, "3. Title"), h3.rp-h2 (subsections, level 2, "3.2
                                   Title"), and with steps h4.rp-h3 (titled step groups, level 3), in document order. text: the heading's
                                   visible text (the subsection's right-hand reference and KaTeX's hidden MathML left out); lead: the text
                                   before the first equation (what the matcher searches for).
     stepsDefault(H)            -> true when the level-3 headings would not make the tree too long (at most 25 of them)
     norm(s)                    -> the matching form of a text: NFKC, lower case, letters, digits, "." and "§" only (spaces, line breaks
                                   and hyphens dropped, so a heading wrapped over two lines still matches)
     locate(pages, H)           -> { at: [{ page, top, placed }], unplaced: [i…], start } (pure; no library): pages = [{ height, items:
                                   [{ str, top }] }] (the text items of each page in reading order; top: the item's top, PDF units). Each
                                   heading is searched from the place of the previous one on, by its number and the start of its title,
                                   starting at a text item (so "see §3.2" in the text does not match "3.2 …"), skipping the Contents of the
                                   front matter (the pages up to the one that lists the last section / subsection). A level-3 heading is
                                   searched only between its subsection and the next section / subsection. An unplaced heading gets the
                                   page and place of the previous heading and is listed in unplaced (never dropped).
     readPages(pdfjs, bytes, extra) -> Promise<{ pages, worker }> (pdf.js; worker: 'worker' | 'main thread'; extra: more getDocument parameters)
     writeOutline(PDFLib, pdfDoc, entries)   entries = [{ level, title, page (0-based), top }]: the nested outline (level-1 entries open,
                                   deeper ones closed), PageMode UseOutlines (the bookmarks pane open). Replaces an outline the file had.
     addBookmarks(bytes, H, { pdfjs, PDFLib, steps, getDocument }) -> Promise<{ bytes, entries, unplaced: [{ level, num, title, page }], pages, worker }>
     load()                     -> Promise<{ pdfjs, PDFLib }> (injects the two script tags once)
     attach(box, opt)           -> the Report tab's tool: a button "Add bookmarks to a saved PDF…" in the viewer's bar (.rp-bar), a line
                                   of help, status and the download link under it, and a PDF dropped on the report. opt.name: the tool's
                                   name for messages (optional). Call after each SharedReport.mount. */
(function () {
  'use strict';
  const URLS = {
    pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    pdflib: 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js'
  };
  const LEAD = 32;          // characters of the title (matching form) searched for after the number
  const STEPS_MAX = 25;     // level-3 headings above this make the tree too long: steps off by default

  /* ---------- the headings of the rendered report ---------- */
  const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  function headText(h) {
    const c = h.cloneNode(true);
    c.querySelectorAll('.rp-sref, .katex-mathml, .rp-pdfbm-x').forEach(n => n.remove());
    const full = clean(c.textContent);
    const k = c.querySelector('.katex');   // the text before the first equation: matched exactly, the equation's glyphs may read differently
    let lead = full;
    if (k) { const r = document.createRange(); r.setStart(c, 0); r.setEndBefore(k); lead = clean(r.toString()); }
    return { full, lead };
  }
  function headings(root, opt) {
    const steps = !opt || opt.steps !== false;
    const art = root && root.matches && root.matches('.rp-doc') ? root : root && root.querySelector('.rp-doc');
    if (!art) return [];
    const out = [];
    art.querySelectorAll('h2.rp-h1, h3.rp-h2, h4.rp-h3').forEach(h => {
      if (h.closest('.rp-ptoc, .rp-refs')) return;
      const level = h.matches('h2') ? 1 : h.matches('h3') ? 2 : 3;
      if (level === 3 && !steps) return;
      const { full, lead } = headText(h);
      const m = level === 1 ? /^(\d+)\.\s+(.*)$/.exec(full) : level === 2 ? /^(\d+\.\d+)\s+(.*)$/.exec(full) : null;
      const num = m ? m[1] : '', title = m ? m[2] : full;
      out.push({ level, num, title, text: full, lead: lead || full });
    });
    return out;
  }
  const stepsDefault = H => (H || []).filter(h => h.level === 3).length <= STEPS_MAX;

  /* ---------- where each heading is in the PDF ---------- */
  const needle = h => { const n = norm(h.lead || h.text); const k = norm(h.num ? h.num + (h.level === 1 ? '.' : '') : '').length; return n.slice(0, k + LEAD); };
  function prep(pages) {
    return pages.map(pg => { let s = ''; const st = [], top = [];
      (pg.items || []).forEach(it => { const t = norm(it.str); if (!t) return; st.push(s.length); top.push(it.top); s += t; });
      return { s, st, top, set: new Set(st), height: pg.height }; });
  }
  // first match of nd at or after (p, o) and before the bound (bp, bo); strict: it must begin a text item
  function find(P, nd, p, o, bp, bo, strict) {
    if (!nd) return null;
    for (let q = p; q < P.length && q <= bp; q++) {
      const pg = P[q]; let i = pg.s.indexOf(nd, q === p ? o : 0);
      while (i >= 0 && strict && !pg.set.has(i)) i = pg.s.indexOf(nd, i + 1);
      if (i < 0 || (q === bp && i >= bo)) continue;
      let k = 0; while (k + 1 < pg.st.length && pg.st[k + 1] <= i) k++;
      return { p: q, o: i, top: pg.top[k] };
    }
    return null;
  }
  const findBoth = (P, nd, p, o, bp, bo) => find(P, nd, p, o, bp, bo, true) || find(P, nd, p, o, bp, bo, false);
  function locate(pages, H) {
    const P = prep(pages), N = P.length, pos = new Array(H.length).fill(null), at = [], unplaced = [];
    // the Contents of the front matter lists every section and subsection: start after the page that lists the last of them
    let start = 0;
    const ci = P.findIndex(pg => pg.st.some((x, k) => pg.s.slice(x, k + 1 < pg.st.length ? pg.st[k + 1] : pg.s.length) === 'contents'));
    const top = H.filter(h => h.level <= 2);
    if (ci >= 0 && top.length) {
      const f = find(P, needle(top[0]), ci, 0, N, 0, true);
      if (f) { const l = find(P, needle(top[top.length - 1]), f.p, f.o, N, 0, true); start = Math.min(N - 1, (l ? l.p : f.p) + 1); }
    }
    // sections and subsections, in order
    let cp = start, co = 0;
    H.forEach((h, i) => { if (h.level > 2) return;
      const r = findBoth(P, needle(h), cp, co, N, 0);
      if (r) { pos[i] = r; cp = r.p; co = r.o + 1; } });
    // step headings: in order, between their subsection and the next placed section / subsection
    let last = null;
    H.forEach((h, i) => {
      if (h.level <= 2) { if (pos[i]) last = { p: pos[i].p, o: pos[i].o + 1 }; return; }
      if (!last) return;
      let j = i + 1; while (j < H.length && !(H[j].level <= 2 && pos[j])) j++;
      const b = j < H.length ? pos[j] : { p: N, o: 0 };
      const r = findBoth(P, needle(h), last.p, last.o, b.p, b.o);
      if (r) { pos[i] = r; last = { p: r.p, o: r.o + 1 }; }
    });
    // an unplaced heading: the place of the previous heading (or the top of the first page after the front matter)
    let prev = { page: start, top: P[start] ? P[start].height : 792 };
    H.forEach((h, i) => { if (pos[i]) { prev = { page: pos[i].p, top: pos[i].top }; at.push({ ...prev, placed: true }); } else { unplaced.push(i); at.push({ ...prev, placed: false }); } });
    return { at, unplaced, start };
  }

  /* ---------- reading the PDF (pdf.js) ---------- */
  async function readPages(pdfjs, bytes, extra) {   // extra: more getDocument parameters (tests: verbosity)
    const task = pdfjs.getDocument({ ...(extra || {}), data: new Uint8Array(bytes).slice(0), isEvalSupported: false });   // a copy: pdf.js may transfer the buffer to its worker
    const doc = await task.promise, pages = [];
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        const pg = await doc.getPage(n), tc = await pg.getTextContent(), vw = pg.view;
        pages.push({ height: vw[3], items: tc.items.filter(it => it.str && it.str.trim()).map(it => ({ str: it.str, top: it.transform[5] + Math.abs(it.height || it.transform[3] || 0) })) });
        if (pg.cleanup) pg.cleanup();
      }
      const w = task._worker;
      return { pages, worker: w && w._webWorker ? 'worker' : 'main thread' };
    } finally { try { await doc.destroy(); } catch (e) { /* closed */ } }
  }

  /* ---------- writing the outline (pdf-lib) ---------- */
  function writeOutline(PDFLib, pdfDoc, entries) {
    const { PDFName, PDFNumber, PDFHexString, PDFNull } = PDFLib, ctx = pdfDoc.context, pages = pdfDoc.getPages();
    if (!entries || !entries.length) return 0;
    // the tree: each entry under the nearest earlier entry of a lower level
    const root = { level: 0, kids: [] }, stack = [root];
    entries.forEach(e => { while (stack.length > 1 && stack[stack.length - 1].level >= e.level) stack.pop();
      const n = { ...e, kids: [] }; stack[stack.length - 1].kids.push(n); stack.push(n); });
    const all = []; (function walk(n) { n.kids.forEach(k => { k.ref = ctx.nextRef(); all.push(k); walk(k); }); })(root);
    root.ref = ctx.nextRef();
    const open = n => n.level === 1;   // sections open (their subsections shown), deeper entries closed
    const vis = n => n.kids.reduce((s, k) => s + 1 + (open(k) ? vis(k) : 0), 0);   // the entries shown below n when n is open
    const dest = e => { const pg = pages[Math.max(0, Math.min(pages.length - 1, e.page))], h = pg.getSize().height, t = Math.min(h, Math.max(0, (e.top || h) + 6));
      return ctx.obj([pg.ref, PDFName.of('XYZ'), PDFNumber.of(0), PDFNumber.of(Math.round(t * 100) / 100), PDFNull]); };
    (function link(par) {
      par.kids.forEach((n, i) => {
        const d = { Title: PDFHexString.fromText(clean(n.title).slice(0, 160) || 'Section'), Parent: par.ref, Dest: dest(n) };
        if (i > 0) d.Prev = par.kids[i - 1].ref;
        if (i < par.kids.length - 1) d.Next = par.kids[i + 1].ref;
        if (n.kids.length) { d.First = n.kids[0].ref; d.Last = n.kids[n.kids.length - 1].ref; d.Count = PDFNumber.of(open(n) ? vis(n) : -vis(n)); }
        ctx.assign(n.ref, ctx.obj(d));
        link(n);
      });
    })(root);
    ctx.assign(root.ref, ctx.obj({ Type: PDFName.of('Outlines'), First: root.kids[0].ref, Last: root.kids[root.kids.length - 1].ref, Count: PDFNumber.of(vis(root)) }));
    pdfDoc.catalog.set(PDFName.of('Outlines'), root.ref);
    pdfDoc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
    return all.length;
  }

  async function addBookmarks(bytes, H, opt) {
    opt = opt || {};
    const pdfjs = opt.pdfjs || window.pdfjsLib, PL = opt.PDFLib || window.PDFLib;
    if (!pdfjs || !PL) throw new Error('the PDF libraries are not loaded');
    const list = (H || []).filter(h => opt.steps !== false || h.level <= 2);
    if (!list.length) throw new Error('the report on screen has no headings');
    const { pages, worker } = await readPages(pdfjs, bytes, opt.getDocument);
    const L = locate(pages, list);
    const entries = list.map((h, i) => ({ level: h.level, title: h.text, page: L.at[i].page, top: L.at[i].top, placed: L.at[i].placed }));
    const pdfDoc = await PL.PDFDocument.load(bytes, { updateMetadata: false });
    if (pdfDoc.getPageCount() !== pages.length) throw new Error(`page count read differently (${pages.length} / ${pdfDoc.getPageCount()})`);
    writeOutline(PL, pdfDoc, entries);
    const out = await pdfDoc.save();
    return { bytes: out, entries, unplaced: L.unplaced.map(i => ({ level: list[i].level, num: list[i].num, title: list[i].text, page: L.at[i].page + 1 })), pages: pages.length, worker };
  }

  /* ---------- the libraries, loaded on first use ---------- */
  let loading = null;
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('could not load ' + src)); document.head.appendChild(s); });
  function load() {
    if (window.pdfjsLib && window.PDFLib) { if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) window.pdfjsLib.GlobalWorkerOptions.workerSrc = URLS.worker; return Promise.resolve({ pdfjs: window.pdfjsLib, PDFLib: window.PDFLib }); }
    if (!loading) loading = Promise.all([window.pdfjsLib ? null : script(URLS.pdfjs), window.PDFLib ? null : script(URLS.pdflib)]).then(() => {
      if (!window.pdfjsLib || !window.PDFLib) throw new Error('the PDF libraries did not load');
      if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) window.pdfjsLib.GlobalWorkerOptions.workerSrc = URLS.worker;
      return { pdfjs: window.pdfjsLib, PDFLib: window.PDFLib };
    }).catch(e => { loading = null; throw e; });
    return loading;
  }

  /* ---------- the Report tab's tool ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = `.rp-pdfbm{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:-4px 0 10px;padding:4px 10px;font:9pt -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#52606D;}
.rp-pdfbm label{display:inline-flex;align-items:center;gap:4px;cursor:pointer;}
.rp-pdfbm .rp-pdfbm-st{color:#1F2933;} .rp-pdfbm .rp-pdfbm-st.err{color:#B42318;} .rp-pdfbm a{font-weight:600;}
.rp-pdfbm ul{margin:2px 0 0;padding-left:18px;flex-basis:100%;color:#9A3412;}
.rp-pdfbm-drop{outline:2px dashed #2563EB;outline-offset:-2px;}
@media print{.rp-pdfbm{display:none!important;}}`;
  function css() { if (document.getElementById('rp-pdfbm-css')) return; const st = document.createElement('style'); st.id = 'rp-pdfbm-css'; st.textContent = CSS; document.head.appendChild(st); }
  let lastUrl = null;
  function attach(box, opt) {
    opt = opt || {};
    if (!box || typeof document === 'undefined') return null;
    const bar = box.querySelector('.rp-bar'), art = box.querySelector('.rp-doc');
    if (!bar || !art || bar.querySelector('[data-pdfbm="go"]')) return null;
    css();
    const H0 = headings(art, { steps: true });
    const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.pdfbm = 'go'; btn.textContent = 'Add bookmarks to a saved PDF…';
    btn.title = 'Print report, save it with "Save as PDF", then choose that PDF here (or drop it on the report): a copy with bookmarks of the sections and subsections is offered to save.';
    const file = document.createElement('input'); file.type = 'file'; file.accept = 'application/pdf,.pdf'; file.hidden = true; file.dataset.pdfbm = 'file';
    bar.appendChild(btn); bar.appendChild(file);
    const nSteps = H0.filter(h => h.level === 3).length;
    const line = document.createElement('div'); line.className = 'rp-pdfbm'; line.setAttribute('aria-live', 'polite');
    line.innerHTML = `<span>PDF bookmarks: <b>Print report</b> → <b>Save as PDF</b> → then <b>Add bookmarks to a saved PDF…</b> (or drop the PDF on the report).</span>${nSteps ? `<label title="The titled step groups under the subsections (${nSteps} of them) as a third bookmark level"><input type="checkbox" data-pdfbm="steps"${stepsDefault(H0) ? ' checked' : ''}>Step headings (${nSteps})</label>` : ''}<span class="rp-pdfbm-st" role="status"></span>`;
    bar.insertAdjacentElement('afterend', line);
    const st = line.querySelector('.rp-pdfbm-st'), stepsBox = line.querySelector('[data-pdfbm="steps"]');
    const say = (h, err) => { st.innerHTML = h; st.classList.toggle('err', !!err); const ul = line.querySelector('ul'); if (ul) ul.remove(); };
    let busy = false;
    async function run(f) {
      if (busy || !f) return;
      if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { say(`${esc(f.name)} is not a PDF.`, true); return; }
      busy = true; btn.disabled = true; say('Loading the PDF libraries…');
      try {
        const libs = await load();
        say(`Reading ${esc(f.name)}…`);
        const bytes = new Uint8Array(await f.arrayBuffer());
        const H = headings(art, { steps: stepsBox ? stepsBox.checked : false });
        const r = await addBookmarks(bytes, H, { pdfjs: libs.pdfjs, PDFLib: libs.PDFLib });
        if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) { /* gone */ } }
        lastUrl = URL.createObjectURL(new Blob([r.bytes], { type: 'application/pdf' }));
        const name = f.name.replace(/\.pdf$/i, '') + '-bookmarked.pdf';
        say(`${r.entries.length} bookmarks on ${r.pages} pages. <a href="${lastUrl}" download="${esc(name)}" data-pdfbm="save">Save ${esc(name)}</a>${r.unplaced.length ? ` · <b>${r.unplaced.length} heading(s) not found</b> in the PDF (bookmarked at the page of the heading before):` : ''}`, false);
        if (r.unplaced.length) line.insertAdjacentHTML('beforeend', `<ul>${r.unplaced.slice(0, 40).map(u => `<li>${esc(u.title)} (bookmarked on page ${u.page})</li>`).join('')}${r.unplaced.length > 40 ? `<li>… and ${r.unplaced.length - 40} more</li>` : ''}</ul>`);
        line.dataset.result = JSON.stringify({ n: r.entries.length, pages: r.pages, unplaced: r.unplaced.length, worker: r.worker });
      } catch (e) {
        say(`Bookmarks not added: ${esc(e && e.message || e)}.${/load/.test(String(e && e.message)) ? ' The PDF libraries come from cdnjs.cloudflare.com and unpkg.com: this needs an internet connection.' : ''} Is it the PDF of this report, as printed?`, true);
      } finally { busy = false; btn.disabled = false; }
    }
    btn.addEventListener('click', () => { file.value = ''; file.click(); });
    file.addEventListener('change', () => run(file.files && file.files[0]));
    const host = art.closest('.rp') || art;
    const isPdf = e => e.dataTransfer && [...(e.dataTransfer.items || [])].some(i => i.kind === 'file' && (!i.type || i.type === 'application/pdf'));
    host.addEventListener('dragover', e => { if (!isPdf(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; host.classList.add('rp-pdfbm-drop'); });
    host.addEventListener('dragleave', e => { if (e.target === host || !host.contains(e.relatedTarget)) host.classList.remove('rp-pdfbm-drop'); });
    host.addEventListener('drop', e => { host.classList.remove('rp-pdfbm-drop'); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); run(f); });
    return { run, line, button: btn };
  }

  window.SharedPdfBookmarks = { URLS, norm, headings, stepsDefault, locate, readPages, writeOutline, addBookmarks, load, attach };
})();
