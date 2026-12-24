#!/usr/bin/env node
// Abutment calculator: wind pressure on the substructure computed by AASHTO LRFD 10th Ed. Eq. 3.8.1.2.1-1 (ABWSP, 2026-12-22), a choice beside the
// entered pressure. New projects open on the computed pressure (ABNEW, 2026-12-23).
//   node tests/smoke/abutment-wind-pressure.mjs [file]
// K_Z is checked against the rounded values of Table C3.8.1.2.1-1 (the tool uses Eqs. 3.8.1.2.1-2 to -4). By hand, default project (end face
// 14 × 4.5 = 63 ft², centroid 10 ft above the footing base), V = 115 mph, exposure C, Z ≤ 33 ft, G = 1.0, C_D = 1.6:
//   K_Z = [2.5·ln(33/0.0984) + 7.35]²/478.4 = (14.5381 + 7.35)²/478.4 = 1.0014
//   Strength III p = 2.56e-6·115²·1.0014·1.6 = 0.05425 ksf, H_y = 3.418 kip; Strength V 2.56e-6·80²·1.6 = 0.026214 ksf, 1.6515 kip;
//   Service I 2.56e-6·70²·1.6 = 0.020070 ksf, 1.2644 kip (K_Z = G = 1.0 there, so not (V/V_III)² of Strength III).
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv.slice(2).find(a => !a.startsWith('--')) || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, tol) => isFinite(a) && Math.abs(a - b) <= tol;

