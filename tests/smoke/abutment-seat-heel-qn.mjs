// Three engineer decisions of 2026-12-23 (AASHTO LRFD 10th Ed.):
// ABM56 (5.6.5): factor m of the bridge seat for a bearing stress that is not uniform, 0.75 sqrt(A2/A1) <= 1.50 (Eq. 5.6.5-4), a choice in panel I-10;
// ABHBS (10.6.5, 5.6.3): bottom tension in the heel of a spread footing, checked with the toe bars, which then run the full width (Tab 5 section 5.4a);
// ABQN0 (10.6.3.1.2a): a combination with q_n = 0 from the soil parameters fails the bearing row (was a warning).
// usage: node tests/smoke/abutment-seat-heel-qn.mjs [abutment_calculator.html]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv[2] || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t = 5e-4) => typeof a === 'number' && Math.abs(a - b) <= t;
const o = await openPage(FILE, { vw: 1500, vh: 1000 }); const errs = []; o.p.on('pageerror', e => errs.push(e.message));
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const run = js => o.p.evaluate(js => { S = defaultState(); seedExampleReactions(); migrate(); eval(js); recalcAll(); const R = window.LAST_R, c = R.checks, H = R.heelBot, b = c.bearing, d = id => { const x = R.dash.find(q => q.id === id); return x && { dc: x.dc, pass: x.pass, txt: x.txt, gov: x.gov }; };
  // independent: every strength / extreme combination, M(s) of the pressure (planar, V and e) less the soil, footing, surcharge and wedge, by integration
  let ind = null; if (S.fnd.branch === 'spread') { const g = S.geom, B = R.geo.B, xb = R.geo.xStemBack, L = +g.Lheel, Lf = +g.Lftg || +g.Lab; ind = { M: 0, V: 0 };
    for (const ls of Object.keys(R.LIMITS)) { if (/Service/.test(ls)) continue; let cs; try { cs = R.combosLS(ls); } catch (e) { continue; } for (const k of cs) { if (!(k.V > 0)) continue; const e = B / 2 - (k.Mv - k.Mh) / k.V; if (Math.abs(e) >= B / 2 - 0.01) continue;
      const q = x => { if (Math.abs(e) <= B / 6) return k.V / (B * Lf) * (1 + 12 * e * (B / 2 - x) / (B * B)); const a = 3 * (B / 2 - Math.abs(e)), p = 2 * k.V / (a * Lf), u = e > 0 ? x : B - x; return u < a ? p * (1 - u / a) : 0; };
      const h = R.heelLoads(k), w = x => h.wDn + (R.LIMITS[ls].noSuper ? 0 : h.gEV * S.soil.gamma * R.EV.hWedge * (x - xb) / L), N = 400, dx = L / N; let V = h.vEH ? h.gEH * h.vEH : 0;
      for (let j = N - 1; j >= 0; j--) { const x = xb + (j + 0.5) * dx; V += (w(x) - q(x)) * dx; ind.V = Math.max(ind.V, Math.abs(V)); }   // ABHV: the largest over the heel, from its end to the stem
     
      for (let i = 0; i < 20; i++) { const s = L * i / 20; let M = h.vEH ? -h.gEH * h.vEH * (L - s) : 0; const n = 200, d2 = (L - s) / n; for (let j = 0; j < n; j++) { const u = (j + 0.5) * d2; M += (q(xb + s + u) - w(xb + s + u)) * u * d2; } if (M > ind.M) ind = { ...ind, M, s, ls }; } } } }
  return { seat: { ...c.bearingSeat, puT: 0 }, fc: +S.mat.fc, hb: H && { src: H.src, Mu: H.Mu, s: H.s, ls: H.ls, Ms: H.Ms || 0, bar: H.sec.bar, d: H.sec.d, dc: H.sec.dcFlex, phi: H.sec.phiMn }, full: !!R.c1Full, hV: R.heelDem.Vu, toeBar: S.reinf.toe.size, ind, b: b && { dc: b.dc, q0: b.qn0 && { q: b.qn0.q, ls: b.qn0.ls, qn: b.qn0.qn }, out: !!b.out }, d: { bearing: d('bearing'), heelBot: d('heelBot'), seat: d('bearingSeat') }, id: R.fingerprint, warn: WARNINGS.map(w => String(w.msg)), toe: R.toeDem.Mu }; }, js);
