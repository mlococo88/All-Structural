#!/usr/bin/env node
// Abutment calculator: stem bar cut-off [5.10.8.1.2a] (ABCUT) and keeper block shear friction [5.7.4.3] (ABKEY), engineer decision 2026-12-08.
//   node tests/smoke/abutment-cutoff-keeper.mjs [file]   (default: abutment_calculator.html in this tree)
// Hand values (fixlog/abutment_calculator.md, ABCUT / ABKEY): default project, f'c = 4 ksi, f_y = 60 ksi, stem t = 4.5 ft, c_wall = 2 in, h_stem = 14 ft.
//   Cut-off, stem #9 @ 18 in (A_s = 0.6667 in²/ft), 50 % cut at z_c = 8 ft: A_s,r = 0.3333 in²/ft, d = 54 − 2 − 0.564 = 51.436 in, a = 0.4902 in,
//     φM_n,r = 0.9(0.3333)(60)(51.436 − 0.2451)/12 = 76.786 kip-ft/ft (constant: no batter); z_t = 3.0628 ft (M_u(z_t) = 76.786, Strength I);
//     ℓ_ext = max(51.436, 15·1.128 = 16.92, 168/20 = 8.40) = 51.436 in; z_req = 3.0628 + 4.2863 = 7.3491 ft; ℓ_d = 39.128 in (3.2607 ft);
//     D/C = 7.3491/8 = 0.9186; continuing bars 39.128/(12(14 − 3.0628)) = 0.2981; 50 % / 50 % = 1.000;
//     min. steel at z_c: M_cr = 0.67(1.6)(0.48)(5832)/12 = 250.08, M_u(8) = 39.323, M_u,min = 1.33·39.323 = 52.300, D/C = 52.300/76.786 = 0.6811.
//   Default bars #9 @ 9 in: the continuing half suffices everywhere (z_t = 0), z_req = max(51.436/12, 39.128/12) = 4.2863 ft, D/C at z_c = 8 ft: 0.5358.
//   Keeper (defaults since ABKEYDEF: 18 × 24 in, 6 #5, roughened, 1 block): A_cv = 432 in², A_vf = 1.86 in², V_ni = 0.24(432) + 1.0(1.86·60) = 215.28 kip,
//     cap min(0.25·4·432, 1.5·432) = 432; φ = 0.90 (strength) 193.752 kip, φ = 1.0 (Extreme Event I, ABKEYPHI [1.3.2.1]) 215.28 kip;
//     strength transverse V = 6·2.5 + 6·1.0 = 21 kip (Strength V); minimum connection force, Zone 1, A_s = 0.15: 0.25(510 + 72) = 145.5 kip
//     governs (145.5/1.0 > 21/0.90): D/C = 145.5/215.28 = 0.6759; with Extreme Event I on: EQ_sup,t = 0.15·582 = 87.3 kip (connection force still governs).
//   Old default block (12 × 24 in, 4 #5): V_ni = 143.52 kip; connection force with φ = 1.0: D/C = 145.5/143.52 = 1.0138 (was 145.5/129.168 = 1.1264 with φ = 0.90);
//     an entered 150 kip (strength, φ = 0.90): D/C = 150/129.168 = 1.1613.
//   Off (the default) and an old save without the inputs: LAST_R identical.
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
  const dash = id => { const d = LAST_R.dash.find(x => x.id === id); return d ? d.dc : NaN; };
  const out = {};
  recalcAll(); out.base = snap();
  const sv = JSON.parse(JSON.stringify(S)); delete sv.stemCut; delete sv.keeper; S = abutMergeState(sv); migrate(); recalcAll(); out.old = snap();
  out.oldHas = !!(S.stemCut && S.keeper && !S.stemCut.on && !S.keeper.on);
  S.stemCut.on = 1; S.stemCut.frac = 50; S.stemCut.zc = 8; recalcAll(); let C = LAST_R.stemCut;
  out.d9 = { zt: C.zt, zReq: C.zReq, dc: dash('stemCut') }; out.stemSame = LAST_R.stemDem.Mu;
  S.reinf.stem.sp = 18; recalcAll(); C = LAST_R.stemCut;
  out.c = { zt: C.zt, phiT: C.capT.phiMn, muT: C.muT.Mu, ext: C.ext, zReq: C.zReq, ld: C.ld, dc: dash('stemCut'), cont: dash('stemCutCont'), frac: dash('stemCutFrac'), min: dash('stemCutMin'), Mcr: C.Mcr, muC: C.muC.Mu };
  renderTabContent('tab-struct'); out.c.panel = !!document.querySelector('[data-cid="o-str-stemcut"]');
  S.stemCut.zc = 0; recalcAll(); out.c.noZc = [dash('stemCut'), LAST_R.dash.find(x => x.id === 'stemCut').txt];
  S.reinf.stem.sp = 9; S.stemCut.on = 0; S.stemCut.zc = 8;
  out.kDef = [S.keeper.b, S.keeper.L, S.keeper.bar, S.keeper.n];
  S.keeper.on = 1; recalcAll(); let K = LAST_R.keeper;
  out.k = { Acv: K.Acv, Avf: K.Avf, Vraw: K.Vraw, Vcap: K.Vcap, phiVn: K.phiVn, phiK: K.phiK, phiS: K.phiVnS, phiE: K.phiVnE, str: K.str.V, strLs: K.str.ls, fC: K.fC, gov: K.gov, Vu: K.Vu, dc: dash('keeper'), min: dash('keeperMin') };
  S.keeper.b = 12; S.keeper.n = 4; recalcAll(); K = LAST_R.keeper; out.kOld = { Vraw: K.Vraw, gov: K.gov, phiK: K.phiK, dc: dash('keeper') };
  S.keeper.Vu = 150; recalcAll(); K = LAST_R.keeper; out.kEnt = { gov: K.gov, phiK: K.phiK, dc: dash('keeper') };
  S.keeper.Vu = 0; S.keeper.b = 18; S.keeper.n = 6;
  S.seismic.on = true; recalcAll(); K = LAST_R.keeper; out.k.ee = K.eeT; out.k.govEE = K.gov;
  renderTabContent('tab-struct'); out.k.panel = !!document.querySelector('[data-cid="o-str-keeper"]');
  S.stemCut.on = 1; buildInputs(); recalcAll(); out.inputs = !!document.querySelector('[data-path="stemCut.zc"]') && !!document.querySelector('[data-path="keeper.prep"]');
  try { const M = JSON.stringify(abrModel()); out.report = M.includes('5.2c') && M.includes('5.6b'); } catch (e) { out.report = 'throws: ' + e.message; }
  S.seismic.on = false; S.stemCut.on = 0; S.keeper.on = 0; buildInputs(); recalcAll(); out.back = snap();
  return out;
});
check(r.old === r.base, 'an old save without the new inputs loads with identical results (LAST_R JSON)');
check(r.oldHas, 'migrate adds stemCut / keeper, both off');
check(r.back === r.base, 'turning the options off again gives identical results');
check(near(r.d9.zt, 0, 1e-12) && near(r.d9.zReq, 4.286333, 1e-5) && near(r.d9.dc, 0.535792, 1e-5), '#9 @ 9: z_t = 0, z_req = 4.2863 ft, D/C 0.5358: ' + JSON.stringify(r.d9));
check(near(r.c.phiT, 76.78635, 1e-4) && near(r.c.muT, r.c.phiT, 1e-6), 'φM_n,r = 76.786 kip-ft/ft = M_u(z_t)');
check(near(r.c.zt, 3.0628, 5e-4), 'z_t = 3.0628 ft: ' + r.c.zt);
check(near(r.c.ext, 51.436, 1e-9) && near(r.c.ld, 39.128, 1e-3) && near(r.c.zReq, 7.3491, 5e-4), 'ℓ_ext = 51.436 in, ℓ_d = 39.128 in, z_req = 7.3491 ft');
check(near(r.c.dc, 0.9186, 5e-4) && near(r.c.cont, 0.2981, 5e-4) && near(r.c.frac, 1, 1e-12) && near(r.c.min, 0.6811, 5e-4), 'D/C: location 0.9186, continuing 0.2981, share 1.000, min. steel 0.6811: ' + [r.c.dc, r.c.cont, r.c.frac, r.c.min]);
check(near(r.c.Mcr, 250.076, 1e-2) && near(r.c.muC, 39.323, 1e-3), 'M_cr(z_c) = 250.08, M_u(z_c) = 39.323');
check(r.c.panel, 'Tab 5 §5.2c shown');
check(r.c.noZc[0] === Infinity && /not entered/.test(r.c.noZc[1]), 'z_c not entered: FAIL row');
check(near(r.stemSame, 112.0618, 5e-4), 'stem design at the base unchanged by the cut-off (M_u 112.0618)');
check(JSON.stringify(r.kDef) === JSON.stringify([18, 24, '5', 6]), 'default keeper 18 × 24 in, 6 #5: ' + JSON.stringify(r.kDef));
check(near(r.k.Acv, 432, 1e-9) && near(r.k.Avf, 1.86, 1e-9) && near(r.k.Vraw, 215.28, 1e-9) && near(r.k.Vcap, 432, 1e-9) && near(r.k.phiS, 193.752, 1e-9) && near(r.k.phiE, 215.28, 1e-9), 'keeper: A_cv 432, A_vf 1.86, V_ni 215.28, cap 432, φV_ni 193.752 (0.90) / 215.28 (1.0)');
check(near(r.k.str, 21, 1e-9) && r.k.strLs === 'Strength V', 'strength transverse force 21 kip (Strength V)');
check(near(r.k.fC, 145.5, 1e-9) && r.k.gov === 'conn' && r.k.phiK === 1 && near(r.k.phiVn, 215.28, 1e-9) && near(r.k.dc, 145.5 / 215.28, 1e-9), 'connection force 145.5 kip governs with φ = 1.0, D/C 0.6759 (passes): ' + r.k.dc);
check(near(r.k.min, 0.36 / 1.86, 1e-9), 'minimum interface steel 0.36 / 1.86');
check(near(r.kOld.Vraw, 143.52, 1e-9) && r.kOld.gov === 'conn' && r.kOld.phiK === 1 && near(r.kOld.dc, 145.5 / 143.52, 1e-9), 'old block 12 × 24 in, 4 #5: D/C 145.5/143.52 = 1.0138 (was 1.1264 with φ = 0.90): ' + r.kOld.dc);
check(r.kEnt.gov === 'ent' && near(r.kEnt.phiK, 0.9, 1e-12) && near(r.kEnt.dc, 150 / 129.168, 1e-9), 'entered 150 kip: strength φ = 0.90, D/C 1.1613: ' + r.kEnt.dc);
check(near(r.k.ee, 87.3, 1e-9) && r.k.govEE === 'conn', 'Extreme Event I: EQ_sup,t = 87.3 kip');
check(r.k.panel, 'Tab 5 §5.6b shown');
check(r.inputs, 'panels I-9 / I-10 show the new inputs when on');
check(r.report === true, 'the Report carries §5.2c and §5.6b: ' + r.report);
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
