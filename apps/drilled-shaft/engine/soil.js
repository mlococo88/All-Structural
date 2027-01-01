/* apps/drilled-shaft/engine/soil.js — the ground along the shaft and its unit resistances (window.DSSoil). No DOM. Created 2027-01-01.
     prep(P) -> { P, z0, zt, sv(z) effective stress before scour (ksf), lay(z), D(z), cased(z), cuts }   depths in ft below the ground surface, z0 = top of the shaft (negative above ground)
     profile(R, ls) -> { ls, zg (scoured ground), S: [slice], T (tip), steps }   ls: 'str' (strength and service scour) | 'ext' (Extreme Event scour, liquefied layers)
     slice: { z1, z2, zm, D, la, j (layer), f (ksf), A (ft2), Rn (kip, 0 when not counted), off (why it is not counted), kind, steps }
   AASHTO LRFD 10th Ed. Art. 10.8.3.5 by the methods of FHWA-NHI-18-024 (GEC 10, 2018); cohesive IGM by FHWA-NHI-10-016 (GEC 10, 2010). */
(function () {
  'use strict';
  const PA = 2.12, GW = 0.0624, A10 = 'AASHTO LRFD 10th Ed. ', SS = () => window.SharedSteps, n = (x, d) => SS().n(x, d), rad = d => d * Math.PI / 180;
  const KIND = { clay: 'clay', sand: 'sand', gravel: 'sand', igm: 'igm', rock: 'rock', none: 'none' };

  function prep(P) {
    const g = P.geom, L = P.layers, z0 = -g.stick, zt = z0 + g.L, zw = g.zw, below = z => zw != null && z > zw;
    const lay = z => { let j = 0; while (j + 1 < L.length && L[j + 1].top <= z + 1e-9) j++; return j; };
    const cuts = [0, ...L.slice(1).map(l => l.top)].concat(zw != null && zw > 0 ? [zw] : []).sort((a, b) => a - b);
    /* effective vertical stress, ksf: total less hydrostatic pressure; water above the ground adds the same to both */
    const sv = z => { let s = 0; for (let i = 0; i < cuts.length && cuts[i] < z; i++) { const a = cuts[i], b = Math.min(z, i + 1 < cuts.length ? cuts[i + 1] : Infinity), m = (a + Math.min(b, a + 1)) / 2, c = L[lay((a + b) / 2)]; s += (c.g / 1000 - (below(m) ? GW : 0)) * (b - a); } return s; };
    const D = z => (P.sock.on && z >= P.sock.z - 1e-9 ? P.sock.D : g.D), zc = P.cas.on ? z0 + P.cas.L : -Infinity;
    return { P, z0, zt, zw, zc, sv, lay, D, below };
  }

  /* ---------- correlations ---------- */
  const lin = (T, x, i) => { if (x <= T[0][0]) return T[0][i]; for (let k = 1; k < T.length; k++) if (x <= T[k][0]) { const a = T[k - 1], b = T[k]; return a[i] + (b[i] - a[i]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][i]; };
  /* joint factor of the socket wall by RQD (Table 10.8.3.5.4b-1): closed and open joints */
  const JOINT = [[20, 0.45, 0.45], [30, 0.5, 0.5], [50, 0.6, 0.55], [70, 0.85, 0.55], [100, 1, 0.85]], jointF = l => lin(JOINT, l.rqd, l.open ? 2 : 1);
  /* alpha of cohesive IGM by q_u (MPa) at a concrete pressure of 1, 2 and 3 atmospheres, interface angle 30 deg (read from FHWA-NHI-10-016 Fig. 13-9) */
  const IGM = [[0.5, 0.203, 0.333, 0.446], [0.62, 0.183, 0.297, 0.396], [0.75, 0.167, 0.269, 0.356], [0.9, 0.153, 0.245, 0.321], [1.06, 0.141, 0.225, 0.293], [1.25, 0.13, 0.206, 0.267], [1.45, 0.121, 0.19, 0.246], [1.88, 0.107, 0.166, 0.213], [2.05, 0.102, 0.159, 0.203], [2.5, 0.094, 0.144, 0.182], [3.05, 0.085, 0.13, 0.163], [3.5, 0.08, 0.121, 0.15], [4.05, 0.074, 0.112, 0.138], [4.5, 0.071, 0.105, 0.131], [5, 0.067, 0.1, 0.123]];
  const igmAlpha = (qu, r) => { const q = qu / 20.885, a = [0, 1, 2, 3].map(i => (i ? lin(IGM, q, i) : 0)), x = Math.max(0, Math.min(3, r)), i = Math.min(2, Math.floor(x)); return a[i] + (a[i + 1] - a[i]) * (x - i); };
  const CN = sv => Math.min(2, 0.77 * Math.log10(40 / sv)), phiOf = N1 => 27.5 + 9.2 * Math.log10(N1);
  /* friction angle of a sand layer at a depth: entered, or from N1_60 at the effective stress before scour */
  const phiAt = (R, l, z) => (l.phi != null ? l.phi : phiOf(CN(Math.max(0.05, R.sv(z))) * Math.max(1, l.N)));
  /* rock mass modulus, ksi: entered; rock by GSI (Table 10.4.6.5-1); IGM 150 q_u (the decomposed rock of FHWA-NHI-18-024 Sec. 9.3.3.4.4) */
  const Em = l => { if (l.Em != null) return l.Em; if (l.type === 'igm') return 150 * l.qu / 144; const q = l.qu / 20.885, e = Math.pow(10, (l.gsi - 10) / 40); return (q <= 100 ? Math.sqrt(q / 100) : 1) * e * 145.04; };

  /* ---------- unit side resistance of one slice ---------- */
  function side(R, s, zg, w) {
    const P = R.P, l = s.la, zm = s.zm, sv0 = R.sv(zm), svp = Math.max(0, sv0 - R.sv(zg)), add = o => w.add(o), scr = zg > 0;
    if (l.type === 'clay') {
      const r = l.su / PA, al = l.al != null ? l.al : r <= 1.5 ? 0.55 : Math.max(0.45, 0.55 - 0.1 * (r - 1.5));
      add({ id: 'al', label: 'Adhesion factor', sym: '\\alpha', eq: l.al != null ? '' : r <= 1.5 ? '0.55' : '0.55 - 0.1(S_{u}/p_{a} - 1.5)', sub: l.al != null || r <= 1.5 ? '' : `0.55 - 0.1(${n(l.su)}/2.12 - 1.5)`, value: al, d: 3, ref: l.al != null ? 'entered' : A10 + 'Eq. 10.8.3.5.1b-2', note: l.al != null ? '' : `S_u/p_a = ${n(l.su)}/2.12 = ${n(r)}.` });
      s.al = al; return add({ id: 'f', label: 'Unit side resistance', sym: 'q_{s}', eq: '\\alpha S_{u}', sub: `${n(al, 3)}(${n(l.su)})`, value: al * l.su, unit: 'ksf', d: 3, ref: A10 + 'Eq. 10.8.3.5.1b-1' });
    }
    if (l.type === 'sand' || l.type === 'gravel') {
      add({ id: 'sv', label: `Effective vertical stress at the middle${scr ? ', before scour' : ''}`, sym: '\\sigma^{\\prime}_{v}', eq: '\\sum \\gamma z - u', value: sv0, unit: 'ksf', d: 3, note: `At a depth of ${n(zm)} ft.` });
      if (scr) add({ id: 'svs', label: 'The same after scour', sym: '\\sigma^{\\prime}_{v,s}', eq: '\\sigma^{\\prime}_{v} - \\sigma^{\\prime}_{v,scour}', sub: `${n(sv0, 3)} - ${n(R.sv(zg), 3)}`, value: svp, unit: 'ksf', d: 3, note: 'General scour: the soil above the scour depth is gone over the whole site.' });
      const cn = CN(sv0), N1 = cn * l.N; let ph = l.phi;
      if (ph == null) { add({ id: 'N1', label: 'Blow count corrected for overburden', sym: 'N1_{60}', eq: 'C_{N}N_{60}', sub: `${n(cn)}(${n(l.N, 0)})`, value: N1, d: 1, ref: A10 + 'Art. 10.4.6.2.4', note: 'C_N is 0.77 times the log of 40 over the effective stress in ksf, at most 2.0.' }); ph = add({ id: 'ph', label: 'Friction angle', sym: '\\phi^{\\prime}_{f}', eq: '27.5 + 9.2\\,\\text{log}(N1_{60})', sub: `27.5 + 9.2\\,\\text{log}(${n(N1, 1)})`, value: phiOf(N1), unit: '°', d: 1, ref: A10 + 'Eq. 10.8.3.5.2b-3' }); }
      const gr = l.type === 'gravel', m = l.silty ? 0.8 : 0.6, sp = PA * (gr ? 0.15 * l.N : 0.47 * Math.pow(l.N, m));
      add({ id: 'sp', label: 'Preconsolidation stress', sym: '\\sigma^{\\prime}_{p}', eq: gr ? '0.15N_{60}p_{a}' : `0.47(N_{60})^{m}p_{a}`, sub: gr ? `0.15(${n(l.N, 0)})(2.12)` : `0.47(${n(l.N, 0)})^{${m}}(2.12)`, value: sp, unit: 'ksf', d: 2, ref: A10 + `Eq. 10.8.3.5.2b-${gr ? 5 : 4}` });
      const sb = R.sv(Math.max(zm, 7.5)), sn = Math.sin(rad(ph)), tn = Math.tan(rad(ph)), K = (1 - sn) * Math.pow(sp / sb, sn), Kp = Math.pow(Math.tan(rad(45 + ph / 2)), 2), b = Math.min(K, Kp) * tn;
      add({ id: 'be', label: 'Load transfer coefficient', sym: '\\beta', eq: '(1 - \\text{sin}\\,\\phi^{\\prime}_{f})(\\sigma^{\\prime}_{p}/\\sigma^{\\prime}_{v})^{\\text{sin}\\,\\phi^{\\prime}_{f}}\\,\\tan\\phi^{\\prime}_{f}', sub: `(1 - ${n(sn, 3)})(${n(sp)}/${n(sb, 3)})^{${n(sn, 3)}}(${n(tn, 3)})`, value: b, d: 3, ref: A10 + 'Eq. 10.8.3.5.2b-2', note: [zm < 7.5 ? 'Above a depth of 7.5 ft, β keeps its value at 7.5 ft (FHWA-NHI-18-024 Sec. 10.3.5.1).' : '', K > Kp ? `The pressure coefficient is limited to K_p = ${n(Kp)}.` : ''].filter(Boolean).join(' ') });
      s.beta = b; s.ph = ph; return add({ id: 'f', label: 'Unit side resistance', sym: 'q_{s}', eq: `\\beta\\sigma^{\\prime}_{${scr ? 'v,s' : 'v'}}`, sub: `${n(b, 3)}(${n(svp, 3)})`, value: b * svp, unit: 'ksf', d: 3, ref: A10 + 'Eq. 10.8.3.5.2b-1' });
    }
    if (l.type === 'igm') {
      const z = Math.max(0, zm - R.z0), zs = Math.min(40, z), sn = 0.65 * 0.15 * zs, r = sn / PA, al = l.al != null ? l.al : igmAlpha(l.qu, r), j = jointF(l);
      if (l.al == null) { add({ id: 'sn', label: 'Pressure of the fluid concrete', sym: '\\sigma_{n}', eq: '0.65\\gamma_{c}z^{*}', sub: `0.65(0.150)(${n(zs, 1)})`, value: sn, unit: 'ksf', d: 2, ref: 'FHWA-NHI-10-016 Eq. 13-27', note: 'z* is the depth below the top of the concrete, at most 40 ft.' }); }
      add({ id: 'al', label: 'Side resistance factor', sym: '\\alpha', value: al, d: 3, ref: l.al != null ? 'entered' : 'FHWA-NHI-10-016 Fig. 13-9', note: l.al != null ? '' : `Read at q_u = ${n(l.qu, 1)} ksf and σ_n/p_a = ${n(r)}, interface angle 30°.` });
      add({ id: 'aj', label: 'Joint factor', sym: '\\phi_{j}', value: j, d: 2, ref: A10 + 'Table 10.8.3.5.4b-1', note: `RQD ${n(l.rqd, 0)} %, ${l.open ? 'open' : 'closed'} joints.` }); s.al = al;
      return add({ id: 'f', label: 'Unit side resistance', sym: 'q_{s}', eq: '\\alpha\\phi_{j}q_{u}', sub: `${n(al, 3)}(${n(j)})(${n(l.qu, 1)})`, value: al * j * l.qu, unit: 'ksf', d: 2, ref: A10 + 'Art. 10.8.3.5.5; FHWA-NHI-10-016 Eq. 13-26' });
    }
    if (l.type === 'rock') {
      const fc = P.conc.fc * 144, q = Math.min(l.qu, fc), cav = l.side === 'caving', j = cav ? 0.65 * jointF(l) : 1;
      if (cav) add({ id: 'aj', label: 'Joint factor', sym: '\\alpha_{E}', value: jointF(l), d: 2, ref: A10 + 'Table 10.8.3.5.4b-1', note: `RQD ${n(l.rqd, 0)} %, ${l.open ? 'open' : 'closed'} joints.` });
      return add({ id: 'f', label: 'Unit side resistance', sym: 'q_{s}', eq: cav ? '0.65\\alpha_{E}p_{a}\\sqrt{q_{u}/p_{a}}' : 'p_{a}\\sqrt{q_{u}/p_{a}}', sub: `${cav ? `0.65(${n(j / 0.65)})` : ''}2.12\\sqrt{${n(q, 1)}/2.12}`, value: j * PA * Math.sqrt(q / PA), unit: 'ksf', d: 2, ref: A10 + `Eq. 10.8.3.5.4b-${cav ? 2 : 1}`, note: q < l.qu ? `q_u is limited to f′_c = ${n(fc, 0)} ksf.` : '' });
    }
    return 0;
  }

  /* ---------- unit tip resistance of a layer, with the shaft tip at zb (penetration Z below the scoured ground) ---------- */
  function tipUnit(R, l, zb, zg, D, ls, w) {
    const P = R.P, add = o => (w ? w.add(o) : o.value), Z = Math.max(0, zb - zg); if (l.type === 'none' || (ls === 'ext' && l.liq)) return 0;
    if (l.type === 'clay') {
      const k = l.su < 0.5 ? 0.67 : 1, Nc = k * Math.min(9, 6 * (1 + 0.2 * Z / D)), q = Math.min(80, Nc * l.su);
      add({ id: 'Nc', label: 'Bearing capacity factor', sym: 'N_{c}', eq: (k < 1 ? '0.67 \\times ' : '') + '6[1 + 0.2(Z/D)] \\le ' + (k < 1 ? '0.67 \\times 9' : '9'), sub: `6[1 + 0.2(${n(Z, 1)}/${n(D)})]`, value: Nc, d: 2, ref: A10 + 'Eq. 10.8.3.5.1c-2', note: k < 1 ? 'S_u below 0.5 ksf: N_c times 0.67.' : '' });
      return add({ id: 'q', label: 'Unit tip resistance', sym: 'q_{p}', eq: 'N_{c}S_{u} \\le 80', sub: `${n(Nc)}(${n(l.su)})`, value: q, unit: 'ksf', d: 2, ref: A10 + 'Eq. 10.8.3.5.1c-1' });
    }
    if (l.type === 'sand' || l.type === 'gravel') { const N = Math.min(50, l.N); return add({ id: 'q', label: 'Unit tip resistance', sym: 'q_{p}', eq: '1.2N_{60} \\le 60', sub: `1.2(${n(N, 0)})`, value: Math.min(60, 1.2 * N), unit: 'ksf', d: 1, ref: A10 + 'Eq. 10.8.3.5.2c-1', note: l.N > 50 ? 'N_60 is limited to 50.' : '' }); }
    if (l.tip === 'intact') return add({ id: 'q', label: 'Unit tip resistance', sym: 'q_{p}', eq: '2.5q_{u}', sub: `2.5(${n(l.qu, 1)})`, value: 2.5 * l.qu, unit: 'ksf', d: 1, ref: A10 + 'Eq. 10.8.3.5.4c-1', note: 'For rock that is intact or tightly jointed to 2 diameters below the tip, with no soft seams, and a socket deeper than 1.5 diameters.' });
    const s = Math.exp((l.gsi - 100) / (9 - 3 * l.dist)), a = 0.5 + (Math.exp(-l.gsi / 15) - Math.exp(-20 / 3)) / 6, mb = l.mi * Math.exp((l.gsi - 100) / (28 - 14 * l.dist)), sb = Math.max(0, R.sv(zb) - R.sv(zg)), u = l.qu;
    add({ id: 's', label: 'Hoek-Brown constant s', sym: 's', eq: 'e^{(GSI - 100)/(9 - 3D)}', sub: `e^{(${n(l.gsi, 0)} - 100)/(${n(9 - 3 * l.dist, 1)})}`, value: s, d: 5, ref: A10 + 'Eq. 10.4.6.4-2' });
    add({ id: 'a', label: 'Hoek-Brown constant a', sym: 'a', eq: '\\frac{1}{2} + \\frac{1}{6}(e^{-GSI/15} - e^{-20/3})', sub: `0.5 + (e^{-${n(l.gsi, 0)}/15} - 0.00127)/6`, value: a, d: 3, ref: A10 + 'Eq. 10.4.6.4-3' });
    add({ id: 'mb', label: 'Hoek-Brown constant m_b', sym: 'm_{b}', eq: 'm_{i}e^{(GSI - 100)/(28 - 14D)}', sub: `${n(l.mi, 0)}e^{(${n(l.gsi, 0)} - 100)/(${n(28 - 14 * l.dist, 0)})}`, value: mb, d: 3, ref: A10 + 'Eq. 10.4.6.4-4' });
    const A = add({ id: 'A', label: 'Rock strength at the overburden stress', sym: 'A', eq: '\\sigma^{\\prime}_{vb} + q_{u}[m_{b}\\frac{\\sigma^{\\prime}_{vb}}{q_{u}} + s]^{a}', sub: `${n(sb)} + ${n(u, 1)}[${n(mb, 3)}(${n(sb)}/${n(u, 1)}) + ${n(s, 5)}]^{${n(a, 3)}}`, value: sb + u * Math.pow(mb * sb / u + s, a), unit: 'ksf', d: 2, ref: A10 + 'Eq. 10.8.3.5.4c-3' });
    const q = A + u * Math.pow(mb * A / u + s, a); return add({ id: 'q', label: 'Unit tip resistance', sym: 'q_{p}', eq: 'A + q_{u}[m_{b}\\frac{A}{q_{u}} + s]^{a} \\le 2.5q_{u}', sub: `${n(A)} + ${n(u, 1)}[${n(mb, 3)}(${n(A)}/${n(u, 1)}) + ${n(s, 5)}]^{${n(a, 3)}}`, value: Math.min(q, 2.5 * u), unit: 'ksf', d: 1, ref: A10 + 'Eq. 10.8.3.5.4c-2' });
  }

  /* ---------- the slices and the tip, for a state of the ground ---------- */
  function profile(R, ls) {
    const P = R.P, g = P.geom, ext = ls === 'ext', zg = Math.max(0, ext ? g.scourX : g.scour), za = Math.max(R.z0, zg), zt = R.zt, X = ext ? 'x' : 's', skip = za + g.skip;
    const at = [za, zt]; P.layers.forEach((l, j) => { if (j) at.push(l.top); }); if (R.zw != null) at.push(R.zw); if (P.sock.on) at.push(P.sock.z); if (P.cas.on) at.push(R.zc); if (g.skip > 0 && P.layers[R.lay(skip - 1e-6)].type === 'clay') at.push(skip);
    const cut = [...new Set(at.filter(z => z >= za - 1e-9 && z <= zt + 1e-9).map(z => Math.round(z * 1e4) / 1e4))].sort((a, b) => a - b), rock = P.layers.some((l, j) => l.type === 'rock' && l.top < zt - 1e-6), S = [];
    for (let i = 0; i + 1 < cut.length; i++) { const z1 = cut[i], z2 = cut[i + 1], j = R.lay((z1 + z2) / 2); if (z2 - z1 > 1e-3) S.push({ z1, z2, j, la: P.layers[j] }); }
    const steps = []; S.forEach((s, i) => {
      s.zm = (s.z1 + s.z2) / 2; s.h = s.z2 - s.z1; s.D = R.D(s.zm); s.A = Math.PI * s.D * s.h; s.kind = KIND[s.la.type]; s.cas = s.zm < R.zc; s.id = `${X}${i + 1}`; const w = window.SharedSteps.work(s.id);
      const why = s.la.type === 'none' ? 'the layer is entered with no resistance' : ext && s.la.liq ? 'the layer liquefies in the Extreme Event' : s.la.type === 'clay' && s.z2 <= skip + 1e-6 ? `the top ${n(g.skip, 1)} ft of the shaft in clay is not counted` : '';
      s.dead = !!why; s.f = why ? 0 : side(R, s, zg, w) * (s.cas ? P.cas.k : 1); if (!why && s.cas) w.add({ id: 'fc', label: 'Along the permanent casing', sym: 'q_{s}', eq: 'k_{c}q_{s}', sub: `${n(P.cas.k)}(${n(s.f / P.cas.k, 3)})`, value: s.f, unit: 'ksf', d: 3, ref: A10 + 'Art. 10.8.3.5.1b and C10.8.3.5.2b' });
      s.off = why || (!P.tip.side ? 'the side resistance is set to be left out' : rock && !P.tip.over && s.kind !== 'rock' ? 'the soil above the rock is set to be left out' : ''); s.R0 = s.f * s.A; s.Rn = s.off ? 0 : s.R0;
      if (!s.dead) w.add({ id: 'R', label: 'Side resistance', sym: 'R_{s}', eq: '\\pi D\\Delta z\\,q_{s}', sub: `\\pi(${n(s.D)})(${n(s.h)})(${n(s.f, 3)})`, value: s.R0, unit: 'kip', d: 1, ref: A10 + 'Eq. 10.8.3.5-3', note: s.off ? `Not counted: ${s.off}.` : '' }); s.steps = w.steps; steps.push(...w.steps);
    });
    return { ls, zg, za, S, rock, T: tip(R, ls, zg, X, rock), steps };
  }
  /* the tip: its layer, reduced near a weaker layer below (Art. 10.8.3.5.3) */
  function tip(R, ls, zg, X) {
    const P = R.P, zt = R.zt, j = R.lay(zt + 1e-6), la = P.layers[j], D = R.D(zt - 1e-6), w = window.SharedSteps.work('t' + X), A = Math.PI * D * D / 4; let q = tipUnit(R, la, zt, zg, D, ls, w), weak = null;
    for (let k = j + 1; k < P.layers.length; k++) { const l = P.layers[k], d = l.top - zt; if (d >= 1.5 * D) break; const q2 = tipUnit(R, l, l.top, zg, D, ls, null); if (q2 < q - 1e-9) { weak = { k, l, d, q2 }; q = w.add({ id: 'qw', label: `Reduced near the weaker layer ${k + 1} below`, sym: 'q_{p}', eq: 'q_{weak} + (q_{p} - q_{weak})\\frac{d}{1.5D}', sub: `${n(q2, 1)} + (${n(q, 1)} - ${n(q2, 1)})\\frac{${n(d)}}{1.5(${n(D)})}`, value: q2 + (q - q2) * d / (1.5 * D), unit: 'ksf', d: 1, ref: A10 + 'Art. 10.8.3.5.3' }); } }
    const R0 = q * A, off = la.type === 'none' ? 'the layer is entered with no resistance' : ls === 'ext' && la.liq ? 'the layer liquefies in the Extreme Event' : !P.tip.base ? 'the tip resistance is set to be left out' : '';
    w.add({ id: 'R', label: 'Tip resistance', sym: 'R_{p}', eq: '\\frac{\\pi D^{2}}{4}q_{p}', sub: `\\frac{\\pi(${n(D)})^{2}}{4}(${n(q, 1)})`, value: R0, unit: 'kip', d: 1, ref: A10 + 'Eq. 10.8.3.5-2', note: off ? `Not counted: ${off}.` : '' });
    return { j, la, D, A, q, R0, Rn: off ? 0 : R0, off, weak, kind: KIND[la.type], steps: w.steps };
  }
  window.DSSoil = { PA, GW, prep, profile, tipUnit, igmAlpha, jointF, phiOf, CN, phiAt, Em, lin, KIND };
})();
