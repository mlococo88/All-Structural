// ABRW (2026-12-23): calculation fixes carried over from the wall review (AASHTO LRFD 10th Ed.). The expected values are worked by hand in the fix log.
//   1 at-rest pressure, sloping backfill (3.11.5.2; EN 1997-1, 9.5.2)   5 main bars as shrinkage and temperature steel (5.10.6)
//   2 vertical seismic coefficient on the weights (11.6.5)               6 steel stress when the bars do not yield (5.6.2.1)
//   3 bottom steel of the heel, footing on piles (5.12.8.4)              7 bearing, piles and footing with and without LS over the heel (3.4.1, C11.5.6)
//   4 bearing fails with the resultant off the base (10.6.1.3, 11.6.3.2)
// usage: node tests/smoke/abutment-wall-carryover.mjs [abutment_calculator.html]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv[2] || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t = 0.006) => typeof a === 'number' && Math.abs(a - b) <= t;
const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
// a case: default project + js; f(R) runs in the page; cid = a panel whose equations and text are returned
const run = (js, f, tab = 'tab-struct', cid = '') => o.p.evaluate(([js, f, tab, cid]) => {
  S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.ui.tab = tab; buildInputs(); recalcAll(); activateTab(tab);
  const el = cid ? document.querySelector(`#${tab} .panel[data-cid="${cid}"]`) : null;
  return { v: f ? eval('(' + f + ')')(window.LAST_R) : null, warn: WARNINGS.map(w => w.msg), dash: Object.fromEntries(LAST_R.dash.map(d => [d.id, { dc: String(d.dc), pass: d.pass, gov: d.gov, txt: d.txt }])),
    tex: el ? [...el.querySelectorAll('[data-tex]')].map(e => e.getAttribute('data-tex')).join(' | ') : '', txt: el ? el.textContent : '', ke: el ? el.querySelectorAll('.katex-error').length : -1 };
}, [js, f && String(f), tab, cid]);
const D2R = Math.PI / 180, LS = ['Strength I', 'Strength III', 'Strength V', 'Constr — Str I', 'Extreme Event I'];

console.log('1 at-rest pressure, sloping backfill');
let r = await run('S.soil.Kmode = "atrest"; S.geom.beta = 20;', R => ({ K: R.Ksel, EHh: R.EH.EHh, EHv: R.EH.EHv, kah: R.kah, H: R.geo.H }), 'tab-loads', 'o-eh');
{ const K0 = 1 - Math.sin(32 * D2R), kh = K0 * (1 + Math.sin(20 * D2R)), P = 0.5 * kh / Math.cos(20 * D2R) * 0.120 * (22 + 5 * Math.tan(20 * D2R)) ** 2;
  check(near(kh, 0.6309, 1e-4) && near(r.v.K.K, kh / Math.cos(20 * D2R), 1e-9) && r.v.K.iota === 20 && near(r.v.EHh, P * Math.cos(20 * D2R) * 44, 1e-6) && near(r.v.EHv, P * Math.sin(20 * D2R) * 44, 1e-6) && near(r.v.EHh, 944.96, 0.01) && near(r.v.EHv, 343.94, 0.01) && near(r.v.kah, kh, 1e-9),
    `beta 20: K_0h = 0.4701(1 + sin 20) = ${kh.toFixed(4)}; EH_h 704.17 -> ${r.v.EHh.toFixed(2)} kip, EH_v 0 -> ${r.v.EHv.toFixed(2)} kip`);
  check(/K_0\(1\+\\sin\\beta\)/.test(r.tex) && /EN 1997-1/.test(r.txt) && r.ke === 0 && r.warn.some(m => /sloping backfill/.test(m)), 'worked in Tab 1 1.3, source named, message'); }
