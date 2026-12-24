// ABHM (2026-12-24, engineer decision): the moment for the heel top bars is the largest top tension M_dn(s) - M_up(s) of the loads beyond any section s
// between the stem back face and the heel end, in every strength and extreme combination, and the same at Service I for crack control (AASHTO LRFD
// 10th Ed. 5.6.3.2, 5.6.7, 5.12.8.4); before, only the stem back face was taken. The expected values are integrated here, station by station.
// Hand check, three rows of 8 piles at 7 ft, toe 3 ft, heel 10 ft (B = 17.5 ft, L_ftg = 44 ft), Strength I (0.90 DC, 0.65 DW, 1.00 EV, 1.50 EH, LS over the heel left
// out): w_dn = 1.00(2.280) + 0.90(0.450) = 2.685 ksf. V = 2889.30 kip, M about the pile centroid = 23409.17 - 6209.11 - 2889.30(8.75) = -8081.3 kip-ft; rows at the
// centroid: 8(2889.30/24) = 963.10 kip, 7 ft behind it: 963.10 - 8(8081.3)(7)/784 = 385.86 kip; per foot 21.889 and 8.770 kip/ft, 1.25 ft and 8.25 ft behind the stem.
// Stem back face: 2.685(10^2)/2 - 21.889(1.25) - 8.770(8.25) = 134.25 - 99.71 = 34.54. At the first row: 2.685(8.75^2)/2 - 8.770(7) = 102.79 - 61.39 = 41.40 kip-ft/ft.
// usage: node tests/smoke/abutment-heel-moment.mjs [abutment_calculator.html]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv[2] || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t = 5e-4) => typeof a === 'number' && Math.abs(a - b) <= t;
const o = await openPage(FILE, { vw: 1500, vh: 1000 }); const errs = []; o.p.on('pageerror', e => errs.push(e.message));
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const run = js => o.p.evaluate(js => { S = defaultState(); seedExampleReactions(); migrate(); eval(js); recalcAll();
  const R = window.LAST_R, g = S.geom, B = R.geo.B, xb = R.geo.xStemBack, L = +g.Lheel, Lf = +g.Lftg || +g.Lab, pile = S.fnd.branch === 'pile', act = pile ? activePiles() : [], n = act.length;
  const xg = pile ? act.reduce((a, p) => a + p.x, 0) / n : 0, yg = pile ? act.reduce((a, p) => a + p.y, 0) / n : 0, Sx = act.reduce((a, p) => a + (p.x - xg) ** 2, 0), Sy = act.reduce((a, p) => a + (p.y - yg) ** 2, 0);
  const best = svc => { const ind = { M: 0, face: 0, s: 0, ls: '' };
    for (const ls of Object.keys(R.LIMITS)) { if (svc ? ls !== 'Service I' : /Service/.test(ls)) continue; let cs; try { cs = R.combosLS(ls); } catch (e) { continue; }
      for (const k of cs) { if (!(k.V > 0)) continue; const e = B / 2 - (k.Mv - k.Mh) / k.V, h = R.heelLoads(k), wg = R.LIMITS[ls].noSuper ? 0 : h.gEV * S.soil.gamma * R.EV.hWedge / L, end = h.vEH ? h.gEH * h.vEH : 0;
        if (!pile && Math.abs(e) >= B / 2 - 0.01) continue;
        const q = x => { if (pile) return 0; if (Math.abs(e) <= B / 6) return k.V / (B * Lf) * (1 + 12 * e * (B / 2 - x) / (B * B)); const a = 3 * (B / 2 - Math.abs(e)), p = 2 * k.V / (a * Lf), u = e > 0 ? x : B - x; return u < a ? p * (1 - u / a) : 0; };
        const My = k.Mv - k.Mh - k.V * (B / 2 + xg), Mx = k.Mt - k.V * yg, P = act.map(p => ({ s: B / 2 + p.x - xb, w: (k.V / n + My * (p.x - xg) / Sx + Mx * (p.y - yg) / Sy) / Lf })).filter(p => p.s > 0);
        const N = 800, dx = L / N, D = []; let V = end, M = 0; D[N] = 0; for (let i = N - 1; i >= 0; i--) { const x = (i + 0.5) * dx, w = (h.wDn + wg * x - q(xb + x)) * dx; M += V * dx + w * dx / 2; V += w; D[i] = M; }   // D[i]: moment of the load less pressure beyond s = i dx
        const at = s => { const i = Math.min(N - 1, Math.floor(s / dx)), t = s / dx - i; return D[i] + (D[i + 1] - D[i]) * t - P.reduce((a, p) => a + (p.s > s ? p.w * (p.s - s) : 0), 0); };
        ind.face = Math.max(ind.face, at(0)); for (const s of [...D.map((v, i) => i * dx), ...P.map(p => p.s)]) { const v = at(s); if (v > ind.M + 1e-6) { ind.M = v; ind.s = s; ind.ls = ls; } } } } return ind; };
  const c = R.checks.heelFlex, H = R.heelDem, d = id => (R.dash.find(x => x.id === id) || {}).dc, F = R.footSvc;
  const pk = l => Math.max(0, -Math.min(...R.buildVM('ls:' + l).heel.M));
  return { dg: [pk(H.ls), pk('Service I')], M: H.Mu, t: { s: 0, ...H.top, hl: 0 }, w: H.wDn, ls: H.ls, Ms: F.heel, sS: F.heelD ? F.heelD.s : 0, ind: best(false), is: best(true), phi: c.phiMn, dc: d('heelFlex'), ld: c.ld, As: c.As, AsR: c.AsReq }; }, js);
