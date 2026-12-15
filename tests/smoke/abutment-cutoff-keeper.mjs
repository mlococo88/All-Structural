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
//   AB-4 (engineer decision 2026-12-13), the block's flexure and bar development, default keeper, h = 12 in, force at the top (a_h = 12), seat embedment 18 in,
//     hooked both ends, clear cover 2 in, n_T = 6/2 = 3: d = 24 − 2 − 0.3125 = 21.6875 in, A_s = 0.93 in², a = 0.93(60)/(0.85·4·18) = 0.9118 in,
//     c = 1.0727, ε_t = 0.0577 → φ 0.90; M_n = 0.93(60)(21.6875 − 0.4559)/12 = 98.727 kip-ft; connection force 145.5 kip (φ 1.0) governs:
//     M_u = 145.5(12)/12 = 145.5 kip-ft, D/C = 1.4738 (FAILS); a_h = 6 in: 72.75, D/C 0.7369. Min. steel: M_cr = 0.67(1.6)(0.48)(18·24²/6)/12
//     = 74.097, 1.33M_u,str = 1.33(21) = 27.93 governs, D/C = 27.93/(0.9·98.727) = 0.3143.
//     Development: c_b = min(2.3125, 6.6875/2) = 2.3125, λ_rc = 0.625/2.3125 → 0.3 (min), λ_cf 1.0; ℓ_db = 0.17(0.625)(60/(1.97·4^0.25))² = 49.280,
//     ℓ_d = max(12, 14.784) = 14.784 in; hook R_h = 3.75/2 + 0.3125 = 2.1875, ν 0.65, F_h = 0.625(2.1875)(0.65)(4) = 3.5547 kip,
//     ℓ_db = 0.17(0.625)((60 − 11.467)/2.786)² = 32.244, ℓ_dh = 32.244(0.3) + 2.1875 + 0.3125 = 12.173 in; block h − c = 10 in: D/C 1.2173 (FAILS);
//     seat 18 in: 0.6763. h = 18 in: block 16 in, D/C 0.7608. Without h / embedment: no new dashboard rows, two notes.
//   New-project defaults (engineer decision 2026-12-08, the default keeper opens passing): h = 15 in, a_h = 6 in, seat embedment 18 in:
//     flexure 72.75/98.727 = 0.7369, min. steel 13.965/88.854 = 0.1572, block 12.173/13 = 0.9364, seat 0.6763, shear friction 0.6759 (all pass).
//     A keeper saved before AB-4 (no h key) opens with h = a_h = embedment = 0 (not entered): no new rows, results unchanged.
//   ABCORB (engineer decision 2026-12-15, information only): corbel rule A_s ≥ (2/3)A_vf + A_n [Eq. 5.8.4.2.2-5], new-project keeper: governing
//     connection force V_u/φ = 145.5/1.0 kip; A_vf = (145.5 − 0.24·432)/(1.0·60) = 41.82/60 = 0.6970 in² (> 0.05·432/60 = 0.36); A_n = 0 (no tension
//     across the interface); A_s,req = (2/3)(0.6970) = 0.4647 in² ≤ A_s,prov = 3(0.31) = 0.93 in²: satisfied; a_v = 6 in < d = 21.6875 in.
//     n_T = 1: 0.31 in² < 0.4647, "not satisfied (information only)", no dashboard row or warning, keeper D/C unchanged.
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
  out.newDef = [S.keeper.h, S.keeper.ha, S.keeper.emb, dash('keeperFlex'), dash('keeperFlexMin'), dash('keeperDevB'), dash('keeperDevS'), dash('keeper')];
  { const C = LAST_R.keeper.corbel, sn = () => JSON.stringify([LAST_R.dash.map(d => [d.id, d.dc, d.pass, d.txt]), WARNINGS.map(w => w.msg)]);
    out.corb = { vReq: C.vReq, AvfStr: C.AvfStr, AvfReq: C.AvfReq, An: C.An, AsReq: C.AsReq, AsProv: C.AsProv, ok: C.ok, isCorbel: C.isCorbel, aV: C.aV, d: C.d,
      noRow: !LAST_R.dash.some(d => /corb/i.test(d.id + ' ' + d.name)) && !WARNINGS.some(w => /corbel|5\.8\.4/i.test(w.msg)),
      panel: /Corbel rule[\s\S]*satisfied \(information only, not a design check\)/.test(document.querySelector('[data-cid="o-str-keeper"]').innerText) };
    try { const M = JSON.stringify(abrModel()); out.corb.report = M.includes('Keeper block: corbel primary tension steel (information only, not a design check)') && M.includes('satisfied (information only, not a design check)'); } catch (e) { out.corb.report = 'throws: ' + e.message; }
    out.corb.ke = document.querySelectorAll('#tab-struct [data-cid="o-str-keeper"] .katex-error').length;
    activateTab('tab-rpt'); out.corb.rpt = /corbel primary tension steel/.test(document.getElementById('tab-rpt').textContent); out.corb.rke = document.querySelectorAll('#tab-rpt .katex-error').length; activateTab('tab-struct');
    const before = sn(); S.keeper.nT = 1; recalcAll(); const C1 = LAST_R.keeper.corbel; renderTabContent('tab-struct');
    out.corb1 = { AsProv: C1.AsProv, ok: C1.ok, noRow: !LAST_R.dash.some(d => /corb/i.test(d.id + ' ' + d.name)) && !WARNINGS.some(w => /corbel|5\.8\.4/i.test(w.msg)),
      panel: /not satisfied \(information only, not a design check\)/.test(document.querySelector('[data-cid="o-str-keeper"]').innerText),
      keeperDc: dash('keeper') };
    S.keeper.nT = 0; recalcAll(); out.corb.same = sn() === before; }
  { const sv = JSON.parse(JSON.stringify(S)); ['h', 'ha', 'nT', 'cov', 'endB', 'emb', 'endS'].forEach(k => delete sv.keeper[k]); S = abutMergeState(sv); migrate(); recalcAll();
    out.oldKeeper = [S.keeper.h, S.keeper.ha, S.keeper.emb, S.keeper.cov, S.keeper.endB]; }
  out.ab4none = LAST_R.dash.filter(d => /^keeper(Flex|Dev)/.test(d.id)).length;
  S.keeper.h = 12; S.keeper.emb = 18; S.seismic.on = false; recalcAll(); K = LAST_R.keeper;
  out.ab4 = { d: K.flex.dK, a: K.flex.aK, phi: K.flex.phiF, Mn: K.flex.Mn, gov: K.flex.gov.k, Mu: K.flex.gov.Mu, flex: dash('keeperFlex'), min: dash('keeperFlexMin'), Mcr: K.flex.Mcr,
    lamRc: K.dev.lamRc, ldS: K.dev.ldS, Fh: K.dev.Fh, ldh: K.dev.ldh, devB: dash('keeperDevB'), devS: dash('keeperDevS') };
  S.keeper.ha = 6; recalcAll(); out.ab4.flex6 = dash('keeperFlex'); S.keeper.ha = 0; S.keeper.h = 18; recalcAll(); out.ab4.devB18 = dash('keeperDevB');
  renderTabContent('tab-struct'); out.ab4.panel = /Keeper block flexure/.test(document.querySelector('[data-cid="o-str-keeper"]').innerText);
  try { const M = JSON.stringify(abrModel()); out.ab4.report = M.includes('Keeper block: flexure at the seat') && M.includes('Keeper block: development'); } catch (e) { out.ab4.report = 'throws: ' + e.message; }
  S.keeper.h = 0; S.keeper.emb = 0; S.seismic.on = true;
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
{ const a = r.ab4, n = r.newDef; check(n[0] === 15 && n[1] === 6 && n[2] === 18 && near(n[3], 72.75 / 98.72702, 1e-5) && near(n[4], 13.965 / (0.9 * 98.72702), 1e-5) && near(n[5], 12.17312 / 13, 1e-4) && near(n[6], 12.17312 / 18, 1e-4) && near(n[7], 145.5 / 215.28, 1e-9) && n.slice(3).every(x => x <= 1),
    'AB-4: new-project keeper h 15, a_h 6, embedment 18 in opens passing: ' + JSON.stringify(n));
  check(JSON.stringify(r.oldKeeper) === JSON.stringify([0, 0, 0, 2, 'hook']), 'AB-4: a keeper saved before AB-4 opens with h, a_h, embedment not entered: ' + JSON.stringify(r.oldKeeper));
  check(r.ab4none === 0, 'AB-4: no flexure / development rows until h and the embedment are entered');
  check(near(a.d, 21.6875, 1e-9) && near(a.a, 0.911765, 1e-5) && a.phi === 0.9 && near(a.Mn, 98.72702, 1e-4), 'AB-4 flexure: d 21.6875, a 0.9118, φ 0.90, M_n 98.727 kip-ft: ' + JSON.stringify([a.d, a.a, a.phi, a.Mn]));
  check(a.gov === 'conn' && near(a.Mu, 145.5, 1e-9) && near(a.flex, 145.5 / 98.72702, 1e-5) && near(a.flex6, 72.75 / 98.72702, 1e-5), 'AB-4: connection force at a_h = 12 in, D/C 1.4738 (fails); a_h = 6 in 0.7369: ' + [a.flex, a.flex6]);
  check(near(a.Mcr, 74.09664, 1e-4) && near(a.min, 27.93 / (0.9 * 98.72702), 1e-5), 'AB-4 min. steel: M_cr 74.097, 1.33·21 = 27.93, D/C 0.3143');
  check(near(a.lamRc, 0.3, 1e-12) && near(a.ldS, 14.78394, 1e-4) && near(a.Fh, 3.5546875, 1e-9) && near(a.ldh, 12.17312, 1e-4), 'AB-4 development: λ_rc 0.3, ℓ_d 14.784, F_h 3.5547, ℓ_dh 12.173 in');
  check(near(a.devB, 12.17312 / 10, 1e-4) && near(a.devS, 12.17312 / 18, 1e-4) && near(a.devB18, 12.17312 / 16, 1e-4), 'AB-4: block 10 in D/C 1.2173 (fails), seat 18 in 0.6763, h = 18 in block 0.7608');
  check(a.panel === true && a.report === true, 'AB-4: worked on Tab 5 §5.6b and in the Report'); }
{ const c = r.corb, c1 = r.corb1;
  check(near(c.vReq, 145.5, 1e-9) && near(c.AvfStr, (145.5 - 0.24 * 432) / (1.0 * 60), 1e-9) && near(c.AvfStr, 0.697, 1e-9) && near(c.AvfReq, 0.697, 1e-9) && c.An === 0,
    'ABCORB: V_u/φ 145.5 kip, A_vf = (145.5 − 103.68)/60 = 0.6970 in² (> min 0.36), A_n = 0: ' + JSON.stringify([c.vReq, c.AvfStr, c.AvfReq, c.An]));
  check(near(c.AsReq, 2 * 0.697 / 3, 1e-9) && near(c.AsProv, 0.93, 1e-9) && c.ok === true, 'ABCORB: A_s,req = (2/3)(0.6970) + 0 = 0.4647 in² ≤ A_s,prov = 3(0.31) = 0.93 in²: satisfied');
  check(c.isCorbel && near(c.aV, 6, 1e-12) && near(c.d, 21.6875, 1e-9), 'ABCORB: a_v = 6 in < d = 21.6875 in (corbel, 5.8.4.2.1)');
  check(c.noRow && c1.noRow, 'ABCORB: information only — no dashboard row and no warning');
  check(c.panel === true && c.report === true, 'ABCORB: worked on Tab 5 §5.6b and in the Report with the information-only note: ' + [c.panel, c.report]);
  check(c.rpt && c.ke === 0 && c.rke === 0, 'ABCORB: the Report tab shows it; 0 KaTeX errors on §5.6b and the Report: ' + [c.rpt, c.ke, c.rke]);
  check(near(c1.AsProv, 0.31, 1e-9) && c1.ok === false && c1.panel === true && near(c1.keeperDc, 145.5 / 215.28, 1e-9), 'ABCORB: n_T = 1 (0.31 in²) shows not satisfied (information only); the keeper D/C stays 0.6759');
  check(c.same, 'ABCORB: dashboard rows and warnings identical after the not-satisfied case is undone'); }
check(r.inputs, 'panels I-9 / I-10 show the new inputs when on');
check(r.report === true, 'the Report carries §5.2c and §5.6b: ' + r.report);
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
