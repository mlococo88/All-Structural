#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), SCF (2026-12-04): the strain-compatibility flexure option, off by default. Headless Chromium, file://.
// The default project: 1. the input on the Materials tab shows "Approximate (5.6.3.1.1)" with no value saved; the Flexure tab has no
// strain-compatibility note; 2. with base.opt.flexStrain = true: the Flexure tab's midspan card says "strain compatibility", its note
// #fxScNote, the § links to the fx.sc.* steps resolve; the Shear tab's d_v note; the Report holds the note; 3. 0 console errors.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 1000, dsf: 1 });
const tab = async t => { await p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t); await p.waitForTimeout(900); };
const seed = v => p.evaluate(v => { localStorage.clear(); const P = PSBModel.newProject(); if (v != null) P.base.opt.flexStrain = v; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, v);
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await seed(null); await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.click('#inTabs [data-itab="mat"]'); await p.waitForTimeout(600);
  const sel = await p.evaluate(() => { const s = document.querySelector('[data-path="base.opt.flexStrain"]'); return s && s.options[s.selectedIndex].text; });
  assert.equal(sel, 'Approximate (5.6.3.1.1)'); ok('Materials tab: the input shows the approximate method when absent');
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabBar [data-otab]')].map(e => e.dataset.otab));
  const fx = tabs.find(t => /^fx|flex/.test(t)), sh = tabs.find(t => /^sh/.test(t)); assert.ok(fx && sh, tabs.join(','));
  await tab(fx); assert.equal(await p.evaluate(() => !!document.getElementById('fxScNote')), false); ok('off: no strain-compatibility note');
  await seed(true); await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await tab(fx); await p.waitForSelector('#fxScNote');
  const r = await p.evaluate(() => { const c = document.getElementById('card-fxmid'); return { t: c.innerText, links: [...c.querySelectorAll('a.wk')].map(a => a.getAttribute('href')),
    missing: [...c.querySelectorAll('a.wk')].map(a => a.getAttribute('href')).filter(h => h && h.startsWith('#') && !document.getElementById(h.slice(1))) }; });
  assert.match(r.t, /strain compatibility \(5\.6\.3\.2\.5\)/); assert.ok(r.links.includes('#st-fx.sc.T'), r.links.join(' '));
  assert.deepEqual(r.missing, [], 'every § link resolves'); ok('on: Flexure tab, method row, note and § links (' + r.links.length + ')');
  await tab(sh); assert.match(await p.evaluate(() => document.getElementById('card-shgov').innerText), /strain-compatibility flexure solution/); ok('on: Shear tab d_v note');
  await tab('rpt'); await p.waitForFunction(() => document.querySelectorAll('#rptHost .rp-doc .rp-h1').length > 10 && document.querySelector('#rptHost .rp-doc .rp-step'), null, { timeout: 600000 }); await p.waitForTimeout(500);
  assert.ok(await p.evaluate(() => document.getElementById('rptHost').textContent.includes('Flexural resistance by strain compatibility')), 'report note'); ok('on: the Report holds the note');
  assert.deepEqual(errs, [], 'console errors'); ok('0 console errors');
  console.log(`\n${n} passed`);
} finally { await b.close(); }
