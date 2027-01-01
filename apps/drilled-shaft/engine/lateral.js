/* apps/drilled-shaft/engine/lateral.js — lateral loads: the p-y analysis of each load on shared/py-engine.js (window.DSLateral). No DOM. Created 2027-01-01.
     records(R, ls) -> the p-y layers of the shaft [{ model, z1, z2, thick, prm, j }]   (lb, in; depths along the shaft from its top in prm.zTop)
     lateral(R, pm) -> { rows, checks, steps, fix, recs }   row: { l, ls, nl (cracked shaft, factored or service load), lin (elastic shaft, load / phi), y, Mmax, Vmax, … } (in, kip, kip-ft)
   AASHTO LRFD 10th Ed. Art. 10.8.2.3, 10.8.3.8; FHWA-NHI-18-024 Sec. 9.3.3 */
(function () {
  'use strict';
  const A10 = 'AASHTO LRFD 10th Ed. ', G10 = 'FHWA-NHI-18-024 ', n = (x, d) => window.SharedSteps.n(x, d), SO = () => window.DSSoil, PY = () => window.SharedPy, SE = () => window.DSSection;
  const E50 = su => (su < 0.5 ? 0.02 : su < 1 ? 0.01 : su < 2 ? 0.007 : su < 4 ? 0.005 : 0.004);
  /* k (pci) by friction angle, above and below the water: the step table of the Pile Designer (kAutoSand in apps/pile-designer/engine/lpile-input.js) */
  function kSand(phi, wet) { let k = SO().lin([[28, 25], [30, 45], [33, 102], [36, 160], [38, 225], [41, 280]], phi, 1); if (wet) k *= SO().lin([[28, 0.8], [33, 0.65], [38, 0.56]], phi, 1); return Math.round(Math.max(15, Math.min(300, k))); }
  const MODEL = { clay: 'Soft clay (Matlock, 1970)', stiffclay: 'Stiff clay (Welch and Reese, 1972)', sand: 'Sand (Reese et al., 1974)', weakrock: 'Weak rock (Reese, 1997)', none: 'No resistance' };

  function records(R, ls) {
    const P = R.P, ext = ls === 'ext', zg = Math.max(0, ext ? P.geom.scourX : P.geom.scour), za = Math.max(R.z0, zg), cut = [za, R.zt, R.zw, P.sock.on ? P.sock.z : null, ...P.layers.map(l => l.top)].filter(z => z != null && z >= za - 1e-9 && z <= R.zt + 1e-9).sort((a, b) => a - b), o = [];
    for (let i = 0; i + 1 < cut.length; i++) {
      const z1 = cut[i], z2 = cut[i + 1], m = (z1 + z2) / 2, j = R.lay(m), l = P.layers[j]; if (z2 - z1 < 1e-6) continue; const wet = R.below(m), gm = (l.g - (wet ? 62.4 : 0)) / 1728, prm = { D: 12 * R.D(m), gamma: gm, cyclic: !!P.py.cyclic, zTop: 12 * (z1 - R.z0), zeOff: 0 }; let model = 'none', d = {};
      if (l.type === 'clay') { model = l.su <= 1 ? 'clay' : 'stiffclay'; d = { su: l.su * 1000 / 144, eps50: l.e50 != null ? l.e50 : E50(l.su) }; }
      else if (l.type === 'sand' || l.type === 'gravel') { if (!(ext && l.liq)) { model = 'sand'; const phi = Math.max(20, Math.min(45, SO().phiAt(R, l, m))); d = { phi, k: l.k != null ? l.k : kSand(phi, wet) }; } }
      else if (l.type === 'rock' || l.type === 'igm') { model = 'weakrock'; const p = o[o.length - 1]; d = { qu: l.qu / 144, Em: SO().Em(l), alpha: 1 - 2 / 3 * Math.min(100, Math.max(0, l.rqd)) / 100, krm: l.krm }; if (p && p.j === j) prm.zTop = p.prm.zTop; }
      o.push({ model, z1, z2, thick: 12 * (z2 - z1), prm: Object.assign(prm, d), j });
    }
    PY().pyGeorgiadis(o); return o;
  }

  const MEM = new Map(), memo = (k, f) => { if (MEM.has(k)) { const v = MEM.get(k); MEM.delete(k); MEM.set(k, v); return v; } const v = f(); if (MEM.size > 80) MEM.delete(MEM.keys().next().value); MEM.set(k, v); return v; };
  const sig = P => JSON.stringify([P.geom, P.sock, P.layers.map(l => [l.top, l.type, l.g, l.su, l.e50, l.N, l.phi, l.k, l.liq, l.qu, l.rqd, l.gsi, l.Em, l.krm]), P.conc.fc, P.conc.wc, P.bars, P.head, P.py]);
  /* one solve. f: factor on V, M; el: elastic uncracked shaft. Otherwise the stiffness at each depth is that of the section at the moment there, found by
     repeating the analysis; it never rises again once a depth has cracked. Finer nodes in rock, where the shear peaks over a short length. */
  function solve(R, l, ls, pm, f, el) {
    const P = R.P; return memo(sig(P) + [l.P, l.V, l.M, ls === 'ext', pm, f, el].join(), () => {
      const L = 12 * P.geom.L, Z = SE().zones(P), rec = records(R, ls), E = SE().Ec(P.conc), zo = x => { let i = 0; while (i + 1 < Z.length && x / 12 > Z[i].x2 + 1e-9) i++; return i; }, C = el ? null : Z.map(z => SE().curvature(P, z, l.P)), EI = Z.map((z, i) => 1000 * (el ? E * Math.PI * Math.pow(z.D, 4) / 64 : C[i].EI0)), none = { model: 'none', prm: null };
      const soil = x => { const z = R.z0 + x / 12; if (!rec.length || z < rec[0].z1 - 1e-9) return none; let i = 0; while (i + 1 < rec.length && z > rec[i].z2 + 1e-9) i++; return rec[i]; };
      const inp = { L, nNodes: rec.some(q => q.model === 'weakrock') ? 200 : 100, EIfn: x => EI[zo(x)], soilAt: soil, Pt: 1000 * l.V * f, Mt: 12000 * l.M * f, Qt: 1000 * l.P, headFixed: P.head === 'fixed', gPM: pm }; let q, it = 0; const go = () => { try { return PY().solvePyWithRetry(inp, 12 * P.geom.D); } catch (e) { return { res: null, noConv: true, why: [e.message] }; } };
      q = go(); if (!el) { const h = L / inp.nNodes; let ei = null; for (it = 1; it <= 15 && q.res; it++) { const m = q.res.M; let mx = 0; const e2 = m.map((v, i) => { const x = i * h, e = Math.min(1000 * C[zo(x)].EI(v / 1000), ei ? ei[i] : Infinity), o = ei ? ei[i] : EI[zo(x)]; mx = Math.max(mx, Math.abs(e / o - 1)); return e; }); ei = e2; if (mx < 0.02) break; inp.EIfn = x => ei[Math.max(0, Math.min(ei.length - 1, Math.round(x / h)))]; q = go(); } if (q.res) q.res.EIfinal = ei; } if (!q.res) return { ok: false, why: q.why.join('; ') }; const r = q.res, at = a => a.reduce((i, v, k) => (Math.abs(v) > Math.abs(a[i]) ? k : i), 0), iM = at(r.M), iV = at(r.V), x = r.z.map(v => v / 12), M = r.M.map(v => v / 12000), V = r.V.map(v => v / 1000), zg = rec.length ? rec[0].z1 - R.z0 : 0, lim = 0.05 * Math.abs(M[iM]); let k = M.length - 1; while (k > 0 && Math.abs(M[k]) < lim) k--;
      return { ok: true, x, y: r.y, M, V, p: r.p.map(v => v / 1000), y0: r.y[0], yg: r.y[x.findIndex(v => v >= zg - 1e-6)], Mmax: Math.abs(M[iM]), xM: x[iM], Vmax: Math.abs(V[iV]), xV: x[iV], tip: r.y[r.y.length - 1], fix: k + 1 < x.length && Math.abs(M[iM]) > 0 ? x[k + 1] : null, hist: [{ f: 0, y: 0 }].concat(r.history.map(h => ({ f: f * h.step / r.history.length, y: h.y0 }))), EI: r.EIfinal, eq: r.eq };
    });
  }

  function lateral(R, pm) {
    const P = R.P, c = P.crit, w = window.SharedSteps.work('la'), checks = [], rows = [], D = 12 * P.geom.D, N = { str: 'Strength', ext: 'Extreme Event', svc: 'Service' };
    P.loads.forEach((l, i) => { const on = Math.abs(l.V) > 0 || Math.abs(l.M) > 0, a = { l: Object.assign({}, l, { V: l.V, M: P.head === 'fixed' ? 0 : l.M }), i, ls: l.ls, on }; rows.push(a); if (!on) return; a.nl = solve(R, a.l, l.ls, pm, 1, false); if (l.ls !== 'svc') { a.phi = l.ls === 'ext' ? c.latX : c.lat; a.lin = solve(R, a.l, l.ls, pm, 1 / a.phi, true); } });
    const act = rows.filter(r => r.on), pk = (L, f) => L.reduce((a, b) => (!a || f(b) > f(a) ? b : a), null), dir = r => (r.nl && r.nl.ok ? Math.abs(r.nl.y0) : Infinity);
    if (act.length) w.add({ id: 'Ec', label: 'Bending stiffness of the uncracked shaft', sym: 'E_{c}I_{g}', eq: 'E_{c}\\frac{\\pi D^{4}}{64}', sub: `${n(SE().Ec(P.conc), 0)}\\frac{\\pi(${n(D, 0)})^{4}}{64}`, value: SE().Ec(P.conc) * Math.PI * Math.pow(D, 4) / 64 / 1e6, unit: '\\times 10^{6}\\,\\text{kip-in}^{2}', d: 1, ref: A10 + 'Eq. 5.4.2.4-1' }); if (act.length && pm !== 1) w.add({ id: 'pm', label: 'p-multiplier of the group', sym: 'P_{m}', value: pm, d: 2, ref: A10 + 'Art. 10.7.2.4', note: 'Worked: §gp.pm.' });
    [['str', 's'], ['ext', 'x']].forEach(([ls, k]) => {
      const A = act.filter(r => r.ls === ls); if (!A.length) return; const r = pk(A, q => (q.lin.ok ? Math.abs(q.lin.y0) : Infinity)), lim = c.yP / 100 * D, f = 1 / r.phi, l = r.l;
      const t = `${l.name}. Elastic, uncracked shaft, with the axial load of ${n(l.P, 0)} kip.`; if (l.V) w.add({ id: 'V' + k, label: `Lateral load of the pushover analysis, ${N[ls]}`, sym: 'V', eq: '\\frac{V_{u}}{\\phi}', sub: `\\frac{${n(l.V, 1)}}{${n(r.phi)}}`, value: f * l.V, unit: 'kip', d: 1, ref: G10 + 'Sec. 9.3.3.3', note: t }); if (l.M) w.add({ id: 'M' + k, label: `Moment at the top in the pushover analysis, ${N[ls]}`, sym: 'M', eq: '\\frac{M_{u}}{\\phi}', sub: `\\frac{${n(l.M, 0)}}{${n(r.phi)}}`, value: f * l.M, unit: 'kip-ft', d: 0, ref: G10 + 'Sec. 9.3.3.3', note: l.V ? '' : t });
      const y = r.lin.ok ? Math.abs(r.lin.y0) : Infinity; w.add({ id: 'y' + k, label: `Deflection of the top in the pushover analysis, ${N[ls]}`, sym: 'y_{t}', value: r.lin.ok ? y : 'no equilibrium', unit: r.lin.ok ? 'in' : '', d: 3, ref: 'p-y analysis', note: r.lin.ok ? '' : r.lin.why });
      w.add({ id: 'p' + k, label: `Lateral strength of the ground, ${N[ls]}`, sym: 'y_{t}/y_{max}', eq: `\\frac{y_{t}}{${n(c.yP / 100)}D} \\le 1.0`, sub: isFinite(y) ? `\\frac{${n(y, 3)}}{${n(lim, 1)}}` : '', value: isFinite(y) ? y / lim : 'not stable', d: 2, ok: y <= lim, ratio: isFinite(y), ref: A10 + 'Art. 10.8.3.8; ' + G10 + 'Sec. 9.3.3.3.3' }); checks.push({ id: 'la.p' + k, step: 'la.p' + k, label: `Lateral strength of the ground, ${N[ls]}`, ratio: y / lim }); r.gov = true;
    });
    const S = act.filter(r => r.ls === 'svc'); if (S.length) { const r = pk(S, dir), y = dir(r); w.add({ id: 'yv', label: `Deflection of the top, ${r.l.name}`, sym: 'y_{s}', value: isFinite(y) ? y : 'no equilibrium', unit: isFinite(y) ? 'in' : '', d: 3, ref: 'p-y analysis', note: isFinite(y) ? 'With the stiffness of the cracked section at each depth.' : r.nl.why }); w.add({ id: 's', label: 'Deflection of the top against its limit', sym: 'y_{s}/y_{max}', eq: '\\frac{y_{s}}{y_{max}} \\le 1.0', sub: isFinite(y) ? `\\frac{${n(y, 3)}}{${n(c.yS)}}` : '', value: isFinite(y) ? y / c.yS : 'not stable', d: 2, ok: y <= c.yS, ratio: isFinite(y), ref: A10 + 'Arts. 10.5.2.2, 10.8.2.3' }); checks.push({ id: 'la.s', step: 'la.s', label: 'Deflection of the top, Service', ratio: y / c.yS }); r.gov = true; } else if (act.length) checks.push({ id: 'la.s', step: '', label: 'Deflection of the top: no Service load', ratio: null, go: 'in|load' });
    const bad = act.filter(r => r.ls !== 'svc' && !r.nl.ok); bad.forEach(r => checks.push({ id: 'la.n' + r.i, step: '', label: `Lateral analysis, ${r.l.name}: no equilibrium`, ratio: Infinity }));
    const fx = act.filter(r => r.ls !== 'svc' && r.nl.ok), F = pk(fx, r => (r.nl.fix == null ? P.geom.L : r.nl.fix)), fix = F ? (F.nl.fix == null ? null : F.nl.fix) : 0; if (F) w.add({ id: 'fx', label: 'Depth of practical fixity below the top of the shaft', sym: 'x_{f}', value: fix == null ? 'not reached' : fix, unit: fix == null ? '' : 'ft', d: 1, ref: G10 + 'Sec. 9.3.3', note: `Below it the moment stays under 5 % of its largest value (${F.l.name}).` });
    return { rows, act, checks, steps: w.steps, fix, pm, recs: { str: records(R, 'str'), ext: records(R, 'ext') } };
  }
  window.DSLateral = { lateral, solve, records, kSand, E50, MODEL };
})();
