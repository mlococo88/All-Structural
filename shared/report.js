/* shared/report.js — calculation report viewer (window.SharedReport). Classic script.
   Created 2026-10-30 (docs/REBUILD_PLAN.md §3, §6 Phase 2): the Gusset Plate Rating style calc-sheet report (in-app Report tab with a
   navigation tree, collapse / expand, search, print with a running header and page numbers) as one shared viewer, so each app supplies
   only a report model. Look and behaviour follow "Gusset Plate Rating.html" (crv-*, cr-*) and BasePlateAnchorDesigner.html (RPT-2/3);
   the code is new. No app-specific code here. Needs window.SharedSteps (shared/steps.js) at call time: every worked step is rendered by
   SharedSteps (KaTeX when the page has loaded it, the built-in renderer otherwise), the same strings as on the app's own tabs.

   Report model (plain data; the app builds it):
     { title, subtitle, code,                       cover lines ('Steel Bridge Design', 'Girder G1', 'AASHTO LRFD 10th Ed. (2024)')
       info: [[label, value], …],                   title block (project, number, computed / checked by, dates), three per row
       head: { left, right, foot },                 running header / footer text in print (strings; optional)
       sections: [ { id, title, note?, part?, subs: [ { id, title, items: [item, …] } ] } ] }
   part (2026-11-01, optional): a chapter heading shown before that section (screen, nav tree, contents, print, text), for a
   report that joins the reports of several tabs (Concrete Beam Capacity.html: one chapter per tab). Section numbers run on
   through the chapters. A model without part renders exactly as before.
   Items:
     { type: 'steps', scope, steps: [step…], title?, lazy? }   worked steps (shared/steps.js format). Each step's anchor key is
                                                             scope + '/' + step.id (step.id alone when scope is ''); the first
                                                             occurrence of a key is its derivation. lazy: rendered when opened
                                                             (<details>), so a report of every station stays fast; print fills them.
                                                             topics? (2026-10-31, presentation spec A): [{ title, ref, n, cls, chip, res }]
                                                             in step order (n steps each; res: the topic's result step, SharedSteps.group):
                                                             a sub-heading with the one-line result before each topic's steps (screen,
                                                             print, text), and, for an item that is not lazy, nav-tree entries down to
                                                             the topics.
     { type: 'table', caption?, head: [cell…], rows: [[cell…] | { cells, cls }], wide?, lazy?, title? }
                                                             lazy (2026-11-01): a long table shown closed (<details>, summary: title or
                                                             caption and the row count), rendered when opened; print fills it.
     { type: 'figure', svg, caption? }                       an SVG string (made by the app)
     { type: 'note', text, warn? }
     { type: 'kv', rows: [[label, value, key?], …] }          key: a § link to that derivation
   Any item may carry topic (2026-11-01): { title, ref?, no?, chip?, cls?, res? } — a topic sub-heading (the same look as a steps item's
   topics: number no, title, reference, status chip, one-line result of step res) shown before the item, with its own anchor and a
   navigation-tree entry under the subsection. For an app whose topics hold tables and notes as well as worked steps (a tool's own
   panel headings); the steps item's topics above are unchanged.
   Text everywhere (titles, notes, cells): plain text, with $…$ for equation notation (SharedSteps.toHTML / toText) and
   [[key]] for a cross-reference to a step ("§x.y", a link in the app, "§x.y" in print), [[tab:name|text]] for an in-app link to
   the app's tab (opt.onGoto; plain text in print). A cell is a string, or { t, key, cls: 'ok' | 'hi' | 'ng' | 'na', n: true }
   (key adds a § link; n right-aligns).

   API:
     build(model)               -> doc: numbering (§n, §n.m), the anchor index, refs, unresolved refs, duplicate keys
     html(doc, { lazy })        -> the document HTML (title block, cover, contents, sections); lazy=false fills every lazy item
     text(doc, opt)             -> plain text of the whole report (tests: NaN / undefined scan, "see §" check); equation notation through
                                   SharedSteps.toText (readable, TXP 2026-11-07); opt.legacy: the notation as before TXP
     mount(host, model, opt)    -> the viewer in host: bar (opt.controls HTML + search, Expand all, Collapse all, Print), nav tree, doc.
                                   opt.onGoto(name) for [[tab:…]] links; opt.stick: the height of the host page's own sticky header
                                   above the viewer (the bar sticks below it); opt.closed (a Set of closed heading ids, kept between mounts).
                                   opt.print (PDFX 2026-11-30, optional): false leaves the Print report button out of the bar (Steel Bridge and
                                   PS Bridge, whose bar has "Save PDF" of shared/report-pdf.js instead); absent or true: as before.
                                   opt.spy (2026-11-01, optional): the nav tree highlights the heading being read and keeps it in view
                                   (scroll-spy on the scrolling column that holds the viewer, else the page).
                                   Returns { doc, print(), jump(key), go(anchorId) } (go: a section / subsection / step anchor id, e.g. 'rp-s3-2').
                                   Search (RSX, 2026-11-09): the words typed are marked in the shown report (<mark class="rp-hit">, text nodes
                                   only, never inside an equation), with a status ("12 matches in 5 sections", "3 of 12", "No matches for …"),
                                   ▲ ▼ / Enter / Shift+Enter to step through them, Esc to clear; a lazy item not yet opened is searched in its
                                   model text and opened when a step reaches it. Display only.
     print(doc)                 -> prints the whole report (every section open, lazy items filled), alone on the page
     printLive()                -> print(doc) of the viewer mounted last (PDFX 2026-11-30: for a page whose bar has no Print report, and the
                                   tests of its print layout); false when none is mounted
     ref(doc, key)              -> '§x.y' or null
     css()                      -> injects the viewer's styles (mount and print do it themselves)
   Added 2026-11-01 for the Gusset Plate Rating migration (its own viewer was the model of this one), all optional:
     subs[].ref     a reference shown right of the subsection heading (screen, print, text)
     sections[].key, subs[].key   an anchor key for a section / subsection: [[key]] is a "§n" / "§n.m" link and jump(key) opens it
     refs: [[label, text], …]     a References table in the front matter (after the cover, before the contents)
     head.center    a third running-header box (top centre); head.lines: true keeps the line breaks ('\n') of left / center /
                    right as separate lines (without it a line break prints as a space, as before)
   Styles: injected once (style#rp-css), class prefix rp-. */
