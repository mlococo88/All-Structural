/* apps/concrete-column/engine/size.js — finds sizes that pass (window.CCSize). No DOM. Created 2027-01-01.
     size(P) -> { issues } | { changes: [{ path, label, unit, from, to, why }], left: [checks that still fail], found, res (the run with the changes), P (the project with them), runs }
   Order: the section as it is, then larger in steps of 2 in (both sides of a rectangle): the longitudinal bars with the least steel; the legs, the size and the spacing of the ties or the
   spiral. What no size changes (the materials, laps where none are allowed, the lengths into the members above and below, a thick cover) is left as it is. Every trial is the whole design. The loads, the concrete, the lengths and the factors are not changed. */
(function () {
  'use strict';
  const M = () => window.CCModel, RN = () => window.CCRun, BAR = /^(pm\.|sl\.|ck\.|rb\.(min|max|n|sz|sp)$|dv\.(big|mid|fit)$|sm\.(c[xy][tb]|pd[xy]|cj|w2)$)/, MID = /^(v\.|rb\.(ts|s1|s2|sr|l[bh])$|sm\.(sb|hx|a[bh]|ld|w[13v])$)/, END = /^(ve\.|sm\.(s|ash|p[bh]|full)$)/, GEO = /^sm\.(dim|asp|bb[xy]|hb[xy])$/, FIX = (c, P) => !/^(dv\.(no|a[tb])|sm\.(f[cly]|fyt|cv))$/.test(c.id) && !(c.id === 'dv.mid' && P.join.at !== 'mid'), fail = (r, re) => r.checks.filter(c => re.test(c.id) && !(c.ratio <= 1 + 1e-9) && FIX(c, r.P));
  /* bars by steel area, from #6 to #11, evenly spread over the faces, between the least and the most steel (4 percent at most, 8 if the limit is lower than the least) */
  function bars(P, r) {
    const o = [], B = M().BARS, S = r.S, T = r.T, hi = Math.max(T.rmin * 1.05, Math.min(T.rmaxS, 0.04)), d0 = P.tie.cover + S.dt, cm = db => (P.code === 'aci' ? Math.max(1.5, 1.5 * db, 4 / 3 * P.conc.agg) : Math.max(1.5, 1.5 * db, 1.5 * P.conc.agg));
    [6, 7, 8, 9, 10, 11].forEach(s => { const [db, A] = B[s], off = d0 + db / 2, add = (n, q) => { const rho = n * A / S.Ag; if (rho >= T.rmin - 1e-9 && rho <= hi + 1e-9) o.push(Object.assign({ size: s, A: n * A, c: n }, q)); };
      if (S.round) { const Dr = S.D - 2 * off; for (let n = 6; n <= 60 && Dr * Math.sin(Math.PI / n) - db >= cm(db); n += 2) add(n, { n }); return; } const X = S.b - 2 * off, Y = S.h - 2 * off; for (let nb = 2; nb <= 40 && X / (nb - 1) - db >= cm(db); nb++) { const k = Math.max(1, Math.round(Y / X * (nb - 1))); [k, k + 1].forEach(j => { if (Y / j - db >= cm(db) && X / (nb - 1) <= 18 && Y / j <= 18) add(2 * nb + 2 * (j + 1) - 4, { nb, nh: j + 1 }); }); } });
    return o.sort((a, b) => a.A - b.A || a.c - b.c);
  }
  function size(P0) {
    const P = M().copy(P0); let runs = 0, r; const run = () => { runs++; return RN().run(P); }; r = run(); if (r.issues.length) return { issues: r.issues }; const q = P.crit[P.code], t = P.tie, b = P.bars, y = r.Q ? r.Q.sys : {}, k8 = id => id === 'dv.k8', Md = { test: id => MID.test(id) || (!y.close && k8(id)) }, En = { test: id => END.test(id) || (!!y.close && k8(id)) }; let found = false;
    const pick = (O, put, re) => { if (!O.length) return false; const ok = i => { put(O[i]); r = run(); return !fail(r, re).length; }; let lo = 0, hi = O.length - 1; if (!ok(hi)) { for (let i = hi - 1; i >= 0 && i > hi - 6; i--) if (ok(i)) { hi = i; break; } if (fail(r, re).length) return false; } while (lo < hi) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m + 1; } for (; lo < O.length; lo++) if (ok(lo)) return true; return false; };
    /* ties: the smallest size and the fewest legs with which a spacing passes; then the widest spacing, between the end regions and in them */
    const ties = () => {
      if (!fail(r, Md).length && !fail(r, En).length) return true; const sp = t.type === 'spiral', need = (m, c) => window.CCDetail.legs(m, c, 6), F = r.T.F, L = F ? [[need(F[0].m, F[0].c - r.S.db), need(F[1].m, F[1].c - r.S.db)], [F[0].m, F[1].m]].filter((v, i, a) => !i || v.join() !== a[0].join()) : [null];
      for (const d of [3, 4, 5, 6]) { if (!sp && d < 4 && b.size > 10) continue; for (const l of L) {
        t.size = d; if (l) { t.lh = Math.max(2, l[0]); t.lb = Math.max(2, l[1]); } const S1 = []; if (sp) for (let s = 1.5; s <= 6; s += 0.25) S1.push(s); else for (let s = 3; s <= 18; s++) S1.push(s); if (!pick(S1.slice().reverse(), s => { t.s = s; }, Md)) continue;
        if (!y.ends) return true; const S2 = [], t1 = t.s; for (let s = 2; s <= 6; s += 0.5) S2.push(s); if (pick(S2.reverse(), s => { P.seis.s = s; if (r.Q.full) t.s = Math.min(t1, s); }, En)) return true; } } return false;
    };
    const D0 = M().copy(P0.sec); for (let k = 0; k <= 20 && !found; k++) {
      ['bars', 'tie', 'seis'].forEach(g => Object.assign(P[g], M().copy(P0[g]))); if (P.sec.shape === 'round') P.sec.D = D0.D + 2 * k; else { P.sec.b = D0.b + 2 * k; P.sec.h = D0.h + 2 * k; } if (t.cover < q.cover) t.cover = q.cover; r = run(); if (r.issues.length || fail(r, GEO).length) continue;
      if (fail(r, BAR).length && !pick(bars(P, r), o => { b.size = o.size; if (o.n) b.n = o.n; else { b.nb = o.nb; b.nh = o.nh; } }, BAR)) continue; if (!ties()) continue; found = !fail(r, /./).length || (fail(r, BAR).length > 0 && pick(bars(P, r), o => { b.size = o.size; if (o.n) b.n = o.n; else { b.nb = o.nb; b.nh = o.nh; } }, /./));
    }
    if (!found) { const c = M().copy(P0); Object.keys(c).forEach(k => { P[k] = c[k]; }); r = run(); }
    const C = [], add = (path, label, unit, why) => { const a = M().get(P0, path), v = M().get(P, path); if (a !== v) C.push({ path, label, unit, from: a, to: v, why }); }, big = 'The smallest, in steps of 2 in, with bars and ties that pass', least = 'The least steel that passes', hold = 'Holds the corner bars and every other bar, or every bar';
    if (P.sec.shape === 'round') add('sec.D', 'Diameter', 'in', big); else { add('sec.b', 'Width b', 'in', big); add('sec.h', 'Depth h', 'in', big); } if (P.sec.shape === 'round') add('bars.n', 'Number of bars', '', least); else { add('bars.nb', 'Bars in each face along b', '', least); add('bars.nh', 'Bars in each face along h', '', least); } add('bars.size', 'Size of the bars', '', least);
    add('tie.cover', 'Cover on the ties', 'in', 'The least cover of the Factors tab'); add('tie.size', t.type === 'spiral' ? 'Size of the spiral' : 'Size of the ties', '', 'The smallest that passes'); if (P.sec.shape === 'rect') { add('tie.lh', 'Legs parallel to h', '', hold); add('tie.lb', 'Legs parallel to b', '', hold); } add('tie.s', t.type === 'spiral' ? 'Pitch of the spiral' : 'Spacing of the ties', 'in', 'The widest that passes'); if (y.ends) add('seis.s', 'Spacing in the end regions', 'in', 'The widest that passes');
    return { changes: C, left: r.checks.filter(c => c.st === 'fail'), found, res: r, P, runs };
  }
  window.CCSize = { size, bars };
})();