r = await run('S.soil.Kmode = "blend"; S.geom.beta = 20;', R => ({ K: R.Ksel }));
{ const kh0 = (1 - Math.sin(32 * D2R)) * (1 + Math.sin(20 * D2R)), c = Math.cos(20 * D2R), t = Math.tan(20 * D2R), Kh = 0.5 * (kh0 + r.v.K.Ka * c), Kv = 0.5 * (kh0 * t + r.v.K.Ka * c * t);
  check(near(r.v.K.K, Math.hypot(Kh, Kv), 1e-9) && near(r.v.K.iota, 20, 1e-9), `0.5(K_0 + K_a): K = ${r.v.K.K.toFixed(4)}, still parallel to the backfill`); }
r = await run('S.soil.Kmode = "atrest";', R => R.Ksel); check(near(r.v.K, 0.47008, 1e-5) && r.v.iota === 0 && !r.v.sl, 'level backfill: K_0, horizontal, as before');
r = await run('S.soil.phi = 45; S.soil.Kmode = "atrest"; S.geom.beta = 43;', R => R.Ksel); check(r.v.sl && r.v.sl.kh >= r.v.sl.kaH - 1e-12 && r.v.sl.kh >= r.v.sl.k1 - 1e-12, `never below the horizontal active coefficient (${r.v.sl.k1.toFixed(3)}, ${r.v.sl.kaH.toFixed(3)} -> ${r.v.sl.kh.toFixed(3)})`);
r = await run('S.wing.on = true; S.wing.type = "indep"; S.wing.beta = 15; S.soil.Kmode = "atrest";', R => R.wing.Kst, 'tab-wing', 'o-wing-load');
check(near(r.v.kh, 0.47008 * (1 + Math.sin(15 * D2R)), 1e-4) && r.v.iota === 15 && /EN 1997-1/.test(r.txt) && r.ke === 0, `wingwall, beta_w 15: k_h = ${r.v.kh.toFixed(4)}`);

console.log('2 vertical seismic coefficient on the weights');
const eqF = R => { const hv = ex => { let m = 0; for (const pl of R.permutations('Extreme Event I', true)) { const c = R.comboEffects('Extreme Event I', pl.perm, pl.liveOn, ex); m = Math.max(m, Math.hypot(c.Hx, c.Hy) / c.V); } return m; };
  const V = [...R.permutations('Extreme Event I', true)].map(pl => R.comboEffects('Extreme Event I', pl.perm, pl.liveOn, true)).map(c => ({ V: c.V, Mv: c.Mv })), S1 = [...R.permutations('Strength I', true)].map(pl => R.comboEffects('Strength I', pl.perm, pl.liveOn, true).V);
  return { hv: hv(true), V, S1, g: R.groups.EQv || null, q: R.seis.EQv || null, W: [R.seis.Wparts, R.EV.W, R.wingAb ? R.wingAb.nw * R.wingAb.Wt : 0, R.ap && R.ap.eqWall ? R.ap.Wi : 0], sf: R.checks.shearFric.Pc, hl: [...R.permutations('Extreme Event I')].map(pl => R.heelLoads(R.comboEffects('Extreme Event I', pl.perm, pl.liveOn, false)).wDn) }; };
const q0 = (await run('S.seismic.on = true; S.seismic.As = 0.30;', eqF)).v;
r = await run('S.seismic.on = true; S.seismic.As = 0.30; S.seismic.kv = 0.10;', eqF, 'tab-stab', 'o-mo');
{ const W = r.v.W.reduce((a, b) => a + b, 0);
  check(!q0.g && near(r.v.W[1], 0.12 * 19 * 5 * 44, 1e-6) && near(-r.v.g.V, 0.10 * W, 1e-6) && r.v.V.every((c, i) => near(c.V, q0.V[i].V - 0.10 * W, 1e-6) && near(c.Mv, q0.V[i].Mv + r.v.g.Mv, 1e-6)) && r.v.S1.every((v, i) => near(v, q0.S1[i], 1e-9)),
    `k_v 0.10: every Extreme Event I sum V is less 0.10 x (${r.v.W.map(x => x.toFixed(1)).join(' + ')}) = ${(0.1 * W).toFixed(2)} kip; Strength I unchanged`);
  check(r.v.hl.every((w, i) => near(w, q0.hl[i] - 0.10 * (0.12 * 19 + 0.15 * 3), 1e-9)), 'heel: soil and footing weights x (1 - k_v): 0.10(2.280 + 0.450) = 0.273 ksf less');
  check(/V_\{EQ,v\} = -k_vW/.test(r.tex) && r.ke === 0, `worked in Tab 3 3.6a; largest H/V ${q0.hv.toFixed(3)} -> ${r.v.hv.toFixed(3)}`); }
