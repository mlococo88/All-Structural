#!/usr/bin/env node
// Abutment calculator: bearing friction FR = μ·(DC + DW) (ABFR) and wind on the substructure (ABWSS), engineer decision 2026-12-08.
//   node tests/smoke/abutment-fr-ws-sub.mjs [file]   (default: abutment_calculator.html in this tree)
// Hand values (fixlog/abutment_calculator.md, ABFR / ABWSS): default project (6 girders, DC 85 and DW 12 kip each, z_seat = t_f + h_stem = 17 ft,
// L_ab = 44 ft, h_stem = 14 ft, t_st = t_sb = 4.5 ft, t_f = 3 ft).
//   FR: dimpled lubricated PTFE, −13 °F, p = 2.0 ksi -> μ = 0.04 (T.14.7.2.5-1); FR = 0.04·(510 + 72) = 23.28 kip, M_h = 23.28·17 = 395.76 kip-ft;
//       3.88 kip per girder; stem M_u (Strength I) 112.0618 -> 112.0618 + 23.28/44·14 = 119.4691 kip-ft/ft; eccentricity D/C 0.6420 -> 0.6953.
//       μ interpolation: filled PTFE −49 °F (saved key "-40") at 1.5 ksi = 0.55 + 0.5(0.45 − 0.55) = 0.500; dimpled 68 °F at 2.5 ksi = 0.0225; entered μ used as is.
//       ABPTFE (10th Ed. Table 14.7.2.5-1 rows for woven PTFE): −13 °F at 2.0 ksi 0.13 (was 0.09); −49 °F at 0.5 ksi 0.20 (was 0.14);
//       −13 °F at 1.5 ksi = 0.18 + 0.5(0.13 − 0.18) = 0.155 (was 0.095); the temperature list reads 68, −13, −49 °F.
//   WS on the substructure: p = 0.040 ksf, h_exp = h_stem = 14 ft: A = 14·4.5 = 63 ft², z = 3 + 7 = 10 ft; H_y = 2.52 kip, M_t = 25.2 kip-ft;
//       Strength III largest |H_y| = 6·2.5 (WS reactions) + 2.52 = 17.52 kip.
//   Off (the default) and an old save without the new inputs: LAST_R identical to the base (Input ID unchanged).
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv.slice(2).find(a => !a.startsWith('--')) || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, tol) => isFinite(a) && Math.abs(a - b) <= tol;

