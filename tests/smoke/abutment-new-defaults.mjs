#!/usr/bin/env node
// Abutment calculator: defaults of a NEW project (ABNEW, 2026-12-23; engineer 2026-12-23: "make the new defaults"). A saved project keeps its own choices.
//   node tests/smoke/abutment-new-defaults.mjs [file]
//   1 FR from the factored reaction (14.6.3.1): Strength I P_u = 1.25(510) + 1.50(72) + 1.75(420) = 1480.5 kip, FR = 0.04 x 1480.5 = 59.22 kip (unfactored 0.04 x 582 = 23.28)
//   2 soil over the heel less the approach slab's volume: 0.120 x 1.25 ft x 5 ft x 44 ft = 33.0 kip: EV 501.6 -> 468.6 kip
//   3 wind on the substructure from the wind speed (Eq. 3.8.1.2.1-1): V = 115 mph, exposure C, Z <= 33 ft: 2.56e-6 (115)^2 (1.0014)(1.0)(1.6) = 0.05425 ksf, x 63 ft2 = 3.418 kip (0.040 ksf: 2.520 kip)
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv.slice(2).find(a => !a.startsWith('--')) || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t) => typeof a === 'number' && Math.abs(a - b) <= t;
const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const r = await o.p.evaluate(() => {
  const snap = () => JSON.stringify(window.LAST_R, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v), out = {};
  const NEW = () => { S = defaultState(); seedExampleReactions(); migrate(); };
  const open = o => { S = abutMergeState(JSON.parse(JSON.stringify(o))); migrate(); recalcAll(); };
  out.fresh = [S.frCalc.basis, S.wsSub.mode, S.apSlab.evNet, S.frCalc.on, S.wsSub.on, S.apSlab.on];   // the project a new page opens with
  NEW(); out.reset = [S.frCalc.basis, S.wsSub.mode, S.apSlab.evNet]; recalcAll(); out.off = snap(); out.offId = LAST_R.fingerprint;
  // options off: the choices change nothing (the Input ID included)
  S.frCalc.basis = 'unf'; S.wsSub.mode = 'user'; S.apSlab.evNet = false; recalcAll(); out.offOld = snap();
  NEW(); S.frCalc.on = 1; recalcAll(); out.fr = { Pu: LAST_R.frCalc.cmp['Strength I'].Pu, H: Math.max(...LAST_R.permTables['Strength I'].map(c => c.gset.FR * LAST_R.groups.FR.Hx)), un: LAST_R.groups.FR.Hx };
  NEW(); S.apSlab.on = true; recalcAll(); out.ev = { net: LAST_R.EV.net, W: LAST_R.EV.W, ov: LAST_R.EV.ov.W };
  NEW(); S.wsSub.on = 1; recalcAll(); out.noV = WARNINGS.filter(w => w.level === 'err' && /no Strength III wind speed/.test(w.msg)).map(w => w.msg);
  S.wsSub.V = 115; recalcAll(); out.ws = { p: LAST_R.wsSub.p, Hy: LAST_R.wsSub.Hy, err: WARNINGS.some(w => /no Strength III wind speed/.test(w.msg)) };
  buildInputs(); out.lbl = ['wsSub.mode', 'frCalc.basis'].map(k => { if (k === 'frCalc.basis') { S.frCalc.on = 1; buildInputs(); } const e = document.querySelector(`[data-path="${k}"]`); return e ? e.options[0].textContent : ''; });
  // saved projects: every option on, saved with the old choices, then without the fields (a file older than the choices)
  NEW(); S.frCalc.on = 1; S.wsSub.on = 1; S.apSlab.on = true; S.frCalc.basis = 'unf'; S.wsSub.mode = 'user'; S.apSlab.evNet = false; recalcAll(); const old = JSON.parse(JSON.stringify(S)), want = snap();
  open(old); out.saved = snap() === want && S.frCalc.basis === 'unf' && S.wsSub.mode === 'user' && S.apSlab.evNet === false;
  const older = JSON.parse(JSON.stringify(old)); delete older.frCalc.basis; ['mode', 'V', 'exp', 'Z', 'G', 'CD'].forEach(k => delete older.wsSub[k]); delete older.apSlab.evNet; open(older); out.older = snap() === want;
  const none = JSON.parse(JSON.stringify(old)); delete none.frCalc; delete none.wsSub; delete none.apSlab; open(none); out.none = [S.frCalc.on, S.frCalc.basis, S.wsSub.on, S.wsSub.mode, S.apSlab.on, S.apSlab.evNet];
  // a project saved with the new choices opens with them
  NEW(); S.frCalc.on = 1; S.apSlab.on = true; S.wsSub.on = 1; S.wsSub.V = 115; recalcAll(); const nw = JSON.parse(JSON.stringify(S)), w2 = snap(); open(nw); out.newSaved = snap() === w2 && w2 !== want;
  for (const t of ['tab-loads']) { S.ui.tab = t; recalcAll(); activateTab(t); out.txt = document.getElementById(t).textContent; out.ke = document.getElementById(t).querySelectorAll('.katex-error').length; }
  return out;
});
check(JSON.stringify(r.fresh) === '["fac","calc",true,0,0,false]' && JSON.stringify(r.reset) === '["fac","calc",true]', 'new page and Reset: FR factored, wind computed, slab volume deducted; the three options stay off: ' + JSON.stringify(r.fresh));
check(r.off === r.offOld, 'options off: results and Input ID do not depend on the choices');
check(near(r.fr.Pu, 1.25 * 510 + 1.5 * 72 + 1.75 * 420, 1e-9) && near(r.fr.H, 59.22, 1e-6) && near(r.fr.un, 23.28, 1e-9), `FR on: Strength I 0.04 x 1480.5 = ${r.fr.H.toFixed(2)} kip (unfactored ${r.fr.un.toFixed(2)})`);
check(r.ev.net === true && near(r.ev.ov, 0.12 * 1.25 * 5 * 44, 1e-9) && near(r.ev.W, 501.6 - 33, 1e-9), `approach slab on: EV = 501.6 - ${r.ev.ov.toFixed(1)} = ${r.ev.W.toFixed(1)} kip`);
check(r.noV.length === 1 && /Enter V/.test(r.noV[0]) && /0\.040 ksf/.test(r.noV[0]), 'wind on, no wind speed yet: input error, 0.040 ksf until V is entered');
{ const Kz = (2.5 * Math.log(33 / 0.0984) + 7.35) ** 2 / 478.4, p = 2.56e-6 * 115 ** 2 * Kz * 1.6; check(near(r.ws.p, p, 1e-12) && near(r.ws.Hy, p * 63, 1e-9) && !r.ws.err, `V = 115 mph: p = ${r.ws.p.toFixed(5)} ksf, H_y = ${r.ws.Hy.toFixed(3)} kip (0.040 ksf: 2.520 kip)`); }
check(r.lbl.every(t => /\(default\)/.test(t)), 'the panels name the default: ' + r.lbl.join(' | '));
check(r.saved && r.older, 'a saved project keeps the unfactored FR, the entered pressure and the full soil height: identical results and Input ID, also when saved before the choices existed');
check(JSON.stringify(r.none) === '[0,"unf",0,"user",false,false]', 'a project saved before the options existed: off, with the old choices: ' + JSON.stringify(r.none));
check(r.newSaved, 'a project saved with the new choices opens with them');
check(/The factored basis is used/.test(r.txt) && /is deducted/.test(r.txt) && r.ke === 0, 'Tab 1 states the choices in use');
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
