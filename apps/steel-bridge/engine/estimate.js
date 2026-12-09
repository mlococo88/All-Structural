/* apps/steel-bridge/engine/estimate.js — the Cost estimate's other items (window.SBDEstimate). Classic script, no DOM.

   SBEST (2026-12-09, engineer's request: "Add to estimate only"; "Both" (a price per item type and the grade's price); lump prices for
   shear studs, splice bolts, cross-frames or diaphragms and bearings, each; the prices on a Costs input tab). The Cost estimate (report
   section, Cost estimate output tab) prices, besides the girder steel of Auto design's formula (engine/autodesign.js costNow, unchanged),
   the steel the Steel bill of materials weighs and the items it counts. Auto design's cost formula, its candidates and its ranking do not
   change: nothing here is read by Auto design.

   Prices (saved with the project, P.autodesign.cost, the same object as Auto design's price list; every key added here is optional and
   read only by this file; blank: not entered):
     t_stf, t_brg, t_spl, t_xf   $/lb of the transverse stiffeners and connection plates, bearing stiffeners, field splice plates and
                                 cross-frames or diaphragms. Blank: the item's grade price (p_<grade>, Auto design's price per grade),
                                 else the Steel price (steel), so an item is priced as Auto design prices a plate of that grade.
     e_stud, e_bolt, e_frame, e_brg   $ each: a shear stud, a field splice bolt, a cross-frame or diaphragm (fabrication and erection, on
                                 top of its steel by weight), a bearing. Blank: the item is not priced (listed as not priced).
   A price that is not a number, or is negative, is not used (listed as not valid).

   The grade of each item is the grade its own module designs it with: stiffeners.transverse.gS, stiffeners.bearing.gS, splice plates
   splices.gP ('' = the top flange grade, as engine/splices.js), cross-frame angles crossframes.gA, diaphragms crossframes.dia.gr.

   API:
     KEYS: { lb: [[key, label]], ea: [[key, label]] }
     priceOf(C, k) -> { v, bad }: the entered price of key k (v null when blank or not valid; bad true when not valid)
     lbPrice(C, k, grade) -> { p, src: 'type' | 'grade' | 'steel', g }
     grades(P) -> { stf, brg, spl, xf }
     studCount(SR) -> { n, gross, lost, zones: [{ name, nr, p, L, n }] } | null: the studs of one girder from the studs result
                      (engine/studs.js compute: SR.zones, SR.gaps): Σ n_r ⌊12L/p⌋ over the pitch zones (as its n_prov), less the studs
                      left out over the top flange splice plates (as its r.lost)
     plLb(b, t, L, plf) -> lb of one plate b × t × ℓ (in), plf lb/ft per in² (default 490/144)
     extras(P, units, br, opt) -> { rows, total, notPriced: [text], bad: [text] }; opt: { plf, cost (the price list with Auto design's
       defaults: engine/autodesign.js settings(P).cost; absent: P.autodesign.cost as saved) }
       units: [{ who, n (girder lines), it (report/builders.js bomItems), studs (studCount or null) }]
       br: { xf (bomItems .xf, the bridge's frames) | null, nb (girder lines), nSup (supports) }
       rows: [{ k, item, who, qty, unit ('lb' | 'each'), p, src, g, amt (null: not priced), q (the quantity's parts, for the worked step) }] */