(function () {
  'use strict';
  const ST = () => window.SharedSteps;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const keyOf = (scope, id) => (scope ? scope + '/' + id : String(id));

  /* ---------- numbering and the anchor index ---------- */
  function build(model) {
    const doc = { model, toc: [], index: new Map(), lazy: [], refs: [], unresolved: [], dup: [] };
    let nSt = 0, nTp = 0;
    (model.sections || []).forEach((s, i) => {
      const n = i + 1, sec = { n: String(n), id: 'rp-s' + n, title: s.title, subs: [] };
      if (s.part) sec.part = { title: s.part, id: 'rp-p' + n };
      if (s.key) { if (doc.index.has(s.key)) doc.dup.push(s.key); else doc.index.set(s.key, { n: String(n), anchor: sec.id, sub: null, lz: null }); }
      doc.toc.push(sec);
      (s.subs || []).forEach((q, j) => {
        const num = `${n}.${j + 1}`, sub = { n: num, id: `rp-s${n}-${j + 1}`, title: q.title };
        if (q.key) { if (doc.index.has(q.key)) doc.dup.push(q.key); else doc.index.set(q.key, { n: num, anchor: sub.id, sub: sub.id, lz: null }); }
        sec.subs.push(sub);
        (q.items || []).forEach(it => {
          if (it.topic) { it._tp = 'rp-tp' + (++nTp); (sub.items || (sub.items = [])).push({ title: (it.topic.no != null ? it.topic.no + '. ' : '') + it.topic.title, anchor: it._tp, tops: [] }); }
          if (it.type === 'table' && it.lazy) { it._lz = doc.lazy.length; doc.lazy.push(it); }
          if (it.type !== 'steps') return;
          if (it.lazy) { it._lz = doc.lazy.length; doc.lazy.push(it); }
          it._anc = (it.steps || []).map(st => {
            const k = keyOf(it.scope, st.id), a = 'rp-st' + (++nSt);
            if (doc.index.has(k)) { doc.dup.push(k); return a; }
            doc.index.set(k, { n: num, anchor: a, sub: sub.id, lz: it.lazy ? it._lz : null });
            return a;
          });
          if (it.topics && it.topics.length && !it.lazy) { let j0 = 0; const tops = it.topics.map(t => { const q = { title: t.title, anchor: it._anc[j0] }; j0 += t.n; return q; });   // nav: the item, then its topics
            (sub.items || (sub.items = [])).push({ title: it.title || 'Worked steps', anchor: it._anc[0], tops }); }
        });
      });
    });
    // every cross-reference in the model, resolved or not (text() and html() use the same scan)
    const scan = (t, where) => { String(t == null ? '' : t).replace(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, (m, k) => { if (!k.startsWith('tab:')) note(k, where); return m; }); };
    const note = (k, where) => { doc.refs.push({ key: k, where }); if (!doc.index.has(k)) doc.unresolved.push({ key: k, where }); };
    const cell = (c, where) => { if (c && typeof c === 'object') { scan(c.t, where); if (c.key) note(c.key, where); } else scan(c, where); };
    (model.sections || []).forEach((s, i) => {
      scan(s.title, `§${i + 1}`); scan(s.note, `§${i + 1}`);
      (s.subs || []).forEach((q, j) => {
        const w = `§${i + 1}.${j + 1} ${q.title}`; scan(q.title, w);
        (q.items || []).forEach(it => {
          if (it.topic) scan(it.topic.title, w);
          if (it.type === 'note') scan(it.text, w);
          else if (it.type === 'figure') scan(it.caption, w);
          else if (it.type === 'kv') (it.rows || []).forEach(r => { scan(r[0], w); scan(r[1], w); if (r[2]) note(r[2], w); });
          else if (it.type === 'table') { scan(it.caption, w); (it.head || []).forEach(c => cell(c, w)); (it.rows || []).forEach(r => (Array.isArray(r) ? r : r.cells).forEach(c => cell(c, w))); }
          else if (it.type === 'steps') { scan(it.title, w); (it.steps || []).forEach(st => noteSrc(st.note).replace(SEE, (m, id) => { note(seeKey(doc, it, id), w); return m; })); }
        });
      });
    });
    return doc;
  }
  /* a step note may name another step as "§<step id>" (engine/shear.js "See §pan.Vn.", engine/rating.js "see §fx.Mn"): it becomes a
     cross-reference to that step in item.see (the scope that holds the other work, when given) or else in the item's own scope */
  const SEE = /§([A-Za-z](?:[\w.]*\w)?)/g;
  const seeKey = (doc, it, id) => {
    const a = it.see ? keyOf(it.see, id) : null; if (a && doc.index.has(a)) return a;
    if (doc.index.has(keyOf(it.scope, id))) return keyOf(it.scope, id);
    const m = (it.steps || []).find(t => String(t.id).endsWith('.' + id));   // an id relative to the engine's work prefix ('v.Vn' of 'pn.v.Vn')
    return keyOf(it.scope, m ? m.id : id);
  };
  /* RPLAB (2026-12-23): $…$ notation in a step's label and note, in a topic's title and in their references, set as in the other running
     text (lite / SharedSteps.toText). A text without it comes out exactly as before; an amount ($5) opens no
     notation. */
  const NT = /(\$(?![\s\d])[^$]+\$)/, nt = (s, html, o) => { s = String(s == null ? '' : s); return NT.test(s) ? s.split(NT).map((p, i) => (i % 2 ? (html ? lite(p.slice(1, -1)) : ST().toText(p.slice(1, -1), o)) : html ? esc(p) : p)).join('') : html ? esc(s) : s; };
  /* the one-line result of a topic (SharedSteps.summary), its label set the same way */
  const topSum = (t, html, o) => { const l = t.res && t.res.label, k = '\u0001'; return l != null && NT.test(l) ? ST().summary({ ...t, res: { ...t.res, label: k } }, html, o).split(k).join(nt(l, html, o)) : ST().summary(t, html, o); };
  const noteOf = (doc, it, t, html, o) => { const ps = String(t).split(SEE);   // a note that already says "See §x" does not get the "see " of .rp-see in front a second time (class rp-seen)
    return ps.map((p, i) => i % 2 ? (a => html && /\bsee\s*$/i.test(ps[i - 1]) ? a.replace('class="rp-see"', 'class="rp-see rp-seen"') : a)(rich(doc, `[[${seeKey(doc, it, p)}]]`, html, o)) : nt(p, html, o)).join(''); };
  const ref = (doc, key) => { const e = doc.index.get(key); return e ? '§' + e.n : null; };
  /* SNL (2026-11-08): a step note may be a list note { lead, items: [[lead, text] | text, …], action? } (SharedSteps.noteParts). A string
     note goes through exactly the code of before (one italic line .rp-nt; " (note)" after the step's line in the text). A list note:
     screen and print, the action line(s) in warning style, the bold lead and a bullet list with bold lead words (each piece through
     noteOf, so a "§id" in it is a link as before); text, the step's line without " (…)", then the note's lines indented (noteText). */
  const NP = n => (n && typeof n === 'object' && ST().noteParts ? ST().noteParts(n) : null);
  const noteSrc = n => { const P = NP(n); return P ? P.action.concat([P.lead], ...P.items).join('\n') : String(n || ''); };   // the note's text, for the "§id" scan of build()
  const noteHtml = (doc, it, n) => { const P = NP(n), F = t => noteOf(doc, it, t, true); if (!P) return `<div class="rp-nt">${F(n)}</div>`;
    return `<div class="rp-nt rp-ntl">${P.action.map(a => `<div class="rp-nta">${F(a)}</div>`).join('')}${P.lead ? `<div class="rp-ntb">${F(P.lead)}</div>` : ''}${P.items.length ? `<ul class="rp-ntu">${P.items.map(([l, t]) => `<li>${l ? `<b>${F(l)}</b>${t ? ST().noteSep(l) : ''}` : ''}${F(t)}</li>`).join('')}</ul>` : ''}</div>`; };
  const noteTxt = (doc, it, n, o) => { const P = NP(n), F = t => noteOf(doc, it, t, false, o);   // list note only: its lines, indented under the step
    return P.action.map(F).concat(P.lead ? [F(P.lead)] : [], P.items.map(([l, t]) => '• ' + (l ? F(l) + (t ? ST().noteSep(l) : '') : '') + F(t))).map(x => '    ' + x); };

  /* ---------- rich text: $tex$, [[key]], [[tab:name|text]] ----------
     Notation in running text, titles and table cells is set by SharedSteps' built-in renderer (subscripts, Greek, fractions in the
     text font), not KaTeX: a report of every station has thousands of cells, and KaTeX markup there made it slow and large. The worked
     steps themselves are set by KaTeX when the page has it. Cached by string. */
  const LITE = new Map();
  const lite = t => { let h = LITE.get(t); if (h != null) return h; const w = typeof window !== 'undefined' ? window : null, K = w && w.katex;
    try { if (K) w.katex = undefined; h = ST().toHTML(t); } finally { if (K) w.katex = K; } if (LITE.size < 20000) LITE.set(t, h); return h; };
  /* SEE1 (2026-11-13): in print a § link reads "see §x" (.rp-see::before); a link the text already introduces with "see" ("(see [[k]])",
     "see also [[k]]", and the further links of that run: "see [[a]], [[b]] and [[c]]") gets class rp-seen (no "see " added), so "see" is
     printed once; a link without "see" before it prints "see §x" as before. Screen and plain text unchanged. */
  const SEE_BEFORE = /\bsee(?:\s+also)?\s*$/i, SEE_RUN = /^\s*(?:,|;|\/|&|and|or|to|–|-)\s*$/i;
  const seenA = a => a.replace('class="rp-see"', 'class="rp-see rp-seen"');
  function rich(doc, s, html, o) {   // o: SharedSteps.toText's options (plain text only; text(doc, o))
    const parts = String(s == null ? '' : s).split(/(\[\[[^\]]+\]\]|\$[^$]+\$)/);
    let prev = '', seen = false;   // the text part before this one; the last link was introduced by "see" (SEE1)
    return parts.map(p => {
      if (!p) return '';
      if (p.startsWith('[[') && p.endsWith(']]')) {
        const [k, lab] = p.slice(2, -2).split('|');
        if (k.startsWith('tab:')) { prev = ''; seen = false; return html ? `<a href="#" class="rp-go" data-rpgoto="${esc(k.slice(4))}">${esc(lab || k.slice(4))}</a>` : (lab || k.slice(4)); }
        const e = doc.index.get(k), t = e ? '§' + e.n : '§?';
        seen = SEE_BEFORE.test(prev) || (seen && SEE_RUN.test(prev)); prev = '';
        return html ? (e ? (a => seen ? seenA(a) : a)(`<a href="#${e.anchor}" class="rp-see" data-rpjump="${esc(k)}">${t}</a>`) : `<span class="rp-bad" title="${esc(k)}">${t}</span>`) : t;
      }
      if (p.length > 2 && p[0] === '$' && p[p.length - 1] === '$') { prev = ''; seen = false; return html ? lite(p.slice(1, -1)) : ST().toText(p.slice(1, -1), o); }
      prev = p;
      return html ? esc(p) : p;
    }).join('');
  }
  /* a cell's or kv row's key link after its text: no "see " in print when the text ends with "see" (SEE1) */
  const keyLink = (doc, before, key) => (a => SEE_BEFORE.test(String(before == null ? '' : before)) ? seenA(a) : a)(rich(doc, `[[${key}]]`, true));

  /* ---------- HTML ---------- */
  const stepVal = s => {   // the result column: value and unit (and OK / NG of a test step), through SharedSteps
    const v = typeof s.value === 'number' || (s.value != null && s.value !== '') ? ST().line({ value: s.value, unit: s.unit, d: s.d }, true) : '';
    return v + (s.ok === true ? ' <span class="rp-okt">OK</span>' : s.ok === false ? ' <span class="rp-ngt">NG</span>' : '');
  };
  /* the sub-heading of a topic (item.topics): number, title, reference, one-line result, status */
  const topHtml = (t, k) => `<div class="rp-top${t.cls ? ' rp-top-' + t.cls : ''}"><span class="rp-tn">${k + 1}.</span> <span class="rp-tt">${nt(t.title, true)}</span>${t.ref ? ` <span class="rp-ref">${nt(t.ref, true)}</span>` : ''}${t.chip ? ` <span class="rp-tchip">${esc(t.chip)}</span>` : ''}${t.res ? `<div class="rp-tsum">${topSum(t, true)}</div>` : ''}</div>`;
  const topAt = it => { const m = new Map(); let j = 0; (it.topics || []).forEach((t, k) => { m.set(j, topHtml(t, k)); j += t.n; }); return m; };
  function stepsHtml(doc, it) {
    const T = topAt(it);
    return (it.steps || []).map((s, i) => `${T.get(i) || ''}<div class="rp-step${s.ok === false ? ' rp-ng' : ''}" id="${it._anc[i]}"><div class="rp-d">${nt(s.label, true)}${s.ref ? `<span class="rp-ref">${nt(s.ref, true)}</span>` : ''}</div>
      <div class="rp-m">${ST().line({ ...s, value: null, unit: '' }, true)}</div><div class="rp-r">${stepVal(s)}</div>${s.note ? noteHtml(doc, it, s.note) : ''}</div>`).join('');
  }
  function cellHtml(doc, c, th) {
    const o = c && typeof c === 'object' ? c : { t: c }, tag = th ? 'th' : 'td', cl = [o.cls ? 'rp-' + o.cls : '', o.n ? 'rp-n' : ''].filter(Boolean).join(' ');
    const lk = o.key ? ' ' + keyLink(doc, o.t, o.key) : '';
    return `<${tag}${cl ? ` class="${cl}"` : ''}${o.span ? ` colspan="${o.span}"` : ''}>${rich(doc, o.t, true)}${lk}</${tag}>`;
  }
  /* a lazy item's body (steps or a table), made when it is opened */
  const lazyBody = (doc, it) => (it.type === 'table' ? tableHtml(doc, it) : `<div class="rp-steps">${stepsHtml(doc, it)}</div>`);
  function tableHtml(doc, it) {
    return `<div class="rp-tw"><table class="rp-tbl${it.wide ? ' rp-wide' : ''}"><thead><tr>${(it.head || []).map(c => cellHtml(doc, c, true)).join('')}</tr></thead><tbody>
      ${(it.rows || []).map(r => { const cells = Array.isArray(r) ? r : r.cells, cl = Array.isArray(r) ? '' : r.cls; return `<tr${cl ? ` class="rp-${cl}"` : ''}>${cells.map(c => cellHtml(doc, c, false)).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  }
  function itemHtml(doc, it, lazy) {
    const h = itemBody(doc, it, lazy);
    return it.topic ? `<div class="rp-tpa" id="${it._tp}">${topHtml(it.topic, (it.topic.no != null ? +it.topic.no : 1) - 1)}</div>${h}` : h;
  }
  function itemBody(doc, it, lazy) {
    if (it.type === 'steps') {
      const body = () => `<div class="rp-steps">${stepsHtml(doc, it)}</div>`;   // not made for a lazy item until it is opened
      if (it.lazy) return `<details class="rp-lz" data-rplz="${it._lz}"${lazy ? '' : ' open data-filled="1"'}><summary>${rich(doc, it.title || 'Worked steps', true)} <span class="rp-cnt">(${(it.steps || []).length} steps)</span></summary>${lazy ? '' : body()}</details>`;
      return (it.title ? `<h4 class="rp-h3">${rich(doc, it.title, true)}</h4>` : '') + body();
    }
    if (it.type === 'table') {
      if (it.lazy) return `<details class="rp-lz" data-rplz="${it._lz}"${lazy ? '' : ' open data-filled="1"'}><summary>${rich(doc, it.title || it.caption || 'Table', true)} <span class="rp-cnt">(${(it.rows || []).length} rows)</span></summary>${it.title && it.caption ? `<p class="rp-cap">${rich(doc, it.caption, true)}</p>` : ''}${lazy ? '' : tableHtml(doc, it)}</details>`;
      return `${it.caption ? `<p class="rp-cap">${rich(doc, it.caption, true)}</p>` : ''}${tableHtml(doc, it)}`;
    }
    if (it.type === 'figure') return `<figure class="rp-fig">${it.svg || ''}${it.caption ? `<figcaption>${rich(doc, it.caption, true)}</figcaption>` : ''}</figure>`;
    if (it.type === 'note') return `<p class="rp-note${it.warn ? ' rp-warn' : ''}">${rich(doc, it.text, true)}</p>`;
    if (it.type === 'kv') return `<table class="rp-kv">${(it.rows || []).map(r => `<tr><td>${rich(doc, r[0], true)}</td><td>${rich(doc, r[1], true)}${r[2] ? ' ' + keyLink(doc, r[1], r[2]) : ''}</td></tr>`).join('')}</table>`;
    return '';
  }
  function titleBlock(doc) {
    const m = doc.model, I = m.info || [], rows = [];
    for (let i = 0; i < I.length; i += 3) rows.push(I.slice(i, i + 3));
    return `<table class="rp-tb">${rows.map(r => `<tr>${r.map(([l, v]) => `<td><span>${esc(l)}</span>${esc(v == null || v === '' ? '—' : v)}</td>`).join('')}</tr>`).join('')}</table>
      <section class="rp-cover"><h1>${esc(m.title || 'Calculation report')}</h1>${m.subtitle ? `<p>${esc(m.subtitle)}</p>` : ''}${m.code ? `<p class="rp-cp">${esc(m.code)}</p>` : ''}</section>
      ${m.refs && m.refs.length ? `<section class="rp-refs"><h2 class="rp-h1x">References</h2><table class="rp-reft">${m.refs.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></section>` : ''}
      <section class="rp-ptoc"><h2 class="rp-h1x">Contents</h2><ol>${doc.toc.map(s => `${s.part ? `<li class="rp-tp">${esc(s.part.title)}</li>` : ''}<li>${s.n}. ${esc(s.title)}${s.subs.length ? `<ol>${s.subs.map(q => `<li>${q.n} ${rich(doc, q.title, true)}</li>`).join('')}</ol>` : ''}</li>`).join('')}</ol></section>`;
  }
  function html(doc, opt) {
    const lazy = !opt || opt.lazy !== false, closed = (opt && opt.closed) || new Set();
    return titleBlock(doc) + (doc.model.sections || []).map((s, i) => { const T = doc.toc[i];
      return `${T.part ? `<h1 class="rp-part" id="${T.part.id}">${esc(T.part.title)}</h1>` : ''}<section class="rp-sec${closed.has(T.id) ? ' rp-closed' : ''}" data-rpsec="${T.id}"><h2 class="rp-h1" id="${T.id}">${T.n}. ${esc(s.title)}</h2>${s.note ? `<p class="rp-note">${rich(doc, s.note, true)}</p>` : ''}
        ${(s.subs || []).map((q, j) => { const Q = T.subs[j];
          return `<div class="rp-sub${closed.has(Q.id) ? ' rp-closed' : ''}"><h3 class="rp-h2" id="${Q.id}">${Q.n} ${rich(doc, q.title, true)}${q.ref ? `<span class="rp-sref">${esc(q.ref)}</span>` : ''}</h3>${(q.items || []).map(it => itemHtml(doc, it, lazy)).join('')}</div>`; }).join('')}</section>`; }).join('');
  }

  /* ---------- plain text ---------- */
  function text(doc, o) {   // o.legacy (TXP, 2026-11-07): equation notation as before TXP (SharedSteps.toText), for the tools that compare it with their tabs
    const m = doc.model, L = [], T = s => rich(doc, s, false, o), SM = t => topSum(t, false, o);
    L.push(m.title || '', m.subtitle || '', m.code || '');
    if (m.refs && m.refs.length) { L.push('', 'References'); m.refs.forEach(([a, b]) => L.push(`${a}: ${b}`)); }
    (m.info || []).forEach(([l, v]) => L.push(`${l}: ${v == null || v === '' ? '—' : v}`));
    (m.sections || []).forEach((s, i) => {
      if (s.part) L.push('', String(s.part).toUpperCase());
      L.push('', `${i + 1}. ${s.title}`); if (s.note) L.push(T(s.note));
      (s.subs || []).forEach((q, j) => {
        L.push('', `${i + 1}.${j + 1} ${T(q.title)}${q.ref ? ' [' + q.ref + ']' : ''}`);
        (q.items || []).forEach(it => {
          if (it.topic) { const t = it.topic; L.push(`  ${t.no != null ? t.no + '. ' : ''}${nt(t.title, false, o)}${t.ref ? ' [' + nt(t.ref, false, o) + ']' : ''}${t.chip ? ' (' + t.chip + ')' : ''}${t.res ? ' — ' + SM(t) : ''}`); }
          if (it.type === 'steps') { if (it.title) L.push(T(it.title)); const tp = new Map(); { let j = 0; (it.topics || []).forEach((t, k) => { tp.set(j, `  ${k + 1}. ${nt(t.title, false, o)}${t.ref ? ' [' + nt(t.ref, false, o) + ']' : ''}${t.chip ? ' (' + t.chip + ')' : ''}${t.res ? ' — ' + SM(t) : ''}`); j += t.n; }); }
            (it.steps || []).forEach((st, i) => { if (tp.has(i)) L.push(tp.get(i)); L.push(`  ${nt(st.label, false, o)}${st.ref ? ' [' + nt(st.ref, false, o) + ']' : ''}: ${ST().line(st, false, o)}${st.ok === true ? ' OK' : st.ok === false ? ' NG' : ''}${st.note && !NP(st.note) ? ' (' + noteOf(doc, it, st.note, false, o) + ')' : ''}`); if (NP(st.note)) L.push(...noteTxt(doc, it, st.note, o)); }); }
          else if (it.type === 'table') { if (it.caption) L.push(T(it.caption)); const c = x => { const o = x && typeof x === 'object' ? x : { t: x }; return T(o.t) + (o.key ? ' ' + T(`[[${o.key}]]`) : ''); };
            L.push((it.head || []).map(c).join(' | ')); (it.rows || []).forEach(r => L.push((Array.isArray(r) ? r : r.cells).map(c).join(' | '))); }
          else if (it.type === 'figure') L.push('[Figure] ' + T(it.caption));
          else if (it.type === 'note') L.push(T(it.text));
          else if (it.type === 'kv') (it.rows || []).forEach(r => L.push(`${T(r[0])}: ${T(r[1])}${r[2] ? ' ' + T(`[[${r[2]}]]`) : ''}`));
        });
      });
    });
    return L.join('\n');
  }

  /* ---------- styles ---------- */
  const CSS = `
.rp{font-family:"Times New Roman",Times,serif;color:#000;}
.rp-bar{position:sticky;top:var(--rp-stick,0px);z-index:6;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:8px 0 12px;padding:8px 10px;background:#fff;border:1px solid #E4E7EB;border-radius:8px;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:9.5pt;}
.rp-chips{display:flex;flex-wrap:wrap;gap:6px;}
.rp-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;background:#F8FAFC;font-size:9pt;}
.rp-chip:has(input:checked){background:#e8eef6;border-color:#64748b;}
.rp-sp{flex:1;}
.rp-q{width:150px!important;} .rp-bar select{width:auto!important;}
.rp-qw{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 6px;max-width:100%;min-width:0;} .rp-qw .rp-qb{min-width:28px;padding-left:6px!important;padding-right:6px!important;} .rp-qw .rp-qb[hidden]{display:none!important;}   /* RSX: search, ▲ ▼, status */
.rp-qs{font-size:9pt;color:#334155;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;min-width:0;} .rp-qs:empty{display:none;} .rp-qs.rp-qno{color:#991B1B;background:#FEE2E2;border:1px solid #FCA5A5;border-radius:4px;padding:1px 6px;font-weight:600;}
mark.rp-hit{background:#FDE68A;color:inherit;padding:0;border-radius:2px;box-shadow:0 0 0 1px #FDE68A;} mark.rp-hit.rp-cur{background:#F59E0B;box-shadow:0 0 0 2px #B45309;}
.rp-doc .katex.rp-hitk{background:#FEF3C7;outline:1px dashed #D97706;outline-offset:1px;} .rp-doc .katex.rp-hitk.rp-cur{background:#FDE68A;outline:2px solid #B45309;}
details.rp-lzq>summary{background:#FEF3C7;} details.rp-lzq.rp-cur>summary,details.rp-cur>summary{outline:2px solid #B45309;}
.rp-toc a.rp-tochit{font-weight:800;color:#0F172A;border-left-color:#D97706;}
.rp-body{display:grid;grid-template-columns:230px minmax(0,1fr);gap:16px;align-items:start;}
.rp-toc{position:sticky;top:calc(var(--rp-stick,0px) + var(--rp-top,64px));max-height:calc(100vh - 150px - var(--rp-stick,0px) - var(--rp-top,64px));overflow:auto;border:1px solid #E4E7EB;border-radius:8px;padding:6px 2px;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;scrollbar-width:thin;background:#fff;}
.rp-toc a{display:block;padding:2px 9px;border-left:2px solid transparent;color:#475569;text-decoration:none;font-size:9pt;line-height:1.35;}
.rp-toc a.rp-l1{font-weight:600;color:#0F172A;margin-top:5px;}
.rp-toc a.rp-l0{font-weight:700;color:#0F172A;margin-top:9px;text-transform:uppercase;font-size:8.5pt;letter-spacing:.3px;border-bottom:1px solid #E4E7EB;}
.rp-part{font:700 15pt Arial,Helvetica,sans-serif;margin:22pt 0 4pt;padding:0 0 4pt;border-bottom:1.5pt solid #000;scroll-margin-top:calc(var(--rp-stick,0px) + var(--rp-top,64px) + 8px);} .rp-ptoc li.rp-tp{font-weight:700;margin-top:6pt;}
.rp-toc a.rp-l2{padding-left:20px;font-size:8.5pt;}
.rp-toc a.rp-l3{padding-left:30px;font-size:8pt;font-style:italic;} .rp-toc a.rp-l4{padding-left:40px;font-size:8pt;}
.rp-top{margin:8pt 0 2pt;padding:2pt 0 2pt 6pt;border-left:2.5pt solid #64748b;break-after:avoid;page-break-after:avoid;} .rp-top .rp-tn,.rp-top .rp-tt{font-weight:700;} .rp-tsum{font-size:9.5pt;}
.rp-tpa{scroll-margin-top:calc(var(--rp-stick,0px) + var(--rp-top,64px) + 8px);}
.rp-tchip{font-size:8.5pt;font-weight:700;padding:0 5pt;border:0.6pt solid #64748b;border-radius:6pt;} .rp-top-ok{border-left-color:#1a8a3a;} .rp-top-hi{border-left-color:#d9a400;} .rp-top-ng{border-left-color:#c62828;}
.rp-toc a:hover,.rp-toc a.on{color:#0F172A;border-left-color:#1E3A5F;background:#eef4fb;}
.rp-doc{display:block;max-width:8.5in;padding:0.5in 0.6in 0.7in;border:1px solid #E4E7EB;border-radius:2px;background:#fff;font-size:10.5pt;line-height:1.3;}
.rp-tb{width:100%;border-collapse:collapse;margin:0 0 18pt;font-size:10pt;} .rp-tb td{border-bottom:0.6pt solid #000;padding:3pt 8pt 3pt 0;vertical-align:bottom;} .rp-tb span{display:block;font-size:8pt;font-style:italic;}
.rp-cover{padding:0 0 12pt;margin:0 0 14pt;border-bottom:1pt solid #000;} .rp-cover h1{font:700 21pt/1.2 Arial,Helvetica,sans-serif;margin:0 0 6pt;} .rp-cover p{font:700 12pt Arial,Helvetica,sans-serif;margin:0 0 4pt;} .rp-cover .rp-cp{font-weight:400;}
.rp-sref{float:right;font:italic 400 8.5pt "Times New Roman",Times,serif;color:#444;margin-left:10pt;}
.rp-refs{margin:0 0 10pt;} .rp-reft{border-collapse:collapse;font-size:10pt;} .rp-reft td{padding:1pt 14pt 2pt 0;vertical-align:top;} .rp-reft td:first-child{white-space:nowrap;font-weight:700;}
.rp-ptoc{display:none;} .rp-ptoc ol{list-style:none;margin:0;padding:0;} .rp-ptoc ol ol{padding-left:18pt;font-size:10pt;}
.rp-h1x{font:700 12pt "Times New Roman",Times,serif;text-decoration:underline;text-transform:uppercase;margin:10pt 0 6pt;}
.rp-h1{font:700 12pt "Times New Roman",Times,serif;text-decoration:underline;text-transform:uppercase;margin:16pt 0 8pt;cursor:pointer;scroll-margin-top:calc(var(--rp-stick,0px) + var(--rp-top,64px) + 8px);}
.rp-h2{font:700 11pt "Times New Roman",Times,serif;margin:12pt 0 5pt;cursor:pointer;scroll-margin-top:calc(var(--rp-stick,0px) + var(--rp-top,64px) + 8px);}
.rp-h1::after,.rp-h2::after{content:'▾';display:inline-block;margin-left:6pt;font-size:9pt;color:#777;text-decoration:none;}
.rp-closed>.rp-h1::after,.rp-closed>.rp-h2::after{content:'▸';}
.rp-sub{content-visibility:auto;contain-intrinsic-size:auto 800px;}
.rp-sec.rp-closed>:not(.rp-h1){display:none;} .rp-sub.rp-closed>:not(.rp-h2){display:none;}
.rp-hide{display:none!important;}
.rp-h3{font:italic 700 10.5pt "Times New Roman",Times,serif;margin:8pt 0 2pt;}
.rp-note{font-size:9.5pt;font-style:italic;margin:3pt 0 7pt;}
.rp-warn{font-style:normal;border-left:3px solid #B45309;padding-left:6pt;}
.rp-cap{font-size:9.5pt;font-weight:700;margin:8pt 0 2pt;}
.rp-step{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"d r" "m r" "n n";gap:1pt 12pt;padding:4pt 0 3pt;border-top:0.4pt solid #bbb;break-inside:avoid;scroll-margin-top:calc(var(--rp-stick,0px) + var(--rp-top,64px) + 8px);}
.rp-step .rp-d{grid-area:d;font-size:10pt;} .rp-step .rp-m{grid-area:m;padding-left:0.25in;overflow-x:auto;} .rp-step .rp-r{grid-area:r;align-self:center;text-align:right;white-space:nowrap;} .rp-step .rp-nt{grid-area:n;padding-left:0.25in;font-size:9pt;font-style:italic;color:#7a4a00;}
.rp-ref{font-size:8.5pt;font-style:italic;color:#444;margin-left:8pt;}
.rp-step .rp-ntl .rp-nta{font-style:normal;font-weight:700;border-left:3px solid #B45309;padding-left:6pt;margin:1pt 0 2pt;} .rp-step .rp-ntl .rp-ntb{font-weight:700;} .rp-step .rp-ntl .rp-ntu{margin:1pt 0 0;padding-left:14pt;} .rp-step .rp-ntl .rp-ntu li{margin:0;break-inside:avoid;}   /* SNL: a list note */
.rp-ng .rp-r,.rp-ngt{font-weight:700;text-decoration:underline;} .rp-okt{font-size:8.5pt;} .rp-ngt{font-size:8.5pt;}
.rp-step:target,.rp-flash{animation:rpflash 1.6s ease-out;}
@keyframes rpflash{from{background:#FFF1B8;}to{background:transparent;}}
@media (prefers-reduced-motion:reduce){.rp-step:target,.rp-flash{animation:none;background:#FFF7D6;}}
.rp-tw{overflow-x:auto;}
.rp-tbl{border-collapse:collapse;margin:3pt 0 8pt;font-size:9.5pt;} .rp-wide{width:100%;}
.rp-tbl th,.rp-tbl td{border:0.6pt solid #000;padding:2pt 5pt;text-align:left;vertical-align:top;} .rp-tbl th{background:#e9e9e9;text-align:center;}
.rp-tbl td.rp-n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}
.rp-tbl tr{break-inside:avoid;} .rp-tbl tr.rp-gov td{font-weight:700;}
.rp-tbl td.rp-ok{background:#e7f4ec;} .rp-tbl td.rp-hi{background:#fdf3d8;} .rp-tbl td.rp-ng{background:#fbe1dd;font-weight:700;} .rp-tbl td.rp-na{color:#64748b;font-style:italic;}
.rp-kv{border-collapse:collapse;margin:3pt 0 8pt;font-size:10pt;} .rp-kv td{padding:1pt 14pt 1pt 0;vertical-align:top;border-bottom:0.4pt dotted #bbb;}
.rp-fig{margin:6pt 0;break-inside:avoid;} .rp-fig svg{max-width:100%;height:auto;} .rp-fig figcaption{font-size:9.5pt;font-style:italic;}
.rp-see,.rp-go{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:8.5pt;white-space:nowrap;}
.rp-bad{color:#DC2626;font-weight:700;}
details.rp-lz{border-top:0.4pt solid #bbb;padding:2pt 0;} details.rp-lz>summary{cursor:pointer;font-size:10pt;font-weight:700;padding:2pt 0;} .rp-cnt{font-weight:400;font-size:9pt;color:#555;}
.rp-doc .katex{font-size:1.05em;} .rp-doc .katex .katex-error{color:#DC2626;}
.st-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:92%;margin:0 2px;} .st-frac>.st-num{border-bottom:1px solid currentColor;padding:0 2px;} .st-frac>.st-den{padding:0 2px;} .st-bar{text-decoration:overline;}
@media screen{.rp-step .rp-m{padding-top:2pt;padding-bottom:2pt;} .rp-step .rp-m .katex .base{margin:2pt 0;}}   /* equations on screen: a wrapped line clears the one above; a tall fraction stays inside the scroll box */
#rp-print{display:none;} .rp-split{display:none;}
@media (max-width:1000px){.rp-body{grid-template-columns:minmax(0,1fr);} .rp-toc{position:static;max-height:220px;} .rp-doc{padding:14px;}}
@media screen and (max-width:600px){.rp-go{white-space:normal;} .rp-step{grid-template-columns:minmax(0,1fr);grid-template-areas:"d" "m" "r" "n";} .rp-step .rp-r{white-space:normal;padding-left:0.25in;}}   /* PHN (2026-11-02): phone: a long tab link wraps, and a step's result goes under its equation instead of beside it (both were cut off) */
@media print{
  body.rp-printing>*:not(#rp-print){display:none!important;}
  html:has(body.rp-printing),body.rp-printing{height:auto!important;overflow:visible!important;background:#fff!important;}
  body.rp-printing #rp-print{display:block!important;}
  .rp-bar,.rp-toc{display:none!important;}
  mark.rp-hit{background:none!important;color:inherit!important;box-shadow:none!important;} .rp-doc .katex.rp-hitk{background:none!important;outline:none!important;} details.rp-lzq>summary{background:none!important;} details.rp-cur>summary{outline:none!important;}   /* RSX: search marks print plainly */
  .rp-go{font-family:inherit;font-size:inherit;color:#000;text-decoration:none;white-space:normal;}
  .rp-body{display:block;} .rp-sub{content-visibility:visible;}
  .rp-doc{border:0;padding:0;max-width:none;box-shadow:none;}
  .rp-ptoc{display:block;break-after:page;}
  .rp-sec{break-before:auto;} .rp-part{break-before:page;break-after:avoid;} .rp-part+.rp-sec{break-before:auto;} .rp-sec.rp-closed>*,.rp-sub.rp-closed>*{display:revert!important;} .rp-hide{display:revert!important;}
  .rp-h1::after,.rp-h2::after{content:none!important;}
  .rp-h1,.rp-h2,.rp-h3,.rp-cap{break-after:avoid;}
  .rp-h1{break-inside:avoid;padding-bottom:2.35in;margin-bottom:-2.35in;}   /* PGB (2026-11-02): no forced page per section; a section starts on a new page only when less than ~25 % of the page (2.35 in of the 9.45 in body) is left: the heading reserves that height (padding, unbreakable) and the negative margin lets its content flow back into it */
  .rp-top{break-inside:avoid;}   /* PHN (2026-11-02): a topic heading and its one-line result stay together (with break-after:avoid, on the page of its first step) */
  .rp-see{font-family:"Times New Roman",Times,serif;font-size:inherit;color:#000;text-decoration:none;}
  .rp-see::before{content:"see ";} .rp-seen::before{content:none;}
  details.rp-lz>summary{list-style:none;} details.rp-lz>summary::-webkit-details-marker{display:none;}
  .rp-tbl td.rp-ok,.rp-tbl td.rp-hi,.rp-tbl td.rp-ng,.rp-tbl th{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  .rp-step .rp-m{overflow:visible;}
  .rp-tw{overflow:visible;} .rp-tbl.rp-fit{zoom:var(--rp-fit,1);}   /* RPTW (2026-11-03): no scroll bar is printed beside a table; a table wider than the page body is scaled to fit it (fitTables) */
  .rp-tbl.rp-splitsrc{display:none;} .rp-split{display:block;} .rp-blkcap{font-weight:400;font-style:italic;margin:6pt 0 1pt;}   /* RPSP (2026-11-03): a table too wide for 0.80 prints as column blocks (splitTable) */
  .katex,.katex *{-webkit-print-color-adjust:exact;print-color-adjust:exact;} .katex .frac-line{border-bottom-color:#000!important;min-height:1px;}
}`;
  function css() {
    if (typeof document === 'undefined' || document.getElementById('rp-css')) return;
    const st = document.createElement('style'); st.id = 'rp-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const cssStr = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ');
  function pageCss(doc) {
    const h = doc.model.head || {}, box = 'font: 9pt "Times New Roman", Times, serif; color: #000; white-space: pre;';
    const hs = t => (h.lines ? String(t == null ? '' : t).split('\n').map(cssStr).join('\\A ') : cssStr(t));   // head.lines: a line break is a new line ('\A')
    return `@page { size: letter portrait; margin: ${h.lines ? '0.95in' : '0.85in'} 0.6in 0.7in 0.6in;
      @top-left { content: "${hs(h.left || doc.model.title)}"; ${box} vertical-align: bottom; padding-bottom: 6pt; text-align: left; }${h.center ? `
      @top-center { content: "${hs(h.center)}"; ${box} vertical-align: bottom; padding-bottom: 6pt; text-align: left; }` : ''}
      @top-right { content: "${hs(h.right || '')}"; ${box} vertical-align: bottom; padding-bottom: 6pt; text-align: right; }
      @bottom-left { content: "${cssStr(h.foot || doc.model.title)}"; ${box} vertical-align: top; padding-top: 6pt; }
      @bottom-right { content: "Page " counter(page) " of " counter(pages); ${box} vertical-align: top; padding-top: 6pt; } }`;
  }
  function setPage(doc) { let st = document.getElementById('rp-page'); if (!st) { st = document.createElement('style'); st.id = 'rp-page'; document.head.appendChild(st); } st.textContent = doc ? pageCss(doc) : ''; }

  /* ---------- the viewer ---------- */
  const MAXMARK = 1000;   // RSX: a search stops marking (and counting) after about this many hits; the status then says "more than"
  let LIVE = null;   // the mounted viewer (for Ctrl+P from the Report tab: running header, lazy items filled)
  function fillLazy(root, doc) {
    root.querySelectorAll('details.rp-lz').forEach(d => { if (!d.dataset.filled) { const it = doc.lazy[+d.dataset.rplz]; d.insertAdjacentHTML('beforeend', lazyBody(doc, it)); d.dataset.filled = '1'; } d.open = true; });
  }
  function mount(host, model, opt) {
    css(); opt = opt || {};
    const doc = build(model), closed = opt.closed || new Set();
    host.innerHTML = `<div class="rp"><div class="rp-bar">${opt.controls || ''}<span class="rp-sp"></span><span class="rp-qw"><input type="search" class="rp-q" placeholder="Search the report" aria-label="Search the report" title="Enter: next match · Shift+Enter: previous · Esc: clear"><button type="button" class="rp-qb" data-rpq="-1" aria-label="Previous match" title="Previous match (Shift+Enter)" hidden>▲</button><button type="button" class="rp-qb" data-rpq="1" aria-label="Next match" title="Next match (Enter)" hidden>▼</button><span class="rp-qs" role="status" aria-live="polite"></span></span>
      <button type="button" data-rpact="exp">Expand all</button><button type="button" data-rpact="col">Collapse all</button>${opt.print === false ? '' : '<button type="button" class="primary" data-rpact="print">Print report</button>'}</div>
      <div class="rp-body"><nav class="rp-toc" aria-label="Report contents">${doc.toc.map(s => `${s.part ? `<a href="#${s.part.id}" data-rpto="${s.part.id}" class="rp-l0">${esc(s.part.title)}</a>` : ''}<a href="#${s.id}" data-rpto="${s.id}" class="rp-l1">${s.n}. ${esc(s.title)}</a>${s.subs.map(q => `<a href="#${q.id}" data-rpto="${q.id}" class="rp-l2">${q.n} ${rich(doc, q.title, true)}</a>${(q.items || []).map(it => `<a href="#${it.anchor}" data-rpto="${it.anchor}" class="rp-l3">${rich(doc, it.title, true)}</a>${it.tops.map((t, k) => `<a href="#${t.anchor}" data-rpto="${t.anchor}" class="rp-l4">${k + 1}. ${esc(t.title)}</a>`).join('')}`).join('')}`).join('')}`).join('')}</nav>
      <article class="rp-doc">${html(doc, { lazy: true, closed })}</article></div></div>`;
    const root = host.querySelector('.rp'); if (opt.stick) root.style.setProperty('--rp-stick', opt.stick + 'px');
    const bar = root.querySelector('.rp-bar'), art = root.querySelector('.rp-doc');
    const size = () => { if (bar.offsetHeight) root.style.setProperty('--rp-top', (bar.offsetHeight + 8) + 'px'); }; size();
    const open = el => { let p = el.closest('.rp-closed'); while (p) { p.classList.remove('rp-closed'); closed.delete((p.querySelector('.rp-h1,.rp-h2') || {}).id); p = p.parentElement && p.parentElement.closest('.rp-closed'); } };
    const flash = el => { el.classList.remove('rp-flash'); void el.offsetWidth; el.classList.add('rp-flash'); setTimeout(() => el.classList.remove('rp-flash'), 1700); };
    const go = id => { const el = root.querySelector('#' + id); if (!el) return false; open(el); el.scrollIntoView({ block: 'start' }); flash(el); settle(el); return true; };
    /* RGS (2026-11-20, display only): a § link scrolled once, so a target below figures, equations or subsections still being laid out
       (content-visibility, KaTeX, images) could stop short of it. As the search does (step), the target is scrolled to again while the
       layout settles: each frame its top is compared with where the scroll put it and, if it moved, it is scrolled to again; the frames
       stop once it has not moved for 3 of them (at most 60), and restart when the report changes size (a late image), for at most 2 s.
       The next § link, or the reader's own wheel, touch, key or pointer, ends it. */
    let unsettle = null;
    function settle(el) {
      if (unsettle) unsettle();
      if (typeof requestAnimationFrame === 'undefined') return;
      const UI = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
      let raf = 0, n = 0, still = 0, y = el.getBoundingClientRect().top, ro = null;
      const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(tm); if (ro) ro.disconnect(); UI.forEach(t => window.removeEventListener(t, stop, true)); if (unsettle === stop) unsettle = null; };
      const tick = () => { raf = 0; if (!el.isConnected) { stop(); return; }
        const t = el.getBoundingClientRect().top; if (Math.abs(t - y) > 1) { el.scrollIntoView({ block: 'start' }); y = el.getBoundingClientRect().top; still = 0; } else still++;
        if (still < 3 && ++n < 60) raf = requestAnimationFrame(tick); };
      const kick = () => { if (!raf && unsettle === stop) { still = 0; n = 0; raf = requestAnimationFrame(tick); } };
      const tm = setTimeout(stop, 2000); unsettle = stop;
      UI.forEach(t => window.addEventListener(t, stop, { capture: true, passive: true }));
      if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(kick); ro.observe(art); }
      raf = requestAnimationFrame(tick);
    }
    function jump(key) {
      const e = doc.index.get(key); if (!e) return false;
      if (e.lz != null) { const d = art.querySelector(`details.rp-lz[data-rplz="${e.lz}"]`); if (d) { fillOne(d); d.open = true; } }
      return go(e.anchor);
    }
    root.addEventListener('click', e => {
      const t = e.target;
      const j = t.closest('[data-rpjump]'); if (j) { e.preventDefault(); jump(j.dataset.rpjump); return; }
      const to = t.closest('[data-rpto]'); if (to) { e.preventDefault(); go(to.dataset.rpto); return; }
      const g = t.closest('[data-rpgoto]'); if (g) { e.preventDefault(); if (opt.onGoto) opt.onGoto(g.dataset.rpgoto); return; }
      const h = t.closest('.rp-h1,.rp-h2'); if (h && !t.closest('a')) { const box = h.parentElement; box.classList.toggle('rp-closed'); if (box.classList.contains('rp-closed')) closed.add(h.id); else closed.delete(h.id); return; }
      const qb = t.closest('[data-rpq]'); if (qb) { step(+qb.dataset.rpq); return; }
      const a = t.closest('[data-rpact]'); if (!a) return;
      if (a.dataset.rpact === 'exp') { art.querySelectorAll('.rp-closed').forEach(x => x.classList.remove('rp-closed')); closed.clear(); }
      else if (a.dataset.rpact === 'col') art.querySelectorAll('.rp-sec').forEach(x => { x.classList.add('rp-closed'); closed.add(x.querySelector('.rp-h1').id); });
      else if (a.dataset.rpact === 'print') print(doc);
    });
    art.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.rp-lz') && d.open) fillOne(d); }, true);
    /* search (RSX, 2026-11-09, display only): hides the subsections (and sections) whose text does not contain every word typed, as
       before; the text of a lazy item not yet opened is its model text (lzText), so a hit inside it is found. In what stays shown, the
       words are marked (<mark class="rp-hit">, text nodes only; an equation that holds a word gets class rp-hitk, a lazy item not yet
       opened rp-lzq), counted in the status, the contents entries holding a hit made bold, and ▲ ▼ / Enter / Shift+Enter step through
       the hits (opening the section, subsection or lazy item that holds one); Esc clears. */
    const qIn = root.querySelector('.rp-q'), qSt = root.querySelector('.rp-qs'), qBt = Array.from(root.querySelectorAll('.rp-qb'));
    const TOC = new Map(Array.from(root.querySelectorAll('.rp-toc [data-rpto]'), a => [a.dataset.rpto, a])), LZT = [], Q = { v: '', w: [], re: null, hits: [], all: [], toc: [], cur: -1, seen: 0, full: false, secs: 0 };
    const lzText = i => { if (LZT[i] != null) return LZT[i]; const it = doc.lazy[i], F = ST().fmt, P = [it.title, it.caption];
      if (it.type === 'table') [it.head || []].concat((it.rows || []).map(r => (Array.isArray(r) ? r : r.cells))).forEach(R => R.forEach(c => { const o = c && typeof c === 'object' ? c : { t: c }; P.push(rich(doc, o.t, false)); if (o.key) P.push(ref(doc, o.key)); }));
      else { (it.topics || []).forEach(t => P.push(nt(t.title), nt(t.ref), t.chip)); (it.steps || []).forEach(st => P.push(nt(st.label), nt(st.ref), st.sym, st.eq, st.sub, typeof st.value === 'number' ? F(st.value, st.d) : st.value, st.unit, st.ok === true ? 'OK' : st.ok === false ? 'NG' : '', st.note ? nt(noteSrc(st.note)) : '')); }
      return (LZT[i] = P.filter(x => x != null && x !== '').join('\n').toLowerCase()); };
    const textOf = el => (el._rpq != null ? el._rpq : (el._rpq = [el.textContent].concat(Array.from(el.querySelectorAll('details.rp-lz'), d => lzText(+d.dataset.rplz))).join('\n').toLowerCase()));
    function fillOne(d) {   // a lazy item filled (opened, a § link, or a search step); while a search is shown, its hits are marked
      if (!d.dataset.filled) { d.insertAdjacentHTML('beforeend', lazyBody(doc, doc.lazy[+d.dataset.rplz])); d.dataset.filled = '1'; }
      if (!d.classList.contains('rp-lzq')) return -1;
      d.classList.remove('rp-lzq'); const k = Q.hits.indexOf(d); if (k < 0) return -1;
      const H = [], full = Q.full; Q.full = false; Array.from(d.children).forEach(c => { if (c.tagName !== 'SUMMARY') markIn(c, H); }); Q.full = full;
      Q.hits.splice(k, 1, ...(H.length ? H : [d])); if (Q.cur > k) Q.cur += Math.max(H.length, 1) - 1; status(); return k;
    }
    const SKIP = '.katex,svg,script,style,textarea,.rp-hide', BLK = /^(TR|LI|P|FIGURE)$/;
    function markIn(el, H) {   // the hits in el, in document order, into H; the walk stops once MAXMARK hits are found (Q.full)
      const w = Q.w, E = [], F = NodeFilter, tw = document.createTreeWalker(el, F.SHOW_ELEMENT | F.SHOW_TEXT, { acceptNode: n => {   // E: the hits, in document order
        if (Q.full) return F.FILTER_REJECT;
        if (n.nodeType === 3) { const k = (n.nodeValue.match(Q.re) || []).length; if (k) { E.push(n); if ((Q.seen += k) >= MAXMARK) Q.full = true; } return F.FILTER_SKIP; }
        if (BLK.test(n.tagName) || n.classList.contains('rp-step')) { const t = n._rpq != null ? n._rpq : (n._rpq = n.textContent.toLowerCase()); if (!w.some(x => t.includes(x))) return F.FILTER_REJECT; }   // a block without any word: not walked
        if (n.matches(SKIP)) { if (n.classList.contains('katex')) { const t = n._rpq != null ? n._rpq : (n._rpq = n.textContent.toLowerCase()); if (w.some(x => t.includes(x))) { n.classList.add('rp-hitk'); E.push(n); if (++Q.seen >= MAXMARK) Q.full = true; } } return F.FILTER_REJECT; }   // never inside an equation
        if (n.matches('details.rp-lz:not([data-filled])') && w.some(x => lzText(+n.dataset.rplz).includes(x))) { n.classList.add('rp-lzq'); E.push(n); if (++Q.seen >= MAXMARK) Q.full = true; }
        return F.FILTER_SKIP; } });
      while (tw.nextNode());   // walked first, changed after
      E.forEach(n => { if (n.nodeType === 1) { H.push(n); Q.all.push(n); return; }
        const s = n.nodeValue, f = document.createDocumentFragment(); let m, a = 0, k = 0; Q.re.lastIndex = 0;
        while ((m = Q.re.exec(s))) { if (m.index > a) f.appendChild(document.createTextNode(s.slice(a, m.index)));
          const mk = document.createElement('mark'); mk.className = 'rp-hit'; mk.textContent = m[0]; f.appendChild(mk); H.push(mk); Q.all.push(mk); k++; a = m.index + m[0].length; }
        if (!k) return; if (a < s.length) f.appendChild(document.createTextNode(s.slice(a))); n.replaceWith(f); });
    }
    function unmark() {   // the marks and classes of the last search (kept in Q.all and Q.toc: no search of the whole page)
      const P = new Set(); Q.all.forEach(m => { if (m.tagName === 'MARK') { if (m.parentNode) { P.add(m.parentNode); m.replaceWith(m.textContent); } } else m.classList.remove('rp-hitk', 'rp-lzq', 'rp-cur'); }); P.forEach(p => p.normalize());
      Q.toc.forEach(a => a.classList.remove('rp-tochit')); Q.all = []; Q.toc = [];
    }
    function status() {
      const n = Q.hits.length, lz = Q.hits.filter(h => h.classList && h.classList.contains('rp-lzq')).length;
      qBt.forEach(b => { b.hidden = !Q.w.length; b.disabled = !Q.hits.length; });
      qSt.className = 'rp-qs' + (Q.w.length && !n ? ' rp-qno' : '');
      qSt.textContent = !Q.w.length ? '' : !n ? `No matches for “${Q.v.trim()}”` : (Q.cur >= 0 ? `${Q.cur + 1} of ${n.toLocaleString('en-US')}` : `${Q.full ? 'More than ' + MAXMARK.toLocaleString('en-US') : n.toLocaleString('en-US')} match${n === 1 ? '' : 'es'}`) + ` in ${Q.secs} section${Q.secs === 1 ? '' : 's'}`
        + (lz ? ` (${lz.toLocaleString('en-US')} in unopened lists)` : '') + (Q.full ? ` (first ${n.toLocaleString('en-US')} marked)` : '');
    }
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(size).observe(bar);   // the bar may wrap to another line with the status
    let qT = 0;
    qIn.addEventListener('input', e => { clearTimeout(qT); const v = e.target.value; qT = setTimeout(() => search(v), 150); });
    qIn.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (!qIn.value && !Q.w.length) return; e.preventDefault(); clearTimeout(qT); qIn.value = ''; search(''); }
      else if (e.key === 'Enter') { e.preventDefault(); if (qT && qIn.value !== Q.v) { clearTimeout(qT); search(qIn.value); } step(e.shiftKey ? -1 : 1); }
    });
    function step(d) {
      if (!Q.hits.length) return; let k = Q.cur < 0 ? (d > 0 ? 0 : Q.hits.length - 1) : (Q.cur + d + Q.hits.length) % Q.hits.length;
      const prev = Q.hits[Q.cur]; if (prev && prev.classList) prev.classList.remove('rp-cur');
      let el = Q.hits[k]; if (el.matches('details.rp-lzq')) { fillOne(el); el.open = true; if (d < 0 && Q.hits[k] !== el) { let j = k; while (j + 1 < Q.hits.length && el.contains(Q.hits[j + 1])) j++; k = j; } el = Q.hits[k]; }
      Q.cur = k; open(el); for (let p = el.parentElement && el.parentElement.closest('details'); p; p = p.parentElement && p.parentElement.closest('details')) p.open = true;
      el.classList.add('rp-cur'); el.scrollIntoView({ block: 'center' }); requestAnimationFrame(() => { if (Q.hits[Q.cur] === el) el.scrollIntoView({ block: 'center' }); });   // again once the subsections above it are laid out (content-visibility)
      status();
    }
    function search(v) {
      qT = 0; unmark(); Q.v = String(v || ''); Q.w = Q.v.toLowerCase().split(/\s+/).filter(Boolean); Q.hits = []; Q.cur = -1; Q.seen = 0; Q.full = false; Q.secs = 0; let vis = 0;
      const w = Q.w, has = el => { const t = textOf(el); return w.every(x => t.includes(x)); };
      Q.re = w.length ? new RegExp(w.slice().sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi') : null;
      art.querySelectorAll('.rp-sec').forEach(sec => {
        const h1 = sec.querySelector('.rp-h1'), secHit = !w.length || has(h1); let any = false;
        sec.querySelectorAll('.rp-sub').forEach(sub => { const hit = !w.length || secHit || has(sub); sub.classList.toggle('rp-hide', !hit); any = any || hit; if (hit && w.length) vis++;
          const a = TOC.get(sub.querySelector('.rp-h2').id); if (a) a.classList.toggle('rp-hide', !hit); });
        const show = !w.length || secHit || any; sec.classList.toggle('rp-hide', !show);
        const a = TOC.get(h1.id); if (a) a.classList.toggle('rp-hide', !show);
        if (w.length && show) { sec.classList.remove('rp-closed');
          const H = []; markIn(sec, H); if (!H.length) return; Q.hits.push(...H);
          const S = new Set(H.map(h => (h.nodeType === 1 ? h : h.parentNode).closest('.rp-sub') || sec)); Q.secs += S.size;
          S.forEach(x => { const id = (x.querySelector(x === sec ? '.rp-h1' : '.rp-h2') || {}).id, l = id && TOC.get(id); if (l) { l.classList.add('rp-tochit'); Q.toc.push(l); } });
          if (a) { a.classList.add('rp-tochit'); Q.toc.push(a); } }
      });
      if (Q.full) Q.secs = vis;   // the walk stopped early: the subsections shown
      status();
    }
    if (opt.spy) {   // scroll-spy: the last nav entry whose target is above the top of the reading area
      const toc = root.querySelector('.rp-toc'), links = Array.from(toc.querySelectorAll('a[data-rpto]'));
      let sc = host.parentElement; while (sc && sc !== document.body && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      const tgt = sc && sc !== document.body ? sc : window; let raf = 0;
      const spy = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (!root.isConnected) { tgt.removeEventListener('scroll', spy); return; }
        const lim = (tgt === window ? 0 : tgt.getBoundingClientRect().top) + (parseFloat(getComputedStyle(root).getPropertyValue('--rp-stick')) || 0) + (parseFloat(getComputedStyle(root).getPropertyValue('--rp-top')) || 64) + 12;
        let cur = null; for (const a of links) { const h = document.getElementById(a.dataset.rpto); if (!h || !h.offsetParent) continue; if (h.getBoundingClientRect().top <= lim) cur = a; else break; }
        links.forEach(a => { if (a !== cur) a.classList.remove('on'); });
        if (cur && !cur.classList.contains('on')) { cur.classList.add('on'); const nr = toc.getBoundingClientRect(), cr = cur.getBoundingClientRect(); if (cr.top < nr.top || cr.bottom > nr.bottom) toc.scrollTop += cr.top - nr.top - toc.clientHeight / 3; } }); };
      tgt.addEventListener('scroll', spy, { passive: true }); spy();
    }
    LIVE = { host, doc, art };
    return { doc, print: () => print(doc), jump, go };
  }
  /* RPTW (2026-11-03): print only. A table whose narrowest layout (min-content) is wider than the page body (letter, 0.6 in side
     margins in pageCss: 7.3 in, less the table's indent in the report) gets class rp-fit and --rp-fit = 0.98 × body width / table width
     (2 % for rounding in the zoomed layout); the print CSS zooms it by that factor, so it is scaled to the page instead of clipped (a
     narrower table wraps its text as before). The screen is unchanged. Sections closed or hidden by the search in the live viewer print
     open, so they are opened for the measurement and closed again. All tables are measured in one layout pass.
     RPSP (2026-11-03, engineer): never below FIT_MIN = 0.80 (9.5 pt type → 7.6 pt). A table that would need less is split for print into
     stacked column blocks (splitTable): each block repeats the first column (the row label) and the header rows, has a caption
     "Columns 1 and a–b of n (column 1 repeated)", and is as wide as fits at 0.80 or more. The blocks are added after the table
     (div.rp-split, shown in print only) and the table itself is hidden in print (rp-splitsrc), so the screen and the data are unchanged. */
  const PAGE_W = 7.3 * 96, FIT_MIN = 0.8;
  const fitOf = (avail, need) => Math.floor(avail / need * 980) / 1000;
  function fitTables(root) {
    if (!root || !root.querySelectorAll) return;
    (root.matches && root.matches('.rp-doc') ? [root] : Array.from(root.querySelectorAll('.rp-doc'))).forEach(d => {
      d.querySelectorAll('.rp-tw>.rp-split').forEach(x => x.remove()); d.querySelectorAll('.rp-tw>table.rp-splitsrc').forEach(t => t.classList.remove('rp-splitsrc'));
      const T = Array.from(d.querySelectorAll('.rp-tw>table.rp-tbl')); if (!T.length) return;
      const shut = Array.from(d.querySelectorAll('.rp-closed,.rp-hide')).map(e => [e, e.classList.contains('rp-closed'), e.classList.contains('rp-hide')]);
      shut.forEach(([e]) => e.classList.remove('rp-closed', 'rp-hide'));
      const w0 = T.map(t => { t.classList.remove('rp-fit'); t.style.removeProperty('--rp-fit'); const w = t.style.width; t.style.width = 'min-content'; return w; });
      try {
        const dr = d.getBoundingClientRect(), dc = getComputedStyle(d), x0 = dr.left + (parseFloat(dc.paddingLeft) || 0) + (parseFloat(dc.borderLeftWidth) || 0);
        const M = T.map(t => { if (!t.getClientRects().length) return null;
          const need = t.getBoundingClientRect().width, avail = PAGE_W - Math.max(0, t.parentNode.getBoundingClientRect().left - x0);
          return [need, avail, need > avail + 0.5 && fitOf(avail, need) < FIT_MIN ? colWidths(t) : null]; });
        const NB = [];   // the column blocks made, [table, avail], measured in a second pass
        T.forEach((t, i) => { t.style.width = w0[i]; const m = M[i]; if (!m || m[0] <= m[1] + 0.5) return;
          if (m[2] && splitTable(t, m[2], m[1], NB)) return;
          t.classList.add('rp-fit'); t.style.setProperty('--rp-fit', String(Math.max(m[2] ? 0.5 : FIT_MIN, fitOf(m[1], m[0])))); });
        if (NB.length) { NB.forEach(([tb]) => { tb.parentNode.style.display = 'block'; });   // .rp-split is shown in print only
          const bw = NB.map(([tb]) => { const w = tb.style.width; tb.style.width = 'min-content'; return w; });
          const need = NB.map(([tb]) => tb.getBoundingClientRect().width);
          NB.forEach(([tb, avail], k) => { tb.style.width = bw[k]; if (need[k] > avail + 0.5) { tb.classList.add('rp-fit'); tb.style.setProperty('--rp-fit', String(Math.max(0.5, fitOf(avail, need[k])))); } });
          NB.forEach(([tb]) => { tb.parentNode.style.removeProperty('display'); }); }
      } finally {
        T.forEach((t, i) => { t.style.width = w0[i]; });
        shut.forEach(([e, c, h]) => { if (c) e.classList.add('rp-closed'); if (h) e.classList.add('rp-hide'); });
      }
    });
  }
  /* the cells of a table row by row with their first column and span; colWidths: each column's width (from its one-column cells) */
  const grid = t => Array.from(t.rows).map(r => { let c = 0; return Array.from(r.cells).map(td => { const sp = Math.max(1, td.colSpan || 1), o = { td, c, sp }; c += sp; return o; }); });
  function colWidths(t) {
    const G = grid(t), n = Math.max(0, ...G.map(r => r.reduce((s, o) => s + o.sp, 0))), w = new Array(n).fill(0);
    G.forEach(r => r.forEach(o => { if (o.sp === 1) w[o.c] = Math.max(w[o.c], o.td.getBoundingClientRect().width); }));
    return w;
  }
  /* splitTable(t, w, avail, NB): column 1 plus further columns, block after block, each block fitting at FIT_MIN or more; as few blocks as
     that allows, with the columns shared out evenly by width. false (not split) when the table has fewer than 3 columns, a column of
     unknown width, or column 1 with one more column does not fit at FIT_MIN. */
  function splitTable(t, w, avail, NB) {
    const n = w.length, lim = avail * 0.98 / FIT_MIN; if (n < 3 || w.some(x => !(x > 0))) return false;
    const cut = L => { const B = []; let a = 1;   // blocks of column 1 + columns a..b, each at most L wide (null if one column alone is wider)
      while (a < n) { let b = a, sum = w[0] + w[a]; if (sum > L) return null; while (b + 1 < n && sum + w[b + 1] <= L) sum += w[++b]; B.push([a, b]); a = b + 1; }
      return B; };
    let B = cut(lim); if (!B || B.length < 2) return false;
    // balance: the narrowest limit that still gives the same number of blocks, so the last block is not a stub
    const k = B.length, tot = w.slice(1).reduce((x, y) => x + y, 0);
    for (let L = w[0] + tot / k; L < lim; L += 4) { const C = cut(L); if (C && C.length <= k) { B = C; break; } }
    const G = grid(t), box = document.createElement('div'); box.className = 'rp-split';
    B.forEach(([a, b], k) => {
      const tb = document.createElement('table'); tb.className = 'rp-tbl rp-blk' + (t.classList.contains('rp-wide') ? ' rp-wide' : '');
      const sec = { THEAD: null, TBODY: null, TFOOT: null };
      G.forEach((row, ri) => { const tr0 = t.rows[ri], p = tr0.parentNode, tag = p && /^T(HEAD|BODY|FOOT)$/.test(p.tagName) ? p.tagName : 'TBODY';
        if (!sec[tag]) { sec[tag] = document.createElement(tag.toLowerCase()); }
        const tr = document.createElement('tr'); if (tr0.className) tr.className = tr0.className;
        row.forEach(o => { const ov = (o.c === 0 ? 1 : 0) + Math.max(0, Math.min(b, o.c + o.sp - 1) - Math.max(a, o.c) + 1); if (!ov) return;
          const td = o.td.cloneNode(true); if (ov > 1) td.colSpan = ov; else td.removeAttribute('colspan'); tr.appendChild(td); });
        sec[tag].appendChild(tr); });
      ['THEAD', 'TBODY', 'TFOOT'].forEach(x => { if (sec[x]) tb.appendChild(sec[x]); });
      NB.push([tb, avail]);
      const cap = document.createElement('p'); cap.className = 'rp-cap rp-blkcap';
      cap.textContent = k === 0 ? `Columns 1–${b + 1} of ${n}` : `Columns 1 and ${a + 1 === b + 1 ? a + 1 : (a + 1) + '–' + (b + 1)} of ${n} (column 1 repeated)`;
      box.appendChild(cap); box.appendChild(tb);
    });
    t.classList.add('rp-splitsrc'); t.parentNode.appendChild(box);
    return true;
  }
  /* fitBox(box): the print box (#rp-print) is display:none on screen, so it is laid out off screen for the measurement, then hidden
     again. Each tool's own Ctrl+P handler fills #rp-print itself (SharedReport.html) after this file's beforeprint listener has run, so
     a MutationObserver on the box fits its tables as soon as it is filled (a microtask: before the browser lays out the print). */
  function fitBox(box) {
    const doc = box && box.querySelector('.rp-doc'); if (!doc || box._rpFit === doc) return; box._rpFit = doc;
    const cs = box.style.cssText;
    box.style.cssText = 'display:block;position:absolute;left:-100000px;top:0;width:7.3in;visibility:hidden;';
    try { fitTables(doc); } catch (e) { /* print without scaling */ } finally { box.style.cssText = cs; }
  }
  function watchBox(box) {
    if (!box || box._rpWatch || typeof MutationObserver === 'undefined') return; box._rpWatch = true;
    new MutationObserver(() => fitBox(box)).observe(box, { childList: true });
  }
  function watchBody() {
    const b = document.body; if (!b) return;
    watchBox(document.getElementById('rp-print'));
    new MutationObserver(R => { for (const r of R) for (const n of r.addedNodes) if (n.id === 'rp-print') { watchBox(n); fitBox(n); } }).observe(b, { childList: true });
  }
  /* print(doc): the whole report alone on the page (every section open, every lazy item filled), the running header and page numbers
     as @page margin boxes (Chromium-based browsers print them; others print the page without). */
  function print(doc) {
    css();
    let box = document.getElementById('rp-print'); if (!box) { box = document.createElement('div'); box.id = 'rp-print'; document.body.appendChild(box); }
    box.innerHTML = `<div class="rp"><article class="rp-doc">${html(doc, { lazy: false })}</article></div>`;
    watchBox(box); fitBox(box);   // RPTW
    setPage(doc); document.body.classList.add('rp-printing');
    if (typeof window.print === 'function') setTimeout(() => window.print(), 50);
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('beforeprint', () => { if (document.body.classList.contains('rp-printing')) return;   // Ctrl+P while the Report tab shows
      if (LIVE && LIVE.host.isConnected && LIVE.host.querySelector('.rp') && LIVE.host.offsetParent !== null) { fillLazy(LIVE.art, LIVE.doc); setPage(LIVE.doc); try { fitTables(LIVE.art); } catch (e) { /* RPTW: print without scaling */ } } });
    if (typeof document !== 'undefined') { if (document.body) watchBody(); else document.addEventListener('DOMContentLoaded', watchBody); }   // RPTW
    window.addEventListener('afterprint', () => { document.body.classList.remove('rp-printing'); setPage(null); const b = document.getElementById('rp-print'); if (b) b.innerHTML = ''; });
  }

  const printLive = () => { if (!LIVE || !LIVE.doc) return false; print(LIVE.doc); return true; };   // PDFX (2026-11-30)
  window.SharedReport = { build, html, text, mount, print, printLive, ref, keyOf, css };
})();
