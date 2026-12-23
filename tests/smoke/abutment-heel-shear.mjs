// ABHV (2026-12-23, engineer decision): the heel shear V_u is the largest |V_dn(s) - V_up(s)| of the loads beyond any section s between the stem back
// face and the heel end (AASHTO LRFD 10th Ed. 5.7.3.2, 10.6.5); before, only the stem back face was taken. On piles a row is a line load at its
// center line and the sections just beside it are checked. The expected values are worked here by integration, station by station, over every
// strength and extreme combination.
// Hand check, toe 2 ft, heel 9 ft (B = 15.5 ft), Strength I (0.90 DC, 0.65 DW, 1.00 EV, 1.50 EH, surcharge over the heel left out): w_dn = 2.685 ksf; contact
// pressure 9.241 ksf at the toe to 0 at 13.543 ft. |V| is largest where q = w_dn: x = 13.543(1 - 2.685/9.241) = 9.608 ft, s = 9.608 - 6.5 = 3.108 ft;
// V_dn = 2.685(9 - 3.108) = 15.82, V_up = 0.5(2.685)(13.543 - 9.608) = 5.28, V_u = 10.54 kip/ft (8.77 at the stem back face).
// usage: node tests/smoke/abutment-heel-shear.mjs [abutment_calculator.html]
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
  const ind = { V: 0, face: 0, s: 0, c: null };
  for (const ls of Object.keys(R.LIMITS)) { if (/Service/.test(ls)) continue; let cs; try { cs = R.combosLS(ls); } catch (e) { continue; }
    for (const k of cs) { if (!(k.V > 0)) continue; const e = B / 2 - (k.Mv - k.Mh) / k.V, h = R.heelLoads(k), wg = R.LIMITS[ls].noSuper ? 0 : h.gEV * S.soil.gamma * R.EV.hWedge / L, end = h.vEH ? h.gEH * h.vEH : 0;
      const q = x => { if (pile) return 0; if (Math.abs(e) <= B / 6) return k.V / (B * Lf) * (1 + 12 * e * (B / 2 - x) / (B * B)); const a = 3 * (B / 2 - Math.abs(e)), p = 2 * k.V / (a * Lf), u = e > 0 ? x : B - x; return u < a ? p * (1 - u / a) : 0; };
      if (!pile && Math.abs(e) >= B / 2 - 0.01) continue;
      const My = k.Mv - k.Mh - k.V * (B / 2 + xg), Mx = k.Mt - k.V * yg, P = act.map(p => ({ s: B / 2 + p.x - xb, w: (k.V / n + My * (p.x - xg) / Sx + Mx * (p.y - yg) / Sy) / Lf })).filter(p => p.s > 0);
      const N = 600, dx = L / N, D = [end]; for (let i = N - 1; i >= 0; i--) { const x = (i + 0.5) * dx; D.push(D[D.length - 1] + (h.wDn + wg * x - q(xb + x)) * dx); } D.reverse();   // D[i]: load less pressure beyond s = i dx
      const V = s => { const i = Math.min(N - 1, Math.floor(s / dx)), t = s / dx - i; return D[i] + (D[i + 1] - D[i]) * t - P.reduce((a, p) => a + (p.s > s ? p.w : 0), 0); };
      ind.face = Math.max(ind.face, Math.abs(V(0)));
      const st = pile ? [0, ...P.flatMap(p => [p.s - 1e-9, p.s + 1e-9])] : D.map((v, i) => i * dx); for (const s of st) { const v = Math.abs(V(Math.min(s, L))); if (v > ind.V + 1e-6) { ind.V = v; ind.s = s; ind.ls = ls; } } } }
  const c = R.checks.heelFlex, H = R.heelDem, d = R.dash.find(x => x.id === 'heelShear');
  return { V: H.Vu, s: H.hVd.s, dn: H.hVd.VheelDn, up: H.hVd.VheelUp, wDn: H.hVd.wDn, ls: H.lsV, ind, dc: c.dcShear, phi: c.phiVn, dash: d.dc, L, q: H.hVd.segs, xb }; }, js);
