/* apps/drilled-shaft/engine/axial.js — axial compression and uplift of one shaft (window.DSAxial). No DOM. Created 2027-01-01.
     phiS(P, kind, ls, up), phiT(P, kind, ls)   resistance factors (Table 10.5.5.2.4-1; 1.0 and 0.80 uplift in the Extreme Event)
     sums(P, pf) -> { Rs, Rp, fRs, fRp, fR, fU }   nominal and factored side, tip, total, uplift (kip) of a profile (soil.js)
     weight(R, zg) -> { eff, net }   weight of the shaft (kip): effective (buoyant below the water), and less the soil it replaces
     axial(R) -> { str, ext, rows, checks, steps, depth }   AASHTO LRFD 10th Ed. Art. 10.8.3.5, 10.8.3.7 */
(function () {
  'use strict';
  const A10 = 'AASHTO LRFD 10th Ed. ', n = (x, d) => window.SharedSteps.n(x, d), SO = () => window.DSSoil, GC = 0.15;
  const LS = { str: 'Strength', svc: 'Service', ext: 'Extreme Event' }, one = P => (P.crit.single ? 0.8 : 1);
  const phiS = (P, k, ls, up) => { const c = P.crit; if (k === 'none') return 0; if (ls === 'ext') return up ? c.ux : 1; return one(P) * (up ? { clay: c.uc, sand: c.us, igm: c.ui, rock: c.ur } : { clay: c.cs, sand: c.ss, igm: c.is, rock: c.rs })[k]; };
  const phiT = (P, k, ls) => { const c = P.crit; return k === 'none' ? 0 : ls === 'ext' ? 1 : one(P) * { clay: c.ct, sand: c.st, igm: c.it, rock: c.rt }[k]; };
  function sums(P, pf) { let Rs = 0, fRs = 0, fU = 0; pf.S.forEach(s => { Rs += s.Rn; fRs += phiS(P, s.kind, pf.ls) * s.Rn; fU += phiS(P, s.kind, pf.ls, true) * s.Rn; }); const fRp = phiT(P, pf.T.kind, pf.ls) * pf.T.Rn; return { Rs, Rp: pf.T.Rn, fRs, fRp, fR: fRs + fRp, fU }; }
  function weight(R, zg) {
    const P = R.P, cut = [R.z0, R.zt, zg, R.zw, P.sock.on ? P.sock.z : null, ...P.layers.map(l => l.top)].filter(z => z != null && z >= R.z0 - 1e-9 && z <= R.zt + 1e-9).sort((a, b) => a - b); let eff = 0, net = 0;
    for (let i = 0; i + 1 < cut.length; i++) { const a = cut[i], b = cut[i + 1], m = (a + b) / 2, D = R.D(m), V = Math.PI * D * D / 4 * (b - a), wb = V * (GC - (R.below(m) ? SO().GW : 0)); eff += wb; net += m < zg ? wb : V * (GC - P.layers[R.lay(m)].g / 1000); } return { eff, net };
  }

  function axial(R) {
    const P = R.P, str = SO().profile(R, 'str'), ext = SO().profile(R, 'ext'), W = { str: weight(R, str.zg), ext: weight(R, ext.zg) }, w = window.SharedSteps.work('ax'), checks = [], rows = [], has = ls => P.loads.some(l => l.ls === ls), out = { str, ext, W, rows, checks }; let any = false;
    [['str', str, 's'], ['ext', ext, 'x']].forEach(([ls, pf, x]) => {
      const t = pf.sum = sums(P, pf), c = P.crit, W1 = W[ls]; if (ls === 'ext' && !has('ext')) return; const nm = LS[ls], S = pf.S.filter(s => s.Rn > 0), sumS = up => S.map(s => `${n(phiS(P, s.kind, ls, up))}(${n(s.Rn, 1)})`).join(' + ') || '0', red = P.crit.single && ls === 'str' ? 'One shaft carries the whole pier: every resistance factor is reduced by 20 %.' : '';
      w.add({ id: 'rs' + x, label: `Factored side resistance, ${nm}`, sym: '\\phi R_{s}', eq: '\\sum\\phi_{qs}R_{s}', sub: sumS(false), value: t.fRs, unit: 'kip', d: 0, ref: A10 + (ls === 'ext' ? 'Art. 10.5.5.3' : 'Table 10.5.5.2.4-1'), note: red });
      w.add({ id: 'rp' + x, label: `Factored tip resistance, ${nm}`, sym: '\\phi R_{p}', eq: '\\phi_{qp}R_{p}', sub: `${n(phiT(P, pf.T.kind, ls))}(${n(t.Rp, 1)})`, value: t.fRp, unit: 'kip', d: 0, ref: A10 + (ls === 'ext' ? 'Art. 10.5.5.3' : 'Table 10.5.5.2.4-1') });
      w.add({ id: 'rr' + x, label: `Factored resistance in compression, ${nm}`, sym: 'R_{R}', eq: '\\phi R_{s} + \\phi R_{p}', sub: `${n(t.fRs, 0)} + ${n(t.fRp, 0)}`, value: t.fR, unit: 'kip', d: 0, ref: A10 + 'Eq. 10.8.3.5-1' });
      const wt = P.wt === 'none' ? 0 : P.wt === 'net' ? W1.net : W1.eff, g = ls === 'ext' ? 1 : c.gDC; if (wt) w.add({ id: 'w' + x, label: P.wt === 'net' ? 'Weight of the shaft less the soil it replaces' : 'Effective weight of the shaft', sym: 'W', value: wt, unit: 'kip', d: 1, note: 'Concrete of 150 pcf, buoyant below the water.' });
      P.loads.filter(l => l.ls === ls).forEach(l => rows.push({ l, ls, Q: l.P + (l.P >= 0 ? g * wt : 0), R: l.P >= 0 ? t.fR : t.fU, up: l.P < 0 }));
      const co = rows.filter(r => r.ls === ls && !r.up), up = rows.filter(r => r.ls === ls && r.up), mx = L => L.reduce((a, b) => (!a || Math.abs(b.Q) > Math.abs(a.Q) ? b : a), null), C = mx(co), U = mx(up);
      if (C) { any = true; C.ratio = C.Q / t.fR; if (wt) w.add({ id: 'q' + x, label: `Largest factored load: ${C.l.name}`, sym: 'Q_{u}', eq: 'P_{u} + \\gamma_{DC}W', sub: `${n(C.l.P, 0)} + ${n(g)}(${n(wt, 1)})`, value: C.Q, unit: 'kip', d: 0 });
        w.add({ id: 'c' + x, label: `Compression, ${C.l.name}`, sym: 'Q_{u}/R_{R}', eq: '\\frac{Q_{u}}{R_{R}} \\le 1.0', sub: `\\frac{${n(C.Q, 0)}}{${n(t.fR, 0)}}`, value: C.ratio, d: 2, ok: C.ratio <= 1 + 1e-9, ratio: true, ref: A10 + 'Art. 10.8.3.5' }); checks.push({ id: 'ax.c' + x, step: 'ax.c' + x, label: `Compression, ${nm}`, ratio: C.ratio }); }
      if (U) { any = true; w.add({ id: 'ru' + x, label: `Factored uplift resistance, ${nm}`, sym: 'R_{R,u}', eq: '\\sum\\phi_{up}R_{s}', sub: sumS(true), value: t.fU, unit: 'kip', d: 0, ref: A10 + (ls === 'ext' ? 'Art. 10.5.5.3.2' : 'Eq. 10.8.3.7.2-1, Table 10.5.5.2.4-1'), note: 'The side resistance is taken as in compression. No suction at the tip is counted.' });
        const gW = c.gDCm * W1.eff, Qn = w.add({ id: 'qu' + x, label: `Net factored uplift: ${U.l.name}`, sym: 'Q_{up}', eq: '-P_{u} - \\gamma_{DC}W', sub: `${n(-U.l.P, 0)} - ${n(c.gDCm)}(${n(W1.eff, 1)})`, value: Math.max(0, -U.l.P - gW), unit: 'kip', d: 0, ref: 'FHWA-NHI-18-024 Sec. 10.3.6', note: 'The effective weight of the shaft is a load that acts against the uplift, with its least load factor.' });
        U.Qn = Qn; U.ratio = Qn > 0 ? Qn / t.fU : 0; w.add({ id: 'u' + x, label: `Uplift, ${U.l.name}`, sym: 'Q_{up}/R_{R,u}', eq: '\\frac{Q_{up}}{R_{R,u}} \\le 1.0', sub: `\\frac{${n(Qn, 0)}}{${n(t.fU, 0)}}`, value: U.ratio, d: 2, ok: U.ratio <= 1 + 1e-9, ratio: true, ref: A10 + 'Art. 10.8.3.7.2' }); checks.push({ id: 'ax.u' + x, step: 'ax.u' + x, label: `Uplift, ${nm}`, ratio: U.ratio }); }
      rows.filter(r => r.ls === ls && r.ratio == null).forEach(r => { r.Qn = r.up ? Math.max(0, -r.l.P - c.gDCm * W1.eff) : r.Q; r.ratio = r.up ? r.Qn / t.fU : r.Q / t.fR; });
    });
    out.own = has('ext') && (P.geom.scour !== P.geom.scourX || P.layers.some(l => l.liq && l.top < R.zt));   // the Extreme Event has nominal resistances of its own
    if (!any) checks.push({ id: 'ax.none', step: '', label: 'Compression or uplift: no Strength or Extreme Event load', ratio: null, go: 'in|load' });
    out.steps = w.steps; return out;
  }
  /* factored resistance against the depth of the tip: the same shaft cut or lengthened, one diameter below the scoured ground to 1.3 times its depth */
  function depths(R, step) {
    const P = window.DSModel.copy(R.P), o = [], zg = Math.max(0, P.geom.scour, R.z0), d = step || Math.max(1, Math.round(R.zt / 60)); for (let z = Math.ceil(zg + 1.5 * P.geom.D); z <= R.zt * 1.3; z += d) { P.geom.L = z - R.z0; const q = SO().profile(SO().prep(P), 'str'), t = sums(P, q); o.push({ z, fRs: t.fRs, fRp: t.fRp, fR: t.fR, fU: t.fU }); } return o;
  }
  window.DSAxial = { phiS, phiT, sums, weight, axial, depths, LS, GC };
})();