const PL = (t, h, r, sp) => `S.fnd.branch="pile";S.geom.Ltoe=${t};S.geom.Lheel=${h};S.piles.nRows=${r};S.piles.rowSp=Array(${r - 1}).fill(${sp});S.piles.coords=gridPileCoords();`;
const same = (nm, r, away) => check(near(r.M, r.ind.M, 0.01 + 5e-4 * r.ind.M) && near(r.Ms, r.is.M, 0.01 + 1e-3 * r.is.M) && near(r.dc, r.M / r.phi, 1e-9) && near(r.dg[0], r.M, 0.005) && near(r.dg[1], r.Ms, 0.005) && (r.t.s > 0) === away && (!away || near(r.t.s, r.ind.s, 0.02)),
  `${nm}: M_u ${r.M.toFixed(3)} kip-ft/ft at s = ${r.t.s.toFixed(2)} ft (independent ${r.ind.M.toFixed(3)} at ${r.ind.s.toFixed(2)}; stem back face ${r.ind.face.toFixed(3)}), M_s ${r.Ms.toFixed(3)} (${r.is.M.toFixed(3)}; face ${r.is.face.toFixed(3)}), D/C ${r.dc.toFixed(3)}, diagram ${r.dg[0].toFixed(3)} / ${r.dg[1].toFixed(3)}`);

let r = await run(''); same('default project, spread footing', r, false); check(near(r.M, 25.774, 1e-3), 'default project: M_u unchanged, 25.774 kip-ft/ft');
for (const [t, h, x] of [[2, 9, ''], [2, 9, 'S.geom.beta=20;'], [8, 5, ''], [6, 6, ''], [3, 8, 'S.seismic.on=true;S.seismic.As=0.3;']]) same(`spread, toe ${t}, heel ${h}${x ? ', ' + x : ''}`, await run(`S.geom.Ltoe=${t};S.geom.Lheel=${h};${x}`), false);
same('default pile grid', await run('S.fnd.branch="pile";'), false);
r = await run(PL(3, 10, 3, 7)); same('3 pile rows at 7 ft, heel 10 ft', r, true);
{ const V = 2889.296, M = 23409.174 - 6209.113 - V * 8.75, P1 = 8 * V / 24, P2 = P1 + 8 * M * 7 / 784, w = 2.28 + 0.9 * 0.45, face = w * 50 - P1 / 44 * 1.25 - P2 / 44 * 8.25, m = w * 8.75 ** 2 / 2 - P2 / 44 * 7;
  check(near(face, 34.54, 0.01) && near(m, 41.398, 0.01) && near(r.w, w, 1e-6) && near(r.t.s, 1.25, 1e-9) && near(r.t.dn, 102.785, 0.01) && near(r.M, m, 0.01) && near(r.t.face, face, 0.01), `hand check: ${face.toFixed(2)} at the stem back face -> ${m.toFixed(2)} kip-ft/ft at the first row, 1.25 ft behind it (tool ${r.M.toFixed(2)})`); }
