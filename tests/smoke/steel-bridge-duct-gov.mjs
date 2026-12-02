#!/usr/bin/env node
// Browser smoke test of DUCT (engineer's report 2026-12-01; display only) in apps/steel-bridge/index.html (headless Chromium, tests/lib.mjs openPage):
// where the ductility check GS5 (D_p ≤ 0.42D_t, Eq. 6.10.7.3-1) governs, the Flexure tab selects the location where the moment check GS6
// is largest (before: the first station of the span, x = 0.01 ft, M_u = 2.5 kip-ft). Made-up bridge: the built-in example with its
// positive-moment segments given a 42 in web and a 22 × 3 in bottom flange (compact, ductility NG at every positive-moment location).
//   1. Flexure tab: the governing row and the selected location are x = 317.00 ft (GS5, ratio 1.091; D_t without the haunch, DUCT-Q2); its checks list GS5 NG and GS6 with
//      M_u = 5182.88 kip-ft; M_u / M_s reads 5182.9; the worked steps hold fx.duct.ok (NG), fx.Mn0 and fx.mn.ok;
//   2. Summary tab: the Flexure, Strength I cell links to x = 317.00 ft. 0 console errors, 0 KaTeX errors.
//   node tests/smoke/steel-bridge-duct-gov.mjs [--shots <dir>]
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const av = process.argv.slice(2), shots = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const FILE = path.join(REPO, 'apps/steel-bridge/index.html'), t0 = Date.now();

const { b, p, errs } = await openPage(FILE, { vw: 1440, vh: 1400, timeout: 90000 });
try {
  await p.evaluate(() => { const M = window.SBDModel, P = M.defaultProject(); P.project.name = 'Made-up bridge (ductility NG)';
    P.girders[0].segments.forEach((s, i) => { if (i % 2 === 0) Object.assign(s, { D: 42, botB: 22, botT: 3 }); });
    M.save(localStorage, P); localStorage.setItem(M.KEYS.ui, JSON.stringify({ otab: 'flex', itab: 'proj' })); });
  await p.reload(); await p.waitForTimeout(1500);
  for (let k = 0; k < 180; k++) { const st = await p.evaluate(() => { const b = document.querySelector('#out #fx_calc'); return b && b.offsetParent ? 'btn' : document.querySelector('#out .steps li') ? 'done' : 'wait'; });
    if (st === 'done') break; if (st === 'btn') await p.click('#out #fx_calc').catch(() => {}); await p.waitForTimeout(1000); }
  await p.waitForSelector('#out .steps li', { state: 'attached', timeout: 120000 }); await p.waitForTimeout(800);
  const F = await p.evaluate(() => {
    const gov = document.querySelector('#out .fx-list tr.fx-gov'), sel = document.querySelector('#out .fx-list tr.sel');
    const head = [...document.querySelectorAll('#out .secHead')].map(h => h.textContent).find(t => /: checks$/.test(t));
    const rows = [...document.querySelectorAll('#out .secHead')].find(h => /: checks$/.test(h.textContent)).parentElement.querySelectorAll('tbody tr');
    const ck = [...rows].map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()));
    const kv = [...document.querySelectorAll('#out .kv > div')].map(d => d.textContent.replace(/\s+/g, ' ').trim());
    const li = id => document.querySelector(`#out [id="st-${id}"]`);
    return { gov: gov && gov.textContent, sel: sel && sel.textContent, same: gov === sel, head, ck, kv, duct: li('fx.duct.ok') ? li('fx.duct.ok').className : null, mn0: !!li('fx.Mn0'), mnok: !!li('fx.mn.ok'), mu: li('fx.Mu') ? li('fx.Mu').textContent : '',
      kx: document.querySelectorAll('#out .katex-error').length };
  });
  assert.ok(F.same, 'the governing row is the selected one'); assert.match(F.gov, /^x = 317\.00 ft/, F.gov); assert.match(F.gov, /GS5 Ductility.*1\.091/);
  assert.match(F.head, /^x = 317\.00 ft: checks$/);
  const g5 = F.ck.find(c => /^GS5/.test(c[0])), g6 = F.ck.find(c => /^GS6/.test(c[0]));
  assert.ok(g5 && g5[1] === '24.62 in' && g5[2] === '22.57 in' && g5[3] === '1.091', JSON.stringify(g5));
  assert.ok(g6 && /^5,?182\.88 kip-ft$/.test(g6[1]) && /^11,?671\.95 kip-ft$/.test(g6[2]) && g6[3] === '0.444', JSON.stringify(g6));
  assert.match(g6[0], /Eq\. 6\.10\.7\.1\.2-2 is calibrated only up to the ductility limit of Art\. 6\.10\.7\.3 \(C6\.10\.7\.1\.2\); ductility is NG, so this M_n is for information\./, 'DUCT-Q1 note on the GS6 row');
  assert.ok(F.kv.some(t => /^Mu \/ Ms ?5,?182\.9 \//.test(t)), JSON.stringify(F.kv));
  assert.match(F.duct || '', /\bng\b/, 'fx.duct.ok marked NG'); assert.ok(F.mn0 && F.mnok, 'the moment check is worked'); assert.match(F.mu, /= 5,?182\.9/);
  assert.equal(F.kx, 0, 'KaTeX errors');
  if (shots) { const el = await p.$('#out .fx-list'); await el.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(shots, 'duct-gov-flexure.png') }); }
  // 2. Summary
  await p.click('#tabBar [data-otab="sum"]');
  await p.waitForFunction(() => [...document.querySelectorAll('#out a, #out td, #out span')].some(e => /x = 317\.00 ft/.test(e.textContent) && /GS5|Ductility/.test((e.closest('tr') || e).textContent)), null, { timeout: 300000 });
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok   steel-bridge-duct-gov: ductility NG governs at x = 317.00 ft (not 0.01 ft), GS6 with M_u = 5182.88 kip-ft worked, Summary links there; 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) { console.log('FAIL steel-bridge-duct-gov\n' + ((e && e.stack) || e) + '\nconsole: ' + errs.join(' | ')); process.exitCode = 1; }
finally { await b.close(); }
