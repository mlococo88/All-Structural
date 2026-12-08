#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLCT (2026-12-01) CTDOT BRSDM Release 1 Vol. 2 rules. Headless Chromium, file://:
//   1. 5.4.2.4: owner CTDOT, w_c = 0.145 kcf in E_c whatever f'c: girder 8 / deck 4 ksi, n = (8/4)^0.33 = 1.26 (AASHTO / other owners 1.31);
//   2. 4.6.2.2.1aCT: type (f), 6 boxes of 48 in at 4 ft, each I entered (170,000 × 5 and 340,000): every superimposed load and the deck go by I_k/ΣI
//      (the stiff box: 340,000 / 1,190,000 = 0.2857 of each load); blank: as before;
//   3. 4.6.2.2.1: non-uniform spacing → warning; uniform → none; 4. CTDOT defaults 0.155 kcf; no console errors.
//   node tests/smoke/lldf-ctdot.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  await set({ fcGirder: 8, fcDeck: 4 }); check(await p.evaluate(() => $('n').value === '1.31'), '1. MassDOT: n 1.31');
  await set({ owner: 'CTDOT' }); check(await p.evaluate(() => $('n').value === '1.26' && $('uwConc').value === '0.155'), '1. CTDOT: n = 1.26 (w_c 0.145), unit weights 0.155');
  check(await p.evaluate(() => window.lldfLast.R.warnings.some(w => /CTDOT BRSDM Vol. 2 4\.6\.2\.2\.1: the members should be parallel/.test(w.msg))) &&
    !(await p.evaluate(() => window.lldfLast.R.warnings.some(w => /spacings are not uniform/.test(w.msg)))), '3. uniform spacing: the info note only');
  await set({ spacings: [9.75, 9.0, 9.75, 9.75] }); check(await p.evaluate(() => window.lldfLast.R.warnings.some(w => /spacings are not uniform/.test(w.msg) && w.level === 'warn')), '3. non-uniform spacing warning');
  await set({ bridgeType: 'f', spacings: [4, 4, 4, 4, 4], OL: 0.5, OR: 0.5, boxB: 48, curbL: true, curbR: true, wsThk: 3 });
  const a = await p.evaluate(() => window.MD.distribute(readInputs(), window.lldfLast.R.geo).rows.map(r => [r.dc2, r.dw, r.deckDC1]));
  await set({ ctBoxI: '170000, 170000, 170000, 170000, 170000, 340000' });
  const c = await p.evaluate(() => { const D = window.MD.distribute(readInputs(), window.lldfLast.R.geo); return { r: D.rows.map(r => [r.dc2, r.dw, r.deckDC1]), w: D.ctW }; });
  const tot = k => a.reduce((s, r) => s + r[k], 0);
  check(c.w && Math.abs(c.w[5] - 340000 / 1190000) < 1e-12 && [0, 1, 2].every(k => Math.abs(c.r[5][k] - tot(k) * c.w[5]) < 1e-9 && Math.abs(c.r[0][k] - tot(k) * c.w[0]) < 1e-9),
    `2. I_k/ΣI: B6 share ${c.w && c.w[5].toFixed(4)}; DC2 ${c.r[5][0].toFixed(4)} = ${tot(0).toFixed(4)} × w`);
  await set({ ctBoxI: '' }); const z = await p.evaluate(() => window.MD.distribute(readInputs(), window.lldfLast.R.geo).rows.map(r => [r.dc2, r.dw, r.deckDC1]));
  check(JSON.stringify(z) === JSON.stringify(a), '2. blank: as before');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
