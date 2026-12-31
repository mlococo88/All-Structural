/* apps/retaining-wall/block-ui.js — inputs and calculation cards of the prefabricated modular block wall in "Retaining Wall Designer.html"
   (window.RWBlockUI). Classic script. PMBW (2026-12-31). The calculation is block.js with gravity.js; gravity-ui.js makes the tabs and the
   Report from one model and calls the functions below for what is particular to this wall. Loaded before gravity-ui.js, whose formatting
   helpers (RWGravityUI._h) it reads when a card is made. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), h = () => window.RWGravityUI._h, NG = 4, LF = 'lb/ft', MF = 'lb-ft/ft', f3 = x => `${h().N(x, 2)}\\,\\text{ft}^{3}`;
  /* saved only when changed (RWLS_DEF), as the gravity wall's fields. Block type k: courses, width, height, length (in), weight (lb), infill (ft³), setback, centroids (in) */
  const T1 = { n: '5', w: '42', h: '18', L: '48', W: '3000', V: '0', s: '1', xc: '', xi: '' }, T2 = Object.assign({}, T1, { n: '2', w: '28', W: '2000' });
  const DEF = { pmb_ng: '1', pmb_Df: '1', pmb_gi: '110', pmb_gis: '125', pmb_phii: '34', pmb_share: '80', pmb_dm: 'auto', pmb_delta: '15', pmb_top: true,
    pmb_au: '0', pmb_lam: '30', pmb_vmax: '0', pmb_ins: '1', pmb_phit: '0.9', pmb_pad: 'agg', pmb_tp: '6', pmb_pj: '6', pmb_gp: '130', pmb_phip: '38', pmb_muc: '0.6' };
  for (let k = 1; k <= NG; k++) Object.entries(k === 1 ? T1 : T2).forEach(([f, v]) => { DEF[`pmb_${f}${k}`] = v; });
  /* inputs of the other gravity wall that this wall does not use */
  const HIDE_ID = ['fc', 'heel_basis', 'delta_mo'], HIDE_SEC = ['sec-grav', 'sec-gravc', 'sec-gravep', 'sec-ct', 'sec-barrier'];
  const AA = s => 'AASHTO LRFD 10th Ed. ' + s, IBC = 'IBC 2018 §1807.2.3';

  function init() {
    HIDE_ID.forEach(id => { const e = $(id), w = e && e.closest('.ig'); if (w) w.classList.add('mass-only'); });
    { const e = $('hint_heel_basis'), w = $('heel_basis').closest('.ig').previousElementSibling; [e, w].forEach(x => x && x.classList.add('mass-only')); }
    HIDE_SEC.forEach(id => [$(id), document.querySelector(`.sec-hd[data-target="${id}"]`)].forEach(x => x && x.classList.add('mass-only')));
    const b = document.querySelector('.tab-btn[data-tab="footing"]'); if (b) { b.classList.add('mass-only'); const n = b.nextElementSibling; if (n && n.classList.contains('spPopBtn')) n.classList.add('mass-only'); }
    const st = document.createElement('style'); st.textContent = '.rw-pmbt{display:contents}.rw-pmbh{grid-column:1/-1;font-weight:600;font-size:12.5px;padding-top:8px;border-top:1px solid var(--slate-50)}'; document.head.appendChild(st);
  }
  function ui() {
    const show = (id, s) => { const e = $(id); if (e) e.style.display = s ? '' : 'none'; }, val = id => $(id).value, conc = val('pmb_pad') === 'conc';
    for (let k = 2; k <= NG; k++) show('grp_pmb_t' + k, k <= Number(val('pmb_ng')));
    show('grp_pmb_delta', val('pmb_dm') === 'manual'); show('grp_pmb_phip', !conc); show('grp_pmb_muc', conc);
    const L = types({ v: id => (String(val(id)).trim() === '' ? NaN : Number(val(id))), raw: id => String(val(id)).trim() }), e = $('hint_pmb_H'), H = L.reduce((s, q) => s + q.n * q.h, 0) / 12;
    if (e) e.textContent = isFinite(H) ? `Wall height H = ${H.toFixed(2)} ft from the leveling pad, ${L.reduce((s, q) => s + q.n, 0)} courses.` : '';
  }
  const types = q => { const L = [], o = id => (q.raw(id) === '' ? null : q.v(id)); for (let k = 1; k <= Math.min(NG, Number($('pmb_ng').value) || 1); k++) L.push({ n: q.v('pmb_n' + k), w: q.v('pmb_w' + k), h: q.v('pmb_h' + k), L: q.v('pmb_L' + k), W: q.v('pmb_W' + k), V: q.v('pmb_V' + k), s: q.v('pmb_s' + k), xc: o('pmb_xc' + k), xi: o('pmb_xi' + k) }); return L; };
  function inputs(q) {
    const { v, s } = q;
    return { Df: v('pmb_Df'), blk: { G: types(q), gi: v('pmb_gi'), gis: v('pmb_gis'), phii: v('pmb_phii'), share: v('pmb_share'), dm: s('pmb_dm'), delta: v('pmb_delta'), top: $('pmb_top').checked, au: v('pmb_au'), lam: v('pmb_lam'), vmax: v('pmb_vmax'),
      ins: v('pmb_ins'), phit: v('pmb_phit'), pad: s('pmb_pad'), tp: v('pmb_tp'), pj: v('pmb_pj'), gp: v('pmb_gp'), phip: v('pmb_phip'), muc: v('pmb_muc') } };
  }

  /* ---------- input table and assumptions ---------- */
  function rowsIn(r, sec, I) {
    const { N, D0 } = h(), g = r.g, b = g.blk, k = r.blk, inf = b.G.some(q => q.V > 0), one = b.G.length === 1, mid = x => (x == null ? 'middle' : N(x, 2));
    sec('Wall'); I('', 'Wall', g.use === 'existing' ? 'existing' : 'new design'); I('H', 'Wall height, sum of the courses', N(g.H, 2), 'ft'); I('D_{f}', 'Embedment in front, to the bottom of the lowest block', N(g.Df, 2), 'ft'); I('\\gamma_{c}', 'Unit weight of the block concrete', N(g.gc, D0(g.gc)), 'pcf');
    b.G.forEach((q, i) => { sec(one ? 'Blocks' : `Block type ${i + 1}, ${i ? 'on type ' + i : 'at the bottom'}`); I('n', 'Number of courses', N(q.n, 0)); I('w', 'Width, front to back', N(q.w, 2), 'in'); I('h', 'Height', N(q.h, 2), 'in'); I('L', 'Length along the wall', N(q.L, 2), 'in'); I('W', 'Weight of one block', N(q.W, D0(q.W)), 'lb');
      I('V_{i}', 'Volume of infill in one block', N(q.V, 2), 'ft³'); I('s', 'Setback of the next course', N(q.s, 3), 'in'); I('c_{c}', 'Centroid of the concrete, from the front', mid(q.xc), q.xc == null ? '' : 'in'); if (q.V > 0) I('c_{i}', 'Centroid of the infill, from the front', mid(q.xi), q.xi == null ? '' : 'in'); });
    if (inf) { sec('Infill'); I('\\gamma_{i}', 'Unit weight, moist', N(b.gi, D0(b.gi)), 'pcf'); if (r.wet) I('\\gamma_{i,sat}', 'Unit weight, saturated', N(b.gis, D0(b.gis)), 'pcf'); I('\\phi_{i}', 'Friction angle', N(b.phii, 1), 'degrees'); I('', 'Share of the infill that counts against overturning', N(b.share, D0(b.share)), '%'); }
    sec('Joints between the blocks'); I('a_{u}', 'Interface shear at no load (ASTM D6916)', N(b.au, D0(b.au)), LF); I('\\lambda_{u}', 'Interface friction angle (ASTM D6916)', N(b.lam, 1), 'degrees'); I('V_{max}', 'Largest interface shear', b.vmax > 0 ? N(b.vmax, 0) : 'no limit', b.vmax > 0 ? LF : ''); I('a_{0}', 'Toppling edge, set in from the front of the contact', N(b.ins, 2), 'in');
    if (r.isAASHTO) I('\\phi_{\\tau b}', 'Resistance factor, block on block and block on pad', N(b.phit, 2));
    sec('Leveling pad'); I('', 'Material', k.conc ? 'concrete' : 'compacted aggregate'); I('t_{p}', 'Thickness', N(b.tp, 2), 'in'); I('p', 'Projection past the lowest block, front and back', N(b.pj, 2), 'in'); I('\\gamma_{p}', 'Unit weight', N(b.gp, D0(b.gp)), 'pcf'); if (k.conc) I('\\mu_{c}', 'Friction coefficient, block on concrete', N(b.muc, 2)); else I('\\phi_{p}', 'Friction angle of the aggregate', N(b.phip, 1), 'degrees');
  }
  function asm(r) {
    const { N, D0 } = h(), g = r.g, b = g.blk, k = r.blk, A = r.isAASHTO, S = A ? r.lr : r.st, inf = b.G.some(q => q.V > 0), step = !window.RWBlock.uniform(k, 0), mul = b.G.length > 1;
    return [
      'The wall is a gravity wall of dry-stacked precast concrete blocks without soil reinforcement. The analysis is for one foot of a long wall. The backfill grade starts at the back edge of the top block.',
      'Coulomb active pressure acts on the straight plane from the bottom back corner of the lowest block to the top back corner of the top block (AASHTO LRFD 10th Ed. Art. 3.11.5.9). At a joint the plane starts at the back of the course above it. The soil between the blocks and that plane counts as weight. Soil on the steps behind the plane is left out (conservative).',
      { auto: `Wall friction is δ = 0.5φ_f where the courses above the section have one width and δ = 0.75φ_f where their width changes (Table C3.11.5.9-1).${step ? '' : ' This wall has one width.'}`, half: 'Wall friction is taken as δ = 0.5φ_f at every section, as chosen in the inputs.', tq: 'Wall friction is taken as δ = 0.75φ_f at every section, as chosen in the inputs (Table C3.11.5.9-1 gives it for stepped modules).', zero: 'Wall friction is neglected, as chosen in the inputs.', manual: `Wall friction is δ = ${N(b.delta, 1)}° at every section, as entered.` }[b.dm],
      'Surcharge, water and seismic pressures act on the same plane as the earth pressure and keep their vertical part.' + (b.top ? ' The surcharge also acts on the top block; that part is left out where it helps.' : ' No surcharge is taken on the top block.'),
      inf ? `${N(b.share, D0(b.share))} % of the infill inside the blocks counts against overturning and in the eccentricity${b.share === 80 ? ' (Art. 11.11.4.4)' : ', as entered (Art. 11.11.4.4 gives 80 %)'}. Sliding and bearing use its full weight. The soil on the steps counts in full.` : null,
      'The backfill friction angle is also used for the soil under the leveling pad. Confirm it represents the foundation soil.',
      `Two planes are checked for sliding at the base: the blocks on the leveling pad, and the pad on the soil, where the friction chosen for the base on soil is used and the weight of the pad is added. ${k.conc ? 'Infill on the concrete pad takes 0.8 tan φ_i.' : 'Precast concrete on the aggregate takes 0.8 tan φ_p, and infill on it the lower of tan φ_p and tan φ_i (Art. 10.6.3.4).'}`,
      `Bearing is checked at the bottom of the leveling pad. The load spreads ${k.conc ? 'one horizontal to one vertical through the concrete' : 'one horizontal to two vertical through the aggregate'}, but not past the pad. The moment there includes the horizontal load times the pad thickness. Earth and passive pressure on the edge of the pad are neglected.`,
      g.passive ? `Passive pressure in front counts in sliding${A ? '' : ' and overturning'} at the base. The soil in front must stay in place. It is neglected at the joints.` : 'Passive pressure in front is neglected.',
      A ? 'Strength I is checked with maximum and minimum permanent load factors (Tables 3.4.1-1, 3.4.1-2). The vertical part of the earth thrust takes the same factor as the horizontal part in both, as one force.' : 'IBC 2018 has no rules for this type of wall. The AASHTO method of analysis is used with service loads and the factors of safety of §1807.2.3. Surcharge on the top block and live or snow reactions are left out of the resistance. Bearing and eccentricity are checked with and without them, and the larger result is used.',
      `Every joint between courses is checked for sliding and ${A ? 'eccentricity (Art. 11.11.4.1)' : 'overturning'}. The contact width is the overlap of the two courses, less the distance the toppling edge is set in at the front.${A ? ' The eccentricity limit is 0.45 of the contact width, as for a base on rock (Art. 11.6.3.3)' + (r.jt.EX ? ', and in the Extreme Event ' + N(r.jt.EX.kE, 3) + ' of it' : '') + '.' : ' The factors of safety are those of the base, 1.5' + (g.kh > 0 ? ' and 1.1 with earthquake' : '') + '.'}`,
      'Interface shear between the blocks is a_u + N tan λ_u, from the manufacturer\'s ASTM D6916 tests.' + (A ? '' : ' It is used as an ultimate value with the factor of safety.'),
      r.wet ? 'Below the water level the full weight of the blocks and the infill acts, with uplift on the base and in the joints.' : null,
      g.kh > 0 ? (A ? 'Extreme Event I combines P_AE at a third of the height with the inertia of the blocks, the infill and the soil in front of the plane (Art. 11.6.5.1). The vertical part of P_AE is kept, because the plane is inclined.' : 'The seismic load E is the Mononobe-Okabe increment at 0.6 of the height plus the full inertia of the blocks, the infill and the soil in front of the plane. Service checks use 0.7E.') + (g.kv ? ' k_v acts upward on these weights as well as in P_AE.' : '') : null,
      'Block strength, lifting and handling, frost, drainage, global stability and settlement are not checked. A barrier, a railing or a vehicle collision is not included.',
      g.use === 'existing' ? 'Existing wall: the criteria are those for new design. Use measured dimensions and block data.' : null
    ].filter(Boolean);
  }

  /* ---------- loads ---------- */
  const stepB = r => { const { u } = h(), q = r.g.blk.G[0]; return { id: 'B', label: 'Base width, the width of the lowest block', sym: 'B', eq: 'w_{1}', sub: `\\frac{${u(q.w, 2, 'in')}}{12\\,\\text{in/ft}}`, value: r.B, unit: 'ft', d: 3 }; };
  function stepD(r, p, px) {
    if (!r.blk) return null; const { dg } = h(), m = r.g.blk.dm, f = m === 'manual' ? null : m === 'zero' ? 0 : p.dl / r.g.phi;
    return { id: px + 'dl', label: 'Wall friction' + (m === 'auto' ? (f < 0.6 ? ', one block width' : ', the block width changes') : m === 'manual' ? ', as entered' : ', as chosen in the inputs'), sym: '\\delta', eq: f ? `${f}\\phi_{f}` : '', sub: f ? `${f}(${dg(r.g.phi)})` : '', value: p.dl, unit: 'degrees', d: 2, ref: m === 'auto' ? AA('Table C3.11.5.9-1') : '' };
  }
  /* the soil in front of the pressure plane, course by course, for the part above joint j */
  function soilTable(r, p, j) {
    const { N, cellN } = h(), L = window.RWBlock.soilOn(r.g, r.blk, j, p.w * Math.PI / 180, r.yw), rows = []; if (!L.length) return null;
    L.forEach(o => [[o.up, ''], [o.dn, ', below water']].forEach(([q, t]) => { if (q) rows.push([o, q, t]); })); const s = i => rows.reduce((a, [, q]) => a + q[0] * (i ? q[1] : 1), 0);
    return { type: 'table', wide: true, caption: `Soil between the blocks and the pressure plane${j ? ' above joint ' + j : ''}, per foot of wall`, head: ['Course', 'd_1 (ft)', 'd_2 (ft)', 'Area (ft²)', 'W (lb/ft)', 'x (ft)', 'W·x (lb-ft/ft)'],
      rows: rows.map(([o, q, t]) => [String(o.i + 1) + t, cellN(N(o.d1, 3)), cellN(N(o.d2, 3)), cellN(N(o.A, 3)), cellN(N(q[0], 0)), cellN(N(q[1], 3)), cellN(N(q[0] * q[1], 0))]).concat([{ cells: ['Sum', cellN(''), cellN(''), cellN(''), cellN(N(s(0), 0)), cellN(''), cellN(N(s(1), 0))], cls: 'gov', k: 'tot' }]) };
  }
  function courses(r) {
    const { N, D0, u, pu, steps, where, cellN } = h(), g = r.g, b = g.blk, k = r.blk, inf = b.G.some(q => q.V > 0), sm = f => k.C.reduce((s, c) => s + f(c), 0), many = b.G.length > 1, sf = i => (many ? `, block type ${i + 1}` : '');
    const st = b.G.flatMap((q, i) => [
      { id: 'Wc' + i, label: 'Weight of a course per foot of wall' + sf(i), sym: 'W_{c}', eq: '\\frac{W}{L}', sub: `\\frac{${pu(q.W, D0(q.W), 'lb')}(12\\,\\text{in/ft})}{${u(q.L, 2, 'in')}}`, value: q.W * 12 / q.L, unit: LF, d: 1 },
      q.V > 0 ? { id: 'Wi' + i, label: 'Weight of its infill' + sf(i), sym: 'W_{i}', eq: '\\frac{\\gamma_{i}V_{i}}{L}', sub: `\\frac{${pu(b.gi, D0(b.gi), 'pcf')}(${f3(q.V)})(12\\,\\text{in/ft})}{${u(q.L, 2, 'in')}}`, value: q.V * b.gi * 12 / q.L, unit: LF, d: 1 } : null]);
    st.push({ id: 'H', label: 'Wall height', sym: 'H', eq: '\\sum n h', sub: `\\frac{${b.G.map(q => `${N(q.n, 0)}${pu(q.h, 2, 'in')}`).join(' + ')}}{12\\,\\text{in/ft}}`, value: k.H, unit: 'ft', d: 3 });
    const S = k.C.slice(0, -1).map(c => b.G[c.t].s), up = S.some(x => x > 0), g1 = b.G.map((q, i) => [k.C.slice(0, -1).filter(c => c.t === i).length, q.s]).filter(([n, s]) => n && s);
    st.push({ id: 'xT', label: 'Back of the top block, from the front of the lowest block', sym: 'x_{T}', eq: '\\sum s + w_{top}', sub: `\\frac{${(up ? g1.map(([n, s]) => `${n}${pu(s, 3, 'in')}`).join(' + ') + ' + ' : '') + u(b.G[k.top.t].w, 2, 'in')}}{12\\,\\text{in/ft}}`, value: r.G.xT, unit: 'ft', d: 3 });
    const sw = sm(c => c.Wc), si = sm(c => c.Wi), rows = k.C.map((c, i) => [String(i + 1), many ? String(c.t + 1) : null, cellN(N(c.y, 2)), cellN(N(c.w, 3)), cellN(N(c.xf, 3)), cellN(N(c.Wc, 1)), cellN(N(c.xc, 3)), cellN(N(c.Wc * c.xc, 0)), ...(inf ? [cellN(N(c.Wi, 1)), cellN(N(c.xi, 3)), cellN(N(c.Wi * c.xi, 0))] : [])].filter(x => x != null));
    const head = ['Course', many ? 'Type' : null, 'Bottom y (ft)', 'Width (ft)', 'Front x (ft)', 'W_c (lb/ft)', 'x_c (ft)', 'W_c·x_c (lb-ft/ft)', ...(inf ? ['W_i (lb/ft)', 'x_i (ft)', 'W_i·x_i (lb-ft/ft)'] : [])].filter(Boolean), tot = ['Sum', many ? '' : null, cellN(''), cellN(''), cellN(''), cellN(N(sw, 0)), cellN(N(sm(c => c.Wc * c.xc) / sw, 3)), cellN(N(sm(c => c.Wc * c.xc), 0)), ...(inf ? [cellN(N(si, 0)), cellN(N(sm(c => c.Wi * c.xi) / si, 3)), cellN(N(sm(c => c.Wi * c.xi), 0))] : [])].filter(x => x != null);
    return [{ id: 'crs', title: 'Courses and their weights', items: [steps(st), where([['W', 'the weight of one block'], ['L', 'its length along the wall'], inf ? ['\\gamma_{i}', 'the unit weight of the infill'] : null, inf ? ['V_{i}', 'the volume of infill in one block'] : null, ['n', 'the number of courses of a type'], ['h', 'the height of a course'], ['s', 'the setback of a course from the one below'], ['w_{top}', 'the width of the top block']]),
      { type: 'table', wide: true, caption: 'Courses from the bottom up, per foot of wall', head, rows: rows.concat([{ cells: tot, cls: 'gov', k: 'tot' }]) }, soilTable(r, r.base, 0),
      { type: 'note', text: 'x is measured from the front of the lowest block, y from the top of the leveling pad. In the row of sums, x is the centroid of the column.' + (soilTable(r, r.base, 0) ? ' $d_{1}$ and $d_{2}$ are the distances from the back of the course to the pressure plane at its bottom and top; a negative value means the plane passes through the block.' : '') + (r.wet && inf ? ' The infill below the water is heavier than in this table; the table of loads has its saturated weight.' : '') }].filter(Boolean) }];
  }
  const sumsNote = () => ({ type: 'note', text: 'Overturning and eccentricity are taken at the bottom of the lowest block, about its front edge, with the part of the infill that is effective against overturning. Bearing is taken at the bottom of the leveling pad, about the front of the bearing width, with all the infill and the pad.' });

  function padCard(r) {
    const { N, D0, u, pu, dg, steps, where } = h(), g = r.g, b = g.blk, k = r.blk, q = b.G[0], L = q.L, inf = q.V > 0, cv = q.W / g.gc, side = k.spr * 12, st = [];
    if (inf) st.push({ id: 'Vc', label: 'Concrete in the lowest block', sym: 'V_{c}', eq: '\\frac{W}{\\gamma_{c}}', sub: `\\frac{${u(q.W, D0(q.W), 'lb')}}{${u(g.gc, D0(g.gc), 'pcf')}}`, value: cv, unit: 'ft^{3}', d: 2 }, { id: 'v', label: 'Share of infill in the area on the pad', sym: 'v_{i}', eq: '\\frac{V_{i}}{V_{i} + V_{c}}', sub: `\\frac{${f3(q.V)}}{${f3(q.V)} + ${f3(cv)}}`, value: k.v, d: 3 });
    st.push(k.conc ? { id: 'mc', label: 'Friction, precast concrete on the concrete pad, as entered', sym: '\\mu_{c}', value: k.mc, d: 3 } : { id: 'mc', label: 'Friction, precast concrete on the aggregate', sym: '\\mu_{c}', eq: '0.8\\tan\\phi_{p}', sub: `0.8\\tan ${dg(b.phip)}`, value: k.mc, d: 4, ref: AA('Art. 10.6.3.4') });
    if (inf) { const a = Math.min(b.phip, b.phii); st.push(k.conc ? { id: 'mi', label: 'Friction, infill on the concrete pad', sym: '\\mu_{i}', eq: '0.8\\tan\\phi_{i}', sub: `0.8\\tan ${dg(b.phii)}`, value: k.mi, d: 4, ref: AA('Art. 10.6.3.4') } : { id: 'mi', label: 'Friction, infill on the aggregate: the lower of the two angles', sym: '\\mu_{i}', eq: `\\tan\\phi_{${b.phip <= b.phii ? 'p' : 'i'}}`, sub: `\\tan ${dg(a)}`, value: k.mi, d: 4, ref: AA('Art. 10.6.3.4') }); }
    st.push({ id: 'mb', label: 'Friction coefficient of the blocks on the pad' + (inf ? ', by the shares of area' : ''), sym: '\\mu_{b}', eq: inf ? 'v_{i}\\mu_{i} + (1 \\minus v_{i})\\mu_{c}' : '\\mu_{c}', sub: inf ? `(${N(k.v, 3)})(${N(k.mi, 4)}) + (1 \\minus ${N(k.v, 3)})(${N(k.mc, 4)})` : '', value: k.mub, d: 4 });
    if (k.tp > 0) st.push({ id: 'sp', label: 'Spread of the load through the pad on each side, not more than the projection', sym: 's_{p}', eq: `\\min(${k.conc ? 't_{p}' : '\\frac{t_{p}}{2}'},\\,p)`, sub: `\\min(${k.conc ? u(b.tp, 2, 'in') : `\\frac{${u(b.tp, 2, 'in')}}{2}`},\\,${u(b.pj, 2, 'in')})`, value: side, unit: 'in', d: 2 },
      { id: 'Bp', label: 'Bearing width at the bottom of the pad', sym: 'B_{p}', eq: 'B + 2s_{p}', sub: `${u(r.B, 3, 'ft')} + \\frac{2${pu(side, 2, 'in')}}{12\\,\\text{in/ft}}`, value: k.Bb, unit: 'ft', d: 3 }, { id: 'Wp', label: 'Weight of the pad on that width', sym: 'W_{p}', eq: '\\gamma_{p}t_{p}B_{p}', sub: `\\frac{${pu(b.gp, D0(b.gp), 'pcf')}${pu(b.tp, 2, 'in')}${pu(k.Bb, 3, 'ft')}}{12\\,\\text{in/ft}}`, value: k.Wp, unit: LF, d: 1 });
    else st.push({ id: 'Bp', label: 'Bearing width: there is no pad', sym: 'B_{p}', eq: 'B', value: k.Bb, unit: 'ft', d: 3 });
    return { id: 'pad', title: 'Leveling pad: friction and bearing width', ref: AA('Art. 10.6.3.4, 11.11.4.2'), items: [steps(st), where([k.conc ? null : ['\\phi_{p}', 'the friction angle of the aggregate'], inf ? ['\\phi_{i}', 'the friction angle of the infill'] : null, inf ? ['\\gamma_{c}', 'the unit weight of the block concrete'] : null, k.tp > 0 ? ['t_{p}', 'the thickness of the pad'] : null, k.tp > 0 ? ['p', 'its projection past the lowest block'] : null, k.tp > 0 ? ['\\gamma_{p}', 'its unit weight'] : null])] };
  }

  /* ---------- joints between the courses ---------- */
  function jointCards(r, X) {
    const { N, D0, u, pu, su, dg, steps, where, cellN, sumTable } = h(), g = r.g, b = g.blk, J = r.jt, A = r.isAASHTO, z = q => N(g.H - q.y, 2), seis = !!J.SX, out = [], cap = t => t[0].toUpperCase() + t.slice(1);
    if (!J.rows.length) return [{ id: 'jsum', title: 'Joints between the courses', items: [{ type: 'note', text: 'The wall has one course, so there is no joint to check.' }] }];
    const top = (o, f, ext) => o.cs.filter(q => q.ext === ext).reduce((x, y) => (!x || y[f] > x[f] ? y : x), null), dc = v => cellN(isFinite(v) ? N(v, 2) : 'unstable'), fsT = v => (isFinite(v) ? N(v, 2) : 'no load');
    const rowsOf = (f, mk) => J.rows.flatMap(o => [false, true].filter(E => !E || seis).map(E => { const q = top(o, f, E); return { cells: [String(o.J.j), cellN(z(o.J)), cellN(N(o.J.b, 3)), cap(q.k), ...mk(q), dc(q[f])], cls: q[f] > 1 + 1e-9 ? 'gov' : '' }; }));
    out.push({ id: 'jsum', title: 'All joints', ref: A ? AA('Art. 11.11.4.1') : IBC, items: [
      { type: 'table', wide: true, caption: 'Sliding at each joint, the governing combination', head: ['Joint', 'Below top (ft)', 'b (ft)', 'Combination', 'ΣV (lb/ft)', 'ΣH (lb/ft)', ...(A ? ['φ_τb·V_n (lb/ft)'] : ['V_n (lb/ft)', 'FS']), 'D/C'], rows: rowsOf('dS', q => (A ? [cellN(N(q.c.V, 0)), cellN(N(q.c.H, 0)), cellN(N(q.R, 0))] : [cellN(N(q.c.V, 0)), cellN(N(q.dr.H, 0)), cellN(N(q.vn, 0)), cellN(fsT(q.fs))])) },
      { type: 'table', wide: true, caption: (A ? 'Eccentricity' : 'Overturning') + ' at each joint, the governing combination', head: ['Joint', 'Below top (ft)', 'b (ft)', 'Combination', ...(A ? ['x̄ (ft)', 'e (ft)', 'Limit (ft)'] : ['M_r (lb-ft/ft)', 'M_o (lb-ft/ft)', 'FS']), 'D/C'], rows: rowsOf('dE', q => (A ? [cellN(N(q.co.xR, 3)), cellN(N(q.e, 3)), cellN(N(q.lim, 3))] : [cellN(N(q.co.Mv, 0)), cellN(N(q.dr.Mo, 0)), cellN(fsT(q.fo))])) },
      { type: 'note', text: 'Joint 1 is on top of the lowest course. b is the contact width from the toppling edge to the back of the contact. The governing joints are worked below; the others follow the same steps.' }] });
    const V = [['jS', J.S, 0], ['jE', J.E, 1], ['jSX', J.SX, 0], ['jEX', J.EX, 1]].filter(x => x[1]), seen = [];
    V.forEach(([, q]) => { if (!seen.includes(q.J.j)) seen.push(q.J.j); });
    seen.sort((x, y) => x - y).forEach(j => { const o = J.rows[j - 1], p = o.p, Jt = o.J, up = r.blk.C[j], lo = r.blk.C[j - 1];
      out.push({ id: 'jl' + j, title: `Loads above joint ${j}, ${z(Jt)} ft below the top`, ref: AA('Art. 3.11.5.9'), items: [steps([
        { id: 'jx0', label: 'Toppling edge: the front of the contact, set in', sym: 'x_{0}', eq: '\\max(x_{f},\\,x_{f,below}) + a_{0}', sub: `\\max(${u(up.xf, 3, 'ft')},\\,${u(lo.xf, 3, 'ft')}) + \\frac{${u(b.ins, 2, 'in')}}{12\\,\\text{in/ft}}`, value: Jt.x0, unit: 'ft', d: 3 },
        { id: 'jx1', label: 'Back of the contact', sym: 'x_{1}', eq: '\\min(x_{B},\\,x_{B,below})', sub: `\\min(${u(up.xb, 3, 'ft')},\\,${u(lo.xb, 3, 'ft')})`, value: Jt.x1, unit: 'ft', d: 3 },
        { id: 'jb', label: 'Contact width', sym: 'b', eq: 'x_{1} \\minus x_{0}', sub: `${u(Jt.x1, 3, 'ft')} \\minus ${u(Jt.x0, 3, 'ft')}`, value: Jt.b, unit: 'ft', d: 3 }, stepD(r, p, 'j'), ...X.latA(p, 'j'), ...X.latB(p, 'j', Jt.b), ...X.latE(p, 'j')]),
      where([['x_{f}', 'the front of the course above the joint'], ['x_{B}', 'its back'], ['x_{f,below},\\,x_{B,below}', 'the front and back of the course under the joint'], ['a_{0}', 'the distance the toppling edge is set in'], ['x_{T}', 'the back of the top block'], ['H', 'here the height of the wall above the joint'], ['i', 'the inclination of the thrust from horizontal, δ + ω']]), soilTable(r, p, j)].filter(Boolean) }); });
    const more = q => ({ type: 'note', text: `The loads above joint ${q.J.j} are worked in the card Loads above joint ${q.J.j}. x is measured from the toppling edge and y from the joint.` }), at = q => `joint ${q.J.j}, ${q.ext && A ? 'Extreme Event I' : q.k}`, lb = q => 'Load by load' + (q.ext && A ? ': ' + q.k : '');
    V.forEach(([id, q, e]) => { const c = q.c, ext = q.ext, EV = Math.max(0, c.V), two = !A && Math.abs(q.dr.Mo - c.Mo) > 1e-6;   // the loads that drive are listed apart only where they differ (0.7E)
      if (!e) { const vs = [{ id: 'Vn', label: 'Interface shear resistance', sym: 'V_{n}', eq: b.vmax > 0 ? '\\min(a_{u} + \\sum V\\tan\\lambda_{u},\\,V_{max})' : 'a_{u} + \\sum V\\tan\\lambda_{u}', sub: (t => (b.vmax > 0 ? `\\min(${t},\\,${u(b.vmax, 0, LF)})` : t))(`${u(b.au, D0(b.au), LF)} + ${pu(EV, 0, LF)}\\tan ${dg(b.lam)}`), value: q.vn, unit: LF, d: 0, ref: 'ASTM D6916' }];
        if (A) vs.push({ id: 'VR', label: 'Factored resistance', sym: 'V_{R}', eq: '\\phi V_{n}', sub: `(${N(q.phi, 2)})${pu(q.vn, 0, LF)}`, value: q.R, unit: LF, d: 0 }, X.chkS('jSc', 'Factored horizontal load against the resistance', '\\sum H', 'V_{R}', u(c.H, 0, LF), u(q.R, 0, LF), q.dS, 'no resistance'));
        else vs.push({ id: 'jFS', label: `Factor of safety, at least ${q.req}`, sym: 'FS', eq: '\\frac{V_{n}}{\\sum H}', sub: `\\frac{${u(q.vn, 0, LF)}}{${u(q.dr.H, 0, LF)}}`, value: isFinite(q.fs) ? q.fs : 'no lateral load', d: 2, ok: q.dS <= 1 + 1e-9, ratio: false });
        out.push({ id, title: `Sliding, ${at(q)}`, ref: A ? AA('Art. 11.11.4.1') : IBC, items: [more(q), two ? sumTable('Load by load: horizontal load', q.dr, q.J.x0, q.p.yc) : null, sumTable(A ? lb(q) : 'Load by load: vertical load that resists, without surcharge on the top block, live and snow', c, q.J.x0, q.p.yc), steps(vs),
          where([['a_{u}', 'the interface shear at no load'], ['\\lambda_{u}', 'the interface friction angle'], ['\\sum V', 'the vertical load on the joint'], A ? ['\\phi', ext ? '1.0 in the extreme event' : `${N(b.phit, 2)}, the resistance factor for block on block`] : null])].filter(Boolean) }); return; }
      const o = q.co, w = A ? [['M_{r}', 'the moment of the vertical loads about the toppling edge'], ['M_{o}', 'the overturning moment'], ['b', 'the contact width']] : [['M_{r}', 'the moment of the vertical loads about the toppling edge, without surcharge on the top block, live and snow'], ['M_{o}', 'the overturning moment of all the loads']];
      const vs = A ? [{ id: 'jxb', label: 'Resultant, distance from the toppling edge', sym: '\\bar{x}', eq: '\\frac{M_{r} \\minus M_{o}}{\\sum V}', sub: `\\frac{${u(o.Mv, 0, MF)} \\minus ${u(o.Mo, 0, MF)}}{${u(o.V, 0, LF)}}`, value: o.xR, unit: 'ft', d: 3 }, { id: 'je', label: 'Eccentricity from the middle of the contact', sym: 'e', eq: '\\frac{b}{2} \\minus \\bar{x}', sub: `\\frac{${u(q.J.b, 3, 'ft')}}{2} \\minus ${su(o.xR, 3, 'ft')}`, value: q.e, unit: 'ft', d: 3 },
        ext ? { id: 'jl', label: 'Limit of the eccentricity', sym: 'e_{lim}', eq: '(\\frac{1}{3} + (0.4 \\minus \\frac{1}{3})\\gamma_{EQ})b', sub: `(\\frac{1}{3} + (0.4 \\minus \\frac{1}{3})(${N(r.lr.gq || 0, 2)}))${pu(q.J.b, 3, 'ft')}`, value: q.lim, unit: 'ft', d: 3, ref: AA('Art. 11.6.5.1') } : { id: 'jl', label: 'Limit of the eccentricity', sym: 'e_{lim}', eq: '0.45b', sub: `0.45${pu(q.J.b, 3, 'ft')}`, value: q.lim, unit: 'ft', d: 3, ref: AA('Art. 11.6.3.3') }, X.chkS('jec', 'Eccentricity against its limit', '|e|', 'e_{lim}', u(Math.abs(q.e), 3, 'ft'), u(q.lim, 3, 'ft'), q.dE)]
        : [{ id: 'jFO', label: `Factor of safety, at least ${q.req}`, sym: 'FS', eq: '\\frac{M_{r}}{M_{o}}', sub: `\\frac{${u(o.Mv, 0, MF)}}{${u(q.dr.Mo, 0, MF)}}`, value: isFinite(q.fo) ? q.fo : 'no overturning moment', d: 2, ok: q.dE <= 1 + 1e-9, ratio: false }];
      out.push({ id, title: `${A ? 'Eccentricity' : 'Overturning'}, ${at(q)}`, ref: A ? AA('Art. 11.11.4.1') : IBC, items: [more(q), two ? sumTable('Load by load: overturning', q.dr, q.J.x0, q.p.yc) : null, sumTable(lb(q) + ', with the infill effective against overturning' + (A ? '' : ', without surcharge on the top block, live and snow'), o, q.J.x0, q.p.yc), steps(vs), where(w)].filter(Boolean) }); });
    return out;
  }
  window.RWBlockUI = { DEF, init, ui, inputs, rowsIn, asm, stepB, stepD, courses, sumsNote, padCard, jointCards };
})();
