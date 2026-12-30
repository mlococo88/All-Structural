/* apps/grs-ibs/ui/outputs.js — the Summary and the calculation tabs: the cards of report/builders.js with every step worked
   (shared/steps.js), as the Steel Bridge app's tabs. Display only. */
(function () {
  'use strict';
  const A = window.GRSApp, B = window.GRSReport, esc = A.esc, SS = window.SharedSteps;
  const WK = { ll: 'loads', st: 'loads', gm: 'loads', ld: 'loads', dd: 'dia', tp: 'dia', ex: 'external', br: 'external', tw: 'external', in: 'internal', tr: 'internal' };   // the tab a work is shown on
  const step = s => `<li id="st-${esc(s.id)}"${s.ok === false ? ' class="ng"' : ''}><div class="lbl">${SS.toHTML && /\$/.test(s.label) ? s.label : esc(s.label)}${s.ref ? `<span class="ref">${esc(s.ref)}</span>` : ''}</div><div>${SS.line(s, true)}${s.ok === undefined ? '' : ` <span class="st st-${s.ok ? 'pass' : 'fail'}">${s.ok ? 'OK' : 'NG'}</span>`}</div>${s.note ? `<div class="nt">${esc(SS.noteText(s.note)).replace(/§(([a-z]{2})\.\w+)/g, (m, k, w) => (WK[w] ? `<a href="#" data-go="out|${WK[w]}|${k}">its derivation</a>` : m))}</div>` : ''}</li>`;
  const cell = (q, t) => { const o = q && typeof q === 'object' ? q : { t: q }, s = { ok: 'pass', ng: 'fail', hi: 'advise' }[o.cls]; return `<${t}${o.n ? ' class="n"' : ''}>${s ? `<span class="st st-${s}">${esc(o.t)}</span>` : esc(o.t)}</${t}>`; };
  const table = q => `${q.caption ? `<p class="note">${esc(q.caption)}</p>` : ''}<div class="tscroll"><table class="tbl"><thead><tr>${q.head.map(h => cell(h, 'th')).join('')}</tr></thead><tbody>${q.rows.map(r => `<tr>${(Array.isArray(r) ? r : r.cells).map(x => cell(x, 'td')).join('')}</tr>`).join('')}</tbody></table></div>`;
  const item = q => q.type === 'steps' ? `<ul class="steps">${q.steps.map(step).join('')}</ul>` : q.type === 'table' ? table(q) : q.type === 'figure' ? `<div class="fig">${q.svg}</div>` : q.type === 'kv' ? `<div class="kv">${q.rows.map(r => `<div><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>` : `<p class="note">${esc(q.text).replace(/\[\[tab:(\w+):(\w+)\|([^\]]+)\]\]/g, '<a href="#" data-go="$1|$2">$3</a>')}</p>`;
  const card = k => `<div class="sec"><div class="secHead"><span>${esc(k.title)}</span></div><div class="secBody">${/^as-/.test(k.id) ? `<ul class="notes">${k.items.map(q => `<li>${esc(q.text)}</li>`).join('')}</ul>` : k.items.map(item).join('')}</div></div>`;
  const pick = r => (r.P.same ? '' : `<div class="seg" role="group" aria-label="Abutment">${[0, 1].map(i => `<button type="button" data-oab="${i}" aria-pressed="${A.ui.oab === i}">Abutment ${i + 1}</button>`).join('')}</div>`);
  const err = () => `<div class="alert err">The design could not be worked with these inputs: ${esc(A.resErr)}</div>`;
  const LINKS = { loads: 'loads', dia: 'dia', external: 'soil', internal: 'reinf', settle: 'soil', stage: 'crit', layout: 'abut' };

  function sum(el, r) {
    const V = window.GRSRun.verdict(r), rows = window.GRSRun.rows(r), D = window.GRSDash; let g = '';
    const bad = []; r.ab.slice(0, r.P.same ? 1 : 2).forEach((a, i) => a.lim.filter(l => !l.ok).forEach(l => bad.push([l, r.P.same ? '' : `Abutment ${i + 1}: `])));
    const S = B.summary(r)[1];
    el.innerHTML = `<div class="verd ${V.c}"><b>${esc(V.t)}</b>${V.c === 'open' ? ' <a href="#" class="wk" data-go="in|crit">Enter it</a>' : ''} ${window.GRSSizeUI.button(r)}</div>
      <div class="sec"><div class="secHead"><span>Checks</span></div><div class="secBody"><div class="tscroll"><table class="tbl"><thead><tr><th>Check</th>${r.P.same ? '' : '<th>Abutment</th>'}<th>Demand / capacity</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(c => { const h = c.group !== g ? `<tr class="sub"><td colspan="${r.P.same ? 4 : 5}">${esc(c.group)}</td></tr>` : ''; g = c.group;
        return `${h}<tr><td>${esc(c.label)}</td>${r.P.same ? '' : `<td>${c.where.replace('Abutment ', '') || 'both'}</td>`}<td class="n">${c.ratio == null ? '' : c.ratio.toFixed(2)}</td><td><span class="st st-${c.st}">${{ pass: 'OK', fail: 'NG', open: 'Not entered' }[c.st]}</span></td><td><a href="#" class="wk" data-go="${D.link(c)}">${c.id === 'gs' || c.st === 'open' ? 'enter' : 'worked'}</a></td></tr>`; }).join('')}</tbody></table></div></div></div>
      ${bad.length ? `<div class="sec"><div class="secHead"><span>Layout and site items to review</span><a href="#" data-go="out|layout|">All limits</a></div><div class="secBody"><div class="tscroll"><table class="tbl"><thead><tr><th>Item</th><th>Value</th><th>Limit</th><th>Status</th><th>Reference</th></tr></thead><tbody>${bad.map(([l, w]) => `<tr><td>${esc(w + l.label)}</td><td>${esc(l.val)}</td><td>${esc(l.lim)}</td><td><span class="st st-${l.ok == null ? 'open' : l.kind === 'must' ? 'fail' : 'advise'}">${l.ok == null ? 'Not entered' : l.kind === 'must' ? 'NG' : 'Review'}</span></td><td>${esc(l.ref)}</td></tr>`).join('')}</tbody></table></div></div></div>` : ''}
      <div class="sec"><div class="secHead"><span>${esc(S.title)}</span></div><div class="secBody"><div class="kv">${S.items[0].rows.map(q => { const k = q[2] && q[2].split('/')[1], t = !k ? '' : /^(ll|st|gm|ld)\./.test(k) ? 'loads' : 'internal'; return `<div><span>${esc(q[0])}</span><span>${k ? `<a href="#" data-go="out|${t}|${k}|0">${esc(q[1])}</a>` : esc(q[1])}</span></div>`; }).join('')}</div></div></div>
      <div class="sec"><div class="secHead"><span>Section, Abutment 1</span><a href="#" data-go="out|dwg|">Drawings</a></div><div class="secBody"><div class="fig">${window.GRSDrawings.figSection(r, 0)}</div></div></div>
      ${card({ id: 'as-b', title: 'Basis of design', items: window.GRSNotes.of(r.P).basis.map(text => ({ text })) })}`;
  }
  function tab(id, label, draw) {
    let el = null, last = null, lab = -1;
    A.outTab({ id, label, build: p => { el = p; p.addEventListener('click', e => { const b = e.target.closest('[data-oab]'); if (b) { A.ui.oab = +b.dataset.oab; A.saveUi(); A.refresh(); } }); },
      show: () => { const r = A.res; if (!r) { el.innerHTML = err(); last = null; return; } const i = r.P.same ? 0 : A.ui.oab ? 1 : 0; if (r === last && i === lab) return; last = r; lab = i; draw(el, r, i); } });
  }
  tab('sum', 'Summary', sum);
  B.TABS.forEach(([id, label]) => tab(id, id === 'layout' ? 'Layout' : label, (el, r, i) => { el.innerHTML = `<p class="note" style="margin-top:10px">Inputs: <a href="#" data-go="in|${LINKS[id]}">${{ loads: 'Loads', dia: 'End diaphragm', soil: 'Soils', reinf: 'Reinforcement', abut: 'Abutments', crit: 'Site & limits' }[LINKS[id]]}</a>${id !== 'dia' && r.P.same ? '. Both abutments are the same' : ''}${id === 'dia' ? '. The strip is the same at both abutments' : ''}.</p>${id === 'dia' ? '' : pick(r)}${B.cards(r, id, i).map(card).join('')}`; }));
})();
