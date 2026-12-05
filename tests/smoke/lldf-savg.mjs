#!/usr/bin/env node
// LL & DL Distribution (lldf.html), non-uniform girder spacing. LLDF-SAVG 2026-12-03 used S_avg in every equation; LLDF-PG (engineer
// 2026-12-05) puts it back to per girder: an interior girder uses the average of its two adjacent bays, an exterior girder its one adjacent
// bay (AASHTO LRFD 10th Ed. 4.6.2.2.1). The warning stays: it shows when a bay differs from S_avg = sum S_i / (N_b - 1) by more than an
// editable limit (default 25 %, saved as the optional input spacingFlagPct). Headless Chromium, file://:
//   1. type (k), 5 beams, bays 8 / 10 / 12 / 8 ft (S_avg = 9.5): girders B1..B5 have S = 8 / 9 / 11 / 10 / 8 ft; interior g_V (Table
//      4.6.2.2.3a-1, 0.2 + S/12 - (S/35)^2) = 0.8839 / 1.0179 / 0.9517; the largest bay difference is (12 - 9.5) / 9.5 = 26.3 % > 25 %:
//      the warning names bay 3 and says each girder's own spacing is used; the note under the layout says per girder and S_avg 9.5 ft;
//   2. the limit raised to 30 %: no warning; saved and restored with the project; a save without the field (older projects) = 25 %;
//   3. uniform spacing 9 ft: no warning, factors as the per-member basis;
//   4. owner CTDOT with non-uniform spacing: the CTDOT uniform-spacing warning still shows;
//   5. the worked steps show the per-girder spacing step (no average-spacing step); no console errors.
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
  check(!r.basis && r.flag === 25, `1. the page keeps per-girder spacing (no spacingBasis: ${r.basis}; limit ${r.flag} %)`);
  check([8, 9, 11, 10, 8].every((s, j) => near(r.S[j], s)), `1. S per girder = ${r.S.join(' / ')} ft (8 / 9 / 11 / 10 / 8)`);
  check(near(r.gV[1], 0.8839, 5e-5) && near(r.gV[2], 1.0179, 5e-5) && near(r.gV[3], 0.9517, 5e-5), `1. interior g_V = ${r.gV.slice(1, 4).map(x => x.toFixed(4)).join(' / ')} (0.8839 / 1.0179 / 0.9517)`);
  check(r.gM[2] > r.gM[3] && r.gM[3] > r.gM[1], `1. interior g_M follow their own spacing: ${r.gM.slice(1, 4).map(x => x.toFixed(4)).join(' / ')}`);
  check(/26\.3%/.test(spW(r)) && /bay 3 at 12\.00 ft/.test(spW(r)) && /25% limit/.test(spW(r)) && /each girder's own spacing/.test(spW(r)) && !/use S_avg/.test(spW(r)), '1. warning: 26.3 % at bay 3 over the 25 % limit, per girder — ' + spW(r).slice(0, 110));
  check(/each girder's own spacing/.test(r.note) && /S\s*avg\s*=\s*9\.50 ft/.test(r.note) && /over the 25% limit/.test(r.note), '1. note under the layout: ' + r.note);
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
  check(!spW(r) && r.S.every(s => near(s, 9)), '3. uniform 9 ft: no warning, S = 9 ft');
  // 4.
  await set({ owner: 'CTDOT', spacings: [8, 10, 12, 8] }); r = await get();
  check(r.w.some(m => /CTDOT BRSDM Vol\. 2 4\.6\.2\.2\.1: the girder spacings are not uniform/.test(m)) && !!spW(r), '4. CTDOT: the uniform-spacing warning and the 25 % flag both show');
  await set({ owner: 'AASHTO' });
  // 5.
  const st = await p.evaluate(() => { const t = [...document.querySelectorAll('.calcstep')].map(e => e.textContent); return { avg: t.some(x => /Average girder spacing/.test(x)), own: t.some(x => /Governing spacing|Adjacent bay spacing/.test(x)) }; });
  check(!st.avg && st.own, `5. worked steps: the per-girder spacing step, no average-spacing step (${JSON.stringify(st)})`);
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
