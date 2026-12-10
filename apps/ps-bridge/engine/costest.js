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
   Not priced (stated in the tool): the deck, haunch, diaphragms, bearings, barriers, mild reinforcement of the girder, the substructure.
   estimate(P, A) -> null (no results) | { cm (the price list used), lines: [{ k, g, s, label, c (costOf parts), Lg, V, pcy, N, nh, debL, fc, eOh, A }],
     types: [{ k, label, s, n, lines, same (every line the same cost), c (Σ) }], tot: { total, conc, strand, drape, hd, deb, girder, n, cy, L },
     avg ($/ft), skipped: [labels with no result] }.  steps(E) -> the worked steps (SharedSteps.work): each girder type (one girder, × its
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
    return { cm, lines, types, tot, avg: tot.L > 0 ? tot.total / tot.L : NaN, skipped };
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
    return w.steps;
  }
  const NOT = 'Not priced: the deck, haunch and overlay, diaphragms, bearings, barriers and sidewalks, the girder\'s mild reinforcement, and the substructure; only the girders as Auto design prices them.';
  window.PSBCostEst = { estimate, steps, line, NOT };
})();
