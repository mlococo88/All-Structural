/* apps/ps-bridge/engine/costest.js — the cost estimate of the entered design (window.PSBCostEst). Classic script, no DOM.
   SBEST / SBCOST (2026-12-10; the Steel Bridge app's Costs and Cost estimate tabs, pending/ps-bridge.md): prices the girders of the entered
   design with Auto design's own price list and formula (engine/autodesign.js PSAD-G: COST, costModel(P.autodesign) and costOf, every
   default approved by the engineer 2026-12-03). No new price, input or storage: the list is P.autodesign.cost (blank: the default); this file
   calls costOf itself, so the estimate and the Auto design ranking use one formula (the ranking is not changed). Per girder (one girder line
   of one span, its girder type's engine inputs):
     L_g      = L + 2 e_end / 12                                       (ft; e_end the girder end past the bearing, in)
     V        = A L_g / 27                                             (CY; A the girder area, ft²)
     p_c      = conc + concKsi × max(0, f′c − concRef)                 ($/CY)
     C_conc   = V p_c;   C_strand = N L_g × strand (N every strand: straight, top and draped);   C_drape = n_h × drape;
     C_hd     = 2 hd when n_h > 0 (two hold-down points);   C_deb = Σ (n_d × l_d × 2 ends) × deb;   C_girder = girder (shipping, erection)
     C        = C_conc + C_strand + C_drape + C_hd + C_deb + C_girder
   Totals: C_tot = Σ C, V_tot = Σ V, L_tot = Σ L_g, the average unit cost C_tot / L_tot ($ per ft of girder).
   PSCOST-O (2026-12-10, engineer: "let's also include those … a separate input for the unit cost"; deck "$/CY of concrete"; diaphragms
   "$ each"; "Barriers are concrete unit cost, metal railing would be linear ft cost. Exclude bearings"; "Typical defaults"): the other
   items, each at its own unit price (P.autodesign.cost.deckCY, .barCY, .rail, .dia; blank: the typical default OTHER). Not read by Auto
   design (its costModel reads only the COST keys). Per girder line (its engine result R):
     V_deck = b_trib t_s,DL / 144 × L / 27     (CY; the engine's deck DC1 width R.cp.wdkW, in, and thickness R.cp.tsLoad, in; L the span)
     V_h    = b_tf t̄_h / 144 × L / 27          (CY; t̄_h the haunch DC1 uses: R.hdc.tavg (t_h + Δ_deck/3), else t_h; none when w_h = 0)
     C_deck = (Σ V_deck + Σ V_h) p_deck
   Diaphragms, per span: n = n_loc (N_b − 1), n_loc the distinct locations a of the diaphragm rows (P > 0, 0 ≤ a ≤ L) of the span's lines
     (one diaphragm in every bay at each location); C_dia = Σ n × p_dia.
   Barriers, curbs and sidewalks (the Cross-section tab's deck edges, P.xs.dl distributed; L_br = Σ span lengths): concrete per foot A
     (in²): a barrier from its geometry (shared/barrier.js compute) or its weight A = 144 w / γ (γ = 0.150 kcf, SharedBarrier.GAMMA); a
     curb c_w c_h; a sidewalk slab 12 w_sw t_sw; V = A / 144 × L_br / 27, C = V p_bar. Metal railing (a curb's railing, a sidewalk's
     railing / fence): L_br ft at p_rail.
   Not priced (stated in the tool): bearings (engineer: excluded), the closure-joint concrete of deck beams, the deck past the end
   bearings, the girder's mild reinforcement, the substructure.
   estimate(P, A) -> null (no results) | { cm (the price list used), lines: [{ k, g, s, label, c (costOf parts), Lg, V, pcy, N, nh, debL, fc, eOh, A }],
     types: [{ k, label, s, n, lines, same (every line the same cost), c (Σ) }], tot: { total, conc, strand, drape, hd, deb, girder, n, cy, L },
     avg ($/ft), skipped: [labels with no result], other (others(P, A)), grand (C_tot + C_other) }.
   others(P, A) -> { pr, items: [{ k ('deck'|'dia'|'bar'|'rail'), item, qty, unit, p, amt, … }], total, notes, Lbr, Ls }; otherPrices(P); OTHER; OCF.  steps(E) -> the worked steps (SharedSteps.work): each girder type (one girder, × its
     lines when they cost the same, else each line) and the totals. */
