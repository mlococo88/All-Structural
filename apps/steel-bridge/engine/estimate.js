/* apps/steel-bridge/engine/estimate.js — the Cost estimate's other items (window.SBDEstimate). Classic script, no DOM.

   SBEST (2026-12-09, engineer's request: "Add to estimate only"; "Both" (a price per item type and the grade's price); lump prices for
   shear studs, splice bolts, cross-frames or diaphragms and bearings, each; the prices on a Costs input tab). The Cost estimate (report
   section, Cost estimate output tab) prices, besides the girder steel of Auto design's formula (engine/autodesign.js costNow),
   the steel the Steel bill of materials weighs and the items it counts. Nothing here is read by Auto design.

   SBPRICE (2026-12-09, engineer): one price list for Auto design and the estimate (P.autodesign.price, engine/autodesign.js DEF.price and
   settings(P).price): a base price of Grade 50/50W girder plate ($/lb) × the grade multiplier × the component multiplier. Priced here (the
   girder plates, the intermediate stiffeners, the flange transitions and the field splices are in Auto design's girder cost, costNow):
     connection plates and bearing stiffeners   c_base m_stf m_g W (the same unit cost as the intermediate transverse stiffeners)
     cross-frames or diaphragms                  c_base m_xf m_g W (weight only: no price per frame)
     shear studs, field splice bolts, bearings   $ each (e_stud, e_bolt, e_brg; blank: counted, listed as not priced); e_brg is the whole
       bearing assembly (pad / sole plate), not the bearing stiffeners (steel, by weight above; BRGLBL 2026-12-10)
   The field splice plates are not priced by weight: the lump price per field splice location covers them (Auto design's c_sp). Until SBPRICE
   the prices were P.autodesign.cost (t_stf, t_brg, t_spl, t_xf $/lb, e_frame $ each; Steel price and p_<grade>): no longer read (kept in the
   saved file, listed on the Costs tab with a button to clear them).

   The grade of each item is the grade its own module designs it with: stiffeners.transverse.gS, stiffeners.bearing.gS, cross-frame angles
   crossframes.gA, diaphragms crossframes.dia.gr.

   API:
     KEYS: { lb: [[key, label, component ('stf' | 'xf')]], ea: [[key, label]] }; LBL: the price list's labels
     lbPrice(R, comp, grade) -> { p, m, mg, g }: R the price list in numbers (settings(P).price)
     grades(P) -> { stf, brg, xf, dia }
     studCount(SR) -> { n, gross, lost, zones: [{ name, nr, p, L, n }] } | null: the studs of one girder from the studs result
                      (engine/studs.js compute: SR.zones, SR.gaps): Σ n_r ⌊12L/p⌋ over the pitch zones (as its n_prov), less the studs
                      left out over the top flange splice plates (as its r.lost)
     plLb(b, t, L, plf) -> lb of one plate b × t × ℓ (in), plf lb/ft per in² (default 490/144)
     extras(P, units, br, opt) -> { rows, total, w (lb of the steel rows), notPriced: [text], bad: [text], grades, price }; opt: { plf, price
       (engine/autodesign.js settings(P).price; absent: the saved P.autodesign.price with its defaults) }
       units: [{ who, n (girder lines), it (report/builders.js bomItems), studs (studCount or null) }]
       br: { xf (bomItems .xf, the bridge's frames) | null, nb (girder lines), nSup (supports) }
       rows: [{ k, item, who, qty, unit ('lb' | 'each'), p, m, mg, g, amt (null: not priced), q (the quantity's parts, for the worked step) }] */
