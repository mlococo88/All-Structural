#!/usr/bin/env node
// Bridge Substructure Loading -> Abutment Calculator: the site class and the owner in the abutmentLoads definition block (ABSC / SLSC,
// engineer decision 2026-12-08; HANDOFF.md §4.5, additive).
//   node tests/smoke/abutment-subloads-siteclass.mjs
// A. SubLoads (its example with a ground motion entered: the 22 S_a values, S_a(0) = A_s = 0.20, decreasing to 0.02 at 10 s; site class set to B,
//    owner AASHTO) sends definition.seismic.siteClass = "B" and definition.owner = "AASHTO".
// B. The calculator's pull: the Seismic A_s group (ticked) also sets the site class; with Extreme Event I on,
//    k_h0 = 1.2·A_s = 1.2 × 0.20 = 0.24 [11.6.5.2.1] (before: the site class stayed "not selected", k_h0 = A_s = 0.20). Site class D: k_h0 = A_s = 0.20.
// C. An earlier hand-off (no siteClass / owner keys): the site class is not changed (k_h0 = A_s, as before); the owner group is disabled.
// D. Owner: unticked by default; ticked with SubLoads' MassDOT: S.own.owner = "MassDOT".
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };
const SLF = path.join(REPO, 'Bridge Substructure Loading.html'), ABF = path.join(REPO, 'abutment_calculator.html');
const NS = 'bridgeSuite.v1.';
const near = (a, b, t) => isFinite(a) && Math.abs(a - b) <= t;

