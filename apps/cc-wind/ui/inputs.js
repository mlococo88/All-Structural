/* apps/cc-wind/ui/inputs.js — the input tabs of the Components and Cladding Wind app other than Project, as apps/concrete-column/ui/inputs.js. Browser only. Created 2027-01-02.
   Each tab is a template of fields bound to the project by path (data-path); the template is rebuilt only when its shape changes (a choice, a component
   added), otherwise the values are filled in place, so a click or a Tab after an edit is never lost. A value that cannot be used is marked with
   the reason under its field, and the last good value stays in the project. */
(function () {
  'use strict';
  const A = window.CWApp, M = A.M, esc = A.esc, id = p => 'i_' + p.replace(/\./g, '_');
  const attrs = o => `${o.min != null ? ` data-min="${o.min}"` : ''}${o.max != null ? ` data-max="${o.max}"` : ''}${o.pos ? ' data-pos="1"' : ''}`;
  const num = (p, label, unit, o) => { o = o || {}; return `<div class="fRow"><label for="${id(p)}">${label}</label><input type="number" step="any" id="${id(p)}" data-path="${p}"${attrs(o)}>${unit ? `<span class="unit">${unit}</span>` : ''}${o.hint ? `<span class="lim">${o.hint}</span>` : ''}</div>`; };
  const opts = os => os.map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join(''), sel = (p, label, os) => `<div class="fRow"><label for="${id(p)}">${label}</label><select id="${id(p)}" data-path="${p}">${opts(os)}</select></div>`, txt = (p, label) => `<div class="fRow"><label for="${id(p)}">${label}</label><input type="text" id="${id(p)}" data-path="${p}"></div>`;
  const chk = (p, label) => `<div class="fRow chk"><label><input type="checkbox" data-path="${p}"> ${label}</label></div>`;
  const out = (k, label, unit, go) => `<div class="fRow"><label>${label}</label><span class="val" data-out="${k}"></span>${unit ? `<span class="unit">${unit}</span>` : ''}${go ? ` <a href="#" class="wk" data-go="${go}">worked</a>` : ''}</div>`;
  const sec = (h, b, x) => `<div class="sec"><div class="secHead"><span>${h}</span>${x || ''}</div><div class="secBody">${b}</div></div>`, note = t => `<p class="note">${t}</p>`;
  const f = (v, d) => (v == null || !isFinite(v) ? '—' : (+v).toFixed(d == null ? 1 : d));

  const OUT = { Kz: r => f(r.W.kz(r.P.bldg.h).v, 3), Kzt: r => f(r.W.kzt(r.P.bldg.h).v, 2), Ke: r => f(r.W.Ke, 3), qh: r => f(r.W.qh), a: r => f(r.D.a), gi: r => r.gi.value, A: (r, i) => (r.C[i].err ? '—' : f(r.C[i].A)), p: (r, i) => { const q = r.C[i]; return q.err ? 'not worked' : q.kind === 'fin' ? `±${f(q.pos.pos)}` : `+${f(q.pos.pos)} and −${f(-q.neg.neg)}`; } };
  const ZONE = { fin: [['all', 'All zones, the largest governs'], ['in', 'Away from the corners, zone 4'], ['corner', 'Near a corner, zone 5']], roof: [['all', 'All zones, the largest governs'], ['in', 'Field of the roof, zones 1 and 1′'], ['edge', 'Edge, zone 2'], ['corner', 'Corner, zone 3']], par: [['all', 'All zones, the largest governs'], ['in', 'Away from the corners, zones 4 and 2'], ['corner', 'At a corner, zones 5 and 3']] }; ZONE.wall = ZONE.fin;
  const box = (P, c, i) => {
    const b = `comps.${i}.`, fin = c.kind === 'fin', ent = c.kind === 'ent', own = ent || (fin && c.fm === 'ent'), k = (fin ? 'f' : 'c') + (i + 1), hi = P.bldg.h > 60;
    return sec(`Component ${i + 1}`, txt(b + 'name', 'Name') + sel(b + 'kind', 'Kind', M.KINDS)
      + (fin ? sel(b + 'at', 'Direction', [['v', 'Upright'], ['h', 'Level']]) + num(b + 'ang', 'Angle between the fin and the wall', '°', { pos: 1, max: 90, hint: '90: square to the wall' }) + num(b + 'b', 'Projection, along the fin', 'ft', { pos: 1, max: 50 }) + num(b + 'len', 'Length of one fin', 'ft', { pos: 1, max: 1000 }) + sel(b + 'fm', 'Pressure coefficient', [['wall', 'Wall coefficients on both faces'], ['ent', 'Net coefficient entered']]) + (c.fm === 'ent' ? num(b + 'cf', 'Net coefficient (GC<sub>pn</sub>), on q<sub>h</sub>', '', { pos: 1, max: 20 }) + txt(b + 'src', 'Source of the coefficient') : '') : '')
      + (ent ? num(b + 'cp', 'Coefficient toward the surface', '', { min: 0, max: 20 }) + num(b + 'cn', 'Coefficient away from it', '', { min: -20, max: 0, hint: 'negative' }) + chk(b + 'gi', 'Add the internal pressure') + sel(b + 'q', 'Velocity pressure', [['h', 'At the mean roof height'], ['z', 'At the height of the component']]) + txt(b + 'src', 'Source of the coefficients') + note('For canopies, roof overhangs, steeper roofs and anything else with its own figure in Chapter 30. Where the wind acts on both faces, enter the net coefficient and do not add the internal pressure.') : '')
      + (c.kind === 'roof' ? '' : c.kind === 'par' ? '' : num(b + 'z', 'Height of its top above the ground', 'ft', { pos: 1, max: 3000, hint: fin ? '' : ent ? (c.q === 'z' ? '' : 'for the 3D view only') : hi ? '' : 'for the 3D view only, when h is 60 ft or less' }))
      + (own ? '' : sel(b + 'zone', 'Where it is', ZONE[c.kind]) + sel(b + 'am', 'Effective wind area', [['span', fin ? 'Span times projection' : 'Span times width'], ['min', '10 ft² or less: the largest pressure'], ['ent', 'Entered']]) + (c.am === 'span' ? num(b + 'L', fin ? 'Span between brackets' : 'Span', 'ft', { pos: 1, max: 500 }) + (fin ? '' : num(b + 'w', 'Width, or spacing', 'ft', { pos: 1, max: 500 })) : c.am === 'ent' ? num(b + 'A', 'Area', 'ft²', { pos: 1, max: 1e5 }) : '') + (c.am === 'span' ? out('A:' + i, 'Effective wind area', 'ft²', `out|${fin ? 'fin' : 'cc'}|${k}.A`) : ''))
      + (fin ? num(b + 's', 'Spacing of the fins', 'ft', { pos: 1, max: 500, hint: 'for the 3D view only' }) : '') + out('p:' + i, fin ? 'Net pressure, either way' : 'Pressures', 'psf', `out|${fin ? 'fin' : 'cc'}`), `<span class="rowBtns" style="margin:0"><button type="button" data-dup="${i}">Copy</button> <button type="button" data-del="${i}">Remove</button></span>`);
  };
  const TABS = [
    { id: 'site', label: 'Site', html: P => sec('Standard', sel('ed', 'Edition', [['7-16', 'ASCE 7-16'], ['7-22', 'ASCE 7-22']]) + note('Use the edition of the building code that applies. The wind speed maps of the two are not the same.'))
      + sec('Wind', num('site.V', 'Basic wind speed V', 'mph', { min: 60, max: 300 }) + sel('site.rc', 'Risk Category', [['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV']]) + note('Enter the strength-level speed of the map for this Risk Category. The category does not change the speed by itself.') + sel('site.exp', 'Exposure', [['B', 'B: suburban, wooded'], ['C', 'C: open terrain'], ['D', 'D: flat, open water']]) + num('site.elev', 'Ground above sea level', 'ft', { min: -300, max: 15000 }) + out('Ke', 'Ground elevation factor K<sub>e</sub>', '', 'out|q|q.Ke'))
      + sec('Hill, ridge or escarpment', sel('site.topo', 'Shape', [['none', 'None'], ['ridge', 'Ridge, two-dimensional'], ['escarp', 'Escarpment, two-dimensional'], ['hill', 'Hill, three-dimensional']]) + (P.site.topo === 'none' ? '' : num('site.H', 'Height H', 'ft', { pos: 1, max: 20000 }) + num('site.Lh', 'Length L<sub>h</sub>, from the crest to half the height', 'ft', { pos: 1, max: 50000 }) + num('site.x', 'Distance from the crest', 'ft', { min: 0, max: 1e5 }) + sel('site.side', 'The building is', [['up', 'Upwind of the crest'], ['down', 'Downwind of the crest']])) + out('Kzt', 'Topographic factor K<sub>zt</sub>', '', 'out|q|q.h.Kzt')) },
    { id: 'bldg', label: 'Building', html: P => sec('Size', num('bldg.B', 'Plan side B', 'ft', { pos: 1, max: 5000 }) + num('bldg.L', 'Plan side L', 'ft', { pos: 1, max: 5000 }) + num('bldg.h', 'Mean roof height h', 'ft', { pos: 1, max: 2000, hint: 'the eave height for a slope of 10° or less' }) + num('bldg.theta', 'Roof slope', '°', { min: 0, max: 80 }) + num('bldg.hp', 'Top of the parapet above the ground', 'ft', { min: 0, max: 2000, hint: '0: no parapet' }))
      + sec('Openings', sel('bldg.encl', 'Enclosure', [['enc', 'Enclosed'], ['popen', 'Partially open'], ['part', 'Partially enclosed'], ['open', 'Open']]) + out('gi', 'Internal pressure coefficient', '', 'out|q|q.gi'))
      + sec('Results', out('Kz', 'Exposure coefficient K<sub>h</sub>', '', 'out|q|q.h.K') + out('qh', 'Velocity pressure q<sub>h</sub>', 'psf', 'out|q|q.h.q') + out('a', 'Width of wall zone 5', 'ft', 'out|q|z.a')) },
    { id: 'comp', label: 'Components', html: P => P.comps.map((c, i) => box(P, c, i)).join('') + `<div class="rowBtns" style="margin:8px 0"><button type="button" data-add="fin">Add a fin or sunshade</button> <button type="button" data-add="wall">Add another component</button></div>` },
    { id: 'crit', label: 'Factors', html: () => sec('Factors', num('crit.Kd', 'Directionality factor K<sub>d</sub>', '', { pos: 1, max: 1, hint: '0.85 for components and cladding' }) + num('crit.pmin', 'Least design pressure', 'psf', { min: 0, max: 100, hint: '16, Section 30.2.2' }) + chk('crit.red', 'Wall coefficients less 10 % for a roof slope of 10° or less (h up to 60 ft)') + num('crit.asd', 'Factor on W in allowable stress design', '', { pos: 1, max: 1, hint: '0.6, Section 2.4.1' })) }
  ];

  function mark(i, why) {
    const row = i.closest('.fRow') || i.parentElement, eid = 'e_' + i.dataset.path.replace(/\./g, '_'), old = document.getElementById(eid); if (old) old.remove();
    if (!why) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); return; } i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', eid); const n = document.createElement('span'); n.className = 'fErr'; n.id = eid; n.innerHTML = `<span role="img" aria-label="Error">&#9888;</span> ${esc(why)}`; row.appendChild(n);
  }
  function fill(t) {
    const P = A.P, h = t.html(P); if (h !== t.shape) { const a = document.activeElement, fp = a && t.el.contains(a) ? a.dataset.path : null; t.el.innerHTML = t.shape = h; if (fp) { const n = t.el.querySelector(`[data-path="${fp}"]`); if (n) n.focus(); } }
    t.el.querySelectorAll('[data-path]').forEach(i => { const v = M.get(P, i.dataset.path); if (i.getAttribute('aria-invalid')) mark(i, ''); if (i.type === 'checkbox') i.checked = !!v; else { const s = v == null ? '' : String(v); if (i.value !== s) i.value = s; if (i.tagName === 'SELECT' && i.selectedIndex < 0) i.selectedIndex = 0; } });
    const r = A.res, ok = r && !r.issues.length; t.el.querySelectorAll('[data-out]').forEach(o => { let v = '—'; const k = o.dataset.out.split(':'); try { v = ok ? OUT[k[0]](r, k[1]) : '—'; } catch (e) { /* not worked */ } o.textContent = v; });
  }
  const all = () => TABS.forEach(fill);
  function change(e) {
    const i = e.target, p = i.dataset.path; if (!p) return; let v;
    if (i.type === 'checkbox') v = i.checked; else if (i.type === 'number') {
      const s = i.value.trim(), d = i.dataset; v = s === '' ? null : +s; const why = v == null ? (i.validity && i.validity.badInput ? 'Enter a number.' : 'Enter a value.') : !isFinite(v) ? 'Enter a number.' : d.pos && !(v > 0) ? 'Enter a value above zero.' : d.min != null && v < +d.min ? `Enter ${d.min} or more.` : d.max != null && v > +d.max ? `Enter ${d.max} or less.` : '';
      const now = M.get(A.P, p); mark(i, why ? `${why} ${now == null ? 'No value' : now} is still used.` : ''); if (why) return; } else v = i.value;
    A.update(P => { M.set(P, p, v); if (/\.kind$/.test(p)) M.set(P, p.replace(/kind$/, 'zone'), 'all'); }, 'input');
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.del) A.update(P => { P.comps.splice(+d.del, 1); }, 'input'); else if (d.dup) A.update(P => { const c = M.copy(P.comps[+d.dup]); c.name = `${c.name || 'Component'}, copy`; P.comps.splice(+d.dup + 1, 0, c); }, 'input');
    else if (d.add) { A.update(P => { P.comps.push(M.comp({ name: `${d.add === 'fin' ? 'Fin' : 'Component'} ${P.comps.length + 1}`, kind: d.add, z: P.bldg.h })); }, 'input'); const n = A.P.comps.length - 1, i = document.getElementById(id(`comps.${n}.name`)); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); i.select(); } }
  }
  TABS.forEach(t => A.inTab({ id: t.id, label: t.label, build: p => { t.el = p; t.shape = null; p.addEventListener('change', change); p.addEventListener('click', click); } }));
  A.on('project', all); A.on('change', all);
})();