const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const r = await o.p.evaluate(() => {
  const snap = () => JSON.stringify(window.LAST_R, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v), out = {};
  const maxHy = (ls, base) => LAST_R.permTables[ls].map((c, i) => Math.abs(c.Hy - base.permTables[ls][i].Hy)).reduce((a, b) => Math.max(a, b), 0);
  recalcAll(); const st0 = JSON.stringify(S), off = LAST_R; out.def = S.wsSub.mode; S.wsSub.on = 1; S.wsSub.mode = 'user'; recalcAll(); const st1 = JSON.stringify(S); out.user = { s: snap(), fp: LAST_R.fingerprint, p: LAST_R.wsSub.p };
  { const sv = JSON.parse(st1); ['mode', 'V', 'exp', 'Z', 'G', 'CD'].forEach(k => delete sv.wsSub[k]); S = abutMergeState(sv); migrate(); recalcAll(); out.old = snap() === out.user.s && S.wsSub.mode === 'user'; }
  // computed, no wind speed anywhere: flagged, the entered pressure used
  S = JSON.parse(st1); S.wsSub.mode = 'calc'; recalcAll(); out.noV = { w: WARNINGS.some(w => w.level === 'err' && /no Strength III wind speed/.test(w.msg)), p: LAST_R.wsSub.p };
  // own wind speed: the WS reactions keep their factors
  S.wsSub.V = 115; recalcAll(); out.own = { p3: LAST_R.wsSub.p, Hy: ['Strength III', 'Strength V', 'Service I', 'Strength I'].map(l => maxHy(l, off)), ws: LAST_R.LIMITS['Strength V'].WS, fp: LAST_R.fingerprint };
  buildInputs(); out.inpOwn = ['mode', 'V', 'exp', 'Z', 'G', 'CD'].every(k => document.querySelector(`[data-path="wsSub.${k}"]`)) && !document.querySelector('[data-path="wsSub.p"]');
  // the Strength III wind speed of panel I-8: the reactions scale by (V/V_III)², the substructure pressure does not
  S = JSON.parse(st0); S.factors.vWS3 = 115; recalcAll(); const off115 = LAST_R; S.wsSub.on = 1; S.wsSub.mode = 'calc'; S.wsSub.V = 90; recalcAll(); out.I8 = { V: LAST_R.wsSub.pc.V, Hy: ['Strength III', 'Strength V', 'Service I'].map(l => maxHy(l, off115)), ws: LAST_R.LIMITS['Strength V'].WS };
  out.Mt = LAST_R.groups.WSsub.Mt;
  renderTabContent('tab-loads'); { const el = document.querySelector('[data-cid="o-wssub"]'); out.txt = el.textContent; out.kt = el.querySelectorAll('.katex-error').length; }
  S.wsSub.mode = 'user'; recalcAll(); renderTabContent('tab-loads'); out.cmp = /For comparison/.test(document.querySelector('[data-cid="o-wssub"]').textContent);
  S.wsSub.mode = 'calc'; recalcAll(); try { out.rep = /3\.8\.1\.2\.1-1/.test(JSON.stringify(abrModel())); } catch (e) { out.rep = 'throws ' + e.message; }
  out.kz = {}; ['B', 'C', 'D'].forEach(e => { out.kz[e] = [20, 33, 40, 50, 60, 80, 100, 200, 300].map(z => wsKz(z, e)); });
  S = JSON.parse(st0); recalcAll(); out.back = snap() === JSON.stringify(off, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v);
  return out;
});
// Table C3.8.1.2.1-1, rounded values at Z = ≤ 33, 40, 50, 60, 80, 100, 200, 300 ft
const T = { B: [0.71, 0.75, 0.81, 0.85, 0.92, 0.98, 1.18, 1.30], C: [1.00, 1.05, 1.10, 1.14, 1.21, 1.27, 1.46, 1.57], D: [1.15, 1.20, 1.25, 1.29, 1.35, 1.41, 1.58, 1.68] };
for (const e of ['B', 'C', 'D']) check(near(r.kz[e][0], r.kz[e][1], 1e-12) && T[e].every((v, i) => near(r.kz[e][i + 1], v, 0.0055)), `K_Z exposure ${e}: Table C3.8.1.2.1-1 values, constant below 33 ft: ` + r.kz[e].map(x => x.toFixed(3)));
const Kz = (2.5 * Math.log(33 / 0.0984) + 7.35) ** 2 / 478.4, p3 = 2.56e-6 * 115 ** 2 * Kz * 1.6, p5 = 2.56e-6 * 6400 * 1.6, ps = 2.56e-6 * 4900 * 1.6;
check(near(Kz, 1.0014, 1e-4) && near(r.own.p3, p3, 1e-12) && near(p3, 0.05425, 1e-5), 'Strength III pressure 0.05425 ksf at 115 mph, exposure C: ' + r.own.p3);
check(near(r.own.Hy[0], p3 * 63, 1e-9) && near(r.own.Hy[1], p5 * 63, 1e-9) && near(r.own.Hy[2], ps * 63, 1e-9) && r.own.Hy[3] === 0 && near(r.own.Hy[1], 1.6515, 1e-4) && near(r.own.Hy[2], 1.2644, 1e-4), 'H_y on the abutment: Strength III 3.418, Strength V 1.6515, Service I 1.2644 kip, none at Strength I: ' + r.own.Hy);
check(r.own.ws === 1, 'the pressure\'s own wind speed leaves the WS reactions unscaled');
check(r.I8.V === 115 && [p3, p5, ps].every((p, i) => near(r.I8.Hy[i], p * 63, 1e-9)) && near(r.I8.ws, (80 / 115) ** 2, 1e-12) && near(r.Mt, p3 * 630, 1e-9), 'with V_III in panel I-8: that speed is used, the same substructure forces, the WS reactions × (80/115)²');
check(r.def === 'calc', 'a new project opens on the computed pressure');
check(r.noV.w && r.noV.p === 0.04, 'computed without a wind speed: flagged, the entered pressure used');
check(r.old && r.user.p === 0.04 && r.user.fp !== r.own.fp, 'a project saved with the entered pressure: identical results and Input ID');
check(/K_Z|KZ/.test(r.txt) && /0\.0542|0\.0543/.test(r.txt) && /3\.8\.1\.2\.3b/.test(r.txt) && !/3\.8\.1\.2\.4/.test(r.txt) && r.kt === 0 && r.cmp, 'Tab 1 §1.6c: worked, cited to 3.8.1.2.3b; the entered pressure is compared when V_III is known');
check(r.inpOwn && r.rep === true, 'inputs and the Report: ' + JSON.stringify([r.inpOwn, r.rep]));
check(r.back, 'off again: identical to the start');
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