async function subloadsSend(setup) {
  const o = await openPage(SLF);
  await o.p.waitForFunction('typeof MODEL !== "undefined" && MODEL.G && MODEL.UG', null, { timeout: 60000 });
  const r = await o.p.evaluate(s => { P.br.eqSa = SA_T.map(T => T === 0 ? 0.20 : Math.max(0.02, 0.20 / (1 + T))); eval('(' + s + ')')(); recompute();
    document.getElementById('btn-abx-send').click(); const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^bridgeSuite\.v1\.abutmentLoads/.test(k)) ls[k] = localStorage.getItem(k); }
    return { ls, sc: eqSite().sc, As: eqSite().As }; }, setup.toString());
  await new Promise(res => setTimeout(res, 300));
  r.errs = o.errs; await o.b.close(); return r;
}
// the calculator: pull, optionally tick the owner group, apply; then Extreme Event I on and k_h0
async function pull(ls, tickOwner) {
  const o = await openPage(ABF, { ls, vw: 1400, vh: 1000 });
  await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
  const r = await o.p.evaluate(t => {
    const sc0 = S.seismic.siteClass, ow0 = S.own.owner;
    document.getElementById('axh-pull').click();
    const g = Object.fromEntries([...document.getElementById('axh-dlg').querySelectorAll('input[data-axh-g]')].map(c => [c.getAttribute('data-axh-g'), { on: c.checked, dis: c.disabled }]));
    const txt = document.getElementById('axh-dlg').innerText;
    if (t) { const c = document.querySelector('#axh-dlg input[data-axh-g="owner"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }
    document.getElementById('axh-apply').click();
    S.seismic.on = true; recalcAll();
    return { g, txt, sc0, ow0, sc: S.seismic.siteClass, own: S.own.owner, As: +S.seismic.As, kh0: LAST_R.seis && LAST_R.seis.kh0, kh0f: LAST_R.seis && LAST_R.seis.kh0f, kh: LAST_R.seis && LAST_R.seis.kh, thd: LAST_R.seis && LAST_R.seis.thd, notes: (S.subloadsSrc || {}).notes || [] };
  }, !!tickOwner);
  r.errs = o.errs; await o.b.close(); return r;
}

console.log('A. SubLoads send: site class and owner in the definition block');
const sB = await subloadsSend(() => { P.br.eqSiteClass = 'B'; P.br.owner = 'aashto'; });
const pB = JSON.parse(sB.ls[NS + 'abutmentLoads']), dB = pB.abutments[0].definition;
check(dB.seismic.siteClass === 'B' && dB.owner === 'AASHTO' && pB.schemaVersion === 1, 'definition.seismic.siteClass "B", definition.owner "AASHTO", schemaVersion 1');
check(near(sB.As, 0.20, 1e-12) && dB.seismic.As === 0.2, 'SubLoads A_s = S_a(0) = 0.20');
check(sB.errs.length === 0, 'SubLoads: no console errors' + (sB.errs.length ? ': ' + sB.errs.join(' | ') : ''));

console.log('B. calculator pull: site class B sets k_h0 = 1.2·A_s');
let r = await pull(sB.ls);
check(r.g.seis.on && !r.g.seis.dis && !r.g.owner.on && !r.g.owner.dis, 'Seismic A_s group ticked; owner group offered unticked');
check(r.sc0 === '' && r.sc === 'B', 'site class "" -> "B"');
check(near(r.As, 0.20, 1e-12) && r.kh0f === 1.2 && near(r.kh0, 0.24, 1e-12), 'A_s = 0.20, k_h0 = 1.2 × 0.20 = 0.24 [11.6.5.2.1]: ' + r.kh0);
check(near(r.kh, 0.12, 1e-12) && near(r.thd, 6.8428, 1e-3), 'k_h = 0.5 × 0.24 = 0.12, θ_MO = 6.843°: ' + [r.kh, r.thd]);
check(r.notes.some(n => /site class B from SubLoads/.test(n)), 'S.subloadsSrc.notes records the site class');
check(r.own === r.ow0, 'owner not changed (group unticked)');
check(r.errs.length === 0, 'no console errors' + (r.errs.length ? ': ' + r.errs.join(' | ') : ''));

console.log('B2. site class D: k_h0 = A_s');
const sD = await subloadsSend(() => { P.br.eqSiteClass = 'D'; });
r = await pull(sD.ls);
check(r.sc === 'D' && r.kh0f === 1 && near(r.kh0, 0.20, 1e-12), 'site class D, k_h0 = A_s = 0.20: ' + r.kh0);

console.log('C. an earlier hand-off (no siteClass / owner): as before');
const old = JSON.parse(JSON.stringify(sB.ls)); const pO = JSON.parse(old[NS + 'abutmentLoads']);
pO.abutments.forEach(a => { if (a.definition) { delete a.definition.seismic.siteClass; delete a.definition.owner; } });
old[NS + 'abutmentLoads'] = JSON.stringify(pO); Object.keys(old).filter(k => /\.by\.subloads\./.test(k)).forEach(k => { delete old[k]; });
r = await pull(old);
check(r.g.owner.dis && /not sent \(an earlier SubLoads\)/.test(r.txt), 'owner group disabled: not sent');
check(r.g.seis.on && r.sc === '' && r.kh0f === 1 && near(r.As, 0.20, 1e-12) && near(r.kh0, 0.20, 1e-12), 'A_s 0.20 imported, site class unchanged (""), k_h0 = A_s = 0.20 (as before): ' + r.kh0);
check(near(r.kh, 0.10, 1e-12) && near(r.thd, 5.7106, 1e-3), 'k_h = 0.5 × 0.20 = 0.10, θ_MO = 5.711° (as before): ' + [r.kh, r.thd]);
check(r.errs.length === 0, 'no console errors' + (r.errs.length ? ': ' + r.errs.join(' | ') : ''));

console.log('D. owner MassDOT, owner group ticked');
const sM = await subloadsSend(() => { P.br.eqSiteClass = 'B'; P.br.owner = 'massdot'; });
check(JSON.parse(sM.ls[NS + 'abutmentLoads']).abutments[0].definition.owner === 'MassDOT', 'definition.owner "MassDOT"');
r = await pull(sM.ls, true);
check(r.ow0 === 'AASHTO' && r.own === 'MassDOT' && r.notes.some(n => /owner MassDOT from SubLoads/.test(n)), 'owner AASHTO -> MassDOT, recorded');
check(r.errs.length === 0, 'no console errors' + (r.errs.length ? ': ' + r.errs.join(' | ') : ''));

console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
