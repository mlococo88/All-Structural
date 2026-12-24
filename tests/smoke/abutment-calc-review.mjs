// ABR10 (2026-12-23): corrections of the calculation review against AASHTO LRFD 10th Ed. Each expected value is worked by hand in the fix log.
//   1 design lanes, roadway 20 to 24 ft (3.6.1.1.1)          5 shear friction f_y <= 60 ksi (5.7.4.2)
//   2 heel: vertical component of the earth pressure          6 punching in every strength / extreme event case (5.12.8.6)
//   3 seismic increment, Rankine sloping backfill (11.6.5.3)  7 service steel stress above 0.6 f_y (5.6.7)
//   4 smallest pile reaction without LS over the heel (C11.5.6)  8 k_h with at-rest design (11.6.5.4)
// usage: node tests/smoke/abutment-calc-review.mjs [abutment_calculator.html]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv[2] || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t = 0.006) => typeof a === 'number' && Math.abs(a - b) <= t;
const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const run = (js, tab = 'tab-struct', cid = '') => o.p.evaluate(([js, tab, cid]) => {
  S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.ui.tab = tab; buildInputs(); recalcAll(); activateTab(tab);
  const R = window.LAST_R, C = R.checks, el = cid ? document.querySelector(`#${tab} .panel[data-cid="${cid}"]`) : null;
  const end = v => v && v.heel ? { M: v.heel.M.at(-1), V: v.heel.V.at(-1), pk: Math.max(0, -Math.min(...v.heel.M)) } : null, vm = {};
  for (const ls of ['Strength I', 'Strength III', 'Strength V', 'Constr — Str I', 'Service I']) { try { vm[ls] = end(R.buildVM('ls:' + ls)); } catch (e) { /* not a limit state of this case */ } }
  return { br: R.longit && R.longit.br, ap: R.ap && { NL: R.ap.NL, wLL: R.ap.wLL }, hd: R.heelDem && { Mdn: R.heelDem.MheelDn, Mup: R.heelDem.MheelUp, vEH: R.heelDem.vEH, gEH: R.heelDem.gEH, Mu: R.heelDem.Mu, Vu: R.heelDem.Vu },
    heel: { Mu: C.heelFlex.Mu, phiMn: C.heelFlex.phiMn, Vu: C.heelFlex.Vu }, svc: R.footSvc && R.footSvc.heel, vm, vmEH: end(R.buildVM('load:EH')), EHv: R.EH.EHv, PaSum: R.EH.PaSum,
    q: R.seis && !R.seis.single ? { dPAE: R.seis.dPAE, dPAEh: R.seis.dPAEh, PAE: R.seis.PAE, zEQ: R.seis.zEQ, cA: R.seis.cA } : null,
    pmin: R.pile && R.pile.perLS ? Object.fromEntries(Object.entries(R.pile.perLS).map(([k, v]) => [k, v.worstMin.Pmin])) : null, pmax: R.pile && R.pile.perLS ? C.pileComp.P : null,
    pn: C.punching && { Vu: C.punching.Vu, dc: C.punching.dc, Vn: C.punching.Vn, ls: C.punching.ls }, pc: C.pileComp && C.pileComp.ls, sf: C.shearFric, stem: { fss: C.stemFlex.fss, fssR: C.stemFlex.fssR, sMax: C.stemFlex.sMax, Ms: C.stemFlex.Ms, As: C.stemFlex.As, j: C.stemFlex.j, d: C.stemFlex.d },
    warn: WARNINGS.map(w => w.msg), dash: R.dash.filter(d => /Crack/.test(d.id)).map(d => d.gov), id: R.fingerprint, Lab: S.geom.Lab,
    tex: el ? [...el.querySelectorAll('[data-tex]')].map(e => e.getAttribute('data-tex')).join(' | ') : '', txt: el ? el.textContent : '', ke: el ? el.querySelectorAll('.katex-error').length : -1 };
}, [js, tab, cid]);
const rev = (r, re) => r.warn.filter(m => re.test(m)).length;
const def = await run('');