(function () {
  'use strict';
  const KEYS = {
    lb: [['cp', 'Connection plates', 'stf'], ['brg', 'Bearing stiffeners', 'stf'], ['xf', 'Cross-frames or diaphragms', 'xf']],
    ea: [['e_stud', 'Shear stud'], ['e_bolt', 'Field splice bolt'], ['e_brg', 'Bearing assembly (pad / sole plate)']]
  };
  const GR = ['36', '50', '50W', 'HPS50W', 'HPS70W', '70'];
  const LBL = { base: 'Base price', trans: 'Flange transition', splice: 'Field splice', m_stf: 'Stiffener multiplier', m_xf: 'Cross-frame multiplier', e_stud: 'Shear stud', e_bolt: 'Field splice bolt', e_brg: 'Bearing assembly (pad / sole plate)' };
  GR.forEach(g => { LBL['m_' + g] = 'Grade ' + g + ' multiplier'; });
  /* the $/lb of an item: c_base × m_comp × m_g */
  function lbPrice(R, comp, g) {
    const mg = R && R['m_' + g] != null ? +R['m_' + g] : 1, m = +R['m_' + comp];
    return { p: +R.base * m * mg, m, mg, g };
  }
  const grOk = g => (GR.includes(String(g)) ? String(g) : null);
  function grades(P) {
    const ms = ((P || {}).materials || {}).steel || {}, S = (P || {}).stiffeners || {}, X = (P || {}).crossframes || {}, top = ms.top || '50W';
    const dia = X.dia && X.dia.on === 'yes';
    return {
      stf: grOk((S.transverse || {}).gS) || ms.web || '50W',
      brg: grOk((S.bearing || {}).gS) || ms.web || '50W',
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
    opt = opt || {}; const AD = window.SBDAutoDesign, a = ((P || {}).autodesign || {}).price;
    const R = opt.price || (AD && AD.settings ? AD.settings(P).price : null);
    if (!R) throw new Error('engine/autodesign.js is not loaded (the price list).');
    const plf = opt.plf || PLF0, G = grades(P), rows = [], notPriced = [], bad = (R.bad || []).map(k => `${LBL[k] || k}: "${(a || {})[k]}"`);
    const lbRow = (k, item, who, n, w1, g, comp, parts) => { if (!(w1 > 0)) return; const pr = lbPrice(R, comp, g), qty = n * w1;
      rows.push({ k, item, who, qty, unit: 'lb', p: pr.p, m: pr.m, mg: pr.mg, g, amt: pr.p * qty, q: { n, w1, parts } }); };
    const eaRow = (k, item, who, n, c1, parts) => { if (!(c1 > 0)) return; const v = R[k] != null ? +R[k] : null, qty = n * c1;
      rows.push({ k, item, who, qty, unit: 'each', p: v, amt: v == null ? null : v * qty, q: { n, c1, parts } });
      if (v == null) notPriced.push(`${item}${who && who !== 'bridge' ? ', ' + who : ''}: ${qty}`); };
    (units || []).forEach(u => { const it = u.it || {}, n = u.n || 1;
      lbRow('cp', 'Connection plates', u.who, n, sumLb((it.stf || []).filter(q => q.role === 'cp'), plf), G.stf, 'stf');
      lbRow('brg', (it.brg || []).some(q => q.jk) ? 'Bearing and jacking stiffeners' : 'Bearing stiffeners', u.who, n, sumLb(it.brg, plf), G.brg, 'stf');
      const nb = (it.spl || []).reduce((s1, q) => s1 + (+q.bolts || 0), 0);
      eaRow('e_bolt', 'Field splice bolts', u.who, n, nb, (it.spl || []).map(q => [q.name, +q.bolts || 0]));
      if (u.studs) eaRow('e_stud', 'Shear studs', u.who, n, u.studs.n, u.studs);
    });
    br = br || {};
    if (br.xf) lbRow('xf', br.xf.dia ? 'Diaphragms' : 'Cross-frames', 'bridge', 1, br.xf.tot * 1000, G.xf, 'xf', { nf: br.xf.rows.reduce((s1, q) => s1 + q.n, 0) });
    if (br.nb > 0 && br.nSup > 0) eaRow('e_brg', 'Bearing assemblies (pad / sole plate)', 'bridge', br.nb, br.nSup);
    const total = rows.reduce((s1, r) => s1 + (r.amt || 0), 0), w = rows.filter(r => r.unit === 'lb').reduce((s1, r) => s1 + r.qty, 0);
    return { rows, total, w, notPriced, bad, grades: G, price: R };
  }
  window.SBDEstimate = { KEYS, LBL, lbPrice, grades, studCount, plLb, extras };
})();
