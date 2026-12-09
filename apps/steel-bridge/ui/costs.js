/* apps/steel-bridge/ui/costs.js — the Costs input tab and the Cost estimate output tab (window.SBDCostsUI). Classic script.

   SBEST (2026-12-09, engineer's request: "an output tab for the cost estimate"; "input for the costs on an input tab"; "different costs for
   the different steel materials"). Display and input only: nothing here computes a price.
     inputs(P)   the Costs input tab: Auto design's price list (moved here from the Auto design input tab and from Settings › Auto design;
                 the same fields, P.autodesign.cost: steel, trans, splice, stiff, p_<grade>), and the estimate's own prices
                 (engine/estimate.js KEYS: $/lb per item type, $ each). Every input is a data-ad input, written by ui/autodesign.js wire
                 (the same handler as Auto design's inputs: the same path, Undo step and autosave).
     render(host, ctx)   the Cost estimate output tab: each girder type on each of its lines (report/summary.js units, as the every-girder
                 report), its bill-of-materials items (report/builders.js govRows), one per timer tick with progress, then the every-girder
                 report's Cost estimate section (report/builders.js allCost) shown with the report viewer (shared/report.js mount). The
                 results are kept while the project is unchanged (key: the project's JSON). ctx = { P, goto(t) }. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const AD = () => window.SBDAutoDesign, ES = () => window.SBDEstimate;

  function inputs(P) {
    const a = P.autodesign || {}, C = a.cost || {}, D = AD().DEF, v = (o, k, d) => (o[k] !== undefined ? o[k] : d);
    const num = (id, lbl, cur, unit, ph) => `<div class="fRow"><label for="ct_${id}">${lbl}</label><input type="text" id="ct_${id}" data-ad="cost.${id}" value="${esc(cur)}"${ph != null ? ` placeholder="${esc(ph)}"` : ''}><span class="unit">${unit || ''}</span></div>`;
    const card = (t, b) => `<section class="sec"><div class="secHead">${t}</div><div class="secBody">${b}</div></section>`;
    const bad = ES() ? [...ES().KEYS.lb, ...ES().KEYS.ea].filter(([k]) => ES().priceOf(C, k).bad).map(([, l]) => l) : [];
    return card('Steel and fabrication (Auto design and the estimate)', `
        ${num('steel', 'Steel, c<sub>s</sub>', v(C, 'steel', D.cost.steel), '$/lb')}${num('trans', 'Flange transition', v(C, 'trans', D.cost.trans), '$ each')}
        ${num('splice', 'Field splice', v(C, 'splice', D.cost.splice), '$ each')}${num('stiff', 'Intermediate stiffener', v(C, 'stiff', D.cost.stiff), '$ each')}
        <p class="note">Auto design's price list (its "Lowest cost" objective) and the girder steel of the Cost estimate: C = c<sub>s</sub>W + N(c<sub>tr</sub>n<sub>tr</sub> + c<sub>sp</sub>n<sub>sp</sub> + c<sub>st</sub>n<sub>st</sub>), W the flange and web plates. The lump prices are per girder line.</p>`)
      + card('Price per steel grade ($/lb)', `${AD().GR_KEYS.map(g => num('p_' + g, 'Grade ' + g, v(C, 'p_' + g, ''), '$/lb', 'not entered')).join('')}
        <p class="note">Each plate is priced at its own grade's price where one is entered, else at the Steel price: the girder plates (Materials tab grades), and in the estimate the stiffeners, splice plates and cross-frame or diaphragm members at their own grades (below) unless a price per item type is entered. Auto design's Steel grade design variable tries only the grades with a price (no default prices).</p>`)
      + card('Other steel, by weight (estimate only, $/lb)', `${ES().KEYS.lb.map(([k, l]) => num(k, l, v(C, k, ''), '$/lb', 'grade price')).join('')}
        <p class="note">Blank: the item is priced at its grade's price above, else the Steel price. The grades: stiffeners and connection plates, bearing stiffeners: <a href="#" data-itgo="stf">Stiffeners tab</a>; splice plates: <a href="#" data-itgo="spl">Splices tab</a> (blank: the top flange grade); cross-frame angles, diaphragm shapes: <a href="#" data-itgo="framing">Framing &amp; bracing tab</a>. The weights are those of the Steel bill of materials (report). Auto design does not use these prices.</p>`)
      + card('Counted items (estimate only, $ each)', `${ES().KEYS.ea.map(([k, l]) => num(k, l, v(C, k, ''), '$ each', 'not priced')).join('')}
        <p class="note">Blank: the item is counted and listed as not priced. Shear studs: the stud layout (Fatigue &amp; studs tab), less the studs left out over the top flange splice plates; field splice bolts: the Field splices design, both sides of each splice; a cross-frame or diaphragm: its fabrication and erection, on top of its steel by weight (gussets, connection plates and bolts); bearings: one per girder line at each support (with the sole plate). Auto design does not use these prices.</p>
        ${bad.length ? `<div class="alert">Not a number or negative, not used: ${esc(bad.join(', '))}.</div>` : ''}
        <p class="note">The estimate: <a href="#" data-gotab="cost">Cost estimate tab</a> (output) and the Report's Cost estimate section.</p>`);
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
  window.SBDCostsUI = { inputs, render, reset };
})();
