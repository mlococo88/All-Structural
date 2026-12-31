#!/usr/bin/env node
// Pile Designer (apps/pile-designer), the Nomenclature tab (PDNM, shared/nomen.js) and the Report's review comments (PDRV, shared/report-review.js), 2026-12-31:
//   1. the three pile types: the last output tab lists the symbols of the worked steps by module and the entered inputs, no NaN / undefined / raw TeX;
//      the values are those of the Report's steps; the search; a group's link opens its module; a changed load changes the list;
//   2. Report: Markup, a comment on a step (HTML stays text), kept per project after a reload and not in the saved project; the reviewed copy.
//   0 console errors.   node tests/smoke/pile-nomen-review.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openPile } from './pile-group-uplift.mjs';

const CASES = { micropile: { pileType: 'micropile', pdaRev: 11, STL: 86, Plat: 6, cfstEnable: true, bucklingEnable: true, groupEnable: true, groupNrows: 3, groupNcols: 3, tensionEnable: true, Tu: 20 },
  hpile: { pileType: 'hpile', pdaRev: 11, hpPhiRev: 2, STL: 86, Plat: 6, Tu: 20 }, iab: { pileType: 'iab', pdaRev: 11, iabTier2: true, iabGeoOn: true, iabBridgeLength: 120, iabAbutHeight: 10, iabDL: 100, iabLL: 80 } };
const MIN = { micropile: [80, 12], hpile: [38, 5], iab: [25, 4] };
await Promise.all(Object.keys(CASES).map(async k => {
  const o = await openPile(CASES[k]), p = o.p;
  try {
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('.out-tab')].pop().textContent.trim()), 'Nomenclature', 'the last tab');
    await p.click('#otab-nomen'); await p.waitForSelector('#pd-nomen .nm-t');
    const L = () => p.evaluate(() => ({ rows: document.querySelectorAll('#pd-nomen tr[data-nm]').length, groups: [...document.querySelectorAll('#pd-nomen .nm-g')].map(g => g.dataset.nmgrp), text: document.querySelector('#pd-nomen').innerText, status: document.querySelector('#pd-nomen [role=status]').textContent,
      links: [...document.querySelectorAll('#pd-nomen [data-nmgo]')].map(a => a.textContent), vis: [...document.querySelectorAll('.main-col section[data-module]')].filter(s => s.offsetHeight).length }));
    const a = await L(); assert.ok(a.rows >= MIN[k][0] && a.groups.length >= MIN[k][1], `${k}: ${a.rows} symbols, ${a.groups.length} groups`); assert.equal(a.status, `${a.rows} of ${a.rows} symbols`); assert.equal(a.vis, 0, 'no module beside it');
    assert.doesNotMatch(a.text, /NaN|undefined|\\[a-z]|\$/); assert.ok(a.links.some(x => /^Module /.test(x)), String(a.links));
    // the values: those of the steps the Report shows
    const bad = await p.evaluate(() => { const want = {}; document.querySelectorAll('#pd-nomen .nm-g[data-nmgrp]').forEach(g => { want[g.dataset.nmgrp] = [...g.querySelectorAll('tr[data-nm] .nm-v')].map(x => x.textContent); }); return want; });
    const rep = await o.report(); for (const [g, vs] of Object.entries(bad)) if (!/^in-/.test(g)) for (const v of vs) if (/^[\d.,]+$/.test(v)) assert.ok(rep.t.replace(/\u2009|\s/g, '').includes(v.replace(/\s/g, '')), `${k}: ${v} of ${g} is in the Report`);
    await p.click('#otab-nomen'); await p.waitForSelector('#pd-nomen .nm-t');
    // search
    await p.fill('#pd-nomen input[type=search]', 'moment'); const s = await L(); assert.ok(s.rows > 0 && s.rows < a.rows, 'search'); await p.fill('#pd-nomen input[type=search]', 'zzz'); assert.match((await L()).text, /No symbol matches/); await p.fill('#pd-nomen input[type=search]', '');
    // a changed load changes the list
    if (k !== 'iab') { await p.click('.rail-tab:has-text("Loads")'); const f = p.locator('input[aria-label="Case 1 axial load, kip"]'); await f.fill('93'); await f.blur(); await p.waitForFunction(() => /93\.0/.test(document.querySelector('#pd-nomen').innerText), null, { timeout: 30000 }); }
    // the link of a group opens its module
    const id = await p.evaluate(() => { const l = [...document.querySelectorAll('#pd-nomen [data-nmgo]')].find(x => /^Module /.test(x.textContent)); l.click(); return 'module-' + /Module (\w+)/.exec(l.textContent)[1]; });
    await p.waitForFunction(i => { const e = document.getElementById(i); return e && e.offsetHeight > 60; }, id, { timeout: 20000 });
    assert.deepEqual(o.errs, []); console.log(`ok  ${k}: ${a.rows} symbols in ${a.groups.length} groups, the Report's values, search, link to ${id}`);
  } finally { await o.b.close(); }
}));

const o = await openPile({ ...CASES.micropile, projNum: 'T-1', projName: 'Test' }), p = o.p, EVIL = '<img src=x onerror="window.__x=1">check';
try {
  await o.report(); await p.click('#pd-report-tab [data-sbrm]');
  const sid = await p.evaluate(() => { const e = [...document.querySelectorAll('#pd-report-tab .rp-doc .rp-step[id]')].find(x => x.offsetParent); e.scrollIntoView({ block: 'center' }); return e.id; });
  await p.evaluate(i => document.getElementById(i).click(), sid); await p.waitForSelector('.sbr-form'); await p.fill('.sbr-form .sbr-tx', EVIL); await p.click('.sbr-form [data-sbrf="ok"]');
  const c = await p.evaluate(([i, K]) => ({ mark: !!document.querySelector(`#pd-report-tab #${CSS.escape(i)} .sbr-mk`), x: window.__x, img: document.querySelectorAll('.sbr-panel img').length, ls: JSON.parse(localStorage.getItem('piledesigner.reportReview.v1') || '{}'), proj: localStorage.getItem(K) }), [sid, o.KEY]);
  assert.ok(c.mark && c.x === undefined && c.img === 0, 'a mark at the step, the HTML stays text'); assert.deepEqual(Object.keys(c.ls), ['T-1 | Test']); assert.equal(c.ls['T-1 | Test'][0].text, EVIL); assert.doesNotMatch(c.proj, /onerror/, 'not in the project');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-sbrc="save"]')]), h = fs.readFileSync(await dl.path(), 'utf8'); assert.ok(/^<!doctype html>/.test(h) && h.includes('&lt;img src=x') && !h.includes('<img src=x'), 'the reviewed copy');
  await p.reload(); await p.waitForFunction(() => window.__pdSetOutTab && document.querySelector('.out-tab')); await o.report(); assert.equal(await p.evaluate(() => document.querySelectorAll('.sbr-panel li').length), 1, 'kept after a reload');
  assert.deepEqual(o.errs, []); console.log('ok  Report: Markup comment, reviewed copy, kept per project');
} finally { await o.b.close(); }
