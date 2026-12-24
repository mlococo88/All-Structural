// ABROW (2026-12-23, engineer decision): the horizontal load of a pile footing is shared between the pile rows with the p-multipliers of AASHTO LRFD
// 10th Ed. Table 10.7.2.4-1 (rigid cap, equal head deflection), and every pile is checked with its own reaction, H and moment (Tab 4 section 4.4b).
// The expected values are worked here from the table and the closed forms of the long pile: sand, L_u = 0: T = (EI/(P_m n_h))^(1/5), head stiffness
// proportional to P_m^0.6; clay: R = (EI/(P_m E_s))^(1/4), stiffness proportional to P_m^0.75; free head C_M = 0.772 (Matlock & Reese).
// usage: node tests/smoke/abutment-pile-rows.mjs [abutment_calculator.html]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv[2] || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t = 5e-4) => typeof a === 'number' && Math.abs(a - b) <= t;
const list = (a, b, t) => Array.isArray(a) && a.length === b.length && a.every((v, i) => near(v, b[i], t));
const o = await openPage(FILE, { vw: 1400, vh: 1000 }); const errs = []; o.p.on('pageerror', e => errs.push(e.message));
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });

// 1. the table and the rows
const g = await o.p.evaluate(() => { const grid = (nx, ny, s, sy) => { const a = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) a.push({ x: i * s, y: j * sy }); return a; };
  const pm = (a, B, d, to) => pileRowsPm(a, B, d, to).map(p => +p.pm.toFixed(6));
  return { t3: [1, 2, 3, 4].map(r => pilePm(r, 3)), t4: [1, 2, 3].map(r => pilePm(r, 4)), t5: [1, 2, 3, 9].map(r => pilePm(r, 5)), lo: [1, 2, 3].map(r => pilePm(r, 2)), hi: [1, 2, 3].map(r => pilePm(r, 8)),
    toe: pm(grid(3, 1, 3, 6), 12, 'x', -1), heel: pm(grid(3, 1, 3, 6), 12, 'x', 1), y: pm(grid(1, 4, 4, 3), 12, 'y', 1),
    one3: pm(grid(1, 3, 4, 3), 12, 'x', -1), one5: pm(grid(1, 3, 4, 5), 12, 'x', -1), lone: pm([{ x: 0, y: 0 }], 12, 'x', -1),
    gap: pileRowsPm([{ x: 0, y: 0 }, { x: 0, y: 3 }, { x: 0, y: 9 }, { x: 3, y: 0 }, { x: 3, y: 9 }], 12, 'y', 1).map(p => [p.row, p.sB]),
    stag: pileRowsPm([{ x: 0, y: 0 }, { x: 0.3, y: 5 }, { x: 4, y: 2 }], 12, 'x', -1).map(p => p.row) }; });
check(list(g.t3, [0.8, 0.4, 0.3, 0.3]) && list(g.t5, [1, 0.85, 0.7, 0.7]), 'Table 10.7.2.4-1 at 3B and 5B');
check(list(g.t4, [0.9, 0.625, 0.5]), 'linear at 4B: 0.90, 0.625, 0.50');
check(list(g.lo, [0.8, 0.4, 0.3]) && list(g.hi, [1, 0.85, 0.7]), 'below 3B the 3B values, above 5B the 5B values');
check(list(g.toe, [0.8, 0.4, 0.3]) && list(g.heel, [0.3, 0.4, 0.8]), 'row 1 is on the side the load pushes toward (toe or heel)');
check(list(g.y, [0.3, 0.3, 0.4, 0.8]), 'transverse load toward +y: counted from the +y end of the line');
check(list(g.one3, [0.8, 0.8, 0.8]) && list(g.one5, [1, 1, 1]) && list(g.lone, [1]), 'single row loaded perpendicular to itself: 0.8 at 3B, 1.0 at 5B along the row; one pile 1.0');
check(JSON.stringify(g.gap) === JSON.stringify([[3, 3], [2, 3], [1, 3], [2, 9], [1, 9]]), 'transverse: rows and the smallest spacing taken line by line');
check(JSON.stringify(g.stag) === '[1,1,2]', 'piles within half a pile width of a line belong to it');

