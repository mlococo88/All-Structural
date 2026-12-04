/* apps/ps-bridge/engine/phiw.js — PHIW: the reduction factor φ_w on the Service I compression limit of a hollow section (window.PSBPhiW).
   Classic script, no DOM. Created 2026-12-04 (engineer, 2026-12-04: "Yes build it, and add the phi_w check too"; fixlog/ps-bridge.md PHIW).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024)
     Table 5.9.2.3.2a-1  compression after losses, nonsegmental: effective prestress + permanent loads 0.45 f′c; effective prestress +
                         permanent + transient loads (and shipping and handling) 0.60 φ_w f′c. φ_w is on the 0.60 limit only.
     Art. 5.9.2.3.2a     φ_w = 1.0 where the web and flange slenderness ratios of Art. 5.6.4.7.1 are not greater than 15; otherwise φ_w of
                         Art. 5.6.4.7.2.
     Art. 5.6.4.7.1      wall slenderness of a hollow rectangular section λ_w = X_u / t (X_u: the clear length of the constant-thickness part
                         of a wall between other walls or the fillets between walls; t: the wall thickness); λ_w over 35 only where the
                         owner accepts the wall's behaviour from analysis and tests.
     Art. 5.6.4.7.2      λ_w ≤ 15: φ_w = 1.0; 15 < λ_w ≤ 25: φ_w = 1 − 0.025 (λ_w − 15); 25 < λ_w ≤ 35: φ_w = 0.75.

   What this applies to (the notes on the Stresses input and output tabs say the same):
     a box beam (R.g.isBox, one rectangular void w_v × h_v on the bottom slab): the two webs (X_u = h_v, t = (w − w_v) / 2), the bottom slab
     (X_u = w_v, t = the wall t_b) and the top slab (X_u = w_v, t = h − t_b − h_v); λ_w = the largest of the four. X_u is the full void side
     (the 3 × 3 in void chamfers are not taken off: a longer X_u, so a λ_w on the safe side).
     Every other section: φ_w = 1.0, as the engine has it: I-girders, bulb tees and NEXT beams are open sections (5.6.4.7 is for hollow
     rectangular sections); solid slabs have no walls; a voided slab's round voids leave no constant-thickness wall (no X_u).
     λ_w > 35: φ_w = 0.75 (the last row of 5.6.4.7.2) and a warning of the design.

   The moved engine (pbd-compute.js computeAll, verbatim, frozen) sets lim.srvC2 = 0.60 f′c (φ_w = 1). AN ENGINE ADDITION MADE APP-SIDE
   (CLAUDE.md §4), as engine/holddown.js: apply(inp, R) runs last in PSBHoldDown.compute and, only where φ_w < 1, replaces
     R.lim.srvC2 = 0.60 φ_w f′c, the check "Srv comp (full)" (lim, r = f / lim, pass), and the interior-support bottom compression
     (5.12.3.3.5; R.cont.svc wB, bPerm, fBot, limBot, rBot, and the check "Srv comp (bot, −M, 5.12.3.3.5)"): the governing station of the half
     span next to the interior support found again with max(f_perm / 0.45 f′c, f_full / 0.60 φ_w f′c), as the engine finds it.
   φ_w = 1.0 (every standard box beam of the library: λ_w ≤ 6.82): R as before, plus R.phiw.
   apply(inp, R) -> R with R.phiw = { applies, why, walls: [{ k, Xu, t, lam }], lam, gov, phi, fc, srvC2_0, srvC2, warn }.
   wallsOf(g) -> the walls of a box (or []); phiOf(lam) -> φ_w. */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const A10 = 'AASHTO LRFD 10th Ed. ';
  const num = v => (typeof v === 'number' && isFinite(v) ? v : +v);
  /* phiOf(λ_w): Art. 5.6.4.7.2 */
  function phiOf(lam) {
    if (!(lam > 15)) return 1;
    if (lam <= 25) return 1 - 0.025 * (lam - 15);
    return 0.75;
  }
  /* wallsOf(g): the walls of a box beam's rectangular cell, [] for any other section */
  function wallsOf(g) {
    if (!g || !g.isBox || !g.box) return [];
    const b = g.box, w = num(b.w), h = num(g.h), tb = num(b.wall), wv = num(b.voidW), hv = num(b.voidH);
    if (!(wv > 0 && hv > 0 && w > wv && h > tb + hv && tb > 0)) return [];
    const tw = (w - wv) / 2, tt = h - tb - hv;
    return [
      { k: 'web', name: 'Webs', Xu: hv, t: tw, xs: 'h_v', ts: 't_w' },
      { k: 'top', name: 'Top slab', Xu: wv, t: tt, xs: 'w_v', ts: 't_t' },
      { k: 'bot', name: 'Bottom slab', Xu: wv, t: tb, xs: 'w_v', ts: 't_b' }
    ].map(q => Object.assign(q, { lam: q.Xu / q.t }));
  }
  const why = g => (!g ? '' : g.isNext ? 'NEXT beam: an open section (two stems), not a hollow rectangular section (5.6.4.7)'
    : g.isDeck ? (g.box && g.box.voids > 0 ? 'voided slab: round voids leave no constant-thickness wall (no X_u, 5.6.4.7.1)' : 'solid slab: no walls')
    : g.isBox ? 'box beam without a rectangular void entered: no walls'
    : 'I-girder / bulb tee: an open section, not a hollow rectangular section (5.6.4.7)');
  const ix = (R, n) => R.checks.findIndex(c => c.n === n);
  function apply(inp, R) {
    if (!R || R.error || !R.lim || !R.g || !Array.isArray(R.checks) || R.phiw) return R;
    const fc = +inp.mat.fc, walls = wallsOf(R.g), srvC2_0 = R.lim.srvC2;
    if (!walls.length) { R.phiw = { applies: false, why: why(R.g), walls: [], lam: null, phi: 1, fc, srvC2_0, srvC2: srvC2_0 }; return R; }
    const gov = walls.reduce((a, q) => (q.lam > a.lam ? q : a), walls[0]), lam = gov.lam, phi = phiOf(lam);
    const P = R.phiw = { applies: true, why: '', walls, lam, gov: gov.k, phi, fc, srvC2_0, srvC2: srvC2_0, warn: '' };
    if (lam > 35) {
      P.warn = `Box beam wall slenderness λ_w = X_u / t = ${lam.toFixed(1)} > 35 (${gov.name.toLowerCase()}): ${A10}Art. 5.6.4.7.1 allows that only where the owner accepts the wall's behaviour from analysis and tests; φ_w = 0.75 is used (5.6.4.7.2).`;
      if (Array.isArray(R.warns)) R.warns.push(P.warn);
    }
    if (!(phi < 1)) return R;
    const lim = R.lim; lim.srvC2 = 0.60 * phi * fc; P.srvC2 = lim.srvC2;
    const k = ix(R, 'Srv comp (full)');
    if (k >= 0) { const c = R.checks[k]; c.lim = lim.srvC2; c.r = c.v / lim.srvC2; c.pass = c.r <= 1.0001; }
    // 5.12.3.3.5: the bottom compression near an interior support (the engine's own station set and rule, the new 0.60 limit)
    const v = R.cont && R.cont.svc, U = R.cont && R.cont.unit;
    if (v && U && Array.isArray(R.grid)) {
      const L = R.L, near = x => (U.s > 1 && x <= L / 2 + 1e-9) || (U.s < U.spans.length && x >= L / 2 - 1e-9);
      const gp = R.grid.filter(r => near(r.x) && typeof r.s1BotN === 'number');
      if (gp.length) {
        const rB = r => Math.max(r.s1BotN / lim.srvC1, r.s2BotN / lim.srvC2);
        const wB = gp.reduce((b, r) => (rB(r) > rB(b) ? r : b), gp[0]), bPerm = wB.s1BotN / lim.srvC1 >= wB.s2BotN / lim.srvC2;
        Object.assign(v, { wB, bPerm, fBot: bPerm ? wB.s1BotN : wB.s2BotN, limBot: bPerm ? lim.srvC1 : lim.srvC2, rBot: rB(wB) });
        const kb = ix(R, 'Srv comp (bot, −M, 5.12.3.3.5)');
        if (kb >= 0) { const c = R.checks[kb]; Object.assign(c, { v: v.fBot, lim: v.limBot, r: v.rBot, loc: wB.x, pass: v.rBot <= 1.0001 }); }
      }
    }
    return R;
  }
  /* steps(add, R, n): the worked φ_w (Stresses output tab, before lim.srvC2; called by engine/worked-stress.js) */
  function steps(add, R, n) {
    const P = R && R.phiw; if (!P) return;
    if (!P.applies) { add({ id: 'lim.phiw', label: 'Hollow-section reduction factor φ_w', sym: '\\phi_{w}', value: 1, unit: '', d: 2, ref: A10 + 'Art. 5.9.2.3.2a, 5.6.4.7',
      note: `φ_w = 1.0: ${P.why}.` }, 1, 'phiw.phi'); return; }
    const g = R.g, b = g.box;
    P.walls.forEach(q => {
      const tS = q.k === 'web' ? `\\frac{${n(b.w, 2)} - ${n(b.voidW, 2)}}{2}` : q.k === 'top' ? `${n(g.h, 2)} - ${n(b.wall, 2)} - ${n(b.voidH, 2)}` : '';
      add({ id: 'lim.lamw.' + q.k, label: `Wall slenderness, ${q.name.toLowerCase()} (X_u = ${q.k === 'web' ? 'void height h_v' : 'void width w_v'}${tS ? `, t = ${q.k === 'web' ? '(w − w_v) / 2' : 'h − t_b − h_v'}` : ', t = the wall t_b'})`, sym: `\\lambda_{w,${q.k}}`,
        eq: `\\frac{X_{u}}{t} = \\frac{${q.xs}}{${q.ts}}`, sub: `\\frac{${n(q.Xu, 2)}}{${tS ? tS : n(q.t, 2)}}`, value: q.lam, unit: '', d: 2, ref: A10 + 'Art. 5.6.4.7.1',
        note: q.k === 'web' ? 'X_u: the full void side (the void chamfers are not taken off, a longer X_u: on the safe side).' : '' }, q.Xu / q.t);
    });
    const lam = P.lam, phi = P.phi;
    const eq = lam <= 15 ? '\\lambda_{w} \\le 15:\\ \\phi_{w} = 1.0' : lam <= 25 ? '15 < \\lambda_{w} \\le 25:\\ \\phi_{w} = 1 - 0.025(\\lambda_{w} - 15)' : '\\lambda_{w} > 25:\\ \\phi_{w} = 0.75';
    add({ id: 'lim.phiw', label: `Hollow-section reduction factor φ_w (λ_w = ${n(lam, 2)}, the ${P.walls.find(q => q.k === P.gov).name.toLowerCase()})`, sym: '\\phi_{w}', eq,
      sub: lam > 15 && lam <= 25 ? `1 - 0.025(${n(lam, 2)} - 15)` : '', value: phi, unit: '', d: 3, ref: A10 + 'Art. 5.9.2.3.2a, 5.6.4.7.2',
      note: 'φ_w multiplies the 0.60 f′c limit only (Table 5.9.2.3.2a-1); the 0.45 f′c limit has no φ_w.' + (P.warn ? ' ' + P.warn : '') }, phiOf(lam), 'phiw.phi');
  }
  /* note(R): the plain-text statement of what φ_w is here and why (the Stresses input and output tabs, the Report) */
  function note(R) {
    const P = R && R.phiw; if (!P) return '';
    const head = 'φ_w (AASHTO LRFD 10th Ed. Table 5.9.2.3.2a-1, Art. 5.9.2.3.2a) multiplies only the 0.60 f′c Service I compression limit (permanent + transient loads), never the 0.45 f′c limit. ';
    if (!P.applies) return head + `φ_w = 1.0 here: ${P.why}.`;
    const g = P.walls.find(q => q.k === P.gov);
    return head + `Box beam: wall slenderness λ_w = X_u / t (Art. 5.6.4.7.1) of the webs (X_u = void height), the top and the bottom slab (X_u = void width), the void chamfers not taken off (a longer X_u, on the safe side); the largest, ${P.lam.toFixed(2)} (${g.name.toLowerCase()}), gives φ_w = ${P.phi.toFixed(3)} (Art. 5.6.4.7.2: 1.0 up to 15, 1 − 0.025(λ_w − 15) up to 25, 0.75 up to 35)${P.phi < 1 ? `, so the limit is 0.60(${P.phi.toFixed(3)}) f′c = ${P.srvC2.toFixed(3)} ksi at midspan and near an interior support` : ''}. I-girders, bulb tees and NEXT beams (open sections), solid slabs and round-voided slabs take φ_w = 1.0.` + (P.warn ? ' ' + P.warn : '');
  }
  W.PSBPhiW = { apply, steps, phiOf, wallsOf, note };
})();
