#!/usr/bin/env node
// LL & DL Distribution (lldf.html), LLDSP (2026-12-24): display fixes of the detailed review. Headless Chromium, file://:
//   1. Report, types k, next, g: every § link resolves (no "§?"), no raw LaTeX ("{,}", "$"), no x_y symbols outside equations and figures;
//      K_g with thousands separators;
//   2. t_s > 0 on a type without a deck slab (g, sdb): the warning at the t_s input, on the Dead load tab and in the notes; none at t_s = 0
//      or for type k; DC1 unchanged by the warning (t_s stays as entered: 8 in x 9.75 ft x 0.150 kcf = 0.975 klf);
//   3. lever rule tab: an interior type (k) girder's lever value is "largest", for comparison; an exterior girder's "governs"; NEXT F: the
//      exterior stem (lever 0.360 on the default layout: 1.2 x 0.5 x (5 - 2)/5) and "not used" for an interior beam;
//   4. range table: S = 9.75 ft shown as checked (not 10 ft); NEXT F's stem rows; captions keep their capitals; no console errors;
//   5. continuous spans 110 / 140 / 110 ft (SHLL-W): L = 140 ft in span 2, 125 ft at pier 1; the span length rule in the steps and the Report.
//   node tests/smoke/lldf-display.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(900);
  const set = async (id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); }, [id, v]); await p.waitForTimeout(300); };
  const tab = async k => { await p.evaluate(k => document.querySelector(`#lxOutTabs .lx-tab[data-k="${k}"]`).click(), k); await p.waitForTimeout(300); };
  const txt = id => p.evaluate(id => { const e = document.getElementById(id); return e.hidden ? '' : e.textContent; }, id);
  for (const t of ['k', 'next', 'g']) {
    await set('bridgeType', t); await tab('report'); await p.waitForSelector('.rp-doc'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => { const c = document.querySelector('.lldf-rptview').cloneNode(true); c.querySelectorAll('.katex-mathml,svg,style').forEach(e => e.remove());
      const s = c.textContent; return { q: s.includes('§?'), tex: /\{,\}|\$/.test(s), raw: [...new Set(s.match(/[A-Za-zθγΔ]_[A-Za-z0-9]+/g) || [])], kg: /1,627,314/.test(s) }; });
    check(!r.q && !r.tex && !r.raw.length, `1. Report, type ${t}: links resolve, no raw notation ${r.raw.join(' ')}`);
    if (t !== 'g') check(r.kg, `1. Report, type ${t}: K_g 1,627,314`);
  }
  const W = /no structural deck slab/, dc1 = () => p.evaluate(() => document.querySelectorAll('#mdDistBody tr')[1].cells[3].textContent);
  for (const t of ['g', 'sdb']) {
    await set('bridgeType', t); await set('ts', '8');
    check(W.test(await txt('tsWarn')) && W.test(await txt('mdDistNote')) && W.test(await txt('notes')), `2. type ${t}, t_s 8 in: warning at the input, on the Dead load tab and in the notes`);
    check(await dc1() === '0.975', `2. type ${t}: t_s stays as entered, DC1 0.975 klf`);
    await set('ts', '0');
    check(!W.test(await txt('tsWarn') + await txt('mdDistNote') + await txt('notes')) && await dc1() === '0.000', `2. type ${t}, t_s 0: no warning, no deck weight`);
  }
  await set('ts', '8'); await set('bridgeType', 'k');
  check(!W.test(await txt('tsWarn') + await txt('notes')), '2. type k: no warning');
  await set('memberSelect', '1');
  const L = () => txt('leverConfigs'), C = () => txt('cap-lever');
  check(/For comparison only/.test(await L()) && /LARGEST/.test(await L()) && !/GOVERNS/.test(await L()) && /not used in the design/.test(await C()), '3. type k interior: the lever value is for comparison');
  await set('memberSelect', '0'); check(/GOVERNS/.test(await L()) && !/comparison/.test(await L() + await C()), '3. type k exterior: governs');
  await tab('appl'); check(/S = 9\.75 ft/.test(await txt('applTable')), '4. range table: S = 9.75 ft');
  check(/5 × AASHTO I-beam/.test(await txt('cap-xsec')), '4. Figure 1 caption: AASHTO I-beam');
  await set('bridgeType', 'next');
  check(/0\.360/.test(await L()) && /B1a/.test(await p.evaluate(() => document.getElementById('fig-lever').textContent)), '3. NEXT F exterior stem: lever rule 0.360, stems drawn');
  check(await p.evaluate(() => !document.querySelector('#lxOutTabs .lx-tab[data-k="lever"]').hidden), '3. NEXT F: the Lever rule tab is shown');
  await set('memberSelect', '1'); check(/lever rule not used/.test(await L()), '3. NEXT F interior: not used');
  check(/S = 4\.875 ft/.test(await txt('applTable')) && /813,657/.test(await txt('applTable')), '4. NEXT F range table on the stem values');
  await tab('steps'); check(!/\{,\}/.test(await p.evaluate(() => { const c = document.getElementById('steps').cloneNode(true); c.querySelectorAll('.katex').forEach(e => e.remove()); return c.textContent; })), '4. NEXT F worked steps: no raw LaTeX');
  await set('bridgeType', 'k');   // 5.
  for (const [rg, L] of [['s1', 140], ['p0', 125]]) {
    await p.evaluate(r => { state.spans = [110, 140, 110]; state.region = r; renderSpanRows(); run(); }, rg);
    const own = /own L, also inside a pier region/; await tab('steps'); const st = await txt('steps');
    await tab('report'); await p.waitForSelector('.rp-doc'); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ L: window.lldfLast.p.L, t: document.querySelector('.rp-doc').textContent, bad: /undefined|NaN/.test(document.querySelector('.rp-doc').textContent) }));
    check(r.L === L && own.test(st) && own.test(r.t) && /take the factor of the span region, not the pier region/.test(r.t) && /C4\.6\.2\.2\.1-1/.test(r.t) && !/C4\.6\.2\.2\.1-2/.test(r.t + st) && !r.bad, `5. spans 110/140/110, region ${rg}: L = ${r.L} ft, the rule in the steps and the Report`); }
  check(errs.length === 0, 'no console errors ' + errs.join('; ').slice(0, 200));
} finally { await b.close(); }
console.log(F ? `${F} of ${N} checks FAILED` : `all ${N} checks pass`); process.exit(F ? 1 : 0);
