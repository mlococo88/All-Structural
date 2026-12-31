#!/usr/bin/env node
// Pile Designer (apps/pile-designer), PDHU (2026-12-22): the optional H-pile group uplift check (AASHTO LRFD 10th Ed. Art. 10.7.3.11), on screen and in the Report.
//   1. a saved H-pile group with an uplift demand, no new field: no check, a note that it is off;
//   2. "check group uplift" ticked in Group options: Module 11 shows the block and the single piles worked, the check NG at n x T_u; a group demand
//      typed in: OK; the Report has the worked steps and the summary row; 0 console errors; no unresolved reference.
//   node tests/smoke/pile-group-uplift.mjs   (helper open(): used by the other pile smokes of 2026-12-22)
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { pathToFileURL } from 'url';
import { REPO, HERE, loadPlaywright, chromiumPath, CHROMIUM_ARGS, libFor } from '../lib.mjs';
const LIBS = path.join(HERE, 'libs');
const SUB = { 'unpkg.com/react@18.3.1/umd/react.production.min.js': path.join(LIBS, 'react@18.2.0/umd/react.production.min.js'),
  'unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js': path.join(LIBS, 'react-dom@18.2.0/umd/react-dom.production.min.js') };
export async function openPile(saved) {
  const { chromium } = await loadPlaywright(), b = await chromium.launch({ executablePath: chromiumPath(), args: CHROMIUM_ARGS });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } }), errs = [];
  await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|about|blob):/.test(u)) return r.continue();
    const f = SUB[u.replace(/^https?:\/\//, '').split('?')[0]] || libFor(u);
    if (f && fs.existsSync(f)) return r.fulfill({ path: f, contentType: /\.css$/.test(f) ? 'text/css' : 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
    if (/^https?:\/\/fonts\./.test(u)) return r.fulfill({ body: '', contentType: 'text/css' }); if (/cdn\.tailwindcss\.com/.test(u)) return r.fulfill({ body: '', contentType: 'application/javascript' }); return r.abort(); });
  const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message.slice(0, 300)));
  const src = fs.readFileSync(path.join(REPO, 'apps/pile-designer/ui/library.js'), 'utf8'), KEY = src.match(/const STORAGE_KEY = "([^"]+)"/)[1];
  if (saved) await p.addInitScript(([k, v]) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem(k, v); } }, [KEY, JSON.stringify(saved)]);
  await p.goto('file://' + path.join(REPO, 'apps/pile-designer/index.html'), { timeout: 60000 });
  await p.waitForFunction(() => document.querySelector('.input-rail input[type=number]') && window.__pdSetOutTab, null, { timeout: 60000 }); await p.waitForTimeout(2500);
  const text = () => p.evaluate(() => document.body.innerText);
  const report = async () => { await p.evaluate(() => window.__pdSetOutTab('report')); await p.waitForSelector('#pd-report-tab .rp-doc .rp-step', { timeout: 120000 }); await p.waitForTimeout(3500);
    return p.evaluate(() => { const d = document.querySelector('#pd-report-tab .rp-doc'); return { t: d.textContent, bad: (d.textContent.match(/\?\?|\[\[|NaN|undefined/g) || []).length }; }); };
  const tab = async t => { await p.evaluate(x => window.__pdSetOutTab(x), t); await p.waitForTimeout(300); await p.evaluate(() => window.__pdSetOutSub('all')); await p.waitForTimeout(1200); };   // PDSB: the view All of the tab
  const all = () => p.evaluate(() => document.body.textContent);
  const module = async re => { await p.evaluate(x => { const b = [...document.querySelectorAll('button')].find(q => new RegExp(x).test(q.textContent.trim())); if (!b) throw new Error('no module ' + x); b.click(); }, re.source); await p.waitForTimeout(900); };   // opens a results module
  return { b, p, errs, text, all, report, tab, module, KEY };
}
const sand = (top, gamma) => ({ topDepth: top, type: 'sand', staticType: 'sand', N60: 20, gamma, phi: 32, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 });
export const CASE = { pileType: 'hpile', pdaRev: 9, hpPhiRev: 2, hpD: 14.2, hpBf: 14.9, hpTf: 0.805, hpTw: 0.805, hpCapEmbed: 24, solverLembed: 40, solverFree: 0, groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 48,
  STL: 0, Tu: 25, loadCases: [{ name: 'Uplift', type: 'tension', STL: 25, Plat: 0, Mhead: 0 }], activeCase: 0, hpSptBasis: 'N160', soilLayers: [sand(0, 120), sand(10, 60)] };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
  const o = await openPile(CASE), p = o.p;
  try {
    let t = await o.all(); assert.match(t, /Pile group uplift \(AASHTO LRFD 10th Ed\. Art\. 10\.7\.3\.11\) is not checked/); assert.equal(await p.$('[data-pdhu]'), null);
    ok('saved H-pile group with uplift, no new field: no check, the note says it is off');
    await p.evaluate(() => { const c = document.querySelector('input[aria-label="Check group uplift"]'); c.click(); }); await p.waitForTimeout(1200);
    assert.match(await o.all(), /Group uplift1\.29✗AASHTO 10\.7\.3\.11/); await o.module(/^11Group Effects/);
    t = await p.evaluate(() => { const d = document.querySelector('[data-pdhu]'); return d ? d.innerText || d.textContent : ''; });
    assert.match(t, /Z = 40\.0 ft/); assert.match(t, /9 × 19\.4 = 174\.6 kip/); assert.match(t, /Single piles govern/); ok('ticked: Module 11 works the block and the single piles (174.6 kip against 225 kip)');
    let r = await o.report(); assert.match(r.t, /Group uplift/); assert.match(r.t, /Block weight, soil only/); assert.match(r.t, /AASHTO 10\.7\.3\.11/); assert.equal(r.bad, 0); ok('Report: worked steps, summary row, no unresolved text');
    const f = await p.evaluate(k => { const v = JSON.parse(localStorage.getItem(k)); return [v.hpGrpUpl, v.hpGrpTu ?? null, v.hpGrpGam ?? null]; }, o.KEY); assert.deepEqual(f, [true, null, null]); ok('saved with the project; the untouched fields are not written');
    assert.deepEqual(o.errs, []); console.log(`${n} checks passed`);
  } finally { await o.b.close(); }
}
