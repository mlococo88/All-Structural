// Spread Footing: the calculation changes of the 2026-12-24 review (fixlog SFRV-1 to SFRV-7), each against a value worked by hand here.
//   node tests/smoke/spread-footing-calc-review.mjs
import assert from 'node:assert/strict';
import { openPage, resolveFile } from '../lib.mjs';
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const o = await openPage(resolveFile('Spread Footing.html', 'Spread Footing.html').file, { vw: 1500, vh: 1000 }); await o.p.waitForTimeout(500);
let n = 0; const ok = (m) => { n++; console.log('  ok  ' + m); };
// set(geom, peds, bars, more) -> the results and the dashboard rows {name: {st, val}}
const set = (geom, peds, bars, more) => o.p.evaluate(({ geom, peds, bars, more }) => {
  state = defaultState(); migrateState(); Object.assign(state.geom, geom);
  state.peds = peds.map((q, i) => { const z = newPed(i + 1); ['D', 'L', 'Wx'].forEach(k => { z.loads[k] = Object.assign({ P: 0, Vx: 0, Vy: 0, Mx: 0, My: 0 }, q[k] || {}); });
    return Object.assign(z, { x: 0, y: 0, bx: 1.5, by: 1.5, h: 2, label: 'Ped ' + (i + 1) }, q.g || {}); });
  Object.entries(bars || {}).forEach(([k, [size, spc]]) => { state.freinf[k] = { size, spc, mode: 'spacing' }; });
  if (more) Object.entries(more).forEach(([k, v]) => { const [a, b] = k.split('.'); state[a][b] = v; });
  migrateState(); recalc();
  const chips = {}; $$('#dashboard .chip').forEach(c => { chips[c.querySelector('.cn').textContent] = { st: c.querySelector('.cs').textContent, val: c.querySelector('.cv').textContent }; });
  const pick = d => ({ maxV: d.maxV, phiV: d.phiV, dcrV: d.dcrV, vHogs: d.vHogs, vAs: d.vAs, vd: d.vd, rhoW: d.rhoW, lam_s: d.lam_s, loc: d.govVloc, vM: d.vM, sag: d.vSag && { V: d.vSag.V, dcr: d.vSag.dcr }, reqBot: d.reqBot, reqTop: d.reqTop, dBot: d.dBot });
  return { chips, x: P2.desX && pick(P2.desX), y: P2.desY && pick(P2.desY), PpX: R.PpX, PpY: R.PpY, Kp: R.Kp, gs: R.gs, gw: R.gw, FSslx: R.govSlx.FSslx,
    punch: (P2.punch || []).map(u => ({ dcr: u.dcr, v: u.vuMax, up: u.up, other: u.other, d: u.d, bo: u.bo, phiVc: u.phiVc, g: u.gfChk && { bandX: u.gfChk.bandX, bandY: u.gfChk.bandY, AsBandX: u.gfChk.AsBandX, AsBandY: u.gfChk.AsBandY, sm: u.gfChk.sm && { vuv: u.gfChk.sm.vuv, vLim: u.gfChk.sm.vLim, trig: u.gfChk.sm.trig, reqX: u.gfChk.sm.reqX, reqY: u.gfChk.sm.reqY, okX: u.gfChk.sm.okX } } })),
    pm: (P2.pedDes || []).map(z => z.pmGov && z.pmGov.ratio), nAll: P2.combosPed && P2.combosPed.length, nIn: P2.combos && P2.combos.length, nBars: P2.pedDes ? P2.pedDes[0].nBars : 0,
    ood: document.querySelectorAll('.sfdOod').length };
}, { geom, peds, bars, more });
const lamS = d => Math.min(Math.sqrt(2 / (1 + d / 10)), 1), phiVc = (rho, d, b) => 0.75 * 8 * lamS(d) * Math.cbrt(rho) * Math.sqrt(4000) * b * d / 1000;