// 2. default grid: 3 rows at 4.25 ft, 8 columns at 5.5 ft, HP12X53 (s/B 4.25 and 5.5)
const run = js => o.p.evaluate(js => { S = defaultState(); seedExampleReactions(); migrate(); S.fnd.branch = 'pile'; eval(js); recalcAll();
  const R = window.LAST_R, f = R.checks.pileCF, act = activePiles();
  return { ok: f.ok, n: R.pile.n, IL: f.IL, IT: f.IT, VnL: f.VnL, VnT: f.VnT, MnL: f.MnL, MnT: f.MnT, Pn: f.Pn, phiCc: f.phiCc, cmpAll: f.cmpAll, dc: f.dc, dcV: f.dcV, latL: f.latL.T, latT: f.latT.T, nh0: f.G.nh0, nh: f.G.nh, Es0: f.G.Es0, Df: f.G.Df, xs: act.map(p => p.x), ys: act.map(p => p.y),
    dr: (R.checks.pileStr.gDR || 0) * (R.checks.pileStr.DR || 0), nFail: R.nFail,
    rows: f.rows.map(x => { const b = R.pile.perLS[x.ls].best; return { ls: x.ls, eq: x.eq, src: x.src, isP: x.isP, lbl: x.lbl, Hx: x.HxA * R.pile.n, Hy: x.HyA * R.pile.n, best: [b.c.Hx, b.c.Hy], loads: b.loads, combos: R.combosLS(x.ls).filter(c => c.V > 0).map(c => ({ V: c.V, My: c.Mv - c.Mh, Mt: c.Mt, Hx: c.Hx, Hy: c.Hy })), B: R.geo.B, iMax: b.iMax, val: x.val, dV: x.dV, pile: x.pile, pileP: x.pileP, HxA: x.HxA, HyA: x.HyA, h: x.Hx, ML: x.ML, MT: x.MT, Pmax: x.Pmax,
      fx: x.gx.map(p => p.f), fy: x.gy.map(p => p.f), px: x.gx.map(p => p.pm), py: x.gy.map(p => p.pm), Tx: x.gx.map(p => p.lat.T), CM: x.gx[0].lat.CM, V: x.V.pile, VHx: x.V.Hx, VHxA: x.V.k.HxA, HxB: x.HxB, HyB: x.HyB }; }) }; }, js);
// independent: P_m by the pile's line, share by P_m^k, every pile checked, for sand (k 0.6, T power 1/5) or clay (0.75, 1/4)
const PMT = [[0.8, 1], [0.4, 0.85], [0.3, 0.7]], pmOf = (r, s) => { const v = PMT[Math.min(r, 3) - 1], t = Math.min(1, Math.max(0, (s - 3) / 2)); return v[0] + (v[1] - v[0]) * t; };
function indep(r, x, clay) { const k = clay ? 0.75 : 0.6, p = clay ? 0.25 : 0.2, mod = (clay ? r.Es0 : r.nh0) * 144, CM = clay ? 0.3224 : 0.7716;   // clay: H e^(-l z) sin(l z)/l peak at pi/4: 0.3224/l, l = 1/(R sqrt 2)
  const side = (v, H, plus, s) => { const u = [...new Set(v.map(a => +a.toFixed(6)))].sort((a, b) => a - b), to = (plus ? H >= 0 : H < 0); return v.map(a => { const i = u.findIndex(q => Math.abs(q - a) < 1e-6); return pmOf(to ? u.length - i : i + 1, s); }); };
  const f = a => { const S = a.reduce((q, v) => q + v ** k, 0); return a.map(v => a.length * v ** k / S); };
  const EIx = 29000 * r.IL / 144, EIy = 29000 * r.IT / 144, len = (EI, pm) => (EI / (mod * pm)) ** p * (clay ? Math.SQRT2 : 1), n = r.n;
  const rows = (Hx, Hy) => { const px = side(r.xs, Hx, false, 4.25), py = side(r.ys, Hy, true, 5.5); return { px, py, fx: f(px), fy: f(py) }; };
  const xg = r.xs.reduce((s, v) => s + v, 0) / n, yg = r.ys.reduce((s, v) => s + v, 0) / n, Sxx = r.xs.reduce((s, v) => s + (v - xg) ** 2, 0), Syy = r.ys.reduce((s, v) => s + (v - yg) ** 2, 0);
  let val = 0, dV = 0, val1 = 0, Pm = 0; for (const c of x.combos) { const g = rows(c.Hx, c.Hy); let top = 0, vc = 0;   // ABRPC: every combination of the limit state
    r.xs.forEach((xi, i) => { const P = c.V / n + (c.My - c.V * (x.B / 2 + xg)) * (xi - xg) / Sxx + (c.Mt - c.V * yg) * (r.ys[i] - yg) / Syy, hx = Math.abs(c.Hx) / n * g.fx[i], hy = Math.abs(c.Hy) / n * g.fy[i], Pu = Math.max(0, P) + (x.eq ? 0 : r.dr);
      const m = 12 * CM * (hx * len(EIx, g.px[i]) / r.MnL + hy * len(EIy, g.py[i]) / r.MnT), rP = Pu / ((x.eq ? 1 : r.phiCc) * r.Pn);
      vc = Math.max(vc, r.cmpAll ? (rP >= 0.2 ? rP + 8 / 9 * m : rP / 2 + m) : rP + m); top = Math.max(top, P); dV = Math.max(dV, hx / r.VnL, hy / r.VnT); });
    val = Math.max(val, vc); if (top > Pm + 1e-6) { Pm = top; val1 = vc; } }   // val1: only the combination with the largest reaction (the rule before)
  return { ...rows(x.Hx, x.Hy), val, dV, val1 }; }