const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const r = await o.p.evaluate(() => {
  const snap = () => JSON.stringify(window.LAST_R, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v);
  const dc = id => { const d = window.LAST_R.dash.find(x => x.id === id); return d ? d.dc : NaN; };
  const out = {};
  recalcAll(); out.base = snap(); out.mu0 = LAST_R.stemDem.Mu; out.ecc0 = dc('ecc'); out.fp0 = LAST_R.fingerprint;
  // an old save: no frCalc / wsSub
  const sv = JSON.parse(JSON.stringify(S)); delete sv.frCalc; delete sv.wsSub; S = abutMergeState(sv); migrate(); recalcAll();
  out.old = snap(); out.oldHas = !!(S.frCalc && S.wsSub && !S.frCalc.on && !S.wsSub.on);
  S.frCalc.on = 1; recalcAll(); let R = LAST_R;
  out.fr = { mu: R.frCalc.mu, H: R.frCalc.H, Mh: R.groups.FR.Mh, perG: R.frCalc.perG[0], Mu: R.stemDem.Mu, ecc: dc('ecc'), fp: R.fingerprint,
    lbl: R.permTables['Strength I'][0].lbl, rev: R.permTables['Strength I'].some(x => x.perm.rev) };
  renderTabContent('tab-loads'); out.fr.panel = !!document.querySelector('[data-cid="o-cefr"]');
  S.frCalc.type = 'filled'; S.frCalc.temp = '-40'; S.frCalc.p = 1.5; recalcAll(); out.muF = LAST_R.frCalc.mu;
  S.frCalc.type = 'dimpled'; S.frCalc.temp = '68'; S.frCalc.p = 2.5; recalcAll(); out.muD = LAST_R.frCalc.mu;
  S.frCalc.type = 'woven'; S.frCalc.temp = '-13'; S.frCalc.p = 2.0; recalcAll(); out.muW = [LAST_R.frCalc.mu];
  S.frCalc.p = 1.5; recalcAll(); out.muW.push(LAST_R.frCalc.mu);
  S.frCalc.temp = '-40'; S.frCalc.p = 0.5; recalcAll(); out.muW.push(LAST_R.frCalc.mu);
  buildInputs(); { const sel = document.querySelector('[data-path="frCalc.temp"]'); out.tLbl = sel ? [...sel.options].map(x => x.textContent.trim()) : null; }
  renderTabContent('tab-loads'); out.tEq = (document.querySelector('[data-cid="o-cefr"]') || {}).textContent || '';
  S.frCalc.type = 'user'; S.frCalc.mu = 0.06; recalcAll(); out.muU = LAST_R.frCalc.mu;
  S.frCalc = { on: 0, type: 'dimpled', temp: '-13', p: 2.0, mu: 0.06 };
  S.wsSub.on = 1; recalcAll(); R = LAST_R;
  out.ws = { Hy: R.wsSub.Hy, Mt: R.wsSub.Mt, A: R.wsSub.A, z: R.wsSub.z, s3: R.permTables['Strength III'].reduce((b, x) => Math.max(b, Math.abs(x.Hy)), 0),
    s1: R.permTables['Strength I'].reduce((b, x) => Math.max(b, Math.abs(x.Hy)), 0) };
  renderTabContent('tab-loads'); out.ws.panel = !!document.querySelector('[data-cid="o-wssub"]');
  S.frCalc.on = 1; buildInputs(); recalcAll(); out.inputs = !!document.querySelector('[data-path="frCalc.type"]') && !!document.querySelector('[data-path="wsSub.p"]');
  try { const M = abrModel(); out.report = JSON.stringify(M).includes('1.6c'); } catch (e) { out.report = 'throws: ' + e.message; }
  S.frCalc.on = 0; S.wsSub.on = 0; buildInputs(); recalcAll(); out.back = snap();
  return out;
});
check(r.old === r.base, 'an old save without the new inputs loads with identical results (LAST_R JSON)');
check(r.oldHas, 'migrate adds frCalc / wsSub, both off');
check(r.back === r.base, 'turning both options off again gives identical results');
check(near(r.fr.mu, 0.04, 1e-12) && near(r.fr.H, 23.28, 1e-9) && near(r.fr.Mh, 395.76, 1e-9), 'FR = 0.04·(510 + 72) = 23.28 kip, M_h = 395.76 kip-ft: ' + JSON.stringify([r.fr.mu, r.fr.H, r.fr.Mh]));
check(near(r.fr.perG, 3.88, 1e-9), 'FR per girder 3.88 kip');
check(near(r.mu0, 112.0618, 5e-4) && near(r.fr.Mu, r.mu0 + 23.28 / 44 * 14, 1e-9) && near(r.fr.Mu, 119.4691, 5e-4), 'stem M_u 112.0618 -> 119.4691 kip-ft/ft: ' + r.mu0 + ' -> ' + r.fr.Mu);
check(near(r.ecc0, 0.6420, 5e-4) && near(r.fr.ecc, 0.6953, 5e-4), 'eccentricity D/C 0.6420 -> 0.6953: ' + r.ecc0 + ' -> ' + r.fr.ecc);
check(/1\.00·FR/.test(r.fr.lbl) && r.fr.rev, 'FR in the label (1.00·FR) and reversed permutations present');
check(r.fr.fp !== r.fp0, 'Input ID changes with FR on');
check(r.fr.panel, 'Tab 1 §1.6b shows the computed FR');
check(near(r.muF, 0.5, 1e-12) && near(r.muD, 0.0225, 1e-12) && near(r.muU, 0.06, 1e-12), 'μ: filled −49 °F 1.5 ksi 0.500, dimpled 68 °F 2.5 ksi 0.0225, entered 0.06: ' + [r.muF, r.muD, r.muU]);
check(near(r.muW[0], 0.13, 1e-12) && near(r.muW[1], 0.155, 1e-12) && near(r.muW[2], 0.20, 1e-12), 'μ woven (T.14.7.2.5-1, 10th Ed.): −13 °F 2.0 ksi 0.13, 1.5 ksi 0.155, −49 °F 0.5 ksi 0.20: ' + r.muW);
check(JSON.stringify(r.tLbl) === JSON.stringify(['68 °F', '−13 °F', '−49 °F']), 'temperature list 68, −13, −49 °F: ' + JSON.stringify(r.tLbl));
check(/-49|−49/.test(r.tEq) && !/-40|−40/.test(r.tEq), 'Tab 1 §1.6b shows T = −49 °F for the coldest row');
check(near(r.ws.Hy, 2.52, 1e-9) && near(r.ws.Mt, 25.2, 1e-9) && near(r.ws.A, 63, 1e-9) && near(r.ws.z, 10, 1e-9), 'WS sub: A = 63 ft², H_y = 2.52 kip, M_t = 25.2 kip-ft at 10 ft');
check(near(r.ws.s3, 17.52, 1e-9), 'Strength III largest |H_y| = 15 + 2.52 = 17.52 kip: ' + r.ws.s3);
check(near(r.ws.s1, 0, 1e-9), 'Strength I: no wind (|H_y| = 0)');
check(r.ws.panel, 'Tab 1 §1.6c shown');
check(r.inputs, 'panels I-10 / I-8 show the new inputs when on');
check(r.report === true, 'the Report carries §1.6c (calculation by tab): ' + r.report);
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