r = await run('S.seismic.on = true; S.seismic.As = 0.30; S.seismic.kv = 0.10; S.apSlab.on = true;', eqF); check(r.v.q.parts.some(x => x.n === 'approach slab') && r.v.W[3] > 0 && near(r.v.q.W, r.v.W.reduce((a, b) => a + b, 0), 1e-6), 'approach slab on the shelf included, as in the horizontal inertia');
r = await run('S.seismic.on = true; S.seismic.As = 0.30; S.seismic.kv = 0.10; S.wing.on = true; S.wing.type = "indep";', R => ({ g: R.wing.stab.G }), 'tab-wing', 'o-wing-stab');
{ const G = r.v.g, W = ['DCst', 'DCbt', 'DCf', 'EVbt', 'EVh', 'EVw'].reduce((a, k) => a + G[k].V, 0); check(near(G.EQv.V, -0.10 * W, 1e-9) && /vertical coefficient/.test(r.txt), `independent wing: -0.10 x ${W.toFixed(3)} = ${G.EQv.V.toFixed(3)} kip/ft`); }

console.log('3 bottom steel of the heel on piles');
const hbF = R => { const g = S.geom, act = S.piles.coords.filter(c => c.active !== false), p = R.pile, B = R.geo.B, xb = R.geo.xStemBack, Lf = +g.Lftg || g.Lab, fw = R.footWt; const best = ls => { let m = { M: 0, a: 0 };
    for (const pl of R.permutations(ls)) for (const ex of [false, true]) { const c = R.comboEffects(ls, pl.perm, pl.liveOn, ex), s = c.gset, cc = ls.startsWith('Constr'); if (!(c.V > 0)) continue; const My = c.Mv - c.Mh - c.V * (B / 2 + p.xgc), Mx = c.Mt - c.V * p.ygc;
      const P = act.map(a => c.V / p.n + My * (a.x - p.xgc) / p.Sxx + Mx * (a.y - p.ygc) / p.Syy), w = (cc ? (s.EVC || 0) * S.soil.gamma * R.constrC.hfC : (s.EV || 0) * fw.wSoilHeel) + (s.DCsub || 0) * fw.wFoot + (s.LSv || 0) * fw.wLSv + (cc ? (s.CSvC || s.LSvC || 0) * (R.constrC.qC || 0) : 0);
      for (let a = 0; a <= g.Lheel; a += 0.01) { let M = -w * (g.Lheel - a) ** 2 / 2; act.forEach((q, i) => { const x = B / 2 + q.x - xb; if (x > a) M += P[i] / Lf * (x - a); }); if (M > m.M) m = { M, a, ls }; } } return m; };
  const L = ['Strength I', 'Strength III', 'Strength V'].concat(R.LIMITS['Extreme Event I'] ? ['Extreme Event I'] : []).map(best).reduce((a, b) => b.M > a.M ? b : a), sv = best('Service I'), q = R.heelBot;
  return { ind: L, sv, q: q && { Mu: q.Mu, s: q.s, Ms: q.Ms || 0, ls: q.ls, lAv: q.lAv, ld: q.sec.ld, phiMn: q.sec.phiMn }, toe: R.checks.toeFlex.phiMn, B, hf: R.checks.heelFlex.Mu, face: R.heelDem.face }; };