console.log('1 design lanes');
for (const [w, n, tot] of [[19.9, 1, 21.6], [20, 2, 36], [22, 2, 36], [23.99, 2, 36], [24, 2, 36], [36, 3, 45.9]]) {   // 18 kip a lane x n x m (1.20, 1.00, 0.85)
  const r = await run(`S.longit.computeBR = true; S.longit.roadwayW = ${w};`, 'tab-loads', 'o-longit-br');
  check(r.br.nLanes === n && near(r.br.total, tot) && r.ke === 0 && (n !== 2 || w >= 24 || /two design lanes/.test(r.tex)), `w = ${w} ft: ${r.br.nLanes} lane(s), BR = ${r.br.total.toFixed(1)} kip`);
}
let r = await run('S.apSlab.on = true; S.longit.roadwayW = 22;', 'tab-loads');
check(r.ap && r.ap.NL === 2, 'approach slab: two design lanes at 22 ft');

console.log('2 heel, vertical earth pressure');
r = await run('S.geom.beta = 20;', 'tab-struct', 'o-str-Heel');
check(near(r.hd.vEH, 12.728 * Math.sin(20 * Math.PI / 180), 0.001) && near(r.hd.vEH * r.Lab, r.EHv, 1e-6) && r.hd.gEH === 1.5, `beta 20: v_EH = ${r.hd.vEH.toFixed(3)} kip/ft = EH_v/L_ab, gamma_EH ${r.hd.gEH}`);
// ABHV (2026-12-23): V_u = the largest along the heel, 13.513 kip/ft at s = 0.40 ft (6.932 + 1.5(4.353) = 13.462 at the stem back face)
check(near(r.heel.Mu, 24.19 + 1.5 * 4.353 * 5) && near(r.heel.Vu, 13.513, 0.002) && r.heel.Vu > 6.932 + 1.5 * 4.353 && near(r.svc, 30.09), `beta 20: M_u = 24.19 + 32.65 = ${r.heel.Mu.toFixed(2)} kip-ft/ft, V_u ${r.heel.Vu.toFixed(2)} kip/ft, M_s ${r.svc.toFixed(2)}`);
check(/v_\{EH\} = \\dfrac\{EH_v\}\{L_\{ab\}\}/.test(r.tex) && /32\.65/.test(r.tex) && r.ke === 0, 'Tab 5 5.4 works the term');
// ABHM (2026-12-24): M_u and M_s are the largest top tension along the heel; the diagram has 61 stations and the ends of the pressure pieces
const peak = (design, pk) => design >= pk - 1e-6 && design - pk < 0.005;
const same = q => { const M = Math.max(...Object.entries(q.vm).filter(([k, v]) => v && k !== 'Service I').map(([, v]) => v.pk)), V = Math.max(...Object.entries(q.vm).filter(([k, v]) => v && k !== 'Service I').map(([, v]) => Math.abs(v.V)));
  return peak(q.heel.Mu, M) && peak(q.svc, q.vm['Service I'].pk) && V <= q.heel.Vu + 1e-6; };
check(same(r), 'the V-M diagram of the heel peaks at the design M_u and the Service I moment');
for (const [js, was, now, nm] of [['S.geom.beta = 26.57;', 26.64, 82.59, 'beta 26.57'], ['S.soil.method = "coulomb"; S.soil.delta = 17;', 9.47, 27.13, 'Coulomb, delta 17 (construction stage governs)'],
  ['S.soil.method = "coulomb"; S.soil.delta = 21; S.geom.Lheel = 7;', 5.09, 35.15, 'Coulomb, delta 21, heel 7 ft'], ['S.geom.beta = 20; S.fnd.branch = "pile";', 26.43, 59.08, 'beta 20 on piles'], ['S.geom.beta = 20; S.geom.hw = 6;', null, 58.41, 'beta 20, water table 6 ft']]) {
  r = await run(js); check(near(r.heel.Mu, now) && same(r), `${nm}: M_u ${was == null ? '' : was + ' -> '}${r.heel.Mu.toFixed(2)} kip-ft/ft; diagram the same`); }
check(!('vEH' in def.hd && def.hd.vEH) && near(def.heel.Mu, 25.774, 0.001), 'level backfill (Rankine): no term, M_u 25.77 as before');

