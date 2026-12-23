#!/usr/bin/env node
// Abutment calculator: the approach slab's volume in the soil weight over the heel (ABEVN, 2026-12-22): counted twice (engineer decision
// 2026-11-10; projects saved before ABNEW) or deducted (panel I-0b; the default of a new project since ABNEW, 2026-12-23), the affected checks shown both ways (Tab 1 §1.2).
//   node tests/smoke/abutment-heel-slab-overlap.mjs [file]
// Default project with the approach slab on (t = 1.25 ft, L = 16 ft, h_soil = h_stem + h_bw = 19 ft, L_heel = 5 ft, L_ab = 44 ft, γ = 0.120 kcf),
// construction fill 12 ft so that the final stage governs sliding. By hand:
//   W_ov = 0.120·1.25·5·44 = 33.0 kip at the middle of the heel; EV = 0.120·19·5·44 = 501.6 kip, less 33.0 = 468.6 kip.
//   sliding, Strength I, γEV min 1.00: R_R falls by φτ·tan δ·33.0 (φτ = 0.80), so D/C(net) = H/(R_R − 0.80·tan δ·33.0).
//   stem shelf e = 10 in, d_sh = 30 in (slab + 15 in of fill): 0.120·2.50·5·44 = 66.0 kip.
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv.slice(2).find(a => !a.startsWith('--')) || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, tol) => isFinite(a) && Math.abs(a - b) <= tol;

const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const r = await o.p.evaluate(() => {
  const snap = () => JSON.stringify(window.LAST_R, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v), out = {}, dc = id => (LAST_R.dash.find(x => x.id === id) || {}).dc;
  recalcAll(); const st0 = JSON.stringify(S); out.noSlab = !LAST_R.EV.ov;
  S.apSlab = apDefault(true); S.constr.hFill = 12; buildInputs(); recalcAll(); const st1 = JSON.stringify(S), base = snap(); let R = LAST_R;
  out.full = { W: R.EV.W, x: R.EV.x, ov: R.EV.ov, net: R.EV.net, sl: R.checks.sliding.dc, RR: R.checks.sliding.RR, H: R.checks.sliding.dc * R.checks.sliding.RR, ls: R.checks.sliding.ls, Vsl: R.checks.sliding.c.V, ecc: dc('ecc'), brg: dc('bearing'), heel: R.heelDem.VheelDn, gEV: R.heelDem.gEV, fp: R.fingerprint, hp: S.geom.brgFront };
  { const sv = JSON.parse(st1); delete sv.apSlab.evNet; S = abutMergeState(sv); migrate(); recalcAll(); out.old = snap() === base; S = JSON.parse(st1); recalcAll(); }
  renderTabContent('tab-loads'); { const t = document.querySelector('[data-evboth]'); out.tbl = t ? [...t.querySelectorAll('tr')].map(x => [...x.children].map(c => c.textContent)) : null; out.same = JSON.stringify(S) === st1; const p = document.querySelector('[data-cid="o-selfwt"]').textContent; out.txt = { twice: /counted twice/.test(p), wrong: /counted twice \(conservative\)/.test(p) }; }
  out.dcs = {}; LAST_R.dash.forEach(d => { out.dcs[d.id] = d.dc; });
  out.inp = !!document.querySelector('[data-path="apSlab.evNet"]');
  S.apSlab.evNet = true; recalcAll(); R = LAST_R; out.net = { W: R.EV.W, x: R.EV.x, sl: R.checks.sliding.dc, RR: R.checks.sliding.RR, Vsl: R.checks.sliding.c.V, ls: R.checks.sliding.ls, fp: R.fingerprint, wsoil: R.footWt.wSoilHeel };
  out.dcsN = {}; R.dash.forEach(d => { out.dcsN[d.id] = d.dc; }); renderTabContent('tab-loads'); { const el = document.querySelector('[data-cid="o-selfwt"]'); out.netTxt = /is deducted/.test(el.textContent) && /33\.0/.test(el.textContent); out.kt = el.querySelectorAll('.katex-error').length; }
  try { out.rep = /less the volume of the approach slab/.test(JSON.stringify(abrModel())); } catch (e) { out.rep = 'throws ' + e.message; }
  S.geom.bwOff = 10; S.geom.shD = 30; recalcAll(); out.shelf = LAST_R.EV.ov.W; S = JSON.parse(st1); S.apSlab.qEq = 1; recalcAll(); out.leg = !LAST_R.EV.ov;
  S = JSON.parse(st0); recalcAll(); return out;
});
const phi = 0.80;
check(r.noSlab, 'no approach slab: no overlap, nothing shown');
check(near(r.full.ov.W, 33.0, 1e-9) && near(r.full.W, 501.6, 1e-9) && r.full.net === false, 'slab on: W_ov = 0.120·1.25·5·44 = 33.0 kip, EV kept at 501.6 kip by default');
check(near(r.net.W, 468.6, 1e-9) && near(r.net.x, r.full.x, 1e-9) && near(r.net.wsoil, 0.120 * 17.75, 1e-9), 'deducted: EV = 468.6 kip at the same centroid, 0.120·17.75 = 2.13 ksf on the heel');
check(r.full.ls === 'Strength I' && r.net.ls === 'Strength I' && near(r.full.Vsl - r.net.Vsl, 33.0, 1e-9) && near(r.net.sl, r.full.H / (r.full.RR * (r.full.Vsl - 33.0) / r.full.Vsl), 1e-9) && r.net.sl > r.full.sl, `sliding ${r.full.sl.toFixed(4)} -> ${r.net.sl.toFixed(4)} = H/(R_R·(V − 33.0)/V)`);
{ const row = id => r.tbl.find(t => new RegExp(id).test(t[0])); const T = r.tbl || [], ok = (re, id) => { const q = row(re); return q && near(+q[1], r.dcs[id], 6e-4) && near(+q[2], r.dcsN[id], 6e-4); };
  check(T.length >= 8 && ok('Sliding', 'sliding') && ok('Eccentricity', 'ecc') && ok('Bearing resistance', 'bearing') && ok('Toe flexure', 'toeFlex') && ok('Heel shear', 'heelShear'), 'Tab 1 §1.2 table: both columns equal to the two separate runs: ' + JSON.stringify(T.slice(1, 5))); }
check(r.same, 'showing both ways leaves the inputs as they were');
check(r.txt.twice && !r.txt.wrong && r.netTxt && r.kt === 0, 'the note no longer calls the double count conservative; the deduction is worked when chosen');
check(r.old && r.net.fp !== r.full.fp, 'a project saved without the choice opens unchanged (same Input ID); choosing it changes the Input ID');
check(near(r.shelf, 66.0, 1e-9) && r.leg && r.inp && r.rep === true, 'stem shelf with fill 66.0 kip; equivalent dead load only: none; input and Report: ' + JSON.stringify([r.shelf, r.leg, r.inp, r.rep]));
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