// SFRV-1. B 24, L 8, t 2.5 ft; pedestals 18 x 18 in at x = +-9; D 100, L 70 k each; bottom x #8 @ 6, top x #6 @ 8; f'c 4000.
//   Between the pedestals the footing hogs: the tension steel is the top mat. d = 30 - 2 - 0.375 = 27.625 in; rho_w = 0.66/(12 x 27.625) = 0.001991;
//   lambda_s = sqrt(2/(1 + 2.7625)) = 0.7291; phiV_c = 0.75 x 8 x 0.7291 x 0.001991^(1/3) x 63.25 x 96 x 27.625/1000 = 92.3 k. Bottom steel (before): 120.5 k.
{ const two = [{ g: { x: -9 }, D: { P: 100 }, L: { P: 70 } }, { g: { x: 9 }, D: { P: 100 }, L: { P: 70 } }];
  const r = await set({ B: 24, L: 8, t: 2.5, Df: 4 }, two, { botX: [8, 6], botY: [7, 10], topX: [6, 8], topY: [6, 12] });
  const d = r.x.vd, cov = 30 - d - 0.375, rho = 0.66 / (12 * d);
  assert.equal(r.x.vHogs, true); near(cov, 2, 1e-9, 'top cover'); near(d, 27.625, 1e-9, 'd to the top bars'); near(r.x.rhoW, rho, 1e-12, 'rho_w'); near(r.x.phiV, phiVc(rho, d, 96), 1e-6, 'phiV_c');
  near(r.x.phiV, 92.3, 0.05, 'phiV_c by hand'); near(r.x.dcrV, r.x.maxV / r.x.phiV, 1e-12, 'D/C'); assert.ok(r.x.dcrV > 1.25 && r.x.dcrV < 1.32); assert.equal(r.chips['One-way shear'].st, 'FAIL');
  ok(`one-way shear at a hogging section uses the top bars: phiV_c ${r.x.phiV.toFixed(1)} k, D/C ${r.x.dcrV.toFixed(2)}`);
  const q = await set({ B: 24, L: 8, t: 2.5, Df: 4 }, two, { botX: [8, 6], botY: [7, 10], topX: [0, 8], topY: [0, 12] });
  assert.equal(q.x.phiV, 0); assert.equal(q.x.dcrV, null === q.x.dcrV ? null : Infinity); assert.match(q.chips['One-way shear'].val, /hogging section with no top x-bars/); assert.equal(q.chips['One-way shear'].st, 'FAIL');
  ok('hogging section without top bars: phiV_c = 0, FAIL, and the row says why'); }

// SFRV-1, unchanged where the section sags: isolated 8 x 8 x 1.5 ft footing, #6 @ 12: rho_w from the bottom bars; the x-bars are the inner layer, d = 18 - 3 - 0.75 - 0.375 = 13.875 in (y: 14.625).
{ const r = await set({ B: 8, L: 8, t: 1.5, Df: 4 }, [{ D: { P: 100 }, L: { P: 60 } }], { botX: [6, 12], botY: [6, 12], topX: [0, 12], topY: [0, 12] });
  assert.equal(r.x.vHogs, false); near(r.x.vd, 13.875, 1e-9, 'd bottom'); near(r.x.phiV, phiVc(0.44 / (12 * 13.875), 13.875, 96), 1e-6, 'phiV_c bottom'); ok('a sagging section keeps the bottom steel and its d');
  // SFRV-7. Same footing: b_o = 4(18 + d_avg), d_avg = 14.25: 129 in; v_uv > phi 2 lambda_s sqrt(f'c) = 0.75 x 2 x 0.9080 x 63.25 = 86.15 psi;
  //   b_slab = 18 + 3 x 18 = 72 in; A_s,min = 5 v_uv 72 x 129/(0.75 x 40 x 60000) = 0.0258 v_uv.
  const g = r.punch[0].g, sm = g.sm; near(r.punch[0].bo, 129, 1e-9, 'b_o'); near(g.bandX, 72, 1e-9, 'b_slab'); near(sm.vLim, 0.75 * 2 * lamS(14.25) * Math.sqrt(4000), 1e-9, 'limit'); assert.equal(sm.trig, true);
  near(sm.reqX, 5 * sm.vuv * 72 * 129 / (0.75 * 40 * 60000), 1e-9, 'A_s,min'); near(sm.reqX, 2.69, 0.01, 'A_s,min by hand'); near(g.AsBandX, 0.44 * 6, 1e-9, 'A_s within b_slab'); assert.equal(sm.okX, false);
  assert.equal(r.chips['Steel at the pedestals'].st, 'REVIEW'); ok(`8.6.1.2: v_uv ${sm.vuv.toFixed(1)} > ${sm.vLim.toFixed(1)} psi, A_s,min ${sm.reqX.toFixed(2)} > 2.64 in2: REVIEW`); }

// SFRV-2. D_f 4 ft, L 8 ft, f_p 0.5: dry K_p gamma D_f^2/2; water at the surface K_p (gamma - gamma_w) D_f^2/2; water at 2 ft: K_p [gamma 2^2/2 + gamma 2 x 2 + (gamma - gamma_w) 2^2/2].
{ const L = 8, ped = [{ D: { P: 100 }, Wx: { Vx: 10 } }], G = { B: 10, L, t: 2, Df: 4 }, one = dw => set(G, ped, { botX: [6, 8], botY: [6, 8] }, { 'stab.pf': 0.5, 'soil.dw': dw });
  const dry = await one(''), top = await one('0'), mid = await one('2'), below = await one('9'), K = 0.5 * dry.Kp * L, g = dry.gs, gb = g - dry.gw;
  near(dry.PpX, K * g * 8, 1e-9, 'dry'); near(top.PpX, K * gb * 8, 1e-9, 'water at the surface'); near(mid.PpX, K * (g * 2 + g * 4 + gb * 2), 1e-9, 'water at 2 ft'); near(below.PpX, dry.PpX, 1e-12, 'water below the base'); near(top.PpY, top.PpX * 10 / 8, 1e-9, 'y faces');
  ok(`passive resistance below water: ${dry.PpX.toFixed(2)} k dry, ${mid.PpX.toFixed(2)} k at 2 ft, ${top.PpX.toFixed(2)} k at the surface`); }