for (const [n, js, was] of [['3.5 ft heel', 'S.geom.Lheel = 3.5;', 'none (warning)'], ['default', '', 'none (warning)'], ['7 ft heel', 'S.geom.Lheel = 7;', '0'], ['3.5 ft heel, Extreme Event I, A_s 0.30', 'S.geom.Lheel = 3.5; S.seismic.on = true; S.seismic.As = 0.30;', 'none (warning)']]) {
  r = await run('S.fnd.branch = "pile";' + js, hbF, 'tab-struct', 'o-str-Heel bottom'); const q = r.v.q || { Mu: 0, s: 0, Ms: 0 };
  check(near(q.Mu, r.v.ind.M, 0.01) && near(q.Ms, r.v.sv.M, 0.01) && (!q.Mu || (near(q.s, r.v.ind.a, 0.02) && near(q.phiMn, r.v.toe, 1e-9) && r.ke === 0 && r.dash.heelBot && r.dash.heelBotCrack)) && r.v.face === 'top' && !r.warn.some(m => /by hand/.test(m) && /[Hh]eel/.test(m)),
    `${n}: ${was} -> M_bot ${q.Mu.toFixed(2)} kip-ft/ft at ${q.s.toFixed(2)} ft (independent scan ${r.v.ind.M.toFixed(2)}), M_s ${q.Ms.toFixed(2)}`); }
r = await run('S.fnd.branch = "pile"; S.geom.Lheel = 3.5;', () => null, 'tab-struct', 'o-rebar'); check(/full width/.test(r.txt) && /11\.00/.test(r.txt), 'C1 drawn and scheduled over the full width, 11.50 - 2(3 in) = 11.00 ft');
r = await run('S.geom.Ltoe = 2; S.geom.Lheel = 9;', R => !!R.heelBot); check(!r.v && !r.dash.heelBot, 'spread footing, downward loads govern on the heel: no such section (ABHBS: with bottom tension it has one, tests/smoke/abutment-seat-heel-qn.mjs)');

console.log('4 resultant off the base');
r = await run('S.geom.Lheel = 1.5; S.geom.Ltoe = 1;', R => ({ o: R.checks.bearing.out, B: R.geo.B, td: { M: R.toeDem.MtoeUp, ls: R.toeDem.ls } }), 'tab-stab', 'o-brg');
check(near(r.v.o.e, 3.5 - (3341.88 - 4318.63) / 748.66, 0.001) && r.v.o.e > 3.5 && r.v.o.ls === 'Constr — Str I' && r.dash.bearing.dc === 'Infinity' && r.dash.bearing.pass === false && /outside base/.test(r.dash.bearing.txt) && /no contact pressure/.test(r.tex) && r.ke === 0, `e = ${r.v.o.e.toFixed(3)} ft > B/2 = 3.5 ft: bearing 14.84 (left out) -> FAIL`);
r = await run('S.geom.hstem = 45; S.geom.soilH = 50; S.geom.Lheel = 0.5; S.geom.Ltoe = 0.5;', R => ({ c: !!R.checks.bearing.c, off: !!R.checks.bearing.out, toe: R.toeDem.Mu }), 'tab-stab', 'o-brg');
check(!r.v.c && r.v.off && r.dash.bearing.dc === 'Infinity' && r.v.toe > 0 && r.ke === 0, `every combination off the base: fails, the toe is still designed (M_u ${r.v.toe.toFixed(1)} kip-ft/ft)`);
r = await run('', R => !!R.checks.bearing.out); check(!r.v && r.dash.bearing.dc !== 'Infinity', 'on the base: the pressure governs, as before');

