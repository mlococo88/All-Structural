/* apps/concrete-column/engine/loads.js — the factored loads (window.CCLoads). No DOM. Created 2027-01-01.
     rows(P) -> [{ name, ls: 'str' | 'svc' | 'ext' (a load entered as 'ex2', an Extreme Event other than earthquake, comes out as 'ext' with eq false), P, xt, xb, yt, yb, xst, xsb, yst, ysb, Vx, Vy, bd, eq }]: those entered, or those of the combinations worked from the load cases (eq: with earthquake)
     combos(P) -> [{ name, ls, f: [[case, factor]] }]; steps(P, l, pre, keys) the sums of one combination, worked; parse(text) a table pasted from a spreadsheet -> { rows, bad }
   ACI 318-19 Table 5.3.1, Sections 5.3.3 to 5.3.5; AASHTO LRFD 10th Ed. Tables 3.4.1-1 and 3.4.1-2.
   Dead load cases are added. Cases of the same transient kind are taken one at a time. Wind, earthquake and temperature act in both directions. */
(function () {
  'use strict';
  const M = () => window.CCModel, KEYS = ['P', 'xt', 'xb', 'yt', 'yb', 'Vx', 'Vy'], PERM = { D: 1, DC: 1, DW: 1 }, REV = { W: 1, E: 1, W3: 1, W5: 1, W1: 1, WL: 1, TU: 1, EQ: 1, CT: 1 };
  /* [name, limit state, { kind: factor }] ; a combination is used when the load it is named after is there */
  function table(P, has) {
    const fL = P.cmb.fL, o = [], add = (name, ls, f, need) => { if (!need || need.every(k => has[k])) o.push([name, ls, f]); };
    if (P.code === 'aci') {
      add('1.4D', 'str', { D: 1.4 }); add('1.2D + 1.6L + 0.5R', 'str', { D: 1.2, L: 1.6, R: 0.5 }, ['L']); add('1.2D + 1.6R + L', 'str', { D: 1.2, R: 1.6, L: fL }, ['R']); add('1.2D + 1.6R + 0.5W', 'str', { D: 1.2, R: 1.6, W: 0.5 }, ['R', 'W']); add('1.2D + 1.0W + L + 0.5R', 'str', { D: 1.2, W: 1, L: fL, R: 0.5 }, ['W']); add('1.2D + 1.0E + L + 0.2R', 'str', { D: 1.2, E: 1, L: fL, R: 0.2 }, ['E']); add('0.9D + 1.0W', 'str', { D: 0.9, W: 1 }, ['W']); add('0.9D + 1.0E', 'str', { D: 0.9, E: 1 }, ['E']); return o;
    }
    [['', 1.25, 1.5], [', least dead load', 0.9, 0.65]].forEach(([t, dc, dw]) => { const p = { DC: dc, DW: dw, TU: 0.5 }; add('Strength I' + t, 'str', Object.assign({ LL: 1.75 }, p), ['LL']); add('Strength III' + t, 'str', Object.assign({ W3: 1 }, p), ['W3']); add('Strength V' + t, 'str', Object.assign({ LL: 1.35, W5: 1, WL: 1 }, p), ['LL', 'W5']); });
    add('Strength IV', 'str', { DC: 1.5, DW: 1.5, TU: 0.5 }); add('Extreme Event I', 'ext', { DC: 1, DW: 1, LL: P.cmb.gEQ, EQ: 1 }, ['EQ']); add('Extreme Event II', 'ext', { DC: 1, DW: 1, LL: 0.5, CT: 1 }, ['CT']); add('Service I', 'svc', { DC: 1, DW: 1, LL: 1, W1: 1, WL: 1, TU: 1 }); return o;
  }
  function combos(P) {
    const kinds = M().CASES[P.code].map(k => k[0]), C = P.cases.filter(c => kinds.includes(c.type)), by = k => C.filter(c => c.type === k), has = {}; kinds.forEach(k => { has[k] = by(k).length > 0; }); const out = [];
    table(P, has).forEach(([name, ls, f]) => {
      let L = [{ tag: [], f: [] }]; Object.keys(f).forEach(k => { const S = by(k); if (!S.length || !f[k]) return; if (PERM[k]) { L.forEach(q => S.forEach(c => q.f.push([c, f[k]]))); return; } const pick = []; S.forEach(c => (REV[k] ? [1, -1] : [1]).forEach(s => pick.push({ c, g: s * f[k], t: (S.length > 1 ? c.name || k : '') + (REV[k] ? (S.length > 1 ? '' : k.replace(/\d/, '')) + (s > 0 ? ' +' : ' −') : '') }))); L = [].concat(...L.map(q => pick.map(p => ({ tag: q.tag.concat(p.t ? [p.t] : []), f: q.f.concat([[p.c, p.g]]) })))); });
      L.forEach(q => { if (q.f.length) out.push({ name: name + (q.tag.length ? ` (${q.tag.join(', ')})` : ''), ls, f: q.f }); });
    }); return out;
  }
  /* one factored load from a combination; bd: the sustained part, from the dead load: of the axial load (ACI) or of the larger end moment (AASHTO) */
  function row(P, q) {
    const r = M().loadRow({ name: q.name, ls: q.ls, bd: 0, eq: q.f.some(([c]) => c.type === 'E' || c.type === 'EQ') }), D = { P: 0, x: [0, 0], y: [0, 0] };
    q.f.forEach(([c, g]) => { r.P += g * c.P; r.Vx += g * c.Vx; r.Vy += g * c.Vy; ['x', 'y'].forEach(a => { const sw = c.sway && P.slen[a].sway; ['t', 'b'].forEach((e, i) => { r[a + (sw ? 's' : '') + e] += g * c[a + e]; if (PERM[c.type]) D[a][i] += g * c[a + e]; }); }); if (PERM[c.type]) D.P += g * c.P; });
    const lim = v => Math.max(0, Math.min(1, isFinite(v) ? v : 0)); if (P.code === 'aci') r.bd = r.P > 0 ? lim(D.P / r.P) : 0; else { r.bdx = lim(ratio(r, 'x', D.x)); r.bdy = lim(ratio(r, 'y', D.y)); r.bd = Math.max(r.bdx, r.bdy); } return r;
  }
  const ratio = (r, a, d) => { const t = [Math.abs(r[a + 't'] + r[a + 'st']), Math.abs(r[a + 'b'] + r[a + 'sb'])], i = t[1] > t[0] ? 1 : 0; return t[i] > 1e-9 ? Math.abs(d[i]) / t[i] : 0; };
  const rows = P => (P.lmode === 'case' ? combos(P).map(q => row(P, q)) : P.loads.map(l => Object.assign(M().loadRow(l), { eq: P.code === 'aci' || l.ls === 'ext' }, l.ls === 'ex2' ? { ls: 'ext' } : {}))).filter(l => P.code !== 'aci' || l.ls !== 'svc').map(l => (P.code === 'aci' && l.ls === 'ext' ? Object.assign({}, l, { ls: 'str' }) : l));
  /* the sums of the combination with the name of the load l: prefix pre, only the quantities in keys */
  const NM = { P: ['Axial load', 'P_{u}', 'kip'], xt: ['Moment about x at the top', 'M_{x,top}', 'kip-ft'], xb: ['Moment about x at the bottom', 'M_{x,bot}', 'kip-ft'], yt: ['Moment about y at the top', 'M_{y,top}', 'kip-ft'], yb: ['Moment about y at the bottom', 'M_{y,bot}', 'kip-ft'], Vx: ['Shear along b', 'V_{x}', 'kip'], Vy: ['Shear along h', 'V_{y}', 'kip'] };
  function steps(P, l, pre, keys) {
    const q = P.lmode === 'case' && l && combos(P).find(c => c.name === l.name); if (!q) return []; const S = window.SharedSteps, w = S.work(pre), n = (x, d) => S.n(x, d), aci = P.code === 'aci', ref = aci ? 'ACI 318-19 Table 5.3.1' : 'AASHTO LRFD 10th Ed. Table 3.4.1-1', from = F => `${F.map(([c]) => c.name || c.type).join(', ')}.`, num = v => String(+(+v).toPrecision(6)), sum = F => F.map(([v, g], i) => `${g < 0 ? (i ? ' - ' : '-') : i ? ' + ' : ''}${n(Math.abs(g))}(${num(v)})`).join('');
    keys.forEach(k => { const sm = /^[xy]/.test(k) && P.slen[k[0]].sway; [0, 1].forEach(s => { if (s && !sm) return; const F = q.f.filter(([c]) => c[k] && (!sm || !!c.sway === !!s)), key = s ? k[0] + 's' + k[1] : k; if (!F.length) return; w.add({ id: key, label: `${NM[k][0]}${sm ? (s ? ', from sidesway' : ', without sidesway') : ''}, ${l.name}`, sym: s ? NM[k][1].replace('_{', '_{s,') : NM[k][1], eq: '\\sum \\gamma Q', sub: sum(F.map(([c, g]) => [c[k], g])), value: l[key], unit: NM[k][2], d: 1, ref, note: 'From ' + from(F) }); }); }); const D = q.f.filter(([c]) => PERM[c.type]), d = k => D.reduce((a, [c, g]) => a + g * c[k], 0);
    if (keys.includes('bd') && D.length) { if (aci) { if (l.P > 0) w.add({ id: 'bd', label: 'Sustained part of the axial load', sym: '\\beta_{dns}', eq: '\\frac{P_{u,sustained}}{P_{u}}', sub: `\\frac{${n(d('P'), 1)}}{${n(l.P, 1)}}`, value: l.bd, d: 2, ref: 'ACI 318-19 6.6.4.4.4' }); } else ['x', 'y'].forEach(a => { const t = [l[a + 't'] + l[a + 'st'], l[a + 'b'] + l[a + 'sb']], i = Math.abs(t[1]) > Math.abs(t[0]) ? 1 : 0, e = a + (i ? 'b' : 't'); if (Math.abs(t[i]) > 1e-9) w.add({ id: 'bd' + a, label: `Sustained part of the moment about ${a}, at the ${i ? 'bottom' : 'top'}`, sym: '\\beta_{d}', eq: '\\frac{M_{u,sustained}}{M_{u}}', sub: `\\frac{${n(Math.abs(d(e)), 1)}}{${n(Math.abs(t[i]), 1)}}`, value: l['bd' + a], d: 2, ref: 'AASHTO LRFD 10th Ed. Art. 5.6.4.3', note: 'Not more than 1.0.' }); }); } return w.steps;
  }
  /* a table of factored loads: name, P, M_x top, M_x bottom, M_y top, M_y bottom, V_x, V_y, sustained part; tabs, or two or more spaces, between the cells. A first line without numbers is a heading */
  function parse(text) {
    const out = [], bad = []; String(text || '').split(/\r?\n/).forEach((ln, i) => {
      if (!ln.trim()) return; const c = (ln.includes('\t') ? ln.split('\t') : ln.trim().split(/\s{2,}|\s*;\s*/)).map(s => s.trim()), num = s => (s === '' ? 0 : Number(s.replace(/,/g, '').replace(/^\((.*)\)$/, '-$1').replace('−', '-'))); let name = ''; if (c.length && !isFinite(num(c[0] || 'x'))) name = c.shift(); else if (c[0] === '') c.shift(); const v = c.map(num);
      if (!v.length || v.some(x => !isFinite(x))) { if (out.length || v.some(isFinite) && v.length > 1 && v.filter(isFinite).length > v.length / 2) bad.push(i + 1); return; } const r = M().loadRow({ name: name || `Load ${out.length + 1}` }); ['P', 'xt', 'xb', 'yt', 'yb', 'Vx', 'Vy', 'bd'].forEach((k, j) => { if (v[j] != null && v[j] !== undefined && j < v.length) r[k] = v[j]; }); if (v.length < 8) r.bd = 0.6; r.ls = /service/i.test(name) ? 'svc' : /extreme/i.test(name) ? (/extreme\s+event\s+(II|III|IV|[2-4])\b|collision|vessel|vehic|\bice\b|blast|scour|flood/i.test(name) ? 'ex2' : 'ext') : 'str'; out.push(r);
    }); return { rows: out, bad };
  }
  window.CCLoads = { rows, combos, steps, parse, KEYS };
})();
