/* shared/nomen.js — a Nomenclature output tab: the symbols of a report's worked steps (window.SharedNomen). Classic script; display only:
   nothing is calculated or saved here. Created 2026-12-31 (PDNM) for the Pile Designer, after the Nomenclature tabs of Steel Bridge Design
   and Prestressed Bridge Design (apps/<app>/ui/nomen.js), which still have their own code (see their pending logs).

   Needs shared/steps.js (window.SharedSteps) for the equations and number formats. The list is built from a SharedReport model: every
   worked step (an item { type: 'steps', steps, topics }) gives its symbol (sym), description (label), value, unit, decimals and article
   (ref; else the ref of its topic). One row per symbol and group: the same letter can mean another quantity in another module, so each
   group says what it is there. Where a symbol has several uses in a group, the row shows the first and "+ n more" lists the others.
   A step whose sym is a comparison, a ratio or a sum is a check, not a symbol, and is left out; so is a step without a sym.

     isSym(sym, keep)              is it a quantity's name? keep: ratios that are symbols of the tool ('KL/r', 'D/t')
     collect(model, { group, keep }) -> [{ id, title, go, goText, rows: [{ sym, uses: [{ label, value, unit, d, ref, where }] }] }]
                                   group(section, sub) -> { id, title, go, goText } (go: what the group's link opens, given back to ctx.goto;
                                   goText: the link's text) or null to leave the subsection out; subsections with one id share a group
     arts(ref) -> the article text with the specification's name shortened ('AASHTO LRFD 10th Ed. Art. 6.9.4.1' -> '6.9.4.1')
     match(group, row, q)          the search: every word of q is in the symbol, a description, a unit, an article or the group's title
     html(groups, q) -> { h, shown, n }    the tables (Node-tested)
     render(host, { groups, note, goto })  the tab: note (HTML, first paragraph), the search box, the tables; goto(go) opens a group's link.
                                   Rendering again keeps the search text of that host and the focus of its box. */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const ST = () => W.SharedSteps;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CHECK = /[=<>\u2264\u2265[\]|]|\\(le|ge|leq|geq|lt|gt|ne|neq|approx|frac|dfrac|tfrac|text|sum|times|cdot|div|minus|min|max|left|right)(?![a-z])|\/|\+|,\s/;
  function isSym(sym, keep) {
    const s = String(sym || '').trim(); if (!s || s.length > 40) return false;
    return (keep || []).includes(s) || (!CHECK.test(s) && !/^\d/.test(s));
  }
  const arts = ref => String(ref || '').replace(/AASHTO LRFD 10th Ed\.?( \(2024\))?\s*/g, '').replace(/AASHTO MBE 4th Ed\.?( \(2026\))?\s*/g, 'MBE ').replace(/\bArts?\.\s*/g, '').replace(/\s*\(p\. [^)]*\)/g, '').trim();

  function collect(model, o) {
    o = o || {}; const groups = [], by = new Map();
    ((model && model.sections) || []).forEach(sc => (sc.subs || []).forEach(sub => {
      const m = o.group ? o.group(sc, sub) : { id: sub.title, title: sub.title }; if (!m) return;
      (sub.items || []).forEach(it => { if (!it || it.type !== 'steps') return;
        const T = []; (it.topics || []).forEach(t => { for (let k = 0; k < (t.n || 0); k++) T.push(t); });
        (it.steps || []).forEach((t, i) => { if (!t || !isSym(t.sym, o.keep)) return; const tp = T[i] || {};
          let G = by.get(m.id); if (!G) { G = { id: m.id, title: m.title, go: m.go, goText: m.goText || m.title, rows: [], idx: new Map() }; by.set(m.id, G); groups.push(G); }
          let r = G.idx.get(t.sym); if (!r) { r = { sym: t.sym, uses: [] }; G.idx.set(t.sym, r); G.rows.push(r); }
          r.uses.push({ label: String(t.label || ''), value: t.value, unit: t.unit || '', d: t.d, ref: String(t.ref || tp.ref || ''), where: String(tp.title || '') }); }); });
    }));
    groups.forEach(G => { delete G.idx; });
    return groups;
  }

  const plain = t => { try { return ST().toText(t); } catch (e) { return String(t); } };
  function match(G, r, q) {
    const ws = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); if (!ws.length) return true;
    const hay = [r.sym, plain(r.sym), G.title].concat(...r.uses.map(u => [u.label, plain(u.label.replace(/\$/g, '')), plain(u.unit), arts(u.ref), u.where])).join(' \u0001 ').toLowerCase();
    return ws.every(w => hay.includes(w));
  }

  /* ---------- the tab ---------- */
  const tex = t => { try { return ST().toHTML(t); } catch (e) { return esc(t); } };
  const txt = t => esc(t).replace(/\$([^$]+)\$/g, (m, a) => tex(a.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')));   // a label: plain text with $…$ symbols
  const val = u => typeof u.value === 'number' ? (isFinite(u.value) ? ST().fmt(u.value, u.d == null ? 3 : u.d) : '\u2014') : u.value == null || String(u.value).trim() === '' ? '\u2014' : txt(String(u.value));   // no single value (worked in its equation): —
  const unit = u => u.unit ? tex(ST().unitTeX(u.unit)) : '';
  function rowHtml(G, r) {
    const u = r.uses[0], more = r.uses.slice(1), a = arts(u.ref);
    return `<tr data-nm><td class="nm-s">${tex(r.sym)}</td><td>${txt(u.label)}${u.where ? `<span class="nm-w">${txt(u.where)}</span>` : ''}${more.length ? `<details><summary>+ ${more.length} more here</summary><ul>${more.map(x => `<li>${txt(x.label)}${x.where && x.where !== u.where ? ` (${txt(x.where)})` : ''}: <b>${val(x)}</b> ${unit(x)}</li>`).join('')}</ul></details>` : ''}</td>`
      + `<td class="nm-v">${val(u)}</td><td>${unit(u)}</td><td class="nm-a">${esc(a)}</td></tr>`;
  }
  function html(groups, q) {
    let shown = 0, n = 0;
    const h = (groups || []).map((G, i) => { n += G.rows.length; const rows = G.rows.filter(r => match(G, r, q)); if (!rows.length) return ''; shown += rows.length;
      return `<section class="nm-g" data-nmgrp="${esc(G.id)}"><h3>${txt(G.title)} <span>(${rows.length} symbol${rows.length === 1 ? '' : 's'})</span>${G.go != null ? ` <a href="#" data-nmgo="${i}" title="Show where these values are worked">${esc(G.goText)} \u2192</a>` : ''}</h3>`
        + `<div class="nm-wrap"><table class="nm-t"><thead><tr><th>Symbol</th><th>Description</th><th class="nm-v">Value</th><th>Unit</th><th>Article</th></tr></thead><tbody>${rows.map(r => rowHtml(G, r)).join('')}</tbody></table></div></section>`; }).join('');
    return { h: h || `<p class="nm-none">No symbol matches \u201c${esc(q)}\u201d.</p>`, shown, n };
  }
  const CSS = `.nm-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:8px 0;font-size:13px}.nm-bar input{flex:1 1 220px;min-width:0;max-width:420px;font:inherit;padding:5px 8px;border:1px solid #C6CFDA;border-radius:4px}
.nm-note{font-size:12.5px;line-height:1.45;color:#475569;margin:0}.nm-g h3{font-size:13.5px;font-weight:600;color:#16304F;margin:14px 0 4px}.nm-g h3 span{font-weight:400;color:#64748B}.nm-g h3 a{font-weight:400;font-size:12.5px;margin-left:8px;color:#1D4ED8}
.nm-list{container-type:inline-size}.nm-wrap{overflow-x:auto}.nm-t{width:100%;border-collapse:collapse;font-size:13px}.nm-t th,.nm-t td{border:1px solid #D9E0E8;padding:3px 7px;vertical-align:top;text-align:left}.nm-t th{background:#DCE6F1;color:#16304F;font-weight:700}
.nm-t .nm-v{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.nm-t td.nm-s{white-space:nowrap}.nm-t td.nm-a{font-size:12px;color:#475569}.nm-t .nm-w{display:block;font-size:12px;color:#64748B}
.nm-t details{font-size:12px}.nm-t summary{cursor:pointer;color:#1D4ED8}.nm-t ul{list-style:disc;margin:2px 0 2px 16px;padding:0}.nm-none{font-size:13px;color:#64748B}
@container (min-width:600px){.nm-t{table-layout:fixed}.nm-t th:nth-child(1){width:104px}.nm-t th:nth-child(3){width:92px}.nm-t th:nth-child(4){width:64px}.nm-t th:nth-child(5){width:168px}}`;
  function css() { if (document.getElementById('nm-css')) return; const st = document.createElement('style'); st.id = 'nm-css'; st.textContent = CSS; document.head.appendChild(st); }
  const Q = new WeakMap();   // the search text of a host (this page view only)
  function render(host, ctx) {
    css(); const groups = ctx.groups || [], q = Q.get(host) || '', L = html(groups, q), old = host.querySelector('.nm-bar input'), foc = !!old && document.activeElement === old;
    host.innerHTML = `<p class="nm-note">${ctx.note || ''}</p><div class="nm-bar"><label>Search <input type="search" value="${esc(q)}" placeholder="symbol, word, unit or article" autocomplete="off"></label><span role="status" aria-live="polite">${L.shown} of ${L.n} symbols</span></div><div class="nm-list">${L.h}</div>`;
    const inp = host.querySelector('.nm-bar input'), list = host.querySelector('.nm-list');
    inp.addEventListener('input', () => { Q.set(host, inp.value); const R = html(groups, inp.value); list.innerHTML = R.h; host.querySelector('.nm-bar [role=status]').textContent = `${R.shown} of ${R.n} symbols`; });
    list.addEventListener('click', e => { const a = e.target.closest('[data-nmgo]'); if (!a) return; e.preventDefault(); if (ctx.goto) ctx.goto(groups[+a.dataset.nmgo].go); });
    if (foc) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
  }

  W.SharedNomen = { isSym, collect, arts, match, html, render };
})();
