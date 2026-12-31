/* apps/mse-wall/engine/size.js — finds sizes that pass (window.MSESize). No DOM. Created 2026-12-31.
     size(P) -> { issues } | { changes: [{ path, label, unit, from, to, why }], left: [checks that still fail], res (the run with the changes), P (the project with them), runs }
   Order: embedment; then the shortest reinforcement (steps of 0.5 ft, one length for every layer, up to 2H + the slope) with which the outside checks pass and
   every layer has a choice that passes; then, layer by layer, the weakest choice that passes. A choice is a type and a number of elements in one module
   (sheets keep their number). Every trial is the whole design. The spacing of the layers, the facing and the soils are not changed. */
(function () {
  'use strict';
  const M = () => window.MSEModel, RN = () => window.MSERun, up = (v, s) => Math.ceil(v / s - 1e-9) * s, OUT = /^(ex\.|eq\.(s|ec|b)$|in\.Le|ly\.L$)/;
  const bad = c => c.ratio != null && c.ratio > 1 + 1e-9;
  function options(P) {
    const w = P.face.wp, sheet = P.rein.cls === 'sheet', T = window.MSEInternal.types(P), o = [], lo = P.face.type === 'panel' ? 2 : 1;
    T.forEach(t => { const hi = Math.min(12, Math.floor(12 * w / t.b + 1e-9)); if (sheet) o.push({ k: t.k, n: 0, s: t.R }); else for (let n = Math.min(lo, Math.max(1, hi)); n <= hi; n++) o.push({ k: t.k, n, s: n * t.R }); }); return o.sort((a, b) => a.s - b.s || a.n - b.n);
  }
  /* the layers that fail, from every limit state */
  function failing(r) { const F = new Set(), t = v => v != null && v > 1 + 1e-9; r.I.layers.forEach(l => { if (t(l.rup) || t(l.po) || t(l.con) || t(l.str)) F.add(l.i); }); [r.Q, r.T].forEach(X => { if (X) X.layers.forEach(y => { if (t(y.rup) || t(y.po) || t(y.con)) F.add(y.i); }); }); return F; }

  function size(P0) {
    const P = M().copy(P0); let runs = 0; const go = () => { runs++; return RN().run(P); }; let r = go(); if (r.issues.length) return { issues: r.issues };
    if (P.geom.emb < r.Y.emb - 1e-9) P.geom.emb = up(r.Y.emb, 0.5);
    const O = options(P), N0 = P.layers.map(l => l.n), put = (i, j) => { P.layers[i].k = O[j].k; P.layers[i].n = O[j].n || N0[i]; }, L0 = up(r.Y.Lmin, 0.5), L1 = 2 * P.geom.H + r.R.Sb + 10; let done = false;
    for (let L = L0; L <= L1 && !done; L += 0.5) {
      P.geom.L = L; P.layers.forEach((l, i) => put(i, O.length - 1)); r = go(); if (r.checks.some(c => OUT.test(c.id) && bad(c))) continue; if (r.I.m !== 'ssm' && failing(r).size) continue;
      const J = P.layers.map(() => 0); J.forEach((j, i) => put(i, j)); for (let k = 0; k <= O.length * P.layers.length; k++) { r = go(); const F = failing(r); if (!F.size) { done = true; break; } let stuck = false; F.forEach(i => { if (J[i] < O.length - 1) { J[i]++; put(i, J[i]); } else stuck = true; }); if (stuck) break; }
    }
    if (!done) { P.geom.L = P0.geom.L; P.layers = M().copy(P0.layers); r = go(); }
    const C = [], add = (path, label, unit, why) => { const a = M().get(P0, path), b = M().get(P, path); if (a !== b) C.push({ path, label, unit, from: a, to: b, why }); };
    add('geom.L', 'Length of the reinforcement', 'ft', 'The shortest with which sliding, eccentricity, bearing and pullout pass'); add('geom.emb', 'Embedment', 'ft', 'The least for the height, the ground in front, frost and scour');
    P.layers.forEach((l, i) => { add(`layers.${i}.k`, `Layer ${i + 1}, type`, '', 'The weakest that passes'); add(`layers.${i}.n`, `Layer ${i + 1}, elements in a module`, '', 'The fewest that pass'); });
    return { changes: C, left: r.checks.filter(c => c.st === 'fail'), found: done, res: r, P, runs };
  }
  window.MSESize = { size, options };
})();
