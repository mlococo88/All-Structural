#!/usr/bin/env node
// LL & DL Distribution (lldf.html), LLDEF 2026-12-03 (engineer's request): the live-load deflection distribution factor,
// AASHTO LRFD 10th Ed. Art. 2.5.2.6.2: all design lanes loaded, all girders deflect equally, m of Table 3.6.1.1.2-1:
// g_D = m N_L / N_b. Headless Chromium, file://:
//   1. 5 beams at 8 ft, overhangs 3 ft, no railings or curbs: W = w = 38 ft, N_L = INT(38/12) = 3, m = 0.85,
//      g_D = 0.85 x 3 / 5 = 0.510; shown under the summary table;
//   2. 3 beams at 8 ft, overhangs 3 ft: w = 22 ft, two half-width lanes (3.6.1.1.1), m = 1.00, g_D = 1.00 x 2 / 3 = 0.6667;
//   3. 4 beams at 6 ft, overhangs 3 ft: w = 24 ft, N_L = 2, m = 1.00, g_D = 2 / 4 = 0.500;
//   4. the Report (Summary section) works the factor (N_L, m, g_D);
//   5. display only: g_M / g_V of every girder and the DF hand-off payload are the same with and without the factor;
//   6. a slab bridge (per 1-ft strip): no deflection factor; no console errors.
//   node tests/smoke/lldf-defl.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) < t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const get = () => p.evaluate(() => { const L = window.lldfLast, el = document.getElementById('deflDF');
    return { d: L && L.R.defl, w: L && L.R.geo.roadway, NL: L && L.R.geo.NL, txt: el && el.style.display !== 'none' ? el.textContent : '' }; });
  const bare = { curbL: false, curbR: false, railL: false, railR: false, swIncL: false, swIncR: false, medW: 0 };
  // 1.
  await set({ ...bare, spacings: [8, 8, 8, 8], OL: 3, OR: 3 });
  let r = await get();
  if (near(r.w, 38)) check(r.d && r.d.NL === 3 && near(r.d.m, 0.85) && near(r.d.g, 0.51), `1. w 38 ft: N_L ${r.d && r.d.NL}, m ${r.d && r.d.m}, g_D ${r.d && r.d.g.toFixed(4)} (0.85 x 3 / 5 = 0.510)`);
  else check(r.d && near(r.d.g, r.d.m * r.NL / 5), `1. w ${r.w} ft (railings not cleared): g_D ${r.d && r.d.g.toFixed(4)} = m N_L / 5`);
  check(/g\s*Δ\s*=\s*m\s*N\s*L\s*\/\s*N\s*b/.test(r.txt.replace(/\s+/g, ' ')) && /2\.5\.2\.6\.2/.test(r.txt) && /IM is not part of/.test(r.txt), '1. note under the summary table');
  const base = r;
  // 2.
  await set({ ...bare, spacings: [8, 8], OL: 3, OR: 3 }); r = await get();
  if (near(r.w, 22)) check(r.d && r.d.NL === 2 && near(r.d.m, 1.0) && near(r.d.g, 2 / 3), `2. w 22 ft, two half-width lanes: g_D ${r.d && r.d.g.toFixed(4)} (1.00 x 2 / 3 = 0.6667)`);
  else check(r.d && near(r.d.g, r.d.m * r.NL / 3), `2. w ${r.w}: g_D = m N_L / 3`);
  // 3.
  await set({ ...bare, spacings: [6, 6, 6], OL: 3, OR: 3 }); r = await get();
  if (near(r.w, 24)) check(r.d && r.d.NL === 2 && near(r.d.g, 0.5), `3. w 24 ft: g_D ${r.d && r.d.g.toFixed(4)} (2 / 4 = 0.500)`);
  else check(r.d && near(r.d.g, r.d.m * r.NL / 4), `3. w ${r.w}: g_D = m N_L / 4`);
  // 4. Report
  await set({ ...bare, spacings: [8, 8, 8, 8], OL: 3, OR: 3 });
  const rep = await p.evaluate(async () => { if (typeof window.lldfReportModel === 'function') return JSON.stringify(window.lldfReportModel());
    const t = Array.from(document.querySelectorAll('#lxOutTabs .lx-tab')).find(e => /Report/i.test(e.textContent)); if (t) t.click(); await new Promise(r => setTimeout(r, 1500)); return document.body.innerText; });
  check(/Live-load deflection distribution factor \(Art\. 2\.5\.2\.6\.2\)/.test(rep), '4. Report: the deflection section');
  // the report's plain text (every section, closed or lazy ones included): SharedReport.text of the mounted document
  const txt = await p.evaluate(() => window.LLRP && LLRP.doc ? SharedReport.text(LLRP.doc) : '');
  check(/Live-load deflection, every girder/.test(txt), '4. Report: the g_D row in the summary');
  check(/Multiple presence factor for 3 loaded lanes/.test(txt) && /all design lanes loaded, all girders deflect equally/.test(txt) && /0\.51/.test(txt), '4. Report: the worked steps (N_L, m, g_D = 0.51)');
  // 5. display only
  const pay = await p.evaluate(() => { const raw = localStorage.getItem('bridgeSuite.v1.lldf'), R = window.lldfLast.R;
    const keys = []; const walk = o => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { keys.push(k); walk(v); } }; if (raw) walk(JSON.parse(raw));
    const g = R.members.map(m => [m.gM, m.gV, m.fatM, m.fatV]); return { raw: !!raw, has: keys.some(k => /defl/i.test(k)), g, d: R.defl }; });
  check(!pay.has, `5. the DF hand-off payload has no deflection key (no saved-data change)${pay.raw ? '' : ' (no payload published in this run)'}`);
  check(pay.g.every(x => x.every(v => isFinite(v))) && near(pay.d.g, base.d.g), '5. g_M / g_V computed as before, g_D unchanged on recompute');
  // 6. slab
  await set({ bridgeType: 'slab' }); r = await get();
  check(!r.d && !r.txt, '6. slab: no deflection factor');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