console.log('5 main bars as shrinkage and temperature steel');
r = await run('', R => R.checks.ts, 'tab-struct', 'o-ts');
check(['stemM', 'bwM', 'toeM', 'heelM'].every(k => r.dash['ts_' + k]) && near(r.v.stemM.As, 12 / 9, 1e-9) && near(r.v.stemM.req, 1.3 * 168 * 54 / (2 * 222 * 60), 1e-9) && near(r.v.stemM.dc, 0.75, 1e-9) && near(r.v.bwM.dc, 12 / 18, 1e-9) && r.ke === 0, `stem #9 at 9: ${r.v.stemM.As.toFixed(3)} against ${r.v.stemM.req.toFixed(3)} in2/ft, 9 in of 12 in`);
r = await run('S.reinf.stem.sp = 14; S.reinf.toe.size = "4"; S.reinf.toe.sp = 12;', R => R.checks.ts); check(near(r.v.stemM.dc, 14 / 12, 1e-9) && !r.dash.ts_stemM.pass && near(r.v.toeM.dc, 1.3 * 156 * 36 / (2 * 192 * 60) / 0.20, 1e-9) && !r.dash.ts_toeM.pass, `stem bars at 14 in: ${r.v.stemM.dc.toFixed(3)} FAIL; #4 at 12 in the toe: ${r.v.toeM.dc.toFixed(3)} FAIL`);
r = await run('S.stemCut.on = 1; S.stemCut.frac = 50; S.stemCut.zc = 8;', R => R.checks.ts); check(near(r.v.stemC.sp, 18, 1e-9) && near(r.v.stemC.As, 2 / 3, 1e-9) && !r.dash.ts_stemC.pass, 'half the stem bars cut: 18 in above the cut-off FAIL');

console.log('6 steel stress when the bars do not yield');
r = await run('S.reinf.stem.size = "11"; S.reinf.stem.sp = 3; S.geom.tsb = 1.25; S.geom.tst = 1.25;', R => { const c = R.checks.stemFlex; return { As: c.As, d: c.d, c: c.c, fs: c.fs, phi: c.phiF, Mn: c.phiMn, prof: stemProfAt(R, 0).phiMn }; }, 'tab-struct', 'o-str-Stem');
{ const { As, d } = r.v, k = 0.85 * 4 * 0.85 * 12; let lo = 0.1, hi = d; for (let i = 0; i < 60; i++) { const x = (lo + hi) / 2; if (k * x < As * 87 * (d - x) / x) lo = x; else hi = x; } const c = lo; const fs = 87 * (d - c) / c, was = 0.75 * As * 60 * (d - As * 60 / 40.8 / 2) / 12, now = 0.75 * As * fs * (d - 0.425 * c) / 12;
  check(near(k * r.v.c, As * r.v.fs, 1e-6) && near(r.v.fs, fs, 0.01) && near(r.v.Mn, now, 0.02) && near(r.v.prof, r.v.Mn, 1e-9) && /strain compatibility/.test(r.txt) && r.ke === 0, `#11 at 3 in 15 in: f_s ${r.v.fs.toFixed(2)} ksi, phi M_n ${was.toFixed(2)} -> ${r.v.Mn.toFixed(2)} kip-ft/ft`); }
r = await run('', R => [R.checks.stemFlex, R.checks.toeFlex, R.checks.heelFlex, R.checks.bwFlex].map(c => [c.fs, c.a - c.As * 60 / 40.8])); check(r.v.every(([f, a]) => f === undefined && Math.abs(a) < 1e-12), 'bars that yield: unchanged');

console.log('7 with and without the surcharge over the heel');
const brF = R => { const B = R.geo.B, Lf = +S.geom.Lftg || S.geom.Lab, out = { w: 0, wo: 0 }; for (const ls of ['Strength I', 'Strength III', 'Strength V', 'Constr — Str I']) for (const pl of R.permutations(ls)) for (const ex of [false, true]) { const c = R.comboEffects(ls, pl.perm, pl.liveOn, ex), e = Math.abs(B / 2 - (c.Mv - c.Mh) / c.V), q = c.V / ((B - 2 * e) * (Lf - 2 * Math.abs(c.Mt) / c.V)) / 8.1; out[ex ? 'wo' : 'w'] = Math.max(out[ex ? 'wo' : 'w'], q); }
  const b = R.checks.bearing; return { ...out, dc: b.dc, V: b.V, e: b.e, q: b.q, no: !!b.c.noLSv, lbl: b.lbl }; };