(function () {
  'use strict';
  const AD = () => window.PSBAutoDesign, n = (x, d) => (typeof x === 'number' && isFinite(x) ? x.toFixed(d) : '—');
  const ZERO = () => ({ total: 0, conc: 0, strand: 0, drape: 0, hd: 0, deb: 0, girder: 0, n: 0, cy: 0 });
  /* one girder line: Auto design's costOf on a design object of that line (its engine result and inputs) */
  function line(cell, cm) {
    const R = cell.R, inp = cell.inp, ss = R.ss, rows = (ss.rows || []).map(r => ({ n: +r.n || 0, nd: +r.nd || 0, dbnd: +r.dbnd || 0 }));
    const b = { N: +ss.Ntot, nh: +ss.nh || 0, rows, fc: +inp.mat.fc, eff: { opt: { endOh: +(inp.opt && inp.opt.endOh) || 0 } }, ev: { lines: [{ R }] } };
    const c = AD().costOf(b, cm), eOh = b.eff.opt.endOh, Lg = +R.L + 2 * eOh / 12;
    return { c, Lg, V: c.cy, pcy: cm.conc + cm.concKsi * Math.max(0, b.fc - cm.concRef), N: b.N, nh: b.nh, debL: rows.reduce((a, r) => a + (r.dbnd > 0 ? r.nd * r.dbnd * 2 : 0), 0), fc: b.fc, eOh, A: +R.g.A, L: +R.L };
  }
  function estimate(P, A) {
    if (!A || !A.cells || !AD()) return null;
    const cm = AD().costModel(P.autodesign), lines = [], skipped = [];
    A.cells.forEach(cell => { const T = (A.types || []).find(t => t.k === cell.k), label = `${T ? T.label : 'Type ' + (cell.k + 1)} on G${cell.g}`;
      if (!cell.R || cell.R.error || !cell.R.ss || !cell.R.g) { skipped.push(label); return; }
      lines.push(Object.assign({ k: cell.k, g: cell.g, s: cell.s, label }, line(cell, cm))); });
    const sum = L => L.reduce((t, q) => { Object.keys(t).forEach(key => { t[key] += q.c[key]; }); return t; }, ZERO());
    const types = []; lines.forEach(q => { if (!types.some(t => t.k === q.k)) { const L = lines.filter(z => z.k === q.k), T = (A.types || []).find(t => t.k === q.k);
      types.push({ k: q.k, label: T ? T.label : 'Type ' + (q.k + 1), s: q.s, n: L.length, lines: L, same: L.every(z => Math.abs(z.c.total - L[0].c.total) < 1e-6 && Math.abs(z.Lg - L[0].Lg) < 1e-9), c: sum(L) }); } });
    const tot = Object.assign(sum(lines), { L: lines.reduce((a, q) => a + q.Lg, 0) });
    const other = others(P, A);   // PSCOST-O
    return { cm, lines, types, tot, avg: tot.L > 0 ? tot.total / tot.L : NaN, skipped, other, grand: tot.total + other.total };
  }
  /* the worked steps of one girder q (id prefix p) */
  function girderSteps(w, q, cm, p, who) {
    const ref = 'Auto design cost model (PSAD-G), the Costs tab';
    w.add({ id: p + '.Lg', label: `${who}: girder length`, sym: 'L_{g}', eq: 'L + \\frac{2 e_{end}}{12}', sub: `${n(q.L, 3)} + \\frac{2(${n(q.eOh, 2)})}{12}`, value: q.Lg, unit: 'ft', d: 3, ref });
    w.add({ id: p + '.V', label: `${who}: girder concrete`, sym: 'V', eq: '\\frac{A L_{g}}{27}', sub: `\\frac{${n(q.A / 144, 4)}(${n(q.Lg, 3)})}{27}`, value: q.V, unit: 'CY', d: 3, ref, note: `A = ${n(q.A, 2)} in² = ${n(q.A / 144, 4)} ft².` });
    w.add({ id: p + '.pc', label: `${who}: concrete price at f′c = ${n(q.fc, 2)} ksi`, sym: 'p_{c}', eq: 'p_{0} + p_{ksi} \\max(0, f\'_{c} - f\'_{ref})', sub: `${n(cm.conc, 2)} + ${n(cm.concKsi, 2)} \\max(0, ${n(q.fc, 2)} - ${n(cm.concRef, 2)})`, value: q.pcy, unit: '\\$/CY', d: 2, ref });
    w.add({ id: p + '.cc', label: `${who}: concrete`, sym: 'C_{conc}', eq: 'V p_{c}', sub: `${n(q.V, 3)}(${n(q.pcy, 2)})`, value: q.c.conc, unit: '\\$', d: 2, ref });
    w.add({ id: p + '.cs', label: `${who}: strand (every strand: straight, top and draped)`, sym: 'C_{strand}', eq: 'N L_{g} p_{s}', sub: `${q.N}(${n(q.Lg, 3)})(${n(cm.strand, 2)})`, value: q.c.strand, unit: '\\$', d: 2, ref });
    w.add({ id: p + '.cd', label: `${who}: draped strands`, sym: 'C_{drape}', eq: 'n_{h} p_{d}', sub: `${q.nh}(${n(cm.drape, 2)})`, value: q.c.drape, unit: '\\$', d: 2, ref });
    w.add({ id: p + '.ch', label: `${who}: hold-down points (two when strands are draped)`, sym: 'C_{hd}', eq: q.nh > 0 ? '2 p_{hd}' : '0', sub: q.nh > 0 ? `2(${n(cm.hd, 2)})` : '0', value: q.c.hd, unit: '\\$', d: 2, ref, note: `n_h = ${q.nh}.` });
    w.add({ id: p + '.cb', label: `${who}: debond sheathing`, sym: 'C_{deb}', eq: '\\sum (n_{d} l_{d} \\cdot 2) p_{deb}', sub: `${n(q.debL, 2)}(${n(cm.deb, 2)})`, value: q.c.deb, unit: '\\$', d: 2, ref, note: `Σ n_d l_d × 2 ends = ${n(q.debL, 2)} ft of sheathing.` });
    w.add({ id: p + '.cg', label: `${who}: shipping and erection`, sym: 'C_{girder}', eq: 'p_{g}', sub: n(cm.girder, 2), value: q.c.girder, unit: '\\$', d: 2, ref });
    w.add({ id: p + '.C', label: `${who}: cost of one girder`, sym: 'C', eq: 'C_{conc} + C_{strand} + C_{drape} + C_{hd} + C_{deb} + C_{girder}', sub: `${n(q.c.conc, 2)} + ${n(q.c.strand, 2)} + ${n(q.c.drape, 2)} + ${n(q.c.hd, 2)} + ${n(q.c.deb, 2)} + ${n(q.c.girder, 2)}`, value: q.c.total, unit: '\\$', d: 2, ref });
  }
  function steps(E) {
    const w = window.SharedSteps.work('ce'); if (!E || !E.lines.length) return w.steps;
    E.types.forEach(T => {
      if (T.same) { const q = T.lines[0], p = `t${T.k}`; girderSteps(w, q, E.cm, p, `${T.label} (span ${T.s}), one girder`);
        w.add({ id: p + '.tot', label: `${T.label}: its ${T.n} girder line${T.n > 1 ? 's' : ''} (${T.lines.map(z => 'G' + z.g).join(', ')}), the same cost each`, sym: 'C_{type}', eq: 'n C', sub: `${T.n}(${n(q.c.total, 2)})`, value: T.c.total, unit: '\\$', d: 2 }); }
      else { T.lines.forEach(q => girderSteps(w, q, E.cm, `t${T.k}.g${q.g}`, `${T.label} on G${q.g} (span ${q.s})`));
        w.add({ id: `t${T.k}.tot`, label: `${T.label}: its ${T.n} girder lines`, sym: 'C_{type}', eq: '\\sum C', sub: T.lines.map(q => n(q.c.total, 2)).join(' + '), value: T.c.total, unit: '\\$', d: 2 }); }
    });
    const tt = E.types;
    w.add({ id: 'tot.C', label: 'Total cost of the girders', sym: 'C_{tot}', eq: '\\sum C_{type}', sub: tt.map(T => n(T.c.total, 2)).join(' + '), value: E.tot.total, unit: '\\$', d: 2 });
    w.add({ id: 'tot.V', label: 'Total girder concrete', sym: 'V_{tot}', eq: '\\sum V', sub: tt.map(T => T.same ? `${T.n}(${n(T.lines[0].V, 3)})` : T.lines.map(q => n(q.V, 3)).join(' + ')).join(' + '), value: E.tot.cy, unit: 'CY', d: 2 });
    w.add({ id: 'tot.L', label: 'Total girder length', sym: 'L_{tot}', eq: '\\sum L_{g}', sub: tt.map(T => T.same ? `${T.n}(${n(T.lines[0].Lg, 3)})` : T.lines.map(q => n(q.Lg, 3)).join(' + ')).join(' + '), value: E.tot.L, unit: 'ft', d: 2 });
    w.add({ id: 'tot.avg', label: 'Average cost per foot of girder', sym: '\\bar{c}', eq: '\\frac{C_{tot}}{L_{tot}}', sub: `\\frac{${n(E.tot.total, 2)}}{${n(E.tot.L, 2)}}`, value: E.avg, unit: '\\$/ft', d: 2 });
    if (E.other) { otherSteps(w, E.other);   // PSCOST-O
      w.add({ id: 'tot.G', label: 'Total cost: the girders and the other items', sym: 'C_{total}', eq: 'C_{tot} + C_{other}', sub: `${n(E.tot.total, 2)} + ${n(E.other.total, 2)}`, value: E.grand, unit: '\\$', d: 2 }); }
    return w.steps;
  }
  /* ---- PSCOST-O: the other items ---- */
  const OTHER = { deckCY: 1800, barCY: 2000, rail: 150, dia: 2500 };   // typical defaults (engineer 2026-12-10: "Typical defaults")
  const OCF = [['deckCY', 'Deck and haunch concrete, in place (with reinforcement and forms)', '$/CY'], ['barCY', 'Barrier, curb and sidewalk concrete, in place', '$/CY'],
    ['rail', 'Metal railing or fence', '$/LF'], ['dia', 'Diaphragm, each', '$']];
  const otherPrices = P => { const c = Object.assign({}, OTHER), q = ((P && P.autodesign) || {}).cost || {};
    Object.keys(OTHER).forEach(k => { const v = q[k]; if (v !== '' && v != null && isFinite(+v) && +v >= 0) c[k] = +v; }); return c; };
  function others(P, A) {
    const pr = otherPrices(P), cells = A.cells.filter(c => c.R && !c.R.error && c.R.cp), Ls = ((P.spans && P.spans.lengths) || []).map(Number).filter(v => v > 0);
    const Lbr = Ls.reduce((a, v) => a + v, 0), nb = +((P.xs || {}).nb) || 0, items = [], notes = [];
    // deck and haunch, per girder line
    const deck = cells.slice().sort((a, b) => a.s - b.s || a.g - b.g).map(c => { const R = c.R, cp = R.cp, th = +c.inp.th || 0, tb = R.hdc && isFinite(+R.hdc.tavg) ? Math.max(+R.hdc.tavg, th) : th, L = +R.L;
      const Vd = (+cp.wdkW || 0) * (+cp.tsLoad || 0) / 144 * L / 27, Vh = (+cp.wdkHaunch > 0) ? (+cp.wdkHW || 0) * tb / 144 * L / 27 : 0;
      return { g: c.g, s: c.s, k: c.k, b: +cp.wdkW || 0, ts: +cp.tsLoad || 0, bh: +cp.wdkHW || 0, th: tb, hOn: +cp.wdkHaunch > 0, L, Vd, Vh }; });
    const Vd = deck.reduce((a, d) => a + d.Vd, 0), Vh = deck.reduce((a, d) => a + d.Vh, 0);
    if (Vd + Vh > 0) items.push({ k: 'deck', item: 'Deck slab and haunch concrete', qty: Vd + Vh, unit: 'CY', p: pr.deckCY, amt: (Vd + Vh) * pr.deckCY, Vd, Vh, deck });
    else notes.push('Deck: no cast-in-place deck or haunch on the girder lines (t_s = 0).');
    // diaphragms, per span
    const spans = []; [...new Set(cells.map(c => c.s))].sort((a, b) => a - b).forEach(s => { const loc = new Set();
      cells.filter(c => c.s === s).forEach(c => ((c.inp.loads || {}).diaph || []).forEach(d => { if (+d.P > 0 && +d.a >= 0 && +d.a <= +c.R.L) loc.add((+d.a).toFixed(2)); }));
      if (loc.size) spans.push({ s, nLoc: loc.size, locs: [...loc].map(Number).sort((a, b) => a - b), n: loc.size * Math.max(0, nb - 1) }); });
    const nDia = spans.reduce((a, q) => a + q.n, 0);
    if (nDia > 0) items.push({ k: 'dia', item: 'Diaphragms', qty: nDia, unit: 'each', p: pr.dia, amt: nDia * pr.dia, spans, nb });
    else notes.push('Diaphragms: none entered (Diaphragms / deck tab).');
    // barriers, curbs, sidewalks, railings
    const dl = (P.xs || {}).dl, conc = [], rails = [];
    if (dl && dl.mode === 'distributed') {
      const B = window.SharedBarrier, gam = B ? B.GAMMA : 0.150;
      ['L', 'R'].forEach(sd => { const side = sd === 'L' ? 'Left' : 'Right', e = dl['bar' + sd] || {}, sw = dl['sw' + sd] || {};
        if (e.type === 'curb') { if (+e.cw > 0 && +e.ch > 0) conc.push({ id: 'curb' + sd, what: `${side} curb`, A: +e.cw * +e.ch, how: 'c_w c_h', sub: `${n(+e.cw, 2)}(${n(+e.ch, 2)})` });
          if (+e.rw > 0) rails.push({ id: 'rail' + sd, what: `${side} railing (on the curb)` }); }
        else if (e.bMode === 'geom' && B) { const G = B.compute(B.spec(e)); if (G && G.ok) conc.push({ id: 'bar' + sd, what: `${side} barrier`, A: G.A, how: 'A (barrier geometry, shoelace)', sub: n(G.A, 2) }); else notes.push(`${side} barrier: its geometry is incomplete; not priced.`); }
        else if (+e.w > 0) conc.push({ id: 'bar' + sd, what: `${side} barrier`, A: 144 * +e.w / gam, how: '\\frac{144\\,w}{\\gamma}', sub: `\\frac{144(${n(+e.w, 4)})}{${n(gam, 3)}}`, note: `From the barrier weight w = ${n(+e.w, 4)} klf and γ = ${n(gam, 3)} kcf (normal-weight reinforced concrete).` });
        if (+sw.w > 0 && +sw.t > 0) conc.push({ id: 'sw' + sd, what: `${side} sidewalk slab`, A: 12 * +sw.w * +sw.t, how: '12\\,w_{sw}\\,t_{sw}', sub: `12(${n(+sw.w, 2)})(${n(+sw.t, 2)})` });
        if (+sw.w > 0 && +sw.fence > 0) rails.push({ id: 'fence' + sd, what: `${side} sidewalk railing / fence` }); });
      conc.forEach(q => { q.V = q.A / 144 * Lbr / 27; });
      const Vb = conc.reduce((a, q) => a + q.V, 0);
      if (Vb > 0) items.push({ k: 'bar', item: 'Barrier, curb and sidewalk concrete', qty: Vb, unit: 'CY', p: pr.barCY, amt: Vb * pr.barCY, conc, Lbr });
      if (rails.length) items.push({ k: 'rail', item: 'Metal railing and fence', qty: rails.length * Lbr, unit: 'LF', p: pr.rail, amt: rails.length * Lbr * pr.rail, rails, Lbr });
    } else notes.push('Barriers and railings: DC2 is entered per girder type (Cross-section tab, dead load distribution "Entered"), so the barriers are not described; not priced.');
    return { pr, items, total: items.reduce((a, q) => a + q.amt, 0), notes, Lbr, Ls };
  }
  function otherSteps(w, O) {
    const ref = 'Cost estimate, other items (PSCOST-O), the Costs tab';
    O.items.forEach(q => {
      if (q.k === 'deck') {
        q.deck.forEach(d => { const p = `ot.dk.s${d.s}g${d.g}`;
          w.add({ id: p + '.Vd', label: `Deck slab concrete, G${d.g} (span ${d.s})`, sym: 'V_{deck}', eq: '\\frac{b_{trib}\\,t_{s,DL}}{144}\\,\\frac{L}{27}', sub: `\\frac{${n(d.b, 2)}(${n(d.ts, 2)})}{144}\\,\\frac{${n(d.L, 3)}}{27}`, value: d.Vd, unit: 'CY', d: 3, ref, note: 'b_trib and t_s,DL: the deck width and thickness of this line\'s DC1 deck weight (the Loads & LLDF tab: DC1 deck slab weight); L: the span, ℄ bearing to ℄ bearing.' });
          if (d.hOn) w.add({ id: p + '.Vh', label: `Haunch concrete, G${d.g} (span ${d.s})`, sym: 'V_{h}', eq: '\\frac{b_{tf}\\,\\bar{t}_{h}}{144}\\,\\frac{L}{27}', sub: `\\frac{${n(d.bh, 2)}(${n(d.th, 3)})}{144}\\,\\frac{${n(d.L, 3)}}{27}`, value: d.Vh, unit: 'CY', d: 3, ref, note: 't̄_h: the haunch of this line\'s DC1 haunch weight (the Loads & LLDF tab: the average haunch over the span).' }); });
        w.add({ id: 'ot.deck', label: 'Deck slab and haunch concrete', sym: 'C_{deck}', eq: '\\left(\\sum V_{deck} + \\sum V_{h}\\right) p_{deck}', sub: `(${n(q.Vd, 3)} + ${n(q.Vh, 3)})(${n(q.p, 2)})`, value: q.amt, unit: '\\$', d: 2, ref });
      } else if (q.k === 'dia') {
        q.spans.forEach(sp => w.add({ id: `ot.dia.s${sp.s}`, label: `Diaphragms, span ${sp.s}: ${sp.nLoc} location${sp.nLoc > 1 ? 's' : ''} (a = ${sp.locs.map(a => n(a, 2)).join(', ')} ft), one in each bay`, sym: 'n_{dia}', eq: 'n_{loc}\\,(N_{b} - 1)', sub: `${sp.nLoc}(${q.nb} - 1)`, value: sp.n, unit: '', d: 0, ref }));
        w.add({ id: 'ot.dia', label: 'Diaphragms', sym: 'C_{dia}', eq: '\\sum n_{dia}\\,p_{dia}', sub: `${q.qty}(${n(q.p, 2)})`, value: q.amt, unit: '\\$', d: 2, ref });
      } else if (q.k === 'bar') {
        w.add({ id: 'ot.Lbr', label: 'Bridge length (the barriers and railings)', sym: 'L_{br}', eq: '\\sum L_{span}', sub: O.Ls.map(v => n(v, 2)).join(' + '), value: q.Lbr, unit: 'ft', d: 2, ref });
        q.conc.forEach(c => { w.add({ id: `ot.bar.${c.id}.A`, label: `${c.what}: concrete area`, sym: 'A', eq: c.how, sub: c.sub, value: c.A, unit: 'in^{2}', d: 2, ref, ...(c.note ? { note: c.note } : {}) });
          w.add({ id: `ot.bar.${c.id}.V`, label: `${c.what}: concrete`, sym: 'V', eq: '\\frac{A}{144}\\,\\frac{L_{br}}{27}', sub: `\\frac{${n(c.A, 2)}}{144}\\,\\frac{${n(q.Lbr, 2)}}{27}`, value: c.V, unit: 'CY', d: 3, ref }); });
        w.add({ id: 'ot.bar', label: 'Barrier, curb and sidewalk concrete', sym: 'C_{bar}', eq: '\\left(\\sum V\\right) p_{bar}', sub: `(${q.conc.map(c => n(c.V, 3)).join(' + ')})(${n(q.p, 2)})`, value: q.amt, unit: '\\$', d: 2, ref });
      } else if (q.k === 'rail') {
        w.add({ id: 'ot.rail', label: `Metal railing and fence: ${q.rails.map(r => r.what).join(', ')}`, sym: 'C_{rail}', eq: 'n_{rail}\\,L_{br}\\,p_{rail}', sub: `${q.rails.length}(${n(q.Lbr, 2)})(${n(q.p, 2)})`, value: q.amt, unit: '\\$', d: 2, ref });
      } });
    if (O.items.length) w.add({ id: 'ot.tot', label: 'Total cost of the other items', sym: 'C_{other}', eq: '\\sum C', sub: O.items.map(q => n(q.amt, 2)).join(' + '), value: O.total, unit: '\\$', d: 2 });
  }
  const NOT = 'Not priced: bearings (excluded by the engineer), the closure-joint concrete of deck beams, the deck past the end bearings, overlays, the girder\'s mild reinforcement and the substructure.';
  window.PSBCostEst = { estimate, steps, line, NOT, OTHER, OCF, otherPrices, others };
})();
