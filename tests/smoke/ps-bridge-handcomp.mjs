#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), HCMP (2026-12-05): the handling compression checks. Headless Chromium, file://. The default
// project with Handling on: 1. the Loads tab shows the input "Girder f′c at shipping" blank; 2. the Handling tab: the compression rows with
// their ratios, the note #hnCmpNote with the rule and the link to the input; 3. f′c at shipping 4.0 entered: the note says entered;
// 4. 0 console errors. HTEN (2026-12-05): the hauling card states the hauling tension check and its ratio.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 1000, dsf: 1 });
const seed = fs => p.evaluate(fs => { localStorage.clear(); const P = PSBModel.newProject(); P.base.handling.on = true; if (fs != null) P.base.handling.fcShip = fs;
  localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, fs);
const openHand = async () => { await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="hand"]').click()); await p.waitForSelector('#hnCmpNote', { timeout: 30000 }); };
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await seed(null); await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.click('#inTabs [data-itab="loads"]'); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => { const e = document.querySelector('[data-path="base.handling.fcShip"]'); return e && e.value; }), ''); ok('Loads tab: f′c at shipping, blank');
  await openHand();
  let t = await p.evaluate(() => document.getElementById('hnCmpNote').textContent);
  assert.match(t, /5\.9\.2\.3\.2a-1/); assert.match(t, /design f′c/); ok('Handling tab: the note, blank = the design f′c');
  assert.ok(await p.evaluate(() => !!document.querySelector('#hnCmpNote a[data-psset="base.handling.fcShip"]'))); ok('the link to the input');
  const body = await p.evaluate(() => document.body.innerText); assert.match(body, /stricter of release and shipping/); ok('the compression rows');
  assert.match(body, /largest tension is checked against 0\.24√f′ci, as for lifting: ratio 0\.\d{3}/); ok('HTEN: the hauling tension ratio');
  await seed(4.0); await openHand();
  t = await p.evaluate(() => document.getElementById('hnCmpNote').textContent); assert.match(t, /4\.00 ksi \(entered\)/); ok('4.0 ksi entered');
  assert.deepEqual(errs, [], 'console errors'); ok('0 console errors');
  console.log(`\n${n} passed`);
} finally { await b.close(); }