const show = async (tab, cid) => { await o.p.evaluate(t => document.querySelector(`[data-tab="${t}"]`).click(), tab); await o.p.waitForTimeout(700); return o.p.evaluate(c => { const e = document.querySelector(`[data-cid="${c}"]`); return { t: e ? e.textContent : '', bad: document.querySelectorAll('.katex-error').length }; }, cid); };

// ABM56. Hand check, default project: pad 18 x 24, A_1 = 432 in^2, c = 12.00 in, A_2 = 2016 in^2 -> sqrt(A_2/A_1) = 2.16; uniform m = 2.0; not uniform 0.75(2.16) = 1.62 -> 1.50
const u = await run(''), n = await run('S.bearing.mMode="non";');
check(u.seat.m === 2 && near(u.seat.mRaw, Math.sqrt((18 + 2 * u.seat.c) * (24 + 2 * u.seat.c) / 432), 1e-9), `uniform (default), c = ${u.seat.c.toFixed(2)} in, A2 = ${u.seat.A2.toFixed(0)}: sqrt(A2/A1) = ${u.seat.mRaw.toFixed(3)}, m = 2.0, D/C ${u.seat.dc.toFixed(3)}`);
check(n.seat.m === 1.5 && near(n.seat.dc, n.seat.Pu / 432 / (0.7 * 0.85 * n.fc * 1.5), 1e-9) && near(n.seat.dc / u.seat.dc, 2 / 1.5, 1e-9) && near(n.d.seat.dc, n.seat.dc, 1e-12), `not uniform: 0.75(${n.seat.mRaw.toFixed(3)}) = ${(0.75 * n.seat.mRaw).toFixed(3)} -> 1.50, D/C ${u.seat.dc.toFixed(3)} -> ${n.seat.dc.toFixed(3)}`);
const w = await run('S.bearing.mMode="non"; S.bearing.padL=30; S.bearing.padW=40;');
check(w.seat.c > 0 && w.seat.m < 1.5 && near(w.seat.m, 0.75 * Math.sqrt((30 + 2 * w.seat.c) * (40 + 2 * w.seat.c) / 1200), 1e-9), `large pad 30 x 40, c = ${w.seat.c.toFixed(1)} in: m = 0.75 x ${w.seat.mRaw.toFixed(3)} = ${w.seat.m.toFixed(3)}`);
const z = await run('S.bearing.mMode="non"; S.bearing.padL=60;');
check(!(z.seat.c > 0) && z.seat.m === 1, 'pad not inside the seat: m = 1');
const old = await run('delete S.bearing.mMode; migrate();');
check(old.seat.m === 2 && old.id === u.id && n.id !== u.id, 'a saved project without the field: uniform, same results and Input ID; the choice changes the Input ID');
await run('S.bearing.mMode="non";'); let t = await show('tab-struct', 'o-str-bearing');
check(/5\.6\.5-4/.test(t.t) && /not uniform/.test(t.t) && t.bad === 0, 'Tab 5 section 5.6 shows Eq. 5.6.5-4');

// ABHBS. Hand check, default project, Strength I (1.00 EV, 1.25 DC, BR and TU toward the backfill): q = 4.995 ksf at the toe, 2.789 ksf at the heel over 13 ft,
// q(8) = 3.638; M_up = 2.789(5)(2.5) + 0.5(0.848)(5)(1.667) = 38.40; w_dn = 2.842 ksf, M_dn = 2.842(5^2)/2 = 35.53; M_u = 2.87 kip-ft/ft
check(u.hb && u.hb.src === 'bearing' && near(u.hb.Mu, 2.87, 5e-3) && u.hb.s === 0 && u.hb.ls === 'Strength I' && u.hb.bar === u.toeBar && u.full, `default: bottom tension ${u.hb && u.hb.Mu.toFixed(2)} kip-ft/ft at the stem back face, toe bars full width`);
for (const [nm, js] of [['default', ''], ['toe 8, heel 5', 'S.geom.Ltoe=8;S.geom.Lheel=5;'], ['low wall', 'S.geom.hstem=6;S.geom.soilH=11;S.geom.Ltoe=3;S.geom.Lheel=6;'], ['sloping backfill', 'S.geom.beta=15;S.geom.Ltoe=6;S.geom.Lheel=5;'], ['semi-integral', 'S.iab.type="semi";S.geom.Ltoe=3;S.geom.Lheel=9;'], ['seismic', 'S.seismic.on=true;S.geom.Ltoe=6;S.geom.Lheel=6;']]) { const r = await run(js);
  check(r.hb ? near(r.hb.Mu, r.ind.M, 0.02 + 0.004 * r.ind.M) && near(r.hV, r.ind.V, 0.01 + 0.002 * r.ind.V) && near(r.d.heelBot.dc, r.hb.Mu / r.hb.phi, 1e-9) : r.ind.M < 0.02, `${nm}: M_bot ${r.hb ? r.hb.Mu.toFixed(3) : 0} at s = ${r.hb ? r.hb.s.toFixed(2) : '-'} ft (independent ${r.ind.M.toFixed(3)}), V_u ${r.hV.toFixed(3)} (${r.ind.V.toFixed(3)}) kip/ft`); }