let r = await run(''), a = r.rows.find(x => x.ls === 'Strength I'), q = indep(r, a, false);
check(r.ok && r.n === 24 && list([...new Set(a.px.map(v => +v.toFixed(6)))].sort(), [0.55, 0.68125, 0.925]), 'default grid s/B = 4.25: P_m = 0.925, 0.681, 0.550');
// f_1 = 3(0.925^0.6)/(0.925^0.6 + 0.68125^0.6 + 0.55^0.6) = 3(0.9543)/2.4472 = 1.170
check(near(a.fx[0], 1.1699, 1e-3) && near(a.h, a.HxA * 1.1699, 0.04) && a.pile === 1, `front row: f = 1.170, H = ${a.HxA.toFixed(2)} x 1.170 = ${a.h.toFixed(2)} kip`);
check(near(a.fx.reduce((s, v) => s + v, 0), 24, 1e-9) && near(a.fy.reduce((s, v) => s + v, 0), 24, 1e-9), 'the shares add up to the whole load');
check(near(r.latL, (29000 * r.IL / 144 / (1.11 * 144 * 0.55)) ** 0.2, 1e-9) && near(r.latL, 3.1019), `longest T (row 3) = ${r.latL.toFixed(4)} ft`);
check(near(r.nh, 0.485625, 1e-9) && near(r.Df, 5.8449), 'the depth to fixity keeps the group factor of C10.7.3.13.4 (n_h x 0.4375)');
for (const x of r.rows) { const e = indep(r, x, false); check(near(x.val, e.val, 2e-3 * e.val) && near(x.dV, e.dV, 2e-3 * e.dV + 1e-9) && list(x.fx, e.fx, 2e-3) && list(x.fy, e.fy, 2e-3), `${x.ls}: interaction ${x.val.toFixed(4)} (independent ${e.val.toFixed(4)}), shear ${x.dV.toFixed(4)} (${e.dV.toFixed(4)})`); }
r = await run('S.piles.fixSoil="clay"; S.piles.Su=1.5;'); a = r.rows.find(x => x.ls === 'Strength V'); q = indep(r, a, true);
check(near(a.val, q.val, 3e-3 * q.val) && list(a.fx, q.fx, 3e-3), `clay: shares by P_m^0.75, interaction ${a.val.toFixed(4)} (independent ${q.val.toFixed(4)})`);