check(r.t.full && r.t.devOK && near(r.t.lAv, 8.75 * 12 - 3, 1e-9), `top bars from that section to the heel end: ${(+r.t.lAv).toFixed(1)} in >= l_d ${(+r.t.ldR).toFixed(1)} in`);
r = await run(PL(4, 6, 2, 11)); same('2 pile rows at 11 ft, heel 6 ft (0 at the face)', r, true);
check(!r.t.full && near(r.t.lAv, 1.75 * 12 - 3, 1e-9) && near(r.t.ler, r.AsR / r.As, 1e-12) && near(r.t.ldR, 12, 1e-9) && r.t.devOK, `there ${(+r.t.lAv).toFixed(1)} in is available: the full l_d ${(+r.t.ld).toFixed(1)} in does not fit, ${(+r.t.ldR).toFixed(1)} in for A_s,req/A_s = ${(+r.t.ler).toFixed(3)} does`);
for (const [t, h, n, sp, a, x] of [[3, 8, 3, 5.5, true, ''], [3, 10, 4, 5, false, ''], [6, 3, 3, 5, false, ''], [3, 5, 2, 8, false, ''], [3, 10, 3, 7, true, 'S.geom.beta=15;'], [3, 10, 3, 7, false, 'S.seismic.on=true;S.seismic.As=0.3;']]) same(`${n} pile rows at ${sp} ft, heel ${h} ft${x ? ', ' + x : ''}`, await run(PL(t, h, n, sp) + x), a);

const show = async (tab, cid) => { await o.p.evaluate(t => document.querySelector(`[data-tab="${t}"]`).click(), tab); await o.p.waitForTimeout(900); return o.p.evaluate(c => ({ t: (c ? document.querySelector(`[data-cid="${c}"]`) : document.getElementById('tab-rpt')).textContent.replace(/\s+/g, ' '), bad: document.querySelectorAll('.katex-error').length }), cid); };
await run(PL(3, 10, 3, 7) + 'S.geom.beta=15;'); let t = await show('tab-struct', 'o-str-Heel');
check(/Moment, largest at/.test(t.t) && /at a pile row/.test(t.t) && /each at its own section/.test(t.t) && /Development of the top bars toward the heel end/.test(t.t) && t.bad === 0, 'Tab 5 section 5.4: the moment worked at the pile row, the rule stated, the bars developed from there');
t = await show('tab-rpt'); check(/M_u is the largest top-tension moment/.test(t.t) && /at a pile row/.test(t.t) && /This section is the top tension in the heel/.test(t.t), 'Report: the section of M_u, the rule and the value at the stem back face');
await run(''); t = await show('tab-struct', 'o-str-Heel'); check(/largest at the back face of the stem/.test(t.t) && !/Development of the top bars/.test(t.t) && t.bad === 0, 'default project: worked at the stem back face as before');
const nt = await o.p.evaluate(() => { const f = js => { S = defaultState(); eval(js); DEFAULTS_NOTICE = null; migrate(); return (DEFAULTS_NOTICE || []).join(' '); }; return { p: f('S.fnd.branch="pile";S.meta={defRev:15};'), s: f('S.meta={defRev:15};'), n: f('S.fnd.branch="pile";') }; });
check(/Heel top bars/.test(nt.p) && !/Heel top bars/.test(nt.s) && !/Heel top bars/.test(nt.n), 'saved project on piles: one-time notice; not on a spread footing or a new project');
check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all checks pass'); process.exit(fails ? 1 : 0);
