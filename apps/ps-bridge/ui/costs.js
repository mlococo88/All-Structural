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
    const girders = `<section class="sec" id="card-costs"><div class="secHead">Unit prices (girders)</div><div class="secBody">
      ${CF.map(([k, l, u]) => `<div class="fRow"><label for="cs_cost_${k}">${l}</label><input type="text" inputmode="decimal" id="cs_cost_${k}" data-ad="cost.${k}" value="${esc(c[k] != null ? c[k] : '')}" placeholder="${esc(String(AD().COST[k]))}"><span class="unit">${u}</span></div>`).join('')}
      <p class="note">One price list, saved with the project (blank: the default shown grey; the defaults are typical values approved by the engineer 2026-12-03: enter the project's own where they differ). The same prices are used by Auto design's Least cost objective (Auto design tab and Settings › Auto design) and by the <a href="#" data-gotab="cost">Cost estimate</a> output tab and the Report's Cost estimate section, which price the entered design. Per girder: concrete A L<sub>g</sub>/27 CY at the price of its f′c, strand N L<sub>g</sub> (every strand), each draped strand, two hold-down points when strands are draped, the debond sheathing (both ends), and shipping and erection. The other items are priced below.</p></div></section>`;
    // PSCOST-O (2026-12-10): the other items' unit prices (P.autodesign.cost.deckCY, barCY, rail, dia; not read by Auto design)
    const oc = CE().OCF.map(([k, l, u]) => `<div class="fRow"><label for="cs_cost_${k}">${l}</label><input type="text" inputmode="decimal" id="cs_cost_${k}" data-ad="cost.${k}" value="${esc(c[k] != null ? c[k] : '')}" placeholder="${esc(String(CE().OTHER[k]))}"><span class="unit">${u}</span></div>`).join('');
    return girders + `<section class="sec" id="card-costs-other"><div class="secHead">Unit prices (deck, barriers, railings, diaphragms)</div><div class="secBody">${oc}
      <p class="note">Saved with the project (blank: the default shown grey). <b>The defaults are typical values only, not bid prices: enter the project's own.</b> Used by the <a href="#" data-gotab="cost">Cost estimate</a> tab and the Report only (not by Auto design). Quantities: the deck slab and haunch concrete of each girder line (the deck width and thickness of its DC1 deck weight, the haunch DC1 uses: t<sub>h</sub> + Δ<sub>deck</sub>/3) over the span, ℄ bearing to ℄ bearing; the concrete of the barriers, curbs and sidewalk slabs of the Cross-section tab (a barrier from its geometry, or from its weight at 0.150 kcf) over the bridge length Σ spans; each metal railing (a curb's railing, a sidewalk's railing / fence) over the bridge length; one diaphragm in each bay (N<sub>b</sub> − 1) at each diaphragm location entered in the span. ${esc(CE().NOT)}</p></div></section>`;
  }
  const TOPICS = E => E.types.map(T => ({ key: 't' + T.k, title: `${T.label} (span ${T.s}): the cost of ${T.same ? 'one girder, then its lines' : 'each line'}`, ids: new RegExp(`^ce\\.t${T.k}\\.`) }))
    .concat(E.other && E.other.items.length ? [{ key: 'ot', title: 'Other items: deck and haunch, barriers, railings, diaphragms', ids: /^ce\.ot\./ }] : [])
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
      ['Average cost per foot of girder', `$${fx(E.avg, 2)}/ft ${wk('tot.avg')}`],
      ['Total cost of the other items (deck, barriers, railings, diaphragms)', `$${fx(E.other.total, 0)} ${E.other.items.length ? wk('ot.tot') : ''}`],
      ['Total cost', `<b>$${fx(E.grand, 0)}</b> ${wk('tot.G')}`]])}
      ${E.skipped.length ? `<div class="alert"><b>Not priced (no engine result):</b> ${esc(E.skipped.join(', '))}.</div>` : ''}
      <p class="note">The entered design, every girder type on every line, priced with the unit prices of the <a href="#" data-goin="costs">Costs</a> input tab (Auto design's Least cost model, PSAD-G; the Auto design ranking uses the same formula). ${esc(CE().NOT)} An estimate for comparing designs, not a bid price.</p>`, 'ce-sum');
    const head = '<th class="lft">Girder type</th><th>Span</th><th>Lines</th><th>L<sub>g</sub> (ft)</th><th>Concrete (CY)</th><th>Concrete ($)</th><th>Strand ($)</th><th>Draped ($)</th><th>Hold-downs ($)</th><th>Debond ($)</th><th>Shipping, erection ($)</th><th>Total ($)</th>';
    const row = (T, q, c, nLn) => `<tr><td class="lft">${esc(T.label)}${q ? ` on G${q.g}` : ''}</td><td>${T.s}</td><td>${nLn}</td><td>${q ? fx(q.Lg, 2) : fx(T.lines[0].Lg, 2)}</td><td>${fx(c.cy, 2)}</td><td>${fx(c.conc, 0)}</td><td>${fx(c.strand, 0)}</td><td>${fx(c.drape, 0)}</td><td>${fx(c.hd, 0)}</td><td>${fx(c.deb, 0)}</td><td>${fx(c.girder, 0)}</td><td><b>${fx(c.total, 0)}</b> ${wk(`t${T.k}.tot`)}</td></tr>`;
    const body = E.types.map(T => T.same ? row(T, null, T.c, T.lines.map(z => 'G' + z.g).join(', ')) : T.lines.map(q => row(T, q, q.c, 'G' + q.g)).join('')).join('');
    const t = E.tot, tbl = k.card('Line items by girder type', `<div class="tscroll"><table class="tbl" id="ce-tbl"><thead><tr>${head}</tr></thead><tbody>${body}
      <tr class="tot"><td class="lft"><b>Total</b></td><td></td><td>${t.n}</td><td>${fx(t.L, 2)}</td><td>${fx(t.cy, 2)}</td><td>${fx(t.conc, 0)}</td><td>${fx(t.strand, 0)}</td><td>${fx(t.drape, 0)}</td><td>${fx(t.hd, 0)}</td><td>${fx(t.deb, 0)}</td><td>${fx(t.girder, 0)}</td><td><b>${fx(t.total, 0)}</b></td></tr></tbody></table></div>
      <p class="note">A girder type's row sums its lines (the lines named); a type whose lines cost differently is listed per line. L<sub>g</sub>: one girder. Each total is worked below (§).</p>`, 'ce-items');
    const pr = E.cm, prices = k.card('Unit prices used', k.kv(CF.map(([key, l, u]) => [l, `${fx(pr[key], key === 'concRef' ? 2 : 2)} ${u}${((P.autodesign || {}).cost || {})[key] != null ? '' : ' (default)'}`])
      .concat(CE().OCF.map(([key, l, u]) => [l, `${fx(E.other.pr[key], 2)} ${u}${((P.autodesign || {}).cost || {})[key] != null ? '' : ' (typical default)'}`]))) + '<p class="note">Edit on the <a href="#" data-goin="costs">Costs</a> input tab.</p>', 'ce-prices');
    const O = E.other, own = ((P.autodesign || {}).cost) || {}, okey = { deck: 'deckCY', bar: 'barCY', rail: 'rail', dia: 'dia' }, wid = { deck: 'ot.deck', bar: 'ot.bar', rail: 'ot.rail', dia: 'ot.dia' };
    const oth = k.card('Other items (deck, barriers, railings, diaphragms)', `${O.items.length ? `<div class="tscroll"><table class="tbl" id="ce-other"><thead><tr><th class="lft">Item</th><th>Quantity</th><th>Unit</th><th>Unit price ($)</th><th>Amount ($)</th></tr></thead><tbody>
      ${O.items.map(q => `<tr><td class="lft">${esc(q.item)}</td><td>${fx(q.qty, q.unit === 'each' ? 0 : 2)}</td><td>${q.unit}</td><td>${fx(q.p, 2)}${own[okey[q.k]] != null ? '' : ' (typical default)'}</td><td><b>${fx(q.amt, 0)}</b> ${wk(wid[q.k])}</td></tr>`).join('')}
      <tr class="tot"><td class="lft"><b>Total</b></td><td></td><td></td><td></td><td><b>${fx(O.total, 0)}</b></td></tr></tbody></table></div>` : ''}
      ${O.notes.length ? `<p class="note">${O.notes.map(esc).join(' ')}</p>` : ''}
      <p class="note">Unit prices: the <a href="#" data-goin="costs">Costs</a> input tab (blank: a typical default, not a bid price). Deck and haunch: each girder line's DC1 deck width and thickness and its DC1 haunch (t<sub>h</sub> + Δ<sub>deck</sub>/3) over the span, ℄ bearing to ℄ bearing. Barriers, curbs, sidewalk slabs and railings: the Cross-section tab's deck edges over the bridge length Σ spans (a barrier from its geometry, or from its weight at 0.150 kcf). Diaphragms: one in each bay at each diaphragm location entered in the span. ${esc(CE().NOT)}</p>`, 'ce-other');
    const steps = k.card('Worked: the cost of each girder, the other items and the totals', k.steps(S, TOPICS(E), open), 'ce-steps');
    return sum + tbl + oth + prices + steps;
  }
  const after = (el, open) => K().after(el, open);
  window.PSBCostsUI = { inputs, output, after, CF };
})();
