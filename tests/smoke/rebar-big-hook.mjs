#!/usr/bin/env node
// RBDX regression (2026-12-08): Development & Splice tab of Concrete Beam Capacity, AASHTO standard hooks of #14 and #18 bars.
//  - AASHTO LRFD 10th Ed. 5.10.8.2.4 covers #11 and smaller; its commentary (C5.10.8.2.4, p. 5-195, after ACI 318-19) doubles l_dh of
//    Eq. 5.10.8.2.4a-1 for #14/#18 as a conservative estimate. Hand check, #14 (d_b = 1.693 in, A_b = 2.25 in^2), f_y = 60 ksi,
//    f'c = 4.0 ksi, normalweight, uncoated, lambda_rl = lambda_rc = 1.0 (tool defaults): R = 5.5 d_b = 9.3115 in, v = 0.65,
//    F_h = 1.693 x 9.3115 x 0.65 x 4.0 = 40.99 kip, l_db = 0.17 x 1.693 x ((60 - 40.99/2.25)/(1.97 x 4^0.25))^2 = 64.74 in,
//    l_d + R + d_b/2 = 74.89 in; before l_dh = 74.89 in, after 2.0 x 74.89 = 149.79 in. #18: 99.87 -> 199.73 in.
//  - #11 (AASHTO) and every ACI result are unchanged (ACI 318-19 Table 25.4.3.2 already takes psi_r = 1.6 and psi_o = 1.25 for
//    #14/#18, the product 2.0 that the AASHTO commentary refers to): ACI #14 65.86 in, #18 101.38 in.
//  - Tab, validation notice, Report step and bar schedule footnote show the doubling; 0 console errors; no sideways scroll at 390 px.
//   node tests/smoke/rebar-big-hook.mjs [--file <Concrete Beam Capacity.html>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = path.resolve(arg('file', path.join(REPO, 'Concrete Beam Capacity.html')));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const devF = async p => { await p.waitForSelector('#suite-frame-dev', { state: 'attached' }); const f = await (await p.$('#suite-frame-dev')).contentFrame();
  await f.waitForFunction(() => typeof computeFactors === 'function' && document.getElementById('dashboard') && document.getElementById('dashboard').textContent.length > 20, null, { timeout: 30000 }); await p.waitForTimeout(800); return f; };
const set = (f, o, tab) => f.evaluate(([o, tab]) => {
  for (const [id, v] of Object.entries(o)) { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v;
    e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
  const b = document.querySelector('.tab[data-tab="' + tab + '"]'); if (b) b.click(); else { currentTab = tab; render(); }
}, [o, tab]);
const get = f => f.evaluate(() => { const inp = readInputs(), fa = computeFactors(inp), h = calcHook(inp, fa);
  return { h, text: document.getElementById('tabcontent').textContent.replace(/\s+/g, ' '), body: (() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' '); })(),
    rbr: JSON.stringify(rbrModel()) }; });
const near = (a, b, t = 0.01) => Math.abs(a - b) < t;

for (const vw of [1400, 390]) {
  const { b, p, errs } = await openPage(FILE, { hash: '#dev', vw, vh: 900 });
  const f = await devF(p);
  console.log('--- viewport ' + vw + ' px');
  await set(f, { codeSel: 'AASHTO', barSize: '14', fy: '60000', fc: '4000', hookConfined: false }, 'hook'); await p.waitForTimeout(500);
  let r = await get(f);
  ok(near(r.h.ldh_eq, 74.89) && r.h.big === 2 && near(r.h.ldh_calc, 2 * r.h.ldh_eq, 1e-9) && near(r.h.ldh, 149.79),
    `AASHTO #14: l_d + R + d_b/2 = ${r.h.ldh_eq.toFixed(2)} (74.89), l_dh = ${r.h.ldh.toFixed(2)} (149.79; before 74.89)`);
  ok(r.text.includes('#14 and #18: outside that scope') && r.text.includes('#14: the hook provisions of §5.10.8.2.4 are validated for #11 and smaller bars only'), 'tab: narrative and step note');
  ok(r.text.includes('C5.10.8.2.4 (#14/#18 doubled)'), 'tab: equation reference names the doubling');
  ok(r.body.includes('For #14, l_dh of Eq. 5.10.8.2.4a-1 is doubled as a conservative estimate') && !r.body.includes('with no increase applied'), 'validation notice: doubled (old "no increase" text gone)');
  ok(r.rbr.includes('doubled, a conservative estimate outside the #11-and-smaller scope of 5.10.8.2.4') && r.rbr.includes('C5.10.8.2.4 (p. 5-195), after ACI 318-19') && r.rbr.includes('2.0\\\\times'), 'Report: step label, reference and 2.0 factor');
  await set(f, { hookConfined: true }, 'hook'); await p.waitForTimeout(300); r = await get(f);
  ok(near(r.h.ldh, 149.79) && r.h.conf === 1, `AASHTO #14 with ties ticked: no 0.8 factor, still ${r.h.ldh.toFixed(2)}`);
  await set(f, { barSize: '18', fy: '80000' }, 'hook'); await p.waitForTimeout(300); r = await get(f);
  ok(r.body.includes('bars larger than #14 of Grade 75 or higher should not be bent'), '#18, f_y 80 ksi: CRSI note');
  await set(f, { fy: '60000', hookConfined: false }, 'hook'); await p.waitForTimeout(300); r = await get(f);
  ok(near(r.h.ldh_eq, 99.87) && near(r.h.ldh, 199.73), `AASHTO #18: l_dh = ${r.h.ldh.toFixed(2)} (199.73; before 99.87)`);
  ok(!r.body.includes('should not be bent'), '#18, f_y 60 ksi: no CRSI note');
  await set(f, { barSize: '11' }, 'hook'); await p.waitForTimeout(300); r = await get(f);
  ok(r.h.big === 1 && near(r.h.ldh, 66.07) && !r.text.includes('validated for #11 and smaller bars only'), `AASHTO #11 unchanged: ${r.h.ldh.toFixed(2)} (66.07)`);
  await set(f, {}, 'batch'); await p.waitForTimeout(300); r = await get(f);
  ok(r.text.includes('Hook #14/#18: l_dh of Eq. 5.10.8.2.4a-1 doubled') && r.rbr.includes('Hook #14/#18:'), 'bar schedule footnote (tab and Report)');
  await set(f, { codeSel: 'ACI', barSize: '14' }, 'hook'); await p.waitForTimeout(300); r = await get(f);
  ok(near(r.h.ldh, 65.86) && !r.body.includes('Hook #14/#18'), `ACI #14 unchanged: ${r.h.ldh.toFixed(2)} (65.86)`);
  await set(f, { barSize: '18' }, 'hook'); await p.waitForTimeout(300); r = await get(f);
  ok(near(r.h.ldh, 101.38), `ACI #18 unchanged: ${r.h.ldh.toFixed(2)} (101.38)`);
  const sw = await f.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const sw2 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(sw <= 0 && sw2 <= 0, `no sideways page scroll (frame ${sw}, page ${sw2})`);
  ok(errs.length === 0, 'console errors: ' + errs.length + (errs.length ? ' ' + errs.slice(0, 2).join(' | ') : ''));
  await b.close();
}
console.log(fails ? fails + ' FAIL' : 'ALL PASS'); process.exit(fails ? 1 : 0);