for (const [n, js] of [['default', ''], ['3 ft heel, 2 ft toe', 'S.geom.Lheel = 3; S.geom.Ltoe = 2;'], ['beta 20', 'S.geom.beta = 20;']]) { r = await run(js, brF, 'tab-stab', 'o-brg'); check(near(r.v.dc, Math.max(r.v.w, r.v.wo), 1e-9) && r.v.no && /left out/.test(r.v.lbl) && /with and without/.test(r.txt), `${n}: bearing ${r.v.w.toFixed(4)} -> ${r.v.dc.toFixed(4)} (V ${r.v.V.toFixed(1)} kip, e ${r.v.e.toFixed(3)} ft, q ${r.v.q.toFixed(3)} ksf)`); }
r = await run('S.fnd.branch = "pile";', R => { const p = R.pile, act = S.piles.coords.filter(c => c.active !== false); let w = 0, wo = 0; for (const ls of ['Strength I', 'Strength III', 'Strength V', 'Constr — Str I']) for (const pl of R.permutations(ls)) for (const ex of [false, true]) { const c = R.comboEffects(ls, pl.perm, pl.liveOn, ex), My = c.Mv - c.Mh - c.V * (R.geo.B / 2 + p.xgc), Mx = c.Mt - c.V * p.ygc, P = Math.max(...act.map(a => c.V / p.n + My * (a.x - p.xgc) / p.Sxx + Mx * (a.y - p.ygc) / p.Syy)); if (ex) wo = Math.max(wo, P); else w = Math.max(w, P); }
  return { w, wo, P: R.checks.pileComp.P, Vu: R.checks.punching.Vu }; });
check(near(r.v.P, Math.max(r.v.w, r.v.wo), 1e-6) && near(r.v.Vu, r.v.P, 1e-6) && r.v.wo > r.v.w, `largest pile reaction and punching ${r.v.w.toFixed(2)} -> ${r.v.P.toFixed(2)} kip`);
r = await run('S.soil.heq5 = 0; S.soil.heq10 = 0; S.soil.heq20 = 0;', R => ['Strength I', 'Service I'].map(ls => [R.combosLS(ls).length, [...R.permutations(ls)].length])); check(r.v.every(([a, b]) => a === b), 'no surcharge: each permutation once');

console.log('saved projects');
const nt = await o.p.evaluate(() => { const go = (rev, js) => { S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.meta.defRev = rev; DEFAULTS_NOTICE = null; migrate(); const n = (DEFAULTS_NOTICE || []).slice(); DEFAULTS_NOTICE = null; recalcAll(); return { n, rev: S.meta.defRev, id: LAST_R.fingerprint }; };
  const js = 'S.geom.beta = 20; S.soil.Kmode = "atrest"; S.fnd.branch = "pile"; S.seismic.on = true; S.seismic.kv = 0.05; S.reinf.stem.size = "11"; S.reinf.stem.sp = 3; S.geom.tsb = 1.25; S.geom.tst = 1.25;'; return { all: go(12, js), base: go(12, ''), integ: go(12, 'S.iab.type = "integral"; S.wing.on = false;'), again: go(16, js), newId: go(13, '').id }; });
// revision 14 (ABROW / ABHBS, 2026-12-23) adds one line to each: a pile project the pile rows, a spread footing the heel bottom steel;
// revision 15 (ABHV / ABRPC) the heel shear along the heel to each, and every combination to the pile project;
// revision 16 (ABHM, 2026-12-24) the heel top bars to the pile project
check(nt.all.n.length === 10 && nt.all.rev === 16 && nt.base.n.length === 4 && nt.integ.n.length === 0 && nt.again.n.length === 0, `one-time notice: ${nt.all.n.length} lines where every item applies, ${nt.base.n.length} for the default project, none for an integral abutment or a second time`);
check(nt.all.id === nt.again.id && nt.base.id === nt.newId, 'Input ID independent of the notice revision');
check(!o.errs.length, `console errors: ${o.errs.length}`);
await o.b.close();
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
