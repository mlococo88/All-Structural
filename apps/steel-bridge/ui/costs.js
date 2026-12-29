/* apps/steel-bridge/ui/costs.js — the Costs input tab and the Cost estimate output tab (window.SBDCostsUI). Classic script.

   SBEST (2026-12-09, engineer's request: "an output tab for the cost estimate"; "input for the costs on an input tab"; "different costs for
   the different steel materials"). Display and input only: nothing here computes a price.
     inputs(P)   the Costs input tab: the price list (SBPRICE 2026-12-09, P.autodesign.price, engine/autodesign.js DEF.price): base price of
                 Grade 50/50W girder plate, grade multipliers, component multipliers, lump prices, items priced each. Every input is a data-ad
                 input, written by ui/autodesign.js wire (the same handler as Auto design's inputs: the same path, Undo step and autosave).
                 The earlier price list (P.autodesign.cost: steel, trans, splice, stiff, p_<grade>, t_*, e_frame), no longer read, is listed
                 with a button that clears it (wire).
     render(host, ctx)   the Cost estimate output tab: each girder type on each of its lines (report/summary.js units, as the every-girder
                 report), its bill-of-materials items (report/builders.js govRows), one per timer tick with progress, then the every-girder
                 report's Cost estimate section (report/builders.js allCost) shown with the report viewer (shared/report.js mount). The
                 results are kept while the project is unchanged (key: the project's JSON). ctx = { P, goto(t) }. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const AD = () => window.SBDAutoDesign, ES = () => window.SBDEstimate;

  function inputs(P) {
    const a = P.autodesign || {}, C = a.price || {}, D = AD().DEF.price, R = AD().settings(P).price, v = k => (C[k] !== undefined ? C[k] : D[k]);
    const num = (id, lbl, unit, ph, note) => `<div class="fRow"><label for="ct_${id}">${lbl}</label><input type="text" inputmode="decimal" id="ct_${id}" data-ad="price.${id}" value="${esc(v(id))}"${ph != null ? ` placeholder="${esc(ph)}"` : ''}><span class="unit">${unit || ''}${note ? ` <span class="note">${note}</span>` : ''}</span></div>`;
    const card = (t, b) => `<section class="sec"><div class="secHead">${t}</div><div class="secBody">${b}</div></section>`;
    const m2 = x => (isFinite(x) ? (+x).toFixed(2) : '—');
    const old = Object.entries(a.cost || {}).filter(([, x]) => x !== '' && x != null);
    const bad = (R.bad || []).map(k => ES().LBL[k] || k);
    return card('Steel price (Auto design and the estimate)', `
        ${num('base', 'Base price, Grade 50/50W girder plate, c<sub>b</sub>', '$/lb')}
        ${num('m_stf', 'Stiffeners, connection plates, bearing stiffeners, m<sub>stf</sub>', '× c<sub>b</sub>', null, `= ${m2(R.base * R.m_stf)} $/lb at grade multiplier 1`)}
        ${num('m_xf', 'Cross-frames and diaphragms, m<sub>xf</sub>', '× c<sub>b</sub>', null, `= ${m2(R.base * R.m_xf)} $/lb at grade multiplier 1`)}
        <p class="note">A steel item costs c<sub>b</sub> × its component multiplier (1 for the girder flanges and web) × the multiplier of its grade (below), by weight. The girder plates and the intermediate transverse stiffeners are priced in Auto design's girder cost (its "Lowest cost" objective and its candidates); the connection plates, bearing stiffeners and cross-frames or diaphragms in the estimate only, at the same prices. The field splice plates are not priced by weight: the field splice price covers them. The default multipliers (engineer's price list, 2026-12-09): the base for Grade 50/50W plate furnished, fabricated and erected; stiffeners and connection plates 2.5 (about 2 to 2.5 times girder plate installed, FHWA Steel Bridge Design Handbook); cross-frames and diaphragms 2.0 (2 to 3 times girder steel per lb, NSBA Lean-on Bracing Reference Guide); HPS70W 1.10; 36, 50, 50W and HPS50W 1.00; Grade 70 (non-weathering, G70 2026-12-16) 1.10, taken as HPS70W's. Only the base needs updating when steel prices move.</p>`)
      + card('Grade multipliers', `${AD().GR_KEYS.map(g => num('m_' + g, 'Grade ' + g + ', m<sub>' + g + '</sub>', '× c<sub>b</sub>', null, `= ${m2(R.base * R['m_' + g])} $/lb of girder plate`)).join('')}
        <p class="note">Each item at its own grade: the girder plates (<a href="#" data-itgo="mat">Materials tab</a>), the stiffeners, connection plates and bearing stiffeners (<a href="#" data-itgo="stf">Stiffeners tab</a>), cross-frame angles and diaphragm shapes (<a href="#" data-itgo="framing">Framing &amp; bracing tab</a>). Auto design's Steel grade design variable, when Auto, tries every grade pair.</p>`)
      + card('Lump prices (per girder line)', `${num('trans', 'Flange transition, c<sub>tr</sub>', '$ each')}${num('splice', 'Field splice location, c<sub>sp</sub>', '$ each')}
        <p class="note">Per girder line: a field splice location costs c<sub>sp</sub> on each girder (covers the splice plates); a flange transition (a change of thickness or width away from a field splice) c<sub>tr</sub>. Used by Auto design and the estimate.</p>`)
      + card('Items priced each (estimate only)', `${ES().KEYS.ea.map(([k, l]) => num(k, l, '$ each', 'not priced')).join('')}
        <p class="note">× the count: shear studs, the stud layout (<a href="#" data-itgo="fs">Fatigue &amp; studs tab</a>), less the studs left out over the top flange splice plates; field splice bolts, the Field splices design, both sides of each splice; bearing assemblies (the pad or bearing and its sole plate, priced whole), one per girder line at each support. The bearing stiffeners are not priced here: they are steel, priced by weight at c<sub>b</sub> × m<sub>stf</sub> × the grade multiplier (above). Blank: counted and listed as not priced. Auto design does not use these prices.</p>
        ${bad.length ? `<div class="alert">Not a number or negative, the default used: ${esc(bad.join(', '))}.</div>` : ''}
        <p class="note">The estimate, with the total weight, total cost and average unit cost: <a href="#" data-gotab="cost">Cost estimate tab</a> (output) and the Report's Cost estimate section.</p>`)
      + (old.length ? card('Old prices (no longer used)', `<p class="note">This project was saved with the earlier price list (a Steel price, prices per grade, per item type and per stiffener or frame). Since the base price and multipliers above, these are not used by Auto design or the estimate: ${esc(old.map(([k, x]) => `${k} = ${x}`).join(', '))}.</p>
        <button type="button" id="ct_clearOld">Clear the old prices</button>`) : '');
  }
  /* wire(host, ctx): the "Clear the old prices" button (P.autodesign.cost deleted; one Undo step). ctx = { P, changed } */
  function wire(host, ctx) {
    const b = host && host.querySelector('#ct_clearOld'); if (!b) return;
    b.addEventListener('click', () => { const a = ctx.P.autodesign || {}; delete a.cost; if (ctx.changed) ctx.changed(true); });
  }

  /* the output tab */
  const S = { key: null, list: null, run: 0, busy: false, prog: '', err: '' };
  const keyOf = P => JSON.stringify(P);
  function render(host, ctx) {
    const P = ctx.P, k = keyOf(P);
    if (S.key === k && S.list && !S.busy) return show(host, ctx);
    if (S.busy && S.key === k) { host.innerHTML = `<p class="note">${esc(S.prog)}</p>`; return; }
    const US = window.SBDSummary && window.SBDSummary.units ? window.SBDSummary.units(P) : [], run = ++S.run, list = [];
    S.key = k; S.list = null; S.busy = true; S.err = ''; S.prog = `Computing the bill of materials: girder 1 of ${US.length}…`; host.innerHTML = `<p class="note">${esc(S.prog)}</p>`;
    const step = i => {
      if (run !== S.run) return;
      if (i >= US.length) { S.list = list; S.busy = false; if (host.isConnected) show(host, ctx); return; }
      const { gi, j, P: V } = US[i], g = V.girders[gi], many = US.filter(q => q.gi === gi).length > 1, lab = `Type: ${g.label || g.id || gi + 1}` + (many ? ` on G${j + 1}` : '');
      try { const B = window.SBDReportData.compute(V, gi, { src: 'analysis', want: { shear: true, spl: true, frm: true, fat: true } }), r = window.SBDReportBuild.costRow(B);
        list.push({ gi, j, label: lab, bom: r.bom, nst: r.nst, studs: r.studs, err: r.err }); }
      catch (e) { list.push({ gi, j, label: lab, err: { all: 'Calculation error: ' + (e && e.message) } }); }
      S.prog = `Computing the bill of materials: girder ${Math.min(i + 2, US.length)} of ${US.length}…`; if (host.isConnected && run === S.run) host.innerHTML = `<p class="note">${esc(S.prog)}</p>`;
      setTimeout(() => step(i + 1), 20);
    };
    setTimeout(() => step(0), 20);
  }
  function show(host, ctx) {
    const P = ctx.P, RB = window.SBDReportBuild, list = S.list || [];
    let sec = null; try { sec = RB.allCost(P, list); } catch (e) { S.err = 'Cost estimate error: ' + (e && e.message); }
    const errs = list.filter(G => !G.bom).map(G => `${G.label}: ${Object.values(G.err || {}).join('; ') || 'no bill of materials'}`);
    if (!sec) { host.innerHTML = `<section class="sec"><div class="secHead">Cost estimate</div><div class="secBody"><div class="alert">${esc(S.err || 'The estimate needs every girder\'s bill of materials: ' + errs.join(' | '))}</div></div></section>`; return; }
    const p = P.project || {};
    const M = { title: 'Steel Bridge Design', subtitle: 'Cost estimate', sections: [{ id: sec.id, title: sec.title, subs: sec.subs }], info: [['Project', p.name], ['Project No', p.number]],
      head: { left: `${p.name || 'Steel Bridge Design'}\nCost estimate`, right: '', foot: 'Steel Bridge Design' } };
    const box = document.createElement('div'); host.innerHTML = `<p class="note">Every girder type on each of its lines, priced at the <a href="#" data-goto="cost">Costs tab</a> prices; the same section is in the Report (scope "Every girder", and each girder's own report for its girder). A preliminary estimate, not a bid price.${errs.length ? ` <b>Not included:</b> ${esc(errs.join(' | '))}.` : ''}</p>`; host.appendChild(box);
    window.SharedReport.mount(box, M, { print: false, onGoto: t => { if (ctx.goto) ctx.goto(t); } });
  }
  function reset() { S.key = null; S.list = null; S.run++; S.busy = false; }
  window.SBDCostsUI = { inputs, wire, render, reset };
})();