console.log('3 seismic increment');
for (const [b, was, now] of [[10, 1.828, 1.981], [20, 2.692, 3.459], [25, 3.290, 4.734]]) {
  r = await run(`S.geom.beta = ${b}; S.seismic.on = true; S.seismic.khRAuto = false; S.seismic.khR = 0.5; S.seismic.As = 0.10;`, 'tab-stab', 'o-mo');
  check(near(r.q.dPAE, now, 0.001) && near(r.q.dPAEh, now * r.Lab, 0.05) && near(r.q.PAE - r.q.dPAE, r.PaSum * Math.cos(b * Math.PI / 180), 1e-6) && /P_A = P_a\\cos\\beta/.test(r.tex) && r.ke === 0, `beta ${b}: increment ${was} -> ${r.q.dPAE.toFixed(3)} kip/ft = P_AE - P_a cos(beta)`); }
r = await run('S.seismic.on = true; S.seismic.As = 0.10;'); check(!('cA' in r.q && r.q.cA), 'level backfill: unchanged');
r = await run('S.seismic.on = true; S.seismic.As = 0.10; S.geom.beta = 15; S.soil.method = "coulomb"; S.soil.delta = 17;'); check(!r.q.cA, 'Coulomb (P_AE inclined at the same delta): unchanged');

console.log('4 smallest pile reaction');
r = await run('S.fnd.branch = "pile";', 'tab-found', 'o-pilels');
check(near(r.pmin['Strength I'], 1.296) && near(r.pmin['Strength V'], 4.805) && near(r.pmin['Service I'], 44.007) && near(r.pmin['Strength III'], 24.618) && /left out where it helps/.test(r.txt), `Strength I 10.58 -> ${r.pmin['Strength I'].toFixed(2)}, Strength V 11.97 -> ${r.pmin['Strength V'].toFixed(2)}, Service I 49.31 -> ${r.pmin['Service I'].toFixed(2)} kip; Strength III (no live load) as before`);
check(near(r.pn.Vu, r.pmax, 1e-9) && r.pn.ls === r.pc, `largest reaction ${r.pmax.toFixed(2)} kip and punching case as before`);

// LS over the heel: 52.8 kip at 4.0 ft from the pile centroid; heel row x' = 4.25 ft, 24 piles, sum x'^2 = 289 ft2: 1.75 x 52.8 (1/24 + 4.0 x 4.25/289) = 9.285 kip
check(near(10.5815 - 1.75 * 52.8 * (1 / 24 + 4 * 4.25 / 289), r.pmin['Strength I'], 1e-3), 'by hand: 10.582 - 9.285 = 1.296 kip');
{ const L = 'S.fnd.branch = "pile"; S.surch.on = 1; S.surch.n = 1; S.surch.list = [{ type: "strip", x: 0, b: 5, q: 0.5, y: 0 }];', q = await run(L), t = await o.p.evaluate(() => { const R = LAST_R, act = S.piles.coords.filter(c => c.active !== false); let m = Infinity;
    for (const pl of R.permutations('Strength III', true)) { const c = R.comboEffects('Strength III', pl.perm, pl.liveOn, true), xg = S.geom.Ltoe + S.geom.tsb + S.geom.Lheel; if (!(c.V > 0)) continue; const My = c.Mv - c.Mh - c.V * (xg / 2 + R.pile.xgc);
      act.forEach(a => { m = Math.min(m, c.V / R.pile.n + My * (a.x - R.pile.xgc) / R.pile.Sxx + (c.Mt - c.V * R.pile.ygc) * (a.y - R.pile.ygc) / R.pile.Syy); }); } return m; });
  check(near(q.pmin['Strength III'], t, 1e-6), `strip load over the heel left out too, also without live load: Strength III ${q.pmin['Strength III'].toFixed(2)} kip`); }