const PL = (t, h, r, sp) => `S.fnd.branch="pile";S.geom.Ltoe=${t};S.geom.Lheel=${h};S.piles.nRows=${r};S.piles.rowSp=Array(${r - 1}).fill(${sp});S.piles.coords=gridPileCoords();`;
const same = (nm, r, sMin, sMax) => check(near(r.V, r.ind.V, 0.01 + 1e-3 * r.ind.V) && near(r.dash, r.V / r.phi, 1e-9) && r.s >= sMin - 1e-9 && r.s <= sMax, `${nm}: V_u ${r.V.toFixed(3)} kip/ft at s = ${r.s.toFixed(2)} ft (independent ${r.ind.V.toFixed(3)} at ${r.ind.s.toFixed(2)}; stem back face ${r.ind.face.toFixed(3)}), D/C ${r.dash.toFixed(3)}`);

let r = await run(''); same('default project, the face governs', r, 0, 0); check(near(r.V, 9.153), 'default project: V_u unchanged, 9.153 kip/ft');
const h9 = r = await run('S.geom.Ltoe=2;S.geom.Lheel=9;'); same('toe 2, heel 9', r, 3, 3.3); check(near(r.ind.face, 8.771, 2e-3) && near(r.V, 10.537, 2e-3), 'toe 2, heel 9: 8.771 at the face -> 10.537 kip/ft');
{ const x = r.xb + r.s, sg = r.q.find(z => x >= z.x0 && x <= z.x1), q = sg.q0 + (sg.q1 - sg.q0) * (x - sg.x0) / (sg.x1 - sg.x0); check(near(q, r.wDn, 0.01), `there the contact pressure equals the load: q = ${q.toFixed(3)}, w_dn = ${r.wDn.toFixed(3)} ksf`); }
same('sloping backfill', await run('S.geom.beta=20;S.geom.Ltoe=2;S.geom.Lheel=9;'), 3, 4.2);
same('seismic', await run('S.seismic.on=true;S.seismic.As=0.3;S.geom.Ltoe=3;S.geom.Lheel=8;'), 0, 8);
same('default pile grid, the face governs', await run('S.fnd.branch="pile";'), 0, 0);
for (const [t, h, n, sp] of [[3, 10, 3, 7], [4, 6, 2, 11], [3, 8, 3, 5.5], [3, 10, 4, 5], [6, 3, 3, 5]]) same(`${n} pile rows at ${sp} ft, heel ${h} ft`, await run(PL(t, h, n, sp)), 0, h);

const show = async () => { await o.p.evaluate(() => document.querySelector('[data-tab="tab-struct"]').click()); await o.p.waitForTimeout(700); return o.p.evaluate(() => ({ t: document.querySelector('[data-cid="o-str-Heel"]').textContent, bad: document.querySelectorAll('.katex-error').length })); };
await run(PL(4, 6, 2, 11)); let t = await show(); check(/in front of the pile row/.test(t.t) && /line load at its center line/.test(t.t) && t.bad === 0, 'Tab 5 section 5.4 on piles: the section beside the pile row, the rule stated');
await run('S.geom.beta=20;S.geom.Ltoe=2;S.geom.Lheel=9;'); t = await show(); check(/behind the stem back face/.test(t.t) && /any section from the stem back face to the heel end/.test(t.t) && t.bad === 0, 'Tab 5 section 5.4, spread footing: the section worked, the rule stated');
await o.p.evaluate(() => document.querySelector('[data-tab="tab-rpt"]').click()); await o.p.waitForTimeout(1500);
check(await o.p.evaluate(() => /largest \|V_dn − V_up\|/.test(document.getElementById('tab-rpt').textContent.replace(/\s+/g, ' ')) || /is the largest/.test(document.getElementById('tab-rpt').textContent)), 'Report: the note on the section of V_u');
check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all checks pass'); process.exit(fails ? 1 : 0);