(function () {
  'use strict';
  const KEYS = {
    lb: [['t_stf', 'Transverse stiffeners and connection plates'], ['t_brg', 'Bearing stiffeners'], ['t_spl', 'Field splice plates'], ['t_xf', 'Cross-frames or diaphragms']],
    ea: [['e_stud', 'Shear stud'], ['e_bolt', 'Field splice bolt'], ['e_frame', 'Cross-frame or diaphragm'], ['e_brg', 'Bearing']]
  };
  const GR = ['36', '50', '50W', 'HPS50W', 'HPS70W'];
  function priceOf(C, k) {
    const v = (C || {})[k];
    if (v === '' || v == null) return { v: null, bad: false };
    const x = typeof v === 'number' ? v : Number(String(v).trim());
    return isFinite(x) && x >= 0 ? { v: x, bad: false } : { v: null, bad: true };
  }
  /* the $/lb of an item: its type's price, else its grade's (Auto design's gPrice: a positive number), else the Steel price */
  function lbPrice(C, k, g) {
    const t = priceOf(C, k); if (t.v != null) return { p: t.v, src: 'type', g };
    const gv = (C || {})['p_' + g]; if (gv !== '' && gv != null && +gv > 0) return { p: +gv, src: 'grade', g };
    return { p: +((C || {}).steel), src: 'steel', g };
  }
  const grOk = g => (GR.includes(String(g)) ? String(g) : null);
  function grades(P) {
    const ms = ((P || {}).materials || {}).steel || {}, S = (P || {}).stiffeners || {}, X = (P || {}).crossframes || {}, top = ms.top || '50W';
    const dia = X.dia && X.dia.on === 'yes';
    return {
      stf: grOk((S.transverse || {}).gS) || ms.web || '50W',
      brg: grOk((S.bearing || {}).gS) || ms.web || '50W',
      spl: grOk(((P || {}).splices || {}).gP) || top,
      xf: dia ? (grOk((X.dia || {}).gr) || '50') : (grOk(X.gA) || '36'),
      dia
    };
  }
  function studCount(SR) {
    if (!SR || !Array.isArray(SR.zones) || !SR.zones.length) return null;
    const zones = SR.zones.map(z => { const L = Math.max(0, +z.x2 - +z.x1); return { name: z.name, nr: +z.nr, p: +z.p, L, n: L > 0 && z.p > 0 ? z.nr * Math.floor(L * 12 / z.p + 1e-6) : 0 }; });
    let lost = 0;
    (SR.gaps || []).forEach(gp => SR.zones.forEach(z => { const L = Math.max(0, Math.min(+z.x2, gp.b) - Math.max(+z.x1, gp.a)); if (L > 0 && z.p > 0) lost += z.nr * Math.ceil(L * 12 / z.p - 1e-6); }));
    const gross = zones.reduce((a, z) => a + z.n, 0);
    return { n: Math.max(0, gross - lost), gross, lost, zones };
  }
  const PLF0 = 490 / 144;
  const plLb = (b, t, L, plf) => b * t * L * (plf || PLF0) / 12;
  const sumLb = (rows, plf) => (rows || []).reduce((a, q) => a + q.n * plLb(q.b, q.t, q.L, plf), 0);
  function extras(P, units, br, opt) {
    opt = opt || {}; const C = opt.cost || ((P || {}).autodesign || {}).cost || {}, plf = opt.plf || PLF0, G = grades(P), rows = [], notPriced = [], bad = [];
    KEYS.lb.concat(KEYS.ea).forEach(([k, l]) => { if (priceOf(C, k).bad) bad.push(`${l} (${k}): "${C[k]}"`); });
    const lbRow = (k, item, who, n, w1, g, parts) => { if (!(w1 > 0)) return; const pr = lbPrice(C, k, g), qty = n * w1;
      rows.push({ k, item, who, qty, unit: 'lb', p: pr.p, src: pr.src, g, amt: isFinite(pr.p) ? pr.p * qty : null, q: { n, w1, parts } }); };
    const eaRow = (k, item, who, n, c1, parts) => { if (!(c1 > 0)) return; const pr = priceOf(C, k), qty = n * c1;
      rows.push({ k, item, who, qty, unit: 'each', p: pr.v, src: pr.v == null ? 'none' : 'each', amt: pr.v == null ? null : pr.v * qty, q: { n, c1, parts } });
      if (pr.v == null) notPriced.push(`${item}${who && who !== 'bridge' ? ', ' + who : ''}: ${qty}`); };
    (units || []).forEach(u => { const it = u.it || {}, n = u.n || 1;
      lbRow('t_stf', 'Transverse stiffeners and connection plates', u.who, n, sumLb(it.stf, plf), G.stf);
      lbRow('t_brg', 'Bearing stiffeners', u.who, n, sumLb(it.brg, plf), G.brg);
      const sp = [].concat(...(it.spl || []).map(s => s.rows || []));
      lbRow('t_spl', 'Field splice plates', u.who, n, sumLb(sp, plf), G.spl);
      const nb = (it.spl || []).reduce((a, s) => a + (+s.bolts || 0), 0);
      eaRow('e_bolt', 'Field splice bolts', u.who, n, nb, (it.spl || []).map(s => [s.name, +s.bolts || 0]));
      if (u.studs) eaRow('e_stud', 'Shear studs', u.who, n, u.studs.n, u.studs);
    });
    br = br || {};
    if (br.xf) { const nf = br.xf.rows.reduce((a, q) => a + q.n, 0), what = br.xf.dia ? 'Diaphragms' : 'Cross-frames';
      lbRow('t_xf', `${what} (steel)`, 'bridge', 1, br.xf.tot * 1000, G.xf);
      eaRow('e_frame', `${what} (each)`, 'bridge', 1, nf); }
    if (br.nb > 0 && br.nSup > 0) eaRow('e_brg', 'Bearings', 'bridge', br.nb, br.nSup);
    const total = rows.reduce((a, r) => a + (r.amt || 0), 0);
    return { rows, total, notPriced, bad, grades: G };
  }
  window.SBDEstimate = { KEYS, priceOf, lbPrice, grades, studCount, plLb, extras };
})();