console.log('5 shear friction');
r = await run('S.mat.fy = 75;', 'tab-struct', 'o-str-shearfric');
check(near(r.sf.Vni_raw, 275.469 - r.sf.prep.mu * r.sf.Avf * 15, 0.01) && near(r.sf.Vni_raw, 255.47, 0.01) && near(r.sf.AvfMin, 0.05 * 648 / 60, 1e-9) && r.sf.fyv === 60 && /60 ksi is used, not 75/.test(r.txt), `f_y 75: V_ni 275.47 -> ${r.sf.Vni_raw.toFixed(2)} kip/ft, A_vf,min 0.432 -> ${r.sf.AvfMin.toFixed(3)} in2/ft`);
r = await run('S.mat.fy = 75; S.joint.prep = "smooth";'); check(near(r.sf.Vni_raw, 108.57, 0.01), `smooth joint: V_ni 120.57 -> ${r.sf.Vni_raw.toFixed(2)} kip/ft`);
check(!('fyv' in def.sf), 'Grade 60: unchanged');

console.log('6 punching');
r = await run('S.fnd.branch = "pile"; S.seismic.on = true; S.seismic.As = 0.30;', 'tab-found', 'o-punch');
check(near(r.pn.Vu, 210.02, 0.01) && r.pn.ls === 'Extreme Event I' && near(r.pn.dc, 210.02 / (0.9 * r.pn.Vn), 1e-4) && r.ke === 0, `A_s 0.30: V_u 200.97 (Strength I) -> ${r.pn.Vu.toFixed(2)} kip (${r.pn.ls}), D/C ${r.pn.dc.toFixed(3)}`);

console.log('7 service stress');
r = await run('S.reinf.stem.size = "5"; S.reinf.stem.sp = 12;', 'tab-struct', 'o-str-Stem');
check(near(r.stem.fss, 36) && near(r.stem.fssR, r.stem.Ms * 12 / (r.stem.As * r.stem.j * r.stem.d), 1e-9) && r.stem.fssR > 36 && rev(r, /REVIEW — Crack control/) === 1 && r.dash.some(g => /0\.6f_y/.test(g)) && /> 0\.6f_y/.test(r.tex), `#5 at 12: calculated ${r.stem.fssR.toFixed(1)} ksi reported, 36.0 ksi kept in Eq. 5.6.7-1`);
check(!('fssR' in def.stem && def.stem.fssR) && rev(def, /REVIEW — Crack control/) === 0, 'below 0.6 f_y: no message');

console.log('8 k_h with at-rest design');
r = await run('S.soil.Kmode = "atrest"; S.seismic.on = true; S.seismic.As = 0.10;'); check(rev(r, /designed for at-rest earth pressure/) === 1, 'at-rest, spread footing on soil, k_h = 0.5 k_h0: REVIEW');
r = await run('S.soil.Kmode = "atrest"; S.seismic.on = true; S.seismic.As = 0.10; S.seismic.khRAuto = false; S.seismic.khR = 1.0;'); check(rev(r, /designed for at-rest earth pressure/) === 0, 'k_h = 1.0 k_h0: no message');
r = await run('S.seismic.on = true; S.seismic.As = 0.10;'); check(rev(r, /designed for at-rest earth pressure/) === 0, 'active design: no message');

console.log('saved projects');
const nt = await o.p.evaluate(() => { const go = (rev, js) => { S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.meta.defRev = rev; DEFAULTS_NOTICE = null; migrate(); const n = (DEFAULTS_NOTICE || []).slice(); DEFAULTS_NOTICE = null; recalcAll(); return { n, rev: S.meta.defRev, id: LAST_R.fingerprint }; };
  const js = 'S.geom.beta = 20; S.fnd.branch = "pile"; S.mat.fy = 75; S.longit.roadwayW = 22; S.longit.computeBR = true; S.seismic.on = true;'; return { all: go(11, js), none: go(11, ''), again: go(12, js) }; });
// revisions 13 (ABRW) and 14 (ABROW, ABHBS; 2026-12-23) add their own lines after these: a project at revision 12 gets only those
check(nt.all.n.length - nt.again.n.length === 5 && nt.all.rev >= 12, `one-time notice for a saved project: ${nt.all.n.length - nt.again.n.length} lines where its results change`);
check(nt.none.n.every(x => nt.again.n.includes(x) || /shrinkage and temperature steel|Bearing and footing: also run without|Heel of a spread footing|^Heel shear:/.test(x)), 'no notice where nothing changes, nor a second time');
check(nt.all.id === nt.again.id && nt.none.id === def.id, 'Input ID independent of the notice revision');
check(!o.errs.length, `console errors: ${o.errs.length}`);
await o.b.close();
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
