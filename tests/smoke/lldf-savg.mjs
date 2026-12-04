#!/usr/bin/env node
// LL & DL Distribution (lldf.html), LLDF-SAVG 2026-12-03 (engineer's decision): non-uniform girder spacing. Every S-based approximate
// equation uses the average spacing S_avg = sum S_i / (N_b - 1) (AASHTO LRFD 10th Ed. C4.6.2.2.1); a warning shows only when a bay differs
// from S_avg by more than an editable limit (default 25 %, saved as the optional input spacingFlagPct). Headless Chromium, file://:
//   1. type (k), 5 beams, bays 8 / 10 / 12 / 8 ft (S_avg = 9.5): every interior girder has S = 9.5 ft and the same g_M / g_V; the
//      largest bay difference is (12 - 9.5) / 9.5 = 26.3 % > 25 %: the warning names bay 3; the note under the layout says S_avg 9.5 ft;
//   2. the limit raised to 30 %: no warning; saved and restored with the project; a save without the field (older projects) = 25 %;
//   3. uniform spacing 9 ft: no warning, factors as the per-member basis;
//   4. owner CTDOT with non-uniform spacing: the CTDOT uniform-spacing warning still shows;
//   5. the worked steps show the average-spacing step; no console errors.
//   node tests/smoke/lldf-savg.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) < t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const get = () => p.evaluate(() => { const L = window.lldfLast; return { S: L.R.members.map(m => m.S), gM: L.R.members.map(m => m.gM), gV: L.R.members.map(m => m.gV),
    w: L.R.warnings.map(w => w.msg), note: document.getElementById('spAvgNote').textContent, flag: L.p.spacingFlagPct, basis: L.p.spacingBasis }; });
  const spW = r => r.w.find(m => /^Beam spacing varies by up to /.test(m)) || '';
  // 1.
  await set({ owner: 'AASHTO', bridgeType: 'k', spacings: [8, 10, 12, 8], spVarLim: 25 });
  let r = await get();
  check(r.basis === 'avg' && r.flag === 25, `1. the page asks for S_avg (basis ${r.basis}, limit ${r.flag} %)`);
  check([1, 2, 3].every(j => near(r.S[j], 9.5)) && near(r.gM[1], r.gM[2]) && near(r.gM[2], r.gM[3]) && near(r.gV[1], r.gV[3]), `1. interior girders at S = 9.5 ft: g_M ${r.gM.slice(1, 4).map(x => x.toFixed(4)).join(' / ')}`);
  check(/26\.3%/.test(spW(r)) && /bay 3 at 12\.00 ft/.test(spW(r)) && /25% limit/.test(spW(r)), '1. warning: 26.3 % at bay 3 over the 25 % limit — ' + spW(r).slice(0, 110));
  check(/S\s*avg\s*=\s*9\.50 ft/.test(r.note) && /over the 25% limit/.test(r.note), '1. note under the layout: ' + r.note);
  // 2.
  await set({ spVarLim: 30 }); r = await get();
  check(!spW(r) && r.flag === 30 && /\(limit 30%\)/.test(r.note), '2. limit 30 %: no warning');
  const snap = await p.evaluate(() => JSON.stringify(serialize(false)));
  check(JSON.parse(snap).inputs.spacingFlagPct === 30, '2. saved as inputs.spacingFlagPct = 30');
  await p.evaluate(() => { document.getElementById('spVarLim').value = 25; });
  await p.evaluate(s => { applyState(JSON.parse(s)); run(); }, snap); r = await get();
  check(r.flag === 30 && await p.evaluate(() => document.getElementById('spVarLim').value === '30'), '2. restored: 30 %');
  await p.evaluate(s => { const o = JSON.parse(s); delete o.inputs.spacingFlagPct; applyState(o); run(); }, snap); r = await get();
  check(r.flag === 25 && /26\.3%/.test(spW(r)), '2. an older save without the field: 25 %, warning back');
  // 3.
  await set({ spacings: [9, 9, 9, 9] }); r = await get();
  check(!spW(r) && r.S.slice(1, 4).every(s => near(s, 9)), '3. uniform 9 ft: no warning, S = 9 ft');
  // 4.
  await set({ owner: 'CTDOT', spacings: [8, 10, 12, 8] }); r = await get();
  check(r.w.some(m => /CTDOT BRSDM Vol\. 2 4\.6\.2\.2\.1: the girder spacings are not uniform/.test(m)) && !!spW(r), '4. CTDOT: the uniform-spacing warning and the S_avg flag both show');
  await set({ owner: 'AASHTO' });
  // 5.
  const st = await p.evaluate(() => [...document.querySelectorAll('.calcstep')].some(e => /Average girder spacing/.test(e.textContent)));
  check(st, '5. worked steps: the average-spacing step');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
