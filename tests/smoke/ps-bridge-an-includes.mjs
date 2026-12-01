#!/usr/bin/env node
// Browser smoke test of the "Includes:" lines of the PS Bridge Analysis tab (INCL, 2026-12-01; engineer: "the analysis tab ... should clearly
// show what factors are being included in each table and graph"; display only): apps/ps-bridge/index.html, headless Chromium, a new project
// with owner RIDOT (η_I yes), a 6 ft sidewalk on the left (75 psf: the pedestrian load).
//   1. Analysis tab at 1400 px: every card with a table, a key-value list or the envelope graphic starts with its "Includes:" line (.an-incl);
//      the girder elevation's line is in its figure; the values are the engine's (PSBReportData.compute in the page): DF_M, DF_V, η, m, w_PL;
//      a § link of a line opens the Loads & LLDF tab;
//   2. Report: the lines are in it, no "§?" reference, 0 KaTeX errors;
//   3. 390 px: no page-level horizontal scroll.
//   0 console errors.   node tests/smoke/ps-bridge-an-includes.mjs [--shots <dir>]   (--shots: ps-an-includes-*.png at device scale 2)
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const av = process.argv.slice(2), shots = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), t0 = Date.now();
const seed = p => p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.base.owner = 'RIDOT'; P.base.opt.etaI = true;
  P.xs.dl.method = 'massdot'; P.xs.dl.swL = { w: 6, t: 9 }; P.xs.dl.ped = 75; if (P.xs.skews) P.xs.skews = P.xs.skews.map(() => 35);
  localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
async function open(vw, dsf) {
  const o = await openPage(FILE, { vw, vh: 1000, dsf });
  await o.p.waitForSelector('#tabBar [data-otab]'); await seed(o.p); await o.p.reload(); await o.p.waitForSelector('#tabBar [data-otab]');
  await o.p.evaluate(() => document.querySelector('#tabBar [data-otab="an"]').click());
  await o.p.waitForSelector('#out .an-incl[data-incl="fe"]', { timeout: 120000 }); await o.p.waitForTimeout(800);
  return o;
}
const audit = () => {
  const miss = [], keys = [];
  document.querySelectorAll('#out section.sec').forEach(s => { const h = s.querySelector('.secHead'), b = s.querySelector('.secBody'); if (!h || !b || /^Worked steps/.test(h.textContent)) return;
    if (!b.querySelector('table, .kv, #gfx_an')) return;
    const f = b.firstElementChild; if (!(f && f.classList.contains('an-incl'))) miss.push(h.textContent.slice(0, 60)); else keys.push(f.dataset.incl); });
  return { miss, keys, elev: !!document.querySelector('#gfxr_anel .an-incl'), text: [...document.querySelectorAll('#out .an-incl')].map(c => c.textContent).join('\n') };
};

{ const { b, p, errs } = await open(1400, shots ? 2 : 0);
  try {
    const r = await p.evaluate(audit);
    assert.deepEqual(r.miss, [], 'cards without their "Includes:" line first'); assert.ok(r.elev, 'the elevation figure has its line');
    ['gfx', 'used', 'fe', 'sel', 'rx'].forEach(k => assert.ok(r.keys.includes(k), `line ${k}: ${r.keys}`)); assert.ok(!/NaN|undefined/.test(r.text));
    const e = await p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, B = PSBReportData.compute(P, null), R = B.units ? B.units[0].R : B.R, f = PSBOutKit.fx;
      return { dfm: f(R.dfm, 4), dfv: f(R.dfv, 4), eta: f(R.own ? R.own.eta : 1, 4), m: f(R.own ? R.own.mLL : 1, 2), pl: R.pl ? f(R.pl.w, 4) : null }; });
    const fe = await p.$eval('#out .an-incl[data-incl="fe"]', c => c.textContent);
    [`DFM = ${e.dfm}`, `DFV = ${e.dfv}`, `η = ${e.eta} (RIDOT)`, `m = ${e.m} (RIDOT) on LL+IM`, 'IM 33 % on the truck and tandem only'].forEach(t => assert.ok(fe.includes(t), `"${t}" in: ${fe}`));
    if (e.pl) assert.ok(fe.includes(`wPL = ${e.pl} klf in MLL, VLL (no DF, no IM)`), 'pedestrian load: ' + fe);
    console.log(`  1400 px: ${r.keys.length} cards with their line (${r.keys.join(', ')}) + the elevation; DF_M ${e.dfm}, DF_V ${e.dfv}, η ${e.eta}, m ${e.m}${e.pl ? `, w_PL ${e.pl}` : ''}`);
    if (shots) for (const [k, f] of [['fe', 'ps-an-includes-fe.png'], ['gfx', 'ps-an-includes-gfx.png'], ['used', 'ps-an-includes-used.png']]) {
      const sec = await p.$(`#out section.sec:has(> .secBody > .an-incl[data-incl="${k}"])`); await sec.screenshot({ path: path.join(shots, f) }); }
    await p.click('#out .an-incl[data-incl="fe"] a.wk[data-gotab="lds"]'); await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => document.querySelector('#tabBar [aria-selected="true"]').dataset.otab), 'lds', 'the § link opens Loads & LLDF');
    await p.evaluate(() => document.querySelector('#tabBar [data-otab="rpt"]').click());
    await p.waitForFunction(() => document.querySelector('#rptHost .rp-doc .rp-step'), null, { timeout: 600000 }); await p.waitForTimeout(500);
    const rp = await p.evaluate(() => { const d = document.querySelector('#rptHost .rp-doc'), t = d.textContent; return { n: (t.match(/Includes:/g) || []).length, bad: /§\?/.test(t), kErr: d.querySelectorAll('.katex-error').length }; });
    assert.ok(rp.n >= 8, 'Report lines ' + rp.n); assert.ok(!rp.bad, '§?'); assert.equal(rp.kErr, 0);
    console.log(`  Report: ${rp.n} "Includes:" lines, references resolve, 0 KaTeX errors`);
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); } }
{ const { b, p, errs } = await open(390, 0);
  try { const m = await p.evaluate(() => { const se = document.scrollingElement; window.scrollTo(400, 0); return { sw: se.scrollWidth, cw: se.clientWidth, x: window.scrollX }; });
    assert.ok(m.sw <= m.cw && m.x === 0, `page scrolls sideways at 390 px: ${JSON.stringify(m)}`); assert.deepEqual(errs, [], 'console errors (390 px)');
  } finally { await b.close(); } }
console.log(`ps-bridge-an-includes: OK (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
