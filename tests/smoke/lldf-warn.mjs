#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLWD (2026-12-01) warnings and display. Headless Chromium, file://:
//   1. I7: spread boxes (b/c) skewed with S = 13 ft: the 6.0–11.5 ft range of the skew shear correction (Table 4.6.2.2.3c-1) is flagged;
//      adjacent boxes (f) skewed with d = 65 in: the 17–60 in range is flagged; in range: no such note;
//      CTBC (2026-12-22): checked at each girder's own S (bays 9, 16, 9 ft: B2, B3 at 12.5 ft flagged, S_avg 11.33 ft);
//   2. the stiffness-term step prints t_s = 8.5 (was 9); 3. the W36x150 library pick takes the AISC v16 values (A 44.3, d 35.9);
//   4. the simplified K_g basis without a section: the Report links K_g to the simplified step (no dead link); no console errors.
//   node tests/smoke/lldf-warn.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const W = re => p.evaluate(s => window.lldfLast.R.warnings.some(w => new RegExp(s).test(w.msg)), re);
  await set({ ts: 8.5 }); check(await p.evaluate(() => [...document.querySelectorAll('.calcstep')].some(e => /Deck stiffness term/.test(e.textContent) && /×8\.5/.test(e.textContent.replace(/\s/g, '')))), '2. t_s 8.5 in the stiffness-term step');
  await set({ bridgeType: 'bc', depth: 42, skew: 20, spacings: [13, 13, 13] }); check(await W('outside the range 6\\.0 ≤ S ≤ 11\\.5 ft'), '1. b/c S 13 ft skewed: range flagged');
  await set({ spacings: [9, 9, 9] }); check(!(await W('outside the range 6\\.0 ≤ S ≤ 11\\.5 ft')), '1. b/c S 9 ft: no note');
  await set({ spacings: [9, 16, 9] });   // CTBC (2026-12-22): S_avg 11.33 ft in range, B2 / B3 at their own S = 12.5 ft out of it
  check(await W('11\\.5 ft of the skew shear correction for spread boxes \\(Table 4\\.6\\.2\\.2\\.3c-1\\) at B2 \\(12\\.50 ft\\), B3 \\(12\\.50 ft\\)\\. '), '1. CTBC b/c bays 9, 16, 9 ft: B2, B3 flagged at their own S (S_avg in range)');
  await set({ bridgeType: 'f', depth: 65, spacings: [4, 4, 4, 4, 4], OL: 0.5, OR: 0.5, skew: 10 }); check(await W('outside the range 17 ≤ d ≤ 60 in'), '1. f d 65 in skewed: range flagged');
  await set({ bridgeType: 'a', kgMode: 'entered', depth: 36, spacings: [9, 9, 9, 9], OL: 3.5, OR: 3.5, skew: 0, stdSection: 'w36x150' });
  check(await p.evaluate(() => $('A').value === '44.3' && $('depth').value === '35.9'), '3. W36x150: A 44.3, d 35.9');
  await set({ kgMode: 'simple', I: 0, A: 0 }); await p.evaluate(() => [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(x => x.dataset.k === 'report').click()); await p.waitForTimeout(1500);
  check(await p.evaluate(() => !!window.lldfLast && /simplified/.test(document.getElementById('lldfRptView').textContent)), '4. simplified basis without a section: Report renders');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
