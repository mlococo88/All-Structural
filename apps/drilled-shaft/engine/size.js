/* apps/drilled-shaft/engine/size.js — finds sizes that pass (window.DSSize). No DOM. Created 2027-01-01.
     size(P) -> { issues } | { changes: [{ path, label, unit, from, to, why }], left: [checks that still fail], found, res (the run with the changes), P (the project with them), runs }
   Order: for each diameter, from the present one up in steps of 0.5 ft: the shortest shaft in steps of 1 ft (up to 40 diameters) whose axial, group, settlement and
   lateral checks pass; the longitudinal bars with the least steel; the hoops or spiral with the least steel; the length of the full cage. Repeated once with the new bars, because they
   change the stiffness. Every trial is the whole design. The soil, the loads and the factors are not changed. */
(function () {
  'use strict';
  const M = () => window.DSModel, RN = () => window.DSRun, AX = /^(ax|gp|st)\./, LA = /^la\./, BAR = /^(rc\.(p|t|b)|rb\.(min|max|sp)$)/, TIE = /^(rc\.(v|avm|sm)$|rb\.(sa|st)$)/, fail = (r, re) => r.checks.filter(c => re.test(c.id) && c.ratio != null && !(c.ratio <= 1 + 1e-9)), top = (r, re) => Math.max(0, ...fail(r, re).map(c => c.ratio));
  /* bars by steel area: #8 to #14, an even number from 6 up, between the least and 4 percent, far enough apart */
  function bars(P, r) {
    const o = [], B = M().BARS, D = 12 * (P.sock.on ? Math.min(P.sock.D, P.geom.D) : P.geom.D), Ag = Math.PI * 36 * P.geom.D * P.geom.D, cm = Math.max(5, 5 * P.conc.agg); [8, 9, 10, 11, 14].forEach(s => { const [db, A] = B[s], ring = Math.PI * (D - 2 * P.bars.cover - db); for (let n = 6; n <= 80 && ring / n - db >= cm - 1e-9; n += 2) { const rho = n * A / Ag; if (rho >= r.C.rmin - 1e-9 && rho <= 0.04) o.push({ n, s, A: n * A }); } }); return o.sort((a, b) => a.A - b.A || a.n - b.n);
  }
  function ties(P) { const o = [], B = M().BARS, cm = Math.max(5, 5 * P.conc.agg); [4, 5, 6, 7, 8].forEach(d => [12, 10, 9, 8, 7, 6].forEach(s => { if (s - B[d][0] >= cm - 1e-9) o.push({ d, s, A: B[d][1] / s }); })); return o.sort((a, b) => a.A - b.A || b.s - a.s); }

  function size(P0) {
    const P = M().copy(P0); let runs = 0, r; const run = q => { runs++; return RN().run(P, q ? { quick: true } : null); }; r = run(); if (r.issues.length) return { issues: r.issues };
    const gap = Math.max(0.5, P0.geom.D - P0.sock.D), zs = Math.max(0, P.geom.scour, P.geom.scourX), D0 = Math.max(P0.geom.D, P.conc.colD != null ? Math.ceil(P.conc.colD * 2) / 2 : 0); let found = false;
    /* the shortest shaft of this diameter; stops early when more length no longer helps against the lateral loads */
    const length = () => {
      const D = P.geom.D, L0 = Math.ceil(Math.max(zs + 2 * D, 10, P.sock.on ? P.sock.z + 1 : 0) + P.geom.stick), L1 = Math.floor(40 * D + P.geom.stick); let best = Infinity, at = L0;
      for (let L = L0; L <= L1; L++) { P.geom.L = L; r = run(true); if (r.issues.length || fail(r, AX).length) continue; r = run(); const t = top(r, LA); if (!t) return true; if (t < best * 0.99) { best = t; at = L; } else if (L >= at + 2 * D) return false; } return false;
    };
    const pick = (O, put, re) => { if (!O.length) return false; const ok = i => { put(O[i]); r = run(); return !fail(r, re).length; }; let lo = 0, hi = O.length - 1; if (!ok(hi)) return false; while (lo < hi) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m + 1; } for (; lo < O.length; lo++) if (ok(lo)) return true; return false; };
    const cage = () => {
      const b = P.bars; if (fail(r, BAR).length && !pick(bars(P, r), o => { b.n = o.n; b.size = o.s; if (b.two) b.n2 = Math.max(6, Math.min(b.n, 2 * Math.ceil(b.n / 4))); }, BAR)) return false;
      const ct = b.cover - M().BARS[P.tie.size][0]; if (ct < 3) { b.cover = Math.ceil((3 + M().BARS[P.tie.size][0]) * 2) / 2; r = run(); } if (fail(r, TIE).length && !pick(ties(P), o => { P.tie.size = o.d; P.tie.s = o.s; }, TIE)) return false;
      if (b.two && fail(r, /^rb\.ext$/).length) { b.z = r.L.fix == null ? P.geom.L : Math.min(P.geom.L, Math.ceil(r.L.fix + 10)); r = run(); } return !fail(r, /./).length;
    };
    for (let D = D0; D <= D0 + 4 + 1e-9 && !found; D += 0.5) { Object.assign(P.bars, P0.bars); Object.assign(P.tie, P0.tie); P.geom.D = D; if (P.sock.on) P.sock.D = D - gap; for (let k = 0; k < 2 && !found; k++) { if (!length()) break; found = cage(); } }
    if (!found) { const q = M().copy(P0); Object.keys(q).forEach(k => { P[k] = q[k]; }); r = run(); }
    const C = [], add = (path, label, unit, why) => { const a = M().get(P0, path), b = M().get(P, path); if (a !== b) C.push({ path, label, unit, from: a, to: b, why }); };
    add('geom.D', 'Diameter of the shaft', 'ft', 'The smallest, from the present one up, with a length that passes'); if (P.sock.on) add('sock.D', 'Diameter of the rock socket', 'ft', 'As much narrower than the shaft as now'); add('geom.L', 'Length of the shaft', 'ft', 'The shortest with which the axial, settlement and lateral checks pass');
    add('bars.n', 'Number of longitudinal bars', '', 'The least steel that passes'); add('bars.size', 'Size of the longitudinal bars', '', 'The least steel that passes'); add('bars.cover', 'Cover on the longitudinal bars', 'in', '3 in over the hoops'); if (P.bars.two) { add('bars.z', 'Length of the full cage', 'ft', '10 ft below the depth of fixity'); add('bars.n2', 'Bars below it', '', 'Half of the bars, at least 6'); }
    add('tie.size', 'Size of the hoops or spiral', '', 'The least steel that passes'); add('tie.s', 'Spacing of the hoops or spiral', 'in', 'The widest that passes with that size'); return { changes: C, left: r.checks.filter(c => c.st === 'fail'), found, res: r, P, runs };
  }
  window.DSSize = { size, bars, ties };
})();
