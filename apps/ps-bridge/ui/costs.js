/* apps/ps-bridge/ui/costs.js — the Costs input tab and the Cost estimate output tab (window.PSBCostsUI). Classic script; display only.
   SBEST / SBCOST (2026-12-10; the Steel Bridge app's pair of tabs, pending/ps-bridge.md): one price list, Auto design's PSAD-G cost model
   (P.autodesign.cost, saved in the project; blank: the default approved by the engineer 2026-12-03), edited here, in the Auto design tab
   (objective Least cost) and in Settings › Auto design: the same key, no new storage (the fields carry data-ad="cost.<key>": the page's
   Auto design handler, ui/autodesign.js onChange, saves them). The Cost estimate tab prices the entered design (engine/costest.js on every
   girder type × line computed) with each value worked; the Auto design ranking is not changed (it calls the same costOf).
     inputs(P)                the Costs input tab's HTML
     output(P, A, open)       the Cost estimate output tab's HTML (A = every girder type × line, or null while running)
     after(el, open)          wires the worked steps' topics */
(function () {
  'use strict';
  const K = () => window.PSBOutKit, AD = () => window.PSBAutoDesign, CE = () => window.PSBCostEst;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CF = [['conc', 'Concrete, $/CY at the reference f′c', '$/CY'], ['concRef', 'Reference f′c', 'ksi'], ['concKsi', 'Concrete, extra $/CY per ksi above the reference', '$/CY/ksi'],
    ['strand', 'Strand, $/ft (every strand)', '$/ft'], ['drape', 'Each draped strand, extra', '$'], ['hd', 'Each hold-down point (two per girder with draped strands)', '$'],
    ['deb', 'Debond sheathing, $/ft', '$/ft'], ['girder', 'Per girder: shipping and erection', '$']];
  function inputs(P) {
    const c = ((P.autodesign || {}).cost) || {};
    return `<section class="sec" id="card-costs"><div class="secHead">Unit prices (girders)</div><div class="secBody">
      ${CF.map(([k, l, u]) => `<div class="fRow"><label for="cs_cost_${k}">${l}</label><input type="text" id="cs_cost_${k}" data-ad="cost.${k}" value="${esc(c[k] != null ? c[k] : '')}" placeholder="${esc(String(AD().COST[k]))}"><span class="unit">${u}</span></div>`).join('')}
      <p class="note">One price list, saved with the project (blank: the default shown grey; the defaults are typical values approved by the engineer 2026-12-03: enter the project's own where they differ). The same prices are used by Auto design's Least cost objective (Auto design tab and Settings › Auto design) and by the <a href="#" data-gotab="cost">Cost estimate</a> output tab and the Report's Cost estimate section, which price the entered design. Per girder: concrete A L<sub>g</sub>/27 CY at the price of its f′c, strand N L<sub>g</sub> (every strand), each draped strand, two hold-down points when strands are draped, the debond sheathing (both ends), and shipping and erection. ${esc(CE().NOT)}</p></div></section>`;
  }
  const TOPICS = E => E.types.map(T => ({ key: 't' + T.k, title: `${T.label} (span ${T.s}): the cost of ${T.same ? 'one girder, then its lines' : 'each line'}`, ids: new RegExp(`^ce\\.t${T.k}\\.`) }))
    .concat([{ key: 'tot', title: 'Totals: total cost, concrete, length, average cost per foot', ids: /^ce\.tot\./ }]);
  function output(P, A, open) {
    const k = K(), fx = k.fx;
    if (!A) return k.card('Cost estimate', '<p class="note">Computing every girder type × line… (the Summary tab shows the run; the estimate needs every result).</p>', 'ce-wait');
    const E = CE().estimate(P, A); if (!E || !E.lines.length) return k.card('Cost estimate', '<p class="note">No girder type × line result to price.</p>', 'ce-none');
    const S = CE().steps(E), wk = id => k.wk('ce.' + id);
    const sum = k.card('Cost estimate: summary', `${k.kv([
      ['Total cost of the girders', `<b>$${fx(E.tot.total, 0)}</b> ${wk('tot.C')}`],
      ['Total girder concrete', `${fx(E.tot.cy, 2)} CY ${wk('tot.V')}`],
      ['Total girder length', `${fx(E.tot.L, 2)} ft (${E.tot.n} girder${E.tot.n === 1 ? '' : 's'}) ${wk('tot.L')}`],
      ['Average cost per foot of girder', `$${fx(E.avg, 2)}/ft ${wk('tot.avg')}`]])}
      ${E.skipped.length ? `<div class="alert"><b>Not priced (no engine result):</b> ${esc(E.skipped.join(', '))}.</div>` : ''}
      <p class="note">The entered design, every girder type on every line, priced with the unit prices of the <a href="#" data-goin="costs">Costs</a> input tab (Auto design's Least cost model, PSAD-G; the Auto design ranking uses the same formula). ${esc(CE().NOT)} An estimate for comparing designs, not a bid price.</p>`, 'ce-sum');
    const head = '<th class="lft">Girder type</th><th>Span</th><th>Lines</th><th>L<sub>g</sub> (ft)</th><th>Concrete (CY)</th><th>Concrete ($)</th><th>Strand ($)</th><th>Draped ($)</th><th>Hold-downs ($)</th><th>Debond ($)</th><th>Shipping, erection ($)</th><th>Total ($)</th>';
    const row = (T, q, c, nLn) => `<tr><td class="lft">${esc(T.label)}${q ? ` on G${q.g}` : ''}</td><td>${T.s}</td><td>${nLn}</td><td>${q ? fx(q.Lg, 2) : fx(T.lines[0].Lg, 2)}</td><td>${fx(c.cy, 2)}</td><td>${fx(c.conc, 0)}</td><td>${fx(c.strand, 0)}</td><td>${fx(c.drape, 0)}</td><td>${fx(c.hd, 0)}</td><td>${fx(c.deb, 0)}</td><td>${fx(c.girder, 0)}</td><td><b>${fx(c.total, 0)}</b> ${wk(`t${T.k}.tot`)}</td></tr>`;
    const body = E.types.map(T => T.same ? row(T, null, T.c, T.lines.map(z => 'G' + z.g).join(', ')) : T.lines.map(q => row(T, q, q.c, 'G' + q.g)).join('')).join('');
    const t = E.tot, tbl = k.card('Line items by girder type', `<div class="tscroll"><table class="tbl" id="ce-tbl"><thead><tr>${head}</tr></thead><tbody>${body}
      <tr class="tot"><td class="lft"><b>Total</b></td><td></td><td>${t.n}</td><td>${fx(t.L, 2)}</td><td>${fx(t.cy, 2)}</td><td>${fx(t.conc, 0)}</td><td>${fx(t.strand, 0)}</td><td>${fx(t.drape, 0)}</td><td>${fx(t.hd, 0)}</td><td>${fx(t.deb, 0)}</td><td>${fx(t.girder, 0)}</td><td><b>${fx(t.total, 0)}</b></td></tr></tbody></table></div>
      <p class="note">A girder type's row sums its lines (the lines named); a type whose lines cost differently is listed per line. L<sub>g</sub>: one girder. Each total is worked below (§).</p>`, 'ce-items');
    const pr = E.cm, prices = k.card('Unit prices used', k.kv(CF.map(([key, l, u]) => [l, `${fx(pr[key], key === 'concRef' ? 2 : 2)} ${u}${((P.autodesign || {}).cost || {})[key] != null ? '' : ' (default)'}`])) + '<p class="note">Edit on the <a href="#" data-goin="costs">Costs</a> input tab.</p>', 'ce-prices');
    const steps = k.card('Worked: the cost of each girder and the totals', k.steps(S, TOPICS(E), open), 'ce-steps');
    return sum + tbl + prices + steps;
  }
  const after = (el, open) => K().after(el, open);
  window.PSBCostsUI = { inputs, output, after, CF };
})();
