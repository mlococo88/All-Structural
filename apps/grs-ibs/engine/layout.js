/* apps/grs-ibs/engine/layout.js — Step 4 of FHWA-HRT-17-080 (§4.3.4): the layout limits, the reinforcement schedule and the quantities
   (window.GRSLayout). No DOM. Units: ft unless noted. */
(function () {
  'use strict';
  const FH = 'FHWA-HRT-17-080', f2 = v => (Math.round(v * 100) / 100).toString();
  const half = v => Math.floor(v * 2 + 1e-6) / 2;

  /* zones of equal reinforcement length, bottom to top. auto: the cut slope less the clear distance, at most 0.7H (1.0H in the top zone), never shorter than B. */
  function schedule(P, R) {
    const a = R.a, g = R.g, re = a.reinf, N = g.N; let zs;
    if (re.zones && re.zones.length) zs = re.zones.map(z => ({ n: Math.round(z.n), L: z.L }));
    else {
      const k = Math.max(1, Math.min(re.nz, N)); zs = []; let y = 0;
      for (let i = 0; i < k; i++) {
        const c = Math.floor(N * (i + 1) / k) - Math.floor(N * i / k), av = g.B + a.cut * y * g.hb - (i ? re.clr : 0), cap = (i === k - 1 && k > 1 ? 1 : 0.7) * g.H;
        zs.push({ n: c, L: i ? Math.max(g.B, half(Math.min(av, Math.max(cap, g.B)))) : g.B }); y += c;
      }
    }
    let y = 0; zs.forEach((z, i) => { z.i = i + 1; z.from = y + 1; y += z.n; z.to = y; z.y0 = (z.from - 1) * g.hb; z.y1 = y * g.hb; z.av = g.B + a.cut * z.y0; z.fits = z.L <= z.av + 1e-6; });
    const lay = []; zs.forEach(z => { for (let c = z.from; c <= z.to; c++) lay.push({ c, y: (c - 1) * g.hb, L: z.L, zone: z.i }); });   // a layer at the bottom of each course
    const bL = P.dia.b + 2 * g.ab, bed = []; for (let i = 0; i < Math.min(re.bedN, N); i++) bed.push({ c: N - i, y: (N - i - 0.5) * g.hb, L: bL });
    const seat = Math.max(1, Math.ceil(a.de / 4 - 1e-6)), nA = Math.max(1, Math.ceil(R.Hrb * 12 / re.sa - 1e-6)), hA = R.Hrb / nA;
    const cutX = y => g.B + a.cut * y, back = g.set + g.ab + P.dia.b;   // from the back of the facing at the base
    const app = []; for (let i = 0; i < nA; i++) { const yy = g.H + i * hA, L = Math.max(3, cutX(yy) - back) + (i >= nA - 2 ? 3 : 0); app.push({ i: i + 1, y: yy, L, h: hA, top2: i >= nA - 2 }); }
    return { zones: zs, sum: y, ok: y === N, layers: lay, bed, bedL: bL, seat, seatH: g.de / seat, app, nA, hA, cutX };
  }

  /* limits: { id, group, label, val, lim, ok, ref, kind: 'must' | 'advise' }; ok null: a value it needs is not entered */
  function limits(P, R, sch, I, D) {
    const a = R.a, g = R.g, b = P.bridge, so = a.soil, re = a.reinf, big = b.span >= 25, o = [];
    const add = (id, group, label, val, lim, ok, ref, kind) => o.push({ id, group, label, val, lim, ok, ref: ref || `${FH} §4.3.4`, kind: kind || 'must' });
    add('b', 'Bridge seat', 'Bearing width b', f2(P.dia.b) + ' ft', '≥ ' + (big ? '2.5' : '2.0') + ' ft', P.dia.b >= (big ? 2.5 : 2) - 1e-9);
    add('ab', 'Bridge seat', 'Setback a_b, back of facing to the strip', f2(a.ab) + ' in', '≥ 8 in', a.ab >= 8 - 1e-9);
    const deM = Math.max(3, 0.02 * g.H * 12); add('de', 'Bridge seat', 'Clear space d_e under the strip', f2(a.de) + ' in', '≥ ' + f2(deM) + ' in (3 in or 2 % of H)', a.de >= deM - 1e-9);
    add('dia', 'Bridge seat', 'Diaphragm within the footing width', f2(P.dia.off) + ' + ' + f2(P.dia.w) + ' ft', '≤ b = ' + f2(P.dia.b) + ' ft', P.dia.off >= 0 && P.dia.off + P.dia.w <= P.dia.b + 1e-9, 'Geometry');
    add('Bt', 'Abutment', 'Total base width B_total', f2(g.Bt) + ' ft', '≥ ' + (big ? 6 : 5) + ' ft', g.Bt >= (big ? 6 : 5) - 1e-9);
    add('BH', 'Abutment', 'Base-to-height ratio B/H', f2(g.B / g.H), '≥ 0.3', g.B / g.H >= 0.3 - 1e-9);
    if (P.dia.b > 5) add('Bb', 'Abutment', 'Reinforcement length at the base against b + 2a_b', f2(g.B) + ' ft', '≥ ' + f2(P.dia.b + 2 * g.ab) + ' ft', g.B >= P.dia.b + 2 * g.ab - 1e-9);
    add('x', 'Abutment', 'RSF in front of the face x_RSF', f2(g.x) + ' ft', '≥ ' + f2(0.25 * g.Bt) + ' ft (B_total/4)', g.x >= 0.25 * g.Bt - 0.01);
    add('D', 'Abutment', 'Depth of the RSF', f2(g.D) + ' ft', '≥ 1.5 ft', g.D >= 1.5 - 1e-9);
    add('Df', 'Abutment', 'Embedment of the RSF base', f2(a.Df) + ' ft', '≥ D_RSF = ' + f2(g.D) + ' ft', a.Df >= g.D - 1e-9, `${FH} Fig. 19`, 'advise');
    add('sv', 'Reinforcement', 'Primary spacing (one layer per course)', f2(a.face.h) + ' in', '≤ 12 in', a.face.h <= 12 + 1e-9);
    add('zn', 'Reinforcement', 'Courses in the length zones', String(sch.sum), '= ' + g.N, sch.ok, 'Geometry');
    add('zL', 'Reinforcement', 'Every zone at least as long as the base, and inside the cut slope', sch.zones.map(z => f2(z.L)).join(', ') + ' ft', 'B to the cut', sch.zones.every(z => z.L >= g.B - 1e-9 && z.fits), undefined, 'advise');
    add('bed', 'Reinforcement', 'Courses of bearing bed at half spacing', String(re.bedN), '≥ ' + I.bedMin, I.bedOK, `${FH} §4.3.7.3.3`);
    add('sa', 'Reinforcement', 'Wrapped layers of the integrated approach', f2(re.sa) + ' in', '≤ 12 in', re.sa <= 12 + 1e-9);
    add('Tf', 'Materials', 'Ultimate strength T_f of the reinforcement', f2(re.Tf) + ' lb/ft', '4,800 lb/ft is usual', re.Tf >= 4800, `${FH} §3.3`, 'advise');
    add('phir', 'Materials', 'Friction angle of the reinforced fill, measured', f2(so.phir) + '°', '≥ 38°', so.phir >= 38 - 1e-9, `${FH} Tables 1, 3`);
    add('dm', 'Materials', 'Largest aggregate size d_max', f2(so.dmax) + ' in', '0.5 to 2 in', so.dmax >= 0.5 - 1e-9 && so.dmax <= 2 + 1e-9, `${FH} §3.2.1`);
    add('skew', 'Experience', 'Skew', f2(Math.abs(b.skew)) + '°', '≤ 30° in service', Math.abs(b.skew) <= 30, `${FH} §4.3.8`, 'advise');
    add('sup', 'Experience', 'Superelevation', f2(Math.abs(b.superelev)) + '°', '≤ 8° in service', Math.abs(b.superelev) <= 8, `${FH} §4.3.8`, 'advise');
    add('gr', 'Experience', 'Grade', f2(Math.abs(b.grade)) + ' %', '≤ 6 % in service', Math.abs(b.grade) <= 6, `${FH} §4.3.8`, 'advise');
    add('span', 'Experience', 'Span', f2(b.span) + ' ft', '< 140 ft in the first guidance', b.span < 140, `${FH} §1.2`, 'advise');
    add('H', 'Experience', 'Abutment height H', f2(g.H) + ' ft', '< 30 ft in the first guidance', g.H < 30, `${FH} §1.2`, 'advise');
    add('wing', 'Experience', 'Wing walls into the cut slope', f2(a.wingL) + ', ' + f2(a.wingR) + ' ft', '≥ two units past the cut', Math.min(a.wingL, a.wingR) >= g.B + g.bb + 2 * a.face.L / 12 - 1e-9, `${FH} §4.3.8`, 'advise');
    if (D && window.GRSThermal.modeOf(P) === 'rest') add('rest', 'Experience', 'Approach push taken at rest: factored expansion at each end', f2(1.2 * D.dT) + ' in', '< 0.5 in', 1.2 * D.dT < 0.5, 'RIDOT BDM (2026) §11.3.2');
    const s = P.site;
    const wet = s.water || s.cross === 'water', rail = s.cross === 'rail', road = s.cross === 'road', ri = P.owner === 'ridot', num = v => typeof v === 'number' && isFinite(v), ft = v => (num(v) ? f2(v) + ' ft' : 'not entered'), ge = (v, m) => (num(v) && num(m) ? v >= m - 1e-9 : null), A1 = 'AASHTO LRFD 10th Ed. Art. ';
    if (rail) {
      const rf = A1 + '2.3.3.4: AREMA and the railroad' + (ri ? '; RIDOT BDM (2026) §2.2.1.4' : '');
      add('vc', 'Site', 'Railroad: vertical clearance under the girders', ft(s.vc), num(s.vcReq) ? '≥ ' + ft(s.vcReq) + ', entered' : 'from the railroad: not entered', ge(s.vc, s.vcReq), rf);
      add('hc', 'Site', 'Railroad: nearest track centerline to the wall', ft(s.hc), num(s.hcReq) ? '≥ ' + ft(s.hcReq) + ', entered' : 'from the railroad: not entered', ge(s.hc, s.hcReq), rf);
      if (num(s.hc)) add('cw', 'Site', 'Railroad: nearest rail to the wall', f2(s.hc - 2.35) + ' ft', 'within 25 ft the railroad may ask for crash protection (centerline less half the 4\'-8 1/2" gauge)', s.hc - 2.35 >= 25, A1 + 'C11.7.2.2 (written for piers)', 'advise');
    }
    if (road) {
      add('vc', 'Site', 'Road: vertical clearance under the girders', ft(s.vc), num(s.vcReq) ? '≥ ' + ft(s.vcReq) + ', entered' : 'needed clearance not entered', ge(s.vc, s.vcReq), ri ? 'RIDOT BDM (2026) Table 2-1' : A1 + '2.3.3.2');
      if (!ri) add('hc', 'Site', 'Road: edge of the road to the wall', ft(s.hc), num(s.hcReq) ? '≥ ' + ft(s.hcReq) + ', entered' : 'needed clearance not entered', ge(s.hc, s.hcReq), A1 + '2.3.3.3');
    }
    if (wet) add('scour', 'Site', 'Water crossing', 'yes', 'base at the scour depth, with a hydraulic and scour analysis', false, `${FH} §4.3.4, App. D`, 'advise');
    if (s.liq) add('liq', 'Site', 'Liquefaction or sensitive clay', 'yes', 'needs a seismic study', false, `${FH} §5.2.3; AASHTO LRFD 10th Ed. Art. 11.5.4.2`, 'advise');
    if (s.As > 0.4) add('As', 'Site', 'Acceleration coefficient A_s', f2(s.As), '≤ 0.4', false, `${FH} §5.2`, 'advise');
    if (P.owner === 'ridot') {
      const r = 'RIDOT BDM (2026) §', ad = (id, l, v, m, ok, sec, k) => add('ri' + id, 'RIDOT', l, v, m, ok, r + sec, k);
      ad('w', 'Over water or in the 100-year floodplain', wet || s.flood ? 'yes' : 'no', 'not allowed', !(wet || s.flood), '11.3.5, 11.6');
      ad('u', 'Existing or future underground utilities beside it', s.utilities ? 'yes' : 'no', 'not allowed', !s.utilities, '11.6');
      ad('l', 'Liquefaction potential', s.liq ? 'yes' : 'no', 'not allowed', !s.liq, '11.6');
      ad('i', 'Interstate or high-volume roadway', s.interstate ? 'yes' : 'no', 'needs the State Bridge Engineer\'s approval', !s.interstate, '11.3.5, 11.6', 'advise');
      ad('h', 'Height', f2(g.H) + ' ft', '> 30 ft needs the State Bridge Engineer\'s approval', g.H <= 30, '11.6', 'advise');
      ad('a', 'Rear face of the wall to the abutment footing', f2(a.ab / 12) + ' ft', '≥ 2 ft', a.ab >= 24 - 1e-9, '11.3.5, 16.8.1');
      ad('t', 'Thickness of the strip footing', f2(P.dia.tf / 12) + ' ft', '≥ 2 ft', P.dia.tf >= 24 - 1e-9, '10.4.1');
      ad('d', 'Embedment of the RSF base, for frost', f2(a.Df) + ' ft', '≥ 4 ft', a.Df >= 4 - 1e-9, '10.4.1');
      const wl = Math.max(0, a.wingL) + Math.max(0, a.wingR), av = (g.La * g.Ha + wl * (g.Ha + g.de + R.Hrb)) / (g.La + wl); ad('v', 'Average height, abutment face and wing walls', f2(av) + ' ft', '≥ 10 ft', av >= 10 - 1e-9, '11.3.5');
      const up = g.H - (a.Df - g.D) + (P.dia.tf + P.dia.pad) / 12; ad('c', 'Inspection: grade in front of the wall to the girders', f2(up) + ' ft', '≥ 3 ft', up >= 3 - 1e-9, '2.2.1.3');
      const uw = (a.de + P.dia.tf + P.dia.pad) / 12; ad('k', 'Inspection: top of the wall to the girders, in front of the strip', f2(uw) + ' ft', '≥ 3 ft, if RIDOT asks for it there', uw >= 3 - 1e-9, '11.3.5, 2.2.1.3', 'advise');
      const sh = 3 + Math.max(0, g.Ha - 8) / 4; ad('s', 'Inspection: level shelf in front of the wall', ft(s.shelf), `≥ ${f2(sh)} ft (3 ft + 1/4 of the height over 8 ft)`, ge(s.shelf, sh), '2.2.1.3');
      if (road) {
        ad('b', 'Road below: MASH barrier in front of the abutments', s.barrier ? 'yes' : 'no', 'needed at any road', !!s.barrier, '3.4.5.1, 11.6');
        ad('o', 'Road below: edge of the road to the wall', ft(s.hc), '≥ 10 ft, or a barrier', num(s.hc) ? s.hc >= 10 - 1e-9 || !!s.barrier : null, '2.2.1.1');
        if (num(s.hc)) ad('p', 'Road below: preferred offset', ft(s.hc), '≥ 30 ft, or a waiver request', s.hc >= 30 - 1e-9, '2.2.1.1', 'advise');
      }
      ad('f', 'Facing units', P.abut[0].face.type === 'cmuSolid' || P.abut[0].face.type === 'cmuHollow' ? 'dry-cast CMU' : 'check', 'wet-cast concrete units only', !/^cmu/.test(a.face.type), '11.6');
    }
    return o;
  }

  /* quantities of one abutment (net; the 10 % allowance is a column of the table) */
  function quantities(P, R, sch, D) {
    const a = R.a, g = R.g, d = P.dia, st = R.st, AB = window.GRSDiaphragm.AB, uw = k => 3.4 * (AB[k] || 0), face = g.La, wH = g.Ha + g.de + R.Hrb, q = [];
    const wl = [a.wingL, a.wingR].reduce((s, v) => s + Math.max(0, v), 0), Af = face * g.Ha + wl * wH, unitA = a.face.h * a.face.L / 144;
    const add = (id, item, val, unit, note) => q.push({ id, item, val, unit, note: note || '' });
    add('unit', 'Facing units, abutment face and wing walls', Af / unitA, 'each', 'full height wing walls; corner units not separated');
    const Ab = sch.layers.reduce((s, L) => s + (L.L + g.bb) * face, 0), bd = sch.bed.length * sch.bedL * face, se = sch.seat * (sch.bedL + g.de + 3) * face, wg = wl * (g.B + g.bb) * (g.N + sch.nA);
    const ap = sch.app.reduce((s, L) => s + (2 * L.L * face), 0), wrap = (Math.ceil(g.D / 1) + 1) * (g.Br + 2) * (face + 2) ;
    add('g1', 'Geosynthetic, primary layers', Ab / 9, 'yd²', 'behind the abutment face, the layer under the facing included');
    add('g2', 'Geosynthetic, bearing bed and beam seat', (bd + se) / 9, 'yd²', `${sch.bed.length} extra layers and ${sch.seat} wrapped lifts`);
    add('g3', 'Geosynthetic, integrated approach', ap / 9, 'yd²', 'wrapped layers with a secondary layer in each');
    add('g4', 'Geosynthetic, wing walls', wg / 9, 'yd²', 'layers of the base length behind each wing wall');
    add('g5', 'Geotextile, RSF wrap', wrap / 9, 'yd²', 'layers at 12 in with the wrap');
    const Vg = sch.layers.reduce((s, L) => s + (g.B + a.cut * (L.y + g.hb / 2)) * g.hb, 0) * face;
    add('f1', 'Reinforced fill to the cut slope', Vg / 27, 'yd³', 'behind the abutment face, up to the cut');
    add('f2', 'RSF fill', g.Br * g.D * (face + 2 * g.x) / 27, 'yd³');
    add('f3', 'Road base of the integrated approach', sch.app.reduce((s, L) => s + (L.L) * L.h, 0) * face / 27, 'yd³');
    add('ex', 'Excavation of the RSF', g.Br * g.D * (face + 2 * g.x) / 27, 'yd³');
    const gc = d.gc / 1000, vol = st.WD / gc / 27; add('c1', 'Concrete of the strip: footing and end diaphragm', vol, 'yd³');
    const bars = [['botN', 'botS'], ['ftN', 'ftS'], ['topN', 'topS']].reduce((s, [k, z]) => s + d[k] * uw(d[z]), 0) * (st.Ls - 0.5), nst = Math.ceil(st.Ls * 12 / d.stSp) + 1, ntr = Math.ceil(st.Ls * 12 / d.trSp) + 1;
    const rb = bars + nst * d.stLegs * uw(d.stS) * (D.h / 12) + ntr * uw(d.trS) * (d.b - 0.5) + 2 * Math.ceil(st.hd * 12 / d.sfSp) * uw(d.sfS) * (st.Ls - 0.5);
    add('c2', 'Reinforcing steel of the strip', rb, 'lb', 'laps and hooks are not included');
    add('fb', 'Foam board, 2 in, behind the top of the facing', g.La * g.de * 2, 'ft²', 'two layers');
    return q;
  }
  window.GRSLayout = { schedule, limits, quantities };
})();