// 2b. ABRPC: Extreme Event I, A_s 0.2: the combination with the largest reaction is not the one with the largest interaction or shear
r = await run('S.seismic.on=true; S.seismic.As=0.2;'); a = r.rows.find(x => x.ls === 'Extreme Event I'); q = indep(r, a, false);
check(!a.isP && near(a.val, q.val, 2e-3 * q.val) && near(a.dV, q.dV, 2e-3 * q.dV) && a.val > q.val1 + 0.02, `Extreme Event I, every combination: interaction ${q.val1.toFixed(3)} -> ${a.val.toFixed(3)} (independent ${q.val.toFixed(3)}), shear ${a.dV.toFixed(3)} (${q.dV.toFixed(3)})`);
check(near(a.HxB, a.best[0] / r.n, 1e-9) && near(a.HyB, a.best[1] / r.n, 1e-9) && a.Pmax >= Math.max(...a.loads) - 1e-9, 'the values handed to Pile Designer stay those of the largest reaction');
await o.p.evaluate(() => document.querySelector('[data-tab="tab-found"]').click()); await o.p.waitForTimeout(800);
{ const t = await o.p.evaluate(() => ({ t: document.querySelector('[data-cid="o-pilecf"]').textContent, bad: document.querySelectorAll('.katex-error').length })); check(/Largest pile shear/.test(t.t) && /every permutation of each limit state/.test(t.t) && t.bad === 0, 'Tab 4 section 4.4b: the largest shear worked, the rule stated'); }
r = await run('S.piles.MuPy=100; S.seismic.on=true; S.seismic.As=0.2;'); a = r.rows.find(x => x.ls === 'Extreme Event I');
check(a.isP && a.src === 'py' && near(a.dV, q.dV, 2e-3 * q.dV), 'p-y moment: the interaction stays on the largest reaction, the shear takes every combination');
// 3. an entered p-y moment: the moment as before on the pile with the largest reaction, the shear by row
r = await run('S.piles.MuPy=100;'); a = r.rows.find(x => x.ls === 'Strength I');
check(a.src === 'py' && near(a.ML, 1200, 1e-6) && a.pile === a.pileP && near(a.dV, Math.abs(a.HxA) * 1.1699 / r.VnL, 1e-4), 'p-y moment 100 kip-ft: moment 1200 kip-in, shear with f = 1.170');
// 4. the pile that governs need not be the one with the largest reaction: every pile is checked
r = await run('S.piles.coords.forEach(c=>{ if(c.x<-1&&Math.abs(c.y)>12) c.active=false; });');
check(r.ok && r.rows.every(x => x.Pmax <= Math.max(...x.loads) + 1e-9) && r.rows.every(x => x.val > 0), 'front corner piles omitted: solved');
// 5. stick-up, two pile rows, round pile: finite results, shares add up
for (const js of ['S.piles.Lu=5;', 'S.piles.coords.forEach(c=>{c.active=Math.abs(c.x)>0.1;});', 'S.piles.pileShape="round";S.piles.pileSize=14;S.piles.pipeT=0.5;']) { r = await run(js);
  check(r.ok && r.rows.every(x => isFinite(x.val) && near(x.fx.reduce((s, v) => s + v, 0), r.n, 1e-6)), `${js}: solved, D/C ${r.dc && r.dc.toFixed(3)}`); }

// 6. shown: the worked table on Tab 4, the dashboard row, the report; no KaTeX error
r = await run('S.wsSub&&0;'); await o.p.evaluate(() => document.querySelector('[data-tab="tab-found"]').click()); await o.p.waitForTimeout(800);
const t = await o.p.evaluate(() => { const e = document.querySelector('[data-cid="o-pilecf"]'), v = window.LAST_R.dash.find(d => d.id === 'pileV'); return { txt: e.textContent, tbl: e.querySelectorAll('table.rtbl').length, v: v.name, bad: document.querySelectorAll('.katex-error').length, s45: document.querySelector('[data-cid="o-pileshear"]').textContent }; });
check(/Table 10\.7\.2\.4-1/.test(t.txt) && /leading row/.test(t.txt) && t.tbl === 2 && !/each pile takes H\/n/.test(t.txt), 'Tab 4 section 4.4b: rows, P_m and shares worked, with the rule stated');
check(/10\.7\.2\.4/.test(t.v) && !/H\/n/.test(t.v) && /Largest shear on one pile/.test(t.s45) && t.bad === 0, 'dashboard row and section 4.5 point to the row shares; no equation error');
// 7. one-time notice for a saved pile project, and only then
const nt = await o.p.evaluate(() => { const go = (rev, js) => { S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.meta.defRev = rev; DEFAULTS_NOTICE = null; migrate(); return (DEFAULTS_NOTICE || []).join(' | '); };
  return { p: go(13, 'S.fnd.branch="pile";'), n: go(0, 'S.fnd.branch="pile";'), d: go(16, 'S.fnd.branch="pile";'), rev: S.meta.defRev }; });
check(/p-multipliers/.test(nt.p) && !/p-multipliers/.test(nt.n) && nt.d === '' && nt.rev === 16, 'saved pile project: one-time notice; a new project: none');
check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all checks pass'); process.exit(fails ? 1 : 0);
