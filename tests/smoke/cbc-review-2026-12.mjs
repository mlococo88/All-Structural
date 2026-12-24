#!/usr/bin/env node
// Concrete Beam Capacity: the check cases of the December 2026 review (fixlog 2026-12-24), one per changed check, in the tool's own frames, file://,
// 0 console errors. Units kip, in, ksi. Hand values (b_w x h, clear cover 2 in unless said):
//  1 Interior legs carry no torsion (ACI 318-19 R9.5.4.3, R9.6.4.2): 20x30, 6-#9, #4 closed at 6 in, V_u 110, T_u 70: 4 legs give the same V + T
//    result as 2 legs: (A_v + 2A_t)/s provided 2(0.20)/6 = 0.0667 in²/in.
//  2 T-beam flange in A_cp, p_cp (9.2.4.4): b_w 14, h 28, b_f 60, h_f 6: b_o = min(22, 24, 23) = 22 each side; A_cp = 392 + 2(22)(6) = 656 in²;
//    p_cp = 84 + 4(22) = 172 in; φT_cr = 0.75(4)√4000(656²/172)/12000 = 39.56 kip-ft (web alone 28.92).
//  3 Clear spacing of every layer (25.2.1): b 12, 2-#8 + 6-#8: (12 - 4 - 1 - 6)/5 = 0.20 in < 1.333 in.
//  4 AASHTO 5.10.3.1.3: two layers of #11, 1.00 in clear between layers < d_b = 1.41 in.
//  5 AASHTO 5.6.2.1: ε_cl = 0.002 at f_y <= 60, 0.004 at 100, linear: 0.003 at 80 ksi.
//  6 ACI 24.3.3: one bar near the tension face: s = the width of the extreme tension face, 16 in > 8.75 in.
//  7 One list of checks per combination: the combination's worst value is its largest check.
//  8 Service loads: a load omitted (5.3.2) also where that raises |T_u| (T: D 50, Lr -30: 1.2(50) = 60, not 45), or gives the largest moment of a sign.
//  9 Stirrups where compression bars are needed (9.7.6.4): #3 at 13 in, #6 compression bars: s_max = min(16(0.75), 48(0.375), 12) = 12 in: FAIL.
// 10 Effective flange (Table 6.3.2.1): b_w 14, h_f 6, s_w 46, ℓ_n 20 ft: 14 + 2 min(48, 23, 30) = 60 in; one side: 14 + min(36, 23, 20) = 34 in;
//    isolated (6.3.2.2): h_f >= 0.5b_w, b_f <= 4b_w = 56 in.
// 11 Torsion bar diameter (9.7.5.2): max(0.042s, 3/8): s = 10: 0.420 in, #3 fails.
// 12 Minimum depth is not enforced where the deflection check of the same span passes (9.3.1.1, 9.3.2.1); it is where that check fails.
// 13 Lightweight E_c of crack control (19.2.2.1(a)): 90^1.5(33)√4000 = 1,782 ksi (was 57,000√f'c = 3,605 ksi).
// 14 f_y > 100 ksi: input invalid (Table 20.2.2.4(a)).
// 16-18 ASD rating: no rating without a live load moment; M_DL alone above the allowable: FAIL. 19: MBE Example A2B section (see below).
// 20-21 ψ_e = 1.2 needs c_b >= 3.5d_b (Table 25.4.2.5): #8, c_b 1.5: REVIEW, l_d 56.9 (1.2) and 71.2 in (1.5); the schedule takes 1.5 for the other sizes.
// 24 Class B splice (25.5.2.1): max(1.3 l_d, 12) with l_d of 25.4.2.1(a): #3: 1.3(8.54) = 11.1 -> 12.0 in (was 1.3(12) = 15.6 in).
//   node tests/smoke/cbc-review-2026-12.mjs [--file <Concrete Beam Capacity.html>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = path.resolve(arg('file', path.join(REPO, 'Concrete Beam Capacity.html')));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => typeof a === 'number' && Math.abs(a - b) <= t;
const { b, p, errs } = await openPage(FILE, { hash: '#capacity', vw: 1400, vh: 900 });
const F = async w => (await p.$('#suite-frame-' + w)).contentFrame();
const C = await F('capacity'); await C.waitForFunction(() => typeof computeAll === 'function' && typeof CC !== 'undefined' && CC, null, { timeout: 30000 });
await C.evaluate(() => {   // set the state from the default, compute, return the first combination's checks by id
  const save = JSON.stringify(S);
  window.__t = (g, inp) => { S = JSON.parse(save); S.loadMode = 'factored'; const Ls = a => a.map(([n, size, face]) => ({ n, size: String(size), face: face || 'tension', dMan: null }));
    for (const k in g) S[k] = k === 'layers' ? Ls(g[k]) : k === 'combos' ? g[k].map((x, i) => ({ name: 'S' + (i + 1), Mu: x[0], Vu: x[1], Tu: x[2] || 0 })) : (g[k] && typeof g[k] === 'object' && !Array.isArray(g[k])) ? Object.assign({}, S[k], g[k]) : g[k];
    refresh(); if (VALIDATION.blockers.length || !CC) return { block: VALIDATION.blockers.map(x => x.code + ' ' + x.msg).join(' | '), chip: document.getElementById('statusChip').textContent };
    const c = CC.combos[0], D = {}; c.det.forEach(d => { D[d.id] = { have: d.have, need: d.need, ok: d.ok, na: !!d.na, ref: d.ref, why: d.naWhy || '' }; });
    return { D, tor: c.tor && { Tcr: c.tor.Tcr, Acp: c.tor.TF && c.tor.TF.Acp, pcp: c.tor.TF && c.tor.TF.pcp, req: c.tor.comb_req, prov: c.tor.comb_prov }, worst: c.worst, chk: (c.chk || []).map(x => [x.id, x.dcr]), dcV: c.dcV_eff, phi: c.pf && c.pf.phi, et: c.F.eps_t,
      chip: document.getElementById('statusChip').textContent, rows: CC.combos.map(x => ({ n: x.name, M: x.Mu, T: x.Tu, worst: x.worst })), text: inp ? SharedReport.text(SharedReport.build(mrModel()), { legacy: true }) : '' }; };
});
const t = (g, rpt) => C.evaluate(([g, r]) => window.__t(g, r), [g, !!rpt]);
const f3 = x => x == null ? String(x) : (typeof x === 'number' ? x.toFixed(3) : JSON.stringify(x));
const det = (r, id) => (r.D && r.D[id]) || {};
let r, q;
// 1
const leg = n => ({ sec: { type: 'rect', bw: 20, h: 30 }, layers: [[6, 9]], stir: { present: true, size: '4', legs: n, s: 6 }, tor: { present: true, Al: 3 }, combos: [[200, 110, 70]] });
r = await t(leg(4), true); q = await t(leg(2));
ok(near(r.tor.prov, 0.0667, 1e-4) && near(r.tor.prov, q.tor.prov, 1e-9) && near(r.tor.req, 0.1041, 2e-4) && near(r.dcV, 1.704, 0.002) && near(q.dcV, r.dcV, 1e-9), `1 outer legs: 4 legs provide ${f3(r.tor.prov)} in²/in for V + T (0.067, as 2 legs), required ${f3(r.tor.req)} (0.104); shear after torsion D/C ${f3(r.dcV)} (1.704)`);
ok(/interior legs do not resist torsion/.test(r.text) && !/\[\[|NaN|undefined/.test(r.text), '1 report states that the interior legs are not counted; no NaN or unresolved link');
// 2
const TEE = { type: 'tee', bw: 14, h: 28, bf: 60, hf: 6 };
r = await t({ sec: TEE, layers: [[4, 8], [2, 6, 'compression']], stir: { present: true, size: '4', legs: 2, s: 6 }, tor: { present: true, Al: 1.2, kind: 'compatibility' }, combos: [[200, 30, 40]] }, true);
ok(near(r.tor.Acp, 656, 1e-6) && near(r.tor.pcp, 172, 1e-6) && near(0.75 * r.tor.Tcr, 39.56, 0.01), `2 T-beam: A_cp ${f3(r.tor.Acp)} (656), p_cp ${f3(r.tor.pcp)} (172), φT_cr ${f3(0.75 * r.tor.Tcr)} kip-ft (39.56)`);
ok(near(det(r, 'dTorAl').need, 5 * Math.sqrt(4000) * 656 / 60000 - (0.2 / 6) * 66, 1e-3), `2 A_ℓ,min ${f3(det(r, 'dTorAl').need)} in² with A_cp 656 (1.257)`);
ok(/9\.2\.4\.4/.test(r.text), '2 report works A_cp and p_cp with the flange (9.2.4.4)');
// 3
r = await t({ sec: { type: 'rect', bw: 12, h: 24 }, layers: [[2, 8], [6, 8]], stir: { present: true, size: '4', legs: 2, s: 6 }, combos: [[250, 40]] });
ok(near(det(r, 'dSpace').have, 0.2, 1e-6) && near(det(r, 'dSpace').need, 4 / 3, 1e-6) && det(r, 'dSpace').ok === false, `3 clear spacing, inner layer: ${f3(det(r, 'dSpace').have)} in (0.200) < 1.333 in: FAIL`);
// 4
r = await t({ code: 'AASHTO', sec: { type: 'rect', bw: 16, h: 36 }, layers: [[4, 11], [4, 11]], combos: [[600, 60]] }, true);
ok(near(det(r, 'dLayer').have, 1, 1e-9) && near(det(r, 'dLayer').need, 1.41, 1e-9) && det(r, 'dLayer').ok === false && /5\.10\.3\.1\.3/.test(det(r, 'dLayer').ref), `4 AASHTO layers: 1.00 in < ${f3(det(r, 'dLayer').need)} in (d_b #11 = 1.41): FAIL`);
ok(!/ACI 318-19 2[0-9]\.|ACI 24\.3\.4/.test(r.text) && /AASHTO LRFD 10th Ed\. 5\.6\.2\.1/.test(r.text), '15 AASHTO report: the strain-compatibility steps cite AASHTO 5.6.2, not ACI 22.2');
// 5
r = await t({ code: 'AASHTO', mat: { fy: 80, fc: 4 }, sec: { type: 'rect', bw: 14, h: 20 }, layers: [[5, 10]], combos: [[400, 40]] });
const phiA = (fy, et) => C.evaluate(([fy, et]) => phiFlex(et, fy, 'AASHTO').phi, [fy, et]);
const ph = [await phiA(60, 0.002), await phiA(60, 0.0035), await phiA(80, 0.003), await phiA(80, 0.0045), await phiA(100, 0.004)];
const phiH = [0.75, 0.75 + 0.15 * 0.0015 / 0.003, 0.75, null, 0.75];
ok(near(ph[0], phiH[0], 1e-9) && near(ph[1], phiH[1], 1e-9) && near(ph[2], phiH[2], 1e-9) && near(ph[4], phiH[4], 1e-9) && ph[3] > 0.75 && ph[3] < 0.9, `5 AASHTO φ: f_y 60 at ε_t 0.002, 0.0035: ${ph[0]}, ${f3(ph[1])} (0.75, 0.825); 0.75 at ε_t 0.003 for f_y 80 and at 0.004 for f_y 100`);
// 6
r = await t({ sec: { type: 'rect', bw: 16, h: 24 }, layers: [[1, 11]], combos: [[100, 20]] });
ok(near(det(r, 'dCrack').have, 16, 1e-9) && near(det(r, 'dCrack').need, 8.75, 1e-9) && det(r, 'dCrack').ok === false, `6 one bar: s = ${f3(det(r, 'dCrack').have)} in > ${f3(det(r, 'dCrack').need)} in: FAIL (24.3.3)`);
// 7
r = await t(leg(4)); { const mx = Math.max(...r.chk.map(x => x[1]), 0); ok(r.chk.length >= 6 && r.worst >= mx - 1e-9 && ['flex', 'shear', 'szA', 'torN', 'torX', 'torVT'].every(i => r.chk.some(x => x[0] === i)), `7 worst of the combination ${f3(r.worst)} covers every check: ${r.chk.map(x => x[0] + ' ' + f3(x[1])).join(', ')}`); }
// 8
r = await C.evaluate(() => { const base = () => { window.__t({ combos: [[1, 1, 0]] }); S.loadMode = 'service'; S.svc = cbcSvcDefault(); S.svc.rev = { W: false, E: false }; };
  base(); S.tor.present = true; S.svc.cases.D = { M: 100, V: 20, T: 50 }; S.svc.cases.L = { M: 50, V: 10, T: 0 }; S.svc.cases.Lr = { M: 10, V: 5, T: -30 }; refresh();
  const T = CC.combos.map(x => [x.name, x.Mu, x.Tu]);
  base(); S.tor.present = false; S.svc.cases.D = { M: -20, V: 20, T: 0 }; S.svc.cases.L = { M: 20, V: 10, T: 0 }; for (const k of ['Lr', 'S', 'R']) S.svc.cases[k] = { M: -40, V: 2, T: 0 }; refresh();
  return { T, M: CC.combos.map(x => [x.name, x.Mu]) }; });
ok(r.T.some(x => /^1\.2D \+ 1\.6L \+ 0\.5Lr, /.test(x[0]) && near(x[2], 60, 1e-9)) && near(Math.max(...r.T.map(x => x[2])), 70, 1e-9), '8 T_u 60 with Lr omitted (45 with it) is a combination');
ok(near(Math.max(...r.M.map(x => x[1])), 8, 1e-9), `8 largest positive moment ${Math.max(...r.M.map(x => x[1]))} (D -20, L +20, L_r = S = R = -40: 1.2(-20) + 1.6(20) = +8 with 0.5L_r omitted; every full combination is negative)`);
// 9
const cmp = { sec: { type: 'rect', bw: 12, h: 24 }, combos: [[480, 10]] };
r = await t({ ...cmp, layers: [[4, 9], [4, 9], [2, 6, 'compression']], stir: { present: true, size: '3', legs: 2, s: 13 } }, true);
ok(near(det(r, 'dCompS').need, 12, 1e-9) && det(r, 'dCompS').ok === false && det(r, 'dCompB').ok === true, `9 compression bars: s = 13 in > ${f3(det(r, 'dCompS').need)} in (16d_b = 12): FAIL; #3 stirrups large enough`);
ok(/9\.7\.6\.4/.test(r.text), '9 in the report');
r = await t({ ...cmp, code: 'AASHTO', layers: [[4, 9], [4, 9], [2, 11, 'compression']], stir: { present: true, size: '3', legs: 2, s: 12 } });
ok(near(det(r, 'dCompB').need, 0.5, 1e-9) && det(r, 'dCompB').ok === false, `9 AASHTO 5.10.5: #11 compression bars need #4 ties: 0.375 < ${f3(det(r, 'dCompB').need)}: FAIL`);
// 10
r = await t({ sec: { ...TEE, bfSw: 46, bfLn: 20 }, combos: [[200, 30]] }); q = await t({ sec: { ...TEE, bfSide: 'one', bfSw: 46, bfLn: 20 }, combos: [[200, 30]] });
const iso = await t({ sec: { ...TEE, bfSide: 'iso' }, combos: [[200, 30]] });
ok(near(det(r, 'dFlgW').need, 60, 1e-9) && det(r, 'dFlgW').ok === true && near(det(q, 'dFlgW').need, 34, 1e-9) && det(q, 'dFlgW').ok === false && near(det(iso, 'dFlgW').need, 56, 1e-9) && det(iso, 'dFlgW').ok === false && near(det(iso, 'dFlgT').need, 7, 1e-9) && det(iso, 'dFlgT').ok === false,
  `10 b_f 60: both sides ≤ ${f3(det(r, 'dFlgW').need)} (60), one side ≤ ${f3(det(q, 'dFlgW').need)} (34), isolated ≤ ${f3(det(iso, 'dFlgW').need)} (56) and h_f ≥ ${f3(det(iso, 'dFlgT').need)} (7)`);
// 11
r = await t({ tor: { present: true, Al: 3, AlSize: '3' }, stir: { s: 10 }, combos: [[60, 10, 15]] });
ok(near(det(r, 'dTorDb').need, 0.42, 1e-9) && near(det(r, 'dTorDb').have, 0.375, 1e-9) && det(r, 'dTorDb').ok === false && /9\.7\.5\.2/.test(det(r, 'dTorDb').ref), `11 torsion bars #3 at s 10: 0.375 < ${f3(det(r, 'dTorDb').need)} in: FAIL (9.7.5.2)`);
// 12
const dep = (wL, M) => C.evaluate(([wL, M]) => { window.__t({ sec: { type: 'rect', bw: 12, h: 18 }, layers: [[4, 9]], minh: { span: 28, sup: 'simple', wc: 0 }, combos: [[1, 1, 0]] }); S.loadMode = 'service'; S.svc = cbcSvcDefault();
  S.svc.ll = cbcLlNorm({ L: 28, rows: [{ k: 'D', w: wL }, { k: 'L', w: wL }] }); S.svc.cases.D.M = M; refresh(); const d = CC.combos[0].det.find(x => x.id === 'dMinH'), X = cbcDeflX(); return { na: !!d.na, ok: d.ok, need: d.need, why: d.naWhy || '', dc: X.chk && X.chk.map(c => c.dcr) }; }, [wL, M]);
r = await dep(0.15, 0); q = [await dep(0.5, 0), await dep(0.15, 5)];
ok(r.na && /9\.3\.2\.1/.test(r.why) && r.dc.every(x => x < 1), `12 h 18 < 21 in, deflection D/C ${r.dc && r.dc.map(f3).join(', ')}: table not enforced (9.3.2.1)`);
ok(!q[0].na && q[0].ok === false && near(q[0].need, 21, 1e-9) && !q[1].na && q[1].ok === false, `12 enforced (18 < 21 in: FAIL) where the deflection check fails (${q[0].dc && q[0].dc.map(f3).join(', ')}) or a moment typed by hand is not in it`);
// 13
r = await C.evaluate(() => { window.__t({ mat: { lambda: 0.75 }, combos: [[60, 10, 0]] }); const a = serviceSteelStress(false, 100).Ec; S.mat.lambda = 1; return [a, serviceSteelStress(false, 100).Ec]; });
ok(near(r[0], 1782.0, 0.1) && near(r[1], 3605.0, 0.1), `13 crack-control E_c: lightweight ${f3(r[0])} (1,782.0), normalweight ${f3(r[1])} (3,605.0, unchanged)`);
// 14
r = await t({ mat: { fy: 101 }, combos: [[60, 10]] }); ok(!!r.block && /100/.test(r.block) && /INVALID/i.test(r.chip), '14 f_y 101 ksi: input invalid: ' + String(r.block).slice(0, 90));
// saved data: a file without the new fields opens with their defaults, and the new fields are kept
r = await C.evaluate(() => { const o = JSON.parse(JSON.stringify(defaultState())); o.sec = { type: 'tee', bw: 14, h: 28, bf: 60, hf: 6 }; o.tor = { present: true, Al: 1, theta: 45, kind: 'equilibrium' }; mergeState(o); const a = [S.sec.bfSide, S.sec.bfSw, S.sec.bfLn, S.tor.AlSize, S.sec.bf, S.tor.Al];
  Object.assign(S.sec, { bfSide: 'one', bfSw: 46, bfLn: 20 }); S.tor.AlSize = '4'; mergeState(JSON.parse(JSON.stringify(S))); return [a, [S.sec.bfSide, S.sec.bfSw, S.sec.bfLn, S.tor.AlSize]]; });
ok(JSON.stringify(r) === JSON.stringify([['both', 0, 0, '', 60, 1], ['one', 46, 20, '4']]), 'saved data: old file opens with "both sides", s_w, ℓ_n and bar size not entered; new fields survive save and open ' + JSON.stringify(r));
// 16-19 ASD
await p.click('#suite-tab-asd'); await p.waitForTimeout(300); const A = await F('asd');
const asd = L => A.evaluate(L => { S.loads = L; refresh(); return { chip: document.getElementById('statusChip').textContent, i: CC.rf_inv, o: CC.rf_op, L: defaultState().loads, d: asdDashItems().map(x => x.name + ' ' + x.st + ' ' + (x.short || '') + ' ' + (x.text || '')).join(' | ') }; }, L);
r = await asd({ m_dl: 0, m_ll: 0 }); ok(/NOT RATED/i.test(r.chip) && !isFinite(r.i ?? NaN) && r.L.m_dl === 0 && r.L.m_ll === 0, `16/18 no live load moment: "${r.chip}" (default loads 0, shown blank)`);
r = await asd({ m_dl: 400, m_ll: 0 }); ok(/M_DL > M_all/i.test(r.chip) && /fail/.test(r.d), `17 M_DL 400 kip-ft alone above the allowable: "${r.chip}"`);
r = await asd({ m_dl: 10, m_ll: 12 }); ok(isFinite(r.i) && r.o > r.i && /^RF|RF/.test(r.chip), `16 with a live load: RF ${f3(r.i)}, ${f3(r.o)}; "${r.chip}"`);
// 19: the T-beam of MBE Example A2B (f'c 3,000 and f_y 33,000 psi, b_eff 72, h_f 6, b_w 15, A_s 6.89, d 26.61; f_s 18 / 25 ksi, f_c 1,200 / 1,900 psi; M_DL 109.9, M_LL+I 157).
//  By hand, n = 10, stem below the flange neglected: kd = [72(6)²/2 + 68.9(26.61)]/[72(6) + 68.9] = 6.25 in, z = (6/3)(3(6.25) - 12)/(2(6.25) - 6) = 2.08 in, jd = 24.53 in;
//  M = 6.89(18)(24.53)/12 = 253.5 and 6.89(25)(24.53)/12 = 352.1 kip-ft; RF = (253.5 - 109.9)/157 = 0.91, (352.1 - 109.9)/157 = 1.54. The tool: n = 9 and the stem included.
r = await A.evaluate(() => { S.inherit = { ...S.inherit, fc: 3000, fy: 33000, b_eff: 72, h_f: 6, b_w: 15, h_total: 30, d_eff: 26.61, as: 6.89, shape: 'tee', src: false }; delete S.inherit.d_pos; delete S.inherit.as_pos; S.mode.momentType = 'pos'; S.allow.ovr = {}; S.loads = { m_dl: 109.9, m_ll: 157 }; refresh();
  return { n: CC.n, Mi: CC.M_inv, Mo: CC.M_op, i: CC.rf_inv, o: CC.rf_op }; });
ok(near(r.Mi, 253.5, 1.5) && near(r.Mo, 352.1, 2) && near(r.i, 0.91, 0.02) && near(r.o, 1.54, 0.02), `19 MBE Example A2B T-beam: M ${f3(r.Mi)}, ${f3(r.Mo)} kip-ft (253.5, 352.1 with n = 10); RF ${f3(r.i)}, ${f3(r.o)} (0.91, 1.54); n = ${r.n} here`);
// 20-26 Development & Splice
await p.click('#suite-tab-dev'); await p.waitForTimeout(300); const D = await F('dev');
const dev = d => D.evaluate(d => { for (const k in d) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = d[k]; else e.value = d[k]; e.dispatchEvent(new Event('change', { bubbles: true })); }
  const i = readInputs(), f = computeFactors(i), x = calcTension(i, f), s = calcTensSplice(i, f, x); let rows = null; try { rows = schedRows(i); } catch (e) { }
  return { ld: x.ld, lst: s.lst, v: validate(i, f).join(' | '), rows, sum: document.body.innerText, txt: SharedReport.text(SharedReport.build(rbrModel()), { legacy: true }) }; }, d);
r = await dev({ codeSel: 'ACI', barSize: '8', cb: '1.5', fc: '4000', fy: '60000', epoxy: '1.2', tensClass: 'B' });
ok(near(r.ld, 56.92, 0.01) && /71\.2 in/.test(r.v) && /25\.4\.2\.5/.test(r.v) && /1 REVIEW/i.test(r.sum) && /3\.5 d/.test(r.txt.replace(/_\(?b\)?|\{|\}/g, '')), `20 #8, c_b 1.5 < 3.5d_b with 1.2 selected: REVIEW and notice, l_d ${f3(r.ld)} -> 71.2 in with 1.5`);
{ const g = k => (r.rows || []).find(x => x.b === k) || {}; ok(near(g('9').ld, 90.5, 0.05) && g('9').mk === 1 && near(g('8').ld, 56.9, 0.05) && g('8').mk === 2 && g('3').mk === 0, `21 schedule: #9 with 1.5 (${f3(g('9').ld)} in, marked), #8 as its tab (${f3(g('8').ld)}, marked), #3 (c_b ≥ 3.5d_b) with 1.2`); }
r = await dev({ epoxy: '1.0', tensClass: 'A' }); { const g = k => (r.rows || []).find(x => x.b === k) || {}; ok(g('8').cls === 'A' && g('9').cls === 'B' && near(g('9').lst, 1.3 * g('9').ld, 1e-6), '21 Class A for the selected bar only; the other sizes Class B'); }
r = await dev({ barSize: '3', tensClass: 'B' }); ok(near(r.lst, 12, 1e-9) && near(r.ld, 12, 1e-9), `24 #3 Class B: max(1.3 × 8.54, 12) = ${f3(r.lst)} in (12.0)`);
ok(/25\.4\.3\.4/.test(r.txt) && !/structural-wall core/.test(r.txt), '22, 25 report: ψ_o of a column core only; 25.4.3.4 stated');
r = await dev({ codeSel: 'AASHTO' }); ok(near(r.lst, 15.6, 1e-9), `24 AASHTO #3 Class B unchanged: ${f3(r.lst)} in (1.3 × 12)`);
r = await dev({ epoxy: '1.2', barSize: '8' }); ok(/5\.10\.8\.2\.1b/.test(r.v) && near(r.ld, 63.08, 0.01) && /78\.8 in/.test(r.v), `20 AASHTO: l_d ${f3(r.ld)} -> 78.8 in with 1.5`);
ok(!errs.length, 'console errors: ' + errs.length + (errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