const no = await run('S.geom.Ltoe=2;S.geom.Lheel=9;');
check(!no.hb && !no.full && !no.d.heelBot && no.ind.M < 5e-3, 'toe 2, heel 9: the downward loads govern, no bottom section, toe bars stop past the stem');
const lt = await run('S.geom.Ltoe=8;S.geom.Lheel=5;'); check(lt.hb.Ms > 0 && lt.hb.Ms < lt.hb.Mu, `service moment for crack control ${lt.hb.Ms.toFixed(2)} kip-ft/ft`);
t = await show('tab-struct', 'o-str-Heel bottom'); check(/spread footing/.test(t.t) && /contact pressure/.test(t.t) && t.bad === 0, 'Tab 5 section 5.4a worked from the contact pressure');
t = await show('tab-struct', 'o-rebar'); check(/full width/.test(t.t), 'bar schedule: C1 full width');
const pl = await run('S.fnd.branch="pile";'); check(pl.full && (!pl.hb || pl.hb.src === 'pile'), 'footing on piles: as before');

// ABQN0
const soil = 'S.fnd.qnMode="soil";S.fnd.qnC=0;S.fnd.qnPhi=0;S.fnd.Df=0;', q = await run(soil), ok = await run('S.fnd.qnMode="soil";S.fnd.qnC=0;S.fnd.qnPhi=34;S.fnd.Df=4;');
check(q.b.q0 && q.b.q0.qn === 0 && q.d.bearing.pass === false && /q_n = 0/.test(q.d.bearing.txt) && q.warn.some(m => /bearing check fails/.test(m)), `c = 0, phi = 0, D_f = 0: q_n = 0 under q_f = ${q.b.q0 && q.b.q0.q.toFixed(2)} ksf, the bearing row FAILS`);
check(near(q.toe, u.toe, 1e-9), 'the footing is still designed for its contact pressure');
check(!ok.b.q0 && ok.b.dc > 0 && ok.d.bearing.dc === ok.b.dc, `phi 34, D_f 4: q_n > 0 in every combination, D/C ${ok.b.dc.toFixed(3)}`);
// sand, D_f 4 ft, H > V in the combinations with a large braking force: i_q = i_gamma = 0
const h = await run('S.fnd.qnMode="soil";S.fnd.qnC=0;S.fnd.qnPhi=34;S.fnd.Df=4;S.rx.BR.forEach(r=>r.Vx=400);');
check(h.b.q0 || h.b.out, `very large horizontal load: ${h.b.out ? 'resultant off the base' : 'q_n = 0'}, the row ${h.d.bearing.pass ? 'passes' : 'FAILS'}`); check(h.d.bearing.pass === false, 'and the bearing row fails');
await run(soil); t = await show('tab-stab', 'o-brg'); check(/No bearing resistance/.test(t.t) && t.bad === 0, 'Tab 3 section 3.3 shows the combination and its q_n');
// notice for a saved project
const nt = await o.p.evaluate(() => { const go = (rev, js) => { S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.meta.defRev = rev; DEFAULTS_NOTICE = null; migrate(); return (DEFAULTS_NOTICE || []).join(' | '); }; return { a: go(13, 'S.fnd.qnMode="soil";'), b: go(13, ''), n: go(0, '') }; });
check(/Heel of a spread footing/.test(nt.a) && /comes out as zero/.test(nt.a) && !/comes out as zero/.test(nt.b) && !/Heel of a spread/.test(nt.n), 'saved project: one-time notice where results can change; a new project: none');
check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all checks pass'); process.exit(fails ? 1 : 0);
