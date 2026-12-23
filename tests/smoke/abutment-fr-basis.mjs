#!/usr/bin/env node
// Abutment calculator: basis of the computed bearing friction FR (ABFRB, 2026-12-22): μ·(DC + DW) unfactored (projects saved before) or μ·P_u of each load
// combination [AASHTO LRFD 10th Ed. Eq. 14.6.3.1-1].
//   node tests/smoke/abutment-fr-basis.mjs [file]
// The expected values are computed here by hand formulas from the default project's inputs (6 girders: DC 85, DW 12, LL + IM 70, WS 4, WL 1.5 kip
// each; h_stem = 14 ft, L_ab = 44 ft, z_seat = 17 ft; μ = 0.04), not with the tool's code:
//   Strength I   P_u = 1.25(510) + 1.50(72) + 1.75(420)           = 1480.5 kip, μP_u = 59.22 kip (23.28 on the unfactored basis, ratio 2.544)
//   Strength III P_u = 1.25(510) + 1.50(72) + 24                  =  769.5 kip, 30.78 kip
//   Strength V   P_u = 1.25(510) + 1.50(72) + 1.35(420) + 24 + 9  = 1345.5 kip, 53.82 kip
//   Service I    P_u = 510 + 72 + 420 + 24 + 9                    = 1035   kip, 41.40 kip
//   stem M_u (Strength I) = 112.0618 + 59.22·14/44 = 130.9045 kip-ft/ft (119.4691 on the unfactored basis)
//   eccentricity permutation 0.90·DC + 0.65·DW, LL reaction off: P_u = 505.8 kip, FR = 20.232 kip, M_h = 6209.1135 + 20.232·17 = 6553.0575 kip-ft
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
  const get = () => { const R = LAST_R; return { cmp: R.frCalc && R.frCalc.cmp, Mu: R.stemDem.Mu, Ms: R.stemDem.MsStem, sup: [R.superChk.stemSum, R.superChk.stemSvc], fp: R.fingerprint,
    perm: R.permTables['Strength I'].map(c => ({ dc: c.gset.DCsup, dw: c.gset.DW, ll: c.gset.LL, fr: c.gset.FR, rev: !!c.perm.rev, Mh: c.Mh, Hx: c.Hx, lbl: c.lbl })),
    constr: Math.max(...R.permTables['Constr — Str I'].map(c => Math.abs(c.gset.FR || 0))), eccMh: R.checks.ecc.Mh }; };
  recalcAll(); const st0 = JSON.stringify(S); out.base = snap(); out.off = get();
  out.def = S.frCalc.basis; S.frCalc.on = 1; S.frCalc.basis = 'unf'; recalcAll(); out.unf = get();
  // a file saved before the basis existed: same Input ID, same results
  const sv = JSON.parse(JSON.stringify(S)); delete sv.frCalc.basis; const now = snap(); S = abutMergeState(sv); migrate(); recalcAll(); out.old = snap() === now; out.oldBasis = S.frCalc.basis;
  S.frCalc.basis = 'fac'; buildInputs(); recalcAll(); out.fac = get();
  renderTabContent('tab-loads'); const el = document.querySelector('[data-cid="o-cefr"]'); out.tab = el ? el.textContent : ''; out.rows = el ? el.querySelectorAll('[data-frcmp] tr').length : 0; out.katex = el ? el.querySelectorAll('.katex-error').length : -1;
  out.sel = !!document.querySelector('[data-path="frCalc.basis"]');
  try { out.rep = /14\.6\.3\.1-1/.test(JSON.stringify(abrModel())); } catch (e) { out.rep = 'throws ' + e.message; }
  // independent superposition of every Strength I permutation: ΔH_x to FR off = ±μ·max(0, Σγ·P) with the permutation's own factors
  const d = c => 0.04 * Math.max(0, c.dc * 510 + c.dw * 72 + c.ll * 420) * (c.rev ? -1 : 1);
  S.frCalc.on = 0; recalcAll(); const off = get().perm, facRows = out.fac.perm.filter(c => !c.rev);
  out.maxErr = facRows.reduce((m, c, i) => Math.max(m, Math.abs(c.Hx - off.filter(x => !x.rev)[i].Hx - d(c)), Math.abs(c.Mh - off.filter(x => !x.rev)[i].Mh - 17 * d(c))), 0); out.n = facRows.length;
  // owner η = 1.05 (RIDOT): η is inside P_u once
  S.own.owner = 'RIDOT'; S.own.ADT = 6000; S.own.mLL = 1.2; S.frCalc.on = 1; recalcAll(); { const R = LAST_R, e = R.ownLoad.eta, m = R.ownLoad.m; out.eta = { e, m, Pu: R.frCalc.cmp['Strength I'].Pu, want: e * (1.25 * 510 + 1.5 * 72 + 1.75 * m * 420) }; }
  S = JSON.parse(st0); S.frCalc.on = 0; recalcAll(); out.back = snap();
  return out;
});
const W = { 'Strength I': [1480.5, 59.22], 'Strength III': [769.5, 30.78], 'Strength V': [1345.5, 53.82], 'Service I': [1035, 41.4] };
for (const [ls, [Pu, H]] of Object.entries(W)) { const c = r.fac.cmp[ls]; check(c && near(c.Pu, Pu, 1e-9) && near(c.Hfa, H, 1e-9) && near(c.Hun, 23.28, 1e-9), `${ls}: P_u = ${Pu} kip, μP_u = ${H} kip, unfactored 23.28 kip: ` + JSON.stringify(c && [c.Pu, c.Hfa, c.Hun])); }
check(near(r.unf.cmp['Strength I'].ratio, 1480.5 / 582, 1e-12) && near(r.unf.Mu, 119.4691, 5e-4), 'unfactored basis: results as before (stem M_u 119.4691), the comparison ratio 2.544 shown');
check(near(r.fac.Mu, r.off.Mu + 59.22 * 14 / 44, 1e-9) && near(r.fac.Mu, 130.9045, 5e-4), 'factored basis: stem M_u 130.9045 kip-ft/ft: ' + r.fac.Mu);
check(near(r.fac.Ms, r.off.Ms + 41.4 * 14 / 44, 1e-9) && near(r.fac.sup[0], r.fac.sup[1], 1e-6), 'Service I stem moment + 41.4·14/44 and the superposition check closes');
check(near(r.fac.eccMh, 6553.0575, 1e-3), 'eccentricity permutation: M_h = 6553.0575 kip-ft: ' + r.fac.eccMh);
check(r.n > 0 && r.maxErr < 1e-9, `every Strength I permutation takes μ × its own factored reaction (${r.n} rows, largest error ${r.maxErr})`);
check(r.fac.constr === 0, 'no friction in the construction stage');
check(near(r.eta.e, 1.05, 1e-12) && near(r.eta.m, 1.2, 1e-12) && near(r.eta.Pu, r.eta.want, 1e-9), 'owner η and m inside P_u, once: ' + JSON.stringify(r.eta));
check(/FR\(μ·P_u\)/.test(r.fac.perm[0].lbl) && r.sel && r.rows === 5 && r.katex === 0 && /1480\.5/.test(r.tab), 'label, input, Tab 1 §1.6b table (4 limit states) and equations');
check(r.rep === true, 'the Report carries it: ' + r.rep);
check(r.def === 'fac', 'a new project opens on the factored basis (ABNEW, 2026-12-23)');
check(r.old && r.oldBasis === 'unf', 'a file saved without the basis opens on the unfactored basis with identical results and Input ID');
check(r.unf.fp !== r.fac.fp && r.back === r.base, 'Input ID changes with the basis; everything off again: identical to the start');
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