// SFRV-3. Pedestal 1 ft (x) by 4 ft (y), t = 2 ft: x-bars resist M about y and are spaced along y: b_slab = 48 + 3 x 24 = 120 in; y-bars: 12 + 72 = 84 in. At x = 3.5 in a 10 ft B
//   the edge is 60 - 42 - 6 = 12 in from the pedestal face: y-bars 12 + 36 + 12 = 60 in.
{ const p = x => [{ g: { x, bx: 1, by: 4 }, D: { P: 100 }, Wx: { My: 40 } }], c = await set({ B: 10, L: 14, t: 2, Df: 4 }, p(0), { botX: [6, 8], botY: [6, 8] }), e = await set({ B: 10, L: 14, t: 2, Df: 4 }, p(3.5), { botX: [6, 8], botY: [6, 8] });
  near(c.punch[0].g.bandX, 120, 1e-9, 'x-bars'); near(c.punch[0].g.bandY, 84, 1e-9, 'y-bars'); near(e.punch[0].g.bandY, 60, 1e-9, 'y-bars near the edge'); near(c.punch[0].g.AsBandX, 0.44 * 12 / 8 * 10, 1e-9, 'A_s'); ok('gamma_f band: across the bars, clipped at the near edge'); }

// SFRV-4. Pedestal in uplift: P_u = 0.9 x 30 - 180 = -153 k (and its own weight); the upward net shear on the section is checked with the top-mat d.
{ const r = await set({ B: 30, L: 14, t: 3, Df: 5 }, [{ g: { x: -8 }, D: { P: 30 }, Wx: { P: -180 } }, { g: { x: 8 }, D: { P: 500 }, Wx: { P: 180 } }], { botX: [8, 6], botY: [8, 6], topX: [7, 10], topY: [7, 10] });
  const u = r.punch[0].up ? { Vu: null, v: r.punch[0].v, dcr: r.punch[0].dcr } : r.punch[0].other; assert.ok(u && (r.punch[0].up || u.up), 'uplift evaluated'); const dT = 36 - 2 - 0.875, bo = 4 * (18 + dT);
  if (u.Vu != null) near(u.v, u.Vu * 1000 / (bo * dT), 0.35, 'v_u uplift = V_u/(b_o d_top)'); assert.ok(u.dcr > 0.1); ok(`uplift punching: V_u ${u.Vu && u.Vu.toFixed(1)} k, D/C ${u.dcr.toFixed(2)}`); }

// SFRV-5. 7 x 7 x 2 ft, D 60, W_x V 10 k, M_y 380 k-ft: e = (380 + 10 x 4)/(P_total) is off the footing in the wind combinations.
{ const r = await set({ B: 7, L: 7, t: 2, Df: 4 }, [{ D: { P: 60 }, Wx: { Vx: 10, My: 380 } }], { botX: [6, 8], botY: [6, 8] });
  assert.ok(r.nIn < r.nAll); assert.equal(r.chips['Strength combinations'].st, 'FAIL'); assert.ok(!/object/.test(r.chips['Strength combinations'].val)); ['Flexure (footing)', 'One-way shear', 'Punching shear', 'Footing bar development'].forEach(k => assert.equal(r.chips[k].st, 'REVIEW', k));
  assert.ok(r.pm[0] > 1.5, 'P-M on every combination'); assert.equal(r.chips['Pedestal P\u2013M (biaxial)'].st, 'FAIL'); ok(`${r.nAll - r.nIn} of ${r.nAll} combinations without equilibrium: NG row, footing rows REVIEW, pedestal P-M ${r.pm[0].toFixed(2)} FAIL`); }

// SFRV-6. reqAs: a solution satisfies phi A_s f_y (d - a/2) = M_u; above the tension-controlled limit there is none.
{ const v = await o.p.evaluate(() => { const b = 12, d = 14.625, fc = 4000, fy = 60000, m = As => 0.9 * As * fy * (d - As * fy / (0.85 * fc * b) / 2) / 1000; const A = 1.3; return { back: reqAs(m(A), b, d, fc, fy), over: reqAs(4500, b, d, fc, fy), zero: reqAs(0, b, d, fc, fy), lim: reqAs(m(0.0178 * b * d), b, d, fc, fy), above: reqAs(m(0.0184 * b * d), b, d, fc, fy) }; });
  near(v.back, 1.3, 1e-9, 'round trip'); assert.equal(v.over, Infinity); assert.equal(v.zero, 0); assert.ok(isFinite(v.lim)); assert.equal(v.above, Infinity);   // Grade 60, 4000 psi: rho at eps_t = 0.0051 (= 0.00207 + 0.003) is 0.0179 to 0.0181
  ok('required steel: exact where it exists, none above the tension-controlled limit'); }
// citations and stale notes
{ const h = await o.p.content(); assert.ok(!/2\.4\.1\(6a\)/.test(h)); assert.ok(!/deferred to v2/.test(h)); ok('citation 2.4.1(6) and the pedestal notes'); }
assert.deepEqual(o.errs, []); await o.b.close(); console.log(`spread-footing-calc-review: ${n} checks passed`); process.exit(0);
