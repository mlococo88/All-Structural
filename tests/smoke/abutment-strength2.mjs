#!/usr/bin/env node
// Abutment calculator: Strength II with an owner permit vehicle (ABS2, 2026-12-22) [AASHTO LRFD 10th Ed. 3.4.1, Table 3.4.1-1 Strength II row].
//   node tests/smoke/abutment-strength2.mjs [file]
// Default project (6 girders: DC 85, DW 12, LL + IM 70 kip; BR 3.5, TU 2.5, CR/SH 1.5 kip per girder × 50 %; h_stem 14 ft, L_ab 44 ft, e_brg 0.5 ft)
// with the permit reactions P = 20, 60, 150, 150, 60, 20 kip (Σ 460), V_x = 5 kip (Σ 30), V_y = 1 kip (Σ 6). By hand:
//   seat, girder 3: P_u = 1.25(85) + 1.50(12) + 1.35(150) = 326.75 kip (Strength I: 246.75)
//   stem: H = [1.35(30) + 7.5 + 4.5]/44 = 1.193182 kip/ft; P_v = 1.25(510) + 1.50(72) + 1.35(460) = 1366.5 kip
//         M_u,II = M_u,I − 0.40·M_LS + (1.193182 − 0.690341)(14) − (1480.5 − 1366.5)(0.5)/44
// and every Strength II permutation is summed here from the unfactored load groups with this file's own factors.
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
  recalcAll(); const st0 = JSON.stringify(S); out.base = snap(); out.fp0 = LAST_R.fingerprint; out.ls0 = Object.keys(LAST_R.LIMITS);
  { const sv = JSON.parse(st0); delete sv.permit; S = abutMergeState(sv); migrate(); recalcAll(); out.old = snap(); }   // a file saved before the input existed
  const R0 = LAST_R, G0 = {}; Object.entries(R0.groups).forEach(([k, g]) => { G0[k] = { V: g.V, Mv: g.Mv, Hx: g.Hx, Mh: g.Mh, Hy: g.Hy, Mt: g.Mt, stage: g.stage || '' }; });
  const s1 = R0.stemRecs.find(x => x.ls === 'Strength I'); out.s1 = { Mu: s1.Mu, MLS: s1.MLS, H: s1.HgirdPerFt };
  S.permit.on = 1; recalcAll(); out.noRx = { ls: Object.keys(LAST_R.LIMITS), w: WARNINGS.some(w => /no permit reaction entered/.test(w.msg)), Mu: LAST_R.stemDem.Mu };
  const PP = [20, 60, 150, 150, 60, 20]; S.permit.rx.forEach((q, i) => { q.P = PP[i]; q.Vx = 5; q.Vy = 1; }); S.permit.name = 'Permit A'; buildInputs(); recalcAll();
  let R = LAST_R; const s2 = R.stemRecs.find(x => x.ls === 'Strength II');
  out.on = { ls: Object.keys(R.LIMITS), Mu: s2.Mu, H: s2.HgirdPerFt, Pv: s2.Pv, seat: [R.checks.bearingSeat.pls, R.checks.bearingSeat.PuG, R.checks.bearingSeat.pgirder], fp: R.fingerprint, w: WARNINGS.filter(w => /permit/i.test(w.msg)).map(w => w.msg) };
  // the other limit states do not change
  out.others = ['Strength I', 'Strength III', 'Strength V', 'Service I'].every(ls => R.permTables[ls].every((c, i) => { const b = R0.permTables[ls][i]; return ['V', 'Hx', 'Mv', 'Mh', 'Hy', 'Mt'].every(k => Math.abs(c[k] - b[k]) < 1e-9); }));
  // own sum: γ of this test on the unfactored groups of the run without the permit, plus the permit loads worked by hand
  const xB = R.geo.xBrg, zB = R.geo.zSeat, y = R.beamPos, MtP = PP.reduce((a, p, i) => a + p * y[i], 0);
  let err = 0, n = 0; for (const c of R.permTables['Strength II']) { n++; const p = c.perm, L = c.liveOn, rv = p.rev ? -1 : 1;
    const g = { DC: p.DC ? 1.25 : 0.90, DW: p.DW ? 1.50 : 0.65, EV: p.EV ? 1.35 : 1.00, EH: p.EH ? 1.50 : 0.90 }, f = { DCsub: g.DC, DCsup: g.DC, WGv: g.DC, DW: g.DW, EV: g.EV, EHh: g.EH, EHv: g.EH, LSh: L ? 1.35 : 0, LSv: L ? 1.35 : 0, TU: rv, CRSH: 1 };
    const e = { V: 0, Mv: 0, Hx: 0, Mh: 0, Hy: 0, Mt: 0 }; for (const k in e) for (const q in f) if (G0[q]) e[k] += f[q] * G0[q][k];
    const gv = L === 1 || L === 3 ? 1.35 : 0, gh = L ? 1.35 : 0; e.V += gv * 460; e.Mv += gv * 460 * xB; e.Mt += gv * MtP + gh * 6 * zB; e.Hx += gh * 30 * rv; e.Mh += gh * 30 * zB * rv; e.Hy += gh * 6;
    for (const k in e) err = Math.max(err, Math.abs(e[k] - c[k])); } out.err = err; out.n = n;
  // Tab 8 breakdown: Σ γ × unfactored = the Strength II diagram at the stem base
  { const gm = R.vmGamma('Strength II'), end = (sel, k) => { const a = R.buildVM(sel).stem[k]; return a[a.length - 1]; }; let M = 0, V = 0; ['DC', 'DW', 'LL', 'EV', 'EH', 'LS', 'BR', 'TU', 'CRSH', 'WS', 'WL', 'ES', 'PM'].forEach(k => { M += (gm[k] || 0) * end('load:' + k, 'M'); V += (gm[k] || 0) * end('load:' + k, 'V'); });
    out.vm = [M, end('ls:Strength II', 'M'), V, end('ls:Strength II', 'V'), s2.Mu, s2.Vu]; }
  const txt = {}; ['tab-loads', 'tab-comb', 'tab-struct', 'tab-vm', 'tab-tables'].forEach(id => { renderTabContent(id); const el = document.getElementById(id); txt[id] = el.textContent; out['kt_' + id] = el.querySelectorAll('.katex-error').length; });
  out.txt = { t1: /Owner Permit Vehicle, Strength II/.test(txt['tab-loads']) && /1366\.50/.test(txt['tab-loads']), t2: /All Permutations — Strength II/.test(txt['tab-comb']), t5: /Strength II/.test(txt['tab-struct']), t6: !!document.querySelector('#tab-vm option[value="ls:Strength II"]'), t8: /Permit vehicle \(Strength II\)/.test(txt['tab-tables']) };
  out.inp = document.querySelectorAll('[data-path^="permit.rx."]').length;
  try { out.rep = /Owner Permit Vehicle, Strength II/.test(JSON.stringify(abrModel())); } catch (e) { out.rep = 'throws ' + e.message; }
  out.pb = perBearingLoads(R, 'ls:Strength II').beams[2];
  // no V_x: flagged
  S.permit.rx.forEach(q => { q.Vx = 0; }); recalcAll(); out.noVx = WARNINGS.some(w => /no V_x entered/.test(w.msg));
  // girder count change keeps one row per girder; integral abutment: flagged, not run
  S.permit.rx.forEach(q => { q.Vx = 5; }); S.beams.N = 7; recalcAll(); out.n7 = S.permit.rx.length; S.beams.N = 6; S.iab.type = 'integral'; S.fnd.branch = 'pile'; recalcAll(); out.int = WARNINGS.some(w => /not used by the integral abutment design/.test(w.msg) && /Strength II/.test(w.msg)) && !LAST_R.LIMITS['Strength II'];
  // pile footing: Strength II in the pile table
  S = JSON.parse(st0); S.permit = { on: 1, name: '', gLL: 1.35, rx: PP.map(P => ({ P, Vx: 5, Vy: 1 })) }; S.fnd.branch = 'pile'; recalcAll(); out.pile = !!(LAST_R.pile && LAST_R.pile.perLS && LAST_R.pile.perLS['Strength II']);
  S.ui.vmSel = 'ls:Strength II'; S.permit.on = 0; recalcAll(); out.selBack = LAST_R.vmSel;
  S = JSON.parse(st0); recalcAll(); out.back = snap();
  return out;
});
const Hs2 = (1.35 * 30 + 7.5 + 4.5) / 44, Mu2 = r.s1.Mu - 0.40 * r.s1.MLS + (Hs2 - r.s1.H) * 14 - (1480.5 - 1366.5) * 0.5 / 44;
check(r.old === r.base && !r.ls0.includes('Strength II'), 'off (default) or a file saved without the input: identical results and Input ID, no Strength II');
check(r.noRx.w && !r.noRx.ls.includes('Strength II'), 'on with no reaction entered: flagged, not run');
check(JSON.stringify(r.on.ls) === JSON.stringify(['Strength I', 'Strength II', 'Strength III', 'Strength V', 'Constr — Str I', 'Service I']), 'Strength II listed after Strength I');
check(near(r.on.H, Hs2, 1e-12) && near(r.on.Pv, 1366.5, 1e-9) && near(r.on.Mu, Mu2, 1e-9), `stem: H = ${Hs2.toFixed(6)} kip/ft, P_v = 1366.5 kip, M_u = ${Mu2.toFixed(4)} kip-ft/ft: ` + JSON.stringify([r.on.H, r.on.Pv, r.on.Mu]));
check(r.on.seat[0] === 'Strength II' && near(r.on.seat[1], 326.75, 1e-9) && r.on.seat[2] === 3, 'seat bearing: girder 3 at Strength II, P_u = 326.75 kip: ' + JSON.stringify(r.on.seat));
check(r.n >= 96 && r.err < 1e-8, `every Strength II permutation (${r.n}) equals the sum worked in this test (largest difference ${r.err})`);
check(r.others, 'Strength I, III, V and Service I permutations unchanged by the permit input');
check(near(r.vm[0], r.vm[1], 1e-6) && near(r.vm[2], r.vm[3], 1e-6) && near(r.vm[1], r.vm[4], 1e-6) && near(r.vm[3], r.vm[5], 1e-6), 'stem diagram and Tab 8 breakdown: Σ γ × load = the Strength II total = the design M_u, V_u: ' + JSON.stringify(r.vm));
check(near(r.pb.P, 326.75, 1e-9) && near(r.pb.Vy, 1.35, 1e-9), 'per-bearing loads (3D view) of girder 3');
check(r.txt.t1 && r.txt.t2 && r.txt.t5 && r.txt.t6 && r.txt.t8 && r.inp === 18, 'Tab 1 §1.6d, Tab 2 §2.3, Tabs 5, 6, 8 and the input table: ' + JSON.stringify(r.txt));
check(['tab-loads', 'tab-comb', 'tab-struct', 'tab-vm', 'tab-tables'].every(k => r['kt_' + k] === 0), 'no equation errors');
check(r.rep === true, 'the Report carries §1.6d: ' + r.rep);
check(r.noVx && r.n7 === 7 && r.int && r.pile, 'no V_x flagged; rows follow the girders; not run for an integral abutment (flagged); in the pile table: ' + JSON.stringify([r.noVx, r.n7, r.int, r.pile]));
check(r.selBack === 'ls:Strength I' && r.on.fp !== r.fp0 && r.back === r.base, 'turned off again: the diagram falls back to Strength I and the results are identical to the start');
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
